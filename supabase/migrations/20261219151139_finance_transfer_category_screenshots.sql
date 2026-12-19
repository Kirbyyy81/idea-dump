begin;

-- One category per owner, including when a previously archived name is reused.
create function finance_private.ensure_transfer_category(p_user uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare category uuid;
begin
  select id into category from public.dim_finance_categories
  where user_id=p_user and lower(btrim(name))='internal transfer' and not is_archived;
  if found then return category; end if;
  insert into public.dim_finance_categories(user_id,name) values(p_user,'Internal Transfer')
  on conflict (user_id,lower(btrim(name))) do update set is_archived=false,updated_at=clock_timestamp()
  returning id into category;
  return category;
end $$;

-- Use the same payee-first identity as transfer_entries. A single matching
-- side supplies a category only. Pairing still needs the full ordered rule.
create function finance_private.matches_transfer_side(p_user uuid,p jsonb) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists(
    select 1 from public.finance_internal_transfer_rules r
    join public.dim_finance_sources a on a.id=r.outgoing_source_id and a.user_id=r.user_id and not a.is_archived
    join public.dim_finance_sources b on b.id=r.incoming_source_id and b.user_id=r.user_id and not b.is_archived
    cross join lateral (values
      ('expense',r.outgoing_source_id,r.outgoing_party_kind,r.outgoing_party_key),
      ('income',r.incoming_source_id,r.incoming_party_kind,r.incoming_party_key)
    ) side(direction,source_id,party_kind,party_key)
    where r.user_id=p_user and r.is_active and side.direction=p->>'direction'
      and side.source_id::text=p->>'source_id'
      and side.party_kind=case when nullif(p->>'payee_name','') is not null then 'payee' else 'merchant' end
      and side.party_key=finance_private.category_party_key(coalesce(nullif(p->>'payee_name',''),p->>'merchant'))
  )
$$;

-- Extend the existing resolver (also called when rechecking evidence) and
-- the link write after its idempotent return. Leave edits and unlink alone.
do $patch$
declare definition text; needle text;
begin
  definition:=pg_get_functiondef('finance_private.resolve_category(uuid,jsonb,text)'::regprocedure);
  needle:=$old$if nullif(p->>'category_id','') is not null and coalesce(p->'category_assignment'->>'origin','manual')='manual'$old$;
  if strpos(definition,needle)=0 then raise exception 'Unexpected category resolver'; end if;
  execute replace(definition,needle,$new$if p_intake_source='screenshot' and finance_private.matches_transfer_side(p_user,p) then
    return p||jsonb_build_object('category_id',finance_private.ensure_transfer_category(p_user),
      'category_assignment',jsonb_build_object('origin','internal_transfer','status','applied'));
  end if;
  $new$||needle);

  definition:=pg_get_functiondef('public.finance_link_internal_transfer(uuid,jsonb,jsonb,boolean,boolean)'::regprocedure);
  needle:='update public.finance_transactions set transfer_id=pair_id,updated_at=clock_timestamp()';
  if strpos(definition,needle)=0 then raise exception 'Unexpected internal transfer write'; end if;
  execute replace(definition,needle,needle||',category_id=(select finance_private.ensure_transfer_category(p_user_id))');
end $patch$;

-- Both upload and counterpart matching use the same screenshot review gates.
-- Only the existing distinct-reference exception can defer a duplicate warning
-- to the locked duplicate check in finance_confirm_candidate.
create function finance_private.screenshot_ready_for_confirmation(c public.finance_candidate_transactions) returns boolean
language sql stable security invoker set search_path='' as $$
  select c.status='pending' and finance_private.screenshot_auto_eligible(c.payload)
    and (c.duplicate_outcome='none' or (
      cardinality(c.duplicate_signals)>0
      and c.duplicate_signals <@ array['amount','transaction_date','source','merchant']::text[]
      and public.finance_normalize_reference_number(c.payload->>'reference_number') is not null
      and exists (
        select 1 from public.finance_intake_items i
        where i.id=c.intake_item_id and i.user_id=c.user_id
          and finance_private.screenshot_uses_distinct_references(
            c.user_id,c.matched_rule_id,c.payload->>'source_id',c.payload->>'merchant',c.payload->>'direction',
            coalesce(nullif(i.ocr_normalized_text,''),i.ocr_text)
          )
      )
    ))
$$;

-- Confirmed screenshots have already passed review. Pending ones must still
-- qualify for normal automatic confirmation when the other side arrives.
create function finance_private.transfer_intake_current(i public.finance_intake_items,e jsonb) returns boolean
language sql stable security invoker set search_path='' as $$
  select case i.source
    when 'notification' then e->>'posted_at' is not null and finance_private.transfer_notification_current(i.user_id,e)
    when 'screenshot' then
      (e->>'kind'='transaction' and i.status='completed') or
      (e->>'kind'='candidate' and i.status='review' and exists(
        select 1 from public.finance_candidate_transactions c
        where c.user_id=i.user_id and c.id=(e->>'id')::uuid and c.intake_item_id=i.id
          and c.payload->'category_assignment'->>'origin'='internal_transfer'
          and finance_private.screenshot_ready_for_confirmation(c)
      ))
    else false end
$$;

revoke all on function finance_private.ensure_transfer_category(uuid),finance_private.matches_transfer_side(uuid,jsonb),
  finance_private.screenshot_ready_for_confirmation(public.finance_candidate_transactions),
  finance_private.transfer_intake_current(public.finance_intake_items,jsonb) from public,anon,authenticated;
grant execute on function finance_private.ensure_transfer_category(uuid),finance_private.matches_transfer_side(uuid,jsonb),
  finance_private.screenshot_ready_for_confirmation(public.finance_candidate_transactions),
  finance_private.transfer_intake_current(public.finance_intake_items,jsonb) to service_role;

-- Both directions use this matcher. Check original intake times as well as
-- entry creation times so retrying an old upload cannot opt it into a rule.
create or replace function finance_private.automatic_transfer_matches(p_user uuid,base jsonb) returns setof jsonb
language sql stable security invoker set search_path='' as $$
 select to_jsonb(e) from finance_private.transfer_entries(p_user,(base->>'transaction_date')::date) e
 join public.dim_finance_sources source on source.id=e.source_id and source.user_id=p_user and not source.is_archived
 join public.finance_intake_items i on i.id=e.intake_id and i.user_id=p_user
 join public.finance_intake_items j on j.id=(base->>'intake_id')::uuid and j.user_id=p_user
 where e.transfer_id is null and base->>'transfer_id' is null and e.direction<>base->>'direction'
  and e.amount=(base->>'amount')::numeric and e.currency=base->>'currency' and e.source_id<>(base->>'source_id')::uuid
  and case when i.source='screenshot' or j.source='screenshot'
    then e.transaction_date=(base->>'transaction_date')::date
    else e.posted_at between (base->>'posted_at')::timestamptz-interval '10 minutes' and (base->>'posted_at')::timestamptz+interval '10 minutes' end
  and finance_private.transfer_intake_current(i,to_jsonb(e)) and finance_private.transfer_intake_current(j,base)
  and not exists(select 1 from public.finance_internal_transfer_dismissals x where x.user_id=p_user
   and ((x.outgoing_transaction_id=e.transaction_id and x.incoming_transaction_id=(base->>'transaction_id')::uuid)
    or (x.incoming_transaction_id=e.transaction_id and x.outgoing_transaction_id=(base->>'transaction_id')::uuid)))
  and exists(select 1 from public.finance_internal_transfer_rules r
   join public.dim_finance_sources s on s.id=(base->>'source_id')::uuid and s.user_id=p_user and not s.is_archived
   where r.user_id=p_user and r.is_active and i.created_at>=r.created_at and j.created_at>=r.created_at
    and e.created_at>=r.created_at and (base->>'created_at')::timestamptz>=r.created_at
    and r.outgoing_source_id=case when e.direction='expense' then e.source_id else (base->>'source_id')::uuid end
    and r.incoming_source_id=case when e.direction='income' then e.source_id else (base->>'source_id')::uuid end
    and r.outgoing_party_kind=case when e.direction='expense' then e.party_kind else base->>'party_kind' end
    and r.outgoing_party_key=case when e.direction='expense' then e.party_key else base->>'party_key' end
    and r.incoming_party_kind=case when e.direction='income' then e.party_kind else base->>'party_kind' end
    and r.incoming_party_key=case when e.direction='income' then e.party_key else base->>'party_key' end);
$$;

-- Keep existing OCR duplicate exceptions and review gates. Return the same
-- intake and candidate fields that the screenshot finalizer uses on success.
create or replace function public.finance_auto_confirm_screenshot(p_user_id uuid,p_candidate_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare c public.finance_candidate_transactions; p jsonb; result jsonb;
begin
 if not public.finance_user_can_access_module_v1(p_user_id,'finance') then raise exception using errcode='42501',message='Finance access denied'; end if;
 perform pg_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:'||p_user_id::text,0));
 select * into c from public.finance_candidate_transactions where id=p_candidate_id and user_id=p_user_id for update;
 if not found then raise exception using errcode='P0002',message='Finance candidate not found'; end if;
 if not exists(select 1 from public.finance_intake_items where id=c.intake_item_id and user_id=p_user_id and source='screenshot') then
  raise exception using errcode='22023',message='Screenshot candidate required'; end if;
 p:=c.payload;
 if finance_private.screenshot_ready_for_confirmation(c) is not true
  or not finance_private.category_assignment_current(p_user_id,p,'screenshot') then
  return jsonb_build_object('confirmed',false,'candidate',to_jsonb(c)); end if;

 result:=finance_private.auto_link_internal_transfer(p_user_id,c.id);
 if result is not null then
  if result->>'confirmed'='true' then
   select result||jsonb_build_object('candidate',to_jsonb(saved),'intake',to_jsonb(i)) into result
   from public.finance_candidate_transactions saved
   join public.finance_intake_items i on i.id=saved.intake_item_id and i.user_id=saved.user_id
   where saved.user_id=p_user_id and saved.id=p_candidate_id;
  end if;
  return result;
 end if;
 begin
  result:=public.finance_confirm_candidate_v3(p_user_id,c.id,(p->>'source_id')::uuid,(p->>'category_id')::uuid,
   p->>'direction',(p->>'amount')::numeric,p->>'merchant',p->>'payee_name',(p->>'transaction_date')::date,
   p->>'notes',p->>'currency',p->>'reference_number',false,null,'automatic');
 exception when invalid_parameter_value or invalid_text_representation or foreign_key_violation or check_violation or no_data_found then
  return jsonb_build_object('confirmed',false,'candidate',to_jsonb(c));
 end;
 return result;
end $$;

-- Recheck both members under the same owner lock as link/unlink. Never
-- infer historical pairs from categories, names or amounts.
do $backfill$
declare owner_id uuid; category uuid;
begin
  for owner_id in select distinct user_id from public.finance_internal_transfers order by user_id loop
    perform pg_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:'||owner_id::text,0));
    category:=finance_private.ensure_transfer_category(owner_id);
    update public.finance_transactions t set category_id=category,updated_at=clock_timestamp()
    from public.finance_internal_transfers p
    join public.finance_transactions a on a.id=p.outgoing_transaction_id and a.user_id=p.user_id and a.transfer_id=p.id
    join public.finance_transactions b on b.id=p.incoming_transaction_id and b.user_id=p.user_id and b.transfer_id=p.id
    where p.user_id=owner_id and t.user_id=owner_id and t.transfer_id=p.id and t.id in (a.id,b.id)
      and t.category_id is distinct from category;
  end loop;
end $backfill$;

commit;
