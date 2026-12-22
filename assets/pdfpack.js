/* يحوّل ملف PDF لمخطط إلى «حزمة مخطط» داخل المتصفح: صور الصفحات، العناوين، ومسارات الأسلاك للتتبّع.
   يعتمد على pdf.js (نسخة 3.x). يشتغل بالمتصفح، وبـ Node للاختبار. */
(function (root) {
  'use strict';

  /* ---------- 1) قراءة الرسم (خطوط ومستطيلات) من أوامر الصفحة ---------- */
  function mul(m, n) { return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; }
  function ap(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }

  function readDrawings(ops, OPS, vt) {
    /* vt: viewport transform (PDF space -> top-left page space). Returns list like PyMuPDF get_drawings:
       {stroke:[r,g,b]|null, fill:[r,g,b]|null, width, items:[['l',x0,y0,x1,y1]|['c',...]|['re',x0,y0,x1,y1]], rect:[x0,y0,x1,y1]} */
    var out = [], st = { ctm: vt.slice(), sc: [0, 0, 0], fc: [0, 0, 0], lw: 1 }, stack = [];
    var path = [], cur = null, start = null;
    var fnA = ops.fnArray, argA = ops.argsArray;
    function addPt(p) { return p; }
    function build(pops, pargs) {
      var k = 0;
      for (var i = 0; i < pops.length; i++) {
        var o = pops[i], p, q;
        if (o === OPS.moveTo) { cur = ap(st.ctm, pargs[k], pargs[k + 1]); start = cur; k += 2; }
        else if (o === OPS.lineTo) { p = ap(st.ctm, pargs[k], pargs[k + 1]); if (cur) path.push(['l', cur[0], cur[1], p[0], p[1]]); cur = p; k += 2; }
        else if (o === OPS.curveTo) { p = ap(st.ctm, pargs[k + 4], pargs[k + 5]); if (cur) path.push(['c', cur[0], cur[1], p[0], p[1]]); cur = p; k += 6; }
        else if (o === OPS.curveTo2 || o === OPS.curveTo3) { p = ap(st.ctm, pargs[k + 2], pargs[k + 3]); if (cur) path.push(['c', cur[0], cur[1], p[0], p[1]]); cur = p; k += 4; }
        else if (o === OPS.closePath) { if (cur && start && (cur[0] !== start[0] || cur[1] !== start[1])) path.push(['l', cur[0], cur[1], start[0], start[1]]); cur = start; }
        else if (o === OPS.rectangle) {
          var x = pargs[k], y = pargs[k + 1], w = pargs[k + 2], h = pargs[k + 3]; k += 4;
          var a = ap(st.ctm, x, y), b = ap(st.ctm, x + w, y), c = ap(st.ctm, x + w, y + h), d = ap(st.ctm, x, y + h);
          if (Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(b[0] - c[0]) < 1e-6 || Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(b[1] - c[1]) < 1e-6)
            path.push(['re', Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])]);
          else { path.push(['l', a[0], a[1], b[0], b[1]], ['l', b[0], b[1], c[0], c[1]], ['l', c[0], c[1], d[0], d[1]], ['l', d[0], d[1], a[0], a[1]]); }
          cur = a; start = a;
        }
      }
    }
    function emit(doStroke, doFill) {
      if (path.length) {
        var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        path.forEach(function (it) { x0 = Math.min(x0, it[1], it[3]); x1 = Math.max(x1, it[1], it[3]); y0 = Math.min(y0, it[2], it[4]); y1 = Math.max(y1, it[2], it[4]); });
        var sc = Math.sqrt(Math.abs(st.ctm[0] * st.ctm[3] - st.ctm[1] * st.ctm[2]));
        out.push({ stroke: doStroke ? st.sc.slice() : null, fill: doFill ? st.fc.slice() : null, width: st.lw * sc, items: path, rect: [x0, y0, x1, y1] });
      }
      path = []; cur = null; start = null;
    }
    for (var i = 0; i < fnA.length; i++) {
      var f = fnA[i], a = argA[i];
      switch (f) {
        case OPS.save: stack.push({ ctm: st.ctm.slice(), sc: st.sc.slice(), fc: st.fc.slice(), lw: st.lw }); break;
        case OPS.restore: if (stack.length) st = stack.pop(); break;
        case OPS.transform: st.ctm = mul(st.ctm, a); break;
        case OPS.paintFormXObjectBegin:
          stack.push({ ctm: st.ctm.slice(), sc: st.sc.slice(), fc: st.fc.slice(), lw: st.lw });
          if (a && a[0]) st.ctm = mul(st.ctm, a[0]);
          break;
        case OPS.paintFormXObjectEnd: if (stack.length) st = stack.pop(); break;
        case OPS.setLineWidth: st.lw = a[0]; break;
        case OPS.setStrokeRGBColor: st.sc = [a[0] / 255, a[1] / 255, a[2] / 255]; break;
        case OPS.setFillRGBColor: st.fc = [a[0] / 255, a[1] / 255, a[2] / 255]; break;
        case OPS.setStrokeGray: st.sc = [a[0], a[0], a[0]]; break;
        case OPS.setFillGray: st.fc = [a[0], a[0], a[0]]; break;
        case OPS.constructPath: build(a[0], a[1]); break;
        case OPS.stroke: emit(true, false); break;
        case OPS.closeStroke: if (cur && start) path.push(['l', cur[0], cur[1], start[0], start[1]]); emit(true, false); break;
        case OPS.fill: case OPS.eoFill: emit(false, true); break;
        case OPS.fillStroke: case OPS.eoFillStroke: emit(true, true); break;
        case OPS.closeFillStroke: case OPS.closeEOFillStroke: if (cur && start) path.push(['l', cur[0], cur[1], start[0], start[1]]); emit(true, true); break;
        case OPS.endPath: path = []; cur = null; start = null; break;
      }
    }
    return out;
  }

  /* ---------- 2) الكلمات ومواقعها ---------- */
  function readWords(tc, vt) {
    var W = [];
    tc.items.forEach(function (it) {
      if (!it.str || !it.str.trim()) return;
      var m = mul(vt, it.transform), len = it.str.length;
      var ux = it.transform[0], uy = it.transform[1], ul = Math.hypot(ux, uy) || 1;
      var adv = it.width / len; /* text-space advance per char along baseline (pdf units) */
      var h = it.height || ul;
      var re = /\S+/g, mt;
      while ((mt = re.exec(it.str))) {
        var s0 = mt.index * adv, s1 = (mt.index + mt[0].length) * adv;
        var dx = ux / ul, dy = uy / ul, nx = -dy, ny = dx;
        var bx = it.transform[4], by = it.transform[5];
        var pts = [[bx + dx * s0, by + dy * s0], [bx + dx * s1, by + dy * s1], [bx + dx * s0 + nx * h, by + dy * s0 + ny * h], [bx + dx * s1 + nx * h, by + dy * s1 + ny * h]].map(function (p) { return ap(vt, p[0], p[1]); });
        var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
        W.push([Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys), mt[0]]);
      }
    });
    return W;
  }

  /* ---------- 3) تجميع الخطوط بأسلاك (نفس منطق أداة Python) ---------- */
  function r2(v) { return Math.round(v * 100) / 100; }
  function isWire(col, w) {
    if (!col) return false;
    var c = col.map(r2).join(',');
    return (c === '0,0,1' || c === '0,0.71,0' || c === '1,1,0') && w > 0.03;
  }
  function pageNets(dr) {
    var segs = [], pins = [], dots = [], i, j;
    dr.forEach(function (x) {
      if (isWire(x.stroke, x.width)) {
        x.items.forEach(function (it) {
          if (it[0] === 'l') { if (Math.hypot(it[1] - it[3], it[2] - it[4]) > 0.05) segs.push([it[1], it[2], it[3], it[4]]); }
          else if (it[0] === 're') { var a = it[1], b = it[2], c = it[3], d = it[4]; segs.push([a, b, c, b], [c, b, c, d], [c, d, a, d], [a, d, a, b]); }
        });
      }
      var r = x.rect, w = r[2] - r[0], h = r[3] - r[1];
      if (x.fill && x.fill.map(r2).join(',') === '0,0,0') {
        if ((0.5 < w && w < 6 && 0.5 < h && h < 12) || (0.5 < h && h < 6 && 0.5 < w && w < 12)) pins.push(r);
      }
      if (x.fill && x.items.some(function (it) { return it[0] === 'c'; }) && 1 < w && w < 5 && 1 < h && h < 5 && Math.abs(w - h) < 1) dots.push([(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]);
    });
    var n = segs.length, P = []; for (i = 0; i < n; i++) P.push(i);
    function f(a) { while (P[a] !== a) { P[a] = P[P[a]]; a = P[a]; } return a; }
    function u(a, b) { P[f(a)] = f(b); }
    var T = 0.9, grid = {}, ends = [];
    function key(x, y) { return Math.floor(x / 3) + ',' + Math.floor(y / 3); }
    segs.forEach(function (s, i) { [[s[0], s[1]], [s[2], s[3]]].forEach(function (p) { var e = [p[0], p[1], i]; ends.push(e); (grid[key(p[0], p[1])] = grid[key(p[0], p[1])] || []).push(e); }); });
    function near(x, y, t) {
      var kx = Math.floor(x / 3), ky = Math.floor(y / 3), o = [];
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) (grid[(kx + dx) + ',' + (ky + dy)] || []).forEach(function (e) { if (Math.abs(e[0] - x) <= t && Math.abs(e[1] - y) <= t) o.push(e); });
      return o;
    }
    var dg = {}; dots.forEach(function (d) { (dg[key(d[0], d[1])] = dg[key(d[0], d[1])] || []).push(d); });
    function hasdot(x, y) {
      var kx = Math.floor(x / 3), ky = Math.floor(y / 3);
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) { var L = dg[(kx + dx) + ',' + (ky + dy)] || []; for (var q = 0; q < L.length; q++) if (Math.abs(L[q][0] - x) <= 1.6 && Math.abs(L[q][1] - y) <= 1.6) return true; }
      return false;
    }
    var sg = {};
    segs.forEach(function (s, i) {
      var x0 = Math.min(s[0], s[2]), x1 = Math.max(s[0], s[2]), y0 = Math.min(s[1], s[3]), y1 = Math.max(s[1], s[3]);
      for (var gx = Math.floor(x0 / 20); gx <= Math.floor(x1 / 20); gx++) for (var gy = Math.floor(y0 / 20); gy <= Math.floor(y1 / 20); gy++) (sg[gx + ',' + gy] = sg[gx + ',' + gy] || []).push(i);
    });
    function dist(px, py, s) {
      var ax = s[0], ay = s[1], dx = s[2] - ax, dy = s[3] - ay, L = dx * dx + dy * dy;
      var t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      return [Math.hypot(ax + t * dx - px, ay + t * dy - py), t];
    }
    function dirv(i, x, y) {
      var s = segs[i], o = Math.hypot(s[0] - x, s[1] - y) < Math.hypot(s[2] - x, s[3] - y) ? [s[2], s[3]] : [s[0], s[1]];
      var L = Math.hypot(o[0] - x, o[1] - y) || 1; return [(o[0] - x) / L, (o[1] - y) / L];
    }
    var done = {};
    ends.forEach(function (e) {
      var x = e[0], y = e[1], k = Math.round(x / T) + ',' + Math.round(y / T);
      if (done[k]) return; done[k] = 1;
      var ids = []; near(x, y, T).forEach(function (q) { if (ids.indexOf(q[2]) < 0) ids.push(q[2]); });
      var inter = (sg[Math.floor(x / 20) + ',' + Math.floor(y / 20)] || []).filter(function (j) { if (ids.indexOf(j) >= 0) return false; var d = dist(x, y, segs[j]); return d[0] <= T && d[1] > 0.02 && d[1] < 0.98; });
      var all = ids.concat(inter);
      if (hasdot(x, y)) { for (var q = 1; q < all.length; q++) u(all[0], all[q]); return; }
      var dirs = {}; ids.forEach(function (j) { dirs[j] = dirv(j, x, y); });
      var unp = ids.slice();
      ids.forEach(function (a) {
        ids.forEach(function (b) {
          if (a < b && unp.indexOf(a) >= 0 && unp.indexOf(b) >= 0 && dirs[a][0] * dirs[b][0] + dirs[a][1] * dirs[b][1] < -0.97) {
            u(a, b); unp.splice(unp.indexOf(a), 1); unp.splice(unp.indexOf(b), 1);
          }
        });
      });
      if (unp.length) all.forEach(function (j) { u(unp[0], j); });
    });
    pins.forEach(function (r) {
      var rr = [r[0] - 1.2, r[1] - 1.2, r[2] + 1.2, r[3] + 1.2];
      var hit = near((rr[0] + rr[2]) / 2, (rr[1] + rr[3]) / 2, Math.max(rr[2] - rr[0], rr[3] - rr[1])).filter(function (q) { return q[0] >= rr[0] && q[0] <= rr[2] && q[1] >= rr[1] && q[1] <= rr[3]; }).map(function (q) { return q[2]; });
      for (var q = 1; q < hit.length; q++) u(hit[0], hit[q]);
    });
    var nets = {}; for (i = 0; i < n; i++) { var rt = f(i); (nets[rt] = nets[rt] || []).push(i); }
    return { segs: segs, nets: Object.keys(nets).map(function (k) { return nets[k]; }) };
  }

  /* ---------- 4) ربط الأسماء والإحالات بالأسلاك ---------- */
  var REF = /^(?:=L\d+\+AS)?\/(\d+)\.(\d)$/, PIN = /^\*?\d+\/\d+$/, LAB = /^[A-Za-z0-9+_\-:]{2,}$/;
  function sdist(px, py, s) {
    var ax = s[0], ay = s[1], dx = s[2] - ax, dy = s[3] - ay, L = dx * dx + dy * dy;
    var t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
    return Math.hypot(ax + t * dx - px, ay + t * dy - py);
  }
  function uniq(a) { var s = {}, o = []; a.forEach(function (x) { var k = JSON.stringify(x); if (!s[k]) { s[k] = 1; o.push(x); } }); return o.sort(function (p, q) { return JSON.stringify(p) < JSON.stringify(q) ? -1 : 1; }); }
  function pageInfo(dr, words, W, H) {
    var pn0 = pageNets(dr), segs = pn0.segs, netlist = pn0.nets, seg2net = {};
    netlist.forEach(function (ids, n) { ids.forEach(function (i) { seg2net[i] = n; }); });
    var g = {};
    segs.forEach(function (s, i) {
      var x0 = Math.min(s[0], s[2]), x1 = Math.max(s[0], s[2]), y0 = Math.min(s[1], s[3]), y1 = Math.max(s[1], s[3]);
      for (var gx = Math.floor(x0 / 15); gx <= Math.floor(x1 / 15); gx++) for (var gy = Math.floor(y0 / 15); gy <= Math.floor(y1 / 15); gy++) (g[gx + ',' + gy] = g[gx + ',' + gy] || []).push(i);
    });
    var cnt = {};
    function rk(x, y) { return Math.round(x) + ',' + Math.round(y); }
    segs.forEach(function (s) { cnt[rk(s[0], s[1])] = (cnt[rk(s[0], s[1])] || 0) + 1; cnt[rk(s[2], s[3])] = (cnt[rk(s[2], s[3])] || 0) + 1; });
    var endpts = [];
    segs.forEach(function (s, i) { [[s[0], s[1]], [s[2], s[3]]].forEach(function (p) { if (cnt[rk(p[0], p[1])] === 1) endpts.push([p[0], p[1], seg2net[i]]); }); });
    var info = netlist.map(function () { return { lab: [], pin: [], ref: [], cmp: [] }; });
    var tbY = H * 0.926, tbX = W * 0.126;
    words.forEach(function (w) {
      var x0 = w[0], y0 = w[1], x1 = w[2], y1 = w[3], t = w[4].trim();
      if (!t || (y0 > tbY && x0 > tbX)) return;
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.min(x1 - x0, y1 - y0) / 2, best = -1, bd = 1e9;
      for (var gx = Math.floor(cx / 15) - 1; gx <= Math.floor(cx / 15) + 1; gx++) for (var gy = Math.floor(cy / 15) - 1; gy <= Math.floor(cy / 15) + 1; gy++)
        (g[gx + ',' + gy] || []).forEach(function (i) { var d = sdist(cx, cy, segs[i]) - half; if (d < bd) { bd = d; best = i; } });
      if (best < 0) bd = 99;
      var n = best >= 0 ? seg2net[best] : undefined, m = REF.exec(t);
      if (m || (bd >= 6 && LAB.test(t))) {
        var bn = null, be = 1e9;
        endpts.forEach(function (e) { var dx = Math.abs(e[0] - cx), dy = Math.abs(e[1] - cy); if ((dx < 6 && dy < 34) || (dy < 6 && dx < 34)) { if (dx + dy < be) { be = dx + dy; bn = e[2]; } } });
        if (bn !== null) {
          if (m) info[bn].ref.push([+m[1], +m[2]]);
          else if (!PIN.test(t) && !/^\d+$/.test(t)) info[bn].lab.push(t);
          return;
        }
        if (m || n === undefined) return;
      } else if (n === undefined) return;
      else if (PIN.test(t) && bd < 4) info[n].pin.push(t.replace(/^\*/, ''));
      else if (t.charAt(0) === '.' && t.length > 2 && bd < 14) info[n].cmp.push(t.slice(1));
      else if (bd < 3.5 && LAB.test(t) && !/^\d+$/.test(t)) info[n].lab.push(t);
    });
    var out = [];
    netlist.forEach(function (ids, n) {
      var c = [], L = 0;
      ids.forEach(function (i) { var s = segs[i]; c.push(+s[0].toFixed(1), +s[1].toFixed(1), +s[2].toFixed(1), +s[3].toFixed(1)); L += Math.hypot(s[2] - s[0], s[3] - s[1]); });
      if (L < 4) return;
      var xs = c.filter(function (_, k) { return k % 2 === 0; }), ys = c.filter(function (_, k) { return k % 2 === 1; });
      var o = { s: c, b: [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)] };
      ['lab', 'pin', 'ref', 'cmp'].forEach(function (k) { var v = uniq(info[n][k]); if (v.length) o[k] = v; });
      out.push(o);
    });
    return out;
  }

  function titleBlock(words, W, H) {
    var ws = words.filter(function (w) { return W * 0.553 < w[0] && w[0] < W * 0.765 && H * 0.932 < w[1] && w[1] < H * 0.968; });
    ws.sort(function (a, b) { return (Math.round(a[1]) - Math.round(b[1])) || (a[0] - b[0]); });
    return ws.map(function (w) { return w[4]; }).join(' ');
  }

  /* ---------- 5) قالب المحتوى العربي (عناوين، سلسلة الأمان، الأعطال) ---------- */
  function applyTemplate(pack, tpl) {
    if (!tpl) return pack;
    var byEn = {}, occ = {};
    pack.pages.slice().sort(function (a, b) { return a.n - b.n; }).forEach(function (p) {
      var k = (p.en || '') + '#' + (occ[p.en] || 0); occ[p.en] = (occ[p.en] || 0) + 1; byEn[k] = p.n;
      var t = tpl.titles && tpl.titles[k]; if (t) { p.title = t.title; p.desc = t.desc || ''; p.keys = t.keys || ''; }
    });
    function mapV(list) { return (list || []).map(function (v) { var n = byEn[v[0]]; if (!n) return null; var c = v.slice(); c[0] = n; if (c[1] === 'ص {p}') c[1] = 'ص ' + n; return c; }).filter(Boolean); }
    function ok(l) { return l && l.length; }
    if (tpl.badge) pack.badge = tpl.badge;
    if (tpl.chainNote) pack.chainNote = tpl.chainNote;
    if (tpl.power) pack.power = tpl.power.map(function (x) { return { h: x.h, b: x.b, v: mapV(x.v) }; });
    if (tpl.chain) { var ch = tpl.chain.map(function (x) { return { t: x.t, h: x.h, b: x.b, v: mapV(x.v) }; }); if (ch.every(function (x) { return ok(x.v); })) pack.chain = ch; }
    if (tpl.faults) pack.faults = tpl.faults.map(function (f) { return { icon: f.icon, title: f.title, steps: f.steps.map(function (s) { return { t: s.t, v: mapV(s.v) }; }) }; });
    if (tpl.dictPages) { pack.dictPages = {}; Object.keys(tpl.dictPages).forEach(function (k) { var n = byEn[tpl.dictPages[k]]; if (n) pack.dictPages[k] = n; }); }
    return pack;
  }

  /* ---------- 5b) المخطط الميكانيكي: استخراج القياسات والبيانات ---------- */
  function textLines(words) {
    var L = [];
    words.slice().sort(function (a, b) { return (a[1] + a[3]) / 2 - (b[1] + b[3]) / 2 || a[0] - b[0]; }).forEach(function (w) {
      var cy = (w[1] + w[3]) / 2, h = Math.max(1, w[3] - w[1]), line = null;
      for (var i = L.length - 1; i >= 0 && i >= L.length - 6; i--) if (Math.abs(L[i].cy - cy) < h * 0.45) { line = L[i]; break; }
      if (!line) { line = { cy: cy, w: [] }; L.push(line); }
      line.w.push(w);
    });
    return L.map(function (l) { l.w.sort(function (a, b) { return a[0] - b[0]; }); return l.w.map(function (w) { return w[4]; }).join(' '); });
  }
  var MECH_DATA = [
    ['load', /Load \(kg\)\s+(\d+)/], ['pass', /Passenger\s+(\d+)/], ['travel', /Travel Height \(m\)\s+([\d.]+)/], ['speed', /Speed \(m\/s\)\s+([\d.]+)/],
    ['stops', /Stops\s+(\d+)/], ['entr', /Entrances\/Openings\s+(\d+)/], ['gk', /Weight of Car GK \(kg\)\s+(\d+)/], ['gg', /Weight of Cwt GG \(kg\)\s+(\d+)/],
    ['gku', /GKU \(kg\)\s+(\d+)/], ['code', /Local regulation code\s+(\S+)/], ['machine', /Gearless machine type\s+(\S+)/], ['sheave', /Diameter traction sheave\s+(\d+\s*mm)/],
    ['stmq', /STM quantity\s+(\d+)/], ['stmw', /STM width\s+(\d+)/], ['brake', /Machine brake\s+(\S+\s*Nm)/], ['ucm', /Detection\s+(\S+)/],
    ['kw', /Required motor output PME \(kW\)\s+([\d.]+)/], ['inv', /Inverter type\s+(\S+)/], ['sw', /main switch in controller\s+(\S+)/],
    ['inn', /Nom\.current of installation total INNT \(A\)\s+([\d.]+)/], ['volt', /Nominal Voltage \(V\)\s+(\d+)/], ['net', /Main power supply type\s+(\S+)/],
    ['crail', /CAR Guide Rail Type\s*=\s*(\S+)/], ['wrail', /CWT Guide Rail Type\s*=\s*(\S+)/], ['line', /Product Line:?\s+(S\d+)/], ['hfmax', /HFmax\s+(\d+)/]
  ];
  var MECH_DIMS = ['BS', 'TS', 'HSG', 'HSK', 'HQ', 'HS', 'BT', 'HT', 'BK', 'TK', 'HK', 'BKS', 'BGS', 'TG', 'HGR', 'SKO', 'SKU', 'HSS1', 'HSS2', 'HE', 'TKS', 'HKV'];
  function mechExtract(pagesLines, raws) {
    var all = (raws || pagesLines.map(function (l) { return l.join('\n'); })).join('\n'), lifts = [], m, re = /DATA SHEET:\s*([^\n]*?)\s*ELEVATOR/g;
    pagesLines.forEach(function (lines) {
      var txt = lines.join('\n'), h = /DATA SHEET:\s*(.*?)\s*ELEVATOR/.exec(txt); if (!h) return;
      var o = { name: h[1].trim() };
      MECH_DATA.forEach(function (d) { var x = d[1].exec(txt); if (x) o[d[0]] = x[1]; });
      lifts.push(o);
    });
    var dims = {};
    MECH_DIMS.forEach(function (k) {
      var r = new RegExp('(?:^|[^A-Z0-9])' + k + '\\s*=\\s*(\\d{2,5})', 'g'), v = [];
      while ((m = r.exec(all))) if (v.indexOf(m[1]) < 0) v.push(m[1]);
      if (v.length) dims[k] = v.sort(function (a, b) { return b - a; });
    });
    var extra = {}, x;
    if ((x = /Guide rail track length \(([^)]+)\)\s*=\s*(\d+)/.exec(all))) extra.rail = x[1] + ' · ' + x[2] + ' mm';
    if ((x = /ROPING FACTOR\s+(\d:\d)/.exec(all))) extra.roping = x[1];
    if ((x = /\b(LSB[\w.]+)/.exec(all))) extra.buffer = x[1];
    if ((x = /\b(GBP\d+)/.exec(all))) extra.governor = x[1];
    var floors = []; re = /\+(\d{1,3}\.\d{3})/g; while ((m = re.exec(all))) if (floors.indexOf(m[1]) < 0) floors.push(m[1]);
    floors.sort(function (a, b) { return a - b; }); if (floors.length > 1) extra.levels = floors;
    var hooks = []; re = /(\d+)\s*kN SWL/g; while ((m = re.exec(all))) hooks.push(m[1]); if (hooks.length) extra.hooks = hooks;
    return { lifts: lifts, dims: dims, extra: extra };
  }
  function mechTitle(raw) {
    var s = /SHEET-?\s*(\d+)\s*\/\s*(\d+)/i.exec(raw), sh = s ? ' · لوحة ' + (+s[1]) + ' من ' + (+s[2]) : '';
    if (/GENERAL NOTES/i.test(raw)) return ['ملاحظات عامة ومتطلبات البناية' + sh, 'الرموز، تجهيزات البئر والكهرباء والإضاءة، خطافات الرفع'];
    if (/Section\s+A-A\s+1:\d+/i.test(raw) || /Wellhead and Wellpit/i.test(raw)) return ['المقاطع العمودية، الرأس والبت، المصدات' + sh, 'ارتفاعات الطوابق، طول السكك، مساحات النجاة، بيانات المصاعد'];
    if (/Well(?: Head)? 1:\d+/i.test(raw)) return ['المسقط الأفقي للبئر والأبواب' + sh, 'أبعاد البئر والكابينة والثقل، الأقواس (البراكيتات)، بيانات المصعد'];
    if (/BUILDER'?S WORK PLAN/i.test(raw)) return ['أعمال المقاول: الفتحات والعتبات والبت' + sh, 'فتحات الأبواب، تفاصيل العتبة، الأحمال على البت، خطافات الرفع'];
    return ['لوحة' + sh, ''];
  }
  function isMech(pagesLines) {
    var t = pagesLines.map(function (l) { return l.join(' '); }).join(' ');
    return /INSTALLATION DRAWING|GENERAL ARRANGEMENT|Clear width of shaft|Height of pit/i.test(t);
  }

  /* ---------- 6) تحويل الملف كامل ---------- */
  function supportsWebp() { try { return document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { return false; } }
  function canvasURI(cv, q) { return supportsWebp() ? cv.toDataURL('image/webp', q) : cv.toDataURL('image/jpeg', Math.min(0.85, q + 0.25)); }

  function convert(pdfjs, data, opt, onProgress) {
    opt = opt || {};
    var dpi = opt.dpi || 160, OPS = pdfjs.OPS;
    return pdfjs.getDocument({ data: data }).promise.then(function (doc) {
      var N = doc.numPages, pages = [], nets = {}, size = null, lines = [], raws = [];
      var chain = Promise.resolve();
      for (var n = 1; n <= N; n++) (function (n) {
        chain = chain.then(function () {
          if (onProgress) onProgress(n, N);
          return doc.getPage(n).then(function (page) {
            var vp = page.getViewport({ scale: 1 }), vt = vp.transform, W = vp.width, H = vp.height;
            if (!size) size = [+W.toFixed(2), +H.toFixed(2)];
            return Promise.all([page.getOperatorList(), page.getTextContent()]).then(function (r) {
              var dr = readDrawings(r[0], OPS, vt), words = readWords(r[1], vt);
              lines.push(textLines(words)); raws.push(r[1].items.map(function (it) { return it.str; }).join(' '));
              var nSegs = 0; dr.forEach(function (d) { nSegs += d.items.length; });
              if (nSegs < 40 && words.length < 40) return; /* صفحة فارغة تقريباً */
              var en = titleBlock(words, W, H);
              var pn = pageInfo(dr, words, W, H);
              if (pn.length) nets[n] = pn;
              if (!opt.render) { pages.push({ n: n, title: en || ('صفحة ' + n), desc: '', keys: '', en: en }); return; }
              var s = Math.max(dpi / 72, Math.min(4.2, 3300 / Math.max(W, H))), v2 = page.getViewport({ scale: s }), cv = document.createElement('canvas');
              cv.width = Math.round(v2.width); cv.height = Math.round(v2.height);
              var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
              return page.render({ canvasContext: ctx, viewport: v2 }).promise.then(function () {
                var img = canvasURI(cv, 0.5);
                var tw = 360, th = Math.round(cv.height * tw / cv.width), tc = document.createElement('canvas');
                tc.width = tw; tc.height = th; tc.getContext('2d').drawImage(cv, 0, 0, tw, th);
                pages.push({ n: n, title: en || ('صفحة ' + n), desc: '', keys: '', en: en, img: img, thumb: canvasURI(tc, 0.6) });
                cv.width = cv.height = 0; page.cleanup();
              });
            });
          });
        });
      })(n);
      return chain.then(function () {
        var kind = opt.kind && opt.kind !== 'auto' ? opt.kind : (isMech(lines) ? 'mech' : 'elec');
        var pack = { format: 'schindler-guide-pack', version: 1, kind: kind, id: opt.id, title: opt.title, subtitle: opt.subtitle || '', pageSize: size, pageCount: N, pages: pages, nets: kind === 'mech' ? {} : nets };
        if (kind === 'mech') { pack.mech = mechExtract(lines, raws); pages.forEach(function (p, i) { var tt = mechTitle(raws[i] || ''); p.title = tt[0]; p.desc = tt[1]; p.keys = 'ميكانيك'; }); return pack; }
        return applyTemplate(pack, opt.template);
      });
    });
  }

  root.PdfPack = { convert: convert, mechExtract: mechExtract, textLines: textLines, readDrawings: readDrawings, readWords: readWords, pageInfo: pageInfo, titleBlock: titleBlock, applyTemplate: applyTemplate };
})(typeof window !== 'undefined' ? window : globalThis);
