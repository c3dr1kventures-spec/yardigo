// ═══════════════════════════════════════════════════════════════════════
// YardiGo website: verkopen ophalen en tonen op de kaart.
//
// Data: dezelfde RPC als de app (get_listings_map), met dezelfde
// privacyregels; geen eigen query's op tabellen. Type-indeling gelijk aan
// mapSupabaseToSale in index.html: markt (evenement), route (buurt),
// oprit (particulier).
// Kaart: Leaflet met de CARTO-tegels van de app. Verkopen staan er als
// prijskaartje met dag en tijd; raken twee kaartjes elkaar, dan wordt de
// minst belangrijke een stip (zoals Airbnb). Belangrijk = dichtbij het
// gekozen punt, daarna het vroegst.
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
      sub: (item.category === 'kofferbakverkoop' ? 'kofferbak ' : '') + String(item.event_subtype || '').toLowerCase(),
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
    if (!v.foto) html += '<span class="yg-sfeer">' + esc(YG.t('img.stock')) + '</span>';
    if (v.fotos > 1) html += '<span class="yg-item__n yg-num">' + esc(YG.t('home.photos', { n: v.fotos })) + '</span>';
    return html;
  }

  // Pins, labels en kaartjes met een echte foto: groot tonen bij hoveren (zie onder).
  function grootAttr(v) { return v.foto ? ' data-groot="' + esc(v.foto) + '"' : ''; }

  // Kleine lijnicoontjes op de pins: welke soort verkoop of plek het is.
  // Markticonen zijn dezelfde tekeningen als YG_KIND_ICON_PATHS in app.html.
  var ICOON = {
    huis: '<path d="M3 11 L12 4 L21 11 V20 H3 Z"/>',
    route: '<circle cx="5.5" cy="5.5" r="2.3"/><circle cx="18.5" cy="18.5" r="2.3"/><path d="M8 5.5h7.5a3.25 3.25 0 0 1 0 6.5h-7a3.25 3.25 0 0 0 0 6.5H16"/>',
    kraam: '<path d="M3.5 9.5 5.5 4h13l2 5.5"/><path d="M3.5 9.5c0 1.5 1.1 2.6 2.5 2.6s2.5-1.1 2.5-2.6c0 1.5 1.1 2.6 2.5 2.6h2c1.4 0 2.5-1.1 2.5-2.6 0 1.5 1.1 2.6 2.5 2.6s2.5-1.1 2.5-2.6"/><path d="M5.5 12.1V20M18.5 12.1V20M4 20h16"/>',
    boek: '<path d="M3.5 5.5c2.8-1.4 5.8-1.2 8.5.8 2.7-2 5.7-2.2 8.5-.8v13c-2.8-1.4-5.8-1.2-8.5.8-2.7-2-5.7-2.2-8.5-.8z"/><path d="M12 6.3v13"/>',
    boom: '<path d="M12 3l4.5 5.5h-2.7l3.7 4.7h-2.7L19 18H5l4.2-4.8H6.5l3.7-4.7H7.5z"/><path d="M12 18v3"/>',
    auto: '<path d="M3 16.5V13l1.8-4.5h9.4l3.8 4H21v4"/><path d="M3 16.5h1.8M9.2 16.5h5.6M19.2 16.5H21"/><circle cx="7" cy="16.8" r="2"/><circle cx="17" cy="16.8" r="2"/>',
    vaas: '<path d="M9 3.5h6M10 3.5v2.8C7.6 7.6 6.5 9.8 6.5 12.6c0 4.2 2.4 7.9 5.5 7.9s5.5-3.7 5.5-7.9c0-2.8-1.1-5-3.5-6.3V3.5"/>',
    vlag: '<path d="M2.5 5.5c6 3.6 13 3.6 19 0"/><path d="M5 6.9l1.4 5.3 2.1-4.4M10.6 8.2l1.4 5.3 1.4-5.3M15.5 7.8l2.1 4.4L19 6.9"/><path d="M4 20h16M7 20v-3M17 20v-3"/>',
    beer: '<circle cx="12" cy="13.5" r="6.2"/><circle cx="6.6" cy="6.8" r="2.2"/><circle cx="17.4" cy="6.8" r="2.2"/>',
    hanger: '<path d="M12 8.5V7.6c1.2-.3 2-1.3 2-2.5a2 2 0 0 0-4 0"/><path d="M12 8.5 3.2 15.6c-.6.5-.3 1.4.5 1.4h16.6c.8 0 1.1-.9.5-1.4z"/>',
    kringloop: '<path d="M20 12a8 8 0 0 1-13.7 5.6"/><path d="M4 12a8 8 0 0 1 13.7-5.6"/><path d="M17.7 3v3.6h-3.6"/><path d="M6.3 21v-3.6h3.6"/>',
    hart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    stoel: '<path d="M7 3h10v8H7z"/><path d="M5 11h14v3H5z"/><path d="M7 14v7M17 14v7"/>',
    fiets: '<circle cx="5.5" cy="16" r="3.5"/><circle cx="18.5" cy="16" r="3.5"/><path d="M5.5 16 9 9h7l2.5 7M9 9l3.5 7H5.5M15 6h2.5"/>',
    plaat: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/>',
    ticket: '<path d="M3.5 7.5h17v3a2 2 0 0 0 0 3v3h-17v-3a2 2 0 0 0 0-3z"/><path d="M14.5 7.5v9"/>',
    kaarten: '<rect x="3.5" y="6" width="10" height="14" rx="1.5" transform="rotate(-10 8.5 13)"/><rect x="10" y="4.5" width="10" height="14" rx="1.5" transform="rotate(8 15 11.5)"/>',
    trein: '<rect x="5.5" y="3.5" width="13" height="13" rx="3"/><path d="M5.5 10.5h13M8 20.5l2-4M16 20.5l-2-4"/>',
    zegel: '<path d="M5 4h14v16H5z"/><path d="M8.5 15.5l2.5-3.5 2 2.5 1.5-2 1.5 3"/>',
    wol: '<circle cx="11" cy="12" r="7.5"/><path d="M5 8.5c4 0 8 2 10 6.5M4.5 13c3.5-.5 7 .5 9.5 5M18.5 12c1.5 2.5 2.5 5 2.5 8"/>',
    steen: '<path d="M6.5 4.5h11l3.5 5-9 10.5L3 9.5z"/><path d="M3 9.5h18"/>',
    game: '<path d="M7 8h10a4 4 0 0 1 4 4.5l-.6 3.3a2.2 2.2 0 0 1-3.9.9L15 14.5H9l-1.5 2.2a2.2 2.2 0 0 1-3.9-.9L3 12.5A4 4 0 0 1 7 8z"/><path d="M7.5 10.5v3M6 12h3"/>',
    doos: '<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="M3.5 8 12 12l8.5-4M12 12v8"/>',
    blad: '<path d="M12 21v-8"/><path d="M12 13C12 8 15 5 20 5c0 5-3 8-8 8z"/><path d="M12 16c0-3.5-2.5-6-7-6 0 3.5 2.5 6 7 6z"/>',
    automaat: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h5M8 11h5M16 7v4M8 17h8"/>',
    cadeau: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11"/><path d="M12 9C10 5 6.5 5 6.5 7s3 2 5.5 2 5.5 0 5.5-2-3.5-2-5.5 2"/>'
  };
  function icoon(naam) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICOON[naam] || ICOON.kraam) + '</svg>';
  }
  // Zelfde volgorde als saleSubKey() in app.html.
  var SUB_ICOON = [['kofferbak', 'auto'], ['kerst', 'boom'], ['boek', 'boek'], ['antiek', 'vaas'], ['curiosa', 'vaas'], ['braderie', 'vlag'],
    ['kinder', 'beer'], ['speelgoed', 'beer'], ['kleding', 'hanger']];
  var BEURS_ICOON = [['kaarten', 'kaarten'], ['platen', 'plaat'], ['speelgoed', 'beer'], ['kinder', 'beer'], ['modeltrein', 'trein'],
    ['postzegel', 'zegel'], ['strip', 'boek'], ['hobby', 'wol'], ['antiek', 'vaas'], ['mineralen', 'steen'], ['kleding', 'hanger'],
    ['game', 'game'], ['verzamel', 'doos']];
  function verkoopIcoon(v) {
    if (v.soort === 'oprit') return 'huis';
    if (v.soort === 'route') return 'route';
    if (v.soort === 'beurs') {
      for (var j = 0; j < BEURS_ICOON.length; j++) if ((v.sub || '').indexOf(BEURS_ICOON[j][0]) > -1) return BEURS_ICOON[j][1];
      return 'ticket';
    }
    for (var i = 0; i < SUB_ICOON.length; i++) if ((v.sub || '').indexOf(SUB_ICOON[i][0]) > -1) return SUB_ICOON[i][1];
    return 'kraam';
  }
  var WINKEL_ICOON = { vintage: 'hanger', antiek: 'vaas', boeken: 'boek', platen: 'plaat', meubels: 'stoel', fietsen: 'fiets', kinder: 'beer', goede_doel: 'hart' };
  var PLEK_ICOON = { markt: 'kraam', winkel: 'blad', automaat: 'automaat', minibieb: 'boek', weggeefkast: 'cadeau' };
  // Pin-HTML voor vaste plekken; ook gebruikt door de app (app.html).
  function winkelPinHtml(w) { return '<span class="yg-vast yg-vast--winkel">' + icoon(WINKEL_ICOON[w.soort] || 'kringloop') + '</span>'; }
  function plekPinHtml(p, laag) { return '<span class="yg-vast yg-vast--' + laag + '">' + icoon(PLEK_ICOON[p.soort]) + '</span>'; }

  function kaartje(v) {
    var li = document.createElement('li');
    li.innerHTML = '<a class="yg-item" href="' + link(v) + '" data-id="' + esc(v.id) + '"' + grootAttr(v) + '>' +
      '<span class="yg-item__img">' + beeldHtml(v) + '</span>' +
      '<span class="yg-item__txt">' +
        '<span class="yg-item__day yg-item__day--' + v.soort + '">' + esc(dagTekst(v)) + '</span>' +
        '<strong>' + esc(v.titel) + '</strong>' +
        '<span class="yg-meta">' + esc([v.plaats, v.km != null ? Math.round(v.km) + ' ' + YG.t('unit.km') : ''].filter(Boolean).join(', ')) +
          (v.locatie ? ' <span class="yg-lt yg-lt--' + v.locatie + '">' + esc(locatieTekst(v)) + '</span>' : '') + '</span>' + livePlek(v) +
      '</span></a>';
    return li;
  }

  // Ligt een punt duidelijk in Duitsland? Per breedtegraad het oostelijkste
  // stuk Nederland of België (Vaals, Kerkrade, Venlo, Dinxperlo, Losser, Ter
  // Apel). Twijfel telt als Nederland: liever een Duitse verkoop te veel in de
  // lijst dan een Nederlandse kwijt. Keulen, Düsseldorf en Münster vallen eruit.
  var GRENS = [[50.3, 6.42], [50.75, 6.05], [50.9, 6.1], [51.0, 6.02], [51.2, 6.17], [51.35, 6.23], [51.5, 6.24], [51.7, 6.1],
    [51.8, 6.3], [51.86, 6.52], [51.97, 6.84], [52.2, 7.08], [52.45, 7.08], [52.7, 7.1], [53.0, 7.22], [53.6, 7.25]];
  function inDuitsland(v) {
    if (v.lat < GRENS[0][0] || v.lat > 53.8) return false;
    for (var i = 1; i < GRENS.length; i++) {
      var a = GRENS[i - 1], b = GRENS[i];
      if (v.lat <= b[0]) return v.lng > Math.max(a[1], b[1]) + 0.03;
    }
    return v.lng > GRENS[GRENS.length - 1][1] + 0.03;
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
    L.tileLayer('https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=' + CARTO_KEY, {
      maxZoom: 19, detectRetina: true,
      attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'
    }).addTo(map);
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
    // bolletje met het aantal; een losse verkoop is een stip. Elke soort heeft
    // eigen bolletjes in eigen kleur, zodat garagesales niet in het groen van de
    // markten verdwijnen. Klik op een bolletje zoomt in; vanaf GROEP_TOT_ZOOM
    // staan de prijskaartjes.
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
          icon: L.divIcon({ className: 'yg-pin', html: '<span class="yg-dot yg-dot--' + v.soort + (v.kerst ? ' yg-dot--kerst' : '') + '"' + grootAttr(v) + '></span>', iconSize: [0, 0] }),
          title: v.titel, keyboard: true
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

    // Kringloopwinkel: vierkante bruine pin.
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

    // Oliebollenkraam: ronde goudbruine bol met poedersuiker.
    function kraamPin(k) {
      var m = L.marker([k.lat, k.lng], {
        icon: L.divIcon({ className: 'yg-pin', html: '<span class="yg-oliebol"></span>', iconSize: [0, 0] }),
        title: kraamTitel(k), keyboard: true, zIndexOffset: -50
      });
      meetPin(m, k.id);
      m.on('click', function () { if (opties.opKraam) opties.opKraam(k); });
      return m;
    }

    function prioriteit(a, b) {
      if (state.gekozen === a.id) return -1;
      if (state.gekozen === b.id) return 1;
      if (opties.voorrang && a.soort !== b.soort) return VOLGORDE[a.soort] - VOLGORDE[b.soort];
      if (state.midden) return afstand(state.midden, a) - afstand(state.midden, b);
      return (a.dagen[0] + (a.begin || '')).localeCompare(b.dagen[0] + (b.begin || ''));
    }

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
      zichtbaar.forEach(function (v, i) {
        var p = map.latLngToContainerPoint([v.lat, v.lng]);
        var tekst = label(v, state.metDatum);
        var w = tekst.length * 7.4 + 47;
        var box = { x1: p.x - w / 2 - 4, x2: p.x + w / 2 + 4, y1: p.y - 38, y2: p.y + 2 };
        var vrij = i < maxKaartjes && !bezet.some(function (b) { return box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1; });
        var m;
        if (vrij) {
          bezet.push(box);
          // Stip links: lichtgroen als er een echt affiche of eigen foto is (hover toont hem groot).
          var cls = 'yg-tag' + (v.soort === 'route' ? ' yg-tag--route' : v.soort === 'oprit' ? ' yg-tag--oprit' : v.soort === 'beurs' ? ' yg-tag--beurs' : '') + (v.kerst ? ' yg-tag--kerst' : '') + (v.foto ? ' yg-tag--affiche' : '') + (state.gekozen === v.id ? ' is-selected' : '');
          m = L.marker([v.lat, v.lng], {
            icon: L.divIcon({ className: 'yg-pin', html: '<span class="' + cls + '"' + grootAttr(v) + '>' + icoon(verkoopIcoon(v)) + esc(tekst) + '</span>', iconSize: [0, 0] }),
            keyboard: true, title: v.titel, riseOnHover: true, zIndexOffset: state.gekozen === v.id ? 1000 : 500 - i
          });
        } else {
          m = L.circleMarker([v.lat, v.lng], {
            radius: 6, weight: 2, color: '#FFFFFF', fillOpacity: 1,
            fillColor: v.kerst ? '#B4262F' : v.soort === 'route' ? '#E07B39' : v.soort === 'oprit' ? '#F2A830' : v.soort === 'beurs' ? '#7A4E8C' : '#3A6B4A'
          });
        }
        meetPin(m, v.id);
        m.on('click', function () { if (opties.opKlik) opties.opKlik(v); });
        m.on('mouseover', function () { if (opties.opWijs) opties.opWijs(v.id, true); });
        m.on('mouseout', function () { if (opties.opWijs) opties.opWijs(v.id, false); });
        m.addTo(laag);
        if (!vrij && v.foto && m.getElement()) m.getElement().setAttribute('data-groot', v.foto);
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
        state.lijst = lijst; state.midden = midden || null; state.metDatum = !!(extra && extra.metDatum); versie++;
        if (map._loaded) teken();
      },
      kies: function (id) { state.gekozen = id; teken(); },
      winkels: function (lijst) { state.winkels = lijst || []; versie++; if (map._loaded) teken(); },
      kramen: function (lijst) { state.kramen = lijst || []; versie++; if (map._loaded) teken(); },
      plekken: function (laag, lijst) { state.plekken[laag] = lijst || []; versie++; if (map._loaded) teken(); },
      licht: function (id, aan) {
        var m = markers[id]; if (!m) return;
        if (m.getElement) { var e = m.getElement(); if (e && e.firstChild) e.firstChild.classList.toggle('is-selected', aan || state.gekozen === id); }
        else m.setStyle({ radius: aan ? 9 : 6 });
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

  window.YGKaart = { bordje: bordje, naarSite: naarSite, bordjes: bordjes, haalLijst: haalLijst, haalPas: haalPas,
    laad: laad, locaties: locaties, locatieTekst: locatieTekst, periode: periode, inPeriode: inPeriode, voegSamen: voegSamen, afstand: afstand,
    label: label, tijden: tijden, dagKort: dagKort, dagLang: dagLang, vandaagISO: vandaagISO, nuMinuten: nuMinuten,
    detail: detail, winkels: winkels, kramen: kramen, plekken: plekken, plekPopupHtml: plekPopupHtml, plekTitel: plekTitel,
    plekSoort: plekSoort, plekBeeld: plekBeeld, plekLaag: plekLaag, plekLink: plekLink, winkelLink: winkelLink, marktdagenTekst: marktdagenTekst, aanbodTekst: aanbodTekst, winkelSoort: winkelSoort, isVintage: function (w) { return !!VINTAGE[w.soort]; }, stopKraam: stopKraam, liveStart: liveStart, liveVan: liveVan, liveTekst: liveTekst, livePlek: livePlek, liveVul: liveVul, isVandaag: isVandaag, stopPlek: stopPlek, vandaagMarkt: vandaagMarkt, kraamPopupHtml: kraamPopupHtml, kraamPeriode: kraamPeriode, kraamTitel: kraamTitel, kraamNu: kraamNu, stopVan: stopVan, stopWinkel: stopWinkel, routeKnop: routeKnop, winkelPopupHtml: winkelPopupHtml, winkelPinHtml: winkelPinHtml, plekPinHtml: plekPinHtml, icoon: icoon, openingstijden: openingstijden, inDuitsland: inDuitsland, kaartje: kaartje, beeldHtml: beeldHtml, dagTekst: dagTekst, soortTekst: soortTekst, link: link, plus: plus, beeld: beeld, VOLGORDE: VOLGORDE, zoekPlaats: zoekPlaats, meetZoek: meetZoek, bewaarPlek: bewaarPlek, bewaardePlek: bewaardePlek, vergeetPlek: vergeetPlek, onthoudPlek: onthoudPlek, maakKaart: maakKaart, esc: esc,
    NL_MIDDEN: NL_MIDDEN, SUPABASE_URL: SUPABASE_URL, SUPABASE_ANON_KEY: SUPABASE_ANON_KEY
  };
})();
