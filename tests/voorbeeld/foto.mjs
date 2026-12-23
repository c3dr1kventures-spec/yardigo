// Schermbeelden en maten: node tests/voorbeeld/foto.mjs <bronmap> <bouwmap> <uitmap> [filter] [breedtes]
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { maakServer } from './server.mjs';
import { listings, winkels } from './data.mjs';
export function chromiumPad() {
  const b = (process.env.PLAYWRIGHT_BROWSERS_PATH || process.env.HOME + '/Library/Caches/ms-playwright') + '/';
  for (const v of readdirSync(b).filter(x => x.startsWith('chromium_headless_shell')).sort().reverse())
    for (const m of readdirSync(b + v)) for (const n of ['chrome-headless-shell', 'headless_shell']) if (existsSync(`${b}${v}/${m}/${n}`)) return `${b}${v}/${m}/${n}`;
}
// Stops zoals kaart.js ze maakt, om een route vooraf klaar te zetten.
export function stops(ids) {
  const soort = l => l.event_subtype === 'rommelroute' ? 'route' : l.category === 'garagesale' ? 'oprit' : 'markt';
  const alles = [...listings().map(l => ({ id: l.id, titel: l.title, soort: soort(l), lat: l.latitude, lng: l.longitude, plaats: l.city, sub: '', benadering: l.location_approx, van: l.date_start, tot: l.date_end || l.date_start, begin: l.time_start, eind: l.time_end })),
    ...winkels().map(w => ({ id: 'w' + w.id, titel: w.naam, soort: 'winkel', lat: w.latitude, lng: w.longitude, plaats: w.plaats, sub: 'Kringloop', benadering: false, tijden: w.openingstijden }))];
  return ids.map(t => alles.find(s => s.id === t || s.titel === t)).filter(Boolean);
}
export const route = (ids, extra = {}) => [{ id: 'r1', naam: '', datum: '', vertrek: '09:00', vervoer: 'auto', start: null, eind: null, stops: stops(ids), geweest: [], bijgewerkt: Date.now(), ...extra }];
export const UTRECHT = { naam: 'Utrecht', lat: 52.0907, lng: 5.1214 };
if (process.argv[1] === import.meta.filename) {
  const [bron, bouw, uit, filter = '', breedtes = '375,390,768,1280,1440,1920'] = process.argv.slice(2);
  const s = maakServer({ bron: resolve(bron), bouw: resolve(bouw) }), basis = await s.start(), browser = await chromium.launch({ executablePath: chromiumPad() });
  mkdirSync(uit, { recursive: true });
  const DRIE = ['Zolder leeg in de Vogelbuurt', 'Rommelmarkt Sporthal Noord', 'Garage vol gereedschap'];
  const paginas = [['home', '/'], ['kaart', '/kaart'], ['kaart-route', '/kaart', DRIE], ['route', '/route', DRIE], ['route-leeg', '/route'], ['garagesales', '/opritverkoop'], ['rommelroutes', '/rommelroute'], ['rommelmarkten', '/rommelmarkt'],
    ['kringloop', '/kringloop'], ['agenda', existsSync(resolve(bron, 'build/overzicht.mjs')) ? '/agenda' : '/rommelmarkt/dit-weekend'], ['account', '/account'], ['app', '/app']].filter(p => !filter || filter.split(',').includes(p[0]));
  const maten = [];
  const taken = breedtes.split(',').map(Number).flatMap(b => paginas.map(p => [b, ...p]));
  const doe = async ([b, naam, pad, r]) => {
    const h = b < 600 ? 812 : b < 1000 ? 1024 : 900, ctx = await browser.newContext({ viewport: { width: b, height: h }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', hasTouch: b < 600, isMobile: b < 600 });
    await ctx.addInitScript(([plek, rt]) => { localStorage.setItem('yg-plek', JSON.stringify(plek)); if (rt) { localStorage.setItem('yg-routes-2', JSON.stringify(rt)); localStorage.setItem('yg-route-actief', '"r1"'); } }, [UTRECHT, r ? route(r) : null]);
    const p = await ctx.newPage(), fouten = []; p.on('pageerror', e => fouten.push(e.message));
    await p.goto(basis + pad, { waitUntil: 'load' }); await p.waitForTimeout(1800);
    maten.push({ naam, b, ...await p.evaluate(() => { const y = q => { const e = [...document.querySelectorAll(q)].find(x => x.offsetParent); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }; const t = document.querySelector('.yg-toolbar');
      return { balkBreed: t && t.offsetParent ? t.scrollWidth : undefined, eersteResultaat: y('.sale-card, .yg-item, .yg-row, .winkel-card, .yg-lijst__kaart') ?? undefined, overloop: document.documentElement.scrollWidth - innerWidth, hoogte: document.documentElement.scrollHeight }; }), fouten: fouten.length ? fouten : undefined });
    await p.screenshot({ path: `${uit}/${naam}-${b}.png` }); await ctx.close();
  };
  // Vier tegelijk: snel genoeg zonder de computer dicht te zetten.
  await Promise.all([0, 1, 2, 3].map(async () => { while (taken.length) await doe(taken.shift()); }));
  writeFileSync(`${uit}/maten.json`, JSON.stringify(maten, null, 1)); maten.sort((x, y) => x.b - y.b); console.table(maten.map(m => ({ ...m, fouten: m.fouten?.join('; ').slice(0, 80) })));
  await browser.close(); s.server.close();
}
