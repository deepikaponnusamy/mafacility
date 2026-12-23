/* Client reviews AND the Happy Clients list, both read from published Google Sheets
   (each filled by its own Google Form). Only rows whose "Approved" column says yes
   are shown. Remove one = change Approved to anything else (or delete the row).
   More than 6 reviews turn into a slider. Setup steps are in README.md. */
(function () {
  'use strict';

  /* ===== SETTINGS: paste your links between the quotes ===== */
  var SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR5jD7FIGB35nCt2F_1SfhDIkIL-eAaDaP1qekmf7t3t2N1L9mPKBd1pCxG3FWb2bkf7Kd8AutT0oiw/pub?gid=531669422&single=true&output=csv';  // Google Sheet > File > Share > Publish to web > CSV link
  var FORM_URL  = 'https://docs.google.com/forms/d/e/1FAIpQLSev6SmkS6tb41s62lzvxcCKzpqM0BiAtvQm5pTrGEQiF2ggTA/viewform';  // Google Form link (adds a "Share your review" button)
  var CLIENTS_SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR5jD7FIGB35nCt2F_1SfhDIkIL-eAaDaP1qekmf7t3t2N1L9mPKBd1pCxG3FWb2bkf7Kd8AutT0oiw/pub?gid=1669468136&single=true&output=csv';  // Happy Clients: published CSV link (leave empty to keep the names written in index.html)
  /* ========================================================= */

  var GRID_MAX = 6;      // up to this many reviews are shown as a grid
  var SLIDER_MAX = 30;   // more than GRID_MAX reviews become a slider (newest 30)
  var MAX_TEXT = 400;
  // Test hooks (used by the automated tests only).
  SHEET_URL = window.__REVIEWS_SHEET_URL || SHEET_URL;
  FORM_URL = window.__REVIEWS_FORM_URL || FORM_URL;
  CLIENTS_SHEET_URL = window.__CLIENTS_SHEET_URL || CLIENTS_SHEET_URL;

  var clientsUl = document.querySelector('#clients .clients');
  var section = document.getElementById('reviews');
  var list = document.getElementById('reviews-list');
  var btn = document.getElementById('review-btn');

  function parseCSV(text) {
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { q = false; } }
        else { cell += c; }
      } else if (c === '"') { q = true; }
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else { cell += c; }
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function col(headers, patterns) {
    for (var p = 0; p < patterns.length; p++) {
      for (var h = 0; h < headers.length; h++) {
        if (patterns[p].test(headers[h])) return h;
      }
    }
    return -1;
  }

  function clean(s) { return (s || '').replace(/\s+/g, ' ').trim(); }

  function build(r) {
    var fig = document.createElement('figure');
    fig.className = 'review';
    if (r.stars) {
      var st = document.createElement('div');
      st.className = 'stars';
      st.setAttribute('aria-label', r.stars + ' out of 5 stars');
      st.textContent = '\u2605'.repeat(r.stars) + '\u2606'.repeat(5 - r.stars);
      fig.appendChild(st);
    }
    var bq = document.createElement('blockquote');
    bq.textContent = r.text;              // textContent: never interpreted as HTML
    fig.appendChild(bq);
    var cap = document.createElement('figcaption');
    var b = document.createElement('b');
    b.textContent = r.name || 'Client';
    cap.appendChild(b);
    if (r.place) { cap.appendChild(document.createTextNode(' \u2022 ' + r.place)); }
    fig.appendChild(cap);
    return fig;
  }

  /* More than GRID_MAX reviews: turn the grid into a slider (arrows + gentle autoplay). */
  function makeSlider(track, label) {
    track.classList.add('is-slider');
    track.tabIndex = 0;                              // arrow keys can scroll it
    track.setAttribute('aria-label', label);
    var nav = document.createElement('div');
    nav.className = 'slider-nav';
    function arrow(label, text) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'slider-btn';
      b.setAttribute('aria-label', label); b.textContent = text;
      return b;
    }
    var prev = arrow('Previous', '\u2190'), next = arrow('Next', '\u2192');
    nav.appendChild(prev); nav.appendChild(next);
    track.parentNode.insertBefore(nav, track.nextSibling);

    // Work out the page we are heading to (not where the smooth scroll happens to be right now),
    // so quick repeated clicks move one page each time and never jump to the other end.
    var target = 0;
    track.addEventListener('scroll', function () {
      if (!moving) target = track.scrollLeft;
    }, { passive: true });
    var moving = false, moveTimer = null;
    function go(dir) {
      var page = track.clientWidth, max = Math.max(0, track.scrollWidth - track.clientWidth);
      var from = moving ? target : track.scrollLeft;
      var to = from + dir * page;
      if (dir > 0 && from >= max - 4) to = 0;
      else if (dir < 0 && from <= 4) to = max;
      to = Math.min(max, Math.max(0, to));
      target = to; moving = true;
      clearTimeout(moveTimer);
      moveTimer = setTimeout(function () { moving = false; target = track.scrollLeft; }, 700);
      track.scrollTo({ left: to, behavior: 'smooth' });
    }
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var timer = null;
    function start() { if (!reduce && !timer) timer = setInterval(function () { go(1); }, 6000); }
    function stop() { clearInterval(timer); timer = null; }
    [track, nav].forEach(function (el) {
      el.addEventListener('mouseenter', stop); el.addEventListener('mouseleave', start);
      el.addEventListener('focusin', stop); el.addEventListener('focusout', start);
      el.addEventListener('touchstart', stop, { passive: true });
    });
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    start();
  }

  /* Client cards: an optional logo (https link or a file under assets/) above the name.
     No logo, or a logo that fails to load = just the name. */
  function safeLogo(v) {
    v = clean(v);
    return /^https:\/\/\S+$/i.test(v) || /^assets\/[\w\-\/.]+$/i.test(v) ? v : '';
  }
  function clientCard(c) {
    var li = document.createElement('li');
    if (c.logo) {
      var img = document.createElement('img');
      img.src = c.logo; img.alt = ''; img.className = 'client-logo';
      img.addEventListener('error', function () { img.remove(); li.classList.remove('has-logo'); });
      li.classList.add('has-logo');
      li.appendChild(img);
    }
    var span = document.createElement('span');
    span.textContent = c.name;            // plain text only
    li.appendChild(span);
    return li;
  }
  var CLIENTS_GRID_MAX = 5;               // more than this many clients become a slider
  function clientsSlider() {
    if (clientsUl.children.length > CLIENTS_GRID_MAX && !clientsUl.classList.contains('is-slider')) {
      makeSlider(clientsUl, 'Our clients');
    }
  }

  function load(url) {
    return fetch(url, { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.text(); })
      .then(parseCSV);
  }

  if (section && list && SHEET_URL) load(SHEET_URL)
    .then(function (rows) {
      if (rows.length < 2) return;
      var h = rows[0].map(function (x) { return clean(x).toLowerCase(); });
      var ia = col(h, [/approved/]);
      var ir = col(h, [/review|feedback|comment|experience/]);
      var is = col(h, [/rating|star/]);
      var ip = col(h, [/company|area|place|location|organi[sz]ation/]);
      var inm = col(h, [/^(your )?name$/, /name/]);
      if (ia < 0 || ir < 0) return;
      var out = [];
      rows.slice(1).forEach(function (r) {
        if (clean(r[ia]).toLowerCase() !== 'yes') return;
        var text = clean(r[ir]);
        if (!text) return;
        if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT - 1) + '\u2026';
        var n = parseInt(clean(is >= 0 ? r[is] : ''), 10);
        out.push({
          text: text,
          name: clean(inm >= 0 ? r[inm] : '').slice(0, 60),
          place: clean(ip >= 0 ? r[ip] : '').slice(0, 60),
          stars: n >= 1 && n <= 5 ? n : 0
        });
      });
      if (!out.length) return;
      out.reverse().slice(0, SLIDER_MAX).forEach(function (r) { list.appendChild(build(r)); });
      if (out.length > GRID_MAX) makeSlider(list, 'Client reviews');
      if (FORM_URL && btn) { btn.href = FORM_URL; btn.hidden = false; }
      section.hidden = false;
    })
    .catch(function () { /* sheet unavailable: keep the section hidden */ });
  /* Happy Clients list: replaces the names written in index.html once the sheet has
     at least one approved name. If the sheet is empty or unavailable, the names
     in index.html stay. */
  if (clientsUl && !CLIENTS_SHEET_URL) clientsSlider();
  if (clientsUl && CLIENTS_SHEET_URL) load(CLIENTS_SHEET_URL)
    .then(function (rows) {
      if (rows.length < 2) return;
      var h = rows[0].map(function (x) { return clean(x).toLowerCase(); });
      var ia = col(h, [/approved/]);
      var ic = col(h, [/client|company|organi[sz]ation|name/]);
      var il = col(h, [/logo|image|photo|picture/]);
      if (ia < 0 || ic < 0) return;
      var items = [], seen = {};
      rows.slice(1).forEach(function (r) {
        var n = clean(r[ic]).slice(0, 60);
        if (!n || clean(r[ia]).toLowerCase() !== 'yes' || seen[n.toLowerCase()]) return;
        seen[n.toLowerCase()] = 1;
        items.push({ name: n, logo: safeLogo(il >= 0 ? r[il] : '') });
      });
      if (!items.length) return;
      clientsUl.textContent = '';
      items.slice(0, 40).forEach(function (c) { clientsUl.appendChild(clientCard(c)); });
    })
    .then(clientsSlider)
    .catch(clientsSlider);   // sheet unavailable: keep the names written in index.html
})();
