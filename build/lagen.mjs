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

// Rij uit get_osm_plekken_publiek (al met id 'p…', lat, lng) → rij voor de kaart.
export function plekRij(p) {
  const o = { id: p.id, soort: p.soort, lat: r5(p.lat), lng: r5(p.lng) };
  if (p.naam) o.naam = p.naam;
  if (p.operator) o.operator = p.operator;
  if (p.plaats) o.plaats = p.plaats;
  if (p.straat) o.straat = p.straat;
  const adres = [p.straat, p.huisnummer].filter(Boolean).join(' ');
  if (adres) o.adres = adres;
  if (p.openingstijden) o.open = p.openingstijden;
  if (p.website) o.website = p.website;
  if (p.marktdagen && p.marktdagen.length) o.dagen = p.marktdagen;
  if (p.tijden && Object.keys(p.tijden).length) o.dagtijden = p.tijden;
  if (p.leesbaar === true) o.leesbaar = true;
  if (p.aanbod && p.aanbod.length) o.aanbod = p.aanbod;
  if (p.biologisch) o.bio = true;
  if (p.bij_plek_id) o.bij = 'p' + p.bij_plek_id;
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
