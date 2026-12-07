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
    $('tab-login').addEventListener('click', function () { tab('login'); });
    $('tab-nieuw').addEventListener('click', function () { tab('nieuw'); });
    if (new URLSearchParams(location.search).get('nieuw') === '1') tab('nieuw');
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
    gebruiker().then(ingelogd).catch(function () { toon('uit'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pagina); else pagina();
})();
