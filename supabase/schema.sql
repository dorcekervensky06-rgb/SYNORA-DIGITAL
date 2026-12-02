-- SYNORA DIGITAL — initial database schema
-- Run this file in Supabase SQL Editor for the SYNORA project.
-- Security model: authenticated users own their private data; only admins manage catalogue data.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  authors text[] not null default '{}',
  publisher text,
  publication_year integer check (publication_year is null or publication_year between 1000 and 2200),
  language text,
  isbn text,
  doi text,
  description text,
  subjects text[] not null default '{}',
  search_vector tsvector,
  document_type text not null default 'book',
  source_name text,
  source_url text,
  access_url text,
  rights_status text not null default 'rights_unverified'
    check (rights_status in ('public_domain_verified','open_access_licensed','free_access_authorized','limited_access','bibliographic_record_only','rights_unverified','permission_required')),
  rights_note text,
  cover_url text,
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_book_search_vector()
returns trigger
language plpgsql
as $
begin
  new.search_vector :=
    to_tsvector('simple', coalesce(new.title, '') || ' ' ||
      coalesce(array_to_string(new.authors, ' '), '') || ' ' ||
      coalesce(new.description, '') || ' ' ||
      coalesce(array_to_string(new.subjects, ' '), ''));
  return new;
end;
$;

drop trigger if exists books_search_vector_update on public.books;
create trigger books_search_vector_update
before insert or update of title, authors, description, subjects
on public.books
for each row execute procedure public.set_book_search_vector();

create unique index if not exists books_isbn_unique on public.books (isbn) where isbn is not null and isbn <> '';
create unique index if not exists books_doi_unique on public.books (lower(doi)) where doi is not null and doi <> '';
create index if not exists books_search_vector_idx on public.books using gin (search_vector);
create index if not exists books_subjects_idx on public.books using gin(subjects);
create index if not exists books_published_idx on public.books(is_published, created_at desc);

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz,
  user_agent text,
  device_label text,
  created_at timestamptz not null default now()
);
create index if not exists user_sessions_active_idx on public.user_sessions(last_seen_at desc) where ended_at is null;
create index if not exists user_sessions_user_idx on public.user_sessions(user_id, started_at desc);

create table if not exists public.activity_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  session_id uuid references public.user_sessions(id) on delete set null,
  module text not null check (module in ('library','ai','account','platform')),
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_events_created_idx on public.activity_events(created_at desc);
create index if not exists activity_events_user_idx on public.activity_events(user_id, created_at desc);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  extracted_text text,
  processing_status text not null default 'uploaded'
    check (processing_status in ('uploaded','processing','processed','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_owner_idx on public.documents(owner_id, created_at desc);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Nouvelle conversation',
  module text not null default 'ai' check (module in ('ai','library')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_user_idx on public.conversations(user_id, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.admin_dashboard_metrics()
returns table (
  total_users bigint,
  active_sessions bigint,
  logins_today bigint,
  published_books bigint,
  searches_today bigint,
  documents_analyzed bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
  select
    (select count(*) from auth.users),
    (select count(*) from public.user_sessions s where s.ended_at is null and s.last_seen_at >= now() - interval '5 minutes'),
    (select count(*) from public.user_sessions s where s.started_at >= date_trunc('day', now())),
    (select count(*) from public.books b where b.is_published = true),
    (select count(*) from public.activity_events e where e.event_type = 'search' and e.created_at >= date_trunc('day', now())),
    (select count(*) from public.documents d where d.processing_status = 'processed');
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();
drop trigger if exists books_updated_at on public.books;
create trigger books_updated_at before update on public.books
for each row execute procedure public.set_updated_at();
drop trigger if exists documents_updated_at on public.documents;
create trigger documents_updated_at before update on public.documents
for each row execute procedure public.set_updated_at();
drop trigger if exists conversations_updated_at on public.conversations;
create trigger conversations_updated_at before update on public.conversations
for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.user_sessions enable row level security;
alter table public.activity_events enable row level security;
alter table public.documents enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()));
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Published books are readable" on public.books;
create policy "Published books are readable" on public.books for select to anon, authenticated using (is_published = true or public.is_admin());
drop policy if exists "Admins manage books" on public.books;
create policy "Admins manage books" on public.books for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users manage own sessions" on public.user_sessions;
create policy "Users manage own sessions" on public.user_sessions for all to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users insert own events" on public.activity_events;
create policy "Users insert own events" on public.activity_events for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Users and admins read events" on public.activity_events;
create policy "Users and admins read events" on public.activity_events for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users manage own documents" on public.documents;
create policy "Users manage own documents" on public.documents for all to authenticated using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Users manage own conversations" on public.conversations;
create policy "Users manage own conversations" on public.conversations for all to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users manage messages in own conversations" on public.messages;
create policy "Users manage messages in own conversations" on public.messages for all to authenticated
using (exists (select 1 from public.conversations c where c.id = conversation_id and (c.user_id = auth.uid() or public.is_admin())))
with check (exists (select 1 from public.conversations c where c.id = conversation_id and (c.user_id = auth.uid() or public.is_admin())));

-- SECURITY NOTE:
-- After creating your own account, promote it to administrator manually in the Supabase SQL Editor:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR-ACCOUNT-EMAIL');
-- Never expose the service-role key in browser code or commit real secrets to Git.
