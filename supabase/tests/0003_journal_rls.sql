-- RLS tests for the Journal schema. Run with: supabase test db
-- Requires pgtap: create extension if not exists pgtap with schema extensions;
--
-- The public (anon) role may read only public content: articles that are
-- published, or scheduled and already due, plus what those pages need.
-- Journal staff read their own workspace only. Private tables stay closed.

begin;
select plan(20);

truncate public.memberships, public.workspaces, public.users restart identity cascade;

insert into public.users (id, telegram_id, first_name) values
  ('11111111-1111-1111-1111-111111111111', 20001, 'Dara'),
  ('22222222-2222-2222-2222-222222222222', 20002, 'Sokha');

insert into public.workspaces (id, name, kind, owner_user_id, join_code) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TONLE', 'simple',
   '11111111-1111-1111-1111-111111111111', 'TONLE2'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Other', 'simple',
   '22222222-2222-2222-2222-222222222222', 'OTHER3');

insert into journal.staff (workspace_id, user_id, role) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'editor'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'editor');

insert into journal.categories (id, workspace_id, name, slug, display_order, is_active) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Insights', 'insights', 1, true),
  ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Hidden', 'hidden', 2, false),
  ('c0000000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Other cat', 'other-cat', 1, true);

insert into journal.authors (id, workspace_id, name, slug) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Dara', 'dara'),
  ('a0000000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Sokha', 'sokha');

-- One article per status in workspace A, one draft in workspace B.
insert into journal.articles (id, workspace_id, title, slug, status, category_id, author_id, published_at, trashed_at) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Live', 'live', 'published',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', now() - interval '1 day', null),
  ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Due', 'due', 'scheduled',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', now() - interval '1 minute', null),
  ('e0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Future', 'future', 'scheduled',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', now() + interval '1 day', null),
  ('e0000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Draft', 'draft', 'draft',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', null, null),
  ('e0000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Review', 'review', 'in_review',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', null, null),
  ('e0000000-0000-0000-0000-000000000006', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Archived', 'archived', 'archived',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', now() - interval '9 days', null),
  ('e0000000-0000-0000-0000-000000000007', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Binned', 'binned', 'trash',
   'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', now() - interval '9 days', now()),
  ('e0000000-0000-0000-0000-000000000008', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'In hidden category', 'in-hidden', 'published',
   'c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', now() - interval '1 day', null),
  ('e0000000-0000-0000-0000-000000000009', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'B draft', 'b-draft', 'draft',
   'c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', null, null);

insert into journal.article_references (workspace_id, article_id, title) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001', 'Public source'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000004', 'Draft source');

insert into journal.article_revisions (workspace_id, article_id, snapshot) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'e0000000-0000-0000-0000-000000000001', '{}');

insert into journal.subscribers (workspace_id, email, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'reader@example.com', 'active');

insert into journal.activity_log (workspace_id, verb, target_label) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'article.publish', 'Live');

-- ---------------------------------------------------------------- anon
set local role anon;

select is((select count(*) from journal.articles), 3::bigint,
  'anon sees only published and due scheduled articles');
select is((select count(*) from journal.articles where status in ('draft','in_review','archived','trash')), 0::bigint,
  'anon never sees draft, in review, archived or trashed articles');
select is((select count(*) from journal.articles where slug = 'future'), 0::bigint,
  'anon does not see an article scheduled for the future');
select is((select count(*) from journal.categories), 2::bigint,
  'anon sees active categories only');
select is((select count(*) from journal.article_references), 1::bigint,
  'anon sees references of public articles only');
select is((select count(*) from journal.staff), 0::bigint, 'anon cannot read staff');
select is((select count(*) from journal.subscribers), 0::bigint, 'anon cannot read subscribers');
select is((select count(*) from journal.article_revisions), 0::bigint, 'anon cannot read revisions');
select is((select count(*) from journal.activity_log), 0::bigint, 'anon cannot read the activity log');
select throws_ok(
  $$insert into journal.articles (workspace_id, title, slug, category_id, author_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'x', 'x', 'c0000000-0000-0000-0000-000000000001',
            'a0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'anon cannot insert articles');

reset role;

-- ------------------------------------------------- staff of workspace A
set local role authenticated;
set local request.jwt.claims to
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is((select count(*) from journal.articles where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 8::bigint,
  'staff see every article in their own workspace');
select is((select count(*) from journal.articles where slug = 'b-draft'), 0::bigint,
  'staff cannot see drafts from another workspace');
select is((select count(*) from journal.article_revisions), 1::bigint, 'staff read their workspace revisions');
select is((select count(*) from journal.subscribers), 1::bigint, 'staff read their workspace subscribers');
select is((select count(*) from journal.staff), 1::bigint, 'staff see only their own workspace staff list');
select throws_ok(
  $$update journal.articles set status = 'published' where slug = 'draft'$$,
  '42501', null, 'staff cannot write directly; writes go through the server');

reset role;

-- ------------------------------------------------- staff of workspace B
set local role authenticated;
set local request.jwt.claims to
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*) from journal.articles where status = 'draft'), 1::bigint,
  'workspace B staff see only their own draft');
select is((select count(*) from journal.subscribers), 0::bigint,
  'workspace B staff cannot see workspace A subscribers');

reset role;

-- --------------------------------------------------------- constraints
select throws_ok(
  $$insert into journal.articles (workspace_id, title, slug, status, category_id, author_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bad', 'bad', 'published',
            'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'a published article must have a publication date');
select throws_ok(
  $$update journal.articles set is_featured = true where slug in ('live', 'due')$$,
  '23505', null, 'only one featured article per workspace');

select * from finish();
rollback;
