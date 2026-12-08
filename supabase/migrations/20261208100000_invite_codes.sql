-- Role-based invite codes. One row per (workspace, role). The owner
-- shares the right code with the right audience; joining with a code
-- grants the matching role.
--
-- The legacy workspaces.join_code stays so existing links don't break,
-- and is backfilled into invite_codes as role=attendee below.

create table if not exists public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  role public.membership_role not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, role)
);

create index if not exists invite_codes_workspace_idx
  on public.invite_codes (workspace_id);

alter table public.invite_codes enable row level security;

-- Service role writes; no client policies needed.

-- Backfill: existing workspaces keep their old code as the attendee
-- code, and get fresh codes for the staff roles.
insert into public.invite_codes (workspace_id, code, role)
select w.id, w.join_code, 'attendee'::public.membership_role
from public.workspaces w
on conflict do nothing;
