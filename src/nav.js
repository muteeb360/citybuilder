// Brightwater: nav.js
// Where ships can go: how wide and deep the water is, which bridges are too low, the way to the open sea, and where
// a harbour can stand. The worker uses it to see whether a harbour works, the page to steer the ships.
// Cells are tiles of the whole region, margin included.
import { G, M, N, clamp, idx, inMap } from "./util.js";
import { W } from "./world.js";
import { ROADS } from "./roadinfo.js";
import { along, channel, high, land, list, net, walled } from "./net.js";
import { S } from "./catalog.js";
import { C2 } from "./city.js";
import { rails } from "./rail.js";

// Sizes of ship. need: tiles of open water to each side of the middle; under: lowest bridge they fit beneath;
// beam: half their width; len: half their length.
export const SHIP = [null, { need: 1, under: 0, beam: 0.1, len: 0.3 }, { need: 2, under: 0.6, beam: 0.24, len: 0.85 }, { need: 3, under: 1.25, beam: 0.42, len: 2.3 }];
export const cell = (u, v) => clamp(Math.floor(v + M), 0, G - 1) * G + clamp(Math.floor(u + M), 0, G - 1);
export const mid = (i) => ({ x: i % G - M + 0.5, y: (i / G | 0) - M + 0.5 });
const FAR = 1e9, MOVES = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];

let key = "", wide, low, seas = {}, total = 0;
export const navKey = () => W.ver.terrain + "," + net.ver + "," + G + "," + W.rigs;

