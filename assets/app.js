/* دليل مخططات المصاعد – يدعم أكثر من مخطط (حزم JSON) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var EYE = '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var WI = '<svg viewBox="0 0 24 24"><path d="M3 17h5l3-10 3 10h7"/></svg>';
  var GEN = { L1: 1, L2: 1, L3: 1, N: 1, PE: 1, L: 1, T1: 1, T2: 1, T3: 1, GND: 1, '0V': 1, NO: 1, ON: 1, OFF: 1, '300mA': 1, GNYE: 1 };

  /* ---------------- storage (IndexedDB, with memory fallback) ---------------- */
  var DB = null, MEM = {};
  function dbOpen() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('schindler-guide', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('packs'); };
        r.onsuccess = function () { DB = r.result; res(); };
        r.onerror = function () { res(); };
      } catch (e) { res(); }
    });
  }
  function dbOp(mode, fn) {
    return new Promise(function (res, rej) {
      if (!DB) { res(fn(null)); return; }
      var tx = DB.transaction('packs', mode), st = tx.objectStore('packs'), out = fn(st);
      tx.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
      tx.onerror = function () { rej(tx.error); };
    });
  }
  function putPack(p) { if (!DB) { MEM[p.id] = p; return Promise.resolve(); } return dbOp('readwrite', function (st) { st.put(p, p.id); }); }
  function getPack(id) { if (!DB) return Promise.resolve(MEM[id]); return dbOp('readonly', function (st) { return st.get(id); }); }
  function delPack(id) { if (!DB) { delete MEM[id]; return Promise.resolve(); } return dbOp('readwrite', function (st) { st.delete(id); }); }
  function listPacks() { if (!DB) return Promise.resolve(Object.keys(MEM)); return dbOp('readonly', function (st) { return st.getAllKeys(); }); }

  /* ---------------- state ---------------- */
  var D = null;            // current pack
  var PT = {};             // page number -> page
  var NETS = {};           // page -> nets
  var PW = 1190.55, PH = 841.89, COLX = [];
  var IDX = [];            // label index
  var titles = {};         // pack id -> title

  function setLoading(on, msg) { $('loading').textContent = msg || 'جاري تحميل المخطط…'; $('loading').classList.toggle('on', !!on); }
  function toastMain(m) { alert(m); }

  /* ---------------- buttons helper ---------------- */
  function vbtn(p, label, fx, fy, z, cls) {
    var a = ' data-p="' + p + '"';
    if (fx != null) a += ' data-fx="' + fx + '" data-fy="' + fy + '" data-z="' + (z || 2.6) + '"';
    return '<button type="button" class="view ' + (cls || '') + '"' + a + '>' + EYE + esc(label || ('ص ' + p)) + '</button>';
  }
  function vbtnArr(v, cls) { return vbtn(v[0], v[1], v[2], v[3], v[4], cls); }

  /* ---------------- render: diagram selector ---------------- */
  function renderSelector() {
    var s = $('dsel'), ids = ROWS.map(function (r) { return r.id; });
    s.classList.toggle('hidden', !ids.length);
    $('addBtn').classList.toggle('hidden', !(ME && ME.is_admin));
    s.innerHTML = ids.map(function (id) { return '<option value="' + esc(id) + '"' + (D && id === D.id ? ' selected' : '') + '>' + esc(titles[id] || id) + '</option>'; }).join('');
  }
  function renderAcct() {
    var h = '';
    if (!SB) h = '<span class="chip">غير متصل</span>';
    else if (!USER) h = '<button type="button" class="tb login" id="gLogin">' + GICON + 'دخول بـ Google</button>';
    else h = '<span class="chip">' + (ME && ME.avatar ? '<img src="' + esc(ME.avatar) + '" alt="" style="width:18px;height:18px;border-radius:50%">' : '') +
      esc((ME && ME.name) || USER.email) + '</span><button type="button" class="tb" id="logout">خروج</button>';
    $('acct').innerHTML = h;
    $('adminBtn').classList.toggle('hidden', !(ME && ME.is_admin));
  }

  /* ---------------- render: everything for the current pack ---------------- */
  function renderAll() {
    var has = !!D;
    qsa('#tabs button').forEach(function (b) {
      var s = b.getAttribute('data-s'), hide = false;
      if (has && s === 'sk' && !(D.chain && D.chain.length)) hide = true;
      b.classList.toggle('hidden', hide);
    });
    $('hbadge').textContent = has ? (D.badge || D.title) : 'مصعد MRL · نظام SC';
    $('hsub').textContent = (has ? (D.pageCount || D.pages.length) + ' صفحة صارت دليل واحد واضح. ' : '') + 'اضغط على أي موضوع أو عطل حتى تطلعلك صفحة المخطط نفسها، وكبّرها بأصابعك.';
    var nc = 0; Object.keys(NETS).forEach(function (k) { nc += NETS[k].length; });
    var round = nc >= 100 ? '+' + (Math.floor(nc / 100) * 100).toLocaleString('en') : String(nc);
    $('stats').innerHTML = [
      [has ? (D.pageCount || D.pages.length) : '—', 'صفحة مخطط'],
      [has && D.chain && D.chain.length ? D.chain[0].t + '–' + D.chain[D.chain.length - 1].t : '—', 'نقاط فحص الأمان'],
      ['+' + (Math.floor(GUIDE.dict.length / 10) * 10), 'رمز مشروح'],
      [has ? round : '—', 'سلك قابل للتتبّع']
    ].map(function (s) { return '<div class="stat"><b>' + s[0] + '</b><small>' + s[1] + '</small></div>'; }).join('');
    var g = has ? '' : gate();
    qsa('.lock').forEach(function (l) { if (l.id !== 'mapLock') l.innerHTML = g; });
    renderStart(); renderPages(); renderChain(); renderFaults(); renderDict(); renderTrace();
    renderFMode();
  }

  function renderStart() {
    var h = D ? '' : gate();
    if (ROWS.length) {
      h += '<h2>المخططات</h2><p class="sub">اختار المخطط اللي تريد تشتغل عليه. كل الميزات (الصفحات، التتبّع، الأمان، الأعطال) تتبع المخطط المختار.</p>' +
        ROWS.map(function (r) {
          var on = D && D.id === r.id;
          return '<button type="button" class="pcard diag' + (on ? ' on' : '') + '" data-diag="' + esc(r.id) + '" style="width:100%;font:inherit;color:inherit;text-align:right;cursor:pointer">' +
            '<span style="font-size:26px">📐</span><span class="tx"><b>' + esc(r.title) + '</b><small>' + esc(r.subtitle || '') + '</small></span>' +
            (on ? '<span class="chip" style="color:var(--grn)">مفتوح</span>' : '<span class="view">فتح</span>') + '</button>';
        }).join('');
    }
    h += '<h2>3 مفاتيح تفتح أي صفحة</h2><p class="sub">إذا فهمت هاي الثلاثة، تقرا المخطط بدون ما تدوخ.</p><div class="grid3">' +
      GUIDE.keys.map(function (k) { return '<div class="key"><div class="big">' + esc(k[0]) + '</div><b>' + esc(k[1]) + '</b><p>' + esc(k[2]) + '</p></div>'; }).join('') + '</div>';
    h += '<div class="card"><h3>رموز الأماكن</h3><div class="chips">' + GUIDE.places.map(function (p) { return '<span class="chip"><code>' + esc(p[0]) + '</code> ' + esc(p[1]) + '</span>'; }).join('') + '</div></div>';
    h += '<h2>سر الأسماء</h2><p class="sub">أول حرف من الرمز يگلك شنو القطعة، وآخره يگلك وين مكانها.</p><div class="letters">' +
      GUIDE.letters.map(function (l) { return '<div class="letter"><div class="L">' + l[0] + '</div><b>' + l[1] + '</b><br><small><code>' + l[2].split(' ').join('</code> <code>') + '</code></small></div>'; }).join('') + '</div>';
    h += '<div class="card hl"><h3>جرّب: فك رمز</h3><div class="decode"><div><b>D</b><small>زر</small></div><div><b>REC</b><small>لوحة فوق الكابينة</small></div><div><b>-U</b><small>صعود</small></div></div><p style="margin:0;text-align:center"><code>DREC-U</code> = زر الصعود بلوحة الصيانة فوق الكابينة</p></div>';
    h += '<div class="card"><h3>نهايات الأسماء</h3><table>' + GUIDE.endings.map(function (e) { return '<tr><td><code>' + esc(e[0]) + '</code></td><td>' + esc(e[1]) + '</td></tr>'; }).join('') + '</table></div>';
    if (D && D.power && D.power.length) {
      h += '<h2>مسار الكهرباء</h2><p class="sub">من لوحة البناية لحد الكابينة. اضغط على أي مرحلة.</p><div class="flow">' +
        D.power.map(function (n) { return node('', n.h, n.b, n.v); }).join('') + '</div>';
    }
    $('start').innerHTML = h;
  }

  function node(tp, head, body, views) {
    return '<div class="node"><div class="hd"><button type="button" class="node-h">' + (tp ? '<span class="tp">' + esc(tp) + '</span>' : '') + '<b>' + esc(head) + '</b></button>' +
      (views || []).map(function (v) { return vbtnArr(v); }).join(' ') + '</div><div class="bd">' + body + '</div></div>';
  }

  var pKind = 'elec'; /* الصفحات للمخطط الكهربائي بس؛ الميكانيكي بقسمه */
  function renderPages() {
    var src = pKind === 'mech' ? M : D;
    $('mapLock').innerHTML = src ? '' : (gate() || '<div class="card"><p class="sub" style="margin:0">' + (pKind === 'mech' ? 'ماكو مخطط ميكانيكي مختار. اختاره من تبويب «ميكانيك».' : 'ماكو مخطط كهربائي مختار. اختاره من «البداية».') + '</p></div>');
    if (!src) { $('plist').innerHTML = ''; return; }
    var attr = pKind === 'mech' ? 'data-mp' : 'data-p', lbl = pKind === 'mech' ? 'لوحة ' : 'صفحة ';
    $('plist').innerHTML = src.pages.map(function (p) {
      var k = (p.title + ' ' + p.desc + ' ' + p.keys + ' ' + (p.en || '') + ' ' + p.n).toLowerCase();
      return '<button type="button" class="pitem" ' + attr + '="' + p.n + '" data-k="' + esc(k) + '"><img loading="lazy" src="' + p.thumb + '" alt=""><div><span class="n">' + lbl + p.n + '</span><b>' + esc(p.title) + '</b><small>' + esc(p.desc || p.en || '') + '</small></div></button>';
    }).join('');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pkind]'); if (!b) return;
    pKind = b.getAttribute('data-pkind'); try { localStorage.setItem('sg-pkind', pKind); } catch (x) {}
    $('mapq').value = ''; renderPages();
  });

  function renderChain() {
    var C = D && D.chain;
    if (!C || !C.length) { $('chain').innerHTML = ''; $('leds').innerHTML = ''; return; }
    $('chainNote').textContent = D.chainNote || '';
    $('chain').innerHTML = C.map(function (c, i) {
      return node(c.t, c.h, (i ? '<div class="pg" style="margin-bottom:4px">المقطع اللي ينتهي عند ' + esc(c.t) + '</div>' : '') + c.b, c.v);
    }).join('');
    $('leds').innerHTML = C.map(function (c) { return '<button type="button" class="led" data-t="' + esc(c.t) + '"><i></i><span>' + esc(c.t) + '</span></button>'; }).join('');
    $('ledres').innerHTML = 'كل الأضواء شغالة = السلسلة مسكّرة. اضغط على ضوء حتى تطفيه.';
  }
  function ledClick(btn) {
    var C = D.chain, L = qsa('.led', $('leds')), i = L.indexOf(btn);
    var reset = btn.classList.contains('off') && (i === 0 || !L[i - 1].classList.contains('off'));
    L.forEach(function (x, j) { x.classList.toggle('off', !reset && j >= i); });
    var r = $('ledres');
    if (reset) { r.innerHTML = 'كل الأضواء شغالة = السلسلة مسكّرة.'; return; }
    var c = C[i];
    r.innerHTML = (i === 0 ? '<b>' + esc(c.t) + ' طافي</b>: ' : '<b>' + esc(C[i - 1].t) + ' شغال و ' + esc(c.t) + ' طافي</b> ← العطل بالمقطع: <b>' + esc(c.h) + '</b>') +
      '<div style="margin-top:6px">' + c.b + '</div><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' + c.v.map(function (v) { return vbtnArr(v); }).join('') + '</div>';
  }

  function codeify(s) { return esc(s).replace(/\b([A-Z0-9][A-Z0-9\-\/]{1,}[A-Z0-9])\b/g, '<code>$1</code>'); }
  function renderFaults() {
    var F = D && D.faults;
    $('faults').innerHTML = !F ? '' : F.map(function (f) {
      return '<details class="fault"><summary><span class="ic">' + f.icon + '</span>' + esc(f.title) + '</summary><div class="in"><ol>' +
        f.steps.map(function (s) {
          return '<li>' + codeify(s.t) + '<div class="pages" style="margin-top:4px">' + s.v.map(function (v) { return vbtnArr(v, v.length > 1 ? '' : 'ghost'); }).join('') + '</div></li>';
        }).join('') + '</ol></div></details>';
    }).join('');
  }

  /* dictionary: page found from the pack's own wire labels */
  function findCode(code) {
    if (!D) return null;
    if (D.dictPages && D.dictPages[code]) return { p: D.dictPages[code], i: -1 };
    for (var k = 0; k < IDX.length; k++) if (IDX[k].l === code) return { p: IDX[k].p, i: IDX[k].i };
    var keys = Object.keys(NETS);
    for (var a = 0; a < keys.length; a++) {
      var L = NETS[keys[a]];
      for (var b = 0; b < L.length; b++) if (L[b].cmp && L[b].cmp.indexOf(code) >= 0) return { p: +keys[a], i: b };
    }
    return null;
  }
  /* القاموس عربي/إنكليزي */
  var dEn = false, FCM = {}, FCD = null;
  try { dEn = localStorage.getItem('sg-dicten') === '1'; } catch (e) {}
  function findCached(c) { if (FCD !== D) { FCD = D; FCM = {}; } if (!(c in FCM)) FCM[c] = findCode(c); return FCM[c]; }
  $('dtr').addEventListener('click', function () {
    dEn = !dEn; try { localStorage.setItem('sg-dicten', dEn ? '1' : '0'); } catch (e) {}
    renderDict($('dq').value);
  });
  function renderDict(q) {
    q = (q || '').trim().toLowerCase();
    $('dtr').textContent = dEn ? '🌐 ترجمة للعربي' : '🌐 English';
    $('dmh').textContent = dEn ? 'Meaning' : 'المعنى';
    var R = GUIDE.dict.filter(function (r) { return (r[0] + ' ' + r[1] + ' ' + r[2]).toLowerCase().indexOf(q) >= 0; });
    if (q) R.sort(function (a, b) { var k = function (r) { var c = r[0].toLowerCase(); return c === q ? 0 : c.indexOf(q) === 0 ? 1 : 2; }; return k(a) - k(b); });
    $('dcount').textContent = R.length + ' رمز';
    $('dtable').innerHTML = R.map(function (r) {
      var f = r[3] === 'B5' ? null : findCached(r[0]), b = '';
      if (f) b = f.i >= 0 ? '<button type="button" class="view ghost" data-tr="' + f.p + '|' + f.i + '">' + EYE + 'ص ' + f.p + '</button>' : vbtn(f.p, null, null, null, null, 'ghost');
      return '<tr><td><code>' + esc(r[0]) + '</code>' + (r[3] ? '<small class="dloc" dir="ltr">' + (r[3] === 'B5' ? 'Bionic 5' : esc(r[3])) + '</small>' : '') + '</td><td' + (dEn ? ' dir="ltr" style="text-align:left"' : '') + '>' + esc(dEn ? r[2] : r[1]) + '</td><td style="text-align:left">' + b + '</td></tr>';
    }).join('') || '<tr><td colspan="3" style="color:var(--mut)">ماكو نتيجة.</td></tr>';
  }

  function good(l) { return (l || []).filter(function (x) { return !GEN[x] && !/^\d/.test(x) && x.length > 1; }); }
  function netName(n) {
    var g = good(n.lab).slice().sort(function (a, b) { return (/[-:_+]/.test(b) - /[-:_+]/.test(a)) || b.length - a.length; });
    return g[0] || null;
  }
  function buildIndex() {
    IDX = []; var seen = {};
    Object.keys(NETS).forEach(function (p) {
      NETS[p].forEach(function (n, i) {
        good(n.lab).forEach(function (l) { var k = l + '|' + p; if (seen[k]) return; seen[k] = 1; IDX.push({ l: l, p: +p, i: i }); });
      });
    });
    IDX.sort(function (a, b) { return a.l.localeCompare(b.l) || a.p - b.p; });
  }
  function renderTrace(q) {
    if (!D) { $('tres').innerHTML = ''; $('tsug').innerHTML = ''; return; }
    q = (q || '').trim().toLowerCase();
    var R = IDX.filter(function (x) { return x.l.toLowerCase().indexOf(q) >= 0; }).slice(0, 80);
    $('tres').innerHTML = R.map(function (x) {
      return '<button type="button" class="tr" data-tr="' + x.p + '|' + x.i + '"><span class="w">' + WI + '</span><span><b>' + esc(x.l) + '</b><small>صفحة ' + x.p + ' · ' + esc(PT[x.p] ? PT[x.p].title : '') + '</small></span></button>';
    }).join('') || '<p class="sub">ماكو نتيجة. افتح الصفحة واضغط على الخط مباشرة.</p>';
    if (q === '') {
      var sug = ['L1-AS', 'PE-AS', 'N-AS', 'KBV1', 'MGB+', 'THMH+', 'LS-C', 'CANH', 'VNGSK', 'SIBS:2'].filter(function (x) { return IDX.some(function (i) { return i.l === x; }); });
      $('tsug').innerHTML = sug.map(function (x) { return '<button type="button" class="chip" data-sug="' + esc(x) + '" style="cursor:pointer;color:var(--txt);font:inherit;font-size:13px"><code>' + esc(x) + '</code></button>'; }).join('');
    }
  }

  /* ---------------- tabs ---------------- */
  function showTab(s) {
    qsa('#tabs button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-s') === s); });
    qsa('main section').forEach(function (x) { x.classList.toggle('on', x.id === s); });
    document.body.classList.toggle('tab-start', s === 'start');
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  }

  /* ---------------- viewer ---------------- */
  var vw = $('vw'), st = $('stage'), im = $('vimg'), ov = $('ov'), ping = $('ping'), sheet = $('sheet');
  var S = { s: 1, x: 0, y: 0, fit: 1 }, cur = 1, loadTok = 0, tracing = true, sel = null;
  function apply() {
    var t = 'translate(' + S.x + 'px,' + S.y + 'px) scale(' + S.s + ')';
    im.style.transform = t; ov.style.transform = t;
    im.style.webkitTransform = t; ov.style.webkitTransform = t;
    $('zl').textContent = Math.round(S.s / S.fit * 100) + '%';
  }
  function clamp() {
    var W = st.clientWidth, H = st.clientHeight, w = im.naturalWidth * S.s, h = im.naturalHeight * S.s;
    S.x = w < W ? (W - w) / 2 : Math.min(0, Math.max(W - w, S.x));
    S.y = h < H ? (H - h) / 2 : Math.min(0, Math.max(H - h, S.y));
  }
  function fit() { if (!im.naturalWidth) return; S.fit = Math.min(st.clientWidth / im.naturalWidth, st.clientHeight / im.naturalHeight); S.s = S.fit; clamp(); apply(); }
  function zoomAt(f, cx, cy) { var ns = Math.max(S.fit, Math.min(S.fit * 8, S.s * f)); S.x = cx - (cx - S.x) * ns / S.s; S.y = cy - (cy - S.y) * ns / S.s; S.s = ns; clamp(); apply(); }
  function focus(fx, fy, z, noPing) {
    S.s = S.fit * z; S.x = st.clientWidth / 2 - fx * im.naturalWidth * S.s; S.y = st.clientHeight / 2 - fy * im.naturalHeight * S.s; clamp(); apply();
    ping.style.left = (S.x + fx * im.naturalWidth * S.s) + 'px'; ping.style.top = (S.y + fy * im.naturalHeight * S.s) + 'px';
    ping.style.animation = 'none'; void ping.offsetWidth; ping.style.animation = noPing ? 'none' : '';
  }
  function kx() { return im.naturalWidth / PW; }
  function toast(m) { var t = $('toast'); t.textContent = m; t.style.opacity = 1; clearTimeout(t._h); t._h = setTimeout(function () { t.style.opacity = 0; }, 2600); }

  function openP(p, fx, fy, z, after) {
    var pg = PT[p];
    if (!pg) { toastMain('الصفحة ' + p + ' مو موجودة بصور هذا المخطط.'); return; }
    cur = p; vw.classList.add('on'); document.body.style.overflow = 'hidden';
    $('vt').textContent = pg.title; $('vs').textContent = 'صفحة ' + p + (pg.desc ? ' · ' + pg.desc : '');
    ping.style.animation = 'none'; sel = null; ov.innerHTML = ''; sheet.classList.remove('on');
    var tok = ++loadTok, ran = false;
    im.onload = function () {
      if (ran || tok !== loadTok) return; ran = true;
      ov.setAttribute('width', im.naturalWidth); ov.setAttribute('height', im.naturalHeight); ov.setAttribute('viewBox', '0 0 ' + PW + ' ' + PH);
      fit(); if (CIRC && CIRC.nets[p]) drawSel();
      if (fx != null) setTimeout(function () { focus(fx, fy, z); }, 60);
      if (after) setTimeout(after, 90);
    };
    im.src = pg.img;
    if (im.complete && im.naturalWidth) setTimeout(function () { im.onload(); }, 0);
    var h = $('hint'); h.style.opacity = 1; setTimeout(function () { h.style.opacity = 0; }, 2600);
  }
  function closeV() {
    vw.classList.remove('on'); document.body.style.overflow = ''; sel = null; CIRC = null; drawSel();
    if (STASH) { D = STASH.D; PT = STASH.PT; NETS = STASH.NETS; PW = STASH.PW; PH = STASH.PH; COLX = STASH.COLX; TR = STASH.TR; STASH = null; $('hint').textContent = 'اضغط على أي خط حتى تتبّعه · قرّب بإصبعين'; }
  }
  function step(d) { var L = D.pages.map(function (p) { return p.n; }), i = L.indexOf(cur) + d; if (i >= 0 && i < L.length) openP(L[i]); }

  /* wire hit-test + drawing */
  function hit(sx, sy) {
    var n = NETS[cur]; if (!n) return;
    var k = kx(), px = (sx - S.x) / S.s / k, py = (sy - S.y) / S.s / k, tol = 14 / (S.s * k), best = -1, bd = 1e9;
    for (var i = 0; i < n.length; i++) {
      var b = n[i].b; if (px < b[0] - tol || px > b[2] + tol || py < b[1] - tol || py > b[3] + tol) continue;
      var s = n[i].s;
      for (var j = 0; j < s.length; j += 4) {
        var ax = s[j], ay = s[j + 1], dx = s[j + 2] - ax, dy = s[j + 3] - ay, L = dx * dx + dy * dy;
        var t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
        var d = Math.hypot(ax + t * dx - px, ay + t * dy - py); if (d < bd) { bd = d; best = i; }
      }
    }
    sel = (best >= 0 && bd <= tol) ? best : null; CIRC = sel != null && TR ? buildCircuit(cur, sel) : null; drawSel();
  }
  function ends(net) {
    var m = {}, s = net.s, out = [], j, k;
    for (j = 0; j < s.length; j += 2) { k = Math.round(s[j]) + ',' + Math.round(s[j + 1]); m[k] = (m[k] || 0) + 1; }
    for (j = 0; j < s.length; j += 2) { k = Math.round(s[j]) + ',' + Math.round(s[j + 1]); if (m[k] === 1) out.push([s[j], s[j + 1]]); }
    return out;
  }
  function drawSel() {
    if (CIRC && CIRC.nets[cur]) { drawCircuit(); return; }
    if (sel == null || !NETS[cur] || !NETS[cur][sel]) { ov.innerHTML = ''; sheet.classList.remove('on'); return; }
    var n = NETS[cur][sel], d = '';
    for (var j = 0; j < n.s.length; j += 4) d += 'M' + n.s[j] + ' ' + n.s[j + 1] + 'L' + n.s[j + 2] + ' ' + n.s[j + 3];
    var E = ends(n), ns = 'vector-effect="non-scaling-stroke"';
    ov.innerHTML = '<rect width="' + PW + '" height="' + PH + '" fill="#0b1020" opacity=".5"/>' +
      '<path d="' + d + '" stroke="#ff3b2f" stroke-width="14" opacity=".3" fill="none" stroke-linecap="round" ' + ns + '/>' +
      '<path d="' + d + '" stroke="#ff5a3c" stroke-width="5" fill="none" stroke-linecap="round" ' + ns + '/>' +
      '<path class="flowp" d="' + d + '" stroke="#fff" stroke-width="2.2" stroke-dasharray="8 20" fill="none" stroke-linecap="round" ' + ns + '/>' +
      E.map(function (e) { return '<circle cx="' + e[0] + '" cy="' + e[1] + '" r="5" fill="#38d6ff" stroke="#fff" stroke-width="2" ' + ns + '><animate attributeName="r" values="4;7;4" dur="1.2s" repeatCount="indefinite"/></circle>'; }).join('');
    var nm = netName(n), labs = good(n.lab).filter(function (x) { return x !== nm; });
    var chip = function (x) { return '<span class="chip"><code>' + esc(x) + '</code></span>'; };
    var h = '<div class="nm"><i></i><b>' + esc(nm || 'سلك') + '</b><span class="pg" style="margin-right:auto">صفحة ' + cur + '</span><button type="button" class="view ghost" id="selclr">مسح</button></div>';
    if (labs.length) h += '<div class="row"><span>أسماء ثانية</span>' + labs.map(chip).join('') + '</div>';
    if (n.pin) h += '<div class="row"><span>الأطراف</span>' + n.pin.slice(0, 14).map(chip).join('') + '</div>';
    if (n.cmp) h += '<div class="row"><span>قريب من</span>' + n.cmp.slice(0, 10).map(chip).join('') + '</div>';
    if (n.ref) h += '<div class="row"><span>يكمل</span>' + n.ref.map(function (r) { return '<button type="button" class="view" data-jump="' + r[0] + '|' + r[1] + '">' + EYE + 'ص ' + r[0] + ' · عمود ' + r[1] + '</button>'; }).join('') + '</div>';
    else if (E.length) h += '<div class="row"><span>النهايات</span>النقاط الزرقاء هي نهايات السلك بهاي الصفحة</div>';
    h += '<div class="row"><button type="button" class="view" id="circBtn">⚡ تتبّع الدائرة كاملة</button><span style="font-size:12px">من البداية للنهاية، عبر القطع والصفحات</span></div>';
    sheet.innerHTML = h; sheet.classList.add('on');
  }
  /* ---------- full circuit tracing: through components and across pages ---------- */
  var CIRC = null, TR = null, showMates = true;
  function makeTracer() {
    var by = {}, links = [], T = window.SC_TEMPLATE;
    TR = null; if (!D || !window.Tracer) return;
    D.pages.forEach(function (x) { var k = (x.en || '').trim(); if (k && !(k in by)) by[k] = x.n; });
    ((T && T.links) || []).forEach(function (l) { var a = by[l[0]], b = by[l[3]]; if (a && b && NETS[a] && NETS[b]) links.push([a, l[1], l[2], b, l[4], l[5]]); });
    TR = Tracer.create(NETS, { width: PW, links: links, cuts: ((T && T.cuts) || []).filter(function (c) { return by[c[0]]; }).map(function (c) { return [by[c[0]], c[1], c[2]]; }) });
  }
  function buildCircuit(p, i) { var c = TR.circuit(p, i); c.mates = TR.plugMates(c.nets); return c; }
  function drawCircuit() {
    var L = NETS[cur], set = CIRC.nets[cur], ns = 'vector-effect="non-scaling-stroke"', dMain = '', dOther = '', E = [];
    Object.keys(set).forEach(function (k) {
      var n = L[+k], d = '';
      for (var j = 0; j < n.s.length; j += 4) d += 'M' + n.s[j] + ' ' + n.s[j + 1] + 'L' + n.s[j + 2] + ' ' + n.s[j + 3];
      if (CIRC.start[0] === cur && CIRC.start[1] === +k) dMain += d; else dOther += d;
      E = E.concat(ends(n));
    });
    var hd = (CIRC.hops[cur] || []).map(function (h) { return 'M' + h[0] + ' ' + h[1] + 'L' + h[2] + ' ' + h[3]; }).join('');
    var all = dMain + dOther, dMate = '', mates = Object.keys(CIRC.mates[cur] || {}), mn = [];
    if (showMates) mates.forEach(function (k) { var m = L[+k].s; for (var j = 0; j < m.length; j += 4) dMate += 'M' + m[j] + ' ' + m[j + 1] + 'L' + m[j + 2] + ' ' + m[j + 3]; });
    mates.forEach(function (k) { var x = netName(L[+k]); if (x && mn.indexOf(x) < 0) mn.push(x); });
    ov.innerHTML = '<rect width="' + PW + '" height="' + PH + '" fill="#0b1020" opacity=".55"/>' +
      (dMate ? '<path class="mate" d="' + dMate + '" stroke="#c79bff" stroke-width="3" opacity=".9" fill="none" stroke-linecap="round" ' + ns + '/>' : '') +
      '<path d="' + all + '" stroke="#ff3b2f" stroke-width="13" opacity=".25" fill="none" stroke-linecap="round" ' + ns + '/>' +
      '<path d="' + dOther + '" stroke="#ffb547" stroke-width="4" fill="none" stroke-linecap="round" ' + ns + '/>' +
      '<path d="' + dMain + '" stroke="#ff5a3c" stroke-width="5" fill="none" stroke-linecap="round" ' + ns + '/>' +
      (hd ? '<path d="' + hd + '" stroke="#2fe08f" stroke-width="4" stroke-dasharray="3 4" fill="none" ' + ns + '/>' : '') +
      '<path class="flowp" d="' + all + '" stroke="#fff" stroke-width="2" stroke-dasharray="8 20" fill="none" stroke-linecap="round" ' + ns + '/>' +
      E.map(function (e) { return '<circle cx="' + e[0] + '" cy="' + e[1] + '" r="3.5" fill="#38d6ff" stroke="#fff" stroke-width="1.5" ' + ns + '/>'; }).join('');
    var start = NETS[CIRC.start[0]][CIRC.start[1]], nm = netName(start);
    var here = Object.keys(set).length, tot = CIRC.order.length;
    var h = '<div class="nm"><i style="background:#ffb547;box-shadow:0 0 10px #ffb547"></i><b>⚡ ' + esc(nm || 'دائرة') + '</b><span class="pg" style="margin-right:auto">' + tot + ' سلك · ' + CIRC.pages.length + ' صفحة</span><button type="button" class="view ghost" id="selclr">مسح</button></div>';
    h += '<div class="row"><span>الصفحات</span>' + CIRC.pages.map(function (p) {
      var c = Object.keys(CIRC.nets[p]).length;
      return '<button type="button" class="view' + (p === cur ? '' : ' ghost') + '" data-cpage="' + p + '">ص ' + p + ' · ' + c + '</button>';
    }).join('') + '</div>';
    if (CIRC.cmp.length) h += '<div class="row"><span>تمر على</span>' + CIRC.cmp.slice(0, 24).map(function (x) { return '<span class="chip"><code>' + esc(x) + '</code></span>'; }).join('') + '</div>';
    if (CIRC.rails.length) h += '<div class="row"><span>توصل إلى</span>' + CIRC.rails.map(function (x) { return '<span class="chip"><code>' + esc(x) + '</code></span>'; }).join('') + '</div>';
    if (mates.length) h += '<div class="row"><span>نفس الفيشة</span><button type="button" class="view' + (showMates ? '' : ' ghost') + '" id="mateBtn">' + (showMates ? 'إخفاء' : 'إظهار') + ' ' + mates.length + ' سلك</button>' + mn.slice(0, 14).map(function (x) { return '<span class="chip"><code>' + esc(x) + '</code></span>'; }).join('') + '</div>';
    h += '<div class="row"><button type="button" class="view ghost" id="oneBtn">هذا السلك بس</button></div>';
    h += '<div class="row" style="font-size:12px"><span></span><span><b style="color:#ff5a3c">أحمر</b> السلك اللي اخترته · <b style="color:#ffb547">برتقالي</b> باقي الدائرة · <b style="color:#2fe08f">أخضر متقطع</b> العبور خلال قطعة (كونتاكت، فيوز، فيشة، ملف)' + (mates.length ? ' · <b style="color:#c79bff">بنفسجي</b> أسلاك ثانية بنفس الفيشة، مو موصولة بالدائرة' : '') +
      (CIRC.capped ? ' · الدائرة كبيرة، تم عرض أول 400 سلك' : '') + '. خطوط التغذية العامة (PE، 0V، 24V) يوصلها ويوقف عندها، لأنها تربط كل المخطط. الكونتاكت المفتوح ينحسب طريق، والتتبّع آلي فطابقه ويه المخطط.</span></div>';
    sheet.innerHTML = h; sheet.classList.add('on');
    sheet.scrollTop = 0;
    if (here === 0) toast('ماكو أجزاء من الدائرة بهاي الصفحة');
  }
  function circBBox(p) {
    var b = [1e9, 1e9, -1e9, -1e9];
    Object.keys(CIRC.nets[p]).forEach(function (k) { var x = NETS[p][+k].b; b = [Math.min(b[0], x[0]), Math.min(b[1], x[1]), Math.max(b[2], x[2]), Math.max(b[3], x[3])]; });
    return b;
  }
  function focusCirc(p) {
    var b = circBBox(p), k = kx(), W = st.clientWidth, H = st.clientHeight;
    var bw = Math.max(60, b[2] - b[0]) * k, bh = Math.max(60, b[3] - b[1]) * k;
    var s = Math.max(S.fit, Math.min(S.fit * 3, Math.min(W * .9 / bw, H * .8 / bh)));
    focus((b[0] + b[2]) / 2 / PW, (b[1] + b[3]) / 2 / PH, s / S.fit, true);
  }
  function startCircuit() {
    if (sel == null) return;
    CIRC = buildCircuit(cur, sel); drawSel(); focusCirc(cur);
    toast('الدائرة: ' + CIRC.order.length + ' سلك على ' + CIRC.pages.length + ' صفحة');
  }

  function focusNet(i) {
    var n = NETS[cur][i], b = n.b, k = kx(), W = st.clientWidth, H = st.clientHeight;
    var bw = Math.max(40, b[2] - b[0]) * k, bh = Math.max(40, b[3] - b[1]) * k;
    var s = Math.max(S.fit, Math.min(S.fit * 4, Math.min(W * .85 / bw, H * .75 / bh)));
    focus((b[0] + b[2]) / 2 / PW, (b[1] + b[3]) / 2 / PH, s / S.fit, true);
  }
  function pickNet(p, names, from) {
    var L = NETS[p] || [], best = -1, bs = 0;
    L.forEach(function (n, i) {
      var g = good(n.lab), sc = 0;
      names.forEach(function (x) { if (g.indexOf(x) >= 0) sc += 3; });
      if (n.ref && n.ref.some(function (r) { return r[0] === from; })) sc += 1;
      if (sc > bs) { bs = sc; best = i; }
    });
    return bs >= 3 ? best : -1;
  }
  function jump(p, col) {
    var n = NETS[cur][sel], names = good(n.lab), from = cur;
    if (!PT[p]) { toast('الصفحة ' + p + ' مو مرفقة كصورة'); return; }
    openP(p, null, null, null, function () {
      var i = pickNet(p, names, from);
      if (i >= 0) { sel = i; CIRC = null; drawSel(); focusNet(i); }
      else { focus(COLX[col - 1] / PW, .5, 1.8, true); toast('فتحت العمود ' + col + '. اضغط على السلك حتى تتبّعه'); }
    });
  }
  function openNet(p, i) { openP(p, null, null, null, function () { sel = i; CIRC = TR ? buildCircuit(p, i) : null; drawSel(); focusNet(i); }); }

  /* gestures: pointer events, with touch fallback for old browsers */
  var pts = {}, npts = 0, last = null, lastTap = 0, down = null;
  function pdown(id, x, y) {
    if (!pts[id]) npts++;
    pts[id] = { x: x, y: y }; last = null;
    if (npts === 1) down = { x: x, y: y, t: Date.now(), multi: false }; else if (down) down.multi = true;
    var now = Date.now();
    if (npts === 1 && now - lastTap < 300) { var r = st.getBoundingClientRect(); if (S.s > S.fit * 1.2) fit(); else zoomAt(2.5, x - r.left, y - r.top); }
    lastTap = now;
  }
  function pmove(id, x, y) {
    var p = pts[id]; if (!p) return; var r = st.getBoundingClientRect();
    if (npts === 1) { S.x += x - p.x; S.y += y - p.y; clamp(); apply(); }
    pts[id] = { x: x, y: y };
    if (npts === 2) {
      var v = Object.keys(pts).map(function (k) { return pts[k]; }), a = v[0], b = v[1];
      var d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      if (last) { S.x += mx - last.mx; S.y += my - last.my; zoomAt(d / last.d, mx, my); }
      last = { d: d, mx: mx, my: my };
    }
  }
  function pup(id, x, y, cancel) {
    if (pts[id]) { delete pts[id]; npts--; } last = null;
    if (!cancel && down && !down.multi && npts === 0 && Math.hypot(x - down.x, y - down.y) < 8 && Date.now() - down.t < 500 && tracing) {
      var r = st.getBoundingClientRect(); hit(x - r.left, y - r.top);
    }
    if (npts === 0) down = null;
  }
  if (window.PointerEvent) {
    st.addEventListener('pointerdown', function (e) { try { st.setPointerCapture(e.pointerId); } catch (x) {} pdown(e.pointerId, e.clientX, e.clientY); });
    st.addEventListener('pointermove', function (e) { pmove(e.pointerId, e.clientX, e.clientY); });
    st.addEventListener('pointerup', function (e) { pup(e.pointerId, e.clientX, e.clientY, false); });
    st.addEventListener('pointercancel', function (e) { pup(e.pointerId, e.clientX, e.clientY, true); });
  } else {
    var each = function (e, fn) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; fn(t.identifier, t.clientX, t.clientY); } };
    st.addEventListener('touchstart', function (e) { each(e, pdown); }, { passive: false });
    st.addEventListener('touchmove', function (e) { each(e, pmove); }, { passive: false });
    st.addEventListener('touchend', function (e) { each(e, function (i, x, y) { pup(i, x, y, false); }); }, { passive: false });
    st.addEventListener('touchcancel', function (e) { each(e, function (i, x, y) { pup(i, x, y, true); }); }, { passive: false });
    st.addEventListener('mousedown', function (e) { pdown('m', e.clientX, e.clientY); });
    window.addEventListener('mousemove', function (e) { pmove('m', e.clientX, e.clientY); });
    window.addEventListener('mouseup', function (e) { pup('m', e.clientX, e.clientY, false); });
  }
  st.addEventListener('wheel', function (e) { e.preventDefault(); var r = st.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  window.addEventListener('resize', function () { if (vw.classList.contains('on')) fit(); });
  document.addEventListener('keydown', function (e) {
    if (!vw.classList.contains('on')) return;
    if (e.key === 'Escape') closeV(); if (e.key === 'ArrowLeft') step(1); if (e.key === 'ArrowRight') step(-1);
  });

  /* ---------------- one click handler for everything ---------------- */
  document.addEventListener('click', function (e) {
    var t = e.target, b;
    if ((b = t.closest('#tabs button'))) { showTab(b.getAttribute('data-s')); return; }
    if ((b = t.closest('[data-jump]'))) { var a = b.getAttribute('data-jump').split('|').map(Number); jump(a[0], a[1]); return; }
    if ((b = t.closest('[data-tr]'))) { var c = b.getAttribute('data-tr').split('|').map(Number); openNet(c[0], c[1]); return; }
    if ((b = t.closest('[data-p]'))) {
      var fx = b.getAttribute('data-fx');
      openP(+b.getAttribute('data-p'), fx != null ? +fx : null, +b.getAttribute('data-fy'), +b.getAttribute('data-z')); return;
    }
    if ((b = t.closest('.led'))) { ledClick(b); return; }
    if ((b = t.closest('[data-sug]'))) { $('tq').value = b.getAttribute('data-sug'); renderTrace($('tq').value); return; }
    if ((b = t.closest('.node-h'))) { b.closest('.node').classList.toggle('open'); return; }
    if (t.closest('#selclr')) { sel = null; CIRC = null; drawSel(); return; }
    if (t.closest('#oneBtn')) { var o1 = CIRC && CIRC.start; if (!o1) return; var one = function () { sel = o1[1]; CIRC = null; drawSel(); focusNet(sel); }; if (o1[0] === cur) one(); else openP(o1[0], null, null, null, one); return; }
    if (t.closest('#mateBtn')) { showMates = !showMates; var y0 = sheet.scrollTop; drawSel(); sheet.scrollTop = y0; return; }
    if (t.closest('#circBtn')) { startCircuit(); return; }
    if ((b = t.closest('[data-cpage]'))) { var cp = +b.getAttribute('data-cpage'); if (cp === cur) { focusCirc(cp); return; } openP(cp, null, null, null, function () { drawSel(); focusCirc(cp); }); return; }
    if (t.closest('#vclose')) { closeV(); return; }
    if (t.closest('#vnext')) { step(1); return; }
    if (t.closest('#vprev')) { step(-1); return; }
    if (t.closest('#zin')) { zoomAt(1.5, st.clientWidth / 2, st.clientHeight / 2); return; }
    if (t.closest('#zout')) { zoomAt(1 / 1.5, st.clientWidth / 2, st.clientHeight / 2); return; }
    if (t.closest('#zfit')) { fit(); return; }
    if (t.closest('#vtrace')) { tracing = !tracing; $('vtrace').classList.toggle('act', tracing); if (!tracing) { sel = null; drawSel(); } toast(tracing ? 'التتبّع مفعّل: اضغط على أي خط' : 'التتبّع مطفي'); return; }
    if (t.closest('#addBtn')) { $('addFile').click(); return; }
    if (t.closest('#adminBtn')) { showTab('admin'); return; }
  });
  $('mapq').addEventListener('input', function () {
    var q = this.value.trim().toLowerCase();
    qsa('.pitem', $('plist')).forEach(function (x) { x.style.display = x.getAttribute('data-k').indexOf(q) >= 0 ? '' : 'none'; });
  });
  $('dq').addEventListener('input', function () { renderDict(this.value); });
  $('tq').addEventListener('input', function () { renderTrace(this.value); });

  function usePack(p) {
    D = p || null; PT = {}; NETS = {}; TR = null; CIRC = null;
    if (D) {
      D.pages.forEach(function (x) { PT[x.n] = x; });
      NETS = D.nets || {};
      PW = D.pageSize ? D.pageSize[0] : 1190.55; PH = D.pageSize ? D.pageSize[1] : 841.89;
      COLX = D.cols || [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return PW * (0.0487 + (i + 0.5) * 0.1185); });
      try { localStorage.setItem('sg-cur', D.id); } catch (e) {}
      makeTracer();
    }
    buildIndex(); renderAll();
  }

  /* ---------------- Supabase: login, approval, diagrams ---------------- */
  var GICON = '<svg viewBox="0 0 24 24" style="width:16px;height:16px"><path fill="#fff" stroke="none" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3zM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22zM6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14zM12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9z"/></svg>';
  var SB = null, USER = null, ME = null, ROWS = [], MROWS = [], FROWS = [], M = null;
  try { if (window.supabase && window.CFG) SB = window.supabase.createClient(CFG.url, CFG.key); } catch (e) { SB = null; }

  function gate() {
    /* what the start tab shows above the general guide */
    var h = '';
    if (!SB) return '<div class="card warn"><h3>ما متصل بالسيرفر</h3>تأكد من الإنترنت وحدّث الصفحة. المخططات اللي فتحتها قبل تبقى تشتغل من ذاكرة الجهاز.</div>';
    if (!USER) return '<div class="card empty"><div class="big">🔐</div><h3>المخططات محمية</h3><p class="sub">سجّل دخول بحساب Gmail، وبعد ما يوافق المدير على طلبك تطلعلك المخططات.</p><button type="button" class="view" id="gLogin2">' + GICON + 'دخول بـ Google</button></div>';
    if (!ME || ME.status === 'pending') return '<div class="card warn"><h3>⏳ طلبك وصل للمدير</h3>سجلت دخول باسم <code>' + esc(USER.email) + '</code>. أول ما يوافق المدير تطلعلك المخططات. حدّث الصفحة بعدين.</div>';
    if (ME.status === 'rejected') return '<div class="card warn"><h3>ما عندك صلاحية</h3>المدير ما وافق على هذا الحساب. إذا تعتقد هذا غلط، تواصل وياه.</div>';
    if (!ROWS.length) h += '<div class="card"><h3>ماكو مخططات بعد</h3>' + (ME.is_admin ? 'اضغط «⬆ رفع مخطط» واختار ملف الـ PDF مال المخطط، والموقع يجهّزه تلقائياً.' : 'المدير بعده ما رفع أي مخطط.') + '</div>';
    return h;
  }

  function adminPanel() {
    if (!ME || !ME.is_admin) return Promise.resolve('');
    return SB.from('profiles').select('id,email,name,status,created_at').order('created_at', { ascending: false }).then(function (r) {
      var L = (r.data || []).filter(function (u) { return u.id !== ME.id; });
      var pend = L.filter(function (u) { return u.status === 'pending'; }), rest = L.filter(function (u) { return u.status !== 'pending'; });
      var row = function (u, btns) { return '<div class="pcard"><div class="tx"><b>' + esc(u.name || u.email) + '</b><small>' + esc(u.email) + '</small></div>' + btns + '</div>'; };
      var h = '<h2>لوحة المدير</h2><p class="sub">طلبات الدخول، والمستخدمين، والمخططات اللي على السيرفر.</p><div class="card hl"><h3>طلبات الدخول (' + pend.length + ')</h3>' +
        (pend.length ? pend.map(function (u) { return row(u, '<button type="button" class="view" data-approve="' + u.id + '">موافقة</button><button type="button" class="view ghost" data-reject="' + u.id + '">رفض</button>'); }).join('') : '<p class="sub" style="margin:0">ماكو طلبات جديدة.</p>') + '</div>';
      if (rest.length) h += '<div class="card"><h3>المستخدمين</h3>' + rest.map(function (u) {
        return row(u, u.status === 'approved' ? '<span class="chip" style="color:var(--grn)">مسموح</span><button type="button" class="view ghost" data-reject="' + u.id + '">سحب</button>' : '<span class="chip">مرفوض</span><button type="button" class="view ghost" data-approve="' + u.id + '">موافقة</button>');
      }).join('') + '</div>';
      var ALLR = ROWS.concat(MROWS, FROWS);
      if (ALLR.length) h += '<div class="card"><h3>الملفات على السيرفر</h3>' + ALLR.map(function (d) {
        return row({ name: (d.kind === 'mech' ? '🏗️ ' : d.kind === 'faults' ? '🛠️ ' : '⚡ ') + d.title, email: d.id + ' · ' + new Date(d.updated_at).toLocaleDateString('ar-IQ') }, '<button type="button" class="view ghost" data-deldiag="' + esc(d.id) + '">حذف</button>');
      }).join('') + '<p class="sub" style="margin:6px 0 0">لتحديث مخطط، ارفع حزمته من جديد بنفس الـ id.</p></div>';
      return h;
    });
  }
  function refreshStart() {
    renderStart();
    adminPanel().then(function (h) {
      $('admin').innerHTML = h;
      var n = qsa('[data-approve]', $('admin')).filter(function (b) { return b.closest('.hl'); }).length;
      $('adminBtn').innerHTML = 'لوحة المدير' + (n ? '<span class="n">' + n + '</span>' : '');
    });
  }

  function loadMe() {
    if (!SB) return Promise.resolve();
    return SB.auth.getSession().then(function (r) {
      USER = r.data && r.data.session ? r.data.session.user : null; ME = null;
      if (!USER) return;
      var get = function () { return SB.from('profiles').select('*').eq('id', USER.id).maybeSingle(); };
      return get().then(function (p) {
        if (p.data) { ME = p.data; return; }
        return new Promise(function (ok) { setTimeout(ok, 800); }).then(get).then(function (p2) { ME = p2.data; });
      });
    }).catch(function () {});
  }
  function loadRows() {
    ROWS = []; MROWS = []; FROWS = [];
    if (!SB || !ME || ME.status !== 'approved') return Promise.resolve();
    return SB.from('diagrams').select('id,title,subtitle,path,updated_at,kind').order('title').then(function (r) {
      var all = r.data || []; all.forEach(function (d) { titles[d.id] = d.title; });
      ROWS = all.filter(function (d) { return d.kind !== 'mech' && d.kind !== 'faults'; }); FROWS = all.filter(function (d) { return d.kind === 'faults'; }); MROWS = all.filter(function (d) { return d.kind === 'mech'; });
    });
  }
  function openDiagram(id) {
    var row = ROWS.filter(function (r) { return r.id === id; })[0];
    if (!row) { usePack(null); return Promise.resolve(); }
    return getPack(id).then(function (cached) {
      if (cached && cached._updated === row.updated_at) { usePack(cached); return; }
      setLoading(true, 'جاري تنزيل المخطط…');
      return SB.storage.from('packs').download(row.path).then(function (r) {
        if (r.error) throw r.error;
        return r.data.text();
      }).then(function (txt) {
        var p = validate(JSON.parse(txt)); p._updated = row.updated_at;
        return putPack(p).catch(function () {}).then(function () { usePack(p); });
      }).catch(function (e) {
        if (cached) { usePack(cached); return; }
        toastMain('ما گدرت أنزّل المخطط: ' + (e && e.message ? e.message : ''));
      }).then(function () { setLoading(false); });
    });
  }
  /* ---------- الأعطال: أعطال المخطط / الأعطال العامة ---------- */
  var fMode = null;
  try { fMode = localStorage.getItem('sg-fmode'); } catch (e) {}
  function renderFMode() {
    var hasDiag = !!(D && D.faults && D.faults.length);
    var mode = fMode || (hasDiag ? 'diag' : 'gen');
    qsa('#fseg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-fmode') === mode); });
    $('fsegDiag').textContent = D ? D.title : 'ما مختار مخطط';
    $('fmDiag').classList.toggle('hidden', mode !== 'diag');
    $('fmGen').classList.toggle('hidden', mode !== 'gen');
    $('fdBody').classList.toggle('hidden', !D);
    if (D && !hasDiag) $('faults').innerHTML = '<div class="card"><p class="sub" style="margin:0">هذا المخطط ما بيه أعطال جاهزة. شوف «الأعطال العامة».</p></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fmode]'); if (!b) return;
    fMode = b.getAttribute('data-fmode'); try { localStorage.setItem('sg-fmode', fMode); } catch (x) {}
    renderFMode();
  });

  /* ---------- قائمة الأعطال العامة (رمز، عطل، سبب، حل) ---------- */
  var FC = [], fcQ = '', fcEdit = null;
  function loadFC() {
    FC = [];
    if (!SB || !ME || ME.status !== 'approved') return Promise.resolve();
    return SB.from('fault_codes').select('id,code,title,cause,solution,updated_at').order('code').then(function (r) { FC = r.data || []; });
  }
  /* كتاب الأعطال: أقسام ← أسماء الأعطال ← صفحة العطل */
  var FB = null, FBX = {}, fbAr = false, fbV = { v: 'home' }, fbScroll = {};
  var GAR = { 'Travel Control': 'التحكم بالحركة', 'Variodyn E': 'نظام Variodyn E', 'Door Control': 'التحكم بالباب', 'Varidor70 Door Drive': 'محرك الباب Varidor70', 'Lift': 'المصعد', 'MC PVF': 'التحكم بالمحرك PVF', 'MC PVEC': 'التحكم بالمحرك PVEC', 'Magnetek': 'Magnetek', 'Varidor35 Door Drive': 'محرك الباب Varidor35', 'IO': 'المداخل والمخارج', 'CPU': 'المعالج', 'LON': 'شبكة LON', 'BIO2': 'BIO2', 'CAN': 'شبكة CAN', 'VF': 'مغيّر التردد VF', 'Travel Control Ext': 'التحكم بالحركة (إضافي)', 'Load Measurement': 'قياس الحمل', 'MOSIS': 'نظام MOSIS', 'SALSIS': 'نظام SALSIS', 'Drive Ext': 'المحرك (إضافي)', 'VarioDSW TC MC Master': 'VarioDSW', 'Remote Monitoring': 'المراقبة عن بعد', 'Remote Alarm': 'الإنذار عن بعد', 'Status': 'رسائل الحالة' };
  try { fbAr = localStorage.getItem('sg-fbar') === '1'; } catch (e) {}
  function hasAr() { return !!(FB && FB.faults.some(function (f) { return f.ar; })); }
  function arOn() { return fbAr && hasAr(); }
  function trBtn() { return hasAr() ? '<button type="button" class="view' + (fbAr ? ' ghost' : '') + '" data-fbtr="1">🌐 ' + (fbAr ? 'English' : 'ترجمة للعربي') + '</button>' : ''; }
  function setBook(p) {
    FB = p; FBX = {}; if (!p) return;
    p.faults.forEach(function (f, i) {
      f.i = i; FBX[f.code] = f;
      f.g = p.groups.filter(function (g) { return +f.code >= g.from && +f.code <= g.to; })[0] || null;
      f.q = [f.title, f.desc, f.extra, f.source, (f.acts || []).map(function (a) { return a.join(' '); }).join(' '), f.ar ? [f.ar.t, f.ar.desc, f.ar.extra].join(' ') + ' ' + (f.ar.acts || []).map(function (a) { return a.join(' '); }).join(' ') : ''].join(' ').toLowerCase();
    });
  }
  function loadBook() {
    var row = FROWS[0]; if (!row) { setBook(null); return Promise.resolve(); }
    return getPack(row.id).catch(function () {}).then(function (c) {
      if (c && c._updated === row.updated_at) { setBook(c); return; }
      return SB.storage.from('packs').download(row.path).then(function (r) { if (r.error) throw r.error; return r.data.text(); }).then(function (t) {
        var p = validate(JSON.parse(t)); p._updated = row.updated_at;
        return putPack(p).catch(function () {}).then(function () { setBook(p); });
      }).catch(function (e) { setBook(c || null); if (!c) toastMain('ما گدرت أنزّل قائمة الأعطال: ' + (e && e.message ? e.message : '')); });
    });
  }
  function fbKey(v) { return v.v + ':' + (v.k === undefined ? '' : v.k); }
  function fbGo(v) {
    fbScroll[fbKey(fbV)] = window.pageYOffset;
    v.d = (fbV.d || 0) + 1; fbV = v;
    try { history.pushState({ fb: v }, ''); } catch (e) {}
    renderFC(); window.scrollTo(0, 0);
  }
  function fbBack() {
    if (fbV.d && history.state && history.state.fb) { history.back(); return; }
    var f = fbV.v === 'code' && FBX[fbV.k]; fbV = f && f.g ? { v: 'group', k: f.g.from } : { v: 'home' }; renderFC(); window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', function (e) {
    fbV = e.state && e.state.fb ? e.state.fb : { v: 'home' }; renderFC();
    if ($('fault').classList.contains('on')) window.scrollTo(0, fbScroll[fbKey(fbV)] || 0);
  });
  function fbRow(f) {
    return '<button type="button" class="frow" data-fb="' + f.code + '"><span class="cd">' + f.code + '</span><span class="tx">' + (arOn() && f.ar && f.ar.t ? '<b class="ar">' + bdi(esc(f.ar.t)) + '</b><small dir="ltr" class="arsub">' + esc(f.title) + '</small>' : '<b dir="ltr">' + esc(f.title) + '</b><small dir="ltr">' + esc((f.desc || f.extra || '').split('\n')[0]) + '</small>') + '</span><i>‹</i></button>';
  }
  function fcCard(f, open) {
    return '<details class="fcode"' + (open ? ' open' : '') + '><summary><span class="cd">' + esc(f.code) + '</span><b>' + esc(f.title) + '</b></summary><div class="in">' +
      (f.cause ? '<div class="lbl">سبب العطل</div><div class="txt cause">' + esc(f.cause) + '</div>' : '') +
      (f.solution ? '<div class="lbl">طريقة الحل</div><div class="txt sol">' + esc(f.solution) + '</div>' : '') +
      (ME && ME.is_admin ? '<div style="display:flex;gap:6px;margin-top:10px"><button type="button" class="view ghost" data-fcedit="' + f.id + '">تعديل</button><button type="button" class="view ghost" data-fcdel="' + f.id + '">حذف</button></div>' : '') +
      '</div></details>';
  }
  function fbFind(q) {
    var num = /^\d+$/.test(q) ? +q : null, out = [];
    FB.faults.forEach(function (f) {
      var t = f.title.toLowerCase(), s = 0, at = f.ar && f.ar.t || '';
      if (num !== null && +f.code === num) s = 100;
      else if (num !== null && f.code.indexOf(q) >= 0) s = 60;
      else if (t === q) s = 90; else if (t.indexOf(q) === 0) s = 70; else if (t.indexOf(q) >= 0 || at.indexOf(q) >= 0) s = 50;
      else if (q.length > 1 && f.q.indexOf(q) >= 0) s = 20;
      if (s) out.push([s, f]);
    });
    return out.sort(function (a, b) { return b[0] - a[0] || a[1].i - b[1].i; }).map(function (x) { return x[1]; });
  }
  /* النص العربي: كل رمز إنكليزي ينعزل حتى ما تتخربط الأقواس والأرقام */
  function bdi(h) {
    h = h.replace(/^((?:- )?(?:0?x)?[0-9A-Fa-f]+ ?\( ?(?:hex|dec)[^)\n]*\)?(?: ?\/ ?\(?[0-9]+\)? ?(?:\(dec\))?)?|x?[0-9A-F]+ Hex ?\(\d+ Dec\))(?=[ :=])/gm, '<bdi dir="ltr">$1</bdi>');
    return h.split(/(<[^>]*>|&[a-z#0-9]+;)/).map(function (x, i) {
      return i % 2 ? x : x.replace(/[A-Za-z0-9_#~+\-][\w#~+\-.\/:=*%'°\[\]]*(?:(?: ?\/ ?| ?)\([\w#.\/ \-]+\)|(?: [\/=+\-]+)? (?=[A-Za-z0-9#])[\w#~+\-.\/:=*%'°\[\]]+)*/g, function (m) {
        var e = /[:.=\-\/+']*$/.exec(m)[0], b = m.slice(0, m.length - e.length); return /[A-Za-z0-9]/.test(b) ? '<bdi dir="ltr">' + b + '</bdi>' + e : m;
      });
    }).join('');
  }
  function fbArT(v) { return bdi(fbTxt(v)); }
  function fbTxt(t) {
    return esc(t).replace(/General Information/g, FB.info ? '<button type="button" class="lk" data-fbinfo="1">General Information</button>' : 'General Information')
      .replace(/\b((?:error|message|event)s?(?: message| id)?s?:?\s+#?)(\d{4})\b/gi, function (m, a, c) { return FBX[c] ? a + '<button type="button" class="lk" data-fb="' + c + '">' + c + '</button>' : m; })
      .replace(/المعلومات العامة/g, function (m) { return FB.info ? '<button type="button" class="lk" data-fbinfo="1">' + m + '</button>' : m; })
      .replace(/((?:خطأ|الخطأ|الأخطاء|رسالة|الرسالة|الحدث|التحذير)(?: CPU)?(?: رقم)?:? #?)(\d{4})(?!\d)/g, function (m, a, c) { return FBX[c] ? a + '<button type="button" class="lk" data-fb="' + c + '">' + c + '</button>' : m; });
  }
  function fbSec(t, en, v, ar) {
    if (!v) return '';
    var x = ar ? '<div class="txt" dir="rtl">' + fbArT(ar) + '</div><details class="orig"><summary>النص الأصلي بالإنكليزي</summary><div class="txt en" dir="ltr">' + fbTxt(v) + '</div></details>' : '<div class="txt en" dir="ltr">' + fbTxt(v) + '</div>';
    return '<div class="card fsec"><h3>' + t + ' <small dir="ltr">' + en + '</small></h3>' + x + '</div>';
  }
  function fbDetail(f) {
    var T = arOn() ? f.ar || {} : null, A = T && T.acts, g = f.g, h = '<div class="fhead"><span class="cd">' + f.code + '</span>' + (T && T.t ? '<h3>' + bdi(esc(T.t)) + '</h3><small dir="ltr">' + esc(f.title) + '</small> · ' : '<h3 dir="ltr">' + esc(f.title) + '</h3>') + (g ? '<small>' + esc(GAR[g.t] || g.t) + '</small>' : '') + '</div>';
    var descH = fbSec('شنو يعني هذا العطل', 'Description', f.desc || f.summary, T && T.desc), full = T && (T.desc || !f.desc);
    if (!T || full) h += descH;
    if (f.acts && f.acts.length) h += '<div class="card fsec"><h3>الأسباب والإجراءات <small dir="ltr">Causes and Actions</small></h3>' + (A || f.acts).map(function (a, i) {
      var c = A ? 'txt' : 'txt en', d = A ? 'rtl' : 'ltr', tx = A ? fbArT : fbTxt;
      return '<div class="fact"><span class="n">' + (i + 1) + '</span><div>' + (a[0] ? '<div class="lbl">السبب المحتمل</div><div class="' + c + ' cause" dir="' + d + '">' + tx(a[0]) + '</div>' : '') +
        (a[1] ? '<div class="lbl">الإجراء</div><div class="' + c + ' sol" dir="' + d + '">' + tx(a[1]) + '</div>' : '') + '</div></div>';
    }).join('') + '</div>';
    else h += '<div class="card fsec"><p class="sub" style="margin:0">' + (f.page ? 'الملف الأصلي ما كاتب أسباب أو إجراءات لهذا الرمز.' : 'هذا الرمز مذكور بالفهرس بس، وصفحة تفاصيله ناقصة من الملف الأصلي.') + '</p></div>';
    if (T && !full) h += '<p class="sub" style="margin:14px 0 4px">الترجمة الكاملة للوصف موجودة بملف الأعطال الجديد. ارفعه من هنا حتى تطلع.</p>' + descH;
    h += fbSec('معلومات إضافية', 'Extra Info', f.extra, T && T.extra) + fbSec('معلومات أكثر', 'Further Information', f.further, T && T.further) + fbSec('المصدر', 'Source ID', f.source, T && T.source);
    if (T) h += '<p class="sub" style="margin:14px 0 4px">الترجمة للمساعدة، والنص الإنكليزي هو المرجع.</p>';
    var L = FB.faults, p = L[f.i - 1], n = L[f.i + 1];
    h += '<div class="fnav">' + (p ? '<button type="button" class="view ghost" data-fbr="' + p.code + '">السابق <span dir="ltr">' + p.code + '</span></button>' : '<span></span>') + (n ? '<button type="button" class="view ghost" data-fbr="' + n.code + '">التالي <span dir="ltr">' + n.code + '</span></button>' : '') + '</div>';
    return h + '<p class="sub" style="font-size:12.5px">' + (f.page ? 'المصدر: صفحة ' + f.page + ' من ملف الأعطال. ' : '') + 'الإجراءات للفنيين المخوّلين، وحسب تعليمات السلامة.</p>';
  }
  function fbList() {
    var admin = ME && ME.is_admin, q = fcQ.trim().toLowerCase(), h = '';
    var mine = FC.filter(function (f) { return !q || [f.code, f.title, f.cause, f.solution].join(' ').toLowerCase().indexOf(q) >= 0; });
    if (q) {
      var L = FB ? fbFind(q) : [];
      if (!L.length && !mine.length) return '<p class="sub">ماكو عطل يطابق البحث.</p>';
      return mine.map(function (f) { return fcCard(f, mine.length <= 3); }).join('') + (FB ? '<p class="sub">' + L.length + ' نتيجة' + (L.length > 80 ? '، هاي أول 80. زيد كلمة حتى تضيق.' : '') + '</p>' : '') + L.slice(0, 80).map(fbRow).join('');
    }
    if (mine.length) h += '<h3 class="fgt">أعطال ضافها المدير</h3>' + mine.map(function (f) { return fcCard(f); }).join('');
    if (FB) {
      h += '<h3 class="fgt">أقسام الأعطال (' + FB.faults.length + ' رمز)</h3><div class="fgrid">' + FB.groups.map(function (g) {
        var n = FB.faults.filter(function (f) { return f.g === g; }).length; if (!n) return '';
        return '<button type="button" class="fgrp" data-fbg="' + g.from + '"><span class="rg" dir="ltr">' + g.from + ' – ' + g.to + '</span><b>' + esc(GAR[g.t] || g.t) + '</b><small dir="ltr">' + esc(g.t) + '</small><em>' + n + ' عطل</em></button>';
      }).join('') + '</div>';
    } else h += '<div class="card"><p class="sub" style="margin:0">' + (admin ? 'قائمة الأعطال بعدها ما مرفوعة. اضغط «⬆ رفع ملف الأعطال» واختار الملف، والموقع يقرا كل الرموز لوحده.' : mine.length ? 'قائمة الأعطال الكاملة بعدها ما مرفوعة.' : 'المدير بعده ما ضاف أعطال.') + '</p></div>';
    return h;
  }
  function renderFC() {
    var box = $('fcBox'), admin = ME && ME.is_admin;
    if (!SB || !ME || ME.status !== 'approved') { box.innerHTML = ''; return; }
    var back = '<button type="button" class="view ghost fback" data-fbback="1">→ رجوع</button>', f, g;
    $('fcIntro').classList.toggle('hidden', !!FB && fbV.v !== 'home');
    if (FB && fbV.v === 'code' && (f = FBX[fbV.k])) { box.innerHTML = '<div class="fbtop">' + back + trBtn() + '</div>' + fbDetail(f); return; }
    if (FB && fbV.v === 'info') { box.innerHTML = back + '<div class="card fsec">' + (arOn() && FB.infoAr ? '<h3>المعلومات العامة</h3><div class="txt" dir="rtl">' + bdi(esc(FB.infoAr)) + '</div>' : '<h3 dir="ltr">General Information</h3><div class="txt en" dir="ltr">' + esc(FB.info || '') + '</div>') + '</div>'; return; }
    if (FB && fbV.v === 'group' && (g = FB.groups.filter(function (x) { return x.from === fbV.k; })[0])) {
      var L = FB.faults.filter(function (x) { return x.g === g; });
      box.innerHTML = '<div class="fbtop">' + back + trBtn() + '</div><h3 class="fgt">' + esc(GAR[g.t] || g.t) + ' <small dir="ltr">' + g.from + ' – ' + g.to + '</small></h3>' + L.map(fbRow).join(''); return;
    }
    box.innerHTML = '<div class="search"><input id="fcq" type="search" placeholder="رمز العطل أو اسمه، مثل 8 أو SB_Fault" value="' + esc(fcQ) + '"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></div>' +
      (hasAr() ? '<div class="fcbar">' + trBtn() + '</div>' : '') +
      (admin ? '<div class="fcbar"><button type="button" class="view" id="fcAdd">＋ إضافة عطل</button><button type="button" class="view ghost" id="fbUp">⬆ ' + (FB ? 'تحديث ملف الأعطال' : 'رفع ملف الأعطال') + '</button></div>' : '') + '<div id="fcList">' + fbList() + '</div>';
    $('fcq').addEventListener('input', function () { fcQ = this.value; $('fcList').innerHTML = fbList(); });
  }
  document.addEventListener('click', function (e) {
    var t = e.target, b;
    if (t.closest('[data-fbtr]')) { fbAr = !fbAr; try { localStorage.setItem('sg-fbar', fbAr ? '1' : '0'); } catch (x) {} var y = window.pageYOffset; renderFC(); window.scrollTo(0, y); }
    else if (t.closest('[data-fbback]')) fbBack();
    else if ((b = t.closest('[data-fbg]'))) fbGo({ v: 'group', k: +b.getAttribute('data-fbg') });
    else if ((b = t.closest('[data-fb]'))) fbGo({ v: 'code', k: b.getAttribute('data-fb') });
    else if ((b = t.closest('[data-fbr]'))) { fbV = { v: 'code', k: b.getAttribute('data-fbr'), d: fbV.d }; try { history.replaceState({ fb: fbV }, ''); } catch (x) {} renderFC(); window.scrollTo(0, 0); }
    else if (t.closest('[data-fbinfo]')) fbGo({ v: 'info' });
    else if (t.closest('#fbUp')) $('fbFile').click();
  });
  $('fbFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f) return;
    if (/\.json$/i.test(f.name) || f.type === 'application/json') {
      setLoading(true, 'جاري قراءة الملف…');
      f.text().then(function (t) { var p = validate(JSON.parse(t)); if (p.kind !== 'faults') throw new Error('هذا الملف مو قائمة أعطال'); if (FROWS.length) p.id = FROWS[0].id; return uploadPack(p); })
        .catch(function (e) { setLoading(false); toastMain('ما گدرت أقرا الملف: ' + (e && e.message ? e.message : e)); });
      return;
    }
    setLoading(true, 'جاري التعرف على الملف…');
    isFaultBook(f).then(function (y) { if (y) return convertBook(f); setLoading(false); toastMain('هذا الملف مو قائمة أعطال (Error Help).'); })
      .catch(function (e) { setLoading(false); toastMain('ما گدرت أقرا الملف: ' + (e && e.message ? e.message : e)); });
  });
  function openFC(f) {
    fcEdit = f ? f.id : null;
    $('fcHead').textContent = f ? 'تعديل العطل' : 'إضافة عطل';
    $('fcCode').value = f ? f.code : ''; $('fcTitle').value = f ? f.title : '';
    $('fcCause').value = f ? (f.cause || '') : ''; $('fcSol').value = f ? (f.solution || '') : '';
    $('fcModal').classList.add('on'); setTimeout(function () { $('fcCode').focus(); }, 50);
  }
  function saveFC() {
    var row = { code: $('fcCode').value.trim(), title: $('fcTitle').value.trim(), cause: $('fcCause').value.trim(), solution: $('fcSol').value.trim(), updated_at: new Date().toISOString() };
    if (!row.code || !row.title) { toastMain('اكتب رمز العطل واسم العطل على الأقل.'); return; }
    var op = fcEdit ? SB.from('fault_codes').update(row).eq('id', fcEdit) : SB.from('fault_codes').insert(Object.assign(row, { created_by: USER.id }));
    op.then(function (r) {
      if (r.error) { toastMain('ما گدرت أحفظ: ' + r.error.message); return; }
      $('fcModal').classList.remove('on'); return loadFC().then(renderFC);
    });
  }
  document.addEventListener('click', function (e) {
    var t = e.target, b;
    if (t.closest('#fcAdd')) { openFC(null); return; }
    if (t.closest('#fcCancel')) { $('fcModal').classList.remove('on'); return; }
    if (t.closest('#fcSave')) { saveFC(); return; }
    if ((b = t.closest('[data-fcedit]'))) { var id = +b.getAttribute('data-fcedit'); openFC(FC.filter(function (f) { return f.id === id; })[0]); return; }
    if ((b = t.closest('[data-fcdel]'))) {
      var did = +b.getAttribute('data-fcdel'), f = FC.filter(function (x) { return x.id === did; })[0];
      if (f && confirm('تحذف العطل «' + f.code + ' – ' + f.title + '»؟')) SB.from('fault_codes').delete().eq('id', did).then(function () { return loadFC().then(renderFC); });
    }
  });

  /* ---------- خطوات التركيب الكهربائي ---------- */
  var INS = {}, insOpen = null;
  try { INS = JSON.parse(localStorage.getItem('sg-inst') || '{}') || {}; } catch (e) { INS = {}; }
  function insCount() { var n = 0, d = 0; GUIDE.elecSteps.forEach(function (g, i) { g.s.forEach(function (x, j) { n++; if (INS[i + '.' + j]) d++; }); }); return Math.round(d / n * 100); }
  function renderInst() {
    var pc = insCount();
    if (insOpen === null) { insOpen = 0; GUIDE.elecSteps.some(function (g, i) { insOpen = i; return !g.s.every(function (x, j) { return INS[i + '.' + j]; }); }); }
    $('instBox').innerHTML = '<div class="card"><div class="ipc"><b>' + pc + '%</b><span>من التركيب الكهربائي</span>' + (pc ? '<button type="button" class="view ghost" id="insReset">ابدي من جديد</button>' : '') + '</div><div class="ibar"><i style="width:' + pc + '%"></i></div></div>' +
      GUIDE.elecSteps.map(function (g, i) {
        var d = g.s.filter(function (x, j) { return INS[i + '.' + j]; }).length;
        var pg = D ? g.p.map(function (t) { var x = D.pages.filter(function (y) { return y.title === t; })[0]; return x ? vbtn(x.n, x.title) : ''; }).join('') : '';
        return '<details class="mstep" data-ins="' + i + '"' + (i === insOpen ? ' open' : '') + '><summary><span style="font-size:20px">' + g.i + '</span><span style="flex:1">' + (i + 1) + '. ' + esc(g.t) + '</span><span class="icnt' + (d === g.s.length ? ' ok' : '') + '">' + d + '/' + g.s.length + '</span></summary><div class="iin"><div class="ian" data-ian="' + i + '"></div>' +
          g.s.map(function (x, j) { return '<label class="ick"><input type="checkbox" data-ick="' + i + '.' + j + '"' + (INS[i + '.' + j] ? ' checked' : '') + '><span>' + x + '</span></label>'; }).join('') +
          (pg ? '<div class="ipg">' + pg + '</div>' : '') + '</div></details>';
      }).join('');
    if (insOpen >= 0) plMount(insOpen); if (PL.play) plGo(true);
  }
  /* فيديو وصور كل مرحلة: رسم متحرك على canvas، خطوة بخطوة */
  var PL = { i: -1, j: 0, u: 0, play: false, raf: 0, last: 0 };
  function plMount(i) {
    var el = document.querySelector('[data-ian="' + i + '"]'), g = GUIDE.elecSteps[i]; if (!el || !window.InstAnim || el.firstChild) return;
    if (PL.i !== i) { PL.i = i; PL.j = 0; PL.u = .93; PL.play = false; }
    el.innerHTML = '<div class="iav"><canvas width="720" height="500" data-ipl="toggle"></canvas><button type="button" class="iapl" data-ipl="toggle" aria-label="تشغيل">▶</button></div><div class="iabar"><i></i></div><p class="iacap"></p>' +
      '<div class="iact"><button type="button" class="view ghost" data-ipl="prev">السابقة</button><button type="button" class="view" data-ipl="toggle2">▶ شغّل الفيديو</button><button type="button" class="view ghost" data-ipl="next">التالية</button><button type="button" class="view ghost" data-ipl="save">⬇ صورة</button></div>' +
      '<div class="iath">' + g.s.map(function (x, j) { return '<button type="button" data-ipj="' + j + '" aria-label="خطوة ' + (j + 1) + '"><canvas width="216" height="150"></canvas><b>' + (j + 1) + '</b></button>'; }).join('') + '</div>';
    var paint = function () { qsa('.iath canvas', el).forEach(function (c, j) { InstAnim.draw(c.getContext('2d'), 216, i, j, .93, 5); }); plDraw(); };
    paint(); if (document.fonts && document.fonts.load) document.fonts.load('700 14px Cairo', 'سلام').then(paint).catch(function () {});
  }
  function plEl() { return document.querySelector('[data-ian="' + PL.i + '"]'); }
  function plDraw() {
    var el = plEl(), g = GUIDE.elecSteps[PL.i]; if (!el || !el.firstChild) return;
    InstAnim.draw($q('.iav canvas', el).getContext('2d'), 720, PL.i, PL.j, PL.u, InstAnim.dur(g.s[PL.j]));
    $q('.iabar i', el).style.width = (PL.j + PL.u) / g.s.length * 100 + '%';
    if (el._k !== PL.j + '|' + PL.play) { el._k = PL.j + '|' + PL.play; $q('.iacap', el).innerHTML = '<b>' + (PL.j + 1) + '/' + g.s.length + '</b> ' + g.s[PL.j]; $q('.iapl', el).style.display = PL.play ? 'none' : ''; $q('[data-ipl="toggle2"]', el).textContent = PL.play ? '⏸ وقّف' : '▶ شغّل الفيديو'; qsa('.iath button', el).forEach(function (b, j) { b.classList.toggle('on', j === PL.j); }); }
  }
  function $q(s, el) { return el.querySelector(s); }
  function plGo(on) { PL.play = on; cancelAnimationFrame(PL.raf); PL.last = 0; if (on) PL.raf = requestAnimationFrame(plTick); plDraw(); }
  function plTick(t) {
    var el = plEl(), g = GUIDE.elecSteps[PL.i]; if (!PL.play || !el || !el.offsetParent) { PL.play = false; plDraw(); return; }
    if (PL.last) PL.u += Math.min(100, t - PL.last) / 1000 / InstAnim.dur(g.s[PL.j]); PL.last = t;
    if (PL.u >= 1) { if (PL.j < g.s.length - 1) { PL.j++; PL.u = 0; } else { PL.u = 1; PL.play = false; } }
    plDraw(); if (PL.play) PL.raf = requestAnimationFrame(plTick);
  }
  function plSave() {
    var c = document.createElement('canvas'), i = PL.i, j = PL.j; c.width = 1080; c.height = 1350;
    InstAnim.frame(c.getContext('2d'), 1080, i, j, .93, GUIDE.elecSteps[i], null, 5);
    c.toBlob(function (b) {
      var n = 'install-' + (i + 1) + '-' + (j + 1) + '.png', f; try { f = new File([b], n, { type: 'image/png' }); } catch (e) {}
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }, 'image/png');
  }
  $('instBox').addEventListener('toggle', function (e) { var d = e.target; if (d.open && d.hasAttribute('data-ins')) { var i = +d.getAttribute('data-ins'); if (PL.i !== i && PL.play) plGo(false); if (PL.i !== i) { var o = plEl(); if (o) { o.innerHTML = ''; o._k = ''; } } plMount(i); } }, true);
  $('instBox').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ipl],[data-ipj]'), box = b && b.closest('[data-ian]'); if (!b) return;
    var n = GUIDE.elecSteps[+box.getAttribute('data-ian')].s.length, a = b.getAttribute('data-ipl');
    if (PL.i !== +box.getAttribute('data-ian')) { plGo(false); PL.i = +box.getAttribute('data-ian'); PL.j = 0; PL.u = 0; }
    if (a === 'save') { plSave(); return; }
    if (a === 'prev' || a === 'next') { PL.j = Math.max(0, Math.min(n - 1, PL.j + (a === 'next' ? 1 : -1))); PL.u = PL.play ? 0 : .93; plGo(PL.play); return; }
    if (b.hasAttribute('data-ipj')) { PL.j = +b.getAttribute('data-ipj'); PL.u = 0; plGo(true); return; }
    if (!PL.play) { if (PL.u >= .9) { if (PL.u >= 1 && PL.j === n - 1) PL.j = 0; PL.u = 0; } plGo(true); } else plGo(false);
  });
  function insSave() { try { localStorage.setItem('sg-inst', JSON.stringify(INS)); } catch (e) {} }
  $('instBox').addEventListener('change', function (e) {
    var k = e.target.getAttribute('data-ick'); if (!k) return;
    if (e.target.checked) INS[k] = 1; else delete INS[k];
    insOpen = +k.split('.')[0]; insSave(); renderInst();
  });
  $('instBox').addEventListener('click', function (e) {
    if (e.target.closest('#insReset') && confirm('تمسح كل العلامات وتبدي من 0%؟')) { INS = {}; insOpen = 0; insSave(); renderInst(); }
  });

  /* ---------- المخطط الميكانيكي ---------- */
  function loadMech(id) {
    var row = MROWS.filter(function (r) { return r.id === id; })[0]; if (!row) { M = null; return Promise.resolve(); }
    return getPack(id).then(function (c) {
      if (c && c._updated === row.updated_at) { M = c; return; }
      setLoading(true, 'جاري تنزيل المخطط الميكانيكي…');
      return SB.storage.from('packs').download(row.path).then(function (r) { if (r.error) throw r.error; return r.data.text(); })
        .then(function (txt) { var p = validate(JSON.parse(txt)); p._updated = row.updated_at; M = p; return putPack(p).catch(function () {}); })
        .catch(function (e) { if (c) M = c; else toastMain('ما گدرت أنزّل المخطط الميكانيكي: ' + (e && e.message ? e.message : '')); })
        .then(function () { setLoading(false); });
    });
  }
  var mLift = 0;
  function uniqVals(arr) { var o = []; arr.forEach(function (v) { if (v != null && v !== '' && o.indexOf(v) < 0) o.push(v); }); return o; }
  function mechVals() {
    var mm = M.mech || {}, V = {}, L = mm.lifts || [], dims = mm.dims || {}, ex = mm.extra || {};
    Object.keys(dims).forEach(function (k) { V[k] = dims[k].join(' / ') + ' mm'; });
    GUIDE.mechData.forEach(function (d) { var u = uniqVals(L.map(function (l) { return l[d[0]]; })); if (u.length) V[d[0]] = u.join(' / '); });
    ['rail', 'roping', 'buffer', 'governor'].forEach(function (k) { if (ex[k]) V[k] = ex[k]; });
    if (ex.hooks) V.hooks = uniqVals(ex.hooks).join(' / ');
    if (ex.levels) { V.levelFirst = '+' + ex.levels[0]; V.levelLast = '+' + ex.levels[ex.levels.length - 1]; }
    return V;
  }
  function fillT(s, V) {
    return esc(s).replace(/\{(\w+)\}/g, function (_, k) { return '<span class="v">' + esc(V[k] || '—') + '</span>'; });
  }
  function renderMech() {
    var box = $('mechBox'); if (!box) return;
    if (!SB || !ME || ME.status !== 'approved') { box.innerHTML = gate() || ''; return; }
    var admin = ME.is_admin, h = '';
    if (M) h += '<div class="mhead"><span class="ic">🏗️</span><div><b>' + esc(M.title) + '</b><small>' + esc(M.subtitle || 'مخطط تركيب ميكانيكي') + ' · ' + M.pages.length + ' لوحات</small></div></div>';
    if (!MROWS.length) { box.innerHTML = '<div class="card"><p class="sub" style="margin:0">' + (admin ? 'ماكو مخطط ميكانيكي بعد. اضغط «⬆ رفع مخطط» واختار ملف الـ PDF، والموقع يتعرف عليه إنه ميكانيكي.' : 'المدير بعده ما رفع مخطط ميكانيكي.') + '</p></div>'; return; }
    if (MROWS.length > 1 || !M) h += '<p class="sub" style="margin:4px 0">المخططات الميكانيكية:</p>' + MROWS.map(function (r) {
      var on = M && M.id === r.id;
      return '<button type="button" class="pcard diag' + (on ? ' on' : '') + '" data-mdiag="' + esc(r.id) + '" style="width:100%;font:inherit;color:inherit;text-align:right;cursor:pointer"><span style="font-size:26px">🏗️</span><span class="tx"><b>' + esc(r.title) + '</b><small>' + esc(r.subtitle || '') + '</small></span>' + (on ? '<span class="chip" style="color:var(--grn)">مفتوح</span>' : '<span class="view">فتح</span>') + '</button>';
    }).join('');
    if (!M) { box.innerHTML = h; return; }
    var mm = M.mech || {}, L = mm.lifts || [], V = mechVals(), dims = mm.dims || {};
    if (L.length) {
      if (mLift >= L.length) mLift = 0;
      var lf = L[mLift];
      h += '<h2>بيانات المصاعد</h2><p class="sub">من جدول «DATA SHEET» بالمخطط.</p>';
      if (L.length > 1) h += '<div class="ltabs">' + L.map(function (l, i) { return '<button type="button" data-mlift="' + i + '" class="' + (i === mLift ? 'on' : '') + '">مصعد ' + esc(l.name) + '</button>'; }).join('') + '</div>';
      h += '<div class="spec">' + GUIDE.mechData.filter(function (d) { return lf[d[0]]; }).map(function (d) {
        return '<div><small>' + esc(d[1]) + '</small><b>' + esc(lf[d[0]]) + (d[2] ? ' <span style="font-size:11px;color:var(--mut)">' + esc(d[2]) + '</span>' : '') + '</b></div>';
      }).join('') + '</div>';
    }
    var ex = mm.extra || {};
    var chips = [['نسبة التعليق', ex.roping], ['المصدات', ex.buffer], ['الگفرنر', ex.governor], ['السكك', ex.rail]].filter(function (c) { return c[1]; });
    if (chips.length) h += '<div class="spec">' + chips.map(function (c) { return '<div><small>' + c[0] + '</small><b>' + esc(c[1]) + '</b></div>'; }).join('') + '</div>';
    var codes = Object.keys(GUIDE.mechDims).filter(function (k) { return dims[k]; });
    if (codes.length) h += '<h2>القياسات المهمة</h2><p class="sub">كل رمز بالمخطط، ومعناه، وقيمته، وشنو يفيدك بالشغل. إذا أكو أكثر من قيمة، فهي لمصاعد مختلفة.</p><div class="card mdim" style="padding:6px 12px"><table>' +
      codes.map(function (k) { return '<tr><td><code>' + k + '</code></td><td><b>' + esc(GUIDE.mechDims[k][0]) + '</b><small>' + esc(GUIDE.mechDims[k][1]) + '</small></td><td>' + esc(dims[k].join(' / ')) + '</td></tr>'; }).join('') + '</table></div>';
    if (ex.levels) h += '<div class="card"><h3>مستويات الطوابق (FFL)</h3><div class="chips">' + ex.levels.map(function (l, i) { return '<span class="chip">' + i + ' · <code>+' + esc(l) + '</code></span>'; }).join('') + '</div></div>';
    h += '<h2>شنو يستفيد منه فني الميكانيك</h2><p class="sub">خطوات الشغل بالترتيب، والأرقام مأخوذة من المخطط نفسه.</p>' +
      GUIDE.mechSteps.map(function (s, i) { return '<details class="mstep"' + (i === 0 ? ' open' : '') + '><summary><span style="font-size:20px">' + s[0] + '</span>' + esc(s[1]) + '</summary><ul>' + s[2].map(function (x) { return '<li>' + fillT(x, V) + '</li>'; }).join('') + '</ul></details>'; }).join('');
    h += '<h2>لوحات المخطط</h2><div class="plist">' + M.pages.map(function (p) {
      return '<button type="button" class="pitem" data-mp="' + p.n + '"><img loading="lazy" src="' + p.thumb + '" alt=""><div><span class="n">لوحة ' + p.n + '</span><b>' + esc(p.title) + '</b><small>' + esc(p.desc || '') + '</small></div></button>';
    }).join('') + '</div>';
    h += '<div class="card warn" style="margin-top:14px"><h3>تنبيه</h3>القيم مستخرجة آلياً من نص المخطط. قبل أي قص أو تركيب، طابق الرقم ويه اللوحة نفسها.</div>';
    box.innerHTML = h;
  }
  var STASH = null;
  function openMechPage(n) {
    if (!STASH) STASH = { D: D, PT: PT, NETS: NETS, PW: PW, PH: PH, COLX: COLX, TR: TR };
    D = M; PT = {}; M.pages.forEach(function (x) { PT[x.n] = x; }); NETS = {}; TR = null;
    PW = M.pageSize ? M.pageSize[0] : 842; PH = M.pageSize ? M.pageSize[1] : 595;
    openP(n); $('hint').textContent = 'قرّب بإصبعين · اسحب للتحريك · نقرتين للتكبير';
  }
  document.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-mdiag]'))) { var id = b.getAttribute('data-mdiag'); try { localStorage.setItem('sg-mech', id); } catch (x) {} mLift = 0; loadMech(id).then(function () { renderMech(); renderPages(); }); return; }
    if ((b = e.target.closest('[data-mlift]'))) { mLift = +b.getAttribute('data-mlift'); renderMech(); return; }
    if ((b = e.target.closest('[data-mp]'))) { openMechPage(+b.getAttribute('data-mp')); return; }
  });

  function boot() {
    return loadMe().then(loadRows).then(loadFC).then(function () {
      renderAcct();
      var want = null; try { want = localStorage.getItem('sg-cur'); } catch (e) {}
      if (!ROWS.some(function (r) { return r.id === want; })) want = ROWS.length ? ROWS[0].id : null;
      if (want) return openDiagram(want);
      if (!SB || (!USER)) {
        /* offline / not reachable: still allow diagrams cached on this device for a previously approved user */
        return listPacks().then(function (ids) {
          if (SB && !USER) { usePack(null); return; }
          if (!ids.length) { usePack(null); return; }
          return Promise.all(ids.map(getPack)).then(function (ps) {
            usePack(ps.filter(function (p) { return p && p.pages && p.kind !== 'mech' && p.kind !== 'faults'; })[0] || null);
          });
        });
      }
      usePack(null);
    }).then(function () {
      var wm = null; try { wm = localStorage.getItem('sg-mech'); } catch (e) {}
      if (!MROWS.some(function (r) { return r.id === wm; })) wm = MROWS.length ? MROWS[0].id : null;
      return wm ? loadMech(wm) : (M = null);
    }).then(loadBook).then(function () { renderSelector(); refreshStart(); renderFC(); renderMech(); renderPages(); renderInst(); });
  }
  function validate(p) {
    if (!p || p.format !== 'schindler-guide-pack' || !p.id || !(p.pages || (p.kind === 'faults' && p.faults))) throw new Error('هذا الملف مو حزمة مخطط صالحة. سوّيه بأداة build_pack.py');
    if (!/^[A-Za-z0-9_\-]+$/.test(p.id)) throw new Error('الـ id لازم يكون حروف إنكليزية وأرقام بس');
    return p;
  }

  /* admin: upload a pack */
  /* admin: upload a PDF (converted here in the browser) or a ready pack (.json) */
  var KINDS = { elec: 1, mech: 1, faults: 1 };
  function uploadPack(p) {
    var path = p.id + '.json', blob = new Blob([JSON.stringify(p)], { type: 'application/json' });
    setLoading(true, (p.kind === 'faults' ? 'جاري رفع قائمة الأعطال… (' : 'جاري رفع المخطط للسيرفر… (') + (blob.size / 1048576).toFixed(1) + ' MB)');
    return SB.storage.from('packs').upload(path, blob, { upsert: true, contentType: 'application/json' }).then(function (r) {
      if (r.error) throw r.error;
      return SB.from('diagrams').upsert({ id: p.id, kind: KINDS[p.kind] ? p.kind : 'elec', title: p.title, subtitle: p.subtitle || '', path: path, size: blob.size, updated_at: new Date().toISOString(), uploaded_by: USER.id });
    }).then(function (r) {
      if (r.error) throw r.error;
      try { if (p.kind === 'faults') { fMode = 'gen'; localStorage.setItem('sg-fmode', 'gen'); } else localStorage.setItem(p.kind === 'mech' ? 'sg-mech' : 'sg-cur', p.id); } catch (e) {}
      return delPack(p.id).catch(function () {});
    }).then(function () { setLoading(false); D = null; M = null; return boot(); }).then(function () { if (p.kind === 'faults') renderFMode(); showTab(p.kind === 'mech' ? 'mech' : p.kind === 'faults' ? 'fault' : 'start'); })
      .catch(function (e) { setLoading(false); toastMain('ما گدرت أرفع المخطط: ' + (e && e.message ? e.message : e)); });
  }
  function loadScript(src) {
    return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad(new Error('ما گدرت أحمّل ' + src)); }; document.head.appendChild(s); });
  }
  var pendingPdf = null;
  function openUpModal(file) {
    pendingPdf = file;
    var base = file.name.replace(/\.pdf$/i, '').replace(/[_\-]+/g, ' ').trim();
    $('upTitle').value = /[\u0600-\u06FF]/.test(base) ? base : '';
    $('upSub').value = '';
    $('upTarget').innerHTML = '<option value="">مخطط جديد</option>' + ROWS.concat(MROWS).map(function (r) { return '<option value="' + esc(r.id) + '">استبدال: ' + esc(r.title) + '</option>'; }).join('');
    $('upFile').textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB';
    $('upModal').classList.add('on');
  }
  $('upTarget').addEventListener('change', function () {
    var r = ROWS.concat(MROWS).filter(function (x) { return x.id === this.value; }, this)[0];
    if (r) { $('upTitle').value = r.title; $('upSub').value = r.subtitle || ''; }
  });
  function pdfReady() {
    return (window.pdfjsLib ? Promise.resolve() : loadScript('assets/pdf.min.js?v=202612190021')).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/pdf.worker.min.js?v=202612190021';
    });
  }
  /* هل الملف كتاب أعطال (Error Help)؟ نعرفه من أول صفحة */
  function isFaultBook(f) {
    var doc = null;
    return pdfReady().then(function () { return f.arrayBuffer(); }).then(function (buf) { return window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise; })
      .then(function (d) { doc = d; return d.getPage(1); }).then(function (pg) { return pg.getTextContent(); })
      .then(function (t) { if (doc.destroy) doc.destroy(); return FaultBook.isBook(t.items.map(function (i) { return i.str; }).join(' ')); });
  }
  function convertBook(f) {
    setLoading(true, 'جاري قراءة ملف الأعطال…');
    return pdfReady().then(function () { return f.arrayBuffer(); }).then(function (buf) {
      return FaultBook.convert(window.pdfjsLib, new Uint8Array(buf), { id: FROWS.length ? FROWS[0].id : 'error-help', title: 'قائمة الأعطال العامة', subtitle: 'Schindler Error Help' },
        function (n, N) { setLoading(true, 'جاري قراءة الأعطال: صفحة ' + n + ' من ' + N + '…'); });
    }).then(function (p) {
      if (!p.faults.length) throw new Error('ما لگيت أعطال بهذا الملف');
      p.faults.forEach(function (f) { var o = FBX[f.code]; if (o && o.ar && o.title === f.title && JSON.stringify(o.acts) === JSON.stringify(f.acts)) f.ar = o.ar; });
      if (FB.infoAr && !p.infoAr && p.info === FB.info) p.infoAr = FB.infoAr;
      return uploadPack(p);
    }).catch(function (e) { setLoading(false); toastMain('ما گدرت أقرا ملف الأعطال: ' + (e && e.message ? e.message : e)); });
  }
  function convertPdf() {
    var f = pendingPdf, title = $('upTitle').value.trim() || ('مخطط ' + new Date().toLocaleDateString('ar-IQ')), target = $('upTarget').value;
    var id = target || ('d' + Date.now().toString(36));
    $('upModal').classList.remove('on');
    setLoading(true, 'جاري تجهيز قارئ PDF…');
    pdfReady().then(function () {
      return f.arrayBuffer();
    }).then(function (buf) {
      return PdfPack.convert(window.pdfjsLib, new Uint8Array(buf), { id: id, title: title, subtitle: $('upSub').value.trim(), render: true, template: window.SC_TEMPLATE, kind: $('upKind').value },
        function (n, N) { setLoading(true, 'جاري قراءة المخطط: صفحة ' + n + ' من ' + N + '…'); });
    }).then(function (p) {
      if (!p.pages.length) throw new Error('ما لگيت صفحات بيها رسم بهذا الملف');
      return uploadPack(p);
    }).catch(function (e) { setLoading(false); toastMain('ما گدرت أقرا ملف الـ PDF: ' + (e && e.message ? e.message : e)); });
  }
  $('addFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = ''; if (!f) return;
    if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
      setLoading(true, 'جاري التعرف على الملف…');
      isFaultBook(f).catch(function () { return false; }).then(function (y) { setLoading(false); if (y) convertBook(f); else openUpModal(f); });
      return;
    }
    setLoading(true, 'جاري قراءة الملف…');
    f.text().then(function (txt) { return uploadPack(validate(JSON.parse(txt))); })
      .catch(function (e) { setLoading(false); toastMain('هذا الملف مو مخطط PDF ولا حزمة صالحة: ' + (e && e.message ? e.message : e)); });
  });
  document.addEventListener('click', function (e) {
    var dg = e.target.closest('[data-diag]');
    if (dg) { var id = dg.getAttribute('data-diag'); try { localStorage.setItem('sg-cur', id); } catch (x) {} openDiagram(id).then(function () { renderSelector(); refreshStart(); window.scrollTo(0, 0); }); return; }
    if (e.target.closest('#upGo')) convertPdf();
    else if (e.target.closest('#upCancel')) { $('upModal').classList.remove('on'); pendingPdf = null; }
  });
  $('dsel').addEventListener('change', function () {
    var v = this.value; try { localStorage.setItem('sg-cur', v); } catch (e) {}
    openDiagram(v).then(function () { renderSelector(); refreshStart(); });
  });
  document.addEventListener('click', function (e) {
    var t = e.target, b;
    if (t.closest('#gLogin') || t.closest('#gLogin2')) {
      SB.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }).then(function (r) { if (r.error) toastMain(r.error.message); });
      return;
    }
    if (t.closest('#logout')) { SB.auth.signOut().then(function () { return listPacks(); }).then(function (ids) { return Promise.all((ids || []).map(delPack)); }).then(function () { D = null; return boot(); }); return; }
    if ((b = t.closest('[data-approve]')) || (b = t.closest('[data-reject]'))) {
      var ok = b.hasAttribute('data-approve'), id = b.getAttribute(ok ? 'data-approve' : 'data-reject');
      SB.from('profiles').update({ status: ok ? 'approved' : 'rejected' }).eq('id', id).then(function (r) { if (r.error) toastMain(r.error.message); refreshStart(); });
      return;
    }
    if ((b = t.closest('[data-deldiag]'))) {
      var did = b.getAttribute('data-deldiag');
      if (!confirm('تحذف «' + (titles[did] || did) + '» من السيرفر؟ محد راح يگدر يشوفه بعدها.')) return;
      var row = ROWS.concat(MROWS, FROWS).filter(function (r) { return r.id === did; })[0];
      SB.storage.from('packs').remove([row ? row.path : did + '.json']).then(function () { return SB.from('diagrams').delete().eq('id', did); })
        .then(function () { return delPack(did); }).then(function () { D = null; return boot(); });
    }
  });
  if (SB) SB.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { if (ev === 'SIGNED_OUT') D = null; boot(); } });

  dbOpen().then(boot).catch(function () { usePack(null); renderAcct(); });
})();
