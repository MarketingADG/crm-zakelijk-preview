/* CRM zakelijk, traject: de lade met één traject (CRM.open.traject) en het formulier voor een
   nieuw traject (CRM.open.nieuwTraject).
   Snel en langzaam kijken: de kop en het tabblad Overzicht vertellen in één blik wat het is, hoe
   warm, van wie en wat er nu moet gebeuren. Typen en nalezen gebeurt in Gegevens, Notities en
   Bedrijf. Velden bewaren zodra ze veranderen. */
(function () {
  'use strict';

  var CRM = window.CRM, ui = CRM.ui, D = CRM.datum, esc = ui.esc, icoon = ui.icoon;

  var AANHEF = ['De heer', 'Mevrouw'];
  var GETALLEN = { looptijd: true, kilometrage: true };
  var DATUMS = { verwachteAflevering: true, afleverdatum: true };
  /* Velden die nieuwTraject() ongezien doorgeeft als ze zijn voorgevuld */
  var DOORGEVEN = ['campagne', 'vestiging', 'leasemaatschappij', 'looptijd', 'kilometrage', 'verwachteAflevering', 'offerteGemaakt'];
  var TABS = [{ id: 'overzicht', naam: 'Overzicht' }, { id: 'gegevens', naam: 'Gegevens' }, { id: 'notities', naam: 'Notities' }, { id: 'bedrijf', naam: 'Bedrijf' }];

  /* De open trajectlade: { id, lade }. Eén module-brede luisteraar kijkt hiernaar. */
  var huidig = null;
  var logSoort = 'Gebeld';
  /* Gekozen tabblad. Blijft staan als dezelfde lade terugkomt (terug na "Open bedrijf"). */
  var tab = 'overzicht', laatsteId = null;
  /* Na "Model toevoegen" staat er een lege regel onder de auto's, tot er iets in staat */
  var legeRegel = false;
  /* Net afgevinkt in deze lade: { id, trajectId, soort }. De kaart vraagt dan meteen om de volgende stap. */
  var vervolg = null;
  var VERVOLG = [{ tekst: 'Morgen', dagen: 1 }, { tekst: 'Over 3 dagen', dagen: 3 }, { tekst: 'Over een week', dagen: 7 }, { tekst: 'Over 2 weken', dagen: 14 }, { tekst: 'Over een maand', maanden: 1 }];

  /* ---------- Hulp ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function vind(id) { return CRM.store.vind('trajecten', id); }
  function bewaar(t) { return CRM.store.bewaar('trajecten', t); }
  function kortNaam(id) { var b = CRM.behandelaar(id); return b ? b.kort : ''; }
  /* Een lijst met de huidige waarde erbij, als die er (nog) niet in staat */
  function metWaarde(lijst, w) { return w && lijst.indexOf(w) < 0 ? lijst.concat([w]) : lijst; }
  function markeer(el) {
    if (!el) return;
    el.classList.add('tr-fout');
    el.setAttribute('aria-invalid', 'true');
    el.focus();
    el.addEventListener('input', function weg() { el.classList.remove('tr-fout'); el.removeAttribute('aria-invalid'); el.removeEventListener('input', weg); });
  }
  function contactNaam(c) { return CRM.naam(c) + (c.functie ? ', ' + c.functie : ''); }
  function punt() { return '<span class="tr-punt" aria-hidden="true">·</span>'; }
  function lijstOpties(lijst) { return lijst.map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join(''); }
  function alleModellen() { return Object.keys(CRM.MODELLEN).reduce(function (a, m) { return a.concat(CRM.MODELLEN[m]); }, []); }
  function maandJaar(s) { if (!s) return ''; var d = new Date(s + 'T12:00:00'); return D.MAANDEN[d.getMonth()] + ' ' + d.getFullYear(); }
  function veld(label, id, html, extraKlasse) {
    return '<div class="veld' + (extraKlasse ? ' ' + extraKlasse : '') + '"><label for="' + id + '">' + esc(label) + '</label>' + html + '</div>';
  }
  function sectie(titel, inhoud, rechts) {
    return '<section class="tr-sectie"><div class="tr-sectie__kop"><h3>' + esc(titel) + '</h3>' + (rechts ? '<div class="tr-sectie__acties">' + rechts + '</div>' : '') + '</div>' + inhoud + '</section>';
  }

  /* ---------- Kop: naam, temperatuur, auto's, wie, fase, tabbladen ---------- */
  function kop(t) {
    var b = CRM.bedrijfVan(t), temp = t.temperatuur || 'Koud';
    var wie = CRM.behandelaarsVan(t), namen = wie.map(kortNaam).filter(Boolean).join(' en ');
    var aantal = CRM.traject.activiteiten(t).length;
    var f = CRM.fase(t.fase);
    /* Status als badge: de fase, of verloren / later opnieuw */
    var status = t.status === 'verloren' ? '<span class="badge badge--rood"><span class="stip"></span>Verloren</span>'
      : t.status === 'geparkeerd' ? '<span class="badge badge--amber"><span class="stip"></span>Later opnieuw</span>'
      : '<span class="badge"><span class="stip" data-fase="' + esc(t.fase) + '"></span>' + esc(f ? f.naam : 'Geen fase') + '</span>';
    var fin = t.financiering && t.financiering !== 'Nog onbekend' ? t.financiering : '';
    return '<div class="tr-kop">' +
      '<div class="tr-meta">' + status +
        '<button type="button" class="tr-temp" data-temp aria-haspopup="menu" aria-label="Temperatuur ' + esc(temp) + ', wijzigen">' +
          '<span class="stip stip--' + esc(temp.toLowerCase()) + '"></span>' + esc(temp) + icoon('omlaag', true) + '</button>' +
      '</div>' +
      '<div class="tr-kop__rij">' +
        (b ? '<button type="button" class="tr-titel" data-actie="bedrijf">' + esc(b.naam) + '</button>' : '<h2 class="tr-titel">Geen bedrijf</h2>') +
        '<button type="button" class="knop-icoon" data-actie="menu" aria-label="Meer" aria-haspopup="menu">' + icoon('meer') + '</button>' +
      '</div>' +
      '<p class="tr-sub">' + icoon('auto', true) + '<span>' + esc(CRM.autoMetAantal(t)) + '</span>' +
        (fin ? punt() + '<span>' + esc(fin) + '</span>' : '') + punt() +
        '<button type="button" class="tr-beh" data-actie="behandelaar" aria-haspopup="menu">' + ui.avatars(wie, 'klein') + '<span>' + esc(namen || 'Geen behandelaar') + '</span></button>' +
      '</p>' +
      fasebalk(t) +
      '<div class="tabs tr-tabs" role="tablist">' + TABS.map(function (x) {
        var aan = x.id === tab;
        return '<button type="button" role="tab" data-tab="' + x.id + '" aria-selected="' + aan + '"' + (aan ? ' class="is-actief"' : '') + '>' + x.naam +
          (x.id === 'notities' && aantal ? '<span class="tr-tabs__aantal">' + aantal + '</span>' : '') + '</button>';
      }).join('') + '</div></div>';
  }

  /* De fase is hier alleen af te lezen: zes dunne segmenten onder de kop. Verzetten doe je op het bord.
     Verloren of geparkeerd: één regel met de reden en Heropen. */
  function fasebalk(t) {
    if (t.status === 'verloren' || t.status === 'geparkeerd') {
      var delen = t.status === 'verloren'
        ? [t.verliesreden, t.geslotenOp ? 'op ' + D.lang(t.geslotenOp) : '']
        : [t.opnieuwOp ? 'Opnieuw op ' + D.lang(t.opnieuwOp) : ''];
      delen = delen.filter(Boolean);
      return '<div class="tr-status"><span>' + delen.map(esc).join(punt()) + '</span>' +
        '<button type="button" class="knop knop--secundair knop--klein" data-actie="heropen">Heropen</button></div>';
    }
    var i = CRM.faseIndex(t.fase), f = CRM.fase(t.fase), naam = f ? f.naam : 'Geen fase';
    return '<div class="tr-fase" role="img" aria-label="Fase ' + esc(naam) + ', stap ' + (i + 1) + ' van ' + CRM.FASEN.length + '">' +
      CRM.FASEN.map(function (x, n) { return '<i' + (n <= i ? ' class="is-gedaan"' : '') + '></i>'; }).join('') + '</div>';
  }

  /* ---------- Overzicht ---------- */
  function wanneer(datum) {
    var n = D.verschil(datum, D.vandaag());
    if (n === 0) return 'Vandaag';
    if (n === 1) return 'Morgen';
    if (n === -1) return '1 dag te laat';
    if (n < -1) return (-n) + ' dagen te laat';
    if (n <= 14) return 'Over ' + n + ' dagen';
    return D.kort(datum);
  }
  function wanneerHtml(h) {
    var nu = D.vandaag(), laat = h.datum < nu, soort = laat ? ' is-laat' : h.datum === nu ? ' is-vandaag' : '';
    return '<span class="tr-wanneer' + soort + '">' + icoon(laat ? 'waarschuwing' : 'klok', true) + esc(wanneer(h.datum)) + '</span>';
  }
  function openActies(t) {
    return CRM.store.waar('herinneringen', function (h) { return h.trajectId === t.id && !h.klaar; })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
  }

  function blokVervolg(t, h, rest) {
    var soort = vervolg.soort;
    return '<section class="tr-sectie tr-vervolg">' +
      '<div class="tr-vervolg__af">' +
        '<span class="tr-vink tr-vink--groot is-af" aria-hidden="true">' + icoon('vink') + '</span>' +
        '<p class="tr-vervolg__wat"><s>' + esc(h.tekst || h.soort) + '</s></p>' +
        '<button type="button" class="tr-link" data-actie="vervolg-weg">Geen vervolg</button>' +
      '</div>' +
      '<div class="tr-vervolg__vraag">' +
        '<div class="keuze" role="group" aria-label="Soort">' + ['Opvolgen', 'Afspraak'].map(function (x) {
          return '<button type="button" data-actie="vervolg-soort" data-waarde="' + x + '"' + (x === soort ? ' class="is-actief" aria-pressed="true"' : ' aria-pressed="false"') + '>' + x + '</button>';
        }).join('') + '</div>' +
        '<input class="invoer" data-vervolg-tekst placeholder="Volgende stap" aria-label="Volgende stap" autocomplete="off">' +
      '</div>' +
      '<div class="chips tr-vervolg__wanneer">' + VERVOLG.map(function (v, i) {
        return '<button type="button" class="chip" data-actie="vervolg-wanneer" data-index="' + i + '">' + v.tekst + '</button>';
      }).join('') +
        '<label class="chip tr-vervolg__datum">' + icoon('kalender', true) + '<span>Andere datum</span><input type="date" data-vervolg-datum min="' + D.vandaag() + '" aria-label="Kies een datum"></label>' +
      '</div>' + rest + '</section>';
  }

  function blokActie(t) {
    var lijst = openActies(t);
    var rest = function (van) {
      var li = lijst.slice(van).map(function (x) {
        return '<li class="tr-actie">' +
          '<button type="button" class="tr-vink" data-actie="af" data-id="' + esc(x.id) + '" aria-label="Afvinken">' + icoon('vink', true) + '</button>' +
          '<p class="tr-actie__wat">' + esc(x.tekst || x.soort) + '</p>' + wanneerHtml(x) +
          '<button type="button" class="tr-link" data-actie="herinnering" data-id="' + esc(x.id) + '">Verzetten</button></li>';
      }).join('');
      return li ? '<ul class="tr-acties">' + li + '</ul>' : '';
    };
    /* Net afgevinkt: eerst de volgende stap kiezen. Ongedaan gemaakt, dan is de vraag weg. */
    var af = vervolg && vervolg.trajectId === t.id ? CRM.store.vind('herinneringen', vervolg.id) : null;
    if (vervolg && (!af || !af.klaar)) { vervolg = null; af = null; }
    if (af) return blokVervolg(t, af, rest(0));
    if (!lijst.length) {
      if (t.status !== 'open') return '';
      return '<section class="tr-sectie tr-sectie--actie"><div class="tr-nu tr-nu--leeg"><p>Nog niets gepland</p>' +
        '<button type="button" class="knop knop--primair knop--klein" data-actie="plan">' + icoon('plus', true) + 'Plan actie</button></div></section>';
    }
    var h = lijst[0], voor = h.voor && h.voor !== t.behandelaar ? 'voor ' + kortNaam(h.voor) : '';
    var onder = [h.tekst ? h.soort : '', voor].filter(Boolean);
    return '<section class="tr-sectie tr-sectie--actie"><div class="tr-nu">' +
      '<button type="button" class="tr-vink tr-vink--groot" data-actie="af" data-id="' + esc(h.id) + '" aria-label="Afvinken" data-tip="Afvinken">' + icoon('vink') + '</button>' +
      '<div class="tr-nu__tekst"><p class="tr-nu__wat">' + esc(h.tekst || h.soort) + '</p>' +
        '<p class="tr-nu__onder">' + wanneerHtml(h) + (onder.length ? '<span>' + onder.map(esc).join(punt()) + '</span>' : '') + '</p></div>' +
      '<div class="tr-nu__knoppen">' +
        '<button type="button" class="knop knop--secundair knop--klein" data-actie="herinnering" data-id="' + esc(h.id) + '">Verzetten</button>' +
        '<button type="button" class="knop-icoon" data-actie="plan" aria-label="Nog een actie plannen" data-tip="Nog een actie plannen">' + icoon('plus', true) + '</button>' +
      '</div></div>' + rest(1) + '</section>';
  }

  function planVervolg(t, datum) {
    var inp = huidig.lade.el.querySelector('[data-vervolg-tekst]');
    var af = CRM.store.vind('herinneringen', vervolg.id), soort = vervolg.soort;
    var tekst = inp ? inp.value.trim() : '';
    vervolg = null;
    CRM.metOngedaan(soort + ' gepland op ' + D.lang(datum) + '.', function () {
      return CRM.herinnering.nieuw({ soort: soort, datum: datum, tekst: tekst, voor: (af && af.voor) || t.behandelaar, trajectId: t.id, bedrijfId: t.bedrijfId, contactId: t.contactId });
    });
  }

  function blokContact(t) {
    var b = CRM.bedrijfVan(t), c = CRM.contactVan(t), lijst = b ? CRM.contactenVan(b.id) : [];
    var rechts = (lijst.length > 1 || (lijst.length && !c) ? '<button type="button" class="tr-link" data-actie="contact-wissel" aria-haspopup="menu">' + (c ? 'Wissel' : 'Kies') + '</button>' : '') +
      (c ? '<button type="button" class="knop-icoon" data-actie="contact-bewerk" aria-label="Contactpersoon bewerken" data-tip="Bewerken">' + icoon('potlood', true) + '</button>' : '') +
      '<button type="button" class="knop-icoon" data-actie="contact-nieuw" aria-label="Contactpersoon toevoegen" data-tip="Toevoegen">' + icoon('plus', true) + '</button>';
    if (!c) return sectie('Contactpersoon', '<p>' + (lijst.length ? 'Nog niemand gekozen' : 'Nog geen contactpersoon') + '</p>', rechts);
    var functie = c.functie || c.rol || '';
    return sectie('Contactpersoon',
      '<p><span class="vet">' + esc(CRM.naam(c) || 'Zonder naam') + '</span>' + (functie ? punt() + esc(functie) : '') + '</p>' +
      (c.telefoon || c.email ? '<div class="tr-bereik">' +
        (c.telefoon ? '<a class="tr-knopje" href="tel:' + esc(c.telefoon.replace(/[^\d+]/g, '')) + '">' + icoon('telefoon', true) + esc(c.telefoon) + '</a>' : '') +
        (c.email ? '<a class="tr-knopje" href="mailto:' + esc(c.email) + '">' + icoon('mail', true) + '<span>' + esc(c.email) + '</span></a>' : '') + '</div>' : ''), rechts);
  }

  function blokFeiten(t) {
    var fin = t.financiering && t.financiering !== 'Nog onbekend' ? t.financiering + (t.leasemaatschappij ? ' bij ' + t.leasemaatschappij : '') : '';
    var lev = t.afleverdatum ? 'Aflevering ' + D.lang(t.afleverdatum) : t.verwachteAflevering ? 'Aflevering verwacht ' + D.lang(t.verwachteAflevering) : '';
    var feiten = [
      { icoon: 'euro', tekst: fin || 'Financiering nog onbekend', leeg: !fin },
      { icoon: 'notitie', tekst: t.offerteGemaakt ? 'Offerte gemaakt' : 'Nog geen offerte', leeg: !t.offerteGemaakt },
      { icoon: 'kalender', tekst: lev || 'Aflevering nog niet bekend', leeg: !lev }
    ];
    return sectie('Traject', '<div class="tr-feiten">' + feiten.map(function (f) {
      return '<button type="button" class="tr-feit' + (f.leeg ? ' is-leeg' : '') + '" data-tab="gegevens">' + icoon(f.icoon, true) + '<span>' + esc(f.tekst) + '</span></button>';
    }).join('') + '</div>');
  }

  function moment(a) {
    var door = kortNaam(a.door);
    return '<li class="tr-moment"><span class="tr-moment__datum">' + esc(D.kort(a.datum)) + '</span>' +
      '<div class="tr-moment__wat"><p><span class="vet">' + esc(a.soort) + '</span>' + (door ? punt() + esc(door) : '') + '</p>' +
      (a.tekst ? '<p class="tr-tekst">' + esc(a.tekst) + '</p>' : '') + '</div></li>';
  }
  function blokLaatste(t) {
    var a = CRM.traject.activiteiten(t)[0];
    var inhoud = (t.notitie ? '<p class="tr-tekst tr-vastenotitie">' + esc(t.notitie) + '</p>' : '') +
      (a ? '<ul class="tr-momenten">' + moment(a) + '</ul>' : (t.notitie ? '' : '<p>Nog niets gelogd</p>'));
    return sectie('Laatste contact', inhoud, '<button type="button" class="tr-link" data-tab="notities">Alle notities</button>');
  }

  function paneelOverzicht(t) { return blokActie(t) + blokContact(t) + blokFeiten(t) + blokLaatste(t); }

  /* ---------- Gegevens: auto's en de rest om in te vullen ---------- */
  function paneelGegevens(t) {
    function sel(naam, lijst, waarde, leeg) {
      return '<select id="trv-' + naam + '" data-tveld="' + naam + '" data-sleutel="t-' + naam + '">' + ui.opties(lijst, waarde == null ? '' : waarde, leeg) + '</select>';
    }
    function inp(naam, type, waarde, extra) {
      return '<input id="trv-' + naam + '" type="' + type + '" data-tveld="' + naam + '" data-sleutel="t-' + naam + '" value="' + esc(waarde == null ? '' : waarde) + '"' + (extra || '') + '>';
    }
    var regels = CRM.regels(t).slice();
    if (legeRegel) regels.push({ merk: '', model: '', aantal: 1 });
    var rijen = regels.map(function (r, i) {
      return '<div class="tr-regel">' +
        '<input class="invoer" type="number" min="1" step="1" data-regelveld="aantal" data-sleutel="r' + i + '-aantal" value="' + esc(r.aantal) + '" aria-label="Aantal">' +
        '<input class="invoer" list="tr-merken" data-regelveld="merk" data-sleutel="r' + i + '-merk" value="' + esc(r.merk) + '" placeholder="Merk" aria-label="Merk" autocomplete="off">' +
        '<input class="invoer" list="tr-modellen-' + i + '" data-regelveld="model" data-sleutel="r' + i + '-model" value="' + esc(r.model) + '" placeholder="Model" aria-label="Model" autocomplete="off">' +
        '<datalist id="tr-modellen-' + i + '">' + lijstOpties(CRM.MODELLEN[r.merk] || alleModellen()) + '</datalist>' +
        (regels.length > 1 ? '<button type="button" class="knop-icoon" data-actie="regel-weg" data-index="' + i + '" aria-label="Regel weghalen">' + icoon('sluit', true) + '</button>' : '') +
      '</div>';
    }).join('');
    var vanafOrder = CRM.faseIndex(t.fase) >= CRM.faseIndex('order');
    var offerte = '<div class="veld"><span class="veld__label">Offerte gemaakt</span><div class="keuze tr-janee" role="group" aria-label="Offerte gemaakt">' +
      '<button type="button" data-actie="offerte" data-waarde="ja"' + (t.offerteGemaakt ? ' class="is-actief" aria-pressed="true"' : ' aria-pressed="false"') + '>Ja</button>' +
      '<button type="button" data-actie="offerte" data-waarde="nee"' + (!t.offerteGemaakt ? ' class="is-actief" aria-pressed="true"' : ' aria-pressed="false"') + '>Nee</button></div></div>';
    /* Eén collega kan meedoen naast de behandelaar: t.mede is leeg of bevat één id */
    var anderen = CRM.BEHANDELAARS.filter(function (x) { return x.id !== t.behandelaar; });
    var mede = (t.mede || []).filter(function (id) { return id !== t.behandelaar && CRM.behandelaar(id); })[0] || '';
    return sectie("Auto's",
        '<div class="tr-regels' + (regels.length > 1 ? '' : ' tr-regels--een') + '"><div class="tr-regel tr-regel--kop" aria-hidden="true"><span>Aantal</span><span>Merk</span><span>Model</span>' + (regels.length > 1 ? '<span></span>' : '') + '</div>' + rijen + '</div>' +
        '<datalist id="tr-merken">' + lijstOpties(CRM.MERKEN) + '</datalist>' +
        '<button type="button" class="tr-link tr-erbij" data-actie="regel-erbij">' + icoon('plus', true) + 'Model toevoegen</button>') +
      sectie('Afspraken', '<div class="velden velden--3">' +
        veld('Financiering', 'trv-financiering', sel('financiering', metWaarde(CRM.FINANCIERING, t.financiering), t.financiering)) +
        offerte +
        veld('Verwachte aflevering', 'trv-verwachteAflevering', inp('verwachteAflevering', 'date', t.verwachteAflevering)) +
        (vanafOrder ? veld('Afleverdatum', 'trv-afleverdatum', inp('afleverdatum', 'date', t.afleverdatum)) : '') + '</div>') +
      sectie('Lease', '<div class="velden velden--3">' +
        veld('Leasemaatschappij', 'trv-leasemaatschappij', sel('leasemaatschappij', metWaarde(CRM.LEASEMAATSCHAPPIJEN, t.leasemaatschappij), t.leasemaatschappij, '')) +
        veld('Looptijd in maanden', 'trv-looptijd', inp('looptijd', 'number', t.looptijd, ' min="0" step="1"')) +
        veld('Kilometers per jaar', 'trv-kilometrage', inp('kilometrage', 'number', t.kilometrage, ' min="0" step="1000"')) + '</div>') +
      sectie('Overig', '<div class="velden velden--3">' +
        veld('Bron', 'trv-bron', sel('bron', metWaarde(CRM.BRONNEN, t.bron), t.bron, '')) +
        veld('Campagne', 'trv-campagne', inp('campagne', 'text', t.campagne)) +
        veld('Vestiging', 'trv-vestiging', sel('vestiging', metWaarde(CRM.VESTIGINGEN, t.vestiging), t.vestiging, '')) +
        veld('Doet mee', 'trv-mede', sel('mede', anderen, mede, 'Niemand')) + '</div>');
  }

  /* ---------- Notities: vaste notitie en contactmomenten ---------- */
  function paneelNotities(t) {
    var log = '<div class="tr-log">' +
      '<select class="invoer" data-logsoort data-sleutel="logsoort" aria-label="Soort contact">' + ui.opties(CRM.ACTIVITEITEN.map(function (a) { return a.soort; }), logSoort) + '</select>' +
      '<input class="invoer" data-log data-sleutel="log" aria-label="Wat is er besproken" placeholder="Wat is er besproken" autocomplete="off">' +
      '<button type="button" class="knop knop--secundair" data-actie="log">Bewaar</button></div>';
    var items = CRM.traject.activiteiten(t).map(function (a, i) { return { datum: a.datum, groep: 2, volg: -i, a: a }; });
    (t.historie || []).forEach(function (h, i) { items.push({ datum: h.datum, groep: i === 0 ? 0 : 1, volg: i, h: h, eerste: i === 0 }); });
    items.sort(function (x, y) {
      if (x.datum !== y.datum) return x.datum < y.datum ? 1 : -1;
      return y.groep - x.groep || y.volg - x.volg;
    });
    var regels = items.map(function (it) {
      if (it.a) return moment(it.a).replace('</li>', '<button type="button" class="tr-link tr-moment__weg" data-actie="act-weg" data-id="' + esc(it.a.id) + '">Verwijder</button></li>');
      var f = CRM.fase(it.h.fase), door = kortNaam(it.h.door);
      return '<li class="tr-moment tr-moment--fase"><span class="tr-moment__datum">' + esc(D.kort(it.datum)) + '</span>' +
        '<div class="tr-moment__wat"><p>' + (it.eerste ? 'Traject gestart in fase ' : 'Naar fase ') + esc(f ? f.naam : it.h.fase) + (door ? punt() + esc(door) : '') + '</p></div></li>';
    }).join('');
    return sectie('Notitie', '<textarea class="invoer" id="trv-notitie" data-tveld="notitie" data-sleutel="t-notitie" rows="3" aria-label="Notitie bij dit traject">' + esc(t.notitie) + '</textarea>') +
      sectie('Contactmomenten', log + (regels ? '<ul class="tr-momenten">' + regels + '</ul>' : ''));
  }

  /* ---------- Bedrijf: alles wat je over het bedrijf wilt weten, zonder de naam te herhalen ---------- */
  function paneelBedrijf(t) {
    var b = CRM.bedrijfVan(t);
    if (!b) return '<p>Geen bedrijf gekoppeld</p>';
    var adres = [[b.straat, b.huisnummer].filter(Boolean).join(' '), [b.postcode, b.plaats].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    var am = CRM.behandelaar(b.accountmanager);
    var web = b.website ? (/^https?:/.test(b.website) ? b.website : 'https://' + b.website) : '';
    var rijen = [
      ['Adres', esc(adres)],
      ['Wagenpark', esc(CRM.wagenparkNaam(b.wagenpark))],
      ['Branche', esc(b.branche)],
      ['Telefoon', b.telefoon ? '<a href="tel:' + esc(b.telefoon.replace(/[^\d+]/g, '')) + '">' + esc(b.telefoon) + '</a>' : ''],
      ['Website', web ? '<a href="' + esc(web) + '" target="_blank" rel="noopener">' + esc(b.website.replace(/^https?:\/\//, '')) + '</a>' : ''],
      ['KvK', esc(b.kvk)],
      ['Accountmanager', am ? esc(am.naam) : '']
    ].filter(function (r) { return r[1]; });
    var dl = '<dl class="dl tr-dl">' + rijen.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
    var vloot = (b.vloot || []).map(function (v) {
      var bij = [v.partij, v.einde ? 'tot ' + maandJaar(v.einde) : ''].filter(Boolean).join(', ');
      return '<li><span class="vet">' + esc((v.aantal > 1 ? v.aantal + '× ' : '') + v.auto) + '</span>' + (bij ? punt() + esc(bij) : '') + '</li>';
    }).join('');
    var contacten = CRM.contactenVan(b.id).map(function (c) {
      return '<li><span class="vet">' + esc(CRM.naam(c) || 'Zonder naam') + '</span>' + (c.functie ? punt() + esc(c.functie) : '') +
        (c.telefoon ? '<a class="tr-lijst__rechts" href="tel:' + esc(c.telefoon.replace(/[^\d+]/g, '')) + '">' + esc(c.telefoon) + '</a>' : '') + '</li>';
    }).join('');
    return sectie('Gegevens', dl, '<a class="tr-link" href="#/relaties/bedrijf/' + encodeURIComponent(b.id) + '" data-actie="bedrijf">Open bedrijf</a>') +
      sectie('Rijdt nu', vloot ? '<ul class="tr-lijst">' + vloot + '</ul>' : '<p>Nog niets vastgelegd</p>') +
      sectie('Contactpersonen', contacten ? '<ul class="tr-lijst">' + contacten + '</ul>' : '<p>Nog geen contactpersonen</p>');
  }

  /* ---------- Voet ---------- */
  function voet(t) {
    return t.status === 'open'
      ? '<button type="button" class="knop knop--gevaar" data-actie="verloren">Verloren</button>' +
        '<button type="button" class="knop knop--secundair" data-actie="later">Later opnieuw</button>'
      : '';
  }

  var PANELEN = { overzicht: paneelOverzicht, gegevens: paneelGegevens, notities: paneelNotities, bedrijf: paneelBedrijf };
  function teken(t) {
    var l = huidig.lade;
    l.kop.innerHTML = kop(t);
    l.inhoud.innerHTML = '<div class="tr-paneel" role="tabpanel">' + PANELEN[tab](t) + '</div>';
    l.voet.innerHTML = voet(t);
    l.voet.hidden = t.status !== 'open';
  }

  /* Opnieuw tekenen na een wijziging. Het veld met focus houdt wat erin getypt is, de cursor en
     de scrollpositie blijven staan. */
  function ververs() {
    if (!huidig) return;
    var t = vind(huidig.id);
    if (!t) { huidig.lade.sluit(); return; }
    var l = huidig.lade, scroll = l.inhoud.scrollTop, a = document.activeElement, bewaard = null;
    if (a && l.el.contains(a) && a.dataset && a.dataset.sleutel) {
      bewaard = { sleutel: a.dataset.sleutel, tekst: a.tagName !== 'SELECT', waarde: a.value, van: null, tot: null };
      try { bewaard.van = a.selectionStart; bewaard.tot = a.selectionEnd; } catch (e) { /* geen tekstveld */ }
    }
    teken(t);
    if (bewaard) {
      var n = l.el.querySelector('[data-sleutel="' + bewaard.sleutel + '"]');
      if (n) {
        if (bewaard.tekst) n.value = bewaard.waarde;
        n.focus({ preventScroll: true });
        try { if (bewaard.van != null) n.setSelectionRange(bewaard.van, bewaard.tot); } catch (e) { /* number/date */ }
      }
    }
    l.inhoud.scrollTop = scroll;
  }
  CRM.bij('wijziging', ververs);

  /* ---------- Handelingen ---------- */
  function logNu(t) {
    var inp = huidig.lade.el.querySelector('[data-log]'), tekst = inp.value.trim();
    if (!tekst && logSoort === 'Notitie') { markeer(inp); return; }
    inp.value = '';
    CRM.activiteit.log({ trajectId: t.id, soort: logSoort, tekst: tekst });
  }

  function overdragen(t, nieuw) {
    var oud = t.behandelaar;
    if (!CRM.behandelaar(nieuw) || nieuw === oud) return;
    CRM.metOngedaan('Overgedragen aan ' + CRM.behandelaar(nieuw).naam + '.', function () {
      t.behandelaar = nieuw;
      if (t.mede) t.mede = t.mede.filter(function (id) { return id !== nieuw; });
      CRM.store.waar('herinneringen', function (h) { return h.trajectId === t.id && !h.klaar && h.voor === oud; })
        .forEach(function (h) { h.voor = nieuw; CRM.store.bewaar('herinneringen', h); });
      bewaar(t);
    });
  }

  function verwijderTraject(t) {
    ui.bevestig('Traject verwijderen', 'Het traject verdwijnt, met alle activiteiten en herinneringen erbij.', 'Verwijderen').then(function (ja) {
      if (!ja) return;
      if (huidig && huidig.id === t.id) huidig.lade.sluit();
      CRM.metOngedaan('Traject verwijderd.', function () {
        CRM.store.waar('activiteiten', function (a) { return a.trajectId === t.id; }).forEach(function (a) { CRM.store.verwijder('activiteiten', a.id); });
        CRM.store.waar('herinneringen', function (h) { return h.trajectId === t.id; }).forEach(function (h) { CRM.store.verwijder('herinneringen', h.id); });
        CRM.store.verwijder('trajecten', t.id);
      });
    });
  }

  /* De regels met auto's zoals ze nu in de lade staan */
  function leesRegels() {
    return [].map.call(huidig.lade.el.querySelectorAll('.tr-regel:not(.tr-regel--kop)'), function (r) {
      return { aantal: r.querySelector('[data-regelveld="aantal"]').value, merk: r.querySelector('[data-regelveld="merk"]').value, model: r.querySelector('[data-regelveld="model"]').value };
    });
  }

  function klik(e) {
    if (!huidig) return;
    var t = vind(huidig.id);
    if (!t) return;
    var tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; teken(t); huidig.lade.inhoud.scrollTop = 0; return; }
    /* Deze knoppen openen een menu: temperatuur, behandelaar, contactpersoon en meer */
    var m = e.target.closest('[data-temp],[data-actie="behandelaar"],[data-actie="contact-wissel"],[data-actie="menu"]');
    if (m) {
      var nu = function () { return vind(huidig ? huidig.id : ''); };
      if (m.hasAttribute('data-temp')) {
        ui.menu(m, CRM.TEMPERATUREN.map(function (x) {
          return { html: '<span class="stip stip--' + x.toLowerCase() + '"></span>' + esc(x), doe: function () { var n = nu(); if (n) { n.temperatuur = x; bewaar(n); } } };
        }));
      } else if (m.dataset.actie === 'behandelaar') {
        ui.menu(m, CRM.BEHANDELAARS.map(function (b) {
          return { html: ui.avatar(b.id, 'klein') + '<span>' + esc(b.naam) + '</span>', doe: function () { var n = nu(); if (n) overdragen(n, b.id); } };
        }));
      } else if (m.dataset.actie === 'menu') {
        ui.menu(m, (t.bedrijfId ? [{ html: icoon('gebouw', true) + '<span>Open bedrijf</span>', doe: function () { CRM.open.bedrijf(t.bedrijfId); } }] : [])
          .concat([{ html: icoon('prullenbak', true) + '<span>Traject verwijderen</span>', doe: function () { var n = nu(); if (n) verwijderTraject(n); } }]));
      } else {
        ui.menu(m, CRM.contactenVan(t.bedrijfId).map(function (c) {
          return { tekst: contactNaam(c), doe: function () { var n = nu(); if (n) { n.contactId = c.id; bewaar(n); } } };
        }));
      }
      return;
    }
    var dp = e.target.closest('.tr-vervolg__datum');
    if (dp) { e.preventDefault(); var di = dp.querySelector('input'); try { di.showPicker(); } catch (x) { di.focus(); } return; }
    var k = e.target.closest('[data-actie]');
    if (!k) return;
    var id = k.dataset.id;
    switch (k.dataset.actie) {
      case 'bedrijf': e.preventDefault(); if (t.bedrijfId) CRM.open.bedrijf(t.bedrijfId); break;
      case 'heropen': CRM.metOngedaan('Traject staat weer open.', function () { return CRM.traject.heropen(t); }); break;
      case 'offerte': t.offerteGemaakt = k.dataset.waarde === 'ja'; bewaar(t); break;
      case 'contact-bewerk': { var c = CRM.contactVan(t); if (c) contactDialoog(c, c.bedrijfId); break; }
      case 'contact-nieuw':
        contactDialoog(null, t.bedrijfId, function (nieuw) { var nu = vind(t.id); if (nu) { nu.contactId = nieuw.id; bewaar(nu); } });
        break;
      case 'af': {
        var h = CRM.store.vind('herinneringen', id);
        if (!h) break;
        /* Een jaarlijkse herinnering schuift een jaar op; die vraagt geen vervolg */
        vervolg = h.jaarlijks ? null : { id: h.id, trajectId: t.id, soort: h.soort === 'Afspraak' ? 'Afspraak' : 'Opvolgen' };
        CRM.herinnering.vinkAf(h);
        setTimeout(function () { var vraag = huidig && huidig.lade.el.querySelector('[data-vervolg-tekst]'); if (vraag) vraag.focus({ preventScroll: true }); }, 0);
        break;
      }
      case 'vervolg-soort':
        if (!vervolg) break;
        vervolg.soort = k.dataset.waarde;
        k.parentNode.querySelectorAll('button').forEach(function (b) { var aan = b === k; b.classList.toggle('is-actief', aan); b.setAttribute('aria-pressed', aan); });
        break;
      case 'vervolg-wanneer': {
        if (!vervolg) break;
        var v = VERVOLG[Number(k.dataset.index)];
        planVervolg(t, v.maanden ? D.plusMaanden(D.vandaag(), v.maanden) : D.plus(D.vandaag(), v.dagen));
        break;
      }
      case 'vervolg-weg': vervolg = null; ververs(); break;
      case 'herinnering': CRM.open.herinnering({ id: id }); break;
      case 'plan': CRM.open.herinnering({ trajectId: t.id }); break;
      case 'regel-erbij':
        if (!legeRegel) { legeRegel = true; ververs(); }
        var velden = huidig.lade.el.querySelectorAll('[data-regelveld="merk"]');
        if (velden.length) velden[velden.length - 1].focus();
        break;
      case 'regel-weg': {
        var rijen = leesRegels(), i = Number(k.dataset.index);
        if (legeRegel && i === rijen.length - 1) { legeRegel = false; ververs(); break; }
        if (legeRegel) rijen.pop();
        legeRegel = false;
        rijen.splice(i, 1);
        CRM.zetRegels(t, rijen); bewaar(t);
        break;
      }
      case 'log': logNu(t); break;
      case 'act-weg':
        CRM.metOngedaan('Contactmoment verwijderd.', function () { CRM.store.verwijder('activiteiten', id); });
        break;
      case 'later': CRM.open.later(t.id); break;
      case 'verloren': CRM.open.verloren(t.id); break;
    }
  }

  function wijzig(e) {
    if (!huidig) return;
    var el = e.target, t = vind(huidig.id);
    if (!t) return;
    if (el.matches('[data-logsoort]')) { logSoort = el.value; return; }
    if (el.matches('[data-vervolg-datum]')) { if (vervolg && el.value) planVervolg(t, el.value); return; }
    if (el.dataset.regelveld) {
      var rijen = leesRegels(), laatste = rijen[rijen.length - 1];
      legeRegel = legeRegel && !laatste.merk.trim() && !laatste.model.trim();
      if (legeRegel) rijen.pop();
      CRM.zetRegels(t, rijen); bewaar(t);
      return;
    }
    var naam = el.dataset.tveld;
    if (!naam) return;
    var v = el.value.trim();
    if (naam === 'mede') { t.mede = CRM.behandelaar(v) && v !== t.behandelaar ? [v] : []; bewaar(t); return; }
    if (GETALLEN[naam]) {
      v = v === '' ? null : Math.round(Number(v));
      if (v != null && (isNaN(v) || v < 0)) v = null;
      el.value = v == null ? '' : v;
    } else if (DATUMS[naam]) {
      v = v || null;
    }
    t[naam] = v;
    bewaar(t);
  }

  function toets(e) {
    if (e.key === 'Enter' && e.target.matches('[data-log]')) {
      e.preventDefault();
      var t = huidig && vind(huidig.id);
      if (t) logNu(t);
    }
  }

  CRM.open.traject = function (id) {
    var t = vind(id);
    if (!t) { ui.toast('Dit traject bestaat niet meer.'); return; }
    if (id !== laatsteId) { tab = 'overzicht'; legeRegel = false; }
    laatsteId = id;
    var lade = ui.lade({ breed: true, vraag: ['traject', id], bijSluiten: function () { if (huidig && huidig.lade === lade) { huidig = null; vervolg = null; } } });
    lade.el.classList.add('tr-lade');
    huidig = { id: id, lade: lade };
    lade.el.addEventListener('click', klik);
    lade.el.addEventListener('change', wijzig);
    lade.el.addEventListener('keydown', toets);
    teken(t);
  };

  /* ---------- Dialoog contactpersoon (bewerken en toevoegen) ---------- */
  function contactDialoog(c, bedrijfId, naBewaren) {
    var nieuw = !c;
    c = c || {};
    var vj = /^\d{2}-\d{2}$/.test(c.verjaardag || '') ? c.verjaardag : '';
    var dagen = [], maanden = D.MAANDEN.map(function (m, i) { return { id: pad(i + 1), naam: m }; });
    for (var i = 1; i <= 31; i++) dagen.push({ id: pad(i), naam: String(i) });
    function inp(naam, label, type) {
      return veld(label, 'trc-' + naam, '<input id="trc-' + naam + '" name="' + naam + '" type="' + (type || 'text') + '" value="' + esc(c[naam] || '') + '">');
    }
    var html = '<div class="velden velden--3">' +
      veld('Aanhef', 'trc-aanhef', '<select id="trc-aanhef" name="aanhef">' + ui.opties(metWaarde(AANHEF, c.aanhef), c.aanhef || '', '') + '</select>') +
      inp('voornaam', 'Voornaam') + inp('tussenvoegsel', 'Tussenvoegsel') +
      inp('achternaam', 'Achternaam') + inp('functie', 'Functie') +
      veld('Rol', 'trc-rol', '<select id="trc-rol" name="rol">' + ui.opties(metWaarde(CRM.ROLLEN, c.rol), c.rol || '', '') + '</select>') +
      inp('telefoon', 'Telefoon', 'tel') + inp('email', 'E-mail', 'email') +
      '<div class="veld"><label for="trc-vjdag">Verjaardag</label><div class="tr-verjaardag">' +
        '<select id="trc-vjdag" name="vjdag" aria-label="Dag">' + ui.opties(dagen, vj.slice(3), '') + '</select>' +
        '<select name="vjmaand" aria-label="Maand">' + ui.opties(maanden, vj.slice(0, 2), '') + '</select></div></div>' +
      veld('Notitie', 'trc-notitie', '<textarea id="trc-notitie" name="notitie" rows="3">' + esc(c.notitie || '') + '</textarea>', 'breed') +
      '</div>';
    ui.dialoog({
      titel: nieuw ? 'Contactpersoon toevoegen' : 'Contactpersoon bewerken', breed: true, inhoud: html,
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: nieuw ? 'Toevoegen' : 'Bewaren', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          if (!w.voornaam && !w.achternaam) { markeer(d.querySelector('[name="voornaam"]')); return false; }
          var verjaardag = '';
          if (w.vjdag && w.vjmaand) {
            var max = new Date(2024, Number(w.vjmaand), 0).getDate();
            verjaardag = w.vjmaand + '-' + pad(Math.min(Number(w.vjdag), max));
          }
          Object.assign(c, {
            aanhef: w.aanhef, voornaam: w.voornaam, tussenvoegsel: w.tussenvoegsel, achternaam: w.achternaam,
            functie: w.functie, rol: w.rol, telefoon: w.telefoon, email: w.email, verjaardag: verjaardag, notitie: w.notitie
          });
          if (nieuw) { c.bedrijfId = bedrijfId || null; c.primair = bedrijfId ? CRM.contactenVan(bedrijfId).length === 0 : true; }
          CRM.store.bewaar('contacten', c);
          if (naBewaren) naBewaren(c);
          ui.toast(nieuw ? 'Contactpersoon toegevoegd.' : 'Contactpersoon bewaard.');
        }
      }]
    });
  }

  /* ---------- Nieuw traject ---------- */
  CRM.open.nieuwTraject = function (velden) {
    velden = velden || {};
    var lade = ui.lade({});
    lade.el.classList.add('tr-lade');
    var staat = {
      bedrijfId: velden.bedrijfId && CRM.store.vind('bedrijven', velden.bedrijfId) ? velden.bedrijfId : null,
      contactId: velden.contactId || null,
      suggesties: [], index: -1
    };
    var temp = CRM.TEMPERATUREN.indexOf(velden.temperatuur) >= 0 ? velden.temperatuur : 'Koud';
    var merk = velden.merk || '';
    var fase = CRM.fase(velden.fase) ? velden.fase : 'lead';

    lade.kop.innerHTML = '<div class="tr-kop"><h2 class="tr-titel">Nieuw traject</h2></div>';
    lade.inhoud.innerHTML = '<div class="tr-paneel">' +
      sectie('Bedrijf', '<div data-nt="bedrijf"></div>') +
      sectie('Contactpersoon', '<div data-nt="contact"></div>') +
      sectie('Traject', '<div class="velden velden--3">' +
        veld('Merk', 'nt-merk', '<input id="nt-merk" name="merk" list="nt-merken" autocomplete="off" value="' + esc(merk) + '"><datalist id="nt-merken">' + lijstOpties(CRM.MERKEN) + '</datalist>') +
        veld('Model', 'nt-model', '<input id="nt-model" name="model" list="nt-modellen" autocomplete="off" value="' + esc(velden.model || '') + '"><datalist id="nt-modellen">' + modelOpties(merk) + '</datalist>') +
        veld("Aantal auto's", 'nt-aantal', '<input id="nt-aantal" name="aantal" type="number" min="1" step="1" value="' + esc(velden.aantal || 1) + '">') +
        veld('Financiering', 'nt-financiering', '<select id="nt-financiering" name="financiering">' + ui.opties(metWaarde(CRM.FINANCIERING, velden.financiering), velden.financiering || 'Nog onbekend') + '</select>') +
        veld('Fase', 'nt-fase', '<select id="nt-fase" name="fase">' + ui.opties(CRM.FASEN, fase) + '</select>') +
        veld('Behandelaar', 'nt-behandelaar', '<select id="nt-behandelaar" name="behandelaar">' + ui.opties(CRM.BEHANDELAARS, CRM.behandelaar(velden.behandelaar) ? velden.behandelaar : CRM.gebruiker()) + '</select>') +
        veld('Bron', 'nt-bron', '<select id="nt-bron" name="bron">' + ui.opties(metWaarde(CRM.BRONNEN, velden.bron), velden.bron || 'Eigen netwerk') + '</select>') +
        '<div class="veld tr-breed2"><span class="veld__label">Temperatuur</span><div class="keuze tr-tempkeuze" role="group" aria-label="Temperatuur">' +
          CRM.TEMPERATUREN.map(function (x) { return '<button type="button" data-nt-temp="' + x + '" aria-pressed="' + (x === temp) + '"' + (x === temp ? ' class="is-actief"' : '') + '>' + x + '</button>'; }).join('') +
          '</div><input type="hidden" name="temperatuur" value="' + esc(temp) + '"></div>' +
        veld('Notitie', 'nt-notitie', '<textarea id="nt-notitie" name="notitie" rows="2">' + esc(velden.notitie || '') + '</textarea>', 'breed') +
      '</div>') + '</div>';
    lade.voet.hidden = false;
    lade.voet.innerHTML = '<button type="button" class="knop knop--secundair" data-nt-actie="annuleer">Annuleren</button>' +
      '<button type="button" class="knop knop--primair" data-nt-actie="bewaar">Traject aanmaken</button>';

    function modelOpties(m) { return lijstOpties(CRM.MODELLEN[m] || alleModellen()); }
    function vak(naam) { return lade.inhoud.querySelector('[data-nt="' + naam + '"]'); }
    function gekozen() { return staat.bedrijfId ? CRM.store.vind('bedrijven', staat.bedrijfId) : null; }

    function tekenBedrijf() {
      var b = gekozen();
      if (b) {
        var onder = [b.plaats, CRM.wagenparkNaam(b.wagenpark)].filter(Boolean).join(' · ');
        vak('bedrijf').innerHTML = '<div class="tr-gekozen"><div><p class="tr-naam">' + esc(b.naam) + '</p>' +
          (onder ? '<p class="tr-sub">' + esc(onder) + '</p>' : '') + '</div>' +
          '<button type="button" class="tr-link" data-nt-actie="ander">Ander bedrijf</button></div>';
      } else {
        vak('bedrijf').innerHTML = '<div class="velden">' +
          '<div class="veld breed tr-zoek"><label for="nt-naam">Naam</label>' +
            '<input id="nt-naam" name="b_naam" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="nt-suggesties">' +
            '<ul class="tr-suggesties" id="nt-suggesties" role="listbox" hidden></ul></div>' +
          veld('Plaats', 'nt-plaats', '<input id="nt-plaats" name="b_plaats" autocomplete="off">') +
          veld('Wagenpark', 'nt-wagenpark', '<select id="nt-wagenpark" name="b_wagenpark">' + ui.opties(CRM.WAGENPARK, '', 'Onbekend') + '</select>') +
          '</div>';
      }
    }

    function tekenContact() {
      var lijst = staat.bedrijfId ? CRM.contactenVan(staat.bedrijfId) : [];
      var keuze = '', kies = 'nieuw';
      if (lijst.length) {
        var voor = lijst.find(function (c) { return c.id === staat.contactId; }) || lijst.find(function (c) { return c.primair; }) || lijst[0];
        kies = voor.id;
        keuze = '<div class="veld breed"><label class="vh" for="nt-contact">Contactpersoon</label><select id="nt-contact" name="contactKeuze">' +
          ui.opties(lijst.map(function (c) { return { id: c.id, naam: contactNaam(c) }; }).concat([{ id: 'nieuw', naam: 'Nieuwe contactpersoon' }]), kies) + '</select></div>';
      }
      vak('contact').innerHTML = (keuze ? '<div class="velden tr-nt-keuze">' + keuze + '</div>' : '') +
        '<div class="velden" data-nt="nieuwcontact"' + (kies !== 'nieuw' ? ' hidden' : '') + '>' +
          veld('Voornaam', 'nt-c-voornaam', '<input id="nt-c-voornaam" name="c_voornaam" autocomplete="off">') +
          veld('Achternaam', 'nt-c-achternaam', '<input id="nt-c-achternaam" name="c_achternaam" autocomplete="off">') +
          veld('Functie', 'nt-c-functie', '<input id="nt-c-functie" name="c_functie" autocomplete="off">') +
          veld('Rol', 'nt-c-rol', '<select id="nt-c-rol" name="c_rol">' + ui.opties(CRM.ROLLEN, '', '') + '</select>') +
          veld('Telefoon', 'nt-c-telefoon', '<input id="nt-c-telefoon" name="c_telefoon" type="tel" autocomplete="off">') +
          veld('E-mail', 'nt-c-email', '<input id="nt-c-email" name="c_email" type="email" autocomplete="off">') +
        '</div>';
    }

    function zoek(q) {
      q = q.trim().toLowerCase();
      if (!q) return [];
      return CRM.store.alle('bedrijven')
        .filter(function (b) { return ((b.naam || '') + ' ' + (b.plaats || '')).toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) {
          var sa = a.naam.toLowerCase().indexOf(q) === 0 ? 0 : 1, sb = b.naam.toLowerCase().indexOf(q) === 0 ? 0 : 1;
          return sa - sb || a.naam.localeCompare(b.naam, 'nl');
        })
        .slice(0, 8);
    }
    function tekenSuggesties() {
      var ul = lade.inhoud.querySelector('#nt-suggesties'), inp = lade.inhoud.querySelector('#nt-naam');
      if (!ul) return;
      ul.innerHTML = staat.suggesties.map(function (b, i) {
        return '<li role="option" id="nt-s-' + i + '" data-index="' + i + '" aria-selected="' + (i === staat.index) + '"' + (i === staat.index ? ' class="is-actief"' : '') + '>' +
          '<span class="vet">' + esc(b.naam) + '</span><span class="klein zacht">' + esc(b.plaats || '') + '</span></li>';
      }).join('');
      ul.hidden = !staat.suggesties.length;
      inp.setAttribute('aria-expanded', String(!ul.hidden));
      if (staat.index >= 0) inp.setAttribute('aria-activedescendant', 'nt-s-' + staat.index); else inp.removeAttribute('aria-activedescendant');
    }
    function sluitSuggesties() { staat.suggesties = []; staat.index = -1; tekenSuggesties(); }
    function kiesBedrijf(b) {
      staat.bedrijfId = b.id; staat.contactId = null; staat.suggesties = []; staat.index = -1;
      tekenBedrijf(); tekenContact();
      var volgende = lade.inhoud.querySelector('#nt-contact') || lade.inhoud.querySelector('#nt-c-voornaam');
      if (volgende) volgende.focus();
    }

    function bewaarNieuw() {
      var w = ui.waarden(lade.inhoud);
      var b = gekozen();
      if (!b) {
        if (!w.b_naam) { markeer(lade.inhoud.querySelector('#nt-naam')); return; }
        var naam = w.b_naam.toLowerCase(), plaats = (w.b_plaats || '').toLowerCase();
        b = CRM.store.alle('bedrijven').find(function (x) {
          return (x.naam || '').toLowerCase() === naam && (!plaats || (x.plaats || '').toLowerCase() === plaats);
        }) || CRM.store.bewaar('bedrijven', {
          naam: w.b_naam, straat: '', huisnummer: '', postcode: '', plaats: w.b_plaats, telefoon: '', website: '', kvk: '',
          branche: '', wagenpark: w.b_wagenpark || '', vloot: [], accountmanager: w.behandelaar || CRM.gebruiker(), notitie: ''
        });
      }
      var contactId = null;
      if (w.contactKeuze && w.contactKeuze !== 'nieuw') {
        contactId = w.contactKeuze;
      } else if (w.c_voornaam || w.c_achternaam || w.c_telefoon || w.c_email) {
        contactId = CRM.store.bewaar('contacten', {
          bedrijfId: b.id, aanhef: '', voornaam: w.c_voornaam, tussenvoegsel: '', achternaam: w.c_achternaam,
          functie: w.c_functie, rol: w.c_rol, email: w.c_email, telefoon: w.c_telefoon, verjaardag: '', notitie: '',
          primair: CRM.contactenVan(b.id).length === 0
        }).id;
      }
      var extra = {};
      DOORGEVEN.forEach(function (k) { if (velden[k] != null) extra[k] = velden[k]; });
      var f = w.fase || 'lead';
      var t = CRM.traject.nieuw(Object.assign(extra, {
        bedrijfId: b.id, contactId: contactId, behandelaar: w.behandelaar || CRM.gebruiker(), fase: f,
        temperatuur: w.temperatuur || 'Koud', merk: w.merk, model: w.model, aantal: Math.max(1, Math.round(w.aantal || 1)),
        financiering: w.financiering, bron: w.bron, notitie: w.notitie
      }, CRM.faseIndex(f) >= CRM.faseIndex('offerte') ? { offerteGemaakt: true } : {}));
      ui.toast('Traject aangemaakt.');
      CRM.open.traject(t.id);
    }

    lade.el.addEventListener('input', function (e) {
      if (e.target.id !== 'nt-naam') return;
      staat.suggesties = zoek(e.target.value);
      staat.index = staat.suggesties.length ? 0 : -1;
      tekenSuggesties();
    });
    lade.el.addEventListener('keydown', function (e) {
      if (e.target.id !== 'nt-naam') return;
      var n = staat.suggesties.length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); staat.index = (staat.index + 1) % n; tekenSuggesties(); }
      else if (e.key === 'ArrowUp' && n) { e.preventDefault(); staat.index = (staat.index - 1 + n) % n; tekenSuggesties(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (n && staat.index >= 0) kiesBedrijf(staat.suggesties[staat.index]); else sluitSuggesties(); }
      else if (e.key === 'Escape' && n) { e.stopPropagation(); sluitSuggesties(); }
    });
    lade.el.addEventListener('focusout', function (e) { if (e.target.id === 'nt-naam') sluitSuggesties(); });
    lade.el.addEventListener('mousedown', function (e) {
      var li = e.target.closest('#nt-suggesties [data-index]');
      if (!li) return;
      e.preventDefault(); /* focus blijft in het veld, dus de lijst sluit niet voor de klik */
      kiesBedrijf(staat.suggesties[Number(li.dataset.index)]);
    });
    lade.el.addEventListener('change', function (e) {
      if (e.target.id === 'nt-merk') {
        var model = lade.inhoud.querySelector('#nt-model'), oud = CRM.MODELLEN[merk] || [];
        if (oud.indexOf(model.value) >= 0 && (CRM.MODELLEN[e.target.value] || []).indexOf(model.value) < 0) model.value = '';
        merk = e.target.value;
        lade.inhoud.querySelector('#nt-modellen').innerHTML = modelOpties(merk);
      } else if (e.target.id === 'nt-contact') {
        staat.contactId = e.target.value === 'nieuw' ? null : e.target.value;
        var velden2 = vak('nieuwcontact');
        velden2.hidden = e.target.value !== 'nieuw';
        if (!velden2.hidden) lade.inhoud.querySelector('#nt-c-voornaam').focus();
      }
    });
    lade.el.addEventListener('click', function (e) {
      var tk = e.target.closest('[data-nt-temp]');
      if (tk) {
        lade.inhoud.querySelectorAll('[data-nt-temp]').forEach(function (b) {
          var aan = b === tk;
          b.classList.toggle('is-actief', aan); b.setAttribute('aria-pressed', String(aan));
        });
        lade.inhoud.querySelector('[name="temperatuur"]').value = tk.dataset.ntTemp;
        return;
      }
      var k = e.target.closest('[data-nt-actie]');
      if (!k) return;
      if (k.dataset.ntActie === 'ander') {
        staat.bedrijfId = null; staat.contactId = null;
        tekenBedrijf(); tekenContact();
        lade.inhoud.querySelector('#nt-naam').focus();
      } else if (k.dataset.ntActie === 'annuleer') lade.sluit();
      else if (k.dataset.ntActie === 'bewaar') bewaarNieuw();
    });

    tekenBedrijf();
    tekenContact();
    var eerste = lade.inhoud.querySelector('#nt-naam');
    if (eerste) eerste.focus();
  };
})();
