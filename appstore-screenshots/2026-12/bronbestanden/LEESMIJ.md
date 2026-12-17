# App Store-beelden (december 2026): bronbestanden

Zeven beelden voor de iPhone-pagina van YardiGo in de App Store, met echte
screenshots van de app (`app.html`, de iOS-build) en live data.

| Map | Formaat | Voor |
|---|---|---|
| `../iphone-6.9/` | 1320 × 2868 | iPhone 6,9" (verplicht in App Store Connect) |
| `../iphone-6.5/` | 1284 × 2778 | iPhone 6,5" (optioneel; zelfde ontwerp, iets kleiner) |

Volgorde (de eerste drie staan in de zoekresultaten):

1. Kaart: "Ontdek meer, op één kaart."
2. Route: "Plan je dag langs al je stops."
3. Detail: "Alle details in één tik."
4. Lijst: "Wat is er in je buurt?"
5. Lagen: "Meer dan markten alleen."
6. Meldingen: "Mis nooit meer een markt."
7. Plaatsen: "Zet je verkoop op de kaart."

De zeven beelden vormen samen één vlak. De gestreepte rommelroute met de stops
1 tot 7 loopt van beeld naar beeld door, zoals ze in de App Store naast elkaar
staan. In elk beeld steekt één stuk echte UI vergroot buiten de telefoon.

## Wat staat waar

| Bestand | Wat |
|---|---|
| `teksten.json` | Koppen, subregels, achtergrond, uitsnede en plek per beeld |
| `ontwerp.js` | De opmaak (huisstijl, telefoon, rommelroute) en het opknippen naar PNG |
| `opnames.js` | Neemt de echte app-schermen op; bovenin staat wat er in beeld komt |
| `server.js` | Lokale spiegel van de site (zelfde routes als `vercel.json`) |
| `screenshots/nl/` | De app-schermen (1320 × 2580, zonder status- en thuisbalk) |
| `html/serie-nl.html` | De hele serie als één pagina; `serie-nl-overzicht.png` als overzicht |

## Bijwerken

Nodig: Node 18+, Playwright met Chromium (`npm i -D playwright && npx playwright install chromium`)
en internet (Supabase, CARTO-tegels, Google Fonts).

```bash
cd appstore-screenshots/2026-12/bronbestanden
node server.js          # venster 1: de site en de app lokaal, met live data
node opnames.js         # venster 2: alle app-schermen (of: node opnames.js nl route)
node ontwerp.js         # de beelden in iphone-6.9/ en iphone-6.5/
```

- **Alleen teksten:** bewerk `teksten.json` en draai `node ontwerp.js`. Eén kopgrootte voor de
  hele serie: de grootste die in elk beeld past. Korte koppen worden dus overal groter.
- **Andere uitsnede:** `uitsnede` is `[x, y, breedte, hoogte]` in de opname (440 × 860),
  `plek` het midden in het beeld (440 × 956). Zet `plek` op het midden van het origineel in de
  telefoon (x = 62 + midden-x × 0,718; y = 333,5 + midden-y × 0,718); dan valt de vergroting er
  precies overheen.
- **Engelse versie:** maak `screenshots/en/` met `node opnames.js en` (in `meldingen` staat de
  knoptekst voor Engels; controleer die), voeg een `"en"`-lijst toe aan `teksten.json` en draai
  `TAAL=en node ontwerp.js`.

## Spelregels

- **Zoals de iOS-app:** `opnames.js` zet `window.Capacitor` en slaat de onboarding, de GPS-uitleg
  en de cookiemelding over (die zie je in de native app ook niet na de eerste keer).
- **Alleen lezen:** elke schrijvende aanroep naar Supabase wordt geblokkeerd (weergaven tellen,
  statistiek). De routedienst rekent wel echt.
- **Geen beeld van derden:** affiches en foto's van markten vallen niet onder de licentie
  (`voorwaarden.html` art. 5: alleen tonen binnen het platform). `opnames.js` stopt als het detail
  of de lijst een foto toont; kies dan een andere verkoop of plek. Wat wel in beeld staat:
  YardiGo's eigen illustraties, Cedrik, en kaartgegevens © OpenStreetMap / © CARTO
  (vermelding onderaan de kaart).
- **Bekende fout, nog te herstellen in `app.html`:** in de native app moet `‹ yardigo.nl` onder het
  logo verborgen zijn. `.terug-site{display:block}` overschrijft echter het `hidden`-attribuut,
  waardoor de link sinds 7 december door de slogan heen staat. Herstel: voeg
  `.terug-site[hidden]{display:none}` toe. De opnames tonen de bedoelde stand.
- **Data van 14 december 2026:** de datums, kerstmarkten en oliebollen zijn van dat moment.
  Neem de beelden opnieuw op als ze te oud worden.
