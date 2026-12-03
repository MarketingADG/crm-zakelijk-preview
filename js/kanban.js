/* Kanban: alle lopende trajecten per fase. Slepen verplaatst een traject; de fase vraagt zelf
   wat erbij hoort (afspraakdatum, aantal auto's, afleverdatum). Tijdens het slepen verschijnen
   onderaan twee vakken: later opnieuw en verloren.
   Dit bestand levert ook CRM.open.fase, CRM.open.verloren en CRM.open.later voor de andere schermen. */
(function () {
  'use strict';
  var CRM = window.CRM, ui = CRM.ui, D = CRM.datum, S = CRM.store, esc = ui.esc;

  var filter = { behandelaar: 'alle', zoek: '' };
  var weergave = 'open';            /* open | geparkeerd | verloren */
  var toon = 60, wortel = null, gesleept = null;
  var KORT = { 'Operational lease': 'OL', 'Financial lease': 'FL', 'Koop': 'Koop', 'Short lease': 'Short lease' };
  var WARMTE = { Hot: 0, Warm: 1, Lauw: 2, Koud: 3 };
  var AFGELEVERD_DAGEN = 60;        /* zo lang blijft een afgeleverd traject op het bord staan */

  function dagMaand(iso) { var d = D.naarDatum(iso); return d ? d.getDate() + ' ' + D.MAANDEN_KORT[d.getMonth()] : ''; }
  function bedrijfsnaam(t) { var b = CRM.bedrijfVan(t); return b ? b.naam : 'Onbekend bedrijf'; }
  function afgeleverdOp(t) { return t.afleverdatum || CRM.traject.bereikt(t, 'afgeleverd'); }
  function opBord(t) {
    if (t.status !== 'open') return false;
    if (t.fase !== 'afgeleverd') return true;
    var d = afgeleverdOp(t);
    return !d || D.verschil(D.vandaag(), d) <= AFGELEVERD_DAGEN;
  }
  function past(t) {
    if (filter.behandelaar !== 'alle' && CRM.behandelaarsVan(t).indexOf(filter.behandelaar) < 0) return false;
    if (filter.zoek) {
      var b = CRM.bedrijfVan(t), c = CRM.contactVan(t);
      var hooi = [b && b.naam, b && b.plaats, CRM.naam(c), t.merk, t.model].join(' ').toLowerCase();
      if (hooi.indexOf(filter.zoek) < 0) return false;
    }
    return true;
  }
  /* Eerstvolgende open herinnering per traject, in één ronde over alle herinneringen */
  function acties() {
    var uit = {};
    S.alle('herinneringen').forEach(function (h) {
      if (h.klaar || !h.trajectId) return;
      if (!uit[h.trajectId] || h.datum < uit[h.trajectId].datum) uit[h.trajectId] = h;
    });
    return uit;
  }

  /* ---------- Tekenen ---------- */
  /* Kort moment voor op de kaart: Vandaag, Morgen of 8 dec. Te laat is rood, de uitleg staat in de tooltip. */
  /* Datum onderaan de kaart. De app rekent het uit: "2 dagen te laat", "Vandaag", "Morgen", anders de datum. */
  function moment(actie, nu) {
    var laat = actie.datum < nu ? D.verschil(nu, actie.datum) : 0;
    var morgen = D.verschil(actie.datum, nu) === 1;
    var tekst = laat ? laat + (laat === 1 ? ' dag' : ' dagen') + ' te laat' : actie.datum === nu ? 'Vandaag' : morgen ? 'Morgen' : dagMaand(actie.datum);
    var soort = laat ? ' is-laat' : actie.datum === nu ? ' is-vandaag' : '';
    return '<span class="tkaart__datum' + soort + '"' + (actie.tekst ? ' title="' + esc(actie.tekst) + '"' : '') + '>' +
      ui.icoon(laat ? 'waarschuwing' : 'klok', true) + esc(tekst) + '</span>';
  }
  /* Kaart volgens het design system: bovenregel (financiering, temperatuur), bedrijf, auto, voet met datum en behandelaar.
     Geen knoppen: temperatuur wijzig je in de drawer. */
  function kaart(t, actie) {
    var nu = D.vandaag(), fase = t.fase, auto = CRM.autoMetAantal(t);
    var fin = t.financiering && t.financiering !== 'Nog onbekend' ? t.financiering : '';
    var voorOrder = fase !== 'order' && fase !== 'afgeleverd';
    var datum;
    if (fase === 'afgeleverd') datum = '<span class="tkaart__datum is-af">' + ui.icoon('vink', true) + 'Afgeleverd ' + esc(dagMaand(afgeleverdOp(t))) + '</span>';
    else if (actie && (fase !== 'order' || actie.datum < nu)) datum = moment(actie, nu);
    else if (fase === 'order') datum = t.verwachteAflevering ? '<span class="tkaart__datum">' + ui.icoon('kalender', true) + 'Levering ' + esc(dagMaand(t.verwachteAflevering)) + '</span>' : '<span></span>';
    else datum = '<span class="tkaart__datum">Geen actie gepland</span>';
    return '<article class="tkaart" draggable="true" tabindex="0" data-id="' + t.id + '">' +
      ((fin || voorOrder) ? '<div class="tkaart__top"><span class="tkaart__id">' + esc(fin) + '</span>' + (voorOrder ? ui.temp(t.temperatuur) : '') + '</div>' : '') +
      '<div class="tkaart__titel">' + esc(bedrijfsnaam(t)) + '</div>' +
      (auto ? '<div class="tkaart__meta">' + ui.icoon('auto', true) + '<span title="' + esc(auto) + '">' + esc(auto) + '</span></div>' : '') +
      '<div class="tkaart__voet">' + datum + ui.avatars(CRM.behandelaarsVan(t), 'klein') + '</div></article>';
  }

  /* Wat het eerst aandacht vraagt staat bovenaan: de eerstvolgende actie, te laat voorop. Zonder actie onderaan. */
  function volgorde(t, actie, nu) {
    if (t.fase === 'order') return actie && actie.datum < nu ? '0' + actie.datum : '1' + (t.verwachteAflevering || '9999');
    return actie ? '0' + actie.datum : '9';
  }

  function bord() {
    var act = acties(), nu = D.vandaag(), lijst = S.alle('trajecten').filter(function (t) { return opBord(t) && past(t); });
    return CRM.FASEN.map(function (f) {
      var rij = lijst.filter(function (t) { return t.fase === f.id; });
      if (f.id === 'afgeleverd') rij.sort(function (a, b) { return afgeleverdOp(a) < afgeleverdOp(b) ? 1 : -1; });
      else rij.sort(function (a, b) {
        var va = volgorde(a, act[a.id], nu), vb = volgorde(b, act[b.id], nu);
        if (va !== vb) return va < vb ? -1 : 1;
        return WARMTE[a.temperatuur] - WARMTE[b.temperatuur];
      });
      var autos = rij.reduce(function (n, t) { return n + (t.aantal || 0); }, 0);
      return '<section class="kolom" data-fase="' + f.id + '"><header class="kolom__kop">' +
        '<span class="kolom__stip" aria-hidden="true"></span>' +
        '<h2' + (f.id === 'afgeleverd' ? ' data-tip="Afgeleverd in de laatste ' + AFGELEVERD_DAGEN + ' dagen"' : '') + '>' + f.naam + '</h2><span class="kolom__aantal">' + rij.length + '</span>' +
        '<span class="kolom__autos">' + CRM.autos(autos) + '</span></header>' +
        '<div class="kolom__lijst">' + rij.map(function (t) { return kaart(t, act[t.id]); }).join('') + '</div></section>';
    }).join('');
  }

  /* Later opnieuw en verloren staan niet op het bord maar in een lijst */
  function lijst() {
    var later = weergave === 'geparkeerd', nu = D.vandaag();
    var rijen = S.alle('trajecten').filter(function (t) { return t.status === weergave && past(t); });
    rijen.sort(later
      ? function (a, b) { return (a.opnieuwOp || '') < (b.opnieuwOp || '') ? -1 : 1; }
      : function (a, b) { return (a.geslotenOp || '') < (b.geslotenOp || '') ? 1 : -1; });
    if (!rijen.length) return '<div class="kaart leeg">Geen trajecten gevonden.</div>';
    var html = '<div class="kaart kaart--strak"><table class="tabel"><thead><tr><th>Bedrijf</th><th>Auto</th><th>Fase</th>' +
      (later ? '<th>Opnieuw contact</th>' : '<th>Reden</th><th>Verloren op</th>') + '<th>Behandelaar</th><th></th></tr></thead><tbody>';
    html += rijen.slice(0, toon).map(function (t) {
      var b = CRM.bedrijfVan(t), f = CRM.fase(t.fase);
      return '<tr class="is-klikbaar" data-id="' + t.id + '"><td><span class="vet">' + esc(bedrijfsnaam(t)) + '</span>' + (b && b.plaats ? '<div class="klein zacht">' + esc(b.plaats) + '</div>' : '') + '</td>' +
        '<td>' + esc(CRM.auto(t)) + '<div class="klein zacht">' + CRM.autos(t.aantal) + '</div></td><td>' + (f ? f.naam : '') + '</td>' +
        (later
          ? '<td' + (t.opnieuwOp && t.opnieuwOp <= nu ? ' class="actie--telaat vet"' : '') + '>' + esc(D.kort(t.opnieuwOp)) + '</td>'
          : '<td>' + esc(t.verliesreden || '') + '</td><td>' + esc(D.kort(t.geslotenOp)) + '</td>') +
        '<td>' + ui.avatars(CRM.behandelaarsVan(t)) + '</td><td class="getal"><button type="button" class="knop knop--secundair knop--klein" data-heropen>Heropen</button></td></tr>';
    }).join('');
    html += '</tbody></table></div>';
    if (rijen.length > toon) html += '<p class="bordlijst__meer"><button type="button" class="knop knop--secundair" data-meer>Toon meer (' + (rijen.length - toon) + ')</button></p>';
    return html;
  }

  /* Eén schakelaar voor de weergave, één keuzelijst voor de behandelaar */
  function chips() {
    var per = {}, totaal = 0;
    S.alle('trajecten').forEach(function (t) {
      if (!CRM.traject.isLopend(t)) return;
      totaal++;
      CRM.behandelaarsVan(t).forEach(function (id) { per[id] = (per[id] || 0) + 1; });
    });
    function optie(id, naam, n) {
      return '<option value="' + id + '"' + (filter.behandelaar === id ? ' selected' : '') + '>' + esc(naam) + ' (' + n + ')</option>';
    }
    wortel.querySelector('[data-behandelaar]').innerHTML = optie('alle', 'Iedereen', totaal) +
      CRM.BEHANDELAARS.map(function (b) { return optie(b.id, b.kort, per[b.id] || 0); }).join('');
    wortel.querySelector('[data-weergave]').innerHTML = [['open', 'Lopend'], ['geparkeerd', 'Later opnieuw'], ['verloren', 'Verloren']].map(function (w) {
      return '<button type="button" data-w="' + w[0] + '"' + (weergave === w[0] ? ' class="is-actief"' : '') + '>' + w[1] + '</button>';
    }).join('');
  }

  function teken() {
    if (!wortel || !wortel.isConnected) return;
    var vlak = wortel.querySelector('[data-vlak]');
    if (!vlak) return;
    /* Onthoud waar iemand gebleven was: het bord horizontaal, elke kolom verticaal */
    var x = vlak.scrollLeft, y = vlak.scrollTop, perKolom = {};
    vlak.querySelectorAll('.kolom').forEach(function (k) { perKolom[k.dataset.fase] = k.querySelector('.kolom__lijst').scrollTop; });
    chips();
    vlak.className = weergave === 'open' ? 'bord' : 'bordlijst';
    vlak.innerHTML = weergave === 'open' ? bord() : lijst();
    vlak.scrollLeft = x; vlak.scrollTop = y;
    vlak.querySelectorAll('.kolom').forEach(function (k) { k.querySelector('.kolom__lijst').scrollTop = perKolom[k.dataset.fase] || 0; });
  }

  function render(el) {
    wortel = el; toon = 60;
    el.innerHTML =
      '<div class="paginakop"><h1>Trajecten</h1><div class="paginakop__acties">' +
      '<div class="zoekveld">' + ui.icoon('zoek') + '<input type="search" class="invoer" placeholder="Zoek bedrijf of contact" aria-label="Zoeken" value="' + esc(filter.zoek) + '"></div>' +
      '<button type="button" class="knop knop--primair" data-nieuw>Nieuw traject</button></div></div>' +
      '<div class="filters"><div class="keuze" data-weergave></div>' +
      '<div class="filters__rechts"><select class="kiezer" data-behandelaar aria-label="Behandelaar"></select></div></div>' +
      '<div data-vlak></div>' +
      '<div class="dropbalk" hidden><div class="dropzone" data-drop="later">' + ui.icoon('klok') + 'Later opnieuw</div>' +
      '<div class="dropzone dropzone--verloren" data-drop="verloren">' + ui.icoon('sluit') + 'Verloren</div></div>';
    var vlak = el.querySelector('[data-vlak]'), balk = el.querySelector('.dropbalk');

    el.querySelector('[data-nieuw]').addEventListener('click', function () { CRM.open.nieuwTraject({}); });
    el.querySelector('.filters').addEventListener('click', function (e) {
      var w = e.target.closest('[data-w]');
      if (!w) return;
      weergave = w.dataset.w; toon = 60; vlak.scrollTop = 0;
      teken();
    });
    el.querySelector('[data-behandelaar]').addEventListener('change', function (e) { filter.behandelaar = e.target.value; teken(); });
    el.querySelector('.zoekveld input').addEventListener('input', function (e) { filter.zoek = e.target.value.trim().toLowerCase(); teken(); });

    vlak.addEventListener('click', function (e) {
      var rij = e.target.closest('[data-id]');
      if (e.target.closest('[data-meer]')) { toon += 60; teken(); return; }
      if (!rij) return;
      var t = S.vind('trajecten', rij.dataset.id);
      if (!t) return;
      var temp = e.target.closest('[data-temp]');
      if (temp) {
        ui.menu(temp, CRM.TEMPERATUREN.map(function (naam) {
          return { html: ui.temp(naam), doe: function () { t.temperatuur = naam; S.bewaar('trajecten', t); } };
        }));
      } else if (e.target.closest('[data-heropen]')) {
        CRM.traject.heropen(t);
        ui.toast(bedrijfsnaam(t) + ' staat weer op het bord.');
      } else CRM.open.traject(t.id);
    });
    vlak.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.classList.contains('tkaart')) CRM.open.traject(e.target.dataset.id);
    });

    /* Slepen */
    function markeer(doel) {
      el.querySelectorAll('.is-doel').forEach(function (x) { if (x !== doel) x.classList.remove('is-doel'); });
      if (doel) doel.classList.add('is-doel');
    }
    function klaar() {
      gesleept = null; balk.hidden = true; markeer(null);
      el.querySelectorAll('.is-gesleept').forEach(function (x) { x.classList.remove('is-gesleept'); });
    }
    vlak.addEventListener('dragstart', function (e) {
      var k = e.target.closest && e.target.closest('.tkaart');
      if (!k) return;
      gesleept = k.dataset.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', gesleept);
      /* Een tel later, anders neemt de browser de vervaagde kaart als sleepbeeld */
      setTimeout(function () { if (gesleept) { k.classList.add('is-gesleept'); balk.hidden = false; } }, 0);
    });
    vlak.addEventListener('dragend', klaar);
    vlak.addEventListener('dragover', function (e) {
      var kol = gesleept && e.target.closest('.kolom');
      if (!kol) { markeer(null); return; }
      e.preventDefault(); e.dataTransfer.dropEffect = 'move'; markeer(kol);
    });
    vlak.addEventListener('drop', function (e) {
      var kol = gesleept && e.target.closest('.kolom');
      if (!kol) return;
      e.preventDefault();
      var id = gesleept, fase = kol.dataset.fase;
      klaar();
      CRM.open.fase(id, fase);
    });
    balk.addEventListener('dragover', function (e) {
      var zone = gesleept && e.target.closest('.dropzone');
      if (!zone) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'move'; markeer(zone);
    });
    balk.addEventListener('dragleave', function () { markeer(null); });
    balk.addEventListener('drop', function (e) {
      var zone = gesleept && e.target.closest('.dropzone');
      if (!zone) return;
      e.preventDefault();
      var id = gesleept, wat = zone.dataset.drop;
      klaar();
      CRM.open[wat](id);
    });
    teken();
  }

  /* ---------- Verplaatsen, met de vragen die bij een fase horen ---------- */
  function veld(label, html, breed) {
    return '<label class="veld' + (breed ? ' breed' : '') + '"><span class="veld__label">' + label + '</span>' + html + '</label>';
  }
  /* Eerstvolgende werkdag vanaf morgen */
  function werkdag() {
    var d = D.plus(D.vandaag(), 1);
    while ([0, 6].indexOf(D.naarDatum(d).getDay()) >= 0) d = D.plus(d, 1);
    return d;
  }
  /* Voert doe() uit; de toast biedt aan om alles terug te zetten zoals het was */
  function metOngedaan(t, tekst, doe) { return CRM.metOngedaan(tekst, doe); }
  function verplaats(t, fase, extra, daarna) {
    metOngedaan(t, bedrijfsnaam(t) + ' staat in ' + CRM.fase(fase).naam.toLowerCase() + '.', function () {
      if (t.status !== 'open') CRM.traject.heropen(t);
      /* Rechtstreeks naar afgeleverd: de order telt dan ook mee in de funnel */
      if (fase === 'afgeleverd' && !CRM.traject.bereikt(t, 'order')) CRM.traject.zetFase(t, 'order');
      CRM.traject.zetFase(t, fase, extra);
      if (daarna) daarna();
    });
  }

  function vraagAfspraak(t) {
    ui.dialoog({
      titel: 'Afspraak met ' + bedrijfsnaam(t),
      inhoud: '<div class="velden">' + veld('Datum', '<input type="date" name="datum" value="' + werkdag() + '">') +
        veld('Soort', '<select name="soort">' + ui.opties(CRM.AFSPRAAKSOORTEN) + '</select>') + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet in afspraak', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          if (!w.datum) return false;
          verplaats(t, 'afspraak', null, function () {
            CRM.herinnering.nieuw({ soort: 'Afspraak', datum: w.datum, tekst: w.soort, trajectId: t.id });
          });
        }
      }]
    });
  }

  function vraagOrder(t) {
    function lijst(xs) { return xs.map(function (m) { return '<option value="' + esc(m) + '">'; }).join(''); }
    function modellen(merk) { return lijst(CRM.MODELLEN[merk] || Object.keys(CRM.MODELLEN).reduce(function (a, k) { return a.concat(CRM.MODELLEN[k]); }, [])); }
    var h = ui.dialoog({
      titel: 'Order ' + bedrijfsnaam(t),
      inhoud: '<div class="velden">' +
        veld('Merk', '<input name="merk" list="kb-merken" autocomplete="off" value="' + esc(t.merk || '') + '"><datalist id="kb-merken">' + lijst(CRM.MERKEN) + '</datalist>') +
        veld('Model', '<input name="model" list="kb-modellen" value="' + esc(t.model || '') + '"><datalist id="kb-modellen">' + modellen(t.merk) + '</datalist>') +
        veld("Aantal auto's", '<input type="number" name="aantal" min="1" value="' + (t.aantal || 1) + '">') +
        veld('Financiering', '<select name="financiering">' + ui.opties(CRM.FINANCIERING, t.financiering) + '</select>') +
        veld('Verwachte aflevering', '<input type="date" name="verwachteAflevering" value="' + (t.verwachteAflevering || '') + '">', true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet in order', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d), merk = d.querySelector('[name=merk]');
          if (!w.merk && !w.model) { merk.focus(); return false; }
          var regels = CRM.regels(t);
          /* Eén auto: het formulier is leidend. Meer modellen: die blijven staan, het aantal telt op. */
          if (regels.length < 2) CRM.zetRegels(t, [{ merk: w.merk, model: w.model, aantal: Math.max(1, w.aantal || 1) }]);
          verplaats(t, 'order', { financiering: w.financiering, verwachteAflevering: w.verwachteAflevering || null });
        }
      }]
    });
    h.el.querySelector('[name=merk]').addEventListener('change', function (e) {
      h.el.querySelector('#kb-modellen').innerHTML = modellen(e.target.value);
    });
  }

  function vraagAflevering(t) {
    var lease = /lease/i.test(t.financiering || '');
    ui.dialoog({
      titel: 'Afgeleverd bij ' + bedrijfsnaam(t),
      inhoud: '<div class="velden">' +
        veld('Afleverdatum', '<input type="date" name="afleverdatum" value="' + D.vandaag() + '">') +
        veld('Contact opnemen na', '<select name="na">' + ui.opties([{ id: 1, naam: '1 maand' }, { id: 3, naam: '3 maanden' }, { id: 6, naam: '6 maanden' }, { id: 0, naam: 'Niet inplannen' }], 3) + '</select>') +
        (lease ? veld('Looptijd in maanden', '<input type="number" name="looptijd" min="1" value="' + (t.looptijd || 48) + '">') +
          '<label class="vink breed"><input type="checkbox" name="vervanging" checked>Herinnering 6 maanden voor het einde van het contract</label>' : '') + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet op afgeleverd', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d), na = Number(w.na);
          if (!w.afleverdatum) return false;
          var extra = { afleverdatum: w.afleverdatum };
          if (w.looptijd) extra.looptijd = w.looptijd;
          verplaats(t, 'afgeleverd', extra, function () {
            if (na) CRM.herinnering.nieuw({ soort: 'Na aflevering', datum: D.plusMaanden(w.afleverdatum, na), tekst: 'Bellen: hoe bevalt de auto?', trajectId: t.id });
            if (w.vervanging && w.looptijd > 6) {
              var einde = D.plusMaanden(w.afleverdatum, w.looptijd);
              CRM.herinnering.nieuw({
                soort: 'Vervanging', datum: D.plusMaanden(einde, -6), trajectId: t.id,
                tekst: 'Vervanging bespreken, contract loopt tot ' + D.MAANDEN[D.maand(einde)] + ' ' + D.jaar(einde)
              });
            }
          });
        }
      }]
    });
  }

  CRM.open.fase = function (trajectId, faseId) {
    var t = S.vind('trajecten', trajectId);
    if (!t || !CRM.fase(faseId) || (t.fase === faseId && t.status === 'open')) return;
    if (faseId === 'afspraak') vraagAfspraak(t);
    else if (faseId === 'order') vraagOrder(t);
    else if (faseId === 'afgeleverd') vraagAflevering(t);
    else verplaats(t, faseId);
  };

  CRM.open.verloren = function (trajectId) {
    var t = S.vind('trajecten', trajectId);
    if (!t) return;
    ui.dialoog({
      titel: bedrijfsnaam(t) + ' verloren',
      inhoud: '<div class="velden">' + veld('Reden', '<select name="reden">' + ui.opties(CRM.VERLIESREDENEN) + '</select>', true) +
        veld('Toelichting', '<textarea name="toelichting"></textarea>', true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet op verloren', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          metOngedaan(t, bedrijfsnaam(t) + ' staat op verloren.', function () { CRM.traject.verlies(t, w.reden, w.toelichting); });
        }
      }]
    });
  };

  CRM.open.later = function (trajectId) {
    var t = S.vind('trajecten', trajectId);
    if (!t) return;
    var snel = [[3, '3 maanden'], [6, '6 maanden'], [12, '1 jaar'], [24, '2 jaar']];
    var h = ui.dialoog({
      titel: bedrijfsnaam(t) + ' later opnieuw',
      inhoud: '<div class="velden"><div class="veld breed"><span class="veld__label">Opnieuw contact over</span><div class="keuze">' +
        snel.map(function (s) { return '<button type="button" data-maanden="' + s[0] + '"' + (s[0] === 6 ? ' class="is-actief"' : '') + '>' + s[1] + '</button>'; }).join('') + '</div></div>' +
        veld('Datum', '<input type="date" name="datum" value="' + D.plusMaanden(D.vandaag(), 6) + '">', true) +
        veld('Waarover', '<input name="tekst" placeholder="Leasecontract loopt tot maart 2028">', true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet op later', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          if (!w.datum) return false;
          metOngedaan(t, function () {
            return t.status === 'open'
              ? bedrijfsnaam(t) + ' blijft op het bord, actie op ' + D.lang(w.datum) + '.'
              : bedrijfsnaam(t) + ' komt terug op ' + D.lang(w.datum) + '.';
          }, function () { CRM.traject.parkeer(t, w.datum, w.tekst); });
        }
      }]
    });
    var datum = h.el.querySelector('[name=datum]');
    h.el.querySelector('.keuze').addEventListener('click', function (e) {
      var k = e.target.closest('[data-maanden]');
      if (!k) return;
      datum.value = D.plusMaanden(D.vandaag(), Number(k.dataset.maanden));
      h.el.querySelectorAll('.keuze button').forEach(function (x) { x.classList.toggle('is-actief', x === k); });
    });
    datum.addEventListener('input', function () { h.el.querySelectorAll('.keuze button').forEach(function (x) { x.classList.remove('is-actief'); }); });
  };

  CRM.registreer('trajecten', { render: render, ververs: teken, klasse: 'pagina--bord' });
})();
