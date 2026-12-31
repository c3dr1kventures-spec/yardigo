// /admin, startpagina: echte pagina met de echte SQL (PGlite) en verzonnen gegevens.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { browser, server, BASIS } from './browser-hulp.mjs';
import { alsGebruiker, ADMIN, GEWOON } from './omgeving.mjs';

const FOTO = process.env.FOTO;   // map voor schermafdrukken (optioneel)
const lees = (f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const L = (n) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;

const db = await PGlite.create();
after(async () => { await browser.close(); server.close(); await db.close(); });
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select 'authenticated' $$;
  create table auth.users (id uuid primary key default gen_random_uuid(), created_at timestamptz);
  create table profiles (id uuid primary key, is_admin boolean, display_name text, username text, city text, created_at timestamptz);
  create function is_yg_admin(uid uuid) returns boolean language sql stable security definer as $$ select coalesce((select is_admin from public.profiles where id = uid), false) $$;
  create table listings (id uuid primary key default gen_random_uuid(), title text, city text, status text default 'active', date_start date, placed_by text, neighborhood_group_id text, created_at timestamptz default now());
  create table page_views (id bigserial primary key, path text, session_id text, created_at timestamptz);
  create index on page_views (created_at desc);
  create table analytics_schatting (dag date primary key, weergaven int, bezoekers int);
  create table listing_reports (id bigserial primary key, listing_id uuid, reason text, note text, status text default 'open', created_at timestamptz default now());
  create table standhouders (id uuid primary key default gen_random_uuid(), naam text, slug text, plaats text, omschrijving text, status text, gemeld_at timestamptz, created_at timestamptz default now());
  create table standhouder_deelnames (id bigserial primary key, standhouder_id uuid, listing_id uuid);
  create table standhouder_meldingen (id bigserial primary key, deelname_id bigint, reden text, status text default 'open', created_at timestamptz default now());
  create table plek_checks (id bigserial primary key, plek_id text, laag text, klopt boolean, wat text, afgehandeld boolean default false, created_at timestamptz default now());
  create table listing_claims (id bigserial primary key, listing_id uuid, organizer_name text, status text, created_at timestamptz default now());
  create table plek_meldingen (id bigserial primary key, naam text, plaats text, soort text, status text, opmerking text, created_at timestamptz default now());
  create table plek_bijdragen (id bigserial primary key, plek_id text, laag text, soort text, status text, created_at timestamptz default now());
  create table oliebollen_kramen (id bigserial primary key, naam text, plaats text, status text, bron text, voorstel jsonb, created_at timestamptz default now());
  create table pending_events (id bigserial primary key, status text, date_start date);
  create table error_logs (id bigserial primary key, created_at timestamptz default now());

  insert into auth.users values ('${ADMIN}', now() - interval '300 days'), ('${GEWOON}', now() - interval '2 days');
  insert into auth.users (created_at) select now() - (n || ' days')::interval from generate_series(20, 40) n;
  insert into profiles values ('${ADMIN}', true, 'Beheer', null, null, now()), ('${GEWOON}', false, '<img src=x onerror=alert(1)>', null, 'Ede', now());
  insert into page_views (path, session_id, created_at)
    select (array['/', '/v/a', '/app', '/kaart'])[1 + n % 4], 's' || (n * 7 % 900), now() - (random() * 45 || ' days')::interval from generate_series(1, 4000) n;
  insert into page_views (path, session_id, created_at) select '/', 'nu' || (n % 3), now() - interval '5 minutes' from generate_series(1, 8) n;
  insert into analytics_schatting select (now() at time zone 'Europe/Amsterdam')::date - n, 100 + n * 9, 90 from generate_series(3, 12) n;
`);
await db.exec(lees('admin-start-terug.sql'));
const wat = async (f) => alsGebruiker(db, ADMIN, `select * from ${f}() order by 1, 2`);
const oud = { summary: await wat('analytics_summary'), gezond: await wat('analytics_gezondheid') };
await db.exec(lees('admin-start.sql'));
const start = async () => (await alsGebruiker(db, ADMIN, 'select admin_start() d'))[0].d;

async function admin(breed, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: breed, height: breed < 500 ? 812 : 900 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), fouten = [], calls = [];
  p.on('pageerror', (e) => fouten.push(e.message));
  p.on('dialog', (d) => { fouten.push('dialog: ' + d.message()); d.dismiss(); });
  await ctx.route('**/*.supabase.co/**', async (r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, naam = new URL(r.request().url()).pathname.replace(/^\/(rest\/v1\/)?(rpc\/)?/, '');
    if (r.request().method() === 'OPTIONS') return r.fulfill({ headers: cors });
    calls.push(naam);
    const fout = (e) => r.fulfill({ status: 400, headers: cors, json: { message: e.message, code: e.code } });
    if (extra.stuk && extra.stuk.includes(naam)) return fout({ message: 'nagemaakte fout' });
    try {
      if (naam === 'admin_start') return r.fulfill({ headers: cors, json: await start() });
      if (naam === 'admin_melding_af') { const a = r.request().postDataJSON(); return r.fulfill({ headers: cors, json: (await alsGebruiker(db, ADMIN, 'select admin_melding_af($1, $2) d', [a.p_soort, a.p_id]))[0].d }); }
      if (naam === 'admin_listings') return r.fulfill({ headers: cors, json: (await db.query('select * from listings order by created_at desc')).rows });
      if (naam === 'admin_list_users') return r.fulfill({ headers: cors, json: (await db.query('select p.*, u.created_at from profiles p join auth.users u using (id)')).rows });
    } catch (e) { return fout(e); }
    return r.fulfill({ headers: cors, json: [] });
  });
  await p.goto(BASIS + '/admin.html');
  await p.evaluate(() => { currentAdmin = { email: 'test' }; showApp(); });
  await p.waitForFunction(() => !document.querySelector('#tab-start .spinner'));
  await p.waitForTimeout(200);
  return { ctx, p, fouten, calls };
}

test('analytics_summary en analytics_gezondheid geven precies dezelfde uitkomst als eerst', async () => {
  assert.deepEqual(await wat('analytics_summary'), oud.summary);
  assert.deepEqual(await wat('analytics_gezondheid'), oud.gezond);
  assert.ok(Number(oud.summary[0].views_30d) > 1000);
  // En als een bron stilvalt en gisteren leeg is: allebei dezelfde waarschuwingen.
  await db.exec(`create table bewaar as select * from page_views; delete from page_views where created_at > now() - interval '50 hours'`);
  const nieuw = [await wat('analytics_summary'), await wat('analytics_gezondheid')];
  await db.exec(lees('admin-start-terug.sql'));
  assert.deepEqual([await wat('analytics_summary'), await wat('analytics_gezondheid')], nieuw);
  assert.ok(nieuw[1].length >= 2);
  await db.exec(lees('admin-start.sql') + '; truncate page_views; insert into page_views select * from bewaar; drop table bewaar');
});

test('alleen de beheerder mag erbij', async () => {
  for (const sql of ['select admin_start()', `select admin_melding_af('verkoop', 1)`]) {
    await assert.rejects(alsGebruiker(db, GEWOON, sql), /forbidden/);
    await assert.rejects(alsGebruiker(db, null, sql), /forbidden/);
    await assert.rejects(alsGebruiker(db, null, sql, [], 'anon'), /permission denied/);
  }
});

test('leeg: rustige pagina, en bij het openen alleen de lichte aanroepen', async () => {
  const s = await admin(390);
  assert.match(await s.p.textContent('#st-balk'), /Geen open meldingen/);
  assert.deepEqual([...new Set(s.calls)].sort(), ['admin_start', 'analytics_gezondheid']);
  assert.deepEqual(s.fouten, []); await s.ctx.close();
});

test('cijfers, meldingen, afvinken en de rest pas bij openen', async () => {
  await db.exec(`
    insert into listings (id, title, city, date_start, placed_by, created_at) values
      ('${L(1)}', 'Rommelmarkt Voorbeeldplein', 'Ede', current_date + 5, 'yardigo', now()), ('${L(2)}', 'Garagesale <b>Testlaan</b>', 'Gent', current_date + 9, 'user', now() - interval '3 hours');
    insert into listings (title, city, date_start, placed_by, created_at, neighborhood_group_id) select 'Route ' || n, 'Zwolle', current_date + 20, 'yardigo', now() - interval '2 days', 'groep' from generate_series(1, 6) n;
    insert into listings (title, city, date_start, placed_by, created_at) select 'Voorbeeldmarkt ' || n, 'Assen', current_date + n, 'yardigo', now() - interval '20 days' from generate_series(1, 31) n;
    insert into listings (title, date_start, created_at) values ('Al geweest', current_date - 3, now() - interval '30 days');
    insert into listing_reports (listing_id, reason, note, created_at) values ('${L(1)}', 'Gaat niet door', 'Stond op het bord <script>alert(1)</script>', now() - interval '2 hours');
    insert into listing_reports (listing_id, reason, status) values ('${L(1)}', 'Oud', 'opgelost');
    insert into standhouders (naam, slug, plaats, omschrijving, status, created_at) values ('Snoepkraam Voorbeeld', 'snoep', 'Ede', 'Ouderwets schepsnoep', 'wacht', now() - interval '5 hours');
    insert into standhouder_deelnames (standhouder_id, listing_id) select id, '${L(1)}' from standhouders;
    insert into standhouder_meldingen (deelname_id, reden, created_at) values (1, 'Staat hier niet', now() - interval '1 day');
    insert into listing_claims (listing_id, organizer_name, status, created_at) values ('${L(1)}', 'Voorbeeld Markten', 'pending', now() - interval '20 minutes');
    insert into plek_checks (plek_id, laag, klopt, wat, created_at) values ('p12', 'weekmarkt', false, 'Is op vrijdag, niet op zaterdag', now() - interval '3 days');
    insert into plek_meldingen (naam, plaats, soort, status, created_at) values ('Boekenkastje Dorpsstraat', 'Epe', 'minibieb', 'controleren', now() - interval '4 days');
    insert into plek_meldingen (naam, plaats, soort, status, opmerking) values ('Botvondst', 'Epe', 'kringloop', 'controleren', 'Vintage · Gevonden door de bot · bron: x');
    insert into plek_bijdragen (plek_id, laag, soort, status, created_at) values ('p12', 'weekmarkt', 'foto', 'controleren', now() - interval '6 days');
    insert into pending_events (status, date_start) select 'nieuw', current_date + 3 from generate_series(1, 12);
    insert into oliebollen_kramen (naam, status, bron) values ('Kraam', 'controleren', 'gemeenteblad');
  `);
  const d = await start();
  assert.equal(d.komend, 2 + 1 + 31); assert.equal(d.verkopen.week, 3); assert.equal(d.verkopen.week_zelf, 1); assert.equal(d.accounts.week, 1); assert.equal(d.actief_nu >= 3, true);
  assert.equal(d.dagen.length, 14); assert.equal(d.meldingen.length, 7); assert.equal(d.werk.gevonden, 12); assert.equal(d.werk.oliebollen, 1); assert.equal(d.werk.plekken, 1);
  const sum = (await wat('analytics_summary'))[0]; assert.equal(d.dagen[13].w, Number(sum.views_today));

  for (const breed of [390, 1280]) {
    const s = await admin(breed), t = await s.p.innerText('#tab-start');
    assert.match(t, /34/); assert.match(await s.p.textContent('#st-balk'), /7 open meldingen/);
    assert.equal(await s.p.locator('#st-meldingen .st-rij').count(), 7); assert.equal(await s.p.locator('#st-dagen .bar-col').count(), 14);
    assert.equal(await s.p.locator('#tab-start script, #tab-start b, #tab-start img').count(), 0, 'tekst van bezoekers is geen html');
    assert.ok(await s.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pagina schuift opzij');
    if (FOTO) await s.p.screenshot({ path: `${FOTO}/start-${breed}.png`, fullPage: true });
    assert.ok(!s.calls.includes('admin_listings') && !s.calls.includes('admin_list_users'));
    if (breed === 1280) {
      // Onderdelen openen: dan pas ophalen, en maar één keer.
      const tel = (n) => s.calls.filter((c) => c === n).length;
      await s.p.click('.nav-tab[data-tab="users"]'); await s.p.waitForFunction(() => /Beheer/.test(document.getElementById('users-table-body').textContent));
      assert.equal(await s.p.locator('#users-table-body img').count(), 0);
      await s.p.click('.nav-tab[data-tab="listings"]'); await s.p.waitForFunction(() => /Voorbeeldplein/.test(document.getElementById('listings-table-body').textContent));
      await s.p.click('#nav-meer'); await s.p.click('.nav-tab[data-tab="dashboard"]'); await s.p.waitForFunction(() => /Totaal verkopen/i.test(document.getElementById('stat-grid').textContent));
      assert.equal(tel('admin_listings'), 1); assert.equal(tel('admin_list_users'), 1);
      for (const x of ['moderation', 'photos', 'settings', 'reviews', 'curated', 'errors', 'plekken', 'oliebollen', 'analytics', 'buurt', 'reminders', 'guestbook', 'broadcast', 'log']) {   // Interesse en Dekking zijn niet gewijzigd en hebben eigen gegevens nodig
        await s.p.evaluate((n) => switchTab(n), x); await s.p.waitForTimeout(120); }
      assert.equal(tel('admin_listings'), 1);
    } else {
      // Afvinken vanaf de telefoon.
      await s.p.locator('#st-meldingen .st-rij', { hasText: 'Gaat niet door' }).getByRole('button', { name: /Afgehandeld/ }).click();
      await s.p.waitForFunction(() => document.querySelectorAll('#st-meldingen .st-rij').length === 6);
      assert.equal((await db.query(`select status from listing_reports where reason = 'Gaat niet door'`)).rows[0].status, 'opgelost');
      await db.exec(`update listing_reports set status = 'open' where reason = 'Gaat niet door'`);
    }
    assert.deepEqual(s.fouten, []); await s.ctx.close();
  }
});

test('ophalen mislukt: duidelijke tekst met een knop, geen nullen', async () => {
  const s = await admin(390, { stuk: ['admin_start', 'admin_listings'] });
  assert.match(await s.p.innerText('#tab-start'), /niet gelukt/); assert.equal(await s.p.locator('#st-balk button').count(), 1);
  await s.p.evaluate(() => switchTab('listings')); await s.p.waitForFunction(() => /niet gelukt/.test(document.getElementById('listings-table-body').textContent));
  assert.deepEqual(s.fouten, []); await s.ctx.close();
});
