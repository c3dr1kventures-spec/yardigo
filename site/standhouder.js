// /standhouder/<slug>: openbare pagina van een kraam, met de markten waar hij
// binnenkort staat. Data: get_standhouder_publiek (standhouders.sql).
// Vereist: site.js en kaart.js.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function start() {
    var K = window.YGKaart, esc = K.esc, t = YG.t;
    var slug = (/^\/standhouder\/([a-z0-9-]{1,80})\/?$/.exec(location.pathname) || [])[1] || new URLSearchParams(location.search).get('s') || '';
    function fout() { $('sp-laden').textContent = t('sh.notFound'); }
    if (!slug) return fout();
    fetch(K.SUPABASE_URL + '/rest/v1/rpc/get_standhouder_publiek', {
      method: 'POST', headers: { apikey: K.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + K.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: slug })
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (s) {
      if (!s) return fout();
      var soorten = (s.soorten || []).map(function (x) { return t('sh.type.' + x); }).join(' · ');
      document.title = s.naam + ' | ' + t('sh.title') + ' | YardiGo';
      var md = document.querySelector('meta[name=description]');
      if (md) md.setAttribute('content', s.naam + ': ' + s.omschrijving);
      var can = document.querySelector('link[rel=canonical]');
      if (can) can.href = 'https://www.yardigo.nl/standhouder/' + s.slug;

      if (window.YGKraamStijl) YGKraamStijl.zet($('sp-stijl'), s.stijl);
      $('sp-logo').src = s.logo_url; $('sp-logo').alt = s.naam;
      if (window.YGSpeldje) YGSpeldje.zet($('sp-speld'), s.speldje);
      if (s.cover_url) { $('sp-cover-img').src = s.cover_url; $('sp-cover').hidden = false; document.querySelector('.yg-shp').classList.add('heeft-cover'); }
      $('sp-naam').textContent = s.naam;
      $('sp-soort').textContent = soorten + (s.plaats ? ' · ' + s.plaats : '');
      $('sp-ok').lastChild.textContent = ' ' + t('sh.ok');
      $('sp-omschrijving').textContent = s.omschrijving;
      var chips = (s.kenmerken || []).map(function (k) { return '<span class="yg-chip yg-chip--static">' + esc(t('sh.feat.' + k)) + '</span>'; });
      $('sp-kenmerken').innerHTML = chips.join(''); $('sp-kenmerken').hidden = !chips.length;

      var datum = new Date(s.sinds).toLocaleDateString(YG.taal === 'nl' ? 'nl-NL' : YG.taal, { month: 'long', year: 'numeric' });
      $('sp-feiten').textContent = [s.geweest ? (s.geweest === 1 ? t('sh.been1') : t('sh.beenN', { n: s.geweest })) : '', t('sh.since', { d: datum })].filter(Boolean).join(' · ');

      $('sp-agenda-kop').textContent = t('sh.upcoming');
      $('sp-agenda').innerHTML = (s.komend || []).map(function (m) {
        var d = (m.dagen && m.dagen[0]) || (m.date_start < K.vandaagISO() && m.date_end ? K.vandaagISO() : m.date_start);
        var tot = m.date_end && m.date_end !== m.date_start ? ' – ' + K.dagLang(m.date_end) : '';
        var wanneer = m.dagen && m.dagen.length ? m.dagen.map(K.dagLang).join(', ') : K.dagLang(m.date_start) + tot;
        var tijd = m.time_start ? ', ' + m.time_start.slice(0, 5).replace(/^0/, '') + (m.time_end ? '–' + m.time_end.slice(0, 5).replace(/^0/, '') : '') : '';
        return '<li><a href="/v/' + encodeURIComponent(m.id) + '"><span class="yg-shp__datum">' + esc(K.dagKort(d)) + '<strong>' + Number(d.slice(8)) + '</strong></span>' +
          '<span><strong>' + esc(m.titel) + '</strong><br><span class="yg-meta">' + esc(m.plaats + ' · ' + wanneer + tijd) + '</span></span></a></li>';
      }).join('') || '<li class="yg-meta">' + esc(t('sh.none')) + '</li>';

      var fotos = (s.fotos || []).filter(Boolean);
      $('sp-aanbod').hidden = !fotos.length;
      $('sp-aanbod-kop').textContent = t('sh.offer');
      $('sp-fotos').innerHTML = fotos.map(function (f) { return '<a href="' + esc(f) + '" target="_blank" rel="noopener"><img src="' + esc(f) + '" alt="' + esc(s.naam) + '" loading="lazy"></a>'; }).join('');

      var links = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['website', 'Website']].filter(function (l) { return s[l[0]]; })
        .map(function (l) { return '<a class="yg-btn yg-btn--outline" href="' + esc(s[l[0]]) + '" target="_blank" rel="noopener nofollow ugc">' + l[1] + '</a>'; });
      if (s.publiek_email) links.push('<a class="yg-btn yg-btn--outline" href="mailto:' + esc(s.publiek_email) + '">' + esc(s.publiek_email) + '</a>');
      if (s.publiek_telefoon) links.push('<a class="yg-btn yg-btn--outline" href="tel:' + esc(s.publiek_telefoon.replace(/[^+0-9]/g, '')) + '">' + esc(s.publiek_telefoon) + '</a>');
      $('sp-contact').hidden = !links.length;
      $('sp-contact-kop').textContent = t('sh.contact');
      $('sp-links').innerHTML = links.join('');

      var info = [];
      if ((s.betalen || []).length) info.push('<strong>' + esc(t('sh.pay')) + ':</strong> ' + esc(s.betalen.map(function (b) { return t('sh.pay.' + b); }).join(', ')));
      if ((s.provincies || []).length) info.push('<strong>' + esc(t('sh.where')) + ':</strong> ' + esc(s.provincies.join(', ')));
      $('sp-info').innerHTML = info.join('<br>'); $('sp-info').hidden = !info.length;

      $('sp-laden').hidden = true; $('sp-inhoud').hidden = false;
    }).catch(fout);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
