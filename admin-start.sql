-- ═══════════════════════════════════════════════════════════════════════
-- Lichte startpagina voor /admin (31 dec 2026).
--
-- Het beheerscherm haalde bij het openen alles tegelijk op (alle verkopen,
-- alle gebruikers, alle bezoekcijfers). Op 29 dec duurde dat 10 tot 15 s en
-- haperde ook de kaart. admin_start() geeft in één keer alleen wat de
-- startpagina laat zien. De rest laadt pas als je een onderdeel opent.
--
--   admin_start()               cijfers, 14 dagen bezoek, open meldingen
--   admin_melding_af(soort,id)  melding over een verkoop of standhouder afvinken
--   analytics_summary() en analytics_gezondheid(): zelfde uitkomst, maar ze
--     lezen nu alleen de dagen die ze nodig hebben (bereik op created_at,
--     index idx_pv_created_at) in plaats van de hele tabel page_views.
--
-- Wijzigt geen tabellen en geen gegevens. Terugdraaien: admin-start-terug.sql
-- Tests: node --test tests/analytics/start.test.mjs
-- ═══════════════════════════════════════════════════════════════════════

create or replace function public.admin_start()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_tz constant text := 'Europe/Amsterdam';
  v_dag date := (now() at time zone v_tz)::date;
  v_van timestamptz := v_dag::timestamp at time zone v_tz;             -- vandaag 00:00
  v_gist timestamptz := (v_dag - 1)::timestamp at time zone v_tz;      -- gisteren 00:00
  v_week timestamptz := (v_dag - 6)::timestamp at time zone v_tz;      -- vandaag en 6 dagen ervoor
  v_uit jsonb;
