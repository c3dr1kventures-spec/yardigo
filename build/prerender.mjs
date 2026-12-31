// ═══════════════════════════════════════════════════════════════════════
// YardiGo build-time prerender
//
// Vercel draait dit script bij elke deploy. We genereren statische HTML
// pagina's per advertentie zodat Google Search Console, Bing en social
// previewers (Facebook/WhatsApp) unieke meta + JSON-LD krijgen.
//
// Output:
//   v/{id}/index.html          detail-page met OG + JSON-LD
//   <type>/<plaats>/index.html stadspagina per soort
//   <type>/index.html          overzicht per soort (alle plaatsen + dit weekend)
//   <type>/dit-weekend/        verkopen van het komende weekend
//   <type>/provincie/<slug>/   per provincie (NL + BE)
//   sitemap.xml / sitemap-be.xml  per domein (zelfde bestanden op elk domein)
//   locale/be-nl.html          startpagina yardigo.be/ (via middleware.js)
//   locale/be-fr.html          startpagina yardigo.be/fr (via middleware.js)
//
// De pagina's zijn de nieuwe site zelf; site/*.js maakt ze daarna interactief.
// ═══════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { schrijfLaag, winkelRij, plekRij } from './lagen.mjs';
import { bouwPlekPaginas } from './plekpaginas.mjs';
import { maakOverzicht } from './overzicht.mjs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://fwehqudhwzcnkcuypuqw.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';

// Default naar www-variant zodat sitemap-URL's matchen met het canonical
// dat we in index.html zetten (https://www.yardigo.nl/). Een mismatch zou
// Google twijfel geven over welke versie van de URL geïndexeerd moet worden.
const BASE_URL = process.env.BASE_URL || 'https://www.yardigo.nl';
// Geheime sleutel voor get_listings_seo_build (alleen in Vercel-env; zie
// seo-afscherming.sql). Zonder sleutel kan niemand de volledige set ophalen.
const SEO_BUILD_KEY = process.env.SEO_BUILD_KEY || '';
// x-yardigo-build: zo telt de build niet mee als vreemde bezoeker (scrape-rem.sql).
const BUILD_HEADERS = {
  apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json',
  ...(SEO_BUILD_KEY ? { 'x-yardigo-build': SEO_BUILD_KEY.trim() } : {}),
};
const BASE_URL_BE = 'https://www.yardigo.be';
const DEFAULT_OG_IMAGE = BASE_URL + '/og-image.png';

// Canoniek domein per land. Belgische verkopen horen op yardigo.be; NL en
// (zolang yardigo.de nog niet bestaat) DE op yardigo.nl. De statische
// bestanden staan op elk domein, alleen de canonical verschilt.
function baseFor(land) { return land === 'be' ? BASE_URL_BE : BASE_URL; }
function ogLocaleFor(land) { return land === 'be' ? 'nl_BE' : 'nl_NL'; }
const PAGINA_LANDEN = new Set(['nl', 'be', 'de']);

// Provincie-slugs uit plaatsen.provincie (supabase/data/bouw_provincies.py).
const PROVINCIES = {
  'drenthe': 'Drenthe', 'friesland': 'Friesland', 'gelderland': 'Gelderland', 'groningen': 'Groningen',
  'limburg': 'Limburg', 'noord-brabant': 'Noord-Brabant', 'noord-holland': 'Noord-Holland',
  'utrecht': 'Utrecht', 'zeeland': 'Zeeland', 'zuid-holland': 'Zuid-Holland', 'overijssel': 'Overijssel',
  'flevoland': 'Flevoland',
  'west-vlaanderen': 'West-Vlaanderen', 'oost-vlaanderen': 'Oost-Vlaanderen', 'antwerpen': 'Antwerpen',
  'belgisch-limburg': 'Limburg (België)', 'vlaams-brabant': 'Vlaams-Brabant', 'waals-brabant': 'Waals-Brabant',
  'henegouwen': 'Henegouwen', 'luik': 'Luik', 'namen': 'Namen', 'belgisch-luxemburg': 'Luxemburg (België)',
  'brussel': 'Brussel',
};
const BE_PROVINCIES = new Set(['west-vlaanderen', 'oost-vlaanderen', 'antwerpen', 'belgisch-limburg', 'vlaams-brabant',
  'waals-brabant', 'henegouwen', 'luik', 'namen', 'belgisch-luxemburg', 'brussel']);

// Datum als YYYY-MM-DD in NL-tijd (Vercel bouwt in UTC).
function dagNL(d = new Date()) { return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }); }
function plusDagen(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

// DB-category → UI-type mapping (sync met index.html regel ~3833)
const CATEGORY_TO_TYPE = {
  garagesale: 'particulier',
  garageverkoop: 'particulier',
  rommelmarkt: 'evenement',
  vlooienmarkt: 'evenement',
  kofferbakverkoop: 'evenement',
  buurtverkoop: 'buurt',
  overig: 'particulier',
};

const TYPE_LABELS = {
  particulier: 'Opritverkoop',
  buurt: 'Rommelroute',
  evenement: 'Evenement',
};

function esc(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return iso; }
}

function fmtDateShort(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
  } catch { return iso; }
}

function cityFromAddress(addr, city) {
  if (city) return city;
  if (!addr) return '';
  const parts = String(addr).split(',');
  return parts.length >= 2 ? parts[parts.length - 1].trim() : addr;
}

async function fetchListings() {
  if (!SEO_BUILD_KEY) throw new Error('SEO_BUILD_KEY ontbreekt (Vercel-env of lokaal: export SEO_BUILD_KEY=...)');
  // Via RPC: adres/coördinaten van particuliere verkopen komen er server-side al
  // verborgen/verschoven uit (zie privacy-lockdown.sql).
  // De API geeft maximaal 1000 rijen per keer; daarom in porties ophalen.
  const data = [];
  for (let offset = 0; ; offset += 1000) {
    const url = `${SUPABASE_URL}/rest/v1/rpc/get_listings_seo_build?limit=1000&offset=${offset}`;
    // Mislukt ophalen = build laten falen: dan blijft de vorige deploy live
    // in plaats van een site met 0 verkopen en een lege sitemap.
    let deel = null;
    for (let poging = 1; poging <= 3 && !deel; poging++) {
      const res = await fetch(url, {
        method: 'POST',
        headers: BUILD_HEADERS,
        body: JSON.stringify({ p_sleutel: SEO_BUILD_KEY }),
      });
      if (res.ok) { deel = await res.json(); break; }
      console.warn(`  listings ophalen mislukt (poging ${poging}):`, res.status, (await res.text()).slice(0, 200));
      await new Promise(r => setTimeout(r, 3000 * poging));
    }
    if (!deel) throw new Error('listings ophalen mislukt na 3 pogingen');
    data.push(...deel);
    if (deel.length < 1000) break;
  }
  // Overdekt of buiten (13 dec 2026): los, klein lijstje; mislukt = gewoon zonder label.
  let LT = {};
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_locatie_types`, {
      method: 'POST', headers: BUILD_HEADERS, body: '{}',
    });
    if (r.ok) for (const x of await r.json()) LT[x.id] = x.locatie_type;
    else console.warn('  locatie_types ophalen mislukt:', r.status);
  } catch (e) { console.warn('  locatie_types ophalen mislukt:', e.message); }
  // Normaliseer naar SPA-shape voor de rest van het script
  return data
    .filter(l => !l.confirmation_status || l.confirmation_status === 'confirmed')
    .filter(l => !l.status || l.status === 'active' || l.status === 'published')
    .map(l => ({
      id: l.id,
      locatie: LT[l.id] || null,
      title: l.title,
      category: l.category, // behouden voor landing-page grouping
      // Rommelroutes staan in de database als rommelmarkt met subsoort
      // rommelroute. Op de site zijn het een eigen soort: ze staan alleen op
      // de rommelroute-pagina's, niet op die van rommelmarkten.
      paginaCats: (() => {
        const c = String(l.event_subtype || '').toLowerCase() === 'rommelroute' ? ['buurtverkoop']
          : l.category === 'rommelmarkt' && beursSoort(l.event_subtype) ? ['beurs', 'beurs:' + beursSoort(l.event_subtype)]
          : [l.category];
        // Kerstmarkt: ook op /kerstmarkten/ (en blijft op de rommelmarktpagina's).
        return c.length === 1 && ['rommelmarkt', 'vlooienmarkt'].includes(c[0]) && isKerstListing(l) ? [...c, 'kerst'] : c;
      })(),
      type: CATEGORY_TO_TYPE[l.category] || 'particulier',
      event_subtype: l.event_subtype,
      date: l.date_start,
      tot: l.date_end && l.date_end > l.date_start ? l.date_end : l.date_start,
      from: l.time_start ? String(l.time_start).slice(0, 5) : '',
      till: l.time_end ? String(l.time_end).slice(0, 5) : '',
      address: l.address,
      city: l.city,
      lat: l.latitude,
      lng: l.longitude,
      // Adres-vertraging: als reveal_mode "day_before" en de startdatum nog
      // niet in een 24u-venster is, beschouwen we het adres als verborgen.
      address_hidden: l.address_reveal_mode === 'day_before'
        ? (new Date(l.date_start) - Date.now() > 24 * 3600 * 1000)
        : false,
      description: l.description,
      photos: Array.isArray(l.images) ? l.images : [],
      user_id: l.user_id,
      updated: l.updated_at ? String(l.updated_at).slice(0, 10) : null,
      land: l.land || 'nl',
      plaats_ok: l.plaats_ok === true,
      organizer_name: l.organizer_name || null,
      organizer_url: l.organizer_url || null,
      provincie: l.provincie || null,
    }));
}

// Tijd met de zone van Nederland en België erbij: "+01:00" of "+02:00" in de zomer.
function metZone(dag, tijd) {
  const deel = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${dag}T12:00:00Z`)).find(x => x.type === 'timeZoneName').value;
  return `${dag}T${tijd}:00${deel.replace('GMT', '') || '+00:00'}`;
}

// Gestructureerde gegevens: alleen wat we echt weten (23 dec 2026). Geen
// verzonnen tijden, gratis toegang, artiest of organisator meer; onbekend
// laten we weg. Google vraagt minimaal naam, begindatum en locatie met adres.
function buildJsonLd(sale) {
  const van = sale.date, tot = sale.tot || van;
  const city = cityFromAddress(sale.address, sale.city);
  const prive = soortVan(sale) === 'oprit' || soortVan(sale) === 'route';
  const adresBekend = !prive && !sale.address_hidden && !!sale.address;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: sale.title,
    startDate: van && sale.from ? metZone(van, sale.from) : van,
    endDate: tot && sale.till ? metZone(tot, sale.till) : tot,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: `${baseFor(sale.land)}/v/${sale.id}`,
    location: {
      '@type': 'Place',
      name: city || undefined,
      address: { '@type': 'PostalAddress', streetAddress: adresBekend ? sale.address : undefined, addressLocality: city || undefined, addressCountry: (sale.land || 'nl').toUpperCase() },
      geo: adresBekend && sale.lat && sale.lng ? { '@type': 'GeoCoordinates', latitude: sale.lat, longitude: sale.lng } : undefined,
    },
    // Garagesale of rommelroute: geen eigen foto's in de gestructureerde gegevens (privacy).
    image: !prive && Array.isArray(sale.photos) && sale.photos.length ? sale.photos.slice(0, 4) : [`${baseFor(sale.land)}/site/img/deelbeeld.jpg`],
    description: (sale.description || `${sale.event_subtype || SOORT_LABEL[soortVan(sale)]} in ${city}, ${dagEnTijd(sale)}.`).slice(0, 500),
  };
  if (sale.organizer_name) ld.organizer = { '@type': 'Organization', name: sale.organizer_name, url: sale.organizer_url || undefined };
  return ld;
}

// ─── Verkooppagina in de 3.2-stijl (/v/{id}) ──────────────────────────
// Basis is site/verkoop.html (dezelfde pagina die bezoekers krijgen); de build
// vult de inhoud alvast in, zodat Google alles leest. site/verkoop.js maakt
// hem daarna interactief (kaartje, route, agenda, delen, maak er een dag van).
const SOORT_LABEL = { oprit: 'Garagesale', route: 'Rommelroute', markt: 'Markt', beurs: 'Beurs' };

function vervangVerplicht(html, oud, nieuw, wat) {
  if (!html.includes(oud)) throw new Error(`verkooppagina: ${wat} niet gevonden in site/verkoop.html`);
  return html.replace(oud, nieuw);
}

