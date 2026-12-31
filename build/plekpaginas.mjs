// Pagina's voor de vaste OSM-plekken (PLAN-winterlagen.md, fase 2 t/m 5):
//   /weekmarkt/<plaats>        vanaf 1 markt, plus /weekmarkt/, /weekmarkt/vandaag en een pagina per dag
//   /boerderijwinkel/<plaats>  vanaf 2 plekken (winkels + losse automaten)
//   /minibieb/<plaats>         vanaf 3 kastjes (minibiebs + weggeefkastjes)
//   /vintage/<plaats>          vanaf 2 vintagewinkels (uit winkels)
// Onder de drempel: geen pagina, wel op de kaart en in "ook binnen 10 km"
// van de dichtstbijzijnde pagina (spelregel 6).
//
// De hulpfuncties van prerender.mjs komen binnen via `h`, zodat er geen
// kringverwijzing ontstaat.

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const AANBOD_NL = {
  eieren: 'eieren', melk: 'melk', kaas: 'kaas', vlees: 'vlees', aardappelen: 'aardappelen', groente: 'groente',
  fruit: 'fruit', aardbeien: 'aardbeien', honing: 'honing', bloemen: 'bloemen', planten: 'planten', brandhout: 'brandhout',
};
const AUTOMAAT_TITEL = {
  eieren: 'Eierautomaat', melk: 'Melkautomaat', kaas: 'Kaasautomaat', vlees: 'Vleesautomaat', aardappelen: 'Aardappelautomaat',
  groente: 'Groenteautomaat', fruit: 'Fruitautomaat', aardbeien: 'Aardbeienautomaat', honing: 'Honingautomaat',
  bloemen: 'Bloemenautomaat', planten: 'Plantenautomaat', brandhout: 'Brandhoutautomaat',
};
const OSM_BRON = '<p style="font-size:13px;color:var(--d-zacht,#55625A)">Gegevens: © OpenStreetMap-bijdragers (ODbL). Klopt er iets niet? Pas het aan op openstreetmap.org.</p>';

export const PLEK_MIN = { weekmarkt: 1, boerderijwinkel: 2, minibieb: 3, vintage: 2 };
const PLEK_KM = 10;

