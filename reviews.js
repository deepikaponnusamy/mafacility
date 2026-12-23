/* Client reviews AND the Happy Clients list, both read from published Google Sheets
   (each filled by its own Google Form). Only rows whose "Approved" column says yes
   are shown. Remove one = change Approved to anything else (or delete the row).
   Setup steps are in README.md. */
(function () {
  'use strict';

  /* ===== SETTINGS: paste your links between the quotes ===== */
  var SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR5jD7FIGB35nCt2F_1SfhDIkIL-eAaDaP1qekmf7t3t2N1L9mPKBd1pCxG3FWb2bkf7Kd8AutT0oiw/pub?gid=531669422&single=true&output=csv';  // Google Sheet > File > Share > Publish to web > CSV link
  var FORM_URL  = 'https://docs.google.com/forms/d/e/1FAIpQLSev6SmkS6tb41s62lzvxcCKzpqM0BiAtvQm5pTrGEQiF2ggTA/viewform';  // Google Form link (adds a "Share your review" button)
  var CLIENTS_SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR5jD7FIGB35nCt2F_1SfhDIkIL-eAaDaP1qekmf7t3t2N1L9mPKBd1pCxG3FWb2bkf7Kd8AutT0oiw/pub?gid=1669468136&single=true&output=csv';  // Happy Clients: published CSV link (leave empty to keep the names written in index.html)
  /* ========================================================= */

  var MAX_REVIEWS = 6;
  var MAX_TEXT = 400;
  // Test hooks (used by the automated tests only).
  SHEET_URL = window.__REVIEWS_SHEET_URL || SHEET_URL;
  FORM_URL = window.__REVIEWS_FORM_URL || FORM_URL;
  CLIENTS_SHEET_URL = window.__CLIENTS_SHEET_URL || CLIENTS_SHEET_URL;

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
      out.reverse().slice(0, MAX_REVIEWS).forEach(function (r) { list.appendChild(build(r)); });
      if (FORM_URL && btn) { btn.href = FORM_URL; btn.hidden = false; }
      section.hidden = false;
    })
    .catch(function () { /* sheet unavailable: keep the section hidden */ });
  /* Happy Clients list: replaces the names written in index.html once the sheet has
     at least one approved name. If the sheet is empty or unavailable, the names
     in index.html stay. */
  var clientsUl = document.querySelector('#clients .clients');
  if (clientsUl && CLIENTS_SHEET_URL) load(CLIENTS_SHEET_URL)
    .then(function (rows) {
      if (rows.length < 2) return;
      var h = rows[0].map(function (x) { return clean(x).toLowerCase(); });
      var ia = col(h, [/approved/]);
      var ic = col(h, [/client|company|organi[sz]ation|name/]);
      if (ia < 0 || ic < 0) return;
      var names = [];
      rows.slice(1).forEach(function (r) {
        var n = clean(r[ic]).slice(0, 60);
        if (n && clean(r[ia]).toLowerCase() === 'yes' && names.indexOf(n) < 0) names.push(n);
      });
      if (!names.length) return;
      clientsUl.textContent = '';
      names.slice(0, 40).forEach(function (n) {
        var li = document.createElement('li');
        li.textContent = n;               // plain text only
        clientsUl.appendChild(li);
      });
    })
    .catch(function () { /* keep the names written in index.html */ });
})();
