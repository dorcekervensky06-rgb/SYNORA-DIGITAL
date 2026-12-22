create table if not exists public.admin_workspace_records (
  id uuid primary key default gen_random_uuid(),
  area text not null check (area in ('projects','human_resources','crm','marketing','ai_operations','infrastructure','document_center')),
  title text not null check (char_length(btrim(title)) between 3 and 180),
  description text not null default '' check (char_length(description) <= 10000),
  status text not null default 'active' check (status in ('active','planned','paused','completed','archived')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists admin_workspace_records_area_updated_idx on public.admin_workspace_records(area, updated_at desc);
alter table public.admin_workspace_records enable row level security;
revoke all on table public.admin_workspace_records from anon, authenticated;
grant select, insert, update, delete on public.admin_workspace_records to service_role;
comment on table public.admin_workspace_records is 'Private administrative workspace records for SYNORA Parameters; accessible only through server-side service role APIs.';
