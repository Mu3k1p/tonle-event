-- TONLE JOURNAL: fixes from the final review.
--
-- 1. Newsletter deliveries are leased, then marked sent only after the email
--    provider accepts them. A send cut off part-way leaves leases that expire
--    after 10 minutes and are picked up again, instead of rows counted as sent.
-- 2. Uploads land in a private staging bucket; only the cleaned copy made by
--    /api/journal/media/finalize is written to the public bucket.
-- 3. A new article cannot take another article's old address, and saving no
--    longer deletes redirects that belong to other articles.

-- ---------------------------------------------------------------- 1. deliveries

alter table journal.deliveries add column if not exists claimed_at timestamptz;

create or replace function journal.claim_deliveries(p_campaign uuid, p_limit int default 50)
returns table (delivery_id uuid, delivery_token uuid, email text)
language sql security definer
set search_path = ''
as $$
  with picked as (
    select d.id from journal.deliveries d
     join journal.subscribers s on s.id = d.subscriber_id
    where d.campaign_id = p_campaign and d.sent_at is null and d.error = '' and s.status = 'active'
      and (d.claimed_at is null or d.claimed_at < now() - interval '10 minutes')
    order by d.id
    limit least(greatest(p_limit, 1), 500)
    for update of d skip locked
  )
  update journal.deliveries d set claimed_at = now()
    from picked, journal.subscribers s
   where d.id = picked.id and s.id = d.subscriber_id
  returning d.id, d.token, s.email;
$$;

