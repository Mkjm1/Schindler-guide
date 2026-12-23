/* قراءة ملف «Error Help»: كل رمز عطل بصفحته (وصف، معلومات إضافية، سبب وإجراء) */
(function (root) {
  'use strict';
  var FOOT = /^\s*err_(\d+)_en\.htm/i, SKIP = /_en\.htm\s*\[|^Error Help - /i;

  /* أسطر الصفحة: كل قطعة نص بمكانها من فوق الصفحة */
  function readItems(tc, vt) {
    var out = [];
    tc.items.forEach(function (it) {
      if (!it.str) return;
      var x = vt[0] * it.transform[4] + vt[2] * it.transform[5] + vt[4], y = vt[1] * it.transform[4] + vt[3] * it.transform[5] + vt[5];
      out.push({ s: it.str, x: x, y: y, w: it.width, h: Math.abs(it.transform[3]) || it.height });
    });
    return out;
  }
  /* يجمع القطع اللي على نفس السطر */
  function toLines(its) {
    its = its.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    var L = [];
    its.forEach(function (i) {
      var l = L[L.length - 1];
      if (l && Math.abs(l.y - i.y) < 4) l.its.push(i); else L.push({ y: i.y, its: [i] });
    });
    return L.map(function (l) {
      l.its.sort(function (a, b) { return a.x - b.x; });
      var s = '', end = null;
      l.its.forEach(function (i) {
        if (end !== null) { var g = i.x - end; if (g > 14) s += '   '; else if (g > 1.5 && !/\s$/.test(s) && !/^\s/.test(i.s)) s += ' '; }
        s += i.s; end = i.x + i.w;
      });
      return { y: l.y, x: l.its[0].x, s: s.replace(/\t/g, ' ').replace(/\s+$/, ''), end: end };
    }).filter(function (l) { return l.s.trim(); });
  }
  /* يوصل الأسطر الملفوفة ويخلي كل بند بسطره */
  var ITEM = /^(\d+\s*\((hex|dec)\)|[-–•*]\s?|\d+\s?[.)]\s|(hex|0x)?[0-9A-F]{1,8}\s*(h\b|\((dec|hex)\)|\/dec\d+)?[^\s:=]{0,14}\s*[:=]\s?)/i;
  function flow(lines, right, narrow) {
    var out = [], prev = null;
    lines.forEach(function (l) {
      var t = l.s.trim();
      if (!prev) out.push(t);
      else {
        var gap = l.pg !== prev.pg ? 18 : l.y - prev.y;
        var first = t.split(' ')[0].length * 7.2;
        /* السطر السابق انلف لأنه امتلأ؛ بخلايا الجدول الأسطر كلها ملفوفة */
        var full = narrow || prev.end + first > right - 22 || (/^[a-z(]/.test(t) && !/[.:;]$/.test(prev.s) && prev.end > 380);
        if (gap > 26) out.push('', t);
        else if (full && !ITEM.test(t)) out[out.length - 1] += ' ' + t;
        else out.push(t);
      }
      prev = l;
    });
    return out.join('\n').trim();
  }
  var LAB = { summary: 'summary', description: 'desc', 'extra info': 'extra', 'source id': 'source', 'further information': 'further', 'causes and actions': 'acts', 'causes and': 'acts', causes: 'acts', actions: 'acts', further: 'further', information: 'further' },
    WORD = /^(summary|description|extra info|source id|further|further information|information|causes|causes and|and|actions|causes and actions)$/i;

  function parsePage(its, st) {
    var body = its.filter(function (i) { return !SKIP.test(i.s) && i.h > 9.5; });
    var isL = function (i) { return i.x < 60 && WORD.test(i.s.trim()); };
    var left = toLines(body.filter(isL));
    var main = body.filter(function (i) { return !isL(i) && i.s.trim(); });
    /* عناوين الأقسام على اليسار، ممكن تكون سطرين */
    var labs = [];
    left.forEach(function (l) {
      var p = labs[labs.length - 1];
      if (p && l.y - p.last < 24) { p.t += ' ' + l.s.trim(); p.last = l.y; } else labs.push({ t: l.s.trim(), y: l.y, last: l.y });
    });
    return { labs: labs, main: main };
  }

  function build(code, pgs) {
    var rec = { code: code, title: '', unknown: [] }, sec = null, S = {}, cols = null, rows = [], base = 144, tail = null;
    pgs.forEach(function (pg, pi) {
      var P = parsePage(pg.items), big = P.main.filter(function (i) { return i.h > 18; });
      if (big.length) {
        toLines(big).forEach(function (l) { rec.title += ' ' + l.s.trim(); });
        base = big[0].x;
        P.main = P.main.filter(function (i) { return i.h <= 18; });
      }
      var marks = P.labs.map(function (l) {
        var k = LAB[l.t.toLowerCase().replace(/\s+/g, ' ')]; if (!k) { rec.unknown.push(l.t); k = 'other'; }
        return { k: k, y: l.y - 22 };
      });
      /* رأس الجدول يحدد بداية «السبب والإجراء» حتى لو العنوان طلع بالصفحة الثانية */
      var th = P.main.filter(function (i) { return /^Actions to be/i.test(i.s.trim()); })[0];
      if (th) {
        marks = marks.filter(function (m) { return m.k !== 'acts'; }); marks.push({ k: 'acts', y: th.y - 5 });
        marks.sort(function (a, b) { return a.y - b.y; });
      }
      /* القسم بدأ بآخر الصفحة السابقة وعنوانه نزل على هاي الصفحة: ننقل أسطره لقسمه */
      var m0 = marks[0], pv = tail; tail = null;
      if (m0 && m0.y < 40 && m0.k !== 'acts' && pv && pv.k !== 'acts' && S[pv.k]) {
        var A = S[pv.k], c0 = -1;
        for (var z = A.length - 1; z > 0 && A[z].pg === pi - 1; z--) if (A[z - 1].pg === pi - 1 && A[z].y - A[z - 1].y > 45) { c0 = z; break; }
        if (c0 > 0) { S[m0.k] = A.splice(c0).concat(S[m0.k] || []); rec.moved = m0.k; }
      }
      function at(y) { var k = sec; marks.forEach(function (m) { if (y >= m.y) k = m.k; }); return k; }
      var buckets = {};
      P.main.forEach(function (i) { var k = at(i.y) || 'desc'; (buckets[k] = buckets[k] || []).push(i); });
      Object.keys(buckets).forEach(function (k) {
        if (k !== 'acts') { toLines(buckets[k]).forEach(function (l) { l.pg = pi; (S[k] = S[k] || []).push(l); }); return; }
        var its = buckets[k], hd = its.filter(function (i) { return /^Actions to be/i.test(i.s.trim()); })[0];
        if (hd) {
          var hid = its.filter(function (i) { return i.s.trim() === 'ID' && Math.abs(i.y - hd.y) < 4; })[0];
          var hc = its.filter(function (i) { return /^Possible/i.test(i.s.trim()); })[0];
          var aL = 2 * (hd.x + hd.w / 2) - 594;
          cols = { a: aL - 1, est: true, mid: hc ? hc.x + hc.w / 2 : 290, hx: hd.x, c: hid ? 2 * (hid.x + hid.w / 2) - base : 180 };
          var hy = Math.max.apply(null, its.filter(function (i) { return /^(Actions to be|Possible|message|taken|of message|ID$)/i.test(i.s.trim()) && i.y < hd.y + 24 && (i.y < hd.y + 4 || (hc && /^(of )?message$|^taken$/.test(i.s.trim()))); }).map(function (i) { return i.y; }));
          its = its.filter(function (i) { return i.y > hy + 2; });
        }
        /* بداية عمود «الإجراء» الحقيقية: أكثر بداية سطر متكررة بعد نص عمود السبب */
        if (cols && cols.est) {
          var cnt = {}, bx = null;
          its.forEach(function (i) { var x = Math.round(i.x); if (i.x > cols.mid && i.x <= cols.hx + 6) { cnt[x] = (cnt[x] || 0) + 1; if (bx === null || cnt[x] > cnt[bx]) bx = x; } });
          if (bx !== null) { cols.a = bx - 1; cols.est = false; }
        }
        /* رقم البند لازق بالنص */
        if (cols) its = its.reduce(function (o, i) {
          var m = i.x < cols.c - 2 && /^(\d+)\s+(\S.*)$/.exec(i.s);
          if (m) o.push({ s: m[1], x: i.x, y: i.y, w: 8, h: i.h }, { s: m[2], x: cols.c + 1, y: i.y, w: i.w - 14, h: i.h }); else o.push(i);
          return o;
        }, []);
        /* قطعة نص وحدة ممتدة على العمودين: تنقسم عند حد العمود */
        if (cols) its = its.reduce(function (o, i) {
          var W = i.w / Math.max(1, i.s.length);
          if (i.x < cols.a - 8 && i.x + i.w > cols.a + 14 && /\S\s+\S/.test(i.s)) {
            /* الحد يكون قبل فعل الإجراء (Check, Replace…) أو قبل كلمة بحرف كبير قريبة من العمود */
            var best = -1, bd = 1e9, near = -1, nd = 1e9;
            for (var q = 0; q < i.s.length; q++) if (i.s[q] === ' ') {
              var dd = Math.abs(i.x + (q + 1) * W - cols.a), nx = i.s.slice(q + 1);
              if (/^(check|replace|reset|measure|fix|change|\d+\.\s)/i.test(nx) && dd < bd) { bd = dd; best = q; }
              if (/^[A-Z]/.test(nx) && dd < nd) { nd = dd; near = q; }
            }
            if (best >= 0 && (cols.est || bd < 45)) bd = 0; else if (!cols.est && nd < 25) { best = near; bd = 0; } else bd = 1e9;
            if (bd < 30) { rec.split = (rec.split || []).concat(i.s.slice(0, best) + '|' + i.s.slice(best + 1));
              o.push({ s: i.s.slice(0, best), x: i.x, y: i.y, w: best * W, h: i.h }, { s: i.s.slice(best + 1), x: cols.a + 1, y: i.y, w: i.x + i.w - cols.a - 1, h: i.h }); return o; }
          }
          o.push(i); return o;
        }, []);
        if (!cols) { toLines(its).forEach(function (l) { l.pg = pi; (S.acts0 = S.acts0 || []).push(l); }); return; }
        var ids = its.filter(function (i) { return i.x < cols.c - 2 && /^\d+$/.test(i.s.trim()); }).sort(function (a, b) { return a.y - b.y; });
        var rest = its.filter(function (i) { return ids.indexOf(i) < 0; });
        var cur = ids.map(function (i) { return { id: +i.s, y: i.y, c: [], a: [] }; });
        rest.forEach(function (i) {
          if (!i.s.trim()) return;
          var r = null; cur.forEach(function (q) { if (i.y >= q.y - 5) r = q; });
          if (!r) { r = rows[rows.length - 1]; if (!r) { r = { id: 1, c: [], a: [] }; rows.push(r); } }
          i.pg = pi; (i.x >= cols.a - 1 ? r.a : r.c).push(i);
        });
        rows = rows.concat(cur);
      });
      if (marks.length) sec = marks[marks.length - 1].k;
      tail = { k: sec };
    });
    function cell(its, right) {
      var by = {}; its.forEach(function (i) { (by[i.pg] = by[i.pg] || []).push(i); });
      var L = []; Object.keys(by).sort(function (a, b) { return a - b; }).forEach(function (p) { toLines(by[p]).forEach(function (l) { l.pg = +p; L.push(l); }); });
      return flow(L, right, true);
    }
    rec.title = rec.title.trim().replace(/^\d+\s*/, '');
    ['summary', 'desc', 'extra', 'source', 'further', 'other', 'acts0'].forEach(function (k) {
      var t = S[k] ? flow(S[k], 594) : ''; if (/^None\.?$/i.test(t)) t = ''; rec[k] = t;
    });
    rec.acts = rows.map(function (r) { return [cell(r.c, cols ? cols.a : 390), cell(r.a, 594)]; }).filter(function (r) { return r[0] || r[1]; });
    return rec;
  }

  function isBook(text) { return /Error Help - (Main|Group) Index/i.test(text); }

  /* يحوّل ملف الـPDF كله. الرموز تنرتب بنفس أقسام الفهرس */
  function convert(pdfjs, data, opt, onProgress) {
    return pdfjs.getDocument({ data: data }).promise.then(function (doc) {
      var N = doc.numPages, by = {}, order = [], groups = [], info = [], names = {}, n = 0;
      function step() {
        if (++n > N) return null;
        if (onProgress && (n % 10 === 0 || n === N)) onProgress(n, N);
        return doc.getPage(n).then(function (pg) {
          var vt = pg.getViewport({ scale: 1 }).transform;
          return pg.getTextContent().then(function (tc) {
            var its = readItems(tc, vt), ft = its.filter(function (i) { return FOOT.test(i.s); })[0];
            if (ft) {
              var c = FOOT.exec(ft.s)[1]; if (!by[c]) { by[c] = []; order.push(c); }
              by[c].push({ n: n, items: its });
            } else if (its.some(function (i) { return /^GenericInformation/.test(i.s); })) {
              info.push(toLines(its.filter(function (i) { return !/\.htm\s*\[/.test(i.s) && i.y > 20; })).map(function (l) { return l.s.trim(); }).join('\n'));
            } else if (its.some(function (i) { return /Main Index/.test(i.s); })) {
              toLines(its).forEach(function (l) { var m = /^\s*(?:Contents\s+)?(\d+)\s*\.\.\.\s*(\d+)\s+(.+)$/.exec(l.s); if (m) groups.push({ from: +m[1], to: +m[2], t: m[3].replace(/^[\d_]+/, '').replace(/_/g, ' ').trim() }); });
            } else if (its.some(function (i) { return /Group Index/.test(i.s); })) {
              toLines(its).forEach(function (l) { var m = /^\s*(\d{4})\s+(\S.*)$/.exec(l.s); if (m) names[m[1]] = m[2].trim(); });
            }
            pg.cleanup();
          });
        }).then(step);
      }
      return Promise.resolve(step()).then(function () {
        var recs = order.map(function (c) { var r = build(c, by[c]); r.page = by[c][0].n; return r; });
        /* رموز مذكورة بالفهرس وصفحتها ناقصة من الملف */
        Object.keys(names).forEach(function (c) { if (!by[c]) recs.push({ code: c, title: names[c], desc: '', extra: '', source: '', further: '', summary: '', acts: [], page: 0 }); });
        recs.forEach(function (r) { ['unknown', 'split', 'moved', 'other', 'acts0'].forEach(function (k) { if (!r[k] || !r[k].length || k === 'split' || k === 'moved') delete r[k]; }); });
        recs.sort(function (a, b) { return +a.code - +b.code; });
        return { format: 'schindler-guide-pack', version: 1, kind: 'faults', id: opt.id || 'error-help', title: opt.title || 'Schindler Error Help', subtitle: opt.subtitle || '', groups: groups, info: info.join('\n').replace(/[೦\uE000-\uF8FF]/g, '•'), faults: recs };
      });
    });
  }
  root.FaultBook = { convert: convert, isBook: isBook };
})(typeof window !== 'undefined' ? window : globalThis);
