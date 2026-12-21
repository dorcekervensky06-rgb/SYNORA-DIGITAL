-- Remove the superseded two-argument role RPC; only the owner-aware
-- three-argument routine remains available to the trusted server.
drop function if exists public.admin_set_user_role(uuid, text);