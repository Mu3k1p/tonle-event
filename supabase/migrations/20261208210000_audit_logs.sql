-- Audit log: who did what, when. Writes go through the service role
-- (server-only), so no user policy is needed. Reads stay closed for now;
-- when an owner UI needs to show the log, add a per-workspace select
-- policy for owner/organizer.

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  actor_user_id uuid references public.users(id) on delete set null,
  action text not null check (length(action) between 1 and 80),
  target_type text check (target_type is null or length(target_type) <= 40),
  target_id text check (target_id is null or length(target_id) <= 80),
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_ws_idx
  on public.audit_logs (workspace_id, created_at desc);

alter table public.audit_logs enable row level security;
-- No policies yet: only the service role (which bypasses RLS) reads or writes.
