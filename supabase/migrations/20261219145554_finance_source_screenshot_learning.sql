begin;

-- Use the existing upload cutoff without granting access to change learning settings.
grant select (user_id, eligible_from) on finance_private.finance_parser_learning_settings to service_role;

-- Bound the input like the parser. Keep line boundaries and punctuation, including
-- signs on amounts whose currency prefix was misread. Never store inferred labels.
create function finance_private.screenshot_review_context(p_text text)
returns table(lines text[], amount_sign text)
language sql immutable security invoker set search_path='' as $$
  with normalized as (
    select n, finance_private.category_party_key(line) as value
    from unnest(string_to_array(left(p_text,20000), E'\n')) with ordinality as x(line,n)
    where n <= 200
  ), signed as (
    select *, substring(value from '^([+-])[[:space:]]*[[:alpha:]]{0,3}[[:space:]]*[0-9]') as sign
    from normalized where value <> ''
  )
  select array_agg(value order by n), coalesce(min(sign),'')
  from signed having count(distinct sign) <= 1
$$;

-- Review suggestions are calculated from current evidence. They have no write
-- path to the rule library, active templates, or previously confirmed entries.
create function public.finance_screenshot_review_suggestions(
  p_user_id uuid, p_source_id uuid, p_format text, p_text text, p_merchant text, p_direction text
) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
  result jsonb;
  cutoff timestamptz;
  incoming record;
begin
  if not public.finance_user_can_access_module_v1(p_user_id,'finance') then
    raise exception using errcode='42501',message='Finance access denied';
  end if;
  if not exists(select 1 from public.dim_finance_sources
    where user_id=p_user_id and id=p_source_id and not is_archived) then return '{}'; end if;

  select * into incoming from finance_private.screenshot_review_context(p_text);
  if not found or incoming.lines is null then return '{}'; end if;
  select eligible_from into cutoff from finance_private.finance_parser_learning_settings where user_id=p_user_id;

  -- The line immediately before a merchant is a literal label, never a regex.
  -- Repeated labels, amount lines and identifiers cannot serve as anchors.
  with pairs as materialized (
    select label, party from (
      select line as label, lead(line) over(order by n) as party, count(*) over(partition by line) as occurrences
      from unnest(incoming.lines) with ordinality as l(line,n)
    ) x
    where occurrences=1 and length(label) between 3 and 120
      and label ~ '[[:alpha:]]' and label !~ '[[:digit:]]'
      and length(party) between 2 and 500 and party ~ '[[:alpha:]]'
  ), history as materialized (
    select t.id, t.merchant, finance_private.category_party_key(t.merchant) as party,
      t.direction, i.ocr_normalized_text, i.ocr_text_hash,
      edits.merchant_changed, edits.direction_changed
    from public.finance_transactions t
    join public.finance_intake_items i on i.user_id=t.user_id and i.id=t.intake_item_id
    join public.finance_candidate_transactions c on c.user_id=t.user_id and c.intake_item_id=i.id
      and c.confirmed_transaction_id=t.id and c.status='accepted'
    cross join lateral (
      select bool_or(r.field_name='merchant' and r.corrected_value=to_jsonb(t.merchant)) as merchant_changed,
        bool_or(r.field_name='direction' and r.corrected_value=to_jsonb(t.direction)) as direction_changed
      from public.finance_corrections r
      where r.user_id=t.user_id and r.transaction_id=t.id and r.intake_item_id=i.id
        and r.field_name in ('merchant','direction') and r.previous_value is distinct from r.corrected_value
      having count(*)>0
    ) edits
    where t.user_id=p_user_id and t.source_id=p_source_id and t.status='confirmed'
      and t.transfer_id is null and not t.is_split and t.payee_id is null
      and i.source='screenshot' and i.detected_source_id=p_source_id and i.receipt_format=p_format
      and i.created_at>=coalesce(cutoff,'-infinity') and i.ocr_normalized_text is not null
      and c.payload->>'source_id'=p_source_id::text and c.matched_rule_id is null
      and c.payload ? 'parser_template_baseline'
      and finance_private.category_party_key(c.payload->'parser_template_baseline'->>'merchant')
        =finance_private.category_party_key(p_merchant)
      and (c.payload->'parser_template_baseline'->>'direction') is not distinct from p_direction
  ), examples as materialized (
    select h.*, ctx.lines, coalesce(h.ocr_text_hash,md5(h.ocr_normalized_text)) as evidence
    from history h cross join lateral finance_private.screenshot_review_context(h.ocr_normalized_text) ctx
    where ctx.amount_sign=incoming.amount_sign
  ), matches as (
    select p.label,p.party, min(e.merchant) as merchant,
      count(distinct e.evidence) filter(where e.merchant_changed) as merchant_support,
      count(distinct e.evidence) filter(where e.direction_changed) as direction_support,
      case when count(distinct e.direction)=1 then min(e.direction) end as direction
    from pairs p join examples e on e.lines[array_position(e.lines,p.label)+1]=p.party
    where cardinality(array_positions(e.lines,p.label))=1
    group by p.label,p.party
    -- A different choice for the same visible party suspends the suggestion.
    having bool_and(e.party=p.party)
  ), suggestions as (
    select case when merchant_support>=3 then merchant end as merchant,
      case when direction_support>=3 and (incoming.amount_sign=''
        or incoming.amount_sign=case direction when 'income' then '+' when 'expense' then '-' end)
        then direction end as direction
    from matches
    where merchant_support>=3 or party=finance_private.category_party_key(p_merchant)
  )
  select case when count(*)=1 then jsonb_strip_nulls(jsonb_build_object(
    'merchant',min(merchant),'direction',min(direction))) else '{}'::jsonb end
  into result from suggestions;
  return result;
end $$;

revoke all on function finance_private.screenshot_review_context(text),
  public.finance_screenshot_review_suggestions(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function finance_private.screenshot_review_context(text),
  public.finance_screenshot_review_suggestions(uuid,uuid,text,text,text,text) to service_role;

-- Every automatic path, including the share queue and Retry, uses this gate.
-- Suggestions may trigger normal category lookup but always require review.
do $patch$
declare
  definition text := pg_get_functiondef('finance_private.screenshot_auto_eligible(jsonb)'::regprocedure);
  needle text := 'if jsonb_typeof(p) is distinct from';
begin
  if position(needle in definition)=0 then raise exception 'Screenshot eligibility gate missing'; end if;
  execute replace(definition,needle,'if p ? ''screenshot_suggestions'' or jsonb_typeof(p) is distinct from');
end $patch$;
notify pgrst,'reload schema';
commit;
