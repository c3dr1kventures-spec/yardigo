-- 22 dec 2026: achtergrondtaken starten alleen nog als er iets te doen is.
-- Meldingstaken: alleen als er minstens één toestel is aangemeld.
-- plek-meldingen: alleen als er een ongemelde aanmelding, check of bijdrage is.
-- Terugdraaien: het deel vanaf " where exists" uit cron.job.command halen (cron.alter_job).
do $$
declare j record; c text;
begin
  for j in select jobid, jobname, command from cron.job
           where jobname in ('notif-nearby','notif-category-direct','notif-favorites','notif-morning-route','yardigo-plek-meldingen')
             and command !~* 'where exists'
  loop
    c := regexp_replace(j.command, ';\s*$', '');
    if j.jobname = 'yardigo-plek-meldingen' then
      c := c || ' where exists (select 1 from public.plek_meldingen where gemeld_at is null)'
             || ' or exists (select 1 from public.plek_checks where klopt = false and gemeld_at is null)'
             || ' or exists (select 1 from public.plek_bijdragen where status = ''controleren'' and gemeld_at is null)';
    else
      c := c || ' where exists (select 1 from public.device_tokens) or exists (select 1 from public.push_subscriptions)';
    end if;
    perform cron.alter_job(job_id := j.jobid, command := c || ';');
  end loop;
end $$;
