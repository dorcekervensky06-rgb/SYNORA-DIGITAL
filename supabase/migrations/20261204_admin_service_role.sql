-- SYNORA DIGITAL — allow the isolated server-side admin API to use protected admin routines.
-- The service-role key must remain server-side and must never be exposed to browser code.

create or replace function public.admin_dashboard_overview()
returns table (
  total_users bigint,
  total_books bigint,
  published_books bigint,
  pending_books bigint,
  active_sessions bigint,
  logins_today bigint,
  searches_today bigint,
  documents_analyzed bigint,
  total_articles bigint
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from auth.users),
    (select count(*) from public.books),
    (select count(*) from public.books where is_published = true),
    (select count(*) from public.books where is_published = false),
    (select count(*) from public.user_sessions
      where ended_at is null and last_seen_at >= now() - interval '5 minutes'),
    (select count(*) from public.user_sessions
      where started_at >= date_trunc('day', now())),
    (select count(*) from public.activity_events
      where event_type = 'search' and created_at >= date_trunc('day', now())),
    (select count(*) from public.documents where processing_status = 'processed'),
    (select count(*) from public.books where document_type = 'article');
end;
$$;

create or replace function public.admin_user_directory()
returns table (
  user_id uuid,
  display_name text,
  email text,
  role text,
  joined_at timestamptz,
  last_seen_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    coalesce(
      nullif(p.display_name, ''),
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      nullif(u.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(u.email, ''), '@', 1)
    ),
    u.email,
    coalesce(p.role, 'user'),
    u.created_at,
    max(s.last_seen_at)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.user_sessions s on s.user_id = u.id
  group by u.id, p.display_name, p.role, u.email, u.raw_user_meta_data, u.created_at
  order by u.created_at desc;
end;
$$;

-- Keep normal authenticated users subject to the existing role protection.
-- Only the private server-side service role may change roles without a Supabase admin session.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Only an administrator can change a profile role'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.admin_dashboard_overview() from public, anon;
revoke all on function public.admin_user_directory() from public, anon;
grant execute on function public.admin_dashboard_overview() to authenticated, service_role;
grant execute on function public.admin_user_directory() to authenticated, service_role;
