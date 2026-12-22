-- Move privileged authorization helpers out of the exposed API schema.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create or replace function private.is_admin()
returns boolean language sql stable security definer
set search_path = public, auth, pg_temp
as $$ select exists (select 1 from public.profiles where id=(select auth.uid()) and role in ('admin','owner')); $$;
create or replace function private.is_owner()
returns boolean language sql stable security definer
set search_path = public, auth, pg_temp
as $$ select exists (select 1 from public.profiles where id=(select auth.uid()) and role='owner'); $$;
grant execute on function private.is_admin() to anon, authenticated, service_role;
grant execute on function private.is_owner() to authenticated, service_role;

create or replace function public.is_admin()
returns boolean language sql stable security invoker
set search_path = public, pg_temp as $$ select private.is_admin(); $$;
create or replace function public.is_owner()
returns boolean language sql stable security invoker
set search_path = public, pg_temp as $$ select private.is_owner(); $$;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.is_owner() to authenticated, service_role;

create or replace function private.protect_profile_role()
returns trigger language plpgsql security definer
set search_path = public, auth, pg_temp as $$
begin
  if new.role is distinct from old.role and coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Role changes must use the trusted server routine.' using errcode='42501';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update of role on public.profiles
for each row execute function private.protect_profile_role();
revoke all on function private.protect_profile_role() from public, anon, authenticated;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public, auth, pg_temp as $$
begin
  insert into public.profiles(id,display_name)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',split_part(coalesce(new.email,''),'@',1)))
  on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();
revoke all on function private.handle_new_user() from public, anon, authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.admin_dashboard_metrics() from public, anon, authenticated;
grant execute on function public.admin_dashboard_metrics() to service_role;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin new.updated_at:=now(); return new; end; $$;
create or replace function public.set_book_search_vector()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  new.search_vector:=to_tsvector('simple',coalesce(new.title,'')||' '||
    coalesce(array_to_string(new.authors,' '),'')||' '||coalesce(new.description,'')||' '||
    coalesce(array_to_string(new.subjects,' '),''));
  return new;
end; $$;
commit;