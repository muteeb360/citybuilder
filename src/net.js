// Brightwater: net.js
// The road network: nodes joined by curved segments, at any angle and at different heights. Runs on the page and
// in the worker, so no three.js here. Positions are in tiles (0..N); heights are world units.
// A segment is a quadratic curve a -> (cx, cy) -> b. k: 0 on the ground, 1 bridge or flyover, 2 tunnel.
import { G, M, N, clamp, idx, inMap, lerp, onSize, HALF, sstep } from "./util.js";
import { W, corner, hi } from "./world.js";
import { LINES, ROADS, WAYS } from "./roadinfo.js";
import { wireTiles } from "./grid.js";
import { aroundRail, deriveRails, isRail, nearestRail, packRails, rasterRails, unpackRails } from "./rail.js";

// cn: rivers and canals people dug, { id, t, x0, y0, cx, cy, x1, y1 }
// li: power lines and pipes, { id, t, x0, y0, x1, y1 }, see grid.js
// rn, rs: railway nodes and tracks, see rail.js
export const net = { n: new Map(), s: new Map(), rb: [], cn: [], li: [], rn: new Map(), rs: new Map(), nid: 1, ver: 1 };
export const LEVEL = 0.5, DEEP = 0.62, OVERWATER = 0.45, LIFT = 0.035;
const PI = Math.PI, CELL = 4;
let CW, hash;
onSize(() => {
  CW = G / CELL;
  hash = Array.from({ length: CW * CW }, () => []);
});
export let list = []; // segments in order; seg.i is the index

// ---- heights of the land, in tile coordinates ----
export function land(u, v) {
  const fx = clamp(u + M, 0, G - 1e-3), fy = clamp(v + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, a = fx - x, b = fy - y, H = W.H, q = G + 1, i = y * q + x;
  return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + q] * (1 - a) + H[i + q + 1] * a) * b;
}
export function softLand(u, v, r = 1.3) {
  const at = net.cn.length ? (a, b) => quay(a, b) ?? land(a, b) : land;
  let s = at(u, v) * 2, n = 2;
  for (let k = 0; k < 8; k++) {
    s += at(u + Math.cos(k * PI / 4) * r, v + Math.sin(k * PI / 4) * r);
    n++;
  }
  return s / n;
}

// ---- rivers and canals ----
export const BED = 0.75; // the ground is dug out this far beyond a stone bank, then drawn cut off at the bank
export function wayShape(c) {
  if (!c.g) {
    c.g = curveTable({ x: c.x0, y: c.y0 }, { x: c.cx, y: c.cy }, { x: c.x1, y: c.y1 });
    c.box = [Math.min(...c.g.X), Math.min(...c.g.Y), Math.max(...c.g.X), Math.max(...c.g.Y)];
  }
  return c.g;
}
// distance from the edge of the nearest channel, less than 0 inside one; most: look no further than this
export function channel(u, v, most = 3, ok) {
  let f = 1e9, way = null;
  for (const c of net.cn) {
    if (ok && !ok(c)) continue;
    const g = wayShape(c), r = WAYS[c.t].hw + most, b = c.box;
    if (u < b[0] - r || v < b[1] - r || u > b[2] + r || v > b[3] + r) continue;
    const d = project(g, u, v).d - WAYS[c.t].hw;
    if (d < f) {
      f = d;
      way = c;
    }
  }
  return f > most ? null : { f, way };
}
export const walled = (c) => WAYS[c.t].wall;
let bankV = "", bankM = new Map();
// The height of the bank at a corner of the tile grid. Where the corner was dug out, that of the dry ground beside it.
export function bankCorner(x, y) {
  const v = net.ver + "," + W.ver.terrain;
  if (v !== bankV) {
    bankV = v;
    bankM.clear();
  }
  const i = hi(x, y), at = channel(x, y, BED, walled);
  if (!at || at.f >= BED) return W.H[i];
  if (bankM.has(i)) return bankM.get(i);
  let s = 0, w = 0, wet = 0;
  for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
    const h = W.H[hi(clamp(x + a, -M, N + M), clamp(y + b, -M, N + M))];
    if ((channel(x + a, y + b, BED, walled)?.f ?? 9) < BED) continue;
    const q = 1 / (a * a + b * b) ** 2;
    if (h < 0.05) {
      wet += q;
      continue;
    }
    s += h * q;
    w += q;
  }
  let h = w > wet ? s / w : W.H[i]; // where the canal meets open water there is no bank
  // never over a road that runs beside it
  for (const r of around(x, y, 1.6)) if (r.k === 0) {
    const p = project(r.g, x, y);
    if (p.d < ROADS[r.t].tw + 1.1) h = Math.min(h, high(r, p.s) - LIFT);
  }
  bankM.set(i, h);
  return h;
}
// the ground beside a stone bank; undefined when there is none near
export function quay(u, v) {
  const c = channel(u, v, 2.2, walled);
  if (!c || c.f < 0) return void 0;
  const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y;
  return (bankCorner(x, y) * (1 - a) + bankCorner(x + 1, y) * a) * (1 - b) + (bankCorner(x, y + 1) * (1 - a) + bankCorner(x + 1, y + 1) * a) * b;
}
W.quay = (u, v) => net.cn.length ? quay(u, v) : void 0;

// ---- one segment's shape ----
const bez = (p, a, c, b, t) => {
  const s = 1 - t;
  p[0] = s * s * a.x + 2 * s * t * c.x + t * t * b.x;
  p[1] = s * s * a.y + 2 * s * t * c.y + t * t * b.y;
  return p;
};

export function curveTable(a, c, b) {
  const rough = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y), q = 48, T = [0], p = [0, 0], o = [a.x, a.y];
  for (let i = 1; i <= q; i++) {
    bez(p, a, c, b, i / q);
    T.push(T[i - 1] + Math.hypot(p[0] - o[0], p[1] - o[1]));
    o[0] = p[0];
    o[1] = p[1];
  }
  const L = Math.max(1e-4, T[q]), chord = Math.hypot(b.x - a.x, b.y - a.y), straight = rough - chord < 1e-3 * Math.max(1, chord), m = straight ? 1 : Math.max(6, Math.ceil(L * 4));
  const g = { L, m, straight, X: new Float32Array(m + 1), Y: new Float32Array(m + 1), TX: new Float32Array(m + 1), TY: new Float32Array(m + 1) };
  let j = 0;
  for (let i = 0; i <= m; i++) {
    const d = L * i / m;
    while (j < q - 1 && T[j + 1] < d) j++;
    const t = straight ? i / m : i === m ? 1 : (j + (d - T[j]) / Math.max(1e-6, T[j + 1] - T[j])) / q;
    bez(p, a, c, b, t);
    g.X[i] = p[0];
    g.Y[i] = p[1];
    let dx = (1 - t) * (c.x - a.x) + t * (b.x - c.x), dy = (1 - t) * (c.y - a.y) + t * (b.y - c.y), l = Math.hypot(dx, dy);
    if (l < 1e-5) {
      dx = b.x - a.x;
      dy = b.y - a.y;
      l = Math.hypot(dx, dy) || 1;
    }
    g.TX[i] = dx / l;
    g.TY[i] = dy / l;
  }
  return g;
}

// point at distance d along a table: { x, y, tx, ty }
export function along(g, d, o = {}) {
  const f = clamp(d / g.L, 0, 1) * g.m, i = Math.min(g.m - 1, f | 0), t = f - i;
  o.x = g.X[i] + (g.X[i + 1] - g.X[i]) * t;
  o.y = g.Y[i] + (g.Y[i + 1] - g.Y[i]) * t;
  const a = g.TX[i] + (g.TX[i + 1] - g.TX[i]) * t, b = g.TY[i] + (g.TY[i + 1] - g.TY[i]) * t, l = Math.hypot(a, b) || 1;
  o.tx = a / l;
  o.ty = b / l;
  return o;
}

