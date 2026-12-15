-- Public counts never include drafts. Run with: supabase test db
begin;
select plan(3);

truncate public.memberships, public.workspaces, public.users restart identity cascade;
insert into public.users (id, telegram_id, first_name) values ('11111111-1111-1111-1111-111111111111', 40001, 'Owner');
insert into public.workspaces (id, name, kind, owner_user_id, join_code) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TONLE', 'simple', '11111111-1111-1111-1111-111111111111', 'TONLE2');
select journal.bootstrap_workspace('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null);
insert into journal.authors (id, workspace_id, name, slug) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A', 'a');
insert into journal.articles (id, workspace_id, title, slug, status, published_at, category_id, author_id)
select v.id::uuid, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', v.t, v.s, v.st::journal.article_status, v.p,
       (select id from journal.categories limit 1), 'cccccccc-cccc-cccc-cccc-cccccccccccc'
  from (values ('d0000000-0000-0000-0000-000000000001', 'Public', 'public', 'published', now() - interval '1 day'),
               ('d0000000-0000-0000-0000-000000000002', 'Draft', 'draft', 'draft', null)) as v(id, t, s, st, p);
insert into journal.article_views (workspace_id, article_id, visitor_hash)
select 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', a, repeat('a', 64)
  from unnest(array['d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002',
                    'd0000000-0000-0000-0000-000000000002']::uuid[]) as a;

set local role anon;
select is((select array_agg(article_id) from journal.trending('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')),
  array['d0000000-0000-0000-0000-000000000001'::uuid], 'trending lists public articles only, even when a draft has more views');
select is((select published from journal.public_stats('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')), 1::bigint, 'published count excludes drafts');
select is((select reads_30d from journal.public_stats('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')), 1::bigint, 'reads exclude views of drafts');
reset role;

select * from finish();
rollback;
