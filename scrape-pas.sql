-- Toegangspas voor de kaartdata (18 dec 2026). Vervolg op scrape-rem.sql:
-- rem_ok() vervangt rem_tel(). Draai scrape-rem.sql hierna niet opnieuw.
--
-- Onze website haalt een pas op bij /api/pas. Dat adres zit achter de
-- Vercel-firewall (botcontrole), de database niet. De pas is 15 minuten geldig
-- en ondertekend met een sleutel die alleen in Vercel (YG_PAS_KEY) en hier in
-- app_config 'pas_sleutel' staat. Zonder geldige pas geen lijsten (403).
--
-- De apps in de winkels kennen de pas nog niet en worden herkend aan hun eigen
-- adres (localhost). Dat is na te maken; dicht gaat het pas met een app-release.
--
-- Schakelaar: app_config 'pas_aan' = 'ja' weigert, iets anders telt alleen.

create or replace function public.pas_geldig(p text)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare d text[] := string_to_array(coalesce(p, ''), '.'); k text; tot bigint;
begin
  if cardinality(d) <> 3 or d[1] !~ '^[0-9]{10}$' or d[2] !~ '^[0-9a-f]{16}$' or d[3] !~ '^[0-9a-f]{64}$' then return false; end if;
  tot := d[1]::bigint;
  if tot < extract(epoch from now()) or tot > extract(epoch from now()) + 1200 then return false; end if;
  select value into k from app_config where key = 'pas_sleutel';
  return k is not null and encode(extensions.hmac(d[1] || '.' || d[2], k, 'sha256'), 'hex') = d[3];
end $$;
revoke all on function public.pas_geldig(text) from public, anon, authenticated;

-- true = doorgaan, false = geweigerd (antwoord 403, zonder rijen). Weigeren
-- gebeurt zonder exception, zodat de telling bewaard blijft.
-- herkomst: eigen (pas of app) | geenpas (onze site zonder pas) | vreemd
create or replace function public.rem_ok()
returns boolean
language plpgsql volatile security definer set search_path = public
as $$
declare
  pad text := coalesce(current_setting('request.path', true), '');
  h json;
  v_ip text; v_ua text; v_bron text; v_herkomst text; v_wat text; v_sleutel text;
  v_calls int; v_max int; v_ok boolean := true;
begin
  -- SQL, cron en edge functions (service_role) tellen niet mee.
  if pad = '' or coalesce(auth.role(), '') = 'service_role' then return true; end if;

  -- GET draait alleen-lezen: dan kan er niet geteld worden. Onze code gebruikt
  -- altijd POST, dus weigeren.
  if current_setting('transaction_read_only', true) = 'on' then
    perform set_config('response.status', '405', true);
    return false;
  end if;

  -- Een fout in het tellen mag de kaart nooit stukmaken.
  begin
    h := current_setting('request.headers', true)::json;
    v_ua := left(coalesce(h ->> 'user-agent', ''), 160);
    v_bron := left(coalesce(nullif(h ->> 'origin', ''), h ->> 'referer', ''), 120);
    v_sleutel := h ->> 'x-yardigo-build';
    if v_sleutel is not null and encode(sha256(convert_to(v_sleutel, 'UTF8')), 'hex') =
       (select value from app_config where key = 'seo_build_key_sha256') then return true; end if;

    v_wat := case
      when pad like '%get_listing_detail' then 'detail'
      when pad like '%get_listings_%' then 'map'
      else 'laag' end;
    v_herkomst := case
      when pas_geldig(h ->> 'x-yardigo-pas') then 'eigen'
      when v_bron ~* '^(https?|capacitor|ionic)://localhost(:[0-9]+)?(/|$)' or v_ua ~ '^YardiGo/' then 'eigen'
      when v_bron ~* '^https://([a-z0-9-]+\.)?yardigo\.(nl|be|app|de)(/|$)'
        or v_bron ~* '^https://yardigo-[a-z0-9-]+\.vercel\.app(/|$)'
        then case when v_wat = 'detail' then 'eigen' else 'geenpas' end
      else 'vreemd' end;

    -- Lijsten alleen met pas of vanuit de app. Losse verkopen blijven open
    -- (je hebt het id nodig); van buiten onze site maar een paar per uur.
    if v_herkomst <> 'eigen' and v_wat <> 'detail' then
      v_ok := coalesce((select value from app_config where key = 'pas_aan'), '') <> 'ja';
    end if;

    v_ip := coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(trim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''));
    if v_ip is not null then
      insert into gebruik_teller as g (uur, bezoeker, wat, herkomst, bron, land, ua)
      values (date_trunc('hour', now()),
              left(encode(sha256(convert_to(v_ip || (select value from app_config where key = 'rem_zout'), 'UTF8')), 'hex'), 16),
              v_wat, v_herkomst, v_bron, left(h ->> 'cf-ipcountry', 2), v_ua)
      on conflict (uur, bezoeker, wat) do update
        set calls = g.calls + 1,
            herkomst = case when excluded.herkomst <> 'eigen' then excluded.herkomst else g.herkomst end,
            bron = case when excluded.herkomst <> 'eigen' then excluded.bron else g.bron end,
            ua = case when excluded.herkomst <> 'eigen' then excluded.ua else g.ua end
      returning g.calls into v_calls;
      select (value::json ->> case when v_herkomst = 'vreemd' and v_wat = 'detail' then 'vreemd_detail' else v_wat end)::int
        into v_max from app_config where key = 'rem_grenzen';
    end if;
  exception when others then
    null;   -- v_ok is dan al bepaald, of staat nog op true
  end;

  if not v_ok then
    perform set_config('response.status', '403', true);
    return false;
  end if;

  -- De fout draait de telling terug, dus calls blijft op het maximum staan:
  -- calls = maximum betekent "tegen de grens gelopen".
  if v_max is not null and v_calls > v_max then
    raise sqlstate 'PGRST' using
      message = '{"code":"429","message":"Te veel verzoeken. Probeer het over een uur opnieuw."}',
      detail = '{"status":429,"headers":{"Retry-After":"3600"}}';
  end if;
  return true;
