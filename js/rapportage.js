/* CRM zakelijk, rapportage: de funnel uit Ruurts vrijdag-Excel, uitgerekend uit wat er in het CRM
   gebeurt. Bovenaan staat de rekenlaag (CRM.rapport), los van de weergave en apart te testen.
   De telregels staan in docs/bouwregels.md onder "Zo tellen we de funnel".

   Keuzes binnen die regels:
   - Een fase "bereiken" betekent die fase of een latere voor het eerst in de historie. Een traject
     dat van afspraak direct naar order springt, telt dus ook als offerte (op dezelfde dag).
   - Een activiteit zonder traject telt voor wie hem vastlegde (door).
   - Lopend op dag X: offerte bereikt op of voor X, order niet, en niet gesloten op of voor X. */
(function () {
  'use strict';

  var CRM = window.CRM, D = CRM.datum, ui = CRM.ui, esc = ui.esc;
  var GROEPEN = CRM.MERKGROEPEN;
  var STREEP = '–';

  /* ======================================================================
     Rekenlaag
     ====================================================================== */

  function opDatum(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }
  function aantalVan(t) { var n = Math.round(Number(t.aantal)); return isFinite(n) && n > 0 ? n : 1; }

  /* Eén index per render: alle gebeurtenissen met datum, bedrijf, behandelaar, merkgroep en aantal,
     gesorteerd op datum zodat een periode met twee binaire zoekacties te vinden is. */
  function bouwIndex() {
    var trajecten = CRM.store.alle('trajecten') || [];
    var activiteiten = CRM.store.alle('activiteiten') || [];
    var herinneringen = CRM.store.alle('herinneringen') || [];
    var echt = {};
    CRM.ACTIVITEITEN.forEach(function (a) { echt[a.soort] = !!a.echt; });
    var iOfferte = CRM.faseIndex('offerte'), iOrder = CRM.faseIndex('order');
    var faseNr = {};
    CRM.FASEN.forEach(function (f, i) { faseNr[f.id] = i; });

    var idx = { leads: [], afspraken: [], offertes: [], orders: [], afgeleverd: [], dossiers: [], eerste: null };
    var perId = {};

    trajecten.forEach(function (t) {
      perId[t.id] = t;
      var b = t.bedrijfId || 't:' + t.id, h = t.behandelaar, g = CRM.merkgroep(t.merk), n = aantalVan(t);
      var offerte = null, order = null;
      (t.historie || []).forEach(function (r) {
        if (!r || !r.datum) return;
        /* eerste regel is het nieuwe traject, de rest zijn fasewissels: allebei een lead */
        idx.leads.push({ d: r.datum, b: b, h: h, e: false });
        var i = faseNr[r.fase];
        if (i >= iOfferte && (!offerte || r.datum < offerte)) offerte = r.datum;
        if (i >= iOrder && (!order || r.datum < order)) order = r.datum;
      });
      if (offerte) {
        idx.offertes.push({ d: offerte, h: h, g: g });
        idx.dossiers.push({ van: offerte, order: order, dicht: t.status === 'open' ? null : (t.geslotenOp || offerte), h: h, g: g });
      }
      if (order) idx.orders.push({ d: order, h: h, g: g, n: n });
      if (t.afleverdatum) idx.afgeleverd.push({ d: t.afleverdatum, h: h, g: g, n: n });
    });

    activiteiten.forEach(function (a) {
      if (!a.datum) return;
      var t = a.trajectId ? perId[a.trajectId] : null;
      var b = a.bedrijfId || (t && t.bedrijfId) || (a.trajectId ? 't:' + a.trajectId : null);
      if (!b) return;
      idx.leads.push({ d: a.datum, b: b, h: t ? t.behandelaar : a.door, e: echt[a.soort] === true });
    });

    herinneringen.forEach(function (h) {
      if (h.soort === 'Afspraak' && h.datum) idx.afspraken.push({ d: h.datum, h: h.voor });
    });

    ['leads', 'afspraken', 'offertes', 'orders', 'afgeleverd'].forEach(function (k) { idx[k].sort(opDatum); });
    var eerste = [idx.leads[0], idx.afspraken[0]].filter(Boolean).map(function (x) { return x.d; }).sort()[0];
    idx.eerste = eerste || null;
    return idx;
  }

  /* Eerste positie met datum >= d, en eerste positie met datum > d */
  function vanaf(lijst, d) { var lo = 0, hi = lijst.length; while (lo < hi) { var m = (lo + hi) >> 1; if (lijst[m].d < d) lo = m + 1; else hi = m; } return lo; }
  function voorbij(lijst, d) { var lo = 0, hi = lijst.length; while (lo < hi) { var m = (lo + hi) >> 1; if (lijst[m].d <= d) lo = m + 1; else hi = m; } return lo; }
  function perGroep() { return { Toyota: 0, BYD: 0, Overig: 0, totaal: 0 }; }

  /* van en tot zijn 'JJJJ-MM-DD', tot telt mee. beh leeg = iedereen. */
  function tel(idx, van, tot, beh, metLopend) {
    var r = { leads: 0, contacten: 0, afspraken: 0, offertes: perGroep(), orders: perGroep(), afgeleverd: perGroep(), lopend: perGroep() };
    var lijst, i, j, x;

    lijst = idx.leads;
    var leads = new Set(), contacten = new Set();
    for (i = vanaf(lijst, van), j = voorbij(lijst, tot); i < j; i++) {
      x = lijst[i];
      if (beh && x.h !== beh) continue;
      leads.add(x.b);
      if (x.e) contacten.add(x.b);
    }
    r.leads = leads.size; r.contacten = contacten.size;

    lijst = idx.afspraken;
    for (i = vanaf(lijst, van), j = voorbij(lijst, tot); i < j; i++) if (!beh || lijst[i].h === beh) r.afspraken++;

    [['offertes', false], ['orders', true], ['afgeleverd', true]].forEach(function (s) {
      var l = idx[s[0]], uit = r[s[0]];
      for (var a = vanaf(l, van), b = voorbij(l, tot); a < b; a++) {
        var y = l[a];
        if (beh && y.h !== beh) continue;
        var n = s[1] ? y.n : 1;
        uit[y.g] += n; uit.totaal += n;
      }
    });

    if (metLopend) {
      idx.dossiers.forEach(function (o) {
        if (beh && o.h !== beh) return;
        if (o.van > tot || (o.order && o.order <= tot) || (o.dicht && o.dicht <= tot)) return;
        r.lopend[o.g]++; r.lopend.totaal++;
      });
    }
    return r;
  }

  function deel(a, b) { return b ? a / b : null; }
  var CONVERSIES = [
    { id: 'leadContact', naam: 'Lead naar contact' },
    { id: 'contactAfspraak', naam: 'Contact naar afspraak' },
    { id: 'afspraakOfferte', naam: 'Afspraak naar offerte' },
    { id: 'offerteOrder', naam: 'Offerte naar order' },
    { id: 'leadOrder', naam: 'Lead naar order' }
  ];
  /* groep: 'Toyota', 'BYD', 'Overig' of 'totaal'. Leads, contacten en afspraken zijn altijd alle merken. */
  function conversies(f, groep) {
    var g = groep || 'totaal';
    return {
      leadContact: deel(f.contacten, f.leads),
      contactAfspraak: deel(f.afspraken, f.contacten),
      afspraakOfferte: deel(f.offertes[g], f.afspraken),
      offerteOrder: deel(f.orders[g], f.offertes[g]),
      leadOrder: deel(f.orders[g], f.leads)
    };
  }

  CRM.rapport = {
    index: bouwIndex,
    /* idx mag je meegeven om binnen één render niet opnieuw te indexeren */
    funnel: function (van, tot, behandelaarId, idx) { return tel(idx || bouwIndex(), van, tot, behandelaarId || null, true); },
    conversies: conversies,
    CONVERSIES: CONVERSIES
  };

  /* ======================================================================
     Opmaak van getallen en datums
     ====================================================================== */

  function pct(x) { return x == null || !isFinite(x) ? STREEP : Math.round(x * 100) + '%'; }
  function dagMaand(s) { var d = D.naarDatum(s); return d.getDate() + ' ' + D.MAANDEN_KORT[d.getMonth()]; }
  function hoofdletter(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function laatsteDag(jaar, maand) { return D.plus(D.plusMaanden(jaar + '-' + String(maand + 1).padStart(2, '0') + '-01', 1), -1); }
  /* Dezelfde dag een ander jaar; 29 februari wordt 28 februari */
  function zelfdeDag(jaar, mmdd) {
    var s = jaar + '-' + mmdd;
    return mmdd === '02-29' && laatsteDag(jaar, 1).slice(8) === '28' ? jaar + '-02-28' : s;
  }
  function dagenInJaar(jaar) { return D.verschil(jaar + '-12-31', jaar + '-01-01') + 1; }
  function kleinste(a, b) { return a < b ? a : b; }

  /* ======================================================================
     Weergave, volgens het DS-scherm SchermRapportage
     ====================================================================== */

  var PERIODES = [['week', 'Week'], ['maand', 'Maand'], ['jaar', 'Jaar'], ['toyota', 'Toyota-funnel'], ['markt', 'Marktbereik']];
  var NAAR = [['leadContact', 'naar contact'], ['contactAfspraak', 'naar afspraak'], ['afspraakOfferte', 'naar offerte'], ['offerteOrder', 'naar order']];
  var AUTOS = '<span style="font-size:15px;font-weight:500;color:var(--ink-2)">';

  var staat = { tab: 'week', week: null, maand: null, jaar: null, beh: '' };
  var houder = null, tipNr = 0;

  function huidigeWeek() { return D.maandag(D.vandaag()); }
  function huidigeMaand() { return D.vandaag().slice(0, 8) + '01'; }
  function huidigJaar() { return D.jaar(D.vandaag()); }
  function perWeek() { return staat.tab === 'week' || staat.tab === 'toyota'; }
  function perJaar() { return staat.tab === 'jaar' || staat.tab === 'markt'; }

  /* De gekozen periode, de periode ervoor en de peildag (einde periode, nooit na vandaag).
     Week tegen de hele vorige week, zoals het vrijdagoverzicht. Maand en jaar die nog lopen,
     tegen de vorige periode tot dezelfde dag. */
  function periode() {
    var nu = D.vandaag(), p = {};
    if (staat.tab === 'maand') {
      var j = D.jaar(staat.maand), m = D.maand(staat.maand), eind = laatsteDag(j, m), loopt = eind > nu;
      p.van = staat.maand; p.tot = loopt ? nu : eind;
      p.vVan = D.plusMaanden(staat.maand, -1);
      var vEind = D.plus(staat.maand, -1);
      p.vTot = loopt ? kleinste(vEind, p.vVan.slice(0, 8) + nu.slice(8)) : vEind;
      p.vorige = loopt ? 'Vorige maand tot en met ' + dagMaand(p.vTot) : 'Vorige maand';
      p.peil = p.tot;
    } else if (perJaar()) {
      var vj = staat.jaar - 1, jEind = staat.jaar + '-12-31', jLoopt = jEind > nu;
      p.van = staat.jaar + '-01-01'; p.tot = jLoopt ? nu : jEind;
      p.vVan = vj + '-01-01'; p.vTot = jLoopt ? zelfdeDag(vj, nu.slice(5)) : vj + '-12-31';
      p.vorige = jLoopt ? vj + ' tot en met ' + dagMaand(p.vTot) : String(vj);
      p.peil = p.tot;
    } else {
      p.van = staat.week; p.tot = D.plus(staat.week, 6);
      p.vVan = D.plus(staat.week, -7); p.vTot = D.plus(staat.week, -1);
      p.vorige = 'Vorige week';
      p.peil = kleinste(p.tot, nu);
    }
    return p;
  }

  /* Trend volgens het DS: kleur en pijl alleen bij een verschil, de vergelijking in een tip */
  function trend(verschil, tekst, tip, maat) {
    var soort = verschil > 0 ? 'good' : verschil < 0 ? 'bad' : 'flat';
    var icoon = ui.icoon(verschil > 0 ? 'trend-up' : verschil < 0 ? 'trend-down' : 'minus', false, maat || 18);
    if (!tip) return '<span class="adg-trend adg-trend--' + soort + '">' + icoon + esc(tekst) + '</span>';
    var id = 'rap-tip-' + (++tipNr);
    return '<span class="adg-tip"><span class="adg-trend adg-trend--' + soort + '" tabindex="0" aria-describedby="' + id + '">' + icoon + esc(tekst) +
      '</span><span class="adg-tip__bubble" role="tooltip" id="' + id + '">' + esc(tip) + '</span></span>';
  }
  /* Procentueel verschil; afgerond 0% is gelijk. Was het eerst 0, dan het aantal erbij. */
  function trendRelatief(nu, toen, tip, maat) {
    if (!toen) return nu ? trend(1, '+' + nu, tip, maat) : trend(0, '0%', tip, maat);
    var p = Math.round(Math.abs(nu - toen) / toen * 100);
    return trend(p ? nu - toen : 0, p + '%', tip, maat);
  }

  function knopIcoon(icoon, label, attr, uit, stijl) {
    return '<button type="button" class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm" aria-label="' + esc(label) + '" title="' + esc(label) + '" ' + attr +
      (stijl ? ' style="' + stijl + '"' : '') +
      (uit ? ' disabled' : '') + '>' + ui.icoon(icoon, false, 18) + '</button>';
  }

  /* ---------- Kop: titel, periode en de twee schakelaars ---------- */
  function kop(idx) {
    var eerste = idx.eerste, pil, titel = '', vorigUit, volgendUit, eenheid;
    if (perWeek()) {
      var wj = D.weekjaar(staat.week);
      pil = 'Week ' + D.week(staat.week) + (wj !== huidigJaar() ? ' ' + wj : '');
      titel = dagMaand(staat.week) + ' t/m ' + dagMaand(D.plus(staat.week, 6));
      vorigUit = !eerste || staat.week <= D.maandag(eerste);
      volgendUit = staat.week >= huidigeWeek();
      eenheid = ['Vorige week', 'Volgende week'];
    } else if (staat.tab === 'maand') {
      var j = D.jaar(staat.maand);
      pil = hoofdletter(D.MAANDEN[D.maand(staat.maand)]) + (j !== huidigJaar() ? ' ' + j : '');
      vorigUit = !eerste || staat.maand <= eerste.slice(0, 8) + '01';
      volgendUit = staat.maand >= huidigeMaand();
      eenheid = ['Vorige maand', 'Volgende maand'];
    } else {
      pil = String(staat.jaar);
      vorigUit = !eerste || staat.jaar <= D.jaar(eerste);
      volgendUit = staat.jaar >= huidigJaar();
      eenheid = ['Vorig jaar', 'Volgend jaar'];
    }
    var behandelaars = [['', 'Iedereen']].concat(CRM.BEHANDELAARS.map(function (b) { return [b.id, b.kort]; }));
    return '<div class="adg-page__head"><div class="adg-row" style="gap:12px"><h1 class="adg-page__title">Rapportage</h1>' +
      '<div class="adg-row" style="gap:4px">' + knopIcoon('chevron-left', eenheid[0], 'data-stap="-1"', vorigUit) +
      '<span class="adg-pill"' + (titel ? ' title="' + esc(titel) + '"' : '') + '>' + ui.icoon('calendar', true) + esc(pil) + '</span>' +
      knopIcoon('chevron-right', eenheid[1], 'data-stap="1"', volgendUit) + '</div></div>' +
      '<div class="adg-row">' + ui.segment('Periode', PERIODES, staat.tab, 'data-rol="periode"') +
      ui.segment('Behandelaar', behandelaars, staat.beh, 'data-rol="beh"') + '</div></div>';
  }

  /* ---------- Zes tegels: deze periode tegen de vorige ---------- */
  function tegel(label, waarde, voet) {
    return '<div class="adg-card adg-stat"><span class="adg-stat__label">' + esc(label) + '</span><span class="adg-stat__value">' + waarde + '</span>' +
      (voet ? '<span class="adg-stat__foot">' + voet + '</span>' : '') + '</div>';
  }
  function statgrid(min, html) {
    return '<div class="adg-statgrid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,' + min + 'px),1fr))">' + html + '</div>';
  }

  function tegels(idx, p) {
    var beh = staat.beh || null, f = tel(idx, p.van, p.tot, beh, true), v = tel(idx, p.vVan, p.vTot, beh, true);
    var rij = [
      ['Leads', f.leads, v.leads], ['Contacten', f.contacten, v.contacten], ['Afspraken', f.afspraken, v.afspraken],
      ['Offertes', f.offertes.totaal, v.offertes.totaal], ['Orders', f.orders.totaal, v.orders.totaal, true],
      ['Lopende dossiers', f.lopend.totaal, v.lopend.totaal]
    ];
    return statgrid(170, rij.map(function (r) {
      var waarde = r[3] ? r[1] + ' ' + AUTOS + (r[1] === 1 ? 'auto' : "auto's") + '</span>' : String(r[1]);
      return tegel(r[0], waarde, trendRelatief(r[1], r[2], p.vorige + ': ' + (r[3] ? CRM.autos(r[2]) : r[2]) + '.'));
    }).join(''));
  }

  /* ---------- Funnel van het jaar tot de peildag ---------- */
  function funnel(jaar, fj, fv) {
    var stappen = [['Leads', fj.leads], ['Contacten', fj.contacten], ['Afspraken', fj.afspraken], ['Offertes', fj.offertes.totaal], ['Orders', fj.orders.totaal]];
    var c = conversies(fj, 'totaal'), cv = conversies(fv, 'totaal'), id = 'rap-tip-' + (++tipNr);
    var rijen = stappen.map(function (s, i) {
      var breed = fj.leads ? Math.min(100, s[1] / fj.leads * 100) : 0, conv = '';
      if (i) {
        var k = NAAR[i - 1][0], nu = c[k], toen = cv[k], tr = '';
        if (nu != null && toen != null) {
          var pt = Math.round(nu * 100) - Math.round(toen * 100);
          tr = ' ' + trend(pt, Math.abs(pt) + '%', (jaar - 1) + ': ' + pct(toen) + '.', 16);
        }
        conv = '<li class="adg-funnel__conv"><strong>' + pct(nu) + '</strong> ' + NAAR[i - 1][1] + tr + '</li>';
      }
      return conv + '<li class="adg-funnel__row"><span class="adg-funnel__label">' + s[0] + '</span><span class="adg-funnel__bar" style="width:' +
        Math.round(breed * 10) / 10 + '%"></span><span class="adg-funnel__value">' + s[1] + '</span></li>';
    }).join('');
    return '<section class="adg-card" aria-labelledby="rap-funnel"><div class="adg-card__head"><h2 class="adg-card__title" id="rap-funnel">Funnel ' + jaar + '</h2>' +
      '<span class="adg-tip"><button class="adg-tip__trigger" type="button" aria-label="Hoe telt dit" aria-describedby="' + id + '">' + ui.icoon('help', false, 18) + '</button>' +
      '<span class="adg-tip__bubble" role="tooltip" id="' + id + '">Leads en contacten tellen bedrijven, offertes trajecten en orders auto\'s.</span></span></div>' +
      '<ol class="adg-funnel">' + rijen + '</ol></section>';
  }

  /* ---------- Jaardoel per merkgroep ---------- */
  function doelVan(doelen, g) { var d = Number(doelen[g]); return doelen[g] != null && doelen[g] !== '' && isFinite(d) ? d : null; }
  function tolerantie() {
    var t = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--target-tolerance'));
    return isFinite(t) ? t / 100 : undefined;
  }

  function jaardoel(jaar, peil, fj) {
    if (staat.beh) return '';
    var doelen = (CRM.store.doelen() || {})[jaar] || {};
    var fractie = Math.min(1, (D.verschil(peil, jaar + '-01-01') + 1) / dagenInJaar(jaar)), tol = tolerantie();
    var balken = GROEPEN.filter(function (g) { return doelVan(doelen, g); }).map(function (g) {
      var doel = doelVan(doelen, g), echt = fj.orders[g], verwacht = Math.round(doel * fractie);
      var st = ADGApps.targetState(echt, doel, fractie, tol), tekst, icoon;
      if (echt >= doel) { st = 'good'; tekst = 'Doel gehaald'; icoon = 'check-circle'; }
      else if (st === 'good') { tekst = 'Ligt op schema'; icoon = 'check-circle'; }
      else {
        tekst = fractie >= 1 ? CRM.autos(doel - echt) + ' onder het doel' : 'Loopt ' + CRM.autos(verwacht - echt) + ' achter';
        icoon = st === 'far' ? 'alert' : 'clock';
      }
      return '<div class="adg-target adg-target--' + st + '"><div class="adg-target__head"><span class="adg-target__name">' + esc(g) + '</span>' +
        '<span class="adg-target__nums"><strong>' + echt + '</strong> van ' + CRM.autos(doel) + '</span></div>' +
        '<div class="adg-target__track" role="img" aria-label="' + echt + ' van ' + doel + ', verwacht ' + verwacht + '">' +
        '<span class="adg-target__fill" style="width:' + Math.round(Math.min(100, echt / doel * 100)) + '%"></span>' +
        '<span class="adg-target__mark" style="left:' + Math.round(fractie * 100) + '%"></span></div>' +
        '<span class="adg-target__state">' + ui.icoon(icoon, true) + esc(tekst) + '</span></div>';
    }).join('');
    return '<section class="adg-card adg-stack" style="gap:24px" aria-labelledby="rap-doel"><div class="adg-card__head" style="margin-bottom:0">' +
      '<h2 class="adg-card__title" id="rap-doel">Jaardoel per merkgroep</h2>' + knopIcoon('edit', 'Jaardoel aanpassen', 'data-actie="doelen"', false, 'margin:-6px 0') + '</div>' +
      (balken || '<p>Nog geen jaardoel voor ' + jaar + '.</p>') + '</section>';
  }

  function doelDialoog() {
    var nu = huidigJaar(), basis = D.jaar(periode().peil), jaren = basis === nu ? [nu, nu + 1] : [basis];
    var velden = function (jaar) {
      var doelen = (CRM.store.doelen() || {})[jaar] || {};
      return GROEPEN.map(function (g) {
        var d = doelVan(doelen, g);
        return '<div class="adg-field"><label class="adg-label" for="rap-doel-' + g + '">' + esc(g) + '</label>' +
          '<input class="adg-input" type="number" min="0" step="1" inputmode="numeric" id="rap-doel-' + g + '" name="' + g + '" value="' + (d != null ? d : '') + '"></div>';
      }).join('');
    };
    var keuze = jaren.length > 1
      ? '<div class="adg-field"><label class="adg-label" for="rap-doel-jaar">Jaar</label><select class="adg-select" id="rap-doel-jaar">' + ui.opties(jaren, basis) + '</select></div>'
      : '';
    var d = ui.dialoog({
      titel: 'Jaardoel in auto\'s',
      inhoud: '<div class="adg-stack">' + keuze + '<div class="adg-fieldgrid" data-velden>' + velden(basis) + '</div></div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Opslaan', soort: 'primair', doe: function (el) {
          var jaar = jaren.length > 1 ? Number(el.querySelector('#rap-doel-jaar').value) : basis;
          var oud = (CRM.store.doelen() || {})[jaar] || {}, w = ui.waarden(el.querySelector('[data-velden]'));
          GROEPEN.forEach(function (g) {
            var waarde = w[g] == null || !isFinite(w[g]) ? null : Math.max(0, Math.round(w[g]));
            if (doelVan(oud, g) !== waarde) CRM.store.zetDoel(jaar, g, waarde);
          });
        }
      }]
    });
    var sel = d.el.querySelector('#rap-doel-jaar');
    if (sel) sel.addEventListener('change', function () { d.el.querySelector('[data-velden]').innerHTML = velden(Number(sel.value)); });
  }

  /* ---------- Jaar op jaar ---------- */
  function jaarOpJaar(jaar, kopTekst, fj, fv) {
    var rijen = [['Leads', fj.leads, fv.leads], ['Afspraken', fj.afspraken, fv.afspraken], ['Offertes', fj.offertes.totaal, fv.offertes.totaal], ["Orders (auto's)", fj.orders.totaal, fv.orders.totaal]];
    return '<section class="adg-card" aria-labelledby="rap-jj"><h2 class="adg-card__title" id="rap-jj" style="margin-bottom:12px">Jaar op jaar</h2><div style="overflow-x:auto">' +
      '<table class="rap-table"><thead><tr><th scope="col">' + esc(kopTekst) + '</th><th scope="col">' + jaar + '</th><th scope="col">' + (jaar - 1) + '</th><th scope="col">Verschil</th></tr></thead><tbody>' +
      rijen.map(function (r) {
        return '<tr><th scope="row">' + esc(r[0]) + '</th><td class="adg-num">' + r[1] + '</td><td class="adg-num">' + r[2] + '</td><td>' +
          (r[2] ? trendRelatief(r[1], r[2], null, 16) : STREEP) + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }

  /* ---------- Week, maand en jaar ---------- */
  function overzicht(idx) {
    var p = periode(), beh = staat.beh || null, jaar = D.jaar(p.peil), vj = jaar - 1;
    var fj = tel(idx, jaar + '-01-01', p.peil, beh, false), fv = tel(idx, vj + '-01-01', zelfdeDag(vj, p.peil.slice(5)), beh, false);
    var kopTekst = perWeek() ? 'Tot en met week ' + D.week(staat.week)
      : staat.tab === 'maand' && p.peil === laatsteDag(D.jaar(staat.maand), D.maand(staat.maand)) ? 'Tot en met ' + D.MAANDEN[D.maand(staat.maand)]
      : 'Tot en met ' + dagMaand(p.peil);
    return tegels(idx, p) +
      '<div class="rap-grid">' + funnel(jaar, fj, fv) +
      '<div class="adg-stack">' + jaardoel(jaar, p.peil, fj) + jaarOpJaar(jaar, kopTekst, fj, fv) + '</div></div>';
  }

  /* ---------- Toyota-funnel: "Salesfunnel MKB" voor Toyota NL ---------- */
  function toyotaCijfers(idx) {
    var m = staat.week, zo = D.plus(m, 6), f = tel(idx, m, zo, staat.beh || null, true);
    var fasen = [['Leads', f.leads], ['Contacten', f.contacten], ['Afspraken', f.afspraken], ['Offertes', f.offertes.Toyota], ['Orders', f.orders.Toyota]];
    var rijen = fasen.map(function (x, i) {
      var vorige = i ? fasen[i - 1][1] : null;
      return [x[0], String(x[1]), i ? pct(deel(x[1], vorige)) : STREEP, i ? String(vorige - x[1]) : STREEP, pct(deel(x[1], f.leads))];
    });
    return {
      maandag: m, zondag: zo,
      kop: ['Fase', 'Aantal', 'Conversie vorige fase', 'Uitval', 'Aandeel van leads'],
      rijen: rijen,
      kern: [['Lead naar order', pct(deel(f.orders.Toyota, f.leads))], ['Offerte naar order', pct(deel(f.orders.Toyota, f.offertes.Toyota))], ['Lopende Toyota-dossiers', String(f.lopend.Toyota)]]
    };
  }

  function toyota(idx) {
    var c = toyotaCijfers(idx);
    var tabel = '<table class="rap-table"><thead><tr>' + c.kop.map(function (k) { return '<th scope="col">' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      c.rijen.map(function (r) {
        return '<tr><th scope="row">' + esc(r[0]) + '</th>' + r.slice(1).map(function (v) { return '<td class="adg-num">' + esc(v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
    return '<div class="adg-stack"><section class="adg-card" aria-labelledby="rap-toyota"><div class="adg-card__head"><h2 class="adg-card__title" id="rap-toyota">Salesfunnel MKB</h2>' +
      '<div class="adg-row" style="gap:8px">' +
      '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-actie="kopieer">' + ui.icoon('kopieer', false, 18) + 'Kopieer tabel</button>' +
      '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-actie="csv">' + ui.icoon('download', false, 18) + 'Download csv</button></div></div>' +
      '<div style="overflow-x:auto">' + tabel + '</div></section>' +
      statgrid(200, c.kern.map(function (k) { return tegel(k[0], esc(k[1])); }).join('')) + '</div>';
  }

  function toyotaExport(scheiding) {
    var c = toyotaCijfers(bouwIndex()), b = CRM.behandelaar(staat.beh);
    var regels = [['Salesfunnel MKB', 'week ' + D.week(c.maandag) + ' ' + D.weekjaar(c.maandag), D.lang(c.maandag) + ' t/m ' + D.lang(c.zondag)]];
    if (b) regels.push(['Accountmanager', b.naam]);
    regels = regels.concat([[]], [c.kop], c.rijen, [[]], c.kern);
    var veilig = function (v) {
      v = String(v);
      return scheiding === ';' && /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v.replace(/[\t\n]/g, ' ');
    };
    return { tekst: regels.map(function (r) { return r.map(veilig).join(scheiding); }).join(scheiding === ';' ? '\r\n' : '\n'), cijfers: c };
  }

  function kopieer() {
    var tekst = toyotaExport('\t').tekst;
    var klaar = function () { ui.toast('Gekopieerd'); };
    var terugval = function () {
      var t = document.createElement('textarea');
      t.value = tekst; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.left = '-9999px';
      document.body.appendChild(t); t.select();
      var gelukt = false;
      try { gelukt = document.execCommand('copy'); } catch (e) { gelukt = false; }
      t.remove();
      if (gelukt) klaar(); else ui.toast('Kopiëren lukt niet in deze browser.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tekst).then(klaar, terugval);
    else terugval();
  }

  function downloadCsv() {
    var x = toyotaExport(';'), m = x.cijfers.maandag;
    var blob = new Blob(['﻿' + x.tekst], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'salesfunnel-mkb-' + D.weekjaar(m) + '-week-' + String(D.week(m)).padStart(2, '0') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ---------- Marktbereik ----------
     Het marktbestand (MKB-hoofdkantoren met 1 tot 99 auto's in ons rayon) naast het CRM, gekoppeld op KvK.
     Gesproken: een echte activiteit in het gekozen jaar, door wie dan ook. Een gekozen accountmanager
     beperkt de markt tot zijn rayon. */
  function duizend(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  /* Onder de 10% een decimaal: 12 van 5.846 is 0,2%, geen 0% */
  function pctMarkt(x) {
    if (x == null || !isFinite(x)) return STREEP;
    return x > 0 && x < 0.1 ? String(Math.round(x * 1000) / 10).replace('.', ',') + '%' : pct(x);
  }

  function markt(idx) {
    var jaar = staat.jaar, beh = staat.beh || null;
    var opKvk = {};
    CRM.store.alle('bedrijven').forEach(function (b) { var k = CRM.kvk(b.kvk); if (k) opKvk[k] = b.id; });
    var gesproken = {}, lijst = idx.leads, eind = voorbij(lijst, jaar + '-12-31');
    for (var i = vanaf(lijst, jaar + '-01-01'); i < eind; i++) if (lijst[i].e) gesproken[lijst[i].b] = true;

    function leeg() { return { markt: 0, crm: 0, gesproken: 0, groot: 0, grootGesproken: 0 }; }
    var perKlasse = {}, perAm = {}, rayon = leeg();
    CRM.MARKT_WAGENPARK.forEach(function (k) { perKlasse[k.id] = leeg(); });
    CRM.BEHANDELAARS.forEach(function (b) { perAm[b.id] = leeg(); });
    var grootKlassen = { '10-14': 1, '15-24': 1, '25-49': 1, '50-99': 1 };

    CRM.markt.alle().forEach(function (m) {
      var id = opKvk[m.kvk], groot = !!grootKlassen[m.wagenpark], sprak = !!(id && gesproken[id]);
      var bakken = [perAm[m.accountmanager]];
      if (!beh || m.accountmanager === beh) bakken.push(perKlasse[m.wagenpark], rayon);
      bakken.forEach(function (x) {
        if (!x) return;
        x.markt++; if (id) x.crm++; if (sprak) x.gesproken++;
        if (groot) { x.groot++; if (sprak) x.grootGesproken++; }
      });
    });

    var html = statgrid(200,
      tegel('In de markt', duizend(rayon.markt), esc(duizend(rayon.groot) + " met 10 of meer auto's")) +
      tegel('In het CRM', duizend(rayon.crm), esc(pctMarkt(deel(rayon.crm, rayon.markt)) + ' van de markt')) +
      tegel('Gesproken in ' + jaar, duizend(rayon.gesproken), esc(pctMarkt(deel(rayon.gesproken, rayon.markt)) + ' van de markt')) +
      tegel("10 of meer auto's", duizend(rayon.grootGesproken) + ' ' + AUTOS + 'van ' + duizend(rayon.groot) + '</span>', esc(pctMarkt(deel(rayon.grootGesproken, rayon.groot)) + ' gesproken')));

    var cel = function (v) { return '<td class="adg-num">' + v + '</td>'; };
    var cellen = function (x) { return cel(duizend(x.markt)) + cel(duizend(x.crm)) + cel(duizend(x.gesproken)) + cel(pctMarkt(deel(x.gesproken, x.markt))); };
    var kolommen = '<th scope="col">In de markt</th><th scope="col">In het CRM</th><th scope="col">Gesproken</th><th scope="col">Bereik</th>';
    var kaart = function (id, titel, tip, tabel) {
      var tipId = 'rap-tip-' + (++tipNr);
      return '<section class="adg-card" aria-labelledby="' + id + '"><div class="adg-card__head" style="margin-bottom:12px"><h2 class="adg-card__title" id="' + id + '">' + esc(titel) + '</h2>' +
        (tip ? '<span class="adg-tip"><button class="adg-tip__trigger" type="button" aria-label="Hoe telt dit" aria-describedby="' + tipId + '">' + ui.icoon('help', false, 18) + '</button>' +
          '<span class="adg-tip__bubble" role="tooltip" id="' + tipId + '">' + esc(tip) + '</span></span>' : '') +
        '</div><div style="overflow-x:auto">' + tabel + '</div></section>';
    };

    var tabelKlasse = '<table class="rap-table"><thead><tr><th scope="col">Wagenpark</th>' + kolommen + '</tr></thead><tbody>' +
      CRM.MARKT_WAGENPARK.map(function (k) { return '<tr><th scope="row">' + esc(k.id) + ' auto\'s</th>' + cellen(perKlasse[k.id]) + '</tr>'; }).join('') +
      '<tr><th scope="row">Totaal</th>' + cellen(rayon) + '</tr></tbody></table>';

    var alleAm = leeg();
    CRM.BEHANDELAARS.forEach(function (b) { Object.keys(alleAm).forEach(function (k) { alleAm[k] += perAm[b.id][k]; }); });
    var amCellen = function (x) { return cellen(x) + cel(pctMarkt(deel(x.grootGesproken, x.groot))); };
    var tabelAm = '<table class="rap-table"><thead><tr><th scope="col">Accountmanager</th>' + kolommen + '<th scope="col">Bereik bij 10+</th></tr></thead><tbody>' +
      CRM.BEHANDELAARS.map(function (b) { return '<tr><th scope="row">' + esc(b.kort) + '</th>' + amCellen(perAm[b.id]) + '</tr>'; }).join('') +
      '<tr><th scope="row">Totaal</th>' + amCellen(alleAm) + '</tr></tbody></table>';

    var tip = 'Gesproken: bedrijven uit het marktbestand met een gesprek, mail, app of bezoek in ' + jaar + '. Pogingen tellen niet.';
    var wie = beh ? ', rayon ' + (CRM.behandelaar(beh) || { kort: beh }).kort : '';
    return html + '<div class="rap-grid">' + kaart('rap-klasse', 'Per wagenpark' + wie, tip, tabelKlasse) + kaart('rap-am', 'Per accountmanager', null, tabelAm) + '</div>';
  }

  /* ---------- Tekenen en bediening ---------- */
  function inhoud(idx) {
    if (staat.tab === 'markt') return markt(idx);
    if (staat.tab === 'toyota') return toyota(idx);
    return overzicht(idx);
  }

  function stap(n) {
    if (perWeek()) staat.week = kleinste(D.plus(staat.week, 7 * n), huidigeWeek());
    else if (staat.tab === 'maand') staat.maand = kleinste(D.plusMaanden(staat.maand, n), huidigeMaand());
    else staat.jaar = Math.min(staat.jaar + n, huidigJaar());
  }

  function teken() {
    if (!houder) return;
    var scroller = document.querySelector('.adg-main'), top = scroller ? scroller.scrollTop : 0, idx = bouwIndex();
    tipNr = 0;
    var w = document.createElement('div');
    w.className = 'rap';
    w.innerHTML = kop(idx) + inhoud(idx);
    houder.replaceChildren(w);
    w.addEventListener('click', klik);
    if (window.ADGApps) ADGApps.tooltips(w);
    if (scroller) scroller.scrollTop = top;
  }

  function klik(e) {
    var k = e.target.closest('button');
    if (!k || k.disabled) return;
    var groep = k.closest('.adg-segmented');
    if (groep) {
      var v = k.dataset.value;
      if (groep.dataset.rol === 'periode') { if (v !== staat.tab) CRM.ga('rapportage' + (v === 'week' ? '' : '/' + v)); }
      else if (groep.dataset.rol === 'beh' && v !== staat.beh) { staat.beh = v; teken(); }
      return;
    }
    if (k.dataset.stap) { stap(Number(k.dataset.stap)); teken(); return; }
    if (k.dataset.actie === 'kopieer') kopieer();
    else if (k.dataset.actie === 'csv') downloadCsv();
    else if (k.dataset.actie === 'doelen') doelDialoog();
  }

  CRM.registreer('rapportage', {
    render: function (el, route) {
      var t = route && route.delen ? route.delen[0] : '';
      staat.tab = PERIODES.some(function (x) { return x[0] === t; }) ? t : 'week';
      if (!staat.week || staat.week > huidigeWeek()) staat.week = huidigeWeek();
      if (!staat.maand || staat.maand > huidigeMaand()) staat.maand = huidigeMaand();
      if (!staat.jaar || staat.jaar > huidigJaar()) staat.jaar = huidigJaar();
      houder = el;
      teken();
    },
    /* Na een wijziging opnieuw tekenen; de scrollpositie blijft staan */
    ververs: function () { if (houder && houder.isConnected) teken(); }
  });
})();