// Illustratie voor verkopen zonder eigen foto (zelfde keuze als sfeerNaam() in site/kaart.js).
const SFEER_SUB = [['kerst', 'markt-kerst'], ['boeken', 'markt-boeken'], ['antiek', 'markt-antiek'], ['kinderbeurs', 'markt-kinder'], ['kleding', 'markt-kleding'], ['kofferbak', 'kofferbak']];
const SFEER_BEURS = [['kinder', 'markt-kinder'], ['kleding', 'markt-kleding'], ['strip', 'markt-boeken'], ['antiek', 'markt-antiek']];
function sfeerbeeld(soort, category, sub) {
  let naam = soort;
  if (category === 'kofferbakverkoop') naam = 'kofferbak';
  else if (soort === 'beurs') naam = (SFEER_BEURS.find(([k]) => String(sub || '').toLowerCase().includes(k)) || [, 'beurs'])[1];
  else if (soort === 'markt') naam = (SFEER_SUB.find(([k]) => String(sub || '').toLowerCase().includes(k)) || [, 'markt'])[1];
  return `/site/img/sfeer/${naam}.svg`;
}

function renderVerkoopHtml(shell, sale, listings) {
  const soort = soortVan(sale);
  const prive = soort === 'oprit' || soort === 'route';
  const base = baseFor(sale.land);
  const canonical = `${base}/v/${sale.id}`;
  const city = cityFromAddress(sale.address, sale.city);
  const datum = sale.date ? new Date(sale.date + 'T12:00:00Z') : null;
  const dagKort = datum ? datum.toLocaleDateString('nl-NL', { weekday: 'short', timeZone: 'UTC' }).replace('.', '') : '';
  const wanneer = dagEnTijd(sale);
  const waar = prive || sale.address_hidden || !sale.address ? city : sale.address + (city && !sale.address.includes(city) ? ', ' + city : '');
  const fotos = (sale.photos || []).filter(Boolean);
  const beeld = fotos[0] || sfeerbeeld(soort, sale.category, sale.event_subtype);
  const titel = `${sale.title}, ${fmtDateShort(sale.date)} in ${city}`;
  const metaDesc = (sale.description || `${SOORT_LABEL[soort]} in ${city} op ${wanneer}. Bekijk wat er te koop is, de route en wat er die dag nog meer in de buurt is.`).slice(0, 200);
  // Linkvoorvertoning (14 dec 2026): bij openbare markten en beurzen de affiche;
  // bij garagesales en rommelroutes NOOIT een eigen foto (daar kan een huis of
  // adres op staan), maar het vaste YardiGo-plaatje.
  const ogVast = `${base}/site/img/deelbeeld.jpg`;
  const ogImage = prive ? ogVast : (fotos[0] || ogVast);

  // Maak er een dag van: dezelfde dag, binnen 15 km, garagesales eerst.
  const volgorde = { oprit: 0, route: 1, markt: 2, beurs: 3 };
  const dag = listings.filter(l => l.id !== sale.id && l.date === sale.date && l.lat && sale.lat && distKm(sale, l) <= 15 && l.title !== sale.title)
    .sort((a, b) => (volgorde[soortVan(a)] - volgorde[soortVan(b)]) || distKm(sale, a) - distKm(sale, b)).slice(0, 8);

  const meta = `<title>${esc(titel)} | YardiGo</title>
<meta name="description" content="${esc(metaDesc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="event">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(metaDesc)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:site_name" content="YardiGo">
<meta property="og:locale" content="${ogLocaleFor(sale.land)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(buildJsonLd(sale)).replace(/</g, '\\u003c')}</script>
<script>try{var h=(location.hostname||'').toLowerCase();if(h==='yardigo.app'||h==='www.yardigo.app'){var rb=document.createElement('meta');rb.name='robots';rb.content='noindex,follow';document.head.appendChild(rb);}}catch(e){}</script>`;

  let h = shell;
  h = h.replace(/<!--[^>]*Testversie[^>]*-->\n?/, '');
  h = vervangVerplicht(h, '<meta name="robots" content="noindex,nofollow">', '', 'noindex');
  h = h.replace(/<title>[^<]*<\/title>\n<meta name="description" content="[^"]*">/, meta);
  h = vervangVerplicht(h, '<body>', `<body data-id="${esc(sale.id)}">`, 'body');
  h = vervangVerplicht(h, 'id="laden" role="status" data-i18n="det.loading">Verkoop laden…</p>', 'id="laden" role="status" hidden></p>', 'laden');
  h = vervangVerplicht(h, '<div class="yg-det__grid" id="inhoud" hidden>', '<div class="yg-det__grid" id="inhoud">', 'inhoud');
  h = vervangVerplicht(h, 'id="galerij" aria-label=""', `id="galerij" aria-label="${esc(sale.title)}"`, 'galerij');
  h = vervangVerplicht(h, '<img id="groot" src="" alt=""', `<img id="groot" src="${esc(beeld)}" alt="${fotos.length ? esc('Foto 1 van ' + fotos.length + ', ' + sale.title) : ''}"`, 'foto');
  if (!fotos.length) h = vervangVerplicht(h, 'id="sfeer" data-info="verkoop" hidden', `id="sfeer" data-info="verkoop" data-id="${esc(sale.id)}" data-soort="${soort}"`, 'sfeer');
  if (fotos.length < 2) {
    h = h.replace('id="vorige"', 'id="vorige" hidden').replace('id="volgende"', 'id="volgende" hidden').replace('<span class="yg-item__n yg-num" id="teller"></span>', '<span class="yg-item__n yg-num" id="teller" hidden></span>');
  }
  if (sale.description) {
    h = vervangVerplicht(h, '<section class="yg-det__block" id="over" hidden', '<section class="yg-det__block" id="over"', 'over');
    h = vervangVerplicht(h, '<p class="yg-det__txt" id="tekst"></p>', `<p class="yg-det__txt" id="tekst">${esc(sale.description)}</p>`, 'tekst');
  }
  h = vervangVerplicht(h, '<span class="yg-badge" id="soort"></span>', `<span class="yg-badge yg-badge--${soort}" id="soort">${SOORT_LABEL[soort]}</span>`, 'soort');
  if (sale.locatie) h = vervangVerplicht(h, '<span class="yg-badge yg-badge--lt" id="locatie" hidden></span>', `<span class="yg-badge yg-badge--lt" id="locatie">${LT_LABEL[sale.locatie]}</span>`, 'locatie');
  h = vervangVerplicht(h, '<h1 class="yg-det__h1" id="titel"></h1>', `<h1 class="yg-det__h1" id="titel">${esc(sale.title)}</h1>`, 'titel');
  h = vervangVerplicht(h, '<span id="datum-dag"></span><strong id="datum-nr"></strong>', `<span id="datum-dag">${esc(dagKort)}</span><strong id="datum-nr">${datum ? datum.getUTCDate() : ''}</strong>`, 'datum');
  h = vervangVerplicht(h, '<p id="wanneer"></p>', `<p id="wanneer">${esc(wanneer)}</p>`, 'wanneer');
  h = vervangVerplicht(h, '<p id="waar"></p>', `<p id="waar">${esc(waar)}</p>`, 'waar');
  if (prive) {
    h = vervangVerplicht(h, '<p class="yg-meta" id="adres-info"></p>', '<p class="yg-meta" id="adres-info">Het huisnummer zie je met een gratis account in de app.</p>', 'adres-info');
    h = vervangVerplicht(h, '<a class="yg-btn yg-btn--primary" id="route"', '<a class="yg-btn yg-btn--primary" id="route" hidden', 'route');
    h = vervangVerplicht(h, '<p class="yg-meta" id="benadering" hidden', '<p class="yg-meta" id="benadering"', 'benadering');
  } else if (sale.lat && sale.lng) {
    h = vervangVerplicht(h, 'id="route" href="#"', `id="route" href="https://www.google.com/maps/dir/?api=1&amp;destination=${sale.lat.toFixed(5)},${sale.lng.toFixed(5)}"`, 'route-link');
  }
  if (sale.paginaCats.includes('kerst')) {
    const slug = slugify(sale.city);
    const doel = sale.plaats_ok && slug && slug.length >= 3 && !SKIP_CITIES.has(slug) && PAGINA_LANDEN.has(sale.land) ? `/kerstmarkten/${slug}` : '/kerstmarkten/';
    const tekst = doel === '/kerstmarkten/' ? 'Alle kerstmarkten' : `Meer kerstmarkten in ${sale.city}`;
    h = vervangVerplicht(h, '<span data-i18n="det.back">Terug naar de kaart</span></a></p>', `<span data-i18n="det.back">Terug naar de kaart</span></a> · <a href="${doel}">${esc(tekst)}</a></p>`, 'kerst-link');
  }
  h = vervangVerplicht(h, 'id="app" href="/app"', `id="app" href="/app?v=${esc(sale.id)}"`, 'app-link');
  h = vervangVerplicht(h, 'id="eigenaar-link" href="/app"', `id="eigenaar-link" href="/app?v=${esc(sale.id)}"`, 'eigenaar-link');
  if (dag.length) {
    h = vervangVerplicht(h, '<section class="yg-section" id="dag" hidden', '<section class="yg-section" id="dag"', 'dag');
    h = vervangVerplicht(h, '<ul class="yg-grid" id="dag-lijst"></ul>', '<ul class="yg-grid" id="dag-lijst">' + dag.map(l => {
      const s2 = soortVan(l), f = (l.photos || [])[0];
      return `<li><a class="yg-item" href="/v/${esc(l.id)}"><span class="yg-item__img"><img src="${esc(f || sfeerbeeld(s2, l.category, l.event_subtype))}" alt="" width="320" height="240" loading="lazy"><span class="yg-badge yg-badge--${s2}">${SOORT_LABEL[s2]}</span></span>` +
        `<span class="yg-item__txt"><span class="yg-item__day yg-item__day--${s2}">${esc(dagEnTijd(l))}</span><strong>${esc(l.title)}</strong><span class="yg-meta">${esc(cityFromAddress(l.address, l.city))}, ${Math.round(distKm(sale, l))} km</span></span></a>${f ? '' : `<span class="yg-infohoek"><button type="button" class="yg-info" data-info="verkoop" data-id="${esc(l.id)}" data-soort="${s2}" data-i18n-aria="sf.knop" aria-expanded="false" aria-label="Sfeerbeeld: uitleg"></button></span>`}</li>`;
    }).join('') + '</ul>', 'dag-lijst');
  }
  return h;
}

// ─── Landing pages (per plaats + type) ──────────────────────────────────

// DB-category → landing-paths (1 category kan meerdere landing-types hebben)
// labelPlural en labelSingular zijn handgekozen want NL-pluralisatie is grillig
// (rommelroutes ipv "rommelrouteen", garageverkopen ipv "garageverkoops").
const CATEGORY_TO_LANDINGS = {
  garagesale: [
    { path: 'opritverkoop', label: 'Opritverkoop', labelPlural: 'opritverkopen', labelSingular: 'opritverkoop' },
    { path: 'garageverkoop', label: 'Garageverkoop', labelPlural: 'garageverkopen', labelSingular: 'garageverkoop' },
  ],
  buurtverkoop: [{ path: 'rommelroute', label: 'Rommelroute', labelPlural: 'rommelroutes', labelSingular: 'rommelroute' }],
  vlooienmarkt: [{ path: 'vlooienmarkt', label: 'Vlooienmarkt', labelPlural: 'vlooienmarkten', labelSingular: 'vlooienmarkt' }],
  rommelmarkt: [{ path: 'rommelmarkt', label: 'Rommelmarkt', labelPlural: 'rommelmarkten', labelSingular: 'rommelmarkt' }],
  beurs: [{ path: 'beurzen', label: 'Beurzen', labelPlural: 'beurzen', labelSingular: 'beurs', beurs: true }],
  kerst: [{ path: 'kerstmarkten', label: 'Kerstmarkten', labelPlural: 'kerstmarkten', labelSingular: 'kerstmarkt', kerst: true }],
};

