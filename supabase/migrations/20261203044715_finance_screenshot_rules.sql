-- A separate rule origin keeps old screenshot workers and notifications from applying these rules.
alter table public.finance_rules
  add column screenshot_markers text[] not null default '{}',
  add column merchant_name text,
  drop constraint finance_rules_source_check,
  drop constraint finance_rules_match_type_check,
  add constraint finance_rules_source_check check (source in ('manual', 'learning', 'screenshot')),
  add constraint finance_rules_match_type_check
    check (match_type in ('exact_phrase', 'merchant_alias', 'keyword', 'account_hint', 'screenshot_text')),
  add constraint finance_rules_screenshot_settings_check check (
    (source = 'screenshot') = (match_type = 'screenshot_text')
    and cardinality(screenshot_markers) <= 12
    and array_position(screenshot_markers, null) is null
    and (merchant_name is null or char_length(btrim(merchant_name)) between 1 and 500)
    and (
      (source = 'screenshot' and auto_created_at is null
        and (source_id is not null or category_id is not null or direction is not null or merchant_name is not null))
      or (source <> 'screenshot' and cardinality(screenshot_markers) = 0 and merchant_name is null)
    )
  );

create or replace function finance_private.category_assignment_current(p_user uuid,p jsonb,p_intake_source text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare resolved jsonb;
begin
 if coalesce(p->'category_assignment'->>'origin','manual')='manual' then
  if p->'category_assignment'->>'rule_id' is not null then
   perform 1 from public.finance_rules r where r.id::text=p->'category_assignment'->>'rule_id'
    and r.user_id=p_user and r.is_active and r.category_id::text=p->>'category_id'
    and (r.source='manual' or (r.source='screenshot' and p_intake_source='screenshot'))
    and (r.source_id is null or r.source_id::text=p->>'source_id')
    and (r.source<>'screenshot' or r.merchant_name is null or r.merchant_name=p->>'merchant')
    and (r.direction is null or r.direction=p->>'direction') for share;
   return found;
  end if;
  return nullif(p->>'category_id','') is not null;
 end if;
 resolved:=finance_private.resolve_category(p_user,p,p_intake_source);
 return resolved->>'category_id' is not distinct from p->>'category_id'
  and resolved->'category_assignment' is not distinct from p->'category_assignment';
end $$;
