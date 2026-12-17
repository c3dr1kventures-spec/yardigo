# ChatGPT Business Hub-beelden: bronbestanden

Zes presentatiebeelden (3840 × 2160, 16:9) voor het YardiGo-profiel in de
ChatGPT Business Hub, in het Nederlands en het Engels:

| Bestand (in `chatgpt-business-hub/`) | Inhoud |
|---|---|
| `yardigo-interactive-map-nl.png` / `-en.png` | Kaart met markten, kerstmarkten, rommelroutes, beurzen, kringloopwinkels, weekmarkten en boerderijwinkels; popup van een boerderijwinkel |
| `yardigo-route-planner-nl.png` / `-en.png` | Routeplanner met 6 stops rond Rotterdam, geoptimaliseerd op openingstijden |
| `yardigo-mobile-nl.png` / `-en.png` | Telefoon met kaart + popup, en de detailpagina van een kerstmarkt |

De beelden in de oude bestanden `01-…`, `02-…`, `03-…` en `bron-screenshots/`
bevatten affiches van derden (DWH Events). Gebruik die niet voor de Hub.

## Wat staat waar

| Bestand | Wat |
|---|---|
| `teksten.json` | Alle teksten per taal: koppen, tekst, opsommingen, categorieën, domein, landen |
| `ontwerp.js` | De opmaak (HTML/CSS in de huisstijl) en het renderen naar PNG |
| `opnames.js` | Maakt de echte screenshots; bovenin staat `OPNAMES` met wat er in beeld komt |
| `server.js` | Lokale spiegel van de site (zelfde routes als `vercel.json`) |
| `screenshots/nl`, `screenshots/en` | De echte screenshots die in de beelden staan |
| `html/` | De gerenderde pagina's; openen in een browser = het beeld op 1920 × 1080 |

## Bijwerken

Nodig: Node 18+, Playwright met Chromium (`npm i -D playwright && npx playwright install chromium`)
en internet (Supabase, CARTO-tegels, Google Fonts).

```bash
cd chatgpt-business-hub/bronbestanden
node server.js            # venster 1: de site lokaal, met live data
node opnames.js nl        # venster 2: echte screenshots in het Nederlands
node opnames.js en        #            en in het Engels (echte Engelse interface)
node ontwerp.js           # de zes PNG's opnieuw
```

- **Alleen teksten aanpassen:** `teksten.json` bewerken en `node ontwerp.js` draaien.
  `<em>…</em>` kleurt amber, `<br>` is een vaste regelafbreking.
- **Een categorie toevoegen** (bijv. Repair Cafés): in `teksten.json` een regel bij
  `categorieen`. Het merkteken komt uit `MERK` in `ontwerp.js`; voeg daar de vorm en
  kleur toe zoals in `site/site.css` (`.yg-mark--…`). Gebruik de naam die de site zelf
  gebruikt (`site/site.js`).
- **Andere plek, route of verkoop in beeld:** `OPNAMES` in `opnames.js`. Verkopen gaan op
  titel + datum, winkels op id. Verkopen verlopen; kies na een tijd nieuwe.
- **Één onderdeel opnieuw opnemen:** `node opnames.js en route` (kaart, route of mobiel).
- **Snelle proef op 1920 × 1080:** `DSF=1 node ontwerp.js` (schrijft `html/*.proef.png`).

## Spelregels

- **Alleen echte screenshots en bestaande functies.** De taal komt uit de taalkeuze van de
  site; niets aan de interface wordt nagebootst of vertaald.
- **Alleen eigen beeld.** Kies verkopen zonder foto of affiche (`opnames.js` stopt bij een stop
  met foto). De licentie in `voorwaarden.html` (art. 5) geldt alleen voor tonen *binnen* het
  platform, en geïmporteerde affiches vallen er helemaal niet onder. Wat nu in beeld staat: YardiGo's
  sfeerillustraties (`site/img/sfeer/*.svg`), Cedrik, kaartgegevens © OpenStreetMap
  (ODbL) en tegels © CARTO; de vermelding staat rechtsonder in elke kaart.
- **Claims controleren** tegen de code voordat ze erin gaan. Nu bevestigd:
  - optimalisatie op openingstijden, reis- en aankomsttijd, verblijftijd per stop, Google
    Maps / Apple Maps / Waze en delen via een link: `site/route.js`;
  - "Geen cookiemuur": `privacy.html` §6;
  - yardigo.app is een spiegel van dezelfde site (`app.html`, `build/prerender.mjs`).
- **Niets schrijven naar live:** `opnames.js` blokkeert statistiek- en opslagverzoeken.
- **Niet online:** de map `chatgpt-business-hub/` staat in `.vercelignore`.

Opgenomen op 14 december 2026 vanaf de productieversie `7de71d9` met live data.
