// Brightwater: lay.js
// The road tools: where a road would go, what it would cost and what is in its way, and then building it.
// Runs on the page; the finished network is sent to the worker (link.js).
import { N, clamp, fbm, hash2, idx, inMap, lerp } from "./util.js";
import { W, hi, owned, refreshTiles } from "./world.js";
import { LINES, ROADS, WAYS } from "./roadinfo.js";
import { lineAt, plugs } from "./grid.js";
import { S } from "./catalog.js";
import { C2, REACH, afford, at, box, boxDist, boxesMeet, cells, clash, dirty, doorPoints, freeOk, frees, moveB, removeB, runsInto } from "./city.js";
import { BED, DEEP, LEVEL, LIFT, OVERWATER, addNode, addSeg, along, around, channel, curveTable, derive, dropSeg, fillet, high, land, levelLand, list, nearest, net, nodeNear, packNet, param, piece, project, refreshNet, roomToMerge, round, softLand, splitSeg, turnTo, unpackNet, walled, wayShape } from "./net.js";
import { edits } from "./save.js";
import { addRail, addRailNode, aroundRail, cuts, dropRail, isRail, nearestRail, railNodeNear, rails, shapeRail, splitRail } from "./rail.js";

const GRADE = 0.2, MAXG = 0.24;
export const lift = (l) => l < 0 ? l * DEEP : l * LEVEL;
const PRICE = [1, 2.5, 4], SEA = 5;

// What the pointer means: a road end or a spot along a road to join, the middle of a tile, or just there.
export function snap(u, v, t, grid, y) {
  const T = ROADS[t], level = (h) => y === undefined || Math.abs(h - y) < 0.4;
  const n = nodeNear(u, v, 0.62, (q) => level(q.h) && !q.out);
  if (n) return { x: n.x, y: n.y, h: n.h, node: n };
  const e = nearest(u, v, 1.1, (s) => project(s.g, u, v).d < Math.max(0.6, ROADS[s.t].tw + 0.12) && level(high(s, project(s.g, u, v).s)));
  if (e) {
    const s = e.seg;
    let d = e.s;
    const p = along(s.g, d);
    // keep to whole tiles along a grid road
    if (grid && s.grid && ROADS[s.t].tw <= 0.5) d = project(s.g, Math.abs(p.tx) > 0.5 ? Math.floor(u) + 0.5 : p.x, Math.abs(p.ty) > 0.5 ? Math.floor(v) + 0.5 : p.y).s;
    for (const [id, at] of [[s.a, 0], [s.b, s.g.L]]) if (Math.abs(d - at) < 0.45) {
      const q = net.n.get(id);
      if (!q.out) return { x: q.x, y: q.y, h: q.h, node: q };
    }
    along(s.g, d, p);
    return { x: p.x, y: p.y, h: high(s, d), seg: s, s: d, tx: p.tx, ty: p.ty };
  }
  if (grid) {
    const c = T.tw > 0.5 && T.tw !== 0.8 ? 0 : 0.5;
    return { x: Math.floor(u + 0.5 - c) + c, y: Math.floor(v + 0.5 - c) + c };
  }
  return { x: u, y: v };
}

// the way a road is heading at the point a new one starts from
export function heading(a, b) {
  const n = a.node;
  if (n?.arms.length === 1) return { x: -n.arms[0].dx, y: -n.arms[0].dy };
  // from the side of a road: peel off it, like a slip road
  const D = n ? n.arms.map((q) => [-q.dx, -q.dy]) : a.seg ? [[a.tx, a.ty], [-a.tx, -a.ty]] : [];
  if (!D.length || !b || n?.ring) return null;
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = [(b.x - a.x) / l, (b.y - a.y) / l], [x, y] = D.reduce((p, q) => q[0] * e[0] + q[1] * e[1] > p[0] * e[0] + p[1] * e[1] ? q : p);
  if (x * e[0] + y * e[1] < 0.5) return null;
  const t = 0.2 * Math.sign(x * e[1] - y * e[0] || 1);
  return { x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t) };
}

// control point of a smooth arc that leaves a in direction d and reaches b
export function arcTo(a, d, b) {
  const ex = b.x - a.x, ey = b.y - a.y, f = ex * d.x + ey * d.y, l = ex * ex + ey * ey;
  if (f < 0.08 * Math.sqrt(l) || l < 0.01) return null;
  const t = l / (2 * f);
  return { x: a.x + d.x * t, y: a.y + d.y * t };
}

const wetAt = (x, y, r) => Math.min(land(x, y), land(x + r, y), land(x - r, y), land(x, y + r), land(x, y - r)) < -0.03;

function meets(g, skip) {
  const out = [];
  for (let i = 0; i < g.m; i += 1) {
    const n = g.straight ? Math.ceil(g.L * 2) : 1;
    for (let q = 0; q < n; q++) {
      const f = (t) => [lerp(g.X[i], g.X[i + 1], t), lerp(g.Y[i], g.Y[i + 1], t)], [ax, ay] = f(q / n), [bx, by] = f((q + 1) / n);
      for (const s of around((ax + bx) / 2, (ay + by) / 2, 0.5)) for (let j = 0; j < s.g.m; j++) {
        const cx = s.g.X[j], cy = s.g.Y[j], dx = s.g.X[j + 1] - cx, dy = s.g.Y[j + 1] - cy, ex = bx - ax, ey = by - ay, cr = ex * dy - ey * dx;
        if (Math.abs(cr) < 1e-9) continue;
        const t = ((cx - ax) * dy - (cy - ay) * dx) / cr, w = ((cx - ax) * ey - (cy - ay) * ex) / cr;
        if (t < -1e-6 || t > 1 + 1e-6 || w < -1e-6 || w > 1 + 1e-6) continue;
        const d = (i + (q + t) / n) / g.m * g.L, sd = (j + w) / s.g.m * s.g.L;
        if (!out.some((o) => o.s === s && Math.abs(o.d - d) < 0.3)) out.push({ d, s, sd, h: high(s, sd), x: ax + ex * t, y: ay + ey * t });
      }
    }
  }
  // close to a junction: use the junction itself
  const res = [];
  for (const o of out.sort((p, q) => p.d - q.d)) {
    for (const [id, at] of [[o.s.a, 0], [o.s.b, o.s.g.L]]) if (Math.abs(o.sd - at) < 0.5) {
      const n = net.n.get(id);
      Object.assign(o, { node: n, x: n.x, y: n.y, h: n.h });
    }
    if (skip(o) || res.some((q) => Math.abs(q.d - o.d) < 0.55 && Math.abs(q.h - o.h) < 0.3)) continue;
    res.push(o);
  }
  // a road whose end this one runs over
  for (const n of endsNear(g)) if (!skip(n) && !res.some((q) => Math.abs(q.d - n.d) < 0.55 && Math.abs(q.h - n.h) < 0.3)) res.push(n);
  return res.sort((p, q) => p.d - q.d);
}

function endsNear(g) {
  const seen = new Set(), out = [], p = {};
  for (let d = 0; d <= g.L; d += 0.5) {
    along(g, d, p);
    for (const s of around(p.x, p.y, 0.5)) for (const id of [s.a, s.b]) {
      if (seen.has(id)) continue;
      const n = net.n.get(id), q = project(g, n.x, n.y);
      if (q.d < 0.3) {
        seen.add(id);
        out.push({ d: q.s, node: n, s, h: n.h, x: n.x, y: n.y });
      }
    }
  }
  return out;
}

const wetNear = (x, y, r) => {
  for (let k = 0; k < 12; k++) if (land(x + Math.cos(k * 0.5236) * r, y + Math.sin(k * 0.5236) * r) < 0.02) return true;
  return false;
};
const FLOODED = "A tunnel can only come up on dry land. Start or end it further from the shore.";

// Where a road meets another it keeps to that road's height until there is room between them. From sample i0 in
// steps of dir; gives the fixed heights.
function level(g, T, ds, n, i0, dir, h0) {
  const out = [], p = {};
  let h = h0;
  for (let i = i0 + dir; i > 0 && i < n && Math.abs(i - i0) * ds < 9; i += dir) {
    along(g, ds * i, p);
    let best = null, bd = 1e9;
    for (const s of around(p.x, p.y, 1.6)) {
      const q = project(s.g, p.x, p.y), v = high(s, q.s);
      if (q.d < T.tw + ROADS[s.t].tw + 0.35 && Math.abs(v - h) < 0.3 && q.d < bd) {
        bd = q.d;
        best = v;
      }
    }
    if (best === null) break;
    h = best;
    out.push({ i, h });
  }
  return out;
}

const tooSharp = (dx, dy, arms, min) => arms.some((a) => dx * a.dx + dy * a.dy > Math.cos(min));

