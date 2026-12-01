-- YardiGo – plek aanmelden (PLAN-winterlagen fase 7, naar voren gehaald 1 dec 2026)
--
-- Iedereen kan via /plek-aanmelden een weekmarkt, boerderijwinkel, automaat,
-- minibieb, weggeefkastje of kringloopwinkel aanmelden. Eigen tabel, los van
-- osm_plekken en winkels: geen OpenStreetMap-data (ODbL) en geen listings.
-- Elke melding komt binnen als 'controleren'. De edge function plek-meldingen
-- stuurt nieuwe meldingen naar Telegram en zet ze bij goedkeuren (vanuit
-- /admin) op de kaart: plek zoeken, status 'actief'.
--
-- Publiek alleen via get_plek_meldingen_publiek(): actieve meldingen met een
-- plek, zonder e-mailadres of opmerking.

create table if not exists public.plek_meldingen (
  id             bigint generated always as identity primary key,
  soort          text not null check (soort in ('markt', 'winkel', 'automaat', 'minibieb', 'weggeefkast', 'kringloop')),
  naam           text,
  plaats         text not null,
  adres          text,                       -- straat + nummer, of plein
  land           text not null default 'NL' check (land in ('NL', 'BE', 'DE')),
  latitude       double precision,
  longitude      double precision,
  openingstijden text,                       -- vrije tekst ("za 9-13", "elke dag 8-20")
  website        text,
  contact_email  text,                       -- nooit publiek
  opmerking      text,                       -- van de melder, intern
  status         text not null default 'controleren' check (status in ('controleren', 'actief', 'afgewezen', 'verborgen')),
  gemeld_at      timestamptz,                -- Telegram-melding verstuurd
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists plek_meldingen_actief on public.plek_meldingen (soort) where status = 'actief';
create index if not exists plek_meldingen_te_melden on public.plek_meldingen (created_at) where gemeld_at is null;

alter table public.plek_meldingen enable row level security;
-- Geen policies: alleen service role (edge function) en de RPC's hieronder.
revoke all on public.plek_meldingen from anon, authenticated;

create or replace function public.plek_meldingen_touch() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists plek_meldingen_touch on public.plek_meldingen;
create trigger plek_meldingen_touch before update on public.plek_meldingen
  for each row execute function public.plek_meldingen_touch();

-- Aanmelden (/plek-aanmelden). Altijd 'controleren'.
create or replace function public.plek_melden(
  p_soort text, p_naam text, p_plaats text, p_adres text, p_land text,
  p_open text, p_website text, p_email text, p_opmerking text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if p_soort is null or p_soort not in ('markt', 'winkel', 'automaat', 'minibieb', 'weggeefkast', 'kringloop') then
    return jsonb_build_object('ok', false, 'fout', 'kies wat voor plek het is');
  end if;
  if coalesce(trim(p_plaats), '') = '' or coalesce(trim(p_email), '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('ok', false, 'fout', 'plaats en e-mail zijn verplicht');
  end if;
  if (select count(*) from plek_meldingen where created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'fout', 'even te druk, probeer het later opnieuw');
  end if;
  insert into plek_meldingen (soort, naam, plaats, adres, land, openingstijden, website, contact_email, opmerking)
  values (p_soort, left(nullif(trim(p_naam), ''), 80), left(trim(p_plaats), 60), left(nullif(trim(p_adres), ''), 120),
          case when upper(p_land) in ('NL', 'BE', 'DE') then upper(p_land) else 'NL' end,
          left(nullif(trim(p_open), ''), 160),
          case when p_website ~* '^https?://' then left(trim(p_website), 200) end,
          left(trim(p_email), 120), left(nullif(trim(p_opmerking), ''), 500))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function public.plek_melden(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.plek_melden(text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- Publiek: kaart (website en app).
create or replace function public.get_plek_meldingen_publiek()
returns table (id bigint, soort text, naam text, plaats text, adres text, land text,
               latitude double precision, longitude double precision, openingstijden text, website text)
language sql stable security definer set search_path = public as $$
  select m.id, m.soort, m.naam, m.plaats, m.adres, m.land, m.latitude, m.longitude, m.openingstijden, m.website
  from public.plek_meldingen m
  where m.status = 'actief' and m.latitude is not null and m.longitude is not null
  order by m.id;
$$;
revoke all on function public.get_plek_meldingen_publiek() from public;
grant execute on function public.get_plek_meldingen_publiek() to anon, authenticated;

-- Admin: alles.
create or replace function public.admin_plek_meldingen()
returns setof public.plek_meldingen
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admin required';
  end if;
  return query select * from public.plek_meldingen order by created_at desc;
end $$;
revoke all on function public.admin_plek_meldingen() from public, anon;
grant execute on function public.admin_plek_meldingen() to authenticated;

-- Cron: nieuwe meldingen naar Telegram (edge function plek-meldingen), elke 15 minuten.
-- Leest alleen de partiële index op gemeld_at is null; zonder nieuwe meldingen geen bericht.
select cron.unschedule(jobname) from cron.job where jobname = 'yardigo-plek-meldingen';
select cron.schedule('yardigo-plek-meldingen', '*/15 * * * *', $$ select net.http_post(
  url := 'https://fwehqudhwzcnkcuypuqw.supabase.co/functions/v1/plek-meldingen',
  headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.app_config where key = 'cron_secret')),
  body := '{}'::jsonb, timeout_milliseconds := 20000); $$);
