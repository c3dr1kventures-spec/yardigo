// YardiGo kaartpagina: één pagina met twee weergaven.
//   /kaart  Ontdekken: lijst links, kaart rechts (telefoon: kaart boven). De lijst
//           toont wat er op de kaart te zien is en volgt de kaart; verkopen met een
//           datum en vaste plekken (kringloop enz.) staan apart, met eigen aantallen.
//   /route  Mijn route: dezelfde kaart met alleen je stops. De stoplijst, dagregel en
//           balk tekent site/route.js (de enige bron van je route), het detailkaartje
//           site/routepagina.js.
// Wisselen laadt niets opnieuw: zoom, plek, filters en lagen van Ontdekken blijven
// staan, ook na verversen en met de terugknop. Data en kaart: site/kaart.js.
(function () {
  'use strict';

  var K, R, kaart, alles = [], geladen = false, popup;
  var weergave = window.YG_WEERGAVE === 'route' ? 'route' : 'ontdek';
  var STAND = 'yg-kaart-stand';
  var state = { plek: null, wanneer: 'alles', soorten: { oprit: true, route: true, markt: true, kerst: true, beurs: false }, gekozen: null };
  var MAX_RIJEN = 60;
  var $ = function (id) { return document.getElementById(id); };

  // Lagen: kerstmarkten zijn een eigen laag naast de andere markten (9 dec 2026).
  // Standaard aan: opritverkoop, rommelroutes, markten, kerstmarkten; beurzen uit.
  function laagVan(v) { return v.kerst ? 'kerst' : v.soort; }
  function telt(v) { return !!state.soorten[laagVan(v)]; }
  function huidig() {
    var lijst = K.voegSamen(K.inPeriode(alles, K.periode(state.wanneer)));
    return lijst.filter(telt);
  }
  function inPeriode(w) { return K.voegSamen(K.inPeriode(alles, K.periode(w))); }
  function soortKnoppen() {
    var rij = inPeriode(state.wanneer);
    document.querySelectorAll('[data-soort]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(!!state.soorten[b.getAttribute('data-soort')]));
    });
    $('kerst').hidden = !alles.some(function (v) { return v.kerst; });
    $('kerst-n').textContent = rij.filter(function (v) { return v.kerst; }).length;
    var aan = document.querySelectorAll('[data-groep="wat"] [aria-pressed="true"]:not([hidden])').length;
    $('nu-wat').textContent = aan;
    $('snel-kringloop').setAttribute('aria-pressed', $('winkels').getAttribute('aria-pressed'));
    $('filters-klaar').textContent = YG.t('kp.show', { n: rij.filter(telt).length });
  }

  // Bij een periode van meer dan één weekend krijgen kaartjes een datum.
  function losseDag() { return /^\d{4}-/.test(state.wanneer); }
  function metDatum() { return state.wanneer === 'alles' || state.wanneer === 'volgend'; }
  function zet() { kaart.zet(huidig(), state.plek, { metDatum: metDatum() }); }

  // Keuzes in de link, zodat delen, verversen en terug hetzelfde beeld geven.
  var STANDAARD_SOORTEN = 'oprit,route,markt,kerst';
  function linkNu() {
    var q = new URLSearchParams(weergave === 'ontdek' ? location.search : '');
    ['lat', 'lng', 'p', 'w', 'soort', 'id', 'laag'].forEach(function (k) { q.delete(k); });
    var aan = Object.keys(state.soorten).filter(function (k) { return state.soorten[k]; }).join(',');
    if (aan !== STANDAARD_SOORTEN) q.set('soort', aan || 'geen');
    if (state.plek) { q.set('lat', state.plek.lat.toFixed(4)); q.set('lng', state.plek.lng.toFixed(4)); q.set('p', state.plek.naam); }
    if (state.wanneer !== 'alles') q.set('w', state.wanneer);
    var x = q.toString();
    return '/kaart' + (x ? '?' + x : '');
  }
  // De stand van Ontdekken (uitsnede en filters), alleen voor dit tabblad.
  function bewaarStand() {
    if (weergave !== 'ontdek' || !kaart.map._loaded) return;
    var c = kaart.map.getCenter();
    try { sessionStorage.setItem(STAND, JSON.stringify({ lat: c.lat, lng: c.lng, z: kaart.map.getZoom(), w: state.wanneer, soorten: state.soorten, plek: state.plek, url: linkNu() })); } catch (e) { /* geen opslag */ }
  }
  function leesStand() { try { return JSON.parse(sessionStorage.getItem(STAND)); } catch (e) { return null; } }
  function bewaarInLink() {
    if (weergave !== 'ontdek') return;
    history.replaceState(history.state, '', linkNu());
    bewaarStand();
  }

  function dagknoppen() {
    var opties = [['vandaag', YG.t('when.today')], ['weekend', YG.t('when.weekend')], ['volgend', YG.t('home.next')], ['alles', YG.t('when.all')]];
    $('dagen').innerHTML = opties.map(function (o) {
      var n = inPeriode(o[0]).filter(telt).length;
      return '<button class="yg-chip yg-chip--day" type="button" data-w="' + o[0] + '" aria-pressed="' + (o[0] === state.wanneer) + '">' +
        K.esc(o[1]) + ' <span class="yg-count yg-num">' + n + '</span></button>';
    }).join('');
    var dag = $('datum');
    dag.min = K.vandaagISO();
    dag.value = losseDag() ? state.wanneer : '';
    $('datum-label').classList.toggle('is-aan', losseDag());
    $('nu-wanneer').textContent = losseDag() ? K.label({ dagen: [state.wanneer] }, true) : opties.filter(function (o) { return o[0] === state.wanneer; }).map(function (o) { return o[1]; })[0];
    soortKnoppen();
  }
  function kiesWanneer(w) {
    state.wanneer = w;
    YG.meet('filter_used', null, { filter: 'wanneer', waarde: losseDag() ? 'datum' : w });
    sluitPopup(); dagknoppen(); zet(); bewaarInLink();
  }

  // ── Lijst: verkopen in beeld, daaronder de vaste plekken die aan staan ──
  function rijKlasse(v) { return 'yg-tag yg-tag--inline' + (v.soort === 'route' ? ' yg-tag--route' : v.soort === 'oprit' ? ' yg-tag--oprit' : v.soort === 'beurs' ? ' yg-tag--beurs' : '') + (v.kerst ? ' yg-tag--kerst' : ''); }
  function km(v) { return '<span class="yg-km yg-num">' + (v.km < 1 ? '&lt; 1' : Math.round(v.km)) + ' ' + YG.t('unit.km') + '</span>'; }
  function inBeeld(rij) {
    var grens = kaart.map.getBounds(), midden = state.plek || kaart.map.getCenter();
    return rij.filter(function (v) { return grens.contains([v.lat, v.lng]); })
      .map(function (v) { return Object.assign(v, { km: K.afstand(midden, v) }); })
      .sort(function (a, b) { return a.km - b.km; });
  }
  function lijst(zichtbaar) {
    if (weergave !== 'ontdek') return;
    if (geladen) {
      var rijen = inBeeld(zichtbaar);
      $('res').removeAttribute('data-i18n');
      $('res').textContent = YG.t(rijen.length === 1 ? 'kp.inView1' : 'map.inView', { n: rijen.length });
      $('sort').textContent = rijen.length ? YG.t('map.sortNear') : '';
      $('meer').hidden = rijen.length <= MAX_RIJEN;
      $('meer').textContent = YG.t('map.more', { n: rijen.length - MAX_RIJEN });
      leeg(rijen.length);
      var ol = $('lijst');
      ol.innerHTML = '';
      rijen.slice(0, MAX_RIJEN).forEach(function (v) { ol.appendChild(rij(v)); });
      K.liveVul();
    }
    vasteLijst();
    bewaarStand();
  }
  function rij(v) {
    var li = document.createElement('li');
    li.className = 'yg-kp-rij';
    li.innerHTML = '<a class="yg-row' + (state.gekozen === v.id ? ' is-hot' : '') + '" href="' + K.link(v) + '" data-id="' + K.esc(v.id) + '"' + (v.foto ? ' data-groot="' + K.esc(v.foto) + '"' : '') + '>' +
      '<span class="' + rijKlasse(v) + '">' + K.esc(metDatum() ? K.label(v, true) : v.dagen.map(K.dagKort).join(' + ')) + '</span>' +
      '<span style="min-width:0"><strong>' + K.esc(v.titel) + '</strong><span class="yg-meta">' + K.esc([K.soortTekst(v), v.plaats, K.tijden(v)].filter(Boolean).join(', ')) + ' · ' + km(v) + '</span>' + K.livePlek(v) + '</span></a>' + (R ? R.knop(K.stopVan(v), 'yg-routeknop--klein') : '');
    var a = li.firstChild;
    a.addEventListener('mouseenter', function () { kaart.licht(v.id, true); });
    a.addEventListener('mouseleave', function () { kaart.licht(v.id, false); });
    a.addEventListener('focus', function () { kaart.licht(v.id, true); });
    a.addEventListener('blur', function () { kaart.licht(v.id, false); });
    // Eerste klik toont de verkoop op de kaart; de link zelf opent de pagina.
    YG.meetLijst(a);
    a.addEventListener('click', function (e) {
      YG.meet('search_result_click', v.id);
      if (state.gekozen === v.id) return;
      e.preventDefault();
      open(v, true);
    });
    return li;
  }

  // Geen verkopen in beeld: zeg wat er wél is en geef één klik daarheen. De keuze
  // van de bezoeker verandert pas als die er zelf op klikt.
  function leeg(n) {
    var el = $('leeg');
    el.hidden = n > 0;
    if (n) { el.innerHTML = ''; return; }
    var grens = kaart.map.getBounds(), knoppen = '', tekst = YG.t('kp.none');
    var straks = state.wanneer === 'alles' ? null : inPeriode('alles').filter(function (v) { return telt(v) && v.dagen[0] >= K.periode(state.wanneer)[0] && grens.contains([v.lat, v.lng]); })
      .sort(function (a, b) { return a.dagen[0] < b.dagen[0] ? -1 : 1; })[0];
    if (straks) {
      tekst += ' ' + YG.t('kp.later', { t: straks.titel, d: K.dagLang(straks.dagen[0]) });
      knoppen += '<button type="button" class="yg-btn yg-btn--outline" data-doe="alles">' + K.esc(YG.t('kp.showAll')) + '</button>';
    }
    if (huidig().length) knoppen += '<button type="button" class="yg-btn yg-btn--outline" data-doe="dichtbij">' + K.esc(YG.t('kp.nearest')) + '</button>';
    if ($('winkels').getAttribute('aria-pressed') !== 'true') knoppen += '<button type="button" class="yg-btn yg-btn--outline" data-doe="kringloop">' + K.esc(YG.t('kp.showThrift')) + '</button>';
    el.innerHTML = '<p>' + K.esc(tekst) + '</p><div class="yg-btns">' + knoppen + '</div>';
  }
  function leegKlik(e) {
    var b = e.target.closest('[data-doe]');
    if (!b) return;
    var wat = b.getAttribute('data-doe');
    if (wat === 'alles') kiesWanneer('alles');
    else if (wat === 'kringloop') $('winkels').click();
    else {
      var c = kaart.map.getCenter(), best = huidig().map(function (v) { return { v: v, km: K.afstand(c, v) }; }).sort(function (x, y) { return x.km - y.km; })[0];
      if (best) kaart.map.fitBounds(L.latLngBounds([[c.lat, c.lng], [best.v.lat, best.v.lng]]), { padding: [50, 50], maxZoom: 12 });
    }
    $('res').focus({ preventScroll: true });
  }

  // Vaste plekken (kringloop, vintage, weekmarkt …) die aan staan en in beeld zijn.
  // Openingstijden alleen als OpenStreetMap ze kent; anders zeggen we dat.
  var vast = {}, MAX_VAST = 30;
  function vasteLijst() {
    var alle = [];
    Object.keys(vast).forEach(function (k) { (vast[k] || []).forEach(function (p) { p._laag = k; alle.push(p); }); });
    $('vast').hidden = !alle.length;
    if (!alle.length) return;
    var rijen = inBeeld(alle), dag = losseDag() ? state.wanneer : K.vandaagISO(), bekend = 0, open_ = 0;
    var info = function (p) {
      if (p._laag === 'kramen') return { naam: K.kraamTitel(p), sub: '', stop: K.stopKraam(p) };
      var winkel = p._laag === 'winkels' || p._laag === 'vintage';
      return { naam: p.naam || (winkel ? K.winkelSoort(p) : K.plekSoort(p)), sub: winkel ? K.winkelSoort(p) : K.plekSoort(p), stop: winkel ? K.stopWinkel(p) : K.stopPlek(p), winkel: winkel };
    };
    var html = rijen.map(function (p, i) {
      var x = info(p), tijd = '', o = x.winkel && R && R.openOp ? R.openOp(p.tijden, dag) : null;
      if (o) { bekend++; if (o.length) open_++; }
      if (i >= MAX_VAST) return '';
      if (x.winkel) tijd = o ? (o.length ? YG.t(losseDag() ? 'kp.openThat' : 'kp.openToday', { t: o.map(function (b) { return uur(b[0]) + '-' + uur(b[1]); }).join(', ') }) : YG.t(losseDag() ? 'kp.closedThat' : 'kp.closedToday')) : YG.t('kp.checkHours');
      return '<li class="yg-kp-rij"><button type="button" class="yg-row yg-row--vast" data-vast="' + i + '"><span class="yg-mark yg-mark--' + ({ winkels: 'winkel', vintage: 'winkel', kramen: 'oliebol' }[p._laag] || p._laag) + '" aria-hidden="true"></span>' +
        '<span style="min-width:0"><strong>' + K.esc(x.naam) + '</strong><span class="yg-meta">' + K.esc([x.sub !== x.naam ? x.sub : '', p.plaats].filter(Boolean).join(', ')) + ' · ' + km(p) + '</span>' + (tijd ? '<span class="yg-meta">' + K.esc(tijd) + '</span>' : '') + '</span></button>' +
        (R && x.stop ? R.knop(x.stop, 'yg-routeknop--klein') : '') + '</li>';
    }).join('');
    $('vast-kop').textContent = YG.t(rijen.length === 1 ? 'kp.fixedN1' : 'kp.fixedN', { n: rijen.length });
    $('vast-open').textContent = bekend ? YG.t(losseDag() ? 'kp.openNThat' : 'kp.openN', { n: open_, m: bekend }) : '';
    var ol = $('vast-lijst');
    ol.innerHTML = html;
    ol._rijen = rijen;
    $('vast-meer').hidden = rijen.length <= MAX_VAST;
    $('vast-meer').textContent = YG.t('map.more', { n: rijen.length - MAX_VAST });
  }
  function uur(m) { return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); }
  function zetVast(naam, rij) { vast[naam] = rij; if (kaart.map._loaded && weergave === 'ontdek') vasteLijst(); soortKnoppen(); }
  function vastPopup(p) {
    sluitPopup();
    var html = p._laag === 'kramen' ? K.kraamPopupHtml(p) : p._laag === 'winkels' || p._laag === 'vintage' ? K.winkelPopupHtml(p) : K.plekPopupHtml(p);
    popup = L.popup({ className: 'yg-popup', offset: [0, -11], autoPanPaddingTopLeft: [20, 20], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
      .setLatLng([p.lat, p.lng]).setContent(html).openOn(kaart.map);
  }

  function sluitPopup() { if (popup) { kaart.map.closePopup(popup); popup = null; } state.gekozen = null; }

  // Compacte deelknop in het popupje (site/delen.js); de klik vangt de kaart zelf op.
  function deelKnop() {
    return '<button type="button" class="yg-btn yg-btn--outline yg-popup__deel" aria-haspopup="true" aria-label="' + K.esc(YG.t('det.share')) + '" title="' + K.esc(YG.t('det.share')) + '">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg></button>';
  }
  function gekozen() {
    var id = state.gekozen;
    if (!id) return null;
    // Met dagen binnen de gekozen periode, zodat de deeltekst de juiste dag noemt.
    return K.voegSamen(K.inPeriode(alles, K.periode(state.wanneer))).filter(function (x) { return x.id === id; })[0] ||
      alles.filter(function (x) { return x.id === id; })[0] || null;
  }

  // De bordjes komen pas bij het eerste kaartje van een markt binnen; het
  // kaartje gaat meteen open en krijgt het bordje erbij zodra de lijst er is.
  var bordjes = null;
  function open(v, centreer) {
    if (!bordjes && v.soort !== 'oprit') K.bordjes().then(function (m) {
      bordjes = m;
      if (m[v.id] && state.gekozen === v.id && popup && popup.isOpen()) open(v, false);
    });
    state.gekozen = v.id;
    kaart.kies(v.id);
    var dagen = v.dagen.map(K.dagLang).join(' ' + YG.t('time.and') + ' ');
    var route = 'https://www.google.com/maps/dir/?api=1&destination=' + v.lat.toFixed(5) + ',' + v.lng.toFixed(5);
    // Affiche of eigen foto bovenin; tik = schermvullend (Christian, 4 dec 2026).
    // Plaatje groeit mee met de kaart, zodat het popupje op de telefoon past.
    var kaartH = kaart.map.getSize().y, klein = kaartH < 420;
    var fotoH = Math.round(Math.max(64, Math.min(160, kaartH - 215)));
    var foto = v.foto ? '<button type="button" class="yg-popup__foto" aria-label="' + K.esc(YG.t('img.enlarge')) + '"><img style="height:' + fotoH + 'px" src="' + K.esc(v.foto) + '" alt="' + K.esc(YG.t('home.poster', { t: v.titel })) + '"></button>' : '';
    var html = '<div data-mo="' + K.esc(v.id) + '">' + foto + '<h3>' + K.esc(v.titel) + '</h3><p>' + K.esc(dagen) + (v.begin ? ', ' + K.esc(K.tijden(v)) : '') + '<br>' + K.esc(v.plaats) +
      (v.benadering ? '<br>' + K.esc(YG.t('map.approx')) : '') + '</p>' +
      (v.soort !== 'oprit' && bordjes && bordjes[v.id] ? K.bordje(bordjes[v.id], true) : '') +
      '<div class="yg-btns"><a class="yg-btn yg-btn--primary" href="' + K.link(v) + '">' + K.esc(YG.t('map.view')) + '</a>' + K.routeKnop(K.stopVan(v)) +
      deelKnop() + '</div></div>';
    // Eerst centreren, dan openen: het popupje schuift de kaart daarna zelf bij.
    if (centreer) kaart.map.panTo([v.lat, v.lng], { animate: false });
    popup = L.popup({ className: 'yg-popup', offset: [0, -16], autoPanPaddingTopLeft: [20, klein ? 8 : 70], autoPanPaddingBottomRight: [20, klein ? 8 : 20], maxWidth: 300 }).setLatLng([v.lat, v.lng]).setContent(html).openOn(kaart.map);
    document.querySelectorAll('.yg-row.is-hot').forEach(function (x) { x.classList.remove('is-hot'); });
    var rij = document.querySelector('.yg-row[data-id="' + v.id + '"]');
    if (rij) { rij.classList.add('is-hot'); rij.scrollIntoView({ block: 'nearest' }); }
  }

  // /kaart?id=<listing>: inzoomen op die verkoop met het popupje open en de rest
  // eromheen (link onder Facebook-posts, 9 dec 2026). Ligt hij in dit of
  // volgend weekend, dan toont de kaart alleen dat weekend. Niet gevonden
  // (voorbij of offline): gewoon de kaart.
  function focus(id) {
    var ruw = id && alles.find(function (x) { return x.id === id; });
    if (!ruw) return false;
    var vrij = function (w) { var p = K.periode(w); return ruw.van <= p[1] && ruw.tot >= p[0]; };
    state.wanneer = vrij('weekend') ? 'weekend' : vrij('volgend') ? 'volgend' : 'alles';
    state.soorten[laagVan(ruw)] = true;
    state.plek = { naam: ruw.plaats, lat: ruw.lat, lng: ruw.lng };
    $('plaats').value = ruw.plaats || '';
    // Zo ver uitzoomen dat de 5 dichtstbijzijnde andere verkopen (max 25 km) ook in beeld zijn.
    var lijst = huidig();
    var buren = lijst.filter(function (x) { return x.id !== id; })
      .map(function (x) { return { x: x, km: K.afstand(ruw, x) }; })
      .filter(function (b) { return b.km <= 25; })
      .sort(function (a, b) { return a.km - b.km; }).slice(0, 5);
    if (buren.length) {
      kaart.map.fitBounds(L.latLngBounds([[ruw.lat, ruw.lng]].concat(buren.map(function (b) { return [b.x.lat, b.x.lng]; }))),
        { padding: [40, 40], maxZoom: 12, animate: false });
    } else kaart.map.setView([ruw.lat, ruw.lng], 11, { animate: false });
    dagknoppen(); zet();
    var v = lijst.find(function (x) { return x.id === id; }) || lijst.find(function (x) {
      return x.titel.toLowerCase() === ruw.titel.toLowerCase() && Math.abs(x.lat - ruw.lat) < 0.003 && Math.abs(x.lng - ruw.lng) < 0.003;
    });
    if (v) open(v, true);
    bewaarStand();
    return true;
  }

  // Schermvullend beeld; tik ernaast of Escape sluit weer. Met een verkoop erbij
  // komt er onderaan een deelknop (site/delen.js).
  function vergroot(src, alt, v) {
    if (window.YGDelen && v) { YGDelen.vergroot(v, src, alt); return; }
    var laag = document.createElement('div');
    laag.className = 'yg-lightbox';
    laag.setAttribute('role', 'dialog'); laag.setAttribute('aria-modal', 'true'); laag.setAttribute('aria-label', alt);
    laag.innerHTML = '<img src="' + K.esc(src) + '" alt="' + K.esc(alt) + '"><button type="button" class="yg-lightbox__dicht" aria-label="' + K.esc(YG.t('img.close')) + '">×</button>';
    var terug = document.activeElement;
    function dicht() { document.removeEventListener('keydown', toets); laag.remove(); if (terug && terug.focus) terug.focus(); }
    function toets(e) { if (e.key === 'Escape') dicht(); }
    laag.addEventListener('click', dicht);
    document.addEventListener('keydown', toets);
    document.body.appendChild(laag);
    laag.querySelector('button').focus();
  }

  function zetPlek(p, zoom) {
    state.plek = p;
    if (p) { K.bewaarPlek(p); $('plaats').value = p.naam === YG.t('loc.mine') ? '' : p.naam; kaart.map.setView([p.lat, p.lng], zoom || 10); }
    zet();
    bewaarInLink();
  }

  // Telefoon: de lijn tussen kaart en lijst is te verslepen (Christian, 4 dec 2026).
  // Ver weg van de standaardverhouding verschijnt een knop met pijltjes die
  // terugzet; dubbeltikken op de greep doet hetzelfde. De keuze wordt onthouden.
  var STANDAARD = 46, MIN = 15, MAX = 85;
  function greep() {
    var g = $('greep'), terug = $('greep-terug'), split = document.querySelector('.yg-split');
    if (!g || !split) return;
    var telefoon = window.matchMedia('(max-width: 959px)');
    var pct = STANDAARD, raf = 0;
    function herteken() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; kaart.map.invalidateSize({ pan: false }); }); }
    function zet(p, bewaar) {
      pct = Math.max(MIN, Math.min(MAX, p));
      split.style.setProperty('--yg-kaart-h', pct.toFixed(1) + '%');
      g.setAttribute('aria-valuenow', String(Math.round(pct)));
      var ver = Math.abs(pct - STANDAARD) > 12;
      terug.hidden = !ver;
      terug.classList.toggle('is-omhoog', pct > STANDAARD);
      herteken();
      if (bewaar) { try { localStorage.setItem('yg-kaart-h', pct === STANDAARD ? '' : String(Math.round(pct))); } catch (e) {} }
    }
    g.setAttribute('aria-valuemin', String(MIN)); g.setAttribute('aria-valuemax', String(MAX));
    var bewaard = NaN;
    try { bewaard = parseFloat(localStorage.getItem('yg-kaart-h')); } catch (e) {}
    if (telefoon.matches && isFinite(bewaard)) zet(bewaard, false); else g.setAttribute('aria-valuenow', String(STANDAARD));

    var sleept = false;
    g.addEventListener('pointerdown', function (e) {
      if (!telefoon.matches) return;
      sleept = true; g.classList.add('is-bezig');
      try { g.setPointerCapture(e.pointerId); } catch (x) {}
      e.preventDefault();
    });
    g.addEventListener('pointermove', function (e) {
      if (!sleept) return;
      var r = split.getBoundingClientRect();
      zet((e.clientY - r.top) / r.height * 100, false);
    });
    function los() { if (!sleept) return; sleept = false; g.classList.remove('is-bezig'); zet(pct, true); }
    g.addEventListener('pointerup', los);
    g.addEventListener('pointercancel', los);
    g.addEventListener('dblclick', function () { zet(STANDAARD, true); });
    g.addEventListener('keydown', function (e) {
      var stap = { ArrowUp: -5, ArrowDown: 5 }[e.key];
      if (stap) { e.preventDefault(); zet(pct + stap, true); }
      else if (e.key === 'Home' || e.key === 'Enter') { e.preventDefault(); zet(STANDAARD, true); }
    });
    terug.addEventListener('click', function () { zet(STANDAARD, true); });
    // Naar breed scherm en terug: op de computer staan lijst en kaart naast elkaar.
    telefoon.addEventListener && telefoon.addEventListener('change', function () { herteken(); });
  }

  function fout(tekst, opnieuw) {
    var el = $('fout');
    el.hidden = !tekst;
    el.innerHTML = tekst ? '<p>' + K.esc(tekst) + '</p>' + (opnieuw ? '<button type="button" class="yg-btn yg-btn--outline">' + K.esc(YG.t('kp.retry')) + '</button>' : '') : '';
    if (tekst && opnieuw) el.querySelector('button').addEventListener('click', function () { fout(''); haal(); });
  }

  // ── Ontdekken ↔ Mijn route ─────────────────────────────────────────────
  var TITEL = {};
  function zetWeergave(w, hoe) {
    var anders = w !== weergave;
    if (anders && weergave === 'ontdek') bewaarStand();
    if (anders) sluitPopup();
    weergave = window.YG_WEERGAVE = w;
    document.body.setAttribute('data-weergave', w);
    document.querySelectorAll('[data-weergave-naar]').forEach(function (a) {
      if (a.getAttribute('data-weergave-naar') === w) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = YG.t(w === 'route' ? 'kp.titleRoute' : 'kp.titleMap');
    kaart.map.invalidateSize({ pan: false });
    var stand = w === 'ontdek' ? leesStand() : null;
    if (anders || hoe === 'start') {
      if (w === 'ontdek' && stand && isFinite(stand.lat) && anders) kaart.map.setView([stand.lat, stand.lng], stand.z, { animate: false });
      kaart.verberg(w === 'route');
      if (R) R.zicht(w === 'route');
      if (window.YGRoutePagina) YGRoutePagina.actief(w === 'route');
    }
    if (hoe === 'klik') history.pushState({ weergave: w }, '', w === 'route' ? '/route' : linkNu());
    else if (hoe === 'vervang' && (location.pathname !== '/route') === (w === 'route')) history.replaceState({ weergave: w }, '', w === 'route' ? '/route' : linkNu());
    if (hoe === 'klik') {
      if (w === 'route' && YG.meet) YG.meet('route_planner_open');
      var kop = $(w === 'route' ? 'yg-route-kop' : 'res');
      if (kop) kop.focus({ preventScroll: true });
    }
  }
  function weergaveVan(pad) { return /^\/route(\/|$)/.test(pad) ? 'route' : 'ontdek'; }
  function weergaveKnoppen() {
    // Links naar /kaart en /route op deze pagina wisselen de weergave (nieuw tabblad blijft kunnen).
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href="/kaart"], a[href="/route"]');
      if (!a || a.target) return;
      e.preventDefault();
      var w = weergaveVan(a.getAttribute('href'));
      if (w !== weergave) zetWeergave(w, 'klik');
    });
    window.addEventListener('popstate', function () { zetWeergave(weergaveVan(location.pathname), 'terug'); });
    // route.js vraagt om de route te tonen (gedeelde link geopend, stop zonder kaart).
    document.addEventListener('yg-weergave', function (e) { zetWeergave(e.detail === 'route' ? 'route' : 'ontdek', 'vervang'); });
    document.addEventListener('yg-route-wijzig', teller);
    // Tik op een genummerde stop in Ontdekken: het gewone kaartje van die plek.
    document.addEventListener('yg-route-stop', function (e) {
      var st = e.detail.stop, v = alles.filter(function (x) { return x.id === st.id; })[0];
      if (v) { open(K.voegSamen([v])[0], false); return; }
      sluitPopup();
      popup = L.popup({ className: 'yg-popup', offset: [0, -12], maxWidth: 300 }).setLatLng([st.lat, st.lng])
        .setContent('<h3>' + K.esc(st.titel) + '</h3><p>' + K.esc([st.sub, st.plaats].filter(Boolean).join(', ')) + '</p><div class="yg-btns">' + R.knop(st) + '</div>').openOn(kaart.map);
    });
    teller();
  }
  var vorigAantal = null;
  function teller() {
    var n = R ? R.aantal() : 0, el = $('route-n');
    el.textContent = n; el.hidden = !n;
    el.setAttribute('aria-label', YG.t('kp.nStops', { n: n }));
    if (vorigAantal !== null && n > vorigAantal) { el.classList.remove('is-nieuw'); void el.offsetWidth; el.classList.add('is-nieuw'); }
    vorigAantal = n;
  }

  // ── Filters: breed in één blok, op de telefoon als onderblad ──────────
  function filterBlad() {
    var f = $('filters'), van = null;
    function open(groep, knop) {
      van = knop;
      f.setAttribute('data-open', groep);
      f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-labelledby', 'filters-kop');
      $('filters-kop').textContent = YG.t(groep === 'wanneer' ? 'kp.when' : 'kp.typesT');
      knop.setAttribute('aria-expanded', 'true');
      document.body.classList.add('yg-blad-open');
      $('filters-kop').focus();
    }
    function dicht() {
      if (!f.hasAttribute('data-open')) return;
      f.removeAttribute('data-open');
      f.setAttribute('role', 'group'); f.removeAttribute('aria-modal'); f.removeAttribute('aria-labelledby');
      document.body.classList.remove('yg-blad-open');
      if (van) { van.setAttribute('aria-expanded', 'false'); van.focus(); }
    }
    $('open-wanneer').addEventListener('click', function () { open('wanneer', this); });
    $('open-wat').addEventListener('click', function () { open('wat', this); });
    $('filters-dicht').addEventListener('click', dicht);
    $('filters-klaar').addEventListener('click', dicht);
    document.addEventListener('keydown', function (e) {
      if (!f.hasAttribute('data-open')) return;
      if (e.key === 'Escape') { dicht(); return; }
      if (e.key !== 'Tab') return;
      var el = [].slice.call(f.querySelectorAll('button, input')).filter(function (x) { return x.offsetParent; }), nu = document.activeElement;
      if (e.shiftKey && (nu === el[0] || nu === $('filters-kop'))) { e.preventDefault(); el[el.length - 1].focus(); }
      else if (!e.shiftKey && nu === el[el.length - 1]) { e.preventDefault(); el[0].focus(); }
    });
    document.addEventListener('click', function (e) {
      if (f.hasAttribute('data-open') && !f.contains(e.target) && !e.target.closest('.yg-filterknoppen') && document.contains(e.target)) dicht();
    });
    // Een dag kiezen is op de telefoon meteen klaar; soorten kun je stapelen.
    $('dagen').addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (b) { kiesWanneer(b.getAttribute('data-w')); dicht(); var nu = $('dagen').querySelector('[data-w="' + state.wanneer + '"]'); if (nu && nu.offsetParent) nu.focus(); } });
    $('datum').addEventListener('change', function () { if (this.value && this.value >= K.vandaagISO()) kiesWanneer(this.value); else if (!this.value && losseDag()) kiesWanneer('alles'); });
    $('snel-kringloop').addEventListener('click', function () { $('winkels').click(); });
    $('meer-lagen').addEventListener('click', function () { meerLagen($('lagen-meer').hidden); });
  }
  function meerLagen(aan) { $('lagen-meer').hidden = !aan; $('meer-lagen').setAttribute('aria-expanded', String(aan)); }

  function haal() {
    $('ontdek').setAttribute('aria-busy', 'true');
    K.laad().then(function (l) {
      alles = l; geladen = true;
      $('ontdek').removeAttribute('aria-busy');
      K.liveStart(alles);
      if (!focus(new URLSearchParams(location.search).get('id'))) { dagknoppen(); zet(); }
    }).catch(function (e) { console.error(e); $('ontdek').removeAttribute('aria-busy'); fout(YG.t('kp.loadFail'), true); });
  }

  function start() {
    K = window.YGKaart; R = window.YGRoute;
    var q = new URLSearchParams(location.search), w = q.get('w'), stand = leesStand();
    // Zelfde adres als daarnet in dit tabblad (ververst, terug van een verkoop) of
    // begonnen op /route: verder met de stand van toen.
    var zelfde = stand && isFinite(stand.lat) && isFinite(stand.z) && (weergave === 'route' || stand.url === location.pathname + location.search || (!location.search && stand.url));
    if (zelfde && stand.soorten && !location.search) { Object.assign(state.soorten, stand.soorten); w = stand.w; }
    if (['weekend', 'vandaag', 'volgend'].indexOf(w) > -1) state.wanneer = w;
    else if (w === 'za' || w === 'zo') state.wanneer = K.periode(w)[0];        // oude links
    else if (/^\d{4}-\d{2}-\d{2}$/.test(w || '') && w >= K.vandaagISO()) state.wanneer = w;
    // ?soort=oprit,route: alleen die soorten (ook ?soort=kerst van /kerstmarkten/ en Facebook).
    var soort = q.get('soort');
    if (soort) { var kies = soort.split(','); Object.keys(state.soorten).forEach(function (k) { state.soorten[k] = kies.indexOf(k) > -1; }); }
    var lat = parseFloat(q.get('lat')), lng = parseFloat(q.get('lng'));
    var plek = isFinite(lat) && isFinite(lng) ? { naam: q.get('p') || '', lat: lat, lng: lng } : (zelfde && stand.plek) || K.bewaardePlek();

    kaart = K.maakKaart($('kaart'), {
      maxKaartjes: 50,
      opKlik: function (v) { open(v, false); },
      opWijs: function (id, aan) { var a = document.querySelector('.yg-row[data-id="' + id + '"]'); if (a) a.classList.toggle('is-hot', aan || state.gekozen === id); },
      naTekenen: lijst,
      opKraam: function (k) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -11], autoPanPaddingTopLeft: [20, 70], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
          .setLatLng([k.lat, k.lng]).setContent(K.kraamPopupHtml(k)).openOn(kaart.map);
      },
      opWinkel: function (w) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -11], autoPanPaddingTopLeft: [20, 70], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
          .setLatLng([w.lat, w.lng]).setContent(K.winkelPopupHtml(w)).openOn(kaart.map);
      },
      opPlek: function (p) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -11], autoPanPaddingTopLeft: [20, 70], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
          .setLatLng([p.lat, p.lng]).setContent(K.plekPopupHtml(p)).openOn(kaart.map);
      }
    });

    // Tik op het affiche in een popupje: schermvullend. Via de kaart zelf, want
    // Leaflet zet de inhoud van een popup soms opnieuw neer.
    kaart.map.getContainer().addEventListener('click', function (e) {
      var deel = e.target.closest && e.target.closest('.yg-popup__deel');
      if (deel) { YGDelen.deel(gekozen(), 'pagina', deel); return; }
      var knop = e.target.closest && e.target.closest('.yg-popup__foto');
      if (!knop) return;
      var img = knop.querySelector('img');
      vergroot(img.getAttribute('src'), img.getAttribute('alt'), gekozen());
    });

    // Je route als genummerde stops op de kaart (site/route.js).
    if (R) R.opKaart(kaart.map);
    if (window.YGRoutePagina) YGRoutePagina.start(kaart.map);
    greep(); filterBlad(); weergaveKnoppen();

    // Extra lagen (kringloop, weekmarkt, boer, minibieb): standaard uit, zodat
    // de verkopen voorop staan (Christian, 1 dec 2026). Aanzetten wordt
    // onthouden; ?laag=<naam> zet een laag altijd aan. Een laag die na laden
    // leeg blijkt, krijgt geen knop.
    var vraagLaag = new URLSearchParams(location.search).get('laag');
    function laagKnop(id, naam, laden, opKaart) {
      var b = $(id), n = $(id + '-n'), bezig = null;
      if (!b) return;
      function zet(aan, bewaar) {
        b.setAttribute('aria-pressed', String(aan));
        if (bewaar) { try { localStorage.setItem('yg-laag-aan-' + naam, aan ? '1' : ''); } catch (e) {} }
        if (!aan) { opKaart([]); if (n) n.textContent = ''; soortKnoppen(); return; }
        b.setAttribute('aria-busy', 'true');
        (bezig || (bezig = laden())).then(function (l) {
          b.removeAttribute('aria-busy');
          if (!l.length) { b.hidden = true; return; }
          b.hidden = false;
          if (b.getAttribute('aria-pressed') !== 'true') return;
          if (n) n.textContent = l.length;
          opKaart(l); soortKnoppen();
        }).catch(function (e) { console.error(e); bezig = null; b.removeAttribute('aria-busy'); b.setAttribute('aria-pressed', 'false'); soortKnoppen(); fout(YG.t('kp.layerFail')); });
      }
      b.addEventListener('click', function () { YG.meet('filter_used', null, { filter: 'laag', waarde: naam }); zet(b.getAttribute('aria-pressed') !== 'true', true); });
      var aan = false;
      try { aan = localStorage.getItem('yg-laag-aan-' + naam) === '1'; } catch (e) {}
      if (vraagLaag === naam) aan = true;
      zet(aan, false);
    }
    // Kringloop en Vintage komen uit dezelfde lijst (één verzoek), maar zijn los te kiezen.
    function winkelLaag(id, naam, houd) {
      laagKnop(id, naam, function () { return K.winkels().then(function (l) { return l.filter(houd); }); }, function (l) {
        zetVast(id, l);
        kaart.winkels((vast.winkels || []).concat(vast.vintage || []));
      });
    }
    winkelLaag('winkels', 'kringloop', function (x) { return !K.isVintage(x); });
    winkelLaag('vintage', 'vintage', K.isVintage);
    ['weekmarkt', 'boer', 'ruilkast'].forEach(function (laag) {
      laagKnop('laag-' + laag, laag, function () { return K.plekken(laag); }, function (l) { kaart.plekken(laag, l); zetVast(laag, l); });
    });
    if (document.querySelector('#lagen-meer [aria-pressed="true"]')) meerLagen(true);
    // Oliebollenkramen (seizoen): knop verschijnt alleen als er kramen zijn,
    // en staat dan standaard aan (uit te zetten; keuze blijft per tabblad).
    var kraamLijst = [];
    function zetKramen(aan) {
      $('kramen').setAttribute('aria-pressed', String(aan));
      kaart.kramen(aan ? kraamLijst : []); zetVast('kramen', aan ? kraamLijst : []);
      if (aan) meerLagen(true);
      try { sessionStorage.setItem('yg-kramen-aan', aan ? '1' : ''); } catch (e) {}
    }
    K.kramen().then(function (l) {
      kraamLijst = l || [];
      if (!kraamLijst.length) return;
      $('kramen').hidden = false; $('kramen-legenda').hidden = false;
      $('kramen-n').textContent = kraamLijst.length;
      // Standaard uit (Christian, 9 dec 2026); aan als je hem deze sessie aanzette of via ?laag=oliebollen.
      var aan = false; try { aan = sessionStorage.getItem('yg-kramen-aan') === '1'; } catch (e) {}
      zetKramen(aan || new URLSearchParams(location.search).get('laag') === 'oliebollen');
    }).catch(function (e) { console.error(e); });
    $('kramen').addEventListener('click', function () { YG.meet('filter_used', null, { filter: 'laag', waarde: 'oliebollen' }); zetKramen($('kramen').getAttribute('aria-pressed') !== 'true'); });

    // Pas na de klik opnieuw tekenen: Leaflet sluit de popup vóór het de klik op
    // een andere pin afhandelt. Meteen tekenen haalde die pin weg en dan deed de klik niets.
    kaart.map.on('popupclose', function () { state.gekozen = null; setTimeout(function () { kaart.kies(state.gekozen); }, 0); });

    if (plek && typeof plek.lat === 'number') { state.plek = plek; $('plaats').value = plek.naam === YG.t('loc.mine') ? '' : plek.naam; kaart.map.setView([plek.lat, plek.lng], 10); }
    if (zelfde) kaart.map.setView([stand.lat, stand.lng], stand.z);
    else if (!state.plek) kaart.map.setView([K.NL_MIDDEN.lat, K.NL_MIDDEN.lng], 8);

    $('in').addEventListener('click', function () { kaart.map.zoomIn(); });
    $('uit').addEventListener('click', function () { kaart.map.zoomOut(); });
    $('hier').addEventListener('click', function () {
      if (!navigator.geolocation) { fout(YG.t('home.locFail')); return; }
      navigator.geolocation.getCurrentPosition(function (pos) {
        fout(''); if (weergave === 'route') { kaart.map.setView([pos.coords.latitude, pos.coords.longitude], 13); return; }
        zetPlek({ naam: YG.t('loc.mine'), lat: pos.coords.latitude, lng: pos.coords.longitude }, 11);
      }, function () { fout(YG.t('home.locFail')); }, { timeout: 8000, maximumAge: 600000 });
    });

    document.querySelectorAll('[data-soort]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = b.getAttribute('data-soort');
        state.soorten[s] = !state.soorten[s];
        YG.meet('filter_used', null, { filter: 'soort', waarde: s });
        sluitPopup(); dagknoppen(); zet(); bewaarInLink();
      });
    });

    $('zoek').addEventListener('submit', function (e) {
      e.preventDefault();
      K.zoekPlaats($('plaats').value, alles).then(function (p) {
        K.meetZoek(p, huidig());
        if (!p) { fout(YG.t('home.placeFail')); return; }
        fout(''); sluitPopup(); if (weergave === 'route') zetWeergave('ontdek', 'klik'); zetPlek(p, 10);
      });
    });

    $('leeg').addEventListener('click', leegKlik);
    $('vast-lijst').addEventListener('click', function (e) { var b = e.target.closest('[data-vast]'); if (b) vastPopup(this._rijen[+b.getAttribute('data-vast')]); });
    zetWeergave(weergave, 'start');
    haal();
    window.addEventListener('pagehide', bewaarStand);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
