// Soort + subcategorie van een verkoop, gedeeld door telegram-bot,
// discover-events, import-meukisleuk en publish.
//
// Vier soorten (kleur op de kaart):
//   opritverkoop             → amber, particulier (adres pas 24u vooraf)
//   rommelroute/buurtverkoop → oranje
//   beurzen                  → paars, subcategorie uit BEURS_SUBTYPES
//   markten (alle overige)   → groen, met subcategorie hieronder
// Een beurs is in de database gewoon een markt (category rommelmarkt); de
// soort volgt uit event_subtype. Moet gelijk lopen met YG_SUBTYPES/YG_BEURZEN
// in app.html en BEURZEN in site/kaart.js.

export const MARKT_SUBTYPES = [
  'rommelmarkt', 'vlooienmarkt', 'snuffelmarkt', 'jaarmarkt', 'kofferbak', 'boekenmarkt',
  'antiekmarkt', 'kerstmarkt', 'braderie',
];
export const BEURS_SUBTYPES = [
  'verzamelbeurs', 'kaartenbeurs', 'platenbeurs', 'speelgoedbeurs', 'modeltreinbeurs', 'postzegelbeurs',
  'stripbeurs', 'hobbybeurs', 'antiekbeurs', 'mineralenbeurs', 'kinderbeurs', 'kledingbeurs', 'gamebeurs', 'beurs',
];
export const isBeursSubtype = (st: string | null | undefined) => BEURS_SUBTYPES.includes(String(st || '').toLowerCase());
export const SUBTYPES = new Set([...MARKT_SUBTYPES, ...BEURS_SUBTYPES, 'opritverkoop', 'rommelroute', 'buurtverkoop', 'overig']);

// Uitleg voor AI-prompts.
export const SUBCATEGORIE_UITLEG =
  'subcategorie (alleen bij een markt of beurs, anders null): bij een markt één van ' + MARKT_SUBTYPES.join(', ') +
  '; bij een beurs (meestal binnen, vaak met entree, voor een bepaald soort spullen of verzamelaars) één van ' + BEURS_SUBTYPES.join(', ') + '. ' +
  'snuffelmarkt/vlooienmarkt/jaarmarkt alleen als de bron dat woord gebruikt; kofferbak = kofferbakverkoop/carboot. ' +
  'Beurzen: verzamelbeurs = algemene verzamelaarsbeurs; kaartenbeurs = Pokémon, Magic, Yu-Gi-Oh, ruilkaarten, voetbalplaatjes (TCG); ' +
  'platenbeurs = lp/vinyl/cd; speelgoedbeurs = (vintage) speelgoed, Lego, Playmobil, modelauto\'s; modeltreinbeurs = modelspoor/modelbouw; ' +
  'postzegelbeurs = postzegels, munten, bankbiljetten; stripbeurs = strips, comics, tweedehands boeken; hobbybeurs = hobby, handwerk, creatief; ' +
  'antiekbeurs = antiek/brocante binnen (een antiekmarkt buiten = antiekmarkt); mineralenbeurs = mineralen, fossielen, edelstenen; ' +
  'kinderbeurs = kinderkleding-/speelgoedbeurs voor ouders; kledingbeurs = (tweedehands/vintage) kleding, kilosale; ' +
  'gamebeurs = (retro) games en consoles; beurs = andere beurs (militaria, oldtimer-onderdelen, poppen, planten enz.). ' +
  'Een gemengde markt (bv. "rommel- en antiekmarkt") = de eerstgenoemde soort.';

const ALIASES: Record<string, string> = {
  garagesale: 'opritverkoop', garageverkoop: 'opritverkoop', tuinverkoop: 'opritverkoop',
  'garage sale': 'opritverkoop', kofferbakverkoop: 'kofferbak', carboot: 'kofferbak',
  vlooienmarkt: 'vlooienmarkt', brocante: 'vlooienmarkt', kledingbeurs: 'kledingmarkt',
  'kinderkledingbeurs': 'kinderbeurs', rommelbeurs: 'rommelmarkt', kledingmarkt: 'kledingbeurs',
  pokemonbeurs: 'kaartenbeurs', ruilkaartenbeurs: 'kaartenbeurs', tcgbeurs: 'kaartenbeurs', ruilbeurs: 'verzamelbeurs',
  'platen- en cd-beurs': 'platenbeurs', cdbeurs: 'platenbeurs', vinylbeurs: 'platenbeurs', modelspoorbeurs: 'modeltreinbeurs',
  treinenbeurs: 'modeltreinbeurs', muntenbeurs: 'postzegelbeurs', boekenbeurs: 'stripbeurs', comicbeurs: 'stripbeurs',
  creatievebeurs: 'hobbybeurs', handwerkbeurs: 'hobbybeurs', retrogamebeurs: 'gamebeurs', fossielenbeurs: 'mineralenbeurs',
};

