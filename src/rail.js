// Brightwater: rail.js
// Railways: a network of their own beside the roads. net.rn holds their nodes, net.rs their tracks, in the same
// shape as roads (a curve a -> (cx, cy) -> b, type t, kind k: 0 ground, 1 bridge, 2 tunnel). Cars, people and
// buildings never use them; where a road crosses a track on the level there is no node, only a crossing (s.xs).
// Both sides.
import { G, M, N, clamp, idx, inMap } from "./util.js";
import { W } from "./world.js";
import { ROADS } from "./roadinfo.js";
import { along, around, curveTable, high, list, net, project } from "./net.js";

export const isRail = (t) => !!ROADS[t]?.rail;
export let rails = [];
let hash = [];
const CELL = 4, PI = Math.PI;
let CW = 0;
const cellOf = (v) => clamp((v + M) / CELL | 0, 0, CW - 1);

export function aroundRail(u, v, r = 0) {
  const out = new Set();
  if (!CW) return out;
  for (let y = cellOf(v - r); y <= cellOf(v + r); y++) for (let x = cellOf(u - r); x <= cellOf(u + r); x++) for (const s of hash[y * CW + x]) out.add(s);
  return out;
}

export function nearestRail(u, v, max, ok) {
  let b = null;
  for (const s of aroundRail(u, v, max + 1)) {
    if (ok && !ok(s)) continue;
    const p = project(s.g, u, v);
    if (p.d <= max && (!b || p.d < b.d)) b = { ...p, seg: s };
  }
  return b;
}

export function railNodeNear(u, v, r, ok) {
  let b = null, bd = r;
  for (const s of aroundRail(u, v, r + 1)) for (const n of [net.rn.get(s.a), net.rn.get(s.b)]) {
    const d = Math.hypot(n.x - u, n.y - v);
    if (d < bd && (!ok || ok(n))) {
      bd = d;
      b = n;
    }
  }
  return b;
}

export function shapeRail(s) {
  const a = net.rn.get(s.a), b = net.rn.get(s.b), key = `${a.x},${a.y},${s.cx},${s.cy},${b.x},${b.y}`;
  if (s.key !== key) {
    s.key = key;
    s.g = curveTable(a, { x: s.cx, y: s.cy }, b);
  }
  return s.g;
}

export function addRailNode(x, y, h) {
  const n = { id: net.nid++, x, y, h };
  net.rn.set(n.id, n);
  return n;
}

export function addRail(a, b, cx, cy, t, k = 0) {
  const s = { id: net.nid++, a: a.id, b: b.id, cx, cy, t, k, ld: [0, 0] };
  net.rs.set(s.id, s);
  return s;
}

const mid = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
// splits a track at distance d, the way splitSeg does a road
export function splitRail(s, d, param) {
  const a = net.rn.get(s.a), b = net.rn.get(s.b), c = { x: s.cx, y: s.cy }, t = param(a, c, b, shapeRail(s), d), p = mid(a, c, t), q = mid(c, b, t), m = mid(p, q, t);
  const n = addRailNode(m.x, m.y, s.ha === undefined ? a.h + (b.h - a.h) * t : high(s, d));
  net.rs.delete(s.id);
  const s1 = addRail(a, n, p.x, p.y, s.t, s.k), s2 = addRail(n, b, q.x, q.y, s.t, s.k);
  for (const z of [s1, s2]) shapeRail(z);
  s1.ha = a.h;
  s1.hb = s2.ha = n.h;
  s2.hb = b.h;
  s1.ma = s1.mb = s2.ma = s2.mb = 0;
  return n;
}

export function dropRail(s) {
  net.rs.delete(s.id);
  for (const id of [s.a, s.b]) {
    let used = false;
    for (const q of net.rs.values()) if (q.a === id || q.b === id) {
      used = true;
      break;
    }
    if (!used) net.rn.delete(id);
  }
}

const turn = (a, b) => {
  let d = b - a;
  while (d > PI) d -= 2 * PI;
  while (d < -PI) d += 2 * PI;
  return d;
};

