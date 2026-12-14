-- TONLE JOURNAL: schema.
--
-- Everything lives in its own `journal` schema so it never collides with the
-- event app's tables in `public`. Every table carries workspace_id (the
-- publication belongs to a workspace) and has RLS, set up in the next
-- migration. Server routes write through the service role, like the rest of
-- the app; the anon key can only read public content.

create schema if not exists journal;

-- ---------------------------------------------------------------------------
-- enums
-- ---------------------------------------------------------------------------

do $$ begin
  create type journal.article_status as enum
    ('draft', 'in_review', 'scheduled', 'published', 'archived', 'trash');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journal.article_type as enum
    ('standard', 'project', 'process', 'insight', 'announcement', 'service');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journal.journal_role as enum ('admin', 'editor', 'author', 'analyst');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journal.source_type as enum
    ('article', 'report', 'book', 'website', 'video', 'interview', 'dataset', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journal.subscriber_status as enum ('pending', 'active', 'unsubscribed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journal.campaign_status as enum ('draft', 'scheduled', 'sending', 'sent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type journal.device as enum ('desktop', 'tablet', 'mobile');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- people
-- ---------------------------------------------------------------------------

-- Who may use the Journal dashboard, and with which role. Identity comes from
-- public.users (Telegram); the Journal never stores accounts of its own.
create table if not exists journal.staff (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role journal.journal_role not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

-- ---------------------------------------------------------------------------
-- media
-- ---------------------------------------------------------------------------

create table if not exists journal.media (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  path text not null unique check (path ~ '^uploads/[0-9]{4}/[0-9]{2}/[a-f0-9]{32}\.(jpg|png|webp)$'),
  original_name text check (original_name is null or length(original_name) <= 255),
  file_type text not null check (file_type in ('JPEG', 'PNG', 'WEBP')),
  width int not null check (width > 0),
  height int not null check (height > 0),
  size_bytes int not null check (size_bytes > 0),
  renditions int[] not null default '{}',
  alt_text text not null default '' check (length(alt_text) <= 300),
  caption text not null default '' check (length(caption) <= 500),
  uploaded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists media_ws_created_idx on journal.media (workspace_id, created_at desc);

-- ---------------------------------------------------------------------------
-- taxonomy and authors
-- ---------------------------------------------------------------------------

create table if not exists journal.categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (length(description) <= 500),
  cover_id uuid references journal.media(id) on delete set null,
  display_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (workspace_id, slug),
  unique (workspace_id, name)
);

create table if not exists journal.tags (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  unique (workspace_id, slug)
);

create unique index if not exists tags_ws_name_ci_idx on journal.tags (workspace_id, lower(name));

create table if not exists journal.authors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  name text not null check (length(name) between 1 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  position text not null default '' check (length(position) <= 120),
  biography text not null default '' check (length(biography) <= 1500),
  profile_image_id uuid references journal.media(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (workspace_id, slug),
  unique (workspace_id, user_id)
);

-- ---------------------------------------------------------------------------
-- articles
-- ---------------------------------------------------------------------------

create table if not exists journal.articles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,

  -- A. basic information
  title text not null check (length(title) between 1 and 200),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 200),
  excerpt text not null default '' check (length(excerpt) <= 300),
  article_type journal.article_type not null default 'standard',
  language text not null default 'km' check (language in ('km', 'en')),
  content jsonb not null default '{}'::jsonb,
  content_text text not null default '',
  status journal.article_status not null default 'draft',

  -- B. classification
  category_id uuid not null references journal.categories(id) on delete restrict,
  author_id uuid not null references journal.authors(id) on delete restrict,
  created_by uuid references public.users(id) on delete set null,

  -- C. media
  cover_id uuid references journal.media(id) on delete set null,
  cover_caption text not null default '' check (length(cover_caption) <= 300),
  cover_alt text not null default '' check (length(cover_alt) <= 300),

  -- homepage placement
  is_featured boolean not null default false,
  is_selected boolean not null default false,
  selected_order smallint not null default 0,

  -- project details (article_type = 'project')
  project_client text not null default '' check (length(project_client) <= 150),
  project_client_approved boolean not null default false,
  project_industry text not null default '' check (length(project_industry) <= 120),
  project_year smallint check (project_year is null or project_year between 1990 and 2100),
  project_deliverables text not null default '',

  -- dates
  published_at timestamptz,
  trashed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- G. SEO
  seo_title text not null default '' check (length(seo_title) <= 70),
  seo_description text not null default '' check (length(seo_description) <= 160),
  canonical_url text not null default '' check (canonical_url = '' or canonical_url ~ '^https?://'),
  social_image_id uuid references journal.media(id) on delete set null,
  allow_indexing boolean not null default true,

  -- derived
  reading_minutes smallint not null default 1 check (reading_minutes >= 1),
  view_count int not null default 0 check (view_count >= 0),

  -- Full-text search. 'simple' keeps Khmer and English words as written.
  search tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(content_text, '')), 'C')
  ) stored,

  unique (workspace_id, slug),
  constraint articles_dated_when_public check (
    status not in ('scheduled', 'published', 'archived') or published_at is not null
  ),
  constraint articles_trash_dated check (status <> 'trash' or trashed_at is not null)
);

