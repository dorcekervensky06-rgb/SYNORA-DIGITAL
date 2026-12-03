-- SYNORA DIGITAL — collection personnelle « Mes livres »
begin;
create table if not exists public.saved_books (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index if not exists saved_books_user_created_idx on public.saved_books (user_id, created_at desc);
alter table public.saved_books enable row level security;
drop policy if exists "Users manage own saved books" on public.saved_books;
create policy "Users manage own saved books" on public.saved_books for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.saved_books to authenticated;
commit;
