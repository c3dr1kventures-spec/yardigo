import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb, stuur, pakket, rijen, getal, alsGebruiker, V1, V2, ADMIN, GEWOON } from './omgeving.mjs';

const db = await maakDb();
const leeg = () => db.exec('truncate meet_inbox, meet_object_dag, meet_bezoek_dag, meet_gebruik_dag, meet_uur_dag');
const inbox = () => getal(db, 'select count(*) from meet_inbox');
const obj = async (e, o) => (await rijen(db, 'select sum(bezoeken)::int b, sum(acties)::int a from meet_object_dag where gebeurtenis = $1 and object = $2', [e, o]))[0];
const dash = async (van = 0, tot = 0, dom = null) => (await alsGebruiker(db, ADMIN, `select meet_dashboard(current_date + $1::int, current_date + $2::int, $3) d`, [van, tot, dom]))[0].d;

test('uit = niets opslaan; stand test = alleen testverkeer', async () => {
  await leeg();
  await db.exec(`update app_config set value = 'nee' where key = 'meet_aan'`);
  await stuur(db, pakket([{ e: 'map_used' }])); assert.equal(await inbox(), 0);
  await db.exec(`update app_config set value = 'test' where key = 'meet_aan'`);
  await stuur(db, pakket([{ e: 'map_used' }])); assert.equal(await inbox(), 0);
  await stuur(db, pakket([{ e: 'map_used' }]), { origin: 'http://localhost:8080' }); assert.equal(await inbox(), 1);
  await db.exec(`update app_config set value = 'ja' where key = 'meet_aan'`);
});

test('zelfde pakketje twee keer telt één keer', async () => {
  await leeg();
  const p = pakket([{ e: 'directions_click', o: [V1] }]);
  await stuur(db, p); await stuur(db, p); await db.query('select meet_verwerk()');
  assert.deepEqual(await obj('directions_click', V1), { b: 1, a: 1 });
});

test('één bezoek met veel kliks = één bezoek, acties begrensd', async () => {
  await leeg();
  const g = Array.from({ length: 12 }, () => ({ e: 'directions_click', o: [V1] }));
  await stuur(db, pakket(g, { bezoek: 'bezoek-vast-00000001' }));
  await stuur(db, pakket(g, { bezoek: 'bezoek-vast-00000001' }));
  await stuur(db, pakket([{ e: 'directions_click', o: [V1] }]));
  await db.query('select meet_verwerk()');
  assert.deepEqual(await obj('directions_click', V1), { b: 2, a: 6 });
});

test('verwerken is herhaalbaar en neemt nakomers mee', async () => {
  await leeg();
  await stuur(db, pakket([{ e: 'listing_page_view', o: [V1, V2] }]));
  await db.query('select meet_verwerk()'); await db.query('select meet_verwerk()');
  await stuur(db, pakket([{ e: 'listing_page_view', o: [V1] }]));
  await db.exec('update meet_inbox set verwerkt = false');
  await db.query('select meet_verwerk()');
  assert.equal((await obj('listing_page_view', V1)).b, 2); assert.equal((await obj('listing_page_view', V2)).b, 1);
});

test('onbekende gebeurtenis, vrije tekst, verzonnen object en te groot pakket vallen weg', async () => {
  await leeg();
  await stuur(db, pakket([{ e: 'hack_event', o: [V1] }])); await stuur(db, pakket([{ e: 'favorite_added', o: [V1] }]));
  await stuur(db, pakket([{ e: 'map_pin_click', o: ["'; drop table listings;--"] }]));
  await stuur(db, pakket([{ e: 'map_used', p: { x: 'y'.repeat(30000) } }]));
  for (const kapot of [null, {}, { v: 2 }, pakket('geen lijst'), pakket([1, 'x', null]), { ...pakket([{ e: 'map_used' }]), batch: 'x' }]) await stuur(db, kapot);
  assert.equal(await inbox(), 0);
  await stuur(db, pakket([{ e: 'search_performed', p: { resultaat: '0', regio: '52.0,5.5', tekst: 'Jan Jansen, Dorpsstraat 1' } }, { e: 'filter_used', p: { filter: 'wanneer', waarde: '<script>' } }]));
  const t = JSON.stringify(await rijen(db, 'select inhoud from meet_inbox'));
  assert.ok(t.includes('52.0,5.5')); assert.ok(!/Jansen|script/.test(t));
  await stuur(db, pakket([{ e: 'map_pin_click', o: ['33333333-3333-4333-8333-333333333333', 'w999', 'w5'] }]));
  await db.query('select meet_verwerk()');
  assert.deepEqual((await rijen(db, 'select object from meet_object_dag')).map((r) => r.object), ['w5']);
});

