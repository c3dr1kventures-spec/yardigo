// Echte screenshots van de YardiGo-app (app.html = de iOS-build) voor de App Store.
//
// Gebruik (eerst `node server.js` in een tweede venster):
//   node opnames.js            alle schermen, Nederlands
//   node opnames.js nl route   één scherm opnieuw
// Uitvoer: screenshots/<taal>/<scherm>.png op 1320 x 2580 (440 x 860 @3x):
// het scherm van een iPhone 16 Pro Max zonder statusbalk en thuisbalk; die
// tekent ontwerp.js erbij.
//
// Zoals de iOS-app: window.Capacitor bestaat (native weergave, geen web-meldingen)
// en de gebruiker is langs de onboarding. Alleen lezen: elke schrijvende aanroep
// naar Supabase (weergaven tellen, statistiek, opslaan) wordt geblokkeerd.
// Alleen beeld zonder foto's of affiches van derden (zie LEESMIJ.md).
const path = require('path');
const { chromium, devices } = require('playwright');

const BASE = process.env.YG_BASE || 'http://localhost:8765';
const UIT = path.join(__dirname, 'screenshots');
const taal = process.argv[2] === 'en' ? 'en' : 'nl';
const LOCALE = taal === 'en' ? 'en-GB' : 'nl-NL';
const UTRECHT = [52.0907, 5.1214];
const HAARLEM = [52.3874, 4.6462];   // lijst: de eerste kaarten binnen 10 km hebben geen foto (14 dec 2026)

// ── Wat er in beeld komt ─────────────────────────────────────────────────
const ROUTE = {
  naam: { nl: 'Vlooienmarkten rond Rotterdam', en: 'Flea markets around Rotterdam' },
  datum: '2026-12-20', vertrek: '09:00',
  stops: [
    { titel: 'Vlooienmarkt Pijnacker', datum: '2026-12-20' },
    { titel: 'Rommelmarkt Margriethal Schiedam', datum: '2026-12-20' },
    { winkel: 'w488' },        // Romunde, kringloop Rotterdam (dagelijks 08-18)
    { winkel: 'w9120' },       // Thrift Shop Rotterdam, vintage (zo 11-18)
    { titel: 'Vintage aan de Maas', datum: '2026-12-20' },
    { titel: 'Pop-up vintage vlooienmarkt bij IKEA Barendrecht', datum: '2026-12-20' }
  ]
};
const DETAIL = 'Leuke markt in Maarssendorp';

async function start(geo) {
  const browser = await chromium.launch({
    args: ['--lang=' + LOCALE],
    env: Object.assign({}, process.env, { LANG: LOCALE.replace('-', '_') + '.UTF-8', LANGUAGE: LOCALE.replace('-', '_') })
  });
  const ctx = await browser.newContext(Object.assign({}, devices['iPhone 15 Pro Max'], {
    viewport: { width: 440, height: 860 }, screen: { width: 440, height: 956 }, deviceScaleFactor: 3,
    locale: LOCALE, timezoneId: 'Europe/Amsterdam'
  }, geo ? { geolocation: { latitude: geo[0], longitude: geo[1] }, permissions: ['geolocation'] } : {}));
  const LEZEN = /\/rest\/v1\/rpc\/(get_[a-z_]+|live_statussen|listing_ik_ga_aantallen)\b|\/functions\/v1\/route-plan\b/;
  await ctx.route(/supabase\.co\//, r => {
    const q = r.request(), m = q.method();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS' || LEZEN.test(q.url())) return r.continue();
    return r.abort();
  });
  await ctx.addInitScript(l => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };
    try {
      ['yg-onboarded', 'yg-cookie-notice-v2', 'yg-gps-intro-seen'].forEach(k => localStorage.setItem(k, '1'));
      localStorage.setItem('yg-lang', l);
    } catch (e) {}
    // In de native app hoort '‹ yardigo.nl' verborgen te zijn; app.html toont hem
    // door .terug-site{display:block}. Hier zoals bedoeld (zie LEESMIJ: bekende fout).
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style'); s.textContent = '#terug-site[hidden]{display:none!important}'; document.head.appendChild(s);
    });
  }, taal);
  const page = await ctx.newPage();
  await page.goto(BASE + '/app', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(3500);
  return { browser, page };
}
const rust = async (page, ms = 2500) => {
  await page.waitForTimeout(ms);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
};
const tab = (page, naam) => page.locator('#bni-' + naam).click();
const opslaan = (page, naam) => page.screenshot({ path: path.join(UIT, taal, naam + '.png') });

