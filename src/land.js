// Brightwater: land.js
// Shapes the land for cities founded since maps came in sizes. The three first landscapes at the first size still
// use shape() in world.js, so old cities stand on the ground they were built on.
// landFn(gen, n) gives the height at a point; gen is { type, seed, water, hills, forest, ore }, each slider 0 to 100.
import { clamp, fbm, hash2, lerp, rng, sstep } from "./util.js";

export const LANDS = {
  delta: { name: "River delta", text: "A wide river runs south, splits up and meets the sea.", sea: 1 },
  island: { name: "Lone island", text: "Coast on every side and a long bridge to the mainland.", sea: 1 },
  lake: { name: "Highland lake", text: "A great lake ringed by mountains. No way out to sea, so no cargo ships.", sea: 0 },
  islands: { name: "Archipelago", text: "A main island and many small ones. Made for ferries and bridges.", sea: 1 },
  valley: { name: "River valley", text: "A broad river with side streams, between two mountain ranges.", sea: 1 },
  coast: { name: "Natural harbour", text: "An open coast with a deep, sheltered bay. The best start for shipping.", sea: 1 },
  desert: { name: "Desert oasis", text: "Dunes, rock and a few green lakes. Little timber or farmland, but rich in minerals.", sea: 0 }
};
export const PRESET = { water: 50, hills: 50, forest: 50, ore: 50 };
export const SIZES = { 128: "Normal", 256: "Large", 384: "Huge" };
const SEA = -3;

