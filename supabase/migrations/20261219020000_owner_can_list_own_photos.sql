-- Storage delete and replace need the owner to be able to select their own objects.
-- Without this, deleting a review left its photo behind.
create policy "Users see their own photos"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