// ─── Kerstmarkten (9 dec 2026) ─────────────────────────────────────────
// Zelfde herkenning als de kaart (site/kaart.js isKerst). Eigen teksten met
// het jaar erin: mensen zoeken op "kerstmarkt <plaats> 2026".
const KERST = /kerst|weihnacht|no[eë]l\b|christmas|xmas|winter ?fair|winter ?markt/i;
function isKerstListing(l) { return KERST.test(l.event_subtype || '') || KERST.test(l.title || ''); }
function kerstJaar() { const d = dagNL(); return Number(d.slice(0, 4)) - (d.slice(5, 7) === '01' ? 1 : 0); }
function datumKort(iso) { return fmtDate(iso).replace(/ \d{4}$/, ''); }
// Vrijdag t/m zondag als één weekend; doordeweeks per dag.
function weekendSleutel(iso) {
  const dow = new Date(iso + 'T12:00:00Z').getUTCDay();
  if (dow === 5) return plusDagen(iso, 1);
  if (dow === 0) return plusDagen(iso, -1);
  return iso;
}
function weekendNaam(za) {
  const dow = new Date(za + 'T12:00:00Z').getUTCDay();
  if (dow !== 6) return new Date(za + 'T12:00:00Z').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const zo = plusDagen(za, 1);
  return za.slice(0, 7) === zo.slice(0, 7) ? `weekend ${Number(za.slice(8))} en ${datumKort(zo)}` : `weekend ${datumKort(za)} en ${datumKort(zo)}`;
}
function kaartKnop(href, tekst) {
  return `<p style="margin:14px 0"><a class="yg-btn yg-btn--primary" href="${esc(href)}">${esc(tekst)}</a></p>`;
}
function faqHtml(vragen) {
  return '<section><h2>Veelgestelde vragen over kerstmarkten</h2>' +
    vragen.map(([v, a]) => `<h3 style="margin:16px 0 4px;font-size:17px">${esc(v)}</h3><p>${a}</p>`).join('') + '</section>';
}
function faqJsonLd(vragen) {
  return { '@type': 'FAQPage', mainEntity: vragen.map(([v, a]) => ({ '@type': 'Question', name: v,
    acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) };
}

function renderKerstIndexHtml(template, t, listings, groups) {
  const today = dagNL(), jaar = kerstJaar();
  const [za, zo] = weekendRange(today);
  const komend = listings.filter(l => hoortBij(t, l) && l.tot >= today && PAGINA_LANDEN.has(l.land))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.from || '').localeCompare(b.from || ''));
  const weekend = komend.filter(l => l.tot >= za && l.date <= zo);
  const plaatsen = [...groups.values()].filter(g => g.path === t.path && g.indexeren)
    .sort((a, b) => b.upcoming.length - a.upcoming.length || a.city.localeCompare(b.city));
  const canonical = `${BASE_URL}/${t.path}/`;
  // Per weekend (vr-zo samen), doordeweeks per dag.
  const perWeekend = new Map();
  for (const l of komend) { const k = weekendSleutel(l.date); if (!perWeekend.has(k)) perWeekend.set(k, []); perWeekend.get(k).push(l); }
  const drukste = [...perWeekend.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  let blokken = kaartKnop('/kaart?soort=kerst', 'Alle kerstmarkten op de kaart');
  for (const [k, lijst] of perWeekend) {
    if (k >= za && k <= zo) continue; // staat al bovenaan
    blokken += `<section><h2>Kerstmarkten ${esc(weekendNaam(k))} <span style="color:#9A8E82;font-weight:500">(${lijst.length})</span></h2>${saleCardsHtml(lijst.slice(0, 24), '')}` +
      (lijst.length > 24 ? `<p><a href="/kaart?soort=kerst" style="color:#E07B39;font-weight:700">Nog ${lijst.length - 24} op de kaart →</a></p>` : '') + '</section>';
  }
  const provs = provincieTelling(t, listings, today);
  if (provs.length) blokken += `<section><h2>Kerstmarkten per provincie</h2><div class="nearby-grid">`
    + provs.map(([slug, n]) => `<a class="nearby-link" href="/${t.path}/provincie/${slug}">${esc(PROVINCIES[slug])} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${n})</span></a>`).join('') + '</div></section>';
  if (plaatsen.length) blokken += `<section><h2>Kerstmarkten per plaats</h2><div class="nearby-grid">`
    + plaatsen.map(g => `<a class="nearby-link" href="/${t.path}/${g.citySlug}">${esc(g.city)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${g.upcoming.length})</span></a>`).join('') + '</div></section>';
  const periode = za === zo ? datumKort(za) : `${Number(za.slice(8))} en ${datumKort(zo)}`;
  const overdekt = komend.filter(l => l.locatie === 'binnen' || l.locatie === 'beide');
  const vraagOverdekt = overdekt.length ? [[`Welke kerstmarkten zijn overdekt?`, `Op YardiGo staan ${overdekt.length} komende kerstmarkten die (deels) binnen zijn, handig bij regen of kou. Bijvoorbeeld ` +
    overdekt.slice(0, 6).map(l => `<a href="/v/${l.id}">${esc(l.title)}</a> (${esc(l.city || '')}, ${esc(datumKort(l.date))})`).join(', ') +
    '. Klik bovenaan deze pagina op Alleen overdekt om alleen die te zien. Staat er niets bij een kerstmarkt, dan weten we het niet zeker.']] : [];
  const vragen = komend.length ? [
    [`Wanneer zijn de kerstmarkten in ${jaar}?`, `Op YardiGo staan ${komend.length} komende kerstmarkten, van ${esc(datumKort(komend[0].date))} tot en met ${esc(datumKort(komend[komend.length - 1].date))}.` +
      (drukste ? ` De meeste zijn er ${new Date(drukste[0] + 'T12:00:00Z').getUTCDay() === 6 ? 'in het ' : 'op '}${esc(weekendNaam(drukste[0]))}: ${drukste[1].length} kerstmarkten.` : '')],
    ['Welke kerstmarkten zijn er dit weekend?', `Dit weekend (${esc(periode)}) staan er ${weekend.length} kerstmarkten op YardiGo. Je vindt ze bovenaan deze pagina en op <a href="/${t.path}/dit-weekend">kerstmarkten dit weekend</a>.`],
    ...vraagOverdekt,
    ['Hoe vind ik een kerstmarkt bij mij in de buurt?', 'Open <a href="/kaart?soort=kerst">de kaart</a>, zoek je plaats en zet de knop Kerstmarkten aan. Je ziet dan alleen de kerstmarkten, met datum, tijd en route. Of kies hieronder je provincie of plaats.'],
    ['Kan ik ook rommelmarkten en garagesales in de buurt zien?', 'Ja. Op de kaart staan ook rommelmarkten, rommelroutes, garagesales en kringloopwinkels. Zo maak je van een kerstmarkt een dagje uit.'],
    ['Ik organiseer een kerstmarkt. Hoe zet ik hem erop?', 'Gratis, via <a href="/aanmelden">aanmelden</a>. Je kunt er een affiche, tijden en info voor bezoekers en standhouders bij zetten.'],
  ] : [];
  return fillLanding(template, {
    titleTag: `Kerstmarkten ${jaar}: alle kerstmarkten in Nederland en België per weekend en plaats`,
    indexeren: true,
    breadcrumbHtml: '<a href="/">Home</a> › Kerstmarkten',
    statsHtml: statsHtml([
      `<strong>${komend.length}</strong> komende kerstmarkten`,
      `<strong>${weekend.length}</strong> dit weekend`,
      `<strong>${plaatsen.length}</strong> plaatsen`,
    ]),
    listTitle: `Kerstmarkten dit weekend (${periode})`,
    listHtml: overdektFilterHtml(overdekt.length) + (weekend.length ? saleCardsHtml(weekend.slice(0, 40), '') + (weekend.length > 40 ? `<p><a href="/${t.path}/dit-weekend" style="color:#E07B39;font-weight:700">Alle ${weekend.length} kerstmarkten dit weekend →</a></p>` : '')
      : `<div class="empty-box">${komend.length ? 'Dit weekend staan er geen kerstmarkten op YardiGo. Hieronder zie je de volgende.' : `Het kerstmarktseizoen ${jaar} is voorbij. Vanaf november staan hier weer de kerstmarkten van dit jaar.`}</div>`),
    extraHtml: blokken + (vragen.length ? faqHtml(vragen) : ''),
    nearbyHtml: '', labelSingular: 'kerstmarkt',
    h1: `Kerstmarkten ${jaar}`,
    intro: komend.length
      ? `Alle ${komend.length} kerstmarkten van ${jaar} in Nederland en België op een rij: per weekend, per provincie en per plaats, met datum, openingstijden en route. Van de kerstmarkt in je eigen dorp tot een grote kerstfair: zo zie je snel waar je dit weekend naartoe kunt.`
      : `Hier vind je elk jaar de kerstmarkten in Nederland en België, per weekend en per plaats.`,
    metaDesc: `Kerstmarkten ${jaar}: ${komend.length} kerstmarkten in Nederland en België, ${weekend.length} dit weekend. Per provincie en plaats, met datum, tijden en route op de kaart.`,
    canonical,
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
        { '@type': 'ListItem', position: 2, name: 'Kerstmarkten', item: canonical } ] },
      { '@type': 'ItemList', name: `Kerstmarkten ${jaar}`, itemListElement: komend.slice(0, 30).map((l, i) => ({
        '@type': 'ListItem', position: i + 1, url: `${baseFor(l.land)}/v/${l.id}`, name: l.title })) },
      ...(vragen.length ? [faqJsonLd(vragen)] : []),
    ] },
  });
}
// Beurzen: in de database een markt met een beurs-subtype (zie
// supabase/functions/_shared/subtypes.ts). Ze staan op /beurzen/ en op de
// pagina van hun eigen soort, niet bij de rommelmarkten.
const BEURS_PAGINAS = {
  verzamelbeurs:   ['verzamelbeurs', 'Verzamelbeurs', 'verzamelbeurzen'],
  kaartenbeurs:    ['pokemonbeurs', 'Pokémon- en kaartenbeurs', 'Pokémon- en kaartenbeurzen'],
  platenbeurs:     ['platenbeurs', 'Platen- en cd-beurs', 'platen- en cd-beurzen'],
  speelgoedbeurs:  ['speelgoedbeurs', 'Speelgoedbeurs', 'speelgoedbeurzen'],
  modeltreinbeurs: ['modeltreinbeurs', 'Modeltreinbeurs', 'modeltreinbeurzen'],
  postzegelbeurs:  ['postzegelbeurs', 'Postzegel- en muntenbeurs', 'postzegel- en muntenbeurzen'],
  stripbeurs:      ['stripbeurs', 'Strip- en boekenbeurs', 'strip- en boekenbeurzen'],
  hobbybeurs:      ['hobbybeurs', 'Hobbybeurs', 'hobbybeurzen'],
  antiekbeurs:     ['antiekbeurs', 'Antiekbeurs', 'antiekbeurzen'],
  mineralenbeurs:  ['mineralenbeurs', 'Mineralenbeurs', 'mineralenbeurzen'],
  kinderbeurs:     ['kinderbeurs', 'Kinderbeurs', 'kinderbeurzen'],
  kledingbeurs:    ['kledingbeurs', 'Kledingbeurs', 'kledingbeurzen'],
  gamebeurs:       ['retro-gamebeurs', 'Retro-gamebeurs', 'retro-gamebeurzen'],
};
for (const [k, [path, label, mv]] of Object.entries(BEURS_PAGINAS)) {
  CATEGORY_TO_LANDINGS['beurs:' + k] = [{ path, label, labelPlural: mv, labelSingular: label.toLowerCase(), beurs: true }];
}
// Canonieke beurssoort van een event_subtype, of null als het geen beurs is.
function beursSoort(sub) {
  const v = String(sub || '').toLowerCase().trim();
  if (v === 'kledingmarkt') return 'kledingbeurs';
  if (BEURS_PAGINAS[v] || v === 'beurs') return v;
  return null;
}

