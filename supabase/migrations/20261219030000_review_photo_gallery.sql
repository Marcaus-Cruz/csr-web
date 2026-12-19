-- A review can carry several photos. photo_path stays as the cover (first photo)
-- so feed queries don't change.
alter table public.reviews
  add column photos text[] not null default '{}' check (cardinality(photos) <= 10);

update public.reviews set photos = array[photo_path] where photo_path is not null and photos = '{}';
