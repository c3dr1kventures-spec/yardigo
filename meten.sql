-- ═══════════════════════════════════════════════════════════════════════
-- YardiGo Analytics, fase 1 (dec 2026). Uitleg en definities: ANALYTICS.md
--
--   browser → meet_ontvang() → meet_inbox (ruw, 7 dagen)
--                                  ↓ meet_verwerk(), elk uur
--             meet_object_dag / meet_bezoek_dag / meet_gebruik_dag / meet_uur_dag
--                                  ↓
--             meet_dashboard() → /admin
--
-- STAAT UIT na installatie: app_config 'meet_aan' moet 'ja' zijn, en de
-- website stuurt pas iets als MEET in site/site.js aan staat.
-- Alleen nieuwe objecten; raakt page_views en de bestaande analytics_*
-- functies niet. Terugdraaien: meten-terug.sql.
-- ═══════════════════════════════════════════════════════════════════════

-- ── 1. Catalogus: welke gebeurtenissen bestaan ─────────────────────────
-- Wat hier niet (actief) in staat, wordt niet opgeslagen. eigenschappen =
-- {"naam": "regex"}: alleen vaste keuzes, nooit vrije tekst van bezoekers.
create table if not exists public.meet_catalogus (
  naam          text primary key check (naam ~ '^[a-z][a-z_]{2,40}$'),
  versie        int  not null default 1,
  groep         text not null check (groep in ('kaart', 'zoeken', 'pagina', 'actie', 'route', 'gebruik')),
  met_object    boolean not null,              -- hoort bij één verkoop of plek
  eigenschappen jsonb not null default '{}',
  max_per_bezoek int not null default 5,       -- meer dan dit per bezoek en object telt niet mee als actie
  actief        boolean not null default true,
  omschrijving  text not null
);

insert into public.meet_catalogus (naam, groep, met_object, eigenschappen, max_per_bezoek, actief, omschrijving) values
 ('map_pin_impression',       'kaart',  true,  '{}', 1, true, 'Losse pin was minstens 1 seconde echt zichtbaar op de kaart (niet in een cluster, niet bedekt)'),
 ('map_pin_click',            'kaart',  true,  '{}', 5, true, 'Klik of tik op een losse pin'),
 ('map_cluster_click',        'kaart',  false, '{"soort":"^(winkel|boer|weekmarkt|oliebol|markt|kerst|beurs|route|oprit)$"}', 20, true, 'Klik op een bolletje met meerdere verkopen; telt niet voor de verkopen erin'),
 ('map_used',                 'kaart',  false, '{}', 1, true, 'Bezoeker verschoof of zoomde de kaart zelf'),
 ('search_result_impression', 'zoeken', true,  '{}', 1, true, 'Rij in de lijst naast de kaart was minstens 1 seconde voor de helft zichtbaar'),
 ('search_result_click',      'zoeken', true,  '{}', 5, true, 'Klik op een rij in de lijst'),
 ('search_performed',         'zoeken', false, '{"resultaat":"^(0|1-5|6-20|21\\+|onbekend)$","regio":"^-?[0-9]{1,2}\\.[05],-?[0-9]{1,3}\\.[05]$"}', 20, true, 'Plaats gezocht. Niet de zoektekst, wel het gebied (vak van een halve graad, circa 55 bij 35 km)'),
 ('filter_used',              'zoeken', false, '{"filter":"^(wanneer|soort|laag)$","waarde":"^[a-z]{2,12}$"}', 20, true, 'Datum-, soort- of laagknop gebruikt'),
 ('page_view',                'pagina', false, '{"pagina":"^(home|kaart|verkoop|plek|plaats|route|organisator|standhouder|aanmelden|account|app|overig)$"}', 50, true, 'Pagina geopend, per soort pagina'),
 ('listing_page_view',        'pagina', true,  '{}', 3, true, 'Pagina van één verkoop of plek geopend en geladen'),
 ('engagement',               'pagina', false, '{"sec":"^[0-9]{1,4}$"}', 50, true, 'Aantal seconden dat de pagina zichtbaar was (maximaal 1800)'),
 ('poster_view',              'actie',  true,  '{}', 5, true, 'Affiche of foto schermvullend geopend'),
 ('gallery_view',             'actie',  true,  '{}', 5, true, 'Door de foto''s gebladerd'),
 ('directions_click',         'actie',  true,  '{}', 5, true, 'Op Route geklikt (opent Google Maps). Zegt niet dat iemand er is geweest'),
 ('route_planner_add',        'route',  true,  '{}', 3, true, 'Toegevoegd aan de routeplanner'),
 ('route_planner_open',       'route',  false, '{}', 5, true, 'Routeplanner geopend'),
 ('route_export',             'route',  false, '{"stops":"^([1-9]|[1-4][0-9])$"}', 5, true, 'Route geopend in een navigatie-app, met het aantal stops'),
 ('organizer_website_click',  'actie',  true,  '{}', 5, true, 'Klik naar de eigen website'),
 ('social_link_click',        'actie',  true,  '{}', 5, true, 'Klik naar Facebook, Instagram en dergelijke'),
 ('phone_click',              'actie',  true,  '{}', 5, true, 'Telefoonnummer aangeklikt'),
 ('email_click',              'actie',  true,  '{}', 5, true, 'Mailadres aangeklikt'),
 ('share_initiated',          'actie',  true,  '{"via":"^(whatsapp|facebook|systeem|app|kopieer)$"}', 5, true, 'Deelmanier gekozen. Zegt niet dat het bericht is verstuurd'),
 ('link_copied',              'actie',  true,  '{}', 5, true, 'Link gekopieerd'),
 ('calendar_add_initiated',   'actie',  true,  '{}', 3, true, 'Agendabestand gedownload'),
 ('opening_hours_interaction','actie',  true,  '{}', 3, false, 'Nog geen knop voor op de site'),
 ('favorite_added',           'actie',  true,  '{}', 3, false, 'Alleen in de app; volgt met een app-release'),
 ('favorite_removed',         'actie',  true,  '{}', 3, false, 'Alleen in de app; volgt met een app-release'),
 ('qr_code_visit',            'actie',  true,  '{}', 3, false, 'Er zijn nog geen QR-codes'),
 ('ticket_link_click',        'actie',  true,  '{}', 3, false, 'Er zijn nog geen ticketlinks'),
 ('contact_initiated',        'actie',  true,  '{}', 3, false, 'Er is nog geen contactknop')
