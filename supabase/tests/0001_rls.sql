-- RLS tests for Phase 1. Run with: supabase test db
-- Requires pgtap: create extension if not exists pgtap with schema extensions;

begin;
select plan(8);

-- Seed two users, two workspaces, memberships
truncate public.memberships, public.workspaces, public.users restart identity cascade;

insert into public.users (id, telegram_id, first_name) values
  ('11111111-1111-1111-1111-111111111111', 10001, 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 10002, 'Bob');

insert into public.workspaces (id, name, kind, owner_user_id, join_code) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Alice Tour', 'tour',
   '11111111-1111-1111-1111-111111111111', 'ABC234'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Bob Tour', 'tour',
   '22222222-2222-2222-2222-222222222222', 'XYZ789');

insert into public.memberships (workspace_id, user_id, role, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   '11111111-1111-1111-1111-111111111111', 'owner', 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   '22222222-2222-2222-2222-222222222222', 'owner', 'active');

-- Simulate Alice as the authenticated user.
set local role authenticated;
set local request.jwt.claims to
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- 1. Alice sees her own user row
select is(
  (select count(*) from public.users where id = '11111111-1111-1111-1111-111111111111'),
  1::bigint,
  'alice sees her own user row'
);

-- 2. Alice does not see Bob's user row
select is(
  (select count(*) from public.users where id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'alice cannot see bobs user row'
);

-- 3. Alice sees her own workspace
select is(
  (select count(*) from public.workspaces
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  1::bigint,
  'alice sees workspace she owns'
);

-- 4. Alice does not see Bob's workspace
select is(
  (select count(*) from public.workspaces
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  0::bigint,
  'alice cannot see bobs workspace'
);

-- 5. Alice sees her own membership
select is(
  (select count(*) from public.memberships
    where user_id = '11111111-1111-1111-1111-111111111111'),
  1::bigint,
  'alice sees her own membership'
);

-- 6. Alice does not see Bob's membership
select is(
  (select count(*) from public.memberships
    where user_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'alice cannot see bobs membership'
);

-- Switch to anonymous: nothing should be visible
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

-- 7. Anonymous sees no users
select is(
  (select count(*) from public.users),
  0::bigint,
  'anonymous cannot see any users'
);

-- 8. Anonymous sees no workspaces
select is(
  (select count(*) from public.workspaces),
  0::bigint,
  'anonymous cannot see any workspaces'
);

select finish();
rollback;
