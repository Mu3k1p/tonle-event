-- Partner / sponsor booths at an event. Owner and organizer edit them;
-- everyone in the workspace reads them.

create table if not exists public.booths (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  sponsor_name text check (sponsor_name is null or length(sponsor_name) <= 80),
  description text check (description is null or length(description) <= 500),
  location text check (location is null or length(location) <= 200),
  logo_url text check (logo_url is null or length(logo_url) <= 500),
  website_url text check (website_url is null or length(website_url) <= 500),
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists booths_ws_idx on public.booths (workspace_id, order_index);

alter table public.booths enable row level security;
-- Service role writes; the API enforces role rules. No user policy yet.
