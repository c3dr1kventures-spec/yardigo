-- Standhouders, fase 1: "ik sta hier" (6 dec 2026, zie PLAN-standhouders.md)
--
-- Een standhouder (kraam, foodtruck, oliebollenkraam …) maakt één profiel aan
-- en meldt zich op markten waar hij staat. Christian keurt elk nieuw profiel
-- eenmalig goed in Telegram; daarna zijn de meldingen direct zichtbaar, met het
-- label "zelf aangemeld". Geen organisatorrechten in deze fase.
--
-- Alles loopt via RPC's (security definer); de tabellen zelf zijn dicht (RLS
-- zonder policies). De Telegram-bot werkt met de service role.

-- ── Tabellen ────────────────────────────────────────────────

create table if not exists public.standhouders (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null unique references auth.users(id) on delete cascade,
  naam             text not null check (length(naam) between 2 and 60),
  slug             text not null unique,
  soorten          text[] not null,
  omschrijving     text not null check (length(omschrijving) between 10 and 160),
  logo_url         text not null,
  fotos            text[] not null default '{}',
  kenmerken        text[] not null default '{}',
  betalen          text[] not null default '{}',
  plaats           text not null check (length(plaats) between 2 and 60),
  provincies       text[] not null default '{}',
  website          text, instagram text, facebook text, tiktok text,
  publiek_email    text, publiek_telefoon text,
  kvk              text,
  status           text not null default 'wacht' check (status in ('wacht', 'actief', 'geweigerd', 'geblokkeerd')),
  weiger_reden     text,
  toestemming_at   timestamptz not null,
  gemeld_at        timestamptz,
  goedgekeurd_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.standhouder_deelnames (
  id              bigint generated always as identity primary key,
  standhouder_id  uuid not null references public.standhouders(id) on delete cascade,
  listing_id      uuid not null references public.listings(id) on delete cascade,
  dagen           date[],                          -- null = alle dagen van de markt
  status          text not null default 'gemeld' check (status in ('gemeld', 'ingetrokken', 'verwijderd')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (standhouder_id, listing_id)
);
create index if not exists standhouder_deelnames_listing on public.standhouder_deelnames (listing_id) where status = 'gemeld';

create table if not exists public.standhouder_meldingen (
  id           bigint generated always as identity primary key,
  deelname_id  bigint not null references public.standhouder_deelnames(id) on delete cascade,
  reden        text not null,
  status       text not null default 'open' check (status in ('open', 'opgelost', 'genegeerd')),
  created_at   timestamptz not null default now()
);

alter table public.standhouders enable row level security;
alter table public.standhouder_deelnames enable row level security;
alter table public.standhouder_meldingen enable row level security;
revoke all on public.standhouders, public.standhouder_deelnames, public.standhouder_meldingen from anon, authenticated;

-- ── Hulpjes ─────────────────────────────────────────────────

create or replace function public.sh_slug(p_naam text) returns text
language sql immutable set search_path = public as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(
    lower(translate(p_naam, 'áàâäãåéèêëíìîïóòôöõúùûüçñýÿÁÀÂÄÃÅÉÈÊËÍÌÎÏÓÒÔÖÕÚÙÛÜÇÑÝ', 'aaaaaaeeeeiiiiooooouuuucnyyaaaaaaeeeeiiiiooooouuuucny')),
    '[^a-z0-9]+', '-', 'g')), ''), 'kraam')
$$;

-- Melding naar de Telegram-bot (zelfde route als report_listing).
create or replace function public.sh_meld_bot(p_actie text, p_body jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://fwehqudhwzcnkcuypuqw.supabase.co/functions/v1/telegram-bot?action=' || p_actie,
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select value from app_config where key = 'cron_secret')),
    body := p_body,
    timeout_milliseconds := 30000);
end $$;
revoke all on function public.sh_meld_bot(text, jsonb) from public, anon, authenticated;

-- Links: alleen http(s), maximaal 200 tekens.
create or replace function public.sh_link(p text) returns text
language sql immutable set search_path = public as $$
  select case when nullif(trim(p), '') is null then null
              when trim(p) ~* '^https?://[^\s<>"]+$' and length(trim(p)) <= 200 then trim(p)
              else 'FOUT' end
