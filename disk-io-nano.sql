-- YardiGo – Disk IO-budget op Nano (29 nov 2026)
--
-- Oorzaak: de Nano-server (0,4 GB RAM) swapt; elk aangeraakt blok kost dan
-- schijf-IO. Deze maatregelen verminderen het werk, lossen het swappen niet op
-- (daarvoor: Pro + Micro).
-- Toegepast in productie op 29 nov 2026. Vervangt de functie uit seo-provincies.sql.

-- 1. KNN-index voor "dichtstbijzijnde plaats" (was ~170k buffers per aanroep).
create index if not exists plaatsen_punt on public.plaatsen using gist (point(lng, lat));

-- 2. get_listings_seo(): tweede lateral via KNN. Uitkomst voor alle 1984
--    actieve listings identiek getest; buffers 177k -> 11,6k.
--    (Volledige definitie: zie pg_get_functiondef in productie; alleen de
--    tweede lateral is veranderd:)
--   left join lateral (
--     select q.cc, q.provincie from (
--       select p.cc, p.provincie, p.lat, p.lng, point(p.lng, p.lat) <-> point(l.longitude, l.latitude) afst
--       from plaatsen p
--       where (m.cc is null or m.provincie is null) and l.latitude is not null
--       order by point(p.lng, p.lat) <-> point(l.longitude, l.latitude)
--       limit 50
--     ) q
--     where q.lat between l.latitude - 0.2 and l.latitude + 0.2
--       and q.lng between l.longitude - 0.3 and l.longitude + 0.3
--     order by q.afst
--     limit 1
--   ) d on true

-- 3. Cron minder vaak / gespreid; log opruimen.
select cron.alter_job((select jobid from cron.job where jobname = 'notif-nearby'),            schedule := '0,20,40 * * * *');
select cron.alter_job((select jobid from cron.job where jobname = 'notif-favorites'),         schedule := '7,27,47 * * * *');
select cron.alter_job((select jobid from cron.job where jobname = 'notif-category-direct'),   schedule := '14,34,54 * * * *');
select cron.alter_job((select jobid from cron.job where jobname = 'yardigo-locatie-controle'), schedule := '7 */3 * * *');
select cron.schedule('cron-log-opruimen', '55 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
