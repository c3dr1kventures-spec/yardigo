// De 28 scenario's uit de opdracht van 23 dec 2026, met fictieve gegevens.
// Eerst: node tests/voorbeeld/bouw.mjs   Dan: node --test tests/voorbeeld/scenarios.test.mjs
// Geen enkel verzoek gaat naar de echte database; alles buiten Leaflet en fonts wordt geblokkeerd.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { maakServer, nepSessie } from './server.mjs';
import { chromiumPad, route, UTRECHT } from './foto.mjs';
import { listings, plus, vandaag, woensdagOver } from './data.mjs';
import { maakRouteHtml } from '../../scripts/maak-route.mjs';

const REPO = resolve(import.meta.dirname, '../..');
const id = titel => listings().find(l => l.title === titel).id;
const DRIE = ['Zolder leeg in de Vogelbuurt', 'Rommelmarkt Sporthal Noord', 'Garage vol gereedschap'];
let browser;
before(async () => { browser = await chromium.launch({ executablePath: chromiumPad() }); });
after(() => browser.close());

const lijst = [];
function scenario(naam, o, doe) {
  if (typeof o === 'function') { doe = o; o = {}; }
  lijst.push([naam, { timeout: 45000 }, async () => {
    const s = maakServer({ opties: { ...o.server } }), basis = await s.start(), b = o.breed || 390;
    const ctx = await browser.newContext({ viewport: { width: b, height: b < 600 ? 812 : 900 }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', hasTouch: b < 600, isMobile: b < 600, ...(o.ctx || {}) });
    await ctx.route(u => !['localhost', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(u.hostname), r =>
      /pdok|nominatim/.test(r.request().url()) ? r.fulfill({ json: /nominatim/.test(r.request().url()) ? [] : { response: { docs: [] } } }) : r.abort());
    await ctx.addInitScript(([plek, rt, sessie]) => {
      if (sessionStorage.getItem('klaar')) return; sessionStorage.setItem('klaar', '1');
      if (plek && !localStorage.getItem('yg-plek')) localStorage.setItem('yg-plek', JSON.stringify(plek));
      if (rt && !localStorage.getItem('yg-routes-2')) { localStorage.setItem('yg-routes-2', JSON.stringify(rt)); localStorage.setItem('yg-route-actief', '"r1"'); }
      if (sessie) localStorage.setItem('sb-localhost-auth-token', JSON.stringify(sessie));
    }, [o.plek === undefined ? UTRECHT : o.plek, o.route ? route(o.route) : null, o.in ? nepSessie() : null]);
    const p = await ctx.newPage(), fouten = []; p.on('pageerror', e => fouten.push(e.message));
    try { await doe({ p, ctx, s, basis, ga: pad => p.goto(basis + pad, { waitUntil: 'load' }), titels: () => p.$$eval('#ov-lijst .yg-item strong', x => x.map(e => e.textContent)),
      stops: () => p.evaluate(() => { const r = JSON.parse(localStorage.getItem('yg-routes-2') || '[]'), a = JSON.parse(localStorage.getItem('yg-route-actief') || 'null'); return ((r.find(x => x.id === a) || r[0] || {}).stops || []).map(x => x.titel); }) });
      assert.deepEqual(fouten, [], 'geen JavaScript-fouten');
    } finally { await ctx.close(); s.server.closeAllConnections(); s.server.close(); }
  }]);
}
const zicht = (p, q) => p.locator(q).first().waitFor({ state: 'visible', timeout: 9000 });

scenario('01 garagesale op de homepage openen', { breed: 1280 }, async ({ p, ga }) => {
  await ga('/'); await zicht(p, '#garages .yg-item');
  assert.match(await p.textContent('#gar-kop'), /Garagesales en rommelroutes/);
  const href = await p.getAttribute('#garages .yg-item', 'href'); await p.click('#garages .yg-item'); await p.waitForURL('**' + href); await zicht(p, '#titel');
});
scenario('02 rommelroute op de kaart', { breed: 1280 }, async ({ p, ga }) => {
  await ga('/kaart?soort=route'); await zicht(p, '#lijst .yg-row');
  const rijen = await p.$$eval('#lijst .yg-row', x => x.map(e => e.textContent)); assert.ok(rijen.length && rijen.every(t => /Rommelroute/.test(t)), rijen.join('|'));
});
scenario('03 drie verkopen kiezen en naar Mijn route', async ({ p, ga, stops }) => {
  await ga('/kaart'); await zicht(p, '#lijst .yg-routeknop');
  for (let i = 0; i < 3; i++) await p.locator('#lijst .yg-routeknop').nth(i).click();
  assert.equal(await p.textContent('#route-n'), '3'); assert.equal((await stops()).length, 3);
  assert.equal(new URL(p.url()).pathname, '/kaart', 'kiezen opent de route niet vanzelf');
  await p.click('[data-weergave-naar="route"]'); await p.waitForURL('**/route'); await zicht(p, '#yg-rp-lijst');
});
scenario('04 gast wil een vierde stop en annuleert', { route: DRIE }, async ({ p, ga, stops }) => {
  await ga('/kaart'); await zicht(p, '#lijst .yg-routeknop[aria-pressed="false"]'); await p.locator('#lijst .yg-routeknop[aria-pressed="false"]').first().click();
  await zicht(p, '.yg-grens'); assert.equal((await stops()).length, 3); await p.locator('.yg-grens button').click();
  assert.equal(await p.locator('.yg-grens').count(), 0); assert.deepEqual(await stops(), DRIE);
});
scenario('05 inloggen en terug: vierde stop staat erin', { route: DRIE }, async ({ p, ga, stops }) => {
  await ga('/kaart'); await zicht(p, '#lijst .yg-routeknop[aria-pressed="false"]'); await p.locator('#lijst .yg-routeknop[aria-pressed="false"]').first().click();
  await p.locator('.yg-grens a').first().click(); await p.waitForURL('**/account?**'); await zicht(p, '#acc-reden'); assert.match(await p.textContent('#acc-reden'), /Je stops blijven bewaard/);
  await p.locator('#acc-uit input[type=email]').first().fill('test@voorbeeld.test'); await p.locator('#acc-uit input[type=password]').first().fill('voorbeeld-123'); await p.locator('#acc-uit button[type=submit]').first().click();
  await p.waitForURL('**/route'); await p.waitForFunction(() => { const r = JSON.parse(localStorage.getItem('yg-routes-2')); return r.some(x => x.stops.length === 4); }); assert.equal((await stops()).length, 4);
});
scenario('06 volgorde wijzigen', { route: DRIE, breed: 1280 }, async ({ p, ga, stops }) => {
  await ga('/route'); await zicht(p, '#yg-rp-lijst'); const b = p.locator('#yg-rp-lijst button[aria-label*="omlaag" i], #yg-rp-lijst button[aria-label*="later" i], #yg-rp-lijst button[aria-label*="naar beneden" i]').first();
  if (await b.count()) { await b.click(); assert.notDeepEqual(await stops(), DRIE); assert.deepEqual((await stops()).sort(), DRIE.slice().sort()); } else assert.fail('geen knop om te verplaatsen: ' + (await p.$$eval('#yg-rp-lijst button', x => x.map(e => e.getAttribute('aria-label') || e.textContent).join(' | '))));
});
scenario('07 kringloopwinkel toevoegen vanaf de winkelpagina', async ({ p, ga, stops }) => {
  await ga('/kringloop/'); await zicht(p, '.ov-winkel .yg-routeknop'); await p.locator('.ov-winkel .yg-routeknop').first().click(); assert.equal((await stops()).length, 1);
});
scenario('08 terug naar Ontdekken met dezelfde filters en uitsnede', { breed: 1280 }, async ({ p, ga }) => {
  await ga('/kaart?soort=oprit&w=weekend'); await zicht(p, '#lijst .yg-row'); await p.click('#lijst .yg-routeknop'); const voor = p.url();
  await p.click('[data-weergave-naar="route"]'); await p.waitForURL('**/route'); await p.click('[data-weergave-naar="ontdek"]'); await p.waitForURL('**/kaart?**');
  assert.equal(new URL(p.url()).searchParams.get('soort'), new URL(voor).searchParams.get('soort')); assert.equal(new URL(p.url()).searchParams.get('w'), 'weekend');
  await p.goBack(); await p.waitForURL('**/route');
});
scenario('09 route delen en opnieuw openen', { route: DRIE, plek: null }, async ({ p, ga, basis, ctx }) => {
  const ids = DRIE.map(id).join(','); await ga('/route?stops=' + ids); await zicht(p, '#yg-rp-lijst');
  const tekst = await p.textContent('#yg-rp-lijst'); for (const t of DRIE) assert.ok(tekst.includes(t), t);
  assert.doesNotMatch(await p.content(), /huisnummer \d/); assert.ok(basis && ctx);
});
scenario('10 oude gedeelde link /kaart?stops=', { plek: null }, async ({ p, ga }) => {
  await ga('/kaart?stops=' + DRIE.map(id).join(',')); await p.waitForTimeout(2500); const tekst = await p.textContent('body'); for (const t of DRIE) assert.ok(tekst.includes(t), t);
});
scenario('11 Agenda op een willekeurige woensdag', async ({ p, ga, titels }) => {
  const wo = woensdagOver(8); await ga('/agenda?w=' + wo); await zicht(p, '.ov-dag h3'); assert.match(await p.textContent('.ov-dag h3'), /^Woensdag/); assert.ok((await titels()).includes('Snuffelmarkt midden in de week'));
  await p.reload(); await zicht(p, '.ov-dag h3'); assert.equal(new URL(p.url()).searchParams.get('w'), wo);
});
scenario('12 verkoop van vrijdag t/m zondag staat er één keer', async ({ p, ga, titels }) => {
  await ga('/agenda'); await zicht(p, '.ov-dag'); assert.equal((await titels()).filter(t => t === 'Verhuisverkoop Lindenhof').length, 1);
  await p.click('[data-w="weekend"]'); await p.waitForFunction(() => /w=weekend/.test(location.search)); await p.waitForTimeout(200); assert.equal((await titels()).filter(t => t === 'Verhuisverkoop Lindenhof').length, 1);
});
scenario('13 geen verkopen, wel vaste plekken', { server: { leeg: ['listings'] } }, async ({ p, ga }) => {
  await ga('/kaart'); await zicht(p, '#leeg [data-doe="kringloop"]'); await p.click('#leeg [data-doe="kringloop"]'); await p.waitForFunction(() => document.querySelector('#vast') && document.querySelector('#vast').offsetParent && document.querySelectorAll('#vast li').length > 0);
});
scenario('14 winkel met onbekende tijden', async ({ p, ga }) => {
  await ga('/kringloop/'); await zicht(p, '.ov-open'); assert.ok((await p.$$eval('.ov-open', x => x.map(e => e.textContent))).includes('Controleer openingstijden'));
  await p.click('#ov-extra'); await p.waitForFunction(() => /alleen=zondag/.test(location.search)); await p.waitForTimeout(200); assert.match(await p.textContent('#ov-stand') + await p.textContent('#ov-lijst'), /kennen we de tijden niet|Geen winkels/);
});
scenario('15 bijna leeg zichtbaar in lijst en op de pagina', async ({ p, ga }) => {
  await ga('/rommelroute/'); await zicht(p, '.yg-gemeld--bijna_leeg'); assert.match(await p.textContent('.yg-gemeld--bijna_leeg'), /adres/);
  await ga('/v/' + id('Buurtroute Molenkwartier')); await zicht(p, '.yg-gemeld--bijna_leeg');
});
scenario('16 verkoop in route is gesloten: melding, stop blijft', { route: ['Garagesale Kastanjelaan', 'Zolder leeg in de Vogelbuurt'], server: { live: [{ listing_id: id('Garagesale Kastanjelaan'), status: 'gesloten' }] } }, async ({ p, ga, stops }) => {
  await ga('/route'); await zicht(p, '#yg-rp-lijst .yg-gemeld--gesloten'); assert.equal((await stops()).length, 2);
});
scenario('17 één deelnemer dicht: tekst gaat over dit adres', { server: { live: [{ listing_id: id('Buurtroute Molenkwartier'), status: 'gesloten' }] } }, async ({ p, ga }) => {
  await ga('/rommelroute/'); await zicht(p, '.yg-gemeld--gesloten'); assert.match(await p.textContent('.yg-gemeld--gesloten'), /adres/);
});
scenario('18 particuliere aanmelding opent het bestaande formulier', { breed: 1280 }, async ({ p, ga }) => {
  await ga('/opritverkoop/'); const h = await p.getAttribute('.lp-cta .yg-btn--light', 'href'); assert.equal(h, '/app?plaatsen=particulier'); await ga(h); await p.waitForFunction(() => { const e = document.querySelector('#aTitle, #aTitel, [id^="aEventType"]'); return e && document.body.innerText.length > 100; }, null, { timeout: 12000 });
});
scenario('Mijn YardiGo: rollen en directe links', { in: true, breed: 1280 }, async ({ p, ga }) => {
  await ga('/account'); await zicht(p, '#acc-pad-kop'); const links = await p.$$eval('#acc-in a', x => x.map(a => a.getAttribute('href')));
  for (const l of ['/route', '/app?plaatsen=particulier', '/app?plaatsen=buurt', '/app?plaatsen=evenement&type=Rommelmarkt', '/partners', '/mijn-kraam', '/aanmelden?soort=kringloop', '/app?instellingen=woonplaats']) assert.ok(links.includes(l), l);
});
scenario('19 deelnemers beheren: nieuwe aanmeldingen staan bovenaan', { in: true, server: { rpc: { mijn_rommelroutes: [{ groep_id: 'bv-1', titel: 'Voorbeeldroute', datum: plus(vandaag(), 20), voorbij: false, hoofd_id: id('Buurtroute Molenkwartier'), nieuw: 2, stats: {} }] } } }, async ({ p, ga }) => {
  await ga('/account'); await zicht(p, '#acc-nu'); assert.match(await p.textContent('#acc-nu'), /2 nieuwe aanmeldingen/); assert.equal(await p.getAttribute('#acc-nu a', 'href'), '/app?route=bv-1');
});
scenario('20 markt claimen', { breed: 1280, server: { rpc: { markt_organisator_info: { organisator: null, mijn: false, aanvraag: false, beheerd: false, weergaven: 12 } } } }, async ({ p, ga }) => {
  const m = id('Rommelmarkt Sporthal Noord'); await ga('/v/' + m); await zicht(p, '#org-claim-knop'); assert.equal(await p.getAttribute('#org-claim-knop', 'href'), '/account?claim=' + m); await p.click('#org-claim-knop'); await p.waitForURL('**/account?claim=**'); await zicht(p, '#acc-reden');
});
const ORG = (basis, x) => ({ id: 1, slug: 'voorbeeld-markten', naam: 'Voorbeeld Markten', markten: [], faciliteiten: [], fotos: [], plaatsen: 0, geweest: 0, ...x });
scenario('organisatorpagina met logo, omslagfoto, foto\'s en socials', {}, async ({ p, s, basis, ga }) => {
  const im = n => basis + '/site/img/sfeer/' + n + '.jpg';
  s.opties.rpc = { get_organisator_publiek: ORG(basis, { logo_url: im('markt-1'), cover_url: im('markt-2'), fotos: [im('markt-1'), im('markt-3')], facebook: 'https://facebook.com/voorbeeld', tiktok: 'https://tiktok.com/@voorbeeld', instagram: 'javascript:alert(1)' }) };
  await ga('/organisator/voorbeeld-markten'); await zicht(p, '#op-cover-img'); await zicht(p, '#op-logo');
  assert.deepEqual(await p.$$eval('#op-social a', x => x.map(a => a.textContent)), ['Facebook', 'TikTok'], 'geen onveilige link');
  await p.click('#op-fotos button'); await zicht(p, '.yg-lightbox img'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.yg-lightbox').count(), 0);
  s.opties.rpc = { get_organisator_publiek: ORG(basis, {}) };
  await ga('/organisator/voorbeeld-markten'); await zicht(p, '#op-letter');
  for (const q of ['#op-cover', '#op-social', '#op-fotos-blok', '#op-logo']) assert.equal(await p.isVisible(q), false, q + ' leeg = weg');
});
scenario('organisator zet logo, foto\'s en socials op de pagina', { in: true, breed: 1280 }, async ({ p, s, basis, ga }) => {
  const foto = n => resolve(REPO, 'site/img/sfeer/' + n + '.jpg'), oud = basis + '/site/img/sfeer/markt-1.jpg';
  s.opties.rpc = { mijn_organisaties: { aanvragen: [], organisaties: [ORG(basis, { logo_url: oud, fotos: [oud] })] } };
  const bewaard = () => s.log.filter(l => l.naam === 'organisator_opslaan').map(l => l.body.p), knop = '.acc-org__profiel button[type=submit]';
  await ga('/account'); await zicht(p, '.acc-org__profiel summary'); await p.click('.acc-org__profiel summary'); await p.click(knop); await zicht(p, '.acc-org__profiel .ygf-melding--ok');
  assert.equal(bewaard()[0].logo_url, oud, 'opslaan wist het logo niet'); assert.deepEqual(bewaard()[0].fotos, [oud]);
  await p.setInputFiles('#org-1-cover', foto('markt-2')); await p.setInputFiles('#org-1-fotos', ['markt-1', 'markt-2', 'markt-3', 'oprit-1', 'oprit-2', 'oprit-3'].map(foto));
  await p.fill('#org-1-instagram', '@voorbeeld'); await p.fill('#org-1-website', 'www.voorbeeld.nl');
  await p.click('.acc-org__profiel .ygf-logo .ygf-link'); await p.click(knop);
  for (let i = 0; i < 40 && bewaard().length < 2; i++) await p.waitForTimeout(200);
  const b = bewaard()[1]; assert.equal(b.logo_url, null); assert.match(b.cover_url, /\/organisator\/[a-z0-9-]+\.jpg$/); assert.equal(b.fotos.length, 6, 'maximaal 6');
  assert.equal(b.instagram, 'https://www.instagram.com/voorbeeld'); assert.equal(b.website, 'https://www.voorbeeld.nl');
});
scenario('21 jaarprogramma van een organisator', { in: true, breed: 1280, server: { rpc: { mijn_organisaties: { aanvragen: [], organisaties: [{ id: 'o1', naam: 'Voorbeeldmarkten', slug: 'voorbeeldmarkten', geweest: 3, markten: [10, 40, 70].map((d, i) => ({ id: listings()[i].id, title: 'Voorbeeldmarkt ' + (i + 1), city: 'Utrecht', titel: 'Voorbeeldmarkt ' + (i + 1), plaats: 'Utrecht', date_start: plus(vandaag(), d), datum: plus(vandaag(), d), status: 'active', weergaven: 5, favorieten: 1, ik_ga: 2 })) }] } } } }, async ({ p, ga }) => {
  await ga('/account#markten'); await zicht(p, '#acc-orgs .acc-markt__lijst li'); assert.equal(await p.locator('#acc-orgs .acc-markt__lijst li').count(), 3);
});
scenario('22 alleen rondkijken kost geen lijstverzoek', { plek: null }, async ({ p, ga, s }) => {
  await ga('/opritverkoop/'); await zicht(p, '#ov-lijst .yg-item'); await p.waitForTimeout(600); assert.equal(s.log.filter(x => x.naam === 'get_listings_map').length, 0);
  await p.click('[data-luie]'); await p.waitForFunction(() => document.querySelector('.yg-routeknop[aria-pressed="true"]')); assert.equal(s.log.filter(x => x.naam === 'get_listings_map').length, 1);
});
scenario('23 locatie geweigerd', { plek: null, ctx: { permissions: [] } }, async ({ p, ga }) => {
  await ga('/agenda'); await p.click('#ov-locatie'); await zicht(p, '#ov-fout'); assert.match(await p.textContent('#ov-fout'), /Typ een plaats/); assert.ok(await p.locator('.yg-item').count());
});
scenario('24 route blijft na verversen', { route: DRIE }, async ({ p, ga, stops }) => { await ga('/route'); await zicht(p, '#yg-rp-lijst'); await p.reload(); await zicht(p, '#yg-rp-lijst'); assert.deepEqual(await stops(), DRIE); });
scenario('25 /app direct openen', async ({ p, ga }) => { await ga('/app'); await p.waitForTimeout(1500); assert.ok((await p.textContent('body')).length > 500); });
scenario('26 appfunctie vanuit Mijn YardiGo, met terugknop', { in: true, breed: 1280 }, async ({ p, ga }) => {
  await ga('/account'); await zicht(p, '#acc-pad-kop'); await p.click('a[href="/app?plaatsen=buurt"]'); await p.waitForURL('**/app**'); await p.waitForTimeout(1500); assert.equal(await p.getAttribute('#terug-site', 'href'), '/account');
});
scenario('27 plaatsformulier annuleren brengt je terug', { breed: 1280 }, async ({ p, ga }) => {
  await ga('/opritverkoop/'); await p.click('.lp-cta .yg-btn--light'); await p.waitForURL('**/app**'); await p.waitForFunction(() => window._addTerugNaar === '/opritverkoop/', null, { timeout: 9000 });
});
scenario('28 filter zonder aanbod: uitleg en uitweg, keuze blijft staan', async ({ p, ga, titels }) => {
  await ga('/rommelroute/?w=' + plus(vandaag(), 40)); await zicht(p, '#ov-lijst .empty-box'); assert.match(p.url(), /w=/); await p.click('#ov-lijst [data-doe="alles"]'); await zicht(p, '#ov-lijst .yg-grid .yg-item'); assert.ok((await titels()).length);
});
scenario('Laadfout is iets anders dan leeg', { server: { fout: ['get_listings_map'] } }, async ({ p, ga }) => { await ga('/agenda'); await zicht(p, '#ov-fout button'); assert.match(await p.textContent('#ov-fout'), /laden niet/); assert.equal(await p.locator('.empty-box').count(), 0); });
scenario('Terug van een verkoop: zelfde keuze en plek', async ({ p, ga }) => {
  await ga('/agenda'); await zicht(p, '.ov-dag'); await p.click('[data-w="weekend"]'); await p.waitForTimeout(300); await p.evaluate(() => scrollTo(0, 700)); await p.locator('.ov-dag .yg-item').nth(3).click(); await p.waitForURL('**/v/**'); await p.goBack(); await p.waitForURL('**/agenda**'); await zicht(p, '.ov-dag'); await p.waitForTimeout(300);
  assert.match(p.url(), /w=weekend/); assert.equal(await p.getAttribute('[data-w="weekend"]', 'aria-pressed'), 'true');
});
scenario('Filter op de kaart verandert de routedag niet', { route: DRIE, breed: 1280 }, async ({ p, ga }) => {
  await ga('/kaart'); await zicht(p, '#lijst .yg-row'); const dag = () => p.evaluate(() => YGRoute.datum()), voor = await dag(); await p.evaluate(() => document.querySelector('[data-w="volgend"], [data-dag="volgend"], #dagen button:last-child').click()); await p.waitForTimeout(300); assert.equal(await dag(), voor);
});
for (const taal of ['en', 'fr', 'de']) scenario('Agenda in ' + taal, async ({ p, ga }) => { await ga('/agenda?lang=' + taal); await zicht(p, '.ov-dag'); assert.doesNotMatch(await p.textContent('.ov-zoek') + await p.textContent('.ov-kop'), /Vandaag|Kies de dag|ov\.|when\./); });
scenario('/app#route opent de route, ook bij een eerste bezoek', { in: true, route: DRIE }, async ({ p, ga }) => {
  await ga('/app#route'); await p.waitForTimeout(3000); assert.equal(await p.evaluate(() => (document.querySelector('.view.active') || {}).id), 'view-route');
});
scenario('Menu past op elke breedte, ook ingelogd', { in: true, breed: 1280 }, async ({ p, ga }) => {
  await ga('/account'); for (const w of [360, 768, 960, 1100, 1199, 1200, 1280, 1360, 1499, 1500, 1920]) { await p.setViewportSize({ width: w, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'breedte ' + w); }
});
scenario('Naar de inhoud is met het toetsenbord zichtbaar', { breed: 1280 }, async ({ p, ga }) => {
  for (const u of ['/', '/kaart', '/agenda']) { await ga(u); await p.focus('.yg-skip'); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => { const r = document.querySelector('.yg-skip').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && e.classList.contains('yg-skip'); }), u); }
});
// 31 dec 2026: i-knopje op sfeerbeelden, landenfilter bij Nieuw, dag- en nachtstand.
scenario('Sfeerbeeld: i-knopje geeft uitleg en opent de verkoop niet', { plek: null }, async ({ p, ga }) => {
  await ga('/'); await zicht(p, '#nieuw .yg-info'); assert.equal(await p.locator('.yg-sfeer').count(), 0);
  const knop = p.locator('#nieuw .yg-info').first(), id_ = await knop.getAttribute('data-id'); await knop.click(); await zicht(p, '.yg-infowolk');
  assert.equal(new URL(p.url()).pathname, '/'); assert.match(await p.textContent('.yg-infowolk'), /Sfeerbeeld.*nog geen foto.*Plaats je foto of affiche/);
  assert.ok((await p.getAttribute('.yg-infowolk a', 'href')).includes(id_));
  await p.evaluate(() => scrollBy(0, 6)); await p.waitForTimeout(150); assert.equal(await p.locator('.yg-infowolk').count(), 1, 'klein beetje scrollen laat het open'); await p.evaluate(() => scrollBy(0, 200)); await p.waitForFunction(() => !document.querySelector('.yg-infowolk'));
  await knop.click(); await zicht(p, '.yg-infowolk'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.yg-infowolk').count(), 0);
  assert.equal(await p.locator('#nieuw li:has(.yg-item img[src*="/foto/"]) .yg-info').count(), 0, 'echte foto krijgt geen knopje');
});
scenario('Sfeerbeeld bij een vaste plek: i-knopje wijst naar Foto toevoegen', async ({ p, ga }) => {
  await ga('/plek?l=boer&id=p11'); await zicht(p, '.pl-beeld .yg-info'); await p.focus('.pl-beeld .yg-info'); await p.keyboard.press('Enter'); await zicht(p, '.yg-infowolk');
  assert.equal(await p.getAttribute('.yg-infowolk a', 'href'), '#bijdragen'); assert.match(await p.textContent('.yg-infowolk'), /Van deze plek is nog geen foto/);
});
const LANDEN = () => { const nu = new Date().toISOString(), b = listings().find(l => l.title === 'Rommelmarkt op het Dorpsplein');
  return [...listings(), ...[['Markt Gent', 51.054, 3.725], ['Markt Keulen', 50.94, 6.96]].map(([title, latitude, longitude], i) => ({ ...b, id: '00000000-0000-4000-8000-00000000090' + i, title, latitude, longitude, created_at: nu }))]; };
scenario('Landenfilter bij Nieuw', { plek: null, server: { rpc: { get_listings_map: LANDEN() } } }, async ({ p, ga }) => {
  await ga('/'); await zicht(p, '#nieuw-land'); assert.deepEqual(await p.$$eval('#nieuw-land button', x => x.map(e => e.textContent)), ['NL + BE', 'NL', 'BE', 'DE']);
  const namen = () => p.$$eval('#nieuw-lijst strong', x => x.map(e => e.textContent)); assert.ok(!(await namen()).includes('Markt Keulen'));
  await p.click('[data-land=de]'); assert.deepEqual(await namen(), ['Markt Keulen']); await p.reload(); await zicht(p, '#nieuw-land'); assert.deepEqual(await namen(), ['Markt Keulen'], 'keuze blijft');
  await p.click('[data-land=be]'); assert.deepEqual(await namen(), ['Markt Gent']);
});
scenario('Eén land: geen landenfilter', { plek: null }, async ({ p, ga }) => { await ga('/'); await zicht(p, '#nieuw .yg-item'); assert.ok(await p.isHidden('#nieuw-land')); });
scenario('Nachtstand: volgt het toestel, knop wint en blijft', { ctx: { colorScheme: 'dark' }, breed: 1280 }, async ({ p, ga }) => {
  const nacht = () => p.evaluate(() => document.documentElement.getAttribute('data-thema') === 'nacht');
  await ga('/agenda'); assert.ok(await nacht()); await p.click('.yg-nacht'); assert.ok(!await nacht()); assert.equal(await p.getAttribute('.yg-nacht', 'aria-pressed'), 'false');
  await ga('/kaart'); assert.ok(!await nacht(), 'keuze geldt op elke pagina'); await p.click('.yg-nacht'); assert.ok(await nacht());
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('.leaflet-tile')].every(i => i.src.includes('/dark_all/'))));
});
scenario('Nachtstand: licht toestel blijft licht, knop staat in het menu', async ({ p, ga }) => {
  await ga('/'); assert.equal(await p.getAttribute('html', 'data-thema'), null); await p.click('.yg-menu-btn'); await p.click('.yg-nacht-menu'); assert.equal(await p.getAttribute('html', 'data-thema'), 'nacht');
});
scenario('/app: kaart en routelijn wisselen mee met de nachtstand', { route: DRIE }, async ({ p, ga }) => {
  await ga('/app'); await p.waitForTimeout(1500); await ga('/app'); await p.waitForFunction(() => document.querySelector('#map .leaflet-tile') && document.querySelector('#map path[stroke-dasharray]'), null, { timeout: 15000 });
  const bron = () => p.evaluate(() => [...new Set([...document.querySelectorAll('#map .leaflet-tile')].map(i => i.src.split('/')[4]))].join()), lijn = () => p.getAttribute('#map path[stroke-dasharray]', 'stroke');
  assert.equal(await bron(), 'voyager'); assert.equal(await lijn(), '#1E2922');
  await p.evaluate(() => toggleDark()); await p.waitForFunction(() => document.querySelector('#map .leaflet-tile')); assert.equal(await bron(), 'dark_all'); assert.equal(await lijn(), '#ECF1EA');
  await ga('/app'); await p.waitForFunction(() => document.querySelector('#map .leaflet-tile'), null, { timeout: 15000 }); assert.equal(await bron(), 'dark_all', 'ook na opnieuw openen');
});
scenario('/app op de computer: zoekbalk en filters vallen nooit over elkaar', { breed: 1280 }, async ({ p, ga }) => {
  await ga('/app'); await p.waitForTimeout(1500); await ga('/app'); await zicht(p, '#btn-afstand'); // eerste bezoek: de app laadt zichzelf één keer opnieuw
  for (const wissen of [false, true]) for (const w of [1024, 1100, 1200, 1280, 1440, 1920]) {
    await p.setViewportSize({ width: w, height: 850 });
    const r = await p.evaluate(aan => { document.querySelector('#filter-bar .filter-reset-btn').style.display = aan ? '' : 'none';
      const z = document.querySelector('.search-row .s-wrap').getBoundingClientRect(), ks = [...document.querySelectorAll('#filter-bar>*')].map(e => e.getBoundingClientRect()).filter(k => k.width);
      return { zoek: z.width, botst: ks.some(k => k.left < z.right && k.right > z.left && k.top < z.bottom && k.bottom > z.top), over: document.documentElement.scrollWidth > innerWidth }; }, wissen);
    assert.ok(!r.botst && !r.over && r.zoek >= 180, w + ' ' + wissen + ' ' + JSON.stringify(r));
  }
  await p.click('#filter-bar .cat-picker-btn'); await zicht(p, '#filter-bar .cat-picker-menu'); assert.ok(await p.evaluate(() => { const m = document.querySelector('#filter-bar .cat-picker-menu').getBoundingClientRect(); return !!document.elementFromPoint(m.left + 30, m.bottom - 20).closest('.cat-picker-menu'); }), 'menu ligt boven de kaart');
});
// Vier tegelijk: ongeveer een halve minuut, zonder de computer vol te zetten.
describe('scenario\'s', { concurrency: 4 }, () => { for (const [naam, o, doe] of lijst) test(naam, o, doe); });
test('route.html is gelijk aan kaart.html', () => { const l = f => readFileSync(resolve(REPO, f), 'utf8'); assert.equal(l('route.html'), maakRouteHtml(l('kaart.html'))); });
test('vaste pagina\'s bevatten geen coördinaten of adres van particuliere verkopen', () => {
  const map = resolve(REPO, 'overzicht/voorbeeld-bouw'), prive = listings().filter(l => l.location_approx);
  const htmls = readdirSync(map, { recursive: true }).filter(f => f.endsWith('.html')); assert.ok(htmls.length > 50);
  for (const f of htmls) { const h = readFileSync(resolve(map, f), 'utf8'); for (const l of prive) assert.ok(!h.includes(String(l.latitude)) && !h.includes(String(l.longitude)), f + ' ' + l.title); }
});
