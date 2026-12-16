// Brightwater: world.js
import { AREA, G, HALF, M, N, clamp, fbm, hash2, idx, inMap, lerp, sstep } from "./util.js";

var MAPS = {
  delta: { name: "River delta", text: "A wide river runs south to the sea. Flat, easy land on the west bank.", seed: 7 },
  island: { name: "Lone island", text: "Coast on every side and a long bridge to the mainland. Land is tight.", seed: 21 },
  lake: { name: "Highland lake", text: "A round lake ringed by mountains. Good views, steep edges.", seed: 43 }
};
var Q = G + 1;
var W = {
  map: "delta",
  H: new Float32Array(Q * Q),
  road: new Uint8Array(N * N),
  zone: new Uint8Array(N * N),
  bid: new Int32Array(N * N),
  tree: new Uint8Array(N * N),
  own: new Uint8Array(16),
  hwy: new Uint8Array(N * N),
  burnt: new Uint8Array(N * N),
  water: new Uint8Array(N * N),
  build: new Uint8Array(N * N),
  ver: { terrain: 1, road: 1, zone: 1, tree: 1, own: 1 }
};
var hi = (cx, cy) => (cy + M) * Q + cx + M;
var corner = (cx, cy) => W.H[hi(cx, cy)];

function shape(map, x, y, s) {
  let h = 0.62 + fbm(x * 0.02, y * 0.02, s) * 1.1 + fbm(x * 0.07, y * 0.07, s + 5) * 0.16;
  h = Math.max(h, 0.3 + h * 0.12);
  const ox = Math.max(0, -x, x - N), oy = Math.max(0, -y, y - N), out = Math.hypot(ox, oy);
  const ridge = 1 - Math.abs(fbm(x * 0.024, y * 0.024, s + 9, 5));
  const peak = ridge * ridge;
  if (map === "delta") {
    const rc2 = 80 + 13 * Math.sin(y * 0.042 + 0.6) + 4 * Math.sin(y * 0.11), hw = 4.2 + sstep(80, 125, y) * 6;
    h += sstep(6, 46, out) * peak * 21 * (1 - sstep(95, 125, y));
    h += Math.exp(-((x - 14) ** 2 + (y - 18) ** 2) / 210) * 6.5 * (0.6 + 0.5 * peak) + Math.exp(-((x - 116) ** 2 + (y - 40) ** 2) / 170) * 5 * (0.6 + 0.5 * peak);
    h = lerp(-1.5, h, sstep(hw, hw + 4.5, Math.abs(x - rc2)));
    const yc = 113 + 5 * Math.sin(x * 0.055 + 1) + 4 * fbm(x * 0.05, 3, s);
    h = lerp(h, -3, sstep(-5, 5, y - yc));
  } else if (map === "island") {
    const a = Math.atan2(y - 64, x - 64), r = Math.hypot(x - 64, y - 64) / (51 + 9 * fbm(Math.cos(a) * 1.4 + 4, Math.sin(a) * 1.4 + 4, s));
    h += Math.exp(-((x - 88) ** 2 + (y - 34) ** 2) / 190) * 9 * (0.5 + 0.6 * peak);
    const lag = Math.hypot((x - 84) / 1.5, y - 82) / 10;
    h = lerp(-1.1, h, sstep(0.6, 1.15, lag));
    h = lerp(h, -3, sstep(0.86, 1.06, r));
    const far = fbm(x * 0.03, y * 0.03, s + 30);
    if (out > 14) h = Math.max(h, -3 + sstep(14, 40, out) * sstep(0.02, 0.4, far) * 11 * peak);
    if (x < -8) h = Math.max(h, lerp(-3, 0.9 + 12 * peak * sstep(-18, -55, x), sstep(-8, -16, x)));
  } else {
    const a = Math.atan2(y - 60, x - 82), r = Math.hypot(x - 82, y - 60) / (23 + 6 * fbm(Math.cos(a) * 1.5 + 2, Math.sin(a) * 1.5, s));
    h += sstep(2, 42, out) * (peak * 24 + 5);
    h += sstep(0, 0.5, fbm(x * 0.028, y * 0.028, s + 60)) * 4 * sstep(1.6, 2.4, r) * sstep(30, 60, Math.hypot(x - 45, y - 64));
    h = lerp(-1.8, h, sstep(0.78, 1.08, r));
  }
  if (x < 2 && map !== "island") h = lerp(Math.min(h, 0.75 + (x + 64) * 2e-3), h, sstep(2.5, 13, Math.abs(y - 64.5)) * sstep(2, -8, x) + (1 - sstep(2, -8, x)));
  return out > 44 && h > 0.4 ? lerp(h, 0.4, sstep(44, 62, out)) : h;
}

