// Eigen stijl voor kraampagina's (/standhouder/<slug>) en het voorbeeld in
// /mijn-kraam. Alleen vaste keuzes: de database (standhouder_stijl_opslaan in
// standhouders.sql) kent dezelfde lijsten. Iets toevoegen = op beide plekken.
// Tekstkleuren volgen uit de gekozen kleur en blijven altijd leesbaar.
(function () {
  'use strict';
  // hex = op lichte pagina's, licht = op de donkere avondmarkt.
  var KLEUREN = {
    groen: ['Groen', '#3A6B4A', '#9CCBA8'], rood: ['Rood', '#B4262F', '#F2A3A3'], roze: ['Roze', '#B83275', '#F2A6CB'], oranje: ['Oranje', '#B5531C', '#F5B283'],
    goud: ['Goud', '#866010', '#F4C969'], blauw: ['Blauw', '#2563A6', '#9CC4EE'], paars: ['Paars', '#7A4E8C', '#D3B0E2'], bruin: ['Bruin', '#7A4F24', '#DDB78E']
  };
  var PATRONEN = { effen: 'Effen', strepen: 'Strepen', stippen: 'Stippen', ruitjes: 'Ruitjes', hout: 'Hout', blaadjes: 'Blaadjes', golven: 'Golven', lampjes: 'Lampjes', sneeuw: 'Sneeuw' };
  var LETTERS = { gewoon: ['Gewoon', '', ''], rond: ['Rond', '"Baloo 2"', 'Baloo+2:wght@700'], sierlijk: ['Sierlijk', '"Playfair Display"', 'Playfair+Display:wght@700'], stoer: ['Stoer', '"Bebas Neue"', 'Bebas+Neue'] };
  var THEMAS = {
    yardigo: ['YardiGo', 'groen', 'effen', 'gewoon'], markt: ['Marktkraam', 'rood', 'strepen', 'stoer'], snoep: ['Snoepwinkel', 'roze', 'stippen', 'rond'], ambacht: ['Hout en ambacht', 'bruin', 'hout', 'sierlijk'],
    tuin: ['Tuin', 'groen', 'blaadjes', 'sierlijk'], retro: ['Retro', 'oranje', 'golven', 'rond'], avond: ['Avondmarkt', 'goud', 'lampjes', 'rond'], kerst: ['Kerst', 'rood', 'sneeuw', 'sierlijk']
  };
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
    return p ? p + (/gradient|\)$/.test(p) && naam !== 'strepen' ? ',' : '') + (naam === 'strepen' ? '' : vlak) : vlak;
  }

  // Alles wat uit de database komt eerst langs de lijsten; onbekend = gewone pagina.
  function geldig(s) {
    return !!(s && THEMAS[s.thema] && KLEUREN[s.kleur] && LETTERS[s.letter] && (PATRONEN[s.patroon] || (s.patroon === 'foto' && FOTO.test(s.achtergrond_url || ''))));
  }
  function achtergrond(s) {
    var donker = s.thema === 'avond', sterk = s.thema === 'kerst' || s.thema === 'markt', hex = KLEUREN[s.kleur][1];
    if (s.patroon === 'foto') return KLEUREN[s.kleur][1];
    if (donker) return patroon(s.patroon, '#1B2433', s.patroon === 'lampjes' ? '#51607A' : '#27334A');
    if (s.patroon === 'sneeuw') return patroon('sneeuw', sterk ? meng(hex, '#FFFFFF', .12) : meng(hex, '#FFFFFF', .55), '#FFFFFF');
    if (sterk && s.patroon === 'strepen') return patroon('strepen', '#FFFFFF', meng(hex, '#FFFFFF', .25));
    return patroon(s.patroon, meng(hex, '#FFFFFF', .84), meng(hex, '#FFFFFF', .7));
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
    if (!geldig(s)) { el.classList.remove('is-stijl', 'is-donker', 'is-foto'); el.removeAttribute('data-letter'); el.removeAttribute('data-eerst'); return; }
    var k = KLEUREN[s.kleur], donker = s.thema === 'avond';
    letterLaden(s.letter);
    el.classList.add('is-stijl'); el.classList.toggle('is-donker', donker);
    el.setAttribute('data-letter', s.letter); el.setAttribute('data-eerst', s.volgorde === 'fotos' ? 'fotos' : 'agenda');
    el.style.setProperty('--ks-kleur', donker ? k[2] : k[1]);
    el.style.setProperty('--ks-op', donker ? '#1B2433' : '#FFFFFF');
    el.style.setProperty('--ks-zacht', donker ? '#33415A' : meng(k[1], '#FFFFFF', .88));
    if (LETTERS[s.letter][1]) el.style.setProperty('--ks-letter', LETTERS[s.letter][1]);
    el.classList.toggle('is-foto', s.patroon === 'foto');
    if (s.patroon === 'foto') el.style.setProperty('--ks-foto', 'url("' + s.achtergrond_url + '")');
    el.style.background = achtergrond(s);
  }
  window.YGKraamStijl = { zet: zet, geldig: geldig, achtergrond: achtergrond, letter: letterLaden, KLEUREN: KLEUREN, PATRONEN: PATRONEN, LETTERS: LETTERS, THEMAS: THEMAS,
    vanThema: function (t) { var x = THEMAS[t]; return { thema: t, kleur: x[1], patroon: x[2], letter: x[3], volgorde: 'agenda', achtergrond_url: null }; } };
})();
