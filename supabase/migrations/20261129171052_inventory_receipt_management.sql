begin;
set local lock_timeout = '5s';

alter table public.inventory_purchases
  add column store_name text check (char_length(store_name) between 1 and 120),
  add column order_reference text check (char_length(order_reference) between 1 and 120),
  add column notes text check (char_length(notes) between 1 and 1000);

-- Extend the live mutation under its existing owner lock and grants.
-- The legacy RPC arguments and unrelated actions retain their behavior.
do $patch$
declare
  definition text := replace(pg_get_functiondef('public.inventory_mutate(uuid,uuid,text,jsonb)'::regprocedure), E'\r', '');
  action_anchor constant text := '  elsif p_action=''start'' then';
  return_anchor constant text := '  result := jsonb_build_object(''id'',result_id);';
  receipt_actions constant text := $actions$
  elsif p_action in ('merge_purchases', 'delete_purchase') then
    declare
      source_id uuid := (p_payload->>'source_receipt_id')::uuid;
      source public.inventory_purchases%rowtype;
      expense_id uuid;
    begin
      v_receipt_id := (p_payload->>'receipt_id')::uuid;
      if v_receipt_id is null or (p_action = 'merge_purchases' and (source_id is null or source_id = v_receipt_id)) then
        raise exception using errcode = '22023', message = 'Choose different purchases';
      end if;
      perform 1 from public.inventory_purchases
        where user_id = p_user_id and receipt_id in (v_receipt_id, source_id)
        order by id for update;
      select * into purchase from public.inventory_purchases
        where user_id = p_user_id and receipt_id = v_receipt_id order by id limit 1;
      if not found then
        raise exception using errcode = 'P0002', message = 'Purchase missing';
      end if;
      if exists (
        select 1 from public.inventory_purchases where user_id = p_user_id and receipt_id = v_receipt_id
          and revision is distinct from (p_payload->>'revision')::integer
      ) then
        raise exception using errcode = '40001', message = 'Purchase changed';
      end if;

      if p_action = 'delete_purchase' then
        if exists (
          select 1 from public.inventory_purchases p
          where p.user_id = p_user_id and p.receipt_id = v_receipt_id
            and (p.unopened_units <> p.original_units or exists (
              select 1 from public.inventory_usages u where u.user_id = p_user_id and u.purchase_id = p.id
            ))
        ) then
          raise exception using errcode = 'IV001', message = 'Purchase has usage history';
        end if;
        delete from public.inventory_purchases where user_id = p_user_id and receipt_id = v_receipt_id;
      else
        select * into source from public.inventory_purchases
          where user_id = p_user_id and receipt_id = source_id order by id limit 1;
        if not found then
          raise exception using errcode = 'P0002', message = 'Purchase missing';
        end if;
        if exists (
          select 1 from public.inventory_purchases where user_id = p_user_id and receipt_id = source_id
            and revision is distinct from (p_payload->>'source_revision')::integer
        ) then
          raise exception using errcode = '40001', message = 'Purchase changed';
        end if;
        if purchase.kind <> source.kind or purchase.currency <> source.currency
          or purchase.purchased_on is distinct from source.purchased_on then
          raise exception using errcode = 'IV002', message = 'Purchase dates, stock sources or currencies differ';
        end if;
        if (purchase.store_name <> source.store_name or purchase.order_reference <> source.order_reference
          or purchase.notes <> source.notes or purchase.finance_transaction_id <> source.finance_transaction_id) is true then
          raise exception using errcode = 'IV003', message = 'Purchase order details or Finance links conflict';
        end if;
        if (select count(*) from public.inventory_purchases
          where user_id = p_user_id and receipt_id in (v_receipt_id, source_id)) > 50 then
          raise exception using errcode = 'IV004', message = 'Merged purchase exceeds 50 lines';
        end if;

        expense_id := coalesce(purchase.finance_transaction_id, source.finance_transaction_id);
        if expense_id is not null then
          if not coalesce(public.finance_user_can_access_module_v1(p_user_id, 'finance'), false) then
            raise exception using errcode = '42501', message = 'Finance access denied';
          end if;
          perform 1 from public.finance_transactions where user_id = p_user_id and id = expense_id
            and direction = 'expense' and status = 'confirmed' and currency = 'MYR' for share;
          if not found then
            raise exception using errcode = 'P0002', message = 'Expense missing';
          end if;
        end if;

        update public.inventory_purchases
        set receipt_id = v_receipt_id, receipt_created_at = purchase.receipt_created_at,
          revision = purchase.revision + 1, finance_transaction_id = expense_id,
          store_name = coalesce(purchase.store_name, source.store_name),
          order_reference = coalesce(purchase.order_reference, source.order_reference),
          notes = coalesce(purchase.notes, source.notes)
        where user_id = p_user_id and receipt_id in (v_receipt_id, source_id);
      end if;
      result_id := v_receipt_id;
    end;
$actions$;
  receipt_details constant text := $details$
  if p_action in ('receive', 'edit_purchase') and p_payload ?| array['store_name', 'order_reference', 'notes'] then
    if exists (
      select 1 from jsonb_each(p_payload) as field(key, value)
      where key in ('store_name', 'order_reference', 'notes') and jsonb_typeof(value) not in ('string', 'null')
    ) then
      raise exception using errcode = '22023', message = 'Invalid order details';
    end if;
    update public.inventory_purchases
    set store_name = case when p_payload ? 'store_name' then nullif(btrim(p_payload->>'store_name'), '') else store_name end,
      order_reference = case when p_payload ? 'order_reference' then nullif(btrim(p_payload->>'order_reference'), '') else order_reference end,
      notes = case when p_payload ? 'notes' then nullif(btrim(p_payload->>'notes'), '') else notes end
    where user_id = p_user_id and receipt_id = result_id;
  end if;
$details$;
begin
  if strpos(definition, action_anchor) = 0 or strpos(definition, return_anchor) = 0 then
    raise exception 'Inventory mutation changed before receipt management migration';
  end if;
  execute replace(replace(definition, action_anchor, receipt_actions || action_anchor), return_anchor, receipt_details || return_anchor);
end;
$patch$;

notify pgrst, 'reload schema';
commit;
