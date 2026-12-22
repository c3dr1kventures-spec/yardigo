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
    toonStijl();
    toonMarkten();
    coach();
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

  // ── Pagina mooi maken (site/kraamstijl.js; database: standhouder_stijl_opslaan) ──
  var stijl = null, stijlFoto = null, stijlKlaar = false;
  function gekozenStijl() { return stijl || S().vanThema('yardigo'); }
  function S() { return window.YGKraamStijl; }
  function keuze(groep, waarde, naam, plaatje, extra) {
    return '<label class="ygk-keuze' + (extra || '') + '"><input type="radio" name="s-' + groep + '" value="' + waarde + '"><span><b' + plaatje + '</b><em>' + esc(naam) + '</em></span></label>';
  }
  // Lange lijst: de eerste n en de gekozen optie tonen, de rest na een tik.
  function inklappen(id, n, tekst) {
    var bak = $(id), knop = document.createElement('button');
    knop.type = 'button'; knop.className = 'ygf-link ygk-meer'; knop.textContent = tekst; knop.setAttribute('aria-expanded', 'false');
    bak.after(knop);
    knop.addEventListener('click', function () { var eerste = bak.querySelector('.ygk-keuze[hidden] input'); bak.setAttribute('data-alles', '1'); knop.remove(); toonKeuzes(bak, n); if (eerste) eerste.focus(); });
    bak.setAttribute('data-n', n);
  }
  function toonKeuzes(bak) {
    var n = +bak.getAttribute('data-n'), alles = bak.hasAttribute('data-alles');
    bak.querySelectorAll('.ygk-keuze').forEach(function (l, i) { l.hidden = !alles && i >= n && !l.querySelector('input').checked && !l.classList.contains('ygk-keuze--foto'); });
  }
  function bouwStijl() {
    if (stijlKlaar) return;
    stijlKlaar = true;
    var X = S(), k = Object.keys;
    // Eerst de stijlen die passen bij wat iemand verkoopt, daarna de rest.
    var past = [];
    (mijn.soorten || []).forEach(function (s) { (X.PAST[s] || []).forEach(function (t) { if (past.indexOf(t) < 0) past.push(t); }); });
    var rest = k(X.THEMAS).filter(function (t) { return past.indexOf(t) < 0; });
    // Zes stijlen om mee te beginnen; wat bij de kraam past staat vooraan.
    $('s-thema').className = 'ygk-keuzes ygk-stijlen';
    $('s-thema').innerHTML = past.concat(rest).map(function (t) { return keuze('thema', t, X.THEMAS[t][0], ' data-t="' + t + '"><i>Aa</i>'); }).join('');
    $('s-kleur').innerHTML = k(X.KLEUREN).map(function (c) { return keuze('kleur', c, X.KLEUREN[c][0], ' data-c="' + c + '">'); }).join('');
    $('s-patroon').innerHTML = k(X.PATRONEN).map(function (p) { return keuze('patroon', p, X.PATRONEN[p], ' data-p="' + p + '">'); }).join('') + keuze('patroon', 'foto', 'Eigen foto', ' id="s-foto-vb">+', ' ygk-keuze--foto');
    $('s-letter').innerHTML = k(X.LETTERS).map(function (l) { return keuze('letter', l, X.LETTERS[l][0], ' data-l="' + l + '">Aa'); }).join('');
    $('s-rand').innerHTML = k(X.RANDEN).map(function (r) { return keuze('rand', r, X.RANDEN[r], ' data-r="' + r + '"><i></i>'); }).join('');
    inklappen('s-thema', 6, 'Alle ' + k(X.THEMAS).length + ' stijlen'); inklappen('s-patroon', 9, 'Meer achtergronden'); inklappen('s-letter', 6, 'Meer letters');
    $('s-volgorde').innerHTML = [['agenda', 'Waar ik sta'], ['fotos', 'Mijn foto\'s']].map(function (v) { return '<label class="ygf-chip"><input type="radio" name="s-volgorde" value="' + v[0] + '"><span>' + esc(v[1]) + '</span></label>'; }).join('');
    // Kleurstalen via het element zelf: geen style-tekst in de html.
    $('s-thema').querySelectorAll('[data-t]').forEach(function (b) {
      var v = X.vanThema(b.getAttribute('data-t')); b.style.background = X.achtergrond(v);
      var i = b.firstChild; i.style.color = X.KLEUREN[v.kleur][v.thema === 'avond' ? 2 : 1]; i.style.fontFamily = X.LETTERS[v.letter][1]; if (v.thema === 'avond') i.style.background = '#243047';
    });
    $('s-kleur').querySelectorAll('[data-c]').forEach(function (b) { b.style.background = X.KLEUREN[b.getAttribute('data-c')][1]; });
    $('s-letter').querySelectorAll('[data-l]').forEach(function (b) { b.style.fontFamily = X.LETTERS[b.getAttribute('data-l')][1]; });
    $('k-stijl').addEventListener('change', function (e) {
      var n = (e.target.name || '').replace('s-', ''), w = e.target.value, g = Object.assign({}, gekozenStijl());
      if (n === 'thema') { var volg = g.volgorde; g = X.vanThema(w); g.volgorde = volg; }
      else if (n === 'patroon' && w === 'foto') {
        if (!g.eigen) { vinkStijl(); $('s-foto').click(); return; }
        g.patroon = 'foto'; g.achtergrond_url = g.eigen;
      }
      else if (n === 'patroon') { g.patroon = w; }
      else if (n) g[n] = w; else return;
      g.eigen = gekozenStijl().eigen; stijl = g;
      tekenStijl();
    });
    function kiesFoto() { $('s-foto').click(); }
    $('s-foto-anders').addEventListener('click', kiesFoto);
    $('s-foto').addEventListener('change', function () {
      var f = this.files && this.files[0]; this.value = ''; if (!f) return;
      stijlFoto = f; var u = URL.createObjectURL(f);
      stijl = Object.assign({}, gekozenStijl(), { patroon: 'foto', achtergrond_url: u, eigen: u }); tekenStijl();
    });
    $('k-stijl').addEventListener('submit', function (e) { e.preventDefault(); bewaarStijl(gekozenStijl()); });
    $('s-gewoon').addEventListener('click', function () { bewaarStijl(null); });
    $('k-mooi').addEventListener('toggle', function () { if (this.open) letters(); });
  }
  // De lettertypes pas ophalen als iemand dit onderdeel opent.
  function letters() { Object.keys(S().LETTERS).forEach(S().letter); }
  var icoonKlaar = false;
  function toonIcoon() {
    $('k-icoon').hidden = !mijn || mijn.status === 'geblokkeerd' || !window.YGSpeldje;
    if ($('k-icoon').hidden || icoonKlaar) return;
    icoonKlaar = true;
    YGSpeldje.kiezer($('k-speldkeuze'), 'k', mijn.speldje, function (n) {
      return A.rpc('speldje_zet', { p_soort: 'kraam', p_speldje: n }).then(function () { mijn.speldje = n || null; if (stijlKlaar) tekenStijl(); });
    });
  }
  function toonStijl() {
    toonIcoon();
    $('k-mooi').hidden = !mijn || mijn.status === 'geblokkeerd';
    if (!mijn || !S()) return;
    bouwStijl();
    stijl = S().geldig(mijn.stijl) ? Object.assign({ eigen: mijn.stijl.achtergrond_url }, mijn.stijl) : null; stijlFoto = null;
    tekenStijl();
  }
  function vinkStijl() {
    var g = gekozenStijl();
    ['thema', 'kleur', 'patroon', 'letter', 'rand', 'volgorde'].forEach(function (n) { document.querySelectorAll('input[name="s-' + n + '"]').forEach(function (x) { x.checked = x.value === (g[n] || 'gewoon'); }); });
    ['s-thema', 's-patroon', 's-letter'].forEach(function (id) { toonKeuzes($(id)); });
    // Achter elke regel staat wat er nu gekozen is.
    ['s-kleur', 's-patroon', 's-letter', 's-rand', 's-volgorde'].forEach(function (id) { var x = $(id).querySelector('input:checked'); $(id + '-nu').textContent = x ? x.parentNode.textContent.replace(/^(Aa|\+)/, '') : ''; });
  }
  function tekenStijl() {
    var g = gekozenStijl(), X = S();
    vinkStijl();
    $('s-patroon').querySelectorAll('[data-p]').forEach(function (b) { b.style.background = X.achtergrond(Object.assign({}, g, { patroon: b.getAttribute('data-p') })); });
    $('s-foto-vb').style.backgroundImage = g.eigen ? 'url("' + g.eigen + '")' : ''; $('s-foto-vb').textContent = g.eigen ? '' : '+';
    $('s-foto-anders').hidden = !g.eigen;
    $('s-gewoon').hidden = !mijn.stijl;
    var vb = $('k-vb'), komend = (mijn.markten || []).filter(function (m) { return m.status === 'gemeld' && m.listing_status === 'active' && (m.date_end || m.date_start) >= vandaag; }).slice(0, 3);
    var agenda = komend.length ? komend : [{ titel: 'Voorbeeld: Rommelmarkt', plaats: 'Jouw plaats', date_start: K.plus(vandaag, 7) }];
    vb.innerHTML = '<div class="yg-shp' + (mijn.cover_url ? ' heeft-cover' : '') + '">' + (mijn.cover_url ? '<div class="yg-shp__cover"><img src="' + esc(mijn.cover_url) + '" alt=""></div>' : '') +
      '<div class="yg-shp__kop"><span class="yg-speld" id="k-vb-speld"><img class="yg-shp__logo" src="' + esc(mijn.logo_url) + '" alt=""></span><div><h1 role="presentation">' + esc(mijn.naam) + '</h1><p class="yg-meta">' + esc(mijn.plaats) + '</p></div></div>' +
      '<p class="yg-shp__lede">' + esc(mijn.omschrijving) + '</p><div class="yg-shp__blokken"><section data-blok="agenda"><h2 role="presentation">Hier sta ik binnenkort</h2><ul class="yg-shp__agenda">' +
      agenda.map(function (m) { return '<li><a><span class="yg-shp__datum">' + esc(K.dagKort(m.date_start)) + '<strong>' + Number(m.date_start.slice(8)) + '</strong></span><span><strong>' + esc(m.titel) + '</strong><br><span class="yg-meta">' + esc(m.plaats) + '</span></span></a></li>'; }).join('') + '</ul></section>' +
      ((mijn.fotos || []).length ? '<section data-blok="fotos"><h2 role="presentation">Aanbod</h2><div class="yg-shp__fotos">' + mijn.fotos.slice(0, 4).map(function (f) { return '<img src="' + esc(f) + '" alt="">'; }).join('') + '</div></section>' : '') + '</div></div>';
    if (window.YGSpeldje) YGSpeldje.zet($('k-vb-speld'), mijn.speldje);
    X.zet(vb, stijl);
    // De bewaarbalk komt pas als er iets veranderd is.
    var oud = mijn.stijl || X.vanThema('yardigo'), anders = !!stijlFoto || ['thema', 'kleur', 'patroon', 'letter', 'rand', 'volgorde'].some(function (n) { return (g[n] || 'gewoon') !== (oud[n] || 'gewoon'); });
    $('s-balk').hidden = !anders; $('s-stand').textContent = anders ? 'Nog niet opgeslagen' : '';
  }
  function bewaarStijl(g) {
    var knop = $('s-opslaan'); knop.disabled = true; knop.setAttribute('aria-busy', 'true'); melding('', '', 's-melding');
    var foto = g && g.patroon === 'foto' ? (stijlFoto ? A.upload(stijlFoto, 'standhouder', 1600) : Promise.resolve(g.achtergrond_url)) : Promise.resolve(null);
    foto.then(function (u) {
      return A.rpc('standhouder_stijl_opslaan', { p: g ? { thema: g.thema, kleur: g.kleur, patroon: g.patroon, letter: g.letter, volgorde: g.volgorde, rand: g.rand || 'gewoon', achtergrond_url: u } : {} });
    }).then(laad).then(function () { melding(g ? 'Opgeslagen. Zo ziet je pagina er nu uit.' : 'Je hebt weer de gewone pagina.', 'ok', 's-melding'); })
      .catch(function (e) { melding(dbFout(e), 'fout', 's-melding'); })
      .then(function () { knop.disabled = false; knop.removeAttribute('aria-busy'); });
  }

  // ── Stap-voor-stap uitleg (zelfde opzet als de routeplanner) ──
  // De stap volgt uit wat er al is; "Verder" onthoudt dat iemand hem overslaat.
  var STAPPEN = [
    ['Maak je kraam aan', ['Vul de naam van je kraam in en tik aan wat je verkoopt.', 'Zet er een profielfoto bij. Een foto van je kraam is genoeg.', 'Tik onderaan op <strong>Kraam aanmelden</strong>. We kijken hem na, meestal binnen een dag.'], 'Ga naar het formulier', 'k-form-wrap'],
    ['Laat zien waar je staat', ['Typ bij <strong>Markt toevoegen</strong> de naam van een markt of plaats.', 'Tik achter de goede markt op <strong>Ik sta hier</strong>.', 'Bezoekers zien je nu op de pagina van die markt en in je eigen agenda.'], 'Zoek een markt', 'k-markten'],
    ['Personaliseer je pagina', ['Kies een stijl die bij je kraam past.', 'In het voorbeeld zie je meteen hoe het wordt. Onder <strong>Zelf aanpassen</strong> verander je de kleur of de achtergrond.', 'Tik op <strong>Opslaan</strong>. Bevalt het niet? Je kunt altijd terug naar de gewone pagina.'], 'Kies een stijl', 'k-mooi'],
    ['Deel je pagina', ['Tik op <strong>Bekijk je pagina</strong> en kijk of alles klopt.', 'Tik op <strong>Deel je pagina</strong> en zet hem op Facebook, Instagram of in WhatsApp.', 'Sta je op een nieuwe markt? Voeg hem hier toe, dan klopt je agenda altijd.'], '', '']
  ];
  var COACH = 'yg-kraam-uitleg';
  function lees() { try { return +localStorage.getItem(COACH) || 0; } catch (e) { return 0; } }
  function schrijf(n) { try { localStorage.setItem(COACH, n); } catch (e) {} }
  function coachStap() {
    var over = lees();
    if (over >= 4) return 0;
    var stap = !mijn || mijn.status === 'geweigerd' ? 1 : !(mijn.markten || []).length ? 2 : !mijn.stijl ? 3 : 4;
    return Math.max(stap, stap === 1 ? 1 : over + 1);
  }
  var kijk = 0, vorige = 0;   // kijk: de stap waar iemand zelf naartoe bladerde
  function coach(focus) {
    var plek = $('k-coach-plek'), n = coachStap();
    if (mijn && mijn.status === 'geblokkeerd') { plek.innerHTML = ''; return; }
    if (!n) {
      plek.innerHTML = '<p class="ygk-hoe"><button type="button" class="ygf-link" id="k-hoe">Hoe werkt het? Bekijk de uitleg opnieuw</button></p>';
      $('k-hoe').addEventListener('click', function () { schrijf(0); vorige = coachStap(); kijk = 1; coach(true); });
      return;
    }
    // Net iets afgerond? Dan springt de uitleg mee naar de volgende stap.
    if (n !== vorige) { vorige = n; kijk = 0; }
    var live = mijn && mijn.status === 'actief', pad = live ? '/standhouder/' + encodeURIComponent(mijn.slug) : '';
    plek.innerHTML = YGStappen.html({
      id: 'k-coach', naam: 'Hoe werkt het?', tel: 'Stap {n} van 4', vorige: 'Vorige', volgende: 'Volgende', klaar: 'Klaar', over: 'Uitleg overslaan',
      stappen: STAPPEN.map(function (s) {
        var doel = s[3] && $(s[3]), kan = doel && !doel.closest('[hidden]'), extra = '';
        if (kan) extra = '<button type="button" class="yg-btn yg-btn--outline ygf-klein" data-k="ga" data-doel="' + s[3] + '">' + s[2] + '</button>';
        else if (s[3]) extra = '<p class="ygf-klein" style="margin:0">Dit kan zodra je kraam is aangemeld.</p>';
        else if (live) extra = '<div class="ygk-knoppen"><a class="yg-btn yg-btn--outline ygf-klein" href="' + pad + '">Bekijk je pagina</a><button type="button" class="yg-btn yg-btn--outline ygf-klein" data-k="deel">Deel je pagina</button></div>';
        else extra = '<p class="ygf-klein" style="margin:0">Je pagina is te zien zodra je kraam is goedgekeurd.</p>';
        return { titel: s[0], regels: s[1], extra: extra };
      })
    });
    YGStappen.start($('k-coach'), kijk || n, function (x) { kijk = x; }, function () { kijk = 0; schrijf(4); coach(); $('k-hoe').focus(); });
    plek.querySelectorAll('[data-k]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-k') === 'deel') { deelPagina(b, location.origin + pad); return; }
        var d = $(b.getAttribute('data-doel')); if ('open' in d) d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    });
    if (focus) $('k-coach').focus();
  }
  function deelPagina(knop, url) {
    if (navigator.share) { navigator.share({ title: mijn.naam, text: 'Hier sta ik binnenkort met ' + mijn.naam, url: url }).catch(function () {}); return; }
    navigator.clipboard.writeText(url).then(function () { knop.textContent = 'Link gekopieerd'; }, function () { knop.textContent = url; });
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
      if (!u) { $('k-laden').hidden = true; $('k-intro').hidden = false; $('k-uit').hidden = false; $('k-mooi').hidden = true; $('k-form-wrap').hidden = true; return; }
      $('k-uit').hidden = true;
      K.laad().then(function (l) { markten = l; if (mijn) zoek(); }).catch(function () { markten = []; });
      return laad();
    }).catch(function (e) { $('k-laden').textContent = dbFout(e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
