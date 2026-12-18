// Kleine Postgres in het geheugen met precies wat meten.sql nodig heeft.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

export const V1 = '11111111-1111-4111-8111-111111111111', V2 = '22222222-2222-4222-8222-222222222222';
export const ADMIN = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', GEWOON = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';

export async function maakDb() {
  const db = await PGlite.create();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema cron;
    grant usage on schema auth to anon, authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table cron.job (jobname text primary key, schedule text, command text);
    create function cron.schedule(a text, b text, c text) returns int language sql as $$ insert into cron.job values (a, b, c) on conflict (jobname) do update set schedule = b; select 1 $$;
    create function cron.unschedule(a text) returns boolean language sql as $$ delete from cron.job where jobname = a; select true $$;
    create table app_config (key text primary key, value text);
    insert into app_config values ('rem_zout', 'testzout');
    create table profiles (id uuid primary key, is_admin boolean);
    insert into profiles values ('${ADMIN}', true), ('${GEWOON}', false);
    create function is_yg_admin(uid uuid) returns boolean language sql stable as $$ select false $$;
    create table listings (id uuid primary key, title text, category text, event_subtype text, city text, date_start date, images text[]);
    insert into listings values ('${V1}', 'Markt Gent', 'rommelmarkt', null, 'Gent', current_date, '{a.jpg}'), ('${V2}', 'Oprit Ede', 'garagesale', null, 'Ede', current_date, '{}');
    create table winkels (id bigint primary key, naam text, plaats text, plaats_afgeleid text, land text); insert into winkels values (5, 'De Kring', 'Ede', null, 'NL');
    create table osm_plekken (id bigint primary key, naam text, soort text, plaats text, plaats_afgeleid text, land text); insert into osm_plekken values (7, null, 'minibieb', null, 'Ede', 'NL');
    create table plek_meldingen (id bigint primary key, naam text, soort text, plaats text, land text);
    create table oliebollen_kramen (id bigint primary key, naam text, plaats text, land text, datum_van date);
  `);
  await db.exec(readFileSync(new URL('../../meten.sql', import.meta.url), 'utf8'));
  await db.exec(`update app_config set value = 'ja' where key = 'meet_aan'`);
  return db;
}

// Doet een aanroep na zoals PostgREST hem doet: als rol anon, met de headers.
export async function stuur(db, p, kop = {}) {
  const h = { origin: 'https://www.yardigo.nl', 'user-agent': UA, 'cf-connecting-ip': '10.0.0.1', 'cf-ipcountry': 'NL', ...kop };
  await db.transaction(async (tx) => {
    await tx.query(`select set_config('request.headers', $1, true)`, [JSON.stringify(h)]);
    await tx.exec('set local role anon');
    await tx.query('select public.meet_ontvang($1::jsonb)', [JSON.stringify(p)]);
  });
}
let teller = 0;
export const pakket = (g, extra = {}) => ({ v: 1, batch: crypto.randomUUID(), bezoek: 'bezoek-test-' + String(++teller).padStart(8, '0'), platform: 'web', bron: '', g, ...extra });
export const rijen = async (db, sql, args) => (await db.query(sql, args)).rows;
export const getal = async (db, sql, args) => Number(Object.values((await db.query(sql, args)).rows[0])[0]);
export async function alsGebruiker(db, uid, sql, args = [], rol = 'authenticated') {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.uid', $1, true)`, [uid || '']);
    await tx.exec(`set local role ${rol}`);
    return (await tx.query(sql, args)).rows;
  });
}