// ── Titels en teksten ────────────────────────────────────────────────
function hoofdletter(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
export function plekTitel(p) {
  if (p.naam) return p.naam;
  if (p.soort === 'markt') return `Weekmarkt ${p.plaats || ''}`.trim();
  if (p.soort === 'automaat') {
    const t = AUTOMAAT_TITEL[(p.aanbod || [])[0]] || 'Boerenautomaat';
    return p.operator ? `${t} van ${p.operator}` : t;
  }
  if (p.soort === 'winkel') return p.operator || 'Boerderijwinkel';
  if (p.soort === 'minibieb') return p.straat ? `Minibieb ${p.straat}` : `Minibieb in ${p.plaats || 'de buurt'}`;
  if (p.soort === 'weggeefkast') return p.straat ? `Weggeefkastje ${p.straat}` : `Weggeefkastje in ${p.plaats || 'de buurt'}`;
  return 'Plek';
}
export function marktdagenNL(p) {
  if (!p.leesbaar || !p.marktdagen || !p.marktdagen.length) return p.openingstijden || '';
  const volgorde = [1, 2, 3, 4, 5, 6, 0].filter(d => p.marktdagen.includes(d));
  return volgorde.map(d => `${DAGEN[d]} ${String((p.tijden || {})[d] || '').replace(/-/g, '–').replace(/,/g, ', ')}`.trim()).join(', ');
}
function aanbodTekst(lijst) { return (lijst || []).map(a => AANBOD_NL[a] || a).join(', '); }

// ── Groeperen per plaats (zoals buildKringloopGroepen) ─────────────────
export function groepeer(h, items, min) {
  const groepen = new Map();
  for (const p of items) {
    let plaats = String(p.plaats || '').replace(/^(Gemeente|Commune de|Stad|Ville de) /i, '');
    if (h.PLAATS_ALIAS[h.slugify(plaats)]) plaats = h.PLAATS_ALIAS[h.slugify(plaats)];
    p.plaats = plaats;
    const slug = h.slugify(plaats);
    if (!slug || slug.length < 3 || h.SKIP_CITIES.has(slug)) continue;
    if (!groepen.has(slug)) groepen.set(slug, { slug, plaats, eigen: [], tel: {} });
    const g = groepen.get(slug);
    g.eigen.push(p);
    g.tel[p.land] = (g.tel[p.land] || 0) + 1;
  }
  for (const [slug, g] of groepen) {
    if (g.eigen.length < min) { groepen.delete(slug); continue; }
    g.land = Object.keys(g.tel).sort((a, b) => g.tel[b] - g.tel[a])[0] === 'be' ? 'be' : 'nl';
    g.base = h.baseFor(g.land);
    g.center = { lat: g.eigen.reduce((t, p) => t + p.lat, 0) / g.eigen.length, lng: g.eigen.reduce((t, p) => t + p.lng, 0) / g.eigen.length };
    const ids = new Set(g.eigen.map(p => p.id));
    g.omgeving = items.filter(p => !ids.has(p.id) && h.distKm(g.center, p) <= PLEK_KM)
      .map(p => ({ ...p, km: h.distKm(g.center, p) })).sort((a, b) => a.km - b.km).slice(0, 12);
  }
  return groepen;
}

// ── Kaartjes ──────────────────────────────────────────────────────────
function plekKaartjes(h, lijst, metKm, automatenBij) {
  let html = '<div class="sale-grid">';
  for (const p of lijst) {
    const adres = [[p.straat, p.huisnummer].filter(Boolean).join(' '), p.plaats].filter(Boolean).join(', ');
    let soort = { markt: 'Weekmarkt', winkel: 'Boerderijwinkel', automaat: 'Automaat', minibieb: 'Minibieb', weggeefkast: 'Weggeefkastje' }[p.soort] || '';
    if (p.biologisch) soort += ', biologisch';
    const regels = [];
    if (p.soort === 'markt') { const d = marktdagenNL(p); if (d) regels.push(`Markt: ${d}`); }
    else if (p.openingstijden) regels.push(`Open: ${h.openingNL(p.openingstijden)}`);
    if (p.aanbod && p.aanbod.length) regels.push(`Te koop: ${aanbodTekst(p.aanbod)}`);
    const bij = automatenBij ? automatenBij.get(p.id) : null;
    if (bij && bij.length) regels.push(`Ook een automaat: ${aanbodTekst([...new Set(bij.flatMap(a => a.aanbod || []))])}`);
    if (p.soort === 'minibieb') regels.push('Neem een boek, breng een boek.');
    if (p.soort === 'weggeefkast') regels.push('Neem wat je nodig hebt, geef wat je over hebt.');
    html += `<div class="sale-card" data-soort="winkel">
        <span class="sc-date">${h.esc(soort)}${metKm ? `, ${p.km.toFixed(0)} km` : ''}</span>
        <span class="sc-title">${h.esc(plekTitel(p))}</span>
        ${adres ? `<span class="sc-loc">${h.esc(adres)}</span>` : ''}
        ${regels.map(r => `<span class="sc-loc">${h.esc(r)}</span>`).join('')}
        ${p.website && /^https?:\/\//.test(p.website) ? `<span class="sc-loc"><a href="${h.esc(p.website)}" rel="nofollow noopener" target="_blank">Website</a></span>` : ''}
      </div>`;
  }
  return html + '</div>';
}

// ── Instellingen per paginasoort ─────────────────────────────────────
const SOORTEN = {
  weekmarkt: {
    pad: 'weekmarkt', meervoud: 'Weekmarkten', enkel: 'weekmarkt', emoji: '🧺', ldType: 'Place',
    titel: g => g.eigen.length === 1 ? `Weekmarkt ${g.plaats}: marktdag en tijden` : `Weekmarkten in ${g.plaats}: marktdagen en tijden`,
    h1: g => g.eigen.length === 1 ? `Weekmarkt ${g.plaats}` : `Weekmarkten in ${g.plaats}`,
    intro: (g, n) => `Op welke dag is de markt in ${g.plaats}? Hier ${n === 1 ? 'staat de weekmarkt' : `staan alle ${n} weekmarkten`} met marktdag, tijden en plek. Combineer het met een garagesale of rommelmarkt in de buurt.`,
    meta: (g, n) => `Weekmarkt ${g.plaats}: ${n === 1 ? 'marktdag' : `${n} markten met marktdagen`}, tijden en plek op de kaart, plus garagesales en rommelmarkten in de buurt.`,
    indexIntro: 'Vaste weekmarkten in Nederland en België, met marktdag, tijden en plek. Kies je plaats, of kijk welke markten er vandaag zijn.',
  },
  boerderijwinkel: {
    pad: 'boerderijwinkel', meervoud: 'Boerderijwinkels', enkel: 'boerderijwinkel', emoji: '🥚', ldType: 'Store',
    titel: g => g.automaten ? `Boerderijwinkels en automaten in ${g.plaats}` : `Boerderijwinkels in ${g.plaats}`,
    h1: g => g.automaten ? `Boerderijwinkels en automaten in ${g.plaats}` : `Boerderijwinkels in ${g.plaats}`,
    intro: (g, n) => `Rechtstreeks van de boer in ${g.plaats}: ${n} boerderijwinkels en automaten met eieren, melk, kaas, aardappelen en meer. Met adres, openingstijden en wat er te koop is.`,
    meta: (g, n) => `${n} boerderijwinkels en boerenautomaten in ${g.plaats}: eieren, melk, kaas, groente en meer, met adres en openingstijden.`,
    indexIntro: 'Boerderijwinkels en automaten met eieren, melk, kaas en groente in Nederland en België. Kies je plaats.',
  },
  minibieb: {
    pad: 'minibieb', meervoud: 'Minibiebs', enkel: 'minibieb', emoji: '📚', ldType: 'Place',
    titel: g => `Minibiebs en weggeefkastjes in ${g.plaats}`,
    h1: g => `Minibiebs in ${g.plaats}`,
    intro: (g, n) => `${n} minibiebs en weggeefkastjes in ${g.plaats}. Neem een boek, breng een boek. Bekijk ze op de kaart en zet ze in je route.`,
    meta: (g, n) => `${n} minibiebs en weggeefkastjes in ${g.plaats} op de kaart. Neem een boek, breng een boek.`,
    indexIntro: 'Minibiebs en weggeefkastjes in Nederland en België. Kies je plaats en zie ze op de kaart.',
  },
  vintage: {
    pad: 'vintage', meervoud: 'Vintagewinkels', enkel: 'vintagewinkel', emoji: '👗', ldType: 'ClothingStore',
    titel: g => `Vintagewinkels in ${g.plaats}: tweedehands kleding`,
    h1: g => `Vintagewinkels in ${g.plaats}`,
    intro: (g, n) => `${n} vintage- en tweedehandskledingwinkels in ${g.plaats} met adres en openingstijden. Combineer ze met kringloopwinkels en een garagesale in de buurt.`,
    meta: (g, n) => `${n} vintagewinkels en tweedehands kleding in ${g.plaats}, met adres en openingstijden.`,
    indexIntro: 'Vintagewinkels en tweedehands kleding in Nederland en België, met adres en openingstijden. Kies je plaats.',
  },
};

function plaatsPagina(h, template, s, g, groepen, listings, kaartjes) {
  const canonical = `${g.base}/${s.pad}/${g.slug}`;
  const vandaag = h.dagNL(), tot = h.plusDagen(vandaag, 14);
  const verkopen = listings.filter(l => l.date >= vandaag && l.date <= tot && l.lat && h.distKm(g.center, l) <= 15)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const buren = [...groepen.values()].filter(o => o.slug !== g.slug && h.distKm(g.center, o.center) < 40)
    .map(o => ({ o, d: h.distKm(g.center, o.center) })).sort((a, b) => a.d - b.d).slice(0, 12);
  const n = g.eigen.length;
  let extra = '';
  if (g.omgeving.length) extra += `<section><h2>Ook binnen ${PLEK_KM} km van ${h.esc(g.plaats)}</h2>${kaartjes(g.omgeving, true)}</section>`;
  if (verkopen.length) extra += `<section><h2>Maak er een dag van: verkopen in de buurt</h2><p>Garagesales, rommelroutes en rommelmarkten binnen 15 km in de komende twee weken.</p>${h.saleCardsHtml(verkopen, g.plaats)}</section>`;
  extra += `<p><a href="/kaart?laag=${s.pad === 'boerderijwinkel' ? 'boer' : s.pad === 'minibieb' ? 'ruilkast' : s.pad === 'vintage' ? 'kringloop' : s.pad}">Bekijk op de kaart</a> · <a href="/plek-aanmelden?soort=${{ weekmarkt: 'markt', boerderijwinkel: 'winkel', minibieb: 'minibieb', vintage: 'vintage' }[s.pad] || ''}">Mis je een plek? Meld hem aan</a></p>`;
  extra += OSM_BRON;
  const nearbyHtml = buren.length
    ? `<section><h2>${s.meervoud} in andere plaatsen in de buurt</h2><div class="nearby-grid">`
      + buren.map(({ o, d }) => `<a class="nearby-link" href="/${s.pad}/${o.slug}">${h.esc(o.plaats)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${d.toFixed(0)} km)</span></a>`).join('')
      + '</div></section>'
    : '';
  return h.fillLanding(template, {
    titleTag: s.titel(g), indexeren: true, ogLocale: h.ogLocaleFor(g.land),
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/${s.pad}/">${s.meervoud}</a> › ${h.esc(g.plaats)}`,
    statsHtml: h.statsHtml([
      `${s.emoji} <strong>${n}</strong> in ${h.esc(g.plaats)}`,
      `📍 <strong>${g.omgeving.length}</strong> binnen ${PLEK_KM} km`,
      verkopen.length ? `📅 <strong>${verkopen.length}</strong> verkopen in de buurt` : '🆓 Gratis te bekijken',
    ]),
    listTitle: s.h1(g), listHtml: kaartjes(g.eigen, false),
    extraHtml: extra, nearbyHtml, labelSingular: 'garagesale',
    h1: s.h1(g), intro: s.intro(g, n), metaDesc: s.meta(g, n), canonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: g.base + '/' },
          { '@type': 'ListItem', position: 2, name: s.meervoud, item: `${h.BASE_URL}/${s.pad}/` },
          { '@type': 'ListItem', position: 3, name: g.plaats, item: canonical },
        ] },
        { '@type': 'ItemList', name: s.h1(g), itemListElement: g.eigen.slice(0, 20).map((p, i) => ({
          '@type': 'ListItem', position: i + 1,
          item: {
            '@type': s.ldType, name: p.naam || plekTitel(p),
            address: { '@type': 'PostalAddress', streetAddress: [p.straat, p.huisnummer].filter(Boolean).join(' ') || undefined, addressLocality: p.plaats || undefined, addressCountry: (p.land || 'nl').toUpperCase() },
            geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
            ...(p.openingstijden && p.soort !== 'minibieb' && p.soort !== 'weggeefkast' ? { openingHours: p.openingstijden } : {}),
            ...(p.website && /^https?:\/\//.test(p.website) ? { url: p.website } : {}),
          },
        })) },
      ],
    },
  });
}

