// Een klein icoontje ("speldje") rechtsonder bij je profielfoto. Voor
// organisatoren, standhouders en bezoekers. De database (speldje_zet in
// speldjes.sql) kent dezelfde lijst; iets toevoegen = op beide plekken.
(function () {
  'use strict';
  var H = '#8A5A2B', L = '#D4964A', G = '#3A6B4A', O = '#E07B39', A = '#F2A830', P = '#7A4E8C', R = '#B4262F', W = '#FFFFFF';
  function vlag(x, y, k) { return '<path d="M' + (x - 4.5) + ' ' + y + 'h9l-4.500 9z" fill="' + k + '"/>'; }
  // naam: [tekst, voor wie (o = organisator, k = kraam, b = bezoeker), tekening op 40x40]
  var LIJST = {
    bordje: ['Houten bordje', 'okb', '<path d="M18 23h4v13h-4z" fill="' + H + '"/><rect x="4" y="7" width="32" height="17" rx="3" fill="' + L + '"/><path d="M10 13h20M10 18h13" stroke="' + H + '" stroke-width="2.4" stroke-linecap="round"/>'],
    luifel: ['Kraamdakje', 'ok', '<path d="M8 21v14M32 21v14M6 29h28" stroke="' + H + '" stroke-width="2.600" stroke-linecap="round"/><path d="M8 6h24l5 12H3z" fill="' + W + '"/><path d="M8 6h5.500L11 18H3zM18 6h4l1 12h-6zM26.500 6H32l5 12h-8z" fill="' + G + '"/><path d="M3 18h8a4 4 0 0 1-8 0zM17 18h6a3 3 0 0 1-6 0zM29 18h8a4 4 0 0 1-8 0z" fill="' + G + '"/><path d="M11 18h6a3 3 0 0 1-6 0zM23 18h6a3 3 0 0 1-6 0z" fill="' + W + '" stroke="' + G + '" stroke-width=".8"/>'],
    pin: ['YardiGo-pin', 'okb', '<path d="M20 3C12.300 3 7 8.800 7 15.800 7 25 20 37 20 37s13-12 13-21.200C33 8.800 27.700 3 20 3z" fill="' + O + '"/><circle cx="20" cy="15.500" r="5.800" fill="' + W + '"/>'],
    slinger: ['Vlaggetjes', 'okb', '<path d="M3 11q17 12 34 0" fill="none" stroke="' + H + '" stroke-width="2"/>' + vlag(9, 14.500, G) + vlag(20, 17, A) + vlag(31, 14.500, P) + '<circle cx="3.500" cy="11" r="2" fill="' + H + '"/><circle cx="36.500" cy="11" r="2" fill="' + H + '"/>'],
    pootje: ['Pootje van Cedrik', 'kb', '<path d="M20 19c-6 0-10 5-10 9.500 0 3.500 2.500 5 5 5 2 0 3-1 5-1s3 1 5 1c2.500 0 5-1.500 5-5C30 24 26 19 20 19z" fill="#4A4038"/><g fill="#4A4038"><ellipse cx="9" cy="18" rx="3.200" ry="4.400" transform="rotate(-24 9 18)"/><ellipse cx="16" cy="10.500" rx="3.300" ry="4.800"/><ellipse cx="24" cy="10.500" rx="3.300" ry="4.800"/><ellipse cx="31" cy="18" rx="3.200" ry="4.400" transform="rotate(24 31 18)"/></g>'],
    lampje: ['Lampje', 'ok', '<path d="M20 4a11 11 0 0 0-6.500 19.800c1.300 1 2 2.300 2 4.200h9c0-1.900.7-3.200 2-4.200A11 11 0 0 0 20 4z" fill="' + A + '"/><path d="M15.500 31h9M17 35h6" stroke="' + H + '" stroke-width="2.600" stroke-linecap="round"/><path d="M16.500 15l3.500 3 3.500-3" fill="none" stroke="' + W + '" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>'],
    koffer: ['Oude koffer', 'okb', '<path d="M15 12V8.500A2.500 2.500 0 0 1 17.500 6h5A2.500 2.500 0 0 1 25 8.500V12" fill="none" stroke="' + H + '" stroke-width="2.600"/><rect x="4" y="12" width="32" height="21" rx="4" fill="' + H + '"/><path d="M11 12v21M29 12v21" stroke="' + L + '" stroke-width="3"/><rect x="17" y="19" width="6" height="5" rx="1" fill="' + A + '"/>'],
    bloem: ['Bloem', 'okb', '<g fill="#D9679F"><circle cx="20" cy="10.500" r="6"/><circle cx="29" cy="17" r="6"/><circle cx="25.500" cy="27.500" r="6"/><circle cx="14.500" cy="27.500" r="6"/><circle cx="11" cy="17" r="6"/></g><circle cx="20" cy="20" r="5.500" fill="' + A + '"/>'],
    hart: ['Hart', 'okb', '<path d="M20 34S5 25 5 14.800A8 8 0 0 1 20 11a8 8 0 0 1 15 3.800C35 25 20 34 20 34z" fill="' + R + '"/>'],
    ster: ['Ster', 'okb', '<path d="M20 4l4.900 10.300 11.300 1.500-8.300 7.800 2.100 11.200L20 29.400l-10 5.400 2.100-11.200-8.300-7.800 11.300-1.500z" fill="' + A + '"/>'],
    kopje: ['Kopje koffie', 'okb', '<path d="M6 16h22v9a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="#2563A6"/><path d="M28 18.500h2.500a4 4 0 0 1 0 8H28" fill="none" stroke="#2563A6" stroke-width="2.800"/><path d="M13 12q-2.500-3 0-6M21 12q-2.500-3 0-6" fill="none" stroke="#7A857D" stroke-width="2.200" stroke-linecap="round"/>'],
    boek: ['Boek', 'kb', '<path d="M4 9q8-3.500 16 1v23q-8-4.500-16-1z" fill="' + G + '"/><path d="M36 9q-8-3.500-16 1v23q8-4.500 16-1z" fill="' + P + '"/><path d="M8 15q4-1.300 8 .5M8 20q4-1.300 8 .5M32 15q-4-1.300-8 .5M32 20q-4-1.300-8 .5" fill="none" stroke="' + W + '" stroke-width="1.800" stroke-linecap="round"/>'],
    plaat: ['Plaat', 'kb', '<circle cx="20" cy="20" r="16" fill="#2B2F33"/><circle cx="20" cy="20" r="12" fill="none" stroke="#6B7278" stroke-width="1"/><circle cx="20" cy="20" r="9" fill="none" stroke="#6B7278" stroke-width="1"/><circle cx="20" cy="20" r="6" fill="' + O + '"/><circle cx="20" cy="20" r="1.600" fill="' + W + '"/>'],
    knoop: ['Knoop', 'k', '<circle cx="20" cy="20" r="16" fill="' + P + '"/><circle cx="20" cy="20" r="11.500" fill="none" stroke="' + W + '" stroke-width="1.600" opacity=".7"/><g fill="' + W + '"><circle cx="16.500" cy="16.500" r="2.200"/><circle cx="23.500" cy="16.500" r="2.200"/><circle cx="16.500" cy="23.500" r="2.200"/><circle cx="23.500" cy="23.500" r="2.200"/></g>'],
    tas: ['Volle tas', 'b', '<path d="M12 17l-2-10 5 1 1 9zM24 17l3-12 5 3-4 9z" fill="' + A + '"/><path d="M7 16h26l-2.500 19h-21z" fill="' + G + '"/><path d="M14 20v-3a6 6 0 0 1 12 0v3" fill="none" stroke="' + W + '" stroke-width="2.200" stroke-linecap="round"/>'],
    fiets: ['Fiets', 'b', '<g fill="none" stroke="' + G + '" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"><circle cx="10" cy="26" r="6.500"/><circle cx="30" cy="26" r="6.500"/><path d="M10 26l6-12h10l4 12M16 14l4 12h-10M20 26l6-12M26 14l-1-5h4M13 11h5"/></g>'],
    loep: ['Snuffelaar', 'b', '<path d="M25 25l9 9" stroke="' + H + '" stroke-width="5" stroke-linecap="round"/><circle cx="17" cy="17" r="11.500" fill="#DCEBF5" stroke="' + G + '" stroke-width="3.200"/><path d="M11 15a6.500 6.500 0 0 1 5-4.500" fill="none" stroke="' + W + '" stroke-width="2.600" stroke-linecap="round"/>'],
    kaart: ['Routekaart', 'b', '<path d="M4 9l10-3v25L4 34zM14 6l12 3v25l-12-3z" fill="#DCE8D7"/><path d="M26 9l10-3v25l-10 3z" fill="#C3D6BC"/><path d="M4 9l10-3 12 3 10-3v25l-10 3-12-3-10 3z" fill="none" stroke="' + G + '" stroke-width="2" stroke-linejoin="round"/><path d="M9 27q5-8 11-6t11-9" fill="none" stroke="' + O + '" stroke-width="2.600" stroke-dasharray="3 3" stroke-linecap="round"/>']
  };
  function svg(n) { return LIJST[n] ? '<svg viewBox="0 0 40 40" aria-hidden="true">' + LIJST[n][2] + '</svg>' : ''; }
  // Zet het speldje op een (rond) logo; el = de omhullende .yg-speld.
  function zet(el, n) {
    var oud = el.querySelector('.yg-speld__s'); if (oud) oud.remove();
    if (LIJST[n]) el.insertAdjacentHTML('beforeend', '<span class="yg-speld__s" title="' + LIJST[n][0] + '">' + svg(n) + '</span>');
  }
  // Keuzerij: soort o/k/b, huidige keuze, opslaan(naam) geeft een belofte.
  function kiezer(doel, soort, nu, opslaan) {
    var groep = 'speld-' + soort + '-' + Math.random().toString(36).slice(2, 7);
    function keuze(n, tekst, beeld) { return '<label class="yg-speldkeuze"><input type="radio" name="' + groep + '" value="' + n + '"' + ((nu || '') === n ? ' checked' : '') + '><span>' + beeld + '<em>' + tekst + '</em></span></label>'; }
    doel.innerHTML = '<fieldset class="yg-speldrij"><legend class="yg-sr">Kies je icoontje</legend>' + keuze('', 'Geen', '<i aria-hidden="true">–</i>') +
      Object.keys(LIJST).filter(function (n) { return LIJST[n][1].indexOf(soort) >= 0; }).map(function (n) { return keuze(n, LIJST[n][0], svg(n)); }).join('') + '</fieldset><p class="ygf-klein" role="status" data-speldstatus></p>';
    var status = doel.querySelector('[data-speldstatus]'), laatst = nu || '', rij = Promise.resolve();
    doel.addEventListener('change', function (e) {
      if (e.target.name !== groep) return;
      e.stopPropagation();
      var w = e.target.value; status.textContent = 'Opslaan…';
      rij = rij.then(function () { return opslaan(w); }).then(function () { laatst = w; status.textContent = w ? 'Opgeslagen.' : 'Je icoontje is weg.'; }, function () {
        status.textContent = 'Opslaan lukte niet. Probeer het nog eens.';
        doel.querySelectorAll('input').forEach(function (x) { x.checked = x.value === laatst; });
      });
    });
  }
  window.YGSpeldje = { LIJST: LIJST, svg: svg, zet: zet, kiezer: kiezer };
})();
