// /mijn-kraam: standhouders maken hier hun profiel en melden zich op markten
// ("ik sta hier"). Database: standhouders.sql. Christian keurt een nieuw
// profiel eenmalig goed in Telegram; daarna zijn de meldingen direct zichtbaar.
// Vereist: site.js, kaart.js (markten zoeken), supabase-js en account.js.
(function () {
  'use strict';
  var A, K, mijn = null, markten = null;
  var nieuweLogo = null, fotos = [];          // fotos: [{url} of {file, voorbeeld}]
  var nieuweCover = null, coverUrl = null;   // omslagfoto: nieuw bestand of de bewaarde url
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var vandaag = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  var gevraagdeMarkt = /^[0-9a-f-]{36}$/i.test(new URLSearchParams(location.search).get('markt') || '') ? new URLSearchParams(location.search).get('markt') : null;

  function melding(tekst, soort, waar) {
    var m = $(waar || 'k-melding');
    m.textContent = tekst || ''; m.className = 'ygf-melding' + (soort ? ' ygf-melding--' + soort : ''); m.hidden = !tekst;
    if (tekst && soort === 'fout') m.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function dbFout(e) {
    var m = (e && e.message) || '';
    var vertaald = { 'logo ontbreekt': 'Voeg een logo of foto van je kraam toe.', 'ongeldige soort': 'Kies één of twee soorten.', 'toestemming ontbreekt': 'Zet het vinkje voor het openbare profiel aan.',
      'ongeldige link': 'Een van je links klopt niet. Begin met https://', 'deze markt is niet (meer) open': 'Deze markt is voorbij of staat niet meer op YardiGo.' };
    return vertaald[m] || (m ? m.charAt(0).toUpperCase() + m.slice(1) + '.' : 'Er ging iets mis. Probeer het opnieuw.');
  }
  function datumTekst(van, tot) {
    if (!van) return '';
    return van === tot || !tot ? K.dagLang(van) : K.dagLang(van) + ' t/m ' + K.dagLang(tot);
  }
  function dagenTussen(van, tot) {
    var uit = [];
    for (var d = van; d <= (tot || van) && uit.length < 14; d = K.plus(d, 1)) uit.push(d);
    return uit;
  }

  // ── Laden en tonen ──
  function laad() {
    return A.rpc('mijn_standhouder').then(function (x) { mijn = x; toon(); });
  }
  function toon() {
    $('k-laden').hidden = true;
    $('k-intro').hidden = !!mijn;
    $('k-markten').hidden = !mijn;
    var st = $('k-status');
    st.hidden = !mijn;
    if (mijn) {
      var tekst = {
        wacht: ['info', 'Je kraam is aangemeld. We kijken hem zo snel mogelijk na, meestal binnen een dag. Je kunt alvast markten toevoegen; die worden zichtbaar zodra je kraam is goedgekeurd.'],
        actief: ['ok', 'Je kraam staat live op YardiGo.'],
        geweigerd: ['fout', (mijn.weiger_reden || 'Je kraam is nog niet goedgekeurd.') + ' Pas je profiel hieronder aan en sla opnieuw op.'],
        geblokkeerd: ['fout', 'Je kraam is van YardiGo gehaald. Denk je dat dit niet klopt? Mail naar info@yardigo.nl.']
      }[mijn.status];
      st.className = 'ygf-melding ygf-melding--' + tekst[0];
      st.innerHTML = esc(tekst[1]) + (mijn.status === 'actief' ? ' <a href="/standhouder/' + encodeURIComponent(mijn.slug) + '">Bekijk je pagina</a>' : '');
    }
    // Profielformulier: nieuw = open, bestaand = ingeklapt.
    $('k-form-wrap').open = !mijn || mijn.status === 'geweigerd';
    $('k-form-kop').textContent = mijn ? 'Je kraam bewerken' : 'Je kraam aanmelden';
    $('k-opslaan').textContent = mijn ? 'Wijzigingen opslaan' : 'Kraam aanmelden';
    if (mijn) vulForm(mijn);
    if (mijn && mijn.status === 'geblokkeerd') { $('k-markten').hidden = true; $('k-form-wrap').hidden = true; }
    toonMarkten();
  }

  function toonMarkten() {
    if (!mijn) return;
    var lijst = mijn.markten || [];
    var komend = lijst.filter(function (m) { return (m.date_end || m.date_start) >= vandaag; });
    var geweest = lijst.length - komend.length;
    $('k-lijst').innerHTML = komend.length ? komend.map(function (m) {
      var weg = m.status === 'verwijderd', dicht = m.listing_status !== 'active';
      var dagen = m.dagen && m.dagen.length ? ' · ' + m.dagen.map(K.dagLang).join(', ') : '';
      return '<li class="ygf-markt' + (weg || dicht ? ' is-uit' : '') + '"><div><a href="/v/' + esc(m.listing_id) + '"><strong>' + esc(m.titel) + '</strong></a>' +
        '<span class="yg-meta">' + esc(m.plaats) + ' · ' + esc(datumTekst(m.date_start, m.date_end)) + esc(dagen) + '</span>' +
        (weg ? '<span class="ygf-label ygf-label--fout">Van deze markt gehaald</span>' : dicht ? '<span class="ygf-label ygf-label--fout">Deze markt gaat niet door</span>' : '') +
        '</div>' + (weg ? '' : '<button type="button" class="ygf-link" data-af="' + esc(m.listing_id) + '">Afmelden</button>') + '</li>';
    }).join('') : '<li class="yg-meta">Je staat nog op geen enkele markt. Zoek hieronder een markt waar je staat.</li>';
    $('k-geweest').textContent = geweest ? 'Je stond al op ' + geweest + (geweest === 1 ? ' markt' : ' markten') + ' die voorbij ' + (geweest === 1 ? 'is' : 'zijn') + '.' : '';
    $('k-lijst').querySelectorAll('[data-af]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.disabled = true;
        A.rpc('standhouder_trek_in', { p_listing_id: b.getAttribute('data-af') }).then(laad).then(function () { melding('Je bent afgemeld voor die markt.', 'ok', 'k-zoek-melding'); })
          .catch(function (e) { b.disabled = false; melding(dbFout(e), 'fout', 'k-zoek-melding'); });
      });
    });
    zoek();
  }

  // ── Markt zoeken en toevoegen ──
  function zoek() {
    if (!markten) { $('k-resultaten').innerHTML = '<li class="yg-meta">Markten laden…</li>'; return; }
    var q = $('k-zoek').value.trim().toLowerCase();
    var al = {};
    (mijn.markten || []).forEach(function (m) { if (m.status === 'gemeld' || m.status === 'verwijderd') al[m.listing_id] = true; });
    var woorden = q.split(/\s+/).filter(Boolean);
    var lijst = markten.filter(function (v) {
      if (al[v.id] || v.soort === 'oprit' || v.tot < vandaag) return false;
      var hooi = (v.titel + ' ' + v.plaats).toLowerCase();
      return woorden.every(function (w) { return hooi.indexOf(w) > -1; });
    });
    if (gevraagdeMarkt) lijst.sort(function (a, b) { return (b.id === gevraagdeMarkt) - (a.id === gevraagdeMarkt) || (a.van < b.van ? -1 : 1); });
    else lijst.sort(function (a, b) { return a.van < b.van ? -1 : a.van > b.van ? 1 : 0; });
    if (!woorden.length && !gevraagdeMarkt) { $('k-resultaten').innerHTML = '<li class="yg-meta">Typ de naam van de markt of de plaats.</li>'; return; }
    if (!woorden.length) lijst = lijst.filter(function (v) { return v.id === gevraagdeMarkt; });
    $('k-resultaten').innerHTML = lijst.slice(0, 15).map(function (v) {
      var meer = v.van !== v.tot;
      return '<li class="ygf-markt" data-id="' + esc(v.id) + '"><div><strong>' + esc(v.titel) + '</strong><span class="yg-meta">' + esc(v.plaats) + ' · ' + esc(datumTekst(v.van, v.tot)) + '</span>' +
        (meer ? '<fieldset class="ygf-dagen"><legend>Op welke dagen sta je er?</legend>' + dagenTussen(v.van, v.tot).map(function (d) {
          return '<label class="ygf-chip"><input type="checkbox" value="' + d + '" checked><span>' + esc(K.dagLang(d)) + '</span></label>';
        }).join('') + '</fieldset>' : '') +
        '</div><button type="button" class="yg-btn yg-btn--primary ygf-klein" data-meld="' + esc(v.id) + '">Ik sta hier</button></li>';
    }).join('') || '<li class="yg-meta">Geen markt gevonden. Staat jouw markt nog niet op YardiGo? <a href="/aanmelden">Meld hem aan</a>.</li>';
    $('k-resultaten').querySelectorAll('[data-meld]').forEach(function (b) {
      b.addEventListener('click', function () {
        var li = b.closest('li'), vinkjes = li.querySelectorAll('.ygf-dagen input');
        var dagen = null;
        if (vinkjes.length) {
          dagen = Array.prototype.filter.call(vinkjes, function (x) { return x.checked; }).map(function (x) { return x.value; });
          if (!dagen.length) { melding('Kies minstens één dag.', 'fout', 'k-zoek-melding'); return; }
          if (dagen.length === vinkjes.length) dagen = null;
        }
        b.disabled = true;
        A.rpc('standhouder_meld', { p_listing_id: b.getAttribute('data-meld'), p_dagen: dagen }).then(function (r) {
          if (r === 'verwijderd') { melding('Je kunt je niet opnieuw voor deze markt melden.', 'fout', 'k-zoek-melding'); b.disabled = false; return; }
          gevraagdeMarkt = null;
          melding(mijn.status === 'actief' ? 'Gelukt: je staat nu op de pagina van deze markt.' : 'Gelukt. Je verschijnt op de markt zodra je kraam is goedgekeurd.', 'ok', 'k-zoek-melding');
          return laad();
        }).catch(function (e) { b.disabled = false; melding(dbFout(e), 'fout', 'k-zoek-melding'); });
      });
    });
  }

  // ── Profielformulier ──
  function vinkjes(naam) { return Array.prototype.map.call(document.querySelectorAll('input[name="' + naam + '"]:checked'), function (x) { return x.value; }); }
  function zetVinkjes(naam, waarden) { document.querySelectorAll('input[name="' + naam + '"]').forEach(function (x) { x.checked = (waarden || []).indexOf(x.value) > -1; }); }
  function vulForm(s) {
    $('f-naam').value = s.naam || '';
    $('f-omschrijving').value = s.omschrijving || '';
    $('f-plaats').value = s.plaats || '';
    $('f-website').value = s.website || '';
    $('f-instagram').value = s.instagram || '';
    $('f-facebook').value = s.facebook || '';
    $('f-tiktok').value = s.tiktok || '';
    $('f-email').value = s.publiek_email || '';
    $('f-telefoon').value = s.publiek_telefoon || '';
    $('f-kvk').value = s.kvk || '';
    $('f-toestemming').checked = true;
    zetVinkjes('soort', s.soorten); zetVinkjes('kenmerk', s.kenmerken); zetVinkjes('betalen', s.betalen); zetVinkjes('provincie', s.provincies);
    nieuweLogo = null; toonLogo(s.logo_url);
    nieuweCover = null; coverUrl = s.cover_url || null; toonCover(coverUrl);
    fotos = (s.fotos || []).map(function (u) { return { url: u }; }); toonFotos();
    teller();
  }
  function toonLogo(src) {
    $('f-logo-voorbeeld').innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '<span>Nog geen logo</span>';
    $('f-logo-voorbeeld').setAttribute('data-heeft', src ? '1' : '');
  }
  function toonCover(src) {
    $('f-cover-voorbeeld').innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '<span>Nog geen omslagfoto</span>';
    $('f-cover-weg').hidden = !src;
  }
  function toonFotos() {
    $('f-fotos-lijst').innerHTML = fotos.map(function (f, i) {
      return '<li><img src="' + esc(f.url || f.voorbeeld) + '" alt=""><button type="button" data-weg="' + i + '" aria-label="Foto weghalen">×</button></li>';
    }).join('');
    $('f-fotos-lijst').querySelectorAll('[data-weg]').forEach(function (b) {
      b.addEventListener('click', function () { fotos.splice(+b.getAttribute('data-weg'), 1); toonFotos(); });
    });
    $('f-fotos-knop').hidden = fotos.length >= 6;
  }
  function teller() { $('f-teller').textContent = $('f-omschrijving').value.length + '/160'; }
  // Instagram/TikTok: een @naam mag ook.
  function socialLink(waarde, basis) {
    var w = waarde.trim();
    if (!w) return '';
    if (/^https?:\/\//i.test(w)) return w;
    if (/^(www\.)?[a-z0-9-]+\.[a-z]{2,}/i.test(w)) return 'https://' + w;
    return basis + w.replace(/^@/, '');
  }

  function opslaan(e) {
    e.preventDefault();
    melding('');
    var soorten = vinkjes('soort');
    if ($('f-naam').value.trim().length < 2) return melding('Vul de naam van je kraam in.', 'fout');
    if (!soorten.length || soorten.length > 2) return melding('Kies één of twee soorten.', 'fout');
    if ($('f-omschrijving').value.trim().length < 10) return melding('Schrijf in een zin wat je verkoopt (minstens 10 tekens).', 'fout');
    if (!nieuweLogo && !$('f-logo-voorbeeld').getAttribute('data-heeft')) return melding('Voeg een logo of foto van je kraam toe.', 'fout');
    if ($('f-plaats').value.trim().length < 2) return melding('Vul je plaats in.', 'fout');
    if ($('f-kvk').value.trim() && !/^[0-9]{8}$/.test($('f-kvk').value.trim())) return melding('Een KvK-nummer heeft 8 cijfers.', 'fout');
    if (!$('f-toestemming').checked) return melding('Zet het vinkje voor het openbare profiel aan.', 'fout');
    var knop = $('k-opslaan'); knop.disabled = true; knop.setAttribute('aria-busy', 'true');
    var logoKlaar = nieuweLogo ? A.upload(nieuweLogo) : Promise.resolve(mijn && mijn.logo_url);
    var coverKlaar = nieuweCover ? A.upload(nieuweCover, 'standhouder', 1600) : Promise.resolve(coverUrl);
    var fotosKlaar = Promise.all(fotos.map(function (f) { return f.url ? f.url : A.upload(f.file); }));
    Promise.all([logoKlaar, fotosKlaar, coverKlaar]).then(function (r) {
      return A.rpc('standhouder_opslaan', { p: {
        naam: $('f-naam').value.trim(), soorten: soorten, omschrijving: $('f-omschrijving').value.trim(), logo_url: r[0], fotos: r[1], cover_url: r[2] || null,
        kenmerken: vinkjes('kenmerk'), betalen: vinkjes('betalen'), plaats: $('f-plaats').value.trim(), provincies: vinkjes('provincie'),
        website: socialLink($('f-website').value, 'https://'), instagram: socialLink($('f-instagram').value, 'https://www.instagram.com/'),
        facebook: socialLink($('f-facebook').value, 'https://www.facebook.com/'), tiktok: socialLink($('f-tiktok').value, 'https://www.tiktok.com/@'),
        publiek_email: $('f-email').value.trim(), publiek_telefoon: $('f-telefoon').value.trim(), kvk: $('f-kvk').value.trim(), toestemming: true
      } });
    }).then(function (r) {
      var was = mijn && mijn.status;
      return laad().then(function () {
        if (was && was !== 'geweigerd') melding('Opgeslagen.', 'ok');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }).catch(function (e) { melding(dbFout(e), 'fout'); })
      .then(function () { knop.disabled = false; knop.removeAttribute('aria-busy'); });
  }

  function start() {
    A = window.YGAuth; K = window.YGKaart;
    var terug = '/mijn-kraam' + (gevraagdeMarkt ? '?markt=' + gevraagdeMarkt : '');
    $('k-login').href = '/account?terug=' + encodeURIComponent(terug);
    $('k-nieuw').href = '/account?nieuw=1&terug=' + encodeURIComponent(terug);
    $('f-omschrijving').addEventListener('input', teller);
    document.querySelectorAll('input[name="soort"]').forEach(function (x) {
      x.addEventListener('change', function () { if (vinkjes('soort').length > 2) { x.checked = false; melding('Kies maximaal twee soorten.', 'fout'); } });
    });
    $('f-logo').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      nieuweLogo = f; toonLogo(URL.createObjectURL(f));
    });
    $('f-cover').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      nieuweCover = f; toonCover(URL.createObjectURL(f)); this.value = '';
    });
    $('f-cover-weg').addEventListener('click', function () { nieuweCover = null; coverUrl = null; toonCover(null); });
    $('f-fotos').addEventListener('change', function () {
      Array.prototype.slice.call(this.files || [], 0, 6 - fotos.length).forEach(function (f) { fotos.push({ file: f, voorbeeld: URL.createObjectURL(f) }); });
      this.value = ''; toonFotos();
    });
    $('f-fotos-knop').addEventListener('click', function () { $('f-fotos').click(); });
    $('k-form').addEventListener('submit', opslaan);
    $('k-zoek').addEventListener('input', zoek);

    A.gebruiker().then(function (u) {
      if (!u) { $('k-laden').hidden = true; $('k-intro').hidden = false; $('k-uit').hidden = false; $('k-form-wrap').hidden = true; return; }
      $('k-uit').hidden = true;
      K.laad().then(function (l) { markten = l; if (mijn) zoek(); }).catch(function () { markten = []; });
      return laad();
    }).catch(function (e) { $('k-laden').textContent = dbFout(e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
