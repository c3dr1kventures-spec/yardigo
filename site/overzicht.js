// Overzichtspagina's en Agenda: zoeken op plaats, een dag kiezen, + Route.
// De build (build/overzicht.mjs) zet de eerstvolgende resultaten al in de HTML.
// Pas als je iets kiest halen we de volledige lijst op (dezelfde als de kaart,
// tien minuten bewaard), zodat alleen kijken geen extra verzoeken kost.
// De keuze staat in de link: terug, verversen en delen blijven werken.
(function () {
  'use strict';
  var K, R, soort, alles = null, winkels = null, beurt = 0;
  var STRAAL = 50, STAP = 24;
  var s = { plek: null, w: 'alles', extra: false, uit: {}, naam: '', max: STAP };
  var $ = function (id) { return document.getElementById(id); };
  var isAgenda, isWinkel;

  function t(k, v) { return YG.t(k, v); }
  function norm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); }
  function standaard() { return !s.plek && s.w === 'alles' && !s.extra && !s.naam && !Object.keys(s.uit).length; }
  function isDatum(w) { return /^\d{4}-\d{2}-\d{2}$/.test(w); }

  // ── Keuze in de link (niet indexeerbaar: canonical wijst naar de kale pagina) ──
  function link() {
    var q = new URLSearchParams(location.search);
    ['w', 'lat', 'lng', 'p', 'alleen', 'zonder', 'naam'].forEach(function (k) { q.delete(k); });
    if (s.w !== 'alles') q.set('w', s.w);
    if (s.plek) { q.set('p', s.plek.naam); q.set('lat', s.plek.lat.toFixed(2)); q.set('lng', s.plek.lng.toFixed(2)); }
    if (s.extra) q.set('alleen', $('ov-extra').getAttribute('data-extra'));
    if (Object.keys(s.uit).length) q.set('zonder', Object.keys(s.uit).join(','));
    if (s.naam) q.set('naam', s.naam);
    var x = q.toString();
    history.replaceState(history.state, '', location.pathname + (x ? '?' + x : ''));
  }
  function lees() {
    var q = new URLSearchParams(location.search), w = q.get('w') || 'alles', lat = parseFloat(q.get('lat')), lng = parseFloat(q.get('lng'));
    if (['vandaag', 'morgen', 'weekend', 'volgend'].indexOf(w) > -1 || (isDatum(w) && w >= K.vandaagISO())) s.w = w;
    if (isFinite(lat) && isFinite(lng) && q.get('p')) s.plek = { naam: q.get('p'), lat: lat, lng: lng };
    else if (K.bewaardePlek()) s.plek = K.bewaardePlek();
    s.extra = !!($('ov-extra') && q.get('alleen'));
    if (isAgenda) (q.get('zonder') || '').split(',').forEach(function (k) { if (/^(oprit|route|markt|beurs)$/.test(k)) s.uit[k] = true; });
    if (isWinkel) s.naam = q.get('naam') || '';
  }
  function kaartLink() {
    var q = new URLSearchParams();
    if (isWinkel) q.set('laag', 'kringloop');
    else if (!isAgenda) q.set('soort', soort === 'markt' ? 'markt,kerst' : soort);
    else if (Object.keys(s.uit).length) q.set('soort', ['oprit', 'route', 'markt', 'kerst', 'beurs'].filter(function (k) { return !s.uit[k === 'kerst' ? 'markt' : k]; }).join(',') || 'geen');
    else if (isAgenda) q.set('soort', 'oprit,route,markt,kerst,beurs');
    if (s.plek) { q.set('lat', s.plek.lat.toFixed(4)); q.set('lng', s.plek.lng.toFixed(4)); q.set('p', s.plek.naam); }
    if (!isWinkel && s.w !== 'alles') q.set('w', s.w === 'morgen' ? K.periode('morgen')[0] : s.w);
    var x = q.toString();
    return '/kaart' + (x ? '?' + x : '');
  }

  function knoppen() {
    document.querySelectorAll('[data-w]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-w') === s.w)); });
    document.querySelectorAll('[data-soort-knop]').forEach(function (b) { b.setAttribute('aria-pressed', String(!s.uit[b.getAttribute('data-soort-knop')])); });
    if ($('ov-extra')) $('ov-extra').setAttribute('aria-pressed', String(s.extra));
    var d = $('ov-datum');
    if (d) {
      d.value = isDatum(s.w) ? s.w : '';
      d.parentNode.classList.toggle('is-aan', isDatum(s.w));
      d.previousElementSibling.textContent = isDatum(s.w) ? K.dagLang(s.w) : t('ov.date');
    }
    $('ov-plaats').value = s.naam || (s.plek && s.plek.naam !== t('loc.mine') ? s.plek.naam : '');
    $('ov-wis').hidden = standaard();
    $('ov-kaart').href = kaartLink();
  }

  // ── Verkopen ─────────────────────────────────────────────────────────
  function past(v) {
    if (isAgenda ? s.uit[v.soort] : v.soort !== soort) return false;
    if (!s.plek && ['nl', 'be', YG.taal].indexOf(K.landVan(v)) < 0) return false;
    if (s.extra) { var x = $('ov-extra').getAttribute('data-extra'); if (x === 'foto' ? !v.foto : (v.locatie !== 'binnen' && v.locatie !== 'beide')) return false; }
    return true;
  }
  // Adressen van één rommelroute worden één kaartje (het adres met affiche voorop).
  function perRoute(lijst) {
    var groepen = {};
    return lijst.filter(function (v) {
      if (!v.groep) return true;
      var g = groepen[v.groep];
      if (!g) { groepen[v.groep] = v; v.adressen = 1; return true; }
      g.adressen++;
      if (!g.foto && v.foto) { g.foto = v.foto; g.fotos = v.fotos; }
      if (v.km != null && v.km < g.km) g.km = v.km;
      return false;
    });
  }
  function kies(w) {
    var lijst = K.inPeriode(alles.filter(past), K.periode(w)).map(function (v) { if (s.plek) v.km = K.afstand(s.plek, v); return v; });
    lijst = perRoute(K.voegSamen(lijst));
    return lijst.sort(function (a, b) { return a.dagen[0].localeCompare(b.dagen[0]) || (isAgenda ? (a.begin || '99').localeCompare(b.begin || '99') : 0) || (a.km || 0) - (b.km || 0); });
  }
  function kaartje(v) {
    var li = K.kaartje(v), laatste = v.dagen[v.dagen.length - 1];
    // Meer dagen: met datum erbij, anders weet je bij "vr-zo" niet welk weekend.
    if (v.dagen.length > 1) li.querySelector('.yg-item__day').textContent = K.dagLang(v.dagen[0]) + ' ' + t('ov.until') + ' ' + K.dagLang(laatste) + (v.begin ? ', ' + K.tijden(v) : '');
    if (v.adressen > 1) li.querySelector('.yg-meta').insertAdjacentHTML('beforeend', ' · ' + K.esc(t('ov.addresses', { n: v.adressen })));
    li.insertAdjacentHTML('beforeend', K.routeKnop(K.stopVan(v)));
    var a = li.firstChild; if (YG.meetLijst) YG.meetLijst(a);
    a.addEventListener('click', function () { YG.meet('search_result_click', v.id); });
    return li;
  }
  function rooster(rij, maak) { var ul = document.createElement('ul'); ul.className = 'yg-grid'; rij.forEach(function (v) { ul.appendChild(maak(v)); }); return ul; }

  function toonVerkopen() {
    var binnen = function (l) { return s.plek ? l.filter(function (v) { return v.km <= STRAAL; }) : l; };
    var alle = kies(s.w), lijst = binnen(alle), doel = $('ov-lijst'), deel = lijst.slice(0, s.max);
    doel.innerHTML = '';
    var wat = isAgenda ? '' : t('ov.k.' + soort), waar = s.plek ? t('ov.near', { p: s.plek.naam }) : '';
    var wanneer = s.w === 'alles' ? '' : isDatum(s.w) ? K.dagLang(s.w) : t({ vandaag: 'when.today', morgen: 'when.tomorrow', weekend: 'when.weekend', volgend: 'home.next' }[s.w]);
    $('ov-kop').textContent = [[wat || (wanneer ? '' : t('ov.agSoon')), waar].filter(Boolean).join(' '), wanneer].filter(Boolean).join(', ').replace(/^./, function (c) { return c.toUpperCase(); });
    $('ov-stand').textContent = lijst.length ? t(lijst.length === 1 ? 'ov.found1' : 'ov.found', { n: lijst.length }) + (s.plek ? ' ' + t('ov.within', { km: STRAAL }) : '') : '';
    if (isAgenda) {
      var dag = null, sec;
      deel.forEach(function (v) {
        if (v.dagen[0] !== dag) {
          dag = v.dagen[0]; sec = document.createElement('section'); sec.className = 'ov-dag';
          var h = document.createElement('h3'), x = K.dagLang(dag); h.textContent = x.charAt(0).toUpperCase() + x.slice(1);
          sec.appendChild(h); sec.appendChild(rooster([], kaartje)); doel.appendChild(sec);
        }
        sec.lastChild.appendChild(kaartje(v));
      });
    } else if (deel.length) doel.appendChild(rooster(deel, kaartje));
    $('ov-meer').hidden = lijst.length <= s.max;
    if (!lijst.length) leeg(alle, binnen);
    K.liveStart(deel);
  }

  // Niets gevonden is geen storing: zeg wat er wél is. De keuze verandert pas
  // als de bezoeker zelf op een knop drukt.
  function leeg(alle, binnen) {
    var doel = $('ov-lijst'), doos = document.createElement('div'), later, ver;
    doos.className = 'empty-box';
    // Liefst iets na de gekozen dag, anders wat er eerder is.
    var ooit = s.w === 'alles' ? [] : binnen(kies('alles'));
    later = ooit.filter(function (v) { return v.dagen[0] >= K.periode(s.w)[0]; })[0] || ooit[ooit.length - 1];
    ver = s.plek ? alle.slice().sort(function (a, b) { return a.km - b.km; }).slice(0, 4) : [];
    var h = '<p><strong>' + K.esc(t('ov.none')) + '</strong>' + (later ? ' ' + K.esc(t('ov.later', { t: later.titel, d: K.dagLang(later.dagen[0]) })) : '') + '</p><div class="yg-btns">';
    if (later) h += '<button type="button" class="yg-btn yg-btn--primary" data-doe="alles">' + K.esc(t('ov.allDays')) + '</button>';
    if (s.extra) h += '<button type="button" class="yg-btn yg-btn--outline" data-doe="extra">' + K.esc(t('ov.noExtra')) + '</button>';
    if (!isAgenda) h += '<a class="yg-btn yg-btn--outline" href="' + K.esc('/agenda' + location.search.replace(/&?alleen=\w+/, '')) + '">' + K.esc(t('ov.agOther')) + '</a>';
    h += '<a class="yg-btn yg-btn--outline" href="' + K.esc('/kringloop/' + (s.plek ? '?' + new URLSearchParams({ p: s.plek.naam, lat: s.plek.lat.toFixed(2), lng: s.plek.lng.toFixed(2) }) : '')) + '">' + K.esc(t('ov.shopsOpen')) + '</a></div>';
    doos.innerHTML = h; doel.appendChild(doos);
    if (ver.length) { var k = document.createElement('h3'); k.textContent = t('ov.further'); doel.appendChild(k); doel.appendChild(rooster(ver, kaartje)); }
  }

  // ── Winkels ──────────────────────────────────────────────────────────
  // Openingstijden alleen als ze bekend zijn; onbekend is niet hetzelfde als dicht.
  function zondag() { var d = K.vandaagISO(); while (new Date(d + 'T12:00:00Z').getUTCDay() !== 0) d = K.plus(d, 1); return d; }
  function open(w, dag) { var x = w.tijden && R ? R.openOp(w.tijden, dag) : null; return x === null || x === undefined ? null : x; }
  function openTekst(w) {
    var x = open(w, K.vandaagISO());
    if (x === null) return t('kp.checkHours');
    if (!x.length) return t('kp.closedToday');
    var uur = function (m) { return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); };
    return t('kp.openToday', { t: x.map(function (a) { return uur(a[0]) + ' ' + t('time.until') + ' ' + uur(a[1]); }).join(', ') });
  }
  function winkelKaartje(w) {
    var li = document.createElement('li'); li.className = 'ov-winkel';
    li.innerHTML = '<a class="yg-item" href="' + K.esc(K.winkelLink(w)) + '"><span class="yg-item__img"><img src="' + K.plekBeeld(w.soort, true) + '" alt="" width="320" height="240" loading="lazy"></span><span class="yg-item__txt"><span class="yg-item__day">' + K.esc(K.winkelSoort(w)) +
      (w.km != null ? ', ' + (w.km < 1 ? '< 1' : Math.round(w.km)) + ' km' : '') + '</span><strong>' + K.esc(w.naam || K.winkelSoort(w)) + '</strong><span class="yg-meta">' + K.esc([w.adres, w.plaats].filter(Boolean).join(', ')) + '</span><span class="yg-meta ov-open">' + K.esc(openTekst(w)) + '</span></span></a>' + K.routeKnop(K.stopWinkel(w));
    return li;
  }
  function toonWinkels() {
    var lijst = winkels.slice(), doel = $('ov-lijst'), onbekend = 0;
    if (s.naam) { var z = norm(s.naam); lijst = lijst.filter(function (w) { return norm(w.naam).indexOf(z) > -1; }); }
    if (s.plek) {
      lijst = lijst.map(function (w) { return Object.assign({}, w, { km: K.afstand(s.plek, w) }); }).sort(function (a, b) { return a.km - b.km; });
      if (!s.naam) lijst = lijst.filter(function (w) { return w.km <= 25; });
    }
    if (s.extra) {
      var zo = zondag();
      lijst = lijst.filter(function (w) { var x = open(w, zo); if (x === null) onbekend++; return x && x.length; });
    }
    $('ov-kop').textContent = s.naam ? t('ov.shopName', { q: s.naam }) : t('ov.k.winkel') + (s.plek ? ' ' + t('ov.near', { p: s.plek.naam }) : '');
    $('ov-stand').textContent = (lijst.length ? t(lijst.length === 1 ? 'ov.shops1' : 'ov.shops', { n: lijst.length }) : '') + (onbekend ? ' ' + t('ov.unknown', { n: onbekend }) : '');
    doel.innerHTML = '';
    if (lijst.length) doel.appendChild(rooster(lijst.slice(0, s.max), winkelKaartje));
    else doel.innerHTML = '<div class="empty-box"><p><strong>' + K.esc(t('ov.noShops')) + '</strong></p><div class="yg-btns">' + (s.extra ? '<button type="button" class="yg-btn yg-btn--outline" data-doe="extra">' + K.esc(t('ov.noExtra')) + '</button>' : '') + '<a class="yg-btn yg-btn--outline" href="/aanmelden?soort=kringloop">' + K.esc(t('ov.addShop')) + '</a></div></div>';
    $('ov-meer').hidden = lijst.length <= s.max;
  }

  // ── Bijwerken ────────────────────────────────────────────────────────
  function haal() {
    if (isWinkel) return winkels ? Promise.resolve() : K.winkels().then(function (l) { winkels = l; });
    return alles ? Promise.resolve() : K.laad().then(function (l) { alles = l; });
  }
  function werkBij(stil) {
    var n = ++beurt;
    knoppen(); if (!stil) link();
    $('ov-kaart').href = kaartLink();
    fout('');
    $('ov-res').setAttribute('aria-busy', 'true');
    return haal().then(function () {
      if (n !== beurt) return;
      $('ov-res').removeAttribute('aria-busy');
      if (isWinkel) { if (standaard()) { location.href = location.pathname; return; } toonWinkels(); } else toonVerkopen();
    }).catch(function (e) {
      if (n !== beurt) return;
      console.error(e);
      $('ov-res').removeAttribute('aria-busy');
      var p = fout(t(isWinkel ? 'kp.layerFail' : 'kp.loadFail')), b = document.createElement('button');
      b.type = 'button'; b.className = 'ygf-link'; b.textContent = t('kp.retry'); b.addEventListener('click', function () { werkBij(); });
      p.appendChild(document.createTextNode(' ')); p.appendChild(b);
    });
  }
  function fout(tekst) { var p = $('ov-fout'); p.textContent = tekst; p.hidden = !tekst; return p; }
  function zet(x) { Object.assign(s, x); s.max = STAP; return werkBij(); }
  function kiesPlek(p) { K.bewaarPlek(p); zet({ plek: p, naam: '' }); }

  function zoek(e) {
    e.preventDefault();
    var q = $('ov-plaats').value.trim();
    if (!q) { if (s.plek || s.naam) { K.vergeetPlek(); zet({ plek: null, naam: '' }); } else $('ov-plaats').focus(); return; }
    haal().then(function () {
      // Winkels: eerst een plaats die precies zo heet, dan een winkelnaam, dan de plaatszoeker.
      if (isWinkel) {
        var z = norm(q), plaats = winkels.filter(function (w) { return norm(w.plaats) === z; });
        if (plaats.length) return { naam: plaats[0].plaats, lat: plaats.reduce(function (x, w) { return x + w.lat; }, 0) / plaats.length, lng: plaats.reduce(function (x, w) { return x + w.lng; }, 0) / plaats.length };
        if (z.length > 2 && !/^\d{4}/.test(z) && winkels.some(function (w) { return norm(w.naam).indexOf(z) > -1; })) { zet({ naam: q, plek: null }); return false; }
      }
      return K.zoekPlaats(q, alles || []).then(function (p) { if (!isWinkel) K.meetZoek(p, alles); return p; });
    }).then(function (p) { if (p === false) return; if (p) kiesPlek(p); else fout(t('home.placeFail')); })
      .catch(function (err) { console.error(err); fout(t('kp.loadFail')); });
  }
  function locatie() {
    var b = $('ov-locatie'), klaar = function () { b.removeAttribute('aria-busy'); };
    if (!navigator.geolocation) { fout(t('home.locFail')); return; }
    b.setAttribute('aria-busy', 'true');
    navigator.geolocation.getCurrentPosition(function (p) { klaar(); kiesPlek({ naam: t('loc.mine'), lat: p.coords.latitude, lng: p.coords.longitude }); },
      function () { klaar(); fout(t('home.locFail')); }, { timeout: 8000, maximumAge: 600000 });
  }

  // + Route op een kaartje uit de build: nu pas de gegevens ophalen.
  function luie(b) {
    var id = b.getAttribute('data-luie');
    b.setAttribute('aria-busy', 'true');
    (/^w/.test(id) ? K.winkels().then(function (l) { var w = l.filter(function (x) { return x.id === id; })[0]; return w && K.stopWinkel(w); })
      : K.laad().then(function (l) { var v = K.inPeriode(l, K.periode('alles')).filter(function (x) { return x.id === id; })[0]; return v && K.stopVan(v); }))
      .then(function (stop) {
        b.removeAttribute('aria-busy');
        if (!stop) { location.href = '/v/' + id; return; }
        var hulp = document.createElement('div'); hulp.innerHTML = K.routeKnop(stop);
        var nieuw = hulp.firstChild; b.replaceWith(nieuw); nieuw.click(); nieuw.focus();
      }).catch(function (e) { console.error(e); b.removeAttribute('aria-busy'); fout(t('kp.loadFail')); });
  }

  function start() {
    var main = document.querySelector('[data-overzicht]');
    K = window.YGKaart; R = window.YGRoute;
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-luie]'); if (b) luie(b); });
    document.querySelectorAll('[data-luie]').forEach(function (b) {
      if (R && R.heeft(b.getAttribute('data-luie'))) { b.setAttribute('data-route-id', b.getAttribute('data-luie')); b.removeAttribute('data-luie'); b.setAttribute('aria-pressed', 'true'); b.textContent = t('rt.in'); }
    });
    if (!main) return;
    soort = main.getAttribute('data-overzicht'); isAgenda = soort === 'agenda'; isWinkel = soort === 'winkel';
    // De HTML is van de laatste build: wat intussen voorbij is, gaat weg.
    main.querySelectorAll('li[data-tot]').forEach(function (li) { if (li.getAttribute('data-tot') < K.vandaagISO()) li.remove(); });
    main.querySelectorAll('.ov-dag').forEach(function (d) { if (!d.querySelector('li')) d.remove(); });
    lees(); knoppen();
    $('ov-zoek').addEventListener('submit', zoek);
    $('ov-locatie').addEventListener('click', locatie);
    $('ov-wis').addEventListener('click', function () { K.vergeetPlek(); zet({ plek: null, w: 'alles', extra: false, uit: {}, naam: '' }); });
    $('ov-meer').addEventListener('click', function () { var n = document.querySelectorAll('#ov-lijst li').length; s.max = standaard() && !alles && !winkels ? n + STAP : s.max + STAP; werkBij(true).then(function () { var li = document.querySelectorAll('#ov-lijst li a.yg-item')[n]; if (li) li.focus({ preventScroll: true }); }); });
    document.querySelectorAll('[data-w]').forEach(function (b) { b.addEventListener('click', function () { YG.meet('filter_used'); zet({ w: b.getAttribute('data-w') }); }); });
    document.querySelectorAll('[data-soort-knop]').forEach(function (b) {
      b.addEventListener('click', function () { var k = b.getAttribute('data-soort-knop'), u = Object.assign({}, s.uit); if (u[k]) delete u[k]; else u[k] = true; YG.meet('filter_used'); zet({ uit: u }); });
    });
    if ($('ov-extra')) $('ov-extra').addEventListener('click', function () { YG.meet('filter_used'); zet({ extra: !s.extra }); });
    if ($('ov-datum')) {
      $('ov-datum').min = K.vandaagISO();
      $('ov-datum').addEventListener('change', function () { zet({ w: isDatum(this.value) && this.value >= K.vandaagISO() ? this.value : 'alles' }); });
      $('ov-datum').addEventListener('click', function () { try { this.showPicker(); } catch (e) { /* eigen keuzeveld van de browser */ } });
    }
    $('ov-lijst').addEventListener('click', function (e) {
      var b = e.target.closest('[data-doe]'); if (!b) return;
      zet(b.getAttribute('data-doe') === 'alles' ? { w: 'alles' } : { extra: false });
    });

    // Terugkomen van een verkoop: zelfde keuze, zelfde plek in de lijst.
    var sleutel = 'yg-ov-' + location.pathname, nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0], vorig = null;
    try { vorig = JSON.parse(sessionStorage.getItem(sleutel)); } catch (e) { /* geen opslag */ }
    window.addEventListener('pagehide', function () { try { sessionStorage.setItem(sleutel, JSON.stringify({ url: location.search, y: window.scrollY, max: s.max })); } catch (e) { /* geen opslag */ } });
    var terug = nav && nav.type === 'back_forward' && vorig && vorig.url === location.search ? vorig : null;
    if (terug) s.max = terug.max;
    // De HTML is Nederlands; in een andere taal zetten we de lijst meteen zelf neer.
    if (!standaard() || (terug && terug.max > STAP) || (YG.taal !== 'nl' && !isWinkel)) werkBij(true).then(function () { if (terug) window.scrollTo(0, terug.y); });
    else if (!isWinkel) {
      // Alleen als er vandaag iets in beeld is vragen we de live-status op.
      var nu = K.vandaagISO(), dagen = [].filter.call(document.querySelectorAll('#ov-lijst [data-van]'), function (li) { return li.getAttribute('data-van') <= nu; });
      dagen.forEach(function (li) { li.querySelector('.yg-item__txt').insertAdjacentHTML('beforeend', '<span data-live="' + li.getAttribute('data-id') + '" data-live-soort="' + li.getAttribute('data-srt') + '"></span>'); });
      if (dagen.length) K.liveStart([{ van: nu, tot: nu }]);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
