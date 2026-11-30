# Opdracht: vier winterlagen op de kaart

Weekmarkten, tweedehands en vintage, van de boer, en minibiebs met weggeefkastjes. Daarna een knop om zelf plekken te melden, voor zelfpluk, honing en Repair Cafés.

Je werkt in de Yardigo-repo. Lees eerst dit hele bestand en ook de werkafspraken in `PLAN-marktleider.md`; die gelden hier ook. Voer daarna **Fase 0** uit en stop. Daarna gaan we fase voor fase verder, telkens pas na akkoord van Christian.

Opgesteld: 29 november 2026. Bijgewerkt: 30 november 2026.

## Stand op 30 november 2026 (avond)

- **Gedaan in de database (productie):**
  - de kringlooplaag is lichter;
  - tweedehands en vintage zitten in de import;
  - de tabel `osm_plekken` met import voor weekmarkten, van de boer en minibiebs, plus de wekelijkse cron.
  - SQL-bestanden: `winkels-plaats-afgeleid.sql`, `winkels-tweedehands.sql`, `osm-plekken.sql`.
- **Gedaan in de code (lokaal gecommit, nog niet gepusht):**
  - vaste kaartbestanden en pagina's in de nachtelijke build (`build/lagen.mjs`, `build/plekpaginas.mjs`);
  - de nieuwe lagen op de website-kaart;
  - het lagenmenu in de app.
- **Nog niet gedaan:**
  - fase 6 (tijdbalk) en fase 7 (plek melden);
  - Franse pagina's voor Wallonië;
  - provinciepagina's voor de nieuwe lagen;
  - de CORS-header om vaste bestanden in de app te laden;
  - het Telegram-overzicht voor de nieuwe lagen.

Wat er op 30 november veranderde:
- Er wordt niet meer eerst 6 weken gemeten.
- Alle lagen komen op de kaart en staan standaard aan.
- Er komen pagina's met een vaste drempel.
- Minibiebs en weggeefkastjes komen erbij.
- Een fase voor plekken melden komt erbij.

## Uitgangspunt

**De kaart staat vol, en jij filtert wat je wilt zien**, zoals bij de kaarten van grote games. Liever te veel om uit te kiezen dan een lege kaart.

Pagina's komen er alleen waar genoeg te vinden is; zie spelregel 6.

## Waarom nu

- **Elke laag met eigen pagina's per plaats is een nieuwe ingang in Google.** De oliebollenlaag staat sinds 20 november live. In de 14 dagen tot en met 29 november kwamen ongeveer 610 bezoeken via een zoekmachine. Daarvan:
  - oliebollenpagina's: 165
  - kringlooppagina's: 50
  - rommelmarktpagina's: 231
- **De winter is stil voor verkopen.** Vaste plekken geven bezoekers ook in december tot en met maart iets om te vinden.
- **Google heeft een paar weken nodig om nieuwe pagina's op te pakken.** Hoe eerder ze er staan, hoe beter ze in het voorjaar gevonden worden.
- **De gegevens mogen gebruikt worden.** Ze komen uit OpenStreetMap (ODbL), dezelfde bron en aanpak als de kringlooplaag.

## Wat er in OpenStreetMap staat

Geteld op 29 november 2026. De CSV staat in `onderzoek/osm-tellingen-2026-11-29.csv`. Caribisch Nederland is niet meegeteld.