test('bots, vreemde sites en te veel pakketjes worden genegeerd', async () => {
  await leeg();
  const p = () => pakket([{ e: 'map_used' }]);
  await stuur(db, p(), { 'user-agent': 'Googlebot/2.1' }); await stuur(db, p(), { 'user-agent': 'curl/8' }); await stuur(db, p(), { 'user-agent': '' });
  await stuur(db, p(), { origin: 'https://evil.example' }); await stuur(db, p(), { origin: 'https://yardigo.nl.evil.com' }); await stuur(db, p(), { origin: null });
  assert.equal(await inbox(), 0);
  await db.exec(`insert into app_config values ('meet_max_per_uur', '5')`);
  for (let i = 0; i < 8; i++) await stuur(db, p(), { 'cf-connecting-ip': '10.9.9.9' });
  assert.equal(await inbox(), 5);
  await stuur(db, p(), { 'cf-connecting-ip': '10.9.9.8' }); assert.equal(await inbox(), 6);
  await db.exec(`delete from app_config where key = 'meet_max_per_uur'`);
});

test('geen IP-adres of volledige verwijzende URL in de opslag; afzender na 24 uur weg', async () => {
  await leeg();
  await stuur(db, pakket([{ e: 'map_used' }], { bron: 'https://www.facebook.com/groep/123?naam=jan' }), { 'cf-connecting-ip': '203.0.113.77' });
  await stuur(db, pakket([{ e: 'map_used' }], { bron: 'l.facebook.com' })); await stuur(db, pakket([{ e: 'map_used' }], { bron: 'via:fb-ad' })); await stuur(db, pakket([{ e: 'map_used' }], { bron: 'www.google.nl' }));
  const alles = await rijen(db, 'select * from meet_inbox order by ontvangen');
  assert.ok(!/203\.0\.113|groep|jan/.test(JSON.stringify(alles)));
  assert.deepEqual(alles.map((r) => r.bron), ['direct', 'facebook', 'via:fb-ad', 'google']);
  await db.exec(`update meet_inbox set ontvangen = now() - interval '25 hours'; select meet_opruimen()`);
  assert.equal(await getal(db, 'select count(*) from meet_inbox where afzender is not null'), 0);
});

test('bewaartermijnen: ruw 7 dagen, niet verwerkt hooguit 14, totalen blijven', async () => {
  await leeg();
  for (const [dagen, klaar] of [[6, true], [8, true], [8, false], [15, false]]) {
    const p = pakket([{ e: 'map_used' }]); await stuur(db, p);
    await db.query('update meet_inbox set dag = current_date - $1::int, verwerkt = $2 where batch = $3', [dagen, klaar, p.batch]);
  }
  await db.exec(`insert into meet_uur_dag values (current_date - 400, 1, 'nl', 1), (current_date - 1200, 1, 'nl', 1), (current_date - 40, 1, 'test', 1); select meet_opruimen()`);
  assert.equal(await inbox(), 2); assert.equal(await getal(db, 'select count(*) from meet_uur_dag'), 1);
});

test('bezoek zonder tijdmeting telt 0 seconden, niet het maximum', async () => {
  await leeg(); await stuur(db, pakket([{ e: 'page_view', p: { pagina: 'home' } }])); await db.query('select meet_verwerk()');
  assert.equal(await getal(db, 'select seconden from meet_bezoek_dag'), 0);
});

test('dag volgt Nederlandse tijd, ook rond middernacht en zomertijd', async () => {
  const d = async (t) => (await rijen(db, `select ($1::timestamptz at time zone 'Europe/Amsterdam')::date::text d`, [t]))[0].d;
  assert.equal(await d('2026-12-18T23:30:00Z'), '2026-12-19'); assert.equal(await d('2027-06-30T22:30:00Z'), '2027-07-01'); assert.equal(await d('2027-06-30T21:30:00Z'), '2027-06-30');
  await leeg(); await stuur(db, pakket([{ e: 'map_used' }]));
  assert.equal(await getal(db, `select count(*) from meet_inbox where dag = (now() at time zone 'Europe/Amsterdam')::date`), 1);
});

test('bezoek: bron van binnenkomst, pagina\'s en tijd', async () => {
  await leeg(); const b = { bezoek: 'bezoek-vast-00000009' };
  await stuur(db, pakket([{ e: 'page_view', p: { pagina: 'home' } }, { e: 'engagement', p: { sec: '30' } }], { ...b, bron: 'www.google.com' }));
  await stuur(db, pakket([{ e: 'page_view', p: { pagina: 'kaart' } }, { e: 'engagement', p: { sec: '9999' } }], { ...b, bron: 'www.yardigo.nl' }));
  await db.query('select meet_verwerk()');
  assert.deepEqual(await rijen(db, 'select bron, apparaat, land, bezoeken, paginas, seconden::int s from meet_bezoek_dag'), [{ bron: 'google', apparaat: 'mobiel', land: 'NL', bezoeken: 1, paginas: 2, s: 7200 }]);
});

