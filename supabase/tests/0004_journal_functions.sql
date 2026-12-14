-- Tests for the Journal's PL/pgSQL functions. Run with: supabase test db
-- Ported from the Django reference tests (workflow, scheduling, search, tracking).

begin;
select plan(29);

truncate public.memberships, public.workspaces, public.users restart identity cascade;

insert into public.users (id, telegram_id, first_name) values
  ('11111111-1111-1111-1111-111111111111', 30001, 'Editor');
insert into public.workspaces (id, name, kind, owner_user_id, join_code) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TONLE', 'simple', '11111111-1111-1111-1111-111111111111', 'TONLE2');
insert into journal.media (id, workspace_id, path, file_type, width, height, size_bytes, alt_text) values
  ('d0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'uploads/2026/12/0123456789abcdef0123456789abcdef.jpg', 'JPEG', 1600, 1000, 1000, 'Studio');
insert into journal.categories (id, workspace_id, name, slug, display_order, is_active) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Industry Insights', 'industry-insights', 1, true),
  ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Hidden', 'hidden', 2, false);
insert into journal.authors (id, workspace_id, name, slug) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Vannak Sok', 'vannak-sok');

-- A helper that creates a ready-to-publish article and returns its id.
create function pg_temp.ready(p_slug text, p_status journal.article_status default 'draft',
                              p_published timestamptz default null, p_trashed timestamptz default null)
returns uuid language sql as $$
  insert into journal.articles (workspace_id, title, slug, excerpt, content, status, category_id, author_id,
                                cover_id, cover_alt, published_at, trashed_at, content_text)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', initcap(replace(p_slug, '-', ' ')), p_slug, 'An excerpt',
          '{"blocks":[{"type":"paragraph","data":{"text":"Body"}}]}', p_status,
          'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
          'd0000000-0000-0000-0000-000000000001', 'Cover', p_published, p_trashed, 'Body')
  returning id;
$$;


-- ------------------------------------------------------------ transitions
select is((journal.apply_action(pg_temp.ready('a1'), 'submit', '11111111-1111-1111-1111-111111111111')).status, 'in_review'::journal.article_status,
  'submit moves a draft to review');
select is((journal.apply_action(pg_temp.ready('a2', 'in_review'), 'return_to_draft', '11111111-1111-1111-1111-111111111111')).status,
  'draft'::journal.article_status, 'return_to_draft moves review back to draft');

select is((journal.apply_action(pg_temp.ready('a3', 'in_review'), 'approve_publish', '11111111-1111-1111-1111-111111111111')).status,
  'published'::journal.article_status, 'approve_publish publishes');
select isnt((select published_at from journal.articles where slug = 'a3'), null, 'publishing sets the publication date');
select is((select count(*) from journal.article_revisions r join journal.articles a on a.id = r.article_id where a.slug = 'a3'),
  1::bigint, 'publishing records a revision');
select is((select count(*) from journal.activity_log where verb = 'article.approve_publish'), 1::bigint,
  'publishing is written to the activity log');

insert into journal.articles (workspace_id, title, slug, category_id, author_id)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bare', 'bare', 'c0000000-0000-0000-0000-000000000001',
          'a0000000-0000-0000-0000-000000000001');
select throws_like(
  $$select journal.apply_action((select id from journal.articles where slug = 'bare'), 'publish', '11111111-1111-1111-1111-111111111111')$$,
  'not_ready:%excerpt%cover%content%', 'publishing an incomplete article lists what is missing');

select is((journal.apply_action(pg_temp.ready('a4'), 'schedule', '11111111-1111-1111-1111-111111111111', now() + interval '2 days')).status,
  'scheduled'::journal.article_status, 'schedule with a future time');
select throws_like(
  $$select journal.apply_action(pg_temp.ready('a5'), 'schedule', '11111111-1111-1111-1111-111111111111', now() - interval '5 minutes')$$,
  'invalid_schedule%', 'scheduling in the past is refused');
select throws_like(
  $$select journal.apply_action(pg_temp.ready('a6'), 'schedule', '11111111-1111-1111-1111-111111111111')$$,
  'invalid_schedule%', 'scheduling needs a time');
select is((journal.apply_action((select id from journal.articles where slug = 'a4'), 'unschedule', '11111111-1111-1111-1111-111111111111')).published_at,
  null, 'unscheduling clears a future date');

