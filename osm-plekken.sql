-- YardiGo – nieuwe OSM-lagen: weekmarkten, van de boer, minibiebs (30 nov 2026)
-- PLAN-winterlagen.md, fase 3 t/m 5 (datadeel). Eén tabel voor de drie lagen
-- (advies Fase 0): één import, één export, één paginabouw.
--
-- ODbL: OSM-gegevens staan in een eigen tabel, los van listings. Wat een
-- eigenaar later aanpast, komt in eigen kolommen; de OSM-velden worden door
-- de wekelijkse sync overschreven.
--
-- Lagen en soorten:
--   weekmarkt: markt          (amenity=marketplace met marktdagen)
--   boer:      winkel         (shop=farm)
--              automaat      (vending_machine met eieren, melk, kaas, …)
--   ruilkast:  minibieb       (amenity=public_bookcase)
--              weggeefkast    (amenity=give_box)

create table if not exists public.osm_plekken (
  id bigint generated always as identity primary key,
  laag text not null check (laag in ('weekmarkt', 'boer', 'ruilkast')),
  soort text not null check (soort in ('markt', 'winkel', 'automaat', 'minibieb', 'weggeefkast')),
  osm_type text not null,
  osm_id bigint not null,
  naam text,
  operator text,
  straat text, huisnummer text, postcode text,
  plaats text,
  plaats_afgeleid text,
  land text not null,
  latitude double precision not null,
  longitude double precision not null,
  openingstijden text,
  website text,
  marktdagen smallint[],          -- 0 = zondag
  tijden jsonb,                   -- {"5": "08:00-13:00"} per dag
  leesbaar boolean,               -- begreep de parser openingstijden?
  aanbod text[],                  -- vaste lijst, zie osm_aanbod()
  biologisch boolean,
  bij_plek_id bigint references public.osm_plekken(id) on delete set null,  -- automaat bij een boerderijwinkel (< 100 m)
  actief boolean not null default true,
  bron text not null default 'osm',
  claimed_by_user_id uuid,
  laatst_gesynct timestamptz not null default now(),
  gemaakt timestamptz not null default now(),
  unique (osm_type, osm_id)
);
create index if not exists osm_plekken_laag on public.osm_plekken (laag, land) where actief;
alter table public.osm_plekken enable row level security;
revoke all on public.osm_plekken from anon, authenticated;

create table if not exists public.osm_plekken_wijzigingen (
  id bigint generated always as identity primary key,
  plek_id bigint references public.osm_plekken(id) on delete cascade,
  laag text not null,
  land text not null,
  wat text not null check (wat in ('nieuw', 'weg', 'terug')),
  gegevens jsonb,
  gemaakt timestamptz not null default now()
);
create index if not exists osm_plekken_wijzigingen_gemaakt on public.osm_plekken_wijzigingen (gemaakt);
alter table public.osm_plekken_wijzigingen enable row level security;
revoke all on public.osm_plekken_wijzigingen from anon, authenticated;

-- Afgeleide plaats: dezelfde trigger als bij winkels (zelfde kolomnamen).
drop trigger if exists osm_plekken_plaats_afleiden on public.osm_plekken;
create trigger osm_plekken_plaats_afleiden
  before insert or update of plaats, latitude, longitude, plaats_afgeleid on public.osm_plekken
  for each row execute function public.winkels_plaats_afleiden();

-- Marktdagen uit OSM-openingstijden, eenvoudige vorm:
--   "Fr 08:00-13:00", "Tu,Sa 08:00-13:00; PH off", "Mo-Fr 09:00-12:00,13:00-17:00".
-- Wat de parser niet begrijpt (maanden, weeknummers, …) → leesbaar = false.
create or replace function public.osm_marktdagen(p_oh text, out dagen smallint[], out tijden jsonb, out leesbaar boolean)
language plpgsql
immutable
set search_path to 'public'
as $$
declare
  deel text; m text[]; stuk text; tijd text; van int; tot int; i int;
  namen constant text[] := array['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  r constant text := '^((Mo|Tu|We|Th|Fr|Sa|Su)(\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su))?(\s*,\s*(Mo|Tu|We|Th|Fr|Sa|Su)(\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su))?)*)\s+(\d\d?:\d\d\s*-\s*\d\d?:\d\d(\s*,\s*\d\d?:\d\d\s*-\s*\d\d?:\d\d)*)$';