$$;

-- ── Profiel opslaan (nieuw of bewerken) ─────────────────────

create or replace function public.standhouder_opslaan(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  oud standhouders;
  nieuw standhouders;
  map text;
  v_soorten text[] := array(select jsonb_array_elements_text(coalesce(p->'soorten', '[]')));
  v_fotos text[] := array(select jsonb_array_elements_text(coalesce(p->'fotos', '[]')));
  v_kenmerken text[] := array(select jsonb_array_elements_text(coalesce(p->'kenmerken', '[]')));
  v_betalen text[] := array(select jsonb_array_elements_text(coalesce(p->'betalen', '[]')));
  v_provincies text[] := array(select left(x, 40) from jsonb_array_elements_text(coalesce(p->'provincies', '[]')) x);
  v_links text[];
  basis text; kandidaat text; i int := 1;
  melden text := null;
begin
  if uid is null then raise exception 'login vereist' using errcode = '42501'; end if;
  map := 'https://fwehqudhwzcnkcuypuqw.supabase.co/storage/v1/object/public/listings/' || uid::text || '/';

  if coalesce((p->>'toestemming')::boolean, false) is not true then raise exception 'toestemming ontbreekt'; end if;
  if cardinality(v_soorten) not between 1 and 2 or not v_soorten <@ array['snoep','eten','foodtruck','oliebollen','tweedehands','ambacht','planten','speelgoed','boeken','kleding','overig'] then raise exception 'ongeldige soort'; end if;
  if not v_kenmerken <@ array['handgemaakt','vegan','glutenvrij','biologisch','lokaal','kindvriendelijk'] then raise exception 'ongeldig kenmerk'; end if;
  if not v_betalen <@ array['contant','pin','tikkie'] then raise exception 'ongeldige betaalwijze'; end if;
  if cardinality(v_provincies) > 12 then raise exception 'te veel provincies'; end if;
  if left(coalesce(p->>'logo_url', ''), length(map)) <> map then raise exception 'logo ontbreekt'; end if;
  if cardinality(v_fotos) > 6 or exists (select 1 from unnest(v_fotos) f where left(f, length(map)) <> map) then raise exception 'ongeldige foto'; end if;
  v_links := array[sh_link(p->>'website'), sh_link(p->>'instagram'), sh_link(p->>'facebook'), sh_link(p->>'tiktok')];
  if 'FOUT' = any(v_links) then raise exception 'ongeldige link'; end if;
  if length(coalesce(p->>'publiek_email', '')) > 100 or length(coalesce(p->>'publiek_telefoon', '')) > 30 then raise exception 'contact te lang'; end if;
  if nullif(p->>'kvk', '') is not null and (p->>'kvk') !~ '^[0-9]{8}$' then raise exception 'kvk-nummer is 8 cijfers'; end if;

  select * into oud from standhouders where user_id = uid;
  if found and oud.status = 'geblokkeerd' then raise exception 'dit profiel is geblokkeerd'; end if;

  if not found then
    basis := left(sh_slug(p->>'naam'), 50);
    kandidaat := basis;
    while exists (select 1 from standhouders where slug = kandidaat) loop
      i := i + 1; kandidaat := basis || '-' || i;
    end loop;
    insert into standhouders (user_id, naam, slug, soorten, omschrijving, logo_url, fotos, kenmerken, betalen, plaats, provincies,
      website, instagram, facebook, tiktok, publiek_email, publiek_telefoon, kvk, toestemming_at, gemeld_at)
    values (uid, trim(p->>'naam'), kandidaat, v_soorten, trim(p->>'omschrijving'), p->>'logo_url', v_fotos, v_kenmerken, v_betalen, trim(p->>'plaats'), v_provincies,
      v_links[1], v_links[2], v_links[3], v_links[4], nullif(trim(p->>'publiek_email'), ''), nullif(trim(p->>'publiek_telefoon'), ''), nullif(p->>'kvk', ''), now(), now())
    returning * into nieuw;
    melden := 'nieuw';
  else
    update standhouders set naam = trim(p->>'naam'), soorten = v_soorten, omschrijving = trim(p->>'omschrijving'), logo_url = p->>'logo_url',
      fotos = v_fotos, kenmerken = v_kenmerken, betalen = v_betalen,
      plaats = trim(p->>'plaats'), provincies = v_provincies,
      website = v_links[1], instagram = v_links[2], facebook = v_links[3], tiktok = v_links[4],
      publiek_email = nullif(trim(p->>'publiek_email'), ''), publiek_telefoon = nullif(trim(p->>'publiek_telefoon'), ''), kvk = nullif(p->>'kvk', ''),
      status = case when status = 'geweigerd' then 'wacht' else status end,
      weiger_reden = case when status = 'geweigerd' then null else weiger_reden end,
      updated_at = now()
    where id = oud.id returning * into nieuw;
    if oud.status = 'geweigerd' then melden := 'nieuw';
    elsif oud.status = 'actief' and (oud.naam, oud.omschrijving, oud.logo_url) is distinct from (nieuw.naam, nieuw.omschrijving, nieuw.logo_url)
      and (oud.gemeld_at is null or oud.gemeld_at < now() - interval '1 hour') then melden := 'gewijzigd';
    end if;
    if melden is not null then update standhouders set gemeld_at = now() where id = nieuw.id; end if;
  end if;

  if melden is not null then perform sh_meld_bot('standhouder', jsonb_build_object('id', nieuw.id, 'wat', melden)); end if;
  return jsonb_build_object('id', nieuw.id, 'slug', nieuw.slug, 'status', nieuw.status);
end $$;

-- ── Eigen profiel met markten ───────────────────────────────

create or replace function public.mijn_standhouder() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when s.id is null then null else to_jsonb(s) - 'user_id' - 'gemeld_at' || jsonb_build_object('markten', coalesce((
    select jsonb_agg(jsonb_build_object('listing_id', l.id, 'titel', l.title, 'plaats', l.city, 'date_start', l.date_start, 'date_end', l.date_end,
      'dagen', d.dagen, 'status', d.status, 'listing_status', l.status) order by l.date_start)
    from standhouder_deelnames d join listings l on l.id = d.listing_id
    where d.standhouder_id = s.id and d.status <> 'ingetrokken'), '[]'::jsonb)) end
  from (select 1) x left join standhouders s on s.user_id = auth.uid()
$$;

-- ── Melden op een markt / intrekken ─────────────────────────

create or replace function public.standhouder_meld(p_listing_id uuid, p_dagen date[] default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s standhouders;
  l listings;
  d standhouder_deelnames;
begin
  if uid is null then raise exception 'login vereist' using errcode = '42501'; end if;
  select * into s from standhouders where user_id = uid;
  if not found then raise exception 'maak eerst je kraam aan'; end if;
  if s.status not in ('wacht', 'actief') then raise exception 'je profiel is niet actief'; end if;
  select * into l from listings where id = p_listing_id;
  if not found or l.status <> 'active' or coalesce(l.date_end, l.date_start) < current_date then raise exception 'deze markt is niet (meer) open'; end if;
  if p_dagen is not null and (cardinality(p_dagen) = 0 or exists (select 1 from unnest(p_dagen) x where x < l.date_start or x > coalesce(l.date_end, l.date_start))) then
    raise exception 'kies dagen van deze markt';
  end if;

  select * into d from standhouder_deelnames where standhouder_id = s.id and listing_id = p_listing_id;
  if found then
    if d.status = 'verwijderd' then return 'verwijderd'; end if;
    update standhouder_deelnames set status = 'gemeld', dagen = p_dagen, updated_at = now() where id = d.id;
    return 'gemeld';
  end if;
  if (select count(*) from standhouder_deelnames where standhouder_id = s.id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'je kunt je maximaal 20 keer per dag aanmelden';
  end if;
  insert into standhouder_deelnames (standhouder_id, listing_id, dagen) values (s.id, p_listing_id, p_dagen);
  return 'gemeld';
end $$;

create or replace function public.standhouder_trek_in(p_listing_id uuid) returns boolean
language sql security definer set search_path = public as $$
  update standhouder_deelnames d set status = 'ingetrokken', updated_at = now()
  from standhouders s
  where s.id = d.standhouder_id and s.user_id = auth.uid() and d.listing_id = p_listing_id and d.status = 'gemeld'
  returning true
$$;

-- ── Openbaar ────────────────────────────────────────────────

create or replace function public.get_standhouders_voor_listing(p_listing_id uuid)
returns table (deelname_id bigint, slug text, naam text, soorten text[], omschrijving text, logo_url text, kenmerken text[], dagen date[])
language sql stable security definer set search_path = public as $$
  select d.id, s.slug, s.naam, s.soorten, s.omschrijving, s.logo_url, s.kenmerken, d.dagen
  from standhouder_deelnames d join standhouders s on s.id = d.standhouder_id
  where d.listing_id = p_listing_id and d.status = 'gemeld' and s.status = 'actief'
  order by d.created_at
  limit 100
$$;

create or replace function public.get_standhouder_publiek(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'naam', s.naam, 'slug', s.slug, 'soorten', s.soorten, 'omschrijving', s.omschrijving, 'logo_url', s.logo_url, 'fotos', s.fotos,
    'kenmerken', s.kenmerken, 'betalen', s.betalen, 'plaats', s.plaats, 'provincies', s.provincies,
    'website', s.website, 'instagram', s.instagram, 'facebook', s.facebook, 'tiktok', s.tiktok,
    'publiek_email', s.publiek_email, 'publiek_telefoon', s.publiek_telefoon, 'sinds', coalesce(s.goedgekeurd_at, s.created_at),
    'geweest', (select count(*) from standhouder_deelnames d join listings l on l.id = d.listing_id
                where d.standhouder_id = s.id and d.status = 'gemeld' and coalesce(l.date_end, l.date_start) < current_date),
    'komend', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'titel', l.title, 'plaats', l.city, 'date_start', l.date_start,
                'date_end', l.date_end, 'time_start', l.time_start, 'time_end', l.time_end, 'dagen', d.dagen, 'short_code', l.short_code) order by l.date_start)
              from standhouder_deelnames d join listings l on l.id = d.listing_id
              where d.standhouder_id = s.id and d.status = 'gemeld' and l.status = 'active' and coalesce(l.date_end, l.date_start) >= current_date), '[]'::jsonb))
  from standhouders s where s.slug = p_slug and s.status = 'actief'
