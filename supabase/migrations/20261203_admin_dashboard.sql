-- SYNORA DIGITAL — administration dashboard
-- Apply this migration in the Supabase SQL Editor after the base schema.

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
  if not public.is_admin() then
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
  if not public.is_admin() then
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

revoke all on function public.admin_dashboard_overview() from public, anon;
revoke all on function public.admin_user_directory() from public, anon;
grant execute on function public.admin_dashboard_overview() to authenticated;
grant execute on function public.admin_user_directory() to authenticated;
