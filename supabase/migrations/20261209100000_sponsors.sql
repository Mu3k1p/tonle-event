-- Per-sponsor identity + unique join code.
-- Tier is a display label, not an access gate.

create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  logo_url text check (logo_url is null or length(logo_url) <= 500),
  tier_label text check (tier_label is null or length(tier_label) <= 40),
  booth_id uuid references public.booths(id) on delete set null,
  code text not null check (code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now(),
  unique (workspace_id, code)
);

create index if not exists sponsors_ws_idx on public.sponsors (workspace_id);

alter table public.sponsors enable row level security;
-- Service role writes; the API enforces role rules. No user policy yet.

-- Which sponsor a sponsor-role member represents.
alter table public.memberships
  add column if not exists sponsor_id uuid references public.sponsors(id) on delete set null;

create index if not exists memberships_sponsor_idx
  on public.memberships (sponsor_id)
  where sponsor_id is not null;
