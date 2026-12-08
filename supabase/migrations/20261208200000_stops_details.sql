-- More detailed per-stop fields for organizers.
-- Activities and resources are plain text (one line per item); upload
-- flows for photos come later. All optional.

alter table public.stops
  add column if not exists crew_notes text
    check (crew_notes is null or length(crew_notes) <= 1000),
  add column if not exists capacity int
    check (capacity is null or capacity between 0 and 100000),
  add column if not exists photo_url text
    check (photo_url is null or length(photo_url) <= 500),
  add column if not exists contact_phone text
    check (contact_phone is null or length(contact_phone) <= 40),
  add column if not exists activities text
    check (activities is null or length(activities) <= 2000),
  add column if not exists resources text
    check (resources is null or length(resources) <= 2000);