function survey() {
  const k = navKey();
  if (k === key) return;
  key = k;
  seas = {};
  total = 0;
  const H = W.H, Q = G + 1;
  wide = new Float32Array(G * G);
  low = new Float32Array(G * G).fill(99);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const a = y * Q + x;
    if (H[a] < -0.45 && H[a + 1] < -0.45 && H[a + Q] < -0.45 && H[a + Q + 1] < -0.45) {
      wide[y * G + x] = 9;
      total++;
    }
  }
  for (const b of C2.b.values()) if (b.s && S[b.s].rig) for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) wide[(y + M) * G + x + M] = 0;
  // distance to the shore, up to 9 tiles; the edge of the region counts as open water
  const at = (x, y) => x < 0 || y < 0 || x >= G || y >= G ? 9 : wide[y * G + x];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const i = y * G + x;
    if (wide[i]) wide[i] = Math.min(wide[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  }
  for (let y = G - 1; y >= 0; y--) for (let x = G - 1; x >= 0; x--) {
    const i = y * G + x;
    if (wide[i]) wide[i] = Math.min(wide[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  }
  const p = {};
  for (const s of [...list, ...rails]) if (s.k === 1) {
    const r = ROADS[s.t].tw + 0.5;
    for (let d = 0; d <= s.g.L; d += 0.5) {
      along(s.g, d, p);
      const h = high(s, d) - 0.17;
      for (let y = Math.floor(p.y - r); y <= p.y + r; y++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
        const i = cell(x, y);
        if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < r + 0.3 && h < low[i]) low[i] = h;
      }
    }
  }
}

export const fitsAt = (i, c, any) => wide[i] >= SHIP[c].need - 0.35 && (any || low[i] >= SHIP[c].under);

// no longer passable for a ship already on its way, which may have cut a corner
export const shut = (i, c) => (survey(), wide[i] < SHIP[c].need - 1.3 || low[i] < SHIP[c].under);

// Sailing distance (10 a tile) from the cells in src to every cell a ship of size c can reach. Ships keep off the
// shore where they can, so narrow water costs more. any: as if there were no bridges; most: stop this far out.
export function field(src, c, { any = false, most = FAR } = {}) {
  survey();
  const D = new Float32Array(G * G).fill(FAR), B = Array.from({ length: 48 }, () => []);
  let n = 0;
  for (const i of src) if (fitsAt(i, c, any)) {
    D[i] = 0;
    B[0].push(i);
    n++;
  }
  for (let d = 0, idle = 0; n > 0 && d < most && idle < 48; d++) {
    const q = B[d % 48];
    if (!q.length) {
      idle++;
      continue;
    }
    idle = 0;
    B[d % 48] = [];
    for (const i of q) {
      n--;
      if (D[i] !== d) continue;
      const x = i % G, y = i / G | 0;
      for (const [a, b, w] of MOVES) {
        const u = x + a, v = y + b;
        if (u < 0 || v < 0 || u >= G || v >= G) continue;
        const j = v * G + u;
        if (!fitsAt(j, c, any)) continue;
        const room = wide[j] - SHIP[c].need, e = d + w + (room < 1 ? 12 : room < 2.5 ? 4 : 0);
        if (e < D[j]) {
          D[j] = e;
          B[e % 48].push(j);
          n++;
        }
      }
    }
  }
  return D;
}

// the field from the open sea, at the edge of the region
export function seaway(c, any) {
  survey();
  const k = c + (any ? "x" : "");
  if (!seas[k]) {
    const src = [];
    for (let i = 0; i < G; i++) for (const a of [i, (G - 1) * G + i, i * G, i * G + G - 1]) if (wide[a] > SHIP[c].need) src.push(a);
    seas[k] = field(src, c, { any });
  }
  return seas[k];
}
export const waters = () => (survey(), total);

// from a cell down to where the field starts: a list of points
export function course(D, i) {
  const out = [];
  if (D[i] >= FAR) return out;
  for (let g = 0; g < 4000; g++) {
    out.push(mid(i));
    if (D[i] === 0) break;
    const x = i % G, y = i / G | 0;
    let b = i;
    for (const [a, e] of MOVES) {
      const u = x + a, v = y + e;
      if (u >= 0 && v >= 0 && u < G && v < G && D[v * G + u] < D[b]) b = v * G + u;
    }
    if (b === i) break;
    i = b;
  }
  return out;
}

// the same course without the zigzag: straight where there is room, with rounded corners
export function smoothCourse(P, c) {
  if (P.length < 3) return P;
  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2);
    for (let i = 1; i < n; i++) if (!fitsAt(cell(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n), c)) return false;
    return true;
  };
  let L = [P[0]];
  for (let i = 0; i < P.length - 1; ) {
    let j = i + 1;
    for (const s of [32, 16, 8, 4, 2, 1]) while (j + s < P.length && j + s - i < 60 && clear(P[i], P[j + s])) j += s;
    L.push(P[j]);
    i = j;
  }
  return rounded(L);
}
export function rounded(L, times = 3) {
  for (let k = 0; k < times; k++) {
    const R = [L[0]];
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1], q = i ? 0.25 : 0, r = i < L.length - 2 ? 0.75 : 1;
      if (q) R.push({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q });
      R.push({ x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r });
    }
    L = R;
  }
  return L;
}

// ---- where a harbour meets the water ----
const OUT = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // as the sides in frontage(): 0 south, 1 east, 2 north, 3 west
const inWater = (x, y) => net.cn.length && (channel(x, y, 0, walled)?.f ?? 1) < 0 || land(x, y) < -0.5;

