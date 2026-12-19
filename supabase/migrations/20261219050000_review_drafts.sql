-- Review drafts: a review in progress, saved as you go so you can leave
-- (to take photos, or for the day) and pick it up later on any device.
-- Draft photos live in storage under <user id>/<draft id>/<stage>-<time>.jpg;
-- the folder is the list, so there is no photo column to keep in step.
-- Drafts are private: only the owner can read or change them.

create table public.review_drafts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  restaurant text not null default '' check (char_length(restaurant) <= 80),
  sandwich text not null default '' check (char_length(sandwich) <= 80),
  -- { intro, remarks, hashtags, categories: [{ label, ratings: [{ label, value }] }] }, validated in src/lib/drafts.ts
  form jsonb not null default '{}' check (jsonb_typeof(form) = 'object'),
  step smallint not null default 0 check (step between 0 and 9),
  hitlist_item_id uuid references public.hitlist_items (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index review_drafts_author_idx on public.review_drafts (author_id, updated_at desc);
create index review_drafts_hitlist_item_idx on public.review_drafts (hitlist_item_id);

create trigger review_drafts_set_updated_at
  before update on public.review_drafts
  for each row execute function public.set_updated_at();

alter table public.review_drafts enable row level security;

create policy "Users see their own drafts"
  on public.review_drafts for select
  to authenticated
  using ((select auth.uid()) = author_id);

create policy "Users start their own drafts"
  on public.review_drafts for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Users save their own drafts"
  on public.review_drafts for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Users delete their own drafts"
  on public.review_drafts for delete
  to authenticated
  using ((select auth.uid()) = author_id);