// Shapes, slopes, the spatial index and the level crossings. Runs at the end of derive() in net.js.
export function deriveRails() {
  CW = G / CELL;
  hash = Array.from({ length: CW * CW }, () => []);
  rails = [...net.rs.values()];
  for (const n of net.rn.values()) n.arms = [];
  for (const s of rails) {
    const g = shapeRail(s), a = net.rn.get(s.a), b = net.rn.get(s.b), T = ROADS[s.t];
    s.ha = a.h;
    s.hb = b.h;
    s.trim = [0, 0];
    s.side = [[0, 0], [0, 0]];
    s.slip = s.face = 0;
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
  }
  // the slope through a node is shared by the tracks that run straight through it
  for (const n of net.rn.values()) {
    const A = n.arms, d = A.length;
    for (const p of A) p.gr = ((p.end ? p.s.ha : p.s.hb) - n.h) / p.s.g.L;
    let main = A.length === 2 ? [A[0], A[1]] : null, best = 0.5;
    if (d > 2) for (let i = 0; i < d; i++) for (let j = i + 1; j < d; j++) {
      const u = Math.abs(turn(A[i].ang + PI, A[j].ang));
      if (u < best) {
        best = u;
        main = [A[i], A[j]];
      }
    }
    n.kind = d === 1 ? "end" : d === 2 ? "run" : "switch";
    for (const p of A) {
      const m = d === 1 ? p.gr : main ? (main[0].gr - main[1].gr) / 2 * (p.dx * (main[0].dx - main[1].dx) + p.dy * (main[0].dy - main[1].dy)) / 2 : 0;
      if (p.end) p.s.mb = -m;
      else p.s.ma = m;
    }
  }
  // level crossings: where a road meets a track at the same height
  for (const s of list) s.xs = null;
  for (const s of rails) {
    s.xs = [];
    if (s.k) continue;
    const near = new Set();
    for (let d = 0; d <= s.g.L + 1; d += 1.5) {
      const p = along(s.g, d);
      for (const r of around(p.x, p.y, 1.5)) if (r.k === 0) near.add(r);
    }
    for (const r of near) for (const c of cuts(s.g, r.g)) {
      if (Math.abs(high(s, c.a) - high(r, c.b)) > 0.2) continue;
      const e = along(s.g, c.a), f = along(r.g, c.b), sin = Math.max(0.3, Math.abs(e.tx * f.ty - e.ty * f.tx));
      const x = { rail: s, road: r, d: c.a, sd: c.b, x: e.x, y: e.y, rw: ROADS[r.t].tw / sin, tw: ROADS[s.t].tw / sin };
      s.xs.push(x);
      (r.xs ||= []).push(x);
    }
  }
}

// where two curve tables cross: distances along each
export function cuts(g, h) {
  const out = [];
  for (let i = 0; i < g.m; i++) {
    const ax = g.X[i], ay = g.Y[i], ex = g.X[i + 1] - ax, ey = g.Y[i + 1] - ay;
    for (let j = 0; j < h.m; j++) {
      const cx = h.X[j], cy = h.Y[j], dx = h.X[j + 1] - cx, dy = h.Y[j + 1] - cy, cr = ex * dy - ey * dx;
      if (Math.abs(cr) < 1e-9) continue;
      const t = ((cx - ax) * dy - (cy - ay) * dx) / cr, w = ((cx - ax) * ey - (cy - ay) * ex) / cr;
      if (t < -1e-6 || t > 1 + 1e-6 || w < -1e-6 || w > 1 + 1e-6) continue; // a crossing right on a node counts
      const a = (i + t) / g.m * g.L, b = (j + w) / h.m * h.L;
      if (!out.some((o) => Math.abs(o.a - a) < 0.3)) out.push({ a, b });
    }
  }
  return out;
}

// the tiles under the railways: nothing may be built there or face them (3 in W.road, as beside a highway)
export function rasterRails() {
  const p = {};
  for (const s of rails) {
    const T = ROADS[s.t], L = s.g.L, n = Math.max(1, Math.ceil(L / 0.22)), r = Math.ceil(T.tw + 0.8), seen = new Set();
    s.tiles = [];
    s.clear = []; // trees here would stand on the ballast
    s.grid = 0;
    for (let q = 0; q <= n; q++) {
      along(s.g, L * q / n, p);
      const cx = Math.floor(p.x), cy = Math.floor(p.y);
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (!inMap(x, y)) continue;
        const i = idx(x, y), d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        if (d < T.tw + 0.55 && s.k < 2 && !s.clear.includes(i)) s.clear.push(i);
        if (d < T.tw + 0.12) {
          if (!seen.has(i)) {
            seen.add(i);
            s.tiles.push(i);
          }
          if (s.k === 0 && !W.road[i]) W.road[i] = 3;
          if (s.k === 1) W.over[i] = 1;
        }
      }
    }
  }
}

// The track along the back of a station: { s, d } or null. x, y, w, d: its box; rot: the way it faces.
const FRONT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
// the track along the back of a station or freight terminal: { s, d, dist }, or null. o: set at an angle
const frontOf = (rot) => [Math.sin(rot * Math.PI / 2), Math.cos(rot * Math.PI / 2)];
export function stationTrack(x, y, w, d, rot, o) {
  const cx = x + w / 2, cy = y + d / 2, [fx, fy] = o ? frontOf(rot) : FRONT[Math.round(rot) % 4], half = o ? d / 2 : Math.abs(fx) * w / 2 + Math.abs(fy) * d / 2;
  let best = null;
  for (const s of aroundRail(cx, cy, half + 2)) {
    if (s.k) continue;
    const p = project(s.g, cx, cy), T = ROADS[s.t], e = along(s.g, p.s);
    if (p.d > half + T.tw + 0.7 || p.d < half + T.tw - 0.35 || Math.abs(e.tx * fy - e.ty * fx) < 0.94) continue;
    if ((e.x - cx) * fx + (e.y - cy) * fy > -0.4) continue; // in front, not behind
    if (p.s < 0.3 || p.s > s.g.L - 0.3 && !(net.rn.get(s.b).arms?.length === 2)) continue;
    if (!best || p.d < best.dist) best = { s, d: p.s, dist: p.d };
  }
  return best;
}

