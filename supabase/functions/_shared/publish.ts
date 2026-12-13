import { bepaalSubtype, isParticulierSubtype } from './subtypes.ts';
import { toetsPlek, veiligeGeocode } from './locatie.ts';
// YardiGo – gedeelde publiceer-logica voor curated events
//
// Eén plek die bepaalt of een pending_event zonder menselijke blik live mag,
// en die het daadwerkelijk publiceert. Gebruikt door import-meukisleuk en
// telegram-bot (en later eventueel discover-events).
//
// Harde regels voor automatisch publiceren — álle moeten kloppen:
//   1. datum vandaag of later
//   2. coördinaten aanwezig
//   3. AI zegt: past bij YardiGo (tweedehands-markt, geen winkel/beurs voor nieuw)
//   4. geen particuliere verkoop (die gaan als 'tip' naar Telegram)
//   5. er is een contactweg: website/FB-pagina van de organisator of telefoon
//   6. titel aanwezig
//   7. type herkend (niet 'overig')
// En bij élke publicatie (ook handmatig): de pin moet in de opgegeven plaats
// liggen (_shared/locatie.ts). Zo niet en niet te herstellen → niet live.
// Dubbele events zijn vóór het aanmaken van de pending-rij al uitgefilterd.
//
// Bronvermelding: de verzamelsite (lead) komt NOOIT in de listing. Alleen de
// website van de organisator, of niets.

export interface PendingLike {
  id: number;
  title: string | null;
  description: string | null;
  event_subtype: string | null;
  date_start: string | null;
  date_end: string | null;
  time_start: string | null;
  time_end: string | null;
  city: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  organizer_name: string | null;
  organizer_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  is_private_seller: boolean | null;
  poster_url?: string | null;
  raw_ai_response?: any;
  lead_source_url?: string | null;
}

// Afgelast/verplaatst in titel of tekst: nooit automatisch live.
const AFGELAST = /(geannuleerd|afgelast|gaat niet door|verplaatst|abgesagt|f[äa]llt aus|annul[ée])/i;

function heeftContactweg(p: PendingLike): boolean {
  return !!(p.organizer_url || p.contact_phone || p.contact_email);
}

export interface AutoCheck {
  ok: boolean;
  redenen: string[];
  checked_at: string;
}

export function autoCheck(p: PendingLike, pastBijYardigo: boolean): AutoCheck {
  const redenen: string[] = [];
  const today = new Date().toISOString().slice(0, 10);
  if (!p.title || !p.title.trim())                      redenen.push('geen titel');
  if (!p.date_start || p.date_start < today)            redenen.push('datum ontbreekt of voorbij');
  if (p.latitude == null || p.longitude == null)        redenen.push('geen coördinaten');
  if (!pastBijYardigo)                                  redenen.push('past niet bij YardiGo');
  if (!p.event_subtype || p.event_subtype === 'overig') redenen.push('type onduidelijk');
  if (p.is_private_seller === true)                     redenen.push('particuliere verkoop');
  if (p.is_private_seller == null)                      redenen.push('onbekend of particulier');
  if (AFGELAST.test(`${p.title || ''} ${p.description || ''}`)) redenen.push('mogelijk afgelast');
  // Zonder contactweg mag het alleen als het van een verzamelsite komt (lead):
  // daar werd 89% van goedgekeurd (okt–nov 2026). publishPending doet dan
  // nog een extra plaats- en dubbel-controle voordat het automatisch live gaat.
  if (!heeftContactweg(p) && !p.lead_source_url) redenen.push('geen contactweg');
  return { ok: redenen.length === 0, redenen, checked_at: new Date().toISOString() };
}

// Eerste admin-profiel als eigenaar/curator van automatisch geplaatste
// listings. De listing-triggers laten admins onbeperkt plaatsen.
let curatorCache: string | null = null;
export async function curatorId(sb: any): Promise<string | null> {
  if (curatorCache) return curatorCache;
  const r = await sb.from('profiles').select('id').eq('is_admin', true).limit(1).maybeSingle();
  curatorCache = r.data?.id ?? null;
  return curatorCache;
}