// Slugify: zet "'s-Hertogenbosch" om naar "s-hertogenbosch", "Sint-Maartensdijk" → "sint-maartensdijk"
function slugify(s) {
  if (!s) return '';
  return String(s).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // strip accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function distKm(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x = Math.sin(dLat/2)**2 + Math.cos(toRad(a.lat))*Math.cos(toRad(b.lat))*Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}

// Generieke "city" values die geen echte stad zijn. Vangnet naast plaats_ok
// (die toetst of de plaatsnaam in de eigen plaatsenlijst staat).
const SKIP_CITIES = new Set(['onbekend','belgie','belgië','vlaanderen','wallonie','wallonië','nederland','frankrijk','duitsland','france','germany','allemagne','deutschland','holland','tbd','test']);

// Groepeer listings per (landing-path, plaats). Alleen plaatsen die echt
// bestaan en in NL/BE/DE liggen. Een groep zonder komende verkopen blijft
// bestaan en geïndexeerd (met de verkopen van het afgelopen jaar), zodat de
// pagina niet steeds uit Google verdwijnt en terugkomt als verkopen aflopen.
function buildLandingGroupsByCategory(listingsWithCat) {
  const today = dagNL();
  const jaarGeleden = plusDagen(today, -365);
  const groups = new Map();
  for (const l of listingsWithCat) {
    if (!l.city || !l.plaats_ok || !PAGINA_LANDEN.has(l.land)) continue;
    const dest = l.paginaCats.flatMap(c => CATEGORY_TO_LANDINGS[c] || []);
    if (!dest.length) continue;
    const citySlug = slugify(l.city);
    if (!citySlug || SKIP_CITIES.has(citySlug) || citySlug.length < 3) continue;
    for (const d of dest) {
      const key = `${d.path}|${citySlug}`;
      if (!groups.has(key)) {
        groups.set(key, {
          path: d.path,
          label: d.label,
          labelPlural: d.labelPlural,
          labelSingular: d.labelSingular,
          city: l.city,
          citySlug,
          sales: [],
        });
      }
      groups.get(key).sales.push(l);
    }
  }
  for (const [key, g] of groups) {
    g.upcoming = g.sales.filter(s => s.tot >= today).sort((a, b) => a.date.localeCompare(b.date));
    g.recent = g.sales.filter(s => s.tot < today && s.date >= jaarGeleden).sort((a, b) => b.date.localeCompare(a.date));
    // Niets komend en niets in het afgelopen jaar: geen pagina.
    if (!g.upcoming.length && !g.recent.length) { groups.delete(key); continue; }
    g.indexeren = true;
    // Land van de groep = meest voorkomende land van de verkopen.
    const tel = {};
    for (const s of g.sales) tel[s.land] = (tel[s.land] || 0) + 1;
    g.land = Object.keys(tel).sort((a, b) => tel[b] - tel[a])[0];
    g.base = baseFor(g.land);
    const ptel = {};
    for (const s of g.sales) if (s.provincie) ptel[s.provincie] = (ptel[s.provincie] || 0) + 1;
    g.provincie = Object.keys(ptel).sort((a, b) => ptel[b] - ptel[a])[0] || null;
    g.lastmod = g.sales.map(s => s.updated || '').sort().pop() || today;
    const validCoords = g.sales.filter(s => s.lat && s.lng);
    if (validCoords.length) {
      g.center = {
        lat: validCoords.reduce((sum, s) => sum + s.lat, 0) / validCoords.length,
        lng: validCoords.reduce((sum, s) => sum + s.lng, 0) / validCoords.length,
      };
    }
  }
  return groups;
}

// Soort voor de kleur van het kaartje (zelfde indeling als de kaart: site/kaart.js).
function soortVan(s) {
  const sub = String(s.event_subtype || '').toLowerCase();
  if (sub === 'rommelroute' || s.type === 'buurt') return 'route';
  if (s.type === 'particulier') return 'oprit';
  return beursSoort(sub) ? 'beurs' : 'markt';
}
// "zaterdag 31 oktober, 10:00 tot 15:00"
function dagEnTijd(s) {
  if (!s.date) return '';
  const lang = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const uur = t => t ? String(Number(t.slice(0, 2))) + t.slice(2, 5) : '';
  const dag = s.tot && s.tot > s.date ? `${lang(s.date)} t/m ${lang(s.tot)}` : lang(s.date);
  return dag + (s.from ? ', ' + uur(s.from) + (s.till ? ' tot ' + uur(s.till) : '') : '');
}

const LT_LABEL = { binnen: 'Overdekt', buiten: 'Buiten', beide: 'Binnen en buiten' };
// Knop "Alleen overdekt" op /kerstmarkten: verbergt de rest, en lege weekendblokken.
function overdektFilterHtml(n) {
  if (!n) return '';
  return `<p class="lt-filter"><button type="button" aria-pressed="false" id="alleen-overdekt">Alleen overdekt <span>(${n})</span></button></p>` +
    '<script>(function(){var b=document.getElementById("alleen-overdekt");if(!b)return;b.addEventListener("click",function(){var aan=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",String(aan));' +
    'document.querySelectorAll(".sale-card").forEach(function(c){var lt=c.getAttribute("data-lt");c.hidden=aan&&lt!=="binnen"&&lt!=="beide";});' +
    'document.querySelectorAll(".sales-list").forEach(function(l){var s=l.closest("section");if(s&&!s.contains(b))s.hidden=aan&&!l.querySelector(".sale-card:not([hidden])");});});})();</script>';
}

function saleCardsHtml(sales, fallbackCity, { verleden = false } = {}) {
  let html = '<div class="sales-list">';
  for (const s of sales) {
    const loc = s.address_hidden ? (s.city || fallbackCity) : (s.address || s.city || fallbackCity);
    html += `<a class="sale-card" href="/v/${s.id}" data-date="${esc(s.tot)}" data-soort="${soortVan(s)}"${s.locatie ? ` data-lt="${s.locatie}"` : ''}${verleden ? ' data-past' : ''}>
        <span class="sc-date">${esc(dagEnTijd(s))}</span>
        <span class="sc-title">${esc(s.title)}</span>
        <span class="sc-loc">${esc(loc)}${s.locatie ? ` <span class="sc-lt sc-lt--${s.locatie}">${LT_LABEL[s.locatie]}</span>` : ''}</span>
      </a>`;
  }
  return html + '</div>';
}

// Cijfers bovenaan, zonder emoji (3.2-stijl).
function statsHtml(items) {
  return items.map(t => `<div class="stat">${String(t).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')}</div>`).join('');
}

const CTA_BLOK = `<aside class="yg-band yg-org lp-cta" aria-labelledby="cta-kop">
    <div class="yg-org__in" style="padding-inline:24px">
      <div class="yg-org__txt">
        <h2 class="yg-h2" id="cta-kop">Zelf een {{TYPE_LABEL_LOWER_SINGULAR}} organiseren?</h2>
        <p class="yg-lead">Zet hem gratis op YardiGo, met foto's van wat er te koop is. Dan staat hij op de kaart voor iedereen in de buurt.</p>
        <div class="yg-org__btns"><a class="yg-btn yg-btn--light" href="/aanmelden">Op de kaart zetten</a><a class="yg-btn yg-btn--onband" href="/kaart">Bekijk de kaart</a></div>
      </div>
      <img class="yg-org__cedrik" src="/site/img/cedrik-zwaai.png" alt="" width="270" height="339" loading="lazy" style="width:170px">
    </div>
  </aside>`;

function fillLanding(template, v) {
  return template
    .replace(/{{TITLE_TAG}}/g, esc(v.titleTag))
    .replace(/{{ROBOTS_META}}/g, v.indexeren ? '' : '<meta name="robots" content="noindex,follow">')
    .replace(/{{OG_LOCALE}}/g, v.ogLocale || 'nl_NL')
    .replace(/{{BREADCRUMB_HTML}}/g, v.breadcrumbHtml)
    .replace(/{{STATS_HTML}}/g, v.statsHtml)
    .replace(/{{LIST_TITLE}}/g, esc(v.listTitle))
    .replace(/{{EXTRA_BLOCK}}/g, v.extraHtml || '')
    .replace(/{{CTA_BLOCK}}/g, v.cta === false ? '' : CTA_BLOK)
    .replace(/{{TYPE_LABEL_LOWER_SINGULAR}}/g, esc(v.labelSingular))
    .replace(/{{H1}}/g, esc(v.h1))
    .replace(/{{INTRO}}/g, esc(v.intro))
    .replace(/{{META_DESC}}/g, esc(v.metaDesc.slice(0, 200)))
    .replace(/{{CANONICAL}}/g, esc(v.canonical))
    .replace(/{{OG_IMAGE}}/g, esc(DEFAULT_OG_IMAGE))
    .replace(/{{UPCOMING_LIST}}/g, v.listHtml)
    .replace(/{{NEARBY_BLOCK}}/g, v.nearbyHtml || '')
    .replace(/{{JSON_LD}}/g, JSON.stringify(v.jsonLd));
}

function renderLandingHtml(template, group, allGroups) {
  const cityHuman = group.city;
  const labelPlural = group.labelPlural || (group.label.toLowerCase() + 'en');
  const labelSingular = group.labelSingular || group.label.toLowerCase();
  const base = group.base;
  const canonical = `${base}/${group.path}/${group.citySlug}`;
  const heeftKomend = group.upcoming.length > 0;
  const kerst = group.path === 'kerstmarkten', jaar = kerstJaar();

  const listHtml = heeftKomend
    ? saleCardsHtml(group.upcoming.slice(0, 20), cityHuman)
    : '<div class="empty-box">Er staan nu geen ' + esc(labelPlural) + ' in ' + esc(cityHuman) + ' gepland. Zet in de app een melding aan, dan hoor je het als er een bijkomt.</div>';
  const extraHtml = (kerst && group.center ? kaartKnop(`/kaart?soort=kerst&lat=${group.center.lat.toFixed(4)}&lng=${group.center.lng.toFixed(4)}&p=${encodeURIComponent(cityHuman)}`, `Kerstmarkten rond ${cityHuman} op de kaart`) : '')
    + (group.recent.length
    ? `<section><h2>Recent geweest in ${esc(cityHuman)}</h2>${saleCardsHtml(group.recent.slice(0, 10), cityHuman, { verleden: true })}</section>`
    : '');

  // Nabije plaatsen met hetzelfde type.
  let nearbyHtml = '';
  if (group.center) {
    const nearby = [];
    for (const [, other] of allGroups) {
      if (other.path !== group.path || other.citySlug === group.citySlug || !other.center || !other.indexeren) continue;
      const d = distKm(group.center, other.center);
      if (d < 50) nearby.push({ city: other.city, slug: other.citySlug, d });
    }
    nearby.sort((a, b) => a.d - b.d);
    if (nearby.length) {
      nearbyHtml = '<section><h2>Andere plaatsen met ' + esc(labelPlural) + ' in de buurt</h2><div class="nearby-grid">';
      for (const n of nearby.slice(0, 12)) {
        nearbyHtml += `<a class="nearby-link" href="/${group.path}/${n.slug}">${esc(n.city)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${n.d.toFixed(0)} km)</span></a>`;
      }
      nearbyHtml += '</div></section>';
    }
  }

  return fillLanding(template, {
    titleTag: kerst ? `Kerstmarkt ${cityHuman} ${jaar}: alle kerstmarkten met data en tijden` : `${group.label} ${cityHuman}: komende verkopen`,
    indexeren: group.indexeren,
    ogLocale: ogLocaleFor(group.land),
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/${group.path}/">${esc(group.label)}</a> › `
      + (group.provincie && PROVINCIES[group.provincie] ? `<a href="/${group.path}/provincie/${group.provincie}">${esc(PROVINCIES[group.provincie])}</a> › ` : '')
      + esc(cityHuman),
    statsHtml: statsHtml([
      kerst ? `<strong>${group.upcoming.length}</strong> komende ${group.upcoming.length === 1 ? 'kerstmarkt' : 'kerstmarkten'}` : `<strong>${group.upcoming.length}</strong> komende ${group.upcoming.length === 1 ? 'verkoop' : 'verkopen'}`,
      `📍 <strong>${esc(cityHuman)}</strong> en omgeving`,
      '🆓 Gratis te bekijken',
    ]),
    listTitle: `Komende ${labelPlural} in ${cityHuman}`,
    listHtml, extraHtml, nearbyHtml, labelSingular,
    h1: kerst ? `Kerstmarkten in ${cityHuman} ${jaar}` : `${group.label} ${cityHuman}: komende verkopen op de kaart`,
    intro: kerst ? (heeftKomend
      ? `Welke kerstmarkten zijn er in ${cityHuman} en omgeving? Hier staan ${group.upcoming.length === 1 ? 'de kerstmarkt' : `alle ${group.upcoming.length} kerstmarkten`} van ${jaar} die op YardiGo staan, met datum, openingstijden en plaats. De eerstvolgende is op ${datumKort(group.upcoming[0].date)}. Klik door voor de affiche, foto's en route, of bekijk de kerstmarkten in de buurt.`
      : `Er staan nu geen kerstmarkten in ${cityHuman} gepland. Hieronder zie je welke er geweest zijn en waar je in de buurt wel terechtkunt.`)
      : `Op zoek naar een ${labelSingular} in ${cityHuman}? Hieronder zie je alle aankomende ${labelPlural} die op YardiGo geplaatst zijn, met datum, tijd en locatie. Klik door voor foto's, route en contact met de organisator.`,
    metaDesc: kerst ? `Kerstmarkt ${cityHuman} ${jaar}: ${group.upcoming.length} ${group.upcoming.length === 1 ? 'kerstmarkt' : 'kerstmarkten'} met datum, openingstijden en route. Plus de kerstmarkten in de buurt op de kaart.` : `Aankomende ${labelPlural} in ${cityHuman} op één plek: datum, tijd, foto's en route. Bekijk welke verkopen er deze week zijn en plaats gratis je eigen.`,
    canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' },
            { '@type': 'ListItem', position: 2, name: group.label, item: `${BASE_URL}/${group.path}/` },
            { '@type': 'ListItem', position: 3, name: cityHuman, item: canonical },
          ],
        },
        {
          '@type': 'ItemList',
          name: `${group.label} ${cityHuman}`,
          itemListElement: group.upcoming.slice(0, 10).map((s, i) => ({
            '@type': 'ListItem', position: i + 1, url: `${baseFor(s.land)}/v/${s.id}`, name: s.title,
          })),
        },
      ],
    },
  });
}

// ─── Overzicht per soort + "dit weekend" ───────────────────────────────
// Eén set per landing-path (rommelmarkt, opritverkoop, ...). Deze pagina's
// tonen NL en BE samen en staan canoniek op yardigo.nl.
function hoortBij(t, l) { return l.paginaCats.some(c => t.categories.includes(c)); }

function landingTypes() {
  const m = new Map();
  for (const lst of Object.entries(CATEGORY_TO_LANDINGS)) {
    for (const d of lst[1]) {
      if (!m.has(d.path)) m.set(d.path, { ...d, categories: [] });
      m.get(d.path).categories.push(lst[0]);
    }
  }
  return [...m.values()];
}

