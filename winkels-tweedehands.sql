-- YardiGo – tweedehands en vintage in de kringlooplaag (30 nov 2026)
-- Toegepast in productie op 30 nov 2026 (migratie winkels_tweedehands_vintage).
-- PLAN-winterlagen.md, fase 2. Eerste run: NL +275, BE +185 winkels.
--
-- Wat verandert:
-- 1. Nieuwe soorten (bestaande niet hernoemd): vintage (kleding, schoenen),
--    boeken, platen, meubels, kinder, fietsen.
-- 2. Eén Overpass-vraag met twee delen (union), zodat de veiligheidsrem van
--    80% gewoon blijft werken: de bestaande winkels + winkels met
--    second_hand=only/yes in kleding, boeken, platen, meubels, speelgoed en fietsen.
--    Auto's, motoren en caravans zitten er nooit in (andere shop-waarden).
-- 3. second_hand=yes telt alleen als naam of beschrijving op tweedehands wijst.
-- 4. Volgorde in de soort-bepaling: kringloopnamen eerst, dan de nieuwe
--    soorten, pas daarna second_hand=only → kringloop. Bestaande winkels
--    (shop=second_hand/charity/antiques) krijgen precies dezelfde soort als nu.
--
-- Verwacht (telling 29 nov 2026): ~277 NL + ~190 BE extra winkels.
-- Front-end en paginabouw vallen bij een onbekende soort terug op "Tweedehands".

alter table public.winkels drop constraint if exists winkels_soort_check;
alter table public.winkels add constraint winkels_soort_check
  check (soort in ('kringloop', 'tweedehands', 'antiek', 'goede_doel', 'vintage', 'boeken', 'platen', 'meubels', 'kinder', 'fietsen'));

