-- Public share page needs a URL-safe slug per workspace, and stops get an
-- optional map link (Google Maps or similar).

alter table public.workspaces
  add column if not exists public_slug text
    check (public_slug is null or public_slug ~ '^[a-z0-9-]{4,40}$');

create unique index if not exists workspaces_public_slug_idx
  on public.workspaces (public_slug)
  where public_slug is not null;

-- Backfill existing workspaces with a stable slug derived from their id.
update public.workspaces
set public_slug = 'e-' || substr(replace(id::text, '-', ''), 1, 10)
where public_slug is null;

alter table public.stops
  add column if not exists map_url text
    check (map_url is null or length(map_url) <= 500);
