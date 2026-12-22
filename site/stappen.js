/* Uitleg in stappen: één kaartje dat je opzij veegt, met Vorige en Volgende.
   Gebruikt door de routeplanner (site/route.js) en Mijn kraam (site/kraam.js).
   Tekst en knoppen per stap komen van de pagina; hier zit alleen het bladeren. */
(function () {
  'use strict';
  function html(o) {
    var n = o.stappen.length;
    return '<section class="yg-stappen" id="' + o.id + '" tabindex="-1" aria-label="' + o.naam + '" data-tel="' + o.tel + '">' +
      '<div class="yg-stappen__top"><img src="/site/img/cedrik-zwaai.png" alt="" width="48" height="48"><p class="yg-stappen__tel" aria-live="polite"></p>' +
      '<div class="yg-stappen__bol">' + o.stappen.map(function (s, i) {
        return '<button type="button" data-stap="' + (i + 1) + '" aria-label="' + o.tel.replace('{n}', i + 1) + ': ' + s.titel + '"><i></i></button>';
      }).join('') + '</div></div>' +
      '<div class="yg-stappen__baan">' + o.stappen.map(function (s) {
        return '<div class="yg-stappen__stap"><h2>' + s.titel + '</h2><ol>' + s.regels.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ol>' + (s.extra || '') + '</div>';
      }).join('') + '</div>' +
      '<div class="yg-stappen__voet"><button type="button" class="yg-btn yg-btn--outline" data-stap="vorige">' + o.vorige + '</button>' +
      '<button type="button" class="yg-btn yg-btn--primary" data-stap="volgende">' + o.volgende + '</button>' +
      '<button type="button" class="yg-btn yg-btn--primary" data-stap="klaar">' + o.klaar + '</button>' +
      '<button type="button" class="yg-stappen__over" data-stap="klaar">' + o.over + '</button></div></section>';
  }

  // Koppelt het kaartje aan stap `nu`. bij(n): iemand bladert. klaar(): uitleg weg.
  function start(el, nu, bij, klaar) {
    if (!el) return;
    var baan = el.querySelector('.yg-stappen__baan'), stappen = [].slice.call(baan.children), n = stappen.length;
    var rustig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function toon() {
      el.querySelector('.yg-stappen__tel').innerHTML = el.getAttribute('data-tel').replace('{n}', nu) + '<span class="yg-sr">: ' + stappen[nu - 1].querySelector('h2').innerHTML + '</span>';
      stappen.forEach(function (s, i) { s.inert = i !== nu - 1; });
      el.querySelectorAll('.yg-stappen__bol button').forEach(function (b, i) {
        b.className = i < nu - 1 ? 'is-klaar' : i === nu - 1 ? 'is-nu' : '';
        if (i === nu - 1) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      var v = el.querySelector('.yg-stappen__voet').children, had = document.activeElement;
      v[0].hidden = nu === 1; v[1].hidden = nu === n; v[2].hidden = nu !== n; v[3].hidden = nu === n;
      // De knop waar je op drukte verdwijnt bij de eerste en laatste stap: houd de focus in het kaartje.
      if (had && had.hidden && el.contains(had)) (nu === n ? v[2] : v[1]).focus({ preventScroll: true });
      maat();
    }
    function maat() { if (baan.clientWidth) baan.style.height = stappen[nu - 1].offsetHeight + 'px'; }
    function schuif(soepel) { baan.scrollTo({ left: (nu - 1) * baan.clientWidth, behavior: soepel && !rustig ? 'smooth' : 'instant' }); }
    var stil = 0;   // tijdens een druk op de knop telt het langsschuiven niet als vegen
    function naar(x) {
      x = Math.max(1, Math.min(n, x));
      if (x === nu) return;
      nu = x; stil = Date.now() + 700; toon(); schuif(true); if (bij) bij(nu);
    }
    baan.addEventListener('scroll', function () {
      if (Date.now() < stil || !baan.clientWidth) return;
      var x = Math.max(1, Math.min(n, Math.round(baan.scrollLeft / baan.clientWidth) + 1));
      if (x !== nu) { nu = x; toon(); if (bij) bij(nu); }
    }, { passive: true });
    baan.addEventListener('touchstart', function () { stil = 0; }, { passive: true });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-stap]'); if (!b) return;
      var s = b.getAttribute('data-stap');
      if (s === 'klaar') klaar(); else naar(s === 'vorige' ? nu - 1 : s === 'volgende' ? nu + 1 : +s);
    });
    if (window.ResizeObserver) {
      var breed = baan.clientWidth;
      new ResizeObserver(function () { maat(); if (baan.clientWidth !== breed) { breed = baan.clientWidth; schuif(); } }).observe(baan);
      stappen.forEach(function (s) { new ResizeObserver(maat).observe(s); });
    }
    toon(); schuif();
  }
  window.YGStappen = { html: html, start: start };
})();