// road height at distance d
export function high(s, d) {
  const L = s.g.L, t = clamp(d / L, 0, 1), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * s.ha + (t3 - 2 * t2 + t) * L * s.ma + (-2 * t3 + 3 * t2) * s.hb + (t3 - t2) * L * s.mb;
}

export const pointAt = (s, d, o = {}) => {
  along(s.g, d, o);
  o.h = high(s, d);
  return o;
};

// nearest point of a table to (u, v): distance, position along, and side (+1 right of travel)
export function project(g, u, v) {
  let bd = 1e9, bs = 0, side = 1;
  for (let i = 0; i < g.m; i++) {
    const ax = g.X[i], ay = g.Y[i], dx = g.X[i + 1] - ax, dy = g.Y[i + 1] - ay, l = dx * dx + dy * dy || 1e-9, t = clamp(((u - ax) * dx + (v - ay) * dy) / l, 0, 1), ex = u - ax - dx * t, ey = v - ay - dy * t, d = ex * ex + ey * ey;
    if (d < bd) {
      bd = d;
      bs = (i + t) / g.m * g.L;
      side = ex * -dy + ey * dx >= 0 ? 1 : -1;
    }
  }
  return { d: Math.sqrt(bd), s: bs, side };
}

// ---- looking things up ----
const cellOf = (v) => clamp((v + M) / CELL | 0, 0, CW - 1);
export function around(u, v, r = 0) {
  const out = new Set();
  for (let y = cellOf(v - r); y <= cellOf(v + r); y++) for (let x = cellOf(u - r); x <= cellOf(u + r); x++) for (const s of hash[y * CW + x]) out.add(s);
  return out;
}

// nearest segment within max of its edge or centre
export function nearest(u, v, max, ok) {
  let b = null;
  for (const s of around(u, v, max + 1)) {
    if (ok && !ok(s)) continue;
    const p = project(s.g, u, v);
    if (p.d <= max && (!b || p.d < b.d)) b = { ...p, seg: s };
  }
  return b;
}

export function nodeNear(u, v, r, ok) {
  let b = null, bd = r;
  for (const s of around(u, v, r + 1)) for (const n of [net.n.get(s.a), net.n.get(s.b)]) {
    const d = Math.hypot(n.x - u, n.y - v);
    if (d < bd && (!ok || ok(n))) {
      bd = d;
      b = n;
    }
  }
  return b;
}

// the road under a point, nearest in height to y; null when there is none
export function roadAt(u, v, y, reach = 0.02) {
  let b = null, bd = 1e9;
  for (const s of around(u, v, 1)) {
    const p = project(s.g, u, v), T = ROADS[s.t];
    if (p.d > T.tw + reach) continue;
    const h = high(s, p.s), e = y === undefined ? (s.k === 2 ? 50 : -h) + p.d * 0.01 : Math.abs(h - y) + p.d * 0.02;
    if (e < bd) {
      bd = e;
      b = { ...p, seg: s, T, h };
    }
  }
  return b;
}

// ---- building the network ----
export function clearNet() {
  net.n.clear();
  net.s.clear();
  net.rb = [];
  net.cn = [];
  net.li = [];
  net.rn = new Map();
  net.rs = new Map();
  net.nid = 1;
}

export function addNode(x, y, h, more) {
  const n = { id: net.nid++, x, y, h, ...more };
  net.n.set(n.id, n);
  return n;
}

export function addSeg(a, b, cx, cy, t, k = 0, more) {
  const s = { id: net.nid++, a: a.id, b: b.id, cx, cy, t, k, ld: [0, 0], ...more };
  net.s.set(s.id, s);
  return s;
}

const mid = (p, q, t) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });

// curve parameter at distance d along the curve a, c, b (g is its table)
export function param(a, c, b, g, d) {
  const p = along(g, d);
  if (g.straight) return clamp(d / g.L, 0, 1);
  let lo = 0, up = 1, q = [0, 0], best = 0.5, bd = 1e9;
  for (let i = 0; i <= 64; i++) {
    bez(q, a, c, b, i / 64);
    const e = Math.hypot(q[0] - p.x, q[1] - p.y);
    if (e < bd) {
      bd = e;
      best = i / 64;
    }
  }
  lo = best - 1 / 64;
  up = best + 1 / 64;
  const e = (t) => {
    bez(q, a, c, b, t);
    return Math.hypot(q[0] - p.x, q[1] - p.y);
  };
  for (let i = 0; i < 18; i++) {
    const m1 = lo + (up - lo) / 3, m2 = up - (up - lo) / 3;
    if (e(m1) < e(m2)) up = m2;
    else lo = m1;
  }
  return clamp((lo + up) / 2, 0, 1);
}

// the part of a curve between two parameters
export function piece(a, c, b, t0, t1) {
  const at = (t, u) => mid(mid(a, c, t), mid(c, b, t), u);
  return [at(t0, t0), at(t0, t1), at(t1, t1)];
}

export function splitSeg(s, d, h) {
  const a = net.n.get(s.a), b = net.n.get(s.b), c = { x: s.cx, y: s.cy }, t = param(a, c, b, shapeOf(s), d), p = mid(a, c, t), q = mid(c, b, t), m = mid(p, q, t), y = h ?? (s.ha === undefined ? lerp(a.h, b.h, t) : high(s, d));
  const n = addNode(m.x, m.y, y), more = { hwy: s.hwy, ring: s.ring, nm: s.nm, ld: s.ld.slice() };
  net.s.delete(s.id);
  const s1 = addSeg(a, n, p.x, p.y, s.t, s.k, more), s2 = addSeg(n, b, q.x, q.y, s.t, s.k, { ...more, ld: s.ld.slice() });
  for (const z of [s1, s2]) {
    shapeOf(z);
  }
  s1.ha = a.h;
  s1.hb = s2.ha = n.h;
  s2.hb = b.h;
  s1.ma = s1.mb = s2.ma = s2.mb = 0;
  return n;
}

function shapeOf(s) {
  const a = net.n.get(s.a), b = net.n.get(s.b), key = `${a.x},${a.y},${s.cx},${s.cy},${b.x},${b.y}`;
  if (s.key !== key) {
    s.key = key;
    s.g = curveTable(a, { x: s.cx, y: s.cy }, b);
  }
  return s.g;
}

export function dropSeg(s) {
  net.s.delete(s.id);
  for (const id of [s.a, s.b]) {
    let used = false;
    for (const q of net.s.values()) if (q.a === id || q.b === id) {
      used = true;
      break;
    }
    if (!used) net.n.delete(id);
  }
}

const turnTo = (a, b) => {
  let d = b - a;
  while (d > PI) d -= 2 * PI;
  while (d < -PI) d += 2 * PI;
  return d;
};
export { turnTo };

// how far two roads leaving a node run before they no longer touch
const pA = {}, pB = {};
const beyond = (p) => net.n.get(p.end ? p.s.a : p.s.b);
const reach = (p) => beyond(p).arms.length < 3 ? Math.max(p.s.g.L - 0.15, p.s.g.L * 0.85) : p.s.g.L * 0.85;
export function apart(p, r, flat = true) {
  const A = p.s.g, B = r.s.g, m = Math.min(reach(p), reach(r)), need = p.T.tw + r.T.tw + 0.02;
  let t = 0.3;
  for (; t < m; t += 0.12) {
    along(A, p.end ? A.L - t : t, pA);
    along(B, r.end ? B.L - t : t, pB);
    if (Math.hypot(pA.x - pB.x, pA.y - pB.y) >= need) break;
    if (flat && Math.abs(high(p.s, p.end ? A.L - t : t) - high(r.s, r.end ? B.L - t : t)) > 0.3) break;
  }
  return Math.min(t, m);
}

