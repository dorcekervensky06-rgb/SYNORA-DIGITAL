-- Keep unverified or permission-restricted documents out of public publication.
update public.books
set is_published=false, updated_at=now(),
    rights_note=coalesce(nullif(rights_note,''),'Publication suspendue automatiquement : droits non vérifiés ou autorisation préalable requise.')
where is_published=true and rights_status in ('rights_unverified','permission_required');

update public.eritaj_resources
set is_published=false, updated_at=now(),
    verification_note=coalesce(nullif(verification_note,''),'Publication suspendue automatiquement : droits non vérifiés ou autorisation préalable requise.')
where is_published=true and rights_status in ('rights_unverified','permission_required');

update public.baccalaureat_exams
set is_published=false, updated_at=now(),
    verification_note=coalesce(nullif(verification_note,''),'Publication suspendue : vérification du document en attente.')
where is_published=true and verification_status='pending';

update public.tchala_ueh_exams
set is_published=false, updated_at=now(),
    verification_note=coalesce(nullif(verification_note,''),'Publication suspendue : vérification du document en attente.')
where is_published=true and verification_status='pending';

update public.tchala_preparation_resources
set is_published=false, updated_at=now()
where is_published=true and verification_status='pending';

-- Link every TCHALA record to its institution(s), preserving multi-institution records.
insert into public.tchala_ueh_exam_entities (exam_id,institution_code,institution_name)
select e.id, m.code,
  case m.code
    when 'ENS' then 'École Normale Supérieure'
    when 'IERAH' then 'Institut d’Études et de Recherches Africaines d’Haïti / ISERSS'
    when 'FDSE' then 'Faculté de Droit et des Sciences Économiques'
    when 'INAGHEI' then 'Institut National d’Administration, de Gestion et des Hautes Études Internationales'
    else e.institution_name
  end
from public.tchala_ueh_exams e
cross join lateral unnest(
  case
    when e.institution_code='FDSEINAGHEI' then array['FDSE','INAGHEI']::text[]
    when e.institution_code='ENS/IERAH' then array['ENS','IERAH']::text[]
    else array[e.institution_code]::text[]
  end
) as m(code)
on conflict (exam_id,institution_code) do nothing;

-- Editable official social links.
create table if not exists public.site_social_links (
  platform text primary key check (platform in ('facebook','instagram','tiktok','linkedin')),
  url text not null default '',
  is_active boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.site_social_links enable row level security;
grant select on public.site_social_links to anon, authenticated;
grant insert, update, delete on public.site_social_links to authenticated;
drop policy if exists "Public read active social links" on public.site_social_links;
drop policy if exists "Admins manage social links" on public.site_social_links;
create policy "Public read active social links"
  on public.site_social_links for select to anon, authenticated
  using (is_active = true);
create policy "Admins manage social links"
  on public.site_social_links for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
insert into public.site_social_links(platform,url,is_active)
values ('facebook','',false),('instagram','',false),('tiktok','',false),('linkedin','',false)
on conflict (platform) do nothing;

-- Public catalogue views expose metadata to visitors and release file URLs only to signed-in users.
create or replace view public.tchala_ueh_public_catalog
with (security_barrier = true)
as
select
  e.id,e.institution_name,e.institution_code,e.subject_name,e.title,e.exam_years,e.year_label,e.source_name,
  case when auth.uid() is not null and e.verification_status='verified' and e.rights_status='open' then e.access_url else null end as access_url,
  e.verification_status,e.rights_status,
  coalesce((
    select jsonb_agg(jsonb_build_object('institution_code',x.institution_code,'institution_name',x.institution_name) order by x.institution_code)
    from public.tchala_ueh_exam_entities x where x.exam_id=e.id
  ),'[]'::jsonb) as tchala_ueh_exam_entities
from public.tchala_ueh_exams e where e.is_published=true;

create or replace view public.baccalaureat_public_catalog
with (security_barrier = true)
as
select
  e.original_document_id,e.title,e.subject,e.exam_year,e.series,e.exam_type,e.file_format,
  case when auth.uid() is not null and e.verification_status='file_verified' then e.access_url else null end as access_url,
  e.verification_status
from public.baccalaureat_exams e where e.is_published=true;

grant select on public.tchala_ueh_public_catalog to anon, authenticated;
grant select on public.baccalaureat_public_catalog to anon, authenticated;
revoke select on public.tchala_ueh_exams from anon, authenticated;
revoke select on public.tchala_ueh_exam_entities from anon, authenticated;
revoke select on public.baccalaureat_exams from anon, authenticated;

-- Anonymous users can browse book metadata but cannot retrieve source or file URLs.
revoke select on public.books from anon;
grant select (id,title,subtitle,authors,publisher,publication_year,language,isbn,description,subjects,search_vector,document_type,source_name,rights_status,rights_note,cover_url,is_published,created_by,created_at,updated_at) on public.books to anon;
grant select on public.books to authenticated;

-- Anonymous users can browse Heritage metadata, while source and document URLs require an account.
revoke select on public.eritaj_resources from anon;
grant select (id,title,author,resource_type,language,publication_year,source_name,rights_status,rights_note,verification_note,document_type,source_metadata,origin_table,origin_record_id,is_published,created_at,updated_at) on public.eritaj_resources to anon;
grant select on public.eritaj_resources to authenticated;

revoke select on public.eritaj_academic_works from anon;
grant select (id,title,author,institution,faculty_department,degree_level,category,publication_year,language,source_name,access_status,rights_note,verification_note,is_published,created_at,updated_at) on public.eritaj_academic_works to anon;
grant select on public.eritaj_academic_works to authenticated;

revoke select on public.eritaj_legal_texts from anon;
grant select (id,title,subtitle,issuing_authority,publication_year,language,instrument_type,subject_area,source_name,official_gazette_reference,legal_status,rights_note,verification_note,is_published,created_at,updated_at) on public.eritaj_legal_texts to anon;
grant select on public.eritaj_legal_texts to authenticated;