| Laag | NL | BE | Kwaliteit |
|---|---:|---:|---|
| Weekmarkten (`amenity=marketplace` met marktdagen) | 195 | 147 | 86% van de marktdagen is met een eenvoudige parser te lezen. 69% heeft een naam. |
| Tweedehands en vintage (`second_hand` op kleding-, boeken-, platen-, meubel-, speelgoed- en fietswinkels, na het naamfilter van fase 2) | 277 | 190 | 99% heeft een naam. Vooral kleding: 237 NL, 162 BE. |
| Boerderijwinkels (`shop=farm`) | 619 | 462 | 82–89% heeft een naam; 48% (NL) en 36% (BE) heeft openingstijden. |
| Boerderijautomaten (eieren, melk, kaas, aardappelen, aardbeien, honing, bloemen enz.) | 132 | 234 | Weinig namen (50 en 19). 23 (NL) en 14 (BE) staan binnen 100 m van een boerderijwinkel. |
| Minibiebs (`amenity=public_bookcase`) | 1.792 | 1.483 | 21% (NL) en 31% (BE) heeft een naam; een adres ontbreekt bijna altijd. |
| Weggeefkastjes (`amenity=give_box`) | 188 | 82 | Ook stekjes- en plantenruilkasten. |

Dat zijn samen ongeveer 5.800 nieuwe pins. Het echte aantal weekmarkten en minibiebs ligt waarschijnlijk hoger dan wat in OSM staat; dat is niet gecontroleerd.

## Spelregels voor alle fasen

1. **Elke pin heeft een YardiGo-reden:** tweedehands, ruilen of weggeven, rechtstreeks van de maker, of op vaste dagen in de buurt. Gewone winkels doen niet mee. Dus geen kledingwinkel met een rekje tweedehands, geen supermarkt en geen broodautomaat.
2. **Verkopen voorop: alleen garagesales, rommelroutes, rommelmarkten en oliebollen staan standaard aan** (besluit Christian, 1 december 2026; vervangt "alles staat standaard aan"). Kringloop, weekmarkten, van de boer en minibiebs zet je zelf aan; dat wordt onthouden.
   - Verkopen blijven het grootst en liggen bovenop.
   - Minibiebs en weggeefkastjes verschijnen pas als je inzoomt (richtwaarde zoomniveau 13). Anders zie je in een stad als Gent of Amsterdam alleen nog boekenkastjes.
   - Wat je uitzet, wordt onthouden in `localStorage`.
   - `?laag=weekmarkt` en dergelijke toont die laag altijd, ook als je hem eerder uitzette. Dat werkt nu al zo voor oliebollen.
3. **OSM-gegevens blijven in hun eigen tabellen.**
   - Mengen met `listings` mag niet; dat is nodig voor de ODbL.
   - Een organisator die een plek claimt en iets aanpast, krijgt eigen kolommen of een eigen tabel. De OSM-rij zelf wordt niet overschreven.
   - Bronvermelding "© OpenStreetMap-bijdragers (ODbL)" komt op elke pagina en in elke popup, met de link "Klopt er iets niet? Pas het aan op openstreetmap.org", net als bij kringloop.
4. **Synchroniseren gaat zoals bij `winkels-sync.sql`.**
   - Wekelijks in de nacht van zaterdag op zondag, per land apart.
   - Er zijn drie Overpass-servers om op terug te vallen.
   - Er geldt een veiligheidsrem van 80%: komt er minder terug, dan wordt niets op inactief gezet.
   - Wijzigingen gaan naar een wijzigingentabel en naar het Telegram-overzicht van zondagochtend.
   - Nooit iets weggooien; wat niet meer in OSM staat, gaat op inactief.
   - Plan de syncs gespreid na de winkels-sync, vanwege Disk IO op Nano en de belasting van Overpass.
5. **Plaats ontbreekt?** Gebruik dan de dichtstbijzijnde plaats uit `plaatsen`, zoals `get_winkels_publiek` dat al doet.
6. **Pagina's per plaats komen er alleen boven een vaste drempel.** Massaal gemaakte, dunne pagina's worden door Google afgestraft ("scaled content abuse"). Dat raakt dan het hele domein, ook de rommelmarktpagina's.

   | Pagina | Vanaf | Plaatsen NL + BE (telling 30 nov) |
   |---|---|---:|
   | `/weekmarkt/<plaats>` | 1 markt | 251 |
   | `/boerderijwinkel/<plaats>`, met automaten | 2 plekken | 258 |
   | `/minibieb/<plaats>`, met weggeefkastjes | 3 kastjes | ongeveer 250 |
   | `/vintage/<plaats>` | 2 winkels | 62 |

   - Een plek onder de drempel staat wel op de kaart. Hij komt ook in het blok "ook binnen 10 km" van de dichtstbijzijnde pagina.
   - Lege pagina's maken we niet.
   - Aan elke laag komt nog een overzichtspagina en een pagina per provincie.
