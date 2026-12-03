/* CRM zakelijk, relaties. Opbouw volgens SchermRelaties uit het design system: links de lijst met bedrijven
   (zoeken op naam of plaats), rechts het gekozen bedrijf in kaarten. Daarnaast de weergave Relatiebeheer.
   Routes: #/relaties, #/relaties?zoek=…, #/relaties/beheer, #/relaties/bedrijf/<id>. Zet zelf CRM.open.bedrijf. */
(function () {
  'use strict';

  const CRM = window.CRM, ui = CRM.ui, D = CRM.datum, S = CRM.store;
  const esc = ui.esc;
  const STREEP = '–';
  const LIJST_STAP = 100;
  const KAARTEN = ['kop', 'wagenpark', 'contacten', 'trajecten', 'opvolging', 'notities', 'gegevens'];

  /* ---------- Staat die ververs() overleeft ---------- */
  const zoeken = { tekst: '', am: '', soort: 'alle', limiet: LIJST_STAP, scroll: 0 };
  const beheer = { am: null };            /* null = de ingelogde gebruiker */
  const pagina = { id: null, limiet: 30, logSoort: 'Gebeld' };
  let huidig = null;                      /* { weergave: 'lijst'|'beheer', wortel, routeId, id } */

  /* ---------- Rekenwerk ---------- */
  function isAfgeleverd(t) { return t.fase === 'afgeleverd' && t.status !== 'verloren'; }
  function afleverDatum(t) { return t.afleverdatum || (t.historie ? CRM.traject.bereikt(t, 'afgeleverd') : null); }
  function isEcht(a) { return CRM.activiteit.soort(a.soort).echt; }
  function idNummer(id) { return Number(String(id).replace(/\D/g, '')) || 0; }
  function maandenTot(van, tot) { return Math.round(D.verschil(tot, van) / 30.44); }

  /* Eén keer door alle data: wat het scherm per bedrijf nodig heeft */
  function index() {
    const trajecten = S.alle('trajecten'), contacten = S.alle('contacten');
    const trajectMap = {}, contactMap = {}, per = {};
    function van(bid) { return per[bid] || (per[bid] = { trajecten: [], contacten: [], laatste: null, open: [], vanOns: 0, lopend: 0, klant: false }); }
    trajecten.forEach((t) => {
      trajectMap[t.id] = t;
      if (!t.bedrijfId) return;
      const p = van(t.bedrijfId);
      p.trajecten.push(t);
      if (isAfgeleverd(t)) { p.vanOns += Number(t.aantal) || 0; p.klant = true; }
      if (CRM.traject.isLopend(t)) p.lopend++;
    });
    contacten.forEach((c) => { contactMap[c.id] = c; if (c.bedrijfId) van(c.bedrijfId).contacten.push(c); });
    function bedrijfIdVan(x) {
      if (x.bedrijfId) return x.bedrijfId;
      if (x.trajectId && trajectMap[x.trajectId]) return trajectMap[x.trajectId].bedrijfId;
      if (x.contactId && contactMap[x.contactId]) return contactMap[x.contactId].bedrijfId;
      return null;
    }
    const laatstPerTraject = {};
    S.alle('activiteiten').forEach((a) => {
      if (a.trajectId && (!laatstPerTraject[a.trajectId] || a.datum > laatstPerTraject[a.trajectId])) laatstPerTraject[a.trajectId] = a.datum;
      if (!isEcht(a)) return;
      const bid = bedrijfIdVan(a);
      if (!bid) return;
      const p = van(bid);
      if (!p.laatste || a.datum > p.laatste) p.laatste = a.datum;
    });
    S.alle('herinneringen').forEach((h) => {
      if (h.klaar) return;
      const bid = bedrijfIdVan(h);
      if (bid) van(bid).open.push(h);
    });
    Object.keys(per).forEach((bid) => { per[bid].contacten.sort(contactVolgorde); });
    return { van: van, trajectMap: trajectMap, laatstPerTraject: laatstPerTraject, bedrijfIdVan: bedrijfIdVan };
  }
  function contactVolgorde(a, b) {
    if (!!a.primair !== !!b.primair) return a.primair ? -1 : 1;
    return CRM.naam(a).localeCompare(CRM.naam(b), 'nl');
  }
  function eerste(p) { return p.contacten.find((c) => c.primair) || p.contacten[0] || null; }

  /* ---------- Kleine bouwstenen ---------- */
  function bedrijfHref(id) { return '#/relaties/bedrijf/' + encodeURIComponent(id); }
  /* Wagenpark is een klasse ('11-25') of, in oude data, een getal (18) */
  function isGetal(w) { return w !== '' && w != null && !isNaN(Number(w)); }
  function wagenparkPil(w) {
    if (w == null || w === '') return '';
    const tekst = isGetal(w) ? '±' + Number(w) + " auto's" : CRM.wagenparkNaam(w);
    return tekst ? ui.pil('auto', tekst) : '';
  }
  function wagenparkSchatting(w) {
    if (w == null || w === '') return '';
    if (isGetal(w)) return String(Number(w));
    const k = CRM.wagenpark(w);
    return k ? k.naam : String(w);
  }
  function dagKort(s) { const d = D.dag(s); return d.charAt(0).toUpperCase() + d.slice(1, 2) + ' ' + D.kort(s); }
  function telefoonLink(tel) { return tel ? '<a href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">' + esc(tel) + '</a>' : ''; }
  function mailLink(m) { return m ? '<a href="mailto:' + esc(m) + '">' + esc(m) + '</a>' : ''; }
  function websiteLink(w) {
    if (!w) return '';
    const href = /^https?:\/\//i.test(w) ? w : 'https://' + w;
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(w.replace(/^https?:\/\//i, '')) + '</a>';
  }
  function leeg(tekst) { return '<p class="rel-sub">' + esc(tekst) + '</p>'; }
  function knop(soort, actie, icoon, tekst, extra) {
    return '<button class="adg-btn adg-btn--' + soort + ' adg-btn--sm" type="button"' + (actie ? ' data-actie="' + actie + '"' : '') + (extra || '') + '>' +
      (icoon ? ui.icoon(icoon, false, 18) : '') + esc(tekst) + '</button>';
  }
  function icoonKnop(actie, icoon, label) {
    return '<button class="adg-btn adg-btn--ghost adg-btn--icon adg-btn--sm" type="button" data-actie="' + actie + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + ui.icoon(icoon, false, 18) + '</button>';
  }
  function tabel(koppen, rijen) {
    return '<div class="rel-table-wrap"><table class="rel-table"><thead><tr>' + koppen.map((k) =>
      k ? '<th scope="col">' + esc(k) + '</th>' : '<th scope="col" aria-label="Actie"></th>').join('') +
      '</tr></thead><tbody>' + rijen.join('') + '</tbody></table></div>';
  }
  function bedrijfCel(b) {
    return '<td><a href="' + bedrijfHref(b.id) + '"><strong>' + esc(b.naam) + '</strong></a>' + (b.plaats ? '<span class="rel-sub">' + esc(b.plaats) + '</span>' : '') + '</td>';
  }
  /* Vervangt de inhoud, behalve als iemand er net in typt */
  function vervang(doel, html) {
    if (!doel) return;
    const a = document.activeElement;
    if (a && doel.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    doel.innerHTML = html;
  }

  /* Paginakop: weergave, accountmanager en de primaire knop. Het design system heeft hier alleen de knop. */
  function paginaKop(weergave) {
    const am = weergave === 'beheer' ? beheerAm() : zoeken.am;
    return '<div class="adg-page__head"><h1 class="adg-page__title">Relaties</h1><div class="adg-row">' +
      ui.segment('Weergave', [['lijst', 'Bedrijven'], ['beheer', 'Relatiebeheer']], weergave, 'data-weergave') +
      ui.segment('Accountmanager', [['', 'Iedereen']].concat(CRM.BEHANDELAARS.map((b) => [b.id, b.kort])), am, 'data-am') +
      '<button class="adg-btn adg-btn--primary" type="button" data-actie="nieuw-bedrijf">' + ui.icoon('plus') + 'Nieuw bedrijf</button>' +
      '</div></div>';
  }

  /* ---------- Weergave 1: lijst en bedrijf ---------- */
  function renderLijst(wortel, focus) {
    wortel.innerHTML = paginaKop('lijst') +
      '<div class="rel-grid">' +
      '<section class="adg-card rel-list" aria-label="Bedrijven">' +
      '<span class="adg-input-wrap">' + ui.icoon('zoek', false, 18) +
      '<input class="adg-input" type="search" placeholder="Naam of plaats" aria-label="Zoek een bedrijf" data-zoek value="' + esc(zoeken.tekst) + '"></span>' +
      ui.segment('Soort relatie', [['alle', 'Alle'], ['klant', 'Klanten'], ['prospect', 'Prospects']], zoeken.soort, 'data-soort') +
      '<ul class="rel-ul" data-deel="lijst"></ul>' +
      '</section>' +
      '<div class="adg-stack rel-detail" data-deel="detail"></div>' +
      '</div>';
    const ix = tekenLijst(wortel);
    tekenDetail(wortel, ix);
    toonActief(wortel);
    if (focus) {
      const veld = wortel.querySelector('[data-zoek]');
      veld.focus({ preventScroll: true });
      veld.setSelectionRange(veld.value.length, veld.value.length);
    }
  }

  function lijstRijen(ix) {
    const q = zoeken.tekst.toLowerCase().trim(), cijfers = q.replace(/\D/g, '');
    return S.alle('bedrijven').map((b) => ({ b: b, p: ix.van(b.id) })).filter((r) => {
      if (zoeken.am && r.b.accountmanager !== zoeken.am) return false;
      if (zoeken.soort === 'klant' && !r.p.klant) return false;
      if (zoeken.soort === 'prospect' && r.p.klant) return false;
      if (!q) return true;
      const teksten = [r.b.naam, r.b.plaats, r.b.telefoon];
      r.p.contacten.forEach((c) => { teksten.push(CRM.naam(c), c.email, c.telefoon); });
      if (teksten.some((t) => t && String(t).toLowerCase().indexOf(q) >= 0)) return true;
      if (cijfers.length >= 3) return [r.b.telefoon, r.b.kvk].concat(r.p.contacten.map((c) => c.telefoon)).some((t) => t && String(t).replace(/\D/g, '').indexOf(cijfers) >= 0);
      return false;
    }).sort((x, y) => (x.b.naam || '').localeCompare(y.b.naam || '', 'nl'));
  }

  function stand(p) {
    if (p.lopend) return '<span class="adg-badge adg-badge--info">' + (p.lopend === 1 ? '1 traject' : p.lopend + ' trajecten') + '</span>';
    if (p.klant) return '<span class="adg-badge">Klant</span>';
    return '<span class="adg-badge">' + (p.trajecten.length ? 'Prospect' : 'Geen traject') + '</span>';
  }

  function itemHtml(r, actief) {
    const b = r.b;
    const pillen = (b.plaats ? ui.pil('gebouw', b.plaats) : '') + wagenparkPil(b.wagenpark);
    return '<li><a href="' + bedrijfHref(b.id) + '" class="rel-item' + (actief ? ' is-active" aria-current="true' : '') + '">' +
      '<span class="rel-name">' + esc(b.naam) + '</span>' +
      (pillen ? '<span class="adg-pills">' + pillen + '</span>' : '') +
      '<span class="rel-foot">' + stand(r.p) + ui.avatar(b.accountmanager, 'klein') + '</span></a></li>';
  }

  /* Tekent de lijst en bepaalt welk bedrijf rechts staat: dat uit de route, anders het eerste in de lijst */
  function tekenLijst(wortel) {
    const ul = wortel.querySelector('[data-deel="lijst"]'), ix = index();
    if (!ul) return ix;
    const rijen = lijstRijen(ix);
    huidig.id = huidig.routeId != null ? huidig.routeId : (rijen[0] ? rijen[0].b.id : null);
    const plek = rijen.findIndex((r) => r.b.id === huidig.id);
    if (plek >= zoeken.limiet) zoeken.limiet = Math.ceil((plek + 1) / LIJST_STAP) * LIJST_STAP;
    const zicht = rijen.slice(0, zoeken.limiet);
    ul.innerHTML = rijen.length
      ? zicht.map((r) => itemHtml(r, r.b.id === huidig.id)).join('') +
        (rijen.length > zicht.length ? '<li>' + knop('ghost', 'meer-lijst', null, 'Toon meer') + '</li>' : '')
      : '<li class="adg-empty"><p class="adg-empty__text">Geen bedrijf gevonden.</p></li>';
    ul.scrollTop = zoeken.scroll;
    return ix;
  }
  /* Komt iemand binnen op een bedrijf, dan staat dat bedrijf in beeld in de lijst */
  function toonActief(wortel) {
    const ul = wortel.querySelector('[data-deel="lijst"]'), a = ul && ul.querySelector('.is-active');
    if (!a || ul.scrollHeight <= ul.clientHeight) return;
    const ra = a.getBoundingClientRect(), ru = ul.getBoundingClientRect();
    if (ra.top < ru.top || ra.bottom > ru.bottom) { ul.scrollTop += ra.top - ru.top - 8; zoeken.scroll = ul.scrollTop; }
  }
  function herlijst() {
    const vorig = huidig.id, ix = tekenLijst(huidig.wortel);
    if (huidig.id !== vorig) tekenDetail(huidig.wortel, ix);
  }

  function tekenDetail(wortel, ix) {
    const doel = wortel.querySelector('[data-deel="detail"]');
    if (!doel) return;
    const b = huidig.id ? S.vind('bedrijven', huidig.id) : null;
    CRM.kruimels(huidig.routeId != null && b ? [b.naam] : []);
    if (!b) {
      doel.dataset.id = '';
      doel.innerHTML = '<section class="adg-card adg-empty"><p class="adg-empty__text">' + (huidig.routeId != null ? 'Dit bedrijf staat er niet in.' : 'Geen bedrijf gevonden.') + '</p></section>';
      return;
    }
    if (pagina.id !== b.id) { pagina.id = b.id; pagina.limiet = 30; }
    if (doel.dataset.id !== b.id) {
      doel.dataset.id = b.id;
      doel.innerHTML = KAARTEN.map((n) => '<section class="adg-card" data-deel="' + n + '"></section>').join('');
    }
    tekenKaarten(doel, b, ix || index());
  }

  function tekenKaarten(doel, b, ix) {
    const p = ix.van(b.id), am = CRM.behandelaar(b.accountmanager), nu = D.vandaag();
    const deel = (n) => doel.querySelector('[data-deel="' + n + '"]');

    /* Kop */
    vervang(deel('kop'),
      '<div class="adg-card__head" style="margin-bottom:12px"><h2 class="adg-page__title" style="font-size:20px;line-height:28px">' + esc(b.naam) + '</h2>' +
      '<span class="adg-row">' + knop('secondary', 'bewerk-bedrijf', 'potlood', 'Bewerken') + knop('primary', 'nieuw-traject', 'plus', 'Traject') + '</span></div>' +
      '<div class="adg-pills">' + (b.plaats ? ui.pil('gebouw', b.plaats) : '') + wagenparkPil(b.wagenpark) + (am ? ui.pil('persoon', am.kort) : '') + '</div>');

    /* Wagenpark */
    const vloot = (b.vloot || []).filter((r) => r.auto || r.partij || r.einde)
      .sort((x, y) => (x.einde || '9999') < (y.einde || '9999') ? -1 : 1);
    const contract = (einde) => einde ? ui.pil('kalender', D.kort(einde), einde < nu ? 'late' : '', D.lang(einde)) : STREEP;
    const rijdt = (r) => r.auto ? esc(r.auto) + (r.aantal ? ' ×' + esc(r.aantal) : '') : STREEP;
    let wp = '<dl class="adg-dl"><div><dt>Geschat wagenpark</dt><dd class="adg-num">' + esc(wagenparkSchatting(b.wagenpark) || STREEP) + '</dd></div>';
    if (vloot.length <= 1) {
      const r = vloot[0] || {};
      wp += '<div><dt>Rijdt nu</dt><dd>' + rijdt(r) + '</dd></div><div><dt>Bij</dt><dd>' + esc(r.partij || STREEP) + '</dd></div>' +
        '<div><dt>Contract tot</dt><dd>' + contract(r.einde) + '</dd></div>';
    }
    wp += '</dl>';
    if (vloot.length > 1) {
      wp = '<div class="adg-stack">' + wp + tabel(['Rijdt nu', 'Bij', 'Contract tot'], vloot.map((r) =>
        '<tr><td>' + rijdt(r) + '</td><td>' + esc(r.partij || STREEP) + '</td><td>' + contract(r.einde) + '</td></tr>')) + '</div>';
    }
    vervang(deel('wagenpark'), '<div class="adg-card__head"><h3 class="adg-card__title">Wagenpark</h3>' + knop('secondary', 'bewerk-wagenpark', 'potlood', 'Bewerken') + '</div>' + wp);

    /* Contactpersonen */
    vervang(deel('contacten'), '<div class="adg-card__head" style="margin-bottom:12px"><h3 class="adg-card__title">Contactpersonen</h3>' +
      knop('secondary', 'nieuw-contact', 'plus', 'Contact') + '</div>' +
      (p.contacten.length ? tabel(['Naam', 'Rol in DMU', 'Verjaardag', 'E-mail', 'Telefoon', ''], p.contacten.map((c) => {
        const sub = [c.functie, c.primair ? 'eerste aanspreekpunt' : ''].filter(Boolean).join(' · ');
        return '<tr data-contact="' + esc(c.id) + '"><td><strong>' + esc(CRM.naam(c) || STREEP) + '</strong>' +
          (sub ? '<span class="rel-sub">' + esc(sub.charAt(0).toUpperCase() + sub.slice(1)) + '</span>' : '') +
          (c.notitie ? '<span class="rel-sub">' + esc(c.notitie) + '</span>' : '') + '</td>' +
          '<td>' + (c.rol ? '<span class="adg-badge">' + esc(c.rol) + '</span>' : STREEP) + '</td>' +
          '<td>' + verjaardagPil(c.verjaardag) + '</td>' +
          '<td>' + (mailLink(c.email) || STREEP) + '</td>' +
          '<td class="adg-num">' + (telefoonLink(c.telefoon) || STREEP) + '</td>' +
          '<td class="rel-acties">' + icoonKnop('bewerk-contact', 'potlood', 'Bewerken') + icoonKnop('contact-menu', 'meer', 'Meer') + '</td></tr>';
      })) : leeg('Nog geen contactpersonen.')));

    /* Trajecten: lopend eerst, daarna wat het laatst bewoog */
    const beweging = (t) => {
      const h = t.historie && t.historie.length ? t.historie[t.historie.length - 1].datum : t.aangemaakt;
      return [h, t.geslotenOp, ix.laatstPerTraject[t.id]].filter(Boolean).sort().pop() || '';
    };
    const tr = p.trajecten.slice().sort((x, y) => {
      const lx = CRM.traject.isLopend(x), ly = CRM.traject.isLopend(y);
      if (lx !== ly) return lx ? -1 : 1;
      const a = beweging(x), c = beweging(y);
      return a < c ? 1 : a > c ? -1 : 0;
    });
    vervang(deel('trajecten'), '<h3 class="adg-card__title" style="margin-bottom:12px">Trajecten</h3>' +
      (tr.length ? '<ul class="rel-ul">' + tr.map(trajectRij).join('') + '</ul>' : leeg('Nog geen trajecten.')));

    /* Opvolging */
    const open = p.open.slice().sort((x, y) => (x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0));
    vervang(deel('opvolging'), '<div class="adg-card__head" style="margin-bottom:12px"><h3 class="adg-card__title">Opvolging</h3>' +
      knop('secondary', 'nieuwe-herinnering', 'plus', 'Herinnering') + '</div>' +
      (open.length ? '<ul class="rel-ul">' + open.map((h) => {
        const tekst = h.tekst || h.soort;
        return '<li class="rel-traject">' +
          '<button class="adg-check" type="button" role="checkbox" aria-checked="false" data-rondaf="' + esc(h.id) + '" aria-label="' + esc(tekst) + ' afvinken">' + ui.icoon('vink', true) + '</button>' +
          '<button type="button" class="rel-knop rel-name" data-herinnering="' + esc(h.id) + '">' + esc(tekst) + '</button>' +
          ui.pil(CRM.herinnering.soort(h.soort).icoon, h.soort) + ui.datumPil(h.datum) + ui.avatar(h.voor, 'klein') + '</li>';
      }).join('') + '</ul>' : leeg('Niets gepland.')));

    /* Notities: de invoerregel staat vast, de lijst eronder ververst */
    const notities = deel('notities');
    if (!notities.querySelector('[data-logtekst]')) {
      notities.innerHTML = '<h3 class="adg-card__title" style="margin-bottom:12px">Notities</h3>' +
        '<div class="rel-log"><select class="adg-select" data-logsoort aria-label="Soort">' + ui.opties(CRM.ACTIVITEITEN.map((a) => a.soort), pagina.logSoort) + '</select>' +
        '<input class="adg-input" type="text" data-logtekst placeholder="Wat is er besproken" aria-label="Wat is er besproken">' +
        '<button class="adg-btn adg-btn--secondary" type="button" data-actie="log">Vastleggen</button></div>' +
        '<div data-deel="notitielijst"></div>';
    }
    const acts = S.alle('activiteiten').filter((a) => ix.bedrijfIdVan(a) === b.id)
      .sort((x, y) => (x.datum < y.datum ? 1 : x.datum > y.datum ? -1 : idNummer(y.id) - idNummer(x.id)));
    const zicht = acts.slice(0, pagina.limiet);
    notities.querySelector('[data-deel="notitielijst"]').innerHTML = acts.length
      ? '<ol class="adg-activity">' + zicht.map((a) => {
        const door = CRM.behandelaar(a.door);
        return '<li>' + (door ? ui.avatar(door.id, 'klein') : '<span class="adg-avatar adg-avatar--sm" aria-hidden="true"></span>') +
          '<div><p><strong>' + esc(door ? door.kort : a.soort) + '</strong>' + (a.tekst ? ' ' + esc(a.tekst) : '') + '</p>' +
          '<time datetime="' + esc(a.datum) + '">' + esc(a.soort + ' · ' + dagKort(a.datum)) + '</time></div></li>';
      }).join('') + '</ol>' + (acts.length > zicht.length ? '<div style="margin-top:16px">' + knop('ghost', 'meer-notities', null, 'Toon meer') + '</div>' : '')
      : leeg('Nog niets vastgelegd.');

    /* Gegevens: alleen wat is ingevuld */
    const adres = [[b.straat, b.huisnummer].filter(Boolean).join(' '), [b.postcode, b.plaats].filter(Boolean).join(' ')].filter(Boolean).map(esc).join('<br>');
    const rijen = [['Adres', adres], ['Telefoon', telefoonLink(b.telefoon)], ['Website', websiteLink(b.website)], ['KvK', esc(b.kvk)],
      ['Branche', esc(b.branche)], ['Rechtsvorm', esc(b.rechtsvorm)], ['Medewerkers', esc(b.medewerkers)], ['Notitie', esc(b.notitie)]].filter((r) => r[1]);
    vervang(deel('gegevens'), '<h3 class="adg-card__title" style="margin-bottom:16px">Gegevens</h3>' +
      (rijen.length ? '<dl class="adg-dl">' + rijen.map((r) => '<div><dt>' + r[0] + '</dt><dd' + (r[0] === 'KvK' ? ' class="adg-num"' : '') + '>' + r[1] + '</dd></div>').join('') + '</dl>' : leeg('Nog niets ingevuld.')));
  }

  function verjaardagPil(mmdd) {
    if (!mmdd) return STREEP;
    const [m, d] = mmdd.split('-').map(Number), datum = d + ' ' + D.MAANDEN_KORT[m - 1];
    const n = D.verschil(D.volgendeVerjaardag(mmdd), D.vandaag());
    if (n <= 14) return ui.pil('taart', n === 0 ? 'Vandaag' : n === 1 ? 'Morgen' : n + ' dagen', 'today', d + ' ' + D.MAANDEN[m - 1]);
    return ui.pil('taart', datum);
  }

  function trajectRij(t) {
    const n = CRM.FASEN.length, i = Math.max(0, CRM.faseIndex(t.fase)), f = CRM.FASEN[i];
    let staat;
    if (t.status === 'verloren') staat = '<span class="adg-badge adg-badge--danger">Verloren</span>';
    else if (t.status === 'geparkeerd') staat = t.opnieuwOp ? ui.datumPil(t.opnieuwOp, false, { icoon: 'herhaal', titel: 'Opnieuw oppakken op ' + D.lang(t.opnieuwOp) }) : '<span class="adg-badge">Later opnieuw</span>';
    else if (t.fase === 'afgeleverd') { const ad = afleverDatum(t); staat = ui.datumPil(ad || D.vandaag(), true, { gedaan: 'Gedaan', titel: ad ? 'Afgeleverd op ' + D.lang(ad) : '' }); }
    else { const v = CRM.traject.volgendeActie(t); staat = ui.temp(t.temperatuur) + (v ? ui.datumPil(v.datum, false, { titel: v.tekst || v.soort }) : ''); }
    return '<li class="rel-traject">' +
      '<span class="adg-phasebar adg-phasebar--mini" role="img" aria-label="Fase ' + (i + 1) + ' van ' + n + ': ' + esc(f.naam) + '"><ol class="adg-phasebar__track" aria-hidden="true">' +
      CRM.FASEN.map((_, j) => '<li' + (j < i ? ' class="is-done"' : j === i ? ' class="is-current"' : '') + '></li>').join('') +
      '</ol><span class="adg-phasebar__label">' + esc(f.naam) + '</span></span>' +
      '<button type="button" class="rel-knop rel-name" data-traject="' + esc(t.id) + '">' + esc(CRM.autoMetAantal(t)) + '</button>' +
      staat + '</li>';
  }

  /* ---------- Weergave 2: relatiebeheer ---------- */
  function beheerAm() { return beheer.am == null ? CRM.gebruiker() : beheer.am; }
  function renderBeheer(wortel) {
    CRM.kruimels([]);
    wortel.innerHTML = paginaKop('beheer') + '<div class="adg-stack" data-deel="beheer"></div>';
    tekenBeheer(wortel);
  }
  function beheerKaart(titel, aantal, inhoud) {
    return '<section class="adg-card"><div class="adg-card__head" style="margin-bottom:12px"><h2 class="adg-card__title">' + esc(titel) + '</h2>' +
      '<span class="adg-badge">' + aantal + '</span></div>' + inhoud + '</section>';
  }
  function tekenBeheer(wortel) {
    const am = beheerAm(), ix = index(), nu = D.vandaag();
    const bedrijven = {};
    S.alle('bedrijven').forEach((b) => { bedrijven[b.id] = b; });
    const vanAm = (b, t) => !am || (b && b.accountmanager === am) || (b && !b.accountmanager && t && t.behandelaar === am);
    const laatsteTekst = (s) => s ? '<span title="' + esc(D.lang(s)) + '">' + esc(D.relatief(s)) + '</span>' : STREEP;

    /* Na aflevering: alles wat in de laatste 12 maanden is afgeleverd */
    const jaarTerug = D.plusMaanden(nu, -12);
    const nh = S.alle('trajecten').filter((t) => {
      const ad = afleverDatum(t);
      return isAfgeleverd(t) && ad && ad >= jaarTerug && ad <= nu && bedrijven[t.bedrijfId] && vanAm(bedrijven[t.bedrijfId], t);
    }).map((t) => {
      const gepland = S.alle('herinneringen').filter((h) => !h.klaar && h.trajectId === t.id && h.soort === 'Na aflevering')
        .sort((a, b) => (a.datum < b.datum ? -1 : 1))[0] || null;
      const ad = afleverDatum(t), laatste = ix.van(t.bedrijfId).laatste;
      return { t: t, b: bedrijven[t.bedrijfId], ad: ad, gepland: gepland, sinds: laatste && laatste >= ad ? laatste : null };
    }).sort((x, y) => {
      if (!x.gepland !== !y.gepland) return x.gepland ? 1 : -1;
      const a = x.gepland ? x.gepland.datum : x.ad, b = y.gepland ? y.gepland.datum : y.ad;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    const nhHtml = nh.length ? tabel(['Bedrijf', 'Auto', 'Afgeleverd', 'Laatste contact', 'Gepland contact'], nh.map((r) =>
      '<tr>' + bedrijfCel(r.b) +
      '<td>' + esc(CRM.autoMetAantal(r.t)) + '</td>' +
      '<td>' + esc(D.kort(r.ad)) + '</td>' +
      '<td>' + laatsteTekst(r.sinds) + '</td>' +
      '<td>' + (r.gepland
        ? '<button type="button" class="rel-knop" data-herinnering="' + esc(r.gepland.id) + '">' + ui.datumPil(r.gepland.datum) + '</button>'
        : knop('secondary', null, 'kalender', 'Plan contact', ' data-plan-na="' + esc(r.t.id) + '"')) + '</td></tr>'))
      : leeg('Geen afleveringen in de laatste 12 maanden.');

    /* Vervanging binnen 24 maanden: vloot van het bedrijf en leasecontracten via ons */
    const van = D.plusMaanden(nu, -3), tot = D.plusMaanden(nu, 24);
    const vv = [];
    S.alle('bedrijven').forEach((b) => {
      if (!vanAm(b)) return;
      (b.vloot || []).forEach((r) => {
        if (r.einde && r.einde >= van && r.einde <= tot) vv.push({ b: b, wat: r.auto || 'Onbekend', aantal: Number(r.aantal) || 0, partij: r.partij || '', einde: r.einde });
      });
    });
    S.alle('trajecten').forEach((t) => {
      const ad = afleverDatum(t);
      if (!isAfgeleverd(t) || !ad || !t.looptijd || !/lease/i.test(t.financiering || '')) return;
      const einde = D.plusMaanden(ad, Number(t.looptijd));
      const b = bedrijven[t.bedrijfId];
      if (b && einde >= van && einde <= tot && vanAm(b, t)) vv.push({ b: b, wat: CRM.auto(t), aantal: Number(t.aantal) || 0, partij: 'ADG', einde: einde });
    });
    vv.sort((x, y) => (x.einde < y.einde ? -1 : x.einde > y.einde ? 1 : x.b.naam.localeCompare(y.b.naam, 'nl')));
    const vvHtml = vv.length ? tabel(['Bedrijf', 'Rijdt nu', 'Bij', 'Contract tot', 'Nog', ''], vv.map((r) => {
      const m = maandenTot(nu, r.einde), loopt = ix.van(r.b.id).trajecten.find(CRM.traject.isLopend);
      const nog = r.einde < nu ? 'Verlopen' : m <= 0 ? 'Deze maand' : m === 1 ? '1 maand' : m + ' maanden';
      return '<tr>' + bedrijfCel(r.b) +
        '<td>' + esc(r.wat) + (r.aantal ? ' ×' + r.aantal : '') + '</td>' +
        '<td>' + esc(r.partij || STREEP) + '</td>' +
        '<td>' + ui.pil('kalender', D.kort(r.einde), r.einde < nu ? 'late' : '', D.lang(r.einde)) + '</td>' +
        '<td class="adg-num">' + nog + '</td>' +
        '<td class="rel-acties">' + (loopt
          ? knop('ghost', null, null, 'Bekijk traject', ' data-traject="' + esc(loopt.id) + '"')
          : knop('secondary', null, 'plus', 'Start traject', ' data-start="' + esc(r.b.id) + '" data-aantal="' + r.aantal + '"')) + '</td></tr>';
    })) : leeg('Geen contracten die binnen 24 maanden aflopen.');

    /* Lang geen contact: klanten zonder echt contact in 6 maanden en zonder open herinnering */
    const halfjaar = D.plusMaanden(nu, -6);
    const lg = S.alle('bedrijven').filter((b) => {
      const p = ix.van(b.id);
      return vanAm(b) && p.klant && (!p.laatste || p.laatste < halfjaar) && !p.open.length;
    }).map((b) => ({ b: b, p: ix.van(b.id) }))
      .sort((x, y) => ((x.p.laatste || '') < (y.p.laatste || '') ? -1 : (x.p.laatste || '') > (y.p.laatste || '') ? 1 : x.b.naam.localeCompare(y.b.naam, 'nl')));
    const lgHtml = lg.length ? tabel(['Bedrijf', 'Aanspreekpunt', "Auto's van ons", 'Laatste contact', ''], lg.map((r) => {
      const c = eerste(r.p);
      return '<tr>' + bedrijfCel(r.b) +
        '<td>' + (c ? esc(CRM.naam(c)) + (c.rol ? '<span class="rel-sub">' + esc(c.rol) + '</span>' : '') : STREEP) + '</td>' +
        '<td class="adg-num">' + r.p.vanOns + '</td>' +
        '<td>' + laatsteTekst(r.p.laatste) + '</td>' +
        '<td class="rel-acties">' + knop('secondary', null, 'kalender', 'Plan contact', ' data-plan-bedrijf="' + esc(r.b.id) + '" data-contact-id="' + esc(c ? c.id : '') + '"') + '</td></tr>';
    })) : leeg('Iedereen is recent gesproken.');

    vervang(wortel.querySelector('[data-deel="beheer"]'),
      beheerKaart('Na aflevering', nh.length, nhHtml) +
      beheerKaart('Vervanging binnen 24 maanden', vv.length, vvHtml) +
      beheerKaart('Lang geen contact', lg.length, lgHtml));
  }

  /* ---------- Dialogen, met velden uit het design system ---------- */
  function veld(label, html, breed) { return '<div class="adg-field' + (breed ? ' adg-field--full' : '') + '"><label class="adg-label">' + label + '</label>' + html + '</div>'; }
  function invoer(naam, waarde, type, extra) { return '<input class="adg-input" name="' + naam + '" type="' + (type || 'text') + '" value="' + esc(waarde == null ? '' : waarde) + '"' + (extra || '') + '>'; }
  function keuze(naam, opties) { return '<select class="adg-select" name="' + naam + '">' + opties + '</select>'; }
  function tekstvak(naam, waarde) { return '<textarea class="adg-textarea" name="' + naam + '">' + esc(waarde || '') + '</textarea>'; }
  function amKeuze(gekozen) { return keuze('accountmanager', ui.opties(CRM.BEHANDELAARS, gekozen || '', 'Nog niemand')); }
  let veldTeller = 0;
  function koppelLabels(d) {
    d.querySelectorAll('.adg-field').forEach((v) => {
      const l = v.querySelector('label'), f = v.querySelector('input,select,textarea');
      if (l && f && !f.id) { f.id = 'rel-v' + (++veldTeller); l.htmlFor = f.id; }
    });
  }

  /* KvK is verplicht en uniek. Staat het nummer al in het CRM, dan bieden we dat bedrijf aan. */
  function kvkFout(d, kvk, behalveId) {
    const veldKvk = d.querySelector('[name="kvk"]');
    if (!CRM.kvkGeldig(kvk)) { ui.toast('Vul het KvK-nummer in, acht cijfers.'); veldKvk.focus(); return true; }
    const dubbel = CRM.bedrijfMetKvk(kvk, behalveId);
    if (dubbel) {
      ui.toast('Dit KvK-nummer hoort bij ' + dubbel.naam + '.', { tekst: 'Openen', doe: () => { ui.sluitDialogen(); CRM.open.bedrijf(dubbel.id); } });
      veldKvk.focus(); return true;
    }
    return false;
  }

  function nieuwBedrijf() {
    const h = ui.dialoog({
      titel: 'Nieuw bedrijf',
      inhoud: '<div class="adg-fieldgrid">' +
        '<div class="adg-field adg-field--full"><label class="adg-label">Naam</label><div class="adg-input-wrap">' + ui.icoon('zoek', false, 18) + invoer('naam') + '</div></div>' +
        veld('KvK', invoer('kvk', '', 'text', ' inputmode="numeric" autocomplete="off"')) + veld('Plaats', invoer('plaats')) +
        veld('Telefoon', invoer('telefoon', '', 'tel')) +
        veld('Wagenpark', keuze('wagenpark', ui.opties(CRM.WAGENPARK, '', 'Onbekend'))) +
        veld('Accountmanager', amKeuze(CRM.gebruiker()), true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Aanmaken', soort: 'primair', doe: (d) => {
          const w = ui.waarden(d);
          if (!w.naam) { ui.toast('Vul een bedrijfsnaam in.'); d.querySelector('[name="naam"]').focus(); return false; }
          if (kvkFout(d, w.kvk)) return false;
          /* Uit het marktbestand komt wat er bekend is (adres, branche, rechtsvorm); wat in de velden staat gaat voor */
          const m = CRM.markt.vind(w.kvk);
          const basis = m ? CRM.markt.naarBedrijf(m) : { straat: '', huisnummer: '', postcode: '', branche: '', medewerkers: '', rechtsvorm: '' };
          const b = S.bewaar('bedrijven', Object.assign(basis, {
            naam: w.naam, kvk: CRM.kvk(w.kvk), plaats: w.plaats, telefoon: w.telefoon, website: '', wagenpark: w.wagenpark,
            vloot: [], accountmanager: w.accountmanager || null, notitie: ''
          }));
          CRM.open.bedrijf(b.id);
        }
      }]
    });
    koppelLabels(h.el);
    const vul = (m) => {
      const v = CRM.markt.naarBedrijf(m);
      ['naam', 'kvk', 'plaats', 'telefoon', 'wagenpark', 'accountmanager'].forEach((k) => { h.el.querySelector('[name="' + k + '"]').value = v[k] || ''; });
    };
    ui.bedrijfZoeker(h.el.querySelector('[name="naam"]'), (x) => {
      if (x.bedrijf) { h.sluit(); CRM.open.bedrijf(x.bedrijf.id); } else vul(x.markt);
    });
    h.el.querySelector('[name="kvk"]').addEventListener('input', (e) => {
      if (!CRM.kvkGeldig(e.target.value)) return;
      const al = CRM.bedrijfMetKvk(e.target.value), m = al ? null : CRM.markt.vind(e.target.value);
      if (al) ui.toast('Dit KvK-nummer hoort bij ' + al.naam + '.', { tekst: 'Openen', doe: () => { ui.sluitDialogen(); CRM.open.bedrijf(al.id); } });
      else if (m) vul(m);
    });
  }

  function bewerkBedrijf(b) {
    const h = ui.dialoog({
      titel: 'Gegevens bewerken', breed: true,
      inhoud: '<div class="adg-fieldgrid">' + veld('Naam', invoer('naam', b.naam), true) +
        veld('Straat', invoer('straat', b.straat)) + veld('Huisnummer', invoer('huisnummer', b.huisnummer)) +
        veld('Postcode', invoer('postcode', b.postcode)) + veld('Plaats', invoer('plaats', b.plaats)) +
        veld('Telefoon', invoer('telefoon', b.telefoon, 'tel')) + veld('Website', invoer('website', b.website)) +
        veld('KvK', invoer('kvk', b.kvk || '', 'text', ' inputmode="numeric" autocomplete="off"')) + veld('Branche', invoer('branche', b.branche)) +
        veld('Rechtsvorm', invoer('rechtsvorm', b.rechtsvorm)) +
        veld('Medewerkers', keuze('medewerkers', ui.opties(CRM.MEDEWERKERS, b.medewerkers || '', 'Onbekend'))) +
        veld('Accountmanager', amKeuze(b.accountmanager), true) +
        veld('Notitie', tekstvak('notitie', b.notitie), true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Opslaan', soort: 'primair', doe: (d) => {
          const w = ui.waarden(d);
          if (!w.naam) { ui.toast('Vul een bedrijfsnaam in.'); return false; }
          if (kvkFout(d, w.kvk, b.id)) return false;
          Object.assign(b, w, { kvk: CRM.kvk(w.kvk), accountmanager: w.accountmanager || null });
          S.bewaar('bedrijven', b);
        }
      }]
    });
    koppelLabels(h.el);
  }

  /* Wagenpark: de schatting en per regel wat ze rijden, bij wie en tot wanneer */
  function bewerkWagenpark(b) {
    const regels = (b.vloot || []).map((r) => Object.assign({}, r));
    const h = ui.dialoog({
      titel: 'Wagenpark bewerken', breed: true,
      inhoud: '<div class="adg-stack"><div class="adg-fieldgrid">' +
        veld('Geschat wagenpark', keuze('wagenpark', ui.opties(CRM.WAGENPARK, CRM.wagenparkId(b.wagenpark), 'Onbekend'))) + '</div>' +
        '<div class="rel-vloot" data-vloot-lijst></div>' +
        '<div>' + knop('ghost', 'vloot-plus', 'plus', 'Regel toevoegen') + '</div>' +
        '<datalist id="rel-partijen">' + CRM.LEASEMAATSCHAPPIJEN.concat(['Eigen bezit']).map((x) => '<option value="' + esc(x) + '">').join('') + '</datalist></div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Opslaan', soort: 'primair', doe: (d) => {
          const w = d.querySelector('[name="wagenpark"]').value;
          b.wagenpark = w || null;
          b.vloot = regels.map((r) => ({ auto: String(r.auto || '').trim(), aantal: r.aantal === '' || r.aantal == null ? null : Math.max(0, Math.round(Number(r.aantal))), partij: String(r.partij || '').trim(), einde: r.einde || null }))
            .filter((r) => r.auto || r.partij || r.einde);
          S.bewaar('bedrijven', b);
        }
      }]
    });
    koppelLabels(h.el);
    const lijst = h.el.querySelector('[data-vloot-lijst]');
    function teken() {
      lijst.innerHTML = regels.length
        ? '<div class="rel-vloot__regel rel-vloot__kop" aria-hidden="true"><span>Rijdt nu</span><span>Aantal</span><span>Bij</span><span>Contract tot</span><span></span></div>' +
          regels.map((r, i) => '<div class="rel-vloot__regel" data-vloot="' + i + '">' +
            '<input class="adg-input" type="text" data-veld="auto" aria-label="Rijdt nu" value="' + esc(r.auto || '') + '">' +
            '<input class="adg-input" type="number" min="0" data-veld="aantal" aria-label="Aantal" value="' + esc(r.aantal == null ? '' : r.aantal) + '">' +
            '<input class="adg-input" type="text" list="rel-partijen" data-veld="partij" aria-label="Bij" value="' + esc(r.partij || '') + '">' +
            '<input class="adg-input" type="date" data-veld="einde" aria-label="Contract tot" value="' + esc(r.einde || '') + '">' +
            icoonKnop('vloot-weg', 'prullenbak', 'Regel verwijderen') + '</div>').join('')
        : '';
    }
    teken();
    h.el.addEventListener('input', (e) => {
      const rij = e.target.closest('[data-vloot]');
      if (rij && e.target.dataset.veld) regels[Number(rij.dataset.vloot)][e.target.dataset.veld] = e.target.value;
    });
    h.el.addEventListener('click', (e) => {
      const k = e.target.closest('[data-actie]');
      if (!k) return;
      if (k.dataset.actie === 'vloot-plus') {
        regels.push({ auto: '', aantal: 1, partij: '', einde: null });
        teken();
        const alle = lijst.querySelectorAll('[data-veld="auto"]');
        alle[alle.length - 1].focus();
      } else if (k.dataset.actie === 'vloot-weg') {
        regels.splice(Number(k.closest('[data-vloot]').dataset.vloot), 1);
        teken();
      }
    });
  }

  function bewerkContact(b, c) {
    const nieuw = !c;
    c = c || { bedrijfId: b.id };
    const [vm, vd] = c.verjaardag ? c.verjaardag.split('-') : ['', ''];
    const dagen = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
    const h = ui.dialoog({
      titel: nieuw ? 'Contactpersoon toevoegen' : 'Contactpersoon bewerken', breed: true,
      inhoud: '<div class="adg-fieldgrid">' +
        veld('Aanhef', keuze('aanhef', ui.opties(['Dhr.', 'Mevr.'], c.aanhef || '', 'Geen'))) +
        veld('Voornaam', invoer('voornaam', c.voornaam)) + veld('Tussenvoegsel', invoer('tussenvoegsel', c.tussenvoegsel)) +
        veld('Achternaam', invoer('achternaam', c.achternaam)) + veld('Functie', invoer('functie', c.functie)) +
        veld('Rol in DMU', keuze('rol', ui.opties(CRM.ROLLEN, c.rol || '', 'Onbekend'))) +
        veld('Telefoon', invoer('telefoon', c.telefoon, 'tel')) + veld('E-mail', invoer('email', c.email, 'email')) +
        '<div class="adg-field"><span class="adg-label">Verjaardag</span><div class="rel-verjaardag">' +
        '<select class="adg-select" name="vjDag" aria-label="Dag">' + ui.opties(dagen.map((d) => ({ id: d, naam: String(Number(d)) })), vd, 'Dag') + '</select>' +
        '<select class="adg-select" name="vjMaand" aria-label="Maand">' + ui.opties(D.MAANDEN.map((m, i) => ({ id: String(i + 1).padStart(2, '0'), naam: m })), vm, 'Maand') + '</select></div></div>' +
        veld('Persoonlijke notitie', tekstvak('notitie', c.notitie), true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Opslaan', soort: 'primair', doe: (d) => {
          const w = ui.waarden(d);
          if (!w.voornaam && !w.achternaam) { ui.toast('Vul een naam in.'); return false; }
          if (!!w.vjDag !== !!w.vjMaand) { ui.toast('Kies bij de verjaardag zowel dag als maand.'); return false; }
          const verjaardag = w.vjDag ? w.vjMaand + '-' + w.vjDag : '';
          delete w.vjDag; delete w.vjMaand;
          Object.assign(c, w, { verjaardag: verjaardag });
          if (nieuw) c.primair = !CRM.contactenVan(b.id).some((x) => x.primair);
          S.bewaar('contacten', c);
        }
      }]
    });
    koppelLabels(h.el);
  }

  function maakPrimair(b, c) {
    CRM.contactenVan(b.id).forEach((x) => {
      const moet = x.id === c.id;
      if (!!x.primair !== moet) { x.primair = moet; S.bewaar('contacten', x); }
    });
  }

  function verwijderContact(b, c) {
    if (S.waar('trajecten', (t) => t.contactId === c.id).length) {
      ui.toast(CRM.naam(c) + ' hangt aan een traject en blijft staan.');
      return;
    }
    ui.bevestig('Contactpersoon verwijderen', CRM.naam(c) + ' verdwijnt uit de relatie.', 'Verwijderen').then((ja) => {
      if (!ja) return;
      S.waar('herinneringen', (h) => h.contactId === c.id).forEach((h) => { h.contactId = null; h.bedrijfId = h.bedrijfId || b.id; S.bewaar('herinneringen', h); });
      S.verwijder('contacten', c.id);
      if (c.primair) {
        const rest = CRM.contactenVan(b.id).sort(contactVolgorde)[0];
        if (rest) { rest.primair = true; S.bewaar('contacten', rest); }
      }
      ui.toast(CRM.naam(c) + ' is verwijderd.');
    });
  }

  function contactMenu(k, b, c) {
    const items = [];
    if (!c.primair) items.push({ html: ui.icoon('persoon', true) + 'Eerste aanspreekpunt maken', doe: () => maakPrimair(b, c) });
    const alGepland = S.waar('herinneringen', (h) => !h.klaar && h.soort === 'Verjaardag' && h.contactId === c.id).length;
    if (c.verjaardag && !alGepland) {
      items.push({ html: ui.icoon('taart', true) + 'Verjaardag in opvolging', doe: () => CRM.open.herinnering({
        contactId: c.id, bedrijfId: b.id, soort: 'Verjaardag', datum: D.volgendeVerjaardag(c.verjaardag), tekst: 'Verjaardag ' + CRM.naam(c), jaarlijks: true
      }) });
    }
    items.push({ html: ui.icoon('prullenbak', true) + 'Verwijderen', doe: () => verwijderContact(b, c) });
    ui.menu(k, items);
  }

  function logActiviteit(wortel, b) {
    const veldEl = wortel.querySelector('[data-logtekst]');
    if (!veldEl || !b) return;
    const c = eerste(index().van(b.id));
    const tekst = veldEl.value.trim();
    veldEl.value = '';
    CRM.activiteit.log({ bedrijfId: b.id, contactId: c ? c.id : null, soort: pagina.logSoort, tekst: tekst });
    ui.toast(pagina.logSoort + ' vastgelegd.');
  }

  /* ---------- Gebeurtenissen: één luisteraar per soort op de wortel ---------- */
  function kiesSegment(seg, k) {
    const v = k.dataset.value;
    if (seg.hasAttribute('data-weergave')) {
      if (v !== huidig.weergave) CRM.ga(v === 'beheer' ? 'relaties/beheer' : 'relaties');
      return;
    }
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === k)));
    if (seg.hasAttribute('data-am') && huidig.weergave === 'beheer') { beheer.am = v; tekenBeheer(huidig.wortel); return; }
    if (seg.hasAttribute('data-am')) zoeken.am = v;
    else if (seg.hasAttribute('data-soort')) zoeken.soort = v;
    zoeken.limiet = LIJST_STAP; zoeken.scroll = 0;
    herlijst();
  }

  function koppel(wortel) {
    wortel.addEventListener('click', (e) => {
      const k = e.target.closest('button');
      if (!k || !wortel.contains(k)) return;
      const seg = k.closest('.adg-segmented');
      if (seg && k.dataset.value != null) { kiesSegment(seg, k); return; }
      const ds = k.dataset, b = huidig && huidig.id ? S.vind('bedrijven', huidig.id) : null;

      if (ds.planNa) {
        const t = S.vind('trajecten', ds.planNa), morgen = D.plus(D.vandaag(), 1);
        let datum = D.plusMaanden(afleverDatum(t), 3);
        if (datum < morgen) datum = morgen;
        CRM.open.herinnering({ trajectId: t.id, soort: 'Na aflevering', datum: datum });
        return;
      }
      if (ds.planBedrijf) { CRM.open.herinnering({ bedrijfId: ds.planBedrijf, contactId: ds.contactId || null }); return; }
      if (ds.start) { CRM.open.nieuwTraject({ bedrijfId: ds.start, aantal: Number(ds.aantal) || 1 }); return; }
      if (ds.herinnering) { CRM.open.herinnering({ id: ds.herinnering }); return; }
      if (ds.rondaf) {
        const h = S.vind('herinneringen', ds.rondaf);
        if (h) { k.setAttribute('aria-checked', 'true'); CRM.herinnering.vinkAf(h); }
        return;
      }
      if (ds.traject) { CRM.open.traject(ds.traject); return; }

      const rij = k.closest('[data-contact]'), c = rij ? S.vind('contacten', rij.dataset.contact) : null;
      switch (ds.actie) {
        case 'nieuw-bedrijf': nieuwBedrijf(); break;
        case 'meer-lijst': zoeken.limiet += LIJST_STAP; tekenLijst(wortel); break;
        case 'nieuw-traject': if (b) CRM.open.nieuwTraject({ bedrijfId: b.id }); break;
        case 'bewerk-bedrijf': if (b) bewerkBedrijf(b); break;
        case 'bewerk-wagenpark': if (b) bewerkWagenpark(b); break;
        case 'nieuw-contact': if (b) bewerkContact(b, null); break;
        case 'bewerk-contact': if (b && c) bewerkContact(b, c); break;
        case 'contact-menu': if (b && c) { e.stopPropagation(); contactMenu(k, b, c); } break;
        case 'nieuwe-herinnering': if (b) CRM.open.herinnering({ bedrijfId: b.id }); break;
        case 'log': logActiviteit(wortel, b); break;
        case 'meer-notities': pagina.limiet += 30; if (b) tekenKaarten(wortel.querySelector('[data-deel="detail"]'), b, index()); break;
      }
    });

    wortel.addEventListener('input', (e) => {
      if (!e.target.matches('[data-zoek]')) return;
      zoeken.tekst = e.target.value; zoeken.limiet = LIJST_STAP; zoeken.scroll = 0;
      herlijst();
    });
    wortel.addEventListener('change', (e) => {
      if (e.target.matches('[data-logsoort]')) pagina.logSoort = e.target.value;
    });
    wortel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-logtekst]')) { e.preventDefault(); logActiviteit(wortel, huidig.id ? S.vind('bedrijven', huidig.id) : null); }
    });
    /* scroll bubbelt niet: vangen op de weg naar beneden */
    wortel.addEventListener('scroll', (e) => {
      if (e.target.matches && e.target.matches('[data-deel="lijst"]')) zoeken.scroll = e.target.scrollTop;
    }, true);
  }

  /* ---------- Aanmelden ---------- */
  function render(el, route) {
    const wortel = document.createElement('div');
    wortel.className = 'rel';
    el.innerHTML = '';
    el.appendChild(wortel);
    koppel(wortel);
    const [eerste, tweede] = route.delen;
    if (route.vraag.zoek != null) { zoeken.tekst = route.vraag.zoek; zoeken.limiet = LIJST_STAP; zoeken.scroll = 0; }
    if (eerste === 'beheer') { huidig = { weergave: 'beheer', wortel: wortel, routeId: null, id: null }; renderBeheer(wortel); }
    else {
      huidig = { weergave: 'lijst', wortel: wortel, routeId: eerste === 'bedrijf' ? (tweede || '') : null, id: null };
      renderLijst(wortel, eerste !== 'bedrijf');
    }
  }

  function ververs() {
    const el = document.getElementById('pagina');
    if (!huidig || !huidig.wortel.isConnected) { render(el, CRM.route()); return; }
    const main = document.querySelector('.adg-main'), top = main ? main.scrollTop : 0, w = huidig.wortel;
    if (huidig.weergave === 'beheer') tekenBeheer(w);
    else tekenDetail(w, tekenLijst(w));
    if (main) main.scrollTop = top;
  }

  CRM.open.bedrijf = function (id) { CRM.ga('relaties/bedrijf/' + encodeURIComponent(id)); };
  CRM.registreer('relaties', { render: render, ververs: ververs });
})();
