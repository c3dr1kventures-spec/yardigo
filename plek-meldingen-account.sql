-- YardiGo – vindplek-meldingen koppelen aan het account (7 dec 2026).
-- Wie ingelogd een vindplek aanmeldt op /aanmelden, ziet die melding terug op
-- /account ("Mijn vindplekken"). Zonder account blijft melden gewoon mogelijk.

alter table public.plek_meldingen
  add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists plek_meldingen_user on public.plek_meldingen (user_id) where user_id is not null;

create or replace function public.plek_melden(p_soort text, p_naam text, p_plaats text, p_adres text, p_land text, p_open text, p_website text, p_email text, p_opmerking text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
  insert into plek_meldingen (soort, naam, plaats, adres, land, openingstijden, website, contact_email, opmerking, user_id)
  values (p_soort, left(nullif(trim(p_naam), ''), 80), left(trim(p_plaats), 60), left(nullif(trim(p_adres), ''), 120),
          case when upper(p_land) in ('NL', 'BE', 'DE') then upper(p_land) else 'NL' end,
          left(nullif(trim(p_open), ''), 160),
          case when p_website ~* '^https?://' then left(trim(p_website), 200) end,
          left(trim(p_email), 120), left(nullif(trim(p_opmerking), ''), 500),
          auth.uid())
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $function$;

-- Eigen meldingen (alleen ingelogd).
create or replace function public.mijn_plek_meldingen()
 returns table (id bigint, soort text, naam text, plaats text, status text, created_at timestamptz)
 language sql
 stable
 security definer
 set search_path to 'public'
as $$
  select id, soort, naam, plaats, status, created_at
  from plek_meldingen
  where user_id = auth.uid() and auth.uid() is not null
  order by created_at desc
  limit 50
$$;
revoke all on function public.mijn_plek_meldingen() from public, anon;
grant execute on function public.mijn_plek_meldingen() to authenticated;
