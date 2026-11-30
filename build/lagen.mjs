// Vaste kaartbestanden per laag (PLAN-winterlagen.md, spelregel 9).
//
// De nachtelijke build schrijft /lagen/<laag>.json. De kaart op de website
// laadt dat bestand van het eigen domein, zodat bezoekers de database niets
// vragen (Disk IO op Nano). De app gebruikt nog de RPC: die laadt van een
// eigen adres en heeft daarvoor eerst een CORS-header nodig.
//
// Vorm: { v: 1, gebouwd: ISO-tijd, n: aantal, d: [rij, …] }. Een rij heeft
// dezelfde velden als YGKaart.winkels() teruggeeft; lege velden vallen weg.
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const r5 = x => Math.round(x * 1e5) / 1e5;

// Rij uit get_winkels_publiek → rij voor de kaart (zie site/kaart.js, winkels()).
export function winkelRij(w) {
  const o = { id: 'w' + w.id, naam: w.naam || '', soort: w.soort, lat: r5(w.latitude), lng: r5(w.longitude) };
  if (w.plaats) o.plaats = w.plaats;
  const adres = [w.straat, w.huisnummer].filter(Boolean).join(' ');
  if (adres) o.adres = adres;
  if (w.openingstijden) o.tijden = w.openingstijden;
  if (w.website) o.website = w.website;
  return o;
}

// Schrijft <root>/lagen/<naam>.json en geeft de grootte in bytes terug.
export function schrijfLaag(root, naam, rijen) {
  const dir = resolve(root, 'lagen');
  mkdirSync(dir, { recursive: true });
  const body = JSON.stringify({ v: 1, gebouwd: new Date().toISOString(), n: rijen.length, d: rijen });
  writeFileSync(resolve(dir, naam + '.json'), body);
  return body.length;
}