// For a lot whose back faces side k: the quay edge and the berth, or null when the water is too far off.
// t: how far the quay lies from the lot; gx, gy: where ships of size c can steer to.
export function berth(x, y, w, d, k, c, me = 0) {
  survey();
  const [nx, ny] = OUT[k], half = k % 2 ? d / 2 : w / 2, cx = x + w / 2 + nx * w / 2, cy = y + d / 2 + ny * d / 2, reach = (e) => {
    for (let t = 0.1; t < 3.7; t += 0.1) {
      const u = cx - ny * e + nx * t, v = cy + nx * e + ny * t, i = inMap(Math.floor(u), Math.floor(v)) ? idx(Math.floor(u), Math.floor(v)) : -1;
      if (i < 0 || W.road[i] || W.over[i] || W.bid[i] && W.bid[i] !== me) return 99; // something stands in between
      if (inWater(u, v)) return t;
    }
    return 99;
  };
  const T = [-0.85, -0.4, 0, 0.4, 0.85].map((e) => reach(e * half)), t = Math.max(...T);
  if (t > 4) return null;
  const s = SHIP[c], q = t + s.beam + 0.07, o = { k, nx, ny, t, x: cx + nx * q, y: cy + ny * q, hx: -ny, hy: nx, half };
  for (let e = q; e < 9; e += 0.4) {
    const i = cell(cx + nx * e, cy + ny * e);
    if (fitsAt(i, c, true)) {
      o.i = i;
      o.gx = cx + nx * e;
      o.gy = cy + ny * e;
      return o;
    }
  }
  return o;
}

// is the water around a cell smaller than n tiles?
let small = new Map();
function pond(i, n) {
  if (small.key !== key) {
    small = new Map();
    small.key = key;
  }
  if (small.has(i)) return small.get(i);
  const seen = new Set([i]);
  for (const a of seen) {
    if (seen.size >= n) break;
    for (const b of [a - 1, a + 1, a - G, a + G]) if (b >= 0 && b < G * G && wide[b] > 0) seen.add(b);
  }
  const v = seen.size < n;
  for (const a of v ? seen : [i]) small.set(a, v);
  return v;
}

// What is wrong with a harbour here, or its berth. seeks: whether it needs the open sea.
export function dockAt(s, x, y, w, d, k, me) {
  const c = S[s], o = berth(x, y, w, d, k, c.dock, me);
  if (!o) return "Its back must stand on open waterfront";
  if (o.i === undefined) return c.dock > 2 ? "The water here is too narrow or shallow for big ships" : "The water here is too narrow or shallow";
  if (c.sea && seaway(c.dock)[o.i] >= FAR) return seaway(c.dock, true)[o.i] < FAR ? "A bridge is too low for ships to pass. Raise it to a High flyover." : "There is no way to the open sea from here";
  if (s === "fishery" && pond(o.i, 220)) return "There is not enough open water for fish here";
  return o;
}

export const sideOf = (rot) => (Math.round(rot) + 2) % 4;
const kept = new Map();
// the berth of a building, looked up once for each state of the water
export function berthOf(b) {
  survey();
  let o = kept.get(b.id);
  if (!o || o.key !== key || o.x0 !== b.x || o.s !== b.s) {
    const r = dockAt(b.s, b.x, b.y, b.w, b.d, sideOf(b.rot), b.id);
    o = { key, s: b.s, x0: b.x, ok: typeof r !== "string", why: typeof r === "string" ? r : "", at: typeof r === "string" ? null : r };
    kept.set(b.id, o);
    if (kept.size > 200) kept.clear();
  }
  return o;
}

// ferry stops that boats can sail between, each with at most its two nearest: [a, b, distance]
let lines = [], linesK = "";
export function ferryLines(B) {
  const L = B.filter((b) => b.s === "ferry" && berthOf(b).ok), k = navKey() + L.map((b) => b.id).join();
  if (k === linesK) return lines;
  linesK = k;
  lines = [];
  const seen = new Set();
  for (const a of L) {
    const D = field([berthOf(a).at.i], 2, { most: 2200 }), to = L.filter((b) => b !== a).map((b) => [b, D[berthOf(b).at.i]]).filter((q) => q[1] < FAR && q[1] > 40).sort((p, q) => p[1] - q[1]).slice(0, 2);
    for (const [b, d] of to) {
      const id = Math.min(a.id, b.id) + "-" + Math.max(a.id, b.id);
      if (!seen.has(id)) {
        seen.add(id);
        lines.push({ id, a, b, d: d / 10 });
      }
    }
  }
  return lines;
}