test('clusterklik telt niet voor verkopen; zoeken zonder resultaat wordt per gebied geteld', async () => {
  await leeg();
  await stuur(db, pakket([{ e: 'map_cluster_click', p: { soort: 'markt' } }, { e: 'search_performed', p: { resultaat: '0', regio: '51.0,3.5' } }]));
  await db.query('select meet_verwerk()');
  assert.equal(await getal(db, 'select count(*) from meet_object_dag'), 0);
  assert.equal(await getal(db, `select count(*) from meet_gebruik_dag where sleutel = 'regio_leeg' and waarde = '51.0,3.5'`), 1);
});

test('dashboard: lege set, vergelijking met vorige periode, testverkeer apart, kleine gebieden verborgen', async () => {
  await leeg();
  let d = await dash(-6, 0); assert.equal(d.nu.bezoeken, 0); assert.equal(d.per_dag.length, 7); assert.deepEqual(d.top, []);
  for (let i = 0; i < 4; i++) await stuur(db, pakket([{ e: 'listing_page_view', o: [V1] }, { e: 'search_performed', p: { resultaat: '0', regio: '51.0,3.5' } }]));
  await stuur(db, pakket([{ e: 'listing_page_view', o: [V1] }]), { origin: 'http://localhost' });
  await db.query('select meet_verwerk()');
  d = await dash();
  assert.equal(d.nu.bezoeken, 4); assert.equal(d.acties.listing_page_view.nu, 4); assert.equal(d.top[0].naam, 'Markt Gent');
  assert.ok(!JSON.stringify(d.gebruik).includes('51.0,3.5')); assert.equal(d.land.length, 0);
  assert.equal((await dash(0, 0, 'test')).nu.bezoeken, 1);
  await db.exec(`update meet_object_dag set dag = dag - 7; update meet_bezoek_dag set dag = dag - 7`);
  d = await dash(-6, 0); assert.equal(d.nu.bezoeken, 0); assert.equal(d.vorige.bezoeken, 4); assert.equal(d.acties.listing_page_view.vorige, 4);
});

test('toegang: alleen beheerders zien cijfers, niemand leest of schrijft de tabellen', async () => {
  const fout = (p, c) => assert.rejects(p, (e) => e.code === c);
  const q = 'select meet_dashboard(current_date, current_date)';
  await fout(alsGebruiker(db, GEWOON, q), '42501'); await fout(alsGebruiker(db, null, q), '42501'); await fout(alsGebruiker(db, ADMIN, q, [], 'anon'), '42501');
  for (const t of ['meet_inbox', 'meet_object_dag', 'meet_bezoek_dag', 'meet_gebruik_dag', 'meet_uur_dag', 'meet_catalogus']) for (const r of ['anon', 'authenticated']) {
    await fout(alsGebruiker(db, GEWOON, `select * from ${t}`, [], r), '42501'); await fout(alsGebruiker(db, GEWOON, `delete from ${t}`, [], r), '42501');
  }
  for (const f of ['meet_verwerk()', 'meet_opruimen()', `meet_objecten('{}')`]) await fout(alsGebruiker(db, GEWOON, `select ${f}`), '42501');
  await fout(alsGebruiker(db, ADMIN, 'select meet_dashboard(current_date, current_date - 1)'), '22023');
});

test('belasting: 20.000 pakketjes met 200.000 gebeurtenissen verwerken', async () => {
  await leeg();
  await db.exec(`insert into listings select gen_random_uuid(), 'V' || g, 'rommelmarkt', null, 'Ede', current_date, '{}' from generate_series(1, 800) g`);
  await db.exec(`with o as (select array_agg(id::text) a from listings)
    insert into meet_inbox (batch, dag, domein, platform, apparaat, bron, bezoek, inhoud)
    select gen_random_uuid(), current_date, 'nl', 'web', 'mobiel', 'google', 'bezoek-last-' || lpad((g / 3)::text, 8, '0'),
      jsonb_build_array(jsonb_build_object('e', 'map_pin_impression', 'o', to_jsonb(a[(g % 780) + 1 : (g % 780) + 9])), jsonb_build_object('e', 'page_view', 'p', jsonb_build_object('pagina', 'kaart')))
    from generate_series(1, 20000) g, o`);
  const t = Date.now(); await db.query('select meet_verwerk()'); const ms = Date.now() - t;
  console.log(`   verwerkt in ${ms} ms`);
  assert.equal(await getal(db, `select sum(bezoeken) from meet_bezoek_dag`), 6667); assert.ok(ms < 30000);
});

test('terugdraaien ruimt alles op', async () => {
  await db.exec(readFileSync(new URL('../../meten-terug.sql', import.meta.url), 'utf8'));
  assert.equal(await getal(db, `select count(*) from pg_class where relname like 'meet\\_%'`), 0);
  assert.equal(await getal(db, `select count(*) from pg_proc where proname like 'meet\\_%'`), 0);
  assert.equal(await getal(db, 'select count(*) from listings') > 0, true);
});
