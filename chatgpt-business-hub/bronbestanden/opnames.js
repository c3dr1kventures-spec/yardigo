// Echte screenshots van YardiGo voor de ChatGPT Business Hub-beelden.
//
// Gebruik (eerst `node server.js` in een tweede venster):
//   node opnames.js nl            alle opnames in het Nederlands
//   node opnames.js en kaart      alleen de kaart, in het Engels
// Onderdelen: kaart, route, mobiel. Uitvoer: screenshots/<taal>/*.png
//
// De taal komt uit de echte taalkeuze van de site (localStorage 'yg-lang' en de
// browsertaal); niets aan de interface wordt nagebootst of vertaald.
// Alle beelden in de opnames zijn YardiGo's eigen sfeerillustraties: kies
// alleen verkopen zonder foto of affiche van derden (v.foto leeg).
//
// Nooit schrijven naar live statistieken of opslag: track_page_view e.d. worden
// hieronder geblokkeerd. De routedienst (route-plan) rekent wel echt, zoals bij
// elke bezoeker.
const path = require('path');
const { chromium, devices } = require('playwright');

const BASE = process.env.YG_BASE || 'http://localhost:8765';
const UIT = path.join(__dirname, 'screenshots');

// ── Wat er in beeld komt. Pas dit aan om de beelden te actualiseren. ──────
const OPNAMES = {
  // Beeld 1: kaart met verkopen, beurzen, kringloopwinkels, weekmarkten en
  // boerderijwinkels; popup van een boerderijwinkel (vaste lokale plek).
  kaart: {
    lat: 52.115, lng: 4.64, plaats: 'Alphen aan den Rijn', inzoomen: 2,
    lagen: ['kringloop', 'weekmarkt', 'boer'],   // knoppen #winkels, #laag-weekmarkt, #laag-boer
    beurzen: true,
    popup: 'Zuivel van Zus'                      // title van de marker
  },
  // Beeld 2: routeplanner. Stops: verkopen op titel + datum, winkels op id.
  route: {
    naam: { nl: 'Vlooienmarkten rond Rotterdam', en: 'Flea markets around Rotterdam' },
    datum: '2026-12-20', vertrek: '09:00',
    stops: [
      { titel: 'Vlooienmarkt Pijnacker', datum: '2026-12-20' },
      { titel: 'Rommelmarkt Margriethal Schiedam', datum: '2026-12-20' },
      { winkel: 'w488' },                        // Romunde, kringloop Rotterdam (dagelijks 08-18)
      { winkel: 'w9120' },                       // Thrift Shop Rotterdam, vintage (zo 11-18)
      { titel: 'Vintage aan de Maas', datum: '2026-12-20' },
      { titel: 'Pop-up vintage vlooienmarkt bij IKEA Barendrecht', datum: '2026-12-20' }
    ],
    toon: 'Romunde VOF Tweedehandswinkel'        // deze stop staat open in de detailkolom
  },
  // Beeld 3: telefoon met kaart + popup, en de detailpagina.
  mobiel: {
    lat: 52.052, lng: 5.281, plaats: 'Driebergen',
    popup: 'Kerstmarkt Zeist',
    detail: 'c4abc646-babf-4eec-88d4-2c5808cbd1dd' // /v/<id> van Kerstmarkt Zeist
  }
};

const taal = process.argv[2] === 'en' ? 'en' : 'nl';
const welke = process.argv[3] ? [process.argv[3]] : ['kaart', 'route', 'mobiel'];
const LOCALE = taal === 'en' ? 'en-GB' : 'nl-NL';

async function start(context) {
  const browser = await chromium.launch({
    args: ['--lang=' + LOCALE],
    env: Object.assign({}, process.env, { LANG: LOCALE.replace('-', '_') + '.UTF-8', LANGUAGE: LOCALE.replace('-', '_'), LC_ALL: LOCALE.replace('-', '_') + '.UTF-8' })
  });
  const ctx = await browser.newContext(Object.assign({ locale: LOCALE, timezoneId: 'Europe/Amsterdam' }, context));
  await ctx.route(/rpc\/(track_|log_|meld|insert|upsert)|opgeslagen_routes|error_logs/, r => r.abort());
  await ctx.addInitScript(l => { try { localStorage.setItem('yg-lang', l); } catch (e) {} }, taal);
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('  console:', m.text().slice(0, 160)); });
  return { browser, page };
}
async function plaatjesKlaar(page) {
  await page.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 30000 }).catch(() => console.log('  let op: niet alle plaatjes geladen'));
}
async function klikMarker(page, titel, kaartSel) {
  const ok = await page.evaluate(([t, sel]) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    const el = [...document.querySelectorAll('.leaflet-marker-icon')].filter(e => e.title === t)
      .find(e => { const b = e.getBoundingClientRect(); return b.left > r.left + 40 && b.right < r.right - 40 && b.top > r.top + 60 && b.bottom < r.bottom - 40; });
    if (!el) return false; el.click(); return true;
  }, [titel, kaartSel]);
  if (!ok) throw new Error('Marker niet in beeld: ' + titel);
}