create index if not exists articles_ws_status_pub_idx on journal.articles (workspace_id, status, published_at desc);
create index if not exists articles_ws_category_idx on journal.articles (workspace_id, category_id, published_at desc);
create index if not exists articles_search_idx on journal.articles using gin (search);
create unique index if not exists articles_one_featured_idx
  on journal.articles (workspace_id) where is_featured;

create table if not exists journal.article_tags (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  tag_id uuid not null references journal.tags(id) on delete cascade,
  primary key (article_id, tag_id)
);

create index if not exists article_tags_tag_idx on journal.article_tags (tag_id);

create table if not exists journal.article_references (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  title text not null check (length(title) between 1 and 300),
  source_url text not null default '' check (source_url = '' or source_url ~ '^https?://'),
  publisher text not null default '' check (length(publisher) <= 200),
  original_author text not null default '' check (length(original_author) <= 200),
  published_date date,
  accessed_date date,
  source_type journal.source_type not null default 'article',
  description text not null default '' check (length(description) <= 600),
  display_order smallint not null default 0
);

create index if not exists article_references_article_idx on journal.article_references (article_id, display_order);

create table if not exists journal.gallery_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  media_id uuid not null references journal.media(id) on delete restrict,
  caption text not null default '' check (length(caption) <= 300),
  display_order smallint not null default 0
);

create index if not exists gallery_items_article_idx on journal.gallery_items (article_id, display_order);

create table if not exists journal.article_revisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  edited_by uuid references public.users(id) on delete set null,
  snapshot jsonb not null,
  note text not null default '' check (length(note) <= 120),
  created_at timestamptz not null default now()
);

create index if not exists article_revisions_article_idx on journal.article_revisions (article_id, created_at desc);

create table if not exists journal.article_autosaves (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  payload jsonb not null,
  saved_at timestamptz not null default now(),
  unique (article_id, user_id)
);

create table if not exists journal.slug_redirects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  old_slug text not null,
  article_id uuid not null references journal.articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (workspace_id, old_slug)
);

-- ---------------------------------------------------------------------------
-- analytics
-- ---------------------------------------------------------------------------

create table if not exists journal.article_views (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  referrer_domain text not null default '' check (length(referrer_domain) <= 255),
  visitor_hash text not null check (length(visitor_hash) = 64),
  device journal.device not null default 'desktop'
);

create index if not exists article_views_ws_time_idx on journal.article_views (workspace_id, viewed_at desc);
create index if not exists article_views_dedupe_idx on journal.article_views (article_id, visitor_hash, viewed_at desc);

-- ---------------------------------------------------------------------------
-- newsletter
-- ---------------------------------------------------------------------------

create table if not exists journal.subscribers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null check (email = lower(email) and length(email) between 3 and 254 and email like '%_@_%'),
  status journal.subscriber_status not null default 'pending',
  token uuid not null unique default gen_random_uuid(),
  consent_at timestamptz,
  consent_ip_hash text not null default '',
  verification_sent_at timestamptz,
  verified_at timestamptz,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  unique (workspace_id, email)
);

create table if not exists journal.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 150),
  preheader text not null default '' check (length(preheader) <= 200),
  body jsonb not null default '{}'::jsonb,
  status journal.campaign_status not null default 'draft',
  scheduled_for timestamptz,
  sent_at timestamptz,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists journal.campaign_articles (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  campaign_id uuid not null references journal.campaigns(id) on delete cascade,
  article_id uuid not null references journal.articles(id) on delete cascade,
  primary key (campaign_id, article_id)
);

create table if not exists journal.deliveries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  campaign_id uuid not null references journal.campaigns(id) on delete cascade,
  subscriber_id uuid not null references journal.subscribers(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  sent_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  error text not null default '' check (length(error) <= 300),
  unique (campaign_id, subscriber_id)
);

-- ---------------------------------------------------------------------------
-- pages, settings, activity
-- ---------------------------------------------------------------------------

create table if not exists journal.pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 200),
  intro text not null default '' check (length(intro) <= 300),
  body jsonb not null default '{}'::jsonb,
  needs_review boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users(id) on delete set null,
  unique (workspace_id, slug)
);

create table if not exists journal.settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  publication_description text not null default '' check (length(publication_description) <= 300),
  brand_site_url text not null default '' check (brand_site_url = '' or brand_site_url ~ '^https?://'),
  contact_email text not null default '',
  instagram_url text not null default '',
  facebook_url text not null default '',
  linkedin_url text not null default '',
  youtube_url text not null default '',
  tiktok_url text not null default '',
  logo_id uuid references journal.media(id) on delete set null,
  default_social_image_id uuid references journal.media(id) on delete set null,
  trash_retention_days smallint not null default 30 check (trash_retention_days between 1 and 365),
  newsletter_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists journal.activity_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_user_id uuid references public.users(id) on delete set null,
  verb text not null check (length(verb) between 1 and 64),
  target_type text not null default '' check (length(target_type) <= 40),
  target_id text not null default '' check (length(target_id) <= 80),
  target_label text not null default '' check (length(target_label) <= 300),
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists activity_log_ws_time_idx on journal.activity_log (workspace_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at upkeep
-- ---------------------------------------------------------------------------

create or replace function journal.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['articles', 'campaigns', 'pages', 'settings'] loop
    execute format('drop trigger if exists %I_touch on journal.%I', t, t);
    execute format(
      'create trigger %I_touch before update on journal.%I for each row execute function journal.touch_updated_at()',
      t, t);
  end loop;
end $$;