7. **Alle UI-teksten in NL, EN, FR en DE.** Geen em-dashes in teksten voor gebruikers.
8. **Website en app allebei.**
   - Website: `site/kaart.js`, `site/home.js`, `site/kaartpagina.js`.
   - App: `app.html`, daarna `npm run _copy-web`.
   - Eerst de website, daarna alle lagen samen in één app-release. Een app-wijziging vraagt een nieuwe build voor iOS en Android.
   - Let op de caching in `sw.js`.
9. **Lagen als vaste bestanden (voorstel).**
   - De nachtelijke build maakt per laag een JSON-bestand, net als de pagina's, en de kaart laadt dat van Vercel. Dan vragen bezoekers de database niets, en blijft Disk IO laag terwijl alles standaard aan staat.
   - De keuze valt in fase 0.
   - Wijzigingen aan Vercel of CSP alleen na akkoord.

## Fase 0: inventaris (alleen lezen)

Zoek uit en rapporteer met per punt **bestaat al / deels / ontbreekt** en een grootte (S/M/L):

- **Lagen op de kaart.** Hoe werken de knoppen voor kringloop (`winkelKnop`, `winkelsAan` in `app.html`; `$('winkels')` in `site/home.js` en `site/kaartpagina.js`) en voor oliebollen (`kraamKnop`)? Wat zou een gezamenlijk lagenmenu raken?
- **De bouw van pagina's.** Hoe maakt `build/prerender.mjs` de kringloop- en oliebollenpagina's (`buildKringloopGroepen`, `renderKringloopHtml`, de oliebollengroepen)? Hoe komen die in `sitemap.xml` en `sitemap-be.xml`? Wat kan voor vier nieuwe soorten pagina's hergebruikt worden?
- **Wallonië.** Krijgen Waalse plaatsen nu Franstalige kringlooppagina's of niet? Bepaal wat logisch is voor "marché", "ferme" en "boîte à livres".
- **Kringloop-import.** Hoe gaat `winkels_import_osm` met de `soort`-check om, en wat betekent een tweede zoekopdracht voor de veiligheidsrem?
- **Disk IO.** Waar zit nu de belasting (zie `disk-io-nano.sql`)? Wat kosten vier extra tabellen?
- **Vaste bestanden.**
  - Hoe laadt de kringlooplaag nu?
  - Kan `build/prerender.mjs` per laag een JSON-bestand maken, en hoe groot wordt dat?
  - Hoe gaat `sw.js` ermee om, en wat moet er aan Vercel of CSP veranderen?
- **Inzoomen.** Kan een laag op website en in de app pas vanaf een bepaald zoomniveau verschijnen, binnen de huidige opzet met markercluster?

Sluit af met de volgorde die je voorstelt. Stop daarna.

## Fase 1: lagenmenu (M)

Nu heeft elke laag een eigen knop op de kaart. Met vier lagen erbij past dat niet meer op een telefoon. Daarom één knop **"Lagen"** met een paneel:

- Verkopen: altijd aan, met de bestaande filters.
- Oliebollenkramen: alleen in het seizoen, zoals nu.
- Kringloop en tweedehands: bestaat al.
- Weekmarkten: nieuw, fase 3.
- Van de boer: nieuw, fase 4.
- Minibiebs en weggeefkastjes: nieuw, fase 5.

Elke laag staat standaard aan (spelregel 2). Per laag komt een aantal ("38 in beeld"), en binnen een laag filterknopjes waar dat past, zoals de soort winkel of het product. Elke laag heeft een eigen pinvorm en kleur; voor groepjes is dat er al voor oliebollen. Het menu komt op de website en in de app.

