-- Organisatoren op YardiGo (8 dec 2026)
--
-- Een organisator (bijvoorbeeld Don Events) beheert één of meer markten.
-- Claimen gaat via de website: /v/<id> → "Beheer deze markt gratis" → /account?claim=<id>.
-- Een aanvraag komt in listing_claims (dezelfde wachtrij als /admin) en in Telegram.
-- Goedkeuren koppelt alle markten met dezelfde bron-website aan de organisator.
--
-- Let op: nieuwe accounts worden niet per mail bevestigd (auto-confirm). Een mailadres op
-- het domein van de organisator is dus GEEN bewijs; altijd een mens laten goedkeuren.

-- ── 1. Tabellen ──────────────────────────────────────────────

create table if not exists public.organisatoren (
  id               bigint generated always as identity primary key,
  slug             text not null unique,
  naam             text not null,
  domein           text unique,                    -- bron-website zonder www, bv. donevents.nl
  website          text,
  email            text,                           -- openbaar contactadres (zelf ingevuld)
  telefoon         text,
  facebook         text,
  instagram        text,
  over             text,                           -- wie zijn we
  regio            text,
  logo_url         text,
  entree           text,                           -- "Gratis" / "€ 2,50, kinderen gratis"
  openingstijden   text,                           -- gebruikelijke tijden, bv. "9.00 tot 16.00 uur"
  standplaats      text,                           -- prijs en voorwaarden kraam
  standplaats_link text,                           -- waar je een kraam boekt
  regels           text,                           -- huisregels
  faciliteiten     text[] not null default '{}',   -- parkeren, toilet, eten, overdekt, pin, rolstoel, honden, kinderen
  status           text not null default 'actief' check (status in ('actief', 'verborgen')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
alter table public.organisatoren enable row level security;   -- geen policies: alleen via RPC's

create table if not exists public.organisator_beheerders (
  organisator_id bigint not null references public.organisatoren(id) on delete cascade,
  user_id        uuid   not null references auth.users(id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (organisator_id, user_id)
);
create index if not exists organisator_beheerders_user on public.organisator_beheerders (user_id);
alter table public.organisator_beheerders enable row level security;

alter table public.listings add column if not exists organisator_id bigint references public.organisatoren(id) on delete set null;
create index if not exists listings_organisator on public.listings (organisator_id) where organisator_id is not null;

-- ── 2. Hulpfuncties ──────────────────────────────────────────

-- Domein van een bron-URL, of null als het een platform is (dan zegt het niets over de organisator).
create or replace function public.yg_domein(p_url text) returns text
language sql immutable set search_path = public as $$
  select case when d is null or d = '' or d ~ '(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|linktr\.ee|google\.[a-z.]+|goo\.gl|eventbrite\.[a-z.]+|youtube\.com|youtu\.be|tiktok\.com|x\.com|twitter\.com|bit\.ly)$'
    then null else d end
  from (select regexp_replace(lower(substring(p_url from '^[a-z]+://([^/:?#]+)')), '^(www|m)\.', '') d) x
$$;

-- Gratis mailproviders: een adres daar zegt niets over de organisatie.
create or replace function public.yg_mail_domein_klopt(p_mail text, p_domein text) returns boolean
language sql immutable set search_path = public as $$
  select p_domein is not null
     and lower(split_part(p_mail, '@', 2)) not in ('gmail.com','googlemail.com','hotmail.com','hotmail.nl','outlook.com','outlook.nl','live.nl','live.com','icloud.com','me.com','yahoo.com','ziggo.nl','kpnmail.nl','home.nl','planet.nl','xs4all.nl','telenet.be','skynet.be','proximus.be','gmx.de','web.de')
     and (lower(split_part(p_mail, '@', 2)) = p_domein or lower(split_part(p_mail, '@', 2)) like '%.' || p_domein)
$$;

create or replace function public.org_is_beheerder(p_org bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organisator_beheerders where organisator_id = p_org and user_id = auth.uid())
$$;

create or replace function public.org_weergaven(p_listing uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select aantal from listing_weergaven where listing_id = p_listing), 0)
       + (select count(*)::int from page_views where path = '/v/' || p_listing::text)
$$;

-- ── 3. Openbaar: info voor het blok op de marktpagina ────────

create or replace function public.markt_organisator_info(p_listing_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'weergaven', org_weergaven(l.id),
    'beheerd',   l.claimed_by_user_id is not null or l.placed_by = 'user',
    'mijn',      auth.uid() is not null and coalesce(l.claimed_by_user_id = auth.uid() or (l.placed_by = 'user' and l.user_id = auth.uid()), false),
    'aanvraag',  auth.uid() is not null and exists (select 1 from listing_claims c where c.listing_id = l.id and c.requested_by_user_id = auth.uid() and c.status = 'pending'),
    'naam_hint', l.source_label,
    'organisator', (select jsonb_build_object('slug', o.slug, 'naam', o.naam, 'logo_url', o.logo_url, 'website', o.website, 'speldje', o.speldje)
                    from organisatoren o where o.id = l.organisator_id and o.status = 'actief'
                      and exists (select 1 from organisator_beheerders b where b.organisator_id = o.id)))
  from listings l where l.id = p_listing_id and l.status in ('active', 'cancelled')
$$;

-- ── 4. Claimen (ingelogd) ────────────────────────────────────

create or replace function public.markt_claimen(p_listing_id uuid, p_naam text, p_organisatie text,
  p_telefoon text default null, p_toelichting text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_mail text;
  l listings;
  v_id bigint;
  v_domein text;
begin
  if v_uid is null then raise exception 'Log eerst in' using errcode = '42501'; end if;
  if length(trim(coalesce(p_naam, ''))) < 2 or length(trim(coalesce(p_organisatie, ''))) < 2 then
    raise exception 'Vul je naam en de naam van de organisatie in';
  end if;
  select * into l from listings where id = p_listing_id and status in ('active', 'cancelled');
  if l.id is null then raise exception 'Markt niet gevonden'; end if;
  if l.claimed_by_user_id = v_uid or (l.placed_by = 'user' and l.user_id = v_uid) then return jsonb_build_object('status', 'al_van_jou'); end if;
  if l.claimed_by_user_id is not null or l.placed_by = 'user' then return jsonb_build_object('status', 'al_beheerd'); end if;
  if exists (select 1 from listing_claims where listing_id = l.id and requested_by_user_id = v_uid and status = 'pending') then
    return jsonb_build_object('status', 'wacht');
  end if;
  if (select count(*) from listing_claims where requested_by_user_id = v_uid and status = 'pending') >= 3 then
    raise exception 'Je hebt al 3 aanvragen open. Wacht even tot we die hebben bekeken.';
  end if;

  select email into v_mail from auth.users where id = v_uid;
  v_domein := yg_domein(l.source_url);
  insert into listing_claims (listing_id, requested_by_user_id, organizer_name, organizer_email, organizer_phone, evidence_notes, verification_token)
  values (l.id, v_uid, left(trim(p_organisatie), 120), v_mail, nullif(left(trim(coalesce(p_telefoon, '')), 30), ''),
          left('Naam: ' || trim(p_naam) || coalesce(E'\n' || nullif(trim(p_toelichting), ''), ''), 600),
          'yg-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10))
  returning id into v_id;

  perform sh_meld_bot('organisator', jsonb_build_object('id', v_id));
  return jsonb_build_object('status', 'aangevraagd',
    'aantal', case when v_domein is null then 1 else (select count(*) from listings where yg_domein(source_url) = v_domein and status = 'active' and coalesce(date_end, date_start) >= current_date) end);
end $$;

-- ── 5. Toekennen (admin of Telegram-bot) ─────────────────────

create or replace function public.claim_toekennen(p_claim_id bigint, p_door uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c listing_claims;
  l listings;
  v_domein text;
  v_org bigint;
  v_slug text;
  v_n int := 0;
  v_aantal int;
begin
  select * into c from listing_claims where id = p_claim_id and status = 'pending' for update;
  if c.id is null then raise exception 'Aanvraag niet gevonden of al beslist'; end if;
  select * into l from listings where id = c.listing_id;
  v_domein := yg_domein(l.source_url);

  v_org := l.organisator_id;
  if v_org is null and v_domein is not null then select id into v_org from organisatoren where domein = v_domein; end if;
  if v_org is null then
    v_slug := sh_slug(c.organizer_name);
    while exists (select 1 from organisatoren where slug = v_slug) loop
      v_n := v_n + 1; v_slug := sh_slug(c.organizer_name) || '-' || (v_n + 1);
    end loop;
    insert into organisatoren (slug, naam, domein, website)
    values (v_slug, c.organizer_name, v_domein, case when v_domein is not null then 'https://' || v_domein end)
    returning id into v_org;
  end if;
  insert into organisator_beheerders (organisator_id, user_id) values (v_org, c.requested_by_user_id) on conflict do nothing;

  update listings set organisator_id = v_org, claimed_by_user_id = c.requested_by_user_id, claimed_at = now(), user_id = c.requested_by_user_id
  where (id = l.id or (v_domein is not null and yg_domein(source_url) = v_domein and claimed_by_user_id is null and placed_by is distinct from 'user'));
  get diagnostics v_aantal = row_count;

  update listing_claims set status = 'approved', decision_at = now(), updated_at = now(), decision_by_user_id = coalesce(p_door, auth.uid()),
    decision_reason = 'Goedgekeurd; ' || v_aantal || ' markt(en) gekoppeld'
  where id = c.id;
  update listing_claims set status = 'withdrawn', decision_at = now(), updated_at = now(), decision_reason = 'Markt is al aan een organisator gekoppeld'
  where status = 'pending' and id <> c.id and listing_id in (select id from listings where organisator_id = v_org);

  return jsonb_build_object('organisator_id', v_org, 'slug', (select slug from organisatoren where id = v_org), 'aantal', v_aantal);
end $$;

-- De bestaande admin-knop (/admin, Curated → claims) gebruikt nu dezelfde koppeling.
create or replace function public.decide_listing_claim(p_claim_id bigint, p_decision text, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select is_admin from profiles where id = auth.uid()), false) then raise exception 'Niet geautoriseerd'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'Ongeldige beslissing (verwacht: approved of rejected)'; end if;
  if p_decision = 'approved' then perform claim_toekennen(p_claim_id, auth.uid()); return; end if;
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'Geef een reden op bij afwijzing (DSA-statement of reasons)'; end if;
  update listing_claims set status = 'rejected', decision_reason = p_reason, decision_by_user_id = auth.uid(), decision_at = now(), updated_at = now()
  where id = p_claim_id and status = 'pending';
  if not found then raise exception 'Claim niet gevonden of al beslist'; end if;
end $$;

-- ── 6. Mijn markten (ingelogd) ───────────────────────────────

create or replace function public.mijn_organisaties() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'organisaties', coalesce((
      select jsonb_agg(to_jsonb(o) - 'domein' || jsonb_build_object(
        'markten', coalesce((
          select jsonb_agg(jsonb_build_object('id', l.id, 'titel', l.title, 'plaats', l.city, 'date_start', l.date_start, 'date_end', l.date_end,
            'status', l.status, 'weergaven', org_weergaven(l.id),
            'ik_ga', (select count(*) from listing_interests i where i.listing_id = l.id),
            'favorieten', (select count(*) from favorites f where f.listing_id = l.id)) order by l.date_start)
          from listings l where l.organisator_id = o.id and l.status in ('active', 'cancelled') and coalesce(l.date_end, l.date_start) >= current_date), '[]'::jsonb),
        'geweest', (select count(*) from listings l where l.organisator_id = o.id and coalesce(l.date_end, l.date_start) < current_date)) order by o.naam)
      from organisatoren o join organisator_beheerders b on b.organisator_id = o.id and b.user_id = auth.uid()), '[]'::jsonb),
    'aanvragen', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'titel', l.title, 'plaats', l.city, 'date_start', l.date_start, 'status', c.status, 'reden', c.decision_reason, 'created_at', c.created_at) order by c.created_at desc)
      from listing_claims c join listings l on l.id = c.listing_id
      where c.requested_by_user_id = auth.uid() and (c.status = 'pending' or c.decision_at > now() - interval '30 days') and c.status <> 'approved'), '[]'::jsonb))
