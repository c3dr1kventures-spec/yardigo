// Webserver met de echte sitebestanden en een Chromium voor de browsertests.
import http from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '../..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
export const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (/^\/v\//.test(p)) p = '/site/verkoop.html';
  let f = resolve(ROOT, '.' + (p === '/' ? '/index.html' : p));
  if (!f.startsWith(ROOT)) { r.writeHead(403).end(); return; }
  if (!extname(f) && existsSync(f + '.html')) f += '.html';
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
}).listen(0);
export const BASIS = `http://localhost:${server.address().port}`;

function zoekChromium() {
  const b = (process.env.PLAYWRIGHT_BROWSERS_PATH || process.env.HOME + '/Library/Caches/ms-playwright') + '/';
  for (const v of readdirSync(b).filter((x) => x.startsWith('chromium_headless_shell')).sort().reverse())
    for (const m of readdirSync(b + v)) for (const n of ['chrome-headless-shell', 'headless_shell']) if (existsSync(`${b}${v}/${m}/${n}`)) return `${b}${v}/${m}/${n}`;
}
export const browser = await chromium.launch({ executablePath: zoekChromium() });
