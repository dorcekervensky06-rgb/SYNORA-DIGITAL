-- Guarantee owner continuity and permit one-time initial owner bootstrap from trusted SQL Editor.
begin;
create or replace function private.protect_profile_role()
returns trigger language plpgsql security definer
set search_path = public, auth, pg_temp as $$
begin
  if old.role='owner' and new.role<>'owner' then
    raise exception 'The owner role cannot be removed.' using errcode='42501';
  end if;
  if new.role is distinct from old.role
     and coalesce(auth.jwt()->>'role','') <> 'service_role'
     and not (session_user='postgres' and coalesce(current_setting('app.synora_owner_bootstrap',true),'')='on') then
    raise exception 'Role changes must use the trusted server routine.' using errcode='42501';
  end if;
  return new;
end; $$;

create or replace function private.prevent_owner_profile_deletion()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if old.role='owner' then
    raise exception 'Transfer ownership before deleting this account.' using errcode='42501';
  end if;
  return old;
end; $$;
drop trigger if exists profiles_prevent_owner_deletion on public.profiles;
create trigger profiles_prevent_owner_deletion before delete on public.profiles
for each row execute function private.prevent_owner_profile_deletion();
revoke all on function private.prevent_owner_profile_deletion() from public, anon, authenticated;

create or replace function public.admin_bootstrap_owner(target_user_id uuid)
returns void language plpgsql security definer
set search_path = public, auth, pg_temp as $$
declare target_previous_role text;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' and session_user <> 'postgres' then
    raise exception 'Access denied.' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('synora_owner_bootstrap'));
  if exists(select 1 from public.profiles where role='owner') then
    raise exception 'An owner already exists.' using errcode='23505';
  end if;
  select role into target_previous_role from public.profiles where id=target_user_id for update;
  if not found then raise exception 'Profile not found.' using errcode='P0002'; end if;
  perform set_config('app.synora_owner_bootstrap','on',true);
  update public.profiles set role='owner' where id=target_user_id;
  insert into public.admin_audit_logs(actor_user_id,target_user_id,action,previous_role,new_role,metadata)
  values(target_user_id,target_user_id,'owner_bootstrapped',target_previous_role,'owner',
    jsonb_build_object('method','one-time-bootstrap'));
end; $$;
revoke all on function public.admin_bootstrap_owner(uuid) from public, anon, authenticated;
grant execute on function public.admin_bootstrap_owner(uuid) to service_role;
commit;