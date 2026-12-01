-- YardiGo – "Klopt dit nog?" op de detailpagina van een vaste plek (/plek, 1 dec 2026)
--
-- Bezoekers zeggen per plek "ja, klopt" of "nee, klopt niet" (met korte
-- toelichting). De pagina toont "Laatst gecheckt op …". Elk "nee" gaat via de
-- edge function plek-meldingen naar Telegram en staat in /admin (tab Plekken).
-- Geen account, geen IP of ander id: alleen de plek, het antwoord en de tijd.
-- plek_id is het id op de kaart: 'p…' (osm_plekken), 'w…' (winkels), 'm…' (plek_meldingen).

create table if not exists public.plek_checks (
  id          bigint generated always as identity primary key,
  plek_id     text not null check (plek_id ~ '^[pwm][0-9]{1,12}$'),
  laag        text not null check (laag in ('weekmarkt', 'boer', 'ruilkast', 'kringloop')),
  klopt       boolean not null,
  wat         text,                        -- bij nee: wat klopt er niet (intern)
  afgehandeld boolean not null default false,
  gemeld_at   timestamptz,                 -- Telegram-melding verstuurd (alleen bij nee)
  created_at  timestamptz not null default now()
);
create index if not exists plek_checks_plek on public.plek_checks (plek_id, created_at desc);
create index if not exists plek_checks_open on public.plek_checks (created_at) where not klopt and not afgehandeld;

alter table public.plek_checks enable row level security;
-- Geen policies: alleen service role (edge function) en de RPC's hieronder.
revoke all on public.plek_checks from anon, authenticated;

-- Check doorgeven. Limieten tegen spam: 10 per plek per dag, 300 per uur in totaal.
create or replace function public.plek_check(p_plek text, p_laag text, p_klopt boolean, p_wat text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_plek is null or p_plek !~ '^[pwm][0-9]{1,12}$' or p_laag is null or p_laag not in ('weekmarkt', 'boer', 'ruilkast', 'kringloop') or p_klopt is null then
    return jsonb_build_object('ok', false, 'fout', 'ongeldige plek');
  end if;
  if (select count(*) from plek_checks where plek_id = p_plek and created_at > now() - interval '1 day') >= 10
     or (select count(*) from plek_checks where created_at > now() - interval '1 hour') >= 300 then
    return jsonb_build_object('ok', false, 'fout', 'even te druk, probeer het later opnieuw');
  end if;
  insert into plek_checks (plek_id, laag, klopt, wat)
  values (p_plek, p_laag, p_klopt, case when not p_klopt then left(nullif(trim(p_wat), ''), 300) end);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.plek_check(text, text, boolean, text) from public;
grant execute on function public.plek_check(text, text, boolean, text) to anon, authenticated;

-- Voor de detailpagina: wanneer voor het laatst bevestigd, en hoeveel ja/nee in 90 dagen.
create or replace function public.get_plek_check(p_plek text)
returns table (laatst_ja timestamptz, ja_90 integer, nee_90 integer)
language sql stable security definer set search_path = public as $$
  select max(created_at) filter (where klopt),
         (count(*) filter (where klopt and created_at > now() - interval '90 days'))::int,
         (count(*) filter (where not klopt and created_at > now() - interval '90 days'))::int
  from public.plek_checks where plek_id = p_plek;
$$;
revoke all on function public.get_plek_check(text) from public;
grant execute on function public.get_plek_check(text) to anon, authenticated;

-- Admin: alle "nee"-checks, open eerst.
create or replace function public.admin_plek_checks()
returns setof public.plek_checks
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admin required';
  end if;
  return query select * from public.plek_checks where not klopt order by afgehandeld, created_at desc limit 300;
end $$;
revoke all on function public.admin_plek_checks() from public, anon;
grant execute on function public.admin_plek_checks() to authenticated;

-- Admin: "nee" afhandelen (de fout is aangepast of klopt toch).
create or replace function public.admin_plek_check_af(p_id bigint)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admin required';
  end if;
  update public.plek_checks set afgehandeld = true where id = p_id;
end $$;
revoke all on function public.admin_plek_check_af(bigint) from public, anon;
grant execute on function public.admin_plek_check_af(bigint) to authenticated;