create or replace function journal.mark_sent(p_delivery uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update journal.deliveries set sent_at = now() where id = p_delivery and sent_at is null;
$$;

revoke all on function journal.mark_sent(uuid) from public, anon, authenticated;
grant execute on function journal.mark_sent(uuid) to service_role;

-- ---------------------------------------------------------------- 2. staging bucket

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-staging', 'journal-staging', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------- 3. addresses

create or replace function journal.save_article(p_workspace uuid, p_actor uuid, p jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  a journal.articles;
  v_id uuid := nullif(p ->> 'article_id', '')::uuid;
  v_slug text;
  v_base text := coalesce(nullif(p ->> 'slug', ''), 'article');
  v_n int := 1;
  v_tag jsonb;
  v_tag_id uuid;
  v_ref jsonb;
  v_item jsonb;
  v_order int;
  v_is_new boolean := v_id is null;
begin
  -- references must live in this workspace
  if not exists (select 1 from journal.categories where id = (p ->> 'category_id')::uuid and workspace_id = p_workspace) then
    raise exception 'invalid_reference: category';
  end if;
  if not exists (select 1 from journal.authors where id = (p ->> 'author_id')::uuid and workspace_id = p_workspace) then
    raise exception 'invalid_reference: author';
  end if;
  if exists (
    select 1 from (
      select nullif(p ->> 'cover_id', '')::uuid as m
      union all select nullif(p ->> 'social_image_id', '')::uuid
      union all select (g ->> 'media_id')::uuid from jsonb_array_elements(coalesce(p -> 'gallery', '[]')) g
    ) ids
    where m is not null and not exists (select 1 from journal.media where id = m and workspace_id = p_workspace)
  ) then
    raise exception 'invalid_reference: media';
  end if;

  if not v_is_new then
    select * into a from journal.articles where id = v_id and workspace_id = p_workspace for update;
    if not found then raise exception 'not_found: article %', v_id; end if;
    if a.status = 'trash' then raise exception 'invalid_transition: restore the article from Trash before editing'; end if;
  end if;

  -- unique slug: base, base-2, base-3 ...
  v_slug := left(v_base, 200);
  -- taken: another article's slug, or another article's old address
  while exists (select 1 from journal.articles where workspace_id = p_workspace and slug = v_slug and id is distinct from v_id)
     or exists (select 1 from journal.slug_redirects where workspace_id = p_workspace and old_slug = v_slug and article_id is distinct from v_id) loop
    v_n := v_n + 1;
    v_slug := left(v_base, 200 - length(v_n::text) - 1) || '-' || v_n;
  end loop;

  if coalesce((p ->> 'is_featured')::boolean, false) then
    update journal.articles set is_featured = false
     where workspace_id = p_workspace and is_featured and id is distinct from v_id;
  end if;

  if v_is_new then
    insert into journal.articles (workspace_id, title, slug, category_id, author_id, created_by, status)
    values (p_workspace, p ->> 'title', v_slug, (p ->> 'category_id')::uuid, (p ->> 'author_id')::uuid, p_actor, 'draft')
    returning * into a;
  else
    -- keep a copy of what is being replaced, and the old address of anything readers have seen
    insert into journal.article_revisions (workspace_id, article_id, edited_by, snapshot, note)
    values (p_workspace, a.id, p_actor, journal.article_snapshot(a), 'save');
    if a.slug <> v_slug and a.published_at is not null and a.status in ('published', 'archived', 'scheduled') then
      insert into journal.slug_redirects (workspace_id, old_slug, article_id)
      values (p_workspace, a.slug, a.id)
      on conflict (workspace_id, old_slug) do update set article_id = excluded.article_id;
    end if;
    -- returning to one of its own earlier addresses: that address is live again
    delete from journal.slug_redirects where workspace_id = p_workspace and old_slug = v_slug and article_id = a.id;
  end if;

  update journal.articles set
    title = p ->> 'title',
    slug = v_slug,
    excerpt = coalesce(p ->> 'excerpt', ''),
    article_type = coalesce(nullif(p ->> 'article_type', ''), 'standard')::journal.article_type,
    language = coalesce(nullif(p ->> 'language', ''), 'km'),
    content = coalesce(p -> 'content', '{}'::jsonb),
    content_text = coalesce(p ->> 'content_text', ''),
    reading_minutes = greatest(1, coalesce((p ->> 'reading_minutes')::int, 1)),
    category_id = (p ->> 'category_id')::uuid,
    author_id = (p ->> 'author_id')::uuid,
    cover_id = nullif(p ->> 'cover_id', '')::uuid,
    cover_alt = coalesce(p ->> 'cover_alt', ''),
    cover_caption = coalesce(p ->> 'cover_caption', ''),
    is_featured = coalesce((p ->> 'is_featured')::boolean, false),
    is_selected = coalesce((p ->> 'is_selected')::boolean, false),
    selected_order = coalesce((p ->> 'selected_order')::smallint, 0),
    project_client = coalesce(p ->> 'project_client', ''),
    project_client_approved = coalesce((p ->> 'project_client_approved')::boolean, false),
    project_industry = coalesce(p ->> 'project_industry', ''),
    project_year = nullif(p ->> 'project_year', '')::smallint,
    project_deliverables = coalesce(p ->> 'project_deliverables', ''),
    seo_title = coalesce(p ->> 'seo_title', ''),
    seo_description = coalesce(p ->> 'seo_description', ''),
    canonical_url = coalesce(p ->> 'canonical_url', ''),
    social_image_id = nullif(p ->> 'social_image_id', '')::uuid,
    allow_indexing = coalesce((p ->> 'allow_indexing')::boolean, true)
  where id = a.id;

  -- tags: created on first use, matched by slug
  delete from journal.article_tags where article_id = a.id;
  for v_tag in select * from jsonb_array_elements(coalesce(p -> 'tags', '[]')) loop
    insert into journal.tags (workspace_id, name, slug)
    values (p_workspace, v_tag ->> 'name', v_tag ->> 'slug')
    on conflict (workspace_id, slug) do update set slug = excluded.slug
    returning id into v_tag_id;
    insert into journal.article_tags (workspace_id, article_id, tag_id) values (p_workspace, a.id, v_tag_id)
    on conflict do nothing;
  end loop;

  delete from journal.article_references where article_id = a.id;
  v_order := 0;
  for v_ref in select * from jsonb_array_elements(coalesce(p -> 'references', '[]')) loop
    insert into journal.article_references (workspace_id, article_id, title, source_url, publisher, original_author,
                                            published_date, accessed_date, source_type, description, display_order)
    values (p_workspace, a.id, v_ref ->> 'title', coalesce(v_ref ->> 'source_url', ''), coalesce(v_ref ->> 'publisher', ''),
            coalesce(v_ref ->> 'original_author', ''), nullif(v_ref ->> 'published_date', '')::date,
            nullif(v_ref ->> 'accessed_date', '')::date,
            coalesce(nullif(v_ref ->> 'source_type', ''), 'article')::journal.source_type,
            coalesce(v_ref ->> 'description', ''), v_order);
    v_order := v_order + 1;
  end loop;

  delete from journal.gallery_items where article_id = a.id;
  v_order := 0;
  for v_item in select * from jsonb_array_elements(coalesce(p -> 'gallery', '[]')) loop
    insert into journal.gallery_items (workspace_id, article_id, media_id, caption, display_order)
    values (p_workspace, a.id, (v_item ->> 'media_id')::uuid, coalesce(v_item ->> 'caption', ''), v_order);
    v_order := v_order + 1;
  end loop;

  delete from journal.article_autosaves where article_id = a.id and user_id = p_actor;

  -- keep the newest 50 revisions per article
  delete from journal.article_revisions
   where article_id = a.id
     and id not in (select id from journal.article_revisions where article_id = a.id order by created_at desc limit 50);

  insert into journal.activity_log (workspace_id, actor_user_id, verb, target_type, target_id, target_label)
  values (p_workspace, p_actor, case when v_is_new then 'article.created' else 'article.saved' end,
          'article', a.id::text, left(p ->> 'title', 300));

  return a.id;
end;
$$;

revoke all on function journal.save_article(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function journal.save_article(uuid, uuid, jsonb) to service_role;