// which of two roads that part slowly keeps its full width and height
export const leads = (p, q) => p.main !== q.main ? p.main : p.s.id < q.s.id;
function leaves(p, r, side, most) {
  if (!leads(r, p)) return 0;
  const A = p.s.g, B = r.s.g, o = p.T.tw * side;
  for (let t = 0.06; t < most; t += 0.06) {
    along(A, p.end ? A.L - t : t, pA);
    const k = p.end ? -1 : 1, x = pA.x - pA.ty * k * o, y = pA.y + pA.tx * k * o, q = project(B, x, y);
    along(B, q.s, pB);
    if (((y - pB.y) * pB.tx - (x - pB.x) * pB.ty) * (r.end ? -1 : 1) * side >= r.T.tw) return t;
  }
  return most;
}

// Works out everything that follows from the shape: arms at each node, slopes, how far each road stops short of a
// junction, who has right of way, the lookup grid.
export function derive() {
  hash = Array.from({ length: CW * CW }, () => []);
  list = [...net.s.values()];
  for (const n of net.n.values()) n.arms = [];
  let i = 0;
  for (const s of list) {
    s.i = i++;
    const g = shapeOf(s), a = net.n.get(s.a), b = net.n.get(s.b), T = ROADS[s.t];
    s.grid = onGrid(s);
    s.ha = a.h;
    s.hb = b.h;
    a.arms.push({ s, end: 0, dx: g.TX[0], dy: g.TY[0], ang: Math.atan2(g.TY[0], g.TX[0]), T });
    b.arms.push({ s, end: 1, dx: -g.TX[g.m], dy: -g.TY[g.m], ang: Math.atan2(-g.TY[g.m], -g.TX[g.m]), T });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let q = 0; q <= g.m; q++) {
      x0 = Math.min(x0, g.X[q]);
      x1 = Math.max(x1, g.X[q]);
      y0 = Math.min(y0, g.Y[q]);
      y1 = Math.max(y1, g.Y[q]);
    }
    for (let y = cellOf(y0 - T.tw); y <= cellOf(y1 + T.tw); y++) for (let x = cellOf(x0 - T.tw); x <= cellOf(x1 + T.tw); x++) hash[y * CW + x].push(s);
    s.trim = [0, 0];
    s.side = [0, 0]; // where the kerbs start at each end: [left, right], looking away from the junction
    s.slip = s.face = 0;
  }
  for (const n of net.n.values()) {
    const A = n.arms.sort((p, q) => p.ang - q.ang), d = A.length;
    for (const p of A) {
      const o = net.n.get(p.end ? p.s.a : p.s.b);
      p.gr = (o.h - n.h) / p.s.g.L;
    }
    // the two arms that run straightest through a junction are the main road
    n.slips = 0;
    let main = null;
    if (d > 2) {
      let off = 0.4;
      for (let q = 0; q < d; q++) {
        let th = A[(q + 1) % d].ang - A[q].ang;
        if (th <= 0) th += 2 * PI;
        if (th < 0.75) n.slips++;
        for (let e = q + 1; e < d; e++) {
          const u = Math.abs(turnTo(A[q].ang + PI, A[e].ang)) - (A[q].T.cls + A[e].T.cls) * 0.03;
          if (u < off) {
            off = u;
            main = [A[q], A[e]];
          }
        }
      }
      for (const p of A) p.main = !!main?.includes(p);
    }
    for (const p of A) {
      let m = d === 1 ? p.gr : d === 2 ? (A[0].gr - A[1].gr) / 2 * (p === A[0] ? 1 : -1) : 0;
      // where a slip road leaves, both keep the slope of the main road
      if (n.slips && main) m = (main[0].gr - main[1].gr) / 2 * (p.dx * (main[0].dx - main[1].dx) + p.dy * (main[0].dy - main[1].dy)) / 2;
      if (p.end) p.s.mb = -m;
      else p.s.ma = m;
    }
  }
  for (const n of net.n.values()) {
    const A = n.arms, d = A.length;
    n.ring = A.some((p) => p.s.ring);
    n.bend = 0;
    if (d === 2) {
      n.bend = Math.abs(turnTo(A[0].ang + PI, A[1].ang));
      const same = A[0].s.t === A[1].s.t;
      n.kind = n.bend < 0.05 && same ? "run" : same ? "bend" : "join";
      for (const p of A) {
        // a bend is drawn as an arc between the two ends, a join as a taper
        const r = Math.max(p.T.tw, 0.5) + (p.s.grid && A[0].s.grid && A[1].s.grid ? 0.05 : 0.5), tan = Math.tan(Math.min(n.bend, 2.4) / 2);
        p.trim = n.kind === "run" ? 0 : n.kind === "bend" ? Math.min(r * tan, p.s.g.L * 0.48) : 0.2 + Math.max(0.08, Math.abs(A[0].T.tw - A[1].T.tw) * 2) + Math.max(p.T.tw, 0.5) * tan;
        p.ta = p.tb = p.trim;
      }
    } else if (d === 1) {
      n.kind = "end";
      A[0].trim = A[0].ta = A[0].tb = 0;
    } else {
      n.kind = "cross";
      for (const p of A) p.ta = p.tb = 0.16;
      for (let q = 0; q < d; q++) {
        const p = A[q], r = A[(q + 1) % d];
        let th = r.ang - p.ang;
        if (th <= 0) th += 2 * PI;
        p.next = th;
        if (th > 2.95) continue;
        if (th < 0.75) {
          // side by side at first, as slip roads are: the junction lasts until there is room between them
          p.tb = r.ta = apart(p, r);
          // a narrow ramp starts inside the wider road: its outer kerb begins where it leaves that road's edge
          p.ta = Math.max(p.ta, leaves(p, r, -1, p.tb));
          r.tb = Math.max(r.tb, leaves(r, p, 1, r.ta));
          p.s.slip |= 1 << p.end;
          r.s.slip |= 1 << r.end;
          p.slip = true;
          p.s.face |= p.end ? 2 : 1; // the side that faces the other road
          r.s.face |= r.end ? 1 : 2;
          continue;
        }
        const sn = Math.max(0.2, Math.sin(th)), c = Math.cos(th), rc = p.T.cls > 2 || r.T.cls > 2 ? 0.02 : 0.1;
        p.tb = Math.max(p.tb, (r.T.hw + p.T.hw * c) / sn + rc, (r.T.tw + p.T.tw * c) / sn);
        r.ta = Math.max(r.ta, (p.T.hw + r.T.hw * c) / sn + rc, (p.T.tw + r.T.tw * c) / sn);
      }
      for (const p of A) p.trim = Math.max(p.ta, p.tb);
      if (!n.slips) for (const p of A) p.ta = p.tb = p.trim;
    }
    for (const p of A) {
      p.s.trim[p.end] = p.trim;
      p.s.side[p.end] = [p.ta, p.tb];
    }
    n.ctl = control(n);
    // traffic lights: arms that face each other go together
    if (n.ctl === 1) {
      n.sgs = 0;
      for (const p of A) p.sg = -1;
      for (const p of A) if (p.sg < 0) {
        let q = null, b = 0.75;
        for (const r of A) if (r !== p && r.sg < 0) {
          const e = Math.abs(turnTo(p.ang + PI, r.ang));
          if (e < b) {
            b = e;
            q = r;
          }
        }
        p.sg = n.sgs;
        if (q) q.sg = n.sgs;
        n.sgs++;
      }
    }
  }
  for (const s of list) {
    const L = s.g.L, t = s.trim, sum = t[0] + t[1];
    if (sum > L - 0.04) {
      const k = Math.max(0, L - 0.04) / sum;
      t[0] *= k;
      t[1] *= k;
    }
    for (const e of [0, 1]) if (s.side[e]) s.side[e] = s.side[e].map((v) => Math.min(v, t[e]));
    else s.side[e] = [t[e], t[e]];
  }
  deriveRails();
}