## Fase 2: tweedehands en vintage (S)

Uitbreiding van de bestaande kringlooplaag, zonder nieuwe laag. Kan daarom ook vóór fase 1.

- **Tweede zoekopdracht in `winkels_import_osm`:** `nwr["second_hand"~"^(only|yes)$"]["shop"~"^(clothes|shoes|books|music|furniture|interior_decoration|houseware|baby_goods|toys|games|video_games|collector|bicycle)$"]`.
- **Filter:**
  - `second_hand=only` doet altijd mee.
  - `second_hand=yes` doet alleen mee als de naam of beschrijving past (`vintage|tweedehands|second ?hand|kringloop|retro|brocante|preloved|curiosa|antiquariaat|tweede ?kans`). De rest wordt overgeslagen.
  - Auto's, motoren, caravans en onderdelen doen nooit mee. Met dezelfde tag zijn dat ruim 1.100 plekken.
- **Nieuwe `soort`-waarden** (bestaande waarden niet hernoemen): `vintage` (kleding en schoenen), `boeken`, `platen`, `meubels`, `kinder` (babyspullen, speelgoed, spellen), `fietsen`. Pas de check-constraint aan.
  - De i18n-sleutel `shop.vintage` bestaat al; de rest komt in vier talen.
- **Pagina's:**
  - `/kringloop/<plaats>` toont ze vanzelf. Voeg daar blokken en filterknopjes per soort toe.
  - Nieuwe pagina's `/vintage/<plaats>` vanaf 2 vintagewinkels in de plaats (62 plaatsen), met een indexpagina `/vintage/`.
  - Boeken, platen, meubels, kinderspullen en fietsen krijgen geen eigen pagina's. Hooguit 7 plaatsen hebben er 2 of meer, en van tweedehands platen staat er in heel NL maar 1 winkel in OSM.
- **Verwacht resultaat:** ongeveer 467 extra winkels (277 NL, 190 BE), en meer plaatsen die de drempel voor een kringlooppagina halen.

## Fase 3: weekmarkten (M)

- **Nieuwe tabel `weekmarkten`**, met RLS en zonder policies; lezen gaat via een RPC of een vast bestand (spelregel 9). Velden:
  - `osm_type` en `osm_id`, samen uniek
  - `naam`; zonder naam wordt het "Weekmarkt <plaats>"
  - `plaats`, `land`, `latitude` en `longitude`
  - `openingstijden`: de ruwe OSM-tekst
  - `marktdagen smallint[]` (0 = zondag), `tijden` en `maanden`, voor seizoensmarkten
  - `leesbaar` (boolean): of de parser de tekst begreep
  - `website`, `actief`, `laatst_gesynct`, `bron`, `claimed_by_user_id`
  - een wijzigingentabel, zoals bij winkels
- **Wat meedoet:** `amenity=marketplace` met `opening_hours` waarin een weekdag staat. Niet mee doen:
  - `24/7`, "Always open" en pleinen zonder dagen; dat is het plein zelf, geen markt.
  - Namen met rommelmarkt, vlooienmarkt of kerstmarkt; die horen bij de verkopen.
- **Parser.** Eén parser voor de eenvoudige vorm "dag(en) tijd(en)" met `;` ertussen en optioneel `PH off`. Daarmee is 86% van NL en 87% van BE te lezen.
  - Maanden (`Mar-Dec`) en weeknummers (`Su[1]`) zijn een uitbreiding.
  - Wat de parser niet begrijpt, krijgt `leesbaar = false`. Dan toont de popup de ruwe tekst en komt de markt in het Telegram-overzicht ter controle.
  - Kies in fase 0 waar de parser draait: in SQL zoals de winkels-sync, of in een nieuwe edge function `markten-sync`. Voor een edge function is eerst akkoord nodig.
