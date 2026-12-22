-- Keep audit identifiers immutable even if a user account is later deleted.
-- This avoids ON DELETE SET NULL updates conflicting with append-only enforcement.
begin;
alter table public.admin_audit_logs
  drop constraint if exists admin_audit_logs_actor_user_id_fkey;
alter table public.admin_audit_logs
  drop constraint if exists admin_audit_logs_target_user_id_fkey;
commit;