$$;

-- "Klopt niet" op een kaartje: zonder login, hooguit 3 per vermelding per dag.
create or replace function public.meld_standhouder_fout(p_deelname_id bigint, p_reden text) returns boolean
language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  if p_reden is null or length(trim(p_reden)) not between 2 and 300 then return false; end if;
  if not exists (select 1 from standhouder_deelnames where id = p_deelname_id and status = 'gemeld') then return false; end if;
  if (select count(*) from standhouder_meldingen where deelname_id = p_deelname_id and created_at > now() - interval '1 day') >= 3 then return true; end if;
  if (select count(*) from standhouder_meldingen where created_at > now() - interval '1 hour') >= 30 then return false; end if;
  insert into standhouder_meldingen (deelname_id, reden) values (p_deelname_id, trim(p_reden)) returning id into rid;
  perform sh_meld_bot('standhouder_melding', jsonb_build_object('id', rid));
  return true;
end $$;

revoke all on function public.standhouder_opslaan(jsonb), public.mijn_standhouder(), public.standhouder_meld(uuid, date[]),
  public.standhouder_trek_in(uuid), public.get_standhouders_voor_listing(uuid), public.get_standhouder_publiek(text),
  public.meld_standhouder_fout(bigint, text) from public;
grant execute on function public.standhouder_opslaan(jsonb), public.mijn_standhouder(), public.standhouder_meld(uuid, date[]),
  public.standhouder_trek_in(uuid) to authenticated;
