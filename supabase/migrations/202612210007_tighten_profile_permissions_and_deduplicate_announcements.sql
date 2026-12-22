-- Tighten profile permissions and remove a duplicate announcement read policy.
-- Profile creation remains handled by the SECURITY DEFINER auth trigger.
revoke insert (id, display_name, role, created_at, updated_at)
  on table public.profiles from authenticated;
revoke update (role)
  on table public.profiles from authenticated;

-- Keep the canonical authenticated read policy; this older equivalent
-- policy duplicated the same visibility rule.
drop policy if exists "Published announcements are readable"
  on public.announcements;
