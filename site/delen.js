// Delen van een markt of verkoop (14 dec 2026). Eén ingang: YGDelen.deel(v, bron).
// bron = 'affiche' (schermvullende affiche) of 'pagina' (verkooppagina, kaartpopup).
//
// Volgorde: Capacitor Share (als de site ooit in de app draait), dan het
// deelmenu van de telefoon (navigator.share), anders een klein menu met
// WhatsApp, Facebook en Kopieer link. Annuleren geeft geen melding.
// Elke deelactie telt anoniem mee in page_views als pad
// 'share:<listing-id>:<bron>:<methode>' (geen persoonsgegevens).
//
// YGDelen.vergroot(v, src, alt): affiche schermvullend met onderaan een balk
// "Deel deze markt" en, als het toestel bestanden kan delen, "Deel als afbeelding"
// (affiche met daaronder een smalle YardiGo-balk). Nooit bij garagesales of
// rommelroutes: op hun foto's kan een huis of adres staan.
//
// Vereist: site.js en kaart.js. Geen onclick in HTML: knoppen krijgen listeners.
(function () {
  'use strict';
  var SUPABASE = 'https://fwehqudhwzcnkcuypuqw.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
  var t = function (k, w) { return YG.t(k, w); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var codes = {};   // listing-id → short_code (de verkooppagina kent hem niet uit get_listing_detail)

  function prive(v) { return v.soort === 'oprit' || v.soort === 'route'; }
  function domein() { return /\.be$/.test(location.hostname) ? 'yardigo.be' : 'yardigo.nl'; }

  function link(v, bron) {
    var code = v.kort || codes[v.id];
    return code
      ? 'https://' + domein() + '/s/' + encodeURIComponent(code) + '?ref=share&src=' + bron
      : 'https://' + domein() + '/v/' + encodeURIComponent(v.id) + '?via=share-' + bron;
  }
  function kortLink(v) {
    var code = v.kort || codes[v.id];
    return domein() + (code ? '/s/' + code : '');
  }

  // Short_code vooraf ophalen: navigator.share moet direct op de tik volgen,
  // daar past geen extra verzoek tussen.
  function bereid(v) {
    if (!v || v.kort || codes[v.id] !== undefined) return;
    codes[v.id] = null;
    fetch(SUPABASE + '/rest/v1/listings?select=short_code&limit=1&id=eq.' + encodeURIComponent(v.id), {
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      if (rows && rows[0] && rows[0].short_code) codes[v.id] = rows[0].short_code;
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
    try {
      if (localStorage.getItem('yg-intern') === '1') return;
      if (navigator.webdriver || /^(localhost|127\.|.*\.vercel\.app$)/.test(location.hostname)) return;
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

  // ── Affiche als afbeelding ─────────────────────────────────────────────
  function laadBeeld(src, cors) {
    return new Promise(function (ok, nee) {
      var img = new Image();
      if (cors) img.crossOrigin = 'anonymous';
      img.onload = function () { ok(img); };
      img.onerror = nee;
      img.src = src;
    });
  }
  function kanBestanden() {
    try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })] })); }
    catch (e) { return false; }
  }
  // Affiche met daaronder (niet eroverheen) een smalle balk: logo + korte link.
  function maakBestand(v, src) {
    // Eigen query, zodat Safari geen eerder geladen kopie zonder CORS-kop hergebruikt.
    var los = src + (src.indexOf('?') < 0 ? '?' : '&') + 'deel=1';
    return Promise.all([laadBeeld(los, true), laadBeeld('/site/logo.svg', false).catch(function () { return null; })]).then(function (b) {
      var img = b[0], logo = b[1];
      var w = Math.min(img.naturalWidth, 1600), h = Math.round(img.naturalHeight * (w / img.naturalWidth));
      var balk = Math.max(64, Math.round(w * 0.075));
      var c = document.createElement('canvas');
      c.width = w; c.height = h + balk;
      var x = c.getContext('2d');
      x.drawImage(img, 0, 0, w, h);
      x.fillStyle = '#3A6B4A'; x.fillRect(0, h, w, balk);
      var pad = Math.round(balk * 0.25), lh = balk - pad * 2, lx = pad;
      if (logo) { var lw = Math.round(lh * 22 / 28); x.drawImage(logo, lx, h + pad, lw, lh); lx += lw + pad * 0.8; }
      x.fillStyle = '#FFFFFF'; x.textBaseline = 'middle';
      x.font = '700 ' + Math.round(balk * 0.36) + 'px Geologica, system-ui, sans-serif';
      x.fillText('YardiGo', lx, h + balk / 2);
      x.textAlign = 'right';
      x.font = '600 ' + Math.round(balk * 0.32) + 'px Geologica, system-ui, sans-serif';
      x.fillText(kortLink(v), w - pad, h + balk / 2);
      return new Promise(function (ok, nee) {
        // toBlob gooit SecurityError als het canvas 'tainted' is: dan geen knop.
        try { c.toBlob(function (blob) { blob ? ok(new File([blob], 'yardigo-' + (v.kort || codes[v.id] || v.id.slice(0, 8)) + '.png', { type: 'image/png' })) : nee(new Error('leeg')); }, 'image/png'); }
        catch (e) { nee(e); }
      });
    });
  }

  // ── Schermvullende affiche ─────────────────────────────────────────────
  function vergroot(v, src, alt) {
    var laag = document.createElement('div');
    laag.className = 'yg-lightbox yg-lightbox--deel';
    laag.setAttribute('role', 'dialog'); laag.setAttribute('aria-modal', 'true'); laag.setAttribute('aria-label', alt || '');
    var label = v && v.soort === 'markt' ? t('share.market') : t('share.sale');
    laag.innerHTML =
      '<div class="yg-lightbox__beeld"><img src="' + esc(src) + '" alt="' + esc(alt || '') + '"></div>' +
      (v ? '<div class="yg-lightbox__balk"><button type="button" class="yg-btn yg-btn--primary" data-deel="link"><span aria-hidden="true">📤</span> ' + esc(label) + '</button>' +
        '<button type="button" class="yg-btn yg-lightbox__klein" data-deel="beeld" hidden>' + esc(t('share.asImage')) + '</button></div>' : '') +
      '<button type="button" class="yg-lightbox__dicht" aria-label="' + esc(t('img.close')) + '">×</button>';
    var terug = document.activeElement, bestand = null, weg = false;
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
    var knop = balk.querySelector('[data-deel="link"]'), beeldKnop = balk.querySelector('[data-deel="beeld"]');
    knop.addEventListener('click', function () { deel(v, 'affiche', knop); });
    setTimeout(function () { if (!weg) balk.classList.add('is-open'); }, 1000);

    if (!prive(v) && kanBestanden()) {
      maakBestand(v, src).then(function (f) {
        if (weg || !navigator.canShare({ files: [f] })) return;
        bestand = f; beeldKnop.hidden = false;
      }).catch(function () { /* geen CORS of te groot: alleen de gewone knop */ });
    }
    beeldKnop.addEventListener('click', function () {
      if (!bestand) return;
      var url = link(v, 'affiche');
      navigator.share({ files: [bestand], title: v.titel, text: tekst(v, url) })
        .then(function () { log(v, 'affiche', 'afbeelding'); }, function (e) { if (!geannuleerd(e)) toast(t('share.failed')); });
    });
  }

  window.YGDelen = { deel: deel, vergroot: vergroot, bereid: bereid, link: link, toast: toast };
})();
