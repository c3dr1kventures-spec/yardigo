-- Rem en logboek op de openbare datafuncties (18 dec 2026)
-- LET OP: rem_tel() is dezelfde dag vervangen door rem_ok(), zie scrape-pas.sql.
-- Dit bestand niet opnieuw draaien.
--
-- De kaart haalt haar data rechtstreeks bij Supabase op, buiten de
-- Vercel-firewall om. Dit telt die verzoeken per bezoeker per uur, geeft 429
-- boven een maximum en legt vast wie opvalt.
--
-- De grenzen staan NIET in dit bestand (de repo is openbaar) maar in
-- app_config 'rem_grenzen' (json). Ontbreekt die rij, dan telt de rem alleen.
--   {"map":n,"detail":n,"laag":n, "vreemd_detail":n, "paginas_dag":n}
--
-- Privacy: geen IP-adres, alleen een hash met een geheim zout
-- (app_config 'rem_zout'). Tellingen 14 dagen, meldingen 90 dagen bewaard.

-- Unlogged: scheelt schijfwerk op de kleine database; bij een crash is de
-- telling leeg en dat is geen probleem.
create unlogged table if not exists public.gebruik_teller (
  uur      timestamptz not null,
  bezoeker text not null,
  wat      text not null,
  calls    int  not null default 1,
  herkomst text not null,            -- eigen | build | vreemd
  bron     text,                     -- origin/referer zoals meegestuurd
  land     text,
  ua       text,
  primary key (uur, bezoeker, wat)
);
alter table public.gebruik_teller enable row level security;
revoke all on table public.gebruik_teller from anon, authenticated;

create table if not exists public.scrape_meldingen (
  id       bigint generated always as identity primary key,
  dag      date not null,
  bezoeker text not null,
  reden    text not null,            -- limiet | vreemd | paginas
  wat      text,
  calls    int,
  bron     text,
  land     text,
  ua       text,
  gemeld   boolean not null default false,
  created_at timestamptz not null default now(),
  unique (dag, bezoeker, reden)
);
alter table public.scrape_meldingen enable row level security;
revoke all on table public.scrape_meldingen from anon, authenticated;

insert into public.app_config (key, value)
values ('rem_zout', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- Telt één verzoek. Het soort volgt uit het aangeroepen pad, zodat
-- get_listings_for_user() ook klopt als de kaart- of detailfunctie hem aanroept.
create or replace function public.rem_tel()
returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  pad text := coalesce(current_setting('request.path', true), '');
  h json;
  v_ip text; v_ua text; v_bron text; v_herkomst text; v_wat text; v_sleutel text;
  v_calls int; v_max int;
begin
  -- SQL, cron en edge functions (service_role) tellen niet mee.
  if pad = '' or coalesce(auth.role(), '') = 'service_role' then return; end if;

  -- Een fout in het tellen mag de kaart nooit stukmaken.
  begin
    h := current_setting('request.headers', true)::json;
    v_ip := coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(trim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''));
    if v_ip is null then return; end if;
    v_ua := left(coalesce(h ->> 'user-agent', ''), 160);
    v_bron := left(coalesce(nullif(h ->> 'origin', ''), h ->> 'referer', ''), 120);
    v_sleutel := h ->> 'x-yardigo-build';
    v_herkomst := case
      when v_sleutel is not null and encode(sha256(convert_to(v_sleutel, 'UTF8')), 'hex') =
           (select value from app_config where key = 'seo_build_key_sha256') then 'build'
      when v_bron ~* '^https://([a-z0-9-]+\.)?yardigo\.(nl|be|app|de)(/|$)'
        or v_bron ~* '^https://yardigo-[a-z0-9-]+\.vercel\.app(/|$)'
        or v_bron ~* '^(https?|capacitor|ionic)://localhost(:[0-9]+)?(/|$)'
        or v_ua ~ '^YardiGo/' then 'eigen'
      else 'vreemd' end;
    if v_herkomst = 'build' then return; end if;

    v_wat := case
      when pad like '%get_listing_detail' then 'detail'
      when pad like '%get_listings_%' then 'map'
      else 'laag' end;

    insert into gebruik_teller as g (uur, bezoeker, wat, herkomst, bron, land, ua)
    values (date_trunc('hour', now()),
            left(encode(sha256(convert_to(v_ip || (select value from app_config where key = 'rem_zout'), 'UTF8')), 'hex'), 16),
            v_wat, v_herkomst, v_bron, left(h ->> 'cf-ipcountry', 2), v_ua)
    on conflict (uur, bezoeker, wat) do update
      set calls = g.calls + 1,
          herkomst = case when excluded.herkomst = 'vreemd' then 'vreemd' else g.herkomst end,
          bron = case when excluded.herkomst = 'vreemd' then excluded.bron else g.bron end,
          ua = case when excluded.herkomst = 'vreemd' then excluded.ua else g.ua end
    returning g.calls into v_calls;

    select (value::json ->> v_wat)::int into v_max from app_config where key = 'rem_grenzen';
  exception when others then
    return;
  end;

  -- De fout draait de telling terug, dus calls blijft op het maximum staan:
  -- calls = maximum betekent "tegen de grens gelopen".
  if v_max is not null and v_calls > v_max then
    raise sqlstate 'PGRST' using
      message = '{"code":"429","message":"Te veel verzoeken. Probeer het over een uur opnieuw."}',
      detail = '{"status":429,"headers":{"Retry-After":"3600"}}';
  end if;
end $$;
revoke all on function public.rem_tel() from public, anon, authenticated;