function indexPagina(h, template, s, groepen, totaal, extraBoven = '') {
  const lijst = [...groepen.values()].sort((a, b) => b.eigen.length - a.eigen.length || a.plaats.localeCompare(b.plaats));
  const links = '<div class="nearby-grid">' + lijst.map(g => `<a class="nearby-link" href="/${s.pad}/${g.slug}">${h.esc(g.plaats)} <span style="color:#9A8E82;font-weight:500;font-size:11px">(${g.eigen.length})</span></a>`).join('') + '</div>';
  return h.fillLanding(template, {
    titleTag: `${s.meervoud} per plaats in Nederland en België`, indexeren: true, ogLocale: 'nl_NL',
    breadcrumbHtml: `<a href="/">Home</a> › ${s.meervoud}`,
    statsHtml: h.statsHtml([`${s.emoji} <strong>${totaal}</strong> op de kaart`, `📍 <strong>${lijst.length}</strong> plaatsen met een pagina`, '🆓 Gratis te bekijken']),
    listTitle: 'Kies een plaats', listHtml: links,
    extraHtml: extraBoven + OSM_BRON, nearbyHtml: '', labelSingular: 'garagesale',
    h1: `${s.meervoud} per plaats`, intro: s.indexIntro,
    metaDesc: `${totaal} ${s.meervoud.toLowerCase()} in Nederland en België, ${lijst.length} plaatsen met een eigen pagina.`,
    canonical: `${h.BASE_URL}/${s.pad}/`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: h.BASE_URL + '/' },
      { '@type': 'ListItem', position: 2, name: s.meervoud, item: `${h.BASE_URL}/${s.pad}/` },
    ] },
  });
}

