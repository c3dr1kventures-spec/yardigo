// Echte pagina's in Chromium, met nagemaakte Supabase-antwoorden. De meet-
// pakketjes gaan door de echte SQL (PGlite). Leaflet komt van unpkg (internet nodig).
import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { browser, server, BASIS } from './browser-hulp.mjs';
import { maakDb, stuur, rijen, V1, V2 } from './omgeving.mjs';

const db = await maakDb();
after(async () => { await browser.close(); server.close(); await db.close(); });

const morgen = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const V3 = '33333333-3333-4333-8333-333333333333';
const item = (id, lat, lng, o = {}) => ({ id, title: 'Verkoop ' + id.slice(0, 2), category: 'rommelmarkt', city: 'Utrecht', latitude: lat, longitude: lng, date_start: morgen, date_end: morgen, time_start: '10:00:00', time_end: '16:00:00', images: ['/og-image.png', '/icon-512.png'], photo_count: 2, tags: [], status: 'active', confirmation_status: 'confirmed', placed_by: 'yardigo', ...o });
// V1 en V3 vlak bij elkaar (cluster), V2 los.
const ALLES = [item(V1, 52.09, 5.12), item(V3, 52.095, 5.125), item(V2, 51.45, 5.48, { city: 'Eindhoven' })];

