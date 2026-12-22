begin;

-- Keep older payee evidence for history only. Neither a confirmation nor a
-- ledger edit may create a mapping or replace an explicit choice for a payee.
create or replace function finance_private.teach_category(p_user uuid,p_transaction uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare t public.finance_transactions; memory uuid; merchant_key text;
begin
  select * into t from public.finance_transactions
  where id=p_transaction and user_id=p_user and status='confirmed'
    and category_id is not null and payee_id is null and transfer_id is null;
  if not found then return; end if;
  merchant_key:=finance_private.category_party_key(t.merchant);
  if merchant_key='' then return; end if;
  insert into public.finance_category_memories(user_id,party_kind,party_key,party_name,direction)
  values(p_user,'merchant',merchant_key,btrim(t.merchant),t.direction)
  on conflict(user_id,party_kind,party_key,direction) do update
  set revision=finance_category_memories.revision+1,updated_at=clock_timestamp()
  returning id into memory;
  insert into public.finance_category_evidence(transaction_id,user_id,memory_id,category_id)
  values(t.id,p_user,memory,t.category_id)
  on conflict(transaction_id) do update set memory_id=excluded.memory_id,category_id=excluded.category_id;
end $$;

create or replace function finance_private.resolve_category(p_user uuid,p jsonb,p_intake_source text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  result jsonb; m public.finance_category_memories; identity_key text;
  category uuid; category_count int; reason text; food public.dim_finance_categories;
begin
  if nullif(p->>'category_id','') is not null and coalesce(p->'category_assignment'->>'origin','manual')='manual' then return p; end if;
  result:=(p-'category_assignment')||jsonb_build_object('category_id',null);
  if coalesce(p->>'direction','') not in ('expense','income') then return result; end if;

  if nullif(btrim(p->>'payee_name'),'') is not null or nullif(p->>'payee_id','') is not null then
    -- Only an active, explicitly chosen category may override the default.
    -- Matching by saved ID survives renames and never borrows merchant evidence.
    select mem.* into m from public.dim_finance_payees payee
    join public.finance_category_memories mem on mem.user_id=payee.user_id and mem.payee_id=payee.id
      and mem.party_kind='payee' and mem.party_key='id:'||payee.id::text and mem.is_active
      and mem.direction=p->>'direction'
    join public.dim_finance_categories cat on cat.user_id=payee.user_id
      and cat.id=mem.override_category_id and not cat.is_archived
    where payee.user_id=p_user and not payee.is_archived
      and (nullif(p->>'payee_id','') is null or payee.id::text=p->>'payee_id')
      and (nullif(btrim(p->>'payee_name'),'') is null or
           payee.normalized_name=finance_private.finance_normalize_payee_key(p->>'payee_name'));
    if found then
      return result||jsonb_build_object('category_id',m.override_category_id,'category_assignment',
        jsonb_build_object('origin','payee_mapping','memory_id',m.id,'revision',m.revision,'status','applied'));
    end if;
    if p_intake_source='notification' and p->>'direction'='expense' and nullif(btrim(p->>'payee_name'),'') is not null then
      select * into food from public.dim_finance_categories where user_id=p_user and lower(btrim(name))='food';
      if not found then
        insert into public.dim_finance_categories(user_id,name) values(p_user,'Food') on conflict do nothing;
        select * into food from public.dim_finance_categories where user_id=p_user and lower(btrim(name))='food';
      end if;
      if food.id is not null and not food.is_archived then
        result:=result||jsonb_build_object('category_id',food.id,'category_assignment',
          jsonb_build_object('origin','payee_default','status','applied'));
      end if;
    end if;
    return result;
  end if;

  identity_key:=finance_private.category_party_key(p->>'merchant');
  if identity_key='' then return result; end if;
  select * into m from public.finance_category_memories
  where user_id=p_user and party_kind='merchant' and party_key=identity_key and direction=p->>'direction';
  if not found then return result; end if;
  if not m.is_active then reason:='disabled';
  elsif m.override_category_id is not null then category:=m.override_category_id;
  else
    select count(distinct e.category_id),min(e.category_id::text)::uuid into category_count,category
    from public.finance_category_evidence e
    join public.finance_transactions t on t.id=e.transaction_id and t.user_id=e.user_id and t.status='confirmed' and t.category_id=e.category_id
    where e.memory_id=m.id and e.user_id=p_user and t.direction=m.direction
      and t.payee_id is null and finance_private.category_party_key(t.merchant)=m.party_key;
    if category_count>1 then category:=null;reason:='conflict';
    elsif category_count=0 then return result; end if;
  end if;
  if category is not null and not exists(select 1 from public.dim_finance_categories where id=category and user_id=p_user and not is_archived) then
    category:=null;reason:='category_unavailable';
  end if;
  return result||jsonb_build_object('category_id',category,'category_assignment',jsonb_build_object(
    'origin','learned','memory_id',m.id,'revision',m.revision,'status',coalesce(reason,'applied')));
end $$;

-- Keep settings identities separate. An old learned-category form cannot
-- accidentally enable a payee override or delete a manual mapping.
create or replace function public.finance_category_memory_settings(p_user_id uuid,p_action text default 'list',p_id uuid default null,p_category_id uuid default null,p_active boolean default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if not public.finance_user_can_access_module_v1(p_user_id,'finance') then raise exception using errcode='42501',message='Finance access denied'; end if;
 perform pg_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:'||p_user_id::text,0));
 if p_action<>'list' then
  perform 1 from public.finance_category_memories where id=p_id and user_id=p_user_id and party_kind='merchant' for update;
  if not found then raise exception using errcode='P0002',message='Category memory not found'; end if;
  if p_action='forget' then delete from public.finance_category_memories where id=p_id and user_id=p_user_id and party_kind='merchant';
  elsif p_action='set' then
   if p_category_id is not null and not exists(select 1 from public.dim_finance_categories where id=p_category_id and user_id=p_user_id and not is_archived) then
    raise exception using errcode='22023',message='Choose an active category'; end if;
   update public.finance_category_memories set override_category_id=p_category_id,is_active=coalesce(p_active,is_active),revision=revision+1,updated_at=clock_timestamp()
    where id=p_id and user_id=p_user_id and party_kind='merchant';
  else raise exception using errcode='22023',message='Invalid category memory action'; end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(rows) order by rows.party_name,rows.id),'[]'::jsonb) into result from (
  select m.id,m.party_kind,m.party_name,m.direction,m.is_active,m.override_category_id,m.revision,
   count(e.transaction_id)::int as evidence_count,
   case when m.override_category_id is not null then m.override_category_id
    when count(distinct e.category_id)=1 then min(e.category_id::text)::uuid end as category_id,
   count(distinct e.category_id)>1 and m.override_category_id is null as has_conflict
  from public.finance_category_memories m left join public.finance_category_evidence e on e.memory_id=m.id and e.user_id=m.user_id
  where m.user_id=p_user_id and m.party_kind='merchant' group by m.id
 ) rows;
 return result;
end $$;

-- Saved payees are available for manual mapping even without past corrections.
create function public.finance_payee_category_settings(
  p_user_id uuid,p_payee_id uuid default null,p_direction text default null,p_category_id uuid default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare payee public.dim_finance_payees; result jsonb;
begin
  if not public.finance_user_can_access_module_v1(p_user_id,'finance') then
    raise exception using errcode='42501',message='Finance access denied';
  end if;
  if p_payee_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:'||p_user_id::text,0));
    if coalesce(p_direction,'') not in ('income','expense') then
      raise exception using errcode='22023',message='Choose a direction';
    end if;
    select * into payee from public.dim_finance_payees
    where id=p_payee_id and user_id=p_user_id and not is_archived for share;
    if not found then raise exception using errcode='P0002',message='Payee not found'; end if;
    if p_category_id is null then
      update public.finance_category_memories set override_category_id=null,is_active=false,
        revision=revision+1,updated_at=clock_timestamp()
      where user_id=p_user_id and party_kind='payee' and payee_id=payee.id and direction=p_direction
        and override_category_id is not null;
    else
      perform 1 from public.dim_finance_categories
      where id=p_category_id and user_id=p_user_id and not is_archived for share;
      if not found then raise exception using errcode='22023',message='Choose an active category'; end if;
      insert into public.finance_category_memories as m
        (user_id,party_kind,party_key,party_name,payee_id,direction,override_category_id)
      values(p_user_id,'payee','id:'||payee.id::text,payee.name,payee.id,p_direction,p_category_id)
      on conflict(user_id,party_kind,party_key,direction) do update
      set override_category_id=excluded.override_category_id,is_active=true,revision=m.revision+1,updated_at=clock_timestamp()
      where not m.is_active or m.override_category_id is distinct from excluded.override_category_id;
    end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,
    'expense',expense.override_category_id,'income',income.override_category_id) order by p.name,p.id),'[]'::jsonb)
  into result from public.dim_finance_payees p
  left join public.finance_category_memories expense on expense.user_id=p.user_id and expense.payee_id=p.id
    and expense.party_kind='payee' and expense.direction='expense' and expense.is_active
  left join public.finance_category_memories income on income.user_id=p.user_id and income.payee_id=p.id
    and income.party_kind='payee' and income.direction='income' and income.is_active
  where p.user_id=p_user_id and not p.is_archived;
  return result;
end $$;
revoke all on function public.finance_payee_category_settings(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.finance_payee_category_settings(uuid,uuid,text,uuid) to service_role;

notify pgrst,'reload schema';
commit;
