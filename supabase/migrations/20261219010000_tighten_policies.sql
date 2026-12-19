-- Fixes from the Supabase advisor after the first deploy.

-- The signup trigger function must not be callable through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- One SELECT policy per role: split the owner's "for all" policy into write-only policies.
drop policy "Users manage their own hitlist" on public.hitlist_items;

create policy "Users add to their own hitlist"
  on public.hitlist_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own hitlist"
  on public.hitlist_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete from their own hitlist"
  on public.hitlist_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);
