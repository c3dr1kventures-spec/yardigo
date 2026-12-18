-- Verkoop plaatsen werkte niet van 12 okt t/m 18 dec 2026.
--
-- privacy-lockdown.sql haalde het leesrecht op o.a. confirmation_token weg bij
-- ingelogde gebruikers. De trigger check_listing_rate() leest die kolom en liep
-- met de rechten van de gebruiker: elke insert gaf "permission denied for table
-- listings". Beide controles tellen alleen verkopen van NEW.user_id en mogen dus
-- met eigenaarsrechten lopen (search_path staat al vast op public).
alter function public.check_listing_rate()  security definer;
alter function public.check_listing_limit() security definer;
revoke all on function public.check_listing_rate()  from public, anon, authenticated;
revoke all on function public.check_listing_limit() from public, anon, authenticated;
