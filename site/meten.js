// ═══════════════════════════════════════════════════════════════════════
// YardiGo Analytics: wat doen bezoekers op de kaart en bij een verkoop?
// Uitleg en definities: ANALYTICS.md. Server: meten.sql (meet_ontvang).
//
// site.js laadt dit bestand alleen als meten aan staat (MEET). Gebruik in
// andere scripts: YG.meet('directions_click', id) of YG.meet('filter_used',
// null, { filter: 'wanneer', waarde: 'weekend' }). Staat meten uit, dan doet
// YG.meet niets.
//
// Geen cookies, geen fingerprint, geen locatie en geen zoektekst. Stand
// 'pagina': niets op het apparaat, het id leeft alleen zolang de pagina open
// is. Stand 'sessie': het bestaande tabblad-id van de bezoekersteller
// (yg-ssid in sessionStorage), zodat een bezoek over meer pagina's één is.
// Fouten hier mogen de site nooit raken: alles zit in try of catch.
// ═══════════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  var YG = window.YG, stand = YG && YG.meetStand;
  if (!stand || window.YGMeet) return;

  var DOEL = 'https://fwehqudhwzcnkcuypuqw.supabase.co/rest/v1/rpc/meet_ontvang';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
  var OBJECT = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[wpmo][0-9]{1,12})$/;
  var EENMALIG = { map_pin_impression: 1, search_result_impression: 1, listing_page_view: 1, map_used: 1 };   // één keer per pagina
  var WACHT = 15000, ZICHTBAAR = 1000, MAX_PINS = 150, MAX_OBJ = 200;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    var h = [].map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function bezoekId() {
    if (stand === 'sessie') {
      try {
        var s = sessionStorage.getItem('yg-ssid');
        if (!s) { s = uuid(); sessionStorage.setItem('yg-ssid', s); }
        if (/^[0-9a-z-]{16,40}$/.test(s)) return s;
      } catch (e) { /* geen opslag: id voor deze pagina */ }
    }
    return uuid();
  }
  // Alleen de naam van de site waar iemand vandaan komt, of een eigen campagnenaam.
  function bron() {
    var q = new URLSearchParams(location.search), via = (q.get('via') || q.get('utm_source') || '').toLowerCase();
    if (/^[a-z0-9][a-z0-9-]{0,29}$/.test(via)) return 'via:' + via;
    try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; }
  }

  var bezoek = bezoekId(), herkomst = bron();
  var objecten = {}, los = [], gezien = {}, mislukt = null, timer = null;

  // ── Verzamelen en versturen ────────────────────────────────────────────
  function tel(naam, object, eig) {
    try {
      if (object) {
        object = String(object);
        if (!OBJECT.test(object)) return;
        // Wie een pin of rij aanklikt, heeft hem ook gezien: zo is klik nooit meer dan vertoning.
        if (naam === 'map_pin_click') tel('map_pin_impression', object);
        if (naam === 'search_result_click') tel('search_result_impression', object);
      }
      var sleutel = naam + '|' + (object || '');
      if (EENMALIG[naam]) { if (gezien[sleutel]) return; gezien[sleutel] = 1; }
      else if (Date.now() - (gezien[sleutel + JSON.stringify(eig || 0)] || 0) < 1000) return;   // dubbelklik of dubbele handler
      else gezien[sleutel + JSON.stringify(eig || 0)] = Date.now();
      if (object && !eig) (objecten[naam] = objecten[naam] || []).push(object);
      else los.push(object ? { e: naam, o: [object], p: eig } : { e: naam, p: eig || {} });
      if (!timer) timer = setTimeout(stuur, WACHT);
    } catch (e) { /* meten mag nooit storen */ }
  }
  function pakket() {
    var g = [];
    // Per pakketje hetzelfde object maar één keer per regel; herhalingen als eigen regel.
    Object.keys(objecten).forEach(function (naam) {
      var rest = objecten[naam];
      while (rest.length && g.length < 100) {
        var rij = [], over = [];
        rest.forEach(function (o) { (rij.indexOf(o) < 0 && rij.length < MAX_OBJ ? rij : over).push(o); });
        g.push({ e: naam, o: rij }); rest = over;
      }
      if (rest.length) objecten[naam] = rest; else delete objecten[naam];
    });
    while (los.length && g.length < 110) g.push(los.shift());
    return g.length ? { v: 1, batch: uuid(), bezoek: bezoek, platform: YG.meetPlatform || 'web', bron: herkomst, g: g } : null;
  }
  function verzend(p) {
    var tekst = JSON.stringify({ p: p });
    return fetch(DOEL, { method: 'POST', keepalive: tekst.length < 60000, body: tekst,
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' } })
      .then(function (r) { if (r.status >= 500) throw new Error('meet ' + r.status); });
  }
  function stuur() {
    clearTimeout(timer); timer = null;
    try {
      // Eén keer opnieuw met hetzelfde batchnummer: de server telt dat nooit dubbel.
      if (mislukt) { var m = mislukt; mislukt = null; verzend(m).catch(function () {}); }
      var p = pakket();
      if (p) verzend(p).catch(function () { mislukt = p; if (!timer) timer = setTimeout(stuur, WACHT * 2); });
      if ((los.length || Object.keys(objecten).length) && !timer) timer = setTimeout(stuur, 500);
    } catch (e) { /* stil */ }
  }

  // ── Tijd dat de pagina zichtbaar was ───────────────────────────────────
  var zichtbaarVanaf = document.visibilityState === 'visible' ? Date.now() : 0, sec = 0;
  function klok() {
    if (zichtbaarVanaf) { sec += (Date.now() - zichtbaarVanaf) / 1000; zichtbaarVanaf = 0; }
    var s = Math.min(1800, Math.round(sec));
    if (s > 0) { sec = 0; los.push({ e: 'engagement', p: { sec: String(s) } }); }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { klok(); stuur(); } else zichtbaarVanaf = Date.now();
  });
  window.addEventListener('pagehide', function () { if (zichtbaarVanaf) klok(); stuur(); });

  // ── Klikken op links: route, website, social, telefoon, mail ───────────
  function objectBij(el) { var d = el.closest('[data-mo]'); return d ? d.getAttribute('data-mo') : ''; }
  document.addEventListener('click', function (e) {
    try {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var h = a.getAttribute('href'), inPaneel = a.closest('.yg-route, .yg-rp, #yg-route'), o = objectBij(a);
      if (/^https:\/\/(www\.google\.com\/maps\/dir|maps\.apple\.com|waze\.com)\//.test(h)) {
        if (inPaneel || !o) { var n = window.YGRoute && YGRoute.aantal(); if (n > 0 && n < 50) tel('route_export', null, { stops: String(n) }); }
        else tel('directions_click', o);
        return;
      }
      if (!o || inPaneel || a.closest('.yg-deelmenu, header, footer')) return;
      if (/^tel:/i.test(h)) tel('phone_click', o);
      else if (/^mailto:/i.test(h)) tel('email_click', o);
      else if (/^https?:\/\//i.test(h)) {
        var host = new URL(h).hostname;
        if (/(^|\.)yardigo\.(nl|be|de|app)$|(^|\.)(openstreetmap\.org|google\.[a-z.]+|officielebekendmakingen\.nl)$/.test(host)) return;
        tel(/(^|\.)(facebook\.com|fb\.me|instagram\.com|tiktok\.com|youtube\.com|x\.com|twitter\.com)$/.test(host) ? 'social_link_click' : 'organizer_website_click', o);
      }
    } catch (x) { /* stil */ }
  }, true);

  // ── Echt zichtbare pins ────────────────────────────────────────────────
  // Een pin telt als: (1) het een losse pin is en geen cluster, (2) het midden
  // binnen de kaart en het scherm valt, (3) er niets overheen ligt, en (4) de
  // kaart daarna een seconde stilstond en de pin er dan nog steeds zo staat.
  function bovenop(el) {
    var d = el.firstElementChild || el, r = d.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (r.width < 2 || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false;
    var raak = document.elementFromPoint(x, y);
    return !!raak && (raak === el || el.contains(raak));
  }
  function kaart(map) {
    var t = null, frames = 0;
    function zoek() {
      var uit = {}, n = 0;
      if (document.visibilityState !== 'visible') return uit;
      map.eachLayer(function (l) {
        if (n >= MAX_PINS || !l._mo || uit[l._mo] || gezien['map_pin_impression|' + l._mo]) return;
        var el = l.getElement && l.getElement();
        if (el && el.isConnected && bovenop(el)) { uit[l._mo] = 1; n++; }
      });
      return uit;
    }
    function plan() {
      clearTimeout(t);
      t = setTimeout(function () {
        var een = zoek();
        t = setTimeout(function () { var twee = zoek(); Object.keys(een).forEach(function (o) { if (twee[o]) tel('map_pin_impression', o); }); }, ZICHTBAAR);
      }, 150);
    }
    map.on('movestart zoomstart', function () { clearTimeout(t); });
    map.on('moveend zoomend layeradd popupclose', plan);
    window.addEventListener('scroll', plan, { passive: true });
    // Zelf schuiven of zoomen, niet de kaart die zichzelf goed zet.
    var el = map.getContainer();
    ['pointerdown', 'wheel', 'keydown'].forEach(function (s) { el.addEventListener(s, function () { frames = Date.now(); }, { passive: true, capture: true }); });
    map.on('moveend', function () { if (Date.now() - frames < 2000) tel('map_used'); });
    plan();
  }

  // ── Rijen in een lijst ─────────────────────────────────────────────────
  var kijker = window.IntersectionObserver ? new IntersectionObserver(function (rijen) {
    rijen.forEach(function (r) {
      var el = r.target;
      clearTimeout(el._meet);
      if (r.isIntersecting) el._meet = setTimeout(function () {
        if (!el.isConnected || document.visibilityState !== 'visible') return;
        tel('search_result_impression', el.getAttribute('data-id')); kijker.unobserve(el);
      }, ZICHTBAAR);
    });
  }, { threshold: 0.5 }) : null;
  function rij(el) { if (kijker) kijker.observe(el); }

  function paginaSoort() {
    var p = location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
    if (p === '/' || p === '/fr') return 'home';
    var m = /^\/(kaart|plek|route|organisator|standhouder|aanmelden|account|app)(\/|$)/.exec(p);
    if (m) return m[1];
    if (/^\/(v\/|site\/verkoop)/.test(p)) return 'verkoop';
    if (/^\/(rommelmarkt|vlooienmarkt|opritverkoop|garageverkoop|rommelroute|kerstmarkten|beurzen|kringloop|oliebollen|weekmarkt|boerderijwinkel|minibieb|vintage|agenda)(\/|$)/.test(p)) return 'plaats';
    return 'overig';
  }

  window.YGMeet = { tel: tel, kaart: kaart, rij: rij, stuur: stuur };
  tel('page_view', null, { pagina: paginaSoort() });
  // Wat andere scripts al klaarzetten voordat dit bestand er was.
  (YG.meetRij || []).forEach(function (x) { window.YGMeet[x[0]].apply(null, x[1]); });
  YG.meetRij = null;
})();