// 0 nothing to decide, 1 traffic lights, 2 the bigger road goes first, 3 first come first served, 4 roundabout
function control(n) {
  if (n.kind !== "cross") return 0;
  if (n.ring) return 4;
  const A = n.arms, top = Math.max(...A.map((p) => p.T.cls)), low = Math.min(...A.map((p) => p.T.cls));
  // a branch or merge: no two ways in can cross
  const ins = A.filter((p) => p.T.b || p.end === 1).length, outs = A.filter((p) => p.T.b || p.end === 0).length;
  if (ins < 2) return 0;
  if (outs < 2) return 2;
  if (n.lt === 1) return 1;
  if (n.slips && n.lt !== 2 && A.length === 3) return 2; // a slip road gives way to the road it joins
  if (n.lt === 2) return top > low ? 2 : 3;
  if (top === 3) return 2;
  if (top === 2) return 1;
  return top > low ? 2 : 3;
}

// ---- the tile map the rest of the game reads ----
// W.road: 1 street, 2 avenue, 3 no frontage, 4 a road that is off the grid. W.edge: partly covered. W.over: under a deck.
const onGrid = (s) => {
  if (!s.g.straight) return 0;
  const a = net.n.get(s.a), b = net.n.get(s.b), v = Math.abs(a.x - b.x) < 0.02, h = Math.abs(a.y - b.y) < 0.02;
  if (!v && !h) return 0;
  const c = v ? a.x : a.y, f = Math.abs(c - Math.floor(c) - 0.5), T = ROADS[s.t];
  return T.tw <= 0.5 ? f < 0.02 : f > 0.48;
};

export function raster() {
  W.road.fill(0);
  W.edge.fill(0);
  W.over.fill(0);
  const p = {};
  for (const s of list) {
    const T = ROADS[s.t], grid = s.grid = onGrid(s), val = !T.zone ? 3 : !grid ? 4 : T.cls > 1 ? 2 : 1, L = s.g.L, n = Math.max(1, Math.ceil(L / 0.22)), r = Math.ceil(T.tw + 0.8), seen = new Set();
    s.tiles = [];
    for (let q = 0; q <= n; q++) {
      along(s.g, L * q / n, p);
      const sup = 0.5 * (Math.abs(p.tx) + Math.abs(p.ty)), cx = Math.floor(p.x), cy = Math.floor(p.y);
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (!inMap(x, y)) continue;
        const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, d = Math.hypot(dx, dy), i = idx(x, y);
        if (d < T.tw + 0.12) {
          if (!seen.has(i)) {
            seen.add(i);
            s.tiles.push(i);
          }
          if (s.k === 0 && (!W.road[i] || val < W.road[i])) W.road[i] = val;
          if (s.k === 1) W.over[i] = 1;
        } else if (s.k < 2 && Math.abs(dx * -p.ty + dy * p.tx) < T.tw + sup - 0.06 && Math.abs(dx * p.tx + dy * p.ty) < sup) {
          if (s.k) W.over[i] = 1;
          else W.edge[i] = 1;
        }
      }
    }
  }
  rasterRails();
  for (const o of net.rb) for (let y = Math.floor(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.floor(o.x - o.r); x <= o.x + o.r; x++) if (inMap(x, y) && Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y) < o.r && !W.road[idx(x, y)]) W.edge[idx(x, y)] = 1;
  wireTiles();
  // 2: covered by a stone bank
  for (const c of net.cn) if (walled(c)) {
    const g = wayShape(c), r = WAYS[c.t].hw + 1.2, [x0, y0, x1, y1] = c.box;
    for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(N - 1, y1 + r); y++) for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(N - 1, x1 + r); x++) {
      const i = idx(x, y);
      if (!W.road[i] && !W.edge[i] && project(g, x + 0.5, y + 0.5).d < WAYS[c.t].hw + 1) W.edge[i] = 2;
    }
  }
}

export function refreshNet() {
  derive();
  raster();
  net.ver++;
  W.ver.road++;
}

// ---- tidy ground: cut and fill so the land meets the road ----
// touch(i, h) is called for every height that changes. cap(x, y): highest allowed there, or undefined.
export function levelLand(segs, touch, cap) {
  const want = new Map();
  const add = (x, y, h, w, q = w) => {
    if (x < -M || y < -M || x > N + M || y > N + M) return;
    const i = hi(x, y), o = want.get(i);
    // right beside a road only that road counts, not the slopes of others near by
    if (!o || w >= 1 && o.m < 1) want.set(i, { x, y, h: h * q * q, w: q * q, m: w, top: o ? o.top : 1e9 });
    else if (o.m >= 1 && w < 1) return;
    else {
      o.h += h * q * q;
      o.w += q * q;
      o.m = Math.max(o.m, w);
    }
  };
  const each = (s, reach, fn) => {
    const g = s.g;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i <= g.m; i++) {
      x0 = Math.min(x0, g.X[i]);
      x1 = Math.max(x1, g.X[i]);
      y0 = Math.min(y0, g.Y[i]);
      y1 = Math.max(y1, g.Y[i]);
    }
    for (let y = Math.ceil(y0 - reach); y <= y1 + reach; y++) for (let x = Math.ceil(x0 - reach); x <= x1 + reach; x++) {
      const p = project(g, x, y);
      if (p.d <= reach) fn(x, y, p);
    }
  };
  // neighbours count too, so a new road does not undo the ground of an old one
  const all = new Set(segs);
  for (const s of segs) for (let i = 0; i <= s.g.m; i++) for (const o of [...around(s.g.X[i], s.g.Y[i], 3), ...aroundRail(s.g.X[i], s.g.Y[i], 3)]) all.add(o);
  const mine = new Set(segs);
  const near = new Set();
  for (const s of segs) if (s.k < 2) each(s, ROADS[s.t].tw + 3, (x, y) => near.add(hi(x, y)));
  const mouths = new Map();
  for (const s of all) if (s.k === 0) for (const id of [s.a, s.b]) {
    const n = (isRail(s.t) ? net.rn : net.n).get(id);
    for (const a of n.arms) if (a.s.k === 2) {
      const t = a.s.trim[a.end], m = { x: n.x + a.dx * t, y: n.y + a.dy * t, dx: a.dx, dy: a.dy };
      mouths.has(s) ? mouths.get(s).push(m) : mouths.set(s, [m]);
    }
  }
  for (const s of all) {
    const T = ROADS[s.t], full = T.tw + 0.78;
    if (s.k === 0) each(s, full + (mine.has(s) ? 2.4 : 0.1), (x, y, p) => {
      if (!near.has(hi(x, y))) return;
      // stop the cutting at a tunnel mouth (holes in roads.js shapes the ground right beside it)
      for (const a of mouths.get(s) || []) if ((x - a.x) * a.dx + (y - a.y) * a.dy > 0.02) return;
      const w = p.d <= full ? 1 : 1 - sstep(full, full + 2.4, p.d);
      // past the end of a road the next one knows the height better
      add(x, y, high(s, p.s) - LIFT, w, (p.s < 1e-3 || p.s > s.g.L - 1e-3 ? 0.1 : 1) * (w < 1 ? w : 1 / (0.12 + p.d)));
    });
    else if (s.k === 1) each(s, T.tw + 0.8, (x, y, p) => {
      const i = hi(x, y), t = high(s, p.s) - 0.16;
      if (near.has(i) && W.H[i] > t) {
        const o = want.get(i);
        if (o) o.top = Math.min(o.top, t);
        else want.set(i, { x, y, h: t, w: 1, m: 1, top: t });
      }
    });
  }
  for (const o of net.rb) if (o.fresh) for (let y = Math.ceil(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.ceil(o.x - o.r); x <= o.x + o.r; x++) if (Math.hypot(x - o.x, y - o.y) < o.r) add(x, y, o.h - LIFT + 0.03, 1);
  let n = 0;
  for (const [i, o] of want) {
    const ch = net.cn.length && channel(o.x, o.y, BED);
    if (ch && ch.f < (walled(ch.way) ? BED : 0.3) && W.H[i] < 0.1) continue; // never fill in a canal
    let h = lerp(W.H[i], o.h / o.w, Math.min(1, o.m));
    if (o.m < 1 && W.H[i] < -0.06 && h > -0.06) h = W.H[i]; // leave open water alone beyond the verge
    if (h > o.top) h = o.top;
    const c = cap?.(o.x, o.y);
    if (c !== undefined) {
      if (o.m < 1) continue; // leave the ground under a building alone
      h = Math.min(h, c);
    }
    if (Math.abs(h - W.H[i]) < 0.006) continue;
    touch(i, Math.round(h * 100) / 100);
    n++;
  }
  return n + cover([...all], touch) + uncover(all, touch);
}

