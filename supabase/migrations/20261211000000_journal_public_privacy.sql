-- TONLE JOURNAL: tighter public reads (from the final review).
-- The public key may see images and tags only once something public uses them,
-- and never sees private columns (who created a draft, unapproved client names,
-- internal user ids, upload file names).

-- ---------------------------------------------------------------- images

create or replace function journal.media_is_public(p_media uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from journal.articles a
     where journal.article_is_public(a.status, a.published_at)
       and (a.cover_id = p_media or a.social_image_id = p_media
            or a.content @> jsonb_build_object('blocks', jsonb_build_array(
                 jsonb_build_object('type', 'image', 'data', jsonb_build_object('media_id', p_media::text)))))
  ) or exists (
    select 1 from journal.gallery_items g join journal.articles a on a.id = g.article_id
     where g.media_id = p_media and journal.article_is_public(a.status, a.published_at)
  ) or exists (select 1 from journal.categories c where c.cover_id = p_media and c.is_active)
    or exists (select 1 from journal.authors au where au.profile_image_id = p_media)
    or exists (select 1 from journal.settings s where s.logo_id = p_media or s.default_social_image_id = p_media);
$$;

create or replace function journal.tag_is_public(p_tag uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from journal.article_tags t join journal.articles a on a.id = t.article_id
     where t.tag_id = p_tag and journal.article_is_public(a.status, a.published_at)
  );
$$;

revoke all on function journal.media_is_public(uuid) from public;
revoke all on function journal.tag_is_public(uuid) from public;
grant execute on function journal.media_is_public(uuid) to anon, authenticated, service_role;
grant execute on function journal.tag_is_public(uuid) to anon, authenticated, service_role;

drop policy if exists media_read on journal.media;
create policy media_read on journal.media for select to anon, authenticated
  using (journal.media_is_public(id) or journal.is_staff(workspace_id));

drop policy if exists tags_read on journal.tags;
create policy tags_read on journal.tags for select to anon, authenticated
  using (journal.tag_is_public(id) or journal.is_staff(workspace_id));

-- ---------------------------------------------------------------- columns

-- The client's name, but only once they agreed to be named.
alter table journal.articles
  add column if not exists project_client_public text
  generated always as (case when project_client_approved then project_client else '' end) stored;

revoke select on journal.articles from anon;
grant select (
  id, workspace_id, title, slug, excerpt, article_type, language, content, status, category_id, author_id,
  cover_id, cover_caption, cover_alt, is_featured, is_selected, selected_order,
  project_client_public, project_client_approved, project_industry, project_year, project_deliverables,
  published_at, created_at, updated_at, seo_title, seo_description, canonical_url, social_image_id,
  allow_indexing, reading_minutes, view_count
) on journal.articles to anon;

revoke select on journal.media from anon;
grant select (id, workspace_id, path, file_type, width, height, renditions, alt_text, caption) on journal.media to anon;

revoke select on journal.authors from anon;
grant select (id, workspace_id, name, slug, position, biography, profile_image_id) on journal.authors to anon;

revoke select on journal.pages from anon;
grant select (id, workspace_id, slug, title, intro, body, needs_review, updated_at) on journal.pages to anon;