begin
  dagen := '{}'; tijden := '{}'::jsonb; leesbaar := true;
  if p_oh is null or btrim(p_oh) = '' then
    dagen := null; tijden := null; leesbaar := false; return;
  end if;
  foreach deel in array regexp_split_to_array(p_oh, '\s*;\s*') loop
    deel := btrim(deel);
    continue when deel = '' or deel ~* '^(PH|SH)\s+off$';
    m := regexp_match(deel, r);
    if m is null then leesbaar := false; continue; end if;
    tijd := regexp_replace(m[9], '\s', '', 'g');
    foreach stuk in array regexp_split_to_array(m[1], '\s*,\s*') loop
      stuk := regexp_replace(stuk, '\s', '', 'g');
      van := array_position(namen, left(stuk, 2)) - 1;
      tot := case when stuk like '%-%' then array_position(namen, right(stuk, 2)) - 1 else van end;
      i := van;
      loop
        if not (i::smallint = any(dagen)) then dagen := dagen || i::smallint; end if;
        tijden := tijden || jsonb_build_object(i::text, tijd);
        exit when i = tot;
        i := (i + 1) % 7;
      end loop;
    end loop;
  end loop;
  select array_agg(x order by x) into dagen from unnest(dagen) x;
  if dagen is null then tijden := null; leesbaar := false; end if;
end;
$$;

-- Aanbod van de boer: OSM-waarden → vaste lijst (NL-sleutels voor de UI).
create or replace function public.osm_aanbod(t jsonb)
returns text[]
language sql
immutable
set search_path to 'public'
as $$
  select coalesce(array_agg(distinct a order by a), '{}') from (
    select case lower(btrim(v))
      when 'eggs' then 'eieren' when 'egg' then 'eieren' when 'eieren' then 'eieren'
      when 'milk' then 'melk' when 'dairy' then 'melk' when 'melk' then 'melk'
      when 'cheese' then 'kaas' when 'kaas' then 'kaas'
      when 'meat' then 'vlees' when 'sausage' then 'vlees' when 'vlees' then 'vlees'
      when 'potatoes' then 'aardappelen' when 'potato' then 'aardappelen' when 'aardappelen' then 'aardappelen'
      when 'vegetables' then 'groente' when 'vegetable' then 'groente' when 'groente' then 'groente' when 'groenten' then 'groente'
      when 'fruit' then 'fruit' when 'apples' then 'fruit' when 'apple' then 'fruit' when 'pears' then 'fruit'
      when 'strawberries' then 'aardbeien' when 'strawberry' then 'aardbeien' when 'aardbeien' then 'aardbeien'
      when 'honey' then 'honing' when 'honing' then 'honing'
      when 'flowers' then 'bloemen' when 'bloemen' then 'bloemen'
      when 'plants' then 'planten' when 'planten' then 'planten'
      when 'firewood' then 'brandhout' when 'brandhout' then 'brandhout'
    end a
    from unnest(regexp_split_to_array(concat_ws(';', t->>'vending', t->>'produce', t->>'product', t->>'products'), '\s*;\s*')) v
  ) x where a is not null;
$$;

