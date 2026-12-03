/* CRM zakelijk, voorbeelddata. Alles verzonnen: geen bestaande bedrijven of personen.
   Vaste seed en alle datums relatief aan vandaag: "opnieuw vullen" geeft steeds dezelfde set,
   en het bord oogt altijd actueel. Veldnamen volgen docs/bouwregels.md (kopje Data). */
(function () {
  'use strict';
  var CRM = window.CRM, D = CRM.datum;

  /* ---------- Toeval met vaste seed (mulberry32) ---------- */
  var rnd;
  function zaai(a) {
    rnd = function () {
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function getal(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function kans(p) { return rnd() < p; }
  function kies(l) { return l[Math.floor(rnd() * l.length)]; }
  /* gewogen({ a: 3, b: 1 }) of gewogen([[waarde, gewicht], ...]) */
  function gewogen(w) {
    var paren = Array.isArray(w) ? w : Object.keys(w).map(function (k) { return [k, w[k]]; });
    var r = rnd() * paren.reduce(function (s, p) { return s + p[1]; }, 0);
    for (var i = 0; i < paren.length; i++) { r -= paren[i][1]; if (r < 0) return paren[i][0]; }
    return paren[paren.length - 1][0];
  }
  function schud(l) { for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; }

  /* ---------- Datums: werkdagen, en nooit voorbij een grens ---------- */
  var NU;
  function plus(s, n) { return D.plus(s, n); }
  function dagVan(s) { return D.naarDatum(s).getDay(); }
  function vooruit(s) { var w = dagVan(s); return w === 6 ? plus(s, 2) : w === 0 ? plus(s, 1) : s; }
  function terug(s) { var w = dagVan(s); return w === 6 ? plus(s, -1) : w === 0 ? plus(s, -2) : s; }
  function laagste(a, b) { return a < b ? a : b; }
  function hoogste(a, b) { return a > b ? a : b; }
  function tussen(a, b) { return plus(a, getal(0, Math.max(0, D.verschil(b, a)))); }
  function mmdd(s) { var x = s.slice(5); return x === '02-29' ? '02-28' : x; }

  /* ---------- Namen, plaatsen, branches ---------- */
  var MANNEN = ['Jan', 'Henk', 'Gerrit', 'Klaas', 'Jelle', 'Sjoerd', 'Harm', 'Albert', 'Wiebe', 'Roelf', 'Bert', 'Marco', 'Erik', 'Mark', 'Peter', 'Rutger', 'Jeroen', 'Tjeerd', 'Hidde', 'Jacob', 'Geert', 'Hendrik', 'Johan', 'Wouter', 'Bas', 'Martijn', 'Arjen', 'Dirk', 'Freek', 'Remco', 'Sander', 'Jurjen'];
  var VROUWEN = ['Anja', 'Ingrid', 'Marjan', 'Janneke', 'Femke', 'Hilde', 'Gerda', 'Sanne', 'Linda', 'Esther', 'Marieke', 'Wilma', 'Ilse', 'Annemiek', 'Jolanda', 'Petra', 'Karin', 'Renske', 'Baukje', 'Margriet', 'Nienke', 'Tamara'];
  var ACHTERNAMEN = ['Hofstra', 'Veenstra', 'Wiersma', 'Bakker', 'Dijkstra', 'Mulder', 'Smit', 'Kuipers', 'Huizinga', 'de Boer', 'de Vries', 'de Jong', 'de Haan', 'de Wit', 'Bosma', 'Zijlstra', 'Postma', 'Hoekstra', 'Schuiling', 'Meijering', 'Bolhuis', 'Oosterhuis', 'Brouwer', 'Kamphuis', 'Lubbers', 'Hummel', 'Kremer', 'Dekker', 'Nijboer', 'Wolters', 'Tuinstra', 'van der Ploeg', 'van der Velde', 'van den Berg', 'van der Molen', 'Klok', 'Wierenga', 'Venema', 'Hiemstra', 'Doornbos', 'Smid', 'Kloosterman', 'Prins', 'Haveman', 'Steenhuis', 'Holtrop', 'Jonker', 'Talsma', 'Bruins', 'Sikkema', 'Feenstra', 'Boelens', 'Drenth', 'Eising', 'Lanting', 'Moorlag', 'Pieters', 'Reinders', 'Schepers', 'Vos', 'Westerhof', 'Zuidema', 'Hulshof', 'Ensing'];
  var GEBIEDEN = ['Noordveld', 'De Hondsrug', 'Westerkwartier', 'Het Hogeland', 'Drentsche Aa', 'Oldambt', 'Reestdal', 'De Wolden', 'Fivelingo', 'Westerwolde', 'Eemsland', 'Dollardkust', 'Zuidlaardermeer', 'Kop van Drenthe'];
  /* naam: plaats, netnummer, postcodes (van, tot) */
  var PLAATSEN = [
    ['Groningen', '050', 9711, 9747, 14], ['Haren', '050', 9750, 9752, 3], ['Assen', '0592', 9401, 9409, 10], ['Roden', '050', 9301, 9302, 3],
    ['Leek', '0594', 9351, 9351, 2], ['Zuidhorn', '0594', 9801, 9801, 2], ['Hoogezand', '0598', 9601, 9603, 4], ['Veendam', '0598', 9641, 9646, 4],
    ['Stadskanaal', '0599', 9501, 9503, 4], ['Winschoten', '0597', 9671, 9675, 3], ['Delfzijl', '0596', 9931, 9936, 3], ['Appingedam', '0596', 9901, 9903, 2],
    ['Winsum', '0595', 9951, 9951, 2], ['Emmen', '0591', 7811, 7827, 9], ['Coevorden', '0524', 7741, 7742, 3], ['Hoogeveen', '0528', 7901, 7908, 7],
    ['Beilen', '0593', 9411, 9411, 2], ['Westerbork', '0593', 9431, 9431, 1], ['Meppel', '0522', 7941, 7944, 6], ['Steenwijk', '0521', 8331, 8332, 3],
    ['Vollenhove', '0527', 8325, 8325, 1], ['Zwartsluis', '038', 8064, 8064, 1], ['Genemuiden', '038', 8281, 8281, 1], ['Hasselt', '038', 8061, 8061, 1]
  ];
  var STRATEN = ['Industrieweg', 'Handelsweg', 'Edisonstraat', 'Ambachtsweg', 'Nijverheidsweg', 'Transportweg', 'Kanaalweg', 'Stationsweg', 'Hoofdstraat', 'Zuiderhaven', 'Energieweg', 'Marconistraat', 'Dorpsstraat', 'Oosterweg', 'Bedrijvenweg', 'Werkplaatsweg'];
  /* branche, woorden voor de naam, achtervoegsels, gebiedsnamen, wagenpark (klein, middel, groot) */
  var BRANCHES = [
    { naam: 'Bouw', voor: ['Bouwbedrijf', 'Aannemersbedrijf'], na: ['Bouw', 'Bouwgroep'], park: [60, 30, 10] },
    { naam: 'Installatietechniek', voor: ['Installatiebedrijf', 'Installatietechniek'], na: ['Installatietechniek', 'Installaties', 'Elektro'], gebied: ['Installatietechniek'], park: [55, 35, 10] },
    { naam: 'Transport en logistiek', voor: ['Transportbedrijf', 'Koeriersdienst'], na: ['Transport', 'Logistiek'], park: [40, 40, 20] },
    { naam: 'Zorg', voor: ['Fysiotherapie', 'Tandartspraktijk'], gebied: ['Zorggroep', 'Thuiszorg'], park: [50, 30, 20] },
    { naam: 'Food', voor: ['Bakkerij', 'Slagerij', 'Cateringbedrijf'], na: ['Catering', 'Food'], park: [80, 18, 2] },
    { naam: 'Agrarisch', voor: ['Loonbedrijf', 'Melkveebedrijf'], na: ['Agri', 'Loonwerk'], park: [85, 15, 0] },
    { naam: 'Groen', voor: ['Hoveniersbedrijf'], na: ['Groen', 'Tuinen'], park: [75, 25, 0] },
    { naam: 'Schilders en afbouw', voor: ['Schildersbedrijf', 'Stukadoorsbedrijf'], na: ['Afbouw', 'Schilders'], park: [75, 25, 0] },
    { naam: 'Zakelijke dienstverlening', voor: ['Accountantskantoor', 'Administratiekantoor', 'Adviesbureau'], na: ['Accountants', 'Advies'], park: [80, 18, 2] },
    { naam: 'Metaal en techniek', voor: ['Machinefabriek', 'Constructiebedrijf'], na: ['Techniek', 'Metaal'], park: [60, 32, 8] },
    { naam: 'Schoonmaak', voor: ['Schoonmaakbedrijf'], na: ['Schoonmaak', 'Facilitair'], gebied: ['Schoonmaakdiensten'], park: [50, 35, 15] },
    { naam: 'Kinderopvang en onderwijs', gebied: ['Kinderopvang', 'Scholengroep'], park: [80, 20, 0] },
    { naam: 'ICT', na: ['ICT', 'Automatisering', 'Software'], park: [80, 20, 0] },
    { naam: 'Detailhandel', voor: ['Fietsenhandel', 'Woonwinkel'], na: ['Wonen', 'Interieur'], park: [90, 10, 0] }
  ];
  var VLOOTAUTOS = ['Volkswagen Caddy', 'Volkswagen Transporter', 'Ford Transit Custom', 'Renault Trafic', 'Peugeot e-208', 'Kia Niro', 'Skoda Octavia Combi', 'Volvo XC60', 'Tesla Model 3', 'Opel Vivaro', 'Mercedes-Benz Vito', 'Hyundai Kona Electric', 'Volkswagen ID.4', 'Citroën Berlingo', 'Renault Kangoo', 'Ford Ranger'];
  var EIGENAUTOS = ['Toyota Proace', 'Toyota Corolla Touring Sports', 'Toyota RAV4', 'Toyota Hilux', 'BYD Atto 3', 'Suzuki Vitara'];
  var DEALERS = ['Volkswagen-dealer in de regio', 'Ford-dealer in de regio', 'Eigen beheer, gekocht', 'ADG Groep'];

  var BEDRIJFNOTITIES = ['Rijdt veel bouwplaatsen af, trekgewicht is belangrijk', 'Wil overstappen op elektrisch, laadpalen op eigen terrein', 'Beslist alles samen met de boekhouder', 'Wagenpark wordt per jaar een paar auto\'s vervangen', 'Zit in dezelfde ondernemersvereniging als Ruurt', 'Bestelauto\'s moeten een imperiaal kunnen hebben', 'Rijdt vooral korte ritten in de stad', 'Directie wil alles via operational lease', 'Groeit hard, verwacht volgend jaar meer mensen in dienst', 'Heeft slechte ervaring met lange levertijden'];
  var PERSOONLIJK = ['Fan van FC Groningen, heeft een seizoenkaart', 'Supporter van FC Emmen', 'Fietst in het weekend, racefiets', 'Twee kinderen, zoon zit op voetbal', 'Golft op vrijdagmiddag', 'Zeilt in de zomer op het Lauwersmeer', 'Gaat elk jaar skiën in Oostenrijk', 'Vist graag, heeft een bootje', 'Rijdt privé een oude Land Cruiser', 'Drinkt geen koffie, alleen thee', 'Dochter rijdt paardenwedstrijden', 'Zit in het bestuur van de ondernemersvereniging', 'Loopt elk jaar de 4 Mijl', 'Jaagt in het najaar', 'Speelt korfbal'];
  /* notitie met {maand}, en de herinnering die erbij hoort */
  var MET_VERVOLG = [
    ['Gaat in {maand} met het gezin naar {land}', 'Vragen hoe de vakantie in {land} was'],
    ['Dochter studeert in {maand} af', 'Vragen hoe het afstuderen van de dochter ging'],
    ['Verhuist in {maand} met het bedrijf naar een nieuw pand', 'Vragen hoe de verhuizing is gegaan'],
    ['Wordt in {maand} {opa}', 'Feliciteren met het kleinkind'],
    ['Loopt in {maand} een halve marathon', 'Vragen hoe de halve marathon ging'],
    ['Heeft in {maand} een knieoperatie', 'Vragen hoe het met de knie gaat'],
    ['Viert in {maand} dat het bedrijf 25 jaar bestaat', 'Feliciteren met 25 jaar bedrijf'],
    ['Gaat in {maand} op wintersport', 'Vragen hoe de wintersport was']
  ];
  var LANDEN = ['Oostenrijk', 'Italië', 'Frankrijk', 'Kroatië', 'Noorwegen', 'Portugal'];

  /* ---------- Traject: verdelingen ---------- */
  var FASEN = ['lead', 'contact', 'afspraak', 'offerte', 'order', 'afgeleverd'];
  var GAT = [[0, 10], [3, 20], [2, 15], [5, 40], [20, 120]]; /* dagen van fase i naar i+1 */
  var PARKEER = [0.02, 0.13, 0.13, 0.13];                   /* kans op geparkeerd als het daar stopt */
  var GROEI = 0.35;                                         /* extra volume aan het eind van de historie */
  var AM = { ruurt: 18, johan: 30, robert: 28, rick: 24 };
  var MERKEN = { 'Toyota': 55, 'BYD': 27, 'Suzuki': 8, 'Lexus': 6, 'ADG Lease': 4 };
  var BRONNEN = { 'Gripp': 25, 'MKB-belsessie': 20, 'Showroom': 12, 'Aftersales': 8, 'LinkedIn': 8, 'Visitekaartje': 7, 'Eigen netwerk': 12, 'Bestaande klant': 8 };
  var CAMPAGNES = ['', '', 'Zakelijk elektrisch rijden', 'Bedrijfswagenweken', 'Zakelijke leaseweken'];
  var FINANCIERING = { 'Operational lease': 45, 'Financial lease': 22, 'Koop': 25, 'Short lease': 8 };
  var LEASE_TOYOTA = { 'ADG Lease': 30, 'Toyota Financial Services': 25, 'Louwman Financial Services': 10, 'Ayvens': 10, 'Athlon': 8, 'Arval': 7, 'Alphabet': 5, 'Hiltermann Lease': 5 };
  var LEASE_BYD = { 'ADG Lease': 35, 'Ayvens': 15, 'Athlon': 12, 'Arval': 12, 'Hiltermann Lease': 10, 'Alphabet': 8, 'Anders': 8 };
  var TEMP = {
    lead: { Koud: 55, Lauw: 35, Warm: 10 }, contact: { Koud: 20, Lauw: 45, Warm: 30, Hot: 5 },
    afspraak: { Lauw: 25, Warm: 55, Hot: 20 }, offerte: { Lauw: 10, Warm: 50, Hot: 40 },
    order: { Warm: 15, Hot: 85 }, afgeleverd: { Hot: 1 }, verloren: { Koud: 60, Lauw: 40 }, geparkeerd: { Koud: 40, Lauw: 60 }
  };
  var REDENEN = [
    { 'Geen gehoor': 55, 'Wenst geen contact': 15, 'Nog niet toe aan nieuwe auto': 18, 'Leasecontract loopt nog niet af': 12 },
    { 'Nog niet toe aan nieuwe auto': 30, 'Leasecontract loopt nog niet af': 28, 'Koos een andere partij': 15, 'Geen gehoor': 10, 'Wenst geen contact': 4, 'Anders': 13 },
    { 'Koos een andere partij': 30, 'Prijs': 25, 'Nog niet toe aan nieuwe auto': 25, 'Anders': 20 },
    { 'Prijs': 40, 'Koos een andere partij': 40, 'Anders': 20 }
  ];
  var TRAJECTNOTITIES = ['Wil graag elektrisch, heeft laadpalen op eigen terrein', 'Bijtelling is voor de DGA het belangrijkste', 'Trekhaak nodig, trekt een aanhanger van 1.500 kg', 'Beslist samen met de boekhouder', 'Wil eerst de levertijd weten', 'Vergelijkt met een offerte van een andere dealer', 'Rijdt veel lange ritten, actieradius is belangrijk', 'Wil de auto\'s in de bedrijfskleuren laten bestickeren'];

  /* ---------- Activiteiten: wat een verkoper opschrijft ---------- */
  var TXT = {
    poging: ['Geen gehoor, voicemail ingesproken', 'Geen gehoor, morgen nog een keer', 'Twee keer gebeld, niemand neemt op', 'Ging direct naar de voicemail', 'Receptie zegt dat {v} in de buitendienst zit'],
    start: ['Lead uit de belsessie, wagenpark loopt deels af', 'Doorgestuurd vanuit de showroom', 'Kaartje gekregen op de ondernemersavond', 'Tip van de werkplaats: auto\'s zijn aan vervanging toe', 'Reageerde op ons bericht op LinkedIn', 'Aanvraag binnengekomen via de site'],
    contact: {
      Gebeld: ['Gebeld met {v}, staat open voor een gesprek', 'Gebeld, wil na de bouwvak verder praten', 'Gebeld, er lopen dit jaar een paar contracten af', 'Gesproken met {v}, interesse in elektrisch vanwege de bijtelling', 'Gebeld, wil eerst weten wat de {m} zakelijk kost'],
      Gemaild: ['Info over de {m} gemaild', 'Brochure en prijslijst {m} gemaild', '{v} mailde terug, wil een keer langskomen'],
      Geappt: ['Geappt met {v}, belt volgende week terug', 'Appje van {v}, wil de {m} een keer zien']
    },
    tussen: {
      Gebeld: ['Even gebeld hoe het ervoor staat', 'Gebeld, nog geen besluit', 'Gebeld over de levertijd van de {m}', 'Gebeld, {v} is op vakantie, volgende week weer'],
      Gemaild: ['Bijtellingsberekening gemaild', 'Uitrustingslijst {m} gemaild', 'Info over laadpalen gemaild'],
      Geappt: ['Geappt, komt er deze week op terug', 'Foto\'s van de {m} geappt']
    },
    afspraak: {
      'Bezoek bij klant': ['Op de zaak geweest, wagenpark doorgenomen', 'Langs geweest bij {v}, wensen doorgenomen'],
      'Afspraak in showroom': ['{v} was in de showroom, {m} bekeken', 'Gesprek in de showroom, uitvoeringen {m} doorgenomen'],
      'Proefrit': ['Proefrit gemaakt met de {m}, was enthousiast', 'Proefrit {m}, vond hem stil en ruim'],
      'Online': ['Online afspraak gehad, wensen en budget doorgenomen']
    },
    nabellen: ['Offerte nagebeld, gaat het intern bespreken', 'Nagebeld, twijfelt nog over de uitvoering', 'Nagebeld, wacht op akkoord van de directie'],
    order: ['Order getekend, {n}x {m}', 'Getekende order binnen, {n}x {m}'],
    naOrder: ['Gebeld over de afleverdatum', 'Kenteken en papieren rondgemaakt', 'Gemaild met de planning van de aflevering'],
    aflevering: ['Auto afgeleverd en alles uitgelegd', 'Afgeleverd, laadpas en app samen ingesteld', 'Afgeleverd op de zaak, {v} was blij'],
    geparkeerd: ['Gebeld, contract loopt nog een jaar, dan opnieuw', 'Gebeld, wil na de zomer opnieuw kijken', 'Gesproken, eerst de verbouwing afronden, daarna opnieuw']
  };
  var AFSPRAAK_ACT = { 'Bezoek bij klant': 'Bezoek', 'Afspraak in showroom': 'Bezoek', 'Proefrit': 'Proefrit', 'Online': 'Gebeld' };
  /* Verloren: [soort, tekst] bij de lead (index 0) en daarna (index 1) */
  var VERLOREN = {
    'Geen gehoor': [['Geen gehoor', 'Weer geen gehoor, voor nu afgesloten'], ['Geen gehoor', 'Reageert nergens meer op, afgesloten']],
    'Wenst geen contact': [['Notitie', 'Via de receptie: geen interesse'], ['Gebeld', 'Gebeld, wil niet meer gebeld worden']],
    'Nog niet toe aan nieuwe auto': [['Notitie', 'Mail terug: auto\'s rijden nog prima'], ['Gebeld', 'Gebeld, auto\'s rijden nog prima, voorlopig niks']],
    'Leasecontract loopt nog niet af': [['Notitie', 'Mail terug: contract loopt nog twee jaar'], ['Gebeld', 'Gebeld, leasecontract loopt nog ruim een jaar']],
    'Koos een andere partij': [null, ['Gebeld', 'Gebeld, heeft bij een andere dealer getekend']],
    'Prijs': [null, ['Gebeld', 'Gebeld, vond het te duur, gaat voor de andere offerte']],
    'Anders': [null, ['Gebeld', 'Gebeld, bedrijf wordt overgenomen, alles ligt stil']]
  };
  function vul(tekst, t, c) {
    var m = t.model || (t.merk === 'ADG Lease' ? 'leaseauto' : t.merk);
    return tekst.replace(/\{v\}/g, c ? c.voornaam : 'de klant').replace(/\{m\}/g, m).replace(/\{n\}/g, t.aantal);
  }
  function km(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  /* ---------- Bedrijven en contacten ---------- */
  function slug(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function hoofd(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function splitsNaam(s) { var m = s.match(/^((?:van (?:der |den )?|de ))?(.+)$/); return { tv: (m[1] || '').trim(), an: m[2] }; }
  function pad2(n) { return String(n).padStart(2, '0'); }

  function bedrijfsnaam(br) {
    var opties = [];
    var an = kies(ACHTERNAMEN), achter = hoofd(an);
    if (br.voor) opties.push(kies(br.voor) + ' ' + achter);
    if (br.na) opties.push(achter + ' ' + kies(br.na));
    if (br.gebied) opties.push(kies(br.gebied) + ' ' + kies(GEBIEDEN));
    return kies(opties);
  }

  function maakBedrijven(uit) {
    var namen = {}, nr = 0, mobiel = 0;
    while (uit.bedrijven.length < 160) {
      var br = kies(BRANCHES), naam = bedrijfsnaam(br);
      if (namen[naam]) continue;
      namen[naam] = true; nr++;
      var p = gewogen(PLAATSEN.map(function (x) { return [x, x[4]]; }));
      var grootte = gewogen([[0, br.park[0]], [1, br.park[1]], [2, br.park[2]]]);
      var park = grootte === 0 ? getal(2, 14) : grootte === 1 ? getal(15, 40) : getal(41, 80);
      var s = slug(naam);
      var b = {
        id: 'b' + nr, naam: naam, straat: kies(STRATEN), huisnummer: String(getal(1, 140)) + (kans(0.1) ? kies(['a', 'b']) : ''),
        postcode: getal(p[2], p[3]) + ' ' + String.fromCharCode(65 + getal(0, 25), 65 + getal(0, 25)), plaats: p[0],
        telefoon: p[1].length === 3 ? p[1] + ' 555 0' + (nr % 10) + ' ' + pad2(getal(10, 99)) : p[1] + ' 55 0' + Math.floor(nr / 100) + ' ' + pad2(nr % 100),
        website: 'www.' + s + '.example', kvk: '9900' + String(1000 + nr * 37 % 9000), branche: br.naam,
        wagenpark: park, vloot: [], accountmanager: gewogen(AM), notitie: kans(0.25) ? kies(BEDRIJFNOTITIES) : '', aangemaakt: null
      };
      /* Wat ze nu rijden: 1 tot 3 regels, samen niet meer dan het wagenpark */
      var rest = park, regels = getal(1, 3);
      for (var i = 0; i < regels && rest > 0; i++) {
        var eigen = kans(0.2), aantal = i === regels - 1 ? rest : getal(1, Math.max(1, Math.ceil(rest * 0.6)));
        var partij = kans(0.7) ? gewogen(LEASE_TOYOTA) : (eigen ? 'ADG Groep' : kies(DEALERS));
        b.vloot.push({ auto: eigen ? kies(EIGENAUTOS) : kies(VLOOTAUTOS), aantal: aantal, partij: partij, einde: kans(0.15) ? null : D.plusMaanden(NU, getal(-2, 36)).slice(0, 8) + '01' });
        rest -= aantal;
      }
      uit.bedrijven.push(b);
      /* 1 tot 3 contacten, de eerste is het aanspreekpunt */
      var n = gewogen([[1, 45], [2, 35], [3, 20]]), voornamen = {};
      for (var j = 0; j < n; j++) {
        var man = kans(0.68), vn = man ? kies(MANNEN) : kies(VROUWEN);
        if (voornamen[vn]) { j--; continue; }
        voornamen[vn] = true;
        var nm = splitsNaam(kies(ACHTERNAMEN)), fr = functieRol(j === 0, park);
        mobiel++;
        uit.contacten.push({
          id: 'c' + (uit.contacten.length + 1), bedrijfId: b.id, aanhef: man ? 'Dhr.' : 'Mevr.', voornaam: vn, tussenvoegsel: nm.tv, achternaam: nm.an,
          functie: fr[0], rol: fr[1], email: slug(vn) + '@' + s + '.example',
          telefoon: kans(0.85) ? '06 55 5' + Math.floor(mobiel / 1000) % 10 + ' ' + pad2(Math.floor(mobiel / 10) % 100) + ' ' + pad2(getal(0, 9) * 10 + mobiel % 10) : b.telefoon,
          verjaardag: '', notitie: '', primair: j === 0, aangemaakt: null, _man: man
        });
      }
    }
  }
  function functieRol(primair, park) {
    if (primair) {
      var r = park < 15 ? gewogen({ eig: 85, wpb: 5, fin: 10 }) : gewogen({ eig: 30, wpb: 50, fin: 20 });
      if (r === 'eig') return [kies(['Directeur-eigenaar', 'Eigenaar', 'Directeur']), 'Eigenaar / DGA'];
      if (r === 'wpb') return [kies(['Wagenparkbeheerder', 'Facilitair manager']), 'Wagenparkbeheerder'];
      return [kies(['Financieel manager', 'Controller']), 'Financieel'];
    }
    return kies([
      ['HR-adviseur', 'HR'], ['P&O-manager', 'HR'], ['Office manager', 'Anders'], ['Bedrijfsleider', 'Anders'], ['Inkoper', 'Inkoop'],
      ['Projectleider', 'Berijder'], ['Uitvoerder', 'Berijder'], ['Accountmanager buitendienst', 'Berijder'], ['Wagenparkbeheerder', 'Wagenparkbeheerder'], ['Controller', 'Financieel']
    ]);
  }

  /* Verjaardagen (40%, waarvan acht in de komende 30 dagen en één morgen) en persoonlijke notities (30%) */
  function maakPersoonlijk(uit, herinneringen, bedrijf) {
    var cs = schud(uit.contacten.slice()), aantalJarig = Math.round(cs.length * 0.4);
    cs.slice(0, aantalJarig).forEach(function (c, i) {
      var over = i === 0 ? 1 : i < 8 ? getal(2, 30) : getal(32, 364);
      c.verjaardag = mmdd(plus(NU, over));
    });
    /* 20 jaarlijkse verjaardagsherinneringen: de acht die eraan komen en twaalf andere */
    cs.slice(0, 20).forEach(function (c, i) {
      var b = bedrijf[c.bedrijfId];
      herinneringen.push({ soort: 'Verjaardag', datum: D.volgendeVerjaardag(c.verjaardag), tekst: 'Feliciteren met de verjaardag', voor: b.accountmanager,
        trajectId: null, bedrijfId: b.id, contactId: c.id, mail: i % 2 ? 'ochtend' : 'dagvooraf', jaarlijks: true, klaar: false, klaarOp: null, aangemaakt: null });
    });
    /* Acht notities met een vervolgvraag in de komende weken, de rest gewoon een notitie */
    var andere = schud(uit.contacten.slice()), aantalNotitie = Math.round(andere.length * 0.3);
    andere.slice(0, aantalNotitie).forEach(function (c, i) {
      if (i >= 8) { c.notitie = kies(PERSOONLIJK); return; }
      var sjab = MET_VERVOLG[i], datum = vooruit(plus(NU, getal(2, 28))), land = kies(LANDEN);
      var maand = D.MAANDEN[D.maand(plus(datum, -getal(3, 10)))];
      c.notitie = sjab[0].replace('{maand}', maand).replace('{land}', land).replace('{opa}', c._man ? 'opa' : 'oma');
      var b = bedrijf[c.bedrijfId];
      herinneringen.push({ soort: 'Persoonlijk', datum: datum, tekst: sjab[1].replace('{land}', land), voor: b.accountmanager,
        trajectId: null, bedrijfId: b.id, contactId: c.id, mail: 'geen', jaarlijks: false, klaar: false, klaarOp: null, aangemaakt: plus(NU, -getal(5, 40)) });
    });
  }

  /* ---------- Trajecten ---------- */
  function vooruitKeten(start, k) {
    var d = [start];
    for (var i = 0; i < k; i++) d.push(vooruit(plus(d[i], getal(GAT[i][0], GAT[i][1]))));
    return d;
  }
  function terugKeten(eind, k) {
    var d = []; d[k] = eind;
    for (var i = k - 1; i >= 0; i--) d[i] = terug(plus(d[i + 1], -getal(GAT[i][0], GAT[i][1])));
    return d;
  }
  /* De afspraak zelf: 0 tot 10 dagen na het bereiken van fase afspraak, en voor de offerte */
  function afspraakDatum(d) {
    if (d.length < 3) return null;
    var ruimte = d[3] ? Math.min(10, D.verschil(d[3], d[2])) : 10;
    var a = vooruit(plus(d[2], getal(0, ruimte)));
    return d[3] && a > d[3] ? d[3] : a;
  }

  /* Vult merk, model, financiering en de rest. k = index van de hoogst bereikte fase. */
  function details(t, b, contacten, k) {
    var merk = gewogen(MERKEN), fin, lm = '';
    t.merk = merk;
    t.model = merk === 'ADG Lease' || (k === 0 && kans(0.4)) || (k === 1 && kans(0.15)) ? '' : kies(CRM.MODELLEN[merk]);
    var a = gewogen([[1, 56], [2, 22], [3, 13], [4, 5], [0, 4]]);
    if (!a) a = merk === 'Toyota' || merk === 'BYD' ? getal(5, 12) : 2; /* grote orders alleen bij Toyota en BYD */
    t.aantal = Math.max(1, Math.min(merk === 'Lexus' ? Math.min(a, 2) : merk === 'Toyota' || merk === 'BYD' ? a : Math.min(a, 3), b.wagenpark));
    fin = k === 0 && kans(0.6) || k === 1 && kans(0.3) ? 'Nog onbekend' : (merk === 'ADG Lease' ? kies(['Operational lease', 'Financial lease']) : gewogen(FINANCIERING));
    var lease = /lease/i.test(fin);
    if (lease) lm = merk === 'ADG Lease' ? 'ADG Lease' : gewogen(merk === 'BYD' ? LEASE_BYD : LEASE_TOYOTA);
    t.financiering = fin; t.leasemaatschappij = lm;
    t.looptijd = fin === 'Short lease' ? kies([6, 12, 18]) : lease ? kies([36, 48, 48, 60, 60]) : null;
    t.kilometrage = lease ? kies([15000, 20000, 20000, 25000, 30000, 35000]) : null;
    t.bron = gewogen(BRONNEN);
    t.campagne = t.bron === 'MKB-belsessie' ? 'MKB belsessies proactive' : t.bron === 'Gripp' ? kies(CAMPAGNES) : '';
    t.vestiging = merk === 'BYD' ? kies(['ADG Groningen BYD', 'BYD Meppel-Zwolle']) : kies(['ADG Assen', 'ADG Hoogeveen', 'ADG Emmen', 'ADG Groningen Toyota & Lexus', 'ADG Veendam']);
    t.notitie = kans(0.15) ? kies(TRAJECTNOTITIES) : '';
    var primair = contacten.filter(function (c) { return c.primair; })[0];
    t.contactId = (kans(0.65) ? primair : kies(contacten)).id;
  }

  function leegTraject(b) {
    return {
      bedrijfId: b.id, contactId: null, behandelaar: b.accountmanager, status: 'open', fase: 'lead', temperatuur: 'Koud',
      merk: '', model: '', aantal: 1, financiering: 'Nog onbekend', leasemaatschappij: '', looptijd: null, kilometrage: null,
      bron: '', campagne: '', vestiging: '', offerteGemaakt: false, verwachteAflevering: null, afleverdatum: null, notitie: '',
      historie: [], verliesreden: null, geslotenOp: null, opnieuwOp: null, aangemaakt: null
    };
  }
  /* Historie zonder gaten tot de bereikte fase */
  function zetKeten(t, d) {
    t.historie = d.map(function (datum, i) { return { fase: FASEN[i], datum: datum, door: t.behandelaar }; });
    t.fase = FASEN[d.length - 1];
    t.aangemaakt = d[0];
    t.offerteGemaakt = d.length > 3;
    if (d.length > 5) t.afleverdatum = d[5];
  }

  /* Startdatums met een lichte seizoensgolf (rustig in de bouwvak en rond kerst) en groei.
     Gelaagd getrokken over de kansverdeling, zodat het volume per maand niet van het toeval afhangt. */
  var SEIZOEN = [1.15, 1.1, 1.05, 1.0, 0.95, 0.9, 0.7, 0.75, 1.1, 1.1, 1.0, 0.8];
  function startVerdeling(van, tot, groei) {
    var lengte = D.verschil(tot, van), som = 0, cum = [];
    for (var n = 0; n <= lengte; n++) {
      var s = plus(van, n), w = dagVan(s) % 6 ? SEIZOEN[D.maand(s)] * (1 + groei * n / lengte) : 0;
      cum.push(som += w);
    }
    /* u tussen 0 en 1 geeft een werkdag */
    return function (u) {
      var doel = u * som, lo = 0, hi = cum.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < doel) lo = m + 1; else hi = m; }
      return plus(van, lo);
    };
  }

  /* ---------- Activiteiten bij een traject ---------- */
  function maakActiviteiten(t, x, c) {
    var uit = [], d = x.d, k = d.length - 1;
    function zet(datum, soort, tekst) { uit.push({ datum: datum, soort: soort, tekst: vul(tekst, t, c) }); }
    if (k >= 1) { var s1 = gewogen({ Gebeld: 60, Gemaild: 25, Geappt: 15 }); zet(d[1], s1, kies(TXT.contact[s1])); }
    if (x.afspraak && x.afspraak <= NU && (!x.eind || x.afspraak <= x.eind)) zet(x.afspraak, AFSPRAAK_ACT[x.soort], kies(TXT.afspraak[x.soort]));
    if (k >= 3) {
      zet(d[3], 'Gemaild', t.looptijd ? 'Offerte {m} gemaild, ' + t.looptijd + ' maanden ' + km(t.kilometrage) + ' km'
        : t.aantal > 1 ? 'Offerte {n}x {m} gemaild' : 'Offerte {m} gemaild, koop');
    }
    if (k >= 4) zet(d[4], kies(['Bezoek', 'Gemaild']), kies(TXT.order));
    if (k >= 5) zet(d[5], 'Bezoek', kies(TXT.aflevering));
    if (x.eind && t.status === 'verloren') {
      var v = VERLOREN[t.verliesreden][k === 0 ? 0 : 1] || VERLOREN[t.verliesreden][1];
      zet(x.eind, v[0], v[1]);
    }
    if (x.eind && t.status === 'geparkeerd') zet(x.eind, 'Gebeld', kies(TXT.geparkeerd));
    var laatste = x.eind || d[k];
    if (x.lopend) {
      /* Lopend: altijd iets van de afgelopen week */
      laatste = NU;
      var recent = hoogste(d[k], terug(plus(NU, -getal(0, 6))));
      if (k === 0) { if (kans(0.6)) zet(recent, 'Geen gehoor', kies(TXT.poging)); else zet(recent, 'Notitie', kies(TXT.start)); }
      else if (k === 4) zet(recent, 'Gebeld', kies(TXT.naOrder));
      else { var s2 = gewogen({ Gebeld: 50, Gemaild: 25, Geappt: 25 }); zet(recent, s2, kies(TXT.tussen[s2])); }
    }
    /* Aanvullen tot een geloofwaardig aantal, maximaal 6 */
    var doel = getal([1, 2, 2, 3, 4, 5][k], [2, 3, 3, 4, 5, 5][k]);
    var pogingen = 0;
    while (uit.length < doel && pogingen++ < 10) {
      var dt = tussen(d[0], laatste), w = terug(dt);
      if (w >= d[0]) dt = w;
      if (k === 0 || dt < d[1]) zet(dt, dt === d[0] && kans(0.5) ? 'Notitie' : 'Geen gehoor', dt === d[0] ? kies(TXT.start) : kies(TXT.poging));
      else if (k >= 4 && dt > d[4]) zet(dt, 'Gebeld', kies(TXT.naOrder));
      else if (k >= 3 && dt > d[3]) zet(dt, 'Gebeld', kies(TXT.nabellen));
      else { var s3 = gewogen({ Gebeld: 50, Gemaild: 30, Geappt: 20 }); zet(dt, s3, kies(TXT.tussen[s3])); }
    }
    return uit;
  }

  /* ---------- Doelen uit wat er gerealiseerd is ---------- */
  function op5(n) { return Math.max(5, Math.round(n / 5) * 5); }
  function ordersPerJaar(trajecten) {
    var uit = {};
    trajecten.forEach(function (t) {
      var h = t.historie.find(function (x) { return x.fase === 'order'; });
      if (!h) return;
      var j = D.jaar(h.datum), g = CRM.merkgroep(t.merk);
      uit[j] = uit[j] || { Toyota: 0, BYD: 0, Overig: 0 };
      uit[j][g] += t.aantal;
    });
    return uit;
  }

  /* Doelen: vorig jaar het gerealiseerde, dit jaar ongeveer 10% erboven (5 tot 15%), volgend jaar nog 8% erbij,
     afgerond op vijftallen. De merkgroep die het hardst loopt, zit net boven zijn doel (in december ook echt
     erboven), de andere twee naar rato van het jaar net onder. Dat stellen we bij met hooguit één auto per
     order van dit jaar; lukt dat niet, dan schuift het doel binnen de marge mee.
     Gebeurt voor de activiteiten, zodat "Order getekend, 3x ..." blijft kloppen. */
  function bijstellen(uit) {
    var jaar = D.jaar(NU), fractie = (D.verschil(NU, jaar + '-01-01') + 1) / 365;
    var gerealiseerd = ordersPerJaar(uit.trajecten), leeg = { Toyota: 0, BYD: 0, Overig: 0 };
    var vorig = gerealiseerd[jaar - 1] || leeg, nu = gerealiseerd[jaar] || leeg;
    var koploper = CRM.MERKGROEPEN.slice().sort(function (a, b) { return nu[b] / (vorig[b] || 1) - nu[a] / (vorig[a] || 1); })[0];
    function streef(g, doel) {
      var plan = doel * fractie;
      return g === koploper ? Math.max(Math.round(plan * 1.05), fractie > 0.9 ? doel + 1 : 0) : Math.round(plan * 0.95);
    }
    function maxVan(t) { return Math.min(t.merk === 'Lexus' ? 2 : 4, bedrijfVan[t.bedrijfId].wagenpark); }
    uit.doelen[jaar - 1] = {}; uit.doelen[jaar] = {}; uit.doelen[jaar + 1] = {};
    CRM.MERKGROEPEN.forEach(function (g) {
      var orders = schud(uit.trajecten.filter(function (t) {
        var o = CRM.traject.bereikt(t, 'order');
        return o && D.jaar(o) === jaar && CRM.merkgroep(t.merk) === g;
      }));
      var omhoog = orders.filter(function (t) { return t.aantal < maxVan(t); }).length;
      var omlaag = orders.filter(function (t) { return t.aantal > 1 && t.aantal <= 4; }).length;
      /* Doelen van dichtbij 10% naar verder weg; de eerste die met de bijstelling haalbaar is, wint */
      var kandidaten = [];
      for (var doel = op5(vorig[g] * 1.05); doel <= op5(vorig[g] * 1.15); doel += 5) kandidaten.push(doel);
      kandidaten.sort(function (a, b) { return Math.abs(a - vorig[g] * 1.1) - Math.abs(b - vorig[g] * 1.1); });
      var keuze = kandidaten.map(function (d) { return { doel: d, nodig: streef(g, d) - nu[g] }; });
      var beste = keuze.find(function (k) { return k.nodig >= -omlaag && k.nodig <= omhoog; }) ||
        keuze.slice().sort(function (a, b) { return Math.abs(a.nodig) - Math.abs(b.nodig); })[0];
      uit.doelen[jaar - 1][g] = op5(vorig[g]);
      uit.doelen[jaar][g] = beste.doel;
      uit.doelen[jaar + 1][g] = op5(beste.doel * 1.08);
      var verschil = beste.nodig;
      orders.forEach(function (t) {
        if (verschil > 0 && t.aantal < maxVan(t)) { t.aantal++; verschil--; }
        else if (verschil < 0 && t.aantal > 1 && t.aantal <= 4) { t.aantal--; verschil++; }
      });
    });
  }
  var bedrijfVan;

  /* ---------- Marktbestand (Marktview), verzonnen ----------
     Op één op de zestien na staan de bedrijven uit het CRM erin, met hetzelfde KvK-nummer. De rest is aangevuld tot
     het aantal per wagenparkklasse van het echte bestand: 7.709 hoofdkantoren, waarvan 824 met 10 of meer auto's.
     Eigen seed, zodat het CRM-deel van de voorbeelddata hetzelfde blijft. */
  var MARKT_KLASSEN = [['1-4', 4, 5846], ['5-9', 9, 1039], ['10-14', 14, 316], ['15-24', 24, 223], ['25-49', 49, 185], ['50-99', 99, 100]];
  var MARKT_MEDEWERKERS = [
    { '1-4': 85, '5-9': 10, '10-49': 5 }, { '1-4': 20, '5-9': 45, '10-49': 33, '50-249': 2 }, { '5-9': 10, '10-49': 75, '50-249': 15 },
    { '5-9': 5, '10-49': 70, '50-249': 25 }, { '10-49': 50, '50-249': 50 }, { '10-49': 30, '50-249': 70 }
  ];
  var RECHTSVORM = { 'BV': 64, 'VOF': 22, 'Stichting': 8, 'Eenmanszaak': 3, 'CV': 1, 'Vereniging': 1, 'Coöperatie': 1 };
  var RECHTSVORM_ZORG = { 'Stichting': 60, 'BV': 35, 'Vereniging': 5 };
  var marktKlaar = null;

  function markt() {
    if (marktKlaar) return marktKlaar;
    zaai(9731);
    NU = D.vandaag();
    var crm = { bedrijven: [], contacten: [] };
    maakBedrijven(crm); /* dezelfde seed als maak(), dus dezelfde bedrijven */
    zaai(5150);
    var uit = [], bezet = {}, perKlasse = MARKT_KLASSEN.map(function () { return 0; });
    function klasseVan(n) { for (var i = 0; i < MARKT_KLASSEN.length; i++) if (n <= MARKT_KLASSEN[i][1]) return i; return MARKT_KLASSEN.length - 1; }
    function voeg(b, k) {
      perKlasse[k]++;
      uit.push({
        kvk: b.kvk, naam: b.naam, straat: b.straat, huisnummer: b.huisnummer, postcode: b.postcode, plaats: b.plaats, telefoon: b.telefoon,
        branche: b.branche, wagenpark: MARKT_KLASSEN[k][0], medewerkers: gewogen(MARKT_MEDEWERKERS[k]),
        rechtsvorm: gewogen(b.branche === 'Zorg' || b.branche === 'Kinderopvang en onderwijs' ? RECHTSVORM_ZORG : RECHTSVORM),
        accountmanager: b.accountmanager
      });
    }
    crm.bedrijven.forEach(function (b) { bezet[slug(b.naam) + '|' + b.plaats] = true; });
    crm.bedrijven.forEach(function (b, i) { if ((i + 1) % 16) voeg(b, klasseVan(b.wagenpark)); });
    var nr = 0;
    MARKT_KLASSEN.forEach(function (kl, k) {
      var groot = k < 3 ? 0 : k < 5 ? 1 : 2;
      var branches = BRANCHES.map(function (x) { return [x, x.park[groot]]; });
      while (perKlasse[k] < kl[2]) {
        var br, naam, p, sleutel, poging = 0;
        do {
          br = gewogen(branches); naam = bedrijfsnaam(br);
          p = gewogen(PLAATSEN.map(function (x) { return [x, x[4]]; }));
          sleutel = slug(naam) + '|' + p[0];
        } while (bezet[sleutel] && poging++ < 40);
        bezet[sleutel] = true; nr++;
        voeg({
          kvk: '98' + String(100000 + nr * 7919 % 900000), naam: naam, straat: kies(STRATEN),
          huisnummer: String(getal(1, 140)) + (kans(0.1) ? kies(['a', 'b']) : ''),
          postcode: getal(p[2], p[3]) + ' ' + String.fromCharCode(65 + getal(0, 25), 65 + getal(0, 25)), plaats: p[0],
          telefoon: p[1] + (p[1].length === 3 ? ' 555 ' : ' 55 ') + pad2(getal(10, 99)) + ' ' + pad2(getal(10, 99)),
          branche: br.naam, accountmanager: gewogen(AM)
        }, k);
      }
    });
    marktKlaar = uit;
    return uit;
  }

  /* ---------- De hele set ---------- */
  function maak() {
    zaai(9731);
    NU = D.vandaag();
    var uit = { teller: {}, bedrijven: [], contacten: [], trajecten: [], activiteiten: [], herinneringen: [], doelen: {} };
    var her = [], acts = [], extra = new Map();
    maakBedrijven(uit);
    var bedrijf = {}, contactenVan = {}, contact = {};
    uit.bedrijven.forEach(function (b) { bedrijf[b.id] = b; contactenVan[b.id] = []; });
    bedrijfVan = bedrijf;
    uit.contacten.forEach(function (c) { contactenVan[c.bedrijfId].push(c); contact[c.id] = c; });
    var kansBedrijf = uit.bedrijven.map(function (b) { return [b, 1 + Math.sqrt(b.wagenpark)]; });

    function traject(b, k) {
      var t = leegTraject(b);
      details(t, b, contactenVan[b.id], k);
      return t;
    }

    /* 1. Historie: ongeveer 800 trajecten, start van 23 maanden voor de laatste 60 dagen tot twee weken terug.
       Hoe ver een traject komt, wordt gespreid over de tijd getrokken (gulden snede), zodat elke maand
       ongeveer evenveel orders heeft. Een traject moet af zijn voor de grens: afgeleverd voor de laatste
       60 dagen, verloren of geparkeerd voor vandaag. Past het niet, dan een nieuwe startdatum ergens in de
       historie: zo ontstaat geen stapel vlak voor de grens. */
    var startOp = startVerdeling(plus(NU, -760), plus(NU, -14), GROEI);
    for (var i = 0; i < 800; i++) {
      var b = gewogen(kansBedrijf), u = (i * 0.6180339887 + rnd() * 0.04) % 1;
      var k = u < 0.15 ? 5 : u < 0.30 ? 3 : u < 0.42 ? 2 : u < 0.70 ? 1 : 0;
      var t = traject(b, k), x, grens = k === 5 ? plus(NU, -61) : plus(NU, -1), poging = 0, u0 = (i + rnd()) / 800;
      do {
        x = { d: vooruitKeten(startOp(poging ? rnd() : u0), k), eind: null };
        x.afspraak = afspraakDatum(x.d);
        if (k < 5) x.eind = vooruit(plus(hoogste(x.d[k], x.afspraak || x.d[k]), k === 0 ? getal(3, 25) : k === 3 ? getal(5, 45) : getal(2, 30)));
      } while ((x.eind || x.d[5]) > grens && poging++ < 60);
      zetKeten(t, x.d);
      if (k < 5) {
        t.status = kans(PARKEER[k]) ? 'geparkeerd' : 'verloren';
        t.geslotenOp = x.eind;
        if (t.status === 'verloren') t.verliesreden = gewogen(REDENEN[k]);
        else t.opnieuwOp = vooruit(kans(0.12) ? plus(NU, getal(0, 12)) : plus(NU, getal(14, 330)));
      }
      t.temperatuur = gewogen(TEMP[t.status === 'open' ? t.fase : t.status]);
      extra.set(t, x); uit.trajecten.push(t);
    }

    /* 2. Negen afleveringen in de laatste 60 dagen */
    for (var r = 0; r < 9; r++) {
      var b2 = gewogen(kansBedrijf), t2 = traject(b2, 5), x2 = { d: terugKeten(terug(plus(NU, -getal(1, 59))), 5) };
      x2.afspraak = afspraakDatum(x2.d);
      zetKeten(t2, x2.d); t2.temperatuur = 'Hot';
      extra.set(t2, x2); uit.trajecten.push(t2);
    }

    /* 3. Lopend op het bord: lead 14, contact 11, afspraak 8, offerte 9, order 6. Eén lopend traject per bedrijf. */
    var bezet = {}, lopend = [], wie = schud([].concat.apply([], Object.keys(AM).map(function (id) { return Array(Math.round(AM[id] * 0.48)).fill(id); })));
    [[0, 14], [1, 11], [2, 8], [3, 9], [4, 6]].forEach(function (p) {
      for (var n = 0; n < p[1]; n++) {
        var am = wie[lopend.length % wie.length], b3;
        do { b3 = gewogen(kansBedrijf); } while (bezet[b3.id] || b3.accountmanager !== am);
        bezet[b3.id] = true;
        var k3 = p[0], t3 = traject(b3, k3), d3, afspr = null, poging = 0;
        do {
          if (k3 === 0) d3 = [terug(plus(NU, -getal(2, 40)))];
          else if (k3 === 2) {
            d3 = terugKeten(terug(plus(NU, -getal(0, 7))), 2);
            afspr = vooruit(plus(NU, getal(0, Math.max(0, 10 - D.verschil(NU, d3[2])))));
          } else d3 = terugKeten(terug(plus(NU, -getal(0, k3 === 4 ? 60 : 12))), k3);
        } while (poging++ < 40 && (D.verschil(NU, d3[0]) > 90 || D.verschil(NU, d3[0]) < 2));
        var x3 = { d: d3, lopend: true, eind: null };
        x3.afspraak = k3 === 2 ? afspr : afspraakDatum(d3);
        zetKeten(t3, d3);
        t3.temperatuur = gewogen(TEMP[t3.fase]);
        if (t3.bron === 'MKB-belsessie' && k3 === 0) t3.temperatuur = 'Koud';
        if (k3 === 4) {
          var va = vooruit(plus(d3[4], getal(20, 120)));
          t3.verwachteAflevering = va > NU ? va : vooruit(plus(NU, getal(7, 60)));
        }
        extra.set(t3, x3); uit.trajecten.push(t3); lopend.push(t3);
      }
    });

    /* Id's in volgorde van aanmaken; bron 'Bestaande klant' alleen als er al eerder is afgeleverd */
    uit.trajecten.sort(function (a, b) { return a.aangemaakt < b.aangemaakt ? -1 : a.aangemaakt > b.aangemaakt ? 1 : 0; });
    var geleverd = {};
    uit.trajecten.forEach(function (t, i) {
      t.id = 't' + (i + 1);
      var eerder = geleverd[t.bedrijfId] && geleverd[t.bedrijfId] < t.aangemaakt;
      if (eerder && kans(0.5)) { t.bron = 'Bestaande klant'; t.campagne = ''; }
      else if (!eerder && t.bron === 'Bestaande klant') t.bron = 'Eigen netwerk';
      if (t.afleverdatum && (!geleverd[t.bedrijfId] || t.afleverdatum < geleverd[t.bedrijfId])) geleverd[t.bedrijfId] = t.afleverdatum;
    });

    bijstellen(uit);

    /* Activiteiten en herinneringen per traject */
    function herinnering(t, velden) {
      her.push(Object.assign({ soort: 'Opvolgen', datum: NU, tekst: '', voor: t.behandelaar, trajectId: t.id, bedrijfId: t.bedrijfId,
        contactId: t.contactId, mail: 'geen', jaarlijks: false, klaar: false, klaarOp: null, aangemaakt: NU }, velden));
    }
    var naAflevering = [];
    uit.trajecten.forEach(function (t) {
      var x = extra.get(t), c = contact[t.contactId];
      if (x.afspraak) x.soort = gewogen({ 'Bezoek bij klant': 40, 'Afspraak in showroom': 25, 'Proefrit': 25, 'Online': 10 });
      maakActiviteiten(t, x, c).forEach(function (a) {
        acts.push({ datum: a.datum, soort: a.soort, tekst: a.tekst, door: t.behandelaar, trajectId: t.id, bedrijfId: t.bedrijfId, contactId: t.contactId, aangemaakt: a.datum });
      });
      if (x.afspraak) {
        var voorbij = x.afspraak < NU;
        herinnering(t, { soort: 'Afspraak', datum: x.afspraak, tekst: x.soort, klaar: voorbij, klaarOp: voorbij ? x.afspraak : null, aangemaakt: x.d[2] });
      }
      if (t.status === 'geparkeerd') herinnering(t, { datum: t.opnieuwOp, tekst: kies(['Opnieuw contact opnemen', 'Bellen: loopt het contract al bijna af?', 'Opnieuw bellen over vervanging']), aangemaakt: t.geslotenOp });
      if (t.afleverdatum) {
        var na = D.plusMaanden(t.afleverdatum, 3);
        naAflevering.push(her.length);
        herinnering(t, { soort: 'Na aflevering', datum: na, tekst: 'Bellen: hoe bevalt de auto?', aangemaakt: t.afleverdatum,
          klaar: na < NU, klaarOp: na < NU ? laagste(NU, plus(na, getal(0, 4))) : null });
      }
    });
    /* Een paar 'Na aflevering' die al voorbij zijn blijven open: te laat */
    naAflevering.map(function (i) { return her[i]; }).filter(function (h) { return h.klaar; })
      .sort(function (a, b) { return a.datum < b.datum ? 1 : -1; }).slice(0, 8).filter(function (h, i) { return i % 2 === 0; })
      .forEach(function (h) { h.klaar = false; h.klaarOp = null; });

    /* Vervanging: bij de laatste aflevering van een bedrijf met lease, zes maanden voor het einde van de looptijd */
    var laatsteLevering = {};
    uit.trajecten.forEach(function (t) {
      if (t.afleverdatum && t.looptijd >= 36 && (!laatsteLevering[t.bedrijfId] || laatsteLevering[t.bedrijfId].afleverdatum < t.afleverdatum)) laatsteLevering[t.bedrijfId] = t;
    });
    Object.keys(laatsteLevering).forEach(function (id) {
      var t = laatsteLevering[id], einde = D.plusMaanden(t.afleverdatum, t.looptijd);
      herinnering(t, { soort: 'Vervanging', datum: D.plusMaanden(einde, -6), tekst: 'Vervanging bespreken, contract loopt af op ' + D.lang(einde), aangemaakt: t.afleverdatum });
    });

    /* Volgende actie bij lopende trajecten: 80% heeft er een. Afspraak-fase heeft de afspraak al. */
    var zonder = schud(lopend.filter(function (t) { return t.fase !== 'afspraak'; }));
    var nodig = Math.round(lopend.length * 0.8) - (lopend.length - zonder.length);
    zonder.slice(0, nodig).forEach(function (t, i) {
      var datum = i < 5 ? hoogste(t.aangemaakt, terug(plus(NU, -getal(1, 6)))) : i < 9 ? NU : vooruit(plus(NU, getal(1, 21)));
      var tekst = { lead: ['Nog een keer bellen', 'Bellen over het wagenpark'], contact: ['Afspraak inplannen', 'Terugbellen na overleg met de directie'],
        offerte: ['Offerte nabellen', 'Bellen of de offerte duidelijk is'], order: ['Afleverdatum doorgeven', 'Kenteken en papieren rondmaken'] }[t.fase];
      var acts1 = acts.filter(function (a) { return a.trajectId === t.id; }).map(function (a) { return a.datum; }).sort();
      herinnering(t, { datum: datum, tekst: kies(tekst), aangemaakt: laagste(datum, acts1[acts1.length - 1] || t.aangemaakt) });
    });

    /* Verjaardagen en persoonlijke herinneringen */
    maakPersoonlijk(uit, her, bedrijf);

    /* Aangemaakt: bedrijf vlak voor het eerste traject, contacten tegelijk met het bedrijf */
    var eerste = {};
    uit.trajecten.forEach(function (t) { if (!eerste[t.bedrijfId] || t.aangemaakt < eerste[t.bedrijfId]) eerste[t.bedrijfId] = t.aangemaakt; });
    uit.bedrijven.forEach(function (b) { b.aangemaakt = terug(plus(eerste[b.id] || plus(NU, -getal(30, 400)), -getal(0, 45))); });
    uit.contacten.forEach(function (c) { c.aangemaakt = bedrijf[c.bedrijfId].aangemaakt; delete c._man; });
    her.forEach(function (h) {
      if (!h.aangemaakt) h.aangemaakt = bedrijf[h.bedrijfId].aangemaakt;
      if (h.aangemaakt > NU) h.aangemaakt = NU;
    });

    /* Id's in volgorde van datum */
    acts.sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
    acts.forEach(function (a, i) { uit.activiteiten.push(Object.assign({ id: 'a' + (i + 1) }, a)); });
    her.sort(function (a, b) { return a.aangemaakt < b.aangemaakt ? -1 : a.aangemaakt > b.aangemaakt ? 1 : 0; });
    her.forEach(function (h, i) { uit.herinneringen.push(Object.assign({ id: 'h' + (i + 1) }, h)); });

    /* Een deel van de lopende trajecten doen twee accountmanagers samen */
    uit.trajecten.forEach(function (t, i) {
      if (t.status !== 'open' || i % 6 !== 2) return;
      var rest = CRM.BEHANDELAARS.filter(function (b) { return b.id !== t.behandelaar; });
      t.mede = [rest[i % rest.length].id];
    });

    /* Medewerkers en rechtsvorm zoals het marktbestand ze kent; wie er niet in staat, houdt ze leeg.
       Als laatste: markt() zet een eigen seed. */
    var inMarkt = {};
    markt().forEach(function (m) { inMarkt[m.kvk] = m; });
    uit.bedrijven.forEach(function (b) {
      var m = inMarkt[b.kvk];
      b.medewerkers = m ? m.medewerkers : ''; b.rechtsvorm = m ? m.rechtsvorm : '';
    });

    uit.teller = { bedrijven: uit.bedrijven.length, contacten: uit.contacten.length, trajecten: uit.trajecten.length,
      activiteiten: uit.activiteiten.length, herinneringen: uit.herinneringen.length };
    return uit;
  }

  CRM.demo = { maak: maak, markt: markt };
})();
