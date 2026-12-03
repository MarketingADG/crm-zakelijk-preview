/* CRM zakelijk, kern: vaste lijsten, datums, opslag, domeinregels, gedeelde UI en de router.
   Alles hangt aan window.CRM. De schermen (kanban.js, traject.js, relaties.js, opvolging.js,
   rapportage.js) melden zich aan met CRM.registreer(). Het contract staat in docs/bouwregels.md.

   Opslag is nu localStorage. Straks komt hier PostgREST achter: lezen blijft uit het geheugen,
   alleen bewaar() en verwijder() schrijven dan ook naar de server. */
(function () {
  'use strict';

  /* Een tabblad dat nog openstaat van vóór de overstap naar Tailwind laadt de oude stylesheets en
     tekent de nieuwe schermen dan maar half. Staat app.css er niet bij, dan zet de kern hem zelf neer. */
  if (!document.querySelector('link[href*="css/app.css"]')) {
    [].forEach.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) { l.remove(); });
    var css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'css/app.css?v=' + Date.now();
    document.head.appendChild(css);
  }

  var SLEUTEL = 'adg-crm-zakelijk';
  var DATAVERSIE = 9;
  var CRM = window.CRM = {};

  /* ---------- Vaste lijsten ---------- */
  CRM.FASEN = [
    { id: 'lead', naam: 'Lead' },
    { id: 'contact', naam: 'Contact' },
    { id: 'afspraak', naam: 'Afspraak' },
    { id: 'offerte', naam: 'Offerte' },
    { id: 'order', naam: 'Order' },
    { id: 'afgeleverd', naam: 'Afgeleverd' }
  ];
  CRM.TEMPERATUREN = ['Koud', 'Lauw', 'Warm', 'Hot'];
  CRM.LATER_GRENS = 14;   /* later opnieuw binnen zoveel dagen: het traject blijft op het bord */
  CRM.BEHANDELAARS = [
    { id: 'ruurt', naam: 'Ruurt Georg', kort: 'Ruurt', initialen: 'RG', foto: 'assets/team/ruurt.jpg' },
    { id: 'johan', naam: 'Johan van der Krieke', kort: 'Johan', initialen: 'JK', foto: 'assets/team/johan.jpg' },
    { id: 'robert', naam: 'Robert', kort: 'Robert', initialen: 'RO' },
    { id: 'rick', naam: 'Rick Veldpape', kort: 'Rick', initialen: 'RV', foto: 'assets/team/rick.jpg' }
  ];
  /* Merk en model zijn vrij in te vullen; deze lijsten zijn alleen de suggesties */
  CRM.MERKEN = ['Toyota', 'BYD', 'Lexus', 'Suzuki'];
  CRM.MERKGROEPEN = ['Toyota', 'BYD', 'Overig'];
  CRM.MODELLEN = {
    'Toyota': ['Aygo X', 'Yaris', 'Yaris Cross', 'Corolla Hatchback', 'Corolla Touring Sports', 'Corolla Cross', 'C-HR', 'RAV4', 'bZ4X', 'Proace City', 'Proace', 'Hilux'],
    'BYD': ['Dolphin Surf', 'Dolphin', 'Atto 2', 'Atto 3', 'Seal', 'Seal U', 'Sealion 7', 'Seal 6 DM-i Touring'],
    'Lexus': ['LBX', 'UX', 'NX', 'RX', 'ES'],
    'Suzuki': ['Swift', 'Vitara', 'S-Cross', 'Swace', 'Across', 'e VITARA']
  };
  CRM.FINANCIERING = ['Operational lease', 'Financial lease', 'Koop', 'Short lease', 'Nog onbekend'];
  CRM.LEASEMAATSCHAPPIJEN = ['ADG Lease', 'Toyota Financial Services', 'Louwman Financial Services', 'Ayvens', 'Athlon', 'Arval', 'Alphabet', 'Hiltermann Lease', 'Anders'];
  CRM.ROLLEN = ['Eigenaar / DGA', 'Wagenparkbeheerder', 'HR', 'Financieel', 'Inkoop', 'Berijder', 'Anders'];
  CRM.BRONNEN = ['Gripp', 'MKB-belsessie', 'Showroom', 'Aftersales', 'LinkedIn', 'Visitekaartje', 'Eigen netwerk', 'Bestaande klant'];
  CRM.VESTIGINGEN = ['ADG Assen', 'ADG Hoogeveen', 'ADG Emmen', 'ADG Groningen Toyota & Lexus', 'ADG Veendam', 'ADG Groningen BYD', 'BYD Meppel-Zwolle'];
  CRM.VERLIESREDENEN = ['Nog niet toe aan nieuwe auto', 'Leasecontract loopt nog niet af', 'Koos een andere partij', 'Prijs', 'Geen gehoor', 'Wenst geen contact', 'Anders'];
  /* 'echt' = telt als contact in de funnel. Een poging of een notitie telt niet. */
  CRM.ACTIVITEITEN = [
    { soort: 'Gebeld', icoon: 'telefoon', echt: true },
    { soort: 'Gemaild', icoon: 'mail', echt: true },
    { soort: 'Geappt', icoon: 'chat', echt: true },
    { soort: 'Bezoek', icoon: 'pin', echt: true },
    { soort: 'Proefrit', icoon: 'auto', echt: true },
    { soort: 'Geen gehoor', icoon: 'telefoon', echt: false },
    { soort: 'Notitie', icoon: 'notitie', echt: false }
  ];
  CRM.AFSPRAAKSOORTEN = ['Bezoek bij klant', 'Afspraak in showroom', 'Proefrit', 'Online'];
  CRM.HERINNERINGEN = [
    { soort: 'Opvolgen', icoon: 'telefoon' },
    { soort: 'Afspraak', icoon: 'kalender' },
    { soort: 'Verjaardag', icoon: 'taart' },
    { soort: 'Na aflevering', icoon: 'auto' },
    { soort: 'Vervanging', icoon: 'herhaal' },
    { soort: 'Persoonlijk', icoon: 'persoon' }
  ];
  CRM.MAIL = [
    { id: 'geen', naam: 'Geen mail' },
    { id: 'dagvooraf', naam: 'Mail een dag vooraf' },
    { id: 'ochtend', naam: 'Mail op de ochtend zelf' }
  ];

  CRM.fase = function (id) { return CRM.FASEN.find(function (f) { return f.id === id; }) || null; };
  CRM.faseIndex = function (id) { return CRM.FASEN.findIndex(function (f) { return f.id === id; }); };
  CRM.behandelaar = function (id) { return CRM.BEHANDELAARS.find(function (b) { return b.id === id; }) || null; };
  /* Wat er in het rondje staat: de foto als die er is, anders de initialen (DS: .adg-avatar > img) */
  CRM.gezicht = function (b) {
    return b.foto ? '<img src="' + CRM.ui.esc(b.foto) + '" alt="">' : CRM.ui.esc(b.initialen);
  };
  /* Een traject heeft één behandelaar en eventueel collega's die meedoen (t.mede) */
  CRM.behandelaarsVan = function (t) {
    var uit = [];
    [t && t.behandelaar].concat((t && t.mede) || []).forEach(function (id) { if (id && uit.indexOf(id) < 0 && CRM.behandelaar(id)) uit.push(id); });
    return uit;
  };
  CRM.merkgroep = function (merk) { return merk === 'Toyota' || merk === 'BYD' ? merk : 'Overig'; };

  /* ---------- Datums: altijd een tekst 'JJJJ-MM-DD' in lokale tijd ---------- */
  var MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  var MAANDEN_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  var DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function naarDatum(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  var D = CRM.datum = {
    MAANDEN: MAANDEN, MAANDEN_KORT: MAANDEN_KORT, DAGEN: DAGEN,
    iso: iso, naarDatum: naarDatum,
    vandaag: function () { return iso(new Date()); },
    plus: function (s, dagen) { var d = naarDatum(s); d.setDate(d.getDate() + dagen); return iso(d); },
    plusMaanden: function (s, n) {
      var d = naarDatum(s), dag = d.getDate();
      d.setDate(1); d.setMonth(d.getMonth() + n);
      d.setDate(Math.min(dag, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      return iso(d);
    },
    /* a min b, in hele dagen */
    verschil: function (a, b) { return Math.round((naarDatum(a) - naarDatum(b)) / 864e5); },
    jaar: function (s) { return Number(s.slice(0, 4)); },
    maand: function (s) { return Number(s.slice(5, 7)) - 1; },
    kort: function (s) {
      if (!s) return '';
      var d = naarDatum(s), t = d.getDate() + ' ' + MAANDEN_KORT[d.getMonth()];
      return d.getFullYear() === new Date().getFullYear() ? t : t + ' ' + d.getFullYear();
    },
    lang: function (s) { if (!s) return ''; var d = naarDatum(s); return d.getDate() + ' ' + MAANDEN[d.getMonth()] + ' ' + d.getFullYear(); },
    dag: function (s) { return DAGEN[naarDatum(s).getDay()]; },
    relatief: function (s) {
      if (!s) return '';
      var n = D.verschil(s, D.vandaag());
      if (n === 0) return 'vandaag';
      if (n === 1) return 'morgen';
      if (n === -1) return 'gisteren';
      if (n > 1 && n <= 14) return 'over ' + n + ' dagen';
      if (n < -1 && n >= -14) return (-n) + ' dagen geleden';
      return D.kort(s);
    },
    maandag: function (s) { var d = naarDatum(s), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); },
    /* ISO-weeknummer en het jaar waar die week bij hoort */
    week: function (s) {
      var d = naarDatum(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
      var eerste = new Date(d.getFullYear(), 0, 4);
      return 1 + Math.round(((d - eerste) / 864e5 - 3 + (eerste.getDay() + 6) % 7) / 7);
    },
    weekjaar: function (s) { var d = naarDatum(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); return d.getFullYear(); },
    /* Eerstvolgende keer dat 'MM-DD' valt, vandaag telt mee */
    volgendeVerjaardag: function (mmdd) {
      if (!mmdd) return null;
      var nu = D.vandaag(), j = D.jaar(nu), kandidaat = j + '-' + mmdd;
      return kandidaat >= nu ? kandidaat : (j + 1) + '-' + mmdd;
    }
  };

  /* ---------- Gebeurtenissen ---------- */
  var luisteraars = {};
  CRM.bij = function (naam, fn) { (luisteraars[naam] = luisteraars[naam] || []).push(fn); };
  CRM.meld = function (naam, detail) { (luisteraars[naam] || []).forEach(function (fn) { fn(detail); }); };
  /* Meerdere bewaar()-aanroepen in één handeling geven samen één 'wijziging'. */
  var wijzigingGepland = false;
  function meldWijziging() {
    if (wijzigingGepland) return;
    wijzigingGepland = true;
    Promise.resolve().then(function () { wijzigingGepland = false; CRM.meld('wijziging'); });
  }

  /* ---------- Opslag ---------- */
  var SOORTEN = { bedrijven: 'b', contacten: 'c', trajecten: 't', activiteiten: 'a', herinneringen: 'h' };
  var data = null;
  function lees() {
    try {
      var r = JSON.parse(localStorage.getItem(SLEUTEL));
      if (r && r.versie === DATAVERSIE) return r;
    } catch (e) { /* kapotte opslag: opnieuw vullen */ }
    return null;
  }
  /* Verse voorbeelddata, met het versienummer van deze opslag erop */
  function vers() {
    var d = CRM.demo.maak();
    d.versie = DATAVERSIE;
    d.teller = d.teller || {};
    Object.keys(SOORTEN).forEach(function (s) { d[s] = d[s] || []; if (d.teller[s] == null) d.teller[s] = d[s].length; });
    d.doelen = d.doelen || {};
    return d;
  }
  function schrijf() {
    try { localStorage.setItem(SLEUTEL, JSON.stringify(data)); }
    catch (e) { CRM.ui.toast('Opslaan in de browser lukt niet, wijzigingen blijven tot je de pagina sluit'); }
  }
  CRM.store = {
    alle: function (soort) { return data[soort]; },
    vind: function (soort, id) { return data[soort].find(function (x) { return x.id === id; }) || null; },
    waar: function (soort, fn) { return data[soort].filter(fn); },
    bewaar: function (soort, obj) {
      if (!obj.id) {
        data.teller[soort] = (data.teller[soort] || 0) + 1;
        obj.id = SOORTEN[soort] + data.teller[soort];
        obj.aangemaakt = obj.aangemaakt || D.vandaag();
        data[soort].push(obj);
      } else if (!CRM.store.vind(soort, obj.id)) {
        data[soort].push(obj);
      }
      obj.gewijzigd = D.vandaag();
      schrijf(); meldWijziging();
      return obj;
    },
    verwijder: function (soort, id) {
      data[soort] = data[soort].filter(function (x) { return x.id !== id; });
      schrijf(); meldWijziging();
    },
    /* Jaardoelen in auto's: { 2026: { Toyota: 120, BYD: 60, Overig: 20 } } */
    doelen: function () { return data.doelen; },
    zetDoel: function (jaar, groep, aantal) {
      data.doelen[jaar] = data.doelen[jaar] || {};
      data.doelen[jaar][groep] = aantal;
      schrijf(); meldWijziging();
    },
    reset: function () { data = vers(); schrijf(); meldWijziging(); },
    /* Voor ongedaan maken: de hele stand vastleggen en later terugzetten */
    momentopname: function () { return JSON.stringify(data); },
    herstel: function (stand) { data = JSON.parse(stand); schrijf(); meldWijziging(); }
  };

  /* Voert doe() uit en biedt in de toast "Ongedaan maken" aan. Ongedaan maken zet alles terug
     zoals het was vóór doe(), ook wat er daarna nog bij kwam (een notitie, een vervolgactie).
     tekst mag een functie zijn die de uitkomst van doe() krijgt. */
  CRM.metOngedaan = function (tekst, doe) {
    var voor = CRM.store.momentopname();
    var uit = doe();
    CRM.ui.toast(typeof tekst === 'function' ? tekst(uit) : tekst, {
      tekst: 'Ongedaan maken',
      doe: function () { CRM.ui.sluitDialogen(); CRM.store.herstel(voor); }
    });
    return uit;
  };

  var GEBRUIKER = SLEUTEL + '-gebruiker';
  CRM.gebruiker = function () { var id = localStorage.getItem(GEBRUIKER); return CRM.behandelaar(id) ? id : 'ruurt'; };
  CRM.zetGebruiker = function (id) { localStorage.setItem(GEBRUIKER, id); meldWijziging(); };

  /* ---------- Domein ---------- */
  CRM.naam = function (c) { return c ? [c.voornaam, c.tussenvoegsel, c.achternaam].filter(Boolean).join(' ') : ''; };
  CRM.bedrijfVan = function (x) { return x && x.bedrijfId ? CRM.store.vind('bedrijven', x.bedrijfId) : null; };
  CRM.contactVan = function (x) { return x && x.contactId ? CRM.store.vind('contacten', x.contactId) : null; };
  CRM.contactenVan = function (bedrijfId) { return CRM.store.waar('contacten', function (c) { return c.bedrijfId === bedrijfId; }); };
  CRM.trajectenVan = function (bedrijfId) { return CRM.store.waar('trajecten', function (t) { return t.bedrijfId === bedrijfId; }); };
  /* Een traject kan meerdere modellen hebben: t.regels = [{ merk, model, aantal }].
     t.merk, t.model en t.aantal blijven bestaan als samenvatting (eerste merk, eerste model, totaal). */
  CRM.regels = function (t) {
    if (t.regels && t.regels.length) return t.regels;
    return [{ merk: t.merk || '', model: t.model || '', aantal: Number(t.aantal) || 1 }];
  };
  CRM.zetRegels = function (t, regels) {
    regels = (regels || []).map(function (x) {
      return { merk: String(x.merk || '').trim(), model: String(x.model || '').trim(), aantal: Math.max(1, Math.round(Number(x.aantal) || 1)) };
    }).filter(function (x) { return x.merk || x.model; });
    if (!regels.length) regels = [{ merk: '', model: '', aantal: Math.max(1, Number(t.aantal) || 1) }];
    t.regels = regels;
    t.merk = regels[0].merk; t.model = regels[0].model;
    t.aantal = regels.reduce(function (n, x) { return n + x.aantal; }, 0);
    return t;
  };
  /* "BYD Seal U", bij meer modellen "BYD Atto 2, Seal U, Dolphin Surf" */
  CRM.auto = function (t) {
    var r = CRM.regels(t).filter(function (x) { return x.merk || x.model; });
    if (!r.length) return 'Nog geen model';
    var vorig = null;
    return r.map(function (x) {
      var tekst = x.merk && x.merk !== vorig ? [x.merk, x.model].filter(Boolean).join(' ') : x.model || x.merk;
      vorig = x.merk;
      return tekst;
    }).join(', ');
  };
  /* Met aantallen: "3× BYD Seal U", bij meer modellen "1× Atto 2, 1× Seal U, 3× Dolphin Surf" */
  /* Notatie van het design system: "Toyota Proace Long Worker ×3, Hilux ×1". Het merk staat er alleen
     bij als het anders is dan bij de regel ervoor. */
  CRM.autoMetAantal = function (t) {
    var r = CRM.regels(t).filter(function (x) { return x.merk || x.model; });
    if (r.length < 2) return CRM.auto(t) + ' ×' + (Number(t.aantal) || 1);
    var vorig = null;
    return r.map(function (x) {
      var merk = (x.merk || '').toLowerCase(), naam = merk && merk === vorig && x.model ? x.model : [x.merk, x.model].filter(Boolean).join(' ');
      vorig = merk;
      return naam + ' ×' + (Number(x.aantal) || 1);
    }).join(', ');
  };
  CRM.autos = function (n) { return n === 1 ? '1 auto' : (n || 0) + " auto's"; };

  /* Wagenpark is een richtlijn: een klasse, geen exact getal. Oude data met een getal valt vanzelf in de goede klasse. */
  CRM.WAGENPARK = [
    { id: '1-5', naam: '1-5', tot: 5 }, { id: '6-10', naam: '6-10', tot: 10 }, { id: '11-25', naam: '11-25', tot: 25 },
    { id: '26-50', naam: '26-50', tot: 50 }, { id: '51-100', naam: '51-100', tot: 100 }, { id: '100+', naam: 'Meer dan 100', tot: Infinity }
  ];
  CRM.wagenpark = function (waarde) {
    if (waarde == null || waarde === '') return null;
    var k = CRM.WAGENPARK.find(function (x) { return x.id === waarde; });
    if (k) return k;
    var n = Number(waarde);
    return n > 0 ? CRM.WAGENPARK.find(function (x) { return n <= x.tot; }) : null;
  };
  CRM.wagenparkId = function (waarde) { var k = CRM.wagenpark(waarde); return k ? k.id : ''; };
  CRM.wagenparkNaam = function (waarde) { var k = CRM.wagenpark(waarde); return k ? k.naam + " auto's" : ''; };
  CRM.wagenparkRang = function (waarde) { var k = CRM.wagenpark(waarde); return k ? CRM.WAGENPARK.indexOf(k) : -1; };
  CRM.MEDEWERKERS = ['1-4', '5-9', '10-49', '50-249', '250 of meer'];

  /* ---------- KvK en marktbestand ----------
     Het KvK-nummer is de sleutel tussen het CRM, Gripp en het marktbestand: acht cijfers, verplicht, één bedrijf per nummer.
     Het marktbestand (Marktview) bevat de MKB-hoofdkantoren in ons rayon. Het CRM leest erin en schrijft er nooit in.
     In het prototype is het verzonnen (CRM.demo.markt); later komt het van de eigen server. */
  CRM.kvk = function (s) { return String(s == null ? '' : s).replace(/\D/g, ''); };
  CRM.kvkGeldig = function (s) { return /^\d{8}$/.test(CRM.kvk(s)); };
  /* Het bedrijf in het CRM met dit KvK-nummer; behalveId slaat het bedrijf over dat je aan het bewerken bent */
  CRM.bedrijfMetKvk = function (kvk, behalveId) {
    var k = CRM.kvk(kvk);
    if (!k) return null;
    return CRM.store.alle('bedrijven').find(function (b) { return b.id !== behalveId && CRM.kvk(b.kvk) === k; }) || null;
  };
  /* Wagenparkklassen zoals het marktbestand ze geeft, met de klasse in het CRM die er het dichtst bij ligt */
  CRM.MARKT_WAGENPARK = [
    { id: '1-4', crm: '1-5' }, { id: '5-9', crm: '6-10' }, { id: '10-14', crm: '11-25' },
    { id: '15-24', crm: '11-25' }, { id: '25-49', crm: '26-50' }, { id: '50-99', crm: '51-100' }
  ];

  function plat(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  /* Vanaf vier cijfers zoek je op het begin van het KvK-nummer, anders moet elk woord in de naam of plaats staan */
  function zoekTest(q) {
    var t = plat(q).trim();
    if (!t) return null;
    if (/^[\d\s.]+$/.test(t)) {
      var c = CRM.kvk(t);
      return c.length < 4 ? null : function (x) { return CRM.kvk(x.kvk).indexOf(c) === 0; };
    }
    var woorden = t.split(/\s+/);
    return function (x) { var h = plat(x.naam) + ' ' + plat(x.plaats); return woorden.every(function (w) { return h.indexOf(w) >= 0; }); };
  }
  function zoekIn(lijst, q, max) {
    var test = zoekTest(q), t = plat(q).trim();
    if (!test) return [];
    return lijst.filter(test).sort(function (a, b) {
      var sa = plat(a.naam).indexOf(t) === 0 ? 0 : 1, sb = plat(b.naam).indexOf(t) === 0 ? 0 : 1;
      return sa - sb || a.naam.localeCompare(b.naam, 'nl') || String(a.plaats || '').localeCompare(String(b.plaats || ''), 'nl');
    }).slice(0, max || 8);
  }
  CRM.zoekBedrijven = function (q, max) { return zoekIn(CRM.store.alle('bedrijven'), q, max); };

  var markt = null, marktOpKvk = null;
  function laadMarkt() {
    if (markt) return;
    markt = CRM.demo && CRM.demo.markt ? CRM.demo.markt() : [];
    marktOpKvk = new Map(markt.map(function (m) { return [m.kvk, m]; }));
  }
  CRM.markt = {
    alle: function () { laadMarkt(); return markt; },
    vind: function (kvk) { laadMarkt(); return marktOpKvk.get(CRM.kvk(kvk)) || null; },
    zoek: function (q, max) { laadMarkt(); return plat(q).trim().length < 2 ? [] : zoekIn(markt, q, max); },
    /* De velden die een nieuw bedrijf in het CRM uit het marktbestand overneemt */
    naarBedrijf: function (m) {
      var k = CRM.MARKT_WAGENPARK.find(function (x) { return x.id === m.wagenpark; });
      return {
        naam: m.naam, straat: m.straat, huisnummer: m.huisnummer, postcode: m.postcode, plaats: m.plaats, telefoon: m.telefoon,
        kvk: m.kvk, branche: m.branche, wagenpark: k ? k.crm : '', medewerkers: m.medewerkers, rechtsvorm: m.rechtsvorm,
        accountmanager: m.accountmanager
      };
    }
  };

  /* ---------- Opzoeken in open data ----------
     Adres uit het adressenregister (PDOK, BAG) en voertuig uit het kentekenregister (RDW). Beide zonder sleutel en
     rechtstreeks uit de browser. Elke functie geeft een Promise met een object, of null als er niets gevonden is. */
  var SIDECODES = [/^([A-Z]{2})(\d{2})(\d{2})$/, /^(\d{2})(\d{2})([A-Z]{2})$/, /^(\d{2})([A-Z]{2})(\d{2})$/, /^([A-Z]{2})(\d{2})([A-Z]{2})$/,
    /^([A-Z]{2})([A-Z]{2})(\d{2})$/, /^(\d{2})([A-Z]{2})([A-Z]{2})$/, /^(\d{2})([A-Z]{3})(\d)$/, /^(\d)([A-Z]{3})(\d{2})$/,
    /^([A-Z]{2})(\d{3})([A-Z])$/, /^([A-Z])(\d{3})([A-Z]{2})$/, /^([A-Z]{3})(\d{2})([A-Z])$/, /^([A-Z])(\d{2})([A-Z]{3})$/,
    /^(\d)([A-Z]{2})(\d{3})$/, /^(\d{3})([A-Z]{2})(\d)$/];
  var MERK_HOOFD = /^(BYD|BMW|MG|DS|KGM|GWM|MAN|DAF|SEAT|MINI|NIO|JAC|BAIC|DFSK|XPENG)$/;
  function netWoord(w) { return /^[A-Z]{4,}$/.test(w) ? w.charAt(0) + w.slice(1).toLowerCase() : w; }
  function netNaam(s) { return String(s || '').trim().split(/\s+/).map(function (w) { return w.split('-').map(netWoord).join('-'); }).join(' '); }
  function haal(url) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  CRM.opzoek = {
    postcode: function (s) {
      var pc = String(s || '').replace(/\s/g, '').toUpperCase();
      return /^\d{4}[A-Z]{2}$/.test(pc) ? pc.slice(0, 4) + ' ' + pc.slice(4) : '';
    },
    /* '7904 BP', '100' of '12a' → { straat, plaats, postcode } */
    adres: function (postcode, huisnummer) {
      var pc = CRM.opzoek.postcode(postcode).replace(' ', ''), m = String(huisnummer || '').trim().match(/^(\d+)/);
      if (!pc || !m) return Promise.resolve(null);
      return haal('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?fq=type:adres&fq=postcode:' + pc + '&fq=huisnummer:' + m[1] +
        '&rows=1&fl=straatnaam,woonplaatsnaam').then(function (d) {
        var doc = d && d.response && d.response.docs && d.response.docs[0];
        return doc && doc.straatnaam ? { straat: doc.straatnaam, plaats: doc.woonplaatsnaam || '', postcode: CRM.opzoek.postcode(pc) } : null;
      });
    },
    /* 'ab123c' → 'AB-123-C'. Onbekende vorm komt in hoofdletters zonder streepjes terug. */
    kentekenNet: function (s) {
      var k = String(s || '').replace(/[^a-z0-9]/gi, '').toUpperCase(), i, m;
      for (i = 0; i < SIDECODES.length; i++) { m = k.match(SIDECODES[i]); if (m) return m.slice(1).join('-'); }
      return k;
    },
    /* 'AB-123-C' → { kenteken, merk, model, auto, eersteToelating, bouwjaar, soort } */
    kenteken: function (s) {
      var k = String(s || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
      if (k.length !== 6) return Promise.resolve(null);
      return haal('https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=' + k).then(function (d) {
        var v = d && d[0];
        if (!v || !v.merk) return null;
        var merkRuw = String(v.merk).trim().toUpperCase(), modelRuw = String(v.handelsbenaming || '').trim().toUpperCase();
        /* Het merk zit soms al in de handelsbenaming ("TOYOTA" + "TOYOTA AYGO") */
        if (modelRuw.indexOf(merkRuw + ' ') === 0) modelRuw = modelRuw.slice(merkRuw.length + 1);
        var merk = MERK_HOOFD.test(merkRuw) ? merkRuw : netNaam(merkRuw), model = netNaam(modelRuw);
        var dt = String(v.datum_eerste_toelating || ''), datum = /^\d{8}$/.test(dt) ? dt.slice(0, 4) + '-' + dt.slice(4, 6) + '-' + dt.slice(6) : '';
        return { kenteken: CRM.opzoek.kentekenNet(k), merk: merk, model: model, auto: [merk, model].filter(Boolean).join(' '),
          eersteToelating: datum, bouwjaar: datum ? Number(datum.slice(0, 4)) : null, soort: v.voertuigsoort || '' };
      });
    }
  };

  CRM.traject = {
    /* Lopend = staat op het bord in de fasen lead t/m order */
    isLopend: function (t) { return t.status === 'open' && t.fase !== 'afgeleverd'; },
    nieuw: function (velden) {
      var nu = D.vandaag();
      var t = Object.assign({
        bedrijfId: null, contactId: null, behandelaar: CRM.gebruiker(), status: 'open', fase: 'lead',
        temperatuur: 'Koud', merk: '', model: '', aantal: 1, financiering: 'Nog onbekend',
        leasemaatschappij: '', looptijd: null, kilometrage: null, bron: 'Eigen netwerk', campagne: '',
        vestiging: '', offerteGemaakt: false, verwachteAflevering: null, afleverdatum: null, notitie: ''
      }, velden || {});
      t.historie = t.historie || [{ fase: t.fase, datum: nu, door: CRM.gebruiker() }];
      return CRM.store.bewaar('trajecten', t);
    },
    /* extra: velden die bij de overgang horen, bijvoorbeeld { aantal, verwachteAflevering, afleverdatum } */
    zetFase: function (t, fase, extra) {
      Object.assign(t, extra || {});
      if (t.fase !== fase) {
        t.fase = fase;
        t.historie.push({ fase: fase, datum: D.vandaag(), door: CRM.gebruiker() });
        if (CRM.faseIndex(fase) >= CRM.faseIndex('offerte')) t.offerteGemaakt = true;
      }
      return CRM.store.bewaar('trajecten', t);
    },
    verlies: function (t, reden, toelichting) {
      t.status = 'verloren'; t.verliesreden = reden; t.geslotenOp = D.vandaag();
      if (toelichting) CRM.activiteit.log({ trajectId: t.id, soort: 'Notitie', tekst: 'Verloren: ' + reden + '. ' + toelichting });
      return CRM.store.bewaar('trajecten', t);
    },
    /* Later opnieuw: een herinnering op de gekozen datum. Ligt die datum binnen twee weken,
       dan blijft het traject op het bord staan met die herinnering als volgende actie. */
    parkeer: function (t, datum, tekst) {
      CRM.herinnering.nieuw({ soort: 'Opvolgen', datum: datum, tekst: tekst || 'Opnieuw contact opnemen', trajectId: t.id, voor: t.behandelaar });
      if (D.verschil(datum, D.vandaag()) > CRM.LATER_GRENS) { t.status = 'geparkeerd'; t.opnieuwOp = datum; t.geslotenOp = D.vandaag(); }
      return CRM.store.bewaar('trajecten', t);
    },
    heropen: function (t) {
      t.status = 'open'; t.verliesreden = null; t.opnieuwOp = null; t.geslotenOp = null;
      return CRM.store.bewaar('trajecten', t);
    },
    /* Datum waarop het traject een fase voor het eerst bereikte, of null */
    bereikt: function (t, fase) {
      var h = t.historie.find(function (x) { return x.fase === fase; });
      return h ? h.datum : null;
    },
    dagenInFase: function (t) {
      var laatste = t.historie[t.historie.length - 1];
      return laatste ? D.verschil(D.vandaag(), laatste.datum) : 0;
    },
    activiteiten: function (t) {
      return CRM.store.waar('activiteiten', function (a) { return a.trajectId === t.id; })
        .sort(function (a, b) { return a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : (a.id < b.id ? 1 : -1); });
    },
    /* Eerstvolgende openstaande herinnering bij dit traject, of null */
    volgendeActie: function (t) {
      return CRM.store.waar('herinneringen', function (h) { return h.trajectId === t.id && !h.klaar; })
        .sort(function (a, b) { return a.datum < b.datum ? -1 : 1; })[0] || null;
    }
  };

  CRM.activiteit = {
    soort: function (naam) { return CRM.ACTIVITEITEN.find(function (a) { return a.soort === naam; }) || CRM.ACTIVITEITEN[6]; },
    log: function (velden) {
      var t = velden.trajectId ? CRM.store.vind('trajecten', velden.trajectId) : null;
      return CRM.store.bewaar('activiteiten', Object.assign({
        datum: D.vandaag(), soort: 'Notitie', tekst: '', door: CRM.gebruiker(),
        trajectId: null, bedrijfId: t ? t.bedrijfId : null, contactId: t ? t.contactId : null
      }, velden));
    }
  };

  CRM.herinnering = {
    soort: function (naam) { return CRM.HERINNERINGEN.find(function (h) { return h.soort === naam; }) || CRM.HERINNERINGEN[0]; },
    nieuw: function (velden) {
      var t = velden.trajectId ? CRM.store.vind('trajecten', velden.trajectId) : null;
      return CRM.store.bewaar('herinneringen', Object.assign({
        soort: 'Opvolgen', datum: D.vandaag(), tekst: '', voor: t ? t.behandelaar : CRM.gebruiker(),
        trajectId: null, bedrijfId: t ? t.bedrijfId : null, contactId: t ? t.contactId : null,
        mail: 'geen', jaarlijks: false, klaar: false, klaarOp: null
      }, velden));
    },
    /* Afvinken. Een jaarlijkse herinnering (verjaardag) schuift een jaar op in plaats van te sluiten. */
    rondAf: function (h) {
      h.afgevinktOp = D.vandaag(); /* telt mee bovenaan Opvolging: "x van y taken van vandaag afgerond" */
      if (h.jaarlijks) { h.datum = D.plusMaanden(h.datum, 12); }
      else { h.klaar = true; h.klaarOp = D.vandaag(); }
      return CRM.store.bewaar('herinneringen', h);
    },
    heropen: function (h) { h.klaar = false; h.klaarOp = null; h.afgevinktOp = null; return CRM.store.bewaar('herinneringen', h); },
    /* Afvinken vanuit een scherm: met toast en ongedaan maken */
    vinkAf: function (h) {
      return CRM.metOngedaan(function (x) { return x.klaar ? 'Afgevinkt.' : 'Doorgeschoven naar ' + D.lang(x.datum) + '.'; }, function () { return CRM.herinnering.rondAf(h); });
    },
    /* Open herinneringen t/m vandaag voor een behandelaar: het getal in het menu */
    aantalNu: function (behandelaarId) {
      var nu = D.vandaag();
      return CRM.store.waar('herinneringen', function (h) { return !h.klaar && h.voor === behandelaarId && h.datum <= nu; }).length;
    }
  };

  /* ---------- Iconen (lijnstijl, 24x24) ---------- */
  var ICONEN = {
    bord: '<path d="M6 5v11M12 5v6M18 5v14"/>',
    gebouw: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    bel: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    grafiek: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    zoek: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    sluit: '<path d="M18 6 6 18M6 6l12 12"/>',
    telefoon: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    kalender: '<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    auto: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    pijl: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    omlaag: '<path d="m6 9 6 6 6-6"/>',
    euro: '<path d="M4 10h12M4 14h9"/><path d="M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2"/>',
    paneel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    terug: '<path d="m12 19-7-7 7-7M19 12H5"/>',
    vink: '<path d="M20 6 9 17l-5-5"/>',
    klok: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    notitie: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8"/>',
    potlood: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    prullenbak: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    waarschuwing: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
    persoon: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    taart: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/>',
    herhaal: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    kopieer: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    doel: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    meer: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'
  };
  /* Onze namen naar de iconen van het design system. Wat hier niet staat en ook geen DS-naam is, komt uit ICONEN. */
  var DS_ICOON = {
    bord: 'board', gebouw: 'building', bel: 'clock', grafiek: 'chart', plus: 'plus', zoek: 'search', sluit: 'x',
    telefoon: 'phone', mail: 'mail', chat: 'message', kalender: 'calendar', auto: 'car', pijl: 'arrow-right',
    chevron: 'chevron-right', omlaag: 'chevron-down', terug: 'chevron-left', euro: 'euro', vink: 'check', klok: 'clock',
    notitie: 'file', potlood: 'edit', prullenbak: 'trash', waarschuwing: 'alert', persoon: 'user', taart: 'cake',
    herhaal: 'repeat', doel: 'target', meer: 'more', mensen: 'users', vraag: 'help'
  };

  /* ---------- Gedeelde UI ---------- */
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  var open = { lade: null, dialogen: [], menu: null };
  var ui = CRM.ui = {
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); },
    el: function (html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; },
    /* Iconen komen uit het design system (ADGApps.icon). Een paar die het DS niet heeft, staan hierboven in ICONEN.
       Een DS-naam (snowflake, cake, x-circle) mag ook rechtstreeks. */
    icoon: function (naam, klein, maat) {
      var px = maat || (klein ? 16 : 20), ds = DS_ICOON[naam] || (window.ADGApps && ADGApps.icons.indexOf(naam) >= 0 ? naam : null);
      var klasse = 'adg-icon';
      if (ds && window.ADGApps) return ADGApps.icon(ds, { size: px }).replace('class="adg-icon"', 'class="' + klasse + '"');
      return '<svg class="' + klasse + '" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONEN[naam] || '') + '</svg>';
    },
    /* Initialen in een rondje. maat: 'klein' (24), true of 'groot' (36), 'xl' (44). Wie ingelogd is, krijgt de brand-variant. */
    avatar: function (behandelaarId, maat) {
      var b = CRM.behandelaar(behandelaarId);
      if (!b) return '';
      var klasse = (maat === 'klein' ? ' adg-avatar--sm' : maat === 'xl' ? ' adg-avatar--xl' : maat ? ' adg-avatar--lg' : '') + (behandelaarId === CRM.gebruiker() ? ' adg-avatar--brand' : '');
      return '<span class="adg-avatar' + klasse + '" title="' + ui.esc(b.naam) + '">' + CRM.gezicht(b) + '</span>';
    },
    /* Meerdere behandelaars: de rondjes half over elkaar */
    avatars: function (ids, maat) {
      var html = (ids || []).map(function (id) { return ui.avatar(id, maat); }).join('');
      return html ? '<span class="adg-avatar-stack">' + html + '</span>' : '';
    },
    /* Temperatuur: vast icoon plus woord, nooit alleen kleur. Met alsKnop=true een <button data-temp>. */
    temp: function (temp, alsKnop) {
      var t = String(temp || 'Koud'), sleutel = t.toLowerCase();
      var tag = alsKnop ? 'button type="button" data-temp' : 'span';
      return '<' + tag + ' class="adg-pill adg-pill--' + sleutel + '">' + ui.icoon(ui.tempIcoon(t), true) + ui.esc(t) + '</' + tag.split(' ')[0] + '>';
    },
    tempIcoon: function (temp) { return (window.ADGApps && ADGApps.tempIcon[String(temp || 'koud').toLowerCase()]) || 'snowflake'; },
    /* Label met icoon. extra: 'muted', 'clip' of een titel via opt.titel */
    pil: function (icoon, tekst, extra, titel) {
      return '<span class="adg-pill' + (extra ? ' adg-pill--' + extra.split(' ').join(' adg-pill--') : '') + '"' + (titel ? ' title="' + ui.esc(titel) + '"' : '') + '>' +
        (icoon ? ui.icoon(icoon, true) : '') + (extra && extra.indexOf('clip') >= 0 ? '<span class="adg-pill__text">' + ui.esc(tekst) + '</span>' : ui.esc(tekst)) + '</span>';
    },
    /* Datumpil: te laat (oranje, alert), vandaag (klok), gedaan (vink), anders de kalender met "8 dec".
       opt.icoon vervangt de kalender, opt.titel zet een title, opt.voor zet tekst voor de datum ("Levering 8 dec"). */
    datumPil: function (iso, klaar, opt) {
      opt = opt || {};
      if (!iso) return '';
      var d = D.naarDatum(iso), staat = klaar ? 'done' : ADGApps.dateState(d);
      var icoon = staat === 'late' ? 'alert' : staat === 'today' ? 'clock' : staat === 'done' ? 'check' : (opt.icoon || 'calendar');
      var tekst = (opt.voor ? opt.voor + ' ' : '') + (staat === 'done' && opt.gedaan ? opt.gedaan : ADGApps.formatDate(d));
      return '<span class="adg-pill' + (staat ? ' adg-pill--' + staat : '') + '"' + (opt.titel ? ' title="' + ui.esc(opt.titel) + '"' : '') + '>' + ui.icoon(icoon, true) + ui.esc(tekst) + '</span>';
    },
    /* Verschil met een vergelijking: groen omhoog is goed, rood omlaag is slecht. omgekeerd=true als minder beter is. */
    trend: function (nu, toen, tekst, omgekeerd) {
      var v = (nu || 0) - (toen || 0), goed = omgekeerd ? v < 0 : v > 0, slecht = omgekeerd ? v > 0 : v < 0;
      var soort = goed ? 'good' : slecht ? 'bad' : 'flat', icoon = v > 0 ? 'trend-up' : v < 0 ? 'trend-down' : 'minus';
      return '<span class="adg-trend adg-trend--' + soort + '">' + ui.icoon(icoon, true) + ui.esc(tekst != null ? tekst : (v > 0 ? '+' : '') + v) + '</span>';
    },
    /* Schakelaar in DS-opmaak. items: [[waarde, tekst, aantal?]] */
    segment: function (label, items, gekozen, attr) {
      return '<div class="adg-segmented" role="group" aria-label="' + ui.esc(label) + '"' + (attr ? ' ' + attr : '') + '>' + items.map(function (it) {
        return '<button type="button" data-value="' + ui.esc(it[0]) + '" aria-pressed="' + (String(it[0]) === String(gekozen)) + '">' + ui.esc(it[1]) +
          (it[2] != null ? ' <span class="crm-seg__n">' + it[2] + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    },
    opties: function (lijst, gekozen, leeg) {
      var html = leeg != null ? '<option value="">' + ui.esc(leeg) + '</option>' : '';
      return html + lijst.map(function (o) {
        var waarde = typeof o === 'object' ? o.id : o, naam = typeof o === 'object' ? o.naam : o;
        return '<option value="' + ui.esc(waarde) + '"' + (String(waarde) === String(gekozen == null ? '' : gekozen) ? ' selected' : '') + '>' + ui.esc(naam) + '</option>';
      }).join('');
    },
    /* Leest alle velden met een name uit een element: getal wordt Number of null, vinkje wordt true/false */
    waarden: function (wortel) {
      var uit = {};
      wortel.querySelectorAll('[name]').forEach(function (v) {
        if (v.type === 'checkbox') uit[v.name] = v.checked;
        else if (v.type === 'radio') { if (v.checked) uit[v.name] = v.value; }
        else if (v.type === 'number') uit[v.name] = v.value === '' ? null : Number(v.value);
        else uit[v.name] = v.value.trim();
      });
      return uit;
    },
    /* Toast van het design system: vinkje, tekst, eventueel Ongedaan maken. 5 seconden, blijft staan onder de muis. */
    /* Toasts zonder punt aan het eind (DS) */
    toast: function (tekst, actie) {
      tekst = String(tekst).replace(/\.$/, '');
      return ADGApps.toast(tekst, actie ? { action: { label: actie.tekst, onClick: actie.doe } } : {});
    },
    /* knoppen: [{ tekst, soort: 'primair'|'secundair'|'gevaar', doe(dialoogEl) }]. Geeft doe() false terug, dan blijft de dialoog open. */
    dialoog: function (opt) {
      var sluier = document.body.appendChild(ui.el('<div class="sluier sluier--dialoog"></div>'));
      var d = ui.el('<div class="dialoog' + (opt.breed ? ' dialoog--breed' : '') + '" role="dialog" aria-modal="true"><h2>' + ui.esc(opt.titel) + '</h2><div class="dialoog__inhoud"></div><div class="dialoog__voet"></div></div>');
      var inhoud = d.querySelector('.dialoog__inhoud');
      if (typeof opt.inhoud === 'string') inhoud.innerHTML = opt.inhoud; else if (opt.inhoud) inhoud.appendChild(opt.inhoud);
      var handvat = { el: d, sluit: sluit };
      var dicht = false;
      function sluit() {
        if (dicht) return;
        dicht = true; sluier.remove(); d.remove();
        open.dialogen = open.dialogen.filter(function (x) { return x !== handvat; });
        if (opt.bijSluiten) opt.bijSluiten();
      }
      var primair = null;
      (opt.knoppen || [{ tekst: 'Sluiten' }]).forEach(function (k) {
        var b = ui.el('<button type="button" class="adg-btn adg-btn--' + ({ primair: 'primary', gevaar: 'danger', stil: 'ghost' }[k.soort] || 'secondary') + '">' + ui.esc(k.tekst) + '</button>');
        b.addEventListener('click', function () { if (!k.doe || k.doe(d) !== false) sluit(); });
        if (k.soort === 'primair') primair = b;
        d.querySelector('.dialoog__voet').appendChild(b);
      });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && primair && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); primair.click(); }
      });
      sluier.addEventListener('click', sluit);
      document.body.appendChild(d);
      open.dialogen.push(handvat);
      var eerste = d.querySelector('input,select,textarea');
      if (eerste) eerste.focus();
      return handvat;
    },
    bevestig: function (titel, tekst, knop) {
      return new Promise(function (klaar) {
        var gekozen = false;
        ui.dialoog({
          titel: titel, inhoud: '<p>' + ui.esc(tekst || '') + '</p>',
          bijSluiten: function () { klaar(gekozen); },
          knoppen: [{ tekst: 'Annuleren' }, { tekst: knop || 'Ja', soort: 'primair', doe: function () { gekozen = true; } }]
        });
      });
    },
    /* Paneel van rechts. Eén tegelijk: een nieuwe lade sluit de vorige.
       Geeft { kop, inhoud, voet, sluit } terug; vul kop/inhoud/voet zelf met innerHTML.
       opt.vraag = ['traject', id] zet de lade in de adresbalk (#/trajecten?traject=t12): na "terug" gaat hij weer open. */
    lade: function (opt) {
      opt = opt || {};
      if (open.lade) open.lade.sluit();
      /* Drawer van het design system met kaarten op een grijze ondergrond (adg-drawer--cards).
         kop krijgt meta, titel, personen en tabs; de sluitknop staat er los naast. */
      var l = ui.el('<div class="adg-drawer adg-drawer--cards' + (opt.breed ? ' crm-lade--breed' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="adg-drawer__scrim"></div><section class="adg-drawer__panel">' +
        '<header class="adg-drawer__head"><div class="crm-ladekop"></div>' +
        '<button type="button" class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm adg-drawer__close" aria-label="Sluiten">' + ui.icoon('sluit') + '</button></header>' +
        '<div class="adg-drawer__body"></div><footer class="adg-drawer__foot" hidden></footer></section></div>');
      var handvat = { el: l, kop: l.querySelector('.crm-ladekop'), inhoud: l.querySelector('.adg-drawer__body'), voet: l.querySelector('.adg-drawer__foot'), sluit: sluit };
      function sluit() {
        if (open.lade !== handvat) return;
        open.lade = null;
        document.documentElement.classList.remove('adg-locked');
        l.classList.add('is-closing');
        setTimeout(function () { l.remove(); }, 160);
        if (opt.vraag && CRM.route().vraag[opt.vraag[0]] === opt.vraag[1]) CRM.zetVraag(opt.vraag[0], null);
        if (opt.bijSluiten) opt.bijSluiten();
      }
      if (opt.vraag) CRM.zetVraag(opt.vraag[0], opt.vraag[1]);
      l.querySelector('.adg-drawer__close').addEventListener('click', sluit);
      l.querySelector('.adg-drawer__scrim').addEventListener('click', sluit);
      document.body.appendChild(l);
      document.documentElement.classList.add('adg-locked');
      open.lade = handvat;
      return handvat;
    },
    /* Klein keuzemenu onder een anker. items: [{ html of tekst, doe }] */
    menu: function (anker, items) {
      ui.sluitMenu();
      var m = ui.el('<div class="menu" role="menu"></div>');
      items.forEach(function (it) {
        if (it.scheiding) { m.appendChild(document.createElement('hr')); return; }
        var b = ui.el('<button type="button" role="menuitem">' + (it.html || ui.esc(it.tekst)) + '</button>');
        b.addEventListener('click', function (e) { e.stopPropagation(); ui.sluitMenu(); it.doe(); });
        m.appendChild(b);
      });
      document.body.appendChild(m);
      var r = anker.getBoundingClientRect();
      m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
      m.style.top = (r.bottom + 6 + m.offsetHeight > window.innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6) + 'px';
      open.menu = m;
      /* De klik die dit menu opent bereikt daarna ook het document; die ene slaan we over */
      open.menuStempel = window.event ? window.event.timeStamp : -1;
    },
    sluitMenu: function () { if (open.menu) { open.menu.remove(); open.menu = null; } },
    sluitDialogen: function () { open.dialogen.slice().reverse().forEach(function (d) { d.sluit(); }); }
  };
  document.addEventListener('click', function (e) { if (open.menu && e.timeStamp === open.menuStempel) return; ui.sluitMenu(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (open.menu) ui.sluitMenu();
    else if (open.dialogen.length) open.dialogen[open.dialogen.length - 1].sluit();
    else if (open.lade) open.lade.sluit();
  });

  /* Zoekveld voor een bedrijf, op naam of KvK: eerst wat al in het CRM staat, daarna het marktbestand.
     Zet de keuzelijst onder het invoerveld; dat veld staat in een element met de klasse zoekveld.
     kies(x) krijgt { bedrijf } of { markt }. Pijltjes, Enter en Escape werken. */
  ui.bedrijfZoeker = function (inp, kies) {
    var ul = ui.el('<ul class="zoeklijst" role="listbox" hidden></ul>'), lijst = [], index = -1;
    ul.id = inp.id + '-lijst';
    inp.insertAdjacentElement('afterend', ul);
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list');
    inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-controls', ul.id); inp.setAttribute('autocomplete', 'off');

    function zoek(q) {
      var crm = CRM.zoekBedrijven(q, 5).map(function (b) { return { bedrijf: b }; });
      var uitMarkt = CRM.markt.zoek(q, 16).filter(function (m) { return !CRM.bedrijfMetKvk(m.kvk); })
        .slice(0, 8 - crm.length).map(function (m) { return { markt: m }; });
      return crm.concat(uitMarkt);
    }
    function teken() {
      var koppen = lijst.some(function (x) { return x.markt; }), groep = null;
      ul.innerHTML = lijst.map(function (x, i) {
        var r = x.bedrijf || x.markt, g = x.bedrijf ? 'In het CRM' : 'Marktbestand', aan = i === index;
        var kop = koppen && g !== groep ? '<li class="zoeklijst__kop" role="presentation">' + g + '</li>' : '';
        groep = g;
        return kop + '<li role="option" id="' + ul.id + '-' + i + '" data-index="' + i + '" aria-selected="' + aan + '"' + (aan ? ' class="is-actief"' : '') + '>' +
          '<span class="zoeklijst__naam">' + ui.esc(r.naam) + '</span><span>' + ui.esc(r.plaats || '') + '</span></li>';
      }).join('');
      ul.hidden = !lijst.length;
      inp.setAttribute('aria-expanded', String(!ul.hidden));
      if (index >= 0) inp.setAttribute('aria-activedescendant', ul.id + '-' + index); else inp.removeAttribute('aria-activedescendant');
    }
    function sluit() { lijst = []; index = -1; teken(); }
    function neem(i) { var x = lijst[i]; sluit(); if (x) kies(x); }

    inp.addEventListener('input', function () { lijst = zoek(inp.value); index = lijst.length ? 0 : -1; teken(); });
    inp.addEventListener('keydown', function (e) {
      var n = lijst.length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); index = (index + 1) % n; teken(); }
      else if (e.key === 'ArrowUp' && n) { e.preventDefault(); index = (index - 1 + n) % n; teken(); }
      else if (e.key === 'Enter' && n && index >= 0) { e.preventDefault(); e.stopPropagation(); neem(index); }
      else if (e.key === 'Escape' && n) { e.stopPropagation(); sluit(); }
    });
    inp.addEventListener('blur', sluit);
    /* mousedown in plaats van click: de focus blijft in het veld, dus de lijst sluit niet voor de keuze */
    ul.addEventListener('mousedown', function (e) {
      var li = e.target.closest('[data-index]');
      if (!li) return;
      e.preventDefault();
      neem(Number(li.dataset.index));
    });
    return { sluit: sluit };
  };

  /* ---------- Wat de schermen van elkaar openen. De eigenaar overschrijft zijn functie. ---------- */
  function volgt() { ui.toast('Dit onderdeel wordt nog gebouwd.'); }
  CRM.open = {
    traject: volgt,        /* (trajectId)                                traject.js */
    nieuwTraject: volgt,   /* ({ bedrijfId, contactId, fase, ... })       traject.js */
    bedrijf: volgt,        /* (bedrijfId)                                relaties.js */
    herinnering: volgt,    /* ({ trajectId, bedrijfId, contactId, datum, soort, tekst } of { id })  opvolging.js */
    fase: volgt,           /* (trajectId, faseId): verplaatst en vraagt wat erbij hoort   kanban.js */
    verloren: volgt,       /* (trajectId)                                kanban.js */
    later: volgt           /* (trajectId)                                kanban.js */
  };

  /* ---------- Router en raamwerk ---------- */
  var NAV = [
    { id: 'trajecten', naam: 'Trajecten', icoon: 'bord' },
    { id: 'relaties', naam: 'Relaties', icoon: 'gebouw' },
    { id: 'opvolging', naam: 'Opvolging', icoon: 'bel' },
    { id: 'rapportage', naam: 'Rapportage', icoon: 'grafiek' }
  ];
  var schermen = {}, gestart = false, actief = null;
  /* scherm: { render(el, route), ververs?(), klasse? }. route = { scherm, delen: [...], vraag: {...} } */
  CRM.registreer = function (id, scherm) { schermen[id] = scherm; if (gestart) toon(); };
  CRM.ga = function (pad) { location.hash = '#/' + pad; };
  CRM.route = function () {
    var ruw = location.hash.replace(/^#\/?/, ''), stukken = ruw.split('?'), vraag = {};
    new URLSearchParams(stukken[1] || '').forEach(function (v, k) { vraag[k] = v; });
    var delen = stukken[0].split('/').filter(Boolean).map(decodeURIComponent);
    return { scherm: delen[0] || 'trajecten', delen: delen.slice(1), vraag: vraag };
  };
  CRM.zetVraag = function (sleutel, waarde) {
    var stukken = location.hash.replace(/^#\/?/, '').split('?'), q = new URLSearchParams(stukken[1] || '');
    if (waarde == null) q.delete(sleutel); else q.set(sleutel, waarde);
    var rest = q.toString();
    history.replaceState(null, '', '#/' + stukken[0] + (rest ? '?' + rest : ''));
  };
  /* Zijbalk van het design system: menu met tellers (lopende trajecten, open taken tot en met vandaag), onderaan wie er werkt */
  function tekenNav() {
    var route = CRM.route(), nu = CRM.herinnering.aantalNu(CRM.gebruiker());
    var lopend = CRM.store.waar('trajecten', function (t) { return CRM.traject.isLopend(t); }).length;
    var tel = { trajecten: lopend, opvolging: nu };
    document.getElementById('nav').innerHTML = NAV.map(function (n) {
      var aantal = tel[n.id] ? '<span class="adg-nav-item__count"' + (n.id === 'opvolging' ? ' title="' + nu + ' voor vandaag of eerder"' : '') + '>' + tel[n.id] + '</span>' : '';
      return '<a class="adg-nav-item" href="#/' + n.id + '"' + (n.id === route.scherm ? ' aria-current="page"' : '') + '>' + ui.icoon(n.icoon) + n.naam + aantal + '</a>';
    }).join('');
    var b = CRM.behandelaar(CRM.gebruiker());
    document.getElementById('wie').innerHTML = ui.avatar(b.id) + '<div>' + ui.esc(b.kort) + '<small>Zakelijk</small></div>' + ui.icoon('omlaag', true);
    zetKruimels();
  }
  /* Kruimelpad in de topbalk: CRM zakelijk > scherm > eventueel wat een scherm erbij zet (een bedrijf) */
  var extraKruimels = [];
  function zetKruimels() {
    var route = CRM.route(), n = NAV.find(function (x) { return x.id === route.scherm; });
    var delen = [['CRM zakelijk', null], [n ? n.naam : 'Niet gevonden', extraKruimels.length ? '#/' + route.scherm : null]].concat(extraKruimels.map(function (k) { return [k, null]; }));
    document.getElementById('kruimels').innerHTML = delen.map(function (d, i) {
      var laatste = i === delen.length - 1;
      var tekst = d[1] ? '<a href="' + d[1] + '">' + ui.esc(d[0]) + '</a>' : '<span' + (laatste ? ' aria-current="page"' : '') + '>' + ui.esc(d[0]) + '</span>';
      return (i ? ui.icoon('chevron', true) : '') + tekst;
    }).join('');
  }
  CRM.kruimels = function (lijst) { extraKruimels = lijst || []; zetKruimels(); };
  /* Zoekveld in de topbalk. Een scherm met zoekt: true filtert er zelf op (CRM.zoekterm()); elders brengt Enter je naar Relaties. */
  CRM.zoekterm = function () { var v = document.getElementById('zoek'); return v ? v.value.trim().toLowerCase() : ''; };
  function toon() {
    var route = CRM.route(), scherm = schermen[route.scherm], el = document.getElementById('pagina');
    if (actief !== (scherm || null)) { extraKruimels = []; if (!(scherm && scherm.zoekt)) document.getElementById('zoek').value = ''; }
    tekenNav();
    actief = scherm || null;
    el.className = 'adg-page' + (scherm && scherm.klasse ? ' ' + scherm.klasse : '');
    document.querySelector('.adg-main').scrollTop = 0;
    if (!scherm) {
      var n = NAV.find(function (x) { return x.id === route.scherm; });
      el.innerHTML = '<header class="adg-page__head"><h1 class="adg-page__title">' + ui.esc(n ? n.naam : 'Niet gevonden') + '</h1></header><div class="adg-card adg-empty"><p class="adg-empty__text">Dit scherm wordt nog gebouwd.</p></div>';
      return;
    }
    scherm.render(el, route);
    if (route.vraag.traject && CRM.store.vind('trajecten', route.vraag.traject)) CRM.open.traject(route.vraag.traject);
  }
  function start() {
    data = lees();
    if (!data) { data = vers(); schrijf(); }
    wekOp();
    var wie = document.getElementById('wie');
    wie.addEventListener('click', function () {
      ui.menu(wie, CRM.BEHANDELAARS.map(function (b) {
        return { html: ui.avatar(b.id, 'klein') + '<span style="flex:1">' + ui.esc(b.naam) + '</span>' + (b.id === CRM.gebruiker() ? ui.icoon('vink', true) : ''), doe: function () { CRM.zetGebruiker(b.id); } };
      }).concat([{ scheiding: true }, { tekst: 'Voorbeelddata terugzetten', doe: function () {
        ui.bevestig('Voorbeelddata opnieuw vullen', 'Alles wat je in deze browser hebt ingevoerd verdwijnt.', 'Opnieuw vullen')
          .then(function (ja) { if (ja) { CRM.store.reset(); wekOp(); ui.toast('Voorbeelddata staat er weer.'); } });
      } }]));
    });
    var zoek = document.getElementById('zoek');
    zoek.addEventListener('input', function () { if (actief && actief.zoekt && actief.ververs) actief.ververs(); });
    zoek.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && zoek.value) { e.stopPropagation(); zoek.value = ''; if (actief && actief.zoekt && actief.ververs) actief.ververs(); }
      if (e.key !== 'Enter' || !zoek.value.trim() || (actief && actief.zoekt)) return;
      CRM.ga('relaties?zoek=' + encodeURIComponent(zoek.value.trim()));
      zoek.value = '';
    });
    window.addEventListener('hashchange', function () { if (open.lade) open.lade.sluit(); toon(); });
    CRM.bij('wijziging', function () {
      tekenNav();
      if (!actief) return;
      if (actief.ververs) actief.ververs(); else actief.render(document.getElementById('pagina'), CRM.route());
    });
    gestart = true;
    toon();
  }
  /* Later opnieuw dat binnen twee weken valt, komt vanzelf terug op het bord */
  function wekOp() {
    var nu = D.vandaag(), wakker = false;
    data.trajecten.forEach(function (t) {
      if (t.status === 'geparkeerd' && t.opnieuwOp && D.verschil(t.opnieuwOp, nu) <= CRM.LATER_GRENS) {
        t.status = 'open'; t.opnieuwOp = null; t.geslotenOp = null; wakker = true;
      }
    });
    if (wakker) schrijf();
  }
  /* Een tel wachten: dan zijn alle scripts na dit bestand ook geladen */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
