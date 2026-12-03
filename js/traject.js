/* CRM zakelijk, traject: de lade met één traject (CRM.open.traject) en het formulier voor een
   nieuw traject (CRM.open.nieuwTraject).
   Opmaak is de Lade uit het design system (adg-drawer--cards): kop met fase en temperatuur,
   contactpersoon en behandelaar, vier tabbladen met witte kaarten op grijs.
   Velden bewaren zodra ze veranderen; daarom geen knop Opslaan in de voet. */
(function () {
  'use strict';

  var CRM = window.CRM, ui = CRM.ui, D = CRM.datum, esc = ui.esc, icoon = ui.icoon;

  var AANHEF = ['De heer', 'Mevrouw'];
  var GETALLEN = { looptijd: true, kilometrage: true };
  var DATUMS = { verwachteAflevering: true, afleverdatum: true };
  /* Velden die nieuwTraject() ongezien doorgeeft als ze zijn voorgevuld */
  var DOORGEVEN = ['campagne', 'vestiging', 'leasemaatschappij', 'looptijd', 'kilometrage', 'verwachteAflevering', 'offerteGemaakt'];
  var TABS = [{ id: 'overzicht', naam: 'Overzicht' }, { id: 'gegevens', naam: 'Gegevens' }, { id: 'notities', naam: 'Notities' }, { id: 'bedrijf', naam: 'Bedrijf' }];
  /* Badgekleur per fase (index in CRM.FASEN), zoals in het ontwerp: Offerte is info, Order en Afgeleverd success */
  var FASE_TOON = ['', 'info', 'info', 'info', 'success', 'success'];
  var ROL_TOON = { Beslisser: 'info', Tekent: 'success' };
  var SNEL = [['morgen', 'Morgen'], ['over-2-dagen', 'Over 2 dagen'], ['over-een-week', 'Over een week'], ['over-2-weken', 'Over 2 weken'], ['over-een-maand', 'Over een maand']];

  /* De open trajectlade: { id, lade }. Eén module-brede luisteraar kijkt hiernaar. */
  var huidig = null;
  var logSoort = 'Gebeld';
  /* Gekozen tabblad. Blijft staan als dezelfde lade terugkomt (terug na "Open bedrijf"). */
  var tab = 'overzicht', laatsteId = null;
  /* Na "Model toevoegen" staat er een lege regel onder de auto's, tot er iets in staat */
  var legeRegel = false;
  /* Net afgevinkt in deze lade: { id, trajectId, soort, tekst, datum, snel }. De kaart vraagt dan meteen om de volgende stap. */
  var vervolg = null;

  /* ---------- Hulp ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function vind(id) { return CRM.store.vind('trajecten', id); }
  function bewaar(t) { return CRM.store.bewaar('trajecten', t); }
  function kortNaam(id) { var b = CRM.behandelaar(id); return b ? b.kort : ''; }
  /* Een lijst met de huidige waarde erbij, als die er (nog) niet in staat */
  function metWaarde(lijst, w) { return w && lijst.indexOf(w) < 0 ? lijst.concat([w]) : lijst; }
  function markeer(el) {
    if (!el) return;
    var v = el.closest('.adg-field');
    if (v) v.classList.add('is-invalid');
    el.setAttribute('aria-invalid', 'true');
    el.focus();
    el.addEventListener('input', function weg() { if (v) v.classList.remove('is-invalid'); el.removeAttribute('aria-invalid'); el.removeEventListener('input', weg); });
  }
  function schud(el) { if (!el) return; el.classList.remove('adg-shake'); void el.offsetWidth; el.classList.add('adg-shake'); }
  function contactNaam(c) { return CRM.naam(c) + (c.functie ? ', ' + c.functie : ''); }
  function initialen(c) {
    var s = [c.voornaam, c.achternaam].filter(Boolean).map(function (x) { return x.charAt(0).toUpperCase(); }).join('');
    return s || '?';
  }
  /* Avatar zonder de rode variant: in lijsten is de eigen avatar gewoon grijs, zoals in het ontwerp */
  function avatarKaal(id, maat) {
    var b = CRM.behandelaar(id);
    return b ? '<span class="adg-avatar' + (maat ? ' adg-avatar--' + maat : '') + '" title="' + esc(b.naam) + '">' + CRM.gezicht(b) + '</span>' : '';
  }
  function lijstOpties(lijst) { return lijst.map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join(''); }
  function alleModellen() { return Object.keys(CRM.MODELLEN).reduce(function (a, m) { return a.concat(CRM.MODELLEN[m]); }, []); }
  function maandJaar(s) { if (!s) return ''; var d = new Date(s + 'T12:00:00'); return D.MAANDEN[d.getMonth()] + ' ' + d.getFullYear(); }
  /* "Ma 1 dec", zoals in de activiteitenlijst van het ontwerp */
  function dagDatum(s) { var dag = D.DAGEN[D.naarDatum(s).getDay()]; return dag.charAt(0).toUpperCase() + dag.slice(1, 2) + ' ' + D.kort(s); }
  /* Veld in DS-opmaak. Een input, select of textarea zonder class krijgt adg-input, adg-select of adg-textarea. */
  function veld(label, id, html, breed) {
    html = html.replace(/<(input|select|textarea)(?![^>]*\bclass=)(?![^>]*type="(?:checkbox|hidden)")/g, function (m, tag) {
      return '<' + tag + ' class="adg-' + (tag === 'input' ? 'input' : tag) + '"';
    });
    return '<div class="adg-field' + (breed ? ' adg-field--full' : '') + '"><label class="adg-label" for="' + id + '">' + esc(label) + '</label>' + html + '</div>';
  }
  /* Witte kaart in de lade. rechts staat rechts in de titelregel (pil, badge of knop). */
  function kaart(titel, inhoud, rechts, klasse) {
    return '<section class="adg-dcard' + (klasse ? ' ' + klasse : '') + '">' +
      (titel ? '<h3 class="adg-dcard__title">' + esc(titel) + (rechts ? ' ' + rechts : '') + '</h3>' : '') + inhoud + '</section>';
  }
  function dl(rijen) {
    rijen = rijen.filter(function (r) { return r[1]; });
    return rijen.length ? '<dl class="adg-dl">' + rijen.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' : '';
  }
  function janee(v) {
    return v ? '<span class="adg-yesno adg-yesno--yes" role="img" aria-label="Ja">' + icoon('vink', true) + '</span>'
      : '<span class="adg-yesno adg-yesno--no" role="img" aria-label="Nee">' + icoon('minus', false, 18) + '</span>';
  }
  function leeg(tekst) { return '<p class="tr-leeg">' + esc(tekst) + '</p>'; }
  function persoon(avatar, label, naam, sub) {
    return '<div class="adg-person">' + avatar + '<span class="adg-person__text"><span class="adg-person__label">' + esc(label) + '</span>' +
      '<span class="adg-person__name">' + esc(naam) + '</span>' + (sub ? '<span class="adg-person__sub">' + esc(sub) + '</span>' : '') + '</span></div>';
  }
  function telHref(tel) { return 'tel:' + esc(String(tel).replace(/[^\d+]/g, '')); }

  /* ---------- Kop: fase, temperatuur, bedrijf, contactpersoon en behandelaar, tabbladen ---------- */
  function kop(t) {
    var b = CRM.bedrijfVan(t), c = CRM.contactVan(t), beh = CRM.behandelaar(t.behandelaar);
    var i = CRM.faseIndex(t.fase), f = CRM.fase(t.fase);
    var mede = (t.mede || []).filter(function (id) { return id !== t.behandelaar && CRM.behandelaar(id); })[0];
    var status = t.status === 'verloren' ? '<span class="adg-badge adg-badge--danger"><span class="adg-badge__dot"></span>Verloren</span>'
      : t.status === 'geparkeerd' ? '<span class="adg-badge adg-badge--warning"><span class="adg-badge__dot"></span>Later opnieuw</span>'
      : '<span class="adg-badge' + (FASE_TOON[i] ? ' adg-badge--' + FASE_TOON[i] : '') + '"><span class="adg-badge__dot"></span>' + esc(f ? f.naam : 'Geen fase') + '</span>';
    var aantal = CRM.traject.activiteiten(t).length;
    var mensen = (c ? persoon('<span class="adg-avatar adg-avatar--xl" aria-hidden="true">' + esc(initialen(c)) + '</span>', 'Contactpersoon', CRM.naam(c) || 'Zonder naam', c.functie || c.rol) : '') +
      (beh ? persoon(ui.avatar(t.behandelaar, 'xl').replace('<span class="adg-avatar', '<span aria-hidden="true" class="adg-avatar'), 'Behandelaar', beh.kort, mede ? 'Samen met ' + kortNaam(mede) : 'Zakelijk') : '');
    return '<div class="adg-drawer__meta">' + status + ui.temp(t.temperatuur) + '</div>' +
      '<h2 class="adg-drawer__title" id="tr-titel" tabindex="-1">' + esc(b ? b.naam : 'Geen bedrijf') + '</h2>' +
      (mensen ? '<div class="adg-drawer__people">' + mensen + '</div>' : '') +
      '<div class="adg-tabs" role="tablist" aria-label="Traject">' + TABS.map(function (x) {
        var aan = x.id === tab;
        return '<button type="button" class="adg-tab" role="tab" id="trt-' + x.id + '" aria-controls="trp" aria-selected="' + aan + '" tabindex="' + (aan ? 0 : -1) + '" data-tab="' + x.id + '">' + x.naam +
          (x.id === 'notities' && aantal ? ' <span class="adg-tab__count">' + aantal + '</span>' : '') + '</button>';
      }).join('') + '</div>';
  }

  /* ---------- Overzicht: volgende actie, auto's, fase, contact ---------- */
  function openActies(t) {
    return CRM.store.waar('herinneringen', function (h) { return h.trajectId === t.id && !h.klaar; })
      .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
  }

  function actieRij(t, h, eerste) {
    var voor = h.voor && h.voor !== t.behandelaar ? ui.pil('persoon', 'Voor ' + kortNaam(h.voor)) : '';
    return '<div class="adg-nextaction__row">' +
      '<button class="adg-check" type="button" role="checkbox" aria-checked="false" aria-label="Afvinken" data-actie="af" data-id="' + esc(h.id) + '">' + icoon('vink', true) + '</button>' +
      '<div class="adg-nextaction__text"><span class="adg-nextaction__title">' + esc(h.tekst || h.soort) + '</span>' +
        '<span class="adg-pills">' + ui.datumPil(h.datum, false, { titel: h.soort }) + voor + '</span></div>' +
      '<button type="button" class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm" data-actie="herinnering" data-id="' + esc(h.id) + '" aria-label="Actie wijzigen" title="Wijzigen">' + icoon('potlood', false, 18) + '</button>' +
      (eerste ? '<button type="button" class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm" data-actie="plan" aria-label="Nog een actie plannen" title="Nog een actie plannen">' + icoon('plus', false, 18) + '</button>' : '') +
    '</div>';
  }

  /* Net afgevinkt: de kaart blijft staan met de vraag wat de vervolgactie is (DS nextaction) */
  function blokVervolg(t, h) {
    var v = vervolg;
    return '<section class="adg-dcard adg-nextaction" aria-label="Volgende actie">' +
      '<div class="adg-nextaction__row">' +
        '<button class="adg-check" type="button" role="checkbox" aria-checked="true" aria-label="Afvinken ongedaan maken" data-actie="af-terug">' + icoon('vink', true) + '</button>' +
        '<div class="adg-nextaction__text"><span class="adg-nextaction__title adg-nextaction__done">' + esc(h.tekst || h.soort) + '</span></div>' +
      '</div>' +
      '<div class="adg-nextaction__follow' + (v.animeer ? '' : ' tr-stil') + '">' +
        '<div class="adg-field"><label class="adg-label" for="tr-verslag">Hoe ging het</label>' +
          '<div class="tr-verslag">' +
            '<select class="adg-select" data-verslagsoort data-sleutel="verslagsoort" aria-label="Soort contact">' + ui.opties(CRM.ACTIVITEITEN.map(function (a) { return a.soort; }), v.contact) + '</select>' +
            '<textarea class="adg-textarea" id="tr-verslag" data-verslag data-sleutel="verslag" placeholder="Wat is er besproken">' + esc(v.verslag || '') + '</textarea>' +
          '</div></div>' +
        '<div class="adg-field"><label class="adg-label" for="tr-volg">Vervolgactie</label>' +
          '<input class="adg-input" id="tr-volg" type="text" data-vervolg-tekst data-sleutel="vervolg" placeholder="Bijvoorbeeld proefrit plannen" autocomplete="off" value="' + esc(v.tekst || '') + '"></div>' +
        '<div class="adg-field"><span class="adg-label" id="tr-wanneer">Wanneer</span>' +
          '<div class="adg-quickdate" data-adg-quickdate role="group" aria-labelledby="tr-wanneer"' + (v.datum ? ' data-value="' + esc(v.datum) + '"' : '') + '>' +
            SNEL.concat([['eigen', 'Eigen datum']]).map(function (s) {
              return '<button type="button" data-quick="' + s[0] + '" aria-pressed="' + (v.snel === s[0]) + '">' + s[1] + '</button>';
            }).join('') +
            '<input class="adg-input adg-quickdate__custom" type="date" aria-label="Eigen datum" min="' + D.vandaag() + '"' + (v.snel === 'eigen' ? ' value="' + esc(v.datum || '') + '"' : ' hidden') + '>' +
          '</div></div>' +
        '<div class="adg-row tr-eind">' +
          '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm" data-actie="vervolg-weg">Geen vervolg</button>' +
          '<button type="button" class="adg-btn adg-btn--primary adg-btn--sm" data-actie="vervolg-opslaan">Vervolgactie opslaan</button>' +
        '</div>' +
      '</div></section>';
  }

  function blokStatus(t) {
    if (t.status === 'verloren') {
      return kaart('Verloren', dl([['Reden', esc(t.verliesreden || 'Onbekend')], ['Verloren op', t.geslotenOp ? esc(D.lang(t.geslotenOp)) : '']]));
    }
    return kaart('Later opnieuw', dl([['Opnieuw contact', t.opnieuwOp ? ui.datumPil(t.opnieuwOp) : ''], ['Geparkeerd op', t.geslotenOp ? esc(D.lang(t.geslotenOp)) : '']]));
  }

  function blokActie(t) {
    var lijst = openActies(t);
    /* Net afgevinkt: eerst de volgende stap kiezen. Ongedaan gemaakt, dan is de vraag weg. */
    var af = vervolg && vervolg.trajectId === t.id ? CRM.store.vind('herinneringen', vervolg.id) : null;
    if (vervolg && (!af || !af.klaar)) { vervolg = null; af = null; }
    var status = t.status !== 'open' ? blokStatus(t) : '';
    if (af) return status + blokVervolg(t, af);
    if (!lijst.length) {
      return status || kaart('Volgende actie', leeg('Nog niets gepland'),
        '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-actie="plan">' + icoon('plus', false, 18) + 'Actie plannen</button>');
    }
    return status + '<section class="adg-dcard adg-nextaction" aria-label="Volgende actie">' +
      lijst.map(function (h, n) { return actieRij(t, h, n === 0); }).join('') + '</section>';
  }

  function planVervolg(t) {
    var inp = huidig.lade.el.querySelector('[data-vervolg-tekst]');
    var tekst = inp ? inp.value.trim() : '', datum = vervolg.datum;
    if (!datum) { schud(huidig.lade.el.querySelector('[data-adg-quickdate]')); return; }
    var af = CRM.store.vind('herinneringen', vervolg.id), soort = vervolg.soort, v = vervolg;
    vervolg = null;
    var gepland = soort + ' gepland op ' + D.lang(datum);
    CRM.metOngedaan(v.verslag.trim() ? 'Vastgelegd, ' + gepland.toLowerCase() : gepland, function () {
      logVerslag(t, v, af);
      return CRM.herinnering.nieuw({ soort: soort, datum: datum, tekst: tekst, voor: (af && af.voor) || t.behandelaar, trajectId: t.id, bedrijfId: t.bedrijfId, contactId: t.contactId });
    });
  }

  /* Hoe ging het: komt als contactmoment in de geschiedenis van het traject (tab Notities) */
  function logVerslag(t, v, af) {
    var tekst = v.verslag.trim();
    if (!tekst) return null;
    return CRM.activiteit.log({ trajectId: t.id, soort: v.contact, tekst: tekst, contactId: (af && af.contactId) || t.contactId });
  }

  /* Geen vervolg, of de lade gaat dicht: wat er bij "Hoe ging het" staat, gaat niet verloren */
  function bewaarVerslag(t) {
    var v = vervolg;
    vervolg = null;
    if (v && t && v.verslag.trim()) CRM.metOngedaan('Vastgelegd', function () { return logVerslag(t, v, CRM.store.vind('herinneringen', v.id)); });
    else ververs();
  }

  function blokAutos(t) {
    var regels = CRM.regels(t).filter(function (r) { return r.merk || r.model; });
    var totaal = regels.reduce(function (n, r) { return n + (Number(r.aantal) || 1); }, 0);
    var lijst = regels.length ? '<ul class="adg-models">' + regels.map(function (r) {
      return '<li>' + icoon('auto') + '<span class="adg-models__name">' + esc([r.merk, r.model].filter(Boolean).join(' ')) + '</span><span class="adg-models__count">×' + (Number(r.aantal) || 1) + '</span></li>';
    }).join('') + '</ul>' : leeg('Nog geen model');
    var fin = t.financiering && t.financiering !== 'Nog onbekend'
      ? ui.pil('euro', t.financiering + (t.leasemaatschappij ? ' bij ' + t.leasemaatschappij : ''))
      : ui.pil('vraag', 'Nog onbekend', 'muted');
    var nu = D.vandaag(), lev = t.afleverdatum || t.verwachteAflevering;
    var levPil = lev ? ui.datumPil(lev, t.afleverdatum && t.afleverdatum <= nu, { gedaan: D.kort(lev) }) : '';
    return kaart("Auto's", lijst + dl([
      ['Financiering', fin],
      ['Inruil', janee(t.inruil)],
      ['Offerte', janee(t.offerteGemaakt)],
      [t.afleverdatum ? 'Aflevering' : 'Verwachte aflevering', levPil]
    ]) + '<div class="tr-bewerk"><button type="button" class="adg-btn adg-btn--ghost adg-btn--sm" data-actie="autos-bewerk">' + icoon('potlood', false, 18) + 'Bewerken</button></div>', totaal ? ui.pil('auto', CRM.autos(totaal), 'muted') : '');
  }

  function blokFase(t) {
    var n = CRM.FASEN.length, i = CRM.faseIndex(t.fase), f = CRM.fase(t.fase), klaar = i === n - 1, naam = f ? f.naam : 'Geen fase';
    return kaart('Fase', '<div class="adg-phasebar' + (klaar ? ' adg-phasebar--complete' : '') + '" role="group" aria-label="Fase ' + (i + 1) + ' van ' + n + ': ' + esc(naam) + '">' +
      '<ol class="adg-phasebar__track" aria-hidden="true">' + CRM.FASEN.map(function (x, k) {
        return '<li class="' + (k < i || klaar ? 'is-done' : k === i ? 'is-current' : '') + '"></li>';
      }).join('') + '</ol>' +
      '<div class="adg-phasebar__label"><strong>' + esc(naam) + '</strong><span>' + (i + 1) + ' van ' + n + '</span></div></div>');
  }

  function blokContact(t) {
    var c = CRM.contactVan(t), lijst = t.bedrijfId ? CRM.contactenVan(t.bedrijfId) : [];
    var nieuw = '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-actie="contact-nieuw">' + icoon('plus', false, 18) + 'Toevoegen</button>';
    if (!c) return kaart('Contact', leeg(lijst.length ? 'Nog niemand gekozen' : 'Nog geen contactpersoon'), nieuw);
    var rol = c.rol ? '<span class="adg-badge' + (ROL_TOON[c.rol] ? ' adg-badge--' + ROL_TOON[c.rol] : '') + '">' + esc(c.rol) + '</span>' : '';
    return kaart('Contact', '<div class="adg-contactlinks">' +
      (c.telefoon ? '<a class="adg-btn adg-btn--secondary adg-btn--sm" href="' + telHref(c.telefoon) + '">' + icoon('telefoon', false, 18) + esc(c.telefoon) + '</a>' : '') +
      (c.email ? '<a class="adg-btn adg-btn--secondary adg-btn--sm" href="mailto:' + esc(c.email) + '">' + icoon('mail', false, 18) + esc(c.email) + '</a>' : '') +
      '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm" data-actie="contact-bewerk">' + icoon('potlood', false, 18) + 'Bewerken</button>' +
    '</div>', rol);
  }

  function paneelOverzicht(t) { return blokActie(t) + blokAutos(t) + blokFase(t) + blokContact(t); }

  /* ---------- Gegevens: temperatuur en alle velden, daaronder de auto's ---------- */
  function paneelGegevens(t) {
    function sel(naam, lijst, waarde, leegTekst) {
      return '<select class="adg-select" id="trv-' + naam + '" data-tveld="' + naam + '" data-sleutel="t-' + naam + '">' + ui.opties(lijst, waarde == null ? '' : waarde, leegTekst) + '</select>';
    }
    function inp(naam, type, waarde, extra) {
      return '<input class="adg-input" id="trv-' + naam + '" type="' + type + '" data-tveld="' + naam + '" data-sleutel="t-' + naam + '" value="' + esc(waarde == null ? '' : waarde) + '"' + (extra || '') + '>';
    }
    function jaNee(label, naam, waarde) {
      return '<div class="adg-field"><span class="adg-label" id="trv-' + naam + '-l">' + esc(label) + '</span>' +
        '<div class="adg-segmented" role="group" aria-labelledby="trv-' + naam + '-l" data-janee="' + naam + '">' +
        '<button type="button" data-value="ja" aria-pressed="' + !!waarde + '">Ja</button><button type="button" data-value="nee" aria-pressed="' + !waarde + '">Nee</button></div></div>';
    }
    var temp = t.temperatuur || 'Koud';
    var b = CRM.bedrijfVan(t), contacten = b ? CRM.contactenVan(b.id) : [];
    var anderen = CRM.BEHANDELAARS.filter(function (x) { return x.id !== t.behandelaar; }).map(function (x) { return { id: x.id, naam: x.kort }; });
    var mede = (t.mede || []).filter(function (id) { return id !== t.behandelaar && CRM.behandelaar(id); })[0] || '';
    var vanafOrder = CRM.faseIndex(t.fase) >= CRM.faseIndex('order');

    var tempKeuze = '<div class="adg-field"><span class="adg-label" id="trv-temp-l">Temperatuur</span>' +
      '<div class="adg-segmented adg-temppicker" role="group" aria-labelledby="trv-temp-l">' + CRM.TEMPERATUREN.map(function (x) {
        return '<button type="button" data-temp="' + x.toLowerCase() + '" data-waarde="' + esc(x) + '" aria-pressed="' + (x === temp) + '">' + icoon(ui.tempIcoon(x), true) + esc(x) + '</button>';
      }).join('') + '</div></div>';
    var velden = '<div class="adg-fieldgrid">' +
      veld('Financiering', 'trv-financiering', sel('financiering', metWaarde(CRM.FINANCIERING, t.financiering), t.financiering)) +
      veld('Behandelaar', 'trv-behandelaar', sel('behandelaar', CRM.BEHANDELAARS.map(function (x) { return { id: x.id, naam: x.kort }; }), t.behandelaar)) +
      veld('Contactpersoon', 'trv-contactId', sel('contactId', contacten.map(function (c) { return { id: c.id, naam: CRM.naam(c) || 'Zonder naam' }; }).concat([{ id: '__nieuw', naam: 'Nieuwe contactpersoon' }]), t.contactId || '', 'Niemand')) +
      veld('Doet mee', 'trv-mede', sel('mede', anderen, mede, 'Niemand')) +
      jaNee('Offerte gemaakt', 'offerteGemaakt', t.offerteGemaakt) +
      jaNee('Inruil', 'inruil', t.inruil) +
      veld('Verwachte aflevering', 'trv-verwachteAflevering', inp('verwachteAflevering', 'date', t.verwachteAflevering)) +
      (vanafOrder ? veld('Afleverdatum', 'trv-afleverdatum', inp('afleverdatum', 'date', t.afleverdatum)) : '') +
      veld('Leasemaatschappij', 'trv-leasemaatschappij', sel('leasemaatschappij', metWaarde(CRM.LEASEMAATSCHAPPIJEN, t.leasemaatschappij), t.leasemaatschappij, '')) +
      veld('Looptijd in maanden', 'trv-looptijd', inp('looptijd', 'number', t.looptijd, ' min="0" step="1"')) +
      veld('Kilometers per jaar', 'trv-kilometrage', inp('kilometrage', 'number', t.kilometrage, ' min="0" step="1000"')) +
      veld('Bron', 'trv-bron', sel('bron', metWaarde(CRM.BRONNEN, t.bron), t.bron, '')) +
      veld('Campagne', 'trv-campagne', inp('campagne', 'text', t.campagne)) +
      veld('Vestiging', 'trv-vestiging', sel('vestiging', metWaarde(CRM.VESTIGINGEN, t.vestiging), t.vestiging, '')) +
    '</div>';

    var regels = CRM.regels(t).slice();
    if (legeRegel) regels.push({ merk: '', model: '', aantal: 1 });
    var weg = regels.length > 1;
    var rijen = regels.map(function (r, i) {
      return '<div class="tr-regel' + (weg ? '' : ' tr-regel--een') + '">' +
        '<input class="adg-input" type="number" min="1" step="1" data-regelveld="aantal" data-sleutel="r' + i + '-aantal" value="' + esc(r.aantal) + '" aria-label="Aantal">' +
        '<input class="adg-input" list="tr-merken" data-regelveld="merk" data-sleutel="r' + i + '-merk" value="' + esc(r.merk) + '" placeholder="Merk" aria-label="Merk" autocomplete="off">' +
        '<input class="adg-input" list="tr-modellen-' + i + '" data-regelveld="model" data-sleutel="r' + i + '-model" value="' + esc(r.model) + '" placeholder="Model" aria-label="Model" autocomplete="off">' +
        '<datalist id="tr-modellen-' + i + '">' + lijstOpties(CRM.MODELLEN[r.merk] || alleModellen()) + '</datalist>' +
        (weg ? '<button type="button" class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm" data-actie="regel-weg" data-index="' + i + '" aria-label="Regel weghalen" title="Weghalen">' + icoon('sluit', false, 18) + '</button>' : '') +
      '</div>';
    }).join('');
    var autos = '<div class="tr-regels">' +
      '<div class="tr-regel tr-regel--kop' + (weg ? '' : ' tr-regel--een') + '" aria-hidden="true"><span class="adg-label">Aantal</span><span class="adg-label">Merk</span><span class="adg-label">Model</span></div>' + rijen + '</div>' +
      '<datalist id="tr-merken">' + lijstOpties(CRM.MERKEN) + '</datalist>' +
      '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm tr-erbij" data-actie="regel-erbij">' + icoon('plus', false, 18) + 'Model toevoegen</button>';

    return '<section class="adg-dcard adg-stack tr-gegevens">' + tempKeuze + velden + '</section>' + kaart("Auto's", autos);
  }

  /* ---------- Notities: vaste notitie, contactmoment loggen en de geschiedenis ---------- */
  function paneelNotities(t) {
    var log = '<div class="tr-log">' +
      '<select class="adg-select" data-logsoort data-sleutel="logsoort" aria-label="Soort contact">' + ui.opties(CRM.ACTIVITEITEN.map(function (a) { return a.soort; }), logSoort) + '</select>' +
      '<input class="adg-input" data-log data-sleutel="log" aria-label="Wat is er besproken" placeholder="Wat is er besproken" autocomplete="off">' +
      '<button type="button" class="adg-btn adg-btn--secondary" data-actie="log">Bewaren</button></div>';
    var items = CRM.traject.activiteiten(t).map(function (a, i) { return { datum: a.datum, groep: 2, volg: -i, a: a }; });
    (t.historie || []).forEach(function (h, i) { items.push({ datum: h.datum, groep: i === 0 ? 0 : 1, volg: i, h: h, eerste: i === 0 }); });
    items.sort(function (x, y) {
      if (x.datum !== y.datum) return x.datum < y.datum ? 1 : -1;
      return y.groep - x.groep || y.volg - x.volg;
    });
    var regels = items.map(function (it) {
      var door = it.a ? it.a.door : it.h.door, wie = kortNaam(door);
      var av = avatarKaal(door, 'sm') || '<span class="adg-avatar adg-avatar--sm" aria-hidden="true">?</span>';
      var tekst;
      if (it.a) tekst = it.a.soort + (it.a.tekst ? ': ' + it.a.tekst : '');
      else { var f = CRM.fase(it.h.fase); tekst = (it.eerste ? 'Traject gestart in fase ' : 'Naar fase ') + (f ? f.naam : it.h.fase); }
      return '<li>' + av + '<div><p>' + (wie ? '<strong>' + esc(wie) + '</strong> ' : '') + esc(tekst) + '</p>' +
        '<div class="tr-moment"><time datetime="' + esc(it.datum) + '">' + esc(dagDatum(it.datum)) + '</time>' +
        (it.a ? '<button type="button" class="tr-link" data-actie="act-weg" data-id="' + esc(it.a.id) + '">Verwijderen</button>' : '') + '</div></div></li>';
    }).join('');
    return '<section class="adg-dcard"><div class="adg-field"><label class="adg-label" for="trv-notitie">Notitie</label>' +
        '<textarea class="adg-textarea" id="trv-notitie" data-tveld="notitie" data-sleutel="t-notitie">' + esc(t.notitie) + '</textarea></div></section>' +
      '<section class="adg-dcard">' + log + (regels ? '<ol class="adg-activity">' + regels + '</ol>' : '') + '</section>';
  }

  /* ---------- Bedrijf: gegevens, wat ze nu rijden en wie er werkt ---------- */
  function paneelBedrijf(t) {
    var b = CRM.bedrijfVan(t);
    if (!b) return kaart('', leeg('Geen bedrijf gekoppeld'));
    var adres = [[b.straat, b.huisnummer].filter(Boolean).join(' '), [b.postcode, b.plaats].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    var am = CRM.behandelaar(b.accountmanager);
    var web = b.website ? (/^https?:/.test(b.website) ? b.website : 'https://' + b.website) : '';
    var open = '<a class="adg-btn adg-btn--ghost adg-btn--sm" href="#/relaties/bedrijf/' + encodeURIComponent(b.id) + '" data-actie="bedrijf">Open bedrijf</a>';
    var gegevens = kaart(b.naam, dl([
      [adres.indexOf(',') >= 0 ? 'Adres' : 'Plaats', esc(adres)],
      ['Wagenpark', esc(CRM.wagenparkNaam(b.wagenpark))],
      ['Branche', esc(b.branche)],
      ['Telefoon', b.telefoon ? '<a href="' + telHref(b.telefoon) + '">' + esc(b.telefoon) + '</a>' : ''],
      ['Website', web ? '<a href="' + esc(web) + '" target="_blank" rel="noopener">' + esc(b.website.replace(/^https?:\/\//, '')) + '</a>' : ''],
      ['KvK', esc(b.kvk)],
      ['Accountmanager', am ? esc(am.kort) : '']
    ]) || leeg('Nog niets vastgelegd'), open);
    var vloot = (b.vloot || []).map(function (v) {
      var bij = [v.partij, v.einde ? 'tot ' + maandJaar(v.einde) : ''].filter(Boolean).join(', ');
      return '<li>' + icoon('auto') + '<span class="adg-models__name">' + esc(v.auto) + (bij ? '<span class="tr-sub">' + esc(bij) + '</span>' : '') + '</span>' +
        '<span class="adg-models__count">×' + (Number(v.aantal) || 1) + '</span></li>';
    }).join('');
    var mensen = CRM.contactenVan(b.id).map(function (c) {
      return '<div class="adg-person"><span class="adg-avatar adg-avatar--lg" aria-hidden="true">' + esc(initialen(c)) + '</span><span class="adg-person__text">' +
        '<span class="adg-person__name">' + esc(CRM.naam(c) || 'Zonder naam') + '</span>' +
        (c.functie || c.rol ? '<span class="adg-person__sub">' + esc(c.functie || c.rol) + '</span>' : '') +
        (c.telefoon ? '<a class="adg-person__sub" href="' + telHref(c.telefoon) + '">' + esc(c.telefoon) + '</a>' : '') + '</span></div>';
    }).join('');
    return gegevens +
      kaart('Rijdt nu', vloot ? '<ul class="adg-models">' + vloot + '</ul>' : leeg('Nog niets vastgelegd')) +
      kaart('Contactpersonen', mensen ? '<div class="tr-mensen">' + mensen + '</div>' : leeg('Nog geen contactpersonen'));
  }

  /* ---------- Voet: verwijderen links, status rechts ---------- */
  function voet(t) {
    var weg = '<button type="button" class="adg-btn adg-btn--ghost adg-drawer__foot-start" data-actie="verwijder">Verwijderen</button>';
    return t.status === 'open'
      ? weg + '<button type="button" class="adg-btn adg-btn--secondary" data-actie="later">Later opnieuw</button>' +
        '<button type="button" class="adg-btn adg-btn--secondary" data-actie="verloren">Verloren</button>'
      : weg + '<button type="button" class="adg-btn adg-btn--primary" data-actie="heropen">Heropen</button>';
  }

  var PANELEN = { overzicht: paneelOverzicht, gegevens: paneelGegevens, notities: paneelNotities, bedrijf: paneelBedrijf };
  /* bewegen: het paneel komt in beeld met de fade van het DS (nieuw tabblad of net geopend). Anders stil vervangen. */
  function teken(t, bewegen) {
    var l = huidig.lade;
    l.kop.innerHTML = kop(t);
    l.inhoud.innerHTML = '<div class="adg-tabpanel' + (bewegen ? '' : ' tr-stil') + '" role="tabpanel" id="trp" aria-labelledby="trt-' + tab + '" tabindex="0">' + PANELEN[tab](t) + '</div>';
    l.voet.innerHTML = voet(t);
    l.voet.hidden = false;
    if (vervolg) vervolg.animeer = false;
    ADGApps.quickDate(l.inhoud);
  }

  /* Opnieuw tekenen na een wijziging. Het veld met focus houdt wat erin getypt is, de cursor en
     de scrollpositie blijven staan. */
  function ververs() {
    if (!huidig) return;
    var t = vind(huidig.id);
    if (!t) { huidig.lade.sluit(); return; }
    var l = huidig.lade, scroll = l.inhoud.scrollTop, a = document.activeElement, bewaard = null;
    if (a && l.el.contains(a)) {
      if (a.dataset && a.dataset.sleutel) {
        bewaard = { sleutel: a.dataset.sleutel, tekst: a.tagName !== 'SELECT', waarde: a.value, van: null, tot: null };
        try { bewaard.van = a.selectionStart; bewaard.tot = a.selectionEnd; } catch (e) { /* geen tekstveld */ }
      } else if (a.getAttribute('role') === 'tab') {
        bewaard = { tab: a.dataset.tab };
      }
    }
    teken(t, false);
    if (bewaard && bewaard.tab) {
      var tb = l.el.querySelector('[role="tab"][data-tab="' + bewaard.tab + '"]');
      if (tb) tb.focus({ preventScroll: true });
    } else if (bewaard) {
      var n = l.el.querySelector('[data-sleutel="' + bewaard.sleutel + '"]');
      if (n) {
        if (bewaard.tekst) n.value = bewaard.waarde;
        n.focus({ preventScroll: true });
        try { if (bewaard.van != null) n.setSelectionRange(bewaard.van, bewaard.tot); } catch (e) { /* number/date */ }
      }
    }
    l.inhoud.scrollTop = scroll;
    /* Net afgevinkt: de cursor naar "Hoe ging het". Dat kan pas nu, het veld bestaat pas na deze tekening. */
    if (focusNa) {
      var f = l.el.querySelector(focusNa);
      focusNa = null;
      if (f) f.focus({ preventScroll: true });
    }
  }
  var focusNa = null;
  /* Een wijziging komt vaak binnen bij het verlaten van een veld (change), midden in een klik of Tab.
     Direct opnieuw tekenen vervangt dan het veld of de knop waar je naartoe ging, en de cursor springt terug.
     Daarom tekenen we pas als de muis los is en de focus op zijn nieuwe plek staat. */
  var muisLaag = false, straks = false;
  function verversStraks() {
    if (muisLaag) { straks = true; return; }
    setTimeout(ververs, 0);
  }
  document.addEventListener('pointerdown', function () { muisLaag = true; }, true);
  document.addEventListener('pointerup', function () {
    muisLaag = false;
    if (straks) { straks = false; setTimeout(ververs, 0); }
  }, true);
  document.addEventListener('pointercancel', function () { muisLaag = false; if (straks) { straks = false; setTimeout(ververs, 0); } }, true);
  CRM.bij('wijziging', verversStraks);

  function kiesTab(t, id, focus) {
    if (!PANELEN[id]) return;
    tab = id;
    teken(t, true);
    huidig.lade.inhoud.scrollTop = 0;
    if (focus) { var tb = huidig.lade.el.querySelector('[role="tab"][data-tab="' + id + '"]'); if (tb) tb.focus(); }
  }

  /* ---------- Handelingen ---------- */
  function logNu(t) {
    var inp = huidig.lade.el.querySelector('[data-log]'), tekst = inp.value.trim();
    if (!tekst && logSoort === 'Notitie') { schud(inp); inp.focus(); return; }
    inp.value = '';
    CRM.activiteit.log({ trajectId: t.id, soort: logSoort, tekst: tekst });
  }

  function overdragen(t, nieuw) {
    var oud = t.behandelaar;
    if (!CRM.behandelaar(nieuw) || nieuw === oud) return;
    CRM.metOngedaan('Overgedragen aan ' + CRM.behandelaar(nieuw).naam, function () {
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
      CRM.metOngedaan('Traject verwijderd', function () {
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
    var tb = e.target.closest('[role="tab"][data-tab]');
    if (tb) { if (tb.dataset.tab !== tab) kiesTab(t, tb.dataset.tab); return; }
    var tp = e.target.closest('.adg-temppicker [data-waarde]');
    if (tp) { if (t.temperatuur !== tp.dataset.waarde) { t.temperatuur = tp.dataset.waarde; bewaar(t); } return; }
    var jn = e.target.closest('[data-janee] button');
    if (jn) { var naam = jn.parentNode.dataset.janee, ja = jn.dataset.value === 'ja'; if (!!t[naam] !== ja) { t[naam] = ja; bewaar(t); } return; }
    var k = e.target.closest('[data-actie]');
    if (!k) return;
    var id = k.dataset.id;
    switch (k.dataset.actie) {
      case 'bedrijf': e.preventDefault(); if (t.bedrijfId) CRM.open.bedrijf(t.bedrijfId); break;
      case 'heropen': CRM.metOngedaan('Traject staat weer open', function () { return CRM.traject.heropen(t); }); break;
      case 'autos-bewerk': {
        kiesTab(t, 'gegevens');
        var eerste = huidig.lade.el.querySelector('[data-regelveld="merk"]');
        if (eerste) { eerste.scrollIntoView({ block: 'center' }); eerste.focus({ preventScroll: true }); }
        break;
      }
      case 'contact-bewerk': { var c = CRM.contactVan(t); if (c) contactDialoog(c, c.bedrijfId); break; }
      case 'contact-nieuw':
        contactDialoog(null, t.bedrijfId, function (nieuw) { var nu = vind(t.id); if (nu) { nu.contactId = nieuw.id; bewaar(nu); } });
        break;
      case 'af': {
        var h = CRM.store.vind('herinneringen', id);
        if (!h) break;
        /* Een jaarlijkse herinnering schuift een jaar op; die vraagt geen vervolg */
        vervolg = h.jaarlijks ? null : { id: h.id, trajectId: t.id, soort: h.soort === 'Afspraak' ? 'Afspraak' : 'Opvolgen', animeer: true,
          contact: h.soort === 'Afspraak' ? 'Bezoek' : 'Gebeld', verslag: '' };
        if (vervolg) focusNa = '[data-verslag]';
        CRM.herinnering.vinkAf(h);
        break;
      }
      case 'af-terug': {
        var terug = vervolg && CRM.store.vind('herinneringen', vervolg.id);
        vervolg = null;
        if (terug) CRM.herinnering.heropen(terug); else ververs();
        break;
      }
      case 'vervolg-opslaan': if (vervolg) planVervolg(t); break;
      case 'vervolg-weg': bewaarVerslag(t); break;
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
        CRM.metOngedaan('Contactmoment verwijderd', function () { CRM.store.verwijder('activiteiten', id); });
        break;
      case 'later': CRM.open.later(t.id); break;
      case 'verloren': CRM.open.verloren(t.id); break;
      case 'verwijder': verwijderTraject(t); break;
    }
  }

  function wijzig(e) {
    if (!huidig) return;
    var el = e.target, t = vind(huidig.id);
    if (!t) return;
    if (el.matches('[data-logsoort]')) { logSoort = el.value; return; }
    if (el.matches('[data-verslagsoort]')) { if (vervolg) vervolg.contact = el.value; return; }
    if (el.matches('[data-vervolg-tekst]') || el.matches('[data-verslag]') || el.matches('.adg-quickdate__custom')) return;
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
    if (naam === 'behandelaar') { overdragen(t, v); return; }
    if (naam === 'mede') { t.mede = CRM.behandelaar(v) && v !== t.behandelaar ? [v] : []; bewaar(t); return; }
    if (naam === 'contactId') {
      if (v === '__nieuw') {
        el.value = t.contactId || '';
        contactDialoog(null, t.bedrijfId, function (nieuw) { var nu = vind(t.id); if (nu) { nu.contactId = nieuw.id; bewaar(nu); } });
        return;
      }
      t.contactId = v || null; bewaar(t); return;
    }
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
    var t = huidig && vind(huidig.id);
    if (!t) return;
    if (e.key === 'Enter' && e.target.matches('[data-log]')) { e.preventDefault(); logNu(t); return; }
    if (e.key === 'Enter' && e.target.matches('[data-vervolg-tekst]') && vervolg) { e.preventDefault(); planVervolg(t); return; }
    /* Tabbladen met de pijltjes, zoals de tabs van het DS */
    if (e.target.getAttribute('role') === 'tab') {
      var i = TABS.findIndex(function (x) { return x.id === tab; }), n = null;
      if (e.key === 'ArrowRight') n = TABS[(i + 1) % TABS.length];
      else if (e.key === 'ArrowLeft') n = TABS[(i - 1 + TABS.length) % TABS.length];
      else if (e.key === 'Home') n = TABS[0];
      else if (e.key === 'End') n = TABS[TABS.length - 1];
      if (n) { e.preventDefault(); kiesTab(t, n.id, true); }
    }
  }

  CRM.open.traject = function (id) {
    var t = vind(id);
    if (!t) { ui.toast('Dit traject bestaat niet meer'); return; }
    if (id !== laatsteId) { tab = 'overzicht'; legeRegel = false; }
    laatsteId = id;
    var lade = ui.lade({ breed: true, vraag: ['traject', id], bijSluiten: function () {
      if (huidig && huidig.lade === lade) {
        var v = vervolg, tv = v && vind(v.trajectId);
        huidig = null; vervolg = null;
        if (v && tv && v.verslag.trim()) CRM.metOngedaan('Vastgelegd', function () { return logVerslag(tv, v, CRM.store.vind('herinneringen', v.id)); });
      }
    } });
    lade.el.classList.add('tr-lade');
    lade.el.setAttribute('aria-labelledby', 'tr-titel');
    huidig = { id: id, lade: lade };
    lade.el.addEventListener('click', klik);
    lade.el.addEventListener('change', wijzig);
    lade.el.addEventListener('keydown', toets);
    lade.el.addEventListener('input', function (e) {
      if (!vervolg) return;
      if (e.target.matches('[data-vervolg-tekst]')) vervolg.tekst = e.target.value;
      else if (e.target.matches('[data-verslag]')) vervolg.verslag = e.target.value;
    });
    /* Snelle datum van het DS: onthouden, zodat hij een nieuwe tekening overleeft */
    lade.el.addEventListener('adg:date', function (e) {
      if (!vervolg) return;
      var aan = e.target.querySelector('[aria-pressed="true"]');
      vervolg.datum = e.detail.date;
      vervolg.snel = aan ? aan.dataset.quick : 'eigen';
    });
    teken(t, true);
    var titel = lade.kop.querySelector('.adg-drawer__title');
    if (titel) titel.focus({ preventScroll: true });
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
    var html = '<div class="adg-fieldgrid">' +
      veld('Aanhef', 'trc-aanhef', '<select id="trc-aanhef" name="aanhef">' + ui.opties(metWaarde(AANHEF, c.aanhef), c.aanhef || '', '') + '</select>') +
      inp('voornaam', 'Voornaam') + inp('tussenvoegsel', 'Tussenvoegsel') +
      inp('achternaam', 'Achternaam') + inp('functie', 'Functie') +
      veld('Rol', 'trc-rol', '<select id="trc-rol" name="rol">' + ui.opties(metWaarde(CRM.ROLLEN, c.rol), c.rol || '', '') + '</select>') +
      inp('telefoon', 'Telefoon', 'tel') + inp('email', 'E-mail', 'email') +
      '<div class="adg-field"><label class="adg-label" for="trc-vjdag">Verjaardag</label><div class="tr-verjaardag">' +
        '<select class="adg-select" id="trc-vjdag" name="vjdag" aria-label="Dag">' + ui.opties(dagen, vj.slice(3), '') + '</select>' +
        '<select class="adg-select" name="vjmaand" aria-label="Maand">' + ui.opties(maanden, vj.slice(0, 2), '') + '</select></div></div>' +
      veld('Notitie', 'trc-notitie', '<textarea id="trc-notitie" name="notitie">' + esc(c.notitie || '') + '</textarea>', true) +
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
          ui.toast(nieuw ? 'Contactpersoon toegevoegd' : 'Contactpersoon bewaard');
        }
      }]
    });
  }

  /* ---------- Nieuw traject: zelfde lade, drie kaarten, Annuleren en Traject aanmaken in de voet ---------- */
  CRM.open.nieuwTraject = function (velden) {
    velden = velden || {};
    var lade = ui.lade({ breed: true });
    lade.el.classList.add('tr-lade');
    lade.el.setAttribute('aria-labelledby', 'nt-titel');
    var staat = {
      bedrijfId: velden.bedrijfId && CRM.store.vind('bedrijven', velden.bedrijfId) ? velden.bedrijfId : null,
      contactId: velden.contactId || null,
      markt: null,   /* gekozen uit het marktbestand, wordt pas bij aanmaken een bedrijf */
      treffer: null  /* wat het KvK-veld vond: { bedrijf } of { markt } */
    };
    var temp = CRM.TEMPERATUREN.indexOf(velden.temperatuur) >= 0 ? velden.temperatuur : 'Koud';
    var merk = velden.merk || '';
    var fase = CRM.fase(velden.fase) ? velden.fase : 'lead';

    lade.kop.innerHTML = '<h2 class="adg-drawer__title tr-nt-titel" id="nt-titel" tabindex="-1">Nieuw traject</h2>';
    lade.inhoud.innerHTML = '<div class="tr-kaarten">' +
      kaart('Bedrijf', '<div data-nt="bedrijf"></div>') +
      kaart('Contactpersoon', '<div data-nt="contact"></div>') +
      '<section class="adg-dcard adg-stack tr-gegevens"><h3 class="adg-dcard__title">Traject</h3>' +
        '<div class="adg-field"><span class="adg-label" id="nt-temp-l">Temperatuur</span><div class="adg-segmented adg-temppicker" role="group" aria-labelledby="nt-temp-l">' +
          CRM.TEMPERATUREN.map(function (x) { return '<button type="button" data-temp="' + x.toLowerCase() + '" data-nt-temp="' + x + '" aria-pressed="' + (x === temp) + '">' + icoon(ui.tempIcoon(x), true) + x + '</button>'; }).join('') +
          '</div><input type="hidden" name="temperatuur" value="' + esc(temp) + '"></div>' +
        '<div class="adg-fieldgrid">' +
          veld('Merk', 'nt-merk', '<input id="nt-merk" name="merk" list="nt-merken" autocomplete="off" value="' + esc(merk) + '"><datalist id="nt-merken">' + lijstOpties(CRM.MERKEN) + '</datalist>') +
          veld('Model', 'nt-model', '<input id="nt-model" name="model" list="nt-modellen" autocomplete="off" value="' + esc(velden.model || '') + '"><datalist id="nt-modellen">' + modelOpties(merk) + '</datalist>') +
          veld("Aantal auto's", 'nt-aantal', '<input id="nt-aantal" name="aantal" type="number" min="1" step="1" value="' + esc(velden.aantal || 1) + '">') +
          veld('Financiering', 'nt-financiering', '<select id="nt-financiering" name="financiering">' + ui.opties(metWaarde(CRM.FINANCIERING, velden.financiering), velden.financiering || 'Nog onbekend') + '</select>') +
          veld('Fase', 'nt-fase', '<select id="nt-fase" name="fase">' + ui.opties(CRM.FASEN, fase) + '</select>') +
          veld('Behandelaar', 'nt-behandelaar', '<select id="nt-behandelaar" name="behandelaar">' + ui.opties(CRM.BEHANDELAARS.map(function (x) { return { id: x.id, naam: x.kort }; }), CRM.behandelaar(velden.behandelaar) ? velden.behandelaar : CRM.gebruiker()) + '</select>') +
          veld('Bron', 'nt-bron', '<select id="nt-bron" name="bron">' + ui.opties(metWaarde(CRM.BRONNEN, velden.bron), velden.bron || 'Eigen netwerk') + '</select>') +
          veld('Notitie', 'nt-notitie', '<textarea id="nt-notitie" name="notitie">' + esc(velden.notitie || '') + '</textarea>', true) +
        '</div></section></div>';
    lade.voet.hidden = false;
    lade.voet.innerHTML = '<button type="button" class="adg-btn adg-btn--ghost adg-drawer__foot-start" data-nt-actie="annuleer">Annuleren</button>' +
      '<button type="button" class="adg-btn adg-btn--primary" data-nt-actie="bewaar">Traject aanmaken</button>';

    function modelOpties(m) { return lijstOpties(CRM.MODELLEN[m] || alleModellen()); }
    function vak(naam) { return lade.inhoud.querySelector('[data-nt="' + naam + '"]'); }
    function gekozen() { return staat.bedrijfId ? CRM.store.vind('bedrijven', staat.bedrijfId) : null; }
    function gekozenBlok(naam, sub, knop) {
      return '<div class="tr-gekozen"><span class="adg-person__text"><span class="adg-person__name">' + esc(naam) + '</span>' +
        (sub ? '<span class="adg-person__sub">' + esc(sub) + '</span>' : '') + '</span>' + knop + '</div>';
    }

    function tekenBedrijf() {
      var b = gekozen(), m = staat.markt;
      if (b || m) {
        var onder = (b ? [b.plaats, CRM.wagenparkNaam(b.wagenpark)] : [m.plaats, m.wagenpark + " auto's", 'KvK ' + m.kvk]).filter(Boolean).join(' · ');
        vak('bedrijf').innerHTML = gekozenBlok((b || m).naam, onder, '<button type="button" class="adg-btn adg-btn--ghost adg-btn--sm" data-nt-actie="ander">Ander bedrijf</button>');
      } else {
        vak('bedrijf').innerHTML = '<div class="adg-fieldgrid">' +
          '<div class="adg-field adg-field--full"><label class="adg-label" for="nt-naam">Naam</label><div class="zoekveld">' + ui.icoon('zoek', false, 18) + '<input class="adg-input" id="nt-naam" name="b_naam"></div></div>' +
          veld('KvK', 'nt-kvk', '<input id="nt-kvk" name="b_kvk" inputmode="numeric" autocomplete="off">') +
          veld('Plaats', 'nt-plaats', '<input id="nt-plaats" name="b_plaats" autocomplete="off">') +
          veld('Wagenpark', 'nt-wagenpark', '<select id="nt-wagenpark" name="b_wagenpark">' + ui.opties(CRM.WAGENPARK, '', 'Onbekend') + '</select>') +
          '<div class="adg-field--full" data-nt="treffer" hidden></div>' +
          '</div>';
        ui.bedrijfZoeker(lade.inhoud.querySelector('#nt-naam'), kiesBedrijf);
      }
    }
    /* Het KvK-veld kijkt bij acht cijfers of het bedrijf al in het CRM of in het marktbestand staat */
    function toonTreffer(kvk) {
      var plek = vak('treffer');
      if (!plek) return;
      var b = CRM.kvkGeldig(kvk) ? CRM.bedrijfMetKvk(kvk) : null, m = !b && CRM.kvkGeldig(kvk) ? CRM.markt.vind(kvk) : null;
      staat.treffer = b ? { bedrijf: b } : m ? { markt: m } : null;
      plek.hidden = !staat.treffer;
      plek.innerHTML = staat.treffer ? gekozenBlok((b || m).naam, [b ? 'Staat al in het CRM' : 'Marktbestand', (b || m).plaats].filter(Boolean).join(' · '),
        '<button type="button" class="adg-btn adg-btn--secondary adg-btn--sm" data-nt-actie="treffer">' + (b ? 'Dit bedrijf kiezen' : 'Gegevens overnemen') + '</button>') : '';
    }

    function tekenContact() {
      var lijst = staat.bedrijfId ? CRM.contactenVan(staat.bedrijfId) : [];
      var keuze = '', kies = 'nieuw';
      if (lijst.length) {
        var voor = lijst.find(function (c) { return c.id === staat.contactId; }) || lijst.find(function (c) { return c.primair; }) || lijst[0];
        kies = voor.id;
        keuze = veld('Contactpersoon', 'nt-contact', '<select id="nt-contact" name="contactKeuze">' +
          ui.opties(lijst.map(function (c) { return { id: c.id, naam: contactNaam(c) }; }).concat([{ id: 'nieuw', naam: 'Nieuwe contactpersoon' }]), kies) + '</select>', true);
      }
      vak('contact').innerHTML = '<div class="adg-fieldgrid">' + keuze +
        '<div class="adg-fieldgrid adg-field--full" data-nt="nieuwcontact"' + (kies !== 'nieuw' ? ' hidden' : '') + '>' +
          veld('Voornaam', 'nt-c-voornaam', '<input id="nt-c-voornaam" name="c_voornaam" autocomplete="off">') +
          veld('Achternaam', 'nt-c-achternaam', '<input id="nt-c-achternaam" name="c_achternaam" autocomplete="off">') +
          veld('Functie', 'nt-c-functie', '<input id="nt-c-functie" name="c_functie" autocomplete="off">') +
          veld('Rol', 'nt-c-rol', '<select id="nt-c-rol" name="c_rol">' + ui.opties(CRM.ROLLEN, '', '') + '</select>') +
          veld('Telefoon', 'nt-c-telefoon', '<input id="nt-c-telefoon" name="c_telefoon" type="tel" autocomplete="off">') +
          veld('E-mail', 'nt-c-email', '<input id="nt-c-email" name="c_email" type="email" autocomplete="off">') +
        '</div></div>';
    }

    /* x = { bedrijf } uit het CRM of { markt } uit het marktbestand. Staat dat laatste al in het CRM, dan dat bedrijf. */
    function kiesBedrijf(x) {
      var b = x.bedrijf || CRM.bedrijfMetKvk(x.markt.kvk);
      staat.bedrijfId = b ? b.id : null; staat.markt = b ? null : x.markt; staat.contactId = null; staat.treffer = null;
      tekenBedrijf(); tekenContact();
      var volgende = lade.inhoud.querySelector('#nt-contact') || lade.inhoud.querySelector('#nt-c-voornaam');
      if (volgende) volgende.focus();
    }

    function bewaarNieuw() {
      var w = ui.waarden(lade.inhoud);
      var b = gekozen(), m = staat.markt;
      if (!b && !m) {
        if (!w.b_naam) { markeer(lade.inhoud.querySelector('#nt-naam')); return; }
        if (!CRM.kvkGeldig(w.b_kvk)) { markeer(lade.inhoud.querySelector('#nt-kvk')); ui.toast('Vul het KvK-nummer in, acht cijfers'); return; }
        var dubbel = CRM.bedrijfMetKvk(w.b_kvk);
        if (dubbel) { toonTreffer(w.b_kvk); markeer(lade.inhoud.querySelector('#nt-kvk')); ui.toast('Dit KvK-nummer hoort bij ' + dubbel.naam); return; }
        m = CRM.markt.vind(w.b_kvk);
      }
      if (!b) {
        /* Uit het marktbestand komt wat er bekend is; wat je zelf invulde gaat voor */
        var basis = m ? CRM.markt.naarBedrijf(m) : { straat: '', huisnummer: '', postcode: '', plaats: '', telefoon: '', branche: '', wagenpark: '', medewerkers: '', rechtsvorm: '' };
        b = CRM.bedrijfMetKvk(m && staat.markt ? m.kvk : '') || CRM.store.bewaar('bedrijven', Object.assign(basis, staat.markt ? {} : {
          naam: w.b_naam, kvk: CRM.kvk(w.b_kvk), plaats: w.b_plaats || basis.plaats, wagenpark: w.b_wagenpark || basis.wagenpark
        }, {
          website: '', vloot: [], notitie: '', accountmanager: basis.accountmanager || w.behandelaar || CRM.gebruiker()
        }));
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
      ui.toast('Traject aangemaakt');
      CRM.open.traject(t.id);
    }

    lade.el.addEventListener('input', function (e) {
      if (e.target.id === 'nt-kvk') toonTreffer(e.target.value);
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
        lade.inhoud.querySelectorAll('[data-nt-temp]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === tk)); });
        lade.inhoud.querySelector('[name="temperatuur"]').value = tk.dataset.ntTemp;
        return;
      }
      var k = e.target.closest('[data-nt-actie]');
      if (!k) return;
      if (k.dataset.ntActie === 'treffer' && staat.treffer) kiesBedrijf(staat.treffer);
      else if (k.dataset.ntActie === 'ander') {
        staat.bedrijfId = null; staat.markt = null; staat.contactId = null;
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
