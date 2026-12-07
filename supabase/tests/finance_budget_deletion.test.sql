-- Synthetic owners only. All data changes roll back.
begin;
insert into auth.users(id) values
  ('b0260000-0000-4000-8000-000000000001'), ('b0260000-0000-4000-8000-000000000002');
insert into public.dim_finance_sources(id,user_id,name) values
  ('b0260000-0000-4000-8000-000000000011','b0260000-0000-4000-8000-000000000001','Synthetic bank');

do $$
begin
  if has_function_privilege('anon','public.finance_budget_delete(uuid,uuid,integer,boolean)','EXECUTE')
    or has_function_privilege('authenticated','public.finance_budget_delete(uuid,uuid,integer,boolean)','EXECUTE') then
    raise exception 'Browser roles cannot delete budgets directly';
  end if;
end;
$$;

set local role service_role;
do $$
declare
  owner_id uuid := 'b0260000-0000-4000-8000-000000000001';
  other_id uuid := 'b0260000-0000-4000-8000-000000000002';
  source_id uuid := 'b0260000-0000-4000-8000-000000000011';
  config jsonb := '{"name":"Synthetic delete","amount":"100.00","cycle_type":"one_time","start_date":null,
    "time_zone":"Asia/Kuala_Lumpur","filter_logic":"and","include_uncategorised":false,"source_ids":[],"category_ids":[]}';
  empty_id uuid;
  active_id uuid;
  archived_id uuid;
  cycle_id uuid;
begin
  empty_id := public.finance_budget_mutate(owner_id,'create',null,null,gen_random_uuid(),config);
  perform public.finance_budget_mutate(owner_id,'archive',empty_id,1);
  if public.finance_budget_delete(owner_id,empty_id,2,false) <> 'deleted' then
    raise exception 'An empty archived budget should delete without confirmation';
  end if;
  if exists(select 1 from public.finance_budget_cycles c where c.budget_id=empty_id) then
    raise exception 'Deleting the budget should remove its frozen cycles';
  end if;

  config := config || jsonb_build_object('source_ids',jsonb_build_array(source_id));
  active_id := public.finance_budget_mutate(owner_id,'create',null,null,gen_random_uuid(),config);
  insert into public.finance_transactions(user_id,source_id,direction,amount,transaction_date,status)
  values (owner_id,source_id,'expense',20,current_date-1,'confirmed'), (owner_id,source_id,'income',20,current_date-1,'confirmed');

  if public.finance_budget_delete(owner_id,active_id,1,false) <> 'confirmation_required' then
    raise exception 'Matching expense and income require confirmation even when they offset';
  end if;
  begin
    perform public.finance_budget_delete(other_id,active_id,1,true);
    raise exception 'Another owner should not be able to delete this budget';
  exception when no_data_found then null;
  end;
  begin
    perform public.finance_budget_delete(owner_id,active_id,2,true);
    raise exception 'A stale revision should not delete this budget';
  exception when serialization_failure then null;
  end;

  perform public.finance_budget_mutate(owner_id,'archive',active_id,1);
  archived_id := active_id;
  select id into strict cycle_id from public.finance_budget_cycles c where c.budget_id=archived_id and c.frozen_at is not null;
  begin
    delete from public.finance_budget_cycles where id=cycle_id;
    raise exception 'Ordinary deletion of frozen cycles should remain blocked';
  exception when check_violation then null;
  end;
  if public.finance_budget_delete(owner_id,archived_id,2,false) <> 'confirmation_required'
     or not exists(select 1 from public.finance_budget_cycles where id=cycle_id) then
    raise exception 'Archived history with transactions requires confirmation and is retained until confirmed';
  end if;
  if public.finance_budget_delete(owner_id,archived_id,2,true) <> 'deleted' then
    raise exception 'Confirmed deletion should succeed';
  end if;
  if exists(select 1 from public.finance_budget_cycles where id=cycle_id)
     or exists(select 1 from public.finance_budget_filters f where f.budget_id=archived_id)
     or (select count(*) from public.finance_transactions where user_id=owner_id) <> 2 then
    raise exception 'Deletion should remove budget-owned data and keep every transaction';
  end if;
end;
$$;
rollback;
