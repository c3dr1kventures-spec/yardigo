-- Audit 12 december 2026, sectie "Direct" (docs/compliance/audit/21-REMEDIATION-ROADMAP.md).
-- Al toegepast op productie via Supabase-migraties op 12-12-2026; dit bestand is de vastlegging.
-- Migraties: audit_d2_listing_contacts_rpc, audit_d3_curated_private_addresses,
--            audit_d3_no_countdown_curated_private, audit_d8_profiles_public_interests.

-- D2 (YG-07): contactgegevens organisatoren alleen per listing via RPC, max 30 per uur per gebruiker.
--   * tabel contact_access_log (RLS aan, geen policies), opruimen na 30 dagen (cron 'contact-access-log-opruimen')
--   * functie get_listing_contact(uuid), alleen authenticated
--   * policy "Ingelogde gebruikers zien organisator-contact" op listing_contacts verwijderd (admin-policy blijft)
--   Terugdraaien: create policy "Ingelogde gebruikers zien organisator-contact" on public.listing_contacts
--                 for select to authenticated using (true);

-- D3 (YG-05, YG-17):
--   * listing_is_private: subtype 'buurtverkoop' telt nu ook als privé
--   * get_listings_for_user: privé-listings met placed_by = 'yardigo' zonder claim tonen nooit adres
--     of exacte locatie aan anderen (alleen eigenaar/claimer); address_visible_at = null voor die listings

-- D4 (YG-06): cronjobs 18 (yardigo-import-meukisleuk) en 28 (yardigo-import-verzamelsites) gepauzeerd.
--   Terugdraaien: select cron.alter_job(job_id := 18, active := true); select cron.alter_job(job_id := 28, active := true);

-- D8 (YG-15):
--   * view profiles_public: alleen profielen met minstens één listing (was: alle profielen)
--   * functie display_name_bezet(text) voor de naamcheck in de app, alleen authenticated
--   * listing_interests: policies interests_select_anon en interests_select_all verwijderd,
--     nieuwe policy interests_select_own (alleen eigen rijen); aantallen via listing_ik_ga_aantallen()

-- D7 (YG-02), 12-12-2026 na akkoord eigenaar: functie retentie_prive_adressen() wist bij particuliere
-- verkopen (opritverkoop, garagesale, buurtverkoop, tuinverkoop) 30 dagen na afloop adres, postcode,
-- coördinaten, deelnemersnaam en adreslabel en zet status op 'expired'. Eenmalig uitgevoerd: 202 listings.
-- Dagelijks via cron 'retentie-prive-adressen' (03:25). Markten van gebruikers (152) nog niet: herhaal-functie.

-- Eenmalige e-mailvraag (12-12-2026): tabellen email_toestemmingen en voorkeur_mail_log, functies
-- email_voorkeur_context(uuid), email_voorkeur_kies(uuid, text, boolean), voorkeur_mail_ontvangers(int, uuid);
-- edge function send-voorkeur-mail; pagina voorkeuren.html; concept-bericht in announcements (published_at null).
-- 12-12-2026: retentie_prive_adressen() uitgebreid: markten/evenementen van gebruikers 13 maanden na
-- eventdatum (privacyverklaring v2.6). Eerste markten vallen er pas over 13 maanden onder.
