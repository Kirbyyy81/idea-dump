begin;
set local lock_timeout = '5s';

alter table public.inventory_purchases
  add column bundle_title text check (char_length(bundle_title) between 1 and 120);

-- Extend the existing receipt metadata updates inside the owner lock.
-- Fail the migration if a later RPC definition no longer has these clauses.
do $patch$
declare
  definition text := replace(pg_get_functiondef('public.inventory_mutate(uuid,uuid,text,jsonb)'::regprocedure), E'\r', '');
  fields constant text := $sql$'store_name', 'order_reference', 'notes'$sql$;
  edit_anchor constant text := 'set store_name = case when';
  conflict_anchor constant text := 'purchase.store_name <> source.store_name';
  merge_anchor constant text := 'store_name = coalesce(purchase.store_name, source.store_name),';
begin
  if strpos(definition, 'array[' || fields || ']') = 0
    or strpos(definition, 'key in (' || fields || ')') = 0
    or strpos(definition, edit_anchor) = 0
    or strpos(definition, conflict_anchor) = 0
    or strpos(definition, merge_anchor) = 0 then
    raise exception 'Inventory receipt metadata handling changed before bundle title migration';
  end if;

  definition := replace(definition, fields, $sql$'bundle_title', $sql$ || fields);
  definition := replace(definition, edit_anchor, $sql$set bundle_title = case when p_payload ? 'bundle_title'
        then nullif(btrim(p_payload->>'bundle_title'), '') else bundle_title end,
      store_name = case when$sql$);
  definition := replace(definition, conflict_anchor,
    'purchase.bundle_title <> source.bundle_title or ' || conflict_anchor);
  definition := replace(definition, merge_anchor, $sql$bundle_title = coalesce(purchase.bundle_title, source.bundle_title),
          $sql$ || merge_anchor);
  execute definition;
end;
$patch$;

notify pgrst, 'reload schema';
commit;