// a: start, c: control point or null, b: end, t: road type, lv: height step to run at
export function planRoad(a, c, b, t, lv) {
  const T = ROADS[t], o = { t, segs: [], cost: 0, why: "", raze: [], len: 0 }, bad = (w) => {
    o.why ||= w;
    return o;
  };
  c ||= { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const g = curveTable(a, c, b), L = g.L;
  o.len = L;
  o.g = g;
  if (L < 0.6) return bad("Too short");
  // shape
  for (let i = 1; i <= g.m && !g.straight; i++) if (Math.abs(turnTo(Math.atan2(g.TY[i - 1], g.TX[i - 1]), Math.atan2(g.TY[i], g.TX[i]))) / (L / g.m) > 1 / (T.tw + 0.22)) bad("That bend is too tight");
  const same = (e, q) => e.node && q.node ? e.node === q.node : e.seg && q.s === e.seg && Math.abs(q.sd - e.s) < 0.6 || e.node && (q.s.a === e.node.id || q.s.b === e.node.id) && Math.hypot(q.x - e.x, q.y - e.y) < 0.6 || e.seg && q.node && Math.hypot(q.x - e.x, q.y - e.y) < 0.5;
  let X = meets(g, (q) => same(a, q) || same(b, q) || (q.d < 0.35 || q.d > L - 0.35) && (a.h !== undefined && q.d < 0.35 && Math.abs(a.h - q.h) < 0.3 || b.h !== undefined && q.d > L - 0.35 && Math.abs(b.h - q.h) < 0.3));
  // height along the way
  const n = Math.max(2, Math.ceil(L / 0.4)), ds = L / n, p = {}, base = [], wet = [], sea = [], gr = [];
  for (let i = 0; i <= n; i++) {
    along(g, ds * i, p);
    const w = wetAt(p.x, p.y, T.tw + 0.6), s = softLand(p.x, p.y) + LIFT;
    sea.push(w);
    wet.push(w && lv >= 0);
    gr.push(land(p.x, p.y));
    // under deep water a tunnel need not go below the sea bed
    base.push(lv < 0 ? w ? clamp(s + lift(lv), -1.05, -0.68) : s + lift(lv) : Math.max(s, w ? OVERWATER : -9) + lift(lv));
  }
  let fix = [];
  if (a.h !== undefined) fix.push({ i: 0, h: a.h });
  if (b.h !== undefined) fix.push({ i: n, h: b.h });
  const joined = (q) => q.h !== undefined && !(q.node && q.node.arms.length < 2);
  const part = []; // where this road and one it joins have parted
  const hold = (i, dir, v) => {
    const l = level(g, T, ds, n, i, dir, v);
    if (l.length) part.push(l[l.length - 1].i);
    return l;
  };
  if (joined(a)) fix.push(...hold(0, 1, a.h));
  if (joined(b)) fix.push(...hold(n, -1, b.h));
  // beside the road it joins at an end, it does not join that road a second time
  X = X.filter((q) => {
    if (!part.some((i, k) => k === 0 && joined(a) ? q.d <= i * ds + 0.2 : joined(b) && k === part.length - 1 && q.d >= i * ds - 0.2)) return true;
    const e = along(g, q.d), f = q.node ? q.node.arms : [along(q.s.g, q.sd)];
    return f.some((z) => Math.abs(e.tx * (z.dy ?? z.ty) - e.ty * (z.dx ?? z.tx)) > 0.45);
  });
  for (const [q, i] of [[a, 0], [b, n]]) if (joined(q)) {
    const e = part.length && (i ? part.at(-1) : part[0]);
    if (!e || Math.abs(e - i) * ds < 1.6) continue;
    for (const s of around(q.x, q.y, Math.abs(e - i) * ds)) for (const m of [net.n.get(s.a), net.n.get(s.b)]) if (m.arms.length > 2 && Math.hypot(m.x - q.x, m.y - q.y) > 0.3 && Math.abs(m.h - q.h) < 0.4) {
      const z = project(g, m.x, m.y);
      if (z.d < T.tw && Math.abs(z.s - i * ds) < Math.abs(e - i) * ds) bad("Too close to the next junction to merge. Join further away.");
    }
  }
  const profile = () => {
    let h = base.slice();
    const F = new Map(fix.map((q) => [q.i, q.h]));
    for (const [i, v] of F) h[i] = v;
    for (let k = 0; k < 40; k++) {
      const m = h.slice();
      for (let i = 0; i <= n; i++) if (!F.has(i)) {
        m[i] = 0.5 * h[i] + 0.25 * ((h[i - 1] ?? h[i]) + (h[i + 1] ?? h[i]));
        if (wet[i]) m[i] = Math.max(m[i], OVERWATER);
        else if (sea[i]) m[i] = Math.min(m[i], -0.68);
      }
      h = m;
    }
    let fits = false;
    for (const G of [GRADE, MAXG]) {
      let ok = true;
      const r = h.map((v, i) => {
        let lo = -1e9, up = 1e9;
        for (const [j, f] of F) {
          lo = Math.max(lo, f - G * ds * Math.abs(i - j));
          up = Math.min(up, f + G * ds * Math.abs(i - j));
        }
        if (lo > up + 1e-6) ok = false;
        return clamp(v, lo, Math.max(lo, up));
      });
      const A = r.slice(), B = r.slice();
      for (let i = 1; i <= n; i++) {
        A[i] = Math.max(A[i], A[i - 1] - G * ds);
        B[i] = Math.min(B[i], B[i - 1] + G * ds);
      }
      for (let i = n - 1; i >= 0; i--) {
        A[i] = Math.max(A[i], A[i + 1] - G * ds);
        B[i] = Math.min(B[i], B[i + 1] + G * ds);
      }
      h = lv < 0 ? B : A.map((v, i) => (v + B[i]) / 2);
      fits ||= ok;
      if (ok && !(lv < 0 && h.some((v, i) => sea[i] && v > -0.6))) return h;
    }
    if (!fits) bad("Too steep. Make it longer.");
    return h;
  };
  let h = profile();
  const joins = [];
  for (const q of X) {
    const i = clamp(Math.round(q.d / ds), 1, n - 1), dh = h[i] - q.h;
    if (Math.abs(dh) < 0.28) {
      joins.push(q);
      fix.push({ i, h: q.h });
      if (joined(q)) for (const e of [1, -1]) fix.push(...hold(i, e, q.h).filter((z) => !fix.some((y) => y.i === z.i)));
    } else if (Math.abs(dh) < 0.44) fix.push({ i, h: q.h + Math.sign(dh) * 0.45 });
  }
  // railways: across on the level, or over or under with room to spare
  const XT = crossings(g, aroundRail);
  for (const q of XT) {
    const i = clamp(Math.round(q.d / ds), 1, n - 1), dh = h[i] - q.h;
    if (Math.abs(dh) < 0.28 && q.s.k === 0) {
      q.level = 1;
      fix.push({ i, h: q.h });
    } else if (Math.abs(dh) < 0.44) fix.push({ i, h: q.h + Math.sign(dh || 1) * 0.45 });
  }
  if (joins.length || fix.length) h = profile();
  for (const q of X) if (!joins.includes(q) && Math.abs(h[clamp(Math.round(q.d / ds), 0, n)] - q.h) < 0.4) bad("Not enough room to pass over or under that road");
  for (const q of XT) {
    const v = h[clamp(Math.round(q.d / ds), 0, n)];
    if (!q.level) {
      if (Math.abs(v - q.h) < 0.4) bad("Not enough room to pass over or under the railway");
      continue;
    }
    if (Math.abs(v - q.h) > 0.05) bad("Not enough room to pass over or under the railway");
    if (q.sin < 0.5) bad("A level crossing needs the road to cross at a wider angle");
    // not where this road meets another
    if ([a, b, ...joins].some((z) => z.h !== undefined && Math.hypot(z.x - q.x, z.y - q.y) < 1.3 && (z.seg || z.node?.arms.length > 1 || z.s?.g))) bad("A level crossing cannot be at a junction");
  }
  const hAt = (d) => {
    const f = clamp(d / ds, 0, n), i = Math.min(n - 1, f | 0);
    return lerp(h[i], h[i + 1], f - i);
  };
  // bridge, ground or tunnel
  const kind = h.map((v, i) => sea[i] ? v > 0.2 ? 1 : v < -0.6 ? 2 : 0 : v - gr[i] > 0.25 ? 1 : gr[i] - v > 0.46 ? 2 : 0);
  for (const q of XT) if (q.level && kind[clamp(Math.round(q.d / ds), 0, n)]) bad("Not enough room to pass over or under the railway");
  const runs = [];
  for (let i = 0; i <= n; i++) if (!runs.length || runs[runs.length - 1].k !== kind[i]) runs.push({ k: kind[i], a: i, b: i });
  else runs[runs.length - 1].b = i;
  for (const r of runs) {
    if (r.k === 2 && (r.b - r.a + 1) * ds < 1.2 || r.k === 0 && runs.length > 1 && (r.b - r.a + 1) * ds < 0.7 && r.a > 0 && r.b < n) r.k = r.k === 2 ? 0 : kind[r.a - 1];
  }
  for (const r of runs) for (let i = r.a; i <= r.b; i++) if (r.k === 0 && h[i] < 0.12) {
    along(g, ds * i, p);
    if (sea[i] || wetNear(p.x, p.y, T.tw + 1.6)) bad(FLOODED);
  } else if (r.k === 0 && sea[i]) bad(FLOODED);
  const cuts = [{ d: 0, at: a, h: h[0] }, ...joins.map((q) => ({ d: q.d, at: q, h: q.h, join: 1 })), { d: L, at: b, h: h[n] }];
  for (let i = 1; i < runs.length; i++) if (runs[i].k !== runs[i - 1].k) {
    const d = (runs[i].a - 0.5) * ds;
    if (!cuts.some((q) => Math.abs(q.d - d) < 0.5)) cuts.push({ d, h: hAt(d) });
  }
  for (const i of part) if (!cuts.some((q) => Math.abs(q.d - i * ds) < 0.5)) cuts.push({ d: i * ds, h: h[i] });
  cuts.sort((p2, q) => p2.d - q.d);
  const all = [cuts[0]];
  for (let i = 1; i < cuts.length; i++) {
    const p2 = cuts[i - 1], q = cuts[i], m = Math.ceil((q.d - p2.d) / 5.2);
    for (let k = 1; k < m; k++) {
      const d = lerp(p2.d, q.d, k / m);
      all.push({ d, h: hAt(d) });
    }
    all.push(q);
  }
  for (const q of all) {
    q.t = param(a, c, b, g, q.d);
    q.p = q.at || along(g, q.d);
  }
  const km = (d0, d1) => {
    const r = [0, 0, 0];
    for (let i = 0; i <= n; i++) if (ds * i >= d0 - 1e-6 && ds * i <= d1 + 1e-6) r[(runs.find((q) => i >= q.a && i <= q.b)).k]++;
    return r[1] >= r[0] && r[1] >= r[2] && r[1] ? 1 : r[2] > r[0] ? 2 : 0;
  };
  for (let i = 1; i < all.length; i++) {
    const p2 = all[i - 1], q = all[i], [, m] = piece(a, c, b, p2.t, q.t), P = p2.p, Q = q.p, C = g.straight ? { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 } : m, k = km(p2.d, q.d), s = { A: p2, B: q, cx: C.x, cy: C.y, t, k, g: curveTable(P, C, Q), ha: p2.h, hb: q.h, trim: [0, 0] }, len = s.g.L;
    const e = Math.max(0.1, ds), sl = (d) => (hAt(Math.min(L, d + e)) - hAt(Math.max(0, d - e))) / (Math.min(L, d + e) - Math.max(0, d - e));
    s.ma = sl(p2.d);
    s.mb = sl(q.d);
    s.wet = k === 1 && wet[clamp(Math.round((p2.d + q.d) / 2 / ds), 0, n)];
    o.cost += len * T.cost * (s.wet ? SEA : PRICE[k]);
    o.segs.push(s);
  }
  o.cost = Math.round(o.cost);
  // junction angles
  const min = t === 8 ? 0.11 : T.cls > 1 ? 0.18 : 0.36, away = [[a, g.TX[0], g.TY[0]], [b, -g.TX[g.m], -g.TY[g.m]]];
  for (const q of joins) {
    const e = along(g, q.d);
    away.push([q, e.tx, e.ty], [q, -e.tx, -e.ty]);
  }
  for (const [q, dx, dy] of away) {
    let arms = q.node ? q.node.arms : null;
    if (!arms && (q.seg || q.s?.g)) {
      const e = along((q.seg || q.s).g, q.seg ? q.s : q.sd);
      arms = [{ dx: e.tx, dy: e.ty }, { dx: -e.tx, dy: -e.ty }];
    }
    if (arms && tooSharp(dx, dy, arms, min)) bad("The roads meet at too sharp an angle");
    if (q.node?.ring && arms.length > 2) bad("That part of the roundabout is taken");
  }
  // alongside another road
  const J = [a, b, ...joins].filter((q) => q.h !== undefined);
  for (let d = 0; d <= L; d += 0.4) {
    along(g, d, p);
    const hh = hAt(d);
    if (J.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < (T.cls > 1 ? 4.5 : 1.8))) continue;
    for (const s of around(p.x, p.y, 1.2)) {
      const q = project(s.g, p.x, p.y);
      if (q.d > (T.tw + ROADS[s.t].tw) * 0.86 || Math.abs(high(s, q.s) - hh) > 0.36) continue;
      const e = along(s.g, q.s);
      if (Math.abs(e.tx * p.ty - e.ty * p.tx) < 0.5) bad("There is already a road here. Use Upgrade to change it.");
    }
    for (const s of aroundRail(p.x, p.y, 1.2)) {
      const q = project(s.g, p.x, p.y);
      if (q.d > (T.tw + ROADS[s.t].tw) * 0.9 || Math.abs(high(s, q.s) - hh) > 0.36) continue;
      if (!XT.some((z) => Math.hypot(z.x - p.x, z.y - p.y) < (T.tw + ROADS[s.t].tw) / Math.max(0.3, z.sin) + 0.3)) bad("The railway is in the way");
    }
  }
  for (const [q, d] of [[a, 0], [b, L]]) if (q.h === undefined) {
    const e = nearest(q.x, q.y, 2, (s) => Math.abs(high(s, project(s.g, q.x, q.y).s) - hAt(d)) < 0.36 && project(s.g, q.x, q.y).d < T.tw + ROADS[s.t].tw - 0.1);
    if (e) bad("Too close to another road. Join it, or stop further away.");
  }
  // land and buildings
  for (let d = 0; d <= L; d += 0.4) {
    along(g, d, p);
    for (const r of [-T.tw * 0.9, 0, T.tw * 0.9]) if (!owned(Math.floor(p.x - p.ty * r), Math.floor(p.y + p.tx * r))) bad("You do not own this land yet");
  }
  inTheWay(o);
  if (!o.why && !afford(o.cost)) bad("Not enough money");
  return o;
}

