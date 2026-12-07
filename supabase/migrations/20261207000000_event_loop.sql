-- Tonle Events: Phases 3 through 7 schema.
--
-- stops, check_ins, announcements, feedback, raffle_tickets. All join to
-- workspaces via workspace_id and have RLS so a member of workspace A
-- cannot see workspace B's rows.

-- ---------------------------------------------------------------------------
-- stops
-- ---------------------------------------------------------------------------

create table if not exists public.stops (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  description text check (description is null or length(description) <= 500),
  address text check (address is null or length(address) <= 200),
  starts_at timestamptz,
  ends_at timestamptz,
  order_index int not null default 0,
  lead_user_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists stops_workspace_idx on public.stops (workspace_id);
create index if not exists stops_order_idx on public.stops (workspace_id, order_index);

alter table public.workspaces
  add column if not exists current_stop_id uuid references public.stops(id) on delete set null;

-- ---------------------------------------------------------------------------
-- check_ins
-- ---------------------------------------------------------------------------

create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  stop_id uuid not null references public.stops(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  idempotency_key text,
  unique (stop_id, user_id)
);

create index if not exists check_ins_workspace_idx on public.check_ins (workspace_id);
create index if not exists check_ins_stop_idx on public.check_ins (stop_id);
create unique index if not exists check_ins_idem_idx
  on public.check_ins (workspace_id, user_id, idempotency_key)
  where idempotency_key is not null;

-- ---------------------------------------------------------------------------
-- announcements (broadcast)
-- ---------------------------------------------------------------------------

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  author_user_id uuid not null references public.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  sent_at timestamptz not null default now()
);

create index if not exists announcements_workspace_idx
  on public.announcements (workspace_id, sent_at desc);

-- ---------------------------------------------------------------------------
-- feedback (per stop per user)
-- ---------------------------------------------------------------------------

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  stop_id uuid not null references public.stops(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or length(comment) <= 500),
  created_at timestamptz not null default now(),
  idempotency_key text,
  unique (stop_id, user_id)
);

create index if not exists feedback_workspace_idx on public.feedback (workspace_id);
create index if not exists feedback_stop_idx on public.feedback (stop_id);

-- ---------------------------------------------------------------------------
-- raffle_tickets
-- Awarded automatically on feedback submit. Workspace owner picks a winner.
-- ---------------------------------------------------------------------------

create table if not exists public.raffle_tickets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  source text not null check (source in ('feedback', 'check_in', 'manual')),
  source_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists raffle_workspace_idx on public.raffle_tickets (workspace_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.stops enable row level security;
alter table public.check_ins enable row level security;
alter table public.announcements enable row level security;
alter table public.feedback enable row level security;
alter table public.raffle_tickets enable row level security;

drop policy if exists stops_member_select on public.stops;
create policy stops_member_select on public.stops
  for select to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.workspace_id = stops.workspace_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

drop policy if exists check_ins_self_select on public.check_ins;
create policy check_ins_self_select on public.check_ins
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists check_ins_staff_select on public.check_ins;
create policy check_ins_staff_select on public.check_ins
  for select to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.workspace_id = check_ins.workspace_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role in ('owner', 'organizer', 'stop_lead', 'crew', 'sponsor')
    )
  );

drop policy if exists announcements_member_select on public.announcements;
create policy announcements_member_select on public.announcements
  for select to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.workspace_id = announcements.workspace_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

drop policy if exists feedback_self_select on public.feedback;
create policy feedback_self_select on public.feedback
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists feedback_staff_select on public.feedback;
create policy feedback_staff_select on public.feedback
  for select to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.workspace_id = feedback.workspace_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role in ('owner', 'organizer', 'stop_lead', 'sponsor')
    )
  );

drop policy if exists raffle_staff_select on public.raffle_tickets;
create policy raffle_staff_select on public.raffle_tickets
  for select to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.workspace_id = raffle_tickets.workspace_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role in ('owner', 'organizer')
    )
  );