// Weekmarkten op één dag (vandaag of een vaste weekdag).
function dagPagina(h, template, markten, dag, slug, isVandaag) {
  const s = SOORTEN.weekmarkt;
  const opDag = markten.filter(p => p.leesbaar && (p.marktdagen || []).includes(dag))
    .sort((a, b) => (a.plaats || '').localeCompare(b.plaats || ''));
  const naam = isVandaag ? `vandaag (${DAGEN[dag]})` : `op ${DAGEN[dag]}`;
  const dagLinks = '<section><h2>Andere dagen</h2><div class="nearby-grid">'
    + [1, 2, 3, 4, 5, 6, 0].map(d => `<a class="nearby-link" href="/weekmarkt/${DAGEN[d]}">${hoofdletter(DAGEN[d])}</a>`).join('') + '</div></section>';
  return h.fillLanding(template, {
    titleTag: isVandaag ? 'Weekmarkt vandaag: welke markten zijn er vandaag?' : `Weekmarkt op ${DAGEN[dag]}: alle ${DAGEN[dag]}markten`,
    indexeren: opDag.length > 0, ogLocale: 'nl_NL',
    breadcrumbHtml: `<a href="/">Home</a> › <a href="/weekmarkt/">Weekmarkten</a> › ${hoofdletter(isVandaag ? 'vandaag' : DAGEN[dag])}`,
    statsHtml: h.statsHtml([`${s.emoji} <strong>${opDag.length}</strong> markten ${h.esc(naam)}`, '🆓 Gratis te bekijken']),
    listTitle: `Weekmarkten ${naam}`,
    listHtml: opDag.length ? plekKaartjes(h, opDag, false) : '<p>Voor deze dag zijn nog geen markten bekend.</p>',
    extraHtml: dagLinks + OSM_BRON, nearbyHtml: '', labelSingular: 'garagesale',
    h1: `Weekmarkten ${naam}`,
    intro: `Welke weekmarkten zijn er ${naam}? ${opDag.length} markten in Nederland en België, met tijden en plek.`,
    metaDesc: `${opDag.length} weekmarkten ${naam} in Nederland en België, met tijden en plek op de kaart.`,
    canonical: `${h.BASE_URL}/weekmarkt/${slug}`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: h.BASE_URL + '/' },
      { '@type': 'ListItem', position: 2, name: 'Weekmarkten', item: `${h.BASE_URL}/weekmarkt/` },
      { '@type': 'ListItem', position: 3, name: hoofdletter(isVandaag ? 'vandaag' : DAGEN[dag]), item: `${h.BASE_URL}/weekmarkt/${slug}` },
    ] },
  });
}

