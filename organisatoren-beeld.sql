-- Organisatoren: logo, omslagfoto, foto's en TikTok (31 dec 2026).
-- Uitgevoerd op 31 dec 2026 (migratie organisatoren_beeld). Voegt alleen kolommen toe en vervangt organisator_opslaan.
-- get_organisator_publiek en mijn_organisaties geven de nieuwe kolommen vanzelf mee (to_jsonb).
-- Terugdraaien: organisator_opslaan uit organisatoren.sql opnieuw uitvoeren; de kolommen mogen blijven staan.

alter table public.organisatoren
  add column if not exists cover_url text,
  add column if not exists fotos text[] not null default '{}',
  add column if not exists tiktok text;

create or replace function public.organisator_opslaan(p_id bigint, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_fac text[];
  f text;
  v_map text := 'https://fwehqudhwzcnkcuypuqw.supabase.co/storage/v1/object/public/listings/' || auth.uid()::text || '/organisator/';
  v_oud organisatoren;
  v_fotos text[];
begin
  if not org_is_beheerder(p_id) then raise exception 'Je beheert deze organisatie niet' using errcode = '42501'; end if;
  if length(trim(coalesce(p->>'naam', ''))) < 2 then raise exception 'Vul de naam van de organisatie in'; end if;
  foreach f in array array['website','facebook','instagram','tiktok','standplaats_link'] loop
    if nullif(trim(coalesce(p->>f, '')), '') is not null and (p->>f) !~* '^https://' then
      raise exception 'Links moeten met https:// beginnen (%)', f;
    end if;
  end loop;
  select coalesce(array_agg(x), '{}') into v_fac from jsonb_array_elements_text(coalesce(p->'faciliteiten', '[]'::jsonb)) x
  where x in ('parkeren','toilet','eten','overdekt','pin','rolstoel','honden','kinderen','gratis');
  -- Beeld: alleen bestanden uit je eigen map, of wat er al stond (een medebeheerder kan het hebben geplaatst).
  select * into v_oud from organisatoren where id = p_id for update;
  select coalesce(array_agg(x order by n), '{}') into v_fotos
  from jsonb_array_elements_text(case when jsonb_typeof(p->'fotos') = 'array' then p->'fotos' else to_jsonb(v_oud.fotos) end) with ordinality as t(x, n)
  where nullif(x, '') is not null;
  if cardinality(v_fotos) > 6 then raise exception 'Maximaal 6 foto''s'; end if;
  foreach f in array v_fotos || array[nullif(p->>'logo_url', ''), nullif(p->>'cover_url', '')] loop
    if f is not null and not coalesce(f = any (v_oud.fotos || array[v_oud.logo_url, v_oud.cover_url]), false)
       and not (left(f, length(v_map)) = v_map and substr(f, length(v_map) + 1) ~ '^[A-Za-z0-9-]+\.jpg$') then
      raise exception 'Deze foto kunnen we niet gebruiken. Kies hem opnieuw.';
    end if;
  end loop;
  update organisatoren set
    naam = left(trim(p->>'naam'), 80),
    website = nullif(left(trim(coalesce(p->>'website','')), 200), ''),
    email = nullif(left(trim(coalesce(p->>'email','')), 120), ''),
    telefoon = nullif(left(trim(coalesce(p->>'telefoon','')), 30), ''),
    facebook = nullif(left(trim(coalesce(p->>'facebook','')), 200), ''),
    instagram = nullif(left(trim(coalesce(p->>'instagram','')), 200), ''),
    over = nullif(left(trim(coalesce(p->>'over','')), 1500), ''),
    regio = nullif(left(trim(coalesce(p->>'regio','')), 80), ''),
    tiktok = case when p ? 'tiktok' then nullif(left(trim(coalesce(p->>'tiktok','')), 200), '') else tiktok end,
    -- Een oude, nog open pagina stuurt deze velden niet mee: dan blijft staan wat er stond.
    logo_url = case when p ? 'logo_url' then nullif(p->>'logo_url', '') else logo_url end,
    cover_url = case when p ? 'cover_url' then nullif(p->>'cover_url', '') else cover_url end,
    fotos = v_fotos,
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