// The last word on heights: wherever the ground would still reach the surface of a road, it is lowered.
const ROOM = 0.026;
export function uncover(segs, touch) {
  const p = {}, q = G + 1;
  let n = 0;
  for (let pass = 0; pass < 14; pass++) {
    const low = new Map();
    for (const s of segs) if (s.k < 2) {
      const T = ROADS[s.t], L = s.g.L, m = Math.max(1, Math.ceil(L / 0.25)), room = s.k ? 0.13 : ROOM;
      for (let i = 0; i <= m; i++) {
        pointAt(s, L * i / m, p);
        for (const o of [-1, -0.5, 0, 0.5, 1]) {
          const fx = clamp(p.x - p.ty * o * T.tw + M, 0, G - 1e-3), fy = clamp(p.y + p.tx * o * T.tw + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, u = fx - x, v = fy - y, k = y * q + x;
          // the two triangles of a ground tile
          const V = v >= u ? [[k, 1 - v], [k + q, v - u], [k + q + 1, u]] : [[k, 1 - u], [k + 1, u - v], [k + q + 1, v]];
          let h = 0, w2 = 0;
          for (const [j, w] of V) {
            h += W.H[j] * w;
            w2 += w * w;
          }
          const e = h - p.h + room;
          if (e < 2e-3) continue;
          for (const [j, w] of V) if (w > 0.02) {
            const d = e * w / w2 + 2e-3;
            if (d > (low.get(j) || 0)) low.set(j, d);
          }
        }
      }
    }
    if (!low.size) break;
    for (const [j, d] of low) touch(j, Math.floor((W.H[j] - d) * 100) / 100);
    n += low.size;
  }
  return n;
}

// Over a tunnel the ground must hide its roof (0.3 above the road): where it dips lower it is raised a little. Not at
// the mouths, which holes() in roads.js shapes, not under water, and not under a building.
const ROOF = 0.36; // below anything that crosses over a tunnel, which keeps 0.4 above its road
export function cover(segs, touch) {
  const p = {};
  let n = 0;
  for (const s of segs) if (s.k === 2) {
    const T = ROADS[s.t], L = s.g.L, m = Math.max(1, Math.ceil(L / 0.25)), nodes = isRail(s.t) ? net.rn : net.n;
    const open = [s.a, s.b].map((id) => nodes.get(id)?.arms?.some((a) => a.s.k !== 2));
    for (let i = 0; i <= m; i++) {
      const d = L * i / m;
      if (open[0] && d < 1.8 || open[1] && d > L - 1.8) continue;
      pointAt(s, d, p);
      const want = Math.round((p.h + ROOF) * 100) / 100;
      for (const o of [-1, -0.5, 0, 0.5, 1]) {
        const fx = p.x - p.ty * o * (T.tw + 0.2), fy = p.y + p.tx * o * (T.tw + 0.2);
        for (const cy of [Math.floor(fy), Math.ceil(fy)]) for (const cx of [Math.floor(fx), Math.ceil(fx)]) {
          const j = hi(cx, cy), H = W.H[j];
          if (H === undefined || H >= want) continue;
          let busy = false, wet = H < -0.06;
          for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (inMap(cx + a, cy + b) && W.water[idx(cx + a, cy + b)]) wet = true;
          if (wet) {
            // under water the bed goes down out of the way instead, so the tube stands clear
            const bed = Math.round((p.h - 0.1) * 100) / 100;
            if (H > bed && Math.abs(o) < 1) {
              touch(j, bed);
              n++;
            }
            continue;
          }
          for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (inMap(cx + a, cy + b) && W.bid[idx(cx + a, cy + b)]) busy = true;
          // where something runs over the tunnel, that has the say
          const over = (q) => q.k < 2 && project(q.g, cx, cy).d < ROADS[q.t].tw + 0.7;
          if (busy || nearest(cx, cy, 1.6, over) || nearestRail(cx, cy, 1.6, over)) continue;
          touch(j, want);
          n++;
        }
      }
    }
  }
  return n;
}

// both sides must work with the same numbers
export function round() {
  for (const n of net.n.values()) {
    n.x = r3(n.x);
    n.y = r3(n.y);
    n.h = r3(n.h);
  }
  for (const n of net.rn.values()) {
    n.x = r3(n.x);
    n.y = r3(n.y);
    n.h = r3(n.h);
  }
  for (const s of [...net.s.values(), ...net.rs.values()]) {
    s.cx = r3(s.cx);
    s.cy = r3(s.cy);
  }
}

// Puts a whole network in order: shapes, ground, tile map. Used when a city is made or an old one converted.
export function settle(touch) {
  round();
  derive();
  levelLand(list, touch);
  raster();
  net.ver++;
  W.ver.road++;
}

// ---- rounding corners, and putting right networks from the first version ----
// Replaces the corner at a node where two roads end by a curve. ok(x, y, r): may the ground there be used?
export function fillet(n, ok) {
  const [p, q] = n.arms, S1 = p.s, S2 = q.s, T = p.T.tw <= q.T.tw ? p.T : q.T, W2 = Math.max(p.T.tw, q.T.tw);
  if (n.arms.length !== 2 || n.out || S1 === S2 || S1.ring || S2.ring || S1.hwy || S2.hwy || (S1.k === 2) !== (S2.k === 2)) return null;
  if (!p.T.b !== !q.T.b || !p.T.b && p.end === q.end) return null;
  const bend = Math.abs(turnTo(p.ang + PI, q.ang));
  if (bend < 0.05 || bend > 2.5) return null;
  const tan = Math.tan(bend / 2), t = Math.min((W2 + 1.6) * tan, S1.g.L - 0.3, S2.g.L - 0.3);
  if (t < 0.12 || t / tan < W2 + 0.2 || !ok(n.x, n.y, W2 + 1)) return null;
  const cut = (a) => {
    const s = a.s, m = splitSeg(s, a.end ? s.g.L - t : t);
    for (const z of net.s.values()) if (z.a === m.id && z.b === n.id || z.a === n.id && z.b === m.id) net.s.delete(z.id);
    return m;
  }, m1 = cut(p), m2 = cut(q), h = (m1.h + m2.h) / 2, up = h - land((m1.x + 2 * n.x + m2.x) / 4, (m1.y + 2 * n.y + m2.y) / 4);
  net.n.delete(n.id);
  const a = p.end ? m1 : m2, b = p.end ? m2 : m1;
  return addSeg(a, b, n.x, n.y, T.id, S1.k === S2.k ? S1.k : up > 0.25 ? 1 : 0, { nm: S1.nm });
}

// Two pieces of one road made into a single piece, if that hardly changes its course.
function unite(n, loose, most = 0.16) {
  const [p, q] = n.arms, T = p.T, S1 = p.s, S2 = q.s;
  if (n.arms.length !== 2 || n.out || S1 === S2 || S1.t !== S2.t || S1.k !== S2.k && (S1.k && S2.k || !loose && S1.k + S2.k > 1) || S1.ring || S2.ring || !S1.hwy !== !S2.hwy || !T.b && p.end === q.end || n.bend > 0.06) return null;
  const [x, y] = p.end === 1 && (q.end === 0 || T.b) ? [p, q] : [q, p], A = beyond(x), B = beyond(y), far = (a) => pointAt(a.s, a.end ? 0 : a.s.g.L), u = far(x), v = far(y), ka = x.end ? 1 : -1, kb = y.end ? 1 : -1;
  if (A === B || !loose && Math.abs(lerp(A.h, B.h, x.s.g.L / (x.s.g.L + y.s.g.L)) - n.h) > most) return null;
  // tangents at both ends meet in the new control point
  const ax = u.tx * ka, ay = u.ty * ka, bx = v.tx * kb, by = v.ty * kb, cr = ax * by - ay * bx;
  let c = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  if (Math.abs(cr) > 0.01) {
    const f = ((B.x - A.x) * by - (B.y - A.y) * bx) / cr, e = ((B.x - A.x) * ay - (B.y - A.y) * ax) / cr;
    if (f > 0 && e > 0) c = { x: A.x + ax * f, y: A.y + ay * f };
  }
  const g = curveTable(A, c, B), z = {};
  for (const a of [x, y]) for (let i = 0; i <= 6; i++) {
    along(a.s.g, a.s.g.L * i / 6, z);
    if (project(g, z.x, z.y).d > (loose ? 0.3 : 0.1)) return null;
  }
  const ld = [0, 1].map((d) => (S1.ld[d] + S2.ld[d]) / 2), more = { hwy: x.s.hwy, nm: x.s.nm, ld };
  net.s.delete(S1.id);
  net.s.delete(S2.id);
  net.n.delete(n.id);
  return addSeg(A, B, c.x, c.y, T.id, S1.k || S2.k, more);
}

// A merge must be over before the next node: joins up the pieces of a road where it is not.
export function roomToMerge(fresh) {
  for (let guard = 0; guard < 24; guard++) {
    derive();
    let did = null;
    for (const n of net.n.values()) if (n.slips && !n.ring && n.arms.some((p) => fresh.has(p.s.id))) {
      for (const p of n.arms) if (p.slip) {
        const q = n.arms[(n.arms.indexOf(p) + 1) % n.arms.length];
        if (apart(p, q, false) < Math.min(reach(p), reach(q)) - 0.13) continue;
        for (const a of reach(p) < reach(q) ? [p, q] : [q, p]) if (reach(a) < 9 && beyond(a).arms.length === 2) {
          const m = beyond(a), next = m.arms.find((z) => z.s !== a.s), l = a.s.g.L, b = a === p ? q : p;
          if (!next || !(did = unite(m, false, 0.36))) continue;
          // what lies past the merge keeps its height
          derive();
          const c = n.arms.find((z) => z.s === did), d = c && apart(c, b, false) + 0.5, e = d - l;
          if (c && e > 0.1 && did.g.L - d > 0.7 && next.s.g.L - e > 0.4) {
            const { s } = next, h = high(s, next.end ? s.g.L - e : e), x = splitSeg(did, c.end ? did.g.L - d : d, h);
            for (const z of net.s.values()) if (z.a === x.id || z.b === x.id) {
              fresh.add(z.id);
              if (z.a !== n.id && z.b !== n.id) z.k = s.k;
            }
          }
          break;
        }
        if (did) break;
      }
      if (did) break;
    }
    if (!did) break;
    fresh.add(did.id);
  }
  for (const n of net.n.values()) if (n.slips && n.arms.some((p) => fresh.has(p.s.id))) for (const p of n.arms) {
    fresh.add(p.s.id);
    if (!p.slip) continue;
    // a ramp whose next node lies where the two part: the same height there
    const q = n.arms[(n.arms.indexOf(p) + 1) % n.arms.length], [x, y] = leads(q, p) ? [p, q] : [q, p], m = beyond(x), t = apart(p, q, false);
    if (x.s.hwy || m.arms.length !== 2 || x.s.g.L - t > 1.3) continue;
    const e = project(y.s.g, m.x, m.y), h = high(y.s, e.s);
    if (e.s > 0.1 && e.s < y.s.g.L - 0.1 && Math.abs(h - m.h) < 0.16) {
      m.h = h;
      for (const a of m.arms) fresh.add(a.s.id);
    }
  }
}

// Networks saved before merging roads kept level: brings the newer road to the height of the one it joins for as
// long as they touch, and rounds the corners. Returns the ids of roads that changed.
export function mend(ok) {
  const fresh = new Set(net.s.keys()), tried = new Set();
  roomToMerge(fresh);
  derive();
  fresh.clear();
  // places where a road comes too close above or below another
  const tight = () => {
    let c = 0;
    const p = {};
    for (const s of list) if (s.k && !s.hwy) for (let d = 0.3; d < s.g.L; d += 0.5) {
      pointAt(s, d, p);
      for (const o of around(p.x, p.y, 1)) if (o !== s && o.a !== s.a && o.a !== s.b && o.b !== s.a && o.b !== s.b) {
        const q = project(o.g, p.x, p.y);
        if (q.d < ROADS[o.t].tw + ROADS[s.t].tw && Math.abs(high(o, q.s) - p.h) < 0.36) c++;
      }
    }
    return c;
  };
  const next = () => {
    for (const n of net.n.values()) if (n.slips && !n.ring) for (const p of n.arms) if (p.slip) {
      const q = n.arms[(n.arms.indexOf(p) + 1) % n.arms.length], key = n.id + (p.dx * 7 + q.dx).toFixed(2);
      if (tried.has(key)) continue;
      tried.add(key);
      return [n, p, q];
    }
  };
  for (let guard = 0; guard < 80; guard++) {
    const at = next();
    if (!at) break;
    const [n, p, q] = at, [x, y] = !q.s.hwy && (p.s.hwy || !p.main && q.main === false && q.s.id > p.s.id || p.main && !q.main) ? [q, p] : [p, q], before = packNet(), was = tight(), done = [];
    if (x.s.hwy || x.s.ring) continue;
    let arm = x, good = false;
    for (let k = 0; k < 6; k++) {
      const t = apart(arm, y, false) + 0.25, L = arm.s.g.L, s = arm.s, end = beyond(arm), X = pointAt(s, arm.end ? Math.max(0, L - t) : Math.min(t, L)), e = project(y.s.g, X.x, X.y), want = high(y.s, e.s), dh = Math.abs(end.h - want);
      if (k === 0 && L - t > 0.3 && Math.abs(X.h - want) < 0.05) break;
      if (L - t < Math.max(0.7, dh / 0.22 + (s.k === 2 ? 1.3 : 0))) {
        // not enough of this road left to rise or sink in: take in the next piece
        const z = end.arms.length === 2 && unite(end, true);
        if (z) {
          derive();
          arm = net.n.get(n.id).arms.find((a) => a.s === z);
          if (arm) continue;
        }
        if (!z && L - t > 0.7 && dh / (L - t) < 0.34) good = true;
        else break;
      }
      if (end.h < 0.2 && s.k === 1) break;
      if (s.k === 2) {
        // tunnels that come up in the water are left for the player to draw again
        let sea = 0;
        for (let d = 0; d <= L; d += 0.5) {
          const c = along(s.g, d);
          if (land(c.x, c.y) < 0.15) sea++;
        }
        if (sea) break;
      }
      const deep = s.k === 2, m = splitSeg(s, arm.end ? L - t : t, want), far = [...net.s.values()].find((z) => (z.a === m.id || z.b === m.id) && z.a !== n.id && z.b !== n.id);
      for (const z of net.s.values()) if (z.a === m.id || z.b === m.id) {
        if (z !== far) z.k = y.s.k;
        done.push(z.id);
      }
      good = true;
      if (deep && far) {
        // a cutting first, then the tunnel where there is ground enough above it
        const l = far.g.L, up = far.a === m.id;
        let d = 0.3;
        for (; d < l - 1; d += 0.1) {
          const c = along(far.g, up ? d : l - d);
          if (land(c.x, c.y) < 0.15) d = l;
          else if (land(c.x, c.y) - lerp(want, end.h, d / l) > 0.5) break;
        }
        if (d >= l - 1) good = false;
        else {
          const c = splitSeg(far, up ? d : l - d, lerp(want, end.h, d / l));
          for (const z of net.s.values()) if (z.a === c.id || z.b === c.id) {
            if (z.a === m.id || z.b === m.id) z.k = 0;
            done.push(z.id);
          }
        }
      }
      break;
    }
    derive();
    if (!good || tight() > was) {
      unpackNet(before);
      derive();
    } else for (const id of [...done, y.s.id]) fresh.add(id);
  }
  for (const n of [...net.n.values()]) if (net.n.has(n.id) && n.arms.length === 2 && !(n.arms[0].s.grid && n.arms[1].s.grid)) {
    const ids = n.arms.map((a) => net.n.get(a.end ? a.s.a : a.s.b)), s = fillet(n, ok);
    if (!s) continue;
    derive();
    for (const a of [...net.n.get(s.a).arms, ...net.n.get(s.b).arms]) fresh.add(a.s.id);
  }
  roomToMerge(fresh);
  round();
  derive();
  return fresh;
}

// ---- old cities: a map of road tiles becomes a network ----
export function fromTiles(road, hwy) {
  clearNet();
  const R = (x, y) => inMap(x, y) ? road[idx(x, y)] : 0, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const H = (x, y) => {
    const a = (corner(x, y) + corner(x + 1, y) + corner(x, y + 1) + corner(x + 1, y + 1)) / 4, lo = Math.min(corner(x, y), corner(x + 1, y), corner(x, y + 1), corner(x + 1, y + 1));
    return lo < -0.06 ? Math.max(a + LIFT, OVERWATER) : a + LIFT;
  };
  const wet = (x, y) => !!W.water[idx(x, y)];
  const key = new Map(), node = (x, y) => {
    const i = idx(x, y);
    let n = key.get(i);
    if (!n) key.set(i, n = addNode(x + 0.5, y + 0.5, H(x, y)));
    return n;
  };
  const arms = (x, y) => D.filter(([a, b]) => R(x + a, y + b)).length;
  const stop = (x, y) => {
    const t = R(x, y), m = D.map(([a, b]) => R(x + a, y + b)), n = m.filter(Boolean).length;
    if (n !== 2) return true;
    if (!(m[0] && m[2] || m[1] && m[3])) return true;
    const nb = D.filter((d, k) => m[k]);
    return nb.some(([a, b]) => R(x + a, y + b) !== t && R(x + a, y + b) < t && arms(x + a, y + b) < 3 || hwy[idx(x + a, y + b)] !== hwy[idx(x, y)] || !wet(x, y) && wet(x + a, y + b));
  };
  const done = new Set();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!R(x, y) || !stop(x, y)) continue;
    for (const [a, b] of D) {
      let X = x, Y = y, from = node(x, y), run = 0, water = wet(x, y), t = 0, hw = 0;
      if (!R(x + a, y + b)) continue;
      if (done.has(idx(x, y) * 8 + D.indexOf(D.find((d) => d[0] === a && d[1] === b)))) continue;
      const path = [[x, y]];
      while (R(X + a, Y + b)) {
        X += a;
        Y += b;
        path.push([X, Y]);
        if (stop(X, Y)) break;
      }
      done.add(idx(X, Y) * 8 + D.findIndex((d) => d[0] === -a && d[1] === -b));
      const types = path.slice(1, -1).map(([p, q]) => R(p, q));
      t = types.length ? types[0] : arms(x, y) > 2 && arms(X, Y) < 3 ? R(X, Y) : arms(X, Y) > 2 && arms(x, y) < 3 ? R(x, y) : Math.min(R(x, y), R(X, Y));
      hw = path.every(([p, q]) => hwy[idx(p, q)]) ? 1 : 0;
      let px = x, py = y;
      for (let i = 1; i < path.length; i++) {
        const [cx, cy] = path[i];
        run++;
        water ||= wet(cx, cy);
        const end = i === path.length - 1, nextWet = !end && !wet(cx, cy) && (wet(...path[i + 1]) || wet(...path[i - 1]));
        if (!end && run < 5 && !nextWet) continue;
        const to = node(cx, cy);
        addSeg(from, to, (px + cx + 1) / 2, (py + cy + 1) / 2, t, water ? 1 : 0, hw ? { hwy: 1 } : 0);
        from = to;
        px = cx;
        py = cy;
        run = 0;
        water = wet(cx, cy);
      }
    }
  }
  return outside(key.get(idx(0, HALF)));
}