$$;

-- Organisator past zijn profiel aan. Alleen bekende velden, met lengtegrenzen.
create or replace function public.organisator_opslaan(p_id bigint, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_fac text[];
  f text;
begin
  if not org_is_beheerder(p_id) then raise exception 'Je beheert deze organisatie niet' using errcode = '42501'; end if;
  if length(trim(coalesce(p->>'naam', ''))) < 2 then raise exception 'Vul de naam van de organisatie in'; end if;
  foreach f in array array['website','facebook','instagram','standplaats_link','logo_url'] loop
    if nullif(trim(coalesce(p->>f, '')), '') is not null and (p->>f) !~* '^https://' then
      raise exception 'Links moeten met https:// beginnen (%)', f;
    end if;
  end loop;
  select coalesce(array_agg(x), '{}') into v_fac from jsonb_array_elements_text(coalesce(p->'faciliteiten', '[]'::jsonb)) x
  where x in ('parkeren','toilet','eten','overdekt','pin','rolstoel','honden','kinderen','gratis');
  update organisatoren set
    naam = left(trim(p->>'naam'), 80),
    website = nullif(left(trim(coalesce(p->>'website','')), 200), ''),
    email = nullif(left(trim(coalesce(p->>'email','')), 120), ''),
    telefoon = nullif(left(trim(coalesce(p->>'telefoon','')), 30), ''),
    facebook = nullif(left(trim(coalesce(p->>'facebook','')), 200), ''),
    instagram = nullif(left(trim(coalesce(p->>'instagram','')), 200), ''),
    over = nullif(left(trim(coalesce(p->>'over','')), 1500), ''),
    regio = nullif(left(trim(coalesce(p->>'regio','')), 80), ''),
    logo_url = nullif(left(trim(coalesce(p->>'logo_url','')), 400), ''),
    entree = nullif(left(trim(coalesce(p->>'entree','')), 120), ''),
    openingstijden = nullif(left(trim(coalesce(p->>'openingstijden','')), 120), ''),
    standplaats = nullif(left(trim(coalesce(p->>'standplaats','')), 600), ''),
    standplaats_link = nullif(left(trim(coalesce(p->>'standplaats_link','')), 200), ''),
    regels = nullif(left(trim(coalesce(p->>'regels','')), 800), ''),
    faciliteiten = v_fac,
    updated_at = now()
  where id = p_id;
  perform sh_meld_bot('organisator_gewijzigd', jsonb_build_object('id', p_id));
  return jsonb_build_object('ok', true, 'slug', (select slug from organisatoren where id = p_id));
end $$;

-- Organisator zet een eigen markt op "gaat niet door" of weer aan.
create or replace function public.markt_status_zet(p_listing_id uuid, p_gaat_door boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update listings set status = case when p_gaat_door then 'active' else 'cancelled' end, updated_at = now()
  where id = p_listing_id and organisator_id is not null and org_is_beheerder(organisator_id)
    and status in ('active', 'cancelled') and coalesce(date_end, date_start) >= current_date;
  return found;
end $$;

-- ── 7. Openbare organisatorpagina ────────────────────────────

create or replace function public.get_organisator_publiek(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(o) - 'domein' - 'status' - 'created_at' || jsonb_build_object(
    'markten', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'titel', l.title, 'plaats', l.city, 'date_start', l.date_start, 'date_end', l.date_end,
        'tijd_van', l.time_start, 'tijd_tot', l.time_end, 'soort', l.category, 'subtype', l.event_subtype, 'gaat_niet_door', l.status = 'cancelled') order by l.date_start)
      from listings l where l.organisator_id = o.id and l.status in ('active', 'cancelled') and coalesce(l.date_end, l.date_start) >= current_date), '[]'::jsonb),
    'plaatsen', (select count(distinct city) from listings l where l.organisator_id = o.id and l.status = 'active'),
    'geweest', (select count(*) from listings l where l.organisator_id = o.id and coalesce(l.date_end, l.date_start) < current_date))
  from organisatoren o
  where o.slug = p_slug and o.status = 'actief' and exists (select 1 from organisator_beheerders b where b.organisator_id = o.id)
