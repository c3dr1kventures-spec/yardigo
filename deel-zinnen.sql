-- YardiGo: getallen voor de Facebook-reactie van de Telegram-bot (9 dec 2026).
-- De AI kiest de soort zin, deze functie levert de feiten: hoeveel andere
-- actieve verkopen er binnen p_km liggen in hetzelfde weekend (vr t/m zo) of,
-- doordeweeks, op dezelfde dag; plus hoeveel op precies dezelfde dag (voor de
-- routezin). Dezelfde titel telt niet mee (meerdaagse markt = meerdere rijen).
-- Alleen voor de bot (service_role).

create or replace function public.deel_buren(p_listing_id uuid, p_km numeric default 15)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with l as (
    select id, title, city, latitude as lat, longitude as lng, date_start as d,
      case when extract(isodow from date_start) between 5 and 7
        then date_start - (extract(isodow from date_start)::int - 5) else date_start end as van,
      case when extract(isodow from date_start) between 5 and 7
        then date_start + (7 - extract(isodow from date_start)::int) else date_start end as tot
    from listings where id = p_listing_id and latitude is not null and longitude is not null
  ), b as (
    select x.id, x.date_start, x.date_end, lower(x.title) as t
    from listings x, l
    where x.id <> l.id and x.status = 'active'
      and lower(x.title) <> lower(l.title)
      and x.latitude between l.lat - p_km / 111.0 and l.lat + p_km / 111.0
      and x.longitude between l.lng - p_km / (111.0 * cos(radians(l.lat))) and l.lng + p_km / (111.0 * cos(radians(l.lat)))
      and 2 * 6371 * asin(sqrt(power(sin(radians(x.latitude - l.lat) / 2), 2)
          + cos(radians(l.lat)) * cos(radians(x.latitude)) * power(sin(radians(x.longitude - l.lng) / 2), 2))) <= p_km
      and x.date_start <= l.tot and coalesce(x.date_end, x.date_start) >= l.van
  )
  select jsonb_build_object(
    'plaats', l.city,
    'datum', l.d,
    'weekend', l.van <> l.tot,
    'km', p_km,
    'aantal', (select count(distinct t) from b),
    'zelfde_dag', (select count(distinct t) from b where b.date_start <= l.d and coalesce(b.date_end, b.date_start) >= l.d)
  ) from l;
$$;

revoke all on function public.deel_buren(uuid, numeric) from public, anon, authenticated;
grant execute on function public.deel_buren(uuid, numeric) to service_role;