// the regional highway, from the edge of the map to the edge of the region
export function outside(n) {
  if (!n) return;
  const Y = HALF + 0.5;
  let prev = n;
  for (let x = -7.5; x >= -56; x -= 8) {
    const u = Math.max(-56, x), w = land(u, Y), wetMid = Math.min(land((prev.x + u) / 2, Y), land((prev.x + u) / 2 + 2, Y), land((prev.x + u) / 2 - 2, Y), w, land(prev.x, Y)) < -0.02;
    const q = addNode(u, Y, Math.max(softLand(u, Y) + LIFT, w < 0.1 ? OVERWATER : 0.1));
    addSeg(q, prev, (prev.x + u) / 2, Y, 3, wetMid ? 1 : 0, { hwy: 1 });
    prev = q;
  }
  prev.out = 1;
}

export const gate = () => {
  for (const n of net.n.values()) if (n.out) return n;
  return null;
};

// ---- saving ----
const r3 = (v) => Math.round(v * 1000) / 1000;
// v: 2 since bends are rounded and merging roads keep level; mend() in lay.js puts older ones right
export const packNet = () => ({ v: 2, i: net.nid, n: [...net.n.values()].map((n) => [n.id, r3(n.x), r3(n.y), r3(n.h), n.lt || 0, n.out || 0]), s: [...net.s.values()].map((s) => [s.id, s.a, s.b, r3(s.cx), r3(s.cy), s.t, s.k, (s.hwy ? 1 : 0) + (s.ring ? 2 : 0), ...s.nm ? [s.nm] : []]), r: net.rb.map((o) => [r3(o.x), r3(o.y), r3(o.r), r3(o.h)]), ...net.cn.length ? { c: net.cn.map((c) => [c.id, c.t, r3(c.x0), r3(c.y0), r3(c.cx), r3(c.cy), r3(c.x1), r3(c.y1)]) } : {}, ...net.li.length ? { l: net.li.map((l) => [l.id, l.t, r3(l.x0), r3(l.y0), r3(l.x1), r3(l.y1)]) } : {}, ...packRails(r3) });