-- Wekelijkse import per laag en land (zoals winkels_import_osm):
-- drie Overpass-servers, een antwoord ouder dan 3 dagen telt niet (een
-- reserveserver gaf eerder verouderde gegevens), veiligheidsrem 80%, nooit
-- weggooien (inactief), wijzigingen in osm_plekken_wijzigingen.
create or replace function public.osm_plekken_import(p_laag text, p_land text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  resp extensions.http_response;
  doc jsonb;
  q text; deel text;
  n_in int; n_actief int; n_nieuw int; n_weg int := 0; n_bij int := 0;
  rem boolean;
  server text; stand timestamptz;
  fout text := '';
begin
  if p_land not in ('nl', 'be') then return jsonb_build_object('ok', false, 'reden', 'land'); end if;
  deel := case p_laag
    when 'weekmarkt' then 'nwr["amenity"="marketplace"](area.a);'
    when 'boer' then 'nwr["shop"="farm"](area.a);nwr["amenity"="vending_machine"]["vending"~"(^|;)(eggs|milk|dairy|cheese|meat|sausage|potatoes|vegetables|fruit|apples|strawberries|honey|flowers|plants|firewood)(;|$)"](area.a);'
    when 'ruilkast' then 'nwr["amenity"~"^(public_bookcase|give_box)$"](area.a);'
  end;
  if deel is null then return jsonb_build_object('ok', false, 'reden', 'laag'); end if;
  q := format('[out:json][timeout:200];area["ISO3166-1"="%s"][admin_level=2]->.a;(%s);out center tags;', upper(p_land), deel);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '280');
  doc := null;
  foreach server in array array['https://overpass-api.de/api/interpreter',
                                'https://overpass.private.coffee/api/interpreter',
                                'https://maps.mail.ru/osm/tools/overpass/api/interpreter'] loop
    begin
      select * into resp from extensions.http((
        'POST', server,
        array[extensions.http_header('User-Agent', 'YardiGo-places-import/1.0 (+https://www.yardigo.nl)')],
        'application/x-www-form-urlencoded',
        'data=' || extensions.urlencode(q)
      )::extensions.http_request);
      if resp.status <> 200 then fout := fout || server || ' ' || resp.status || '; '; continue; end if;
      doc := resp.content::jsonb;
      if doc->>'remark' is not null and doc->>'remark' ~* 'timed out|out of memory|error' then
        fout := fout || server || ' remark; '; doc := null; continue;
      end if;
      stand := (doc->'osm3s'->>'timestamp_osm_base')::timestamptz;
      if stand is null or stand < now() - interval '3 days' then
        fout := fout || server || ' verouderd ' || coalesce(stand::text, '?') || '; '; doc := null; continue;
      end if;
      exit;
    exception when others then
      fout := fout || server || ' ' || left(sqlerrm, 60) || '; ';
      doc := null;
    end;
  end loop;
  if doc is null then return jsonb_build_object('ok', false, 'reden', 'overpass', 'fouten', fout); end if;

  create temp table if not exists _plek_in (
    laag text, soort text, osm_type text, osm_id bigint, naam text, operator text, straat text, huisnummer text,
    postcode text, plaats text, latitude float8, longitude float8, openingstijden text, website text,
    marktdagen smallint[], tijden jsonb, leesbaar boolean, aanbod text[], biologisch boolean
  ) on commit drop;
  truncate _plek_in;

  insert into _plek_in
  select p_laag, soort, osm_type, osm_id, naam, operator, straat, huisnummer, postcode, plaats, lat, lon, oh, website,
         md.dagen, md.tijden, case when p_laag = 'weekmarkt' then md.leesbaar end, aanbod, biologisch
  from (
    select r.*,
      case when p_laag = 'boer' then public.osm_aanbod(t) end as aanbod,
      case when t->>'organic' in ('yes', 'only') then true end as biologisch,
      case
        when p_laag = 'weekmarkt' then 'markt'
        when p_laag = 'boer' and t->>'shop' = 'farm' then 'winkel'
        when p_laag = 'boer' then 'automaat'
        when t->>'amenity' = 'public_bookcase' then 'minibieb'
        else 'weggeefkast' end as soort
    from (
      select x->>'type' as osm_type, (x->>'id')::bigint as osm_id, x->'tags' as t,
             left(btrim(coalesce(nullif(x->'tags'->>'name', ''), nullif(x->'tags'->>'brand', ''))), 200) as naam,
             left(nullif(btrim(x->'tags'->>'operator'), ''), 120) as operator,
             x->'tags'->>'addr:street' as straat, x->'tags'->>'addr:housenumber' as huisnummer,
             x->'tags'->>'addr:postcode' as postcode, x->'tags'->>'addr:city' as plaats,
             coalesce((x->>'lat')::float8, (x->'center'->>'lat')::float8) as lat,
             coalesce((x->>'lon')::float8, (x->'center'->>'lon')::float8) as lon,
             nullif(btrim(x->'tags'->>'opening_hours'), '') as oh,
             coalesce(x->'tags'->>'website', x->'tags'->>'contact:website') as website
      from jsonb_array_elements(doc->'elements') x
    ) r
    where r.lat is not null
      and (p_land <> 'nl' or r.lat between 50.6 and 53.8)   -- geen Caribisch Nederland
  ) s
  left join lateral public.osm_marktdagen(case when p_laag = 'weekmarkt' then s.oh end) md on true
  where case p_laag
    when 'weekmarkt' then oh ~ '\m(Mo|Tu|We|Th|Fr|Sa|Su)\M' and oh !~ '24/7'
                          and coalesce(naam, '') !~* 'rommel|vlooien|kerst|brocante|antiek|flea|puces'
    when 'boer' then soort = 'winkel' or cardinality(aanbod) > 0
    else true end;
  get diagnostics n_in = row_count;

  select count(*) into n_actief from osm_plekken where laag = p_laag and land = p_land and bron = 'osm' and actief;

  with ins as (
    insert into osm_plekken (laag, soort, osm_type, osm_id, naam, operator, straat, huisnummer, postcode, plaats, land,
                             latitude, longitude, openingstijden, website, marktdagen, tijden, leesbaar, aanbod, biologisch)
    select laag, soort, osm_type, osm_id, naam, operator, straat, huisnummer, postcode, plaats, p_land,
           latitude, longitude, openingstijden, website, marktdagen, tijden, leesbaar, aanbod, biologisch
    from _plek_in
    on conflict (osm_type, osm_id) do update set
      laag = excluded.laag, soort = excluded.soort, naam = excluded.naam, operator = excluded.operator,
      straat = excluded.straat, huisnummer = excluded.huisnummer, postcode = excluded.postcode, plaats = excluded.plaats,
      land = excluded.land, latitude = excluded.latitude, longitude = excluded.longitude,
      openingstijden = excluded.openingstijden, website = excluded.website, marktdagen = excluded.marktdagen,
      tijden = excluded.tijden, leesbaar = excluded.leesbaar, aanbod = excluded.aanbod, biologisch = excluded.biologisch,
      actief = true, laatst_gesynct = now()
    returning id, (xmax = 0) as is_nieuw, naam, plaats
  )
  insert into osm_plekken_wijzigingen (plek_id, laag, land, wat, gegevens)
  select id, p_laag, p_land, 'nieuw', jsonb_strip_nulls(jsonb_build_object('naam', naam, 'plaats', plaats))
  from ins where is_nieuw;
  get diagnostics n_nieuw = row_count;

  rem := n_actief > 0 and n_in < n_actief * 0.8;
  if not rem then
    with uit as (
      update osm_plekken p set actief = false
      where p.laag = p_laag and p.land = p_land and p.bron = 'osm' and p.actief and p.claimed_by_user_id is null
        and not exists (select 1 from _plek_in i where i.osm_type = p.osm_type and i.osm_id = p.osm_id)
      returning p.id, p.naam, p.plaats
    )
    insert into osm_plekken_wijzigingen (plek_id, laag, land, wat, gegevens)
    select id, p_laag, p_land, 'weg', jsonb_strip_nulls(jsonb_build_object('naam', naam, 'plaats', plaats)) from uit;
    get diagnostics n_weg = row_count;
  end if;

  -- Automaat binnen 100 m van een boerderijwinkel: geen eigen pin, hoort bij die winkel.
  if p_laag = 'boer' then
    with koppel as (
      select a.id, (
        select w.id from osm_plekken w
        where w.laag = 'boer' and w.soort = 'winkel' and w.actief and w.land = a.land
          and w.latitude between a.latitude - 0.001 and a.latitude + 0.001
          and w.longitude between a.longitude - 0.0016 and a.longitude + 0.0016
          and ((w.latitude - a.latitude) * 111320) ^ 2 + ((w.longitude - a.longitude) * 111320 * cos(radians(a.latitude))) ^ 2 < 10000
        order by ((w.latitude - a.latitude) * 111320) ^ 2 + ((w.longitude - a.longitude) * 111320 * cos(radians(a.latitude))) ^ 2
        limit 1) as winkel_id
      from osm_plekken a
      where a.laag = 'boer' and a.soort = 'automaat' and a.land = p_land
    )
    update osm_plekken a set bij_plek_id = k.winkel_id
    from koppel k where k.id = a.id and a.bij_plek_id is distinct from k.winkel_id;
    select count(*) into n_bij from osm_plekken where laag = 'boer' and land = p_land and actief and bij_plek_id is not null;
  end if;

  return jsonb_build_object('ok', true, 'laag', p_laag, 'land', p_land, 'uit_osm', n_in, 'nieuw', n_nieuw,
                            'weg', n_weg, 'rem', rem, 'bij_winkel', n_bij, 'stand', stand, 'server', server);
