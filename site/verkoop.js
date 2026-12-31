// YardiGo verkooppagina (/v/… en /v/{id}): galerij met foto's of
// het affiche, wat er te koop is, wanneer en waar, en wat er die dag nog meer
// in de buurt is. Adres en precieze plek volgen de privacyregels van de RPC:
// zonder account geen adres, en bij garagesales alleen het gebied.
// Data en kaart: /site/kaart.js.
(function () {
  'use strict';

  var K, v, fotos = [], nu = 0;
  var DAG_KM = 15;
  var $ = function (id) { return document.getElementById(id); };

  function fout(tekst) { $('laden').textContent = tekst; $('laden').hidden = false; $('inhoud').hidden = true; }

  // Dagen waarop hij nog open is (vanaf vandaag, hooguit een week).
  function dagen(x) {
    var uit = [], d = x.van < K.vandaagISO() ? K.vandaagISO() : x.van;
    for (; d <= x.tot && uit.length < 7; d = K.plus(d, 1)) uit.push(d);
    return uit.length ? uit : [x.van];
  }

  // ── Galerij ──────────────────────────────────────────────────────────
  function toonFoto(i) {
    nu = (i + fotos.length) % fotos.length;
    var img = $('groot');
    img.src = fotos[nu];
    img.alt = v.fotosAlle.length ? YG.t('det.photoOf', { i: nu + 1, n: fotos.length }) + ', ' + v.titel : '';
    $('teller').textContent = (nu + 1) + ' / ' + fotos.length;
    $('duimen').querySelectorAll('button').forEach(function (b, j) { b.setAttribute('aria-current', String(j === nu)); });
  }

  function galerij() {
    fotos = v.fotosAlle.length ? v.fotosAlle : [K.beeld(v)];
    var meer = fotos.length > 1;
    $('galerij').classList.toggle('yg-gal--tekening', !v.fotosAlle.length);
    $('sfeer').hidden = v.fotosAlle.length > 0;
    $('sfeer').setAttribute('data-id', v.id); $('sfeer').setAttribute('data-soort', v.soort);
    ['vorige', 'volgende', 'teller', 'duimen'].forEach(function (id) { $(id).hidden = !meer; });
    $('duimen').innerHTML = meer ? fotos.map(function (src, i) {
      return '<button type="button" aria-label="' + K.esc(YG.t('det.photoOf', { i: i + 1, n: fotos.length })) + '"><img src="' + K.esc(src) + '" alt="" loading="lazy"></button>';
    }).join('') : '';
    $('duimen').querySelectorAll('button').forEach(function (b, i) { b.addEventListener('click', function () { toonFoto(i); YG.meet('gallery_view', v.id); }); });
    $('vorige').addEventListener('click', function () { toonFoto(nu - 1); YG.meet('gallery_view', v.id); });
    $('volgende').addEventListener('click', function () { toonFoto(nu + 1); YG.meet('gallery_view', v.id); });
    $('galerij').addEventListener('keydown', function (e) {
      if (!meer) return;
      if (e.key === 'ArrowLeft') toonFoto(nu - 1);
      if (e.key === 'ArrowRight') toonFoto(nu + 1);
    });
    toonFoto(0);
    // Tik op de affiche of foto: schermvullend, met onderaan een deelknop.
    // Niet bij een sfeertekening (geen eigen beeld).
    if (v.fotosAlle.length) {
      var img = $('groot');
      img.classList.add('is-vergrootbaar');
      img.setAttribute('role', 'button'); img.setAttribute('tabindex', '0');
      img.setAttribute('aria-label', YG.t('img.enlarge'));
      var openGroot = function () { YGDelen.vergroot(v, fotos[nu], img.alt || v.titel); };
      img.addEventListener('click', openGroot);
      img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGroot(); } });
    }
  }

  // ── Knoppen ──────────────────────────────────────────────────────────
  function agenda() {
    YG.meet('calendar_add_initiated', v.id);
    var d = v.dagen[0].replace(/-/g, '');
    var t = function (x) { return x ? x.slice(0, 5).replace(':', '') + '00' : ''; };
    var regels = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//YardiGo//NL', 'BEGIN:VEVENT',
      'UID:' + v.id + '@yardigo.nl', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'];
    // Meerdere dagen met tijden: elke dag hetzelfde tijdvak. Zonder eindtijd drie uur.
    var eind = v.eind || (v.begin && ('0' + Math.min(23, parseInt(v.begin, 10) + 3)).slice(-2) + v.begin.slice(2, 5));
    if (v.begin) {
      regels.push('DTSTART:' + d + 'T' + t(v.begin), 'DTEND:' + d + 'T' + t(eind));
      if (v.dagen.length > 1) regels.push('RRULE:FREQ=DAILY;COUNT=' + v.dagen.length);
    } else regels.push('DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + K.plus(v.dagen[v.dagen.length - 1], 1).replace(/-/g, ''));
    regels.push('SUMMARY:' + v.titel.replace(/[,;\n]/g, ' '), 'LOCATION:' + (v.adres || v.plaats).replace(/[,;\n]/g, ' '),
      'URL:' + location.href, 'END:VEVENT', 'END:VCALENDAR');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([regels.join('\r\n')], { type: 'text/calendar' }));
    a.download = 'yardigo-' + v.id.slice(0, 8) + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // Delen via site/delen.js: korte link, deelmenu of WhatsApp/Facebook/kopieer.
  function delen() { YGDelen.deel(v, 'pagina', $('delen')); }

  // ── Invullen ─────────────────────────────────────────────────────────
  function vulIn() {
    // De vooraf gebouwde /v/-pagina heeft al een titel met datum en plaats (voor Google).
    if (!document.body.hasAttribute('data-id')) document.title = v.titel + ' | YardiGo';
    v.dagen = dagen(v);
    $('soort').textContent = K.soortTekst(v);
    $('soort').className = 'yg-badge yg-badge--' + v.soort;
    $('locatie').textContent = K.locatieTekst(v);
    $('locatie').hidden = !v.locatie;
    $('titel').textContent = v.titel;
    $('datum-dag').textContent = K.dagKort(v.dagen[0]);
    $('datum-nr').textContent = Number(v.dagen[0].slice(8));
    $('wanneer').textContent = K.dagTekst(v);
    $('wanneer').insertAdjacentHTML('afterend', K.livePlek(v));
    K.liveStart([v]);
    $('waar').textContent = v.adres ? v.adres + ', ' + v.plaats : v.plaats;

    var prive = v.soort === 'oprit' || v.soort === 'route';
    var info = '';
    if (!v.adres && prive) {
      var vanaf = v.adresVanaf && new Date(v.adresVanaf) > new Date() ? new Date(v.adresVanaf) : null;
      info = (vanaf ? YG.t('det.addrFrom', { d: vanaf.toLocaleDateString(YG.taal === 'nl' ? 'nl-NL' : YG.taal, { weekday: 'long', day: 'numeric', month: 'long' }) }) + ' ' : '') + YG.t('det.addrLogin');
    }
    $('adres-info').textContent = info;
    $('adres-info').hidden = !info;

    // Route alleen naar een echte plek; bij een gebied zou dat naar het verkeerde huis leiden.
    $('route-plek').innerHTML = K.routeKnop(K.stopVan(v));
    $('route').hidden = v.benadering;
    $('route').href = 'https://www.google.com/maps/dir/?api=1&destination=' + v.lat.toFixed(5) + ',' + v.lng.toFixed(5);
    $('app').href = $('eigenaar-link').href = '/app?v=' + encodeURIComponent(v.id);
    $('benadering').hidden = !v.benadering;

    var tags = v.tags.filter(Boolean);
    $('te-koop').hidden = !tags.length;
    $('tags').innerHTML = tags.map(function (t) { return '<span class="yg-chip yg-chip--static">' + K.esc(t) + '</span>'; }).join('');
    $('over').hidden = !v.beschrijving;
    $('tekst').textContent = v.beschrijving;
    $('bron').hidden = !v.bron;
    $('bron').textContent = v.bron ? YG.t('det.source', { s: v.bron }) : '';
    $('eigenaar').hidden = !(prive && v.fotosAlle.length <= 1);

    $('galerij').setAttribute('aria-label', v.titel);
    galerij();
    $('laden').hidden = true;
    $('inhoud').hidden = false;

    var kaart = K.maakKaart($('minikaart'), { stil: true, toonMidden: false });
    kaart.map.setView([v.lat, v.lng], v.benadering ? 14 : 15, { animate: false });
    if (v.benadering) L.circle([v.lat, v.lng], { radius: 350, color: '#C5612A', weight: 2, fillColor: '#F2A830', fillOpacity: .25 }).addTo(kaart.map);
    else kaart.zet([v], null);
    $('minikaart').setAttribute('aria-label', YG.t('nav.map') + ': ' + v.plaats);
    $('terug').href = $('dag-kaart').href = '/kaart?lat=' + v.lat.toFixed(4) + '&lng=' + v.lng.toFixed(4) + '&p=' + encodeURIComponent(v.plaats);
  }

  // Standhouders die zelf hebben gemeld dat ze hier staan (standhouders.sql).
  // Niet bij een garagesale; daar staan geen kramen.
  function standhouders() {
    if (v.soort === 'oprit') return;
    $('sh-meld').href = '/mijn-kraam?markt=' + encodeURIComponent(v.id);
    $('standhouders').hidden = false;
    fetch(K.SUPABASE_URL + '/rest/v1/rpc/get_standhouders_voor_listing', {
      method: 'POST', headers: { apikey: K.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + K.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_listing_id: v.id })
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (lijst) {
      lijst = lijst || [];
      $('sh-n').textContent = lijst.length ? '(' + lijst.length + ')' : '';
      $('sh-info').hidden = !lijst.length;
      $('sh-lijst').innerHTML = lijst.map(function (s) {
        var soort = (s.soorten || []).map(function (x) { return YG.t('sh.type.' + x); }).join(' · ');
        var dagen = s.dagen && s.dagen.length && v.dagen.length > 1 ? '<span>' + K.esc(YG.t('sh.onDays', { d: s.dagen.map(K.dagLang).join(', ') })) + '</span>' : '';
        return '<li class="yg-sh"><img class="yg-sh__logo" src="' + K.esc(s.logo_url) + '" alt="" width="56" height="56" loading="lazy">' +
          '<div class="yg-sh__tekst"><a href="/standhouder/' + encodeURIComponent(s.slug) + '">' + K.esc(s.naam) + '</a><span class="yg-meta">' + K.esc(soort) + '</span>' +
          '<p>' + K.esc(s.omschrijving) + '</p><div class="yg-sh__onder"><span class="yg-sh__self">' + K.esc(YG.t('sh.self')) + '</span>' + dagen +
          '<button type="button" data-fout="' + s.deelname_id + '">' + K.esc(YG.t('sh.report')) + '</button></div></div></li>';
      }).join('');
      $('sh-lijst').querySelectorAll('[data-fout]').forEach(function (b) {
        b.addEventListener('click', function () {
          var reden = window.prompt(YG.t('sh.reportAsk'));
          if (!reden || reden.trim().length < 2) return;
          fetch(K.SUPABASE_URL + '/rest/v1/rpc/meld_standhouder_fout', {
            method: 'POST', headers: { apikey: K.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + K.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ p_deelname_id: +b.getAttribute('data-fout'), p_reden: reden.trim().slice(0, 300) })
          }).then(function () { b.textContent = YG.t('sh.reportThanks'); b.disabled = true; });
        });
      });
    }).catch(function () { /* blok blijft met alleen de aanmeldknop */ });
  }

  // Organisator: "Ben jij de organisator?" of "Georganiseerd door …" (organisatoren.sql).
  // Ingelogd (zelfde sessie als /app en /account) ziet ook of het jouw markt is.
  function sessieToken() {
    try {
      var s = JSON.parse(localStorage.getItem('sb-fwehqudhwzcnkcuypuqw-auth-token') || 'null');
      return s && s.access_token && s.expires_at * 1000 > Date.now() ? s.access_token : null;
    } catch (e) { return null; }
  }
  function organisator() {
    if (v.soort === 'oprit') return;
    var tok = sessieToken();
    fetch(K.SUPABASE_URL + '/rest/v1/rpc/markt_organisator_info', {
      method: 'POST', headers: { apikey: K.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (tok || K.SUPABASE_ANON_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_listing_id: v.id })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) {
      if (!o) return;
      if (o.organisator) {
        $('org-door').insertAdjacentHTML('beforeend', K.bordje(o.organisator));
        $('org-door').hidden = false;
      }
      var blok = $('org-claim'), knop = $('org-claim-knop'), tekst = $('org-claim-tekst');
      if (o.mijn) {
        $('org-claim-kop').textContent = YG.t('org.mine');
        tekst.textContent = '';
        knop.textContent = YG.t('org.mineBtn'); knop.href = '/account#markten';
      } else if (o.aanvraag) {
        $('org-claim-kop').textContent = YG.t('org.pending');
        tekst.textContent = ''; knop.hidden = true;
      } else if (o.beheerd) {
        return;
      } else {
        tekst.textContent = (o.weergaven >= 10 ? YG.t('org.claimViews', { n: o.weergaven }) + ' ' : '') + YG.t('org.claimText');
        knop.href = '/account?claim=' + encodeURIComponent(v.id);
      }
      blok.hidden = false;
      // Via de claim-zin onder een Facebook-post (/s/<code>?h=c): meteen naar dit blok.
      if (location.hash === '#org-claim') blok.scrollIntoView({ block: 'center' });
    }).catch(function () {});
  }

  // Wat er dezelfde dag dichtbij is: garagesales eerst, dan dichtstbij.
  function dag(alles) {
    var d = v.dagen[0];
    var lijst = K.voegSamen(K.inPeriode(alles, [d, d]))
      .filter(function (x) { return x.id !== v.id && !(x.titel.toLowerCase() === v.titel.toLowerCase() && K.afstand(v, x) < 0.5); })
      .map(function (x) { return Object.assign(x, { km: K.afstand(v, x) }); })
      .filter(function (x) { return x.km <= DAG_KM; })
      .sort(function (a, b) { return (K.VOLGORDE[a.soort] - K.VOLGORDE[b.soort]) || a.km - b.km; })
      .slice(0, 8);
    $('dag').hidden = false;
    $('dag-txt').textContent = lijst.length ? YG.t('det.dayTxt', { k: DAG_KM }) : YG.t('det.dayNone');
    var ul = $('dag-lijst');
    ul.innerHTML = '';
    lijst.forEach(function (x) { ul.appendChild(K.kaartje(x)); });
  }

  function start() {
    K = window.YGKaart;
    // /v/… of de vooraf gebouwde /v/{id} (build/prerender.mjs).
    var pad = /\/v\/([0-9a-f-]{36})/i.exec(location.pathname);
    var id = new URLSearchParams(location.search).get('id') || document.body.getAttribute('data-id') || (pad && pad[1]) || '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) { fout(YG.t('det.notFound')); return; }
    $('delen').addEventListener('click', function () { if (v) delen(); });
    $('delen').setAttribute('aria-haspopup', 'true');
    $('agenda').addEventListener('click', agenda);
    K.detail(id).then(function (x) {
      if (!x) { fout(YG.t('det.notFound')); return; }
      v = x;
      document.body.setAttribute('data-mo', v.id); YG.meet('listing_page_view', v.id);
      YGDelen.bereid(v);   // korte link alvast ophalen
      vulIn();
      standhouders();
      organisator();
      // Lukt de lijst niet, dan blijft de verkoop staan; alleen het dagblok valt weg.
      K.laad().then(dag).catch(function (e) { console.error(e); $('dag').hidden = true; });
    }).catch(function (e) { console.error(e); fout(YG.t('det.notFound')); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
