-- SYNORA DIGITAL — owner/admin separation, protected role changes and append-only audit log.
-- Applied to the Staging Supabase project only.

begin;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('user', 'admin', 'owner'));

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role in ('admin', 'owner'));
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner');
$$;

grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.is_owner() to authenticated, service_role;

create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Role changes must use the trusted server routine.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('owner_bootstrapped', 'admin_appointed', 'admin_revoked')),
  previous_role text,
  new_role text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_logs_created_at_idx
  on public.admin_audit_logs (created_at desc);
create index if not exists admin_audit_logs_actor_idx
  on public.admin_audit_logs (actor_user_id, created_at desc);

alter table public.admin_audit_logs enable row level security;
drop policy if exists "Admins can read admin audit logs" on public.admin_audit_logs;
create policy "Admins can read admin audit logs"
  on public.admin_audit_logs for select to authenticated
  using (public.is_admin());
revoke all on public.admin_audit_logs from anon, authenticated;
grant select on public.admin_audit_logs to authenticated;

create or replace function public.prevent_admin_audit_log_mutation()
returns trigger language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'Administrative audit logs are append-only.'
    using errcode = '42501';
end;
$$;
drop trigger if exists admin_audit_logs_append_only on public.admin_audit_logs;
create trigger admin_audit_logs_append_only
  before update or delete on public.admin_audit_logs
  for each row execute function public.prevent_admin_audit_log_mutation();

create or replace function public.admin_bootstrap_owner(target_user_id uuid)
returns void language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare target_previous_role text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Access denied.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('synora_owner_bootstrap'));
  if exists (select 1 from public.profiles where role = 'owner') then
    raise exception 'An owner already exists.' using errcode = '23505';
  end if;
  select role into target_previous_role from public.profiles
    where id = target_user_id for update;
  if not found then raise exception 'Profile not found.' using errcode = 'P0002'; end if;
  update public.profiles set role = 'owner' where id = target_user_id;
  insert into public.admin_audit_logs
    (actor_user_id, target_user_id, action, previous_role, new_role, metadata)
  values
    (target_user_id, target_user_id, 'owner_bootstrapped',
     target_previous_role, 'owner', jsonb_build_object('method', 'one-time-service-role-bootstrap'));
end;
$$;
revoke all on function public.admin_bootstrap_owner(uuid) from public, anon, authenticated;
grant execute on function public.admin_bootstrap_owner(uuid) to service_role;

create or replace function public.admin_set_user_role(
  target_user_id uuid, target_role text, actor_user_id uuid
)
returns table (user_id uuid, role text)
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare target_previous_role text; action_name text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Access denied.' using errcode = '42501';
  end if;
  if target_role not in ('user', 'admin') then
    raise exception 'Invalid role.' using errcode = '22023';
  end if;
  if actor_user_id is null or not exists (
    select 1 from public.profiles where id = actor_user_id and role = 'owner'
  ) then
    raise exception 'Only the owner can manage administrators.' using errcode = '42501';
  end if;
  if target_user_id = actor_user_id then
    raise exception 'The owner cannot change their own role.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('synora_admin_role_change'));
  select role into target_previous_role from public.profiles
    where id = target_user_id for update;
  if not found then raise exception 'Profile not found.' using errcode = 'P0002'; end if;
  if target_previous_role = 'owner' then
    raise exception 'The owner role cannot be changed through this routine.' using errcode = '42501';
  end if;
  if target_previous_role = target_role then
    return query select target_user_id, target_role; return;
  end if;
  update public.profiles set role = target_role where id = target_user_id;
  action_name := case when target_role = 'admin' then 'admin_appointed' else 'admin_revoked' end;
  insert into public.admin_audit_logs
    (actor_user_id, target_user_id, action, previous_role, new_role)
  values (actor_user_id, target_user_id, action_name, target_previous_role, target_role);
  return query select target_user_id, target_role;
end;
$$;
revoke all on function public.admin_set_user_role(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_set_user_role(uuid, text, uuid) to service_role;

create or replace function public.admin_dashboard_overview()
returns table (
  total_users bigint, total_books bigint, published_books bigint, pending_books bigint,
  active_sessions bigint, logins_today bigint, searches_today bigint,
  documents_analyzed bigint, total_articles bigint
)
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Access denied.' using errcode = '42501';
  end if;
  return query select
    (select count(*) from auth.users),
    (select count(*) from public.books),
    (select count(*) from public.books where is_published = true),
    (select count(*) from public.books where is_published = false),
    (select count(*) from public.user_sessions where ended_at is null and last_seen_at >= now() - interval '5 minutes'),
    (select count(*) from public.user_sessions where started_at >= date_trunc('day', now())),
    (select count(*) from public.activity_events where event_type = 'search' and created_at >= date_trunc('day', now())),
    (select count(*) from public.documents where processing_status = 'processed'),
    (select count(*) from public.books where document_type = 'article');
end;
$$;

create or replace function public.admin_user_directory()
returns table (
  user_id uuid, display_name text, email text, role text,
  joined_at timestamptz, last_seen_at timestamptz
)
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Access denied.' using errcode = '42501';
  end if;
  return query
  select u.id,
    coalesce(nullif(p.display_name, ''),
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      nullif(u.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(u.email, ''), '@', 1)),
    u.email, coalesce(p.role, 'user'), u.created_at, max(s.last_seen_at)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.user_sessions s on s.user_id = u.id
  group by u.id, p.display_name, p.role, u.email, u.raw_user_meta_data, u.created_at
  order by u.created_at desc;
end;
$$;
revoke all on function public.admin_dashboard_overview() from public, anon, authenticated;
revoke all on function public.admin_user_directory() from public, anon, authenticated;
grant execute on function public.admin_dashboard_overview() to service_role;
grant execute on function public.admin_user_directory() to service_role;

commit;
