// /organisator/<slug>: openbare pagina van een organisator met komende markten
// en praktische informatie voor bezoekers en standhouders.
// Data: get_organisator_publiek (organisatoren.sql). Vereist: site.js en kaart.js.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FAC = ['parkeren', 'toilet', 'eten', 'overdekt', 'pin', 'rolstoel', 'honden', 'kinderen', 'gratis'];
  function start() {
    var K = window.YGKaart, esc = K.esc, t = YG.t;
    var slug = (/^\/organisator\/([a-z0-9-]{1,90})\/?$/.exec(location.pathname) || [])[1] || new URLSearchParams(location.search).get('o') || '';
    function fout() { $('op-laden').textContent = t('og.notFound'); }
    if (!slug) return fout();
    fetch(K.SUPABASE_URL + '/rest/v1/rpc/get_organisator_publiek', {
      method: 'POST', headers: { apikey: K.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + K.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: slug })
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (o) {
      if (!o) return fout();
      var markten = o.markten || [];
      var url = 'https://www.yardigo.nl/organisator/' + o.slug;
      document.title = o.naam + ' | ' + t('og.title') + ' | YardiGo';
      var md = document.querySelector('meta[name=description]');
      if (md) md.setAttribute('content', (o.over || t('og.metaDesc', { n: o.naam })).slice(0, 155));
      var can = document.querySelector('link[rel=canonical]');
      if (can) can.href = url;

      if (o.logo_url) { $('op-logo').src = o.logo_url; $('op-logo').alt = o.naam; $('op-logo').hidden = false; $('op-letter').hidden = true; }
      else $('op-letter').textContent = o.naam.charAt(0).toUpperCase();
      if (window.YGSpeldje) YGSpeldje.zet($('op-speld'), o.speldje);
      $('op-site').innerHTML = K.naarSite(o); $('op-site').hidden = !$('op-site').innerHTML;
      $('op-naam').textContent = o.naam;
      var sub = [];
      if (o.regio) sub.push(o.regio);
      if (markten.length) sub.push(markten.length === 1 ? t('og.marketsOne') : t('og.markets', { n: markten.length, p: o.plaatsen || 1 }));
      if (o.geweest) sub.push(t('og.been', { n: o.geweest }));
      $('op-sub').textContent = sub.join(' · ');
      if (o.over) { $('op-over').textContent = o.over; $('op-over').hidden = false; }

      var feiten = [['og.times', o.openingstijden], ['og.entry', o.entree], ['og.good', o.regels]].filter(function (f) { return f[1]; });
      $('op-feiten').innerHTML = feiten.map(function (f) { return '<div><dt>' + esc(t(f[0])) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('');
      var fac = (o.faciliteiten || []).filter(function (f) { return FAC.indexOf(f) >= 0; });
      $('op-fac').innerHTML = fac.map(function (f) { return '<span class="yg-chip yg-chip--static">' + esc(t('og.fac.' + f)) + '</span>'; }).join('');
      $('op-fac').hidden = !fac.length;
      $('op-praktisch').hidden = !feiten.length && !fac.length;

      $('op-agenda').innerHTML = markten.map(function (m) {
        var d = m.date_start < K.vandaagISO() && m.date_end ? K.vandaagISO() : m.date_start;
        var tot = m.date_end && m.date_end !== m.date_start ? ' – ' + K.dagLang(m.date_end) : '';
        var tijd = m.tijd_van ? ', ' + m.tijd_van.slice(0, 5).replace(/^0/, '') + (m.tijd_tot ? '–' + m.tijd_tot.slice(0, 5).replace(/^0/, '') : '') : '';
        return '<li' + (m.gaat_niet_door ? ' class="is-af"' : '') + '><a href="/v/' + encodeURIComponent(m.id) + '"><span class="yg-shp__datum">' + esc(K.dagKort(d)) + '<strong>' + Number(d.slice(8)) + '</strong></span>' +
          '<span><strong>' + esc(m.titel) + '</strong>' + (m.gaat_niet_door ? ' <span class="yg-org__af">' + esc(t('og.cancelled')) + '</span>' : '') +
          '<br><span class="yg-meta">' + esc(m.plaats + ' · ' + K.dagLang(m.date_start) + tot + tijd) + '</span></span></a></li>';
      }).join('') || '<li class="yg-meta">' + esc(t('og.none')) + '</li>';

      if (o.standplaats || o.standplaats_link) {
        $('op-kraam-tekst').textContent = o.standplaats || '';
        $('op-kraam-tekst').hidden = !o.standplaats;
        if (o.standplaats_link) { $('op-kraam-link').href = o.standplaats_link; $('op-kraam-link').hidden = false; }
        $('op-kraam').hidden = false;
      }

      var links = [['website', 'Website'], ['facebook', 'Facebook'], ['instagram', 'Instagram']].filter(function (l) { return o[l[0]]; })
        .map(function (l) { return '<a class="yg-btn yg-btn--outline" href="' + esc(o[l[0]]) + '" target="_blank" rel="noopener nofollow ugc">' + l[1] + '</a>'; });
      if (o.email) links.push('<a class="yg-btn yg-btn--outline" href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a>');
      if (o.telefoon) links.push('<a class="yg-btn yg-btn--outline" href="tel:' + esc(o.telefoon.replace(/[^+0-9]/g, '')) + '">' + esc(o.telefoon) + '</a>');
      $('op-links').innerHTML = links.join('');
      $('op-contact').hidden = !links.length;

      // Structured data voor Google: de organisatie en haar markten.
      var ld = { '@context': 'https://schema.org', '@type': 'Organization', name: o.naam, url: url,
        sameAs: [o.website, o.facebook, o.instagram].filter(Boolean),
        event: markten.filter(function (m) { return !m.gaat_niet_door; }).slice(0, 20).map(function (m) {
          return { '@type': 'Event', name: m.titel, startDate: m.date_start, endDate: m.date_end || m.date_start, url: 'https://www.yardigo.nl/v/' + m.id,
            eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: m.plaats, address: m.plaats } };
        }) };
      if (o.logo_url) ld.logo = o.logo_url;
      var sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.textContent = JSON.stringify(ld); document.head.appendChild(sc);

      $('op-laden').hidden = true; $('op-inhoud').hidden = false;
    }).catch(fout);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