// keep: special buildings in the way go too, instead of stopping the plan
function inTheWay(o, test, keep) {
  const hit = new Set(), p = {};
  if (test) for (const b of C2.b.values()) test(b) && hit.add(b);
  for (const s of o.segs) if (s.k < 2) {
    const tw = ROADS[s.t].tw, r = Math.ceil(tw + 0.5), seen = new Set();
    for (let i = 0, n = Math.ceil(s.g.L * 1.5); i <= n; i++) {
      along(s.g, s.g.L * i / n, p);
      for (let y = Math.floor(p.y) - r; y <= p.y + r; y++) for (let x = Math.floor(p.x) - r; x <= p.x + r; x++) if (inMap(x, y) && W.bid[idx(x, y)]) seen.add(W.bid[idx(x, y)]);
    }
    for (const b of [...[...seen].map((i) => C2.b.get(i)), ...frees]) if (b && !hit.has(b) && runsInto(s.g, tw, box(b))) hit.add(b);
  }
  o.raze = [...hit];
  const big = o.raze.find((b) => b.s);
  if (big && !keep) o.why ||= S[big.s].n + " is in the way";
}

// ---- changing the network ----
const keepUndo = () => ({ net: packNet(), zone: W.zone.slice(), tree: W.tree.slice(), H: new Map() });

// Everything that has to follow a change: levels the ground along `fresh` roads, clears their way, redraws.
export function applyNet(u, fresh) {
  roomToMerge(fresh);
  round();
  derive();
  const F = [...list, ...rails].filter((s) => fresh.has(s.id));
  const roof = new Map();
  for (const b of C2.b.values()) for (const i of b.cells) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) roof.set((i / N + c | 0) * 1e3 + i % N + a, b.h - 0.03);
  const n = levelLand(F, (i, h) => {
    if (!u.H.has(i)) u.H.set(i, W.H[i]);
    W.H[i] = h;
    edits.set(i, h);
  }, (x, y) => roof.get(y * 1e3 + x));
  // the same numbers the worker will read
  unpackNet(packNet());
  refreshNet();
  refreshTiles();
  if (n || u.H.size) W.ver.terrain++;
  let gone = 0;
  for (const b of [...C2.b.values()]) if (clash(b)) {
    removeB(b);
    gone++;
  }
  for (let i = 0; i < N * N; i++) if (W.road[i] || W.over[i] || W.wire[i]) W.zone[i] = W.tree[i] = 0;
  for (const s of rails) for (const i of s.clear) W.tree[i] = 0;
  W.ver.zone++;
  W.ver.tree++;
  dirty.net = dirty.cov = dirty.lots = true;
  return gone;
}

// the node at a spot of the existing network, splitting a road if need be
function nodeAt(q) {
  if (q.node && net.n.has(q.node.id)) return net.n.get(q.node.id);
  let best = null, bd = 0.16;
  for (const n of net.n.values()) {
    const d = Math.hypot(n.x - q.x, n.y - q.y);
    if (d < bd && Math.abs(n.h - q.h) < 0.3) {
      bd = d;
      best = n;
    }
  }
  if (best) return best;
  bd = 0.2;
  for (const s of net.s.values()) {
    const p = project(s.g, q.x, q.y);
    if (p.d < bd && Math.abs(high(s, p.s) - q.h) < 0.3) {
      bd = p.d;
      best = { s, d: p.s };
    }
  }
  return best ? splitSeg(best.s, best.d) : null;
}

export function buildRoad(o) {
  const u = keepUndo(), fresh = new Set(), all = [o.segs[0].A, ...o.segs.map((s) => s.B)], at = new Map();
  let nm = o.segs[0].A.p.node?.arms?.find((a) => a.s.nm)?.s.nm;
  nm ||= 1 + (hash2(Math.round(o.segs[0].A.p.x * 10), Math.round(o.segs[0].A.p.y * 10), net.nid) * 9e5 | 0);
  for (const q of all) at.set(q, (q.p.h !== undefined ? nodeAt(q.p) : null) || addNode(q.p.x, q.p.y, q.h));
  for (const s of o.segs) {
    const a = at.get(s.A), b = at.get(s.B);
    if (a !== b) fresh.add(addSeg(a, b, s.cx, s.cy, s.t, s.k, { nm }).id);
  }
  // where an end carries on from another road at an angle, the corner becomes a curve
  const ends = [at.get(all[0]), at.get(all[all.length - 1])];
  for (const n of ends) {
    if (!net.n.has(n.id)) continue;
    derive();
    if (n.arms?.length !== 2) continue;
    const s = fillet(n, (x, y, r) => ![...C2.b.values()].some((b) => boxDist(box(b), x, y) < r));
    if (!s) continue;
    derive();
    for (const e of [s.a, s.b]) for (const a of net.n.get(e).arms) fresh.add(a.s.id);
  }
  u.gone = applyNet(u, fresh);
  return u;
}

// ---- roundabouts ----
export const RING = [{ r: 1.5, t: 10 }, { r: 2.5, t: 11 }];
export function planRing(at, big) {
  const { r, t } = RING[big ? 1 : 0], T = ROADS[t], H = at.h ?? softLand(at.x, at.y, 1.6) + LIFT, o = { ring: 1, x: at.x, y: at.y, r, h: H, t, segs: [], raze: [], why: "", cost: Math.round(6.283 * r * T.cost) }, bad = (w) => o.why ||= w;
  for (let i = 0; i < 5; i++) o.segs.push({ ...arc(at, r, -i * 1.2566, -(i + 1) * 1.2566), t, k: 0, ha: H, hb: H, ma: 0, mb: 0, trim: [0, 0] });
  for (const s of around(at.x, at.y, r + 1)) {
    const q = project(s.g, at.x, at.y);
    if (q.d > r + T.tw + ROADS[s.t].tw) continue;
    const dh = high(s, q.s) - H;
    if (Math.abs(dh) > 0.36) continue;
    if (s.k === 2 || s.k === 1) bad("A roundabout needs level ground");
    if (s.ring) bad("There is already a roundabout here");
    if (s.hwy) bad("The regional highway stays");
    if (q.d < r && q.d > r * 0.45 && ![s.a, s.b].some((i) => Math.hypot(net.n.get(i).x - at.x, net.n.get(i).y - at.y) < r * 0.9)) bad("Centre it on the road");
    if (q.d >= r && q.d < r + T.tw + ROADS[s.t].tw - 0.1) {
      // a road that only brushes past the ring
      const e = [net.n.get(s.a), net.n.get(s.b)];
      if (!e.some((n) => Math.hypot(n.x - at.x, n.y - at.y) < r + 0.8)) bad("Too close to another road");
    }
  }
  if (wetAt(at.x, at.y, r + 0.6)) bad("A roundabout needs dry land");
  for (let i = 0; i < 16; i++) {
    const x = at.x + Math.cos(i * 0.3927) * (r + T.tw), y = at.y + Math.sin(i * 0.3927) * (r + T.tw);
    if (!owned(Math.floor(x), Math.floor(y))) bad("You do not own this land yet");
    if (Math.abs(land(x, y) - H) > 0.9) bad("Too steep for a roundabout");
  }
  inTheWay(o, (b) => boxDist(box(b), at.x, at.y) < r + T.tw - 0.07);
  if (!o.why && !afford(o.cost)) bad("Not enough money");
  return o;
}

