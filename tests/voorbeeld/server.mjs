// Lokale preview met fictieve gegevens: node tests/voorbeeld/server.mjs [poort] [bronmap] [bouwmap]
// Alles wat naar de echte database zou gaan, gaat hier naar een nagemaakte
// (/nep op deze server). Er wordt dus nooit iets uit productie gelezen of geschreven.
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import * as D from './data.mjs';

const REPO = resolve(import.meta.dirname, '../..');
const ECHT = 'https://fwehqudhwzcnkcuypuqw.supabase.co';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain' };
const NEP_GEBRUIKER = { id: '00000000-0000-4000-8000-0000000000aa', aud: 'authenticated', role: 'authenticated', email: 'test@voorbeeld.test', user_metadata: { display_name: 'Test' }, app_metadata: { provider: 'email' }, created_at: '2026-01-01T00:00:00Z' };
export function nepSessie() {
  const b = x => Buffer.from(JSON.stringify(x)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 36000;
  return { access_token: `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: NEP_GEBRUIKER.id, exp, role: 'authenticated' })}.nep`, token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: 'nep', user: NEP_GEBRUIKER };
}
const km = (a, b) => { const r = Math.PI / 180, x = (b[0] - a[0]) * Math.cos((a[1] + b[1]) / 2 * r), y = b[1] - a[1]; return Math.sqrt(x * x + y * y) * 111.32 * 1.3; };
function routePlan(b) {
  const snel = { auto: 45, fiets: 16, lopen: 5 }[b.vervoer] || 45, stuk = (p, q) => ({ afstand: Math.round(km(p, q) * 1000), duur: Math.round(km(p, q) / snel * 3600) + 60 });
  if (b.actie === 'lijn') { const delen = b.punten.slice(1).map((p, i) => stuk(b.punten[i], p)); return { afstand: delen.reduce((s, d) => s + d.afstand, 0), duur: delen.reduce((s, d) => s + d.duur, 0), delen, lijn: b.punten.map(p => [p[1], p[0]]) }; }
  if (b.actie === 'matrix') return { duur: b.punten.map(p => b.punten.map(q => p === q ? 0 : stuk(p, q).duur)) };
  let hier = b.start; const rest = b.stops.slice(), volgorde = [];
  while (rest.length) { rest.sort((x, y) => (x.vensters[0]?.[1] ?? 1e9) - (y.vensters[0]?.[1] ?? 1e9) || km(hier, x.plek) - km(hier, y.plek)); const s = rest.shift(); volgorde.push(s.id); hier = s.plek; }
  return { volgorde, niet: [] };
}

export function maakServer({ bron = REPO, bouw = resolve(REPO, 'overzicht/voorbeeld-bouw'), opties = {} } = {}) {
  const conf = JSON.parse(readFileSync(resolve(bron, 'vercel.json'), 'utf8'));
  const regel = r => ({ re: new RegExp('^' + r.source.replace(/:[a-z]+\*/gi, '(.*)').replace(/:([a-z]+)\(([^)]*)\)/gi, '($2)').replace(/:[a-z]+/gi, '([^/]+)') + '/?$'), doel: r.destination, has: r.has, namen: [...r.source.matchAll(/:([a-z]+)/gi)].map(m => m[1]) });
  const rewrites = (conf.rewrites || []).map(regel).filter(r => !r.has), redirects = (conf.redirects || []).map(regel).filter(r => !r.has);
  const routes = new Map(), log = [];
  const zoek = p => { for (const wortel of [bouw, bron, REPO]) for (const k of [p, p + '.html', p.replace(/\/$/, '') + '.html', p + '/index.html']) { const f = resolve(wortel, '.' + k); if (wortel === REPO && bron !== REPO && !p.startsWith('/tests/voorbeeld/foto/')) continue; if (f.startsWith(wortel) && existsSync(f) && statSync(f).isFile()) return f; } };
  function nep(pad, q, body, antw) {
    const json = (x, s = 200) => { antw.writeHead(s, { 'content-type': 'application/json' }); antw.end(JSON.stringify(x)); };
    const naam = pad.replace(/^\/nep\/(rest\/v1\/)?(rpc\/)?/, '');
    log.push({ naam, methode: q.method, body });
    if (opties.fout && opties.fout.includes(naam)) return json({ message: 'nagemaakte fout' }, 500);
    if (pad.startsWith('/nep/auth/v1/token')) return json(nepSessie());
    if (pad.startsWith('/nep/auth/v1/user')) return json(NEP_GEBRUIKER);
    if (pad.startsWith('/nep/auth/')) return json({});
    if (naam === 'functions/v1/route-plan') return json(routePlan(body));
    const u = new URL(q.url, 'http://x');
    if (naam === 'opgeslagen_routes') {
      if (q.method === 'POST') { routes.set(body.client_id, { ...body, updated_at: new Date().toISOString() }); return json(null, 201); }
      if (q.method === 'DELETE') { routes.delete((u.searchParams.get('client_id') || '').slice(3)); antw.writeHead(204).end(); return; }
      return json([...routes.values()]);
    }
    const leeg = opties.leeg || [], L = () => D.listings().filter(l => !leeg.includes(l.category) && !leeg.includes('listings'));
    const publiek = l => { const { _lt, _live, description, ...r } = l; return r; };
    if (opties.rpc && naam in opties.rpc) return json(opties.rpc[naam]);
    const rpc = {
      get_listings_map: () => L().map(publiek), get_listings_seo_build: () => L(),
      get_listing_detail: () => L().find(l => l.id === body.p_id) || null, get_locatie_types: D.locatieTypes, live_statussen: () => opties.live || D.liveStatussen(),
      get_winkels_publiek: () => leeg.includes('winkels') ? [] : D.winkels(), get_osm_plekken_publiek: () => D.plekken(body.p_laag),
      get_gedeelde_route: () => { const r = [...routes.values()].find(x => x.deel_code === body.p_code); return r ? [r] : []; }, mijn_speldje: () => null, markt_organisator_info: () => [],
    }[naam];
    if (rpc && Number(u.searchParams.get('offset') || 0) > 0) return json([]);
    json(rpc ? rpc() : []);
  }
  const server = http.createServer((q, a) => {
    const u = new URL(q.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/nep/')) { let s = ''; q.on('data', d => { s += d; }); q.on('end', () => { let b = {}; try { b = JSON.parse(s || '{}'); } catch { /* geen json */ } nep(p, q, b, a); }); return; }
    if (p === '/api/pas') { a.writeHead(200, { 'content-type': 'application/json' }).end('{"pas":"nep"}'); return; }
    let f = zoek(p === '/' ? '/index' : p);
    if (!f) for (const r of redirects) { const m = r.re.exec(p); if (m && !/^https?:/.test(r.doel)) { a.writeHead(302, { location: r.doel.replace(/:([a-z]+)\*?/gi, (_, n) => m[r.namen.indexOf(n) + 1] || '') + u.search }).end(); return; } }
    if (!f) for (const r of rewrites) { const m = r.re.exec(p); if (m && !r.doel.startsWith('/api/')) { f = zoek(r.doel.split('?')[0].replace(/:([a-z]+)\*?/gi, (_, n) => m[r.namen.indexOf(n) + 1] || '').replace(/\.html$/, '')); if (f) break; } }
    if (!f) { const n = zoek('/404'); a.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }).end(n ? readFileSync(n) : 'Niet gevonden'); return; }
    let inhoud = readFileSync(f); const ext = extname(f);
    if (ext === '.js' || ext === '.html') inhoud = inhoud.toString('utf8').replaceAll(ECHT, `http://${q.headers.host}/nep`).replaceAll('sb-fwehqudhwzcnkcuypuqw', 'sb-localhost');
    a.writeHead(200, { 'content-type': TYPE[ext] || 'application/octet-stream', 'cache-control': 'no-store' }).end(inhoud);
  });
  return { server, log, routes, opties, start: (poort = 0) => new Promise(ok => server.listen(poort, 'localhost', () => ok(`http://localhost:${server.address().port}`))) };
}
if (process.argv[1] === import.meta.filename) {
  const s = maakServer({ bron: process.argv[3] ? resolve(process.argv[3]) : REPO, ...(process.argv[4] ? { bouw: resolve(process.argv[4]) } : {}) });
  s.start(Number(process.argv[2]) || 8788).then(b => console.log('Preview met fictieve gegevens: ' + b));
}
