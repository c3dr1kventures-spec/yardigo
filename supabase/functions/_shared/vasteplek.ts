// YardiGo – vaste plekken herkennen en doorsturen.
//
// De zoekers (webzoektocht, meukisleuk, verzamelsites, Telegram-affiches)
// zijn gebouwd voor eenmalige verkopen. Ze vinden ook vaste plekken: een
// kringloopwinkel, een antiek-/brocantezaak, een boerderijwinkel, een
// minibieb of een oliebollenkraam. Die horen niet in de wachtrij voor
// verkopen (dan komen ze als "rommelmarkt" op de kaart), maar in hun eigen
// laag:
//   kringloop / vintage / boerderijwinkel / automaat / minibieb / weggeefkast
//     → plek_meldingen (status 'controleren'; goedkeuren in /admin → Plekken,
//       de cron van plek-meldingen meldt ze in Telegram)
//   oliebollen → oliebollen_kramen (status 'controleren', bron 'aanmelding')
//
// De AI geeft zelf "vaste_plek" mee (parse-event, discover-events,
// import-meukisleuk). Zonder AI-oordeel (of als vangnet) kijkt herkenVastePlek
// naar titel en beschrijving, behoudend: zodra er iets van een markt, beurs of
// verkoopdag in staat, blijft het een verkoop.

export type VastePlek = 'kringloop' | 'vintage' | 'boerderijwinkel' | 'automaat' | 'minibieb' | 'weggeefkast' | 'oliebollen';
export const VASTE_PLEKKEN: VastePlek[] = ['kringloop', 'vintage', 'boerderijwinkel', 'automaat', 'minibieb', 'weggeefkast', 'oliebollen'];

export const LABEL: Record<VastePlek, string> = {
  kringloop: '♻️ Kringloopwinkel', vintage: '👗 Tweedehands/vintagewinkel', boerderijwinkel: '🚜 Van de boer',
  automaat: '🥚 Automaat', minibieb: '📚 Minibieb', weggeefkast: '🎁 Weggeefkast', oliebollen: '🍩 Oliebollenkraam',
};

// Tekstregel voor de AI-prompts.
export const VASTE_PLEK_UITLEG =
  'vaste_plek = null bij een eenmalige verkoop of markt op een datum (ook als een kringloop of winkel die organiseert). ' +
  'Beschrijft de bron GEEN verkoop op een datum maar een vaste winkel of plek met openingstijden, kies dan: ' +
  '"kringloop" (kringloopwinkel, ressourcerie, Sozialkaufhaus, tweedehands warenhuis), ' +
  '"vintage" (tweedehands-, vintage-, antiek- of brocantewinkel of -groothandel), ' +
  '"boerderijwinkel" (boerderijwinkel, Hofladen, verkoop aan huis van de boer), "automaat" (eier-/zuivel-/groenteautomaat), ' +
  '"minibieb" (minibieb, boekenkastje, Bücherschrank), "weggeefkast", ' +
  'of "oliebollen" (oliebollen-/smoutebollenkraam of oliebollenverkoop, ook met data).';

export function normVastePlek(v: unknown): VastePlek | null {
  const s = String(v ?? '').trim().toLowerCase();
  return (VASTE_PLEKKEN as string[]).includes(s) ? s as VastePlek : null;
}

const MARKT = /\b(markt|march[ée]|beurs|braderie|rommel|garage ?sale|garagesale|garageverkoop|tuinverkoop|opritverkoop|route|flohmarkt|brocante(?!\s*(?:winkel|zaak|groothandel|shop))|vide.?grenier|kofferbak|verkoopdag|verkoopactie|actiedag|open dag|uitverkoop|opruiming|veiling|fair|festival)/i;
const PATRONEN: Array<[VastePlek, RegExp]> = [
  ['oliebollen', /\b(oliebol|smoutebol|oliebollenkraam|oliebollenverkoop)/i],
  ['minibieb', /\b(minibieb|mini-bieb|boekenkastje|little free library|b[üu]cherschrank|boekenruilkast)/i],
  ['weggeefkast', /\b(weggeefkast|weggeefkastje|weggeefwinkel|give.?box)/i],
  ['automaat', /\b(eierautomaat|melkautomaat|zuivelautomaat|groenteautomaat|aardappelautomaat|verkoopautomaat)/i],
  ['boerderijwinkel', /\b(boerderijwinkel|hofladen|boerenwinkel|zelfpluk|streekwinkel)/i],
  ['kringloop', /\b(kringloop|ringloop|ressourcerie|sozialkaufhaus|gebrauchtwarenhaus|second.?hand.?kaufhaus|warenhuis)/i],
  ['vintage', /\b(tweedehandswinkel|vintagewinkel|vintage ?(?:shop|store|winkel)|second.?hand ?(?:shop|store|winkel)|antiekwinkel|antiekzaak|brocantewinkel|brocantezaak|groothandel|kinderkledingwinkel|tweedehands ?winkel)/i],
];