function arc(c, r, a, b) {
  const m = (a + b) / 2, q = r / Math.cos((b - a) / 2), A = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, B = { x: c.x + Math.cos(b) * r, y: c.y + Math.sin(b) * r }, C = { x: c.x + Math.cos(m) * q, y: c.y + Math.sin(m) * q };
  return { cx: C.x, cy: C.y, g: curveTable(A, C, B), P: A, Q: B };
}

export function buildRing(o) {
  const u = keepUndo(), fresh = new Set(), on = [], { x, y, r, h: H } = o, D = (n) => Math.hypot(n.x - x, n.y - y);
  // cut every road where it crosses the ring
  for (let guard = 0; guard < 60; guard++) {
    let cut = null;
    for (const s of net.s.values()) {
      const a = D(net.n.get(s.a)), b = D(net.n.get(s.b));
      if (s.ring || (a - r) * (b - r) >= 0 && Math.min(a, b) > r || project(s.g, x, y).d > r || Math.abs(high(s, project(s.g, x, y).s) - H) > 0.4) continue;
      const m = Math.ceil(s.g.L / 0.05), p = {};
      let was = a - r;
      for (let i = 1; i <= m; i++) {
        along(s.g, s.g.L * i / m, p);
        const now = Math.hypot(p.x - x, p.y - y) - r;
        if (was > 0 !== now > 0) {
          const d = s.g.L * (i - 0.5) / m;
          if (d > 0.12 && d < s.g.L - 0.12) {
            cut = [s, d];
            break;
          }
        }
        was = now;
      }
      if (cut) break;
    }
    if (!cut) break;
    on.push(splitSeg(...cut));
  }
  for (const n of net.n.values()) if ((Math.abs(D(n) - r) < 0.14 || n.arms?.length === 1 && D(n) > r && D(n) < r + 0.9) && Math.abs(n.h - H) < 0.6 && !on.includes(n)) on.push(n);
  for (const s of [...net.s.values()]) {
    const p = along(s.g, s.g.L / 2);
    if (!s.ring && Math.hypot(p.x - x, p.y - y) < r - 0.05 && Math.abs(high(s, s.g.L / 2) - H) < 0.5) net.s.delete(s.id);
  }
  const used = new Set([...net.s.values()].flatMap((s) => [s.a, s.b]));
  let L = on.filter((n) => used.has(n.id)).map((n) => ({ n, a: Math.atan2(n.y - y, n.x - x) }));
  for (const n of [...net.n.values()]) if (!used.has(n.id) && !L.some((q) => q.n === n)) net.n.delete(n.id);
  L.sort((p, q) => q.a - p.a); // round in driving order
  for (const q of L) Object.assign(q.n, { x: x + Math.cos(q.a) * r, y: y + Math.sin(q.a) * r, h: H });
  const ring = [];
  if (!L.length) L = [{ a: 0, n: addNode(x + r, y, H) }];
  L.forEach((q, i) => {
    const next = L[(i + 1) % L.length];
    let gap = q.a - next.a;
    if (gap <= 1e-6) gap += 2 * Math.PI;
    ring.push(q);
    const k = Math.ceil(gap / 1.3);
    for (let j = 1; j < k; j++) {
      const a = q.a - gap * j / k;
      ring.push({ a, n: addNode(x + Math.cos(a) * r, y + Math.sin(a) * r, H) });
    }
  });
  ring.forEach((q, i) => {
    const z = ring[(i + 1) % ring.length];
    let b = z.a;
    while (b >= q.a - 1e-6) b -= 2 * Math.PI;
    const e = arc(o, r, q.a, b);
    fresh.add(addSeg(q.n, z.n, e.cx, e.cy, o.t, 0, { ring: 1 }).id);
  });
  for (const s of net.s.values()) if (ring.some((q) => q.n.id === s.a || q.n.id === s.b) && s.k === 0) fresh.add(s.id);
  const r3 = (v) => Math.round(v * 1e3) / 1e3;
  net.rb.push({ x: r3(x), y: r3(y), r: r3(r), h: r3(H), fresh: 1 });
  u.gone = applyNet(u, fresh);
  for (const b of [...C2.b.values()]) if (boxDist(box(b), x, y) < r + ROADS[o.t].tw - 0.07) {
    removeB(b);
    u.gone++;
  }
  return u;
}

const ringOf = (s) => {
  const p = along(s.g, s.g.L / 2);
  return net.rb.find((o) => Math.abs(Math.hypot(p.x - o.x, p.y - o.y) - o.r) < 0.2);
};

// ---- upgrade ----
// The whole stretch of the same road between junctions changes at once.
function stretch(s) {
  const out = [s], seen = new Set([s.id]);
  for (const id of [s.a, s.b]) {
    let n = net.n.get(id), cur = s;
    while (n && n.arms.length === 2) {
      const a = n.arms.find((q) => q.s !== cur);
      if (!a || seen.has(a.s.id) || a.s.t !== s.t || a.s.hwy || a.s.ring) break;
      // a one-way road must carry on the same way to belong
      if (!ROADS[s.t].b && (a.s.a === n.id) !== (cur.b === n.id)) break;
      seen.add(a.s.id);
      out.push(a.s);
      cur = a.s;
      n = net.n.get(a.s.a === n.id ? a.s.b : a.s.a);
    }
  }
  return out;
}

// the geometry of a piece of a road, from d0 to d1 along it
function subG(s, d0, d1) {
  const A = net.n.get(s.a), B = net.n.get(s.b), C = { x: s.cx, y: s.cy }, [P, M, Q] = piece(A, C, B, param(A, C, B, s.g, d0), param(A, C, B, s.g, d1));
  return curveTable(P, M, Q);
}

export function planUpgrade(s, t) {
  const T = ROADS[t], O = ROADS[s.t], run = s.hwy || s.ring ? [s] : stretch(s), o = { up: s, run, t, segs: run.map((q) => ({ ...q, t })), parts: run.map((q) => ({ s: q, a: 0, b: q.g.L })), narrow: 0, raze: [], why: "", cost: 0, flip: s.t === t && !T.b };
  const mine = new Set(run.flatMap((q) => [q.a, q.b]));
  if (s.hwy) o.why = "The regional highway stays";
  else if (s.ring) o.why = "Place a larger roundabout instead";
  else if (s.t === t && !o.flip) o.why = "same";
  if (T.tw > O.tw && !o.why) {
    // Roads a few junctions away: close to a junction of this road they are bound to come close, and the
    // junction is rebuilt to fit anyway.
    const hop = new Map([...mine].map((id) => [id, 0]));
    let front = [...mine];
    for (let h = 1; h <= 5; h++) {
      const next = [];
      for (const id of front) for (const a of net.n.get(id)?.arms || []) for (const j of [a.s.a, a.s.b]) if (!hop.has(j)) {
        hop.set(j, h);
        next.push(j);
      }
      front = next;
    }
    // its junctions, and its two ends (where a road of another kind carries on)
    const once = new Map();
    for (const q of run) for (const id of [q.a, q.b]) once.set(id, (once.get(id) || 0) + 1);
    const ends = [...mine].map((id) => net.n.get(id)).filter((n) => n && (n.arms.length !== 2 || once.get(n.id) === 1));
    const near = (q, p) => (hop.has(q.a) || hop.has(q.b)) && ends.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < T.tw + ROADS[q.t].tw + 1.2);
    // Elsewhere, where another road or a railway runs too close, that piece keeps its old width and the rest is
    // upgraded: all the parts that can be.
    o.parts = [];
    o.segs = [];
    for (const q0 of run) {
      const L = q0.g.L, bad = [];
      for (let d = 0; d <= L + 1e-6; d += 0.25) {
        const x = Math.min(d, L), p = along(q0.g, x), hh = high(q0, x);
        let hit = false;
        for (const q of around(p.x, p.y, 1.8)) if (!run.includes(q) && !mine.has(q.a) && !mine.has(q.b) && !near(q, p)) {
          const e = project(q.g, p.x, p.y);
          if (e.d < (T.tw + ROADS[q.t].tw) * 0.86 && Math.abs(high(q, e.s) - hh) < 0.36) hit = true;
        }
        if (!hit) for (const q of aroundRail(p.x, p.y, 1.8)) {
          const e = project(q.g, p.x, p.y), r = along(q.g, e.s);
          if (e.d < (T.tw + ROADS[q.t].tw) * 0.86 && Math.abs(high(q, e.s) - hh) < 0.36 && Math.abs(r.tx * p.ty - r.ty * p.tx) < 0.5) hit = true;
        }
        if (hit) bad.push(x);
      }
      // the pieces to leave as they are, with room to narrow down before them; bits too short to bother with join them
      const keep = [];
      for (const d of bad) {
        const lo = Math.max(0, d - T.tw - 0.5), up = Math.min(L, d + T.tw + 0.5), k = keep[keep.length - 1];
        if (k && lo <= k[1] + 0.8) k[1] = up;
        else keep.push([lo, up]);
      }
      for (const k of keep) {
        if (k[0] < 0.8) k[0] = 0;
        if (k[1] > L - 0.8) k[1] = L;
      }
      let at = 0;
      for (const [lo] of [...keep, [L, L]]) {
        if (lo - at >= 0.8 || !keep.length) {
          o.parts.push({ s: q0, a: at, b: lo });
          o.segs.push({ ...q0, t, g: at === 0 && lo === L ? q0.g : subG(q0, at, lo) });
        }
        const k = keep.find((z) => z[0] === lo);
        at = k ? Math.max(at, k[1]) : L;
      }
      o.narrow += keep.reduce((n, k) => n + k[1] - k[0], 0);
    }
    if (!o.parts.length) o.why = "Another road is too close all along it";
    else {
      inTheWay(o, null, true);
      makeWay(o);
    }
  }
  if (o.flip) o.cost = 10;
  else if (!o.why) o.cost = Math.round(Math.max(T.cost * 0.1, T.cost - O.cost * 0.5) * o.parts.reduce((n, p) => n + (p.b - p.a) * PRICE[p.s.k], 0));
  if (!o.why && !afford(o.cost)) o.why = "Not enough money";
  return o;
}

