-- Queue positions are assigned at verified commit, under the account lock.
-- Keep ordering and short-lived commit receipts independent of Storage cleanup.
alter table finance_private.finance_share_batch_items
  alter column queue_message_id drop not null,
  add constraint finance_share_dispatch_check check (queue_message_id is not null or status = 'queued');

create table finance_private.finance_share_queue (
  batch_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  queue_position bigint generated always as identity,
  reservation_id uuid,
  request_id uuid,
  dispatched boolean not null default false,
  finished_at timestamptz,
  summary jsonb,
  unique (user_id, request_id)
);
create index finance_share_queue_pending on finance_private.finance_share_queue(user_id, queue_position)
  where finished_at is null;
create index finance_share_queue_expiry on finance_private.finance_share_queue(finished_at)
  where finished_at is not null and summary is null;

-- An immediate multipart upload holds the first place until it returns or times out.
create table finance_private.finance_direct_ocr_leases (
  user_id uuid primary key references auth.users(id) on delete cascade,
  attempt_id uuid not null,
  expires_at timestamptz not null
);
alter table finance_private.finance_share_queue enable row level security;
alter table finance_private.finance_direct_ocr_leases enable row level security;
revoke all on finance_private.finance_share_queue, finance_private.finance_direct_ocr_leases
  from public, anon, authenticated;
grant select, insert, update, delete on finance_private.finance_share_queue,
  finance_private.finance_direct_ocr_leases to service_role;

-- Existing queued or leased messages already belong to their account's first batch.
insert into finance_private.finance_share_queue(batch_id, user_id, dispatched)
select id, user_id, true from finance_private.finance_share_batches
where status in ('queued', 'processing') order by created_at, id;

create function finance_private.finance_share_lock_v1(p_user_id uuid)
returns void language sql volatile security invoker set search_path = '' as $$
  select pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('idea-dump:finance-share-active:' || p_user_id::text, 0)
  );
$$;

