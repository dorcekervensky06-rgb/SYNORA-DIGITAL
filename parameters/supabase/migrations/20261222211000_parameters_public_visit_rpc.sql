create or replace function public.parameters_record_visit(p_visitor_hash text)
returns table(total_visits bigint, unique_visitors bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid visitor token';
  end if;

  insert into public.parameters_page_views(visitor_hash)
  values (p_visitor_hash);

  return query
  select count(*)::bigint, count(distinct visitor_hash)::bigint
  from public.parameters_page_views;
end;
$$;

revoke all on function public.parameters_record_visit(text) from public;
grant execute on function public.parameters_record_visit(text) to anon, authenticated;
grant execute on function public.parameters_visit_stats() to anon, authenticated;
