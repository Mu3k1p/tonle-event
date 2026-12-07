-- pgTAP tests for Phase 3-7 tables. Workspace isolation for stops,
-- check_ins, announcements, feedback, and raffle_tickets.

begin;
select plan(10);

-- Set up two users and two workspaces.
do $$
declare
  u_alice uuid;
  u_bob uuid;
  w_a uuid;
  w_b uuid;
  stop_a uuid;
begin
  insert into public.users (telegram_id, first_name)
    values (1001, 'Alice') returning id into u_alice;
  insert into public.users (telegram_id, first_name)
    values (1002, 'Bob') returning id into u_bob;
  insert into public.workspaces (name, owner_user_id, join_code)
    values ('WS A', u_alice, 'TAAAAA') returning id into w_a;
  insert into public.workspaces (name, owner_user_id, join_code)
    values ('WS B', u_bob, 'TBBBBB') returning id into w_b;
  insert into public.memberships (workspace_id, user_id, role, status)
    values (w_a, u_alice, 'owner', 'active');
  insert into public.memberships (workspace_id, user_id, role, status)
    values (w_b, u_bob, 'owner', 'active');
  insert into public.stops (workspace_id, name) values (w_a, 'Kampot')
    returning id into stop_a;
  insert into public.check_ins (workspace_id, stop_id, user_id)
    values (w_a, stop_a, u_alice);
  insert into public.announcements (workspace_id, author_user_id, body)
    values (w_a, u_alice, 'Welcome');
  insert into public.feedback (workspace_id, stop_id, user_id, rating)
    values (w_a, stop_a, u_alice, 5);
  insert into public.raffle_tickets (workspace_id, user_id, source)
    values (w_a, u_alice, 'feedback');
end
$$;

-- RLS: Alice can see WS A stop.
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from public.users where telegram_id = 1001))::text,
  true);
select ok(
  (select count(*) from public.stops) = 1,
  'alice sees her stop'
);
select ok(
  (select count(*) from public.check_ins) = 1,
  'alice sees her check-in'
);
select ok(
  (select count(*) from public.announcements) = 1,
  'alice sees her announcement'
);
select ok(
  (select count(*) from public.feedback) = 1,
  'alice sees her feedback'
);
select ok(
  (select count(*) from public.raffle_tickets) = 1,
  'alice sees her raffle tickets (owner role)'
);

-- Switch to Bob. Bob must NOT see WS A's rows.
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from public.users where telegram_id = 1002))::text,
  true);
select ok(
  (select count(*) from public.stops) = 0,
  'bob does not see WS A stops'
);
select ok(
  (select count(*) from public.check_ins) = 0,
  'bob does not see WS A check-ins'
);
select ok(
  (select count(*) from public.announcements) = 0,
  'bob does not see WS A announcements'
);
select ok(
  (select count(*) from public.feedback) = 0,
  'bob does not see WS A feedback'
);
select ok(
  (select count(*) from public.raffle_tickets) = 0,
  'bob does not see WS A raffle tickets'
);

select * from finish();
rollback;
