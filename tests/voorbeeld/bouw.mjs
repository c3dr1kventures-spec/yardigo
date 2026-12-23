// Bouwt de gegenereerde pagina's met fictieve gegevens, buiten de site om:
// node tests/voorbeeld/bouw.mjs [bronmap] [doelmap] [--leeg=soort,soort]
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { maakServer } from './server.mjs';
const REPO = resolve(import.meta.dirname, '../..');
const arg = process.argv.slice(2).filter(x => !x.startsWith('--')), leeg = (process.argv.find(x => x.startsWith('--leeg=')) || '').slice(7).split(',').filter(Boolean);
const bron = resolve(arg[0] || REPO), doel = resolve(arg[1] || resolve(REPO, 'overzicht/voorbeeld-bouw'));
if (!/voorbeeld|scratchpad/.test(doel)) throw new Error('Doelmap moet een voorbeeldmap zijn');
rmSync(doel, { recursive: true, force: true }); mkdirSync(doel, { recursive: true });
for (const x of ['build', 'site', 'index.html', 'kaart.html', 'route.html', 'package.json']) cpSync(resolve(bron, x), resolve(doel, x), { recursive: true });
const s = maakServer({ bron, opties: { leeg } }), basis = await s.start();
const p = spawn('node', ['build/prerender.mjs'], { cwd: doel, stdio: 'inherit', env: { ...process.env, SUPABASE_URL: basis + '/nep', SEO_BUILD_KEY: 'test' } });
p.on('exit', c => { for (const x of ['build', 'site', 'index.html', 'kaart.html', 'route.html', 'package.json']) rmSync(resolve(doel, x), { recursive: true, force: true }); s.server.close(); process.exit(c); });
