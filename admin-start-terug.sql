-- Terugdraaien van admin-start.sql. Zet eerst de oude admin.html terug:
-- de nieuwe startpagina heeft admin_start() nodig.
drop function if exists public.admin_start();
drop function if exists public.admin_melding_af(text, bigint);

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

  create temp table if not exists _yg_dag (d date, v bigint, s bigint, extra_s bigint) on commit drop;
  truncate _yg_dag;
  insert into _yg_dag
  select g.d,
         greatest(count(pv.id), coalesce(max(x.weergaven),0)),
         greatest(count(distinct pv.session_id), coalesce(max(x.bezoekers),0)),
         greatest(0, coalesce(max(x.bezoekers),0) - count(distinct pv.session_id))
  from (select (v_today - gs)::date d from generate_series(0, 29) gs) g
  left join public.page_views pv on (pv.created_at at time zone v_tz)::date = g.d
  left join public.analytics_schatting x on x.dag = g.d
  group by g.d;

  select coalesce(sum(v) filter (where d = v_today),0),   coalesce(sum(v) filter (where d = v_today-1),0),
         coalesce(sum(v) filter (where d >= v_today-6),0), coalesce(sum(v),0)
    into views_today, views_yesterday, views_7d, views_30d from _yg_dag;
  select count(distinct session_id) + (select coalesce(sum(extra_s),0) from _yg_dag where d >= v_today-6) into unique_sessions_7d
    from public.page_views where (created_at at time zone v_tz)::date >= v_today-6;
  select count(distinct session_id) + (select coalesce(sum(extra_s),0) from _yg_dag) into unique_sessions_30d
    from public.page_views where (created_at at time zone v_tz)::date >= v_today-29;
  select count(*) into new_users_7d  from auth.users where (created_at at time zone v_tz)::date >= v_today-6;
  select count(*) into new_users_30d from auth.users where (created_at at time zone v_tz)::date >= v_today-29;
  select coalesce(sum(v),0) into v_prev7 from _yg_dag where d between v_today-13 and v_today-7;
  if v_prev7 > 0 then growth_wow_pct := round(((views_7d-v_prev7)::numeric/v_prev7::numeric)*100.0,1);
  else growth_wow_pct := null; end if;
  return next;
end;$function$;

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
   where (created_at at time zone v_tz)::date = v_gisteren;
  select count(*) / 7.0 into v_gem from public.page_views
   where (created_at at time zone v_tz)::date between v_gisteren - 7 and v_gisteren - 1;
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