end;
$function$;
revoke all on function public.osm_plekken_import(text, text) from public, anon, authenticated;
revoke all on function public.osm_marktdagen(text) from public, anon, authenticated;
revoke all on function public.osm_aanbod(jsonb) from public, anon, authenticated;

-- Openbaar lezen (kaart, nachtelijke build): alleen actieve plekken.
create or replace function public.get_osm_plekken_publiek(p_laag text)
returns table(id bigint, laag text, soort text, naam text, operator text, straat text, huisnummer text, plaats text,
              land text, latitude double precision, longitude double precision, openingstijden text, website text,
              marktdagen smallint[], tijden jsonb, leesbaar boolean, aanbod text[], biologisch boolean, bij_plek_id bigint)
language sql
stable security definer
set search_path to 'public'
as $$
  select p.id, p.laag, p.soort, p.naam, p.operator, p.straat, p.huisnummer,
    coalesce(nullif(p.plaats, ''), p.plaats_afgeleid) as plaats,
    p.land, p.latitude, p.longitude, p.openingstijden, p.website,
    p.marktdagen, p.tijden, p.leesbaar, p.aanbod, p.biologisch, p.bij_plek_id
  from osm_plekken p
  where p.actief and p.laag = p_laag;
$$;
grant execute on function public.get_osm_plekken_publiek(text) to anon, authenticated;

