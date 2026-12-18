# YardiGo Analytics & Insights

Eén meetsysteem voor de kaart, verkopen en vaste plekken. Doel: YardiGo ziet wat werkt, en organisatoren zien later wat YardiGo hun oplevert.

**Stand (18 december 2026): fase 1 is live en meet alleen op yardigo.nl, stand `sessie`. België, Duitsland, .app, `/app` en de apps staan uit. Beschreven in privacyverklaring 2.7.**

## Wat er al was

| Onderdeel | Wat het doet | Wat we ermee doen |
|---|---|---|
| `page_views` + `track_page_view` | Geopende pagina's per sessie, sinds maart 2026 | Blijft voorlopig de bron voor de tab Analytics |
| `listing_weergaven` | Eén teller per verkoop in de app | Blijft tot de app het nieuwe systeem gebruikt |
| `listing_interests`, `favorites` | Ik ga / favoriet (met account) | Blijft de bron voor die aantallen |
| `sponsor_stats` | Weergaven en klikken van sponsors per dag | Blijft |
| `organisatoren`, `organisator_beheerders`, `listing_claims` | Wie beheert welke markt, door een mens goedgekeurd | Geschikt als toegangscontrole voor Insights (fase 3) |

Er ontbrak alles over de kaart, klikken, routes, zoeken en vaste plekken.

**Tijdelijk dubbel:** staat het nieuwe systeem aan, dan worden geopende pagina's op twee plekken geteld. Vergelijk ze twee weken. Kloppen ze, dan gaat de tab Analytics over op de nieuwe tabellen en stopt `page_views`.

## Hoe het werkt

1. `site/site.js` bepaalt per domein of er gemeten wordt (`MEET`). Zo niet, dan laadt er niets extra's.
2. `site/meten.js` verzamelt gebeurtenissen en stuurt elke 15 seconden, en bij weggaan, één pakketje.
3. `meet_ontvang()` controleert het pakketje en zet het als één rij in `meet_inbox`.
4. `meet_verwerk()` telt elk uur de dagtotalen op. Een dag wordt altijd helemaal opnieuw berekend, dus een mislukte of dubbele run verandert de uitkomst niet.
5. `/admin` → Meer → Interesse leest alleen dagtotalen, via `meet_dashboard()`.

| Tabel | Inhoud | Bewaard |
|---|---|---|
| `meet_catalogus` | Toegestane gebeurtenissen en eigenschappen | altijd |
| `meet_inbox` | Ruwe pakketjes | 7 dagen (niet verwerkt: hooguit 14) |
| `meet_object_dag` | Per dag, verkoop of plek en gebeurtenis | 37 maanden |
| `meet_bezoek_dag` | Per dag: domein, platform, apparaat, land, bron | 37 maanden |
| `meet_gebruik_dag` | Per dag: filters, zoeken, clusters, routeplanner | 37 maanden |
| `meet_uur_dag` | Bezoeken per uur | 37 maanden |

Een object is een verkoop (uuid) of een plek: `w12` winkel, `p12` OSM-plek, `m12` aangemelde plek, `o12` oliebollenkraam. Een nieuwe editie van een markt is een nieuwe verkoop en heeft dus eigen cijfers. Nieuwe categorieën werken vanzelf zolang ze een van deze vormen gebruiken.

## Definities

- **Bezoek:** stand `pagina` = één geopende pagina. Stand `sessie` = één tabblad, over meer pagina's. Vergelijk cijfers van verschillende standen niet met elkaar.
- **Bezoeken (bij een gebeurtenis):** aantal verschillende bezoeken waarin het minstens één keer gebeurde. Dit is het hoofdcijfer.
- **Acties:** aantal keren, per bezoek en object begrensd door `max_per_bezoek`.
- **Gezien op de kaart:** losse pin, midden in beeld, niets eroverheen, en na stilstaan van de kaart nog minstens 1 seconde zo. Hooguit één keer per bezoek. Een pin in een cluster telt niet. Eén seconde is dezelfde grens als gangbaar is voor zichtbare advertenties, en filtert langsschuiven eruit.
- **Van kaart doorgeklikt:** bezoeken met `map_pin_click` ÷ bezoeken met `map_pin_impression`, zelfde object en periode. Pas vanaf 30 bezoeken. Een klik telt altijd ook als vertoning, dus nooit boven 100%.
- **Verschil met vorige periode:** de even lange periode direct ervoor. Pas een percentage vanaf 20.
- **Dag:** Europe/Amsterdam. Geldt ook voor België, Duitsland en Frankrijk.
- **Tijd per bezoek:** seconden dat de pagina zichtbaar was, hooguit 30 minuten per meting.

