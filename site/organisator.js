// /organisator/<slug>: openbare pagina van een organisator met komende markten
// en praktische informatie voor bezoekers en standhouders.
// Data: get_organisator_publiek (organisatoren.sql). Vereist: site.js en kaart.js.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FAC = ['parkeren', 'toilet', 'eten', 'overdekt', 'pin', 'rolstoel', 'honden', 'kinderen', 'gratis'];
  // Eigen eenvoudige tekens, geen merkbestanden van buiten.
  var SOCIAL = [
    ['facebook', 'Facebook', '<path d="M14 8.5h2.5V5H14c-2.2 0-3.7 1.5-3.7 3.8v1.9H8v3.4h2.3V21h3.5v-6.9h2.5l.5-3.4h-3V9.3c0-.5.2-.8.2-.8z" fill="currentColor"/>'],
    ['instagram', 'Instagram', '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/></g><circle cx="16.6" cy="7.4" r="1.2" fill="currentColor"/>'],
    ['tiktok', 'TikTok', '<path d="M13.5 4v11.2a3.2 3.2 0 1 1-3.2-3.2M13.5 4c.3 2.6 2 4.2 4.8 4.4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>']
  ];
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
      if (o.cover_url) { $('op-cover-img').src = o.cover_url; $('op-cover').hidden = false; document.querySelector('.yg-shp').classList.add('heeft-cover'); }
      $('op-naam').textContent = o.naam;
      var social = SOCIAL.filter(function (s) { return /^https:\/\//i.test(o[s[0]] || ''); });
      $('op-social').innerHTML = social.map(function (s) {
        return '<li><a href="' + esc(o[s[0]]) + '" target="_blank" rel="noopener nofollow ugc"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">' + s[2] + '</svg>' + s[1] + '</a></li>';
      }).join('');
      $('op-social').hidden = !social.length;
      var sub = [];
      if (o.regio) sub.push(o.regio);
      if (markten.length) sub.push(markten.length === 1 ? t('og.marketsOne') : t('og.markets', { n: markten.length, p: o.plaatsen || 1 }));
      if (o.geweest) sub.push(t('og.been', { n: o.geweest }));
      $('op-sub').textContent = sub.join(' · ');
      if (o.over) { $('op-over').textContent = o.over; $('op-over').hidden = false; }

      var fotos = (o.fotos || []).filter(function (f) { return /^https?:\/\//i.test(f); });
      $('op-fotos').innerHTML = fotos.map(function (f, i) {
        return '<li><button type="button" data-foto="' + i + '" aria-label="' + esc(t('og.photoN', { n: i + 1, t: fotos.length })) + '"><img src="' + esc(f) + '" alt="" loading="lazy"></button></li>';
      }).join('');
      $('op-fotos').classList.toggle('is-breed', fotos.length < 3);
      $('op-fotos').classList.toggle('is-vier', fotos.length === 4);
      $('op-fotos').addEventListener('click', function (e) {
        var b = e.target.closest('[data-foto]');
        if (b) YGDelen.vergroot(null, fotos[+b.getAttribute('data-foto')], o.naam);
      });
      $('op-fotos-blok').hidden = !fotos.length;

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

      var links = [['website', 'Website']].filter(function (l) { return o[l[0]]; })
        .map(function (l) { return '<a class="yg-btn yg-btn--outline" href="' + esc(o[l[0]]) + '" target="_blank" rel="noopener nofollow ugc">' + l[1] + '</a>'; });
      if (o.email) links.push('<a class="yg-btn yg-btn--outline" href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a>');
      if (o.telefoon) links.push('<a class="yg-btn yg-btn--outline" href="tel:' + esc(o.telefoon.replace(/[^+0-9]/g, '')) + '">' + esc(o.telefoon) + '</a>');
      $('op-links').innerHTML = links.join('');
      $('op-contact').hidden = !links.length;

      // Structured data voor Google: de organisatie en haar markten.
      var ld = { '@context': 'https://schema.org', '@type': 'Organization', name: o.naam, url: url,
        sameAs: [o.website, o.facebook, o.instagram, o.tiktok].filter(Boolean),
        event: markten.filter(function (m) { return !m.gaat_niet_door; }).slice(0, 20).map(function (m) {
          return { '@type': 'Event', name: m.titel, startDate: m.date_start, endDate: m.date_end || m.date_start, url: 'https://www.yardigo.nl/v/' + m.id,
            eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: m.plaats, address: m.plaats } };
        }) };
      if (o.logo_url) ld.logo = o.logo_url;
      if (o.cover_url || fotos.length) ld.image = [o.cover_url].concat(fotos).filter(Boolean);
      var sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.textContent = JSON.stringify(ld); document.head.appendChild(sc);

      $('op-laden').hidden = true; $('op-inhoud').hidden = false;
    }).catch(fout);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
