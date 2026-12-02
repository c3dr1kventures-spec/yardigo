-- Extra rijen voor het kaartbestand lagen/kringloop.json (alleen de build leest
-- ze, met SEO_BUILD_KEY). Inhoud staat alleen in de database, niet in git.
create table if not exists public.lokvogels (
  id bigint primary key,
  naam text not null, soort text not null, straat text, huisnummer text, postcode text,
  plaats text, land text, latitude double precision not null, longitude double precision not null,
  openingstijden text, website text, aangemaakt timestamptz not null default now()
);
alter table public.lokvogels enable row level security;
revoke all on table public.lokvogels from anon, authenticated;

create or replace function public.get_lokvogels_build(p_sleutel text)
returns table(id bigint, naam text, soort text, straat text, huisnummer text, postcode text, plaats text, land text,
  latitude double precision, longitude double precision, openingstijden text, website text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if p_sleutel is null or encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex') is distinct from
     (select value from app_config where key = 'seo_build_key_sha256') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query select l.id, l.naam, l.soort, l.straat, l.huisnummer, l.postcode, l.plaats, l.land,
    l.latitude, l.longitude, l.openingstijden, l.website from lokvogels l order by l.id;
end $$;
revoke all on function public.get_lokvogels_build(text) from public;
grant execute on function public.get_lokvogels_build(text) to anon, authenticated;