// Behoudend: alleen als er niets van een markt of verkoopmoment in staat.
// Oliebollen mag wel met data (een kraam staat er weken), maar niet als het
// een oliebollenactie op een rommelmarkt is.
export function herkenVastePlek(titel: unknown, beschrijving?: unknown): VastePlek | null {
  const t = String(titel ?? ''), b = String(beschrijving ?? '');
  for (const [soort, re] of PATRONEN) {
    if (!re.test(t) && !(soort !== 'oliebollen' && re.test(b) && !MARKT.test(b) && /\b(winkel|shop|zaak|laden|kast|bieb)\b/i.test(t))) continue;
    if (MARKT.test(t)) return null;
    return soort;
  }
  return null;
}

export interface PlekInfo {
  soort: VastePlek; naam: string | null; plaats: string | null; adres?: string | null; land?: string | null;
  website?: string | null; email?: string | null; openingstijden?: string | null; opmerking?: string | null;
  datum_van?: string | null; datum_tot?: string | null; lat?: number | null; lng?: number | null;
}

const kort = (x: unknown, n: number) => { const s = String(x ?? '').trim(); return s ? s.slice(0, n) : null; };
const datum = (x: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(x ?? '')) ? String(x) : null;
const sleutel = (x: unknown) => String(x ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// Zet een gevonden vaste plek in de juiste lijst. Geeft terug wat er gebeurde,
// zodat de aanroeper het kan melden. Dubbel (zelfde naam en plaats al bekend):
// niets doen.
export async function meldVastePlek(sb: any, p: PlekInfo): Promise<{ ok: boolean; dubbel?: boolean; waar?: string; fout?: string }> {
  const plaats = kort(p.plaats, 60);
  if (!plaats) return { ok: false, fout: 'geen plaats' };
  const naam = kort(p.naam, 80);
  const land = ['NL', 'BE', 'DE', 'LU', 'FR'].includes(String(p.land || '').toUpperCase()) ? String(p.land).toUpperCase() : 'NL';
  const opm = kort(['Gevonden door de bot', p.opmerking].filter(Boolean).join(' · '), 400);

  if (p.soort === 'oliebollen') {
    const al = await sb.from('oliebollen_kramen').select('id, naam').ilike('plaats', plaats).limit(50);
    if ((al.data || []).some((r: any) => naam && sleutel(r.naam) === sleutel(naam))) return { ok: true, dubbel: true, waar: 'oliebollen' };
    const ins = await sb.from('oliebollen_kramen').insert({
      naam, plaats, adres: kort(p.adres, 120), land, status: 'controleren', bron: 'aanmelding',
      website: kort(p.website, 300), contact_email: kort(p.email, 120), opmerking: opm,
      datum_van: datum(p.datum_van), datum_tot: datum(p.datum_tot) ?? datum(p.datum_van),
      latitude: p.lat ?? null, longitude: p.lng ?? null,
    });
    return ins.error ? { ok: false, fout: ins.error.message } : { ok: true, waar: 'oliebollen' };
  }

  // plek_meldingen kent 'winkel' voor de boerderijwinkel en geen aparte
  // vintage: die gaat als kringloop, met de soort in de opmerking.
  const pmSoort = p.soort === 'boerderijwinkel' ? 'winkel' : p.soort === 'vintage' ? 'kringloop' : p.soort;
  const k = sleutel(naam);
  if (k) {
    const [pm, w, o] = await Promise.all([
      sb.from('plek_meldingen').select('naam').ilike('plaats', plaats).limit(100),
      sb.from('winkels').select('naam').ilike('plaats', plaats).limit(200),
      sb.from('osm_plekken').select('naam').ilike('plaats', plaats).limit(200),
    ]);
    const bekend = [...(pm.data || []), ...(w.data || []), ...(o.data || [])].some((r: any) => {
      const s = sleutel(r.naam); return s && (s === k || (s.length >= 6 && (s.includes(k) || k.includes(s))));
    });
    if (bekend) return { ok: true, dubbel: true, waar: 'plekken' };
  }
  const ins = await sb.from('plek_meldingen').insert({
    soort: pmSoort, naam, plaats, adres: kort(p.adres, 120), land,
    openingstijden: kort(p.openingstijden, 200), website: kort(p.website, 300), contact_email: kort(p.email, 120),
    opmerking: kort([p.soort === 'vintage' ? 'Tweedehands/vintage' : null, opm].filter(Boolean).join(' · '), 400),
    latitude: p.lat ?? null, longitude: p.lng ?? null,
  });
  return ins.error ? { ok: false, fout: ins.error.message } : { ok: true, waar: 'plekken' };
}
