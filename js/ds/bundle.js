/* ADG Groep Web Apps, gedrag bij bundle.css. Geen afhankelijkheden, geen netwerk. Alles op window.ADGApps. */
(function () {
  'use strict';
  if (window.ADGApps && window.ADGApps.version) return;

  /* ---------- iconen: 24px raster, lijn 1.75, ronde uiteinden ---------- */
  var dot = function (x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="1.25" fill="currentColor" stroke="none"/>'; };
  var P = {
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'x': '<path d="M6 6l12 12M18 6L6 18"/>',
    'check': '<path d="M5 12.5l4.5 4.5L19 7"/>',
    'chevron-right': '<path d="M9 6l6 6-6 6"/>',
    'chevron-left': '<path d="M15 6l-6 6 6 6"/>',
    'chevron-down': '<path d="M6 9l6 6 6-6"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'search': '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    'filter': '<path d="M4 6h16M7 12h10M10 18h4"/>',
    'more': dot(6, 12) + dot(12, 12) + dot(18, 12),
    'grip': dot(9, 6) + dot(15, 6) + dot(9, 12) + dot(15, 12) + dot(9, 18) + dot(15, 18),
    'home': '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
    'board': '<rect x="4" y="4" width="4.5" height="12" rx="1.5"/><rect x="10.75" y="4" width="4.5" height="16" rx="1.5"/><rect x="17.5" y="4" width="2.5" height="8" rx="1.25"/>',
    'list': '<path d="M9 6h11M9 12h11M9 18h11"/>' + dot(4.5, 6) + dot(4.5, 12) + dot(4.5, 18),
    'chart': '<path d="M4 20h16M7 16v-5M12 16V7M17 16v-3"/>',
    'calendar': '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    'clock': '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    'user': '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>',
    'car': '<path d="M5 13l1.6-4.2A2.5 2.5 0 0 1 8.9 7h6.2a2.5 2.5 0 0 1 2.3 1.8L19 13"/><rect x="3.5" y="13" width="17" height="4.5" rx="1.5"/><path d="M6.5 17.5V19M17.5 17.5V19"/>' + dot(7.5, 15.25) + dot(16.5, 15.25),
    'file': '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/>',
    'paperclip': '<path d="M20 11.5l-7.8 7.8a4.5 4.5 0 0 1-6.4-6.4l8.1-8.1a3 3 0 0 1 4.2 4.2l-8 8a1.5 1.5 0 0 1-2.1-2.1l7.3-7.3"/>',
    'message': '<path d="M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    'phone': '<path d="M6.5 4h3l1.5 4-2 1.5a10 10 0 0 0 5.5 5.5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 5 5.6 1.5 1.5 0 0 1 6.5 4z"/>',
    'mail': '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
    'euro': '<path d="M17 6.5A6 6 0 0 0 8 12a6 6 0 0 0 9 5.5M5 10.5h8M5 13.5h8"/>',
    'settings': '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    'alert': '<path d="M10.3 4.9a2 2 0 0 1 3.4 0l7 12.1A2 2 0 0 1 19 20H5a2 2 0 0 1-1.7-3z"/><path d="M12 10v4"/>' + dot(12, 17),
    'info': '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/>' + dot(12, 8),
    'check-circle': '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.6-4.8"/>',
    'edit': '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    'trash': '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    'refresh': '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/>',
    'inbox': '<path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h4.5l1 2h5l1-2H20"/>',
    'logout': '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    'snowflake': '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
    'thermo-low': '<path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z"/><path d="M12 14.5v2.5"/>',
    'thermo-high': '<path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z"/><path d="M12 7v10"/>',
    'flame': '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 0 2 1 3 2 3 0-3-.5-5.5.5-8z"/>',
    'minus': '<path d="M7 12h10"/>',
    'trend-up': '<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
    'trend-down': '<path d="M4 7l6 6 4-4 6 7"/><path d="M15 16h5v-5"/>',
    'building': '<path d="M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M15 10h3a1 1 0 0 1 1 1v10M3 21h18M8.5 8h3M8.5 12h3M8.5 16h3"/>',
    'cake': '<path d="M4 21h16M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7M5 16.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0M12 12V9"/>' + dot(12, 6.5),
    'repeat': '<path d="M4 12a8 8 0 0 1 13.7-5.7L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.7L4 15.5M4 20v-4.5h4.5"/>',
    'x-circle': '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    'target': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>' + dot(12, 12),
    'users': '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M16 5.2a3 3 0 0 1 0 5.6M17.5 14.6c1.5.5 2.6 1.9 3 4.4"/>',
    'help': '<circle cx="12" cy="12" r="8.5"/><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4"/>' + dot(12, 16.8)
  };
  var TEMP_ICON = { koud: 'snowflake', lauw: 'thermo-low', warm: 'thermo-high', hot: 'flame' };

  function icon(name, opts) {
    var body = P[name];
    if (!body) return '';
    var s = (opts && opts.size) || 20;
    return '<svg class="adg-icon" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  function hydrateIcons(root) {
    var els = (root || document).querySelectorAll('[data-icon]');
    Array.prototype.forEach.call(els, function (el) {
      if (el.querySelector('svg')) return;
      el.innerHTML = icon(el.getAttribute('data-icon'), { size: +el.getAttribute('data-size') || 20 });
    });
  }

  function getEl(x) { return typeof x === 'string' ? document.getElementById(x) : x; }
  function arr(list) { return Array.prototype.slice.call(list); }
  function emit(el, name, detail) { el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail || {} })); }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /* ---------- schermlezer-melding ---------- */
  var live = null;
  function announce(msg) {
    if (!live) {
      live = document.createElement('div');
      live.className = 'adg-sr-only';
      live.setAttribute('aria-live', 'polite');
      document.body.appendChild(live);
    }
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 40);
  }

  /* ---------- tabs ---------- */
  function tabs(root) {
    arr((root || document).querySelectorAll('[data-adg-tabs]')).forEach(function (list) {
      if (list.__adgTabs) return;
      list.__adgTabs = true;
      var t = arr(list.querySelectorAll('[role="tab"]'));
      function select(tab, focus) {
        t.forEach(function (x) {
          var on = x === tab;
          x.setAttribute('aria-selected', on ? 'true' : 'false');
          x.tabIndex = on ? 0 : -1;
          var p = document.getElementById(x.getAttribute('aria-controls'));
          if (p) { p.hidden = !on; if (!p.hasAttribute('tabindex')) p.tabIndex = 0; }
        });
        if (focus) tab.focus();
        emit(list, 'adg:tab', { tab: tab, name: tab.getAttribute('data-tab') });
      }
      list.__adgSelect = select;
      t.forEach(function (tab, i) {
        tab.addEventListener('click', function () { select(tab); });
        tab.addEventListener('keydown', function (e) {
          var n = null;
          if (e.key === 'ArrowRight') n = t[(i + 1) % t.length];
          else if (e.key === 'ArrowLeft') n = t[(i - 1 + t.length) % t.length];
          else if (e.key === 'Home') n = t[0];
          else if (e.key === 'End') n = t[t.length - 1];
          if (n) { e.preventDefault(); select(n, true); }
        });
      });
      var cur = t.filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0] || t[0];
      if (cur) select(cur);
    });
  }

  /* ---------- segmented ---------- */
  function segmented(root) {
    arr((root || document).querySelectorAll('.adg-segmented')).forEach(function (g) {
      if (g.__adgSeg) return;
      g.__adgSeg = true;
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b || !g.contains(b)) return;
        arr(g.querySelectorAll('button')).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        emit(g, 'adg:segment', { value: b.getAttribute('data-value') || b.textContent.trim() });
      });
    });
  }

  /* ---------- drawer ---------- */
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var stack = [];

  function openDrawer(x, opts) {
    var d = getEl(x);
    if (!d) return;
    opts = opts || {};
    if (!d.hidden && !d.classList.contains('is-closing')) return;
    d.__trigger = opts.trigger || document.activeElement;
    d.classList.remove('is-closing');
    d.hidden = false;
    document.documentElement.classList.add('adg-locked');
    hydrateIcons(d);
    tabs(d);
    if (opts.tab) {
      var tb = d.querySelector('[role="tab"][data-tab="' + opts.tab + '"]');
      var list = tb && tb.closest('[data-adg-tabs]');
      if (list && list.__adgSelect) list.__adgSelect(tb);
    }
    var auto = d.querySelector('[data-autofocus]') || d.querySelector('.adg-drawer__title');
    if (auto) {
      if (!auto.matches(FOCUSABLE)) auto.tabIndex = -1;
      auto.focus({ preventScroll: true });
    }
    stack.push(d);
    emit(d, 'adg:open');
  }

  function closeDrawer(x) {
    var d = getEl(x) || stack[stack.length - 1];
    if (!d || d.hidden || d.classList.contains('is-closing')) return;
    function done() {
      d.hidden = true;
      d.classList.remove('is-closing');
      stack = stack.filter(function (o) { return o !== d; });
      if (!stack.length) document.documentElement.classList.remove('adg-locked');
      var t = d.__trigger;
      if (t && t.focus && document.contains(t)) t.focus({ preventScroll: true });
      emit(d, 'adg:close');
    }
    if (reduced()) { done(); return; }
    d.classList.add('is-closing');
    setTimeout(done, 160);
  }

  document.addEventListener('keydown', function (e) {
    var d = stack[stack.length - 1];
    if (!d) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(d); return; }
    if (e.key !== 'Tab') return;
    var f = arr(d.querySelectorAll(FOCUSABLE)).filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1], act = document.activeElement;
    if (e.shiftKey && (act === a || !d.contains(act) || act.classList.contains('adg-drawer__title'))) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && act === z) { e.preventDefault(); a.focus(); }
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var o = e.target.closest('[data-adg-drawer-open]');
    if (o) {
      e.preventDefault();
      openDrawer(o.getAttribute('data-adg-drawer-open'), { trigger: o, tab: o.getAttribute('data-adg-drawer-tab') });
      return;
    }
    var c = e.target.closest('[data-adg-drawer-close]');
    if (c) closeDrawer(c.closest('.adg-drawer'));
  });

  /* ---------- kanban: slepen met muis en met toetsenbord ---------- */
  function kanban(x, opts) {
    var root = getEl(x);
    if (!root || root.__adgKanban) return;
    root.__adgKanban = true;
    opts = opts || {};
    var dragged = null, lifted = null, origin = null;
    var ph = document.createElement('div');
    ph.className = 'adg-kanban-placeholder';
    ph.setAttribute('aria-hidden', 'true');

    function cols() { return arr(root.querySelectorAll('.adg-column, .adg-dropzone')); }
    function isZone(col) { return col.classList.contains('adg-dropzone'); }
    function listOf(col) { return col.querySelector('.adg-column__list, .adg-dropzone__list'); }
    function cardsIn(l) { return arr(l.querySelectorAll('.adg-kcard')); }
    function nameOf(col) { var t = col.querySelector('.adg-column__title, .adg-dropzone__title'); return t ? t.textContent.trim() : 'de kolom'; }
    function titleOf(c) { var t = c.querySelector('.adg-kcard__title'); return t ? t.textContent.trim() : 'Kaart'; }

    function refresh() {
      cols().forEach(function (c) {
        var ks = cardsIn(listOf(c)), n = ks.length, cnt = c.querySelector('.adg-column__count, .adg-dropzone__count');
        if (cnt) cnt.textContent = n + (cnt.hasAttribute('data-one') ? ' ' + (n === 1 ? cnt.getAttribute('data-one') : cnt.getAttribute('data-many')) : '');
        var cars = c.querySelector('.adg-column__cars');
        if (cars) {
          var sum = ks.reduce(function (a, k) { return a + (parseInt(k.getAttribute('data-cars'), 10) || 0); }, 0);
          cars.textContent = sum + (sum === 1 ? ' auto' : " auto's");
        }
        c.classList.toggle('is-empty', n === 0);
      });
    }
    function flash(c) {
      c.classList.remove('is-dropped');
      void c.offsetWidth;
      c.classList.add('is-dropped');
      setTimeout(function () { c.classList.remove('is-dropped'); }, 720);
    }
    function moved(card, col, fromCol) {
      refresh();
      var l = listOf(col), idx = cardsIn(l).indexOf(card);
      announce(titleOf(card) + ' staat nu in ' + nameOf(col) + ', plek ' + (idx + 1) + ' van ' + cardsIn(l).length + '.');
      var detail = { card: card, column: col, from: fromCol, index: idx, columnId: col.getAttribute('data-column'), cardId: card.getAttribute('data-id') };
      if (opts.onMove) opts.onMove(detail);
      emit(root, 'adg:move', detail);
    }
    function afterEl(l, y) {
      var best = null, off = -Infinity;
      cardsIn(l).forEach(function (c) {
        if (c === dragged) return;
        var r = c.getBoundingClientRect(), o = y - r.top - r.height / 2;
        if (o < 0 && o > off) { off = o; best = c; }
      });
      return best;
    }

    root.addEventListener('dragstart', function (e) {
      var c = e.target.closest && e.target.closest('.adg-kcard');
      if (!c) return;
      dragged = c;
      origin = { col: c.closest('.adg-column, .adg-dropzone') };
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', c.getAttribute('data-id') || titleOf(c)); } catch (_) {}
      ph.style.height = c.offsetHeight + 'px';
      requestAnimationFrame(function () { c.classList.add('is-dragging'); root.classList.add('is-dragging'); });
    });
    root.addEventListener('dragend', function () {
      if (!dragged) return;
      dragged.classList.remove('is-dragging');
      root.classList.remove('is-dragging');
      if (ph.parentNode) ph.parentNode.removeChild(ph);
      cols().forEach(function (c) { c.classList.remove('is-over'); });
      dragged = null;
      refresh();
    });
    root.addEventListener('dragover', function (e) {
      if (!dragged) return;
      var col = e.target.closest && e.target.closest('.adg-column, .adg-dropzone');
      if (!col) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      cols().forEach(function (c) { c.classList.toggle('is-over', c === col); });
      var l = listOf(col), a = afterEl(l, e.clientY);
      if (a) { if (ph.nextSibling !== a) l.insertBefore(ph, a); }
      else if (ph.parentNode !== l || ph.nextSibling) l.appendChild(ph);
    });
    root.addEventListener('drop', function (e) {
      if (!dragged) return;
      var col = e.target.closest && e.target.closest('.adg-column, .adg-dropzone');
      if (!col) return;
      e.preventDefault();
      var l = listOf(col), c = dragged;
      l.insertBefore(c, ph.parentNode === l ? ph : null);
      moved(c, col, origin && origin.col);
      if (!isZone(col)) flash(c);
    });

    function lift(c) {
      lifted = c;
      origin = { col: c.closest('.adg-column'), list: c.parentNode, next: c.nextSibling };
      c.classList.add('is-lifted');
      c.setAttribute('aria-pressed', 'true');
      root.classList.add('is-dragging');
      announce('Opgepakt: ' + titleOf(c) + '. Pijltjes om te verplaatsen, spatie om neer te zetten, Escape om te annuleren.');
    }
    function drop() {
      var c = lifted;
      lifted = null;
      c.classList.remove('is-lifted');
      c.removeAttribute('aria-pressed');
      root.classList.remove('is-dragging');
      var col = c.closest('.adg-column, .adg-dropzone');
      moved(c, col, origin && origin.col);
      if (isZone(col)) {
        var next = origin && (origin.next && origin.next.classList && origin.next.classList.contains('adg-kcard') ? origin.next : origin.list.querySelector('.adg-kcard'));
        if (next) next.focus(); else if (origin) origin.col.setAttribute('tabindex', '-1'), origin.col.focus();
      } else flash(c);
    }
    function cancel() {
      var c = lifted;
      lifted = null;
      c.classList.remove('is-lifted');
      c.removeAttribute('aria-pressed');
      origin.list.insertBefore(c, origin.next);
      root.classList.remove('is-dragging');
      c.focus();
      refresh();
      announce('Verplaatsen geannuleerd.');
    }

    root.addEventListener('keydown', function (e) {
      var c = e.target;
      if (!c.classList || !c.classList.contains('adg-kcard')) return;
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (lifted === c) drop(); else if (!lifted) lift(c);
        return;
      }
      if (lifted !== c) return;
      var col = c.closest('.adg-column, .adg-dropzone'), cs = cols(), ci = cs.indexOf(col), l = listOf(col), ks = cardsIn(l), i = ks.indexOf(c);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); return; }
      if (e.key === 'Enter') { e.preventDefault(); drop(); return; }
      if (e.key === 'ArrowDown' && i < ks.length - 1) { e.preventDefault(); l.insertBefore(c, ks[i + 1].nextSibling); c.focus(); }
      else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); l.insertBefore(c, ks[i - 1]); c.focus(); }
      else if ((e.key === 'ArrowRight' && ci < cs.length - 1) || (e.key === 'ArrowLeft' && ci > 0)) {
        e.preventDefault();
        var nc = cs[ci + (e.key === 'ArrowRight' ? 1 : -1)], nl = listOf(nc), nk = cardsIn(nl);
        nl.insertBefore(c, nk[Math.min(i, nk.length)] || null);
        c.focus();
        c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        refresh();
        announce('In ' + nameOf(nc) + '.');
      }
    });

    root.addEventListener('click', function (e) {
      var c = e.target.closest && e.target.closest('.adg-kcard');
      if (!c || lifted || c.closest('.adg-dropzone')) return;
      if (e.target.closest('button, a') && e.target.closest('button, a') !== c) return;
      if (opts.onOpen) opts.onOpen({ card: c, cardId: c.getAttribute('data-id') });
      emit(root, 'adg:open-card', { card: c, cardId: c.getAttribute('data-id') });
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || lifted || e.defaultPrevented) return;
      var c = e.target;
      if (c.classList && c.classList.contains('adg-kcard')) { e.preventDefault(); c.click(); }
    });

    refresh();
    return { refresh: refresh };
  }

  /* ---------- toast ---------- */
  var region = null;
  function toast(msg, o) {
    o = o || {};
    if (!region) {
      region = document.createElement('div');
      region.className = 'adg-toast-region';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      document.body.appendChild(region);
    }
    var t = document.createElement('div');
    t.className = 'adg-toast' + (o.tone ? ' adg-toast--' + o.tone : '');
    var ic = o.tone === 'danger' ? 'alert' : o.tone === 'info' ? 'info' : 'check-circle';
    t.innerHTML = '<span class="adg-toast__icon">' + icon(ic) + '</span><span class="adg-toast__msg"></span>';
    t.querySelector('.adg-toast__msg').textContent = msg;
    var timer = null, ms = o.duration == null ? 5000 : o.duration;
    function stop() { clearTimeout(timer); }
    function start() { stop(); if (ms > 0) timer = setTimeout(hide, ms); }
    function hide() {
      stop();
      if (!t.parentNode || t.classList.contains('is-leaving')) return;
      t.classList.add('is-leaving');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, reduced() ? 0 : 160);
    }
    if (o.action) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'adg-toast__action';
      b.textContent = o.action.label;
      b.addEventListener('click', function () { try { if (o.action.onClick) o.action.onClick(); } finally { hide(); } });
      t.appendChild(b);
    }
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'adg-toast__close';
    x.setAttribute('aria-label', 'Melding sluiten');
    x.innerHTML = icon('x', { size: 16 });
    x.addEventListener('click', hide);
    t.appendChild(x);
    t.addEventListener('mouseenter', stop);
    t.addEventListener('mouseleave', start);
    t.addEventListener('focusin', stop);
    t.addEventListener('focusout', start);
    region.appendChild(t);
    start();
    return { close: hide };
  }

  /* ---------- datums: menselijk en met staat ---------- */
  var MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  function day0(d) { d = new Date(d); d.setHours(0, 0, 0, 0); return d; }
  function iso(d) { d = new Date(d); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addDays(n, from) { var d = day0(from || new Date()); d.setDate(d.getDate() + n); return d; }
  function addMonths(n, from) { var d = day0(from || new Date()); d.setMonth(d.getMonth() + n); return d; }
  function diffDays(d, from) { return Math.round((day0(d) - day0(from || new Date())) / 86400000); }
  /** 'late' | 'today' | 'done' | '' voor een pil: adg-pill--late, --today, --done */
  function dateState(d, done) { if (done) return 'done'; var n = diffDays(d); return n < 0 ? 'late' : n === 0 ? 'today' : ''; }
  /** Vandaag, Morgen, Gisteren, 2 dagen te laat, 8 dec */
  function formatDate(d) {
    var n = diffDays(d), x = new Date(d);
    if (n === 0) return 'Vandaag';
    if (n === 1) return 'Morgen';
    if (n === -1) return '1 dag te laat';
    if (n < -1) return (-n) + ' dagen te laat';
    return x.getDate() + ' ' + MAANDEN[x.getMonth()] + (x.getFullYear() !== new Date().getFullYear() ? ' ' + x.getFullYear() : '');
  }

  /* ---------- snelle datum ---------- */
  var QUICK = { morgen: function () { return addDays(1); }, 'over-2-dagen': function () { return addDays(2); }, 'over-een-week': function () { return addDays(7); }, 'over-2-weken': function () { return addDays(14); }, 'over-een-maand': function () { return addMonths(1); } };
  function quickDate(root) {
    arr((root || document).querySelectorAll('[data-adg-quickdate]')).forEach(function (g) {
      if (g.__adgQd) return;
      g.__adgQd = true;
      var custom = g.querySelector('.adg-quickdate__custom');
      function set(dateObj, label) {
        g.setAttribute('data-value', iso(dateObj));
        emit(g, 'adg:date', { date: iso(dateObj), label: label });
      }
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b || !g.contains(b)) return;
        arr(g.querySelectorAll('button')).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var k = b.getAttribute('data-quick');
        if (k === 'eigen') {
          if (custom) { custom.hidden = false; custom.min = iso(new Date()); custom.focus(); }
          return;
        }
        if (custom) custom.hidden = true;
        if (QUICK[k]) set(QUICK[k](), b.textContent.trim());
      });
      if (custom) custom.addEventListener('change', function () { if (custom.value) set(new Date(custom.value + 'T00:00:00'), formatDate(custom.value + 'T00:00:00')); });
    });
  }

  /* ---------- volgende actie afvinken: vraagt meteen de vervolgactie ---------- */
  function nextAction(root) {
    arr((root || document).querySelectorAll('[data-adg-nextaction]')).forEach(function (box) {
      if (box.__adgNa) return;
      box.__adgNa = true;
      var check = box.querySelector('.adg-check'), follow = box.querySelector('.adg-nextaction__follow');
      var title = box.querySelector('.adg-nextaction__title'), input = follow && follow.querySelector('input[type="text"], .adg-input');
      var save = follow && follow.querySelector('[data-adg-save]'), qd = follow && follow.querySelector('[data-adg-quickdate]');
      if (!check || !follow) return;
      check.addEventListener('click', function () {
        var on = check.getAttribute('aria-checked') !== 'true';
        check.setAttribute('aria-checked', on ? 'true' : 'false');
        if (title) title.classList.toggle('adg-nextaction__done', on);
        follow.hidden = !on;
        if (on && input) input.focus();
      });
      if (save) save.addEventListener('click', function () {
        var text = input ? input.value.trim() : '', date = qd ? qd.getAttribute('data-value') : null;
        if (!text || !date) {
          var miss = !text ? input : qd;
          if (miss) { miss.classList.remove('adg-shake'); void miss.offsetWidth; miss.classList.add('adg-shake'); if (miss.focus) miss.focus(); }
          return;
        }
        emit(box, 'adg:nextaction', { action: text, date: date });
      });
    });
  }

  /* ---------- tooltip: binnen beeld houden, Escape sluit ---------- */
  function tooltips(root) {
    arr((root || document).querySelectorAll('.adg-tip')).forEach(function (tip) {
      if (tip.__adgTip) return;
      tip.__adgTip = true;
      var bubble = tip.querySelector('.adg-tip__bubble');
      if (!bubble) return;
      function place() {
        tip.classList.remove('is-dismissed');
        tip.style.setProperty('--tip-shift', '0px');
        var r = bubble.getBoundingClientRect(), vw = document.documentElement.clientWidth, shift = 0;
        if (r.left < 8) shift = 8 - r.left; else if (r.right > vw - 8) shift = (vw - 8) - r.right;
        tip.style.setProperty('--tip-shift', shift + 'px');
        tip.classList.toggle('adg-tip--below', r.top < 8);
      }
      tip.addEventListener('mouseenter', place);
      tip.addEventListener('focusin', place);
      tip.addEventListener('keydown', function (e) { if (e.key === 'Escape') { tip.classList.add('is-dismissed'); e.stopPropagation(); } });
    });
  }

  /* ---------- doelbalk: staat t.o.v. het verwachte deel van het jaar ---------- */
  /** 'good' als realisatie >= doel x verstreken deel, 'far' als meer dan tolerantie (standaard 10%) achter, anders 'behind' */
  function targetState(realised, target, elapsed, tolerance) {
    var expected = target * Math.max(0, Math.min(1, elapsed));
    var tol = tolerance == null ? 0.10 : tolerance;
    if (realised >= expected) return 'good';
    return realised < expected * (1 - tol) ? 'far' : 'behind';
  }

  /* ---------- knop bezig ---------- */
  function busy(btn, on) {
    btn = getEl(btn);
    if (!btn) return;
    btn.classList.toggle('is-busy', !!on);
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
    btn.disabled = !!on;
  }

  function init(root) {
    root = root || document;
    hydrateIcons(root);
    tabs(root);
    segmented(root);
    quickDate(root);
    nextAction(root);
    tooltips(root);
    arr(root.querySelectorAll('[data-adg-kanban]')).forEach(function (b) { kanban(b); });
  }

  window.ADGApps = {
    version: '1.1.0',
    tempIcon: TEMP_ICON,
    icon: icon,
    icons: Object.keys(P),
    hydrateIcons: hydrateIcons,
    tabs: tabs,
    segmented: segmented,
    drawer: { open: openDrawer, close: closeDrawer },
    kanban: kanban,
    toast: toast,
    busy: busy,
    quickDate: quickDate,
    nextAction: nextAction,
    tooltips: tooltips,
    dateState: dateState,
    formatDate: formatDate,
    targetState: targetState,
    announce: announce,
    init: init
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
})();