grant execute on function public.get_standhouders_voor_listing(uuid), public.get_standhouder_publiek(text),
  public.meld_standhouder_fout(bigint, text) to anon, authenticated;

-- Supabase geeft anon standaard execute; expliciet dichtzetten.
revoke execute on function public.standhouder_opslaan(jsonb), public.mijn_standhouder(), public.standhouder_meld(uuid, date[]), public.standhouder_trek_in(uuid) from anon;
revoke execute on function public.sh_meld_bot(text, jsonb) from anon, authenticated;

-- 6 dec 2026: omslagfoto (cover_url). standhouder_opslaan en get_standhouder_publiek
-- zijn daarvoor opnieuw aangemaakt (migratie standhouders_omslagfoto): cover is
-- optioneel, moet in de eigen map staan en telt mee voor de melding "gewijzigd".
alter table public.standhouders add column if not exists cover_url text;

-- /kramen (13 dec 2026): alle actieve kramen met hun eerstvolgende markt.
create or replace function public.get_standhouders_lijst() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'volgende_datum') nulls last, x->>'naam'), '[]'::jsonb) from (
    select jsonb_build_object(
      'slug', s.slug, 'naam', s.naam, 'soorten', s.soorten, 'omschrijving', s.omschrijving, 'logo_url', s.logo_url,
      'kenmerken', s.kenmerken, 'plaats', s.plaats, 'provincies', s.provincies, 'sinds', coalesce(s.goedgekeurd_at, s.created_at),
      'komend', (select count(*) from standhouder_deelnames d join listings l on l.id = d.listing_id
                 where d.standhouder_id = s.id and d.status = 'gemeld' and l.status = 'active' and coalesce(l.date_end, l.date_start) >= current_date),
      'volgende_datum', v.datum, 'volgende_titel', v.title, 'volgende_plaats', v.city, 'volgende_id', v.id,
      'lat', v.latitude, 'lng', v.longitude
    ) x
    from standhouders s
    left join lateral (
      select l.id, l.title, l.city, l.latitude, l.longitude, greatest(l.date_start, current_date) as datum
      from standhouder_deelnames d join listings l on l.id = d.listing_id
      where d.standhouder_id = s.id and d.status = 'gemeld' and l.status = 'active' and coalesce(l.date_end, l.date_start) >= current_date
      order by greatest(l.date_start, current_date), l.date_start limit 1
    ) v on true
    where s.status = 'actief'
    limit 1000
  ) q
