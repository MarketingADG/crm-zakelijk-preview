/* CRM zakelijk, opvolging: de dagstart van de accountmanager (#/opvolging) en de dialoog
   waarmee elk scherm een herinnering maakt of wijzigt (CRM.open.herinnering).
   Opbouw volgens het DS-scherm SchermOpvolging: per groep een kaart (Te laat, Vandaag, Deze week, ...),
   per regel vinkje, bedrijf met de taak eronder, soort, datum en behandelaar. */
(function () {
  'use strict';

  var CRM = window.CRM, D = CRM.datum, ui = CRM.ui, esc = ui.esc;
  var LATER_STAP = 25, ZONDER_STAP = 8;

  /* Filters blijven staan tussen ververs() en routewissels. voor: null = mijn, 'iedereen' = alle behandelaars */
  var staat = { voor: null, soort: 'alle', later: LATER_STAP, zonder: ZONDER_STAP };

  /* Iconen per soort, zoals in het DS-scherm */
  var SOORT_ICOON = { 'Opvolgen': 'repeat', 'Afspraak': 'calendar', 'Verjaardag': 'cake', 'Na aflevering': 'car', 'Vervanging': 'refresh', 'Persoonlijk': 'user' };

  /* ---------- Hulpjes ---------- */
  function voorId() { return staat.voor || CRM.gebruiker(); }
  function hoortBij(behandelaarId) { var v = voorId(); return v === 'iedereen' || behandelaarId === v; }
  function idNr(id) { return Number(String(id).replace(/\D/g, '')) || 0; }
  function later(a, b) { return a > b ? a : b; }
  function soortIcoon(soort) { return SOORT_ICOON[soort] || 'repeat'; }
  function soortPil(soort) { return ui.pil(soortIcoon(soort), soort, 'muted'); }
  function dagen(n) { return n === 1 ? '1 dag' : n + ' dagen'; }
  /* Rondje met initialen zoals in de rijen van het DS-scherm: klein, zonder brand-variant */
  function avatar(behandelaarId) {
    var b = CRM.behandelaar(behandelaarId);
    return b ? '<span class="adg-avatar adg-avatar--sm" title="' + esc(b.kort || b.naam) + '">' + CRM.gezicht(b) + '</span>' : '';
  }
  function klein(s) { s = String(s || ''); return s ? s.charAt(0).toLowerCase() + s.slice(1) : ''; }

  function snelkeuzes() {
    var nu = D.vandaag();
    return [
      { tekst: 'Morgen', datum: D.plus(nu, 1) },
      { tekst: 'Over een week', datum: D.plus(nu, 7) },
      { tekst: 'Over een maand', datum: D.plusMaanden(nu, 1) },
      { tekst: 'Over 3 maanden', datum: D.plusMaanden(nu, 3) },
      { tekst: 'Over 6 maanden', datum: D.plusMaanden(nu, 6) },
      { tekst: 'Over een jaar', datum: D.plusMaanden(nu, 12) },
      { tekst: 'Over 2 jaar', datum: D.plusMaanden(nu, 24) }
    ];
  }

  /* Bedrijf en contact van een herinnering: rechtstreeks gekoppeld of via het traject */
  function koppeling(h) {
    var t = h.trajectId ? CRM.store.vind('trajecten', h.trajectId) : null;
    var b = CRM.store.vind('bedrijven', h.bedrijfId || (t && t.bedrijfId)) || null;
    var c = CRM.store.vind('contacten', h.contactId || (t && t.contactId)) || null;
    return { traject: t, bedrijf: b, contact: c };
  }

  /* ---------- Dialoog: herinnering maken of wijzigen ---------- */
  CRM.open.herinnering = function (velden) {
    velden = velden || {};
    var bestaand = velden.id ? CRM.store.vind('herinneringen', velden.id) : null;
    if (velden.id && !bestaand) { ui.toast('Deze herinnering bestaat niet meer.'); return; }
    var bron = bestaand || velden;
    var t = bron.trajectId ? CRM.store.vind('trajecten', bron.trajectId) : null;
    var cBron = bron.contactId ? CRM.store.vind('contacten', bron.contactId) : null;

    var s = {
      soort: bron.soort || 'Opvolgen',
      mail: bron.mail || 'geen',
      jaarlijks: bron.jaarlijks != null ? !!bron.jaarlijks : (bron.soort === 'Verjaardag'),
      trajectId: t ? t.id : null,
      bedrijfId: bron.bedrijfId || (t && t.bedrijfId) || (cBron && cBron.bedrijfId) || null,
      contactId: bron.contactId || (t && t.contactId) || null,
      /* vast: gekoppeld bij openen, dan geen zoekveld en geen wissel */
      vastBedrijf: !!(bron.bedrijfId || t || cBron),
      vastContact: !!(bron.contactId || t),
      mailAangeraakt: bron.mail != null,
      jaarAangeraakt: bron.jaarlijks != null,
      autoTekst: '',
      zoek: ''
    };
    var contact0 = s.contactId ? CRM.store.vind('contacten', s.contactId) : null;
    var datum = bron.datum ||
      (s.soort === 'Verjaardag' && contact0 && contact0.verjaardag ? D.volgendeVerjaardag(contact0.verjaardag) : D.plus(D.vandaag(), 1));
    var voor = bron.voor || (t ? t.behandelaar : CRM.gebruiker());

    var inhoud = ui.el(
      '<div class="adg-stack opv-form">' +
        '<div class="adg-field"><span class="adg-label" id="opv-soort-l">Soort</span>' +
          '<div class="adg-segmented opv-soorten" role="group" aria-labelledby="opv-soort-l"></div></div>' +
        '<div class="adg-field"><label class="adg-label" for="opv-tekst">Wat</label>' +
          '<input class="adg-input" id="opv-tekst" name="tekst" type="text" autocomplete="off" value="' + esc(bron.tekst || '') + '"></div>' +
        '<div class="adg-field"><label class="adg-label" for="opv-datum">Wanneer</label>' +
          '<div class="adg-quickdate opv-snel" role="group" aria-label="Wanneer">' + snelkeuzes().map(function (k) {
            return '<button type="button" data-snel="' + k.datum + '" aria-pressed="false">' + esc(k.tekst) + '</button>';
          }).join('') +
          '<input class="adg-input adg-quickdate__custom" id="opv-datum" name="datum" type="date" value="' + esc(datum) + '"></div></div>' +
        '<div class="adg-fieldgrid">' +
          '<div class="adg-field"><label class="adg-label" for="opv-voor">Voor wie</label>' +
            '<select class="adg-select" id="opv-voor" name="voor">' + ui.opties(CRM.BEHANDELAARS, voor) + '</select></div>' +
          '<div class="adg-field"><span class="opv-labelrij"><label class="adg-label" for="opv-mail">Mail</label>' +
            '<span class="adg-tip"><button class="adg-tip__trigger" type="button" aria-label="Wanneer gaat de mail" aria-describedby="opv-mail-tip">' + ui.icoon('vraag', false, 18) + '</button>' +
            '<span class="adg-tip__bubble" role="tooltip" id="opv-mail-tip">Mail gaat de deur uit zodra het CRM op de server draait.</span></span></span>' +
            '<select class="adg-select" id="opv-mail" name="mail">' + ui.opties(CRM.MAIL, s.mail) + '</select></div>' +
        '</div>' +
        '<div class="adg-field"><span class="adg-label">Bij wie</span><div class="opv-bij"></div></div>' +
        '<label class="opv-vinkje"><input type="checkbox" name="jaarlijks"' + (s.jaarlijks ? ' checked' : '') + '>Elk jaar herhalen</label>' +
      '</div>');

    var tekstVeld = inhoud.querySelector('[name="tekst"]');
    var datumVeld = inhoud.querySelector('[name="datum"]');
    var mailVeld = inhoud.querySelector('[name="mail"]');
    var jaarVeld = inhoud.querySelector('[name="jaarlijks"]');

    function tekenSoorten() {
      inhoud.querySelector('.opv-soorten').innerHTML = CRM.HERINNERINGEN.map(function (h) {
        return '<button type="button" data-soort="' + esc(h.soort) + '" aria-pressed="' + (h.soort === s.soort) + '">' +
          ui.icoon(soortIcoon(h.soort), true) + esc(h.soort) + '</button>';
      }).join('');
    }
    function tekenSnel() {
      inhoud.querySelectorAll('[data-snel]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-snel') === datumVeld.value)); });
    }
    function suggesties() {
      var q = s.zoek.toLowerCase();
      if (!q) return [];
      return CRM.store.alle('bedrijven').filter(function (b) {
        return String(b.naam || '').toLowerCase().indexOf(q) > -1 || String(b.plaats || '').toLowerCase().indexOf(q) > -1;
      }).sort(function (a, b) {
        var aa = String(a.naam).toLowerCase().indexOf(q) === 0 ? 0 : 1, bb = String(b.naam).toLowerCase().indexOf(q) === 0 ? 0 : 1;
        return aa - bb || String(a.naam).localeCompare(String(b.naam), 'nl');
      }).slice(0, 8);
    }
    function tekenSuggesties() {
      var lijst = inhoud.querySelector('.opv-suggesties');
      if (!lijst) return;
      var rijen = suggesties();
      lijst.hidden = !s.zoek;
      lijst.innerHTML = rijen.length ? rijen.map(function (b) {
        return '<button type="button" data-bedrijf="' + esc(b.id) + '"><span class="opv-title">' + esc(b.naam) + '</span>' +
          (b.plaats ? '<span class="opv-sub">' + esc(b.plaats) + '</span>' : '') + '</button>';
      }).join('') : '<p class="opv-sub opv-suggesties__leeg">Geen bedrijf gevonden.</p>';
    }
    function tekenBij() {
      var bij = inhoud.querySelector('.opv-bij');
      var b = s.bedrijfId ? CRM.store.vind('bedrijven', s.bedrijfId) : null;
      if (!b) {
        bij.innerHTML = '<span class="adg-input-wrap">' + ui.icoon('zoek', false, 18) +
          '<input class="adg-input opv-zoek" name="zoek" type="search" placeholder="Naam of plaats" aria-label="Bedrijf zoeken" autocomplete="off" value="' + esc(s.zoek) + '"></span>' +
          '<div class="opv-suggesties" hidden></div>';
        tekenSuggesties();
        return;
      }
      var tr = s.trajectId ? CRM.store.vind('trajecten', s.trajectId) : null;
      var c = s.contactId ? CRM.store.vind('contacten', s.contactId) : null;
      var delen = [esc(b.naam) + (b.plaats ? ', ' + esc(b.plaats) : '')];
      if (s.vastContact && c) delen.push(esc(CRM.naam(c)));
      if (tr) delen.push(esc(CRM.auto(tr)) + ' (' + esc((CRM.fase(tr.fase) || {}).naam || '') + ')');
      var html = '<div class="opv-bij__regel">' + ui.icoon('gebouw', true) + '<span>' + delen.join(' · ') + '</span>' +
        (s.vastBedrijf ? '' : '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm" data-actie="ander-bedrijf">Ander bedrijf</button>') + '</div>';
      if (!s.vastContact) {
        var contacten = CRM.contactenVan(b.id).map(function (x) { return { id: x.id, naam: CRM.naam(x) + (x.functie ? ', ' + x.functie : '') }; });
        if (contacten.length) {
          html += '<select class="adg-select opv-contact" name="contactId" aria-label="Contactpersoon">' + ui.opties(contacten, s.contactId, 'Geen contactpersoon') + '</select>';
        }
      }
      bij.innerHTML = html;
    }

    /* Verjaardag: tekst en datum volgen het contact, jaarlijks en mail gaan mee aan tot iemand ze zelf zet */
    function verjaardagVoorinvullen() {
      if (s.soort !== 'Verjaardag') return;
      var c = s.contactId ? CRM.store.vind('contacten', s.contactId) : null;
      if (!c) return;
      var nieuw = 'Verjaardag ' + CRM.naam(c);
      if (!tekstVeld.value.trim() || tekstVeld.value === s.autoTekst) { tekstVeld.value = nieuw; s.autoTekst = nieuw; }
      if (!bron.datum && c.verjaardag) { datumVeld.value = D.volgendeVerjaardag(c.verjaardag); tekenSnel(); }
    }
    function zetSoort(soort) {
      s.soort = soort;
      var verjaardag = soort === 'Verjaardag';
      if (!s.jaarAangeraakt) { s.jaarlijks = verjaardag; jaarVeld.checked = verjaardag; }
      if (!s.mailAangeraakt) { s.mail = verjaardag ? 'ochtend' : 'geen'; mailVeld.value = s.mail; }
      if (!verjaardag && s.autoTekst && tekstVeld.value === s.autoTekst) { tekstVeld.value = ''; s.autoTekst = ''; }
      tekenSoorten();
      verjaardagVoorinvullen();
    }

    inhoud.addEventListener('click', function (e) {
      var k = e.target.closest('button');
      if (!k) return;
      if (k.hasAttribute('data-soort')) zetSoort(k.getAttribute('data-soort'));
      else if (k.hasAttribute('data-snel')) { datumVeld.value = k.getAttribute('data-snel'); veldGoed(datumVeld); tekenSnel(); }
      else if (k.hasAttribute('data-bedrijf')) {
        s.bedrijfId = k.getAttribute('data-bedrijf'); s.contactId = null; s.zoek = '';
        tekenBij();
      } else if (k.getAttribute('data-actie') === 'ander-bedrijf') {
        s.bedrijfId = null; s.contactId = null; s.zoek = '';
        tekenBij();
        var z = inhoud.querySelector('.opv-zoek'); if (z) z.focus();
      }
    });
    inhoud.addEventListener('input', function (e) {
      if (e.target.classList.contains('opv-zoek')) { s.zoek = e.target.value.trim(); tekenSuggesties(); }
      else if (e.target === datumVeld) { veldGoed(datumVeld); tekenSnel(); }
      else if (e.target === tekstVeld) veldGoed(tekstVeld);
    });
    inhoud.addEventListener('change', function (e) {
      if (e.target === jaarVeld) { s.jaarlijks = jaarVeld.checked; s.jaarAangeraakt = true; }
      else if (e.target === mailVeld) { s.mail = mailVeld.value; s.mailAangeraakt = true; }
      else if (e.target.classList.contains('opv-contact')) { s.contactId = e.target.value || null; verjaardagVoorinvullen(); }
      else if (e.target === datumVeld) tekenSnel();
    });
    /* Enter in het zoekveld kiest het eerste bedrijf in plaats van te bewaren */
    inhoud.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target.classList.contains('opv-zoek')) return;
      e.preventDefault(); e.stopPropagation();
      var eerste = inhoud.querySelector('[data-bedrijf]');
      if (eerste) eerste.click();
    });

    tekenSoorten(); tekenSnel(); tekenBij();
    if (!bestaand) verjaardagVoorinvullen();

    function veldGoed(v) { v.closest('.adg-field').classList.remove('is-invalid'); }
    function bewaar(d) {
      var w = ui.waarden(d);
      tekstVeld.closest('.adg-field').classList.toggle('is-invalid', !w.tekst);
      datumVeld.closest('.adg-field').classList.toggle('is-invalid', !w.datum);
      if (!w.tekst) { tekstVeld.focus(); return false; }
      if (!w.datum) { datumVeld.focus(); return false; }
      var velden2 = {
        soort: s.soort, tekst: w.tekst, datum: w.datum, voor: w.voor || CRM.gebruiker(),
        trajectId: s.trajectId, bedrijfId: s.bedrijfId, contactId: s.contactId,
        mail: s.mail, jaarlijks: !!w.jaarlijks
      };
      if (bestaand) {
        Object.assign(bestaand, velden2);
        CRM.store.bewaar('herinneringen', bestaand);
        ui.toast('Herinnering bewaard');
      } else {
        CRM.herinnering.nieuw(velden2);
        ui.toast('Herinnering staat op ' + D.kort(w.datum));
      }
    }

    var knoppen = [];
    if (bestaand) {
      knoppen.push({ tekst: 'Verwijderen', soort: 'gevaar', doe: function () { verwijder(bestaand); } });
    }
    knoppen.push({ tekst: 'Annuleren' }, { tekst: 'Bewaren', soort: 'primair', doe: bewaar });

    var dlg = ui.dialoog({ titel: bestaand ? 'Herinnering wijzigen' : 'Nieuwe herinnering', breed: true, inhoud: inhoud, knoppen: knoppen });
    dlg.el.classList.add('opv-dialoog');
    tekstVeld.focus();
    return dlg;
  };

  /* ---------- Handelingen op een herinnering ---------- */
  function verwijder(h) {
    var kopie = Object.assign({}, h);
    CRM.store.verwijder('herinneringen', h.id);
    ui.toast('Herinnering verwijderd', { tekst: 'Ongedaan maken', doe: function () { CRM.store.bewaar('herinneringen', kopie); } });
  }

  function verzet(h, datum) {
    var oud = h.datum;
    h.datum = datum;
    CRM.store.bewaar('herinneringen', h);
    ui.toast('Verzet naar ' + D.dag(datum) + ' ' + D.kort(datum), { tekst: 'Ongedaan maken', doe: function () {
      var x = CRM.store.vind('herinneringen', h.id); if (x) { x.datum = oud; CRM.store.bewaar('herinneringen', x); }
    } });
  }

  function vinkAf(h) {
    var vorig = { datum: h.datum, klaar: h.klaar, klaarOp: h.klaarOp, afgevinktOp: h.afgevinktOp || null };
    CRM.herinnering.rondAf(h);
    var vervolg = null;
    ui.toast('Afgevinkt', { tekst: 'Ongedaan maken', doe: function () {
      if (vervolg) vervolg.sluit();
      var x = CRM.store.vind('herinneringen', h.id);
      if (x) { Object.assign(x, vorig); CRM.store.bewaar('herinneringen', x); }
    } });
    /* Elke taak bij een traject of bedrijf vraagt hoe het ging; een losse persoonlijke taak niet */
    var t = h.trajectId ? CRM.store.vind('trajecten', h.trajectId) : null;
    if (t || h.bedrijfId) vervolg = watGebeurd(h, t);
  }
  /* Ook vanaf de bedrijfspagina */
  CRM.open.afvinken = vinkAf;

  /* Vinkje weer uit. Een jaarlijkse herinnering schoof bij het afvinken een jaar op; die gaat terug. */
  function heropen(h) {
    if (h.jaarlijks && !h.klaar) h.datum = D.plusMaanden(h.datum, -12);
    CRM.herinnering.heropen(h);
    ui.toast('Heropend');
  }

  /* Na het afvinken van een opvolging of afspraak: wat is er gebeurd, en wat is de volgende stap */
  function watGebeurd(h, t) {
    var bedrijfId = h.bedrijfId || (t && t.bedrijfId) || null, contactId = h.contactId || (t && t.contactId) || null;
    var b = bedrijfId ? CRM.store.vind('bedrijven', bedrijfId) : null;
    var nu = D.vandaag();
    var s = { soort: h.soort === 'Afspraak' ? 'Bezoek' : 'Gebeld', volgende: '' };
    var VOLGENDE = [
      { id: '', tekst: 'Geen' },
      { id: D.plus(nu, 1), tekst: 'Morgen' },
      { id: D.plus(nu, 7), tekst: 'Over een week' },
      { id: D.plusMaanden(nu, 1), tekst: 'Over een maand' }
    ];
    var inhoud = ui.el(
      '<div class="adg-stack opv-form">' +
        '<div class="adg-field"><span class="adg-label" id="opv-act-l">Contact</span>' +
          '<div class="adg-segmented opv-act" role="group" aria-labelledby="opv-act-l"></div></div>' +
        '<div class="adg-field"><label class="adg-label" for="opv-act-tekst">Hoe ging het</label>' +
          '<textarea class="adg-textarea" id="opv-act-tekst" name="tekst" rows="3"></textarea></div>' +
        '<div class="adg-field"><span class="adg-label" id="opv-volg-l">Volgende actie</span>' +
          '<div class="adg-quickdate opv-volgende" role="group" aria-labelledby="opv-volg-l">' +
          VOLGENDE.map(function (v) { return '<button type="button" data-volgende="' + v.id + '" aria-pressed="false">' + esc(v.tekst) + '</button>'; }).join('') +
        '</div></div>' +
      '</div>');
    function teken() {
      inhoud.querySelector('.opv-act').innerHTML = CRM.ACTIVITEITEN.map(function (a) {
        return '<button type="button" data-act="' + esc(a.soort) + '" aria-pressed="' + (a.soort === s.soort) + '">' +
          ui.icoon(a.icoon, true) + esc(a.soort) + '</button>';
      }).join('');
      inhoud.querySelectorAll('[data-volgende]').forEach(function (k) { k.setAttribute('aria-pressed', String(k.getAttribute('data-volgende') === s.volgende)); });
    }
    inhoud.addEventListener('click', function (e) {
      var k = e.target.closest('button');
      if (!k) return;
      if (k.hasAttribute('data-act')) s.soort = k.getAttribute('data-act');
      else if (k.hasAttribute('data-volgende')) s.volgende = k.getAttribute('data-volgende');
      teken();
    });
    teken();
    var dlg = ui.dialoog({
      titel: 'Wat is er gebeurd' + (b ? ' bij ' + b.naam : ''),
      inhoud: inhoud,
      knoppen: [
        { tekst: 'Overslaan' },
        { tekst: 'Bewaren', soort: 'primair', doe: function (d) {
          var w = ui.waarden(d);
          CRM.activiteit.log({ trajectId: t ? t.id : null, bedrijfId: bedrijfId, contactId: contactId, soort: s.soort, tekst: w.tekst || h.tekst });
          if (s.volgende) {
            CRM.herinnering.nieuw({
              soort: 'Opvolgen', datum: s.volgende, tekst: h.soort === 'Afspraak' ? 'Opvolgen na afspraak' : h.tekst,
              voor: h.voor, trajectId: t ? t.id : null, bedrijfId: bedrijfId, contactId: contactId
            });
          }
          ui.toast(s.volgende ? 'Vastgelegd, volgende actie ' + D.relatief(s.volgende) : 'Vastgelegd');
        } }
      ]
    });
    dlg.el.classList.add('opv-dialoog');
    return dlg;
  }

  /* ---------- Scherm ---------- */
  /* Een herinnering die vandaag is afgevinkt, staat als afgevinkte regel onder Vandaag en nergens anders */
  function vandaagAf(h, nu) { return h.afgevinktOp === nu && (h.klaar || h.jaarlijks); }

  function groepen(open, af) {
    var nu = D.vandaag(), zondag = D.plus(D.maandag(nu), 6), volgendeZondag = D.plus(zondag, 7);
    var g = [
      { id: 'telaat', naam: 'Te laat', toon: 'danger', items: [] },
      { id: 'vandaag', naam: 'Vandaag', toon: 'warning', items: [], af: af },
      { id: 'week', naam: 'Deze week', items: [] },
      { id: 'volgende', naam: 'Volgende week', items: [] },
      { id: 'later', naam: 'Later', items: [] }
    ];
    open.forEach(function (h) {
      var d = h.datum;
      g[d < nu ? 0 : d === nu ? 1 : d <= zondag ? 2 : d <= volgendeZondag ? 3 : 4].items.push(h);
    });
    return g.filter(function (x) { return x.items.length || x.id === 'vandaag'; });
  }

  /* Titel en regel eronder: het bedrijf met de taak, bij een verjaardag de jarige met bedrijf en functie */
  function teksten(h) {
    var k = koppeling(h);
    if (h.soort === 'Verjaardag' && k.contact) {
      return { titel: CRM.naam(k.contact), sub: [k.bedrijf && k.bedrijf.naam, klein(k.contact.functie)].filter(Boolean).join(', ') };
    }
    if (k.bedrijf) return { titel: k.bedrijf.naam, sub: h.tekst };
    return { titel: h.tekst, sub: k.contact ? CRM.naam(k.contact) : '' };
  }

  function regelHtml(h, klaar) {
    var tk = teksten(h);
    return '<li class="opv-row" data-id="' + esc(h.id) + '">' +
      '<button class="adg-check" type="button" role="checkbox" aria-checked="' + !!klaar + '" data-actie="' + (klaar ? 'heropen' : 'vink') + '" aria-label="' +
        esc(h.tekst) + (klaar ? ' weer openzetten' : ' afvinken') + '">' + ui.icoon('vink', true) + '</button>' +
      '<button type="button" class="opv-main" data-actie="open"><span class="opv-title' + (klaar ? ' adg-nextaction__done' : '') + '">' + esc(tk.titel) + '</span>' +
        (tk.sub ? '<span class="opv-sub">' + esc(tk.sub) + '</span>' : '') + '</button>' +
      '<span class="adg-pills">' + soortPil(h.soort) + (klaar ? ui.datumPil(h.afgevinktOp, true) : ui.datumPil(h.datum)) + '</span>' +
      avatar(h.voor) +
      (klaar ? '' : '<button type="button" class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm" data-actie="meer" aria-label="Verzetten of wijzigen">' + ui.icoon('meer') + '</button>') +
      '</li>';
  }

  function groepHtml(x, i) {
    var items = x.id === 'later' ? x.items.slice(0, staat.later) : x.items;
    var rijen = items.map(function (h) { return regelHtml(h, false); }).join('') +
      (x.af || []).map(function (h) { return regelHtml(h, true); }).join('');
    var n = x.items.length + (x.af || []).length;
    return '<section class="adg-card opv-group" aria-labelledby="opv-g' + i + '">' +
      '<h2 class="adg-card__title opv-head" id="opv-g' + i + '">' + esc(x.naam) +
        (n ? ' <span class="adg-badge' + (x.toon ? ' adg-badge--' + x.toon : '') + '">' + n + '</span>' : '') + '</h2>' +
      (rijen ? '<ul class="opv-list">' + rijen + '</ul>' : '<p class="opv-sub">Niets gepland voor vandaag.</p>') +
      (x.id === 'later' && x.items.length > staat.later ? '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm opv-meer" data-actie="meer-later">Toon meer</button>' : '') +
      '</section>';
  }

  /* Lopende trajecten zonder open herinnering: zelfde kaart, met een knop om de volgende stap te plannen */
  function zonderHtml() {
    var rijen = CRM.store.waar('trajecten', function (t) { return CRM.traject.isLopend(t) && hoortBij(t.behandelaar) && !CRM.traject.volgendeActie(t); })
      .map(function (t) { return { t: t, b: CRM.bedrijfVan(t), dagen: CRM.traject.dagenInFase(t) }; })
      .sort(function (a, b) { return b.dagen - a.dagen; });
    if (!rijen.length) return '';
    return '<section class="adg-card opv-group" aria-labelledby="opv-gz">' +
      '<h2 class="adg-card__title opv-head" id="opv-gz">Zonder vervolgactie <span class="adg-badge">' + rijen.length + '</span></h2>' +
      '<ul class="opv-list">' + rijen.slice(0, staat.zonder).map(function (r) {
        var f = CRM.fase(r.t.fase), auto = CRM.auto(r.t);
        return '<li class="opv-row">' +
          '<button type="button" class="opv-main" data-actie="traject" data-traject="' + esc(r.t.id) + '"><span class="opv-title">' + esc(r.b ? r.b.naam : auto) + '</span>' +
            (r.b && auto ? '<span class="opv-sub">' + esc(auto) + '</span>' : '') + '</button>' +
          '<span class="adg-pills">' + ui.pil('board', f ? f.naam : '', 'muted') + ui.pil('clock', dagen(r.dagen) + ' in fase') + '</span>' +
          avatar(r.t.behandelaar) +
          '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-actie="plan" data-traject="' + esc(r.t.id) + '">Plan</button></li>';
      }).join('') + '</ul>' +
      (rijen.length > staat.zonder ? '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm opv-meer" data-actie="meer-zonder">Toon meer</button>' : '') +
      '</section>';
  }

  /* Jarig in de komende 30 dagen zonder herinnering. Alleen als het voorkomt. */
  function jarigHtml() {
    var nu = D.vandaag(), grens = D.plus(nu, 30), bedrijven = {}, met = {};
    CRM.store.alle('bedrijven').forEach(function (b) { if (hoortBij(b.accountmanager)) bedrijven[b.id] = b; });
    CRM.store.alle('herinneringen').forEach(function (h) { if (h.soort === 'Verjaardag' && h.contactId && !h.klaar) met[h.contactId] = true; });
    var rijen = CRM.store.alle('contacten').filter(function (c) { return c.verjaardag && bedrijven[c.bedrijfId] && !met[c.id]; })
      .map(function (c) { return { c: c, b: bedrijven[c.bedrijfId], datum: D.volgendeVerjaardag(c.verjaardag) }; })
      .filter(function (r) { return r.datum && r.datum <= grens; })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : CRM.naam(a.c).localeCompare(CRM.naam(b.c), 'nl'); });
    if (!rijen.length) return '';
    return '<section class="adg-card opv-group" aria-labelledby="opv-gj">' +
      '<h2 class="adg-card__title opv-head" id="opv-gj">Jarig zonder herinnering <span class="adg-badge">' + rijen.length + '</span></h2>' +
      '<ul class="opv-list">' + rijen.map(function (r) {
        return '<li class="opv-row">' +
          '<div class="opv-main"><span class="opv-title">' + esc(CRM.naam(r.c)) + '</span><span class="opv-sub">' +
            esc([r.b.naam, klein(r.c.functie)].filter(Boolean).join(', ')) + '</span></div>' +
          '<span class="adg-pills">' + soortPil('Verjaardag') + ui.datumPil(r.datum) + '</span>' +
          avatar(r.b.accountmanager) +
          '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-actie="verjaardag" data-contact="' + esc(r.c.id) + '" data-datum="' + r.datum + '">Herinnering</button></li>';
      }).join('') + '</ul></section>';
  }

  function render(el) {
    var nu = D.vandaag();
    var mijn = CRM.store.waar('herinneringen', function (h) { return hoortBij(h.voor); });
    var past = function (h) { return staat.soort === 'alle' || h.soort === staat.soort; };
    var open = mijn.filter(function (h) { return !h.klaar && !vandaagAf(h, nu) && past(h); })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : idNr(a.id) - idNr(b.id); });
    var af = mijn.filter(function (h) { return vandaagAf(h, nu) && past(h); });

    /* Bovenaan: hoeveel taken van vandaag af zijn. Te laat telt mee, dat moet vandaag ook gebeuren. */
    var gedaan = mijn.filter(function (h) { return (h.afgevinktOp || h.klaarOp) === nu; }).length;
    var nogOpen = mijn.filter(function (h) { return !h.klaar && h.datum <= nu; }).length;
    var totaal = gedaan + nogOpen;
    var teller = totaal ? ui.pil('vink', gedaan + ' van ' + totaal + ' vandaag afgerond', gedaan === totaal ? 'done' : '') : '';

    /* Dezelfde vijf als het DS-scherm; Vervanging en Persoonlijk staan onder Alles */
    var soorten = [['alle', 'Alles'], ['Opvolgen', 'Opvolgen'], ['Afspraak', 'Afspraak'], ['Verjaardag', 'Verjaardag'], ['Na aflevering', 'Na aflevering']];
    var w = ui.el('<div class="opv">' +
      '<div class="adg-page__head"><div class="opv-kop"><h1 class="adg-page__title">Opvolging</h1>' + teller + '</div>' +
        '<div class="adg-row">' +
          ui.segment('Soort', soorten, staat.soort, 'data-filter="soort"') +
          ui.segment('Behandelaar', [['iedereen', 'Iedereen'], ['mijn', 'Mijn']], staat.voor === 'iedereen' ? 'iedereen' : 'mijn', 'data-filter="voor"') +
          '<button class="adg-btn adg-btn--primary adg-btn--icon adg-btn--sm" type="button" data-actie="nieuw" aria-label="Nieuwe herinnering" title="Nieuwe herinnering">' + ui.icoon('plus', false, 18) + '</button>' +
        '</div></div>' +
      '<div class="adg-stack">' + groepen(open, af).map(groepHtml).join('') + zonderHtml() + jarigHtml() + '</div>' +
      '</div>');

    w.addEventListener('click', klik);
    el.innerHTML = '';
    el.appendChild(w);
  }

  function klik(e) {
    var seg = e.target.closest('[data-filter] button');
    if (seg) {
      var filter = seg.parentNode.getAttribute('data-filter'), v = seg.getAttribute('data-value');
      if (filter === 'soort') staat.soort = v;
      else staat.voor = v === 'iedereen' ? 'iedereen' : null;
      staat.later = LATER_STAP; staat.zonder = ZONDER_STAP;
      ververs();
      return;
    }
    var k = e.target.closest('[data-actie]');
    if (!k) return;
    var actie = k.getAttribute('data-actie');
    var rij = k.closest('[data-id]');
    var h = rij ? CRM.store.vind('herinneringen', rij.getAttribute('data-id')) : null;
    switch (actie) {
      case 'nieuw': CRM.open.herinnering({}); break;
      case 'meer-later': staat.later += LATER_STAP; ververs(); break;
      case 'meer-zonder': staat.zonder += ZONDER_STAP; ververs(); break;
      case 'vink': if (h) vinkAf(h); break;
      case 'heropen': if (h) heropen(h); break;
      case 'open':
        if (!h) break;
        if (h.trajectId && CRM.store.vind('trajecten', h.trajectId)) CRM.open.traject(h.trajectId);
        else if (h.bedrijfId && CRM.store.vind('bedrijven', h.bedrijfId)) CRM.open.bedrijf(h.bedrijfId);
        else CRM.open.herinnering({ id: h.id });
        break;
      case 'meer':
        if (!h) break;
        e.stopPropagation(); /* anders sluit de documentklik het menu meteen weer */
        var basis = later(h.datum, D.vandaag());
        var kop = koppeling(h), tel = kop.contact && kop.contact.telefoon ? String(kop.contact.telefoon) : '';
        ui.menu(k, (tel ? [{ tekst: 'Bel ' + tel, doe: function () { window.location.href = 'tel:' + tel.replace(/[^\d+]/g, ''); } }] : []).concat([
          { tekst: 'Naar morgen', doe: function () { verzet(h, D.plus(D.vandaag(), 1)); } },
          { tekst: 'Een week later', doe: function () { verzet(h, D.plus(basis, 7)); } },
          { tekst: 'Een maand later', doe: function () { verzet(h, D.plusMaanden(basis, 1)); } },
          { tekst: 'Wijzigen', doe: function () { CRM.open.herinnering({ id: h.id }); } },
          { tekst: 'Verwijderen', doe: function () { verwijder(h); } }
        ]));
        break;
      case 'verjaardag':
        var c = CRM.store.vind('contacten', k.getAttribute('data-contact'));
        if (c) CRM.open.herinnering({ soort: 'Verjaardag', contactId: c.id, bedrijfId: c.bedrijfId, datum: k.getAttribute('data-datum'), jaarlijks: true, mail: 'ochtend', tekst: 'Verjaardag ' + CRM.naam(c) });
        break;
      case 'plan': CRM.open.herinnering({ trajectId: k.getAttribute('data-traject') }); break;
      case 'traject': CRM.open.traject(k.getAttribute('data-traject')); break;
    }
  }

  /* Opnieuw tekenen zonder dat de pagina naar boven springt: de scroll zit op .adg-main */
  function ververs() {
    var el = document.getElementById('pagina'), bak = document.querySelector('.adg-main'), top = bak ? bak.scrollTop : 0;
    render(el);
    if (bak) bak.scrollTop = top;
  }

  CRM.registreer('opvolging', { render: function (el) { render(el); }, ververs: ververs, klasse: 'opv-pagina' });
})();
