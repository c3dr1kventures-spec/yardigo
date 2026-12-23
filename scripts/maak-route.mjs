// route.html = kaart.html met een eigen titel, omschrijving en canonical. Eén pagina,
// twee adressen: /kaart (Ontdekken) en /route (Mijn route). Draaien na een wijziging
// in kaart.html: node scripts/maak-route.mjs. tests/voorbeeld controleert of ze gelijk zijn.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const WORTEL = resolve(import.meta.dirname, '..');
const WISSELS = [
  [/<title>[^<]*<\/title>/, '<title>Routeplanner: plan je rommelmarkt- en kringlooproute | YardiGo</title>'],
  [/<meta name="description" content="[^"]*">/, '<meta name="description" content="Zet garagesales, rommelroutes, rommelmarkten en kringloopwinkels in één route. YardiGo zoekt een slimme volgorde met de openingstijden erbij. Delen via WhatsApp en starten in Google Maps, Apple Kaarten of Waze.">'],
  [/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://www.yardigo.nl/route">'],
  [/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="https://www.yardigo.nl/route">'],
  [/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Routeplanner: plan je snuffeldag | YardiGo">'],
  [/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="Garagesales, rommelmarkten en kringloopwinkels in één slimme route.">'],
  [/<body class="yg-mappage" data-weergave="ontdek">/, '<body class="yg-mappage" data-weergave="route">'],
  [/ {2}\/\/ route\.html is een kopie[^\n]*\n/, '  // GEMAAKT uit kaart.html door scripts/maak-route.mjs: niet met de hand aanpassen.\n'],
  [/(<section class="yg-split__list yg-rp__lijst"[^>]*>)<\/section>/, '$1<h1 id="yg-route-kop" data-i18n="kp.myRoute">Mijn route</h1><p class="yg-meta">Zet garagesales, rommelmarkten en kringloopwinkels in je route. YardiGo zoekt een slimme volgorde met de openingstijden erbij.</p></section>'],
  // Eén h1 per pagina: op /route is dat de kop van de route.
  [/<h1 id="res"([^>]*)>([^<]*)<\/h1>/, '<h2 id="res"$1>$2</h2>'],
];
export function maakRouteHtml(kaart) {
  return WISSELS.reduce((uit, [van, naar]) => {
    if (!van.test(uit)) throw new Error('maak-route: niet gevonden in kaart.html: ' + van);
    return uit.replace(van, naar);
  }, kaart);
}
if (process.argv[1] === import.meta.filename) {
  writeFileSync(resolve(WORTEL, 'route.html'), maakRouteHtml(readFileSync(resolve(WORTEL, 'kaart.html'), 'utf8')));
  console.log('route.html gemaakt uit kaart.html');
}
