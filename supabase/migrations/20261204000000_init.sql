-- Tonle Events: Phase 1 schema.
--
-- Three tables so a Telegram user can create a workspace (group or tour)
-- with a join code, and see their own membership.
--
-- CLAUDE.md asks for workspace_id and RLS on every table. users and
-- workspaces are identity tables that sit above a single workspace
-- so they have no workspace_id column, but RLS is on all three.
--
-- Policies assume auth.uid() returns the tonle user's id. Phase 1
-- server routes use the service role and bypass RLS; the policies
-- protect data if the anon key were ever used directly from a client.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- enums
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.workspace_kind as enum ('tour', 'stop', 'simple');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.membership_role as enum (
    'owner', 'organizer', 'stop_lead', 'crew', 'attendee', 'sponsor'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.membership_status as enum ('active', 'pending', 'revoked');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- users: tonle identities, keyed by Telegram id
-- ---------------------------------------------------------------------------

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  telegram_id bigint not null unique,
  first_name text not null check (length(first_name) between 1 and 80),
  last_name text check (last_name is null or length(last_name) between 1 and 80),
  username text check (username is null or length(username) between 1 and 40),
  created_at timestamptz not null default now()
);

create index if not exists users_telegram_id_idx on public.users (telegram_id);

alter table public.users enable row level security;

drop policy if exists users_self_select on public.users;
create policy users_self_select on public.users
  for select
  to authenticated
  using (id = auth.uid());

-- ---------------------------------------------------------------------------
-- workspaces: groups or tours, each with a unique join code
-- ---------------------------------------------------------------------------

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  kind public.workspace_kind not null default 'simple',
  owner_user_id uuid not null references public.users(id) on delete restrict,
  join_code text not null unique check (join_code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);

create index if not exists workspaces_owner_idx on public.workspaces (owner_user_id);

alter table public.workspaces enable row level security;

drop policy if exists workspaces_member_select on public.workspaces;
create policy workspaces_member_select on public.workspaces
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.memberships m
      where m.workspace_id = workspaces.id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- ---------------------------------------------------------------------------
-- memberships: user <-> workspace with a role
-- ---------------------------------------------------------------------------

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role public.membership_role not null,
  status public.membership_status not null default 'active',
  joined_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create index if not exists memberships_user_idx on public.memberships (user_id);
create index if not exists memberships_workspace_idx on public.memberships (workspace_id);

alter table public.memberships enable row level security;

drop policy if exists memberships_self_select on public.memberships;
create policy memberships_self_select on public.memberships
  for select
  to authenticated
  using (user_id = auth.uid());
