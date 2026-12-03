/* Trajecten: het glasbord uit het design system (SchermTrajecten). Zes fasen, kaarten met fasestreep,
   temperatuur, datum van de volgende actie, auto en financiering, volgende actie en behandelaar.
   Slepen gaat via ADGApps.kanban; tijdens het slepen verschijnen de vakken Later opnieuw en Verloren.
   De fase vraagt zelf wat erbij hoort (afspraakdatum, aantal auto's, afleverdatum).
   Dit bestand levert ook CRM.open.fase, CRM.open.verloren en CRM.open.later voor de andere schermen. */
(function () {
  'use strict';
  var CRM = window.CRM, ui = CRM.ui, D = CRM.datum, S = CRM.store, esc = ui.esc;

  var filter = { behandelaar: '' };
  var weergave = 'open';            /* open | geparkeerd | verloren */
  var toon = 60, wortel = null, bordEl = null, lijstEl = null, kb = null;
  var WARMTE = { Hot: 0, Warm: 1, Lauw: 2, Koud: 3 };
  var STIP = { lead: '', contact: 'info', afspraak: 'info', offerte: 'warning', order: 'success', afgeleverd: 'success' };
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
  function modelnaam(r) { return ((r.merk || '') + ' ' + (r.model || '')).trim(); }
  function past(t) {
    if (filter.behandelaar && CRM.behandelaarsVan(t).indexOf(filter.behandelaar) < 0) return false;
    var q = CRM.zoekterm();
    if (q) {
      var b = CRM.bedrijfVan(t), c = CRM.contactVan(t);
      var hooi = [b && b.naam, b && b.plaats, CRM.naam(c)].concat(CRM.regels(t).map(modelnaam)).join(' ').toLowerCase();
      if (hooi.indexOf(q) < 0) return false;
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

  /* ---------- Kaart (KanbanCard, glas) ---------- */
  /* Op de kaart de behandelaar zonder brand-tint, zoals in het DS */
  function avatarKaal(id) {
    var b = CRM.behandelaar(id);
    return b ? '<span class="adg-avatar" title="' + esc(b.kort || b.naam) + '">' + esc(b.initialen) + '</span>' : '';
  }
  function fasestreep(t) {
    var i = CRM.FASEN.map(function (f) { return f.id; }).indexOf(t.fase), n = CRM.FASEN.length;
    return '<span class="adg-phasebar adg-phasebar--strip" role="img" aria-label="Fase ' + (i + 1) + ' van ' + n + '"><ol class="adg-phasebar__track" aria-hidden="true">' +
      CRM.FASEN.map(function (f, j) { return '<li class="' + (j < i ? 'is-done' : j === i ? 'is-current' : '') + '"></li>'; }).join('') + '</ol></span>';
  }
  function autoPillen(t) {
    var regels = CRM.regels(t).filter(function (r) { return r.merk || r.model; }), html = '';
    if (regels.length) {
      var eerste = modelnaam(regels[0]);
      html += '<span class="adg-pill adg-pill--clip" title="' + esc(eerste) + '">' + ui.icoon('auto', true) +
        '<span class="adg-pill__text">' + esc(eerste) + '</span><span class="adg-pill__count">×' + (regels[0].aantal || 1) + '</span></span>';
      if (regels.length > 1) {
        var rest = regels.slice(1).map(function (r) { return modelnaam(r) + ' ×' + (r.aantal || 1); }).join(', ');
        html += '<span class="adg-pill adg-pill--muted" title="' + esc(rest) + '">+' + (regels.length - 1) + (regels.length === 2 ? ' model' : ' modellen') + '</span>';
      }
    }
    return html + '<span class="adg-pill">' + ui.icoon('euro', true) + esc(t.financiering || 'Nog onbekend') + '</span>';
  }
  function kaart(t, actie) {
    var temp = String(t.temperatuur || 'Koud'), aantal = Number(t.aantal) || 0, datum = '', volgende;
    if (actie) { datum = ui.datumPil(actie.datum, false, { titel: actie.soort }); volgende = actie.tekst || actie.soort; }
    else if (t.fase === 'afgeleverd') { datum = ui.datumPil(afgeleverdOp(t), true, { gedaan: dagMaand(afgeleverdOp(t)) }); volgende = 'Afgeleverd'; }
    else if (t.fase === 'order' && t.verwachteAflevering) { datum = ui.datumPil(t.verwachteAflevering); volgende = 'Levering'; }
    else volgende = 'Geen actie gepland';
    var wie = CRM.behandelaarsVan(t);
    return '<article class="adg-kcard adg-kcard--glass adg-kcard--' + temp.toLowerCase() + '" draggable="true" tabindex="0" role="button" data-id="' + esc(t.id) + '" data-cars="' + aantal + '"' +
      ' aria-label="' + esc(bedrijfsnaam(t) + ', ' + temp + ', ' + CRM.autos(aantal)) + '">' +
      fasestreep(t) +
      '<div class="adg-pills">' + ui.temp(temp) + datum + '</div>' +
      '<h4 class="adg-kcard__title">' + esc(bedrijfsnaam(t)) + '</h4>' +
      '<div class="adg-pills">' + autoPillen(t) + '</div>' +
      '<div class="adg-kcard__foot"><span class="adg-kcard__next">' + ui.icoon('pijl', true) + '<span>' + esc(volgende) + '</span></span>' +
      (wie.length > 1 ? '<span class="adg-avatar-stack">' + wie.map(avatarKaal).join('') + '</span>' : avatarKaal(wie[0])) + '</div></article>';
  }

  /* Wat het eerst aandacht vraagt staat bovenaan: de eerstvolgende actie, te laat voorop. Zonder actie onderaan. */
  function volgorde(t, actie) {
    if (t.fase === 'order') return actie ? '0' + actie.datum : '1' + (t.verwachteAflevering || '9999');
    return actie ? '0' + actie.datum : '9';
  }

  function kolommen() {
    var act = acties(), lijst = S.alle('trajecten').filter(function (t) { return opBord(t) && past(t); });
    return CRM.FASEN.map(function (f) {
      var rij = lijst.filter(function (t) { return t.fase === f.id; });
      if (f.id === 'afgeleverd') rij.sort(function (a, b) { return afgeleverdOp(a) < afgeleverdOp(b) ? 1 : -1; });
      else rij.sort(function (a, b) {
        var va = volgorde(a, act[a.id]), vb = volgorde(b, act[b.id]);
        if (va !== vb) return va < vb ? -1 : 1;
        return WARMTE[a.temperatuur] - WARMTE[b.temperatuur];
      });
      var autos = rij.reduce(function (n, t) { return n + (Number(t.aantal) || 0); }, 0);
      return '<section class="adg-column' + (rij.length ? '' : ' is-empty') + '" data-column="' + f.id + '" aria-label="' + esc(f.naam) + '">' +
        '<header class="adg-column__head"><span class="adg-column__dot' + (STIP[f.id] ? ' adg-column__dot--' + STIP[f.id] : '') + '"></span>' +
        '<h3 class="adg-column__title">' + esc(f.naam) + '</h3><span class="adg-column__stats">' +
        '<span class="adg-column__count" data-one="traject" data-many="trajecten">' + rij.length + (rij.length === 1 ? ' traject' : ' trajecten') + '</span>' +
        '<span class="adg-column__cars">' + CRM.autos(autos) + '</span></span></header>' +
        '<div class="adg-column__list">' + rij.map(function (t) { return kaart(t, act[t.id]); }).join('') + '</div>' +
        '<div class="adg-column__empty">Nog geen trajecten</div></section>';
    }).join('');
  }

  /* ---------- Later opnieuw en verloren: lijst in een kaart ---------- */
  function lijst() {
    var later = weergave === 'geparkeerd';
    var rijen = S.alle('trajecten').filter(function (t) { return t.status === weergave && past(t); });
    rijen.sort(later
      ? function (a, b) { return (a.opnieuwOp || '') < (b.opnieuwOp || '') ? -1 : 1; }
      : function (a, b) { return (a.geslotenOp || '') < (b.geslotenOp || '') ? 1 : -1; });
    if (!rijen.length) return '<section class="adg-card adg-empty"><p class="adg-empty__title">Geen trajecten</p></section>';
    var html = '<section class="adg-card"><div class="kb-tabelbak"><table class="kb-tabel"><thead><tr><th>Bedrijf</th><th>Auto</th><th>Fase</th>' +
      (later ? '<th>Opnieuw contact</th>' : '<th>Reden</th><th>Verloren op</th>') + '<th>Behandelaar</th><th></th></tr></thead><tbody>';
    html += rijen.slice(0, toon).map(function (t) {
      var b = CRM.bedrijfVan(t), f = CRM.fase(t.fase);
      return '<tr data-id="' + esc(t.id) + '"><td><span class="kb-naam">' + esc(bedrijfsnaam(t)) + '</span>' + (b && b.plaats ? '<span class="kb-sub">' + esc(b.plaats) + '</span>' : '') + '</td>' +
        '<td>' + esc(CRM.auto(t)) + '<span class="kb-sub">' + CRM.autos(t.aantal) + '</span></td><td>' + esc(f ? f.naam : '') + '</td>' +
        (later
          ? '<td>' + ui.datumPil(t.opnieuwOp) + '</td>'
          : '<td>' + esc(t.verliesreden || '') + '</td><td>' + esc(D.kort(t.geslotenOp)) + '</td>') +
        '<td>' + ui.avatars(CRM.behandelaarsVan(t), 'klein') + '</td>' +
        '<td class="kb-actie"><button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-heropen>Heropen</button></td></tr>';
    }).join('');
    html += '</tbody></table></div>';
    if (rijen.length > toon) html += '<div class="kb-meer"><button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-meer>Toon meer (' + (rijen.length - toon) + ')</button></div>';
    return html + '</section>';
  }

  /* ---------- Tekenen ---------- */
  function teken() {
    if (!wortel || !wortel.isConnected) return;
    var open = weergave === 'open';
    bordEl.hidden = !open; lijstEl.hidden = open;
    if (!open) { lijstEl.innerHTML = lijst(); return; }
    /* Onthoud waar iemand gebleven was: het bord horizontaal, elke kolom verticaal */
    var board = bordEl.querySelector('.adg-board'), x = board.scrollLeft, per = {};
    board.querySelectorAll('.adg-column').forEach(function (k) { per[k.dataset.column] = k.querySelector('.adg-column__list').scrollTop; });
    board.innerHTML = kolommen();
    board.scrollLeft = x;
    board.querySelectorAll('.adg-column').forEach(function (k) { k.querySelector('.adg-column__list').scrollTop = per[k.dataset.column] || 0; });
    if (kb) kb.refresh();
  }

  function render(el) {
    wortel = el; toon = 60;
    el.innerHTML =
      '<header class="adg-page__head"><h1 class="adg-page__title">Trajecten</h1><div class="adg-row">' +
      ui.segment('Weergave', [['open', 'Lopend'], ['geparkeerd', 'Later opnieuw'], ['verloren', 'Verloren']], weergave, 'data-weergave') +
      ui.segment('Behandelaar', [['', 'Iedereen']].concat(CRM.BEHANDELAARS.map(function (b) { return [b.id, b.kort]; })), filter.behandelaar, 'data-behandelaar') +
      '<button class="adg-btn adg-btn--primary adg-btn--sm" type="button" data-nieuw>' + ui.icoon('plus', false, 18) + 'Nieuw traject</button></div></header>' +
      '<div class="adg-kanban adg-kanban--glass" data-bord><div class="adg-board" aria-label="Trajecten per fase"></div>' +
      '<div class="adg-dropzones">' +
      '<section class="adg-dropzone adg-dropzone--later" data-column="later" aria-label="Later opnieuw"><div class="adg-dropzone__head">' + ui.icoon('repeat', false, 18) +
      '<span class="adg-dropzone__title">Later opnieuw</span><span class="adg-dropzone__count">0</span></div><div class="adg-dropzone__list"></div></section>' +
      '<section class="adg-dropzone adg-dropzone--lost" data-column="verloren" aria-label="Verloren"><div class="adg-dropzone__head">' + ui.icoon('x-circle', false, 18) +
      '<span class="adg-dropzone__title">Verloren</span><span class="adg-dropzone__count">0</span></div><div class="adg-dropzone__list"></div></section>' +
      '</div></div>' +
      '<div class="kb-lijst" data-lijst hidden></div>';
    bordEl = el.querySelector('[data-bord]'); lijstEl = el.querySelector('[data-lijst]');

    el.querySelector('[data-nieuw]').addEventListener('click', function () { CRM.open.nieuwTraject({}); });
    ADGApps.segmented(el);
    el.querySelector('[data-weergave]').addEventListener('adg:segment', function (e) { weergave = e.detail.value; toon = 60; teken(); });
    el.querySelector('[data-behandelaar]').addEventListener('adg:segment', function (e) { filter.behandelaar = e.detail.value; teken(); });

    kb = ADGApps.kanban(bordEl, {
      /* Het bord volgt altijd de data: eerst terugzetten, dan vraagt de nieuwe fase wat erbij hoort.
         Annuleert iemand de vraag, dan staat de kaart vanzelf weer waar hij stond. */
      onMove: function (m) {
        var id = m.cardId, naar = m.columnId, van = m.from && m.from.getAttribute('data-column');
        teken();
        if (naar === van) {
          var k = bordEl.querySelector('.adg-kcard[data-id="' + id + '"]');
          if (k && (document.activeElement === document.body || !document.activeElement)) k.focus();
          return;
        }
        if (naar === 'later') CRM.open.later(id);
        else if (naar === 'verloren') CRM.open.verloren(id);
        else CRM.open.fase(id, naar);
      },
      onOpen: function (o) { CRM.open.traject(o.cardId); }
    });

    lijstEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-meer]')) { toon += 60; teken(); return; }
      var rij = e.target.closest('[data-id]');
      var t = rij && S.vind('trajecten', rij.dataset.id);
      if (!t) return;
      if (e.target.closest('[data-heropen]')) {
        CRM.traject.heropen(t);
        ui.toast(bedrijfsnaam(t) + ' staat weer op het bord');
      } else CRM.open.traject(t.id);
    });
    teken();
  }

  /* ---------- Verplaatsen, met de vragen die bij een fase horen ---------- */
  /* Veld van het design system: label boven, invoer met adg-input/adg-select/adg-textarea */
  function veld(label, html, breed) {
    html = html.replace(/<(input|select|textarea)(?![^>]*\bclass=)(?![^>]*type="checkbox")/g, function (m, tag) {
      return '<' + tag + ' class="adg-' + (tag === 'input' ? 'input' : tag) + '"';
    });
    return '<label class="adg-field' + (breed ? ' adg-field--full' : '') + '"><span class="adg-label">' + label + '</span>' + html + '</label>';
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
    metOngedaan(t, bedrijfsnaam(t) + ' staat in ' + CRM.fase(fase).naam.toLowerCase(), function () {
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
      inhoud: '<div class="adg-fieldgrid">' + veld('Datum', '<input type="date" name="datum" value="' + werkdag() + '">') +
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
      inhoud: '<div class="adg-fieldgrid">' +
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
      inhoud: '<div class="adg-fieldgrid">' +
        veld('Afleverdatum', '<input type="date" name="afleverdatum" value="' + D.vandaag() + '">') +
        veld('Contact opnemen na', '<select name="na">' + ui.opties([{ id: 1, naam: '1 maand' }, { id: 3, naam: '3 maanden' }, { id: 6, naam: '6 maanden' }, { id: 0, naam: 'Niet inplannen' }], 3) + '</select>') +
        (lease ? veld('Looptijd in maanden', '<input type="number" name="looptijd" min="1" value="' + (t.looptijd || 48) + '">') +
          '<label class="vink adg-field--full"><input type="checkbox" name="vervanging" checked>Herinnering 6 maanden voor het einde van het contract</label>' : '') + '</div>',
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
      inhoud: '<div class="adg-fieldgrid">' + veld('Reden', '<select name="reden">' + ui.opties(CRM.VERLIESREDENEN) + '</select>', true) +
        veld('Toelichting', '<textarea name="toelichting"></textarea>', true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet op verloren', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          metOngedaan(t, bedrijfsnaam(t) + ' staat op verloren', function () { CRM.traject.verlies(t, w.reden, w.toelichting); });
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
      inhoud: '<div class="adg-fieldgrid"><div class="adg-field adg-field--full"><span class="adg-label">Opnieuw contact over</span>' +
        ui.segment('Opnieuw contact over', snel.map(function (s) { return [s[0], s[1]]; }), 6, 'data-snel') + '</div>' +
        veld('Datum', '<input type="date" name="datum" value="' + D.plusMaanden(D.vandaag(), 6) + '">', true) +
        veld('Waarover', '<input name="tekst" placeholder="Leasecontract loopt tot maart 2028">', true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Zet op later', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          if (!w.datum) return false;
          metOngedaan(t, function () {
            return t.status === 'open'
              ? bedrijfsnaam(t) + ' blijft op het bord, actie op ' + D.lang(w.datum)
              : bedrijfsnaam(t) + ' komt terug op ' + D.lang(w.datum);
          }, function () { CRM.traject.parkeer(t, w.datum, w.tekst); });
        }
      }]
    });
    var datum = h.el.querySelector('[name=datum]');
    ADGApps.segmented(h.el);
    h.el.querySelector('[data-snel]').addEventListener('adg:segment', function (e) {
      datum.value = D.plusMaanden(D.vandaag(), Number(e.detail.value));
    });
    datum.addEventListener('input', function () { h.el.querySelectorAll('[data-snel] button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); });
  };

  CRM.registreer('trajecten', { render: render, ververs: teken, klasse: 'crm-bordpagina', zoekt: true });
})();
