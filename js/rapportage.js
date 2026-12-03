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
  function plusMin(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }
  function plusMinPct(a, b) {
    if (!b) return STREEP;
    var p = Math.round((a - b) / b * 100);
    return p > 0 ? '+' + p + '%' : p < 0 ? '−' + Math.abs(p) + '%' : '0%';
  }
  function dagMaand(s) { var d = D.naarDatum(s); return d.getDate() + ' ' + D.MAANDEN_KORT[d.getMonth()]; }
  function weekLabel(maandag) {
    var zondag = D.plus(maandag, 6), wj = D.weekjaar(maandag);
    return 'week ' + D.week(maandag) + ', ' + dagMaand(maandag) + ' t/m ' + dagMaand(zondag) +
      (wj !== D.jaar(D.vandaag()) ? ' ' + wj : '');
  }
  function laatsteDag(jaar, maand) { return D.plus(D.plusMaanden(jaar + '-' + String(maand + 1).padStart(2, '0') + '-01', 1), -1); }
  /* Dezelfde dag een ander jaar; 29 februari wordt 28 februari */
  function zelfdeDag(jaar, mmdd) {
    var s = jaar + '-' + mmdd;
    return mmdd === '02-29' && laatsteDag(jaar, 1).slice(8) === '28' ? jaar + '-02-28' : s;
  }
  function dagenInJaar(jaar) { return D.verschil(jaar + '-12-31', jaar + '-01-01') + 1; }

  /* ======================================================================
     Grafieken: SVG voor de vormen (rekt mee met de kaart), HTML voor de tekst (blijft 13px)
     ====================================================================== */

  function mooiMax(max) {
    if (max <= 4) return { max: 4, stap: 1 };
    var ruw = max / 4, macht = Math.pow(10, Math.floor(Math.log10(ruw))), stap = macht;
    [1, 2, 2.5, 5, 10].some(function (f) { stap = f * macht; return stap >= ruw; });
    return { max: Math.ceil(max / stap) * stap, stap: stap };
  }

  /* waarden: getallen, labels: tekst onder elke staaf, accent: index van de staaf die opvalt */
  function staafgrafiek(waarden, labels, accent, titels) {
    var n = waarden.length, max = Math.max(1, Math.max.apply(null, waarden));
    var rects = '', toppen = '';
    waarden.forEach(function (v, i) {
      var h = v / max * 100;
      rects += '<rect x="' + (i * 10 + 2) + '" y="' + (100 - h) + '" width="6" height="' + h + '" style="fill:' + (i === accent ? 'var(--ink)' : 'var(--line-strong)') + '"><title>' + esc(titels[i]) + '</title></rect>';
      toppen += '<span class="rap-staaf__waarde" style="left:' + ((i + .5) / n * 100) + '%;bottom:calc(' + h + '% + 4px)">' + v + '</span>';
    });
    return '<div class="rap-staaf"><div class="rap-staaf__plot">' +
      '<svg viewBox="0 0 ' + (n * 10) + ' 100" preserveAspectRatio="none" aria-hidden="true">' + rects + '</svg>' + toppen + '</div>' +
      '<div class="rap-as" style="--n:' + n + '">' + labels.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div></div>';
  }

  /* reeksen: [{ naam, waarden (null = geen punt), kleur, streep, punten }] */
  function lijngrafiek(labels, reeksen, eenheid) {
    var n = labels.length, alle = [];
    reeksen.forEach(function (r) { r.waarden.forEach(function (v) { if (v != null) alle.push(v); }); });
    var schaal = mooiMax(Math.max.apply(null, alle.concat([0]))), max = schaal.max;
    function x(i) { return (i + .5) / n * 1000; }
    function y(v) { return 1000 - v / max * 1000; }

    var svg = '', html = '';
    for (var t = 0; t <= max + 1e-9; t += schaal.stap) {
      svg += '<line x1="0" x2="1000" y1="' + y(t) + '" y2="' + y(t) + '" vector-effect="non-scaling-stroke" style="stroke:var(--line);stroke-width:1"/>';
      html += '<span class="rap-grafiek__y" style="top:' + (y(t) / 10) + '%">' + Math.round(t * 10) / 10 + '</span>';
    }
    reeksen.forEach(function (r) {
      var stuk = [], stukken = [];
      r.waarden.forEach(function (v, i) {
        if (v == null) { if (stuk.length) stukken.push(stuk); stuk = []; return; }
        stuk.push(x(i) + ',' + y(v));
        if (r.punten) {
          html += '<span class="rap-grafiek__punt" style="left:' + (x(i) / 10) + '%;top:' + (y(v) / 10) + '%;background:' + r.kleur + '" title="' +
            esc(r.naam + ', ' + labels[i] + ': ' + v + (eenheid ? ' ' + eenheid : '')) + '"></span>';
        }
      });
      if (stuk.length) stukken.push(stuk);
      stukken.forEach(function (s) {
        svg += '<polyline points="' + s.join(' ') + '" vector-effect="non-scaling-stroke" style="fill:none;stroke:' + r.kleur +
          ';stroke-width:2;stroke-linejoin:round;stroke-linecap:round' + (r.streep ? ';stroke-dasharray:6 5' : '') + '"/>';
      });
    });
    var legenda = '<div class="rap-legenda">' + reeksen.map(function (r) {
      return '<span><i class="' + (r.streep ? 'is-streep' : '') + '" style="border-color:' + r.kleur + '"></i>' + esc(r.naam) + '</span>';
    }).join('') + '</div>';
    return legenda + '<div class="rap-grafiek"><div class="rap-grafiek__plot">' +
      '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">' + svg + '</svg>' + html + '</div>' +
      '<div class="rap-as" style="--n:' + n + '">' + labels.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div></div>';
  }

  /* ======================================================================
     Weergave
     ====================================================================== */

  var TABS = [
    { id: 'week', naam: 'Week' },
    { id: 'maand', naam: 'Maand' },
    { id: 'jaar', naam: 'Jaar en doelen' },
    { id: 'toyota', naam: 'Toyota NL' }
  ];
  var GROEPKEUZE = [{ id: 'alle', naam: 'Alle merken' }, { id: 'Toyota', naam: 'Toyota' }, { id: 'BYD', naam: 'BYD' }, { id: 'Overig', naam: 'Overig' }];
  var TIPS = {
    leads: 'Unieke bedrijven met in deze week een nieuw traject, een activiteit of een fasewissel.',
    contacten: 'Unieke bedrijven die je deze week echt gesproken, gemaild, geappt of bezocht hebt, pogingen tellen niet.',
    afspraken: 'Afspraken die deze week in de agenda staan, ook de afgevinkte.',
    lopend: 'Trajecten met een offerte en nog geen order die aan het eind van de week openstaan.'
  };
  var LINKS = '<svg class="icoon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';

  var staat = { tab: 'week', week: null, jaar: null, groep: 'alle', beh: '' };

  function huidigeWeek() { return D.maandag(D.vandaag()); }
  function huidigJaar() { return D.jaar(D.vandaag()); }
  function jarenMetData(idx) {
    var nu = huidigJaar(), eerste = idx.eerste ? Math.min(D.jaar(idx.eerste), nu) : nu, uit = [];
    for (var j = eerste; j <= nu; j++) uit.push(j);
    return uit;
  }
  /* Jaar en doelen krijgt ook volgend jaar, zodat je in december het nieuwe doel kunt zetten */
  function jarenVoorTab(idx) {
    var j = jarenMetData(idx);
    return staat.tab === 'jaar' ? j.concat([huidigJaar() + 1]) : j;
  }
  function gekozenJaar(idx) {
    var lijst = jarenVoorTab(idx);
    return lijst.indexOf(staat.jaar) >= 0 ? staat.jaar : (lijst.indexOf(huidigJaar()) >= 0 ? huidigJaar() : lijst[lijst.length - 1]);
  }

  function tabelkop(tekst, tip, rechts) {
    return tip ? '<span class="rap-tip' + (rechts ? ' rap-tip--rechts' : '') + '" data-tip="' + esc(tip) + '">' + esc(tekst) + '</span>' : esc(tekst);
  }
  function kpi(label, waarde, sub) {
    return '<div class="kaart"><p class="kpi__label">' + esc(label) + '</p><p class="kpi__waarde">' + esc(waarde) + '</p>' +
      (sub ? '<p class="kpi__sub">' + esc(sub) + '</p>' : '') + '</div>';
  }

  /* ---------- Kop, tabs en filterregel ---------- */
  function kop(idx) {
    var tabs = '<div class="tabs" role="tablist">' + TABS.map(function (t) {
      var aan = t.id === staat.tab;
      return '<button type="button" role="tab" data-tab="' + t.id + '" aria-selected="' + aan + '"' + (aan ? ' class="is-actief"' : '') + '>' + esc(t.naam) + '</button>';
    }).join('') + '</div>';

    var chips = '<div class="chips" role="group" aria-label="Accountmanager">' +
      [{ id: '', kort: 'Iedereen' }].concat(CRM.BEHANDELAARS).map(function (b) {
        return '<button type="button" class="chip' + (staat.beh === b.id ? ' is-actief' : '') + '" data-beh="' + esc(b.id) + '" aria-pressed="' + (staat.beh === b.id) + '">' + esc(b.kort) + '</button>';
      }).join('') + '</div>';

    var rechts = '';
    if (staat.tab === 'week' || staat.tab === 'toyota') {
      var opNu = staat.week >= huidigeWeek();
      rechts = '<div class="rap-kiezer">' +
        '<button type="button" class="knop-icoon" data-week="-1" aria-label="Vorige week">' + LINKS + '</button>' +
        '<span class="rap-kiezer__label">' + esc(weekLabel(staat.week)) + '</span>' +
        '<button type="button" class="knop-icoon" data-week="1" aria-label="Volgende week"' + (opNu ? ' disabled' : '') + '>' + ui.icoon('chevron') + '</button>' +
        '<button type="button" class="knop knop--secundair knop--klein" data-week="nu"' + (opNu ? ' disabled' : '') + '>Deze week</button></div>';
    } else {
      var jaar = gekozenJaar(idx);
      rechts = '<div class="rap-kiezer">' +
        (staat.tab === 'maand' ? '<div class="keuze" role="group" aria-label="Merkgroep">' + GROEPKEUZE.map(function (g) {
          return '<button type="button" data-groep="' + g.id + '"' + (staat.groep === g.id ? ' class="is-actief"' : '') + '>' + esc(g.naam) + '</button>';
        }).join('') + '</div>' : '') +
        '<div class="keuze" role="group" aria-label="Jaar">' + jarenVoorTab(idx).map(function (j) {
          return '<button type="button" data-jaar="' + j + '"' + (j === jaar ? ' class="is-actief"' : '') + '>' + j + '</button>';
        }).join('') + '</div></div>';
    }
    return '<div class="paginakop"><h1>Rapportage</h1></div>' + tabs + '<div class="rap-filters">' + chips + rechts + '</div>';
  }

  /* ---------- Week ---------- */
  function tabWeek(idx) {
    var m = staat.week, zo = D.plus(m, 6), beh = staat.beh || null;
    var f = tel(idx, m, zo, beh, true);
    var vm = D.plus(m, -7), fv = tel(idx, vm, D.plus(vm, 6), beh, true), tov = 't.o.v. week ' + D.week(vm);

    var kpis = [
      ['Leads', f.leads, fv.leads], ['Contacten', f.contacten, fv.contacten], ['Afspraken', f.afspraken, fv.afspraken],
      ['Offertes', f.offertes.totaal, fv.offertes.totaal], ["Orders in auto's", f.orders.totaal, fv.orders.totaal],
      ['Lopende dossiers', f.lopend.totaal, fv.lopend.totaal]
    ];
    var html = '<div class="rap-kpis">' + kpis.map(function (k) { return kpi(k[0], k[1], plusMin(k[1] - k[2]) + ' ' + tov); }).join('') + '</div>';

    /* Funnel als liggende balken */
    var stappen = [['Leads', f.leads], ['Contacten', f.contacten], ['Afspraken', f.afspraken], ['Offertes', f.offertes.totaal], ["Orders in auto's", f.orders.totaal]];
    var max = Math.max(1, Math.max.apply(null, stappen.map(function (s) { return s[1]; })));
    var funnel = '<div class="rap-funnel">' + stappen.map(function (s, i) {
      return (i ? '<div class="rap-funnel__stap">' + ui.icoon('omlaag', true) + '<span>' + pct(deel(s[1], stappen[i - 1][1])) + '</span></div>' : '') +
        '<div class="rap-funnel__regel"><span>' + esc(s[0]) + '</span><span class="rap-funnel__baan"><span style="width:' + (s[1] / max * 100) + '%"></span></span>' +
        '<span class="rap-funnel__getal">' + s[1] + '</span></div>';
    }).join('') + '</div>';

    /* Conversies per merkgroep */
    var kolommen = GROEPEN.concat(['totaal']);
    var conv = kolommen.map(function (g) { return conversies(f, g); });
    var convTabel = '<table class="tabel rap-tabel"><thead><tr><th>Conversie</th>' +
      kolommen.map(function (g) { return '<th class="getal">' + (g === 'totaal' ? 'Totaal' : esc(g)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      CONVERSIES.map(function (c) {
        return '<tr><td>' + esc(c.naam) + '</td>' + conv.map(function (x) { return '<td class="getal">' + pct(x[c.id]) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';

    html += '<div class="raster raster--2 rap-blok">' +
      '<div class="kaart"><div class="kaart__kop"><h2>Funnel</h2></div>' + funnel + '</div>' +
      '<div class="kaart kaart--strak"><div class="rap-kaartkop"><h2>Conversies per merkgroep</h2></div><div class="rap-scroll">' + convTabel + '</div></div></div>';

    /* Per accountmanager, zoals Ruurts Excel maar naast elkaar */
    var groepKop = function (naam, tip, rechts) {
      return '<th class="rap-groepkop rap-scheid" colspan="3">' + tabelkop(naam, tip, rechts) + '</th>';
    };
    var subKop = GROEPEN.map(function (g, i) { return '<th class="getal' + (i === 0 ? ' rap-scheid' : '') + '">' + esc(g) + '</th>'; }).join('');
    var rij = function (naam, x, klasse) {
      var cel = function (v, scheid) { return '<td class="getal' + (scheid ? ' rap-scheid' : '') + '">' + v + '</td>'; };
      return '<tr' + (klasse ? ' class="' + klasse + '"' : '') + '><td>' + esc(naam) + '</td>' + cel(x.leads) + cel(x.contacten) + cel(x.afspraken) +
        ['offertes', 'orders', 'lopend'].map(function (s) { return GROEPEN.map(function (g, i) { return cel(x[s][g], i === 0); }).join(''); }).join('') + '</tr>';
    };
    var amTabel = '<table class="tabel rap-tabel"><thead><tr>' +
      '<th rowspan="2">Accountmanager</th>' +
      '<th rowspan="2" class="getal">' + tabelkop('Leads', TIPS.leads) + '</th>' +
      '<th rowspan="2" class="getal">' + tabelkop('Contacten', TIPS.contacten) + '</th>' +
      '<th rowspan="2" class="getal">' + tabelkop('Afspraken', TIPS.afspraken) + '</th>' +
      groepKop('Offertes') + groepKop("Orders in auto's") + groepKop('Lopend', TIPS.lopend, true) +
      '</tr><tr>' + subKop + subKop + subKop + '</tr></thead><tbody>' +
      CRM.BEHANDELAARS.map(function (b) { return rij(b.naam, tel(idx, m, zo, b.id, true), staat.beh === b.id ? 'is-gekozen' : ''); }).join('') +
      rij('Totaal', beh ? tel(idx, m, zo, null, true) : f, 'rap-totaal') + '</tbody></table>';
    html += '<div class="kaart kaart--strak rap-blok"><div class="rap-kaartkop"><h2>Per accountmanager</h2></div><div class="rap-scroll">' + amTabel + '</div></div>';

    /* Trend: laatste 12 weken tot en met de gekozen week */
    var weken = [];
    for (var k = 11; k >= 0; k--) {
      var mk = D.plus(m, -7 * k), fk = tel(idx, mk, D.plus(mk, 6), beh, false);
      weken.push({ week: D.week(mk), leads: fk.leads, orders: fk.orders.totaal, label: weekLabel(mk) });
    }
    var labels = weken.map(function (w) { return String(w.week); });
    html += '<div class="raster raster--2 rap-blok">' +
      '<div class="kaart"><div class="kaart__kop"><h2>Leads per week</h2></div>' +
      staafgrafiek(weken.map(function (w) { return w.leads; }), labels, 11, weken.map(function (w) { return w.label + ': ' + w.leads + ' leads'; })) + '</div>' +
      '<div class="kaart"><div class="kaart__kop"><h2>Orders per week in auto\'s</h2></div>' +
      staafgrafiek(weken.map(function (w) { return w.orders; }), labels, 11, weken.map(function (w) { return w.label + ': ' + CRM.autos(w.orders); })) + '</div></div>';
    return html;
  }

  /* ---------- Maand ---------- */
  function ordersPerMaand(idx, jaar, beh, g, totDag) {
    var uit = [];
    for (var mnd = 0; mnd < 12; mnd++) {
      var van = jaar + '-' + String(mnd + 1).padStart(2, '0') + '-01';
      if (van > totDag) { uit.push(null); continue; }
      uit.push(tel(idx, van, laatsteDag(jaar, mnd), beh, false).orders[g]);
    }
    return uit;
  }

  function tabMaand(idx) {
    var jaar = gekozenJaar(idx), beh = staat.beh || null, g = staat.groep === 'alle' ? 'totaal' : staat.groep, nu = D.vandaag();
    var som = { leads: 0, contacten: 0, afspraken: 0, offertes: 0, orders: 0 }, ietsGeteld = false;
    var cel = function (v) { return '<td class="getal">' + v + '</td>'; };
    var convCellen = function (x) {
      var c = conversies({ leads: x.leads, contacten: x.contacten, afspraken: x.afspraken, offertes: { totaal: x.offertes, Toyota: x.offertes, BYD: x.offertes, Overig: x.offertes }, orders: { totaal: x.orders, Toyota: x.orders, BYD: x.orders, Overig: x.orders } }, 'totaal');
      return CONVERSIES.map(function (k, i) { return '<td class="getal' + (i === 0 ? ' rap-scheid' : '') + '">' + pct(c[k.id]) + '</td>'; }).join('');
    };
    var rijen = D.MAANDEN.map(function (naam, mnd) {
      var van = jaar + '-' + String(mnd + 1).padStart(2, '0') + '-01';
      var titel = naam.charAt(0).toUpperCase() + naam.slice(1);
      if (van > nu) return '<tr class="rap-later"><td>' + esc(titel) + '</td>' + '<td></td>'.repeat(5) + '<td class="rap-scheid"></td>' + '<td></td>'.repeat(4) + '</tr>';
      var f = tel(idx, van, laatsteDag(jaar, mnd), beh, false);
      var x = { leads: f.leads, contacten: f.contacten, afspraken: f.afspraken, offertes: f.offertes[g], orders: f.orders[g] };
      Object.keys(som).forEach(function (k) { som[k] += x[k]; });
      ietsGeteld = true;
      return '<tr><td>' + esc(titel) + '</td>' + cel(x.leads) + cel(x.contacten) + cel(x.afspraken) + cel(x.offertes) + cel(x.orders) + convCellen(x) + '</tr>';
    });
    var totaal = ietsGeteld
      ? '<tr class="rap-totaal"><td>Totaal</td>' + cel(som.leads) + cel(som.contacten) + cel(som.afspraken) + cel(som.offertes) + cel(som.orders) + convCellen(som) + '</tr>'
      : '';
    var tabel = '<table class="tabel rap-tabel"><thead><tr><th rowspan="2">Maand</th>' +
      '<th rowspan="2" class="getal">Leads</th><th rowspan="2" class="getal">Contacten</th><th rowspan="2" class="getal">Afspraken</th>' +
      '<th rowspan="2" class="getal">Offertes</th><th rowspan="2" class="getal">Orders in auto\'s</th>' +
      '<th colspan="5" class="rap-groepkop rap-scheid">Conversie</th></tr><tr>' +
      CONVERSIES.map(function (c, i) { return '<th class="getal rap-kopbreek' + (i === 0 ? ' rap-scheid' : '') + '">' + esc(c.naam) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rijen.join('') + totaal + '</tbody></table>';

    var groepNaam = staat.groep === 'alle' ? '' : ' ' + staat.groep;
    var html = '<div class="kaart kaart--strak rap-blok"><div class="rap-kaartkop"><h2>' + jaar + (groepNaam ? ',' + esc(groepNaam) : '') + '</h2></div><div class="rap-scroll">' + tabel + '</div></div>';

    var dit = ordersPerMaand(idx, jaar, beh, g, nu), vorig = ordersPerMaand(idx, jaar - 1, beh, g, nu);
    html += '<div class="kaart rap-blok"><div class="kaart__kop"><h2>Orders per maand in auto\'s' + esc(groepNaam ? ',' + groepNaam : '') + '</h2></div>' +
      lijngrafiek(D.MAANDEN_KORT, [
        { naam: String(jaar - 1), waarden: vorig, kleur: 'var(--line-strong)', punten: true },
        { naam: String(jaar), waarden: dit, kleur: 'var(--ink)', punten: true }
      ], "auto's") + '</div>';
    return html;
  }

  /* ---------- Jaar en doelen ---------- */
  function tabJaar(idx) {
    var jaar = gekozenJaar(idx), vj = jaar - 1, nu = D.vandaag(), hj = huidigJaar(), beh = staat.beh || null;
    var peil, fractie;
    if (jaar < hj) { peil = jaar + '-12-31'; fractie = 1; }
    else if (jaar === hj) { peil = nu; fractie = (D.verschil(nu, jaar + '-01-01') + 1) / dagenInJaar(jaar); }
    else { peil = zelfdeDag(jaar, nu.slice(5)); fractie = 0; }
    var peilVorig = zelfdeDag(vj, peil.slice(5));

    var dit = tel(idx, jaar + '-01-01', peil, beh, false);
    var vorig = tel(idx, vj + '-01-01', peilVorig, beh, false);
    var heelVorig = tel(idx, vj + '-01-01', vj + '-12-31', beh, false);
    var doelen = (CRM.store.doelen() || {})[jaar] || {};
    var doelVan = function (g) {
      if (g !== 'totaal') { var d = Number(doelen[g]); return doelen[g] != null && doelen[g] !== '' && isFinite(d) ? d : null; }
      var gezet = GROEPEN.map(doelVan).filter(function (d) { return d != null; });
      return gezet.length ? gezet.reduce(function (a, b) { return a + b; }, 0) : null;
    };

    /* Kaarten per merkgroep en totaal */
    var kaarten = GROEPEN.concat(['totaal']).map(function (g) {
      var doel = doelVan(g), echt = dit.orders[g];
      var aandeel = doel ? echt / doel : null;
      var schema = doel != null ? Math.round(doel * fractie) : null;
      var prognose = fractie > 0 ? Math.round(echt / fractie) : null;
      var label = '';
      if (!beh && doel && fractie > 0) {
        var goed = echt >= schema;
        label = fractie === 1
          ? '<span class="badge ' + (goed ? 'badge--groen' : 'badge--amber') + '">' + (goed ? 'Doel gehaald' : 'Doel niet gehaald') + '</span>'
          : '<span class="badge ' + (goed ? 'badge--groen' : 'badge--amber') + '">' + (goed ? 'Voor op schema' : 'Achter op schema') + '</span>';
      }
      var naam = g === 'totaal' ? 'Totaal' : g;
      var veld = g === 'totaal'
        ? '<dd>' + (doel != null ? doel : STREEP) + '</dd>'
        : '<dd><input type="number" min="0" step="1" inputmode="numeric" class="invoer invoer--klein rap-doelveld" id="rap-doel-' + g + '" data-doel="' + g + '" value="' + (doel != null ? doel : '') + '"></dd>';
      return '<div class="kaart rap-doel"><div class="kaart__kop"><h2>' + esc(naam) + '</h2>' + label + '</div>' +
        '<p class="kpi__waarde">' + echt + '</p>' +
        '<p class="kpi__sub">' + (echt === 1 ? 'auto' : "auto's") + (aandeel != null ? ', ' + pct(aandeel) + ' van het doel' : '') + '</p>' +
        '<div class="voortgang' + (label && echt >= schema ? ' voortgang--groen' : '') + ' rap-voortgang"><span style="width:' + Math.min(100, (aandeel || 0) * 100) + '%"></span></div>' +
        '<dl class="rap-cijfers"><dt>' + (g === 'totaal' ? 'Doel' : '<label for="rap-doel-' + g + '">Doel</label>') + '</dt>' + veld +
        (beh ? '' : '<dt>Volgens schema</dt><dd>' + (schema != null ? schema : STREEP) + '</dd>') +
        '<dt>Prognose ' + jaar + '</dt><dd>' + (prognose != null ? prognose : STREEP) + '</dd></dl></div>';
    }).join('');
    var html = '<div class="rap-doelen rap-blok">' + kaarten + '</div>';

    /* Jaar op jaar */
    var kopDit = jaar + ' t/m ' + dagMaand(peil), kopVorig = vj + ' t/m ' + dagMaand(peilVorig);
    var yoy = '<table class="tabel rap-tabel"><thead><tr><th>Merkgroep</th><th class="getal">' + esc(kopDit) + '</th><th class="getal">' + esc(kopVorig) +
      '</th><th class="getal">Verschil</th><th class="getal">Verschil in %</th><th class="getal">Heel ' + vj + '</th></tr></thead><tbody>' +
      GROEPEN.concat(['totaal']).map(function (g) {
        var a = dit.orders[g], b = vorig.orders[g];
        return '<tr' + (g === 'totaal' ? ' class="rap-totaal"' : '') + '><td>' + (g === 'totaal' ? 'Totaal' : esc(g)) + '</td><td class="getal">' + a + '</td><td class="getal">' + b +
          '</td><td class="getal">' + plusMin(a - b) + '</td><td class="getal">' + plusMinPct(a, b) + '</td><td class="getal">' + heelVorig.orders[g] + '</td></tr>';
      }).join('') + '</tbody></table>';

    /* Cumulatief per maand, met de doellijn */
    var cumul = function (reeks) { var s = 0; return reeks.map(function (v) { if (v == null) return null; s += v; return s; }); };
    var ditMaand = jaar > hj ? new Array(12).fill(null) : ordersPerMaand(idx, jaar, beh, 'totaal', peil);
    var vorigMaand = ordersPerMaand(idx, vj, beh, 'totaal', vj + '-12-31');
    var reeksen = [
      { naam: String(vj), waarden: cumul(vorigMaand), kleur: 'var(--line-strong)', punten: true },
      { naam: String(jaar), waarden: cumul(ditMaand), kleur: 'var(--ink)', punten: true }
    ];
    var doelTotaal = doelVan('totaal');
    if (!beh && doelTotaal) reeksen.push({ naam: 'Doel', waarden: D.MAANDEN.map(function (x, i) { return Math.round(doelTotaal * (i + 1) / 12 * 10) / 10; }), kleur: 'var(--success)', streep: true });

    html += '<div class="raster raster--2 rap-blok">' +
      '<div class="kaart kaart--strak"><div class="rap-kaartkop"><h2>Jaar op jaar in auto\'s</h2></div><div class="rap-scroll">' + yoy + '</div></div>' +
      '<div class="kaart"><div class="kaart__kop"><h2>Orders opgeteld per maand</h2></div>' + lijngrafiek(D.MAANDEN_KORT, reeksen, "auto's") + '</div></div>';

    /* Per accountmanager */
    var allesDit = beh ? tel(idx, jaar + '-01-01', peil, null, false) : dit;
    var allesVorig = beh ? tel(idx, vj + '-01-01', peilVorig, null, false) : vorig;
    var amRij = function (naam, a, b, klasse) {
      var x = a.orders.totaal, y = b.orders.totaal;
      return '<tr' + (klasse ? ' class="' + klasse + '"' : '') + '><td>' + esc(naam) + '</td><td class="getal">' + x + '</td><td class="getal">' + y +
        '</td><td class="getal">' + plusMin(x - y) + '</td><td class="getal">' + pct(deel(x, allesDit.orders.totaal)) +
        '</td><td class="getal">' + pct(deel(x, a.leads)) + '</td></tr>';
    };
    var am = '<table class="tabel rap-tabel"><thead><tr><th>Accountmanager</th><th class="getal">' + esc(kopDit) + '</th><th class="getal">' + esc(kopVorig) +
      '</th><th class="getal">Verschil</th><th class="getal">Aandeel</th><th class="getal">Lead naar order</th></tr></thead><tbody>' +
      CRM.BEHANDELAARS.map(function (b) {
        return amRij(b.naam, tel(idx, jaar + '-01-01', peil, b.id, false), tel(idx, vj + '-01-01', peilVorig, b.id, false), staat.beh === b.id ? 'is-gekozen' : '');
      }).join('') + amRij('Totaal', allesDit, allesVorig, 'rap-totaal') + '</tbody></table>';
    html += '<div class="kaart kaart--strak rap-blok"><div class="rap-kaartkop"><h2>Orders per accountmanager in auto\'s</h2></div><div class="rap-scroll">' + am + '</div></div>';
    return html;
  }

  /* ---------- Toyota NL: "Salesfunnel MKB" ---------- */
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

  function tabToyota(idx) {
    var c = toyotaCijfers(idx);
    var tabel = '<table class="tabel rap-tabel"><thead><tr>' + c.kop.map(function (k, i) { return '<th' + (i ? ' class="getal"' : '') + '>' + esc(k) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + c.rijen.map(function (r) {
        return '<tr>' + r.map(function (v, i) { return i ? '<td class="getal">' + esc(v) + '</td>' : '<td>' + esc(v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
    return '<div class="kaart kaart--strak rap-blok"><div class="rap-kaartkop"><h2>Salesfunnel MKB</h2><div class="paginakop__acties">' +
      '<button type="button" class="knop knop--secundair knop--klein" data-actie="kopieer">' + ui.icoon('kopieer', true) + 'Kopieer tabel</button>' +
      '<button type="button" class="knop knop--secundair knop--klein" data-actie="csv">' + ui.icoon('download', true) + 'Download csv</button></div></div>' +
      '<div class="rap-scroll">' + tabel + '</div></div>' +
      '<div class="raster raster--3 rap-blok">' + c.kern.map(function (k) { return kpi(k[0], k[1]); }).join('') + '</div>';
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

  /* ---------- Tekenen ---------- */
  function inhoud(idx) {
    if (staat.tab === 'maand') return tabMaand(idx);
    if (staat.tab === 'jaar') return tabJaar(idx);
    if (staat.tab === 'toyota') return tabToyota(idx);
    return tabWeek(idx);
  }

  function pagina() { return document.getElementById('pagina'); }

  function teken(el) {
    var top = el.scrollTop, idx = bouwIndex();
    staat.jaar = gekozenJaar(idx);
    el.innerHTML = '<div class="rap">' + kop(idx) + '<div class="rap-inhoud">' + inhoud(idx) + '</div></div>';
    koppel(el.firstElementChild);
    el.scrollTop = top;
  }

  function bewaarDoel(veld) {
    var jaar = staat.jaar, groep = veld.dataset.doel, ruw = veld.value.trim();
    var waarde = ruw === '' ? null : Math.max(0, Math.round(Number(ruw)));
    if (waarde !== null && !isFinite(waarde)) return;
    var nu = ((CRM.store.doelen() || {})[jaar] || {})[groep];
    if ((nu == null ? null : Number(nu)) === waarde) return;
    /* Na de focuswissel bewaren, zodat ververs() het veld kan terugvinden waar iemand nu in typt */
    setTimeout(function () { CRM.store.zetDoel(jaar, groep, waarde); }, 0);
  }

  function koppel(wortel) {
    wortel.addEventListener('click', function (e) {
      var k = e.target.closest('button');
      if (!k || k.disabled || !wortel.contains(k)) return;
      var d = k.dataset;
      if (d.tab) { if (d.tab !== staat.tab) CRM.ga('rapportage' + (d.tab === 'week' ? '' : '/' + d.tab)); return; }
      if (d.beh != null) { staat.beh = d.beh; teken(pagina()); return; }
      if (d.week) {
        var nu = huidigeWeek();
        staat.week = d.week === 'nu' ? nu : D.plus(staat.week, 7 * Number(d.week));
        if (staat.week > nu) staat.week = nu;
        teken(pagina()); return;
      }
      if (d.jaar) { staat.jaar = Number(d.jaar); teken(pagina()); return; }
      if (d.groep) { staat.groep = d.groep; teken(pagina()); return; }
      if (d.actie === 'kopieer') kopieer();
      if (d.actie === 'csv') downloadCsv();
    });
    wortel.addEventListener('change', function (e) {
      if (e.target.matches('[data-doel]')) bewaarDoel(e.target);
    });
    wortel.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('[data-doel]')) { e.preventDefault(); e.target.blur(); }
    });
  }

  CRM.registreer('rapportage', {
    render: function (el, route) {
      var t = route && route.delen ? route.delen[0] : '';
      staat.tab = TABS.some(function (x) { return x.id === t; }) ? t : 'week';
      if (!staat.week || staat.week > huidigeWeek()) staat.week = huidigeWeek();
      teken(el);
    },
    /* Na een wijziging: alleen de inhoud opnieuw, tabs en filters blijven staan. Scroll en een doelveld
       waarin iemand typt blijven bewaard. */
    ververs: function () {
      var el = pagina(), wortel = el && el.querySelector('.rap');
      if (!wortel) return this.render(el, CRM.route());
      var top = el.scrollTop, actief = document.activeElement, typt = null;
      if (actief && wortel.contains(actief) && actief.matches('[data-doel]')) typt = { groep: actief.dataset.doel, waarde: actief.value };
      var idx = bouwIndex();
      wortel.querySelector('.rap-inhoud').innerHTML = inhoud(idx);
      el.scrollTop = top;
      if (typt) {
        var v = wortel.querySelector('[data-doel="' + typt.groep + '"]');
        if (v) { v.value = typt.waarde; v.focus(); }
      }
    }
  });
})();
