begin;
set local lock_timeout = '10s';

alter table public.finance_rules
  add column distinct_references boolean not null default false,
  add constraint finance_rules_distinct_references_check check (
    not distinct_references or (
      source = 'screenshot' and source_id is not null
      and public.finance_normalize_merchant_key(merchant_name) <> ''
    )
  );

-- A stored match is eligible only while the owner's active rule still matches
-- the screenshot and the source, merchant and direction being confirmed.
create function finance_private.screenshot_uses_distinct_references(
  p_user_id uuid, p_rule_id uuid, p_source_id text, p_merchant text, p_direction text, p_text text
) returns boolean
language sql security invoker set search_path = '' as $$
  select exists (
    select 1 from public.finance_rules r
    cross join lateral (
      select regexp_replace(lower(coalesce(p_text,'')), '[[:space:]]+', ' ', 'g') as normalized
    ) input
    where r.user_id=p_user_id and r.id=p_rule_id and r.source='screenshot'
      and r.is_active and r.distinct_references and r.source_id::text=p_source_id
      and public.finance_normalize_merchant_key(r.merchant_name)=public.finance_normalize_merchant_key(p_merchant)
      and (r.direction is null or r.direction=p_direction)
      and strpos(input.normalized,regexp_replace(lower(btrim(r.pattern)), '[[:space:]]+', ' ', 'g'))>0
      and (cardinality(r.screenshot_markers)=0 or exists (
        select 1 from unnest(r.screenshot_markers) as markers(marker)
        where btrim(marker)<>'' and strpos(input.normalized,regexp_replace(lower(btrim(marker)), '[[:space:]]+', ' ', 'g'))>0
      ))
    for share of r
  );
$$;
revoke all on function finance_private.screenshot_uses_distinct_references(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function finance_private.screenshot_uses_distinct_references(uuid,uuid,text,text,text,text) to service_role;

-- Extend the existing locked comparison and keep its reference and OCR hash
-- signals authoritative. A manual reference edit falls back to normal matching.
do $patch$
declare definition text; needle text;
begin
  definition := pg_get_functiondef('public.finance_confirm_candidate(uuid,uuid,uuid,uuid,text,numeric,text,date,text,text,text,boolean,text,text)'::regprocedure);
  needle := '  latest_duplicate_outcome text';
  if position(needle in definition)=0 then raise exception 'Missing duplicate declaration'; end if;
  definition := replace(definition,needle,'  distinct_references boolean := false;'||E'\n'||needle);

  needle := '  current_merchant_key := public.finance_normalize_merchant_key(p_merchant);';
  if position(needle in definition)=0 then raise exception 'Missing duplicate comparison setup'; end if;
  definition := replace(definition,needle,needle||$policy$
  if intake_row.source='screenshot'
    and public.finance_normalize_reference_number(p_reference_number) is not null
    and public.finance_normalize_reference_number(p_reference_number) =
      public.finance_normalize_reference_number(candidate_row.payload->>'reference_number') then
    distinct_references := finance_private.screenshot_uses_distinct_references(
      p_user_id,candidate_row.matched_rule_id,p_source_id::text,p_merchant,p_direction,
      coalesce(nullif(intake_row.ocr_normalized_text,''),intake_row.ocr_text)
    );
  end if;$policy$);

  needle := '      and transactions.intake_item_id is distinct from candidate_row.intake_item_id';
  if position(needle in definition)=0 then raise exception 'Missing duplicate comparison filter'; end if;
  execute replace(definition,needle,needle||$condition$
      and not (
        distinct_references and matches.source_matches and matches.merchant_matches
        and not coalesce(matches.ocr_text_matches,false)
        and transactions.reference_number is not null
        and transactions.reference_number <> public.finance_normalize_reference_number(p_reference_number)
      )$condition$);

  -- Older app and OCR processes may still send an amount/date warning. Let the
  -- locked confirmation check recompute those warnings for eligible screenshots.
  -- Exact reference and image/OCR hash warnings still go straight to Review.
  definition := pg_get_functiondef('public.finance_auto_confirm_screenshot(uuid,uuid)'::regprocedure);
  needle := 'or c.duplicate_outcome<>''none''';
  if position(needle in definition)=0 then raise exception 'Missing automatic duplicate gate'; end if;
  execute replace(definition,needle,$gate$or (c.duplicate_outcome<>'none' and not (
    cardinality(c.duplicate_signals)>0
    and c.duplicate_signals <@ array['amount','transaction_date','source','merchant']::text[]
    and public.finance_normalize_reference_number(p->>'reference_number') is not null
    and exists (
      select 1 from public.finance_intake_items i
      where i.id=c.intake_item_id and i.user_id=p_user_id
        and finance_private.screenshot_uses_distinct_references(
          p_user_id,c.matched_rule_id,p->>'source_id',p->>'merchant',p->>'direction',
          coalesce(nullif(i.ocr_normalized_text,''),i.ocr_text)
        )
    )
  ))$gate$);
end $patch$;

notify pgrst, 'reload schema';
commit;