// Zet een pending_event om in een actieve listing + contactrij.
// Geeft het listing-id terug, of gooit een Error.
// Overdekt of buiten (13 dec 2026): eerst wat de AI van de affiche las
// (parse_event.locatie, of kenmerk "binnen"), anders duidelijke woorden in
// titel, tekst en adres. Twijfel = null; liever niets dan een verkeerd label.
const LT_BEIDE = /binnen[- ]\s*(en|&)\s*buiten|deels overdekt|overdekt(e)? en buiten/i;
const LT_BINNEN = /\b(overdekt\w*|indoor|binnenmarkt|onder één dak|evenementenhal|beurshal|expohal|markthal|fabriekshal|in (het |de |een )?(hal|hallen|zaal|kerk|kas|schuur|stal|kantine|aula|gymzaal|cafetaria|sporthal|dorpshuis|buurthuis|wijkcentrum|wijkhuis|gemeenschapshuis|cultureel centrum|mfc|mfr|huis van de wijk))/i;
const LT_BUITEN = /\b(op (het|de) (\w+)?plein|op de (grote )?markt|marktplein|openlucht|buitenlucht|buitenmarkt|in het park|op straat|in de straten|in (het|de) (centrum|binnenstad)|chalets|kasteeltuin|openluchtmuseum)/i;
export async function locatieType(sb: any, p: PendingLike): Promise<'binnen' | 'buiten' | 'beide' | null> {
  let ai = p.raw_ai_response?.parse_event;
  if (ai === undefined && p.id) {
    const r = await sb.from('pending_events').select('l:raw_ai_response->parse_event->>locatie, k:raw_ai_response->parse_event->>kenmerk').eq('id', p.id).maybeSingle();
    ai = r.data ? { locatie: r.data.l, kenmerk: r.data.k } : null;
  }
  if (ai && ['binnen', 'buiten', 'beide'].includes(ai.locatie)) return ai.locatie;
  if (ai && ai.kenmerk === 'binnen') return 'binnen';
  const t = [p.title, p.description, p.address].filter(Boolean).join(' ');
  if (LT_BEIDE.test(t)) return 'beide';
  const bi = LT_BINNEN.test(t), bu = LT_BUITEN.test(t);
  return bi && !bu ? 'binnen' : bu && !bi ? 'buiten' : null;
}

