begin;

alter table public.dim_finance_sources
    add column balance_tracking_start_date date,
    add constraint finance_archived_source_untracked
        check (not is_archived or balance_tracking_start_date is null);

-- One running total per tracked source. Future payments get a separate total
-- effective on their payment date so midnight needs neither a job nor a rescan.
create table finance_private.source_balances (
    user_id uuid not null,
    source_id uuid not null,
    effective_on date not null,
    balance numeric not null,
    primary key (user_id, source_id, effective_on),
    foreign key (source_id, user_id) references public.dim_finance_sources(id, user_id) on delete cascade
);
alter table finance_private.source_balances enable row level security;
revoke all on finance_private.source_balances from public, anon, authenticated;
grant select, insert, update, delete on finance_private.source_balances to service_role;

create function finance_private.reset_archived_source_tracking()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
    new.balance_tracking_start_date := null;
    return new;
end;
$$;

create trigger finance_reset_archived_source_tracking
    before update of is_archived on public.dim_finance_sources
    for each row when (new.is_archived)
    execute function finance_private.reset_archived_source_tracking();

-- Only enabling tracking or moving its start date reads historical payments.
create function finance_private.initialize_source_balance()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
    today date := (statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
begin
    if tg_op = 'INSERT' and new.balance_tracking_start_date is null then return new; end if;
    if tg_op = 'UPDATE' and new.balance_tracking_start_date is not distinct from old.balance_tracking_start_date then
        return new;
    end if;

    -- Source row is already locked. Avoid waiting in reverse order behind a ledger writer.
    if not pg_try_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:' || new.user_id::text, 0)) then
        raise exception using errcode = '40001', message = 'Finance ledger is busy. Retry the operation.';
    end if;
    delete from finance_private.source_balances where user_id = new.user_id and source_id = new.id;
    if new.balance_tracking_start_date is null then return new; end if;

    insert into finance_private.source_balances(user_id, source_id, effective_on, balance)
    select new.user_id, new.id, effective_day, sum(sum(delta)) over (order by effective_day)
    from (
        select new.balance_tracking_start_date as effective_day, 0.00 as delta
        union all
        select case when t.transaction_date <= today then new.balance_tracking_start_date else t.transaction_date end,
               case t.direction when 'income' then t.amount else -t.amount end
        from public.finance_transactions t
        where t.user_id = new.user_id and t.source_id = new.id and t.status = 'confirmed'
          and t.currency = 'MYR' and t.transaction_date >= new.balance_tracking_start_date
    ) payments
    group by effective_day;
    return new;
end;
$$;

create trigger finance_initialize_source_balance
    after insert or update of balance_tracking_start_date, is_archived on public.dim_finance_sources
    for each row execute function finance_private.initialize_source_balance();

-- Called under the transaction's existing per-user ledger lock. Use only
-- original payments, including both sides of transfers, never split allocations.
create function finance_private.apply_source_movement(payment public.finance_transactions, multiplier integer)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    today date := (statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
    current_total finance_private.source_balances%rowtype;
    delta numeric;
begin
    if payment.status <> 'confirmed' or payment.currency <> 'MYR' then return; end if;
    select * into current_total from finance_private.source_balances
    where user_id = payment.user_id and source_id = payment.source_id
      and effective_on <= greatest(today, payment.transaction_date)
    order by effective_on desc limit 1;
    if not found then return; end if;
    if not exists (
        select 1 from public.dim_finance_sources s
        where s.id = payment.source_id and s.user_id = payment.user_id
          and s.balance_tracking_start_date <= payment.transaction_date
    ) then return; end if;

    if payment.transaction_date > today and payment.transaction_date > current_total.effective_on then
        current_total.effective_on := payment.transaction_date;
        insert into finance_private.source_balances values (current_total.*);
    end if;
    delta := multiplier * case payment.direction when 'income' then payment.amount else -payment.amount end;
    update finance_private.source_balances set balance = balance + delta
    where user_id = payment.user_id and source_id = payment.source_id
      and effective_on >= current_total.effective_on;
end;
$$;

create function finance_private.update_source_balances()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
    if tg_op = 'UPDATE' and
       (old.source_id, old.transaction_date, old.amount, old.direction, old.status, old.currency)
       is not distinct from
       (new.source_id, new.transaction_date, new.amount, new.direction, new.status, new.currency)
    then return null; end if;
    if tg_op <> 'INSERT' then perform finance_private.apply_source_movement(old, -1); end if;
    if tg_op <> 'DELETE' then perform finance_private.apply_source_movement(new, 1); end if;
    return null;
end;
$$;

create trigger finance_update_source_balances
    after insert or delete or update of source_id, transaction_date, amount, direction, status, currency
    on public.finance_transactions for each row execute function finance_private.update_source_balances();

-- Read only saved totals. The selected dashboard month never changes this lookup.
create function public.finance_source_balances(p_user_id uuid)
returns table (source_id uuid, name text, start_date date, as_of date, balance text)
language sql stable security invoker set search_path = '' as $$
    select s.id, s.name, s.balance_tracking_start_date,
           (statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date,
           coalesce(b.balance, 0.00)::text
    from public.dim_finance_sources s
    left join lateral (
        select saved.balance from finance_private.source_balances saved
        where saved.user_id = s.user_id and saved.source_id = s.id
          and saved.effective_on <= (statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date
        order by saved.effective_on desc limit 1
    ) b on true
    where s.user_id = p_user_id and not s.is_archived and s.balance_tracking_start_date is not null
    order by s.name, s.id;
$$;

revoke all on function finance_private.apply_source_movement(public.finance_transactions, integer),
    public.finance_source_balances(uuid) from public, anon, authenticated;
grant execute on function finance_private.apply_source_movement(public.finance_transactions, integer),
    public.finance_source_balances(uuid) to service_role;
commit;
