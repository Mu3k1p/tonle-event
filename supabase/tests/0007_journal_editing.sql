-- journal.save_article. Run with: supabase test db
begin;
select plan(9);

truncate public.memberships, public.workspaces, public.users restart identity cascade;
insert into public.users (id, telegram_id, first_name) values ('11111111-1111-1111-1111-111111111111', 40001, 'Owner');
insert into public.workspaces (id, name, kind, owner_user_id, join_code) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TONLE', 'simple', '11111111-1111-1111-1111-111111111111', 'TONLE2'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'OTHER', 'simple', '11111111-1111-1111-1111-111111111111', 'OTHER2');
select journal.bootstrap_workspace('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null);
select journal.bootstrap_workspace('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', null);
insert into journal.authors (id, workspace_id, name, slug) values
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A', 'a');

create temp table t as select
  (select id from journal.categories where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' limit 1) as cat,
  (select id from journal.categories where workspace_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' limit 1) as other_cat;

create temp table ids (n int, id uuid);
insert into ids select 1, journal.save_article('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
  jsonb_build_object('title', 'First', 'slug', 'story', 'category_id', (select cat from t), 'author_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
    'tags', jsonb_build_array(jsonb_build_object('name', 'Web', 'slug', 'web')),
    'references', jsonb_build_array(jsonb_build_object('title', 'Source one', 'source_url', 'https://example.com'))));
insert into ids select 2, journal.save_article('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
  jsonb_build_object('title', 'Second', 'slug', 'story', 'category_id', (select cat from t), 'author_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc'));

select is((select status from journal.articles where id = (select id from ids where n = 1)), 'draft'::journal.article_status, 'new articles start as drafts');
select is((select slug from journal.articles where id = (select id from ids where n = 2)), 'story-2', 'a taken slug gets -2');
select is((select count(*) from journal.article_tags where article_id = (select id from ids where n = 1)), 1::bigint, 'tags are attached');
select is((select count(*) from journal.article_references where article_id = (select id from ids where n = 1)), 1::bigint, 'sources are saved');

select throws_like(
  format($q$select journal.save_article('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null,
    jsonb_build_object('title', 'X', 'slug', 'x', 'category_id', %L, 'author_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc'))$q$, (select other_cat from t)),
  'invalid_reference: category%', 'another workspace''s category is refused');

-- publish the first, then rename it: the old address must redirect
update journal.articles set status = 'published', published_at = now() - interval '1 hour' where id = (select id from ids where n = 1);
select journal.save_article('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
  jsonb_build_object('article_id', (select id from ids where n = 1), 'title', 'First renamed', 'slug', 'renamed',
    'category_id', (select cat from t), 'author_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'is_featured', true));
select is(journal.resolve_slug('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'story'), 'renamed', 'the old address of a public article redirects');
select is((select count(*) from journal.article_revisions where article_id = (select id from ids where n = 1)), 1::bigint, 'the previous version is kept');
select is((select count(*) from journal.article_tags where article_id = (select id from ids where n = 1)), 0::bigint, 'tags left out are removed');

select journal.save_article('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111',
  jsonb_build_object('article_id', (select id from ids where n = 2), 'title', 'Second', 'slug', 'story-2',
    'category_id', (select cat from t), 'author_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'is_featured', true));
select is((select count(*) from journal.articles where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and is_featured), 1::bigint,
  'featuring a story un-features the previous one');

select * from finish();
rollback;
