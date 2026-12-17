// Brightwater: net.js
// The road network: nodes joined by curved segments, at any angle and at different heights. Runs on the page and
// in the worker, so no three.js here. Positions are in tiles (0..N); heights are world units.
// A segment is a quadratic curve a -> (cx, cy) -> b. k: 0 on the ground, 1 bridge or flyover, 2 tunnel.
import { G, M, N, clamp, idx, inMap, lerp, sstep } from "./util.js";
import { W, corner, hi } from "./world.js";
import { ROADS } from "./roadinfo.js";

export const net = { n: new Map(), s: new Map(), rb: [], nid: 1, ver: 1 };
export const LEVEL = 0.5, DEEP = 0.62, OVERWATER = 0.45, LIFT = 0.035;
const PI = Math.PI, CELL = 4, CW = G / CELL;
let hash = Array.from({ length: CW * CW }, () => []);
export let list = []; // segments in order; seg.i is the index

// ---- heights of the land, in tile coordinates ----
export function land(u, v) {
  const fx = clamp(u + M, 0, G - 1e-3), fy = clamp(v + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, a = fx - x, b = fy - y, H = W.H, q = G + 1, i = y * q + x;
  return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + q] * (1 - a) + H[i + q + 1] * a) * b;
}
export function softLand(u, v, r = 1.3) {
  let s = land(u, v) * 2, n = 2;
  for (let k = 0; k < 8; k++) {
    s += land(u + Math.cos(k * PI / 4) * r, v + Math.sin(k * PI / 4) * r);
    n++;
  }
  return s / n;
}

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
function apart(p, r) {
  const A = p.s.g, B = r.s.g, m = Math.min(A.L, B.L) * 0.85, need = p.T.tw + r.T.tw + 0.02;
  let t = 0.3;
  for (; t < m; t += 0.12) {
    along(A, p.end ? A.L - t : t, pA);
    along(B, r.end ? B.L - t : t, pB);
    if (Math.hypot(pA.x - pB.x, pA.y - pB.y) >= need) break;
  }
  return Math.min(t, m);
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
    s.slip = 0;
  }
  for (const n of net.n.values()) {
    const A = n.arms.sort((p, q) => p.ang - q.ang), d = A.length;
    for (const p of A) {
      const o = net.n.get(p.end ? p.s.a : p.s.b);
      p.gr = (o.h - n.h) / p.s.g.L;
    }
    for (const p of A) {
      const m = d === 1 ? p.gr : d === 2 ? (A[0].gr - A[1].gr) / 2 * (p === A[0] ? 1 : -1) : 0;
      if (p.end) p.s.mb = -m;
      else p.s.ma = m;
    }
    n.ring = A.some((p) => p.s.ring);
    n.bend = 0;
    if (d === 2) {
      n.bend = Math.abs(turnTo(A[0].ang + PI, A[1].ang));
      const same = A[0].s.t === A[1].s.t;
      n.kind = n.bend < 0.05 && same ? "run" : same ? "bend" : "join";
      for (const p of A) {
        const r = Math.max(p.T.tw, 0.5);
        p.trim = n.kind === "run" ? 0 : n.kind === "bend" ? r * Math.tan(n.bend / 2) : 0.28 + r * Math.tan(Math.min(n.bend, 2) / 2);
      }
    } else if (d === 1) {
      n.kind = "end";
      A[0].trim = 0;
    } else {
      n.kind = "cross";
      for (const p of A) p.trim = 0.16;
      for (let q = 0; q < d; q++) {
        const p = A[q], r = A[(q + 1) % d];
        let th = r.ang - p.ang;
        if (th <= 0) th += 2 * PI;
        p.next = th;
        if (th > 2.95) continue;
        if (th < 0.75) {
          // side by side at first, as slip roads are: the junction lasts until there is room between them
          const t = apart(p, r);
          p.s.slip |= 1 << p.end;
          r.s.slip |= 1 << r.end;
          p.trim = Math.max(p.trim, t);
          r.trim = Math.max(r.trim, t);
          continue;
        }
        const sn = Math.max(0.2, Math.sin(th)), c = Math.cos(th), rc = p.T.cls > 2 || r.T.cls > 2 ? 0.02 : 0.1;
        p.trim = Math.max(p.trim, (r.T.hw + p.T.hw * c) / sn + rc, (r.T.tw + p.T.tw * c) / sn);
        r.trim = Math.max(r.trim, (p.T.hw + r.T.hw * c) / sn + rc, (p.T.tw + r.T.tw * c) / sn);
      }
    }
    for (const p of A) p.s.trim[p.end] = p.trim;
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
  }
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
  for (const o of net.rb) for (let y = Math.floor(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.floor(o.x - o.r); x <= o.x + o.r; x++) if (inMap(x, y) && Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y) < o.r && !W.road[idx(x, y)]) W.edge[idx(x, y)] = 1;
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
  for (const s of segs) for (let i = 0; i <= s.g.m; i++) for (const o of around(s.g.X[i], s.g.Y[i], 3)) all.add(o);
  const mine = new Set(segs);
  const near = new Set();
  for (const s of segs) if (s.k < 2) each(s, ROADS[s.t].tw + 3, (x, y) => near.add(hi(x, y)));
  const mouths = new Map();
  for (const s of all) if (s.k === 0) for (const id of [s.a, s.b]) {
    const n = net.n.get(id);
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
  return n + uncover(all, touch);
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

// both sides must work with the same numbers
export function round() {
  for (const n of net.n.values()) {
    n.x = r3(n.x);
    n.y = r3(n.y);
    n.h = r3(n.h);
  }
  for (const s of net.s.values()) {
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
  return outside(key.get(idx(0, 64)));
}

// the regional highway, from the edge of the map to the edge of the region
export function outside(n) {
  if (!n) return;
  let prev = n;
  for (let x = -7.5; x >= -56; x -= 8) {
    const u = Math.max(-56, x), w = land(u, 64.5), wetMid = Math.min(land((prev.x + u) / 2, 64.5), land((prev.x + u) / 2 + 2, 64.5), land((prev.x + u) / 2 - 2, 64.5), w, land(prev.x, 64.5)) < -0.02;
    const q = addNode(u, 64.5, Math.max(softLand(u, 64.5) + LIFT, w < 0.1 ? OVERWATER : 0.1));
    addSeg(q, prev, (prev.x + u) / 2, 64.5, 3, wetMid ? 1 : 0, { hwy: 1 });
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
export const packNet = () => ({ i: net.nid, n: [...net.n.values()].map((n) => [n.id, r3(n.x), r3(n.y), r3(n.h), n.lt || 0, n.out || 0]), s: [...net.s.values()].map((s) => [s.id, s.a, s.b, r3(s.cx), r3(s.cy), s.t, s.k, (s.hwy ? 1 : 0) + (s.ring ? 2 : 0), ...s.nm ? [s.nm] : []]), r: net.rb.map((o) => [r3(o.x), r3(o.y), r3(o.r), r3(o.h)]) });

export function unpackNet(o) {
  const old = new Map([...net.s].map(([k, s]) => [k, s.ld]));
  clearNet();
  for (const [id, x, y, h, lt, out] of o.n) net.n.set(id, { id, x, y, h, ...lt ? { lt } : 0, ...out ? { out } : 0 });
  for (const [id, a, b, cx, cy, t, k, f, nm] of o.s) if (net.n.has(a) && net.n.has(b) && ROADS[t]) net.s.set(id, { id, a, b, cx, cy, t, k, ld: old.get(id) || [0, 0], ...f & 1 ? { hwy: 1 } : 0, ...f & 2 ? { ring: 1 } : 0, ...nm ? { nm } : 0 });
  net.rb = (o.r || []).map(([x, y, r, h]) => ({ x, y, r, h }));
  let m = (o.i || 1) - 1;
  for (const k of net.n.keys()) if (k > m) m = k;
  for (const k of net.s.keys()) if (k > m) m = k;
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

const slow = (s, d, jam) => {
  const T = ROADS[s.t], c = jam ? s.ld[d] / (T.cap * (T.b ? 0.5 : 1)) : 0;
  return (1 + 2.2 * Math.min(1.6, c) ** 2) / T.sp;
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
