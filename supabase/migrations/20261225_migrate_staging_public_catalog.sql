begin;

create table if not exists public.library_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.library_disciplines (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.library_categories(id) on delete cascade,
  name text not null,
  slug text not null unique,
  description text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.book_disciplines (
  book_id uuid not null references public.books(id) on delete cascade,
  discipline_id uuid not null references public.library_disciplines(id) on delete cascade,
  is_primary boolean not null default false,
  assigned_by text not null default 'manual',
  created_at timestamptz not null default now(),
  primary key (book_id, discipline_id)
);

create table if not exists public.eritaj_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text,
  resource_type text not null default 'ouvrage_litteraire',
  language text not null default 'fr',
  publication_year integer,
  source_name text not null default 'Google Drive — lien fourni par le propriétaire',
  source_url text,
  access_url text,
  rights_status text not null default 'rights_unverified',
  rights_note text,
  verification_note text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  origin_table text,
  origin_record_id uuid,
  document_type text,
  source_metadata jsonb
);

create table if not exists public.eritaj_legal_texts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  issuing_authority text,
  publication_year integer,
  language text not null default 'fr',
  instrument_type text,
  subject_area text,
  source_name text not null,
  source_url text not null,
  access_url text,
  official_gazette_reference text,
  legal_status text not null default 'à vérifier',
  rights_note text,
  verification_note text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.eritaj_academic_works (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text,
  institution text,
  faculty_department text,
  degree_level text,
  category text not null default 'Mémoires de licence',
  publication_year integer,
  language text not null default 'fr',
  source_name text not null,
  source_url text not null,
  access_url text not null,
  access_status text not null default 'catalogue_record',
  rights_note text,
  verification_note text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tchala_ueh_public_catalog (
  id uuid primary key default gen_random_uuid(),
  institution_name text,
  institution_code text,
  subject_name text,
  title text,
  exam_years integer[],
  year_label text,
  source_name text,
  verification_status text,
  rights_status text,
  tchala_ueh_exam_entities jsonb
);

create table if not exists public.tchala_ueh_member_catalog (
  id uuid primary key default gen_random_uuid(),
  access_url text,
  verification_status text,
  rights_status text
);

create table if not exists public.baccalaureat_resources (
  source_document_id integer primary key,
  title text not null,
  subject text,
  exam_year_text text,
  series_raw text,
  session text,
  exam_type_raw text,
  file_format text,
  source_url text,
  access_url text,
  source_verification_status text,
  verification_status text not null default 'pending',
  verification_note text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  workflow_status text not null default 'a_integrer'
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  status text not null default 'draft',
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.donation_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  goal_amount numeric,
  currency text not null default 'USD',
  public_instructions text,
  status text not null default 'draft',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_feedback (
  id bigint generated always as identity primary key,
  user_id uuid,
  subject text,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  announcement_id uuid references public.announcements(id) on delete cascade,
  title text not null,
  body text,
  notification_type text not null default 'announcement',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.library_categories enable row level security;
alter table public.library_disciplines enable row level security;
alter table public.book_disciplines enable row level security;
alter table public.eritaj_resources enable row level security;
alter table public.eritaj_legal_texts enable row level security;
alter table public.eritaj_academic_works enable row level security;
alter table public.tchala_ueh_public_catalog enable row level security;
alter table public.tchala_ueh_member_catalog enable row level security;
alter table public.baccalaureat_resources enable row level security;
alter table public.announcements enable row level security;
alter table public.donation_campaigns enable row level security;

drop policy if exists library_categories_public_read on public.library_categories;
create policy library_categories_public_read on public.library_categories
  for select using (is_active = true);

drop policy if exists library_disciplines_public_read on public.library_disciplines;
create policy library_disciplines_public_read on public.library_disciplines
  for select using (is_active = true);

drop policy if exists eritaj_resources_public_read on public.eritaj_resources;
create policy eritaj_resources_public_read on public.eritaj_resources
  for select using (is_published = true);

drop policy if exists eritaj_legal_texts_public_read on public.eritaj_legal_texts;
create policy eritaj_legal_texts_public_read on public.eritaj_legal_texts
  for select using (is_published = true);

drop policy if exists eritaj_academic_works_public_read on public.eritaj_academic_works;
create policy eritaj_academic_works_public_read on public.eritaj_academic_works
  for select using (is_published = true);

drop policy if exists tchala_public_read on public.tchala_ueh_public_catalog;
create policy tchala_public_read on public.tchala_ueh_public_catalog
  for select using (true);

drop policy if exists baccalaureat_resources_public_read on public.baccalaureat_resources;
create policy baccalaureat_resources_public_read on public.baccalaureat_resources
  for select using (is_published = true);

drop policy if exists announcements_public_read on public.announcements;
create policy announcements_public_read on public.announcements
  for select using (status = 'published');

drop policy if exists donation_campaigns_public_read on public.donation_campaigns;
create policy donation_campaigns_public_read on public.donation_campaigns
  for select using (status = 'published');

commit;