begin
  if not (coalesce(is_yg_admin(auth.uid()), false)
          or exists (select 1 from profiles where id = auth.uid() and is_admin)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Verkopen: een buurtverkoop met veel adressen telt als één, net als op het dashboard.
  select jsonb_build_object(
    'komend', (select count(distinct coalesce(neighborhood_group_id, id::text)) from listings
                where status = 'active' and date_start >= v_dag),
    'verkopen', (select jsonb_build_object(
                   'vandaag', count(distinct coalesce(neighborhood_group_id, id::text)) filter (where created_at >= v_van),
                   'week', count(distinct coalesce(neighborhood_group_id, id::text)),
                   'week_zelf', count(distinct coalesce(neighborhood_group_id, id::text)) filter (where placed_by is distinct from 'yardigo'))
                 from listings where created_at >= v_week),
    'laatste_verkopen', (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]') from (
                   select id, title as titel, city as plaats, date_start as datum, created_at,
                          placed_by is distinct from 'yardigo' as zelf
                   from listings where status = 'active' order by created_at desc limit 5) q),
    'accounts', (select jsonb_build_object(
                   'vandaag', count(*) filter (where created_at >= v_van),
                   'week', count(*) filter (where created_at >= v_week),
                   'totaal', count(*)) from auth.users),
    'laatste_accounts', (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]') from (
                   select u.id, coalesce(nullif(p.display_name, ''), nullif(p.username, '')) as naam, p.city as plaats, u.created_at
                   from auth.users u left join profiles p on p.id = u.id
                   order by u.created_at desc limit 5) q),
    'actief_nu', (select count(distinct session_id) from page_views where created_at >= now() - interval '30 minutes'),
    'gisteren_nu', (select count(*) from page_views where created_at >= v_gist and created_at < now() - interval '1 day'),
    'dagen', (with pv as materialized (
                select (created_at at time zone v_tz)::date as d, session_id from page_views
                where created_at >= (v_dag - 13)::timestamp at time zone v_tz),
              per as (select d, count(*) w, count(distinct session_id) b from pv group by d)
              select jsonb_agg(jsonb_build_object('d', g.d, 'w', coalesce(per.w, 0), 'b', coalesce(per.b, 0)) order by g.d)
              from (select v_dag - x as d from generate_series(0, 13) x) g left join per on per.d = g.d)
  ) into v_uit;

  -- Alles waar een mens op wacht, nieuwste eerst. Wat automatisch binnenkomt
  -- (gevonden verkopen, webvoorstellen) staat apart onder 'werk'.
  return v_uit || jsonb_build_object(
    'meldingen', (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]') from (
      select * from (
        select 'verkoop' as soort, r.id::text as id, 'bezoeker' as wie, l.title as titel, l.city as plaats,
               concat_ws(': ', r.reason, r.note) as tekst, '/v/' || r.listing_id as link, r.created_at
          from listing_reports r left join listings l on l.id = r.listing_id where r.status = 'open'
        union all
        select 'standhouder_fout', m.id::text, 'bezoeker', s.naam, l.city,
               concat_ws(' · ', m.reden, l.title), '/standhouder/' || s.slug, m.created_at
          from standhouder_meldingen m
          left join standhouder_deelnames d on d.id = m.deelname_id
          left join standhouders s on s.id = d.standhouder_id
          left join listings l on l.id = d.listing_id where m.status = 'open'
        union all
        select 'plek_fout', c.id::text, 'bezoeker', null, null,
               coalesce(c.wat, 'geen toelichting'), '/plek?l=' || c.laag || '&id=' || c.plek_id, c.created_at
          from plek_checks c where not c.klopt and not c.afgehandeld
        union all
        select 'claim', c.id::text, 'organisator', c.organizer_name, l.city, l.title, '/v/' || c.listing_id, c.created_at
          from listing_claims c left join listings l on l.id = c.listing_id where c.status = 'pending'
        union all
        select 'standhouder', s.id::text, 'standhouder', s.naam, s.plaats, s.omschrijving, null, coalesce(s.gemeld_at, s.created_at)
          from standhouders s where s.status = 'wacht'
        union all
        select 'plek', m.id::text, 'bezoeker', coalesce(nullif(m.naam, ''), '(geen naam)'), m.plaats, m.soort, null, m.created_at
          from plek_meldingen m where m.status = 'controleren' and coalesce(m.opmerking, '') not like '%Gevonden door de bot%'
        union all
        select 'bijdrage', b.id::text, 'bezoeker', null, null, b.soort, '/plek?l=' || b.laag || '&id=' || b.plek_id, b.created_at
          from plek_bijdragen b where b.status = 'controleren'
        union all
        select 'oliebollen', o.id::text, 'standhouder', o.naam, o.plaats, null, null, o.created_at
          from oliebollen_kramen o where o.status = 'controleren' and o.bron = 'aanmelding'
      ) alles order by created_at desc limit 50) q),
    'werk', jsonb_build_object(
      'gevonden', (select count(*) from pending_events where status = 'nieuw' and date_start >= v_dag),
      'moderatie', (select count(*) from listings where status = 'pending'),
      'plekken', (select count(*) from plek_meldingen where status = 'controleren' and opmerking like '%Gevonden door de bot%'),
      'oliebollen', (select count(*) from oliebollen_kramen where status = 'controleren' or voorstel is not null),
      'fouten', (select count(*) from error_logs where created_at >= now() - interval '7 days')),
    'gemaakt', now());
end $function$;
revoke all on function public.admin_start() from public, anon;
grant execute on function public.admin_start() to authenticated;