// ---- making way ----
// A building in the way of a wider road slides back one or two tiles, away from the road, if there is room behind
// it and it still faces the road; only those that can't are pulled down.
function makeWay(o) {
  o.move = [];
  if (!o.raze.length) return;
  const roads = o.segs.filter((s) => s.k < 2), taken = new Set(), boxes = [], stay = [];
  for (const b of o.raze) {
    const m = slideBack(b, roads, taken, boxes);
    if (!m) {
      stay.push(b);
      continue;
    }
    o.move.push(m);
    boxes.push(m.box);
    for (const k of m.cells) taken.add(k);
  }
  o.raze = stay;
}
function slideBack(b, roads, taken, boxes) {
  const c = b.s && S[b.s];
  // tied to its spot: water, ore, a track
  if (c && (c.rig || c.shore || c.ore || c.pool || c.stop || c.dock || c.sea)) return null;
  const q = box(b);
  let near = null;
  for (const s of roads) {
    const e = project(s.g, q.x, q.y);
    if (!near || e.d < near.d) near = { d: e.d, p: along(s.g, e.s) };
  }
  if (!near) return null;
  // the same test as access(), against the widened road and every other street
  const door = (x, y, rot) => doorPoints({ ...b, x, y, rot }).some(([u, v]) => roads.some((s) => s.k === 0 && ROADS[s.t].zone && project(s.g, u, v).d < ROADS[s.t].tw + REACH) || nearest(u, v, 2, (s) => s.k === 0 && ROADS[s.t].zone && !roads.some((r) => r.id === s.id) && project(s.g, u, v).d < ROADS[s.t].tw + REACH));
  const clear = (nb, x, y) => !roads.some((s) => runsInto(s.g, ROADS[s.t].tw, nb)) && door(x, y, b.rot) && !boxes.some((o) => boxesMeet(o, nb));
  const ax = q.x - near.p.x, ay = q.y - near.p.y;
  if (b.o) {
    // set at an angle beside a curved road: straight back from the road, as little as will do
    const l = Math.hypot(ax, ay) || 1, nx = ax / l, ny = ay / l, own = cells(b);
    for (const k of own) W.bid[k] = 0;
    frees.delete(b);
    let found = null;
    for (const e of [0.25, 0.45, 0.7, 1, 1.35]) {
      const nb = { ...q, x: q.x + nx * e, y: q.y + ny * e }, x = b.x + nx * e, y = b.y + ny * e;
      if (!clear(nb, x, y) || freeOk(nb.x, nb.y, b.w, b.d, b.rot)) continue;
      const cs = cells({ ...b, x, y, cells: null });
      if (cs.some((k) => taken.has(k))) continue;
      found = { b, x, y, cells: cs, box: nb, from: [b.x, b.y] };
      break;
    }
    for (const k of own) W.bid[k] = b.id;
    frees.add(b);
    return found;
  }
  const dirs = Math.abs(ax) > Math.abs(ay) ? [[Math.sign(ax) || 1, 0]] : [[0, Math.sign(ay) || 1]];
  for (const [dx, dy] of dirs) for (let k = 1; k <= 2; k++) {
    const x = b.x + dx * k, y = b.y + dy * k, cs = [];
    let ok = true;
    for (let j = y; j < y + b.d && ok; j++) for (let i = x; i < x + b.w; i++) {
      if (!inMap(i, j) || !owned(i, j)) {
        ok = false;
        break;
      }
      const n = idx(i, j);
      if (W.water[n] || !W.build[n] || W.road[n] || W.edge[n] || W.over[n] || W.wire[n] || W.hwy?.[n] || W.brim[n] || W.bid[n] && W.bid[n] !== b.id || taken.has(n)) {
        ok = false;
        break;
      }
      cs.push(n);
    }
    const nb = { ...q, x: q.x + dx * k, y: q.y + dy * k };
    if (ok && clear(nb, x, y)) return { b, x, y, cells: cs, box: nb, from: [b.x, b.y] };
  }
  return null;
}

export function buildUpgrade(o) {
  const u = keepUndo();
  // buildings slide back first; undo slides them home again
  u.moved = [];
  for (const m of o.move || []) {
    if (!C2.b.has(m.b.id)) continue;
    const z = m.b.z, x0 = m.b.x, y0 = m.b.y, n = moveB(m.b, m.x, m.y);
    u.moved.push([n.id, x0, y0]);
    if (z) for (const k of n.cells) W.zone[k] = z;
  }
  if (u.moved.length) W.ver.zone++;
  // special buildings that make way are put back if this is undone
  u.back = o.raze.filter((b) => b.s).map((b) => [b.s, b.x, b.y, b.rot, b.o || 0]);
  const fresh = new Set();
  if (o.flip) for (const s0 of o.run) {
    const s = net.s.get(s0.id);
    if (!s) continue;
    [s.a, s.b] = [s.b, s.a];
    s.ld = [s.ld[1], s.ld[0]];
    fresh.add(s.id);
  }
  else for (const s0 of o.run) {
    // the road as it is now (a plan can outlive the objects it was made from)
    const s = net.s.get(s0.id), P = o.parts.filter((p) => p.s.id === s0.id);
    if (!P.length || !s) continue;
    if (P.length === 1 && P[0].a < 0.01 && P[0].b > s.g.L - 0.01) {
      s.t = o.t;
      fresh.add(s.id);
      continue;
    }
    // only some of it: cut it where the width changes, from the far end back, and upgrade the pieces that can be
    const cuts = [...new Set(P.flatMap((p) => [p.a, p.b]))].filter((d) => d > 0.3 && d < s.g.L - 0.3).sort((x, y) => y - x);
    let cur = s;
    const pieces = [];
    for (const d of cuts) {
      const a = cur.a, b = cur.b, n = splitSeg(cur, d);
      pieces.unshift([[...net.s.values()].find((q) => q.a === n.id && q.b === b), d]);
      cur = [...net.s.values()].find((q) => q.a === a && q.b === n.id);
    }
    pieces.unshift([cur, 0]);
    for (const [q, d0] of pieces) {
      if (!q) continue;
      const m = d0 + q.g.L / 2;
      if (P.some((p) => m > p.a && m < p.b)) {
        q.t = o.t;
        fresh.add(q.id);
      }
    }
  }
  u.gone = applyNet(u, fresh);
  return u;
}

// ---- clearing ----
// Takes out the road inside a box of tiles. A single click on a curved road takes the whole stretch.
export function planCut(x0, y0, x1, y1) {
  const one = x0 === x1 && y0 === y1, cut = [], inside = (p) => p.x > x0 && p.y > y0 && p.x < x1 + 1 && p.y < y1 + 1, p = {};
  for (const s of [...list, ...rails]) {
    if (s.hwy) continue;
    const n = Math.ceil(s.g.L / 0.05);
    let a = -1, runs = [];
    for (let i = 0; i <= n; i++) {
      along(s.g, s.g.L * i / n, p);
      const q = inside(p);
      if (q && a < 0) a = s.g.L * i / n;
      if ((!q || i === n) && a >= 0) {
        runs.push([a, s.g.L * i / n]);
        a = -1;
      }
    }
    runs = runs.filter((r) => r[1] - r[0] > Math.min(0.3, s.g.L * 0.5));
    if (!runs.length) continue;
    if (s.ring || one && !s.grid || s.k) runs = [[0, s.g.L]];
    cut.push([s, runs]);
  }
  return cut;
}

export function buildCut(cut, u = keepUndo()) {
  for (const [s, runs] of cut) {
    if (isRail(s.t)) {
      cutRail(s, runs);
      continue;
    }
    if (!net.s.has(s.id)) continue;
    if (s.ring) {
      const r = ringOf(s);
      for (const q of [...net.s.values()]) if (q.ring && (!r || ringOf(q) === r)) dropSeg(q);
      net.rb = net.rb.filter((o) => o !== r);
      continue;
    }
    let cur = s, off = 0;
    for (let [a, b] of runs) {
      a -= off;
      b -= off;
      if (a > 0.3) {
        const n = splitSeg(cur, a);
        cur = [...net.s.values()].find((q) => q.a === n.id && q.b === cur.b);
        off += a;
        b -= a;
      }
      if (cur.g.L - b > 0.3) {
        const n = splitSeg(cur, b), rest = [...net.s.values()].find((q) => q.a === n.id && q.b === cur.b);
        dropSeg([...net.s.values()].find((q) => q.a === cur.a && q.b === n.id));
        cur = rest;
        off += b;
      } else {
        dropSeg(cur);
        break;
      }
    }
  }
  for (const r of net.rb) r.fresh = 0;
  u.gone = applyNet(u, new Set());
  return u;
}

function cutRail(s, runs) {
  if (!net.rs.has(s.id)) return;
  let cur = s, off = 0;
  const after = (n, c) => [...net.rs.values()].find((q) => q.a === n.id && q.b === c.b);
  for (let [a, b] of runs) {
    a -= off;
    b -= off;
    if (a > 0.3) {
      const n = splitRail(cur, a, param);
      cur = after(n, cur);
      off += a;
      b -= a;
    }
    if (cur.g.L - b > 0.3) {
      const n = splitRail(cur, b, param), rest = after(n, cur);
      dropRail([...net.rs.values()].find((q) => q.a === cur.a && q.b === n.id));
      cur = rest;
      off += b;
    } else {
      dropRail(cur);
      break;
    }
  }
}

export function undoNet(u) {
  for (const [i, h] of u.H) {
    W.H[i] = h;
    edits.set(i, h);
  }
  unpackNet(u.net);
  refreshNet();
  refreshTiles();
  for (const [id, x, y] of u.moved || []) {
    const b = C2.b.get(id);
    if (!b) continue;
    let free = true;
    for (let j = y; j < y + b.d && free; j++) for (let i = x; i < x + b.w; i++) {
      const v = W.bid[idx(i, j)];
      if (v && v !== id) free = false;
    }
    if (free) moveB(b, x, y);
  }
  W.zone.set(u.zone);
  W.tree.set(u.tree);
  for (let i = 0; i < N * N; i++) if (W.bid[i]) W.tree[i] = 0;
  for (const b of [...C2.b.values()]) if (clash(b)) removeB(b);
  if (u.H.size) W.ver.terrain++;
  W.ver.zone++;
  W.ver.tree++;
  dirty.net = dirty.cov = dirty.lots = true;
}

// traffic lights or signs at a junction
export function toggleLights(n) {
  const u = keepUndo();
  n.lt = n.ctl === 1 ? 2 : 1;
  u.gone = applyNet(u, new Set());
  return u;
}