on conflict (naam) do update set groep = excluded.groep, met_object = excluded.met_object, eigenschappen = excluded.eigenschappen,
  max_per_bezoek = excluded.max_per_bezoek, actief = excluded.actief, omschrijving = excluded.omschrijving;

-- ── 2. Postvak met ruwe batches ────────────────────────────────────────
-- Eén rij per verzonden pakketje (niet per gebeurtenis): weinig schrijfwerk.
-- batch = primaire sleutel, dus opnieuw versturen telt nooit dubbel.
create table if not exists public.meet_inbox (
  batch      uuid primary key,
  ontvangen  timestamptz not null default now(),
  dag        date not null,                    -- Europe/Amsterdam
  domein     text not null,                    -- nl | be | de | app | test
  platform   text not null,                    -- web | webapp | ios | android
  apparaat   text not null,                    -- mobiel | tablet | desktop
  land       text,                             -- land van de verbinding, bv. NL
  bron       text not null,                    -- google | facebook | direct | via:… enz.
  bezoek     text not null,                    -- willekeurig id, niet herleidbaar tot een persoon
  afzender   text,                             -- gezouten hash tegen misbruik, na 24 uur gewist
  inhoud     jsonb not null,                   -- [{"e":naam,"o":[objecten]}, {"e":naam,"p":{…}}]
  verwerkt   boolean not null default false
);
create index if not exists meet_inbox_dag      on public.meet_inbox (dag);
create index if not exists meet_inbox_open     on public.meet_inbox (dag) where not verwerkt;
create index if not exists meet_inbox_afzender on public.meet_inbox (afzender, ontvangen) where afzender is not null;

-- ── 3. Dagtotalen (blijven bewaard; niets over personen) ───────────────
-- bezoeken = aantal verschillende bezoeken; acties = aantal keren.
create table if not exists public.meet_object_dag (
  dag date not null, object text not null, gebeurtenis text not null, domein text not null, platform text not null,
  bezoeken int not null, acties int not null,
  primary key (dag, object, gebeurtenis, domein, platform)
);
create index if not exists meet_object_dag_object on public.meet_object_dag (object, dag);

create table if not exists public.meet_bezoek_dag (
  dag date not null, domein text not null, platform text not null, apparaat text not null, land text not null, bron text not null,
  bezoeken int not null, paginas int not null, seconden bigint not null,
  primary key (dag, domein, platform, apparaat, land, bron)
);

