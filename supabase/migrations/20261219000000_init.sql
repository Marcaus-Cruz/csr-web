-- Chicky Sandie schema: profiles, reviews, hitlist, review photo storage.
-- Every table has row-level security: anyone can read, only the owner can write.

-- Profiles -----------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are public"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Users update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Create a profile row for every new auth user (Google sign-in fills the name).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 80),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Shared updated_at trigger --------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Reviews --------------------------------------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  restaurant text not null check (char_length(restaurant) between 1 and 80),
  sandwich text not null check (char_length(sandwich) between 1 and 80),
  intro text not null default '' check (char_length(intro) <= 2000),
  remarks text not null default '' check (char_length(remarks) <= 4000),
  -- [{ key, label, core, score, ratings: [{ label, value, emoji }] }], validated in src/lib/review.ts
  categories jsonb not null check (jsonb_typeof(categories) = 'array'),
  og_score numeric(3, 1) not null check (og_score between 0 and 10),
  alt_score numeric(3, 1) not null check (alt_score between 0 and 10),
  hashtags text[] not null default '{}' check (cardinality(hashtags) <= 20),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reviews_created_at_idx on public.reviews (created_at desc);
create index reviews_og_score_idx on public.reviews (og_score desc, created_at desc);
create index reviews_author_idx on public.reviews (author_id, created_at desc);

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

alter table public.reviews enable row level security;

create policy "Reviews are public"
  on public.reviews for select
  to anon, authenticated
  using (true);

create policy "Users create their own reviews"
  on public.reviews for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Users update their own reviews"
  on public.reviews for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Users delete their own reviews"
  on public.reviews for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- Hitlist --------------------------------------------------------------------

create table public.hitlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  note text not null default '' check (char_length(note) <= 160),
  hit_at timestamptz,
  review_id uuid references public.reviews (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index hitlist_items_user_name_idx on public.hitlist_items (user_id, lower(name));
create index hitlist_items_user_idx on public.hitlist_items (user_id, created_at desc);

alter table public.hitlist_items enable row level security;

-- Public so a review page can show the author's hitlist and ask for suggestions.
create policy "Hitlists are public"
  on public.hitlist_items for select
  to anon, authenticated
  using (true);

create policy "Users manage their own hitlist"
  on public.hitlist_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Review photos ----------------------------------------------------------------
-- Public bucket; each user may only write inside a folder named after their user id.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Users upload photos to their own folder"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'review-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users replace their own photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users delete their own photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