// ---- rivers and canals ----
const r3 = (v) => Math.round(v * 1e3) / 1e3;
// an end of a channel, a spot along one, or a place on the grid
export function snapWay(u, v, grid) {
  let b = null, bd = 1.2;
  for (const c of net.cn) for (const [x, y] of [[c.x0, c.y0], [c.x1, c.y1]]) {
    const d = Math.hypot(x - u, y - v);
    if (d < bd) {
      bd = d;
      b = { x, y, way: c, end: 1 };
    }
  }
  if (b) return b;
  const c = channel(u, v, 0);
  if (c) {
    const p = along(wayShape(c.way), project(c.way.g, u, v).s);
    return { x: p.x, y: p.y, way: c.way, tx: p.tx, ty: p.ty };
  }
  return grid ? { x: Math.round(u), y: Math.round(v) } : { x: u, y: v };
}

// which way a channel runs at the point a new one starts from
export function wayHeading(a, b) {
  if (!a.way) return null;
  const g = wayShape(a.way);
  if (!a.end) return null;
  const last = Math.hypot(a.x - a.way.x1, a.y - a.way.y1) < 0.01, i = last ? g.m : 0, k = last ? 1 : -1, d = { x: g.TX[i] * k, y: g.TY[i] * k };
  return d.x * (b.x - a.x) + d.y * (b.y - a.y) > 0 ? d : null;
}

const TOP = 3.2; // highest land a canal can be cut through
export function planWay(a, c, b, t) {
  const T = WAYS[t], o = { way: t, cost: 0, why: "", raze: [], cross: [] }, bad = (w) => o.why ||= w;
  c ||= { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const C = o.c = { t, x0: r3(a.x), y0: r3(a.y), cx: r3(c.x), cy: r3(c.y), x1: r3(b.x), y1: r3(b.y) }, g = o.g = wayShape(C), L = g.L, p = {}, q = {};
  if (L < 1.5) bad("Too short");
  for (let i = 1; i <= g.m && !g.straight; i++) if (Math.abs(turnTo(Math.atan2(g.TY[i - 1], g.TX[i - 1]), Math.atan2(g.TY[i], g.TX[i]))) / (L / g.m) > 1 / (T.hw + 0.5)) bad("That bend is too tight for this width");
  let dug = 0, wet = 0, n = 0;
  for (let d = 0; d <= L; d += 0.5) {
    along(g, d, p);
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const x = p.x - p.ty * k * T.hw, y = p.y + p.tx * k * T.hw, h = land(x, y);
      if (!owned(Math.floor(x), Math.floor(y))) bad("You do not own this land yet");
      if (h > (T.wall ? TOP : TOP + 1.6)) bad("The land is too high here. Keep to low ground.");
      if (h < -0.4) wet++;
      n++;
      dug += Math.max(0, h + 1);
    }
  }
  if (wet > n * 0.85) bad("There is already water here");
  o.cost = Math.round(L * T.cost * (0.25 + 0.5 * dug / n));
  // roads it crosses get a bridge
  for (const s of list) {
    const tw = ROADS[s.t].tw, m = Math.max(2, Math.ceil(s.g.L / 0.1));
    if (s.g.X[0] < C.box[0] - T.hw - 12 || s.g.X[0] > C.box[2] + T.hw + 12 || s.g.Y[0] < C.box[1] - T.hw - 12 || s.g.Y[0] > C.box[3] + T.hw + 12) continue;
    let from = -1, last = 0;
    const end = () => {
      const len = last - from;
      if (len > (2 * (T.hw + tw) + 2) * 2.2) bad("A road runs along here");
      if (s.k === 0) o.cross.push({ s, a: from, b: last });
      from = -1;
    };
    for (let i = 0; i <= m; i++) {
      const d = s.g.L * i / m;
      along(s.g, d, q);
      const f = project(g, q.x, q.y).d - T.hw;
      if (f < tw + (T.wall ? 0.75 : 0.3)) {
        if (from < 0) from = d;
        last = d;
        const h = high(s, d);
        if (s.k === 2 && h > -0.6) bad("A tunnel is in the way");
        if (s.k < 2 && s.ring) bad("A roundabout is in the way");
        if (s.k === 0 && h < 0.22) bad("The road here lies too low for a bridge");
      } else if (from >= 0) end();
    }
    if (from >= 0) end();
  }
  for (const n2 of net.n.values()) if (n2.arms.length !== 2 && n2.arms.some((e) => e.s.k < 2) && project(g, n2.x, n2.y).d < T.hw + 0.9) bad(n2.arms.length > 2 ? "A junction is in the way" : "A road ends here. Clear it first.");
  const hit = new Set(), seen = new Set(), R = Math.ceil(T.hw + 1.5);
  for (let d = 0; d <= L; d += 0.7) {
    along(g, d, p);
    for (let y = Math.floor(p.y) - R; y <= p.y + R; y++) for (let x = Math.floor(p.x) - R; x <= p.x + R; x++) if (inMap(x, y) && W.bid[idx(x, y)]) seen.add(W.bid[idx(x, y)]);
  }
  for (const e of [...[...seen].map((i) => C2.b.get(i)), ...frees]) if (e && runsInto(g, T.hw + (T.wall ? 0.85 : 0.4), box(e))) hit.add(e);
  o.raze = [...hit];
  const keep = o.raze.find((e) => e.s);
  if (keep) bad(S[keep.s].n + " is in the way");
  if (!o.why && !afford(o.cost)) bad("Not enough money");
  return o;
}

const touched = (x, y, A) => {
  for (let k = 0; k < 4; k++) {
    const a = x - (k & 1), b = y - (k >> 1);
    if (inMap(a, b) && (A === "bid" ? W.bid[idx(a, b)] : W.road[idx(a, b)] || W.edge[idx(a, b)] === 1)) return true;
  }
  return false;
};

const setH = (u, x, y, h) => {
  const i = hi(x, y);
  h = Math.round(h * 100) / 100;
  if (Math.abs(W.H[i] - h) < 0.005) return;
  if (!u.H.has(i)) u.H.set(i, W.H[i]);
  W.H[i] = h;
  edits.set(i, h);
};

const eachCorner = (c, reach, fn) => {
  const g = wayShape(c), r = WAYS[c.t].hw + reach, [x0, y0, x1, y1] = c.box;
  for (let y = Math.max(0, Math.ceil(y0 - r)); y <= Math.min(N, y1 + r); y++) for (let x = Math.max(0, Math.ceil(x0 - r)); x <= Math.min(N, x1 + r); x++) {
    const p = project(g, x, y), f = p.d - WAYS[c.t].hw;
    if (f < reach) fn(x, y, f, p);
  }
};

export function buildWay(o) {
  const u = keepUndo(), fresh = new Set(), T = WAYS[o.way], c = { ...o.c, id: net.nid++ };
  for (const b of o.raze) removeB(b);
  u.razed = o.raze.length;
  // the roads first, while the ground is as it was
  const by = new Map();
  for (const q of o.cross) by.has(q.s) ? by.get(q.s).push(q) : by.set(q.s, [q]);
  for (const [s0, cuts] of by) {
    let s = s0, off = 0;
    for (const q of cuts.sort((m, n) => m.a - n.a)) {
      const part = (d) => { // splits s at d; gives [before, after]
        const b = s.b, n = splitSeg(s, d);
        return [...net.s.values()].filter((z) => z.a === n.id || z.b === n.id).sort((z) => z.b === b && z.a === n.id ? 1 : -1);
      };
      let a = q.a - off, b = q.b - off;
      if (a > 0.35) {
        const [x, y] = part(a);
        fresh.add(x.id);
        s = y;
        off += a;
        b -= a;
      }
      if (s.g.L - b > 0.35) {
        const [x, y] = part(b);
        x.k = 1;
        fresh.add(x.id);
        s = y;
        off += b;
      } else s.k = 1;
      fresh.add(s.id);
    }
  }
  net.cn.push(c);
  const old = new Map();
  eachCorner(c, 9, (x, y) => old.set(y * 1e3 + x, softLand(x, y, 2)));
  eachCorner(c, 9, (x, y, f) => {
    const h = W.H[hi(x, y)], all = channel(x, y, BED)?.f ?? 9;
    if (T.wall) {
      if (f < BED) return setH(u, x, y, Math.min(h, T.bed));
      if (all < BED || h < 0.02 || touched(x, y, "bid") || touched(x, y, "road")) return;
      const w = clamp(old.get(y * 1e3 + x), 0.36, 1.25), far = Math.max(0, f - 2);
      setH(u, x, y, clamp(h, w - far * 0.3, w + far * 0.5));
    } else {
      if (touched(x, y, "bid") || f > 0.2 && touched(x, y, "road")) return;
      const dip = fbm(x * 0.2, y * 0.2, 5) * 0.5;
      setH(u, x, y, Math.min(h, f < 0 ? Math.max(T.bed, f * 0.95 - 0.05) : f < 1.2 ? f * 0.34 + dip * 0.2 : 0.4 + (f - 1.2) * (0.55 + dip)));
    }
  });
  u.gone = applyNet(u, fresh);
  clearBanks();
  return u;
}

function clearBanks() {
  for (const c of net.cn) {
    const g = wayShape(c), r = WAYS[c.t].hw + (walled(c) ? 1 : 0.5), [x0, y0, x1, y1] = c.box;
    for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(N - 1, y1 + r); y++) for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(N - 1, x1 + r); x++) if (project(g, x + 0.5, y + 0.5).d < r) W.zone[idx(x, y)] = W.tree[idx(x, y)] = 0;
  }
}

// ---- filling one in again ----
export function planFill(c) {
  const g = wayShape(c), o = { fill: c, g, raze: [], why: "", cost: Math.round(g.L * WAYS[c.t].cost * 0.2) };
  for (const b of C2.b.values()) if (b.s && S[b.s].dock && boxNear(g, WAYS[c.t].hw + 1.5, box(b))) o.why = S[b.s].n + " needs this water";
  if (!o.why && !afford(o.cost)) o.why = "Not enough money";
  return o;
}
const boxNear = (g, r, b) => runsInto(g, r, b);

