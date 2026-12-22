-- Remove legacy exposed trigger routine and permit reading entities only
-- when their parent TCHALA UEH exam is published and verified.
begin;
drop function if exists public.protect_profile_role();
drop policy if exists "Public can read entities for published verified TCHALA exams"
  on public.tchala_ueh_exam_entities;
create policy "Public can read entities for published verified TCHALA exams"
  on public.tchala_ueh_exam_entities
  for select to anon, authenticated
  using (exists (
    select 1 from public.tchala_ueh_exams e
    where e.id = exam_id and e.is_published = true and e.verification_status = 'verified'
  ));
commit;