// Komend weekend: za+zo. Op zaterdag/zondag het lopende weekend.
function weekendRange(today) {
  const dow = new Date(today + 'T12:00:00Z').getUTCDay(); // 0 = zo, 6 = za
  if (dow === 6) return [today, plusDagen(today, 1)];
  if (dow === 0) return [today, today];
  return [plusDagen(today, 6 - dow), plusDagen(today, 7 - dow)];
}

function renderTypeIndexHtml(template, t, listings, groups) {
  const today = dagNL();
  const [za, zo] = weekendRange(today);
  const vanType = listings.filter(l => hoortBij(t, l) && l.tot >= today && PAGINA_LANDEN.has(l.land));
  const weekend = vanType.filter(l => l.tot >= za && l.date <= zo).sort((a, b) => a.date.localeCompare(b.date));
  const straks = vanType.slice().sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
  const plaatsen = [...groups.values()].filter(g => g.path === t.path && g.indexeren)
    .sort((a, b) => b.upcoming.length - a.upcoming.length || a.city.localeCompare(b.city));
  const canonical = `${BASE_URL}/${t.path}/`;

  let grid = '';
  if (plaatsen.length) {
    grid = `<section><h2>Alle plaatsen met ${esc(t.labelPlural)}</h2><div class="nearby-grid">`;
    for (const g of plaatsen) {
      grid += `<a class="nearby-link" href="/${t.path}/${g.citySlug}">${esc(g.city)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${g.upcoming.length})</span></a>`;
    }
    grid += '</div></section>';
  }

  const provs = provincieTelling(t, listings, today);
  if (provs.length) {
    grid = `<section><h2>Per provincie</h2><div class="nearby-grid">`
      + provs.map(([slug, n]) => `<a class="nearby-link" href="/${t.path}/provincie/${slug}">${esc(PROVINCIES[slug])} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${n})</span></a>`).join('')
      + '</div></section>' + grid;
  }

  return fillLanding(template, {
    titleTag: `${t.label} in Nederland en België: alle komende ${t.labelPlural}`,
    // Landelijke pagina's blijven vindbaar, ook als er even niets is. Alleen kleine
    // beurssoorten zonder aanbod niet; die staan dan ook niet in de sitemap.
    indexeren: !t.beurs || vanType.length > 0,
    breadcrumbHtml: `<a href="/">Home</a> › ${esc(t.label)}`,
    statsHtml: statsHtml([
      `📅 <strong>${vanType.length}</strong> komende ${esc(t.labelPlural)}`,
      `🗓 <strong>${weekend.length}</strong> dit weekend`,
      `📍 <strong>${plaatsen.length}</strong> plaatsen`,
    ]),
    listTitle: weekend.length || !straks.length ? `${t.label} dit weekend` : `Eerstvolgende ${t.labelPlural}`,
    listHtml: !weekend.length && straks.length ? `<p>Dit weekend staan er geen ${esc(t.labelPlural)} op YardiGo. Dit komt er wel aan:</p>` + saleCardsHtml(straks, '')
      : weekend.length
      ? saleCardsHtml(weekend.slice(0, 30), '') + (weekend.length > 30 ? `<p style="margin-top:12px"><a href="/${t.path}/dit-weekend" style="color:#E07B39;font-weight:700">Alle ${weekend.length} ${esc(t.labelPlural)} dit weekend →</a></p>` : '')
      : `<div class="empty-box">Dit weekend staan er nog geen ${esc(t.labelPlural)} op YardiGo. Kijk hieronder per plaats wat er later komt.</div>`,
    extraHtml: grid,
    nearbyHtml: '',
    labelSingular: t.labelSingular,
    h1: `${t.label}: alle komende ${t.labelPlural} op de kaart`,
    intro: `Alle ${t.labelPlural} in Nederland en België die op YardiGo staan, met datum, tijd en plaats. Kies hieronder een plaats of kijk wat er dit weekend te doen is.`,
    metaDesc: `Alle komende ${t.labelPlural} in Nederland en België: dit weekend en per plaats, met datum, tijd en route.`,
    canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
        { '@type': 'ListItem', position: 2, name: t.label, item: canonical },
      ],
    },
  });
}

// Aantal komende verkopen per provincie voor één soort, grootste eerst.
function provincieTelling(t, listings, today) {
  const tel = {};
  for (const l of listings) {
    if (!hoortBij(t, l) || l.tot < today || !PROVINCIES[l.provincie]) continue;
    tel[l.provincie] = (tel[l.provincie] || 0) + 1;
  }
  return Object.entries(tel).sort((a, b) => b[1] - a[1]);
}

// Plaatspagina's van één soort, meeste komende verkopen eerst.
function plaatsLinks(t, groups) {
  return [...groups.values()].filter(g => g.path === t.path && g.indexeren)
    .sort((a, b) => b.upcoming.length - a.upcoming.length || a.city.localeCompare(b.city)).slice(0, 60)
    .map(g => [`/${t.path}/${g.citySlug}`, g.city, g.upcoming.length]);
}

function renderProvincieHtml(template, t, slug, listings, groups) {
  const today = dagNL();
  const naam = PROVINCIES[slug];
  const land = BE_PROVINCIES.has(slug) ? 'be' : 'nl';
  const base = baseFor(land);
  const komend = listings
    .filter(l => hoortBij(t, l) && l.provincie === slug && l.tot >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const plaatsen = [...groups.values()]
    .filter(g => g.path === t.path && g.provincie === slug && g.indexeren)
    .sort((a, b) => b.upcoming.length - a.upcoming.length || a.city.localeCompare(b.city));
  const canonical = `${base}/${t.path}/provincie/${slug}`;
  const kerst = !!t.kerst, jaar = kerstJaar();

  let grid = '';
  if (plaatsen.length) {
    grid = `<section><h2>Plaatsen in ${esc(naam)}</h2><div class="nearby-grid">`
      + plaatsen.map(g => `<a class="nearby-link" href="/${t.path}/${g.citySlug}">${esc(g.city)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${g.upcoming.length})</span></a>`).join('')
      + '</div></section>';
  }

  return fillLanding(template, {
    titleTag: kerst ? `Kerstmarkten ${naam} ${jaar}: alle kerstmarkten per plaats` : `${t.label} ${naam}: komende ${t.labelPlural}`,
    // Altijd indexeren, net als de plaatspagina's: de URL blijft, de inhoud wisselt.
    indexeren: true,
    ogLocale: ogLocaleFor(land),
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/${t.path}/">${esc(t.label)}</a> › ${esc(naam)}`,
    statsHtml: statsHtml([
      `📅 <strong>${komend.length}</strong> komende ${esc(t.labelPlural)}`,
      `📍 <strong>${plaatsen.length}</strong> plaatsen`,
    ]),
    listTitle: `Komende ${t.labelPlural} in ${naam}`,
    listHtml: komend.length
      ? saleCardsHtml(komend.slice(0, 40), '')
      : `<div class="empty-box">Er staan nu geen ${esc(t.labelPlural)} in ${esc(naam)} gepland. Zet in de app een melding aan, dan hoor je het als er een bijkomt.</div>`,
    extraHtml: grid,
    nearbyHtml: '',
    labelSingular: t.labelSingular,
    h1: kerst ? `Kerstmarkten in ${naam} ${jaar}` : `${t.label} in ${naam}: komende verkopen`,
    intro: kerst ? `Alle ${komend.length} kerstmarkten van ${jaar} in ${naam}, met datum, openingstijden en plaats. Kies een plaats of open de kaart om te zien wat er dichtbij is.` : `Alle ${t.labelPlural} in ${naam} die op YardiGo staan, met datum, tijd en plaats. Kies een plaats voor meer details, foto's en route.`,
    metaDesc: kerst ? `Kerstmarkten ${naam} ${jaar}: ${komend.length} kerstmarkten met datum, tijden en route, per plaats.` : `Komende ${t.labelPlural} in ${naam}: datum, tijd, plaats en route. Bekijk wat er bij jou in de buurt is en plaats gratis je eigen.`,
    canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' },
            { '@type': 'ListItem', position: 2, name: t.label, item: `${BASE_URL}/${t.path}/` },
            { '@type': 'ListItem', position: 3, name: naam, item: canonical },
          ],
        },
        {
          '@type': 'ItemList',
          name: `${t.label} ${naam}`,
          itemListElement: komend.slice(0, 10).map((s, i) => ({
            '@type': 'ListItem', position: i + 1, url: `${baseFor(s.land)}/v/${s.id}`, name: s.title,
          })),
        },
      ],
    },
  });
}

function renderWeekendHtml(template, t, listings) {
  const today = dagNL();
  const [za, zo] = weekendRange(today);
  const weekend = listings
    .filter(l => hoortBij(t, l) && l.tot >= za && l.date <= zo && PAGINA_LANDEN.has(l.land))
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.city).localeCompare(String(b.city)));
  const canonical = `${BASE_URL}/${t.path}/dit-weekend`;
  // "24 en 25 oktober 2026"; over een maandgrens "31 oktober en 1 november 2026".
  const periode = za === zo ? fmtDate(za)
    : za.slice(0, 7) === zo.slice(0, 7) ? `${Number(za.slice(8))} en ${fmtDate(zo)}`
    : `${fmtDate(za).replace(/ \d{4}$/, '')} en ${fmtDate(zo)}`;

  return fillLanding(template, {
    titleTag: t.kerst ? `Kerstmarkten dit weekend (${periode}): alle ${weekend.length} kerstmarkten` : `${t.label} dit weekend: ${periode}`,
    // Altijd indexeren: de URL blijft, de inhoud wisselt per weekend.
    indexeren: !t.beurs || listings.some(l => hoortBij(t, l) && l.tot >= today),
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/${t.path}/">${esc(t.label)}</a> › Dit weekend`,
    statsHtml: statsHtml([
      `🗓 <strong>${esc(periode)}</strong>`,
      `📅 <strong>${weekend.length}</strong> ${esc(t.labelPlural)}`,
    ]),
    listTitle: `${t.label} op ${periode}`,
    listHtml: weekend.length
      ? saleCardsHtml(weekend, '')
      : `<div class="empty-box">Dit weekend staan er nog geen ${esc(t.labelPlural)} op YardiGo. Bekijk <a href="/${t.path}/" style="color:#E07B39">alle komende ${esc(t.labelPlural)}</a>.</div>`,
    extraHtml: '',
    nearbyHtml: '',
    labelSingular: t.labelSingular,
    h1: `${t.label} dit weekend`,
    intro: t.kerst ? `Welke kerstmarkten zijn er dit weekend (${periode})? Hier staan ze allemaal, in Nederland en België, met openingstijden en plaats. Zoek je iets dichtbij? Open de kerstmarkten op de kaart.` : `Welke ${t.labelPlural} zijn er dit weekend (${periode})? Hier staan ze allemaal, in Nederland en België, met tijd en plaats.`,
    metaDesc: `${t.label} dit weekend (${periode}): alle ${t.labelPlural} in Nederland en België met datum, tijd en route.`,
    canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${t.label} dit weekend`,
      itemListElement: weekend.slice(0, 30).map((s, i) => ({
        '@type': 'ListItem', position: i + 1, url: `${baseFor(s.land)}/v/${s.id}`, name: s.title,
      })),
    },
  });
}

// ─── Sitemaps + robots ─────────────────────────────────────────────────
// ─── Kringloop en tweedehands per plaats ───────────────────────────────
// Bron: tabel winkels (OpenStreetMap), via get_winkels_publiek (alleen
// openbare velden). Een pagina per plaats met minstens KRINGLOOP_MIN winkels;
// daaronder winkels binnen KRINGLOOP_KM en wat er de komende twee weken aan
// verkopen in de buurt is, om er een dag van te maken. Mislukt het ophalen,
// dan slaat de build dit deel over (de rest van de site gaat gewoon door).
const KRINGLOOP_MIN = 2;
const KRINGLOOP_KM = 10;
const WINKEL_SOORT = { kringloop: 'Kringloop', tweedehands: 'Tweedehands', antiek: 'Antiek en brocante', goede_doel: 'Goed doel',
  vintage: 'Vintage', boeken: 'Tweedehands boeken', platen: 'Tweedehands platen', meubels: 'Tweedehands meubels', kinder: 'Tweedehands voor kinderen', fietsen: 'Tweedehands fietsen' };
const OSM_DAGEN = { Mo: 'ma', Tu: 'di', We: 'wo', Th: 'do', Fr: 'vr', Sa: 'za', Su: 'zo', PH: 'feestdagen' };

async function fetchWinkels() {
  try {
    // De API geeft maximaal 1000 rijen per keer; daarom in porties.
    const data = [];
    for (let offset = 0; ; offset += 1000) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_winkels_publiek?order=id&limit=1000&offset=${offset}`, {
        method: 'POST',
        headers: BUILD_HEADERS,
        body: '{}',
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const deel = await res.json();
      data.push(...deel);
      if (deel.length < 1000) break;
    }
    return data.map(w => ({ ...w, lat: w.latitude, lng: w.longitude }));
  } catch (e) {
    console.warn('  winkels ophalen mislukt, kringlooppagina\'s overgeslagen:', e.message);
    return null;
  }
}

