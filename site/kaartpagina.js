// YardiGo nieuwe kaartpagina (/kaart): lijst links, kaart rechts
// (op de telefoon kaart boven, lijst eronder). De lijst toont wat er op de
// kaart te zien is en volgt de kaart als je schuift of zoomt; wijs je een
// rij aan, dan licht het kaartje op en andersom. Data en kaart: /site/kaart.js.
(function () {
  'use strict';

  var K, kaart, alles = [], popup;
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
  function soortKnoppen() {
    document.querySelectorAll('[data-soort]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(!!state.soorten[b.getAttribute('data-soort')]));
    });
    var k = $('kerst');
    if (!k) return;
    var n = K.voegSamen(K.inPeriode(alles, K.periode(state.wanneer))).filter(function (v) { return v.kerst; }).length;
    k.hidden = !alles.some(function (v) { return v.kerst; });
    $('kerst-n').textContent = n;
  }

  // Bij een periode van meer dan één weekend krijgen kaartjes een datum.
  function metDatum() { return state.wanneer === 'alles' || state.wanneer === 'volgend'; }
  function zet() { kaart.zet(huidig(), state.plek, { metDatum: metDatum() }); }

  function bewaarInLink() {
    var q = new URLSearchParams(location.search);
    ['lat', 'lng', 'p', 'w', 'soort'].forEach(function (k) { q.delete(k); });
    var aan = Object.keys(state.soorten).filter(function (k) { return state.soorten[k]; });
    if (aan.length === 1 && aan[0] === 'kerst') q.set('soort', 'kerst');
    if (state.plek) { q.set('lat', state.plek.lat.toFixed(4)); q.set('lng', state.plek.lng.toFixed(4)); q.set('p', state.plek.naam); }
    if (state.wanneer !== 'alles') q.set('w', state.wanneer);
    var s = q.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }

  function dagknoppen() {
    var opties = [['alles', YG.t('when.all')], ['weekend', YG.t('when.weekend')]];
    var w = K.periode('weekend');
    if (w[0] !== w[1]) { opties.push(['za', K.dagKort(w[0]) + ' ' + Number(w[0].slice(8))]); opties.push(['zo', K.dagKort(w[1]) + ' ' + Number(w[1].slice(8))]); }
    opties.push(['vandaag', YG.t('when.today')], ['volgend', YG.t('home.next')]);
    $('dagen').innerHTML = opties.map(function (o) {
      var n = K.voegSamen(K.inPeriode(alles, K.periode(o[0]))).filter(telt).length;
      return '<button class="yg-chip yg-chip--day" type="button" data-w="' + o[0] + '" aria-pressed="' + (o[0] === state.wanneer) + '">' +
        K.esc(o[1]) + ' <span class="yg-count yg-num">' + n + '</span></button>';
    }).join('');
    soortKnoppen();
    $('dagen').querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () { state.wanneer = b.getAttribute('data-w'); YG.meet('filter_used', null, { filter: 'wanneer', waarde: state.wanneer }); sluitPopup(); dagknoppen(); zet(); bewaarInLink(); });
    });
  }

  // Lijst = wat er nu op de kaart te zien is.
  function lijst(zichtbaar) {
    var grens = kaart.map.getBounds();
    var midden = state.plek || { lat: kaart.map.getCenter().lat, lng: kaart.map.getCenter().lng };
    var rijen = zichtbaar.filter(function (v) { return grens.contains([v.lat, v.lng]); })
      .map(function (v) { return Object.assign(v, { km: K.afstand(midden, v) }); })
      .sort(function (a, b) { return a.km - b.km; });

    $('res').textContent = YG.t('map.inView', { n: rijen.length });
    $('sort').textContent = YG.t('map.sortNear');
    $('leeg').hidden = rijen.length > 0;
    $('meer').hidden = rijen.length <= MAX_RIJEN;
    $('meer').textContent = YG.t('map.more', { n: rijen.length - MAX_RIJEN });

    var ol = $('lijst');
    ol.innerHTML = '';
    rijen.slice(0, MAX_RIJEN).forEach(function (v) {
      var li = document.createElement('li');
      var cls = 'yg-tag yg-tag--inline' + (v.soort === 'route' ? ' yg-tag--route' : v.soort === 'oprit' ? ' yg-tag--oprit' : v.soort === 'beurs' ? ' yg-tag--beurs' : '') + (v.kerst ? ' yg-tag--kerst' : '');
      li.innerHTML = '<a class="yg-row' + (state.gekozen === v.id ? ' is-hot' : '') + '" href="' + K.link(v) + '" data-id="' + K.esc(v.id) + '"' + (v.foto ? ' data-groot="' + K.esc(v.foto) + '"' : '') + '>' +
        '<span class="' + cls + '">' + K.esc(metDatum() ? K.label(v, true) : v.dagen.map(K.dagKort).join(' + ')) + '</span>' +
        '<span style="min-width:0"><strong>' + K.esc(v.titel) + '</strong><span class="yg-meta">' + K.esc([v.plaats, K.tijden(v)].filter(Boolean).join(', ')) + '</span></span>' +
        '<span class="yg-km yg-num">' + Math.round(v.km) + ' ' + YG.t('unit.km') + '</span></a>';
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
      ol.appendChild(li);
    });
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
    popup = L.popup({ className: 'yg-popup', offset: [0, -30], autoPanPaddingTopLeft: [20, klein ? 8 : 70], autoPanPaddingBottomRight: [20, klein ? 8 : 20], maxWidth: 300 }).setLatLng([v.lat, v.lng]).setContent(html).openOn(kaart.map);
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

  function fout(t) { $('fout').textContent = t || ''; $('fout').hidden = !t; }

  function start() {
    K = window.YGKaart;
    var q = new URLSearchParams(location.search);
    if (['weekend', 'vandaag', 'volgend', 'za', 'zo'].indexOf(q.get('w')) > -1) state.wanneer = q.get('w');
    // ?soort=kerst: alleen de kerstmarkten (link vanaf /kerstmarkten/ en Facebook).
    if (q.get('soort') === 'kerst') Object.keys(state.soorten).forEach(function (k) { state.soorten[k] = k === 'kerst'; });
    var lat = parseFloat(q.get('lat')), lng = parseFloat(q.get('lng'));
    var plek = isFinite(lat) && isFinite(lng) ? { naam: q.get('p') || '', lat: lat, lng: lng } : K.bewaardePlek();

    kaart = K.maakKaart($('kaart'), {
      maxKaartjes: 50,
      opKlik: function (v) { open(v, false); },
      opWijs: function (id, aan) { var a = document.querySelector('.yg-row[data-id="' + id + '"]'); if (a) a.classList.toggle('is-hot', aan || state.gekozen === id); },
      naTekenen: lijst,
      opKraam: function (k) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -8], autoPanPaddingTopLeft: [20, 70], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
          .setLatLng([k.lat, k.lng]).setContent(K.kraamPopupHtml(k)).openOn(kaart.map);
      },
      opWinkel: function (w) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -8], autoPanPaddingTopLeft: [20, 70], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
          .setLatLng([w.lat, w.lng]).setContent(K.winkelPopupHtml(w)).openOn(kaart.map);
      },
      opPlek: function (p) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -8], autoPanPaddingTopLeft: [20, 70], autoPanPaddingBottomRight: [20, 20], maxWidth: 300 })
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
    if (window.YGRoute) YGRoute.opKaart(kaart.map);
    greep();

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
        if (!aan) { opKaart([]); if (n) n.textContent = ''; return; }
        b.setAttribute('aria-busy', 'true');
        (bezig || (bezig = laden())).then(function (l) {
          b.removeAttribute('aria-busy');
          if (!l.length) { b.hidden = true; return; }
          b.hidden = false;
          if (b.getAttribute('aria-pressed') !== 'true') return;
          if (n) n.textContent = l.length;
          opKaart(l);
        }).catch(function (e) { console.error(e); bezig = null; b.removeAttribute('aria-busy'); b.setAttribute('aria-pressed', 'false'); });
      }
      b.addEventListener('click', function () { YG.meet('filter_used', null, { filter: 'laag', waarde: naam }); zet(b.getAttribute('aria-pressed') !== 'true', true); });
      var aan = false;
      try { aan = localStorage.getItem('yg-laag-aan-' + naam) === '1'; } catch (e) {}
      if (vraagLaag === naam) aan = true;
      zet(aan, false);
    }
    laagKnop('winkels', 'kringloop', K.winkels, kaart.winkels);
    ['weekmarkt', 'boer', 'ruilkast'].forEach(function (laag) {
      laagKnop('laag-' + laag, laag, function () { return K.plekken(laag); }, function (l) { kaart.plekken(laag, l); });
    });
    // Oliebollenkramen (seizoen): knop verschijnt alleen als er kramen zijn,
    // en staat dan standaard aan (uit te zetten; keuze blijft per tabblad).
    var kraamLijst = [];
    function zetKramen(aan) {
      $('kramen').setAttribute('aria-pressed', String(aan));
      kaart.kramen(aan ? kraamLijst : []);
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
    else kaart.map.setView([K.NL_MIDDEN.lat, K.NL_MIDDEN.lng], 8);

    $('in').addEventListener('click', function () { kaart.map.zoomIn(); });
    $('uit').addEventListener('click', function () { kaart.map.zoomOut(); });
    $('hier').addEventListener('click', function () {
      if (!navigator.geolocation) { fout(YG.t('home.locFail')); return; }
      navigator.geolocation.getCurrentPosition(function (pos) {
        fout(''); zetPlek({ naam: YG.t('loc.mine'), lat: pos.coords.latitude, lng: pos.coords.longitude }, 11);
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
        fout(''); sluitPopup(); zetPlek(p, 10);
      });
    });

    K.laad().then(function (l) { alles = l; if (!focus(q.get('id'))) { dagknoppen(); zet(); } })
      .catch(function (e) { console.error(e); fout(YG.t('home.none')); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
