-- Bezoekersteller opruimen (18 dec 2026), hoort bij privacyverklaring 2.7.
-- WIST GEGEVENS, niet terug te draaien. Bewaart eerst totalen per dag en per pagina
-- en breekt alles af als die niet kloppen met de regels die weggaan.
-- Draaien: supabase db query --linked -f teller-opruimen.sql
begin;

create table if not exists public.page_views_dag (
  dag date primary key, weergaven int not null, bezoekers int not null);
create table if not exists public.page_views_pad_dag (
  dag date not null, pad text not null, weergaven int not null, primary key (pad, dag));
alter table public.page_views_dag enable row level security;
alter table public.page_views_pad_dag enable row level security;
revoke all on public.page_views_dag, public.page_views_pad_dag from anon, authenticated;

-- Elke nacht: hele dagen ouder dan 180 dagen optellen en de regels wissen;
-- de code van het IP-adres na 2 dagen leegmaken (scrape_controle kijkt 24 uur terug).
create or replace function public.cleanup_old_page_views()
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  c_tz constant text := 'Europe/Amsterdam';
  v_grens timestamptz := (((now() at time zone c_tz)::date - 180)::timestamp) at time zone c_tz;
  v_som bigint; n integer;
begin
  with d as (
    insert into page_views_dag as t (dag, weergaven, bezoekers)
    select (created_at at time zone c_tz)::date, count(*), count(distinct session_id)
    from page_views where created_at < v_grens group by 1
    on conflict (dag) do update set weergaven = t.weergaven + excluded.weergaven, bezoekers = t.bezoekers + excluded.bezoekers
    returning dag)
  select count(*) into v_som from d;

  insert into page_views_pad_dag as t (dag, pad, weergaven)
  select (created_at at time zone c_tz)::date, path, count(*)
  from page_views where created_at < v_grens group by 1, 2
  on conflict (pad, dag) do update set weergaven = t.weergaven + excluded.weergaven;

  delete from page_views where created_at < v_grens;
  get diagnostics n = row_count;
  update page_views set ip_hash = null where ip_hash is not null and created_at < now() - interval '2 days';
  return n;
end $$;
revoke all on function public.cleanup_old_page_views() from public, anon, authenticated;

-- De grafiek in /admin leest ook de bewaarde dagen.
create or replace function public.analytics_daily(p_days integer default 30)
returns table(day date, views bigint, unique_sessions bigint, logged_in_users bigint, is_schatting boolean)
language plpgsql security definer set search_path = public
as $$
declare
  v_admin boolean;
  v_tz constant text := 'Europe/Amsterdam';
  v_today date;
begin
  select coalesce(is_admin,false) into v_admin from public.profiles where id=auth.uid();
  if not coalesce(v_admin,false) then raise exception 'Not authorized'; end if;
  p_days  := greatest(1, least(coalesce(p_days,30),365));
  v_today := (now() at time zone v_tz)::date;
  return query
  with
  days as (select (v_today - gs)::date as d from generate_series(0, p_days-1) as gs),
  pv_local as (
    select (created_at at time zone v_tz)::date as local_day, id, session_id, user_id
    from public.page_views
    where created_at >= ((v_today-(p_days-1))::timestamp at time zone v_tz)
      and created_at <  ((v_today+1)::timestamp at time zone v_tz)
  ),
  echt as (
    select d.d, (count(pv.id) + coalesce(max(o.weergaven),0))::bigint v,
           (count(distinct pv.session_id) + coalesce(max(o.bezoekers),0))::bigint s, count(distinct pv.user_id)::bigint u
    from days d left join pv_local pv on pv.local_day = d.d
                left join public.page_views_dag o on o.dag = d.d group by d.d
  )
  select e.d, greatest(e.v, coalesce(x.weergaven,0))::bigint, greatest(e.s, coalesce(x.bezoekers,0))::bigint, e.u,
         coalesce(x.bezoekers > e.s, false)
  from echt e left join public.analytics_schatting x on x.dag = e.d
  order by e.d asc;
end $$;

create or replace function public.org_weergaven(p_listing uuid)
returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce((select aantal from listing_weergaven where listing_id = p_listing), 0)
       + (select count(*)::int from page_views where path = '/v/' || p_listing::text)
       + coalesce((select sum(weergaven)::int from page_views_pad_dag where pad = '/v/' || p_listing::text), 0)
$$;

-- Eenmalig: oude regels zuinig maken.
update public.page_views set user_id = null where user_id is not null;
update public.page_views set referrer = substring(referrer from '^https?://[^/?#@]+') where referrer ~ '^https?://[^/?#@]+[/?#]';
update public.page_views set path = coalesce(nullif(regexp_replace(path, '[?#].*$', ''), ''), '/') where path ~ '[?#]';

do $$
declare voor bigint; weg int; na bigint; s1 bigint; s2 bigint; b0 bigint; b1 bigint; c1 bigint; c2 bigint;
begin
  select count(*) into voor from page_views;
  select coalesce(sum(weergaven),0) into c1 from page_views_dag;
  select coalesce(sum(weergaven),0) into c2 from page_views_pad_dag;
  select coalesce(sum(b),0) into b0 from (select count(distinct session_id) b from page_views
    where created_at < (((now() at time zone 'Europe/Amsterdam')::date - 180)::timestamp) at time zone 'Europe/Amsterdam'
    group by (created_at at time zone 'Europe/Amsterdam')::date) x;
  select coalesce(sum(bezoekers),0) into b1 from page_views_dag;
  weg := cleanup_old_page_views();
  select count(*) into na from page_views;
  select sum(weergaven) - c1, sum(bezoekers) - b1 into s1, b1 from page_views_dag;
  select sum(weergaven) - c2 into s2 from page_views_pad_dag;
  if voor - na <> weg or coalesce(s1,0) <> weg or coalesce(s2,0) <> weg or coalesce(b1,0) <> b0 then
    raise exception 'totalen kloppen niet: voor % na % weg % dag % pad % bezoekers % / %', voor, na, weg, s1, s2, b0, b1;
  end if;
end $$;

select cron.schedule('page-views-opruimen', '50 4 * * *', 'select public.cleanup_old_page_views()');
commit;
