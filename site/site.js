// ═══════════════════════════════════════════════════════════════════════
// YardiGo website: teksten in vier talen en het menu op de telefoon.
//
// Pagina's staan in het Nederlands in de HTML (goed voor Google); dit
// script vertaalt elementen met data-i18n="sleutel" naar de taal van de
// bezoeker. Volgorde: ?lang= in de link, eerder gekozen taal, domein
// (yardigo.de = Duits), taal van de browser, anders Nederlands.
// Vertalen: data-i18n (tekst), data-i18n-aria (aria-label),
// data-i18n-placeholder (placeholder), data-i18n-title (title). Zelfde sleutelstijl als index.html.
// Geen em-dashes in teksten voor bezoekers.
// ═══════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  var TALEN = ['nl', 'en', 'fr', 'de'];

  var T = {
    nl: {
    'acc.login': 'Inloggen', 'og.title': 'Organisator', 'og.loading': 'Organisator laden…', 'og.notFound': 'Deze organisator staat (nog) niet op YardiGo.', 'og.metaDesc': '{n}: komende markten, tijden, entree en een kraam huren.', 'og.ok': 'Organisator bevestigd door YardiGo', 'og.markets': '{n} komende markten in {p} plaatsen', 'og.marketsOne': '1 komende markt', 'og.been': '{n} eerdere markten op YardiGo', 'og.upcoming': 'Komende markten', 'og.none': 'Nu geen markten gepland. Kijk later nog eens.', 'og.practical': 'Praktische informatie', 'og.times': 'Tijden', 'og.entry': 'Entree', 'og.good': 'Goed om te weten', 'og.stall': 'Een kraam huren', 'og.stallBtn': 'Kraam reserveren', 'og.contact': 'Contact', 'og.photos': 'Foto\'s', 'og.photoN': 'Foto {n} van {t} groter bekijken', 'og.cancelled': 'Gaat niet door', 'og.cta': 'Organiseer je zelf markten?', 'og.ctaBtn': 'Zet ze gratis op YardiGo', 'og.fac.parkeren': 'Parkeren', 'og.fac.toilet': 'Toilet', 'og.fac.eten': 'Eten en drinken', 'og.fac.overdekt': 'Overdekt', 'og.fac.pin': 'Pinnen mogelijk', 'og.fac.rolstoel': 'Rolstoeltoegankelijk', 'og.fac.honden': 'Honden welkom', 'og.fac.kinderen': 'Leuk voor kinderen', 'og.fac.gratis': 'Gratis entree', 'org.claimTitle': 'Ben jij de organisator van deze markt?', 'org.claimViews': 'Deze markt is al {n} keer bekeken op YardiGo.', 'org.claimText': 'Beheer hem gratis: pas tijden en tekst aan, zie hoeveel mensen komen en vertel bezoekers wat ze kunnen verwachten.', 'org.claimBtn': 'Beheer deze markt gratis', 'org.pending': 'Je aanvraag om deze markt te beheren wordt bekeken.', 'org.mine': 'Jij beheert deze markt.', 'org.mineBtn': 'Naar Mijn markten', 'org.all': 'Bekijk al hun markten', 'org.site': 'Naar hun website: {s}', 'org.by': 'Georganiseerd door', 'acc.mine': 'Mijn account', 'sh.title': 'Standhouders', 'sh.self': 'Zelf aangemeld', 'sh.selfInfo': 'Deze standhouders hebben zelf gemeld dat ze hier staan. De organisator heeft dat niet bevestigd.', 'sh.join': 'Sta jij hier ook met een kraam? Laat bezoekers weten dat je er bent.', 'sh.joinBtn': 'Meld je kraam aan', 'sh.report': 'Klopt niet?', 'sh.reportAsk': 'Wat klopt er niet aan deze standhouder op deze markt?', 'sh.reportThanks': 'Bedankt, we kijken ernaar.', 'sh.onDays': 'Alleen op {d}', 'sh.upcoming': 'Hier sta ik binnenkort', 'sh.none': 'Nog geen markten gepland. Kijk later nog eens.', 'sh.been1': 'Stond al op 1 markt', 'sh.beenN': 'Stond al op {n} markten', 'sh.since': 'Op YardiGo sinds {d}', 'sh.ok': 'Gecontroleerd door YardiGo', 'sh.pay': 'Betalen', 'sh.contact': 'Contact', 'sh.offer': 'Aanbod', 'sh.links': 'Volg ons', 'sh.notFound': 'Deze kraam staat (nog) niet op YardiGo.', 'sh.loading': 'Kraam laden…', 'sh.cta': 'Heb je zelf een kraam?', 'sh.ctaBtn': 'Maak gratis je eigen pagina', 'sh.where': 'Staat meestal in', 'sh.type.snoep': 'Snoep en koek', 'sh.type.eten': 'Eten en drinken', 'sh.type.foodtruck': 'Foodtruck', 'sh.type.oliebollen': 'Oliebollen', 'sh.type.tweedehands': 'Tweedehands en vintage', 'sh.type.ambacht': 'Ambacht en handgemaakt', 'sh.type.planten': 'Planten en bloemen', 'sh.type.speelgoed': 'Speelgoed', 'sh.type.boeken': 'Boeken', 'sh.type.kleding': 'Kleding', 'sh.type.overig': 'Overig', 'sh.feat.handgemaakt': 'Handgemaakt', 'sh.feat.vegan': 'Vegan', 'sh.feat.glutenvrij': 'Glutenvrij', 'sh.feat.biologisch': 'Biologisch', 'sh.feat.lokaal': 'Lokaal', 'sh.feat.kindvriendelijk': 'Kindvriendelijk', 'sh.pay.contant': 'Contant', 'sh.pay.pin': 'Pin', 'sh.pay.tikkie': 'Tikkie', 'share.title': 'Delen', 'share.market': 'Deel deze markt', 'share.sale': 'Deel deze verkoop', 'share.whatsapp': 'WhatsApp', 'share.facebook': 'Facebook', 'share.copy': 'Kopieer link', 'share.copied': 'Link gekopieerd', 'kr.title': 'Kramen en standhouders', 'kr.lede': 'Zoek een kraam en zie op welke markten hij binnenkort staat.', 'kr.search': 'Zoeken', 'kr.searchPh': 'Naam, plaats of wat ze verkopen', 'kr.region': 'Provincie', 'kr.all': 'Alle', 'kr.sort': 'Sorteren', 'kr.sortSoon': 'Binnenkort', 'kr.sortNear': 'Dichtbij', 'kr.sortNew': 'Nieuwste', 'kr.sortName': 'Naam', 'kr.types': 'Soort kraam', 'kr.next': 'Staat op', 'kr.more': 'en nog {n} andere markten', 'kr.noneYet': 'Nog geen markten gepland', 'kr.n': '{n} kramen', 'kr.n1': '1 kraam', 'kr.empty': 'Geen kramen gevonden. Probeer een andere zoekterm.', 'kr.error': 'De kramen konden niet geladen worden. Probeer het later nog eens.',
      'nav.map': 'Kaart', 'nav.agenda': 'Agenda', 'nav.routes': 'Rommelroutes', 'nav.driveway': 'Opritverkoop', 'nav.shops': 'Winkels',
      'nav.organisers': 'Voor organisatoren', 'nav.post': 'Op de kaart zetten', 'home.allPost': 'Alles wat je kunt aanmelden', 'nav.menu': 'Menu', 'nav.home': 'YardiGo, naar de startpagina',
      'type.market': 'Markt', 'type.markets': 'Markten', 'type.fair': 'Beurs', 'type.fairs': 'Beurzen', 'type.xmas': 'Kerstmarkten', 'type.xmasHint': 'Alleen kerstmarkten tonen', 'type.route': 'Rommelroute', 'type.driveway': 'Opritverkoop', 'type.shop': 'Winkel', 'type.shops': 'Winkels',
      'shop.thrift': 'Kringloop', 'shop.secondhand': 'Tweedehands', 'shop.antique': 'Antiek en brocante', 'shop.charity': 'Goed doel', 'shop.vintage': 'Vintage',
      'shop.books': 'Tweedehands boeken', 'shop.records': 'Tweedehands platen', 'shop.furniture': 'Tweedehands meubels', 'shop.kids': 'Tweedehands voor kinderen', 'shop.bikes': 'Tweedehands fietsen',
      'when.weekend': 'Dit weekend', 'when.all': 'Alles', 'sf.knop': 'Sfeerbeeld: uitleg', 'sf.kop': 'Sfeerbeeld', 'sf.verkoop': 'Van deze verkoop is nog geen foto.', 'sf.verkoopDoe': 'Jouw verkoop? Plaats je foto of affiche', 'sf.plek': 'Van deze plek is nog geen foto.', 'sf.plekDoe': 'Foto toevoegen', 'nav.nacht': 'Nachtstand', 'land.kies': 'Land', 'land.nl': 'Nederland', 'land.be': 'België', 'land.de': 'Duitsland', 'land.fr': 'Frankrijk', 'land.alles': 'Alles', 'home.listSoon': 'Binnenkort', 'home.listSoonNear': 'Binnenkort rond {p}', 'when.today': 'Vandaag', 'when.date': 'Datum', 'when.now': 'Nu',
      'state.openUntil': 'Open tot {t}', 'state.opensAt': 'Gaat om {t} open', 'state.closed': 'Gesloten', 'state.closesSoon': 'Sluit over {d}',
      'trust.organiser': 'Bevestigd door organisator', 'trust.checked': 'Gecontroleerd op {d}',
      'act.addRound': '+ Rondje', 'act.inRound': 'In rondje', 'act.route': 'Route', 'act.openMap': 'Open de kaart', 'act.alert': 'Melding aanzetten',
      'act.startRoute': 'Rommelroute starten', 'act.more': 'Meer',
      'foot.discover': 'Ontdekken', 'foot.organise': 'Organiseren', 'foot.about': 'YardiGo', 'foot.privacy': 'Privacy', 'foot.terms': 'Voorwaarden',
      'foot.app': 'De app', 'foot.nocookies': 'Geen cookiemuur: YardiGo volgt je niet.', 'foot.osm': 'Kaartgegevens en winkels: © OpenStreetMap-bijdragers',
      'foot.domains': 'yardigo.nl, yardigo.be en yardigo.de', 'foot.lang': 'Taal'
    },
    en: {
    'acc.login': 'Log in', 'og.title': 'Organiser', 'og.loading': 'Loading organiser…', 'og.notFound': 'This organiser is not on YardiGo (yet).', 'og.metaDesc': '{n}: upcoming markets, times, entry and renting a stall.', 'og.ok': 'Organiser verified by YardiGo', 'og.markets': '{n} upcoming markets in {p} places', 'og.marketsOne': '1 upcoming market', 'og.been': '{n} earlier markets on YardiGo', 'og.upcoming': 'Upcoming markets', 'og.none': 'No markets planned right now. Check back later.', 'og.practical': 'Practical information', 'og.times': 'Times', 'og.entry': 'Entry', 'og.good': 'Good to know', 'og.stall': 'Renting a stall', 'og.stallBtn': 'Book a stall', 'og.contact': 'Contact', 'og.photos': 'Photos', 'og.photoN': 'View photo {n} of {t} larger', 'og.cancelled': 'Cancelled', 'og.cta': 'Do you organise markets yourself?', 'og.ctaBtn': 'Add them to YardiGo for free', 'og.fac.parkeren': 'Parking', 'og.fac.toilet': 'Toilets', 'og.fac.eten': 'Food and drinks', 'og.fac.overdekt': 'Indoor', 'og.fac.pin': 'Card payment', 'og.fac.rolstoel': 'Wheelchair accessible', 'og.fac.honden': 'Dogs welcome', 'og.fac.kinderen': 'Fun for kids', 'og.fac.gratis': 'Free entry', 'org.claimTitle': 'Are you the organiser of this market?', 'org.claimViews': 'This market has been viewed {n} times on YardiGo.', 'org.claimText': 'Manage it for free: update times and text, see how many people are coming and tell visitors what to expect.', 'org.claimBtn': 'Manage this market for free', 'org.pending': 'Your request to manage this market is being reviewed.', 'org.mine': 'You manage this market.', 'org.mineBtn': 'Go to My markets', 'org.all': 'See all their markets', 'org.site': 'To their website: {s}', 'org.by': 'Organised by', 'acc.mine': 'My account', 'sh.title': 'Stallholders', 'sh.self': 'Self-registered', 'sh.selfInfo': 'These stallholders said themselves that they will be here. The organiser has not confirmed this.', 'sh.join': 'Do you have a stall here too? Let visitors know you are there.', 'sh.joinBtn': 'Add your stall', 'sh.report': 'Not right?', 'sh.reportAsk': 'What is wrong about this stallholder at this market?', 'sh.reportThanks': 'Thanks, we will look into it.', 'sh.onDays': 'Only on {d}', 'sh.upcoming': 'Where to find me soon', 'sh.none': 'No markets planned yet. Check back later.', 'sh.been1': 'Has been at 1 market', 'sh.beenN': 'Has been at {n} markets', 'sh.since': 'On YardiGo since {d}', 'sh.ok': 'Checked by YardiGo', 'sh.pay': 'Payment', 'sh.contact': 'Contact', 'sh.offer': 'What we sell', 'sh.links': 'Follow us', 'sh.notFound': 'This stall is not on YardiGo (yet).', 'sh.loading': 'Loading stall…', 'sh.cta': 'Do you have a stall yourself?', 'sh.ctaBtn': 'Create your own page for free', 'sh.where': 'Usually found in', 'sh.type.snoep': 'Sweets and biscuits', 'sh.type.eten': 'Food and drinks', 'sh.type.foodtruck': 'Food truck', 'sh.type.oliebollen': 'Oliebollen', 'sh.type.tweedehands': 'Second-hand and vintage', 'sh.type.ambacht': 'Crafts and handmade', 'sh.type.planten': 'Plants and flowers', 'sh.type.speelgoed': 'Toys', 'sh.type.boeken': 'Books', 'sh.type.kleding': 'Clothing', 'sh.type.overig': 'Other', 'sh.feat.handgemaakt': 'Handmade', 'sh.feat.vegan': 'Vegan', 'sh.feat.glutenvrij': 'Gluten-free', 'sh.feat.biologisch': 'Organic', 'sh.feat.lokaal': 'Local', 'sh.feat.kindvriendelijk': 'Kid-friendly', 'sh.pay.contant': 'Cash', 'sh.pay.pin': 'Card', 'sh.pay.tikkie': 'Tikkie', 'share.title': 'Share', 'share.market': 'Share this market', 'share.sale': 'Share this sale', 'share.whatsapp': 'WhatsApp', 'share.facebook': 'Facebook', 'share.copy': 'Copy link', 'share.copied': 'Link copied', 'kr.title': 'Stalls and stallholders', 'kr.lede': 'Find a stall and see which markets it will be at soon.', 'kr.search': 'Search', 'kr.searchPh': 'Name, place or what they sell', 'kr.region': 'Province', 'kr.all': 'All', 'kr.sort': 'Sort by', 'kr.sortSoon': 'Coming up', 'kr.sortNear': 'Nearby', 'kr.sortNew': 'Newest', 'kr.sortName': 'Name', 'kr.types': 'Type of stall', 'kr.next': 'At', 'kr.more': 'and {n} more markets', 'kr.noneYet': 'No markets planned yet', 'kr.n': '{n} stalls', 'kr.n1': '1 stall', 'kr.empty': 'No stalls found. Try another search.', 'kr.error': 'Could not load the stalls. Please try again later.',
      'nav.map': 'Map', 'nav.agenda': 'Calendar', 'nav.routes': 'Yard sale routes', 'nav.driveway': 'Driveway sales', 'nav.shops': 'Shops',
      'nav.organisers': 'For organisers', 'nav.post': 'Add to the map', 'home.allPost': 'Everything you can add', 'nav.menu': 'Menu', 'nav.home': 'YardiGo, go to the home page',
      'type.market': 'Market', 'type.markets': 'Markets', 'type.fair': 'Fair', 'type.fairs': 'Fairs', 'type.xmas': 'Christmas markets', 'type.xmasHint': 'Show only Christmas markets', 'type.route': 'Yard sale route', 'type.driveway': 'Driveway sale', 'type.shop': 'Shop', 'type.shops': 'Shops',
      'shop.thrift': 'Thrift store', 'shop.secondhand': 'Second-hand', 'shop.antique': 'Antiques and brocante', 'shop.charity': 'Charity shop', 'shop.vintage': 'Vintage',
      'shop.books': 'Second-hand books', 'shop.records': 'Second-hand records', 'shop.furniture': 'Second-hand furniture', 'shop.kids': 'Second-hand for kids', 'shop.bikes': 'Second-hand bikes',
      'when.weekend': 'This weekend', 'when.all': 'All', 'sf.knop': 'Illustration: more info', 'sf.kop': 'Illustration', 'sf.verkoop': 'There is no photo of this sale yet.', 'sf.verkoopDoe': 'Your sale? Add your photo or poster', 'sf.plek': 'There is no photo of this place yet.', 'sf.plekDoe': 'Add a photo', 'nav.nacht': 'Dark mode', 'land.kies': 'Country', 'land.nl': 'Netherlands', 'land.be': 'Belgium', 'land.de': 'Germany', 'land.fr': 'France', 'land.alles': 'All', 'home.listSoon': 'Coming up', 'home.listSoonNear': 'Coming up around {p}', 'when.today': 'Today', 'when.date': 'Date', 'when.now': 'Now',
      'state.openUntil': 'Open until {t}', 'state.opensAt': 'Opens at {t}', 'state.closed': 'Closed', 'state.closesSoon': 'Closes in {d}',
      'trust.organiser': 'Confirmed by the organiser', 'trust.checked': 'Checked on {d}',
      'act.addRound': '+ Trip', 'act.inRound': 'In trip', 'act.route': 'Directions', 'act.openMap': 'Open the map', 'act.alert': 'Turn on alerts',
      'act.startRoute': 'Start a yard sale route', 'act.more': 'More',
      'foot.discover': 'Discover', 'foot.organise': 'Organise', 'foot.about': 'YardiGo', 'foot.privacy': 'Privacy', 'foot.terms': 'Terms',
      'foot.app': 'The app', 'foot.nocookies': 'No cookie wall: YardiGo does not track you.', 'foot.osm': 'Map data and shops: © OpenStreetMap contributors',
      'foot.domains': 'yardigo.nl, yardigo.be and yardigo.de', 'foot.lang': 'Language'
    },
    fr: {
    'acc.login': 'Se connecter', 'og.title': 'Organisateur', 'og.loading': 'Chargement de l’organisateur…', 'og.notFound': 'Cet organisateur n’est pas (encore) sur YardiGo.', 'og.metaDesc': '{n} : marchés à venir, horaires, entrée et location d’un stand.', 'og.ok': 'Organisateur vérifié par YardiGo', 'og.markets': '{n} marchés à venir dans {p} localités', 'og.marketsOne': '1 marché à venir', 'og.been': '{n} marchés précédents sur YardiGo', 'og.upcoming': 'Marchés à venir', 'og.none': 'Aucun marché prévu pour le moment.', 'og.practical': 'Infos pratiques', 'og.times': 'Horaires', 'og.entry': 'Entrée', 'og.good': 'Bon à savoir', 'og.stall': 'Louer un stand', 'og.stallBtn': 'Réserver un stand', 'og.contact': 'Contact', 'og.photos': 'Photos', 'og.photoN': 'Agrandir la photo {n} sur {t}', 'og.cancelled': 'Annulé', 'og.cta': 'Vous organisez vous-même des marchés ?', 'og.ctaBtn': 'Ajoutez-les gratuitement à YardiGo', 'og.fac.parkeren': 'Parking', 'og.fac.toilet': 'Toilettes', 'og.fac.eten': 'Boissons et restauration', 'og.fac.overdekt': 'Couvert', 'og.fac.pin': 'Paiement par carte', 'og.fac.rolstoel': 'Accessible en fauteuil roulant', 'og.fac.honden': 'Chiens bienvenus', 'og.fac.kinderen': 'Sympa pour les enfants', 'og.fac.gratis': 'Entrée gratuite', 'org.claimTitle': 'Vous organisez ce marché ?', 'org.claimViews': 'Ce marché a déjà été consulté {n} fois sur YardiGo.', 'org.claimText': 'Gérez-le gratuitement : modifiez horaires et texte, voyez combien de personnes viennent et dites aux visiteurs à quoi s’attendre.', 'org.claimBtn': 'Gérer ce marché gratuitement', 'org.pending': 'Votre demande pour gérer ce marché est en cours d’examen.', 'org.mine': 'Vous gérez ce marché.', 'org.mineBtn': 'Vers Mes marchés', 'org.all': 'Voir tous leurs marchés', 'org.site': 'Vers leur site : {s}', 'org.by': 'Organisé par', 'acc.mine': 'Mon compte', 'sh.title': 'Exposants', 'sh.self': 'Inscrit lui-même', 'sh.selfInfo': 'Ces exposants ont indiqué eux-mêmes qu’ils seront présents. L’organisateur ne l’a pas confirmé.', 'sh.join': 'Vous avez aussi un stand ici ? Faites-le savoir aux visiteurs.', 'sh.joinBtn': 'Inscrire votre stand', 'sh.report': 'Pas correct ?', 'sh.reportAsk': 'Qu’est-ce qui n’est pas correct pour cet exposant sur ce marché ?', 'sh.reportThanks': 'Merci, nous allons vérifier.', 'sh.onDays': 'Seulement le {d}', 'sh.upcoming': 'Où me trouver bientôt', 'sh.none': 'Aucun marché prévu pour le moment.', 'sh.been1': 'A déjà participé à 1 marché', 'sh.beenN': 'A déjà participé à {n} marchés', 'sh.since': 'Sur YardiGo depuis {d}', 'sh.ok': 'Vérifié par YardiGo', 'sh.pay': 'Paiement', 'sh.contact': 'Contact', 'sh.offer': 'Ce que nous vendons', 'sh.links': 'Suivez-nous', 'sh.notFound': 'Ce stand n’est pas (encore) sur YardiGo.', 'sh.loading': 'Chargement du stand…', 'sh.cta': 'Vous avez vous-même un stand ?', 'sh.ctaBtn': 'Créez gratuitement votre page', 'sh.where': 'Présent surtout en', 'sh.type.snoep': 'Bonbons et biscuits', 'sh.type.eten': 'Boissons et restauration', 'sh.type.foodtruck': 'Food truck', 'sh.type.oliebollen': 'Beignets (oliebollen)', 'sh.type.tweedehands': 'Seconde main et vintage', 'sh.type.ambacht': 'Artisanat et fait main', 'sh.type.planten': 'Plantes et fleurs', 'sh.type.speelgoed': 'Jouets', 'sh.type.boeken': 'Livres', 'sh.type.kleding': 'Vêtements', 'sh.type.overig': 'Autre', 'sh.feat.handgemaakt': 'Fait main', 'sh.feat.vegan': 'Végan', 'sh.feat.glutenvrij': 'Sans gluten', 'sh.feat.biologisch': 'Bio', 'sh.feat.lokaal': 'Local', 'sh.feat.kindvriendelijk': 'Pour les enfants', 'sh.pay.contant': 'Espèces', 'sh.pay.pin': 'Carte', 'sh.pay.tikkie': 'Tikkie', 'share.title': 'Partager', 'share.market': 'Partager ce marché', 'share.sale': 'Partager cette vente', 'share.whatsapp': 'WhatsApp', 'share.facebook': 'Facebook', 'share.copy': 'Copier le lien', 'share.copied': 'Lien copié', 'kr.title': 'Stands et exposants', 'kr.lede': 'Trouvez un stand et voyez sur quels marchés il sera bientôt.', 'kr.search': 'Rechercher', 'kr.searchPh': 'Nom, lieu ou ce qu’ils vendent', 'kr.region': 'Province', 'kr.all': 'Tous', 'kr.sort': 'Trier', 'kr.sortSoon': 'Bientôt', 'kr.sortNear': 'À proximité', 'kr.sortNew': 'Les plus récents', 'kr.sortName': 'Nom', 'kr.types': 'Type de stand', 'kr.next': 'Présent à', 'kr.more': 'et {n} autres marchés', 'kr.noneYet': 'Aucun marché prévu pour le moment', 'kr.n': '{n} stands', 'kr.n1': '1 stand', 'kr.empty': 'Aucun stand trouvé. Essayez une autre recherche.', 'kr.error': 'Impossible de charger les stands. Réessayez plus tard.',
      'nav.map': 'Carte', 'nav.agenda': 'Agenda', 'nav.routes': 'Circuits brocante', 'nav.driveway': 'Ventes sur allée', 'nav.shops': 'Boutiques',
      'nav.organisers': 'Pour les organisateurs', 'nav.post': 'Ajouter à la carte', 'home.allPost': 'Tout ce que vous pouvez ajouter', 'nav.menu': 'Menu', 'nav.home': 'YardiGo, vers la page d’accueil',
      'type.market': 'Marché', 'type.markets': 'Marchés', 'type.fair': 'Bourse', 'type.fairs': 'Bourses', 'type.xmas': 'Marchés de Noël', 'type.xmasHint': 'Afficher seulement les marchés de Noël', 'type.route': 'Circuit brocante', 'type.driveway': 'Vente sur allée', 'type.shop': 'Boutique', 'type.shops': 'Boutiques',
      'shop.thrift': 'Ressourcerie', 'shop.secondhand': 'Seconde main', 'shop.antique': 'Antiquités et brocante', 'shop.charity': 'Boutique solidaire', 'shop.vintage': 'Vintage',
      'shop.books': 'Livres d’occasion', 'shop.records': 'Disques d’occasion', 'shop.furniture': 'Meubles d’occasion', 'shop.kids': 'Seconde main pour enfants', 'shop.bikes': 'Vélos d’occasion',
      'when.weekend': 'Ce week-end', 'when.all': 'Tout', 'sf.knop': 'Image d’illustration : en savoir plus', 'sf.kop': 'Image d’illustration', 'sf.verkoop': 'Pas encore de photo de cette vente.', 'sf.verkoopDoe': 'Votre vente ? Ajoutez votre photo ou affiche', 'sf.plek': 'Pas encore de photo de ce lieu.', 'sf.plekDoe': 'Ajouter une photo', 'nav.nacht': 'Mode nuit', 'land.kies': 'Pays', 'land.nl': 'Pays-Bas', 'land.be': 'Belgique', 'land.de': 'Allemagne', 'land.fr': 'France', 'land.alles': 'Tout', 'home.listSoon': 'Bientôt', 'home.listSoonNear': 'Bientôt autour de {p}', 'when.today': 'Aujourd’hui', 'when.date': 'Date', 'when.now': 'Maintenant',
      'state.openUntil': 'Ouvert jusqu’à {t}', 'state.opensAt': 'Ouvre à {t}', 'state.closed': 'Fermé', 'state.closesSoon': 'Ferme dans {d}',
      'trust.organiser': 'Confirmé par l’organisateur', 'trust.checked': 'Vérifié le {d}',
      'act.addRound': '+ Tournée', 'act.inRound': 'Dans la tournée', 'act.route': 'Itinéraire', 'act.openMap': 'Ouvrir la carte', 'act.alert': 'Activer les alertes',
      'act.startRoute': 'Lancer un circuit brocante', 'act.more': 'Plus',
      'foot.discover': 'Découvrir', 'foot.organise': 'Organiser', 'foot.about': 'YardiGo', 'foot.privacy': 'Confidentialité', 'foot.terms': 'Conditions',
      'foot.app': 'L’appli', 'foot.nocookies': 'Pas de mur de cookies : YardiGo ne vous suit pas.', 'foot.osm': 'Données cartographiques et boutiques : © contributeurs OpenStreetMap',
      'foot.domains': 'yardigo.nl, yardigo.be et yardigo.de', 'foot.lang': 'Langue'
    },
    de: {
    'acc.login': 'Anmelden', 'og.title': 'Veranstalter', 'og.loading': 'Veranstalter wird geladen…', 'og.notFound': 'Diesen Veranstalter gibt es (noch) nicht auf YardiGo.', 'og.metaDesc': '{n}: kommende Märkte, Zeiten, Eintritt und Stand mieten.', 'og.ok': 'Veranstalter von YardiGo bestätigt', 'og.markets': '{n} kommende Märkte in {p} Orten', 'og.marketsOne': '1 kommender Markt', 'og.been': '{n} frühere Märkte auf YardiGo', 'og.upcoming': 'Kommende Märkte', 'og.none': 'Gerade keine Märkte geplant.', 'og.practical': 'Praktische Infos', 'og.times': 'Zeiten', 'og.entry': 'Eintritt', 'og.good': 'Gut zu wissen', 'og.stall': 'Stand mieten', 'og.stallBtn': 'Stand reservieren', 'og.contact': 'Kontakt', 'og.photos': 'Fotos', 'og.photoN': 'Foto {n} von {t} größer ansehen', 'og.cancelled': 'Fällt aus', 'og.cta': 'Veranstaltest du selbst Märkte?', 'og.ctaBtn': 'Kostenlos auf YardiGo eintragen', 'og.fac.parkeren': 'Parken', 'og.fac.toilet': 'Toiletten', 'og.fac.eten': 'Essen und Trinken', 'og.fac.overdekt': 'Überdacht', 'og.fac.pin': 'Kartenzahlung', 'og.fac.rolstoel': 'Rollstuhlgerecht', 'og.fac.honden': 'Hunde willkommen', 'og.fac.kinderen': 'Toll für Kinder', 'og.fac.gratis': 'Eintritt frei', 'org.claimTitle': 'Veranstaltest du diesen Markt?', 'org.claimViews': 'Dieser Markt wurde schon {n} Mal auf YardiGo angesehen.', 'org.claimText': 'Verwalte ihn kostenlos: Zeiten und Text anpassen, sehen, wie viele kommen, und Besuchern sagen, was sie erwartet.', 'org.claimBtn': 'Diesen Markt kostenlos verwalten', 'org.pending': 'Deine Anfrage, diesen Markt zu verwalten, wird geprüft.', 'org.mine': 'Du verwaltest diesen Markt.', 'org.mineBtn': 'Zu Meine Märkte', 'org.all': 'Alle Märkte ansehen', 'org.site': 'Zu ihrer Website: {s}', 'org.by': 'Veranstaltet von', 'acc.mine': 'Mein Konto', 'sh.title': 'Standbetreiber', 'sh.self': 'Selbst angemeldet', 'sh.selfInfo': 'Diese Standbetreiber haben selbst gemeldet, dass sie hier sind. Der Veranstalter hat das nicht bestätigt.', 'sh.join': 'Hast du hier auch einen Stand? Zeig den Besuchern, dass du da bist.', 'sh.joinBtn': 'Stand anmelden', 'sh.report': 'Stimmt nicht?', 'sh.reportAsk': 'Was stimmt bei diesem Standbetreiber auf diesem Markt nicht?', 'sh.reportThanks': 'Danke, wir schauen es uns an.', 'sh.onDays': 'Nur am {d}', 'sh.upcoming': 'Hier bin ich bald', 'sh.none': 'Noch keine Märkte geplant.', 'sh.been1': 'War schon auf 1 Markt', 'sh.beenN': 'War schon auf {n} Märkten', 'sh.since': 'Auf YardiGo seit {d}', 'sh.ok': 'Von YardiGo geprüft', 'sh.pay': 'Bezahlen', 'sh.contact': 'Kontakt', 'sh.offer': 'Angebot', 'sh.links': 'Folge uns', 'sh.notFound': 'Diesen Stand gibt es (noch) nicht auf YardiGo.', 'sh.loading': 'Stand wird geladen…', 'sh.cta': 'Hast du selbst einen Stand?', 'sh.ctaBtn': 'Erstell kostenlos deine Seite', 'sh.where': 'Meist zu finden in', 'sh.type.snoep': 'Süßigkeiten und Gebäck', 'sh.type.eten': 'Essen und Trinken', 'sh.type.foodtruck': 'Foodtruck', 'sh.type.oliebollen': 'Oliebollen', 'sh.type.tweedehands': 'Secondhand und Vintage', 'sh.type.ambacht': 'Handwerk und Handgemachtes', 'sh.type.planten': 'Pflanzen und Blumen', 'sh.type.speelgoed': 'Spielzeug', 'sh.type.boeken': 'Bücher', 'sh.type.kleding': 'Kleidung', 'sh.type.overig': 'Sonstiges', 'sh.feat.handgemaakt': 'Handgemacht', 'sh.feat.vegan': 'Vegan', 'sh.feat.glutenvrij': 'Glutenfrei', 'sh.feat.biologisch': 'Bio', 'sh.feat.lokaal': 'Regional', 'sh.feat.kindvriendelijk': 'Kinderfreundlich', 'sh.pay.contant': 'Bar', 'sh.pay.pin': 'Karte', 'sh.pay.tikkie': 'Tikkie', 'share.title': 'Teilen', 'share.market': 'Diesen Markt teilen', 'share.sale': 'Diesen Verkauf teilen', 'share.whatsapp': 'WhatsApp', 'share.facebook': 'Facebook', 'share.copy': 'Link kopieren', 'share.copied': 'Link kopiert', 'kr.title': 'Stände und Standbetreiber', 'kr.lede': 'Finde einen Stand und sieh, auf welchen Märkten er bald ist.', 'kr.search': 'Suchen', 'kr.searchPh': 'Name, Ort oder was sie verkaufen', 'kr.region': 'Provinz', 'kr.all': 'Alle', 'kr.sort': 'Sortieren', 'kr.sortSoon': 'Demnächst', 'kr.sortNear': 'In der Nähe', 'kr.sortNew': 'Neueste', 'kr.sortName': 'Name', 'kr.types': 'Art des Stands', 'kr.next': 'Auf', 'kr.more': 'und {n} weitere Märkte', 'kr.noneYet': 'Noch keine Märkte geplant', 'kr.n': '{n} Stände', 'kr.n1': '1 Stand', 'kr.empty': 'Keine Stände gefunden. Versuch eine andere Suche.', 'kr.error': 'Die Stände konnten nicht geladen werden. Versuch es später noch einmal.',
      'nav.map': 'Karte', 'nav.agenda': 'Kalender', 'nav.routes': 'Hofflohmärkte', 'nav.driveway': 'Garagenverkäufe', 'nav.shops': 'Läden',
      'nav.organisers': 'Für Veranstalter', 'nav.post': 'Auf die Karte setzen', 'home.allPost': 'Alles, was du eintragen kannst', 'nav.menu': 'Menü', 'nav.home': 'YardiGo, zur Startseite',
      'type.market': 'Markt', 'type.markets': 'Märkte', 'type.fair': 'Börse', 'type.fairs': 'Börsen', 'type.xmas': 'Weihnachtsmärkte', 'type.xmasHint': 'Nur Weihnachtsmärkte zeigen', 'type.route': 'Hofflohmarkt', 'type.driveway': 'Garagenverkauf', 'type.shop': 'Laden', 'type.shops': 'Läden',
      'shop.thrift': 'Gebrauchtwarenhaus', 'shop.secondhand': 'Second Hand', 'shop.antique': 'Antiquitäten und Trödel', 'shop.charity': 'Sozialkaufhaus', 'shop.vintage': 'Vintage',
      'shop.books': 'Gebrauchte Bücher', 'shop.records': 'Gebrauchte Schallplatten', 'shop.furniture': 'Gebrauchte Möbel', 'shop.kids': 'Second Hand für Kinder', 'shop.bikes': 'Gebrauchte Fahrräder',
      'when.weekend': 'Dieses Wochenende', 'when.all': 'Alle', 'sf.knop': 'Symbolbild: mehr dazu', 'sf.kop': 'Symbolbild', 'sf.verkoop': 'Von diesem Verkauf gibt es noch kein Foto.', 'sf.verkoopDoe': 'Dein Verkauf? Füge dein Foto oder Plakat hinzu', 'sf.plek': 'Von diesem Ort gibt es noch kein Foto.', 'sf.plekDoe': 'Foto hinzufügen', 'nav.nacht': 'Nachtmodus', 'land.kies': 'Land', 'land.nl': 'Niederlande', 'land.be': 'Belgien', 'land.de': 'Deutschland', 'land.fr': 'Frankreich', 'land.alles': 'Alle', 'home.listSoon': 'Demnächst', 'home.listSoonNear': 'Demnächst um {p}', 'when.today': 'Heute', 'when.date': 'Datum', 'when.now': 'Jetzt',
      'state.openUntil': 'Geöffnet bis {t}', 'state.opensAt': 'Öffnet um {t}', 'state.closed': 'Geschlossen', 'state.closesSoon': 'Schließt in {d}',
      'trust.organiser': 'Vom Veranstalter bestätigt', 'trust.checked': 'Geprüft am {d}',
      'act.addRound': '+ Tour', 'act.inRound': 'In der Tour', 'act.route': 'Route', 'act.openMap': 'Karte öffnen', 'act.alert': 'Benachrichtigung an',
      'act.startRoute': 'Hofflohmarkt starten', 'act.more': 'Mehr',
      'foot.discover': 'Entdecken', 'foot.organise': 'Veranstalten', 'foot.about': 'YardiGo', 'foot.privacy': 'Datenschutz', 'foot.terms': 'AGB',
      'foot.app': 'Die App', 'foot.nocookies': 'Keine Cookie-Wand: YardiGo verfolgt dich nicht.', 'foot.osm': 'Kartendaten und Läden: © OpenStreetMap-Mitwirkende',
      'foot.domains': 'yardigo.nl, yardigo.be und yardigo.de', 'foot.lang': 'Sprache'
    }
  };

  // Teksten van de startpagina en de kaartpagina.
  Object.assign(T.nl, {
    'map.radius': 'Afstand', 'map.allTypes': 'Alle soorten', 'map.search': 'Zoek', 'map.here': 'Rond het midden van de kaart', 'map.sortNear': 'Dichtstbij eerst', 'map.sortTime': 'Vroegst eerst', 'map.locate': 'Mijn locatie', 'map.more': 'Zoom in voor de rest ({n})',
    'loc.mine': 'jouw locatie',
    'home.title': 'Rommelmarkten, rommelroutes en opritverkopen bij jou in de buurt',
    'home.live': 'Dit weekend {n} verkopen op de kaart', 'home.where': 'Waar ben je?', 'home.wherePh': 'Plaats of postcode',
    'home.locate': 'Gebruik mijn locatie', 'home.when': 'Wanneer?', 'home.next': 'Volgend weekend',
    'home.ctaNear': 'Toon {n} verkopen rond {p}', 'home.ctaAll': 'Toon {n} verkopen op de kaart',
    'home.listNear': 'Dit weekend rond {p}', 'home.listAll': 'Dit weekend', 'home.listToday': 'Vandaag', 'home.listNext': 'Volgend weekend',
    'home.nearest': 'Dichtstbij eerst', 'home.byTime': 'Op dag en tijd', 'home.allN': 'Alle {n} op de kaart', 'home.none': 'Geen verkopen gevonden. Kijk verder weg of kies een andere dag.',
    'home.whatTitle': 'Wat je op YardiGo vindt', 'home.whatCount': '{n} komende verkopen in {p} plaatsen',
    'home.tMarket': 'Rommelmarkten', 'home.tMarketTxt': 'Ook vlooien-, boeken- en kofferbakmarkten.',
    'home.tRoute': 'Rommelroutes', 'home.tRouteTxt': 'Een hele buurt verkoopt op dezelfde dag vanaf de oprit.',
    'home.tDriveway': 'Opritverkoop', 'home.tDrivewayTxt': 'Eén huishouden verkoopt vanuit de garage of de tuin.',
    'home.tShops': 'Winkels', 'home.tShopsTxt': 'Kringloop, antiek en brocante, met openingstijden. Binnenkort op de kaart.',
    'home.orgTitle': 'Organiseer je iets? Zet het op de kaart.', 'home.orgTxt': 'Gratis, en meestal dezelfde dag online. Een foto van je affiche is genoeg.',
    'home.cities': 'Rommelmarkten per plaats', 'home.locFail': 'Je locatie is niet beschikbaar. Typ een plaats.', 'home.placeFail': 'Die plaats kennen we niet. Probeer een andere naam of een postcode.',
    'map.inView': '{n} verkopen in dit gebied', 'map.resize': 'Sleep om de kaart groter of kleiner te maken', 'map.resetSplit': 'Kaart en lijst terugzetten', 'map.meldPlek': 'Mis je een plek? Meld hem aan', 'map.noneInView': 'Hier is in deze periode niets. Zoom uit of kies een andere dag.',
    'map.view': 'Bekijk', 'map.zoomIn': 'Inzoomen', 'map.zoomOut': 'Uitzoomen', 'map.now': 'Nu bezig', 'map.until': 'tot {t}', 'map.poster': 'Met affiche of foto',
    'map.alsoDays': '{d}', 'map.approx': 'Locatie bij benadering', 'map.backHome': 'Terug naar de startpagina',
    'map.filters': 'Filters', 'map.list': 'Lijst', 'map.map': 'Kaart', 'time.until': 'tot', 'time.and': 'en', 'unit.km': 'km'
  });
  Object.assign(T.en, {
    'map.radius': 'Distance', 'map.allTypes': 'All types', 'map.search': 'Search', 'map.here': 'Around the centre of the map', 'map.sortNear': 'Nearest first', 'map.sortTime': 'Earliest first', 'map.locate': 'My location', 'map.more': 'Zoom in for the rest ({n})',
    'loc.mine': 'your location',
    'home.title': 'Flea markets, yard sale routes and driveway sales near you',
    'home.live': 'This weekend {n} sales on the map', 'home.where': 'Where are you?', 'home.wherePh': 'Town or postcode',
    'home.locate': 'Use my location', 'home.when': 'When?', 'home.next': 'Next weekend',
    'home.ctaNear': 'Show {n} sales around {p}', 'home.ctaAll': 'Show {n} sales on the map',
    'home.listNear': 'This weekend around {p}', 'home.listAll': 'This weekend', 'home.listToday': 'Today', 'home.listNext': 'Next weekend',
    'home.nearest': 'Nearest first', 'home.byTime': 'By day and time', 'home.allN': 'All {n} on the map', 'home.none': 'No sales found. Look further away or pick another day.',
    'home.whatTitle': 'What you find on YardiGo', 'home.whatCount': '{n} upcoming sales in {p} places',
    'home.tMarket': 'Flea markets', 'home.tMarketTxt': 'Also book markets and car boot sales.',
    'home.tRoute': 'Yard sale routes', 'home.tRouteTxt': 'A whole neighbourhood sells from their driveways on the same day.',
    'home.tDriveway': 'Driveway sales', 'home.tDrivewayTxt': 'One household sells from the garage or the garden.',
    'home.tShops': 'Shops', 'home.tShopsTxt': 'Thrift, antiques and brocante, with opening hours. Coming soon to the map.',
    'home.orgTitle': 'Organising something? Put it on the map.', 'home.orgTxt': 'Free, and usually online the same day. A photo of your poster is enough.',
    'home.cities': 'Flea markets by town', 'home.locFail': 'Your location is not available. Type a town.', 'home.placeFail': 'We do not know that place. Try another name or a postcode.',
    'map.inView': '{n} sales in this area', 'map.resize': 'Drag to make the map bigger or smaller', 'map.resetSplit': 'Reset map and list', 'map.meldPlek': 'Missing a place? Add it', 'map.noneInView': 'Nothing here in this period. Zoom out or pick another day.',
    'map.view': 'View', 'map.zoomIn': 'Zoom in', 'map.zoomOut': 'Zoom out', 'map.now': 'On right now', 'map.until': 'until {t}', 'map.poster': 'With poster or photo',
    'map.alsoDays': '{d}', 'map.approx': 'Approximate location', 'map.backHome': 'Back to the home page',
    'map.filters': 'Filters', 'map.list': 'List', 'map.map': 'Map', 'time.until': 'to', 'time.and': 'and', 'unit.km': 'km'
  });
  Object.assign(T.fr, {
    'map.radius': 'Distance', 'map.allTypes': 'Tous les types', 'map.search': 'Chercher', 'map.here': 'Autour du centre de la carte', 'map.sortNear': 'Les plus proches d’abord', 'map.sortTime': 'Les plus tôt d’abord', 'map.locate': 'Ma position', 'map.more': 'Zoomez pour voir le reste ({n})',
    'loc.mine': 'votre position',
    'home.title': 'Brocantes, circuits brocante et ventes sur allée près de chez vous',
    'home.live': 'Ce week-end, {n} ventes sur la carte', 'home.where': 'Où êtes-vous ?', 'home.wherePh': 'Ville ou code postal',
    'home.locate': 'Utiliser ma position', 'home.when': 'Quand ?', 'home.next': 'Week-end prochain',
    'home.ctaNear': 'Voir {n} ventes autour de {p}', 'home.ctaAll': 'Voir {n} ventes sur la carte',
    'home.listNear': 'Ce week-end autour de {p}', 'home.listAll': 'Ce week-end', 'home.listToday': 'Aujourd’hui', 'home.listNext': 'Week-end prochain',
    'home.nearest': 'Les plus proches d’abord', 'home.byTime': 'Par jour et heure', 'home.allN': 'Les {n} sur la carte', 'home.none': 'Aucune vente trouvée. Cherchez plus loin ou choisissez un autre jour.',
    'home.whatTitle': 'Ce que vous trouvez sur YardiGo', 'home.whatCount': '{n} ventes à venir dans {p} localités',
    'home.tMarket': 'Brocantes', 'home.tMarketTxt': 'Aussi marchés aux puces, aux livres et vide-coffres.',
    'home.tRoute': 'Circuits brocante', 'home.tRouteTxt': 'Tout un quartier vend devant chez soi le même jour.',
    'home.tDriveway': 'Ventes sur allée', 'home.tDrivewayTxt': 'Un ménage vend depuis le garage ou le jardin.',
    'home.tShops': 'Boutiques', 'home.tShopsTxt': 'Ressourceries, antiquités et brocante, avec horaires. Bientôt sur la carte.',
    'home.orgTitle': 'Vous organisez quelque chose ? Mettez-le sur la carte.', 'home.orgTxt': 'Gratuit, et en ligne le jour même le plus souvent. Une photo de votre affiche suffit.',
    'home.cities': 'Brocantes par ville', 'home.locFail': 'Votre position n’est pas disponible. Tapez une ville.', 'home.placeFail': 'Nous ne connaissons pas ce lieu. Essayez un autre nom ou un code postal.',
    'map.inView': '{n} ventes dans cette zone', 'map.resize': 'Faites glisser pour agrandir ou réduire la carte', 'map.resetSplit': 'Rétablir la carte et la liste', 'map.meldPlek': 'Il manque un lieu ? Signalez-le', 'map.noneInView': 'Rien ici pour cette période. Dézoomez ou choisissez un autre jour.',
    'map.view': 'Voir', 'map.zoomIn': 'Zoomer', 'map.zoomOut': 'Dézoomer', 'map.now': 'En cours', 'map.until': 'jusqu’à {t}', 'map.poster': 'Avec affiche ou photo',
    'map.alsoDays': '{d}', 'map.approx': 'Position approximative', 'map.backHome': 'Retour à l’accueil',
    'map.filters': 'Filtres', 'map.list': 'Liste', 'map.map': 'Carte', 'time.until': 'à', 'time.and': 'et', 'unit.km': 'km'
  });
  Object.assign(T.de, {
    'map.radius': 'Entfernung', 'map.allTypes': 'Alle Arten', 'map.search': 'Suchen', 'map.here': 'Um die Kartenmitte', 'map.sortNear': 'Nächste zuerst', 'map.sortTime': 'Früheste zuerst', 'map.locate': 'Mein Standort', 'map.more': 'Zoom hinein für den Rest ({n})',
    'loc.mine': 'deinen Standort',
    'home.title': 'Flohmärkte, Hofflohmärkte und Garagenverkäufe in deiner Nähe',
    'home.live': 'Dieses Wochenende {n} Verkäufe auf der Karte', 'home.where': 'Wo bist du?', 'home.wherePh': 'Ort oder Postleitzahl',
    'home.locate': 'Meinen Standort verwenden', 'home.when': 'Wann?', 'home.next': 'Nächstes Wochenende',
    'home.ctaNear': '{n} Verkäufe um {p} zeigen', 'home.ctaAll': '{n} Verkäufe auf der Karte zeigen',
    'home.listNear': 'Dieses Wochenende um {p}', 'home.listAll': 'Dieses Wochenende', 'home.listToday': 'Heute', 'home.listNext': 'Nächstes Wochenende',
    'home.nearest': 'Nächste zuerst', 'home.byTime': 'Nach Tag und Uhrzeit', 'home.allN': 'Alle {n} auf der Karte', 'home.none': 'Keine Verkäufe gefunden. Such weiter weg oder wähl einen anderen Tag.',
    'home.whatTitle': 'Was du auf YardiGo findest', 'home.whatCount': '{n} kommende Verkäufe an {p} Orten',
    'home.tMarket': 'Flohmärkte', 'home.tMarketTxt': 'Auch Bücher- und Kofferraummärkte.',
    'home.tRoute': 'Hofflohmärkte', 'home.tRouteTxt': 'Ein ganzes Viertel verkauft am selben Tag vor der Haustür.',
    'home.tDriveway': 'Garagenverkäufe', 'home.tDrivewayTxt': 'Ein Haushalt verkauft aus der Garage oder dem Garten.',
    'home.tShops': 'Läden', 'home.tShopsTxt': 'Gebrauchtwaren, Antiquitäten und Trödel, mit Öffnungszeiten. Bald auf der Karte.',
    'home.orgTitle': 'Du veranstaltest etwas? Bring es auf die Karte.', 'home.orgTxt': 'Kostenlos und meist am selben Tag online. Ein Foto deines Plakats genügt.',
    'home.cities': 'Flohmärkte nach Ort', 'home.locFail': 'Dein Standort ist nicht verfügbar. Gib einen Ort ein.', 'home.placeFail': 'Diesen Ort kennen wir nicht. Versuch einen anderen Namen oder eine Postleitzahl.',
    'map.inView': '{n} Verkäufe in diesem Gebiet', 'map.resize': 'Ziehen, um die Karte größer oder kleiner zu machen', 'map.resetSplit': 'Karte und Liste zurücksetzen', 'map.meldPlek': 'Fehlt ein Ort? Melde ihn', 'map.noneInView': 'Hier ist in diesem Zeitraum nichts. Zoom heraus oder wähl einen anderen Tag.',
    'map.view': 'Ansehen', 'map.zoomIn': 'Vergrößern', 'map.zoomOut': 'Verkleinern', 'map.now': 'Läuft gerade', 'map.until': 'bis {t}', 'map.poster': 'Mit Plakat oder Foto',
    'map.alsoDays': '{d}', 'map.approx': 'Ungefährer Standort', 'map.backHome': 'Zurück zur Startseite',
    'map.filters': 'Filter', 'map.list': 'Liste', 'map.map': 'Karte', 'time.until': 'bis', 'time.and': 'und', 'unit.km': 'km'
  });

  // Ronde 3.2: garagesales voorop, foto's en affiches, uitleg met Cedrik.
  Object.assign(T.nl, {
    'nav.driveway': 'Garagesales', 'nav.markets': 'Rommelmarkten', 'nav.thrift': 'Kringloopwinkels', 'type.driveway': 'Garagesale',
    'home.title': 'Garagesales, rommelroutes en rommelmarkten bij jou in de buurt',
    'org.title': "Zet je verkoop op de kaart", 'org.lead': "Gratis, en meestal dezelfde dag online. Mensen uit de buurt vinden je op de kaart, in plaats van in een tijdlijn waar je bericht wegzakt.", 'org.whatTitle': "Wat organiseer je?", 'org.garTitle': "Garagesale", 'org.garTxt': "Je verkoopt zelf, vanaf je oprit, uit de garage of in de tuin. Je adres staat pas de dag ervoor op de kaart.", 'org.routeTitle': "Rommelroute", 'org.routeTxt': "Met de straat, de wijk of het hele dorp. Je krijgt een link en een QR-code: buren melden zich zelf aan en jij keurt ze goed.", 'org.marketTitle': "Rommelmarkt of beurs", 'org.marketTxt': "Een markt op één plek: rommelmarkt, kofferbakverkoop, kinderbeurs of vlooienmarkt. Een foto van je affiche is genoeg.", 'org.howTitle': "Zo werkt het", 'org.s1': "Kies wat je organiseert", 'org.s1Txt': "Garagesale, rommelroute of markt. Invullen kan zonder account.", 'org.s2': "Vul datum, tijd en plek in", 'org.s2Txt': "Voeg foto's toe van wat er te koop is, of alleen je affiche.", 'org.s3': "Je staat op de kaart", 'org.s3Txt': "Deel daarna je eigen link in buurtgroepen of via WhatsApp.", 'org.whyTitle': "Waarom YardiGo?", 'org.w1': "Gevonden op de kaart", 'org.w1Txt': "Bezoekers zoeken op afstand en datum, niet op wie het hardst roept.", 'org.w2': "Zichtbaar tot de dag zelf", 'org.w2Txt': "Je verkoop zakt niet weg onder nieuwere berichten.", 'org.w3': "Privacy voorop", 'org.w3Txt': "Geen cookiemuur, en adressen van particulieren pas de dag ervoor.", 'org.faqTitle': "Veelgestelde vragen", 'org.q1': "Wat kost het?", 'org.a1': "Niets. Een verkoop plaatsen is en blijft gratis.", 'org.q2': "Heb ik een account nodig?", 'org.a2': "Invullen kan zonder. Om te publiceren maak je een gratis account met je e-mailadres, zodat je je verkoop later kunt aanpassen. Voor een markt kun je ook alleen een foto van de affiche insturen.", 'org.q3': "Kan ik mijn verkoop later aanpassen of weghalen?", 'org.a3': "Ja. Onder Mijn verkopen in de app pas je tekst, datum, foto's en plek aan, of haal je hem offline.", 'org.q4': "Hoe doen buren mee met een rommelroute?", 'org.a4': "Je krijgt een eigen link en QR-code. Buren melden zich daarmee zelf aan en geven zelf toestemming voor hun adres. Jij keurt ze goed, pas dan komen ze op de kaart. Afmelden kunnen ze altijd zelf.", 'org.q5': "Wat als mijn verkoop niet doorgaat?", 'org.a5': "Haal hem offline in de app, of mail info@yardigo.nl. We halen hem dan dezelfde dag van de kaart.",
    'sp.label': 'Sponsor', 'sp.free': 'Hier jouw bedrijf?', 'sp.freeTxt': 'Word een van onze eerste sponsors en bereik mensen die tweedehands kopen of verkopen.', 'sp.cta': 'Neem contact op', 'sp.aria': 'Sponsors',
    'home.remember': 'Onthoud deze plaats', 'home.showAll': 'Alle verkopen tonen', 'home.locBtn': 'Toon wat er bij mij in de buurt is', 'home.locBusy': 'Even kijken waar je bent…', 'det.loading': 'Verkoop laden…', 'nav.skip': 'Naar de inhoud', 'home.orType': 'of typ een plaats', 'home.layers': 'Lagen op de kaart',
    'home.howTitle': 'Zo werkt YardiGo', 'home.more': 'Lees verder',
    'home.how1': 'Kijk op de kaart', 'home.how1Txt': 'Elke pin is een verkoop met dag en tijd. Geel is een garagesale, oranje een rommelroute, groen een markt.',
    'home.how2': 'Bekijk wat er te koop is', 'home.how2Txt': 'Garagesales laten foto\'s van hun spullen zien. Bij markten en routes zie je het affiche.',
    'home.how3': 'Maak er een dag van', 'home.how3Txt': 'Combineer een paar garagesales met een markt in de buurt en vraag de route op. Kijken is gratis.',
    'home.garTitle': 'Garagesales: kijk vooraf wat er te koop is', 'home.garNear': 'Garagesales rond {p}',
    'home.garTxt': 'Bij een garagesale verkoopt één huishouden vanaf de oprit, of een hele buurt tegelijk op een rommelroute.',
    'home.garNone': 'Nog geen garagesales in de buurt. Ken je er een, of houd je er zelf een?',
    'home.garPost': 'Garagesale aanmelden', 'home.garPostTxt': 'Gratis. Zet er foto\'s van je spullen bij, dan weten kopers wat ze kunnen verwachten.',
    'home.allGar': 'Alle garagesales', 'home.plekTitle': 'Ken je een vindplek die nog niet op de kaart staat?', 'home.plekTxt': 'Een kringloopwinkel, weekmarkt, boerderijwinkel, minibieb of oliebollenkraam: meld hem gratis aan. Wij kijken hem na en zetten hem op de kaart.', 'nav.plekPost': 'Vindplek aanmelden', 'home.marketPost': 'Markt aanmelden',
    'home.photos': '{n} foto\'s', 'home.poster': 'Affiche van {t}', 'img.enlarge': 'Affiche groot bekijken', 'img.close': 'Sluiten', 'home.byType': 'Garagesales eerst'
  });
  Object.assign(T.en, {
    'nav.driveway': 'Garage sales', 'nav.markets': 'Flea markets', 'nav.thrift': 'Thrift stores', 'type.driveway': 'Garage sale',
    'home.title': 'Garage sales, yard sale routes and flea markets near you',
    'org.title': "Put your sale on the map", 'org.lead': "Free, and usually online the same day. People nearby find you on the map, not in a feed where your post sinks out of sight.", 'org.whatTitle': "What are you organising?", 'org.garTitle': "Yard sale", 'org.garTxt': "You sell your own things, from your driveway, garage or garden. Your address only appears on the map the day before.", 'org.routeTitle': "Yard sale route", 'org.routeTxt': "With the street, the neighbourhood or the whole village. You get a link and a QR code: neighbours sign up themselves and you approve them.", 'org.marketTitle': "Flea market or fair", 'org.marketTxt': "A market in one place: flea market, car boot sale, kids’ fair. A photo of your poster is enough.", 'org.howTitle': "How it works", 'org.s1': "Choose what you organise", 'org.s1Txt': "Yard sale, route or market. You can fill it in without an account.", 'org.s2': "Add date, time and place", 'org.s2Txt': "Add photos of what is for sale, or just your poster.", 'org.s3': "You are on the map", 'org.s3Txt': "Then share your own link in local groups or on WhatsApp.", 'org.whyTitle': "Why YardiGo?", 'org.w1': "Found on the map", 'org.w1Txt': "Visitors search by distance and date, not by who shouts loudest.", 'org.w2': "Visible until the day itself", 'org.w2Txt': "Your sale does not sink under newer posts.", 'org.w3': "Privacy first", 'org.w3Txt': "No cookie wall, and private addresses only the day before.", 'org.faqTitle': "Frequently asked questions", 'org.q1': "What does it cost?", 'org.a1': "Nothing. Posting a sale is and stays free.", 'org.q2': "Do I need an account?", 'org.a2': "You can fill it in without one. To publish, you create a free account with your email address, so you can edit your sale later. For a market you can also just send in a photo of the poster.", 'org.q3': "Can I change or remove my sale later?", 'org.a3': "Yes. Under My sales in the app you edit the text, date, photos and place, or take it offline.", 'org.q4': "How do neighbours join a route?", 'org.a4': "You get your own link and QR code. Neighbours use it to sign up and give consent for their own address. You approve them, and only then do they appear on the map. They can always withdraw themselves.", 'org.q5': "What if my sale is cancelled?", 'org.a5': "Take it offline in the app, or email info@yardigo.nl. We remove it from the map the same day.",
    'sp.label': 'Sponsor', 'sp.free': 'Your business here?', 'sp.freeTxt': 'Become one of our first sponsors and reach people who buy and sell second-hand.', 'sp.cta': 'Get in touch', 'sp.aria': 'Sponsors',
    'home.remember': 'Remember this place', 'home.showAll': 'Show all sales', 'home.locBtn': 'Show what is near me', 'home.locBusy': 'Finding your location…', 'det.loading': 'Loading sale…', 'nav.skip': 'Skip to content', 'home.orType': 'or type a town', 'home.layers': 'Map layers',
    'home.howTitle': 'How YardiGo works', 'home.more': 'Read more',
    'home.how1': 'Look at the map', 'home.how1Txt': 'Every pin is a sale with its day and time. Yellow is a garage sale, orange a yard sale route, green a market.',
    'home.how2': 'See what is for sale', 'home.how2Txt': 'Garage sales show photos of their items. For markets and routes you see the poster.',
    'home.how3': 'Make a day of it', 'home.how3Txt': 'Combine a few garage sales with a market nearby and get directions. Browsing is free.',
    'home.garTitle': 'Garage sales: see what is for sale before you go', 'home.garNear': 'Garage sales around {p}',
    'home.garTxt': 'At a garage sale one household sells from the driveway, or a whole neighbourhood at once on a yard sale route.',
    'home.garNone': 'No garage sales nearby yet. Know of one, or holding one yourself?',
    'home.garPost': 'List a garage sale', 'home.garPostTxt': 'Free. Add photos of your items so buyers know what to expect.',
    'home.allGar': 'All garage sales', 'home.plekTitle': 'Know a place that is not on the map yet?', 'home.plekTxt': 'A thrift store, weekly market, farm shop, little free library or oliebollen stall: add it for free. We check it and put it on the map.', 'nav.plekPost': 'Add a place', 'home.marketPost': 'List a market',
    'home.photos': '{n} photos', 'home.poster': 'Poster for {t}', 'img.enlarge': 'View poster full size', 'img.close': 'Close', 'home.byType': 'Garage sales first'
  });
  Object.assign(T.fr, {
    'nav.driveway': 'Ventes de garage', 'nav.markets': 'Brocantes', 'nav.thrift': 'Ressourceries', 'type.driveway': 'Vente de garage',
    'home.title': 'Ventes de garage, circuits brocante et brocantes près de chez vous',
    'org.title': "Mettez votre vente sur la carte", 'org.lead': "Gratuit, et en ligne le jour même le plus souvent. Les gens du quartier vous trouvent sur la carte, pas dans un fil où votre message disparaît.", 'org.whatTitle': "Qu’organisez-vous ?", 'org.garTitle': "Vide-garage", 'org.garTxt': "Vous vendez vos propres affaires, dans l’allée, le garage ou le jardin. Votre adresse n’apparaît sur la carte que la veille.", 'org.routeTitle': "Circuit brocante", 'org.routeTxt': "Avec la rue, le quartier ou tout le village. Vous recevez un lien et un code QR : les voisins s’inscrivent eux-mêmes et vous les validez.", 'org.marketTitle': "Brocante ou bourse", 'org.marketTxt': "Un marché en un seul lieu : brocante, vide-coffre, bourse aux enfants ou marché aux puces. Une photo de votre affiche suffit.", 'org.howTitle': "Comment ça marche", 'org.s1': "Choisissez ce que vous organisez", 'org.s1Txt': "Vide-garage, circuit ou marché. Vous pouvez remplir sans compte.", 'org.s2': "Indiquez la date, l’heure et le lieu", 'org.s2Txt': "Ajoutez des photos de ce qui est à vendre, ou juste votre affiche.", 'org.s3': "Vous êtes sur la carte", 'org.s3Txt': "Partagez ensuite votre lien dans les groupes du quartier ou sur WhatsApp.", 'org.whyTitle': "Pourquoi YardiGo ?", 'org.w1': "Trouvé sur la carte", 'org.w1Txt': "Les visiteurs cherchent par distance et par date, pas selon qui crie le plus fort.", 'org.w2': "Visible jusqu’au jour même", 'org.w2Txt': "Votre vente ne disparaît pas sous les messages plus récents.", 'org.w3': "La vie privée d’abord", 'org.w3Txt': "Pas de mur de cookies, et les adresses des particuliers seulement la veille.", 'org.faqTitle': "Questions fréquentes", 'org.q1': "Combien ça coûte ?", 'org.a1': "Rien. Publier une vente est et reste gratuit.", 'org.q2': "Ai-je besoin d’un compte ?", 'org.a2': "Vous pouvez remplir sans compte. Pour publier, vous créez un compte gratuit avec votre adresse e-mail, pour pouvoir modifier votre vente plus tard. Pour un marché, vous pouvez aussi envoyer simplement une photo de l’affiche.", 'org.q3': "Puis-je modifier ou retirer ma vente plus tard ?", 'org.a3': "Oui. Sous Mes ventes dans l’application, vous modifiez le texte, la date, les photos et le lieu, ou vous la mettez hors ligne.", 'org.q4': "Comment les voisins rejoignent-ils un circuit ?", 'org.a4': "Vous recevez votre propre lien et code QR. Les voisins s’inscrivent avec et donnent eux-mêmes leur accord pour leur adresse. Vous les validez, et ce n’est qu’alors qu’ils apparaissent sur la carte. Ils peuvent toujours se désinscrire eux-mêmes.", 'org.q5': "Et si ma vente n’a pas lieu ?", 'org.a5': "Mettez-la hors ligne dans l’application, ou écrivez à info@yardigo.nl. Nous la retirons de la carte le jour même.",
    'sp.label': 'Sponsor', 'sp.free': 'Votre entreprise ici ?', 'sp.freeTxt': 'Devenez l’un de nos premiers sponsors et touchez les personnes qui achètent et vendent de l’occasion.', 'sp.cta': 'Nous contacter', 'sp.aria': 'Sponsors',
    'home.remember': 'Retenir ce lieu', 'home.showAll': 'Voir toutes les ventes', 'home.locBtn': 'Voir ce qui est près de moi', 'home.locBusy': 'Recherche de votre position…', 'det.loading': 'Chargement de la vente…', 'nav.skip': 'Aller au contenu', 'home.orType': 'ou tapez une ville', 'home.layers': 'Couches de la carte',
    'home.howTitle': 'Comment fonctionne YardiGo', 'home.more': 'Lire la suite',
    'home.how1': 'Regardez la carte', 'home.how1Txt': 'Chaque repère est une vente avec son jour et son heure. Jaune pour une vente de garage, orange pour un circuit brocante, vert pour un marché.',
    'home.how2': 'Voyez ce qui est à vendre', 'home.how2Txt': 'Les ventes de garage montrent des photos de leurs objets. Pour les marchés et les circuits, vous voyez l’affiche.',
    'home.how3': 'Faites-en une journée', 'home.how3Txt': 'Combinez quelques ventes de garage avec un marché proche et obtenez l’itinéraire. Regarder est gratuit.',
    'home.garTitle': 'Ventes de garage : voyez ce qui est à vendre avant d’y aller', 'home.garNear': 'Ventes de garage autour de {p}',
    'home.garTxt': 'Lors d’une vente de garage, un ménage vend devant chez lui, ou tout un quartier en même temps lors d’un circuit brocante.',
    'home.garNone': 'Pas encore de vente de garage près d’ici. Vous en connaissez une, ou vous en organisez une ?',
    'home.garPost': 'Annoncer une vente de garage', 'home.garPostTxt': 'Gratuit. Ajoutez des photos de vos objets pour que les acheteurs sachent à quoi s’attendre.',
    'home.allGar': 'Toutes les ventes de garage', 'home.plekTitle': 'Vous connaissez un lieu qui manque sur la carte ?', 'home.plekTxt': 'Une ressourcerie, un marché, un magasin à la ferme, une boîte à livres ou un stand d’oliebollen : signalez-le gratuitement. Nous le vérifions et l’ajoutons à la carte.', 'nav.plekPost': 'Signaler un lieu', 'home.marketPost': 'Annoncer un marché',
    'home.photos': '{n} photos', 'home.poster': 'Affiche de {t}', 'img.enlarge': 'Voir l’affiche en grand', 'img.close': 'Fermer', 'home.byType': 'Ventes de garage d’abord'
  });
  Object.assign(T.de, {
    'nav.driveway': 'Garagenverkäufe', 'nav.markets': 'Flohmärkte', 'nav.thrift': 'Gebrauchtwarenläden', 'type.driveway': 'Garagenverkauf',
    'home.title': 'Garagenverkäufe, Hofflohmärkte und Flohmärkte in deiner Nähe',
    'org.title': "Bring deinen Verkauf auf die Karte", 'org.lead': "Kostenlos und meist am selben Tag online. Leute aus der Nähe finden dich auf der Karte statt in einem Feed, in dem dein Beitrag untergeht.", 'org.whatTitle': "Was veranstaltest du?", 'org.garTitle': "Hofflohmarkt", 'org.garTxt': "Du verkaufst deine eigenen Sachen, in der Einfahrt, aus der Garage oder im Garten. Deine Adresse erscheint erst am Vortag auf der Karte.", 'org.routeTitle': "Hofflohmarkt-Runde", 'org.routeTxt': "Mit der Straße, dem Viertel oder dem ganzen Dorf. Du bekommst einen Link und einen QR-Code: Nachbarn melden sich selbst an und du bestätigst sie.", 'org.marketTitle': "Flohmarkt oder Börse", 'org.marketTxt': "Ein Markt an einem Ort: Flohmarkt, Kofferraumflohmarkt, Kinderbasar oder Trödelmarkt. Ein Foto deines Plakats genügt.", 'org.howTitle': "So funktioniert es", 'org.s1': "Wähle, was du veranstaltest", 'org.s1Txt': "Hofflohmarkt, Runde oder Markt. Ausfüllen geht ohne Konto.", 'org.s2': "Datum, Uhrzeit und Ort eintragen", 'org.s2Txt': "Füge Fotos von dem hinzu, was verkauft wird, oder nur dein Plakat.", 'org.s3': "Du bist auf der Karte", 'org.s3Txt': "Teile danach deinen eigenen Link in Nachbarschaftsgruppen oder per WhatsApp.", 'org.whyTitle': "Warum YardiGo?", 'org.w1': "Auf der Karte gefunden", 'org.w1Txt': "Besucher suchen nach Entfernung und Datum, nicht danach, wer am lautesten ruft.", 'org.w2': "Sichtbar bis zum Tag selbst", 'org.w2Txt': "Dein Verkauf geht nicht unter neueren Beiträgen unter.", 'org.w3': "Datenschutz zuerst", 'org.w3Txt': "Keine Cookie-Wand, und Adressen von Privatleuten erst am Vortag.", 'org.faqTitle': "Häufige Fragen", 'org.q1': "Was kostet es?", 'org.a1': "Nichts. Einen Verkauf einzutragen ist und bleibt kostenlos.", 'org.q2': "Brauche ich ein Konto?", 'org.a2': "Ausfüllen geht ohne. Zum Veröffentlichen legst du ein kostenloses Konto mit deiner E-Mail-Adresse an, damit du deinen Verkauf später ändern kannst. Für einen Markt kannst du auch nur ein Foto des Plakats einschicken.", 'org.q3': "Kann ich meinen Verkauf später ändern oder entfernen?", 'org.a3': "Ja. Unter Meine Verkäufe in der App änderst du Text, Datum, Fotos und Ort oder nimmst ihn offline.", 'org.q4': "Wie machen Nachbarn bei einer Runde mit?", 'org.a4': "Du bekommst einen eigenen Link und QR-Code. Nachbarn melden sich damit selbst an und stimmen selbst der Anzeige ihrer Adresse zu. Du bestätigst sie, erst dann erscheinen sie auf der Karte. Abmelden können sie sich jederzeit selbst.", 'org.q5': "Was, wenn mein Verkauf ausfällt?", 'org.a5': "Nimm ihn in der App offline oder schreib an info@yardigo.nl. Wir nehmen ihn noch am selben Tag von der Karte.",
    'sp.label': 'Sponsor', 'sp.free': 'Ihr Unternehmen hier?', 'sp.freeTxt': 'Werden Sie einer unserer ersten Sponsoren und erreichen Sie Menschen, die Second-Hand kaufen und verkaufen.', 'sp.cta': 'Kontakt aufnehmen', 'sp.aria': 'Sponsoren',
    'home.remember': 'Diesen Ort merken', 'home.showAll': 'Alle Verkäufe zeigen', 'home.locBtn': 'Zeig, was in meiner Nähe ist', 'home.locBusy': 'Standort wird gesucht…', 'det.loading': 'Verkauf wird geladen…', 'nav.skip': 'Zum Inhalt', 'home.orType': 'oder gib einen Ort ein', 'home.layers': 'Kartenebenen',
    'home.howTitle': 'So funktioniert YardiGo', 'home.more': 'Weiterlesen',
    'home.how1': 'Schau auf die Karte', 'home.how1Txt': 'Jede Markierung ist ein Verkauf mit Tag und Uhrzeit. Gelb ist ein Garagenverkauf, orange ein Hofflohmarkt, grün ein Markt.',
    'home.how2': 'Sieh, was verkauft wird', 'home.how2Txt': 'Garagenverkäufe zeigen Fotos ihrer Sachen. Bei Märkten und Hofflohmärkten siehst du das Plakat.',
    'home.how3': 'Mach einen Tag daraus', 'home.how3Txt': 'Kombiniere ein paar Garagenverkäufe mit einem Markt in der Nähe und lass dir die Route zeigen. Schauen ist kostenlos.',
    'home.garTitle': 'Garagenverkäufe: sieh vorher, was es gibt', 'home.garNear': 'Garagenverkäufe um {p}',
    'home.garTxt': 'Beim Garagenverkauf verkauft ein Haushalt vor der Tür, beim Hofflohmarkt ein ganzes Viertel zugleich.',
    'home.garNone': 'Noch keine Garagenverkäufe in der Nähe. Kennst du einen oder machst du selbst einen?',
    'home.garPost': 'Garagenverkauf eintragen', 'home.garPostTxt': 'Kostenlos. Füg Fotos deiner Sachen hinzu, damit Käufer wissen, was sie erwartet.',
    'home.allGar': 'Alle Garagenverkäufe', 'home.plekTitle': 'Du kennst einen Ort, der noch nicht auf der Karte ist?', 'home.plekTxt': 'Ein Gebrauchtwarenhaus, Wochenmarkt, Hofladen, Bücherschrank oder Oliebollen-Stand: melde ihn kostenlos. Wir prüfen ihn und setzen ihn auf die Karte.', 'nav.plekPost': 'Ort melden', 'home.marketPost': 'Markt eintragen',
    'home.photos': '{n} Fotos', 'home.poster': 'Plakat für {t}', 'img.enlarge': 'Plakat groß ansehen', 'img.close': 'Schließen', 'home.byType': 'Garagenverkäufe zuerst'
  });

  // Pagina van één verkoop (/v/{id}).
  Object.assign(T.nl, {
    'det.back': 'Terug naar de kaart', 'det.forSale': 'Wat er te koop is', 'det.about': 'Over deze verkoop', 'det.when': 'Wanneer', 'det.where': 'Waar',
    'det.addrLogin': 'Het huisnummer zie je met een gratis account in de app.', 'det.addrFrom': 'Het adres verschijnt op {d}.',
    'det.approx': 'De kaart toont het gebied, niet het precieze huis.', 'det.route': 'Route', 'det.cal': 'In agenda', 'det.share': 'Delen', 'det.copied': 'Link gekopieerd',
    'det.openApp': 'Bekijk in de app', 'det.photoOf': 'Foto {i} van {n}', 'det.prev': 'Vorige foto', 'det.next': 'Volgende foto',
    'det.day': 'Maak er een dag van', 'det.dayTxt': 'Ook die dag, binnen {k} km', 'det.dayNone': 'Nog niets anders in de buurt op die dag.',
    'det.owner': 'Is dit jouw verkoop? Zet er foto\'s van je spullen bij. Kopers komen eerder als ze zien wat er ligt.', 'det.ownerBtn': 'Foto\'s toevoegen in de app',
    'det.notFound': 'Deze verkoop bestaat niet meer of is al geweest.', 'det.source': 'Bron: {s}'
  });
  Object.assign(T.en, {
    'det.back': 'Back to the map', 'det.forSale': 'What is for sale', 'det.about': 'About this sale', 'det.when': 'When', 'det.where': 'Where',
    'det.addrLogin': 'You see the house number with a free account in the app.', 'det.addrFrom': 'The address appears on {d}.',
    'det.approx': 'The map shows the area, not the exact house.', 'det.route': 'Directions', 'det.cal': 'Add to calendar', 'det.share': 'Share', 'det.copied': 'Link copied',
    'det.openApp': 'View in the app', 'det.photoOf': 'Photo {i} of {n}', 'det.prev': 'Previous photo', 'det.next': 'Next photo',
    'det.day': 'Make a day of it', 'det.dayTxt': 'Also that day, within {k} km', 'det.dayNone': 'Nothing else nearby on that day yet.',
    'det.owner': 'Is this your sale? Add photos of your items. Buyers come sooner when they see what is there.', 'det.ownerBtn': 'Add photos in the app',
    'det.notFound': 'This sale no longer exists or has already taken place.', 'det.source': 'Source: {s}'
  });
  Object.assign(T.fr, {
    'det.back': 'Retour à la carte', 'det.forSale': 'Ce qui est à vendre', 'det.about': 'À propos de cette vente', 'det.when': 'Quand', 'det.where': 'Où',
    'det.addrLogin': 'Le numéro de maison est visible avec un compte gratuit dans l’appli.', 'det.addrFrom': 'L’adresse apparaît le {d}.',
    'det.approx': 'La carte montre la zone, pas la maison exacte.', 'det.route': 'Itinéraire', 'det.cal': 'Ajouter à l’agenda', 'det.share': 'Partager', 'det.copied': 'Lien copié',
    'det.openApp': 'Voir dans l’appli', 'det.photoOf': 'Photo {i} sur {n}', 'det.prev': 'Photo précédente', 'det.next': 'Photo suivante',
    'det.day': 'Faites-en une journée', 'det.dayTxt': 'Le même jour, à moins de {k} km', 'det.dayNone': 'Rien d’autre à proximité ce jour-là pour l’instant.',
    'det.owner': 'C’est votre vente ? Ajoutez des photos de vos objets. Les acheteurs viennent plus vite quand ils voient ce qu’il y a.', 'det.ownerBtn': 'Ajouter des photos dans l’appli',
    'det.notFound': 'Cette vente n’existe plus ou a déjà eu lieu.', 'det.source': 'Source : {s}'
  });
  Object.assign(T.de, {
    'det.back': 'Zurück zur Karte', 'det.forSale': 'Was verkauft wird', 'det.about': 'Über diesen Verkauf', 'det.when': 'Wann', 'det.where': 'Wo',
    'det.addrLogin': 'Die Hausnummer siehst du mit einem kostenlosen Konto in der App.', 'det.addrFrom': 'Die Adresse erscheint am {d}.',
    'det.approx': 'Die Karte zeigt das Gebiet, nicht das genaue Haus.', 'det.route': 'Route', 'det.cal': 'In den Kalender', 'det.share': 'Teilen', 'det.copied': 'Link kopiert',
    'det.openApp': 'In der App ansehen', 'det.photoOf': 'Foto {i} von {n}', 'det.prev': 'Vorheriges Foto', 'det.next': 'Nächstes Foto',
    'det.day': 'Mach einen Tag daraus', 'det.dayTxt': 'Am selben Tag, im Umkreis von {k} km', 'det.dayNone': 'Noch nichts anderes in der Nähe an diesem Tag.',
    'det.owner': 'Ist das dein Verkauf? Füg Fotos deiner Sachen hinzu. Käufer kommen eher, wenn sie sehen, was es gibt.', 'det.ownerBtn': 'Fotos in der App hinzufügen',
    'det.notFound': 'Diesen Verkauf gibt es nicht mehr oder er hat schon stattgefunden.', 'det.source': 'Quelle: {s}'
  });

  // Route en kringloopwinkels op de kaart.
  Object.assign(T.nl, {
    'rt.add': '+ Route', 'rt.in': 'In je route ✓', 'rt.open': 'Jouw route ({n})', 'rt.title': 'Jouw route', 'rt.close': 'Sluiten',
    'rt.empty': 'Nog niets in je route. Kies op de kaart een verkoop of winkel en tik op + Route.',
    'rt.up': 'Eerder', 'rt.down': 'Later', 'rt.remove': 'Uit route halen', 'rt.how': 'Hoe ga je?', 'rt.car': 'Auto', 'rt.bike': 'Fiets', 'rt.walk': 'Lopen',
    'rt.order': 'Zet in de kortste volgorde', 'rt.google': 'Open de route in Google Maps', 'rt.apple': 'Open de route in Apple Maps', 'rt.waze': 'Waze',
    'rt.wazeEach': 'Waze neemt één stop per keer. Kies je volgende stop:', 'rt.wazeTo': 'Navigeer met Waze naar {t}', 'rt.max': 'Google Maps neemt de eerste {n} stops mee.',
    'rt.approx': 'Garagesales en rommelroutes staan als gebied in je route. Het huisnummer zie je in de YardiGo-app vanaf de dag ervoor.', 'rt.approxApp': 'Garagesales en rommelroutes zonder zichtbaar adres staan als gebied in je route. Zodra het adres zichtbaar is (vanaf de dag ervoor), werkt je route zich bij.',
    'rt.share': 'Deel je route', 'rt.shareTitle': 'Mijn snuffelroute op YardiGo', 'rt.copied': 'Link naar je route gekopieerd', 'rt.loaded': 'Gedeelde route geladen: {n} stops',
    'rt.limit': 'Zonder account plan je tot 3 stops. Log in of maak gratis een account om verder te plannen. Je route blijft bewaard.', 'rt.limitBtn': 'Inloggen of gratis account', 'rt.limitLater': 'Niet nu',
    'rt.order': 'Zet in een slimme volgorde', 'rt.ordered': 'Volgorde aangepast: wie vroeg sluit eerst, daarna de dichtstbijzijnde', 'rt.gone': 'Niet meer gevonden: verwijderd of afgelast', 'rt.openAt': 'open {t}', 'rt.shut': 'Gesloten op {d}', 'rt.past': 'Al voorbij', 'rt.notOn': 'Niet op {d}', 'rt.changed': 'Datum gewijzigd: nu {d}', 'rt.sharedName': 'Gedeelde route', 'rt.here': 'Mijn locatie', 'rt.locFail': 'Je locatie is niet beschikbaar.', 'rt.placeFail': 'Die plaats vinden we niet. Probeer een andere naam of een postcode.', 'rt.moved': 'Volgorde aangepast', 'rt.renamed': 'Naam bewaard', 'rt.duplicated': 'Kopie gemaakt', 'rt.deleted': 'Route verwijderd', 'rt.copyOf': '{t} (kopie)', 'rt.untitled': 'Mijn route', 'rt.myRoutes': 'Mijn routes', 'rt.back': 'Terug naar je route', 'rt.name': 'Naam van de route', 'rt.save': 'Bewaren', 'rt.stopsN': '{n} stops', 'rt.delAsk': 'Route verwijderen?', 'rt.yes': 'Ja, verwijderen', 'rt.no': 'Nee', 'rt.rename': 'Naam', 'rt.dup': 'Kopie', 'rt.del': 'Verwijderen', 'rt.newRoute': 'Nieuwe route', 'rt.from': 'vanaf {p}', 'rt.day': 'Je dag', 'rt.date': 'Datum', 'rt.depart': 'Vertrek', 'rt.start': 'Start', 'rt.end': 'Einde', 'rt.none': 'Geen', 'rt.place': 'Een plaats…', 'rt.otherPlace': 'Andere plaats…', 'rt.backToStart': 'Terug naar start', 'rt.placePh': 'Plaats of postcode', 'rt.next': 'Volgende stop', 'rt.navigate': 'Navigeer', 'rt.drag': 'Sleep om de volgorde te wijzigen', 'rt.done': 'Geweest', 'rt.sum': '{n} stops, ongeveer {km} km in vogelvlucht. De afstand over de weg is langer.', 'rt.allDone': 'Alle stops gehad. Veel plezier met je vondsten!', 'rt.parts': 'Je route is te lang voor één link. Open hem deel voor deel.', 'rt.part': 'Deel {i}: {a} t/m {b}', 'rt.suggTitle': 'Ook langs je route', 'rt.min': '{n} min', 'rt.h': '{u} u', 'rt.hmin': '{u} u {m}', 'rt.arrive': 'aankomst {t}', 'rt.wait': '{n} min wachten tot het opent', 'rt.late': 'Je komt om {t} aan, dan is het al dicht', 'rt.visit': 'Bezoektijd', 'rt.stay': '{d} blijven', 'rt.sumRoad': '{km} km, {reis} onderweg, klaar om {klaar}', 'rt.sumApprox': 'Garagesales en rommelroutes staan als gebied in je route: daar is de aankomsttijd een schatting.', 'rt.roadLoading': 'Reistijden laden…', 'rt.roadFail': 'Reistijden zijn nu niet beschikbaar.', 'rt.ordering': 'Volgorde berekenen…', 'rt.orderedRoad': 'Volgorde aangepast op reistijd en openingstijden', 'rt.orderedNot': '{n} stop(s) passen niet in je dag door de openingstijden. Die staan nu achteraan.', 'rt.detour': '{n} min omrijden', 'rt.cleared': 'Route leeggemaakt.', 'rt.undo': 'Ongedaan maken', 'rt.undone': 'Teruggezet', 'rt.suggN1': 'Er ligt nog 1 plek dicht bij je route die die dag open is.', 'rt.suggShops1': 'Er ligt nog 1 kringloopwinkel dicht bij je route.', 'rt.suggN': 'Er liggen nog {n} plekken dicht bij je route die die dag open zijn.', 'rt.suggShops': 'Er liggen nog {n} kringloopwinkels dicht bij je route.', 'rt.suggKm': '{km} km van je route (vogelvlucht)', 'rt.suggNone': 'Niets anders open dicht bij je route op die dag.', 'rt.suggLoading': 'Even zoeken…', 'rt.suggShopsOn': '+ Kringloopwinkels meenemen', 'rt.shareGone': 'Deze gedeelde route bestaat niet meer.', 'rt.inAccount': 'Je routes staan in je account en zijn ook op je andere apparaten te zien.', 'rt.localOnly': 'Je routes staan alleen in deze browser.', 'rt.login': 'Log in om ze in je account te bewaren', 'rt.bigger': 'Paneel groter', 'rt.smaller': 'Paneel kleiner', 'rt.skipped': '{n} stop(s) met een melding laten we uit de navigatie. Los de melding op of kies een andere datum.',
    'rt.clear': 'Route leegmaken', 'rt.added': '{t} staat in je route', 'rt.removed': '{t} is uit je route',
    'map.shopsOn': '+ Kringloopwinkels', 'map.shopsHint': 'Zet kringloopwinkels aan om ze in je route te zetten', 'shop.holidays': 'feestdagen',
    'shop.site': 'Website', 'shop.hours': 'Open', 'shop.osm': 'Uit OpenStreetMap',
    'ob.chip': 'Oliebollen', 'ob.hint': 'Oliebollenkramen op de kaart', 'ob.stall': 'Oliebollenkraam', 'ob.action': 'Oliebollenactie', 'ob.until': 't/m {d}', 'ob.from': 'vanaf {d}', 'ob.on': 'op {d}',
    'ob.now': 'Staat er nu', 'ob.hours': 'Open', 'ob.src': 'Bron: standplaatsvergunning in het Gemeenteblad', 'ob.own': 'Jouw kraam? Vul openingstijden aan', 'ob.legend': 'Oliebollenkraam'
  });
  Object.assign(T.en, {
    'rt.add': '+ Route', 'rt.in': 'In your route ✓', 'rt.open': 'Your route ({n})', 'rt.title': 'Your route', 'rt.close': 'Close',
    'rt.empty': 'Nothing in your route yet. Pick a sale or shop on the map and tap + Route.',
    'rt.up': 'Earlier', 'rt.down': 'Later', 'rt.remove': 'Remove from route', 'rt.how': 'How are you going?', 'rt.car': 'Car', 'rt.bike': 'Bike', 'rt.walk': 'Walk',
    'rt.order': 'Put in the shortest order', 'rt.google': 'Open the route in Google Maps', 'rt.apple': 'Open the route in Apple Maps', 'rt.waze': 'Waze',
    'rt.wazeEach': 'Waze takes one stop at a time. Pick your next stop:', 'rt.wazeTo': 'Navigate with Waze to {t}', 'rt.max': 'Google Maps takes the first {n} stops.',
    'rt.approx': 'Garage sales and yard sale routes are in your route as an area. You see the house number in the YardiGo app from the day before.', 'rt.approxApp': 'Garage sales and yard sale routes without a visible address are in your route as an area. As soon as the address is visible (from the day before), your route updates itself.',
    'rt.share': 'Share your route', 'rt.shareTitle': 'My bargain-hunting route on YardiGo', 'rt.copied': 'Link to your route copied', 'rt.loaded': 'Shared route loaded: {n} stops',
    'rt.limit': 'Without an account you can plan up to 3 stops. Log in or create a free account to keep planning. Your route is kept.', 'rt.limitBtn': 'Log in or free account', 'rt.limitLater': 'Not now',
    'rt.order': 'Put in a smart order', 'rt.ordered': 'Order updated: what closes early first, then the nearest', 'rt.gone': 'No longer found: removed or cancelled', 'rt.openAt': 'open {t}', 'rt.shut': 'Closed on {d}', 'rt.past': 'Already over', 'rt.notOn': 'Not on {d}', 'rt.changed': 'Date changed: now {d}', 'rt.sharedName': 'Shared route', 'rt.here': 'My location', 'rt.locFail': 'Your location is not available.', 'rt.placeFail': 'We cannot find that place. Try another name or a postcode.', 'rt.moved': 'Order updated', 'rt.renamed': 'Name saved', 'rt.duplicated': 'Copy made', 'rt.deleted': 'Route deleted', 'rt.copyOf': '{t} (copy)', 'rt.untitled': 'My route', 'rt.myRoutes': 'My routes', 'rt.back': 'Back to your route', 'rt.name': 'Route name', 'rt.save': 'Save', 'rt.stopsN': '{n} stops', 'rt.delAsk': 'Delete this route?', 'rt.yes': 'Yes, delete', 'rt.no': 'No', 'rt.rename': 'Rename', 'rt.dup': 'Copy', 'rt.del': 'Delete', 'rt.newRoute': 'New route', 'rt.from': 'from {p}', 'rt.day': 'Your day', 'rt.date': 'Date', 'rt.depart': 'Leave at', 'rt.start': 'Start', 'rt.end': 'End', 'rt.none': 'None', 'rt.place': 'A place…', 'rt.otherPlace': 'Another place…', 'rt.backToStart': 'Back to start', 'rt.placePh': 'Town or postcode', 'rt.next': 'Next stop', 'rt.navigate': 'Navigate', 'rt.drag': 'Drag to change the order', 'rt.done': 'Visited', 'rt.sum': '{n} stops, about {km} km as the crow flies. The distance by road is longer.', 'rt.allDone': 'All stops visited. Enjoy your finds!', 'rt.parts': 'Your route is too long for one link. Open it part by part.', 'rt.part': 'Part {i}: {a} to {b}', 'rt.suggTitle': 'Also along your route', 'rt.min': '{n} min', 'rt.h': '{u} h', 'rt.hmin': '{u} h {m}', 'rt.arrive': 'arrive {t}', 'rt.wait': 'wait {n} min until it opens', 'rt.late': 'You arrive at {t}, it is already closed', 'rt.visit': 'Time spent', 'rt.stay': 'stay {d}', 'rt.sumRoad': '{km} km, {reis} travelling, done by {klaar}', 'rt.sumApprox': 'Garage sales and yard sale routes are areas in your route: arrival times there are an estimate.', 'rt.roadLoading': 'Loading travel times…', 'rt.roadFail': 'Travel times are not available right now.', 'rt.ordering': 'Working out the order…', 'rt.orderedRoad': 'Order updated by travel time and opening hours', 'rt.orderedNot': '{n} stop(s) do not fit in your day because of opening hours. They are now at the end.', 'rt.detour': '{n} min detour', 'rt.cleared': 'Route cleared.', 'rt.undo': 'Undo', 'rt.undone': 'Restored', 'rt.suggN1': 'There is 1 more place near your route that is open that day.', 'rt.suggShops1': 'There is 1 more second-hand shop near your route.', 'rt.suggN': 'There are {n} more places near your route that are open that day.', 'rt.suggShops': 'There are {n} more second-hand shops near your route.', 'rt.suggKm': '{km} km from your route (as the crow flies)', 'rt.suggNone': 'Nothing else open near your route that day.', 'rt.suggLoading': 'Searching…', 'rt.suggShopsOn': '+ Include second-hand shops', 'rt.shareGone': 'This shared route no longer exists.', 'rt.inAccount': 'Your routes are saved in your account and available on your other devices.', 'rt.localOnly': 'Your routes are only saved in this browser.', 'rt.login': 'Log in to keep them in your account', 'rt.bigger': 'Larger panel', 'rt.smaller': 'Smaller panel', 'rt.skipped': 'We leave {n} stop(s) with a warning out of the navigation. Solve the warning or pick another date.',
    'rt.clear': 'Clear route', 'rt.added': '{t} is in your route', 'rt.removed': '{t} is out of your route',
    'map.shopsOn': '+ Thrift stores', 'map.shopsHint': 'Turn on thrift stores to add them to your route', 'shop.holidays': 'public holidays',
    'shop.site': 'Website', 'shop.hours': 'Open', 'shop.osm': 'From OpenStreetMap',
    'ob.chip': 'Oliebollen', 'ob.hint': 'Dutch doughnut stalls on the map', 'ob.stall': 'Oliebollen stall', 'ob.action': 'Oliebollen sale', 'ob.until': 'until {d}', 'ob.from': 'from {d}', 'ob.on': 'on {d}',
    'ob.now': 'Open now', 'ob.hours': 'Open', 'ob.src': 'Source: municipal street-trading permit (Gemeenteblad)', 'ob.own': 'Your stall? Add opening hours', 'ob.legend': 'Oliebollen stall'
  });
  Object.assign(T.fr, {
    'rt.add': '+ Itinéraire', 'rt.in': 'Dans l’itinéraire ✓', 'rt.open': 'Votre itinéraire ({n})', 'rt.title': 'Votre itinéraire', 'rt.close': 'Fermer',
    'rt.empty': 'Rien encore dans votre itinéraire. Choisissez une vente ou une boutique sur la carte et touchez + Itinéraire.',
    'rt.up': 'Plus tôt', 'rt.down': 'Plus tard', 'rt.remove': 'Retirer de l’itinéraire', 'rt.how': 'Comment y allez-vous ?', 'rt.car': 'Voiture', 'rt.bike': 'Vélo', 'rt.walk': 'À pied',
    'rt.order': 'Mettre dans l’ordre le plus court', 'rt.google': 'Ouvrir l’itinéraire dans Google Maps', 'rt.apple': 'Ouvrir l’itinéraire dans Plans', 'rt.waze': 'Waze',
    'rt.wazeEach': 'Waze prend un arrêt à la fois. Choisissez le prochain :', 'rt.wazeTo': 'Naviguer avec Waze vers {t}', 'rt.max': 'Google Maps prend les {n} premiers arrêts.',
    'rt.approx': 'Les ventes de garage et circuits brocante figurent comme zone. Le numéro de maison est visible dans l’appli YardiGo dès la veille.', 'rt.approxApp': 'Les ventes de garage et circuits brocante sans adresse visible figurent comme zone. Dès que l’adresse est visible (dès la veille), votre itinéraire se met à jour.',
    'rt.share': 'Partager votre itinéraire', 'rt.shareTitle': 'Mon itinéraire chine sur YardiGo', 'rt.copied': 'Lien vers votre itinéraire copié', 'rt.loaded': 'Itinéraire partagé chargé : {n} arrêts',
    'rt.limit': 'Sans compte, vous planifiez jusqu’à 3 arrêts. Connectez-vous ou créez un compte gratuit pour continuer. Votre itinéraire est conservé.', 'rt.limitBtn': 'Connexion ou compte gratuit', 'rt.limitLater': 'Pas maintenant',
    'rt.order': 'Mettre dans un ordre malin', 'rt.ordered': 'Ordre mis à jour : ce qui ferme tôt d’abord, puis le plus proche', 'rt.gone': 'Introuvable : supprimé ou annulé', 'rt.openAt': 'ouvert {t}', 'rt.shut': 'Fermé le {d}', 'rt.past': 'Déjà passé', 'rt.notOn': 'Pas le {d}', 'rt.changed': 'Date modifiée : maintenant {d}', 'rt.sharedName': 'Itinéraire partagé', 'rt.here': 'Ma position', 'rt.locFail': 'Votre position n’est pas disponible.', 'rt.placeFail': 'Nous ne trouvons pas ce lieu. Essayez un autre nom ou un code postal.', 'rt.moved': 'Ordre mis à jour', 'rt.renamed': 'Nom enregistré', 'rt.duplicated': 'Copie créée', 'rt.deleted': 'Itinéraire supprimé', 'rt.copyOf': '{t} (copie)', 'rt.untitled': 'Mon itinéraire', 'rt.myRoutes': 'Mes itinéraires', 'rt.back': 'Retour à votre itinéraire', 'rt.name': 'Nom de l’itinéraire', 'rt.save': 'Enregistrer', 'rt.stopsN': '{n} arrêts', 'rt.delAsk': 'Supprimer cet itinéraire ?', 'rt.yes': 'Oui, supprimer', 'rt.no': 'Non', 'rt.rename': 'Renommer', 'rt.dup': 'Copier', 'rt.del': 'Supprimer', 'rt.newRoute': 'Nouvel itinéraire', 'rt.from': 'depuis {p}', 'rt.day': 'Votre journée', 'rt.date': 'Date', 'rt.depart': 'Départ', 'rt.start': 'Départ de', 'rt.end': 'Arrivée', 'rt.none': 'Aucun', 'rt.place': 'Un lieu…', 'rt.otherPlace': 'Un autre lieu…', 'rt.backToStart': 'Retour au départ', 'rt.placePh': 'Ville ou code postal', 'rt.next': 'Prochain arrêt', 'rt.navigate': 'Naviguer', 'rt.drag': 'Glissez pour changer l’ordre', 'rt.done': 'Visité', 'rt.sum': '{n} arrêts, environ {km} km à vol d’oiseau. La distance par la route est plus longue.', 'rt.allDone': 'Tous les arrêts sont faits. Bonnes trouvailles !', 'rt.parts': 'Votre itinéraire est trop long pour un seul lien. Ouvrez-le partie par partie.', 'rt.part': 'Partie {i} : {a} à {b}', 'rt.suggTitle': 'Aussi sur votre route', 'rt.min': '{n} min', 'rt.h': '{u} h', 'rt.hmin': '{u} h {m}', 'rt.arrive': 'arrivée {t}', 'rt.wait': 'attendre {n} min l’ouverture', 'rt.late': 'Vous arrivez à {t}, c’est déjà fermé', 'rt.visit': 'Temps sur place', 'rt.stay': 'rester {d}', 'rt.sumRoad': '{km} km, {reis} de trajet, fini à {klaar}', 'rt.sumApprox': 'Les ventes de garage et circuits brocante sont des zones : l’heure d’arrivée y est une estimation.', 'rt.roadLoading': 'Chargement des temps de trajet…', 'rt.roadFail': 'Les temps de trajet ne sont pas disponibles pour le moment.', 'rt.ordering': 'Calcul de l’ordre…', 'rt.orderedRoad': 'Ordre mis à jour selon le trajet et les horaires', 'rt.orderedNot': '{n} arrêt(s) ne rentrent pas dans votre journée à cause des horaires. Ils sont maintenant à la fin.', 'rt.detour': '{n} min de détour', 'rt.cleared': 'Itinéraire vidé.', 'rt.undo': 'Annuler', 'rt.undone': 'Rétabli', 'rt.suggN1': 'Il y a encore 1 lieu près de votre itinéraire, ouvert ce jour-là.', 'rt.suggShops1': 'Il y a encore 1 magasin de seconde main près de votre itinéraire.', 'rt.suggN': 'Il y a encore {n} lieux près de votre itinéraire, ouverts ce jour-là.', 'rt.suggShops': 'Il y a encore {n} magasins de seconde main près de votre itinéraire.', 'rt.suggKm': 'à {km} km de votre itinéraire (à vol d’oiseau)', 'rt.suggNone': 'Rien d’autre d’ouvert près de votre itinéraire ce jour-là.', 'rt.suggLoading': 'Recherche…', 'rt.suggShopsOn': '+ Inclure les magasins de seconde main', 'rt.shareGone': 'Cet itinéraire partagé n’existe plus.', 'rt.inAccount': 'Vos itinéraires sont enregistrés dans votre compte et disponibles sur vos autres appareils.', 'rt.localOnly': 'Vos itinéraires sont enregistrés uniquement dans ce navigateur.', 'rt.login': 'Connectez-vous pour les garder dans votre compte', 'rt.bigger': 'Agrandir le panneau', 'rt.smaller': 'Réduire le panneau', 'rt.skipped': 'Nous laissons {n} arrêt(s) avec un avertissement hors de la navigation. Réglez l’avertissement ou choisissez une autre date.',
    'rt.clear': 'Vider l’itinéraire', 'rt.added': '{t} est dans votre itinéraire', 'rt.removed': '{t} est retiré de votre itinéraire',
    'map.shopsOn': '+ Ressourceries', 'map.shopsHint': 'Affichez les ressourceries pour les ajouter à votre itinéraire', 'shop.holidays': 'jours fériés',
    'shop.site': 'Site web', 'shop.hours': 'Ouvert', 'shop.osm': 'Depuis OpenStreetMap',
    'ob.chip': 'Oliebollen', 'ob.hint': 'Stands d’oliebollen sur la carte', 'ob.stall': 'Stand d’oliebollen', 'ob.action': 'Vente d’oliebollen', 'ob.until': 'jusqu’au {d}', 'ob.from': 'à partir du {d}', 'ob.on': 'le {d}',
    'ob.now': 'Présent maintenant', 'ob.hours': 'Ouvert', 'ob.src': 'Source : permis de stationnement communal (Gemeenteblad)', 'ob.own': 'Votre stand ? Ajoutez les horaires', 'ob.legend': 'Stand d’oliebollen'
  });
  Object.assign(T.de, {
    'rt.add': '+ Route', 'rt.in': 'In deiner Route ✓', 'rt.open': 'Deine Route ({n})', 'rt.title': 'Deine Route', 'rt.close': 'Schließen',
    'rt.empty': 'Noch nichts in deiner Route. Wähl auf der Karte einen Verkauf oder Laden und tipp auf + Route.',
    'rt.up': 'Früher', 'rt.down': 'Später', 'rt.remove': 'Aus der Route nehmen', 'rt.how': 'Wie bist du unterwegs?', 'rt.car': 'Auto', 'rt.bike': 'Rad', 'rt.walk': 'Zu Fuß',
    'rt.order': 'In die kürzeste Reihenfolge bringen', 'rt.google': 'Route in Google Maps öffnen', 'rt.apple': 'Route in Apple Karten öffnen', 'rt.waze': 'Waze',
    'rt.wazeEach': 'Waze nimmt einen Stopp nach dem anderen. Wähl deinen nächsten Stopp:', 'rt.wazeTo': 'Mit Waze zu {t} navigieren', 'rt.max': 'Google Maps nimmt die ersten {n} Stopps mit.',
    'rt.approx': 'Garagenverkäufe und Hofflohmärkte stehen als Gebiet in deiner Route. Die Hausnummer siehst du ab dem Vortag in der YardiGo-App.', 'rt.approxApp': 'Garagenverkäufe und Hofflohmärkte ohne sichtbare Adresse stehen als Gebiet in deiner Route. Sobald die Adresse sichtbar ist (ab dem Vortag), aktualisiert sich deine Route.',
    'rt.share': 'Route teilen', 'rt.shareTitle': 'Meine Stöberroute auf YardiGo', 'rt.copied': 'Link zu deiner Route kopiert', 'rt.loaded': 'Geteilte Route geladen: {n} Stopps',
    'rt.limit': 'Ohne Konto planst du bis zu 3 Stopps. Melde dich an oder erstelle ein kostenloses Konto, um weiterzuplanen. Deine Route bleibt erhalten.', 'rt.limitBtn': 'Anmelden oder kostenloses Konto', 'rt.limitLater': 'Nicht jetzt',
    'rt.order': 'In eine kluge Reihenfolge bringen', 'rt.ordered': 'Reihenfolge angepasst: was früh schließt zuerst, dann das Nächste', 'rt.gone': 'Nicht mehr gefunden: entfernt oder abgesagt', 'rt.openAt': 'geöffnet {t}', 'rt.shut': 'Geschlossen am {d}', 'rt.past': 'Schon vorbei', 'rt.notOn': 'Nicht am {d}', 'rt.changed': 'Datum geändert: jetzt {d}', 'rt.sharedName': 'Geteilte Route', 'rt.here': 'Mein Standort', 'rt.locFail': 'Dein Standort ist nicht verfügbar.', 'rt.placeFail': 'Diesen Ort finden wir nicht. Versuch einen anderen Namen oder eine Postleitzahl.', 'rt.moved': 'Reihenfolge angepasst', 'rt.renamed': 'Name gespeichert', 'rt.duplicated': 'Kopie erstellt', 'rt.deleted': 'Route gelöscht', 'rt.copyOf': '{t} (Kopie)', 'rt.untitled': 'Meine Route', 'rt.myRoutes': 'Meine Routen', 'rt.back': 'Zurück zu deiner Route', 'rt.name': 'Name der Route', 'rt.save': 'Speichern', 'rt.stopsN': '{n} Stopps', 'rt.delAsk': 'Route löschen?', 'rt.yes': 'Ja, löschen', 'rt.no': 'Nein', 'rt.rename': 'Umbenennen', 'rt.dup': 'Kopieren', 'rt.del': 'Löschen', 'rt.newRoute': 'Neue Route', 'rt.from': 'ab {p}', 'rt.day': 'Dein Tag', 'rt.date': 'Datum', 'rt.depart': 'Abfahrt', 'rt.start': 'Start', 'rt.end': 'Ziel', 'rt.none': 'Keins', 'rt.place': 'Ein Ort…', 'rt.otherPlace': 'Anderer Ort…', 'rt.backToStart': 'Zurück zum Start', 'rt.placePh': 'Ort oder Postleitzahl', 'rt.next': 'Nächster Stopp', 'rt.navigate': 'Navigieren', 'rt.drag': 'Ziehen, um die Reihenfolge zu ändern', 'rt.done': 'Besucht', 'rt.sum': '{n} Stopps, etwa {km} km Luftlinie. Die Strecke über die Straße ist länger.', 'rt.allDone': 'Alle Stopps erledigt. Viel Freude mit deinen Funden!', 'rt.parts': 'Deine Route ist zu lang für einen Link. Öffne sie Teil für Teil.', 'rt.part': 'Teil {i}: {a} bis {b}', 'rt.suggTitle': 'Auch auf deinem Weg', 'rt.min': '{n} Min.', 'rt.h': '{u} Std.', 'rt.hmin': '{u} Std. {m}', 'rt.arrive': 'Ankunft {t}', 'rt.wait': '{n} Min. warten, bis es öffnet', 'rt.late': 'Du kommst um {t} an, dann ist schon geschlossen', 'rt.visit': 'Aufenthalt', 'rt.stay': '{d} bleiben', 'rt.sumRoad': '{km} km, {reis} unterwegs, fertig um {klaar}', 'rt.sumApprox': 'Garagenverkäufe und Hofflohmärkte sind Gebiete in deiner Route: die Ankunftszeit dort ist geschätzt.', 'rt.roadLoading': 'Fahrzeiten laden…', 'rt.roadFail': 'Fahrzeiten sind gerade nicht verfügbar.', 'rt.ordering': 'Reihenfolge wird berechnet…', 'rt.orderedRoad': 'Reihenfolge nach Fahrzeit und Öffnungszeiten angepasst', 'rt.orderedNot': '{n} Stopp(s) passen wegen der Öffnungszeiten nicht in deinen Tag. Sie stehen jetzt am Ende.', 'rt.detour': '{n} Min. Umweg', 'rt.cleared': 'Route geleert.', 'rt.undo': 'Rückgängig', 'rt.undone': 'Wiederhergestellt', 'rt.suggN1': 'Es gibt noch 1 Ort nahe deiner Route, der an dem Tag geöffnet ist.', 'rt.suggShops1': 'Es gibt noch 1 Gebrauchtwarenladen nahe deiner Route.', 'rt.suggN': 'Es gibt noch {n} Orte nahe deiner Route, die an dem Tag geöffnet sind.', 'rt.suggShops': 'Es gibt noch {n} Gebrauchtwarenläden nahe deiner Route.', 'rt.suggKm': '{km} km von deiner Route (Luftlinie)', 'rt.suggNone': 'Sonst nichts geöffnet nahe deiner Route an dem Tag.', 'rt.suggLoading': 'Suche…', 'rt.suggShopsOn': '+ Gebrauchtwarenläden einbeziehen', 'rt.shareGone': 'Diese geteilte Route gibt es nicht mehr.', 'rt.inAccount': 'Deine Routen sind in deinem Konto gespeichert und auf deinen anderen Geräten verfügbar.', 'rt.localOnly': 'Deine Routen sind nur in diesem Browser gespeichert.', 'rt.login': 'Melde dich an, um sie in deinem Konto zu speichern', 'rt.bigger': 'Feld größer', 'rt.smaller': 'Feld kleiner', 'rt.skipped': '{n} Stopp(s) mit einem Hinweis lassen wir aus der Navigation. Behebe den Hinweis oder wähl ein anderes Datum.',
    'rt.clear': 'Route leeren', 'rt.added': '{t} ist in deiner Route', 'rt.removed': '{t} ist aus deiner Route',
    'map.shopsOn': '+ Gebrauchtwarenläden', 'map.shopsHint': 'Blende Gebrauchtwarenläden ein, um sie in deine Route aufzunehmen', 'shop.holidays': 'Feiertage',
    'shop.site': 'Website', 'shop.hours': 'Geöffnet', 'shop.osm': 'Aus OpenStreetMap',
    'ob.chip': 'Oliebollen', 'ob.hint': 'Oliebollen-Stände auf der Karte', 'ob.stall': 'Oliebollen-Stand', 'ob.action': 'Oliebollen-Verkauf', 'ob.until': 'bis {d}', 'ob.from': 'ab {d}', 'ob.on': 'am {d}',
    'ob.now': 'Jetzt da', 'ob.hours': 'Geöffnet', 'ob.src': 'Quelle: Standgenehmigung im Gemeenteblad', 'ob.own': 'Dein Stand? Öffnungszeiten ergänzen', 'ob.legend': 'Oliebollen-Stand'
  });

  // Vaste plekken op de kaart (PLAN-winterlagen): weekmarkten, van de boer, minibiebs.
  Object.assign(T.nl, {
    'laag.menu': 'Lagen', 'laag.weekmarkt': 'Weekmarkten', 'laag.boer': 'Van de boer', 'laag.ruilkast': 'Minibiebs', 'laag.inzoomen': 'Zoom in om minibiebs te zien',
    'plek.markt': 'Weekmarkt', 'plek.winkel': 'Boerderijwinkel', 'plek.automaat': 'Automaat van de boer', 'plek.minibieb': 'Minibieb', 'plek.weggeefkast': 'Weggeefkastje',
    'plek.minibiebUitleg': 'Neem een boek, breng een boek.', 'plek.weggeefUitleg': 'Neem wat je nodig hebt, geef wat je over hebt.',
    'plek.vandaag': 'Vandaag markt', 'plek.marktdagen': 'Markt', 'plek.teKoop': 'Te koop', 'plek.ookAutomaat': 'Ook een automaat', 'plek.bio': 'biologisch',
    'aanbod.eieren': 'eieren', 'aanbod.melk': 'melk', 'aanbod.kaas': 'kaas', 'aanbod.vlees': 'vlees', 'aanbod.aardappelen': 'aardappelen', 'aanbod.groente': 'groente',
    'aanbod.fruit': 'fruit', 'aanbod.aardbeien': 'aardbeien', 'aanbod.honing': 'honing', 'aanbod.bloemen': 'bloemen', 'aanbod.planten': 'planten', 'aanbod.brandhout': 'brandhout'
  });
  Object.assign(T.en, {
    'laag.menu': 'Layers', 'laag.weekmarkt': 'Weekly markets', 'laag.boer': 'From the farm', 'laag.ruilkast': 'Little libraries', 'laag.inzoomen': 'Zoom in to see little libraries',
    'plek.markt': 'Weekly market', 'plek.winkel': 'Farm shop', 'plek.automaat': 'Farm vending machine', 'plek.minibieb': 'Little free library', 'plek.weggeefkast': 'Give-away box',
    'plek.minibiebUitleg': 'Take a book, bring a book.', 'plek.weggeefUitleg': 'Take what you need, give what you can spare.',
    'plek.vandaag': 'Market today', 'plek.marktdagen': 'Market', 'plek.teKoop': 'For sale', 'plek.ookAutomaat': 'Also a vending machine', 'plek.bio': 'organic',
    'aanbod.eieren': 'eggs', 'aanbod.melk': 'milk', 'aanbod.kaas': 'cheese', 'aanbod.vlees': 'meat', 'aanbod.aardappelen': 'potatoes', 'aanbod.groente': 'vegetables',
    'aanbod.fruit': 'fruit', 'aanbod.aardbeien': 'strawberries', 'aanbod.honing': 'honey', 'aanbod.bloemen': 'flowers', 'aanbod.planten': 'plants', 'aanbod.brandhout': 'firewood'
  });
  Object.assign(T.fr, {
    'laag.menu': 'Calques', 'laag.weekmarkt': 'Marchés hebdomadaires', 'laag.boer': 'De la ferme', 'laag.ruilkast': 'Boîtes à livres', 'laag.inzoomen': 'Zoomez pour voir les boîtes à livres',
    'plek.markt': 'Marché hebdomadaire', 'plek.winkel': 'Magasin à la ferme', 'plek.automaat': 'Distributeur fermier', 'plek.minibieb': 'Boîte à livres', 'plek.weggeefkast': 'Boîte à dons',
    'plek.minibiebUitleg': 'Prenez un livre, déposez un livre.', 'plek.weggeefUitleg': 'Prenez ce dont vous avez besoin, donnez ce que vous avez en trop.',
    'plek.vandaag': 'Marché aujourd’hui', 'plek.marktdagen': 'Marché', 'plek.teKoop': 'En vente', 'plek.ookAutomaat': 'Aussi un distributeur', 'plek.bio': 'bio',
    'aanbod.eieren': 'œufs', 'aanbod.melk': 'lait', 'aanbod.kaas': 'fromage', 'aanbod.vlees': 'viande', 'aanbod.aardappelen': 'pommes de terre', 'aanbod.groente': 'légumes',
    'aanbod.fruit': 'fruits', 'aanbod.aardbeien': 'fraises', 'aanbod.honing': 'miel', 'aanbod.bloemen': 'fleurs', 'aanbod.planten': 'plantes', 'aanbod.brandhout': 'bois de chauffage'
  });
  Object.assign(T.de, {
    'laag.menu': 'Ebenen', 'laag.weekmarkt': 'Wochenmärkte', 'laag.boer': 'Vom Bauernhof', 'laag.ruilkast': 'Bücherschränke', 'laag.inzoomen': 'Zoome hinein, um Bücherschränke zu sehen',
    'plek.markt': 'Wochenmarkt', 'plek.winkel': 'Hofladen', 'plek.automaat': 'Verkaufsautomat vom Hof', 'plek.minibieb': 'Bücherschrank', 'plek.weggeefkast': 'Verschenkschrank',
    'plek.minibiebUitleg': 'Nimm ein Buch, bring ein Buch.', 'plek.weggeefUitleg': 'Nimm, was du brauchst, gib, was du übrig hast.',
    'plek.vandaag': 'Heute Markt', 'plek.marktdagen': 'Markt', 'plek.teKoop': 'Zu kaufen', 'plek.ookAutomaat': 'Auch ein Automat', 'plek.bio': 'bio',
    'aanbod.eieren': 'Eier', 'aanbod.melk': 'Milch', 'aanbod.kaas': 'Käse', 'aanbod.vlees': 'Fleisch', 'aanbod.aardappelen': 'Kartoffeln', 'aanbod.groente': 'Gemüse',
    'aanbod.fruit': 'Obst', 'aanbod.aardbeien': 'Erdbeeren', 'aanbod.honing': 'Honig', 'aanbod.bloemen': 'Blumen', 'aanbod.planten': 'Pflanzen', 'aanbod.brandhout': 'Brennholz'
  });

  // Routeplanner (/route, site/route.js + site/routepagina.js).
  Object.assign(T.nl, {
    'rp.skip': 'Naar je route', 'nav.planner': 'Routeplanner', 'rp.optimize': 'Optimaliseer route', 'rp.dragHint': 'Sleep om de volgorde aan te passen',
    'rp.emptyTitle': 'Plan je snuffeldag', 'rp.emptyTxt': 'Zet rommelmarkten, garagesales en kringloopwinkels in je route. YardiGo zoekt de slimste volgorde en jij rijdt.', 'rp.toMap': 'Kies stops op de kaart',
    'rp.first': 'Eerste stop', 'rp.overview': 'Route-overzicht', 'rp.total': 'Totaal', 'rp.travel': 'Reistijd', 'rp.stops': 'Stops',
    'rp.tipSmartT': 'Slimme route!', 'rp.tipSmart': 'Deze volgorde past in de openingstijden, met zo min mogelijk reistijd.', 'rp.tipSmartDone': 'Past in de openingstijden. Je bent klaar rond {t}.',
    'rp.tipTryT': 'Tip van Cedrik', 'rp.tipTry': 'Laat YardiGo de slimste volgorde kiezen, met de openingstijden erbij.',
    'rp.tipDoneT': 'Klaar voor vertrek', 'rp.tipDone': 'Je bent klaar rond {t}.', 'rp.tipAddT': 'Nog een stop erbij?', 'rp.tipAdd': 'Kijk onder "Ook langs je route" of zoek verder op de kaart.',
    'rp.share': 'Delen', 'rp.options': 'Route-opties', 'rp.start': 'Start navigatie', 'rp.startPart': 'Start navigatie (deel 1)', 'rp.inGoogle': 'in Google Maps', 'rp.openIn': 'Open in een kaart-app',
    'rp.shareTitle': 'Deel je route', 'rp.shareIntro': 'Wie de link opent, ziet je stops op de kaart en kan de route bewaren of starten.', 'rp.mail': 'E-mail', 'rp.more': 'Meer apps', 'rp.link': 'Link naar je route', 'rp.copy': 'Kopieer',
    'rp.sharePrivacy': 'Je startadres gaat nooit mee. Garagesales staan als gebied in de link.', 'rp.shareText': 'Mijn snuffelroute op YardiGo: {n} stops op {d}.',
    'rp.alsoOpen': 'Ook open langs je route', 'rp.stopN': 'Stop {n}', 'rp.along': 'Langs je route', 'rp.viewSale': 'Bekijk de verkoop', 'rp.nowOpen': 'Nu open', 'rp.pick': 'Kies een stop in je route of een plusje op de kaart.',
    'rp.fit': 'Hele route tonen', 'rp.addrApprox': 'Gebied, het huisnummer zie je in de app', 'rp.loading': 'Laden…', 'rp.backMap': 'Terug naar de kaart', 'rp.bigView': 'Open de routeplanner'
  });
  Object.assign(T.en, {
    'rp.skip': 'Skip to your route', 'nav.planner': 'Route planner', 'rp.optimize': 'Optimise route', 'rp.dragHint': 'Drag to change the order',
    'rp.emptyTitle': 'Plan your bargain-hunting day', 'rp.emptyTxt': 'Put flea markets, garage sales and thrift stores in your route. YardiGo finds the smartest order, you drive.', 'rp.toMap': 'Pick stops on the map',
    'rp.first': 'First stop', 'rp.overview': 'Route overview', 'rp.total': 'Total', 'rp.travel': 'Travel time', 'rp.stops': 'Stops',
    'rp.tipSmartT': 'Smart route!', 'rp.tipSmart': 'This order fits the opening hours with as little travel as possible.', 'rp.tipSmartDone': 'Fits the opening hours. You are done around {t}.',
    'rp.tipTryT': 'Tip from Cedrik', 'rp.tipTry': 'Let YardiGo pick the smartest order, opening hours included.',
    'rp.tipDoneT': 'Ready to go', 'rp.tipDone': 'You are done around {t}.', 'rp.tipAddT': 'One more stop?', 'rp.tipAdd': 'Look under "Also along your route" or search the map.',
    'rp.share': 'Share', 'rp.options': 'Route options', 'rp.start': 'Start navigation', 'rp.startPart': 'Start navigation (part 1)', 'rp.inGoogle': 'in Google Maps', 'rp.openIn': 'Open in a maps app',
    'rp.shareTitle': 'Share your route', 'rp.shareIntro': 'Whoever opens the link sees your stops on the map and can save or start the route.', 'rp.mail': 'Email', 'rp.more': 'More apps', 'rp.link': 'Link to your route', 'rp.copy': 'Copy',
    'rp.sharePrivacy': 'Your start address is never included. Garage sales are shown as an area.', 'rp.shareText': 'My bargain-hunting route on YardiGo: {n} stops on {d}.',
    'rp.alsoOpen': 'Also open along your route', 'rp.stopN': 'Stop {n}', 'rp.along': 'Along your route', 'rp.viewSale': 'View the sale', 'rp.nowOpen': 'Open now', 'rp.pick': 'Pick a stop in your route or a plus on the map.',
    'rp.fit': 'Show whole route', 'rp.addrApprox': 'Area, the house number is in the app', 'rp.loading': 'Loading…', 'rp.backMap': 'Back to the map', 'rp.bigView': 'Open the route planner'
  });
  Object.assign(T.fr, {
    'rp.skip': 'Aller à l’itinéraire', 'nav.planner': 'Planificateur', 'rp.optimize': 'Optimiser l’itinéraire', 'rp.dragHint': 'Faites glisser pour changer l’ordre',
    'rp.emptyTitle': 'Planifiez votre journée chine', 'rp.emptyTxt': 'Ajoutez brocantes, ventes de garage et ressourceries à votre itinéraire. YardiGo trouve l’ordre le plus malin, vous conduisez.', 'rp.toMap': 'Choisir des arrêts sur la carte',
    'rp.first': 'Premier arrêt', 'rp.overview': 'Aperçu de l’itinéraire', 'rp.total': 'Total', 'rp.travel': 'Trajet', 'rp.stops': 'Arrêts',
    'rp.tipSmartT': 'Itinéraire malin !', 'rp.tipSmart': 'Cet ordre respecte les horaires, avec le moins de trajet possible.', 'rp.tipSmartDone': 'Respecte les horaires. Vous avez fini vers {t}.',
    'rp.tipTryT': 'Le conseil de Cedrik', 'rp.tipTry': 'Laissez YardiGo choisir l’ordre le plus malin, horaires compris.',
    'rp.tipDoneT': 'Prêt à partir', 'rp.tipDone': 'Vous avez fini vers {t}.', 'rp.tipAddT': 'Encore un arrêt ?', 'rp.tipAdd': 'Regardez « Aussi sur votre route » ou cherchez sur la carte.',
    'rp.share': 'Partager', 'rp.options': 'Options', 'rp.start': 'Lancer la navigation', 'rp.startPart': 'Lancer la navigation (partie 1)', 'rp.inGoogle': 'dans Google Maps', 'rp.openIn': 'Ouvrir dans une appli de cartes',
    'rp.shareTitle': 'Partager votre itinéraire', 'rp.shareIntro': 'Qui ouvre le lien voit vos arrêts sur la carte et peut enregistrer ou lancer l’itinéraire.', 'rp.mail': 'E-mail', 'rp.more': 'Autres applis', 'rp.link': 'Lien vers votre itinéraire', 'rp.copy': 'Copier',
    'rp.sharePrivacy': 'Votre adresse de départ n’est jamais partagée. Les ventes de garage apparaissent comme zone.', 'rp.shareText': 'Mon itinéraire chine sur YardiGo : {n} arrêts le {d}.',
    'rp.alsoOpen': 'Aussi ouvert sur votre route', 'rp.stopN': 'Arrêt {n}', 'rp.along': 'Sur votre route', 'rp.viewSale': 'Voir la vente', 'rp.nowOpen': 'Ouvert', 'rp.pick': 'Choisissez un arrêt ou un plus sur la carte.',
    'rp.fit': 'Voir tout l’itinéraire', 'rp.addrApprox': 'Zone, le numéro est dans l’appli', 'rp.loading': 'Chargement…', 'rp.backMap': 'Retour à la carte', 'rp.bigView': 'Ouvrir le planificateur'
  });
  Object.assign(T.de, {
    'rp.skip': 'Zu deiner Route', 'nav.planner': 'Routenplaner', 'rp.optimize': 'Route optimieren', 'rp.dragHint': 'Zum Ändern der Reihenfolge ziehen',
    'rp.emptyTitle': 'Plan deinen Stöbertag', 'rp.emptyTxt': 'Pack Flohmärkte, Garagenverkäufe und Gebrauchtwarenläden in deine Route. YardiGo findet die klügste Reihenfolge, du fährst.', 'rp.toMap': 'Stopps auf der Karte wählen',
    'rp.first': 'Erster Stopp', 'rp.overview': 'Routenübersicht', 'rp.total': 'Gesamt', 'rp.travel': 'Fahrzeit', 'rp.stops': 'Stopps',
    'rp.tipSmartT': 'Kluge Route!', 'rp.tipSmart': 'Diese Reihenfolge passt zu den Öffnungszeiten, mit möglichst wenig Fahrzeit.', 'rp.tipSmartDone': 'Passt zu den Öffnungszeiten. Du bist gegen {t} fertig.',
    'rp.tipTryT': 'Tipp von Cedrik', 'rp.tipTry': 'Lass YardiGo die klügste Reihenfolge wählen, mit Öffnungszeiten.',
    'rp.tipDoneT': 'Bereit zur Abfahrt', 'rp.tipDone': 'Du bist gegen {t} fertig.', 'rp.tipAddT': 'Noch ein Stopp?', 'rp.tipAdd': 'Schau unter „Auch an deiner Route“ oder such auf der Karte.',
    'rp.share': 'Teilen', 'rp.options': 'Routenoptionen', 'rp.start': 'Navigation starten', 'rp.startPart': 'Navigation starten (Teil 1)', 'rp.inGoogle': 'in Google Maps', 'rp.openIn': 'In einer Karten-App öffnen',
    'rp.shareTitle': 'Route teilen', 'rp.shareIntro': 'Wer den Link öffnet, sieht deine Stopps auf der Karte und kann die Route speichern oder starten.', 'rp.mail': 'E-Mail', 'rp.more': 'Weitere Apps', 'rp.link': 'Link zu deiner Route', 'rp.copy': 'Kopieren',
    'rp.sharePrivacy': 'Deine Startadresse wird nie geteilt. Garagenverkäufe stehen als Gebiet im Link.', 'rp.shareText': 'Meine Stöberroute auf YardiGo: {n} Stopps am {d}.',
    'rp.alsoOpen': 'Auch geöffnet an deiner Route', 'rp.stopN': 'Stopp {n}', 'rp.along': 'An deiner Route', 'rp.viewSale': 'Verkauf ansehen', 'rp.nowOpen': 'Jetzt geöffnet', 'rp.pick': 'Wähl einen Stopp oder ein Plus auf der Karte.',
    'rp.fit': 'Ganze Route zeigen', 'rp.addrApprox': 'Gebiet, die Hausnummer steht in der App', 'rp.loading': 'Laden…', 'rp.backMap': 'Zurück zur Karte', 'rp.bigView': 'Routenplaner öffnen'
  });

  // Uitleg en keuze bij de routeplanner, kaartknop in de kop (19 dec 2026).
  Object.assign(T.nl, { 'rp.how': 'Hoe werkt het?', 'rp.how1T': 'Kies je stops.', 'rp.how1': 'Tik op de kaart op een verkoop of winkel en zet hem in je route.', 'rp.how2T': 'Stel je dag in.', 'rp.how2': 'Kies bovenaan de datum, je vertrektijd en waar je start.', 'rp.how3T': 'Tik op Optimaliseer route.', 'rp.how3': 'YardiGo zet je stops in de beste volgorde. Zelf schuiven kan ook, met de pijltjes.', 'rp.how4T': 'Start de navigatie.', 'rp.how4': 'Je route opent in Google Maps. Bij Route-opties vind je Apple Kaarten en Waze.', 'rp.howOk': 'Begrepen', 'rp.optHint': 'Zet je {n} stops in de beste volgorde.', 'rp.askT': 'Wat vind je het belangrijkst?', 'rp.askTime': 'Overal op tijd zijn', 'rp.askRec': 'Aanrader', 'rp.askTimeTxt': 'We letten op de openingstijden. Soms rijd je iets om.', 'rp.askShort': 'Zo kort mogelijk onderweg', 'rp.askShortTxt': 'We kijken alleen naar de reistijd. Een stop kan dan nog dicht zijn of al gesloten.', 'rp.askStart': 'Tip: kies eerst bovenaan bij Start waar je vertrekt. Dan telt de rit van huis mee.', 'rp.doneTime': 'Klaar. De volgorde houdt rekening met de openingstijden.', 'rp.doneShort': 'Klaar. Dit is de volgorde met zo min mogelijk reistijd.', 'rp.doneSame': 'Je stops stonden al in de beste volgorde.', 'rp.gain': 'Reistijd: eerst {a}, nu {b}.', 'nav.toMap': 'Naar de kaart' });
  Object.assign(T.en, { 'rp.how': 'How does it work?', 'rp.how1T': 'Pick your stops.', 'rp.how1': 'Tap a sale or shop on the map and add it to your route.', 'rp.how2T': 'Set up your day.', 'rp.how2': 'At the top, choose the date, your departure time and where you start.', 'rp.how3T': 'Tap Optimise route.', 'rp.how3': 'YardiGo puts your stops in the best order. You can also move them yourself with the arrows.', 'rp.how4T': 'Start navigation.', 'rp.how4': 'Your route opens in Google Maps. Find Apple Maps and Waze under Route options.', 'rp.howOk': 'Got it', 'rp.optHint': 'Put your {n} stops in the best order.', 'rp.askT': 'What matters most to you?', 'rp.askTime': 'Arrive while places are open', 'rp.askRec': 'Recommended', 'rp.askTimeTxt': 'We look at the opening hours. You may drive a little further.', 'rp.askShort': 'Least travel time', 'rp.askShortTxt': 'We only look at travel time. A stop may still be closed, or closed already.', 'rp.askStart': 'Tip: first choose where you leave from, at Start above. Then the drive from home counts too.', 'rp.doneTime': 'Done. The order takes the opening hours into account.', 'rp.doneShort': 'Done. This is the order with the least travel time.', 'rp.doneSame': 'Your stops were already in the best order.', 'rp.gain': 'Travel time: was {a}, now {b}.', 'nav.toMap': 'To the map' });
  Object.assign(T.fr, { 'rp.how': 'Comment ça marche ?', 'rp.how1T': 'Choisissez vos arrêts.', 'rp.how1': 'Touchez une vente ou un magasin sur la carte et ajoutez-le à votre itinéraire.', 'rp.how2T': 'Réglez votre journée.', 'rp.how2': 'En haut, choisissez la date, l’heure de départ et votre point de départ.', 'rp.how3T': 'Touchez Optimiser l’itinéraire.', 'rp.how3': 'YardiGo met vos arrêts dans le meilleur ordre. Vous pouvez aussi les déplacer avec les flèches.', 'rp.how4T': 'Lancez la navigation.', 'rp.how4': 'Votre itinéraire s’ouvre dans Google Maps. Apple Plans et Waze se trouvent sous Options.', 'rp.howOk': 'Compris', 'rp.optHint': 'Mettez vos {n} arrêts dans le meilleur ordre.', 'rp.askT': 'Qu’est-ce qui compte le plus ?', 'rp.askTime': 'Arriver quand c’est ouvert', 'rp.askRec': 'Conseillé', 'rp.askTimeTxt': 'Nous tenons compte des horaires. Le trajet peut être un peu plus long.', 'rp.askShort': 'Le moins de trajet possible', 'rp.askShortTxt': 'Nous regardons seulement le temps de trajet. Un arrêt peut être encore fermé ou déjà fermé.', 'rp.askStart': 'Conseil : choisissez d’abord votre départ en haut. Le trajet depuis chez vous compte alors aussi.', 'rp.doneTime': 'C’est fait. L’ordre tient compte des horaires.', 'rp.doneShort': 'C’est fait. Voici l’ordre avec le moins de trajet.', 'rp.doneSame': 'Vos arrêts étaient déjà dans le meilleur ordre.', 'rp.gain': 'Trajet : avant {a}, maintenant {b}.', 'nav.toMap': 'Voir la carte' });
  Object.assign(T.de, { 'rp.how': 'Wie funktioniert es?', 'rp.how1T': 'Wähl deine Stopps.', 'rp.how1': 'Tipp auf der Karte auf einen Verkauf oder Laden und nimm ihn in deine Route auf.', 'rp.how2T': 'Stell deinen Tag ein.', 'rp.how2': 'Wähl oben das Datum, deine Abfahrtszeit und deinen Startpunkt.', 'rp.how3T': 'Tipp auf Route optimieren.', 'rp.how3': 'YardiGo bringt deine Stopps in die beste Reihenfolge. Mit den Pfeilen kannst du sie auch selbst verschieben.', 'rp.how4T': 'Starte die Navigation.', 'rp.how4': 'Deine Route öffnet sich in Google Maps. Apple Karten und Waze findest du unter Routenoptionen.', 'rp.howOk': 'Verstanden', 'rp.optHint': 'Bring deine {n} Stopps in die beste Reihenfolge.', 'rp.askT': 'Was ist dir am wichtigsten?', 'rp.askTime': 'Ankommen, wenn geöffnet ist', 'rp.askRec': 'Empfohlen', 'rp.askTimeTxt': 'Wir achten auf die Öffnungszeiten. Manchmal fährst du etwas weiter.', 'rp.askShort': 'So kurz wie möglich unterwegs', 'rp.askShortTxt': 'Wir achten nur auf die Fahrzeit. Ein Stopp kann dann noch oder schon geschlossen sein.', 'rp.askStart': 'Tipp: Wähl zuerst oben bei Start, wo du losfährst. Dann zählt die Fahrt von zu Hause mit.', 'rp.doneTime': 'Fertig. Die Reihenfolge berücksichtigt die Öffnungszeiten.', 'rp.doneShort': 'Fertig. Das ist die Reihenfolge mit der kürzesten Fahrzeit.', 'rp.doneSame': 'Deine Stopps waren schon in der besten Reihenfolge.', 'rp.gain': 'Fahrzeit: vorher {a}, jetzt {b}.', 'nav.toMap': 'Zur Karte' });
  Object.assign(T.nl, {"rp.cStep": "Stap {n} van 4", "rp.cNext": "Volgende", "rp.cPrev": "Vorige", "rp.c3min": "Deze knop verschijnt vanaf drie stops.", "rp.cDone": "Begrepen", "rp.cSkip": "Uitleg overslaan", "rp.cAgain": "Bekijk de uitleg stap voor stap", "rp.c1T": "Kies je stops", "rp.c1a": "Ga naar de kaart.", "rp.c1b": "Tik op een rommelmarkt, garagesale of kringloopwinkel. Tik daarna op de knop \"+ Route\".", "rp.c1c": "Doe dat bij minstens twee plekken. Daarna kom je hier terug.", "rp.c2T": "Stel je dag in", "rp.c2a": "Kijk naar de balk die bovenaan oplicht.", "rp.c2b": "Kies de datum en hoe laat je vertrekt.", "rp.c2c": "Kies bij Start waar je vertrekt, bijvoorbeeld je eigen locatie. Bij Einde kies je waar je eindigt. Op een telefoon veeg je de balk opzij om alles te zien.", "rp.c3T": "Laat YardiGo de volgorde kiezen", "rp.c3a": "Tik op de groene knop \"Optimaliseer route\", die nu oplicht.", "rp.c3b": "Kies wat je het belangrijkst vindt: overal op tijd zijn, of zo kort mogelijk onderweg.", "rp.c3c": "YardiGo zet je stops dan in de beste volgorde. Niet goed? Met \"Ongedaan maken\" gaat alles terug.", "rp.c4T": "Controleer en vertrek", "rp.c4a": "In de lijst zie je per stop hoe laat je er bent.", "rp.c4b": "Wil je ergens langer blijven? Pas bij die stop de bezoektijd aan.", "rp.c4c": "Tik op de oranje knop \"Start navigatie\". Je route opent in Google Maps.", "rp.c4d": "Ben je ergens geweest? Tik op ✓. Dan slaat de route die stop over.", "rp.cMap1": "Gelukt! Kies nog een plek en tik dan hier.", "rp.cMap2": "Tik hier en daarna op \"Open de routeplanner\"."});
  Object.assign(T.en, {"rp.cStep": "Step {n} of 4", "rp.cNext": "Next", "rp.cPrev": "Back", "rp.c3min": "This button appears from three stops.", "rp.cDone": "Got it", "rp.cSkip": "Skip the guide", "rp.cAgain": "Show the step-by-step guide", "rp.c1T": "Pick your stops", "rp.c1a": "Go to the map.", "rp.c1b": "Tap a flea market, garage sale or thrift store. Then tap the \"+ Route\" button.", "rp.c1c": "Do this for at least two places. Then come back here.", "rp.c2T": "Set up your day", "rp.c2a": "Look at the bar that lights up at the top.", "rp.c2b": "Choose the date and what time you leave.", "rp.c2c": "At Start, choose where you leave from, for example your own location. At End, choose where you finish. On a phone, swipe the bar sideways to see everything.", "rp.c3T": "Let YardiGo choose the order", "rp.c3a": "Tap the green \"Optimise route\" button that lights up now.", "rp.c3b": "Choose what matters most: arriving while places are open, or the least travel time.", "rp.c3c": "YardiGo then puts your stops in the best order. Not happy? \"Undo\" puts everything back.", "rp.c4T": "Check and go", "rp.c4a": "The list shows what time you reach each stop.", "rp.c4b": "Want to stay longer somewhere? Change the visit time at that stop.", "rp.c4c": "Tap the orange \"Start navigation\" button. Your route opens in Google Maps.", "rp.c4d": "Been somewhere already? Tap ✓ and the route skips that stop.", "rp.cMap1": "Done! Pick one more place, then tap here.", "rp.cMap2": "Tap here, then on \"Open the route planner\"."});
  Object.assign(T.fr, {"rp.cStep": "Étape {n} sur 4", "rp.cNext": "Suivant", "rp.cPrev": "Précédent", "rp.c3min": "Ce bouton apparaît à partir de trois arrêts.", "rp.cDone": "Compris", "rp.cSkip": "Passer le guide", "rp.cAgain": "Revoir le guide étape par étape", "rp.c1T": "Choisissez vos arrêts", "rp.c1a": "Allez sur la carte.", "rp.c1b": "Touchez une brocante, une vente de garage ou une ressourcerie. Touchez ensuite le bouton « + Route ».", "rp.c1c": "Faites-le pour au moins deux lieux. Revenez ensuite ici.", "rp.c2T": "Réglez votre journée", "rp.c2a": "Regardez la barre qui s’allume en haut.", "rp.c2b": "Choisissez la date et l’heure de départ.", "rp.c2c": "Sous « Départ de », choisissez d’où vous partez, par exemple votre position. Sous « Arrivée », où vous finissez. Sur un téléphone, faites glisser la barre pour tout voir.", "rp.c3T": "Laissez YardiGo choisir l’ordre", "rp.c3a": "Touchez le bouton vert « Optimiser l’itinéraire », qui s’allume.", "rp.c3b": "Choisissez ce qui compte le plus : arriver quand c’est ouvert, ou le moins de trajet.", "rp.c3c": "YardiGo met alors vos arrêts dans le meilleur ordre. Pas satisfait ? « Annuler » remet tout comme avant.", "rp.c4T": "Vérifiez et partez", "rp.c4a": "La liste montre à quelle heure vous arrivez à chaque arrêt.", "rp.c4b": "Envie de rester plus longtemps ? Changez la durée de visite de cet arrêt.", "rp.c4c": "Touchez le bouton orange « Lancer la navigation ». Votre itinéraire s’ouvre dans Google Maps.", "rp.c4d": "Déjà passé quelque part ? Touchez ✓ et l’itinéraire saute cet arrêt.", "rp.cMap1": "C’est fait ! Choisissez encore un lieu, puis touchez ici.", "rp.cMap2": "Touchez ici, puis « Ouvrir le planificateur »."});
  Object.assign(T.de, {"rp.cStep": "Schritt {n} von 4", "rp.cNext": "Weiter", "rp.cPrev": "Zurück", "rp.c3min": "Dieser Knopf erscheint ab drei Stopps.", "rp.cDone": "Verstanden", "rp.cSkip": "Anleitung überspringen", "rp.cAgain": "Anleitung Schritt für Schritt zeigen", "rp.c1T": "Wähl deine Stopps", "rp.c1a": "Geh zur Karte.", "rp.c1b": "Tipp auf einen Flohmarkt, Garagenverkauf oder Gebrauchtwarenladen. Tipp dann auf „+ Route“.", "rp.c1c": "Mach das bei mindestens zwei Orten. Komm danach hierher zurück.", "rp.c2T": "Stell deinen Tag ein", "rp.c2a": "Schau auf die Leiste, die oben aufleuchtet.", "rp.c2b": "Wähl das Datum und wann du losfährst.", "rp.c2c": "Wähl bei Start, wo du losfährst, zum Beispiel deinen Standort. Bei Ziel, wo du aufhörst. Auf dem Handy wischst du die Leiste zur Seite, um alles zu sehen.", "rp.c3T": "Lass YardiGo die Reihenfolge wählen", "rp.c3a": "Tipp auf den grünen Knopf „Route optimieren“, der jetzt aufleuchtet.", "rp.c3b": "Wähl, was dir am wichtigsten ist: ankommen, wenn geöffnet ist, oder möglichst wenig Fahrzeit.", "rp.c3c": "YardiGo bringt deine Stopps dann in die beste Reihenfolge. Nicht gut? Mit „Rückgängig“ ist alles wie vorher.", "rp.c4T": "Prüfen und losfahren", "rp.c4a": "In der Liste siehst du, wann du bei jedem Stopp bist.", "rp.c4b": "Willst du irgendwo länger bleiben? Ändere dort die Besuchszeit.", "rp.c4c": "Tipp auf den orangen Knopf „Navigation starten“. Deine Route öffnet sich in Google Maps.", "rp.c4d": "Schon irgendwo gewesen? Tipp auf ✓, dann überspringt die Route diesen Stopp.", "rp.cMap1": "Geschafft! Wähl noch einen Ort und tipp dann hier.", "rp.cMap2": "Tipp hier und dann auf „Routenplaner öffnen“."});

  // Nieuw binnen op de startpagina (13 dec 2026).
  Object.assign(T.nl, { 'lt.binnen': 'Overdekt', 'lt.buiten': 'Buiten', 'lt.beide': 'Binnen en buiten', 'lt.alleen': 'Alleen overdekt', 'home.xmasTitle': 'Kerstmarkten', 'home.xmasNear': 'Kerstmarkten rond {p}', 'home.xmasAll': 'Alle kerstmarkten', 'home.newSince': 'Nieuw sinds je vorige bezoek', 'home.newWeek': 'Deze week nieuw op de kaart', 'home.newN': '{n} nieuw', 'home.newNNear': '{n} nieuw binnen {km} km', 'home.newTip': '{n} nieuw sinds {d}', 'home.newBadge': 'Nieuw', 'home.newYesterday': 'gisteren' });
  Object.assign(T.en, { 'lt.binnen': 'Indoors', 'lt.buiten': 'Outdoors', 'lt.beide': 'Indoors and outdoors', 'lt.alleen': 'Indoors only', 'home.xmasTitle': 'Christmas markets', 'home.xmasNear': 'Christmas markets around {p}', 'home.xmasAll': 'All Christmas markets', 'home.newSince': 'New since your last visit', 'home.newWeek': 'New on the map this week', 'home.newN': '{n} new', 'home.newNNear': '{n} new within {km} km', 'home.newTip': '{n} new since {d}', 'home.newBadge': 'New', 'home.newYesterday': 'yesterday' });
  Object.assign(T.fr, { 'lt.binnen': 'Couvert', 'lt.buiten': 'En plein air', 'lt.beide': 'Intérieur et extérieur', 'lt.alleen': 'Couverts seulement', 'home.xmasTitle': 'Marchés de Noël', 'home.xmasNear': 'Marchés de Noël autour de {p}', 'home.xmasAll': 'Tous les marchés de Noël', 'home.newSince': 'Nouveau depuis votre dernière visite', 'home.newWeek': 'Nouveau sur la carte cette semaine', 'home.newN': '{n} nouveautés', 'home.newNNear': '{n} nouveautés à moins de {km} km', 'home.newTip': '{n} nouveautés depuis {d}', 'home.newBadge': 'Nouveau', 'home.newYesterday': 'hier' });
  Object.assign(T.de, { 'lt.binnen': 'Überdacht', 'lt.buiten': 'Draußen', 'lt.beide': 'Drinnen und draußen', 'lt.alleen': 'Nur überdacht', 'home.xmasTitle': 'Weihnachtsmärkte', 'home.xmasNear': 'Weihnachtsmärkte um {p}', 'home.xmasAll': 'Alle Weihnachtsmärkte', 'home.newSince': 'Neu seit deinem letzten Besuch', 'home.newWeek': 'Diese Woche neu auf der Karte', 'home.newN': '{n} neu', 'home.newNNear': '{n} neu im Umkreis von {km} km', 'home.newTip': '{n} neu seit {d}', 'home.newBadge': 'Neu', 'home.newYesterday': 'gestern' });

  // Kaart en Mijn route in één pagina, live-status en de inlogdrempel (23 dec 2026).
  Object.assign(T.nl, {"live.open": "Nu open, zegt de verkoper", "live.bijna_leeg": "Bijna leeg, zegt de verkoper", "live.gesloten": "Gestopt, zegt de verkoper", "live.openAdres": "Dit adres is open", "live.bijna_leegAdres": "Dit adres is bijna leeg", "live.geslotenAdres": "Dit adres is gestopt, de rest kan open zijn", "live.meldtDicht": "De verkoper meldt dat het gestopt is", "rt.limitT": "Log in voor meer dan 3 stops", "rt.limitTxt": "Je 3 stops blijven staan. \"{t}\" wacht op je en komt na het inloggen vanzelf in deze route. Een account is gratis.", "rt.limitIn": "Inloggen", "rt.limitNew": "Gratis account maken", "rt.limitDone": "{t} staat nu ook in je route.", "rt.waits": "{t} staat nog niet in je route. Log in om verder te gaan dan 3 stops.", "rt.waitsNo": "Toch niet", "rt.suggOff": "Verberg tips op de kaart", "rt.suggOn": "Laat zien wat er langs je route ligt", "rp.how": "Hoe werkt routeplannen?", "rp.addStop": "+ Stop toevoegen", "rp.emptyTxt": "Tik bij Ontdekken op + Route bij alles wat je wilt zien. Hier zet je de stops op volgorde en zie je hoe laat je waar bent.", "rp.toastOn": "In je route ({n})", "rp.toastOff": "Uit je route ({n})", "rp.noStart": "Geen startplek", "rp.dayEdit": "Wijzig", "rp.dayDone": "Klaar", "rp.kDicht": "Tip sluiten", "rp.k1": "Kies minstens twee plekken bij Ontdekken met + Route. Dan reken ik je dag uit.", "rp.k2": "Wanneer ga je, en waar vertrek je? Dan kloppen de aankomsttijden.", "rp.k3": "Vanaf drie stops zet ik ze voor je op volgorde. Zelf schuiven kan ook.", "rp.k4": "Alles klaar? Tik op Start navigatie.", "rp.cVerschil": "Goed om te weten: een rommelroute is een verkoop van een hele buurt. Mijn route is jouw eigen dag, met alles wat je zelf kiest.", "rp.c1a": "Tik bovenaan op Ontdekken.", "rp.c1b": "Tik bij een verkoop of kringloopwinkel op + Route. Dat kan in de lijst en op de kaart.", "rp.c1c": "Genoeg gekozen? Tik op Mijn route. Het cijfer laat zien hoeveel stops je hebt.", "rp.c2a": "Kijk naar de regel die bovenaan oplicht. Op een telefoon tik je op Wijzig.", "rp.c2c": "Kies bij Start waar je vertrekt, bijvoorbeeld je eigen locatie. Bij Einde kies je waar je eindigt.", "rp.c4b": "Wil je ergens langer blijven? Pas bij die stop de bezoektijd aan. Met + Stop toevoegen ga je terug naar de kaart.", "kp.skip": "Naar de resultaten", "kp.view": "Weergave", "kp.discover": "Ontdekken", "kp.myRoute": "Mijn route", "kp.nStops": "{n} stops", "kp.when": "Wanneer", "kp.types": "Soorten", "kp.typesT": "Wat wil je zien?", "kp.local": "Lokale verkopen", "kp.fixed": "Vaste plekken", "kp.thrift": "Kringloop", "kp.vintage": "Vintage", "kp.more": "Meer plekken", "kp.otherDay": "Andere datum", "kp.show": "Toon {n} verkopen", "kp.title": "Garagesales, rommelroutes en rommelmarkten op de kaart", "kp.inView1": "1 verkoop in dit gebied", "kp.none": "Geen verkopen in dit gebied op de gekozen dag.", "kp.later": "De eerstvolgende hier is {t}, {d}.", "kp.showAll": "Toon alle dagen", "kp.nearest": "Toon de dichtstbijzijnde", "kp.showThrift": "Toon kringloopwinkels", "kp.fixedN": "{n} vaste plekken in dit gebied", "kp.fixedN1": "1 vaste plek in dit gebied", "kp.openN": "{n} van {m} met bekende tijden open vandaag", "kp.openNThat": "{n} van {m} met bekende tijden open die dag", "kp.openToday": "Vandaag {t}", "kp.openThat": "Die dag {t}", "kp.closedToday": "Vandaag dicht", "kp.closedThat": "Die dag dicht", "kp.checkHours": "Controleer openingstijden", "kp.loadFail": "De verkopen laden niet. Dat ligt aan de verbinding, niet aan je keuze.", "kp.layerFail": "Deze plekken laden nu niet. Probeer het zo nog eens.", "kp.retry": "Opnieuw proberen", "kp.titleMap": "Kaart: garagesales, rommelroutes en rommelmarkten | YardiGo", "kp.titleRoute": "Mijn route | YardiGo"});
  Object.assign(T.en, {"live.open": "Open now, says the seller", "live.bijna_leeg": "Almost sold out, says the seller", "live.gesloten": "Closed, says the seller", "live.openAdres": "This address is open", "live.bijna_leegAdres": "This address is almost sold out", "live.geslotenAdres": "This address has closed, others may be open", "live.meldtDicht": "The seller says it has closed", "rt.limitT": "Log in for more than 3 stops", "rt.limitTxt": "Your 3 stops stay put. \"{t}\" waits for you and joins this route once you have logged in. An account is free.", "rt.limitIn": "Log in", "rt.limitNew": "Create a free account", "rt.limitDone": "{t} is now in your route too.", "rt.waits": "{t} is not in your route yet. Log in to add more than 3 stops.", "rt.waitsNo": "Never mind", "rt.suggOff": "Hide tips on the map", "rt.suggOn": "Show what is along your route", "rp.how": "How does route planning work?", "rp.addStop": "+ Add a stop", "rp.emptyTxt": "In Discover, tap + Route on everything you want to see. Here you put the stops in order and see when you get where.", "rp.toastOn": "In your route ({n})", "rp.toastOff": "Removed from route ({n})", "rp.noStart": "No starting point", "rp.dayEdit": "Change", "rp.dayDone": "Done", "rp.kDicht": "Close tip", "rp.k1": "Pick at least two places in Discover with + Route. Then I'll work out your day.", "rp.k2": "When are you going, and from where? Then the arrival times are right.", "rp.k3": "From three stops on, I can put them in order for you. You can also move them yourself.", "rp.k4": "All set? Tap Start navigation.", "rp.cVerschil": "Good to know: a neighbourhood sale trail is a sale by a whole neighbourhood. My route is your own day, with everything you pick yourself.", "rp.c1a": "Tap Discover at the top.", "rp.c1b": "Tap + Route on a sale or second-hand shop, in the list or on the map.", "rp.c1c": "Done choosing? Tap My route. The number shows how many stops you have.", "rp.c2a": "Look at the line that lights up at the top. On a phone, tap Change.", "rp.c2c": "At Start, choose where you leave from, for example your own location. At End, choose where you finish.", "rp.c4b": "Want to stay longer somewhere? Change the visit time at that stop. + Add a stop takes you back to the map.", "kp.skip": "Skip to results", "kp.view": "View", "kp.discover": "Discover", "kp.myRoute": "My route", "kp.nStops": "{n} stops", "kp.when": "When", "kp.types": "Types", "kp.typesT": "What do you want to see?", "kp.local": "Local sales", "kp.fixed": "Permanent places", "kp.thrift": "Second-hand shops", "kp.vintage": "Vintage", "kp.more": "More places", "kp.otherDay": "Other date", "kp.show": "Show {n} sales", "kp.title": "Garage sales, sale trails and flea markets on the map", "kp.inView1": "1 sale in this area", "kp.none": "No sales in this area on the chosen day.", "kp.later": "The next one here is {t}, {d}.", "kp.showAll": "Show all days", "kp.nearest": "Show the nearest", "kp.showThrift": "Show second-hand shops", "kp.fixedN": "{n} permanent places in this area", "kp.fixedN1": "1 permanent place in this area", "kp.openN": "{n} of {m} with known hours open today", "kp.openNThat": "{n} of {m} with known hours open that day", "kp.openToday": "Today {t}", "kp.openThat": "That day {t}", "kp.closedToday": "Closed today", "kp.closedThat": "Closed that day", "kp.checkHours": "Check opening hours", "kp.loadFail": "The sales won't load. That's the connection, not your choice.", "kp.layerFail": "These places won't load right now. Try again in a moment.", "kp.retry": "Try again", "kp.titleMap": "Map: garage sales and flea markets | YardiGo", "kp.titleRoute": "My route | YardiGo"});
  Object.assign(T.fr, {"live.open": "Ouvert, dit le vendeur", "live.bijna_leeg": "Presque vide, dit le vendeur", "live.gesloten": "Fermé, dit le vendeur", "live.openAdres": "Cette adresse est ouverte", "live.bijna_leegAdres": "Cette adresse est presque vide", "live.geslotenAdres": "Cette adresse a fermé, les autres peuvent être ouvertes", "live.meldtDicht": "Le vendeur signale que c'est fini", "rt.limitT": "Connectez-vous pour plus de 3 étapes", "rt.limitTxt": "Vos 3 étapes sont conservées. « {t} » vous attend et rejoint cet itinéraire après la connexion. Le compte est gratuit.", "rt.limitIn": "Se connecter", "rt.limitNew": "Créer un compte gratuit", "rt.limitDone": "{t} est maintenant dans votre itinéraire.", "rt.waits": "{t} n'est pas encore dans votre itinéraire. Connectez-vous pour dépasser 3 étapes.", "rt.waitsNo": "Laisser tomber", "rt.suggOff": "Masquer les conseils sur la carte", "rt.suggOn": "Montrer ce qui se trouve sur votre trajet", "rp.how": "Comment planifier un itinéraire ?", "rp.addStop": "+ Ajouter une étape", "rp.emptyTxt": "Dans Découvrir, touchez + Route pour tout ce qui vous tente. Ici, vous mettez les étapes en ordre avec les heures d'arrivée.", "rp.toastOn": "Dans l'itinéraire ({n})", "rp.toastOff": "Retiré de l'itinéraire ({n})", "rp.noStart": "Pas de point de départ", "rp.dayEdit": "Modifier", "rp.dayDone": "Terminé", "rp.kDicht": "Fermer le conseil", "rp.k1": "Choisissez au moins deux lieux dans Découvrir avec + Route. Je calcule ensuite votre journée.", "rp.k2": "Quand partez-vous, et d'où ? Les heures d'arrivée seront alors justes.", "rp.k3": "À partir de trois étapes, je les classe pour vous. Vous pouvez aussi les déplacer.", "rp.k4": "Tout est prêt ? Touchez Démarrer la navigation.", "rp.cVerschil": "Bon à savoir : une route de vide-maisons est une vente de tout un quartier. Mon itinéraire est votre propre journée.", "rp.c1a": "Touchez Découvrir en haut.", "rp.c1b": "Touchez + Route sur une vente ou une ressourcerie, dans la liste ou sur la carte.", "rp.c1c": "Vous avez choisi ? Touchez Mon itinéraire. Le chiffre indique le nombre d'étapes.", "rp.c2a": "Regardez la ligne qui s'allume en haut. Sur un téléphone, touchez Modifier.", "rp.c2c": "À Départ, choisissez d'où vous partez, par exemple votre position. À Arrivée, où vous terminez.", "rp.c4b": "Envie de rester plus longtemps ? Modifiez la durée de visite. + Ajouter une étape vous ramène à la carte.", "kp.skip": "Aller aux résultats", "kp.view": "Affichage", "kp.discover": "Découvrir", "kp.myRoute": "Mon itinéraire", "kp.nStops": "{n} étapes", "kp.when": "Quand", "kp.types": "Types", "kp.typesT": "Que voulez-vous voir ?", "kp.local": "Ventes locales", "kp.fixed": "Lieux permanents", "kp.thrift": "Ressourceries", "kp.vintage": "Vintage", "kp.more": "Plus de lieux", "kp.otherDay": "Autre date", "kp.show": "Afficher {n} ventes", "kp.title": "Vide-garages, routes et brocantes sur la carte", "kp.inView1": "1 vente dans cette zone", "kp.none": "Aucune vente dans cette zone le jour choisi.", "kp.later": "La prochaine ici : {t}, {d}.", "kp.showAll": "Afficher tous les jours", "kp.nearest": "Afficher la plus proche", "kp.showThrift": "Afficher les ressourceries", "kp.fixedN": "{n} lieux permanents dans cette zone", "kp.fixedN1": "1 lieu permanent dans cette zone", "kp.openN": "{n} sur {m} aux horaires connus ouverts aujourd'hui", "kp.openNThat": "{n} sur {m} aux horaires connus ouverts ce jour-là", "kp.openToday": "Aujourd'hui {t}", "kp.openThat": "Ce jour-là {t}", "kp.closedToday": "Fermé aujourd'hui", "kp.closedThat": "Fermé ce jour-là", "kp.checkHours": "Vérifiez les horaires", "kp.loadFail": "Les ventes ne se chargent pas. C'est la connexion, pas votre choix.", "kp.layerFail": "Ces lieux ne se chargent pas. Réessayez dans un instant.", "kp.retry": "Réessayer", "kp.titleMap": "Carte : vide-garages et brocantes | YardiGo", "kp.titleRoute": "Mon itinéraire | YardiGo"});
  Object.assign(T.de, {"live.open": "Jetzt offen, sagt der Verkäufer", "live.bijna_leeg": "Fast ausverkauft, sagt der Verkäufer", "live.gesloten": "Beendet, sagt der Verkäufer", "live.openAdres": "Diese Adresse ist offen", "live.bijna_leegAdres": "Diese Adresse ist fast ausverkauft", "live.geslotenAdres": "Diese Adresse hat beendet, andere können offen sein", "live.meldtDicht": "Der Verkäufer meldet, dass Schluss ist", "rt.limitT": "Log dich ein für mehr als 3 Stopps", "rt.limitTxt": "Deine 3 Stopps bleiben. „{t}“ wartet und kommt nach dem Einloggen in diese Route. Ein Konto ist kostenlos.", "rt.limitIn": "Einloggen", "rt.limitNew": "Kostenloses Konto erstellen", "rt.limitDone": "{t} ist jetzt auch in deiner Route.", "rt.waits": "{t} ist noch nicht in deiner Route. Log dich ein für mehr als 3 Stopps.", "rt.waitsNo": "Doch nicht", "rt.suggOff": "Tipps auf der Karte ausblenden", "rt.suggOn": "Zeigen, was an deiner Route liegt", "rp.how": "Wie funktioniert die Routenplanung?", "rp.addStop": "+ Stopp hinzufügen", "rp.emptyTxt": "Tippe bei Entdecken auf + Route bei allem, was du sehen willst. Hier ordnest du die Stopps und siehst, wann du wo bist.", "rp.toastOn": "In deiner Route ({n})", "rp.toastOff": "Aus der Route entfernt ({n})", "rp.noStart": "Kein Startpunkt", "rp.dayEdit": "Ändern", "rp.dayDone": "Fertig", "rp.kDicht": "Tipp schließen", "rp.k1": "Wähl bei Entdecken mindestens zwei Orte mit + Route. Dann rechne ich deinen Tag aus.", "rp.k2": "Wann fährst du los, und wo? Dann stimmen die Ankunftszeiten.", "rp.k3": "Ab drei Stopps bringe ich sie für dich in Reihenfolge. Selbst verschieben geht auch.", "rp.k4": "Alles bereit? Tipp auf Navigation starten.", "rp.cVerschil": "Gut zu wissen: Eine Trödelroute ist der Verkauf einer ganzen Nachbarschaft. Meine Route ist dein eigener Tag.", "rp.c1a": "Tipp oben auf Entdecken.", "rp.c1b": "Tipp bei einem Verkauf oder Gebrauchtwarenladen auf + Route, in der Liste oder auf der Karte.", "rp.c1c": "Genug ausgesucht? Tipp auf Meine Route. Die Zahl zeigt, wie viele Stopps du hast.", "rp.c2a": "Schau auf die Zeile, die oben aufleuchtet. Auf dem Handy tippst du auf Ändern.", "rp.c2c": "Wähl bei Start, wo du losfährst, zum Beispiel deinen Standort. Bei Ziel, wo du aufhörst.", "rp.c4b": "Willst du irgendwo länger bleiben? Ändere dort die Besuchszeit. Mit + Stopp hinzufügen kommst du zurück zur Karte.", "kp.skip": "Zu den Ergebnissen", "kp.view": "Ansicht", "kp.discover": "Entdecken", "kp.myRoute": "Meine Route", "kp.nStops": "{n} Stopps", "kp.when": "Wann", "kp.types": "Arten", "kp.typesT": "Was willst du sehen?", "kp.local": "Verkäufe vor Ort", "kp.fixed": "Feste Orte", "kp.thrift": "Gebrauchtwarenläden", "kp.vintage": "Vintage", "kp.more": "Mehr Orte", "kp.otherDay": "Anderes Datum", "kp.show": "{n} Verkäufe zeigen", "kp.title": "Garagenverkäufe, Trödelrouten und Flohmärkte auf der Karte", "kp.inView1": "1 Verkauf in diesem Gebiet", "kp.none": "Keine Verkäufe in diesem Gebiet am gewählten Tag.", "kp.later": "Der nächste hier ist {t}, {d}.", "kp.showAll": "Alle Tage zeigen", "kp.nearest": "Den nächsten zeigen", "kp.showThrift": "Gebrauchtwarenläden zeigen", "kp.fixedN": "{n} feste Orte in diesem Gebiet", "kp.fixedN1": "1 fester Ort in diesem Gebiet", "kp.openN": "{n} von {m} mit bekannten Zeiten heute offen", "kp.openNThat": "{n} von {m} mit bekannten Zeiten an dem Tag offen", "kp.openToday": "Heute {t}", "kp.openThat": "An dem Tag {t}", "kp.closedToday": "Heute geschlossen", "kp.closedThat": "An dem Tag geschlossen", "kp.checkHours": "Öffnungszeiten prüfen", "kp.loadFail": "Die Verkäufe laden nicht. Das liegt an der Verbindung, nicht an deiner Auswahl.", "kp.layerFail": "Diese Orte laden gerade nicht. Versuch es gleich noch einmal.", "kp.retry": "Erneut versuchen", "kp.titleMap": "Karte: Garagenverkäufe und Flohmärkte | YardiGo", "kp.titleRoute": "Meine Route | YardiGo"});

  Object.assign(T.nl, {'acc.mine': 'Mijn YardiGo'}); Object.assign(T.en, {'acc.mine': 'My YardiGo'}); Object.assign(T.fr, {'acc.mine': 'Mon YardiGo'}); Object.assign(T.de, {'acc.mine': 'Mein YardiGo'});

  // Overzichtspagina's, Agenda en de aangepaste blokken op de startpagina (23 dec 2026)
  Object.assign(T.nl, {
    'rt.stopsN1': "1 stop", 'when.tomorrow': "Morgen", 'ov.until': "t/m",
    'ov.date': "Kies een dag",
    'ov.photo': "Alleen met foto's",
    'ov.indoor': "Alleen overdekt",
    'ov.sunday': "Open op zondag",
    'ov.kind': "Soort",
    'ov.clear': "Filters wissen",
    'ov.whereShop': "Plaats, postcode of winkelnaam",
    'ov.onMap': "Bekijk op de kaart",
    'ov.more': "Meer tonen",
    'ov.near': "rond {p}",
    'ov.within': "binnen {km} km",
    'ov.found': "{n} gevonden",
    'ov.found1': "1 gevonden",
    'ov.k.oprit': "garagesales",
    'ov.k.route': "rommelroutes",
    'ov.k.markt': "markten",
    'ov.k.winkel': "Kringloopwinkels",
    'ov.addresses': "{n} adressen",
    'ov.none': "Niets gevonden met deze keuze.",
    'ov.later': "Wel gepland: {t}, {d}.",
    'ov.allDays': "Toon alle dagen",
    'ov.noExtra': "Filter uitzetten",
    'ov.agOther': "Kijk in de Agenda",
    'ov.shopsOpen': "Kringloopwinkels in de buurt",
    'ov.further': "Iets verder weg",
    'ov.shops': "{n} winkels",
    'ov.shops1': "1 winkel",
    'ov.unknown': "Van {n} winkels kennen we de tijden niet.",
    'ov.shopName': "Winkels met \"{q}\" in de naam",
    'ov.noShops': "Geen winkels gevonden met deze keuze.",
    'ov.addShop': "Winkel aanmelden",
    'ov.agH1': "Agenda: wat is er te doen?",
    'ov.agIntro': "Kies de dag dat je vrij bent en zie alle verkopen en markten bij elkaar. Ook doordeweeks en verder vooruit.",
    'ov.agSoon': "Binnenkort",
    'ov.agNoteH': "Goed om te weten",
    'ov.agNote': "Een verkoop van meer dagen staat één keer in de lijst, bij de eerste dag die past. Winkels met vaste openingstijden vind je bij Kringloopwinkels. Tik op + Route om een dag samen te stellen.",
    'home.garTitle': "Garagesales en rommelroutes: kijk vooraf wat er te koop is",
    'home.garNear': "Garagesales en rommelroutes rond {p}",
    'home.garTxt': "De komende drie maanden. Bij een garagesale verkoopt één huishouden, op een rommelroute doet een hele buurt mee.",
    'home.garNone': "De komende drie maanden staat er nog niets in de buurt. Ken je er een, of houd je er zelf een?",
    'home.allRoutes': "Alle rommelroutes",
    'home.agAll': "Kies een andere dag in de Agenda",
    'home.shops': "Kringloopwinkels zoeken"
  });
  Object.assign(T.en, {
    'rt.stopsN1': "1 stop", 'when.tomorrow': "Tomorrow", 'ov.until': "to",
    'ov.date': "Pick a day",
    'ov.photo': "Only with photos",
    'ov.indoor': "Indoor only",
    'ov.sunday': "Open on Sunday",
    'ov.kind': "Type",
    'ov.clear': "Clear filters",
    'ov.whereShop': "Town, postcode or shop name",
    'ov.onMap': "View on the map",
    'ov.more': "Show more",
    'ov.near': "near {p}",
    'ov.within': "within {km} km",
    'ov.found': "{n} found",
    'ov.found1': "1 found",
    'ov.k.oprit': "garage sales",
    'ov.k.route': "neighbourhood sales",
    'ov.k.markt': "markets",
    'ov.k.winkel': "Thrift shops",
    'ov.addresses': "{n} addresses",
    'ov.none': "Nothing found for this choice.",
    'ov.later': "Planned: {t}, {d}.",
    'ov.allDays': "Show all days",
    'ov.noExtra': "Turn off filter",
    'ov.agOther': "See the calendar",
    'ov.shopsOpen': "Thrift shops nearby",
    'ov.further': "A little further away",
    'ov.shops': "{n} shops",
    'ov.shops1': "1 shop",
    'ov.unknown': "We don’t know the hours of {n} shops.",
    'ov.shopName': "Shops with \"{q}\" in the name",
    'ov.noShops': "No shops found for this choice.",
    'ov.addShop': "Add a shop",
    'ov.agH1': "Calendar: what is on?",
    'ov.agIntro': "Pick the day you are free and see all sales and markets together. Weekdays and later dates too.",
    'ov.agSoon': "Coming up",
    'ov.agNoteH': "Good to know",
    'ov.agNote': "A sale that lasts several days is listed once, on the first day that fits. Shops with fixed hours are under Thrift shops. Tap + Route to plan your day.",
    'home.garTitle': "Garage and neighbourhood sales: see what is for sale",
    'home.garNear': "Garage and neighbourhood sales near {p}",
    'home.garTxt': "The next three months. At a garage sale one household sells, at a neighbourhood sale the whole area joins in.",
    'home.garNone': "Nothing nearby in the next three months yet. Know of one, or holding one yourself?",
    'home.allRoutes': "All neighbourhood sales",
    'home.agAll': "Pick another day in the calendar",
    'home.shops': "Find thrift shops"
  });
  Object.assign(T.fr, {
    'rt.stopsN1': "1 arrêt", 'when.tomorrow': "Demain", 'ov.until': "au",
    'ov.date': "Choisir un jour",
    'ov.photo': "Seulement avec photos",
    'ov.indoor': "Couverts uniquement",
    'ov.sunday': "Ouvert le dimanche",
    'ov.kind': "Type",
    'ov.clear': "Effacer les filtres",
    'ov.whereShop': "Ville, code postal ou nom",
    'ov.onMap': "Voir sur la carte",
    'ov.more': "Afficher plus",
    'ov.near': "près de {p}",
    'ov.within': "dans un rayon de {km} km",
    'ov.found': "{n} trouvées",
    'ov.found1': "1 trouvée",
    'ov.k.oprit': "ventes de garage",
    'ov.k.route': "brocantes de quartier",
    'ov.k.markt': "marchés",
    'ov.k.winkel': "Magasins de seconde main",
    'ov.addresses': "{n} adresses",
    'ov.none': "Rien trouvé avec ce choix.",
    'ov.later': "Prévu : {t}, {d}.",
    'ov.allDays': "Afficher tous les jours",
    'ov.noExtra': "Retirer le filtre",
    'ov.agOther': "Voir l’agenda",
    'ov.shopsOpen': "Magasins de seconde main",
    'ov.further': "Un peu plus loin",
    'ov.shops': "{n} magasins",
    'ov.shops1': "1 magasin",
    'ov.unknown': "Horaires inconnus pour {n} magasins.",
    'ov.shopName': "Magasins avec « {q} » dans le nom",
    'ov.noShops': "Aucun magasin trouvé avec ce choix.",
    'ov.addShop': "Ajouter un magasin",
    'ov.agH1': "Agenda : que faire ?",
    'ov.agIntro': "Choisissez votre jour libre et voyez toutes les ventes et tous les marchés. En semaine et plus tard aussi.",
    'ov.agSoon': "Bientôt",
    'ov.agNoteH': "Bon à savoir",
    'ov.agNote': "Une vente de plusieurs jours figure une seule fois, au premier jour qui convient. Les magasins sont sous Magasins de seconde main. Touchez + Route pour composer votre journée.",
    'home.garTitle': "Ventes de garage et brocantes de quartier : voyez avant de partir",
    'home.garNear': "Ventes de garage et brocantes près de {p}",
    'home.garTxt': "Les trois prochains mois. Une vente de garage, c’est un ménage ; une brocante de quartier, tout le voisinage.",
    'home.garNone': "Rien à proximité dans les trois prochains mois. Vous en connaissez une, ou en organisez une ?",
    'home.allRoutes': "Toutes les brocantes de quartier",
    'home.agAll': "Choisir un autre jour dans l’agenda",
    'home.shops': "Trouver un magasin de seconde main"
  });
  Object.assign(T.de, {
    'rt.stopsN1': "1 Stopp", 'when.tomorrow': "Morgen", 'ov.until': "bis",
    'ov.date': "Tag wählen",
    'ov.photo': "Nur mit Fotos",
    'ov.indoor': "Nur überdacht",
    'ov.sunday': "Sonntags geöffnet",
    'ov.kind': "Art",
    'ov.clear': "Filter löschen",
    'ov.whereShop': "Ort, Postleitzahl oder Name",
    'ov.onMap': "Auf der Karte ansehen",
    'ov.more': "Mehr anzeigen",
    'ov.near': "rund um {p}",
    'ov.within': "im Umkreis von {km} km",
    'ov.found': "{n} gefunden",
    'ov.found1': "1 gefunden",
    'ov.k.oprit': "Garagenverkäufe",
    'ov.k.route': "Nachbarschafts-Flohmärkte",
    'ov.k.markt': "Märkte",
    'ov.k.winkel': "Secondhandläden",
    'ov.addresses': "{n} Adressen",
    'ov.none': "Nichts gefunden mit dieser Auswahl.",
    'ov.later': "Geplant: {t}, {d}.",
    'ov.allDays': "Alle Tage anzeigen",
    'ov.noExtra': "Filter ausschalten",
    'ov.agOther': "Zum Kalender",
    'ov.shopsOpen': "Secondhandläden in der Nähe",
    'ov.further': "Etwas weiter weg",
    'ov.shops': "{n} Läden",
    'ov.shops1': "1 Laden",
    'ov.unknown': "Von {n} Läden kennen wir die Zeiten nicht.",
    'ov.shopName': "Läden mit „{q}“ im Namen",
    'ov.noShops': "Keine Läden gefunden mit dieser Auswahl.",
    'ov.addShop': "Laden melden",
    'ov.agH1': "Kalender: Was ist los?",
    'ov.agIntro': "Wähle deinen freien Tag und sieh alle Verkäufe und Märkte zusammen. Auch werktags und weiter voraus.",
    'ov.agSoon': "Demnächst",
    'ov.agNoteH': "Gut zu wissen",
    'ov.agNote': "Ein mehrtägiger Verkauf steht einmal in der Liste, am ersten passenden Tag. Läden mit festen Zeiten findest du unter Secondhandläden. Tippe auf + Route, um deinen Tag zu planen.",
    'home.garTitle': "Garagenverkäufe und Nachbarschafts-Flohmärkte: vorher ansehen",
    'home.garNear': "Garagen- und Nachbarschaftsverkäufe rund um {p}",
    'home.garTxt': "Die nächsten drei Monate. Beim Garagenverkauf verkauft ein Haushalt, beim Nachbarschafts-Flohmarkt macht die ganze Gegend mit.",
    'home.garNone': "In den nächsten drei Monaten noch nichts in der Nähe. Kennst du einen oder machst du selbst einen?",
    'home.allRoutes': "Alle Nachbarschafts-Flohmärkte",
    'home.agAll': "Anderen Tag im Kalender wählen",
    'home.shops': "Secondhandläden finden"
  });

  function opslag(fn) { try { return fn(); } catch (e) { return null; } }

  function kiesTaal() {
    var uitLink = opslag(function () { return new URLSearchParams(location.search).get('lang'); });
    if (TALEN.indexOf(uitLink) > -1) { opslag(function () { localStorage.setItem('yg-lang', uitLink); }); return uitLink; }
    // Vaste taal van de pagina zelf (yardigo.be/fr, gebouwd door build/prerender.mjs).
    var vast = document.documentElement.getAttribute('data-taal');
    if (TALEN.indexOf(vast) > -1) return vast;
    var bewaard = opslag(function () { return localStorage.getItem('yg-lang'); });
    if (TALEN.indexOf(bewaard) > -1) return bewaard;
    if (/\.de$/.test(location.hostname)) return 'de';
    var browser = (navigator.language || 'nl').slice(0, 2).toLowerCase();
    if (/\.be$/.test(location.hostname)) return browser === 'fr' ? 'fr' : 'nl';
    return TALEN.indexOf(browser) > -1 ? browser : 'nl';
  }

  function t(sleutel, waarden, taal) {
    var tekst = (T[taal] && T[taal][sleutel]) || T.nl[sleutel] || sleutel;
    if (waarden) Object.keys(waarden).forEach(function (k) { tekst = tekst.replace('{' + k + '}', waarden[k]); });
    return tekst;
  }

  function vertaal(taal, wortel) {
    var root = wortel || document;
    document.documentElement.lang = taal;
    root.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n'), null, taal); });
    root.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'), null, taal)); });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'), null, taal)); });
    root.querySelectorAll('[data-i18n-title]').forEach(function (el) { el.setAttribute('title', t(el.getAttribute('data-i18n-title'), null, taal)); });
    root.querySelectorAll('[data-lang]').forEach(function (a) {
      var l = a.getAttribute('data-lang');
      a.setAttribute('aria-current', l === taal ? 'true' : 'false');
      a.setAttribute('hreflang', l);
      a.href = '?lang=' + l;
    });
  }

  function menu() {
    var knop = document.querySelector('.yg-menu-btn');
    var paneel = document.getElementById('yg-menu');
    if (!knop || !paneel) return;
    knop.addEventListener('click', function () {
      var open = !paneel.classList.contains('is-open');
      paneel.classList.toggle('is-open', open);
      knop.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && paneel.classList.contains('is-open')) {
        paneel.classList.remove('is-open');
        knop.setAttribute('aria-expanded', 'false');
        knop.focus();
      }
    });
  }

  // In de app (app.html) alleen de teksten: de app vertaalt zijn eigen pagina
  // en kiest de taal zelf (window.YG_APP.taal()).
  var app = window.YG_APP;
  var taal = app ? null : kiesTaal();
  function nu() { var x = app ? app.taal() : taal; return TALEN.indexOf(x) > -1 ? x : 'nl'; }
  window.YG = { t: function (k, w) { return t(k, w, nu()); }, vertaal: function (wortel) { vertaal(nu(), wortel); } };
  Object.defineProperty(window.YG, 'taal', { get: nu, enumerable: true });

  // ── YardiGo Analytics (ANALYTICS.md) ───────────────────────────────────
  // Per domein 'uit', 'pagina' (niets op het apparaat) of 'sessie' (tabblad-id).
  // Alleen .nl staat aan (18 dec 2026, zie privacyverklaring 2.7). Ook de database
  // heeft een schakelaar (app_config 'meet_aan'). Testen op localhost of een
  // Vercel-voorbeeld: ?meettest=pagina of ?meettest=sessie.
  var MEET = { nl: 'sessie', be: 'uit', de: 'uit', app: 'uit' };
  function meetStand() {
    try {
      if (app || navigator.webdriver && !/[?&]meettest=/.test(location.search)) return '';
      if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return '';
      if (/^(localhost|127\.0\.0\.1|.*\.vercel\.app)$/.test(location.hostname)) return (/[?&]meettest=(pagina|sessie)\b/.exec(location.search) || [])[1] || '';
      var m = /(^|\.)yardigo\.(nl|be|de|app)$/.exec(location.hostname);
      var s = m && MEET[m[2]];
      return (s === 'pagina' || s === 'sessie') && !isIntern() ? s : '';
    } catch (e) { return ''; }
  }
  var stand = meetStand();
  window.YG.meetStand = stand;
  window.YG.meetRij = [];
  function meetDoor(wat) {
    return function () {
      if (!stand) return;
      if (window.YGMeet) window.YGMeet[wat].apply(null, arguments);
      else if (window.YG.meetRij && window.YG.meetRij.length < 500) window.YG.meetRij.push([wat, arguments]);
    };
  }
  window.YG.meet = meetDoor('tel');          // (gebeurtenis, object, eigenschappen)
  window.YG.meetKaart = meetDoor('kaart');   // Leaflet-kaart volgen
  window.YG.meetLijst = meetDoor('rij');     // rij met data-id volgen
  if (stand) {
    var ms = document.createElement('script');
    ms.src = '/site/meten.js'; ms.async = true;
    document.head.appendChild(ms);
  }

  // Bezoek tellen voor /admin (Analytics), via dezelfde RPC als /app. Zonder
  // cookies en zonder blijvend id: het sessie-id staat in sessionStorage (weg
  // zodra het tabblad dicht gaat) en wordt niet aan een account gekoppeld.
  // Alleen het pad gaat mee (geen ?stops= of andere query). Hooguit één keer
  // per 30 min per pad. Sinds 14 nov 2026; daarvoor telde alleen /app mee.
  // Op yardigo.be en .de telt niets mee (18 dec 2026), zie teller-zuinig.sql.
  // Eigen apparaten tellen niet mee: /admin zet 'yg-intern' in localStorage.
  // Handmatig per apparaat/domein: ?intern=1 aan, ?intern=0 uit.
  function isIntern() {
    try {
      var m = /[?&]intern=([01])\b/.exec(location.search || '');
      if (m) { if (m[1] === '1') localStorage.setItem('yg-intern', '1'); else localStorage.removeItem('yg-intern'); }
      return localStorage.getItem('yg-intern') === '1';
    } catch (e) { return false; }
  }

  function telBezoek() {
    try {
      if (isIntern()) return;
      if (navigator.webdriver || /bot|crawl|spider|slurp|preview|lighthouse|headless/i.test(navigator.userAgent || '') || /^(localhost|127\.|.*\.vercel\.app$)|\.?yardigo\.(be|de)$/.test(location.hostname)) return;
      var pad = (location.pathname || '/').replace(/\/index\.html$/, '/').slice(0, 300);
      var nuMs = Date.now(), sleutel = 'yg-pv:' + pad, opslag = window.sessionStorage;
      var sid = opslag.getItem('yg-ssid');
      if (!sid) { sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : nuMs.toString(36) + Math.random().toString(36).slice(2, 12); opslag.setItem('yg-ssid', sid); }
      if (nuMs - (+opslag.getItem(sleutel) || 0) < 30 * 60 * 1000) return;
      opslag.setItem(sleutel, String(nuMs));
      var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ3ZWhxdWRod3pjbmtjdXlwdXF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzOTQwNzgsImV4cCI6MjA4OTk3MDA3OH0.A5mPApoGySr97niz6QLZGFSDhsfCqOwi-k8v58mHjMI';
      // Alleen de site waar je vandaan komt (geen volledige verwijzende URL).
      var ref = ''; try { ref = document.referrer ? new URL(document.referrer).origin : ''; } catch (e) { /* geen */ }
      // Link onder een Facebook-post (/s/<code>?h=x → ?via=fb-x): telt als 'via:fb-x'.
      // Getagde links (12 dec 2026): ?utm_source=fb-ad (advertentie), ?utm_source=fb-groep
      // (posts van /oproep in FB-groepen) tellen als 'via:fb-ad' en 'via:fb-groep'.
      var qs = new URLSearchParams(location.search);
      var via = (qs.get('via') || qs.get('utm_source') || '').toLowerCase();
      if (/^[a-z0-9][a-z0-9-]{0,29}$/.test(via)) ref = 'via:' + via;
      fetch('https://fwehqudhwzcnkcuypuqw.supabase.co/rest/v1/rpc/track_page_view', {
        method: 'POST', keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_path: pad, p_session_id: sid, p_referrer: ref, p_lang: nu() })
      }).catch(function () {});
    } catch (e) { /* privévenster of geen opslag: niet tellen */ }
  }

  // Inloggen of "Mijn account" in de kop en in het menu. Dezelfde sessie als /app
  // (Supabase in localStorage); we kijken alleen of er een sessie is, verversen doet account.js of /app.
  function accountKnop() {
    var bar = document.querySelector('.yg-header__end'), paneel = document.getElementById('yg-menu');
    if (!bar || document.querySelector('.yg-acc')) return;
    var ingelogd = false;
    try { var s = JSON.parse(localStorage.getItem('sb-fwehqudhwzcnkcuypuqw-auth-token') || 'null'); ingelogd = !!(s && (s.refresh_token || s.access_token)); } catch (e) { /* geen opslag */ }
    var tekst = t(ingelogd ? 'acc.mine' : 'acc.login', null, taal);
    var doel = ingelogd || /^\/(account|mijn-kraam)/.test(location.pathname) ? '/account' : '/account?terug=' + encodeURIComponent(location.pathname + location.search);
    var a = document.createElement('a');
    a.className = 'yg-acc'; a.href = doel; a.setAttribute('aria-label', tekst);
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg><span></span>';
    a.querySelector('span').textContent = tekst;
    var menuKnop = bar.querySelector('.yg-menu-btn');
    bar.insertBefore(a, menuKnop || null);
    if (paneel) { var m = document.createElement('a'); m.href = doel; m.textContent = tekst; paneel.appendChild(m); }
  }

  // Rij met knoppen die je opzij kunt vegen (lagen op de kaart): de rand vervaagt
  // aan de kant waar nog meer staat, en bij het eerste bezoek schuift de rij één
  // keer een stukje op en terug, zodat je ziet dat je kunt vegen (9 dec 2026).
  // Niet bij "minder beweging"; daarna onthouden in localStorage.
  function veegRijen() {
    var rijen = [].slice.call(document.querySelectorAll('.yg-layers, .yg-toolbar'));
    if (!rijen.length) return;
    function randen(el) {
      var meer = el.scrollWidth - el.clientWidth > 4;
      el.classList.toggle('yg-veeg--l', meer && el.scrollLeft > 4);
      el.classList.toggle('yg-veeg--r', meer && el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    }
    rijen.forEach(function (el) {
      randen(el);
      el.addEventListener('scroll', function () { randen(el); }, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(function () { randen(el); }).observe(el);
      // Knoppen die later verschijnen (Kerstmarkten, Oliebollen) maken de rij langer.
      if (window.MutationObserver) new MutationObserver(function () { randen(el); }).observe(el, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
    });
    var gezien = false;
    try { gezien = localStorage.getItem('yg-veeg') === '1'; } catch (e) { gezien = true; }
    if (gezien || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(pointer: coarse)').matches) return;
    setTimeout(function () {
      var el = rijen.filter(function (r) { return r.offsetParent && r.scrollWidth - r.clientWidth > 24 && r.scrollLeft < 4; })[0];
      if (!el) return;
      try { localStorage.setItem('yg-veeg', '1'); } catch (e) {}
      el.scrollTo({ left: Math.min(90, el.scrollWidth - el.clientWidth), behavior: 'smooth' });
      setTimeout(function () { el.scrollTo({ left: 0, behavior: 'smooth' }); }, 750);
    }, 1800);
  }

  // Klein (i) op een sfeerbeeld: korte uitleg en de weg naar een eigen foto.
  // Eén wolkje voor de hele pagina; dicht met Escape, een tik ernaast of scrollen.
  function sfeerInfo() {
    var wolk = null, van = null, hoogte = 0;
    function dicht(terug) {
      if (!wolk) return;
      wolk.remove(); wolk = null;
      van.setAttribute('aria-expanded', 'false');
      if (terug) van.focus();
      van = null;
    }
    function open(knop) {
      var plek = knop.getAttribute('data-info') === 'plek', id = encodeURIComponent(knop.getAttribute('data-id') || '');
      var markt = /^(markt|beurs)$/.test(knop.getAttribute('data-soort') || '');
      var doel = plek ? '#bijdragen' : markt ? '/v/' + id + '#org-claim' : '/app?v=' + id;
      wolk = document.createElement('div');
      wolk.className = 'yg-infowolk'; wolk.setAttribute('role', 'dialog'); wolk.setAttribute('aria-label', t('sf.kop', null, taal)); wolk.tabIndex = -1;
      wolk.innerHTML = '<strong></strong><p></p><a></a>';
      wolk.children[0].textContent = t('sf.kop', null, taal);
      wolk.children[1].textContent = t(plek ? 'sf.plek' : 'sf.verkoop', null, taal);
      wolk.children[2].textContent = t(plek ? 'sf.plekDoe' : 'sf.verkoopDoe', null, taal);
      wolk.children[2].href = doel;
      wolk.children[2].addEventListener('click', function () { setTimeout(dicht, 0); });
      document.body.appendChild(wolk);
      var r = knop.getBoundingClientRect(), b = wolk.offsetWidth, h = wolk.offsetHeight, rand = 10;
      wolk.style.left = Math.max(rand, Math.min(r.left, document.documentElement.clientWidth - b - rand)) + 'px';
      wolk.style.top = (r.top - h - 6 > 70 ? r.top - h - 6 : r.bottom + 6) + 'px';
      van = knop; hoogte = r.top; knop.setAttribute('aria-expanded', 'true');
      wolk.focus({ preventScroll: true });
    }
    document.addEventListener('click', function (e) {
      var knop = e.target.closest && e.target.closest('.yg-info');
      if (knop) { var zelfde = van === knop; dicht(); if (!zelfde) open(knop); return; }
      if (wolk && !wolk.contains(e.target)) dicht();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && wolk) dicht(true); });
    // Naijlend scrollen na een tik mag het wolkje niet meteen weer sluiten: pas als het knopje echt verschuift.
    function verschoven() { if (wolk && Math.abs(van.getBoundingClientRect().top - hoogte) > 24) dicht(); }
    window.addEventListener('scroll', verschoven, { passive: true });
    window.addEventListener('resize', verschoven);
  }

  // Dag- en nachtstand: site/thema.js zet hem voor het tekenen, hier alleen de knop.
  // In de kop (computer, en pagina's zonder menu) en als regel in het menu (telefoon).
  function nachtKnop() {
    if (!window.YGThema) return;
    var bar = document.querySelector('.yg-header__end'), paneel = document.getElementById('yg-menu'), knoppen = [];
    function maak(klas, plek, voor) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = klas;
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="yg-maan" d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/><g class="yg-zon"><circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/></g></svg><span></span>';
      b.lastChild.textContent = t('nav.nacht', null, taal);
      b.setAttribute('aria-label', t('nav.nacht', null, taal));
      b.addEventListener('click', function () { window.YGThema.zet(!window.YGThema.nacht()); });
      plek.insertBefore(b, voor || null); knoppen.push(b);
    }
    if (bar) maak('yg-nacht' + (paneel ? '' : ' yg-nacht--altijd'), bar, bar.querySelector('.yg-acc, .yg-menu-btn'));
    if (paneel) maak('yg-nacht-menu', paneel);
    function stand() { knoppen.forEach(function (b) { b.setAttribute('aria-pressed', String(window.YGThema.nacht())); }); }
    stand(); document.addEventListener('yg-thema', stand);
  }

  function start() { vertaal(taal); menu(); accountKnop(); nachtKnop(); sfeerInfo(); telBezoek(); veegRijen(); }
  if (app) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