// Herkenbare soort in de titel. Alleen gebruikt als de titel er precies één
// noemt (bij "Rommel- en kerstmarkt" laten we het AI-oordeel staan).
const TITEL_REGELS: [RegExp, string][] = [
  [/snuffel/i, 'snuffelmarkt'],
  [/kerst(vlooien)?markt|kerstfair/i, 'kerstmarkt'],
  [/boekenmarkt/i, 'boekenmarkt'],
  [/braderie/i, 'braderie'],
  [/kofferbak/i, 'kofferbak'],
  [/antiekmarkt|antiek- en curiosa(?!beurs)/i, 'antiekmarkt'],
  [/jaarmarkt/i, 'jaarmarkt'],
  [/kinder(kleding)?(beurs|markt)|kinderkleding.*speelgoed|speelgoed.*kinderkleding/i, 'kinderbeurs'],
  [/(?<!kinder)kleding(beurs|markt)|kilo ?sale|vintage ?(beurs|fair)/i, 'kledingbeurs'],
  [/pok[eé]mon|ruilkaart|trading ?card|\btcg\b|yu-?gi-?oh|magic the gathering|kaartenbeurs|voetbalplaatjes/i, 'kaartenbeurs'],
  [/platenbeurs|platen- en cd|cd- en platen|lp- en cd|vinyl ?(beurs|fair|markt)|record ?fair|plaatbeurs|cd-?beurs/i, 'platenbeurs'],
  [/speelgoed ?beurs|lego ?beurs|playmobil|toy ?fair|modelauto/i, 'speelgoedbeurs'],
  [/modeltrein|modelspoor|treinenbeurs|eurospoor|modelbouw/i, 'modeltreinbeurs'],
  [/postzegel|munten ?beurs|numismat|filatel/i, 'postzegelbeurs'],
  [/stripbeurs|stripdag|strip ?markt|comic ?(beurs|con|fair)|boekenbeurs/i, 'stripbeurs'],
  [/hobbybeurs|hobby ?fair|creatie?ve? ?beurs|handwerkbeurs|quiltbeurs|breibeurs/i, 'hobbybeurs'],
  [/antiekbeurs|antiek- en (brocante|curiosa)beurs|brocantebeurs/i, 'antiekbeurs'],
  [/mineralen|fossielen|edelstenen ?beurs/i, 'mineralenbeurs'],
  [/retro ?game|gamebeurs|games? ?beurs|game ?fair|console ?beurs/i, 'gamebeurs'],
  [/verzamel\w*beurs|ruilbeurs|verzamelaarsdag/i, 'verzamelbeurs'],
];
const ALGEMEEN = /rommel|vlooien|markt en |en markt/i;

// Bepaalt het uiteindelijke subtype uit wat de AI gaf (event_type en evt.
// subcategorie) plus de titel.
export function bepaalSubtype(eventType: string | null | undefined, subcategorie: string | null | undefined, titel: string | null | undefined): string {
  const norm = (v: string | null | undefined) => {
    const k = (v || '').trim().toLowerCase();
    return ALIASES[k] || k;
  };
  const t = titel || '';
  let st = norm(eventType);
  const sub = norm(subcategorie);

  // Titel wint bij duidelijke particuliere verkoop of route.
  if (/rommelroute|xxl ?garage|(dorps?|buurt|wijk|straat)(garage|tuin|oprit)|garage ?sale ?route|garage ?sales\b|garageverkopen|(garage|tuin|oprit) ?(sale|verkoop) in (de|het) (wijk|buurt|dorp)/i.test(t)) return 'rommelroute';
  if (st === 'opritverkoop' || st === 'rommelroute' || st === 'buurtverkoop') return st;
  if (/opritverkoop|garage ?sale|tuinverkoop/i.test(t) && (!st || st === 'overig')) return 'opritverkoop';

  // Markt: subcategorie van de AI, anders wat er al stond.
  if (MARKT_SUBTYPES.includes(sub) || isBeursSubtype(sub)) st = sub;
  if (!SUBTYPES.has(st)) st = 'overig';

  // Algemene of onduidelijke soort → kijk naar de titel.
  if (['overig', 'rommelmarkt', 'vlooienmarkt', 'beurs', 'verzamelbeurs'].includes(st)) {
    const treffers = [...new Set(TITEL_REGELS.filter(([re]) => re.test(t)).map(([, v]) => v))];
    if (treffers.length === 1 && !(ALGEMEEN.test(t) && st !== 'overig' && !isBeursSubtype(treffers[0]))) return treffers[0];
    // Twee beurssoorten: de specifieke wint van algemeen verzamelen
    // ("Pokémon- en verzamelbeurs"), kinderbeurs van speelgoedbeurs.
    if (treffers.length === 2 && treffers.every(isBeursSubtype)) {
      if (treffers.includes('kinderbeurs') && treffers.includes('speelgoedbeurs')) return 'kinderbeurs';
      if (treffers.includes('verzamelbeurs')) return treffers.find(x => x !== 'verzamelbeurs')!;
    }
    if (st === 'overig' && /beurs\b|\bfair\b/i.test(t)) return 'beurs';
    if (st === 'overig' && /rommel|brocante/i.test(t)) return 'rommelmarkt';
    if (st === 'overig' && /vlooien/i.test(t)) return 'vlooienmarkt';
  }
  return st;
}

export const isParticulierSubtype = (st: string | null | undefined) =>
  ['opritverkoop', 'garagesale', 'garageverkoop', 'tuinverkoop'].includes((st || '').toLowerCase());