- **Kaart en popup.**
  - Een eigen pin in de vorm van een marktkraam.
  - De popup toont de marktdagen in gewone taal ("vrijdag 8:00–13:00"), het label "Vandaag markt" en de bestaande routeknop (zoals `stopWinkel`).
- **Pagina's.**
  - `/weekmarkt/<plaats>`: één markt is genoeg, want mensen zoeken op "weekmarkt <plaats>". Dat zijn 251 plaatsen.
  - `/weekmarkt/` per provincie.
  - `/weekmarkt/vandaag` en een pagina per dag, van `/weekmarkt/maandag` tot `/weekmarkt/zondag`. De nachtelijke build ververst ze elke dag.
  - Gegevens voor Google: `ItemList` met `Place`, geen `Event`. Een vaste weekmarkt heeft geen losse datum, en een Event zonder geldige datum geeft fouten in Search Console.
- **Marktdagen aanvullen** via de webzoektocht die de oliebollenimport al gebruikt. Dat komt later, niet in deze fase. "Mis je een markt?" komt in fase 7.

## Fase 4: van de boer (M)

- **Nieuwe tabel `boerplekken`**, met RLS en zonder policies; lezen gaat via een RPC of een vast bestand. Velden:
  - `soort`: `winkel` of `automaat`
  - `aanbod text[]`: een vaste lijst van eieren, melk, kaas, vlees, aardappelen, groente, fruit, aardbeien, honing, bloemen, planten en brandhout
  - `biologisch` en `zelfbediening`, plus dezelfde OSM-, plaats- en sync-velden als hierboven
- **Waar het aanbod vandaan komt:** `vending=*`, `produce=*` en `product=*` uit OSM, vertaald naar de vaste lijst. Brood, pizza, ijs en snoep doen niet mee.
- **Eén pin per plek.** Een automaat binnen 100 m van een boerderijwinkel wordt geen eigen pin, maar komt bij het aanbod van die winkel ("ook een automaat: eieren, melk"). Dat gaat om 23 automaten in NL en 14 in BE.
- **Titels zonder naam:** naar het eerste product, dus "Eierautomaat", "Melkautomaat" of "Aardappelautomaat". Met een `operator` erbij: "Eierautomaat van <operator>".
- **Filter in de laag:** knopjes per product, zoals Eieren, Melk, Kaas, Aardappelen en **Honing**. Honing is in OSM dun: 9 automaten en een paar winkels. Fase 7 vult dat aan.
- **Pagina's.**
  - `/boerderijwinkel/<plaats>` vanaf 2 plekken in de plaats. Dat zijn 258 plaatsen.
  - Zijn er automaten, dan staan die in de titel ("Boerderijwinkels en eierautomaten in <plaats>"). Daaronder het blok "binnen 10 km".
  - Eierautomaten krijgen geen eigen pagina's: maar 12 plaatsen hebben er 2 of meer.
- **Verwacht resultaat:** ongeveer 730 pins in NL en 680 in BE.
- **Fairsy en andere kaarten niet overnemen.** Fairsy heeft 2.468 plekken. Er is een concept-mail om samenwerking; Christian verstuurt die later zelf.

## Fase 5: minibiebs en weggeefkastjes (S/M)

- **Nieuwe tabel `ruilkastjes`**, met RLS en zonder policies, en dezelfde OSM-, plaats- en sync-velden als hierboven.
  - `soort`: `minibieb` (`amenity=public_bookcase`) of `weggeefkast` (`amenity=give_box`).
  - Zonder naam wordt de titel "Minibieb <straat>" als `addr:street` bekend is, anders "Minibieb in <plaats>". Voor weggeefkastjes net zo.
- **Kaart.**
  - Een kleine pin, die pas verschijnt als je inzoomt (spelregel 2).
  - De popup krijgt een korte uitleg: "Neem een boek, breng een boek" en "Neem wat je nodig hebt, geef wat je over hebt", in vier talen. Daaronder de routeknop.
