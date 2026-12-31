// Landelijke overzichtspagina's en de Agenda (23 dec 2026):
//   /opritverkoop/  Garagesales       "Waar kan ik bij mensen thuis spullen kopen?"
//   /rommelroute/   Rommelroutes      "Welke buurt verkoopt samen, en hoe loop ik dat?"
//   /rommelmarkt/   Rommelmarkten     "Welke markt past bij mij?"
//   /kringloop/     Kringloopwinkels  "Welke winkel is dichtbij en wanneer open?"
//   /agenda         Agenda            "Wat kan ik doen op de dag dat ik vrij ben?"
// Eén basis (kop, zoeken, resultaten, uitleg, vragen, plaatsen, aanmelden) met
// per soort een eigen invulling. Kop en voet komen uit templates/landing.html.
// De build zet de eerstvolgende resultaten in de HTML (leesbaar zonder
// JavaScript en voor Google); site/overzicht.js maakt zoeken, datum en route
// werkend. Coördinaten staan bewust NIET in de HTML.

const SOORT = { oprit: 'Garagesale', route: 'Rommelroute', markt: 'Markt', beurs: 'Beurs' };
const EERSTE = 12;

const TEKST = {
  opritverkoop: {
    soort: 'oprit', beeld: 'oprit', titel: 'Garagesales in de buurt: data, plaatsen en foto\'s',
    meta: 'Vind een garagesale of opritverkoop bij jou in de buurt. Bekijk vooraf foto\'s van de spullen, met datum, tijd en plaats, en zet ze in je route.',
    h1: 'Garagesales in de buurt',
    intro: 'Bij een garagesale koop je spullen bij mensen thuis, vanaf de oprit, uit de garage of in de tuin. Het heet ook wel opritverkoop of garageverkoop. Vaak zie je hier vooraf foto\'s van wat er ligt.',
    lijst: 'Eerstvolgende garagesales', meer: 'garagesales',
    leeg: 'Er staan nu geen garagesales gepland. Zodra er een bijkomt, zie je hem hier.',
    tips: ['Zo haal je er meer uit', [
      ['Kijk eerst naar de foto\'s', 'Staat er iets bij wat je zoekt? Ga dan vroeg. Wat op de foto staat, kan snel weg zijn.'],
      ['Neem kleingeld en tassen mee', 'Niet iedere verkoper kan pinnen of een betaalverzoek sturen. Voor grote dingen is een deken in de auto handig.'],
      ['Combineer er een paar', 'Tik op + Route bij elke verkoop die je wilt zien. Wij zetten ze in een handige volgorde.'],
      ['Kom binnen de tijden', 'Je bent te gast bij iemand thuis. Bel niet aan voor of na de verkoop.']]],
    vragen: [
      ['Wat is een garagesale of opritverkoop?', 'Een huishouden verkoopt zijn eigen spullen op of bij het eigen huis. Garagesale, opritverkoop en garageverkoop betekenen hetzelfde. Verkoopt de hele straat of wijk op één dag, dan is het een <a href="/rommelroute/">rommelroute</a>.'],
      ['Welke spullen kun je er vinden?', 'Vooral wat mensen thuis overhebben: kleding, speelgoed, boeken, keukenspullen, gereedschap en kleine meubels. Op de pagina van de verkoop zie je wat de verkoper zelf noemt en laat zien.'],
      ['Wanneer zie ik het precieze adres?', 'Eerst zie je de plaats en een globale plek op de kaart. Het adres van een garagesale komt pas de dag ervoor op de kaart. Het huisnummer zie je met een gratis account. Zo staat niemand weken van tevoren met zijn adres op internet.'],
      ['Hoe zet ik zelf een garagesale op de kaart?', 'Vul datum, tijd en plek in en voeg een paar foto\'s toe. <a href="/app?plaatsen=particulier">Je garagesale plaatsen</a> is gratis. Invullen kan zonder account, bij het publiceren maak je er een.'],
      ['Hoe krijg ik meer mensen op mijn garagesale?', 'Zet er duidelijke foto\'s bij van je beste spullen en deel je link in de buurtapp. Nog beter: vraag een paar buren mee te doen en <a href="/app?plaatsen=buurt">start samen een rommelroute</a>. Voor meer adressen rijden mensen eerder een stukje om.'],
      ['Heb ik een vergunning nodig?', 'Dat verschilt per gemeente. Kijk op de site van je gemeente of bel even, zeker als je op de stoep of straat wilt staan.']],
    cta: ['Ruim jij binnenkort op?', 'Zet je garagesale gratis op de kaart, met foto\'s van wat er te koop is.', '/app?plaatsen=particulier', 'Garagesale plaatsen', '/app?plaatsen=buurt', 'Samen met de buurt'],
  },
  rommelroute: {
    soort: 'route', beeld: 'route', titel: 'Rommelroutes in de buurt: data, adressen en kaart',
    meta: 'Op een rommelroute verkoopt een hele straat, wijk of dorp op dezelfde dag. Bekijk waar en wanneer, of start er zelf een met je buurt.',
    h1: 'Rommelroutes in de buurt',
    intro: 'Op een rommelroute verkoopt een straat, wijk of heel dorp op dezelfde dag. Jij loopt of fietst langs de adressen die meedoen. Hier zie je waar en wanneer.',
    lijst: 'Eerstvolgende rommelroutes', meer: 'rommelroutes',
    leeg: 'Er staan nu geen rommelroutes gepland. Zodra er een bijkomt, zie je hem hier.',
    tips: ['Zo loop je een rommelroute', [
      ['Open de route op de kaart', 'Je ziet welke adressen meedoen en waar ze ongeveer zitten.'],
      ['Kies waar je begint', 'Er is geen verplicht begin. Heeft de organisator een startpunt met plattegrond, dan staat dat in de beschrijving.'],
      ['Zet je favorieten in Mijn route', 'Tik op + Route bij de adressen die je zeker wilt zien. Zo mis je ze niet.'],
      ['Een adres dicht? Loop door', 'Verkopers kunnen op de dag zelf doorgeven dat ze leeg of dicht zijn. De rest van de route gaat gewoon door.']]],
    extra: `<div class="ov-verschil"><div><h3><span class="yg-mark yg-mark--route" aria-hidden="true"></span> Een rommelroute</h3><p>Georganiseerd door de buurt. Alle adressen die meedoen op één dag, met één organisator.</p></div>
      <div><h3><span class="yg-mark yg-mark--markt" aria-hidden="true"></span> Mijn route</h3><p>Maak je zelf. Jij kiest de stops: adressen van een rommelroute, een markt en een kringloopwinkel door elkaar. <a href="/route">Mijn route openen</a></p></div></div>`,
    vragen: [
      ['Wat is een rommelroute?', 'Een dag waarop veel mensen in dezelfde buurt tegelijk spullen verkopen bij hun eigen huis. Soms heet het een straatverkoop, dorpsverkoop of garagesaleroute. Verkoopt er maar één huishouden, dan is het een <a href="/opritverkoop/">garagesale</a>.'],
      ['Waar begin ik?', 'Waar je wilt. Kijk op de kaart waar de meeste adressen bij elkaar zitten en begin daar. Kom je met de auto, parkeer dan net buiten de route.'],
      ['Is er een plattegrond?', 'De adressen staan op de kaart van YardiGo. Heeft de organisator een plattegrond of affiche gemaakt, dan vind je die bij de foto\'s van de rommelroute.'],
      ['Hoe doe ik mee met mijn huis?', 'Je hebt de aanmeldlink of QR-code van de organisator nodig. Daarmee vul je je adres in. De organisator keurt je aanmelding goed en dan sta je op de kaart. Afmelden kan altijd zelf.'],
      ['Hoe organiseer ik er zelf een?', '<a href="/app?plaatsen=buurt">Start een rommelroute</a> met een naam, datum en tijd. Je krijgt een link en een QR-code voor je buren, en een lijst om aanmeldingen goed te keuren.'],
      ['Welke hulp krijg ik als organisator?', 'Een aanmeldlink met QR-code, een lijst met deelnemers, een plattegrond om te printen, raamposters voor de deelnemers en een bericht naar iedereen die meedoet. Volgend jaar maak je er een nieuwe editie van. Je regelt het in <a href="/account">Mijn YardiGo</a>.']],
    cta: ['Doet jouw buurt mee?', 'Deel één link met je straat. Buren melden zich zelf aan, jij keurt ze goed en print de plattegrond.', '/app?plaatsen=buurt', 'Rommelroute starten', '/organisatoren', 'Zo werkt het'],
  },
  rommelmarkt: {
    soort: 'markt', beeld: 'markt', titel: 'Rommelmarkten en vlooienmarkten: data en tijden',
    meta: 'Alle komende rommelmarkten en vlooienmarkten in Nederland en België, met datum, tijd en plaats. Kies dit weekend, een vrije dag of alleen overdekt.',
    h1: 'Rommelmarkten en vlooienmarkten',
    intro: 'Een rommelmarkt vind je op een plein, in een sporthal of op een parkeerterrein, met veel verkopers bij elkaar. Kies een plaats en een dag en vergelijk wat er is. Regent het? Kijk dan alleen naar overdekte markten.',
    lijst: 'Eerstvolgende markten', meer: 'markten',
    leeg: 'Er staan nu geen rommelmarkten gepland.',
    tips: ['Handig om te weten', [
      ['Bekijk het affiche', 'Daar staan vaak de entreeprijs, het aantal kramen en waar je kunt parkeren.'],
      ['Overdekt of buiten', 'We zetten erbij of een markt binnen of buiten is als we het zeker weten. Staat er niets, kijk dan bij de organisator.'],
      ['Ga vroeg of juist laat', 'Vroeg is er de meeste keus. In het laatste uur willen verkopers liever verkopen dan inpakken.'],
      ['Check de dag zelf', 'Een buitenmarkt kan door het weer niet doorgaan. Kijk voor je vertrekt nog even op de pagina van de markt.']]],
    vragen: [
      ['Wat is een rommelmarkt?', 'Een markt waar veel verkopers tweedehands spullen verkopen vanaf een kraam, tafel of kleed. Er is een organisator, vaste tijden en soms entree.'],
      ['Wat is het verschil met een vlooienmarkt?', 'In de praktijk weinig, de namen lopen door elkaar. Vlooienmarkten zijn vaak groter en hebben meer handelaren, met bijvoorbeeld antiek, kleding en verzamelspullen. Op deze pagina staan ze samen.'],
      ['Welke markten zijn overdekt?', 'Tik bij de zoekbalk op Alleen overdekt. Je ziet dan de markten waarvan we zeker weten dat ze (deels) binnen zijn.'],
      ['Wat kost de entree?', 'Dat bepaalt de organisator. Veel markten zijn gratis, grote markten in een hal vragen vaak een paar euro. Weten we het, dan staat het op de pagina of het affiche.'],
      ['Hoe huur ik een kraam?', 'Bij de organisator van de markt, niet bij YardiGo. Op de pagina van de markt staat hoe je de organisator bereikt als dat bekend is. Sta je al ergens? Met <a href="/mijn-kraam">Mijn kraam</a> laat je zien op welke markten bezoekers je vinden.'],
      ['Ik organiseer markten. Wat kan ik hier?', '<a href="/app?plaatsen=evenement&amp;type=Rommelmarkt">Meld je markt gratis aan</a>. Staat hij er al, vraag dan op de pagina van de markt het beheer aan. Op je eigen pagina staan daarna al je markten bij elkaar. Lees meer over <a href="/partners">partner worden</a>.']],
    cta: ['Organiseer je een markt?', 'Zet hem gratis op de kaart. Een foto van je affiche is genoeg om te beginnen.', '/app?plaatsen=evenement&amp;type=Rommelmarkt', 'Markt aanmelden', '/partners', 'Voor organisatoren met meer markten'],
  },
  kringloop: {
    soort: 'winkel', beeld: 'plek-kringloop', titel: 'Kringloopwinkels in de buurt: adressen en tijden',
    meta: 'Zoek een kringloopwinkel, tweedehands- of vintagewinkel bij jou in de buurt, met adres en openingstijden. Zet er een paar in je route.',
    h1: 'Kringloopwinkels in de buurt',
    intro: 'Zoek op plaats, postcode of winkelnaam en zie welke kringloop-, tweedehands- en vintagewinkels dichtbij zijn. Een winkel is er het hele jaar, dus altijd een goede extra stop bij een garagesale of markt.',
    tips: ['Handig om te weten', [
      ['Controleer de openingstijden', 'De tijden komen uit een open kaart die vrijwilligers bijhouden. Kijk bij een lange rit eerst op de site van de winkel.'],
      ['Maak een rondje', 'Tik bij een paar winkels op + Route. Wij zetten ze in een handige volgorde en houden rekening met de tijden.'],
      ['Vraag wanneer er nieuwe spullen komen', 'De medewerkers weten meestal op welke dag. Dan is er de meeste keus.']]],
    vragen: [
      ['Wat is een kringloopwinkel?', 'Een winkel die gebruikte spullen inzamelt, sorteert en weer verkoopt. Veel kringloopwinkels zijn een stichting en helpen mensen aan werk.'],
      ['Wat is het verschil met een vintagewinkel?', 'Een vintagewinkel kiest zijn spullen uit, meestal kleding of meubels uit een bepaalde tijd. Dat is vaak wat duurder. Bekijk ook de <a href="/vintage/">vintagewinkels</a>.'],
      ['Wat vind je er?', 'Kleding, boeken, servies, speelgoed, lampen en meubels. Grotere winkels hebben ook fietsen en apparaten.'],
      ['Kan ik er spullen brengen?', 'Bij de meeste kringloopwinkels wel, vaak op vaste tijden. Grote meubels halen sommige winkels op. Vraag het vooraf bij de winkel zelf.'],
      ['Welke kringloopwinkels zijn op zondag open?', 'Zoek je plaats en tik op Open op zondag. Je ziet dan alleen winkels waarvan de zondagtijden bekend zijn. Op feestdagen kan het anders zijn.'],
      ['Hoe zet ik een winkel op de kaart?', '<a href="/aanmelden?soort=kringloop">Meld de winkel gratis aan</a>. Wij kijken hem na en zetten hem erbij. Je mag ook een winkel melden die niet van jou is.']],
    cta: ['Mis je een winkel?', 'Meld een kringloop-, tweedehands- of vintagewinkel gratis aan. We kijken hem na en zetten hem op de kaart.', '/aanmelden?soort=kringloop', 'Winkel aanmelden', '/kaart?laag=kringloop', 'Winkels op de kaart'],
  },
};

