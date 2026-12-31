begin;
set local lock_timeout='10s';
create or replace function finance_private.notification_definition_valid(d jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare p jsonb; k text; fields text[]:='{}'; kinds text[]:='{}'; last_variable boolean:=false; literal_size int:=0;
begin
 if d ? 'action' then
  if jsonb_typeof(d) is distinct from 'object' or d->>'action' is distinct from 'ignore'
   or d->'version' is distinct from '1'::jsonb or d->'trailing_sentence' is distinct from 'true'::jsonb
   or (select count(*) from jsonb_object_keys(d))<>4
   or jsonb_typeof(d->'parts') is distinct from 'array' then return false; end if;
  if jsonb_array_length(d->'parts')<>1 or jsonb_typeof(d->'parts'->0) is distinct from 'string' then return false; end if;
  return length(d->'parts'->>0) between 4 and 120
   and (d->'parts'->>0) !~ '[[:cntrl:]]'
   and (d->'parts'->>0)=finance_private.notification_ignore_prefix(d->'parts'->>0);
 end if;
 if jsonb_typeof(d) is distinct from 'object' or d->>'version' is distinct from '1'
 or jsonb_typeof(d->'parts') is distinct from 'array' or octet_length(d::text)>8192 then return false; end if;
 if jsonb_array_length(d->'parts') not between 1 and 24
 or exists(select 1 from jsonb_object_keys(d) x where x not in ('version','parts','direction','trailing_sentence','match','fixed_merchant','category_id'))
 or (d ? 'direction' and d->>'direction' not in ('expense','income'))
 or (d ? 'match' and d->>'match'<>'contains')
 or (d ? 'trailing_sentence' and jsonb_typeof(d->'trailing_sentence')<>'boolean') then return false; end if;
 for p in select value from jsonb_array_elements(d->'parts') loop
  if jsonb_typeof(p)='string' then
   if length(p#>>'{}') not between 1 and 120 then return false; end if;
   literal_size:=literal_size+length(p#>>'{}'); last_variable:=false;
  elsif jsonb_typeof(p)='object' then
   k:=p->>'kind';
   if k is null or k not in ('amount','date','time','text','reference','foreign_money','notes','quoted_group') or k=any(kinds) or last_variable
    or exists(select 1 from jsonb_object_keys(p) x where x not in ('kind','field')) then return false; end if;
   if k='quoted_group' and (p ? 'field' or d ? 'match' or coalesce((d->>'trailing_sentence')::boolean,false)) then return false; end if;
   if k='foreign_money' and (p->>'field' is distinct from 'foreign_amount' or d ? 'match') then return false; end if;
   if k='notes' and (p->>'field' is distinct from 'notes' or p is distinct from d->'parts'->(jsonb_array_length(d->'parts')-1) or d ? 'match' or coalesce((d->>'trailing_sentence')::boolean,false)) then return false; end if;
   kinds:=array_append(kinds,k); last_variable:=true;
   if p ? 'field' then
    if p->>'field' is null or p->>'field'=any(fields) or not (
     (k='notes' and p->>'field'='notes') or (k='foreign_money' and p->>'field'='foreign_amount') or (k='amount' and p->>'field'='amount') or (k='date' and p->>'field'='transaction_date')
     or (k='text' and p->>'field' in ('merchant','payee_name')) or (k='reference' and p->>'field'='reference_number')
    ) then return false; end if;
    fields:=array_append(fields,p->>'field');
   end if;
  else return false; end if;
 end loop;
 if d ? 'fixed_merchant' then
  if jsonb_typeof(d->'fixed_merchant') is distinct from 'string'
   or length(d->>'fixed_merchant') not between 1 and 500
   or (d->>'fixed_merchant') ~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
   or d ? 'match' or coalesce((d->>'trailing_sentence')::boolean,false)
   or not ('amount'=any(fields)) or 'merchant'=any(fields) or 'payee_name'=any(fields)
   then return false; end if;
  fields:=array_append(fields,'merchant');
 end if;
 if d ? 'category_id' and (not (d ? 'fixed_merchant') or jsonb_typeof(d->'category_id') is distinct from 'string'
    or (d->>'category_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    then return false; end if;
 if 'foreign_money'=any(kinds) and (not ('amount'=any(fields)) or not ('merchant'=any(fields) or 'payee_name'=any(fields))) then return false; end if;
 return (literal_size between 4 and 500 or (d->>'match'='contains' and jsonb_array_length(d->'parts')=1 and d->'parts'->0->>'kind'='date'))
  and not ('merchant'=any(fields) and 'payee_name'=any(fields));
end $$;

-- Fixed values belong to an explicit owner override, never a learned or global rule.
create function finance_private.check_notification_merchant()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.user_id is null or new.origin <> 'override'
    or finance_private.notification_definition_valid(new.definition) is distinct from true then
  raise exception using errcode='22023',message='Invalid fixed notification merchant';
 end if;
 if new.definition ? 'category_id' then
  perform 1 from public.dim_finance_categories
    where user_id=new.user_id and id=(new.definition->>'category_id')::uuid and not is_archived for share;
  if not found then raise exception using errcode='22023',message='Choose an active category'; end if;
 end if;
 return new;
end $$;
revoke all on function finance_private.check_notification_merchant() from public,anon,authenticated;
grant execute on function finance_private.check_notification_merchant() to service_role;

create trigger finance_check_notification_merchant
 before insert or update of definition,user_id,origin on public.finance_notification_patterns
 for each row when (new.definition ? 'fixed_merchant')
 execute function finance_private.check_notification_merchant();

create function public.finance_create_notification_pattern_v1(
 p_user_id uuid,p_source_id uuid,p_source_package text,p_name text,p_definition jsonb,p_is_active boolean
) returns public.finance_notification_patterns language plpgsql security invoker set search_path='' as $$
declare p public.finance_notification_patterns;
begin
 if p_user_id is null or p_source_id is null or p_is_active is null
   or p_name is null or length(btrim(p_name)) not between 1 and 100
   or p_source_package is null or length(p_source_package)>255
   or (p_source_package<>'*' and p_source_package !~ '^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z][A-Za-z0-9_]*)+$')
   or p_definition ? 'action' or finance_private.notification_definition_valid(p_definition) is distinct from true then
  raise exception using errcode='22023',message='Invalid notification pattern';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('idea-dump:finance-ledger:'||p_user_id::text,0));
 perform 1 from public.dim_finance_sources where id=p_source_id and user_id=p_user_id and not is_archived for share;
 if not found then raise exception using errcode='P0002',message='Finance source not found'; end if;
 if (select count(*) from public.finance_notification_patterns where user_id=p_user_id and source_id=p_source_id)>=200 then
  raise exception using errcode='22023',message='Pattern limit reached';
 end if;
 select * into p from public.finance_notification_patterns
 where user_id=p_user_id and source_id=p_source_id and source_package=p_source_package
   and definition=p_definition and origin='override' and is_active=p_is_active and name=btrim(p_name);
 if found then return p; end if;
 insert into public.finance_notification_patterns(user_id,source_id,source_package,format_key,name,definition,origin,is_active)
 values(p_user_id,p_source_id,p_source_package,'custom-'||gen_random_uuid()::text,btrim(p_name),p_definition,'override',p_is_active)
 returning * into p;
 return p;
end $$;
revoke all on function public.finance_create_notification_pattern_v1(uuid,uuid,text,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.finance_create_notification_pattern_v1(uuid,uuid,text,text,jsonb,boolean) to service_role;
commit;