$$;

-- Voor de nachtelijke build (sitemap): alle zichtbare organisatoren.
create or replace function public.get_organisatoren_publiek() returns table(slug text, naam text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.slug, o.naam, o.updated_at from organisatoren o
  where o.status = 'actief' and exists (select 1 from organisator_beheerders b where b.organisator_id = o.id)
$$;

-- ── 8. Rechten ───────────────────────────────────────────────

revoke all on function public.org_is_beheerder(bigint), public.org_weergaven(uuid), public.claim_toekennen(bigint, uuid),
  public.markt_claimen(uuid, text, text, text, text), public.mijn_organisaties(), public.organisator_opslaan(bigint, jsonb),
  public.markt_status_zet(uuid, boolean), public.markt_organisator_info(uuid), public.get_organisator_publiek(text),
  public.get_organisatoren_publiek(), public.decide_listing_claim(bigint, text, text) from public, anon, authenticated;

grant execute on function public.markt_organisator_info(uuid), public.get_organisator_publiek(text), public.get_organisatoren_publiek() to anon, authenticated;
grant execute on function public.markt_claimen(uuid, text, text, text, text), public.mijn_organisaties(),
  public.organisator_opslaan(bigint, jsonb), public.markt_status_zet(uuid, boolean), public.decide_listing_claim(bigint, text, text) to authenticated;
grant execute on function public.claim_toekennen(bigint, uuid) to service_role;

-- 22 dec 2026: het organisatorbordje in het kaartje op de kaart. Eén lichte lijst
-- (alleen komende markten van een goedgekeurde, beheerde organisator), 10 min bewaard in de browser.
create or replace function public.get_organisator_bordjes()
returns table (listing_id uuid, slug text, naam text, logo_url text)
language sql stable security definer set search_path = public as $$
  select l.id, o.slug, o.naam, o.logo_url
  from organisatoren o join listings l on l.organisator_id = o.id
  where o.status = 'actief' and l.status in ('active', 'cancelled') and coalesce(l.date_end, l.date_start) >= current_date
    and exists (select 1 from organisator_beheerders b where b.organisator_id = o.id)
  limit 2000
$$;
revoke all on function public.get_organisator_bordjes() from public;
grant execute on function public.get_organisator_bordjes() to anon, authenticated;
