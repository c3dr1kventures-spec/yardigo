-- Bezoekersteller opruimen: hoort bij privacyverklaring 2.7. WIST GEGEVENS, niet terug te draaien.
-- Elke nacht: rijen ouder dan 180 dagen weg, code van het IP-adres na 2 dagen leeg.
-- Eenmalig in de oude rijen: accountkoppeling weg, verwijzende URL terug naar alleen de site.
update public.page_views set user_id = null where user_id is not null;
update public.page_views set referrer = substring(referrer from '^https?://[^/?#@]+') where referrer ~ '^https?://[^/?#@]+[/?#]';
update public.page_views set path = regexp_replace(path, '[?#].*$', '') where path ~ '[?#]';
select public.cleanup_old_page_views();
update public.page_views set ip_hash = null where ip_hash is not null and created_at < now() - interval '2 days';
select cron.schedule('page-views-opruimen', '50 4 * * *',
  $$select public.cleanup_old_page_views(); update public.page_views set ip_hash = null where ip_hash is not null and created_at < now() - interval '2 days'$$);
