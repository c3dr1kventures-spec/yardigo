// YardiGo nieuwe startpagina (/), ronde 3.2: kaart als voordeur met
// lagen, locatie delen, garagesales voorop met foto of affiche, lijst van
// het weekend als kaartjes met beeld. Data en kaart: /site/kaart.js.
(function () {
  'use strict';

  var K, kaart, popup, alles = [];
  var state = { plek: null, wanneer: 'alles', lagen: { oprit: true, route: true, markt: true, kerst: true, beurs: false } };
  var STRAAL_KM = 50;
  var GARAGE_DAGEN = 90;
  var $ = function (id) { return document.getElementById(id); };

  function slug(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function breed() { return window.matchMedia('(min-width: 960px)').matches; }

  function kaartLink() {
    var q = new URLSearchParams();
    if (state.plek) { q.set('lat', state.plek.lat.toFixed(4)); q.set('lng', state.plek.lng.toFixed(4)); q.set('p', state.plek.naam); }
    var aan = Object.keys(state.lagen).filter(function (k) { return state.lagen[k]; });
    if (aan.length === 1 && aan[0] === 'kerst') q.set('soort', 'kerst');
    else {
      var srt = ['oprit', 'route', 'markt', 'kerst', 'beurs'].filter(function (k) { return state.lagen[k]; });
      if (srt.join() !== 'oprit,route,markt,kerst') q.set('soort', srt.join(',') || 'geen');
    }
    q.set('w', state.wanneer);
    var s = q.toString();
    return '/kaart' + (s ? '?' + s : '');
  }

  // Dichtbij eerst als we de plek weten; anders garagesales eerst, dan op dag en tijd.
  function sorteer(lijst) {
    if (state.plek) {
      return lijst.map(function (v) { return Object.assign(v, { km: K.afstand(state.plek, v) }); })
        .filter(function (v) { return v.km <= STRAAL_KM; })
        .sort(function (a, b) { return a.km - b.km; });
    }
    return lijst.sort(function (a, b) {
      return (K.VOLGORDE[a.soort] - K.VOLGORDE[b.soort]) || (a.dagen[0] + (a.begin || '')).localeCompare(b.dagen[0] + (b.begin || ''));
    });
  }

  // Zonder plek tonen de lijsten Nederland en België; Duitse verkopen alleen in het
  // Duits en Franse alleen in het Frans. De kaart zelf toont alles.
  function inGebied(v) { var l = K.landVan(v); return !!state.plek || l === 'nl' || l === 'be' || l === YG.taal; }

  function weekend() { return K.voegSamen(K.inPeriode(alles, K.periode(state.wanneer))); }

  // Komende garagesales en rommelroutes, ook na dit weekend: ze zijn zeldzaam.
  // Elke verkoop telt met zijn eerste dag; twee listings van dezelfde verkoop op
  // opeenvolgende dagen (za en zo) worden er één, losse data blijven los.
  var garageCache = { sleutel: null, lijst: [] };
  function garages() {
    var sleutel = state.plek ? state.plek.lat + ',' + state.plek.lng : '-';
    if (garageCache.sleutel === sleutel) return garageCache.lijst;
    var v = K.vandaagISO(), tot = new Date(Date.now() + GARAGE_DAGEN * 864e5).toISOString().slice(0, 10);
    var lijst = [];
    alles.forEach(function (x) {
      if (x.soort === 'markt' || x.soort === 'beurs' || x.tot < v || x.van > tot || !inGebied(x)) return;
      var eerste = x.van < v ? v : x.van;
      var dagen = x.tot > eerste ? [eerste, K.plus(eerste, 1)] : [eerste];
      var dub = lijst.find(function (u) {
        return u.titel.toLowerCase() === x.titel.toLowerCase() && Math.abs(u.lat - x.lat) < 0.003 && Math.abs(u.lng - x.lng) < 0.003 &&
          (u.dagen[u.dagen.length - 1] === K.plus(eerste, -1) || K.plus(u.dagen[0], -1) === eerste);
      });
      if (dub) { if (dub.dagen.indexOf(eerste) < 0) dub.dagen.push(eerste); dub.dagen.sort(); }
      else lijst.push(Object.assign({}, x, { dagen: dagen }));
    });
    if (state.plek) lijst = sorteer(lijst);
    // Met foto of affiche eerst: daar is dit blok voor.
    else lijst.sort(function (a, b) { return (!a.foto - !b.foto) || (a.dagen[0] + (a.begin || '')).localeCompare(b.dagen[0] + (b.begin || '')); });
    garageCache = { sleutel: sleutel, lijst: lijst };
    return lijst;
  }

  function kaartje(v) {
    var li = K.kaartje(v);
    var a = li.firstChild;
    a.addEventListener('mouseenter', function () { kaart.licht(v.id, true); });
    a.addEventListener('mouseleave', function () { kaart.licht(v.id, false); });
    return li;
  }

  function kop() {
    if (state.wanneer === 'alles') return state.plek ? YG.t('home.listSoonNear', { p: state.plek.naam }) : YG.t('home.listSoon');
    var k = state.wanneer === 'vandaag' ? 'home.listToday' : state.wanneer === 'volgend' ? 'home.listNext' : (state.plek ? 'home.listNear' : 'home.listAll');
    if (state.wanneer !== 'weekend' && state.plek) return YG.t(k) + ', ' + state.plek.naam;
    return YG.t(k, { p: state.plek ? state.plek.naam : '' });
  }

  // Lagen: kerstmarkten zijn een eigen laag naast de andere markten (9 dec 2026).
  // Standaard aan: opritverkoop, rommelroutes, markten, kerstmarkten; beurzen en de rest uit.
  function laagVan(v) { return v.kerst ? 'kerst' : v.soort; }
  function telt(v) { return !!state.lagen[laagVan(v)]; }
  function lagen(wk) {
    var per = { oprit: 0, route: 0, markt: 0, kerst: 0, beurs: 0 };
    wk.forEach(function (v) { per[laagVan(v)]++; });
    document.querySelectorAll('#lagen button[data-s]').forEach(function (b) {
      var s = b.getAttribute('data-s');
      b.setAttribute('aria-pressed', String(!!state.lagen[s]));
      b.querySelector('.yg-count').textContent = per[s];
      if (s === 'kerst') b.hidden = !per.kerst && !state.lagen.kerst;
    });
  }

  // herplaats: kaart opnieuw op de plek zetten (laden, nieuwe plek); niet bij lagen of periode.
  function toon(herplaats) {
    if (herplaats) toonBoven();
    var wk = weekend();
    var lijst = sorteer(wk.filter(telt));
    var n = lijst.length;
    sluitPopup();
    lagen(wk);

    $('cta').textContent = state.plek ? YG.t('home.ctaNear', { n: n, p: state.plek.naam }) : YG.t('home.ctaAll', { n: n });
    $('alle').textContent = YG.t('home.allN', { n: n });
    $('alle').href = $('open').href = $('cta').href = kaartLink();
    // Zelfde plaats en dag meenemen naar de Agenda en de winkels.
    var q = new URLSearchParams();
    if (state.plek) { q.set('p', state.plek.naam); q.set('lat', state.plek.lat.toFixed(2)); q.set('lng', state.plek.lng.toFixed(2)); }
    $('naar-kringloop').href = '/kringloop/' + (state.plek ? '?' + q : '');
    if (state.wanneer !== 'alles') q.set('w', state.wanneer);
    $('naar-agenda').href = '/agenda' + (String(q) ? '?' + q : '');
    $('lijst-kop').textContent = kop();
    $('lijst-sort').textContent = state.plek ? YG.t('home.nearest') : YG.t('home.byType');

    var gar = garages().slice(0, 6);
    var alGetoond = {};
    gar.forEach(function (v) { alGetoond[v.id] = 1; });

    // Wat al bij de garagesales staat, komt hier niet nog een keer.
    var ul = $('lijst');
    ul.innerHTML = '';
    var rest = lijst.filter(function (v) { return !alGetoond[v.id] && !boven[v.id] && inGebied(v); });
    rest.slice(0, 8).forEach(function (v) { ul.appendChild(kaartje(v)); });
    if (rest.length && window.YGSponsors) window.YGSponsors.inLijst(ul);   // sponsor als vierde kaartje (site/sponsors.js)
    $('leeg').hidden = rest.length > 0;

    var gu = $('garages');
    gu.innerHTML = '';
    gar.forEach(function (v) { gu.appendChild(kaartje(v)); });
    K.liveStart(gar.concat(rest.slice(0, 8)));   // alleen een verzoek als er vandaag iets in beeld is
    gu.hidden = !gar.length;
    $('gar-leeg').hidden = gar.length > 0;
    $('gar-kop').textContent = state.plek ? YG.t('home.garNear', { p: state.plek.naam }) : YG.t('home.garTitle');

    // Eerst de uitsnede, dan de pins (Leaflet kent zonder uitsnede geen grenzen).
    if (herplaats || !kaart.map._loaded) {
      if (state.plek) kaart.map.setView([state.plek.lat, state.plek.lng], 11, { animate: false });
      else kaart.map.setView([K.NL_MIDDEN.lat, K.NL_MIDDEN.lng], breed() ? 8 : 7, { animate: false });
      // Op desktop ligt de zoekkaart links over de kaart: schuif het midden naar rechts.
      if (breed()) kaart.map.panBy([-240, 0], { animate: false });
    }
    kaart.zet(lijst, state.plek, { metDatum: state.wanneer === 'alles' || state.wanneer === 'volgend' });
  }

  // Nieuw binnen (Christian, 13 dec 2026): wat sinds je vorige bezoek op de
  // kaart kwam, binnen STRAAL_KM als we je plek weten. Het vorige bezoek staat
  // alleen in deze browser (localStorage 'yg-laatst'); binnen één sessie blijft
  // het ijkpunt gelijk (sessionStorage 'yg-sinds'), zodat herladen het niet wist.
  // Minder dan NIEUW_MIN sinds je vorige bezoek, eerste bezoek of langer dan
  // 30 dagen weg: dan "Deze week nieuw".
  var NIEUW_MIN = 3, NIEUW_MAX = 4, KERST_MAX = 8;
  var boven = {};   // id's die al in Nieuw of Kerstmarkten staan: niet nog eens in Binnenkort
  var sinds = (function () {
    var nu = Date.now(), s = null;
    try {
      s = sessionStorage.getItem('yg-sinds');
      if (s === null) { s = localStorage.getItem('yg-laatst') || ''; sessionStorage.setItem('yg-sinds', s); }
      localStorage.setItem('yg-laatst', String(nu));
    } catch (e) { s = null; }
    s = Number(s) || 0;
    return s && nu - s < 30 * 864e5 ? s : 0;
  })();

  function nieuw() {
    var v = K.vandaagISO();
    var basis = alles.filter(function (x) { return x.nieuw && x.tot >= v; });
    if (state.plek) {
      basis = basis.map(function (x) { return Object.assign({}, x, { km: K.afstand(state.plek, x) }); })
        .filter(function (x) { return x.km <= STRAAL_KM; });
    }
    function na(t) {
      return K.voegSamen(K.inPeriode(basis.filter(function (x) { return Date.parse(x.nieuw) > t; }), K.periode('alles')));
    }
    var lijst = sinds ? na(sinds) : [], vanaf = sinds;
    if (lijst.filter(inGebied).length < NIEUW_MIN) { lijst = na(Date.now() - 7 * 864e5); vanaf = 0; }
    // Eerst wat het eerst gebeurt; bij gelijke dag met foto of affiche voorop.
    lijst.sort(function (a, b) { return a.dagen[0].localeCompare(b.dagen[0]) || (!a.foto - !b.foto) || (a.begin || '').localeCompare(b.begin || ''); });
    return { lijst: lijst, sinds: vanaf };
  }

  // "dinsdag", "gisteren", "10:15" (vandaag) of "3 december".
  function sindsTekst(t) {
    var taal = document.documentElement.lang || 'nl', d = new Date(t), nu = new Date();
    var dag = function (x) { return x.toLocaleDateString('sv-SE'); };
    if (dag(d) === dag(nu)) return d.toLocaleTimeString(taal, { hour: '2-digit', minute: '2-digit' });
    if (dag(d) === dag(new Date(nu - 864e5))) return YG.t('home.newYesterday');
    if (nu - d < 6 * 864e5) return d.toLocaleDateString(taal, { weekday: 'long' });
    return d.toLocaleDateString(taal, { day: 'numeric', month: 'long' });
  }

  // Kerstmarkten (seizoen, 13 dec 2026): komende kerstmarkten, rond je plek als
  // die bekend is. Geen kerstmarkten meer, dan is het blok weg.
  function toonKerst() {
    var v = K.vandaagISO();
    var lijst = K.voegSamen(K.inPeriode(alles.filter(function (x) { return x.kerst && x.tot >= v && !boven[x.id] && inGebied(x); }), K.periode('alles')));
    lijst = sorteer(lijst);
    if (!state.plek) lijst.sort(function (a, b) { return a.dagen[0].localeCompare(b.dagen[0]) || (!a.foto - !b.foto); });
    else lijst.sort(function (a, b) { return a.dagen[0].localeCompare(b.dagen[0]) || a.km - b.km; });
    lijst = lijst.slice(0, KERST_MAX);
    $('kerst-blok').hidden = !lijst.length;
    $('kerst-kop').textContent = state.plek ? YG.t('home.xmasNear', { p: state.plek.naam }) : YG.t('home.xmasTitle');
    var ul = $('kerst-lijst');
    ul.innerHTML = '';
    lijst.forEach(function (x) { boven[x.id] = 1; ul.appendChild(K.kaartje(x)); });
  }

  function toonBoven() { boven = {}; toonNieuw(); toonKerst(); }

  // Klein landenfilter bij Nieuw (Christian, 31 dec 2026). De eerste knop is wat we
  // altijd al toonden (NL + BE, of alles rond je plek); daarna elk land waar iets
  // nieuws is. Eén land: geen knoppen. De keuze blijft in deze browser ('yg-land').
  var land = (function () { try { return localStorage.getItem('yg-land') || ''; } catch (e) { return ''; } })();
  function landKeuze(alle) {
    var per = {}, thuis = alle.filter(inGebied), eigen = {};
    alle.forEach(function (x) { var l = K.landVan(x); per[l] = (per[l] || 0) + 1; });
    thuis.forEach(function (x) { eigen[K.landVan(x)] = 1; });
    var landen = ['nl', 'be', 'de', 'fr'].filter(function (l) { return per[l]; });
    var samen = landen.filter(function (l) { return eigen[l]; });
    var nu = per[land] ? land : samen.length === 1 ? samen[0] : '';
    var vak = $('nieuw-land');
    vak.hidden = landen.length < 2 || !samen.length;
    vak.innerHTML = '';
    if (!vak.hidden) (samen.length > 1 ? [''] : []).concat(landen).forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-land', l);
      b.setAttribute('aria-pressed', String(l === nu));
      b.textContent = l ? l.toUpperCase() : samen.length === landen.length ? YG.t('land.alles') : samen.join(' + ').toUpperCase();
      b.setAttribute('aria-label', (l ? [l] : samen).map(function (x) { return YG.t('land.' + x); }).join(' + ') + ', ' + YG.t('home.newN', { n: l ? per[l] : thuis.length }));
      vak.appendChild(b);
    });
    return nu ? alle.filter(function (x) { return K.landVan(x) === nu; }) : thuis;
  }

  function toonNieuw() {
    var r = nieuw(), alle = r.lijst;
    r.lijst = landKeuze(alle);
    var n = r.lijst.length;
    $('nieuw').hidden = !n;
    var tip = $('nieuw-tip');
    tip.hidden = !(n && r.sinds);
    if (!n) return;
    if (r.sinds) tip.textContent = YG.t('home.newTip', { n: n, d: sindsTekst(r.sinds) });
    $('nieuw-kop').textContent = YG.t(r.sinds ? 'home.newSince' : 'home.newWeek');
    $('nieuw-n').textContent = state.plek ? YG.t('home.newNNear', { n: n, km: STRAAL_KM }) : YG.t('home.newN', { n: n });
    var ul = $('nieuw-lijst');
    ul.innerHTML = '';
    r.lijst.slice(0, NIEUW_MAX).forEach(function (v) {
      boven[v.id] = 1;
      var li = K.kaartje(v), a = li.firstChild;
      a.href += (a.href.indexOf('?') > -1 ? '&' : '?') + 'via=nieuw';   // telt in /admin als 'via:nieuw'
      var lbl = document.createElement('span');
      lbl.className = 'yg-nieuw';
      lbl.textContent = YG.t('home.newBadge');
      a.querySelector('.yg-item__img').appendChild(lbl);
      ul.appendChild(li);
    });
  }

  function naar(id) {
    var rustig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $(id).scrollIntoView({ behavior: rustig ? 'auto' : 'smooth', block: 'start' });
  }

  function sluitPopup() { if (popup) { kaart.map.closePopup(popup); popup = null; } }

  function openPopup(v) {
    sluitPopup();
    var html = '<div class="yg-pop">' + K.beeldHtml(v, true) + '<div>' +
      '<span class="yg-badge yg-badge--' + v.soort + '">' + K.esc(K.soortTekst(v)) + '</span>' +
      '<h3>' + K.esc(v.titel) + '</h3>' +
      '<p>' + K.esc([K.dagTekst(v), v.plaats, K.locatieTekst(v)].filter(Boolean).join(', ')) + '</p>' +
      '</div><div class="yg-btns"><a class="yg-btn yg-btn--primary" href="' + K.link(v) + '">' + K.esc(YG.t('map.view')) + '</a>' + K.routeKnop(K.stopVan(v)) +
      '<button type="button" class="yg-btn yg-btn--outline yg-popup__deel" aria-haspopup="true" aria-label="' + K.esc(YG.t('det.share')) + '" title="' + K.esc(YG.t('det.share')) + '">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg></button></div>' +
      '</div>';
    popup = L.popup({ className: 'yg-popup', offset: [0, -16], maxWidth: 320, autoPanPadding: [20, 20] })
      .setLatLng([v.lat, v.lng]).setContent(html).openOn(kaart.map);
    // Deelknop (site/delen.js); listener na het neerzetten, geen onclick in de HTML.
    var deel = popup.getElement() && popup.getElement().querySelector('.yg-popup__deel');
    if (deel && window.YGDelen) deel.addEventListener('click', function () { YGDelen.deel(v, 'pagina', deel); });
  }

  function telling() {
    var wk = K.voegSamen(K.inPeriode(alles, K.periode('weekend')));
    $('live').textContent = YG.t('home.live', { n: wk.length });

    // Stadspagina's bestaan voor plaatsen met komende rommelmarkten (build/prerender.mjs).
    var steden = {};
    alles.forEach(function (v) { if (v.soort === 'markt' && v.plaats) { var s = slug(v.plaats); steden[s] = steden[s] || { naam: v.plaats, n: 0 }; steden[s].n++; } });
    var top = Object.keys(steden).sort(function (a, b) { return steden[b].n - steden[a].n; }).slice(0, 18);
    $('steden').innerHTML = top.map(function (s) {
      return '<a href="/rommelmarkt/' + s + '">' + K.esc(steden[s].naam) + ' <span class="yg-count yg-num">' + steden[s].n + '</span></a>';
    }).join('');
  }

  function fout(tekst) { var p = $('fout'); p.textContent = tekst || ''; p.hidden = !tekst; }

  function kiesPlek(p) {
    state.plek = p; K.bewaarPlek(p); fout('');
    $('plaats').value = p.naam === YG.t('loc.mine') ? '' : p.naam;
    plekKeuze();
    toon(true);
  }

  // Onder het zoekveld: plaats onthouden aan/uit, en terug naar alle verkopen.
  function plekKeuze() {
    $('plek-keuze').hidden = !state.plek;
    $('onthoud').checked = K.onthoudPlek();
  }

  function locatie() {
    var knop = $('locatie');
    if (!navigator.geolocation) { fout(YG.t('home.locFail')); return; }
    knop.setAttribute('aria-busy', 'true');
    $('locatie-txt').textContent = YG.t('home.locBusy');
    var klaar = function () { knop.removeAttribute('aria-busy'); $('locatie-txt').textContent = YG.t('home.locBtn'); };
    navigator.geolocation.getCurrentPosition(function (pos) {
      klaar();
      kiesPlek({ naam: YG.t('loc.mine'), lat: pos.coords.latitude, lng: pos.coords.longitude });
    }, function () { klaar(); fout(YG.t('home.locFail')); }, { timeout: 8000, maximumAge: 600000 });
  }

  function start() {
    K = window.YGKaart;
    var q = new URLSearchParams(location.search);
    if (['weekend', 'vandaag', 'volgend'].indexOf(q.get('w')) > -1) state.wanneer = q.get('w');
    var b = K.bewaardePlek();
    if (b && typeof b.lat === 'number') { state.plek = b; $('plaats').value = b.naam === YG.t('loc.mine') ? '' : b.naam; }
    plekKeuze();
    $('onthoud').addEventListener('change', function () {
      K.onthoudPlek(this.checked);
      if (this.checked && state.plek) K.bewaarPlek(state.plek);
    });
    $('overal').addEventListener('click', function () {
      state.plek = null; K.vergeetPlek(); fout('');
      $('plaats').value = '';
      plekKeuze();
      toon(true);
    });

    kaart = K.maakKaart($('heromap'), {
      maxKaartjes: 60, voorrang: true,
      opKlik: openPopup,
      opKraam: function (k) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -10], maxWidth: 300, autoPanPadding: [20, 20] })
          .setLatLng([k.lat, k.lng]).setContent(K.kraamPopupHtml(k)).openOn(kaart.map);
      },
      opWinkel: function (w) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -10], maxWidth: 300, autoPanPadding: [20, 20] })
          .setLatLng([w.lat, w.lng]).setContent(K.winkelPopupHtml(w)).openOn(kaart.map);
      },
      opPlek: function (p) {
        sluitPopup();
        popup = L.popup({ className: 'yg-popup', offset: [0, -10], maxWidth: 300, autoPanPadding: [20, 20] })
          .setLatLng([p.lat, p.lng]).setContent(K.plekPopupHtml(p)).openOn(kaart.map);
      },
      opWijs: function (id, aan) { document.querySelectorAll('.yg-item[data-id="' + id + '"]').forEach(function (a) { a.classList.toggle('is-hot', aan); }); }
    });

    document.querySelectorAll('#wanneer button').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-w') === state.wanneer));
      btn.addEventListener('click', function () {
        state.wanneer = btn.getAttribute('data-w');
        document.querySelectorAll('#wanneer button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
        toon();
      });
    });

    // Extra lagen: standaard uit, verkopen voorop (Christian, 1 dec 2026).
    // Aanzetten wordt onthouden (zelfde sleutels als /kaart).
    function laagKnop(id, naam, laden, opKaart) {
      var b = $(id), bezig = null;
      if (!b) return;
      function zet(aan, bewaar) {
        b.setAttribute('aria-pressed', String(aan));
        if (bewaar) { try { localStorage.setItem('yg-laag-aan-' + naam, aan ? '1' : ''); } catch (e) {} }
        if (!aan) { opKaart([]); return; }
        (bezig || (bezig = laden())).then(function (l) {
          if (!l.length) { b.hidden = true; return; }
          b.hidden = false;
          if (b.getAttribute('aria-pressed') === 'true') opKaart(l);
        }).catch(function (e) { console.error(e); bezig = null; b.setAttribute('aria-pressed', 'false'); });
      }
      b.addEventListener('click', function () { zet(b.getAttribute('aria-pressed') !== 'true', true); });
      var aan = false;
      try { aan = localStorage.getItem('yg-laag-aan-' + naam) === '1'; } catch (e) {}
      zet(aan, false);
    }
    laagKnop('winkels', 'kringloop', K.winkels, kaart.winkels);
    ['weekmarkt', 'boer', 'ruilkast'].forEach(function (laag) {
      laagKnop('laag-' + laag, laag, function () { return K.plekken(laag); }, function (l) { kaart.plekken(laag, l); });
    });

    // Oliebollenkramen (seizoen): knop alleen als er kramen zijn, dan standaard
    // aan; uitzetten geldt ook voor /kaart (zelfde sessionStorage-sleutel).
    var kraamLijst = [];
    function zetKramen(aan) {
      $('kramen').setAttribute('aria-pressed', String(aan));
      kaart.kramen(aan ? kraamLijst : []);
      try { sessionStorage.setItem('yg-kramen-aan', aan ? '1' : ''); } catch (e) {}
    }
    K.kramen().then(function (l) {
      kraamLijst = l || [];
      if (!kraamLijst.length) return;
      $('kramen').hidden = false;
      // Standaard uit (Christian, 9 dec 2026); aan als je hem deze sessie aanzette.
      var aan = false; try { aan = sessionStorage.getItem('yg-kramen-aan') === '1'; } catch (e) {}
      zetKramen(aan);
    }).catch(function (e) { console.error(e); });
    $('kramen').addEventListener('click', function () { zetKramen($('kramen').getAttribute('aria-pressed') !== 'true'); });

    document.querySelectorAll('#lagen button[data-s]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = btn.getAttribute('data-s');
        state.lagen[s] = !state.lagen[s];
        toon();
      });
    });

    $('locatie').addEventListener('click', locatie);
    $('in').addEventListener('click', function () { kaart.map.zoomIn(); });
    $('uit').addEventListener('click', function () { kaart.map.zoomOut(); });

    // Zoeken: plaats opzoeken en de startpagina daarop zetten; de knop eronder gaat naar de kaart.
    $('zoek').addEventListener('submit', function (e) {
      e.preventDefault();
      var tekst = $('plaats').value.trim();
      if (!tekst) { $('plaats').focus(); return; }
      K.zoekPlaats(tekst, alles).then(function (p) {
        K.meetZoek(p, alles);
        if (!p) { fout(YG.t('home.placeFail')); return; }
        kiesPlek(p);
      });
    });

    // Pijltjes onder de kaart: soepel naar de uitleg (zonder JS een gewone ankerlink).
    // Staat er iets nieuws, dan schuiven de pijltjes daarheen (dat staat er nu bovenaan).
    $('verder').addEventListener('click', function (e) {
      e.preventDefault();
      naar($('nieuw').hidden ? 'zo-werkt' : 'nieuw');
    });
    $('nieuw-tip').addEventListener('click', function (e) { e.preventDefault(); naar('nieuw'); });
    $('nieuw-land').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      land = b.getAttribute('data-land');
      try { localStorage.setItem('yg-land', land); } catch (x) { /* geen opslag */ }
      toonBoven(); toon();
      var weer = $('nieuw-land').querySelector('[data-land="' + land + '"]');
      if (weer) weer.focus({ preventScroll: true });
    });

    K.laad().then(function (lijst) { alles = lijst; telling(); toon(true); })
      .catch(function (e) { console.error(e); fout(YG.t('home.none')); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
