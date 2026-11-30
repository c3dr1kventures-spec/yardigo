-- YardiGo – kringlooplaag lichter (30 nov 2026, PLAN-winterlagen stap 1)
--
-- Probleem: get_winkels_publiek() zocht bij elke aanroep voor ~630 winkels
-- zonder plaatsnaam de dichtstbijzijnde plaats op (rechthoek over lat/lng,
-- zonder KNN-index): ~96.600 buffers per aanroep, en de kaart roept hem twee
-- keer aan (stukken van 1000). Ter vergelijking: get_listings_map ~1.300.
--
-- Oplossing: de afgeleide plaats één keer opslaan in winkels.plaats_afgeleid.
-- Een trigger vult hem bij insert/update (de wekelijkse sync), alleen als de
-- plaats of de coördinaten veranderen. De RPC leest hem dan gewoon uit.
-- Zelfde uitkomst als voorheen: KNN-kandidaten (100) en daarna dezelfde
-- gecorrigeerde afstand en rechthoek; op 30 nov 2026 voor alle 630 winkels
-- identiek getest.

-- 1. Hulpfunctie: dichtstbijzijnde bewoonde plaats (binnen ~8 km).
create or replace function public.dichtstbijzijnde_plaats(p_lat double precision, p_lng double precision)
returns text
language sql
stable
set search_path to 'public'
as $$
  select q.naam from (
    select pl.naam, pl.lat, pl.lng from plaatsen pl
    where pl.soort <> 'PPLX' and pl.inwoners > 0
      -- Toegevoegd 30 nov (migratie dichtstbijzijnde_plaats_geen_arrondissement):
      -- geen Belgische arrondissementen, provincies of Bruxelles-Capitale als plaats.
      and pl.soort <> 'ADM3'
      and not (pl.cc = 'be' and pl.soort = 'ADM2')
    order by point(pl.lng, pl.lat) <-> point(p_lng, p_lat)
    limit 100
  ) q
  where q.lat between p_lat - 0.08 and p_lat + 0.08
    and q.lng between p_lng - 0.12 and p_lng + 0.12
  order by (q.lat - p_lat) ^ 2 + ((q.lng - p_lng) * 0.62) ^ 2
  limit 1;
$$;
revoke execute on function public.dichtstbijzijnde_plaats(double precision, double precision) from public, anon, authenticated;

-- 2. Kolom + trigger.
alter table public.winkels add column if not exists plaats_afgeleid text;

create or replace function public.winkels_plaats_afleiden()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if nullif(new.plaats, '') is not null or new.latitude is null or new.longitude is null then
    new.plaats_afgeleid := null;
  elsif tg_op = 'INSERT'
     or new.plaats_afgeleid is null
     or old.latitude is distinct from new.latitude
     or old.longitude is distinct from new.longitude
     or nullif(old.plaats, '') is not null then
    new.plaats_afgeleid := public.dichtstbijzijnde_plaats(new.latitude, new.longitude);
  end if;
  return new;
end;
$$;
revoke execute on function public.winkels_plaats_afleiden() from public, anon, authenticated;

drop trigger if exists winkels_plaats_afleiden on public.winkels;
create trigger winkels_plaats_afleiden
  before insert or update of plaats, latitude, longitude, plaats_afgeleid on public.winkels
  for each row execute function public.winkels_plaats_afleiden();

-- 3. Eenmalig vullen (de trigger vult; zet alleen de kolom aan).
update public.winkels set plaats_afgeleid = null
where nullif(plaats, '') is null and latitude is not null and longitude is not null;

-- 4. RPC zonder lateral: zelfde kolommen en uitkomst.
create or replace function public.get_winkels_publiek()
returns table(id bigint, naam text, soort text, straat text, huisnummer text, postcode text, plaats text,
              land text, latitude double precision, longitude double precision, openingstijden text, website text)
language sql
stable security definer
set search_path to 'public'
as $$
  select w.id, w.naam, w.soort, w.straat, w.huisnummer, w.postcode,
    coalesce(nullif(w.plaats, ''), w.plaats_afgeleid) as plaats,
    w.land, w.latitude, w.longitude, w.openingstijden, w.website
  from winkels w
  where w.actief and w.latitude is not null and w.longitude is not null;
$$;
