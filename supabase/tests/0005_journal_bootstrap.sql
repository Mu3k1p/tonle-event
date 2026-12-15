-- Tests for journal.bootstrap_workspace. Run with: supabase test db
begin;
select plan(5);

truncate public.memberships, public.workspaces, public.users restart identity cascade;
insert into public.users (id, telegram_id, first_name) values ('11111111-1111-1111-1111-111111111111', 40001, 'Owner');
insert into public.workspaces (id, name, kind, owner_user_id, join_code) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TONLE', 'simple', '11111111-1111-1111-1111-111111111111', 'TONLE2');

select journal.bootstrap_workspace('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');
select journal.bootstrap_workspace('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

select is(
  (select array_agg(slug order by display_order) from journal.categories where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  array['portfolio-projects', 'creative-process', 'industry-insights', 'brand-culture', 'services-solutions'],
  'the five pillar categories are created once, in order');
select is((select count(*) from journal.pages where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 2::bigint,
  'about and privacy pages are created once');
select ok((select needs_review from journal.pages where slug = 'privacy'), 'the privacy page is marked as draft text');
select is((select trash_retention_days from journal.settings where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 30::smallint,
  'settings start with a 30-day trash retention');
select is((select role from journal.staff where user_id = '11111111-1111-1111-1111-111111111111'), 'admin'::journal.journal_role,
  'the person who sets it up becomes the first admin');

select * from finish();
rollback;