select ok((journal.apply_action(pg_temp.ready('a7', 'published', now() - interval '3 days'), 'unpublish', '11111111-1111-1111-1111-111111111111')).published_at
  < now() - interval '2 days', 'unpublish keeps the original publication date');

select is((journal.apply_action(pg_temp.ready('a8', 'published', '2026-01-01T00:00:00Z'), 'archive', '11111111-1111-1111-1111-111111111111')).status,
  'archived'::journal.article_status, 'archive a published article');
select is((journal.apply_action((select id from journal.articles where slug = 'a8'), 'restore', '11111111-1111-1111-1111-111111111111')).published_at,
  '2026-01-01T00:00:00Z'::timestamptz, 'restoring an archived article republishes it with its original date');

update journal.articles set is_featured = true where slug = 'a8';
select is((journal.apply_action((select id from journal.articles where slug = 'a8'), 'trash', '11111111-1111-1111-1111-111111111111')).is_featured,
  false, 'trashing clears the featured flag');
select isnt((select trashed_at from journal.articles where slug = 'a8'), null, 'trashing records when');
select is((journal.apply_action((select id from journal.articles where slug = 'a8'), 'restore', '11111111-1111-1111-1111-111111111111')).status,
  'draft'::journal.article_status, 'restoring from trash always returns a draft');

select throws_like(
  $$select journal.apply_action(pg_temp.ready('a9', 'published', now()), 'delete_permanently', '11111111-1111-1111-1111-111111111111')$$,
  'invalid_transition%', 'only trashed articles can be deleted permanently');
select lives_ok(
  $$select journal.apply_action(pg_temp.ready('a10', 'trash', now(), now()), 'delete_permanently', '11111111-1111-1111-1111-111111111111')$$,
  'a trashed article can be deleted permanently');
select is((select count(*) from journal.articles where slug = 'a10'), 0::bigint, 'and it is gone');

select throws_like($$select journal.apply_action(pg_temp.ready('a11'), 'archive', '11111111-1111-1111-1111-111111111111')$$,
  'invalid_transition%', 'a draft cannot be archived');
select throws_like($$select journal.apply_action(pg_temp.ready('a12'), 'nonsense', '11111111-1111-1111-1111-111111111111')$$,
  'invalid_transition%', 'unknown actions are refused');

-- ------------------------------------------------------- scheduled jobs
select pg_temp.ready('due', 'scheduled', now() - interval '1 minute');
select pg_temp.ready('later', 'scheduled', now() + interval '1 hour');
select is(journal.publish_due(), 1, 'publish_due publishes only articles whose time has come');
select is((select status from journal.articles where slug = 'later'), 'scheduled'::journal.article_status,
  'a later article stays scheduled');

select pg_temp.ready('old-bin', 'trash', now() - interval '40 days', now() - interval '31 days');
select pg_temp.ready('new-bin', 'trash', now() - interval '10 days', now() - interval '5 days');
select is(journal.purge_trash(), 1, 'purge_trash deletes only articles past the 30-day default');

-- ---------------------------------------------------------------- search
select pg_temp.ready('websites-that-load-fast', 'published', now() - interval '2 days');
update journal.articles set content_text = 'notes on lighting a hotel lobby' where slug = 'websites-that-load-fast';
select pg_temp.ready('lighting-a-set', 'published', now() - interval '30 days');
insert into journal.articles (workspace_id, title, slug, status, category_id, author_id, published_at, content_text)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Lighting draft', 'lighting-draft', 'draft',
          'c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', null, 'lighting');

select is(
  (select array_agg(a.slug order by s.rank desc, a.published_at desc)
     from journal.search('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'lighting') s join journal.articles a on a.id = s.id),
  array['lighting-a-set', 'websites-that-load-fast'],
  'search ranks title matches first and never returns drafts');
select is((select count(*) from journal.search('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'vannak insights')), 4::bigint,
  'search matches author and category names, every term required');

-- -------------------------------------------------------------- tracking
select is(journal.record_view((select id from journal.articles where slug = 'lighting-a-set'), repeat('a', 64), 'google.com', 'mobile')
          and not journal.record_view((select id from journal.articles where slug = 'lighting-a-set'), repeat('a', 64), '', 'mobile'),
  true, 'a repeat view by the same visitor within 30 minutes counts once');

-- ------------------------------------------------------------ privileges
set local role authenticated;
select throws_ok($$select journal.apply_action(gen_random_uuid(), 'publish', gen_random_uuid())$$, '42501', null,
  'only the server (service role) can run apply_action');
reset role;

select * from finish();
rollback;