- **Pagina's:** `/minibieb/<plaats>` vanaf 3 kastjes (ongeveer 250 plaatsen), met een kaart, en weggeefkastjes als blok. Daarnaast een indexpagina `/minibieb/`.
- **Let op:** deze plekken veranderen vaak en zijn zelden gecontroleerd. Juist hier is "Klopt dit nog?" voor vaste plekken later het meest nodig.

## Fase 6: tijdbalk (M)

Eén balk boven de kaart: **Nu, Vandaag, Dit weekend, Komende 30 dagen, Altijd**.

- Verkopen werken op datum, oliebollen op periode, weekmarkten op `marktdagen`.
- Winkels en boerplekken werken op openingstijden als die leesbaar zijn. Anders staan ze alleen onder "Altijd".
- Minibiebs en weggeefkastjes staan altijd onder "Altijd".

## Fase 7: plek melden, voor zelfpluk, honing en Repair Cafés (M)

Christian wil zelfpluk, honing en Repair Cafés echt op de kaart. Ze staan nog niet in een eerdere fase, omdat er geen bruikbare gegevens zijn, niet omdat we willen wachten:

- **Zelfpluk:** 0 in OSM.
- **Honing:** 9 automaten in OSM. Ook 140 imkers, bijna zonder adres en vaak zonder verkoop aan huis.
- **Repair Cafés:** 30 in OSM. De echte lijst staat bij Repair Café zelf; hun koppeling gaf een 403, en overnemen zonder toestemming mag niet.

De aanpak:

- **Een knop "Mis je een plek? Meld hem"** op de kaart en op elke laagpagina.
  - Meldingen komen in de bestaande wachtrij en via Telegram, net als de oliebollen-aanmeldingen (`oliebollen-aanmelden.html`, `oliebollen_aanmelden`).
  - Pas na goedkeuring komt een plek op de kaart.
- **Nieuwe soorten voor meldingen:** zelfpluk, honing aan huis, Repair Café, en weekmarkt. Ze krijgen een eigen tabel; geen OSM-data, dus ook geen ODbL-share-alike.
- **Samenwerking:**
  - Mails aan Repair Café en Fairsy; concepten bestaan, Christian verstuurt ze zelf.
  - Met toestemming worden Repair Cafés een eigen laag, met de eerstvolgende datum.
- **Pagina's** pas als er per laag genoeg gemelde plekken zijn, met dezelfde drempels als spelregel 6.

## Buiten deze opdracht

- Complete OSM-landbestanden importeren, of één groot datamodel voor alle soorten plekken. Kijk daar opnieuw naar bij een start in Duitsland.
- "Klopt dit nog?" voor vaste plekken. Dat komt apart, met het ontwerp van de verkopen.

## Meten

In `/admin` komt het zoekbezoek per week voor `/weekmarkt`, `/vintage`, `/boerderijwinkel`, `/minibieb` en `/kringloop`, naast oliebollen en rommelmarkt. Gebruik `page_views` (referrer en pad).

Dat is om bij te sturen, bijvoorbeeld een drempel te verlagen of te verhogen. Bouwen wacht er niet op.

## Volgorde en timing

| Fase | Wat | Grootte | Wanneer |
|---|---|---|---|
| 0 | Inventaris | S | direct |
| 2 | Tweedehands en vintage | S | december |
| 1 | Lagenmenu | M | december |
| 3 | Weekmarkten | M | december |
| 4 | Van de boer | M | december |
| 5 | Minibiebs en weggeefkastjes | S/M | december of begin januari |
| | App: alle lagen in één release | | begin januari |
| 6 | Tijdbalk | M | januari |
| 7 | Plek melden: zelfpluk, honing, Repair Café | M | januari of februari |

Fase 2 kan vóór fase 1, want die voegt geen knop toe. Fase 3 tot en met 5 komen pas na het lagenmenu, omdat alles standaard aan staat en je dus moet kunnen uitzetten. Elke fase start pas na akkoord.
