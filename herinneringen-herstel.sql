-- get_pending_reminders() gaf elke dag een fout: neighborhood_group_id is tekst
-- ('bv-1777…'), de functie beloofde uuid. De edge function gebruikt hem als tekst.
do $do$
declare d text := pg_get_functiondef('public.get_pending_reminders(text)'::regprocedure);
begin
  if d like '%neighborhood_group_id uuid%' then
    drop function public.get_pending_reminders(text);
    execute replace(d, 'neighborhood_group_id uuid', 'neighborhood_group_id text');
  end if;
end $do$;
revoke all on function public.get_pending_reminders(text) from public, anon, authenticated;
grant execute on function public.get_pending_reminders(text) to service_role;
