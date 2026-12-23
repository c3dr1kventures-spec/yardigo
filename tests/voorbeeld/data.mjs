// Fictieve gegevens voor de lokale preview en de browsertests. Niets hiervan
// bestaat echt: geen namen, adressen of aanmeldingen uit de database. Datums
// schuiven mee met vandaag, zodat elk scenario altijd te testen is.
export const vandaag = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
export function plus(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const wd = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
export function zaterdag(iso = vandaag()) { const w = wd(iso); return w === 6 ? iso : w === 0 ? plus(iso, -1) : plus(iso, 6 - w); }
export function woensdagOver(n) { let d = plus(vandaag(), n); while (wd(d) !== 3) d = plus(d, 1); return d; }

const PLAATS = {
  Utrecht: [52.0907, 5.1214, 'utrecht'], Amersfoort: [52.1561, 5.3878, 'utrecht'], Zeist: [52.0907, 5.2332, 'utrecht'], Houten: [52.0283, 5.1683, 'utrecht'],
  Nieuwegein: [52.0292, 5.0806, 'utrecht'], Hilversum: [52.2292, 5.1669, 'noord-holland'], Amsterdam: [52.3676, 4.9041, 'noord-holland'], Haarlem: [52.3874, 4.6462, 'noord-holland'],
  Rotterdam: [51.9244, 4.4777, 'zuid-holland'], Leiden: [52.1601, 4.497, 'zuid-holland'], Gouda: [52.0115, 4.7105, 'zuid-holland'], Breda: [51.5719, 4.7683, 'noord-brabant'],
  Eindhoven: [51.4416, 5.4697, 'noord-brabant'], Tilburg: [51.5555, 5.0913, 'noord-brabant'], Arnhem: [51.9851, 5.8987, 'gelderland'], Ede: [52.0403, 5.6649, 'gelderland'],
  Zwolle: [52.5168, 6.083, 'overijssel'], Enschede: [52.2215, 6.8937, 'overijssel'], Assen: [52.9925, 6.5649, 'drenthe'], Groningen: [53.2194, 6.5665, 'groningen'],
  Leeuwarden: [53.2012, 5.7999, 'friesland'], Maastricht: [50.8514, 5.691, 'limburg'], Middelburg: [51.4988, 3.611, 'zeeland'], Lelystad: [52.5185, 5.4714, 'flevoland'],
  Bunnik: [52.0664, 5.1986, 'utrecht'], Woerden: [52.085, 4.8835, 'utrecht'],
};
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
let teller = 0;
function verkoop(titel, plaats, soort, van, o = {}) {
  const n = ++teller, [lat, lng, provincie] = PLAATS[plaats];
  const s = { oprit: ['garagesale', 'opritverkoop'], route: ['rommelmarkt', 'rommelroute'], markt: ['rommelmarkt', 'rommelmarkt'], vlooien: ['vlooienmarkt', 'vlooienmarkt'],
    beurs: ['rommelmarkt', 'verzamelbeurs'], kerst: ['rommelmarkt', 'kerstmarkt'], kofferbak: ['kofferbakverkoop', 'kofferbakverkoop'] }[soort];
  const h = (n * 137.5) * Math.PI / 180, r = 0.004 + (n % 6) * 0.0035;
  const particulier = soort === 'oprit' || soort === 'route';
  return {
    id: uuid(n), user_id: uuid(900 + n), title: titel, category: s[0], event_subtype: s[1], address: particulier ? null : 'Voorbeeldplein ' + n, city: plaats, postal_code: null,
    latitude: +(lat + r * Math.sin(h)).toFixed(5), longitude: +(lng + 1.6 * r * Math.cos(h)).toFixed(5), date_start: van, date_end: o.tot || null,
    time_start: o.begin === undefined ? '10:00:00' : o.begin, time_end: o.eind === undefined ? '16:00:00' : o.eind, images: o.foto ? ['/tests/voorbeeld/foto/' + o.foto] : [], photo_count: o.foto ? 1 : 0,
    tags: o.tags || [], status: 'active', view_count: 0, created_at: plus(vandaag(), -(n % 14)) + 'T10:00:00+00:00', updated_at: plus(vandaag(), -1) + 'T10:00:00+00:00',
    address_reveal_mode: particulier ? 'day_before' : 'immediate', address_visible_at: null, neighborhood_group_id: null, confirmation_status: 'confirmed', confirmation_method: 'self_confirmed',
    placed_by: particulier ? 'user' : 'yardigo', source_label: null, claimed_by_user_id: null, location_approx: particulier, short_code: 'vb' + n,
    description: o.tekst || 'Voorbeeldtekst voor de lokale preview. Deze verkoop bestaat niet echt.', land: 'nl', plaats_ok: true, organizer_name: o.organisator || null, organizer_url: null, provincie, _lt: o.lt || null, _live: o.live || null,
  };
}
export function listings() {
  teller = 0;
  const v = vandaag(), za = zaterdag(), zo = plus(za, 1), vr = plus(za, -1), wo = woensdagOver(8);
  return [
    verkoop('Garagesale Kastanjelaan', 'Utrecht', 'oprit', v, { begin: '09:00:00', eind: '20:00:00', foto: 'a.svg', tags: ['speelgoed', 'boeken'], live: 'open' }),
    verkoop('Zolder leeg in de Vogelbuurt', 'Utrecht', 'oprit', za, { foto: 'b.svg', tags: ['meubels', 'keukenspullen'] }),
    verkoop('Garage vol gereedschap', 'Zeist', 'oprit', za, { begin: '09:00:00', eind: '13:00:00', tags: ['gereedschap'] }),
    verkoop('Kinderkleding en speelgoed', 'Houten', 'oprit', zo, { foto: 'c.svg', tags: ['kinderkleding', 'speelgoed'] }),
    verkoop('Verhuisverkoop Lindenhof', 'Amersfoort', 'oprit', vr, { tot: zo, begin: '10:00:00', eind: '17:00:00', tags: ['meubels'] }),
    verkoop('Garagesale zonder tijden', 'Bunnik', 'oprit', plus(za, 7), { begin: null, eind: null }),
    verkoop('Platen, boeken en serviesgoed', 'Nieuwegein', 'oprit', plus(za, 8), { tags: ['platen', 'boeken', 'servies'] }),
    verkoop('Oprit vol vintage', 'Hilversum', 'oprit', plus(v, 40), { foto: 'a.svg', tags: ['vintage'] }),
    verkoop('Buurtroute Molenkwartier', 'Utrecht', 'route', v, { begin: '09:00:00', eind: '21:00:00', live: 'bijna_leeg', tekst: 'Meer dan twintig huizen in de buurt doen mee. Start bij het buurthuis.' }),
    verkoop('Rommelroute Waterwijk', 'Amersfoort', 'route', za, { foto: 'b.svg', tekst: 'Vijftien adressen doen mee.' }),
    verkoop('Rommelroute De Hoven', 'Houten', 'route', plus(za, 7)),
    verkoop('Voorjaarsroute Oud-Zuid', 'Tilburg', 'route', plus(v, 120)),
    verkoop('Rommelmarkt Sporthal Noord', 'Utrecht', 'markt', za, { begin: '09:00:00', eind: '15:00:00', lt: 'binnen', foto: 'c.svg', organisator: 'Voorbeeld Markten' }),
    verkoop('Rommelmarkt op het Dorpsplein', 'Zeist', 'markt', zo, { lt: 'buiten' }),
    verkoop('Overdekte rommelmarkt De Loods', 'Amersfoort', 'markt', zo, { lt: 'binnen', begin: '09:00:00', eind: '16:00:00' }),
    verkoop('Snuffelmarkt midden in de week', 'Woerden', 'markt', wo, { lt: 'binnen', begin: '13:00:00', eind: '20:00:00' }),
    verkoop('Vlooienmarkt De Kade', 'Rotterdam', 'vlooien', za, { lt: 'buiten' }),
    verkoop('Rommelmarkt Parkzijde', 'Eindhoven', 'markt', plus(za, 7), { lt: 'binnen' }),
    verkoop('Kofferbakverkoop Veemarkt', 'Leiden', 'kofferbak', zo),
    verkoop('Kerstmarkt Binnenstad', 'Haarlem', 'kerst', za, { tot: zo }),
    verkoop('Verzamelbeurs De Vondst', 'Gouda', 'beurs', zo, { lt: 'binnen' }),
    verkoop('Rommelmarkt Buurthuis Oost', 'Amsterdam', 'markt', za, { lt: 'binnen' }),
    verkoop('Rommelmarkt Wijkcentrum', 'Zwolle', 'markt', plus(za, 1)),
    verkoop('Voorjaarsmarkt Marktveld', 'Breda', 'markt', plus(v, 75), { lt: 'buiten' }),
    verkoop('Vrijmarkt Stadspark', 'Groningen', 'markt', plus(v, 125), { lt: 'buiten' }),
  ];
}
const TIJDEN = ['Mo-Sa 10:00-17:00', 'Tu-Sa 10:00-17:00; Su 12:00-17:00', null, 'Mo-Fr 09:30-17:30; Sa 09:30-17:00', 'We-Su 11:00-17:00', null];
const SOORT = ['kringloop', 'kringloop', 'vintage', 'goede_doel', 'tweedehands', 'kringloop', 'boeken'];
export function winkels() {
  const uit = []; let n = 0;
  for (const [plaats, aantal] of [['Utrecht', 6], ['Amersfoort', 3], ['Zeist', 2], ['Houten', 2], ['Hilversum', 2], ['Woerden', 1], ['Bunnik', 1], ['Rotterdam', 3], ['Amsterdam', 4], ['Eindhoven', 2], ['Assen', 1], ['Middelburg', 1]])
    for (let i = 0; i < aantal; i++) {
      n++; const [lat, lng] = PLAATS[plaats], h = n * 2.4, r = 0.006 + (n % 5) * 0.003, soort = SOORT[i % SOORT.length];
      uit.push({ id: n, naam: { kringloop: 'Kringloop ', vintage: 'Vintage ', goede_doel: 'Winkel van de Hoop ', tweedehands: 'Tweede Kans ', boeken: 'Boekenhoek ' }[soort] + ['De Spaan', 'Het Pakhuis', 'Rondje Om', 'De Schakel', 'Zolder', 'Nieuw Leven'][n % 6],
        soort, straat: 'Voorbeeldstraat', huisnummer: String(n), postcode: null, plaats, land: 'nl', latitude: +(lat + r * Math.sin(h)).toFixed(5), longitude: +(lng + 1.6 * r * Math.cos(h)).toFixed(5), openingstijden: TIJDEN[n % 6], website: null });
    }
  return uit;
}
export function plekken(laag) {
  const b = (id, soort, naam, plaats, o = {}) => ({ id, laag, soort, naam, operator: null, straat: null, huisnummer: null, plaats, land: 'nl', latitude: PLAATS[plaats][0] + 0.006, longitude: PLAATS[plaats][1] - 0.011,
    openingstijden: null, website: null, marktdagen: null, tijden: null, leesbaar: null, aanbod: [], biologisch: null, bij_plek_id: null, ...o });
  if (laag === 'weekmarkt') return [b(1, 'markt', null, 'Utrecht', { openingstijden: 'We,Sa 09:00-17:00', marktdagen: [3, 6], tijden: { 3: '09:00-17:00', 6: '09:00-17:00' }, leesbaar: true }), b(2, 'markt', null, 'Zeist', { openingstijden: 'Th 09:00-14:00', marktdagen: [4], tijden: { 4: '09:00-14:00' }, leesbaar: true })];
  if (laag === 'boer') return [b(11, 'winkel', 'Boerderij Voorbeeldzicht', 'Bunnik', { openingstijden: 'Mo-Sa 09:00-18:00', aanbod: ['eieren', 'melk'] }), b(12, 'automaat', 'Eierautomaat', 'Houten', { openingstijden: '24/7', aanbod: ['eieren'] })];
  if (laag === 'ruilkast') return [b(21, 'minibieb', null, 'Utrecht'), b(22, 'minibieb', null, 'Zeist'), b(23, 'weggeefkast', null, 'Amersfoort')];
  return [];
}
export const locatieTypes = () => listings().filter(l => l._lt).map(l => ({ id: l.id, locatie_type: l._lt }));
export const liveStatussen = () => listings().filter(l => l._live).map(l => ({ listing_id: l.id, status: l._live, categorie: null, updated_at: new Date().toISOString() }));
