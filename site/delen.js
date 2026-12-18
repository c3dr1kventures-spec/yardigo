// Delen van een markt of verkoop (14 dec 2026). Eén ingang: YGDelen.deel(v, bron).
// bron = 'affiche' (schermvullende affiche) of 'pagina' (verkooppagina, kaartpopup).
//
// Volgorde: Capacitor Share (als de site ooit in de app draait), dan het
// deelmenu van de telefoon (navigator.share), anders een klein menu met
// WhatsApp, Facebook en Kopieer link. Annuleren geeft geen melding.
// Elke deelactie telt anoniem mee in page_views als pad
// 'share:<listing-id>:<bron>:<methode>' (geen persoonsgegevens).
//
// YGDelen.vergroot(v, src, alt): affiche schermvullend met onderaan een smalle
// strook met een kleine knop "Deel deze markt". Geen "Deel als afbeelding"
// (Christian, 14 dec 2026: opslaan kan al via de telefoon; meer ruimte voor de affiche).
//
// Vereist: site.js en kaart.js. Geen onclick in HTML: knoppen krijgen listeners.
(function () {
  'use strict';
  var SUPABASE = 'https://fwehqudhwzcnkcuypuqw.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
  var t = function (k, w) { return YG.t(k, w); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var codes = {};   // listing-id → short_code (de verkooppagina kent hem niet uit get_listing_detail)

  function domein() { return /\.be$/.test(location.hostname) ? 'yardigo.be' : 'yardigo.nl'; }

  function link(v, bron) {
    var code = v.kort || codes[v.id];
    return code
      ? 'https://' + domein() + '/s/' + encodeURIComponent(code) + '?ref=share&src=' + bron
      : 'https://' + domein() + '/v/' + encodeURIComponent(v.id) + '?via=share-' + bron;
  }

  // Short_code vooraf ophalen: navigator.share moet direct op de tik volgen,
  // daar past geen extra verzoek tussen.
  function bereid(v) {
    if (!v || v.kort || codes[v.id] !== undefined) return;
    codes[v.id] = null;
    fetch(SUPABASE + '/rest/v1/rpc/listing_deelinfo', {
      method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: v.id })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && d.short_code) codes[v.id] = d.short_code;
    }).catch(function () {});
  }

  function eersteDag(v) {
    var d = (v.dagen && v.dagen[0]) || v.van;
    return d ? window.YGKaart.dagLang(d) : '';
  }
  function tekst(v, url) {
    return [v.titel, eersteDag(v), v.plaats].filter(Boolean).join(', ') + ' 👉 ' + url;
  }

  // ── Meten ──────────────────────────────────────────────────────────────
  function log(v, bron, methode) {
    if (window.YG && YG.meet) { YG.meet('share_initiated', v.id, { via: methode }); if (methode === 'kopieer') YG.meet('link_copied', v.id); }
    try {
      if (localStorage.getItem('yg-intern') === '1') return;
      if (navigator.webdriver || /^(localhost|127\.|.*\.vercel\.app$)|\.?yardigo\.(be|de)$/.test(location.hostname)) return;
      var opslag = window.sessionStorage, sid = opslag.getItem('yg-ssid');
      if (!sid) { sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12); opslag.setItem('yg-ssid', sid); }
      fetch(SUPABASE + '/rest/v1/rpc/track_page_view', {
        method: 'POST', keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_path: ('share:' + v.id + ':' + bron + ':' + methode).slice(0, 300), p_session_id: sid, p_referrer: null, p_lang: document.documentElement.lang || null })
      }).catch(function () {});
    } catch (e) { /* geen opslag: niet tellen */ }
  }

  // ── Melding ────────────────────────────────────────────────────────────
  function toast(tekst) {
    var el = document.querySelector('.yg-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'yg-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = tekst;
    el.classList.add('is-open');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('is-open'); }, 2400);
  }

  function kopieer(tekst) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(tekst);
    return new Promise(function (ok, nee) {
      var ta = document.createElement('textarea');
      ta.value = tekst; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : nee(); } catch (e) { nee(e); }
      ta.remove();
    });
  }

  // ── Menu voor de computer ──────────────────────────────────────────────
  var open = null;
  function sluitMenu() {
    if (!open) return;
    document.removeEventListener('click', open.buiten, true);
    document.removeEventListener('keydown', open.toets);
    open.el.remove();
    if (open.knop) { open.knop.setAttribute('aria-expanded', 'false'); open.knop.focus(); }
    open = null;
  }
  function menu(v, bron, knop) {
    if (open) { var zelfde = open.knop === knop; sluitMenu(); if (zelfde) return; }
    var url = link(v, bron), tk = tekst(v, url);
    var el = document.createElement('div');
    el.className = 'yg-deelmenu';
    el.setAttribute('role', 'menu');
    el.innerHTML =
      '<a role="menuitem" href="https://wa.me/?text=' + encodeURIComponent(tk) + '" target="_blank" rel="noopener" data-m="whatsapp">' + esc(t('share.whatsapp')) + '</a>' +
      '<a role="menuitem" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url) + '" target="_blank" rel="noopener" data-m="facebook">' + esc(t('share.facebook')) + '</a>' +
      '<button role="menuitem" type="button" data-m="kopieer">' + esc(t('share.copy')) + '</button>';
    document.body.appendChild(el);
    var r = knop ? knop.getBoundingClientRect() : { left: innerWidth / 2 - 100, bottom: innerHeight / 2, top: innerHeight / 2 };
    var b = el.offsetWidth, h = el.offsetHeight;
    var x = Math.min(Math.max(8, r.left), innerWidth - b - 8);
    var y = r.bottom + 6 + h > innerHeight - 8 ? r.top - h - 6 : r.bottom + 6;
    el.style.left = x + 'px'; el.style.top = Math.max(8, y) + 'px';
    el.querySelectorAll('[data-m]').forEach(function (a) {
      a.addEventListener('click', function () {
        var m = a.getAttribute('data-m');
        log(v, bron, m);
        if (m === 'kopieer') kopieer(url).then(function () { toast(t('share.copied')); }, function () { toast(url); });
        sluitMenu();
      });
    });
    open = {
      el: el, knop: knop,
      buiten: function (e) { if (!el.contains(e.target) && e.target !== knop && !(knop && knop.contains(e.target))) sluitMenu(); },
      toets: function (e) { if (e.key === 'Escape') { e.stopPropagation(); sluitMenu(); } }
    };
    if (knop) knop.setAttribute('aria-expanded', 'true');
    setTimeout(function () { if (open && open.el === el) document.addEventListener('click', open.buiten, true); }, 0);
    document.addEventListener('keydown', open.toets);
    el.querySelector('[data-m]').focus();
  }

  // ── Delen ──────────────────────────────────────────────────────────────
  function geannuleerd(e) { return e && (e.name === 'AbortError' || /cancel|abort/i.test(String(e.message || e))); }

  function deel(v, bron, knop) {
    if (!v) return;
    bron = bron === 'affiche' ? 'affiche' : 'pagina';
    var url = link(v, bron), tk = tekst(v, url);
    var cap = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    if (cap) {
      cap.share({ title: v.titel, text: tk, url: url, dialogTitle: t('share.title') })
        .then(function () { log(v, bron, 'app'); }, function (e) { if (!geannuleerd(e)) menu(v, bron, knop); });
      return;
    }
    var mobiel = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (navigator.share && mobiel) {
      // De tekst eindigt al op de link; url apart zou hem dubbel zetten in WhatsApp.
      navigator.share({ title: v.titel, text: tk })
        .then(function () { log(v, bron, 'systeem'); }, function (e) { if (!geannuleerd(e)) menu(v, bron, knop); });
      return;
    }
    menu(v, bron, knop);
  }

  // ── Schermvullende affiche ─────────────────────────────────────────────
  function vergroot(v, src, alt) {
    if (v && window.YG && YG.meet) YG.meet('poster_view', v.id);
    var laag = document.createElement('div');
    laag.className = 'yg-lightbox yg-lightbox--deel';
    laag.setAttribute('role', 'dialog'); laag.setAttribute('aria-modal', 'true'); laag.setAttribute('aria-label', alt || '');
    var label = v && v.soort === 'markt' ? t('share.market') : t('share.sale');
    laag.innerHTML =
      '<div class="yg-lightbox__beeld"><img src="' + esc(src) + '" alt="' + esc(alt || '') + '"></div>' +
      (v ? '<div class="yg-lightbox__balk"><button type="button" class="yg-lightbox__deel" data-deel="link">' +
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>' + esc(label) + '</button></div>' : '') +
      '<button type="button" class="yg-lightbox__dicht" aria-label="' + esc(t('img.close')) + '">×</button>';
    var terug = document.activeElement, weg = false;
    function dicht() { weg = true; sluitMenu(); document.removeEventListener('keydown', toets); laag.remove(); if (terug && terug.focus) terug.focus(); }
    function toets(e) { if (e.key === 'Escape' && !open) dicht(); }
    // Tik naast de affiche of op het kruisje sluit; de balk en het beeld zelf niet
    // (op het beeld blijft inzoomen met twee vingers werken).
    laag.addEventListener('click', function (e) {
      if (e.target.closest('.yg-lightbox__dicht') || e.target === laag || e.target.classList.contains('yg-lightbox__beeld')) dicht();
    });
    document.addEventListener('keydown', toets);
    document.body.appendChild(laag);
    laag.querySelector('.yg-lightbox__dicht').focus();
    if (!v) return;
    bereid(v);

    var balk = laag.querySelector('.yg-lightbox__balk');
    var knop = balk.querySelector('[data-deel="link"]');
    knop.addEventListener('click', function () { deel(v, 'affiche', knop); });
    setTimeout(function () { if (!weg) balk.classList.add('is-open'); }, 1000);
  }

  window.YGDelen = { deel: deel, vergroot: vergroot, bereid: bereid, link: link, toast: toast };
})();