export async function publishPending(sb: any, p: PendingLike, reviewer: string | null, autoInfo: AutoCheck | null): Promise<string> {
  const curator = await curatorId(sb);
  if (!curator) throw new Error('geen admin-profiel gevonden als curator');

  // Automatisch zonder contactweg (alleen lead van een verzamelsite): eerst
  // zeker weten dat de plaats bekend is en het event nog niet live staat.
  if (!reviewer && autoInfo && !heeftContactweg(p)) {
    const extra: string[] = [];
    if (p.latitude == null || p.longitude == null) extra.push('geen coördinaten');
    else {
      const t = await toetsPlek(sb, { lat: p.latitude, lng: p.longitude }, p.city);
      if (t.status !== 'ok') extra.push(t.status === 'afwijkend' ? 'pin ligt niet in de plaats' : 'plaats onbekend (buiten NL/BE/DE?)');
      const d = await sb.from('listings').select('id', { count: 'exact', head: true })
        .eq('date_start', p.date_start).in('status', ['active', 'published'])
        .gte('latitude', p.latitude - 0.009).lte('latitude', p.latitude + 0.009)
        .gte('longitude', p.longitude - 0.014).lte('longitude', p.longitude + 0.014);
      if (d.count) extra.push('mogelijk dubbel met live listing');
    }
    if (extra.length) {
      const check = { ok: false, redenen: [...autoInfo.redenen, ...extra], checked_at: new Date().toISOString() };
      if (p.id) await sb.from('pending_events').update({ auto_check: check }).eq('id', p.id);
      throw new Error('niet automatisch: ' + extra.join(', '));
    }
  }

  // Ligt de pin in de opgegeven plaats? Anders eerst veilig herstellen.
  let lat = p.latitude, lng = p.longitude;
  let plek = lat != null && lng != null ? await toetsPlek(sb, { lat, lng }, p.city) : null;
  let locatieStatus: string | null = plek?.status === 'ok' ? 'ok' : null;   // onbekend/storing: de uurcontrole kijkt later
  if (plek?.status === 'afwijkend') {
    const v = await veiligeGeocode(sb, p.address, p.city);
    if (!v || v.bij_benadering) {
      throw new Error(`locatie klopt niet: de pin ligt ${plek.km} km van ${p.city}. Zet de pin goed en probeer opnieuw.`);
    }
    lat = v.lat; lng = v.lng;
    plek = await toetsPlek(sb, { lat, lng }, p.city);
    locatieStatus = 'hersteld';
    await sb.from('pending_events').update({ latitude: lat, longitude: lng }).eq('id', p.id);
  }

  // Particuliere verkoop (thuisadres): categorie garagesale, zodat de kaart
  // de pin verschuift en het adres pas 24 uur vooraf toont (listing_is_private).
  let subtype = bepaalSubtype(p.event_subtype, null, p.title);
  if (subtype === 'overig' && p.event_subtype !== 'overig') subtype = 'rommelmarkt';
  const prive = p.is_private_seller === true || isParticulierSubtype(subtype);
  // Particulier = altijd opritverkoop (amber pin), tenzij het een route is.
  if (prive && subtype !== 'rommelroute' && subtype !== 'buurtverkoop') subtype = 'opritverkoop';
  const payload = {
    placed_by:           'yardigo',
    status:              'active',
    confirmation_status: 'confirmed',
    category:            prive ? 'garagesale' : 'rommelmarkt',
    event_subtype:       subtype,
    title:               p.title,
    description:         p.description,
    city:                p.city,
    address:             p.address || p.city || '—',
    date_start:          p.date_start,
    date_end:            p.date_end,
    time_start:          p.time_start,
    time_end:            p.time_end,
    latitude:            lat,
    longitude:           lng,
    ...(locatieStatus ? { locatie_status: locatieStatus, locatie_afwijking_km: plek?.km ?? null, locatie_check_at: new Date().toISOString() } : {}),
    source_url:          p.organizer_url || null,
    source_label:        p.organizer_name || null,
    address_reveal_mode: prive ? 'day_before' : 'instant',
    images:              p.poster_url ? [p.poster_url] : [],
    user_id:             curator,
    curator_user_id:     reviewer || curator,
    locatie_type:        await locatieType(sb, p).catch(() => null),
  };
  const ins = await sb.from('listings').insert(payload).select('id').single();
  if (ins.error) throw new Error('listing insert: ' + ins.error.message);
  const listingId = ins.data.id as string;

  if (p.organizer_url || p.contact_phone || p.contact_email || p.organizer_name) {
    const c = await sb.from('listing_contacts').upsert({
      listing_id:     listingId,
      organizer_name: p.organizer_name,
      website_url:    p.organizer_url,
      email:          p.contact_email,
      phone:          p.contact_phone,
    }, { onConflict: 'listing_id' });
    if (c.error) throw new Error('contact insert: ' + c.error.message);
  }

  const up = await sb.from('pending_events').update({
    status:              'goedgekeurd',
    reviewer_user_id:    reviewer,
    reviewed_at:         new Date().toISOString(),
    approved_listing_id: listingId,
    review_notes:        reviewer ? null : 'automatisch gepubliceerd',
    ...(autoInfo ? { auto_check: autoInfo } : {}),
  }).eq('id', p.id);
  if (up.error) throw new Error('pending update: ' + up.error.message);

  return listingId;
}