create table if not exists public.meet_gebruik_dag (
  dag date not null, domein text not null, platform text not null, gebeurtenis text not null, sleutel text not null, waarde text not null,
  bezoeken int not null, acties int not null,
  primary key (dag, domein, platform, gebeurtenis, sleutel, waarde)
);

create table if not exists public.meet_uur_dag (
  dag date not null, uur smallint not null, domein text not null, bezoeken int not null,
  primary key (dag, uur, domein)
);

do $$ declare t text; begin
  foreach t in array array['meet_catalogus', 'meet_inbox', 'meet_object_dag', 'meet_bezoek_dag', 'meet_gebruik_dag', 'meet_uur_dag'] loop
    execute format('alter table public.%I enable row level security', t);      -- geen policies: alleen via functies
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
end $$;

insert into public.app_config (key, value) values ('meet_aan', 'nee') on conflict (key) do nothing;

-- ── 4. Ontvangen ───────────────────────────────────────────────────────
-- Geeft nooit een fout: meten mag niemand hinderen. Wat niet klopt, valt weg.
create or replace function public.meet_ontvang(p jsonb)
returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  h jsonb; ua text; oorsprong text; v_domein text; v_platform text; v_bron text; v_ip text; v_afzender text; v_inhoud jsonb; v_max int; v_aan text;
begin
  select value into v_aan from app_config where key = 'meet_aan';
  if coalesce(v_aan, '') not in ('ja', 'test') then return; end if;
  if p is null or length(p::text) > 24000 or p ->> 'v' is distinct from '1'
     or coalesce(p ->> 'batch', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or coalesce(p ->> 'bezoek', '') !~ '^[0-9a-z-]{16,40}$'
     or jsonb_typeof(p -> 'g') is distinct from 'array' then return; end if;

  h := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  ua := coalesce(h ->> 'user-agent', '');
  if ua = '' or ua ~* 'bot|crawl|spider|slurp|preview|lighthouse|headless|python|curl|wget|httpclient|okhttp|axios|node' then return; end if;

  oorsprong := lower(coalesce(h ->> 'origin', ''));
  v_domein := case
    when oorsprong ~ '^https://(www\.)?yardigo\.nl$' then 'nl'
    when oorsprong ~ '^https://(www\.)?yardigo\.be$' then 'be'
    when oorsprong ~ '^https://(www\.)?yardigo\.de$' then 'de'
    when oorsprong ~ '^https://(www\.)?yardigo\.app$' then 'app'
    when oorsprong in ('capacitor://localhost', 'https://localhost') and p ->> 'platform' in ('ios', 'android') then 'app'
    when oorsprong ~ '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?$' or oorsprong ~ '^https://yardigo-[a-z0-9-]+\.vercel\.app$' then 'test'
  end;
  if v_domein is null or (v_aan = 'test' and v_domein <> 'test') then return; end if;
  v_platform := case when p ->> 'platform' in ('webapp', 'ios', 'android') then p ->> 'platform' else 'web' end;

  -- Alleen de naam van de bron, nooit een volledige verwijzende URL.
  v_bron := lower(left(coalesce(p ->> 'bron', ''), 60));
  v_bron := case
    when v_bron ~ '^via:[a-z0-9][a-z0-9-]{0,29}$' then v_bron
    when v_bron ~ '(^|\.)google\.' then 'google'
    when v_bron ~ '(^|\.)(bing\.com|duckduckgo\.com|ecosia\.org|yahoo\.com|startpage\.com|qwant\.com)$' then 'andere zoekmachine'
    when v_bron ~ '(^|\.)(facebook\.com|fb\.me|fb\.com)$' then 'facebook'
    when v_bron ~ '(^|\.)instagram\.com$' then 'instagram'
    when v_bron ~ '(^|\.)(tiktok\.com|pinterest\.[a-z.]+|t\.co|x\.com|youtube\.com|linkedin\.com|reddit\.com|wa\.me|whatsapp\.com|t\.me)$' then 'andere social media'
    when v_bron ~ '(^|\.)yardigo\.(nl|be|de|app)$' then 'yardigo'
    when v_bron ~ '^[a-z0-9.-]+\.[a-z]{2,}$' then 'andere website'
    else 'direct' end;

  -- Rem tegen misbruik: hooguit zoveel pakketjes per uur per afzender.
  v_ip := coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(trim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1)), ''));
  if v_ip is null then return; end if;
  v_afzender := left(encode(sha256(convert_to(v_ip || current_date::text || coalesce((select value from app_config where key = 'rem_zout'), ''), 'UTF8')), 'hex'), 16);
  v_max := coalesce((select value::int from app_config where key = 'meet_max_per_uur' and value ~ '^[0-9]{1,6}$'), 240);
  if (select count(*) from meet_inbox where afzender = v_afzender and ontvangen > now() - interval '1 hour') >= v_max then return; end if;

  -- Schoonmaken: alleen bekende gebeurtenissen, geldige objecten en toegestane eigenschappen.
  select jsonb_agg(x.j) into v_inhoud from (
    select case when c.met_object
        then jsonb_build_object('e', c.naam, 'o', o.lijst) || case when pr.j is null then '{}' else jsonb_build_object('p', pr.j) end
        else jsonb_build_object('e', c.naam, 'p', coalesce(pr.j, '{}')) end as j
    from (select g from jsonb_array_elements(p -> 'g') with ordinality t(g, i) where i <= 120 and jsonb_typeof(g) = 'object') g
    join meet_catalogus c on c.naam = g.g ->> 'e' and c.actief
    left join lateral (
      select jsonb_agg(distinct w) as lijst from (
        select w from jsonb_array_elements_text(case when jsonb_typeof(g.g -> 'o') = 'array' then g.g -> 'o' else '[]' end) w
        where w ~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[wpmo][0-9]{1,12})$' limit 200) q) o on true
    left join lateral (
      select jsonb_object_agg(k.key, g.g -> 'p' ->> k.key) as j
      from jsonb_each_text(c.eigenschappen) k
      where jsonb_typeof(g.g -> 'p') = 'object' and (g.g -> 'p' ->> k.key) ~ k.value) pr on true
    where (not c.met_object) or o.lijst is not null) x;
  if v_inhoud is null then return; end if;

  insert into meet_inbox (batch, dag, domein, platform, apparaat, land, bron, bezoek, afzender, inhoud)
  values ((p ->> 'batch')::uuid, (now() at time zone 'Europe/Amsterdam')::date, v_domein, v_platform,
    case when ua ~* 'ipad|tablet|(android(?!.*mobile))' then 'tablet' when ua ~* 'mobi|iphone|android' then 'mobiel' else 'desktop' end,
    case when h ->> 'cf-ipcountry' ~ '^[A-Z]{2}$' then h ->> 'cf-ipcountry' end,
    v_bron, p ->> 'bezoek', v_afzender, v_inhoud)
  on conflict (batch) do nothing;
exception when others then
  return;
end $$;
revoke all on function public.meet_ontvang(jsonb) from public;
grant execute on function public.meet_ontvang(jsonb) to anon, authenticated;

-- ── 5. Optellen ────────────────────────────────────────────────────────
-- Rekent een dag steeds helemaal opnieuw uit de ruwe pakketjes. Daardoor kan
-- een mislukte of dubbele run geen kwaad: de uitkomst is altijd dezelfde.
create or replace function public.meet_verwerk()
returns int
language plpgsql volatile security definer set search_path = public
as $$
declare d date; n int := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('meet_verwerk')) then return 0; end if;
  for d in select distinct dag from meet_inbox where not verwerkt order by dag loop
    -- Eerst afvinken: pakketjes die nu nog binnenkomen, gaan mee met de volgende run.
    update meet_inbox set verwerkt = true where dag = d and not verwerkt;

    create temp table if not exists _meet (bezoek text, domein text, platform text, e text, o text, p jsonb) on commit drop;
    truncate _meet;
    insert into _meet
    select i.bezoek, i.domein, i.platform, g ->> 'e', o.w, g -> 'p'
    from meet_inbox i
    cross join lateral jsonb_array_elements(i.inhoud) g
    left join lateral jsonb_array_elements_text(g -> 'o') o(w) on true
    where i.dag = d and i.verwerkt;

    delete from meet_object_dag where dag = d;
    insert into meet_object_dag (dag, object, gebeurtenis, domein, platform, bezoeken, acties)
    select d, o, e, domein, platform, count(*), sum(least(x.n, c.max_per_bezoek))
    from (select bezoek, domein, platform, e, o, count(*) n from _meet where o is not null group by 1, 2, 3, 4, 5) x
    join meet_catalogus c on c.naam = x.e
    -- Verzonnen nummers tellen niet mee.
    where case left(o, 1) when 'w' then exists (select 1 from winkels w where w.id = substr(o, 2)::bigint)
                          when 'p' then exists (select 1 from osm_plekken q where q.id = substr(o, 2)::bigint)
                          when 'm' then exists (select 1 from plek_meldingen m where m.id = substr(o, 2)::bigint)
                          when 'o' then exists (select 1 from oliebollen_kramen k where k.id = substr(o, 2)::bigint)
                          else exists (select 1 from listings l where l.id = o::uuid) end
    group by o, e, domein, platform;

    delete from meet_gebruik_dag where dag = d;
    insert into meet_gebruik_dag (dag, domein, platform, gebeurtenis, sleutel, waarde, bezoeken, acties)
    select d, domein, platform, e, sleutel, waarde, count(*), sum(least(x.n, c.max_per_bezoek))
    from (
      select bezoek, domein, platform, e, sleutel, waarde, count(*) n from (
        select m.bezoek, m.domein, m.platform, m.e, '' sleutel, '' waarde from _meet m where m.o is null and m.e <> 'engagement'
        union all
        -- filter_used: bewaar filter en waarde samen, anders weet je niet welk filter het was
        select m.bezoek, m.domein, m.platform, m.e, case when m.e = 'filter_used' then m.p ->> 'filter' else k.key end, k.value
        from _meet m cross join lateral jsonb_each_text(m.p) k
        where m.o is null and m.e <> 'engagement' and not (m.e = 'filter_used' and (k.key = 'filter' or m.p ->> 'filter' is null))
        union all
        -- Vraag zonder aanbod: gebied van zoekopdrachten zonder resultaat
        select m.bezoek, m.domein, m.platform, m.e, 'regio_leeg', m.p ->> 'regio' from _meet m where m.e = 'search_performed' and m.p ->> 'resultaat' = '0' and m.p ->> 'regio' is not null
      ) s group by 1, 2, 3, 4, 5, 6) x
    join meet_catalogus c on c.naam = x.e
    group by domein, platform, e, sleutel, waarde;

    delete from meet_bezoek_dag where dag = d;
    insert into meet_bezoek_dag (dag, domein, platform, apparaat, land, bron, bezoeken, paginas, seconden)
    select d, b.domein, b.platform, b.apparaat, b.land, b.bron, count(*), coalesce(sum(q.paginas), 0), coalesce(sum(q.sec), 0)
    from (select distinct on (bezoek) bezoek, domein, platform, apparaat, coalesce(land, '??') land, bron from meet_inbox
          where dag = d and verwerkt order by bezoek, (bron = 'yardigo'), ontvangen) b
    left join (select bezoek, count(*) filter (where e = 'page_view') paginas,
                 -- coalesce binnenin: least(null, 7200) is 7200, niet null
                 least(coalesce(sum((p ->> 'sec')::int) filter (where e = 'engagement'), 0), 7200) sec
               from _meet group by bezoek) q using (bezoek)
    group by 2, 3, 4, 5, 6;

    delete from meet_uur_dag where dag = d;
    insert into meet_uur_dag (dag, uur, domein, bezoeken)
    select d, extract(hour from ontvangen at time zone 'Europe/Amsterdam'), domein, count(distinct bezoek)
    from meet_inbox where dag = d and verwerkt group by 2, 3;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.meet_verwerk() from public, anon, authenticated;

