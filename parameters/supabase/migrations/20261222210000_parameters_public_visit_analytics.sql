create table if not exists public.parameters_page_views (
  id bigint generated always as identity primary key,
  visitor_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists parameters_page_views_created_at_idx
  on public.parameters_page_views (created_at desc);
create index if not exists parameters_page_views_visitor_hash_idx
  on public.parameters_page_views (visitor_hash);

alter table public.parameters_page_views enable row level security;
revoke all on table public.parameters_page_views from public, anon, authenticated;
grant all on table public.parameters_page_views to service_role;

create or replace function public.parameters_visit_stats()
returns table(total_visits bigint, unique_visitors bigint)
language sql
security definer
set search_path = public
stable
as $$
  select count(*)::bigint, count(distinct visitor_hash)::bigint
  from public.parameters_page_views;
$$;

revoke all on function public.parameters_visit_stats() from public, anon, authenticated;
grant execute on function public.parameters_visit_stats() to service_role;