Route gevraagd is geen bezoek aan de markt. Een websiteklik is geen aankoop. Gedeeld is geen verstuurd bericht. Zo moet het ook in rapporten staan.

**Niet meetbaar, bewust:** unieke bezoekers en nieuwe of terugkerende bezoekers. Daarvoor moet je iemand langer herkennen.

## Gebeurtenissen

De volledige lijst met omschrijving staat in `meten.sql` (tabel `meet_catalogus`).

| Werkt op de website | Nog niet |
|---|---|
| kaart: pin gezien, pin geklikt, cluster geklikt, kaart gebruikt | favorieten: alleen in de app |
| zoeken: rij gezien, rij geklikt, plaats gezocht, filter gebruikt | QR-code, ticketlink, contactknop, openingstijden: bestaan nog niet op de site |
| pagina: geopend, verkoop of plek bekeken, tijd in beeld | de apps en `/app`: server is er klaar voor, de app-code nog niet |
| actie: affiche, foto's, route, website, social, telefoon, mail, delen, kopiëren, agenda | klikken op de pagina van een organisator |
| routeplanner: toegevoegd, geopend, naar navigatie | |

**Nieuwe gebeurtenis toevoegen:** zet een regel in `meet_catalogus` (in `meten.sql`), roep `YG.meet('naam', object, { eigenschap: waarde })` aan, voeg een test toe en zet een Nederlandse naam in `IN_NAAM` in `admin.html`. Verandert de betekenis van een bestaande gebeurtenis, gebruik dan een nieuwe naam. Eigenschappen zijn altijd vaste keuzes, nooit tekst van een bezoeker.

## Betrouwbaarheid en misbruik

- Elk pakketje heeft een uniek nummer; opnieuw versturen telt nooit dubbel.
- Bots, onbekende domeinen, lege browsernamen en `?intern=1`-apparaten vallen weg. Testverkeer (localhost, Vercel-voorbeeld) staat apart onder domein `test`.
- Onbekende gebeurtenissen, vrije tekst en niet-bestaande verkopen worden weggegooid.
- Er is een maximum aantal pakketjes per uur per afzender (`app_config` `meet_max_per_uur`).
- **Grens:** wie moeite doet, kan een browser nabootsen en cijfers opblazen. Alle webstatistieken hebben dat. Verkoop cijfers daarom nooit als harde garantie.
- Meten staat los van de site: is de meetserver stuk, dan werkt alles gewoon door (getest).

## Privacy

**Wel opgeslagen:** gebeurtenis, object, soort apparaat, land, naam van de verwijzende site en een willekeurig bezoek-id (7 dagen).
**Niet:** IP-adres, browsernaam, account, zoektekst, GPS-locatie, volledige verwijzende URL, fingerprint. Van het IP-adres blijft hooguit 24 uur een dagelijks wisselende hash over, alleen tegen misbruik. Zoekgebieden zijn vakken van circa 55 bij 35 km en pas zichtbaar vanaf 5 bezoeken. Global Privacy Control en Do Not Track zetten meten uit.

Dit is een technische inschatting op basis van officiële bronnen, geen juridisch advies.