async function open(pad, { meet = 'ok', mobiel = false, opties = {} } = {}) {
  const ctx = await browser.newContext({ viewport: mobiel ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: mobiel, isMobile: mobiel, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], ...opties });
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(), pakketten = [], fouten = [], verzoeken = [];
  p.on('pageerror', (e) => fouten.push(e.message)); p.on('request', (r) => verzoeken.push(r.url()));
  const json = (r, d, s = 200) => r.fulfill({ status: s, json: d, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  await ctx.route('**/*.supabase.co/**', async (r) => {
    const u = r.request().url();
    if (r.request().method() === 'OPTIONS') return json(r, {});
    if (u.includes('meet_ontvang')) {
      pakketten.push(r.request().postDataJSON().p);
      if (meet === 'kapot') return json(r, {}, 503);
      if (meet === 'weg') return r.abort();
      await stuur(db, pakketten.at(-1), { origin: 'http://localhost:1' });
      return json(r, null);
    }
    if (u.includes('get_listings_map')) return json(r, ALLES);
    if (u.includes('get_listing_detail')) return json(r, { ...ALLES.find((x) => x.id === r.request().postDataJSON().p_id), description: 'Test' });
    if (u.includes('listing_deelinfo')) return json(r, { short_code: 'abc123' });
    if (u.includes('organisator_info')) return json(r, null);
    return json(r, []);
  });
  await ctx.route(/cartocdn|carto\.com|tile|fonts\.g|google\.com|googleapis/, (r) => r.fulfill({ status: 200, body: '' }));
  await ctx.route('**/lagen/*.json', (r) => json(r, { v: 1, d: [{ id: 'w5', naam: 'De Kring', soort: 'kringloop', lat: 51.42, lng: 5.56, plaats: 'Eindhoven', website: 'https://example.org' }] }));
  await p.goto(BASIS + pad); await p.waitForTimeout(300);
  const alle = () => pakketten.flatMap((x) => x.g);
  return { ctx, p, pakketten, fouten, verzoeken, stuurNu: async () => { await p.evaluate(() => window.YGMeet && YGMeet.stuur()); await p.waitForTimeout(250); },
    n: (e, o) => alle().filter((g) => g.e === e && (!o || (g.o || []).includes(o))).length, eig: (e) => alle().filter((g) => g.e === e).map((g) => g.p) };
}
const MT = 'meettest=pagina';

describe('kaart', { concurrency: true }, () => {
test('standaard staat meten uit: geen script, geen pakketjes, site werkt', async () => {
  for (const pad of ['/kaart', '/v/' + V1]) {
    const s = await open(pad); await s.p.waitForTimeout(1500);
    assert.ok(!s.verzoeken.some((u) => /meten\.js|meet_ontvang/.test(u))); assert.deepEqual(s.fouten, []); await s.ctx.close();
  }
});

test('kaart: cluster telt niet als vertoning, losse pin één keer, na inzoomen de rest', async () => {
  const s = await open(`/kaart?${MT}`);
  await s.p.waitForSelector('.yg-groep'); await s.p.waitForTimeout(2000); await s.stuurNu();
  assert.equal(s.n('map_pin_impression', V2), 1); assert.equal(s.n('map_pin_impression', V1), 0); assert.equal(s.n('map_pin_impression', V3), 0);
  await s.p.click('.yg-groep'); await s.p.waitForTimeout(3500); await s.stuurNu();
  assert.equal(s.n('map_cluster_click'), 1); assert.equal(s.n('map_pin_click'), 0);
  assert.equal(s.n('map_pin_impression', V1), 1); assert.equal(s.n('map_pin_impression', V2), 1);
  assert.equal(s.n('map_pin_impression', V3), 0, 'stip achter het label van V1 is niet te zien');
  for (let i = 0; i < 3; i++) { await s.p.click('#in'); await s.p.waitForTimeout(400); }
  await s.p.waitForTimeout(1800); await s.stuurNu(); assert.equal(s.n('map_pin_impression', V3), 1); assert.equal(s.n('map_pin_impression', V1), 1);
  assert.deepEqual(s.fouten, []); await s.ctx.close();
});

test('kaart: korter dan een seconde of buiten beeld telt niet', async () => {
  const s = await open(`/kaart?lat=53.20&lng=6.56&p=Groningen&${MT}`);
  await s.p.waitForTimeout(2500); await s.stuurNu(); assert.equal(s.n('map_pin_impression'), 0); await s.ctx.close();
  const k = await open(`/kaart?lat=51.45&lng=5.48&p=Eindhoven&${MT}`);
  await k.p.waitForSelector('.yg-tag:not(.yg-tag--inline)');
  for (let i = 0; i < 6; i++) { await k.p.mouse.move(800, 400); await k.p.mouse.wheel(0, i % 2 ? -240 : 240); await k.p.waitForTimeout(350); }
  await k.stuurNu(); assert.equal(k.n('map_pin_impression'), 0); assert.equal(k.n('map_used') <= 1, true); await k.ctx.close();
});

test('kaart: klik op pin, rij, filter, laag, winkelroute en zoeken', async () => {
  const s = await open(`/kaart?lat=51.45&lng=5.48&p=Eindhoven&${MT}`);
  await s.p.waitForSelector('.yg-tag:not(.yg-tag--inline)'); await s.p.waitForTimeout(400);
  await s.p.click('#kaart .yg-tag'); await s.p.waitForTimeout(400); await s.stuurNu();
  assert.equal(s.n('map_pin_click', V2), 1); assert.equal(s.n('map_pin_impression', V2), 1);
  // Popup van de verkoop blijft open: klikken op een andere pin moet dan ook werken.
  await s.p.click('#winkels'); await s.p.waitForSelector('.yg-vast--winkel'); await s.p.waitForTimeout(300);
  await s.p.click('.yg-vast--winkel'); await s.p.waitForSelector('.leaflet-popup [data-mo="w5"]');
  const [nieuw] = await Promise.all([s.ctx.waitForEvent('page'), s.p.click('[data-mo="w5"] a[href*="maps/dir"]')]); await nieuw.close();
  const [site] = await Promise.all([s.ctx.waitForEvent('page'), s.p.click('[data-mo="w5"] a[href="https://example.org"]')]); await site.close();
  await s.p.click('[data-w="weekend"]'); await s.p.waitForTimeout(200); await s.stuurNu();
  assert.equal(s.n('directions_click', 'w5'), 1); assert.equal(s.n('organizer_website_click', 'w5'), 1);
  assert.ok(s.eig('filter_used').some((p) => p.filter === 'laag' && p.waarde === 'kringloop')); assert.ok(s.eig('filter_used').some((p) => p.filter === 'wanneer' && p.waarde === 'weekend'));
  await s.p.click('[data-w="alles"]'); await s.p.fill('#plaats', 'Utrecht'); await s.p.press('#plaats', 'Enter'); await s.p.waitForTimeout(800); await s.stuurNu();
  assert.deepEqual(s.eig('search_performed'), [{ resultaat: '1-5', regio: '52.0,5.0' }]); assert.ok(!JSON.stringify(s.pakketten).includes('Utrecht'));
  assert.deepEqual(s.fouten, []); await s.ctx.close();
});
});

for (const mobiel of [false, true]) test(`verkooppagina ${mobiel ? 'mobiel' : 'desktop'}: alle acties komen in de database`, async () => {
  await db.exec('truncate meet_inbox, meet_object_dag');
  const s = await open(`/v/${V1}?${MT}`, { mobiel });
  await s.p.waitForSelector('#inhoud:not([hidden])'); await s.p.evaluate(() => { navigator.share = undefined; });
  await s.p.click('#volgende'); await s.p.click('#groot'); await s.p.waitForSelector('.yg-lightbox'); await s.p.keyboard.press('Escape');
  const [kaart] = await Promise.all([s.ctx.waitForEvent('page'), s.p.click('#route')]); await kaart.close();
  await Promise.all([s.p.waitForEvent('download'), s.p.click('#agenda')]);
  await s.p.click('#delen'); await s.p.click('[data-m="kopieer"]'); await s.p.click('#route-plek button'); await s.p.waitForTimeout(300); await s.stuurNu();
  await db.query('select meet_verwerk()');
  const r = Object.fromEntries((await rijen(db, `select gebeurtenis g, acties a from meet_object_dag where object = $1 and domein = 'test'`, [V1])).map((x) => [x.g, x.a]));
  assert.deepEqual(r, { listing_page_view: 1, gallery_view: 1, poster_view: 1, directions_click: 1, calendar_add_initiated: 1, share_initiated: 1, link_copied: 1, route_planner_add: 1 });
  assert.deepEqual(s.fouten, []); await s.ctx.close();
});

test('meetserver kapot of onbereikbaar: site werkt door, pakketje gaat één keer opnieuw met hetzelfde nummer', async () => {
  for (const meet of ['kapot', 'weg']) {
    const s = await open(`/v/${V1}?${MT}`, { meet });
    await s.p.waitForSelector('#inhoud:not([hidden])'); await s.stuurNu(); await s.stuurNu(); await s.stuurNu();
    assert.equal(s.pakketten.length, 2); assert.equal(s.pakketten[0].batch, s.pakketten[1].batch);
    await Promise.all([s.p.waitForEvent('download'), s.p.click('#agenda')]); assert.deepEqual(s.fouten, []); await s.ctx.close();
  }
});

test('stand pagina zet niets op het apparaat; GPC wordt gerespecteerd', async () => {
  const s = await open(`/v/${V1}?${MT}`); await s.p.waitForTimeout(500); await s.stuurNu();
  const opslag = await s.p.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => /ssid|meet|yg-sid/.test(k)));
  assert.deepEqual(opslag, []); assert.deepEqual(await s.ctx.cookies(), []); assert.ok(s.pakketten.length > 0); await s.ctx.close();
  const g = await browser.newContext(); await g.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  const p = await g.newPage(); let n = 0; p.on('request', (r) => { if (/meten\.js/.test(r.url())) n++; }); await p.goto(`${BASIS}/kaart?${MT}`); await p.waitForTimeout(800); assert.equal(n, 0); await g.close();
});

test('tijd op de pagina wordt verstuurd bij weggaan', async () => {
  const s = await open(`/v/${V1}?${MT}`); await s.p.waitForTimeout(1600);
  await s.p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await s.p.waitForTimeout(300);
  assert.ok(Number(s.eig('engagement')[0]?.sec) >= 1); await s.ctx.close();
});