const LOCATIE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
const ZOEK_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/></svg>';

export function maakOverzicht(h, template) {
  const { esc, BASE_URL, fillLanding, soortVan, dagEnTijd, sfeerbeeld, LT_LABEL, dagNL, plusDagen, cityFromAddress } = h;

  // Eén kaartje, zelfde opbouw als K.kaartje() in site/kaart.js. De routeknop
  // haalt de gegevens pas op als iemand erop tikt (data-luie, site/overzicht.js).
  function kaartje(s, cls) {
    const soort = soortVan(s), f = (s.photos || []).filter(Boolean)[0], plaats = cityFromAddress(s.address, s.city);
    return `<li data-id="${esc(s.id)}" data-srt="${soort}" data-van="${esc(s.date)}" data-tot="${esc(s.tot)}"><a class="yg-item" href="/v/${esc(s.id)}"><span class="yg-item__img"><img src="${esc(f || sfeerbeeld(soort, s.category, s.event_subtype))}" alt="" width="320" height="240" loading="lazy" decoding="async"><span class="yg-badge yg-badge--${soort}">${SOORT[soort]}</span></span>` +
      `<span class="yg-item__txt"><span class="yg-item__day yg-item__day--${soort}">${esc(dagEnTijd(s))}</span><strong>${esc(s.title)}</strong><span class="yg-meta">${esc(plaats)}${s.locatie ? ` <span class="yg-lt yg-lt--${s.locatie}">${LT_LABEL[s.locatie]}</span>` : ''}</span></span></a>${f ? '' : `<span class="yg-infohoek"><button type="button" class="yg-info" data-info="verkoop" data-id="${esc(s.id)}" data-soort="${soort}" data-i18n-aria="sf.knop" aria-expanded="false" aria-label="Sfeerbeeld: uitleg"></button></span>`}` +
      `<button type="button" class="yg-btn yg-btn--outline yg-routeknop" data-luie="${esc(s.id)}" aria-label="+ Route: ${esc(s.title)}">+ Route</button></li>`;
  }

  // Zelfde verkoop op meer adressen of dagen onder dezelfde naam: één kaartje.
  function uniek(lijst) {
    const gezien = new Set();
    return lijst.filter(s => { const k = [s.title, s.city, s.date].join('|').toLowerCase(); return !gezien.has(k) && gezien.add(k); });
  }

  function zoekbalk(soort) {
    const winkel = soort === 'winkel', agenda = soort === 'agenda';
    const wanneer = winkel ? '' : `<div class="ov-wanneer" role="group" aria-label="Wanneer" data-i18n-aria="home.when">` +
      [['alles', 'when.all', 'Alles'], ['vandaag', 'when.today', 'Vandaag'], ...(agenda ? [['morgen', 'when.tomorrow', 'Morgen']] : []), ['weekend', 'when.weekend', 'Dit weekend'], ['volgend', 'home.next', 'Volgend weekend']]
        .map(([w, sleutel, t]) => `<button class="yg-chip" type="button" data-w="${w}" aria-pressed="${w === 'alles'}" data-i18n="${sleutel}">${t}</button>`).join('') +
      '<label class="yg-chip ov-datum"><span data-i18n="ov.date">Kies een dag</span><input type="date" id="ov-datum"></label></div>';
    const extra = soort === 'oprit' ? '<button class="yg-chip" type="button" id="ov-extra" data-extra="foto" aria-pressed="false" data-i18n="ov.photo">Alleen met foto\'s</button>'
      : soort === 'markt' ? '<button class="yg-chip" type="button" id="ov-extra" data-extra="binnen" aria-pressed="false" data-i18n="ov.indoor">Alleen overdekt</button>'
      : winkel ? '<button class="yg-chip" type="button" id="ov-extra" data-extra="zondag" aria-pressed="false" data-i18n="ov.sunday">Open op zondag</button>' : '';
    const soorten = agenda ? '<div class="ov-soorten" role="group" aria-label="Soort" data-i18n-aria="ov.kind">' +
      [['oprit', 'nav.driveway', 'Garagesales'], ['route', 'nav.routes', 'Rommelroutes'], ['markt', 'type.markets', 'Markten'], ['beurs', 'type.fairs', 'Beurzen']]
        .map(([s, k, t]) => `<button class="yg-chip" type="button" data-soort-knop="${s}" aria-pressed="true"><span class="yg-mark yg-mark--${s}" aria-hidden="true"></span><span data-i18n="${k}">${t}</span></button>`).join('') + '</div>' : '';
    return `<form class="ov-zoek" id="ov-zoek" role="search" novalidate>
    <div class="ov-plaats"><label class="yg-sr" for="ov-plaats" data-i18n="${winkel ? 'ov.whereShop' : 'home.wherePh'}">${winkel ? 'Plaats, postcode of winkelnaam' : 'Plaats of postcode'}</label>
      <div class="yg-input"><input id="ov-plaats" autocomplete="address-level2" enterkeyhint="search" data-i18n-placeholder="${winkel ? 'ov.whereShop' : 'home.wherePh'}" placeholder="${winkel ? 'Plaats, postcode of winkelnaam' : 'Plaats of postcode'}">
        <button type="submit" data-i18n-aria="map.search" aria-label="Zoek">${ZOEK_SVG}</button></div>
      <button class="yg-btn yg-btn--outline ov-locatie" type="button" id="ov-locatie" data-i18n-aria="home.locate" aria-label="Gebruik mijn locatie">${LOCATIE_SVG}</button></div>
    ${wanneer}${soorten}${extra}
  </form><p class="yg-error" id="ov-fout" role="alert" hidden></p>`;
  }

  const blokTips = ([kop, rij]) => `<section aria-labelledby="ov-tips"><h2 id="ov-tips">${kop}</h2><ol class="ov-tips">${rij.map(([a, b]) => `<li><strong>${a}</strong><span>${b}</span></li>`).join('')}</ol></section>`;
  const blokVragen = rij => `<section aria-labelledby="ov-vragen"><h2 id="ov-vragen">Veelgestelde vragen</h2><div class="yg-faq">${rij.map(([v, a]) => `<details><summary>${v}</summary><p>${a}</p></details>`).join('')}</div></section>`;
  const blokLinks = (kop, rij) => rij.length ? `<section><h2>${kop}</h2><div class="nearby-grid">${rij.map(([href, naam, n]) => `<a class="nearby-link" href="${href}">${esc(naam)}${n ? ` <span>(${n})</span>` : ''}</a>`).join('')}</div></section>` : '';
  const blokCta = ([kop, txt, href, knop, href2, knop2]) => `<aside class="yg-band yg-org lp-cta" aria-labelledby="cta-kop"><div class="yg-org__in" style="padding-inline:24px"><div class="yg-org__txt">
        <h2 class="yg-h2" id="cta-kop">${kop}</h2><p class="yg-lead">${txt}</p>
        <div class="yg-org__btns"><a class="yg-btn yg-btn--light" href="${href}">${knop}</a><a class="yg-btn yg-btn--onband" href="${href2}">${knop2}</a></div></div>
      <img class="yg-org__cedrik" src="/site/img/cedrik-zwaai.png" alt="" width="270" height="339" loading="lazy" style="width:170px"></div></aside>`;

  // Kop en voet uit landing.html, eigen inhoud ertussen.
  function pagina(v, main) {
    const html = fillLanding(template, { indexeren: true, ogLocale: 'nl_NL', breadcrumbHtml: '', statsHtml: '', listTitle: '', listHtml: '', labelSingular: '', ...v });
    return html.replace(/<main [\s\S]*<\/main>/, () => main)
      .replace('<link rel="stylesheet" href="/site/site.css">', '<link rel="stylesheet" href="/site/site.css">\n<link rel="stylesheet" href="/site/overzicht.css">')
      .replace('<script src="/site/site.js" defer></script>', '<script src="/site/site.js" defer></script>\n<script src="/site/kaart.js" defer></script>\n<script src="/site/route.js" defer></script>\n<script src="/site/overzicht.js" defer></script>');
  }
  const kruimels = (naam, url) => ({ '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL + '/' }, { '@type': 'ListItem', position: 2, name: naam, item: url }] });
  const titelTag = v => v.titel;

  // Resultaatblok: vaste lijst uit de build, live bij te werken door overzicht.js.
  function resultaten(v, lijst, totaal, kaart) {
    return `<section class="ov-res" id="ov-res" aria-labelledby="ov-kop">
    <div class="ov-res__kop"><h2 id="ov-kop">${v.lijst}</h2><span class="ov-res__acties"><a class="yg-meta" id="ov-kaart" href="${kaart}" data-i18n="ov.onMap">Bekijk op de kaart</a><button class="ygf-link" type="button" id="ov-wis" data-i18n="ov.clear" hidden>Filters wissen</button></span></div>
    <p class="yg-meta ov-stand" id="ov-stand" role="status">${totaal > lijst.length ? `${lijst.length} van ${totaal} ${v.meer}` : ''}</p>
    <div id="ov-lijst">${lijst.length ? `<ul class="yg-grid">${lijst.map(s => kaartje(s)).join('')}</ul>` : `<div class="empty-box"><p>${v.leeg}</p><p>Kijk intussen in de <a href="/agenda">Agenda</a> wat er wel is, of bezoek een <a href="/kringloop/">kringloopwinkel</a>. Die zijn het hele jaar open.</p></div>`}</div>
    <p><button class="yg-btn yg-btn--outline" type="button" id="ov-meer"${totaal > lijst.length ? '' : ' hidden'} data-i18n="ov.more">Meer tonen</button></p>
  </section>`;
  }

  function categorie(t, listings, plaatsen, provincies) {
    const v = TEKST[t.path], canonical = `${BASE_URL}/${t.path}/`;
    const komend = uniek(listings.filter(l => soortVan(l) === v.soort && l.tot >= dagNL() && h.PAGINA_LANDEN.has(l.land))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.from || '').localeCompare(b.from || '')));
    const lijst = komend.slice(0, EERSTE);
    const main = `<main class="yg-wrap lp ov ov--${v.soort}" id="inhoud-start" data-overzicht="${v.soort}">
  <p class="breadcrumb"><a href="/">Home</a> › ${esc(v.h1.split(' in ')[0].split(' en ')[0])}</p>
  <div class="ov-kop"><div><h1 class="yg-h1">${v.h1}</h1><p class="yg-lead intro">${v.intro}</p></div><img src="/site/img/sfeer/${v.beeld}.svg" alt="" width="800" height="600"></div>
  ${zoekbalk(v.soort)}
  ${resultaten(v, lijst, komend.length, `/kaart?soort=${v.soort === 'markt' ? 'markt,kerst' : v.soort}`)}
  ${blokTips(v.tips)}${v.extra || ''}
  ${blokVragen(v.vragen)}
  ${blokLinks(`${SOORT[v.soort] === 'Markt' ? 'Rommelmarkten' : SOORT[v.soort] + 's'} per provincie`, provincies)}
  ${blokLinks('Per plaats', plaatsen)}
  ${blokCta(v.cta)}
</main>`;
    return pagina({ titleTag: titelTag(v), metaDesc: v.meta, canonical, h1: v.h1, intro: v.intro, jsonLd: { '@context': 'https://schema.org', '@graph': [kruimels(v.h1, canonical),
      ...(lijst.length ? [{ '@type': 'ItemList', name: v.lijst, itemListElement: lijst.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${h.baseFor(s.land)}/v/${s.id}`, name: s.title })) }] : [])] } }, main);
  }

  function kringloop(groepen, klein, totaal) {
    const v = TEKST.kringloop, canonical = `${BASE_URL}/kringloop/`;
    const alle = [...groepen.values()], groot = alle.slice().sort((a, b) => b.eigen.length - a.eigen.length || a.plaats.localeCompare(b.plaats));
    const link = g => [`/kringloop/${g.slug}`, g.plaats, g.eigen.length];
    const rest = [...alle, ...klein.values()].sort((a, b) => a.plaats.localeCompare(b.plaats, 'nl')).map(link);
    const main = `<main class="yg-wrap lp ov ov--winkel" id="inhoud-start" data-overzicht="winkel">
  <p class="breadcrumb"><a href="/">Home</a> › Kringloopwinkels</p>
  <div class="ov-kop"><div><h1 class="yg-h1">${v.h1}</h1><p class="yg-lead intro">${v.intro}</p></div><img src="/site/img/sfeer/${v.beeld}.svg" alt="" width="800" height="600"></div>
  ${zoekbalk('winkel')}
  <section class="ov-res" id="ov-res" aria-labelledby="ov-kop">
    <div class="ov-res__kop"><h2 id="ov-kop">Of kies een plaats</h2><span class="ov-res__acties"><a class="yg-meta" id="ov-kaart" href="/kaart?laag=kringloop" data-i18n="ov.onMap">Bekijk op de kaart</a><button class="ygf-link" type="button" id="ov-wis" data-i18n="ov.clear" hidden>Filters wissen</button></span></div>
    <p class="yg-meta ov-stand" id="ov-stand" role="status">${totaal} winkels in ${rest.length} plaatsen</p>
    <div id="ov-lijst"><div class="nearby-grid">${groot.slice(0, 18).map(link).map(([a, b, n]) => `<a class="nearby-link" href="${a}">${esc(b)} <span>(${n})</span></a>`).join('')}</div></div>
    <p><button class="yg-btn yg-btn--outline" type="button" id="ov-meer" hidden data-i18n="ov.more">Meer tonen</button></p>
  </section>
  ${blokTips(v.tips)}
  ${blokVragen(v.vragen)}
  <section><h2>Alle plaatsen van A tot Z</h2><details class="ov-az"><summary>Toon alle ${rest.length} plaatsen</summary><div class="nearby-grid">${rest.map(([a, b, n]) => `<a class="nearby-link" href="${a}">${esc(b)} <span>(${n})</span></a>`).join('')}</div></details></section>
  ${blokCta(v.cta)}
  <p class="ov-bron">Winkelgegevens: © OpenStreetMap-bijdragers (ODbL).</p>
</main>`;
    return pagina({ titleTag: titelTag(v), metaDesc: v.meta, canonical, h1: v.h1, intro: v.intro, jsonLd: { '@context': 'https://schema.org', ...kruimels('Kringloopwinkels', canonical) } }, main);
  }

  function agenda(listings) {
    const canonical = `${BASE_URL}/agenda`, vandaag = dagNL(), tot = plusDagen(vandaag, 30);
    const komend = uniek(listings.filter(l => l.tot >= vandaag && l.date <= tot && h.PAGINA_LANDEN.has(l.land))
      .map(l => ({ ...l, dag: l.date < vandaag ? vandaag : l.date }))
      .sort((a, b) => a.dag.localeCompare(b.dag) || (a.from || '99').localeCompare(b.from || '99')));
    const lijst = komend.slice(0, 40), dagen = new Map();
    for (const s of lijst) { if (!dagen.has(s.dag)) dagen.set(s.dag, []); dagen.get(s.dag).push(s); }
    const dagKop = d => { const x = new Date(d + 'T12:00:00Z').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); return x[0].toUpperCase() + x.slice(1); };
    const main = `<main class="yg-wrap lp ov ov--agenda" id="inhoud-start" data-overzicht="agenda">
  <p class="breadcrumb"><a href="/">Home</a> › Agenda</p>
  <div class="ov-kop"><div><h1 class="yg-h1" data-i18n="ov.agH1">Agenda: wat is er te doen?</h1><p class="yg-lead intro" data-i18n="ov.agIntro">Kies de dag dat je vrij bent en zie alle verkopen en markten bij elkaar. Ook doordeweeks en verder vooruit.</p></div></div>
  ${zoekbalk('agenda')}
  <section class="ov-res" id="ov-res" aria-labelledby="ov-kop">
    <div class="ov-res__kop"><h2 id="ov-kop" data-i18n="ov.agSoon">Binnenkort</h2><span class="ov-res__acties"><a class="yg-meta" id="ov-kaart" href="/kaart?soort=oprit,route,markt,kerst,beurs" data-i18n="ov.onMap">Bekijk op de kaart</a><button class="ygf-link" type="button" id="ov-wis" data-i18n="ov.clear" hidden>Filters wissen</button></span></div>
    <p class="yg-meta ov-stand" id="ov-stand" role="status"></p>
    <div id="ov-lijst">${lijst.length ? [...dagen].map(([d, rij]) => `<section class="ov-dag"><h3>${dagKop(d)}</h3><ul class="yg-grid">${rij.map(s => kaartje(s)).join('')}</ul></section>`).join('') : '<div class="empty-box"><p>De komende maand staat er nog niets. Kies hierboven een latere dag, of bezoek een <a href="/kringloop/">kringloopwinkel</a>.</p></div>'}</div>
    <p><button class="yg-btn yg-btn--outline" type="button" id="ov-meer"${komend.length > lijst.length ? '' : ' hidden'} data-i18n="ov.more">Meer tonen</button></p>
  </section>
  <section class="ov-uitleg"><h2 data-i18n="ov.agNoteH">Goed om te weten</h2><p data-i18n="ov.agNote">Een verkoop van meer dagen staat één keer in de lijst, bij de eerste dag die past. Winkels met vaste openingstijden vind je bij Kringloopwinkels. Tik op + Route om een dag samen te stellen.</p>
    <div class="nearby-grid"><a class="nearby-link" href="/opritverkoop/" data-i18n="nav.driveway">Garagesales</a><a class="nearby-link" href="/rommelroute/" data-i18n="nav.routes">Rommelroutes</a><a class="nearby-link" href="/rommelmarkt/" data-i18n="nav.markets">Rommelmarkten</a><a class="nearby-link" href="/beurzen/" data-i18n="type.fairs">Beurzen</a><a class="nearby-link" href="/kringloop/" data-i18n="nav.thrift">Kringloopwinkels</a></div></section>
</main>`;
    const titel = 'Agenda: garagesales, rommelroutes en markten per dag';
    return pagina({ titleTag: titel, h1: 'Agenda', intro: '', canonical,
      metaDesc: 'Wat is er te doen op de dag dat je vrij bent? Alle garagesales, rommelroutes, rommelmarkten en beurzen per dag, vandaag, dit weekend of op een datum die jij kiest.',
      jsonLd: { '@context': 'https://schema.org', '@graph': [kruimels('Agenda', canonical),
        ...(lijst.length ? [{ '@type': 'ItemList', name: titel, itemListElement: lijst.slice(0, 20).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${h.baseFor(s.land)}/v/${s.id}`, name: s.title })) }] : [])] } }, main);
  }

  return { categorie, kringloop, agenda, heeft: pad => !!TEKST[pad] };
}