end $$;
revoke all on function public.rem_ok() from public, anon, authenticated;

-- De datafuncties omzetten van rem_tel() naar rem_ok(). Aangepast op de live
-- versie, zodat dit bestand de functies zelf niet hoeft te herhalen.
do $do$
declare d text; r record; n text;
begin
  for r in select * from (values
    ('get_winkels_publiek()',          E'\n  where w.actief '),
    ('get_osm_plekken_publiek(text)',  E'\n  where p.actief '),
    ('get_oliebollen_publiek()',       E'\n  where k.status = \'actief\'\n')) t(f, waar)
  loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    continue when d like '%rem_ok()%';
    if position(E'  select public.rem_tel();\n' in d) = 0 or position(r.waar in d) = 0 then raise exception '%: onverwachte vorm', r.f; end if;
    d := replace(d, E'  select public.rem_tel();\n', '');
    d := replace(d, r.waar, replace(r.waar, 'where ', 'where (select public.rem_ok()) and '));
    execute d;
  end loop;

  -- Kern met optioneel één id: een losse verkoop rekende eerst alle verkopen uit.
  d := pg_get_functiondef('public.get_listings_for_user()'::regprocedure);
  if d not like '%listings_kern%' then
    if position(E'  perform public.rem_tel();\n' in d) = 0
       or position(E'where l.status = \'active\'\n' in d) = 0 then raise exception 'get_listings_for_user: onverwachte vorm'; end if;
    n := replace(d, 'public.get_listings_for_user()', 'public.listings_kern(p_id uuid)');
    n := replace(n, E'  perform public.rem_tel();\n', E'  if not public.rem_ok() then return; end if;\n');
    n := replace(n, E'where l.status = \'active\'\n', E'where l.status = \'active\'\n      and (p_id is null or l.id = p_id)\n');
    execute n;
  end if;
end $do$;
revoke all on function public.listings_kern(uuid) from public, anon, authenticated;

create or replace function public.get_listings_for_user()
returns table(id uuid, user_id uuid, title text, description text, category text, address text, city text, postal_code text, latitude double precision, longitude double precision, date_start date, date_end date, time_start time without time zone, time_end time without time zone, images text[], tags text[], status text, view_count integer, created_at timestamp with time zone, updated_at timestamp with time zone, address_reveal_mode text, address_visible_at timestamp with time zone, neighborhood_group_id text, confirmation_status text, confirmation_method text, event_subtype text, placed_by text, source_url text, source_label text, claim_token text, claimed_by_user_id uuid, claimed_at timestamp with time zone, location_approx boolean, short_code text)
language sql volatile security definer set search_path = public
as $$ select * from public.listings_kern(null) $$;

create or replace function public.get_listing_detail(p_id uuid)
returns jsonb
language sql volatile security definer set search_path = public
as $$ select to_jsonb(g) from public.listings_kern(p_id) g where p_id is not null $$;

drop function if exists public.rem_tel();

-- Deellinks, deelplaatjes en de deelknop: één verkoop op id of korte code.
create or replace function public.listing_deelinfo(p_id uuid default null, p_code text default null)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('id', l.id, 'short_code', l.short_code, 'title', l.title, 'category', l.category,
    'event_subtype', l.event_subtype, 'date_start', l.date_start, 'date_end', l.date_end,
    'time_start', l.time_start, 'time_end', l.time_end, 'city', l.city, 'status', l.status,
    'confirmation_status', l.confirmation_status, 'images', l.images)
  from listings l
  where l.status = 'active' and (l.id = p_id or (p_id is null and l.short_code = p_code))
  limit 1
$$;
revoke all on function public.listing_deelinfo(uuid, text) from public;
grant execute on function public.listing_deelinfo(uuid, text) to anon, authenticated, service_role;

-- Elk uur: opvallende bezoekers vastleggen (zie scrape-rem.sql), nu ook met
-- geweigerde bezoekers van onze eigen site. Dat laatste is meestal geen scraper
-- maar een teken dat /api/pas hapert, dus één regel per dag voor allemaal samen.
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

  insert into scrape_meldingen (dag, bezoeker, reden, wat, calls, bron, land, ua)
  select current_date, bezoeker, 'vreemd', string_agg(distinct wat, ', '), sum(calls), max(bron), max(land), max(ua)
  from gebruik_teller
  where uur > now() - interval '3 hours' and herkomst = 'vreemd'
  group by bezoeker
  having bool_or(wat <> 'detail') or sum(calls) >= (g ->> 'vreemd_detail')::int
  on conflict (dag, bezoeker, reden) do nothing;

  insert into scrape_meldingen (dag, bezoeker, reden, wat, calls, ua)
  select current_date, 'samen', 'geenpas', count(distinct bezoeker)::text, sum(calls), max(ua)
  from gebruik_teller
  where uur > now() - interval '3 hours' and herkomst = 'geenpas'
  having count(distinct bezoeker) >= 5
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

-- app_config bevat sleutels. RLS schermde al af; het recht zelf is nergens nodig.
revoke all on table public.app_config from anon, authenticated;