$$;
revoke all on function public.get_standhouders_lijst() from public;
grant execute on function public.get_standhouders_lijst() to anon, authenticated;

-- 22 dec 2026: eigen stijl per kraam (thema, kleur, achtergrond, letters, volgorde).
-- Alleen vaste keuzes uit een lijst; geen eigen code. Een eigen achtergrondfoto
-- moet in de eigen map staan. null = de gewone YardiGo-pagina.
-- Terugdraaien: get_standhouder_publiek zonder 'stijl' terugzetten; de kolom kan blijven staan.
alter table public.standhouders add column if not exists stijl jsonb;

create or replace function public.standhouder_stijl_opslaan(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s standhouders;
  v_foto text := nullif(p->>'achtergrond_url', '');
  v_stijl jsonb;
  nieuwe_foto boolean;
begin
  if uid is null then raise exception 'login vereist' using errcode = '42501'; end if;
  select * into s from standhouders where user_id = uid for update;
  if not found then raise exception 'maak eerst je kraam aan'; end if;
  if s.status = 'geblokkeerd' then raise exception 'dit profiel is geblokkeerd'; end if;

  -- Leeg = terug naar de gewone pagina.
  if p is null or jsonb_typeof(p) <> 'object' or p = '{}'::jsonb then
    update standhouders set stijl = null, updated_at = now() where id = s.id;
    return null;
  end if;

  if coalesce(p->>'thema', '')    not in ('yardigo','markt','snoep','ambacht','tuin','retro','avond','kerst','kleding','brocante','boeken','platen','speelgoed','sieraden','picknick','servies','foodtruck','dieren','bloemen','wol','verzamel','atelier') then raise exception 'ongeldige stijl'; end if;
  if coalesce(p->>'kleur', '')    not in ('groen','rood','roze','oranje','goud','blauw','paars','bruin','turkoois','antraciet') then raise exception 'ongeldige kleur'; end if;
  if coalesce(p->>'patroon', '')  not in ('effen','strepen','stippen','ruitjes','hout','blaadjes','golven','lampjes','sneeuw','steken','krullen','papier','platen','blokken','facet','tegels','zigzag','pootjes','bloemen','postzegels','brei','spetters','foto') then raise exception 'ongeldige achtergrond'; end if;
  if coalesce(p->>'letter', '')   not in ('gewoon','rond','sierlijk','stoer','klassiek','typemachine','handschrift','speels','retro','krijt') then raise exception 'ongeldig lettertype'; end if;
  if coalesce(p->>'volgorde', '') not in ('agenda','fotos') then raise exception 'ongeldige volgorde'; end if;
  if coalesce(p->>'rand', 'gewoon') not in ('gewoon','recht','gestikt','dubbel','luifel') then raise exception 'ongeldige rand'; end if;
  if v_foto is not null and (length(v_foto) > 300 or v_foto !~ ('^https://fwehqudhwzcnkcuypuqw\.supabase\.co/storage/v1/object/public/listings/' || uid::text || '/standhouder/[A-Za-z0-9-]+\.jpg$')) then
    raise exception 'ongeldige achtergrondfoto';
  end if;
  if p->>'patroon' = 'foto' and v_foto is null then raise exception 'kies eerst een achtergrondfoto'; end if;
  if p->>'patroon' <> 'foto' then v_foto := null; end if;

  v_stijl := jsonb_build_object('thema', p->>'thema', 'kleur', p->>'kleur', 'patroon', p->>'patroon',
    'letter', p->>'letter', 'volgorde', p->>'volgorde', 'rand', coalesce(p->>'rand', 'gewoon'), 'achtergrond_url', v_foto);
  nieuwe_foto := v_foto is not null and v_foto is distinct from (s.stijl->>'achtergrond_url');
  -- Elke nieuwe foto gaat langs Christian (Telegram); daarom niet vaker dan eens per halve minuut.
  if nieuwe_foto and s.gemeld_at > now() - interval '30 seconds' then raise exception 'wacht even en probeer het dan opnieuw'; end if;

  update standhouders set stijl = v_stijl, updated_at = now(),
    gemeld_at = case when nieuwe_foto then now() else gemeld_at end where id = s.id;
  if nieuwe_foto then perform sh_meld_bot('standhouder', jsonb_build_object('id', s.id, 'wat', 'gewijzigd')); end if;
  return v_stijl;
end $$;
revoke all on function public.standhouder_stijl_opslaan(jsonb) from public, anon;
grant execute on function public.standhouder_stijl_opslaan(jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.get_standhouder_publiek(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'naam', s.naam, 'slug', s.slug, 'soorten', s.soorten, 'omschrijving', s.omschrijving, 'logo_url', s.logo_url, 'cover_url', s.cover_url, 'fotos', s.fotos, 'stijl', s.stijl, 'speldje', s.speldje,
    'kenmerken', s.kenmerken, 'betalen', s.betalen, 'plaats', s.plaats, 'provincies', s.provincies,
    'website', s.website, 'instagram', s.instagram, 'facebook', s.facebook, 'tiktok', s.tiktok,
    'publiek_email', s.publiek_email, 'publiek_telefoon', s.publiek_telefoon, 'sinds', coalesce(s.goedgekeurd_at, s.created_at),
    'geweest', (select count(*) from standhouder_deelnames d join listings l on l.id = d.listing_id
                where d.standhouder_id = s.id and d.status = 'gemeld' and coalesce(l.date_end, l.date_start) < current_date),
    'komend', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'titel', l.title, 'plaats', l.city, 'date_start', l.date_start,
                'date_end', l.date_end, 'time_start', l.time_start, 'time_end', l.time_end, 'dagen', d.dagen, 'short_code', l.short_code) order by l.date_start)
              from standhouder_deelnames d join listings l on l.id = d.listing_id
              where d.standhouder_id = s.id and d.status = 'gemeld' and l.status = 'active' and coalesce(l.date_end, l.date_start) >= current_date), '[]'::jsonb))
  from standhouders s where s.slug = p_slug and s.status = 'actief'
$function$
;