// Extra rijen alleen voor het kaartbestand lagen/kringloop.json (niet voor de
// pagina's). Afgeschermd met de buildsleutel; lukt het niet, dan zonder.
async function fetchExtraWinkelRijen() {
  if (!SEO_BUILD_KEY) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_lokvogels_build`, {
      method: 'POST',
      headers: BUILD_HEADERS,
      body: JSON.stringify({ p_sleutel: SEO_BUILD_KEY }),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn('  extra kaartrijen overgeslagen:', e.message);
    return [];
  }
}

// Vaste OSM-plekken (weekmarkt, boer, ruilkast) uit osm_plekken, in porties van 1000.
// Op Nano is de database soms even traag (time-out); dan één keer opnieuw na 10 s.
async function fetchPlekken(laag, poging = 1) {
  try {
    const data = [];
    for (let offset = 0; ; offset += 1000) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_osm_plekken_publiek?order=id&limit=1000&offset=${offset}`, {
        method: 'POST',
        headers: BUILD_HEADERS,
        body: JSON.stringify({ p_laag: laag }),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const deel = await res.json();
      data.push(...deel);
      if (deel.length < 1000) break;
    }
    return data.map(p => ({ ...p, id: 'p' + p.id, lat: p.latitude, lng: p.longitude }));
  } catch (e) {
    if (poging < 2) {
      console.warn(`  plekken (${laag}) ophalen mislukt (${e.message}), nog een keer…`);
      await new Promise(r => setTimeout(r, 10000));
      return fetchPlekken(laag, poging + 1);
    }
    console.warn(`  plekken (${laag}) ophalen mislukt, overgeslagen:`, e.message);
    return null;
  }
}

// OSM-openingstijden leesbaar maken: "Mo-Fr 09:00-17:00; Sa 10:00-16:00" → "ma-vr 09:00-17:00, za 10:00-16:00".
function openingNL(t) {
  if (!t) return '';
  return String(t).replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => OSM_DAGEN[d]).replace(/\boff\b/g, 'gesloten').replace(/\s*;\s*/g, ', ');
}

// Zelfde plaats onder andere namen (OSM of GeoNames): samen onder de gangbare naam.
const PLAATS_ALIAS = { 's-gravenhage': 'Den Haag', 'brussels': 'Brussel', 'bruxelles': 'Brussel', 'brussel': 'Brussel', 'antwerp': 'Antwerpen', 'anvers': 'Antwerpen', 'ghent': 'Gent', 'gand': 'Gent', 'bruges': 'Brugge', 'louvain': 'Leuven', 'the-hague': 'Den Haag' };

function buildKringloopGroepen(winkels) {
  const groepen = new Map();
  for (const w of winkels) {
    w.plaats = String(w.plaats || '').replace(/^(Gemeente|Commune de|Stad) /i, '');
    if (PLAATS_ALIAS[slugify(w.plaats)]) w.plaats = PLAATS_ALIAS[slugify(w.plaats)];
    const slug = slugify(w.plaats);
    if (!slug || slug.length < 3 || SKIP_CITIES.has(slug)) continue;
    if (!groepen.has(slug)) groepen.set(slug, { slug, plaats: w.plaats, eigen: [], tel: {} });
    const g = groepen.get(slug);
    g.eigen.push(w);
    g.tel[w.land] = (g.tel[w.land] || 0) + 1;
  }
  for (const [slug, g] of groepen) {
    // Eén winkel: wel een pagina voor bezoekers, maar (te dun) niet voor Google.
    g.indexeren = g.eigen.length >= KRINGLOOP_MIN;
    g.land = Object.keys(g.tel).sort((a, b) => g.tel[b] - g.tel[a])[0] === 'be' ? 'be' : 'nl';
    g.base = baseFor(g.land);
    g.center = { lat: g.eigen.reduce((t, w) => t + w.lat, 0) / g.eigen.length, lng: g.eigen.reduce((t, w) => t + w.lng, 0) / g.eigen.length };
    const ids = new Set(g.eigen.map(w => w.id));
    g.omgeving = winkels.filter(w => !ids.has(w.id) && distKm(g.center, w) <= KRINGLOOP_KM)
      .map(w => ({ ...w, km: distKm(g.center, w) })).sort((a, b) => a.km - b.km).slice(0, 12);
  }
  return groepen;
}

function winkelKaartjesHtml(lijst, metKm) {
  let html = '<div class="sales-list">';
  for (const w of lijst) {
    const adres = [[w.straat, w.huisnummer].filter(Boolean).join(' '), w.plaats].filter(Boolean).join(', ');
    const tijden = openingNL(w.openingstijden);
    html += `<div class="sale-card" data-soort="winkel">
        <span class="sc-date">${esc(WINKEL_SOORT[w.soort] || 'Tweedehands')}${metKm ? `, ${w.km.toFixed(0)} km` : ''}</span>
        <span class="sc-title">${esc(w.naam || 'Kringloopwinkel')}</span>
        <span class="sc-loc">${esc(adres)}</span>
        <span class="sc-loc">${tijden ? `Open: ${esc(tijden)}` : 'Openingstijden onbekend, controleer ze bij de winkel'}</span>
        ${w.website && /^https?:\/\//.test(w.website) ? `<span class="sc-loc"><a href="${esc(w.website)}" rel="nofollow noopener" target="_blank">Website</a></span>` : ''}
      </div>`;
  }
  return html + '</div>';
}

// Blok om een ontbrekende kringloopwinkel aan te melden (opent /plek-aanmelden met kringloop gekozen).
function kringloopMeldHtml(plaats) {
  return `<section><div class="yg-plekmeld">
      <a class="yg-plekmeld__beelden" style="grid-template-columns:1fr 1fr" href="/plek-aanmelden?soort=kringloop" tabindex="-1" aria-hidden="true"><img src="/site/img/sfeer/plek-kringloop.svg" alt="" width="800" height="600" loading="lazy"><img src="/site/img/sfeer/plek-vintage.svg" alt="" width="800" height="600" loading="lazy"></a>
      <div class="yg-plekmeld__txt">
        <h2 class="yg-h2">Mis je een kringloopwinkel${plaats ? ' in ' + esc(plaats) : ''}?</h2>
        <p>Ken je een kringloop-, tweedehands- of vintagewinkel die hier niet tussen staat? Meld hem gratis aan. Wij kijken hem na en zetten hem op de kaart.</p>
        <p style="display:flex;gap:10px;flex-wrap:wrap"><a class="yg-btn yg-btn--outline" href="/plek-aanmelden?soort=kringloop">Kringloopwinkel aanmelden</a><a class="yg-btn yg-btn--outline" href="/plek-aanmelden">Andere vindplek</a></p>
      </div>
    </div></section>`;
}

function renderKringloopHtml(template, g, groepen, listings) {
  const canonical = `${g.base}/kringloop/${g.slug}`;
  const vandaag = dagNL(), tot = plusDagen(vandaag, 14);
  const verkopen = listings.filter(l => l.tot >= vandaag && l.date <= tot && l.lat && distKm(g.center, l) <= 15)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  const buren = [...groepen.values()].filter(o => o.slug !== g.slug && o.indexeren && distKm(g.center, o.center) < 40)
    .map(o => ({ o, d: distKm(g.center, o.center) })).sort((a, b) => a.d - b.d).slice(0, 12);
  let extra = '';
  if (g.omgeving.length) extra += `<section><h2>Ook binnen ${KRINGLOOP_KM} km van ${esc(g.plaats)}</h2>${winkelKaartjesHtml(g.omgeving, true)}</section>`;
  if (verkopen.length) extra += `<section><h2>Maak er een dag van: verkopen in de buurt</h2><p>Garagesales, rommelroutes en rommelmarkten binnen 15 km in de komende twee weken.</p>${saleCardsHtml(verkopen, g.plaats)}</section>`;
  extra += kringloopMeldHtml(g.plaats);
  extra += '<p style="font-size:13px;color:var(--d-zacht,#55625A)">Winkelgegevens: © OpenStreetMap-bijdragers (ODbL). Klopt er iets niet? Pas het aan op openstreetmap.org.</p>';
  let nearbyHtml = '';
  if (buren.length) {
    nearbyHtml = '<section><h2>Kringloopwinkels in andere plaatsen in de buurt</h2><div class="nearby-grid">'
      + buren.map(({ o, d }) => `<a class="nearby-link" href="/kringloop/${o.slug}">${esc(o.plaats)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${d.toFixed(0)} km)</span></a>`).join('')
      + '</div></section>';
  }
  const n = g.eigen.length;
  return fillLanding(template, {
    titleTag: `Kringloopwinkels in ${g.plaats}: adressen en openingstijden`,
    indexeren: g.indexeren, cta: false,
    ogLocale: ogLocaleFor(g.land),
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/kringloop/">Kringloopwinkels</a> › ${esc(g.plaats)}`,
    statsHtml: statsHtml([
      `🏪 <strong>${n}</strong> ${n === 1 ? 'winkel' : 'winkels'} in ${esc(g.plaats)}`,
      `📍 <strong>${g.omgeving.length}</strong> binnen ${KRINGLOOP_KM} km`,
      verkopen.length ? `📅 <strong>${verkopen.length}</strong> verkopen in de buurt` : '🆓 Gratis te bekijken',
    ]),
    listTitle: `Kringloop- en tweedehandswinkels in ${g.plaats}`,
    listHtml: winkelKaartjesHtml(g.eigen.sort((a, b) => (a.naam || '').localeCompare(b.naam || '')), false),
    extraHtml: extra, nearbyHtml, labelSingular: 'garagesale',
    h1: `Kringloopwinkels in ${g.plaats}`,
    intro: n === 1 ? `In ${g.plaats} staat één kringloop- of tweedehandswinkel op de kaart.${g.omgeving.length ? ` Binnen ${KRINGLOOP_KM} km vind je er nog ${g.omgeving.length}.` : ''} Controleer voor je gaat de openingstijden.` : `Alle ${n} kringloop-, tweedehands-, antiek- en goede-doelenwinkels in ${g.plaats} met adres en openingstijden. Combineer ze met een garagesale of rommelmarkt in de buurt voor een dag snuffelen.`,
    metaDesc: `${n === 1 ? 'De kringloop- of tweedehandswinkel' : `${n} kringloop- en tweedehandswinkels`} in ${g.plaats} met adres en openingstijden, plus garagesales en rommelmarkten in de buurt.`,
    canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: g.base + '/' },
          { '@type': 'ListItem', position: 2, name: 'Kringloopwinkels', item: `${BASE_URL}/kringloop/` },
          { '@type': 'ListItem', position: 3, name: g.plaats, item: canonical },
        ] },
        { '@type': 'ItemList', name: `Kringloopwinkels in ${g.plaats}`, itemListElement: g.eigen.slice(0, 20).map((w, i) => ({
          '@type': 'ListItem', position: i + 1,
          item: {
            '@type': 'Store', name: w.naam || 'Kringloopwinkel',
            address: { '@type': 'PostalAddress', streetAddress: [w.straat, w.huisnummer].filter(Boolean).join(' ') || undefined, postalCode: w.postcode || undefined, addressLocality: w.plaats, addressCountry: (w.land || 'nl').toUpperCase() },
            geo: { '@type': 'GeoCoordinates', latitude: w.lat, longitude: w.lng },
            ...(w.openingstijden ? { openingHours: w.openingstijden } : {}),
            ...(w.website && /^https?:\/\//.test(w.website) ? { url: w.website } : {}),
          },
        })) },
      ],
    },
  });
}

// ─── Oliebollenkramen per plaats (seizoen) ─────────────────────────────
// Bron: tabel oliebollen_kramen via get_oliebollen_publiek (alleen actieve
// kramen van dit seizoen). Gevuld uit standplaatsvergunningen in het
// Gemeenteblad (edge function import-oliebollen) en aanmeldingen van
// kraamhouders. Buiten het seizoen is de lijst leeg en komen er geen pagina's.
const KRAAM_KM = 15;
const MAAND_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

