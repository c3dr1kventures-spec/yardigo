// ═══════════════════════════════════════════════════════════════════════
// YardiGo website: verkopen ophalen en tonen op de kaart.
//
// Data: dezelfde RPC als de app (get_listings_map), met dezelfde
// privacyregels; geen eigen query's op tabellen. Type-indeling gelijk aan
// mapSupabaseToSale in index.html: markt (evenement), route (buurt),
// oprit (particulier).
// Kaart: Leaflet met de CARTO-tegels van de app. Elke verkoop is een pin die
// zegt wat het is, met dag en tijd ernaast als daar plek voor is. Liggen twee
// pins op elkaar, dan wordt de minst belangrijke kleiner. Belangrijk = dichtbij
// het gekozen punt, daarna het vroegst.
// Vereist: site.js (window.YG) en Leaflet (window.L).
// ═══════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  var SUPABASE_URL = 'https://fwehqudhwzcnkcuypuqw.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
  var CARTO_KEY = 'cb1_2pvc_1_3258ad842f08e23ffc14ee4e';
  var CACHE = 'yg-site-listings-7';
  var NL_MIDDEN = { lat: 52.2, lng: 5.3 };
  var GROEP_TOT_ZOOM = 10;

  function opslag(fn) { try { return fn(); } catch (e) { return null; } }

  // Toegangspas voor de lijsten (api/pas.js, scrape-pas.sql). Niet in de app:
  // die wordt aan zijn eigen adres herkend. Lukt de pas niet, dan toch proberen;
  // de database beslist.
  var PAS = null;
  function haalPas() {
    if (window.Capacitor || location.protocol === 'file:') return Promise.resolve('');
    if (PAS && PAS.tot > Date.now()) return PAS.p;
    var c = opslag(function () { return JSON.parse(sessionStorage.getItem('yg-pas')); });
    if (c && c.pas && c.tot > Date.now()) { PAS = { tot: c.tot, p: Promise.resolve(c.pas) }; return PAS.p; }
    PAS = { tot: Date.now() + 13 * 60 * 1000 };
    PAS.p = fetch('/api/pas', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('pas ' + r.status); return r.json(); })
      .then(function (j) {
        opslag(function () { sessionStorage.setItem('yg-pas', JSON.stringify({ pas: j.pas, tot: PAS.tot })); });
        return j.pas;
      }).catch(function (e) { console.error(e); PAS = null; return ''; });
    return PAS.p;
  }
  // Openbare databasefunctie die een lijst geeft: met pas, en bij weigering één
  // keer opnieuw met een verse pas.
  function haalLijst(pad, body) {
    function vraag() {
      return haalPas().then(function (pas) {
        var h = { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
        if (pas) h['x-yardigo-pas'] = pas;
        return fetch(SUPABASE_URL + '/rest/v1/rpc/' + pad, { method: 'POST', headers: h, body: JSON.stringify(body || {}) });
      });
    }
    return vraag().then(function (r) {
      if (r.status !== 403) return r;
      PAS = null; opslag(function () { sessionStorage.removeItem('yg-pas'); });
      return vraag();
    });
  }

  // ── Datums (altijd Nederlandse tijd) ─────────────────────────────────
  function vandaagISO() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }); }
  function plus(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function weekdag(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); } // 0 = zondag
  function nuMinuten() {
    var s = new Date().toLocaleTimeString('sv-SE', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit' });
    return parseInt(s.slice(0, 2), 10) * 60 + parseInt(s.slice(3, 5), 10);
  }
  // Periode als [van, tot] (inclusief). Dit weekend = komende za en zo; op zondag alleen vandaag.
  function periode(wanneer) {
    var v = vandaagISO(), wd = weekdag(v);
    if (wanneer === 'vandaag') return [v, v];
    if (wanneer === 'morgen') return [plus(v, 1), plus(v, 1)];
    if (/^\d{4}-\d{2}-\d{2}$/.test(wanneer)) return [wanneer, wanneer];   // zelf gekozen dag
    if (wanneer === 'alles') return [v, plus(v, 365)];
    var za = wd === 6 ? v : wd === 0 ? plus(v, -1) : plus(v, 6 - wd);
    if (wanneer === 'volgend') return [plus(za, 7), plus(za, 8)];
    if (wanneer === 'za') return [za, za];
    if (wanneer === 'zo') return [plus(za, 1), plus(za, 1)];
    return [wd === 0 ? v : za, plus(za, 1)];
  }

  function taal() { return (window.YG && YG.taal) || 'nl'; }
  function dagKort(iso) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString(taal() === 'nl' ? 'nl-NL' : taal(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
  }
  function dagLang(iso) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString(taal() === 'nl' ? 'nl-NL' : taal(), { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
  }
  function uur(t) { if (!t) return ''; var h = parseInt(t.slice(0, 2), 10), m = t.slice(3, 5); return h + ':' + m; }

  // ── Data ─────────────────────────────────────────────────────────────
  // Beurzen: in de database een markt met een beurs-subtype (zie
  // supabase/functions/_shared/subtypes.ts en YG_SUBTYPES in app.html).
  var BEURZEN = ['verzamelbeurs', 'kaartenbeurs', 'platenbeurs', 'speelgoedbeurs', 'modeltreinbeurs', 'postzegelbeurs',
    'stripbeurs', 'hobbybeurs', 'antiekbeurs', 'mineralenbeurs', 'kinderbeurs', 'kledingbeurs', 'kledingmarkt', 'gamebeurs', 'beurs'];
  function isBeurs(sub) { sub = String(sub || '').toLowerCase().trim(); return BEURZEN.indexOf(sub) > -1 || /beurs\b/.test(sub); }
  function soort(item) {
    var map = { garagesale: 'oprit', garageverkoop: 'oprit', rommelmarkt: 'markt', vlooienmarkt: 'markt', kofferbakverkoop: 'markt', buurtverkoop: 'route', overig: 'oprit' };
    var s = map[item.category] || 'oprit';
    var sub = String(item.event_subtype || '').toLowerCase();
    if (sub === 'rommelroute' || (sub === 'buurtverkoop' && item.placed_by === 'yardigo')) s = 'route';
    else if (['opritverkoop', 'garagesale', 'garageverkoop', 'tuinverkoop'].indexOf(sub) > -1) s = 'oprit';
    else if (s === 'markt' && isBeurs(sub)) s = 'beurs';
    return s;
  }

  // Kerstmarkt (Christian, 9 dec 2026): blijft soort 'markt' (zit dus bij Markten),
  // maar krijgt een rode pin en een eigen knop "Kerstmarkten" (alleen kerst).
  var KERST = /kerst|weihnacht|no[eë]l\b|christmas|xmas|winter ?fair|winter ?markt/i;
  function isKerst(item) { return KERST.test(item.event_subtype || '') || KERST.test(item.title || ''); }

  function naarVerkoop(item) {
    if (typeof item.latitude !== 'number' || typeof item.longitude !== 'number') return null;
    var s = soort(item);
    return {
      id: item.id, soort: s, kerst: s === 'markt' && isKerst(item), sfeer: sfeerNaam(s, item.category, item.event_subtype), titel: item.title || '', plaats: item.city || '',
      lat: item.latitude, lng: item.longitude, van: item.date_start, tot: item.date_end || item.date_start,
      begin: item.time_start, eind: item.time_end, benadering: !!item.location_approx,
      bevestigd: item.placed_by === 'user' || !!item.claimed_by_user_id,
      foto: (item.images && item.images[0]) || null, fotos: item.photo_count || 0,
      sub: (item.category === 'kofferbakverkoop' ? 'kofferbak ' : '') + String(item.event_subtype || (item.category === 'vlooienmarkt' ? 'vlooienmarkt' : '')).toLowerCase(),
      nieuw: item.created_at || null,  // wanneer op de kaart gezet: blok 'Nieuw binnen' op de startpagina
      groep: item.neighborhood_group_id || null,   // adres in een georganiseerde rommelroute
      kort: item.short_code || null    // korte deellink yardigo.nl/s/<code> (site/delen.js)
    };
  }

  // Overdekt of buiten (13 dec 2026): klein lijstje id → binnen/buiten/beide
  // (get_locatie_types). Leeg = onbekend, dan zeggen we niets.
  var LOCATIES = null;
  function locaties() {
    if (!LOCATIES) {
      LOCATIES = fetch(SUPABASE_URL + '/rest/v1/rpc/get_locatie_types', {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: '{}'
      }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
        .then(function (rows) { var m = {}; (rows || []).forEach(function (r) { m[r.id] = r.locatie_type; }); return m; });
    }
    return LOCATIES;
  }
  function locatieTekst(v) { return v && v.locatie ? YG.t('lt.' + v.locatie) : ''; }

  // Kaart, route en lijst vragen dit tegelijk: één verzoek is genoeg.
  var LADEN = null;
  function laad() {
    if (!LADEN) {
      LADEN = laadLijst();
      var klaar = function () { LADEN = null; };
      LADEN.then(klaar, klaar);
    }
    return LADEN;
  }
  function laadLijst() {
    var c = opslag(function () { return JSON.parse(sessionStorage.getItem(CACHE)); });
    if (c && c.t > Date.now() - 10 * 60 * 1000 && Array.isArray(c.d)) return Promise.resolve(c.d);
    return haalLijst('get_listings_map').then(function (r) { if (!r.ok) throw new Error('listings ' + r.status); return r.json(); })
      .then(function (rows) { return locaties().then(function (m) { return [rows, m]; }); })
      .then(function (rm) {
        var rows = rm[0], m = rm[1];
        var lijst = rows.filter(function (r) { return r.status === 'active' || !r.status; }).map(naarVerkoop).filter(Boolean);
        lijst.forEach(function (v) { if (m[v.id]) v.locatie = m[v.id]; });
        opslag(function () { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), d: lijst })); });
        return lijst;
      });
  }

  // ── Live op de dag zelf (live-status.sql) ────────────────────────────
  // Verkopers zetten open, bijna leeg of gesloten; de server geeft alleen wat nu
  // geldt en vergeet het na sluitingstijd. Eén bron voor kaart, lijst, detail en
  // route: elk element met data-live="<id>" krijgt het labeltje. We vragen het
  // alleen op als er vandaag iets is, en verversen om de 2 minuten als het
  // tabblad zichtbaar is. Zonder status zeggen we niets.
  var LIVE = {}, liveTimer = null;
  function isVandaag(v) { var d = vandaagISO(); return !!(v && v.van) && v.van <= d && (v.tot || v.van) >= d; }
  function haalLive() {
    return fetch(SUPABASE_URL + '/rest/v1/rpc/live_statussen', {
      method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: '{}'
    }).then(function (r) { if (!r.ok) throw new Error('live ' + r.status); return r.json(); }).then(function (rij) {
      var nieuw = {};
      (rij || []).forEach(function (x) { nieuw[x.listing_id] = x.status; });
      var anders = JSON.stringify(nieuw) !== JSON.stringify(LIVE);
      LIVE = nieuw;
      liveVul();
      if (anders) document.dispatchEvent(new CustomEvent('yg-live'));
    }).catch(function () { /* dan geen labeltjes */ });
  }
  function liveStart(lijst) {
    if (liveTimer || !(lijst || []).some(isVandaag)) { liveVul(); return; }
    haalLive();
    liveTimer = setInterval(function () { if (!document.hidden) haalLive(); }, 120000);
  }
  function liveVan(id) { return LIVE[id] || null; }
  // Een rommelroute heeft veel adressen: de melding geldt dan alleen voor dit adres.
  function liveTekst(id, soort) {
    var st = LIVE[id];
    return st ? YG.t('live.' + st + (soort === 'route' ? 'Adres' : '')) : '';
  }
  function livePlek(v) { return isVandaag(v) ? '<span data-live="' + esc(v.id) + '" data-live-soort="' + v.soort + '"></span>' : ''; }
  function liveVul() {
    document.querySelectorAll('[data-live]').forEach(function (el) {
      var id = el.getAttribute('data-live'), st = LIVE[id] || '';
      el.className = st ? 'yg-gemeld yg-gemeld--' + st : '';
      el.textContent = liveTekst(id, el.getAttribute('data-live-soort'));
    });
  }

  // Het houten bordje van een organisator (Christian, 22 dec 2026) op de pagina
  // van de markt; in het kaartje op de kaart alleen een rustige tekstregel.
  // Alleen goedgekeurde organisatoren die hun markten zelf beheren.
  function bordje(o, klein) {
    if (klein) return '<p class="yg-popup__org">' + esc(YG.t('org.by')) + ' <a href="/organisator/' + encodeURIComponent(o.slug) + '">' + esc(o.naam) + '</a></p>';
    var letters = o.naam.split(/\s+/).filter(function (w) { return /^[a-zà-ž0-9]/i.test(w); }).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    return '<a class="yg-bordje" href="/organisator/' + encodeURIComponent(o.slug) + '">' +
      (o.logo_url ? '<img src="' + esc(o.logo_url) + '" alt="" loading="lazy">' : '<span class="yg-bordje__logo" aria-hidden="true">' + esc(letters) + '</span>') +
      '<span><strong>' + esc(o.naam) + '</strong>' + '<small>' + esc(YG.t('org.all')) + '</small></span></a>' + naarSite(o);
  }
  // Duidelijke link naar de eigen site van de organisator: wij zijn niet de bron.
  function naarSite(o) {
    var m = /^https:\/\/([^\/?#]+)/i.exec(o.website || '');
    return m ? '<a class="yg-naarsite" href="' + esc(o.website) + '" target="_blank" rel="noopener ugc">' + esc(YG.t('org.site', { s: m[1].replace(/^www\./i, '').toLowerCase() })) + ' <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M8 5h11v11M19 5L5 19"/></svg></a>' : '';
  }
  var BORD_CACHE = 'yg-site-bordjes-1', BORDJES = null;
  function bordjes() {
    if (!BORDJES) {
      var c = opslag(function () { return JSON.parse(sessionStorage.getItem(BORD_CACHE)); });
      BORDJES = c && c.t > Date.now() - 10 * 60 * 1000 && c.d ? Promise.resolve(c.d)
        : fetch(SUPABASE_URL + '/rest/v1/rpc/get_organisator_bordjes', {
          method: 'POST',
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: '{}'
        }).then(function (r) { if (!r.ok) throw new Error('bordjes ' + r.status); return r.json(); }).then(function (rows) {
          var m = {}; rows.forEach(function (x) { m[x.listing_id] = { slug: x.slug, naam: x.naam, logo_url: x.logo_url }; });
          opslag(function () { sessionStorage.setItem(BORD_CACHE, JSON.stringify({ t: Date.now(), d: m })); });
          return m;
        }).catch(function () { return {}; });
    }
    return BORDJES;
  }

  // Goedgekeurde aanmeldingen via /plek-aanmelden (plek-meldingen.sql): eigen
  // data, geen OpenStreetMap. Eén kleine aanroep voor alle lagen, 10 min bewaard.
  var MELD_CACHE = 'yg-site-meldingen-1', MELDINGEN = null;
  var MELD_LAAG = { markt: 'weekmarkt', winkel: 'boer', automaat: 'boer', minibieb: 'ruilkast', weggeefkast: 'ruilkast', kringloop: 'kringloop' };
  function meldingen(laag) {
    if (!MELDINGEN) {
      var c = opslag(function () { return JSON.parse(sessionStorage.getItem(MELD_CACHE)); });
      MELDINGEN = c && c.t > Date.now() - 10 * 60 * 1000 && Array.isArray(c.d) ? Promise.resolve(c.d)
        : fetch(SUPABASE_URL + '/rest/v1/rpc/get_plek_meldingen_publiek', {
          method: 'POST',
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: '{}'
        }).then(function (r) { if (!r.ok) throw new Error('meldingen ' + r.status); return r.json(); })
          .then(function (d) { opslag(function () { sessionStorage.setItem(MELD_CACHE, JSON.stringify({ t: Date.now(), d: d })); }); return d; })
          .catch(function (e) { console.error(e); MELDINGEN = null; return []; });
    }
    return MELDINGEN.then(function (d) { return d.filter(function (m) { return MELD_LAAG[m.soort] === laag; }); });
  }

  // Kringloop- en tweedehandswinkels (OpenStreetMap) via get_winkels_publiek, in porties van 1000.
  var WINKEL_CACHE = 'yg-site-winkels-1', WINKELS = null;
  function winkels() {
    if (!WINKELS) {
      WINKELS = laadWinkels();
      WINKELS.catch(function () { WINKELS = null; });
    }
    return WINKELS;
  }
  function laadWinkels() {
    var c = opslag(function () { return JSON.parse(sessionStorage.getItem(WINKEL_CACHE)); });
    if (c && c.t > Date.now() - 60 * 60 * 1000 && Array.isArray(c.d)) return metGemeldeWinkels(c.d);
    var alle = [];
    function deel(offset) {
      return haalLijst('get_winkels_publiek?order=id&limit=1000&offset=' + offset).then(function (r) { if (!r.ok) throw new Error('winkels ' + r.status); return r.json(); })
        .then(function (rij) { alle = alle.concat(rij); return rij.length < 1000 ? alle : deel(offset + 1000); });
    }
    function viaDatabase() {
      return deel(0).then(function (rij) {
        return rij.map(function (w) {
          return { id: 'w' + w.id, naam: w.naam || '', soort: w.soort, lat: w.latitude, lng: w.longitude, plaats: w.plaats || '',
            adres: [w.straat, w.huisnummer].filter(Boolean).join(' '), tijden: w.openingstijden || '', website: w.website || '' };
        });
      });
    }
    return vasteLaag('kringloop').then(function (rij) {
      return rij.map(function (w) {
        return { id: w.id, naam: w.naam || '', soort: w.soort, lat: w.lat, lng: w.lng, plaats: w.plaats || '',
          adres: w.adres || '', tijden: w.tijden || '', website: w.website || '' };
      });
    }).catch(viaDatabase).then(function (lijst) {
      opslag(function () { sessionStorage.setItem(WINKEL_CACHE, JSON.stringify({ t: Date.now(), d: lijst })); });
      return lijst;
    }).then(metGemeldeWinkels);
  }
  // Rijen die wel in het kaartbestand staan maar niet op de kaart horen.
  var NIET_TONEN = { w3417: 1, w5862: 1, w7718: 1 };
  function metGemeldeWinkels(lijst) {
    lijst = lijst.filter(function (w) { return !NIET_TONEN[w.id]; });
    return meldingen('kringloop').then(function (m) {
      return lijst.concat(m.map(function (w) {
        return { id: 'm' + w.id, naam: w.naam || '', soort: 'kringloop', lat: w.latitude, lng: w.longitude, plaats: w.plaats || '',
          adres: w.adres || '', tijden: w.openingstijden || '', website: w.website || '', eigen: true };
      }));
    });
  }

  // Vaste plekken uit OpenStreetMap (PLAN-winterlagen): weekmarkt, boer, ruilkast.
  // Vast bestand eerst, anders de database. Een automaat bij een boerderijwinkel
  // (< 100 m) krijgt geen eigen pin: het aanbod komt bij die winkel.
  var PLEKKEN = {};
  function plekVanRij(r) {
    return { id: r.id, soort: r.soort, naam: r.naam || '', operator: r.operator || '', lat: r.lat, lng: r.lng, plaats: r.plaats || '',
      straat: r.straat || '', adres: r.adres || '', open: r.open || '', website: r.website || '', dagen: r.dagen || [],
      dagtijden: r.dagtijden || {}, leesbaar: !!r.leesbaar, aanbod: r.aanbod || [], bio: !!r.bio, bij: r.bij || '', eigen: !!r.eigen };
  }
  function plekken(laag) {
    if (PLEKKEN[laag]) return PLEKKEN[laag];
    var alle = [];
    function deel(offset) {
      return haalLijst('get_osm_plekken_publiek?order=id&limit=1000&offset=' + offset, { p_laag: laag }).then(function (r) { if (!r.ok) throw new Error('plekken ' + r.status); return r.json(); })
        .then(function (rij) { alle = alle.concat(rij); return rij.length < 1000 ? alle : deel(offset + 1000); });
    }
    function viaDatabase() {
      return deel(0).then(function (rij) {
        return rij.map(function (p) {
          return plekVanRij({ id: 'p' + p.id, soort: p.soort, naam: p.naam, operator: p.operator, lat: p.latitude, lng: p.longitude,
            plaats: p.plaats, straat: p.straat, adres: [p.straat, p.huisnummer].filter(Boolean).join(' '), open: p.openingstijden,
            website: p.website, dagen: p.marktdagen, dagtijden: p.tijden, leesbaar: p.leesbaar, aanbod: p.aanbod, bio: p.biologisch,
            bij: p.bij_plek_id ? 'p' + p.bij_plek_id : '' });
        });
      });
    }
    PLEKKEN[laag] = vasteLaag(laag).then(function (rij) { return rij.map(plekVanRij); }).catch(viaDatabase).then(function (lijst) {
      var bij = {};
      lijst.forEach(function (p) {
        if (!p.bij) return;
        bij[p.bij] = bij[p.bij] || [];
        p.aanbod.forEach(function (a) { if (bij[p.bij].indexOf(a) < 0) bij[p.bij].push(a); });
      });
      return lijst.filter(function (p) { return !p.bij; }).map(function (p) { if (bij[p.id]) p.ookAutomaat = bij[p.id]; return p; });
    }).then(function (lijst) {
      return meldingen(laag).then(function (m) {
        return lijst.concat(m.map(function (p) {
          return plekVanRij({ id: 'm' + p.id, soort: p.soort, naam: p.naam, lat: p.latitude, lng: p.longitude, plaats: p.plaats, straat: String(p.adres || '').replace(/\s*\d.*$/, ''),
            adres: p.adres, open: p.openingstijden, website: p.website, eigen: true });
        }));
      });
    });
    PLEKKEN[laag].catch(function () { delete PLEKKEN[laag]; });
    return PLEKKEN[laag];
  }
  function weekdagNaam(d) { // 29 nov 2026 is een zondag (d = 0)
    return new Date(Date.UTC(2026, 10, 29 + d, 12)).toLocaleDateString(taal() === 'nl' ? 'nl-NL' : taal(), { weekday: 'long', timeZone: 'UTC' });
  }
  function aanbodTekst(l) { return (l || []).map(function (a) { return YG.t('aanbod.' + a); }).join(', '); }
  function plekSoort(p) { return YG.t('plek.' + p.soort) + (p.bio ? ', ' + YG.t('plek.bio') : ''); }
  function plekTitel(p) {
    if (p.naam) return p.naam;
    if (p.soort === 'markt') return (YG.t('plek.markt') + ' ' + p.plaats).trim();
    if (p.soort === 'automaat') return p.operator || (YG.t('plek.automaat') + (p.aanbod.length ? ': ' + aanbodTekst(p.aanbod.slice(0, 2)) : ''));
    if (p.soort === 'winkel') return p.operator || YG.t('plek.winkel');
    return (YG.t('plek.' + p.soort) + ' ' + (p.straat || p.plaats)).trim();
  }
  // Detailpagina van een vaste plek (plek.html): /plek?l=<laag>&id=<id>.
  var PLEK_LAAG = { markt: 'weekmarkt', winkel: 'boer', automaat: 'boer', minibieb: 'ruilkast', weggeefkast: 'ruilkast' };
  function plekLaag(p) { return PLEK_LAAG[p.soort] || 'boer'; }
  function inApp() { return !!window.Capacitor || !/^https?:$/.test(location.protocol) || !!window.YG_APP; }
  function plekLink(p) { return (inApp() ? 'https://yardigo.nl' : '') + '/plek?l=' + plekLaag(p) + '&id=' + encodeURIComponent(p.id); }
  function winkelLink(w) { return (inApp() ? 'https://yardigo.nl' : '') + '/plek?l=kringloop&id=' + encodeURIComponent(w.id); }
  function bekijkKnop(href) {
    return '<a class="yg-btn yg-btn--primary" href="' + esc(href) + '"' + (inApp() ? ' target="_blank" rel="noopener"' : '') + '>' + esc(YG.t('map.view')) + '</a>';
  }
  function marktdagenTekst(p) {
    if (!p.leesbaar || !p.dagen.length) return openingstijden(p.open);
    return [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return p.dagen.indexOf(d) > -1; }).map(function (d) {
      return weekdagNaam(d) + ' ' + String(p.dagtijden[d] || '').replace(/-/g, '–').replace(/,/g, ', ');
    }).join(', ');
  }
  function vandaagMarkt(p) { return p.soort === 'markt' && p.leesbaar && p.dagen.indexOf(weekdag(vandaagISO())) > -1; }
  function stopPlek(p) {
    return { id: p.id, titel: plekTitel(p), soort: 'winkel', lat: p.lat, lng: p.lng, plaats: p.plaats, sub: plekSoort(p), benadering: false,
      tijden: (p.soort === 'minibieb' || p.soort === 'weggeefkast') ? null : (p.open || null), beeld: plekBeeld(p.soort, false) };
  }
  function plekPopupHtml(p) {
    var route = 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat.toFixed(5) + ',' + p.lng.toFixed(5);
    var regels = [];
    var adres = [p.adres, p.plaats].filter(Boolean).join(', ');
    if (adres) regels.push(esc(adres));
    if (p.soort === 'markt') { var d = marktdagenTekst(p); if (d) regels.push(esc(YG.t('plek.marktdagen')) + ': ' + esc(d)); }
    else if (p.open && p.soort !== 'minibieb' && p.soort !== 'weggeefkast') regels.push(esc(YG.t('shop.hours')) + ': ' + esc(openingstijden(p.open)));
    if (p.aanbod.length) regels.push(esc(YG.t('plek.teKoop')) + ': ' + esc(aanbodTekst(p.aanbod)));
    if (p.ookAutomaat && p.ookAutomaat.length) regels.push(esc(YG.t('plek.ookAutomaat')) + ': ' + esc(aanbodTekst(p.ookAutomaat)));
    if (p.soort === 'minibieb') regels.push(esc(YG.t('plek.minibiebUitleg')));
    if (p.soort === 'weggeefkast') regels.push(esc(YG.t('plek.weggeefUitleg')));
    if (p.website && /^https?:\/\//.test(p.website)) regels.push('<a href="' + esc(p.website) + '" target="_blank" rel="noopener nofollow">' + esc(YG.t('shop.site')) + '</a>');
    return '<div data-mo="' + esc(p.id) + '">' + (vandaagMarkt(p) ? '<span class="yg-badge yg-badge--open">' + esc(YG.t('plek.vandaag')) + '</span> ' : '') +
      '<span class="yg-badge yg-badge--shop">' + esc(plekSoort(p)) + '</span>' +
      '<h3>' + esc(plekTitel(p)) + '</h3>' +
      (regels.length ? '<p>' + regels.join('<br>') + '</p>' : '') +
      '<div class="yg-btns">' + bekijkKnop(plekLink(p)) + routeKnop(stopPlek(p)) +
      '<a class="yg-btn yg-btn--outline" href="' + route + '" target="_blank" rel="noopener">' + esc(YG.t('act.route')) + '</a></div></div>';
  }

  // Vast bestand van de nachtelijke build (/lagen/<laag>.json, zie build/lagen.mjs):
  // bezoekers vragen de database dan niets. Niet in de app (eigen adres, nog
  // geen CORS); daar en bij een fout valt de aanroeper terug op de database.
  function vasteLaag(naam) {
    if (window.Capacitor || location.protocol === 'file:') return Promise.reject(new Error('geen vaste laag'));
    return fetch('/lagen/' + naam + '.json').then(function (r) { if (!r.ok) throw new Error('laag ' + r.status); return r.json(); })
      .then(function (j) {
        if (!j || !Array.isArray(j.d) || !j.d.length) throw new Error('laag leeg');
        return j.d;
      });
  }

  // OSM-openingstijden leesbaar: "Mo-Fr 09:00-17:00; Sa 10:00-16:00" → "ma-vr 09:00-17:00, za 10:00-16:00".
  function openingstijden(t) {
    if (!t) return '';
    var dagen = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    return String(t).replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, function (d) {
      return new Date(Date.UTC(2024, 0, 7 + dagen.indexOf(d))).toLocaleDateString(taal() === 'nl' ? 'nl-NL' : taal(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
    }).replace(/\bPH\b/g, YG.t('shop.holidays')).replace(/\boff\b/g, YG.t('state.closed').toLowerCase()).replace(/\s*;\s*/g, ', ');
  }

  // Oliebollenkramen (seizoen, uit het Gemeenteblad) via get_oliebollen_publiek.
  var KRAAM_CACHE = 'yg-site-oliebollen-1';
  function kramen() {
    var c = opslag(function () { return JSON.parse(sessionStorage.getItem(KRAAM_CACHE)); });
    if (c && c.t > Date.now() - 30 * 60 * 1000 && Array.isArray(c.d)) return Promise.resolve(c.d);
    return haalLijst('get_oliebollen_publiek').then(function (r) { if (!r.ok) throw new Error('oliebollen ' + r.status); return r.json(); })
      .then(function (rij) {
        var lijst = rij.map(function (k) {
          return { id: 'o' + k.id, naam: k.naam || '', soort: k.soort, lat: k.latitude, lng: k.longitude, plaats: k.plaats || '',
            locatie: k.locatie || k.adres || '', van: k.datum_van, tot: k.datum_tot, dagen: k.dagen || '', tijden: k.tijden || '',
            bron: k.bron, bronUrl: k.bron_url || '', website: k.website || '' };
        });
        opslag(function () { sessionStorage.setItem(KRAAM_CACHE, JSON.stringify({ t: Date.now(), d: lijst })); });
        return lijst;
      });
  }
  function kraamDatum(iso) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString(taal() === 'nl' ? 'nl-NL' : taal(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
  }
  // "t/m 31 dec", "vanaf 27 dec", "op 31 dec"; dagen ("alleen zaterdagen") gaat voor.
  function kraamPeriode(k) {
    var nu = vandaagISO();
    if (k.dagen) return k.dagen;
    if (k.van && k.tot && k.van === k.tot) return YG.t('ob.on', { d: kraamDatum(k.van) });
    if (k.van && k.van > nu) return YG.t('ob.from', { d: kraamDatum(k.van) }) + (k.tot ? ' ' + YG.t('ob.until', { d: kraamDatum(k.tot) }) : '');
    return k.tot ? YG.t('ob.until', { d: kraamDatum(k.tot) }) : '';
  }
  function kraamNu(k) { var nu = vandaagISO(); return !k.dagen && (!k.van || k.van <= nu) && (!k.tot || k.tot >= nu); }
  function kraamTitel(k) { return k.naam || YG.t(k.soort === 'actie' ? 'ob.action' : 'ob.stall'); }
  function stopKraam(k) {
    return { id: k.id, titel: kraamTitel(k), soort: 'winkel', lat: k.lat, lng: k.lng, plaats: k.plaats, sub: YG.t('ob.stall'), benadering: false, tijden: null, beeld: '/site/img/sfeer/plek-oliebollen.svg' };
  }
  function kraamPopupHtml(k) {
    var route = 'https://www.google.com/maps/dir/?api=1&destination=' + k.lat.toFixed(5) + ',' + k.lng.toFixed(5);
    return '<div data-mo="' + esc(k.id) + '">' + '<span class="yg-badge yg-badge--oliebol">' + esc(YG.t(k.soort === 'actie' ? 'ob.action' : 'ob.stall')) + '</span>' +
      '<h3>' + esc(kraamTitel(k)) + '</h3>' +
      '<p>' + esc(k.locatie && k.locatie.toLowerCase().indexOf(String(k.plaats).toLowerCase()) > -1 ? k.locatie : [k.locatie, k.plaats].filter(Boolean).join(', ')) +
      '<br><strong>' + esc(kraamPeriode(k)) + '</strong>' + (kraamNu(k) ? ' · ' + esc(YG.t('ob.now')) : '') +
      (k.tijden ? '<br>' + esc(YG.t('ob.hours')) + ': ' + esc(k.tijden) : '') +
      (k.website && /^https?:\/\//.test(k.website) ? '<br><a href="' + esc(k.website) + '" target="_blank" rel="noopener nofollow">' + esc(YG.t('shop.site')) + '</a>' : '') + '</p>' +
      '<div class="yg-btns">' + routeKnop(stopKraam(k)) +
      '<a class="yg-btn yg-btn--outline" href="' + route + '" target="_blank" rel="noopener">' + esc(YG.t('act.route')) + '</a></div>' +
      '<p class="yg-meta" style="margin:8px 0 0;font-size:12px">' +
      (k.bron === 'gemeenteblad' && /^https:\/\/zoek\.officielebekendmakingen\.nl\//.test(k.bronUrl) ? '<a href="' + esc(k.bronUrl) + '" target="_blank" rel="noopener nofollow">' + esc(YG.t('ob.src')) + '</a>' : '') +
      '<br><a href="/oliebollen/aanmelden?k=' + encodeURIComponent(k.id.slice(1)) + '">' + esc(YG.t('ob.own')) + '</a></p></div>';
  }

  // Eén verkoop met alle foto's en de beschrijving; zelfde privacyregels als de lijst.
  function detail(id) {
    return fetch(SUPABASE_URL + '/rest/v1/rpc/get_listing_detail', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id })
    }).then(function (r) { if (!r.ok) throw new Error('detail ' + r.status); return r.json(); })
      .then(function (item) { return locaties().then(function (m) { return [item, m]; }); })
      .then(function (im) {
        var item = im[0], v = item && naarVerkoop(item);
        if (!v) return null;
        return Object.assign(v, {
          locatie: im[1][v.id] || null,
          fotosAlle: (item.images || []).filter(Boolean), fotos: (item.images || []).length,
          beschrijving: item.description || '', tags: item.tags || [], adres: item.address || '',
          adresVanaf: item.address_visible_at || null, bron: item.source_label || ''
        });
      });
  }

  // Verkopen in een periode; dagen = welke dagen van de periode hij open is
  // (hooguit een maand, voor langlopende listings).
  function inPeriode(lijst, p) {
    return lijst.map(function (v) {
      var van = v.van > p[0] ? v.van : p[0], tot = v.tot < p[1] ? v.tot : p[1];
      if (van > tot) return null;
      var dagen = [];
      for (var d = van; d <= tot && dagen.length < 31; d = plus(d, 1)) dagen.push(d);
      return Object.assign({}, v, { dagen: dagen });
    }).filter(Boolean);
  }

  // Zelfde markt op za én zo als twee listings (komt voor): samenvoegen.
  // Alleen bij aansluitende dagen; dezelfde markt een maand later blijft apart.
  function voegSamen(lijst) {
    var uit = [];
    lijst.forEach(function (v) {
      var dub = uit.find(function (u) {
        return u.titel.toLowerCase() === v.titel.toLowerCase() && Math.abs(u.lat - v.lat) < 0.003 && Math.abs(u.lng - v.lng) < 0.003 &&
          plus(u.dagen[u.dagen.length - 1], 1) >= v.dagen[0] && plus(v.dagen[v.dagen.length - 1], 1) >= u.dagen[0];
      });
      if (dub) { v.dagen.forEach(function (d) { if (dub.dagen.indexOf(d) < 0) dub.dagen.push(d); }); dub.dagen.sort(); }
      else uit.push(v);
    });
    return uit;
  }

  // Volgorde van belang: garagesales eerst, dan rommelroutes, dan markten.
  var VOLGORDE = { oprit: 0, route: 1, markt: 2, beurs: 3 };

  // Beeld bij een verkoop: de eigen foto of het affiche, anders de illustratie van
  // de soort. Markten met een herkenbare subsoort (kerst, boeken, ...) en
  // kofferbakverkopen hebben een eigen. Zelfde keuze als sfeerbeeld() in
  // build/prerender.mjs.
  var SFEER_SUB = [['kerst', 'markt-kerst'], ['boeken', 'markt-boeken'], ['antiek', 'markt-antiek'], ['kinderbeurs', 'markt-kinder'], ['kleding', 'markt-kleding'], ['kofferbak', 'kofferbak']];
  var SFEER_BEURS = [['kinder', 'markt-kinder'], ['kleding', 'markt-kleding'], ['strip', 'markt-boeken'], ['antiek', 'markt-antiek']];
  function sfeerNaam(soort, category, sub) {
    if (category === 'kofferbakverkoop') return 'kofferbak';
    if (soort === 'beurs') {
      sub = String(sub || '').toLowerCase();
      for (var j = 0; j < SFEER_BEURS.length; j++) if (sub.indexOf(SFEER_BEURS[j][0]) > -1) return SFEER_BEURS[j][1];
      return 'beurs';
    }
    if (soort !== 'markt') return soort;
    sub = String(sub || '').toLowerCase();
    for (var i = 0; i < SFEER_SUB.length; i++) if (sub.indexOf(SFEER_SUB[i][0]) > -1) return SFEER_SUB[i][1];
    return 'markt';
  }
  function sfeer(v) { return '/site/img/sfeer/' + (v.sfeer || v.soort) + '.svg'; }
  function beeld(v) { return v.foto || sfeer(v); }

  // ── Kaartjes met beeld (startpagina, verkooppagina) ────────────────
  var SOORT_TEKST = { oprit: 'type.driveway', route: 'type.route', markt: 'type.market', beurs: 'type.fair' };
  function soortTekst(v) { return YG.t(SOORT_TEKST[v.soort]); }
  function link(v) { return '/v/' + encodeURIComponent(v.id); }

  function dagTekst(v) {
    var d = v.dagen.length > 1 ? label(Object.assign({}, v, { begin: null })) : dagLang(v.dagen[0]);
    return d + (v.begin ? ', ' + tijden(v) : '');
  }

  function beeldHtml(v, klein) {
    var alt = v.foto ? YG.t('home.poster', { t: v.titel }) : '';
    var html = '<img src="' + esc(beeld(v)) + '" alt="' + esc(alt) + '" width="320" height="240" loading="lazy" decoding="async">';
    if (klein) return html;
    html += '<span class="yg-badge yg-badge--' + v.soort + '">' + esc(soortTekst(v)) + '</span>';
    if (v.fotos > 1) html += '<span class="yg-item__n yg-num">' + esc(YG.t('home.photos', { n: v.fotos })) + '</span>';
    return html;
  }

  // Pins, labels en kaartjes met een echte foto: groot tonen bij hoveren (zie onder).
  function grootAttr(v) { return v.foto ? ' data-groot="' + esc(v.foto) + '"' : ''; }

  // ── Kaartpins (31 dec 2026, tekeningen uit het pinpakket v3.2 van Christian) ──
  // Elk symbool staat op een raster van 24 bij 24: @ is de voorgrond, ~ de kleur
  // van de pin. De vorm zegt de soort (huis = garagesale, huizen = route, kraam =
  // markt, rond = beurs, schild = winkel), het symbool zegt welke precies.
  // Deze lijst is de enige bron: ook de app en de legenda gebruiken hem
  // (node scripts/maak-pins.mjs maakt er de kleine plaatjes van).
  var P_WIT = '#FFFFFF', P_INKT = '#1E2922';
  function pv(d, k) { return '<path fill="' + (k || '@') + '" fill-rule="evenodd" d="' + d + '"/>'; }
  function pl(d, w, k) { return '<path fill="none" stroke="' + (k || '@') + '" stroke-linecap="round" stroke-linejoin="round" stroke-width="' + (w || 2.3) + '" d="' + d + '"/>'; }
  function pr(x, y, r, k) { return '<circle fill="' + (k || '@') + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  function pd(x, y, w, h, r, k) { return '<rect fill="' + (k || '@') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '"/>'; }
  var P_HART = 'M12 21C9 18 2 14 2 8.7C2 3.2 8.3 1 12 5.5C15.7 1 22 3.2 22 8.7C22 14 15 18 12 21Z';
  var P_BEER = pr(5.1, 6.1, 3.8) + pr(18.9, 6.1, 3.8) + pr(12, 12.7, 8.9) + pr(8.5, 11, 1.25, '~') + pr(15.5, 11, 1.25, '~') + pd(8.1, 13.3, 7.8, 5.6, 2.8, '~') + pr(12, 15.2, 1.3);
  var SYMBOOL = {
    bord: pd(10, 1.6, 3.2, 20.8, .68) + '<g transform="rotate(-8 12.65 9)">' + pv('M3.65 4.6 H17.4 Q17.95 4.6 18.4 5.05 L22.25 8.5 Q22.8 9 22.25 9.5 L18.4 12.95 Q17.95 13.4 17.4 13.4 H3.65 Q2.75 13.4 2.75 12.5 V5.5 Q2.75 4.6 3.65 4.6 Z') + '</g>',
    route: pr(2.5, 15.4, 2.6) + pr(10.8, 9, 2.6) + pl('M2.5 15.4H14.4Q17.85 15.4 17.85 12.2T14.4 9H7.2Q4.1 9 4.1 6T7.2 3H20M17 0.2 20.5 3 17 6', 2.2),
    kraam: pv('M4 3H20L22.5 9.3Q22 13 18 10.5Q15 13.2 12 10.5Q9 13.2 6 10.5Q2 13 1.5 9.3Z') + pl('M8.8 4.8 8.2 8.4M15.2 4.8 15.8 8.4', 1.9, '~') + pd(3.5, 10, 2.5, 9) + pd(18, 10, 2.5, 9) + pd(3, 16, 18, 5, 1),
    tafel: pv('M5 2H10L12.1 8.6H2.9Z') + pd(6.4, 8, 2.3, 5) + pd(4.5, 11, 6, 2.1, .5) + pv('M14.4 6.2H20.4L19.4 8.3Q23 11.6 19.1 13H15.7Q11.8 11.6 15.4 8.3Z') + pd(1.2, 14.4, 21.6, 2.7, .6) + pd(3.3, 16, 2.7, 5.5, .4) + pd(18, 16, 2.7, 5.5, .4),
    auto: pl('M16 9 20.8 4.1H15.5') + pv('M1 13 5 11 8 6H14L18 11 22 12V17H1ZM7.6 11H15L12.8 8H9.6Z') + pr(6, 17.4, 2.8) + pr(17, 17.4, 2.8) + pr(6, 17.4, 1, '~') + pr(17, 17.4, 1, '~'),
    vlaggen: pl('M1.7 3.8 22.2 9', 2.1) + pv('M1.3 4 7.7 5.3 2.5 13.8ZM8.6 6 15.2 7.3 9.5 16.9ZM16.1 7.6 22.8 9.4 17.2 19Z'),
    boom: pv('M12 1 19 9H16L21 14H17.7L22 18.5H13.8V22H10.2V18.5H2L6.3 14H3L8 9H5Z'),
    boeken: pd(4.3, 2.1, 16.9, 5.3, 2.2) + pd(8.7, 3.8, 13.4, 1.9, .75, '~') + pd(1.7, 9.1, 17.4, 5.6, 2.15) + pd(.8, 10.9, 14.4, 2, .75, '~') + pd(3.2, 16.35, 18.9, 5.5, 2.2) + pd(7.7, 18.1, 15.4, 2, .9, '~'),
    vaas: pv('M7 2H17L15.4 6C15.4 8.5 20.1 10.1 20.1 14.2C20.1 17.1 18 19.5 16.4 21H7.6C6 19.5 3.9 17.1 3.9 14.2C3.9 10.1 8.6 8.5 8.6 6Z') + pl('M6.5 7H17.5', 1.8, '~'),
    mand: pl('M5.5 10 10 3.5M18.5 10 14 3.5', 2.6) + pd(1.3, 9, 21.4, 3.4, 1.3) + pv('M3 11H21L18.9 20.4H5.1Z') + pl('M9 14.2V17.7M15 14.2V17.7', 2.1, '~'),
    beer: P_BEER,
    tent: pv('M11 1H13L20 3.4 13 5.3V7L22.5 13H1.5L11 7Z') + pv('M3 14.5H21V21.3H15.8L12 14.5 8.2 21.3H3Z') + pl('M6.5 14.6V21.4M17.5 14.6V21.4', 1.45, '~'),
    lamp: pv('M7 3H17L21.5 14H2.5Z') + pd(10.3, 13, 3.4, 6) + pd(5.5, 18.3, 13, 3, 1.5),
    bril: pl('M2 11 4.5 5H7.5M22 11 19.5 5H16.5M10 12H14', 2.2) + pr(6, 14, 5.1) + pr(18, 14, 5.1) + pl('M4 14 6 12M16 14 18 12', 1.7, '~'),
    kroon: pv('M2 5 7.7 10.1 12 2.7 16.3 10.1 22 5 19 16.4H5Z', '#FF9F20') + pd(5.2, 18.3, 13.6, 2.7, 1, '#FF9F20'),
    appel: pv('M12 8C16 5 23 7 21 14C19 21 16.5 23 12 20.6C7.5 23 5 21 3 14C1 7 8 5 12 8ZM12.3 6C12.8 2.2 16.1 1 19.3 1.5 18.5 5 15.7 6.7 12.3 6Z') + pl('M12 9 9 3', 2),
    palet: pv('M12 2C-.7 2-2 19 9.9 21.7C17 23 12 16 17.2 16C25.8 16 22.5 2 12 2Z') + pr(6.6, 12.5, 1.65, '~') + pr(10, 7.4, 1.65, '~') + pr(16.2, 8.3, 1.65, '~'),
    maan: pv('M12 2A10 10 0 1 0 22 14A8.8 8.8 0 0 1 12 2Z') + pv('M18 1.8 19.3 5.7 23 7 19.3 8.3 18 12.2 16.7 8.3 13 7 16.7 5.7Z'),
    kaartje: pv('M2 3Q2 2 3 2H12L22 12 12 22 2 12Z') + pr(7, 7, 2.1, '~'),
    vitrine: pd(2.5, 2.5, 8, 8, 1.3) + pr(17.5, 6.6, 4.2) + pv('M6.5 12 11.5 17 6.5 22 1.5 17Z') + pd(13.5, 13.3, 8, 8, 1.3),
    kaarten: '<g transform="rotate(-16 8 11)">' + pd(2.1, 3.7, 10.7, 15.2, 1.35) + '</g>' + pd(5.8, .4, 14.3, 18.2, 2.1, '~') + pd(7.5, 1.9, 11.3, 15.9, 1.2) + pr(14.5, 14.7, 9, '~') + pr(14.5, 14.7, 7.4) + pd(6.7, 13.6, 15.6, 2.2, 0, '~') + pr(14.5, 14.7, 3.7, '~') + pr(14.5, 14.7, 1.75),
    plaat: pr(12, 12, 10.4) + pr(12, 12, 4.15, '~') + pr(12, 12, 1.35) + pl('M4.6 11A7.6 7.6 0 0 1 11 4.6', 1.6, '~'),
    steentje: pd(2, 7, 20, 12, 1.45) + pd(4, 3.8, 5.5, 5, .9) + pd(14.5, 3.8, 5.5, 5, .9) + pl('M3 11H21', 1.85, '~'),
    trein: pd(4.3, 1.8, 15.4, 16.3, 3) + pd(7, 5, 10, 5.5, 1, '~') + pr(8, 14.2, 1.3, '~') + pr(16, 14.2, 1.3, '~') + pl('M8.5 17 5 21.5M15.5 17 19 21.5', 2.45),
    zegel: pd(3, 2, 18, 20, 1) + [5, 10, 15, 20].map(function (y) { return pr(3, y, 1.35, '~') + pr(21, y, 1.35, '~'); }).join('') + [7, 12, 17].map(function (x) { return pr(x, 2, 1.3, '~') + pr(x, 22, 1.3, '~'); }).join('') + pr(12, 10, 3.2, '~') + pv('M6.7 17.1Q7.3 13 12 13T17.3 17.1Z', '~'),
    tekstwolk: pv('M12 2C-.7 2-1.6 15 5.5 17.4L4.1 22 11.5 18.9C26.4 19.7 25.8 2 12 2Z') + [7, 12, 17].map(function (x) { return pr(x, 10.5, 1.37, '~'); }).join(''),
    schaar: pl('M8 15 20 3M16 15 4 3', 2.65) + [6, 18].map(function (x) { return pr(x, 17.4, 4.3) + pr(x, 17.4, 1.9, '~'); }).join(''),
    klok: pv('M4 20V10A8 8 0 1 1 20 10V20Z') + pr(12, 10.7, 5.5, '~') + pl('M12 7.4V11L15 12.5', 1.9) + pd(1.7, 18.3, 20.6, 3, 1),
    edelsteen: pv('M6 3.5H18L23 10 12 21.5 1 10Z') + pl('M1 10H23M12 2 8.3 10 12 22 15.7 10Z', 1.65, '~'),
    romper: pv('M8 2A4 4 0 0 0 16 2L22.5 6 19.3 11 17.6 9.5V16Q14 16.8 14 21.4H10Q10 16.8 6.4 16V9.5L4.7 11 1.5 6Z') + pr(12, 17.9, 1, '~'),
    shirt: pv('M8 3Q12 10 16 3L22.8 7 20 12.6 17.7 11V21H6.3V11L4 12.6 1.2 7Z'),
    game: pv('M6 5H18Q21 5 22 11L23 16Q23 22 18.7 19L15.5 16H8.5L5.3 19Q1 22 1 16L2 11Q3 5 6 5Z') + pl('M5 10.8H10M7.5 8.3V13.3', 2, '~') + pr(16, 12, 1.2, '~') + pr(18.5, 9.3, 1.2, '~'),
    ticket: pv('M1 5H23V9A3 3 0 0 0 23 15V19H1V15A3 3 0 0 0 1 9Z') + pl('M15.2 5V7M15.2 11V13M15.2 17V19', 1.9, '~'),
    kringloop: pl('M3.3 10A9 9 0 0 1 19 6.3M20.7 14A9 9 0 0 1 5 17.7', 3.2) + pv('M20.8 1.4 21.3 10.1 13 8.7ZM3.2 22.6 2.7 13.9 11 15.3Z'),
    hanger: pl('M9.3 6.9A2.8 2.8 0 1 1 12 9.5V11L2.6 17.2Q1 19.4 4 19.4H20Q23 19.4 21.4 17.2L12 11', 2.5),
    hart: pv(P_HART),
    stoel: pd(5.4, 1.8, 13.2, 9.4, 2) + pd(3, 12.4, 18, 3.8, 1.3) + pd(4.4, 15, 3, 7, .9) + pd(16.6, 15, 3, 7, .9),
    fiets: pr(5.4, 15.8, 4.9) + pr(5.4, 15.8, 2.6, '~') + pr(18.6, 15.8, 4.9) + pr(18.6, 15.8, 2.6, '~') + pl('M5.4 15.8 9 8.6H15.6L18.6 15.8M9 8.6 12.2 15.8H5.4M7.4 5.6H10.4M14.4 5H17', 2),
    schuur: pv('M1.1 11 5.3 4.8 12 2 18.7 4.8 22.9 11H20.7V20.7H3.3V11Z') + pd(6.7, 10, 10.6, 10.8, 0, '~') + pl('M7.3 10.9 16.7 20M16.7 10.9 7.3 20', 1.85) + pd(10, 5.6, 4, 2, .5, '~'),
    automaat: pd(4, 1.5, 16, 21, 2) + pd(6.5, 4.3, 7, 9, 1, '~') + pd(15.7, 5.4, 2.1, 4, 1, '~') + pd(7.5, 16.4, 9, 3, 1, '~') + pl('M10 4V13.8M6.3 8.8H14', 1.75),
    boek: pv('M1.5 4Q6 2.6 10.8 5.2V20.5Q6 17.8 1.5 19ZM22.5 4Q18 2.6 13.2 5.2V20.5Q18 17.8 22.5 19Z'),
    kastje: pd(3.2, 2, 17.6, 18, 1.8) + pd(4.5, 18, 3, 4, 1) + pd(16.5, 18, 3, 4, 1) + '<g transform="translate(4 2.2) scale(.67)">' + pv(P_HART, '~') + '</g>' + pl('M4 16.5H20', 1.7, '~'),
    oliebollen: pr(12, 5.7, 3.8) + pr(6.2, 11, 3.4) + pr(17.8, 11, 3.4) + pv('M1.8 15.7H22.2L18 21H6Z'),
    honing: '<path fill="@" fill-rule="evenodd" d="M6.7 1.3L11.29 3.95L11.29 9.25L6.7 11.9L2.11 9.25L2.11 3.95Z"/><path fill="@" fill-rule="evenodd" d="M17.3 1.3L21.89 3.95L21.89 9.25L17.3 11.9L12.71 9.25L12.71 3.95Z"/><path fill="@" fill-rule="evenodd" d="M12 10.5L16.59 13.15L16.59 18.45L12 21.1L7.41 18.45L7.41 13.15Z"/><path fill="~" fill-rule="evenodd" d="M12 13.6L13.91 14.7L13.91 16.9L12 18L10.09 16.9L10.09 14.7Z"/><path fill="~" fill-rule="evenodd" d="M6.7 4.4L8.61 5.5L8.61 7.7L6.7 8.8L4.79 7.7L4.79 5.5Z"/><path fill="@" fill-rule="evenodd" d="M19.6 14.6C18.385 16.895 17.44 17.975 17.44 19.189999999999998A2.16 2.16 0 1 0 21.76 19.189999999999998C21.76 17.975 20.815 16.895 19.6 14.6Z"/>',
    sleutel: pv('M13.5 3.1Q16 1.1 19 2L14.9 6.1 18 9.2 22 5.1Q23.8 12.4 15 13.6L7.2 21.3A3.3 3.3 0 0 1 2.7 16.5L10.6 8.7Q10.4 5.2 13.5 3.1Z') + pr(5.5, 18.6, 1.15, '~')
  };
  // Vorm van de pin: pad op 36 bij 36 en waar het symbool erin staat.
  var VORM = {
    huis: ['M3.3 14.1 16.55 2.4Q18 1.2 19.45 2.4L32.7 14.1Q33.7 15 33.7 16.5V31.5Q33.7 34.1 31.1 34.1H4.9Q2.3 34.1 2.3 31.5V16.5Q2.3 15 3.3 14.1Z', 'translate(6.4 9.25) scale(.965)'],
    huizen: ['M1.8 11.6Q1.8 10.6 2.7 9.6L8.7 3.5Q9.85 2.25 11.1 3.5L18 10.3 24.9 3.5Q26.15 2.25 27.3 3.5L33.3 9.6Q34.2 10.6 34.2 11.6V30.8Q34.2 33.4 31.6 33.4H4.4Q1.8 33.4 1.8 30.8Z', 'translate(5.7 12.3) scale(1.07)'],
    kraam: ['M6.7 1.8H29.3Q30.6 1.8 31.2 3.1L34.25 10Q34.3 14.5 29.7 12.9V24.4H31.8Q33.4 24.4 33.4 26.1V26.5Q33.4 28 31.8 28H30.5V32.2Q30.5 34 28.6 34H7.4Q5.5 34 5.5 32.2V28H4.2Q2.6 28 2.6 26.5V26.1Q2.6 24.4 4.2 24.4H6.3V12.9Q1.7 14.5 1.75 10L4.8 3.1Q5.4 1.8 6.7 1.8Z', 'translate(7.92 8.32) scale(.84)'],
    schild: ['M5 2.5H31Q33.2 2.5 33.2 4.7V18.2Q33.2 28.5 18 34.1Q2.8 28.5 2.8 18.2V4.7Q2.8 2.5 5 2.5Z', 'translate(6 4)'],
    rond: ['M18 1.65A16.35 16.35 0 1 1 18 34.35A16.35 16.35 0 1 1 18 1.65Z', 'translate(6 6)']
  };
  // Soort pin: [vorm, kleur, kleur van het symbool]. Vorm 'los' = alleen het symbool, met witte rand.
  var PINSOORT = {
    oprit: ['huis', '#F2A830', P_INKT], route: ['huizen', '#E07B39', P_INKT], markt: ['kraam', '#3A6B4A', P_WIT], kerst: ['kraam', '#B4262F', P_WIT],
    beurs: ['rond', '#7A4E8C', P_WIT], winkel: ['schild', '#8A5A2B', P_WIT], weekmarkt: ['kraam', '#1F7A8C', P_WIT], boer: ['schild', '#6F8A2B', P_INKT],
    automaat: ['los', '#6F8A2B'], ruilkast: ['los', '#5562A8'], honing: ['los', '#C97F0A'], repair: ['rond', '#5562A8', P_WIT], oliebol: ['rond', '#C98A3A', P_INKT]
  };
  var pinKlaar = {}, pinNr = 0;
  function pinSvg(soort, naam) {
    var code = soort + '/' + naam, uit = pinKlaar[code];
    if (!uit) {
      var s = PINSOORT[soort], v = VORM[s[0]], teken = SYMBOOL[naam], binnen;
      if (!v) {
        var los = teken.replace(/@/g, s[1]).replace(/~/g, P_WIT);
        binnen = '<g transform="translate(2.4 2.4) scale(1.3)"><g class="yg-rand" stroke="' + P_WIT + '" stroke-width="3.1" stroke-linejoin="round">' + los + '</g>' + los + '</g>';
      } else {
        var olie = soort === 'oliebol', vul = olie ? 'url(#yg-olie-0)' : s[1];
        teken = teken.replace(/@/g, s[2]).replace(/~/g, s[1]);
        if (olie) teken = '<g stroke="#FFF5D9" stroke-width="1.45" stroke-linejoin="round">' + teken + '</g>' + teken;
        binnen = (olie ? '<defs><radialGradient id="yg-olie-0" cx="35%" cy="30%" r="95%"><stop offset=".18" stop-color="#F4D9A0"/><stop offset=".45" stop-color="#C98A3A"/><stop offset="1" stop-color="#8E5520"/></radialGradient></defs>' : '') +
          '<path class="yg-rand" d="' + v[0] + '" fill="none" stroke="' + P_INKT + '" stroke-opacity=".44" stroke-width="3.1" stroke-linejoin="round"/>' +
          '<path d="' + v[0] + '" fill="' + vul + '" stroke="' + P_WIT + '" stroke-width="1.85" stroke-linejoin="round"/><g transform="' + v[1] + '">' + teken + '</g>';
      }
      uit = pinKlaar[code] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" aria-hidden="true">' + binnen + '</svg>';
    }
    // Elk verloop een eigen id: anders verdwijnt de kleur als de eerste pin van de kaart gaat.
    return soort === 'oliebol' ? uit.replace(/yg-olie-0/g, 'yg-olie-' + (++pinNr)) : uit;
  }
  function zoekSymbool(rij, sub, anders) {
    for (var i = 0; i < rij.length; i++) if (sub.indexOf(rij[i][0]) > -1) return rij[i][1];
    return anders;
  }
  var MARKT_SYMBOOL = [['kofferbak', 'auto'], ['kerst', 'boom'], ['boek', 'boeken'], ['antiek', 'vaas'], ['curiosa', 'lamp'], ['brocant', 'lamp'], ['braderie', 'vlaggen'],
    ['vlooien', 'tafel'], ['snuffel', 'tafel'], ['kinder', 'beer'], ['speelgoed', 'beer'], ['vintage', 'bril'], ['kleding', 'shirt'], ['jaarmarkt', 'tent'],
    ['vrijmarkt', 'kroon'], ['konings', 'kroon'], ['kleedjes', 'kroon'], ['streek', 'appel'], ['boeren', 'appel'], ['kunst', 'palet'], ['avond', 'maan'], ['nacht', 'maan'],
    ['overig', 'kaartje'], ['anders', 'kaartje']];
  var BEURS_SYMBOOL = [['kaarten', 'kaarten'], ['platen', 'plaat'], ['speelgoed', 'steentje'], ['kinder', 'romper'], ['modeltrein', 'trein'], ['postzegel', 'zegel'],
    ['strip', 'tekstwolk'], ['hobby', 'schaar'], ['antiek', 'klok'], ['mineralen', 'edelsteen'], ['kleding', 'shirt'], ['game', 'game'], ['verzamel', 'vitrine']];
  var WINKEL_SYMBOOL = { vintage: 'hanger', tweedehands: 'hanger', antiek: 'vaas', boeken: 'boeken', platen: 'plaat', meubels: 'stoel', fietsen: 'fiets', kinder: 'beer', goede_doel: 'hart' };
  // Honing en Repair Café staan klaar voor als we die plekken hebben.
  var PLEK_PIN = { markt: ['weekmarkt', 'mand'], winkel: ['boer', 'schuur'], automaat: ['automaat', 'automaat'], minibieb: ['ruilkast', 'boek'], weggeefkast: ['ruilkast', 'kastje'], honing: ['honing', 'honing'], repair: ['repair', 'sleutel'] };
  function pinKleur(v) { return v.kerst ? 'kerst' : v.soort; }
  function verkoopPin(v) {
    if (v.soort === 'oprit') return pinSvg('oprit', 'bord');
    if (v.soort === 'route') return pinSvg('route', 'route');
    if (v.soort === 'beurs') return pinSvg('beurs', zoekSymbool(BEURS_SYMBOOL, v.sub || '', 'ticket'));
    return v.kerst ? pinSvg('kerst', 'boom') : pinSvg('markt', zoekSymbool(MARKT_SYMBOOL, v.sub || '', 'kraam'));
  }
  // Wat iemand leest bij aanwijzen en wat een schermlezer voorleest.
  function pinTitel(v) { return [v.titel, dagTekst(v), nuBezig(v) ? YG.t('map.now') : '', v.foto ? YG.t('map.poster') : ''].filter(Boolean).join(', '); }
  // Pin-HTML voor vaste plekken; ook gebruikt door de app (app.html).
  function winkelPinHtml(w) { return '<span class="yg-vast yg-vast--winkel">' + pinSvg('winkel', WINKEL_SYMBOOL[w.soort] || 'kringloop') + '</span>'; }
  function plekPinHtml(p, laag) { var k = PLEK_PIN[p.soort] || PLEK_PIN.winkel; return '<span class="yg-vast yg-vast--' + laag + '">' + pinSvg(k[0], k[1]) + '</span>'; }
  function kraamPinHtml() { return '<span class="yg-oliebol">' + pinSvg('oliebol', 'oliebollen') + '</span>'; }

  // Nu bezig (groene stip die pulseert): de verkoper zegt het zelf, of anders
  // is het vandaag en binnen de opgegeven tijden. Zonder tijden zeggen we niets.
  function minuten(t) { return parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10); }
  function nuBezig(v) {
    if (!isVandaag(v)) return false;
    if (LIVE[v.id]) return LIVE[v.id] !== 'gesloten';
    var n = nuMinuten();
    return !!(v.begin && v.eind) && n >= minuten(v.begin) && n < minuten(v.eind);
  }
  var AFFICHE = '<svg class="yg-kpin__affiche" viewBox="0 0 14 16" aria-hidden="true"><g transform="rotate(7 7 8)"><rect x="1.8" y="1.6" width="10.4" height="12.8" rx="1.2" fill="#fff" stroke="#1E2922" stroke-width="1.3"/><rect x="3.7" y="3.5" width="6.6" height="5" rx=".5" fill="#E07B39"/><path d="M4.2 10.4H9.8M4.2 12.3H7.8" stroke="#1E2922" stroke-width="1.1" stroke-linecap="round"/></g></svg>';
  function verkoopPinHtml(v, klein, gekozen, tijd, kant) {
    return '<span class="yg-kpin yg-kpin--' + pinKleur(v) + (klein ? ' yg-kpin--klein' : '') + (gekozen ? ' is-selected' : '') + '"' + grootAttr(v) + '>' + verkoopPin(v) +
      (v.foto ? AFFICHE : '') + (nuBezig(v) ? '<i class="yg-kpin__nu"></i>' : '') +
      (tijd ? '<span class="yg-kpin__tijd yg-kpin__tijd--' + kant + ' yg-num">' + esc(tijd) + '</span>' : '') + '</span>';
  }

  // Tekening in plaats van een foto: een klein (i) op het beeld, met uitleg en de
  // weg naar een eigen foto (site.js, sfeerInfo). Staat naast de link, niet erin.
  function sfeerKnop(v) {
    return '<span class="yg-infohoek"><button type="button" class="yg-info" data-info="verkoop" data-id="' + esc(v.id) + '" data-soort="' + v.soort + '" aria-expanded="false" aria-label="' + esc(YG.t('sf.knop')) + '"></button></span>';
  }

  function kaartje(v) {
    var li = document.createElement('li');
    li.innerHTML = '<a class="yg-item" href="' + link(v) + '" data-id="' + esc(v.id) + '"' + grootAttr(v) + '>' +
      '<span class="yg-item__img">' + beeldHtml(v) + '</span>' +
      '<span class="yg-item__txt">' +
        '<span class="yg-item__day yg-item__day--' + v.soort + '">' + esc(dagTekst(v)) + '</span>' +
        '<strong>' + esc(v.titel) + '</strong>' +
        '<span class="yg-meta">' + esc([v.plaats, v.km != null ? Math.round(v.km) + ' ' + YG.t('unit.km') : ''].filter(Boolean).join(', ')) +
          (v.locatie ? ' <span class="yg-lt yg-lt--' + v.locatie + '">' + esc(locatieTekst(v)) + '</span>' : '') + '</span>' + livePlek(v) +
      '</span></a>' + (v.foto ? '' : sfeerKnop(v));
    return li;
  }

  // In welk land ligt een punt? De lijst van verkopen geeft geen land mee, dus we
  // rekenen het uit met een grove grens (op 1 à 2 km). Gecontroleerd met
  // 1.750 bekende verkopen en winkels, ook langs de grens (31 dec 2026).
  // GRENS: per breedtegraad de westkant van Duitsland; in het grensgebied telt twijfel als Nederland.
  var GRENS = [[47.3, 7.6], [48, 7.58], [48.6, 7.82], [48.97, 8.22], [49.05, 7.9], [49.15, 7.1], [49.2, 6.85], [49.47, 6.38], [49.8, 6.5], [50.13, 6.13], [50.3, 6.42],
    [50.75, 6.05], [50.9, 6.1], [51.0, 6.02], [51.2, 6.17], [51.35, 6.23], [51.5, 6.24], [51.7, 6.1], [51.77, 6.18],
    [51.8, 6.3], [51.86, 6.52], [51.97, 6.84], [52.2, 7.08], [52.45, 7.08], [52.7, 7.1], [53.0, 7.22], [53.6, 7.25]];
  function inDuitsland(v) {
    if (v.lat < GRENS[0][0]) return false;
    for (var i = 1; i < GRENS.length; i++) {
      var a = GRENS[i - 1], b = GRENS[i];
      if (v.lat <= b[0]) return v.lng > (b[0] > 50.3 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * (v.lat - a[0]) / (b[0] - a[0])) + 0.03;
    }
    return v.lng > GRENS[GRENS.length - 1][1] + 0.03;
  }
  var BELGIE = [51.5,3.2, 51.375,3.36, 51.29,3.38, 51.235,3.44, 51.235,3.5, 51.285,3.58, 51.29,3.66, 51.265,3.76, 51.213,3.785, 51.212,3.88, 51.225,3.93, 51.222,4, 51.245,4.07,
    51.275,4.13, 51.29,4.17, 51.36,4.23, 51.375,4.26, 51.376,4.38, 51.42,4.39, 51.425,4.42, 51.475,4.41, 51.478,4.53, 51.43,4.54, 51.415,4.63, 51.432,4.67, 51.44,4.77, 51.505,4.78, 51.48,4.84, 51.42,4.86,
    51.42,4.95, 51.43,5, 51.485,5.03, 51.47,5.08, 51.39,5.11, 51.32,5.13, 51.31,5.2, 51.265,5.24, 51.26,5.33, 51.275,5.42, 51.28,5.49, 51.265,5.55, 51.22,5.56, 51.185,5.66, 51.18,5.74,
    51.165,5.83, 51.12,5.83, 51.09,5.805, 51.03,5.765, 50.96,5.74, 50.92,5.72, 50.89,5.69, 50.87,5.67, 50.845,5.645, 50.8,5.69, 50.766,5.695, 50.766,5.78, 50.765,5.87, 50.755,6.02,
    50.72,6.04, 50.69,6.13, 50.62,6.2, 50.5,6.2, 50.45,6.37, 50.32,6.4, 50.13,6.14, 50.17,6.02, 49.97,5.77, 49.8,5.75, 49.7,5.87, 49.54,5.85, 49.53,5.8, 49.5,5.47, 49.6,5.3, 49.69,5.1, 49.77,4.86,
    49.95,4.85, 50.16,4.88, 50.15,4.8, 49.98,4.68, 49.94,4.45, 49.96,4.15, 50.13,4.13, 50.27,4.13, 50.34,3.73, 50.47,3.62, 50.5,3.45, 50.52,3.3, 50.61,3.22, 50.7,3.19, 50.76,3.17, 50.787,3.13, 50.76,3.04, 50.7,2.93,
    50.71,2.86, 50.78,2.72, 50.81,2.63, 50.95,2.61, 51.02,2.56, 51.09,2.54, 51.2,2.5];
  function landVan(v) {
    if (inDuitsland(v)) return 'de';
    var in_ = false, b = BELGIE;
    for (var i = 0, j = b.length - 2; i < b.length; j = i, i += 2) {
      if ((b[i] > v.lat) !== (b[j] > v.lat) && v.lng < (b[j + 1] - b[i + 1]) * (v.lat - b[i]) / (b[j] - b[i]) + b[i + 1]) in_ = !in_;
    }
    return in_ ? 'be' : v.lat < 50.745 || (v.lat < 51.1 && v.lng < 2.65) ? 'fr' : 'nl';
  }

  // ── Route (site/route.js) en kringloopwinkels ─────────────────────────
  var WINKEL_TEKST = { kringloop: 'shop.thrift', tweedehands: 'shop.secondhand', antiek: 'shop.antique', goede_doel: 'shop.charity',
    vintage: 'shop.vintage', boeken: 'shop.books', platen: 'shop.records', meubels: 'shop.furniture', kinder: 'shop.kids', fietsen: 'shop.bikes' };
  function winkelSoort(w) { return YG.t(WINKEL_TEKST[w.soort] || 'shop.secondhand'); }
  function stopVan(v) {
    return { id: v.id, titel: v.titel, soort: v.soort === 'beurs' ? 'markt' : v.soort, lat: v.lat, lng: v.lng, plaats: v.plaats, sub: dagTekst(v), benadering: !!v.benadering,
      van: v.van, tot: v.tot, begin: v.begin || null, eind: v.eind || null };
  }
  // Sfeerbeeld van een vaste plek (site/img/sfeer/plek-*.svg, build/sfeer-plekken.py).
  var PLEK_BEELD = { markt: 'weekmarkt', winkel: 'boer', automaat: 'automaat', minibieb: 'minibieb', weggeefkast: 'weggeefkast' };
  var VINTAGE = { tweedehands: 1, vintage: 1, antiek: 1, platen: 1, boeken: 1 };
  function plekBeeld(soort, isWinkel) {
    var n = soort === 'kraam' ? 'oliebollen' : isWinkel ? (VINTAGE[soort] ? 'vintage' : 'kringloop') : (PLEK_BEELD[soort] || 'kringloop');
    return '/site/img/sfeer/plek-' + n + '.svg';
  }
  function stopWinkel(w) {
    return { id: w.id, titel: w.naam || winkelSoort(w), soort: 'winkel', lat: w.lat, lng: w.lng, plaats: w.plaats, sub: winkelSoort(w), benadering: false,
      tijden: w.tijden || null, beeld: plekBeeld(w.soort, true) };
  }
  function routeKnop(stop) { return window.YGRoute ? window.YGRoute.knop(stop) : ''; }
  function winkelPopupHtml(w) {
    var tijden = openingstijden(w.tijden);
    var route = 'https://www.google.com/maps/dir/?api=1&destination=' + w.lat.toFixed(5) + ',' + w.lng.toFixed(5);
    return '<div data-mo="' + esc(w.id) + '">' + '<span class="yg-badge yg-badge--shop">' + esc(winkelSoort(w)) + '</span>' +
      '<h3>' + esc(w.naam || winkelSoort(w)) + '</h3>' +
      '<p>' + esc([w.adres, w.plaats].filter(Boolean).join(', ')) + (tijden ? '<br>' + esc(YG.t('shop.hours')) + ': ' + esc(tijden) : '') +
      (w.website && /^https?:\/\//.test(w.website) ? '<br><a href="' + esc(w.website) + '" target="_blank" rel="noopener nofollow">' + esc(YG.t('shop.site')) + '</a>' : '') + '</p>' +
      '<div class="yg-btns">' + bekijkKnop(winkelLink(w)) + routeKnop(stopWinkel(w)) +
      '<a class="yg-btn yg-btn--outline" href="' + route + '" target="_blank" rel="noopener">' + esc(YG.t('act.route')) + '</a></div></div>';
  }

  function afstand(a, b) {
    var r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 12742 * Math.asin(Math.sqrt(h));
  }

  // Kaartje: "za 9:00", "za en zo 9:00", "zo 10:00". Met datum (periode "alles"): "za 31 okt".
  function label(v, metDatum) {
    if (metDatum) return new Date(v.dagen[0] + 'T12:00:00Z').toLocaleDateString(taal() === 'nl' ? 'nl-NL' : taal(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
    var d = v.dagen.length === 2 && plus(v.dagen[0], 1) === v.dagen[1]
      ? dagKort(v.dagen[0]) + ' ' + YG.t('time.and') + ' ' + dagKort(v.dagen[1])
      : v.dagen.length > 2 ? dagKort(v.dagen[0]) + '–' + dagKort(v.dagen[v.dagen.length - 1]) : dagKort(v.dagen[0]);
    return v.begin ? d + ' ' + uur(v.begin) : d;
  }
  // Op de kaart zo kort mogelijk: "za 9:00", "za/zo 9:00". Nu bezig: "tot 16:00".
  function kortLabel(v, metDatum) {
    if (nuBezig(v) && v.eind) return YG.t('map.until', { t: uur(v.eind) });
    if (metDatum) return label(v, true);
    var d = dagKort(v.dagen[0]);
    if (v.dagen.length > 1) d += (v.dagen.length === 2 ? '/' : '–') + dagKort(v.dagen[v.dagen.length - 1]);
    return v.begin ? d + ' ' + uur(v.begin) : d;
  }
  var meetvlak = null;
  function tekstBreed(t) {
    if (!meetvlak) { meetvlak = document.createElement('canvas').getContext('2d'); meetvlak.font = '600 12px Geologica, sans-serif'; }
    return Math.ceil(meetvlak.measureText(t).width) + 12;
  }
  function tijden(v) { return v.begin ? uur(v.begin) + (v.eind ? ' ' + YG.t('time.until') + ' ' + uur(v.eind) : '') : ''; }

  // ── Plaats zoeken: PDOK voor NL (zoals de app), Nominatim voor BE ─────
  // Volgorde: eerst plaatsen uit de verkopen zelf (direct, geen netwerk), dan PDOK,
  // dan Nominatim. PDOK weigerde op 21 okt 2026 verzoeken mét Origin-header (502).
  function zoekPlaats(tekst, verkopen) {
    var q = String(tekst || '').trim();
    if (!q) return Promise.resolve(null);
    var norm = function (x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); };
    var raak = (verkopen || []).filter(function (v) { return norm(v.plaats) === norm(q); });
    if (raak.length) {
      var lat = 0, lng = 0;
      raak.forEach(function (v) { lat += v.lat; lng += v.lng; });
      return Promise.resolve({ naam: raak[0].plaats, lat: lat / raak.length, lng: lng / raak.length });
    }
    var pdok = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=' + encodeURIComponent(q) + '&fq=type:(woonplaats%20OR%20postcode%20OR%20gemeente)&bq=type:woonplaats%5E2&rows=1&fl=weergavenaam,centroide_ll,woonplaatsnaam,type';
    var nominatim = function () {
      return fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=nl,be,de&q=' + encodeURIComponent(q))
        .then(function (r) { if (!r.ok) throw new Error('nominatim ' + r.status); return r.json(); })
        .then(function (a) { return a && a[0] ? { naam: a[0].display_name.split(',')[0], lat: parseFloat(a[0].lat), lng: parseFloat(a[0].lon) } : null; });
    };
    return fetch(pdok).then(function (r) { if (!r.ok) throw new Error('pdok ' + r.status); return r.json(); }).then(function (j) {
      var d = j && j.response && j.response.docs && j.response.docs[0];
      var m = d && /POINT\(([-\d.]+) ([-\d.]+)\)/.exec(d.centroide_ll);
      // PDOK kent alleen Nederland en geeft altijd iets terug ('Gent' wordt 'Sas van Gent'):
      // alleen aannemen als de naam met de zoekterm begint of als het een postcode is.
      var naam = d && (d.woonplaatsnaam || d.weergavenaam.split(',')[0]).replace(/^Gemeente /, '');
      if (m && (d.type === 'postcode' || norm(naam).indexOf(norm(q)) === 0)) return { naam: naam, lat: parseFloat(m[2]), lng: parseFloat(m[1]) };
      return nominatim();
    }).catch(function () { return nominatim().catch(function () { return null; }); });
  }

  // Plaats onthouden staat standaard aan; wie het uitzet, krijgt bij een
  // volgend bezoek weer alle verkopen (yg-plek-vergeet).
  function onthoudPlek(aan) {
    if (aan === undefined) return opslag(function () { return localStorage.getItem('yg-plek-vergeet') !== '1'; }) !== false;
    opslag(function () { if (aan) localStorage.removeItem('yg-plek-vergeet'); else { localStorage.setItem('yg-plek-vergeet', '1'); localStorage.removeItem('yg-plek'); } });
  }
  function bewaarPlek(p) { if (onthoudPlek()) opslag(function () { localStorage.setItem('yg-plek', JSON.stringify(p)); }); }
  function vergeetPlek() { opslag(function () { localStorage.removeItem('yg-plek'); }); }
  function bewaardePlek() { return opslag(function () { return JSON.parse(localStorage.getItem('yg-plek')); }); }

  // ── Kaart ────────────────────────────────────────────────────────────
  function maakKaart(el, opties) {
    opties = opties || {};
    var stil = !!opties.stil;
    var map = L.map(el, {
      zoomControl: false, attributionControl: true,
      dragging: !stil, scrollWheelZoom: !stil, touchZoom: !stil, doubleClickZoom: !stil, boxZoom: !stil, keyboard: !stil
    });
    // 's Nachts de donkere kaart van CARTO (site/thema.js); in de app altijd de lichte.
    function tegels() { return 'https://basemaps.cartocdn.com/rastertiles/' + (window.YGThema && window.YGThema.nacht() ? 'dark_all' : 'voyager') + '/{z}/{x}/{y}{r}.png?key=' + CARTO_KEY; }
    var ondergrond = L.tileLayer(tegels(), {
      maxZoom: 19, detectRetina: true,
      attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'
    }).addTo(map);
    document.addEventListener('yg-thema', function () { ondergrond.setUrl(tegels()); });
    map.attributionControl.setPrefix(false);
    // Safari: soms is site.css nog niet toegepast als de kaart start. Leaflet meet
    // dan 0 hoog, toont geen tegels en telt 0 verkopen. Opnieuw meten zodra het vak
    // van maat verandert (ook bij draaien van de telefoon).
    if (window.ResizeObserver) new ResizeObserver(function () { map.invalidateSize(); }).observe(el);

    var laag = L.layerGroup().addTo(map);
    var markers = {};
    var state = { lijst: [], winkels: [], kramen: [], plekken: { weekmarkt: [], boer: [], ruilkast: [] }, midden: null, gekozen: null, metDatum: false };
    // Meten (ANALYTICS.md): pin onthouden bij welk object hij hoort, klik tellen.
    function meetPin(m, id) { if (opties.stil) return; m._mo = id; m.on('click', function () { YG.meet('map_pin_click', id); }); }
    if (!opties.stil) YG.meetKaart(map);
    var RUILKAST_ZOOM = 13;   // minibiebs en weggeefkastjes pas vanaf hier (spelregel 2)
    var groepen = null, groepenVan = null, versie = 0;

    // Ver uitgezoomd (zoals de app): verkopen dicht bij elkaar worden één
    // bolletje met het aantal; een losse verkoop is een kleine pin. Elke soort heeft
    // eigen bolletjes in eigen kleur, zodat garagesales niet in het groen van de
    // markten verdwijnen. Klik op een bolletje zoomt in; vanaf GROEP_TOT_ZOOM
    // staan alle pins los.
    function groepIcoon(soort) {
      return function (cluster) {
        // Winkels kleiner: verkopen blijven het opvallendst.
        var n = cluster.getChildCount(), d = (soort === 'winkel' || soort === 'oliebol' || soort === 'weekmarkt' || soort === 'boer') ? (n < 10 ? 24 : n < 50 ? 28 : 32) : n < 10 ? 34 : n < 50 ? 40 : 48;
        return L.divIcon({ className: 'yg-pin', iconSize: [0, 0],
          html: '<span class="yg-groep yg-groep--' + soort + '" style="width:' + d + 'px;height:' + d + 'px;margin:-' + d / 2 + 'px 0 0 -' + d / 2 + 'px">' + n + '</span>' });
      };
    }
    function nieuweGroep(soort) {
      return L.markerClusterGroup({
        disableClusteringAtZoom: GROEP_TOT_ZOOM, maxClusterRadius: soort === 'markt' || soort === 'kerst' ? 55 : 45, chunkedLoading: true,
        showCoverageOnHover: false, spiderfyOnMaxZoom: false, zoomToBoundsOnClick: true, removeOutsideVisibleBounds: true,
        iconCreateFunction: groepIcoon(soort)
      });
    }
    function tekenGroepen() {
      if (groepen && groepenVan === versie) return;
      weg();
      groepen = { winkel: nieuweGroep('winkel'), boer: nieuweGroep('boer'), weekmarkt: nieuweGroep('weekmarkt'), oliebol: nieuweGroep('oliebol'), markt: nieuweGroep('markt'), kerst: nieuweGroep('kerst'), beurs: nieuweGroep('beurs'), route: nieuweGroep('route'), oprit: nieuweGroep('oprit') };
      state.lijst.forEach(function (v) {
        var m = L.marker([v.lat, v.lng], {
          icon: L.divIcon({ className: 'yg-pin', html: verkoopPinHtml(v, true, state.gekozen === v.id), iconSize: [0, 0] }),
          title: pinTitel(v), keyboard: true, riseOnHover: true
        });
        meetPin(m, v.id);
        m.on('click', function () { if (opties.opKlik) opties.opKlik(v); });
        groepen[v.kerst ? 'kerst' : v.soort].addLayer(m);
      });
      state.winkels.forEach(function (w) { groepen.winkel.addLayer(winkelPin(w)); });
      state.kramen.forEach(function (k) { groepen.oliebol.addLayer(kraamPin(k)); });
      state.plekken.weekmarkt.forEach(function (p) { groepen.weekmarkt.addLayer(plekPin(p, 'weekmarkt')); });
      state.plekken.boer.forEach(function (p) { groepen.boer.addLayer(plekPin(p, 'boer')); });
      // Volgorde = welke bovenop ligt: garagesales boven, vaste plekken onder.
      ['winkel', 'boer', 'weekmarkt', 'oliebol', 'markt', 'kerst', 'beurs', 'route', 'oprit'].forEach(function (k) {
        map.addLayer(groepen[k]);
        groepen[k].on('clusterclick', function () { YG.meet('map_cluster_click', null, { soort: k }); });
      });
      groepenVan = versie;
    }
    function weg() { if (groepen) { Object.keys(groepen).forEach(function (k) { map.removeLayer(groepen[k]); }); groepen = null; groepenVan = null; } }

    // Kringloopwinkel: bruin schild.
    function winkelPin(w) {
      var m = L.marker([w.lat, w.lng], {
        icon: L.divIcon({ className: 'yg-pin', html: winkelPinHtml(w), iconSize: [0, 0] }),
        title: w.naam || '', keyboard: true, zIndexOffset: -100
      });
      meetPin(m, w.id);
      m.on('click', function () { if (opties.opWinkel) opties.opWinkel(w); });
      return m;
    }

    // Vaste plek (weekmarkt, boer, ruilkast): eigen vorm en kleur, onder de verkopen.
    function plekPin(p, laag) {
      var m = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: 'yg-pin', html: plekPinHtml(p, laag), iconSize: [0, 0] }),
        title: plekTitel(p), keyboard: true, zIndexOffset: laag === 'ruilkast' ? -150 : -120
      });
      meetPin(m, p.id);
      m.on('click', function () { if (opties.opPlek) opties.opPlek(p); });
      return m;
    }

    // Oliebollenkraam: ronde goudbruine pin met een schaal bollen.
    function kraamPin(k) {
      var m = L.marker([k.lat, k.lng], {
        icon: L.divIcon({ className: 'yg-pin', html: kraamPinHtml(), iconSize: [0, 0] }),
        title: kraamTitel(k), keyboard: true, zIndexOffset: -50
      });
      meetPin(m, k.id);
      m.on('click', function () { if (opties.opKraam) opties.opKraam(k); });
      return m;
    }

    function prioriteit(a, b) {
      if (state.gekozen === a.id) return -1;
      if (state.gekozen === b.id) return 1;
      if (nuBezig(a) !== nuBezig(b)) return nuBezig(a) ? -1 : 1;
      if (opties.voorrang && a.soort !== b.soort) return VOLGORDE[a.soort] - VOLGORDE[b.soort];
      if (state.midden) return afstand(state.midden, a) - afstand(state.midden, b);
      return (a.dagen[0] + (a.begin || '')).localeCompare(b.dagen[0] + (b.begin || ''));
    }

    // Begint of stopt er iets, dan komt of gaat de groene stip vanzelf.
    var bezig = '';
    function wieBezig() { return state.lijst.filter(nuBezig).map(function (v) { return v.id; }).join(); }
    function ververs() { var nu = wieBezig(); if (nu === bezig || !map._loaded) return; bezig = nu; versie++; teken(); }
    document.addEventListener('yg-live', ververs);
    setInterval(function () { if (!document.hidden) ververs(); }, 60000);

    var verborgen = false;   // Mijn route: alleen de stops, de rest even weg
    function teken() {
      laag.clearLayers(); markers = {};
      if (verborgen) { weg(); return; }
      var groeperen = window.L.markerClusterGroup && !opties.stil && map.getZoom() < GROEP_TOT_ZOOM;
      if (groeperen) tekenGroepen(); else weg();
      var grens = map.getBounds().pad(0.15);
      var bezet = [];
      var zichtbaar = groeperen ? [] : state.lijst.filter(function (v) { return grens.contains([v.lat, v.lng]); }).sort(prioriteit);
      if (!groeperen) state.winkels.forEach(function (w) { if (grens.contains([w.lat, w.lng])) winkelPin(w).addTo(laag); });
      if (!groeperen) state.kramen.forEach(function (k) { if (grens.contains([k.lat, k.lng])) kraamPin(k).addTo(laag); });
      if (!groeperen) ['boer', 'weekmarkt'].forEach(function (l) { state.plekken[l].forEach(function (p) { if (grens.contains([p.lat, p.lng])) plekPin(p, l).addTo(laag); }); });
      if (!opties.stil && map.getZoom() >= RUILKAST_ZOOM) state.plekken.ruilkast.forEach(function (p) { if (grens.contains([p.lat, p.lng])) plekPin(p, 'ruilkast').addTo(laag); });
      var maxKaartjes = opties.maxKaartjes || 40;
      // Eerst de pins (de belangrijkste groot), dan pas de tijden op de plekken die overblijven.
      function raakt(x) { return bezet.some(function (b) { return x[0] < b[2] && x[2] > b[0] && x[1] < b[3] && x[3] > b[1]; }); }
      function vak(p, r) { return [p.x - r, p.y - r, p.x + r, p.y + r]; }
      if (!groeperen) state.winkels.concat(state.kramen, state.plekken.boer, state.plekken.weekmarkt).forEach(function (x) { if (grens.contains([x.lat, x.lng])) bezet.push(vak(map.latLngToContainerPoint([x.lat, x.lng]), 12)); });
      var groot = [];
      var plaats = zichtbaar.map(function (v) {
        var p = map.latLngToContainerPoint([v.lat, v.lng]);
        var klein = state.gekozen !== v.id && groot.some(function (g) { return Math.abs(g.x - p.x) < 26 && Math.abs(g.y - p.y) < 26; });
        if (!klein) groot.push(p);
        bezet.push(vak(p, klein ? 12 : 18));
        return { p: p, r: klein ? 12 : 18, klein: klein };
      });
      zichtbaar.forEach(function (v, i) {
        var q = plaats[i], p = q.p, tekst = '', kant = '';
        if (i < maxKaartjes && !q.klein) {
          var t = kortLabel(v, state.metDatum), w = tekstBreed(t), r = q.r + 2;
          var kanten = { rechts: [p.x + r, p.y - 9, p.x + r + w, p.y + 9], links: [p.x - r - w, p.y - 9, p.x - r, p.y + 9], onder: [p.x - w / 2, p.y + r, p.x + w / 2, p.y + r + 18] };
          Object.keys(kanten).some(function (n) { if (raakt(kanten[n])) return false; kant = n; tekst = t; bezet.push(kanten[n]); return true; });
        }
        var gekozen = state.gekozen === v.id;
        var m = L.marker([v.lat, v.lng], {
          icon: L.divIcon({ className: 'yg-pin', html: verkoopPinHtml(v, q.klein, gekozen, tekst, kant), iconSize: [0, 0] }),
          keyboard: true, title: pinTitel(v), riseOnHover: true, zIndexOffset: gekozen ? 1000 : 500 - i
        });
        meetPin(m, v.id);
        m.on('click', function () { if (opties.opKlik) opties.opKlik(v); });
        m.on('mouseover', function () { if (opties.opWijs) opties.opWijs(v.id, true); });
        m.on('mouseout', function () { if (opties.opWijs) opties.opWijs(v.id, false); });
        m.addTo(laag);
        markers[v.id] = m;
      });
      tekenMidden();
      if (opties.naTekenen) {
        var b = map.getBounds();
        opties.naTekenen(groeperen ? state.lijst.filter(function (v) { return b.contains([v.lat, v.lng]); }) : zichtbaar);
      }
    }

    function tekenMidden() {
      if (!state.midden || opties.toonMidden === false) return;
      L.marker([state.midden.lat, state.midden.lng], {
        icon: L.divIcon({ className: 'yg-pin', html: '<span class="yg-me" aria-hidden="true"></span>', iconSize: [0, 0] }),
        interactive: false, zIndexOffset: 2000
      }).addTo(laag);
    }

    map.on('moveend', function () { if (state.lijst.length || state.winkels.length || state.kramen.length || state.plekken.weekmarkt.length || state.plekken.boer.length || state.plekken.ruilkast.length) teken(); });

    return {
      map: map,
      zet: function (lijst, midden, extra) {
        state.lijst = lijst; bezig = wieBezig(); state.midden = midden || null; state.metDatum = !!(extra && extra.metDatum); versie++;
        if (map._loaded) teken();
      },
      kies: function (id) { state.gekozen = id; teken(); },
      winkels: function (lijst) { state.winkels = lijst || []; versie++; if (map._loaded) teken(); },
      kramen: function (lijst) { state.kramen = lijst || []; versie++; if (map._loaded) teken(); },
      plekken: function (laag, lijst) { state.plekken[laag] = lijst || []; versie++; if (map._loaded) teken(); },
      licht: function (id, aan) {
        var e = markers[id] && markers[id].getElement();
        if (e && e.firstChild) e.firstChild.classList.toggle('is-selected', aan || state.gekozen === id);
      },
      verberg: function (aan) { verborgen = !!aan; if (map._loaded) teken(); },
      teken: teken
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Zoekopdracht meten: aantal verkopen binnen 25 km en het gebied in een vak
  // van een halve graad. De zoektekst zelf gaat nooit mee.
  function meetZoek(p, verkopen) {
    if (!p) { YG.meet('search_performed', null, { resultaat: 'onbekend' }); return; }
    var n = (verkopen || []).filter(function (v) { return afstand(p, v) <= 25; }).length;
    var vak = function (x) { return (Math.floor(x * 2) / 2).toFixed(1); };
    YG.meet('search_performed', null, { resultaat: !n ? '0' : n < 6 ? '1-5' : n < 21 ? '6-20' : '21+', regio: vak(p.lat) + ',' + vak(p.lng) });
  }

  // ── Foto of affiche groot tonen bij hoveren ─────────────────────────
  // Alleen met een muis: na een halve seconde stil op een kaartje, pin of
  // label met een echte foto (data-groot) verschijnt hij groot ernaast. Weg bij
  // verlaten, scrollen, klikken of een toets. Op touch doet dit niets.
  (function () {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var el = null, timer = null, huidig = null;
    function verberg() {
      clearTimeout(timer);
      huidig = null;
      if (el) el.classList.remove('is-open');
    }
    function plaats(r) {
      var m = 16, w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      var x = r.right + m;
      if (x + w > vw - m) x = r.left - m - w;
      if (x < m) x = Math.max(m, (vw - w) / 2);
      var y = Math.min(Math.max(m, r.top + r.height / 2 - h / 2), vh - h - m);
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(Math.max(m, y)) + 'px';
    }
    function toon(a) {
      if (!el) {
        el = document.createElement('div');
        el.className = 'yg-groot';
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = '<img alt="">';
        document.body.appendChild(el);
      }
      var img = el.firstChild;
      img.onload = function () {
        if (huidig !== a) return;
        plaats(a.getBoundingClientRect());
        el.classList.add('is-open');
      };
      if (img.getAttribute('src') === a.getAttribute('data-groot') && img.complete && img.naturalWidth) img.onload();
      else img.src = a.getAttribute('data-groot');
    }
    document.addEventListener('mouseover', function (e) {
      var a = e.target.closest ? e.target.closest('[data-groot]') : null;
      if (a === huidig) return;
      verberg();
      if (!a) return;
      huidig = a;
      timer = setTimeout(function () { if (huidig === a) toon(a); }, 500);
    });
    window.addEventListener('scroll', verberg, { passive: true, capture: true });
    window.addEventListener('wheel', verberg, { passive: true, capture: true });   // inzoomen: Leaflet stopt de wheel-event zelf
    document.addEventListener('mousedown', verberg);
    document.addEventListener('keydown', verberg);
  })();

  window.YGKaart = { pinSvg: pinSvg, AFFICHE: AFFICHE, kraamPinHtml: kraamPinHtml, nuBezig: nuBezig, bordje: bordje, naarSite: naarSite, bordjes: bordjes, haalLijst: haalLijst, haalPas: haalPas,
    laad: laad, locaties: locaties, locatieTekst: locatieTekst, periode: periode, inPeriode: inPeriode, voegSamen: voegSamen, afstand: afstand,
    label: label, tijden: tijden, dagKort: dagKort, dagLang: dagLang, vandaagISO: vandaagISO, nuMinuten: nuMinuten,
    detail: detail, winkels: winkels, kramen: kramen, plekken: plekken, plekPopupHtml: plekPopupHtml, plekTitel: plekTitel,
    plekSoort: plekSoort, plekBeeld: plekBeeld, plekLaag: plekLaag, plekLink: plekLink, winkelLink: winkelLink, marktdagenTekst: marktdagenTekst, aanbodTekst: aanbodTekst, winkelSoort: winkelSoort, isVintage: function (w) { return !!VINTAGE[w.soort]; }, stopKraam: stopKraam, liveStart: liveStart, liveVan: liveVan, liveTekst: liveTekst, livePlek: livePlek, liveVul: liveVul, isVandaag: isVandaag, stopPlek: stopPlek, vandaagMarkt: vandaagMarkt, kraamPopupHtml: kraamPopupHtml, kraamPeriode: kraamPeriode, kraamTitel: kraamTitel, kraamNu: kraamNu, stopVan: stopVan, stopWinkel: stopWinkel, routeKnop: routeKnop, winkelPopupHtml: winkelPopupHtml, winkelPinHtml: winkelPinHtml, plekPinHtml: plekPinHtml, openingstijden: openingstijden, landVan: landVan, kaartje: kaartje, beeldHtml: beeldHtml, dagTekst: dagTekst, soortTekst: soortTekst, link: link, plus: plus, beeld: beeld, VOLGORDE: VOLGORDE, zoekPlaats: zoekPlaats, meetZoek: meetZoek, bewaarPlek: bewaarPlek, bewaardePlek: bewaardePlek, vergeetPlek: vergeetPlek, onthoudPlek: onthoudPlek, maakKaart: maakKaart, esc: esc,
    NL_MIDDEN: NL_MIDDEN, SUPABASE_URL: SUPABASE_URL, SUPABASE_ANON_KEY: SUPABASE_ANON_KEY
  };
})();