export function buildFill(o) {
  const u = keepUndo(), c = o.fill, g = wayShape(c), T = WAYS[c.t], p = {}, fresh = new Set(), r = T.hw + (T.wall ? 1.6 : 2.2), to = [];
  net.cn = net.cn.filter((q) => q !== c);
  eachCorner(c, T.wall ? BED : 1.4, (x, y, f, q) => {
    const e = channel(x, y, BED);
    if (e && e.f < (walled(e.way) ? BED : 0.3)) return;
    along(g, q.s, p);
    const a = land(p.x - p.ty * r, p.y + p.tx * r), b = land(p.x + p.ty * r, p.y - p.tx * r), k = (q.side * q.d / r + 1) / 2;
    if (Math.max(a, b) < 0) return; // open water at the mouth
    to.push([x, y, lerp(a < 0 ? b * 0.5 : a, b < 0 ? a * 0.5 : b, a > 0 && b > 0 ? 1 - k : 0.5)]);
  });
  for (const [x, y, h] of to) if (h > W.H[hi(x, y)]) setH(u, x, y, h);
  // bridges that no longer cross anything
  for (const s of list) if (s.k === 1 && !s.hwy) {
    along(s.g, s.g.L / 2, p);
    let dry = project(g, p.x, p.y).d < T.hw + 2;
    for (let i = 0; i <= 6 && dry; i++) {
      along(s.g, s.g.L * i / 6, p);
      if (Math.abs(high(s, s.g.L * i / 6) - land(p.x, p.y)) > 0.3 || land(p.x, p.y) < 0.05) dry = false;
    }
    if (dry) {
      s.k = 0;
      fresh.add(s.id);
    }
  }
  u.gone = applyNet(u, fresh);
  return u;
}

// ---- power lines and pipes ----
// what an end of a line would join here: a building or street it fits, an end or the middle of another line, the grid
export function snapLine(u, v, t, grid) {
  const m = LINES[t].m, b = at(u, v);
  if (b?.s && plugs(b.s, m)) return { x: b.x + b.w / 2, y: b.y + b.d / 2, b };
  let best = null, bd = 1.1;
  for (const l of net.li) if (LINES[l.t].m === m) for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) {
    const d = Math.hypot(x - u, y - v);
    if (d < bd) {
      bd = d;
      best = { x, y, li: l, end: 1 };
    }
  }
  if (best) return best;
  for (const b2 of C2.b.values()) if (b2.s && plugs(b2.s, m)) {
    const d = boxDist(box(b2), u, v);
    if (d < bd) {
      bd = d;
      best = { x: b2.x + b2.w / 2, y: b2.y + b2.d / 2, b: b2 };
    }
  }
  if (best) return best;
  const l = net.li.length && lineAt(u, v, 0.8);
  if (l && LINES[l.l.t].m === m) return { x: l.x, y: l.y, li: l.l };
  if (m !== "power") {
    const n = nearest(u, v, 1.6, (s) => s.k === 0 && (m === "oil" || ROADS[s.t].util));
    if (n) {
      const p = along(n.seg.g, n.s);
      return { x: p.x, y: p.y, s: n.seg };
    }
  }
  return grid ? { x: Math.floor(u) + 0.5, y: Math.floor(v) + 0.5 } : { x: u, y: v };
}

export function planLine(a, b, t) {
  const T = LINES[t], L = Math.hypot(b.x - a.x, b.y - a.y), o = { line: t, a, b, L, raze: [], why: "", cost: 0 }, bad = (w) => o.why ||= w;
  if (L < 1) return bad("Too short"), o;
  o.g = curveTable(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b);
  const hit = new Set();
  let wet = 0, n = 0;
  for (let d = 0; d <= L; d += 0.25) {
    const x = a.x + (b.x - a.x) * d / L, y = a.y + (b.y - a.y) * d / L;
    if (!owned(Math.floor(x), Math.floor(y))) bad("You do not own this land yet");
    if (land(x, y) < -0.2) wet++;
    n++;
    if (T.air) for (const [p, q] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
      const e = at(x + p, y + q);
      if (e && e !== a.b && e !== b.b) hit.add(e);
    }
  }
  o.raze = [...hit];
  const keep = o.raze.find((e) => e.s);
  if (keep) bad(`${S[keep.s].n} is in the way. Go round it, or bury a cable.`);
  o.cost = Math.round(L * T.cost * (1 + wet / n * (T.air ? 0.5 : 1.2)));
  if (!o.why && !afford(o.cost)) bad("Not enough money");
  return o;
}

export function buildLine(o) {
  const u = keepUndo(), make = (t, x0, y0, x1, y1) => net.li.push({ id: net.nid++, t, x0: r3(x0), y0: r3(y0), x1: r3(x1), y1: r3(y1) });
  for (const b of o.raze) removeB(b);
  // where it meets the middle of another line, that one is cut in two so that they join
  for (const e of [o.a, o.b]) if (e.li && !e.end) {
    const l = net.li.find((q) => q.id === e.li.id);
    if (!l || Math.hypot(e.x - l.x0, e.y - l.y0) < 0.3 || Math.hypot(e.x - l.x1, e.y - l.y1) < 0.3) continue;
    net.li = net.li.filter((q) => q !== l);
    make(l.t, l.x0, l.y0, e.x, e.y);
    make(l.t, e.x, e.y, l.x1, l.y1);
  }
  make(o.line, o.a.x, o.a.y, o.b.x, o.b.y);
  u.gone = applyNet(u, new Set());
  return u;
}

export function cutLine(l) {
  const u = keepUndo();
  net.li = net.li.filter((q) => q !== l);
  u.gone = applyNet(u, new Set());
  return u;
}

// ---- railways (rail.js) ----
const RGRADE = 0.07, RMAXG = 0.1;
// What the pointer means for a track: the end of a track, a spot along one, the middle of a tile, or just there.
export function snapRail(u, v, grid, y) {
  const level = (h) => y === undefined || Math.abs(h - y) < 0.4;
  const n = railNodeNear(u, v, 0.62, (q) => level(q.h));
  if (n) return { x: n.x, y: n.y, h: n.h, node: n, rail: 1 };
  const e = nearestRail(u, v, 0.9, (s) => level(high(s, project(s.g, u, v).s)));
  if (e) {
    const s = e.seg, d = e.s, p = along(s.g, d);
    for (const [id, at2] of [[s.a, 0], [s.b, s.g.L]]) if (Math.abs(d - at2) < 0.7) {
      const q = net.rn.get(id);
      return { x: q.x, y: q.y, h: q.h, node: q, rail: 1 };
    }
    return { x: p.x, y: p.y, h: high(s, d), seg: s, s: d, tx: p.tx, ty: p.ty, rail: 1 };
  }
  if (grid) return { x: Math.floor(u) + 0.5, y: Math.floor(v) + 0.5 };
  return { x: u, y: v };
}

// the way a new track must leave a: straight on from a track end, or along the track it branches off
export function railHeading(a, b) {
  const D = a.node ? a.node.arms.map((q) => [-q.dx, -q.dy]) : a.seg ? [[a.tx, a.ty], [-a.tx, -a.ty]] : [];
  if (!D.length || !b) return null;
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = [(b.x - a.x) / l, (b.y - a.y) / l], [x, y] = D.reduce((p, q) => q[0] * e[0] + q[1] * e[1] > p[0] * e[0] + p[1] * e[1] ? q : p);
  return { x, y };
}

// roads or tracks a curve crosses: { d along it, s, sd along that one, h, sin of the angle }
function crossings(g, find) {
  const near = new Set(), out = [];
  for (let d = 0; d <= g.L + 1; d += 1) {
    const p = along(g, d);
    for (const r of find(p.x, p.y, 1.2)) near.add(r);
  }
  for (const r of near) for (const c of cuts(g, r.g)) {
    const e = along(g, c.a), f = along(r.g, c.b);
    out.push({ d: c.a, s: r, sd: c.b, h: high(r, c.b), sin: Math.abs(e.tx * f.ty - e.ty * f.tx), x: e.x, y: e.y });
  }
  return out.sort((p, q) => p.d - q.d);
}

// a level crossing needs a road that crosses at a fair angle, away from its junctions
function crossingOk(q, road) {
  if (q.sin < 0.5) return "A level crossing needs the road to cross at a wider angle";
  for (const [id, at2] of [[road.a, 0], [road.b, road.g.L]]) if (Math.abs(q.sd - at2) < 1.3 && net.n.get(id)?.arms.length > 2) return "A level crossing cannot be at a junction";
  return "";
}

