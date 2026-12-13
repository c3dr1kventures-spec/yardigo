// /kramen: register van alle goedgekeurde standhouders, met zoeken, filteren op
// soort en provincie en sorteren. Nog verborgen (noindex, nergens gelinkt) tot er
// genoeg kramen zijn. Data: get_standhouders_lijst (Supabase, 13 dec 2026).
// Vereist: site.js en kaart.js.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SOORTEN = ['tweedehands', 'kleding', 'ambacht', 'eten', 'foodtruck', 'snoep', 'oliebollen', 'planten', 'speelgoed', 'boeken', 'overig'];

  function start() {
    var K = window.YGKaart, esc = K.esc, t = YG.t;
    var alle = [], soort = '', plek = K.bewaardePlek && K.bewaardePlek();
    var p = new URLSearchParams(location.search);
    if (p.get('q')) $('kr-q').value = p.get('q');
    if (SOORTEN.indexOf(p.get('soort')) >= 0) soort = p.get('soort');
    if (!plek) $('kr-sort').querySelector('[value=dichtbij]').hidden = true;

    function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    function km(s) { return plek && s.lat != null ? K.afstand(plek, { lat: s.lat, lng: s.lng }) : Infinity; }

    function soortKnoppen() {
      var tel = {};
      alle.forEach(function (s) { (s.soorten || []).forEach(function (x) { tel[x] = (tel[x] || 0) + 1; }); });
      var knop = function (w, label, n) {
        return '<button type="button" class="yg-chip" data-soort="' + w + '" aria-pressed="' + (soort === w) + '">' + esc(label) +
          (n != null ? ' <span class="yg-count">' + n + '</span>' : '') + '</button>';
      };
      $('kr-soorten').innerHTML = knop('', t('kr.all')) + SOORTEN.filter(function (x) { return tel[x]; })
        .map(function (x) { return knop(x, t('sh.type.' + x), tel[x]); }).join('');
    }

    function provincies() {
      var set = {};
      alle.forEach(function (s) { (s.provincies || []).forEach(function (x) { set[x] = 1; }); });
      var gekozen = p.get('provincie') || '';
      $('kr-prov').innerHTML = '<option value="">' + esc(t('kr.all')) + '</option>' + Object.keys(set).sort().map(function (x) {
        return '<option' + (x === gekozen ? ' selected' : '') + '>' + esc(x) + '</option>';
      }).join('');
    }

    function kaartje(s) {
      var soorten = (s.soorten || []).map(function (x) { return t('sh.type.' + x); }).join(' · ');
      var d = s.volgende_datum, k = km(s);
      var volgende = d
        ? '<p class="yg-kr__volgende"><span class="yg-shp__datum">' + esc(K.dagKort(d)) + '<strong>' + Number(d.slice(8)) + '</strong></span><span>' +
          esc(t('kr.next')) + ' <a href="/v/' + encodeURIComponent(s.volgende_id) + '">' + esc(s.volgende_titel) + '</a>, ' + esc(s.volgende_plaats || '') +
          (k < Infinity ? ' (' + Math.round(k) + ' km)' : '') + (s.komend > 1 ? '<br><span class="yg-meta">' + esc(t('kr.more', { n: s.komend - 1 })) + '</span>' : '') + '</span></p>'
        : '<p class="yg-meta yg-kr__volgende">' + esc(t('kr.noneYet')) + '</p>';
      var href = '/standhouder/' + encodeURIComponent(s.slug);
      return '<li class="yg-kr__item"><a class="yg-kr__kop" href="' + href + '"><img class="yg-sh__logo" src="' + esc(s.logo_url) + '" alt="" loading="lazy" width="56" height="56">' +
        '<span><strong>' + esc(s.naam) + '</strong><span class="yg-meta">' + esc(soorten + (s.plaats ? ' · ' + s.plaats : '')) + '</span></span></a>' +
        '<p class="yg-kr__oms">' + esc(s.omschrijving) + '</p>' + volgende + '</li>';
    }

    function toon() {
      var q = norm($('kr-q').value.trim()), prov = $('kr-prov').value, sort = $('kr-sort').value;
      var lijst = alle.filter(function (s) {
        if (soort && (s.soorten || []).indexOf(soort) < 0) return false;
        if (prov && (s.provincies || []).indexOf(prov) < 0) return false;
        if (!q) return true;
        var hooi = norm([s.naam, s.omschrijving, s.plaats, s.volgende_plaats, (s.soorten || []).map(function (x) { return t('sh.type.' + x); }).join(' '), (s.provincies || []).join(' ')].join(' '));
        return q.split(/\s+/).every(function (w) { return hooi.indexOf(w) >= 0; });
      });
      var cmp = {
        binnenkort: function (a, b) { return (a.volgende_datum || '9').localeCompare(b.volgende_datum || '9') || km(a) - km(b) || a.naam.localeCompare(b.naam); },
        dichtbij: function (a, b) { return km(a) - km(b) || (a.volgende_datum || '9').localeCompare(b.volgende_datum || '9'); },
        nieuw: function (a, b) { return String(b.sinds).localeCompare(String(a.sinds)); },
        naam: function (a, b) { return a.naam.localeCompare(b.naam, 'nl'); }
      }[sort] || null;
      if (cmp) lijst.sort(cmp);
      $('kr-n').textContent = lijst.length === 1 ? t('kr.n1') : t('kr.n', { n: lijst.length });
      $('kr-lijst').innerHTML = lijst.map(kaartje).join('') || '<li class="yg-meta">' + esc(t('kr.empty')) + '</li>';
      var u = new URLSearchParams();
      if ($('kr-q').value.trim()) u.set('q', $('kr-q').value.trim());
      if (soort) u.set('soort', soort);
      if (prov) u.set('provincie', prov);
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    }

    $('kr-q').addEventListener('input', toon);
    $('kr-prov').addEventListener('change', toon);
    $('kr-sort').addEventListener('change', toon);
    $('kr-soorten').addEventListener('click', function (e) {
      var b = e.target.closest('[data-soort]'); if (!b) return;
      soort = b.getAttribute('data-soort'); soortKnoppen(); toon();
    });

    fetch(K.SUPABASE_URL + '/rest/v1/rpc/get_standhouders_lijst', {
      method: 'POST', headers: { apikey: K.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + K.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: '{}'
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (l) {
      alle = l || [];
      soortKnoppen(); provincies(); toon();
    }).catch(function () { $('kr-n').textContent = t('kr.error'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
