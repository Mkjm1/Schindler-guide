/* تتبّع الدائرة الكاملة: يعبر الكونتاكتات والفيوزات والفيشات والملفات، ويكمل بباقي الصفحات */
(function (root) {
  'use strict';
  /* خطوط التغذية العامة: التتبع يوصلها ويوقف، وإلا يصير كل المخطط دائرة وحدة */
  var RAIL = /^(PE|GND|GNYE|N|0V|[+]?\d+V|HFE)$|^(PE|0V|GND|N)[-:_ ]|^[+]?\d+V[-_]|^(NGL|NSG|[+]NGL|[+]NSG)$/;
  var GEN = /^(L[1-3]?|N|T[1-6]|U|V|W|PE|IN\d*|OUT\d*|I\d|BK|RD|BN|WH|BU|GN|YE|GY|OG|BUS|Ae|MAINS|SK\d?|SI|[+]?\d.*|[+](T|T2|C|S|SG|SZ|MR|AS|OKR|A|TC|EX))$/;
  function r(v) { return Math.round(v); }

  function create(NETS, opt) {
    opt = opt || {};
    var PW = opt.width || 1190.55, ENDS = {}, HOPS = {}, LINKS = null, LABS = null;

    function netEnds(n, i) {
      var m = {}, s = n.s, o = [], j;
      for (j = 0; j < s.length; j += 2) { var k = r(s[j]) + ',' + r(s[j + 1]); m[k] = (m[k] || 0) + 1; }
      for (j = 0; j < s.length; j += 4) [[0, 2], [2, 0]].forEach(function (ab) {
        var x = s[j + ab[0]], y = s[j + ab[0] + 1], ox = s[j + ab[1]], oy = s[j + ab[1] + 1];
        if (m[r(x) + ',' + r(y)] !== 1) return;
        var l = Math.hypot(x - ox, y - oy); if (l < 0.5) return;
        var e = { x: x, y: y, dx: (x - ox) / l, dy: (y - oy) / l, net: i };
        /* ذراع كونتاكت: قطعة قصيرة مايلة، محورها هو السلك اللي طالعة منه */
        if (Math.abs(e.dx) > 0.12 && Math.abs(e.dy) > 0.12 && l < 24) {
          for (var q = 0; q < s.length; q += 4) for (var a = 0; a < 4; a += 2) {
            if (q === j) continue;
            var px = s[q + a], py = s[q + a + 1], tx = s[q + 2 - a], ty = s[q + 3 - a], L = Math.hypot(px - tx, py - ty);
            if (L < 2 || Math.hypot(px - ox, py - oy) > 1.2) continue;
            var ux = (px - tx) / L, uy = (py - ty) / L;
            if ((Math.abs(ux) > 0.97 || Math.abs(uy) > 0.97) && ux * e.dx + uy * e.dy > 0.6) { e.blade = { x: ox, y: oy, dx: ux, dy: uy, len: l }; }
          }
        }
        o.push(e);
      });
      return o;
    }
    function ends(p) { if (!ENDS[p]) { var o = []; (NETS[p] || []).forEach(function (n, i) { o = o.concat(netEnds(n, i)); }); ENDS[p] = o; } return ENDS[p]; }

    function pageHops(p) {
      if (HOPS[p]) return HOPS[p];
      var E = ends(p), H = {}, used = {};
      function link(e, f, k) {
        if ((opt.cuts || []).some(function (c) { return c[0] === +p && Math.abs((e.x + f.x) / 2 - c[1]) < 5 && Math.abs((e.y + f.y) / 2 - c[2]) < 5; })) return;
        (H[e.net] = H[e.net] || []).push({ j: f.net, a: [e.x, e.y], b: [f.x, f.y], k: k });
        (H[f.net] = H[f.net] || []).push({ j: e.net, a: [f.x, f.y], b: [e.x, e.y], k: k });
        used[E.indexOf(e)] = used[E.indexOf(f)] = 1;
      }
      /* يلگه نهاية سلك مقابلة على نفس المحور */
      function facing(o, max, perpMax, self) {
        var best = null, bt = 1e9;
        E.forEach(function (f) {
          if (f.net === self.net || f === self) return;
          var vx = f.x - o.x, vy = f.y - o.y, t = vx * o.dx + vy * o.dy, perp = Math.abs(vx * o.dy - vy * o.dx);
          if (t > 1 && t <= max && perp < perpMax && o.dx * f.dx + o.dy * f.dy < -0.95 && t < bt) { bt = t; best = f; }
        });
        return best;
      }
      /* سلك ثاني يقطع المسافة على نفس المحور؟ يعني مو نفس القطعة */
      function blocked(e, f) {
        return (NETS[p] || []).some(function (n, i) {
          if (i === e.net || i === f.net) return false;
          for (var j = 0; j < n.s.length; j += 4) {
            var x0 = Math.min(n.s[j], n.s[j + 2]), x1 = Math.max(n.s[j], n.s[j + 2]), y0 = Math.min(n.s[j + 1], n.s[j + 3]), y1 = Math.max(n.s[j + 1], n.s[j + 3]);
            if (x0 < Math.max(e.x, f.x) + 0.5 && x1 > Math.min(e.x, f.x) - 0.5 && y0 < Math.max(e.y, f.y) + 0.5 && y1 > Math.min(e.y, f.y) - 0.5) return true;
          }
          return false;
        });
      }
      var seen = {};
      E.forEach(function (e, i) {
        var f = e.blade ? facing(e.blade, e.blade.len + 12, 1.6, e) : facing(e, 28, 1.6, e);
        if (!f) return;
        var j = E.indexOf(f), k = Math.min(i, j) + '-' + Math.max(i, j); if (seen[k]) return; seen[k] = 1;
        link(e, f, e.blade ? 'sw' : 'gap');
      });
      /* مسافة أطول (فيوز، ملف، موتور): بس إذا النهايتين فارغات وماكو شي بيناتهن */
      E.forEach(function (e, i) {
        if (used[i] || e.blade) return;
        var f = facing(e, 48, 1.2, e);
        if (f && !used[E.indexOf(f)] && !blocked(e, f)) link(e, f, 'part');
      });
      return (HOPS[p] = H);
    }

    /* الفازة من اسم السلك (L3-VF، LV3): حتى ما تختلط فازة بفازة خلال موتور أو محوّل */
    function phase(n) {
      var a = null; /* L1 وL2 لوحدهن مكتوبة بين سلكين، فما نعتمد عليهن */
      (n.lab || []).forEach(function (x) { var m = /^(?:LV([123])$|L([123])[-_].+)/.exec(x); if (m) a = a || m[1] || m[2]; });
      return a;
    }
    function names(n) {
      var L = (n.lab || []).filter(function (x) { return !GEN.test(x) && x.length > 1; }), pe = L.filter(function (x) { return /(^|[-_])PE/.test(x) && !/PEBO/.test(x); });
      return pe.length ? pe : L; /* سلك الأرضي: اسم الجار ينلزك بيه بالغلط */
    }
    function isRail(n) { return (n.lab || []).some(function (x) { return RAIL.test(x); }) || (n.s.length > 4 * 60); }

    /* روابط الصفحات: نفس الاسم على سلك بصفحتين، حسب الإحالة (صفحة.عمود) أو بدونها */
    function labels() {
      if (LABS) return LABS; LABS = {};
      Object.keys(NETS).forEach(function (p) { NETS[p].forEach(function (n, i) { names(n).forEach(function (x) { (LABS[x] = LABS[x] || []).push([+p, i]); }); }); });
      return LABS;
    }
    function inCol(n, c) { var w = PW * 0.1185, x0 = PW * 0.0487 + (c - 1) * w; return n.b[2] > x0 - 14 && n.b[0] < x0 + w + 14; }
    function pageLinks(p, i) {
      if (!LINKS) {
        LINKS = {};
        (opt.links || []).forEach(function (l) { /* [صفحة، x، y، صفحة، x، y] */
          var a = nearEnd(l[0], l[1], l[2]), b = nearEnd(l[3], l[4], l[5]); if (a < 0 || b < 0) return;
          (LINKS[l[0] + '|' + a] = LINKS[l[0] + '|' + a] || []).push([l[3], b]);
          (LINKS[l[3] + '|' + b] = LINKS[l[3] + '|' + b] || []).push([l[0], a]);
        });
      }
      var n = NETS[p][i], out = (LINKS[p + '|' + i] || []).slice(), L = labels(), nm = names(n), rf = n.ref || [];
      function add(q, j) { if (!out.some(function (o) { return o[0] === q && o[1] === j; })) out.push([q, j]); }
      nm.forEach(function (x) {
        (L[x] || []).forEach(function (o) {
          if (o[0] === p) return;
          var m = NETS[o[0]][o[1]], back = m.ref || [];
          var fwd = rf.some(function (q) { return q[0] === o[0] && inCol(m, q[1]); }), bwd = back.some(function (q) { return q[0] === p && (!rf.length || inCol(n, q[1])); });
          if (fwd || bwd) add(o[0], o[1]);
        });
      });
      return out;
    }
    function nearEnd(p, x, y) {
      var b = -1, bd = 4; ends(p).forEach(function (e) { var d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; b = e.net; } }); return b;
    }

    function circuit(p0, i0, max) {
      max = max || 400;
      var nets = {}, hops = {}, order = [], q = [[p0, i0]], rails = [], jumps = 0, ph = phase(NETS[p0][i0]);
      function add(p, i) { nets[p] = nets[p] || {}; if (nets[p][i]) return false; var f = phase(NETS[p][i]); if (f && ph && f !== ph) return false; if (f) ph = f; nets[p][i] = 1; order.push([p, i]); q.push([p, i]); return true; }
      nets[p0] = {}; nets[p0][i0] = 1; order.push([p0, i0]);
      while (q.length && order.length < max) {
        var c = q.shift(), p = c[0], i = c[1], n = NETS[p][i];
        if (!(p === p0 && i === i0) && isRail(n)) { rails.push([p, i]); continue; }
        (pageHops(p)[i] || []).forEach(function (h) {
          if (add(p, h.j)) (hops[p] = hops[p] || []).push([h.a[0], h.a[1], h.b[0], h.b[1]]);
        });
        pageLinks(p, i).forEach(function (o) { jumps++; add(o[0], o[1]); });
      }
      var cmp = []; order.forEach(function (o) { (NETS[o[0]][o[1]].cmp || []).forEach(function (x) { if (cmp.indexOf(x) < 0) cmp.push(x); }); });
      var rl = []; rails.forEach(function (o) { (NETS[o[0]][o[1]].lab || []).forEach(function (x) { if (RAIL.test(x) && rl.indexOf(x) < 0) rl.push(x); }); });
      return { start: [p0, i0], nets: nets, hops: hops, order: order, cmp: cmp, rails: rl, pages: Object.keys(nets).map(Number).sort(function (a, b) { return a - b; }), capped: order.length >= max };
    }

    /* الأسلاك الثانية بنفس الفيشة: أرقام أطرافها من نفس المجموعة (مثل 1/7 و 3/7) ومصفوفة جنب بعض */
    function plugMates(set) {
      var out = {};
      Object.keys(set).forEach(function (p) {
        var E = ends(p), mine = set[p];
        Object.keys(mine).forEach(function (i) {
          (NETS[p][i].pin || []).forEach(function (pn) {
            var a = pn.split('/'), k = +a[0], N = a[1];
            E.forEach(function (e) {
              if (e.net !== +i) return;
              E.forEach(function (f) {
                if (mine[f.net] || f.net === e.net || e.dx * f.dx + e.dy * f.dy < 0.95) return;
                var vx = f.x - e.x, vy = f.y - e.y, al = Math.abs(vx * e.dx + vy * e.dy), pe = Math.abs(vx * e.dy - vy * e.dx);
                if (al > 1.5) return;
                (NETS[p][f.net].pin || []).forEach(function (q) {
                  var b = q.split('/'), g = Math.abs(+b[0] - k);
                  if (b[1] === N && g && pe >= g * 9 && pe <= g * 17) (out[p] = out[p] || {})[f.net] = 1;
                });
              });
            });
          });
        });
      });
      return out;
    }
    return { circuit: circuit, hops: pageHops, ends: ends, isRail: isRail, links: pageLinks, plugMates: plugMates, names: names };
  }
  root.Tracer = { create: create, GEN: GEN, RAIL: RAIL };
})(typeof window !== 'undefined' ? window : globalThis);
