-- TONLE JOURNAL: row level security and grants.
--
-- Reads:
--   anon (readers): public content only. An article is public when it is
--   published, or scheduled and already due. Archived articles are served by
--   the server (service role) with an "archived" notice, never through anon.
--   Journal staff (authenticated, with a journal.staff row): everything in
--   their own workspace, read-only.
-- Writes: only the service role, from server routes that verify the caller.
--   anon and authenticated have no insert/update/delete privilege at all, so
--   a direct write fails with permission denied instead of silently doing nothing.

-- ---------------------------------------------------------------------------
-- helpers
-- ---------------------------------------------------------------------------

create or replace function journal.article_is_public(p_status journal.article_status, p_published_at timestamptz)
returns boolean
language sql stable
as $$
  select p_status = 'published'
      or (p_status = 'scheduled' and p_published_at is not null and p_published_at <= now());
$$;

-- security definer so policies can consult journal.staff without recursing
-- through journal.staff's own policy.
create or replace function journal.is_staff(p_workspace uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from journal.staff s
    where s.workspace_id = p_workspace and s.user_id = auth.uid()
  );
$$;

create or replace function journal.article_visible(p_article uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from journal.articles a
    where a.id = p_article
      and (journal.article_is_public(a.status, a.published_at) or journal.is_staff(a.workspace_id))
  );
$$;

-- ---------------------------------------------------------------------------
-- enable RLS everywhere
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'staff', 'media', 'categories', 'tags', 'authors', 'articles', 'article_tags',
    'article_references', 'gallery_items', 'article_revisions', 'article_autosaves',
    'slug_redirects', 'article_views', 'subscribers', 'campaigns', 'campaign_articles',
    'deliveries', 'pages', 'settings', 'activity_log'
  ] loop
    execute format('alter table journal.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- public content
-- ---------------------------------------------------------------------------

drop policy if exists articles_read on journal.articles;
create policy articles_read on journal.articles
  for select to anon, authenticated
  using (journal.article_is_public(status, published_at) or journal.is_staff(workspace_id));

drop policy if exists categories_read on journal.categories;
create policy categories_read on journal.categories
  for select to anon, authenticated
  using (is_active or journal.is_staff(workspace_id));

do $$
declare t text;
begin
  -- Names, people, images and page text that public pages show.
  foreach t in array array['tags', 'authors', 'media', 'pages', 'settings'] loop
    execute format('drop policy if exists %I_read on journal.%I', t, t);
    execute format('create policy %I_read on journal.%I for select to anon, authenticated using (true)', t, t);
  end loop;

  -- Rows that belong to an article follow the article's visibility.
  foreach t in array array['article_tags', 'article_references', 'gallery_items'] loop
    execute format('drop policy if exists %I_read on journal.%I', t, t);
    execute format(
      'create policy %I_read on journal.%I for select to anon, authenticated using (journal.article_visible(article_id))',
      t, t);
  end loop;

  -- Private tables: staff of the workspace only.
  foreach t in array array[
    'staff', 'article_revisions', 'article_autosaves', 'slug_redirects', 'article_views',
    'subscribers', 'campaigns', 'campaign_articles', 'deliveries', 'activity_log'
  ] loop
    execute format('drop policy if exists %I_staff_read on journal.%I', t, t);
    execute format(
      'create policy %I_staff_read on journal.%I for select to authenticated using (journal.is_staff(workspace_id))',
      t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- grants
-- ---------------------------------------------------------------------------

grant usage on schema journal to anon, authenticated, service_role;

revoke all on all tables in schema journal from anon, authenticated;
grant select on all tables in schema journal to anon, authenticated;
grant all on all tables in schema journal to service_role;
grant usage, select on all sequences in schema journal to service_role;

revoke all on all functions in schema journal from public;
grant execute on function journal.article_is_public(journal.article_status, timestamptz) to anon, authenticated, service_role;
grant execute on function journal.is_staff(uuid) to anon, authenticated, service_role;
grant execute on function journal.article_visible(uuid) to anon, authenticated, service_role;

alter default privileges in schema journal grant select on tables to anon, authenticated;
alter default privileges in schema journal grant all on tables to service_role;
alter default privileges in schema journal revoke execute on functions from public;
