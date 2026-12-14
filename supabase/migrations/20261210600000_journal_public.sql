-- TONLE JOURNAL: read-only numbers for public pages.
-- article_views is private, so the public site gets counts only, and only for
-- articles that are already public. No visitor data leaves the database.

create or replace function journal.trending(p_workspace uuid, p_days int default 7, p_limit int default 5)
returns table (article_id uuid, views bigint)
language sql stable security definer
set search_path = ''
as $$
  select v.article_id, count(*) as views
    from journal.article_views v
    join journal.articles a on a.id = v.article_id
   where v.workspace_id = p_workspace
     and v.viewed_at >= now() - make_interval(days => least(greatest(p_days, 1), 90))
     and journal.article_is_public(a.status, a.published_at)
   group by v.article_id
   order by views desc, v.article_id
   limit least(greatest(p_limit, 1), 20);
$$;

create or replace function journal.public_stats(p_workspace uuid)
returns table (published bigint, reads_30d bigint)
language sql stable security definer
set search_path = ''
as $$
  select
    (select count(*) from journal.articles a
      where a.workspace_id = p_workspace and journal.article_is_public(a.status, a.published_at)),
    (select count(*) from journal.article_views v
      join journal.articles a on a.id = v.article_id
      where v.workspace_id = p_workspace and v.viewed_at >= now() - interval '30 days'
        and journal.article_is_public(a.status, a.published_at));
$$;

revoke all on function journal.trending(uuid, int, int) from public;
revoke all on function journal.public_stats(uuid) from public;
grant execute on function journal.trending(uuid, int, int) to anon, authenticated, service_role;
grant execute on function journal.public_stats(uuid) to anon, authenticated, service_role;

-- Old article addresses keep working after a slug change. Answers only for
-- public articles, so the redirect table itself stays private.
create or replace function journal.resolve_slug(p_workspace uuid, p_old_slug text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select a.slug
    from journal.slug_redirects r
    join journal.articles a on a.id = r.article_id
   where r.workspace_id = p_workspace and r.old_slug = p_old_slug
     and journal.article_is_public(a.status, a.published_at)
   limit 1;
$$;

revoke all on function journal.resolve_slug(uuid, text) from public;
grant execute on function journal.resolve_slug(uuid, text) to anon, authenticated, service_role;