// Spots for a station (w along the track, d deep) beside the track nearest (u, v), on the side (u, v) is on, nearest
// first: { x, y, r, o, w, d }. Square to the map where the track is, at an angle beside a curved or slanting one.
export function stationSpots(u, v, w, d) {
  const hit = nearestRail(u, v, d + 3.5, (s) => !s.k);
  if (!hit) return [];
  const s = hit.seg, T = ROADS[s.t], e = along(s.g, hit.s), side = (u - e.x) * e.ty - (v - e.y) * e.tx > 0 ? 1 : -1;
  // the front faces away from the track
  const nx = e.ty * side, ny = -e.tx * side, out = [], gap = T.tw + d / 2 + 0.05;
  const square = Math.abs(e.tx) > 0.985 || Math.abs(e.ty) > 0.985;
  for (const k of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3]) {
    const t = hit.s + k;
    if (t < 0.3 || t > s.g.L - 0.3) continue;
    const q = along(s.g, t), cx = q.x + nx * gap, cy = q.y + ny * gap;
    if (square) {
      const r = FRONT.findIndex(([fx, fy]) => fx * nx + fy * ny > 0.9), W2 = r % 2 ? d : w, D2 = r % 2 ? w : d;
      out.push({ x: Math.round(cx - W2 / 2), y: Math.round(cy - D2 / 2), r, o: 0, w: W2, d: D2 });
      // rounding may leave it a little too far out or too close in: try the tile on either side too
      out.push({ x: Math.round(cx - W2 / 2 - nx), y: Math.round(cy - D2 / 2 - ny), r, o: 0, w: W2, d: D2 });
      out.push({ x: Math.round(cx - W2 / 2 + nx), y: Math.round(cy - D2 / 2 + ny), r, o: 0, w: W2, d: D2 });
    } else out.push({ x: cx - w / 2, y: cy - d / 2, r: Math.atan2(nx, ny) / (Math.PI / 2), o: 1, w, d });
  }
  return out;
}

// Which stations and freight terminals have trains: { ok: those that reach another of their kind or the edge of the
// map, out: those that reach the edge, where the railway runs on into the region }
let railKey = "", railSet = { ok: new Set(), out: new Set(), at: new Map() };
export const edgeOf = (n) => n.arms?.length === 1 && (n.x < 1.2 || n.y < 1.2 || n.x > N - 1.2 || n.y > N - 1.2);
export function railed(B) {
  const st = B.filter((b) => b.st), k = net.ver + ":" + st.map((b) => b.id + "." + b.st).join();
  if (k === railKey) return railSet;
  const P = new Map(), f = (q) => {
    while (P.has(q) && P.get(q) !== q) q = P.get(q);
    return q;
  };
  for (const s of net.rs.values()) {
    const a = f(s.a), b = f(s.b);
    if (a !== b) P.set(a, b);
  }
  const edge = new Set([...net.rn.values()].filter(edgeOf).map((n) => f(n.id))), at = new Map(), n = new Map();
  for (const b of st) {
    const q = stationTrack(b.x, b.y, b.w, b.d, b.rot, b.o);
    if (!q) continue;
    const g = f(q.s.a) + ":" + b.st;
    at.set(b.id, g);
    n.set(g, (n.get(g) || 0) + 1);
  }
  railKey = k;
  const out = new Set([...at].filter(([, g]) => edge.has(+g.split(":")[0])).map(([id]) => id));
  railSet = { ok: new Set([...at].filter(([id, g]) => n.get(g) > 1 || out.has(id)).map(([id]) => id)), out, at };
  return railSet;
}

export const packRails = (r3) => net.rs.size ? { rn: [...net.rn.values()].map((n) => [n.id, r3(n.x), r3(n.y), r3(n.h)]), rs: [...net.rs.values()].map((s) => [s.id, s.a, s.b, r3(s.cx), r3(s.cy), s.t, s.k]) } : {};
export function unpackRails(o) {
  net.rn = new Map((o.rn || []).map(([id, x, y, h]) => [id, { id, x, y, h }]));
  net.rs = new Map((o.rs || []).filter((q) => net.rn.has(q[1]) && net.rn.has(q[2]) && isRail(q[5])).map(([id, a, b, cx, cy, t, k]) => [id, { id, a, b, cx, cy, t, k, ld: [0, 0] }]));
}
