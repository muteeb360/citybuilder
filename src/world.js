// Brightwater: world.js
import { LANDS, landFn, ores, woods } from "./land.js";
import { AREA, G, HALF, M, N, clamp, fbm, hash2, idx, inMap, lerp, onSize, AN, OY, rng, sstep } from "./util.js";

var MAPS = {
  delta: { name: "River delta", text: "A wide river runs south to the sea. Flat, easy land on the west bank.", seed: 7 },
  island: { name: "Lone island", text: "Coast on every side and a long bridge to the mainland. Land is tight.", seed: 21 },
  lake: { name: "Highland lake", text: "A round lake ringed by mountains. Good views, steep edges.", seed: 43 }
};
// a save's landscape, or nothing if this version doesn't know it
var landName = (s) => (s.gen ? LANDS[s.gen.type] : MAPS[s.map])?.name;
// Minerals in the ground. Worked out from the map alone, so both sides and every save agree on them.
var AMOUNT = { stone: 16e3, coal: 14e3, iron: 12e3, rare: 3600 };
var near = [];
var deposits = (map, gen, size) => {
  if (near[0] === map && near[1] === gen && near[2] === size) return near[3];
  const key = gen ? size + JSON.stringify(gen) : map;
  if (!deps[key]) deps[key] = findOres(map, gen, size);
  near = [map, gen, size, deps[key]];
  return deps[key];
};
var findOres = (map, gen, size) => {
  const hf = size / 2, oy = hf - 64, at = surface(map, gen, size), s = gen ? gen.seed : MAPS[map].seed, r = rng(s * 977 + 5), L = [], flat = (x, y) => {
    let a = 9, b = -9;
    for (let v = -2; v <= 2; v += 2) for (let u = -2; u <= 2; u += 2) {
      const h = at(Math.round(x + u), Math.round(y + v));
      a = Math.min(a, h);
      b = Math.max(b, h);
    }
    return a > 0.12 && b - a < 1.5;
  };
  // the first three lie in the land a new city starts with
  const want = gen ? ores(gen, size) : ["stone", "coal", "iron", "stone", "rare", "coal", "iron", "stone", "coal", "rare", "iron", "stone", "coal", "iron", "rare"];
  want.forEach((k, n) => {
    for (let i = 0; i < 300; i++) {
      const x = n < 3 ? r.i(35, 61) : r.i(5, size - 6), y = n < 3 ? r.i(35, 93) + oy : r.i(5, size - 6), far = n < 3 ? 13 : 11;
      if (Math.abs(y - hf) < 5 && x < 44 || n < 3 && Math.hypot(x - 46, y - hf) < 11 || n > 2 && x > 33 && x < 63 && y > 47 + oy && y < 82 + oy || !flat(x, y) || L.some((d) => Math.hypot(d.x - x, d.y - y) < far - (i > 200 ? 3 : 0))) continue;
      const q = r.r(0.75, 1.35);
      L.push({ k, x: x + 0.5, y: y + 0.5, r: +(3.4 * Math.sqrt(q)).toFixed(2), amt: Math.round(AMOUNT[k] * q / 100) * 100 });
      break;
    }
  });
  return L;
};
var deps = {};
// Water and oil below ground, worked out from the map like the minerals. Water (aquifers) fills up again, oil does not.
// { k, x, y, r, amt }; amt: for water, what it can give for good (kL); for oil, tonnes. sea: under the sea bed.
var wells = [];
var findPools = (map, gen, size) => {
  const at = surface(map, gen, size), s = gen ? gen.seed : MAPS[map].seed, r = rng(s * 613 + 17), L = [], hf = size / 2, oy = hf - 64, many = (size / 128) ** 1.6, ore = gen ? gen.ore / 50 : 1, dep = deposits(map, gen, size), dry = gen?.type === "desert";
  const add = (k, n, sea, a, b, area) => {
    for (let q = 0; q < n; q++) for (let i = 0; i < 260; i++) {
      const [x0, y0, x1, y1] = !q && area ? area : [7, 7, size - 8, size - 8], x = r.i(x0, x1), y = r.i(y0, y1), R = r.r(a, b), h = at(x, y);
      if (sea ? Math.max(h, at(x + 3, y), at(x - 3, y), at(x, y + 3), at(x, y - 3)) > -0.9 : h < 0.15 || h > 3.5) continue;
      if (L.some((d) => Math.hypot(d.x - x, d.y - y) < (d.k === k ? d.r + R + 2 : (d.r + R) * 0.5)) || k === "oil" && !sea && dep.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + R * 0.7) || k === "oil" && !sea && Math.hypot(x - 46, y - hf) < 12) continue;
      L.push({ k, x: x + 0.5, y: y + 0.5, r: +R.toFixed(2), amt: Math.round(R * R * (k === "water" ? 13 : sea ? 620 : 150) / 50) * 50, ...sea ? { sea: 1 } : {} });
      break;
    }
  };
  add("water", Math.round((dry ? 3 : 5) * many), 0, 7, 12.5, [34, 34 + oy, 62, 94 + oy]);
  add("oil", Math.max(1, Math.round(3 * many * (0.3 + 0.7 * ore) * (dry ? 1.8 : 1))), 0, 4, 6.5, [24, 24 + oy, 74, 104 + oy]);
  add("oil", Math.round(3 * many * (0.3 + 0.7 * ore)), 1, 5.5, 8.5);
  return L;
};
var Q = G + 1;
// the height function of the map in use
var surface = (map, gen, n) => gen ? landFn(gen, n) : (x, y) => shape(map, x, y, MAPS[map].seed);
var W = {
  map: "delta",
  get dep() {
    return deposits(W.map, W.gen, N);
  },
  get pools() {
    const g = W.gen;
    if (wells[0] !== W.map || wells[1] !== g || wells[2] !== N) wells = [W.map, g, N, findPools(W.map, g, N)];
    return wells[3];
  },
  quay: () => void 0, // height beside a stone canal bank, see net.js
  gen: null, // how the land was made (land.js); null: one of the first three maps, see shape()
  // H: heights of the tile corners, margin included. road, zone, tree, hwy, burnt, water, build: one value a tile.
  // bid: the building on it. own: districts. edge, over: worked out from the road network (net.js), partly covered
  // by a road, under a bridge. brim: partly covered by a building that stands at an angle. wire: under a power line in the air.
  rigs: 1, // goes up when an oil rig comes or goes
  ver: { terrain: 1, road: 1, zone: 1, tree: 1, own: 1 }
};
onSize(() => {
  Q = G + 1;
  W.H = new Float32Array(Q * Q);
  for (const k of ["road", "zone", "tree", "hwy", "burnt", "water", "build", "edge", "over", "brim", "wire"]) W[k] = new Uint8Array(N * N);
  W.bid = new Int32Array(N * N);
  W.own = new Uint8Array(AN * AN);
});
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
    W.water[i] = mn < -0.06 && !W.road[i] && W.edge[i] !== 1 ? 1 : 0; // a road cutting may lie below sea level
    W.build[i] = mn > 0.06 && mx - mn < 0.62 ? 1 : 0;
  }
}

