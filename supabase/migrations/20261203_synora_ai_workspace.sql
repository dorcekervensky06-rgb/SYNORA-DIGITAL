-- SYNORA AI workspace: private PDF storage and owner-scoped access.
-- Apply this migration in the Supabase SQL editor before enabling PDF uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-documents', 'user-documents', false, 6291456, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 6291456,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Users upload own SYNORA PDFs" on storage.objects;
create policy "Users upload own SYNORA PDFs" on storage.objects
for insert to authenticated with check (
  bucket_id = 'user-documents' and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users read own SYNORA PDFs" on storage.objects;
create policy "Users read own SYNORA PDFs" on storage.objects
for select to authenticated using (
  bucket_id = 'user-documents' and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users delete own SYNORA PDFs" on storage.objects;
create policy "Users delete own SYNORA PDFs" on storage.objects
for delete to authenticated using (
  bucket_id = 'user-documents' and (storage.foldername(name))[1] = auth.uid()::text
);
