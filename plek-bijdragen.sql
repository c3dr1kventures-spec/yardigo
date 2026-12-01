-- YardiGo – foto's en tips van bezoekers op de detailpagina van een vaste plek (/plek)
--
-- Bezoekers (zonder account) voegen een foto of een korte tip toe. Alles loopt
-- via de edge function plek-bijdrage (service role):
--   1. AI-check (Claude Haiku): geen herkenbare mensen, kentekens of woonhuizen,
--      past bij de plek, niets ongepasts. Afgekeurd: de foto wordt niet bewaard.
--   2. Goedgekeurd door de AI: foto in de privé-bucket plek-fotos-controle,
--      status 'controleren', melding via Telegram (plek-meldingen, cron).
--   3. Christian keurt goed in /admin: foto gaat naar de publieke bucket plek-fotos.
--      Afwijzen of verbergen wist de foto en de tekst (alleen de rij blijft, voor de limieten).
-- EXIF (o.a. GPS) wordt in de browser (canvas) én in de function verwijderd.
-- Geen IP of ander id van de bezoeker.

create table if not exists public.plek_bijdragen (
  id          bigint generated always as identity primary key,
  plek_id     text not null check (plek_id ~ '^[pwm][0-9]{1,12}$'),
  laag        text not null check (laag in ('weekmarkt', 'boer', 'ruilkast', 'kringloop')),
  soort       text not null check (soort in ('foto', 'tip')),
  tekst       text check (char_length(tekst) <= 500),   -- tip, of bijschrift bij een foto
  pad         text,                                       -- foto: '<plek_id>/<hex>' (+ '.jpg' en '_k.jpg')
  status      text not null default 'controleren'
              check (status in ('controleren', 'actief', 'afgewezen', 'verborgen')),
  ai_reden    text,                                       -- waarom de AI afkeurde (of 'ai-fout')
  gemeld_at   timestamptz,                                -- Telegram-melding verstuurd
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Afgewezen of verborgen: geen inhoud meer bewaren (tekst en pad leeg, foto gewist).
  check (status in ('afgewezen', 'verborgen') or (soort = 'foto' and pad is not null) or (soort = 'tip' and tekst is not null))
);
create index if not exists plek_bijdragen_plek on public.plek_bijdragen (plek_id, created_at desc) where status = 'actief';
create index if not exists plek_bijdragen_open on public.plek_bijdragen (created_at) where status = 'controleren';
create index if not exists plek_bijdragen_tijd on public.plek_bijdragen (created_at);

alter table public.plek_bijdragen enable row level security;
-- Geen policies: alleen service role (edge function) en de RPC hieronder.
revoke all on public.plek_bijdragen from anon, authenticated;

create or replace function public.plek_bijdragen_touch() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists plek_bijdragen_touch on public.plek_bijdragen;
create trigger plek_bijdragen_touch before update on public.plek_bijdragen
  for each row execute function public.plek_bijdragen_touch();

-- Voor de detailpagina: goedgekeurde foto's en tips, nieuwste eerst.
create or replace function public.get_plek_bijdragen(p_plek text)
returns table (id bigint, soort text, tekst text, pad text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, b.soort, b.tekst, b.pad, b.created_at
  from public.plek_bijdragen b
  where b.plek_id = p_plek and b.status = 'actief'
  order by b.created_at desc
  limit 40;
$$;
revoke all on function public.get_plek_bijdragen(text) from public;
grant execute on function public.get_plek_bijdragen(text) to anon, authenticated;

-- Opslag. plek-fotos is publiek (alleen goedgekeurde foto's), plek-fotos-controle
-- is privé (wachten op Christian). Geen storage-policies: alleen de service role
-- schrijft; zonder select-policy kan niemand de buckets oplijsten.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plek-fotos', 'plek-fotos', true, 1048576, array['image/jpeg']),
       ('plek-fotos-controle', 'plek-fotos-controle', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;