// Set the size first (setSize), then make the land.
function generate(map, gen) {
  W.map = map;
  W.gen = gen || null;
  const s = gen ? gen.seed : MAPS[map].seed, at = surface(map, W.gen, N);
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) W.H[j * Q + i] = at(i - M, j - M);
  for (const k of ["road", "zone", "bid", "tree", "own", "hwy", "burnt", "edge", "over", "brim"]) W[k].fill(0);
  refreshTiles();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y);
    if (W.water[i] || corner(x, y) < 0.16) continue;
    const f2 = fbm(x * 0.06, y * 0.06, s + 70), start2 = Math.hypot(x - 46, (y - HALF) * 0.8);
    let d = sstep(-0.05, 0.45, f2) * 0.95 + 0.05;
    if (gen) d = woods(gen, x, y, corner(x, y));
    else if (corner(x, y) > 2) d += 0.35;
    if (start2 < 26) d *= 0.3;
    const r = hash2(x, y, s + 3);
    if (r < d) W.tree[i] = 1 + (hash2(x, y, s + 4) < d ? 1 : 0) + (hash2(x, y, s + 5) < d * 0.8 ? 1 : 0);
  }
  W.tree0 = gen ? W.tree.slice() : null;
  for (let x = 0; x <= 40; x++) {
    const i = idx(x, HALF);
    W.road[i] = 3;
    W.hwy[i] = 1;
    W.tree[i] = 0;
  }
  W.own[(AN / 2 - 1) * AN + 1] = 1;
  W.own[AN / 2 * AN + 1] = 1;
  for (const k in W.ver) W.ver[k]++;
}

var owned = (x, y) => inMap(x, y) && W.own[(y / AREA | 0) * AN + (x / AREA | 0)] === 1;

function ground(wx2, wz2) {
  const b = W.quay(wx2 + HALF, wz2 + HALF);
  if (b !== void 0) return b;
  const fx = clamp(wx2 + HALF + M, 0, G - 1e-3), fy = clamp(wz2 + HALF + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, u = fx - x, v = fy - y, H = W.H, i = y * Q + x;
  return (H[i] * (1 - u) + H[i + 1] * u) * (1 - v) + (H[i + Q] * (1 - u) + H[i + Q + 1] * u) * v;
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

export { landName, surface, deposits, MAPS, W, corner, generate, ground, hi, lotHeight, nearWater, owned, refreshTiles };