async function fetchKramen() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_oliebollen_publiek`, {
      method: 'POST',
      headers: BUILD_HEADERS,
      body: '{}',
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return (await res.json()).map(k => ({ ...k, lat: k.latitude, lng: k.longitude }));
  } catch (e) {
    console.warn('  oliebollenkramen ophalen mislukt, pagina\'s overgeslagen:', e.message);
    return null;
  }
}

function kraamDatumNL(iso) { const [, m, d] = iso.split('-').map(Number); return `${d} ${MAAND_KORT[m - 1]}`; }
function kraamPeriodeNL(k) {
  if (k.dagen) return k.dagen;
  const nu = dagNL();
  if (k.datum_van && k.datum_tot && k.datum_van === k.datum_tot) return `op ${kraamDatumNL(k.datum_van)}`;
  if (k.datum_van && k.datum_van > nu) return `vanaf ${kraamDatumNL(k.datum_van)}${k.datum_tot ? ` t/m ${kraamDatumNL(k.datum_tot)}` : ''}`;
  return k.datum_tot ? `t/m ${kraamDatumNL(k.datum_tot)}` : 'dit seizoen';
}
const kraamNaam = k => k.naam || (k.soort === 'actie' ? 'Oliebollenactie' : 'Oliebollenkraam');

function buildKraamGroepen(kramen) {
  const groepen = new Map();
  for (const k of kramen) {
    const slug = slugify(k.plaats);
    if (!slug || slug.length < 2 || SKIP_CITIES.has(slug)) continue;
    if (!groepen.has(slug)) groepen.set(slug, { slug, plaats: k.plaats, gemeente: k.gemeente, eigen: [] });
    groepen.get(slug).eigen.push(k);
  }
  for (const [, g] of groepen) {
    g.center = { lat: g.eigen.reduce((t, k) => t + k.lat, 0) / g.eigen.length, lng: g.eigen.reduce((t, k) => t + k.lng, 0) / g.eigen.length };
    const ids = new Set(g.eigen.map(k => k.id));
    g.omgeving = kramen.filter(k => !ids.has(k.id) && distKm(g.center, k) <= KRAAM_KM)
      .map(k => ({ ...k, km: distKm(g.center, k) })).sort((a, b) => a.km - b.km).slice(0, 12);
    g.eigen.sort((a, b) => (a.datum_van || '').localeCompare(b.datum_van || '') || kraamNaam(a).localeCompare(kraamNaam(b)));
  }
  return groepen;
}

function kraamKaartjesHtml(lijst, metKm) {
  let html = '<div class="sales-list">';
  for (const k of lijst) {
    const plek = k.locatie || k.adres || '';
    const waar = plek.toLowerCase().includes(String(k.plaats).toLowerCase()) ? plek : [plek, k.plaats].filter(Boolean).join(', ');
    const kaart = `/kaart?laag=oliebollen&lat=${k.lat.toFixed(5)}&lng=${k.lng.toFixed(5)}&p=${encodeURIComponent(k.plaats)}`;
    html += `<div class="sale-card" data-soort="oliebol">
        <span class="sc-date">🍩 ${esc(kraamPeriodeNL(k))}${metKm ? `, ${k.km.toFixed(0)} km` : ''}</span>
        <span class="sc-title">${esc(kraamNaam(k))}</span>
        <span class="sc-loc">${esc(waar)}</span>
        ${k.tijden ? `<span class="sc-loc">Open: ${esc(k.tijden)}</span>` : ''}
        <span class="sc-loc"><a href="${esc(kaart)}">Op de kaart</a>${k.website && /^https?:\/\//.test(k.website) ? ` · <a href="${esc(k.website)}" rel="nofollow noopener" target="_blank">Website</a>` : ''}</span>
      </div>`;
  }
  return html + '</div>';
}

const KRAAM_UITLEG = '<section><h2>Waar komen deze kramen vandaan?</h2><p>Een oliebollenkraam heeft een standplaatsvergunning van de gemeente nodig. Gemeenten publiceren die in het Gemeenteblad; YardiGo zet ze voor je op de kaart, met de periode die in de vergunning staat. Openingstijden vullen kraamhouders zelf aan. Heb je een oliebollenkraam? <a href="/oliebollen/aanmelden">Meld je kraam gratis aan</a> of vul je openingstijden aan.</p></section>';

function renderKraamHtml(template, g, groepen) {
  const canonical = `${BASE_URL}/oliebollen/${g.slug}`;
  const buren = [...groepen.values()].filter(o => o.slug !== g.slug && distKm(g.center, o.center) < 40)
    .map(o => ({ o, d: distKm(g.center, o.center) })).sort((a, b) => a.d - b.d).slice(0, 12);
  let extra = '';
  if (g.omgeving.length) extra += `<section><h2>Ook binnen ${KRAAM_KM} km van ${esc(g.plaats)}</h2>${kraamKaartjesHtml(g.omgeving, true)}</section>`;
  extra += KRAAM_UITLEG;
  const nearbyHtml = buren.length
    ? '<section><h2>Oliebollen in andere plaatsen in de buurt</h2><div class="nearby-grid">'
      + buren.map(({ o, d }) => `<a class="nearby-link" href="/oliebollen/${o.slug}">${esc(o.plaats)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${d.toFixed(0)} km)</span></a>`).join('')
      + '</div></section>'
    : '';
  const n = g.eigen.length;
  const jaar = Number(dagNL().slice(0, 4)) + (Number(dagNL().slice(5, 7)) === 1 ? -1 : 0);
  return fillLanding(template, {
    titleTag: `Oliebollenkraam in ${g.plaats} ${jaar}: waar en wanneer`,
    indexeren: true, ogLocale: 'nl_NL',
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/oliebollen/">Oliebollenkramen</a> › ${esc(g.plaats)}`,
    statsHtml: statsHtml([
      `<strong>${n}</strong> ${n === 1 ? 'kraam' : 'kramen'} in ${esc(g.plaats)}`,
      `<strong>${g.omgeving.length}</strong> binnen ${KRAAM_KM} km`,
      'Uit het Gemeenteblad',
    ]),
    listTitle: `Oliebollen kopen in ${g.plaats}`,
    listHtml: kraamKaartjesHtml(g.eigen, false),
    extraHtml: extra, nearbyHtml, labelSingular: 'garagesale',
    h1: `Oliebollenkraam in ${g.plaats}`,
    intro: `Hier staan dit seizoen ${n === 1 ? 'een oliebollenkraam' : n + ' oliebollenkramen'} in ${g.plaats}, met locatie en periode${g.omgeving.length ? `, plus ${g.omgeving.length} in de buurt` : ''}. Zet ze op de kaart en plan meteen je route.`,
    metaDesc: `Oliebollenkraam in ${g.plaats}: ${n} ${n === 1 ? 'kraam' : 'kramen'} met locatie en periode, uit de standplaatsvergunningen van de gemeente. Bekijk ze op de kaart.`,
    canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
          { '@type': 'ListItem', position: 2, name: 'Oliebollenkramen', item: `${BASE_URL}/oliebollen/` },
          { '@type': 'ListItem', position: 3, name: g.plaats, item: canonical },
        ] },
        { '@type': 'ItemList', name: `Oliebollenkramen in ${g.plaats}`, itemListElement: g.eigen.slice(0, 20).map((k, i) => ({
          '@type': 'ListItem', position: i + 1,
          item: {
            '@type': 'FoodEstablishment', name: kraamNaam(k), servesCuisine: 'Oliebollen',
            address: { '@type': 'PostalAddress', streetAddress: k.adres || undefined, addressLocality: k.plaats, addressCountry: 'NL' },
            geo: { '@type': 'GeoCoordinates', latitude: k.lat, longitude: k.lng },
            ...(k.website && /^https?:\/\//.test(k.website) ? { url: k.website } : {}),
          },
        })) },
      ],
    },
  });
}

function renderKraamIndexHtml(template, groepen, totaal) {
  const lijst = [...groepen.values()].sort((a, b) => b.eigen.length - a.eigen.length || a.plaats.localeCompare(b.plaats));
  const links = '<div class="nearby-grid">' + lijst.map(g => `<a class="nearby-link" href="/oliebollen/${g.slug}">${esc(g.plaats)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${g.eigen.length})</span></a>`).join('') + '</div>';
  const jaar = Number(dagNL().slice(0, 4)) + (Number(dagNL().slice(5, 7)) === 1 ? -1 : 0);
  return fillLanding(template, {
    titleTag: `Oliebollenkramen bij jou in de buurt ${jaar}: kaart per plaats`,
    indexeren: true, ogLocale: 'nl_NL',
    breadcrumbHtml: '<a href="/">Home</a> › Oliebollenkramen',
    statsHtml: statsHtml([`<strong>${totaal}</strong> kramen`, `<strong>${lijst.length}</strong> plaatsen`, 'Gratis te bekijken']),
    listTitle: 'Kies je plaats', listHtml: totaal
      ? `<p><a class="nearby-link" href="/kaart?laag=oliebollen">Bekijk alle kramen op de kaart</a></p>` + links
      : '<div class="empty-box">Het oliebollenseizoen is voorbij. Vanaf oktober staan hier weer de kramen bij jou in de buurt.</div>',
    extraHtml: KRAAM_UITLEG, nearbyHtml: '', labelSingular: 'garagesale',
    h1: 'Oliebollenkramen bij jou in de buurt',
    intro: `Waar staat de oliebollenkraam? ${totaal} kramen in ${lijst.length} plaatsen, met locatie en periode, uit de standplaatsvergunningen die gemeenten publiceren. Kies je plaats of open de kaart.`,
    metaDesc: `${totaal} oliebollenkramen in ${lijst.length} plaatsen op de kaart, met locatie en periode. Vind de oliebollenkraam bij jou in de buurt.`,
    canonical: `${BASE_URL}/oliebollen/`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' },
      { '@type': 'ListItem', position: 2, name: 'Oliebollenkramen', item: `${BASE_URL}/oliebollen/` },
    ] },
  });
}

// Eén sitemap per domein. Omdat dezelfde bestanden op elk domein staan, is
// https://www.yardigo.be/sitemap-be.xml gewoon bereikbaar.
function buildSitemaps(listings, landingGroups, types, provPaginas = [], kringloop = null, oliebollen = null, plekUrls = []) {
  const today = dagNL();
  const per = { [BASE_URL]: [], [BASE_URL_BE]: [] };
  per[BASE_URL].push({ loc: BASE_URL + '/', lastmod: today, changefreq: 'daily', priority: '1.0' });
  per[BASE_URL].push({ loc: BASE_URL + '/kaart', lastmod: today, changefreq: 'daily', priority: '0.9' });
  per[BASE_URL].push({ loc: BASE_URL + '/agenda', lastmod: today, changefreq: 'daily', priority: '0.9' });
  per[BASE_URL_BE].push({ loc: BASE_URL_BE + '/', lastmod: today, changefreq: 'daily', priority: '1.0' });
  per[BASE_URL_BE].push({ loc: BASE_URL_BE + '/fr', lastmod: today, changefreq: 'daily', priority: '0.9' });
  for (const l of listings) {
    const b = baseFor(l.land);
    per[b].push({ loc: `${b}/v/${l.id}`, lastmod: l.updated || undefined, changefreq: 'weekly', priority: '0.7' });
  }
  for (const [, g] of landingGroups) {
    if (!g.indexeren) continue;
    per[g.base].push({ loc: `${g.base}/${g.path}/${g.citySlug}`, lastmod: g.lastmod, changefreq: 'daily', priority: '0.8' });
  }
  for (const t of types) {
    // Beurspagina's zonder komende beurs staan op noindex: niet in de sitemap.
    if (t.beurs && !listings.some(l => hoortBij(t, l) && l.tot >= today)) continue;
    per[BASE_URL].push({ loc: `${BASE_URL}/${t.path}/`, lastmod: today, changefreq: 'daily', priority: '0.8' });
    per[BASE_URL].push({ loc: `${BASE_URL}/${t.path}/dit-weekend`, lastmod: today, changefreq: 'daily', priority: '0.8' });
  }
  for (const p of provPaginas) {
    if (!p.indexeren) continue;
    const b = baseFor(BE_PROVINCIES.has(p.slug) ? 'be' : 'nl');
    per[b].push({ loc: `${b}/${p.t.path}/provincie/${p.slug}`, lastmod: today, changefreq: 'daily', priority: '0.8' });
  }
  if (kringloop) {
    per[BASE_URL].push({ loc: `${BASE_URL}/kringloop/`, lastmod: today, changefreq: 'weekly', priority: '0.7' });
    for (const [, g] of kringloop) per[g.base].push({ loc: `${g.base}/kringloop/${g.slug}`, lastmod: today, changefreq: 'weekly', priority: '0.6' });
  }
  if (oliebollen && oliebollen.size) {
    per[BASE_URL].push({ loc: `${BASE_URL}/oliebollen/`, lastmod: today, changefreq: 'daily', priority: '0.8' });
    for (const [, g] of oliebollen) per[BASE_URL].push({ loc: `${BASE_URL}/oliebollen/${g.slug}`, lastmod: today, changefreq: 'daily', priority: '0.7' });
  }
  for (const u of plekUrls) per[u.base].push({ loc: u.loc, lastmod: today, changefreq: u.changefreq, priority: u.priority });
  const xml = urls => {
    let x = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
    for (const u of urls) {
      x += `  <url>\n    <loc>${u.loc}</loc>\n`;
      if (u.lastmod) x += `    <lastmod>${u.lastmod}</lastmod>\n`;
      x += `    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>\n`;
    }
    return x + '</urlset>\n';
  };
  return { nl: xml(per[BASE_URL]), be: xml(per[BASE_URL_BE]), aantallen: { nl: per[BASE_URL].length, be: per[BASE_URL_BE].length } };
}