-- In de datafuncties: rem_tel() als eerste stap. get_listings_for_user() dekt
-- ook get_listings_map() en get_listing_detail(). Aangepast op de live versie,
-- zodat dit bestand de functies zelf niet hoeft te herhalen.
do $do$
declare d text; f text;
begin
  d := pg_get_functiondef('public.get_listings_for_user()'::regprocedure);
  if d not like '%rem_tel()%' then
    if position(E'\nbegin\n' in d) = 0 then raise exception 'get_listings_for_user: begin niet gevonden'; end if;
    d := overlay(d placing E'\nbegin\n  perform public.rem_tel();\n' from position(E'\nbegin\n' in d) for length(E'\nbegin\n'));
    execute d;
  end if;

  foreach f in array array['get_winkels_publiek()', 'get_osm_plekken_publiek(text)', 'get_oliebollen_publiek()'] loop
    d := pg_get_functiondef(('public.' || f)::regprocedure);
    if d not like '%rem_tel()%' then
      if position(E'AS $function$\n' in d) = 0 or position(' STABLE ' in d) = 0 then raise exception '%: onverwachte vorm', f; end if;
      d := replace(d, ' STABLE ', ' VOLATILE ');   -- tellen schrijft, dus niet meer alleen-lezen
      d := replace(d, E'AS $function$\n', E'AS $function$\n  select public.rem_tel();\n');
      execute d;
    end if;
  end loop;
end $do$;

-- Elk uur: opvallende bezoekers vastleggen, hooguit één keer per dag per reden.
-- Alleen als er iets nieuws is, gaat er een bericht naar Telegram.
create or replace function public.scrape_controle()
returns int
language plpgsql volatile security definer set search_path = public
as $$
declare g json; n int;
begin
  select value::json into g from app_config where key = 'rem_grenzen';
  if g is null then return 0; end if;

  insert into scrape_meldingen (dag, bezoeker, reden, wat, calls, bron, land, ua)
  select distinct on (bezoeker) current_date, bezoeker, 'limiet', wat, calls, bron, land, ua
  from gebruik_teller
  where uur > now() - interval '3 hours' and calls >= (g ->> wat)::int
  order by bezoeker, calls desc
  on conflict (dag, bezoeker, reden) do nothing;

  -- Rechtstreeks bij de database, niet via onze site of app.
  insert into scrape_meldingen (dag, bezoeker, reden, wat, calls, bron, land, ua)
  select current_date, bezoeker, 'vreemd', string_agg(distinct wat, ', '), sum(calls), max(bron), max(land), max(ua)
  from gebruik_teller
  where uur > now() - interval '3 hours' and herkomst = 'vreemd'
  group by bezoeker
  having bool_or(wat <> 'detail') or sum(calls) >= (g ->> 'vreemd_detail')::int
  on conflict (dag, bezoeker, reden) do nothing;

  insert into scrape_meldingen (dag, bezoeker, reden, wat, calls, ua)
  select current_date, left(ip_hash, 16), 'paginas', count(distinct path) || ' verschillende pagina''s', count(*), left(max(user_agent), 160)
  from page_views
  where created_at > now() - interval '24 hours' and ip_hash is not null
  group by ip_hash having count(*) >= (g ->> 'paginas_dag')::int
  on conflict (dag, bezoeker, reden) do nothing;

  select count(*) into n from scrape_meldingen where not gemeld;
  if n > 0 then
    perform net.http_post(
      url := 'https://fwehqudhwzcnkcuypuqw.supabase.co/functions/v1/scrape-melding',
      headers := jsonb_build_object('Content-Type', 'application/json',
                                    'x-cron-secret', (select value from app_config where key = 'cron_secret')),
      body := '{}'::jsonb, timeout_milliseconds := 30000);
  end if;
  return n;
end $$;
revoke all on function public.scrape_controle() from public, anon, authenticated;

-- Cijfers voor het weekrapport (maandag).
create or replace function public.scrape_weekcijfers()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'bezoekers', (select count(distinct bezoeker) from gebruik_teller where uur > now() - interval '7 days'),
    'verzoeken', (select coalesce(sum(calls), 0) from gebruik_teller where uur > now() - interval '7 days'),
    'sinds', (select min(uur) from gebruik_teller),
    'drukste', (select coalesce(jsonb_agg(t), '[]') from (
       select bezoeker, sum(calls) as calls, max(land) as land, max(ua) as ua, bool_or(herkomst = 'vreemd') as vreemd
       from gebruik_teller where uur > now() - interval '7 days' group by bezoeker order by sum(calls) desc limit 3) t),
    'meldingen', (select coalesce(jsonb_agg(m order by m.created_at), '[]') from (
       select dag, bezoeker, reden, wat, calls, land, ua, created_at from scrape_meldingen
       where created_at > now() - interval '7 days' order by created_at desc limit 20) m));
$$;
revoke all on function public.scrape_weekcijfers() from public, anon, authenticated;
grant execute on function public.scrape_weekcijfers() to service_role;

-- Cron (UTC). Het weekrapport neemt de lokvogel-check mee, die draaide maandelijks.
select cron.schedule('scrape-controle', '25 * * * *', 'select public.scrape_controle()');
select cron.schedule('scrape-opruimen', '35 4 * * *',
  $$delete from public.gebruik_teller where uur < now() - interval '14 days'; delete from public.scrape_meldingen where created_at < now() - interval '90 days'$$);
select cron.schedule('scrape-weekrapport', '15 7 * * 1', $$
  select net.http_post(url := 'https://fwehqudhwzcnkcuypuqw.supabase.co/functions/v1/scrape-melding',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select value from public.app_config where key = 'cron_secret')),
    body := '{"week": true}'::jsonb, timeout_milliseconds := 60000);
$$);