-- ── 6. Opruimen ────────────────────────────────────────────────────────
-- Afzender na 24 uur leeg, ruwe pakketjes na 7 dagen weg (ook als verwerken
-- stuk is: na 14 dagen altijd), testcijfers na 30 dagen, dagtotalen na 37 maanden.
create or replace function public.meet_opruimen()
returns void
language sql volatile security definer set search_path = public
as $$
  update meet_inbox set afzender = null where afzender is not null and ontvangen < now() - interval '24 hours';
  delete from meet_inbox where (verwerkt and dag < current_date - 7) or dag < current_date - 14;
  delete from meet_object_dag  where dag < current_date - interval '37 months' or (domein = 'test' and dag < current_date - 30);
  delete from meet_bezoek_dag  where dag < current_date - interval '37 months' or (domein = 'test' and dag < current_date - 30);
  delete from meet_gebruik_dag where dag < current_date - interval '37 months' or (domein = 'test' and dag < current_date - 30);
  delete from meet_uur_dag     where dag < current_date - interval '37 months' or (domein = 'test' and dag < current_date - 30);
$$;
revoke all on function public.meet_opruimen() from public, anon, authenticated;

-- ── 7. Naam, soort en plaats bij een object ────────────────────────────
create or replace function public.meet_objecten(p_ids text[])
returns table (object text, naam text, soort text, plaats text, land text, dag_van date, affiche boolean)
language sql stable security definer set search_path = public
as $$
  select l.id::text, l.title, coalesce(nullif(lower(l.event_subtype), ''), l.category), l.city, null::text, l.date_start, coalesce(cardinality(l.images), 0) > 0
    from listings l where l.id::text = any (p_ids)
  union all select 'w' || w.id, coalesce(nullif(w.naam, ''), 'Kringloopwinkel'), 'kringloop', coalesce(nullif(w.plaats, ''), w.plaats_afgeleid), w.land, null, null
    from winkels w where w.id = any (select substr(x, 2)::bigint from unnest(p_ids) x where x ~ '^w[0-9]+$')
  union all select 'p' || q.id, coalesce(nullif(q.naam, ''), q.soort), q.soort, coalesce(nullif(q.plaats, ''), q.plaats_afgeleid), q.land, null, null
    from osm_plekken q where q.id = any (select substr(x, 2)::bigint from unnest(p_ids) x where x ~ '^p[0-9]+$')
  union all select 'm' || m.id, m.naam, m.soort, m.plaats, m.land, null, null
    from plek_meldingen m where m.id = any (select substr(x, 2)::bigint from unnest(p_ids) x where x ~ '^m[0-9]+$')
  union all select 'o' || k.id, coalesce(nullif(k.naam, ''), 'Oliebollenkraam'), 'oliebollen', k.plaats, k.land, k.datum_van, null
    from oliebollen_kramen k where k.id = any (select substr(x, 2)::bigint from unnest(p_ids) x where x ~ '^o[0-9]+$')
