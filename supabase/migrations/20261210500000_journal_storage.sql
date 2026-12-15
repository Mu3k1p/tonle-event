-- TONLE JOURNAL: image storage.
-- Public bucket: published images must load for anyone. There are no storage
-- policies for anon or authenticated, so nobody can list, write or delete with
-- the public key. Uploads use one-time signed URLs issued by the server for a
-- path it chooses, and every upload is re-checked by /api/journal/media/finalize.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-media', 'journal-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
