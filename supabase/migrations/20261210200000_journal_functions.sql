-- TONLE JOURNAL: business rules that must be atomic.
--
-- Server routes check WHO may act (roles live in TypeScript, next to the
-- session). These functions check WHAT may happen: legal status changes,
-- readiness to publish, dates, revisions and the activity log, all in one
-- transaction. They run as security definer and only the service role may
-- call them.
--
-- Errors are raised with messages that start with a stable code the server
-- maps to user-facing text: invalid_transition, invalid_schedule, not_ready.

create extension if not exists pg_trgm with schema extensions;

create index if not exists articles_title_trgm_idx on journal.articles using gin (title extensions.gin_trgm_ops);
create index if not exists articles_text_trgm_idx on journal.articles using gin (content_text extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- revision snapshot
-- ---------------------------------------------------------------------------

create or replace function journal.article_snapshot(p_article journal.articles)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'title', p_article.title,
    'slug', p_article.slug,
    'excerpt', p_article.excerpt,
    'content', p_article.content,
    'status', p_article.status,
    'category_id', p_article.category_id,
    'author_id', p_article.author_id,
    'cover_id', p_article.cover_id,
    'seo_title', p_article.seo_title,
    'seo_description', p_article.seo_description,
    'tags', coalesce((
      select jsonb_agg(t.name order by t.name)
      from journal.article_tags at join journal.tags t on t.id = at.tag_id
      where at.article_id = p_article.id
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------
-- readiness to publish
-- ---------------------------------------------------------------------------

create or replace function journal.publish_problems(p_article journal.articles)
returns text[]
language plpgsql stable
set search_path = ''
as $$
declare
  problems text[] := '{}';
  media_alt text;
begin
  if btrim(p_article.title) = '' then problems := array_append(problems, 'title'); end if;
  if btrim(p_article.excerpt) = '' then problems := array_append(problems, 'excerpt'); end if;
  if p_article.cover_id is null then
    problems := array_append(problems, 'cover');
  else
    select alt_text into media_alt from journal.media where id = p_article.cover_id;
    if btrim(p_article.cover_alt) = '' and btrim(coalesce(media_alt, '')) = '' then
      problems := array_append(problems, 'cover_alt');
    end if;
  end if;
  if jsonb_typeof(p_article.content -> 'blocks') is distinct from 'array'
     or jsonb_array_length(p_article.content -> 'blocks') = 0 then
    problems := array_append(problems, 'content');
  end if;
  return problems;
end;
$$;

-- ---------------------------------------------------------------------------
-- the transition table
-- ---------------------------------------------------------------------------

create or replace function journal.apply_action(
  p_article uuid,
  p_action text,
  p_actor uuid,
  p_when timestamptz default null
)
returns journal.articles
language plpgsql security definer
set search_path = ''
as $$
declare
  a journal.articles;
  before_status journal.article_status;
  sources journal.article_status[];
  problems text[];
begin
  select * into a from journal.articles where id = p_article for update;
  if not found then
    raise exception 'not_found: article %', p_article;
  end if;
  before_status := a.status;

  sources := case p_action
    when 'submit'             then array['draft']::journal.article_status[]
    when 'return_to_draft'    then array['in_review']::journal.article_status[]
    when 'approve_publish'    then array['in_review']::journal.article_status[]
    when 'publish'            then array['draft', 'in_review']::journal.article_status[]
    when 'schedule'           then array['draft', 'in_review']::journal.article_status[]
    when 'unschedule'         then array['scheduled']::journal.article_status[]
    when 'unpublish'          then array['published']::journal.article_status[]
    when 'archive'            then array['published']::journal.article_status[]
    when 'restore'            then array['archived', 'trash']::journal.article_status[]
    when 'trash'              then array['draft', 'in_review', 'scheduled', 'published', 'archived']::journal.article_status[]
    when 'delete_permanently' then array['trash']::journal.article_status[]
    else null
  end;

  if sources is null then
    raise exception 'invalid_transition: unknown action %', p_action;
  end if;
  if not (a.status = any (sources)) then
    raise exception 'invalid_transition: % is not possible while the article is %', p_action, a.status;
  end if;

  if p_action in ('publish', 'approve_publish', 'schedule') then
    problems := journal.publish_problems(a);
    if cardinality(problems) > 0 then
      raise exception 'not_ready:%', array_to_string(problems, ',');
    end if;
  end if;

  if p_action = 'delete_permanently' then
    insert into journal.activity_log (workspace_id, actor_user_id, verb, target_type, target_id, target_label, metadata)
    values (a.workspace_id, p_actor, 'article.delete_permanently', 'article', a.id::text, left(a.title, 300),
            jsonb_build_object('from', before_status));
    delete from journal.articles where id = a.id;
    return a;
  end if;

  if p_action in ('publish', 'approve_publish') then
    a.status := 'published';
    if a.published_at is null or a.published_at > now() then
      a.published_at := now();
    end if;
  elsif p_action = 'schedule' then
    if p_when is null or p_when <= now() then
      raise exception 'invalid_schedule: choose a time in the future';
    end if;
    a.status := 'scheduled';
    a.published_at := p_when;
  elsif p_action = 'unschedule' then
    a.status := 'draft';
    if a.published_at > now() then a.published_at := null; end if;
  elsif p_action = 'restore' then
    if a.status = 'trash' then
      a.status := 'draft';
      a.trashed_at := null;
    else
      a.status := 'published';
    end if;
  elsif p_action = 'trash' then
    a.status := 'trash';
    a.trashed_at := now();
    a.is_featured := false;
    a.is_selected := false;
  elsif p_action = 'submit' then
    a.status := 'in_review';
  else -- return_to_draft, unpublish, archive
    a.status := case p_action when 'archive' then 'archived'::journal.article_status else 'draft'::journal.article_status end;
  end if;

  update journal.articles
     set status = a.status, published_at = a.published_at, trashed_at = a.trashed_at,
         is_featured = a.is_featured, is_selected = a.is_selected
   where id = a.id
  returning * into a;

  insert into journal.activity_log (workspace_id, actor_user_id, verb, target_type, target_id, target_label, metadata)
  values (a.workspace_id, p_actor, 'article.' || p_action, 'article', a.id::text, left(a.title, 300),
          jsonb_strip_nulls(jsonb_build_object('from', before_status, 'to', a.status, 'when', p_when)));

  if p_action in ('publish', 'approve_publish', 'schedule') then
    insert into journal.article_revisions (workspace_id, article_id, edited_by, snapshot, note)
    values (a.workspace_id, a.id, p_actor, journal.article_snapshot(a), p_action);
  end if;

  return a;
end;
$$;

-- ---------------------------------------------------------------------------
-- scheduled jobs
-- ---------------------------------------------------------------------------

create or replace function journal.publish_due()
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  n int := 0;
  a journal.articles;
begin
  for a in
    update journal.articles set status = 'published'
     where status = 'scheduled' and published_at <= now()
    returning *
  loop
    insert into journal.activity_log (workspace_id, verb, target_type, target_id, target_label)
    values (a.workspace_id, 'article.auto_published', 'article', a.id::text, left(a.title, 300));
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function journal.purge_trash()
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  n int := 0;
  a record;
begin
  for a in
    select ar.id, ar.workspace_id, ar.title, coalesce(s.trash_retention_days, 30) as days
      from journal.articles ar
      left join journal.settings s on s.workspace_id = ar.workspace_id
     where ar.status = 'trash'
       and ar.trashed_at < now() - make_interval(days => coalesce(s.trash_retention_days, 30))
  loop
    insert into journal.activity_log (workspace_id, verb, target_type, target_id, target_label, metadata)
    values (a.workspace_id, 'article.purged', 'article', a.id::text, left(a.title, 300),
            jsonb_build_object('retention_days', a.days));
    delete from journal.articles where id = a.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- search
-- ---------------------------------------------------------------------------

-- Listed articles only (public, in an active category). Every term must match
-- somewhere: title, excerpt, text, category, tag or author. Khmer is often
-- written without spaces, so substring matching backs up the word index.
-- p_from / p_to are timestamptz bounds computed by the server ([from, to)).
create or replace function journal.search(
  p_workspace uuid,
  p_q text,
  p_category text default null,
  p_author text default null,
  p_type journal.article_type default null,
  p_tag text default null,
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns table (id uuid, rank real)
language sql stable security definer
set search_path = ''
as $$
  with terms as (
    select t from unnest(regexp_split_to_array(btrim(coalesce(p_q, '')), '\s+')) as t
    where t <> ''
    limit 8
  )
  select a.id,
         (case
            when btrim(coalesce(p_q, '')) <> '' and a.title ilike '%' || btrim(p_q) || '%' then 3
            when btrim(coalesce(p_q, '')) <> '' and a.excerpt ilike '%' || btrim(p_q) || '%' then 2
            else 0
          end + ts_rank(a.search, plainto_tsquery('simple', coalesce(p_q, ''))))::real as rank
    from journal.articles a
    join journal.categories c on c.id = a.category_id and c.is_active
    join journal.authors au on au.id = a.author_id
   where a.workspace_id = p_workspace
     and journal.article_is_public(a.status, a.published_at)
     and (p_category is null or c.slug = p_category)
     and (p_author is null or au.slug = p_author)
     and (p_type is null or a.article_type = p_type)
     and (p_tag is null or exists (
            select 1 from journal.article_tags at join journal.tags tg on tg.id = at.tag_id
             where at.article_id = a.id and tg.slug = p_tag))
     and (p_from is null or a.published_at >= p_from)
     and (p_to is null or a.published_at < p_to)
     and not exists (
           select 1 from terms
            where not (
              a.search @@ plainto_tsquery('simple', terms.t)
              or a.title ilike '%' || terms.t || '%'
              or a.excerpt ilike '%' || terms.t || '%'
              or a.content_text ilike '%' || terms.t || '%'
              or c.name ilike '%' || terms.t || '%'
              or au.name ilike '%' || terms.t || '%'
              or exists (select 1 from journal.article_tags at join journal.tags tg on tg.id = at.tag_id
                          where at.article_id = a.id and tg.name ilike '%' || terms.t || '%')
            ));
$$;

-- ---------------------------------------------------------------------------
-- reading statistics
-- ---------------------------------------------------------------------------

-- Counts one view of a public article; a repeat by the same visitor within 30
-- minutes is ignored. The visitor hash is computed by the server from a daily
-- salt, so no raw address ever reaches the database.
create or replace function journal.record_view(
  p_article uuid,
  p_visitor text,
  p_referrer text,
  p_device text
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  ws uuid;
begin
  select workspace_id into ws from journal.articles
   where id = p_article and journal.article_is_public(status, published_at);
  if ws is null then
    return false;
  end if;
  if exists (
    select 1 from journal.article_views
     where article_id = p_article and visitor_hash = p_visitor and viewed_at >= now() - interval '30 minutes'
  ) then
    return false;
  end if;
  insert into journal.article_views (workspace_id, article_id, referrer_domain, visitor_hash, device)
  values (ws, p_article, left(coalesce(p_referrer, ''), 255), p_visitor,
          case when p_device in ('desktop', 'tablet', 'mobile') then p_device::journal.device else 'desktop' end);
  update journal.articles set view_count = view_count + 1 where id = p_article;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- privileges: server only
-- ---------------------------------------------------------------------------

revoke all on function journal.article_snapshot(journal.articles) from public, anon, authenticated;
revoke all on function journal.publish_problems(journal.articles) from public, anon, authenticated;
revoke all on function journal.apply_action(uuid, text, uuid, timestamptz) from public, anon, authenticated;
revoke all on function journal.publish_due() from public, anon, authenticated;
revoke all on function journal.purge_trash() from public, anon, authenticated;
revoke all on function journal.search(uuid, text, text, text, journal.article_type, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function journal.record_view(uuid, text, text, text) from public, anon, authenticated;

grant execute on function journal.article_snapshot(journal.articles) to service_role;
grant execute on function journal.publish_problems(journal.articles) to service_role;
grant execute on function journal.apply_action(uuid, text, uuid, timestamptz) to service_role;
grant execute on function journal.publish_due() to service_role;
grant execute on function journal.purge_trash() to service_role;
grant execute on function journal.search(uuid, text, text, text, journal.article_type, text, timestamptz, timestamptz) to service_role;
grant execute on function journal.record_view(uuid, text, text, text) to service_role;
