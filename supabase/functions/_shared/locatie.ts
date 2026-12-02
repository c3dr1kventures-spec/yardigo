// YardiGo – ligt de pin echt in de opgegeven plaats?
//
// Geocoders geven bij twijfel zomaar een gelijknamige straat elders terug
// (PDOK kent alleen NL: "Kerkplein, Beerse" werd het Kerkplein in Deurne).
// Daarom elke plek toetsen aan de plaatsnaam, met een eigen referentielijst
// in de database (public.plaatsen, GeoNames; geladen door laad-plaatsen) en
// de SQL-functie plek_toets. Geen externe dienst nodig, dus geen storingen
// of limieten (Nominatim blokkeert de Supabase-servers, Photon is traag).
//
// Gebruikt bij publiceren (_shared/publish.ts), bij het geocoderen in de
// importroutes, en door de uurlijkse controle (telegram-bot ?action=locaties).

export interface Plek { lat: number; lng: number }
export interface Toets {
  status: 'ok' | 'afwijkend' | 'onbekend' | 'storing';
  km: number | null;
  kandidaten: number;        // aantal plaatsen met deze naam
  centrum: Plek | null;      // grootste plaats met deze naam
  eenduidig: boolean;        // alle plaatsen met deze naam liggen bij elkaar
}