function refreshTiles(x0 = 0, y0 = 0, x1 = N - 1, y1 = N - 1) {
  for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++) {
    const a = corner(x, y), b = corner(x + 1, y), c = corner(x, y + 1), d = corner(x + 1, y + 1);
    const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d), i = idx(x, y);
    W.water[i] = mn < -0.06 ? 1 : 0;
    W.build[i] = mn > 0.06 && mx - mn < 0.62 ? 1 : 0;
  }
}

function generate(map) {
  W.map = map;
  const s = MAPS[map].seed;
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) W.H[j * Q + i] = shape(map, i - M, j - M, s);
  for (const k of ["road", "zone", "bid", "tree", "own", "hwy", "burnt"]) W[k].fill(0);
  refreshTiles();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y);
    if (W.water[i] || corner(x, y) < 0.16) continue;
    const f2 = fbm(x * 0.06, y * 0.06, s + 70), start2 = Math.hypot(x - 46, (y - 64) * 0.8);
    let d = sstep(-0.05, 0.45, f2) * 0.95 + 0.05;
    if (corner(x, y) > 2) d += 0.35;
    if (start2 < 26) d *= 0.3;
    const r = hash2(x, y, s + 3);
    if (r < d) W.tree[i] = 1 + (hash2(x, y, s + 4) < d ? 1 : 0) + (hash2(x, y, s + 5) < d * 0.8 ? 1 : 0);
  }
  for (let x = 0; x <= 40; x++) {
    const i = idx(x, 64);
    W.road[i] = 3;
    W.hwy[i] = 1;
    W.tree[i] = 0;
  }
  W.own[1 * 4 + 1] = 1;
  W.own[2 * 4 + 1] = 1;
  for (const k in W.ver) W.ver[k]++;
}

var owned = (x, y) => inMap(x, y) && W.own[(y / AREA | 0) * 4 + (x / AREA | 0)] === 1;

function ground(wx2, wz2) {
  const fx = clamp(wx2 + HALF + M, 0, G - 1e-3), fy = clamp(wz2 + HALF + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, u = fx - x, v = fy - y, H = W.H, i = y * Q + x;
  return (H[i] * (1 - u) + H[i + 1] * u) * (1 - v) + (H[i + Q] * (1 - u) + H[i + Q + 1] * u) * v;
}

var DECK = 0.42;

function roadCorner(cx, cy) {
  let h = corner(cx, cy), wet2 = false;
  for (let k = 0; k < 4; k++) {
    const x = cx - (k & 1), y = cy - (k >> 1);
    if (inMap(x, y)) {
      const i = idx(x, y);
      if (W.road[i] && W.water[i]) wet2 = true;
    } else if (x < 0 && y >= 63 && y <= 64 && corner(x, y) < 0.1) wet2 = true;
  }
  return wet2 ? Math.max(h + 0.03, DECK) : h + 0.03;
}

function roadH(tx3, ty, u, v) {
  const a = roadCorner(tx3, ty), b = roadCorner(tx3 + 1, ty), c = roadCorner(tx3, ty + 1), d = roadCorner(tx3 + 1, ty + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function lotHeight(x, y, w, d) {
  let m = -9;
  for (let j = y; j <= y + d; j++) for (let i = x; i <= x + w; i++) m = Math.max(m, corner(i, j));
  return m + 0.035;
}

function nearWater(x, y, w, d, r = 1) {
  for (let j = y - r; j < y + d + r; j++) for (let i = x - r; i < x + w + r; i++) if (inMap(i, j) && W.water[idx(i, j)]) return true;
  return false;
}

export { MAPS, W, corner, generate, ground, hi, lotHeight, nearWater, owned, refreshTiles, roadCorner, roadH };