// a: start, c: control point or null, b: end, t: 12 or 13, lv: height step to run at
export function planRail(a, c, b, t, lv) {
  const T = ROADS[t], o = { t, rail: 1, segs: [], cost: 0, why: "", raze: [], len: 0 }, bad = (w) => {
    o.why ||= w;
    return o;
  };
  c ||= { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const g = curveTable(a, c, b), L = g.L;
  o.len = L;
  o.g = g;
  if (L < 1) return bad("Too short");
  for (let i = 1; i <= g.m && !g.straight; i++) if (Math.abs(turnTo(Math.atan2(g.TY[i - 1], g.TX[i - 1]), Math.atan2(g.TY[i], g.TX[i]))) / (L / g.m) > 1 / T.rmin) {
    bad("That curve is too tight for trains. Make it wider.");
    break;
  }
  // ends that join tracks carry straight on from them, or branch off at a switch
  for (const [q, dx, dy] of [[a, g.TX[0], g.TY[0]], [b, -g.TX[g.m], -g.TY[g.m]]]) if (q.rail) {
    const arms = q.node ? q.node.arms.map((z) => [z.dx, z.dy]) : [[q.tx, q.ty], [-q.tx, -q.ty]];
    if (q.node && q.node.arms.length > 2) bad("Three tracks already meet there");
    if (!arms.some(([x, y]) => -(dx * x + dy * y) > Math.cos(0.33))) bad("Trains cannot turn that sharply. Join the track in line with it.");
  }
  const own = (q, r) => q.rail && (q.node ? r.a === q.node.id || r.b === q.node.id : r === q.seg);
  // tunnels count too: what passes over them needs room
  const XR = crossings(g, around), XT = crossings(g, aroundRail).filter((q) => !(q.d < 0.8 && own(a, q.s) || q.d > L - 0.8 && own(b, q.s)));
  const X = [...XR.map((q) => ({ ...q, road: 1 })), ...XT];
  // height along the way
  const n = Math.max(2, Math.ceil(L / 0.4)), ds = L / n, p = {}, base = [], wet = [], sea = [], gr = [];
  for (let i = 0; i <= n; i++) {
    along(g, ds * i, p);
    const w = wetAt(p.x, p.y, T.tw + 0.6), s = softLand(p.x, p.y, 2) + LIFT;
    sea.push(w);
    wet.push(w && lv >= 0);
    gr.push(land(p.x, p.y));
    base.push(lv < 0 ? w ? clamp(s + lift(lv), -1.05, -0.68) : s + lift(lv) : Math.max(s, w ? OVERWATER : -9) + lift(lv));
  }
  const fix = [];
  if (a.rail) fix.push({ i: 0, h: a.h });
  if (b.rail) fix.push({ i: n, h: b.h });
  const profile = () => {
    let h = base.slice();
    const F = new Map(fix.map((q) => [q.i, q.h]));
    for (const [i, v] of F) h[i] = v;
    for (let k = 0; k < 60; k++) {
      const m = h.slice();
      for (let i = 0; i <= n; i++) if (!F.has(i)) {
        m[i] = 0.5 * h[i] + 0.25 * ((h[i - 1] ?? h[i]) + (h[i + 1] ?? h[i]));
        if (wet[i]) m[i] = Math.max(m[i], OVERWATER);
        else if (sea[i]) m[i] = Math.min(m[i], -0.68);
      }
      h = m;
    }
    let fits = false;
    for (const G of [RGRADE, RMAXG]) {
      let ok = true;
      const r = h.map((v, i) => {
        let lo = -1e9, up = 1e9;
        for (const [j, f] of F) {
          lo = Math.max(lo, f - G * ds * Math.abs(i - j));
          up = Math.min(up, f + G * ds * Math.abs(i - j));
        }
        if (lo > up + 1e-6) ok = false;
        return clamp(v, lo, Math.max(lo, up));
      });
      const A = r.slice(), B = r.slice();
      for (let i = 1; i <= n; i++) {
        A[i] = Math.max(A[i], A[i - 1] - G * ds);
        B[i] = Math.min(B[i], B[i - 1] + G * ds);
      }
      for (let i = n - 1; i >= 0; i--) {
        A[i] = Math.max(A[i], A[i + 1] - G * ds);
        B[i] = Math.min(B[i], B[i + 1] + G * ds);
      }
      h = lv < 0 ? B : A.map((v, i) => (v + B[i]) / 2);
      fits ||= ok;
      if (ok && !(lv < 0 && h.some((v, i) => sea[i] && v > -0.6))) return h;
    }
    if (!fits) bad("Too steep for trains. Make it longer.");
    return h;
  };
  let h = profile();
  for (const q of X) {
    const i = clamp(Math.round(q.d / ds), 1, n - 1), dh = h[i] - q.h;
    // where a level crossing is not allowed (at a junction, at a slant, track over track) it goes over instead
    const flat = q.s.k === 0 && (q.road ? !crossingOk(q, q.s) : q.sin >= 0.5);
    if (Math.abs(dh) < 0.28 && flat) {
      q.level = 1;
      fix.push({ i, h: q.h });
    } else if (Math.abs(dh) < 0.44 || Math.abs(dh) < 0.28) fix.push({ i, h: q.h + Math.sign(dh || 1) * 0.45 });
  }
  if (fix.length) h = profile();
  const hAt = (d) => {
    const f = clamp(d / ds, 0, n), i = Math.min(n - 1, f | 0);
    return lerp(h[i], h[i + 1], f - i);
  };
  // bridge, ground or tunnel: a railway runs on an embankment or in a cutting before it needs either
  const kind = h.map((v, i) => sea[i] ? v > 0.2 ? 1 : v < -0.6 ? 2 : 0 : v - gr[i] > 0.75 || lv > 0 && v - gr[i] > 0.25 ? 1 : gr[i] - v > 0.85 || lv < 0 && gr[i] - v > 0.46 ? 2 : 0);
  for (const q of X) {
    const i = clamp(Math.round(q.d / ds), 0, n);
    if (q.level) {
      if (Math.abs(h[i] - q.h) > 0.05 || kind[i]) bad(q.road ? "Not enough room to pass over or under that road" : "Not enough room to pass over or under that track");
      else if (q.road) bad(crossingOk(q, q.s));
      else if (q.sin < 0.5) bad("Tracks can only cross each other at a wider angle");
    } else if (Math.abs(h[i] - q.h) < 0.4) bad(q.road ? "Not enough room to pass over or under that road" : "Not enough room to pass over or under that track");
  }
  const runs = [];
  for (let i = 0; i <= n; i++) if (!runs.length || runs[runs.length - 1].k !== kind[i]) runs.push({ k: kind[i], a: i, b: i });
  else runs[runs.length - 1].b = i;
  for (const r of runs) if (r.k === 2 && (r.b - r.a + 1) * ds < 1.2 || r.k === 0 && runs.length > 1 && (r.b - r.a + 1) * ds < 0.7 && r.a > 0 && r.b < n) r.k = r.k === 2 ? 0 : kind[Math.max(0, r.a - 1)];
  for (const r of runs) for (let i = r.a; i <= r.b; i++) if (r.k === 0 && h[i] < 0.12) {
    along(g, ds * i, p);
    if (sea[i] || wetNear(p.x, p.y, T.tw + 1.6)) bad(FLOODED);
  } else if (r.k === 0 && sea[i]) bad(FLOODED);
  const cuts2 = [{ d: 0, at: a, h: h[0] }, { d: L, at: b, h: h[n] }];
  for (let i = 1; i < runs.length; i++) if (runs[i].k !== runs[i - 1].k) {
    const d = (runs[i].a - 0.5) * ds;
    if (!cuts2.some((q) => Math.abs(q.d - d) < 0.5)) cuts2.push({ d, h: hAt(d) });
  }
  cuts2.sort((p2, q) => p2.d - q.d);
  const all = [cuts2[0]];
  for (let i = 1; i < cuts2.length; i++) {
    const p2 = cuts2[i - 1], q = cuts2[i], m = Math.ceil((q.d - p2.d) / 5.2);
    for (let k = 1; k < m; k++) {
      const d = lerp(p2.d, q.d, k / m);
      all.push({ d, h: hAt(d) });
    }
    all.push(q);
  }
  for (const q of all) {
    q.t = param(a, c, b, g, q.d);
    q.p = q.at || along(g, q.d);
  }
  for (let i = 1; i < all.length; i++) {
    const p2 = all[i - 1], q = all[i], [, m] = piece(a, c, b, p2.t, q.t), P = p2.p, Q = q.p, C = g.straight ? { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 } : m;
    const r = [0, 0, 0];
    for (let j = 0; j <= n; j++) if (ds * j >= p2.d - 1e-6 && ds * j <= q.d + 1e-6) r[kind[j]]++;
    const k = r[1] >= r[0] && r[1] >= r[2] && r[1] ? 1 : r[2] > r[0] ? 2 : 0, s = { A: p2, B: q, cx: C.x, cy: C.y, t, k, g: curveTable(P, C, Q), ha: p2.h, hb: q.h, trim: [0, 0] };
    const e = Math.max(0.1, ds), sl = (d) => (hAt(Math.min(L, d + e)) - hAt(Math.max(0, d - e))) / (Math.min(L, d + e) - Math.max(0, d - e));
    s.ma = sl(p2.d);
    s.mb = sl(q.d);
    s.wet = k === 1 && wet[clamp(Math.round((p2.d + q.d) / 2 / ds), 0, n)];
    o.cost += s.g.L * T.cost * (s.wet ? SEA : PRICE[k]);
    o.segs.push(s);
  }
  o.cost = Math.round(o.cost);
  // running along a road or another track
  for (let d = 0; d <= L; d += 0.4) {
    along(g, d, p);
    const hh = hAt(d);
    // where it leaves a track at a switch it runs beside it for a while: still within that track's line there
    const band = (q, tx, ty, w) => q.rail && Math.abs((p.x - q.x) * ty - (p.y - q.y) * tx) < w;
    for (const [find, what] of [[around, "a road"], [aroundRail, "a track"]]) for (const s of find(p.x, p.y, 1.2)) {
      const q = project(s.g, p.x, p.y), w = (T.tw + ROADS[s.t].tw) * 0.9 + 0.05;
      if (what === "a track" && (d < 14 && band(a, g.TX[0], g.TY[0], w) || d > L - 14 && band(b, g.TX[g.m], g.TY[g.m], w))) continue;
      if (q.d > (T.tw + ROADS[s.t].tw) * 0.9 || Math.abs(high(s, q.s) - hh) > 0.36) continue;
      // beside a crossing: the piece of track or road next to the one it crosses counts too
      if (X.some((z) => !!z.road === (what === "a road") && Math.hypot(z.x - p.x, z.y - p.y) < (T.tw + ROADS[s.t].tw) / Math.max(0.3, z.sin) + 0.3)) continue;
      bad(`There is already ${what} here`);
    }
  }
  for (let d = 0; d <= L; d += 0.4) {
    along(g, d, p);
    for (const r of [-T.tw * 0.9, 0, T.tw * 0.9]) if (!owned(Math.floor(p.x - p.ty * r), Math.floor(p.y + p.tx * r))) bad("You do not own this land yet");
  }
  inTheWay(o);
  if (!o.why && !afford(o.cost)) bad("Not enough money");
  return o;
}

// the rail node at a spot, splitting a track if need be
function railNodeAt(q) {
  const p = q.p;
  if (p.node && net.rn.has(p.node.id)) return net.rn.get(p.node.id);
  if (!p.rail) return null;
  const e = p.seg && net.rs.has(p.seg.id) ? { seg: p.seg, s: p.s } : nearestRail(p.x, p.y, 0.25);
  if (!e) return railNodeNear(p.x, p.y, 0.3);
  shapeRail(e.seg);
  return splitRail(e.seg, e.s, param);
}

export function buildRail(o) {
  const u = keepUndo(), fresh = new Set(), all = [o.segs[0].A, ...o.segs.map((s) => s.B)], at2 = new Map();
  for (const q of all) at2.set(q, railNodeAt(q) || addRailNode(q.p.x, q.p.y, q.h));
  for (const s of o.segs) {
    const a = at2.get(s.A), b = at2.get(s.B);
    if (a !== b) fresh.add(addRail(a, b, s.cx, s.cy, s.t, s.k).id);
  }
  u.gone = applyNet(u, fresh);
  return u;
}
