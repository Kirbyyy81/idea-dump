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
 or exists(select 1 from jsonb_object_keys(d) x where x not in ('version','parts','direction','trailing_sentence','match'))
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
 if 'foreign_money'=any(kinds) and (not ('amount'=any(fields)) or not ('merchant'=any(fields) or 'payee_name'=any(fields))) then return false; end if;
 return (literal_size between 4 and 500 or (d->>'match'='contains' and jsonb_array_length(d->'parts')=1 and d->'parts'->0->>'kind'='date'))
  and not ('merchant'=any(fields) and 'payee_name'=any(fields));
end $$;

-- Keep older deployments on the formats they can display and evaluate.
create function finance_private.notification_pattern_list(p_user_id uuid,p_source_id uuid)
returns setof public.finance_notification_patterns language sql stable security invoker set search_path='' as $$
 select p.* from public.finance_notification_patterns p
 where exists(select 1 from public.dim_finance_sources s where s.id=p_source_id and s.user_id=p_user_id and not s.is_archived)
 and (p.user_id is null or (p.user_id=p_user_id and p.source_id=p_source_id))
 and not (p.source_package='my.com.tngdigital.ewallet' and p.origin in ('starter','learned')
  and finance_private.notification_legacy_note_format(p.definition))
 order by p.user_id nulls first,p.source_package,p.format_key;
$$;

revoke all on function finance_private.notification_pattern_list(uuid,uuid) from public,anon,authenticated;
grant execute on function finance_private.notification_pattern_list(uuid,uuid) to service_role;

create or replace function public.finance_notification_patterns_for_user_v2(p_user_id uuid,p_source_id uuid)
returns setof public.finance_notification_patterns language sql stable security invoker set search_path='' as $$
 select p.* from finance_private.notification_pattern_list(p_user_id,p_source_id) p
 where not (p.definition->'parts' @> '[{"kind":"quoted_group"}]'::jsonb) and p.format_key<>'ryt-group-settlement'
 order by p.user_id nulls first,p.source_package,p.format_key;
$$;

create function public.finance_notification_patterns_for_user_v3(p_user_id uuid,p_source_id uuid)
returns setof public.finance_notification_patterns language sql stable security invoker set search_path='' as $$
 with scoped as materialized (select * from finance_private.notification_pattern_list(p_user_id,p_source_id))
 select p.* from scoped p
 where not (p.origin='learned' and p.source_package='my.rytbank.app'
   and coalesce(p.definition->'parts'->>3,'') ~ '^ with you in (“[^“”"]+”|"[^“”"]+") Group on $'
   and p.definition=jsonb_build_object('version',1,'direction','income','parts',jsonb_build_array(
     '{"kind":"text","field":"payee_name"}'::jsonb,' has settled their balance of ','{"kind":"amount","field":"amount"}'::jsonb,
     p.definition->'parts'->3,'{"kind":"date","field":"transaction_date"}'::jsonb,', ','{"kind":"time"}'::jsonb))
   and exists(select 1 from scoped g where g.user_id=p.user_id and g.source_id=p.source_id
     and g.source_package=p.source_package and g.format_key='ryt-group-settlement'))
 order by p.user_id nulls first,p.source_package,p.format_key;
$$;
revoke all on function public.finance_notification_patterns_for_user_v3(uuid,uuid) from public,anon,authenticated;
grant execute on function public.finance_notification_patterns_for_user_v3(uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
