/* CRM zakelijk, relaties: zoeken in relaties, relatiebeheer na aflevering en de bedrijfspagina.
   Routes: #/relaties, #/relaties/beheer, #/relaties/bedrijf/<id>. Opent zelf CRM.open.bedrijf. */
(function () {
  'use strict';

  const CRM = window.CRM, ui = CRM.ui, D = CRM.datum, S = CRM.store;
  const esc = ui.esc;
  const STREEP = '–';

  /* ---------- Staat die ververs() overleeft ---------- */
  const zoeken = { tekst: '', am: '', soort: 'alle', sleutel: 'naam', op: true, limiet: 60 };
  const beheer = { am: null };            /* null = de ingelogde gebruiker */
  const pagina = { id: null, limiet: 30, logSoort: 'Gebeld' };
  let huidig = null;                      /* { weergave, wortel, id } */

  /* ---------- Rekenwerk ---------- */
  function isAfgeleverd(t) { return t.fase === 'afgeleverd' && t.status !== 'verloren'; }
  function afleverDatum(t) { return t.afleverdatum || (t.historie ? CRM.traject.bereikt(t, 'afgeleverd') : null); }
  function isEcht(a) { return CRM.activiteit.soort(a.soort).echt; }
  function idNummer(id) { return Number(String(id).replace(/\D/g, '')) || 0; }
  function maandenTot(van, tot) { return Math.round(D.verschil(tot, van) / 30.44); }

  /* Eén keer door alle data: wat elk scherm per bedrijf nodig heeft */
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
    return { per: per, van: van, trajectMap: trajectMap, laatstPerTraject: laatstPerTraject, bedrijfIdVan: bedrijfIdVan };
  }
  function contactVolgorde(a, b) {
    if (!!a.primair !== !!b.primair) return a.primair ? -1 : 1;
    return CRM.naam(a).localeCompare(CRM.naam(b), 'nl');
  }
  function eerste(p) { return p.contacten.find((c) => c.primair) || p.contacten[0] || null; }

  function vjTekst(mmdd) {
    if (!mmdd) return '';
    const [m, d] = mmdd.split('-').map(Number);
    return d + ' ' + D.MAANDEN[m - 1];
  }
  function datumCel(s, telaat) {
    if (!s) return STREEP;
    return '<span' + (telaat ? ' class="rel-telaat"' : '') + ' title="' + esc(D.lang(s)) + '">' + esc(D.relatief(s)) + '</span>';
  }
  function telefoonLink(tel) { return tel ? '<a href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">' + esc(tel) + '</a>' : ''; }
  function mailLink(m) { return m ? '<a href="mailto:' + esc(m) + '">' + esc(m) + '</a>' : ''; }
  function websiteLink(w) {
    if (!w) return '';
    const href = /^https?:\/\//i.test(w) ? w : 'https://' + w;
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(w.replace(/^https?:\/\//i, '')) + '</a>';
  }
  function amChips(gekozen) {
    return '<div class="chips" role="group" aria-label="Accountmanager">' +
      '<button type="button" class="chip' + (gekozen === '' ? ' is-actief' : '') + '" data-am="">Iedereen</button>' +
      CRM.BEHANDELAARS.map((b) => '<button type="button" class="chip' + (gekozen === b.id ? ' is-actief' : '') + '" data-am="' + b.id + '">' + esc(b.kort) + '</button>').join('') +
      '</div>';
  }
  function kaartKop(titel, aantal, extra) {
    return '<div class="rel-kaartkop"><h2>' + esc(titel) + (aantal != null ? ' <span class="badge">' + aantal + '</span>' : '') + '</h2>' + (extra || '') + '</div>';
  }
  function tabs(actief) {
    return '<div class="tabs" role="tablist">' +
      '<button type="button" role="tab" data-ga="relaties"' + (actief === 'zoeken' ? ' class="is-actief" aria-selected="true"' : '') + '>Zoeken</button>' +
      '<button type="button" role="tab" data-ga="relaties/beheer"' + (actief === 'beheer' ? ' class="is-actief" aria-selected="true"' : '') + '>Relatiebeheer</button></div>';
  }
  function paginaKop() {
    return '<div class="paginakop"><h1>Relaties</h1><div class="paginakop__acties">' +
      '<button type="button" class="knop knop--primair" data-actie="nieuw-bedrijf">Nieuw bedrijf</button></div></div>';
  }
  /* Vervangt de inhoud, behalve als iemand er net in typt */
  function vervang(doel, html, altijd) {
    if (!doel) return;
    const a = document.activeElement;
    if (!altijd && a && doel.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    doel.innerHTML = html;
  }

  /* ---------- Weergave 1: zoeken ---------- */
  const KOLOMMEN = [
    { sleutel: 'naam', naam: 'Bedrijf' },
    { sleutel: 'contact', naam: 'Aanspreekpunt' },
    { sleutel: 'wagenpark', naam: 'Wagenpark', getal: true },
    { sleutel: 'vanOns', naam: "Auto's van ons", getal: true },
    { sleutel: 'lopend', naam: 'Lopend', getal: true },
    { sleutel: 'laatste', naam: 'Laatste contact' },
    { sleutel: 'am', naam: 'Accountmanager' }
  ];

  function renderZoeken(wortel) {
    wortel.innerHTML = paginaKop() + tabs('zoeken') +
      '<div class="rel-filters"><div class="zoekveld rel-zoek">' + ui.icoon('zoek') +
      '<input class="invoer" type="search" data-zoek placeholder="Zoek op bedrijf, plaats, contact, e-mail of telefoon" aria-label="Zoeken" value="' + esc(zoeken.tekst) + '"></div>' +
      '<div class="rel-chips" data-deel="chips"></div></div>' +
      '<div data-deel="tabel"></div>';
    tekenZoekChips(wortel); tekenZoekTabel(wortel);
    const veld = wortel.querySelector('[data-zoek]');
    veld.focus();
    veld.setSelectionRange(veld.value.length, veld.value.length);
  }
  function tekenZoekChips(wortel) {
    const soorten = [['alle', 'Alle'], ['klant', 'Klanten'], ['prospect', 'Prospects']];
    wortel.querySelector('[data-deel="chips"]').innerHTML = amChips(zoeken.am) +
      '<div class="chips" role="group" aria-label="Soort relatie">' +
      soorten.map((s) => '<button type="button" class="chip' + (zoeken.soort === s[0] ? ' is-actief' : '') + '" data-soort="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>';
  }
  function zoekRijen() {
    const ix = index(), q = zoeken.tekst.toLowerCase().trim(), cijfers = q.replace(/\D/g, '');
    return S.alle('bedrijven').map((b) => {
      const p = ix.van(b.id), c = eerste(p), am = CRM.behandelaar(b.accountmanager);
      return { b: b, p: p, c: c, naam: b.naam || '', contact: c ? CRM.naam(c) : '', wagenpark: b.wagenpark, vanOns: p.vanOns, lopend: p.lopend, laatste: p.laatste, am: am ? am.naam : '' };
    }).filter((r) => {
      if (zoeken.am && r.b.accountmanager !== zoeken.am) return false;
      if (zoeken.soort === 'klant' && !r.p.klant) return false;
      if (zoeken.soort === 'prospect' && r.p.klant) return false;
      if (!q) return true;
      const teksten = [r.b.naam, r.b.plaats, r.b.telefoon];
      r.p.contacten.forEach((c) => { teksten.push(CRM.naam(c), c.email, c.telefoon); });
      if (teksten.some((t) => t && String(t).toLowerCase().indexOf(q) >= 0)) return true;
      if (cijfers.length >= 3) return [r.b.telefoon].concat(r.p.contacten.map((c) => c.telefoon)).some((t) => t && String(t).replace(/\D/g, '').indexOf(cijfers) >= 0);
      return false;
    }).sort((x, y) => {
      const a = x[zoeken.sleutel], b = y[zoeken.sleutel];
      const leegA = a == null || a === '', leegB = b == null || b === '';
      if (leegA || leegB) return leegA === leegB ? x.naam.localeCompare(y.naam, 'nl') : (leegA ? 1 : -1);
      const v = typeof a === 'number' ? a - b : String(a).localeCompare(String(b), 'nl');
      return (zoeken.op ? v : -v) || x.naam.localeCompare(y.naam, 'nl');
    });
  }
  function tekenZoekTabel(wortel) {
    const rijen = zoekRijen(), zichtbaar = rijen.slice(0, zoeken.limiet);
    const kop = KOLOMMEN.map((k) => {
      const actief = zoeken.sleutel === k.sleutel;
      return '<th' + (k.getal ? ' class="getal"' : '') + (actief ? ' aria-sort="' + (zoeken.op ? 'ascending' : 'descending') + '"' : '') + '>' +
        '<button type="button" class="rel-sorteer' + (actief ? ' is-actief' : '') + (actief && !zoeken.op ? ' is-af' : '') + '" data-sorteer="' + k.sleutel + '">' + esc(k.naam) + (actief ? ui.icoon('omlaag', true) : '') + '</button></th>';
    }).join('');
    const body = zichtbaar.map((r) => {
      const c = r.c;
      return '<tr class="is-klikbaar" data-bedrijf="' + esc(r.b.id) + '">' +
        '<td><div class="vet">' + esc(r.b.naam) + '</div>' + (r.b.plaats ? '<div class="klein zacht">' + esc(r.b.plaats) + '</div>' : '') + '</td>' +
        '<td>' + (c ? '<div>' + esc(CRM.naam(c)) + '</div>' + (c.rol || c.functie ? '<div class="klein zacht">' + esc(c.rol || c.functie) + '</div>' : '') : STREEP) + '</td>' +
        '<td class="getal">' + (r.b.wagenpark != null && r.b.wagenpark !== '' ? esc(r.b.wagenpark) : STREEP) + '</td>' +
        '<td class="getal">' + (r.vanOns || STREEP) + '</td>' +
        '<td class="getal">' + (r.lopend || STREEP) + '</td>' +
        '<td>' + datumCel(r.laatste) + '</td>' +
        '<td>' + (ui.avatar(r.b.accountmanager) || STREEP) + '</td></tr>';
    }).join('');
    wortel.querySelector('[data-deel="tabel"]').innerHTML =
      '<p class="rel-teller klein">' + (rijen.length === 1 ? '1 relatie' : rijen.length + ' relaties') + '</p>' +
      (rijen.length ? '<div class="kaart kaart--strak rel-tabelbak"><table class="tabel"><thead><tr>' + kop + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
        (rijen.length > zichtbaar.length ? '<div class="rel-meer"><button type="button" class="knop knop--secundair" data-actie="meer-zoek">Toon meer</button></div>' : '')
        : '<div class="kaart leeg">Geen relaties gevonden.</div>');
  }

  /* ---------- Weergave 2: relatiebeheer ---------- */
  function beheerAm() { return beheer.am == null ? CRM.gebruiker() : beheer.am; }
  function renderBeheer(wortel) {
    wortel.innerHTML = paginaKop() + tabs('beheer') + '<div class="rel-filters" data-deel="chips"></div><div class="rel-lijsten" data-deel="lijsten"></div>';
    tekenBeheer(wortel);
  }
  function tekenBeheer(wortel) {
    const am = beheerAm(), ix = index(), nu = D.vandaag();
    const bedrijven = {};
    S.alle('bedrijven').forEach((b) => { bedrijven[b.id] = b; });
    const vanAm = (b, t) => !am || (b && b.accountmanager === am) || (b && !b.accountmanager && t && t.behandelaar === am);
    wortel.querySelector('[data-deel="chips"]').innerHTML = amChips(am);

    /* Na aflevering */
    const jaarTerug = D.plusMaanden(nu, -12);
    const nh = S.alle('trajecten').filter((t) => {
      const ad = afleverDatum(t);
      return isAfgeleverd(t) && ad && ad >= jaarTerug && ad <= nu && vanAm(bedrijven[t.bedrijfId], t);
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
      '<tr class="is-klikbaar" data-bedrijf="' + esc(r.t.bedrijfId) + '">' +
      '<td class="vet">' + esc(r.b ? r.b.naam : STREEP) + '</td>' +
      '<td>' + esc(CRM.auto(r.t)) + ' <span class="zacht">' + esc(CRM.autos(Number(r.t.aantal) || 0)) + '</span></td>' +
      '<td>' + esc(D.kort(r.ad)) + '</td>' +
      '<td>' + datumCel(r.sinds) + '</td>' +
      '<td>' + (r.gepland
        ? '<button type="button" class="rel-link' + (r.gepland.datum < nu ? ' rel-telaat' : '') + '" data-herinnering="' + esc(r.gepland.id) + '">' + esc(D.kort(r.gepland.datum)) + '</button>'
        : '<button type="button" class="knop knop--secundair knop--klein" data-plan-na="' + esc(r.t.id) + '">' + ui.icoon('kalender', true) + 'Plan contact</button>') + '</td></tr>').join(''))
      : '<div class="leeg">Geen afleveringen in de laatste 12 maanden.</div>';

    /* Vervanging binnen 24 maanden */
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
    const vvHtml = vv.length ? tabel(['Bedrijf', 'Wat', 'Bij wie nu', 'Einde contract', { naam: 'Nog', getal: true }, ''], vv.map((r) => {
      const m = maandenTot(nu, r.einde), loopt = ix.van(r.b.id).trajecten.find(CRM.traject.isLopend);
      const nog = r.einde < nu ? '<span class="rel-telaat">verlopen</span>' : m <= 0 ? 'deze maand' : m === 1 ? '1 maand' : m + ' maanden';
      return '<tr class="is-klikbaar" data-bedrijf="' + esc(r.b.id) + '">' +
        '<td class="vet">' + esc(r.b.naam) + '</td>' +
        '<td>' + esc(r.wat) + (r.aantal ? ' <span class="zacht">' + esc(CRM.autos(r.aantal)) + '</span>' : '') + '</td>' +
        '<td>' + esc(r.partij || STREEP) + '</td>' +
        '<td>' + esc(D.kort(r.einde)) + '</td>' +
        '<td class="getal">' + nog + '</td>' +
        '<td class="rel-actiecel">' + (loopt
          ? '<button type="button" class="knop knop--stil knop--klein" data-traject="' + esc(loopt.id) + '">Bekijk traject</button>'
          : '<button type="button" class="knop knop--secundair knop--klein" data-start="' + esc(r.b.id) + '" data-aantal="' + r.aantal + '">' + ui.icoon('plus', true) + 'Start traject</button>') + '</td></tr>';
    }).join('')) : '<div class="leeg">Geen contracten die binnen 24 maanden aflopen.</div>';

    /* Lang geen contact */
    const halfjaar = D.plusMaanden(nu, -6);
    const lg = S.alle('bedrijven').filter((b) => {
      const p = ix.van(b.id);
      return vanAm(b) && p.klant && (!p.laatste || p.laatste < halfjaar) && !p.open.length;
    }).map((b) => ({ b: b, p: ix.van(b.id) }))
      .sort((x, y) => ((x.p.laatste || '') < (y.p.laatste || '') ? -1 : (x.p.laatste || '') > (y.p.laatste || '') ? 1 : x.b.naam.localeCompare(y.b.naam, 'nl')));
    const lgHtml = lg.length ? tabel(['Bedrijf', 'Aanspreekpunt', { naam: "Auto's van ons", getal: true }, 'Laatste contact', ''], lg.map((r) => {
      const c = eerste(r.p);
      return '<tr class="is-klikbaar" data-bedrijf="' + esc(r.b.id) + '">' +
        '<td class="vet">' + esc(r.b.naam) + '</td>' +
        '<td>' + (c ? esc(CRM.naam(c)) + (c.rol ? ' <span class="zacht">' + esc(c.rol) + '</span>' : '') : STREEP) + '</td>' +
        '<td class="getal">' + r.p.vanOns + '</td>' +
        '<td>' + datumCel(r.p.laatste) + '</td>' +
        '<td class="rel-actiecel"><button type="button" class="knop knop--secundair knop--klein" data-plan-bedrijf="' + esc(r.b.id) + '" data-contact="' + esc(c ? c.id : '') + '">' + ui.icoon('kalender', true) + 'Plan contact</button></td></tr>';
    }).join('')) : '<div class="leeg">Iedereen is recent gesproken.</div>';

    wortel.querySelector('[data-deel="lijsten"]').innerHTML =
      '<section class="kaart kaart--strak">' + kaartKop('Na aflevering', nh.length) + nhHtml + '</section>' +
      '<section class="kaart kaart--strak">' + kaartKop('Vervanging binnen 24 maanden', vv.length) + vvHtml + '</section>' +
      '<section class="kaart kaart--strak">' + kaartKop('Lang geen contact', lg.length) + lgHtml + '</section>';
  }
  function tabel(koppen, body) {
    return '<div class="rel-tabelbak"><table class="tabel"><thead><tr>' + koppen.map((k) => {
      const o = typeof k === 'object' ? k : { naam: k };
      return '<th' + (o.getal ? ' class="getal"' : '') + '>' + esc(o.naam) + '</th>';
    }).join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  /* ---------- Weergave 3: bedrijfspagina ---------- */
  function renderBedrijf(wortel, id) {
    if (pagina.id !== id) { pagina.id = id; pagina.limiet = 30; }
    const b = S.vind('bedrijven', id);
    if (!b) {
      wortel.innerHTML = '<a class="rel-terug" href="#/relaties">' + ui.icoon('chevron', true) + 'Relaties</a>' +
        '<div class="paginakop"><h1>Relaties</h1></div><div class="kaart leeg">Dit bedrijf staat er niet in. <a href="#/relaties">Terug naar relaties</a></div>';
      return;
    }
    wortel.innerHTML = '<a class="rel-terug" href="#/relaties">' + ui.icoon('chevron', true) + 'Relaties</a>' +
      '<div class="paginakop"><div data-deel="kop"></div><div class="paginakop__acties">' +
      '<button type="button" class="knop knop--primair" data-actie="nieuw-traject">Nieuw traject</button></div></div>' +
      '<div class="rel-kolommen"><div class="rel-kolom">' +
      '<section class="kaart" data-deel="gegevens"></section>' +
      '<section class="kaart" data-deel="contacten"></section>' +
      '<section class="kaart" data-deel="wagenpark"></section>' +
      '</div><div class="rel-kolom">' +
      '<section class="kaart kaart--strak" data-deel="trajecten"></section>' +
      '<section class="kaart" data-deel="opvolging"></section>' +
      '<section class="kaart"><div class="kaart__kop"><h2>Tijdlijn</h2></div>' + logregel() + '<div data-deel="tijdlijn"></div></section>' +
      '</div></div>';
    tekenBedrijf(wortel, b);
  }
  function logregel() {
    return '<div class="rel-log"><div class="chips" role="group" aria-label="Soort activiteit">' +
      CRM.ACTIVITEITEN.map((a) => '<button type="button" class="chip' + (a.soort === pagina.logSoort ? ' is-actief' : '') + '" data-logsoort="' + esc(a.soort) + '">' + ui.icoon(a.icoon, true) + esc(a.soort) + '</button>').join('') +
      '</div><div class="rel-log__regel"><input class="invoer" type="text" data-logtekst placeholder="Wat is er besproken" aria-label="Wat is er besproken">' +
      '<button type="button" class="knop knop--secundair" data-actie="log">Vastleggen</button></div></div>';
  }
  function tekenBedrijf(wortel, b) {
    const ix = index(), p = ix.van(b.id), am = CRM.behandelaar(b.accountmanager);
    const deel = (n) => wortel.querySelector('[data-deel="' + n + '"]');

    vervang(deel('kop'), '<h1>' + esc(b.naam) + '</h1><div class="rel-sub">' +
      [b.plaats ? '<span>' + esc(b.plaats) + '</span>' : '', am ? '<span class="rel-am">' + ui.avatar(am.id) + esc(am.naam) + '</span>' : ''].filter(Boolean).join('') + '</div>');

    /* Gegevens */
    const adres = [[b.straat, b.huisnummer].filter(Boolean).join(' '), [b.postcode, b.plaats].filter(Boolean).join(' ')].filter(Boolean).map(esc).join('<br>');
    const rij = (dt, dd) => '<dt>' + dt + '</dt><dd>' + (dd || STREEP) + '</dd>';
    vervang(deel('gegevens'), '<div class="kaart__kop"><h2>Gegevens</h2><button type="button" class="knop knop--secundair knop--klein" data-actie="bewerk-bedrijf">' + ui.icoon('potlood', true) + 'Bewerken</button></div>' +
      '<dl class="dl">' + rij('Adres', adres) + rij('Telefoon', telefoonLink(b.telefoon)) + rij('Website', websiteLink(b.website)) +
      rij('KvK', esc(b.kvk)) + rij('Branche', esc(b.branche)) + rij('Accountmanager', am ? esc(am.naam) : '') +
      rij('Notitie', b.notitie ? '<span class="rel-notitie">' + esc(b.notitie) + '</span>' : '') + '</dl>');

    /* Contactpersonen */
    const trajectContacten = {};
    p.trajecten.forEach((t) => { if (t.contactId) trajectContacten[t.contactId] = true; });
    const verjaardagen = {};
    S.alle('herinneringen').forEach((h) => { if (!h.klaar && h.soort === 'Verjaardag' && h.contactId) verjaardagen[h.contactId] = true; });
    vervang(deel('contacten'), '<div class="kaart__kop"><h2>Contactpersonen</h2><button type="button" class="knop knop--secundair knop--klein" data-actie="nieuw-contact">' + ui.icoon('plus', true) + 'Toevoegen</button></div>' +
      (p.contacten.length ? p.contacten.map((c) => {
        const regels = [
          [c.functie, c.rol].filter(Boolean).map(esc).join(' · '),
          [telefoonLink(c.telefoon), mailLink(c.email)].filter(Boolean).join(' · '),
          c.verjaardag ? 'Jarig op ' + esc(vjTekst(c.verjaardag)) : ''
        ].filter(Boolean);
        return '<div class="rel-persoon" data-contact="' + esc(c.id) + '"><div class="rel-persoon__info">' +
          '<div class="rel-persoon__naam"><span class="vet">' + esc([c.aanhef, CRM.naam(c)].filter(Boolean).join(' ')) + '</span>' + (c.primair ? '<span class="badge badge--ink">Eerste aanspreekpunt</span>' : '') + '</div>' +
          regels.map((r) => '<div class="klein">' + r + '</div>').join('') +
          (c.notitie ? '<div class="klein zacht rel-notitie">' + esc(c.notitie) + '</div>' : '') +
          '</div><div class="rel-persoon__acties">' +
          (c.verjaardag && !verjaardagen[c.id] ? '<button type="button" class="knop knop--stil knop--klein" data-actie="verjaardag">' + ui.icoon('taart', true) + 'Herinnering</button>' : '') +
          '<button type="button" class="knop-icoon" data-actie="bewerk-contact" aria-label="Bewerken">' + ui.icoon('potlood', true) + '</button>' +
          '<button type="button" class="knop-icoon" data-actie="contact-menu" aria-label="Meer">' + ui.icoon('meer', true) + '</button>' +
          '</div></div>';
      }).join('') : '<p class="zacht">Nog geen contactpersonen.</p>'));

    /* Wagenpark */
    tekenWagenpark(deel('wagenpark'), b);

    /* Trajecten */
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
    vervang(deel('trajecten'), kaartKop('Trajecten', tr.length) + (tr.length ? tabel(['Auto', 'Stand', 'Temperatuur', 'Behandelaar', 'Laatste beweging'], tr.map((t) =>
      '<tr class="is-klikbaar" data-traject="' + esc(t.id) + '">' +
      '<td><div class="vet">' + esc(CRM.auto(t)) + '</div><div class="klein zacht">' + esc(CRM.autos(Number(t.aantal) || 0)) + '</div></td>' +
      '<td>' + standLabel(t) + '</td>' +
      '<td>' + (CRM.traject.isLopend(t) ? ui.temp(t.temperatuur) : STREEP) + '</td>' +
      '<td>' + (ui.avatar(t.behandelaar) || STREEP) + '</td>' +
      '<td>' + datumCel(beweging(t)) + '</td></tr>').join('')) : '<div class="leeg">Nog geen trajecten.</div>'));

    /* Opvolging */
    const nu = D.vandaag();
    const open = p.open.slice().sort((x, y) => (x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0));
    vervang(deel('opvolging'), '<div class="kaart__kop"><h2>Opvolging' + (open.length ? ' <span class="badge">' + open.length + '</span>' : '') + '</h2>' +
      '<button type="button" class="knop knop--secundair knop--klein" data-actie="nieuwe-herinnering">' + ui.icoon('plus', true) + 'Herinnering</button></div>' +
      (open.length ? '<div class="rel-taken">' + open.map((h) => {
        const c = h.contactId ? S.vind('contacten', h.contactId) : null;
        const t = h.trajectId ? ix.trajectMap[h.trajectId] : null;
        const meta = [c ? esc(CRM.naam(c)) : '', t ? esc(CRM.auto(t)) : ''].filter(Boolean).join(' · ');
        return '<div class="rel-taak">' +
          '<button type="button" class="rel-vink" data-rondaf="' + esc(h.id) + '" aria-label="Afvinken">' + ui.icoon('vink', true) + '</button>' +
          '<span class="rel-taak__icoon">' + ui.icoon(CRM.herinnering.soort(h.soort).icoon, true) + '</span>' +
          '<button type="button" class="rel-taak__tekst" data-herinnering="' + esc(h.id) + '"><span>' + esc(h.tekst || h.soort) + '</span>' + (meta ? '<span class="klein zacht">' + meta + '</span>' : '') + '</button>' +
          '<span class="klein' + (h.datum < nu ? ' rel-telaat' : '') + '" title="' + esc(D.lang(h.datum)) + '">' + esc(D.relatief(h.datum)) + '</span>' +
          (ui.avatar(h.voor) || '') + '</div>';
      }).join('') + '</div>' : '<p class="zacht">Niets gepland.</p>'));

    /* Tijdlijn */
    const acts = S.alle('activiteiten').filter((a) => ix.bedrijfIdVan(a) === b.id)
      .sort((x, y) => (x.datum < y.datum ? 1 : x.datum > y.datum ? -1 : idNummer(y.id) - idNummer(x.id)));
    const zicht = acts.slice(0, pagina.limiet);
    vervang(deel('tijdlijn'), acts.length ? '<div class="tijdlijn">' + zicht.map((a) => {
      const s = CRM.activiteit.soort(a.soort), c = a.contactId ? S.vind('contacten', a.contactId) : null;
      const t = a.trajectId ? ix.trajectMap[a.trajectId] : null, door = CRM.behandelaar(a.door);
      const meta = [esc(D.kort(a.datum)), door ? esc(door.kort) : '', c ? esc(CRM.naam(c)) : '', t ? esc(CRM.auto(t)) : ''].filter(Boolean).join(' · ');
      return '<div class="tijdlijn__regel"><span class="tijdlijn__bol">' + ui.icoon(s.icoon, true) + '</span><div>' +
        '<div><span class="vet">' + esc(a.soort) + '</span>' + (a.tekst ? ' <span class="rel-notitie">' + esc(a.tekst) + '</span>' : '') + '</div>' +
        '<div class="klein zacht">' + meta + '</div></div></div>';
    }).join('') + '</div>' + (acts.length > zicht.length ? '<div class="rel-meer"><button type="button" class="knop knop--secundair knop--klein" data-actie="meer-tijdlijn">Toon meer</button></div>' : '')
      : '<p class="zacht">Nog niets vastgelegd.</p>');
  }
  function standLabel(t) {
    if (t.status === 'verloren') return '<span class="badge badge--rood">Verloren</span>';
    if (t.status === 'geparkeerd') return '<span class="badge badge--amber">Later opnieuw</span>';
    if (t.fase === 'afgeleverd') return '<span class="badge badge--groen">Afgeleverd</span>';
    const f = CRM.fase(t.fase);
    return '<span class="badge">' + esc(f ? f.naam : t.fase) + '</span>';
  }
  function tekenWagenpark(doel, b, altijd) {
    const vloot = b.vloot || [];
    vervang(doel, '<div class="kaart__kop"><h2>Wagenpark</h2></div>' +
      '<div class="rel-geschat"><label for="rel-wagenpark">Geschat aantal auto\'s</label>' +
      '<input id="rel-wagenpark" class="invoer invoer--klein" type="number" min="0" data-wagenpark value="' + esc(b.wagenpark == null ? '' : b.wagenpark) + '"></div>' +
      (vloot.length ? '<div class="rel-vloot"><div class="rel-vloot__regel rel-vloot__kop klein"><span>Auto</span><span>Aantal</span><span>Partij</span><span>Einde contract</span><span></span></div>' +
        vloot.map((r, i) => '<div class="rel-vloot__regel" data-vloot="' + i + '">' +
          '<input class="invoer invoer--klein" type="text" data-veld="auto" aria-label="Auto" value="' + esc(r.auto) + '">' +
          '<input class="invoer invoer--klein" type="number" min="0" data-veld="aantal" aria-label="Aantal" value="' + esc(r.aantal == null ? '' : r.aantal) + '">' +
          '<input class="invoer invoer--klein" type="text" list="rel-partijen" data-veld="partij" aria-label="Partij" value="' + esc(r.partij) + '">' +
          '<input class="invoer invoer--klein" type="date" data-veld="einde" aria-label="Einde contract" value="' + esc(r.einde || '') + '">' +
          '<button type="button" class="knop-icoon" data-actie="vloot-weg" aria-label="Regel verwijderen">' + ui.icoon('prullenbak', true) + '</button></div>').join('') +
        '</div>' : '<p class="zacht rel-vloot-leeg">Nog niets vastgelegd over wat ze rijden.</p>') +
      '<datalist id="rel-partijen">' + CRM.LEASEMAATSCHAPPIJEN.concat(['Eigen bezit']).map((x) => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
      '<button type="button" class="knop knop--stil knop--klein rel-vloot-plus" data-actie="vloot-plus">' + ui.icoon('plus', true) + 'Regel toevoegen</button>', altijd);
  }

  /* ---------- Dialogen ---------- */
  function veld(label, html, breed) { return '<div class="veld' + (breed ? ' breed' : '') + '"><label>' + label + '</label>' + html + '</div>'; }
  function invoer(naam, waarde, type) { return '<input name="' + naam + '" type="' + (type || 'text') + '" value="' + esc(waarde == null ? '' : waarde) + '">'; }
  function amKeuze(gekozen) { return '<select name="accountmanager">' + ui.opties(CRM.BEHANDELAARS, gekozen, 'Nog niemand') + '</select>'; }
  let veldTeller = 0;
  function koppelLabels(d) {
    d.querySelectorAll('.veld').forEach((v) => {
      const l = v.querySelector('label'), f = v.querySelector('input,select,textarea');
      if (l && f && !f.id) { f.id = 'rel-v' + (++veldTeller); l.htmlFor = f.id; }
    });
  }

  function nieuwBedrijf() {
    const h = ui.dialoog({
      titel: 'Nieuw bedrijf',
      inhoud: '<div class="velden">' + veld('Naam', invoer('naam'), true) + veld('Plaats', invoer('plaats')) + veld('Telefoon', invoer('telefoon', '', 'tel')) +
        veld('Geschat wagenpark', invoer('wagenpark', '', 'number')) + veld('Accountmanager', amKeuze(CRM.gebruiker())) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Aanmaken', soort: 'primair', doe: (d) => {
          const w = ui.waarden(d);
          if (!w.naam) { ui.toast('Vul een bedrijfsnaam in.'); d.querySelector('[name="naam"]').focus(); return false; }
          const b = S.bewaar('bedrijven', {
            naam: w.naam, straat: '', huisnummer: '', postcode: '', plaats: w.plaats, telefoon: w.telefoon, website: '', kvk: '', branche: '',
            wagenpark: w.wagenpark, vloot: [], accountmanager: w.accountmanager || null, notitie: ''
          });
          CRM.open.bedrijf(b.id);
        }
      }]
    });
    koppelLabels(h.el);
  }

  function bewerkBedrijf(b) {
    const h = ui.dialoog({
      titel: 'Gegevens bewerken', breed: true,
      inhoud: '<div class="velden">' + veld('Naam', invoer('naam', b.naam), true) +
        veld('Straat', invoer('straat', b.straat)) + veld('Huisnummer', invoer('huisnummer', b.huisnummer)) +
        veld('Postcode', invoer('postcode', b.postcode)) + veld('Plaats', invoer('plaats', b.plaats)) +
        veld('Telefoon', invoer('telefoon', b.telefoon, 'tel')) + veld('Website', invoer('website', b.website)) +
        veld('KvK', invoer('kvk', b.kvk)) + veld('Branche', invoer('branche', b.branche)) +
        veld('Accountmanager', amKeuze(b.accountmanager), true) +
        veld('Notitie', '<textarea name="notitie">' + esc(b.notitie) + '</textarea>', true) + '</div>',
      knoppen: [{ tekst: 'Annuleren' }, {
        tekst: 'Opslaan', soort: 'primair', doe: (d) => {
          const w = ui.waarden(d);
          if (!w.naam) { ui.toast('Vul een bedrijfsnaam in.'); return false; }
          Object.assign(b, w, { accountmanager: w.accountmanager || null });
          S.bewaar('bedrijven', b);
        }
      }]
    });
    koppelLabels(h.el);
  }

  function bewerkContact(b, c) {
    const nieuw = !c;
    c = c || { bedrijfId: b.id };
    const [vm, vd] = c.verjaardag ? c.verjaardag.split('-') : ['', ''];
    const dagen = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
    const h = ui.dialoog({
      titel: nieuw ? 'Contactpersoon toevoegen' : 'Contactpersoon bewerken', breed: true,
      inhoud: '<div class="velden velden--3">' +
        veld('Aanhef', '<select name="aanhef">' + ui.opties(['Dhr.', 'Mevr.'], c.aanhef || '', 'Geen') + '</select>') +
        veld('Voornaam', invoer('voornaam', c.voornaam)) + veld('Tussenvoegsel', invoer('tussenvoegsel', c.tussenvoegsel)) +
        '</div><div class="velden rel-velden-na">' +
        veld('Achternaam', invoer('achternaam', c.achternaam)) + veld('Functie', invoer('functie', c.functie)) +
        veld('Rol in de DMU', '<select name="rol">' + ui.opties(CRM.ROLLEN, c.rol || '', 'Onbekend') + '</select>') +
        veld('Telefoon', invoer('telefoon', c.telefoon, 'tel')) + veld('E-mail', invoer('email', c.email, 'email')) +
        '<div class="veld"><label>Verjaardag</label><div class="rel-verjaardag">' +
        '<select name="vjDag" aria-label="Dag">' + ui.opties(dagen.map((d) => ({ id: d, naam: String(Number(d)) })), vd, 'Dag') + '</select>' +
        '<select name="vjMaand" aria-label="Maand">' + ui.opties(D.MAANDEN.map((m, i) => ({ id: String(i + 1).padStart(2, '0'), naam: m })), vm, 'Maand') + '</select></div></div>' +
        veld('Persoonlijke notitie', '<textarea name="notitie">' + esc(c.notitie) + '</textarea>', true) + '</div>',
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

  /* ---------- Gebeurtenissen: één luisteraar per soort op de wortel ---------- */
  function koppel(wortel) {
    wortel.addEventListener('click', (e) => {
      const k = e.target.closest('button, tr[data-bedrijf], tr[data-traject], a');
      if (!k || !wortel.contains(k)) return;
      if (k.tagName === 'A') return;
      const b = huidig && huidig.id ? S.vind('bedrijven', huidig.id) : null;
      const ds = k.dataset;

      if (ds.ga != null) { CRM.ga(ds.ga); return; }
      if (ds.am != null) {
        if (huidig.weergave === 'beheer') { beheer.am = ds.am; tekenBeheer(wortel); }
        else { zoeken.am = ds.am; zoeken.limiet = 60; tekenZoekChips(wortel); tekenZoekTabel(wortel); }
        return;
      }
      if (ds.soort != null) { zoeken.soort = ds.soort; zoeken.limiet = 60; tekenZoekChips(wortel); tekenZoekTabel(wortel); return; }
      if (ds.sorteer) {
        if (zoeken.sleutel === ds.sorteer) zoeken.op = !zoeken.op;
        else { zoeken.sleutel = ds.sorteer; zoeken.op = !/^(wagenpark|vanOns|lopend|laatste)$/.test(ds.sorteer); }
        tekenZoekTabel(wortel);
        return;
      }
      if (ds.planNa) {
        const t = S.vind('trajecten', ds.planNa), morgen = D.plus(D.vandaag(), 1);
        let datum = D.plusMaanden(afleverDatum(t), 3);
        if (datum < morgen) datum = morgen;
        CRM.open.herinnering({ trajectId: t.id, soort: 'Na aflevering', datum: datum });
        return;
      }
      if (ds.planBedrijf) { CRM.open.herinnering({ bedrijfId: ds.planBedrijf, contactId: ds.contact || null }); return; }
      if (ds.start) { CRM.open.nieuwTraject({ bedrijfId: ds.start, aantal: Number(ds.aantal) || 1 }); return; }
      if (ds.herinnering) { CRM.open.herinnering({ id: ds.herinnering }); return; }
      if (ds.rondaf) { const h = S.vind('herinneringen', ds.rondaf); if (h) { CRM.herinnering.rondAf(h); ui.toast('Afgevinkt.'); } return; }
      if (ds.logsoort) {
        pagina.logSoort = ds.logsoort;
        wortel.querySelectorAll('[data-logsoort]').forEach((x) => x.classList.toggle('is-actief', x === k));
        return;
      }
      if (ds.traject) { CRM.open.traject(ds.traject); return; }
      if (ds.bedrijf) { CRM.open.bedrijf(ds.bedrijf); return; }

      const c = k.closest('[data-contact]') ? S.vind('contacten', k.closest('[data-contact]').dataset.contact) : null;
      switch (ds.actie) {
        case 'nieuw-bedrijf': nieuwBedrijf(); break;
        case 'meer-zoek': zoeken.limiet += 60; tekenZoekTabel(wortel); break;
        case 'nieuw-traject': CRM.open.nieuwTraject({ bedrijfId: b.id }); break;
        case 'bewerk-bedrijf': bewerkBedrijf(b); break;
        case 'nieuw-contact': bewerkContact(b, null); break;
        case 'bewerk-contact': bewerkContact(b, c); break;
        case 'contact-menu':
          e.stopPropagation();
          ui.menu(k, [
            { html: ui.icoon('persoon', true) + 'Eerste aanspreekpunt maken', doe: () => maakPrimair(b, c) },
            { html: ui.icoon('prullenbak', true) + 'Verwijderen', doe: () => verwijderContact(b, c) }
          ].filter((x, i) => i !== 0 || !c.primair));
          break;
        case 'verjaardag':
          CRM.open.herinnering({ contactId: c.id, bedrijfId: b.id, soort: 'Verjaardag', datum: D.volgendeVerjaardag(c.verjaardag), tekst: 'Verjaardag ' + CRM.naam(c), jaarlijks: true });
          break;
        case 'nieuwe-herinnering': CRM.open.herinnering({ bedrijfId: b.id }); break;
        case 'vloot-plus': {
          b.vloot = b.vloot || [];
          b.vloot.push({ auto: '', aantal: 1, partij: '', einde: null });
          S.bewaar('bedrijven', b);
          const doel = wortel.querySelector('[data-deel="wagenpark"]');
          tekenWagenpark(doel, b, true);
          const regels = doel.querySelectorAll('[data-vloot]');
          regels[regels.length - 1].querySelector('[data-veld="auto"]').focus();
          break;
        }
        case 'vloot-weg': {
          const i = Number(k.closest('[data-vloot]').dataset.vloot);
          b.vloot.splice(i, 1);
          S.bewaar('bedrijven', b);
          tekenWagenpark(wortel.querySelector('[data-deel="wagenpark"]'), b, true);
          break;
        }
        case 'log': logActiviteit(wortel, b); break;
        case 'meer-tijdlijn': pagina.limiet += 30; tekenBedrijf(wortel, b); break;
      }
    });

    wortel.addEventListener('input', (e) => {
      if (e.target.matches('[data-zoek]')) { zoeken.tekst = e.target.value; zoeken.limiet = 60; tekenZoekTabel(wortel); }
    });

    wortel.addEventListener('change', (e) => {
      const b = huidig && huidig.id ? S.vind('bedrijven', huidig.id) : null;
      if (!b) return;
      if (e.target.matches('[data-wagenpark]')) {
        b.wagenpark = e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value)));
        S.bewaar('bedrijven', b);
        return;
      }
      const regel = e.target.closest('[data-vloot]');
      if (regel && e.target.dataset.veld) {
        const r = b.vloot[Number(regel.dataset.vloot)], v = e.target.dataset.veld, w = e.target.value.trim();
        if (!r) return;
        r[v] = v === 'aantal' ? (w === '' ? null : Math.max(0, Math.round(Number(w)))) : v === 'einde' ? (w || null) : w;
        S.bewaar('bedrijven', b);
      }
    });

    wortel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-logtekst]')) { e.preventDefault(); logActiviteit(wortel, S.vind('bedrijven', huidig.id)); }
    });
  }

  function logActiviteit(wortel, b) {
    const veldEl = wortel.querySelector('[data-logtekst]');
    const p = index().van(b.id), c = eerste(p);
    CRM.activiteit.log({ bedrijfId: b.id, contactId: c ? c.id : null, soort: pagina.logSoort, tekst: veldEl.value.trim() });
    veldEl.value = '';
    ui.toast(pagina.logSoort + ' vastgelegd.');
  }

  /* ---------- Aanmelden ---------- */
  function render(el, route) {
    const wortel = document.createElement('div');
    wortel.className = 'rel';
    el.innerHTML = '';
    el.appendChild(wortel);
    koppel(wortel);
    const [eerste, tweede] = route.delen;
    if (eerste === 'bedrijf') { huidig = { weergave: 'bedrijf', wortel: wortel, id: tweede || '' }; renderBedrijf(wortel, huidig.id); }
    else if (eerste === 'beheer') { huidig = { weergave: 'beheer', wortel: wortel, id: null }; renderBeheer(wortel); }
    else { huidig = { weergave: 'zoeken', wortel: wortel, id: null }; renderZoeken(wortel); }
  }

  function ververs() {
    const el = document.getElementById('pagina');
    if (!huidig || !huidig.wortel.isConnected) { render(el, CRM.route()); return; }
    const top = el.scrollTop, w = huidig.wortel;
    if (huidig.weergave === 'zoeken') { tekenZoekChips(w); tekenZoekTabel(w); }
    else if (huidig.weergave === 'beheer') tekenBeheer(w);
    else {
      const b = S.vind('bedrijven', huidig.id);
      if (b && w.querySelector('[data-deel="kop"]')) tekenBedrijf(w, b); else renderBedrijf(w, huidig.id);
    }
    el.scrollTop = top;
  }

  CRM.open.bedrijf = function (id) { CRM.ga('relaties/bedrijf/' + encodeURIComponent(id)); };
  CRM.registreer('relaties', { render: render, ververs: ververs });
})();
