/* CRM zakelijk, opvolging: de dagstart van de accountmanager (#/opvolging) en de dialoog
   waarmee elk scherm een herinnering maakt of wijzigt (CRM.open.herinnering). */
(function () {
  'use strict';

  var CRM = window.CRM, D = CRM.datum, ui = CRM.ui, esc = ui.esc;
  var LATER_STAP = 25, ZONDER_STAP = 8;

  /* Filters en weergave blijven staan tussen ververs() en routewissels */
  var staat = { voor: null, soort: 'alle', tab: 'todo', later: LATER_STAP, zonder: ZONDER_STAP };

  /* ---------- Hulpjes ---------- */
  function voorId() { return staat.voor || CRM.gebruiker(); }
  function hoortBij(behandelaarId) { var v = voorId(); return v === 'iedereen' || behandelaarId === v; }
  function mailNaam(id) { var m = CRM.MAIL.find(function (x) { return x.id === id; }); return m ? m.naam : ''; }
  function dagen(n) { return n === 1 ? '1 dag' : n + ' dagen'; }
  function idNr(id) { return Number(String(id).replace(/\D/g, '')) || 0; }
  function later(a, b) { return a > b ? a : b; }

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
      '<div class="opv-form">' +
        '<div class="veld"><span class="veld__label">Soort</span><div class="chips opv-soorten"></div></div>' +
        '<div class="veld"><label for="opv-tekst">Wat</label><input id="opv-tekst" name="tekst" type="text" autocomplete="off" value="' + esc(bron.tekst || '') + '"></div>' +
        '<div class="veld"><label for="opv-datum">Wanneer</label>' +
          '<div class="opv-wanneer"><input id="opv-datum" name="datum" type="date" value="' + esc(datum) + '">' +
          '<div class="chips opv-snel">' + snelkeuzes().map(function (k) {
            return '<button type="button" class="chip" data-snel="' + k.datum + '">' + esc(k.tekst) + '</button>';
          }).join('') + '</div></div></div>' +
        '<div class="velden">' +
          '<div class="veld"><label for="opv-voor">Voor wie</label><select id="opv-voor" name="voor">' + ui.opties(CRM.BEHANDELAARS, voor) + '</select></div>' +
          '<div class="veld"><span class="veld__label">Mail</span>' +
            '<div class="opv-mailtip" data-tip="De mail gaat de deur uit zodra het CRM op de server draait."><div class="keuze opv-mail">' +
            CRM.MAIL.map(function (m) { return '<button type="button" data-mail="' + m.id + '">' + esc(m.naam) + '</button>'; }).join('') +
            '</div></div></div>' +
        '</div>' +
        '<div class="veld"><span class="veld__label">Bij wie</span><div class="opv-bij"></div></div>' +
        '<label class="opv-vinkje"><input type="checkbox" name="jaarlijks"' + (s.jaarlijks ? ' checked' : '') + '> Elk jaar herhalen</label>' +
      '</div>');

    var tekstVeld = inhoud.querySelector('[name="tekst"]');
    var datumVeld = inhoud.querySelector('[name="datum"]');
    var jaarVeld = inhoud.querySelector('[name="jaarlijks"]');

    function tekenSoorten() {
      inhoud.querySelector('.opv-soorten').innerHTML = CRM.HERINNERINGEN.map(function (h) {
        return '<button type="button" class="chip' + (h.soort === s.soort ? ' is-actief' : '') + '" data-soort="' + esc(h.soort) + '" aria-pressed="' + (h.soort === s.soort) + '">' +
          ui.icoon(h.icoon, true) + esc(h.soort) + '</button>';
      }).join('');
    }
    function tekenMail() {
      inhoud.querySelectorAll('[data-mail]').forEach(function (b) {
        var aan = b.getAttribute('data-mail') === s.mail;
        b.classList.toggle('is-actief', aan); b.setAttribute('aria-pressed', String(aan));
      });
    }
    function tekenSnel() {
      inhoud.querySelectorAll('[data-snel]').forEach(function (b) { b.classList.toggle('is-actief', b.getAttribute('data-snel') === datumVeld.value); });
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
        return '<button type="button" data-bedrijf="' + esc(b.id) + '"><span class="vet">' + esc(b.naam) + '</span>' +
          (b.plaats ? '<span class="klein zacht">' + esc(b.plaats) + '</span>' : '') + '</button>';
      }).join('') : '<p class="klein zacht opv-suggesties__leeg">Geen bedrijf gevonden.</p>';
    }
    function tekenBij() {
      var bij = inhoud.querySelector('.opv-bij');
      var b = s.bedrijfId ? CRM.store.vind('bedrijven', s.bedrijfId) : null;
      if (!b) {
        bij.innerHTML = '<div class="zoekveld">' + ui.icoon('zoek') + '<input type="search" class="invoer opv-zoek" placeholder="Zoek een bedrijf op naam of plaats" autocomplete="off" value="' + esc(s.zoek) + '"></div>' +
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
        (s.vastBedrijf ? '' : '<button type="button" class="knop knop--stil knop--klein" data-actie="ander-bedrijf">Ander bedrijf</button>') + '</div>';
      if (!s.vastContact) {
        var contacten = CRM.contactenVan(b.id).map(function (x) { return { id: x.id, naam: CRM.naam(x) + (x.functie ? ', ' + x.functie : '') }; });
        if (contacten.length) {
          html += '<select class="invoer opv-contact" name="contactId" aria-label="Contactpersoon">' + ui.opties(contacten, s.contactId, 'Geen contactpersoon') + '</select>';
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
      if (!s.mailAangeraakt) { s.mail = verjaardag ? 'ochtend' : 'geen'; tekenMail(); }
      if (!verjaardag && s.autoTekst && tekstVeld.value === s.autoTekst) { tekstVeld.value = ''; s.autoTekst = ''; }
      tekenSoorten();
      verjaardagVoorinvullen();
    }

    inhoud.addEventListener('click', function (e) {
      var k = e.target.closest('button');
      if (!k) return;
      if (k.hasAttribute('data-soort')) zetSoort(k.getAttribute('data-soort'));
      else if (k.hasAttribute('data-mail')) { s.mail = k.getAttribute('data-mail'); s.mailAangeraakt = true; tekenMail(); }
      else if (k.hasAttribute('data-snel')) { datumVeld.value = k.getAttribute('data-snel'); tekenSnel(); }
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
      else if (e.target === datumVeld) tekenSnel();
    });
    inhoud.addEventListener('change', function (e) {
      if (e.target === jaarVeld) { s.jaarlijks = jaarVeld.checked; s.jaarAangeraakt = true; }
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

    tekenSoorten(); tekenMail(); tekenSnel(); tekenBij();
    if (!bestaand) verjaardagVoorinvullen();

    function bewaar(d) {
      var w = ui.waarden(d);
      var fout = false;
      tekstVeld.classList.toggle('opv-fout', !w.tekst);
      datumVeld.classList.toggle('opv-fout', !w.datum);
      if (!w.tekst) { tekstVeld.focus(); fout = true; }
      else if (!w.datum) { datumVeld.focus(); fout = true; }
      if (fout) return false;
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
    var vorig = { datum: h.datum, klaar: h.klaar, klaarOp: h.klaarOp };
    CRM.herinnering.rondAf(h);
    var vervolg = null;
    ui.toast('Afgevinkt', { tekst: 'Ongedaan maken', doe: function () {
      if (vervolg) vervolg.sluit();
      var x = CRM.store.vind('herinneringen', h.id);
      if (x) { Object.assign(x, vorig); CRM.store.bewaar('herinneringen', x); }
    } });
    var t = h.trajectId ? CRM.store.vind('trajecten', h.trajectId) : null;
    if (t && (h.soort === 'Opvolgen' || h.soort === 'Afspraak')) vervolg = watGebeurd(h, t);
  }

  /* Na het afvinken van een opvolging of afspraak: wat is er gebeurd, en wat is de volgende stap */
  function watGebeurd(h, t) {
    var b = CRM.store.vind('bedrijven', t.bedrijfId);
    var nu = D.vandaag();
    var s = { soort: h.soort === 'Afspraak' ? 'Bezoek' : 'Gebeld', volgende: '' };
    var VOLGENDE = [
      { id: '', tekst: 'Geen' },
      { id: D.plus(nu, 1), tekst: 'Morgen' },
      { id: D.plus(nu, 7), tekst: 'Over een week' },
      { id: D.plusMaanden(nu, 1), tekst: 'Over een maand' }
    ];
    var inhoud = ui.el(
      '<div class="opv-form">' +
        '<div class="chips opv-act"></div>' +
        '<div class="veld"><label for="opv-act-tekst">Notitie</label><textarea id="opv-act-tekst" name="tekst" rows="3"></textarea></div>' +
        '<div class="veld"><span class="veld__label">Volgende actie</span><div class="keuze opv-volgende">' +
          VOLGENDE.map(function (v) { return '<button type="button" data-volgende="' + v.id + '">' + esc(v.tekst) + '</button>'; }).join('') +
        '</div></div>' +
      '</div>');
    function teken() {
      inhoud.querySelector('.opv-act').innerHTML = CRM.ACTIVITEITEN.map(function (a) {
        return '<button type="button" class="chip' + (a.soort === s.soort ? ' is-actief' : '') + '" data-act="' + esc(a.soort) + '" aria-pressed="' + (a.soort === s.soort) + '">' +
          ui.icoon(a.icoon, true) + esc(a.soort) + '</button>';
      }).join('');
      inhoud.querySelectorAll('[data-volgende]').forEach(function (k) { k.classList.toggle('is-actief', k.getAttribute('data-volgende') === s.volgende); });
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
          var log = { trajectId: t.id, soort: s.soort, tekst: w.tekst || h.tekst };
          if (h.contactId) log.contactId = h.contactId;
          CRM.activiteit.log(log);
          if (s.volgende) {
            CRM.herinnering.nieuw({
              soort: 'Opvolgen', datum: s.volgende, tekst: h.soort === 'Afspraak' ? 'Opvolgen na afspraak' : h.tekst,
              voor: h.voor, trajectId: t.id, bedrijfId: h.bedrijfId || t.bedrijfId, contactId: h.contactId || t.contactId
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
  function groepen(lijst) {
    var nu = D.vandaag(), morgen = D.plus(nu, 1), zondag = D.plus(D.maandag(nu), 6), volgendeZondag = D.plus(zondag, 7);
    var g = [
      { id: 'telaat', naam: 'Te laat', items: [] },
      { id: 'vandaag', naam: 'Vandaag', items: [] },
      { id: 'morgen', naam: 'Morgen', items: [] },
      { id: 'week', naam: 'Deze week', items: [] },
      { id: 'volgende', naam: 'Volgende week', items: [] },
      { id: 'later', naam: 'Later', items: [] }
    ];
    lijst.forEach(function (h) {
      var d = h.datum;
      var i = d < nu ? 0 : d === nu ? 1 : d === morgen ? 2 : d <= zondag ? 3 : d <= volgendeZondag ? 4 : 5;
      g[i].items.push(h);
    });
    return g.filter(function (x) { return x.items.length; });
  }

  function datumHtml(h) {
    var n = D.verschil(D.vandaag(), h.datum);
    if (n > 0) return '<span class="opv-datum opv-datum--laat">' + dagen(n) + ' te laat</span>';
    return '<span class="opv-datum">' + esc(D.relatief(h.datum)) + '</span>';
  }

  function wieHtml(h) {
    var wie = voorId() === 'iedereen' ? CRM.behandelaar(h.voor) : null;
    return wie ? '<span class="opv-wie" title="' + esc(wie.naam || wie.kort) + '">' + esc(wie.initialen) + '</span>' : '';
  }
  function regelHtml(h) {
    var k = koppeling(h), soort = CRM.herinnering.soort(h.soort);
    var sub = [k.bedrijf ? esc(k.bedrijf.naam) : '', k.contact ? esc(CRM.naam(k.contact)) : ''].filter(Boolean).join(' · ');
    return '<li class="opv-regel" data-id="' + esc(h.id) + '">' +
      '<button type="button" class="opv-vink" data-actie="vink" aria-label="Afvinken">' + ui.icoon('vink', true) + '</button>' +
      '<div class="opv-regel__tekst"><button type="button" class="opv-titel" data-actie="open">' + esc(h.tekst) + '</button>' +
        (sub ? '<div class="klein zacht">' + sub + '</div>' : '') + '</div>' +
      '<div class="opv-regel__rechts">' +
        wieHtml(h) +
        datumHtml(h) +
        '<button type="button" class="knop-icoon" data-actie="meer" aria-label="Meer">' + ui.icoon('meer') + '</button>' +
      '</div></li>';
  }

  function afgerondHtml(h) {
    var k = koppeling(h), soort = CRM.herinnering.soort(h.soort);
    var sub = [k.bedrijf ? esc(k.bedrijf.naam) : '', k.contact ? esc(CRM.naam(k.contact)) : ''].filter(Boolean).join(' · ');
    return '<li class="opv-regel opv-regel--klaar" data-id="' + esc(h.id) + '">' +
      '<span class="opv-vink is-klaar">' + ui.icoon('vink', true) + '</span>' +
      '<div class="opv-regel__tekst"><button type="button" class="opv-titel" data-actie="open">' + esc(h.tekst) + '</button>' +
        (sub ? '<div class="klein zacht">' + sub + '</div>' : '') + '</div>' +
      '<div class="opv-regel__rechts">' +
        wieHtml(h) +
        '<span class="opv-datum">Afgevinkt ' + esc(D.relatief(h.klaarOp)) + '</span>' +
        '<button type="button" class="knop knop--secundair knop--klein" data-actie="heropen">Heropen</button>' +
      '</div></li>';
  }

  function verjaardagenHtml() {
    var nu = D.vandaag(), grens = D.plus(nu, 30);
    var bedrijven = {};
    CRM.store.alle('bedrijven').forEach(function (b) { if (hoortBij(b.accountmanager)) bedrijven[b.id] = b; });
    var rijen = CRM.store.alle('contacten').filter(function (c) { return c.verjaardag && bedrijven[c.bedrijfId]; })
      .map(function (c) { return { c: c, b: bedrijven[c.bedrijfId], datum: D.volgendeVerjaardag(c.verjaardag) }; })
      .filter(function (r) { return r.datum && r.datum <= grens; })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : CRM.naam(a.c).localeCompare(CRM.naam(b.c), 'nl'); });
    var html = '<section class="kaart opv-kaart"><div class="kaart__kop"><h2>Verjaardagen</h2></div>';
    if (!rijen.length) return html + '<p class="zacht">Niemand jarig in de komende 30 dagen.</p></section>';
    html += '<ul class="opv-zijlijst">' + rijen.map(function (r) {
      var bestaand = CRM.store.waar('herinneringen', function (h) { return h.soort === 'Verjaardag' && h.contactId === r.c.id && !h.klaar; })[0];
      var n = D.verschil(r.datum, nu);
      var wanneer = n === 0 ? '<span class="badge badge--amber">Vandaag</span>' : n === 1 ? '<span class="badge">Morgen</span>' :
        '<span class="opv-datum">' + esc(D.dag(r.datum).slice(0, 2) + ' ' + D.kort(r.datum)) + '</span>';
      var actie = bestaand
        ? '<button type="button" class="knop-icoon" data-actie="wijzig" data-id="' + esc(bestaand.id) + '" aria-label="Herinnering wijzigen" data-tip="' +
            esc(mailNaam(bestaand.mail || 'geen')) + '">' +
            ui.icoon(bestaand.mail && bestaand.mail !== 'geen' ? 'mail' : 'bel', true) + '</button>'
        : '<button type="button" class="knop knop--secundair knop--klein" data-actie="verjaardag" data-contact="' + esc(r.c.id) + '" data-datum="' + r.datum + '">Herinnering</button>';
      return '<li class="opv-zijregel">' +
        '<div class="opv-zijregel__tekst"><div class="vet">' + esc(CRM.naam(r.c)) + '</div><div class="klein zacht">' + esc(r.b.naam) + '</div></div>' +
        '<div class="opv-zijregel__rechts">' + wanneer + actie + '</div></li>';
    }).join('') + '</ul>';
    return html + '</section>';
  }

  function zonderHtml() {
    var rijen = CRM.store.waar('trajecten', function (t) { return CRM.traject.isLopend(t) && hoortBij(t.behandelaar) && !CRM.traject.volgendeActie(t); })
      .map(function (t) { return { t: t, b: CRM.bedrijfVan(t), dagen: CRM.traject.dagenInFase(t) }; })
      .sort(function (a, b) { return b.dagen - a.dagen; });
    var html = '<section class="kaart opv-kaart"><div class="kaart__kop"><h2>Trajecten zonder vervolgactie</h2>' +
      (rijen.length ? '<span class="opv-aantal">' + rijen.length + '</span>' : '') + '</div>';
    if (!rijen.length) return html + '<p class="zacht">Elk traject heeft een vervolgactie.</p></section>';
    html += '<ul class="opv-zijlijst">' + rijen.slice(0, staat.zonder).map(function (r) {
      return '<li class="opv-zijregel">' +
        '<div class="opv-zijregel__tekst"><button type="button" class="opv-titel" data-actie="traject" data-traject="' + esc(r.t.id) + '">' + esc(r.b ? r.b.naam : CRM.auto(r.t)) + '</button>' +
        '<div class="klein zacht">' + esc((CRM.fase(r.t.fase) || {}).naam || '') + ' · ' + dagen(r.dagen) + '</div></div>' +
        '<div class="opv-zijregel__rechts">' + (voorId() === 'iedereen' ? ui.avatar(r.t.behandelaar) : '') +
        '<button type="button" class="knop knop--secundair knop--klein" data-actie="plan" data-traject="' + esc(r.t.id) + '">Plan</button></div></li>';
    }).join('') + '</ul>';
    if (rijen.length > staat.zonder) html += '<button type="button" class="knop knop--stil knop--klein opv-meer" data-actie="meer-zonder">Toon meer</button>';
    return html + '</section>';
  }

  function render(el) {
    var nu = D.vandaag(), grens = D.plus(nu, -30), gebruiker = CRM.gebruiker();
    var mijn = CRM.store.waar('herinneringen', function (h) { return hoortBij(h.voor); });
    var basis = staat.tab === 'todo'
      ? mijn.filter(function (h) { return !h.klaar; })
      : mijn.filter(function (h) { return h.klaar && h.klaarOp && h.klaarOp >= grens; });
    var lijst = staat.soort === 'alle' ? basis : basis.filter(function (h) { return h.soort === staat.soort; });

    /* Voor wie: jijzelf eerst, dan de andere drie, dan iedereen */
    var personen = [CRM.behandelaar(gebruiker)].concat(CRM.BEHANDELAARS.filter(function (b) { return b.id !== gebruiker; }));
    var voorChips = personen.map(function (b) {
      return '<button type="button" class="chip' + (voorId() === b.id ? ' is-actief' : '') + '" data-actie="voor" data-waarde="' + b.id + '">' + esc(b.kort) + '</button>';
    }).join('') + '<button type="button" class="chip' + (voorId() === 'iedereen' ? ' is-actief' : '') + '" data-actie="voor" data-waarde="iedereen">Iedereen</button>';
    var soortOpties = '<option value="alle">Alle soorten</option>' +
      CRM.HERINNERINGEN.map(function (x) {
        var n = basis.filter(function (h) { return h.soort === x.soort; }).length;
        return '<option value="' + esc(x.soort) + '"' + (staat.soort === x.soort ? ' selected' : '') + '>' + esc(x.soort) + ' (' + n + ')</option>';
      }).join('');

    var lijstHtml;
    if (staat.tab === 'todo') {
      var g = groepen(lijst.slice().sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : idNr(a.id) - idNr(b.id); }));
      lijstHtml = g.length ? g.map(function (x) {
        var items = x.id === 'later' ? x.items.slice(0, staat.later) : x.items;
        return '<section class="opv-groep opv-groep--' + x.id + '"><h2 class="opv-groep__kop">' + esc(x.naam) + ' <span class="opv-aantal">' + x.items.length + '</span></h2>' +
          '<ul class="kaart kaart--strak opv-lijst">' + items.map(regelHtml).join('') + '</ul>' +
          (x.id === 'later' && x.items.length > staat.later ? '<button type="button" class="knop knop--secundair knop--klein opv-meer" data-actie="meer-later">Toon meer</button>' : '') +
          '</section>';
      }).join('') : '<div class="kaart leeg">Niets te doen.</div>';
    } else {
      var klaar = lijst.slice().sort(function (a, b) { return a.klaarOp < b.klaarOp ? 1 : a.klaarOp > b.klaarOp ? -1 : idNr(b.id) - idNr(a.id); });
      lijstHtml = klaar.length ? '<ul class="kaart kaart--strak opv-lijst">' + klaar.map(afgerondHtml).join('') + '</ul>'
        : '<div class="kaart leeg">Niets afgevinkt in de afgelopen 30 dagen.</div>';
    }

    var w = ui.el('<div class="opv">' +
      '<div class="paginakop"><h1>Opvolging</h1><div class="paginakop__acties">' +
        '<select class="invoer opv-soortkeuze" aria-label="Soort">' + soortOpties + '</select>' +
        '<button type="button" class="knop knop--primair" data-actie="nieuw">Nieuwe herinnering</button></div></div>' +
      '<div class="filters"><div class="chips" role="group" aria-label="Voor wie">' + voorChips + '</div>' +
        '<div class="keuze">' +
          '<button type="button" data-actie="tab" data-waarde="todo" class="' + (staat.tab === 'todo' ? 'is-actief' : '') + '">Te doen</button>' +
          '<button type="button" data-actie="tab" data-waarde="klaar" class="' + (staat.tab === 'klaar' ? 'is-actief' : '') + '">Afgerond</button>' +
        '</div></div>' +
      '<div class="opv-raster">' +
        '<div class="opv-hoofd">' + lijstHtml + '</div>' +
        '<aside class="opv-zij">' + verjaardagenHtml() + zonderHtml() + '</aside>' +
      '</div></div>');

    w.addEventListener('click', klik);
    w.querySelector('.opv-soortkeuze').addEventListener('change', function (e) { staat.soort = e.target.value; staat.later = LATER_STAP; render(document.getElementById('pagina')); });
    el.innerHTML = '';
    el.appendChild(w);
  }

  function klik(e) {
    var k = e.target.closest('[data-actie]');
    if (!k) return;
    var actie = k.getAttribute('data-actie'), waarde = k.getAttribute('data-waarde');
    var rij = k.closest('[data-id]');
    var h = rij ? CRM.store.vind('herinneringen', rij.getAttribute('data-id')) : null;
    var pagina = document.getElementById('pagina');
    switch (actie) {
      case 'nieuw': CRM.open.herinnering({}); break;
      case 'voor':
        staat.voor = waarde === CRM.gebruiker() ? null : waarde;
        staat.later = LATER_STAP; staat.zonder = ZONDER_STAP;
        render(pagina); break;
      case 'tab': staat.tab = waarde; render(pagina); break;
      case 'meer-later': staat.later += LATER_STAP; ververs(); break;
      case 'meer-zonder': staat.zonder += ZONDER_STAP; ververs(); break;
      case 'vink': if (h) vinkAf(h); break;
      case 'heropen':
        if (h) { CRM.herinnering.heropen(h); ui.toast('Heropend'); }
        break;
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
      case 'wijzig': CRM.open.herinnering({ id: k.getAttribute('data-id') }); break;
      case 'verjaardag':
        var c = CRM.store.vind('contacten', k.getAttribute('data-contact'));
        if (c) CRM.open.herinnering({ soort: 'Verjaardag', contactId: c.id, bedrijfId: c.bedrijfId, datum: k.getAttribute('data-datum'), jaarlijks: true, mail: 'ochtend', tekst: 'Verjaardag ' + CRM.naam(c) });
        break;
      case 'plan': CRM.open.herinnering({ trajectId: k.getAttribute('data-traject') }); break;
      case 'traject': CRM.open.traject(k.getAttribute('data-traject')); break;
    }
  }

  function ververs() {
    var el = document.getElementById('pagina'), top = el.scrollTop;
    render(el);
    el.scrollTop = top;
  }

  CRM.registreer('opvolging', { render: function (el) { render(el); }, ververs: ververs });
})();