// Zoekmachines (Google, Bing, Apple, DuckDuckGo) en AI-zoekdiensten die
// bezoekers doorsturen mogen alles lezen. AI-trainingscrawlers en
// SEO-/datascrapers niet: die nemen ons aanbod over zonder iets terug te geven.
// Let op: robots.txt is een verzoek; nette bots houden zich eraan, kwaadwillende niet.
const GEBLOKKEERDE_BOTS = [
  'GPTBot', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Applebot-Extended',
  'Bytespider', 'meta-externalagent', 'FacebookBot', 'Amazonbot', 'cohere-ai', 'cohere-training-data-crawler',
  'Diffbot', 'ImagesiftBot', 'Omgilibot', 'Omgili', 'Timpibot', 'Webzio-Extended', 'AI2Bot', 'img2dataset',
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'DataForSeoBot', 'BLEXBot', 'PetalBot', 'SeekportBot', 'Scrapy',
  'SERankingBacklinksBot', 'ExaSearchBot',
];

function buildRobotsTxt() {
  return GEBLOKKEERDE_BOTS.map((b) => `User-agent: ${b}\nDisallow: /\n`).join('\n') + `
User-agent: *
Allow: /
Disallow: /admin.html
Disallow: /bevestig.html
Disallow: /tg
Disallow: /herhaal
Disallow: /doe-mee
Disallow: /locale/

Sitemap: ${BASE_URL}/sitemap.xml
Sitemap: ${BASE_URL_BE}/sitemap-be.xml
`;
}

// Startpagina's voor yardigo.be/ (Nederlands) en yardigo.be/fr (Frans), gebouwd
// uit de nieuwe startpagina (index.html). middleware.js serveert ze; zo ziet
// Google in de ruwe HTML meteen de juiste taal, titel en canonical. De Franse
// variant krijgt data-taal="fr", zodat site/site.js de teksten in het Frans zet.
const BE_STARTPAGINAS = [
  {
    bestand: 'locale/be-nl.html', lang: 'nl-BE', url: BASE_URL_BE + '/', ogLocale: 'nl_BE',
    titel: 'YardiGo: garagesales, rommelroutes en rommelmarkten bij jou in de buurt',
    beschrijving: 'Vind garagesales, rommelroutes en rommelmarkten op de kaart. Zie vooraf wat er te koop is en plan je dag.',
    ogBeschrijving: 'Vind garagesales, rommelroutes en rommelmarkten op de kaart. Zie vooraf wat er te koop is en plan je dag.',
    twBeschrijving: 'Vind garagesales, rommelroutes en rommelmarkten op de kaart.',
  },
  {
    bestand: 'locale/be-fr.html', lang: 'fr-BE', taal: 'fr', url: BASE_URL_BE + '/fr', ogLocale: 'fr_BE',
    titel: 'YardiGo : ventes de garage, circuits brocante et brocantes près de chez vous',
    beschrijving: 'Trouvez ventes de garage, circuits brocante et brocantes sur la carte. Voyez à l\'avance ce qui est à vendre et planifiez votre journée.',
    ogBeschrijving: 'Trouvez ventes de garage, circuits brocante et brocantes sur la carte. Voyez à l\'avance ce qui est à vendre et planifiez votre journée.',
    twBeschrijving: 'Ventes de garage, circuits brocante et brocantes sur la carte.',
  },
];

function renderBeStartpagina(html, p) {
  const vervang = (re, nieuw) => {
    if (!re.test(html)) throw new Error(`startpagina ${p.bestand}: ${re} niet gevonden in index.html`);
    html = html.replace(re, nieuw);
  };
  vervang(/<html lang="[^"]*">/, `<html lang="${p.lang}"${p.taal ? ` data-taal="${p.taal}"` : ''}>`);
  vervang(/<title>[^<]*<\/title>/, `<title>${esc(p.titel)}</title>`);
  vervang(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(p.beschrijving)}">`);
  vervang(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${p.url}">`);
  vervang(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${p.url}">`);
  vervang(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(p.titel)}">`);
  vervang(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(p.ogBeschrijving)}">`);
  vervang(/<meta property="og:locale" content="[^"]*">/, `<meta property="og:locale" content="${p.ogLocale}">`);
  vervang(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(p.titel)}">`);
  vervang(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(p.twBeschrijving)}">`);
  vervang(/"inLanguage":"nl-NL"/, `"inLanguage":"${p.lang}"`);
  return html;
}

function schrijfBeStartpaginas() {
  const index = readFileSync(resolve(PROJECT_ROOT, 'index.html'), 'utf-8');
  mkdirSync(resolve(PROJECT_ROOT, 'locale'), { recursive: true });
  for (const p of BE_STARTPAGINAS) writeFileSync(resolve(PROJECT_ROOT, p.bestand), renderBeStartpagina(index, p));
  console.log(`  wrote Belgische startpagina's → /locale/be-nl.html + /locale/be-fr.html`);
}

function schrijfPagina(relDir, html) {
  const dir = resolve(PROJECT_ROOT, relDir);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), html);
}

// ─── Main ────────────────────────────────────────────────────────────────
async function main() {
  console.log('→ YardiGo prerender starting…');
  console.log('  base URL:', BASE_URL, '+', BASE_URL_BE);
  schrijfBeStartpaginas();

  const shell = readFileSync(resolve(PROJECT_ROOT, 'site/verkoop.html'), 'utf-8');
  const listings = await fetchListings();
  console.log(`  fetched ${listings.length} listings`);

  let rendered = 0;
  for (const sale of listings) {
    try {
      schrijfPagina(`v/${sale.id}`, renderVerkoopHtml(shell, sale, listings));
      rendered++;
    } catch (e) {
      console.warn(`  skip ${sale.id}:`, e.message);
    }
  }
  console.log(`  rendered ${rendered} verkooppagina's (3.2) → /v/{id}/index.html`);

  const landingTemplate = readFileSync(resolve(__dirname, 'templates/landing.html'), 'utf-8');
  const landingGroups = buildLandingGroupsByCategory(listings);
  const overzicht = maakOverzicht({ esc, BASE_URL, baseFor, fillLanding, soortVan, dagEnTijd, sfeerbeeld, LT_LABEL, dagNL, plusDagen, cityFromAddress, PAGINA_LANDEN }, landingTemplate);
  let landingsRendered = 0, noindex = 0;
  for (const [, g] of landingGroups) {
    try {
      schrijfPagina(`${g.path}/${g.citySlug}`, renderLandingHtml(landingTemplate, g, landingGroups));
      landingsRendered++;
      if (!g.indexeren) noindex++;
    } catch (e) {
      console.warn(`  skip landing ${g.path}/${g.citySlug}:`, e.message);
    }
  }
  console.log(`  rendered ${landingsRendered} landing pages (${noindex} noindex)`);

  // Tot 5 nov 2026 stonden rommelroutes ook op /rommelmarkt/<plaats>. Plaatsen
  // die daar alleen een rommelroute hadden, sturen we door naar
  // /rommelroute/<plaats> zodat links en Google niet op een 404 uitkomen.
  const doorgestuurd = new Set();
  for (const l of listings) {
    if (l.category !== 'rommelmarkt' || !l.paginaCats.includes('buurtverkoop')) continue;
    const slug = slugify(l.city);
    if (!slug || doorgestuurd.has(slug) || landingGroups.has(`rommelmarkt|${slug}`) || !landingGroups.has(`rommelroute|${slug}`)) continue;
    doorgestuurd.add(slug);
    const doel = `/rommelroute/${slug}`;
    schrijfPagina(`rommelmarkt/${slug}`, `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Rommelroute ${esc(landingGroups.get(`rommelroute|${slug}`).city)}</title><meta name="robots" content="noindex"><link rel="canonical" href="${BASE_URL}${doel}"><meta http-equiv="refresh" content="0; url=${doel}"></head><body><a href="${doel}">Naar de rommelroutes</a></body></html>`);
  }
  console.log(`  ${doorgestuurd.size} rommelmarkt-plaatsen doorgestuurd naar rommelroute`);

  const types = landingTypes();
  for (const t of types) {
    schrijfPagina(t.path, t.kerst ? renderKerstIndexHtml(landingTemplate, t, listings, landingGroups)
      : overzicht.heeft(t.path) ? overzicht.categorie(t, listings, plaatsLinks(t, landingGroups), provincieTelling(t, listings, dagNL()).map(([slug, n]) => [`/${t.path}/provincie/${slug}`, PROVINCIES[slug], n]))
      : renderTypeIndexHtml(landingTemplate, t, listings, landingGroups));
    schrijfPagina(`${t.path}/dit-weekend`, renderWeekendHtml(landingTemplate, t, listings));
  }
  schrijfPagina('agenda', overzicht.agenda(listings));
  console.log(`  rendered ${types.length * 2 + 1} overzicht- en weekendpagina's en de Agenda`);

  // Provinciepagina's: alleen provincies die ooit een verkoop van deze soort hadden.
  const provPaginas = [];
  for (const t of types) {
    const slugs = new Set(listings.filter(l => hoortBij(t, l) && PROVINCIES[l.provincie]).map(l => l.provincie));
    for (const slug of slugs) {
      schrijfPagina(`${t.path}/provincie/${slug}`, renderProvincieHtml(landingTemplate, t, slug, listings, landingGroups));
      provPaginas.push({ t, slug, indexeren: true });
    }
  }
  console.log(`  rendered ${provPaginas.length} provinciepagina's`);

  // Kringloop per plaats.
  const winkels = await fetchWinkels();
  let kringloop = null;
  if (winkels) {
    // Vóór het groeperen: dat past plaatsnamen aan; de kaart krijgt ze zoals de RPC ze geeft.
    const kaartRijen = winkels.concat(await fetchExtraWinkelRijen()).sort((x, y) => x.id - y.id);
    const bytes = schrijfLaag(PROJECT_ROOT, 'kringloop', kaartRijen.map(winkelRij));
    console.log(`  wrote lagen/kringloop.json (${winkels.length} winkels, ${Math.round(bytes / 1024)} KB)`);
    kringloop = buildKringloopGroepen(winkels);
    for (const [, g] of kringloop) schrijfPagina(`kringloop/${g.slug}`, renderKringloopHtml(landingTemplate, g, kringloop, listings));
    const klein = new Map([...kringloop].filter(([, g]) => !g.indexeren));
    for (const slug of klein.keys()) kringloop.delete(slug);
    schrijfPagina('kringloop', overzicht.kringloop(kringloop, klein, winkels.length));
    console.log(`  rendered ${kringloop.size} kringlooppagina's (${winkels.length} winkels)`);
  }

  // Oliebollenkramen per plaats (alleen in het seizoen).
  const kramen = await fetchKramen();
  let oliebollen = null;
  if (kramen) {
    // Overzicht altijd (footerlink); buiten het seizoen zonder plaatsen.
    oliebollen = buildKraamGroepen(kramen);
    for (const [, g] of oliebollen) schrijfPagina(`oliebollen/${g.slug}`, renderKraamHtml(landingTemplate, g, oliebollen));
    schrijfPagina('oliebollen', renderKraamIndexHtml(landingTemplate, oliebollen, kramen.length));
    console.log(`  rendered ${oliebollen.size} oliebollenpagina's (${kramen.length} kramen)`);
  }

  // Vaste plekken: kaartbestanden en pagina's (PLAN-winterlagen).
  const plekData = { winkels: winkels || [] };
  for (const laag of ['weekmarkt', 'boer', 'ruilkast']) {
    const rijen = await fetchPlekken(laag);
    if (!rijen || !rijen.length) continue;
    const bytes = schrijfLaag(PROJECT_ROOT, laag, rijen.map(plekRij));
    console.log(`  wrote lagen/${laag}.json (${rijen.length} plekken, ${Math.round(bytes / 1024)} KB)`);
    plekData[laag] = rijen;
  }
  const helpers = { PLAATS_ALIAS, slugify, SKIP_CITIES, baseFor, distKm, esc, openingNL, dagNL, plusDagen, saleCardsHtml,
    fillLanding, statsHtml, ogLocaleFor, BASE_URL, schrijfPagina, winkelKaartjesHtml };
  const plek = bouwPlekPaginas(helpers, landingTemplate, plekData, listings);
  console.log(`  rendered plekpagina's: ${JSON.stringify(plek.telling)} (${plek.urls.length} in sitemap)`);

  const sm = buildSitemaps(listings, landingGroups, types, provPaginas, kringloop, oliebollen, plek.urls);
  writeFileSync(resolve(PROJECT_ROOT, 'sitemap.xml'), sm.nl);
  writeFileSync(resolve(PROJECT_ROOT, 'sitemap-be.xml'), sm.be);
  writeFileSync(resolve(PROJECT_ROOT, 'robots.txt'), buildRobotsTxt());
  console.log(`  wrote sitemap.xml (${sm.aantallen.nl}) + sitemap-be.xml (${sm.aantallen.be}) + robots.txt`);

  console.log('✓ Prerender complete');
}

main().catch(e => { console.error('Prerender failed:', e); process.exit(1); });