// ── Alles bouwen ─────────────────────────────────────────────────────
// data: { weekmarkt: [...], boer: [...], ruilkast: [...], winkels: [...] } (rijen met lat/lng)
// Geeft de sitemap-regels terug: [{ base, loc, changefreq, priority }].
export function bouwPlekPaginas(h, template, data, listings) {
  const urls = [];
  const vandaag = h.dagNL();
  const telling = {};
  const zet = (pad, html, base = h.BASE_URL, changefreq = 'weekly', priority = '0.6', indexeren = true) => {
    h.schrijfPagina(pad, html);
    if (indexeren) urls.push({ base, loc: `${base}/${pad}`, changefreq, priority });
  };

  if (data.weekmarkt && data.weekmarkt.length) {
    const s = SOORTEN.weekmarkt;
    const groepen = groepeer(h, data.weekmarkt, PLEK_MIN.weekmarkt);
    const kaartjes = (l, km) => plekKaartjes(h, l, km);
    for (const [, g] of groepen) zet(`weekmarkt/${g.slug}`, plaatsPagina(h, template, s, g, groepen, listings, kaartjes), g.base);
    const dagLinks = '<section><h2>Markten per dag</h2><div class="nearby-grid"><a class="nearby-link" href="/weekmarkt/vandaag">Vandaag</a>'
      + [1, 2, 3, 4, 5, 6, 0].map(d => `<a class="nearby-link" href="/weekmarkt/${DAGEN[d]}">${hoofdletter(DAGEN[d])}</a>`).join('') + '</div></section>';
    zet('weekmarkt', indexPagina(h, template, s, groepen, data.weekmarkt.length, dagLinks), h.BASE_URL, 'weekly', '0.7');
    const vandaagDag = new Date(vandaag + 'T12:00:00Z').getUTCDay();
    zet('weekmarkt/vandaag', dagPagina(h, template, data.weekmarkt, vandaagDag, 'vandaag', true), h.BASE_URL, 'daily', '0.7');
    for (let d = 0; d < 7; d++) zet(`weekmarkt/${DAGEN[d]}`, dagPagina(h, template, data.weekmarkt, d, DAGEN[d], false), h.BASE_URL, 'weekly', '0.6');
    telling.weekmarkt = groepen.size;
  }

  if (data.boer && data.boer.length) {
    const s = SOORTEN.boerderijwinkel;
    // Automaat bij een winkel (< 100 m): geen eigen kaartje, wel genoemd bij die winkel.
    const automatenBij = new Map();
    for (const p of data.boer) if (p.bij_plek_id) {
      const k = 'p' + p.bij_plek_id;
      if (!automatenBij.has(k)) automatenBij.set(k, []);
      automatenBij.get(k).push(p);
    }
    const los = data.boer.filter(p => !p.bij_plek_id);
    const groepen = groepeer(h, los, PLEK_MIN.boerderijwinkel);
    // Alleen automaten (vaak twee van dezelfde eigenaar) is geen boerderijwinkelpagina.
    for (const [slug, g] of groepen) if (!g.eigen.some(p => p.soort === 'winkel')) groepen.delete(slug);
    for (const [, g] of groepen) g.automaten = g.eigen.some(p => p.soort === 'automaat');
    const kaartjes = (l, km) => plekKaartjes(h, l, km, automatenBij);
    for (const [, g] of groepen) zet(`boerderijwinkel/${g.slug}`, plaatsPagina(h, template, s, g, groepen, listings, kaartjes), g.base);
    zet('boerderijwinkel', indexPagina(h, template, s, groepen, los.length), h.BASE_URL, 'weekly', '0.7');
    telling.boerderijwinkel = groepen.size;
  }

  if (data.ruilkast && data.ruilkast.length) {
    const s = SOORTEN.minibieb;
    const groepen = groepeer(h, data.ruilkast, PLEK_MIN.minibieb);
    // Minibiebs eerst, daarna weggeefkastjes.
    for (const [, g] of groepen) g.eigen.sort((a, b) => (a.soort === b.soort ? 0 : a.soort === 'minibieb' ? -1 : 1) || plekTitel(a).localeCompare(plekTitel(b)));
    const kaartjes = (l, km) => plekKaartjes(h, l, km);
    for (const [, g] of groepen) zet(`minibieb/${g.slug}`, plaatsPagina(h, template, s, g, groepen, listings, kaartjes), g.base);
    zet('minibieb', indexPagina(h, template, s, groepen, data.ruilkast.length), h.BASE_URL, 'weekly', '0.7');
    telling.minibieb = groepen.size;
  }

  if (data.winkels && data.winkels.length) {
    const s = SOORTEN.vintage;
    const vintage = data.winkels.filter(w => w.soort === 'vintage').map(w => ({ ...w }));
    if (vintage.length) {
      const groepen = groepeer(h, vintage, PLEK_MIN.vintage);
      const kaartjes = (l, km) => h.winkelKaartjesHtml(l, km);
      for (const [, g] of groepen) zet(`vintage/${g.slug}`, plaatsPagina(h, template, s, g, groepen, listings, kaartjes), g.base);
      zet('vintage', indexPagina(h, template, s, groepen, vintage.length), h.BASE_URL, 'weekly', '0.7');
      telling.vintage = groepen.size;
    }
  }
  return { urls, telling };
}
