// Maakt site/img/pins/*.svg: de kleine pins in de legenda, de filterknoppen en de
// lijsten. De tekeningen zelf staan in site/kaart.js, zodat er één bron is.
// Draaien na een wijziging van een pin: node scripts/maak-pins.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

const WORTEL = resolve(import.meta.dirname, '..'), UIT = resolve(WORTEL, 'site/img/pins');
const niets = () => {}, window = { YG: { t: (x) => x, taal: 'nl' }, addEventListener: niets };
vm.runInNewContext(readFileSync(resolve(WORTEL, 'site/kaart.js'), 'utf8'), { window, document: { addEventListener: niets }, YG: window.YG, console });
const K = window.YGKaart;
const PINS = { oprit: ['oprit', 'bord'], route: ['route', 'route'], markt: ['markt', 'kraam'], kerst: ['kerst', 'boom'], beurs: ['beurs', 'ticket'], winkel: ['winkel', 'kringloop'], vintage: ['winkel', 'hanger'],
  oliebol: ['oliebol', 'oliebollen'], weekmarkt: ['weekmarkt', 'mand'], boer: ['boer', 'schuur'], ruilkast: ['ruilkast', 'boek'] };
mkdirSync(UIT, { recursive: true });
for (const [naam, p] of Object.entries(PINS)) writeFileSync(resolve(UIT, naam + '.svg'), K.pinSvg(...p) + '\n');
writeFileSync(resolve(UIT, 'affiche.svg'), K.AFFICHE.replace('<svg class="yg-kpin__affiche"', '<svg xmlns="http://www.w3.org/2000/svg"') + '\n');
console.log('site/img/pins: ' + (Object.keys(PINS).length + 1) + ' plaatjes');
