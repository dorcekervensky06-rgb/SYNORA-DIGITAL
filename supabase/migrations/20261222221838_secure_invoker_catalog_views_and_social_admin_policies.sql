-- Replace security-definer views with invoker-rights metadata and member views.
drop view if exists public.tchala_ueh_public_catalog;
drop view if exists public.tchala_ueh_member_catalog;
drop view if exists public.baccalaureat_public_catalog;
drop view if exists public.baccalaureat_member_catalog;

create view public.tchala_ueh_public_catalog
with (security_invoker = true, security_barrier = true)
as
select
  e.id,e.institution_name,e.institution_code,e.subject_name,e.title,e.exam_years,e.year_label,e.source_name,
  e.verification_status,e.rights_status,
  coalesce((
    select jsonb_agg(jsonb_build_object('institution_code',x.institution_code,'institution_name',x.institution_name) order by x.institution_code)
    from public.tchala_ueh_exam_entities x where x.exam_id=e.id
  ),'[]'::jsonb) as tchala_ueh_exam_entities
from public.tchala_ueh_exams e where e.is_published=true;

create view public.tchala_ueh_member_catalog
with (security_invoker = true, security_barrier = true)
as
select e.id,e.access_url,e.verification_status,e.rights_status
from public.tchala_ueh_exams e
where e.is_published=true and e.verification_status='verified' and e.rights_status='open';

create view public.baccalaureat_public_catalog
with (security_invoker = true, security_barrier = true)
as
select e.id,e.original_document_id,e.title,e.subject,e.exam_year,e.series,e.exam_type,e.file_format,e.verification_status
from public.baccalaureat_exams e where e.is_published=true;

create view public.baccalaureat_member_catalog
with (security_invoker = true, security_barrier = true)
as
select e.id,e.access_url,e.verification_status
from public.baccalaureat_exams e
where e.is_published=true and e.verification_status='file_verified';

grant select on public.tchala_ueh_public_catalog to anon,authenticated;
grant select on public.tchala_ueh_member_catalog to authenticated;
grant select on public.baccalaureat_public_catalog to anon,authenticated;
grant select on public.baccalaureat_member_catalog to authenticated;

drop policy if exists "Public can read published TCHALA exams" on public.tchala_ueh_exams;
create policy "Visitors read published TCHALA metadata"
  on public.tchala_ueh_exams for select to anon using (is_published=true);
create policy "Members read rights-cleared TCHALA exams"
  on public.tchala_ueh_exams for select to authenticated
  using (is_published=true and verification_status='verified' and rights_status='open');
revoke select on public.tchala_ueh_exams from anon,authenticated;
grant select (id,institution_name,institution_code,subject_name,title,exam_years,year_label,source_name,verification_status,rights_status,is_published,created_at,updated_at) on public.tchala_ueh_exams to anon;
grant select on public.tchala_ueh_exams to authenticated;
revoke select on public.tchala_ueh_exam_entities from anon,authenticated;
grant select on public.tchala_ueh_exam_entities to anon;

drop policy if exists "Public can read published baccalaureat exams" on public.baccalaureat_exams;
create policy "Visitors read published Bac metadata"
  on public.baccalaureat_exams for select to anon using (is_published=true);
create policy "Members read verified Bac exams"
  on public.baccalaureat_exams for select to authenticated
  using (is_published=true and verification_status='file_verified');
revoke select on public.baccalaureat_exams from anon,authenticated;
grant select (id,original_document_id,title,subject,exam_year,series,exam_type,file_format,verification_status,is_published,created_at,updated_at) on public.baccalaureat_exams to anon;
grant select on public.baccalaureat_exams to authenticated;

drop policy if exists "Public read active social links" on public.site_social_links;
drop policy if exists "Admins manage social links" on public.site_social_links;
create policy "Read active social links or admins"
  on public.site_social_links for select to anon,authenticated
  using (is_active=true or (select public.is_admin()));
create policy "Admins insert social links"
  on public.site_social_links for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins update social links"
  on public.site_social_links for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Admins delete social links"
  on public.site_social_links for delete to authenticated
  using ((select public.is_admin()));
create index if not exists site_social_links_updated_by_idx on public.site_social_links(updated_by);
