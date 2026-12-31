// YardiGo-account op de website. Zelfde Supabase-account en dezelfde sessie
// (localStorage 'sb-<ref>-auth-token') als de app op /app, dus wie hier
// inlogt is ook in de app ingelogd en andersom.
// Vereist /vendor/supabase.min.js (supabase-js 2) vóór dit script.
//
// Op /account (element #acc) regelt dit bestand ook de pagina: inloggen,
// account maken, en ingelogd een menu (mijn kraam, verkopen, routes, uitloggen).
(function () {
  'use strict';
  var URL_ = 'https://fwehqudhwzcnkcuypuqw.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
  var sb = window.supabase.createClient(URL_, KEY);

  function gebruiker() {
    return sb.auth.getSession().then(function (r) { return (r.data && r.data.session && r.data.session.user) || null; });
  }
  function fout(e) {
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/Invalid login credentials/i.test(m)) return 'E-mailadres of wachtwoord klopt niet.';
    if (/already registered|already been registered/i.test(m)) return 'Er is al een account met dit e-mailadres. Log in.';
    if (/Password should be at least/i.test(m)) return 'Kies een wachtwoord van minstens 6 tekens.';
    if (/Email not confirmed/i.test(m)) return 'Bevestig eerst je e-mailadres via de mail die we stuurden.';
    if (/rate limit|too many/i.test(m)) return 'Even te vaak geprobeerd. Wacht een minuut en probeer opnieuw.';
    return m || 'Er ging iets mis. Probeer het opnieuw.';
  }
  function login(email, pass) {
    return sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) { if (r.error) throw r.error; return r.data.user; });
  }
  function registreer(naam, email, pass) {
    return sb.auth.signUp({ email: email, password: pass, options: { data: { display_name: naam } } }).then(function (r) {
      if (r.error) throw r.error;
      var u = r.data && r.data.user;
      // Zelfde profielrij als de app maakt (ensureProfile in app.html).
      if (u && r.data.session) sb.from('profiles').upsert({ id: u.id, display_name: naam }, { onConflict: 'id' }).then(function () {}, function () {});
      return { user: u, sessie: !!(r.data && r.data.session) };
    });
  }
  function rpc(naam, args) {
    return sb.rpc(naam, args || {}).then(function (r) { if (r.error) throw r.error; return r.data; });
  }

  // Foto verkleinen (lange kant standaard max. 1200 px, JPEG) en in je eigen map zetten.
  function verklein(file, max) {
    return new Promise(function (ok, nee) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var x = c.getContext('2d');
        x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : nee(new Error('foto')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); nee(new Error('Dit bestand is geen foto.')); };
      img.src = url;
    });
  }
  function upload(file, map, max) {
    return gebruiker().then(function (u) {
      if (!u) throw new Error('Log eerst in.');
      return verklein(file, max || 1200).then(function (blob) {
        var pad = u.id + '/' + (map || 'standhouder') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
        return sb.storage.from('listings').upload(pad, blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) {
          if (r.error) throw r.error;
          return sb.storage.from('listings').getPublicUrl(pad).data.publicUrl;
        });
      });
    });
  }

  // Alleen paden binnen YardiGo als terugadres.
  function terugPad() {
    var t = new URLSearchParams(location.search).get('terug') || '';
    return /^\/(?!\/)[^\s]*$/.test(t) ? t : '';
  }

  window.YGAuth = { sb: sb, gebruiker: gebruiker, login: login, registreer: registreer, rpc: rpc, upload: upload, fout: fout, terugPad: terugPad,
    uitloggen: function () { return sb.auth.signOut(); } };

  // ── Pagina /account ──
  function pagina() {
    var acc = document.getElementById('acc');
    if (!acc) return;
    var $ = function (id) { return document.getElementById(id); };
    function melding(tekst, soort) { var m = $('acc-melding'); m.textContent = tekst || ''; m.className = 'ygf-melding' + (soort ? ' ygf-melding--' + soort : ''); m.hidden = !tekst; }
    function toon(staat) { ['acc-laden', 'acc-uit', 'acc-in'].forEach(function (id) { $(id).hidden = id !== 'acc-' + staat; }); }
    function tab(welke) {
      ['login', 'nieuw'].forEach(function (w) {
        $('tab-' + w).setAttribute('aria-selected', String(w === welke));
        $('form-' + w).hidden = w !== welke;
      });
      melding('');
    }
    function klaar() {
      var t = terugPad();
      if (t) { location.href = t; return; }
      gebruiker().then(ingelogd);
    }
    function ingelogd(u) {
      if (!u) { toon('uit'); return; }
      toon('in');
      var naam = (u.user_metadata && u.user_metadata.display_name) || u.email;
      $('acc-naam').textContent = naam;
      $('acc-mail').textContent = u.email;
      plekken();
      speldje();
      opPad(u);
      mijnVerkopen(u);
      markten();
      claimVoorbereiden(naam === u.email ? '' : naam);
    }
    // ── Mijn YardiGo: wat er loopt, met directe links naar waar je het regelt ──
    // Alles komt uit wat er al is: je route uit site/route.js, de rest uit dezelfde
    // tabellen en functies als de app. Lukt iets niet, dan blijft de gewone knop staan.
    function regel(ul, titel, sub, acties, stand) {
      var li = el('li'), tekst = el('span');
      tekst.appendChild(el('strong', null, titel));
      if (sub) tekst.appendChild(el('small', null, sub));
      li.appendChild(tekst);
      if (stand) li.appendChild(el('span', 'acc-stand acc-stand--' + stand[1], stand[0]));
      if (acties.length) {
        var rij = el('span', 'acc-lijst__acties');
        acties.forEach(function (a) { var l = el('a', 'ygf-link', a[0]); l.href = a[1]; l.setAttribute('aria-label', a[0] + ': ' + titel); rij.appendChild(l); });
        li.appendChild(rij);
      }
      ul.appendChild(li); ul.hidden = false;
    }
    function nuTeDoen(titel, sub, actie) { regel($('acc-nu-lijst'), titel, sub, [actie]); $('acc-nu').hidden = false; }
    function vandaag() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }); }

    function opPad(u) {
      var lees = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
      var alle = lees('yg-routes-2') || [], id = lees('yg-route-actief');
      var r = alle.filter(function (x) { return x.id === id; })[0] || alle[0], n = r && r.stops ? r.stops.length : 0;
      if (n) $('acc-route').textContent = (r.naam || 'Je route') + ': ' + n + (n === 1 ? ' stop' : ' stops') + (r.datum ? ', ' + datum(r.datum) : '') + (alle.length > 1 ? '. Je hebt ' + alle.length + ' routes.' : '.');
      // Bewaard (ster) en "Ik ga erheen" uit de app, alleen wat nog komt.
      Promise.all(['favorites', 'listing_interests'].map(function (tabel) {
        return sb.from(tabel).select('listing_id').eq('user_id', u.id).limit(200).then(function (x) { return x.error ? [] : x.data || []; });
      })).then(function (x) {
        var ids = {}, gaat = {};
        x[0].concat(x[1]).forEach(function (f) { ids[f.listing_id] = true; });
        x[1].forEach(function (f) { gaat[f.listing_id] = true; });
        if (!Object.keys(ids).length || !window.YGKaart) return;
        return YGKaart.laad().then(function (l) {
          l.filter(function (v) { return ids[v.id] && v.tot >= vandaag(); }).sort(function (a, b) { return a.van < b.van ? -1 : 1; }).slice(0, 5).forEach(function (v) {
            regel($('acc-bewaard'), v.titel, datum(v.van) + ' · ' + v.plaats, [['Bekijk', '/v/' + v.id]], gaat[v.id] ? ['Ik ga', 'ok'] : null);
          });
        });
      }).catch(function () {});
    }

    function mijnVerkopen(u) {
      // Rommelroutes eerst: hun adressen horen niet ook nog los in de lijst.
      var routes = rpc('mijn_rommelroutes').catch(function () { return []; });
      var eigen = sb.from('listings').select('id, title, city, date_start, date_end, status, neighborhood_group_id').eq('user_id', u.id).order('date_start').limit(200)
        .then(function (r) { if (r.error) throw r.error; return r.data || []; });
      var cijfers = rpc('mijn_listing_stats').catch(function () { return []; });
      routes.then(function (rij) {
        (rij || []).filter(function (r) { return !r.voorbij; }).concat((rij || []).filter(function (r) { return r.voorbij; }).slice(0, 1)).forEach(function (r) {
          var beheer = '/app?route=' + encodeURIComponent(r.groep_id);
          regel($('acc-rr'), r.titel, datum(r.datum) + (r.voorbij ? ' · geweest' : ''), [[r.voorbij ? 'Nieuwe editie maken' : 'Deelnemers en plattegrond', beheer]], !r.voorbij && r.nieuw ? [r.nieuw + ' nieuw', 'wacht'] : null);
          $('acc-rr-leeg').hidden = true;
          if (!r.voorbij && r.nieuw) nuTeDoen(r.nieuw + (r.nieuw === 1 ? ' nieuwe aanmelding' : ' nieuwe aanmeldingen'), r.titel, ['Bekijk en keur goed', beheer]);
          else if (!r.voorbij && r.datum === vandaag()) nuTeDoen('Je rommelroute is vandaag', 'Zet adressen op open of gesloten.', ['Openen', beheer]);
        });
      });
      Promise.all([eigen, cijfers]).then(function (x) {
        var tel = {}; (x[1] || []).forEach(function (c) { tel[c.listing_id] = c; });
        var nu = vandaag(), komt = x[0].filter(function (l) { return !l.neighborhood_group_id && (l.date_end || l.date_start) >= nu; });
        komt.slice(0, 5).forEach(function (l) {
          var c = tel[l.id], sub = datum(l.date_start) + ' · ' + l.city + (l.status === 'cancelled' ? ' · gaat niet door' : '') + (c ? ' · ' + (c.weergaven || 0) + ' keer bekeken, ' + (c.ik_ga || 0) + ' gaan' : '');
          regel($('acc-verkopen'), l.title, sub, [['Aanpassen', '/app?v=' + l.id], ['Bekijk', '/v/' + l.id]]);
          if (l.date_start <= nu && l.status === 'active') nuTeDoen('Je verkoop is vandaag', l.title + ': laat weten of je open bent of bijna leeg.', ['Status zetten', '/app?tab=mijn']);
        });
        if (komt.length) $('acc-verkoop-leeg').hidden = true;
        if (x[0].length) $('acc-alles-app').hidden = false;
      }).catch(function () { $('acc-alles-app').hidden = false; });
    }

    // Icoontje voor bezoekers (site/speldje.js).
    function speldje() {
      if (!window.YGSpeldje) return;
      rpc('mijn_speldje').then(function (nu) {
        $('acc-speldnu').innerHTML = YGSpeldje.svg(nu);
        YGSpeldje.kiezer($('acc-speldkeuze'), 'b', nu, function (n) {
          return rpc('speldje_zet', { p_soort: 'bezoeker', p_speldje: n }).then(function () { $('acc-speldnu').innerHTML = YGSpeldje.svg(n); });
        });
      }).catch(function () { $('acc-speld').hidden = true; });
    }
    // Vindplekken die je ingelogd aanmeldde (/aanmelden), met de stand van de controle.
    function plekken() {
      var SOORT = { markt: 'Weekmarkt', winkel: 'Van de boer', automaat: 'Automaat', minibieb: 'Minibieb', weggeefkast: 'Weggeefkast', kringloop: 'Kringloop of tweedehands' };
      var STAND = { controleren: ['Wordt nagekeken', 'wacht'], actief: ['Op de kaart', 'ok'], afgewezen: ['Niet geplaatst', 'nee'], verborgen: ['Niet geplaatst', 'nee'] };
      rpc('mijn_plek_meldingen').then(function (rijen) {
        if (!rijen || !rijen.length) return;
        var ul = $('acc-plekken-lijst'); ul.textContent = '';
        rijen.forEach(function (r) {
          var li = document.createElement('li'), st = STAND[r.status] || [r.status, 'wacht'];
          var naam = document.createElement('strong'); naam.textContent = r.naam || SOORT[r.soort] || r.soort;
          var sub = document.createElement('small'); sub.textContent = (r.naam ? (SOORT[r.soort] || r.soort) + ', ' : '') + r.plaats;
          var lab = document.createElement('span'); lab.className = 'acc-stand acc-stand--' + st[1]; lab.textContent = st[0];
          var tekst = document.createElement('span'); tekst.appendChild(naam); tekst.appendChild(sub);
          li.appendChild(tekst); li.appendChild(lab); ul.appendChild(li);
        });
        $('acc-plekken').hidden = false;
      }).catch(function () {});
    }
    // ── Organisatoren (organisatoren.sql) ──
    var claimId = new URLSearchParams(location.search).get('claim') || '';
    if (!/^[0-9a-f-]{36}$/i.test(claimId)) claimId = '';
    if (claimId) { $('acc-reden').textContent = 'Log in of maak een gratis account om deze markt te beheren. Daarna ga je meteen verder.'; $('acc-reden').hidden = false; }
    function datum(d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'long' }) : ''; }
    function el(tag, cls, tekst) { var e = document.createElement(tag); if (cls) e.className = cls; if (tekst != null) e.textContent = tekst; return e; }
    function claimMelding(t, soort) { var m = $('claim-melding'); m.textContent = t; m.className = 'ygf-melding ygf-melding--' + soort; m.hidden = false; }

    function claimVoorbereiden(naam) {
      if (!claimId) return;
      if (naam) $('claim-naam').value = naam;
      Promise.all([rpc('get_listing_detail', { p_id: claimId }), rpc('markt_organisator_info', { p_listing_id: claimId })]).then(function (r) {
        var l = r[0], info = r[1];
        if (!l || !info) return;
        $('acc-claim-markt').textContent = l.title + ' · ' + datum(l.date_start) + ' · ' + l.city;
        if (info.naam_hint && !$('claim-org').value) $('claim-org').value = info.naam_hint;
        $('acc-claim').hidden = false;
        if (info.mijn) { $('form-claim').hidden = true; claimMelding('Je beheert deze markt al. Je vindt hem hieronder bij Mijn markten.', 'ok'); }
        else if (info.aanvraag) { $('form-claim').hidden = true; claimMelding('Je aanvraag voor deze markt is binnen. We kijken hem zo snel mogelijk na.', 'info'); }
        else if (info.beheerd) { $('form-claim').hidden = true; claimMelding('Deze markt wordt al door iemand anders beheerd. Klopt dat niet? Mail naar info@yardigo.nl.', 'info'); }
        $('acc-claim').scrollIntoView({ block: 'start' });
      }).catch(function () {});
    }
    $('form-claim').addEventListener('submit', function (e) {
      e.preventDefault();
      var naam = $('claim-naam').value.trim(), org = $('claim-org').value.trim();
      if (naam.length < 2 || org.length < 2) { claimMelding('Vul je naam en de naam van de organisatie in.', 'fout'); return; }
      var b = $('claim-knop'); b.disabled = true;
      rpc('markt_claimen', { p_listing_id: claimId, p_naam: naam, p_organisatie: org, p_telefoon: $('claim-tel').value.trim() || null, p_toelichting: $('claim-toel').value.trim() || null })
        .then(function (r) {
          var st = r && r.status;
          if (st === 'aangevraagd') {
            $('form-claim').hidden = true;
            claimMelding('Bedankt! We kijken je aanvraag na, meestal binnen een dag.' + (r.aantal > 1 ? ' Na goedkeuring beheer je ook de andere ' + (r.aantal - 1) + ' markten van deze organisator op YardiGo.' : '') + ' Je ziet de stand hieronder.', 'ok');
            markten();
          } else if (st === 'al_van_jou') claimMelding('Je beheert deze markt al.', 'ok');
          else if (st === 'wacht') claimMelding('Je aanvraag voor deze markt is al binnen.', 'info');
          else claimMelding('Deze markt wordt al door iemand anders beheerd. Klopt dat niet? Mail naar info@yardigo.nl.', 'info');
        }).catch(function (x) { claimMelding(fout(x), 'fout'); }).then(function () { b.disabled = false; });
    });

    var FAC = [['parkeren', 'Parkeren'], ['toilet', 'Toilet'], ['eten', 'Eten en drinken'], ['overdekt', 'Overdekt'], ['pin', 'Pinnen mogelijk'], ['rolstoel', 'Rolstoeltoegankelijk'], ['honden', 'Honden welkom'], ['kinderen', 'Leuk voor kinderen'], ['gratis', 'Gratis entree']];
    var VELDEN = [
      ['naam', 'Naam van de organisatie', 'input', 80],
      ['over', 'Over jullie', 'textarea', 1500, 'Wie zijn jullie, sinds wanneer, wat voor markten organiseren jullie?'],
      ['regio', 'Regio', 'input', 80, 'Bijvoorbeeld Twente of Noord-Brabant'],
      ['openingstijden', 'Gebruikelijke tijden', 'input', 120, 'Bijvoorbeeld 9.00 tot 16.00 uur'],
      ['entree', 'Entree voor bezoekers', 'input', 120, 'Bijvoorbeeld Gratis, of € 2,50, kinderen gratis'],
      ['standplaats', 'Kraam of standplaats huren', 'textarea', 600, 'Prijs per meter, wat er bij zit, hoe je reserveert'],
      ['standplaats_link', 'Link om een kraam te reserveren', 'input', 200, 'https://'],
      ['regels', 'Goed om te weten', 'textarea', 800, 'Bijvoorbeeld: geen nieuwe waren, opbouw vanaf 7.00 uur'],
      ['website', 'Website', 'input', 200, 'https://'],
      ['email', 'E-mailadres voor bezoekers en standhouders', 'input', 120],
      ['telefoon', 'Telefoon voor bezoekers en standhouders', 'input', 30],
      ['facebook', 'Facebookpagina', 'input', 200, 'Naam van je pagina of de link'],
      ['instagram', 'Instagram', 'input', 200, '@jullienaam of de link'],
      ['tiktok', 'TikTok', 'input', 200, '@jullienaam of de link']
    ];
    // Mensen typen "@naam" of "www.site.nl"; daar maken we zelf een nette link van.
    var THUIS = { facebook: 'https://www.facebook.com/', instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/@' };
    function netteLink(soort, w) {
      if (!w || /^https:\/\//i.test(w)) return w;
      if (/^http:\/\//i.test(w)) return w.replace(/^http:/i, 'https:');
      if (THUIS[soort] && /^@?[\w.\-]+$/.test(w) && !/^www\.|\.(com|nl|be|de)$/i.test(w)) return THUIS[soort] + w.replace(/^@/, '');
      return 'https://' + w.replace(/^\/+/, '');
    }
    var LINKS = ['website', 'facebook', 'instagram', 'tiktok', 'standplaats_link'];
    var MAX_FOTOS = 6;
    // Logo, omslagfoto en foto's. Geeft een functie terug die alles opslaat en de adressen teruggeeft.
    function beeldVelden(f, o) {
      var id = 'org-' + o.id, logo = { url: o.logo_url || null }, cover = { url: o.cover_url || null };
      var fotos = (o.fotos || []).map(function (u) { return { url: u }; });
      function kiezer(tekst, naam, meer, doe) {
        var lab = el('label', 'yg-btn yg-btn--outline ygf-klein', tekst), inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*'; inp.className = 'yg-sr'; inp.id = id + '-' + naam; inp.multiple = !!meer;
        inp.addEventListener('change', function () {
          var alle = [].slice.call(inp.files || []); inp.value = '';
          if (alle.length) doe(alle.map(function (x) { return { file: x, voorbeeld: URL.createObjectURL(x) }; }));
        });
        lab.appendChild(inp); return lab;
      }
      function weg(tekst, doe) { var b = el('button', 'ygf-link', tekst); b.type = 'button'; b.addEventListener('click', doe); return b; }
      function vul(vak, x, leeg) {
        vak.textContent = '';
        if (x.url || x.voorbeeld) { var i = document.createElement('img'); i.src = x.voorbeeld || x.url; i.alt = ''; vak.appendChild(i); } else vak.appendChild(el('span', null, leeg));
      }
      function groep(titel, uitleg) { var g = el('div', 'ygf-veld acc-org__beeld'); g.appendChild(el('span', null, titel)); g.appendChild(el('p', 'yg-meta', uitleg)); f.appendChild(g); return g; }

      var g1 = groep('Logo', 'Een vierkant of breed logo past allebei.'), rij = el('div', 'ygf-logo'), lv = el('div', 'ygf-logo__voorbeeld ygf-logo__voorbeeld--org');
      var lw = weg('Weghalen', function () { logo = { url: null }; tekenLogo(); });
      function tekenLogo() { vul(lv, logo, 'Nog geen logo'); lw.hidden = !(logo.url || logo.voorbeeld); }
      rij.appendChild(lv); rij.appendChild(kiezer('Kies een logo', 'logo', false, function (a) { logo = a[0]; tekenLogo(); })); rij.appendChild(lw); g1.appendChild(rij); tekenLogo();

      var g2 = groep('Omslagfoto', 'Een brede foto bovenaan je pagina, bijvoorbeeld een overzicht van je markt.'), cv = el('div', 'ygf-cover'), ck = el('div', 'ygf-cover__knoppen');
      var cw = weg('Weghalen', function () { cover = { url: null }; tekenCover(); });
      function tekenCover() { vul(cv, cover, 'Nog geen omslagfoto'); cw.hidden = !(cover.url || cover.voorbeeld); }
      ck.appendChild(kiezer('Kies een foto', 'cover', false, function (a) { cover = a[0]; tekenCover(); })); ck.appendChild(cw); g2.appendChild(cv); g2.appendChild(ck); tekenCover();

      var g3 = groep("Foto's van je markten", 'Maximaal ' + MAX_FOTOS + ". Gebruik alleen foto's die van jullie zijn, liefst zonder mensen herkenbaar in beeld."), ul = el('ul', 'ygf-fotos');
      var erbij = kiezer("Foto's toevoegen", 'fotos', true, function (a) { fotos = fotos.concat(a).slice(0, MAX_FOTOS); tekenFotos(); });
      function tekenFotos() {
        ul.textContent = '';
        fotos.forEach(function (x, i) {
          var li = el('li'), im = document.createElement('img'), b = el('button', null, '×'); im.src = x.voorbeeld || x.url; im.alt = '';
          b.type = 'button'; b.setAttribute('aria-label', 'Foto ' + (i + 1) + ' weghalen');
          b.addEventListener('click', function () { fotos.splice(i, 1); tekenFotos(); });
          li.appendChild(im); li.appendChild(b); ul.appendChild(li);
        });
        erbij.hidden = fotos.length >= MAX_FOTOS;
      }
      g3.appendChild(ul); g3.appendChild(erbij); tekenFotos();

      // Een nieuw bestand maar één keer uploaden, ook als het opslaan daarna mislukt.
      function klaar(x, max) { return x.file ? upload(x.file, 'organisator', max).then(function (u) { x.url = u; delete x.file; return u; }) : Promise.resolve(x.url || null); }
      return function () {
        return Promise.all([klaar(logo, 600), klaar(cover, 1600), Promise.all(fotos.map(function (x) { return klaar(x, 1200); }))])
          .then(function (r) { return { logo_url: r[0], cover_url: r[1], fotos: r[2] }; });
      };
    }
    function profielForm(o) {
      var d = el('details', 'acc-org__profiel'), sum = el('summary', null, 'Gegevens voor je organisatiepagina aanpassen');
      d.appendChild(sum);
      var f = el('form', 'ygf-card'); f.noValidate = true;
      f.appendChild(el('p', 'yg-meta', 'Dit komt op je openbare pagina. Bezoekers en standhouders zien hier wat ze kunnen verwachten.'));
      var bewaarBeeld = beeldVelden(f, o);
      VELDEN.forEach(function (v) {
        var lab = el('label', 'ygf-veld'); lab.appendChild(el('span', null, v[1]));
        var inp = document.createElement(v[2]); inp.name = v[0]; inp.maxLength = v[3]; inp.value = o[v[0]] || '';
        inp.id = 'org-' + o.id + '-' + v[0];
        if (v[4]) inp.placeholder = v[4];
        if (v[2] === 'textarea') inp.rows = 3;
        lab.appendChild(inp); f.appendChild(lab);
      });
      var fs = el('fieldset', 'ygf-groep'); fs.appendChild(el('legend', null, 'Wat is er meestal?'));
      var raster = el('div', 'acc-org__fac');
      FAC.forEach(function (x) {
        var lab = el('label', 'ygf-vink'), c = document.createElement('input');
        c.type = 'checkbox'; c.value = x[0]; c.checked = (o.faciliteiten || []).indexOf(x[0]) >= 0; c.id = 'org-' + o.id + '-fac-' + x[0];
        lab.appendChild(c); lab.appendChild(el('span', null, x[1])); raster.appendChild(lab);
      });
      fs.appendChild(raster); f.appendChild(fs);
      var knop = el('button', 'yg-btn yg-btn--primary', 'Opslaan'); knop.type = 'submit'; f.appendChild(knop);
      var m = el('p', 'ygf-melding'); m.hidden = true; m.setAttribute('role', 'status'); f.appendChild(m);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var p = {};
        VELDEN.forEach(function (v) {
          var w = f.elements[v[0]].value.trim();
          if (LINKS.indexOf(v[0]) >= 0) f.elements[v[0]].value = w = netteLink(v[0], w);
          p[v[0]] = w;
        });
        p.faciliteiten = [].slice.call(f.querySelectorAll('input[type=checkbox]:checked')).map(function (c) { return c.value; });
        knop.disabled = true;
        m.textContent = 'Bezig met opslaan…'; m.className = 'ygf-melding'; m.hidden = false;
        bewaarBeeld().then(function (b) {
          p.logo_url = b.logo_url; p.cover_url = b.cover_url; p.fotos = b.fotos;
          return rpc('organisator_opslaan', { p_id: o.id, p: p });
        }).then(function () {
          m.textContent = 'Opgeslagen. Je pagina is bijgewerkt.'; m.className = 'ygf-melding ygf-melding--ok'; m.hidden = false;
        }).catch(function (x) { m.textContent = fout(x); m.className = 'ygf-melding ygf-melding--fout'; m.hidden = false; })
          .then(function () { knop.disabled = false; });
      });
      d.appendChild(f);
      return d;
    }
    function marktRij(l) {
      var li = el('li', l.status === 'cancelled' ? 'is-af' : '');
      var tekst = el('span');
      var a = el('a', null, l.titel); a.href = '/v/' + l.id; tekst.appendChild(a);
      tekst.appendChild(el('small', null, datum(l.date_start) + ' · ' + l.plaats + (l.status === 'cancelled' ? ' · gaat niet door' : '')));
      li.appendChild(tekst);
      var cijfers = el('span', 'acc-markt__cijfers');
      [[l.weergaven, 'bekeken'], [l.ik_ga, 'gaan'], [l.favorieten, 'bewaard']].forEach(function (c) {
        var s = el('span'); s.appendChild(el('b', null, String(c[0] || 0))); s.appendChild(document.createTextNode(' ' + c[1])); cijfers.appendChild(s);
      });
      li.appendChild(cijfers);
      var acties = el('span', 'acc-markt__acties');
      var aan = el('a', 'ygf-link', 'Aanpassen'); aan.href = '/app?v=' + l.id; acties.appendChild(aan);
      var st = el('button', 'ygf-link', l.status === 'cancelled' ? 'Gaat toch door' : 'Gaat niet door'); st.type = 'button';
      st.addEventListener('click', function () {
        st.disabled = true;
        rpc('markt_status_zet', { p_listing_id: l.id, p_gaat_door: l.status === 'cancelled' }).then(markten).catch(function (x) { alert(fout(x)); st.disabled = false; });
      });
      acties.appendChild(st);
      li.appendChild(acties);
      return li;
    }
    function markten() {
      rpc('mijn_organisaties').then(function (r) {
        var orgs = (r && r.organisaties) || [], aanv = (r && r.aanvragen) || [];
        var box = $('acc-orgs'); box.textContent = '';
        orgs.forEach(function (o) {
          var art = el('article', 'acc-org');
          var kop = el('div', 'acc-org__kop');
          kop.appendChild(el('h3', null, o.naam));
          var pag = el('a', 'ygf-link', 'Bekijk je pagina'); pag.href = '/organisator/' + encodeURIComponent(o.slug); kop.appendChild(pag);
          art.appendChild(kop);
          art.appendChild(el('p', 'yg-meta', o.markten.length + (o.markten.length === 1 ? ' komende markt' : ' komende markten') + (o.geweest ? ', ' + o.geweest + ' geweest' : '')));
          var ul = el('ul', 'acc-markt__lijst');
          o.markten.forEach(function (l) { ul.appendChild(marktRij(l)); });
          art.appendChild(ul);
          art.appendChild(profielForm(o));
          if (window.YGSpeldje) {
            var sd = el('details', 'acc-org__profiel'), sk = el('div', 'ygf-card'), kies = el('div');
            sd.appendChild(el('summary', null, 'Icoontje bij je logo kiezen'));
            sk.appendChild(el('p', 'yg-meta', 'Dit staat klein rechtsonder bij je logo op je openbare pagina.'));
            sk.appendChild(kies); sd.appendChild(sk); art.appendChild(sd);
            YGSpeldje.kiezer(kies, 'o', o.speldje, function (n) { return rpc('speldje_zet', { p_soort: 'organisator', p_id: o.id, p_speldje: n }); });
          }
          box.appendChild(art);
        });
        var ab = $('acc-aanvragen'); ab.textContent = '';
        if (aanv.length) {
          ab.appendChild(el('h3', 'acc-org__sub', 'Aanvragen'));
          var ul = el('ul', 'acc-plekken__lijst');
          var ST = { pending: ['Wordt nagekeken', 'wacht'], rejected: ['Niet goedgekeurd', 'nee'], withdrawn: ['Ingetrokken', 'nee'] };
          aanv.forEach(function (c) {
            var li = el('li'), t = el('span'), st = ST[c.status] || [c.status, 'wacht'];
            t.appendChild(el('strong', null, c.titel)); t.appendChild(el('small', null, datum(c.date_start) + ' · ' + c.plaats + (c.reden && c.status !== 'pending' ? ' · ' + c.reden : '')));
            li.appendChild(t); li.appendChild(el('span', 'acc-stand acc-stand--' + st[1], st[0])); ul.appendChild(li);
          });
          ab.appendChild(ul);
        }
        $('markten').hidden = !orgs.length && !aanv.length;
        if (orgs.length && location.hash === '#markten') $('markten').scrollIntoView({ block: 'start' });
      }).catch(function () {});
    }

    $('tab-login').addEventListener('click', function () { tab('login'); });
    $('tab-nieuw').addEventListener('click', function () { tab('nieuw'); });
    if (new URLSearchParams(location.search).get('nieuw') === '1') tab('nieuw');
    // Van de routeplanner (vierde stop): zeg waarom, en dat de route blijft staan.
    if (new URLSearchParams(location.search).get('waarom') === 'route') {
      var wacht = null; try { wacht = JSON.parse(localStorage.getItem('yg-route-wacht')); } catch (e) { /* geen opslag */ }
      $('acc-reden').textContent = (wacht && wacht.stop && wacht.stop.titel ? 'Na het inloggen zetten we "' + wacht.stop.titel + '" in je route.' : 'Na het inloggen kun je meer dan 3 stops kiezen.') + ' Je stops blijven bewaard. ';
      var nee = document.createElement('a'); nee.href = '/route'; nee.textContent = 'Terug zonder inloggen';
      $('acc-reden').appendChild(nee); $('acc-reden').hidden = false;
    }
    if (terugPad() === '/mijn-kraam' || /^\/mijn-kraam\?/.test(terugPad())) $('acc-reden').hidden = false;

    $('form-login').addEventListener('submit', function (e) {
      e.preventDefault();
      var b = $('login-knop'); b.disabled = true; melding('');
      login($('login-mail').value.trim(), $('login-pass').value).then(klaar).catch(function (x) { melding(fout(x), 'fout'); }).then(function () { b.disabled = false; });
    });
    $('form-nieuw').addEventListener('submit', function (e) {
      e.preventDefault();
      var naam = $('nieuw-naam').value.trim(), mail = $('nieuw-mail').value.trim(), pass = $('nieuw-pass').value;
      if (naam.length < 2) { melding('Vul je naam in.', 'fout'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { melding('Vul een geldig e-mailadres in.', 'fout'); return; }
      if (pass.length < 6) { melding('Kies een wachtwoord van minstens 6 tekens.', 'fout'); return; }
      if (!$('nieuw-akkoord').checked) { melding('Ga akkoord met de voorwaarden en de privacyverklaring.', 'fout'); return; }
      var b = $('nieuw-knop'); b.disabled = true; melding('');
      registreer(naam, mail, pass).then(function (r) {
        if (r.sessie) klaar();
        else { melding('Bijna klaar: klik op de link in de mail die we je stuurden en log daarna hier in.', 'ok'); tab('login'); }
      }).catch(function (x) { melding(fout(x), 'fout'); }).then(function () { b.disabled = false; });
    });
    $('vergeten').addEventListener('click', function () {
      var mail = $('login-mail').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { melding('Vul eerst je e-mailadres in.', 'fout'); return; }
      sb.auth.resetPasswordForEmail(mail, { redirectTo: location.origin + '/app' }).then(function (r) {
        melding(r.error ? fout(r.error) : 'Als er een account is met dit adres, krijg je een mail om een nieuw wachtwoord te kiezen.', r.error ? 'fout' : 'ok');
      });
    });
    $('uitloggen').addEventListener('click', function () { sb.auth.signOut().then(function () { location.href = '/'; }); });
    // Al ingelogd en van de routeplanner gekomen: meteen terug naar de route.
    gebruiker().then(function (u) { if (u && /waarom=route/.test(location.search) && terugPad()) { location.replace(terugPad()); return; } ingelogd(u); }).catch(function () { toon('uit'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pagina); else pagina();
})();