-- Caller holds the account lock. A leased or retrying head still owns its place.
create function finance_private.finance_dispatch_share_head_v1(p_user_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  head finance_private.finance_share_queue%rowtype;
  item record;
  message_id bigint;
begin
  if exists (select from finance_private.finance_direct_ocr_leases
             where user_id = p_user_id and expires_at > clock_timestamp()) then
    return false;
  end if;
  select * into head from finance_private.finance_share_queue
    where user_id = p_user_id and finished_at is null order by queue_position limit 1;
  if not found then
    -- Keep only the IDs for a lost commit acknowledgement. Never carry totals into a new queue.
    update finance_private.finance_share_queue set summary = null
      where user_id = p_user_id and summary is not null;
    return false;
  end if;
  if head.dispatched then return false; end if;

  for item in select id, processing_version from finance_private.finance_share_batch_items
    where batch_id = head.batch_id and user_id = p_user_id
    order by created_at, id
  loop
    select sent into message_id from pgmq.send('finance_share_ocr', jsonb_build_object(
      'batchId', head.batch_id, 'batchItemId', item.id, 'processingVersion', item.processing_version
    ), 0) sent;
    if message_id is null then
      raise exception using errcode = 'P0001', message = 'FINANCE_SHARE_QUEUE_UNAVAILABLE';
    end if;
    update finance_private.finance_share_batch_items set queue_message_id = message_id where id = item.id;
  end loop;
  update finance_private.finance_share_queue set dispatched = true where batch_id = head.batch_id;
  return true;
end;
$$;

-- Every terminal path (including exhausted retries) recounts the batch. Promote
-- here in the same transaction, before the worker attempts object deletion.
create function finance_private.finance_finish_share_head_v1()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform finance_private.finance_share_lock_v1(new.user_id);
  update finance_private.finance_share_queue
    set finished_at = clock_timestamp(), summary = jsonb_build_object(
      'id', new.id, 'status', 'COMPLETED', 'total_files', new.total_files,
      'queued_files', 0, 'processing_files', 0, 'items', '[]'::jsonb,
      'completed_files', new.completed_files, 'review_files', new.review_files,
      'duplicate_files', new.duplicate_files, 'failed_files', new.failed_files
    )
    where batch_id = new.id and user_id = new.user_id;
  perform finance_private.finance_dispatch_share_head_v1(new.user_id);
  return new;
end;
$$;

create trigger finance_finish_share_head after update of status on finance_private.finance_share_batches
  for each row when (new.status = 'cleaning_up' and old.status <> 'cleaning_up')
  execute function finance_private.finance_finish_share_head_v1();

create function public.finance_begin_direct_ocr_v1(p_user_id uuid, p_attempt_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not coalesce(public.finance_user_can_access_module_v1(p_user_id, 'finance'), false) then
    raise exception using errcode = '42501', message = 'FINANCE_SHARE_ACCESS_DENIED';
  end if;
  perform finance_private.finance_share_lock_v1(p_user_id);
  if finance_private.finance_share_active_batch_exists_v1(p_user_id) then return false; end if;
  insert into finance_private.finance_direct_ocr_leases as leases(user_id, attempt_id, expires_at)
    values (p_user_id, p_attempt_id, clock_timestamp() + interval '10 minutes')
    on conflict (user_id) do update set attempt_id = excluded.attempt_id, expires_at = excluded.expires_at
    where leases.expires_at <= clock_timestamp();
  return found;
end;
$$;

create function public.finance_end_direct_ocr_v1(p_user_id uuid, p_attempt_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform finance_private.finance_share_lock_v1(p_user_id);
  delete from finance_private.finance_direct_ocr_leases
    where user_id = p_user_id and attempt_id = p_attempt_id;
  if not found then return false; end if;
  return finance_private.finance_dispatch_share_head_v1(p_user_id);
end;
$$;

create function finance_private.finance_recover_share_queue_v1()
returns void language plpgsql security invoker set search_path = '' as $$
declare
  lease record;
begin
  for lease in select * from finance_private.finance_direct_ocr_leases
    where expires_at <= clock_timestamp() order by user_id
  loop
    perform public.finance_end_direct_ocr_v1(lease.user_id, lease.attempt_id);
  end loop;
  delete from finance_private.finance_share_queue
    where summary is null and finished_at < now() - interval '2 hours';
end;
$$;

select cron.schedule('finance-share-lease-recovery', '*/2 * * * *',
  'select finance_private.finance_recover_share_queue_v1();');

create function public.finance_get_share_queue_v1(p_user_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not coalesce(public.finance_user_can_access_module_v1(p_user_id, 'finance'), false) then
    raise exception using errcode = '42501', message = 'FINANCE_SHARE_ACCESS_DENIED';
  end if;
  return coalesce((
    select jsonb_agg(coalesce(q.summary, finance_private.finance_share_batch_json_v1(q.batch_id)
      || case when q.dispatched then '{}'::jsonb else '{"status":"WAITING"}'::jsonb end)
      order by q.queue_position)
    from finance_private.finance_share_queue q
    where q.user_id = p_user_id and (q.finished_at is null or q.summary is not null)
  ), '[]'::jsonb);
end;
$$;

create function public.finance_share_commit_exists_v1(p_user_id uuid, p_batch_id uuid, p_reservation_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (select from finance_private.finance_share_queue
    where user_id = p_user_id and batch_id = p_batch_id and reservation_id = p_reservation_id);
$$;

revoke all on function public.finance_begin_direct_ocr_v1(uuid, uuid),
  public.finance_end_direct_ocr_v1(uuid, uuid), public.finance_get_share_queue_v1(uuid),
  public.finance_share_commit_exists_v1(uuid, uuid, uuid),
  finance_private.finance_share_lock_v1(uuid), finance_private.finance_dispatch_share_head_v1(uuid),
  finance_private.finance_finish_share_head_v1(), finance_private.finance_recover_share_queue_v1()
  from public, anon, authenticated;
grant execute on function public.finance_begin_direct_ocr_v1(uuid, uuid),
  public.finance_end_direct_ocr_v1(uuid, uuid), public.finance_get_share_queue_v1(uuid),
  public.finance_share_commit_exists_v1(uuid, uuid, uuid),
  finance_private.finance_share_lock_v1(uuid), finance_private.finance_dispatch_share_head_v1(uuid),
  finance_private.finance_finish_share_head_v1() to service_role;

create or replace function public.finance_prepare_share_batch_v1(
  p_user_id uuid,
  p_request_id uuid,
  p_files jsonb
)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $function$
declare
  reservation_row finance_private.finance_share_upload_reservations%rowtype;
  file_row jsonb;
  item_client_id uuid;
  item_id uuid;
  item_mime text;
  item_name text;
  item_size bigint;
  item_extension text;
  item_path text;
  file_count integer;
begin
  if p_user_id is null or p_request_id is null then
    raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_REQUEST';
  end if;
  if not coalesce(public.finance_user_can_access_module_v1(p_user_id, 'finance'), false) then
    raise exception using errcode = '42501', message = 'FINANCE_SHARE_ACCESS_DENIED';
  end if;
  if p_files is null or pg_catalog.jsonb_typeof(p_files) <> 'array' then
    raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILES';
  end if;

  file_count := pg_catalog.jsonb_array_length(p_files);
  if file_count not between 1 and 10 then
    raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILE_COUNT';
  end if;

  perform finance_private.finance_share_lock_v1(p_user_id);

  select * into reservation_row
  from finance_private.finance_share_upload_reservations reservations
  where reservations.user_id = p_user_id
    and reservations.request_id = p_request_id
  for update;

  if found then
    if reservation_row.status <> 'uploading'
       or reservation_row.expires_at <= pg_catalog.clock_timestamp() then
      raise exception using errcode = 'P0001', message = 'FINANCE_SHARE_RESERVATION_EXPIRED';
    end if;
    return finance_private.finance_share_reservation_json_v1(reservation_row.id);
  end if;

  if exists (select from finance_private.finance_share_queue
             where user_id = p_user_id and request_id = p_request_id) then
    raise exception using errcode = 'P0001', message = 'FINANCE_SHARE_ALREADY_COMMITTED';
  end if;

  insert into finance_private.finance_share_upload_reservations (
    user_id,
    request_id,
    total_files,
    expires_at
  ) values (
    p_user_id,
    p_request_id,
    file_count,
    pg_catalog.clock_timestamp() + interval '2 hours'
  )
  returning * into reservation_row;

  for file_row in
    select value
    from pg_catalog.jsonb_array_elements(p_files)
  loop
    if pg_catalog.jsonb_typeof(file_row) <> 'object' then
      raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILE';
    end if;

    item_name := pg_catalog.btrim(file_row ->> 'original_filename');
    item_mime := pg_catalog.btrim(file_row ->> 'mime_type');
    begin
      item_client_id := (file_row ->> 'client_id')::uuid;
      item_size := (file_row ->> 'file_size')::bigint;
    exception
      when invalid_text_representation or numeric_value_out_of_range then
        raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILE';
    end;

    if item_client_id is null then
      raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILE';
    end if;
    if item_name is null
       or pg_catalog.char_length(item_name) not between 1 and 255
       or item_name ~ '[[:cntrl:]]' then
      raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILENAME';
    end if;
    if item_mime not in ('image/jpeg', 'image/png', 'image/webp') then
      raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_MIME_TYPE';
    end if;
    if item_size not between 1 and 4194304 then
      raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_FILE_SIZE';
    end if;

    item_id := pg_catalog.gen_random_uuid();
    item_extension := case item_mime
      when 'image/png' then 'png'
      when 'image/jpeg' then 'jpg'
      when 'image/webp' then 'webp'
    end;
    item_path := p_user_id::text
      || '/finance-share-batches/'
      || reservation_row.batch_id::text
      || '/'
      || item_id::text
      || '/original.'
      || item_extension;

    insert into finance_private.finance_share_upload_reservation_items (
      id,
      client_id,
      reservation_id,
      batch_id,
      user_id,
      storage_path,
      original_filename,
      mime_type,
      file_size
    ) values (
      item_id,
      item_client_id,
      reservation_row.id,
      reservation_row.batch_id,
      p_user_id,
      item_path,
      item_name,
      item_mime,
      item_size
    );
  end loop;

  return finance_private.finance_share_reservation_json_v1(reservation_row.id);
end;
$function$;

create or replace function public.finance_commit_share_batch_v1(
  p_user_id uuid,
  p_reservation_id uuid,
  p_batch_id uuid,
  p_verified_item_ids uuid[],
  p_processing_version integer
)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $function$
declare
  reservation_row finance_private.finance_share_upload_reservations%rowtype;
  verified_count integer;
begin
  if p_user_id is null
     or p_reservation_id is null
     or p_batch_id is null
     or p_processing_version is null
     or p_processing_version < 1 then
    raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_REQUEST';
  end if;
  if not coalesce(public.finance_user_can_access_module_v1(p_user_id, 'finance'), false) then
    raise exception using errcode = '42501', message = 'FINANCE_SHARE_ACCESS_DENIED';
  end if;

  perform finance_private.finance_share_lock_v1(p_user_id);

  if public.finance_share_commit_exists_v1(p_user_id, p_batch_id, p_reservation_id) then
    return jsonb_build_object('id', p_batch_id);
  end if;

  select * into reservation_row
  from finance_private.finance_share_upload_reservations reservations
  where reservations.id = p_reservation_id
    and reservations.batch_id = p_batch_id
    and reservations.user_id = p_user_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'FINANCE_SHARE_RESERVATION_NOT_FOUND';
  end if;
  if reservation_row.expires_at <= pg_catalog.clock_timestamp() then
    raise exception using errcode = 'P0001', message = 'FINANCE_SHARE_RESERVATION_EXPIRED';
  end if;
  if reservation_row.status not in ('uploading', 'committing') then
    raise exception using errcode = 'P0001', message = 'FINANCE_SHARE_RESERVATION_UNAVAILABLE';
  end if;

  select count(distinct verified_id)::integer into verified_count
  from pg_catalog.unnest(coalesce(p_verified_item_ids, '{}'::uuid[])) verified_id;

  if verified_count <> reservation_row.total_files
     or pg_catalog.cardinality(coalesce(p_verified_item_ids, '{}'::uuid[]))
        <> reservation_row.total_files
     or exists (
       select 1
       from finance_private.finance_share_upload_reservation_items items
       where items.reservation_id = reservation_row.id
         and not (items.id = any (p_verified_item_ids))
     ) then
    raise exception using errcode = '22023', message = 'FINANCE_SHARE_UPLOADS_NOT_VERIFIED';
  end if;

  update finance_private.finance_share_upload_reservations
  set status = 'committing',
      updated_at = pg_catalog.clock_timestamp()
  where id = reservation_row.id;

  insert into finance_private.finance_share_batches (
    id,
    user_id,
    status,
    total_files,
    queued_files,
    processing_files,
    completed_files,
    review_files,
    duplicate_files,
    failed_files,
    processing_version
  ) values (
    reservation_row.batch_id,
    p_user_id,
    'queued',
    reservation_row.total_files,
    reservation_row.total_files,
    0,
    0,
    0,
    0,
    0,
    p_processing_version
  );

  insert into finance_private.finance_share_batch_items (
    id, batch_id, user_id, storage_path, original_filename, mime_type, file_size, processing_version
  )
  select id, batch_id, user_id, storage_path, original_filename, mime_type, file_size, p_processing_version
  from finance_private.finance_share_upload_reservation_items where reservation_id = reservation_row.id;

  insert into finance_private.finance_share_queue(batch_id, user_id, reservation_id, request_id)
    values (p_batch_id, p_user_id, p_reservation_id, reservation_row.request_id);
  perform finance_private.finance_dispatch_share_head_v1(p_user_id);

  delete from finance_private.finance_share_upload_reservations
  where id = reservation_row.id;

  return finance_private.finance_share_batch_json_v1(reservation_row.batch_id);
end;
$function$;

create or replace function public.finance_get_active_share_batch_v1(
  p_user_id uuid
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  batch_id uuid;
begin
  if p_user_id is null then
    raise exception using errcode = '22023', message = 'FINANCE_SHARE_INVALID_REQUEST';
  end if;
  if not coalesce(public.finance_user_can_access_module_v1(p_user_id, 'finance'), false) then
    raise exception using errcode = '42501', message = 'FINANCE_SHARE_ACCESS_DENIED';
  end if;

  select batches.id into batch_id
  from finance_private.finance_share_batches batches
  join finance_private.finance_share_queue q on q.batch_id = batches.id
  where batches.user_id = p_user_id
    and batches.status in ('queued', 'processing')
  order by q.queue_position
  limit 1;

  if batch_id is null then
    return null;
  end if;
  return finance_private.finance_share_batch_json_v1(batch_id);
end;
$function$;

drop function finance_private.finance_replace_share_work_v1(uuid);
