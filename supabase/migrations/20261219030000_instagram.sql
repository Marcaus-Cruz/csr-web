-- Post to Instagram: one connected Instagram account per user, and a record of what was posted.
-- Tokens are private to their owner: no public select policy on instagram_connections.

create table public.instagram_connections (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  instagram_user_id text not null check (char_length(instagram_user_id) <= 64),
  username text not null check (char_length(username) <= 64),
  access_token text not null check (char_length(access_token) <= 1024),
  -- Null when the token never expires (Unified Login system-user tokens).
  token_expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.instagram_connections enable row level security;

create policy "Users see their own Instagram connection"
  on public.instagram_connections for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own Instagram connection"
  on public.instagram_connections for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own Instagram connection"
  on public.instagram_connections for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users remove their own Instagram connection"
  on public.instagram_connections for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table public.instagram_posts (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  instagram_media_id text not null check (char_length(instagram_media_id) <= 64),
  permalink text check (char_length(permalink) <= 300),
  photo_count smallint not null check (photo_count between 1 and 20),
  created_at timestamptz not null default now()
);

create index instagram_posts_review_idx on public.instagram_posts (review_id, created_at desc);

alter table public.instagram_posts enable row level security;

-- Public, so a review page can link to its Instagram post.
create policy "Instagram posts are public"
  on public.instagram_posts for select
  to anon, authenticated
  using (true);

create policy "Users record their own Instagram posts"
  on public.instagram_posts for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.reviews r where r.id = review_id and r.author_id = (select auth.uid()))
  );

create policy "Users remove their own Instagram post records"
  on public.instagram_posts for delete
  to authenticated
  using ((select auth.uid()) = user_id);