export function norm(x: unknown): string {
  return String(x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
}

// Varianten van een plaatsnaam om te proberen, in volgorde:
// "'s-Gravenhage" → Den Haag; "B 2390 Malle (Oostmalle)" → "Malle", "Oostmalle";
// "Rosekapellewijk, Borsbeek" → beide delen; "Schiedam noord" → "Schiedam".
const ALIAS: Record<string, string> = { sgravenhage: 'Den Haag', thehague: 'Den Haag', sgravenzande: "'s-Gravenzande" };
function plaatsVarianten(plaats: string): string[] {
  const binnenHaakjes = [...plaats.matchAll(/\((.*?)\)/g)].map(m => m[1].trim());
  const schoon = plaats.replace(/\(.*?\)/g, ' ')
    .replace(/\b(?:[A-Za-z]{1,2}[- ]?)?\d{4}(?:\s?[A-Za-z]{2})?\b/g, ' ')   // postcodes, ook "B-2390" en "1234 AB"
    .replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').trim();
  const delen = schoon.split(',').map(d => d.trim()).filter(d => d.length > 1);
  const eersteWoord = schoon.includes(' ') ? schoon.split(/[ ,]+/)[0] : '';
  // Duitse stadsdelen: "Meerbusch-Strümp" → "Meerbusch", "Strümp".
  const streepDelen = delen.length === 1 && /\p{L}-\p{L}/u.test(schoon) && !/^'s-/i.test(schoon)
    ? schoon.split('-').map(d => d.trim()).filter(d => d.length >= 4) : [];
  const alias = ALIAS[norm(plaats)] || ALIAS[norm(schoon)];
  return [...new Set([alias, schoon, ...delen, ...binnenHaakjes, eersteWoord, ...streepDelen].filter(v => v && v.length > 1))].slice(0, 6) as string[];
}

export async function toetsPlek(sb: any, p: Plek | null, plaats: string | null): Promise<Toets> {
  const leeg: Toets = { status: 'onbekend', km: null, kandidaten: 0, centrum: null, eenduidig: false };
  if (!plaats) return leeg;
  const v = plaatsVarianten(plaats).map(norm).filter(n => n.length >= 2);
  if (!v.length) return leeg;
  const r = await sb.rpc('plek_toets', { p_lat: p?.lat ?? null, p_lng: p?.lng ?? null, p_varianten: v });
  if (r.error) { console.log('plek_toets', r.error.message); return { ...leeg, status: 'storing' }; }
  const x = r.data?.[0];
  // Naam staat niet in de lijst (bv. Frankrijk): vraag de kaart in welke
  // plaats de pin ligt en vergelijk de namen.
  if (!x?.kandidaten && p && await pinInPlaats(p, v)) return { ...leeg, status: 'ok', km: 0 };
  if (!x) return leeg;
  return {
    status: x.kandidaten ? (p ? x.status : 'onbekend') : 'onbekend',
    km: x.km, kandidaten: x.kandidaten, eenduidig: !!x.eenduidig,
    centrum: x.beste_lat != null ? { lat: x.beste_lat, lng: x.beste_lng } : null,
  };
}

async function pinInPlaats(p: Plek, varianten: string[]): Promise<boolean> {
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?limit=1&lat=${p.lat}&lon=${p.lng}`,
      { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'YardiGo/1.0 (https://www.yardigo.nl)' } });
    const x = (await r.json())?.features?.[0]?.properties || {};
    const namen = [x.city, x.district, x.locality, x.town, x.village, x.name].filter(Boolean).map(norm);
    return varianten.some(v => namen.includes(v));
  } catch { return false; }
}

// PDOK (alleen NL): exacte adressen.
async function pdok(q: string): Promise<Plek | null> {
  try {
    const r = await fetch('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=1&fl=centroide_ll&fq=type:(adres+woonplaats+weg)&q=' + encodeURIComponent(q),
      { signal: AbortSignal.timeout(5000) });
    const c = (await r.json())?.response?.docs?.[0]?.centroide_ll;
    const m = typeof c === 'string' ? c.match(/POINT\(([-\d.]+)\s+([-\d.]+)\)/) : null;
    return m ? { lng: parseFloat(m[1]), lat: parseFloat(m[2]) } : null;
  } catch { return null; }
}

// Geopunt (alleen Vlaanderen): exacte adressen uit het adressenregister.
// Kan niet tegen haakjes ("Leuven (Heverlee)"), die halen we eruit.
export async function vlaanderen(q: string): Promise<Plek | null> {
  try {
    const r = await fetch('https://geo.api.vlaanderen.be/geolocation/v4/Location?c=1&q=' + encodeURIComponent(q.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ')),
      { signal: AbortSignal.timeout(6000) });
    const l = (await r.json())?.LocationResult?.[0]?.Location;
    return l?.Lat_WGS84 ? { lat: l.Lat_WGS84, lng: l.Lon_WGS84 } : null;
  } catch { return null; }
}

// Photon (OpenStreetMap, heel Europa): vangnet voor Wallonië, Brussel en
// Duitsland. Trager, dus als laatste.
// Met land: alleen treffers in dat land.
export async function photon(q: string, land?: string | null): Promise<Plek | null> {
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=5&q=' + encodeURIComponent(q.replace(/[()]/g, ' ')),
      { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'YardiGo/1.0 (https://www.yardigo.nl)' } });
    const landen = land ? [land] : ['NL', 'BE', 'DE', 'LU'];
    const f = ((await r.json())?.features || []).find((x: any) => landen.includes(x?.properties?.countrycode));
    const c = f?.geometry?.coordinates;
    return c ? { lng: c[0], lat: c[1] } : null;
  } catch { return null; }
}

// OpenRouteService-geocoder (api.heigit.org/pelias sinds 24 nov 2026; Pelias op OpenStreetMap + adresregisters). Werkt
// wél vanaf de Supabase-edge (Photon geeft daar time-outs, Nominatim 403) en
// kent ook gebouwen, pleinen en kerken ("Overdekte Veemarkt", "Grote Kerk").
// Gebruikt de sleutel van de routeplanner (ORS_API_KEY; 1000 zoekvragen/dag).
// Een treffer op plaatsniveau is geen exacte plek en telt niet.
const ORS_GROF = new Set(['locality', 'localadmin', 'county', 'macrocounty', 'region', 'macroregion', 'country', 'borough', 'coarse']);
export async function ors(q: string, land?: string | null): Promise<Plek | null> {
  const key = Deno.env.get('ORS_API_KEY');
  if (!key) return null;
  try {
    const landen = (land ? [land] : ['NL', 'BE', 'DE', 'LU']).map(l => l.toUpperCase());
    const url = 'https://api.heigit.org/pelias/v1/search?size=5&layers=venue,address,street&boundary.country=' +
      landen.join(',') + '&text=' + encodeURIComponent(q.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim());
    const r = await fetch(url, { headers: { Authorization: key, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) { console.log('ors', r.status); return null; }
    for (const f of (await r.json())?.features || []) {
      const pr = f?.properties || {};
      // 'fallback' = Pelias vond het niet en gokt (vaak het plaatscentrum).
      // 'fallback' = deel van de vraag niet gevonden; een gebouw (venue) is dan
      // meestal nog goed ("Flanders Expo, hal 3"), een straat/adres vaak een gok.
      if (ORS_GROF.has(pr.layer) || (pr.match_type === 'fallback' && pr.layer !== 'venue')) continue;
      const c = f?.geometry?.coordinates;
      if (Array.isArray(c) && c.length >= 2) return { lng: c[0], lat: c[1] };
    }
  } catch (e) { console.log('ors', (e as Error).message); }
  return null;
}

// Photon via ons eigen doorgeefluik op Vercel (api/geocode.js): Photon
// blokkeert de Supabase-servers, en ORS kent in Duitsland geen straten (geeft
// dan alleen het plaatscentrum). Alleen treffers op straat-, huis- of
// gebouwniveau tellen, in het gevraagde land.
const PHOTON_GROF = new Set(['city', 'district', 'county', 'state', 'country', 'locality']);
export async function photonVia(q: string, land?: string | null): Promise<Plek | null> {
  try {
    const lang = land === 'DE' ? '&lang=de' : land === 'BE' || land === 'FR' || land === 'LU' ? '&lang=fr' : '';
    const r = await fetch('https://www.yardigo.nl/api/geocode?q=' + encodeURIComponent(q.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()) + lang,
      { headers: { 'x-geo-key': Deno.env.get('GEO_PROXY_KEY') ?? '' }, signal: AbortSignal.timeout(9000) });
    if (!r.ok) { console.log('photonVia', r.status); return null; }
    const landen = land ? [land.toUpperCase()] : ['NL', 'BE', 'DE', 'LU'];
    for (const f of (await r.json())?.features || []) {
      if (!landen.includes(String(f.land || '').toUpperCase()) || PHOTON_GROF.has(f.type)) continue;
      if (typeof f.lat === 'number' && typeof f.lng === 'number') return { lat: f.lat, lng: f.lng };
    }
  } catch (e) { console.log('photonVia', (e as Error).message); }
  return null;
}
const photonIn = (land: string | null) => (q: string) => photonVia(q, land);

const orsIn = (land: string | null) => Object.assign((q: string) => ors(q, land), { ors: true });

// Omschrijvingen als "bij de grote kerk", "naast de Jumbo", "Centrum Nieuwlande"
// of "Overdekte Veemarkt, Speelhoflaan, 3800 Sint-Truiden" → extra zoekvragen:
// zonder voorzetsels, en elk deel los (het gebouw, de straat).
export function adresVarianten(adres: string | null, plaats: string | null): string[] {
  if (!adres) return [];
  const pl = norm(plaats);
  const schoon = adres
    .replace(/\(.*?\)/g, ' ')
    .replace(/^\s*(?:bij|naast|tegenover|achter|voor|op|aan|in|rond(?:om)?|nabij|vlakbij|langs)\s+(?:de|het|'t)?\s*/i, '')
    .replace(/\b(?:centrum|center|zentrum|centre)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  const delen = schoon.split(/\s*[,;/–-]\s+|\s*,\s*/).map(d => d.trim())
    .filter(d => d.length > 2 && norm(d) !== pl && !/^\d{4}(\s?[a-z]{2})?$/i.test(d))
    // "hal 3 + 5", "zaal 2", "ingang via de poort": zegt niets over de plek en
    // levert als losse vraag een straat "Hal" elders op.
    .filter(d => !/^(?:hal|zaal|ingang|via|poort|verdieping|etage|lokaal|stand|nr\.?|nummer|refter)\b/i.test(d) && /\p{L}{3,}/u.test(d));
  return [...new Set([adres.trim(), schoon, ...delen].filter(v => v && norm(v) !== pl && v.length > 2))].slice(0, 5);
}

// Een plek zoeken voor een affiche of bericht, met het land dat de AI las.
// PDOK kent alleen NL en Geopunt alleen Vlaanderen; beide geven bij een
// Duitse plaats toch iets terug ("Hamm" wordt het Belgische Hamme), dus per
// land alleen de diensten die daar iets weten. Een treffer telt pas als hij
// in de plaats ligt, anders de volgende dienst. Postcode gaat mee in de
// zoekvraag: "59063 Hamm" is Hamm in Westfalen, "57577 Hamm" die aan de Sieg.
// geschat = alleen de plaats gevonden, en die naam bestaat op meer plekken.
export async function zoekPlek(sb: any, adres: string | null, plaats: string | null,
  land?: string | null, postcode?: string | null): Promise<(Plek & { geschat: boolean }) | null> {
  const pc = postcode && !`${adres ?? ''} ${plaats ?? ''}`.replace(/\s/g, '').includes(postcode.replace(/\s/g, '')) ? postcode : null;
  const plaatsQ = [pc, plaats].filter(Boolean).join(' ');
  const diensten: Array<(q: string) => Promise<Plek | null>> =
    // Photon alleen als vangnet zonder ORS-sleutel: vanaf de edge geeft het
    // time-outs (8 s per vraag), dat maakte de bot traag en vond niets.
    land === 'NL' ? [pdok, orsIn('NL'), photonIn('NL')]
    : land === 'BE' ? [vlaanderen, photonIn('BE'), orsIn('BE')]
    : land ? [photonIn(land), orsIn(land)]
    : [pdok, vlaanderen, photonIn(null), orsIn(null)];
  if (!Deno.env.get('ORS_API_KEY')) diensten.push(q => photon(q, land));
  // Eerst het adres zoals het er staat, dan opgeschoonde delen ("bij de grote
  // kerk" → "grote kerk"; "Zaal X, Straat 1" → elk deel), pas daarna de plaats.
  const vragen = [...new Set([
    ...adresVarianten(adres, plaats).map(a => [a, plaatsQ].filter(Boolean).join(', ')),
    plaatsQ,
  ].filter(Boolean))];
  for (const q of vragen) {
    const alleenPlaats = q === plaatsQ;
    // Alleen een plaatsnaam: ORS geeft dan een willekeurige straat, dus alleen PDOK/Geopunt.
    for (const dienst of alleenPlaats ? diensten.filter(d => d === pdok || d === vlaanderen) : diensten) {
      const p = await dienst(q);
      if (!p) continue;
      if (!plaats) return { ...p, geschat: false };
      const t = await toetsPlek(sb, p, plaats);
      if (t.status === 'afwijkend') continue;
      // ORS kent ook gelijknamige straten aan de rand van grote gemeenten
      // (Bernauer Straße in Tegel i.p.v. Mitte): alleen dicht bij de kern.
      if ((dienst as any).ors && t.km != null && t.km > 8) continue;
      return { ...p, geschat: alleenPlaats && !pc && t.kandidaten > 1 && !t.eenduidig };
    }
  }
  return null;
}

// Zoek een plek die gegarandeerd bij de plaats past: eerst het exacte adres
// (alleen als dat in de plaats ligt), anders het centrum van de plaats als die
// naam maar op één plek voorkomt (bij_benadering), anders null.
export async function veiligeGeocode(sb: any, adres: string | null, plaats: string | null): Promise<(Plek & { bij_benadering: boolean }) | null> {
  if (!plaats) return null;
  if (adres && norm(adres) !== norm(plaats)) {
    for (const zoek of [pdok, vlaanderen, (q: string) => photonVia(q), (q: string) => ors(q)]) {
      const a = await zoek(`${adres}, ${plaats}`);
      if (a && (await toetsPlek(sb, a, plaats)).status === 'ok') return { ...a, bij_benadering: false };
    }
  }
  const t = await toetsPlek(sb, null, plaats);
  return t.eenduidig && t.centrum ? { ...t.centrum, bij_benadering: true } : null;
}

// Na een gewone geocode: klopt de plek, houden; anders veilig opnieuw zoeken.
// Alleen een exact adres telt; een plaatscentrum als gok gebruiken we hier
// niet (dan liever geen pin, zodat er een mens naar kijkt).
export async function borgPlek(sb: any, geo: Plek | null, adres: string | null, plaats: string | null): Promise<Plek | null> {
  if (!geo || !plaats) return geo;
  const t = await toetsPlek(sb, geo, plaats);
  if (t.status !== 'afwijkend') return geo;
  console.log('borgPlek: afwijkend', plaats, t.km, 'km');
  const v = await veiligeGeocode(sb, adres, plaats);
  return v && !v.bij_benadering ? { lat: v.lat, lng: v.lng } : null;
}
