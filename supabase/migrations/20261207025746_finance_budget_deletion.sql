create or replace function public.finance_budget_immutable() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if not exists(select 1 from auth.users where id=old.user_id) then return old; end if;
    -- The parent is absent only during a full budget deletion cascade.
    if not exists(select 1 from public.finance_budgets where id=old.budget_id and user_id=old.user_id) then return old; end if;
  end if;
  if old.frozen_at is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  raise exception using errcode='23514',message='Frozen budget history cannot change';
end;
$$;

create function public.finance_budget_delete(p_user_id uuid,p_budget_id uuid,p_revision integer,p_confirmed boolean)
returns text language plpgsql security invoker set search_path = '' as $$
declare b public.finance_budgets;
begin
  if p_user_id is null or p_budget_id is null or p_revision is null or p_revision<1 then
    raise exception using errcode='22023',message='Invalid budget deletion';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:'||p_user_id::text,0));
  select * into b from public.finance_budgets where id=p_budget_id and user_id=p_user_id for update;
  if not found then raise exception using errcode='P0002',message='Budget not found'; end if;
  if b.revision is distinct from p_revision then
    raise exception using errcode='40001',message='revision';
  end if;

  if p_confirmed is not true then
    perform public.finance_budget_reconcile(p_user_id,b.id);
    -- Check expense and income independently so offsetting transactions still count.
    if exists(select 1 from public.finance_budget_cycles c
        where c.user_id=p_user_id and c.budget_id=b.id and c.frozen_at is not null and (c.expense>0 or c.income>0))
      or exists(select 1 from public.finance_budget_cycles c
        cross join lateral public.finance_budget_matching(p_user_id,b.id,c.start_date,c.end_date) t
        where c.user_id=p_user_id and c.budget_id=b.id and c.frozen_at is null) then
      return 'confirmation_required';
    end if;
  end if;

  delete from public.finance_budgets where id=b.id and user_id=p_user_id;
  return 'deleted';
end;
$$;

revoke all on function public.finance_budget_delete(uuid,uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.finance_budget_delete(uuid,uuid,integer,boolean) to service_role;