export function landFn(gen, n) {
  const s = gen.seed | 0, k = n / 128, oy = n / 2 - 64, W = lerp(0.45, 1.55, gen.water / 100), H = gen.hills / 50, r = rng(s * 131 + 7), dry = gen.type === "desert", sea = { island: 1, islands: 1 }[gen.type];
  const ph = r() * 6.28, ph2 = r() * 6.28, hillAt = [], lakes = [], isles = [];
  for (let i = 0; i < Math.round(3 * k * k); i++) hillAt.push([r() * n, r() * n, 9 + r() * 12, 3.5 + r() * 5]);
  if (dry) for (let i = 0; i < Math.round((2 + 2 * k * k) * W); i++) lakes.push([i ? r() * n : 76, i ? r() * n : 64 + oy + (r() - 0.5) * 30, 5 + r() * 6 * W]);
  if (gen.type === "islands") for (let i = 0; i < Math.round(13 * k * k); i++) isles.push([r() * n, r() * n, (8 + r() * 13) * lerp(1.35, 0.7, gen.water / 100)]);
  if (gen.type === "island") for (let i = 0; i < Math.round(3 * k * k); i++) {
    const a = r() * 6.28, d = n * (0.45 + r() * 0.04);
    isles.push([n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, 3 + r() * 4 * k]);
  }
  // side streams of the valley river: from a hill at the side down to the main river
  const river = (y) => n * 0.62 + 13 * k * Math.sin(y * 0.042 / Math.sqrt(k) + ph) + 4 * Math.sin(y * 0.11 + ph2);
  const streams = [];
  if (gen.type === "valley") for (let i = 0; i < Math.round(2 + 2 * k); i++) {
    const side = i % 2 ? 1 : -1, y = n * (0.12 + 0.76 * (i + 0.5) / Math.round(2 + 2 * k));
    if (side < 0 && Math.abs(y - n / 2) < 46) continue; // not through the land a city starts on
    streams.push({ side, y, sl: (r() - 0.5) * 0.5, p: r() * 6 });
  }
  const line = (d, hw, bed, h) => Math.min(h, lerp(bed, h, sstep(hw, hw + 4.5, d)));
  const ponds = [];
  if (!dry && !sea) for (let i = 0; i < Math.round((k * k - 0.6) * 1.6 * W); i++) ponds.push([r() * n, r() * n, 4 + r() * r() * 11]);
  return (x, y) => {
    const ox = Math.max(0, -x, x - n), oy2 = Math.max(0, -y, y - n), out = Math.hypot(ox, oy2);
    let h = 0.62 + fbm(x * 0.02, y * 0.02, s) * 1.1 + fbm(x * 0.07, y * 0.07, s + 5) * 0.16;
    h = Math.max(h, 0.3 + h * 0.12);
    const ridge = 1 - Math.abs(fbm(x * 0.024, y * 0.024, s + 9, 5)), peak = ridge * ridge;
    if (dry) h += Math.abs(Math.sin(x * 0.11 + y * 0.05 + fbm(x * 0.02, y * 0.02, s + 33) * 5)) * 0.3;
    // hills inside the map, kept away from where the city starts
    const start = 1 - sstep(0, 12, Math.hypot(Math.max(0, 28 - x, x - 66), Math.max(0, 34 + oy - y, y - 94 - oy)));
    let up = 0;
    for (const [a, b, q, t] of hillAt) {
      const d = ((x - a) ** 2 + (y - b) ** 2) / (q * q);
      if (d < 6) up += Math.exp(-d) * t;
    }
    h += up * H * (0.55 + 0.6 * peak) + Math.max(0, fbm(x * 0.03, y * 0.03, s + 60)) * 1.1 * Math.max(0, H - 0.6);
    const rim = (f) => h += sstep(6, 46, out) * peak * 21 * f;
    if (gen.type === "delta") {
      rim(1 - sstep(n * 0.74, n * 0.97, y));
      const hw = (4.2 + sstep(n * 0.6, n, y) * 6) * W, rc = river(y);
      h = line(Math.abs(x - rc), hw, -1.5, h);
      // the river splits on its way to the sea
      for (let i = 1; i <= Math.round(k) + (W > 1.2 ? 1 : 0); i++) {
        const y0 = n * (0.82 - i * 0.14), side = i % 2 ? 1 : -1, t = y - y0;
        if (t > -6 && (side > 0 || y0 > n * 0.5 + 34)) h = line(Math.abs(x - (river(Math.max(y, y0)) + side * Math.max(0, t) * (0.5 + i * 0.12) + 3 * Math.sin(y * 0.09 + i))), 2.6 * W * sstep(-6, 4, t), -1.3, h);
      }
      h = lerp(h, SEA, sstep(-5, 5, y - (n * 0.885 + 5 * Math.sin(x * 0.055 + 1) + 4 * fbm(x * 0.05, 3, s))));
    } else if (gen.type === "lake") {
      rim(1.15);
      h += sstep(2, 42, out) * 4;
      const cx = n * 0.64, cy = n * 0.47, a = Math.atan2(y - cy, x - cx), d = Math.hypot(x - cx, y - cy) / ((23 + 6 * fbm(Math.cos(a) * 1.5 + 2, Math.sin(a) * 1.5, s)) * (0.4 + 0.6 * k) * Math.sqrt(W));
      h = lerp(-1.8, h, sstep(0.78, 1.08, d));
      // a stream or two feeding it
      h = line(Math.abs(y - cy - 7 * Math.sin(x * 0.05 + ph)) + (x < cx ? 99 : 0), 1.5 * W, -0.9, h);
    } else if (gen.type === "valley") {
      h += sstep(0.3, 0.5, Math.abs(x / n - 0.5)) * peak * 9 * H * (x < n / 2 ? sstep(20, 40, Math.abs(y - n / 2)) : 1);
      h += sstep(2, 46, ox) * peak * 21;
      const rc = river(y), hw = (5 + 1.4 * k) * W;
      for (const t of streams) {
        const d = (x - rc) * t.side, yy = t.y + d * t.sl + 5 * Math.sin(d * 0.07 + t.p);
        if (d > 0) h = line(Math.abs(y - yy), 1.6 * W * (1 - clamp(d / (n * 0.7), 0, 0.5)), -0.95, h);
      }
      h = line(Math.abs(x - rc), hw, -1.7, h);
    } else if (gen.type === "coast") {
      rim(1 - sstep(n * 0.5, n * 0.7, x));
      const c = n * lerp(0.84, 0.7, gen.water / 100) + 7 * Math.sin(y * 0.05 + ph) + 8 * fbm(y * 0.03, 7, s), by = n * 0.5 + oy * 0.2, bx = c - 10 * Math.sqrt(k);
      const bay = Math.hypot((x - bx) / 1.15, y - by) / (15 * Math.sqrt(k) * Math.sqrt(W)), mouth = Math.abs(y - by - 2) / (4.5 + k), head = Math.exp(-(((x - c - 3) / 9) ** 2)) * (Math.abs(y - by) < 34 ? 1 : 0);
      h += head * 1.2;
      h = lerp(h, SEA, sstep(-5, 5, x - c - head * 7));
      h = lerp(-2.2, h, sstep(0.8, 1.15, bay));
      if (x > bx) h = lerp(-2.2, h, sstep(0.75, 1.5, mouth));
    } else if (dry) {
      rim(0.8);
      for (const [a, b, q] of lakes) h = lerp(-1.4, h, sstep(0.75, 1.3, Math.hypot(x - a, y - b) / q + fbm(x * 0.09, y * 0.09, s + 12) * 0.25));
    } else if (sea) {
      const cx = n / 2, cy = n / 2, a = Math.atan2(y - cy, x - cx);
      let land = 0;
      if (gen.type === "island") {
        land = 1 - sstep(0.86, 1.06, Math.hypot(x - cx, y - cy) / (n * 0.4 * lerp(1.12, 0.88, gen.water / 100) + n * 0.07 * fbm(Math.cos(a) * 1.4 * Math.sqrt(k) + 4, Math.sin(a) * 1.4 * Math.sqrt(k) + 4, s)));
        const lag = Math.hypot((x - n * 0.66) / 1.5, y - n * 0.64) / (10 * Math.sqrt(k) * W);
        h = lerp(-1.3, h, sstep(0.6, 1.15, lag));
      } else land = 1 - sstep(0.85, 1.1, Math.hypot((x - 46) / 1.05, (y - cy) / 1.35) / (25 * lerp(1.15, 0.95, gen.water / 100)) + fbm(x * 0.05, y * 0.05, s + 14) * 0.2);
      for (const [p, q, e] of isles) {
        const d = Math.hypot(x - p, y - q);
        if (d < e * 1.6) land = Math.max(land, 1 - sstep(0.8, 1.15, d / e + fbm(x * 0.07, y * 0.07, s + 14) * 0.35));
      }
      h = lerp(SEA, h, land);
      const far = fbm(x * 0.03, y * 0.03, s + 30);
      if (out > 14) h = Math.max(h, SEA + sstep(14, 40, out) * sstep(0.02, 0.4, far) * 11 * peak);
      if (x < -8) h = Math.max(h, lerp(SEA, 0.9 + 12 * peak * sstep(-18, -55, x), sstep(-8, -16, x)));
    }
    for (const [a, b, q] of ponds) {
      const d = Math.hypot(x - a, y - b);
      if (d < q * 1.7) h = Math.min(h, lerp(-1.3, h, sstep(0.75, 1.3, d / q + fbm(x * 0.09, y * 0.09, s + 12) * 0.35)));
    }
    // dry, gentle land to start on, and an even way in for the highway
    if (start > 0) h = lerp(h, Math.max(h > 1.5 ? 1.5 - (h - 1.5) * 0.1 : h, 0.42 + fbm(x * 0.05, y * 0.05, s + 21) * 0.12), start);
    if (!sea) {
      const way = (1 - sstep(2.5, 13, Math.abs(y - n / 2 - 0.5))) * (1 - sstep(30, 46, x));
      if (way > 0) h = lerp(h, clamp(h, 0.45, 0.75 + clamp(x + 64, 0, 64) * 2e-3), way);
    }
    return out > 44 && h > 0.4 ? lerp(h, 0.4, sstep(44, 62, out)) : h;
  };
}

// how wooded a tile is, 0 to about 1
export function woods(gen, x, y, h) {
  const s = gen.seed | 0, f = gen.forest / 50;
  if (gen.type === "desert") return h < 0.55 ? 0.35 * f : fbm(x * 0.05, y * 0.05, s + 70) > 0.3 ? 0.1 * f : 0.008;
  return (sstep(-0.05, 0.45, fbm(x * 0.06, y * 0.06, s + 70) + (f - 1) * 0.35) * 0.95 + 0.05 + (h > 2 ? 0.35 : 0)) * Math.min(1.15, f + 0.1);
}

export const ores = (gen, n) => {
  const m = Math.round(11 * (n / 128) ** 1.6 * lerp(0.3, 1.7, gen.ore / 100) * (gen.type === "desert" ? 1.4 : 1));
  return ["stone", "coal", "iron", ...Array.from({ length: m }, (_, i) => ["stone", "rare", "coal", "iron", "stone", "coal", "iron"][(i + (hash2(gen.seed, 9) * 7 | 0)) % 7])];
};
