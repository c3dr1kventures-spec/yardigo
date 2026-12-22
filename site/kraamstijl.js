// Eigen stijl voor kraampagina's (/standhouder/<slug>) en het voorbeeld in
// /mijn-kraam. Alleen vaste keuzes: de database (standhouder_stijl_opslaan in
// standhouders.sql) kent dezelfde lijsten. Iets toevoegen = op beide plekken.
// Tekstkleuren volgen uit de gekozen kleur en blijven altijd leesbaar.
(function () {
  'use strict';
  // hex = op lichte pagina's, licht = op de donkere avondmarkt.
  var KLEUREN = {
    groen: ['Groen', '#3A6B4A', '#9CCBA8'], rood: ['Rood', '#B4262F', '#F2A3A3'], roze: ['Roze', '#B83275', '#F2A6CB'], oranje: ['Oranje', '#B5531C', '#F5B283'],
    goud: ['Goud', '#866010', '#F4C969'], blauw: ['Blauw', '#2563A6', '#9CC4EE'], paars: ['Paars', '#7A4E8C', '#D3B0E2'], bruin: ['Bruin', '#7A4F24', '#DDB78E'],
    turkoois: ['Turkoois', '#0F6B70', '#8FD6D8'], antraciet: ['Antraciet', '#3A3F44', '#D3D9DF']
  };
  var PATRONEN = { effen: 'Effen', strepen: 'Strepen', stippen: 'Stippen', ruitjes: 'Ruitjes', hout: 'Hout', blaadjes: 'Blaadjes', golven: 'Golven', lampjes: 'Lampjes', sneeuw: 'Sneeuw',
    steken: 'Naald en draad', krullen: 'Krullen', papier: 'Schrijfpapier', platen: 'Platen', blokken: 'Bouwblokken', facet: 'Edelstenen', tegels: 'Tegeltjes', zigzag: 'Zigzag', pootjes: 'Pootjes', bloemen: 'Bloemen', postzegels: 'Postzegels', brei: 'Breiwerk', spetters: 'Verfspetters' };
  var LETTERS = { gewoon: ['Gewoon', '', ''], rond: ['Rond', '"Baloo 2"', 'Baloo+2:wght@700'], sierlijk: ['Sierlijk', '"Playfair Display"', 'Playfair+Display:wght@700'], stoer: ['Stoer', '"Bebas Neue"', 'Bebas+Neue'],
    klassiek: ['Klassiek', '"Abril Fatface"', 'Abril+Fatface'], typemachine: ['Typemachine', '"Special Elite"', 'Special+Elite'], handschrift: ['Handschrift', '"Caveat"', 'Caveat:wght@700'], speels: ['Speels', '"Bubblegum Sans"', 'Bubblegum+Sans'], retro: ['Jaren 70', '"Righteous"', 'Righteous'], krijt: ['Viltstift', '"Permanent Marker"', 'Permanent+Marker'] };
  var RANDEN = { gewoon: 'Rond', recht: 'Recht', gestikt: 'Gestikt', dubbel: 'Dubbele rand', luifel: 'Kraamdakje' };
  var THEMAS = {
    yardigo: ['YardiGo', 'groen', 'effen', 'gewoon'], markt: ['Marktkraam', 'rood', 'strepen', 'stoer'], snoep: ['Snoepwinkel', 'roze', 'stippen', 'rond'], ambacht: ['Hout en ambacht', 'bruin', 'hout', 'sierlijk'],
    tuin: ['Tuin', 'groen', 'blaadjes', 'sierlijk'], retro: ['Retro', 'oranje', 'golven', 'rond'], avond: ['Avondmarkt', 'goud', 'lampjes', 'rond'], kerst: ['Kerst', 'rood', 'sneeuw', 'sierlijk'],
    kleding: ['Kleding', 'paars', 'steken', 'klassiek', 'gestikt'], brocante: ['Brocante', 'goud', 'krullen', 'klassiek', 'dubbel'], boeken: ['Boeken', 'blauw', 'papier', 'typemachine', 'recht'], platen: ['Platen en muziek', 'antraciet', 'platen', 'retro'],
    speelgoed: ['Speelgoed', 'blauw', 'blokken', 'speels'], sieraden: ['Sieraden', 'paars', 'facet', 'sierlijk', 'dubbel'], picknick: ['Eten en drinken', 'rood', 'ruitjes', 'handschrift'], servies: ['Servies', 'blauw', 'tegels', 'klassiek', 'dubbel'],
    foodtruck: ['Foodtruck', 'oranje', 'zigzag', 'krijt', 'luifel'], dieren: ['Dieren', 'bruin', 'pootjes', 'rond'], bloemen: ['Bloemen', 'roze', 'bloemen', 'handschrift'], wol: ['Wol en handwerk', 'turkoois', 'brei', 'handschrift', 'gestikt'],
    verzamel: ['Verzamelaar', 'turkoois', 'postzegels', 'typemachine', 'recht'], atelier: ['Kunst en atelier', 'antraciet', 'spetters', 'krijt']
  };
  // Wat iemand verkoopt (standhouders.soorten) → stijlen die daar goed bij passen.
  var PAST = { snoep: ['snoep', 'picknick', 'markt'], eten: ['picknick', 'foodtruck', 'markt'], foodtruck: ['foodtruck', 'picknick', 'avond'], oliebollen: ['kerst', 'foodtruck', 'markt'], tweedehands: ['brocante', 'retro', 'platen', 'servies', 'verzamel'],
    ambacht: ['ambacht', 'wol', 'sieraden', 'atelier'], planten: ['tuin', 'bloemen'], speelgoed: ['speelgoed', 'snoep'], boeken: ['boeken', 'verzamel', 'platen'], kleding: ['kleding', 'retro', 'wol'], overig: ['markt', 'dieren', 'yardigo'] };
  var FOTO = /^(https:\/\/fwehqudhwzcnkcuypuqw\.supabase\.co\/storage\/v1\/object\/public\/listings\/[0-9a-f-]{36}\/standhouder\/[A-Za-z0-9-]+\.jpg|blob:[^"')\\\s]+)$/;

  function meng(a, b, deel) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(function (s) { var p = (x >> s) & 255, q = (y >> s) & 255; return ('0' + Math.round(p + (q - p) * deel).toString(16)).slice(-2); }).join('');
  }
  function svg(b, h, inhoud) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + b + '" height="' + h + '">' + inhoud + '</svg>') + '")'; }
  function patroon(naam, vlak, lijn) {
    var p = {
      strepen: 'repeating-linear-gradient(90deg,' + lijn + ' 0 28px,' + vlak + ' 28px 56px)',
      stippen: 'radial-gradient(circle at 12px 12px,' + lijn + ' 6px,transparent 6.6px) 0 0/48px 48px,radial-gradient(circle at 36px 36px,' + lijn + ' 6px,transparent 6.6px) 0 0/48px 48px',
      ruitjes: 'linear-gradient(90deg,' + lijn + '88 50%,transparent 50%) 0 0/40px 40px,linear-gradient(' + lijn + '88 50%,transparent 50%) 0 0/40px 40px',
      hout: svg(240, 120, '<g fill="none" stroke="' + lijn + '" stroke-width="2"><path d="M0 1h240M0 41h240M0 81h240" stroke-width="3"/><path d="M70 1v40M180 41v40M40 81v40"/><path d="M90 16q40-9 90 0t60 0M0 27q30 7 60 0M10 58q50-10 100 0t60-2M0 98q20 6 32 0M60 104q60-12 110 0t70-2" opacity=".6"/></g>'),
      blaadjes: svg(96, 96, '<g fill="' + lijn + '"><path d="M20 40q-2-22 18-26 3 21-18 26z"/><path d="M66 84q-20-9-14-28 20 7 14 28z"/><path d="M74 34q14-16 20 2-10 10-20-2z"/></g>'),
      golven: svg(140, 40, '<g fill="none" stroke="' + lijn + '" stroke-width="9"><path d="M-10 12q20-20 35 0t35 0 35 0 35 0"/></g>'),
      lampjes: svg(220, 150, '<path d="M0 20q55 46 110 0t110 0" fill="none" stroke="' + lijn + '" stroke-width="2"/><g fill="#F4C969"><circle cx="28" cy="42" r="6"/><circle cx="60" cy="47" r="6"/><circle cx="92" cy="37" r="6"/><circle cx="138" cy="8" r="5"/><circle cx="190" cy="6" r="5"/></g><g fill="#fff" opacity=".35"><circle cx="40" cy="105" r="1.6"/><circle cx="150" cy="90" r="1.6"/><circle cx="195" cy="128" r="1.4"/><circle cx="96" cy="136" r="1.4"/></g>'),
      sneeuw: svg(120, 120, '<g fill="#fff"><circle cx="18" cy="22" r="5"/><circle cx="74" cy="14" r="3"/><circle cx="102" cy="52" r="5"/><circle cx="44" cy="66" r="3.5"/><circle cx="12" cy="98" r="3"/><circle cx="78" cy="96" r="6"/></g>')
    }[naam];
    var g = '<g fill="none" stroke="' + lijn + '" stroke-width="';
    p = p || {
      steken: svg(150, 110, g + '2.5" stroke-linecap="round"><path d="M-6 28q38-26 78 0t84 0" stroke-dasharray="10 8"/><path d="M96 66l34 26" stroke-width="4"/><path d="M96 66q-26-16-40 4t-34 10" stroke-width="2"/></g><g fill="' + lijn + '"><circle cx="30" cy="70" r="11"/></g><g fill="' + vlak + '"><circle cx="26.500" cy="66.500" r="2"/><circle cx="33.500" cy="66.500" r="2"/><circle cx="26.500" cy="73.500" r="2"/><circle cx="33.500" cy="73.500" r="2"/></g>'),
      krullen: svg(120, 120, g + '3" stroke-linecap="round"><path d="M60 8c-20 18-20 34 0 52 20-18 20-34 0-52zM60 60c-20 18-20 34 0 52 20-18 20-34 0-52z"/><path d="M60 34c-10 4-24 0-26 12s12 12 12 4M60 34c10 4 24 0 26 12s-12 12-12 4M60 86c-10 4-24 0-26 12s12 12 12 4M60 86c10 4 24 0 26 12s-12 12-12 4"/><path d="M0 34c10 4 24 0 26 12M120 34c-10 4-24 0-26 12M0 86c10 4 24 0 26 12M120 86c-10 4-24 0-26 12"/></g>'),
      papier: svg(320, 32, '<path d="M0 31h320" stroke="' + lijn + '" stroke-width="2"/><path d="M40 0v32" stroke="#E9B4B4" stroke-width="2"/>'),
      platen: svg(150, 150, g + '3"><circle cx="40" cy="40" r="34"/><circle cx="40" cy="40" r="26" stroke-width="1.500"/><circle cx="40" cy="40" r="20" stroke-width="1.500"/><circle cx="112" cy="112" r="28"/><circle cx="112" cy="112" r="20" stroke-width="1.500"/></g><g fill="' + lijn + '"><circle cx="40" cy="40" r="11"/><circle cx="112" cy="112" r="9"/></g><g fill="' + vlak + '"><circle cx="40" cy="40" r="2.500"/><circle cx="112" cy="112" r="2.500"/></g>'),
      blokken: svg(96, 96, '<g fill="' + lijn + '"><rect x="2" y="2" width="44" height="44" rx="4"/><rect x="50" y="50" width="44" height="44" rx="4"/></g><g fill="' + vlak + '" opacity=".55"><circle cx="14" cy="14" r="6.500"/><circle cx="34" cy="14" r="6.500"/><circle cx="14" cy="34" r="6.500"/><circle cx="34" cy="34" r="6.500"/><circle cx="62" cy="62" r="6.500"/><circle cx="82" cy="62" r="6.500"/><circle cx="62" cy="82" r="6.500"/><circle cx="82" cy="82" r="6.500"/></g>'),
      facet: svg(120, 100, g + '2.500" stroke-linejoin="round"><path d="M16 22l10-12h24l10 12-22 26zM16 22h44M28 22l10 26 10-26-10-12z"/><path d="M82 72l7-9h18l7 9-16 19zM82 72h32"/></g><path d="M92 18l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM30 70l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="' + lijn + '"/>'),
      tegels: svg(80, 80, g + '2.500"><path d="M0 0h80v80H0z"/><circle cx="40" cy="40" r="15"/><path d="M40 25q9 15 0 30-9-15 0-30zM25 40q15-9 30 0-15 9-30 0z"/><path d="M0 18q18 0 18-18M62 0q0 18 18 18M0 62q18 0 18 18M80 62q-18 0-18 18"/></g>'),
      zigzag: svg(56, 36, g + '8"><path d="M-6 30L14 8l14 18L42 8l20 22" stroke-linejoin="round"/></g>'),
      pootjes: svg(130, 130, '<defs><g id="p"><ellipse cx="0" cy="7" rx="9" ry="8"/><ellipse cx="-11" cy="-4" rx="3.600" ry="5"/><ellipse cx="-4" cy="-10" rx="3.600" ry="5"/><ellipse cx="4" cy="-10" rx="3.600" ry="5"/><ellipse cx="11" cy="-4" rx="3.600" ry="5"/></g></defs><g fill="' + lijn + '"><use href="#p" transform="translate(30 32) rotate(-18)"/><use href="#p" transform="translate(96 62) rotate(16)"/><use href="#p" transform="translate(38 100) rotate(-10)"/></g>'),
      bloemen: svg(130, 130, '<defs><g id="b"><circle cy="-9" r="7"/><circle cx="8.600" cy="-2.800" r="7"/><circle cx="5.300" cy="7.300" r="7"/><circle cx="-5.300" cy="7.300" r="7"/><circle cx="-8.600" cy="-2.800" r="7"/></g></defs><g fill="' + lijn + '"><use href="#b" transform="translate(30 32)"/><use href="#b" transform="translate(94 88) scale(1.200)"/><use href="#b" transform="translate(100 24) scale(.6)"/><use href="#b" transform="translate(28 100) scale(.7)"/></g><g fill="' + vlak + '"><circle cx="30" cy="32" r="5"/><circle cx="94" cy="88" r="6"/><circle cx="100" cy="24" r="3"/><circle cx="28" cy="100" r="3.500"/></g>'),
      postzegels: svg(140, 120, '<g transform="rotate(-6 40 40)"><rect x="12" y="10" width="52" height="60" fill="' + lijn + '" stroke="' + lijn + '" stroke-width="7" stroke-dasharray="4 4"/><rect x="18" y="16" width="40" height="48" fill="' + vlak + '"/><path d="M22 56l12-18 8 11 5-6 8 13z" fill="' + lijn + '"/></g><g fill="none" stroke="' + lijn + '" stroke-width="2.500"><circle cx="104" cy="76" r="22"/><circle cx="104" cy="76" r="15"/><path d="M76 70q8-6 14 0M76 82q8-6 14 0"/></g>'),
      brei: svg(32, 28, g + '7" stroke-linecap="round"><path d="M4 4l10 15M28 4L18 19"/></g>'),
      spetters: svg(170, 150, '<g fill="' + lijn + '"><path d="M42 26c12-8 26 2 24 14s12 14 2 24-20-2-30 4-20-4-16-16 6-18 20-26z"/><circle cx="84" cy="22" r="5"/><circle cx="16" cy="82" r="4"/><circle cx="96" cy="58" r="3"/><path d="M124 92c10-4 18 4 16 12s4 16-8 16-10-6-16-10-2-14 8-18z"/><circle cx="104" cy="126" r="4"/><circle cx="152" cy="84" r="5"/><circle cx="60" cy="118" r="7"/></g>')
    }[naam];
    return p ? p + (/gradient|\)$/.test(p) && naam !== 'strepen' ? ',' : '') + (naam === 'strepen' ? '' : vlak) : vlak;
  }

  // Alles wat uit de database komt eerst langs de lijsten; onbekend = gewone pagina.
  function geldig(s) {
    return !!(s && THEMAS[s.thema] && KLEUREN[s.kleur] && LETTERS[s.letter] && (!s.rand || RANDEN[s.rand]) && (PATRONEN[s.patroon] || (s.patroon === 'foto' && FOTO.test(s.achtergrond_url || ''))));
  }
  function achtergrond(s) {
    var donker = s.thema === 'avond', sterk = s.thema === 'kerst' || s.thema === 'markt', hex = KLEUREN[s.kleur][1];
    if (s.patroon === 'foto') return KLEUREN[s.kleur][1];
    if (donker) return patroon(s.patroon, '#1B2433', s.patroon === 'lampjes' ? '#51607A' : '#27334A');
    if (s.patroon === 'sneeuw') return patroon('sneeuw', sterk ? meng(hex, '#FFFFFF', .12) : meng(hex, '#FFFFFF', .55), '#FFFFFF');
    if (sterk && s.patroon === 'strepen') return patroon('strepen', '#FFFFFF', meng(hex, '#FFFFFF', .25));
    return patroon(s.patroon, meng(hex, '#FFFFFF', .82), meng(hex, '#FFFFFF', .6));
  }
  var geladen = {};
  function letterLaden(naam) {
    var l = LETTERS[naam];
    if (!l || !l[2] || geladen[naam]) return;
    geladen[naam] = true;
    var link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = 'https://fonts.googleapis.com/css2?family=' + l[2] + '&display=swap';
    document.head.appendChild(link);
  }
  // el = de omhullende .yg-kst; daarin staat een .yg-shp.
  function zet(el, s) {
    ['--ks-kleur', '--ks-knop', '--ks-op', '--ks-zacht', '--ks-letter', '--ks-foto'].forEach(function (v) { el.style.removeProperty(v); });
    el.style.background = '';
    if (!geldig(s)) { el.classList.remove('is-stijl', 'is-donker', 'is-foto'); el.removeAttribute('data-letter'); el.removeAttribute('data-eerst'); el.removeAttribute('data-rand'); return; }
    var k = KLEUREN[s.kleur], donker = s.thema === 'avond';
    letterLaden(s.letter);
    el.classList.add('is-stijl'); el.classList.toggle('is-donker', donker);
    el.setAttribute('data-letter', s.letter); el.setAttribute('data-rand', s.rand || 'gewoon'); el.setAttribute('data-eerst', s.volgorde === 'fotos' ? 'fotos' : 'agenda');
    el.style.setProperty('--ks-kleur', donker ? k[2] : k[1]);
    el.style.setProperty('--ks-op', donker ? '#1B2433' : '#FFFFFF');
    el.style.setProperty('--ks-zacht', donker ? '#33415A' : meng(k[1], '#FFFFFF', .88));
    if (LETTERS[s.letter][1]) el.style.setProperty('--ks-letter', LETTERS[s.letter][1]);
    el.classList.toggle('is-foto', s.patroon === 'foto');
    if (s.patroon === 'foto') el.style.setProperty('--ks-foto', 'url("' + s.achtergrond_url + '")');
    el.style.background = achtergrond(s);
  }
  window.YGKraamStijl = { zet: zet, geldig: geldig, achtergrond: achtergrond, letter: letterLaden, KLEUREN: KLEUREN, PATRONEN: PATRONEN, LETTERS: LETTERS, THEMAS: THEMAS, RANDEN: RANDEN, PAST: PAST,
    vanThema: function (t) { var x = THEMAS[t]; return { thema: t, kleur: x[1], patroon: x[2], letter: x[3], volgorde: 'agenda', rand: x[4] || 'gewoon', achtergrond_url: null }; } };
})();
