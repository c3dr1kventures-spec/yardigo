-- 22 dec 2026: een icoontje ("speldje") bij je profielfoto, voor organisatoren,
-- standhouders en gewone bezoekers. Vaste lijst, zelfde als site/speldje.js.
-- Terugdraaien: get_standhouder_publiek en markt_organisator_info uit standhouders.sql /
-- organisatoren.sql terugzetten; de kolommen kunnen blijven staan.
alter table public.organisatoren add column if not exists speldje text;
alter table public.standhouders  add column if not exists speldje text;
alter table public.profiles      add column if not exists speldje text;

-- p_soort: organisator (p_id = organisatie), kraam of bezoeker. Leeg speldje = weghalen.
create or replace function public.speldje_zet(p_soort text, p_speldje text, p_id bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v text := nullif(p_speldje, ''); n int;
begin
  if uid is null then raise exception 'login vereist' using errcode = '42501'; end if;
  if v is not null and v not in ('bordje','luifel','pin','slinger','pootje','lampje','koffer','bloem','hart','ster','kopje','boek','plaat','knoop','tas','fiets','loep','kaart') then
    raise exception 'ongeldig icoontje';
  end if;
  if p_soort = 'organisator' then
    if p_id is null or not coalesce(org_is_beheerder(p_id), false) then raise exception 'Je beheert deze organisatie niet' using errcode = '42501'; end if;
    update organisatoren set speldje = v, updated_at = now() where id = p_id;
  elsif p_soort = 'kraam' then
    update standhouders set speldje = v, updated_at = now() where user_id = uid and status <> 'geblokkeerd';
  elsif p_soort = 'bezoeker' then
    insert into profiles (id, speldje) values (uid, v) on conflict (id) do update set speldje = excluded.speldje;
  else raise exception 'ongeldige soort'; end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'niet gevonden'; end if;
  return v;
end $$;
revoke all on function public.speldje_zet(text, text, bigint) from public, anon;
grant execute on function public.speldje_zet(text, text, bigint) to authenticated;

create or replace function public.mijn_speldje() returns text
language sql stable security definer set search_path = public as $$ select speldje from profiles where id = auth.uid() $$;
revoke all on function public.mijn_speldje() from public, anon;
grant execute on function public.mijn_speldje() to authenticated;
