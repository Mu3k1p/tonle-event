-- The public key sees images and tags only once something public uses them, and
-- never sees private columns. Run with: supabase test db
begin;
select plan(8);
insert into public.users (id, telegram_id, first_name) values ('91111111-1111-1111-1111-111111111111', 90001, 'Owner');
insert into public.workspaces (id, name, kind, owner_user_id, join_code) values ('9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'T', 'simple', '91111111-1111-1111-1111-111111111111', 'TSTPRV');
select journal.bootstrap_workspace('9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null);
insert into journal.authors (id, workspace_id, name, slug, user_id) values ('9ccccccc-cccc-cccc-cccc-cccccccccccc', '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A', 'a', '91111111-1111-1111-1111-111111111111');
insert into journal.media (id, workspace_id, path, file_type, width, height, size_bytes, original_name) values
  ('9d000000-0000-0000-0000-000000000001', '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'uploads/2026/12/11111111111111111111111111111111.jpg', 'JPEG', 10, 10, 10, 'public.jpg'),
  ('9d000000-0000-0000-0000-000000000002', '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'uploads/2026/12/22222222222222222222222222222222.jpg', 'JPEG', 10, 10, 10, 'secret-launch.jpg'),
  ('9d000000-0000-0000-0000-000000000003', '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'uploads/2026/12/33333333333333333333333333333333.jpg', 'JPEG', 10, 10, 10, 'body.jpg');
insert into journal.articles (id, workspace_id, title, slug, status, published_at, category_id, author_id, cover_id, content, project_client, project_client_approved, created_by)
select v.id::uuid, '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', v.t, v.s, v.st::journal.article_status, v.p, (select id from journal.categories where workspace_id = '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' limit 1),
       '9ccccccc-cccc-cccc-cccc-cccccccccccc', v.c::uuid, v.body::jsonb, v.client, v.ok, '91111111-1111-1111-1111-111111111111'
  from (values
    ('9e000000-0000-0000-0000-000000000001', 'Pub', 'pub', 'published', now() - interval '1 day', '9d000000-0000-0000-0000-000000000001',
     '{"blocks":[{"type":"image","data":{"media_id":"9d000000-0000-0000-0000-000000000003"}}]}', 'Secret Client Co', false),
    ('9e000000-0000-0000-0000-000000000002', 'Draft', 'draft', 'draft', null::timestamptz, '9d000000-0000-0000-0000-000000000002', '{}', '', false)
  ) as v(id, t, s, st, p, c, body, client, ok);
insert into journal.tags (id, workspace_id, name, slug) values ('9f000000-0000-0000-0000-000000000001', '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Public tag', 'public-tag'), ('9f000000-0000-0000-0000-000000000002', '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Launch codename', 'launch-codename');
insert into journal.article_tags (workspace_id, article_id, tag_id) values ('9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '9e000000-0000-0000-0000-000000000001', '9f000000-0000-0000-0000-000000000001'), ('9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '9e000000-0000-0000-0000-000000000002', '9f000000-0000-0000-0000-000000000002');
set local role anon;
select is((select array_agg(id order by id) from journal.media where workspace_id = '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  array['9d000000-0000-0000-0000-000000000001', '9d000000-0000-0000-0000-000000000003']::uuid[], 'public key sees the cover and body image of a public article, not a draft''s image');
select is((select array_agg(slug) from journal.tags where workspace_id = '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), array['public-tag'], 'tags used only on drafts are hidden');
select throws_ok($$select project_client from journal.articles limit 1$$, '42501', null, 'the raw client name column is refused');
select is((select project_client_public from journal.articles where slug = 'pub' and workspace_id = '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), '', 'an unapproved client name reads as empty');
select throws_ok($$select created_by from journal.articles limit 1$$, '42501', null, 'who created an article is refused');
select throws_ok($$select original_name from journal.media limit 1$$, '42501', null, 'upload file names are refused');
select throws_ok($$select user_id from journal.authors limit 1$$, '42501', null, 'author user ids are refused');
reset role;
update journal.articles set project_client_approved = true where id = '9e000000-0000-0000-0000-000000000001';
set local role anon;
select is((select project_client_public from journal.articles where slug = 'pub' and workspace_id = '9aaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'Secret Client Co', 'once approved, the client name is shown');
reset role;
select * from finish();
rollback;