-- Wekelijks, gespreid na de winkels-sync (zondag 02:10/02:40) en vóór de build (05:45).
-- Overpass is soms traag: standaard statement_timeout (2 min) is te kort, daarom 10 min per opdracht.
select cron.schedule('plekken-weekmarkt-nl', '10 3 * * 0', $$set statement_timeout = '600s'; select public.osm_plekken_import('weekmarkt', 'nl')$$);
select cron.schedule('plekken-weekmarkt-be', '25 3 * * 0', $$set statement_timeout = '600s'; select public.osm_plekken_import('weekmarkt', 'be')$$);
select cron.schedule('plekken-boer-nl', '45 3 * * 0', $$set statement_timeout = '600s'; select public.osm_plekken_import('boer', 'nl')$$);
select cron.schedule('plekken-boer-be', '5 4 * * 0', $$set statement_timeout = '600s'; select public.osm_plekken_import('boer', 'be')$$);
select cron.schedule('plekken-ruilkast-nl', '25 4 * * 0', $$set statement_timeout = '600s'; select public.osm_plekken_import('ruilkast', 'nl')$$);
select cron.schedule('plekken-ruilkast-be', '45 4 * * 0', $$set statement_timeout = '600s'; select public.osm_plekken_import('ruilkast', 'be')$$);