export function unpackNet(o) {
  const old = new Map([...net.s].map(([k, s]) => [k, s.ld]));
  clearNet();
  for (const [id, x, y, h, lt, out] of o.n) net.n.set(id, { id, x, y, h, ...lt ? { lt } : 0, ...out ? { out } : 0 });
  for (const [id, a, b, cx, cy, t, k, f, nm] of o.s) if (net.n.has(a) && net.n.has(b) && ROADS[t]) net.s.set(id, { id, a, b, cx, cy, t, k, ld: old.get(id) || [0, 0], ...f & 1 ? { hwy: 1 } : 0, ...f & 2 ? { ring: 1 } : 0, ...nm ? { nm } : 0 });
  net.rb = (o.r || []).map(([x, y, r, h]) => ({ x, y, r, h }));
  net.cn = (o.c || []).map(([id, t, x0, y0, cx, cy, x1, y1]) => ({ id, t, x0, y0, cx, cy, x1, y1 }));
  net.li = (o.l || []).filter((l) => LINES[l[1]]).map(([id, t, x0, y0, x1, y1]) => ({ id, t, x0, y0, x1, y1 }));
  unpackRails(o);
  let m = (o.i || 1) - 1;
  for (const k of net.n.keys()) if (k > m) m = k;
  for (const k of net.s.keys()) if (k > m) m = k;
  for (const k of net.rs.keys()) if (k > m) m = k;
  for (const k of net.rn.keys()) if (k > m) m = k;
  net.nid = m + 1;
}