async function kaart() {
  const o = OPNAMES.kaart;
  const { browser, page } = await start({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await page.goto(BASE + `/kaart?lat=${o.lat}&lng=${o.lng}&p=${encodeURIComponent(o.plaats)}`, { waitUntil: 'networkidle', timeout: 90000 });
  for (const l of o.lagen) {
    const id = l === 'kringloop' ? '#winkels' : '#laag-' + l;
    await page.click(id);
    await page.waitForFunction(i => { const b = document.querySelector(i); return b && b.getAttribute('aria-pressed') === 'true' && !b.hasAttribute('aria-busy'); }, id, { timeout: 90000 });
  }
  if (o.beurzen) { await page.click('[data-soort=beurs]'); await page.waitForTimeout(600); }
  for (let i = 0; i < o.inzoomen; i++) { await page.click('#in'); await page.waitForTimeout(900); }
  await page.waitForTimeout(2500);
  await klikMarker(page, o.popup, '.yg-split__map');
  await page.mouse.move(1590, 990);
  await page.waitForTimeout(2000); await page.waitForLoadState('networkidle'); await plaatjesKlaar(page); await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(UIT, taal, 'kaart-desktop.png') });
  await browser.close();
}

async function route() {
  const o = OPNAMES.route;
  const { browser, page } = await start({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await page.goto(BASE + '/route', { waitUntil: 'networkidle', timeout: 90000 });
  const fout = await page.evaluate(async ([o, naam]) => {
    const K = YGKaart, l = await K.laad(), w = await K.winkels(), lijst = [];
    for (const s of o.stops) {
      if (s.winkel) { const x = w.find(y => y.id === s.winkel); if (!x) return 'winkel ' + s.winkel; lijst.push(K.stopWinkel(x)); continue; }
      const v = l.find(y => y.titel === s.titel && y.van === s.datum);
      if (!v) return 'verkoop ' + s.titel;
      if (v.foto) return 'heeft foto van derden: ' + s.titel;
      lijst.push(K.stopVan(Object.assign({ dagen: [v.van] }, v)));
    }
    YGRoute.nieuw(lijst, naam);
    const r = JSON.parse(localStorage.getItem('yg-routes-2')).filter(x => x.stops.length);
    r[0].datum = o.datum; r[0].vertrek = o.vertrek;
    localStorage.setItem('yg-routes-2', JSON.stringify(r));
    localStorage.setItem('yg-route-actief', JSON.stringify(r[0].id));
    return '';
  }, [o, o.naam[taal]]);
  if (fout) throw new Error('Stop niet gevonden: ' + fout);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.locator('[data-actie=kortste]').first().click();     // "Optimaliseer route"
  await page.waitForTimeout(3000); await page.waitForLoadState('networkidle');
  // Wachten tot de route over de weg en de reistijden binnen zijn (geen '…' meer).
  await page.waitForFunction(() => { const b = document.querySelector('#yg-rp-balk'); return b && !/…/.test(b.innerText) && /\d/.test(b.innerText); }, null, { timeout: 60000 });
  await page.locator('#yg-rp-lijst').getByText(o.toon, { exact: true }).first().click();
  await page.mouse.move(1590, 600);
  await page.waitForTimeout(2500); await page.waitForLoadState('networkidle'); await plaatjesKlaar(page); await page.waitForTimeout(1000);
  await page.evaluate(() => { const l = document.querySelector('#yg-rp-lijst'); if (l) l.scrollTop = 0; });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(UIT, taal, 'routeplanner-desktop.png') });
  console.log('  ' + (await page.locator('#yg-rp-balk').innerText()).replace(/\n/g, ' | '));
  await browser.close();
}

async function mobiel() {
  const o = OPNAMES.mobiel;
  const dev = devices['iPhone 15 Pro'];
  // 393x852 scherm; 54 px bovenin is de statusbalk van het ontwerp (ontwerp.js).
  const { browser, page } = await start(Object.assign({}, dev, { viewport: { width: 393, height: 798 }, screen: { width: 393, height: 852 }, deviceScaleFactor: 3 }));
  await page.goto(BASE + `/kaart?lat=${o.lat}&lng=${o.lng}&p=${encodeURIComponent(o.plaats)}`, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2000);
  // Alleen eigen beeld: stop als de verkoop inmiddels een foto of affiche van derden heeft
  // (Kerstmarkt Zeist kreeg er op 14 dec 2026 een, na de opname van de Hub-beelden).
  const foto = await page.evaluate(async id => { const v = (await YGKaart.laad()).find(x => x.id === id); return v ? !!v.foto : true; }, o.detail);
  if (foto) throw new Error('Verkoop ' + o.detail + ' heeft een foto of affiche van derden: kies in OPNAMES.mobiel een andere');
  await klikMarker(page, o.popup, '.yg-split__map');
  await page.waitForTimeout(2500); await plaatjesKlaar(page);
  // De lijst schuift naar de gekozen rij; voor het beeld weer bovenaan beginnen.
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('.yg-split__list').forEach(l => { l.scrollTop = 0; }); });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(UIT, taal, 'mobiel-kaart.png') });
  await page.goto(BASE + '/v/' + o.detail, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2000); await plaatjesKlaar(page);
  await page.screenshot({ path: path.join(UIT, taal, 'mobiel-detail.png') });
  await browser.close();
}

(async () => {
  const taken = { kaart, route, mobiel };
  for (const w of welke) { console.log(taal + ': ' + w); await taken[w](); }
})().catch(e => { console.error(e.message); process.exit(1); });