$$;
revoke all on function public.meet_objecten(text[]) from public, anon, authenticated;

-- ── 8. Cijfers voor /admin ─────────────────────────────────────────────
-- p_domein null = alle echte domeinen (test telt nooit mee, tenzij gevraagd).
-- 'vorige' = de even lange periode ervoor.
create or replace function public.meet_dashboard(p_van date, p_tot date, p_domein text default null, p_platform text default null)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare v_dagen int; v_van0 date; r jsonb;
begin
  if not (coalesce(is_yg_admin(auth.uid()), false) or exists (select 1 from profiles where id = auth.uid() and is_admin)) then
    raise exception 'Niet geautoriseerd' using errcode = '42501';
  end if;
  if p_van is null or p_tot is null or p_tot < p_van or p_tot - p_van > 1100 then raise exception 'Ongeldige periode' using errcode = '22023'; end if;
  v_dagen := p_tot - p_van + 1;
  v_van0 := p_van - v_dagen;

  with
  bz as (select * from meet_bezoek_dag where dag between v_van0 and p_tot and case when p_domein is null then domein <> 'test' else domein = p_domein end and (p_platform is null or platform = p_platform)),
  ob as (select * from meet_object_dag where dag between v_van0 and p_tot and case when p_domein is null then domein <> 'test' else domein = p_domein end and (p_platform is null or platform = p_platform)),
  ge as (select * from meet_gebruik_dag where dag between p_van and p_tot and case when p_domein is null then domein <> 'test' else domein = p_domein end and (p_platform is null or platform = p_platform)),
  per_object as (
    select object, jsonb_object_agg(gebeurtenis, b) g, sum(b) filter (where gebeurtenis = 'listing_page_view') paginas,
      sum(b) filter (where gebeurtenis = 'map_pin_impression') getoond, sum(b) filter (where gebeurtenis = 'map_pin_click') geklikt,
      sum(b) filter (where gebeurtenis in ('directions_click', 'route_planner_add', 'organizer_website_click', 'social_link_click', 'phone_click', 'email_click', 'share_initiated', 'link_copied', 'calendar_add_initiated')) interesse
    from (select object, gebeurtenis, sum(bezoeken) b from ob where dag >= p_van group by 1, 2) x group by object),
  top as (select * from per_object order by coalesce(paginas, 0) + coalesce(interesse, 0) * 3 + coalesce(geklikt, 0) desc, object limit 50),
  info as (select * from meet_objecten((select array_agg(object) from per_object)))
  select jsonb_build_object(
    'stand', jsonb_build_object('aan', (select value from app_config where key = 'meet_aan'),
      'wachtrij', (select count(*) from meet_inbox where not verwerkt), 'oudste', (select min(ontvangen) from meet_inbox where not verwerkt),
      'laatste', (select max(ontvangen) from meet_inbox), 'eerste_dag', (select min(dag) from meet_bezoek_dag where domein <> 'test')),
    'nu',     (select jsonb_build_object('bezoeken', coalesce(sum(bezoeken), 0), 'paginas', coalesce(sum(paginas), 0), 'seconden', coalesce(sum(seconden), 0)) from bz where dag >= p_van),
    'vorige', (select jsonb_build_object('bezoeken', coalesce(sum(bezoeken), 0), 'paginas', coalesce(sum(paginas), 0), 'seconden', coalesce(sum(seconden), 0)) from bz where dag < p_van),
    'acties', (select coalesce(jsonb_object_agg(gebeurtenis, jsonb_build_object('nu', nu, 'vorige', vorige, 'keer', keer)), '{}') from (
      select gebeurtenis, coalesce(sum(bezoeken) filter (where dag >= p_van), 0) nu, coalesce(sum(bezoeken) filter (where dag < p_van), 0) vorige, coalesce(sum(acties) filter (where dag >= p_van), 0) keer from ob group by 1) x),
    'per_dag', (select coalesce(jsonb_agg(jsonb_build_object('dag', d.d, 'bezoeken', coalesce(b.n, 0), 'interesse', coalesce(a.n, 0)) order by d.d), '[]')
      from (select p_van + g as d from generate_series(0, v_dagen - 1) g) d
      left join (select dag, sum(bezoeken) n from bz group by 1) b on b.dag = d.d
      left join (select dag, sum(bezoeken) n from ob where gebeurtenis in ('directions_click', 'route_planner_add', 'organizer_website_click', 'share_initiated', 'calendar_add_initiated') group by 1) a on a.dag = d.d),
    'uren', (select coalesce(jsonb_object_agg(uur, n), '{}') from (select uur, sum(bezoeken) n from meet_uur_dag where dag between p_van and p_tot and case when p_domein is null then domein <> 'test' else domein = p_domein end group by 1) x),
    'bron',     (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select bron as naam, sum(bezoeken) n from bz where dag >= p_van group by 1 order by 2 desc limit 15) x),
    'land',     (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select land as naam, sum(bezoeken) n from bz where dag >= p_van group by 1 having sum(bezoeken) >= 5 order by 2 desc limit 15) x),
    'apparaat', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select apparaat as naam, sum(bezoeken) n from bz where dag >= p_van group by 1) x),
    'domein',   (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select domein as naam, sum(bezoeken) n from bz where dag >= p_van group by 1) x),
    'gebruik',  (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select gebeurtenis, sleutel, waarde, sum(bezoeken) n from ge
                 group by 1, 2, 3 having sleutel not in ('regio', 'regio_leeg') or sum(bezoeken) >= 5 order by 4 desc limit 80) x),
    'soorten',  (select coalesce(jsonb_agg(x order by x.paginas desc), '[]') from (
                 select i.soort as naam, count(*) objecten, coalesce(sum(t.getoond), 0) getoond, coalesce(sum(t.geklikt), 0) geklikt, coalesce(sum(t.paginas), 0) paginas, coalesce(sum(t.interesse), 0) interesse
                 from per_object t join info i using (object) group by 1 order by 5 desc limit 20) x),
    'top',      (select coalesce(jsonb_agg(jsonb_build_object('object', t.object, 'naam', i.naam, 'soort', i.soort, 'plaats', i.plaats, 'dag', i.dag_van, 'g', t.g)), '[]') from top t left join info i using (object))
  ) into r;
  return r;
end $$;
revoke all on function public.meet_dashboard(date, date, text, text) from public, anon;
grant execute on function public.meet_dashboard(date, date, text, text) to authenticated;

-- ── 9. Planning (UTC) ──────────────────────────────────────────────────
select cron.schedule('meet-verwerk',   '12 * * * *', 'select public.meet_verwerk()');
select cron.schedule('meet-opruimen',  '50 4 * * *', 'select public.meet_opruimen()');
