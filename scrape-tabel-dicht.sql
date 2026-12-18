-- De tabel listings was voor iedereen rechtstreeks te lezen (/rest/v1/listings),
-- dus buiten de rem en de pas om. Eerst de code live die listing_deelinfo()
-- gebruikt (api/s, api/og, api/share, site/delen.js), dan dit bestand.
drop policy if exists "Iedereen kan actieve listings zien" on public.listings;
drop policy if exists "Eigen verkopen en beheer lezen" on public.listings;
create policy "Eigen verkopen en beheer lezen" on public.listings
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (select auth.uid()) = claimed_by_user_id
    or (select public.is_yg_admin(auth.uid()))
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin)
  );