-- Afvinken. Meldingen over een plek gaan via het bestaande admin_plek_check_af.
create or replace function public.admin_melding_af(p_soort text, p_id bigint)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not (coalesce(is_yg_admin(auth.uid()), false)
          or exists (select 1 from profiles where id = auth.uid() and is_admin)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_soort = 'verkoop' then
    update listing_reports set status = 'opgelost' where id = p_id and status = 'open';
  elsif p_soort = 'standhouder_fout' then
    update standhouder_meldingen set status = 'opgelost' where id = p_id and status = 'open';
  else
    raise exception 'onbekende soort';
  end if;
  return found;
end $function$;
revoke all on function public.admin_melding_af(text, bigint) from public, anon;
grant execute on function public.admin_melding_af(text, bigint) to authenticated;

-- ── Zelfde uitkomst als voorheen, maar zonder de hele tabel te lezen ──
create or replace function public.analytics_summary()
returns table (views_today bigint, views_yesterday bigint, views_7d bigint, views_30d bigint,
               unique_sessions_7d bigint, unique_sessions_30d bigint, new_users_7d bigint, new_users_30d bigint, growth_wow_pct numeric)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin boolean; v_prev7 bigint;
  v_tz constant text := 'Europe/Amsterdam';
  v_today date;
begin
  select coalesce(is_admin,false) into v_admin from public.profiles where id=auth.uid();
  if not coalesce(v_admin,false) then raise exception 'Not authorized'; end if;
  v_today := (now() at time zone v_tz)::date;

  with pv as materialized (
    select (created_at at time zone v_tz)::date as d, session_id from public.page_views
    where created_at >= (v_today - 29)::timestamp at time zone v_tz
  ),
  per as (select d, count(*) v, count(distinct session_id) s from pv group by d),
  dag as (
    select g.d, greatest(coalesce(per.v,0), coalesce(x.weergaven,0)) v,
           greatest(0, coalesce(x.bezoekers,0) - coalesce(per.s,0)) extra_s
    from (select v_today - gs as d from generate_series(0, 29) gs) g
    left join per on per.d = g.d
    left join public.analytics_schatting x on x.dag = g.d
  )
  select coalesce(sum(v) filter (where d = v_today),0),     coalesce(sum(v) filter (where d = v_today-1),0),
         coalesce(sum(v) filter (where d >= v_today-6),0),  coalesce(sum(v),0),
         (select count(distinct session_id) from pv where d >= v_today-6) + coalesce(sum(extra_s) filter (where d >= v_today-6),0),
         (select count(distinct session_id) from pv) + coalesce(sum(extra_s),0),
         coalesce(sum(v) filter (where d between v_today-13 and v_today-7),0)
    into views_today, views_yesterday, views_7d, views_30d, unique_sessions_7d, unique_sessions_30d, v_prev7
    from dag;

  select count(*) filter (where created_at >= (v_today-6)::timestamp at time zone v_tz),
         count(*) filter (where created_at >= (v_today-29)::timestamp at time zone v_tz)
    into new_users_7d, new_users_30d from auth.users;
  if v_prev7 > 0 then growth_wow_pct := round(((views_7d-v_prev7)::numeric/v_prev7::numeric)*100.0,1);
  else growth_wow_pct := null; end if;
  return next;
end $function$;

create or replace function public.analytics_gezondheid()
returns table (soort text, melding text)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_tz constant text := 'Europe/Amsterdam';
  v_gisteren date := (now() at time zone v_tz)::date - 1;
  v_gist bigint;
  v_gem numeric;
  r record;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_yg_admin(auth.uid()) then
    raise exception 'Niet geautoriseerd';
  end if;

  select count(*) into v_gist from public.page_views
   where created_at >= v_gisteren::timestamp at time zone v_tz
     and created_at < (v_gisteren + 1)::timestamp at time zone v_tz;
  select count(*) / 7.0 into v_gem from public.page_views
   where created_at >= (v_gisteren - 7)::timestamp at time zone v_tz
     and created_at < v_gisteren::timestamp at time zone v_tz;
  if v_gem >= 10 and v_gist < v_gem * 0.5 then
    soort := 'daling';
    melding := format('Gisteren %s bezoeken, de week ervoor gemiddeld %s per dag (%s%%). Telt alles nog mee?',
                      v_gist, round(v_gem), round(100 * (v_gist - v_gem) / v_gem));
    return next;
  end if;

  for r in
    with pv as (
      select created_at,
             case when path like '/v/%' then 'verkooppagina''s'
                  when path like '/app%' or path in ('/aanmelden', '/verkoop') then 'app'
                  else 'website' end as bron
      from public.page_views
      where created_at > now() - interval '8 days'
    )
    select bron,
           count(*) filter (where created_at > now() - interval '24 hours') as laatste24,
           count(*) filter (where created_at <= now() - interval '24 hours') / 7.0 as gem,
           max(created_at) as laatst
    from pv group by bron
  loop
    if r.laatste24 = 0 and r.gem >= 3 then
      soort := 'bron_stil';
      melding := format('%s: al 24 uur geen enkel bezoek geteld (laatste: %s; normaal ~%s per dag). Mogelijk is de meting op die pagina''s weggevallen.',
                        initcap(r.bron), to_char(r.laatst at time zone v_tz, 'DD-MM HH24:MI'), round(r.gem));
      return next;
    end if;
  end loop;
end;
$function$;