create or replace function public.winkels_import_osm(p_land text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  resp extensions.http_response;
  doc jsonb;
  q text;
  n_in int; n_actief int; n_nieuw int; n_gewijzigd int; n_terug int; n_weg int := 0;
  rem boolean;
  server text;
  fout text := '';
begin
  if p_land not in ('nl', 'be', 'de', 'fr', 'lu') then
    return jsonb_build_object('ok', false, 'reden', 'land');
  end if;
  q := format('[out:json][timeout:250];area["ISO3166-1"="%s"][admin_level=2]->.a;('
    || 'nwr["shop"~"^(second_hand|charity|antiques)$"](area.a);'
    || 'nwr["second_hand"~"^(only|yes)$"]["shop"~"^(clothes|shoes|books|music|furniture|interior_decoration|houseware|baby_goods|toys|games|video_games|collector|bicycle)$"](area.a);'
    || ');out center tags;', upper(p_land));
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '290');
  foreach server in array array['https://overpass-api.de/api/interpreter',
                                'https://overpass.private.coffee/api/interpreter',
                                'https://maps.mail.ru/osm/tools/overpass/api/interpreter'] loop
    begin
      select * into resp from extensions.http((
        'POST', server,
        array[extensions.http_header('User-Agent', 'YardiGo-shops-import/1.2 (+https://www.yardigo.nl)')],
        'application/x-www-form-urlencoded',
        'data=' || extensions.urlencode(q)
      )::extensions.http_request);
      exit when resp.status = 200;
      fout := fout || server || ' ' || resp.status || '; ';
    exception when others then
      fout := fout || server || ' ' || left(sqlerrm, 60) || '; ';
      resp := null;
    end;
  end loop;
  if resp is null or resp.status <> 200 then
    return jsonb_build_object('ok', false, 'reden', 'overpass', 'fouten', fout);
  end if;
  doc := resp.content::jsonb;
  if doc->>'remark' is not null and doc->>'remark' ~* 'timed out|out of memory|error' then
    return jsonb_build_object('ok', false, 'reden', 'overpass', 'remark', left(doc->>'remark', 200));
  end if;

  create temp table if not exists _osm_in (
    osm_type text, osm_id bigint, naam text, soort text, osm_shop text, straat text, huisnummer text,
    postcode text, plaats text, latitude float8, longitude float8, openingstijden text, website text,
    telefoon text, rolstoel text
  ) on commit drop;
  truncate _osm_in;

  insert into _osm_in
  select osm_type, osm_id, naam,
         case when shop = 'antiques' then 'antiek'
              when shop = 'charity' then 'goede_doel'
              when (naam || ' ' || coalesce(t->>'brand', '')) ~* 'kringloop|kringwinkel|rataplan|emmaus|wawollie|het goed|noppes|snuffel|ecokring|terre des hommes|leger des heils|dorcas|weggeef'
                then 'kringloop'
              when shop in ('clothes', 'shoes') then 'vintage'
              when shop = 'books' then 'boeken'
              when shop = 'music' then 'platen'
              when shop in ('furniture', 'interior_decoration', 'houseware', 'collector') then 'meubels'
              when shop in ('baby_goods', 'toys', 'games', 'video_games') then 'kinder'
              when shop = 'bicycle' then 'fietsen'
              when t->>'second_hand' = 'only' then 'kringloop'
              else 'tweedehands' end,
         shop, t->>'addr:street', t->>'addr:housenumber', t->>'addr:postcode', t->>'addr:city',
         lat, lon, t->>'opening_hours', coalesce(t->>'website', t->>'contact:website'),
         coalesce(t->>'phone', t->>'contact:phone'), t->>'wheelchair'
  from (
    select x->>'type' as osm_type, (x->>'id')::bigint as osm_id,
           left(btrim(coalesce(nullif(x->'tags'->>'name', ''), x->'tags'->>'brand')), 200) as naam,
           x->'tags'->>'shop' as shop, x->'tags' as t,
           coalesce((x->>'lat')::float8, (x->'center'->>'lat')::float8) as lat,
           coalesce((x->>'lon')::float8, (x->'center'->>'lon')::float8) as lon
    from jsonb_array_elements(doc->'elements') x
  ) r
  where coalesce(naam, '') <> '' and lat is not null
    and (shop in ('second_hand', 'charity', 'antiques')
         or t->>'second_hand' = 'only'
         or (naam || ' ' || coalesce(t->>'description', '')) ~* 'vintage|tweedehands|tweede ?hands|second[ -]?hand|kringloop|retro|brocante|preloved|pre-loved|curiosa|antiquariaat|tweede ?kans|seconde ?main|friperie|fripes|d[eé]p[oô]t[ -]vente|occasion');
  get diagnostics n_in = row_count;

  insert into winkels_wijzigingen (winkel_id, land, wat, oud, nieuw)
  select w.id, p_land, case when w.actief then 'gewijzigd' else 'terug' end,
         jsonb_strip_nulls(jsonb_build_object('naam', w.naam, 'straat', w.straat, 'huisnummer', w.huisnummer, 'postcode', w.postcode,
           'plaats', w.plaats, 'openingstijden', w.openingstijden, 'website', w.website, 'telefoon', w.telefoon)),
         jsonb_strip_nulls(jsonb_build_object('naam', i.naam, 'straat', i.straat, 'huisnummer', i.huisnummer, 'postcode', i.postcode,
           'plaats', i.plaats, 'openingstijden', i.openingstijden, 'website', i.website, 'telefoon', i.telefoon))
  from _osm_in i join winkels w on w.osm_type = i.osm_type and w.osm_id = i.osm_id
  where not w.actief
     or (w.naam, w.straat, w.huisnummer, w.postcode, w.plaats, w.openingstijden, w.website, w.telefoon)
        is distinct from (i.naam, i.straat, i.huisnummer, i.postcode, i.plaats, i.openingstijden, i.website, i.telefoon);
  select count(*) filter (where wat = 'gewijzigd'), count(*) filter (where wat = 'terug')
    into n_gewijzigd, n_terug
  from winkels_wijzigingen where land = p_land and gemaakt = now();

  with ins as (
    insert into winkels (osm_type, osm_id, naam, soort, osm_shop, straat, huisnummer, postcode, plaats, land,
                         latitude, longitude, openingstijden, website, telefoon, rolstoel)
    select osm_type, osm_id, naam, soort, osm_shop, straat, huisnummer, postcode, plaats, p_land,
           latitude, longitude, openingstijden, website, telefoon, rolstoel
    from _osm_in
    on conflict (osm_type, osm_id) do update set
      naam = excluded.naam, soort = excluded.soort, osm_shop = excluded.osm_shop, straat = excluded.straat,
      huisnummer = excluded.huisnummer, postcode = excluded.postcode, plaats = excluded.plaats, land = excluded.land,
      latitude = excluded.latitude, longitude = excluded.longitude, openingstijden = excluded.openingstijden,
      website = excluded.website, telefoon = excluded.telefoon, rolstoel = excluded.rolstoel,
      actief = true, laatst_gesynct = now()
    returning id, (xmax = 0) as is_nieuw, naam, straat, huisnummer, postcode, plaats, openingstijden, website, telefoon
  )
  insert into winkels_wijzigingen (winkel_id, land, wat, nieuw)
  select id, p_land, 'nieuw',
         jsonb_strip_nulls(jsonb_build_object('naam', naam, 'straat', straat, 'huisnummer', huisnummer, 'postcode', postcode,
           'plaats', plaats, 'openingstijden', openingstijden, 'website', website, 'telefoon', telefoon))
  from ins where is_nieuw;
  get diagnostics n_nieuw = row_count;

  select count(*) into n_actief from winkels where land = p_land and bron = 'osm' and actief;
  rem := n_in < n_actief * 0.8;
  if not rem then
    with uit as (
      update winkels w set actief = false
      where w.land = p_land and w.bron = 'osm' and w.actief and w.claimed_by_user_id is null
        and not exists (select 1 from _osm_in i where i.osm_type = w.osm_type and i.osm_id = w.osm_id)
      returning w.id, w.naam, w.plaats
    )
    insert into winkels_wijzigingen (winkel_id, land, wat, oud)
    select id, p_land, 'weg', jsonb_strip_nulls(jsonb_build_object('naam', naam, 'plaats', plaats)) from uit;
    get diagnostics n_weg = row_count;
  end if;

  return jsonb_build_object('ok', true, 'land', p_land, 'uit_osm', n_in, 'nieuw', n_nieuw, 'gewijzigd', n_gewijzigd,
                            'terug', n_terug, 'weg', n_weg, 'rem', rem);
end;
$function$;
revoke all on function public.winkels_import_osm(text) from public, anon, authenticated;

-- Na toepassen eenmalig draaien (anders pas zondagnacht via cron):
--   select public.winkels_import_osm('nl');
--   select public.winkels_import_osm('be');
