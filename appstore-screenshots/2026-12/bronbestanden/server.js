// Lokale spiegel van de Vercel-routing van YardiGo (cleanUrls + rewrites uit vercel.json).
// Serveert de repo zelf; data komt live uit Supabase, tegels van CARTO. Alleen lezen.
// Gebruik: node server.js   (luistert op http://localhost:8765)
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const PORT = +(process.env.PORT || 8765);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
function bestand(p) { try { const s = fs.statSync(p); if (s.isFile()) return p; if (s.isDirectory() && fs.existsSync(path.join(p, 'index.html'))) return path.join(p, 'index.html'); } catch (e) {} return null; }
function zoek(url) {
  const p = decodeURIComponent(url.split('?')[0]);
  if (/^\/v\/[0-9a-f-]{36}\/?$/i.test(p)) return bestand(path.join(ROOT, p)) || path.join(ROOT, 'site/verkoop.html');
  if (/^\/route\/[A-Za-z0-9]+\/?$/.test(p)) return path.join(ROOT, 'route.html');
  if (p === '/verkoop') return path.join(ROOT, 'app.html');
  if (p === '/plek-aanmelden') return path.join(ROOT, 'aanmelden.html');
  const abs = path.join(ROOT, p);
  if (!abs.startsWith(ROOT)) return null;
  return bestand(abs) || bestand(abs.replace(/\/$/, '') + '.html');
}
http.createServer((req, res) => {
  const f = zoek(req.url);
  if (!f) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('YardiGo-spiegel op http://localhost:' + PORT));
