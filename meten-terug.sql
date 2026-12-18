-- Draait meten.sql volledig terug. LET OP: gooit de verzamelde cijfers weg.
-- Alleen stoppen met meten? Zet dan app_config 'meet_aan' op 'nee'.
select cron.unschedule(jobname) from cron.job where jobname in ('meet-verwerk', 'meet-opruimen');
drop function if exists public.meet_dashboard(date, date, text, text), public.meet_objecten(text[]), public.meet_opruimen(), public.meet_verwerk(), public.meet_ontvang(jsonb);
drop table if exists public.meet_uur_dag, public.meet_gebruik_dag, public.meet_bezoek_dag, public.meet_object_dag, public.meet_inbox, public.meet_catalogus;
delete from public.app_config where key in ('meet_aan', 'meet_max_per_uur');
