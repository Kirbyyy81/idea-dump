create or replace function public.finance_budget_summary(p_user_id uuid,p_budget_id uuid,p_now timestamptz default now()) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  b public.finance_budgets;
  today date;
  budget_state text;
  configuration jsonb;
  current_cycle jsonb;
  archived_cycle jsonb;
  archived_cycle_id uuid;
begin
  select * into b from public.finance_budgets where id=p_budget_id and user_id=p_user_id;
  if not found then raise exception using errcode='P0002',message='Budget not found'; end if;
  today:=(p_now at time zone b.time_zone)::date;
  budget_state:=case when b.archived_at is not null then 'archived' when b.start_date>today then 'scheduled' else 'active' end;
  configuration:=public.finance_budget_configuration(p_user_id,b.id);

  if budget_state='archived' then
    -- Reconciliation and archival can freeze multiple cycles at the same instant.
    select c.id into archived_cycle_id from public.finance_budget_cycles c
      where c.user_id=p_user_id and c.budget_id=b.id and c.frozen_at is not null
      order by c.frozen_at desc,(c.close_reason='archived') desc,c.end_date desc nulls first,c.id
      limit 1;
    archived_cycle:=public.finance_budget_cycle_json(p_user_id,archived_cycle_id,today);
  else
    select public.finance_budget_cycle_json(p_user_id,c.id,today) into current_cycle from public.finance_budget_cycles c
      where c.user_id=p_user_id and c.budget_id=b.id and c.frozen_at is null;
  end if;

  return jsonb_build_object('id',b.id,'name',b.name,'revision',b.revision,'state',budget_state,
    'status',case when budget_state='active' then current_cycle->'metrics'->>'status' else budget_state end,
    'today',today,'current_cycle',current_cycle,'archived_cycle',archived_cycle,'configuration',configuration,
    -- Compatibility for already-deployed release 15 clients; no version records exist.
    'version',configuration||jsonb_build_object('id',b.id,'effective_date',b.start_date));
end;
$$;
