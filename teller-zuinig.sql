-- Bezoekersteller zuiniger (18 dec 2026). Vervangt track_page_view uit analytics-schema.sql.
-- Draaien: supabase db query --linked -f teller-zuinig.sql   (mag vaker)
-- Terug: de functie uit analytics-schema.sql opnieuw draaien.
-- Verandert alleen nieuwe rijen. Op de server, zodat het ook geldt voor oude
-- app-versies en pagina's in de cache:
--   * yardigo.be en .de tellen niet mee
--   * geen koppeling met een account (p_user_id wordt genegeerd)
--   * het sessienummer wordt per dag omgerekend: niemand is over dagen te volgen
--   * van de verwijzende pagina alleen de site, van het pad niets achter # of ?
--   * de IP-hash heeft een geheim zout (nodig voor scrape_controle)
create or replace function public.track_page_view(
  p_path text, p_session_id text, p_user_id uuid default null,
  p_referrer text default null, p_lang text default null
) returns void
language plpgsql security definer set search_path = public
as $$
declare
  h json; v_ip text; v_zout text; v_pad text; v_sid text; v_ref text;
  v_dag text := to_char(now() at time zone 'Europe/Amsterdam', 'YYYY-MM-DD');
begin
  if p_path is null or length(p_path) = 0 or length(p_path) > 400 then return; end if;
  if p_session_id is null or length(p_session_id) < 8 or length(p_session_id) > 64 then return; end if;

  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  if coalesce(h ->> 'origin', h ->> 'referer', '') ~* '^https?://([a-z0-9-]+\.)*yardigo\.(be|de)(:[0-9]+)?(/|$)' then return; end if;

  select value into v_zout from app_config where key = 'rem_zout';
  if v_zout is null then return; end if;

  v_pad := regexp_replace(p_path, '[?#].*$', '');
  if v_pad = '' then v_pad := '/'; end if;
  v_sid := left(encode(sha256(convert_to(p_session_id || ':' || v_dag || ':' || v_zout, 'UTF8')), 'hex'), 32);
  v_ref := case when p_referrer ~ '^via:[a-z0-9-]{1,30}$' then p_referrer
                else coalesce(substring(p_referrer from '^https?://[^/?#@]+'), '') end;
  v_ip := coalesce(h ->> 'x-forwarded-for', h ->> 'cf-connecting-ip', '');

  -- Hooguit één keer per 30 minuten per bezoek en pagina.
  if exists (select 1 from page_views
             where session_id = v_sid and path = v_pad and created_at > now() - interval '30 minutes') then return; end if;

  insert into page_views (path, session_id, referrer, lang, user_agent, ip_hash)
  values (v_pad, v_sid, left(v_ref, 200), left(coalesce(p_lang, ''), 10), left(coalesce(h ->> 'user-agent', ''), 220),
          case when v_ip <> '' then left(encode(sha256(convert_to(v_ip || ':' || v_dag || ':' || v_zout, 'UTF8')), 'hex'), 32) end);
end $$;
