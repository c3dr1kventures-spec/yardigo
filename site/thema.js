// Dag- en nachtstand (31 dec 2026). Staat vóór de stijlen in de <head>, zodat een
// pagina nooit eerst wit opflitst. Zonder keuze volgt de site het toestel; een
// keuze blijft in deze browser en geldt ook voor /app (zelfde sleutel 'yg-dark').
// De kleuren staan onderaan site.css (html[data-thema="nacht"]).
(function () {
  'use strict';
  var root = document.documentElement, toestel = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function keuze() { try { return localStorage.getItem('yg-dark'); } catch (e) { return null; } }
  function nacht() { return root.getAttribute('data-thema') === 'nacht'; }
  function toon() {
    var k = keuze(), aan = k === '1' || (k !== '0' && !!toestel && toestel.matches), was = nacht();
    if (aan) root.setAttribute('data-thema', 'nacht'); else root.removeAttribute('data-thema');
    if (was !== aan) document.dispatchEvent(new CustomEvent('yg-thema'));
  }
  window.YGThema = { nacht: nacht, zet: function (aan) {
    try { localStorage.setItem('yg-dark', aan ? '1' : '0'); } catch (e) {
      if (aan) root.setAttribute('data-thema', 'nacht'); else root.removeAttribute('data-thema');
      document.dispatchEvent(new CustomEvent('yg-thema')); return;
    }
    toon();
  } };
  toon();
  if (toestel && toestel.addEventListener) toestel.addEventListener('change', toon);
  window.addEventListener('storage', function (e) { if (e.key === 'yg-dark') toon(); });
})();