const SCHERMEN = {
  async kaart() {
    const { browser, page } = await start(UTRECHT);
    await page.evaluate(() => map.setView([52.12, 5.12], 10));
    await rust(page, 3500);
    await opslaan(page, 'kaart');
    await browser.close();
  },
  async route() {
    const { browser, page } = await start();
    const fout = await page.evaluate(async ([o, naam]) => {
      const K = YGKaart, l = await K.laad(), w = await K.winkels(), lijst = [];
      for (const s of o.stops) {
        if (s.winkel) { const x = w.find(y => y.id === s.winkel); if (!x) return s.winkel; lijst.push(K.stopWinkel(x)); continue; }
        const v = l.find(y => y.titel === s.titel && y.van === s.datum);
        if (!v || v.foto) return s.titel;
        lijst.push(K.stopVan(Object.assign({ dagen: [v.van] }, v)));
      }
      YGRoute.nieuw(lijst, naam);
      const r = JSON.parse(localStorage.getItem('yg-routes-2')).filter(x => x.stops.length);
      r[0].datum = o.datum; r[0].vertrek = o.vertrek;
      localStorage.setItem('yg-routes-2', JSON.stringify(r));
      localStorage.setItem('yg-route-actief', JSON.stringify(r[0].id));
      return '';
    }, [ROUTE, ROUTE.naam[taal]]);
    if (fout) throw new Error('Stop niet gevonden of met foto: ' + fout);
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(3000);
    await tab(page, 'route'); await rust(page);
    await page.locator('#yg-route-houder [data-actie=kortste]').first().click();   // "Zet in een slimme volgorde"
    await page.waitForFunction(() => { const h = document.querySelector('#yg-route-houder'); return h && /\d+ km/.test(h.innerText) && !/…/.test(h.innerText); }, null, { timeout: 60000 });
    await page.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); window.scrollTo(0, 0); });
    await rust(page);
    await opslaan(page, 'route');
    await browser.close();
  },
  async detail() {
    const { browser, page } = await start(UTRECHT);
    await page.evaluate(() => map.setView([52.14, 5.04], 12));
    await rust(page);
    await page.evaluate(t => openDetail(sales.find(s => s.title === t).id), DETAIL);
    await rust(page, 4000);
    const foto = await page.evaluate(t => { const s = sales.find(x => x.title === t); return (s.photos || []).length + (s.photo_count || 0); }, DETAIL);
    if (foto) throw new Error('Detail heeft foto\'s van derden: kies een andere verkoop');
    // Helemaal doorgescrold: titel blijft in beeld, de knop 'Ik ga erheen!' staat er heel op.
    await page.evaluate(() => { const s = document.querySelector('#detailOv .sheet'); if (s) s.scrollTop = s.scrollHeight; });
    await rust(page, 1000);
    await opslaan(page, 'detail');
    await browser.close();
  },
  async lijst() {
    const { browser, page } = await start(HAARLEM);
    await tab(page, 'lijst'); await rust(page);
    await page.locator('#btn-afstand').click(); await page.waitForTimeout(800);
    await page.locator('text="10 km" >> visible=true').first().click();
    await rust(page, 3000);
    const metFoto = await page.evaluate(() => [...document.querySelectorAll('#cardList img')].filter(i => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 40; }).map(i => i.src.slice(0, 80)));
    if (metFoto.length) throw new Error('Lijst toont foto\'s: ' + metFoto.join(', '));
    await page.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); window.scrollTo(0, 0); });
    await rust(page, 1000);
    await opslaan(page, 'lijst');
    await browser.close();
  },
  async lagen() {
    const { browser, page } = await start(UTRECHT);
    await page.evaluate(() => map.setView([52.09, 5.12], 13));
    await page.evaluate(() => { winkelsAan(true); kramenAan(false); plekkenAan('weekmarkt', true); plekkenAan('boer', true); plekkenAan('ruilkast', true); });
    await rust(page, 8000);
    await page.locator('.yg-lagen__knop').click();
    await rust(page, 1500);
    await opslaan(page, 'lagen');
    await browser.close();
  },
  async meldingen() {
    const { browser, page } = await start();
    await page.evaluate(() => openNotifWizard()); await page.waitForTimeout(1500);
    await page.locator('button:visible', { hasText: taal === 'en' ? /Get started|Let/ : 'Aan de slag' }).last().click();
    await rust(page, 2000);
    await opslaan(page, 'meldingen');
    await browser.close();
  },
  async plaatsen() {
    const { browser, page } = await start();
    await page.evaluate(() => openAdd());
    await rust(page, 2500);
    await opslaan(page, 'plaatsen');
    await browser.close();
  }
};

(async () => {
  const welke = process.argv[3] ? [process.argv[3]] : Object.keys(SCHERMEN);
  for (const w of welke) { console.log(taal + ': ' + w); await SCHERMEN[w](); }
})().catch(e => { console.error(e.message); process.exit(1); });