// ---- finding a way ----
// Roads are travelled as codes: seg.i * 2 + (0 from a to b, 1 back). An end is { s: segment, p: distance along, side }.
let cost = new Float32Array(0), prev = new Int32Array(0), mark = new Int32Array(0), stampR = 0, hp = [], hk = [];
const push = (v, k) => {
  let i = hp.length;
  hp.push(v);
  while (i) {
    const p = i - 1 >> 1;
    if (hk[p] <= k) break;
    hp[i] = hp[p];
    hk[i] = hk[p];
    i = p;
  }
  hp[i] = v;
  hk[i] = k;
};
const pop = () => {
  const t = hp[0], v = hp.pop(), n = hp.length, k = hk[n];
  if (n) {
    let i = 0;
    for (; ; ) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && hk[c + 1] < hk[c]) c++;
      if (hk[c] >= k) break;
      hp[i] = hp[c];
      hk[i] = hk[c];
      i = c;
    }
    hp[i] = v;
    hk[i] = k;
  }
  return t;
};

// time to drive a tile. jam: count the expected traffic; 2: also the queues cars on the page see right now (s.lv,
// which only the page has, so the simulation is never touched by it)
export const slow = (s, d, jam) => {
  const T = ROADS[s.t], c = jam ? s.ld[d] / (T.cap * (T.b ? 0.5 : 1)) : 0;
  return (1 + 2.2 * Math.min(1.6, c) ** 2) / T.sp + (jam === 2 && s.lv ? s.lv[d] : 0);
};
export const canGo = (s, d) => d === 0 || ROADS[s.t].b > 0;
// may a car leave or reach this spot while travelling in direction d?
const sideOk = (e, d) => !e.side || ROADS[e.s.t].med === 0 && ROADS[e.s.t].b > 0 || ROADS[e.s.t].b === 0 || (d === 0 ? e.side > 0 : e.side < 0);

// foot: on foot, where one-way signs do not count and highways are closed. from.d: only leave in this direction.
export function route(from, to, jam = true, foot = false) {
  if (!from?.s || !to?.s || from.s.i === undefined || to.s.i === undefined) return null;
  const n2 = list.length * 2;
  if (cost.length < n2) {
    cost = new Float32Array(n2 * 2);
    prev = new Int32Array(n2 * 2);
    mark = new Int32Array(n2 * 2);
  }
  stampR++;
  hp.length = 0;
  const goal = (c) => {
    const s = list[c >> 1];
    return s === to.s;
  };
  const tx = along(to.s.g, to.p), est = (n) => Math.hypot(n.x - tx.x, n.y - tx.y) / 2.95;
  let best = -1, bc = 1e9;
  for (const d of [0, 1]) {
    if (!foot && !canGo(from.s, d) || from.d !== undefined && from.d !== d) continue;
    const sd = sideOk(from, d) ? from.side && (d === 0 ? from.side < 0 : from.side > 0) ? 0.8 : 0 : 9, c = from.s.i * 2 + d, k = slow(from.s, d, jam);
    if (from.s === to.s && (d === 0 ? to.p > from.p + 0.3 : to.p < from.p - 0.3) && sideOk(to, d)) {
      const g = Math.abs(to.p - from.p) * k + sd;
      if (g < bc) {
        bc = g;
        best = c;
      }
      continue;
    }
    const g = (d === 0 ? from.s.g.L - from.p : from.p) * k + sd;
    cost[c] = g;
    mark[c] = stampR;
    prev[c] = -1;
    push(c, g + est(net.n.get(d === 0 ? from.s.b : from.s.a)));
  }
  if (best >= 0) return [best];
  let it = 0;
  while (hp.length && it++ < 6e3) {
    const c = pop();
    if (c < 0) {
      const p = [];
      for (let q = -c - 1; q >= 0 && p.length < 4e3; q = prev[q]) p.push(q);
      return p.length > 1 ? p.reverse() : null;
    }
    const s = list[c >> 1], d = c & 1, n = net.n.get(d ? s.a : s.b), g = cost[c];
    for (const a of n.arms) {
      const e = a.end;
      if (a.s === s && n.arms.length > 1 && !(s.a === s.b)) continue;
      if (foot ? ROADS[a.s.t].cls > 2 || a.s.k === 2 : !canGo(a.s, e)) continue;
      const q = a.s.i * 2 + e, k = slow(a.s, e, jam);
      const dx = d ? -s.g.TX[0] : s.g.TX[s.g.m], dy = d ? -s.g.TY[0] : s.g.TY[s.g.m], cr = dx * a.dy - dy * a.dx, dt = dx * a.dx + dy * a.dy;
      let t = n.kind === "cross" ? n.ring ? 0.1 : dt > 0.7 ? 0.25 : cr > 0 ? 0.5 : 0.9 : 0;
      if (jam === 2 && n.kind === "cross") t += n.ctl === 1 ? 0.5 : n.ctl === 3 ? 0.4 : n.ctl === 2 && !(n.arms.find((x) => x.s === s)?.main ?? ROADS[s.t].cls >= Math.max(...n.arms.map((x) => x.T.cls))) ? 0.35 : 0;
      if (dt < -0.85) t += 4;
      if (goal(q)) {
        const ng = g + t + (e === 0 ? to.p : a.s.g.L - to.p) * k + (sideOk(to, e) ? 0 : 6);
        if (ng < bc) {
          bc = ng;
          if (mark[q] !== stampR || ng < cost[q]) {
            prev[q] = c;
            mark[q] = stampR;
            cost[q] = ng;
          }
          push(-q - 1, ng);
        }
        continue;
      }
      const ng = g + t + a.s.g.L * k;
      if (mark[q] !== stampR || ng < cost[q] - 1e-6) {
        mark[q] = stampR;
        cost[q] = ng;
        prev[q] = c;
        push(q, ng + est(net.n.get(e === 0 ? a.s.b : a.s.a)));
      }
    }
  }
  return null;
}

// sum of road length, for goals and the budget
export function roadLength(ok) {
  let n = 0;
  for (const s of net.s.values()) if (!s.hwy && (!ok || ok(s))) n += s.g?.L || 0;
  return n;
}