| | Nederland | België |
|---|---|---|
| Regel | Analytische cookies die alleen bezoekers tellen, mogen zonder toestemming als de gegevens niet ook gebruikt worden om mensen anders te behandelen ([AP](https://www.autoriteitpersoonsgegevens.nl/en/themes/internet-and-smart-devices/cookies)) | Geen uitzondering voor publieksmeting, ook niet first-party ([GBA](https://www.gegevensbeschermingsautoriteit.be/burger/faq/test)) |
| Voorstel | Stand `sessie` of `pagina`, zonder banner, wel in de privacyverklaring | Uit, of pas na toestemming |

- "Zonder cookies" is geen vrijbrief. Volgens de [EDPB](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) kan ook uitlezen zonder opslag onder de regels vallen. Stand `pagina` is dus minder ingrijpend, maar voor België geen zekere uitweg.
- De EU werkt aan een uitzondering voor publieksmeting. De Raad nam op [21 oktober 2026](https://www.consilium.europa.eu/en/press/press-releases/2026/10/21/digital-rulebook-council-agrees-position-to-simplify-data-protection-privacy-and-cyber-reporting-rules/) een standpunt in; het is nog geen wet.
- Duitsland en Frankrijk zijn niet uitgezocht. `.de` blijft uit.
- De grens loopt per domein, niet per land: een Belg op yardigo.nl valt nu onder de Nederlandse stand. Laat dit meebeoordelen.

### Tekstvoorstel privacyverklaring (onder "Cookies en lokale opslag")

> Om te zien welke verkopen en plekken bezoekers interessant vinden, tellen we zelf hoe vaak iets op de kaart is gezien, geopend of aangeklikt. We bewaren daarbij geen IP-adres, account, zoektekst of locatie. Per bezoek gebruiken we een willekeurig nummer dat verdwijnt als je het tabblad sluit en dat we na 7 dagen wissen. Daarna blijven alleen totalen over. We delen geen gegevens over bezoekers met organisatoren of anderen.

## Waarom zelf bouwen

| | Zelf, in Supabase (gekozen) | Plausible of Umami | Matomo | Google Analytics |
|---|---|---|---|---|
| Cijfers per pin, plek en organisator | ja, koppelt aan onze data | beperkt, losse koppeling nodig | beperkt | beperkt |
| Data in eigen beheer | ja | bij aanbieder, of zelf hosten | idem | nee |
| Extra verwerker in de privacyverklaring | nee | ja | ja | ja |
| Onderhoud | wij | aanbieder | aanbieder of wij | Google |

De vergelijking van functies komt uit algemene kennis van deze producten. Prijzen van Plausible, Umami en Matomo spraken elkaar in de gevonden bronnen tegen; kijk op hun eigen prijspagina als dit weer speelt. De opslag is gewone Postgres, dus verhuizen kan.

### Kosten

Aannames, geen metingen: 1,5 bezoek per bezoeker, 3 pakketjes per bezoek, 1,5 KB per pakketje, 7 dagen ruw bewaard.

| Bezoekers per maand | Pakketjes per maand | Ruwe opslag | Groei dagtotalen | Verwachte kosten |
|---|---|---|---|---|
| 10.000 | 45.000 | ± 20 MB | ± 20 MB per maand | € 0 extra; past voorlopig in het gratis plan (database nu 106 MB) |
| 100.000 | 450.000 | ± 160 MB | ± 100 MB per maand | Supabase Pro, $25 per maand. Dat is dan ook los van meten nodig |
| 1.000.000 | 4,5 miljoen | ± 1,6 GB | ± 250 MB per maand | Pro met een grotere server; reken op $35 tot $135 per maand, eerst testen onder belasting |

Prijzen: $25 voor Pro met 8 GB schijf, daarna $0,125 per GB ([overzicht](https://makerkit.dev/blog/saas/supabase-pricing), niet bij Supabase zelf gecontroleerd). Ter vergelijking: de site had de afgelopen 30 dagen 8.927 paginaweergaven.

In de test telde `meet_verwerk()` 20.000 pakketjes (200.000 gebeurtenissen) op in ongeveer een seconde, op een laptop. De gratis Supabase-server is trager. Vanaf ongeveer 50.000 pakketjes per dag: ruwe tabel per dag opdelen (partities).

## Aanzetten (zo is het gedaan; ook voor een volgend domein)

1. Privacyverklaring (NL, FR, DE) en de voettekst aanpassen; privacykeuze per domein laten beoordelen.
2. `meten.sql` draaien. Maakt alleen nieuwe tabellen en functies, meten blijft uit.
3. Tak samenvoegen. `MEET` staat op `uit`, dus er verandert niets aan het meten.
4. `app_config` `meet_aan` op `test`, controleren met `?meettest=sessie` op een Vercel-voorbeeld.
5. `MEET.nl` op de gekozen stand en `meet_aan` op `ja`.
6. Eén dag later de Interesse-tab vergelijken met Analytics.

**Stoppen:** `meet_aan` op `nee` werkt direct. **Alles weg:** `meten-terug.sql` (gooit ook de cijfers weg).

## Tests

`npm run test:analytics` (circa 25 seconden, internet nodig voor Leaflet). Draait de echte SQL in een Postgres in het geheugen en de echte pagina's in Chromium; raakt de echte database niet. Niet getest: Safari en Firefox, de apps, en de SQL op de echte Supabase.

## Wat nog komt

- **Fase 2:** kaart met gebieden, vergelijking met en zonder affiche, filter op regio en categorie, campagnes, `page_views` vervangen.
- **Fase 3, Insights:** dashboard en PDF voor organisatoren. Toegang via `organisator_beheerders` en `claimed_by_user_id`, altijd in de databasefunctie gecontroleerd. Winkels en plekken kunnen nog niet geclaimd worden; dat moet eerst.
- **Fase 4:** automatische rapporten (verzenden alleen na akkoord), vergelijking met soortgelijke markten, sponsors, Pro.
- **Interest Score:** niet gebouwd. Eerst een paar maanden echte cijfers, anders is de weging een gok.
