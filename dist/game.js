(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // src/street.js
  var street_exports = {};
  __export(street_exports, {
    P: () => P2,
    P2: () => P2,
    abort: () => abort,
    bind: () => bind,
    enter: () => enter,
    horn: () => horn2,
    keyDown: () => keyDown,
    keyUp: () => keyUp,
    keysClear: () => keysClear,
    leave: () => leave,
    setView: () => setView,
    update: () => update2,
    use: () => use
  });

  // src/util.js
  var N = 128;
  var M = 64;
  var G = N + 2 * M;
  var HALF = N / 2;
  var AREA = 32;
  var AN = N / AREA;
  var OY = HALF - 64;
  var sized = [];
  var onSize = (f2) => {
    sized.push(f2);
    f2();
  };
  function setSize(n3 = 128) {
    if (n3 === N) return;
    N = n3;
    G = N + 2 * M;
    HALF = N / 2;
    AN = N / AREA;
    OY = HALF - 64;
    for (const f2 of sized) f2();
  }
  var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  var lerp = (a, b, t3) => a + (b - a) * t3;
  var sstep = (a, b, v) => {
    const t3 = clamp((v - a) / (b - a), 0, 1);
    return t3 * t3 * (3 - 2 * t3);
  };
  var DX = [0, 1, 0, -1];
  var DY = [1, 0, -1, 0];
  var inMap = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  var idx = (x, y) => y * N + x;
  var wx = (x) => x - HALF;
  var wz = (y) => y - HALF;
  function rng(seed) {
    let a = seed >>> 0;
    const f2 = () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t3 = Math.imul(a ^ a >>> 15, 1 | a);
      t3 = t3 + Math.imul(t3 ^ t3 >>> 7, 61 | t3) ^ t3;
      return ((t3 ^ t3 >>> 14) >>> 0) / 4294967296;
    };
    f2.r = (a2, b) => a2 + (b - a2) * f2();
    f2.i = (a2, b) => Math.floor(a2 + (b - a2 + 1) * f2());
    f2.pick = (arr) => arr[Math.floor(f2() * arr.length)];
    return f2;
  }
  function hash2(x, y, s = 0) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v);
  }
  function fbm(x, y, s = 0, o = 4) {
    let a = 0.5, r = 0, t3 = 0;
    for (let i = 0; i < o; i++) {
      r += a * vnoise(x, y, s + i * 17);
      t3 += a;
      a *= 0.5;
      x = x * 2.03 + 11.3;
      y = y * 2.03 + 7.7;
    }
    return r / t3 * 2 - 1;
  }
  var fmt = (n3) => Math.round(n3).toLocaleString("en-US");
  var money = (n3) => (n3 < 0 ? "−§" : "§") + fmt(Math.abs(n3));

  // src/land.js
  var LANDS = {
    delta: { name: "River delta", text: "A wide river runs south, splits up and meets the sea.", sea: 1 },
    island: { name: "Lone island", text: "Coast on every side and a long bridge to the mainland.", sea: 1 },
    lake: { name: "Highland lake", text: "A great lake ringed by mountains. No way out to sea, so no cargo ships.", sea: 0 },
    islands: { name: "Archipelago", text: "A main island and many small ones. Made for ferries and bridges.", sea: 1 },
    valley: { name: "River valley", text: "A broad river with side streams, between two mountain ranges.", sea: 1 },
    coast: { name: "Natural harbour", text: "An open coast with a deep, sheltered bay. The best start for shipping.", sea: 1 },
    desert: { name: "Desert oasis", text: "Dunes, rock and a few green lakes. Little timber or farmland, but rich in minerals.", sea: 0 }
  };
  var PRESET = { water: 50, hills: 50, forest: 50, ore: 50 };
  var SIZES = { 128: "Normal", 256: "Large", 384: "Huge" };
  var SEA = -3;
  function landFn(gen3, n3) {
    const s = gen3.seed | 0, k = n3 / 128, oy = n3 / 2 - 64, W2 = lerp(0.45, 1.55, gen3.water / 100), H = gen3.hills / 50, r = rng(s * 131 + 7), dry = gen3.type === "desert", sea = { island: 1, islands: 1 }[gen3.type];
    const ph = r() * 6.28, ph2 = r() * 6.28, hillAt = [], lakes = [], isles = [];
    for (let i = 0; i < Math.round(3 * k * k); i++) hillAt.push([r() * n3, r() * n3, 9 + r() * 12, 3.5 + r() * 5]);
    if (dry) for (let i = 0; i < Math.round((2 + 2 * k * k) * W2); i++) lakes.push([i ? r() * n3 : 76, i ? r() * n3 : 64 + oy + (r() - 0.5) * 30, 5 + r() * 6 * W2]);
    if (gen3.type === "islands") for (let i = 0; i < Math.round(13 * k * k); i++) isles.push([r() * n3, r() * n3, (8 + r() * 13) * lerp(1.35, 0.7, gen3.water / 100)]);
    if (gen3.type === "island") for (let i = 0; i < Math.round(3 * k * k); i++) {
      const a = r() * 6.28, d = n3 * (0.45 + r() * 0.04);
      isles.push([n3 / 2 + Math.cos(a) * d, n3 / 2 + Math.sin(a) * d, 3 + r() * 4 * k]);
    }
    const river = (y) => n3 * 0.62 + 13 * k * Math.sin(y * 0.042 / Math.sqrt(k) + ph) + 4 * Math.sin(y * 0.11 + ph2);
    const streams = [];
    if (gen3.type === "valley") for (let i = 0; i < Math.round(2 + 2 * k); i++) {
      const side2 = i % 2 ? 1 : -1, y = n3 * (0.12 + 0.76 * (i + 0.5) / Math.round(2 + 2 * k));
      if (side2 < 0 && Math.abs(y - n3 / 2) < 46) continue;
      streams.push({ side: side2, y, sl: (r() - 0.5) * 0.5, p: r() * 6 });
    }
    const line = (d, hw, bed, h) => Math.min(h, lerp(bed, h, sstep(hw, hw + 4.5, d)));
    const ponds = [];
    if (!dry && !sea) for (let i = 0; i < Math.round((k * k - 0.6) * 1.6 * W2); i++) ponds.push([r() * n3, r() * n3, 4 + r() * r() * 11]);
    return (x, y) => {
      const ox = Math.max(0, -x, x - n3), oy2 = Math.max(0, -y, y - n3), out = Math.hypot(ox, oy2);
      let h = 0.62 + fbm(x * 0.02, y * 0.02, s) * 1.1 + fbm(x * 0.07, y * 0.07, s + 5) * 0.16;
      h = Math.max(h, 0.3 + h * 0.12);
      const ridge = 1 - Math.abs(fbm(x * 0.024, y * 0.024, s + 9, 5)), peak = ridge * ridge;
      if (dry) h += Math.abs(Math.sin(x * 0.11 + y * 0.05 + fbm(x * 0.02, y * 0.02, s + 33) * 5)) * 0.3;
      const start2 = 1 - sstep(0, 12, Math.hypot(Math.max(0, 28 - x, x - 66), Math.max(0, 34 + oy - y, y - 94 - oy)));
      let up = 0;
      for (const [a, b, q, t3] of hillAt) {
        const d = ((x - a) ** 2 + (y - b) ** 2) / (q * q);
        if (d < 6) up += Math.exp(-d) * t3;
      }
      h += up * H * (0.55 + 0.6 * peak) + Math.max(0, fbm(x * 0.03, y * 0.03, s + 60)) * 1.1 * Math.max(0, H - 0.6);
      const rim = (f2) => h += sstep(6, 46, out) * peak * 21 * f2;
      if (gen3.type === "delta") {
        rim(1 - sstep(n3 * 0.74, n3 * 0.97, y));
        const hw = (4.2 + sstep(n3 * 0.6, n3, y) * 6) * W2, rc2 = river(y);
        h = line(Math.abs(x - rc2), hw, -1.5, h);
        for (let i = 1; i <= Math.round(k) + (W2 > 1.2 ? 1 : 0); i++) {
          const y0 = n3 * (0.82 - i * 0.14), side2 = i % 2 ? 1 : -1, t3 = y - y0;
          if (t3 > -6 && (side2 > 0 || y0 > n3 * 0.5 + 34)) h = line(Math.abs(x - (river(Math.max(y, y0)) + side2 * Math.max(0, t3) * (0.5 + i * 0.12) + 3 * Math.sin(y * 0.09 + i))), 2.6 * W2 * sstep(-6, 4, t3), -1.3, h);
        }
        h = lerp(h, SEA, sstep(-5, 5, y - (n3 * 0.885 + 5 * Math.sin(x * 0.055 + 1) + 4 * fbm(x * 0.05, 3, s))));
      } else if (gen3.type === "lake") {
        rim(1.15);
        h += sstep(2, 42, out) * 4;
        const cx = n3 * 0.64, cy = n3 * 0.47, a = Math.atan2(y - cy, x - cx), d = Math.hypot(x - cx, y - cy) / ((23 + 6 * fbm(Math.cos(a) * 1.5 + 2, Math.sin(a) * 1.5, s)) * (0.4 + 0.6 * k) * Math.sqrt(W2));
        h = lerp(-1.8, h, sstep(0.78, 1.08, d));
        h = line(Math.abs(y - cy - 7 * Math.sin(x * 0.05 + ph)) + (x < cx ? 99 : 0), 1.5 * W2, -0.9, h);
      } else if (gen3.type === "valley") {
        h += sstep(0.3, 0.5, Math.abs(x / n3 - 0.5)) * peak * 9 * H * (x < n3 / 2 ? sstep(20, 40, Math.abs(y - n3 / 2)) : 1);
        h += sstep(2, 46, ox) * peak * 21;
        const rc2 = river(y), hw = (5 + 1.4 * k) * W2;
        for (const t3 of streams) {
          const d = (x - rc2) * t3.side, yy = t3.y + d * t3.sl + 5 * Math.sin(d * 0.07 + t3.p);
          if (d > 0) h = line(Math.abs(y - yy), 1.6 * W2 * (1 - clamp(d / (n3 * 0.7), 0, 0.5)), -0.95, h);
        }
        h = line(Math.abs(x - rc2), hw, -1.7, h);
      } else if (gen3.type === "coast") {
        rim(1 - sstep(n3 * 0.5, n3 * 0.7, x));
        const c = n3 * lerp(0.84, 0.7, gen3.water / 100) + 7 * Math.sin(y * 0.05 + ph) + 8 * fbm(y * 0.03, 7, s), by = n3 * 0.5 + oy * 0.2, bx = c - 10 * Math.sqrt(k);
        const bay = Math.hypot((x - bx) / 1.15, y - by) / (15 * Math.sqrt(k) * Math.sqrt(W2)), mouth2 = Math.abs(y - by - 2) / (4.5 + k), head2 = Math.exp(-(((x - c - 3) / 9) ** 2)) * (Math.abs(y - by) < 34 ? 1 : 0);
        h += head2 * 1.2;
        h = lerp(h, SEA, sstep(-5, 5, x - c - head2 * 7));
        h = lerp(-2.2, h, sstep(0.8, 1.15, bay));
        if (x > bx) h = lerp(-2.2, h, sstep(0.75, 1.5, mouth2));
      } else if (dry) {
        rim(0.8);
        for (const [a, b, q] of lakes) h = lerp(-1.4, h, sstep(0.75, 1.3, Math.hypot(x - a, y - b) / q + fbm(x * 0.09, y * 0.09, s + 12) * 0.25));
      } else if (sea) {
        const cx = n3 / 2, cy = n3 / 2, a = Math.atan2(y - cy, x - cx);
        let land2 = 0;
        if (gen3.type === "island") {
          land2 = 1 - sstep(0.86, 1.06, Math.hypot(x - cx, y - cy) / (n3 * 0.4 * lerp(1.12, 0.88, gen3.water / 100) + n3 * 0.07 * fbm(Math.cos(a) * 1.4 * Math.sqrt(k) + 4, Math.sin(a) * 1.4 * Math.sqrt(k) + 4, s)));
          const lag = Math.hypot((x - n3 * 0.66) / 1.5, y - n3 * 0.64) / (10 * Math.sqrt(k) * W2);
          h = lerp(-1.3, h, sstep(0.6, 1.15, lag));
        } else land2 = 1 - sstep(0.85, 1.1, Math.hypot((x - 46) / 1.05, (y - cy) / 1.35) / (25 * lerp(1.15, 0.95, gen3.water / 100)) + fbm(x * 0.05, y * 0.05, s + 14) * 0.2);
        for (const [p, q, e] of isles) {
          const d = Math.hypot(x - p, y - q);
          if (d < e * 1.6) land2 = Math.max(land2, 1 - sstep(0.8, 1.15, d / e + fbm(x * 0.07, y * 0.07, s + 14) * 0.35));
        }
        h = lerp(SEA, h, land2);
        const far2 = fbm(x * 0.03, y * 0.03, s + 30);
        if (out > 14) h = Math.max(h, SEA + sstep(14, 40, out) * sstep(0.02, 0.4, far2) * 11 * peak);
        if (x < -8) h = Math.max(h, lerp(SEA, 0.9 + 12 * peak * sstep(-18, -55, x), sstep(-8, -16, x)));
      }
      for (const [a, b, q] of ponds) {
        const d = Math.hypot(x - a, y - b);
        if (d < q * 1.7) h = Math.min(h, lerp(-1.3, h, sstep(0.75, 1.3, d / q + fbm(x * 0.09, y * 0.09, s + 12) * 0.35)));
      }
      if (start2 > 0) h = lerp(h, Math.max(h > 1.5 ? 1.5 - (h - 1.5) * 0.1 : h, 0.42 + fbm(x * 0.05, y * 0.05, s + 21) * 0.12), start2);
      if (!sea) {
        const way = (1 - sstep(2.5, 13, Math.abs(y - n3 / 2 - 0.5))) * (1 - sstep(30, 46, x));
        if (way > 0) h = lerp(h, clamp(h, 0.45, 0.75 + clamp(x + 64, 0, 64) * 2e-3), way);
      }
      return out > 44 && h > 0.4 ? lerp(h, 0.4, sstep(44, 62, out)) : h;
    };
  }
  function woods(gen3, x, y, h) {
    const s = gen3.seed | 0, f2 = gen3.forest / 50;
    if (gen3.type === "desert") return h < 0.55 ? 0.35 * f2 : fbm(x * 0.05, y * 0.05, s + 70) > 0.3 ? 0.1 * f2 : 8e-3;
    return (sstep(-0.05, 0.45, fbm(x * 0.06, y * 0.06, s + 70) + (f2 - 1) * 0.35) * 0.95 + 0.05 + (h > 2 ? 0.35 : 0)) * Math.min(1.15, f2 + 0.1);
  }
  var ores = (gen3, n3) => {
    const m = Math.round(11 * (n3 / 128) ** 1.6 * lerp(0.3, 1.7, gen3.ore / 100) * (gen3.type === "desert" ? 1.4 : 1));
    return ["stone", "coal", "iron", ...Array.from({ length: m }, (_, i) => ["stone", "rare", "coal", "iron", "stone", "coal", "iron"][(i + (hash2(gen3.seed, 9) * 7 | 0)) % 7])];
  };

  // src/world.js
  var MAPS = {
    delta: { name: "River delta", text: "A wide river runs south to the sea. Flat, easy land on the west bank.", seed: 7 },
    island: { name: "Lone island", text: "Coast on every side and a long bridge to the mainland. Land is tight.", seed: 21 },
    lake: { name: "Highland lake", text: "A round lake ringed by mountains. Good views, steep edges.", seed: 43 }
  };
  var landName = (s) => (s.gen ? LANDS[s.gen.type] : MAPS[s.map])?.name;
  var AMOUNT = { stone: 16e3, coal: 14e3, iron: 12e3, rare: 3600 };
  var near = [];
  var deposits = (map, gen3, size) => {
    if (near[0] === map && near[1] === gen3 && near[2] === size) return near[3];
    const key4 = gen3 ? size + JSON.stringify(gen3) : map;
    if (!deps[key4]) deps[key4] = findOres(map, gen3, size);
    near = [map, gen3, size, deps[key4]];
    return deps[key4];
  };
  var findOres = (map, gen3, size) => {
    const hf = size / 2, oy = hf - 64, at4 = surface(map, gen3, size), s = gen3 ? gen3.seed : MAPS[map].seed, r = rng(s * 977 + 5), L2 = [], flat = (x, y) => {
      let a = 9, b = -9;
      for (let v = -2; v <= 2; v += 2) for (let u = -2; u <= 2; u += 2) {
        const h = at4(Math.round(x + u), Math.round(y + v));
        a = Math.min(a, h);
        b = Math.max(b, h);
      }
      return a > 0.12 && b - a < 1.5;
    };
    const want = gen3 ? ores(gen3, size) : ["stone", "coal", "iron", "stone", "rare", "coal", "iron", "stone", "coal", "rare", "iron", "stone", "coal", "iron", "rare"];
    want.forEach((k, n3) => {
      for (let i = 0; i < 300; i++) {
        const x = n3 < 3 ? r.i(35, 61) : r.i(5, size - 6), y = n3 < 3 ? r.i(35, 93) + oy : r.i(5, size - 6), far2 = n3 < 3 ? 13 : 11;
        if (Math.abs(y - hf) < 5 && x < 44 || n3 < 3 && Math.hypot(x - 46, y - hf) < 11 || n3 > 2 && x > 33 && x < 63 && y > 47 + oy && y < 82 + oy || !flat(x, y) || L2.some((d) => Math.hypot(d.x - x, d.y - y) < far2 - (i > 200 ? 3 : 0))) continue;
        const q = r.r(0.75, 1.35);
        L2.push({ k, x: x + 0.5, y: y + 0.5, r: +(3.4 * Math.sqrt(q)).toFixed(2), amt: Math.round(AMOUNT[k] * q / 100) * 100 });
        break;
      }
    });
    return L2;
  };
  var deps = {};
  var wells = [];
  var findPools = (map, gen3, size) => {
    const at4 = surface(map, gen3, size), s = gen3 ? gen3.seed : MAPS[map].seed, r = rng(s * 613 + 17), L2 = [], hf = size / 2, oy = hf - 64, many = (size / 128) ** 1.6, ore = gen3 ? gen3.ore / 50 : 1, dep = deposits(map, gen3, size), dry = gen3?.type === "desert";
    const add = (k, n3, sea, a, b, area) => {
      for (let q = 0; q < n3; q++) for (let i = 0; i < 260; i++) {
        const [x0, y0, x1, y1] = !q && area ? area : [7, 7, size - 8, size - 8], x = r.i(x0, x1), y = r.i(y0, y1), R3 = r.r(a, b), h = at4(x, y);
        if (sea ? Math.max(h, at4(x + 3, y), at4(x - 3, y), at4(x, y + 3), at4(x, y - 3)) > -0.9 : h < 0.15 || h > 3.5) continue;
        if (L2.some((d) => Math.hypot(d.x - x, d.y - y) < (d.k === k ? d.r + R3 + 2 : (d.r + R3) * 0.5)) || k === "oil" && !sea && dep.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + R3 * 0.7) || k === "oil" && !sea && Math.hypot(x - 46, y - hf) < 12) continue;
        L2.push({ k, x: x + 0.5, y: y + 0.5, r: +R3.toFixed(2), amt: Math.round(R3 * R3 * (k === "water" ? 13 : sea ? 620 : 150) / 50) * 50, ...sea ? { sea: 1 } : {} });
        break;
      }
    };
    add("water", Math.round((dry ? 3 : 5) * many), 0, 7, 12.5, [34, 34 + oy, 62, 94 + oy]);
    add("oil", Math.max(1, Math.round(3 * many * (0.3 + 0.7 * ore) * (dry ? 1.8 : 1))), 0, 4, 6.5, [24, 24 + oy, 74, 104 + oy]);
    add("oil", Math.round(3 * many * (0.3 + 0.7 * ore)), 1, 5.5, 8.5);
    return L2;
  };
  var Q = G + 1;
  var surface = (map, gen3, n3) => gen3 ? landFn(gen3, n3) : (x, y) => shape(map, x, y, MAPS[map].seed);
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
    quay: () => void 0,
    // height beside a stone canal bank, see net.js
    gen: null,
    // how the land was made (land.js); null: one of the first three maps, see shape()
    // H: heights of the tile corners, margin included. road, zone, tree, hwy, burnt, water, build: one value a tile.
    // bid: the building on it. own: districts. edge, over: worked out from the road network (net.js), partly covered
    // by a road, under a bridge. brim: partly covered by a building that stands at an angle. wire: under a power line in the air.
    rigs: 1,
    // goes up when an oil rig comes or goes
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
      const far2 = fbm(x * 0.03, y * 0.03, s + 30);
      if (out > 14) h = Math.max(h, -3 + sstep(14, 40, out) * sstep(0.02, 0.4, far2) * 11 * peak);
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
      W.water[i] = mn < -0.06 && !W.road[i] && W.edge[i] !== 1 ? 1 : 0;
      W.build[i] = mn > 0.06 && mx - mn < 0.62 ? 1 : 0;
    }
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

  // src/net.js
  var net_exports = {};
  __export(net_exports, {
    BED: () => BED,
    DEEP: () => DEEP,
    LEVEL: () => LEVEL,
    LIFT: () => LIFT,
    OVERWATER: () => OVERWATER,
    addNode: () => addNode,
    addSeg: () => addSeg,
    along: () => along,
    apart: () => apart,
    around: () => around,
    bankCorner: () => bankCorner,
    canGo: () => canGo,
    channel: () => channel,
    clearNet: () => clearNet,
    cover: () => cover,
    curveTable: () => curveTable,
    derive: () => derive,
    dropSeg: () => dropSeg,
    fillet: () => fillet,
    fromTiles: () => fromTiles,
    gate: () => gate,
    high: () => high,
    land: () => land,
    leads: () => leads,
    levelLand: () => levelLand,
    list: () => list,
    mend: () => mend,
    nearest: () => nearest,
    net: () => net,
    nodeNear: () => nodeNear,
    outside: () => outside,
    packNet: () => packNet,
    param: () => param,
    piece: () => piece,
    pointAt: () => pointAt,
    project: () => project,
    quay: () => quay,
    raster: () => raster,
    refreshNet: () => refreshNet,
    roadAt: () => roadAt,
    roadLength: () => roadLength,
    roomToMerge: () => roomToMerge,
    round: () => round,
    route: () => route,
    settle: () => settle,
    slow: () => slow,
    softLand: () => softLand,
    splitSeg: () => splitSeg,
    turnTo: () => turnTo,
    uncover: () => uncover,
    unpackNet: () => unpackNet,
    walled: () => walled,
    wayShape: () => wayShape
  });

  // src/roadinfo.js
  var ROADS = [
    null,
    { id: 1, name: "Street", cost: 40, up: 0.35, cap: 650, sp: 1.15, hw: 0.3, tw: 0.5, f: 1, b: 1, med: 0, cls: 1, walk: 1, zone: 1, util: 1, text: "Two lanes with pavements. Pipes and wires run underneath." },
    { id: 2, name: "Avenue", cost: 110, up: 0.9, cap: 1900, sp: 1.6, hw: 0.38, tw: 0.5, f: 2, b: 2, med: 0.05, cls: 2, walk: 1, zone: 1, util: 1, trees: 1, lvl: 2, text: "Four lanes and a planted median. Carries three times the traffic of a street." },
    { id: 3, name: "Highway", cost: 260, up: 1.8, cap: 5200, sp: 2.6, hw: 0.44, tw: 0.5, f: 2, b: 2, med: 0.04, cls: 3, zone: 0, util: 1, lvl: 4, text: "Four fast lanes. Buildings cannot front onto it." },
    { id: 4, name: "One-way street", cost: 45, up: 0.4, cap: 1100, sp: 1.25, hw: 0.3, tw: 0.5, f: 2, b: 0, med: 0, cls: 1, walk: 1, zone: 1, util: 1, text: "Two lanes, one direction. In pairs they move far more than two-way streets. Upgrade it again to flip it." },
    { id: 5, name: "Six-lane boulevard", cost: 240, up: 1.9, cap: 4200, sp: 1.75, hw: 0.74, tw: 1, f: 3, b: 3, med: 0.1, cls: 2, walk: 1, zone: 1, util: 1, trees: 2, lvl: 4, text: "Six lanes under a double row of trees. Two tiles wide, for the busiest routes." },
    { id: 6, name: "Country road", cost: 18, up: 0.15, cap: 420, sp: 1.1, hw: 0.24, tw: 0.4, f: 1, b: 1, med: 0, cls: 0, zone: 1, util: 0, text: "Cheap and quick to lay, but with no pipes or wires. Upgrade it before a town grows along it." },
    { id: 7, name: "Six-lane highway", cost: 420, up: 2.8, cap: 8200, sp: 2.9, hw: 0.72, tw: 0.8, f: 3, b: 3, med: 0.06, cls: 3, zone: 0, util: 1, lvl: 5, text: "The biggest road there is, for cross-city traffic." },
    { id: 8, name: "Ramp", cost: 90, up: 0.7, cap: 1500, sp: 1.6, hw: 0.17, tw: 0.25, f: 1, b: 0, med: 0, cls: 2, zone: 0, util: 1, text: "One lane, one way. Links highways and flyovers to the streets below." },
    { id: 9, name: "One-way highway", cost: 210, up: 1.4, cap: 4100, sp: 2.8, hw: 0.4, tw: 0.48, f: 3, b: 0, med: 0, cls: 3, zone: 0, util: 1, lvl: 3, text: "Three fast lanes in one direction. Build two side by side, with ramps for exits." },
    { id: 10, name: "Roundabout", cost: 120, up: 0.9, cap: 1300, sp: 0.95, hw: 0.2, tw: 0.36, f: 1, b: 0, med: 0, cls: 2, walk: 1, zone: 0, util: 1, hide: 1, text: "" },
    { id: 11, name: "Large roundabout", cost: 170, up: 1.3, cap: 2400, sp: 1.1, hw: 0.3, tw: 0.46, f: 2, b: 0, med: 0, cls: 2, walk: 1, zone: 0, util: 1, hide: 1, text: "" },
    // railways: a network of their own (rail.js). gauge: half the distance between the rails; rmin: tightest curve.
    { id: 12, name: "Railway", rail: 1, tracks: 1, cost: 150, up: 0.9, cap: 0, sp: 3, hw: 0.26, tw: 0.4, f: 0, b: 0, med: 0, cls: 0, zone: 0, util: 0, hide: 1, gauge: 0.1, rmin: 3.5, text: "A single track. Trains pass each other at stations." },
    { id: 13, name: "Double track", rail: 1, tracks: 2, cost: 260, up: 1.5, cap: 0, sp: 3.4, hw: 0.5, tw: 0.66, f: 0, b: 0, med: 0, cls: 0, zone: 0, util: 0, hide: 1, gauge: 0.1, rmin: 4.5, lvl: 3, text: "Two tracks side by side: trains run both ways at once, at higher speed." }
  ];
  var trackOff = (T2) => T2.tracks > 1 ? [-0.24, 0.24] : [0];
  function laneOff(T2, i) {
    const e = T2.cls > 2 ? 0.03 : 0.012;
    if (!T2.b) return -T2.hw + e + 2 * (T2.hw - e) / T2.f * (i + 0.5);
    return T2.med + (T2.hw - e - T2.med) / T2.f * (i + 0.5);
  }
  var WAYS = [
    null,
    { id: 1, name: "Stream", hw: 1.5, cost: 70, bed: -0.9, ship: 1, text: "A small river with sandy banks." },
    { id: 2, name: "River", hw: 3, cost: 160, bed: -1.3, ship: 2, text: "Wide enough for ferries and fishing boats." },
    { id: 3, name: "Great river", hw: 5.5, cost: 340, bed: -1.7, ship: 3, lvl: 3, text: "Deep and wide: cargo ships can sail up it." },
    { id: 4, name: "Canal", hw: 1, cost: 130, bed: -1, ship: 1, wall: 1, text: "Two tiles wide between stone quays. Homes along it gain value." },
    { id: 5, name: "Broad canal", hw: 1.75, cost: 220, bed: -1.1, ship: 2, wall: 1, text: "Stone quays, and room for ferries and fishing boats." },
    { id: 6, name: "Ship canal", hw: 3, cost: 420, bed: -1.5, ship: 3, wall: 1, lvl: 3, text: "Brings cargo ships deep into the city." }
  ];
  var LINES = [
    null,
    null,
    null,
    null,
    null,
    null,
    { id: 6, n: "Oil pipeline", m: "oil", cap: 900, u: "t", cost: 55, up: 0.6, text: "Joins wells and rigs to a refinery, tank, harbour or street. Piped wells give 10% more and need no trucks." }
  ];

  // src/catalog.js
  var ZONES = [
    null,
    { k: "R1", name: "Homes", den: "low density", cost: 8, text: "Houses and terraces. Quiet streets, few services needed." },
    { k: "R2", name: "Apartments", den: "high density", cost: 18, lvl: 4, text: "Blocks and towers. Needs good services to grow tall." },
    { k: "C1", name: "Shops", den: "low density", cost: 8, text: "Corner shops and small malls. Put them near homes." },
    { k: "C2", name: "Downtown", den: "high density", cost: 18, lvl: 5, text: "Department stores and hotels. Brings heavy traffic." },
    { k: "IN", name: "Industry", den: "factories", cost: 8, text: "Jobs and goods, but noisy and dirty. Keep it downwind." },
    { k: "OF", name: "Offices", den: "clean jobs", cost: 20, lvl: 5, text: "Clean, well-paid work for educated residents." }
  ];
  var S = {
    watertower: { c: "water", n: "Water tower", w: 1, d: 1, cost: 1800, up: 45, water: 220, t: "A quick start. Works anywhere." },
    pump: { c: "water", n: "Pumping station", w: 2, d: 2, cost: 5200, up: 130, water: 1100, shore: 1, t: "High output, but must stand on a shore." },
    sewage: { c: "water", n: "Sewage works", w: 3, d: 3, cost: 6500, up: 170, sewage: 1300, pol: [4, 0.35], t: "Treats waste water. Smells a little." },
    wind: { c: "power", n: "Wind turbine", w: 1, d: 1, cost: 2200, up: 40, power: 16, noise: [4, 0.3], windy: 1, t: "Clean. Makes more on high ground and by the sea." },
    coal: { c: "power", n: "Coal plant", w: 3, d: 3, cost: 9500, up: 360, power: 130, pol: [11, 0.95], noise: [6, 0.5], t: "Cheap bulk power with heavy smoke." },
    gas: { c: "power", n: "Gas plant", w: 2, d: 2, cost: 15e3, up: 420, power: 150, pol: [6, 0.45], noise: [5, 0.4], lvl: 4, t: "Compact, with half the smoke of coal." },
    solar: { c: "power", n: "Solar farm", w: 3, d: 3, cost: 17e3, up: 150, power: 75, lvl: 5, t: "Silent and clean, but hungry for land." },
    nuclear: { c: "power", n: "Nuclear plant", w: 4, d: 4, cost: 78e3, up: 1500, power: 780, lvl: 8, noise: [6, 0.3], t: "Enough for a metropolis." },
    landfill: { c: "waste", n: "Landfill", w: 3, d: 3, cost: 3800, up: 110, trash: 260, pol: [6, 0.6], t: "Cheap, ugly, and unpopular with neighbours." },
    incinerator: { c: "waste", n: "Incinerator", w: 2, d: 2, cost: 12e3, up: 300, trash: 620, power: 25, pol: [6, 0.42], lvl: 4, t: "Burns waste and returns some power." },
    recycle: { c: "waste", n: "Recycling centre", w: 2, d: 2, cost: 14500, up: 260, trash: 480, lvl: 5, t: "Clean handling of waste, with no smoke." },
    fire: { c: "safety", n: "Fire station", w: 2, d: 2, cost: 4200, up: 130, cov: ["fire", 26, 0.95], trucks: 2, t: "Sends two engines. Lowers fire risk along nearby roads." },
    firehq: { c: "safety", n: "Fire headquarters", w: 3, d: 3, cost: 16e3, up: 380, cov: ["fire", 50, 1], trucks: 5, lvl: 5, t: "Five engines and a helipad for a large district." },
    police: { c: "safety", n: "Police station", w: 2, d: 2, cost: 4600, up: 140, cov: ["police", 26, 0.95], lvl: 2, t: "Keeps crime down within reach by road." },
    policehq: { c: "safety", n: "Police headquarters", w: 3, d: 3, cost: 18e3, up: 420, cov: ["police", 50, 1], lvl: 5, t: "Covers a whole side of the city." },
    clinic: { c: "health", n: "Clinic", w: 2, d: 2, cost: 4800, up: 150, cov: ["health", 24, 0.85], cap: 2200, lvl: 2, t: "Everyday care for 2,200 residents." },
    hospital: { c: "health", n: "Hospital", w: 3, d: 3, cost: 24e3, up: 640, cov: ["health", 48, 1], cap: 14e3, lvl: 5, t: "Full care for 14,000 residents." },
    school: { c: "school", n: "Primary school", w: 2, d: 2, cost: 5200, up: 160, cov: ["edu1", 24, 1], cap: 1800, lvl: 2, t: "The first step: homes near a school reach higher levels." },
    high: { c: "school", n: "High school", w: 3, d: 3, cost: 13500, up: 340, cov: ["edu2", 34, 1], cap: 5e3, lvl: 4, t: "Skilled workers let industry and shops improve." },
    university: { c: "school", n: "University", w: 4, d: 4, cost: 42e3, up: 900, cov: ["edu3", 60, 1], cap: 18e3, lvl: 6, t: "Graduates fill offices and clean industry." },
    library: { c: "school", n: "Library", w: 2, d: 1, cost: 4e3, up: 90, park: [7, 0.35], cov: ["edu1", 12, 0.5], cap: 500, lvl: 3, t: "A small lift to learning and land value." },
    park1: { c: "parks", n: "Pocket park", w: 1, d: 1, cost: 500, up: 12, park: [5, 0.4], t: "Four trees, a fountain and a bench." },
    play: { c: "parks", n: "Playground", w: 1, d: 1, cost: 650, up: 14, park: [5, 0.45], t: "Slides and swings for families." },
    plaza: { c: "parks", n: "Paved plaza", w: 1, d: 1, cost: 800, up: 16, park: [5, 0.45], t: "Suits downtown blocks." },
    park2: { c: "parks", n: "Lake park", w: 2, d: 2, cost: 2600, up: 45, park: [8, 0.7], lvl: 2, t: "A pond, a bandstand and old trees." },
    sports: { c: "parks", n: "Sports ground", w: 2, d: 2, cost: 3400, up: 60, park: [9, 0.65], lvl: 3, t: "A floodlit pitch and two courts." },
    garden: { c: "parks", n: "Botanical garden", w: 3, d: 3, cost: 11e3, up: 160, park: [13, 0.95], lvl: 5, t: "Glasshouse and flower beds. Lifts a whole district." },
    bus: { c: "transit", n: "Bus depot", w: 2, d: 2, cost: 6e3, up: 220, cov: ["transit", 28, 0.7], lvl: 3, t: "Takes about a third of trips off nearby roads." },
    metro: { c: "transit", n: "Metro station", w: 1, d: 1, cost: 9e3, up: 260, cov: ["transit", 16, 1], lvl: 5, t: "Best in pairs: each station serves the streets around it." },
    station: { c: "transit", n: "Railway station", w: 4, d: 2, cost: 12e3, up: 240, cov: ["transit", 30, 0.95], stop: 1, jobs: 12, lvl: 3, t: "Trains stop here. It needs a street in front and a straight track along its back, and another station down the line." },
    airport: { c: "transit", n: "Airport", w: 7, d: 4, cost: 95e3, up: 1600, noise: [12, 0.8], tour: 900, lvl: 8, one: 1, t: "Planes, visitors and noise. Boosts shops and offices." },
    quarry: { c: "trade", n: "Quarry", w: 3, d: 3, cost: 7500, up: 190, ore: ["stone"], make: ["stone", 0], jobs: 35, noise: [6, 0.4], pol: [5, 0.2], t: "Digs stone out of a stone deposit. The deposit runs out one day." },
    mine: { c: "trade", n: "Mine", w: 3, d: 3, cost: 11e3, up: 260, ore: ["coal", "iron", "rare"], make: ["coal", 0], jobs: 60, noise: [6, 0.35], pol: [7, 0.35], lvl: 2, t: "Brings up whatever lies below: coal, iron or rare metals." },
    forestry: { c: "trade", n: "Forestry camp", w: 2, d: 2, cost: 4200, up: 90, wood: 1, make: ["timber", 62], jobs: 14, t: "Cuts and replants the woods around it. More trees within 8 tiles, more timber." },
    farm: { c: "trade", n: "Farm", w: 4, d: 3, cost: 5200, up: 110, crop: 1, make: ["crops", 78], jobs: 16, t: "Busiest from spring to the autumn harvest. Smoke in the air spoils the crop." },
    depot: { c: "trade", n: "Trade depot", w: 3, d: 2, cost: 8e3, up: 120, jobs: 20, noise: [4, 0.25], lvl: 2, t: "Sells at full market price instead of 70%, stores more, and brings contracts from other towns." },
    gridlink: { c: "trade", n: "Power exchange", w: 2, d: 2, cost: 7500, up: 60, lvl: 3, t: "Sells up to 300 MW of spare power to the neighbours, and buys some when you run short." },
    waterlink: { c: "trade", n: "Water main", w: 2, d: 1, cost: 5500, up: 50, lvl: 3, t: "Pipes up to 1,500 kL of spare water to dry towns down the road." },
    furniture: { c: "trade", n: "Furniture works", w: 3, d: 2, cost: 14e3, up: 320, use: { timber: 60 }, make: ["furniture", 44], jobs: 55, noise: [4, 0.25], lvl: 3, t: "Turns timber into furniture worth far more." },
    foodworks: { c: "trade", n: "Food works", w: 3, d: 3, cost: 14e3, up: 300, use: { crops: 75 }, alt: { crops: "fish" }, make: ["food", 54], jobs: 60, noise: [4, 0.2], lvl: 3, t: "Turns crops or fish into packed food." },
    steel: { c: "trade", n: "Steelworks", w: 4, d: 3, cost: 36e3, up: 780, use: { iron: 80, coal: 50 }, make: ["steel", 78], jobs: 140, pol: [10, 0.8], noise: [7, 0.5], lvl: 5, t: "Iron and coal in, steel out. Pays well and smokes a lot." },
    freight: { c: "trade", n: "Freight terminal", w: 4, d: 2, cost: 16e3, up: 300, stop: 2, jobs: 30, noise: [4, 0.3], lvl: 4, t: "Loads goods onto trains: more room to store them and better prices, like a small harbour. Needs a street in front, a straight track behind, and the track must run on to the edge of the map." },
    oilwell: { c: "trade", n: "Oil well", w: 1, d: 1, cost: 6500, up: 110, pool: "oil", make: ["oil", 46], jobs: 8, noise: [3, 0.25], pol: [3, 0.14], lvl: 2, t: "A nodding pump over an oil field. The field runs dry one day." },
    oilrig: { c: "trade", n: "Oil rig", w: 3, d: 3, rig: 1, cost: 72e3, up: 1250, pool: "oil", make: ["oil", 360], jobs: 60, lvl: 6, t: "Drills under the sea. Its oil comes ashore by pipeline, or by tanker if you have a cargo harbour." },
    refinery: { c: "trade", n: "Refinery", w: 4, d: 3, cost: 34e3, up: 640, use: { oil: 150 }, make: ["fuel", 115], jobs: 90, pol: [9, 0.7], noise: [6, 0.4], lvl: 4, t: "Turns oil into fuel. Smokes day and night." },
    plastics: { c: "trade", n: "Plastics plant", w: 3, d: 3, cost: 24e3, up: 380, use: { oil: 65 }, make: ["plastics", 42], jobs: 75, pol: [6, 0.4], noise: [4, 0.25], lvl: 5, t: "Turns oil into plastics, worth four times as much." },
    oiltank: { c: "trade", n: "Oil tanks", w: 2, d: 2, cost: 5200, up: 40, store: 5e3, lvl: 3, t: "Room for 5,000 t of oil, fuel and plastics, to sell when prices are high." },
    oilcave: { c: "trade", n: "Underground oil store", w: 2, d: 2, cost: 15e3, up: 70, store: 25e3, lvl: 5, t: "Salt caverns with room for 25,000 t of oil, fuel and plastics. Hardly seen from above." },
    hotel: { c: "trade", n: "Grand hotel", w: 2, d: 2, cost: 18e3, up: 240, tour: 140, beds: 1, jobs: 45, lvl: 5, t: "Visitors stay longer and spend 12% more. Up to four hotels help." },
    datacentre: { c: "trade", n: "Data centre", w: 3, d: 3, cost: 48e3, up: 700, earn: 2700, draw: 60, wash: 320, jobs: 30, lvl: 6, t: "Rents out computing to the world. Uses 60 MW and wants an educated city." },
    convention: { c: "trade", n: "Convention centre", w: 4, d: 3, cost: 52e3, up: 620, tour: 450, park: [8, 0.3], jobs: 40, lvl: 6, one: 1, t: "Fairs and congresses every few months. A pleasant, safe city draws bigger ones." },
    electronics: { c: "trade", n: "Electronics plant", w: 3, d: 3, cost: 6e4, up: 900, use: { rare: 22, steel: 10 }, late: 1, make: ["electronics", 27], jobs: 150, lvl: 7, t: "Rare metals and steel become the most valuable goods of all." },
    // dock: the biggest ship it takes (see SHIP in nav.js); sea: needs a way to the open sea. Its back faces the water.
    ferry: { c: "port", n: "Ferry stop", w: 2, d: 1, cost: 7e3, up: 170, dock: 2, cov: ["transit", 18, 0.8], lvl: 2, t: "Boats sail between stops that share the same water, so people can cross without a road. Build at least two." },
    fishery: { c: "port", n: "Fishing harbour", w: 3, d: 2, cost: 9e3, up: 150, dock: 1, make: ["fish", 85], jobs: 32, noise: [4, 0.2], pol: [3, 0.12], t: "Sells its catch, or sends it to a food works. Too many boats and the fish run out." },
    marina: { c: "port", n: "Marina", w: 3, d: 2, cost: 15e3, up: 190, dock: 1, park: [10, 0.7], tour: 170, jobs: 12, lvl: 4, t: "Moorings for sailing boats. Visitors and neighbours love it." },
    harbour: { c: "port", n: "Cargo harbour", w: 5, d: 3, cost: 38e3, up: 560, dock: 3, sea: 1, jobs: 95, noise: [7, 0.45], pol: [5, 0.25], lvl: 3, t: "Ships pay 15% more than trucks and take far bigger loads. They bring in what your works lack at a lower price, and take trucks off the highway." },
    cruise: { c: "port", n: "Cruise terminal", w: 5, d: 2, cost: 72e3, up: 950, dock: 3, sea: 1, tour: 1100, jobs: 60, noise: [5, 0.2], lvl: 6, t: "White ships full of visitors. They spend more in a clean, safe and pretty city." },
    cityhall: { c: "marks", n: "City hall", w: 3, d: 3, cost: 12e3, up: 120, park: [14, 0.6], lvl: 3, one: 1, happy: 3, t: "Civic pride. Unlocks city policies." },
    wheel: { c: "marks", n: "Ferris wheel", w: 2, d: 2, cost: 16e3, up: 140, park: [12, 0.8], tour: 180, lvl: 4, one: 1, t: "A slow turn above the rooftops. Lovely at night." },
    museum: { c: "marks", n: "Modern museum", w: 3, d: 3, cost: 26e3, up: 260, park: [14, 0.85], tour: 320, lvl: 6, one: 1, t: "Odd angles, famous visitors." },
    stadium: { c: "marks", n: "Stadium", w: 4, d: 4, cost: 48e3, up: 480, park: [16, 0.8], noise: [6, 0.4], tour: 600, lvl: 7, one: 1, t: "Match days fill the shops." },
    spire: { c: "marks", n: "Lookout spire", w: 2, d: 2, cost: 6e4, up: 350, park: [18, 1], tour: 700, lvl: 8, one: 1, t: "A sky deck over the whole region." },
    arcology: { c: "marks", n: "Garden arcology", w: 4, d: 4, cost: 24e4, up: 900, park: [20, 1], lvl: 10, one: 1, home: 5e3, happy: 5, t: "Five thousand people in one green tower. The final project." }
  };
  var CATS = [
    { k: "roads", n: "Roads" },
    { k: "zones", n: "Zones" },
    { k: "power", n: "Power" },
    { k: "water", n: "Water" },
    { k: "waste", n: "Waste" },
    { k: "safety", n: "Safety" },
    { k: "health", n: "Health" },
    { k: "school", n: "Schools" },
    { k: "parks", n: "Parks" },
    { k: "transit", n: "Transit" },
    { k: "trade", n: "Earn" },
    { k: "marks", n: "Landmarks" },
    { k: "port", n: "Ports" },
    { k: "land", n: "Land" }
  ];
  var LEVELS = [
    // population, title, cash reward
    [0, "Settlement", 0],
    [120, "Hamlet", 6e3],
    [400, "Village", 9e3],
    [1e3, "Small town", 14e3],
    [2400, "Town", 22e3],
    [5e3, "Large town", 32e3],
    [9e3, "City", 48e3],
    [16e3, "Big city", 7e4],
    [28e3, "Metropolis", 11e4],
    [45e3, "Megacity", 18e4]
  ];
  var POLICIES = {
    smoke: { n: "Smoke alarms", t: "Halves fire risk.", per: 0.05 },
    recycle: { n: "Kerbside recycling", t: "A quarter less garbage.", per: 0.07 },
    transit: { n: "Free transit", t: "A third more trips by bus and metro.", per: 0.12 },
    watch: { n: "Neighbourhood watch", t: "Less crime where police are thin.", per: 0.05 },
    green: { n: "Clean air rules", t: "Industry pollutes 35% less and pays 10% less tax.", per: 0.04 },
    shops: { n: "Late opening", t: "Shops earn 12% more; nights are noisier.", per: 0.03 }
  };
  var GOODS = {
    stone: { n: "Stone", u: "t", p: 6, dig: 115, m: 900 },
    coal: { n: "Coal", u: "t", p: 9, dig: 100, m: 900 },
    iron: { n: "Iron ore", u: "t", p: 12, dig: 85, m: 800 },
    rare: { n: "Rare metals", u: "t", p: 55, dig: 23, m: 160 },
    timber: { n: "Timber", u: "t", p: 8, m: 600 },
    crops: { n: "Crops", u: "t", p: 7, m: 900 },
    fish: { n: "Fish", u: "t", p: 10, m: 520 },
    furniture: { n: "Furniture", u: "t", p: 30, m: 320 },
    food: { n: "Packed food", u: "t", p: 24, m: 420 },
    steel: { n: "Steel", u: "t", p: 44, m: 480 },
    electronics: { n: "Electronics", u: "t", p: 150, m: 180 },
    goods: { n: "Everyday goods", u: "t", p: 14, m: 9e3 },
    oil: { n: "Oil", u: "t", p: 13, m: 900 },
    fuel: { n: "Fuel", u: "t", p: 34, m: 420 },
    plastics: { n: "Plastics", u: "t", p: 52, m: 240 },
    power: { n: "Electricity", u: "MW", p: 5.6, m: 1300 },
    water: { n: "Water", u: "kL", p: 0.25, m: 8e3 }
  };
  var TOWNS = ["Port Harrow", "Eastmere", "Kestrel Bay", "Stonebridge", "Aldham"];

  // src/city.js
  var city_exports = {};
  __export(city_exports, {
    BONDS: () => BONDS,
    C: () => C2,
    C2: () => C2,
    CAPR: () => CAPR,
    F32: () => F32,
    FIELDS: () => FIELDS,
    LOANS: () => LOANS,
    access: () => access,
    afford: () => afford,
    areaPrice: () => areaPrice,
    areasAllowed: () => areasAllowed,
    at: () => at,
    avg: () => avg,
    bond: () => bond,
    box: () => box,
    boxDist: () => boxDist,
    boxesMeet: () => boxesMeet,
    call: () => call,
    canPlace: () => canPlace,
    capOf: () => capOf,
    cells: () => cells,
    clash: () => clash,
    curved: () => curved,
    date: () => date,
    def: () => def,
    deposit: () => deposit,
    dirty: () => dirty,
    earn: () => earn,
    ev: () => ev,
    f: () => f,
    facing: () => facing,
    fireTick: () => fireTick,
    fits: () => fits,
    freeOk: () => freeOk,
    frees: () => frees,
    frontage: () => frontage,
    grant: () => grant,
    hook: () => hook,
    ignite: () => ignite,
    live: () => live,
    loan: () => loan,
    modelId: () => modelId,
    monthly: () => monthly,
    newDeal: () => newDeal,
    newEco: () => newEco,
    pay: () => pay,
    place: () => place,
    poolAt: () => poolAt,
    put2: () => put2,
    record: () => record,
    removeB: () => removeB,
    reset: () => reset,
    roadOk: () => roadOk,
    runsInto: () => runsInto,
    setB: () => setB,
    setRoad: () => setRoad,
    tier: () => tier,
    unlocked: () => unlocked,
    unrecord: () => unrecord,
    warned: () => warned
  });

  // src/rail.js
  var rail_exports = {};
  __export(rail_exports, {
    addRail: () => addRail,
    addRailNode: () => addRailNode,
    aroundRail: () => aroundRail,
    cuts: () => cuts,
    deriveRails: () => deriveRails,
    dropRail: () => dropRail,
    edgeOf: () => edgeOf,
    isRail: () => isRail,
    nearestRail: () => nearestRail,
    packRails: () => packRails,
    railNodeNear: () => railNodeNear,
    railed: () => railed,
    rails: () => rails,
    rasterRails: () => rasterRails,
    shapeRail: () => shapeRail,
    splitRail: () => splitRail,
    stationTrack: () => stationTrack,
    unpackRails: () => unpackRails
  });
  var isRail = (t3) => !!ROADS[t3]?.rail;
  var rails = [];
  var hash = [];
  var CELL = 4;
  var PI = Math.PI;
  var CW = 0;
  var cellOf = (v) => clamp((v + M) / CELL | 0, 0, CW - 1);
  function aroundRail(u, v, r = 0) {
    const out = /* @__PURE__ */ new Set();
    if (!CW) return out;
    for (let y = cellOf(v - r); y <= cellOf(v + r); y++) for (let x = cellOf(u - r); x <= cellOf(u + r); x++) for (const s of hash[y * CW + x]) out.add(s);
    return out;
  }
  function nearestRail(u, v, max, ok) {
    let b = null;
    for (const s of aroundRail(u, v, max + 1)) {
      if (ok && !ok(s)) continue;
      const p = project(s.g, u, v);
      if (p.d <= max && (!b || p.d < b.d)) b = { ...p, seg: s };
    }
    return b;
  }
  function railNodeNear(u, v, r, ok) {
    let b = null, bd = r;
    for (const s of aroundRail(u, v, r + 1)) for (const n3 of [net.rn.get(s.a), net.rn.get(s.b)]) {
      const d = Math.hypot(n3.x - u, n3.y - v);
      if (d < bd && (!ok || ok(n3))) {
        bd = d;
        b = n3;
      }
    }
    return b;
  }
  function shapeRail(s) {
    const a = net.rn.get(s.a), b = net.rn.get(s.b), key4 = `${a.x},${a.y},${s.cx},${s.cy},${b.x},${b.y}`;
    if (s.key !== key4) {
      s.key = key4;
      s.g = curveTable(a, { x: s.cx, y: s.cy }, b);
    }
    return s.g;
  }
  function addRailNode(x, y, h) {
    const n3 = { id: net.nid++, x, y, h };
    net.rn.set(n3.id, n3);
    return n3;
  }
  function addRail(a, b, cx, cy, t3, k = 0) {
    const s = { id: net.nid++, a: a.id, b: b.id, cx, cy, t: t3, k, ld: [0, 0] };
    net.rs.set(s.id, s);
    return s;
  }
  var mid = (p, q, t3) => ({ x: p.x + (q.x - p.x) * t3, y: p.y + (q.y - p.y) * t3 });
  function splitRail(s, d, param2) {
    const a = net.rn.get(s.a), b = net.rn.get(s.b), c = { x: s.cx, y: s.cy }, t3 = param2(a, c, b, shapeRail(s), d), p = mid(a, c, t3), q = mid(c, b, t3), m = mid(p, q, t3);
    const n3 = addRailNode(m.x, m.y, s.ha === void 0 ? a.h + (b.h - a.h) * t3 : high(s, d));
    net.rs.delete(s.id);
    const s1 = addRail(a, n3, p.x, p.y, s.t, s.k), s2 = addRail(n3, b, q.x, q.y, s.t, s.k);
    for (const z of [s1, s2]) shapeRail(z);
    s1.ha = a.h;
    s1.hb = s2.ha = n3.h;
    s2.hb = b.h;
    s1.ma = s1.mb = s2.ma = s2.mb = 0;
    return n3;
  }
  function dropRail(s) {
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
  var turn = (a, b) => {
    let d = b - a;
    while (d > PI) d -= 2 * PI;
    while (d < -PI) d += 2 * PI;
    return d;
  };
  function deriveRails() {
    CW = G / CELL;
    hash = Array.from({ length: CW * CW }, () => []);
    rails = [...net.rs.values()];
    for (const n3 of net.rn.values()) n3.arms = [];
    for (const s of rails) {
      const g = shapeRail(s), a = net.rn.get(s.a), b = net.rn.get(s.b), T2 = ROADS[s.t];
      s.ha = a.h;
      s.hb = b.h;
      s.trim = [0, 0];
      s.side = [[0, 0], [0, 0]];
      s.slip = s.face = 0;
      a.arms.push({ s, end: 0, dx: g.TX[0], dy: g.TY[0], ang: Math.atan2(g.TY[0], g.TX[0]), T: T2 });
      b.arms.push({ s, end: 1, dx: -g.TX[g.m], dy: -g.TY[g.m], ang: Math.atan2(-g.TY[g.m], -g.TX[g.m]), T: T2 });
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let q = 0; q <= g.m; q++) {
        x0 = Math.min(x0, g.X[q]);
        x1 = Math.max(x1, g.X[q]);
        y0 = Math.min(y0, g.Y[q]);
        y1 = Math.max(y1, g.Y[q]);
      }
      for (let y = cellOf(y0 - T2.tw); y <= cellOf(y1 + T2.tw); y++) for (let x = cellOf(x0 - T2.tw); x <= cellOf(x1 + T2.tw); x++) hash[y * CW + x].push(s);
    }
    for (const n3 of net.rn.values()) {
      const A2 = n3.arms, d = A2.length;
      for (const p of A2) p.gr = ((p.end ? p.s.ha : p.s.hb) - n3.h) / p.s.g.L;
      let main = A2.length === 2 ? [A2[0], A2[1]] : null, best = 0.5;
      if (d > 2) for (let i = 0; i < d; i++) for (let j = i + 1; j < d; j++) {
        const u = Math.abs(turn(A2[i].ang + PI, A2[j].ang));
        if (u < best) {
          best = u;
          main = [A2[i], A2[j]];
        }
      }
      n3.kind = d === 1 ? "end" : d === 2 ? "run" : "switch";
      for (const p of A2) {
        const m = d === 1 ? p.gr : main ? (main[0].gr - main[1].gr) / 2 * (p.dx * (main[0].dx - main[1].dx) + p.dy * (main[0].dy - main[1].dy)) / 2 : 0;
        if (p.end) p.s.mb = -m;
        else p.s.ma = m;
      }
    }
    for (const s of list) s.xs = null;
    for (const s of rails) {
      s.xs = [];
      if (s.k) continue;
      const near3 = /* @__PURE__ */ new Set();
      for (let d = 0; d <= s.g.L + 1; d += 1.5) {
        const p = along(s.g, d);
        for (const r of around(p.x, p.y, 1.5)) if (r.k === 0) near3.add(r);
      }
      for (const r of near3) for (const c of cuts(s.g, r.g)) {
        if (Math.abs(high(s, c.a) - high(r, c.b)) > 0.2) continue;
        const e = along(s.g, c.a), f2 = along(r.g, c.b), sin = Math.max(0.3, Math.abs(e.tx * f2.ty - e.ty * f2.tx));
        const x = { rail: s, road: r, d: c.a, sd: c.b, x: e.x, y: e.y, rw: ROADS[r.t].tw / sin, tw: ROADS[s.t].tw / sin };
        s.xs.push(x);
        (r.xs ||= []).push(x);
      }
    }
  }
  function cuts(g, h) {
    const out = [];
    for (let i = 0; i < g.m; i++) {
      const ax = g.X[i], ay = g.Y[i], ex = g.X[i + 1] - ax, ey = g.Y[i + 1] - ay;
      for (let j = 0; j < h.m; j++) {
        const cx = h.X[j], cy = h.Y[j], dx = h.X[j + 1] - cx, dy = h.Y[j + 1] - cy, cr = ex * dy - ey * dx;
        if (Math.abs(cr) < 1e-9) continue;
        const t3 = ((cx - ax) * dy - (cy - ay) * dx) / cr, w = ((cx - ax) * ey - (cy - ay) * ex) / cr;
        if (t3 < -1e-6 || t3 > 1 + 1e-6 || w < -1e-6 || w > 1 + 1e-6) continue;
        const a = (i + t3) / g.m * g.L, b = (j + w) / h.m * h.L;
        if (!out.some((o) => Math.abs(o.a - a) < 0.3)) out.push({ a, b });
      }
    }
    return out;
  }
  function rasterRails() {
    const p = {};
    for (const s of rails) {
      const T2 = ROADS[s.t], L2 = s.g.L, n3 = Math.max(1, Math.ceil(L2 / 0.22)), r = Math.ceil(T2.tw + 0.8), seen = /* @__PURE__ */ new Set();
      s.tiles = [];
      s.clear = [];
      s.grid = 0;
      for (let q = 0; q <= n3; q++) {
        along(s.g, L2 * q / n3, p);
        const cx = Math.floor(p.x), cy = Math.floor(p.y);
        for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
          if (!inMap(x, y)) continue;
          const i = idx(x, y), d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
          if (d < T2.tw + 0.55 && s.k < 2 && !s.clear.includes(i)) s.clear.push(i);
          if (d < T2.tw + 0.12) {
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
  var FRONT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  function stationTrack(x, y, w, d, rot) {
    const cx = x + w / 2, cy = y + d / 2, [fx, fy] = FRONT[Math.round(rot) % 4], half = Math.abs(fx) * w / 2 + Math.abs(fy) * d / 2;
    let best = null;
    for (const s of aroundRail(cx, cy, half + 2)) {
      if (s.k) continue;
      const p = project(s.g, cx, cy), T2 = ROADS[s.t], e = along(s.g, p.s);
      if (p.d > half + T2.tw + 0.45 || p.d < half + T2.tw - 0.3 || Math.abs(e.tx * fy - e.ty * fx) < 0.97) continue;
      if ((e.x - cx) * fx + (e.y - cy) * fy > -0.4) continue;
      if (p.s < 0.6 || p.s > s.g.L - 0.6 && !(net.rn.get(s.b).arms?.length === 2)) continue;
      if (!best || p.d < best.dist) best = { s, d: p.s, dist: p.d };
    }
    return best;
  }
  var railKey = "";
  var railSet = { ok: /* @__PURE__ */ new Set(), out: /* @__PURE__ */ new Set() };
  var edgeOf = (n3) => n3.arms?.length === 1 && (n3.x < 1.2 || n3.y < 1.2 || n3.x > N - 1.2 || n3.y > N - 1.2);
  function railed(B) {
    const st = B.filter((b) => b.st), k = net.ver + ":" + st.map((b) => b.id + "." + b.st).join();
    if (k === railKey) return railSet;
    const P3 = /* @__PURE__ */ new Map(), f2 = (q) => {
      while (P3.has(q) && P3.get(q) !== q) q = P3.get(q);
      return q;
    };
    for (const s of net.rs.values()) {
      const a = f2(s.a), b = f2(s.b);
      if (a !== b) P3.set(a, b);
    }
    const edge2 = new Set([...net.rn.values()].filter(edgeOf).map((n4) => f2(n4.id))), at4 = /* @__PURE__ */ new Map(), n3 = /* @__PURE__ */ new Map();
    for (const b of st) {
      const q = stationTrack(b.x, b.y, b.w, b.d, b.rot);
      if (!q) continue;
      const g = f2(q.s.a) + ":" + b.st;
      at4.set(b.id, g);
      n3.set(g, (n3.get(g) || 0) + 1);
    }
    railKey = k;
    const out = new Set([...at4].filter(([, g]) => edge2.has(+g.split(":")[0])).map(([id]) => id));
    railSet = { ok: new Set([...at4].filter(([id, g]) => n3.get(g) > 1 || out.has(id)).map(([id]) => id)), out };
    return railSet;
  }
  var packRails = (r33) => net.rs.size ? { rn: [...net.rn.values()].map((n3) => [n3.id, r33(n3.x), r33(n3.y), r33(n3.h)]), rs: [...net.rs.values()].map((s) => [s.id, s.a, s.b, r33(s.cx), r33(s.cy), s.t, s.k]) } : {};
  function unpackRails(o) {
    net.rn = new Map((o.rn || []).map(([id, x, y, h]) => [id, { id, x, y, h }]));
    net.rs = new Map((o.rs || []).filter((q) => net.rn.has(q[1]) && net.rn.has(q[2]) && isRail(q[5])).map(([id, a, b, cx, cy, t3, k]) => [id, { id, a, b, cx, cy, t: t3, k, ld: [0, 0] }]));
  }

  // src/nav.js
  var nav_exports = {};
  __export(nav_exports, {
    SHIP: () => SHIP,
    berth: () => berth,
    berthOf: () => berthOf,
    cell: () => cell,
    course: () => course,
    dockAt: () => dockAt,
    ferryLines: () => ferryLines,
    field: () => field,
    fitsAt: () => fitsAt,
    mid: () => mid2,
    navKey: () => navKey,
    rounded: () => rounded,
    seaway: () => seaway,
    shut: () => shut,
    sideOf: () => sideOf,
    smoothCourse: () => smoothCourse,
    waters: () => waters
  });
  var SHIP = [null, { need: 1, under: 0, beam: 0.1, len: 0.3 }, { need: 2, under: 0.6, beam: 0.24, len: 0.85 }, { need: 3, under: 1.25, beam: 0.42, len: 2.3 }];
  var cell = (u, v) => clamp(Math.floor(v + M), 0, G - 1) * G + clamp(Math.floor(u + M), 0, G - 1);
  var mid2 = (i) => ({ x: i % G - M + 0.5, y: (i / G | 0) - M + 0.5 });
  var FAR = 1e9;
  var MOVES = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  var key = "";
  var wide;
  var low;
  var seas = {};
  var total = 0;
  var navKey = () => W.ver.terrain + "," + net.ver + "," + G + "," + W.rigs;
  function survey() {
    const k = navKey();
    if (k === key) return;
    key = k;
    seas = {};
    total = 0;
    const H = W.H, Q4 = G + 1;
    wide = new Float32Array(G * G);
    low = new Float32Array(G * G).fill(99);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const a = y * Q4 + x;
      if (H[a] < -0.45 && H[a + 1] < -0.45 && H[a + Q4] < -0.45 && H[a + Q4 + 1] < -0.45) {
        wide[y * G + x] = 9;
        total++;
      }
    }
    for (const b of C2.b.values()) if (b.s && S[b.s].rig) for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) wide[(y + M) * G + x + M] = 0;
    const at4 = (x, y) => x < 0 || y < 0 || x >= G || y >= G ? 9 : wide[y * G + x];
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const i = y * G + x;
      if (wide[i]) wide[i] = Math.min(wide[i], at4(x - 1, y) + 1, at4(x, y - 1) + 1, at4(x - 1, y - 1) + 1.4, at4(x + 1, y - 1) + 1.4);
    }
    for (let y = G - 1; y >= 0; y--) for (let x = G - 1; x >= 0; x--) {
      const i = y * G + x;
      if (wide[i]) wide[i] = Math.min(wide[i], at4(x + 1, y) + 1, at4(x, y + 1) + 1, at4(x + 1, y + 1) + 1.4, at4(x - 1, y + 1) + 1.4);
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
  var fitsAt = (i, c, any) => wide[i] >= SHIP[c].need - 0.35 && (any || low[i] >= SHIP[c].under);
  var shut = (i, c) => (survey(), wide[i] < SHIP[c].need - 1.3 || low[i] < SHIP[c].under);
  function field(src, c, { any = false, most = FAR } = {}) {
    survey();
    const D = new Float32Array(G * G).fill(FAR), B = Array.from({ length: 48 }, () => []);
    let n3 = 0;
    for (const i of src) if (fitsAt(i, c, any)) {
      D[i] = 0;
      B[0].push(i);
      n3++;
    }
    for (let d = 0, idle = 0; n3 > 0 && d < most && idle < 48; d++) {
      const q = B[d % 48];
      if (!q.length) {
        idle++;
        continue;
      }
      idle = 0;
      B[d % 48] = [];
      for (const i of q) {
        n3--;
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
            n3++;
          }
        }
      }
    }
    return D;
  }
  function seaway(c, any) {
    survey();
    const k = c + (any ? "x" : "");
    if (!seas[k]) {
      const src = [];
      for (let i = 0; i < G; i++) for (const a of [i, (G - 1) * G + i, i * G, i * G + G - 1]) if (wide[a] > SHIP[c].need) src.push(a);
      seas[k] = field(src, c, { any });
    }
    return seas[k];
  }
  var waters = () => (survey(), total);
  function course(D, i) {
    const out = [];
    if (D[i] >= FAR) return out;
    for (let g = 0; g < 4e3; g++) {
      out.push(mid2(i));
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
  function smoothCourse(P3, c) {
    if (P3.length < 3) return P3;
    const clear2 = (a, b) => {
      const n3 = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2);
      for (let i = 1; i < n3; i++) if (!fitsAt(cell(a.x + (b.x - a.x) * i / n3, a.y + (b.y - a.y) * i / n3), c)) return false;
      return true;
    };
    let L2 = [P3[0]];
    for (let i = 0; i < P3.length - 1; ) {
      let j = i + 1;
      for (const s of [32, 16, 8, 4, 2, 1]) while (j + s < P3.length && j + s - i < 60 && clear2(P3[i], P3[j + s])) j += s;
      L2.push(P3[j]);
      i = j;
    }
    return rounded(L2);
  }
  function rounded(L2, times2 = 3) {
    for (let k = 0; k < times2; k++) {
      const R3 = [L2[0]];
      for (let i = 0; i < L2.length - 1; i++) {
        const a = L2[i], b = L2[i + 1], q = i ? 0.25 : 0, r = i < L2.length - 2 ? 0.75 : 1;
        if (q) R3.push({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q });
        R3.push({ x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r });
      }
      L2 = R3;
    }
    return L2;
  }
  var OUT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  var inWater = (x, y) => net.cn.length && (channel(x, y, 0, walled)?.f ?? 1) < 0 || land(x, y) < -0.5;
  function berth(x, y, w, d, k, c, me = 0) {
    survey();
    const [nx, ny] = OUT[k], half = k % 2 ? d / 2 : w / 2, cx = x + w / 2 + nx * w / 2, cy = y + d / 2 + ny * d / 2, reach2 = (e) => {
      for (let t4 = 0.1; t4 < 3.7; t4 += 0.1) {
        const u = cx - ny * e + nx * t4, v = cy + nx * e + ny * t4, i = inMap(Math.floor(u), Math.floor(v)) ? idx(Math.floor(u), Math.floor(v)) : -1;
        if (i < 0 || W.road[i] || W.over[i] || W.bid[i] && W.bid[i] !== me) return 99;
        if (inWater(u, v)) return t4;
      }
      return 99;
    };
    const T2 = [-0.85, -0.4, 0, 0.4, 0.85].map((e) => reach2(e * half)), t3 = Math.max(...T2);
    if (t3 > 4) return null;
    const s = SHIP[c], q = t3 + s.beam + 0.07, o = { k, nx, ny, t: t3, x: cx + nx * q, y: cy + ny * q, hx: -ny, hy: nx, half };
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
  var small = /* @__PURE__ */ new Map();
  function pond(i, n3) {
    if (small.key !== key) {
      small = /* @__PURE__ */ new Map();
      small.key = key;
    }
    if (small.has(i)) return small.get(i);
    const seen = /* @__PURE__ */ new Set([i]);
    for (const a of seen) {
      if (seen.size >= n3) break;
      for (const b of [a - 1, a + 1, a - G, a + G]) if (b >= 0 && b < G * G && wide[b] > 0) seen.add(b);
    }
    const v = seen.size < n3;
    for (const a of v ? seen : [i]) small.set(a, v);
    return v;
  }
  function dockAt(s, x, y, w, d, k, me) {
    const c = S[s], o = berth(x, y, w, d, k, c.dock, me);
    if (!o) return "Its back must stand on open waterfront";
    if (o.i === void 0) return c.dock > 2 ? "The water here is too narrow or shallow for big ships" : "The water here is too narrow or shallow";
    if (c.sea && seaway(c.dock)[o.i] >= FAR) return seaway(c.dock, true)[o.i] < FAR ? "A bridge is too low for ships to pass. Raise it to a High flyover." : "There is no way to the open sea from here";
    if (s === "fishery" && pond(o.i, 220)) return "There is not enough open water for fish here";
    return o;
  }
  var sideOf = (rot) => (Math.round(rot) + 2) % 4;
  var kept = /* @__PURE__ */ new Map();
  function berthOf(b) {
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
  var lines = [];
  var linesK = "";
  function ferryLines(B) {
    const L2 = B.filter((b) => b.s === "ferry" && berthOf(b).ok), k = navKey() + L2.map((b) => b.id).join();
    if (k === linesK) return lines;
    linesK = k;
    lines = [];
    const seen = /* @__PURE__ */ new Set();
    for (const a of L2) {
      const D = field([berthOf(a).at.i], 2, { most: 2200 }), to = L2.filter((b) => b !== a).map((b) => [b, D[berthOf(b).at.i]]).filter((q) => q[1] < FAR && q[1] > 40).sort((p, q) => p[1] - q[1]).slice(0, 2);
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

  // src/city.js
  var hook = { cmd: null, id: null };
  var tell = (...a) => hook.cmd?.(a);
  var F32 = () => new Float32Array(N * N);
  var C2 = {};
  var ev = {};
  var call = (k, ...a) => ev[k] && ev[k](...a);
  var FIELDS = ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park", "pol", "noise", "crime", "value", "traffic", "load"];
  var f = {};
  onSize(() => {
    for (const k of FIELDS) f[k] = F32();
  });
  function reset(o = {}) {
    Object.assign(C2, { name: "New Brightwater", day: 0, money: 7e4, sandbox: false, hard: 1, b: /* @__PURE__ */ new Map(), nid: 1, pop: 0, jobs: 0, workers: 0, employed: 0, happy: 60, lvl: 1, edu: 0, tax: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, loans: [], dem: { R: 60, C: 20, I: 30, O: 0 }, util: { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, hist: [], inc: {}, month: {}, tour: 0, flow: 100, disasters: false, goal: 0, areas: 2, stats: { built: 0, fires: 0, best: 0 }, seed: 1, eco: newEco(), deal: newDeal(), grid: {} }, o);
    for (const k of FIELDS) f[k].fill(0);
    frees.clear();
    dirty.net = dirty.cov = dirty.lots = true;
    warned = {};
    call("reseed");
  }
  var newEco = () => ({ paid: { R: 9, C: 9, I: 9, O: 9 }, felt: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, in: 1, cyc: 1, wage: 1, rent: 1, burden: 1, com: 20, sick: 0.03, prod: 1, spend: 1, cust: 1, goods: 1, local: 0, tour: 0, fish: 1, port: 0, shipped: 0, oil: {}, charm: 1, sights: 0, beds: 0, toll: 0, park: 0, cars: 0, credit: 70, imp: 0, px: {}, ph: {}, mood: {}, sold: {}, stock: {}, made: {}, dug: {}, done: {}, flow: {}, lines: {}, offers: [], deals: [], rep: {}, oid: 1, fair: 90, hist: [] });
  var newDeal = () => ({ hold: {}, toll: 0, park: 0, sellP: 1, sellW: 1 });
  var warned = {};
  var dirty = { net: true, cov: true, lots: true };
  var at = (x, y) => inMap(x = Math.floor(x), y = Math.floor(y)) ? C2.b.get(W.bid[idx(x, y)]) : void 0;
  var def = (b) => b.s ? S[b.s] : ZONES[b.z];
  var date = (d = C2.day + 90) => ({ y: 1 + Math.floor(d / 360), m: Math.floor(d / 30) % 12, d: d % 30 + 1 });
  var afford = (n3) => C2.sandbox || C2.money >= n3;
  function pay(n3, why = "Building") {
    if (!C2.sandbox) C2.money -= n3;
    C2.month[why] = (C2.month[why] || 0) - n3;
    tell("pay", n3, why);
  }
  function grant(n3) {
    if (C2.sandbox || !n3) return;
    C2.money += n3;
    tell("grant", n3);
  }
  var earn = (n3, why) => {
    if (!C2.sandbox || n3 > 0) C2.money += n3;
    C2.month[why] = (C2.month[why] || 0) + n3;
  };
  var CAPR = { R1: 5, R2: 30, C1: 6, C2: 24, IN: 11, OF: 28 };
  function capOf(b) {
    if (b.s) return S[b.s].home || 0;
    const k = ZONES[b.z].k, a = b.w * b.d;
    return Math.round(CAPR[k] * (k === "R1" ? 1 + (a - 1) * 0.5 : a ** 1.04) * (1 + (b.lv - 1) * (k === "R1" ? 0.16 : 0.34)));
  }
  var tier = (lv) => lv < 3 ? 0 : lv < 5 ? 1 : 2;
  var modelId = (b) => b.s ? "S_" + b.s + (S[b.s].ore ? ":" + b.v : "") : `${ZONES[b.z].k}_${b.w > b.d && 0 ? 0 : b.fw}x${b.fd}_t${tier(b.lv)}_v${b.v}`;
  var fits = (x, y, w, d) => {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (!owned(i, j)) return "You do not own this land yet";
      const k = idx(i, j);
      if (W.water[k]) return "That is water";
      if (!W.build[k]) return "Too steep to build";
      if (W.edge[k] === 2) return "A canal is in the way";
      if (W.road[k] || W.edge[k]) return "A road is in the way";
      if (W.over[k]) return "A bridge is in the way";
      if (W.wire[k]) return "A power line is in the way";
      if (W.bid[k] || W.brim[k]) return "Something is already here";
    }
    return "";
  };
  function frontage(x, y, w, d) {
    let best = -1, bs = 0;
    for (let k = 0; k < 4; k++) {
      let n3 = 0;
      const L2 = k % 2 ? d : w;
      for (let i = 0; i < L2; i++) {
        const a = k === 0 ? [x + i, y + d] : k === 1 ? [x + w, y + i] : k === 2 ? [x + i, y - 1] : [x - 1, y + i];
        if (inMap(...a)) {
          const r = W.road[idx(...a)];
          if (r && r < 3) n3 += 1 + r * 0.1;
        }
      }
      if (n3 / L2 > bs) {
        bs = n3 / L2;
        best = k;
      }
    }
    return best;
  }
  function canPlace(s, x, y, rot, o) {
    const c = S[s], [w, d] = !o && rot % 2 ? [c.d, c.w] : [c.w, c.d];
    const e = c.rig ? rigFits(x, y, w, d) : o ? freeOk(x + w / 2, y + d / 2, w, d, rot) : fits(x, y, w, d);
    if (e) return e;
    if (c.one && [...C2.b.values()].some((b) => b.s === s)) return "You can only build one";
    if (c.ore) {
      const spot2 = deposit(x + w / 2, y + d / 2, c.ore);
      if (typeof spot2 === "string") return spot2;
    }
    if (c.pool) {
      const p = poolAt(x + w / 2, y + d / 2, c.pool);
      if (p.why) return p.why;
    }
    if (c.shore && !nearWater(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(d), o ? 2 : 1)) return "Must touch a shore";
    if (c.stop) {
      if (o) return "A station must stand square to a straight street";
      if (!stationTrack(x, y, w, d, rot)) return "Needs a straight track along its back";
    }
    if (c.dock) {
      if (o) return "Harbours must stand square to the water";
      const a = dockAt(s, x, y, w, d, sideOf(rot));
      if (typeof a === "string") return a;
    }
    if (!o && !c.off && !c.rig && frontage(x, y, w, d) < 0) return "Must touch a street or avenue";
    if (!afford(c.cost)) return "Not enough money";
    return "";
  }
  function deposit(x, y, kinds) {
    let other = "";
    for (let i = 0; i < W.dep.length; i++) {
      const d = W.dep[i];
      if (Math.hypot(d.x - x, d.y - y) > d.r) continue;
      const name = GOODS[d.k].n.toLowerCase();
      if (!kinds.includes(d.k)) other = d.k === "stone" ? "This is stone. Build a quarry here" : `This is ${name}. Build a mine here`;
      else if ((C2.eco.dug[i] || 0) >= d.amt) other = `The ${name} here is used up`;
      else return { ...d, i, left: d.amt - (C2.eco.dug[i] || 0) };
    }
    return other || "Must stand on a mineral deposit";
  }
  function poolAt(x, y, k) {
    let used = false;
    for (let i = 0; i < W.pools.length; i++) {
      const p = W.pools[i];
      if (p.k !== k || Math.hypot(p.x - x, p.y - y) > p.r) continue;
      if ((C2.eco.oil[i] || 0) >= p.amt) used = true;
      else return { i, p, left: p.amt - (C2.eco.oil[i] || 0) };
    }
    return { why: used ? "The oil here is used up" : "No oil here. Look for the dark areas." };
  }
  function rigFits(x, y, w, d) {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (!owned(i, j)) return "You do not own this water yet";
      const k = idx(i, j);
      if (!W.water[k] || Math.max(corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)) > -0.5) return "Must stand in open water";
      if (W.over[k]) return "A bridge is in the way";
      if (W.bid[k]) return "Something is already here";
    }
    return "";
  }
  var frees = /* @__PURE__ */ new Set();
  var box = (b) => {
    const t3 = b.rot * Math.PI / 2;
    return { x: b.x + b.w / 2, y: b.y + b.d / 2, c: Math.cos(t3), s: Math.sin(t3), w: b.fw / 2, d: b.fd / 2 };
  };
  var boxDist = (q, u, v) => {
    const dx = u - q.x, dy = v - q.y, a = Math.abs(dx * q.c - dy * q.s) - q.w, b = Math.abs(dx * q.s + dy * q.c) - q.d;
    return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
  };
  function coverTiles(q) {
    const own2 = [], brush = [], r = Math.hypot(q.w, q.d) + 0.71;
    for (let y = Math.floor(q.y - r); y <= q.y + r; y++) for (let x = Math.floor(q.x - r); x <= q.x + r; x++) {
      const dx = x + 0.5 - q.x, dy = y + 0.5 - q.y, a = Math.abs(dx * q.c - dy * q.s), b = Math.abs(dx * q.s + dy * q.c), e = 0.5 * (Math.abs(q.c) + Math.abs(q.s));
      if (a < q.w && b < q.d) own2.push(inMap(x, y) ? idx(x, y) : -1);
      else if (a < q.w + e - 0.06 && b < q.d + e - 0.06 && Math.abs(dx) < q.w * Math.abs(q.c) + q.d * Math.abs(q.s) + 0.44 && Math.abs(dy) < q.w * Math.abs(q.s) + q.d * Math.abs(q.c) + 0.44) brush.push(inMap(x, y) ? idx(x, y) : -1);
    }
    if (!own2.length) {
      const x = Math.floor(q.x), y = Math.floor(q.y), i = inMap(x, y) ? idx(x, y) : -1;
      own2.push(i);
      return { own: own2, brush: brush.filter((k) => k !== i) };
    }
    return { own: own2, brush };
  }
  var cells = (b) => {
    if (b.cells) return b.cells;
    if (b.o) {
      const t3 = coverTiles(box(b));
      b.brush = t3.brush.filter((i) => i >= 0);
      return b.cells = t3.own.filter((i) => i >= 0);
    }
    const a = [];
    for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) a.push(idx(i, j));
    return b.cells = a;
  };
  var baseOf = (b) => {
    if (b.s && S[b.s].rig) return 0;
    if (!b.o) return lotHeight(b.x, b.y, b.w, b.d);
    const q = box(b);
    let m = -9;
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) m = Math.max(m, land(q.x + u * q.w * q.c + v * q.d * q.s, q.y - u * q.w * q.s + v * q.d * q.c));
    return m + 0.035;
  };
  var boxesMeet = (p, q) => {
    const dx = q.x - p.x, dy = q.y - p.y;
    if (dx * dx + dy * dy > (Math.hypot(p.w, p.d) + Math.hypot(q.w, q.d)) ** 2) return false;
    for (const [a, b] of [[p.c, -p.s], [p.s, p.c], [q.c, -q.s], [q.s, q.c]]) {
      const r = (o) => o.w * Math.abs(o.c * a - o.s * b) + o.d * Math.abs(o.s * a + o.c * b);
      if (Math.abs(dx * a + dy * b) > r(p) + r(q) - 0.03) return false;
    }
    return true;
  };
  var runsInto = (g, tw, q) => {
    const r = Math.hypot(q.w, q.d) + tw, p = project(g, q.x, q.y);
    if (p.d > r) return false;
    const n3 = Math.ceil(g.L / 0.25), o = {};
    for (let i = 0; i <= n3; i++) {
      along(g, g.L * i / n3, o);
      if (boxDist(q, o.x, o.y) < tw - 0.07) return true;
    }
    return false;
  };
  var clash = (b, only) => {
    const q = box(b);
    if (only) return only.some((s) => s.k < 2 && runsInto(s.g, ROADS[s.t].tw, q));
    for (const s of around(q.x, q.y, Math.hypot(q.w, q.d) + 1)) if (s.k < 2 && runsInto(s.g, ROADS[s.t].tw, q)) return true;
    return false;
  };
  function freeOk(cx, cy, w, d, rot, z) {
    const q = box({ x: cx - w / 2, y: cy - d / 2, w, d, fw: w, fd: d, rot }), t3 = coverTiles(q);
    for (const i of t3.own) {
      if (i < 0 || !owned(i % N, i / N | 0)) return "You do not own this land yet";
      if (W.water[i]) return "That is water";
      if (!W.build[i]) return "Too steep to build";
      if (W.road[i] && W.road[i] < 4) return "A road is in the way";
      if (W.over[i]) return "A bridge is in the way";
      if (W.wire[i]) return "A power line is in the way";
      if (W.bid[i]) return "Something is already here";
      if (z && W.zone[i] !== z) return "zone";
    }
    for (const i of t3.brush) {
      if (i < 0) return "You do not own this land yet";
      if (W.water[i]) return "That is water";
      const o = W.bid[i] && C2.b.get(W.bid[i]);
      if (o && !o.o) return "Something is already here";
    }
    for (const s of around(q.x, q.y, Math.hypot(q.w, q.d) + 1)) if (s.k < 2 && runsInto(s.g, ROADS[s.t].tw, q)) return "A road is in the way";
    for (const o of frees) if (boxesMeet(q, o.box ||= box(o))) return "Something is already here";
    return "";
  }
  function facing(hit, w, d, s = hit.s) {
    const T2 = ROADS[hit.seg.t], o = along(hit.seg.g, s), nx = -o.ty * hit.side, ny = o.tx * hit.side, rot = Math.atan2(-nx, -ny) / (Math.PI / 2);
    for (const e of [0.02, 0.09, 0.18, 0.3]) {
      const r = T2.tw + e + d / 2, q = { x: o.x + nx * r, y: o.y + ny * r, rot }, b = box({ x: q.x - w / 2, y: q.y - d / 2, w, d, fw: w, fd: d, rot });
      if (!runsInto(hit.seg.g, T2.tw, b)) return q;
    }
    return null;
  }
  var curved = (s) => s.k === 0 && !s.grid && ROADS[s.t].zone;
  var record = (b) => [b.id, b.s || b.z, b.x, b.y, b.w, b.d, b.fw, b.fd, b.rot, b.lv, b.v, b.pop, b.job, b.hap, b.ab ? 1 : 0, b.bt, b.pw, b.wa, b.prob, b.o || 0];
  var unrecord = (r) => ({ id: r[0], ...typeof r[1] === "string" ? { s: r[1] } : { z: r[1] }, x: r[2], y: r[3], w: r[4], d: r[5], fw: r[6], fd: r[7], rot: r[8], lv: r[9], v: r[10], pop: r[11], job: r[12], hap: r[13], ab: r[14], bt: r[15], pw: r[16], wa: r[17], prob: r[18], o: r[19] || 0, trash: 0, bad: 0, fire: 0 });
  function setB(b, show2) {
    b.seed ??= hash2(b.x, b.y, b.id);
    b.h ??= baseOf(b);
    cells(b);
    for (const k of b.cells) {
      W.bid[k] = b.id;
      if (show2) W.tree[k] = W.burnt[k] = 0;
    }
    if (b.o) {
      frees.add(b);
      for (const k of b.brush) {
        W.brim[k]++;
        if (show2) W.tree[k] = 0;
      }
    }
    C2.b.set(b.id, b);
    if (b.s && S[b.s].rig) W.rigs++;
    if (!show2) return b;
    W.ver.tree++;
    dirty.net = dirty.lots = true;
    if (b.s) dirty.cov = true;
    call("added", b);
    return b;
  }
  function put2(b, rec) {
    if (rec) return setB(unrecord(rec), true);
    b.id = hook.id ? hook.id() : C2.nid++;
    Object.assign(b, { trash: 0, hap: 60, bad: 0, fire: 0, prob: "" });
    tell("put", record(b));
    return setB(b, true);
  }
  var KINDS = ["stone", "coal", "iron", "rare"];
  function place(s, x, y, rot, free3, o = 0) {
    const c = S[s], [w, d] = !o && rot % 2 ? [c.d, c.w] : [c.w, c.d];
    if (!free3) pay(c.cost, "Construction");
    C2.stats.built++;
    tell("built");
    const ore = c.ore && deposit(x + w / 2, y + d / 2, c.ore);
    return put2({ s, x, y, w, d, fw: c.w, fd: c.d, rot, o, lv: 1, v: ore?.k ? KINDS.indexOf(ore.k) : 0, pop: 0, job: 0, bt: free3 ? 1 : 0, pw: 1, wa: 1 });
  }
  function removeB(b, burn) {
    for (const k of cells(b)) {
      W.bid[k] = 0;
      if (burn) W.burnt[k] = 1;
    }
    if (frees.delete(b)) for (const k of b.brush) W.brim[k]--;
    C2.b.delete(b.id);
    if (b.s && S[b.s].rig) W.rigs++;
    tell("del", b.id, burn ? 1 : 0);
    dirty.net = dirty.lots = true;
    if (b.s) dirty.cov = true;
    call("removed", b, burn);
  }
  function roadOk(x, y, t3) {
    const i = idx(x, y);
    if (!owned(x, y)) return "You do not own this land yet";
    if (W.bid[i]) return "A building is in the way";
    if (W.hwy[i]) return "The regional highway stays";
    if (W.road[i] === t3) return "same";
    const a = corner(x, y), b = corner(x + 1, y), c = corner(x, y + 1), d = corner(x + 1, y + 1);
    if (!W.water[i] && Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.1) return "Too steep for a road";
    return "";
  }
  function setRoad(x, y, t3) {
    const i = idx(x, y);
    W.road[i] = t3;
    if (t3) {
      W.zone[i] = 0;
      W.tree[i] = 0;
    }
    dirty.net = dirty.cov = dirty.lots = true;
    W.ver.road++;
    W.ver.zone++;
    W.ver.tree++;
  }
  function access(b, util) {
    const q = box(b), F2 = (u, v) => [q.x + u * q.c + v * q.s, q.y - u * q.s + v * q.c], ok = (s) => s.k === 0 && ROADS[s.t].zone && (!util || ROADS[s.t].util);
    const L2 = [F2(0, q.d), F2(q.w, 0), F2(0, -q.d), F2(-q.w, 0)];
    for (let i = 0; i < b.fw; i++) L2.push(F2(i + 0.5 - q.w, q.d), F2(i + 0.5 - q.w, -q.d));
    for (let i = 0; i < b.fd; i++) L2.push(F2(q.w, i + 0.5 - q.d), F2(-q.w, i + 0.5 - q.d));
    for (const [x, y] of L2) {
      const n3 = nearest(x, y, 1.5, (s) => ok(s) && project(s.g, x, y).d < ROADS[s.t].tw + 0.36);
      if (n3) return { s: n3.seg, p: n3.s, side: n3.side, x, y };
    }
    return null;
  }
  var live = (b) => b.bt >= 1 && !b.ab && !b.fire;
  var avg = (b, k) => {
    const a = f[k];
    let s = 0;
    for (const i of b.cells || cells(b)) s += a[i];
    return s / b.cells.length;
  };
  function monthly(ahead) {
    const e = C2.eco, set = ahead ? C2.tax : e.paid, tax = {}, fund = ahead ? C2.fund : e.fund, pol = (k) => ahead ? C2.pol[k] ? 1 : 0 : e.pol[k] || 0;
    const o = { R: 0, C: 0, I: 0, O: 0, visitors: 0, sales: 0, grid: 0, duty: 0, data: 0, fees: 0, buy: 0, power: 0, water: 0, waste: 0, safety: 0, health: 0, school: 0, parks: 0, transit: 0, trade: 0, port: 0, marks: 0, roads: 0, policy: 0, staff: 0, loans: 0 };
    for (const k in set) tax[k] = set[k] * (1 - Math.max(0, set[k] - 9) * 0.028);
    const g = (v, k = 1) => 1 + (v - 1) * k * e.in, inR = g(e.wage, 0.6), inC = g(e.cust, 0.45) * g(e.prod, 0.4) * g(e.cyc, 0.5), inI = g(e.prod, 0.8) * g(e.cyc, 0.8) * (1 + e.local * 0.05), inO = g(e.prod, 0.8) * g(e.cyc, 0.6);
    for (const b of C2.b.values()) {
      if (b.bt < 1 || b.ab) continue;
      if (b.s) {
        const c = S[b.s];
        o[c.c] -= c.up * (fund[c.c] ?? 100) / 100;
        if (c.home) o.R += b.pop * tax.R * 0.17 * inR;
      } else if (b.z <= 2) o.R += b.pop * tax.R * (0.132 + b.lv * 0.016) * inR;
      else if (b.z <= 4) o.C += b.job * tax.C * (0.2 + b.lv * 0.028) * (0.55 + b.hap / 160) * (1 + pol("shops") * 0.12) * inC;
      else if (b.z === 5) o.I += b.job * tax.I * (0.19 + b.lv * 0.02) * (1 - pol("green") * 0.1) * inI;
      else o.O += b.job * tax.O * (0.23 + b.lv * 0.032) * inO;
    }
    for (const s of list) if (!s.hwy) o.roads -= ROADS[s.t].up * s.g.L * [1, 2.5, 3.5][s.k] * fund.roads / 100;
    for (const s of net.rs.values()) o.transit -= ROADS[s.t].up * (s.g?.L || 0) * [1, 2.5, 3.5][s.k] * fund.transit / 100;
    for (const c of net.cn) if (walled(c)) o.port -= wayShape(c).L * WAYS[c.t].cost * 6e-3;
    for (const l of net.li) o[{ power: "power", water: "water", sewer: "water", oil: "trade" }[LINES[l.t].m]] -= Math.hypot(l.x1 - l.x0, l.y1 - l.y0) * LINES[l.t].up;
    for (const k in POLICIES) o.policy -= C2.pop * POLICIES[k].per * pol(k);
    for (const l of C2.loans) o.loans -= l.pay;
    o.staff = -C2.pop * (0.1 + C2.pop / lerp(6e4, 46e3, e.in)) * g(e.wage, 0.7);
    o.visitors = C2.tour * 0.9 * clamp(C2.happy / 70, 0.4, 1.2) * (1 + Math.min(4, e.beds) * 0.12);
    o.sales = (e.flow.sale || 0) + (e.flow.deal || 0);
    o.buy = -(e.flow.buy || 0);
    o.grid = e.flow.grid || 0;
    o.duty = e.flow.duty || 0;
    o.data = e.flow.data || 0;
    o.fees = (e.flow.toll || 0) + (e.flow.parking || 0);
    const diff = C2.hard === 1 ? 1 : C2.hard > 1 ? 0.86 : 1.2;
    for (const k of ["R", "C", "I", "O"]) o[k] *= diff;
    o.net = 0;
    for (const k in o) if (k !== "net") o.net += o[k];
    return o;
  }
  var areaPrice = () => {
    const n3 = C2.areas - 2;
    return Math.round(AN > 4 ? 6e3 * 1.28 ** Math.min(n3, 10) * 1.035 ** Math.max(0, n3 - 10) : 6e3 * 1.55 ** n3);
  };
  var areasAllowed = () => C2.sandbox ? AN * AN : 2 + Math.floor((C2.lvl - 1) * (AN > 4 ? (AN * AN - 2) / 9 : 1.5));
  var unlocked = (l) => C2.sandbox || !l || C2.lvl >= l;
  var LOANS = [{ sum: 25e3, pay: 820, left: 36 }, { sum: 75e3, pay: 2450, left: 36 }, { sum: 2e5, pay: 5600, left: 48 }];
  function loan(i) {
    const l = LOANS[i];
    C2.loans.push({ ...l });
    C2.money += l.sum;
    tell("loan", i);
  }
  var BONDS = [5e4, 15e4, 4e5];
  function bond(sum, rate) {
    C2.loans.push({ sum, pay: Math.round(sum * rate / 1200), left: 60, end: sum, rate });
    C2.money += sum;
    tell("bond", sum, rate);
  }
  function ignite(b) {
    if (b.fire || b.bt < 1) return;
    b.fire = 0.01;
    b.heat = 0;
    C2.stats.fires++;
    tell("fire", b.id, 1);
    call("fire", b);
    call("changed", b);
  }
  function fireTick(dt) {
    for (const b of C2.b.values()) if (b.fire) {
      b.fire += dt * (b.hose ? -0.16 : 0.022);
      if (b.fire <= 0) {
        b.fire = 0;
        b.hose = 0;
        tell("fire", b.id, 0);
        call("changed", b);
        call("fireOut", b);
      } else if (b.fire >= 1) {
        const nb = [];
        for (let k = 0; k < 4; k++) {
          const o = at(b.x + (k === 0 ? -1 : k === 1 ? b.w : 0), b.y + (k === 2 ? -1 : k === 3 ? b.d : 0));
          if (o && !o.fire && o !== b) nb.push(o);
        }
        removeB(b, true);
        call("lost", b);
        for (const o of nb) if (Math.random() < 0.3 * (1 - avg(o, "fire") * 0.8)) ignite(o);
      }
    }
  }

  // src/grid.js
  var len = (l) => Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
  function plugs(s, m) {
    const c = S[s];
    if (!c) return false;
    if (m === "power") return !!(c.power || c.hub || s === "gridlink");
    if (m === "water") return !!(c.water || c.tank || s === "waterlink");
    if (m === "sewer") return !!c.sewage;
    return !!(c.pool === "oil" || c.store || c.use?.oil || c.burn || s === "harbour" || s === "depot");
  }
  var carries = (m) => (s) => s.k === 0 && (m === "oil" || ROADS[s.t].util);
  function joint(x, y, m) {
    const b = at(x, y);
    if (b?.s && plugs(b.s, m)) return { b };
    if (m === "power") return {};
    const n3 = nearest(x, y, 1.1, carries(m));
    return n3 && n3.d < ROADS[n3.seg.t].tw + 0.15 ? { s: n3.seg } : {};
  }
  function wireTiles() {
    W.wire.fill(0);
    for (const l of net.li) if (LINES[l.t].air) {
      const L2 = len(l), n3 = Math.ceil(L2 * 2);
      for (let i = 0; i <= n3; i++) {
        const x = l.x0 + (l.x1 - l.x0) * i / n3, y = l.y0 + (l.y1 - l.y0) * i / n3;
        for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) if (inMap(Math.floor(x + a), Math.floor(y + b))) W.wire[idx(Math.floor(x + a), Math.floor(y + b))] = 1;
      }
    }
  }
  function lineAt(u, v, most = 0.8) {
    let b = null;
    for (const l of net.li) {
      const L2 = len(l), t3 = clamp(((u - l.x0) * (l.x1 - l.x0) + (v - l.y0) * (l.y1 - l.y0)) / (L2 * L2), 0, 1), x = l.x0 + (l.x1 - l.x0) * t3, y = l.y0 + (l.y1 - l.y0) * t3, d = Math.hypot(x - u, y - v);
      if (d < most) {
        most = d;
        b = { l, t: t3, x, y, d };
      }
    }
    return b;
  }

  // src/net.js
  var net = { n: /* @__PURE__ */ new Map(), s: /* @__PURE__ */ new Map(), rb: [], cn: [], li: [], rn: /* @__PURE__ */ new Map(), rs: /* @__PURE__ */ new Map(), nid: 1, ver: 1 };
  var LEVEL = 0.5;
  var DEEP = 0.62;
  var OVERWATER = 0.45;
  var LIFT = 0.035;
  var PI2 = Math.PI;
  var CELL2 = 4;
  var CW2;
  var hash3;
  onSize(() => {
    CW2 = G / CELL2;
    hash3 = Array.from({ length: CW2 * CW2 }, () => []);
  });
  var list = [];
  function land(u, v) {
    const fx = clamp(u + M, 0, G - 1e-3), fy = clamp(v + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, a = fx - x, b = fy - y, H = W.H, q = G + 1, i = y * q + x;
    return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + q] * (1 - a) + H[i + q + 1] * a) * b;
  }
  function softLand(u, v, r = 1.3) {
    const at4 = net.cn.length ? (a, b) => quay(a, b) ?? land(a, b) : land;
    let s = at4(u, v) * 2, n3 = 2;
    for (let k = 0; k < 8; k++) {
      s += at4(u + Math.cos(k * PI2 / 4) * r, v + Math.sin(k * PI2 / 4) * r);
      n3++;
    }
    return s / n3;
  }
  var BED = 0.75;
  function wayShape(c) {
    if (!c.g) {
      c.g = curveTable({ x: c.x0, y: c.y0 }, { x: c.cx, y: c.cy }, { x: c.x1, y: c.y1 });
      c.box = [Math.min(...c.g.X), Math.min(...c.g.Y), Math.max(...c.g.X), Math.max(...c.g.Y)];
    }
    return c.g;
  }
  function channel(u, v, most = 3, ok) {
    let f2 = 1e9, way = null;
    for (const c of net.cn) {
      if (ok && !ok(c)) continue;
      const g = wayShape(c), r = WAYS[c.t].hw + most, b = c.box;
      if (u < b[0] - r || v < b[1] - r || u > b[2] + r || v > b[3] + r) continue;
      const d = project(g, u, v).d - WAYS[c.t].hw;
      if (d < f2) {
        f2 = d;
        way = c;
      }
    }
    return f2 > most ? null : { f: f2, way };
  }
  var walled = (c) => WAYS[c.t].wall;
  var bankV = "";
  var bankM = /* @__PURE__ */ new Map();
  function bankCorner(x, y) {
    const v = net.ver + "," + W.ver.terrain;
    if (v !== bankV) {
      bankV = v;
      bankM.clear();
    }
    const i = hi(x, y), at4 = channel(x, y, BED, walled);
    if (!at4 || at4.f >= BED) return W.H[i];
    if (bankM.has(i)) return bankM.get(i);
    let s = 0, w = 0, wet2 = 0;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
      const h2 = W.H[hi(clamp(x + a, -M, N + M), clamp(y + b, -M, N + M))];
      if ((channel(x + a, y + b, BED, walled)?.f ?? 9) < BED) continue;
      const q = 1 / (a * a + b * b) ** 2;
      if (h2 < 0.05) {
        wet2 += q;
        continue;
      }
      s += h2 * q;
      w += q;
    }
    let h = w > wet2 ? s / w : W.H[i];
    for (const r of around(x, y, 1.6)) if (r.k === 0) {
      const p = project(r.g, x, y);
      if (p.d < ROADS[r.t].tw + 1.1) h = Math.min(h, high(r, p.s) - LIFT);
    }
    bankM.set(i, h);
    return h;
  }
  function quay(u, v) {
    const c = channel(u, v, 2.2, walled);
    if (!c || c.f < 0) return void 0;
    const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y;
    return (bankCorner(x, y) * (1 - a) + bankCorner(x + 1, y) * a) * (1 - b) + (bankCorner(x, y + 1) * (1 - a) + bankCorner(x + 1, y + 1) * a) * b;
  }
  W.quay = (u, v) => net.cn.length ? quay(u, v) : void 0;
  var bez = (p, a, c, b, t3) => {
    const s = 1 - t3;
    p[0] = s * s * a.x + 2 * s * t3 * c.x + t3 * t3 * b.x;
    p[1] = s * s * a.y + 2 * s * t3 * c.y + t3 * t3 * b.y;
    return p;
  };
  function curveTable(a, c, b) {
    const rough = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y), q = 48, T2 = [0], p = [0, 0], o = [a.x, a.y];
    for (let i = 1; i <= q; i++) {
      bez(p, a, c, b, i / q);
      T2.push(T2[i - 1] + Math.hypot(p[0] - o[0], p[1] - o[1]));
      o[0] = p[0];
      o[1] = p[1];
    }
    const L2 = Math.max(1e-4, T2[q]), chord = Math.hypot(b.x - a.x, b.y - a.y), straight = rough - chord < 1e-3 * Math.max(1, chord), m = straight ? 1 : Math.max(6, Math.ceil(L2 * 4));
    const g = { L: L2, m, straight, X: new Float32Array(m + 1), Y: new Float32Array(m + 1), TX: new Float32Array(m + 1), TY: new Float32Array(m + 1) };
    let j = 0;
    for (let i = 0; i <= m; i++) {
      const d = L2 * i / m;
      while (j < q - 1 && T2[j + 1] < d) j++;
      const t3 = straight ? i / m : i === m ? 1 : (j + (d - T2[j]) / Math.max(1e-6, T2[j + 1] - T2[j])) / q;
      bez(p, a, c, b, t3);
      g.X[i] = p[0];
      g.Y[i] = p[1];
      let dx = (1 - t3) * (c.x - a.x) + t3 * (b.x - c.x), dy = (1 - t3) * (c.y - a.y) + t3 * (b.y - c.y), l = Math.hypot(dx, dy);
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
  function along(g, d, o = {}) {
    const f2 = clamp(d / g.L, 0, 1) * g.m, i = Math.min(g.m - 1, f2 | 0), t3 = f2 - i;
    o.x = g.X[i] + (g.X[i + 1] - g.X[i]) * t3;
    o.y = g.Y[i] + (g.Y[i + 1] - g.Y[i]) * t3;
    const a = g.TX[i] + (g.TX[i + 1] - g.TX[i]) * t3, b = g.TY[i] + (g.TY[i + 1] - g.TY[i]) * t3, l = Math.hypot(a, b) || 1;
    o.tx = a / l;
    o.ty = b / l;
    return o;
  }
  function high(s, d) {
    const L2 = s.g.L, t3 = clamp(d / L2, 0, 1), t22 = t3 * t3, t32 = t22 * t3;
    return (2 * t32 - 3 * t22 + 1) * s.ha + (t32 - 2 * t22 + t3) * L2 * s.ma + (-2 * t32 + 3 * t22) * s.hb + (t32 - t22) * L2 * s.mb;
  }
  var pointAt = (s, d, o = {}) => {
    along(s.g, d, o);
    o.h = high(s, d);
    return o;
  };
  function project(g, u, v) {
    let bd = 1e9, bs = 0, side2 = 1;
    for (let i = 0; i < g.m; i++) {
      const ax = g.X[i], ay = g.Y[i], dx = g.X[i + 1] - ax, dy = g.Y[i + 1] - ay, l = dx * dx + dy * dy || 1e-9, t3 = clamp(((u - ax) * dx + (v - ay) * dy) / l, 0, 1), ex = u - ax - dx * t3, ey = v - ay - dy * t3, d = ex * ex + ey * ey;
      if (d < bd) {
        bd = d;
        bs = (i + t3) / g.m * g.L;
        side2 = ex * -dy + ey * dx >= 0 ? 1 : -1;
      }
    }
    return { d: Math.sqrt(bd), s: bs, side: side2 };
  }
  var cellOf2 = (v) => clamp((v + M) / CELL2 | 0, 0, CW2 - 1);
  function around(u, v, r = 0) {
    const out = /* @__PURE__ */ new Set();
    for (let y = cellOf2(v - r); y <= cellOf2(v + r); y++) for (let x = cellOf2(u - r); x <= cellOf2(u + r); x++) for (const s of hash3[y * CW2 + x]) out.add(s);
    return out;
  }
  function nearest(u, v, max, ok) {
    let b = null;
    for (const s of around(u, v, max + 1)) {
      if (ok && !ok(s)) continue;
      const p = project(s.g, u, v);
      if (p.d <= max && (!b || p.d < b.d)) b = { ...p, seg: s };
    }
    return b;
  }
  function nodeNear(u, v, r, ok) {
    let b = null, bd = r;
    for (const s of around(u, v, r + 1)) for (const n3 of [net.n.get(s.a), net.n.get(s.b)]) {
      const d = Math.hypot(n3.x - u, n3.y - v);
      if (d < bd && (!ok || ok(n3))) {
        bd = d;
        b = n3;
      }
    }
    return b;
  }
  function roadAt(u, v, y, reach2 = 0.02) {
    let b = null, bd = 1e9;
    for (const s of around(u, v, 1)) {
      const p = project(s.g, u, v), T2 = ROADS[s.t];
      if (p.d > T2.tw + reach2) continue;
      const h = high(s, p.s), e = y === void 0 ? (s.k === 2 ? 50 : -h) + p.d * 0.01 : Math.abs(h - y) + p.d * 0.02;
      if (e < bd) {
        bd = e;
        b = { ...p, seg: s, T: T2, h };
      }
    }
    return b;
  }
  function clearNet() {
    net.n.clear();
    net.s.clear();
    net.rb = [];
    net.cn = [];
    net.li = [];
    net.rn = /* @__PURE__ */ new Map();
    net.rs = /* @__PURE__ */ new Map();
    net.nid = 1;
  }
  function addNode(x, y, h, more) {
    const n3 = { id: net.nid++, x, y, h, ...more };
    net.n.set(n3.id, n3);
    return n3;
  }
  function addSeg(a, b, cx, cy, t3, k = 0, more) {
    const s = { id: net.nid++, a: a.id, b: b.id, cx, cy, t: t3, k, ld: [0, 0], ...more };
    net.s.set(s.id, s);
    return s;
  }
  var mid3 = (p, q, t3) => ({ x: lerp(p.x, q.x, t3), y: lerp(p.y, q.y, t3) });
  function param(a, c, b, g, d) {
    const p = along(g, d);
    if (g.straight) return clamp(d / g.L, 0, 1);
    let lo = 0, up = 1, q = [0, 0], best = 0.5, bd = 1e9;
    for (let i = 0; i <= 64; i++) {
      bez(q, a, c, b, i / 64);
      const e2 = Math.hypot(q[0] - p.x, q[1] - p.y);
      if (e2 < bd) {
        bd = e2;
        best = i / 64;
      }
    }
    lo = best - 1 / 64;
    up = best + 1 / 64;
    const e = (t3) => {
      bez(q, a, c, b, t3);
      return Math.hypot(q[0] - p.x, q[1] - p.y);
    };
    for (let i = 0; i < 18; i++) {
      const m1 = lo + (up - lo) / 3, m2 = up - (up - lo) / 3;
      if (e(m1) < e(m2)) up = m2;
      else lo = m1;
    }
    return clamp((lo + up) / 2, 0, 1);
  }
  function piece(a, c, b, t0, t1) {
    const at4 = (t3, u) => mid3(mid3(a, c, t3), mid3(c, b, t3), u);
    return [at4(t0, t0), at4(t0, t1), at4(t1, t1)];
  }
  function splitSeg(s, d, h) {
    const a = net.n.get(s.a), b = net.n.get(s.b), c = { x: s.cx, y: s.cy }, t3 = param(a, c, b, shapeOf(s), d), p = mid3(a, c, t3), q = mid3(c, b, t3), m = mid3(p, q, t3), y = h ?? (s.ha === void 0 ? lerp(a.h, b.h, t3) : high(s, d));
    const n3 = addNode(m.x, m.y, y), more = { hwy: s.hwy, ring: s.ring, nm: s.nm, ld: s.ld.slice() };
    net.s.delete(s.id);
    const s1 = addSeg(a, n3, p.x, p.y, s.t, s.k, more), s2 = addSeg(n3, b, q.x, q.y, s.t, s.k, { ...more, ld: s.ld.slice() });
    for (const z of [s1, s2]) {
      shapeOf(z);
    }
    s1.ha = a.h;
    s1.hb = s2.ha = n3.h;
    s2.hb = b.h;
    s1.ma = s1.mb = s2.ma = s2.mb = 0;
    return n3;
  }
  function shapeOf(s) {
    const a = net.n.get(s.a), b = net.n.get(s.b), key4 = `${a.x},${a.y},${s.cx},${s.cy},${b.x},${b.y}`;
    if (s.key !== key4) {
      s.key = key4;
      s.g = curveTable(a, { x: s.cx, y: s.cy }, b);
    }
    return s.g;
  }
  function dropSeg(s) {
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
  var turnTo = (a, b) => {
    let d = b - a;
    while (d > PI2) d -= 2 * PI2;
    while (d < -PI2) d += 2 * PI2;
    return d;
  };
  var pA = {};
  var pB = {};
  var beyond = (p) => net.n.get(p.end ? p.s.a : p.s.b);
  var reach = (p) => beyond(p).arms.length < 3 ? Math.max(p.s.g.L - 0.15, p.s.g.L * 0.85) : p.s.g.L * 0.85;
  function apart(p, r, flat = true) {
    const A2 = p.s.g, B = r.s.g, m = Math.min(reach(p), reach(r)), need = p.T.tw + r.T.tw + 0.02;
    let t3 = 0.3;
    for (; t3 < m; t3 += 0.12) {
      along(A2, p.end ? A2.L - t3 : t3, pA);
      along(B, r.end ? B.L - t3 : t3, pB);
      if (Math.hypot(pA.x - pB.x, pA.y - pB.y) >= need) break;
      if (flat && Math.abs(high(p.s, p.end ? A2.L - t3 : t3) - high(r.s, r.end ? B.L - t3 : t3)) > 0.3) break;
    }
    return Math.min(t3, m);
  }
  var leads = (p, q) => p.main !== q.main ? p.main : p.s.id < q.s.id;
  function leaves(p, r, side2, most) {
    if (!leads(r, p)) return 0;
    const A2 = p.s.g, B = r.s.g, o = p.T.tw * side2;
    for (let t3 = 0.06; t3 < most; t3 += 0.06) {
      along(A2, p.end ? A2.L - t3 : t3, pA);
      const k = p.end ? -1 : 1, x = pA.x - pA.ty * k * o, y = pA.y + pA.tx * k * o, q = project(B, x, y);
      along(B, q.s, pB);
      if (((y - pB.y) * pB.tx - (x - pB.x) * pB.ty) * (r.end ? -1 : 1) * side2 >= r.T.tw) return t3;
    }
    return most;
  }
  function derive() {
    hash3 = Array.from({ length: CW2 * CW2 }, () => []);
    list = [...net.s.values()];
    for (const n3 of net.n.values()) n3.arms = [];
    let i = 0;
    for (const s of list) {
      s.i = i++;
      const g = shapeOf(s), a = net.n.get(s.a), b = net.n.get(s.b), T2 = ROADS[s.t];
      s.grid = onGrid(s);
      s.ha = a.h;
      s.hb = b.h;
      a.arms.push({ s, end: 0, dx: g.TX[0], dy: g.TY[0], ang: Math.atan2(g.TY[0], g.TX[0]), T: T2 });
      b.arms.push({ s, end: 1, dx: -g.TX[g.m], dy: -g.TY[g.m], ang: Math.atan2(-g.TY[g.m], -g.TX[g.m]), T: T2 });
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let q = 0; q <= g.m; q++) {
        x0 = Math.min(x0, g.X[q]);
        x1 = Math.max(x1, g.X[q]);
        y0 = Math.min(y0, g.Y[q]);
        y1 = Math.max(y1, g.Y[q]);
      }
      for (let y = cellOf2(y0 - T2.tw); y <= cellOf2(y1 + T2.tw); y++) for (let x = cellOf2(x0 - T2.tw); x <= cellOf2(x1 + T2.tw); x++) hash3[y * CW2 + x].push(s);
      s.trim = [0, 0];
      s.side = [0, 0];
      s.slip = s.face = 0;
    }
    for (const n3 of net.n.values()) {
      const A2 = n3.arms.sort((p, q) => p.ang - q.ang), d = A2.length;
      for (const p of A2) {
        const o = net.n.get(p.end ? p.s.a : p.s.b);
        p.gr = (o.h - n3.h) / p.s.g.L;
      }
      n3.slips = 0;
      let main = null;
      if (d > 2) {
        let off = 0.4;
        for (let q = 0; q < d; q++) {
          let th2 = A2[(q + 1) % d].ang - A2[q].ang;
          if (th2 <= 0) th2 += 2 * PI2;
          if (th2 < 0.75) n3.slips++;
          for (let e = q + 1; e < d; e++) {
            const u = Math.abs(turnTo(A2[q].ang + PI2, A2[e].ang)) - (A2[q].T.cls + A2[e].T.cls) * 0.03;
            if (u < off) {
              off = u;
              main = [A2[q], A2[e]];
            }
          }
        }
        for (const p of A2) p.main = !!main?.includes(p);
      }
      for (const p of A2) {
        let m = d === 1 ? p.gr : d === 2 ? (A2[0].gr - A2[1].gr) / 2 * (p === A2[0] ? 1 : -1) : 0;
        if (n3.slips && main) m = (main[0].gr - main[1].gr) / 2 * (p.dx * (main[0].dx - main[1].dx) + p.dy * (main[0].dy - main[1].dy)) / 2;
        if (p.end) p.s.mb = -m;
        else p.s.ma = m;
      }
    }
    for (const n3 of net.n.values()) {
      const A2 = n3.arms, d = A2.length;
      n3.ring = A2.some((p) => p.s.ring);
      n3.bend = 0;
      if (d === 2) {
        n3.bend = Math.abs(turnTo(A2[0].ang + PI2, A2[1].ang));
        const same = A2[0].s.t === A2[1].s.t;
        n3.kind = n3.bend < 0.05 && same ? "run" : same ? "bend" : "join";
        for (const p of A2) {
          const r = Math.max(p.T.tw, 0.5) + (p.s.grid && A2[0].s.grid && A2[1].s.grid ? 0.05 : 0.5), tan = Math.tan(Math.min(n3.bend, 2.4) / 2);
          p.trim = n3.kind === "run" ? 0 : n3.kind === "bend" ? Math.min(r * tan, p.s.g.L * 0.48) : 0.2 + Math.max(0.08, Math.abs(A2[0].T.tw - A2[1].T.tw) * 2) + Math.max(p.T.tw, 0.5) * tan;
          p.ta = p.tb = p.trim;
        }
      } else if (d === 1) {
        n3.kind = "end";
        A2[0].trim = A2[0].ta = A2[0].tb = 0;
      } else {
        n3.kind = "cross";
        for (const p of A2) p.ta = p.tb = 0.16;
        for (let q = 0; q < d; q++) {
          const p = A2[q], r = A2[(q + 1) % d];
          let th2 = r.ang - p.ang;
          if (th2 <= 0) th2 += 2 * PI2;
          p.next = th2;
          if (th2 > 2.95) continue;
          if (th2 < 0.75) {
            p.tb = r.ta = apart(p, r);
            p.ta = Math.max(p.ta, leaves(p, r, -1, p.tb));
            r.tb = Math.max(r.tb, leaves(r, p, 1, r.ta));
            p.s.slip |= 1 << p.end;
            r.s.slip |= 1 << r.end;
            p.slip = true;
            p.s.face |= p.end ? 2 : 1;
            r.s.face |= r.end ? 1 : 2;
            continue;
          }
          const sn = Math.max(0.2, Math.sin(th2)), c = Math.cos(th2), rc2 = p.T.cls > 2 || r.T.cls > 2 ? 0.02 : 0.1;
          p.tb = Math.max(p.tb, (r.T.hw + p.T.hw * c) / sn + rc2, (r.T.tw + p.T.tw * c) / sn);
          r.ta = Math.max(r.ta, (p.T.hw + r.T.hw * c) / sn + rc2, (p.T.tw + r.T.tw * c) / sn);
        }
        for (const p of A2) p.trim = Math.max(p.ta, p.tb);
        if (!n3.slips) for (const p of A2) p.ta = p.tb = p.trim;
      }
      for (const p of A2) {
        p.s.trim[p.end] = p.trim;
        p.s.side[p.end] = [p.ta, p.tb];
      }
      n3.ctl = control(n3);
      if (n3.ctl === 1) {
        n3.sgs = 0;
        for (const p of A2) p.sg = -1;
        for (const p of A2) if (p.sg < 0) {
          let q = null, b = 0.75;
          for (const r of A2) if (r !== p && r.sg < 0) {
            const e = Math.abs(turnTo(p.ang + PI2, r.ang));
            if (e < b) {
              b = e;
              q = r;
            }
          }
          p.sg = n3.sgs;
          if (q) q.sg = n3.sgs;
          n3.sgs++;
        }
      }
    }
    for (const s of list) {
      const L2 = s.g.L, t3 = s.trim, sum = t3[0] + t3[1];
      if (sum > L2 - 0.04) {
        const k = Math.max(0, L2 - 0.04) / sum;
        t3[0] *= k;
        t3[1] *= k;
      }
      for (const e of [0, 1]) if (s.side[e]) s.side[e] = s.side[e].map((v) => Math.min(v, t3[e]));
      else s.side[e] = [t3[e], t3[e]];
    }
    deriveRails();
  }
  function control(n3) {
    if (n3.kind !== "cross") return 0;
    if (n3.ring) return 4;
    const A2 = n3.arms, top2 = Math.max(...A2.map((p) => p.T.cls)), low2 = Math.min(...A2.map((p) => p.T.cls));
    const ins = A2.filter((p) => p.T.b || p.end === 1).length, outs = A2.filter((p) => p.T.b || p.end === 0).length;
    if (ins < 2) return 0;
    if (outs < 2) return 2;
    if (n3.lt === 1) return 1;
    if (n3.slips && n3.lt !== 2 && A2.length === 3) return 2;
    if (n3.lt === 2) return top2 > low2 ? 2 : 3;
    if (top2 === 3) return 2;
    if (top2 === 2) return 1;
    return top2 > low2 ? 2 : 3;
  }
  var onGrid = (s) => {
    if (!s.g.straight) return 0;
    const a = net.n.get(s.a), b = net.n.get(s.b), v = Math.abs(a.x - b.x) < 0.02, h = Math.abs(a.y - b.y) < 0.02;
    if (!v && !h) return 0;
    const c = v ? a.x : a.y, f2 = Math.abs(c - Math.floor(c) - 0.5), T2 = ROADS[s.t];
    return T2.tw <= 0.5 ? f2 < 0.02 : f2 > 0.48;
  };
  function raster() {
    W.road.fill(0);
    W.edge.fill(0);
    W.over.fill(0);
    const p = {};
    for (const s of list) {
      const T2 = ROADS[s.t], grid = s.grid = onGrid(s), val = !T2.zone ? 3 : !grid ? 4 : T2.cls > 1 ? 2 : 1, L2 = s.g.L, n3 = Math.max(1, Math.ceil(L2 / 0.22)), r = Math.ceil(T2.tw + 0.8), seen = /* @__PURE__ */ new Set();
      s.tiles = [];
      for (let q = 0; q <= n3; q++) {
        along(s.g, L2 * q / n3, p);
        const sup = 0.5 * (Math.abs(p.tx) + Math.abs(p.ty)), cx = Math.floor(p.x), cy = Math.floor(p.y);
        for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
          if (!inMap(x, y)) continue;
          const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, d = Math.hypot(dx, dy), i = idx(x, y);
          if (d < T2.tw + 0.12) {
            if (!seen.has(i)) {
              seen.add(i);
              s.tiles.push(i);
            }
            if (s.k === 0 && (!W.road[i] || val < W.road[i])) W.road[i] = val;
            if (s.k === 1) W.over[i] = 1;
          } else if (s.k < 2 && Math.abs(dx * -p.ty + dy * p.tx) < T2.tw + sup - 0.06 && Math.abs(dx * p.tx + dy * p.ty) < sup) {
            if (s.k) W.over[i] = 1;
            else W.edge[i] = 1;
          }
        }
      }
    }
    rasterRails();
    for (const o of net.rb) for (let y = Math.floor(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.floor(o.x - o.r); x <= o.x + o.r; x++) if (inMap(x, y) && Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y) < o.r && !W.road[idx(x, y)]) W.edge[idx(x, y)] = 1;
    wireTiles();
    for (const c of net.cn) if (walled(c)) {
      const g = wayShape(c), r = WAYS[c.t].hw + 1.2, [x0, y0, x1, y1] = c.box;
      for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(N - 1, y1 + r); y++) for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(N - 1, x1 + r); x++) {
        const i = idx(x, y);
        if (!W.road[i] && !W.edge[i] && project(g, x + 0.5, y + 0.5).d < WAYS[c.t].hw + 1) W.edge[i] = 2;
      }
    }
  }
  function refreshNet() {
    derive();
    raster();
    net.ver++;
    W.ver.road++;
  }
  function levelLand(segs, touch3, cap2) {
    const want = /* @__PURE__ */ new Map();
    const add = (x, y, h, w, q = w) => {
      if (x < -M || y < -M || x > N + M || y > N + M) return;
      const i = hi(x, y), o = want.get(i);
      if (!o || w >= 1 && o.m < 1) want.set(i, { x, y, h: h * q * q, w: q * q, m: w, top: o ? o.top : 1e9 });
      else if (o.m >= 1 && w < 1) return;
      else {
        o.h += h * q * q;
        o.w += q * q;
        o.m = Math.max(o.m, w);
      }
    };
    const each = (s, reach2, fn) => {
      const g = s.g;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i <= g.m; i++) {
        x0 = Math.min(x0, g.X[i]);
        x1 = Math.max(x1, g.X[i]);
        y0 = Math.min(y0, g.Y[i]);
        y1 = Math.max(y1, g.Y[i]);
      }
      for (let y = Math.ceil(y0 - reach2); y <= y1 + reach2; y++) for (let x = Math.ceil(x0 - reach2); x <= x1 + reach2; x++) {
        const p = project(g, x, y);
        if (p.d <= reach2) fn(x, y, p);
      }
    };
    const all = new Set(segs);
    for (const s of segs) for (let i = 0; i <= s.g.m; i++) for (const o of [...around(s.g.X[i], s.g.Y[i], 3), ...aroundRail(s.g.X[i], s.g.Y[i], 3)]) all.add(o);
    const mine = new Set(segs);
    const near3 = /* @__PURE__ */ new Set();
    for (const s of segs) if (s.k < 2) each(s, ROADS[s.t].tw + 3, (x, y) => near3.add(hi(x, y)));
    const mouths = /* @__PURE__ */ new Map();
    for (const s of all) if (s.k === 0) for (const id of [s.a, s.b]) {
      const n4 = (isRail(s.t) ? net.rn : net.n).get(id);
      for (const a of n4.arms) if (a.s.k === 2) {
        const t3 = a.s.trim[a.end], m = { x: n4.x + a.dx * t3, y: n4.y + a.dy * t3, dx: a.dx, dy: a.dy };
        mouths.has(s) ? mouths.get(s).push(m) : mouths.set(s, [m]);
      }
    }
    for (const s of all) {
      const T2 = ROADS[s.t], full = T2.tw + 0.78;
      if (s.k === 0) each(s, full + (mine.has(s) ? 2.4 : 0.1), (x, y, p) => {
        if (!near3.has(hi(x, y))) return;
        for (const a of mouths.get(s) || []) if ((x - a.x) * a.dx + (y - a.y) * a.dy > 0.02) return;
        const w = p.d <= full ? 1 : 1 - sstep(full, full + 2.4, p.d);
        add(x, y, high(s, p.s) - LIFT, w, (p.s < 1e-3 || p.s > s.g.L - 1e-3 ? 0.1 : 1) * (w < 1 ? w : 1 / (0.12 + p.d)));
      });
      else if (s.k === 1) each(s, T2.tw + 0.8, (x, y, p) => {
        const i = hi(x, y), t3 = high(s, p.s) - 0.16;
        if (near3.has(i) && W.H[i] > t3) {
          const o = want.get(i);
          if (o) o.top = Math.min(o.top, t3);
          else want.set(i, { x, y, h: t3, w: 1, m: 1, top: t3 });
        }
      });
    }
    for (const o of net.rb) if (o.fresh) {
      for (let y = Math.ceil(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.ceil(o.x - o.r); x <= o.x + o.r; x++) if (Math.hypot(x - o.x, y - o.y) < o.r) add(x, y, o.h - LIFT + 0.03, 1);
    }
    let n3 = 0;
    for (const [i, o] of want) {
      const ch = net.cn.length && channel(o.x, o.y, BED);
      if (ch && ch.f < (walled(ch.way) ? BED : 0.3) && W.H[i] < 0.1) continue;
      let h = lerp(W.H[i], o.h / o.w, Math.min(1, o.m));
      if (o.m < 1 && W.H[i] < -0.06 && h > -0.06) h = W.H[i];
      if (h > o.top) h = o.top;
      const c = cap2?.(o.x, o.y);
      if (c !== void 0) {
        if (o.m < 1) continue;
        h = Math.min(h, c);
      }
      if (Math.abs(h - W.H[i]) < 6e-3) continue;
      touch3(i, Math.round(h * 100) / 100);
      n3++;
    }
    return n3 + cover([...all], touch3) + uncover(all, touch3);
  }
  var ROOM = 0.026;
  function uncover(segs, touch3) {
    const p = {}, q = G + 1;
    let n3 = 0;
    for (let pass = 0; pass < 14; pass++) {
      const low2 = /* @__PURE__ */ new Map();
      for (const s of segs) if (s.k < 2) {
        const T2 = ROADS[s.t], L2 = s.g.L, m = Math.max(1, Math.ceil(L2 / 0.25)), room = s.k ? 0.13 : ROOM;
        for (let i = 0; i <= m; i++) {
          pointAt(s, L2 * i / m, p);
          for (const o of [-1, -0.5, 0, 0.5, 1]) {
            const fx = clamp(p.x - p.ty * o * T2.tw + M, 0, G - 1e-3), fy = clamp(p.y + p.tx * o * T2.tw + M, 0, G - 1e-3), x = fx | 0, y = fy | 0, u = fx - x, v = fy - y, k = y * q + x;
            const V2 = v >= u ? [[k, 1 - v], [k + q, v - u], [k + q + 1, u]] : [[k, 1 - u], [k + 1, u - v], [k + q + 1, v]];
            let h = 0, w2 = 0;
            for (const [j, w] of V2) {
              h += W.H[j] * w;
              w2 += w * w;
            }
            const e = h - p.h + room;
            if (e < 2e-3) continue;
            for (const [j, w] of V2) if (w > 0.02) {
              const d = e * w / w2 + 2e-3;
              if (d > (low2.get(j) || 0)) low2.set(j, d);
            }
          }
        }
      }
      if (!low2.size) break;
      for (const [j, d] of low2) touch3(j, Math.floor((W.H[j] - d) * 100) / 100);
      n3 += low2.size;
    }
    return n3;
  }
  var ROOF = 0.36;
  function cover(segs, touch3) {
    const p = {};
    let n3 = 0;
    for (const s of segs) if (s.k === 2) {
      const T2 = ROADS[s.t], L2 = s.g.L, m = Math.max(1, Math.ceil(L2 / 0.25)), nodes = isRail(s.t) ? net.rn : net.n;
      const open2 = [s.a, s.b].map((id) => nodes.get(id)?.arms?.some((a) => a.s.k !== 2));
      for (let i = 0; i <= m; i++) {
        const d = L2 * i / m;
        if (open2[0] && d < 1.8 || open2[1] && d > L2 - 1.8) continue;
        pointAt(s, d, p);
        const want = Math.round((p.h + ROOF) * 100) / 100;
        for (const o of [-1, -0.5, 0, 0.5, 1]) {
          const fx = p.x - p.ty * o * (T2.tw + 0.2), fy = p.y + p.tx * o * (T2.tw + 0.2);
          for (const cy of [Math.floor(fy), Math.ceil(fy)]) for (const cx of [Math.floor(fx), Math.ceil(fx)]) {
            const j = hi(cx, cy), H = W.H[j];
            if (H === void 0 || H >= want) continue;
            let busy2 = false, wet2 = H < -0.06;
            for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (inMap(cx + a, cy + b) && W.water[idx(cx + a, cy + b)]) wet2 = true;
            if (wet2) {
              const bed = Math.round((p.h - 0.1) * 100) / 100;
              if (H > bed && Math.abs(o) < 1) {
                touch3(j, bed);
                n3++;
              }
              continue;
            }
            for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (inMap(cx + a, cy + b) && W.bid[idx(cx + a, cy + b)]) busy2 = true;
            const over = (q) => q.k < 2 && project(q.g, cx, cy).d < ROADS[q.t].tw + 0.7;
            if (busy2 || nearest(cx, cy, 1.6, over) || nearestRail(cx, cy, 1.6, over)) continue;
            touch3(j, want);
            n3++;
          }
        }
      }
    }
    return n3;
  }
  function round() {
    for (const n3 of net.n.values()) {
      n3.x = r3(n3.x);
      n3.y = r3(n3.y);
      n3.h = r3(n3.h);
    }
    for (const n3 of net.rn.values()) {
      n3.x = r3(n3.x);
      n3.y = r3(n3.y);
      n3.h = r3(n3.h);
    }
    for (const s of [...net.s.values(), ...net.rs.values()]) {
      s.cx = r3(s.cx);
      s.cy = r3(s.cy);
    }
  }
  function settle(touch3) {
    round();
    derive();
    levelLand(list, touch3);
    raster();
    net.ver++;
    W.ver.road++;
  }
  function fillet(n3, ok) {
    const [p, q] = n3.arms, S1 = p.s, S2 = q.s, T2 = p.T.tw <= q.T.tw ? p.T : q.T, W2 = Math.max(p.T.tw, q.T.tw);
    if (n3.arms.length !== 2 || n3.out || S1 === S2 || S1.ring || S2.ring || S1.hwy || S2.hwy || S1.k === 2 !== (S2.k === 2)) return null;
    if (!p.T.b !== !q.T.b || !p.T.b && p.end === q.end) return null;
    const bend = Math.abs(turnTo(p.ang + PI2, q.ang));
    if (bend < 0.05 || bend > 2.5) return null;
    const tan = Math.tan(bend / 2), t3 = Math.min((W2 + 1.6) * tan, S1.g.L - 0.3, S2.g.L - 0.3);
    if (t3 < 0.12 || t3 / tan < W2 + 0.2 || !ok(n3.x, n3.y, W2 + 1)) return null;
    const cut2 = (a2) => {
      const s = a2.s, m = splitSeg(s, a2.end ? s.g.L - t3 : t3);
      for (const z of net.s.values()) if (z.a === m.id && z.b === n3.id || z.a === n3.id && z.b === m.id) net.s.delete(z.id);
      return m;
    }, m1 = cut2(p), m2 = cut2(q), h = (m1.h + m2.h) / 2, up = h - land((m1.x + 2 * n3.x + m2.x) / 4, (m1.y + 2 * n3.y + m2.y) / 4);
    net.n.delete(n3.id);
    const a = p.end ? m1 : m2, b = p.end ? m2 : m1;
    return addSeg(a, b, n3.x, n3.y, T2.id, S1.k === S2.k ? S1.k : up > 0.25 ? 1 : 0, { nm: S1.nm });
  }
  function unite(n3, loose, most = 0.16) {
    const [p, q] = n3.arms, T2 = p.T, S1 = p.s, S2 = q.s;
    if (n3.arms.length !== 2 || n3.out || S1 === S2 || S1.t !== S2.t || S1.k !== S2.k && (S1.k && S2.k || !loose && S1.k + S2.k > 1) || S1.ring || S2.ring || !S1.hwy !== !S2.hwy || !T2.b && p.end === q.end || n3.bend > 0.06) return null;
    const [x, y] = p.end === 1 && (q.end === 0 || T2.b) ? [p, q] : [q, p], A2 = beyond(x), B = beyond(y), far2 = (a) => pointAt(a.s, a.end ? 0 : a.s.g.L), u = far2(x), v = far2(y), ka = x.end ? 1 : -1, kb = y.end ? 1 : -1;
    if (A2 === B || !loose && Math.abs(lerp(A2.h, B.h, x.s.g.L / (x.s.g.L + y.s.g.L)) - n3.h) > most) return null;
    const ax = u.tx * ka, ay = u.ty * ka, bx = v.tx * kb, by = v.ty * kb, cr = ax * by - ay * bx;
    let c = { x: (A2.x + B.x) / 2, y: (A2.y + B.y) / 2 };
    if (Math.abs(cr) > 0.01) {
      const f2 = ((B.x - A2.x) * by - (B.y - A2.y) * bx) / cr, e = ((B.x - A2.x) * ay - (B.y - A2.y) * ax) / cr;
      if (f2 > 0 && e > 0) c = { x: A2.x + ax * f2, y: A2.y + ay * f2 };
    }
    const g = curveTable(A2, c, B), z = {};
    for (const a of [x, y]) for (let i = 0; i <= 6; i++) {
      along(a.s.g, a.s.g.L * i / 6, z);
      if (project(g, z.x, z.y).d > (loose ? 0.3 : 0.1)) return null;
    }
    const ld = [0, 1].map((d) => (S1.ld[d] + S2.ld[d]) / 2), more = { hwy: x.s.hwy, nm: x.s.nm, ld };
    net.s.delete(S1.id);
    net.s.delete(S2.id);
    net.n.delete(n3.id);
    return addSeg(A2, B, c.x, c.y, T2.id, S1.k || S2.k, more);
  }
  function roomToMerge(fresh2) {
    for (let guard = 0; guard < 24; guard++) {
      derive();
      let did = null;
      for (const n3 of net.n.values()) if (n3.slips && !n3.ring && n3.arms.some((p) => fresh2.has(p.s.id))) {
        for (const p of n3.arms) if (p.slip) {
          const q = n3.arms[(n3.arms.indexOf(p) + 1) % n3.arms.length];
          if (apart(p, q, false) < Math.min(reach(p), reach(q)) - 0.13) continue;
          for (const a of reach(p) < reach(q) ? [p, q] : [q, p]) if (reach(a) < 9 && beyond(a).arms.length === 2) {
            const m = beyond(a), next2 = m.arms.find((z) => z.s !== a.s), l = a.s.g.L, b = a === p ? q : p;
            if (!next2 || !(did = unite(m, false, 0.36))) continue;
            derive();
            const c = n3.arms.find((z) => z.s === did), d = c && apart(c, b, false) + 0.5, e = d - l;
            if (c && e > 0.1 && did.g.L - d > 0.7 && next2.s.g.L - e > 0.4) {
              const { s } = next2, h = high(s, next2.end ? s.g.L - e : e), x = splitSeg(did, c.end ? did.g.L - d : d, h);
              for (const z of net.s.values()) if (z.a === x.id || z.b === x.id) {
                fresh2.add(z.id);
                if (z.a !== n3.id && z.b !== n3.id) z.k = s.k;
              }
            }
            break;
          }
          if (did) break;
        }
        if (did) break;
      }
      if (!did) break;
      fresh2.add(did.id);
    }
    for (const n3 of net.n.values()) if (n3.slips && n3.arms.some((p) => fresh2.has(p.s.id))) for (const p of n3.arms) {
      fresh2.add(p.s.id);
      if (!p.slip) continue;
      const q = n3.arms[(n3.arms.indexOf(p) + 1) % n3.arms.length], [x, y] = leads(q, p) ? [p, q] : [q, p], m = beyond(x), t3 = apart(p, q, false);
      if (x.s.hwy || m.arms.length !== 2 || x.s.g.L - t3 > 1.3) continue;
      const e = project(y.s.g, m.x, m.y), h = high(y.s, e.s);
      if (e.s > 0.1 && e.s < y.s.g.L - 0.1 && Math.abs(h - m.h) < 0.16) {
        m.h = h;
        for (const a of m.arms) fresh2.add(a.s.id);
      }
    }
  }
  function mend(ok) {
    const fresh2 = new Set(net.s.keys()), tried = /* @__PURE__ */ new Set();
    roomToMerge(fresh2);
    derive();
    fresh2.clear();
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
    const next2 = () => {
      for (const n3 of net.n.values()) if (n3.slips && !n3.ring) {
        for (const p of n3.arms) if (p.slip) {
          const q = n3.arms[(n3.arms.indexOf(p) + 1) % n3.arms.length], key4 = n3.id + (p.dx * 7 + q.dx).toFixed(2);
          if (tried.has(key4)) continue;
          tried.add(key4);
          return [n3, p, q];
        }
      }
    };
    for (let guard = 0; guard < 80; guard++) {
      const at4 = next2();
      if (!at4) break;
      const [n3, p, q] = at4, [x, y] = !q.s.hwy && (p.s.hwy || !p.main && q.main === false && q.s.id > p.s.id || p.main && !q.main) ? [q, p] : [p, q], before2 = packNet(), was = tight(), done = [];
      if (x.s.hwy || x.s.ring) continue;
      let arm = x, good2 = false;
      for (let k = 0; k < 6; k++) {
        const t3 = apart(arm, y, false) + 0.25, L2 = arm.s.g.L, s = arm.s, end = beyond(arm), X = pointAt(s, arm.end ? Math.max(0, L2 - t3) : Math.min(t3, L2)), e = project(y.s.g, X.x, X.y), want = high(y.s, e.s), dh = Math.abs(end.h - want);
        if (k === 0 && L2 - t3 > 0.3 && Math.abs(X.h - want) < 0.05) break;
        if (L2 - t3 < Math.max(0.7, dh / 0.22 + (s.k === 2 ? 1.3 : 0))) {
          const z = end.arms.length === 2 && unite(end, true);
          if (z) {
            derive();
            arm = net.n.get(n3.id).arms.find((a) => a.s === z);
            if (arm) continue;
          }
          if (!z && L2 - t3 > 0.7 && dh / (L2 - t3) < 0.34) good2 = true;
          else break;
        }
        if (end.h < 0.2 && s.k === 1) break;
        if (s.k === 2) {
          let sea = 0;
          for (let d = 0; d <= L2; d += 0.5) {
            const c = along(s.g, d);
            if (land(c.x, c.y) < 0.15) sea++;
          }
          if (sea) break;
        }
        const deep = s.k === 2, m = splitSeg(s, arm.end ? L2 - t3 : t3, want), far2 = [...net.s.values()].find((z) => (z.a === m.id || z.b === m.id) && z.a !== n3.id && z.b !== n3.id);
        for (const z of net.s.values()) if (z.a === m.id || z.b === m.id) {
          if (z !== far2) z.k = y.s.k;
          done.push(z.id);
        }
        good2 = true;
        if (deep && far2) {
          const l = far2.g.L, up = far2.a === m.id;
          let d = 0.3;
          for (; d < l - 1; d += 0.1) {
            const c = along(far2.g, up ? d : l - d);
            if (land(c.x, c.y) < 0.15) d = l;
            else if (land(c.x, c.y) - lerp(want, end.h, d / l) > 0.5) break;
          }
          if (d >= l - 1) good2 = false;
          else {
            const c = splitSeg(far2, up ? d : l - d, lerp(want, end.h, d / l));
            for (const z of net.s.values()) if (z.a === c.id || z.b === c.id) {
              if (z.a === m.id || z.b === m.id) z.k = 0;
              done.push(z.id);
            }
          }
        }
        break;
      }
      derive();
      if (!good2 || tight() > was) {
        unpackNet(before2);
        derive();
      } else for (const id of [...done, y.s.id]) fresh2.add(id);
    }
    for (const n3 of [...net.n.values()]) if (net.n.has(n3.id) && n3.arms.length === 2 && !(n3.arms[0].s.grid && n3.arms[1].s.grid)) {
      const ids = n3.arms.map((a) => net.n.get(a.end ? a.s.a : a.s.b)), s = fillet(n3, ok);
      if (!s) continue;
      derive();
      for (const a of [...net.n.get(s.a).arms, ...net.n.get(s.b).arms]) fresh2.add(a.s.id);
    }
    roomToMerge(fresh2);
    round();
    derive();
    return fresh2;
  }
  function fromTiles(road, hwy) {
    clearNet();
    const R3 = (x, y) => inMap(x, y) ? road[idx(x, y)] : 0, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    const H = (x, y) => {
      const a = (corner(x, y) + corner(x + 1, y) + corner(x, y + 1) + corner(x + 1, y + 1)) / 4, lo = Math.min(corner(x, y), corner(x + 1, y), corner(x, y + 1), corner(x + 1, y + 1));
      return lo < -0.06 ? Math.max(a + LIFT, OVERWATER) : a + LIFT;
    };
    const wet2 = (x, y) => !!W.water[idx(x, y)];
    const key4 = /* @__PURE__ */ new Map(), node = (x, y) => {
      const i = idx(x, y);
      let n3 = key4.get(i);
      if (!n3) key4.set(i, n3 = addNode(x + 0.5, y + 0.5, H(x, y)));
      return n3;
    };
    const arms = (x, y) => D.filter(([a, b]) => R3(x + a, y + b)).length;
    const stop = (x, y) => {
      const t3 = R3(x, y), m = D.map(([a, b]) => R3(x + a, y + b)), n3 = m.filter(Boolean).length;
      if (n3 !== 2) return true;
      if (!(m[0] && m[2] || m[1] && m[3])) return true;
      const nb = D.filter((d, k) => m[k]);
      return nb.some(([a, b]) => R3(x + a, y + b) !== t3 && R3(x + a, y + b) < t3 && arms(x + a, y + b) < 3 || hwy[idx(x + a, y + b)] !== hwy[idx(x, y)] || !wet2(x, y) && wet2(x + a, y + b));
    };
    const done = /* @__PURE__ */ new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!R3(x, y) || !stop(x, y)) continue;
      for (const [a, b] of D) {
        let X = x, Y = y, from = node(x, y), run3 = 0, water = wet2(x, y), t3 = 0, hw = 0;
        if (!R3(x + a, y + b)) continue;
        if (done.has(idx(x, y) * 8 + D.indexOf(D.find((d) => d[0] === a && d[1] === b)))) continue;
        const path = [[x, y]];
        while (R3(X + a, Y + b)) {
          X += a;
          Y += b;
          path.push([X, Y]);
          if (stop(X, Y)) break;
        }
        done.add(idx(X, Y) * 8 + D.findIndex((d) => d[0] === -a && d[1] === -b));
        const types = path.slice(1, -1).map(([p, q]) => R3(p, q));
        t3 = types.length ? types[0] : arms(x, y) > 2 && arms(X, Y) < 3 ? R3(X, Y) : arms(X, Y) > 2 && arms(x, y) < 3 ? R3(x, y) : Math.min(R3(x, y), R3(X, Y));
        hw = path.every(([p, q]) => hwy[idx(p, q)]) ? 1 : 0;
        let px2 = x, py3 = y;
        for (let i = 1; i < path.length; i++) {
          const [cx, cy] = path[i];
          run3++;
          water ||= wet2(cx, cy);
          const end = i === path.length - 1, nextWet = !end && !wet2(cx, cy) && (wet2(...path[i + 1]) || wet2(...path[i - 1]));
          if (!end && run3 < 5 && !nextWet) continue;
          const to = node(cx, cy);
          addSeg(from, to, (px2 + cx + 1) / 2, (py3 + cy + 1) / 2, t3, water ? 1 : 0, hw ? { hwy: 1 } : 0);
          from = to;
          px2 = cx;
          py3 = cy;
          run3 = 0;
          water = wet2(cx, cy);
        }
      }
    }
    return outside(key4.get(idx(0, HALF)));
  }
  function outside(n3) {
    if (!n3) return;
    const Y = HALF + 0.5;
    let prev2 = n3;
    for (let x = -7.5; x >= -56; x -= 8) {
      const u = Math.max(-56, x), w = land(u, Y), wetMid = Math.min(land((prev2.x + u) / 2, Y), land((prev2.x + u) / 2 + 2, Y), land((prev2.x + u) / 2 - 2, Y), w, land(prev2.x, Y)) < -0.02;
      const q = addNode(u, Y, Math.max(softLand(u, Y) + LIFT, w < 0.1 ? OVERWATER : 0.1));
      addSeg(q, prev2, (prev2.x + u) / 2, Y, 3, wetMid ? 1 : 0, { hwy: 1 });
      prev2 = q;
    }
    prev2.out = 1;
  }
  var gate = () => {
    for (const n3 of net.n.values()) if (n3.out) return n3;
    return null;
  };
  var r3 = (v) => Math.round(v * 1e3) / 1e3;
  var packNet = () => ({ v: 2, i: net.nid, n: [...net.n.values()].map((n3) => [n3.id, r3(n3.x), r3(n3.y), r3(n3.h), n3.lt || 0, n3.out || 0]), s: [...net.s.values()].map((s) => [s.id, s.a, s.b, r3(s.cx), r3(s.cy), s.t, s.k, (s.hwy ? 1 : 0) + (s.ring ? 2 : 0), ...s.nm ? [s.nm] : []]), r: net.rb.map((o) => [r3(o.x), r3(o.y), r3(o.r), r3(o.h)]), ...net.cn.length ? { c: net.cn.map((c) => [c.id, c.t, r3(c.x0), r3(c.y0), r3(c.cx), r3(c.cy), r3(c.x1), r3(c.y1)]) } : {}, ...net.li.length ? { l: net.li.map((l) => [l.id, l.t, r3(l.x0), r3(l.y0), r3(l.x1), r3(l.y1)]) } : {}, ...packRails(r3) });
  function unpackNet(o) {
    const old = new Map([...net.s].map(([k, s]) => [k, s.ld]));
    clearNet();
    for (const [id, x, y, h, lt, out] of o.n) net.n.set(id, { id, x, y, h, ...lt ? { lt } : 0, ...out ? { out } : 0 });
    for (const [id, a, b, cx, cy, t3, k, f2, nm] of o.s) if (net.n.has(a) && net.n.has(b) && ROADS[t3]) net.s.set(id, { id, a, b, cx, cy, t: t3, k, ld: old.get(id) || [0, 0], ...f2 & 1 ? { hwy: 1 } : 0, ...f2 & 2 ? { ring: 1 } : 0, ...nm ? { nm } : 0 });
    net.rb = (o.r || []).map(([x, y, r, h]) => ({ x, y, r, h }));
    net.cn = (o.c || []).map(([id, t3, x0, y0, cx, cy, x1, y1]) => ({ id, t: t3, x0, y0, cx, cy, x1, y1 }));
    net.li = (o.l || []).filter((l) => LINES[l[1]]).map(([id, t3, x0, y0, x1, y1]) => ({ id, t: t3, x0, y0, x1, y1 }));
    unpackRails(o);
    let m = (o.i || 1) - 1;
    for (const k of net.n.keys()) if (k > m) m = k;
    for (const k of net.s.keys()) if (k > m) m = k;
    for (const k of net.rs.keys()) if (k > m) m = k;
    for (const k of net.rn.keys()) if (k > m) m = k;
    net.nid = m + 1;
  }
  var cost = new Float32Array(0);
  var prev = new Int32Array(0);
  var mark = new Int32Array(0);
  var stampR = 0;
  var hp = [];
  var hk = [];
  var push = (v, k) => {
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
  var pop = () => {
    const t3 = hp[0], v = hp.pop(), n3 = hp.length, k = hk[n3];
    if (n3) {
      let i = 0;
      for (; ; ) {
        let c = i * 2 + 1;
        if (c >= n3) break;
        if (c + 1 < n3 && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= k) break;
        hp[i] = hp[c];
        hk[i] = hk[c];
        i = c;
      }
      hp[i] = v;
      hk[i] = k;
    }
    return t3;
  };
  var slow = (s, d, jam) => {
    const T2 = ROADS[s.t], c = jam ? s.ld[d] / (T2.cap * (T2.b ? 0.5 : 1)) : 0;
    return (1 + 2.2 * Math.min(1.6, c) ** 2) / T2.sp + (jam === 2 && s.lv ? s.lv[d] : 0);
  };
  var canGo = (s, d) => d === 0 || ROADS[s.t].b > 0;
  var sideOk = (e, d) => !e.side || ROADS[e.s.t].med === 0 && ROADS[e.s.t].b > 0 || ROADS[e.s.t].b === 0 || (d === 0 ? e.side > 0 : e.side < 0);
  function route(from, to, jam = true, foot = false) {
    if (!from?.s || !to?.s || from.s.i === void 0 || to.s.i === void 0) return null;
    const n22 = list.length * 2;
    if (cost.length < n22) {
      cost = new Float32Array(n22 * 2);
      prev = new Int32Array(n22 * 2);
      mark = new Int32Array(n22 * 2);
    }
    stampR++;
    hp.length = 0;
    const goal2 = (c) => {
      const s = list[c >> 1];
      return s === to.s;
    };
    const tx3 = along(to.s.g, to.p), est = (n3) => Math.hypot(n3.x - tx3.x, n3.y - tx3.y) / 2.95;
    let best = -1, bc = 1e9;
    for (const d of [0, 1]) {
      if (!foot && !canGo(from.s, d) || from.d !== void 0 && from.d !== d) continue;
      const sd = sideOk(from, d) ? from.side && (d === 0 ? from.side < 0 : from.side > 0) ? 0.8 : 0 : 9, c = from.s.i * 2 + d, k = slow(from.s, d, jam);
      if (from.s === to.s && (d === 0 ? to.p > from.p + 0.3 : to.p < from.p - 0.3) && sideOk(to, d)) {
        const g2 = Math.abs(to.p - from.p) * k + sd;
        if (g2 < bc) {
          bc = g2;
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
      const s = list[c >> 1], d = c & 1, n3 = net.n.get(d ? s.a : s.b), g = cost[c];
      for (const a of n3.arms) {
        const e = a.end;
        if (a.s === s && n3.arms.length > 1 && !(s.a === s.b)) continue;
        if (foot ? ROADS[a.s.t].cls > 2 || a.s.k === 2 : !canGo(a.s, e)) continue;
        const q = a.s.i * 2 + e, k = slow(a.s, e, jam);
        const dx = d ? -s.g.TX[0] : s.g.TX[s.g.m], dy = d ? -s.g.TY[0] : s.g.TY[s.g.m], cr = dx * a.dy - dy * a.dx, dt = dx * a.dx + dy * a.dy;
        let t3 = n3.kind === "cross" ? n3.ring ? 0.1 : dt > 0.7 ? 0.25 : cr > 0 ? 0.5 : 0.9 : 0;
        if (jam === 2 && n3.kind === "cross") t3 += n3.ctl === 1 ? 0.5 : n3.ctl === 3 ? 0.4 : n3.ctl === 2 && !(n3.arms.find((x) => x.s === s)?.main ?? ROADS[s.t].cls >= Math.max(...n3.arms.map((x) => x.T.cls))) ? 0.35 : 0;
        if (dt < -0.85) t3 += 4;
        if (goal2(q)) {
          const ng2 = g + t3 + (e === 0 ? to.p : a.s.g.L - to.p) * k + (sideOk(to, e) ? 0 : 6);
          if (ng2 < bc) {
            bc = ng2;
            if (mark[q] !== stampR || ng2 < cost[q]) {
              prev[q] = c;
              mark[q] = stampR;
              cost[q] = ng2;
            }
            push(-q - 1, ng2);
          }
          continue;
        }
        const ng = g + t3 + a.s.g.L * k;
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
  function roadLength(ok) {
    let n3 = 0;
    for (const s of net.s.values()) if (!s.hwy && (!ok || ok(s))) n3 += s.g?.L || 0;
    return n3;
  }

  // src/quays.js
  var STONE = [0.6, 0.57, 0.5];
  var COPE = [0.74, 0.71, 0.63];
  var WET = [0.3, 0.31, 0.26];
  var PATH = [0.66, 0.62, 0.53];
  var UP = [0, 1, 0];
  var WIDE = 0.62;
  function outline(c) {
    const g = wayShape(c), hw = WAYS[c.t].hw, p = {}, runs = [], n3 = Math.max(1, Math.ceil(g.L / (g.straight ? 1 : 0.45)));
    const side2 = (k) => {
      const r = [];
      for (let i = 0; i <= n3; i++) {
        along(g, g.L * i / n3, p);
        r.push({ x: p.x - p.ty * k * hw, y: p.y + p.tx * k * hw, nx: -p.ty * k, ny: p.tx * k });
      }
      return r;
    };
    const cap2 = (end) => {
      along(g, end ? g.L : 0, p);
      const a0 = Math.atan2(p.ty, p.tx) + (end ? 0 : Math.PI), m = Math.ceil(hw * 5) + 3, r = [];
      for (let i = 0; i <= m; i++) {
        const a = a0 - Math.PI / 2 + Math.PI * i / m;
        r.push({ x: p.x + Math.cos(a) * hw, y: p.y + Math.sin(a) * hw, nx: Math.cos(a), ny: Math.sin(a) });
      }
      return r;
    };
    runs.push(side2(1), side2(-1), cap2(0), cap2(1));
    return runs;
  }
  var stands = (q, c) => {
    const o = channel(q.x, q.y, 0.1, (z) => z !== c);
    if (o && o.f < -0.03) return false;
    const x = q.x + q.nx * 1.3, y = q.y + q.ny * 1.3;
    return (quay(x, y) ?? land(x, y)) > -0.05;
  };
  var topAt = (x, y) => Math.max(0.3, quay(x, y) ?? land(x, y)) + 0.035;
  function quaysOf(c) {
    if (!walled(c)) return [];
    const out = [];
    for (const r of outline(c)) {
      let len2 = 0;
      for (let i = 1; i < r.length; i++) {
        const a = r[i - 1], b = r[i], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx: (a.nx + b.nx) / 2, ny: (a.ny + b.ny) / 2 };
        len2 += Math.hypot(b.x - a.x, b.y - a.y);
        if (stands(m, c)) out.push({ a, b, m, len: len2 });
      }
    }
    return out;
  }
  function drawQuay({ a, b, m, len: len2 }, o) {
    const P3 = (q, f2, h) => [q.x + q.nx * f2, h, q.y + q.ny * f2], ha = topAt(a.x + a.nx * WIDE, a.y + a.ny * WIDE), hb = topAt(b.x + b.nx * WIDE, b.y + b.ny * WIDE), IN = [-m.nx, 0, -m.ny], OUT2 = [m.nx, 0, m.ny], k = 0.93 + 0.12 * hash2(Math.round(m.x * 3), Math.round(m.y * 3), 3), under3 = roadAt(m.x + m.nx * 0.3, m.y + m.ny * 0.3);
    for (const far2 of [false, true]) {
      o.quad(far2, P3(a, 0, -1.1), P3(b, 0, -1.1), P3(b, 0, 0.07), P3(a, 0, 0.07), IN, WET, k);
      o.quad(far2, P3(a, 0, 0.07), P3(b, 0, 0.07), P3(b, 0, hb), P3(a, 0, ha), IN, STONE, k);
      if (under3 && under3.seg.k === 0) continue;
      o.quad(far2, P3(a, 0, ha), P3(b, 0, hb), P3(b, 0.1, hb), P3(a, 0.1, ha), UP, COPE, k);
      o.quad(far2, P3(a, 0.1, ha), P3(b, 0.1, hb), P3(b, WIDE, hb), P3(a, WIDE, ha), UP, PATH, k);
      o.quad(far2, P3(a, WIDE, ha), P3(b, WIDE, hb), P3(b, WIDE, hb - 0.4), P3(a, WIDE, ha - 0.4), OUT2, STONE, 0.8);
    }
    if (Math.floor(len2 / 1.6) !== Math.floor((len2 - Math.hypot(b.x - a.x, b.y - a.y)) / 1.6) && !under3) {
      const h = (ha + hb) / 2;
      o.box(false, m.x + m.nx * 0.09, h, m.y + m.ny * 0.09, 0.022, 0.022, 0.07, m.ny, m.nx, [0.12, 0.13, 0.14]);
      if (hash2(Math.round(len2), Math.round(m.x), 8) < 0.3) for (const s of [-1, 1]) o.box(false, m.x - m.nx * 0.012 + m.ny * s * 0.04, -0.15, m.y - m.ny * 0.012 - m.nx * s * 0.04, 8e-3, 8e-3, h + 0.15, 1, 0, [0.5, 0.16, 0.1]);
    }
  }
  function cutBanks({ tiles: T2, P: P3, N: N2 }) {
    const F2 = (u, v) => channel(u, v, 2.5, walled)?.f ?? 2.5;
    for (const c of net.cn) if (walled(c)) {
      const r = WAYS[c.t].hw + 1.6, [x0, y0, x1, y1] = (wayShape(c), c.box);
      for (let y = Math.floor(y0 - r); y <= y1 + r; y++) for (let x = Math.floor(x0 - r); x <= x1 + r; x++) {
        const id = x + "," + y, f2 = [F2(x, y), F2(x + 1, y), F2(x, y + 1), F2(x + 1, y + 1)];
        if (T2.has(id) || Math.min(...f2) >= BED || Math.max(...f2) <= 0 && F2(x + 0.5, y + 0.5) < 0) continue;
        T2.add(id);
        const B = [bankCorner(x, y), bankCorner(x + 1, y), bankCorner(x, y + 1), bankCorner(x + 1, y + 1)], D = [corner(x, y), corner(x + 1, y), corner(x, y + 1), corner(x + 1, y + 1)].map((h, i) => f2[i] < BED ? h : -1);
        const mix = (H, u, v) => (H[0] * (1 - u) + H[1] * u) * (1 - v) + (H[2] * (1 - u) + H[3] * u) * v, K = 3;
        const l = Math.hypot(B[0] - B[1] + B[2] - B[3], 4, B[0] + B[1] - B[2] - B[3]) || 1, n3 = [(B[0] - B[1] + B[2] - B[3]) / l, 2 * 2 / l, (B[0] + B[1] - B[2] - B[3]) / l];
        const put3 = (poly, H, m) => {
          for (let i = 2; i < poly.length; i++) for (const q of [poly[0], poly[i - 1], poly[i]]) {
            P3.push(x + q[0] - HALF, mix(H, q[0], q[1]), y + q[1] - HALF);
            N2.push(...m);
          }
        };
        for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
          const q = [[i / K, j / K], [i / K, (j + 1) / K], [(i + 1) / K, (j + 1) / K], [(i + 1) / K, j / K]].map(([u, v]) => [u, v, F2(x + u, y + v)]);
          for (const t3 of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
            const dry = [], wet2 = [];
            for (let e = 0; e < 3; e++) {
              const a = t3[e], b = t3[(e + 1) % 3];
              (a[2] >= 0 ? dry : wet2).push(a);
              if (a[2] >= 0 !== b[2] >= 0) {
                const k = clamp(a[2] / (a[2] - b[2]), 0, 1), z = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), 0];
                dry.push(z);
                wet2.push(z);
              }
            }
            if (dry.length > 2) put3(dry, B, n3);
            if (wet2.length > 2) put3(wet2, D, UP);
          }
        }
      }
    }
  }

  // src/models.js
  var cache = /* @__PURE__ */ new Map();
  var lin = (hex) => {
    let c = cache.get(hex);
    if (!c) {
      const k = new THREE.Color(hex);
      c = [k.r, k.g, k.b];
      cache.set(hex, c);
    }
    return c;
  };
  var F = { PLAIN: 0, WIN: 1, GLASS: 2, SHOP: 3, LAMP: 4, RIBBON: 5, POOL: 6, GRASS: 7, SOLAR: 8, BEACON: 9, METAL: 10, SLIT: 11, TILE: 12, BRICK: 13, CHROME: 14, PAINT: 15, DARK: 16, LEG: 20 };
  var LOD = 0;
  var MINB = [0, 0.024, 0.085];
  var MINV = [0, 9e-4, 4e-3];
  var big2 = (a, b, c) => Math.max(a * b, b * c, a * c);
  var Geo = class {
    constructor(veh) {
      this.lod = LOD;
      this.veh = !!veh;
      this.min = (veh ? MINV : MINB)[LOD];
      this.p = [];
      this.n = [];
      this.c = [];
      this.f = [];
      this.st = [{ x: 0, y: 0, z: 0, c: 1, s: 0 }];
      this.top = 0;
      this.smoke = [];
      this.rot = [];
    }
    at(x, y, z, ry, fn) {
      const o = this.st[this.st.length - 1], c = Math.cos(ry || 0), s = Math.sin(ry || 0);
      this.st.push({ x: o.x + x * o.c + z * o.s, y: o.y + y, z: o.z - x * o.s + z * o.c, c: o.c * c - o.s * s, s: o.s * c + o.c * s });
      fn();
      this.st.pop();
      return this;
    }
    w(p) {
      const o = this.st[this.st.length - 1];
      return [o.x + p[0] * o.c + p[2] * o.s, o.y + p[1], o.z - p[0] * o.s + p[2] * o.c];
    }
    wn(p) {
      const o = this.st[this.st.length - 1];
      return [p[0] * o.c + p[2] * o.s, p[1], -p[0] * o.s + p[2] * o.c];
    }
    tri(a, b, c, col, fx = [0, 0], uv, tint2 = 0, ns) {
      const A2 = this.w(a), B = this.w(b), C3 = this.w(c);
      let n3;
      if (!ns) {
        const u = [B[0] - A2[0], B[1] - A2[1], B[2] - A2[2]], v = [C3[0] - A2[0], C3[1] - A2[1], C3[2] - A2[2]];
        n3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n3) || 1;
        n3 = [n3[0] / l, n3[1] / l, n3[2] / l];
      }
      const k = lin(col);
      [A2, B, C3].forEach((q, i) => {
        this.p.push(q[0], q[1], q[2]);
        const m = ns ? this.wn(ns[i]) : n3;
        this.n.push(m[0], m[1], m[2]);
        this.c.push(k[0], k[1], k[2]);
        const t3 = uv ? uv[i] : [0, 0];
        this.f.push(t3[0], t3[1], fx[0], tint2);
        if (q[1] > this.top) this.top = q[1];
      });
    }
    quad(a, b, c, d, col, ty = 0, u = 1, v = 1, tint2 = 0, uo = 0, ns) {
      this.tri(a, b, c, col, [ty], [[uo, 0], [uo + u, 0], [uo + u, v]], tint2, ns && [ns[0], ns[1], ns[2]]);
      this.tri(a, c, d, col, [ty], [[uo, 0], [uo + u, v], [uo, v]], tint2, ns && [ns[0], ns[2], ns[3]]);
      return this;
    }
    // box centred on x,z with its base at y
    box(x, y, z, w, h, d, col, o = {}) {
      if (this.lod && !o.keep && !(h > 1 && !this.veh) && (big2(w, h, d) < this.min || this.lod > 1 && !this.veh && Math.min(w, h, d) < 0.055 && (w * d < 0.25 || y < 0.05))) return this;
      const a = w / 2, b = d / 2, ty = o.fx || 0, cw = o.cw || 0.17, fh = o.fh || 0.2, t3 = o.t ? 1 : 0, s = o.s ?? 1, a2 = a * s, b2 = b * s, Y = y + h, v = ty ? Math.max(1, Math.round(h / fh)) : h;
      const u1 = ty ? Math.max(1, Math.round(w / cw)) : w, u2 = ty ? Math.max(1, Math.round(d / cw)) : d, sd = o.side ?? col, fr2 = o.front ?? ty;
      this.quad([x - a, y, z + b], [x + a, y, z + b], [x + a2, Y, z + b2], [x - a2, Y, z + b2], col, fr2, u1, v, t3, 0);
      this.quad([x + a, y, z - b], [x - a, y, z - b], [x - a2, Y, z - b2], [x + a2, Y, z - b2], col, ty, u1, v, t3, 37);
      this.quad([x + a, y, z + b], [x + a, y, z - b], [x + a2, Y, z - b2], [x + a2, Y, z + b2], sd, ty, u2, v, t3, 71);
      this.quad([x - a, y, z - b], [x - a, y, z + b], [x - a2, Y, z + b2], [x - a2, Y, z - b2], sd, ty, u2, v, t3, 113);
      if (!o.open) this.quad([x - a2, Y, z + b2], [x + a2, Y, z + b2], [x + a2, Y, z - b2], [x - a2, Y, z - b2], o.top ?? col, o.tfx ?? (ty >= 20 || ty === 15 ? ty : 0), w * 6, d * 6, o.tt ? 1 : 0);
      return this;
    }
    flat(x, y, z, w, d, col, fx = 0, u = w, v = d) {
      if (w * d < this.min * 1.6) return this;
      const a = w / 2, b = d / 2;
      this.quad([x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], col, fx, u, v);
      return this;
    }
    // extruded polygon, points counter-clockwise seen from above as [x,z]
    ext(pts, y, h, col, o = {}) {
      if (this.lod > 1 && h < 0.055 && (y < 0.05 || Math.max(...pts.map((p) => Math.abs(p[0]))) * Math.max(...pts.map((p) => Math.abs(p[1]))) < 0.06)) return this;
      if (this.lod > 1 && pts.length > 10 && !o.smooth) pts = corners(pts);
      const n3 = pts.length, ty = o.fx || 0, cw = o.cw || 0.17, fh = o.fh || 0.2, v = ty ? Math.max(1, Math.round(h / fh)) : h, s = o.s ?? 1, t3 = o.t ? 1 : 0;
      let uo = 0;
      const T2 = (p) => [p[0] * s, p[1] * s];
      for (let i = 0; i < n3; i++) {
        const a = pts[i], b = pts[(i + 1) % n3], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), u = ty ? Math.max(1, Math.round(L2 / cw)) : L2, A2 = T2(a), B = T2(b);
        let ns;
        if (o.smooth) {
          const f2 = (q) => {
            const l = Math.hypot(...q) || 1;
            return [q[0] / l, 0, q[1] / l];
          };
          ns = [f2(a), f2(b), f2(b), f2(a)];
        }
        this.quad([a[0], y, a[1]], [b[0], y, b[1]], [B[0], y + h, B[1]], [A2[0], y + h, A2[1]], col, ty, u, v, t3, uo, ns);
        uo += u;
      }
      if (!o.open) {
        const V2 = pts.map((p) => new THREE.Vector2(p[0] * s, p[1] * s));
        for (const f2 of THREE.ShapeUtils.triangulateShape(V2, [])) {
          const q = f2.map((i) => [V2[i].x, y + h, V2[i].y]);
          const cr = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]);
          this.tri(q[0], cr < 0 ? q[1] : q[2], cr < 0 ? q[2] : q[1], o.top ?? col, [o.tfx || 0], q.map((k) => [k[0] * 6, k[2] * 6]), o.tt ? 1 : 0);
        }
      }
      return this;
    }
    cyl(x, y, z, r, h, col, o = {}) {
      const n0 = o.n || 14, n3 = this.lod ? Math.min(n0, this.lod > 1 ? r > 0.3 ? 8 : 5 : r > 0.3 ? 14 : r > 0.1 ? 8 : 5) : n0, pts = [];
      if (this.lod && !o.keep && big2(2 * r, h, 2 * r) < this.min) return this;
      for (let i = 0; i < n3; i++) {
        const a = -i / n3 * Math.PI * 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return this.at(x, 0, z, 0, () => this.ext(pts, y, h, col, { smooth: n0 > 8, ...o }));
    }
    // hyperboloid / lathe from [radius,height] pairs
    lathe(x, y, z, prof, col, o = {}) {
      const n0 = o.n || 18, n3 = this.lod > 1 ? Math.min(n0, 8) : this.lod ? Math.min(n0, 12) : n0;
      this.at(x, y, z, 0, () => {
        for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n3; i++) {
          const a = -i / n3 * 6.2832, b = -(i + 1) / n3 * 6.2832, [r0, h0] = prof[j], [r1, h1] = prof[j + 1], dy = (r0 - r1) / (Math.hypot(h1 - h0, r0 - r1) || 1), k = Math.sqrt(Math.max(0, 1 - dy * dy)), na = [Math.cos(a) * k, dy, Math.sin(a) * k], nb = [Math.cos(b) * k, dy, Math.sin(b) * k];
          this.quad([Math.cos(a) * r0, h0, Math.sin(a) * r0], [Math.cos(b) * r0, h0, Math.sin(b) * r0], [Math.cos(b) * r1, h1, Math.sin(b) * r1], [Math.cos(a) * r1, h1, Math.sin(a) * r1], col, o.fx || 0, 1, 1, o.t ? 1 : 0, i, [na, nb, nb, na]);
        }
      });
      return this;
    }
    dome(x, y, z, r, col, o = {}) {
      const p = [], k = this.lod ? this.lod > 1 ? 2 : 3 : o.k || 6, hh = o.h || r;
      if (this.lod && 3 * r * r < this.min) return this;
      for (let i = 0; i <= k; i++) {
        const a = i / k * Math.PI / 2;
        p.push([Math.cos(a) * r + 1e-4, Math.sin(a) * hh]);
      }
      return this.lathe(x, y, z, p, col, o);
    }
    gable(x, y, z, w, h, d, col, o = {}) {
      if (this.lod && w * d < this.min) return this;
      const a = w / 2, b = d / 2, e = o.e ?? 0.035, dr = h * e / b, wall = o.wall ?? "#eee", A2 = a + (o.ex ?? 0.03), B = b + e, Y = y - dr, T2 = 0.025;
      this.quad([x - A2, Y, z + B], [x + A2, Y, z + B], [x + A2, y + h, z], [x - A2, y + h, z], col, F.TILE, A2 * 2 / 0.2, 1, o.t ? 1 : 0);
      this.quad([x + A2, Y, z - B], [x - A2, Y, z - B], [x - A2, y + h, z], [x + A2, y + h, z], col, F.TILE, A2 * 2 / 0.2, 1, o.t ? 1 : 0);
      if (!this.lod) this.quad([x - A2, Y - T2, z + B], [x + A2, Y - T2, z + B], [x + A2, Y, z + B], [x - A2, Y, z + B], "#f3f1ea");
      if (!this.lod) this.quad([x + A2, Y - T2, z - B], [x - A2, Y - T2, z - B], [x - A2, Y, z - B], [x + A2, Y, z - B], "#f3f1ea");
      for (const s of [1, -1]) {
        const X = x + s * a, Xo = x + s * A2;
        const q = [[X, y, z + b], [X, y, z - b], [X, y + h, z]];
        s > 0 ? this.tri(q[0], q[1], q[2], wall, [0], null, o.wt ?? 1) : this.tri(q[1], q[0], q[2], wall, [0], null, o.wt ?? 1);
        if (!this.lod) for (const zz of [1, -1]) {
          const p0 = [Xo, Y - T2, z + zz * B], p1 = [Xo, y + h - T2, z], p2 = [Xo, y + h, z], p3 = [Xo, Y, z + zz * B];
          s * zz > 0 ? this.quad(p0, p1, p2, p3, "#f3f1ea") : this.quad(p1, p0, p3, p2, "#f3f1ea");
        }
      }
      return this;
    }
    hip(x, y, z, w, h, d, col, o = {}) {
      const a = w / 2 + 0.035, b = d / 2 + 0.035, r = Math.max(0, a - b), u = 5, t3 = o.t ? 1 : 0, Y = y + h;
      this.quad([x - a, y, z + b], [x + a, y, z + b], [x + r, Y, z], [x - r, Y, z], col, F.TILE, a * 2 * u, 1, t3);
      this.quad([x + a, y, z - b], [x - a, y, z - b], [x - r, Y, z], [x + r, Y, z], col, F.TILE, a * 2 * u, 1, t3);
      this.tri([x + a, y, z + b], [x + a, y, z - b], [x + r, Y, z], col, [F.TILE], [[0, 0], [b * 2 * u, 0], [b * u, 1]], t3);
      this.tri([x - a, y, z - b], [x - a, y, z + b], [x - r, Y, z], col, [F.TILE], [[0, 0], [b * 2 * u, 0], [b * u, 1]], t3);
      this.box(x, y - 0.02, z, a * 2, 0.02, b * 2, "#f1eee6");
      return this;
    }
    blob(x, y, z, r, col, o = {}) {
      if (this.lod && 3 * r * r < this.min) return this;
      const g = this.lod > 1 ? octGeo() : blobGeo(this.lod ? 0 : o.d ?? 1), sy = o.sy ?? 1, R3 = rng(x * 991 + z * 577 + y * 131 | 0 + 7);
      const j = /* @__PURE__ */ new Map();
      const pt2 = (i) => {
        const px2 = g[i], py22 = g[i + 1], pz = g[i + 2], k = px2.toFixed(2) + py22.toFixed(2) + pz.toFixed(2);
        if (!j.has(k)) j.set(k, 0.86 + R3() * 0.28);
        const m = j.get(k);
        return [[x + px2 * r * m, y + py22 * r * sy * m, z + pz * r * m], [px2, py22, pz]];
      };
      for (let i = 0; i < g.length; i += 9) {
        const a = pt2(i), b = pt2(i + 3), c = pt2(i + 6);
        this.tri(a[0], b[0], c[0], col, [F.GRASS], null, 0, [a[1], b[1], c[1]]);
      }
      return this;
    }
    // body lofted across x from a side outline of [z, y, half-width]; faces are turned outward automatically
    side(pts, col, o = {}) {
      if (this.lod && Math.max(...pts.map((p) => p[2])) < 4e-3) return this;
      const n3 = pts.length, cz = pts.reduce((a, p) => a + p[0], 0) / n3, cy = pts.reduce((a, p) => a + p[1], 0) / n3, x0 = o.x || 0, ty = [o.fx || 0], t3 = o.t ? 1 : 0;
      const face = (a, b, c) => {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], q = [(a[0] + b[0] + c[0]) / 3 - x0, (a[1] + b[1] + c[1]) / 3 - cy, (a[2] + b[2] + c[2]) / 3 - cz];
        m[0] * q[0] + m[1] * q[1] + m[2] * q[2] >= 0 ? this.tri(a, b, c, col, ty, null, t3) : this.tri(a, c, b, col, ty, null, t3);
      };
      for (let i = 0; i < n3; i++) {
        const p = pts[i], q = pts[(i + 1) % n3], a = [x0 - p[2], p[1], p[0]], b = [x0 + p[2], p[1], p[0]], c = [x0 + q[2], q[1], q[0]], d = [x0 - q[2], q[1], q[0]];
        face(a, b, c);
        face(a, c, d);
        for (const s of [-1, 1]) face([x0 + s * p[2], p[1], p[0]], [x0 + s * q[2], q[1], q[0]], [x0 + s * Math.max(...pts.map((k) => k[2])) * 0.985, cy, cz]);
      }
      return this;
    }
    disc(x, y, z, r, w, dir) {
      if (this.lod > 1 || this.lod && !this.veh) return this;
      if (this.lod) {
        const X = x + dir * w / 2, q = (i) => [X, y + Math.sin(i / 6 * 6.2832) * r, z + Math.cos(i / 6 * 6.2832) * r];
        for (let i = 1; i < 5; i++) dir > 0 ? this.tri(q(0), q(i + 1), q(i), "#1d2023") : this.tri(q(0), q(i), q(i + 1), "#1d2023");
        return this;
      }
      const n3 = 11, P3 = (i, R3, X) => [X, y + Math.sin(i / n3 * 6.2832) * R3, z + Math.cos(i / n3 * 6.2832) * R3], X1 = x + dir * w / 2, X0 = x - dir * w / 2, T2 = (a, b, c, col) => dir > 0 ? this.tri(a, c, b, col) : this.tri(a, b, c, col);
      for (let i = 0; i < n3; i++) {
        T2(P3(i, r, X0), P3(i + 1, r, X0), P3(i + 1, r, X1), "#15171a");
        T2(P3(i, r, X0), P3(i + 1, r, X1), P3(i, r, X1), "#15171a");
        T2(P3(i, r, X1), P3(i + 1, r, X1), P3(i + 1, r * 0.62, X1), "#1d2023");
        T2(P3(i, r, X1), P3(i + 1, r * 0.62, X1), P3(i, r * 0.62, X1), "#1d2023");
        T2(P3(i, r * 0.62, X1), P3(i + 1, r * 0.62, X1), [X1 - dir * 2e-3, y, z], i % 2 ? "#8f979b" : "#c9ced0");
      }
      return this;
    }
    tree(x, z, s = 1, y = 0) {
      if (this.lod) return this.blob(x, y + 0.19 * s, z, 0.125 * s, TG[(Math.abs(x * 77 + z * 131) | 0) % 4], { d: 0, sy: 1.15 });
      this.cyl(x, y, z, 0.014 * s, 0.12 * s, "#5d4632", { n: 5 });
      this.blob(x, y + 0.19 * s, z, 0.105 * s, TG[(Math.abs(x * 77 + z * 131) | 0) % 4], { d: 0 });
      this.blob(x + 0.035 * s, y + 0.25 * s, z - 0.02 * s, 0.07 * s, TG[(Math.abs(x * 37 + z * 91) | 0) % 4], { d: 0 });
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute("aCol", new THREE.Float32BufferAttribute(this.c, 3));
      g.setAttribute("aFx", new THREE.Float32BufferAttribute(this.f, 4));
      return g;
    }
  };
  var TG = ["#4d7a2e", "#5a8836", "#416d2b", "#6b9140"];
  var corners = (pts) => {
    const n3 = pts.length, L2 = pts.map((p, i) => Math.hypot(pts[(i + 1) % n3][0] - p[0], pts[(i + 1) % n3][1] - p[1])), m = Math.max(...L2) * 0.3, r = pts.filter((_, i) => L2[i] > m || L2[(i + n3 - 1) % n3] > m);
    return r.length > 3 && r.length < n3 ? r : pts;
  };
  var og;
  var octGeo = () => og || (og = new THREE.OctahedronGeometry(1, 0).attributes.position.array);
  var bgs = {};
  var blobGeo = (d) => bgs[d] || (bgs[d] = new THREE.IcosahedronGeometry(1, d).attributes.position.array);
  var lot = (g, w, d, col = "#7d9a55", fx = F.GRASS) => g.box(0, -0.75, 0, w - 0.03, 0.75, d - 0.03, "#8d897f", { top: col, tfx: fx });
  var ac = (g, x, y, z, s = 1) => {
    g.box(x, y, z, 0.12 * s, 0.07 * s, 0.1 * s, "#c3c7c8", { top: "#8b9093" });
    g.cyl(x, y + 0.07 * s, z, 0.035 * s, 8e-3, "#4d5356", { n: 8 });
  };
  function roofStuff(g, R3, w, d, y, n3 = 3) {
    for (let i = 0; i < n3; i++) ac(g, R3.r(-w / 2 + 0.12, w / 2 - 0.12), y, R3.r(-d / 2 + 0.12, d / 2 - 0.12), R3.r(0.8, 1.3));
    if (R3() < 0.5) {
      g.cyl(R3.r(-w / 4, w / 4), y, R3.r(-d / 4, d / 4), 0.06, 0.13, "#b9a58a", { n: 10, top: "#8b7a63" });
    }
  }
  var parapet = (g, w, d, y, col, t3 = 1, h = 0.05, k = 0.03) => {
    if (g.lod > 1) {
      if (w * d > 0.2) for (const [r, W1, D1] of [[0, w, d], [1, d, w], [2, w, d], [3, d, w]]) g.at(0, y, 0, r * Math.PI / 2, () => {
        const a = W1 / 2, b = D1 / 2, i = b - k * 1.3;
        g.quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b], col, 0, 1, 1, t3);
        g.quad([-a, h, b], [a, h, b], [a, h, i], [-a, h, i], col, 0, 1, 1, t3);
      });
      return;
    }
    g.box(0, y, d / 2 - k / 2, w, h, k, col, { t: t3 });
    g.box(0, y, -d / 2 + k / 2, w, h, k, col, { t: t3 });
    g.box(w / 2 - k / 2, y, 0, k, h, d - k * 2, col, { t: t3 });
    g.box(-w / 2 + k / 2, y, 0, k, h, d - k * 2, col, { t: t3 });
  };
  var hedge = (g, x, z, w, d) => g.box(x, 0, z, w, 0.06, d, "#4a6f2f", { fx: F.GRASS, tfx: F.GRASS });
  var lamp = (g, x, z, h = 0.3) => {
    g.cyl(x, 0, z, 8e-3, h, "#3d4446", { n: 5 });
    g.box(x, h, z, 0.035, 0.025, 0.035, "#ffd9a0", { fx: F.LAMP });
  };
  var bench = (g, x, z, r = 0) => g.at(x, 0, z, r, () => {
    g.box(0, 0.03, 0, 0.13, 0.012, 0.045, "#9a6b41");
    g.box(0, 0.05, -0.02, 0.13, 0.035, 0.01, "#9a6b41");
  });
  var car = (g, x, z, r, col) => g.at(x, 5e-3, z, r, () => {
    g.box(0, 0.015, 0, 0.115, 0.04, 0.25, col);
    g.box(0, 0.055, -0.012, 0.1, 0.035, 0.13, "#27313a", { s: 0.8, top: col });
    for (const q of [-0.08, 0.08]) g.box(0, -4e-3, q, 0.119, 0.036, 0.04, "#191b1d");
  });
  var CARC = ["#c9ced2", "#2e3a44", "#8d2f2c", "#305f86", "#e9e7e1", "#59645d", "#b98b3c"];
  function parking(g, x, z, w, d, R3) {
    g.flat(x, 4e-3, z, w, d, "#4b4e50");
    const n3 = Math.floor(w / 0.17);
    for (let i = 0; i < n3; i++) {
      const X = x - w / 2 + (i + 0.5) * w / n3;
      g.flat(X + w / n3 / 2, 7e-3, z, 0.01, Math.min(d, 0.28), "#d8d8d2");
      if (R3() < 0.65) car(g, X, z, R3() < 0.5 ? 0 : Math.PI, R3.pick(CARC));
    }
  }
  var sign = (g, x, y, z, w, h, col, ry = 0) => g.at(x, y, z, ry, () => g.box(0, 0, 0, w, h, 0.02, col, { fx: F.LAMP, top: col }));
  var beacon = (g, x, y, z) => g.box(x, y, z, 0.025, 0.025, 0.025, "#ff2a1c", { fx: F.BEACON, tfx: F.BEACON });
  var antenna = (g, x, y, z, h) => {
    g.cyl(x, y, z, 0.016, h, "#c9cdd0", { n: 5, s: 0.3 });
    beacon(g, x, y + h, z);
  };
  var door = (g, x, y, z, w = 0.07, h = 0.13, col = "#5b3a28") => {
    g.box(x, y, z, w + 0.02, h + 0.015, 0.012, "#f1eee6");
    g.box(x, y, z + 6e-3, w, h, 0.012, col);
  };
  var oct = (w, d, c) => {
    const a = w / 2, b = d / 2;
    return [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]];
  };
  var rnd = (w, d, r, k = 4) => {
    const p = [], a = w / 2 - r, b = d / 2 - r;
    for (const [cx, cz, s] of [[a, b, 1], [a, -b, 0], [-a, -b, -1], [-a, b, -2]]) for (let i = 0; i <= k; i++) {
      const t3 = (s - i / k) * Math.PI / 2;
      p.push([cx + Math.cos(t3) * r, cz + Math.sin(t3) * r]);
    }
    return p;
  };
  var ROOFS = ["#8c4a37", "#5d5a58", "#70503c", "#47525b", "#9c5b3e", "#6a4038"];
  function house(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d);
    const f2 = d / 2, hz = f2 - 0.4, fl = tier2 === 0 ? R3() < 0.45 ? 1 : 2 : R3.i(2, 2 + (R3() < 0.3)), H = fl * 0.2 + 0.04, roof = R3.pick(ROOFS), side2 = R3() < 0.5 ? 1 : -1;
    const bw = tier2 === 2 ? 0.62 : R3.r(0.5, 0.58), bd = R3.r(0.4, 0.46), x0 = -side2 * 0.1;
    g.box(x0, 0, hz, bw + 0.03, 0.03, bd + 0.03, "#9b958a");
    g.box(x0, 0.03, hz, bw, H - 0.03, bd, "#ffffff", { fx: F.WIN, t: 1, cw: 0.19, fh: 0.2 });
    const st = R3.i(0, 2);
    if (tier2 === 2 && R3() < 0.6) {
      g.box(x0, H, hz, bw + 0.04, 0.03, bd + 0.04, "#f5f3ee");
      g.box(x0 + side2 * 0.08, H + 0.03, hz - 0.04, bw * 0.55, 0.17, bd * 0.7, "#ffffff", { fx: F.GLASS, cw: 0.12, fh: 0.17 });
      g.box(x0 + side2 * 0.08, H + 0.2, hz - 0.04, bw * 0.55 + 0.07, 0.02, bd * 0.7 + 0.07, "#efece5");
    } else if (st === 0) g.gable(x0, H, hz, bw, R3.r(0.16, 0.22), bd, roof, { wall: "#fff" });
    else if (st === 1) g.hip(x0, H, hz, bw, R3.r(0.14, 0.19), bd, roof);
    else {
      g.gable(x0, H, hz, bw, 0.18, bd, roof, { wall: "#fff" });
      g.at(x0 + side2 * bw * 0.22, 0, hz + bd / 2 + 0.02, Math.PI / 2, () => {
        g.box(0, 0.03, 0, 0.14, H - 0.03, bw * 0.42, "#ffffff", { fx: F.WIN, t: 1, cw: 0.16 });
        g.gable(0, H, 0, 0.14, 0.13, bw * 0.42, roof, { wall: "#fff" });
      });
    }
    if (R3() < 0.65) g.box(x0 - side2 * bw * 0.28, H, hz - bd * 0.2, 0.06, 0.25, 0.06, "#9a5f4a", { fx: F.BRICK });
    door(g, x0 + side2 * 0.06, 0.03, hz + bd / 2 + 3e-3, 0.065, 0.13, R3.pick(["#7d3128", "#2f4b5d", "#5b3a28", "#31513d"]));
    g.box(x0 + side2 * 0.06, 0.165, hz + bd / 2 + 0.04, 0.15, 0.015, 0.09, "#f1eee6");
    g.flat(x0 + side2 * 0.06, 6e-3, f2 - 0.09, 0.07, 0.2, "#b9b2a4");
    const gx = side2 * (w / 2 - 0.13);
    g.box(gx, 0, hz - 0.02, 0.2, 0.16, 0.34, "#ffffff", { t: 1 });
    g.box(gx, 0.16, hz - 0.02, 0.23, 0.02, 0.37, roof);
    g.box(gx, 0.01, hz + 0.152, 0.15, 0.12, 0.01, "#dfe2e0", { fx: F.METAL });
    g.flat(gx, 6e-3, f2 - 0.12, 0.17, 0.24, "#a9a59b");
    if (R3() < 0.7) car(g, gx, f2 - 0.16, R3() < 0.5 ? 0 : Math.PI, R3.pick(CARC));
    g.tree(-side2 * (w / 2 - 0.1), f2 - 0.1, R3.r(0.8, 1.15));
    if (R3() < 0.6) hedge(g, x0 - side2 * 0.12, f2 - 0.03, 0.3, 0.04);
    if (d >= 2) {
      const b = -f2 + 0.55;
      if (tier2 > 0 || R3() < 0.3) {
        g.box(0.08, 0, b, 0.5, 0.012, 0.32, "#d9d3c4");
        g.flat(0.08, 0.016, b, 0.4, 0.22, "#3fb6c9", F.POOL);
      } else {
        g.box(-0.25, 0, b, 0.22, 0.15, 0.18, "#b08a5e");
        g.gable(-0.25, 0.15, b, 0.22, 0.07, 0.18, "#6b5a48", { wall: "#b08a5e", wt: 0 });
      }
      g.tree(0.34, -f2 + 0.14, 1.4);
      g.tree(-0.34, -f2 + 0.2, 1.1);
      hedge(g, 0, -f2 + 0.05, 0.9, 0.05);
      if (w > 1) g.tree(0, b + 0.2, 1);
    }
    if (w >= 2) {
      g.at(side2 * -0.55, 0, 0, 0, () => {
        g.tree(0, hz, 1.6);
        g.tree(0.2, hz - 0.3, 1.2);
      });
    }
    return g;
  }
  function rowhouse(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d);
    const n3 = 3, uw = (w - 0.2) / n3, roof = R3.pick(ROOFS);
    for (let i = 0; i < n3; i++) {
      const x = -w / 2 + 0.1 + uw * (i + 0.5), H = 0.44 + i % 2 * 0.05, z = d / 2 - 0.5;
      const b = R3() < 0.5;
      g.box(x, 0, z, uw - 0.01, H, 0.55, "#ffffff", { fx: F.WIN, t: 1, cw: 0.2, fh: 0.22 });
      b ? g.gable(x, H, z, uw - 0.02, 0.2, 0.55, roof, { wall: "#fff", ex: 5e-3 }) : g.at(x, 0, z, Math.PI / 2, () => g.gable(0, H, 0, 0.55, 0.22, uw - 0.02, roof, { wall: "#fff", ex: 0.03, e: 5e-3 }));
      door(g, x - 0.12, 0.01, z + 0.28, 0.065, 0.13, R3.pick(["#7d3128", "#2f4b5d", "#31513d"]));
      g.box(x + 0.08, 0, z + 0.3, 0.18, 0.4, 0.06, "#ffffff", { fx: F.WIN, t: 1, cw: 0.18 });
      g.flat(x - 0.12, 6e-3, d / 2 - 0.1, 0.08, 0.22, "#b9b2a4");
      hedge(g, x + 0.1, d / 2 - 0.06, 0.25, 0.04);
      g.tree(x + 0.1, -0.1 - i % 2 * 0.15, 1.2);
      hedge(g, x + uw / 2, -0.45, 0.03, 0.9);
      g.flat(x - 0.05, 6e-3, -0.02, 0.3, 0.18, "#c4b8a1");
    }
    parking(g, 0, -d / 2 + 0.2, w - 0.2, 0.32, R3);
    return g;
  }
  function tower(w, d, floors, kind, R3, o = {}) {
    const g = new Geo(), fh = o.fh || 0.19, green = o.green ?? 0.5;
    lot(g, w, d, green > 0.4 ? "#86a05f" : "#a9a59a", green > 0.4 ? F.GRASS : 0);
    const W2 = w - (w > 1 ? 0.34 : 0.16), D = d - (d > 1 ? 0.4 : 0.18);
    let y = 0;
    if (w > 1) {
      g.flat(0, 8e-3, d / 2 - 0.1, w - 0.06, 0.18, "#bdb7aa");
      for (let i = 0; i < w; i++) g.tree(-w / 2 + 0.3 + i, d / 2 - 0.1, 1);
      for (let i = 0; i < d; i++) if (R3() < 0.7) g.tree(-w / 2 + 0.09, -d / 2 + 0.4 + i, 1.1);
    } else if (R3() < 0.6) g.tree(w / 2 - 0.08, d / 2 - 0.07, 0.7);
    if (o.shop !== false) {
      g.box(0, 0, 0, W2, 0.24, D, "#d8d2c6", { fx: F.SHOP, cw: 0.22, fh: 0.24, top: "#9c9a94" });
      g.box(0, 0.24, 0, W2 + 0.03, 0.025, D + 0.03, "#efece4");
      for (let i = 0; i < Math.round(W2 / 0.5); i++) if (R3() < 0.6) g.box(-W2 / 2 + 0.25 + i * 0.5, 0.17, D / 2 + 0.04, 0.34, 0.02, 0.09, R3.pick(["#b8452f", "#2d6a6a", "#d0a13a", "#3b5a86", "#f0ede4"]));
      y = 0.265;
    }
    const H = floors * fh, wall = "#ffffff";
    if (kind === "slab") {
      const tw = W2 * (w > 2 ? 0.82 : 0.94), td = D * (d > 1 ? 0.62 : 0.92);
      g.box(0, y, 0, tw, H, td, wall, { fx: F.WIN, t: 1, fh, cw: 0.17, top: "#8f8e8a" });
      for (let i = 0; i < floors; i++) for (const s of [1, -1]) for (let k = 0; k < Math.max(1, Math.round(tw / 0.6)); k++) {
        const bx = -tw / 2 + (k + 0.5) * tw / Math.max(1, Math.round(tw / 0.6));
        g.box(bx, y + i * fh + 5e-3, s * (td / 2 + 0.04), 0.26, 0.018, 0.08, "#f2f0ea");
        g.box(bx, y + i * fh + 0.02, s * (td / 2 + 0.078), 0.26, 0.06, 6e-3, "#9fb4bb");
      }
      g.box(tw / 2 + 0.02, y, 0, 0.05, H + 0.08, td * 0.5, "#ffffff", { t: 1 });
      parapet(g, tw, td, y + H, "#ffffff");
      g.at(0, 0, 0, 0, () => roofStuff(g, R3, tw, td, y + H, 2 + w));
      g.box(0, y + H, -td * 0.2, 0.24, 0.16, 0.2, "#d5d0c6");
    } else if (kind === "brick") {
      g.box(0, y, 0, W2 * 0.92, H * 0.7, D * 0.88, "#ffffff", { fx: F.SLIT, t: 1, fh, cw: 0.13, top: "#7f7a72" });
      g.box(0, y + H * 0.7, 0, W2 * 0.95, 0.035, D * 0.91, "#e9e2d2");
      const t22 = y + H * 0.7;
      g.box(0, t22, 0, W2 * 0.7, H * 0.3, D * 0.66, "#ffffff", { fx: F.SLIT, t: 1, fh, cw: 0.13, top: "#7f7a72" });
      parapet(g, W2 * 0.72, D * 0.68, y + H, "#e9e2d2", 0, 0.05);
      roofStuff(g, R3, W2 * 0.6, D * 0.55, y + H, 2);
      g.cyl(W2 * 0.15, y + H, -D * 0.1, 0.085, 0.06, "#59483a", { n: 4 });
      g.cyl(W2 * 0.15, y + H + 0.06, -D * 0.1, 0.1, 0.17, "#8a6747", { n: 12 });
      g.cyl(W2 * 0.15, y + H + 0.23, -D * 0.1, 0.105, 0.06, "#5b5149", { n: 12, s: 0.05 });
    } else if (kind === "step") {
      let cw = W2 * 0.95, cd = D * 0.92, left = floors, yy = y;
      const parts2 = [0.42, 0.33, 0.25];
      parts2.forEach((p, i) => {
        const n3 = Math.max(1, i === 2 ? left : Math.round(floors * p));
        left -= n3;
        g.box(0, yy, 0, cw, n3 * fh, cd, "#ffffff", { fx: i % 2 ? F.RIBBON : F.WIN, t: 1, fh, cw: 0.16, top: "#7f9460", tfx: F.GRASS });
        yy += n3 * fh;
        parapet(g, cw, cd, yy, "#ffffff", 1, 0.035);
        if (i < 2) for (const sx of [-1, 1]) g.tree(sx * cw * 0.42, cd * 0.42, 0.5, yy);
        cw *= 0.76;
        cd *= 0.76;
      });
      roofStuff(g, R3, cw, cd, yy, 2);
      if (floors > 14) antenna(g, 0, yy, 0, 0.5 + floors * 0.02);
    } else if (kind === "glass") {
      const tw = W2 * 0.84, td = D * 0.84, p = oct(tw, td, Math.min(tw, td) * 0.16), col = "#9fc0cf";
      g.ext(p, y, H, col, { fx: F.GLASS, t: 1, fh, cw: 0.13, top: "#6d7578" });
      for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7]]) for (const q of [p[a], p[b]]) g.box(q[0], y, q[1], 0.025, H + 0.12, 0.025, "#e6e9ea");
      g.ext(oct(tw * 0.6, td * 0.6, 0.05), y + H, 0.2, "#8ea0a8", { fx: F.METAL, top: "#70787b" });
      roofStuff(g, R3, tw * 0.5, td * 0.5, y + H + 0.2, 2);
      if (floors > 12) antenna(g, 0, y + H + 0.2, 0, 0.7);
    } else if (kind === "round") {
      const r = Math.min(W2, D) * 0.44;
      g.cyl(0, y, 0, r, H, "#a9c6cf", { n: 24, fx: F.GLASS, t: 1, fh, cw: 0.13, top: "#6d7578" });
      for (let i = 2; i < floors; i += 3) g.cyl(0, y + i * fh - 0.012, 0, r + 0.018, 0.03, "#f3f4f2", { n: 24, open: g.lod > 1 });
      g.cyl(0, y + H, 0, r * 0.78, 0.16, "#dfe3e2", { n: 24, fx: F.GLASS, cw: 0.1, fh: 0.16, top: "#59646a" });
      g.cyl(0, y + H + 0.16, 0, r * 0.85, 0.02, "#f3f4f2", { n: 24 });
      roofStuff(g, R3, r, r, y + H + 0.18, 2);
      if (floors > 12) antenna(g, 0, y + H + 0.18, 0, 0.6);
    } else if (kind === "taper") {
      const tw = W2 * 0.84, p = rnd(tw, D * 0.84, tw * 0.18, 3), n3 = 3;
      let s = 1, yy = y;
      for (let i = 0; i < n3; i++) {
        const h = H / n3, k = 1 - 0.1 * (i + 1) * 0.9;
        g.ext(p.map((q) => [q[0] * s, q[1] * s]), yy, h, "#a5bfca", { fx: F.GLASS, t: 1, fh, cw: 0.13, s: k, top: "#6d7578", smooth: 0 });
        s *= k;
        yy += h;
        g.ext(p.map((q) => [q[0] * s * 1.02, q[1] * s * 1.02]), yy - 0.03, 0.04, "#eef0ef", { open: g.lod > 1 && i < n3 - 1 });
      }
      g.ext(p.map((q) => [q[0] * s * 0.6, q[1] * s * 0.6]), yy, 0.35, "#c8d2d5", { s: 0.2 });
      antenna(g, 0, yy + 0.3, 0, 0.9);
    } else if (kind === "twin") {
      for (const s of [-1, 1]) {
        const hh = H * (s > 0 ? 1 : 0.8), n3 = Math.round(floors * (s > 0 ? 1 : 0.8));
        g.at(s * W2 * 0.25, 0, s * D * 0.08, 0, () => {
          g.box(0, y, 0, W2 * 0.38, n3 * fh, D * 0.6, "#9db8c6", { fx: F.GLASS, t: 1, fh, cw: 0.13, top: "#6d7578" });
          g.box(0, y, D * 0.3 + 0.01, 0.06, n3 * fh + 0.1, 0.03, "#eceeed");
          parapet(g, W2 * 0.38, D * 0.6, y + n3 * fh, "#e2e6e7", 0, 0.06);
          roofStuff(g, R3, W2 * 0.3, D * 0.5, y + n3 * fh, 2);
        });
      }
      g.box(0, y + H * 0.45, 0, W2 * 0.3, 0.2, D * 0.2, "#b4ccd6", { fx: F.GLASS, cw: 0.12, fh: 0.2 });
      beacon(g, W2 * 0.25, y + H + 0.06, D * 0.08);
    } else {
      const tw = W2 * 0.9, td = D * 0.84;
      g.ext(rnd(tw, td, 0.12, 3), y, H, "#ffffff", { fx: F.RIBBON, t: 1, fh, cw: 0.3, top: "#8f9290" });
      g.box(-tw * 0.3, y, td / 2, 0.2, H + 0.14, 0.05, "#ffffff", { t: 1 });
      g.ext(rnd(tw * 0.96, td * 0.96, 0.12, 3), y + H, 0.04, "#f2f1ec", { top: "#8f9290" });
      roofStuff(g, R3, tw * 0.8, td * 0.7, y + H + 0.04, 2 + w);
      if (o.sign) sign(g, -tw * 0.3, y + H + 0.02, td / 2 + 0.03, 0.18, 0.09, o.sign);
    }
    return g;
  }
  var SIGN = ["#ff5f4a", "#ffb52e", "#2fc4b2", "#4f9dff", "#f062a5", "#9be34f"];
  function shop(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d, "#a8a397", 0);
    const fl = 1 + (tier2 > 0) + (tier2 > 1 && R3() < 0.7), W2 = w - 0.14, D = Math.min(d - 0.3, 0.74), z = -d / 2 + D / 2 + (d > 1 ? 0.5 : 0.05) + (d > 1 ? 0.12 : 0), H = 0.26 + (fl - 1) * 0.2, sc = R3.pick(SIGN);
    g.box(0, 0, z, W2, 0.26, D, "#d9d3c7", { fx: F.SHOP, cw: 0.25, fh: 0.26 });
    if (fl > 1) g.box(0, 0.26, z, W2, H - 0.26, D, "#ffffff", { fx: F.WIN, t: 1, cw: 0.18, top: "#8b8882" });
    g.at(0, 0, z, 0, () => parapet(g, W2 + 0.02, D + 0.02, H, "#ffffff", 1, 0.06));
    g.box(0, 0.2, z + D / 2 + 0.07, W2 * 0.94, 0.018, 0.15, R3.pick(["#b8452f", "#2d6a6a", "#d0a13a", "#3b5a86"]), {});
    sign(g, 0, H - 0, z + D / 2 + 0.012, W2 * 0.5, 0.085, sc);
    ac(g, W2 * 0.25, H, z - 0.1);
    ac(g, -W2 * 0.2, H, z + 0.05, 1.2);
    if (d > 1) parking(g, 0, -d / 2 + 0.24, w - 0.16, 0.36, R3);
    if (w > 1) {
      lamp(g, -w / 2 + 0.1, d / 2 - 0.06);
      lamp(g, w / 2 - 0.1, d / 2 - 0.06);
    }
    g.tree(w / 2 - 0.09, d / 2 - 0.07, 0.7);
    for (let i = 0; i < w; i++) bench(g, -w / 2 + 0.35 + i, d / 2 - 0.07);
    return g;
  }
  function mall(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d, "#b3aea1", 0);
    const W2 = w - 0.2, D = d - 0.75, z = -0.28;
    g.box(0, 0, z, W2, 0.46, D, "#f3efe6", { t: 1, fx: 0, front: F.SHOP, cw: 0.3, fh: 0.46, top: "#a5a49e" });
    g.at(0, 0, z, 0, () => parapet(g, W2 + 0.02, D + 0.02, 0.46, "#ffffff", 1, 0.06));
    g.box(0, 0, z + D / 2 + 0.06, W2 * 0.3, 0.62, 0.2, "#b8d3dc", { fx: F.GLASS, cw: 0.12, fh: 0.2 });
    sign(g, 0, 0.5, z + D / 2 + 0.17, W2 * 0.26, 0.1, R3.pick(SIGN));
    sign(g, -W2 * 0.33, 0.3, z + D / 2 + 0.02, 0.32, 0.1, R3.pick(SIGN));
    sign(g, W2 * 0.33, 0.3, z + D / 2 + 0.02, 0.32, 0.1, R3.pick(SIGN));
    g.box(0, 0.46, z, W2 * 0.3, 0.12, D * 0.6, "#b9d6df", { fx: F.GLASS, cw: 0.15, fh: 0.12, tfx: F.GLASS, top: "#b9d6df" });
    g.at(0, 0, z, 0, () => roofStuff(g, R3, W2 * 0.9, D * 0.8, 0.46, 5));
    parking(g, 0, d / 2 - 0.22, w - 0.2, 0.34, R3);
    return g;
  }
  function factory(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d, "#8c887e", 0);
    const W2 = w - 0.3, D = d * 0.55, z = -d / 2 + D / 2 + 0.12, H = 0.34 + R3() * 0.1;
    if (tier2 < 2) {
      const n3 = Math.max(2, Math.round(W2 / 0.42));
      g.box(0, 0, z, W2, H, D, "#ffffff", { fx: F.METAL, t: 1, cw: 0.3, fh: H });
      for (let i = 0; i < n3; i++) {
        const a = -W2 / 2 + i * W2 / n3, b = a + W2 / n3, zz = z + D / 2, zb = z - D / 2, t3 = H + 0.17;
        g.quad([a, H, zz], [b, H, zz], [b, H, zz], [a, t3, zz], "#cfd3d2");
        g.tri([a, H, zz], [b, H, zz], [a, t3, zz], "#d6d8d5");
        g.tri([b, H, zb], [a, H, zb], [a, t3, zb], "#d6d8d5");
        g.quad([b, H, zz], [b, H, zb], [a, t3, zb], [a, t3, zz], "#757b7c", F.METAL, 4, 1);
        g.quad([a, H, zb], [a, H, zz], [a, t3, zz], [a, t3, zb], "#a8c3cb", F.SHOP, 5, 1);
      }
      const k = 1 + (w > 2 ? 1 : 0);
      for (let i = 0; i < k; i++) {
        const x = -W2 / 2 + 0.15 + i * 0.32, zz = -d / 2 + 0.16;
        g.cyl(x, 0, zz, 0.06, 1.15, "#b4705a", { n: 10, s: 0.7, fx: F.BRICK });
        g.cyl(x, 1.02, zz, 0.052, 0.07, "#f0ede6", { n: 10 });
        g.smoke.push([x, 1.17, zz, tier2 ? 0.7 : 1]);
      }
      g.box(W2 * 0.3, 0, z + D / 2 + 0.13, 0.34, 0.26, 0.26, "#ffffff", { fx: F.WIN, t: 1 });
      for (let i = 0; i < 2; i++) g.cyl(-W2 / 2 + 0.18 + i * 0.3, 0, d / 2 - 0.3, 0.12, 0.3, "#c9ccc9", { n: 14, top: "#a9aca9" });
      for (let i = 0; i < 5; i++) g.box(R3.r(0, W2 / 2 - 0.1), 0, R3.r(d / 2 - 0.4, d / 2 - 0.15), 0.22, 0.1, 0.1, R3.pick(["#b5523a", "#3d6f8c", "#c08a35", "#5a7a55"]), { fx: F.METAL });
    } else {
      g.ext(rnd(W2, D, 0.12, 3), 0, H + 0.1, "#ffffff", { fx: F.RIBBON, t: 1, cw: 0.4, fh: 0.22, top: "#dfe2e0" });
      g.box(W2 * 0.22, 0, z + D / 2, W2 * 0.4, 0.34, 0.24, "#a6c5d0", { fx: F.GLASS, cw: 0.12 });
      for (let i = 0; i < w * 2; i++) g.flat(-W2 / 2 + 0.25 + i * W2 / (w * 2), H + 0.13, z * 0, 0.18, D * 0.6, "#123", F.SOLAR, 2, 6);
      g.dome(-W2 * 0.3, 0, d / 2 - 0.35, 0.2, "#e9ecea", { k: 5 });
      g.tree(W2 * 0.4, d / 2 - 0.15, 1.1);
      g.tree(W2 * 0.1, d / 2 - 0.15, 1.1);
      parking(g, 0.1, d / 2 - 0.35, W2 * 0.5, 0.3, R3);
    }
    return g;
  }
  var flag = (g, x, z, col) => {
    g.cyl(x, 0, z, 9e-3, 0.62, "#d9dcdc", { n: 5 });
    g.box(x + 0.075, 0.5, z, 0.14, 0.09, 6e-3, col);
  };
  var digger = (g) => {
    for (const s of [-1, 1]) g.box(s * 0.06, 0, 0, 0.04, 0.05, 0.2, "#2b2e30");
    g.box(0, 0.055, -0.01, 0.15, 0.09, 0.15, "#e0a92e");
    g.box(-0.035, 0.145, 0.02, 0.07, 0.07, 0.08, "#2a3235");
    g.quad([0.02, 0.12, 0.06], [0.06, 0.12, 0.06], [0.06, 0.3, 0.2], [0.02, 0.3, 0.2], "#e0a92e");
    g.quad([0.06, 0.12, 0.06], [0.02, 0.12, 0.06], [0.02, 0.3, 0.2], [0.06, 0.3, 0.2], "#b98820");
    g.box(0.04, 0.06, 0.33, 0.03, 0.22, 0.03, "#e0a92e");
    g.box(0.04, 0.02, 0.33, 0.09, 0.06, 0.07, "#4c5153");
  };
  var M_ = {
    wind(g) {
      lot(g, 1, 1);
      g.cyl(0, 0, 0, 0.1, 0.04, "#b9b6ad");
      g.cyl(0, 0.03, 0, 0.045, 1.75, "#f3f4f2", { n: 12, s: 0.55 });
      g.box(0, 1.76, 0.03, 0.08, 0.08, 0.2, "#f3f4f2");
      g.rot.push({ kind: "blade", p: [0, 1.8, 0.15], axis: "z", sp: 1.7 });
      g.tree(0.36, -0.34, 0.9);
    },
    solar(g) {
      lot(g, 3, 3, "#92a566");
      for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) {
        const z = -1.15 + r * 0.55, x = -0.7 + c * 1.4;
        g.quad([x - 0.62, 0.06, z + 0.18], [x + 0.62, 0.06, z + 0.18], [x + 0.62, 0.26, z - 0.14], [x - 0.62, 0.26, z - 0.14], "#123", F.SOLAR, 10, 3);
        g.quad([x + 0.62, 0.055, z + 0.18], [x - 0.62, 0.055, z + 0.18], [x - 0.62, 0.25, z - 0.14], [x + 0.62, 0.25, z - 0.14], "#8f9698");
        for (const k of [-0.5, 0, 0.5]) g.box(x + k, 0, z - 0.06, 0.02, 0.18, 0.02, "#8f9698");
      }
      g.box(1.25, 0, 1.3, 0.3, 0.2, 0.2, "#e8e6df");
    },
    coal(g) {
      lot(g, 3, 3, "#7d776b", 0);
      g.box(-0.4, 0, -0.6, 1.7, 0.9, 1, "#c9c2b2", { fx: F.METAL, cw: 0.3, fh: 0.9, top: "#6b6f70" });
      g.box(-0.4, 0.9, -0.6, 1.2, 0.28, 0.6, "#b5ada0", { fx: F.RIBBON, fh: 0.28, top: "#6b6f70" });
      for (const x of [-0.95, -0.1]) {
        g.cyl(x, 0, -1.28, 0.13, 2.5, "#d8d3c7", { n: 14, s: 0.68 });
        g.cyl(x, 2.1, -1.28, 0.1, 0.12, "#c2452f", { n: 14 });
        g.smoke.push([x, 2.55, -1.28, 1.8]);
        beacon(g, x, 2.5, -1.18);
      }
      g.lathe(1, 0, -0.8, [[0.44, 0], [0.33, 0.5], [0.28, 0.85], [0.31, 1.15]], "#dedbd2", { n: 22 });
      g.smoke.push([1, 1.15, -0.8, 1.5, 1]);
      for (const [x, z, r] of [[-0.9, 0.85, 0.36], [-0.2, 1, 0.3]]) g.lathe(x, 0, z, [[r, 0], [r * 0.5, 0.2], [0.01, 0.3]], "#24211f", { n: 10, fx: F.GRASS });
      g.quad([0.2, 0.05, 0.9], [0.32, 0.05, 0.9], [0.32, 0.9, -0.1], [0.2, 0.9, -0.1], "#8c8f8d");
      g.quad([0.32, 0.05, 0.9], [0.2, 0.05, 0.9], [0.2, 0.9, -0.1], [0.32, 0.9, -0.1], "#6c6f6d");
      g.box(0.9, 0, 0.7, 0.8, 0.4, 0.5, "#e2ddd0", { fx: F.WIN, t: 0 });
    },
    gas(g) {
      lot(g, 2, 2, "#98948a", 0);
      g.box(-0.3, 0, -0.4, 1.1, 0.5, 0.8, "#d7dcdb", { fx: F.METAL, cw: 0.3, fh: 0.5, top: "#8a9091" });
      for (const x of [-0.55, 0]) {
        g.cyl(x, 0.5, -0.45, 0.08, 0.9, "#cfd4d4", { n: 12 });
        g.smoke.push([x, 1.42, -0.45, 0.5, 1]);
      }
      for (const [x, z] of [[0.6, -0.5], [0.6, 0.1]]) g.dome(x, 0.12, z, 0.26, "#f0f1ee", { k: 6 }).cyl(x, 0, z, 0.26, 0.12, "#f0f1ee", { n: 18 });
      g.box(-0.3, 0, 0.55, 0.8, 0.3, 0.35, "#f0ede4", { fx: F.WIN });
    },
    nuclear(g) {
      lot(g, 4, 4, "#a3a08f", 0);
      for (const x of [-1.05, 0.35]) {
        g.lathe(x, 0, -0.95, [[0.68, 0], [0.55, 0.55], [0.44, 1.15], [0.42, 1.45], [0.48, 1.85]], "#e6e3da", { n: 28 });
        g.lathe(x, 1, -0.95, [[0.46, 0.85], [0.4, 0.5], [0.4, 0.3]], "#77746c", { n: 28 });
        g.smoke.push([x, 1.9, -0.95, 2.4, 1]);
      }
      for (const x of [-1, 0.1]) {
        g.cyl(x, 0, 0.55, 0.4, 0.5, "#efece3", { n: 22 });
        g.dome(x, 0.5, 0.55, 0.4, "#dcd8cc", { k: 6, h: 0.28 });
      }
      g.box(1.35, 0, 0, 0.8, 0.7, 2.6, "#dadcd8", { fx: F.RIBBON, fh: 0.35, top: "#8a9091" });
      g.box(-0.4, 0, 1.5, 1.6, 0.4, 0.5, "#f0ede4", { fx: F.WIN });
      parking(g, 1, 1.65, 1, 0.34, rng(3));
    },
    watertower(g) {
      lot(g, 1, 1);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283;
        g.cyl(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 0.016, 1, "#8fa5ad", { n: 5 });
      }
      g.cyl(0, 0, 0, 0.05, 1, "#a9bcc3", { n: 8 });
      g.cyl(0, 0.5, 0, 0.21, 0.015, "#8fa5ad", { n: 12 });
      g.lathe(0, 1, 0, [[0.05, -0.1], [0.3, 0.05], [0.32, 0.12]], "#7fa6b8", { n: 18 });
      g.cyl(0, 1.12, 0, 0.32, 0.3, "#e9efef", { n: 18 });
      g.cyl(0, 1.2, 0, 0.324, 0.09, "#3f8fb5", { n: 18 });
      g.lathe(0, 1.42, 0, [[0.34, 0], [0.02, 0.16]], "#7fa6b8", { n: 18 });
      g.box(0.32, 0, 0.3, 0.2, 0.14, 0.2, "#d8d3c7");
    },
    pump(g) {
      lot(g, 2, 2, "#a8ac9c", 0);
      g.box(-0.25, 0, -0.1, 1, 0.4, 0.7, "#e9ecea", { fx: F.WIN, fh: 0.4, cw: 0.25 });
      g.gable(-0.25, 0.4, -0.1, 1, 0.2, 0.7, "#3f7d97", { wall: "#e9ecea", wt: 0 });
      for (const x of [-0.6, -0.25, 0.1]) g.at(x, 0, -0.45, 0, () => {
        g.box(0, 0.04, -0.22, 0.12, 0.12, 0.5, "#3f8fb5");
        g.cyl(0, 0, -0.1, 0.09, 0.26, "#317a9c", { n: 12 });
      });
      for (const z of [-0.5, 0.2]) {
        g.cyl(0.65, 0, z, 0.25, 0.12, "#c9cdca", { n: 20, top: "#3fb6c9", tfx: F.POOL });
      }
      g.tree(-0.8, 0.75, 1);
      g.tree(0.8, 0.8, 1);
    },
    sewage(g) {
      lot(g, 3, 3, "#93a06e");
      for (const [x, z] of [[-0.8, -0.7], [0.45, -0.7], [-0.8, 0.5]]) {
        g.cyl(x, 0, z, 0.52, 0.16, "#c8c7bf", { n: 26 });
        g.cyl(x, 0.162, z, 0.46, 4e-3, "#4d8f86", { n: 26, tfx: F.POOL });
        g.box(x, 0.18, z, 0.98, 0.02, 0.05, "#dfe3e2");
        g.cyl(x, 0.1, z, 0.05, 0.16, "#8a9091", { n: 8 });
      }
      g.box(0.65, 0, 0.55, 0.9, 0.36, 0.7, "#e7e2d6", { fx: F.WIN, cw: 0.25 });
      g.box(0.65, 0.36, 0.55, 0.95, 0.03, 0.75, "#54807a");
      for (const x of [1.2, 1]) g.dome(x, 0.02, 1.2, 0.16, "#e6e8e4", { k: 5 });
    },
    quarry(g) {
      const R3 = rng(31);
      lot(g, 3, 3, "#b3a98f", 0);
      for (const [z, h, d, c] of [[-1.22, 0.62, 0.5, "#a79c86"], [-0.82, 0.42, 0.4, "#b5aa93"], [-0.46, 0.22, 0.36, "#c0b59d"]]) g.box(0.08 * (z + 1), 0, z, 2.7 + z * 0.2, h, d, c, { top: "#c9bfa8" });
      for (const s of [-1, 1]) g.box(s * 1.28, 0, -0.75, 0.36, 0.5, 1.3, "#aba08a", { top: "#bdb29a", s: 0.8 });
      for (let i = 0; i < 16; i++) g.blob(R3.r(-1.2, 1.2), 0.02, R3.r(-0.2, 0.5), R3.r(0.04, 0.1), R3.pick(["#b8ad97", "#a0967f", "#cbc2ad"]), { sy: 0.7, d: 0 });
      for (const [x, z, r] of [[-0.85, 0.85, 0.34], [-0.2, 1.05, 0.26]]) g.lathe(x, 0, z, [[r, 0], [r * 0.5, 0.2], [0.01, 0.31]], "#cfc6b2", { n: 10 });
      g.box(0.75, 0, 0.75, 0.5, 0.5, 0.42, "#d9b23e", { fx: F.METAL, fh: 0.5, cw: 0.2, top: "#7b7f80" });
      g.quad([0.55, 0.5, 0.75], [0.55, 0.5, 0.85], [-0.75, 0.4, 0.9], [-0.75, 0.4, 0.8], "#6c6f6d");
      g.quad([0.55, 0.5, 0.85], [0.55, 0.5, 0.75], [-0.75, 0.4, 0.8], [-0.75, 0.4, 0.9], "#8c8f8d");
      g.box(-0.4, 0, 0.82, 0.03, 0.42, 0.03, "#8f9698");
      g.box(1.2, 0, 1.2, 0.3, 0.22, 0.24, "#eee9dd", { fx: F.WIN });
      g.at(0.3, 0.22, -0.5, 0.5, () => digger(g));
      g.at(0.25, 5e-3, 0.2, 1.3, () => vehicle.truck(g));
    },
    mine(g, v = 1) {
      const heap = ["#cfc6b2", "#26231f", "#93492f", "#8f86b8"][v] || "#26231f", wall = ["", "#c9c2b2", "#c7b3a3", "#d3d4dc"][v] || "#c9c2b2";
      lot(g, 3, 3, "#8f8675", 0);
      for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.at(-0.65, 0, -0.55, 0, () => g.quad([x * 1.5 - 0.02, 0, z * 1.5], [x * 1.5 + 0.02, 0, z * 1.5], [x * 0.5 + 0.02, 1.7, z * 0.5], [x * 0.5 - 0.02, 1.7, z * 0.5], "#b5432f") && g.quad([x * 1.5 + 0.02, 0, z * 1.5], [x * 1.5 - 0.02, 0, z * 1.5], [x * 0.5 - 0.02, 1.7, z * 0.5], [x * 0.5 + 0.02, 1.7, z * 0.5], "#8f3323"));
      for (const y of [0.45, 0.9, 1.3]) g.box(-0.65, y, -0.55, 0.6 - y * 0.24, 0.025, 0.6 - y * 0.24, "#b5432f", { keep: 0 });
      g.box(-0.65, 1.7, -0.55, 0.3, 0.04, 0.3, "#a63b29", { keep: 1 });
      for (const x of [-0.73, -0.57]) {
        g.disc(x, 1.88, -0.55, 0.17, 0.03, 1);
        g.disc(x, 1.88, -0.55, 0.17, 0.03, -1);
      }
      g.box(-0.65, 0, -0.55, 0.42, 0.36, 0.42, wall, { fx: F.METAL, fh: 0.36, cw: 0.2 });
      g.box(0.45, 0, -0.95, 1.3, 0.42, 0.65, wall, { fx: F.METAL, fh: 0.42, cw: 0.25 });
      g.gable(0.45, 0.42, -0.95, 1.3, 0.2, 0.65, "#6f7577", { wall, wt: 0 });
      g.quad([-0.4, 1.2, -0.6], [-0.4, 1.2, -0.5], [0.95, 0.72, 0.1], [0.95, 0.72, 0], "#8c8f8d");
      g.quad([-0.4, 1.2, -0.5], [-0.4, 1.2, -0.6], [0.95, 0.72, 0], [0.95, 0.72, 0.1], "#6c6f6d");
      g.box(0.95, 0, 0.06, 0.34, 0.72, 0.34, "#7f8687", { fx: F.METAL, fh: 0.72, cw: 0.17 });
      for (const [x, z, r] of [[0.9, 0.75, 0.42], [0.1, 0.95, 0.32], [-0.5, 0.75, 0.25]]) g.lathe(x, 0, z, [[r, 0], [r * 0.52, r * 0.6], [0.01, r * 0.92]], heap, { n: 11, fx: F.GRASS });
      g.box(-1.1, 0, 1.05, 0.5, 0.22, 0.3, "#eee9dd", { fx: F.WIN });
      g.at(0.35, 5e-3, 0.4, 1.5, () => vehicle.truck(g));
      beacon(g, -0.65, 2.06, -0.55);
    },
    forestry(g) {
      lot(g, 2, 2, "#8c7f5c", F.GRASS);
      g.box(-0.45, 0, -0.5, 0.75, 0.3, 0.5, "#8a6238", { fx: F.WIN, cw: 0.25, fh: 0.3 });
      g.gable(-0.45, 0.3, -0.5, 0.75, 0.2, 0.5, "#4c5a3c", { wall: "#8a6238", wt: 0 });
      const log = (x, y, z, l = 0.75) => {
        g.box(x, y, z, l, 0.085, 0.085, "#7a5a38", { side: "#d7b27c" });
      };
      for (const [x, z] of [[0.45, 0.2], [-0.45, 0.55]]) for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) log(x, r * 0.08, z - 0.14 + i * 0.095 + r * 0.048);
      for (const [x, z, s] of [[0.75, -0.75, 1.3], [0.45, -0.8, 1.1], [0.82, -0.4, 1.2], [0.15, -0.82, 1], [-0.85, 0.05, 1.1]]) g.tree(x, z, s);
      g.at(0.35, 5e-3, 0.72, 1.57, () => vehicle.truck(g));
    },
    farm(g) {
      const R3 = rng(8);
      lot(g, 4, 3, "#8aa457");
      for (const [x, z, w, d, c] of [[-0.95, -0.75, 1.9, 1.25, "#c9a94a"], [1.05, -0.75, 1.6, 1.25, "#7d9a3c"], [-1.2, 0.75, 1.35, 1.2, "#8fae4a"]]) {
        g.box(x, 0, z, w, 0.014, d, "#7a5f40");
        const n3 = Math.round(d / 0.11);
        for (let i = 0; i < n3; i++) g.box(x, 0.01, z - d / 2 + (i + 0.5) * d / n3, w - 0.08, 0.05 + i % 3 * 8e-3, 0.06, c, { fx: F.GRASS, keep: 1 });
      }
      g.box(0.55, 0, 0.62, 0.7, 0.36, 0.5, "#a53a2b", { fx: F.METAL, cw: 0.14, fh: 0.36 });
      g.gable(0.55, 0.36, 0.62, 0.7, 0.26, 0.5, "#5d5a58", { wall: "#a53a2b", wt: 0 });
      g.box(0.55, 0, 0.88, 0.24, 0.24, 0.012, "#efe9dc");
      for (const x of [1.1, 1.36]) {
        g.cyl(x, 0, 0.55, 0.115, 0.62, "#d5dadb", { n: 14 });
        g.dome(x, 0.62, 0.55, 0.115, "#b9c1c4", { k: 4 });
      }
      g.box(1.5, 0, 1.1, 0.42, 0.22, 0.32, "#f1ece0", { fx: F.WIN });
      g.gable(1.5, 0.22, 1.1, 0.42, 0.14, 0.32, "#8c4a37", { wall: "#f1ece0", wt: 0 });
      g.tree(1.8, 0.75, 1.2);
      g.tree(1.8, 1.35, 1);
      g.tree(-0.35, 1.3, 1.1);
      for (let i = 0; i < 7; i++) g.cyl(R3.r(-0.25, 0.25), 0, R3.r(0.35, 1.1), 0.05, 0.075, "#d9bd62", { n: 8 });
      g.at(0.98, 5e-3, 1.15, 0.4, () => {
        g.box(0, 0.04, 0, 0.08, 0.06, 0.15, "#3d7a3a");
        g.box(0, 0.1, -0.03, 0.07, 0.05, 0.06, "#2a3235");
        for (const s of [-1, 1]) g.disc(s * 0.055, 0.045, -0.04, 0.045, 0.025, s);
      });
    },
    // harbours: the front faces the road, the back (-z) the water; quays and cranes are in ships.js
    harbour(g) {
      const R3 = rng(77), C3 = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a", "#d9d6cc", "#3a4f63"];
      lot(g, 5, 3, "#85847e", 0);
      for (let r = 0; r < 4; r++) for (let x = 0; x < 6; x++) {
        const n3 = R3.i(1, 4), X = -2.2 + x * 0.47 + (x > 2 ? 0.22 : 0), Z = -1.22 + r * 0.36;
        for (let y = 0; y < n3; y++) g.box(X, y * 0.135, Z, 0.42, 0.13, 0.15, R3.pick(C3), { fx: F.METAL, fh: 0.13, cw: 0.05, keep: 1 });
      }
      for (const x of [-2.46, -0.66]) for (const z of [-0.9, -0.5]) g.box(x, 0, z, 0.05, 0.9, 0.05, "#d9822b", { keep: 1 });
      for (const z of [-0.9, -0.5]) g.box(-1.56, 0.88, z, 1.9, 0.07, 0.06, "#d9822b", { keep: 1 });
      g.box(-1.3, 0.8, -0.7, 0.26, 0.12, 0.5, "#e8e4da");
      g.box(1.55, 0, -0.6, 1.7, 0.5, 1.5, "#dfe2e0", { fx: F.METAL, fh: 0.5, cw: 0.2, top: "#78848a" });
      g.box(1.55, 0.5, -0.6, 1.74, 0.05, 1.54, "#1c5a78");
      for (let i = 0; i < 4; i++) g.box(0.95 + i * 0.4, 0.04, 0.16, 0.26, 0.27, 0.02, "#4c575c", { fx: F.METAL });
      g.box(1.9, 0, 0.95, 0.9, 0.62, 0.5, "#eeeae0", { fx: F.RIBBON, fh: 0.2, cw: 0.16 });
      g.box(1.9, 0.62, 0.95, 0.94, 0.03, 0.54, "#1c5a78");
      ac(g, 1.75, 0.65, 0.95);
      for (const x of [-1.9, -1.2, -0.5]) g.at(x, 5e-3, 0.62, 0, () => vehicle.truck(g));
      g.box(0.35, 0, 1.2, 0.16, 0.2, 0.16, "#f2efe6", { fx: F.SHOP });
      g.box(-0.1, 0.1, 1.2, 0.7, 0.02, 0.02, "#d8402a");
      for (const [x, z] of [[-2.4, 1.3], [0.55, -1.3], [2.4, 1.3]]) {
        g.cyl(x, 0, z, 0.02, 1.15, "#9aa0a2", { n: 6, keep: 1 });
        g.box(x, 1.15, z, 0.2, 0.03, 0.08, "#fff3cf", { fx: F.LAMP });
      }
      sign(g, 1.55, 0.36, 0.17, 0.9, 0.1, "#7fd0ff");
    },
    cruise(g) {
      lot(g, 5, 2, "#a5a399", 0);
      g.box(0, 0, -0.35, 4.3, 0.46, 1.05, "#f4f4f0", { fx: F.GLASS, fh: 0.46, cw: 0.22 });
      for (let i = 0; i < 6; i++) {
        const x = -1.95 + i * 0.78, a = [x - 0.4, 0.5, 0.36], b = [x + 0.4, 0.5, 0.36], c = [x + 0.4, 0.5, -1], d = [x - 0.4, 0.5, -1], e = [x + 0.1, 0.98, -0.35];
        for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) g.tri(p, q, e, "#fbfbf7");
      }
      g.box(0, 0.46, -0.35, 4.5, 0.04, 1.25, "#dfe4e4");
      for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) g.tree(x, 0.86, 0.9);
      for (const x of [-1.35, 1.35]) g.at(x, 5e-3, 0.55, Math.PI / 2, () => vehicle.bus(g));
      for (const x of [-0.45, 0.1, 0.6]) g.at(x, 5e-3, 0.55, Math.PI / 2, () => vehicle.taxi(g));
      sign(g, 0, 0.3, 0.19, 1.5, 0.14, "#ffd27a");
    },
    fishery(g) {
      const R3 = rng(5);
      lot(g, 3, 2, "#9b978c", 0);
      g.box(-0.55, 0, -0.35, 1.5, 0.34, 0.8, "#e9eef0", { fx: F.METAL, fh: 0.34, cw: 0.12 });
      g.gable(-0.55, 0.34, -0.35, 1.5, 0.22, 0.8, "#3d6f8f", { wall: "#e9eef0", wt: 0 });
      for (const x of [-1.05, -0.65, -0.25]) g.box(x, 0.03, 0.06, 0.26, 0.23, 0.02, "#41535c", { fx: F.METAL });
      for (const [x, c, r] of [[0.55, "#a63c2c", "#4a4f54"], [0.98, "#d8a531", "#5a4438"], [1.28, "#3f7f6a", "#4a4f54"]]) {
        g.box(x, 0, -0.55, 0.3, 0.3, 0.42, c, { front: F.WIN, cw: 0.15, fh: 0.3 });
        g.gable(x, 0.3, -0.55, 0.3, 0.15, 0.42, r, { wall: c, wt: 0 });
      }
      for (let i = 0; i < 9; i++) g.box(0.5 + i % 3 * 0.13, Math.floor(i / 3) * 0.07, 0.1 + R3.r(-0.02, 0.02), 0.11, 0.065, 0.16, R3.pick(["#3f8fb5", "#d8732a", "#e8e4d8"]));
      for (const x of [0.95, 1.2]) for (const z of [-0.05, 0.25]) g.blob(x, 0.03, z, 0.1, R3.pick(["#3f6f66", "#c46a2c", "#4a6f93"]), { sy: 0.45, d: 0 });
      g.at(-0.9, 5e-3, 0.62, Math.PI / 2, () => vehicle.van(g));
      g.at(0.2, 5e-3, 0.62, Math.PI / 2, () => vehicle.truck(g));
      sign(g, -0.55, 0.3, 0.06, 0.6, 0.09, "#9fe3ff");
    },
    marina(g) {
      lot(g, 3, 2, "#86a05f");
      g.box(0, 2e-3, -0.72, 2.9, 0.012, 0.5, "#c9a877", { top: "#b8946a" });
      g.box(-0.5, 0, -0.1, 1.15, 0.3, 0.6, "#fbfaf5", { fx: F.SHOP, fh: 0.3, cw: 0.16 });
      g.box(-0.5, 0.3, -0.1, 1.35, 0.03, 0.82, "#f0ede2");
      g.box(-0.75, 0.33, -0.1, 0.6, 0.24, 0.45, "#fbfaf5", { fx: F.GLASS, fh: 0.24, cw: 0.15 });
      g.box(-0.75, 0.57, -0.1, 0.72, 0.03, 0.56, "#1f5fa8");
      g.cyl(0.35, 0, -0.35, 0.02, 1.15, "#f5f6f4", { n: 6, keep: 1 });
      g.box(0.46, 1, -0.35, 0.2, 0.12, 8e-3, "#d8402a");
      for (const x of [0.7, 1, 1.3]) g.at(x, 0.05, 0.05, 0.3, () => vehicle.boat(g));
      for (const x of [-1.1, -0.65, -0.2, 0.25]) {
        g.cyl(x, 0, -0.72, 8e-3, 0.19, "#8a6a48", { n: 5 });
        g.cyl(x, 0.19, -0.72, 0.1, 0.03, x * 10 % 2 ? "#f2efe6" : "#2f8fc0", { n: 8 });
      }
      for (const [x, z] of [[-1.3, 0.7], [-0.6, 0.8], [0.4, 0.75], [1.3, 0.75], [1.35, -0.5]]) g.tree(x, z, 0.95);
      for (const x of [-0.1, 0.75]) g.at(x, 5e-3, 0.62, Math.PI / 2, () => vehicle.sedan(g));
    },
    ferry(g) {
      lot(g, 2, 1, "#b3afa3", 0);
      g.box(-0.3, 0, -0.08, 0.95, 0.27, 0.42, "#f4f4f0", { fx: F.SHOP, fh: 0.27, cw: 0.15 });
      g.box(-0.3, 0.27, -0.08, 1.12, 0.03, 0.62, "#1f6f8f");
      g.box(0.55, 0, -0.1, 0.12, 0.62, 0.12, "#f4f4f0");
      g.box(0.55, 0.62, -0.1, 0.16, 0.14, 0.16, "#1f6f8f");
      g.dome(0.55, 0.76, -0.1, 0.07, "#ffe9a8", { k: 4 });
      for (const x of [0.2, 0.85]) g.tree(x, 0.28, 0.75);
      g.box(-0.3, 0.02, 0.26, 0.5, 0.05, 0.08, "#8a6a48");
      sign(g, -0.3, 0.17, 0.14, 0.5, 0.08, "#8fe0ff");
    },
    depot(g) {
      const R3 = rng(12);
      lot(g, 3, 2, "#8f8d86", 0);
      g.box(-0.2, 0, -0.45, 2.2, 0.42, 0.85, "#e3e6e6", { fx: F.METAL, fh: 0.42, cw: 0.2, top: "#8a9194" });
      g.box(-0.2, 0.42, -0.45, 2.24, 0.05, 0.89, "#1f5fa8");
      for (let i = 0; i < 6; i++) g.box(-1.1 + i * 0.36, 0.05, -0.02, 0.24, 0.24, 0.02, "#4c575c", { fx: F.METAL });
      for (const x of [-1.1, -0.38, 0.34]) g.at(x, 5e-3, 0.3, 0, () => vehicle.truck(g));
      const C3 = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a"];
      for (let x = 0; x < 3; x++) for (let y = 0; y < (x === 1 ? 3 : 2); y++) g.box(1.18, y * 0.135, -0.65 + x * 0.17, 0.42, 0.13, 0.14, R3.pick(C3), { fx: F.METAL, fh: 0.13, cw: 0.05, keep: 1 });
      for (let i = 0; i < 4; i++) g.box(0.95 + i % 2 * 0.28, i > 1 ? 0.13 : 0, 0.75, 0.13, 0.13, 0.34, R3.pick(C3), { fx: F.METAL, fh: 0.13, cw: 0.05 });
      sign(g, -0.2, 0.43, 0.03, 0.8, 0.09, "#6fb1ff");
    },
    // a goods yard: tracks along the back (-z), a crane over them, containers, and the street in front (+z)
    freight(g) {
      const C3 = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a", "#d9d6cc"], R3 = rng(5);
      lot(g, 4, 2, "#8d8a80", 0);
      g.box(0, 0, -0.62, 3.94, 0.06, 0.7, "#a9a598");
      for (let i = 0; i < 9; i++) for (let j = 0; j < 1 + (i % 3 === 0 ? 1 : 0); j++) g.box(-1.75 + i * 0.4, 0.06 + j * 0.13, -0.45 + i % 2 * 0.22, 0.36, 0.12, 0.16, R3.pick(C3), { fx: F.METAL, fh: 0.12, cw: 0.06 });
      for (const x of [-0.5, 1.1]) for (const z of [-0.98, 0]) g.box(x, 0, z, 0.05, 0.62, 0.05, "#e0b43a", { keep: 1 });
      for (const x of [-0.5, 1.1]) g.box(x, 0.6, -0.49, 0.06, 0.06, 1.04, "#e0b43a", { keep: 1 });
      g.box(0.3, 0.62, -0.49, 1.7, 0.05, 0.08, "#e0b43a", { keep: 1 });
      g.box(0.3, 0.52, -0.7, 0.14, 0.09, 0.12, "#3a3f42");
      g.box(-1.3, 0, 0.45, 1.1, 0.32, 0.6, "#e7e2d6", { fx: F.WIN, fh: 0.32, cw: 0.2, top: "#6f7478" });
      g.box(0.9, 0, 0.5, 1.6, 0.36, 0.5, "#c9cfd1", { fx: F.METAL, fh: 0.36, cw: 0.12, top: "#7d8589" });
      for (const x of [0.3, 1.5]) g.at(x, 5e-3, 0.88, 1.57, () => vehicle.truck(g));
      sign(g, -1.3, 0.24, 0.76, 0.6, 0.08, "#e0b43a");
    },
    // oil
    oilwell(g) {
      lot(g, 1, 1, "#97907d", 0);
      g.box(0.04, 0, 0, 0.72, 0.045, 0.2, "#6f7478");
      for (const z of [-0.07, 0.07]) {
        g.quad([-0.08, 0.04, z], [-0.05, 0.04, z], [0.02, 0.5, z * 0.4], [-0.01, 0.5, z * 0.4], "#c9462f");
        g.quad([-0.05, 0.04, z], [-0.08, 0.04, z], [-0.01, 0.5, z * 0.4], [0.02, 0.5, z * 0.4], "#a63a27");
        g.quad([0.12, 0.04, z], [0.15, 0.04, z], [0.03, 0.5, z * 0.4], [0, 0.5, z * 0.4], "#c9462f");
        g.quad([0.15, 0.04, z], [0.12, 0.04, z], [0, 0.5, z * 0.4], [0.03, 0.5, z * 0.4], "#a63a27");
      }
      g.box(0.3, 0.04, 0, 0.16, 0.14, 0.16, "#4f7f5a");
      g.cyl(-0.34, 0, 0, 0.03, 0.2, "#3a3f42", { n: 8 });
      g.rot.push({ kind: "nod", p: [0.01, 0.5, 0], nod: 0.26, sp: 1.5 });
      g.cyl(0.3, 0, 0.33, 0.1, 0.22, "#d9d5c9", { n: 12 });
      g.box(-0.2, 0, 0.36, 0.2, 0.14, 0.12, "#e6e0d0", { fx: F.METAL });
    },
    // stands in the sea: y = 0 is the waterline
    oilrig(g) {
      const Y = "#d9a92b", D = "#6f7a80", K = { keep: 1 };
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        g.cyl(x, -1.6, z, 0.11, 2.5, Y, { n: 10, keep: 1 });
        g.cyl(x, -0.06, z, 0.15, 0.12, "#8a3a28", { n: 10, keep: 1 });
      }
      for (const z of [-1, 1]) g.box(0, 0.42, z, 2, 0.05, 0.05, Y, K);
      for (const x of [-1, 1]) g.box(x, 0.42, 0, 0.05, 0.05, 2, Y, K);
      g.box(0, 0.88, 0, 2.5, 0.09, 2.5, D, { top: "#8c9296", keep: 1 });
      g.box(0, 0.97, 0, 2.52, 0.05, 2.52, Y, { top: "#8c9296", keep: 1 });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const f2 of [1, -1]) g.quad([0.1 + a * 0.28 - 0.015 * f2, 1.02, -0.15 + b * 0.28], [0.1 + a * 0.28 + 0.015 * f2, 1.02, -0.15 + b * 0.28], [0.1 + a * 0.06 + 0.015 * f2, 2.5, -0.15 + b * 0.06], [0.1 + a * 0.06 - 0.015 * f2, 2.5, -0.15 + b * 0.06], "#c9462f");
      for (const t3 of [0.2, 0.42, 0.62, 0.8]) g.box(0.1, 1.02 + 1.48 * t3, -0.15, 0.58 - t3 * 0.46, 0.02, 0.58 - t3 * 0.46, "#c9462f");
      g.box(0.1, 2.5, -0.15, 0.2, 0.05, 0.2, "#f2efe6", K);
      beacon(g, 0.1, 2.56, -0.15);
      g.box(-0.8, 1.02, 0.72, 0.75, 0.55, 0.8, "#f1efe7", { fx: F.WIN, fh: 0.18, cw: 0.14 });
      g.cyl(-0.8, 1.57, 0.78, 0.46, 0.04, "#4d6b5a", { n: 18 });
      for (const x of [-0.12, 0.12]) g.box(-0.8 + x, 1.612, 0.78, 0.05, 4e-3, 0.34, "#f4f4f0", K);
      g.box(-0.8, 1.612, 0.78, 0.2, 4e-3, 0.05, "#f4f4f0", K);
      for (const x of [0.65, 1]) g.cyl(x, 1.02, 0.85, 0.15, 0.42, "#e4e1d6", { n: 12 });
      g.box(-0.75, 1.02, -0.75, 0.7, 0.26, 0.6, "#4f7f8c", { fx: F.METAL, fh: 0.26, cw: 0.1 });
      g.box(0.95, 1.02, -0.2, 0.36, 0.2, 0.7, "#b5523a", { fx: F.METAL, fh: 0.2, cw: 0.08 });
      g.quad([1.1, 1, -1.1], [1.14, 1, -1.1], [1.74, 1.95, -1.6], [1.7, 1.95, -1.6], Y);
      g.quad([1.14, 1, -1.1], [1.1, 1, -1.1], [1.7, 1.95, -1.6], [1.74, 1.95, -1.6], Y);
      g.blob(1.73, 1.93, -1.61, 0.07, "#ffb13b", { sy: 1.8, d: 0, fx: F.LAMP });
      g.smoke.push([1.73, 2.1, -1.61, 0.5]);
    },
    refinery(g) {
      const R3 = rng(41), ST = "#cfd4d2", P3 = "#9aa2a4";
      lot(g, 4, 3, "#8d8a80", 0);
      for (const [x, z, r, h] of [[-1.5, -0.95, 0.13, 2], [-1.05, -1.05, 0.17, 1.55], [-0.55, -0.95, 0.11, 1.75], [-0.15, -1.1, 0.14, 1.2]]) {
        g.cyl(x, 0, z, r, h, ST, { n: 14 });
        g.dome(x, h, z, r, ST, { k: 4 });
        for (let t3 = 0.3; t3 < 1; t3 += 0.22) g.cyl(x, h * t3, z, r + 0.045, 0.015, "#d9a92b", { n: 12 });
      }
      beacon(g, -1.5, 2.14, -0.95);
      for (const z of [-0.5, -0.36]) g.box(-0.7, 0.4, z, 2.2, 0.035, 0.035, P3, { keep: 1 });
      for (const x of [-1.7, -1.1, -0.5, 0.1]) g.box(x, 0, -0.43, 0.03, 0.42, 0.22, "#7b8487");
      for (let i = 0; i < 5; i++) g.box(-1.6 + i * 0.42, 0.2, -0.7, 0.03, 0.03, 0.5, R3.pick([P3, "#c46a2c", "#3f8fb5"]));
      g.cyl(0.45, 0, -1.2, 0.07, 1.9, "#d8d3c7", { n: 10, s: 0.8 });
      g.cyl(0.45, 1.7, -1.2, 0.062, 0.1, "#c2452f", { n: 10 });
      g.smoke.push([0.45, 1.95, -1.2, 1.3]);
      g.cyl(0.8, 0, -1.25, 0.035, 2.1, "#8a9091", { n: 6, keep: 1 });
      g.blob(0.8, 2.12, -1.25, 0.06, "#ffb13b", { sy: 1.9, d: 0, fx: F.LAMP });
      for (const [x, z, r] of [[1.35, -0.8, 0.5], [1.4, 0.35, 0.46], [0.4, 0.2, 0.34]]) {
        g.cyl(x, 0, z, r, 0.34, "#e9e6dc", { n: 26 });
        g.lathe(x, 0.34, z, [[r, 0], [0.02, 0.06]], "#d6d2c6", { n: 26 });
        g.cyl(x, 0.2, z, r + 4e-3, 0.04, "#c46a2c", { n: 26 });
      }
      for (const x of [-1.5, -1.2]) g.dome(x, 0.16, 0.25, 0.17, "#eef0ee", { k: 6 }).cyl(x, 0, 0.25, 0.06, 0.12, P3, { n: 6 });
      g.box(-0.9, 0, 1.05, 1.5, 0.34, 0.5, "#e7e2d6", { fx: F.RIBBON, fh: 0.34, cw: 0.2 });
      g.box(-0.9, 0.34, 1.05, 1.56, 0.03, 0.56, "#54646a");
      for (const x of [0.45, 1]) g.at(x, 5e-3, 1.1, 1.57, () => vehicle.truck(g));
      sign(g, -0.9, 0.22, 1.31, 0.6, 0.09, "#ffb13b");
    },
    plastics(g) {
      lot(g, 3, 3, "#94918a", 0);
      g.box(-0.3, 0, -0.55, 2.1, 0.55, 1.4, "#dfe4e6", { fx: F.METAL, fh: 0.55, cw: 0.18, top: "#8a9499" });
      for (let i = 0; i < 4; i++) g.box(-1.05 + i * 0.5, 0.55, -0.55, 0.16, 0.12, 1.1, "#9fb4bd", { fx: F.GLASS, fh: 0.12 });
      const C3 = ["#d8402a", "#2f6d8c", "#f2c230", "#4f9f6a"];
      for (let i = 0; i < 4; i++) {
        g.cyl(1.15, 0, -1.15 + i * 0.36, 0.14, 0.95, "#f0f1ee", { n: 14 });
        g.lathe(1.15, 0.95, -1.15 + i * 0.36, [[0.14, 0], [0.03, 0.1]], C3[i], { n: 14 });
        g.cyl(1.15, 0.7, -1.15 + i * 0.36, 0.143, 0.08, C3[i], { n: 14 });
      }
      g.cyl(-1.2, 0, 0.35, 0.06, 1.1, "#c9ccc9", { n: 8 });
      g.smoke.push([-1.2, 1.15, 0.35, 0.5]);
      for (let i = 0; i < 12; i++) g.box(-1.15 + i % 4 * 0.17, Math.floor(i / 4) % 2 * 0.09, 0.72 + Math.floor(i / 8) * 0.2, 0.14, 0.08, 0.14, C3[i % 4]);
      g.box(0.5, 0, 0.65, 0.9, 0.3, 0.4, "#eceae2", { fx: F.WIN, fh: 0.3, cw: 0.18 });
      g.at(-0.1, 5e-3, 0.75, 0, () => vehicle.truck(g));
      sign(g, -0.3, 0.4, 0.16, 0.8, 0.1, "#7fd0ff");
    },
    oiltank(g) {
      lot(g, 2, 2, "#8f8b80", 0);
      for (const [x, z, r, h] of [[-0.42, -0.42, 0.46, 0.5], [0.52, -0.5, 0.36, 0.44], [0.45, 0.4, 0.36, 0.44]]) {
        g.cyl(x, 0, z, r, h, "#efece2", { n: 26 });
        g.lathe(x, h, z, [[r, 0], [0.02, 0.07]], "#d9d5c9", { n: 26 });
        g.cyl(x, h * 0.6, z, r + 4e-3, 0.05, "#3a3f42", { n: 26 });
      }
      for (const [x, w, z, d] of [[0, 1.9, -0.95, 0.03], [0, 1.9, 0.95, 0.03], [-0.95, 0.03, 0, 1.9], [0.95, 0.03, 0, 1.9]]) g.box(x, 0, z, w, 0.07, d, "#b9b4a5");
      g.box(-0.6, 0, 0.55, 0.36, 0.22, 0.3, "#e7e2d6", { fx: F.WIN, fh: 0.22 });
      g.box(-0.1, 0.08, 0.1, 0.9, 0.035, 0.035, "#9aa2a4", { keep: 1 });
    },
    oilcave(g) {
      lot(g, 2, 2, "#8a9a5e");
      g.box(-0.3, 0, -0.3, 0.8, 0.02, 0.8, "#a9a598");
      for (const [x, z] of [[-0.5, -0.5], [-0.1, -0.5], [-0.5, -0.1], [-0.1, -0.1]]) {
        g.cyl(x, 0.02, z, 0.07, 0.2, "#c46a2c", { n: 10 });
        g.cyl(x, 0.22, z, 0.045, 0.06, "#d0432f", { n: 8 });
        g.box(x + 0.1, 0.1, z, 0.2, 0.035, 0.035, "#9aa2a4");
      }
      g.box(0.58, 0, -0.3, 0.46, 0.3, 0.8, "#dcd8cc", { fx: F.METAL, fh: 0.3, cw: 0.1, top: "#6f7478" });
      g.cyl(0.58, 0.3, -0.5, 0.05, 0.22, "#9aa2a4", { n: 8 });
      g.box(0.5, 0, 0.6, 0.4, 0.22, 0.28, "#e7e2d6", { fx: F.WIN, fh: 0.22 });
      for (const [x, z] of [[-0.75, 0.7], [-0.3, 0.8], [0.05, 0.6], [0.85, 0.85], [-0.85, 0.2]]) g.tree(x, z, 0.95);
    },
    gridlink(g) {
      lot(g, 2, 2, "#9d9a90", 0);
      const py3 = (x, z, H) => {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g.quad([x + a * 0.13 - 8e-3, 0, z + b * 0.13], [x + a * 0.13 + 8e-3, 0, z + b * 0.13], [x + a * 0.025 + 8e-3, H, z + b * 0.025], [x + a * 0.025 - 8e-3, H, z + b * 0.025], "#8f9a9e");
          g.quad([x + a * 0.13 + 8e-3, 0, z + b * 0.13], [x + a * 0.13 - 8e-3, 0, z + b * 0.13], [x + a * 0.025 - 8e-3, H, z + b * 0.025], [x + a * 0.025 + 8e-3, H, z + b * 0.025], "#7c878b");
        }
        for (const t3 of [0.25, 0.5, 0.72]) g.box(x, H * t3, z, 0.27 - t3 * 0.2, 0.012, 0.27 - t3 * 0.2, "#8f9a9e");
        for (const [t3, w] of [[0.7, 0.62], [0.82, 0.5], [0.94, 0.36]]) {
          g.box(x, H * t3, z, w, 0.02, 0.025, "#8f9a9e", { keep: 1 });
          for (const s of [-1, 1]) g.cyl(x + s * w / 2, H * t3 - 0.07, z, 0.012, 0.07, "#5d7f74", { n: 5 });
        }
        beacon(g, x, H + 0.01, z);
      };
      py3(-0.45, -0.6, 1.75);
      py3(0.55, -0.6, 1.75);
      for (const x of [-0.5, 0, 0.5]) {
        g.box(x, 0, 0.15, 0.3, 0.24, 0.3, "#7d8c93", { fx: F.METAL, fh: 0.24, cw: 0.05, top: "#6a777d" });
        for (const s of [-0.08, 0, 0.08]) g.cyl(x + s, 0.24, 0.15, 0.016, 0.14, "#b0683f", { n: 6 });
      }
      g.box(0.55, 0, 0.72, 0.5, 0.22, 0.28, "#eee9dd", { fx: F.WIN });
      for (let i = 0; i < 8; i++) g.box(-0.94 + i * 0.268, 0, 0.94, 0.01, 0.16, 0.01, "#9a9d9a");
      g.box(0, 0.15, 0.94, 1.9, 8e-3, 8e-3, "#9a9d9a");
    },
    waterlink(g) {
      lot(g, 2, 1, "#a8ac9c", 0);
      g.box(-0.5, 0, -0.1, 0.65, 0.3, 0.5, "#e9ecea", { fx: F.WIN, fh: 0.3, cw: 0.2 });
      g.hip(-0.5, 0.3, -0.1, 0.65, 0.13, 0.5, "#3f7d97");
      for (const z of [-0.22, 0.04]) {
        g.box(0.35, 0.1, z, 1.1, 0.13, 0.13, "#3f8fb5", { keep: 1 });
        g.cyl(0.25, 0.23, z, 0.07, 0.03, "#d0432f", { n: 10 });
        for (const x of [0, 0.5, 0.8]) g.box(x, 0, z, 0.05, 0.12, 0.16, "#b9b6ad");
      }
      g.cyl(0.6, 0, 0.32, 0.13, 0.1, "#317a9c", { n: 14 });
      g.tree(-0.85, 0.35, 0.9);
    },
    furniture(g) {
      lot(g, 3, 2, "#9a917c", 0);
      g.box(-0.3, 0, -0.35, 2, 0.4, 0.95, "#d8c39a", { fx: F.METAL, fh: 0.4, cw: 0.2, top: "#7d7466" });
      for (const x of [-0.8, 0.2]) g.gable(x, 0.4, -0.35, 1, 0.2, 0.95, "#7d4c34", { wall: "#d8c39a", wt: 0 });
      g.cyl(1.05, 0, -0.6, 0.09, 0.95, "#c9ccc9", { n: 12 });
      g.lathe(1.05, 0.95, -0.6, [[0.17, 0], [0.17, 0.14], [0.02, 0.24]], "#b9c1c4", { n: 12 });
      g.smoke.push([1.05, 1.2, -0.6, 0.35]);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) g.box(0.95, r * 0.08, 0.28 + i * 0.09 + r * 0.045, 0.75, 0.08, 0.08, "#7a5a38", { side: "#d7b27c" });
      for (let i = 0; i < 4; i++) g.box(-1.05 + i * 0.36, 0, 0.55, 0.26, 0.05 + i % 2 * 0.06, 0.18, "#c99a5f");
      for (const x of [-0.9, -0.4, 0.1]) g.box(x, 0.01, 0.135, 0.28, 0.26, 0.012, "#5b6a5a", { fx: F.METAL });
      sign(g, -0.3, 0.33, 0.14, 0.7, 0.07, "#ffb765");
    },
    foodworks(g) {
      lot(g, 3, 3, "#a3a08f", 0);
      g.box(-0.2, 0, -0.35, 2, 0.5, 1.3, "#f1efe8", { fx: F.RIBBON, fh: 0.25, cw: 0.3, top: "#c4c8c6" });
      g.box(-0.2, 0.5, -0.35, 2.04, 0.05, 1.34, "#3f9a56");
      for (const [x, z] of [[1.1, -1], [1.1, -0.65], [1.1, -0.3]]) {
        g.cyl(x, 0, z, 0.155, 1.15, "#dfe4e5", { n: 16 });
        g.lathe(x, 1.15, z, [[0.155, 0], [0.02, 0.12]], "#b9c1c4", { n: 16 });
      }
      g.box(1.1, 1.27, -0.65, 0.07, 0.05, 0.85, "#8f9698");
      for (const x of [-0.8, -0.2, 0.4]) ac(g, x, 0.55, -0.5, 1.6);
      for (const x of [-0.85, -0.35, 0.15]) g.box(x, 0.02, 0.31, 0.28, 0.26, 0.015, "#4c575c", { fx: F.METAL });
      g.at(-0.35, 5e-3, 0.62, 0, () => vehicle.truck(g));
      g.at(0.15, 5e-3, 0.62, 0, () => vehicle.truck(g));
      parking(g, -0.3, 1.2, 1.8, 0.34, rng(4));
      g.tree(1.2, 1.15, 1.2);
      g.tree(1.2, 0.6, 1);
      g.smoke.push([0.7, 0.6, -0.8, 0.5, 1]);
      sign(g, -0.2, 0.42, 0.32, 0.7, 0.1, "#7be08d");
    },
    steel(g) {
      lot(g, 4, 3, "#77716a", 0);
      g.box(-0.75, 0, -0.65, 2.2, 0.75, 1.1, "#8e989d", { fx: F.METAL, fh: 0.75, cw: 0.25, top: "#5e666a" });
      g.box(-0.75, 0.75, -0.65, 1.7, 0.22, 0.45, "#6e787d", { fx: F.RIBBON, fh: 0.22, top: "#5e666a" });
      g.lathe(1, 0, -0.75, [[0.4, 0], [0.42, 0.35], [0.28, 0.8], [0.24, 1.35], [0.13, 1.55]], "#8a5b46", { n: 20 });
      g.cyl(1, 0.02, -0.75, 0.425, 0.07, "#ff8b2e", { n: 20, fx: F.LAMP });
      for (const y of [0.4, 0.85, 1.3]) g.cyl(1, y, -0.75, y < 0.5 ? 0.46 : 0.34, 0.03, "#b9b6ad", { n: 18 });
      g.box(1, 1.55, -0.75, 0.2, 0.22, 0.2, "#6c6f6d");
      g.quad([1.75, 0.05, 0.35], [1.87, 0.05, 0.35], [1.1, 1.6, -0.7], [0.98, 1.6, -0.7], "#8c8f8d");
      g.quad([1.87, 0.05, 0.35], [1.75, 0.05, 0.35], [0.98, 1.6, -0.7], [1.1, 1.6, -0.7], "#5c5f5d");
      for (const x of [-1.55, -0.95]) {
        g.cyl(x, 0, -1.3, 0.1, 2.1, "#b7aa9a", { n: 12, s: 0.7 });
        g.cyl(x, 1.8, -1.3, 0.08, 0.1, "#c2452f", { n: 12 });
        g.smoke.push([x, 2.14, -1.3, 1.5]);
      }
      g.smoke.push([1, 1.8, -0.75, 0.9]);
      for (const x of [1.55, 1.55]) g.cyl(x, 0, -1.15, 0.15, 0.95, "#a9b0b2", { n: 14 });
      for (const [x, z, r, c] of [[1.2, 0.95, 0.4, "#93492f"], [0.4, 1.05, 0.32, "#26231f"]]) g.lathe(x, 0, z, [[r, 0], [r * 0.52, r * 0.6], [0.01, r * 0.9]], c, { n: 11, fx: F.GRASS });
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2 + i % 2; k++) g.box(-1.5 + i * 0.42, k * 0.06, 0.65, 0.34, 0.055, 0.36, "#a3aeb3", { fx: F.METAL });
      for (const x of [-1.5, -0.9, -0.3]) g.box(x, 0.01, -0.095, 0.4, 0.42, 0.015, "#3d4549", { fx: F.METAL });
      g.box(-1.35, 0, 1.2, 0.7, 0.26, 0.3, "#e7e2d6", { fx: F.WIN });
      g.at(-0.4, 5e-3, 1.15, 1.57, () => vehicle.truck(g));
    },
    hotel(g) {
      lot(g, 2, 2, "#a9a59a", 0);
      g.box(0, 0, -0.15, 1.6, 0.34, 1.2, "#e9dcc3", { fx: F.SHOP, fh: 0.34, cw: 0.25, top: "#cfc4ae" });
      g.box(0, 0.34, -0.2, 1.45, 1.9, 0.62, "#ecdfc8", { fx: F.WIN, cw: 0.16, fh: 0.19, top: "#8f8778" });
      for (const s of [-1, 1]) g.box(s * 0.66, 0.34, -0.15, 0.2, 2.05, 0.74, "#dcc9a6", { fx: F.WIN, cw: 0.14, fh: 0.19, top: "#8f8778" });
      g.box(0, 2.24, -0.2, 1.5, 0.05, 0.68, "#b98e4e");
      g.hip(0, 2.29, -0.2, 0.9, 0.22, 0.5, "#47525b");
      sign(g, 0, 2.06, 0.12, 0.7, 0.12, "#ffcf6b");
      g.box(0, 0.24, 0.52, 0.6, 0.04, 0.24, "#b98e4e");
      for (const s of [-1, 1]) g.cyl(s * 0.26, 0, 0.6, 0.014, 0.24, "#d9b36a", { n: 6 });
      g.cyl(0, 0, 0.82, 0.13, 0.05, "#cfcabd", { n: 18, top: "#3fb6c9", tfx: F.POOL });
      for (const s of [-1, 1]) {
        g.tree(s * 0.75, 0.72, 1);
        flag(g, s * 0.4, 0.78, s > 0 ? "#b3402d" : "#2b66c9");
      }
    },
    datacentre(g) {
      lot(g, 3, 3, "#93a06e");
      for (const x of [-0.68, 0.62]) {
        g.box(x, 0, -0.35, 1.12, 0.55, 1.75, "#39434a", { fx: F.SLIT, fh: 0.14, cw: 0.3, top: "#6b7377" });
        g.box(x, 0.22, 0.53, 1, 0.035, 0.012, "#39d0ff", { fx: F.LAMP, keep: 1 });
        for (let i = 0; i < 4; i++) for (const s of [-0.26, 0.26]) {
          g.box(x + s, 0.55, -1 + i * 0.42, 0.4, 0.1, 0.32, "#c3c7c8", { top: "#8b9093" });
          g.cyl(x + s, 0.65, -1 + i * 0.42, 0.12, 0.012, "#3b4246", { n: 12 });
        }
      }
      g.box(-0.03, 0, -0.35, 0.2, 0.3, 1.2, "#a6c5d0", { fx: F.GLASS, cw: 0.1 });
      g.box(-0.7, 0, 1, 0.8, 0.28, 0.4, "#e9ecec", { fx: F.RIBBON, fh: 0.28 });
      for (const x of [0.4, 0.8, 1.2]) g.cyl(x, 0, 1, 0.15, 0.42, "#dfe4e5", { n: 14 });
      g.smoke.push([0.8, 0.45, 1, 0.5, 1]);
      g.tree(-1.3, 1.25, 1);
      g.tree(0.05, 1.3, 1);
    },
    convention(g) {
      lot(g, 4, 3, "#b7b2a5", 0);
      g.ext(rnd(3.3, 1.7, 0.5, 6), 0, 0.5, "#a6c5d0", { fx: F.GLASS, cw: 0.16, fh: 0.25, top: "#b9c2c4" });
      const n3 = 5;
      for (let i = 0; i < n3; i++) {
        const a = -1.75 + i * 3.5 / n3, b = a + 3.5 / n3, z0 = -0.98, z1 = 1, h = 0.52, t3 = 1.02 - Math.abs(i - 2) * 0.1;
        g.quad([a, h, z1], [b, h, z1], [b, t3, z0 * 0.2], [a, t3 * 0.94, z0 * 0.2], "#cdd5d6");
        g.quad([b, h, z0], [a, h, z0], [a, t3 * 0.94, z0 * 0.2], [b, t3, z0 * 0.2], "#bcc6c8");
        g.tri([b, h, z1], [b, h, z0], [b, t3, z0 * 0.2], "#aab5b8");
        g.tri([a, h, z0], [a, h, z1], [a, t3 * 0.94, z0 * 0.2], "#aab5b8");
      }
      g.box(0, 0, 0.98, 0.9, 0.3, 0.3, "#cfe2e8", { fx: F.SHOP, fh: 0.3, cw: 0.15 });
      sign(g, 0, 0.31, 1.13, 0.8, 0.1, "#7fd6ff");
      g.box(-1.7, 0, 1.2, 0.12, 0.75, 0.12, "#1f5fa8");
      sign(g, -1.7, 0.45, 1.27, 0.1, 0.25, "#ffb52e");
      for (let i = 0; i < 5; i++) flag(g, -1 + i * 0.5, 1.35, ["#c9301c", "#1f5fc4", "#ffc72c", "#1b8f5a", "#7a4a9a"][i]);
      for (const [x, z] of [[1.75, 1.25], [1.45, 1.3], [1.8, -1.25], [-1.8, -1.25], [1.8, 0], [-1.8, 0.2]]) g.tree(x, z, 1.1);
    },
    electronics(g) {
      lot(g, 3, 3, "#9aa283");
      g.ext(rnd(2.5, 1.5, 0.18, 4), 0, 0.55, "#f4f6f6", { fx: F.RIBBON, fh: 0.275, cw: 0.3, top: "#dfe3e2" });
      g.box(-0.5, 0.55, -0.1, 1.2, 0.3, 0.9, "#e3e8ea", { fx: F.RIBBON, fh: 0.3, cw: 0.3, top: "#c9ced0" });
      g.box(0.75, 0, 0.76, 0.6, 0.42, 0.22, "#86c5d6", { fx: F.GLASS, cw: 0.1 });
      for (let i = 0; i < 3; i++) g.cyl(0.55 + i * 0.28, 0.55, -0.35, 0.09, 0.22, "#c3c7c8", { n: 12 });
      for (const x of [-0.9, -0.5, -0.1]) ac(g, x, 0.85, -0.15, 1.5);
      g.flat(0.65, 0.565, 0.2, 0.9, 0.55, "#123", F.SOLAR, 8, 4);
      sign(g, -0.5, 0.36, 0.77, 0.7, 0.09, "#4fd0ff");
      for (const x of [-1.15, -0.85]) g.cyl(x, 0, -1.15, 0.12, 0.5, "#dfe4e5", { n: 14 });
      parking(g, -0.2, 1.2, 2, 0.34, rng(6));
      g.tree(1.25, 1.2, 1.1);
      g.tree(1.25, -1.2, 1.1);
      g.smoke.push([0.85, 0.8, -0.35, 0.3, 1]);
    },
    landfill(g) {
      const R3 = rng(5);
      lot(g, 3, 3, "#8a7a5c");
      for (let i = 0; i < 8; i++) g.blob(R3.r(-0.9, 0.7), 0, R3.r(-1, 0.3), R3.r(0.25, 0.5), R3.pick(["#7d6f55", "#6d6352", "#85775b"]), { sy: 0.45 });
      for (let i = 0; i < 60; i++) g.at(R3.r(-1.1, 0.9), R3.r(0.04, 0.2), R3.r(-1.1, 0.5), R3.r(0, 3), () => g.box(0, 0, 0, 0.07, 0.05, 0.06, R3.pick(["#d8d8d2", "#4f7fa3", "#b5523a", "#3f8a5a", "#e0c14a"])));
      g.box(0.85, 0, 1, 0.7, 0.26, 0.4, "#d9d3c3", { fx: F.WIN });
      g.box(-0.6, 0, 1.15, 0.3, 0.2, 0.2, "#e6b93a");
      g.smoke.push([-0.2, 0.3, -0.4, 0.35]);
      for (let i = 0; i < 9; i++) g.box(-1.4 + i * 0.35, 0, -1.43, 0.01, 0.3, 0.01, "#9a9d9a");
      g.box(0, 0.28, -1.43, 2.85, 0.01, 0.01, "#9a9d9a");
    },
    incinerator(g) {
      lot(g, 2, 2, "#9a968b", 0);
      g.box(-0.15, 0, -0.25, 1.3, 0.75, 0.9, "#e9e6dd", { fx: F.METAL, cw: 0.3, fh: 0.75, top: "#7b8183" });
      g.box(-0.15, 0.75, -0.25, 0.9, 0.25, 0.5, "#4f9479", { top: "#7b8183" });
      g.cyl(0.7, 0, -0.6, 0.12, 1.9, "#f0eee8", { n: 14, s: 0.75 });
      g.cyl(0.7, 1.5, -0.6, 0.1, 0.12, "#4f9479", { n: 14 });
      g.smoke.push([0.7, 1.93, -0.6, 0.9]);
      for (const x of [-0.6, -0.2, 0.2]) g.box(x, 0.01, 0.205, 0.25, 0.28, 0.012, "#4d5659", { fx: F.METAL });
      g.box(-0.5, 0, 0.75, 0.5, 0.2, 0.25, "#e7e2d6", { fx: F.WIN });
    },
    recycle(g) {
      lot(g, 2, 2, "#9aa283");
      g.box(-0.1, 0, -0.35, 1.6, 0.42, 0.85, "#e6ece4", { fx: F.METAL, fh: 0.42, cw: 0.3, top: "#8ca58a" });
      g.box(-0.1, 0.42, -0.35, 1.62, 0.04, 0.87, "#3f8a5a");
      for (let i = 0; i < 4; i++) g.box(-0.6 + i * 0.35, 0.01, 0.085, 0.24, 0.26, 0.012, "#3f8a5a", { fx: F.METAL });
      ["#3f7fae", "#d9a93a", "#3f8a5a", "#b5523a"].forEach((c, i) => g.box(-0.65 + i * 0.42, 0, 0.65, 0.32, 0.14, 0.22, c));
      g.flat(-0.1, 0.465, -0.35, 1.2, 0.6, "#123", F.SOLAR, 10, 4);
      g.tree(0.85, 0.8, 1);
    },
    fire(g) {
      lot(g, 2, 2, "#a7a297", 0);
      g.box(-0.15, 0, -0.25, 1.5, 0.4, 0.9, "#b3402d", { fx: F.BRICK, cw: 0.5, fh: 0.4, top: "#8f8c86" });
      g.box(-0.15, 0.4, -0.25, 1.54, 0.05, 0.94, "#efebe2");
      for (const x of [-0.65, -0.2, 0.25]) {
        g.box(x, 0.01, 0.205, 0.34, 0.3, 0.02, "#efebe2");
        g.box(x, 0.01, 0.212, 0.28, 0.26, 0.02, "#d9dcda", { fx: F.METAL });
      }
      g.box(0.72, 0, -0.45, 0.28, 1.05, 0.28, "#b3402d", { fx: F.BRICK, cw: 0.28, fh: 0.5 });
      g.box(0.72, 1.05, -0.45, 0.34, 0.05, 0.34, "#efebe2");
      g.hip(0.72, 1.1, -0.45, 0.28, 0.14, 0.28, "#5d5a58");
      flag(g, 0.75, 0.6, "#d8402a");
      g.at(-0.2, 5e-3, 0.58, 0, () => vehicle.fire(g));
      sign(g, -0.15, 0.42, 0.23, 0.7, 0.07, "#ff6a4a");
    },
    firehq(g) {
      lot(g, 3, 3, "#a7a297", 0);
      g.box(-0.2, 0, -0.5, 2.2, 0.42, 1.4, "#b3402d", { fx: F.BRICK, cw: 0.5, fh: 0.4, top: "#8f8c86" });
      g.box(-0.2, 0.42, -0.7, 1.7, 0.4, 0.9, "#e8e2d6", { fx: F.WIN, top: "#8f8c86" });
      g.box(-0.2, 0.42, -0.5, 2.24, 0.04, 1.44, "#efebe2", { open: 1 });
      for (let i = 0; i < 5; i++) g.box(-1.05 + i * 0.43, 0.01, 0.21, 0.34, 0.3, 0.02, "#d9dcda", { fx: F.METAL });
      g.box(1.15, 0, -0.8, 0.34, 1.5, 0.34, "#b3402d", { fx: F.BRICK, cw: 0.34, fh: 0.5 });
      g.hip(1.15, 1.5, -0.8, 0.34, 0.18, 0.34, "#5d5a58");
      for (const x of [-0.85, -0.2]) g.at(x, 5e-3, 0.75, 0, () => vehicle.fire(g));
      g.cyl(0.95, 6e-3, 0.95, 0.36, 0.01, "#6d7274", { n: 20 });
      g.box(0.95, 0.02, 0.95, 0.05, 4e-3, 0.3, "#fff");
      g.box(0.83, 0.02, 0.95, 0.05, 4e-3, 0.3, "#fff");
      g.box(0.89, 0.02, 0.95, 0.1, 4e-3, 0.05, "#fff");
      flag(g, -1.3, 1.1, "#d8402a");
    },
    police(g) {
      lot(g, 2, 2, "#a7a297", 0);
      g.box(0, 0, -0.3, 1.5, 0.62, 0.9, "#e8e9e8", { fx: F.WIN, cw: 0.2, fh: 0.2, top: "#8b9093" });
      g.box(0, 0.3, -0.3, 1.53, 0.06, 0.93, "#2f5d94");
      g.at(0, 0, -0.3, 0, () => parapet(g, 1.52, 0.92, 0.62, "#cfd5d8", 0));
      g.box(0, 0, 0.19, 0.4, 0.3, 0.12, "#9cb9c9", { fx: F.GLASS, cw: 0.1 });
      sign(g, 0, 0.36, 0.18, 0.5, 0.08, "#6fb1ff");
      antenna(g, 0.5, 0.62, -0.5, 0.5);
      for (const x of [-0.6, -0.3, 0.55]) g.at(x, 5e-3, 0.62, 0, () => vehicle.police(g));
      flag(g, 0.85, 0.4, "#2f5d94");
      g.tree(-0.85, 0.3, 1);
    },
    policehq(g) {
      lot(g, 3, 3, "#a7a297", 0);
      g.box(0, 0, -0.3, 2.4, 0.42, 1.8, "#dcdfde", { fx: F.RIBBON, fh: 0.21, top: "#8b9093" });
      g.box(-0.3, 0.42, -0.45, 1.4, 1.2, 1.1, "#8fb0c4", { fx: F.GLASS, cw: 0.13, fh: 0.2, top: "#8b9093" });
      g.box(-0.3, 1, -0.45, 1.43, 0.06, 1.13, "#2f5d94");
      g.cyl(-0.3, 1.62, -0.45, 0.34, 0.02, "#5d6467", { n: 18 });
      antenna(g, 0.85, 0.42, -0.8, 0.9);
      sign(g, 0, 0.3, 0.61, 0.7, 0.1, "#6fb1ff");
      for (let i = 0; i < 5; i++) g.at(-1 + i * 0.34, 5e-3, 1.05, 0, () => vehicle.police(g));
      flag(g, 1.25, 0.9, "#2f5d94");
      g.tree(1.2, 1.2, 1.2);
    },
    clinic(g) {
      lot(g, 2, 2, "#9dac7b");
      g.box(-0.1, 0, -0.25, 1.5, 0.44, 0.95, "#f4f5f2", { fx: F.WIN, cw: 0.2, fh: 0.22, top: "#b6bdbd" });
      g.box(-0.1, 0.44, -0.25, 1.54, 0.04, 0.99, "#4fa79a");
      g.box(-0.1, 0, 0.27, 0.5, 0.26, 0.18, "#b3d3d6", { fx: F.GLASS, cw: 0.12 });
      g.at(-0.1, 0.5, 0.1, 0, () => {
        sign(g, 0, 0, 0, 0.06, 0.2, "#ff4a4a");
        sign(g, 0, 0.07, 0, 0.2, 0.06, "#ff4a4a");
      });
      g.at(0.6, 5e-3, 0.65, Math.PI / 2, () => vehicle.amb(g));
      g.tree(-0.85, 0.75, 1.1);
      g.tree(0.85, -0.8, 1.2);
      g.flat(-0.1, 6e-3, 0.65, 0.4, 0.6, "#c9c2b4");
    },
    hospital(g) {
      lot(g, 3, 3, "#9dac7b");
      g.box(0, 0, -0.35, 2.5, 0.6, 1.7, "#eef1ef", { fx: F.WIN, cw: 0.18, fh: 0.2, top: "#b6bdbd" });
      g.box(-0.45, 0.6, -0.5, 1.3, 1.6, 1, "#f7f8f6", { fx: F.RIBBON, cw: 0.3, fh: 0.2, top: "#9fa7a8" });
      g.box(0.68, 0.6, -0.5, 0.7, 0.9, 1, "#f7f8f6", { fx: F.RIBBON, fh: 0.2, top: "#9fa7a8" });
      g.box(0.23, 0.6, 0.02, 0.12, 1.75, 0.06, "#4fa79a");
      g.cyl(-0.45, 2.2, -0.5, 0.4, 0.025, "#4c5a5e", { n: 20 });
      g.box(-0.55, 2.227, -0.5, 0.05, 4e-3, 0.3, "#fff");
      g.box(-0.35, 2.227, -0.5, 0.05, 4e-3, 0.3, "#fff");
      g.box(-0.45, 2.227, -0.5, 0.16, 4e-3, 0.05, "#fff");
      g.at(-0.45, 1.7, 0.03, 0, () => {
        sign(g, 0, 0, 0, 0.1, 0.36, "#ff4a4a");
        sign(g, 0, 0.13, 0, 0.36, 0.1, "#ff4a4a");
      });
      g.box(0, 0.24, 0.68, 0.9, 0.03, 0.45, "#4fa79a");
      for (const x of [-0.4, 0.4]) g.cyl(x, 0, 0.85, 0.02, 0.24, "#dfe3e2", { n: 6 });
      g.at(0, 5e-3, 0.75, Math.PI / 2, () => vehicle.amb(g));
      parking(g, 0.6, 1.25, 1.5, 0.34, rng(8));
      for (const x of [-1.25, -0.9, -0.5]) g.tree(x, 1.25, 1.2);
    },
    school(g) {
      lot(g, 2, 2);
      g.box(-0.1, 0, -0.35, 1.6, 0.42, 0.6, "#d88f55", { fx: F.WIN, cw: 0.2, fh: 0.21 });
      g.hip(-0.1, 0.42, -0.35, 1.6, 0.22, 0.6, "#70463a");
      g.box(-0.1, 0, 0, 0.4, 0.52, 0.2, "#efe3c8", { fx: F.WIN, cw: 0.2 });
      g.at(-0.1, 0, 0, Math.PI / 2, () => g.gable(0, 0.52, 0, 0.22, 0.16, 0.4, "#70463a", { wall: "#efe3c8", wt: 0 }));
      g.box(-0.1, 0.64, 0, 0.12, 0.18, 0.12, "#f5f1e6");
      g.hip(-0.1, 0.82, 0, 0.12, 0.12, 0.12, "#70463a");
      g.flat(0.5, 6e-3, 0.55, 0.7, 0.6, "#b5654a");
      g.box(0.5, 0.01, 0.55, 0.5, 4e-3, 0.01, "#fff");
      for (const s of [-1, 1]) {
        g.cyl(0.5 + s * 0.3, 0, 0.55, 0.01, 0.22, "#d8dcdc", { n: 5 });
        g.box(0.5 + s * 0.27, 0.2, 0.55, 0.01, 0.09, 0.12, "#fff");
      }
      g.box(-0.5, 0, 0.55, 0.05, 0.16, 0.05, "#3f7fae");
      g.box(-0.4, 0.1, 0.55, 0.2, 0.02, 0.06, "#e0b43a");
      bench(g, -0.6, 0.8);
      flag(g, 0.25, 0.15, "#e0b43a");
      g.tree(-0.85, 0.8, 1.2);
      g.tree(0.85, -0.8, 1.3);
      hedge(g, -0.35, 0.94, 1.1, 0.04);
    },
    high(g) {
      lot(g, 3, 3);
      g.box(-0.35, 0, -0.9, 2.1, 0.62, 0.7, "#c96f4a", { fx: F.WIN, cw: 0.18, fh: 0.2, top: "#938d84" });
      g.box(0.95, 0, -0.45, 0.7, 0.62, 1.6, "#c96f4a", { fx: F.WIN, cw: 0.18, fh: 0.2, top: "#938d84" });
      g.box(-0.35, 0.62, -0.9, 2.14, 0.04, 0.74, "#f0eadb");
      g.box(0.95, 0.62, -0.45, 0.74, 0.04, 1.64, "#f0eadb");
      g.box(0.45, 0, -0.45, 0.34, 0.8, 0.34, "#b8d3dc", { fx: F.GLASS, cw: 0.12 });
      g.box(-0.5, 8e-3, 0.55, 1.7, 4e-3, 1, "#6f9a45", { top: "#6f9a45", tfx: F.GRASS });
      g.at(-0.5, 0, 0.55, 0, () => {
        g.ext(rnd(1.75, 1.15, 0.5, 6), 4e-3, 6e-3, "#b5523a");
        g.ext(rnd(1.45, 0.85, 0.38, 6), 0.01, 6e-3, "#6f9a45", { tfx: F.GRASS });
        g.box(0, 0.016, 0, 0.01, 3e-3, 0.8, "#fff");
      });
      for (let i = 0; i < 3; i++) g.box(-0.5, i * 0.05, 1.22 + i * 0.05, 1.2, 0.05, 0.06, "#c9ccc9");
      g.tree(1.2, 1.1, 1.3);
      g.tree(0.8, 1.2, 1.1);
      g.tree(1.25, 0.7, 1.1);
    },
    university(g) {
      lot(g, 4, 4);
      g.box(0, 0, -1.1, 2.6, 0.7, 0.8, "#e6dcc4", { fx: F.WIN, cw: 0.2, fh: 0.23, top: "#8f8c86" });
      g.hip(0, 0.7, -1.1, 2.6, 0.22, 0.8, "#5d6b62");
      for (let i = 0; i < 6; i++) g.cyl(-0.5 + i * 0.2, 0, -0.5, 0.032, 0.6, "#f6f1e4", { n: 10 });
      g.box(0, 0.6, -0.58, 1.2, 0.06, 0.3, "#f6f1e4");
      g.at(0, 0, -0.58, 0, () => g.at(0, 0, 0, Math.PI / 2, () => g.gable(0, 0.66, 0, 0.28, 0.2, 1.2, "#5d6b62", { wall: "#f6f1e4", wt: 0 })));
      for (let i = 0; i < 3; i++) g.box(0, 0, -0.4 + i * 0.06, 1.3, 0.09 - i * 0.03, 0.06, "#e8e1d0");
      g.cyl(0, 0.86, -1.1, 0.34, 0.3, "#f3ecdc", { n: 20, fx: F.SLIT, cw: 0.12, fh: 0.3 });
      g.dome(0, 1.16, -1.1, 0.36, "#4f8a78", { k: 7 });
      g.cyl(0, 1.5, -1.1, 0.04, 0.16, "#f3ecdc", { n: 8 });
      for (const s of [-1, 1]) {
        g.box(s * 1.5, 0, 0.3, 0.65, 0.62, 1.9, "#c08058", { fx: F.WIN, cw: 0.19, fh: 0.2 });
        g.at(s * 1.5, 0, 0.3, Math.PI / 2, () => g.hip(0, 0.62, 0, 1.9, 0.22, 0.65, "#5d6b62"));
      }
      g.flat(0, 7e-3, 0.6, 0.16, 2.4, "#cfc6b2");
      g.flat(0, 8e-3, 0.6, 1.9, 0.16, "#cfc6b2");
      g.cyl(0, 0, 0.6, 0.26, 0.06, "#d9d3c4", { n: 20, top: "#3fb6c9", tfx: F.POOL });
      g.cyl(0, 0.05, 0.6, 0.04, 0.16, "#d9d3c4", { n: 8 });
      for (const [x, z] of [[-0.6, 0], [0.6, 0], [-0.6, 1.2], [0.6, 1.2], [-0.5, 1.7], [0.5, 1.7]]) g.tree(x, z, 1.4);
      for (const x of [-0.25, 0.25]) bench(g, x, 1.05);
    },
    library(g) {
      lot(g, 2, 1, "#a9b08a");
      g.box(0, 0, -0.1, 1.6, 0.5, 0.62, "#efe8d8", { fx: F.SLIT, cw: 0.16, fh: 0.5, top: "#8f8c86" });
      g.box(0, 0.5, -0.1, 1.68, 0.06, 0.7, "#d9cfba");
      for (let i = 0; i < 6; i++) g.cyl(-0.5 + i * 0.2, 0, 0.28, 0.026, 0.46, "#fbf7ec", { n: 8 });
      g.box(0, 0.45, 0.26, 1.2, 0.06, 0.12, "#fbf7ec");
      g.box(0, 0, 0.38, 1.3, 0.03, 0.12, "#d9cfba");
      g.tree(0.88, 0.35, 0.9);
      g.tree(-0.88, 0.35, 0.9);
    },
    park1(g) {
      lot(g, 1, 1, "#6f9a45");
      g.flat(0, 6e-3, 0, 0.12, 0.96, "#cdbf9f");
      g.flat(0, 7e-3, 0, 0.96, 0.12, "#cdbf9f");
      g.cyl(0, 0, 0, 0.13, 0.05, "#d9d3c4", { n: 16, top: "#3fb6c9", tfx: F.POOL });
      g.cyl(0, 0.04, 0, 0.03, 0.1, "#d9d3c4", { n: 8 });
      for (const [x, z] of [[-0.32, -0.32], [0.32, -0.3], [-0.3, 0.32], [0.33, 0.33]]) g.tree(x, z, 1.3);
      bench(g, 0.16, 0.22);
      lamp(g, -0.12, 0.2);
    },
    play(g) {
      lot(g, 1, 1, "#7aa04f");
      g.ext(rnd(0.8, 0.7, 0.2, 4), 5e-3, 6e-3, "#e0b478");
      g.box(-0.18, 0, -0.1, 0.16, 0.02, 0.16, "#d8402a");
      for (const [x, z] of [[-0.25, -0.17], [-0.11, -0.17], [-0.25, -0.03], [-0.11, -0.03]]) g.box(x, 0, z, 0.012, 0.28, 0.012, "#3f7fae");
      g.hip(-0.18, 0.28, -0.1, 0.14, 0.1, 0.14, "#e0b43a");
      g.quad([-0.1, 0.16, -0.16], [-0.1, 0.16, -0.04], [0.14, 0.02, -0.04], [0.14, 0.02, -0.16], "#e0b43a");
      g.box(-0.18, 0.15, -0.1, 0.15, 0.012, 0.15, "#3f7fae");
      for (const x of [0, 0.3]) g.box(x, 0, 0.18, 0.012, 0.2, 0.012, "#d8402a");
      g.box(0.15, 0.2, 0.18, 0.31, 0.012, 0.012, "#d8402a");
      for (const x of [0.08, 0.22]) {
        g.box(x, 0.05, 0.18, 0.05, 0.01, 0.04, "#333");
        g.box(x, 0.05, 0.18, 4e-3, 0.15, 4e-3, "#666");
      }
      g.tree(-0.36, 0.36, 1.2);
      g.tree(0.38, -0.36, 1.2);
      bench(g, -0.1, 0.38);
    },
    plaza(g) {
      lot(g, 1, 1, "#cfc8b8", 0);
      g.cyl(0, 0, 0, 0.2, 0.035, "#b9b09c", { n: 20 });
      g.cyl(0, 0.035, 0, 0.06, 0.16, "#d9d3c4", { n: 8 });
      g.lathe(0, 0.19, 0, [[0.04, 0], [0.07, 0.1], [0.03, 0.2], [0.05, 0.27], [0.01, 0.32]], "#4f8a78", { n: 10, fx: F.CHROME });
      for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        g.box(x, 0, z, 0.14, 0.05, 0.14, "#b9b09c", { top: "#5a7d3a", tfx: F.GRASS });
        g.tree(x, z, 0.9, 0.04);
      }
      bench(g, 0, 0.36);
      bench(g, 0, -0.36, 3.14);
      lamp(g, 0.36, 0);
      lamp(g, -0.36, 0);
    },
    park2(g) {
      lot(g, 2, 2, "#6f9a45");
      g.ext([[-0.7, 0.5], [-0.3, 0.68], [0.1, 0.6], [0.3, 0.3], [0.15, 0], [-0.2, -0.1], [-0.6, 0.05], [-0.8, 0.25]], 2e-3, 8e-3, "#c9bfa5", {});
      g.at(-0.26, 4e-3, 0.29, 0, () => g.ext([[-0.4, 0.18], [-0.04, 0.33], [0.3, 0.26], [0.46, 0], [0.34, -0.24], [0.04, -0.32], [-0.3, -0.2], [-0.46, -0.02]], 0, 0.01, "#3fb6c9", { tfx: F.POOL }));
      g.flat(0.6, 6e-3, 0, 0.12, 1.95, "#cdbf9f");
      g.flat(0, 7e-3, -0.45, 1.95, 0.12, "#cdbf9f");
      g.cyl(0.15, 0, -0.72, 0.17, 0.03, "#d9d3c4", { n: 8 });
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.28;
        g.cyl(0.15 + Math.cos(a) * 0.14, 0, -0.72 + Math.sin(a) * 0.14, 0.01, 0.22, "#f5f1e6", { n: 5 });
      }
      g.cyl(0.15, 0.22, -0.72, 0.19, 0.13, "#8c4a37", { n: 8, s: 0.05, smooth: 0 });
      for (const [x, z, s] of [[-0.8, -0.8, 1.7], [-0.45, -0.75, 1.4], [-0.85, -0.2, 1.3], [0.85, 0.8, 1.6], [0.85, -0.2, 1.4], [0.85, -0.8, 1.7], [-0.85, 0.85, 1.5], [0.3, 0.8, 1.3], [0.35, -0.2, 1.1]]) g.tree(x, z, s);
      bench(g, 0.45, 0.3, -1.57);
      bench(g, 0.45, 0.6, -1.57);
      lamp(g, 0.7, 0.2);
      lamp(g, -0.5, -0.36);
    },
    sports(g) {
      lot(g, 2, 2, "#7aa04f");
      g.flat(-0.35, 6e-3, 0, 1.1, 1.8, "#5d8f3c", F.GRASS);
      for (const z of [-0.85, 0, 0.85]) g.box(-0.35, 7e-3, z, 1.02, 3e-3, 0.012, "#fff");
      for (const x of [-0.86, 0.16]) g.box(x, 7e-3, 0, 0.012, 3e-3, 1.7, "#fff");
      for (const s of [-1, 1]) g.box(-0.35, 0, s * 0.87, 0.3, 0.1, 0.01, "#f4f5f2");
      for (const z of [-0.45, 0.45]) {
        g.flat(0.62, 6e-3, z, 0.6, 0.8, "#3f7fae");
        g.box(0.62, 7e-3, z, 0.5, 3e-3, 0.01, "#fff");
        g.box(0.62, 0.01, z, 0.55, 0.04, 6e-3, "#e8ecec");
      }
      for (const [x, z] of [[-0.95, -0.95], [0.25, -0.95], [-0.95, 0.95], [0.25, 0.95]]) {
        g.cyl(x, 0, z, 0.012, 0.75, "#c9cdca", { n: 5 });
        g.box(x, 0.75, z, 0.12, 0.05, 0.03, "#fff2d0", { fx: F.LAMP });
      }
    },
    garden(g) {
      lot(g, 3, 3, "#6f9a45");
      g.box(0, 0, -0.75, 1.5, 0.28, 0.6, "#bfe0dc", { fx: F.GLASS, cw: 0.1, fh: 0.14, open: 1 });
      g.at(0, 0.28, -0.75, 0, () => {
        const n3 = 8;
        for (let i = 0; i < n3; i++) {
          const a = i / n3 * Math.PI, b = (i + 1) / n3 * Math.PI;
          g.quad([-0.75, Math.sin(a) * 0.34, Math.cos(a) * 0.3], [0.75, Math.sin(a) * 0.34, Math.cos(a) * 0.3], [0.75, Math.sin(b) * 0.34, Math.cos(b) * 0.3], [-0.75, Math.sin(b) * 0.34, Math.cos(b) * 0.3], "#bfe0dc", F.GLASS, 14, 1);
          for (const s of [1, -1]) s > 0 ? g.tri([0.75, 0, 0], [0.75, Math.sin(b) * 0.34, Math.cos(b) * 0.3], [0.75, Math.sin(a) * 0.34, Math.cos(a) * 0.3], "#e9f2ef") : g.tri([-0.75, 0, 0], [-0.75, Math.sin(a) * 0.34, Math.cos(a) * 0.3], [-0.75, Math.sin(b) * 0.34, Math.cos(b) * 0.3], "#e9f2ef");
        }
      });
      g.dome(0, 0.2, -0.75, 0.42, "#cfe8e4", { k: 7, fx: F.CHROME, h: 0.62 });
      const C3 = ["#d8485a", "#e8b53a", "#b65fb0", "#f2f0ea", "#e8793a"];
      for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) g.box(-1.05 + i * 0.35, 0, 0.05 + r * 0.3, 0.27, 0.05, 0.14, C3[(r + i) % 5], { fx: F.GRASS, tfx: F.GRASS });
      g.flat(0, 6e-3, 0.5, 0.14, 1.9, "#cdbf9f");
      for (const [x, z] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, -0.5], [1.25, -0.5], [-1.3, 1.3], [1.3, 1.3]]) g.tree(x, z, 1.7);
    },
    bus(g) {
      lot(g, 2, 2, "#a3a099", 0);
      g.box(0, 0, -0.65, 1.6, 0.34, 0.42, "#eef0ee", { fx: F.SHOP, cw: 0.25, fh: 0.34, top: "#8b9093" });
      sign(g, 0, 0.36, -0.43, 0.5, 0.08, "#ffb52e");
      for (const z of [-0.05, 0.5]) {
        g.box(0, 0.3, z, 1.5, 0.03, 0.28, "#d9a93a");
        for (const x of [-0.65, 0, 0.65]) g.cyl(x, 0, z, 0.014, 0.3, "#5d6467", { n: 6 });
      }
      g.at(-0.35, 5e-3, 0.22, Math.PI / 2, () => vehicle.bus(g));
      g.at(0.45, 5e-3, 0.75, Math.PI / 2, () => vehicle.bus(g));
    },
    metro(g) {
      lot(g, 1, 1, "#c4beb0", 0);
      g.box(0, 0, -0.2, 0.6, 0.28, 0.4, "#bcd6de", { fx: F.GLASS, cw: 0.12, fh: 0.28, open: 1 });
      g.box(0, 0.28, -0.16, 0.74, 0.04, 0.56, "#e8e9e6");
      g.box(0, 2e-3, 0.1, 0.34, 4e-3, 0.3, "#20262a");
      g.cyl(0.36, 0, 0.34, 0.014, 0.5, "#5d6467", { n: 6 });
      sign(g, 0.36, 0.5, 0.34, 0.17, 0.13, "#3fa0ff");
      g.tree(-0.36, 0.34, 0.9);
      bench(g, -0.1, 0.42);
    },
    // the platform along the back (-z), where the track runs; the street in front (+z)
    station(g) {
      lot(g, 4, 2, "#b8b2a4", 0);
      g.box(0, 0, -0.68, 3.94, 0.09, 0.62, "#c9c3b4", { top: "#cfc9ba" });
      g.box(0, 0.09, -0.97, 3.94, 3e-3, 0.04, "#f2c230");
      for (let i = 0; i < 7; i++) g.box(-1.65 + i * 0.55, 0.09, -0.62, 0.035, 0.36, 0.035, "#4e5a60", { keep: 1 });
      g.box(0, 0.45, -0.7, 3.7, 0.035, 0.5, "#6f8f97", { top: "#d9dcd8" });
      g.box(0, 0.45, -0.94, 3.7, 0.07, 0.02, "#2f6d8c");
      for (const x of [-1.2, -0.2, 0.8]) bench(g, x, -0.55);
      for (const x of [-1.45, 0.3, 1.5]) sign(g, x, 0.32, -0.9, 0.22, 0.06, "#ffffff");
      g.box(0, 0, 0.1, 1.6, 0.5, 0.75, "#d9c7a6", { fx: F.SHOP, cw: 0.18, fh: 0.5 });
      g.gable(0, 0.5, 0.1, 1.7, 0.24, 0.85, "#8c4a3a", { wall: "#d9c7a6" });
      g.box(0, 0.5, 0.49, 0.26, 0.26, 0.04, "#d9c7a6");
      g.box(0, 0.56, 0.515, 0.15, 0.15, 0.01, "#f4f1e8");
      g.box(0, 0.63, 0.522, 0.01, 0.06, 4e-3, "#26313a");
      for (const s of [-1, 1]) g.box(s * 1.35, 0, 0.15, 0.9, 0.3, 0.55, "#e7dcc6", { fx: F.WIN, cw: 0.15, fh: 0.3, top: "#8c4a3a" });
      sign(g, 0, 0.42, 0.49, 0.7, 0.08, "#2f6d8c");
      g.box(0, 2e-3, 0.75, 1.2, 4e-3, 0.4, "#9c978b");
      for (const x of [-1.7, 1.7]) g.tree(x, 0.75, 0.9);
    },
    airport(g) {
      lot(g, 7, 4, "#8fa262");
      g.box(0, 2e-3, 1.2, 6.8, 6e-3, 0.7, "#45484a");
      for (let i = 0; i < 12; i++) g.box(-3.05 + i * 0.55, 9e-3, 1.2, 0.28, 3e-3, 0.03, "#f2f0ea");
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.box(s * 3.25, 9e-3, 1 + i * 0.1, 0.2, 3e-3, 0.04, "#f2f0ea");
      g.box(0, 2e-3, 0.1, 5.6, 6e-3, 1.1, "#6d7072");
      g.box(-0.3, 0, -0.95, 3.8, 0.42, 0.7, "#b9d2db", { fx: F.GLASS, cw: 0.2, fh: 0.21, top: "#c9cdca" });
      g.at(-0.3, 0.42, -0.95, 0, () => {
        for (let i = 0; i < 5; i++) g.box(-1.52 + i * 0.76, 0, 0, 0.7, 0.09, 0.86, "#eef0ee", { s: 0.86 });
      });
      g.cyl(2.35, 0, -0.95, 0.13, 1.15, "#e8e5dc", { n: 14 });
      g.cyl(2.35, 1.15, -0.95, 0.18, 0.2, "#9cbccb", { n: 14, fx: F.GLASS, cw: 0.1, fh: 0.2 });
      g.cyl(2.35, 1.35, -0.95, 0.22, 0.04, "#e8e5dc", { n: 14 });
      antenna(g, 2.35, 1.39, -0.95, 0.25);
      for (const x of [-1.6, -0.3, 1]) {
        g.box(x, 0.12, -0.4, 0.08, 0.08, 0.5, "#c9cdca");
        g.at(x + 0.2, 0.01, 0.12, Math.PI, () => vehicle.plane(g, 0.62));
      }
      parking(g, 0, -1.6, 4.6, 0.36, rng(12));
      for (let i = 0; i < 10; i++) {
        g.box(-3.3 + i * 0.73, 0, 0.82, 0.02, 0.03, 0.02, "#ffd9a0", { fx: F.LAMP, tfx: F.LAMP });
        g.box(-3.3 + i * 0.73, 0, 1.58, 0.02, 0.03, 0.02, "#ffd9a0", { fx: F.LAMP, tfx: F.LAMP });
      }
    },
    cityhall(g) {
      lot(g, 3, 3, "#86a05f");
      g.box(0, 0, -0.4, 2.4, 0.62, 1.1, "#efe6d2", { fx: F.WIN, cw: 0.2, fh: 0.31, top: "#7f8f88" });
      g.box(0, 0.62, -0.4, 2.46, 0.06, 1.16, "#d9cfb8");
      g.hip(0, 0.68, -0.4, 2.3, 0.2, 1, "#4f7d70");
      for (let i = 0; i < 8; i++) g.cyl(-0.56 + i * 0.16, 0.06, 0.34, 0.028, 0.56, "#fbf6ea", { n: 10 });
      g.box(0, 0.6, 0.28, 1.3, 0.07, 0.3, "#fbf6ea");
      for (let i = 0; i < 4; i++) g.box(0, 0, 0.55 + i * 0.06, 1.5, 0.08 - i * 0.02, 0.06, "#ded5c1");
      g.box(0, 0.68, -0.4, 0.44, 0.9, 0.44, "#efe6d2", { fx: F.SLIT, cw: 0.15, fh: 0.3 });
      g.box(0, 1.58, -0.4, 0.52, 0.05, 0.52, "#d9cfb8");
      g.box(0, 1.63, -0.4, 0.36, 0.26, 0.36, "#efe6d2");
      for (const r of [0, 1.5708, 3.1416, 4.7124]) g.at(0, 1.7, -0.4, r, () => sign(g, 0, 0, 0.18, 0.16, 0.16, "#fff3d6"));
      g.lathe(0, 1.89, -0.4, [[0.25, 0], [0.2, 0.16], [0.07, 0.34], [0.02, 0.62]], "#4f7d70", { n: 12 });
      flag(g, -1.2, 1.1, "#e0b43a");
      flag(g, 1.2, 1.1, "#e0b43a");
      g.flat(0, 6e-3, 1.1, 0.5, 0.75, "#cfc6b2");
      for (const x of [-1, -0.6, 0.6, 1]) g.tree(x, 1.25, 1.2);
    },
    museum(g) {
      lot(g, 3, 3, "#bdb7a8", 0);
      g.ext([[-1.2, 0.7], [-0.2, 0.9], [0.9, 0.6], [1.25, -0.3], [0.7, -1.15], [-0.6, -1.2], [-1.3, -0.5]], 0, 0.5, "#f1eee6", { fx: F.RIBBON, cw: 0.4, fh: 0.5, s: 0.94 });
      g.ext([[-0.9, 0.3], [0.1, 0.6], [0.8, 0], [0.4, -0.8], [-0.6, -0.8]], 0.5, 0.55, "#d9c7a8", { s: 0.7, fx: F.GLASS, cw: 0.16, fh: 0.18 });
      g.ext([[-0.4, 0.1], [0.3, 0.2], [0.35, -0.4], [-0.3, -0.45]], 1.05, 0.5, "#c9b48e", { s: 0.35, fx: F.CHROME, tfx: F.CHROME });
      g.lathe(-1.05, 0, 1.15, [[0.12, 0], [0.05, 0.12], [0.16, 0.3], [0.04, 0.5], [0.09, 0.6], [0.01, 0.7]], "#d8402a", { n: 14, fx: F.CHROME });
      g.flat(0.6, 6e-3, 1.15, 1.2, 0.4, "#3fb6c9", F.POOL);
      g.tree(1.3, 0.8, 1.1);
    },
    wheel(g) {
      lot(g, 2, 2, "#cfc3a8", 0);
      for (const z of [-0.16, 0.16]) for (const s of [-1, 1]) g.quad([s * 0.55 - 0.03, 0, z], [s * 0.55 + 0.03, 0, z], [0.02, 1.15, z], [-0.02, 1.15, z], "#f0f1ee").quad([s * 0.55 + 0.03, 0, z], [s * 0.55 - 0.03, 0, z], [-0.02, 1.15, z], [0.02, 1.15, z], "#f0f1ee");
      g.box(0, 1.1, 0, 0.09, 0.09, 0.38, "#d8402a");
      g.box(0, 0, 0, 0.7, 0.05, 0.5, "#a5543f");
      g.box(-0.7, 0, 0.7, 0.3, 0.22, 0.22, "#e8e2d2", { fx: F.SHOP, cw: 0.3 });
      g.hip(-0.7, 0.22, 0.7, 0.3, 0.12, 0.22, "#d8402a");
      g.hip(0.65, 0.2, 0.7, 0.26, 0.14, 0.26, "#2fa79a");
      g.box(0.65, 0, 0.7, 0.22, 0.2, 0.22, "#e8e2d2", { fx: F.SHOP, cw: 0.22 });
      for (const x of [-0.3, 0.3]) lamp(g, x, 0.8);
      g.rot.push({ kind: "wheel", p: [0, 1.15, 0], axis: "z", sp: 0.22 });
      g.top = 2.2;
    },
    stadium(g) {
      lot(g, 4, 4, "#a8a397", 0);
      const n3 = 36;
      for (let i = 0; i < n3; i++) {
        const a = -i / n3 * 6.2832, b = -(i + 1) / n3 * 6.2832, P3 = (t3, r, y) => [Math.cos(t3) * r * 1, y, Math.sin(t3) * r * 0.84];
        const c = i % 3 ? "#3f7fae" : "#e9ecea";
        g.quad(P3(b, 1.12, 0.06), P3(a, 1.12, 0.06), P3(a, 1.62, 0.55), P3(b, 1.62, 0.55), c);
        g.quad(P3(a, 1.84, 0), P3(b, 1.84, 0), P3(b, 1.9, 0.62), P3(a, 1.9, 0.62), "#eceeeb", F.RIBBON, 1, 3, 0, i);
        g.quad(P3(a, 1.94, 0.74), P3(b, 1.94, 0.74), P3(b, 1.36, 0.86), P3(a, 1.36, 0.86), "#f6f7f5");
        g.quad(P3(b, 1.94, 0.72), P3(a, 1.94, 0.72), P3(a, 1.36, 0.84), P3(b, 1.36, 0.84), "#c9cdca");
        if (i % 3 === 0) g.quad(P3(a, 1.9, 0), P3(a - 0.03, 1.9, 0), P3(a - 0.03, 1.95, 0.76), P3(a, 1.95, 0.76), "#8b9093");
        if (i % 9 === 4) {
          const q = P3(a, 1.4, 0.86);
          g.box(q[0], q[1], q[2], 0.22, 0.08, 0.08, "#fff6dc", { fx: F.LAMP });
        }
      }
      g.ext(rnd(2.1, 1.7, 0.6, 6), 3e-3, 0.01, "#7aa04f", { tfx: F.GRASS });
      g.box(0, 0.014, 0, 1.5, 4e-3, 0.95, "#5d9a3c", { top: "#5d9a3c", tfx: F.GRASS });
      g.box(0, 0.02, 0, 0.012, 3e-3, 0.95, "#fff");
      for (const s of [-1, 1]) {
        g.box(0, 0.02, s * 0.47, 1.5, 3e-3, 0.012, "#fff");
        g.box(s * 0.75, 0.02, 0, 0.012, 3e-3, 0.95, "#fff");
      }
      g.cyl(0, 0.019, 0, 0.14, 3e-3, "#8fc06a", { n: 16 });
      g.top = 0.9;
    },
    spire(g) {
      lot(g, 2, 2, "#b9b3a4", 0);
      for (let i = 0; i < 3; i++) g.at(0, 0, 0, i * 2.094, () => {
        g.quad([-0.12, 0, 0.62], [0.12, 0, 0.62], [0.03, 2.4, 0.1], [-0.03, 2.4, 0.1], "#e8ebea");
        g.quad([0.12, 0, 0.62], [0.12, 0, 0.44], [0.03, 2.4, 0.05], [0.03, 2.4, 0.1], "#cfd4d4");
        g.quad([-0.12, 0, 0.44], [-0.12, 0, 0.62], [-0.03, 2.4, 0.1], [-0.03, 2.4, 0.05], "#cfd4d4");
      });
      g.cyl(0, 0, 0, 0.1, 2.8, "#dfe3e3", { n: 12 });
      g.lathe(0, 2.5, 0, [[0.1, 0], [0.44, 0.2], [0.46, 0.26]], "#c9d1d3", { n: 24 });
      g.cyl(0, 2.76, 0, 0.44, 0.16, "#8fb6c9", { n: 24, fx: F.GLASS, cw: 0.12, fh: 0.16 });
      g.lathe(0, 2.92, 0, [[0.46, 0], [0.3, 0.12], [0.08, 0.2]], "#e8ebea", { n: 24 });
      g.cyl(0, 3.1, 0, 0.05, 1.3, "#e8ebea", { n: 8, s: 0.2 });
      beacon(g, 0, 4.4, 0);
      for (const [x, z] of [[-0.8, 0.8], [0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) g.tree(x, z, 1.2);
    },
    arcology(g) {
      lot(g, 4, 4, "#86a05f");
      const n3 = 7;
      let s = 1.75, y = 0;
      for (let i = 0; i < n3; i++) {
        const h = 0.62, k = 0.86;
        g.ext(rnd(s * 2, s * 2, s * 0.5, 5).map((p) => [p[0], p[1]]), y, h, "#a9cdd6", { fx: F.GLASS, cw: 0.16, fh: 0.2, s: 0.95, top: "#6f9a45", tfx: F.GRASS });
        y += h;
        for (let j = 0; j < 10 - i; j++) {
          const a = j / (10 - i) * 6.283 + i;
          g.tree(Math.cos(a) * s * 0.86, Math.sin(a) * s * 0.86, 0.9, y);
        }
        s *= k * (i > 3 ? 0.82 : 1);
      }
      g.lathe(0, y, 0, [[s * 0.7, 0], [s * 0.5, 0.5], [0.02, 1.6]], "#e6eeee", { n: 18, fx: F.CHROME });
      beacon(g, 0, y + 1.6, 0);
      for (const [x, z] of [[-1.85, 1.85], [1.85, 1.85], [1.85, -1.85], [-1.85, -1.85]]) g.tree(x, z, 1.5);
    }
  };
  var wheels = (g, w, zs, r = 0.028) => {
    for (const z of zs) for (const s of [-1, 1]) g.disc(s * w, r, z, r, 0.02, s);
  };
  function carBox(g, col, t3, k = 1, w = 1) {
    g.box(0, 0.018, 0, 0.112 * w, 0.045 * k, 0.268, col, { fx: F.PAINT, t: t3, tt: t3 });
    g.box(0, 0.06 * k, -0.02, 0.1 * w, 0.038 * k, 0.14, "#141a20", { fx: F.DARK, s: 0.84, top: col, tfx: F.PAINT, tt: t3 });
  }
  function carBody(g, col, o = {}) {
    const t3 = o.t, k = o.k || 1, w = o.w || 1, Y = (y) => y * k, P3 = { fx: F.PAINT, t: t3 }, b = o.back ?? 0;
    if (g.lod > 1 || g.lod && !g.veh) return carBox(g, col, t3, k, w);
    g.side([[-0.132, 0.02, 0.05 * w], [-0.137, Y(0.04), 0.055 * w], [-0.131, Y(0.06), 0.055 * w], [-0.07, Y(0.0645), 0.058 * w], [0.05, Y(0.063), 0.058 * w], [0.112, Y(0.0555), 0.055 * w], [0.133, Y(0.043), 0.051 * w], [0.133, 0.02, 0.048 * w]], col, P3);
    g.side([[-0.092 - b, Y(0.062), 0.053 * w], [-0.06 - b, Y(0.093), 0.0445 * w], [0.01, Y(0.0955), 0.0445 * w], [0.062, Y(0.0615), 0.053 * w]], "#141a20", { fx: F.DARK });
    g.side([[-0.064 - b, Y(0.0925), 0.0455 * w], [-0.055 - b, Y(0.0985), 0.043 * w], [4e-3, Y(0.1005), 0.043 * w], [0.016, Y(0.0945), 0.0455 * w]], col, P3);
    for (const s of [-1, 1]) {
      g.side([[-0.027, Y(0.063), 2e-3], [-0.027, Y(0.0945), 2e-3], [-0.02, Y(0.0945), 2e-3], [-0.02, Y(0.063), 2e-3]], col, { ...P3, x: s * 0.0495 * w });
      g.box(s * 0.062 * w, Y(0.063), 0.042, 0.012, 0.011, 8e-3, col, P3);
      g.box(s * 0.0585 * w, Y(0.05), -0.034, 12e-4, 3e-3, 0.016, "#c9ced0");
      g.box(s * 0.0583 * w, 0.028, -0.022, 8e-4, Y(0.034), 12e-4, "#20262a");
    }
    g.box(0, 0.02, 0.1335, 0.07 * w, 0.012, 3e-3, "#15181b");
    g.box(0, Y(0.036), 0.134, 0.05 * w, 9e-3, 3e-3, "#15181b");
    g.box(0, 0.03, -0.1375, 0.03, 9e-3, 2e-3, "#e9eae4");
    g.box(0, 0.03, 0.1355, 0.03, 8e-3, 2e-3, "#e9eae4");
    g.box(0, 0.016, 0, 0.104 * w, 0.012, 0.2, "#15181b");
  }
  var lights = (g, w, zf, zb, y) => {
    if (g.lod && !g.veh) return;
    if (g.lod) {
      for (const s of [-1, 1]) {
        const X = s * w, q = (z, dz, h, c) => {
          const a = [X - 0.014, y - h, z], b = [X + 0.014, y - h, z], e = [X + 0.014, y + 8e-3, z], d = [X - 0.014, y + 8e-3, z];
          dz > 0 ? g.quad(a, b, e, d, c, F.LAMP) : g.quad(b, a, d, e, c, F.LAMP);
        };
        q(zf + 4e-3, 1, 8e-3, "#fff1cf");
        q(zb - 5e-3, -1, 4e-3, "#e0281c");
      }
      return;
    }
    for (const s of [-1, 1]) {
      g.box(s * w, y - 0.013, zf, 0.024, 0.011, 6e-3, "#fff1cf", { fx: F.LAMP });
      g.box(s * w, y, zb, 0.026, 0.014, 8e-3, "#e0281c", { fx: F.LAMP });
    }
  };
  var vehicle = {
    sedan(g) {
      carBody(g, "#ffffff", { t: 1 });
      wheels(g, 0.051, [0.083, -0.083], 0.027);
      lights(g, 0.04, 0.133, -0.137, 0.041);
    },
    suv(g) {
      carBody(g, "#ffffff", { t: 1, k: 1.18, w: 1.04, back: 0.026 });
      for (const s of [-1, 1]) g.box(s * 0.036, 0.118, -0.03, 4e-3, 5e-3, 0.1, "#8f979b");
      wheels(g, 0.054, [0.084, -0.086], 0.031);
      lights(g, 0.043, 0.134, -0.137, 0.049);
    },
    taxi(g) {
      carBody(g, "#f2b92c");
      g.box(0, 0.1, -0.02, 0.04, 0.014, 0.02, "#fff6d8", { fx: F.LAMP });
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) g.box(s * 0.0588, 0.043 + i % 2 * 6e-3, -0.06 + i * 0.015, 8e-4, 6e-3, 75e-4, "#15181b");
      wheels(g, 0.051, [0.083, -0.083], 0.027);
      lights(g, 0.04, 0.133, -0.137, 0.041);
    },
    van(g) {
      const P3 = { fx: F.PAINT, t: 1 };
      g.side([[-0.145, 0.022, 0.06], [-0.147, 0.12, 0.062], [-0.135, 0.142, 0.057], [0.05, 0.142, 0.057], [0.11, 0.094, 0.06], [0.158, 0.078, 0.058], [0.163, 0.05, 0.058], [0.16, 0.022, 0.055]], "#ffffff", P3);
      g.side([[0.056, 0.1385, 0.054], [0.108, 0.0965, 0.058], [0.1105, 0.0965, 0.058], [0.06, 0.141, 0.054]], "#141a20", { fx: F.DARK });
      for (const s of [-1, 1]) {
        g.side([[0.03, 0.094, 1e-3], [0.03, 0.13, 1e-3], [0.058, 0.13, 1e-3], [0.098, 0.094, 1e-3]], "#141a20", { fx: F.DARK, x: s * 0.0605 });
        g.box(s * 0.068, 0.09, 0.088, 0.012, 0.018, 8e-3, "#15181b");
      }
      g.box(0, 0.03, 0.162, 0.08, 0.016, 4e-3, "#15181b");
      wheels(g, 0.056, [0.1, -0.1], 0.03);
      lights(g, 0.045, 0.163, -0.147, 0.052);
    },
    truck(g) {
      g.box(0, 0.03, 0.19, 0.14, 0.13, 0.12, "#ffffff", { t: 1 });
      g.box(0, 0.1, 0.251, 0.12, 0.05, 4e-3, "#26313a");
      g.box(0, 0.04, -0.07, 0.15, 0.17, 0.37, "#e9e9e4", { fx: F.METAL, cw: 0.3, fh: 0.17, top: "#dcdcd6" });
      wheels(g, 0.06, [0.19, -0.08, -0.18], 0.034);
      lights(g, 0.048, 0.253, -0.257, 0.05);
    },
    bus(g) {
      g.box(0, 0.024, 0, 0.148, 0.075, 0.55, "#e0a92f");
      g.box(0, 0.099, 0, 0.146, 0.06, 0.546, "#e0a92f", { fx: F.SHOP, cw: 0.09, fh: 0.06, top: "#f1efe8" });
      g.box(0, 0.16, -0.08, 0.08, 0.02, 0.2, "#d8d6cf");
      wheels(g, 0.064, [0.18, -0.17], 0.034);
      lights(g, 0.05, 0.277, -0.277, 0.045);
    },
    fire(g) {
      g.box(0, 0.03, 0, 0.145, 0.09, 0.46, "#cf2e1f");
      g.box(0, 0.12, 0.16, 0.14, 0.055, 0.13, "#26313a", { s: 0.9, top: "#cf2e1f" });
      g.box(0, 0.07, 0, 0.148, 0.015, 0.462, "#f2f0ea");
      g.box(0, 0.135, -0.07, 0.05, 0.02, 0.34, "#d9dcda");
      g.box(-0.035, 0.176, 0.16, 0.03, 0.018, 0.025, "#3f7fff", { fx: F.BEACON });
      g.box(0.035, 0.176, 0.16, 0.03, 0.018, 0.025, "#ff3020", { fx: F.BEACON });
      wheels(g, 0.062, [0.15, -0.14], 0.036);
      lights(g, 0.05, 0.232, -0.232, 0.05);
    },
    police(g) {
      carBody(g, "#f2f4f4");
      for (const s of [-1, 1]) g.box(s * 0.0588, 0.036, -0.01, 1e-3, 0.018, 0.15, "#2f5d94");
      g.box(-0.02, 0.1, -0.015, 0.03, 0.012, 0.02, "#3f7fff", { fx: F.BEACON });
      g.box(0.02, 0.1, -0.015, 0.03, 0.012, 0.02, "#ff3020", { fx: F.BEACON });
      wheels(g, 0.051, [0.083, -0.083], 0.027);
      lights(g, 0.04, 0.133, -0.137, 0.041);
    },
    amb(g) {
      g.box(0, 0.022, -0.03, 0.135, 0.13, 0.25, "#f7f8f6");
      g.box(0, 0.07, -0.03, 0.137, 0.02, 0.252, "#d8402a");
      g.box(0, 0.022, 0.13, 0.126, 0.07, 0.07, "#f7f8f6");
      g.box(0, 0.09, 0.11, 0.118, 0.05, 0.05, "#26313a", { s: 0.7 });
      g.box(0, 0.152, 0.06, 0.09, 0.014, 0.02, "#3f7fff", { fx: F.BEACON });
      wheels(g, 0.058, [0.1, -0.11], 0.03);
      lights(g, 0.045, 0.166, -0.156, 0.045);
    },
    garbage(g) {
      g.box(0, 0.03, 0.17, 0.14, 0.12, 0.11, "#f0f1ee");
      g.box(0, 0.1, 0.226, 0.12, 0.045, 4e-3, "#26313a");
      g.box(0, 0.035, -0.06, 0.15, 0.16, 0.34, "#3f8a5a", { s: 0.93 });
      g.box(0, 0.03, -0.25, 0.14, 0.12, 0.06, "#2f6a46");
      wheels(g, 0.06, [0.17, -0.1, -0.18], 0.034);
      lights(g, 0.048, 0.228, -0.283, 0.05);
    },
    plane(g, s = 1) {
      const k = (x, y, z) => [x * s, y * s, z * s];
      g.at(0, 0.09 * s, 0, 0, () => {
        const n3 = 10, pr = [[0.01, -0.62], [0.05, -0.5], [0.085, -0.25], [0.09, 0.35], [0.07, 0.5], [0.015, 0.6]];
        for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < n3; i++) {
          const a = i / n3 * 6.283, b = (i + 1) / n3 * 6.283, [r0, z0] = pr[j], [r1, z1] = pr[j + 1];
          g.quad(k(Math.cos(a) * r0, Math.sin(a) * r0, z0), k(Math.cos(b) * r0, Math.sin(b) * r0, z0), k(Math.cos(b) * r1, Math.sin(b) * r1, z1), k(Math.cos(a) * r1, Math.sin(a) * r1, z1), "#f5f6f4", 0, 1, 1, 0, 0, [[Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(a), Math.sin(a), 0]]);
        }
        for (const q of [1, -1]) {
          const t22 = (a, b, c, d, col) => {
            g.quad(a, b, c, d, col);
            g.quad(b, a, d, c, col);
          };
          t22(k(q * 0.05, -0.02, 0.18), k(q * 0.62, 0.03, -0.14), k(q * 0.62, 0.03, -0.22), k(q * 0.05, -0.02, -0.1), "#d9dddc");
          t22(k(q * 0.02, 0.03, -0.48), k(q * 0.22, 0.05, -0.58), k(q * 0.22, 0.05, -0.63), k(q * 0.02, 0.03, -0.6), "#d9dddc");
          g.box(q * 0.24 * s, -0.07 * s, 0.03 * s, 0.06 * s, 0.06 * s, 0.14 * s, "#3f7fae");
        }
        const t3 = (a, b, c, d, col) => {
          g.quad(a, b, c, d, col);
          g.quad(b, a, d, c, col);
        };
        t3(k(0, 0.05, -0.4), k(0, 0.26, -0.58), k(0, 0.26, -0.66), k(0, 0.05, -0.6), "#3f7fae");
        g.box(0.6 * s, 0.02 * s, -0.18 * s, 0.02, 0.02, 0.02, "#ff3020", { fx: F.BEACON });
      });
    },
    boat(g) {
      g.ext([[-0.07, 0.12], [0, 0.27], [0.07, 0.12], [0.07, -0.2], [-0.07, -0.2]].map((p) => [p[0], p[1]]).reverse().reverse(), -0.02, 0.07, "#f5f6f4", { top: "#c9a877" });
      g.box(0, 0.05, -0.06, 0.09, 0.05, 0.14, "#26313a", { s: 0.85, top: "#f5f6f4" });
      g.box(0, 0.1, -0.1, 0.01, 0.06, 0.01, "#f5f6f4");
    },
    ferry(g) {
      g.ext([[-0.2, 0.6], [0, 0.85], [0.2, 0.6], [0.2, -0.7], [-0.2, -0.7]], -0.05, 0.16, "#2f5d94", { top: "#d8d6cf" });
      g.box(0, 0.11, -0.05, 0.34, 0.12, 0.95, "#f5f6f4", { fx: F.SHOP, cw: 0.1, fh: 0.12 });
      g.box(0, 0.23, 0.05, 0.28, 0.1, 0.6, "#f5f6f4", { fx: F.SHOP, cw: 0.1, fh: 0.1 });
      g.box(0, 0.33, 0.25, 0.2, 0.07, 0.14, "#26313a", { top: "#f5f6f4" });
      g.cyl(0, 0.33, -0.15, 0.05, 0.14, "#d8402a", { n: 10 });
    },
    // ships point along +z; the water is at 0
    cargo(g) {
      const R3 = rng(9), C3 = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a", "#d9d6cc", "#3a4f63", "#c46a2c"], hull = [[-0.4, 1.35], [-0.2, 2.05], [0, 2.3], [0.2, 2.05], [0.4, 1.35], [0.4, -2.1], [0.33, -2.28], [-0.33, -2.28], [-0.4, -2.1]].reverse();
      g.ext(hull, -0.1, 0.14, "#8f2f22", { keep: 1 });
      g.ext(hull, 0.04, 0.26, "#ffffff", { t: 1, top: "#7d4a3a" });
      g.ext([[-0.2, 1.8], [0, 2.26], [0.2, 1.8]].reverse(), 0.3, 0.08, "#ffffff", { t: 1, top: "#7d4a3a" });
      for (let z = 0; z < 6; z++) {
        const n3 = [2, 3, 4, 3, 4, 2][z], Z = 1.45 - z * 0.47;
        for (let x = 0; x < 5; x++) for (let y = 0; y < Math.max(1, n3 - (R3() < 0.35 ? 1 : 0)); y++) g.box(-0.3 + x * 0.15, 0.3 + y * 0.125, Z, 0.142, 0.12, 0.42, R3.pick(C3), { fx: F.METAL, fh: 0.12, cw: 0.06, keep: x === 0 || x === 4 || y > 1 });
      }
      g.box(0, 0.3, -1.62, 0.72, 0.5, 0.34, "#f2f1ea", { fx: F.WIN, fh: 0.125, cw: 0.12, keep: 1 });
      g.box(0, 0.8, -1.6, 0.8, 0.1, 0.22, "#26313a", { top: "#f2f1ea", keep: 1 });
      g.box(0, 0.3, -1.95, 0.22, 0.62, 0.2, "#1c5a78", { top: "#15181a" });
      g.cyl(0, 0.9, -1.6, 0.012, 0.26, "#e8e6df", { n: 5 });
      for (const x of [-0.34, 0.34]) g.box(x, 0.45, -2.02, 0.07, 0.07, 0.2, "#e0641f");
    },
    cruise(g) {
      const hull = [[-0.4, 1.2], [-0.24, 1.9], [0, 2.3], [0.24, 1.9], [0.4, 1.2], [0.4, -2.1], [0.3, -2.25], [-0.3, -2.25], [-0.4, -2.1]].reverse(), up = (k, f2) => hull.map(([x, z]) => [x * 0.97, z > 1 ? z * k : z * f2]);
      g.ext(hull, -0.1, 0.16, "#1b3f66", { keep: 1 });
      g.ext(hull, 0.06, 0.24, "#f7f7f3", { fx: F.WIN, cw: 0.1, fh: 0.12 });
      for (const [y, k, f2] of [[0.3, 0.88, 0.97], [0.44, 0.8, 0.95], [0.58, 0.74, 0.92]]) g.ext(up(k, f2), y, 0.13, "#fbfbf8", { fx: F.SHOP, cw: 0.09, fh: 0.13, top: "#c9a877" });
      g.ext(up(0.62, 0.7), 0.71, 0.1, "#fbfbf8", { fx: F.GLASS, cw: 0.1, fh: 0.1, top: "#d8d4c8" });
      g.box(0, 0.812, 0.15, 0.3, 4e-3, 0.5, "#3fb6c9", { tfx: F.POOL, keep: 1 });
      g.box(0, 0.8, -1.15, 0.26, 0.3, 0.36, "#1f6f8f", { s: 0.8, top: "#15181a", keep: 1 });
      g.box(0, 0.8, 1.02, 0.5, 0.08, 0.16, "#26313a", { top: "#fbfbf8" });
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(s * 0.4, 0.33, -1.4 + i * 0.42, 0.05, 0.07, 0.24, "#e0641f", { keep: 1 });
    },
    trawler(g) {
      g.ext([[-0.12, 0.2], [0, 0.44], [0.12, 0.2], [0.12, -0.36], [-0.12, -0.36]].reverse(), -0.04, 0.14, "#2d6d94", { top: "#b59a74" });
      g.ext([[-0.09, 0.22], [0, 0.42], [0.09, 0.22]].reverse(), 0.1, 0.045, "#e9eef0");
      g.box(0, 0.1, 0.08, 0.15, 0.14, 0.15, "#f5f6f4", { fx: F.SHOP, cw: 0.08, fh: 0.14, top: "#d8402a" });
      g.cyl(0, 0.24, 0.05, 6e-3, 0.22, "#8a8f90", { n: 4 });
      for (const x of [-0.09, 0.09]) g.box(x, 0.1, -0.3, 0.012, 0.2, 0.012, "#d8a531");
      g.box(0, 0.29, -0.3, 0.2, 0.014, 0.014, "#d8a531");
      g.blob(0, 0.11, -0.18, 0.06, "#3f6f66", { sy: 0.5, d: 0 });
    },
    yacht(g) {
      g.ext([[-0.055, 0.05], [-0.03, 0.2], [0, 0.3], [0.03, 0.2], [0.055, 0.05], [0.045, -0.22], [-0.045, -0.22]].reverse(), -0.03, 0.075, "#fbfbf8", { top: "#c9a877" });
      g.box(0, 0.045, 0, 0.06, 0.03, 0.14, "#e8e6df", { s: 0.85 });
      g.cyl(0, 0.04, 0.05, 5e-3, 0.52, "#d8d6cf", { n: 4, keep: 1 });
      const t3 = (a, b, c, col) => {
        g.tri(a, b, c, col);
        g.tri(a, c, b, col);
      };
      t3([0, 0.1, 0.04], [0.035, 0.1, -0.2], [0, 0.55, 0.04], "#ffffff");
      t3([0, 0.08, 0.28], [0.02, 0.09, 0.07], [0, 0.46, 0.06], "#f2efe6");
    },
    crate(g) {
      g.box(0, 0, 0, 0.142, 0.12, 0.42, "#ffffff", { t: 1, tt: 1, fx: F.METAL, fh: 0.12, cw: 0.06, keep: 1 });
    },
    // a ship-to-shore crane; +z is over the water
    qcrane(g) {
      const O = "#d9822b", K = { keep: 1 };
      for (const x of [-0.2, 0.2]) {
        for (const z of [-0.18, 0.2]) g.box(x, 0, z, 0.04, 0.95, 0.04, O, K);
        g.box(x, 0.3, 0.01, 0.035, 0.035, 0.38, O, K);
        g.box(x, 0.93, 0.01, 0.045, 0.05, 0.46, O, K);
        g.box(x, 0, 0.01, 0.07, 0.05, 0.5, "#3a3f42");
      }
      for (const z of [-0.18, 0.2]) g.box(0, 0.94, z, 0.44, 0.045, 0.045, O, K);
      g.box(-0.05, 0.99, 0.35, 0.03, 0.05, 1.75, O, K);
      g.box(0.05, 0.99, 0.35, 0.03, 0.05, 1.75, O, K);
      g.box(0, 1.02, -0.36, 0.2, 0.13, 0.26, "#eeeae0");
      for (const x of [-0.06, 0.06]) {
        g.quad([x - 0.012, 0.98, 0.2], [x + 0.012, 0.98, 0.2], [x * 0.3 + 0.012, 1.42, 0.1], [x * 0.3 - 0.012, 1.42, 0.1], O);
        g.quad([x + 0.012, 0.98, 0.16], [x - 0.012, 0.98, 0.16], [x * 0.3 - 0.012, 1.42, 0.08], [x * 0.3 + 0.012, 1.42, 0.08], O);
      }
      for (const [z, y] of [[1.15, 1.04], [-0.45, 1.06]]) for (const s of [1, -1]) g.quad([-8e-3 * s, 1.41, 0.09], [8e-3 * s, 1.41, 0.09], [8e-3 * s, y, z], [-8e-3 * s, y, z], O);
      g.box(0, 0.9, 0.72, 0.09, 0.07, 0.1, "#26313a");
      g.box(0, 1.42, 0.09, 0.03, 0.03, 0.03, "#ff3020", { fx: F.BEACON });
    },
    ped(g) {
      const L2 = F.LEG;
      if (g.lod) {
        const K = { keep: 1 };
        if (g.lod > 1) g.box(0, 0, 0, 0.03, 0.06, 0.016, "#39414c", { ...K, open: 1 });
        else for (const s of [0, 1]) g.box(s ? 85e-4 : -85e-4, 0, 0, 0.0135, 0.06, 0.017, "#39414c", { ...K, open: 1, fx: L2 + s, fh: 9, cw: 9 });
        g.box(0, 0.057, 0, g.lod > 1 ? 0.05 : 0.04, 0.049, 0.02, "#ffffff", { ...K, t: 1, tt: 1 });
        g.box(0, 0.11, 0, 0.018, 0.026, 0.021, "#b98a66", { ...K, top: "#2c211a" });
        return;
      }
      for (const s of [0, 1]) {
        const x = s ? 85e-4 : -85e-4;
        g.box(x, 4e-3, 0, 0.0135, 0.056, 0.016, "#39414c", { fx: L2 + s, fh: 9, cw: 9 });
        g.box(x, 0, 3e-3, 0.0135, 7e-3, 0.024, "#1b1d20", { fx: L2 + s, fh: 9, cw: 9 });
        g.box(s ? 0.0245 : -0.0245, 0.066, 0, 95e-4, 0.038, 0.012, "#ffffff", { t: 1, fx: L2 + 3 - s, fh: 9, cw: 9 });
        g.box(s ? 0.0245 : -0.0245, 0.056, 0, 85e-4, 0.011, 0.01, "#b98a66", { fx: L2 + 3 - s, fh: 9, cw: 9 });
      }
      g.side([[-95e-4, 0.057, 0.0165], [-0.0105, 0.08, 0.0185], [-9e-3, 0.105, 0.0195], [8e-3, 0.105, 0.0195], [0.011, 0.085, 0.0185], [95e-4, 0.057, 0.0165]], "#ffffff", { t: 1 });
      g.box(0, 0.104, 0, 0.01, 8e-3, 0.01, "#b98a66");
      g.side([[-0.01, 0.112, 85e-4], [-0.011, 0.128, 95e-4], [-4e-3, 0.134, 75e-4], [6e-3, 0.133, 8e-3], [0.0115, 0.124, 85e-4], [9e-3, 0.111, 65e-4]], "#b98a66");
      g.side([[-0.012, 0.115, 95e-4], [-0.0135, 0.129, 0.0105], [-5e-3, 0.138, 85e-4], [9e-3, 0.135, 9e-3], [9e-3, 0.13, 98e-4], [-4e-3, 0.127, 0.0105]], "#2c211a");
    },
    hero(g) {
      if (g.lod > 1) {
        carBox(g, "#c22f1c", 0, 0.95, 1.04);
        return lights(g, 0.04, 0.133, -0.137, 0.041);
      }
      const P3 = { fx: F.PAINT }, c = "#c22f1c";
      g.side([[-0.135, 0.022, 0.05], [-0.14, 0.045, 0.056], [-0.134, 0.064, 0.057], [-0.08, 0.067, 0.0595], [-0.02, 0.059, 0.057], [0.05, 0.0585, 0.0585], [0.112, 0.049, 0.0565], [0.136, 0.037, 0.052], [0.137, 0.02, 0.049]], c, P3);
      g.side([[-0.1, 0.064, 0.05], [-0.06, 0.0865, 0.0425], [-5e-3, 0.0895, 0.0425], [0.055, 0.058, 0.0515]], "#10151a", { fx: F.DARK });
      g.side([[-0.066, 0.0855, 0.0435], [-0.056, 0.092, 0.041], [-0.01, 0.0945, 0.041], [3e-3, 0.0885, 0.0435]], c, P3);
      for (const s of [-1, 1]) {
        g.side([[-0.036, 0.058, 2e-3], [-0.04, 0.088, 2e-3], [-0.032, 0.088, 2e-3], [-0.028, 0.058, 2e-3]], c, { ...P3, x: s * 0.0475 });
        g.box(s * 0.062, 0.0585, 0.032, 0.013, 0.01, 8e-3, c, P3);
        g.box(s * 0.0593, 0.047, -0.03, 12e-4, 3e-3, 0.015, "#c9ced0");
        g.box(s * 0.017, 0.0545, 0.05, 7e-3, 25e-4, 0.11, "#f4f1e8", { s: 0.98 });
        g.box(s * 0.012, 0.093, -0.033, 7e-3, 2e-3, 0.046, "#f4f1e8");
        g.cyl(s * 0.032, 0.02, -0.139, 5e-3, 6e-3, "#8f979b", { n: 8 });
      }
      g.box(0, 0.068, -0.122, 0.1, 4e-3, 0.022, c, P3);
      for (const s of [-1, 1]) g.box(s * 0.04, 0.06, -0.122, 4e-3, 0.01, 0.012, "#15181b");
      g.box(0, 0.02, 0.136, 0.08, 0.013, 3e-3, "#15181b");
      g.box(0, 0.034, 0.1375, 0.046, 7e-3, 2e-3, "#15181b");
      g.box(0, 0.033, -0.1405, 0.03, 9e-3, 2e-3, "#e9eae4");
      g.box(0, 0.014, 0, 0.104, 0.014, 0.2, "#15181b");
      for (const s of [-1, 1]) {
        g.box(s * 0.038, 0.028, 0.1345, 0.02, 75e-4, 4e-3, "#fff1cf", { fx: F.LAMP });
        g.box(s * 0.041, 0.047, -0.1375, 0.024, 9e-3, 5e-3, "#e0281c", { fx: F.LAMP });
      }
    },
    whl(g) {
      g.disc(0, 0, 0, 0.028, 0.021, 1);
      g.disc(0, 0, 0, 0.028, 0.021, -1);
    },
    cockpit(g) {
      const c = "#c22f1c", P3 = { fx: F.PAINT }, D = "#1d2124", T2 = "#7c4a2a";
      g.side([[0.056, 0.0585, 0.0575], [0.112, 0.0505, 0.0555], [0.136, 0.038, 0.05], [0.1, 0.035, 0.05], [0.056, 0.045, 0.0575]], c, P3);
      for (const s of [-1, 1]) g.box(s * 0.017, 0.0555, 0.05, 7e-3, 15e-4, 0.05, "#f4f1e8");
      g.side([[0.026, 0.03, 0.0555], [0.026, 0.052, 0.0555], [0.034, 0.0605, 0.0555], [0.06, 0.0585, 0.0555], [0.06, 0.03, 0.0555]], D);
      g.box(0, 0.046, 0.0245, 0.108, 35e-4, 2e-3, T2);
      g.side([[0.026, 0.059, 0.0145], [0.032, 0.0635, 0.0135], [0.052, 0.0615, 0.013], [0.05, 0.0565, 0.014], [0.028, 0.0565, 0.0145]], D, { x: 0.022 });
      for (const s of [-1, 1]) {
        g.cyl(0.022 + s * 62e-4, 0.057, 0.0262, 1e-4, 1e-4, D, { n: 3 });
        g.at(0.022 + s * 64e-4, 0.0608, 0.0258, Math.PI, () => {
          g.quad([-5e-3, -35e-4, 1e-3], [5e-3, -35e-4, 1e-3], [5e-3, 35e-4, 1e-3], [-5e-3, 35e-4, 1e-3], "#23423a", F.LAMP);
          g.box(s * -1e-3, -3e-3, 12e-4, 8e-4, 5e-3, 4e-4, "#b0351a", { fx: F.LAMP });
        });
      }
      g.at(-4e-3, 0.05, 0.0255, Math.PI, () => g.quad([-9e-3, -4e-3, 1e-3], [9e-3, -4e-3, 1e-3], [9e-3, 5e-3, 1e-3], [-9e-3, 5e-3, 1e-3], "#1d3f58", F.LAMP));
      for (const x of [-0.03, -0.038, -0.0455]) g.box(x, 0.051, 0.0245, 55e-4, 4e-3, 2e-3, "#8f979b");
      g.box(-1e-3, 0.022, 0, 0.018, 0.018, 0.06, D);
      g.cyl(-1e-3, 0.04, 4e-3, 18e-4, 0.012, "#8f979b", { n: 6 });
      g.cyl(-1e-3, 0.051, 4e-3, 35e-4, 45e-4, D, { n: 8 });
      for (const s of [-1, 1]) {
        g.side([[0.061, 0.0565, 9e-4], [0.0648, 0.0565, 9e-4], [2e-3, 0.0945, 9e-4], [-3e-3, 0.0945, 9e-4]], c, { ...P3, x: s * 0.0498 });
        g.box(s * 0.0545, 0.02, -0.02, 5e-3, 0.0395, 0.092, T2);
        g.box(s * 0.0552, 0.0585, -0.022, 6e-3, 3e-3, 0.094, c, P3);
        g.box(s * 0.0515, 0.044, -4e-3, 3e-3, 3e-3, 0.022, D);
        g.side([[-0.04, 0.058, 2e-3], [-0.044, 0.092, 2e-3], [-0.034, 0.092, 2e-3], [-0.028, 0.058, 2e-3]], D, { x: s * 0.049 });
        g.box(s * 0.0655, 0.059, 0.034, 0.013, 0.01, 6e-3, c, P3);
        g.at(s * 0.0655, 0.0605, 0.0308, Math.PI, () => g.quad([-55e-4, 0, 0], [55e-4, 0, 0], [55e-4, 75e-4, 0], [-55e-4, 75e-4, 0], "#9fc0d0", F.CHROME));
        g.box(s * 0.024, 0.024, -0.028, 0.036, 0.014, 0.04, T2);
        g.side([[-0.046, 0.034, 0.0165], [-0.058, 0.074, 0.0145], [-0.05, 0.076, 0.0145], [-0.038, 0.036, 0.0165]], T2, { x: s * 0.024 });
        g.box(s * 0.024, 0.0765, -0.056, 0.016, 9e-3, 8e-3, T2);
      }
      g.box(0, 0.0925, -0.022, 0.098, 3e-3, 0.052, "#d7d0c2");
      g.box(0, 0.0905, 45e-4, 0.098, 45e-4, 4e-3, c, P3);
      g.box(0, 0.0845, 6e-3, 0.024, 65e-4, 3e-3, D);
      g.at(0, 0.085, 42e-4, Math.PI, () => g.quad([-0.011, 0, 0], [0.011, 0, 0], [0.011, 55e-4, 0], [-0.011, 55e-4, 0], "#9fc0d0", F.CHROME));
      g.box(0, 0.014, -0.02, 0.11, 6e-3, 0.14, "#26292b");
      g.box(0, 0.03, -0.085, 0.1, 0.032, 0.03, T2);
      g.side([[-0.1, 0.062, 0.05], [-0.14, 0.064, 0.05], [-0.14, 0.05, 0.05], [-0.1, 0.05, 0.05]], c, P3);
    },
    steer(g) {
      const n3 = 22, R3 = 0.0125, r = 13e-4;
      for (let i = 0; i < n3; i++) {
        const a = i / n3 * 6.2832, b = (i + 1) / n3 * 6.2832;
        for (let j = 0; j < 5; j++) {
          const u = j / 5 * 6.2832, v = (j + 1) / 5 * 6.2832, Q4 = (t3, k) => [Math.cos(t3) * (R3 + Math.cos(k) * r), Math.sin(t3) * (R3 + Math.cos(k) * r), Math.sin(k) * r];
          g.quad(Q4(a, u), Q4(b, u), Q4(b, v), Q4(a, v), "#9a5c34");
        }
      }
      g.box(0, -9e-4, 0, 0.024, 18e-4, 1e-3, "#8f979b");
      g.box(0, -0.012, 0, 2e-3, 0.012, 1e-3, "#8f979b");
      g.cyl(0, 0, 0, 1e-4, 1e-4, "#111", { n: 3 });
      g.box(0, -3e-3, 6e-4, 7e-3, 6e-3, 2e-3, "#22272a");
      for (const s of [-1, 1]) {
        const a = s > 0 ? 0.55 : Math.PI - 0.55, x = Math.cos(a) * R3, y = Math.sin(a) * R3;
        g.blob(x, y, 12e-4, 28e-4, "#b98a66", { d: 1 });
        g.at(x, y, 15e-4, 0, () => g.side([[1e-3, -14e-4, 2e-3], [0, 16e-4, 2e-3], [0.02, -55e-4, 29e-4], [0.02, -0.0105, 29e-4]], "#2f5d7a", { x: s * 1e-3 }));
      }
    },
    nod(g) {
      g.box(0.01, -0.02, 0, 0.66, 0.05, 0.04, "#c9462f", { keep: 1 });
      g.box(-0.34, -0.1, 0, 0.06, 0.17, 0.06, "#a63a27", { keep: 1 });
      g.box(-0.355, -0.34, 0, 0.012, 0.25, 0.012, "#3a3f42");
      g.box(0.31, -0.16, 0, 0.09, 0.2, 0.1, "#3a3f42", { keep: 1 });
    },
    // trains point along +z; 0 is the top of the rails. A coach is 0.95 long.
    loco(g) {
      const R3 = "#c23b2a", W2 = "#f1efe8";
      g.box(0, -0.06, 0, 0.26, 0.06, 0.9, "#2b2d2f", { keep: 1 });
      g.box(0, 0, -0.06, 0.3, 0.3, 0.8, R3, { fx: F.METAL, cw: 0.1, fh: 0.3, top: "#5b5f62", keep: 1 });
      g.box(0, 0.11, -0.06, 0.302, 0.05, 0.8, W2, { keep: 1 });
      g.quad([-0.15, 0.3, 0.34], [0.15, 0.3, 0.34], [0.15, 0.08, 0.47], [-0.15, 0.08, 0.47], "#1d2a33");
      g.box(0, 0, 0.405, 0.3, 0.08, 0.13, R3, { keep: 1 });
      for (const s of [-1, 1]) g.quad([s * 0.15, 0.3, 0.34], [s * 0.15, 0.08, 0.47], [s * 0.15, 0.08, 0.34], [s * 0.15, 0.3, 0.34], R3);
      for (const x of [-0.08, 0.08]) g.box(x, 0.05, 0.47, 0.04, 0.025, 0.01, "#fff6c0", { fx: F.LAMP });
      g.box(0, 0.3, -0.1, 0.16, 0.03, 0.3, "#3a3f42");
    },
    coach(g) {
      g.box(0, -0.06, 0, 0.26, 0.06, 0.9, "#2b2d2f", { keep: 1 });
      g.box(0, 0, 0, 0.3, 0.28, 0.9, "#eceae4", { fx: F.WIN, cw: 0.11, fh: 0.28, top: "#9aa0a3", keep: 1 });
      g.box(0, 0.035, 0, 0.302, 0.04, 0.9, "#c23b2a", { keep: 1 });
      g.box(0, 0.28, 0, 0.24, 0.025, 0.86, "#b5bbbe");
    },
    wagon(g) {
      const C3 = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a"];
      g.box(0, -0.06, 0, 0.26, 0.06, 0.9, "#2b2d2f", { keep: 1 });
      g.box(0, 0, 0, 0.28, 0.04, 0.92, "#4b4f52", { keep: 1 });
      g.box(0, 0.04, 0.22, 0.27, 0.24, 0.44, C3[0], { fx: F.METAL, fh: 0.24, cw: 0.06, keep: 1 });
      g.box(0, 0.04, -0.23, 0.27, 0.24, 0.42, C3[1], { fx: F.METAL, fh: 0.24, cw: 0.06, keep: 1 });
    },
    // a level crossing: the post, and the arm that swings down from its top
    gatepost(g) {
      g.box(0, 0, 0, 0.04, 0.22, 0.04, "#e9e6dd", { keep: 1 });
      g.box(0, 0.12, 0.022, 0.07, 0.05, 0.01, "#d8402a", { fx: F.LAMP });
    },
    gatearm(g) {
      for (let i = 0; i < 5; i++) g.box(0.05 + i * 0.1, -0.012, 0, 0.1, 0.024, 0.018, i % 2 ? "#f4f2ec" : "#d8402a", { keep: 1 });
    },
    blade(g) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.0944, c = Math.cos(a), s = Math.sin(a), P3 = (r, w, z) => [c * r - s * w, s * r + c * w, z];
        const q = [P3(0.03, -0.02, 0), P3(0.03, 0.02, 0.01), P3(0.75, 6e-3, 0.01), P3(0.75, -0.012, 0)];
        g.quad(q[0], q[3], q[2], q[1], "#f6f7f5");
        g.quad(q[1], q[2], q[3], q[0], "#e2e5e4");
      }
      g.box(0, -0.035, -0.02, 0.07, 0.07, 0.07, "#e2e5e4");
    },
    wheel(g) {
      const n3 = 18;
      for (const z of [-0.1, 0.1]) for (let i = 0; i < n3; i++) {
        const a = i / n3 * 6.2832, b = (i + 1) / n3 * 6.2832, A2 = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
        for (const [r, t3, c, fx] of [[0.96, 0.03, "#f4f5f2", 0], [0.99, 0.012, "#ff7a5a", F.LAMP]]) {
          g.quad([A2[0] * r, A2[1] * r, z], [B[0] * r, B[1] * r, z], [B[0] * (r + t3), B[1] * (r + t3), z], [A2[0] * (r + t3), A2[1] * (r + t3), z], c, fx);
          g.quad([B[0] * r, B[1] * r, z], [A2[0] * r, A2[1] * r, z], [A2[0] * (r + t3), A2[1] * (r + t3), z], [B[0] * (r + t3), B[1] * (r + t3), z], c, fx);
        }
        if (i % 2 === 0) {
          const w = 8e-3;
          g.quad([-A2[1] * w, A2[0] * w, z], [A2[1] * w, -A2[0] * w, z], [A2[0] * 0.96 + A2[1] * w, A2[1] * 0.96 - A2[0] * w, z], [A2[0] * 0.96 - A2[1] * w, A2[1] * 0.96 + A2[0] * w, z], "#d9dddc");
          g.quad([A2[1] * w, -A2[0] * w, z], [-A2[1] * w, A2[0] * w, z], [A2[0] * 0.96 - A2[1] * w, A2[1] * 0.96 + A2[0] * w, z], [A2[0] * 0.96 + A2[1] * w, A2[1] * 0.96 - A2[0] * w, z], "#d9dddc");
        }
      }
    },
    pod(g) {
      g.cyl(0, -0.11, 0, 0.06, 0.11, "#ffffff", { n: 10, t: 1 });
      g.cyl(0, 0, 0, 0.062, 0.03, "#f4f5f2", { n: 10, s: 0.4 });
    },
    crane(g) {
      g.box(0, 0, 0, 0.07, 1, 0.07, "#e0a92f");
    },
    craneTop(g) {
      g.box(0, 0, 0, 0.1, 0.09, 0.1, "#e8ecec");
      g.box(0.45, 0.09, 0, 1.3, 0.035, 0.035, "#e0a92f");
      g.box(-0.3, 0.03, 0, 0.16, 0.1, 0.1, "#8b9093");
      g.box(0, 0.09, 0, 0.03, 0.18, 0.03, "#e0a92f");
      g.box(0.8, -0.35, 0, 4e-3, 0.45, 4e-3, "#333");
      g.box(0.8, -0.4, 0, 0.08, 0.05, 0.08, "#8b9093");
    },
    scaffold(g) {
      for (let y = 0; y < 5; y++) {
        const Y = y * 0.2;
        for (const s of [-1, 1]) {
          g.box(0, Y, s * 0.48, 0.98, 0.012, 0.05, "#b5894f");
          g.box(s * 0.48, Y, 0, 0.05, 0.012, 0.98, "#b5894f");
        }
      }
      for (const x of [-0.5, 0, 0.5]) for (const s of [-1, 1]) {
        g.box(x, 0, s * 0.5, 0.012, 1, 0.012, "#8b9093");
        g.box(s * 0.5, 0, x, 0.012, 1, 0.012, "#8b9093");
      }
    },
    lampS(g) {
      g.cyl(0, 0, 0, 9e-3, 0.42, "#3d4446", { n: g.lod ? 3 : 5, keep: 1, open: !!g.lod });
      g.box(0, 0.42, 0.06, 0.014, 0.012, 0.14, "#3d4446");
      g.box(0, 0.408, 0.115, 0.03, 0.012, 0.05, "#ffe2b0", { fx: F.LAMP, tfx: 0, keep: 1 });
    },
    signal(g) {
      g.cyl(0, 0, 0, 9e-3, 0.27, "#3d4446", { n: g.lod ? 3 : 5, keep: 1, open: !!g.lod });
      g.box(0, 0.27, 0, 0.035, 0.085, 0.035, "#22282a");
      g.box(0, 0.29, 0.012, 0.022, 0.045, 0.016, "#ffffff", { fx: F.LAMP, t: 1, keep: 1 });
    },
    tornado(g) {
      g.lathe(0, 0, 0, [[0.12, 0], [0.2, 0.6], [0.34, 1.6], [0.6, 2.8], [1.1, 4.2], [2.2, 5.4]], "#6d7073", { n: 18, fx: F.GRASS });
    },
    meteor(g) {
      g.blob(0, 0, 0, 0.45, "#ff7a2a", { d: 1 });
    }
  };
  for (const k of ["meteor"]) {
    const o = vehicle[k];
    vehicle[k] = (g) => {
      g.lathe(0, -0.4, 0, [[0.05, 0], [0.36, 0.2], [0.42, 0.45], [0.2, 0.8], [0.02, 2.2]], "#ff8a3a", { n: 12, fx: F.LAMP });
    };
  }
  var made = /* @__PURE__ */ new Map();
  function model(id, lod = 0) {
    const key4 = lod ? id + "@" + lod : id;
    let m = made.get(key4);
    if (m) return m;
    LOD = lod;
    try {
      m = make(id);
    } finally {
      LOD = 0;
    }
    made.set(key4, m);
    return m;
  }
  function make(id) {
    let g;
    if (id[0] === "S") {
      g = new Geo();
      const [k, v] = id.slice(2).split(":");
      M_[k](g, v ? +v : void 0);
    } else if (id[0] === "V") {
      g = new Geo(1);
      vehicle[id.slice(2)](g);
    } else {
      const [z, sz, t3, v] = id.split("_"), [w, d] = sz.split("x").map(Number), tier2 = +t3[1], vi = +v[1], R3 = rng(z.charCodeAt(0) * 971 + z.charCodeAt(1) * 131 + w * 17 + d * 37 + tier2 * 211 + vi * 1013);
      const a = w * d;
      if (z === "R1") g = w === 2 && d === 2 ? rowhouse(w, d, tier2, R3) : house(w, d, tier2, R3);
      else if (z === "R2") {
        const fl = [[3, 5, 8], [5, 8, 13], [8, 13, 21], [10, 17, 28]][a === 1 ? 0 : a === 2 ? 1 : a <= 4 ? 2 : 3][tier2] + R3.i(0, 3);
        g = tower(w, d, fl, a === 1 ? ["brick", "slab", "ribbon"][vi % 3] : tier2 === 2 ? ["step", "round", "slab"][vi % 3] : ["slab", "brick", "step"][vi % 3], R3, { shop: vi !== 0, green: 0.9 });
      } else if (z === "C1") g = a >= 4 && vi % 2 ? mall(w, d, tier2, R3) : shop(w, d, tier2, R3);
      else if (z === "C2") {
        const fl = [[3, 5, 7], [4, 7, 11], [7, 13, 22], [10, 20, 34]][a === 1 ? 0 : a === 2 ? 1 : a <= 4 ? 2 : 3][tier2] + R3.i(0, 3);
        g = tower(w, d, fl, a <= 2 ? ["ribbon", "glass"][vi % 2] : tier2 === 2 ? ["twin", "taper", "round"][vi % 3] : ["ribbon", "glass", "step"][vi % 3], R3, { green: 0.1, sign: SIGN[(vi + tier2) % 6] });
      } else if (z === "OF") {
        const fl = [[3, 5, 8], [4, 8, 12], [7, 14, 24], [11, 22, 38]][a === 1 ? 0 : a === 2 ? 1 : a <= 4 ? 2 : 3][tier2] + R3.i(0, 3);
        g = tower(w, d, fl, tier2 === 2 ? ["taper", "glass", "twin"][a <= 2 ? 1 : vi % 3] : ["glass", "ribbon", "round"][vi % 3], R3, { green: 0.2, shop: vi === 1, sign: "#4fd0ff" });
      } else g = factory(w, d, tier2, R3);
    }
    return { id, geo: g.build(), h: g.top, smoke: g.smoke, rot: g.rot, tris: g.p.length / 9 };
  }
  function treeGeo(kind, lod = 0) {
    const p = [], n3 = [], c = [], s = [], add = (geo, col, x, y, z, sx, sy, sz, sway, jit = 0, round2 = 0) => {
      const q = geo.index ? geo.toNonIndexed() : geo, a = q.attributes.position, b = q.attributes.normal, k = lin(col), R3 = rng(9), J = /* @__PURE__ */ new Map();
      for (let i = 0; i < a.count; i++) {
        const key22 = a.getX(i).toFixed(2) + a.getY(i).toFixed(2) + a.getZ(i).toFixed(2);
        if (!J.has(key22)) J.set(key22, 1 + (R3() - 0.5) * jit);
        const m = J.get(key22);
        p.push(x + a.getX(i) * sx * m, y + a.getY(i) * sy * m, z + a.getZ(i) * sz * m);
        const up = round2 > 1 ? 0.75 : 0, rl = round2 ? Math.hypot(a.getX(i), a.getY(i) + up, a.getZ(i)) || 1 : 1, nx = round2 ? a.getX(i) / rl : b.getX(i), ny = round2 ? (a.getY(i) + up) / rl : b.getY(i), nz = round2 ? a.getZ(i) / rl : b.getZ(i);
        n3.push(nx, ny, nz);
        const sh = 0.72 + 0.38 * clamp(a.getY(i) * 0.5 + 0.5, 0, 1);
        c.push(k[0] * sh, k[1] * sh, k[2] * sh);
        s.push(sway);
      }
    };
    const ico = new THREE.IcosahedronGeometry(1, 1), ic0 = new THREE.IcosahedronGeometry(1, 0), trunk = new THREE.CylinderGeometry(0.5, 0.8, 1, 5, 1, true);
    if (lod) {
      const t3 = new THREE.CylinderGeometry(0.5, 0.8, 1, 3, 1, true), o8 = new THREE.OctahedronGeometry(1, 0), cone = (n22) => new THREE.ConeGeometry(1, 1, n22, 1, true);
      if (kind === "pine") {
        if (lod > 1) add(cone(4), "#2c5030", 0, 0.28, 0, 0.16, 0.48, 0.16, 0.6, 0, 2);
        else for (let i = 0; i < 2; i++) add(cone(6), i ? "#2f5634" : "#28492c", 0, 0.2 + i * 0.2, 0, 0.15 - i * 0.05, 0.26, 0.15 - i * 0.05, 0.5 + i * 0.4);
      } else {
        const [c1, c2, y1, r1, ry] = { oak: ["#47722a", "#5a8734", 0.31, 0.185, 0.17], birch: ["#7d9a3c", "#7d9a3c", 0.36, 0.1, 0.185], far: ["#487029", "#557d35", 0.28, 0.185, 0.19] }[kind];
        if (lod > 1) {
          add(new THREE.ConeGeometry(1, 1, 5, 1, true), c1, 0, y1 + ry * 0.35, 0, r1 * 1.28, ry * 1.45, r1 * 1.28, 1, 0.1, 2);
          add(new THREE.CylinderGeometry(1, 0.45, 1, 5, 1, true), c1, 0, y1 - ry * 0.65, 0, r1 * 1.28, ry * 0.7, r1 * 1.28, 1, 0.1, 2);
        } else {
          add(t3, kind === "birch" ? "#d9d6cc" : "#5b4632", 0, 0.1, 0, 0.026, 0.22, 0.026, 0);
          add(ic0, c1, 0, y1, 0, r1 * 1.08, ry * 1.08, r1 * 1.08, 1, 0.3, 1);
          if (kind === "oak") add(o8, c2, 0.08, 0.4, 0.03, 0.1, 0.09, 0.1, 1.3, 0.2, 1);
        }
      }
    } else if (kind === "oak") {
      add(trunk, "#5b4632", 0, 0.09, 0, 0.03, 0.2, 0.03, 0);
      add(ico, "#47722a", 0, 0.3, 0, 0.17, 0.15, 0.17, 1, 0.35);
      add(ic0, "#5a8734", 0.08, 0.4, 0.03, 0.1, 0.09, 0.1, 1.3, 0.3);
      add(ic0, "#3d6626", -0.08, 0.25, -0.06, 0.11, 0.09, 0.11, 1, 0.3);
    } else if (kind === "pine") {
      add(trunk, "#4f3d2d", 0, 0.05, 0, 0.025, 0.14, 0.025, 0);
      for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry(1, 1, 7, 1, true), i % 2 ? "#2f5634" : "#28492c", 0, 0.18 + i * 0.14, 0, 0.15 - i * 0.04, 0.2, 0.15 - i * 0.04, 0.5 + i * 0.3);
    } else if (kind === "birch") {
      add(trunk, "#d9d6cc", 0, 0.12, 0, 0.018, 0.26, 0.018, 0);
      add(ico, "#7d9a3c", 0, 0.36, 0, 0.1, 0.18, 0.1, 1.3, 0.35);
    } else {
      add(trunk, "#54402f", 0, 0.06, 0, 0.03, 0.16, 0.03, 0);
      add(ic0, "#426b2a", 0, 0.25, 0, 0.18, 0.17, 0.18, 0, 0.3);
      add(ic0, "#557d35", 0.05, 0.35, 0, 0.1, 0.1, 0.1, 0, 0.3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n3, 3));
    g.setAttribute("aCol", new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute("aSway", new THREE.Float32BufferAttribute(s, 1));
    return g;
  }

  // src/blocks.js
  var BS = 16;
  var BN = 0;
  var SHADOW = 1;
  var LO = 0;
  var RANGES = {
    low: { b0: 17, b1: 44, t0: 9, t1: 62, l0: 8, l1: 38, c0: 5, c1: 20, p0: 2.5, p1: 8, pMax: 34, sd: 0, st: 0, sc: 26, sp: 9, err: 32e-4, trees: 11e3, every: 3 },
    medium: { b0: 28, b1: 68, t0: 14, t1: 75, l0: 14, l1: 58, c0: 9, c1: 32, p0: 4, p1: 14, pMax: 46, sd: 12, st: 10, sc: 40, sp: 16, err: 2e-3, trees: 22e3, every: 1 },
    high: { b0: 46, b1: 105, t0: 24, t1: 95, l0: 24, l1: 90, c0: 15, c1: 55, p0: 8, p1: 24, pMax: 60, sd: 34, st: 30, sc: 70, sp: 26, err: 12e-4, trees: 4e4, every: 1 },
    ultra: { b0: 75, b1: 160, t0: 42, t1: 140, l0: 45, l1: 150, c0: 26, c1: 90, p0: 14, p1: 40, pMax: 70, sd: 60, st: 55, sc: 110, sp: 40, err: 7e-4, trees: 7e4, every: 1 }
  };
  var V = { q: RANGES.high, k: 1, x: 0, y: 0, z: 0, pad: 0, turn: 0, planes: [], shadows: true, stat: {} };
  var last = null;
  var bscene;
  var bmat;
  var blocks = [];
  onSize(() => {
    for (const b of blocks) if (b.mesh) {
      bscene.remove(b.mesh);
      b.mesh.geometry.dispose();
    }
    BN = G / BS;
    LO = -HALF - M;
    blocks.length = 0;
    last = null;
    for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) blocks.push({ id: j * BN + i, i, j, x0: LO + i * BS, z0: LO + j * BS, x1: LO + i * BS + BS, z1: LO + j * BS + BS, lo: 0, hi: 1, gh: 1, box: null, vis: 0, sh: 0, d: 0, near: false, set: /* @__PURE__ */ new Set(), dirty: false, mesh: null, tris: 0 });
  });
  var blockAt = (x, z) => blocks[clamp((z - LO) / BS | 0, 0, BN - 1) * BN + clamp((x - LO) / BS | 0, 0, BN - 1)];
  var fr = new THREE.Frustum();
  var pm = new THREE.Matrix4();
  var sun = new THREE.Vector3();
  var sfr = new THREE.Frustum();
  var scam = new THREE.OrthographicCamera();
  function boxTest(P3, x0, y0, z0, x1, y1, z1, pad) {
    let r = 2;
    for (const p of P3) {
      const n3 = p.normal, a = (n3.x > 0 ? x1 : x0) * n3.x + (n3.y > 0 ? y1 : y0) * n3.y + (n3.z > 0 ? z1 : z0) * n3.z + p.constant;
      if (a < -pad) return 0;
      if (r === 2 && (n3.x > 0 ? x0 : x1) * n3.x + (n3.y > 0 ? y0 : y1) * n3.y + (n3.z > 0 ? z0 : z1) * n3.z + p.constant < pad) r = 1;
    }
    return r;
  }
  var sphereIn = (x, y, z, r) => {
    const d = Math.hypot(x - V.x, y - V.y, z - V.z), pad = r + V.pad + d * V.turn;
    for (const p of V.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -pad) return false;
    return true;
  };
  var forget = () => last = null;
  function look(cam, dirL, sunDir, sunTarget, ext, span) {
    const p = cam.position, q = cam.quaternion;
    const step3 = clamp(span * 0.012, 0.12, 1.2), turn4 = 0.02;
    if (last && !last.force && p.distanceTo(last.p) < step3 && 2 * Math.acos(Math.min(1, Math.abs(q.dot(last.q)))) < turn4 && Math.abs(cam.fov - last.fov) < 0.8 && last.asp === cam.aspect && last.sun.distanceTo(sunDir) < 0.02 && last.t.distanceTo(sunTarget) < step3 * 2 && Math.abs(last.ext - ext) < ext * 0.05) return false;
    last = { p: p.clone(), q: q.clone(), fov: cam.fov, asp: cam.aspect, sun: sunDir.clone(), t: sunTarget.clone(), ext };
    V.x = p.x;
    V.y = p.y;
    V.z = p.z;
    V.pad = step3 * 1.5;
    V.turn = turn4 + 0.012;
    V.k = Math.tan(cam.fov * Math.PI / 360) / 0.344;
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem);
    V.planes = fr.planes;
    sun.copy(sunDir).normalize();
    scam.left = scam.bottom = -ext;
    scam.right = scam.top = ext;
    scam.near = 1;
    scam.far = 320;
    scam.position.copy(sunTarget).addScaledVector(sunDir, 150);
    scam.lookAt(sunTarget);
    scam.updateMatrixWorld();
    scam.updateProjectionMatrix();
    sfr.setFromProjectionMatrix(pm.multiplyMatrices(scam.projectionMatrix, scam.matrixWorldInverse));
    const sy = Math.max(0.12, sun.y), kx = -sun.x / sy, kz = -sun.z / sy;
    for (const b of blocks) {
      const o = b.box || b, hi2 = Math.max(b.hi, b.gh), dx = Math.max(o.x0 - V.x, 0, V.x - o.x1), dy = Math.max(b.lo - V.y, 0, V.y - hi2), dz = Math.max(o.z0 - V.z, 0, V.z - o.z1);
      b.d = Math.hypot(dx, dy, dz) * V.k;
      const pad = V.pad + b.d * V.turn;
      b.vis = boxTest(V.planes, o.x0, b.lo, o.z0, o.x1, hi2, o.z1, pad);
      b.near = b.d < V.q.b1;
      b.sh = 0;
      if (V.shadows && boxTest(sfr.planes, o.x0, b.lo, o.z0, o.x1, hi2, o.z1, V.pad)) {
        const h = hi2 - b.lo, sx = kx * h, sz = kz * h;
        if (b.vis || boxTest(V.planes, Math.min(o.x0, o.x0 + sx), b.lo, Math.min(o.z0, o.z0 + sz), Math.max(o.x1, o.x1 + sx), hi2, Math.max(o.z1, o.z1 + sz), pad)) b.sh = 1;
      }
    }
    return true;
  }
  var Slot = class {
    constructor(scene, geo, mat2, layer, ds) {
      Object.assign(this, { scene, geo, mat: mat2, layer, ds, n: 0, cap: 0, mesh: null });
    }
    begin() {
      this.n = 0;
    }
    grow(c) {
      const g = new THREE.BufferGeometry(), o = this.mesh;
      for (const k in this.geo.attributes) g.setAttribute(k, this.geo.attributes[k]);
      const m = new THREE.InstancedMesh(g, this.mat, c);
      if (this.ds) {
        g.setAttribute("iData", this.D = new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4));
        g.setAttribute("iState", this.S = new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4));
      }
      this.bufs = this.ds ? [m.instanceMatrix, this.D, this.S] : [m.instanceMatrix];
      for (const b of this.bufs) b.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.layers.set(this.layer);
      m.castShadow = this.layer === SHADOW;
      m.receiveShadow = true;
      if (o) {
        this.bufs[0].array.set(o.instanceMatrix.array);
        if (this.ds) {
          this.D.array.set(this.oD);
          this.S.array.set(this.oS);
        }
        this.scene.remove(o);
        o.geometry.dispose();
        o.dispose();
      }
      if (this.ds) {
        this.oD = this.D.array;
        this.oS = this.S.array;
      }
      this.mesh = m;
      this.cap = c;
      this.scene.add(m);
    }
    push(P3, i) {
      if (this.n >= this.cap) this.grow(Math.max(8, this.cap * 2));
      const a = this.mesh.instanceMatrix.array, o = this.n * 16, s = i * 16, M_2 = P3.M;
      for (let k = 0; k < 16; k++) a[o + k] = M_2[s + k];
      if (this.ds) {
        const d = this.D.array, t3 = this.S.array, u = this.n * 4, v = i * 4, D = P3.D.array, S2 = P3.S.array;
        for (let k = 0; k < 4; k++) {
          d[u + k] = D[v + k];
          t3[u + k] = S2[v + k];
        }
      }
      this.n++;
    }
    end() {
      const m = this.mesh;
      if (!m) return;
      m.count = this.n;
      m.visible = this.n > 0;
      if (this.n) for (const b of this.bufs) {
        b.clearUpdateRanges();
        b.addUpdateRange(0, this.n * b.itemSize);
        b.needsUpdate = true;
      }
    }
  };
  var pools = /* @__PURE__ */ new Set();
  var E = new THREE.Euler();
  var Qt = new THREE.Quaternion();
  var Ps = new THREE.Vector3();
  var Sc = new THREE.Vector3();
  var Mx = new THREE.Matrix4();
  var LodPool = class {
    constructor(scene, id, mat2, kind) {
      const m = model(id), bb = m.geo.boundingBox || (m.geo.computeBoundingBox(), m.geo.boundingBox);
      Object.assign(this, { id, kind, n: 0, cap: 0, refs: [], dirt: true, live: kind === "c" || kind === "p" });
      this.cy = (bb.min.y + bb.max.y) / 2;
      this.r = Math.hypot((bb.max.x - bb.min.x) / 2, (bb.max.y - bb.min.y) / 2, (bb.max.z - bb.min.z) / 2) + 0.05;
      this.top = bb.max.y;
      const mk = (lod, layer) => {
        let s = null;
        return () => s ||= new Slot(scene, model(id, lod).geo, mat2, layer, true);
      };
      this.mk = [mk(0, 0), mk(1, 0), mk(2, 0), mk(1, SHADOW), mk(2, SHADOW)];
      this.use = [null, null, null, null, null];
      this.M = new Float32Array(0);
      this.D = { array: new Float32Array(0) };
      this.S = { array: new Float32Array(0) };
      pools.add(this);
    }
    make(c) {
      const g = (a, k) => {
        const b = new Float32Array(c * k);
        b.set(a);
        return b;
      };
      this.M = g(this.M, 16);
      this.D.array = g(this.D.array, 4);
      this.S.array = g(this.S.array, 4);
      this.cap = c;
    }
    add(ref) {
      if (this.n >= this.cap) this.make(Math.max(8, this.cap * 2));
      const i = this.n++;
      this.refs[i] = ref;
      if (ref) ref.slot = i;
      this.state(i, 1, 0, 0, 0);
      this.data(i, 1, 1, 1, 0);
      return i;
    }
    remove(i) {
      const l = --this.n;
      if (i !== l) {
        this.M.copyWithin(i * 16, l * 16, l * 16 + 16);
        this.D.array.copyWithin(i * 4, l * 4, l * 4 + 4);
        this.S.array.copyWithin(i * 4, l * 4, l * 4 + 4);
        const r = this.refs[l];
        this.refs[i] = r;
        if (r) r.slot = i;
      }
      this.refs.length = l;
      this.dirt = true;
    }
    clear() {
      this.n = 0;
      this.refs.length = 0;
      this.dirt = true;
    }
    put(i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
      const a = this.M, o = i * 16, c = Math.cos(ry), s = Math.sin(ry);
      a[o] = c * sx;
      a[o + 1] = a[o + 3] = a[o + 4] = a[o + 6] = a[o + 7] = a[o + 9] = a[o + 11] = 0;
      a[o + 2] = -s * sx;
      a[o + 5] = sy;
      a[o + 8] = s * sz;
      a[o + 10] = c * sz;
      a[o + 12] = x;
      a[o + 13] = y;
      a[o + 14] = z;
      a[o + 15] = 1;
      this.dirt = true;
    }
    putQ(i, x, y, z, ry, rx, rz, s = 1) {
      Mx.compose(Ps.set(x, y, z), Qt.setFromEuler(E.set(rx, ry, rz, "YXZ")), Sc.set(s, s, s));
      Mx.toArray(this.M, i * 16);
      this.dirt = true;
    }
    data(i, r, g, b, seed) {
      const a = this.D.array, o = i * 4;
      a[o] = r;
      a[o + 1] = g;
      a[o + 2] = b;
      a[o + 3] = seed;
      this.dirt = true;
    }
    state(i, x, y, z, w) {
      const a = this.S.array, o = i * 4;
      a[o] = x;
      a[o + 1] = y;
      a[o + 2] = z;
      a[o + 3] = w;
      this.dirt = true;
    }
    gather() {
      this.dirt = false;
      const { M: M3, kind, r, cy, use: use2, refs } = this, q = V.q, n3 = this.n;
      for (const s of use2) s?.begin();
      const add = (k, i) => (use2[k] ||= this.mk[k]()).push(this, i);
      for (let i = 0; i < n3; i++) {
        const o = i * 16, x = M3[o + 12], y = M3[o + 13], z = M3[o + 14];
        if (y < -40) continue;
        const b = blockAt(x, z);
        if (!b.vis && !b.sh) continue;
        const d = Math.hypot(x - V.x, y - V.y, z - V.z) * V.k;
        if (kind === "b") {
          const baked = refs[i]?.baked;
          if (b.vis && (b.near || !baked) && (b.vis === 2 || sphereIn(x, y + cy, z, r))) add(d < q.b0 ? 0 : 1, i);
          if (b.sh && (!baked || b.d < q.sd)) add(3, i);
          continue;
        }
        const seen = b.vis && (b.vis === 2 || sphereIn(x, y + cy, z, r));
        if (kind === "c") {
          if (seen) add(d < q.c0 ? 0 : d < q.c1 ? 1 : 2, i);
          if (V.shadows && d < q.sc) add(d < q.sd * 0.4 ? 3 : 4, i);
        } else if (kind === "p") {
          if (seen && d < q.pMax) add(d < q.p0 ? 0 : d < q.p1 ? 1 : 2, i);
          if (V.shadows && d < q.sp) add(4, i);
        } else if (seen && d < q.l1) add(d < q.l0 ? 0 : 1, i);
      }
      for (const s of use2) s?.end();
    }
    drop() {
      pools.delete(this);
    }
  };
  var bakeInit = (scene, mat2) => {
    bscene = scene;
    bmat = mat2;
  };
  function joinBlock(b) {
    const k = blockAt(b.x + b.w / 2 - HALF, b.y + b.d / 2 - HALF);
    b.blk = k;
    b.baked = false;
    k.set.add(b);
    k.dirty = true;
    const e = b.o ? 0.7 : 0, x = b.x - HALF - e, z = b.y - HALF - e, o = k.box ||= { x0: k.x0, z0: k.z0, x1: k.x1, z1: k.z1 };
    o.x0 = Math.min(o.x0, x);
    o.z0 = Math.min(o.z0, z);
    o.x1 = Math.max(o.x1, x + b.w + 2 * e);
    o.z1 = Math.max(o.z1, z + b.d + 2 * e);
    k.hi = Math.max(k.hi, b.h + b.pool.top + 0.3);
  }
  function leaveBlock(b) {
    if (!b.blk) return;
    b.blk.set.delete(b);
    b.blk.dirty = true;
    b.blk = null;
  }
  var cpu = /* @__PURE__ */ new Map();
  function far(id) {
    let o = cpu.get(id);
    if (!o) {
      const a = model(id, 2).geo.attributes;
      cpu.set(id, o = { n: a.position.count, p: a.position.array, m: a.normal.array, c: a.aCol.array, f: a.aFx.array });
    }
    return o;
  }
  var U16 = (v) => Math.max(0, Math.min(65535, Math.round(v * 65535)));
  var U8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  function bake(k) {
    k.dirty = false;
    const L2 = [];
    let n3 = 0;
    k.box = null;
    k.hi = k.gh + 1;
    const o = { x0: k.x0, z0: k.z0, x1: k.x1, z1: k.z1 };
    for (const b of k.set) {
      const e = b.o ? 0.7 : 0;
      o.x0 = Math.min(o.x0, b.x - HALF - e);
      o.z0 = Math.min(o.z0, b.y - HALF - e);
      o.x1 = Math.max(o.x1, b.x + b.w - HALF + e);
      o.z1 = Math.max(o.z1, b.y + b.d - HALF + e);
      k.hi = Math.max(k.hi, b.h + b.pool.top + 0.3);
      b.baked = b.bt >= 1;
      b.pool.dirt = true;
      if (!b.baked) continue;
      const g = far(b.pool.id);
      L2.push([b, g]);
      n3 += g.n;
    }
    k.box = o;
    k.tris = n3 / 3;
    if (k.mesh) {
      bscene.remove(k.mesh);
      k.mesh.geometry.dispose();
      k.mesh = null;
    }
    if (!n3) return;
    const p = new Float32Array(n3 * 3), nr = new Int8Array(n3 * 4), c = new Uint16Array(n3 * 4), f2 = new Float32Array(n3 * 4), D = new Uint16Array(n3 * 4), S2 = new Uint8Array(n3 * 4);
    let v = 0;
    for (const [b, g] of L2) {
      const t3 = b.rot * Math.PI / 2, cs = b.o ? Math.cos(t3) : Math.round(Math.cos(t3)), sn = b.o ? Math.sin(t3) : Math.round(Math.sin(t3)), X = b.x + b.w / 2 - HALF, Y = b.h, Z = b.y + b.d / 2 - HALF, dA = b.pool.D.array, sA = b.pool.S.array, s = b.slot * 4;
      const d0 = U16(dA[s]), d1 = U16(dA[s + 1]), d2 = U16(dA[s + 2]), d3 = U16(dA[s + 3]), s0 = U8(sA[s]), s1 = U8(sA[s + 1]), s2 = U8(sA[s + 2]), s3 = U8(sA[s + 3]);
      for (let i = 0; i < g.n; i++, v++) {
        const a = i * 3, o4 = v * 4, x = g.p[a], z = g.p[a + 2], nx = g.m[a], nz = g.m[a + 2];
        p[v * 3] = X + x * cs + z * sn;
        p[v * 3 + 1] = Y + g.p[a + 1];
        p[v * 3 + 2] = Z - x * sn + z * cs;
        nr[o4] = (nx * cs + nz * sn) * 127;
        nr[o4 + 1] = g.m[a + 1] * 127;
        nr[o4 + 2] = (-nx * sn + nz * cs) * 127;
        c[o4] = U16(g.c[a]);
        c[o4 + 1] = U16(g.c[a + 1]);
        c[o4 + 2] = U16(g.c[a + 2]);
        f2.set(g.f.subarray(i * 4, i * 4 + 4), o4);
        D[o4] = d0;
        D[o4 + 1] = d1;
        D[o4 + 2] = d2;
        D[o4 + 3] = d3;
        S2[o4] = s0;
        S2[o4 + 1] = s1;
        S2[o4 + 2] = s2;
        S2[o4 + 3] = s3;
      }
    }
    const G4 = new THREE.BufferGeometry(), A2 = (k2, a, s, nm) => G4.setAttribute(k2, new THREE.BufferAttribute(a, s, nm));
    A2("position", p, 3);
    A2("normal", nr, 4, true);
    A2("aCol", c, 4, true);
    A2("aFx", f2, 4);
    A2("iData", D, 4, true);
    A2("iState", S2, 4, true);
    const m = k.mesh = new THREE.Mesh(G4, bmat);
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.castShadow = m.receiveShadow = true;
    bscene.add(m);
  }
  var TreeSet = class {
    constructor(scene, kinds, mat2, ranges, slots2) {
      this.kinds = kinds.map((k) => ({ k, L: blocks.map(() => ({ M: new Float32Array(0), n: 0 })), s: [0, 1, 2].map((l) => new Slot(scene, treeGeo(k, l), mat2, 0, false)), sh: [1, 2].map((l) => new Slot(scene, treeGeo(k, l), mat2, SHADOW, false)) }));
      this.outer = !!ranges?.outer;
      this.on = true;
      this.dirt = true;
    }
    drop(scene) {
      for (const k of this.kinds) for (const s of [...k.s, ...k.sh]) if (s.mesh) {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.dispose();
      }
    }
    start(b) {
      for (const k of this.kinds) k.L[b.id].n = 0;
    }
    add(kind, b, x, y, z, r, s, sy) {
      const l = this.kinds[kind].L[b.id];
      if ((l.n + 1) * 16 > l.M.length) {
        const a2 = new Float32Array(Math.max(128, l.M.length * 2));
        a2.set(l.M);
        l.M = a2;
      }
      const a = l.M, o = l.n++ * 16, c = Math.cos(r) * s, q = Math.sin(r) * s;
      a[o] = c;
      a[o + 2] = -q;
      a[o + 5] = sy;
      a[o + 8] = q;
      a[o + 10] = c;
      a[o + 12] = x;
      a[o + 13] = y;
      a[o + 14] = z;
      a[o + 15] = 1;
      this.dirt = true;
    }
    gather() {
      this.dirt = false;
      const q = V.q;
      let far2 = 0;
      if (this.on) {
        for (const b of blocks) if ((b.vis || b.sh) && b.d > q.t1 * 0.8) for (const k of this.kinds) far2 += k.L[b.id].n;
      }
      const keep = far2 > q.trees ? Math.max(0.08, 1.25 ** Math.floor(Math.log(q.trees / far2) / Math.log(1.25))) : 1, fat = Math.min(2.3, keep ** -0.5), tall = 1 + (fat - 1) * 0.3;
      const thin = (s, l, i) => {
        s.push(l, i);
        const m = s.mesh.instanceMatrix.array, o = (s.n - 1) * 16;
        for (const e of [0, 2, 8, 10]) m[o + e] *= fat;
        m[o + 5] *= tall;
      };
      for (const k of this.kinds) {
        for (const s of k.s) s.begin();
        for (const s of k.sh) s.begin();
        if (this.on) for (const b of blocks) {
          const l = k.L[b.id];
          if (!l.n || !b.vis && !b.sh) continue;
          const a = l.M, all = b.vis === 2;
          for (let i = 0; i < l.n; i++) {
            const o = i * 16, x = a[o + 12], y = a[o + 13], z = a[o + 14], d = Math.hypot(x - V.x, y - V.y, z - V.z) * V.k;
            const less = keep < 1 && d > q.t1;
            if (less && i * 0.61803399 % 1 > keep) continue;
            if (b.vis && (all || sphereIn(x, y + 0.5, z, 0.75))) less ? thin(k.s[2], l, i) : k.s[this.outer || d > q.t1 ? 2 : d > q.t0 ? 1 : 0].push(l, i);
            if (b.sh && !this.outer) less ? thin(k.sh[1], l, i) : k.sh[d < q.st ? 0 : 1].push(l, i);
          }
        }
        for (const s of k.s) s.end();
        for (const s of k.sh) s.end();
      }
    }
  };
  var Picked = class {
    constructor(mesh) {
      this.mesh = mesh;
      this.key = "";
    }
    // lists: [Uint32Array | [start, count]], offset by base
    set(parts2, key4) {
      if (key4 === this.key) return;
      this.key = key4;
      let n3 = 0;
      for (const p of parts2) n3 += p.length === 2 && !p.buffer ? p[1] : p.length;
      const g = this.mesh.geometry;
      let ix = g.index;
      if (!ix || ix.array.length < n3) {
        if (ix) {
          const g2 = new THREE.BufferGeometry();
          for (const k in g.attributes) g2.setAttribute(k, g.attributes[k]);
          this.mesh.geometry = g2;
          for (const k in g.attributes) g.deleteAttribute(k);
          g.dispose();
        }
        ix = new THREE.BufferAttribute(new Uint32Array(Math.ceil(n3 * 1.4) + 300), 1);
        ix.setUsage(THREE.DynamicDrawUsage);
        this.mesh.geometry.setIndex(ix);
      }
      const a = ix.array;
      let o = 0;
      for (const p of parts2) {
        if (p.length === 2 && !p.buffer) for (let i = 0, s = p[0]; i < p[1]; i++) a[o++] = s + i;
        else {
          a.set(p, o);
          o += p.length;
        }
      }
      ix.clearUpdateRanges();
      if (n3) ix.addUpdateRange(0, n3);
      ix.needsUpdate = true;
      this.mesh.geometry.setDrawRange(0, n3);
      this.mesh.visible = n3 > 0;
    }
  };
  function clearBlocks() {
    for (const b of blocks) {
      b.set.clear();
      b.dirty = true;
    }
  }
  var statics = [];
  var addStatic = (o) => statics.push(o);
  var clearStatics = () => statics.length = 0;
  function update(moved) {
    let n3 = 0;
    const t3 = performance.now();
    for (const b of blocks) if (b.dirty && (n3++ < 2 || performance.now() - t3 < 2.5)) {
      bake(b);
      if (last) last.force = true;
    }
    for (const b of blocks) if (b.mesh) {
      const m = b.mesh, main = b.vis && !b.near, sh = b.sh && !(b.d < V.q.sd);
      m.layers.mask = (main ? 1 : 0) | (sh ? 1 << SHADOW : 0);
      m.visible = !!(main || sh);
    }
    for (const p of pools) if (p.live || moved || p.dirt) p.gather();
    for (const s of statics) if (moved || s.dirt) s.gather();
  }

  // src/roads.js
  var CURB = 0.022;
  var BORE = 0.3;
  var PX = 210;
  var TH = 256;
  var PERIOD = 1.2;
  var PAD = 8;
  var TW = 2048;
  var cols = [];
  var plainU = 0;
  var whiteU = 0;
  function roadTexture() {
    const c = document.createElement("canvas");
    c.width = TW;
    c.height = TH;
    const g = c.getContext("2d"), W1 = "#dcdcd4", Y1 = "#d8b24a", V1 = TH / PERIOD;
    let x = 0;
    const speck = (x0, w, t3) => {
      for (let i = 0; i < w * 1.6; i++) {
        g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.035)`;
        g.fillRect(x0 + hash2(i, t3, 1) * w, hash2(i, t3, 9) * TH, 3, 3);
      }
    };
    for (let t3 = 1; t3 < ROADS.length; t3++) {
      if (ROADS[t3].rail) continue;
      const T2 = ROADS[t3], w = Math.round(2 * T2.hw * PX), mid4 = x + PAD + w / 2, half = t3 === 10 || t3 === 11;
      g.fillStyle = T2.cls > 2 ? "#5a5c5d" : T2.cls ? "#525454" : "#5c5a55";
      g.fillRect(x, 0, w + 2 * PAD, TH);
      speck(x, w + 2 * PAD, t3);
      const line = (o, wd, col, dash) => {
        g.fillStyle = col;
        const X = mid4 + o * PX - wd * PX / 2;
        if (!dash) g.fillRect(X, 0, wd * PX, TH);
        else for (let v = 0; v < PERIOD - 0.01; v += dash * 2) g.fillRect(X, (v + dash / 2) * V1, wd * PX, dash * V1);
      };
      const e = T2.cls > 2 || t3 === 8 ? 0.03 : 0.012;
      for (const s of T2.b ? [1, -1] : [1]) for (let i = 0; i < T2.f - 1; i++) line(s * (laneOff(T2, i) + laneOff(T2, i + 1)) / 2, 0.012, W1, half ? 0.1 : 0.2);
      if (T2.b && !T2.med) line(0, t3 === 6 ? 0.012 : 0.016, W1, t3 === 6 ? 0.1 : 0.15);
      if (T2.med) {
        if (T2.cls > 2) {
          g.fillStyle = "#6d6e6c";
          g.fillRect(mid4 - T2.med * 0.5 * PX, 0, T2.med * PX, TH);
        }
        for (const s of [-1, 1]) line(s * (T2.med + 6e-3), 0.012, Y1);
      }
      if (T2.cls > 2 || t3 === 8) for (const s of [-1, 1]) line(s * (T2.hw - e), 0.013, !T2.b && s < 0 ? Y1 : W1);
      if (half) line(-(T2.hw - 0.02), 0.012, W1);
      cols[t3] = [(x + PAD) / TW, (x + PAD + w) / TW];
      x += w + 2 * PAD;
    }
    g.fillStyle = "#545656";
    g.fillRect(x, 0, 40, TH);
    plainU = (x + 20) / TW;
    x += 40;
    g.fillStyle = "#d6d6ce";
    g.fillRect(x, 0, TW - x, TH);
    whiteU = (x + 20) / TW;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }
  var edge = (T2) => T2.cls > 2 || T2.id === 8 ? 0.05 : T2.walk ? CURB : 2e-3;
  var PAVE = [0.72, 0.7, 0.65];
  var CONC = [0.55, 0.55, 0.53];
  var DECKC = [0.8, 0.8, 0.77];
  var GRAVEL = [0.36, 0.29, 0.2];
  var LAWN = [0.17, 0.3, 0.07];
  var tint = (T2, k) => T2.cls > 2 || T2.id === 8 ? CONC : !T2.walk ? GRAVEL : k ? DECKC : PAVE;
  function steps(s, a, b, near3) {
    const g = s.g, out = [a], tol = near3 ? 4e-3 : 0.02, L2 = b - a, n3 = Math.max(1, Math.ceil(L2 / 0.25)), p = {}, q = {}, m = {};
    let from = a;
    for (let i = 1; i < n3; i++) {
      const d = a + L2 * (i + 1) / n3, c = (from + d) / 2;
      along(g, from, p);
      along(g, d, q);
      along(g, c, m);
      const sag = g.straight ? 0 : Math.hypot((p.x + q.x) / 2 - m.x, (p.y + q.y) / 2 - m.y) * (1 + ROADS[s.t].tw), rise = Math.abs((high(s, from) + high(s, d)) / 2 - high(s, c));
      if (sag > tol || rise > 6e-3 || d - from > 4 || s.slip && d - from > 0.3 && (s.slip & 1 && from < 5 || s.slip & 2 && s.g.L - d < 5)) {
        from = a + L2 * i / n3;
        out.push(from);
      }
    }
    out.push(b);
    return out;
  }
  var Out = class {
    constructor() {
      for (const k of ["ap", "an", "au", "dp", "dn", "du", "bp", "bn", "bc", "cp", "cn", "cc", "gp", "gn"]) this[k] = [];
      this.lamps = [];
      this.sig = [];
      this.med = [];
      this.bridge = false;
    }
    // asphalt, or with m set the markings on it, which are dropped far away
    road(a, b, c, ua, ub, uc, m) {
      if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c, ub, uc] = [c, b, uc, ub];
      const P3 = m ? this.dp : this.ap, N2 = m ? this.dn : this.an, U2 = m ? this.du : this.au;
      P3.push(a[0] - HALF, a[1], a[2] - HALF, b[0] - HALF, b[1], b[2] - HALF, c[0] - HALF, c[1], c[2] - HALF);
      N2.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      U2.push(...ua, ...ub, ...uc);
    }
    flat(a, b, c, d, m) {
      const u = [m ? whiteU : plainU, 0.5];
      this.road(a, b, c, u, u, u, m);
      if (d) this.road(a, c, d, u, u, u, m);
    }
    // anything solid. n: the way it faces; far: goes in the simple version
    tri(far2, a, b, c, n3, col, k = 1) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      if ((uy * vz - uz * vy) * n3[0] + (uz * vx - ux * vz) * n3[1] + (ux * vy - uy * vx) * n3[2] < 0) [b, c] = [c, b];
      const P3 = far2 ? this.cp : this.bp, N2 = far2 ? this.cn : this.bn, C3 = far2 ? this.cc : this.bc;
      for (const p of [a, b, c]) {
        P3.push(p[0] - HALF, p[1], p[2] - HALF);
        N2.push(n3[0], n3[1], n3[2]);
        C3.push(col[0] * k, col[1] * k, col[2] * k);
      }
    }
    quad(far2, a, b, c, d, n3, col, k) {
      this.tri(far2, a, b, c, n3, col, k);
      this.tri(far2, a, c, d, n3, col, k);
    }
    // an upright face between two ground points
    wall(far2, p, q, lo, hi2, n3, col, k) {
      this.quad(far2, [p[0], p[1] + lo, p[2]], [q[0], q[1] + lo, q[2]], [q[0], q[1] + hi2, q[2]], [p[0], p[1] + hi2, p[2]], n3, col, k);
    }
    // a box turned by (c, s): hx across, hz along
    box(far2, x, y, z, hx, hz, h, c, s, col, k = 1, top2 = true) {
      const P3 = (u, v, e) => [x + u * c + v * s, y + e, z - u * s + v * c];
      for (const [u0, v0, u1, v1, nx, nz] of [[-hx, hz, hx, hz, 0, 1], [hx, -hz, -hx, -hz, 0, -1], [hx, hz, hx, -hz, 1, 0], [-hx, -hz, -hx, hz, -1, 0]]) this.quad(far2, P3(u0, v0, 0), P3(u1, v1, 0), P3(u1, v1, h), P3(u0, v0, h), [nx * c + nz * s, 0, -nx * s + nz * c], col, k);
      if (top2) this.quad(far2, P3(-hx, hz, h), P3(hx, hz, h), P3(hx, -hz, h), P3(-hx, -hz, h), [0, 1, 0], col, k);
    }
  };
  var UP2 = [0, 1, 0];
  var DOWN = [0, -1, 0];
  function section(s, d) {
    const p = pointAt(s, d);
    p.at = (o, up = 0) => [p.x - p.ty * o, p.h + up, p.y + p.tx * o];
    p.r = [-p.ty, 0, p.tx];
    p.l = [p.ty, 0, -p.tx];
    return p;
  }
  var inBlock = (b, x, y) => !b || blockAt(x - HALF, y - HALF) === b;
  function onRoad(s, p, q) {
    const x = (p[0] + q[0]) / 2, y = (p[2] + q[2]) / 2, h = (p[1] + q[1]) / 2;
    for (const o of around(x, y, 0.8)) if (o !== s) {
      const e = project(o.g, x, y);
      if (e.d < ROADS[o.t].hw + 0.03 && Math.abs(high(o, e.s) - h) < 0.16) return true;
    }
    return false;
  }
  var SILT = [0.34, 0.33, 0.27];
  function under(o, far2, s, T2, p, q) {
    if (s.k === 1) o.quad(far2, p.at(-T2.tw, -0.1), p.at(T2.tw, -0.1), q.at(T2.tw, -0.1), q.at(-T2.tw, -0.1), DOWN, CONC, 0.7);
    if (s.k === 2) o.quad(far2, p.at(-T2.tw, BORE), p.at(T2.tw, BORE), q.at(T2.tw, BORE), q.at(-T2.tw, BORE), DOWN, CONC);
  }
  function segment(s, b, o) {
    const T2 = ROADS[s.t], L2 = s.g.L, a = s.trim[0], e = L2 - s.trim[1], ch = edge(T2), col = tint(T2, s.k), [u0, u1] = cols[s.t];
    if (e - a < 1e-3) return;
    const kerb = { 1: [s.side[0][1], L2 - s.side[1][0]], [-1]: [s.side[0][0], L2 - s.side[1][1]] };
    for (const far2 of [false, true]) {
      let S2 = steps(s, a, e, !far2), p = section(s, S2[0]);
      for (let i = 1; i < S2.length; i++) {
        const q = section(s, S2[i]);
        if (inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2)) {
          if (!far2) {
            const v0 = S2[i - 1] / PERIOD, v1 = S2[i] / PERIOD, A2 = p.at(-T2.hw), B = p.at(T2.hw), C3 = q.at(T2.hw), D = q.at(-T2.hw);
            o.road(A2, B, C3, [u0, v0], [u1, v0], [u1, v1]);
            o.road(A2, C3, D, [u0, v0], [u1, v1], [u0, v1]);
            if (T2.trees) {
              const m = T2.med - 8e-3;
              o.quad(far2, p.at(-m, CURB), p.at(m, CURB), q.at(m, CURB), q.at(-m, CURB), UP2, LAWN);
              o.wall(far2, p.at(m), q.at(m), 0, CURB, p.r, PAVE, 1.2);
              o.wall(far2, p.at(-m), q.at(-m), 0, CURB, p.l, PAVE, 1.2);
              if (i === 1) o.wall(far2, p.at(-m), p.at(m), 0, CURB, [-p.tx, 0, -p.ty], PAVE, 1.2);
              if (i === S2.length - 1) o.wall(far2, q.at(-m), q.at(m), 0, CURB, [q.tx, 0, q.ty], PAVE, 1.2);
            }
          }
          under(o, far2, s, T2, p, q);
          if (s.k === 2 && Math.max(p.h - land(p.x, p.y), q.h - land(q.x, q.y)) > -BORE - 0.05) {
            const w = T2.tw + 0.06, up = BORE + 0.03;
            o.quad(far2, p.at(-w, up), p.at(w, up), q.at(w, up), q.at(-w, up), UP2, SILT);
            for (const k of [1, -1]) o.wall(far2, p.at(k * w), q.at(k * w), -0.7, up, k > 0 ? p.r : p.l, SILT, 0.8);
          }
        }
        p = q;
      }
      for (const k of [1, -1]) {
        if (kerb[k][1] - kerb[k][0] < 1e-3) continue;
        S2 = steps(s, kerb[k][0], kerb[k][1], !far2);
        p = section(s, S2[0]);
        for (let i = 1; i < S2.length; i++) {
          const q = section(s, S2[i]);
          if (inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2) && !(s.face & (k > 0 ? 1 : 2) && onRoad(s, p.at(k * (T2.hw + T2.tw) / 2), q.at(k * (T2.hw + T2.tw) / 2)))) {
            const n3 = k > 0 ? p.r : p.l, back2 = k > 0 ? p.l : p.r;
            o.quad(far2, p.at(k * T2.hw, ch), p.at(k * T2.tw, ch), q.at(k * T2.tw, ch), q.at(k * T2.hw, ch), UP2, col);
            if (!far2 && ch > 0.01) o.wall(far2, p.at(k * T2.hw), q.at(k * T2.hw), s.slip ? -0.12 : 0, ch, back2, col, 1.25);
            if (s.k === 0) !far2 && o.wall(far2, p.at(k * T2.tw), q.at(k * T2.tw), -0.1, ch, n3, col, 0.8);
            else if (s.k === 1) deck(o, far2, p.at(k * T2.tw), q.at(k * T2.tw), n3, back2, T2, ch, S2[i] - S2[i - 1]);
            else {
              o.wall(far2, p.at(k * T2.tw), q.at(k * T2.tw), ch, BORE, back2, CONC, 1.5);
              if (!far2) o.wall(far2, p.at(k * (T2.tw - 2e-3)), q.at(k * (T2.tw - 2e-3)), BORE * 0.78, BORE * 0.86, back2, [4, 3.4, 2.4]);
            }
          }
          p = q;
        }
      }
    }
    if (s.k === 1) {
      o.bridge = true;
      const n3 = s.arc ? 0 : Math.max(1, Math.round(L2 / 2.4));
      for (let i = 0; i < n3; i++) pier(o, b, section(s, L2 * (i + 0.5) / n3), T2, s);
    }
    const put3 = (gap, fn) => {
      const n3 = Math.max(1, Math.round((e - a) / gap));
      if (e - a > 0.5) for (let i = 0; i < n3; i++) {
        const p = section(s, a + (e - a) * (i + 0.5) / n3), x = Math.floor(p.x), y = Math.floor(p.y);
        if (s.k === 0 && inMap(x, y) && W.over[idx(x, y)]) continue;
        if (inBlock(b, p.x, p.y)) fn(p, i);
      }
    };
    const lamp2 = (p, k, off, up) => {
      const A2 = p.at(k * off, up);
      o.lamps.push([A2[0] - HALF, A2[1], A2[2] - HALF, Math.atan2(p.ty * k, -p.tx * k)]);
    };
    if (s.k < 2 && T2.cls > 2) put3(3, (p) => {
      for (const k of T2.hw < 0.5 ? [1, -1] : [1, -1]) lamp2(p, k, T2.tw - 0.03, ch - 0.01);
    });
    else if (s.k < 2 && T2.walk && T2.cls < 2) put3(1.6, (p, i) => lamp2(p, (i + s.id) % 2 ? 1 : -1, T2.hw + 0.04, ch));
    else if (s.k < 2 && T2.walk) put3(1.7, (p, i) => {
      for (const k of T2.hw > 0.5 ? [1, -1] : [i % 2 ? 1 : -1]) lamp2(p, k, T2.hw + 0.04, ch);
    });
    if (T2.trees && s.k === 0) {
      put3(0.55, (p, i) => {
        const A2 = p.at(0, CURB);
        o.med.push([A2[0] - HALF, A2[1], A2[2] - HALF, i]);
      });
      if (T2.trees > 1) put3(1.1, (p, i) => {
        for (const k of [1, -1]) {
          const A2 = p.at(k * (T2.tw - 0.1), ch);
          o.med.push([A2[0] - HALF, A2[1], A2[2] - HALF, i + 3]);
        }
      });
    }
    if (!T2.b && s.t < 10) put3(s.t === 8 ? 3 : 4, (p) => {
      for (let i = 0; i < T2.f; i++) arrow(o, p, laneOff(T2, i));
    });
  }
  var BALLAST = [0.2, 0.185, 0.17];
  var SLEEPER = [0.4, 0.34, 0.28];
  var STEEL = [0.2, 0.19, 0.18];
  var SHINE = [0.62, 0.62, 0.64];
  var GAUGE = 0.085;
  function railSeg(s, b, o) {
    const T2 = ROADS[s.t], L2 = s.g.L, offs = trackOff(T2), bw = T2.tw * 0.74, top2 = 0.035;
    const gaps = (s.xs || []).map((x) => [x.d - x.rw - 0.04, x.d + x.rw + 0.04]);
    const inGap = (d) => gaps.some(([a, e]) => d > a && d < e);
    const runs = [];
    let from = 0;
    for (const [a, e] of gaps.slice().sort((p, q) => p[0] - q[0])) {
      if (a > from + 1e-3) runs.push([from, Math.min(a, L2)]);
      from = Math.max(from, e);
    }
    if (from < L2 - 1e-3) runs.push([from, L2]);
    for (const far2 of [false, true]) {
      for (const [ra, rb] of runs) {
        const S2 = steps(s, ra, rb, !far2);
        let p = section(s, S2[0]);
        for (let i = 1; i < S2.length; i++) {
          const q = section(s, S2[i]);
          if (inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2)) {
            o.quad(far2, p.at(-bw, top2), p.at(bw, top2), q.at(bw, top2), q.at(-bw, top2), UP2, BALLAST);
            for (const k of [1, -1]) {
              const n3 = k > 0 ? p.r : p.l, back2 = k > 0 ? p.l : p.r;
              if (s.k === 0) o.quad(far2, p.at(k * bw, top2), p.at(k * T2.tw, -0.06), q.at(k * T2.tw, -0.06), q.at(k * bw, top2), [n3[0] * 0.6, 0.8, n3[2] * 0.6], BALLAST, 0.9);
              else if (s.k === 1) {
                o.quad(far2, p.at(k * bw, top2), p.at(k * T2.tw, top2), q.at(k * T2.tw, top2), q.at(k * bw, top2), UP2, DECKC, 0.9);
                deck(o, far2, p.at(k * T2.tw, top2), q.at(k * T2.tw, top2), n3, back2, T2, 0.06, S2[i] - S2[i - 1]);
              } else {
                o.quad(far2, p.at(k * bw, top2), p.at(k * T2.tw, top2), q.at(k * T2.tw, top2), q.at(k * bw, top2), UP2, CONC, 0.8);
                o.wall(far2, p.at(k * T2.tw), q.at(k * T2.tw), top2, BORE, back2, CONC, 1.5);
              }
            }
            under(o, far2, s, T2, p, q);
            for (const off of offs) {
              if (far2) {
                o.quad(far2, p.at(off - GAUGE - 0.01, top2 + 0.012), p.at(off + GAUGE + 0.01, top2 + 0.012), q.at(off + GAUGE + 0.01, top2 + 0.012), q.at(off - GAUGE - 0.01, top2 + 0.012), UP2, STEEL, 1.2);
                continue;
              }
              for (const g of [-GAUGE, GAUGE]) {
                const A2 = p.at(off + g - 8e-3, top2 + 0.04), B2 = p.at(off + g + 8e-3, top2 + 0.04), C3 = q.at(off + g + 8e-3, top2 + 0.04), D = q.at(off + g - 8e-3, top2 + 0.04);
                o.quad(far2, A2, B2, C3, D, UP2, SHINE);
                o.wall(far2, p.at(off + g + 8e-3), q.at(off + g + 8e-3), top2 + 0.012, top2 + 0.04, p.r, STEEL);
                o.wall(far2, p.at(off + g - 8e-3), q.at(off + g - 8e-3), top2 + 0.012, top2 + 0.04, p.l, STEEL);
              }
            }
          }
          p = q;
        }
        if (!far2) for (let d = ra + 0.07; d < rb; d += 0.13) {
          const p2 = section(s, d);
          if (!inBlock(b, p2.x, p2.y)) continue;
          for (const off of offs) {
            const f2 = (u, v) => [p2.x - p2.ty * u + p2.tx * v, p2.h + top2 + 0.012, p2.y + p2.tx * u + p2.ty * v];
            o.quad(false, f2(off - 0.16, -0.025), f2(off + 0.16, -0.025), f2(off + 0.16, 0.025), f2(off - 0.16, 0.025), UP2, SLEEPER);
          }
        }
      }
      for (const [ga, gb] of gaps) {
        const a = Math.max(0, ga), e = Math.min(L2, gb);
        if (e - a < 0.02) continue;
        const p = section(s, a), q = section(s, e);
        if (!inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2)) continue;
        for (const off of offs) for (const g of [-GAUGE, GAUGE]) o.quad(far2, p.at(off + g - 0.012, 6e-3), p.at(off + g + 0.012, 6e-3), q.at(off + g + 0.012, 6e-3), q.at(off + g - 0.012, 6e-3), UP2, far2 ? STEEL : SHINE, far2 ? 1 : 0.8);
        if (!far2) for (const off of offs) o.quad(false, p.at(off - 0.13, 4e-3), p.at(off + 0.13, 4e-3), q.at(off + 0.13, 4e-3), q.at(off - 0.13, 4e-3), UP2, [0.4, 0.4, 0.39]);
      }
    }
    if (s.k === 1) {
      o.bridge = true;
      const n3 = Math.max(1, Math.round(L2 / 2.4));
      for (let i = 0; i < n3; i++) pier(o, b, section(s, L2 * (i + 0.5) / n3), T2, s);
    }
  }
  function railNode(n3, b, o) {
    if (!inBlock(b, n3.x, n3.y)) return;
    const A2 = n3.arms;
    if (A2.length === 1 && A2[0].s.k < 2) {
      const p = A2[0], T2 = p.T, c = -p.dy, s = p.dx;
      for (const far2 of [false, true]) for (const off of trackOff(T2)) {
        const x = n3.x - p.dy * off + p.dx * 0.12, y = n3.y + p.dx * off + p.dy * 0.12;
        o.box(far2, x, n3.h + 0.03, y, 0.14, 0.05, 0.12, c, -s, [0.62, 0.2, 0.14]);
        if (!far2) o.box(far2, x - p.dx * 0.06, n3.h + 0.12, y - p.dy * 0.06, 0.16, 0.012, 0.02, c, -s, [0.92, 0.9, 0.86]);
      }
    }
    if (A2.some((p) => p.s.k === 2) && A2.some((p) => p.s.k !== 2)) {
      for (const p of A2) if (p.s.k === 2) portal(n3, p, o);
    }
  }
  function arrow(o, p, off) {
    const P3 = (f2, r) => [p.x + p.tx * f2 - p.ty * (off + r), p.h + 3e-3, p.y + p.ty * f2 + p.tx * (off + r)];
    o.flat(P3(-0.14, -8e-3), P3(-0.14, 8e-3), P3(0.04, 8e-3), P3(0.04, -8e-3), 1);
    o.flat(P3(0.04, -0.032), P3(0.04, 0.032), P3(0.14, 0), null, 1);
  }
  function deck(o, far2, p, q, n3, back2, T2, ch, len2) {
    o.wall(far2, p, q, -0.1, ch, n3, DECKC, 0.8);
    const off = (a2, d2) => [a2[0] + back2[0] * d2, a2[1], a2[2] + back2[2] * d2];
    if (ch > 0.04) {
      const a2 = off(p, 0.03), b2 = off(q, 0.03);
      o.wall(far2, p, q, ch, 0.1, n3, CONC, 1.25);
      if (far2) return;
      o.wall(far2, a2, b2, ch, 0.1, back2, CONC, 1.35);
      o.quad(far2, [p[0], p[1] + 0.1, p[2]], [q[0], q[1] + 0.1, q[2]], [b2[0], b2[1] + 0.1, b2[2]], [a2[0], a2[1] + 0.1, a2[2]], UP2, CONC, 1.25);
      return;
    }
    if (far2) return;
    const a = off(p, 0.012), b = off(q, 0.012), c = off(p, 0.026), d = off(q, 0.026);
    o.wall(far2, a, b, 0.088, 0.102, n3, DECKC);
    o.wall(far2, c, d, 0.088, 0.102, back2, DECKC);
    o.quad(far2, [a[0], a[1] + 0.102, a[2]], [b[0], b[1] + 0.102, b[2]], [d[0], d[1] + 0.102, d[2]], [c[0], c[1] + 0.102, c[2]], UP2, DECKC);
    const m = Math.max(1, Math.round(len2 / 0.22)), l = Math.hypot(n3[0], n3[2]) || 1;
    for (let i = 0; i < m; i++) {
      const t3 = (i + 0.5) / m, x = lerp(a[0], b[0], t3) + back2[0] * 7e-3, y = lerp(a[1], b[1], t3), z = lerp(a[2], b[2], t3) + back2[2] * 7e-3;
      o.box(far2, x, y + ch, z, 6e-3, 6e-3, 0.09 - ch, n3[2] / l, n3[0] / l, DECKC, 1, false);
    }
  }
  function pier(o, b, p, T2, own2) {
    if (!inBlock(b, p.x, p.y)) return;
    const g = land(p.x, p.y), top2 = p.h - 0.1;
    if (top2 - g < 0.16) return;
    for (const s2 of around(p.x, p.y, 1)) if (s2 !== own2 && s2.k < 2 && high(s2, project(s2.g, p.x, p.y).s) < p.h - 0.2 && project(s2.g, p.x, p.y).d < ROADS[s2.t].tw + 0.08) return;
    const wet2 = g < -0.05, base2 = g - 0.3, c = p.tx, s = p.ty;
    for (const far2 of [false, true]) {
      const w = wet2 ? T2.tw * 0.62 : Math.min(0.1, T2.tw * 0.4);
      if (T2.tw > 0.7 && !wet2) for (const k of [-0.5, 0.5]) {
        const A2 = p.at(k * T2.tw);
        o.box(far2, A2[0], base2, A2[2], 0.085, 0.085, top2 - base2, -s, c, CONC, 1.35, false);
      }
      else o.box(far2, p.x, base2, p.y, w, wet2 ? 0.1 : 0.085, top2 - base2, -s, c, CONC, 1.35, false);
      if (!wet2) o.box(far2, p.x, top2 - 0.07, p.y, T2.tw * 0.82, 0.1, 0.07, -s, c, CONC, 1.25);
    }
  }
  function mouth(p, t3 = p.s.trim[p.end]) {
    const s = p.s, L2 = s.g.L, q = pointAt(s, p.end ? L2 - t3 : t3), k = p.end ? -1 : 1, dx = q.tx * k, dy = q.ty * k;
    return { x: q.x, y: q.y, h: q.h, dx, dy, at: (o, up = 0) => [q.x - dy * o, q.h + up, q.y + dx * o] };
  }
  function corner2(a, b, da, db, K) {
    const cr = da.dx * db.dy - da.dy * db.dx, ex = b[0] - a[0], ez = b[2] - a[2], gap = Math.hypot(ex, ez);
    let cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2;
    if (Math.abs(cr) > 0.09) {
      const t3 = (ex * db.dy - ez * db.dx) / cr;
      const u = (ex * da.dy - ez * da.dx) / cr;
      if (t3 < 0.02 && u < 0.02 && t3 > -4 * gap - 0.5 && u > -4 * gap - 0.5) {
        cx = a[0] + da.dx * t3;
        cz = a[2] + da.dy * t3;
      }
    } else K = 1;
    if (gap < 0.03) K = 1;
    const P3 = [];
    for (let i = 0; i <= K; i++) {
      const t3 = i / K, s = 1 - t3;
      P3.push([s * s * a[0] + 2 * s * t3 * cx + t3 * t3 * b[0], lerp(a[1], b[1], t3), s * s * a[2] + 2 * s * t3 * cz + t3 * t3 * b[2]]);
    }
    return P3;
  }
  var side = (p, q, sg) => {
    const x = q[2] - p[2], z = -(q[0] - p[0]), l = Math.hypot(x, z) || 1;
    return [x / l * sg, 0, z / l * sg];
  };
  function bendOf(n3) {
    const [p, q] = n3.arms, sp = p.s, sq = q.s, m = mouth(p), w = mouth(q), flip2 = p.end === 0, a = flip2 ? w : m, b = flip2 ? m : w;
    if (sp.k === sq.k) return [arcSeg(a, n3, b, sp.t, sp.k, sp)];
    const half = (u, v) => ({ x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 }), c = { ...half(half(a, n3), half(n3, b)), h: (a.h + b.h) / 2 }, A2 = flip2 ? sq : sp, B = flip2 ? sp : sq;
    return [arcSeg(a, half(a, n3), c, A2.t, A2.k === 2 ? 0 : A2.k, A2), arcSeg(c, half(n3, b), b, B.t, B.k === 2 ? 0 : B.k, B)];
  }
  function arcSeg(a, c, b, t3, k, like) {
    const g = curveTable(a, c, b), m = (b.h - a.h) / g.L;
    return { id: like.id, t: t3, k, g, ha: a.h, hb: b.h, ma: m, mb: m, trim: [0, 0], side: [[0, 0], [0, 0]], slip: 0, face: 0, arc: 1 };
  }
  function lateral(q, P3) {
    const e = project(q.s.g, P3[0], P3[2]), c = pointAt(q.s, e.s), k = q.end ? -1 : 1;
    return { off: ((P3[2] - c.y) * c.tx - (P3[0] - c.x) * c.ty) * k, h: c.h, tx: c.tx, ty: c.ty };
  }
  function blend(p, q, P3) {
    if (!q || leads(p, q)) return P3;
    const l = lateral(q, P3), f2 = 1 - clamp((Math.abs(l.off) - q.T.hw) / 0.2, 0, 1);
    return f2 ? [P3[0], lerp(P3[1], l.h, f2), P3[2]] : P3;
  }
  var sides = (p) => {
    const A2 = net.n.get(p.end ? p.s.b : p.s.a).arms, i = A2.indexOf(p), b = A2[(i + A2.length - 1) % A2.length];
    return { [-1]: b.next < 0.75 ? b : null, 1: p.next < 0.75 ? A2[(i + 1) % A2.length] : null };
  };
  function apron(o, far2, p) {
    const s = p.s, T2 = p.T, t3 = s.trim[p.end], S2 = sides(p), K = Math.max(1, Math.ceil(t3 / (far2 ? 1 : 0.3))), [u0, u1] = cols[s.t];
    const reach2 = (m, side2, w, f2) => {
      const q = S2[side2];
      if (!q || leads(p, q)) return side2 * w;
      const l = lateral(q, m.at(side2 * w)), off = l.off * side2 - (f2 ? q.T.tw : q.T.hw);
      return off > 0 ? side2 * Math.max(0, w - off / Math.max(0.6, Math.abs(l.tx * m.dx + l.ty * m.dy))) : side2 * w;
    };
    const row2 = (m) => {
      const a = reach2(m, -1, T2.hw), c = reach2(m, 1, T2.hw), R3 = [];
      for (let i = 0; i <= 6; i++) {
        const P3 = m.at(lerp(a, c, i / 6));
        R3.push(blend(p, S2[-1], blend(p, S2[1], P3)));
      }
      return R3;
    };
    let u = mouth(p, 0), U2 = far2 ? null : row2(u);
    for (let j = 1; j <= K; j++) {
      const v = mouth(p, t3 * j / K), V2 = far2 ? null : row2(v);
      if (!far2) for (let i = 0; i < 6; i++) {
        o.flat(U2[i], U2[i + 1], V2[i + 1], V2[i]);
        if (!p.main) continue;
        const up = (q) => [q[0], q[1] + 3e-3, q[2]], x = (m, q) => lerp(u0, u1, 0.5 + ((q[2] - m.y) * m.dx - (q[0] - m.x) * m.dy) * (p.end ? -1 : 1) / T2.hw / 2);
        const d0 = t3 * (j - 1) / K, d1 = t3 * j / K, v0 = (p.end ? s.g.L - d0 : d0) / PERIOD, v1 = (p.end ? s.g.L - d1 : d1) / PERIOD, [A2, B, C3, D] = [U2[i], U2[i + 1], V2[i + 1], V2[i]].map(up), a = [x(u, A2), v0], b = [x(u, B), v0], c = [x(v, C3), v1], e = [x(v, D), v1];
        o.road(A2, B, C3, a, b, c, 1);
        o.road(A2, C3, D, a, c, e, 1);
      }
      if (s.k) {
        const h = s.k === 1 ? -0.1 : BORE;
        o.quad(far2, u.at(reach2(u, -1, T2.tw, 1), h), u.at(reach2(u, 1, T2.tw, 1), h), v.at(reach2(v, 1, T2.tw, 1), h), v.at(reach2(v, -1, T2.tw, 1), h), DOWN, CONC, 0.7);
      }
      u = v;
      U2 = V2;
    }
  }
  function nose(o, far2, p, q) {
    const t3 = Math.min(p.s.side[p.end][1], q.s.side[q.end][0]), n3 = Math.max(2, Math.ceil(t3 / 0.3)), up = p.s.k === 1 && q.s.k === 1, low2 = (v) => [v[0], v[1] - 0.1, v[2]];
    let a = null, b = null;
    for (let i = 0; i <= n3; i++) {
      const m = mouth(p, t3 * i / n3), w = mouth(q, t3 * i / n3), c = blend(p, q, m.at(p.T.hw)), d = blend(q, p, w.at(-q.T.hw));
      const open2 = (d[0] - c[0]) * -m.dy + (d[2] - c[2]) * m.dx > 0, mid4 = lerp3(c, d, 0.5);
      if (open2 && a) {
        if (!far2) o.flat(a, b, d, c);
        if (up) o.quad(far2, low2(a), low2(b), low2(d), low2(c), DOWN, CONC, 0.7);
      }
      if (open2 && i === n3) {
        const ch = Math.max(edge(p.T), edge(q.T)), r = [-(m.dx + w.dx), 0, -(m.dy + w.dy)], l = Math.hypot(r[0], r[2]) || 1, f2 = [r[0] / l, 0, r[2] / l];
        if (ch > 0.01) o.wall(far2, c, d, 0, ch, f2, tint(p.T, p.s.k), 1.25);
        if (up) o.wall(far2, c, d, -0.1, 0, f2.map((v) => -v), CONC, 1.25);
      }
      a = open2 ? c : mid4;
      b = open2 ? d : mid4;
    }
  }
  var lerp3 = (a, b, f2) => [lerp(a[0], b[0], f2), lerp(a[1], b[1], f2), lerp(a[2], b[2], f2)];
  function taper(a, b, da, db, K) {
    const l = Math.hypot(a[0] - b[0], a[2] - b[2]), P3 = [];
    for (let i = 0; i <= K; i++) {
      const t3 = i / K, u = t3 * t3 * (3 - 2 * t3), v = t3 * (1 - t3) * (1 - t3) * l, w = t3 * t3 * (t3 - 1) * l;
      P3.push([lerp(a[0], b[0], u) - da.dx * v + db.dx * w, lerp(a[1], b[1], t3), lerp(a[2], b[2], u) - da.dy * v + db.dy * w]);
    }
    return P3;
  }
  function junction(n3, b, o) {
    if (!inBlock(b, n3.x, n3.y)) return;
    const A2 = n3.arms;
    if (n3.kind === "end") {
      if (n3.out) return;
      const p = A2[0], T2 = p.T, m = mouth(p), k = p.s.k;
      if (k === 2) return;
      for (const far2 of [false, true]) {
        const K = far2 ? 4 : 10, R3 = (r, i, up2) => {
          const t3 = Math.PI * i / K, c = Math.cos(t3) * r, s = Math.sin(t3) * r;
          return [m.x - m.dy * c - m.dx * s, m.h + up2, m.y + m.dx * c - m.dy * s];
        };
        const ch = edge(T2), col = tint(T2, k);
        for (let i = 0; i < K; i++) {
          const a = R3(T2.hw, i, 0), c = R3(T2.hw, i + 1, 0), a2 = R3(T2.tw, i, 0), c2 = R3(T2.tw, i + 1, 0), out = side(a, c, 1), inn = out.map((v) => -v);
          const face = out[0] * (a[0] - m.x) + out[2] * (a[2] - m.y) > 0 ? out : inn, rear = face.map((v) => -v);
          if (!far2) {
            const C4 = [m.x, m.h, m.y], up2 = (a[2] - C4[2]) * (c[0] - C4[0]) - (a[0] - C4[0]) * (c[2] - C4[2]) > 0;
            o.flat(C4, up2 ? a : c, up2 ? c : a);
          }
          const L2 = (q, e) => [q[0], q[1] + e, q[2]];
          o.quad(far2, L2(a, ch), L2(a2, ch), L2(c2, ch), L2(c, ch), UP2, col);
          if (!far2 && ch > 0.01) o.wall(far2, a, c, 0, ch, rear, col, 1.25);
          if (k === 1) deck(o, far2, a2, c2, face, rear, T2, ch, 0.2);
          else if (!far2) o.wall(far2, a2, c2, -0.1, ch, face, col, 0.8);
          if (k === 1) o.tri(far2, [m.x, m.h - 0.1, m.y], L2(a2, -0.1), L2(c2, -0.1), DOWN, CONC, 0.7);
        }
      }
      if (k === 1) {
        o.bridge = true;
        pier(o, b, section(p.s, p.end ? p.s.g.L : 0), T2, p.s);
      }
      return;
    }
    if (n3.kind === "bend") {
      for (const s of bendOf(n3)) segment(s, null, o);
      if (A2.some((p) => p.s.k !== 2)) {
        for (const p of A2) if (p.s.k === 2) portal(n3, p, o);
      }
      return;
    }
    const M3 = A2.map((p) => mouth(p)), up = A2.every((p) => p.s.k === 1), deep = A2.every((p) => p.s.k === 2), C3 = [n3.x, n3.h, n3.y];
    if (n3.kind !== "run") {
      for (const far2 of [false, true]) for (let i = 0; i < A2.length; i++) {
        const j = (i + 1) % A2.length, p = A2[i], q = A2[j];
        if (n3.slips) {
          if (i === 0) for (const e of A2) apron(o, far2, e);
          if (p.next < 0.75) {
            nose(o, far2, p, q);
            continue;
          }
        }
        const m = n3.slips ? mouth(p, p.s.side[p.end][1]) : M3[i], w = n3.slips ? mouth(q, q.s.side[q.end][0]) : M3[j], ca = edge(p.T), cb = edge(q.T), col = tint(p.T.walk ? p.T : q.T, up);
        const S0 = n3.slips ? sides(p) : 0, S1 = n3.slips ? sides(q) : 0, wide2 = S1 && S1[1] && q.s.side[q.end][0] > 0.3 ? [S1[1], -1, q.s.side[q.end][0]] : S0 && S0[-1] && p.s.side[p.end][1] > 0.3 ? [S0[-1], 1, p.s.side[p.end][1]] : null;
        const follow = (a, b2, w0) => {
          const [x, sg, len2] = wide2, e = (d) => mouth(x, d).at(sg * (w0 ? x.T.tw : x.T.hw)), N2 = Math.ceil(len2 / (far2 ? 1.2 : 0.4)), [u, v] = sg < 0 ? [a, b2] : [b2, a], e0 = e(0), e1 = e(len2), P3 = [];
          for (let i2 = 0; i2 <= N2; i2++) {
            const c = e(len2 * i2 / N2), f2 = i2 / N2;
            P3.push(c.map((z, k) => z + lerp(u[k] - e0[k], v[k] - e1[k], f2)));
          }
          return sg < 0 ? P3 : P3.reverse();
        };
        const shape2 = wide2 ? (a, b2, x, y, K2) => follow(a, b2, K2 < 0) : n3.kind === "join" ? taper : corner2, inner = shape2(m.at(p.T.hw), w.at(-q.T.hw), m, w, far2 ? 2 : n3.kind === "join" ? 8 : 6), outer = shape2(m.at(p.T.tw), w.at(-q.T.tw), m, w, wide2 ? -1 : inner.length - 1), K = inner.length - 1;
        if (!far2) {
          if (!n3.slips) o.flat(C3, m.at(-p.T.hw), m.at(p.T.hw));
          const z = n3.slips ? 8e-3 : 0, dn = (v) => [v[0], v[1] - z, v[2]];
          if (wide2) {
            const N2 = wide2[1] < 0 ? 0 : K, E2 = inner.map((_, i2) => dn(mouth(wide2[0], wide2[2] * (wide2[1] < 0 ? i2 : K - i2) / K).at(wide2[1] * (wide2[0].T.hw - 0.05))));
            for (let e = 0; e < K; e++) o.flat(E2[e], dn(inner[e]), dn(inner[e + 1]), E2[e + 1]);
            o.flat(dn(C3), E2[N2], dn(inner[N2]));
          } else for (let e = 0; e < K; e++) o.flat(dn(C3), dn(inner[e]), dn(inner[e + 1]));
        }
        for (let e = 0; e < K; e++) {
          const c0 = lerp(ca, cb, e / K), c1 = lerp(ca, cb, (e + 1) / K), a = inner[e], c = inner[e + 1], a2 = outer[Math.min(e, outer.length - 1)], c2 = outer[Math.min(e + 1, outer.length - 1)], L2 = (v, h) => [v[0], v[1] + h, v[2]];
          if (p.T.walk || q.T.walk || ca > 0.01 && cb > 0.01 || p.T.cls === q.T.cls) o.quad(far2, L2(a, c0), L2(a2, c0), L2(c2, c1), L2(c, c1), UP2, col);
          const f2 = side(a, c, 1), t3 = f2[0] * (a[0] - a2[0]) + f2[2] * (a[2] - a2[2]) > 0 ? f2 : f2.map((v) => -v), r = t3.map((v) => -v);
          if (!far2 && Math.max(c0, c1) > 0.01) o.quad(far2, L2(a, n3.slips ? -0.12 : 0), L2(c, n3.slips ? -0.12 : 0), L2(c, c1), L2(a, c0), t3, col, 1.25);
          if (up) deck(o, far2, a2, c2, r, t3, ca < cb ? p.T : q.T, Math.min(c0, c1), Math.hypot(a2[0] - c2[0], a2[2] - c2[2]));
          else if (deep) o.wall(far2, a2, c2, 0, BORE, t3, CONC, 1.5);
          else if (!far2) o.quad(far2, L2(a2, -0.1), L2(c2, -0.1), L2(c2, c1), L2(a2, c0), r, col, 0.8);
          if (up) o.tri(far2, L2(C3, -0.1), L2(a2, -0.1), L2(c2, -0.1), DOWN, CONC, 0.7);
          if (deep) o.tri(far2, L2(C3, BORE), L2(a2, BORE), L2(c2, BORE), DOWN, CONC);
        }
        if (up && !n3.slips) o.tri(far2, [C3[0], C3[1] - 0.1, C3[2]], m.at(-p.T.tw, -0.1), m.at(p.T.tw, -0.1), DOWN, CONC, 0.7);
        if (deep) o.tri(far2, [C3[0], C3[1] + BORE, C3[2]], m.at(-p.T.tw, BORE), m.at(p.T.tw, BORE), DOWN, CONC);
      }
      if (up) {
        o.bridge = true;
        const big = A2.reduce((s, p) => p.T.tw > s.T.tw ? p : s);
        pier(o, b, section(big.s, big.end ? big.s.g.L : 0), n3.slips ? { ...big.T, tw: big.T.tw * 0.8 } : big.T, big.s);
      }
    }
    if (n3.kind === "join" && (A2[0].T.trees || A2[1].T.trees) && A2[0].T.b && A2[1].T.b) {
      const w = (p) => p.T.trees ? p.T.med - 8e-3 : 4e-3, [m, v] = M3, wa = w(A2[0]), wb = w(A2[1]), L2 = (q) => [q[0], q[1] + CURB, q[2]];
      for (const far2 of [false, true]) {
        const K = far2 ? 2 : 8, a = taper(m.at(wa), v.at(-wb), m, v, K), c = taper(m.at(-wa), v.at(wb), m, v, K);
        for (let i = 0; i < K; i++) {
          o.quad(far2, L2(c[i]), L2(a[i]), L2(a[i + 1]), L2(c[i + 1]), UP2, LAWN);
          for (const [x, y] of [[a, c], [c, a]]) {
            const f2 = [x[i][0] - y[i][0], 0, x[i][2] - y[i][2]], l = Math.hypot(f2[0], f2[2]) || 1;
            o.wall(far2, x[i], x[i + 1], 0, CURB, f2.map((z) => z / l), PAVE, 1.2);
          }
        }
      }
    }
    if (n3.kind !== "cross") {
      for (const p of A2) if (p.s.k === 2 && A2.some((q) => q.s.k !== 2)) portal(n3, p, o);
    }
    if (n3.kind !== "cross") return;
    A2.forEach((p, i) => {
      const T2 = p.T, s = p.s, room = s.g.L - s.trim[0] - s.trim[1], t3 = s.trim[p.end], ins = T2.b > 0 || p.end === 1;
      const Q4 = (d) => {
        const q = pointAt(s, p.end ? s.g.L - t3 - d : t3 + d), k = p.end ? -1 : 1;
        return (off) => [q.x - q.ty * k * off, q.h + 3e-3, q.y + q.tx * k * off];
      };
      const bar2 = (d0, d1, o0, o1) => {
        const a = Q4(d0), c = Q4(d1);
        o.flat(a(o0), a(o1), c(o1), c(o0), 1);
      };
      if (room > 0.5 && T2.walk && n3.ctl && !s.ring && !n3.slips) {
        for (let x = -T2.hw + 0.03; x < T2.hw - 0.04; x += 0.075) if (Math.abs(x + 0.02) > T2.med) bar2(0.02, 0.1, x, x + 0.042);
      }
      if (ins && room > 0.4 && n3.ctl) {
        const minor = n3.ctl !== 2 || (n3.slips ? !p.main : T2.cls < Math.max(...A2.map((q) => q.T.cls))), a = T2.b ? -T2.hw + 0.015 : -T2.hw + 0.015, c = T2.b ? -T2.med - 0.01 : T2.hw - 0.015;
        if (n3.ctl === 4 ? !s.ring : n3.ctl === 2 && minor) for (let x = a; x < c - 0.02; x += 0.06) bar2(0.13, 0.15, x, x + 0.036);
        else if (n3.ctl !== 4 && minor) bar2(0.13, 0.152, a, c);
      }
      if (n3.ctl === 1 && ins) {
        const q = Q4(0.07), v = q(T2.hw + 0.045), m = M3[i];
        o.sig.push({ n: n3.id, g: p.sg, p: [v[0] - HALF, v[1] + edge(T2) - 3e-3, v[2] - HALF], r: Math.atan2(m.dx, m.dy) });
      }
    });
  }
  function portal(n0, p, o) {
    const t3 = p.s.trim[p.end], n3 = { x: n0.x + p.dx * t3, y: n0.y + p.dy * t3, h: n0.h };
    const T2 = p.T, c = -p.dy, s = p.dx;
    const col = [0.62, 0.58, 0.52];
    for (const far2 of [false, true]) {
      for (const k of [-1, 1]) {
        const r = k * (T2.tw + 0.3);
        o.box(far2, n3.x - p.dy * r + p.dx * 0.05, n3.h - 0.3, n3.y + p.dx * r + p.dy * 0.05, 0.3, 0.09, 0.76, c, -s, col);
      }
      o.box(far2, n3.x + p.dx * 0.05, n3.h + BORE, n3.y + p.dy * 0.05, T2.tw, 0.09, 0.16, c, -s, col);
      o.box(far2, n3.x + p.dx * 0.05, n3.h + 0.46, n3.y + p.dy * 0.05, T2.tw + 0.62, 0.11, 0.03, c, -s, col, 1.2);
    }
  }
  function holes() {
    const M3 = [];
    for (const n3 of net.n.values()) if (n3.kind !== "cross") {
      for (const p of n3.arms) if (p.s.k === 2 && n3.arms.some((q) => q.s.k !== 2)) {
        const o2 = n3.arms.find((q) => q.s.k !== 2);
        const t3 = p.s.trim[p.end];
        M3.push({ near: [...around(n3.x + p.dx * t3, n3.y + p.dy * t3, 4)].filter((s) => s.k < 2), x: n3.x + p.dx * t3, y: n3.y + p.dy * t3, h: n3.h, dx: p.dx, dy: p.dy, w: p.T.tw, g: Math.max(0, (high(o2.s, o2.end ? o2.s.g.L - 1.5 : Math.min(1.5, o2.s.g.L)) - n3.h) / 1.5) });
      }
    }
    for (const n3 of net.rn.values()) for (const p of n3.arms) if (p.s.k === 2 && n3.arms.some((q) => q.s.k !== 2)) {
      const o2 = n3.arms.find((q) => q.s.k !== 2);
      M3.push({ near: [...around(n3.x, n3.y, 4), ...rails].filter((s) => s.k < 2 && s !== o2.s && Math.hypot(s.g.X[0] - n3.x, s.g.Y[0] - n3.y) < 12), x: n3.x, y: n3.y, h: n3.h, dx: p.dx, dy: p.dy, w: p.T.tw, g: Math.max(0, (high(o2.s, o2.end ? o2.s.g.L - 1.5 : Math.min(1.5, o2.s.g.L)) - n3.h) / 1.5) });
    }
    const local = (m, u, v) => {
      const a = u - m.x, b = v - m.y;
      return [a * m.dx + b * m.dy, Math.abs(-a * m.dy + b * m.dx)];
    };
    const shape2 = (u, v, h) => {
      for (const m of M3) {
        const [f2, r] = local(m, u, v);
        if (f2 < -2.2 || f2 > 2.4 || r > m.w + 1.6) continue;
        const bank = Math.max(0, r - m.w - 0.1) * 2.4;
        if (f2 <= 0.04) h = Math.min(h, m.h - 0.035 - f2 * m.g + bank);
        else {
          let up = m.h + BORE + 0.15 - Math.max(0, r - m.w - 0.45) * 2.4 - Math.max(0, f2 - 1) * 1.2;
          if (up > h) for (const s of m.near) {
            const q = project(s.g, u, v), d = q.d - ROADS[s.t].tw;
            if (d < 0.5 && q.s > 0.02 && q.s < s.g.L - 0.02) up = Math.min(up, high(s, q.s) - (s.k ? 0.14 : 0.06) + Math.max(0, d) * 2.4);
          }
          h = Math.max(h, up);
        }
      }
      return h;
    };
    const inside2 = (u, v) => M3.some((m) => {
      const [f2, r] = local(m, u, v);
      return f2 > -0.09 && f2 < 0.14 && r < m.w;
    });
    const T2 = /* @__PURE__ */ new Set(), P3 = [], N2 = [], K = 12;
    for (const m of M3) for (let y = Math.floor(m.y - 4); y <= m.y + 4; y++) for (let x = Math.floor(m.x - 4); x <= m.x + 4; x++) {
      const id = x + "," + y, [f2, r] = local(m, x + 0.5, y + 0.5);
      if (T2.has(id) || f2 < -1.8 || f2 > 2 || r > m.w + 1.6) continue;
      T2.add(id);
      const H = [land(x, y), land(x + 1, y), land(x, y + 1), land(x + 1, y + 1)], raw = (u, v) => v >= u ? H[0] + (H[2] - H[0]) * v + (H[3] - H[2]) * u : H[0] + (H[1] - H[0]) * u + (H[3] - H[1]) * v;
      const at4 = (u, v) => shape2(x + u, y + v, raw(u, v)), any = (u, v) => shape2(u, v, land(u, v));
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        const c = [i / K, j / K, (i + 1) / K, (j + 1) / K];
        if (inside2(x + (c[0] + c[2]) / 2, y + (c[1] + c[3]) / 2)) continue;
        for (const [u, v] of [[0, 1], [0, 3], [2, 3], [0, 1], [2, 3], [2, 1]].map(([a, b]) => [c[a], c[b]])) {
          P3.push(x + u - HALF, at4(u, v), y + v - HALF);
          const e = 0.12, X = x + u, Y = y + v, dx = (any(X - e, Y) - any(X + e, Y)) / (2 * e), dz = (any(X, Y - e) - any(X, Y + e)) / (2 * e), l = Math.hypot(dx, 1, dz);
          N2.push(dx / l, 1 / l, dz / l);
        }
      }
    }
    const o = { tiles: T2, P: P3, N: N2 };
    cutBanks(o);
    return o;
  }
  function island(r, o) {
    const K = 28, P3 = (q, i, h) => [r.x + Math.cos(i / K * 6.28319) * q, r.h + h, r.y + Math.sin(i / K * 6.28319) * q], R3 = r.r - ROADS[r.r > 2 ? 11 : 10].tw + 0.02;
    for (const far2 of [false, true]) for (let i = 0; i < K; i += far2 ? 2 : 1) {
      const e = far2 ? 2 : 1;
      o.quad(far2, P3(R3, i, CURB - 2e-3), P3(R3, i + e, CURB - 2e-3), P3(R3 * 0.45, i + e, 0.09), P3(R3 * 0.45, i, 0.09), UP2, LAWN);
      o.tri(far2, P3(R3 * 0.45, i, 0.09), P3(R3 * 0.45, i + e, 0.09), P3(0, 0, 0.12), UP2, LAWN, 1.15);
    }
    const m = r.r > 2 ? 9 : 4;
    for (let i = 0; i < m; i++) {
      const a = i / m * 6.283 + 0.4, q = i % 3 && m > 4 ? R3 * 0.62 : R3 * 0.3;
      o.med.push([r.x + Math.cos(a) * q - HALF, r.h + 0.06, r.y + Math.sin(a) * q - HALF, i, 1.25]);
    }
  }
  var hashS = (t3) => {
    let h = 7;
    for (let i = 0; i < t3.length; i++) h = Math.imul(h, 31) + t3.charCodeAt(i) | 0;
    return h;
  };
  var r2 = (v) => Math.round(v * 500);
  var RoadLayer = class {
    constructor(scene, mat2, walkMat) {
      const mk = (m, layer) => {
        const q = new THREE.Mesh(new THREE.BufferGeometry(), m);
        q.frustumCulled = false;
        q.layers.set(layer);
        q.receiveShadow = true;
        q.visible = false;
        scene.add(q);
        return q;
      };
      this.a = mk(mat2, 0);
      this.b = mk(walkMat, 0);
      this.s = mk(walkMat, SHADOW);
      this.s.castShadow = true;
      this.pa = new Picked(this.a);
      this.pb = new Picked(this.b);
      this.ps = new Picked(this.s);
      this.lamps = [];
      this.signals = [];
      this.blk = blocks.map(() => null);
      this.sum = blocks.map(() => 0);
      this.gen = 0;
      this.dirt = true;
    }
    drop(scene) {
      for (const m of [this.a, this.b, this.s]) {
        scene.remove(m);
        m.geometry.dispose();
      }
    }
    // redo: blocks whose ground height changed
    build(redo) {
      const D = /* @__PURE__ */ new Set(), now = blocks.map(() => 0), S2 = blocks.map(() => /* @__PURE__ */ new Set()), J = blocks.map(() => []), I2 = blocks.map(() => []), Q4 = blocks.map(() => []), p = {};
      for (const s of [...list, ...rails]) {
        const h = hashS([s.key, s.t, s.k, s.ring, s.slip, (s.xs || []).map((x) => r2(x.d) + "/" + r2(x.rw)).join(":"), s.side.flat().map(r2), r2(s.ha), r2(s.hb), r2(s.ma), r2(s.mb), r2(s.trim[0]), r2(s.trim[1])].join()), n3 = Math.ceil(s.g.L / 1) + 1;
        s.sg_ = h;
        for (let i = 0; i <= n3; i++) {
          along(s.g, s.g.L * i / n3, p);
          const b = blockAt(p.x - HALF, p.y - HALF).id;
          if (S2[b].has(s)) continue;
          S2[b].add(s);
          now[b] = now[b] + h | 0;
        }
      }
      for (const n3 of net.n.values()) {
        const b = blockAt(n3.x - HALF, n3.y - HALF).id;
        J[b].push(n3);
        now[b] = now[b] + hashS(n3.ctl + "," + n3.arms.map((a) => a.s.sg_ + a.end).join()) * 3 | 0;
      }
      const RN = blocks.map(() => []);
      for (const n3 of net.rn.values()) {
        const b = blockAt(n3.x - HALF, n3.y - HALF).id;
        RN[b].push(n3);
        now[b] = now[b] + hashS(n3.arms.map((a) => a.s.sg_ + a.end).join()) * 11 | 0;
      }
      for (const r of net.rb) {
        const b = blockAt(r.x - HALF, r.y - HALF).id;
        I2[b].push(r);
        now[b] = now[b] + hashS([r.x, r.y, r.r, r.h].join()) * 5 | 0;
      }
      for (const c of net.cn) for (const q of quaysOf(c)) {
        const b = blockAt(q.m.x - HALF, q.m.y - HALF).id;
        Q4[b].push(q);
        now[b] = now[b] + hashS([r2(q.m.x), r2(q.m.y), r2(q.m.nx)].join()) * 7 | 0;
      }
      for (const b of blocks) if (now[b.id] !== this.sum[b.id]) D.add(b.id);
      for (const id of redo || []) if (this.blk[id]) D.add(id);
      this.sum = now;
      if (!D.size) return false;
      for (const id of D) {
        const b = blocks[id], o = new Out();
        for (const s of S2[id]) (isRail(s.t) ? railSeg : segment)(s, b, o);
        for (const n3 of RN[id]) railNode(n3, b, o);
        for (const n3 of J[id]) junction(n3, b, o);
        for (const r of I2[id]) island(r, o);
        for (const q of Q4[id]) drawQuay(q, o);
        for (const k of ["ap", "an", "au", "dp", "dn", "du", "bp", "bn", "bc", "cp", "cn", "cc"]) o[k] = new Float32Array(o[k]);
        this.blk[id] = o.ap.length || o.bp.length ? o : null;
      }
      this.lamps = [];
      this.signals = [];
      let na = 0, nb = 0;
      for (const o of this.blk) if (o) {
        o.a0 = na / 3;
        na += o.ap.length;
        o.d0 = na / 3;
        na += o.dp.length;
        o.b0 = nb / 3;
        nb += o.bp.length;
        o.c0 = nb / 3;
        nb += o.cp.length;
        for (const l of o.lamps) this.lamps.push(l);
        for (const l of o.sig) this.signals.push(l);
      }
      const fill = (n3, keys2, size) => {
        const r = new Float32Array(n3 / 3 * size);
        let at4 = 0;
        for (const o of this.blk) if (o) for (const k of keys2) {
          r.set(o[k], at4);
          at4 += o[k].length;
        }
        return new THREE.BufferAttribute(r, size);
      };
      const set = (P3, at4) => {
        const g = new THREE.BufferGeometry();
        for (const k in at4) g.setAttribute(k, at4[k]);
        P3.mesh.geometry.dispose();
        P3.mesh.geometry = g;
        P3.key = "";
      };
      set(this.pa, { position: fill(na, ["ap", "dp"], 3), normal: fill(na, ["an", "dn"], 3), uv: fill(na, ["au", "du"], 2) });
      const walk2 = { position: fill(nb, ["bp", "cp"], 3), normal: fill(nb, ["bn", "cn"], 3), color: fill(nb, ["bc", "cc"], 3) };
      set(this.pb, walk2);
      set(this.ps, walk2);
      this.gen++;
      this.dirt = true;
      this.redone = D;
      return true;
    }
    gather() {
      this.dirt = false;
      const A2 = [], B = [], S2 = [], near3 = V.q.l0 * 1.6;
      let ka = this.gen + ":", kb = ka, ks = ka;
      for (const b of blocks) {
        const o = this.blk[b.id];
        if (!o) continue;
        if (b.vis) {
          const n3 = b.d < near3;
          A2.push([o.a0, (o.ap.length + (n3 ? o.dp.length : 0)) / 3]);
          B.push(n3 ? [o.b0, o.bp.length / 3] : [o.c0, o.cp.length / 3]);
          ka += b.id + (n3 ? "n" : "f");
          kb += b.id + (n3 ? "n" : "f");
        }
        if (b.sh) {
          const n3 = b.d < V.q.sd;
          if (n3 || o.bridge) {
            S2.push(n3 ? [o.b0, o.bp.length / 3] : [o.c0, o.cp.length / 3]);
            ks += b.id + (n3 ? "n" : "f");
          }
        }
      }
      this.pa.set(A2, ka);
      this.pb.set(B, kb);
      this.ps.set(S2, ks);
    }
  };

  // src/pool.js
  var _m = new THREE.Matrix4();
  var _q = new THREE.Quaternion();
  var _p = new THREE.Vector3();
  var _s = new THREE.Vector3();
  var UP3 = new THREE.Vector3(0, 1, 0);
  var Pool = class {
    constructor(scene, geo, mat2, cap2 = 8, shadow = true) {
      this.scene = scene;
      this.src = geo;
      this.mat = mat2;
      this.n = 0;
      this.shadow = shadow;
      this.refs = [];
      this.make(cap2);
    }
    make(cap2) {
      const g = new THREE.BufferGeometry();
      for (const k in this.src.attributes) g.setAttribute(k, this.src.attributes[k]);
      const D = new THREE.InstancedBufferAttribute(new Float32Array(cap2 * 4), 4), S2 = new THREE.InstancedBufferAttribute(new Float32Array(cap2 * 4), 4);
      g.setAttribute("iData", D);
      g.setAttribute("iState", S2);
      const m = new THREE.InstancedMesh(g, this.mat, cap2);
      m.frustumCulled = false;
      m.castShadow = this.shadow;
      m.receiveShadow = true;
      if (this.shadow) m.layers.enable(1);
      for (const b of [m.instanceMatrix, D, S2]) b.setUsage(THREE.DynamicDrawUsage);
      if (this.mesh) {
        m.instanceMatrix.array.set(this.mesh.instanceMatrix.array);
        D.array.set(this.D.array);
        S2.array.set(this.S.array);
        this.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        this.mesh.dispose();
      }
      this.mesh = m;
      this.D = D;
      this.S = S2;
      this.cap = cap2;
      m.count = this.n;
      m.visible = this.n > 0;
      this.scene.add(m);
    }
    dirty() {
      this.mesh.instanceMatrix.needsUpdate = this.D.needsUpdate = this.S.needsUpdate = true;
    }
    add(ref) {
      if (this.n >= this.cap) this.make(this.cap * 2);
      const i = this.n++;
      this.refs[i] = ref;
      this.mesh.count = this.n;
      this.mesh.visible = true;
      if (ref) ref.slot = i;
      this.state(i, 1, 0, 0, 0);
      this.data(i, 1, 1, 1, 0);
      return i;
    }
    remove(i) {
      const l = --this.n;
      if (i !== l) {
        this.mesh.instanceMatrix.array.copyWithin(i * 16, l * 16, l * 16 + 16);
        this.D.array.copyWithin(i * 4, l * 4, l * 4 + 4);
        this.S.array.copyWithin(i * 4, l * 4, l * 4 + 4);
        const r = this.refs[l];
        this.refs[i] = r;
        if (r) r.slot = i;
      }
      this.refs.length = l;
      this.mesh.count = l;
      this.mesh.visible = l > 0;
      this.dirty();
    }
    clear() {
      this.n = 0;
      this.refs.length = 0;
      this.mesh.count = 0;
      this.mesh.visible = false;
    }
    put(i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
      const a = this.mesh.instanceMatrix.array, o = i * 16, c = Math.cos(ry), s = Math.sin(ry);
      a[o] = c * sx;
      a[o + 1] = 0;
      a[o + 2] = -s * sx;
      a[o + 3] = 0;
      a[o + 4] = 0;
      a[o + 5] = sy;
      a[o + 6] = 0;
      a[o + 7] = 0;
      a[o + 8] = s * sz;
      a[o + 9] = 0;
      a[o + 10] = c * sz;
      a[o + 11] = 0;
      a[o + 12] = x;
      a[o + 13] = y;
      a[o + 14] = z;
      a[o + 15] = 1;
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    putQ(i, x, y, z, ry, rx, rz, s = 1) {
      _m.compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), _s.set(s, s, s));
      _m.toArray(this.mesh.instanceMatrix.array, i * 16);
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    data(i, r, g, b, seed) {
      const a = this.D.array, o = i * 4;
      a[o] = r;
      a[o + 1] = g;
      a[o + 2] = b;
      a[o + 3] = seed;
      this.D.needsUpdate = true;
    }
    state(i, x, y, z, w) {
      const a = this.S.array, o = i * 4;
      a[o] = x;
      a[o + 1] = y;
      a[o + 2] = z;
      a[o + 3] = w;
      this.S.needsUpdate = true;
    }
  };

  // src/mats.js
  function noiseTex() {
    const S2 = 256, d = new Uint8Array(S2 * S2 * 4), lat = (p, s) => {
      const a = new Float32Array(p * p);
      let r = s;
      for (let i = 0; i < a.length; i++) {
        r = Math.imul(r ^ r >>> 15, 2246822519) + 2654435769 | 0;
        a[i] = ((r ^ r >>> 13) >>> 0) / 4294967296;
      }
      return a;
    };
    const layer = (p, s) => {
      const a = lat(p, s);
      return (x, y) => {
        const X = x / S2 * p, Y = y / S2 * p, xi = X | 0, yi = Y | 0;
        let u = X - xi, v = Y - yi;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        const A2 = (i, j) => a[j % p * p + i % p];
        return (A2(xi, yi) * (1 - u) + A2(xi + 1, yi) * u) * (1 - v) + (A2(xi, yi + 1) * (1 - u) + A2(xi + 1, yi + 1) * u) * v;
      };
    };
    const mk = (ps, s) => {
      const l = ps.map((p, i) => layer(p, s + i * 31));
      return (x, y) => {
        let r = 0, a = 0.5, t22 = 0;
        for (const f3 of l) {
          r += a * f3(x, y);
          t22 += a;
          a *= 0.55;
        }
        return r / t22;
      };
    };
    const f2 = [mk([4, 8, 16, 32], 1), mk([16, 32, 64], 91), mk([64, 128], 47), mk([8, 16, 32, 64, 128], 17)];
    for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) for (let c = 0; c < 4; c++) d[(y * S2 + x) * 4 + c] = f2[c](x, y) * 255;
    const t3 = new THREE.DataTexture(d, S2, S2);
    t3.wrapS = t3.wrapT = THREE.RepeatWrapping;
    t3.magFilter = THREE.LinearFilter;
    t3.minFilter = THREE.LinearMipmapLinearFilter;
    t3.generateMipmaps = true;
    t3.anisotropy = 4;
    t3.needsUpdate = true;
    return t3;
  }
  var tileTex = (f2 = THREE.LinearFilter) => {
    const t3 = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N);
    t3.magFilter = t3.minFilter = f2;
    t3.needsUpdate = true;
    return t3;
  };
  var U = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uLate: { value: 0 },
    uSnow: { value: 0 },
    uWet: { value: 0 },
    uOv: { value: 0 },
    uMap: { value: 128 },
    // tiles along one side
    uDry: { value: 0 },
    // desert
    uOvTex: { value: null },
    uZoneTex: { value: null },
    uZoneA: { value: 0 },
    uGrid: { value: 0 },
    uNoise: { value: noiseTex() },
    uCloud: { value: 0.3 },
    uDepth: { value: null },
    uSky: { value: new THREE.Color() },
    uHor: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color() }
  };
  onSize(() => {
    U.uOvTex.value?.dispose();
    U.uZoneTex.value?.dispose();
    U.uOvTex.value = tileTex();
    U.uZoneTex.value = tileTex(THREE.NearestFilter);
    U.uMap.value = N;
  });
  var common = (
    /*glsl*/
    `
uniform float uMap,uDry,uTime,uNight,uLate,uSnow,uWet,uOv,uZoneA,uGrid,uCloud; uniform sampler2D uOvTex,uZoneTex,uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float cloudSh(vec2 p){float n=texture2D(uNoise,p*.0045+uTime*vec2(.0011,.0005)).r;return smoothstep(.5,.68,n)*uCloud;}
vec3 overlay(vec3 c,vec2 w,float k){ if(uOv<=0.)return c; vec4 o=texture2D(uOvTex,(w+uMap*.5)/uMap); float l=dot(c,vec3(.3,.55,.15)); vec3 b=mix(vec3(.36+l*.45),o.rgb*(.5+l*.6),o.a*k); return mix(c,b,uOv);}
`
  );
  var uni = (s) => {
    for (const k in U) s.uniforms[k] = U[k];
  };
  function cityMaterial(opt2 = {}) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...opt2 });
    m.onBeforeCompile = (s) => {
      uni(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 aCol; attribute vec4 aFx; attribute vec4 iData; attribute vec4 iState;
varying vec3 vC; varying vec3 vFx; varying vec4 vSt; varying vec3 vWp; varying float vSeed; varying vec3 vWn; uniform float uTime;`).replace("#include <begin_vertex>", `vec3 transformed=position;
if(aFx.z>19.5){ float L=floor(aFx.z-19.5), sg=(L==0.||L==3.)?1.:-1., pv=L<1.5?.06:.103, an=sin(uTime*(8.+iState.x*2.)+iData.w*6.283)*(L<1.5?.62:.5)*sg*min(iState.x,1.3), yy=transformed.y-pv, zz=transformed.z; transformed.y=pv+yy*cos(an)-zz*sin(an); transformed.z=yy*sin(an)+zz*cos(an); }`).replace("#include <fog_vertex>", `#include <fog_vertex>
vC=mix(aCol,aCol*iData.rgb,aFx.w); vFx=aFx.xyz; vSt=iState; vSeed=iData.w;
vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
#endif
vWp=(modelMatrix*wq).xyz; vWn=normalize(mat3(modelMatrix)*wn);`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vC; varying vec3 vFx; varying vec4 vSt; varying vec3 vWp; varying float vSeed; varying vec3 vWn;
float fxR,fxM; vec3 fxE;` + common).replace(
        "#include <color_fragment>",
        /*glsl*/
        `
vec3 col=vC; fxR=roughness; fxM=0.; fxE=vec3(0.); float ty=floor(vFx.z+.5); vec2 g=vFx.xy; vec2 fw=max(fwidth(g),vec2(1e-4));
float nz=texture2D(uNoise,vWp.xz*.35+vWp.y*.41).b; float nz2=texture2D(uNoise,(vWp.xz+vWp.yy*.7)*.06).g;
float far=clamp(max(fw.x,fw.y)*1.5-.3,0.,1.); float on=uNight*vSt.x;
if(ty==1.||ty==2.||ty==5.||ty==11.){
  vec4 r=ty==2.?vec4(.035,.06,.965,.96):ty==5.?vec4(-.2,.3,1.2,.84):ty==11.?vec4(.28,.26,.72,.8):vec4(.2,.22,.8,.82);
  vec2 c=floor(g),f=fract(g);
  vec2 lo=smoothstep(r.xy-fw,r.xy+fw,f),hi2=1.-smoothstep(r.zw-fw,r.zw+fw,f);
  float w=mix(lo.x*lo.y*hi2.x*hi2.y,(min(r.z,1.)-max(r.x,0.))*(r.w-r.y),far);
  vec2 sd=smoothstep(r.xy-.045-fw,r.xy-.045+fw,f)*(1.-smoothstep(r.zw+.045-fw,r.zw+.045+fw,f));
  if(ty!=2.)col=mix(col,col*1.22+.03,sd.x*sd.y*(1.-far)*.8);
  if(ty==1.&&f.y<.2)col*=mix(1.,.86,(1.-far)*smoothstep(.2,.16,f.x)*0.);
  float rn=h21(c+floor(vSeed*57.)), rn2=h21(c*1.7+floor(vSeed*91.)+3.1);
  vec3 gl=ty==2.?mix(vC*.82,vC*1.1,rn):mix(vec3(.05,.075,.1),vec3(.13,.18,.23),rn);
  if(ty!=2.&&rn2>.7)gl=mix(gl,vec3(.55,.52,.46),.35*step(.55,f.y)); // part-drawn blinds
  if(ty==2.){ float sp=smoothstep(.0,.0+fw.y,.16-f.y); gl=mix(gl,vC*.55,sp*(1.-far)*.6); }
  col=mix(ty==2.?vC*.42:col,gl,w); fxR=mix(fxR,ty==2.?.07:.14,w); fxM=w*(ty==2.?.88:.55);
  float p=ty==2.?.3:.5; p*=mix(1.,.38,uLate); float l=mix(step(1.-p,rn2),p,far);
  vec3 lc=mix(vec3(1.,.66,.32),vec3(.82,.9,1.),step(ty==2.?.45:.8,rn));
  float cn=1.-clamp(max(fw.x,fw.y)*8.,0.,1.); float cur=smoothstep(.12,.0,abs(f.x-r.x-.06))+smoothstep(.12,.0,abs(f.x-r.z+.06)); fxE=lc*l*w*on*(ty==2.?.7:1.)*(.4+.75*rn)*mix(1.,(.5+.6*f.y)*(1.-.45*min(cur,1.)),cn*(ty==2.?.4:1.));
}else if(ty==3.){ // shopfront
  vec2 f=fract(g); vec2 a=smoothstep(vec2(.05,.08)-fw,vec2(.05,.08)+fw,f)*(1.-smoothstep(vec2(.95,.9)-fw,vec2(.95,.9)+fw,f)); float w=mix(a.x*a.y,.75,far);
  float rn=h21(floor(g)+floor(vSeed*31.)); vec3 V=vWp-cameraPosition; vec3 T=normalize(vec3(vWn.z,0.,-vWn.x)+1e-5); float dn=min(dot(V,vWn),-.02);
  vec2 q=g+vec2(dot(V,T)/-dn*.5,V.y/-dn*.45); vec2 sf=vec2(fract(q.x*5.),fract(q.y*4.)); float h3=h21(floor(q*vec2(5.,4.))+floor(vSeed*31.)), nr=1.-clamp(fw.x*9.,0.,1.); // shelves seen through the glass
  vec3 room=mix(vec3(.34,.27,.2),vec3(.5,.46,.4),rn); vec3 goods=.25+.75*vec3(h3,fract(h3*7.3),fract(h3*13.7)); float item=step(.14,sf.x)*step(sf.x,.86)*step(.16,sf.y)*step(sf.y,.4+.5*h3)*step(.2,h3); room=mix(room,mix(room*.45,goods,item),nr*.85*step(0.,q.y)*step(q.y,.8)); 
  col=mix(vC*.5,mix(vec3(.12,.15,.17),room*.55,.35+.4*nr),w); fxR=mix(.6,.1,w); fxM=w*.35*(1.-.5*nr);
  fxE=mix(vec3(1.,.74,.42),vec3(.9,.95,1.),step(.6,rn))*mix(vec3(.75),room*1.5,nr)*w*(on*1.2*(1.-uLate*.6)+.05*vSt.x);
}else if(ty==4.){ fxE=vC*(uNight*2.4+.12)*vSt.x; fxR=.4;
}else if(ty==6.){ float n=texture2D(uNoise,vWp.xz*.9+uTime*.03).b; col=mix(vec3(.05,.42,.55),vec3(.22,.68,.76),n); fxR=.06; fxM=.2; fxE=vec3(.02,.2,.26)*uNight;
}else if(ty==7.){ col*=.72+.5*nz+.16*(nz2-.5); fxR=1.;
}else if(ty==8.){ vec2 f=fract(g); vec2 a=step(vec2(.06),f); float w=mix(a.x*a.y,.88,far); col=mix(vec3(.5),vec3(.02,.05,.14),w); fxR=.12; fxM=.6;
}else if(ty==9.){ fxE=vC*4.*smoothstep(.3,.9,sin(uTime*3.+vSeed*20.))*(.3+uNight); 
}else if(ty==10.){ float s=.5+.5*sin(g.x*6.2832*4.); col*=mix(.84+.2*s,.94,clamp(fw.x*5.,0.,1.)); fxR=.5; fxM=.25;
}else if(ty==12.){ vec2 q=vec2(g.x*5.+step(1.,mod(g.y*7.,2.))*.5,g.y*7.); vec2 f=fract(q); col*=mix(.8+.25*f.y+.12*h21(floor(q)),.96,clamp(fw.y*6.,0.,1.)); fxR=.9;
}else if(ty==13.){ vec2 q=g*vec2(6.,14.); q.x+=step(1.,mod(q.y,2.))*.5; vec2 f=fract(q); float b=step(.07,f.x)*step(.14,f.y); col*=mix(mix(1.25,.86+.24*h21(floor(q)),b),.98,clamp(fw.y*12.,0.,1.));
}else if(ty==14.){ fxM=.9; fxR=.28;
}else if(ty==15.){ fxM=.3; fxR=.2;
}else if(ty==16.){ fxM=.55; fxR=.06; }
if(ty!=4.&&ty!=9.&&ty!=2.&&ty<14.)col*=.9+.2*nz2;
float ao=smoothstep(-.05,.5,g.y); 
col=mix(col,col*vec3(.2,.18,.17),vSt.y); fxE*=1.-vSt.y;
float sn=uSnow*smoothstep(.45,.8,vWn.y+nz*.3-.15); col=mix(col,vec3(.88,.91,.96),sn); fxR=mix(fxR,.8,sn); fxM*=1.-sn;
col*=1.-.3*cloudSh(vWp.xz)*(1.-uNight);
col=overlay(col,vWp.xz,.9); fxE*=1.-uOv; fxM*=1.-uOv;
if(vSt.z>.5&&vSt.z<1.5)fxE+=vec3(.16,.2,.22)*(.6+.4*sin(uTime*5.));
if(vSt.z>1.5&&vSt.z<2.5){col=mix(col,vec3(.5,.95,.65),.35);fxE+=vec3(.02,.1,.04);}
if(vSt.z>2.5){col=mix(col,vec3(1.,.2,.12),.6);fxE+=vec3(.2,.0,.0);}
if(vSt.w>0.)fxE+=vec3(1.,.3,.05)*vSt.w*(.3+.3*sin(uTime*9.+vWp.y*9.));
diffuseColor.rgb=col;`
      ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=fxR*(1.-uWet*.35);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=fxM;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=fxE;");
    };
    m.customProgramCacheKey = () => "city";
    return m;
  }
  function groundMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    m.onBeforeCompile = (s) => {
      uni(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=normal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;" + common).replace(
        "#include <color_fragment>",
        /*glsl*/
        `
vec2 w=vWp.xz; vec4 n1=texture2D(uNoise,w*.011), n2=texture2D(uNoise,w*.09), n3=texture2D(uNoise,w*.75);
float sl=1.-normalize(vWn).y, h=vWp.y;
vec3 gA=vec3(.105,.215,.045), gB=vec3(.2,.3,.07), gC=vec3(.3,.31,.1);
vec3 c=mix(gA,gB,smoothstep(.3,.7,n1.r*.6+n2.g*.4)); c=mix(c,gC,smoothstep(.55,.8,n1.a)*.55);
if(uDry>0.){ vec3 d=mix(vec3(.5,.36,.2),vec3(.62,.47,.27),n1.r*.6+n2.g*.4); d=mix(d,vec3(.36,.24,.15),smoothstep(.62,.85,n1.a)*.6); c=mix(c,d,uDry*smoothstep(.34,.62,h+(n2.r-.5)*.2)); }
c*=(.68+.34*n3.b+.34*n2.b)*(.62+.76*texture2D(uNoise,w*6.).b);
vec3 rock=mix(vec3(.23,.21,.19),vec3(.4,.37,.33),n2.a)*(.65+.6*n3.g);
c=mix(c,rock,smoothstep(.16,.34,sl+(n2.g-.5)*.16)); c=mix(c,rock,smoothstep(9.,14.,h+n2.r*4.)*.75);
c=mix(c,vec3(.85,.88,.93),smoothstep(14.5,17.5,h+n2.g*4.-sl*5.));
vec3 sand=vec3(.62,.52,.35)*(.82+.3*n3.b); c=mix(sand,c,smoothstep(.1,.34,h+(n2.r-.5)*.3)); c=mix(vec3(.12,.16,.13),c,smoothstep(-.9,.02,h));
float sn=uSnow*smoothstep(.2,.5,n3.b+.35-sl*1.5)*smoothstep(.0,.2,h); c=mix(c,vec3(.86,.89,.95),sn);
vec2 t=w+uMap*.5; bool in_=t.x>0.&&t.y>0.&&t.x<uMap&&t.y<uMap;
if(in_){
  vec4 z=texture2D(uZoneTex,t/uMap); z.rgb=z.rgb*z.rgb*.8; vec2 f=abs(fract(t)-.5); vec2 fw=fwidth(t);
  float e=max(f.x,f.y); float bd=smoothstep(.42-fw.x,.42+fw.x,e);
  if(z.a>.2&&z.a<.95){ c=mix(c,z.rgb,(uZoneA*.62+.14)*(1.-bd*.5)); c=mix(c,z.rgb*1.3,uZoneA*smoothstep(.40,.43,e)*(1.-smoothstep(.46,.49,e))*.6);}
  float locked=step(.1,z.a)*step(z.a,.2); float lk=z.a<.05?1.:0.;
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.62,.68,.74),lk*(.28+.3*uGrid));
  float gl=smoothstep(.5-fw.x*1.4,.5,f.x)+smoothstep(.5-fw.y*1.4,.5,f.y); c=mix(c,c*1.6+.1,clamp(gl,0.,1.)*uGrid*.3*(1.-clamp(fw.x*5.,0.,1.))*(1.-lk));
  // border of districts you own
  vec2 a=t/32.; vec2 fa=abs(fract(a+.5)-.5)*32.; float own=1.-lk; 
  vec2 nb=vec2(fract(a.x)>.5?1.:-1.,fract(a.y)>.5?1.:-1.);
  float ox=texture2D(uZoneTex,(t+vec2(nb.x,0.))/uMap).a, oy=texture2D(uZoneTex,(t+vec2(0.,nb.y))/uMap).a;
  float b=(fa.x<.5&&((ox<.05)!=(lk>.5))?smoothstep(.2,.08,fa.x):0.)+(fa.y<.5&&((oy<.05)!=(lk>.5))?smoothstep(.2,.08,fa.y):0.);
  c=mix(c,vec3(1.),clamp(b,0.,1.)*own*(.16+.6*uGrid));
  c=overlay(c,w,.85);
}
c*=1.-.32*cloudSh(w)*(1.-uNight);
diffuseColor.rgb=c;`
      ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=1.-uWet*.35;");
    };
    return m;
  }
  function roadMaterial(map) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.92, map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    m.onBeforeCompile = (s) => {
      uni(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=transformed; vWn=normal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;" + common).replace(
        "#include <color_fragment>",
        /*glsl*/
        `
#include <color_fragment>
float n=texture2D(uNoise,vWp.xz*.9).b, n2=texture2D(uNoise,vWp.xz*.13).g; vec3 c=diffuseColor.rgb*(.82+.24*n+.2*(n2-.5))*(.8+.4*texture2D(uNoise,vWp.xz*7.).b);

#ifndef USE_MAP
if(vWn.y>.5){vec2 q=vWp.xz*14.; vec2 fq=abs(fract(q)-.5), wq=fwidth(q); vec2 l=smoothstep(vec2(.465)-wq,vec2(.49),fq); c*=1.-.35*max(l.x,l.y)*(1.-clamp(max(wq.x,wq.y)*2.5,0.,1.)); c*=.93+.14*h21(floor(q));}
#endif
c=mix(c,vec3(.84,.87,.92),uSnow*smoothstep(.45,.7,n2+.12)*.55*step(.5,vWn.y)); c*=1.-.3*cloudSh(vWp.xz)*(1.-uNight); c*=1.-uWet*.35;
diffuseColor.rgb=overlay(c,vWp.xz,1.);`
      ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.93,.3,uWet*smoothstep(.35,.6,texture2D(uNoise,vWp.xz*.16).r));");
    };
    return m;
  }
  function treeMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    m.onBeforeCompile = (s) => {
      uni(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aCol; attribute float aSway; varying vec3 vC; varying vec3 vWp; varying vec3 vWn; uniform float uTime;").replace("#include <begin_vertex>", `vec3 transformed=position; vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.); float hs=fract(sin(dot(ip.xz,vec2(12.98,78.23)))*43758.5);
transformed.xz+=aSway*vec2(sin(uTime*1.3+ip.x*.6+position.y*3.),cos(uTime*1.1+ip.z*.6))*.012; vC=aCol*mix(vec3(.75,.88,.7),vec3(1.25,1.12,1.),hs);`).replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=(instanceMatrix*vec4(transformed,1.)).xyz; vWn=normal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vC; varying vec3 vWp; varying vec3 vWn;" + common).replace(
        "#include <color_fragment>",
        /*glsl*/
        `
float n=texture2D(uNoise,(vWp.xz+vWp.y)*1.3).b; vec3 c=vC*(.7+.55*n)*(.55+.9*texture2D(uNoise,vec2(vWp.x+vWp.z*.6,vWp.y*1.3+vWp.z*.5)*9.).b); c=mix(c,vec3(.86,.9,.95),uSnow*smoothstep(.1,.7,normalize(vWn).y+n*.4)); c*=1.-.3*cloudSh(vWp.xz)*(1.-uNight);
diffuseColor.rgb=overlay(c,vWp.xz,.5);`
      );
    };
    return m;
  }
  function waterMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.09, metalness: 0, transparent: true });
    m.onBeforeCompile = (s) => {
      uni(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; uniform sampler2D uDepth; uniform vec3 uSky,uHor; float foam;" + common + `
vec2 wv(vec2 p){ vec2 a=texture2D(uNoise,p*.06+uTime*vec2(.006,.004)).ra-.5, b=texture2D(uNoise,p*.17-uTime*vec2(.009,-.006)).ga-.5, c=texture2D(uNoise,p*.6+uTime*vec2(.02,.013)).bg-.5; return a*.14+b*.34+c*.5; }`).replace(
        "#include <color_fragment>",
        /*glsl*/
        `
vec2 uvd=(vWp.xz+uMap*.5+64.)/(uMap+128.); float hgt=(uvd.x>0.&&uvd.y>0.&&uvd.x<1.&&uvd.y<1.)?texture2D(uDepth,uvd).r:-3.; float dp=clamp(-hgt,0.,3.);
if(hgt>.04)discard;
vec3 c=mix(vec3(.10,.34,.33),vec3(.02,.12,.15),smoothstep(.0,1.5,dp));
float fn=texture2D(uNoise,vWp.xz*.35+uTime*.012).b; float edge=1.-smoothstep(.0,.2,dp); foam=clamp(edge*smoothstep(.35,.6,fn+.25*sin(dp*38.-uTime*1.6)+edge*.3),0.,1.)*.75;
c=mix(c,vec3(.85,.92,.93),foam); c*=1.-.25*cloudSh(vWp.xz)*(1.-uNight);
diffuseColor.rgb=overlay(c,vWp.xz,.6); diffuseColor.a=mix(.62,.97,smoothstep(.0,.8,dp));`
      ).replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.08,.8,foam);").replace("#include <emissivemap_fragment>", "float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); vec3 rd=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); totalEmissiveRadiance+=mix(uHor,uSky,smoothstep(0.,.5,rd.y))*(fr*.62+.035)*(1.-foam)*(1.-uOv*.7);").replace("#include <normal_fragment_maps>", "vec2 wn=wv(vWp.xz)*mix(.45,.022,smoothstep(4.,60.,vFogDepth)); normal=normalize((viewMatrix*vec4(normalize(vec3(wn.x,1.,wn.y)),0.)).xyz);");
    };
    return m;
  }
  function skyMaterial() {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: U,
      vertexShader: "varying vec3 vd; void main(){vd=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}",
      fragmentShader: `varying vec3 vd; uniform vec3 uSky,uHor,uSun,uSunCol; uniform sampler2D uNoise; uniform float uNight,uTime,uCloud;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 d=normalize(vd); float y=max(d.y,0.); vec3 c=mix(uHor,uSky,pow(smoothstep(0.,.75,y),.55)); float s=max(dot(d,uSun),0.);
c+=uSunCol*(pow(s,900.)*14.+pow(s,24.)*.22+pow(s,4.)*.08)*(1.-uNight*.9);
if(d.y>.02){vec2 p=d.xz/(d.y+.18); float n=texture2D(uNoise,p*.11+uTime*.0012).r*.6+texture2D(uNoise,p*.33+uTime*.002).g*.4; float cl=smoothstep(.62-uCloud*.32,.86-uCloud*.2,n)*smoothstep(.02,.25,d.y); c=mix(c,mix(uHor*1.05+uSunCol*.22,vec3(.05,.06,.09),uNight*.85),cl*.8);
 vec3 q=d*130.,fq=fract(q)-.5; float st=step(.985,h(floor(q)))*smoothstep(.24,.05,length(fq))*smoothstep(.6,1.,uNight)*(1.-cl); c+=st*.7;}
vec3 mo=normalize(vec3(-.4,.55,-.6)); float mm=dot(d,mo); c+=uNight*(smoothstep(.9993,.9995,mm)*vec3(1.,.98,.9)+pow(max(mm,0.),300.)*.15);
if(d.y<0.)c=mix(c,uHor*.6,smoothstep(0.,-.25,d.y)); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
    });
  }

  // src/render.js
  var render_exports = {};
  __export(render_exports, {
    R: () => R,
    RAMP: () => RAMP,
    ZC: () => ZC,
    camUpdate: () => camUpdate,
    cockpit: () => cockpit,
    farthest: () => farthest,
    frame: () => frame,
    ghost: () => ghost,
    init: () => init,
    pick: () => pick,
    ray: () => ray,
    resize: () => resize,
    setHour: () => setHour,
    setOverlay: () => setOverlay,
    setQuality: () => setQuality,
    setScale: () => setScale,
    showRoad: () => showRoad,
    showTiles: () => showTiles,
    streetCam: () => streetCam,
    streetLook: () => streetLook,
    thumb: () => thumb,
    thumbStep: () => thumbStep,
    updateFar: () => updateFar,
    updateRoads: () => updateRoads,
    updateTerrain: () => updateTerrain,
    updateTrees: () => updateTrees,
    updateZones: () => updateZones
  });

  // src/passes.js
  var VS = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
  var FS = "varying vec2 vUv;uniform sampler2D tDiffuse;void main(){gl_FragColor=texture2D(tDiffuse,vUv);}";
  var copier = (o) => new THREE.ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, ...o }));
  var Aa = class {
    constructor(scene, cam, over) {
      Object.assign(this, { scene, cam, over, enabled: true, needsSwap: false, renderToScreen: false, clear: false, direct: false, w: 4, h: 4 });
      this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      this.put = copier(over ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : { blending: THREE.NoBlending });
    }
    setSize(w, h) {
      this.w = w;
      this.h = h;
    }
    render(r, write, read2) {
      if (this.rt.width !== this.w || this.rt.height !== this.h) this.rt.setSize(this.w, this.h);
      const auto = r.autoClear, col = new THREE.Color(), al = r.getClearAlpha();
      r.getClearColor(col);
      r.autoClear = false;
      if (this.over) r.setClearColor(0, 0);
      r.setRenderTarget(this.rt);
      r.clear();
      r.render(this.scene, this.cam);
      r.setClearColor(col, al);
      if (!this.direct) this.put.render(r, read2, this.rt);
      r.autoClear = auto;
    }
    shrink() {
      if (this.rt.width > 4) this.rt.setSize(4, 4);
    }
    dispose() {
      this.rt.dispose();
      this.put.dispose?.();
    }
  };
  var ScenePass = class extends Aa {
    constructor(scene, cam) {
      super(scene, cam, false);
    }
  };
  var OverPass = class extends Aa {
    constructor(scene, cam) {
      super(scene, cam, true);
    }
  };

  // src/terrain.js
  var STEPS = [1, 2, 4, 8];
  var Qn;
  var tmpl;
  var patterns = () => STEPS.map((s) => {
    const t3 = [], id = (x, y) => y * Qn + x, tri2 = (a, b, c) => {
      const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if (!up) return;
      for (const p of up > 0 ? [a, b, c] : [a, c, b]) t3.push(id(p[0], p[1]));
    };
    const cells2 = (a, b, q) => {
      for (let y = a; y < b; y += q) for (let x = a; x < b; x += q) {
        tri2([x, y], [x, y + q], [x + q, y + q]);
        tri2([x, y], [x + q, y + q], [x + q, y]);
      }
    };
    if (s === 1) cells2(0, BS, 1);
    else {
      cells2(s, BS - s, s);
      const inner = [];
      for (let i = s; i <= BS - s; i += s) inner.push(i);
      for (let e = 0; e < 4; e++) {
        const P3 = (u, v) => e === 0 ? [u, v] : e === 1 ? [u, BS - v] : e === 2 ? [v, u] : [BS - v, u];
        let i = 0, j = 0;
        while (i < BS || j < inner.length - 1) {
          if (j >= inner.length - 1 || i < BS && i + 0.5 < (inner[j] + inner[j + 1]) / 2) {
            tri2(P3(i, 0), P3(i + 1, 0), P3(inner[j], s));
            i++;
          } else {
            tri2(P3(i, 0), P3(inner[j + 1], s), P3(inner[j], s));
            j++;
          }
        }
      }
    }
    return Uint32Array.from(t3);
  });
  onSize(() => {
    Qn = G + 1;
    tmpl = patterns();
  });
  var Terrain = class {
    constructor(scene, mat2) {
      const n3 = Qn * Qn, p = this.p = new Float32Array(n3 * 3);
      for (let j = 0; j < Qn; j++) for (let i = 0; i < Qn; i++) {
        p[(j * Qn + i) * 3] = i - G / 2;
        p[(j * Qn + i) * 3 + 2] = j - G / 2;
      }
      this.n = new Float32Array(n3 * 3);
      this.at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(this.n, 3) };
      const mk = (layer) => {
        const g = new THREE.BufferGeometry();
        for (const k in this.at) g.setAttribute(k, this.at[k]);
        const m = new THREE.Mesh(g, mat2);
        m.frustumCulled = false;
        m.layers.set(layer);
        scene.add(m);
        return m;
      };
      this.mesh = mk(0);
      this.mesh.receiveShadow = true;
      this.sh = mk(SHADOW);
      this.sh.castShadow = true;
      this.sh.position.y = -0.1;
      this.pm = new Picked(this.mesh);
      this.ps = new Picked(this.sh);
      const d = this.tex = new THREE.DataTexture(new Uint16Array(n3), Qn, Qn, THREE.RedFormat, THREE.HalfFloatType);
      d.magFilter = d.minFilter = THREE.LinearFilter;
      this.err = blocks.map(() => [0, 0, 0, 0]);
      this.idx = blocks.map((b) => STEPS.map(() => null));
      this.old = null;
      this.dirt = true;
      this.patch = new THREE.Mesh(new THREE.BufferGeometry(), mat2);
      this.patch.receiveShadow = true;
      this.patch.visible = false;
      scene.add(this.patch);
      this.gone = blocks.map(() => null);
      this.dry = "";
    }
    // the map has changed size: this one is done with
    drop(scene) {
      for (const m of [this.mesh, this.sh, this.patch]) {
        scene.remove(m);
        m.geometry.dispose();
      }
      this.tex.dispose();
    }
    open({ tiles, P: P3, N: nn }) {
      const now = blocks.map(() => null);
      for (const t3 of tiles) {
        const [x, y] = t3.split(",").map(Number), i = x + M, j = y + M, b = (j / BS | 0) * BN + (i / BS | 0);
        (now[b] ||= /* @__PURE__ */ new Set()).add(j % BS * BS + i % BS);
      }
      blocks.forEach((b) => {
        const k = (s) => s ? [...s].sort().join() : "";
        if (k(now[b.id]) !== k(this.gone[b.id])) {
          this.idx[b.id] = STEPS.map(() => null);
          this.dirt = true;
          this.pm.key = "";
        }
      });
      this.gone = now;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3));
      this.patch.geometry.dispose();
      this.patch.geometry = g;
      this.patch.visible = P3.length > 0;
    }
    // Road cuttings may lie below the sea. The water is told they are dry.
    drain() {
      const d = this.tex.image.data, now = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (!W.road[i] && W.edge[i] !== 1) continue;
        for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const a = (y + v + M) * Qn + x + u + M;
          if (W.H[a] < 0.06) now.push(a);
        }
      }
      const o = {};
      for (const s of [...list, ...rails]) if (s.k === 2) {
        const w = ROADS[s.t].tw + 0.15, m = Math.max(1, Math.ceil(s.g.L / 0.25));
        for (let i = 0; i <= m; i++) {
          pointAt(s, s.g.L * i / m, o);
          if (o.h + 0.3 < -0.02) continue;
          for (const f2 of [-1, 0, 1]) {
            const fx = o.x - o.ty * f2 * w, fy = o.y + o.tx * f2 * w;
            for (const cy of [Math.floor(fy), Math.ceil(fy)]) for (const cx of [Math.floor(fx), Math.ceil(fx)]) {
              if (cx < -M || cy < -M || cx > N + M || cy > N + M) continue;
              const a = (cy + M) * Qn + cx + M;
              if (W.H[a] < 0.06) now.push(a);
            }
          }
        }
      }
      const deep = [];
      for (const c of net.cn) if (WAYS[c.t].wall) {
        const r = WAYS[c.t].hw + 1.6, g = wayShape(c), [x0, y0, x1, y1] = c.box;
        for (let y = Math.ceil(y0 - r); y <= y1 + r; y++) for (let x = Math.ceil(x0 - r); x <= x1 + r; x++) if (project(g, x, y).d < r) {
          const a = (y + M) * Qn + x + M;
          if (W.H[a] > -0.8) deep.push(a);
        }
      }
      const k = now.concat(deep).join();
      if (k === this.dry) return;
      for (const a of this.dry ? this.dry.split(",") : []) d[a] = THREE.DataUtils.toHalfFloat(W.H[a]);
      for (const a of now) d[a] = THREE.DataUtils.toHalfFloat(1);
      for (const a of deep) d[a] = THREE.DataUtils.toHalfFloat(-1);
      this.dry = k;
      this.tex.needsUpdate = true;
    }
    // Reads the height map again; returns the ids of blocks that changed.
    refresh() {
      const H = W.H, { p, n: n3 } = this, d = this.tex.image.data, all = !this.old;
      this.old ||= new Float32Array(Qn * Qn).fill(NaN);
      let r0 = Qn, r1 = -1, c0 = Qn, c1 = -1;
      for (let j = 0; j < Qn; j++) for (let i = 0; i < Qn; i++) {
        const a = j * Qn + i;
        if (this.old[a] === H[a]) continue;
        this.old[a] = H[a];
        if (j < r0) r0 = j;
        if (j > r1) r1 = j;
        if (i < c0) c0 = i;
        if (i > c1) c1 = i;
      }
      if (r1 < 0) return [];
      r0 = Math.max(0, r0 - 1);
      c0 = Math.max(0, c0 - 1);
      r1 = Math.min(G, r1 + 1);
      c1 = Math.min(G, c1 + 1);
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
        const a = j * Qn + i, o = a * 3, x = H[a - (i > 0 ? 1 : 0)] - H[a + (i < G ? 1 : 0)], z = H[a - (j > 0 ? Qn : 0)] - H[a + (j < G ? Qn : 0)], l = Math.hypot(x, 2, z);
        p[o + 1] = H[a];
        n3[o] = x / l;
        n3[o + 1] = 2 / l;
        n3[o + 2] = z / l;
        d[a] = THREE.DataUtils.toHalfFloat(H[a]);
      }
      for (const k in this.at) {
        this.at[k].clearUpdateRanges();
        this.at[k].addUpdateRange(r0 * Qn * 3, (r1 - r0 + 1) * Qn * 3);
        this.at[k].needsUpdate = true;
      }
      this.tex.needsUpdate = true;
      this.dry = "";
      const out = [];
      for (let j = Math.max(0, (r0 - 1) / BS | 0); j <= Math.min(BN - 1, r1 / BS | 0); j++) for (let i = Math.max(0, (c0 - 1) / BS | 0); i <= Math.min(BN - 1, c1 / BS | 0); i++) {
        const b = blocks[j * BN + i];
        this.measure(b);
        out.push(b.id);
      }
      this.dirt = true;
      return out;
    }
    measure(b) {
      const H = W.H, base2 = b.j * BS * Qn + b.i * BS, e = this.err[b.id];
      let lo = 1e9, hi2 = -1e9;
      for (let y = 0; y <= BS; y++) for (let x = 0; x <= BS; x++) {
        const h = H[base2 + y * Qn + x];
        if (h < lo) lo = h;
        if (h > hi2) hi2 = h;
      }
      b.lo = lo;
      b.gh = hi2;
      b.hi = Math.max(hi2 + 1, b.set.size ? b.hi : 0);
      for (let k = 1; k < STEPS.length; k++) {
        const s = STEPS[k];
        let m = 0;
        for (let y = 1; y < BS; y++) for (let x = 1; x < BS; x++) {
          if (!(x % s) && !(y % s)) continue;
          const X = x - x % s, Y = y - y % s, u = x % s / s, v = y % s / s, at4 = (i, j) => H[base2 + (Y + j * s) * Qn + X + i * s], h = v >= u ? at4(0, 0) + (at4(0, 1) - at4(0, 0)) * v + (at4(1, 1) - at4(0, 1)) * u : at4(0, 0) + (at4(1, 0) - at4(0, 0)) * u + (at4(1, 1) - at4(1, 0)) * v;
          m = Math.max(m, Math.abs(h - H[base2 + y * Qn + x]));
        }
        e[k] = m;
      }
    }
    list(b, k) {
      if (this.idx[b.id][k]) return this.idx[b.id][k];
      const base2 = b.j * BS * Qn + b.i * BS, gone = this.gone[b.id];
      let t3 = tmpl[k];
      if (gone) t3 = t3.filter((_, i) => !gone.has(i / 6 | 0));
      return this.idx[b.id][k] = t3.map((v) => v + base2);
    }
    gather() {
      this.dirt = false;
      const A2 = [], S2 = [];
      let ka = "", ks = "";
      for (const b of blocks) {
        const e = this.err[b.id];
        if (b.vis && b.gh > -1.15) {
          const tol = Math.min(b.d * V.q.err, b.built ? 0.01 : 9);
          let k = 3;
          while (k && e[k] > tol) k--;
          if (this.gone[b.id]) k = 0;
          A2.push(this.list(b, k));
          ka += b.id + "." + k + ",";
        }
        if (b.sh && b.gh > 0.6 && b.gh - b.lo > 0.9) {
          let k = 3;
          while (k && e[k] > 0.1) k--;
          S2.push(this.list(b, k));
          ks += b.id + "." + k + ",";
        }
      }
      this.pm.set(A2, ka);
      this.ps.set(S2, ks);
    }
  };

  // src/render.js
  var R = { scale: 1, base: 1, quality: "high", hour: 10, dayMode: "cycle", shake: 0, noAO: [] };
  var C = (a) => new THREE.Color(a);
  var KEYS = [[0, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75], [4.6, "#101a3c", "#37395a", "#8fa9e0", 0.7, 0.72], [5.8, "#45629a", "#eba581", "#ffa268", 1.3, 0.85], [7.2, "#5a90c8", "#f3d4ac", "#ffcb96", 2.6, 0.95], [10, "#5591cb", "#cfdfe6", "#fff0da", 3.2, 0.95], [15, "#5591cb", "#d2dfe4", "#ffeed4", 3.2, 0.95], [17.2, "#5482ba", "#f5cd9c", "#ffbe7c", 2.9, 0.95], [18.5, "#5570a8", "#f7b083", "#ff9a5e", 2.6, 1.05], [19.3, "#3a4880", "#d98580", "#e69a92", 1.3, 1], [20.3, "#18234a", "#54507a", "#95a6e0", 0.75, 0.8], [21.5, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75], [24, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75]].map((k) => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], k[5]]);
  function init(canvas) {
    const r = R.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    const draw4 = r.shadowMap.render;
    r.shadowMap.render = function(lights2, scene, cam2) {
      if (scene !== R.scene) return;
      const m = cam2.layers.mask;
      cam2.layers.mask = 1 << SHADOW;
      draw4.call(r.shadowMap, lights2, scene, cam2);
      cam2.layers.mask = m;
    };
    r.info.autoReset = false;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    const s = R.scene = new THREE.Scene();
    s.fog = new THREE.Fog("#cde", 60, 400);
    const cam = R.cam = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
    R.c = { x: -18, z: 0, yaw: 0.7, pitch: 0.82, dist: 46, tx: -18, tz: 0, tyaw: 0.7, tpitch: 0.82, tdist: 46, y: 0 };
    R.sun = new THREE.DirectionalLight("#fff", 3);
    R.sun.castShadow = true;
    R.sun.shadow.bias = -4e-4;
    R.sun.shadow.normalBias = 0.035;
    s.add(R.sun, R.sun.target);
    R.hemi = new THREE.HemisphereLight("#bcd", "#564", 0.5);
    s.add(R.hemi);
    R.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), skyMaterial());
    R.sky.frustumCulled = false;
    R.sky.renderOrder = -1;
    s.add(R.sky);
    R.skyScene = new THREE.Scene();
    R.skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyMaterial()));
    R.pm = new THREE.PMREMGenerator(r);
    R.city = cityMaterial();
    R.ghostMat = cityMaterial({ transparent: true, opacity: 0.82 });
    R.gmat = groundMaterial();
    R.tmat = treeMaterial();
    R.walk = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const rm = roadMaterial(roadTexture());
    const w2 = roadMaterial(null);
    w2.vertexColors = true;
    w2.polygonOffset = false;
    w2.customProgramCacheKey = () => "walk";
    R.rmat = [rm, w2];
    bakeInit(s, R.city);
    buildWater();
    lay();
    R.cursor = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }));
    R.cursor.frustumCulled = false;
    R.cursor.visible = false;
    R.cursor.renderOrder = 5;
    s.add(R.cursor);
    R.noAO.push(R.cursor, R.sky);
    R.cs = new THREE.Scene();
    R.ccam = new THREE.PerspectiveCamera(60, 1, 0.02, 30);
    R.csun = new THREE.DirectionalLight("#fff", 2);
    R.chemi = new THREE.HemisphereLight("#bcd", "#564", 0.8);
    R.cs.add(R.csun, R.csun.target, R.chemi);
    R.beam = new THREE.SpotLight("#fff0d2", 0, 7, 0.52, 0.7, 1.3);
    s.add(R.beam, R.beam.target);
    setQuality(R.quality);
    setHour(R.hour, true);
    resize();
  }
  function lay() {
    clearStatics();
    for (const o of [R.roads, R.ground, R.trees, R.far]) o?.drop(R.scene);
    R.roads = new RoadLayer(R.scene, ...R.rmat);
    addStatic(R.roads);
    buildTerrain();
    buildTrees();
    R.far.on = R.quality !== "low";
  }
  function buildTerrain() {
    R.ground = new Terrain(R.scene, R.gmat);
    R.terrain = R.ground.mesh;
    U.uDepth.value = R.ground.tex;
    addStatic(R.ground);
  }
  function updateTerrain() {
    return R.ground.refresh();
  }
  function buildWater() {
    const m = R.water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), waterMaterial());
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    m.renderOrder = 1;
    R.scene.add(m);
  }
  function buildTrees() {
    R.trees = new TreeSet(R.scene, ["oak", "pine", "birch"], R.tmat);
    R.far = new TreeSet(R.scene, ["far", "pine"], R.tmat, { outer: true });
    addStatic(R.trees);
    addStatic(R.far);
  }
  var farthest = () => N > 128 ? 200 : 150;
  var shown;
  onSize(() => {
    shown = new Uint8Array(N * N);
    if (R.scene) lay();
  });
  var near2 = (u, v) => {
    for (const b of frees) if (Math.abs(b.x + b.w / 2 - u) < 3 && boxDist(box(b), u, v) < 0.05) return true;
    return false;
  };
  function updateRoads(ids) {
    if (!R.roads.build(ids)) return false;
    R.ground.open(holes());
    R.ground.drain();
    return true;
  }
  function updateTrees(ids) {
    const D = new Set(ids || []);
    for (const id of R.roads.redone || []) D.add(id);
    R.roads.redone = null;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y), t3 = W.road[i] || W.bid[i] || W.over[i] ? 0 : W.tree[i] + (W.tree[i] && (W.edge[i] || W.brim[i]) ? 10 : 0);
      if (shown[i] === t3) continue;
      shown[i] = t3;
      D.add(blockAt(wx(x) + 0.5, wz(y) + 0.5).id);
    }
    for (const id of D) {
      const b = blocks[id], X0 = b.x0 + HALF, Y0 = b.z0 + HALF;
      R.trees.start(b);
      R.trees.dirt = true;
      b.built = !!R.roads.blk[id] || b.set.size > 0;
      R.ground.dirt = true;
      if (X0 < 0 || Y0 < 0 || X0 >= N || Y0 >= N) continue;
      for (let y = Y0; y < Y0 + BS; y++) for (let x = X0; x < X0 + BS; x++) {
        const tight = shown[idx(x, y)] > 9, t3 = shown[idx(x, y)] % 10;
        for (let k = 0; k < t3; k++) {
          const u = hash2(x, y, 31 + k * 7) * 0.8 + 0.1, v = hash2(x, y, 57 + k * 7) * 0.8 + 0.1, X = wx(x) + u, Z = wz(y) + v, h = ground(X, Z);
          if (h < 0.08) continue;
          if (tight && (roadAt(x + u, y + v, void 0, 0.1) || near2(x + u, y + v))) continue;
          const q = hash2(x >> 2, y >> 2, 5) * 0.6 + hash2(x, y, 91 + k) * 0.4, kind = h > 2.2 || q < 0.3 ? 1 : q < 0.8 ? 0 : 2;
          const s = 1.1 + hash2(x, y, 13 + k) * 0.9;
          R.trees.add(kind, b, X, h - 0.02, Z, q * 40, s, s * (0.9 + hash2(x, y, 17 + k) * 0.35));
        }
      }
      for (const [x, h, z, i, k = 1] of R.roads.blk[id]?.med || []) R.trees.add(i % 3 === 1 && k > 1 ? 0 : 2, b, x, h, z, x * 3, 0.62 * k, 0.72 * k);
    }
  }
  function updateFar() {
    U.uDry.value = W.gen?.type === "desert" ? 1 : 0;
    for (const b of blocks) R.far.start(b);
    R.far.dirt = true;
    for (let j = -M; j < N + M; j++) for (let i = -M; i < N + M; i++) {
      if (i >= 0 && j >= 0 && i < N && j < N) continue;
      const r = hash2(i, j, 3);
      if (r > (U.uDry.value ? 0.02 : 0.34)) continue;
      const X = i - HALF + hash2(i, j, 8), Z = j - HALF + hash2(i, j, 9), h = ground(X, Z);
      if (h < 0.2 || h > 13 || j >= HALF - 1 && j <= HALF + 1 && i < 0) continue;
      const k = h > 3 || hash2(i >> 3, j >> 3, 4) < 0.4 ? 1 : 0;
      const s = 1.5 + hash2(i, j, 10) * 1.2;
      R.far.add(k, blockAt(X, Z), X, h - 0.04, Z, r * 50, s, s * 1.15);
    }
  }
  var ZC = [null, [0.36, 0.8, 0.34], [0.1, 0.55, 0.3], [0.3, 0.66, 0.98], [0.12, 0.36, 0.88], [0.98, 0.74, 0.14], [0.1, 0.78, 0.76]];
  function updateZones() {
    const d = U.uZoneTex.value.image.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y), o = i * 4, z = W.zone[i], own2 = owned(x, y);
      if (z && own2) {
        const c = ZC[z];
        d[o] = c[0] * 255;
        d[o + 1] = c[1] * 255;
        d[o + 2] = c[2] * 255;
        d[o + 3] = 160;
      } else d[o + 3] = own2 ? 30 : 0;
    }
    U.uZoneTex.value.needsUpdate = true;
  }
  var ramp = (st, v) => {
    v = clamp(v, 0, 1) * (st.length - 1);
    const i = Math.min(st.length - 2, v | 0), t3 = v - i;
    return st[i].map((a, k) => lerp(a, st[i + 1][k], t3));
  };
  var RAMP = { under: [[52, 138, 232], [134, 98, 52], [44, 30, 58]], ore: [[244, 200, 84], [38, 36, 40], [196, 84, 44], [150, 96, 214]], good: [[214, 60, 44], [236, 170, 60], [225, 218, 110], [92, 180, 90], [22, 130, 92]], bad: [[235, 240, 236], [246, 214, 120], [238, 130, 50], [190, 36, 48], [96, 12, 60]], cover: [[226, 232, 232], [150, 205, 225], [40, 130, 200], [14, 64, 150]] };
  function setOverlay(field2, ramp_, alpha) {
    if (!field2) {
      R.ovT = 0;
      return;
    }
    const d = U.uOvTex.value.image.data, st = RAMP[ramp_];
    for (let i = 0; i < N * N; i++) {
      const c = ramp(st, field2[i]);
      d[i * 4] = c[0];
      d[i * 4 + 1] = c[1];
      d[i * 4 + 2] = c[2];
      d[i * 4 + 3] = alpha ? alpha(i) * 255 : 225;
    }
    U.uOvTex.value.needsUpdate = true;
    R.ovT = 1;
  }
  var envH = -9;
  var tmp = new THREE.Color();
  function setHour(h, force) {
    R.hour = (h + 24) % 24;
    h = R.ovT ? 11.5 : R.hour;
    let i = 0;
    while (KEYS[i + 1][0] < h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t3 = (h - a[0]) / (b[0] - a[0]), cl = R.ovT ? 0 : R.cloudy || 0;
    const mix = (k, out) => out.copy(a[k]).lerp(b[k], t3);
    mix(1, U.uSky.value);
    mix(2, U.uHor.value);
    mix(3, U.uSunCol.value);
    const day = sstep(5.4, 7, h) * (1 - sstep(18.4, 20, h));
    U.uNight.value = 1 - sstep(5.2, 6.6, h) * (1 - sstep(18.3, 19.8, h));
    U.uLate.value = h < 12 ? 1 - sstep(4.5, 5.5, h) : sstep(22, 24, h);
    if (cl) {
      tmp.setRGB(0.5, 0.56, 0.62).multiplyScalar(lerp(0.06, 0.9, day));
      U.uSky.value.lerp(tmp, cl * 0.75);
      U.uHor.value.lerp(tmp.multiplyScalar(1.15), cl * 0.75);
    }
    const ang = day > 0.02 ? (h - 12) / 14 * Math.PI : ((h + 12) % 24 - 12) / 16 * Math.PI, el = Math.cos(ang) * 0.86 + 0.1;
    U.uSun.value.set(Math.sin(ang) * 0.95, Math.max(0.16, el), 0.48).normalize();
    R.sun.color.copy(U.uSunCol.value);
    R.sun.intensity = lerp(a[4], b[4], t3) * (1 - cl * 0.72);
    R.hemi.color.copy(U.uSky.value).lerp(U.uHor.value, 0.8);
    R.hemi.groundColor.copy(U.uHor.value).multiplyScalar(0.5);
    R.hemi.intensity = lerp(a[5], b[5], t3) * (0.95 + cl * 0.3);
    R.scene.environmentIntensity = lerp(a[5], b[5], t3) * 0.45;
    R.scene.fog.color.copy(U.uHor.value);
    R.r.toneMappingExposure = lerp(1.15, 1, day);
    if (force || Math.abs(h - envH) > 0.3) {
      envH = h;
      const o = R.env;
      R.env = R.pm.fromScene(R.skyScene, 0, 0.1, 100);
      R.scene.environment = R.env.texture;
      o?.dispose();
    }
  }
  var Q3 = { low: { pr: 1, sh: 1024, post: 0 }, medium: { pr: 1.25, sh: 2048, post: 1 }, high: { pr: 1.6, sh: 4096, post: 1, ao: 1 }, ultra: { pr: 2, sh: 4096, post: 1, ao: 1, aoF: 1 } };
  function setQuality(q) {
    R.quality = q;
    const o = Q3[q];
    R.base = Math.min(window.devicePixelRatio || 1, o.pr);
    R.sun.shadow.mapSize.set(o.sh, o.sh);
    R.sun.shadow.map?.dispose();
    R.sun.shadow.map = null;
    R.far.on = q !== "low";
    V.q = RANGES[q];
    forget();
    for (const p of R.comp?.passes || []) p.dispose?.();
    R.comp?.dispose?.();
    R.ao = R.cockPass = null;
    R.comp = null;
    if (o.post) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), c = R.comp = new THREE.EffectComposer(R.r, rt);
      const city = new ScenePass(R.scene, R.cam);
      c.addPass(city);
      if (o.ao) {
        const a = R.ao = new THREE.GTAOPass(R.scene, R.cam, 4, 4);
        a.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: o.aoF ? 16 : 10, distanceFallOff: 1 });
        a.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
        a.blendIntensity = 0.95;
        if (R.street) a.updateGtaoMaterial({ radius: 0.13, thickness: 0.4 });
        const size = a.setSize.bind(a);
        a.setSize = (w, h) => size(Math.ceil(w / 2), Math.ceil(h / 2));
        const draw4 = a.render.bind(a);
        a.render = (r, write, read2, ...k) => draw4(r, write, city.rt, ...k);
        city.direct = true;
        hideForAO(a);
        c.addPass(a);
      }
      const cp = R.cockPass = new OverPass(R.cs, R.ccam);
      cp.enabled = !!R.cockOn;
      c.addPass(cp);
      R.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 0.9);
      c.addPass(R.bloom);
      c.addPass(new THREE.OutputPass());
      R.look = new THREE.ShaderPass({ uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, tilt: { value: R.tilt || 0 }, night: U.uNight, fade: { value: 0 } }, vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 px;uniform float tilt,night;
void main(){vec3 c=texture2D(tDiffuse,vUv).rgb; float k=smoothstep(.12,.5,abs(vUv.y-.47))*tilt; if(k>.01){float w=1.; for(int i=1;i<20;i++){float f=float(i); float a=f*2.399, r=sqrt(f)*1.9*k; c+=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*r*px).rgb; w+=1.;} c/=w;}
float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c=mix(c*vec3(.97,1.,1.04),c*vec3(1.03,1.005,.965),smoothstep(.1,.75,l)); vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; gl_FragColor=vec4(c,1.);}` });
      c.addPass(R.look);
    }
    resize();
  }
  function hideForAO(a) {
    const o = a._overrideVisibility.bind(a), r = a._restoreVisibility.bind(a);
    a._overrideVisibility = () => {
      o?.();
      for (const m of R.noAO || []) {
        m.userData.v = m.visible;
        m.visible = false;
      }
    };
    a._restoreVisibility = () => {
      r?.();
      for (const m of R.noAO || []) m.visible = m.userData.v;
    };
  }
  function setScale(v) {
    v = Math.round(v * 100) / 100;
    if (v === R.scale) return;
    R.scale = v;
    resize();
  }
  function resize() {
    const w = R.r.domElement.clientWidth || innerWidth, h = R.r.domElement.clientHeight || innerHeight;
    R.r.setPixelRatio(R.base * R.scale);
    R.r.setSize(w, h, false);
    R.cam.aspect = w / h;
    R.cam.fov = R.street ? R.cam.fov : w < h ? 50 : 38;
    R.cam.updateProjectionMatrix();
    if (R.comp) {
      R.comp.setPixelRatio(R.r.getPixelRatio());
      R.comp.setSize(w, h);
      R.look.uniforms.px.value.set(1 / w, 1 / h);
    }
  }
  var v3 = new THREE.Vector3();
  function camUpdate(dt) {
    const c = R.c, k = 1 - Math.exp(-dt * 9), lim = HALF + 6;
    c.tx = clamp(c.tx, -lim, lim);
    c.tz = clamp(c.tz, -lim, lim);
    c.tdist = clamp(c.tdist, 4, farthest());
    c.tpitch = clamp(c.tpitch, 0.16, 1.45);
    for (const a of ["x", "z", "yaw", "pitch", "dist"]) c[a] += (c["t" + a] - c[a]) * k;
    c.y += (Math.max(0, ground(c.x, c.z)) - c.y) * k;
    const cp = Math.cos(c.pitch), X = c.x + Math.sin(c.yaw) * cp * c.dist, Z = c.z + Math.cos(c.yaw) * cp * c.dist;
    let Y = c.y + Math.sin(c.pitch) * c.dist;
    Y = Math.max(Y, ground(X, Z) + 1.2);
    R.cam.position.set(X, Y, Z);
    R.cam.lookAt(c.x, c.y + 0.3, c.z);
    if (R.shake > 0) {
      R.shake = Math.max(0, R.shake - dt * 0.6);
      const a = R.shake * 0.35;
      R.cam.position.x += (Math.random() - 0.5) * a;
      R.cam.position.y += (Math.random() - 0.5) * a;
    }
    R.cam.near = clamp(c.dist * 0.04, 0.12, 3);
    R.cam.far = 420 + c.dist * 2;
    R.cam.updateProjectionMatrix();
    R.cam.updateMatrixWorld();
    R.sky.position.copy(R.cam.position);
    R.scene.fog.near = 70 + c.dist * 1.1;
    R.scene.fog.far = 230 + c.dist * 2.4;
    const ext = clamp(c.dist * (c.pitch < 0.6 ? 1.15 : 0.92), 10, 105), sc = R.sun.shadow.camera;
    if (Math.abs(sc.right - ext) > ext * 0.04) {
      sc.left = sc.bottom = -ext;
      sc.right = sc.top = ext;
      sc.near = 1;
      sc.far = 320;
      sc.updateProjectionMatrix();
      R.sun.shadow.normalBias = 0.02 + ext * 11e-4;
      R.sun.shadow.bias = -2e-4 - ext * 6e-6;
    }
    const fx = c.x - Math.sin(c.yaw) * cp * ext * 0.25, fz = c.z - Math.cos(c.yaw) * cp * ext * 0.25, st = ext * 2 / R.sun.shadow.mapSize.x * 4;
    R.sun.target.position.set(Math.round(fx / st) * st, 0, Math.round(fz / st) * st);
    R.sun.position.copy(R.sun.target.position).addScaledVector(U.uSun.value, 150);
    R.sun.target.updateMatrixWorld();
  }
  function streetCam(x, y, z, yaw, pitch, roll, fov) {
    if (R.shake > 0) R.shake = Math.max(0, R.shake - 0.02);
    const k = Math.min(0.5, R.shake) * 0.012, c = R.cam;
    c.position.set(x + (Math.random() - 0.5) * k, y + (Math.random() - 0.5) * k, z + (Math.random() - 0.5) * k);
    c.rotation.order = "YXZ";
    c.rotation.set(pitch, yaw + Math.PI, roll);
    c.fov = fov;
    c.near = 0.011;
    c.far = 420;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    R.sky.position.copy(c.position);
    R.scene.fog.near = 26;
    R.scene.fog.far = 230;
    const ext = 13, sc = R.sun.shadow.camera;
    if (sc.right !== ext) {
      sc.left = sc.bottom = -ext;
      sc.right = sc.top = ext;
      sc.near = 1;
      sc.far = 320;
      sc.updateProjectionMatrix();
    }
    R.sun.shadow.normalBias = 6e-3;
    R.sun.shadow.bias = -12e-5;
    const fx = x + Math.sin(yaw) * ext * 0.62, fz = z + Math.cos(yaw) * ext * 0.62, st = ext * 2 / R.sun.shadow.mapSize.x * 16;
    R.sun.target.position.set(Math.round(fx / st) * st, 0, Math.round(fz / st) * st);
    R.sun.position.copy(R.sun.target.position).addScaledVector(U.uSun.value, 150);
    R.sun.target.updateMatrixWorld();
    if (R.ccam) {
      R.ccam.quaternion.copy(c.quaternion);
      R.ccam.fov = fov;
      R.ccam.aspect = c.aspect;
      R.ccam.updateProjectionMatrix();
      R.ccam.updateMatrixWorld();
      R.csun.position.copy(U.uSun.value).multiplyScalar(5);
      R.csun.color.copy(R.sun.color);
      R.csun.intensity = R.sun.intensity * 0.5;
      R.chemi.color.copy(R.hemi.color);
      R.chemi.groundColor.copy(R.hemi.groundColor);
      R.chemi.intensity = R.hemi.intensity * 0.9 + 0.12;
      R.cs.environment = R.scene.environment;
      R.cs.environmentIntensity = R.scene.environmentIntensity;
    }
  }
  function cockpit(on2) {
    R.cockOn = on2;
    if (R.cockPass) {
      R.cockPass.enabled = on2;
      if (!on2) R.cockPass.shrink();
    }
  }
  function streetLook(on2) {
    R.street = on2;
    R.ao?.updateGtaoMaterial({ radius: on2 ? 0.13 : 0.55, thickness: on2 ? 0.4 : 1.2 });
    if (!on2) {
      R.cam.rotation.order = "XYZ";
      R.sun.shadow.camera.right = 0;
      cockpit(false);
      R.beam.intensity = 0;
      resize();
    }
  }
  var tick3 = 0;
  function prepare() {
    const c = R.cam, sc = R.sun.shadow.camera, sh = R.r.shadowMap, every = V.q.every;
    const moved = look(c, R.sun, U.uSun.value, R.sun.target.position, sc.right, R.street ? 8 : R.c.dist);
    update(moved);
    if (R.lampGlow) R.lampGlow.visible = U.uNight.value > 2e-3;
    if (!R.sun.shadow.map || ++tick3 >= (R.street ? Math.min(2, every) : every)) {
      tick3 = 0;
      sh.needsUpdate = true;
    }
  }
  function frame(dt) {
    U.uTime.value += dt;
    U.uOv.value += ((R.ovT || 0) - U.uOv.value) * Math.min(1, dt * 8);
    if (U.uOv.value < 0.01 && !R.ovT) U.uOv.value = 0;
    U.uZoneA.value += ((R.zoneT || 0) - U.uZoneA.value) * Math.min(1, dt * 8);
    U.uGrid.value += ((R.gridT || 0) - U.uGrid.value) * Math.min(1, dt * 8);
    prepare();
    R.r.info.reset();
    if (R.comp) {
      R.bloom.strength = R.street ? lerp(0.07, 0.2, U.uNight.value) : lerp(0.12, 0.5, U.uNight.value);
      R.bloom.threshold = lerp(0.96, 0.72, U.uNight.value);
      R.look.uniforms.tilt.value = R.tilt && !R.street ? clamp(1.5 - R.c.dist / 70, 0.35, 1.2) : 0;
      R.comp.render(dt);
    } else {
      R.r.render(R.scene, R.cam);
      if (R.cockOn) {
        R.r.autoClear = false;
        R.r.clearDepth();
        R.r.render(R.cs, R.ccam);
        R.r.autoClear = true;
      }
    }
  }
  var rc = new THREE.Raycaster();
  var nd = new THREE.Vector2();
  function ray(px2, py22) {
    const b = R.r.domElement.getBoundingClientRect();
    nd.set((px2 - b.left) / b.width * 2 - 1, -(py22 - b.top) / b.height * 2 + 1);
    rc.setFromCamera(nd, R.cam);
    return rc.ray;
  }
  function pick(px2, py22, topAt22) {
    const q = ray(px2, py22), o = q.origin, d = q.direction;
    let t3 = 0;
    const st = 0.18;
    if (d.y >= -0.01 && o.y > 25) return null;
    if (o.y > 24) t3 = (o.y - 24) / -d.y;
    for (let i = 0; i < 2600; i++, t3 += st * (t3 > 120 ? 2 : 1)) {
      const x = o.x + d.x * t3, y = o.y + d.y * t3, z = o.z + d.z * t3, tx3 = Math.floor(x + HALF), ty = Math.floor(z + HALF), g = Math.max(0, ground(x, z));
      if (topAt22 && inMap(tx3, ty)) {
        const h = topAt22(idx(tx3, ty));
        if (h && y < h) return { x: tx3, y: ty, wx: x, wz: z, hit: 1 };
      }
      let rd = g;
      if (inMap(tx3, ty) && y < g + 4) {
        const i2 = idx(tx3, ty);
        if (W.road[i2] || W.over[i2] || W.edge[i2]) rd = Math.max(g, roadAt(x + HALF, z + HALF)?.h ?? g);
      }
      if (y <= rd) return { x: tx3, y: ty, wx: x, wz: z, wy: rd, in: inMap(tx3, ty) };
      if (t3 > 500) break;
    }
    return null;
  }
  function showTiles(list22) {
    if (!list22 || !list22.length) {
      R.cursor.visible = false;
      return;
    }
    const p = new Float32Array(list22.length * 18), c = new Float32Array(list22.length * 18);
    let k = 0;
    for (const [x, y, col] of list22) {
      const H = (a, b) => {
        return Math.max(0.05, corner(a, b), inMap(x, y) && (W.road[idx(x, y)] || W.over[idx(x, y)]) ? roadAt(x + 0.5, y + 0.5)?.h ?? 0 : 0) + 0.06;
      }, X = wx(x), Z = wz(y), e = 0.03;
      for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        p[k] = X + (u ? 1 - e : e);
        p[k + 1] = H(x + u, y + v);
        p[k + 2] = Z + (v ? 1 - e : e);
        c[k] = col[0] ** 2.2;
        c[k + 1] = col[1] ** 2.2;
        c[k + 2] = col[2] ** 2.2;
        k += 3;
      }
    }
    const g = R.cursor.geometry;
    g.dispose();
    const n3 = new THREE.BufferGeometry();
    n3.setAttribute("position", new THREE.BufferAttribute(p, 3));
    n3.setAttribute("color", new THREE.BufferAttribute(c, 3));
    R.cursor.geometry = n3;
    R.cursor.visible = true;
  }
  var ghosts = /* @__PURE__ */ new Map();
  function showRoad(L2, spot2) {
    if (!R.lane) {
      R.lane = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
      R.lane.frustumCulled = false;
      R.lane.renderOrder = 5;
      R.scene.add(R.lane);
      R.noAO.push(R.lane);
    }
    if (!L2?.length && !spot2) {
      R.lane.visible = false;
      return;
    }
    const P3 = [], C3 = [], put3 = (p2, c) => {
      P3.push(p2[0] - HALF, p2[1], p2[2] - HALF);
      C3.push(c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2);
    }, p = {};
    for (const s of L2 || []) {
      const a = s.a ?? 0, b = s.b ?? s.g.L, n3 = Math.max(1, Math.ceil((b - a) / (s.g.straight ? 1 : 0.4)));
      let o = null;
      for (let i = 0; i <= n3; i++) {
        const d = a + (b - a) * i / n3, h = s.h(d) + 0.05;
        along(s.g, d, p);
        const l = [p.x + p.ty * s.tw, h, p.y - p.tx * s.tw], r = [p.x - p.ty * s.tw, h, p.y + p.tx * s.tw];
        if (o) for (const q of [o[0], o[1], r, o[0], r, l]) put3(q, s.col);
        o = [l, r];
      }
    }
    if (spot2) for (let i = 0; i < 24; i++) {
      const q = (k, r) => [spot2.x + Math.cos(k / 24 * 6.2832) * r, spot2.h + 0.06, spot2.y + Math.sin(k / 24 * 6.2832) * r], a = spot2.r - 0.07;
      for (const v of [q(i, a), q(i, spot2.r), q(i + 1, spot2.r), q(i, a), q(i + 1, spot2.r), q(i + 1, a)]) put3(v, spot2.col);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C3, 3));
    R.lane.geometry.dispose();
    R.lane.geometry = g;
    R.lane.visible = true;
  }
  function ghost(id, x, y, z, ry, ok) {
    for (const [k, g2] of ghosts) g2.mesh.visible = k === id;
    if (!id) return;
    let g = ghosts.get(id);
    if (!g) {
      const m = model(id);
      g = new Pool(R.scene, m.geo, R.ghostMat, 1, false);
      g.add();
      R.noAO.push(g.mesh);
      ghosts.set(id, g);
    }
    g.mesh.visible = true;
    g.put(0, x, y, z, ry);
    g.state(0, 1, 0, ok ? 2 : 3, 0);
  }
  var th;
  var pend = [];
  var cut = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.1)];
  function thumb(id) {
    return new Promise((res) => pend.push([id, res]));
  }
  function thumbStep() {
    if (!pend.length) return;
    const [id, res] = pend.shift();
    const w = 176, h = 132;
    if (!th) {
      th = { s: new THREE.Scene(), c: new THREE.PerspectiveCamera(24, w / h, 0.1, 100), rt: new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), b: new Uint8Array(w * h * 4) };
      const l = new THREE.DirectionalLight("#fff2de", 3.2);
      l.position.set(4, 7, 5);
      th.s.add(l, new THREE.HemisphereLight("#dbe9f5", "#8a8f78", 1.5));
    }
    const m = model(id), p = new Pool(th.s, m.geo, R.city, 1, false);
    p.add();
    p.put(0, 0, 0, 0, 0);
    p.data(0, 0.93, 0.9, 0.85, 0.3);
    const rot = (m.rot || []).map((r) => {
      const q = new Pool(th.s, model("V_" + r.kind).geo, R.city, 1, false);
      q.add();
      q.put(0, ...r.p, 0);
      return q;
    });
    m.geo.computeBoundingBox();
    const b = m.geo.boundingBox, H = Math.max(m.h, rot.length ? 2.1 : 0), rad = Math.max(Math.hypot(b.max.x, b.max.z) * 1.02, H * 0.62), D = rad / Math.sin(12 * Math.PI / 180) * 0.98;
    th.c.position.set(D * 0.55, D * 0.5 + H * 0.4, D * 0.67);
    th.c.lookAt(0, H * 0.42, 0);
    th.s.environment = R.scene.environment;
    th.s.environmentIntensity = 0.5;
    const sv = [U.uNight.value, U.uOv.value, U.uCloud.value, U.uSnow.value, R.r.toneMappingExposure], cc = new THREE.Color(), ca = R.r.getClearAlpha();
    R.r.getClearColor(cc);
    U.uNight.value = U.uOv.value = U.uCloud.value = U.uSnow.value = 0;
    R.r.setRenderTarget(th.rt);
    R.r.setClearColor(0, 0);
    R.r.clear();
    R.r.clippingPlanes = cut;
    R.r.render(th.s, th.c);
    R.r.clippingPlanes = [];
    R.r.readRenderTargetPixels(th.rt, 0, 0, w, h, th.b);
    R.r.setRenderTarget(null);
    R.r.setClearColor(cc, ca);
    [U.uNight.value, U.uOv.value, U.uCloud.value, U.uSnow.value] = sv;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d"), im = g.createImageData(w, h);
    const enc = (v) => v;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) im.data[o + k] = enc(Math.min(255, th.b[a + k]));
      im.data[o + 3] = th.b[a + 3];
    }
    g.putImageData(im, 0, 0);
    for (const q of [p, ...rot]) {
      th.s.remove(q.mesh);
      q.mesh.geometry = new THREE.BufferGeometry();
    }
    res(cv.toDataURL());
  }

  // src/agents.js
  var agents_exports = {};
  __export(agents_exports, {
    A: () => A,
    CCOL: () => CCOL,
    TR: () => T,
    agents: () => agents,
    clearAgents: () => clearAgents,
    crane: () => crane,
    disaster: () => disaster,
    dispatch: () => dispatch,
    dropCar: () => dropCar,
    emit: () => emit,
    events: () => events,
    firework: () => firework,
    furniture: () => furniture,
    getPool: () => getPool,
    horn: () => horn,
    icons: () => icons,
    initAgents: () => initAgents,
    notePath: () => notePath,
    onAgent: () => onAgent,
    phase: () => phase,
    rebuildSmoke: () => rebuildSmoke,
    smokeList: () => smokeList,
    uncrane: () => uncrane,
    unwatchB: () => unwatchB,
    watchB: () => watchB,
    weather: () => weather
  });

  // src/trains.js
  var trains_exports = {};
  __export(trains_exports, {
    clearTrains: () => clearTrains,
    runTrains: () => runTrains,
    trainList: () => trainList
  });
  var CAR = 0.95;
  var GAP = 0.05;
  var STEP = 0.25;
  var PI3 = Math.PI;
  var trains = [];
  var gates = [];
  var key2 = "";
  var look2 = 0;
  var clock = 0;
  var pools2 = {};
  var held = /* @__PURE__ */ new Map();
  var pool = (k) => pools2[k] ||= new Pool(R.scene, model("V_" + k).geo, R.city, 8, true);
  var turn2 = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  var armAt = (s, end) => net.rn.get(end ? s.b : s.a).arms.find((a) => a.s === s && a.end === end);
  var onward = (n3, p) => n3.arms.filter((q) => q !== p && Math.abs(turn2(p.ang + PI3, q.ang)) < 0.6);
  function clearTrains() {
    for (const k in pools2) pools2[k].clear();
    trains = [];
    gates = [];
    held.clear();
    key2 = "";
  }
  function route2(A2, B) {
    if (A2.s === B.s) return [{ s: A2.s, a: A2.d, b: B.d }];
    const dist = /* @__PURE__ */ new Map(), prev2 = /* @__PURE__ */ new Map(), open2 = [];
    let best = null, bd = 1e9;
    const push2 = (n3, arm, d, from) => {
      const k = n3.id + ":" + arm.s.id + ":" + arm.end;
      if (d >= (dist.get(k) ?? 1e9)) return;
      dist.set(k, d);
      prev2.set(k, from);
      open2.push({ d, n: n3, arm, k });
    };
    push2(net.rn.get(A2.s.b), armAt(A2.s, 1), A2.s.g.L - A2.d, { t: { s: A2.s, a: A2.d, b: A2.s.g.L } });
    push2(net.rn.get(A2.s.a), armAt(A2.s, 0), A2.d, { t: { s: A2.s, a: A2.d, b: 0 } });
    while (open2.length) {
      let m = 0;
      for (let i = 1; i < open2.length; i++) if (open2[i].d < open2[m].d) m = i;
      const { d, n: n3, arm, k } = open2.splice(m, 1)[0];
      if (d > bd || d > (dist.get(k) ?? 1e9)) continue;
      for (const q of onward(n3, arm)) {
        const s = q.s, from = q.end ? s.g.L : 0, to = q.end ? 0 : s.g.L;
        if (s === B.s) {
          const e = d + Math.abs(B.d - from);
          if (e < bd) {
            bd = e;
            best = { k, t: { s, a: from, b: B.d } };
          }
          continue;
        }
        push2(net.rn.get(q.end ? s.a : s.b), armAt(s, q.end ? 0 : 1), d + s.g.L, { k, t: { s, a: from, b: to } });
      }
    }
    if (!best) return null;
    const out = [best.t];
    for (let p = prev2.get(best.k); p; p = p.k ? prev2.get(p.k) : null) {
      out.unshift(p.t);
      if (!p.k) break;
    }
    return out;
  }
  function beyond2(s, d, way, len2) {
    const out = [];
    let left = len2;
    for (let k = 0; k < 20 && left > 1e-3; k++) {
      const end = way > 0 ? s.g.L : 0, run3 = Math.min(left, Math.abs(end - d));
      out.push({ s, a: d, b: d + way * run3 });
      left -= run3;
      if (left <= 1e-3) break;
      const n3 = net.rn.get(way > 0 ? s.b : s.a), p = armAt(s, way > 0 ? 1 : 0), Q4 = onward(n3, p);
      if (!Q4.length) break;
      const q = Q4.reduce((x, y) => Math.abs(turn2(p.ang + PI3, x.ang)) < Math.abs(turn2(p.ang + PI3, y.ang)) ? x : y);
      s = q.s;
      way = q.end ? -1 : 1;
      d = q.end ? s.g.L : 0;
    }
    return out;
  }
  var flip = (P3) => P3.slice().reverse().map((t3) => ({ s: t3.s, a: t3.b, b: t3.a }));
  function sample(T2) {
    const P3 = [], X = [];
    let at4 = 0;
    for (const t3 of T2) {
      const L2 = Math.abs(t3.b - t3.a), n3 = Math.max(1, Math.ceil(L2 / STEP)), way = Math.sign(t3.b - t3.a) || 1, R22 = ROADS[t3.s.t], off = R22.tracks > 1 ? trackOff(R22)[1] * way : 0;
      for (let i = P3.length ? 1 : 0; i <= n3; i++) {
        const p = pointAt(t3.s, t3.a + (t3.b - t3.a) * i / n3);
        P3.push({ x: p.x - p.ty * off, y: p.y + p.tx * off, h: p.h, at: at4 + L2 * i / n3 });
      }
      for (const x of t3.s.xs || []) if ((x.d - t3.a) * way >= 0 && (x.d - t3.a) * way <= L2) X.push({ x, at: at4 + Math.abs(x.d - t3.a) });
      at4 += L2;
    }
    return { P: P3, X, L: at4 };
  }
  var tmp2 = { x: 0, y: 0, h: 0 };
  function at2(P3, d) {
    let lo = 0, hi2 = P3.length - 1;
    if (d <= P3[0].at) return Object.assign(tmp2, P3[0]);
    if (d >= P3[hi2].at) return Object.assign(tmp2, P3[hi2]);
    while (hi2 - lo > 1) {
      const m = lo + hi2 >> 1;
      if (P3[m].at < d) lo = m;
      else hi2 = m;
    }
    const a = P3[lo], b = P3[hi2], f2 = (d - a.at) / (b.at - a.at || 1);
    tmp2.x = lerp(a.x, b.x, f2);
    tmp2.y = lerp(a.y, b.y, f2);
    tmp2.h = lerp(a.h, b.h, f2);
    return tmp2;
  }
  function lines2(kind) {
    const st = [...C2.b.values()].filter((b) => b.s && S[b.s].stop === kind).map((b) => ({ b, q: stationTrack(b.x, b.y, b.w, b.d, b.rot) })).filter((o) => o.q);
    for (const n3 of net.rn.values()) if (edgeOf(n3)) {
      const a = n3.arms[0];
      st.push({ edge: 1, q: { s: a.s, d: a.end ? Math.max(0, a.s.g.L - 0.3) : Math.min(0.3, a.s.g.L) } });
    }
    const out = [], used = /* @__PURE__ */ new Set();
    for (const o of st) {
      if (used.has(o)) continue;
      const grp = [o];
      used.add(o);
      for (const p of st) if (!used.has(p) && route2(o.q, p.q)) {
        grp.push(p);
        used.add(p);
      }
      if (grp.length < 2 || grp.every((p) => p.edge)) continue;
      const far2 = (a) => grp.reduce((m, p) => {
        const r = route2(a.q, p.q), l = r ? r.reduce((s, t3) => s + Math.abs(t3.b - t3.a), 0) : 0;
        return l > m[1] ? [p, l] : m;
      }, [a, -1])[0];
      const order = [far2(grp[0])], left = new Set(grp.filter((p) => p !== order[0]));
      while (left.size) {
        const a = order.at(-1);
        let best = null, bl = 1e9;
        for (const p of left) {
          const r = route2(a.q, p.q), l = r ? r.reduce((s, t3) => s + Math.abs(t3.b - t3.a), 0) : 1e9;
          if (l < bl) {
            bl = l;
            best = p;
          }
        }
        if (!best || bl > 1e8) break;
        order.push(best);
        left.delete(best);
      }
      if (order.length > 1) out.push(order);
    }
    return out;
  }
  function leg(a, b, len2) {
    const T2 = route2(a.q, b.q);
    if (!T2) return null;
    const f2 = T2[0], l = T2.at(-1), w0 = Math.sign(f2.b - f2.a) || 1, w1 = Math.sign(l.b - l.a) || 1;
    const back2 = flip(beyond2(f2.s, f2.a, -w0, len2 / 2 + 0.6)), ahead = beyond2(l.s, l.b, w1, len2 / 2 + 0.6);
    const run3 = sample([...back2, ...T2, ...ahead]), pre = back2.reduce((s, t3) => s + Math.abs(t3.b - t3.a), 0), main = T2.reduce((s, t3) => s + Math.abs(t3.b - t3.a), 0);
    run3.u0 = Math.min(run3.L, pre + Math.min(len2 / 2, main));
    run3.u1 = Math.max(run3.u0, Math.min(run3.L - 0.15, pre + main + len2 / 2));
    run3.segs = T2.map((t3) => t3.s.id + (ROADS[t3.s.t].tracks > 1 ? ":" + Math.sign(t3.b - t3.a) : ""));
    return run3;
  }
  function plan() {
    const k = net.ver + "|" + [...C2.b.values()].filter((b) => b.s && S[b.s].stop).map((b) => b.id).join();
    if (k === key2) return;
    key2 = k;
    for (const t3 of trains) free(t3);
    for (const kk in pools2) pools2[kk].clear();
    trains = [];
    for (const kind of [1, 2]) for (const order of lines2(kind)) {
      const cars3 = kind > 1 ? 5 : order.length > 3 ? 4 : 3, len2 = cars3 * CAR + (cars3 - 1) * GAP, legs2 = [];
      for (let i = 0; i + 1 < order.length; i++) {
        const go = leg(order[i], order[i + 1], len2), back2 = leg(order[i + 1], order[i], len2);
        if (go && back2) legs2.push([go, back2]);
      }
      if (!legs2.length) continue;
      const L2 = legs2.reduce((s, l) => s + l[0].L, 0), single = legs2.some((l) => l[0].segs.some((q) => !q.includes(":"))), n3 = single ? 1 : clamp(Math.round(L2 / 40), 1, 3);
      for (let j = 0; j < n3; j++) {
        const t3 = { legs: legs2, i: Math.floor(j * legs2.length / n3), dir: j % 2 ? -1 : 1, cars: cars3, len: len2, v: 0, wait: 2 + j * 4, kinds: Array.from({ length: cars3 }, (_, c) => c === 0 || c === cars3 - 1 && kind < 2 ? "loco" : kind > 1 ? "wagon" : "coach") };
        t3.u = run(t3).u0;
        trains.push(t3);
      }
    }
    for (const kk in pools2) pools2[kk].clear();
    for (const t3 of trains) t3.slots = t3.kinds.map((k2) => pool(k2).add(null));
    gatesFor();
  }
  var run = (t3) => t3.legs[t3.i][t3.dir > 0 ? 0 : 1];
  function free(t3) {
    for (const [k, o] of held) if (o === t3) held.delete(k);
  }
  function take(t3) {
    const r = run(t3);
    if (r.segs.some((k) => held.has(k) && held.get(k) !== t3)) return false;
    for (const k of r.segs) held.set(k, t3);
    return true;
  }
  function gatesFor() {
    gates = [];
    for (const k of ["gatepost", "gatearm"]) pools2[k]?.clear();
    const seen = /* @__PURE__ */ new Set();
    for (const s of rails) for (const x of s.xs || []) {
      if (seen.has(x)) continue;
      seen.add(x);
      const r = x.road, T2 = ROADS[r.t], p = pointAt(r, x.sd);
      for (const k of [-1, 1]) {
        const fx = -k * p.tx, fy = -k * p.ty, side2 = T2.hw + 0.07, back2 = x.tw + 0.18, gx = x.x + fx * back2 - fy * side2, gy = x.y + fy * back2 + fx * side2;
        gates.push({ x, k: xkey(x), gx, gy, h: p.h, ry: Math.atan2(fy, -fx), post: pool("gatepost").add(null), arm: pool("gatearm").add(null), len: T2.hw * 2 / 0.5, lv: 0 });
      }
    }
  }
  var xkey = (x) => x.rail.id + ":" + x.road.id + ":" + Math.round(x.d * 10);
  var live2 = /* @__PURE__ */ new Map();
  function trainList() {
    return trains;
  }
  function runTrains(dt, real) {
    clock += real;
    if ((look2 -= real) < 0) {
      look2 = 0.8;
      plan();
    }
    const shut2 = /* @__PURE__ */ new Set();
    live2 = new Map(rails.flatMap((s) => (s.xs || []).map((x) => [xkey(x), x])));
    for (const t3 of trains) {
      let r = run(t3);
      if (t3.wait > 0) {
        t3.wait -= dt;
        t3.v = 0;
        if (t3.wait <= 0 && !take(t3)) t3.wait = 0.5;
      } else {
        const left = r.u1 - t3.u, top2 = 0.95 + (ROADS[rails[0]?.t]?.tracks > 1 ? 0.4 : 0);
        const want = Math.min(top2, Math.sqrt(0.02 + 1.1 * Math.max(0, left)));
        t3.v = t3.v < want ? Math.min(want, t3.v + dt * 0.35) : want;
        t3.u += t3.v * dt;
        if (t3.u >= r.u1 - 0.01) {
          free(t3);
          const n3 = t3.legs.length;
          if (t3.dir > 0 && t3.i === n3 - 1 || t3.dir < 0 && t3.i === 0) t3.dir = -t3.dir;
          else t3.i += t3.dir;
          r = run(t3);
          t3.u = r.u0;
          t3.wait = 4 + Math.random() * 2;
        }
      }
      for (const c of r.X) if (c.at > t3.u - t3.len - 0.3 && c.at < t3.u + (t3.wait > 0 ? 0.6 : 3.2)) shut2.add(xkey(c.x));
      draw(t3, r);
    }
    for (const s of rails) for (const x of s.xs || []) x.shut = shut2.has(xkey(x)) ? 1 : 0;
    for (const g of gates) {
      g.x = live2.get(g.k) || g.x;
      g.lv = clamp(g.lv + (g.x.shut ? 1 : -1) * dt * 0.8, 0, 1);
      pool("gatepost").put(g.post, g.gx - HALF, g.h, g.gy - HALF, g.ry);
      pool("gatearm").putQ(g.arm, g.gx - HALF, g.h + 0.19, g.gy - HALF, g.ry, 0, lerp(1.45, 0, g.lv), 1);
    }
  }
  function draw(t3, r) {
    for (let c = 0; c < t3.cars; c++) {
      const mid4 = t3.u - CAR / 2 - c * (CAR + GAP), f2 = { ...at2(r.P, mid4 + CAR * 0.42) }, b = at2(r.P, mid4 - CAR * 0.42);
      const x = (f2.x + b.x) / 2, y = (f2.y + b.y) / 2, h = (f2.h + b.h) / 2, back2 = c && c === t3.cars - 1 && t3.kinds[c] === "loco", yaw = Math.atan2(f2.x - b.x, f2.y - b.y) + (back2 ? PI3 : 0), pitch = -Math.atan2(f2.h - b.h, CAR * 0.84) * (back2 ? -1 : 1);
      pool(t3.kinds[c]).putQ(t3.slots[c], x - HALF, h + 0.075, y - HALF, yaw, pitch, 0, 1);
    }
  }

  // src/ships.js
  var ships_exports = {};
  __export(ships_exports, {
    clearShips: () => clearShips,
    shipList: () => shipList,
    ships: () => ships
  });
  var KIND = {
    cargo: { c: 3, v: 1.5, turn: 0.42 },
    cruise: { c: 3, v: 1.3, turn: 0.4 },
    ferry: { c: 2, v: 1.15, turn: 0.9 },
    trawler: { c: 1, v: 0.8, turn: 1.2 },
    yacht: { c: 1, v: 0.7, turn: 1.1 },
    boat: { c: 1, v: 0.85, turn: 1.6 }
  };
  var HUES = [[0.12, 0.2, 0.34], [0.45, 0.09, 0.07], [0.1, 0.3, 0.24], [0.2, 0.21, 0.23], [0.62, 0.3, 0.08]];
  var BOX = [[0.72, 0.2, 0.13], [0.16, 0.36, 0.6], [0.85, 0.6, 0.12], [0.2, 0.46, 0.28], [0.86, 0.86, 0.83]];
  var fleet = [];
  var crates = [];
  var cranes = [];
  var moored = [];
  var quays = null;
  var quaysK = "";
  var pools3 = {};
  var look3 = 0;
  var clock2 = 0;
  var spare = 0;
  var docks = /* @__PURE__ */ new Map();
  var rnd2 = (a, b) => a + Math.random() * (b - a);
  var pick2 = (a) => a[Math.random() * a.length | 0];
  var pool2 = (k) => pools3[k] ||= new Pool(R.scene, model("V_" + k).geo, R.city, 4, true);
  var turnTo2 = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function clearShips() {
    for (const k in pools3) pools3[k].clear();
    fleet = [];
    crates = [];
    cranes = [];
    moored = [];
    docks.clear();
    quaysK = "-";
    look3 = 0;
  }
  function steer(s, P3) {
    s.P = P3;
    s.S = [0];
    for (let i = 1; i < P3.length; i++) s.S.push(s.S[i - 1] + Math.hypot(P3[i].x - P3[i - 1].x, P3[i].y - P3[i - 1].y));
    s.at = 0;
    s.i = 0;
    s.done = false;
  }
  function launch(k, P3, o = {}) {
    if (P3.length < 2) return null;
    const s = { k, ...KIND[k], h: Math.atan2(P3[1].x - P3[0].x, P3[1].y - P3[0].y), now: 0, off: 0, size: o.grow ? 0 : 1, t: 0, ...o };
    steer(s, P3);
    s.x = P3[0].x;
    s.y = P3[0].y;
    pool2(k).add(s);
    pool2(k).data(s.slot, ...k === "cargo" ? pick2(HUES) : [1, 1, 1], Math.random());
    fleet.push(s);
    return s;
  }
  function sink(s) {
    pool2(s.k).remove(s.slot);
    fleet.splice(fleet.indexOf(s), 1);
    if (s.dock) s.dock.ship = null;
  }
  var at3 = { x: 0, y: 0 };
  function point(s, d) {
    const { P: P3, S: S2 } = s;
    let i = s.i;
    while (i < S2.length - 2 && S2[i + 1] < d) i++;
    while (i > 0 && S2[i] > d) i--;
    const l = S2[i + 1] - S2[i] || 1, t3 = clamp((d - S2[i]) / l, 0, 1);
    at3.x = lerp(P3[i].x, P3[i + 1].x, t3);
    at3.y = lerp(P3[i].y, P3[i + 1].y, t3);
    at3.i = i;
    return at3;
  }
  function sail(s, dt) {
    const L2 = s.S[s.S.length - 1], left = L2 - s.at, big = SHIP[s.c], ahead = point(s, Math.min(L2, s.at + Math.max(0.5, big.len * 0.8))), ax = ahead.x, ay = ahead.y, p = point(s, s.at);
    s.i = p.i;
    const want = left < 0.3 ? s.h : Math.atan2(ax - p.x, ay - p.y), off = turnTo2(s.h, want);
    s.h += clamp(off, -s.turn * dt, s.turn * dt);
    let v = s.v * Math.min(1, 0.12 + Math.sqrt(left / (s.c > 2 ? 9 : 4)) * (s.stops ? 1 : 9), 0.25 + s.at / (s.c > 2 ? 5 : 1.5)) * clamp(1.25 - Math.abs(off) * 1.1, 0.06, 1);
    if (s.c > 1) {
      for (const o of fleet) if (o !== s && o.c > 1) {
        const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy), f2 = (dx * Math.sin(s.h) + dy * Math.cos(s.h)) / (d || 1);
        if (f2 > 0.75 && d < big.len + SHIP[o.c].len + 1.6 && (Math.cos(o.h - s.h) > 0.3 && o.now <= s.now + 0.2 || o.now < 0.05) && !(o.dock && o.dock !== s.dock && o.mode === "dock")) v = Math.min(v, o.now > 0.05 ? o.now * 0.8 : 0.1);
      }
    }
    s.now = lerp(s.now, v, Math.min(1, dt * 1.2));
    s.at += s.now * dt;
    point(s, s.at);
    const i = cell(at3.x, at3.y), side2 = s.c > 1 && fitsAt(i, Math.min(3, s.c + 1)) ? clamp(Math.min(left, s.at) / 8 - 0.3, 0, 1) * 0.8 : 0;
    s.off = lerp(s.off, side2, Math.min(1, dt * 0.4));
    s.x = at3.x - Math.cos(s.h) * s.off;
    s.y = at3.y + Math.sin(s.h) * s.off;
    return s.at >= L2 - 0.015;
  }
  function put(s, dt) {
    const T2 = clock2 + s.slot * 1.7, small2 = s.c < 2, p = pool2(s.k);
    s.size = Math.min(1, s.size + dt * 0.5);
    if (s.fade) s.size = Math.max(0.01, 1 - s.fade);
    p.putQ(s.slot, s.x - HALF, 0.02 + Math.sin(T2 * 1.3) * (small2 ? 0.012 : 6e-3), s.y - HALF, s.h, Math.sin(T2) * (small2 ? 0.025 : 6e-3), Math.cos(T2 * 0.8) * (small2 ? 0.035 : 8e-3), s.size);
  }
  var wet = (p) => fitsAt(cell(p.x, p.y), 1, true);
  function inbound(o, way, c) {
    const P3 = way.slice(0, -1), q = P3[Math.max(0, P3.length - 8)] || way[0], k = (o.x - q.x) * o.hx + (o.y - q.y) * o.hy >= 0 ? 1 : -1, r = SHIP[c].len;
    const A2 = { x: o.x - k * o.hx * r * 2.2 + o.nx * (0.35 + r * 0.25), y: o.y - k * o.hy * r * 2.2 + o.ny * (0.35 + r * 0.25) }, B = { x: o.x - k * o.hx * r * 0.7 + o.nx * 0.04, y: o.y - k * o.hy * r * 0.7 + o.ny * 0.04 };
    while (P3.length > 1 && Math.hypot(P3.at(-1).x - o.x, P3.at(-1).y - o.y) < r * 2.6) P3.pop();
    return { P: [...P3.slice(0, -1), ...rounded([P3.at(-1) || way[0], ...wet(A2) ? [A2] : [{ x: o.gx, y: o.gy }], B, o], 2)], k };
  }
  function outbound(o, way, c, k) {
    const r = SHIP[c].len, P3 = way.slice(1), A2 = { x: o.x + k * o.hx * r * 1.6 + o.nx * (0.5 + r * 0.3), y: o.y + k * o.hy * r * 1.6 + o.ny * (0.5 + r * 0.3) };
    while (P3.length > 1 && Math.hypot(P3[0].x - o.x, P3[0].y - o.y) < r * 2) P3.shift();
    return rounded([{ x: o.x, y: o.y }, ...wet(A2) ? [A2] : [{ x: o.gx, y: o.gy }], P3[0]], 2).concat(P3.slice(1));
  }
  var seaCourse = (o, c) => smoothCourse(course(seaway(c), o.i), c);
  function outing(i, c, lo, hi2) {
    if (spare) return null;
    spare = 1;
    const D = field([i], c, { most: hi2 }), L2 = [];
    for (let k = 0; k < D.length; k++) if (D[k] < hi2 && D[k] > lo) {
      const p = mid2(k);
      if (p.x > -M * 0.7 && p.y > -M * 0.7 && p.x < N + M * 0.7 && p.y < N + M * 0.7) L2.push(k);
    }
    if (!L2.length) return null;
    return smoothCourse(course(D, pick2(L2)).reverse(), c);
  }
  var alive = (b) => b.bt >= 1 && !b.ab && !b.fire && C2.b.get(b.id) === b;
  function plan2() {
    const B = [];
    for (const b of C2.b.values()) if (b.s && KNOWN[b.s] && alive(b)) {
      const o = berthOf(b);
      if (!o.ok) continue;
      B.push(b);
      const d = docks.get(b.id);
      if (!d) docks.set(b.id, { b, at: o.at, wait: rnd2(1, 6), ship: null });
      else d.at = o.at;
    }
    const on2 = new Set(B.map((b) => b.id));
    for (const [id, d] of docks) if (!on2.has(id)) {
      docks.delete(id);
      for (const s of fleet.filter((q) => q.home === d || q.dock === d)) sink(s);
    }
    const lines3 = ferryLines(B), ids = new Set(lines3.map((l) => l.id));
    for (const s of fleet.filter((q) => q.line && !ids.has(q.line.id))) sink(s);
    for (const l of lines3) if (!fleet.some((s) => s.line?.id === l.id)) sailLine(l);
    const k = navKey();
    for (const s of [...fleet]) if (s.key !== k) {
      s.key = k;
      for (let d = s.at; d < s.S.at(-1) - 2; d += 1.5) {
        const p = point(s, d);
        if (shut(cell(p.x, p.y), s.c) && d > s.at + 2 && s.S.at(-1) - d > SHIP[s.c].len * 3) {
          sink(s);
          break;
        }
      }
    }
    const want = Math.min(10, Math.round(waters() / 700)), free3 = fleet.filter((s) => s.free);
    if (free3.length < want) {
      const i = cell(rnd2(-M * 0.6, N + M * 0.6), rnd2(-M * 0.6, N + M * 0.6));
      if (fitsAt(i, 1)) {
        const P3 = outing(i, 1, 100, 420);
        if (P3) launch(Math.random() < 0.3 ? "yacht" : "boat", P3, { free: 1, grow: 1 });
      }
    }
    build(B);
  }
  function sailLine(l) {
    const a = berthOf(l.a).at, b = berthOf(l.b).at, P3 = smoothCourse(course(field([b.i], 2, { most: 2400 }), a.i), 2);
    if (P3.length < 2) return;
    const s = launch("ferry", [{ x: a.x, y: a.y }, ...P3.slice(1, -1), { x: b.x, y: b.y }], { line: l, stops: 1, leg: 0, mode: "go" });
    if (s) s.from = P3;
  }
  var KNOWN = { harbour: "cargo", cruise: "cruise", fishery: "trawler", marina: "yacht", ferry: "ferry" };
  var STAY = { cargo: 24, cruise: 40, trawler: 7, yacht: 9 };
  function dockWork(d, dt) {
    const k = KNOWN[d.b.s], c = KIND[k].c;
    if (k === "ferry") return;
    if (k === "trawler" || k === "yacht") {
      if (fleet.filter((s) => s.home === d).length < (k === "yacht" ? 3 : 2) && (d.wait -= dt) < 0 && d.b.pw !== 0) {
        const P3 = outing(d.at.i, c, 130, k === "yacht" ? 380 : 480);
        if (!P3) return void (d.wait = 2);
        launch(k, outbound(d.at, P3, c, Math.random() < 0.5 ? 1 : -1), { home: d, mode: "out", stops: 1, back: P3, grow: 1 });
        d.wait = rnd2(6, 18);
      }
      return;
    }
    if (!d.ship && (d.wait -= dt) < 0 && d.b.pw && !d.b.prob) {
      const way = seaCourse(d.at, c);
      if (way.length < 2) return void (d.wait = 20);
      const o = inbound(d.at, way.slice().reverse(), c);
      d.ship = launch(k, o.P, { dock: d, mode: "in", stops: 1, grow: 1, side: o.k, way });
      d.wait = rnd2(10, 35);
    }
  }
  function crew(s, dt) {
    if (s.mode === "in" && s.done) {
      s.mode = "dock";
      s.t = STAY[s.k] * rnd2(0.8, 1.3);
    } else if (s.mode === "dock") {
      const o = s.dock.at, to = Math.atan2(o.hx * s.side, o.hy * s.side);
      s.h += turnTo2(s.h, to) * Math.min(1, dt * 1.5);
      s.now = 0;
      s.x = lerp(s.x, o.x, Math.min(1, dt));
      s.y = lerp(s.y, o.y, Math.min(1, dt));
      s.off = 0;
      if ((s.t -= dt) < 0 && !crates.some((c) => c.s === s)) {
        s.mode = "away";
        s.stops = 0;
        steer(s, outbound(o, s.way, s.c, s.side));
      }
    } else if (s.mode === "away" && s.done) {
      s.fade = (s.fade || 0) + dt * 0.5;
      if (s.fade >= 1) sink(s);
    } else if (s.mode === "out" && s.done) {
      s.mode = "fish";
      s.t = s.k === "yacht" ? rnd2(2, 6) : rnd2(12, 22);
      s.a = s.h;
    } else if (s.mode === "fish") {
      s.now = lerp(s.now, s.k === "yacht" ? 0.1 : 0.28, dt);
      s.h += dt * 0.35;
      s.x += Math.sin(s.h) * s.now * dt;
      s.y += Math.cos(s.h) * s.now * dt;
      if ((s.t -= dt) < 0) {
        s.mode = "home";
        const o = inbound(s.home.at, s.back.slice().reverse(), s.c);
        o.P[0] = { x: s.x, y: s.y };
        s.side = o.k;
        steer(s, o.P);
      }
    } else if (s.mode === "home" && s.done) {
      s.fade = (s.fade || 0) + dt * (s.size > 0.5 ? 0.12 : 1);
      if (s.fade >= 1) sink(s);
    } else if (s.mode === "go" && s.done) {
      s.mode = "wait";
      s.t = rnd2(4, 7);
    } else if (s.mode === "wait" && (s.t -= dt) < 0) {
      s.mode = "go";
      s.leg ^= 1;
      const a = berthOf(s.leg ? s.line.b : s.line.a).at, b = berthOf(s.leg ? s.line.a : s.line.b).at, P3 = s.leg ? s.from.slice().reverse() : s.from;
      if (!a || !b) return sink(s);
      steer(s, [{ x: a.x, y: a.y }, ...P3.slice(1, -1), { x: b.x, y: b.y }]);
    } else if (s.free && s.done) {
      const P3 = outing(cell(s.x, s.y), 1, 100, 420);
      if (P3) {
        P3[0] = { x: s.x, y: s.y };
        steer(s, P3);
      } else if (!spare) sink(s);
    }
  }
  function cargo(dt) {
    for (const q of cranes) {
      const s = q.d.ship, o = q.d.at, busy2 = s?.mode === "dock" && s.t > 1;
      q.x += clamp((busy2 ? q.to : q.e0) - q.x, -dt * 0.25, dt * 0.25);
      if (busy2 && Math.abs(q.to - q.x) < 0.02 && !q.crate) {
        if (q.n-- <= 0) {
          q.to = clamp(q.e0 + rnd2(-0.7, 0.7), -o.half + 0.3, o.half - 0.3);
          q.n = 3;
        } else {
          const c2 = { q, s, t: 0, out: Math.random() < 0.5 };
          pool2("crate").add(c2);
          pool2("crate").data(c2.slot, ...pick2(BOX), 0.5);
          q.crate = c2;
          crates.push(c2);
        }
      }
      const u = o.t - 0.34, X = o.x - o.nx * (SHIP[3].beam + 0.07) + o.nx * (u - o.t) + o.hx * q.x, Y = o.y - o.ny * (SHIP[3].beam + 0.07) + o.ny * (u - o.t) + o.hy * q.x;
      pool2("qcrane").put(q.slot, X - HALF, q.h, Y - HALF, Math.atan2(o.nx, o.ny));
      const c = q.crate;
      if (c) {
        c.t += dt / 4.2;
        const t3 = c.out ? 1 - c.t : c.t, e = clamp((t3 - 0.25) / 0.5, 0, 1), r = e * e * (3 - 2 * e), up = Math.min(1, Math.min(t3, 1 - t3) * 4), f2 = lerp(0.78, -0.34, r), lo = lerp(0.42, q.h, r);
        pool2("crate").put(c.slot, X + o.nx * f2 - HALF, lerp(lo, q.h + 0.82, up * up * (3 - 2 * up)), Y + o.ny * f2 - HALF, Math.atan2(o.hx, o.hy));
        if (c.t >= 1) {
          pool2("crate").remove(c.slot);
          crates.splice(crates.indexOf(c), 1);
          q.crate = null;
        }
      }
    }
  }
  function build(B) {
    const k = B.map((b) => [b.id, b.h, b.s, berthOf(b).at.t.toFixed(2)].join(":")).join();
    if (k === quaysK) return;
    quaysK = k;
    for (const c of crates) pool2("crate").remove(c.slot);
    for (const c of cranes) pool2("qcrane").remove(c.slot);
    for (const c of moored) pool2(c.k).remove(c.slot);
    crates = [];
    cranes = [];
    moored = [];
    const P3 = [], Nn = [], C3 = [];
    const quad = (a, b, c, d, n3, col) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ok = (u[1] * v[2] - u[2] * v[1]) * n3[0] + (u[2] * v[0] - u[0] * v[2]) * n3[1] + (u[0] * v[1] - u[1] * v[0]) * n3[2] > 0;
      for (const p of ok ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
        P3.push(p[0] - HALF, p[1], p[2] - HALF);
        Nn.push(...n3);
        C3.push(...col);
      }
    };
    for (const b of B) {
      const o = berthOf(b).at, e0 = { x: o.x - o.nx * (o.t + SHIP[S_DOCK[b.s]].beam + 0.07), y: o.y - o.ny * (o.t + SHIP[S_DOCK[b.s]].beam + 0.07) };
      const box3 = (a, c, t0, t1, y0, y1, top2, wall2 = top2) => {
        const q = (e, t3, y) => [e0.x + o.hx * e + o.nx * t3, y, e0.y + o.hy * e + o.ny * t3];
        quad(q(a, t0, y1), q(c, t0, y1), q(c, t1, y1), q(a, t1, y1), [0, 1, 0], top2);
        quad(q(a, t1, y0), q(c, t1, y0), q(c, t1, y1), q(a, t1, y1), [o.nx, 0, o.ny], wall2);
        quad(q(a, t0, y0), q(a, t1, y0), q(a, t1, y1), q(a, t0, y1), [-o.hx, 0, -o.hy], wall2);
        quad(q(c, t0, y0), q(c, t1, y0), q(c, t1, y1), q(c, t0, y1), [o.hx, 0, o.hy], wall2);
      };
      const X = (e, t3) => [e0.x + o.hx * e + o.nx * t3, e0.y + o.hy * e + o.ny * t3], wall = quay(...X(0, 0.4)), h = Math.max(b.h, 0.24, (wall ?? 0) + 0.05), w = o.half, CON = [0.55, 0.54, 0.5], PALE = [0.66, 0.65, 0.6], WOOD = [0.4, 0.29, 0.19], DARK = [0.09, 0.09, 0.1], YEL = [0.8, 0.58, 0.08];
      if (b.s === "harbour" || b.s === "cruise") {
        box3(-w + 0.02, w - 0.02, -0.05, o.t, -1.3, h, CON, [0.42, 0.41, 0.38]);
        box3(-w + 0.02, w - 0.02, o.t - 0.1, o.t + 0.01, h, h + 0.035, YEL);
        for (let e = -w + 0.3; e < w; e += 0.62) {
          box3(e - 0.04, e + 0.04, o.t, o.t + 0.05, -0.1, h - 0.06, DARK);
          box3(e + 0.28, e + 0.33, o.t - 0.22, o.t - 0.17, h, h + 0.07, DARK);
        }
        if (b.s === "harbour") for (const r of [0.2, 0.55]) box3(-w + 0.05, w - 0.05, o.t - r - 0.012, o.t - r + 0.012, h, h + 0.012, [0.3, 0.29, 0.28]);
        else {
          box3(-0.22, 0.22, -0.1, o.t - 0.12, h + 0.3, h + 0.34, [0.85, 0.87, 0.88]);
          for (const e of [-0.2, 0.2]) box3(e - 0.012, e + 0.012, 0, o.t - 0.14, h, h + 0.3, [0.45, 0.62, 0.68]);
          box3(-0.16, 0.16, o.t - 0.12, o.t + 0.16, h + 0.24, h + 0.42, [0.75, 0.78, 0.8]);
        }
        if (b.s === "harbour") for (const e of [-w * 0.46, w * 0.46]) {
          const q = { d: docks.get(b.id), x: e, e0: e, to: e, n: 2, h };
          pool2("qcrane").add(q);
          pool2("qcrane").data(q.slot, 1, 1, 1, 0.4);
          cranes.push(q);
        }
      } else {
        const g2 = b.s === "ferry" ? 0.42 : b.s === "marina" ? 0.2 : w * 0.8, deck2 = [], m = Math.max(2, Math.ceil(o.t / 0.4));
        for (let i = 0; i <= m; i++) {
          const t3 = -0.06 + (o.t + 0.06) * i / m, ground3 = Math.max(...[-g2, 0, g2].map((e) => land(...X(e, t3))), ...[-g2, 0, g2].map((e) => quay(...X(e, t3)) ?? -9));
          deck2.push([t3, Math.max(lerp(h, 0.27, clamp((t3 - 0.1) / Math.max(0.4, o.t - 0.5), 0, 1)), ground3 + 0.06)]);
        }
        const y = deck2[m][1], top2 = b.s === "fishery" ? PALE : WOOD, rim = b.s === "fishery" ? CON : WOOD;
        for (let i = 1; i <= m; i++) {
          const [t0, y0] = deck2[i - 1], [t1, y1] = deck2[i], q = (e, t3, v) => [e0.x + o.hx * e + o.nx * t3, v, e0.y + o.hy * e + o.ny * t3];
          quad(q(-g2, t0, y0), q(g2, t0, y0), q(g2, t1, y1), q(-g2, t1, y1), [0, 1, 0], top2);
          for (const z of [-1, 1]) quad(q(z * g2, t0, y0 - 0.06), q(z * g2, t1, y1 - 0.06), q(z * g2, t1, y1), q(z * g2, t0, y0), [o.hx * z, 0, o.hy * z], rim);
          if (i === m) quad(q(-g2, t1, y1 - 0.06), q(g2, t1, y1 - 0.06), q(g2, t1, y1), q(-g2, t1, y1), [o.nx, 0, o.ny], rim);
          if (i % 2) for (const e of [-g2 + 0.05, g2 - 0.05]) box3(e - 0.03, e + 0.03, t1 - 0.03, t1 + 0.03, -1.2, y1 - 0.04, WOOD);
        }
        for (const e of [-g2 + 0.05, g2 - 0.05]) box3(e - 0.035, e + 0.035, o.t - 0.05, o.t + 0.02, -1.2, y + 0.12, [0.25, 0.19, 0.13]);
        if (b.s === "marina") {
          for (const z of [-1, 1]) {
            let e = 0.2;
            const free3 = (a) => {
              const [x1, y1] = X(z * a, o.t + 0.1), [x2, y2] = X(z * a, o.t + 0.9);
              return fitsAt(cell(x1, y1), 1, true) && fitsAt(cell(x2, y2), 1, true);
            };
            while (e < w + 1.6 && free3(e + 0.45)) {
              e += 0.45;
              const c = { k: e * 7 % 3 < 1.6 ? "yacht" : "boat", z: X(z * (e - 0.2), o.t + 0.36), h: Math.atan2(-o.nx, -o.ny) };
              pool2(c.k).add(c);
              pool2(c.k).data(c.slot, 1, 1, 1, Math.random());
              moored.push(c);
              box3(Math.min(z * e - 0.02, z * e + 0.02), Math.max(z * e - 0.02, z * e + 0.02), o.t + 0.06, o.t + 0.6, 0.02, 0.075, WOOD);
            }
            if (e > 0.3) box3(z > 0 ? 0 : -e, z > 0 ? e : 0, o.t - 0.08, o.t + 0.06, 0.02, 0.085, WOOD);
          }
        }
      }
    }
    if (quays) {
      R.scene.remove(quays);
      quays.geometry.dispose();
      quays = null;
    }
    if (!P3.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C3, 3));
    quays = new THREE.Mesh(g, R.rmat[1]);
    quays.castShadow = quays.receiveShadow = true;
    quays.layers.enable(1);
    R.scene.add(quays);
  }
  var S_DOCK = { harbour: 3, cruise: 3, ferry: 2, fishery: 1, marina: 1 };
  function ships(dt, real, emit2) {
    clock2 += real;
    spare = 0;
    if ((look3 -= real) < 0) {
      look3 = 0.7;
      plan2();
    }
    if (dt) {
      for (const d of docks.values()) dockWork(d, dt);
      for (const s of [...fleet]) {
        if (s.mode !== "dock" && s.mode !== "wait" && s.mode !== "fish" && !s.done) s.done = sail(s, dt);
        crew(s, dt);
        if (s.now > 0.22 && Math.random() < dt * (s.c > 2 ? 14 : 5)) {
          const l = SHIP[s.c].len * 0.9, e = rnd2(-1, 1) * SHIP[s.c].beam;
          emit2(s.x - HALF - Math.sin(s.h) * l + Math.cos(s.h) * e, 0.02, s.y - HALF - Math.cos(s.h) * l - Math.sin(s.h) * e, { vy: 0, s: s.c > 2 ? 0.12 : 0.05, g: s.c > 2 ? 0.16 : 0.07, l: s.c > 2 ? 4 : 2, c: 0.95, a: 0.2 });
        }
        if (s.c > 2 && Math.random() < dt * (s.mode === "dock" ? 0.6 : 2)) emit2(s.x - HALF - Math.sin(s.h) * 1.75, 1.05, s.y - HALF - Math.cos(s.h) * 1.75, { vy: 0.18, s: 0.07, g: 0.14, l: 4, c: 0.45, a: 0.22 });
      }
      cargo(dt);
    }
    for (const s of fleet) put(s, dt);
    for (const c of moored) {
      const T2 = clock2 + c.slot * 2.1;
      pool2(c.k).putQ(c.slot, c.z[0] - HALF, 0.02 + Math.sin(T2) * 8e-3, c.z[1] - HALF, c.h, Math.sin(T2 * 0.9) * 0.02, Math.cos(T2) * 0.03, 0.92);
    }
  }
  var shipList = () => fleet;

  // src/traffic.js
  var traffic_exports = {};
  __export(traffic_exports, {
    T: () => T,
    addCar: () => addCar,
    cars: () => cars,
    clearTraffic: () => clearTraffic,
    doorOf: () => doorOf,
    dropCar: () => dropCar,
    noteTrip: () => noteTrip,
    peds: () => peds,
    phase: () => phase
  });
  var rnd3 = (a, b) => a + Math.random() * (b - a);
  var pick3 = (a) => a[Math.random() * a.length | 0];
  var KINDS2 = [["sedan", 34], ["suv", 26], ["van", 8], ["taxi", 6]];
  var LEN = { bus: 0.62, truck: 0.54, fire: 0.54, garbage: 0.54 };
  var GREEN = 7;
  var AMBER = 1.3;
  var GAP2 = 0.07;
  var T = { trips: [], fill: true, ver: 0 };
  function noteTrip(a, b, kind) {
    if (T.trips.length < 400) T.trips.push([a, b, kind]);
    else T.trips[Math.random() * 400 | 0] = [a, b, kind];
  }
  function clearTraffic() {
    A.cars.length = A.peds.length = T.trips.length = 0;
    T.fill = true;
  }
  function phase(n3) {
    const p = (n3.sgs || 1) * GREEN, t3 = (U.uTime.value + hash2(n3.id, 3) * p) % p, q = t3 % GREEN;
    return { g: t3 / GREEN | 0, amber: q > GREEN - AMBER };
  }
  var lanesOf = (s, d) => d ? ROADS[s.t].b : ROADS[s.t].f;
  var startOf = (l) => l.s.trim[l.d ? 1 : 0];
  var endOf = (l) => l.s.g.L - l.s.trim[l.d ? 0 : 1];
  var nodeAfter = (l) => net.n.get(l.d ? l.s.a : l.s.b);
  var tmp3 = {};
  function spot(l, x, off, o) {
    pointAt(l.s, l.d ? l.s.g.L - x : x, tmp3);
    const k = l.d ? -1 : 1;
    o.tx = tmp3.tx * k;
    o.ty = tmp3.ty * k;
    o.x = tmp3.x - o.ty * off;
    o.y = tmp3.y + o.tx * off;
    o.h = tmp3.h;
    return o;
  }
  function link(n3, p, i, q, j) {
    const key4 = p.s.id + "," + p.d + "," + i + "," + q.s.id + "," + q.d + "," + j, M3 = n3.links ||= /* @__PURE__ */ new Map();
    let c = M3.get(key4);
    if (c) return c;
    const a = spot(p, endOf(p), laneOff(ROADS[p.s.t], i), {}), b = spot(q, startOf(q), laneOff(ROADS[q.s.t], j), {}), l = Math.hypot(b.x - a.x, b.y - a.y), cr = a.tx * b.ty - a.ty * b.tx, dt = a.tx * b.tx + a.ty * b.ty, k = l * (dt < -0.6 ? 0.9 : 0.4), m = 10;
    c = { n: n3, p, q, i, j, X: [], Y: [], H: [], S: [0], turn: Math.abs(cr) < 0.4 && dt > 0 ? 0 : cr > 0 ? 1 : -1, hit: /* @__PURE__ */ new Map() };
    for (let e = 0; e <= m; e++) {
      const t3 = e / m, s = 1 - t3, A0 = s * s * s, A1 = 3 * s * s * t3, A2 = 3 * s * t3 * t3, A3 = t3 * t3 * t3;
      c.X.push(A0 * a.x + A1 * (a.x + a.tx * k) + A2 * (b.x - b.tx * k) + A3 * b.x);
      c.Y.push(A0 * a.y + A1 * (a.y + a.ty * k) + A2 * (b.y - b.ty * k) + A3 * b.y);
      c.H.push(lerp(a.h, b.h, t3 * t3 * (3 - 2 * t3)));
      if (e) c.S.push(c.S[e - 1] + Math.hypot(c.X[e] - c.X[e - 1], c.Y[e] - c.Y[e - 1]));
    }
    c.L = c.S[m];
    const bend = Math.acos(clamp(dt, -1, 1));
    c.v = bend > 0.15 ? clamp(Math.sqrt(0.95 * c.L / bend), 0.28, 3) : 9;
    M3.set(key4, c);
    return c;
  }
  function onLink(c, x, o) {
    let i = 0;
    while (i < 9 && c.S[i + 1] < x) i++;
    const f2 = clamp((x - c.S[i]) / Math.max(1e-5, c.S[i + 1] - c.S[i]), 0, 1);
    o.x = lerp(c.X[i], c.X[i + 1], f2);
    o.y = lerp(c.Y[i], c.Y[i + 1], f2);
    o.h = lerp(c.H[i], c.H[i + 1], f2);
    const dir = (k) => [c.X[k + 1] - c.X[k], c.Y[k + 1] - c.Y[k]], a = dir(i), b = dir(clamp(f2 > 0.5 ? i + 1 : i - 1, 0, 9)), w = Math.abs(f2 - 0.5);
    o.tx = a[0] * (1 - w) + b[0] * w;
    o.ty = a[1] * (1 - w) + b[1] * w;
    return o;
  }
  function meet(a, b) {
    let r = a.hit.get(b);
    if (r === void 0) {
      r = 0;
      const ka = Math.max(1, Math.ceil(a.L / 1.8)), kb = Math.max(1, Math.ceil(b.L / 1.8)), at4 = (V2, i, k) => {
        const q = Math.min(9, i / k | 0);
        return lerp(V2[q], V2[q + 1], i / k - q);
      };
      for (let i = 0; i <= 10 * ka; i++) {
        const x = at4(a.X, i, ka), y = at4(a.Y, i, ka);
        for (let j = 0; j <= 10 * kb; j++) if (Math.hypot(x - at4(b.X, j, kb), y - at4(b.Y, j, kb)) < 0.135) r = Math.max(r, at4(b.S, j, kb) + 0.02);
      }
      a.hit.set(b, r);
    }
    return r;
  }
  function nextLane(l, q, lane) {
    const n3 = nodeAfter(l), a = spot(l, endOf(l), 0, {}), b = spot(q, startOf(q), 0, {}), cr = a.tx * b.ty - a.ty * b.tx, dt = a.tx * b.tx + a.ty * b.ty, n1 = lanesOf(l.s, l.d), n22 = lanesOf(q.s, q.d);
    if (n3.kind !== "cross") return { from: lane, to: Math.min(lane, n22 - 1) };
    if (l.s.ring && !q.s.ring) return { from: n1 - 1, to: n22 - 1 };
    if (q.s.ring) return { from: lane, to: l.s.ring ? Math.min(lane, n22 - 1) : lane >= n1 - 1 ? n22 - 1 : 0 };
    if (Math.abs(cr) > 0.4 || dt < 0) return cr > 0 ? { from: n1 - 1, to: n22 - 1 } : { from: 0, to: 0 };
    const T1 = ROADS[l.s.t], T2 = ROADS[q.s.t];
    let best = null, bd = 1e9;
    for (let i = 0; i < n1; i++) for (let j = 0; j < n22; j++) {
      const A1 = laneOff(T1, i), x = a.x - a.ty * A1, y = a.y + a.tx * A1, o = laneOff(T2, j), d = Math.abs(-(b.x - b.ty * o - x) * a.ty + (b.y + b.tx * o - y) * a.tx) + Math.abs(i - lane) * 0.09;
      if (d < bd) {
        bd = d;
        best = { from: i, to: j };
      }
    }
    return best;
  }
  function plan3(c) {
    const l = c.r[c.i], q = c.r[c.i + 1];
    if (!q) {
      c.nx = null;
      c.want = lanesOf(l.s, l.d) - 1;
      return;
    }
    c.nx = nextLane(l, q, c.lane);
    c.want = c.nx.from;
  }
  var leg2 = (s, d) => ({ s, d, t: s.t, a: s.a, L: s.g.L, k: s.key });
  var legs = (codes) => codes.map((c) => leg2(list[c >> 1], c & 1));
  function doorOf(b) {
    if (b.rv !== net.ver) {
      b.rv = net.ver;
      b.rt = access(b);
    }
    return b.rt;
  }
  var wayOut = () => {
    const n3 = gate(), a = n3?.arms[0];
    return a ? { s: a.s, p: a.end ? a.s.g.L : 0, side: 0, out: 1 } : null;
  };
  var endpoint = (id) => {
    if (!id) return wayOut();
    const b = C2.b.get(id);
    const d = b && b.bt >= 1 ? doorOf(b) : null;
    if (!d) return null;
    const t3 = d.s.trim, L2 = d.s.g.L, lo = t3[0] + 0.22, up = L2 - t3[1] - 0.22;
    return { ...d, p: lo < up ? clamp(d.p, lo, up) : (t3[0] + L2 - t3[1]) / 2 };
  };
  function addCar(codes, from, to, kind, extra) {
    const k = extra?.kind || (kind === "truck" ? pick3(["truck", "truck", "van", "garbage"]) : Math.random() < 0.035 && C2.pop > 800 ? pick3(["bus", "police", "amb"]) : (() => {
      let r4 = Math.random() * 74;
      for (const [n3, w] of KINDS2) if ((r4 -= w) < 0) return n3;
      return "sedan";
    })());
    const r = legs(codes), l = r[0], p = getPool(k), c = { r, i: 0, u: l.d ? l.s.g.L - from.p : from.p, v: 0, lane: 0, lat: 0, k, pool: p, s: 0, wait: 0, sq: 0, len: LEN[k] || 0.34, from, to, go: null, j: null, out: from.out ? 1 : 0, in: 0, tl: r[r.length - 1], ...extra };
    c.lane = c.want = lanesOf(l.s, l.d) - 1;
    if (from.out) c.lane = Math.random() * lanesOf(l.s, l.d) | 0;
    c.lat = laneOff(ROADS[l.s.t], c.lane);
    p.add(c);
    p.data(c.slot, ...pick3(CCOL), Math.random());
    plan3(c);
    A.cars.push(c);
    return c;
  }
  function dropCar(c) {
    const q = A.cars.indexOf(c);
    if (q >= 0) kill(q);
  }
  function kill(q) {
    const c = A.cars[q];
    c.pool.remove(c.slot);
    A.cars.splice(q, 1);
  }
  function remap() {
    T.ver = net.ver;
    for (let q = A.cars.length - 1; q >= 0; q--) {
      const c = A.cars[q], r = c.r.slice(c.i).map((l) => ({ ...l, s: net.s.get(l.s.id) }));
      const end = c.toId ? endpoint(c.toId) : c.to?.out ? wayOut() : c.to && net.s.get(c.to.s.id) && { ...c.to, s: net.s.get(c.to.s.id) };
      if (end && r.every((l) => l.s && l.s.t === l.t && l.s.a === l.a && Math.abs(l.s.g.L - l.L) < 0.02) && r[r.length - 1].s === end.s) {
        c.r = r;
        c.i = 0;
        c.to = end;
        c.tl = c.r[c.r.length - 1];
        if (c.j) c.j = { ...c.j, c: link(nodeAfter(c.r[0]), c.r[0], c.j.c.i, c.r[1], c.j.c.j) };
        c.go = c.go && nodeAfter(c.r[0]);
        continue;
      }
      const at4 = c.x === void 0 ? null : roadAt(c.x + HALF, c.z + HALF, c.y, 0.1);
      if (at4 && end) {
        const o = along(at4.seg.g, at4.s), d = o.tx * Math.sin(c.h) + o.ty * Math.cos(c.h) < 0 && ROADS[at4.seg.t].b ? 1 : 0, w = route({ s: at4.seg, p: at4.s, side: 0, d }, end, 2);
        if (w) {
          c.r = legs(w);
          c.i = 0;
          c.u = d ? at4.seg.g.L - at4.s : at4.s;
          c.lane = clamp(c.lane, 0, lanesOf(at4.seg, d) - 1);
          c.lat = at4.d * at4.side * (d ? -1 : 1);
          c.j = c.go = null;
          c.in = 0;
          c.to = end;
          c.tl = c.r[c.r.length - 1];
          plan3(c);
          continue;
        }
      }
      kill(q);
    }
    for (let q = A.peds.length - 1; q >= 0; q--) {
      const o = A.peds[q];
      if (o.L.some((l) => {
        const s = net.s.get(l.s.id);
        return !s || s.key !== l.k || s.t !== l.t;
      })) dropPed(q);
      else {
        for (const l of o.L) l.s = net.s.get(l.s.id);
        o.x = o.next = null;
      }
    }
  }
  var lanes = /* @__PURE__ */ new Map();
  var keyOf = (s, d, l) => s.i * 8 + d * 4 + l;
  var laneList = (s, d, l) => lanes.get(keyOf(s, d, l)) || [];
  var inside = /* @__PURE__ */ new Map();
  function roomIn(l, lane) {
    const a = laneList(l.s, l.d, lane), c = a[a.length - 1];
    if (c) return { gap: c.u - c.len / 2 - startOf(l), v: c.v };
    let gap = 99, v = 9;
    for (const o of inside.get(nodeAfter(l)) || []) if (o.j && o.j.c.p.s === l.s && o.j.c.p.d === l.d && o.j.c.i === lane) {
      const g = endOf(l) - startOf(l) + o.j.x - o.len / 2;
      if (g < gap) {
        gap = g;
        v = o.v;
      }
    }
    return { gap, v };
  }
  function armOf(n3, l, end) {
    return n3.arms.find((a) => a.s === l.s && a.end === end);
  }
  function mayEnter(c, n3, w, dist) {
    if (c.em) return true;
    const here = inside.get(n3) || [], l = c.r[c.i], q = c.r[c.i + 1], my = armOf(n3, l, l.d ? 0 : 1), out = armOf(n3, q, q.d ? 1 : 0);
    if (my?.ped || out?.ped) return false;
    const r = roomIn(q, w.j);
    let need = c.len + GAP2;
    for (const o of here) if (o !== c && o.w?.q.s === q.s && o.w.j === w.j) need += o.len + GAP2;
    if (r.gap < need && !(r.v > 0.35 && r.gap > need - 0.3)) return false;
    for (const o of here) if (o !== c && o.w && o.w.i + o.w.p.s.i * 9 !== w.i + w.p.s.i * 9) {
      if (o.w.q.s === w.q.s && o.w.j === w.j) {
        if (Math.abs(w.L + Math.max(0, dist) - (o.w.L - (o.j ? o.j.x : 0))) < (o.len + c.len) / 2 + 0.16) return false;
        continue;
      }
      const e = meet(w, o.w);
      if (e && n3.slips && o.j && o.v > 0.3) {
        const their = (e - o.j.x) / o.v, own2 = (meet(o.w, w) + Math.max(0, dist)) / Math.max(0.6, c.v);
        if (their < -0.35 || Math.abs(their - own2) > 1) continue;
        return false;
      }
      if (e && (o.j ? o.j.x : -0.1) - o.len / 2 < e) return false;
    }
    if (c.late) return true;
    const ctl = n3.ctl, hurry = c.wait > 14;
    if (ctl === 1) {
      const ph = phase(n3);
      if (my && ph.g !== my.sg) return false;
      if (ph.amber && !(c.wait > 2 && w.turn < 0)) return false;
    }
    if (ctl === 4 && l.s.ring) return true;
    const rank = (a) => n3.slips ? a?.main ? 1 : 0 : a?.T.cls ?? 0, top2 = ctl === 2 ? Math.max(...n3.arms.map(rank)) : 0, mine = rank(my);
    if (n3.slips && ctl === 2 && mine === top2 && c.wait < 4) {
      for (const a of n3.arms) if (!a.main) for (let d = a.end ? 0 : 1, e = lanesOf(a.s, d) - 1; e >= 0; e--) {
        const o = laneList(a.s, d, e)[0];
        if (o && o.nx && !o.go && o.wait > 4 && o.wait > c.wait + 2 && meet(w, pathOf(o))) return false;
      }
    }
    if (ctl === 2 && mine === top2 && w.turn >= 0) return true;
    for (const a of n3.arms) {
      if (a === my) continue;
      const d = a.end ? 0 : 1, k = lanesOf(a.s, d);
      if (!k) continue;
      if (ctl === 1 && (a.sg !== my?.sg || w.turn >= 0 && true)) continue;
      if (ctl === 2 && rank(a) < Math.max(mine, top2)) continue;
      if (ctl === 4 && !a.s.ring) continue;
      for (let e = 0; e < k; e++) {
        const o = laneList(a.s, d, e)[0];
        if (!o || !o.nx || o.go || n3.slips && o.v < 0.06 && o.wait + 2 < c.wait) continue;
        const left = endOf({ s: a.s, d }) - o.u - o.len / 2, t3 = left / Math.max(0.45, o.v);
        if (ctl === 3) {
          if (o.stop && o.stop < (c.stop || 1e12) && left < 0.4 && meet(w, pathOf(o))) return false;
          continue;
        }
        if (ctl === 1 && pathOf(o).turn < 0) continue;
        if (t3 < (ctl === 4 ? 0.95 : 1.5) * (hurry ? 0.4 : 1) && meet(w, pathOf(o))) return false;
      }
    }
    return true;
  }
  var pathOf = (c) => link(nodeAfter(c.r[c.i]), c.r[c.i], c.lane, c.r[c.i + 1], c.nx.from === c.lane ? c.nx.to : nextLane(c.r[c.i], c.r[c.i + 1], c.lane).to);
  var P = {};
  var Q2 = {};
  function bendSpeed(s) {
    if (s.vb === void 0) {
      let m = 0;
      const g = s.g;
      if (!g.straight) for (let i = 1; i <= g.m; i++) m = Math.max(m, Math.hypot(g.TX[i] - g.TX[i - 1], g.TY[i] - g.TY[i - 1]) / (g.L / g.m));
      s.vb = m > 0.02 ? Math.sqrt(1.35 / m) : 9;
    }
    return s.vb;
  }
  var qn = /* @__PURE__ */ new Map();
  function queues(dt) {
    qn.clear();
    for (const c of A.cars) if (!c.j && c.out >= 1 && !c.in && c.v < 0.3) {
      const l = c.r[c.i], k = l.s.i * 2 + l.d;
      qn.set(k, (qn.get(k) || 0) + 1);
    }
    const f2 = Math.min(1, dt * 0.25);
    for (const s of list) {
      const e = s.lv ||= [0, 0];
      for (const d of [0, 1]) {
        const n3 = qn.get(s.i * 2 + d) || 0, want = n3 ? Math.min(6, n3 * 1.6 / Math.max(1, lanesOf(s, d)) / Math.max(0.5, s.g.L)) : 0;
        e[d] += (want - e[d]) * f2;
      }
    }
  }
  var timeLeft = (r, i, u) => {
    let k = 0;
    for (let j = i; j < r.length; j++) k += (j === i ? Math.max(0, endOf(r[j]) - u) : r[j].s.g.L) * slow(r[j].s, r[j].d, 2) + 0.3;
    return k;
  };
  function reroute(c) {
    const l = c.r[c.i], end = c.to;
    if (!end?.s || end.s.i === void 0 || list[end.s.i] !== end.s) return;
    const w = route({ s: l.s, p: l.d ? l.s.g.L - c.u : c.u, side: 0, d: l.d }, end, 2);
    if (!w || list[w[0] >> 1] !== l.s) return;
    const R3 = legs(w);
    if (timeLeft(R3, 0, c.u) < timeLeft(c.r, c.i, c.u) * 0.85 - 0.3) {
      c.r = R3;
      c.i = 0;
      c.tl = R3[R3.length - 1];
      plan3(c);
    }
  }
  function cars(dt) {
    if (T.ver !== net.ver) remap();
    spawn(dt);
    lanes.clear();
    inside.clear();
    const put3 = (n3, c) => inside.has(n3) ? inside.get(n3).push(c) : inside.set(n3, [c]);
    for (const c of A.cars) {
      const l = c.r[c.i];
      if (c.in > 0.35 || !c.out || c.em) continue;
      if (c.j) {
        put3(c.j.c.n, c);
        continue;
      }
      if (c.go) put3(c.go, c);
      const k = keyOf(l.s, l.d, c.lane), a = lanes.get(k);
      a ? a.push(c) : lanes.set(k, [c]);
      const off = c.lat - laneOff(ROADS[l.s.t], c.lane);
      if (Math.abs(off) > 0.05) {
        const e = c.lane + Math.sign(off), k2 = keyOf(l.s, l.d, e), b = lanes.get(k2);
        if (e >= 0 && e < lanesOf(l.s, l.d)) b ? b.push(c) : lanes.set(k2, [c]);
      }
    }
    for (const [k, a] of lanes) {
      a.sort((p, q) => q.u - p.u);
      for (let i = 0; i < a.length; i++) if (a[i].lane === k % 4) a[i].li = i;
    }
    queues(dt);
    let budget = 8;
    const night = U.uNight.value > 0.02, ha = A.headGlow.instanceMatrix.array, now = performance.now();
    let hg = 0;
    for (let q = A.cars.length - 1; q >= 0; q--) {
      const c = A.cars[q];
      if (!c.j && !c.go && c.out >= 1 && !c.in && c.i < c.r.length - 1 && (c.rr = (c.rr ?? 1 + Math.random() * 3) - dt) < 0) {
        c.rr = 2.5 + Math.random() * 2.5;
        if ((c.v < ROADS[c.r[c.i].s.t].sp * 0.4 || c.wait > 1.5) && budget-- > 0) reroute(c);
      }
      const l = c.r[c.i], TT = ROADS[l.s.t], last4 = c.i === c.r.length - 1;
      let vmax = (c.j ? Math.min(c.j.c.v, TT.sp * 0.9) : Math.min(TT.sp * 0.9, bendSpeed(l.s))) * (c.em ? 1.4 : 1) * (c.k === "truck" || c.k === "bus" || c.k === "garbage" ? 0.85 : 1), gap = 9;
      const front = c.u + c.len / 2;
      if (c.out < 1 && !c.from.out) {
        if (c.out === 0 && !clear(c, l)) {
          c.wait += dt;
          if (c.wait > 25) {
            kill(q);
            continue;
          }
          draw2(c, -1);
          continue;
        }
        if (!c.out) {
          const k = keyOf(l.s, l.d, c.lane), a = lanes.get(k);
          a ? a.push(c) : lanes.set(k, [c]);
        }
        c.wait = 0;
        c.out = Math.min(1, c.out + dt * 1.1);
        c.v = 0.25;
        doorway(c, l, c.out);
        draw2(c, clamp(c.out * 4, 0.01, 1));
        hg = glow(ha, hg, night, c);
        continue;
      }
      if (c.in) {
        c.in += dt * 1.1;
        if (c.in >= 1) {
          c.job?.(c);
          kill(q);
          continue;
        }
        doorway(c, l, 1 - c.in);
        draw2(c, clamp((1 - c.in) * 4, 0.01, 1));
        hg = glow(ha, hg, night, c);
        continue;
      }
      if (c.j) {
        const w = c.j.c, r = roomIn(c.r[c.i + 1], w.j);
        gap = w.L - c.j.x - c.len / 2 + r.gap;
        for (const o of inside.get(w.n) || []) if (o !== c && o.j) {
          if (o.j.c === w || o.j.c.q.s === w.q.s && o.j.c.j === w.j) {
            const a = w.L - c.j.x, b = o.j.c.L - o.j.x;
            if (b < a || b === a && o.slot < c.slot) gap = Math.min(gap, a - b - (c.len + o.len) / 2);
          } else if (o.j.c.p.s === w.p.s && o.j.c.i === w.i && o.j.x > c.j.x && o.j.x < 0.6) gap = Math.min(gap, o.j.x - c.j.x - (c.len + o.len) / 2);
        }
      } else {
        const a = laneList(l.s, l.d, c.lane), end = endOf(l);
        if (c.li > 0) {
          const o = a[c.li - 1];
          gap = o.u - o.len / 2 - front;
        } else if (last4) {
          if (c.to?.out) gap = 9;
        } else {
          const n3 = nodeAfter(l), w = pathOf(c), D = end - front, line = n3.kind === "cross" && n3.ctl && !(n3.ctl === 4 && l.s.ring) ? TT.walk || !TT.zone && n3.ctl !== 4 ? 0.15 : 0.1 : 0.02;
          vmax = Math.min(vmax, Math.sqrt(w.v * w.v + 3 * Math.max(0, D)));
          if (n3.kind === "cross" && !c.go) {
            const s = D - line;
            if (s < 0.3 + c.v * c.v * 0.35) {
              if (s < 0.08 && c.v < 0.1) c.stop ||= now;
              if (s < -0.22 || mayEnter(c, n3, w, s)) {
                c.go = n3;
                c.w = w;
                put3(n3, c);
              } else gap = Math.min(gap, Math.max(0, s));
            } else gap = Math.min(gap, s + 0.4);
          }
          if (c.go || n3.kind !== "cross") {
            const r = roomIn(c.r[c.i + 1], w.j);
            gap = Math.min(gap, D + w.L + r.gap);
            for (const o of inside.get(n3) || []) if (o !== c && o.j) {
              if (o.j.c.q.s === w.q.s && o.j.c.j === w.j) gap = Math.min(gap, D + o.j.x - o.len / 2 + Math.max(0, w.L - o.j.c.L));
              else if (o.j.c.p.s === l.s && o.j.c.i === c.lane && o.j.x < 0.6) gap = Math.min(gap, D + o.j.x - o.len / 2);
            }
          }
        }
        if (last4 && !c.to?.out) {
          const left = (l.d ? l.s.g.L - c.to.p : c.to.p) - c.u;
          vmax = Math.min(vmax, Math.sqrt(0.05 + 2.4 * Math.max(0, left)));
          if (left < 0.02) {
            c.in = 1e-3;
            continue;
          }
        }
        if (l.s.xs) {
          for (const x of l.s.xs) if (x.shut) {
            const X = (l.d ? l.s.g.L - x.sd : x.sd) - x.tw - 0.14;
            if (X - front > -0.12) gap = Math.min(gap, Math.max(0, X - front));
          }
        }
        shift(c, l, gap, dt);
      }
      if (c.em) gap = 9;
      if (c.x !== void 0) for (const o of A.obst) {
        if (!o.live && c.wait > 8) continue;
        const dx = o.x - c.x, dz = o.z - c.z;
        if (dx * dx + dz * dz > 1.4) continue;
        const sh = Math.sin(c.h), ch = Math.cos(c.h), f2 = dx * sh + dz * ch, la = Math.abs(dx * ch - dz * sh);
        if (f2 > 0 && la < o.r + 0.075 && Math.abs((o.y ?? c.y) - c.y) < 0.25) {
          const g2 = f2 - o.len / 2 - c.len / 2 - 0.04;
          if (g2 < gap) {
            gap = Math.max(0, g2);
            if (o.live && c.wait > 2 && !c.horn) {
              c.horn = 1;
              horn(c);
            }
          }
        }
      }
      if (c.stun > 0) {
        c.stun -= dt;
        vmax = 0;
        c.v *= 0.8;
      }
      if (c.v > 0.2) c.horn = 0;
      const g = Math.max(0, gap - GAP2);
      vmax = Math.min(vmax, g < 0.012 ? 0 : Math.sqrt(4e-3 + 2.6 * g), g * 2.6 + 0.02);
      if (c.late > 0) {
        c.late -= dt;
        vmax = Math.max(vmax, 0.25);
      }
      c.v += clamp(vmax - c.v, -dt * 4.5, dt * (c.k === "truck" || c.k === "bus" ? 0.7 : 1.15));
      c.v = Math.max(0, c.v);
      if (c.v < 0.04) {
        c.wait += dt;
        if (c.wait > 30) {
          c.late = 1.5;
          c.wait = 10;
          if (++c.sq > 3) {
            kill(q);
            continue;
          }
        }
      } else if (c.v > 0.15) c.wait = 0;
      c.s = Math.min(1, c.s + dt * 2);
      const go = c.v * dt;
      if (c.j) {
        c.j.x += go;
        if (c.j.x >= c.j.c.L) {
          const w = c.j.c, over = c.j.x - w.L;
          c.j = null;
          c.go = null;
          c.w = null;
          c.stop = 0;
          c.i++;
          c.lane = w.j;
          c.u = startOf(c.r[c.i]) + over;
          c.lat = laneOff(ROADS[c.r[c.i].s.t], w.j);
          plan3(c);
        }
      } else {
        c.u += go;
        if (c.u >= endOf(l)) {
          if (last4) {
            if (c.to?.out) {
              kill(q);
              continue;
            }
            c.in = 1e-3;
          } else {
            const w = pathOf(c);
            c.res = c.lat - laneOff(TT, c.lane);
            c.j = { c: w, x: c.u - endOf(l) };
            c.w = w;
          }
        }
      }
      if (c.j) {
        onLink(c.j.c, c.j.x, P);
        const e = (c.res || 0) * Math.max(0, 1 - c.j.x / Math.max(0.1, c.j.c.L)), m = Math.hypot(P.tx, P.ty) || 1;
        P.x -= P.ty / m * e;
        P.y += P.tx / m * e;
        P.up = (c.j.c.H[10] - c.j.c.H[0]) / Math.max(0.3, c.j.c.L);
      } else {
        const k = c.r[c.i], goal2 = laneOff(ROADS[k.s.t], c.lane) * (c.em && ROADS[k.s.t].b ? 0.25 : 1), was = c.lat;
        c.lat += clamp(goal2 - c.lat, -dt * 0.24, dt * 0.24) * Math.min(1, c.v * 3);
        spot(k, c.u, c.lat, P);
        const yaw = c.v > 0.05 ? (c.lat - was) / Math.max(1e-4, c.v * dt) * 0.8 : 0, tx3 = P.tx;
        P.tx -= P.ty * yaw;
        P.ty += tx3 * yaw;
        const D = k.d ? k.s.g.L - c.u : c.u;
        P.up = (high(k.s, D + 0.06) - high(k.s, D - 0.06)) / 0.12 * (k.d ? -1 : 1);
      }
      pose(c, P);
      draw2(c, clamp(c.s, 0.01, 1));
      hg = glow(ha, hg, night, c);
    }
    if (night && A.beamAt) {
      const b = A.beamAt;
      hg = lightAt(ha, hg, b.x, b.y, b.z, b.h, 0.34, 0.7, 0.84);
    }
    A.headGlow.count = hg;
    A.headGlow.instanceMatrix.needsUpdate = true;
  }
  function pose(c, p) {
    c.x = p.x - HALF;
    c.z = p.y - HALF;
    c.y = p.h;
    c.h = Math.atan2(p.tx, p.ty);
    c.pt = -Math.atan(p.up || 0);
  }
  function draw2(c, s) {
    if (s < 0) c.pool.putQ(c.slot, 0, -60, 0, 0, 0, 0, 1e-3);
    else c.pool.putQ(c.slot, c.x, c.y + 6e-3, c.z, c.h, c.pt || 0, 0, s);
  }
  function lightAt(a, n3, x, y, z, h, sx, sz, f2) {
    if (n3 >= 1199) return n3;
    const o = n3 * 16, cs = Math.cos(h), sn = Math.sin(h);
    a.fill(0, o, o + 16);
    a[o] = cs * sx;
    a[o + 2] = -sn * sx;
    a[o + 5] = 1;
    a[o + 8] = sn * sz;
    a[o + 10] = cs * sz;
    a[o + 12] = x + sn * f2;
    a[o + 13] = y + 0.012;
    a[o + 14] = z + cs * f2;
    a[o + 15] = 1;
    return n3 + 1;
  }
  var glow = (a, n3, night, c) => night ? lightAt(a, n3, c.x, c.y, c.z, c.h, 0.2, 0.36, 0.48) : n3;
  function clear(c, l) {
    for (const o of laneList(l.s, l.d, c.lane)) if (o !== c) {
      const g = o.u - c.u;
      if (g > 0 ? g < (o.len + c.len) / 2 + 0.1 : -g < (o.len + c.len) / 2 + 0.15 + o.v * 0.9) return false;
    }
    return true;
  }
  function doorway(c, l, t3) {
    const e = c.in ? c.to : c.from;
    spot(l, c.u, c.lat, P);
    const s = e.side * (l.d ? -1 : 1), tw = ROADS[l.s.t].tw + 0.1, f2 = c.in ? 0.35 : -0.35, A0 = spot(l, clamp(c.u + f2, 0, l.s.g.L), s * tw, Q2), u = t3 * t3 * (3 - 2 * t3);
    const dx = P.x - A0.x, dy = P.y - A0.y, k = 4 * u * (1 - u) * 0.12 * (c.in ? -1 : 1);
    const X = lerp(A0.x, P.x, u) - P.tx * k, Y = lerp(A0.y, P.y, u) - P.ty * k, w = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.75;
    P.x = X;
    P.y = Y;
    const m = Math.hypot(dx, dy) || 1, g = c.in ? -1 : 1, ax = P.tx * (1 - w) + dx / m * g * w, ay = P.ty * (1 - w) + dy / m * g * w;
    P.tx = ax;
    P.ty = ay;
    P.h += t3 < 0.4 ? CURB : CURB * Math.max(0, 1 - (t3 - 0.4) * 5);
    P.up = 0;
    pose(c, P);
  }
  function shift(c, l, gap, dt) {
    const n3 = lanesOf(l.s, l.d);
    if (n3 < 2 || c.go || Math.abs(c.lat - laneOff(ROADS[l.s.t], c.lane)) > 0.03) return;
    const left = endOf(l) - c.u;
    let to = c.lane;
    if (c.want !== c.lane && (left < 5 || Math.random() < dt)) to += Math.sign(c.want - c.lane);
    else if (gap < 0.8 && left > 3.5 && c.v > 0.3 && c.v < ROADS[l.s.t].sp * 0.6 && Math.random() < dt * 1.5) to += Math.random() < 0.5 ? 1 : -1;
    if (to === c.lane || to < 0 || to >= n3 || left < 0.9 || c.v < 0.15) return;
    for (const o of laneList(l.s, l.d, to)) {
      const g = o.u - c.u, s = (o.len + c.len) / 2 + 0.06;
      if (g > 0 ? g < s : -g < s + Math.max(0, o.v - c.v) * 0.6) return;
    }
    c.lane = to;
    plan3(c);
  }
  function guess() {
    const B = [...C2.b.values()].filter((b) => b.bt >= 1 && !b.ab && b.z), homes = B.filter((b) => b.z < 3), works = B.filter((b) => b.z > 2);
    if (!homes.length || !works.length) return;
    for (let i = 0; i < 300; i++) {
      const a = Math.random() < 0.85 ? pick3(homes).id : 0, w = pick3(works), t3 = [a, w.id];
      if (Math.random() < 0.5) t3.reverse();
      T.trips.push([...t3, a ? "car" : w.z === 5 ? "truck" : "car"]);
    }
  }
  function spawn(dt) {
    const want = Math.min(A.maxCars, C2.pop / 8 + 5) * (U.uLate.value > 0.5 ? 0.45 : 1);
    if (T.fill && list.length) guess();
    if (!T.trips.length || !list.length) return;
    const n3 = T.fill ? 700 : A.cars.length < want && Math.random() < dt * 30 ? want - A.cars.length > 60 ? 4 : 1 : 0;
    T.fill = false;
    const full = n3 > 10;
    for (let q = 0; q < n3 && A.cars.length < want; q++) {
      const [a, b, k] = pick3(T.trips), from = endpoint(a), to = endpoint(b);
      if (!from || !to) continue;
      if (from.out && [0, 1, 2].some((l2) => laneList(from.s, 0, l2).some((o) => o.u < 0.9))) continue;
      const r = route(from, to, 2);
      if (!r) continue;
      const c = addCar(r, from, to, k, { toId: b });
      if (!full) continue;
      c.out = 1;
      c.i = Math.random() * c.r.length | 0;
      const l = c.r[c.i];
      c.lane = Math.random() * lanesOf(l.s, l.d) | 0;
      c.lat = laneOff(ROADS[l.s.t], c.lane);
      const e = c.i === c.r.length - 1 && !to.out ? l.d ? l.s.g.L - to.p : to.p : endOf(l);
      c.u = lerp(startOf(l), e, Math.random() * 0.9);
      c.s = 1;
      plan3(c);
      if (A.cars.some((o) => o !== c && o.r[o.i].s === l.s && o.r[o.i].d === l.d && o.lane === c.lane && Math.abs(o.u - c.u) < 0.7)) dropCar(c);
    }
  }
  var nearB = [];
  var nearT = 0;
  var walkOff = (t3) => ROADS[t3].walk ? (ROADS[t3].hw + ROADS[t3].tw) / 2 : ROADS[t3].tw - 0.04;
  function dropPed(q) {
    getPool("ped").remove(A.peds[q].slot);
    A.peds.splice(q, 1);
  }
  function corners2(n3, from, sg, to, want) {
    const A0 = n3.arms, k = A0.length, i0 = A0.indexOf(from), i1 = A0.indexOf(to), run3 = (dir) => {
      const out = [];
      let i = i0, s = sg, x = 0;
      for (let e = 0; e < k * 2 + 2; e++) {
        if (i === i1 && (e || i0 !== i1) && (want === 0 || s === want)) return { out, x, s };
        if (s === dir) {
          i = (i + dir + k) % k;
          s = -dir;
          out.push({ i, s });
        } else {
          s = dir;
          x++;
          out.push({ i, s, arm: A0[i] });
        }
      }
      return { out, x: 99, s };
    };
    const a = run3(1), b = run3(-1);
    return a.x < b.x || a.x === b.x && a.out.length <= b.out.length ? a : b;
  }
  function cornerAt(a, s) {
    const S2 = a.s, L2 = S2.g.L, t3 = Math.min(S2.trim[a.end] + 0.06, L2 / 2), p = pointAt(S2, a.end ? L2 - t3 : t3), k = a.end ? -1 : 1, o = walkOff(S2.t) * s;
    return { x: p.x - p.ty * k * o, y: p.y + p.tx * k * o, h: p.h + CURB };
  }
  function newPed(full) {
    const a = pick3(nearB), b = pick3(nearB);
    if (!a || a === b) return;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d > 16 || d < 1.5) return;
    const f2 = doorOf(a), t3 = doorOf(b);
    if (!f2 || !t3 || f2.s === t3.s && f2.side !== t3.side) return;
    const r = route({ ...f2, side: 0 }, { ...t3, side: 0 }, false, true);
    if (!r) return;
    const o = { L: legs(r), i: 0, f: f2, t: t3, sd: f2.side, pts: [], q: 0, v: rnd3(0.1, 0.17), ph: Math.random() * 6, o: rnd3(-0.035, 0.035), s: 0, ax: 0, az: 0, arm: null };
    const q = box(a), e = { x: lerp(f2.x, q.x, 0.15), y: lerp(f2.y, q.y, 0.15) };
    o.x1 = e.x;
    o.y1 = e.y;
    o.h1 = a.h;
    if (full) {
      o.i = Math.random() * o.L.length | 0;
      if (o.i) o.sd = Math.random() < 0.5 ? 1 : -1;
      const l = o.L[o.i], p2 = pointAt(l.s, l.s.g.L * Math.random());
      o.x1 = p2.x - p2.ty * o.sd * walkOff(l.s.t);
      o.y1 = p2.y + p2.tx * o.sd * walkOff(l.s.t);
      o.h1 = p2.h + CURB;
      const R22 = Math.hypot(o.x1 - HALF - R.c.x, o.y1 - HALF - R.c.z);
      if (full === 1 && R22 < 9) return;
      o.mid = full === 2 ? 1 : 0;
    }
    if (full === 2) o.s = 1;
    walkLeg(o, true);
    const p = getPool("ped");
    p.add(o);
    const c = pick3(CCOL);
    p.data(o.slot, c[0] + 0.1, c[1] + 0.08, c[2] + 0.08, Math.random());
    A.peds.push(o);
  }
  function walkLeg(o, start2) {
    const l = o.L[o.i], last4 = o.i === o.L.length - 1, L2 = l.s.g.L, off = walkOff(l.s.t) * o.sd, w = o.o * (ROADS[l.s.t].walk ? 1 : 0.4);
    const at4 = (p) => {
      const e = pointAt(l.s, p), k = off + w;
      return { x: e.x - e.ty * k, y: e.y + e.tx * k, h: e.h + CURB };
    };
    let from;
    if (start2) {
      const g = l.s.g;
      let bd = 1e9;
      for (let i = 0; i <= 24; i++) {
        const p = along(g, L2 * i / 24), d = Math.hypot(p.x - o.x1, p.y - o.y1);
        if (d < bd) {
          bd = d;
          from = L2 * i / 24;
        }
      }
      if (o.i === 0 && !o.mid && Math.abs(from - o.f.p) < 0.6) from = o.f.p;
    } else from = l.d ? L2 - l.s.trim[1] - 0.06 : l.s.trim[0] + 0.06;
    const to = last4 ? o.t.p : l.d ? l.s.trim[0] + 0.06 : L2 - l.s.trim[1] - 0.06, n3 = Math.max(1, Math.ceil(Math.abs(to - from) / (l.s.g.straight ? 2 : 0.5)));
    o.pts = [];
    o.q = 0;
    for (let i = 0; i <= n3; i++) o.pts.push(at4(clamp(lerp(from, to, i / n3), 0, L2)));
    if (last4) {
      const b = o.t;
      o.pts.push({ x: b.x, y: b.y, h: at4(b.p).h, end: 1 });
      return;
    }
    const N2 = nodeAfter(l), q = o.L[o.i + 1], a = N2.arms.find((e) => e.s === l.s && e.end === (l.d ? 0 : 1)), z = N2.arms.find((e) => e.s === q.s && e.end === (q.d ? 1 : 0));
    if (!a || !z) {
      o.pts.push({ ...o.pts[n3], end: 1 });
      return;
    }
    const sg = a.end ? -o.sd : o.sd, goal2 = o.i + 1 === o.L.length - 1 ? z.end ? -o.t.side : o.t.side : 0, r = corners2(N2, a, sg, z, goal2);
    for (const c of r.out) o.pts.push({ ...cornerAt(N2.arms[c.i], c.s), arm: c.arm, n: N2 });
    o.sd = z.end ? -r.s : r.s;
  }
  function mayCross(a, n3) {
    if (a.ped) return true;
    if (n3.ctl === 1) {
      const p = phase(n3);
      if (p.g === a.sg || p.amber) return false;
    }
    for (const c of inside.get(n3) || []) if (c.w && (c.w.q.s === a.s || c.w.p.s === a.s)) return false;
    if (n3.ctl === 1) return true;
    const d = a.end ? 0 : 1;
    for (let e = 0; e < lanesOf(a.s, d); e++) {
      const c = laneList(a.s, d, e)[0];
      if (c && (endOf({ s: a.s, d }) - c.u) / Math.max(0.3, c.v) < 1.1 && c.v > 0.1) return false;
    }
    return true;
  }
  function peds(dt) {
    const near3 = R.c.dist < 46, cx = R.c.x + HALF, cy = R.c.z + HALF;
    if ((nearT -= dt) < 0) {
      nearT = 1;
      nearB = near3 ? [...C2.b.values()].filter((b) => b.bt >= 1 && !b.ab && Math.abs(b.x - cx) < 26 && Math.abs(b.y - cy) < 26) : [];
    }
    const want = near3 && nearB.length > 3 ? Math.min(A.maxPeds, C2.pop / 4, nearB.length * 3) * (U.uLate.value > 0.5 ? 0.2 : 1) : 0, few = A.peds.length < want * 0.15;
    for (let k = 0; k < (few ? 60 : 4) && A.peds.length < want; k++) newPed(few ? 2 : A.peds.length < want * 0.7 && k % 2 ? 1 : 0);
    for (const n3 of crossing) n3.ped = 0;
    crossing.length = 0;
    for (const o of A.peds) if (o.arm) {
      o.arm.ped = (o.arm.ped || 0) + 1;
      crossing.push(o.arm);
    }
    const p = getPool("ped");
    for (let q = A.peds.length - 1; q >= 0; q--) {
      const o = A.peds[q];
      if (!near3 && Math.random() < 0.1 || Math.abs(o.x1 - cx) > 36 || Math.abs(o.y1 - cy) > 36) {
        dropPed(q);
        continue;
      }
      if (!o.pts.length || o.x === null && (o.x = 0, true)) walkLeg(o, true);
      let g = o.pts[o.q], still = false;
      if (g.arm && !o.arm) {
        if (mayCross(g.arm, g.n)) o.arm = g.arm;
        else still = true;
      }
      if (!still && o.s >= 0) {
        const dx = g.x - o.x1, dy = g.y - o.y1, d = Math.hypot(dx, dy), st = o.v * dt * (o.arm ? 1.5 : 1);
        if (d <= st || d < 4e-3) {
          o.x1 = g.x;
          o.y1 = g.y;
          o.h1 = g.h;
          o.arm = null;
          if (g.end) o.s = -1;
          else if (++o.q >= o.pts.length) {
            o.i++;
            walkLeg(o);
          }
        } else {
          o.x1 += dx / d * st;
          o.y1 += dy / d * st;
          o.h1 += (g.h - (g.arm ? Math.min(CURB, CURB) * 0.9 : 0) - o.h1) * Math.min(1, st / d * (g.arm ? 3 : 1));
          o.hd = Math.atan2(dx, dy);
        }
      }
      if (o.s < 0) {
        o.fade = (o.fade ?? 1) - dt * 3;
        if (o.fade <= 0) {
          dropPed(q);
          continue;
        }
      } else o.s = Math.min(1, o.s + dt * 2.5);
      let X = o.x1 - HALF, Z = o.y1 - HALF;
      const me = A.me;
      let sc = 0;
      if (me) {
        const dx = X + o.ax - me.x, dz = Z + o.az - me.z, d = Math.hypot(dx, dz) || 1, rr = me.car ? 0.16 + Math.min(0.22, Math.abs(me.v) * 0.16) : 0.075;
        if (d < rr && Math.abs((me.y ?? o.h1) - o.h1) < 0.2) {
          const k = (rr - d) * Math.min(1, dt * (me.car ? 16 : 7));
          let sx = dx / d, sz = dz / d;
          if (me.car && Math.abs(me.v) > 0.25) {
            const rx = -Math.cos(me.h), rz = Math.sin(me.h), e = dx * rx + dz * rz >= 0 ? 1 : -1;
            sx = rx * e;
            sz = rz * e;
          }
          o.ax += sx * k;
          o.az += sz * k;
          sc = 1;
        } else {
          o.ax *= 1 - dt * 0.8;
          o.az *= 1 - dt * 0.8;
        }
      }
      X += o.ax;
      Z += o.az;
      p.put(o.slot, X, o.h1 + (still ? 0 : Math.abs(Math.sin(U.uTime.value * 9 + o.ph)) * 2e-3), Z, o.hd || 0, clamp(o.s < 0 ? o.fade : o.s, 0.01, 1));
      p.state(o.slot, sc ? 1.6 : still ? 0 : 1, 0, 0, 0);
    }
  }
  var crossing = [];

  // src/agents.js
  var A = { obst: [], me: null, cars: [], peds: [], planes: [], pools: {}, maxCars: 520, maxPeds: 380 };
  var rnd22 = (a, b) => a + Math.random() * (b - a);
  var pick22 = (a) => a[Math.random() * a.length | 0];
  var LODS = { sedan: "c", suv: "c", van: "c", taxi: "c", truck: "c", bus: "c", fire: "c", police: "c", amb: "c", garbage: "c", hero: "c", ped: "p", lampS: "l", signal: "l" };
  var pool3 = (k, shadow = true) => A.pools[k] ||= LODS[k] ? new LodPool(R.scene, "V_" + k, R.city, LODS[k]) : new Pool(R.scene, model("V_" + k).geo, R.city, 8, shadow);
  var CC = [[0.82, 0.84, 0.86], [0.09, 0.11, 0.13], [0.55, 0.06, 0.05], [0.06, 0.2, 0.42], [0.9, 0.89, 0.85], [0.2, 0.24, 0.22], [0.62, 0.42, 0.12], [0.34, 0.37, 0.4], [0.05, 0.25, 0.22], [0.45, 0.5, 0.55]];
  function billboard(max, frag, tex, opt2 = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const P3 = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    P3.setUsage(THREE.DynamicDrawUsage);
    K.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iP", P3);
    g.setAttribute("iK", K);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, map: { value: tex || null }, amb: { value: 1 } }, vertexShader: `attribute vec4 iP,iK; varying vec2 u; varying vec4 k; uniform float uTime; void main(){u=position.xy;k=iK; vec4 p=viewMatrix*vec4(iP.xyz,1.); ${opt2.size || "float s=iP.w;"} p.xy+=position.xy*s; gl_Position=projectionMatrix*p;}`, fragmentShader: `varying vec2 u; varying vec4 k; uniform sampler2D map,uNoise; uniform float uTime,uNight,amb; void main(){${frag}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, ...opt2.mat });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = opt2.order || 6;
    R.scene.add(o);
    R.noAO.push(o);
    return { g, P: P3, K, n: 0, mesh: o, m };
  }
  function flatGlow(max, frag) {
    const g = new THREE.PlaneGeometry(2, 2);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: "varying vec2 u; void main(){u=position.xz; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 u; uniform float uNight,uOv; void main(){${frag}}` }), max);
    m.frustumCulled = false;
    m.count = 0;
    m.renderOrder = 3;
    R.scene.add(m);
    R.noAO.push(m);
    return m;
  }
  var parts = [];
  var PMAX = 1400;
  var pm2;
  var ic;
  var fw;
  function initAgents() {
    pm2 = billboard(PMAX, `float d=length(u); if(d>1.)discard; float n=texture2D(uNoise,u*.16+k.rg*.7).r; float a=smoothstep(1.,.15,d+n*.55-.2)*k.a; vec3 c=k.b<0.?mix(vec3(1.,.16,.02),vec3(1.,.75,.2),k.r)*2.6:vec3(k.r)*mix(vec3(1.),vec3(.86,.92,1.),k.g)*amb*(.8+.35*u.y); gl_FragColor=vec4(c,a);`);
    fw = billboard(900, `float d=length(u); if(d>1.)discard; gl_FragColor=vec4(k.rgb*3.*(1.-d),(1.-d)*k.a);`, null, { mat: { blending: THREE.AdditiveBlending } });
    ic = billboard(260, `vec2 q=(u*.5+.5); vec2 c=vec2(mod(k.x,4.),floor(k.x/4.)); vec4 t=texture2D(map,vec2((c.x+q.x)/4.,1.-(c.y+1.-q.y)/3.)); if(t.a<.02)discard; gl_FragColor=vec4(t.rgb,t.a*k.a);`, iconAtlas(), { order: 9, mat: { depthTest: false, toneMapped: false }, size: "float s=iP.w*clamp(-p.z*.0135,.16,1.1); p.y+=sin(uTime*2.+iK.y)*.06+s;" });
    R.lampGlow = A.lampGlow = flatGlow(6e3, "float d=length(u); float a=pow(max(0.,1.-d),2.)*uNight*(1.-uOv); gl_FragColor=vec4(vec3(1.,.7,.38)*a*.8,a);");
    A.headGlow = flatGlow(1200, "float y=u.y*.5+.5; float w=.12+y*.75; float a=smoothstep(w,0.,abs(u.x))*smoothstep(1.,.2,y)*smoothstep(0.,.08,y)*uNight*(1.-uOv); gl_FragColor=vec4(vec3(1.,.93,.78)*a*.5,a);");
    A.fi = new THREE.PointLight("#ff7a2a", 0, 9, 1.6);
    R.scene.add(A.fi);
  }
  function iconAtlas() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 384;
    const g = c.getContext("2d");
    const cols2 = ["#f2a900", "#1f8fe0", "#39434a", "#7a5a36", "#8a4fc0", "#e03a22", "#5b6468", "#6b7d2c", "#0f9c90", "#25a35a", "#ee4f7a", "#f2a900"];
    const draw4 = [() => {
      g.moveTo(8, -34);
      g.lineTo(-20, 6);
      g.lineTo(-2, 6);
      g.lineTo(-8, 34);
      g.lineTo(20, -8);
      g.lineTo(2, -8);
    }, () => {
      g.moveTo(0, -34);
      g.bezierCurveTo(10, -14, 22, 0, 22, 12);
      g.arc(0, 12, 22, 0, Math.PI);
      g.bezierCurveTo(-22, 0, -10, -14, 0, -34);
    }, () => {
      g.moveTo(-12, -30);
      g.lineTo(12, -30);
      g.lineTo(26, 30);
      g.lineTo(-26, 30);
    }, () => {
      g.rect(-18, -14, 36, 44);
      g.rect(-24, -24, 48, 7);
      g.rect(-8, -32, 16, 7);
    }, () => {
      g.arc(0, 0, 30, 0, 7);
    }, () => {
      g.moveTo(0, -36);
      g.bezierCurveTo(24, -8, 28, 4, 22, 18);
      g.bezierCurveTo(14, 36, -14, 36, -22, 18);
      g.bezierCurveTo(-26, 6, -14, 2, -10, -12);
      g.bezierCurveTo(-2, -4, 2, -16, 0, -36);
    }, () => {
      g.moveTo(-28, 30);
      g.lineTo(-28, -8);
      g.lineTo(0, -30);
      g.lineTo(28, -8);
      g.lineTo(28, 30);
    }, () => {
      for (let i = 0; i < 3; i++) g.rect(-28, -22 + i * 18, 56, 9);
    }, () => {
      g.arc(0, -16, 14, 0, 7);
      g.rect(-22, 4, 44, 28);
    }, () => {
      g.moveTo(0, -32);
      g.lineTo(28, 0);
      g.lineTo(11, 0);
      g.lineTo(11, 30);
      g.lineTo(-11, 30);
      g.lineTo(-11, 0);
      g.lineTo(-28, 0);
    }, () => {
      g.moveTo(0, 28);
      g.bezierCurveTo(-50, -8, -20, -42, 0, -16);
      g.bezierCurveTo(20, -42, 50, -8, 0, 28);
    }, () => {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 14 : 32, a = i * Math.PI / 5 - Math.PI / 2;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    }];
    draw4.forEach((d, i) => {
      g.save();
      g.translate(i % 4 * 128 + 64, (i / 4 | 0) * 128 + 60);
      g.fillStyle = "rgba(0,0,0,.25)";
      g.beginPath();
      g.arc(0, 5, 56, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(0, 0, 56, 0, 7);
      g.fill();
      g.fillStyle = cols2[i];
      g.beginPath();
      g.arc(0, 0, 49, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      d();
      g.fill();
      g.fillStyle = cols2[i];
      if (i === 2) {
        g.fillRect(-3, -24, 6, 12);
        g.fillRect(-3, -4, 6, 12);
        g.fillRect(-3, 16, 6, 10);
      }
      if (i === 4) {
        for (const s of [-1, 1]) {
          g.beginPath();
          g.arc(s * 11, -7, 4.5, 0, 7);
          g.fill();
        }
        g.lineWidth = 5;
        g.strokeStyle = cols2[i];
        g.beginPath();
        g.arc(0, 20, 12, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
      if (i === 6) {
        g.fillRect(-8, 6, 16, 24);
      }
      g.restore();
    });
    const t3 = new THREE.CanvasTexture(c);
    t3.colorSpace = THREE.SRGBColorSpace;
    t3.anisotropy = 4;
    return t3;
  }
  var ICON = { power: 0, water: 1, road: 2, trash: 3, sad: 4, fire: 5, left: 6, sewage: 7, workers: 8, sea: 1, pipe: 1, rail: 2, freight: 2 };
  function emit(x, y, z, o) {
    if (parts.length < PMAX) parts.push({ x, y, z, vx: o.vx || 0, vy: o.vy ?? 0.5, vz: o.vz || 0, s: o.s || 0.1, g: o.g || 0.2, l: o.l || 3, t: 0, c: o.c ?? 0.8, b: o.b ?? 0, a: o.a ?? 0.35, k: o.k || 0 });
  }
  var sparks = [];
  function firework(x, y, z) {
    const c = pick22([[1, 0.4, 0.25], [0.3, 0.8, 1], [1, 0.85, 0.3], [0.6, 1, 0.45], [1, 0.45, 0.8]]);
    for (let i = 0; i < 70 && sparks.length < 880; i++) {
      const a = Math.random() * 6.283, b = Math.acos(rnd22(-1, 1)), v = rnd22(1.8, 2.6);
      sparks.push({ x, y, z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, t: 0, c });
    }
  }
  var notePath = noteTrip;
  function clearAgents() {
    for (const k in A.pools) A.pools[k].clear();
    clearTraffic();
    A.planes.length = parts.length = 0;
    clearShips();
    clearTrains();
    events.length = 0;
    rotors.clear();
    cranes2.clear();
    trucksOut.clear();
    sparks.length = 0;
  }
  var getPool = pool3;
  var CCOL = CC;
  var horn = (c) => call_("horn", c);
  var pt = 4;
  function planes(dt) {
    const ap = [...C2.b.values()].find((b) => b.s === "airport" && b.bt >= 1);
    if (ap && (pt -= dt) < 0) {
      pt = rnd22(14, 26);
      const p2 = pool3("plane"), o = { t: 0, land: Math.random() < 0.5, b: ap };
      p2.add(o);
      p2.data(o.slot, 1, 1, 1, Math.random());
      A.planes.push(o);
    }
    const p = A.pools.plane;
    for (let q = A.planes.length - 1; q >= 0; q--) {
      const o = A.planes[q], b = o.b;
      o.t += dt / 20;
      if (o.t >= 1) {
        p.remove(o.slot);
        A.planes.splice(q, 1);
        continue;
      }
      const th2 = b.rot * Math.PI / 2, T2 = o.land ? 1 - o.t : o.t;
      const run22 = -3.2 + (T2 < 0.22 ? (T2 / 0.22) ** 2 * 5.6 : 5.6 + (T2 - 0.22) * 120), up = T2 < 0.2 ? 0 : (T2 - 0.2) ** 1.5 * 34;
      const lx = run22, lz = 1.2, cx = b.x + b.w / 2 - HALF, cz = b.y + b.d / 2 - HALF, c = Math.cos(th2), s = Math.sin(th2);
      p.putQ(o.slot, cx + lx * c + lz * s, b.h + 0.02 + up, cz - lx * s + lz * c, th2 + (o.land ? -1 : 1) * Math.PI / 2, (o.land ? 0.05 : -0.2) * clamp(up, 0, 1), 0, clamp((1 - T2) * 9, 0.01, 1) * 0.95);
    }
  }
  var rotors = /* @__PURE__ */ new Map();
  var cranes2 = /* @__PURE__ */ new Map();
  function watchB(b, m) {
    unwatchB(b);
    if (m.rot.length) {
      const L2 = m.rot.map((r) => {
        const p = pool3(r.kind), o = { r };
        p.add(o);
        p.data(o.slot, 1, 1, 1, 0.5);
        o.p = p;
        if (r.kind === "wheel") o.pods = Array.from({ length: 9 }, (_, i) => {
          const pp = pool3("pod"), q = { i };
          pp.add(q);
          const c = [[0.85, 0.2, 0.13], [0.95, 0.72, 0.2], [0.16, 0.62, 0.56]][i % 3];
          pp.data(q.slot, ...c, 0);
          return q;
        });
        return o;
      });
      rotors.set(b.id, { b, L: L2 });
    }
  }
  function unwatchB(b) {
    const r = rotors.get(b.id);
    if (r) {
      for (const o of r.L) {
        o.p.remove(o.slot);
        o.pods?.forEach((q) => A.pools.pod.remove(q.slot));
      }
      rotors.delete(b.id);
    }
  }
  function spin() {
    for (const { b, L: L2 } of rotors.values()) {
      const th2 = b.rot * Math.PI / 2, c = Math.cos(th2), s = Math.sin(th2), cx = b.x + b.w / 2 - HALF, cz = b.y + b.d / 2 - HALF, g = b.bt < 1 ? 0.01 : 1;
      for (const o of L2) {
        const [x, y, z] = o.r.p, w = (b.pw || b.s === "wind" ? U.uTime.value : 0) * o.r.sp + b.seed * 6, a = o.r.nod ? Math.sin(w) * o.r.nod : w;
        o.p.putQ(o.slot, cx + x * c + z * s, b.h + y, cz - x * s + z * c, th2, 0, a, g);
        o.p.state(o.slot, b.pw, 0, 0, 0);
        o.pods?.forEach((q) => {
          const t3 = a + q.i * 6.2832 / 9, X = Math.cos(t3) * 0.97, Y = Math.sin(t3) * 0.97;
          A.pools.pod.put(q.slot, cx + X * c, b.h + y + Y - 0.03, cz - X * s, th2, g);
        });
      }
    }
  }
  function crane(b, h) {
    if (cranes2.has(b.id) || b.w * b.d < 2 || cranes2.size > 40) return;
    const p = pool3("scaffold"), o = { b, h: Math.max(0.35, h) };
    p.add(o);
    o.a = { slot: 0 };
    if (b.w * b.d >= 4 && h > 1) {
      o.c1 = {};
      pool3("crane").add(o.c1);
      o.c2 = {};
      pool3("craneTop").add(o.c2);
    }
    cranes2.set(b.id, o);
  }
  function uncrane(id) {
    const o = cranes2.get(id);
    if (!o) return;
    A.pools.scaffold.remove(o.slot);
    if (o.c1) {
      A.pools.crane.remove(o.c1.slot);
      A.pools.craneTop.remove(o.c2.slot);
    }
    cranes2.delete(id);
  }
  function doCranes() {
    for (const [id, o] of cranes2) {
      const b = o.b;
      if (b.bt >= 1 || !C2.b.has(id)) {
        uncrane(id);
        continue;
      }
      const cx = b.x + b.w / 2 - HALF, cz = b.y + b.d / 2 - HALF, H = o.h * Math.min(1, b.bt + 0.15);
      A.pools.scaffold.put(o.slot, cx, b.h, cz, 0, b.w - 0.14, H, b.d - 0.14);
      if (o.c1) {
        const X = cx - b.w / 2 + 0.12, Z = cz - b.d / 2 + 0.12;
        A.pools.crane.put(o.c1.slot, X, b.h, Z, 0, 1, o.h + 0.8, 1);
        A.pools.craneTop.put(o.c2.slot, X, b.h + o.h + 0.8, Z, Math.sin(U.uTime.value * 0.25 + b.seed * 9) * 1.6 - 0.8);
      }
      if (Math.random() < 0.03) emit(cx + rnd22(-0.4, 0.4), b.h + 0.05, cz + rnd22(-0.4, 0.4), { s: 0.08, g: 0.16, l: 1.6, vy: 0.1, c: 0.75, a: 0.3 });
    }
  }
  var smokers = [];
  var smT = 0;
  var smokeList = (b) => {
    smokers.push(b);
  };
  function rebuildSmoke(get) {
    smokers = [];
    for (const b of C2.b.values()) {
      const m = get(b);
      if (m.smoke.length) smokers.push([b, m]);
    }
  }
  function smoke(dt) {
    if (R.c.dist > 110) return;
    smT += dt;
    const rate = 0.16;
    if (smT < rate) return;
    smT = 0;
    for (const [b, m] of smokers) {
      if (b.bt < 1 || b.ab || b.fire || !C2.b.has(b.id) || !b.pw && b.z) continue;
      const dx = b.x - HALF - R.c.x, dz = b.y - HALF - R.c.z;
      if (dx * dx + dz * dz > 2800) continue;
      const th2 = b.rot * Math.PI / 2, c = Math.cos(th2), s = Math.sin(th2);
      for (const [x, y, z, k, steam] of m.smoke) {
        if (Math.random() > 0.55) continue;
        emit(b.x + b.w / 2 - HALF + x * c + z * s, b.h + y, b.y + b.d / 2 - HALF - x * s + z * c, { vx: 0.16 + rnd22(-0.03, 0.03), vz: 0.07, vy: 0.34 * Math.sqrt(k) + 0.1, s: 0.06 * k + 0.02, g: 0.15 * k + 0.05, l: 2.6 + k * 1.3, c: steam ? 0.98 : 0.42, b: steam ? 0.2 : 0.5, a: steam ? 0.3 : 0.34 });
      }
    }
  }
  function particles(dt) {
    const d = U.uNight.value;
    pm2.m.uniforms.amb.value = lerp(1.05, 0.12, d);
    let n3 = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.l) {
        parts[i] = parts[parts.length - 1];
        parts.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= 1 - dt * 0.25;
      p.s += p.g * dt;
    }
    const a = pm2.P.array, k = pm2.K.array;
    for (const p of parts) {
      const o = n3++ * 4, q = p.t / p.l;
      a[o] = p.x;
      a[o + 1] = p.y;
      a[o + 2] = p.z;
      a[o + 3] = p.s;
      k[o] = p.k ? 1 - q : p.c;
      k[o + 1] = p.k ? p.x * 7 % 1 : p.b;
      k[o + 2] = p.k ? -1 : 0;
      k[o + 3] = p.a * Math.min(1, q * 8) * (1 - q);
    }
    pm2.g.instanceCount = n3;
    pm2.mesh.visible = n3 > 0;
    pm2.P.needsUpdate = pm2.K.needsUpdate = true;
    n3 = 0;
    const a2 = fw.P.array, k2 = fw.K.array;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.t += dt;
      if (p.t > 1.7) {
        sparks[i] = sparks[sparks.length - 1];
        sparks.pop();
        continue;
      }
      p.vy -= dt * 1.3;
      const dr = 1 - dt * 1.1;
      p.vx *= dr;
      p.vz *= dr;
      p.vy *= dr;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    for (const p of sparks) {
      const o = n3++ * 4;
      a2[o] = p.x;
      a2[o + 1] = p.y;
      a2[o + 2] = p.z;
      a2[o + 3] = 0.11 * (1 - p.t / 2);
      k2[o] = p.c[0];
      k2[o + 1] = p.c[1];
      k2[o + 2] = p.c[2];
      k2[o + 3] = 1 - p.t / 1.7;
    }
    fw.g.instanceCount = n3;
    fw.mesh.visible = n3 > 0;
    fw.P.needsUpdate = fw.K.needsUpdate = true;
  }
  function icons(height2, hide2) {
    let n3 = 0;
    if (!hide2) for (const b of C2.b.values()) {
      const k = b.fire ? "fire" : b.prob;
      if (!k || b.bt < 1) continue;
      if (n3 >= 260) break;
      const o = n3++ * 4;
      ic.P.array[o] = b.x + b.w / 2 - HALF;
      ic.P.array[o + 1] = b.h + height2(b) + 0.12;
      ic.P.array[o + 2] = b.y + b.d / 2 - HALF;
      ic.P.array[o + 3] = 1.15;
      ic.K.array[o] = ICON[k];
      ic.K.array[o + 1] = b.seed * 9;
      ic.K.array[o + 3] = 0.96;
    }
    ic.g.instanceCount = n3;
    ic.mesh.visible = n3 > 0;
    ic.P.needsUpdate = ic.K.needsUpdate = true;
  }
  function furniture() {
    const L2 = R.roads.lamps, p = pool3("lampS", false), n3 = Math.min(L2.length, 6e3);
    p.clear();
    const a = A.lampGlow.instanceMatrix.array;
    for (let i = 0; i < n3; i++) {
      const [x, y, z, r] = L2[i];
      p.add(null);
      p.put(i, x, y, z, r);
      const o = i * 16, gx = x + Math.sin(r) * 0.12, gz = z + Math.cos(r) * 0.12;
      a.fill(0, o, o + 16);
      a[o] = a[o + 10] = 0.85;
      a[o + 5] = 1;
      a[o + 12] = gx;
      a[o + 13] = y + 0.012;
      a[o + 14] = gz;
      a[o + 15] = 1;
    }
    A.lampGlow.count = n3;
    A.lampGlow.instanceMatrix.needsUpdate = true;
    const s = pool3("signal", false), G4 = R.roads.signals;
    s.clear();
    for (const g of G4) {
      s.add(null);
      s.put(s.n - 1, ...g.p, g.r);
    }
  }
  var sT = 0;
  function signals(dt) {
    if ((sT += dt) < 0.25) return;
    sT = 0;
    const s = A.pools.signal, G4 = R.roads.signals;
    if (!s) return;
    for (let i = 0; i < G4.length; i++) {
      const n3 = net.n.get(G4[i].n), ph = n3 && phase(n3), c = !n3 ? [0, 0, 0] : ph.g !== G4[i].g ? [1, 0.1, 0.05] : ph.amber ? [1, 0.6, 0.05] : [0.1, 1, 0.35];
      s.data(i, ...c, 0);
      s.state(i, 2.2, 0, 0, 0);
    }
  }
  var trucksOut = /* @__PURE__ */ new Map();
  function dispatch(b) {
    if (b.hose || b.sent > 1) return;
    let best = null, bd = 1e9;
    for (const s of C2.b.values()) if (s.s && S[s.s].trucks && s.bt >= 1 && (trucksOut.get(s.id) || 0) < S[s.s].trucks) {
      const d = Math.abs(s.x - b.x) + Math.abs(s.y - b.y);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return;
    const a = doorOf(best), z = doorOf(b), p = a && z && route(a, z, false);
    if (!p) return;
    b.sent = (b.sent || 0) + 1;
    trucksOut.set(best.id, (trucksOut.get(best.id) || 0) + 1);
    const free3 = () => trucksOut.set(best.id, Math.max(0, (trucksOut.get(best.id) || 1) - 1));
    const c = addCar(p, a, z, "car", { toId: b.id, kind: "fire", em: 1, job: () => {
      b.hose = 1;
      b.sent = 0;
      free3();
      call_("hose", b);
    } });
    if (!c) {
      free3();
      b.sent = 0;
    }
  }
  var call_ = () => {
  };
  var onAgent = (fn) => call_ = fn;
  function fires(dt, height2) {
    let big = null;
    for (const b of C2.b.values()) if (b.fire) {
      big = b;
      if (Math.random() < dt * 1.2) dispatch(b);
      const H = height2(b), n3 = dt * 40 * Math.min(1, b.fire * 3 + 0.25);
      for (let i = 0; i < n3 || Math.random() < n3 - i; i++) {
        const x = b.x + rnd22(0.15, b.w - 0.15) - HALF, z = b.y + rnd22(0.15, b.d - 0.15) - HALF, y = b.h + rnd22(0.3, 1) * H;
        Math.random() < 0.6 ? emit(x, y, z, { k: 1, vy: 0.55, s: 0.09, g: 0.05, l: 0.8, a: 0.85 }) : emit(x, y + 0.1, z, { vx: 0.14, vy: 0.55, s: 0.12, g: 0.26, l: 3.4, c: 0.16, b: 0.2, a: 0.5 });
      }
      if (b.hose && Math.random() < dt * 14) emit(b.x + b.w / 2 - HALF + rnd22(-0.3, 0.3), b.h + H * 0.7, b.y + b.d / 2 - HALF + rnd22(-0.3, 0.3), { vy: 0.4, s: 0.12, g: 0.3, l: 2, c: 1, b: 0.6, a: 0.4 });
    }
    if (big) {
      A.fi.position.set(big.x + big.w / 2 - HALF, big.h + height2(big) + 0.5, big.y + big.d / 2 - HALF);
      A.fi.intensity = 14 + Math.sin(U.uTime.value * 17) * 4;
    } else A.fi.intensity = 0;
  }
  var events = [];
  function disaster(kind, x, y) {
    const B = [...C2.b.values()];
    const t3 = B.length ? pick22(B) : { x: 46, y: HALF };
    x ??= t3.x + 0.5;
    y ??= t3.y + 0.5;
    if (kind === "quake") {
      events.push({ kind, t: 0 });
      R.shake = 2;
    } else if (kind === "meteor") {
      const o = { kind, t: 0, x: x - HALF, z: y - HALF };
      pool3("meteor", false).add(o);
      events.push(o);
    } else {
      const a = Math.random() * 6.28, o = { kind, t: 0, x: x - HALF + Math.cos(a) * 14, z: y - HALF + Math.sin(a) * 14, tx: x - HALF, tz: y - HALF, vx: 0, vz: 0, life: 22 };
      pool3("tornado", true).add(o);
      pool3("tornado").data(o.slot, 1, 1, 1, 0);
      events.push(o);
    }
  }
  var smash = (x, z, r, p, fireP) => {
    for (let a = Math.floor(x - r); a <= x + r; a++) for (let b = Math.floor(z - r); b <= z + r; b++) {
      const o = at(a + HALF, b + HALF);
      if (o && !o.fire && Math.random() < p) {
        const cx = o.x + o.w / 2 - HALF, cz = o.y + o.d / 2 - HALF;
        for (let i = 0; i < 8; i++) emit(cx + rnd22(-0.5, 0.5), o.h + rnd22(0, 0.8), cz + rnd22(-0.5, 0.5), { vx: rnd22(-0.5, 0.5), vz: rnd22(-0.5, 0.5), vy: rnd22(0.1, 0.7), s: 0.2, g: 0.35, l: 2.5, c: 0.6, a: 0.5 });
        if (Math.random() < fireP) ignite(o);
        else {
          removeB(o, true);
          call_("lost", o);
        }
      }
    }
  };
  function doEvents(dt) {
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i];
      e.t += dt;
      if (e.kind === "quake") {
        R.shake = Math.max(R.shake, e.t < 5 ? 1.4 : 0);
        if (Math.random() < dt * 2.2) {
          const B = [...C2.b.values()];
          if (B.length) {
            const b = pick22(B);
            smash(b.x - HALF, b.y - HALF, 0.5, 0.8, 0.4);
          }
        }
        if (e.t > 5.5) events.splice(i, 1);
      } else if (e.kind === "meteor") {
        const k = e.t / 2.6, p = A.pools.meteor, y = lerp(46, 0, k), x = e.x - (1 - k) * 22, z = e.z - (1 - k) * 10;
        p.putQ(e.slot, x, y, z, Math.atan2(22, 10), Math.PI * 0.5 + 0.95, 0, 0.9);
        for (let q = 0; q < 3; q++) emit(x, y, z, { k: q < 2 ? 1 : 0, vy: 0.2, s: 0.5, g: 0.3, l: 1.3, c: 0.3, a: 0.7 });
        if (k >= 1) {
          p.remove(e.slot);
          events.splice(i, 1);
          R.shake = 2.4;
          call_("boom");
          for (let q = 0; q < 90; q++) {
            const a = Math.random() * 6.283, v = rnd22(0.3, 3);
            emit(e.x, ground(e.x, e.z) + 0.2, e.z, { k: q < 45 ? 1 : 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd22(0.4, 2.6), s: 0.35, g: 0.5, l: rnd22(0.8, 3), c: 0.35, a: 0.7 });
          }
          smash(e.x, e.z, 3.2, 0.75, 0.25);
        }
      } else {
        const p = A.pools.tornado, a = Math.atan2(e.tz - e.z, e.tx - e.x) + Math.sin(e.t * 0.7) * 0.9;
        e.vx = lerp(e.vx, Math.cos(a) * 1.5, dt);
        e.vz = lerp(e.vz, Math.sin(a) * 1.5, dt);
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        if (Math.hypot(e.tx - e.x, e.tz - e.z) < 2) {
          e.tx += rnd22(-14, 14);
          e.tz += rnd22(-14, 14);
        }
        const s = clamp(Math.min(e.t, e.life - e.t) / 2, 0.01, 1), g = Math.max(0, ground(e.x, e.z));
        p.putQ(e.slot, e.x, g, e.z, e.t * 9, Math.sin(e.t * 1.3) * 0.08, Math.cos(e.t * 1.1) * 0.08, s);
        for (let q = 0; q < 3; q++) {
          const b = Math.random() * 6.28;
          emit(e.x + Math.cos(b) * 0.5, g + 0.1, e.z + Math.sin(b) * 0.5, { vx: -Math.sin(b) * 1.4, vz: Math.cos(b) * 1.4, vy: rnd22(0.3, 1.6), s: 0.15, g: 0.3, l: 1.6, c: 0.45, a: 0.5 });
        }
        if (s > 0.6) smash(e.x, e.z, 1, dt * 1.6, 0.05);
        R.shake = Math.max(R.shake, 0.25);
        if (e.t > e.life) {
          p.remove(e.slot);
          events.splice(i, 1);
        }
      }
    }
  }
  var rain;
  function weather(kind, dt) {
    if (!rain) {
      const n3 = 2600, g = new THREE.BufferGeometry(), p = new Float32Array(n3 * 6), e = new Float32Array(n3 * 2);
      for (let i = 0; i < n3; i++) {
        const x = rnd22(-1, 1), y = Math.random(), z = rnd22(-1, 1);
        p.set([x, y, z, x, y, z], i * 6);
        e[i * 2 + 1] = 1;
      }
      g.setAttribute("position", new THREE.BufferAttribute(p, 3));
      g.setAttribute("e", new THREE.BufferAttribute(e, 1));
      rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, o: { value: new THREE.Vector3() }, sz: { value: 20 }, snow: { value: 0 }, al: { value: 0 } }, vertexShader: "attribute float e; uniform vec3 o; uniform float uTime,sz,snow; void main(){vec3 p=position; float sp=mix(1.7,.16,snow); p.y=fract(p.y-uTime*sp*(.8+.4*fract(p.x*37.))); p.x=mod(p.x+1.+sin(uTime*.6+p.z*20.)*.03*snow,2.)-1.; vec3 w=o+vec3(p.x*sz,p.y*sz*.9,p.z*sz); w.y+=e*sz*mix(.035,.0055,snow); w.x+=e*sz*.005; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}", fragmentShader: "uniform float al,snow,uNight; void main(){gl_FragColor=vec4(mix(vec3(.75,.82,.9),vec3(1.),snow)*mix(1.,.35,uNight),al*mix(.28,.85,snow));}" }));
      rain.frustumCulled = false;
      rain.renderOrder = 8;
      R.scene.add(rain);
      R.noAO.push(rain);
    }
    const u = rain.material.uniforms, on2 = kind === "rain" || kind === "snow";
    u.al.value = lerp(u.al.value, on2 ? 1 : 0, Math.min(1, dt));
    if (on2) u.snow.value = kind === "snow" ? 1 : 0;
    u.sz.value = R.street ? 3 : clamp(R.c.dist * 0.8, 8, 70);
    u.o.value.set(R.c.x, R.c.y, R.c.z);
    rain.visible = u.al.value > 0.02;
  }
  function agents(dt, sim, height2, get) {
    const sp = Math.min(dt, 0.05) * (sim ? Math.min(2, 0.7 + sim * 0.3) : 0);
    if (sim) {
      cars(sp);
      peds(sp);
      planes(sp);
      fires(sp, height2);
      doEvents(sp);
      smoke(sp);
      doCranes();
    }
    ships(sim ? sp : 0, Math.min(dt, 0.05), emit);
    runTrains(sim ? sp : 0, Math.min(dt, 0.05));
    spin();
    signals(dt);
    particles(Math.min(dt, 0.05) * (sim ? 1 : 0.3));
  }

  // src/audio.js
  var ac2;
  var master;
  var mus;
  var amb;
  var next = 0;
  var step = 0;
  var snd = { on: false, music: true };
  function start() {
    if (ac2) return;
    try {
      ac2 = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    master = ac2.createGain();
    master.gain.value = 0;
    const c = ac2.createDynamicsCompressor();
    master.connect(c).connect(ac2.destination);
    mus = ac2.createGain();
    mus.gain.value = 0.16;
    const d = ac2.createDelay(1), fb = ac2.createGain();
    d.delayTime.value = 0.42;
    fb.gain.value = 0.42;
    mus.connect(master);
    mus.connect(d);
    d.connect(fb).connect(d);
    d.connect(master);
    const b = ac2.createBuffer(1, ac2.sampleRate * 4, ac2.sampleRate), a = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < a.length; i++) {
      l = l * 0.985 + (Math.random() * 2 - 1) * 0.015;
      a[i] = l * 5;
    }
    const s = ac2.createBufferSource();
    s.buffer = b;
    s.loop = true;
    const f2 = ac2.createBiquadFilter();
    f2.type = "lowpass";
    f2.frequency.value = 480;
    amb = ac2.createGain();
    amb.gain.value = 0;
    s.connect(f2).connect(amb).connect(master);
    s.start();
  }
  function setOn(v) {
    start();
    snd.on = v;
    if (!ac2) return;
    ac2.resume?.();
    master.gain.setTargetAtTime(v ? 0.8 : 0, ac2.currentTime, 0.2);
  }
  function tone(fq, t3, d, v, type = "sine", dst = master) {
    const o = ac2.createOscillator(), g = ac2.createGain();
    o.type = type;
    o.frequency.value = fq;
    g.gain.setValueAtTime(0, t3);
    g.gain.linearRampToValueAtTime(v, t3 + 0.012);
    g.gain.exponentialRampToValueAtTime(4e-4, t3 + d);
    o.connect(g).connect(dst);
    o.start(t3);
    o.stop(t3 + d + 0.05);
    return o;
  }
  function noise(t3, d, v, fq, q = 0.8) {
    const n3 = ac2.createBuffer(1, ac2.sampleRate * d, ac2.sampleRate), a = n3.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 2;
    const s = ac2.createBufferSource();
    s.buffer = n3;
    const f2 = ac2.createBiquadFilter();
    f2.type = "bandpass";
    f2.frequency.value = fq;
    f2.Q.value = q;
    const g = ac2.createGain();
    g.gain.value = v;
    s.connect(f2).connect(g).connect(master);
    s.start(t3);
  }
  var FX = { tap: (t3) => tone(620, t3, 0.07, 0.07, "triangle"), road: (t3) => {
    noise(t3, 0.12, 0.25, 900);
    tone(150, t3, 0.12, 0.12);
  }, zone: (t3) => {
    tone(520, t3, 0.1, 0.06, "triangle");
    tone(780, t3 + 0.04, 0.12, 0.05, "triangle");
  }, build: (t3) => {
    noise(t3, 0.28, 0.5, 260);
    tone(90, t3, 0.3, 0.3);
    tone(660, t3 + 0.09, 0.25, 0.07, "triangle");
  }, raze: (t3) => {
    noise(t3, 0.45, 0.6, 420);
    noise(t3 + 0.08, 0.4, 0.4, 180);
  }, no: (t3) => {
    tone(190, t3, 0.14, 0.1, "square");
    tone(150, t3 + 0.1, 0.16, 0.09, "square");
  }, coin: (t3) => {
    tone(990, t3, 0.12, 0.06);
    tone(1480, t3 + 0.06, 0.2, 0.06);
  }, level: (t3) => [523, 659, 784, 1047, 1319].forEach((f2, i) => tone(f2, t3 + i * 0.09, 0.7, 0.1, "triangle")), alarm: (t3) => {
    for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, t3 + i * 0.17, 0.18, 0.07, "sawtooth");
  }, boom: (t3) => {
    noise(t3, 1.6, 1.4, 90, 0.4);
    tone(48, t3, 1.4, 0.6);
  }, note: (t3) => {
    tone(740, t3, 0.18, 0.06);
    tone(1110, t3 + 0.1, 0.3, 0.05);
  } };
  function play(k) {
    if (snd.on && ac2) FX[k]?.(ac2.currentTime);
  }
  var CH = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 370]];
  var PE = [523.3, 587.3, 659.3, 784, 880, 1046.5];
  function tick(zoom, pop2) {
    if (!snd.on || !ac2) return;
    const t3 = ac2.currentTime;
    amb.gain.setTargetAtTime(0.05 + 0.1 * Math.min(1, pop2 / 6e3) * Math.max(0.2, 1 - zoom / 90), t3, 0.6);
    if (!snd.music) return;
    if (next < t3) next = t3 + 0.1;
    while (next < t3 + 0.5) {
      const b = step % 16, c = CH[(step / 16 | 0) % 4];
      if (b === 0) c.forEach((f2, i) => {
        tone(f2 / 2, next + i * 0.05, 5.6, 0.15, "sine", mus);
        tone(f2, next + i * 0.07, 4.8, 0.05, "triangle", mus);
      });
      if (Math.random() < (b % 4 === 0 ? 0.5 : 0.22)) tone(PE[Math.random() * 6 | 0] / (Math.random() < 0.3 ? 2 : 1), next, 1.5, 0.09, "sine", mus);
      next += 0.38;
      step++;
    }
  }
  var eng;
  function engine(rev, load) {
    if (!ac2) return;
    if (!eng) {
      const g = ac2.createGain(), f2 = ac2.createBiquadFilter();
      g.gain.value = 0;
      f2.type = "lowpass";
      const o = [["sawtooth", 1], ["square", 0.5], ["sawtooth", 2.01]].map(([t22, m]) => {
        const q = ac2.createOscillator(), v = ac2.createGain();
        q.type = t22;
        v.gain.value = m > 1.5 ? 0.22 : 0.5;
        q.connect(v).connect(f2);
        q.start();
        return [q, m];
      });
      f2.connect(g).connect(master);
      eng = { g, f: f2, o };
    }
    const t3 = ac2.currentTime;
    if (rev < 0) {
      eng.g.gain.setTargetAtTime(0, t3, 0.12);
      return;
    }
    const hz = 34 + rev * 92;
    for (const [q, m] of eng.o) q.frequency.setTargetAtTime(hz * m, t3, 0.06);
    eng.f.frequency.setTargetAtTime(190 + rev * 620 + load * 520, t3, 0.08);
    eng.g.gain.setTargetAtTime(0.055 + load * 0.05, t3, 0.08);
  }
  Object.assign(FX, { step: (t3) => noise(t3, 0.07, 0.22, 340), door: (t3) => {
    noise(t3, 0.12, 0.6, 210);
    tone(95, t3, 0.1, 0.2);
  }, horn: (t3) => {
    tone(392, t3, 0.34, 0.07, "sawtooth");
    tone(494, t3, 0.34, 0.06, "sawtooth");
  }, crash: (t3) => {
    noise(t3, 0.4, 1.1, 240, 0.5);
    noise(t3 + 0.02, 0.3, 0.5, 1900);
    tone(60, t3, 0.25, 0.4);
  }, skid: (t3) => noise(t3, 0.3, 0.16, 1500, 3) });

  // src/street.js
  var $ = (s) => document.querySelector(s);
  var KMH = 57.6;
  var TAU = Math.PI * 2;
  var wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  var P2 = { on: false };
  var key3 = /* @__PURE__ */ new Set();
  var KIND2 = { hero: { vm: 3.2, ac: 0.78, n: "Coupe" }, sedan: { vm: 2.5, ac: 0.56, n: "Saloon" }, suv: { vm: 2.4, ac: 0.54, n: "Off-roader" }, taxi: { vm: 2.5, ac: 0.56, n: "Taxi" }, van: { vm: 2.1, ac: 0.42, n: "Van", eye: 0.104, L: 0.31 }, truck: { vm: 1.7, ac: 0.3, n: "Truck", eye: 0.13, L: 0.5, wd: 0.07 }, garbage: { vm: 1.6, ac: 0.3, n: "Garbage truck", eye: 0.12, L: 0.5, wd: 0.07 }, bus: { vm: 1.7, ac: 0.3, n: "Bus", eye: 0.125, L: 0.55, wd: 0.07 }, police: { vm: 3, ac: 0.72, n: "Police car" }, amb: { vm: 2.6, ac: 0.55, n: "Ambulance", eye: 0.105, L: 0.31 }, fire: { vm: 2.2, ac: 0.42, n: "Fire engine", eye: 0.13, L: 0.46, wd: 0.07 } };
  var cars2 = [];
  var cock;
  var steerP;
  var whl;
  var body;
  var look4 = { y: 0, p: 0, idle: 9 };
  var locked = false;
  var touch = false;
  var stick = { x: 0, y: 0 };
  var back = null;
  var onExit = null;
  var hint = 0;
  var CELL22 = 1 / 32;
  var plans = /* @__PURE__ */ new Map();
  function planOf(id, w, d) {
    let g = plans.get(id);
    if (g) return g;
    const gw = Math.ceil(w / CELL22), gd = Math.ceil(d / CELL22), b = new Uint8Array(gw * gd), p = model(id).geo.attributes.position.array, lo = 0.034, hi2 = 0.115;
    const clip = (q, y, s) => {
      const o = [];
      for (let i = 0; i < q.length; i++) {
        const a = q[i], c = q[(i + 1) % q.length], ia = (a[1] - y) * s >= 0, ic3 = (c[1] - y) * s >= 0;
        if (ia) o.push(a);
        if (ia !== ic3) {
          const t3 = (y - a[1]) / (c[1] - a[1]);
          o.push([a[0] + (c[0] - a[0]) * t3, y, a[2] + (c[2] - a[2]) * t3]);
        }
      }
      return o;
    };
    for (let i = 0; i < p.length; i += 9) {
      const ys = [p[i + 1], p[i + 4], p[i + 7]];
      if (Math.max(...ys) < lo || Math.min(...ys) > hi2) continue;
      let q = clip([[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]], lo, 1);
      if (q.length > 2) q = clip(q, hi2, -1);
      for (let k = 1; k < q.length - 1; k++) {
        const a = q[0], e = q[k], c = q[k + 1], m = Math.max(Math.hypot(e[0] - a[0], e[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - e[0], c[2] - e[2])), n3 = Math.ceil(m / (CELL22 * 0.6)) || 1;
        for (let u = 0; u <= n3; u++) for (let v = 0; v <= n3 - u; v++) {
          const s = u / n3, t3 = v / n3, x = a[0] + (e[0] - a[0]) * s + (c[0] - a[0]) * t3, z = a[2] + (e[2] - a[2]) * s + (c[2] - a[2]) * t3, ix = Math.floor((x + w / 2) / CELL22), iz = Math.floor((z + d / 2) / CELL22);
          if (ix >= 0 && iz >= 0 && ix < gw && iz < gd) b[iz * gw + ix] = 1;
        }
      }
    }
    plans.set(id, g = { b, gw, gd });
    return g;
  }
  var py = 0;
  var footing = (x, z, y = py) => {
    const u = x + HALF, v = z + HALF, e = roadAt(u, v, y);
    if (!e) return null;
    if (e.seg.k === 2) return y < ground(x, z) - 0.12 ? e : null;
    return e.seg.k === 1 && y < e.h - 0.3 ? null : e;
  };
  function inPlan(b, u, v) {
    if (b.bt < 1) return b.o ? boxDist(box(b), u, v) < -0.08 : u > b.x + 0.08 && v > b.y + 0.08 && u < b.x + b.w - 0.08 && v < b.y + b.d - 0.08;
    const g = planOf(modelId(b), b.fw, b.fd), th2 = b.rot * Math.PI / 2, c = Math.cos(th2), s = Math.sin(th2), dx = u - b.x - b.w / 2, dz = v - b.y - b.d / 2, lx = dx * c - dz * s + b.fw / 2, lz = dx * s + dz * c + b.fd / 2, ix = Math.floor(lx / CELL22), iz = Math.floor(lz / CELL22);
    return ix >= 0 && iz >= 0 && ix < g.gw && iz < g.gd ? g.b[iz * g.gw + ix] : 0;
  }
  function solid(x, z) {
    const u = x + HALF, v = z + HALF, tx3 = Math.floor(u), ty = Math.floor(v), e = footing(x, z);
    if (e) {
      const T2 = e.T, s = e.seg;
      if (s.k && e.d > T2.tw - 0.045 && e.s > s.trim[0] && e.s < s.g.L - s.trim[1]) return 1;
      if (u < -50) return 3;
      return 0;
    }
    const g = ground(x, z);
    if (py > g + 0.22 && py > 0.2 && roadAt(x0_ + HALF, z0_ + HALF, py)?.seg.k === 1) return 1;
    if (py < g - 0.25) return 1;
    if (!inMap(tx3, ty)) return 3;
    const i = idx(tx3, ty);
    if (W.bid[i]) {
      const b = C2.b.get(W.bid[i]);
      if (b && inPlan(b, u, v)) return 1;
    }
    if (W.brim[i]) {
      for (const b of frees) if (Math.abs(b.x + b.w / 2 - u) < 3 && boxDist(box(b), u, v) < 0 && inPlan(b, u, v)) return 1;
    }
    if (W.bid[i]) return 0;
    if (g < -0.015 && W.edge[i] !== 1) return 2;
    const t3 = W.road[i] || W.over[i] ? 0 : W.tree[i];
    for (let k = 0; k < t3; k++) if (Math.hypot(u - tx3 - hash2(tx3, ty, 31 + k * 7) * 0.8 - 0.1, v - ty - hash2(tx3, ty, 57 + k * 7) * 0.8 - 0.1) < 0.035) return 1;
    return 0;
  }
  var x0_ = 0;
  var z0_ = 0;
  function surf(x, z) {
    const u = x + HALF, v = z + HALF, tx3 = Math.floor(u), ty = Math.floor(v), e = footing(x, z);
    if (e) {
      const T2 = e.T, n3 = net.n.get(e.s < e.seg.g.L / 2 ? e.seg.a : e.seg.b), inside2 = n3.kind === "cross" && Math.hypot(n3.x - u, n3.y - v) < Math.max(...n3.arms.map((a) => a.trim));
      let on2 = e.d < T2.hw;
      if (!on2 && inside2) on2 = n3.arms.some((a) => {
        const f2 = (u - n3.x) * a.dx + (v - n3.y) * a.dy;
        return f2 > 0 && Math.abs(-(u - n3.x) * a.dy + (v - n3.y) * a.dx) < a.T.hw;
      });
      return e.h + (on2 ? 2e-3 : T2.walk ? CURB : T2.cls > 2 || e.seg.t === 8 ? 0.05 : 2e-3);
    }
    if (!inMap(tx3, ty)) return Math.max(0, ground(x, z));
    const i = idx(tx3, ty);
    if (W.bid[i]) {
      const b = C2.b.get(W.bid[i]);
      if (b) return b.h + 4e-3;
    }
    for (const r of net.rb) if (Math.hypot(u - r.x, v - r.y) < r.r) return r.h + 0.05;
    return ground(x, z);
  }
  var ring = (x, z, r, n3 = 8) => {
    for (let i = 0; i < n3; i++) {
      const a = i / n3 * TAU;
      if (solid(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true;
    }
    return false;
  };
  function boxHit(c, x, z, h) {
    const s = Math.sin(h), k = Math.cos(h), L2 = c.L / 2, w = c.wd;
    for (const [f2, r] of [[L2, 0], [L2, w], [L2, -w], [0, w], [0, -w], [-L2, 0], [-L2, w], [-L2, -w], [L2 * 0.5, w], [L2 * 0.5, -w], [-L2 * 0.5, w], [-L2 * 0.5, -w]]) {
      const q = solid(x + s * f2 - k * r, z + k * f2 + s * r);
      if (q) return q;
    }
    return 0;
  }
  function makeCar(kind, x, z, h, tint2, y) {
    if (y !== void 0) py = y;
    const K = KIND2[kind], p = getPool(kind), o = { kind, K, x, z, h, v: 0, lat: 0, y: surf(x, z), pitch: 0, roll: 0, st: 0, spin: 0, L: K.L || 0.27, wd: K.wd || 0.058, tint: tint2 || [1, 1, 1], pool: p, thr: 0 };
    p.add(o);
    p.data(o.slot, ...o.tint, 0.4);
    if (kind === "hero") {
      o.w = [0, 1, 2, 3].map(() => {
        const q = {};
        whl.add(q);
        return q;
      });
    }
    cars2.push(o);
    poseCar(o);
    return o;
  }
  function dropMine(o) {
    o.pool.remove(o.slot);
    o.w?.forEach((q) => whl.remove(q.slot));
    cars2.splice(cars2.indexOf(o), 1);
  }
  function poseCar(o, hide2) {
    if (hide2) {
      o.pool.putQ(o.slot, 0, -60, 0, 0, 0, 0, 1e-3);
      o.w?.forEach((q) => whl.putQ(q.slot, 0, -60, 0, 0, 0, 0, 1e-3));
      return;
    }
    o.pool.putQ(o.slot, o.x, o.y, o.z, o.h, o.pitch, o.roll);
    if (!o.w) return;
    const s = Math.sin(o.h), c = Math.cos(o.h);
    o.w.forEach((q, i) => {
      const f2 = i < 2 ? 0.084 : -0.084, r = i % 2 ? 0.0535 : -0.0535;
      whl.putQ(q.slot, o.x + c * r + s * f2, o.y + 0.028 - Math.sin(o.pitch) * f2, o.z - s * r + c * f2, o.h + (i < 2 ? -o.st * 0.55 : 0), o.spin, 0);
    });
  }
  var carCam = { y: 0, d: 0, h: 0 };
  function drive(dt) {
    const o = P2.car, K = o.K;
    py = o.y;
    x0_ = o.x;
    z0_ = o.z;
    const on2 = (...k2) => k2.some((q) => key3.has(q));
    let thr = (on2("w", "arrowup") ? 1 : 0) - (on2("s", "arrowdown") ? 1 : 0) + stick.y, st = (on2("d", "arrowright") ? 1 : 0) - (on2("a", "arrowleft") ? 1 : 0) + stick.x;
    thr = clamp(thr, -1, 1);
    st = clamp(st, -1, 1);
    const hb = on2(" ") || P2.hb;
    o.st += clamp(st - o.st, -dt * (Math.abs(st) > 0.1 ? 3.6 : 5.5), dt * (Math.abs(st) > 0.1 ? 3.6 : 5.5));
    const road = !!footing(o.x, o.z), grip = (road ? 8.5 : 4.5) * (1 - U.uWet.value * 0.3 - U.uSnow.value * 0.4) * (hb ? 0.2 : 1), vm = K.vm * (road ? 1 : 0.42);
    if (thr > 0) o.v += (o.v < 0 ? 2.2 : K.ac * Math.max(0, 1 - o.v / vm)) * thr * dt;
    else if (thr < 0) o.v += (o.v > 0.02 ? 1.9 : K.ac * 0.8 * Math.max(0, 1 + o.v / 0.55)) * thr * dt;
    else o.v -= Math.sign(o.v) * Math.min(Math.abs(o.v), dt * (0.09 + Math.abs(o.v) * 0.12));
    if (o.v > vm) o.v -= dt * 1.4 * (o.v - vm + 0.1);
    if (hb) o.v -= Math.sign(o.v) * Math.min(Math.abs(o.v), dt * 1.05);
    const ang = o.st * 0.58 / (1 + Math.abs(o.v) * 0.85), mx = (hb ? 2.1 : 1.35) / Math.max(0.2, Math.abs(o.v));
    const yaw = clamp(o.v / (o.L * 0.62) * Math.tan(ang), -mx, mx);
    const dh = -yaw * dt;
    let h = o.h + dh;
    o.lat += o.v * yaw * dt * (hb ? 0.95 : 0.2);
    o.lat *= Math.exp(-grip * dt);
    const s = Math.sin(h), c = Math.cos(h), vx = s * o.v + c * o.lat, vz = c * o.v - s * o.lat;
    const n3 = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.02));
    let hit = 0;
    const x0 = o.x, z0 = o.z;
    const stuck = boxHit(o, o.x, o.z, o.h);
    for (let i = 0; i < n3; i++) {
      const x = o.x + vx * dt / n3, z = o.z + vz * dt / n3, q = stuck ? solid(x, z) === 3 ? 3 : 0 : boxHit(o, x, z, h);
      if (!q) {
        o.x = x;
        o.z = z;
        o.h = h;
        continue;
      }
      hit = q;
      if (!boxHit(o, x, o.z, o.h)) {
        o.x = x;
      } else if (!boxHit(o, o.x, z, o.h)) {
        o.z = z;
      } else break;
    }
    if (hit) {
      const f2 = Math.abs(o.v);
      if (hit === 3) say("That is the edge of the region.");
      const mvd = Math.hypot(o.x - x0, o.z - z0), want = Math.hypot(vx, vz) * dt;
      if (mvd > want * 0.55 && hit !== 3) {
        o.v *= 1 - dt * 1.6;
        o.h += wrap(Math.atan2((o.x - x0) * Math.sign(o.v), (o.z - z0) * Math.sign(o.v)) - o.h) * Math.min(1, dt * 5);
        if (boxHit(o, o.x, o.z, o.h)) o.h = h;
        if (boxHit(o, o.x, o.z, o.h)) o.h = h - dh;
      } else {
        if (f2 > 0.22) bump(f2);
        o.v *= f2 > 0.22 ? -0.22 : 0;
      }
      o.lat = 0;
    }
    for (const q of A.cars) {
      if (q.x === void 0) continue;
      const dx = q.x - o.x, dz = q.z - o.z;
      if (dx * dx + dz * dz > 0.3 || Math.abs(q.y - o.y) > 0.2) continue;
      const f2 = dx * s + dz * c, r = dx * c - dz * s, ov = (o.L + q.len) / 2 - 0.03 - Math.abs(f2), or = o.wd + 0.062 - Math.abs(r);
      if (ov > 0 && or > 0) {
        const rel = Math.abs(o.v) + q.v;
        if (rel > 0.3 && !(q.safe > performance.now())) {
          q.stun = 1.2;
          q.v = 0;
          q.safe = performance.now() + 5e3;
        }
        if (or < ov) {
          const m = -Math.sign(r || 1) * or;
          if (!boxHit(o, o.x + c * m, o.z - s * m, o.h)) {
            o.x += c * m;
            o.z -= s * m;
          }
          o.v *= 0.985;
        } else {
          const m = -Math.sign(f2) * ov;
          if (!boxHit(o, o.x + s * m, o.z + c * m, o.h)) {
            o.x += s * m;
            o.z += c * m;
          }
          if (o.v * f2 > 0) {
            if (rel > 0.22) {
              bump(rel);
            }
            o.v *= -0.18;
          }
        }
      }
    }
    for (const q of cars2) if (q !== o) {
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
      if (d < 0.19 && d > 0) {
        const m = 0.19 - d;
        q.x += dx / d * m * 0.6;
        q.z += dz / d * m * 0.6;
        if (Math.abs(o.v) > 0.22) bump(Math.abs(o.v));
        o.v *= 0.8;
        poseCar(q);
      }
    }
    const S2 = Math.sin(o.h), K2 = Math.cos(o.h), l = o.L * 0.32, hf = surf(o.x + S2 * l, o.z + K2 * l), hk2 = surf(o.x - S2 * l, o.z - K2 * l), hr = surf(o.x - K2 * 0.045, o.z + S2 * 0.045), hl = surf(o.x + K2 * 0.045, o.z - S2 * 0.045), k = 1 - Math.exp(-dt * 16), ty2 = (hf + hk2 + hl + hr) / 4;
    o.y = Math.abs(ty2 - o.y) > 0.6 ? ty2 : lerp(o.y, ty2, k);
    const acc2 = (o.v - (o.pv ?? o.v)) / Math.max(dt, 4e-3);
    o.pv = o.v;
    o.pitch = lerp(o.pitch, -Math.atan2(hf - hk2, l * 2) * 0.85 - clamp(acc2 * 0.012, -0.03, 0.03), k * 0.7);
    o.roll = lerp(o.roll, Math.atan2(hl - hr, 0.09) * 0.55 - clamp(yaw * o.v * 0.03, -0.045, 0.045), k * 0.7);
    o.spin += o.v * dt / 0.028;
    const slip = Math.abs(o.lat);
    if (slip > 0.16 || hb && Math.abs(o.v) > 0.4) {
      for (const r of [-1, 1]) if (Math.random() < 0.5) emit(o.x - S2 * 0.09 + K2 * 0.05 * r, o.y + 0.012, o.z - K2 * 0.09 - S2 * 0.05 * r, { s: 0.02, g: 0.09, l: 0.9, vy: 0.05, c: road ? 0.85 : 0.5, a: 0.25 });
      P2.sk = (P2.sk || 0) - dt;
      if (P2.sk < 0) {
        P2.sk = 0.22;
        play("skid");
      }
    } else if (!road && Math.abs(o.v) > 0.4 && Math.random() < 0.4) emit(o.x - S2 * 0.1, o.y + 0.01, o.z - K2 * 0.1, { s: 0.02, g: 0.12, l: 1, vy: 0.06, c: 0.55, b: 0, a: 0.28 });
    if (snd.on) {
      const g = Math.abs(o.v) / K.vm * 4, ge = g % 1;
      engine(0.12 + (g < 1 ? g : 0.45 + ge * 0.55) * 0.9, Math.max(0, thr));
    }
    o.thr = thr;
  }
  function bump(f2) {
    const t3 = performance.now();
    if (t3 - (P2.bt || 0) < 350) return;
    P2.bt = t3;
    R.shake = Math.min(1.2, 0.25 + f2 * 0.5);
    play("crash");
    const o = P2.car;
    for (let i = 0; i < 7; i++) emit(o.x + Math.sin(o.h) * 0.13, o.y + 0.05, o.z + Math.cos(o.h) * 0.13, { vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: Math.random() * 0.3, s: 0.012, g: 0.05, l: 0.7, c: 0.9, a: 0.4 });
  }
  function walk(dt) {
    const o = P2.foot;
    py = o.y;
    x0_ = o.x;
    z0_ = o.z;
    const on2 = (...k2) => k2.some((q) => key3.has(q));
    let f2 = (on2("w", "arrowup") ? 1 : 0) - (on2("s", "arrowdown") ? 1 : 0) + stick.y, r = (on2("d", "arrowright") ? 1 : 0) - (on2("a", "arrowleft") ? 1 : 0) + stick.x;
    const m = Math.hypot(f2, r);
    if (m > 1) {
      f2 /= m;
      r /= m;
    }
    const run22 = on2("shift") || P2.run || Math.hypot(stick.x, stick.y) > 0.96, sp = run22 ? 0.46 : 0.17, s = Math.sin(look4.y), c = Math.cos(look4.y);
    const k = 1 - Math.exp(-dt * 11);
    o.vx = lerp(o.vx, (s * f2 - c * r) * sp, k);
    o.vz = lerp(o.vz, (c * f2 + s * r) * sp, k);
    const n3 = Math.max(1, Math.ceil(Math.hypot(o.vx, o.vz) * dt / 0.012)), stuck = ring(o.x, o.z, 0.021);
    for (let i = 0; i < n3; i++) {
      const x = o.x + o.vx * dt / n3, z = o.z + o.vz * dt / n3, ok = (a, b) => (stuck ? solid(a, b) !== 3 : !ring(a, b, 0.021)) && !carAt(a, b);
      if (ok(x, z)) {
        o.x = x;
        o.z = z;
      } else if (ok(x, o.z)) o.x = x;
      else if (ok(o.x, z)) o.z = z;
      else break;
    }
    const g = surf(o.x, o.z);
    if (on2(" ") && o.air <= 0) {
      o.vy = 0.3;
      o.air = 1;
    }
    if (o.air > 0) {
      o.vy -= dt * 1.05;
      o.y += o.vy * dt;
      if (o.y <= g && o.vy < 0) {
        o.y = g;
        o.air = 0;
        play("step");
      }
    } else o.y = lerp(o.y, g, 1 - Math.exp(-dt * 18));
    const v = Math.hypot(o.vx, o.vz);
    o.v = v;
    if (v > 0.03) {
      o.h = o.h + wrap(Math.atan2(o.vx, o.vz) - o.h) * Math.min(1, dt * 12);
      o.ph += dt * (4.5 + v * 14);
      if (o.air <= 0 && Math.floor(o.ph / Math.PI) !== o.lp) {
        o.lp = Math.floor(o.ph / Math.PI);
        play("step");
      }
    }
    engine(-1);
  }
  function carAt(x, z) {
    const t3 = (q, L2, w) => {
      const dx = x - q.x, dz = z - q.z;
      if (dx * dx + dz * dz > 0.12) return false;
      const s = Math.sin(q.h), c = Math.cos(q.h);
      return Math.abs(dx * s + dz * c) < L2 / 2 + 0.018 && Math.abs(dx * c - dz * s) < w + 0.018;
    };
    const cur = P2.foot;
    for (const q of cars2) if (t3(q, q.L, q.wd) && !(cur && t3({ ...q }, q.L, q.wd) && Math.hypot(cur.x - q.x, cur.z - q.z) < Math.hypot(x - q.x, z - q.z))) return true;
    for (const q of A.cars) if (q.x !== void 0 && t3(q, q.len, 0.06) && Math.hypot(cur.x - q.x, cur.z - q.z) > Math.hypot(x - q.x, z - q.z)) return true;
    return false;
  }
  function nearestCar() {
    const f2 = P2.foot;
    let b = null, bd = 0.3;
    for (const q of cars2) {
      const d = Math.hypot(q.x - f2.x, q.z - f2.z) - q.L * 0.3;
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    for (const q of A.cars) {
      if (q.x === void 0 || !KIND2[q.k] || q.em) continue;
      const d = Math.hypot(q.x - f2.x, q.z - f2.z) - q.len * 0.3 + 0.04;
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    return b;
  }
  function use() {
    if (!P2.on) return;
    if (P2.car) {
      const o = P2.car;
      if (Math.abs(o.v) > 0.35) {
        say("Slow down before you get out.");
        return;
      }
      const s = Math.sin(o.h), c = Math.cos(o.h);
      let sp = null;
      for (const [r, f2] of [[0.1, 0.01], [-0.1, 0.01], [0.1, -0.08], [-0.1, -0.08], [0, -0.22], [0, 0.22], [0.16, 0], [-0.16, 0]]) {
        const x = o.x + c * r * (o.wd / 0.058) + s * f2, z = o.z - s * r * (o.wd / 0.058) + c * f2;
        if (!ring(x, z, 0.021)) {
          sp = [x, z];
          break;
        }
      }
      sp ||= [o.x, o.z];
      o.v = o.lat = 0;
      P2.foot = { x: sp[0], z: sp[1], y: surf(...sp), h: o.h, vx: 0, vz: 0, vy: 0, air: 0, ph: 0, v: 0 };
      P2.last = o;
      P2.car = null;
      look4.y = o.h;
      look4.p = 0;
      poseCar(o);
      play("door");
      engine(-1);
    } else {
      const q = nearestCar();
      if (!q) {
        say("No car close enough. Walk up to one.");
        return;
      }
      let o = q;
      if (!q.K) {
        const D = q.pool.D.array, i = q.slot * 4, t3 = [D[i], D[i + 1], D[i + 2]], { x, z, h, k, y } = q;
        dropCar(q);
        o = makeCar(k, x, z, h, t3, y);
        const far2 = cars2.filter((a) => a !== o).sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z));
        while (far2.length > 4) dropMine(far2.shift());
      }
      P2.car = o;
      P2.foot = null;
      look4.y = 0;
      look4.p = 0;
      look4.idle = 9;
      carCam.h = o.h;
      play("door");
      say("You are driving: " + o.K.n);
    }
    labels();
  }
  function camera(dt) {
    look4.idle += dt;
    const car2 = P2.car, fp = P2.view === 0;
    if (car2 && look4.idle > 1.6 && !P2.drag) {
      const k = 1 - Math.exp(-dt * 3.5);
      look4.y = lerp(wrap(look4.y), 0, k);
      look4.p = lerp(look4.p, 0, k);
    }
    look4.p = clamp(look4.p, -1.1, 1.1);
    let x, y, z, yaw, pitch, roll = 0, fov = innerWidth < innerHeight ? 74 : 54;
    const eye = car2 ? car2.K.eye : 0;
    if (car2 && fp) {
      const s = Math.sin(car2.h), c = Math.cos(car2.h), ex = eye ? 0.03 : 0.0235, ey = eye || 0.0745, ez = eye ? car2.L / 2 - 0.05 : -0.02;
      x = car2.x + c * ex + s * ez;
      z = car2.z - s * ex + c * ez;
      y = car2.y + ey - Math.sin(car2.pitch) * ez + Math.sin(car2.roll) * ex;
      look4.y = clamp(wrap(look4.y), -2.5, 2.5);
      yaw = car2.h + look4.y;
      pitch = -car2.pitch * Math.cos(look4.y) + look4.p - 0.035;
      roll = -car2.roll * Math.cos(look4.y) * 0.8;
      fov += clamp(Math.abs(car2.v) * 5, 0, 14);
    } else if (car2) {
      carCam.h += wrap(car2.h + (car2.v < -0.1 ? 0 : 0) - carCam.h) * (1 - Math.exp(-dt * 5));
      yaw = carCam.h + look4.y;
      pitch = -0.2 + look4.p;
      const L2 = 0.52 + car2.L * 0.9 + Math.abs(car2.v) * 0.07;
      [x, y, z] = boom(car2.x, car2.y + 0.11 + (eye ? 0.05 : 0), car2.z, yaw, pitch, L2);
      fov = 58 + clamp(Math.abs(car2.v) * 6, 0, 16);
      pitch += 0.03;
    } else {
      const f2 = P2.foot, bob = f2.air > 0 ? 0 : Math.sin(f2.ph * 2) * Math.min(1, f2.v / 0.17) * 16e-4;
      yaw = look4.y;
      pitch = look4.p;
      if (fp) {
        x = f2.x;
        z = f2.z;
        y = f2.y + 0.112 + bob;
        fov += f2.v > 0.3 ? 5 : 0;
      } else {
        [x, y, z] = boom(f2.x - Math.cos(yaw) * 0.028, f2.y + 0.118, f2.z + Math.sin(yaw) * 0.028, yaw, pitch - 0.08, 0.3);
        pitch -= 0.06;
        fov = 58;
      }
    }
    streetCam(x, y, z, yaw, pitch, roll, fov);
    P2.yaw = yaw;
    const inCar = car2 && fp && !eye;
    cockpit(!!inCar);
    if (inCar) {
      const S2 = 10, wp = new THREE.Vector3(car2.x - x, car2.y - y, car2.z - z).multiplyScalar(S2);
      cock.putQ(0, wp.x, wp.y, wp.z, car2.h, car2.pitch, car2.roll, S2);
      const c = car2.tint;
      cock.data(0, ...c, 0.4);
      cock.state(0, U.uNight.value > 0.3 ? 1 : 0.5, 0, 0, 0);
      sw.position.copy(wp);
      sw.quaternion.setFromEuler(new THREE.Euler(car2.pitch, car2.h, car2.roll, "YXZ"));
      sw.scale.setScalar(S2);
      sw.updateMatrixWorld();
      swIn.rotation.set(-0.42, Math.PI, 0, "YXZ");
      swIn.updateMatrixWorld();
      const m = new THREE.Matrix4().makeRotationZ(-car2.st * 1.5).premultiply(swIn.matrixWorld);
      m.toArray(steerP.mesh.instanceMatrix.array, 0);
      steerP.mesh.instanceMatrix.needsUpdate = true;
    }
    if (car2) poseCar(car2, fp);
    if (P2.foot) {
      if (fp) body.putQ(0, 0, -60, 0, 0, 0, 0, 1e-3);
      else {
        body.put(0, P2.foot.x, P2.foot.y, P2.foot.z, P2.foot.h, 1);
        body.state(0, clamp(P2.foot.v * 6, 0, 1.5), 0, 0, 0);
      }
    } else body.putQ(0, 0, -60, 0, 0, 0, 0, 1e-3);
    const nt = U.uNight.value;
    if (car2 && nt > 0.05) {
      const s = Math.sin(car2.h), c = Math.cos(car2.h);
      R.beam.position.set(car2.x + s * 0.14, car2.y + 0.07, car2.z + c * 0.14);
      R.beam.target.position.set(car2.x + s * 2, car2.y - 0.05, car2.z + c * 2);
      R.beam.target.updateMatrixWorld();
      R.beam.intensity = nt * 5;
      A.beamAt = car2;
    } else {
      R.beam.intensity = 0;
      A.beamAt = null;
    }
  }
  var sw;
  var swIn;
  function boom(x, y, z, yaw, pitch, L2) {
    const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dz = -Math.cos(yaw) * cp, dy = -Math.sin(pitch);
    const low2 = y < ground(x, z) - 0.02;
    let t3 = 0;
    while (t3 < L2) {
      t3 += 0.03;
      const X1 = x + dx * t3, Z1 = z + dz * t3, Y1 = y + dy * t3, tx3 = Math.floor(X1 + HALF), ty = Math.floor(Z1 + HALF), b = at(tx3, ty);
      if (Y1 < ground(X1, Z1) + 0.03 && !(low2 && Y1 < y + BORE) || low2 && Y1 > y + BORE - 0.15 || b && Y1 < b.h + model(modelId(b)).h && solid(X1, Z1)) {
        t3 -= 0.05;
        break;
      }
    }
    t3 = Math.max(0.06, Math.min(t3, L2));
    return [x + dx * t3, Math.max(y + dy * t3, surf(x + dx * t3, z + dz * t3) + 0.025), z + dz * t3];
  }
  var NM = ["Harbour", "Linden", "Foundry", "Orchard", "Kestrel", "Station", "Mill", "Juniper", "Beacon", "Quarry", "Willow", "Market", "Lantern", "Chapel", "Heron", "Copper", "Meadow", "Ferry", "Garnet", "Aspen", "Bridge", "Saddler", "Tanner", "Cedar", "Observatory", "Pilot", "Rowan", "Sailmaker", "Thistle", "Weaver", "Amber", "Dovecote"];
  function streetName(u, v) {
    const e = footing(u - HALF, v - HALF);
    if (!e) return "";
    const s = e.seg, T2 = e.T;
    if (s.hwy) return "Regional Highway";
    if (s.ring) return NM[Math.floor(hash2(Math.round(s.g.X[0] / 3), Math.round(s.g.Y[0] / 3), 5) * NM.length)] + " Circus";
    const ew = Math.abs(s.g.TX[0]) > 0.7 ? 1 : 0, k = s.grid && !s.nm ? ew ? Math.floor(v) * 2 : Math.floor(u) * 2 + 1 : 500 + (s.nm || s.id), n3 = NM[Math.floor(hash2(k, 7, 3) * NM.length)];
    if (T2.cls > 2) return n3 + " Expressway";
    if (s.t === 8) return n3 + " Slip Road";
    if (s.t === 6) return n3 + " Lane";
    return n3 + " " + (T2.cls > 1 ? ew ? "Avenue" : "Boulevard" : s.k === 1 ? "Bridge" : s.g.straight ? ew ? "Street" : "Road" : "Crescent");
  }
  var mc;
  var mv = "";
  var mt = 0;
  var MS = 7;
  onSize(() => {
    mc = null;
    MS = N > 256 ? 5 : 7;
  });
  function mapBase() {
    const v = W.ver.road + "/" + C2.b.size + "/" + W.ver.terrain;
    if (mc && v === mv) return;
    mv = v;
    mc ||= Object.assign(document.createElement("canvas"), { width: N * MS, height: N * MS });
    const g = mc.getContext("2d");
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      g.fillStyle = W.water[i] ? "#5da3c9" : corner(x, y) > 3 ? "#8f9b84" : "#9cb985";
      g.fillRect(x * MS, y * MS, MS, MS);
    }
    const col = ["", "#e9dcc6", "#d8c2a2", "#b9cde6", "#93b2dc", "#d9c98d", "#aad6d2"];
    for (const b of C2.b.values()) {
      g.fillStyle = b.s ? "#b98d63" : col[b.z];
      if (b.o) {
        g.save();
        g.translate((b.x + b.w / 2) * MS, (b.y + b.d / 2) * MS);
        g.rotate(-b.rot * Math.PI / 2);
        g.fillRect((0.1 - b.w / 2) * MS, (0.1 - b.d / 2) * MS, (b.w - 0.2) * MS, (b.d - 0.2) * MS);
        g.restore();
      } else g.fillRect((b.x + 0.1) * MS, (b.y + 0.1) * MS, (b.w - 0.2) * MS, (b.d - 0.2) * MS);
    }
    g.lineCap = "round";
    for (const k of [2, 0, 1]) for (const q of [...list].sort((a, b) => ROADS[a.t].cls - ROADS[b.t].cls)) if (q.k === k) {
      const T2 = ROADS[q.t], p = {};
      g.strokeStyle = k === 2 ? "#8b9a94" : T2.cls > 2 ? "#f2b73c" : "#fff";
      g.lineWidth = Math.max(0.5, T2.hw * 1.9) * MS * (T2.cls < 2 ? 1 : 1.05);
      g.beginPath();
      for (let i = 0, n3 = q.g.straight ? 1 : q.g.m; i <= n3; i++) {
        along(q.g, q.g.L * i / n3, p);
        i ? g.lineTo(p.x * MS, p.y * MS) : g.moveTo(p.x * MS, p.y * MS);
      }
      g.stroke();
    }
  }
  function drawMap() {
    const cv = $("#st-map"), S2 = cv.width, g = cv.getContext("2d"), p = P2.car || P2.foot, z = 2.4;
    mapBase();
    g.save();
    g.fillStyle = "#7fb0cb";
    g.fillRect(0, 0, S2, S2);
    g.translate(S2 / 2, S2 * 0.6);
    g.rotate(P2.yaw + Math.PI);
    g.scale(z, z);
    g.drawImage(mc, -(p.x + HALF) * MS, -(p.z + HALF) * MS);
    const T2 = (x, y, c, r) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc((x - p.x) * MS, (y - p.z) * MS, r, 0, 7);
      g.fill();
    };
    for (const q of A.cars) if (q.x !== void 0 && Math.abs(q.x - p.x) < 8 && Math.abs(q.z - p.z) < 8) T2(q.x, q.z, "#4b5a63", 0.9);
    if (P2.foot) for (const q of cars2) T2(q.x, q.z, "#c9301c", 2);
    g.restore();
    g.save();
    g.translate(S2 / 2, S2 * 0.6);
    g.rotate(P2.car ? -(P2.car.h - P2.yaw) : 0);
    g.fillStyle = "#00643f";
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -15);
    g.lineTo(11, 12);
    g.lineTo(0, 6);
    g.lineTo(-11, 12);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }
  var tx = (s, t3) => {
    const e = $(s);
    if (e.textContent !== t3) e.textContent = t3;
  };
  function say(t3) {
    tx("#st-say", t3);
    $("#st-say").hidden = false;
    hint = 3;
  }
  var keysT = 0;
  function labels() {
    keysT = 14;
    $("#st-keys").style.opacity = 1;
    const car2 = !!P2.car, k = touch ? "" : car2 ? [["W S", "Drive"], ["A D", "Steer"], ["Space", "Handbrake"], ["E", "Get out"], ["V", "Change view"], ["F", "Horn"], ["M", "Back to planning"]] : [["W A S D", "Walk"], ["Shift", "Run"], ["Space", "Jump"], ["E", "Get in a car"], ["V", "Change view"], ["M", "Back to planning"]];
    $("#st-keys").innerHTML = k ? k.map(([a, b]) => `<span><kbd>${a}</kbd>${b}</span>`).join("") : "";
    $("#st").classList.toggle("foot", !car2);
    tx("#st-use", car2 ? "Get out" : "Get in");
    tx("#st-act", car2 ? "Brake" : "Jump");
  }
  function hud(dt) {
    if ((mt -= dt) < 0) {
      mt = 0.05;
      drawMap();
      const p = P2.car || P2.foot, v = P2.car ? Math.abs(P2.car.v) * KMH : P2.foot.v * KMH;
      tx("#st-v", String(Math.round(v)));
      const n3 = streetName(p.x + HALF, p.z + HALF);
      if (n3) tx("#st-name", n3);
      const h = R.hour;
      tx("#st-time", String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.floor(h % 1 * 6) * 10).padStart(2, "0"));
      if (P2.foot) {
        const q = nearestCar();
        $("#st-tip").hidden = !q;
        if (q) tx("#st-tip", (touch ? "Get in: " : "Press E to get in: ") + KIND2[q.kind || q.k].n.toLowerCase());
      } else $("#st-tip").hidden = true;
      $("#st-look").hidden = locked || touch || P2.moved;
    }
    if (hint > 0 && (hint -= dt) <= 0) $("#st-say").hidden = true;
    if (keysT > 0 && (keysT -= dt) <= 0) $("#st-keys").style.opacity = 0;
  }
  function setup() {
    const cm = cityMaterial(), f0 = cm.onBeforeCompile;
    cm.onBeforeCompile = (q) => {
      f0(q);
      for (const k of ["uSnow", "uOv", "uWet", "uCloud"]) q.uniforms[k] = { value: 0 };
    };
    whl = getPool("whl");
    body = new Pool(R.scene, model("V_ped").geo, R.city, 1);
    body.add();
    body.data(0, 0.16, 0.36, 0.62, 0);
    cock = new Pool(R.cs, model("V_cockpit").geo, cm, 1, false);
    cock.add();
    steerP = new Pool(R.cs, model("V_steer").geo, cm, 1, false);
    steerP.add();
    sw = new THREE.Object3D();
    swIn = new THREE.Object3D();
    swIn.position.set(0.022, 0.0555, 0.0125);
    sw.add(swIn);
  }
  function enter(exit) {
    if (P2.on) return false;
    let best = null, bd = 1e9;
    const cx = R.c.x + HALF, cy = R.c.z + HALF;
    for (const s of list) {
      if (s.ring || s.k === 2 || s.g.L - s.trim[0] - s.trim[1] < 0.6) continue;
      const m2 = along(s.g, s.g.L / 2), d2 = Math.hypot(m2.x - cx, m2.y - cy) + (ROADS[s.t].cls > 2 ? 30 : 0) + (s.k ? 12 : 0);
      if (m2.x > 0 && d2 < bd) {
        bd = d2;
        best = s;
      }
    }
    if (!best) return false;
    if (!whl) setup();
    onExit = exit;
    back = { tyaw: R.c.tyaw, tpitch: R.c.tpitch, tdist: R.c.tdist };
    P2.on = true;
    P2.view = 0;
    P2.hb = P2.run = P2.moved = false;
    P2.foot = null;
    cars2 = [];
    key3.clear();
    stick = { x: 0, y: 0 };
    look4 = { y: 0, p: 0, idle: 9 };
    const T2 = ROADS[best.t], m = along(best.g, best.g.L / 2), far2 = (d2) => {
      let q = best, e = d2, n3 = 0;
      while (n3++ < 12) {
        const a = net.n.get(e ? q.a : q.b).arms.filter((z2) => z2.s !== q);
        if (!a.length) break;
        q = a[0].s;
        e = a[0].end;
      }
      return n3;
    }, d = T2.b && far2(1) > far2(0) ? -1 : 1, off = laneOff(T2, Math.max(0, (d > 0 ? T2.f : T2.b) - 1)), x = m.x - m.ty * d * off - HALF, z = m.y + m.tx * d * off - HALF, y0 = high(best, best.g.L / 2);
    for (const q of [...A.cars]) if (q.x !== void 0 && Math.hypot(q.x - x, q.z - z) < 0.6) dropCar(q);
    P2.car = makeCar("hero", x, z, Math.atan2(m.tx * d, m.ty * d), void 0, y0);
    carCam.h = P2.car.h;
    touch = matchMedia("(pointer:coarse)").matches;
    mv = "";
    streetLook(true);
    document.body.classList.add("street");
    $("#st").hidden = false;
    $("#st").classList.toggle("touch", touch);
    say(touch ? "Left pad drives. Drag the view to look around." : "You are in the car. W to go, E to get out.");
    hint = 6;
    labels();
    return true;
  }
  function leave() {
    if (!P2.on) return;
    const p = P2.car || P2.foot;
    P2.on = false;
    for (const o of [...cars2]) dropMine(o);
    body.putQ(0, 0, -60, 0, 0, 0, 0, 1e-3);
    A.obst = [];
    A.me = null;
    A.beamAt = null;
    engine(-1);
    if (document.pointerLockElement) document.exitPointerLock();
    Object.assign(R.c, back, { x: p.x, z: p.z, tx: p.x, tz: p.z, y: p.y, dist: 6, yaw: P2.yaw + Math.PI, pitch: 0.4 });
    R.c.tyaw = R.c.yaw + wrap(back.tyaw - R.c.yaw);
    streetLook(false);
    document.body.classList.remove("street");
    $("#st").hidden = true;
    P2.car = P2.foot = null;
    const f2 = onExit;
    onExit = null;
    f2?.();
  }
  function abort() {
    onExit = null;
    leave();
  }
  function update2(dt) {
    dt = Math.min(dt, 0.05);
    if (P2.car) drive(dt);
    else walk(dt);
    const p = P2.car || P2.foot;
    Object.assign(R.c, { x: p.x, z: p.z, tx: p.x, tz: p.z, y: p.y, dist: 5, tdist: 5 });
    A.me = { x: p.x, z: p.z, y: p.y, h: p.h, v: p.v, car: !!P2.car };
    A.obst = cars2.map((q) => ({ x: q.x, z: q.z, y: q.y, r: q.wd, len: q.L, live: q === P2.car }));
    if (P2.foot) A.obst.push({ x: p.x, z: p.z, y: p.y, r: 0.03, len: 0.05, live: 1 });
    camera(dt);
    hud(dt);
  }
  function horn2() {
    if (P2.car) play("horn");
  }
  function setView() {
    P2.view = P2.view ? 0 : 1;
    look4.y = P2.car ? 0 : look4.y;
    look4.p = 0;
  }
  function keyDown(k) {
    key3.add(k);
    P2.moved ||= /^(w|a|s|d|arrow)/.test(k);
    if (k === "e" || k === "enter") use();
    else if (k === "v" || k === "c") setView();
    else if (k === "f" || k === "h") horn2();
    else if (k === "m" || k === "escape" && !locked) leave();
  }
  var keyUp = (k) => key3.delete(k);
  var keysClear = () => key3.clear();
  var turn3 = (dx, dy, k) => {
    look4.y = wrap(look4.y - dx * k);
    look4.p -= dy * k * 0.85;
    look4.idle = 0;
    P2.moved = true;
  };
  function bind(cv) {
    const lock = () => {
      if (touch || locked) return;
      try {
        const r = cv.requestPointerLock?.();
        r?.catch?.(() => {
        });
      } catch {
      }
    };
    P2.lock = lock;
    document.addEventListener("pointerlockchange", () => {
      locked = document.pointerLockElement === cv;
    });
    document.addEventListener("mousemove", (e) => {
      if (P2.on && locked) turn3(e.movementX, e.movementY, 21e-4);
    });
    let d = null;
    cv.addEventListener("pointerdown", (e) => {
      if (!P2.on) return;
      if (e.pointerType === "mouse") lock();
      start();
      d = { i: e.pointerId, x: e.clientX, y: e.clientY };
      P2.drag = true;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
      }
    });
    cv.addEventListener("pointermove", (e) => {
      if (!P2.on || !d || d.i !== e.pointerId || locked) return;
      turn3(e.clientX - d.x, e.clientY - d.y, e.pointerType === "touch" ? 6e-3 : 45e-4);
      d.x = e.clientX;
      d.y = e.clientY;
    });
    const up = () => {
      d = null;
      P2.drag = false;
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    const pad = $("#st-pad"), kn = pad.firstElementChild;
    let pi = null;
    const mv2 = (e) => {
      const b = pad.getBoundingClientRect(), r = b.width / 2;
      let x = (e.clientX - b.left - r) / (r * 0.72), y = -(e.clientY - b.top - r) / (r * 0.72);
      const m = Math.hypot(x, y);
      if (m > 1) {
        x /= m;
        y /= m;
      }
      stick = { x: Math.abs(x) < 0.12 ? 0 : x, y: Math.abs(y) < 0.15 ? 0 : y };
      kn.style.transform = `translate(${x * r * 0.55}px,${-y * r * 0.55}px)`;
    };
    pad.addEventListener("pointerdown", (e) => {
      pi = e.pointerId;
      pad.setPointerCapture(pi);
      mv2(e);
    });
    pad.addEventListener("pointermove", (e) => {
      if (e.pointerId === pi) mv2(e);
    });
    const pu = () => {
      pi = null;
      stick = { x: 0, y: 0 };
      kn.style.transform = "";
    };
    pad.addEventListener("pointerup", pu);
    pad.addEventListener("pointercancel", pu);
    const ab = $("#st-act");
    ab.addEventListener("pointerdown", () => {
      P2.hb = true;
      if (P2.foot) key3.add(" ");
    });
    for (const n3 of ["pointerup", "pointercancel", "pointerleave"]) ab.addEventListener(n3, () => {
      P2.hb = false;
      key3.delete(" ");
    });
  }

  // sim:sim-worker
  function sim_worker_default(self) {
    (() => {
      var N2 = 128;
      var M3 = 64;
      var G4 = N2 + 2 * M3;
      var HALF2 = N2 / 2;
      var AREA2 = 32;
      var AN2 = N2 / AREA2;
      var OY2 = HALF2 - 64;
      var sized3 = [];
      var onSize2 = (f22) => {
        sized3.push(f22);
        f22();
      };
      function setSize2(n3 = 128) {
        if (n3 === N2) return;
        N2 = n3;
        G4 = N2 + 2 * M3;
        HALF2 = N2 / 2;
        AN2 = N2 / AREA2;
        OY2 = HALF2 - 64;
        for (const f22 of sized3) f22();
      }
      var clamp2 = (v, a, b) => v < a ? a : v > b ? b : v;
      var lerp2 = (a, b, t3) => a + (b - a) * t3;
      var sstep2 = (a, b, v) => {
        const t3 = clamp2((v - a) / (b - a), 0, 1);
        return t3 * t3 * (3 - 2 * t3);
      };
      var DX2 = [0, 1, 0, -1];
      var DY2 = [1, 0, -1, 0];
      var inMap2 = (x, y) => x >= 0 && y >= 0 && x < N2 && y < N2;
      var idx2 = (x, y) => y * N2 + x;
      function rng2(seed) {
        let a = seed >>> 0;
        const f22 = () => {
          a |= 0;
          a = a + 1831565813 | 0;
          let t3 = Math.imul(a ^ a >>> 15, 1 | a);
          t3 = t3 + Math.imul(t3 ^ t3 >>> 7, 61 | t3) ^ t3;
          return ((t3 ^ t3 >>> 14) >>> 0) / 4294967296;
        };
        f22.r = (a2, b) => a2 + (b - a2) * f22();
        f22.i = (a2, b) => Math.floor(a2 + (b - a2 + 1) * f22());
        f22.pick = (arr) => arr[Math.floor(f22() * arr.length)];
        return f22;
      }
      function hash22(x, y, s = 0) {
        let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
        h = Math.imul(h ^ h >>> 13, 1274126177);
        return ((h ^ h >>> 16) >>> 0) / 4294967296;
      }
      function vnoise2(x, y, s = 0) {
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        return lerp2(lerp2(hash22(xi, yi, s), hash22(xi + 1, yi, s), u), lerp2(hash22(xi, yi + 1, s), hash22(xi + 1, yi + 1, s), u), v);
      }
      function fbm2(x, y, s = 0, o = 4) {
        let a = 0.5, r = 0, t3 = 0;
        for (let i = 0; i < o; i++) {
          r += a * vnoise2(x, y, s + i * 17);
          t3 += a;
          a *= 0.5;
          x = x * 2.03 + 11.3;
          y = y * 2.03 + 7.7;
        }
        return r / t3 * 2 - 1;
      }
      var SIZES2 = { 128: "Normal", 256: "Large", 384: "Huge" };
      var SEA3 = -3;
      function landFn2(gen3, n3) {
        const s = gen3.seed | 0, k = n3 / 128, oy = n3 / 2 - 64, W22 = lerp2(0.45, 1.55, gen3.water / 100), H = gen3.hills / 50, r = rng2(s * 131 + 7), dry = gen3.type === "desert", sea2 = { island: 1, islands: 1 }[gen3.type];
        const ph = r() * 6.28, ph2 = r() * 6.28, hillAt = [], lakes = [], isles = [];
        for (let i = 0; i < Math.round(3 * k * k); i++) hillAt.push([r() * n3, r() * n3, 9 + r() * 12, 3.5 + r() * 5]);
        if (dry) for (let i = 0; i < Math.round((2 + 2 * k * k) * W22); i++) lakes.push([i ? r() * n3 : 76, i ? r() * n3 : 64 + oy + (r() - 0.5) * 30, 5 + r() * 6 * W22]);
        if (gen3.type === "islands") for (let i = 0; i < Math.round(13 * k * k); i++) isles.push([r() * n3, r() * n3, (8 + r() * 13) * lerp2(1.35, 0.7, gen3.water / 100)]);
        if (gen3.type === "island") for (let i = 0; i < Math.round(3 * k * k); i++) {
          const a = r() * 6.28, d = n3 * (0.45 + r() * 0.04);
          isles.push([n3 / 2 + Math.cos(a) * d, n3 / 2 + Math.sin(a) * d, 3 + r() * 4 * k]);
        }
        const river = (y) => n3 * 0.62 + 13 * k * Math.sin(y * 0.042 / Math.sqrt(k) + ph) + 4 * Math.sin(y * 0.11 + ph2);
        const streams = [];
        if (gen3.type === "valley") for (let i = 0; i < Math.round(2 + 2 * k); i++) {
          const side2 = i % 2 ? 1 : -1, y = n3 * (0.12 + 0.76 * (i + 0.5) / Math.round(2 + 2 * k));
          if (side2 < 0 && Math.abs(y - n3 / 2) < 46) continue;
          streams.push({ side: side2, y, sl: (r() - 0.5) * 0.5, p: r() * 6 });
        }
        const line = (d, hw, bed, h) => Math.min(h, lerp2(bed, h, sstep2(hw, hw + 4.5, d)));
        const ponds = [];
        if (!dry && !sea2) for (let i = 0; i < Math.round((k * k - 0.6) * 1.6 * W22); i++) ponds.push([r() * n3, r() * n3, 4 + r() * r() * 11]);
        return (x, y) => {
          const ox = Math.max(0, -x, x - n3), oy2 = Math.max(0, -y, y - n3), out2 = Math.hypot(ox, oy2);
          let h = 0.62 + fbm2(x * 0.02, y * 0.02, s) * 1.1 + fbm2(x * 0.07, y * 0.07, s + 5) * 0.16;
          h = Math.max(h, 0.3 + h * 0.12);
          const ridge = 1 - Math.abs(fbm2(x * 0.024, y * 0.024, s + 9, 5)), peak = ridge * ridge;
          if (dry) h += Math.abs(Math.sin(x * 0.11 + y * 0.05 + fbm2(x * 0.02, y * 0.02, s + 33) * 5)) * 0.3;
          const start2 = 1 - sstep2(0, 12, Math.hypot(Math.max(0, 28 - x, x - 66), Math.max(0, 34 + oy - y, y - 94 - oy)));
          let up = 0;
          for (const [a, b, q, t3] of hillAt) {
            const d = ((x - a) ** 2 + (y - b) ** 2) / (q * q);
            if (d < 6) up += Math.exp(-d) * t3;
          }
          h += up * H * (0.55 + 0.6 * peak) + Math.max(0, fbm2(x * 0.03, y * 0.03, s + 60)) * 1.1 * Math.max(0, H - 0.6);
          const rim = (f22) => h += sstep2(6, 46, out2) * peak * 21 * f22;
          if (gen3.type === "delta") {
            rim(1 - sstep2(n3 * 0.74, n3 * 0.97, y));
            const hw = (4.2 + sstep2(n3 * 0.6, n3, y) * 6) * W22, rc2 = river(y);
            h = line(Math.abs(x - rc2), hw, -1.5, h);
            for (let i = 1; i <= Math.round(k) + (W22 > 1.2 ? 1 : 0); i++) {
              const y0 = n3 * (0.82 - i * 0.14), side2 = i % 2 ? 1 : -1, t3 = y - y0;
              if (t3 > -6 && (side2 > 0 || y0 > n3 * 0.5 + 34)) h = line(Math.abs(x - (river(Math.max(y, y0)) + side2 * Math.max(0, t3) * (0.5 + i * 0.12) + 3 * Math.sin(y * 0.09 + i))), 2.6 * W22 * sstep2(-6, 4, t3), -1.3, h);
            }
            h = lerp2(h, SEA3, sstep2(-5, 5, y - (n3 * 0.885 + 5 * Math.sin(x * 0.055 + 1) + 4 * fbm2(x * 0.05, 3, s))));
          } else if (gen3.type === "lake") {
            rim(1.15);
            h += sstep2(2, 42, out2) * 4;
            const cx = n3 * 0.64, cy = n3 * 0.47, a = Math.atan2(y - cy, x - cx), d = Math.hypot(x - cx, y - cy) / ((23 + 6 * fbm2(Math.cos(a) * 1.5 + 2, Math.sin(a) * 1.5, s)) * (0.4 + 0.6 * k) * Math.sqrt(W22));
            h = lerp2(-1.8, h, sstep2(0.78, 1.08, d));
            h = line(Math.abs(y - cy - 7 * Math.sin(x * 0.05 + ph)) + (x < cx ? 99 : 0), 1.5 * W22, -0.9, h);
          } else if (gen3.type === "valley") {
            h += sstep2(0.3, 0.5, Math.abs(x / n3 - 0.5)) * peak * 9 * H * (x < n3 / 2 ? sstep2(20, 40, Math.abs(y - n3 / 2)) : 1);
            h += sstep2(2, 46, ox) * peak * 21;
            const rc2 = river(y), hw = (5 + 1.4 * k) * W22;
            for (const t3 of streams) {
              const d = (x - rc2) * t3.side, yy = t3.y + d * t3.sl + 5 * Math.sin(d * 0.07 + t3.p);
              if (d > 0) h = line(Math.abs(y - yy), 1.6 * W22 * (1 - clamp2(d / (n3 * 0.7), 0, 0.5)), -0.95, h);
            }
            h = line(Math.abs(x - rc2), hw, -1.7, h);
          } else if (gen3.type === "coast") {
            rim(1 - sstep2(n3 * 0.5, n3 * 0.7, x));
            const c = n3 * lerp2(0.84, 0.7, gen3.water / 100) + 7 * Math.sin(y * 0.05 + ph) + 8 * fbm2(y * 0.03, 7, s), by = n3 * 0.5 + oy * 0.2, bx = c - 10 * Math.sqrt(k);
            const bay = Math.hypot((x - bx) / 1.15, y - by) / (15 * Math.sqrt(k) * Math.sqrt(W22)), mouth2 = Math.abs(y - by - 2) / (4.5 + k), head2 = Math.exp(-(((x - c - 3) / 9) ** 2)) * (Math.abs(y - by) < 34 ? 1 : 0);
            h += head2 * 1.2;
            h = lerp2(h, SEA3, sstep2(-5, 5, x - c - head2 * 7));
            h = lerp2(-2.2, h, sstep2(0.8, 1.15, bay));
            if (x > bx) h = lerp2(-2.2, h, sstep2(0.75, 1.5, mouth2));
          } else if (dry) {
            rim(0.8);
            for (const [a, b, q] of lakes) h = lerp2(-1.4, h, sstep2(0.75, 1.3, Math.hypot(x - a, y - b) / q + fbm2(x * 0.09, y * 0.09, s + 12) * 0.25));
          } else if (sea2) {
            const cx = n3 / 2, cy = n3 / 2, a = Math.atan2(y - cy, x - cx);
            let land22 = 0;
            if (gen3.type === "island") {
              land22 = 1 - sstep2(0.86, 1.06, Math.hypot(x - cx, y - cy) / (n3 * 0.4 * lerp2(1.12, 0.88, gen3.water / 100) + n3 * 0.07 * fbm2(Math.cos(a) * 1.4 * Math.sqrt(k) + 4, Math.sin(a) * 1.4 * Math.sqrt(k) + 4, s)));
              const lag = Math.hypot((x - n3 * 0.66) / 1.5, y - n3 * 0.64) / (10 * Math.sqrt(k) * W22);
              h = lerp2(-1.3, h, sstep2(0.6, 1.15, lag));
            } else land22 = 1 - sstep2(0.85, 1.1, Math.hypot((x - 46) / 1.05, (y - cy) / 1.35) / (25 * lerp2(1.15, 0.95, gen3.water / 100)) + fbm2(x * 0.05, y * 0.05, s + 14) * 0.2);
            for (const [p, q, e] of isles) {
              const d = Math.hypot(x - p, y - q);
              if (d < e * 1.6) land22 = Math.max(land22, 1 - sstep2(0.8, 1.15, d / e + fbm2(x * 0.07, y * 0.07, s + 14) * 0.35));
            }
            h = lerp2(SEA3, h, land22);
            const far2 = fbm2(x * 0.03, y * 0.03, s + 30);
            if (out2 > 14) h = Math.max(h, SEA3 + sstep2(14, 40, out2) * sstep2(0.02, 0.4, far2) * 11 * peak);
            if (x < -8) h = Math.max(h, lerp2(SEA3, 0.9 + 12 * peak * sstep2(-18, -55, x), sstep2(-8, -16, x)));
          }
          for (const [a, b, q] of ponds) {
            const d = Math.hypot(x - a, y - b);
            if (d < q * 1.7) h = Math.min(h, lerp2(-1.3, h, sstep2(0.75, 1.3, d / q + fbm2(x * 0.09, y * 0.09, s + 12) * 0.35)));
          }
          if (start2 > 0) h = lerp2(h, Math.max(h > 1.5 ? 1.5 - (h - 1.5) * 0.1 : h, 0.42 + fbm2(x * 0.05, y * 0.05, s + 21) * 0.12), start2);
          if (!sea2) {
            const way = (1 - sstep2(2.5, 13, Math.abs(y - n3 / 2 - 0.5))) * (1 - sstep2(30, 46, x));
            if (way > 0) h = lerp2(h, clamp2(h, 0.45, 0.75 + clamp2(x + 64, 0, 64) * 2e-3), way);
          }
          return out2 > 44 && h > 0.4 ? lerp2(h, 0.4, sstep2(44, 62, out2)) : h;
        };
      }
      function woods2(gen3, x, y, h) {
        const s = gen3.seed | 0, f22 = gen3.forest / 50;
        if (gen3.type === "desert") return h < 0.55 ? 0.35 * f22 : fbm2(x * 0.05, y * 0.05, s + 70) > 0.3 ? 0.1 * f22 : 8e-3;
        return (sstep2(-0.05, 0.45, fbm2(x * 0.06, y * 0.06, s + 70) + (f22 - 1) * 0.35) * 0.95 + 0.05 + (h > 2 ? 0.35 : 0)) * Math.min(1.15, f22 + 0.1);
      }
      var ores2 = (gen3, n3) => {
        const m = Math.round(11 * (n3 / 128) ** 1.6 * lerp2(0.3, 1.7, gen3.ore / 100) * (gen3.type === "desert" ? 1.4 : 1));
        return ["stone", "coal", "iron", ...Array.from({ length: m }, (_, i) => ["stone", "rare", "coal", "iron", "stone", "coal", "iron"][(i + (hash22(gen3.seed, 9) * 7 | 0)) % 7])];
      };
      var MAPS2 = {
        delta: { name: "River delta", text: "A wide river runs south to the sea. Flat, easy land on the west bank.", seed: 7 },
        island: { name: "Lone island", text: "Coast on every side and a long bridge to the mainland. Land is tight.", seed: 21 },
        lake: { name: "Highland lake", text: "A round lake ringed by mountains. Good views, steep edges.", seed: 43 }
      };
      var AMOUNT2 = { stone: 16e3, coal: 14e3, iron: 12e3, rare: 3600 };
      var near3 = [];
      var deposits2 = (map, gen3, size) => {
        if (near3[0] === map && near3[1] === gen3 && near3[2] === size) return near3[3];
        const key22 = gen3 ? size + JSON.stringify(gen3) : map;
        if (!deps2[key22]) deps2[key22] = findOres2(map, gen3, size);
        near3 = [map, gen3, size, deps2[key22]];
        return deps2[key22];
      };
      var findOres2 = (map, gen3, size) => {
        const hf = size / 2, oy = hf - 64, at22 = surface2(map, gen3, size), s = gen3 ? gen3.seed : MAPS2[map].seed, r = rng2(s * 977 + 5), L2 = [], flat = (x, y) => {
          let a = 9, b = -9;
          for (let v = -2; v <= 2; v += 2) for (let u = -2; u <= 2; u += 2) {
            const h = at22(Math.round(x + u), Math.round(y + v));
            a = Math.min(a, h);
            b = Math.max(b, h);
          }
          return a > 0.12 && b - a < 1.5;
        };
        const want = gen3 ? ores2(gen3, size) : ["stone", "coal", "iron", "stone", "rare", "coal", "iron", "stone", "coal", "rare", "iron", "stone", "coal", "iron", "rare"];
        want.forEach((k, n3) => {
          for (let i = 0; i < 300; i++) {
            const x = n3 < 3 ? r.i(35, 61) : r.i(5, size - 6), y = n3 < 3 ? r.i(35, 93) + oy : r.i(5, size - 6), far2 = n3 < 3 ? 13 : 11;
            if (Math.abs(y - hf) < 5 && x < 44 || n3 < 3 && Math.hypot(x - 46, y - hf) < 11 || n3 > 2 && x > 33 && x < 63 && y > 47 + oy && y < 82 + oy || !flat(x, y) || L2.some((d) => Math.hypot(d.x - x, d.y - y) < far2 - (i > 200 ? 3 : 0))) continue;
            const q = r.r(0.75, 1.35);
            L2.push({ k, x: x + 0.5, y: y + 0.5, r: +(3.4 * Math.sqrt(q)).toFixed(2), amt: Math.round(AMOUNT2[k] * q / 100) * 100 });
            break;
          }
        });
        return L2;
      };
      var deps2 = {};
      var wells2 = [];
      var findPools2 = (map, gen3, size) => {
        const at22 = surface2(map, gen3, size), s = gen3 ? gen3.seed : MAPS2[map].seed, r = rng2(s * 613 + 17), L2 = [], hf = size / 2, oy = hf - 64, many = (size / 128) ** 1.6, ore = gen3 ? gen3.ore / 50 : 1, dep = deposits2(map, gen3, size), dry = gen3?.type === "desert";
        const add2 = (k, n3, sea2, a, b, area) => {
          for (let q = 0; q < n3; q++) for (let i = 0; i < 260; i++) {
            const [x0, y0, x1, y1] = !q && area ? area : [7, 7, size - 8, size - 8], x = r.i(x0, x1), y = r.i(y0, y1), R32 = r.r(a, b), h = at22(x, y);
            if (sea2 ? Math.max(h, at22(x + 3, y), at22(x - 3, y), at22(x, y + 3), at22(x, y - 3)) > -0.9 : h < 0.15 || h > 3.5) continue;
            if (L2.some((d) => Math.hypot(d.x - x, d.y - y) < (d.k === k ? d.r + R32 + 2 : (d.r + R32) * 0.5)) || k === "oil" && !sea2 && dep.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + R32 * 0.7) || k === "oil" && !sea2 && Math.hypot(x - 46, y - hf) < 12) continue;
            L2.push({ k, x: x + 0.5, y: y + 0.5, r: +R32.toFixed(2), amt: Math.round(R32 * R32 * (k === "water" ? 13 : sea2 ? 620 : 150) / 50) * 50, ...sea2 ? { sea: 1 } : {} });
            break;
          }
        };
        add2("water", Math.round((dry ? 3 : 5) * many), 0, 7, 12.5, [34, 34 + oy, 62, 94 + oy]);
        add2("oil", Math.max(1, Math.round(3 * many * (0.3 + 0.7 * ore) * (dry ? 1.8 : 1))), 0, 4, 6.5, [24, 24 + oy, 74, 104 + oy]);
        add2("oil", Math.round(3 * many * (0.3 + 0.7 * ore)), 1, 5.5, 8.5);
        return L2;
      };
      var Q4 = G4 + 1;
      var surface2 = (map, gen3, n3) => gen3 ? landFn2(gen3, n3) : (x, y) => shape2(map, x, y, MAPS2[map].seed);
      var W2 = {
        map: "delta",
        get dep() {
          return deposits2(W2.map, W2.gen, N2);
        },
        get pools() {
          const g = W2.gen;
          if (wells2[0] !== W2.map || wells2[1] !== g || wells2[2] !== N2) wells2 = [W2.map, g, N2, findPools2(W2.map, g, N2)];
          return wells2[3];
        },
        quay: () => void 0,
        // height beside a stone canal bank, see net.js
        gen: null,
        // how the land was made (land.js); null: one of the first three maps, see shape()
        // H: heights of the tile corners, margin included. road, zone, tree, hwy, burnt, water, build: one value a tile.
        // bid: the building on it. own: districts. edge, over: worked out from the road network (net.js), partly covered
        // by a road, under a bridge. brim: partly covered by a building that stands at an angle. wire: under a power line in the air.
        rigs: 1,
        // goes up when an oil rig comes or goes
        ver: { terrain: 1, road: 1, zone: 1, tree: 1, own: 1 }
      };
      onSize2(() => {
        Q4 = G4 + 1;
        W2.H = new Float32Array(Q4 * Q4);
        for (const k of ["road", "zone", "tree", "hwy", "burnt", "water", "build", "edge", "over", "brim", "wire"]) W2[k] = new Uint8Array(N2 * N2);
        W2.bid = new Int32Array(N2 * N2);
        W2.own = new Uint8Array(AN2 * AN2);
      });
      var hi2 = (cx, cy) => (cy + M3) * Q4 + cx + M3;
      var corner3 = (cx, cy) => W2.H[hi2(cx, cy)];
      function shape2(map, x, y, s) {
        let h = 0.62 + fbm2(x * 0.02, y * 0.02, s) * 1.1 + fbm2(x * 0.07, y * 0.07, s + 5) * 0.16;
        h = Math.max(h, 0.3 + h * 0.12);
        const ox = Math.max(0, -x, x - N2), oy = Math.max(0, -y, y - N2), out2 = Math.hypot(ox, oy);
        const ridge = 1 - Math.abs(fbm2(x * 0.024, y * 0.024, s + 9, 5));
        const peak = ridge * ridge;
        if (map === "delta") {
          const rc2 = 80 + 13 * Math.sin(y * 0.042 + 0.6) + 4 * Math.sin(y * 0.11), hw = 4.2 + sstep2(80, 125, y) * 6;
          h += sstep2(6, 46, out2) * peak * 21 * (1 - sstep2(95, 125, y));
          h += Math.exp(-((x - 14) ** 2 + (y - 18) ** 2) / 210) * 6.5 * (0.6 + 0.5 * peak) + Math.exp(-((x - 116) ** 2 + (y - 40) ** 2) / 170) * 5 * (0.6 + 0.5 * peak);
          h = lerp2(-1.5, h, sstep2(hw, hw + 4.5, Math.abs(x - rc2)));
          const yc = 113 + 5 * Math.sin(x * 0.055 + 1) + 4 * fbm2(x * 0.05, 3, s);
          h = lerp2(h, -3, sstep2(-5, 5, y - yc));
        } else if (map === "island") {
          const a = Math.atan2(y - 64, x - 64), r = Math.hypot(x - 64, y - 64) / (51 + 9 * fbm2(Math.cos(a) * 1.4 + 4, Math.sin(a) * 1.4 + 4, s));
          h += Math.exp(-((x - 88) ** 2 + (y - 34) ** 2) / 190) * 9 * (0.5 + 0.6 * peak);
          const lag = Math.hypot((x - 84) / 1.5, y - 82) / 10;
          h = lerp2(-1.1, h, sstep2(0.6, 1.15, lag));
          h = lerp2(h, -3, sstep2(0.86, 1.06, r));
          const far2 = fbm2(x * 0.03, y * 0.03, s + 30);
          if (out2 > 14) h = Math.max(h, -3 + sstep2(14, 40, out2) * sstep2(0.02, 0.4, far2) * 11 * peak);
          if (x < -8) h = Math.max(h, lerp2(-3, 0.9 + 12 * peak * sstep2(-18, -55, x), sstep2(-8, -16, x)));
        } else {
          const a = Math.atan2(y - 60, x - 82), r = Math.hypot(x - 82, y - 60) / (23 + 6 * fbm2(Math.cos(a) * 1.5 + 2, Math.sin(a) * 1.5, s));
          h += sstep2(2, 42, out2) * (peak * 24 + 5);
          h += sstep2(0, 0.5, fbm2(x * 0.028, y * 0.028, s + 60)) * 4 * sstep2(1.6, 2.4, r) * sstep2(30, 60, Math.hypot(x - 45, y - 64));
          h = lerp2(-1.8, h, sstep2(0.78, 1.08, r));
        }
        if (x < 2 && map !== "island") h = lerp2(Math.min(h, 0.75 + (x + 64) * 2e-3), h, sstep2(2.5, 13, Math.abs(y - 64.5)) * sstep2(2, -8, x) + (1 - sstep2(2, -8, x)));
        return out2 > 44 && h > 0.4 ? lerp2(h, 0.4, sstep2(44, 62, out2)) : h;
      }
      function refreshTiles2(x0 = 0, y0 = 0, x1 = N2 - 1, y1 = N2 - 1) {
        for (let y = Math.max(0, y0); y <= Math.min(N2 - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(N2 - 1, x1); x++) {
          const a = corner3(x, y), b = corner3(x + 1, y), c = corner3(x, y + 1), d = corner3(x + 1, y + 1);
          const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d), i = idx2(x, y);
          W2.water[i] = mn < -0.06 && !W2.road[i] && W2.edge[i] !== 1 ? 1 : 0;
          W2.build[i] = mn > 0.06 && mx - mn < 0.62 ? 1 : 0;
        }
      }
      function generate2(map, gen3) {
        W2.map = map;
        W2.gen = gen3 || null;
        const s = gen3 ? gen3.seed : MAPS2[map].seed, at22 = surface2(map, W2.gen, N2);
        for (let j = 0; j < Q4; j++) for (let i = 0; i < Q4; i++) W2.H[j * Q4 + i] = at22(i - M3, j - M3);
        for (const k of ["road", "zone", "bid", "tree", "own", "hwy", "burnt", "edge", "over", "brim"]) W2[k].fill(0);
        refreshTiles2();
        for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
          const i = idx2(x, y);
          if (W2.water[i] || corner3(x, y) < 0.16) continue;
          const f22 = fbm2(x * 0.06, y * 0.06, s + 70), start2 = Math.hypot(x - 46, (y - HALF2) * 0.8);
          let d = sstep2(-0.05, 0.45, f22) * 0.95 + 0.05;
          if (gen3) d = woods2(gen3, x, y, corner3(x, y));
          else if (corner3(x, y) > 2) d += 0.35;
          if (start2 < 26) d *= 0.3;
          const r = hash22(x, y, s + 3);
          if (r < d) W2.tree[i] = 1 + (hash22(x, y, s + 4) < d ? 1 : 0) + (hash22(x, y, s + 5) < d * 0.8 ? 1 : 0);
        }
        W2.tree0 = gen3 ? W2.tree.slice() : null;
        for (let x = 0; x <= 40; x++) {
          const i = idx2(x, HALF2);
          W2.road[i] = 3;
          W2.hwy[i] = 1;
          W2.tree[i] = 0;
        }
        W2.own[(AN2 / 2 - 1) * AN2 + 1] = 1;
        W2.own[AN2 / 2 * AN2 + 1] = 1;
        for (const k in W2.ver) W2.ver[k]++;
      }
      var owned2 = (x, y) => inMap2(x, y) && W2.own[(y / AREA2 | 0) * AN2 + (x / AREA2 | 0)] === 1;
      function lotHeight2(x, y, w, d) {
        let m = -9;
        for (let j = y; j <= y + d; j++) for (let i = x; i <= x + w; i++) m = Math.max(m, corner3(i, j));
        return m + 0.035;
      }
      function nearWater2(x, y, w, d, r = 1) {
        for (let j = y - r; j < y + d + r; j++) for (let i = x - r; i < x + w + r; i++) if (inMap2(i, j) && W2.water[idx2(i, j)]) return true;
        return false;
      }
      var ROADS2 = [
        null,
        { id: 1, name: "Street", cost: 40, up: 0.35, cap: 650, sp: 1.15, hw: 0.3, tw: 0.5, f: 1, b: 1, med: 0, cls: 1, walk: 1, zone: 1, util: 1, text: "Two lanes with pavements. Pipes and wires run underneath." },
        { id: 2, name: "Avenue", cost: 110, up: 0.9, cap: 1900, sp: 1.6, hw: 0.38, tw: 0.5, f: 2, b: 2, med: 0.05, cls: 2, walk: 1, zone: 1, util: 1, trees: 1, lvl: 2, text: "Four lanes and a planted median. Carries three times the traffic of a street." },
        { id: 3, name: "Highway", cost: 260, up: 1.8, cap: 5200, sp: 2.6, hw: 0.44, tw: 0.5, f: 2, b: 2, med: 0.04, cls: 3, zone: 0, util: 1, lvl: 4, text: "Four fast lanes. Buildings cannot front onto it." },
        { id: 4, name: "One-way street", cost: 45, up: 0.4, cap: 1100, sp: 1.25, hw: 0.3, tw: 0.5, f: 2, b: 0, med: 0, cls: 1, walk: 1, zone: 1, util: 1, text: "Two lanes, one direction. In pairs they move far more than two-way streets. Upgrade it again to flip it." },
        { id: 5, name: "Six-lane boulevard", cost: 240, up: 1.9, cap: 4200, sp: 1.75, hw: 0.74, tw: 1, f: 3, b: 3, med: 0.1, cls: 2, walk: 1, zone: 1, util: 1, trees: 2, lvl: 4, text: "Six lanes under a double row of trees. Two tiles wide, for the busiest routes." },
        { id: 6, name: "Country road", cost: 18, up: 0.15, cap: 420, sp: 1.1, hw: 0.24, tw: 0.4, f: 1, b: 1, med: 0, cls: 0, zone: 1, util: 0, text: "Cheap and quick to lay, but with no pipes or wires. Upgrade it before a town grows along it." },
        { id: 7, name: "Six-lane highway", cost: 420, up: 2.8, cap: 8200, sp: 2.9, hw: 0.72, tw: 0.8, f: 3, b: 3, med: 0.06, cls: 3, zone: 0, util: 1, lvl: 5, text: "The biggest road there is, for cross-city traffic." },
        { id: 8, name: "Ramp", cost: 90, up: 0.7, cap: 1500, sp: 1.6, hw: 0.17, tw: 0.25, f: 1, b: 0, med: 0, cls: 2, zone: 0, util: 1, text: "One lane, one way. Links highways and flyovers to the streets below." },
        { id: 9, name: "One-way highway", cost: 210, up: 1.4, cap: 4100, sp: 2.8, hw: 0.4, tw: 0.48, f: 3, b: 0, med: 0, cls: 3, zone: 0, util: 1, lvl: 3, text: "Three fast lanes in one direction. Build two side by side, with ramps for exits." },
        { id: 10, name: "Roundabout", cost: 120, up: 0.9, cap: 1300, sp: 0.95, hw: 0.2, tw: 0.36, f: 1, b: 0, med: 0, cls: 2, walk: 1, zone: 0, util: 1, hide: 1, text: "" },
        { id: 11, name: "Large roundabout", cost: 170, up: 1.3, cap: 2400, sp: 1.1, hw: 0.3, tw: 0.46, f: 2, b: 0, med: 0, cls: 2, walk: 1, zone: 0, util: 1, hide: 1, text: "" },
        // railways: a network of their own (rail.js). gauge: half the distance between the rails; rmin: tightest curve.
        { id: 12, name: "Railway", rail: 1, tracks: 1, cost: 150, up: 0.9, cap: 0, sp: 3, hw: 0.26, tw: 0.4, f: 0, b: 0, med: 0, cls: 0, zone: 0, util: 0, hide: 1, gauge: 0.1, rmin: 3.5, text: "A single track. Trains pass each other at stations." },
        { id: 13, name: "Double track", rail: 1, tracks: 2, cost: 260, up: 1.5, cap: 0, sp: 3.4, hw: 0.5, tw: 0.66, f: 0, b: 0, med: 0, cls: 0, zone: 0, util: 0, hide: 1, gauge: 0.1, rmin: 4.5, lvl: 3, text: "Two tracks side by side: trains run both ways at once, at higher speed." }
      ];
      var WAYS2 = [
        null,
        { id: 1, name: "Stream", hw: 1.5, cost: 70, bed: -0.9, ship: 1, text: "A small river with sandy banks." },
        { id: 2, name: "River", hw: 3, cost: 160, bed: -1.3, ship: 2, text: "Wide enough for ferries and fishing boats." },
        { id: 3, name: "Great river", hw: 5.5, cost: 340, bed: -1.7, ship: 3, lvl: 3, text: "Deep and wide: cargo ships can sail up it." },
        { id: 4, name: "Canal", hw: 1, cost: 130, bed: -1, ship: 1, wall: 1, text: "Two tiles wide between stone quays. Homes along it gain value." },
        { id: 5, name: "Broad canal", hw: 1.75, cost: 220, bed: -1.1, ship: 2, wall: 1, text: "Stone quays, and room for ferries and fishing boats." },
        { id: 6, name: "Ship canal", hw: 3, cost: 420, bed: -1.5, ship: 3, wall: 1, lvl: 3, text: "Brings cargo ships deep into the city." }
      ];
      var LINES2 = [
        null,
        null,
        null,
        null,
        null,
        null,
        { id: 6, n: "Oil pipeline", m: "oil", cap: 900, u: "t", cost: 55, up: 0.6, text: "Joins wells and rigs to a refinery, tank, harbour or street. Piped wells give 10% more and need no trucks." }
      ];
      var ZONES2 = [
        null,
        { k: "R1", name: "Homes", den: "low density", cost: 8, text: "Houses and terraces. Quiet streets, few services needed." },
        { k: "R2", name: "Apartments", den: "high density", cost: 18, lvl: 4, text: "Blocks and towers. Needs good services to grow tall." },
        { k: "C1", name: "Shops", den: "low density", cost: 8, text: "Corner shops and small malls. Put them near homes." },
        { k: "C2", name: "Downtown", den: "high density", cost: 18, lvl: 5, text: "Department stores and hotels. Brings heavy traffic." },
        { k: "IN", name: "Industry", den: "factories", cost: 8, text: "Jobs and goods, but noisy and dirty. Keep it downwind." },
        { k: "OF", name: "Offices", den: "clean jobs", cost: 20, lvl: 5, text: "Clean, well-paid work for educated residents." }
      ];
      var S2 = {
        watertower: { c: "water", n: "Water tower", w: 1, d: 1, cost: 1800, up: 45, water: 220, t: "A quick start. Works anywhere." },
        pump: { c: "water", n: "Pumping station", w: 2, d: 2, cost: 5200, up: 130, water: 1100, shore: 1, t: "High output, but must stand on a shore." },
        sewage: { c: "water", n: "Sewage works", w: 3, d: 3, cost: 6500, up: 170, sewage: 1300, pol: [4, 0.35], t: "Treats waste water. Smells a little." },
        wind: { c: "power", n: "Wind turbine", w: 1, d: 1, cost: 2200, up: 40, power: 16, noise: [4, 0.3], windy: 1, t: "Clean. Makes more on high ground and by the sea." },
        coal: { c: "power", n: "Coal plant", w: 3, d: 3, cost: 9500, up: 360, power: 130, pol: [11, 0.95], noise: [6, 0.5], t: "Cheap bulk power with heavy smoke." },
        gas: { c: "power", n: "Gas plant", w: 2, d: 2, cost: 15e3, up: 420, power: 150, pol: [6, 0.45], noise: [5, 0.4], lvl: 4, t: "Compact, with half the smoke of coal." },
        solar: { c: "power", n: "Solar farm", w: 3, d: 3, cost: 17e3, up: 150, power: 75, lvl: 5, t: "Silent and clean, but hungry for land." },
        nuclear: { c: "power", n: "Nuclear plant", w: 4, d: 4, cost: 78e3, up: 1500, power: 780, lvl: 8, noise: [6, 0.3], t: "Enough for a metropolis." },
        landfill: { c: "waste", n: "Landfill", w: 3, d: 3, cost: 3800, up: 110, trash: 260, pol: [6, 0.6], t: "Cheap, ugly, and unpopular with neighbours." },
        incinerator: { c: "waste", n: "Incinerator", w: 2, d: 2, cost: 12e3, up: 300, trash: 620, power: 25, pol: [6, 0.42], lvl: 4, t: "Burns waste and returns some power." },
        recycle: { c: "waste", n: "Recycling centre", w: 2, d: 2, cost: 14500, up: 260, trash: 480, lvl: 5, t: "Clean handling of waste, with no smoke." },
        fire: { c: "safety", n: "Fire station", w: 2, d: 2, cost: 4200, up: 130, cov: ["fire", 26, 0.95], trucks: 2, t: "Sends two engines. Lowers fire risk along nearby roads." },
        firehq: { c: "safety", n: "Fire headquarters", w: 3, d: 3, cost: 16e3, up: 380, cov: ["fire", 50, 1], trucks: 5, lvl: 5, t: "Five engines and a helipad for a large district." },
        police: { c: "safety", n: "Police station", w: 2, d: 2, cost: 4600, up: 140, cov: ["police", 26, 0.95], lvl: 2, t: "Keeps crime down within reach by road." },
        policehq: { c: "safety", n: "Police headquarters", w: 3, d: 3, cost: 18e3, up: 420, cov: ["police", 50, 1], lvl: 5, t: "Covers a whole side of the city." },
        clinic: { c: "health", n: "Clinic", w: 2, d: 2, cost: 4800, up: 150, cov: ["health", 24, 0.85], cap: 2200, lvl: 2, t: "Everyday care for 2,200 residents." },
        hospital: { c: "health", n: "Hospital", w: 3, d: 3, cost: 24e3, up: 640, cov: ["health", 48, 1], cap: 14e3, lvl: 5, t: "Full care for 14,000 residents." },
        school: { c: "school", n: "Primary school", w: 2, d: 2, cost: 5200, up: 160, cov: ["edu1", 24, 1], cap: 1800, lvl: 2, t: "The first step: homes near a school reach higher levels." },
        high: { c: "school", n: "High school", w: 3, d: 3, cost: 13500, up: 340, cov: ["edu2", 34, 1], cap: 5e3, lvl: 4, t: "Skilled workers let industry and shops improve." },
        university: { c: "school", n: "University", w: 4, d: 4, cost: 42e3, up: 900, cov: ["edu3", 60, 1], cap: 18e3, lvl: 6, t: "Graduates fill offices and clean industry." },
        library: { c: "school", n: "Library", w: 2, d: 1, cost: 4e3, up: 90, park: [7, 0.35], cov: ["edu1", 12, 0.5], cap: 500, lvl: 3, t: "A small lift to learning and land value." },
        park1: { c: "parks", n: "Pocket park", w: 1, d: 1, cost: 500, up: 12, park: [5, 0.4], t: "Four trees, a fountain and a bench." },
        play: { c: "parks", n: "Playground", w: 1, d: 1, cost: 650, up: 14, park: [5, 0.45], t: "Slides and swings for families." },
        plaza: { c: "parks", n: "Paved plaza", w: 1, d: 1, cost: 800, up: 16, park: [5, 0.45], t: "Suits downtown blocks." },
        park2: { c: "parks", n: "Lake park", w: 2, d: 2, cost: 2600, up: 45, park: [8, 0.7], lvl: 2, t: "A pond, a bandstand and old trees." },
        sports: { c: "parks", n: "Sports ground", w: 2, d: 2, cost: 3400, up: 60, park: [9, 0.65], lvl: 3, t: "A floodlit pitch and two courts." },
        garden: { c: "parks", n: "Botanical garden", w: 3, d: 3, cost: 11e3, up: 160, park: [13, 0.95], lvl: 5, t: "Glasshouse and flower beds. Lifts a whole district." },
        bus: { c: "transit", n: "Bus depot", w: 2, d: 2, cost: 6e3, up: 220, cov: ["transit", 28, 0.7], lvl: 3, t: "Takes about a third of trips off nearby roads." },
        metro: { c: "transit", n: "Metro station", w: 1, d: 1, cost: 9e3, up: 260, cov: ["transit", 16, 1], lvl: 5, t: "Best in pairs: each station serves the streets around it." },
        station: { c: "transit", n: "Railway station", w: 4, d: 2, cost: 12e3, up: 240, cov: ["transit", 30, 0.95], stop: 1, jobs: 12, lvl: 3, t: "Trains stop here. It needs a street in front and a straight track along its back, and another station down the line." },
        airport: { c: "transit", n: "Airport", w: 7, d: 4, cost: 95e3, up: 1600, noise: [12, 0.8], tour: 900, lvl: 8, one: 1, t: "Planes, visitors and noise. Boosts shops and offices." },
        quarry: { c: "trade", n: "Quarry", w: 3, d: 3, cost: 7500, up: 190, ore: ["stone"], make: ["stone", 0], jobs: 35, noise: [6, 0.4], pol: [5, 0.2], t: "Digs stone out of a stone deposit. The deposit runs out one day." },
        mine: { c: "trade", n: "Mine", w: 3, d: 3, cost: 11e3, up: 260, ore: ["coal", "iron", "rare"], make: ["coal", 0], jobs: 60, noise: [6, 0.35], pol: [7, 0.35], lvl: 2, t: "Brings up whatever lies below: coal, iron or rare metals." },
        forestry: { c: "trade", n: "Forestry camp", w: 2, d: 2, cost: 4200, up: 90, wood: 1, make: ["timber", 62], jobs: 14, t: "Cuts and replants the woods around it. More trees within 8 tiles, more timber." },
        farm: { c: "trade", n: "Farm", w: 4, d: 3, cost: 5200, up: 110, crop: 1, make: ["crops", 78], jobs: 16, t: "Busiest from spring to the autumn harvest. Smoke in the air spoils the crop." },
        depot: { c: "trade", n: "Trade depot", w: 3, d: 2, cost: 8e3, up: 120, jobs: 20, noise: [4, 0.25], lvl: 2, t: "Sells at full market price instead of 70%, stores more, and brings contracts from other towns." },
        gridlink: { c: "trade", n: "Power exchange", w: 2, d: 2, cost: 7500, up: 60, lvl: 3, t: "Sells up to 300 MW of spare power to the neighbours, and buys some when you run short." },
        waterlink: { c: "trade", n: "Water main", w: 2, d: 1, cost: 5500, up: 50, lvl: 3, t: "Pipes up to 1,500 kL of spare water to dry towns down the road." },
        furniture: { c: "trade", n: "Furniture works", w: 3, d: 2, cost: 14e3, up: 320, use: { timber: 60 }, make: ["furniture", 44], jobs: 55, noise: [4, 0.25], lvl: 3, t: "Turns timber into furniture worth far more." },
        foodworks: { c: "trade", n: "Food works", w: 3, d: 3, cost: 14e3, up: 300, use: { crops: 75 }, alt: { crops: "fish" }, make: ["food", 54], jobs: 60, noise: [4, 0.2], lvl: 3, t: "Turns crops or fish into packed food." },
        steel: { c: "trade", n: "Steelworks", w: 4, d: 3, cost: 36e3, up: 780, use: { iron: 80, coal: 50 }, make: ["steel", 78], jobs: 140, pol: [10, 0.8], noise: [7, 0.5], lvl: 5, t: "Iron and coal in, steel out. Pays well and smokes a lot." },
        freight: { c: "trade", n: "Freight terminal", w: 4, d: 2, cost: 16e3, up: 300, stop: 2, jobs: 30, noise: [4, 0.3], lvl: 4, t: "Loads goods onto trains: more room to store them and better prices, like a small harbour. Needs a street in front, a straight track behind, and the track must run on to the edge of the map." },
        oilwell: { c: "trade", n: "Oil well", w: 1, d: 1, cost: 6500, up: 110, pool: "oil", make: ["oil", 46], jobs: 8, noise: [3, 0.25], pol: [3, 0.14], lvl: 2, t: "A nodding pump over an oil field. The field runs dry one day." },
        oilrig: { c: "trade", n: "Oil rig", w: 3, d: 3, rig: 1, cost: 72e3, up: 1250, pool: "oil", make: ["oil", 360], jobs: 60, lvl: 6, t: "Drills under the sea. Its oil comes ashore by pipeline, or by tanker if you have a cargo harbour." },
        refinery: { c: "trade", n: "Refinery", w: 4, d: 3, cost: 34e3, up: 640, use: { oil: 150 }, make: ["fuel", 115], jobs: 90, pol: [9, 0.7], noise: [6, 0.4], lvl: 4, t: "Turns oil into fuel. Smokes day and night." },
        plastics: { c: "trade", n: "Plastics plant", w: 3, d: 3, cost: 24e3, up: 380, use: { oil: 65 }, make: ["plastics", 42], jobs: 75, pol: [6, 0.4], noise: [4, 0.25], lvl: 5, t: "Turns oil into plastics, worth four times as much." },
        oiltank: { c: "trade", n: "Oil tanks", w: 2, d: 2, cost: 5200, up: 40, store: 5e3, lvl: 3, t: "Room for 5,000 t of oil, fuel and plastics, to sell when prices are high." },
        oilcave: { c: "trade", n: "Underground oil store", w: 2, d: 2, cost: 15e3, up: 70, store: 25e3, lvl: 5, t: "Salt caverns with room for 25,000 t of oil, fuel and plastics. Hardly seen from above." },
        hotel: { c: "trade", n: "Grand hotel", w: 2, d: 2, cost: 18e3, up: 240, tour: 140, beds: 1, jobs: 45, lvl: 5, t: "Visitors stay longer and spend 12% more. Up to four hotels help." },
        datacentre: { c: "trade", n: "Data centre", w: 3, d: 3, cost: 48e3, up: 700, earn: 2700, draw: 60, wash: 320, jobs: 30, lvl: 6, t: "Rents out computing to the world. Uses 60 MW and wants an educated city." },
        convention: { c: "trade", n: "Convention centre", w: 4, d: 3, cost: 52e3, up: 620, tour: 450, park: [8, 0.3], jobs: 40, lvl: 6, one: 1, t: "Fairs and congresses every few months. A pleasant, safe city draws bigger ones." },
        electronics: { c: "trade", n: "Electronics plant", w: 3, d: 3, cost: 6e4, up: 900, use: { rare: 22, steel: 10 }, late: 1, make: ["electronics", 27], jobs: 150, lvl: 7, t: "Rare metals and steel become the most valuable goods of all." },
        // dock: the biggest ship it takes (see SHIP in nav.js); sea: needs a way to the open sea. Its back faces the water.
        ferry: { c: "port", n: "Ferry stop", w: 2, d: 1, cost: 7e3, up: 170, dock: 2, cov: ["transit", 18, 0.8], lvl: 2, t: "Boats sail between stops that share the same water, so people can cross without a road. Build at least two." },
        fishery: { c: "port", n: "Fishing harbour", w: 3, d: 2, cost: 9e3, up: 150, dock: 1, make: ["fish", 85], jobs: 32, noise: [4, 0.2], pol: [3, 0.12], t: "Sells its catch, or sends it to a food works. Too many boats and the fish run out." },
        marina: { c: "port", n: "Marina", w: 3, d: 2, cost: 15e3, up: 190, dock: 1, park: [10, 0.7], tour: 170, jobs: 12, lvl: 4, t: "Moorings for sailing boats. Visitors and neighbours love it." },
        harbour: { c: "port", n: "Cargo harbour", w: 5, d: 3, cost: 38e3, up: 560, dock: 3, sea: 1, jobs: 95, noise: [7, 0.45], pol: [5, 0.25], lvl: 3, t: "Ships pay 15% more than trucks and take far bigger loads. They bring in what your works lack at a lower price, and take trucks off the highway." },
        cruise: { c: "port", n: "Cruise terminal", w: 5, d: 2, cost: 72e3, up: 950, dock: 3, sea: 1, tour: 1100, jobs: 60, noise: [5, 0.2], lvl: 6, t: "White ships full of visitors. They spend more in a clean, safe and pretty city." },
        cityhall: { c: "marks", n: "City hall", w: 3, d: 3, cost: 12e3, up: 120, park: [14, 0.6], lvl: 3, one: 1, happy: 3, t: "Civic pride. Unlocks city policies." },
        wheel: { c: "marks", n: "Ferris wheel", w: 2, d: 2, cost: 16e3, up: 140, park: [12, 0.8], tour: 180, lvl: 4, one: 1, t: "A slow turn above the rooftops. Lovely at night." },
        museum: { c: "marks", n: "Modern museum", w: 3, d: 3, cost: 26e3, up: 260, park: [14, 0.85], tour: 320, lvl: 6, one: 1, t: "Odd angles, famous visitors." },
        stadium: { c: "marks", n: "Stadium", w: 4, d: 4, cost: 48e3, up: 480, park: [16, 0.8], noise: [6, 0.4], tour: 600, lvl: 7, one: 1, t: "Match days fill the shops." },
        spire: { c: "marks", n: "Lookout spire", w: 2, d: 2, cost: 6e4, up: 350, park: [18, 1], tour: 700, lvl: 8, one: 1, t: "A sky deck over the whole region." },
        arcology: { c: "marks", n: "Garden arcology", w: 4, d: 4, cost: 24e4, up: 900, park: [20, 1], lvl: 10, one: 1, home: 5e3, happy: 5, t: "Five thousand people in one green tower. The final project." }
      };
      var LEVELS2 = [
        // population, title, cash reward
        [0, "Settlement", 0],
        [120, "Hamlet", 6e3],
        [400, "Village", 9e3],
        [1e3, "Small town", 14e3],
        [2400, "Town", 22e3],
        [5e3, "Large town", 32e3],
        [9e3, "City", 48e3],
        [16e3, "Big city", 7e4],
        [28e3, "Metropolis", 11e4],
        [45e3, "Megacity", 18e4]
      ];
      var POLICIES2 = {
        smoke: { n: "Smoke alarms", t: "Halves fire risk.", per: 0.05 },
        recycle: { n: "Kerbside recycling", t: "A quarter less garbage.", per: 0.07 },
        transit: { n: "Free transit", t: "A third more trips by bus and metro.", per: 0.12 },
        watch: { n: "Neighbourhood watch", t: "Less crime where police are thin.", per: 0.05 },
        green: { n: "Clean air rules", t: "Industry pollutes 35% less and pays 10% less tax.", per: 0.04 },
        shops: { n: "Late opening", t: "Shops earn 12% more; nights are noisier.", per: 0.03 }
      };
      var GOODS2 = {
        stone: { n: "Stone", u: "t", p: 6, dig: 115, m: 900 },
        coal: { n: "Coal", u: "t", p: 9, dig: 100, m: 900 },
        iron: { n: "Iron ore", u: "t", p: 12, dig: 85, m: 800 },
        rare: { n: "Rare metals", u: "t", p: 55, dig: 23, m: 160 },
        timber: { n: "Timber", u: "t", p: 8, m: 600 },
        crops: { n: "Crops", u: "t", p: 7, m: 900 },
        fish: { n: "Fish", u: "t", p: 10, m: 520 },
        furniture: { n: "Furniture", u: "t", p: 30, m: 320 },
        food: { n: "Packed food", u: "t", p: 24, m: 420 },
        steel: { n: "Steel", u: "t", p: 44, m: 480 },
        electronics: { n: "Electronics", u: "t", p: 150, m: 180 },
        goods: { n: "Everyday goods", u: "t", p: 14, m: 9e3 },
        oil: { n: "Oil", u: "t", p: 13, m: 900 },
        fuel: { n: "Fuel", u: "t", p: 34, m: 420 },
        plastics: { n: "Plastics", u: "t", p: 52, m: 240 },
        power: { n: "Electricity", u: "MW", p: 5.6, m: 1300 },
        water: { n: "Water", u: "kL", p: 0.25, m: 8e3 }
      };
      var MARKET2 = (g) => GOODS2[g].m;
      var TOWNS2 = ["Port Harrow", "Eastmere", "Kestrel Bay", "Stonebridge", "Aldham"];
      var len2 = (l) => Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
      function plugs2(s, m) {
        const c = S2[s];
        if (!c) return false;
        if (m === "power") return !!(c.power || c.hub || s === "gridlink");
        if (m === "water") return !!(c.water || c.tank || s === "waterlink");
        if (m === "sewer") return !!c.sewage;
        return !!(c.pool === "oil" || c.store || c.use?.oil || c.burn || s === "harbour" || s === "depot");
      }
      var carries2 = (m) => (s) => s.k === 0 && (m === "oil" || ROADS2[s.t].util);
      function joint2(x, y, m) {
        const b = at4(x, y);
        if (b?.s && plugs2(b.s, m)) return { b };
        if (m === "power") return {};
        const n3 = nearest2(x, y, 1.1, carries2(m));
        return n3 && n3.d < ROADS2[n3.seg.t].tw + 0.15 ? { s: n3.seg } : {};
      }
      var spot2 = (x, y) => "p" + Math.round(x * 50) + "," + Math.round(y * 50);
      var nodeOf = (x, y, m) => {
        const j = joint2(x, y, m);
        return j.b ? "b" + j.b.id : j.s ? "r" + (m === "oil" ? j.s.cm : j.s.um) : spot2(x, y);
      };
      function links2(m) {
        const E2 = [], hubs = /* @__PURE__ */ new Set();
        for (const l of net2.li) if (LINES2[l.t].m === m) {
          const a = nodeOf(l.x0, l.y0, m), b = nodeOf(l.x1, l.y1, m);
          for (const k of [a, b]) if (k[0] === "b") hubs.add(+k.slice(1));
          if (a !== b) E2.push({ a, b, cap: LINES2[l.t].cap, id: l.id });
        }
        for (const id of hubs) {
          const b = C22.b.get(id), r = m === "oil" ? b.net : b.un;
          if (r) E2.push({ a: "b" + id, b: "r" + r, cap: live3(b) ? S2[b.s].hub || 1e9 : 0, id: 0 });
        }
        return { E: E2, hubs };
      }
      function groups2(E2) {
        const up = /* @__PURE__ */ new Map(), top2 = (a) => {
          while (up.get(a) !== a) a = up.get(a);
          return a;
        };
        for (const e of E2) {
          for (const k of [e.a, e.b]) if (!up.has(k)) up.set(k, k);
          up.set(top2(e.a), top2(e.b));
        }
        const o = /* @__PURE__ */ new Map();
        for (const k of up.keys()) o.set(k, top2(k));
        return o;
      }
      function wireTiles2() {
        W2.wire.fill(0);
        for (const l of net2.li) if (LINES2[l.t].air) {
          const L2 = len2(l), n3 = Math.ceil(L2 * 2);
          for (let i = 0; i <= n3; i++) {
            const x = l.x0 + (l.x1 - l.x0) * i / n3, y = l.y0 + (l.y1 - l.y0) * i / n3;
            for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) if (inMap2(Math.floor(x + a), Math.floor(y + b))) W2.wire[idx2(Math.floor(x + a), Math.floor(y + b))] = 1;
          }
        }
      }
      var net2 = { n: /* @__PURE__ */ new Map(), s: /* @__PURE__ */ new Map(), rb: [], cn: [], li: [], rn: /* @__PURE__ */ new Map(), rs: /* @__PURE__ */ new Map(), nid: 1, ver: 1 };
      var OVERWATER2 = 0.45;
      var LIFT2 = 0.035;
      var PI4 = Math.PI;
      var CELL3 = 4;
      var CW3;
      var hash5;
      onSize2(() => {
        CW3 = G4 / CELL3;
        hash5 = Array.from({ length: CW3 * CW3 }, () => []);
      });
      var list3 = [];
      function land2(u, v) {
        const fx = clamp2(u + M3, 0, G4 - 1e-3), fy = clamp2(v + M3, 0, G4 - 1e-3), x = fx | 0, y = fy | 0, a = fx - x, b = fy - y, H = W2.H, q = G4 + 1, i = y * q + x;
        return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + q] * (1 - a) + H[i + q + 1] * a) * b;
      }
      function softLand2(u, v, r = 1.3) {
        const at22 = net2.cn.length ? (a, b) => quay2(a, b) ?? land2(a, b) : land2;
        let s = at22(u, v) * 2, n3 = 2;
        for (let k = 0; k < 8; k++) {
          s += at22(u + Math.cos(k * PI4 / 4) * r, v + Math.sin(k * PI4 / 4) * r);
          n3++;
        }
        return s / n3;
      }
      var BED2 = 0.75;
      function wayShape2(c) {
        if (!c.g) {
          c.g = curveTable2({ x: c.x0, y: c.y0 }, { x: c.cx, y: c.cy }, { x: c.x1, y: c.y1 });
          c.box = [Math.min(...c.g.X), Math.min(...c.g.Y), Math.max(...c.g.X), Math.max(...c.g.Y)];
        }
        return c.g;
      }
      function channel2(u, v, most = 3, ok) {
        let f22 = 1e9, way = null;
        for (const c of net2.cn) {
          if (ok && !ok(c)) continue;
          const g = wayShape2(c), r = WAYS2[c.t].hw + most, b = c.box;
          if (u < b[0] - r || v < b[1] - r || u > b[2] + r || v > b[3] + r) continue;
          const d = project2(g, u, v).d - WAYS2[c.t].hw;
          if (d < f22) {
            f22 = d;
            way = c;
          }
        }
        return f22 > most ? null : { f: f22, way };
      }
      var walled2 = (c) => WAYS2[c.t].wall;
      var bankV2 = "";
      var bankM2 = /* @__PURE__ */ new Map();
      function bankCorner2(x, y) {
        const v = net2.ver + "," + W2.ver.terrain;
        if (v !== bankV2) {
          bankV2 = v;
          bankM2.clear();
        }
        const i = hi2(x, y), at22 = channel2(x, y, BED2, walled2);
        if (!at22 || at22.f >= BED2) return W2.H[i];
        if (bankM2.has(i)) return bankM2.get(i);
        let s = 0, w = 0, wet22 = 0;
        for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
          const h2 = W2.H[hi2(clamp2(x + a, -M3, N2 + M3), clamp2(y + b, -M3, N2 + M3))];
          if ((channel2(x + a, y + b, BED2, walled2)?.f ?? 9) < BED2) continue;
          const q = 1 / (a * a + b * b) ** 2;
          if (h2 < 0.05) {
            wet22 += q;
            continue;
          }
          s += h2 * q;
          w += q;
        }
        let h = w > wet22 ? s / w : W2.H[i];
        for (const r of around2(x, y, 1.6)) if (r.k === 0) {
          const p = project2(r.g, x, y);
          if (p.d < ROADS2[r.t].tw + 1.1) h = Math.min(h, high2(r, p.s) - LIFT2);
        }
        bankM2.set(i, h);
        return h;
      }
      function quay2(u, v) {
        const c = channel2(u, v, 2.2, walled2);
        if (!c || c.f < 0) return void 0;
        const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y;
        return (bankCorner2(x, y) * (1 - a) + bankCorner2(x + 1, y) * a) * (1 - b) + (bankCorner2(x, y + 1) * (1 - a) + bankCorner2(x + 1, y + 1) * a) * b;
      }
      W2.quay = (u, v) => net2.cn.length ? quay2(u, v) : void 0;
      var bez2 = (p, a, c, b, t3) => {
        const s = 1 - t3;
        p[0] = s * s * a.x + 2 * s * t3 * c.x + t3 * t3 * b.x;
        p[1] = s * s * a.y + 2 * s * t3 * c.y + t3 * t3 * b.y;
        return p;
      };
      function curveTable2(a, c, b) {
        const rough = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y), q = 48, T2 = [0], p = [0, 0], o = [a.x, a.y];
        for (let i = 1; i <= q; i++) {
          bez2(p, a, c, b, i / q);
          T2.push(T2[i - 1] + Math.hypot(p[0] - o[0], p[1] - o[1]));
          o[0] = p[0];
          o[1] = p[1];
        }
        const L2 = Math.max(1e-4, T2[q]), chord = Math.hypot(b.x - a.x, b.y - a.y), straight = rough - chord < 1e-3 * Math.max(1, chord), m = straight ? 1 : Math.max(6, Math.ceil(L2 * 4));
        const g = { L: L2, m, straight, X: new Float32Array(m + 1), Y: new Float32Array(m + 1), TX: new Float32Array(m + 1), TY: new Float32Array(m + 1) };
        let j = 0;
        for (let i = 0; i <= m; i++) {
          const d = L2 * i / m;
          while (j < q - 1 && T2[j + 1] < d) j++;
          const t3 = straight ? i / m : i === m ? 1 : (j + (d - T2[j]) / Math.max(1e-6, T2[j + 1] - T2[j])) / q;
          bez2(p, a, c, b, t3);
          g.X[i] = p[0];
          g.Y[i] = p[1];
          let dx = (1 - t3) * (c.x - a.x) + t3 * (b.x - c.x), dy = (1 - t3) * (c.y - a.y) + t3 * (b.y - c.y), l = Math.hypot(dx, dy);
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
      function along2(g, d, o = {}) {
        const f22 = clamp2(d / g.L, 0, 1) * g.m, i = Math.min(g.m - 1, f22 | 0), t3 = f22 - i;
        o.x = g.X[i] + (g.X[i + 1] - g.X[i]) * t3;
        o.y = g.Y[i] + (g.Y[i + 1] - g.Y[i]) * t3;
        const a = g.TX[i] + (g.TX[i + 1] - g.TX[i]) * t3, b = g.TY[i] + (g.TY[i + 1] - g.TY[i]) * t3, l = Math.hypot(a, b) || 1;
        o.tx = a / l;
        o.ty = b / l;
        return o;
      }
      function high2(s, d) {
        const L2 = s.g.L, t3 = clamp2(d / L2, 0, 1), t22 = t3 * t3, t32 = t22 * t3;
        return (2 * t32 - 3 * t22 + 1) * s.ha + (t32 - 2 * t22 + t3) * L2 * s.ma + (-2 * t32 + 3 * t22) * s.hb + (t32 - t22) * L2 * s.mb;
      }
      var pointAt2 = (s, d, o = {}) => {
        along2(s.g, d, o);
        o.h = high2(s, d);
        return o;
      };
      function project2(g, u, v) {
        let bd = 1e9, bs = 0, side2 = 1;
        for (let i = 0; i < g.m; i++) {
          const ax = g.X[i], ay = g.Y[i], dx = g.X[i + 1] - ax, dy = g.Y[i + 1] - ay, l = dx * dx + dy * dy || 1e-9, t3 = clamp2(((u - ax) * dx + (v - ay) * dy) / l, 0, 1), ex = u - ax - dx * t3, ey = v - ay - dy * t3, d = ex * ex + ey * ey;
          if (d < bd) {
            bd = d;
            bs = (i + t3) / g.m * g.L;
            side2 = ex * -dy + ey * dx >= 0 ? 1 : -1;
          }
        }
        return { d: Math.sqrt(bd), s: bs, side: side2 };
      }
      var cellOf3 = (v) => clamp2((v + M3) / CELL3 | 0, 0, CW3 - 1);
      function around2(u, v, r = 0) {
        const out2 = /* @__PURE__ */ new Set();
        for (let y = cellOf3(v - r); y <= cellOf3(v + r); y++) for (let x = cellOf3(u - r); x <= cellOf3(u + r); x++) for (const s of hash5[y * CW3 + x]) out2.add(s);
        return out2;
      }
      function nearest2(u, v, max, ok) {
        let b = null;
        for (const s of around2(u, v, max + 1)) {
          if (ok && !ok(s)) continue;
          const p = project2(s.g, u, v);
          if (p.d <= max && (!b || p.d < b.d)) b = { ...p, seg: s };
        }
        return b;
      }
      function clearNet2() {
        net2.n.clear();
        net2.s.clear();
        net2.rb = [];
        net2.cn = [];
        net2.li = [];
        net2.rn = /* @__PURE__ */ new Map();
        net2.rs = /* @__PURE__ */ new Map();
        net2.nid = 1;
      }
      function addNode2(x, y, h, more) {
        const n3 = { id: net2.nid++, x, y, h, ...more };
        net2.n.set(n3.id, n3);
        return n3;
      }
      function addSeg2(a, b, cx, cy, t3, k = 0, more) {
        const s = { id: net2.nid++, a: a.id, b: b.id, cx, cy, t: t3, k, ld: [0, 0], ...more };
        net2.s.set(s.id, s);
        return s;
      }
      var mid4 = (p, q, t3) => ({ x: lerp2(p.x, q.x, t3), y: lerp2(p.y, q.y, t3) });
      function param2(a, c, b, g, d) {
        const p = along2(g, d);
        if (g.straight) return clamp2(d / g.L, 0, 1);
        let lo = 0, up = 1, q = [0, 0], best = 0.5, bd = 1e9;
        for (let i = 0; i <= 64; i++) {
          bez2(q, a, c, b, i / 64);
          const e2 = Math.hypot(q[0] - p.x, q[1] - p.y);
          if (e2 < bd) {
            bd = e2;
            best = i / 64;
          }
        }
        lo = best - 1 / 64;
        up = best + 1 / 64;
        const e = (t3) => {
          bez2(q, a, c, b, t3);
          return Math.hypot(q[0] - p.x, q[1] - p.y);
        };
        for (let i = 0; i < 18; i++) {
          const m1 = lo + (up - lo) / 3, m2 = up - (up - lo) / 3;
          if (e(m1) < e(m2)) up = m2;
          else lo = m1;
        }
        return clamp2((lo + up) / 2, 0, 1);
      }
      function splitSeg2(s, d, h) {
        const a = net2.n.get(s.a), b = net2.n.get(s.b), c = { x: s.cx, y: s.cy }, t3 = param2(a, c, b, shapeOf2(s), d), p = mid4(a, c, t3), q = mid4(c, b, t3), m = mid4(p, q, t3), y = h ?? (s.ha === void 0 ? lerp2(a.h, b.h, t3) : high2(s, d));
        const n3 = addNode2(m.x, m.y, y), more = { hwy: s.hwy, ring: s.ring, nm: s.nm, ld: s.ld.slice() };
        net2.s.delete(s.id);
        const s1 = addSeg2(a, n3, p.x, p.y, s.t, s.k, more), s2 = addSeg2(n3, b, q.x, q.y, s.t, s.k, { ...more, ld: s.ld.slice() });
        for (const z of [s1, s2]) {
          shapeOf2(z);
        }
        s1.ha = a.h;
        s1.hb = s2.ha = n3.h;
        s2.hb = b.h;
        s1.ma = s1.mb = s2.ma = s2.mb = 0;
        return n3;
      }
      function shapeOf2(s) {
        const a = net2.n.get(s.a), b = net2.n.get(s.b), key22 = `${a.x},${a.y},${s.cx},${s.cy},${b.x},${b.y}`;
        if (s.key !== key22) {
          s.key = key22;
          s.g = curveTable2(a, { x: s.cx, y: s.cy }, b);
        }
        return s.g;
      }
      var turnTo3 = (a, b) => {
        let d = b - a;
        while (d > PI4) d -= 2 * PI4;
        while (d < -PI4) d += 2 * PI4;
        return d;
      };
      var pA2 = {};
      var pB2 = {};
      var beyond3 = (p) => net2.n.get(p.end ? p.s.a : p.s.b);
      var reach2 = (p) => beyond3(p).arms.length < 3 ? Math.max(p.s.g.L - 0.15, p.s.g.L * 0.85) : p.s.g.L * 0.85;
      function apart2(p, r, flat = true) {
        const A2 = p.s.g, B = r.s.g, m = Math.min(reach2(p), reach2(r)), need = p.T.tw + r.T.tw + 0.02;
        let t3 = 0.3;
        for (; t3 < m; t3 += 0.12) {
          along2(A2, p.end ? A2.L - t3 : t3, pA2);
          along2(B, r.end ? B.L - t3 : t3, pB2);
          if (Math.hypot(pA2.x - pB2.x, pA2.y - pB2.y) >= need) break;
          if (flat && Math.abs(high2(p.s, p.end ? A2.L - t3 : t3) - high2(r.s, r.end ? B.L - t3 : t3)) > 0.3) break;
        }
        return Math.min(t3, m);
      }
      var leads2 = (p, q) => p.main !== q.main ? p.main : p.s.id < q.s.id;
      function leaves2(p, r, side2, most) {
        if (!leads2(r, p)) return 0;
        const A2 = p.s.g, B = r.s.g, o = p.T.tw * side2;
        for (let t3 = 0.06; t3 < most; t3 += 0.06) {
          along2(A2, p.end ? A2.L - t3 : t3, pA2);
          const k = p.end ? -1 : 1, x = pA2.x - pA2.ty * k * o, y = pA2.y + pA2.tx * k * o, q = project2(B, x, y);
          along2(B, q.s, pB2);
          if (((y - pB2.y) * pB2.tx - (x - pB2.x) * pB2.ty) * (r.end ? -1 : 1) * side2 >= r.T.tw) return t3;
        }
        return most;
      }
      function derive2() {
        hash5 = Array.from({ length: CW3 * CW3 }, () => []);
        list3 = [...net2.s.values()];
        for (const n3 of net2.n.values()) n3.arms = [];
        let i = 0;
        for (const s of list3) {
          s.i = i++;
          const g = shapeOf2(s), a = net2.n.get(s.a), b = net2.n.get(s.b), T2 = ROADS2[s.t];
          s.grid = onGrid2(s);
          s.ha = a.h;
          s.hb = b.h;
          a.arms.push({ s, end: 0, dx: g.TX[0], dy: g.TY[0], ang: Math.atan2(g.TY[0], g.TX[0]), T: T2 });
          b.arms.push({ s, end: 1, dx: -g.TX[g.m], dy: -g.TY[g.m], ang: Math.atan2(-g.TY[g.m], -g.TX[g.m]), T: T2 });
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (let q = 0; q <= g.m; q++) {
            x0 = Math.min(x0, g.X[q]);
            x1 = Math.max(x1, g.X[q]);
            y0 = Math.min(y0, g.Y[q]);
            y1 = Math.max(y1, g.Y[q]);
          }
          for (let y = cellOf3(y0 - T2.tw); y <= cellOf3(y1 + T2.tw); y++) for (let x = cellOf3(x0 - T2.tw); x <= cellOf3(x1 + T2.tw); x++) hash5[y * CW3 + x].push(s);
          s.trim = [0, 0];
          s.side = [0, 0];
          s.slip = s.face = 0;
        }
        for (const n3 of net2.n.values()) {
          const A2 = n3.arms.sort((p, q) => p.ang - q.ang), d = A2.length;
          for (const p of A2) {
            const o = net2.n.get(p.end ? p.s.a : p.s.b);
            p.gr = (o.h - n3.h) / p.s.g.L;
          }
          n3.slips = 0;
          let main = null;
          if (d > 2) {
            let off = 0.4;
            for (let q = 0; q < d; q++) {
              let th2 = A2[(q + 1) % d].ang - A2[q].ang;
              if (th2 <= 0) th2 += 2 * PI4;
              if (th2 < 0.75) n3.slips++;
              for (let e = q + 1; e < d; e++) {
                const u = Math.abs(turnTo3(A2[q].ang + PI4, A2[e].ang)) - (A2[q].T.cls + A2[e].T.cls) * 0.03;
                if (u < off) {
                  off = u;
                  main = [A2[q], A2[e]];
                }
              }
            }
            for (const p of A2) p.main = !!main?.includes(p);
          }
          for (const p of A2) {
            let m = d === 1 ? p.gr : d === 2 ? (A2[0].gr - A2[1].gr) / 2 * (p === A2[0] ? 1 : -1) : 0;
            if (n3.slips && main) m = (main[0].gr - main[1].gr) / 2 * (p.dx * (main[0].dx - main[1].dx) + p.dy * (main[0].dy - main[1].dy)) / 2;
            if (p.end) p.s.mb = -m;
            else p.s.ma = m;
          }
        }
        for (const n3 of net2.n.values()) {
          const A2 = n3.arms, d = A2.length;
          n3.ring = A2.some((p) => p.s.ring);
          n3.bend = 0;
          if (d === 2) {
            n3.bend = Math.abs(turnTo3(A2[0].ang + PI4, A2[1].ang));
            const same = A2[0].s.t === A2[1].s.t;
            n3.kind = n3.bend < 0.05 && same ? "run" : same ? "bend" : "join";
            for (const p of A2) {
              const r = Math.max(p.T.tw, 0.5) + (p.s.grid && A2[0].s.grid && A2[1].s.grid ? 0.05 : 0.5), tan = Math.tan(Math.min(n3.bend, 2.4) / 2);
              p.trim = n3.kind === "run" ? 0 : n3.kind === "bend" ? Math.min(r * tan, p.s.g.L * 0.48) : 0.2 + Math.max(0.08, Math.abs(A2[0].T.tw - A2[1].T.tw) * 2) + Math.max(p.T.tw, 0.5) * tan;
              p.ta = p.tb = p.trim;
            }
          } else if (d === 1) {
            n3.kind = "end";
            A2[0].trim = A2[0].ta = A2[0].tb = 0;
          } else {
            n3.kind = "cross";
            for (const p of A2) p.ta = p.tb = 0.16;
            for (let q = 0; q < d; q++) {
              const p = A2[q], r = A2[(q + 1) % d];
              let th2 = r.ang - p.ang;
              if (th2 <= 0) th2 += 2 * PI4;
              p.next = th2;
              if (th2 > 2.95) continue;
              if (th2 < 0.75) {
                p.tb = r.ta = apart2(p, r);
                p.ta = Math.max(p.ta, leaves2(p, r, -1, p.tb));
                r.tb = Math.max(r.tb, leaves2(r, p, 1, r.ta));
                p.s.slip |= 1 << p.end;
                r.s.slip |= 1 << r.end;
                p.slip = true;
                p.s.face |= p.end ? 2 : 1;
                r.s.face |= r.end ? 1 : 2;
                continue;
              }
              const sn = Math.max(0.2, Math.sin(th2)), c = Math.cos(th2), rc2 = p.T.cls > 2 || r.T.cls > 2 ? 0.02 : 0.1;
              p.tb = Math.max(p.tb, (r.T.hw + p.T.hw * c) / sn + rc2, (r.T.tw + p.T.tw * c) / sn);
              r.ta = Math.max(r.ta, (p.T.hw + r.T.hw * c) / sn + rc2, (p.T.tw + r.T.tw * c) / sn);
            }
            for (const p of A2) p.trim = Math.max(p.ta, p.tb);
            if (!n3.slips) for (const p of A2) p.ta = p.tb = p.trim;
          }
          for (const p of A2) {
            p.s.trim[p.end] = p.trim;
            p.s.side[p.end] = [p.ta, p.tb];
          }
          n3.ctl = control2(n3);
          if (n3.ctl === 1) {
            n3.sgs = 0;
            for (const p of A2) p.sg = -1;
            for (const p of A2) if (p.sg < 0) {
              let q = null, b = 0.75;
              for (const r of A2) if (r !== p && r.sg < 0) {
                const e = Math.abs(turnTo3(p.ang + PI4, r.ang));
                if (e < b) {
                  b = e;
                  q = r;
                }
              }
              p.sg = n3.sgs;
              if (q) q.sg = n3.sgs;
              n3.sgs++;
            }
          }
        }
        for (const s of list3) {
          const L2 = s.g.L, t3 = s.trim, sum = t3[0] + t3[1];
          if (sum > L2 - 0.04) {
            const k = Math.max(0, L2 - 0.04) / sum;
            t3[0] *= k;
            t3[1] *= k;
          }
          for (const e of [0, 1]) if (s.side[e]) s.side[e] = s.side[e].map((v) => Math.min(v, t3[e]));
          else s.side[e] = [t3[e], t3[e]];
        }
        deriveRails2();
      }
      function control2(n3) {
        if (n3.kind !== "cross") return 0;
        if (n3.ring) return 4;
        const A2 = n3.arms, top2 = Math.max(...A2.map((p) => p.T.cls)), low22 = Math.min(...A2.map((p) => p.T.cls));
        const ins = A2.filter((p) => p.T.b || p.end === 1).length, outs = A2.filter((p) => p.T.b || p.end === 0).length;
        if (ins < 2) return 0;
        if (outs < 2) return 2;
        if (n3.lt === 1) return 1;
        if (n3.slips && n3.lt !== 2 && A2.length === 3) return 2;
        if (n3.lt === 2) return top2 > low22 ? 2 : 3;
        if (top2 === 3) return 2;
        if (top2 === 2) return 1;
        return top2 > low22 ? 2 : 3;
      }
      var onGrid2 = (s) => {
        if (!s.g.straight) return 0;
        const a = net2.n.get(s.a), b = net2.n.get(s.b), v = Math.abs(a.x - b.x) < 0.02, h = Math.abs(a.y - b.y) < 0.02;
        if (!v && !h) return 0;
        const c = v ? a.x : a.y, f22 = Math.abs(c - Math.floor(c) - 0.5), T2 = ROADS2[s.t];
        return T2.tw <= 0.5 ? f22 < 0.02 : f22 > 0.48;
      };
      function raster2() {
        W2.road.fill(0);
        W2.edge.fill(0);
        W2.over.fill(0);
        const p = {};
        for (const s of list3) {
          const T2 = ROADS2[s.t], grid = s.grid = onGrid2(s), val = !T2.zone ? 3 : !grid ? 4 : T2.cls > 1 ? 2 : 1, L2 = s.g.L, n3 = Math.max(1, Math.ceil(L2 / 0.22)), r = Math.ceil(T2.tw + 0.8), seen = /* @__PURE__ */ new Set();
          s.tiles = [];
          for (let q = 0; q <= n3; q++) {
            along2(s.g, L2 * q / n3, p);
            const sup = 0.5 * (Math.abs(p.tx) + Math.abs(p.ty)), cx = Math.floor(p.x), cy = Math.floor(p.y);
            for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
              if (!inMap2(x, y)) continue;
              const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, d = Math.hypot(dx, dy), i = idx2(x, y);
              if (d < T2.tw + 0.12) {
                if (!seen.has(i)) {
                  seen.add(i);
                  s.tiles.push(i);
                }
                if (s.k === 0 && (!W2.road[i] || val < W2.road[i])) W2.road[i] = val;
                if (s.k === 1) W2.over[i] = 1;
              } else if (s.k < 2 && Math.abs(dx * -p.ty + dy * p.tx) < T2.tw + sup - 0.06 && Math.abs(dx * p.tx + dy * p.ty) < sup) {
                if (s.k) W2.over[i] = 1;
                else W2.edge[i] = 1;
              }
            }
          }
        }
        rasterRails2();
        for (const o of net2.rb) for (let y = Math.floor(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.floor(o.x - o.r); x <= o.x + o.r; x++) if (inMap2(x, y) && Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y) < o.r && !W2.road[idx2(x, y)]) W2.edge[idx2(x, y)] = 1;
        wireTiles2();
        for (const c of net2.cn) if (walled2(c)) {
          const g = wayShape2(c), r = WAYS2[c.t].hw + 1.2, [x0, y0, x1, y1] = c.box;
          for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(N2 - 1, y1 + r); y++) for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(N2 - 1, x1 + r); x++) {
            const i = idx2(x, y);
            if (!W2.road[i] && !W2.edge[i] && project2(g, x + 0.5, y + 0.5).d < WAYS2[c.t].hw + 1) W2.edge[i] = 2;
          }
        }
      }
      function refreshNet2() {
        derive2();
        raster2();
        net2.ver++;
        W2.ver.road++;
      }
      function levelLand2(segs, touch22, cap2) {
        const want = /* @__PURE__ */ new Map();
        const add2 = (x, y, h, w, q = w) => {
          if (x < -M3 || y < -M3 || x > N2 + M3 || y > N2 + M3) return;
          const i = hi2(x, y), o = want.get(i);
          if (!o || w >= 1 && o.m < 1) want.set(i, { x, y, h: h * q * q, w: q * q, m: w, top: o ? o.top : 1e9 });
          else if (o.m >= 1 && w < 1) return;
          else {
            o.h += h * q * q;
            o.w += q * q;
            o.m = Math.max(o.m, w);
          }
        };
        const each = (s, reach22, fn) => {
          const g = s.g;
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (let i = 0; i <= g.m; i++) {
            x0 = Math.min(x0, g.X[i]);
            x1 = Math.max(x1, g.X[i]);
            y0 = Math.min(y0, g.Y[i]);
            y1 = Math.max(y1, g.Y[i]);
          }
          for (let y = Math.ceil(y0 - reach22); y <= y1 + reach22; y++) for (let x = Math.ceil(x0 - reach22); x <= x1 + reach22; x++) {
            const p = project2(g, x, y);
            if (p.d <= reach22) fn(x, y, p);
          }
        };
        const all = new Set(segs);
        for (const s of segs) for (let i = 0; i <= s.g.m; i++) for (const o of [...around2(s.g.X[i], s.g.Y[i], 3), ...aroundRail2(s.g.X[i], s.g.Y[i], 3)]) all.add(o);
        const mine = new Set(segs);
        const near22 = /* @__PURE__ */ new Set();
        for (const s of segs) if (s.k < 2) each(s, ROADS2[s.t].tw + 3, (x, y) => near22.add(hi2(x, y)));
        const mouths = /* @__PURE__ */ new Map();
        for (const s of all) if (s.k === 0) for (const id of [s.a, s.b]) {
          const n22 = (isRail2(s.t) ? net2.rn : net2.n).get(id);
          for (const a of n22.arms) if (a.s.k === 2) {
            const t3 = a.s.trim[a.end], m = { x: n22.x + a.dx * t3, y: n22.y + a.dy * t3, dx: a.dx, dy: a.dy };
            mouths.has(s) ? mouths.get(s).push(m) : mouths.set(s, [m]);
          }
        }
        for (const s of all) {
          const T2 = ROADS2[s.t], full2 = T2.tw + 0.78;
          if (s.k === 0) each(s, full2 + (mine.has(s) ? 2.4 : 0.1), (x, y, p) => {
            if (!near22.has(hi2(x, y))) return;
            for (const a of mouths.get(s) || []) if ((x - a.x) * a.dx + (y - a.y) * a.dy > 0.02) return;
            const w = p.d <= full2 ? 1 : 1 - sstep2(full2, full2 + 2.4, p.d);
            add2(x, y, high2(s, p.s) - LIFT2, w, (p.s < 1e-3 || p.s > s.g.L - 1e-3 ? 0.1 : 1) * (w < 1 ? w : 1 / (0.12 + p.d)));
          });
          else if (s.k === 1) each(s, T2.tw + 0.8, (x, y, p) => {
            const i = hi2(x, y), t3 = high2(s, p.s) - 0.16;
            if (near22.has(i) && W2.H[i] > t3) {
              const o = want.get(i);
              if (o) o.top = Math.min(o.top, t3);
              else want.set(i, { x, y, h: t3, w: 1, m: 1, top: t3 });
            }
          });
        }
        for (const o of net2.rb) if (o.fresh) {
          for (let y = Math.ceil(o.y - o.r); y <= o.y + o.r; y++) for (let x = Math.ceil(o.x - o.r); x <= o.x + o.r; x++) if (Math.hypot(x - o.x, y - o.y) < o.r) add2(x, y, o.h - LIFT2 + 0.03, 1);
        }
        let n3 = 0;
        for (const [i, o] of want) {
          const ch = net2.cn.length && channel2(o.x, o.y, BED2);
          if (ch && ch.f < (walled2(ch.way) ? BED2 : 0.3) && W2.H[i] < 0.1) continue;
          let h = lerp2(W2.H[i], o.h / o.w, Math.min(1, o.m));
          if (o.m < 1 && W2.H[i] < -0.06 && h > -0.06) h = W2.H[i];
          if (h > o.top) h = o.top;
          const c = cap2?.(o.x, o.y);
          if (c !== void 0) {
            if (o.m < 1) continue;
            h = Math.min(h, c);
          }
          if (Math.abs(h - W2.H[i]) < 6e-3) continue;
          touch22(i, Math.round(h * 100) / 100);
          n3++;
        }
        return n3 + cover2([...all], touch22) + uncover2(all, touch22);
      }
      var ROOM2 = 0.026;
      function uncover2(segs, touch22) {
        const p = {}, q = G4 + 1;
        let n3 = 0;
        for (let pass = 0; pass < 14; pass++) {
          const low22 = /* @__PURE__ */ new Map();
          for (const s of segs) if (s.k < 2) {
            const T2 = ROADS2[s.t], L2 = s.g.L, m = Math.max(1, Math.ceil(L2 / 0.25)), room = s.k ? 0.13 : ROOM2;
            for (let i = 0; i <= m; i++) {
              pointAt2(s, L2 * i / m, p);
              for (const o of [-1, -0.5, 0, 0.5, 1]) {
                const fx = clamp2(p.x - p.ty * o * T2.tw + M3, 0, G4 - 1e-3), fy = clamp2(p.y + p.tx * o * T2.tw + M3, 0, G4 - 1e-3), x = fx | 0, y = fy | 0, u = fx - x, v = fy - y, k = y * q + x;
                const V2 = v >= u ? [[k, 1 - v], [k + q, v - u], [k + q + 1, u]] : [[k, 1 - u], [k + 1, u - v], [k + q + 1, v]];
                let h = 0, w2 = 0;
                for (const [j, w] of V2) {
                  h += W2.H[j] * w;
                  w2 += w * w;
                }
                const e = h - p.h + room;
                if (e < 2e-3) continue;
                for (const [j, w] of V2) if (w > 0.02) {
                  const d = e * w / w2 + 2e-3;
                  if (d > (low22.get(j) || 0)) low22.set(j, d);
                }
              }
            }
          }
          if (!low22.size) break;
          for (const [j, d] of low22) touch22(j, Math.floor((W2.H[j] - d) * 100) / 100);
          n3 += low22.size;
        }
        return n3;
      }
      var ROOF2 = 0.36;
      function cover2(segs, touch22) {
        const p = {};
        let n3 = 0;
        for (const s of segs) if (s.k === 2) {
          const T2 = ROADS2[s.t], L2 = s.g.L, m = Math.max(1, Math.ceil(L2 / 0.25)), nodes = isRail2(s.t) ? net2.rn : net2.n;
          const open2 = [s.a, s.b].map((id) => nodes.get(id)?.arms?.some((a) => a.s.k !== 2));
          for (let i = 0; i <= m; i++) {
            const d = L2 * i / m;
            if (open2[0] && d < 1.8 || open2[1] && d > L2 - 1.8) continue;
            pointAt2(s, d, p);
            const want = Math.round((p.h + ROOF2) * 100) / 100;
            for (const o of [-1, -0.5, 0, 0.5, 1]) {
              const fx = p.x - p.ty * o * (T2.tw + 0.2), fy = p.y + p.tx * o * (T2.tw + 0.2);
              for (const cy of [Math.floor(fy), Math.ceil(fy)]) for (const cx of [Math.floor(fx), Math.ceil(fx)]) {
                const j = hi2(cx, cy), H = W2.H[j];
                if (H === void 0 || H >= want) continue;
                let busy22 = false, wet22 = H < -0.06;
                for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (inMap2(cx + a, cy + b) && W2.water[idx2(cx + a, cy + b)]) wet22 = true;
                if (wet22) {
                  const bed = Math.round((p.h - 0.1) * 100) / 100;
                  if (H > bed && Math.abs(o) < 1) {
                    touch22(j, bed);
                    n3++;
                  }
                  continue;
                }
                for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (inMap2(cx + a, cy + b) && W2.bid[idx2(cx + a, cy + b)]) busy22 = true;
                const over = (q) => q.k < 2 && project2(q.g, cx, cy).d < ROADS2[q.t].tw + 0.7;
                if (busy22 || nearest2(cx, cy, 1.6, over) || nearestRail2(cx, cy, 1.6, over)) continue;
                touch22(j, want);
                n3++;
              }
            }
          }
        }
        return n3;
      }
      function round2() {
        for (const n3 of net2.n.values()) {
          n3.x = r33(n3.x);
          n3.y = r33(n3.y);
          n3.h = r33(n3.h);
        }
        for (const n3 of net2.rn.values()) {
          n3.x = r33(n3.x);
          n3.y = r33(n3.y);
          n3.h = r33(n3.h);
        }
        for (const s of [...net2.s.values(), ...net2.rs.values()]) {
          s.cx = r33(s.cx);
          s.cy = r33(s.cy);
        }
      }
      function settle2(touch22) {
        round2();
        derive2();
        levelLand2(list3, touch22);
        raster2();
        net2.ver++;
        W2.ver.road++;
      }
      function fillet2(n3, ok) {
        const [p, q] = n3.arms, S1 = p.s, S22 = q.s, T2 = p.T.tw <= q.T.tw ? p.T : q.T, W22 = Math.max(p.T.tw, q.T.tw);
        if (n3.arms.length !== 2 || n3.out || S1 === S22 || S1.ring || S22.ring || S1.hwy || S22.hwy || S1.k === 2 !== (S22.k === 2)) return null;
        if (!p.T.b !== !q.T.b || !p.T.b && p.end === q.end) return null;
        const bend = Math.abs(turnTo3(p.ang + PI4, q.ang));
        if (bend < 0.05 || bend > 2.5) return null;
        const tan = Math.tan(bend / 2), t3 = Math.min((W22 + 1.6) * tan, S1.g.L - 0.3, S22.g.L - 0.3);
        if (t3 < 0.12 || t3 / tan < W22 + 0.2 || !ok(n3.x, n3.y, W22 + 1)) return null;
        const cut2 = (a2) => {
          const s = a2.s, m = splitSeg2(s, a2.end ? s.g.L - t3 : t3);
          for (const z of net2.s.values()) if (z.a === m.id && z.b === n3.id || z.a === n3.id && z.b === m.id) net2.s.delete(z.id);
          return m;
        }, m1 = cut2(p), m2 = cut2(q), h = (m1.h + m2.h) / 2, up = h - land2((m1.x + 2 * n3.x + m2.x) / 4, (m1.y + 2 * n3.y + m2.y) / 4);
        net2.n.delete(n3.id);
        const a = p.end ? m1 : m2, b = p.end ? m2 : m1;
        return addSeg2(a, b, n3.x, n3.y, T2.id, S1.k === S22.k ? S1.k : up > 0.25 ? 1 : 0, { nm: S1.nm });
      }
      function unite2(n3, loose, most = 0.16) {
        const [p, q] = n3.arms, T2 = p.T, S1 = p.s, S22 = q.s;
        if (n3.arms.length !== 2 || n3.out || S1 === S22 || S1.t !== S22.t || S1.k !== S22.k && (S1.k && S22.k || !loose && S1.k + S22.k > 1) || S1.ring || S22.ring || !S1.hwy !== !S22.hwy || !T2.b && p.end === q.end || n3.bend > 0.06) return null;
        const [x, y] = p.end === 1 && (q.end === 0 || T2.b) ? [p, q] : [q, p], A2 = beyond3(x), B = beyond3(y), far2 = (a) => pointAt2(a.s, a.end ? 0 : a.s.g.L), u = far2(x), v = far2(y), ka = x.end ? 1 : -1, kb = y.end ? 1 : -1;
        if (A2 === B || !loose && Math.abs(lerp2(A2.h, B.h, x.s.g.L / (x.s.g.L + y.s.g.L)) - n3.h) > most) return null;
        const ax = u.tx * ka, ay = u.ty * ka, bx = v.tx * kb, by = v.ty * kb, cr = ax * by - ay * bx;
        let c = { x: (A2.x + B.x) / 2, y: (A2.y + B.y) / 2 };
        if (Math.abs(cr) > 0.01) {
          const f22 = ((B.x - A2.x) * by - (B.y - A2.y) * bx) / cr, e = ((B.x - A2.x) * ay - (B.y - A2.y) * ax) / cr;
          if (f22 > 0 && e > 0) c = { x: A2.x + ax * f22, y: A2.y + ay * f22 };
        }
        const g = curveTable2(A2, c, B), z = {};
        for (const a of [x, y]) for (let i = 0; i <= 6; i++) {
          along2(a.s.g, a.s.g.L * i / 6, z);
          if (project2(g, z.x, z.y).d > (loose ? 0.3 : 0.1)) return null;
        }
        const ld = [0, 1].map((d) => (S1.ld[d] + S22.ld[d]) / 2), more = { hwy: x.s.hwy, nm: x.s.nm, ld };
        net2.s.delete(S1.id);
        net2.s.delete(S22.id);
        net2.n.delete(n3.id);
        return addSeg2(A2, B, c.x, c.y, T2.id, S1.k || S22.k, more);
      }
      function roomToMerge2(fresh22) {
        for (let guard = 0; guard < 24; guard++) {
          derive2();
          let did = null;
          for (const n3 of net2.n.values()) if (n3.slips && !n3.ring && n3.arms.some((p) => fresh22.has(p.s.id))) {
            for (const p of n3.arms) if (p.slip) {
              const q = n3.arms[(n3.arms.indexOf(p) + 1) % n3.arms.length];
              if (apart2(p, q, false) < Math.min(reach2(p), reach2(q)) - 0.13) continue;
              for (const a of reach2(p) < reach2(q) ? [p, q] : [q, p]) if (reach2(a) < 9 && beyond3(a).arms.length === 2) {
                const m = beyond3(a), next2 = m.arms.find((z) => z.s !== a.s), l = a.s.g.L, b = a === p ? q : p;
                if (!next2 || !(did = unite2(m, false, 0.36))) continue;
                derive2();
                const c = n3.arms.find((z) => z.s === did), d = c && apart2(c, b, false) + 0.5, e = d - l;
                if (c && e > 0.1 && did.g.L - d > 0.7 && next2.s.g.L - e > 0.4) {
                  const { s } = next2, h = high2(s, next2.end ? s.g.L - e : e), x = splitSeg2(did, c.end ? did.g.L - d : d, h);
                  for (const z of net2.s.values()) if (z.a === x.id || z.b === x.id) {
                    fresh22.add(z.id);
                    if (z.a !== n3.id && z.b !== n3.id) z.k = s.k;
                  }
                }
                break;
              }
              if (did) break;
            }
            if (did) break;
          }
          if (!did) break;
          fresh22.add(did.id);
        }
        for (const n3 of net2.n.values()) if (n3.slips && n3.arms.some((p) => fresh22.has(p.s.id))) for (const p of n3.arms) {
          fresh22.add(p.s.id);
          if (!p.slip) continue;
          const q = n3.arms[(n3.arms.indexOf(p) + 1) % n3.arms.length], [x, y] = leads2(q, p) ? [p, q] : [q, p], m = beyond3(x), t3 = apart2(p, q, false);
          if (x.s.hwy || m.arms.length !== 2 || x.s.g.L - t3 > 1.3) continue;
          const e = project2(y.s.g, m.x, m.y), h = high2(y.s, e.s);
          if (e.s > 0.1 && e.s < y.s.g.L - 0.1 && Math.abs(h - m.h) < 0.16) {
            m.h = h;
            for (const a of m.arms) fresh22.add(a.s.id);
          }
        }
      }
      function mend2(ok) {
        const fresh22 = new Set(net2.s.keys()), tried = /* @__PURE__ */ new Set();
        roomToMerge2(fresh22);
        derive2();
        fresh22.clear();
        const tight = () => {
          let c = 0;
          const p = {};
          for (const s of list3) if (s.k && !s.hwy) for (let d = 0.3; d < s.g.L; d += 0.5) {
            pointAt2(s, d, p);
            for (const o of around2(p.x, p.y, 1)) if (o !== s && o.a !== s.a && o.a !== s.b && o.b !== s.a && o.b !== s.b) {
              const q = project2(o.g, p.x, p.y);
              if (q.d < ROADS2[o.t].tw + ROADS2[s.t].tw && Math.abs(high2(o, q.s) - p.h) < 0.36) c++;
            }
          }
          return c;
        };
        const next2 = () => {
          for (const n3 of net2.n.values()) if (n3.slips && !n3.ring) {
            for (const p of n3.arms) if (p.slip) {
              const q = n3.arms[(n3.arms.indexOf(p) + 1) % n3.arms.length], key22 = n3.id + (p.dx * 7 + q.dx).toFixed(2);
              if (tried.has(key22)) continue;
              tried.add(key22);
              return [n3, p, q];
            }
          }
        };
        for (let guard = 0; guard < 80; guard++) {
          const at22 = next2();
          if (!at22) break;
          const [n3, p, q] = at22, [x, y] = !q.s.hwy && (p.s.hwy || !p.main && q.main === false && q.s.id > p.s.id || p.main && !q.main) ? [q, p] : [p, q], before2 = packNet2(), was = tight(), done = [];
          if (x.s.hwy || x.s.ring) continue;
          let arm = x, good2 = false;
          for (let k = 0; k < 6; k++) {
            const t3 = apart2(arm, y, false) + 0.25, L2 = arm.s.g.L, s = arm.s, end = beyond3(arm), X = pointAt2(s, arm.end ? Math.max(0, L2 - t3) : Math.min(t3, L2)), e = project2(y.s.g, X.x, X.y), want = high2(y.s, e.s), dh = Math.abs(end.h - want);
            if (k === 0 && L2 - t3 > 0.3 && Math.abs(X.h - want) < 0.05) break;
            if (L2 - t3 < Math.max(0.7, dh / 0.22 + (s.k === 2 ? 1.3 : 0))) {
              const z = end.arms.length === 2 && unite2(end, true);
              if (z) {
                derive2();
                arm = net2.n.get(n3.id).arms.find((a) => a.s === z);
                if (arm) continue;
              }
              if (!z && L2 - t3 > 0.7 && dh / (L2 - t3) < 0.34) good2 = true;
              else break;
            }
            if (end.h < 0.2 && s.k === 1) break;
            if (s.k === 2) {
              let sea2 = 0;
              for (let d = 0; d <= L2; d += 0.5) {
                const c = along2(s.g, d);
                if (land2(c.x, c.y) < 0.15) sea2++;
              }
              if (sea2) break;
            }
            const deep = s.k === 2, m = splitSeg2(s, arm.end ? L2 - t3 : t3, want), far2 = [...net2.s.values()].find((z) => (z.a === m.id || z.b === m.id) && z.a !== n3.id && z.b !== n3.id);
            for (const z of net2.s.values()) if (z.a === m.id || z.b === m.id) {
              if (z !== far2) z.k = y.s.k;
              done.push(z.id);
            }
            good2 = true;
            if (deep && far2) {
              const l = far2.g.L, up = far2.a === m.id;
              let d = 0.3;
              for (; d < l - 1; d += 0.1) {
                const c = along2(far2.g, up ? d : l - d);
                if (land2(c.x, c.y) < 0.15) d = l;
                else if (land2(c.x, c.y) - lerp2(want, end.h, d / l) > 0.5) break;
              }
              if (d >= l - 1) good2 = false;
              else {
                const c = splitSeg2(far2, up ? d : l - d, lerp2(want, end.h, d / l));
                for (const z of net2.s.values()) if (z.a === c.id || z.b === c.id) {
                  if (z.a === m.id || z.b === m.id) z.k = 0;
                  done.push(z.id);
                }
              }
            }
            break;
          }
          derive2();
          if (!good2 || tight() > was) {
            unpackNet2(before2);
            derive2();
          } else for (const id of [...done, y.s.id]) fresh22.add(id);
        }
        for (const n3 of [...net2.n.values()]) if (net2.n.has(n3.id) && n3.arms.length === 2 && !(n3.arms[0].s.grid && n3.arms[1].s.grid)) {
          const ids2 = n3.arms.map((a) => net2.n.get(a.end ? a.s.a : a.s.b)), s = fillet2(n3, ok);
          if (!s) continue;
          derive2();
          for (const a of [...net2.n.get(s.a).arms, ...net2.n.get(s.b).arms]) fresh22.add(a.s.id);
        }
        roomToMerge2(fresh22);
        round2();
        derive2();
        return fresh22;
      }
      function fromTiles2(road, hwy) {
        clearNet2();
        const R32 = (x, y) => inMap2(x, y) ? road[idx2(x, y)] : 0, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        const H = (x, y) => {
          const a = (corner3(x, y) + corner3(x + 1, y) + corner3(x, y + 1) + corner3(x + 1, y + 1)) / 4, lo = Math.min(corner3(x, y), corner3(x + 1, y), corner3(x, y + 1), corner3(x + 1, y + 1));
          return lo < -0.06 ? Math.max(a + LIFT2, OVERWATER2) : a + LIFT2;
        };
        const wet22 = (x, y) => !!W2.water[idx2(x, y)];
        const key22 = /* @__PURE__ */ new Map(), node = (x, y) => {
          const i = idx2(x, y);
          let n3 = key22.get(i);
          if (!n3) key22.set(i, n3 = addNode2(x + 0.5, y + 0.5, H(x, y)));
          return n3;
        };
        const arms = (x, y) => D.filter(([a, b]) => R32(x + a, y + b)).length;
        const stop = (x, y) => {
          const t3 = R32(x, y), m = D.map(([a, b]) => R32(x + a, y + b)), n3 = m.filter(Boolean).length;
          if (n3 !== 2) return true;
          if (!(m[0] && m[2] || m[1] && m[3])) return true;
          const nb = D.filter((d, k) => m[k]);
          return nb.some(([a, b]) => R32(x + a, y + b) !== t3 && R32(x + a, y + b) < t3 && arms(x + a, y + b) < 3 || hwy[idx2(x + a, y + b)] !== hwy[idx2(x, y)] || !wet22(x, y) && wet22(x + a, y + b));
        };
        const done = /* @__PURE__ */ new Set();
        for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
          if (!R32(x, y) || !stop(x, y)) continue;
          for (const [a, b] of D) {
            let X = x, Y = y, from = node(x, y), run3 = 0, water = wet22(x, y), t3 = 0, hw = 0;
            if (!R32(x + a, y + b)) continue;
            if (done.has(idx2(x, y) * 8 + D.indexOf(D.find((d) => d[0] === a && d[1] === b)))) continue;
            const path = [[x, y]];
            while (R32(X + a, Y + b)) {
              X += a;
              Y += b;
              path.push([X, Y]);
              if (stop(X, Y)) break;
            }
            done.add(idx2(X, Y) * 8 + D.findIndex((d) => d[0] === -a && d[1] === -b));
            const types = path.slice(1, -1).map(([p, q]) => R32(p, q));
            t3 = types.length ? types[0] : arms(x, y) > 2 && arms(X, Y) < 3 ? R32(X, Y) : arms(X, Y) > 2 && arms(x, y) < 3 ? R32(x, y) : Math.min(R32(x, y), R32(X, Y));
            hw = path.every(([p, q]) => hwy[idx2(p, q)]) ? 1 : 0;
            let px2 = x, py3 = y;
            for (let i = 1; i < path.length; i++) {
              const [cx, cy] = path[i];
              run3++;
              water ||= wet22(cx, cy);
              const end = i === path.length - 1, nextWet = !end && !wet22(cx, cy) && (wet22(...path[i + 1]) || wet22(...path[i - 1]));
              if (!end && run3 < 5 && !nextWet) continue;
              const to = node(cx, cy);
              addSeg2(from, to, (px2 + cx + 1) / 2, (py3 + cy + 1) / 2, t3, water ? 1 : 0, hw ? { hwy: 1 } : 0);
              from = to;
              px2 = cx;
              py3 = cy;
              run3 = 0;
              water = wet22(cx, cy);
            }
          }
        }
        return outside2(key22.get(idx2(0, HALF2)));
      }
      function outside2(n3) {
        if (!n3) return;
        const Y = HALF2 + 0.5;
        let prev22 = n3;
        for (let x = -7.5; x >= -56; x -= 8) {
          const u = Math.max(-56, x), w = land2(u, Y), wetMid = Math.min(land2((prev22.x + u) / 2, Y), land2((prev22.x + u) / 2 + 2, Y), land2((prev22.x + u) / 2 - 2, Y), w, land2(prev22.x, Y)) < -0.02;
          const q = addNode2(u, Y, Math.max(softLand2(u, Y) + LIFT2, w < 0.1 ? OVERWATER2 : 0.1));
          addSeg2(q, prev22, (prev22.x + u) / 2, Y, 3, wetMid ? 1 : 0, { hwy: 1 });
          prev22 = q;
        }
        prev22.out = 1;
      }
      var gate2 = () => {
        for (const n3 of net2.n.values()) if (n3.out) return n3;
        return null;
      };
      var r33 = (v) => Math.round(v * 1e3) / 1e3;
      var packNet2 = () => ({ v: 2, i: net2.nid, n: [...net2.n.values()].map((n3) => [n3.id, r33(n3.x), r33(n3.y), r33(n3.h), n3.lt || 0, n3.out || 0]), s: [...net2.s.values()].map((s) => [s.id, s.a, s.b, r33(s.cx), r33(s.cy), s.t, s.k, (s.hwy ? 1 : 0) + (s.ring ? 2 : 0), ...s.nm ? [s.nm] : []]), r: net2.rb.map((o) => [r33(o.x), r33(o.y), r33(o.r), r33(o.h)]), ...net2.cn.length ? { c: net2.cn.map((c) => [c.id, c.t, r33(c.x0), r33(c.y0), r33(c.cx), r33(c.cy), r33(c.x1), r33(c.y1)]) } : {}, ...net2.li.length ? { l: net2.li.map((l) => [l.id, l.t, r33(l.x0), r33(l.y0), r33(l.x1), r33(l.y1)]) } : {}, ...packRails2(r33) });
      function unpackNet2(o) {
        const old = new Map([...net2.s].map(([k, s]) => [k, s.ld]));
        clearNet2();
        for (const [id, x, y, h, lt, out2] of o.n) net2.n.set(id, { id, x, y, h, ...lt ? { lt } : 0, ...out2 ? { out: out2 } : 0 });
        for (const [id, a, b, cx, cy, t3, k, f22, nm] of o.s) if (net2.n.has(a) && net2.n.has(b) && ROADS2[t3]) net2.s.set(id, { id, a, b, cx, cy, t: t3, k, ld: old.get(id) || [0, 0], ...f22 & 1 ? { hwy: 1 } : 0, ...f22 & 2 ? { ring: 1 } : 0, ...nm ? { nm } : 0 });
        net2.rb = (o.r || []).map(([x, y, r, h]) => ({ x, y, r, h }));
        net2.cn = (o.c || []).map(([id, t3, x0, y0, cx, cy, x1, y1]) => ({ id, t: t3, x0, y0, cx, cy, x1, y1 }));
        net2.li = (o.l || []).filter((l) => LINES2[l[1]]).map(([id, t3, x0, y0, x1, y1]) => ({ id, t: t3, x0, y0, x1, y1 }));
        unpackRails2(o);
        let m = (o.i || 1) - 1;
        for (const k of net2.n.keys()) if (k > m) m = k;
        for (const k of net2.s.keys()) if (k > m) m = k;
        for (const k of net2.rs.keys()) if (k > m) m = k;
        for (const k of net2.rn.keys()) if (k > m) m = k;
        net2.nid = m + 1;
      }
      var cost3 = new Float32Array(0);
      var prev2 = new Int32Array(0);
      var mark2 = new Int32Array(0);
      var stampR2 = 0;
      var hp2 = [];
      var hk2 = [];
      var push2 = (v, k) => {
        let i = hp2.length;
        hp2.push(v);
        while (i) {
          const p = i - 1 >> 1;
          if (hk2[p] <= k) break;
          hp2[i] = hp2[p];
          hk2[i] = hk2[p];
          i = p;
        }
        hp2[i] = v;
        hk2[i] = k;
      };
      var pop2 = () => {
        const t3 = hp2[0], v = hp2.pop(), n3 = hp2.length, k = hk2[n3];
        if (n3) {
          let i = 0;
          for (; ; ) {
            let c = i * 2 + 1;
            if (c >= n3) break;
            if (c + 1 < n3 && hk2[c + 1] < hk2[c]) c++;
            if (hk2[c] >= k) break;
            hp2[i] = hp2[c];
            hk2[i] = hk2[c];
            i = c;
          }
          hp2[i] = v;
          hk2[i] = k;
        }
        return t3;
      };
      var slow2 = (s, d, jam) => {
        const T2 = ROADS2[s.t], c = jam ? s.ld[d] / (T2.cap * (T2.b ? 0.5 : 1)) : 0;
        return (1 + 2.2 * Math.min(1.6, c) ** 2) / T2.sp + (jam === 2 && s.lv ? s.lv[d] : 0);
      };
      var canGo2 = (s, d) => d === 0 || ROADS2[s.t].b > 0;
      var sideOk2 = (e, d) => !e.side || ROADS2[e.s.t].med === 0 && ROADS2[e.s.t].b > 0 || ROADS2[e.s.t].b === 0 || (d === 0 ? e.side > 0 : e.side < 0);
      function route3(from, to, jam = true, foot = false) {
        if (!from?.s || !to?.s || from.s.i === void 0 || to.s.i === void 0) return null;
        const n22 = list3.length * 2;
        if (cost3.length < n22) {
          cost3 = new Float32Array(n22 * 2);
          prev2 = new Int32Array(n22 * 2);
          mark2 = new Int32Array(n22 * 2);
        }
        stampR2++;
        hp2.length = 0;
        const goal2 = (c) => {
          const s = list3[c >> 1];
          return s === to.s;
        };
        const tx3 = along2(to.s.g, to.p), est = (n3) => Math.hypot(n3.x - tx3.x, n3.y - tx3.y) / 2.95;
        let best = -1, bc = 1e9;
        for (const d of [0, 1]) {
          if (!foot && !canGo2(from.s, d) || from.d !== void 0 && from.d !== d) continue;
          const sd = sideOk2(from, d) ? from.side && (d === 0 ? from.side < 0 : from.side > 0) ? 0.8 : 0 : 9, c = from.s.i * 2 + d, k = slow2(from.s, d, jam);
          if (from.s === to.s && (d === 0 ? to.p > from.p + 0.3 : to.p < from.p - 0.3) && sideOk2(to, d)) {
            const g2 = Math.abs(to.p - from.p) * k + sd;
            if (g2 < bc) {
              bc = g2;
              best = c;
            }
            continue;
          }
          const g = (d === 0 ? from.s.g.L - from.p : from.p) * k + sd;
          cost3[c] = g;
          mark2[c] = stampR2;
          prev2[c] = -1;
          push2(c, g + est(net2.n.get(d === 0 ? from.s.b : from.s.a)));
        }
        if (best >= 0) return [best];
        let it = 0;
        while (hp2.length && it++ < 6e3) {
          const c = pop2();
          if (c < 0) {
            const p = [];
            for (let q = -c - 1; q >= 0 && p.length < 4e3; q = prev2[q]) p.push(q);
            return p.length > 1 ? p.reverse() : null;
          }
          const s = list3[c >> 1], d = c & 1, n3 = net2.n.get(d ? s.a : s.b), g = cost3[c];
          for (const a of n3.arms) {
            const e = a.end;
            if (a.s === s && n3.arms.length > 1 && !(s.a === s.b)) continue;
            if (foot ? ROADS2[a.s.t].cls > 2 || a.s.k === 2 : !canGo2(a.s, e)) continue;
            const q = a.s.i * 2 + e, k = slow2(a.s, e, jam);
            const dx = d ? -s.g.TX[0] : s.g.TX[s.g.m], dy = d ? -s.g.TY[0] : s.g.TY[s.g.m], cr = dx * a.dy - dy * a.dx, dt = dx * a.dx + dy * a.dy;
            let t3 = n3.kind === "cross" ? n3.ring ? 0.1 : dt > 0.7 ? 0.25 : cr > 0 ? 0.5 : 0.9 : 0;
            if (jam === 2 && n3.kind === "cross") t3 += n3.ctl === 1 ? 0.5 : n3.ctl === 3 ? 0.4 : n3.ctl === 2 && !(n3.arms.find((x) => x.s === s)?.main ?? ROADS2[s.t].cls >= Math.max(...n3.arms.map((x) => x.T.cls))) ? 0.35 : 0;
            if (dt < -0.85) t3 += 4;
            if (goal2(q)) {
              const ng2 = g + t3 + (e === 0 ? to.p : a.s.g.L - to.p) * k + (sideOk2(to, e) ? 0 : 6);
              if (ng2 < bc) {
                bc = ng2;
                if (mark2[q] !== stampR2 || ng2 < cost3[q]) {
                  prev2[q] = c;
                  mark2[q] = stampR2;
                  cost3[q] = ng2;
                }
                push2(-q - 1, ng2);
              }
              continue;
            }
            const ng = g + t3 + a.s.g.L * k;
            if (mark2[q] !== stampR2 || ng < cost3[q] - 1e-6) {
              mark2[q] = stampR2;
              cost3[q] = ng;
              prev2[q] = c;
              push2(q, ng + est(net2.n.get(e === 0 ? a.s.b : a.s.a)));
            }
          }
        }
        return null;
      }
      var isRail2 = (t3) => !!ROADS2[t3]?.rail;
      var rails2 = [];
      var hash32 = [];
      var CELL23 = 4;
      var PI22 = Math.PI;
      var CW22 = 0;
      var cellOf22 = (v) => clamp2((v + M3) / CELL23 | 0, 0, CW22 - 1);
      function aroundRail2(u, v, r = 0) {
        const out2 = /* @__PURE__ */ new Set();
        if (!CW22) return out2;
        for (let y = cellOf22(v - r); y <= cellOf22(v + r); y++) for (let x = cellOf22(u - r); x <= cellOf22(u + r); x++) for (const s of hash32[y * CW22 + x]) out2.add(s);
        return out2;
      }
      function nearestRail2(u, v, max, ok) {
        let b = null;
        for (const s of aroundRail2(u, v, max + 1)) {
          if (ok && !ok(s)) continue;
          const p = project2(s.g, u, v);
          if (p.d <= max && (!b || p.d < b.d)) b = { ...p, seg: s };
        }
        return b;
      }
      function shapeRail2(s) {
        const a = net2.rn.get(s.a), b = net2.rn.get(s.b), key22 = `${a.x},${a.y},${s.cx},${s.cy},${b.x},${b.y}`;
        if (s.key !== key22) {
          s.key = key22;
          s.g = curveTable2(a, { x: s.cx, y: s.cy }, b);
        }
        return s.g;
      }
      var turn4 = (a, b) => {
        let d = b - a;
        while (d > PI22) d -= 2 * PI22;
        while (d < -PI22) d += 2 * PI22;
        return d;
      };
      function deriveRails2() {
        CW22 = G4 / CELL23;
        hash32 = Array.from({ length: CW22 * CW22 }, () => []);
        rails2 = [...net2.rs.values()];
        for (const n3 of net2.rn.values()) n3.arms = [];
        for (const s of rails2) {
          const g = shapeRail2(s), a = net2.rn.get(s.a), b = net2.rn.get(s.b), T2 = ROADS2[s.t];
          s.ha = a.h;
          s.hb = b.h;
          s.trim = [0, 0];
          s.side = [[0, 0], [0, 0]];
          s.slip = s.face = 0;
          a.arms.push({ s, end: 0, dx: g.TX[0], dy: g.TY[0], ang: Math.atan2(g.TY[0], g.TX[0]), T: T2 });
          b.arms.push({ s, end: 1, dx: -g.TX[g.m], dy: -g.TY[g.m], ang: Math.atan2(-g.TY[g.m], -g.TX[g.m]), T: T2 });
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (let q = 0; q <= g.m; q++) {
            x0 = Math.min(x0, g.X[q]);
            x1 = Math.max(x1, g.X[q]);
            y0 = Math.min(y0, g.Y[q]);
            y1 = Math.max(y1, g.Y[q]);
          }
          for (let y = cellOf22(y0 - T2.tw); y <= cellOf22(y1 + T2.tw); y++) for (let x = cellOf22(x0 - T2.tw); x <= cellOf22(x1 + T2.tw); x++) hash32[y * CW22 + x].push(s);
        }
        for (const n3 of net2.rn.values()) {
          const A2 = n3.arms, d = A2.length;
          for (const p of A2) p.gr = ((p.end ? p.s.ha : p.s.hb) - n3.h) / p.s.g.L;
          let main = A2.length === 2 ? [A2[0], A2[1]] : null, best = 0.5;
          if (d > 2) for (let i = 0; i < d; i++) for (let j = i + 1; j < d; j++) {
            const u = Math.abs(turn4(A2[i].ang + PI22, A2[j].ang));
            if (u < best) {
              best = u;
              main = [A2[i], A2[j]];
            }
          }
          n3.kind = d === 1 ? "end" : d === 2 ? "run" : "switch";
          for (const p of A2) {
            const m = d === 1 ? p.gr : main ? (main[0].gr - main[1].gr) / 2 * (p.dx * (main[0].dx - main[1].dx) + p.dy * (main[0].dy - main[1].dy)) / 2 : 0;
            if (p.end) p.s.mb = -m;
            else p.s.ma = m;
          }
        }
        for (const s of list3) s.xs = null;
        for (const s of rails2) {
          s.xs = [];
          if (s.k) continue;
          const near22 = /* @__PURE__ */ new Set();
          for (let d = 0; d <= s.g.L + 1; d += 1.5) {
            const p = along2(s.g, d);
            for (const r of around2(p.x, p.y, 1.5)) if (r.k === 0) near22.add(r);
          }
          for (const r of near22) for (const c of cuts2(s.g, r.g)) {
            if (Math.abs(high2(s, c.a) - high2(r, c.b)) > 0.2) continue;
            const e = along2(s.g, c.a), f22 = along2(r.g, c.b), sin = Math.max(0.3, Math.abs(e.tx * f22.ty - e.ty * f22.tx));
            const x = { rail: s, road: r, d: c.a, sd: c.b, x: e.x, y: e.y, rw: ROADS2[r.t].tw / sin, tw: ROADS2[s.t].tw / sin };
            s.xs.push(x);
            (r.xs ||= []).push(x);
          }
        }
      }
      function cuts2(g, h) {
        const out2 = [];
        for (let i = 0; i < g.m; i++) {
          const ax = g.X[i], ay = g.Y[i], ex = g.X[i + 1] - ax, ey = g.Y[i + 1] - ay;
          for (let j = 0; j < h.m; j++) {
            const cx = h.X[j], cy = h.Y[j], dx = h.X[j + 1] - cx, dy = h.Y[j + 1] - cy, cr = ex * dy - ey * dx;
            if (Math.abs(cr) < 1e-9) continue;
            const t3 = ((cx - ax) * dy - (cy - ay) * dx) / cr, w = ((cx - ax) * ey - (cy - ay) * ex) / cr;
            if (t3 < -1e-6 || t3 > 1 + 1e-6 || w < -1e-6 || w > 1 + 1e-6) continue;
            const a = (i + t3) / g.m * g.L, b = (j + w) / h.m * h.L;
            if (!out2.some((o) => Math.abs(o.a - a) < 0.3)) out2.push({ a, b });
          }
        }
        return out2;
      }
      function rasterRails2() {
        const p = {};
        for (const s of rails2) {
          const T2 = ROADS2[s.t], L2 = s.g.L, n3 = Math.max(1, Math.ceil(L2 / 0.22)), r = Math.ceil(T2.tw + 0.8), seen = /* @__PURE__ */ new Set();
          s.tiles = [];
          s.clear = [];
          s.grid = 0;
          for (let q = 0; q <= n3; q++) {
            along2(s.g, L2 * q / n3, p);
            const cx = Math.floor(p.x), cy = Math.floor(p.y);
            for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
              if (!inMap2(x, y)) continue;
              const i = idx2(x, y), d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
              if (d < T2.tw + 0.55 && s.k < 2 && !s.clear.includes(i)) s.clear.push(i);
              if (d < T2.tw + 0.12) {
                if (!seen.has(i)) {
                  seen.add(i);
                  s.tiles.push(i);
                }
                if (s.k === 0 && !W2.road[i]) W2.road[i] = 3;
                if (s.k === 1) W2.over[i] = 1;
              }
            }
          }
        }
      }
      var FRONT2 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      function stationTrack2(x, y, w, d, rot) {
        const cx = x + w / 2, cy = y + d / 2, [fx, fy] = FRONT2[Math.round(rot) % 4], half = Math.abs(fx) * w / 2 + Math.abs(fy) * d / 2;
        let best = null;
        for (const s of aroundRail2(cx, cy, half + 2)) {
          if (s.k) continue;
          const p = project2(s.g, cx, cy), T2 = ROADS2[s.t], e = along2(s.g, p.s);
          if (p.d > half + T2.tw + 0.45 || p.d < half + T2.tw - 0.3 || Math.abs(e.tx * fy - e.ty * fx) < 0.97) continue;
          if ((e.x - cx) * fx + (e.y - cy) * fy > -0.4) continue;
          if (p.s < 0.6 || p.s > s.g.L - 0.6 && !(net2.rn.get(s.b).arms?.length === 2)) continue;
          if (!best || p.d < best.dist) best = { s, d: p.s, dist: p.d };
        }
        return best;
      }
      var railKey2 = "";
      var railSet2 = { ok: /* @__PURE__ */ new Set(), out: /* @__PURE__ */ new Set() };
      var edgeOf2 = (n3) => n3.arms?.length === 1 && (n3.x < 1.2 || n3.y < 1.2 || n3.x > N2 - 1.2 || n3.y > N2 - 1.2);
      function railed2(B) {
        const st = B.filter((b) => b.st), k = net2.ver + ":" + st.map((b) => b.id + "." + b.st).join();
        if (k === railKey2) return railSet2;
        const P3 = /* @__PURE__ */ new Map(), f22 = (q) => {
          while (P3.has(q) && P3.get(q) !== q) q = P3.get(q);
          return q;
        };
        for (const s of net2.rs.values()) {
          const a = f22(s.a), b = f22(s.b);
          if (a !== b) P3.set(a, b);
        }
        const edge2 = new Set([...net2.rn.values()].filter(edgeOf2).map((n22) => f22(n22.id))), at22 = /* @__PURE__ */ new Map(), n3 = /* @__PURE__ */ new Map();
        for (const b of st) {
          const q = stationTrack2(b.x, b.y, b.w, b.d, b.rot);
          if (!q) continue;
          const g = f22(q.s.a) + ":" + b.st;
          at22.set(b.id, g);
          n3.set(g, (n3.get(g) || 0) + 1);
        }
        railKey2 = k;
        const out2 = new Set([...at22].filter(([, g]) => edge2.has(+g.split(":")[0])).map(([id]) => id));
        railSet2 = { ok: new Set([...at22].filter(([id, g]) => n3.get(g) > 1 || out2.has(id)).map(([id]) => id)), out: out2 };
        return railSet2;
      }
      var packRails2 = (r322) => net2.rs.size ? { rn: [...net2.rn.values()].map((n3) => [n3.id, r322(n3.x), r322(n3.y), r322(n3.h)]), rs: [...net2.rs.values()].map((s) => [s.id, s.a, s.b, r322(s.cx), r322(s.cy), s.t, s.k]) } : {};
      function unpackRails2(o) {
        net2.rn = new Map((o.rn || []).map(([id, x, y, h]) => [id, { id, x, y, h }]));
        net2.rs = new Map((o.rs || []).filter((q) => net2.rn.has(q[1]) && net2.rn.has(q[2]) && isRail2(q[5])).map(([id, a, b, cx, cy, t3, k]) => [id, { id, a, b, cx, cy, t: t3, k, ld: [0, 0] }]));
      }
      var SHIP2 = [null, { need: 1, under: 0, beam: 0.1, len: 0.3 }, { need: 2, under: 0.6, beam: 0.24, len: 0.85 }, { need: 3, under: 1.25, beam: 0.42, len: 2.3 }];
      var cell2 = (u, v) => clamp2(Math.floor(v + M3), 0, G4 - 1) * G4 + clamp2(Math.floor(u + M3), 0, G4 - 1);
      var FAR2 = 1e9;
      var MOVES2 = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
      var key4 = "";
      var wide2;
      var low2;
      var seas2 = {};
      var total2 = 0;
      var navKey2 = () => W2.ver.terrain + "," + net2.ver + "," + G4 + "," + W2.rigs;
      function survey2() {
        const k = navKey2();
        if (k === key4) return;
        key4 = k;
        seas2 = {};
        total2 = 0;
        const H = W2.H, Q22 = G4 + 1;
        wide2 = new Float32Array(G4 * G4);
        low2 = new Float32Array(G4 * G4).fill(99);
        for (let y = 0; y < G4; y++) for (let x = 0; x < G4; x++) {
          const a = y * Q22 + x;
          if (H[a] < -0.45 && H[a + 1] < -0.45 && H[a + Q22] < -0.45 && H[a + Q22 + 1] < -0.45) {
            wide2[y * G4 + x] = 9;
            total2++;
          }
        }
        for (const b of C22.b.values()) if (b.s && S2[b.s].rig) for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) wide2[(y + M3) * G4 + x + M3] = 0;
        const at22 = (x, y) => x < 0 || y < 0 || x >= G4 || y >= G4 ? 9 : wide2[y * G4 + x];
        for (let y = 0; y < G4; y++) for (let x = 0; x < G4; x++) {
          const i = y * G4 + x;
          if (wide2[i]) wide2[i] = Math.min(wide2[i], at22(x - 1, y) + 1, at22(x, y - 1) + 1, at22(x - 1, y - 1) + 1.4, at22(x + 1, y - 1) + 1.4);
        }
        for (let y = G4 - 1; y >= 0; y--) for (let x = G4 - 1; x >= 0; x--) {
          const i = y * G4 + x;
          if (wide2[i]) wide2[i] = Math.min(wide2[i], at22(x + 1, y) + 1, at22(x, y + 1) + 1, at22(x + 1, y + 1) + 1.4, at22(x - 1, y + 1) + 1.4);
        }
        const p = {};
        for (const s of [...list3, ...rails2]) if (s.k === 1) {
          const r = ROADS2[s.t].tw + 0.5;
          for (let d = 0; d <= s.g.L; d += 0.5) {
            along2(s.g, d, p);
            const h = high2(s, d) - 0.17;
            for (let y = Math.floor(p.y - r); y <= p.y + r; y++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
              const i = cell2(x, y);
              if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < r + 0.3 && h < low2[i]) low2[i] = h;
            }
          }
        }
      }
      var fitsAt2 = (i, c, any) => wide2[i] >= SHIP2[c].need - 0.35 && (any || low2[i] >= SHIP2[c].under);
      function field2(src, c, { any = false, most = FAR2 } = {}) {
        survey2();
        const D = new Float32Array(G4 * G4).fill(FAR2), B = Array.from({ length: 48 }, () => []);
        let n3 = 0;
        for (const i of src) if (fitsAt2(i, c, any)) {
          D[i] = 0;
          B[0].push(i);
          n3++;
        }
        for (let d = 0, idle = 0; n3 > 0 && d < most && idle < 48; d++) {
          const q = B[d % 48];
          if (!q.length) {
            idle++;
            continue;
          }
          idle = 0;
          B[d % 48] = [];
          for (const i of q) {
            n3--;
            if (D[i] !== d) continue;
            const x = i % G4, y = i / G4 | 0;
            for (const [a, b, w] of MOVES2) {
              const u = x + a, v = y + b;
              if (u < 0 || v < 0 || u >= G4 || v >= G4) continue;
              const j = v * G4 + u;
              if (!fitsAt2(j, c, any)) continue;
              const room = wide2[j] - SHIP2[c].need, e = d + w + (room < 1 ? 12 : room < 2.5 ? 4 : 0);
              if (e < D[j]) {
                D[j] = e;
                B[e % 48].push(j);
                n3++;
              }
            }
          }
        }
        return D;
      }
      function seaway2(c, any) {
        survey2();
        const k = c + (any ? "x" : "");
        if (!seas2[k]) {
          const src = [];
          for (let i = 0; i < G4; i++) for (const a of [i, (G4 - 1) * G4 + i, i * G4, i * G4 + G4 - 1]) if (wide2[a] > SHIP2[c].need) src.push(a);
          seas2[k] = field2(src, c, { any });
        }
        return seas2[k];
      }
      var waters2 = () => (survey2(), total2);
      var OUT2 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      var inWater2 = (x, y) => net2.cn.length && (channel2(x, y, 0, walled2)?.f ?? 1) < 0 || land2(x, y) < -0.5;
      function berth2(x, y, w, d, k, c, me = 0) {
        survey2();
        const [nx, ny] = OUT2[k], half = k % 2 ? d / 2 : w / 2, cx = x + w / 2 + nx * w / 2, cy = y + d / 2 + ny * d / 2, reach22 = (e) => {
          for (let t22 = 0.1; t22 < 3.7; t22 += 0.1) {
            const u = cx - ny * e + nx * t22, v = cy + nx * e + ny * t22, i = inMap2(Math.floor(u), Math.floor(v)) ? idx2(Math.floor(u), Math.floor(v)) : -1;
            if (i < 0 || W2.road[i] || W2.over[i] || W2.bid[i] && W2.bid[i] !== me) return 99;
            if (inWater2(u, v)) return t22;
          }
          return 99;
        };
        const T2 = [-0.85, -0.4, 0, 0.4, 0.85].map((e) => reach22(e * half)), t3 = Math.max(...T2);
        if (t3 > 4) return null;
        const s = SHIP2[c], q = t3 + s.beam + 0.07, o = { k, nx, ny, t: t3, x: cx + nx * q, y: cy + ny * q, hx: -ny, hy: nx, half };
        for (let e = q; e < 9; e += 0.4) {
          const i = cell2(cx + nx * e, cy + ny * e);
          if (fitsAt2(i, c, true)) {
            o.i = i;
            o.gx = cx + nx * e;
            o.gy = cy + ny * e;
            return o;
          }
        }
        return o;
      }
      var small2 = /* @__PURE__ */ new Map();
      function pond2(i, n3) {
        if (small2.key !== key4) {
          small2 = /* @__PURE__ */ new Map();
          small2.key = key4;
        }
        if (small2.has(i)) return small2.get(i);
        const seen = /* @__PURE__ */ new Set([i]);
        for (const a of seen) {
          if (seen.size >= n3) break;
          for (const b of [a - 1, a + 1, a - G4, a + G4]) if (b >= 0 && b < G4 * G4 && wide2[b] > 0) seen.add(b);
        }
        const v = seen.size < n3;
        for (const a of v ? seen : [i]) small2.set(a, v);
        return v;
      }
      function dockAt2(s, x, y, w, d, k, me) {
        const c = S2[s], o = berth2(x, y, w, d, k, c.dock, me);
        if (!o) return "Its back must stand on open waterfront";
        if (o.i === void 0) return c.dock > 2 ? "The water here is too narrow or shallow for big ships" : "The water here is too narrow or shallow";
        if (c.sea && seaway2(c.dock)[o.i] >= FAR2) return seaway2(c.dock, true)[o.i] < FAR2 ? "A bridge is too low for ships to pass. Raise it to a High flyover." : "There is no way to the open sea from here";
        if (s === "fishery" && pond2(o.i, 220)) return "There is not enough open water for fish here";
        return o;
      }
      var sideOf2 = (rot) => (Math.round(rot) + 2) % 4;
      var kept2 = /* @__PURE__ */ new Map();
      function berthOf2(b) {
        survey2();
        let o = kept2.get(b.id);
        if (!o || o.key !== key4 || o.x0 !== b.x || o.s !== b.s) {
          const r = dockAt2(b.s, b.x, b.y, b.w, b.d, sideOf2(b.rot), b.id);
          o = { key: key4, s: b.s, x0: b.x, ok: typeof r !== "string", why: typeof r === "string" ? r : "", at: typeof r === "string" ? null : r };
          kept2.set(b.id, o);
          if (kept2.size > 200) kept2.clear();
        }
        return o;
      }
      var lines3 = [];
      var linesK2 = "";
      function ferryLines2(B) {
        const L2 = B.filter((b) => b.s === "ferry" && berthOf2(b).ok), k = navKey2() + L2.map((b) => b.id).join();
        if (k === linesK2) return lines3;
        linesK2 = k;
        lines3 = [];
        const seen = /* @__PURE__ */ new Set();
        for (const a of L2) {
          const D = field2([berthOf2(a).at.i], 2, { most: 2200 }), to = L2.filter((b) => b !== a).map((b) => [b, D[berthOf2(b).at.i]]).filter((q) => q[1] < FAR2 && q[1] > 40).sort((p, q) => p[1] - q[1]).slice(0, 2);
          for (const [b, d] of to) {
            const id = Math.min(a.id, b.id) + "-" + Math.max(a.id, b.id);
            if (!seen.has(id)) {
              seen.add(id);
              lines3.push({ id, a, b, d: d / 10 });
            }
          }
        }
        return lines3;
      }
      var hook2 = { cmd: null, id: null };
      var tell2 = (...a) => hook2.cmd?.(a);
      var F322 = () => new Float32Array(N2 * N2);
      var C22 = {};
      var ev2 = {};
      var call2 = (k, ...a) => ev2[k] && ev2[k](...a);
      var FIELDS2 = ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park", "pol", "noise", "crime", "value", "traffic", "load"];
      var f2 = {};
      onSize2(() => {
        for (const k of FIELDS2) f2[k] = F322();
      });
      function reset2(o = {}) {
        Object.assign(C22, { name: "New Brightwater", day: 0, money: 7e4, sandbox: false, hard: 1, b: /* @__PURE__ */ new Map(), nid: 1, pop: 0, jobs: 0, workers: 0, employed: 0, happy: 60, lvl: 1, edu: 0, tax: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, loans: [], dem: { R: 60, C: 20, I: 30, O: 0 }, util: { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, hist: [], inc: {}, month: {}, tour: 0, flow: 100, disasters: false, goal: 0, areas: 2, stats: { built: 0, fires: 0, best: 0 }, seed: 1, eco: newEco2(), deal: newDeal2(), grid: {} }, o);
        for (const k of FIELDS2) f2[k].fill(0);
        frees2.clear();
        dirty2.net = dirty2.cov = dirty2.lots = true;
        warned2 = {};
        call2("reseed");
      }
      var newEco2 = () => ({ paid: { R: 9, C: 9, I: 9, O: 9 }, felt: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, in: 1, cyc: 1, wage: 1, rent: 1, burden: 1, com: 20, sick: 0.03, prod: 1, spend: 1, cust: 1, goods: 1, local: 0, tour: 0, fish: 1, port: 0, shipped: 0, oil: {}, charm: 1, sights: 0, beds: 0, toll: 0, park: 0, cars: 0, credit: 70, imp: 0, px: {}, ph: {}, mood: {}, sold: {}, stock: {}, made: {}, dug: {}, done: {}, flow: {}, lines: {}, offers: [], deals: [], rep: {}, oid: 1, fair: 90, hist: [] });
      var newDeal2 = () => ({ hold: {}, toll: 0, park: 0, sellP: 1, sellW: 1 });
      var warned2 = {};
      var dirty2 = { net: true, cov: true, lots: true };
      var at4 = (x, y) => inMap2(x = Math.floor(x), y = Math.floor(y)) ? C22.b.get(W2.bid[idx2(x, y)]) : void 0;
      function pay2(n3, why = "Building") {
        if (!C22.sandbox) C22.money -= n3;
        C22.month[why] = (C22.month[why] || 0) - n3;
        tell2("pay", n3, why);
      }
      function grant2(n3) {
        if (C22.sandbox || !n3) return;
        C22.money += n3;
        tell2("grant", n3);
      }
      var earn2 = (n3, why) => {
        if (!C22.sandbox || n3 > 0) C22.money += n3;
        C22.month[why] = (C22.month[why] || 0) + n3;
      };
      var CAPR2 = { R1: 5, R2: 30, C1: 6, C2: 24, IN: 11, OF: 28 };
      function capOf2(b) {
        if (b.s) return S2[b.s].home || 0;
        const k = ZONES2[b.z].k, a = b.w * b.d;
        return Math.round(CAPR2[k] * (k === "R1" ? 1 + (a - 1) * 0.5 : a ** 1.04) * (1 + (b.lv - 1) * (k === "R1" ? 0.16 : 0.34)));
      }
      var tier2 = (lv) => lv < 3 ? 0 : lv < 5 ? 1 : 2;
      var fits2 = (x, y, w, d) => {
        for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
          if (!owned2(i, j)) return "You do not own this land yet";
          const k = idx2(i, j);
          if (W2.water[k]) return "That is water";
          if (!W2.build[k]) return "Too steep to build";
          if (W2.edge[k] === 2) return "A canal is in the way";
          if (W2.road[k] || W2.edge[k]) return "A road is in the way";
          if (W2.over[k]) return "A bridge is in the way";
          if (W2.wire[k]) return "A power line is in the way";
          if (W2.bid[k] || W2.brim[k]) return "Something is already here";
        }
        return "";
      };
      function frontage2(x, y, w, d) {
        let best = -1, bs = 0;
        for (let k = 0; k < 4; k++) {
          let n3 = 0;
          const L2 = k % 2 ? d : w;
          for (let i = 0; i < L2; i++) {
            const a = k === 0 ? [x + i, y + d] : k === 1 ? [x + w, y + i] : k === 2 ? [x + i, y - 1] : [x - 1, y + i];
            if (inMap2(...a)) {
              const r = W2.road[idx2(...a)];
              if (r && r < 3) n3 += 1 + r * 0.1;
            }
          }
          if (n3 / L2 > bs) {
            bs = n3 / L2;
            best = k;
          }
        }
        return best;
      }
      function deposit2(x, y, kinds) {
        let other = "";
        for (let i = 0; i < W2.dep.length; i++) {
          const d = W2.dep[i];
          if (Math.hypot(d.x - x, d.y - y) > d.r) continue;
          const name = GOODS2[d.k].n.toLowerCase();
          if (!kinds.includes(d.k)) other = d.k === "stone" ? "This is stone. Build a quarry here" : `This is ${name}. Build a mine here`;
          else if ((C22.eco.dug[i] || 0) >= d.amt) other = `The ${name} here is used up`;
          else return { ...d, i, left: d.amt - (C22.eco.dug[i] || 0) };
        }
        return other || "Must stand on a mineral deposit";
      }
      function poolAt2(x, y, k) {
        let used = false;
        for (let i = 0; i < W2.pools.length; i++) {
          const p = W2.pools[i];
          if (p.k !== k || Math.hypot(p.x - x, p.y - y) > p.r) continue;
          if ((C22.eco.oil[i] || 0) >= p.amt) used = true;
          else return { i, p, left: p.amt - (C22.eco.oil[i] || 0) };
        }
        return { why: used ? "The oil here is used up" : "No oil here. Look for the dark areas." };
      }
      var frees2 = /* @__PURE__ */ new Set();
      var box3 = (b) => {
        const t3 = b.rot * Math.PI / 2;
        return { x: b.x + b.w / 2, y: b.y + b.d / 2, c: Math.cos(t3), s: Math.sin(t3), w: b.fw / 2, d: b.fd / 2 };
      };
      var boxDist2 = (q, u, v) => {
        const dx = u - q.x, dy = v - q.y, a = Math.abs(dx * q.c - dy * q.s) - q.w, b = Math.abs(dx * q.s + dy * q.c) - q.d;
        return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
      };
      function coverTiles2(q) {
        const own2 = [], brush = [], r = Math.hypot(q.w, q.d) + 0.71;
        for (let y = Math.floor(q.y - r); y <= q.y + r; y++) for (let x = Math.floor(q.x - r); x <= q.x + r; x++) {
          const dx = x + 0.5 - q.x, dy = y + 0.5 - q.y, a = Math.abs(dx * q.c - dy * q.s), b = Math.abs(dx * q.s + dy * q.c), e = 0.5 * (Math.abs(q.c) + Math.abs(q.s));
          if (a < q.w && b < q.d) own2.push(inMap2(x, y) ? idx2(x, y) : -1);
          else if (a < q.w + e - 0.06 && b < q.d + e - 0.06 && Math.abs(dx) < q.w * Math.abs(q.c) + q.d * Math.abs(q.s) + 0.44 && Math.abs(dy) < q.w * Math.abs(q.s) + q.d * Math.abs(q.c) + 0.44) brush.push(inMap2(x, y) ? idx2(x, y) : -1);
        }
        if (!own2.length) {
          const x = Math.floor(q.x), y = Math.floor(q.y), i = inMap2(x, y) ? idx2(x, y) : -1;
          own2.push(i);
          return { own: own2, brush: brush.filter((k) => k !== i) };
        }
        return { own: own2, brush };
      }
      var cells2 = (b) => {
        if (b.cells) return b.cells;
        if (b.o) {
          const t3 = coverTiles2(box3(b));
          b.brush = t3.brush.filter((i) => i >= 0);
          return b.cells = t3.own.filter((i) => i >= 0);
        }
        const a = [];
        for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) a.push(idx2(i, j));
        return b.cells = a;
      };
      var baseOf2 = (b) => {
        if (b.s && S2[b.s].rig) return 0;
        if (!b.o) return lotHeight2(b.x, b.y, b.w, b.d);
        const q = box3(b);
        let m = -9;
        for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) m = Math.max(m, land2(q.x + u * q.w * q.c + v * q.d * q.s, q.y - u * q.w * q.s + v * q.d * q.c));
        return m + 0.035;
      };
      var boxesMeet2 = (p, q) => {
        const dx = q.x - p.x, dy = q.y - p.y;
        if (dx * dx + dy * dy > (Math.hypot(p.w, p.d) + Math.hypot(q.w, q.d)) ** 2) return false;
        for (const [a, b] of [[p.c, -p.s], [p.s, p.c], [q.c, -q.s], [q.s, q.c]]) {
          const r = (o) => o.w * Math.abs(o.c * a - o.s * b) + o.d * Math.abs(o.s * a + o.c * b);
          if (Math.abs(dx * a + dy * b) > r(p) + r(q) - 0.03) return false;
        }
        return true;
      };
      var runsInto2 = (g, tw, q) => {
        const r = Math.hypot(q.w, q.d) + tw, p = project2(g, q.x, q.y);
        if (p.d > r) return false;
        const n3 = Math.ceil(g.L / 0.25), o = {};
        for (let i = 0; i <= n3; i++) {
          along2(g, g.L * i / n3, o);
          if (boxDist2(q, o.x, o.y) < tw - 0.07) return true;
        }
        return false;
      };
      var clash2 = (b, only) => {
        const q = box3(b);
        if (only) return only.some((s) => s.k < 2 && runsInto2(s.g, ROADS2[s.t].tw, q));
        for (const s of around2(q.x, q.y, Math.hypot(q.w, q.d) + 1)) if (s.k < 2 && runsInto2(s.g, ROADS2[s.t].tw, q)) return true;
        return false;
      };
      function freeOk2(cx, cy, w, d, rot, z) {
        const q = box3({ x: cx - w / 2, y: cy - d / 2, w, d, fw: w, fd: d, rot }), t3 = coverTiles2(q);
        for (const i of t3.own) {
          if (i < 0 || !owned2(i % N2, i / N2 | 0)) return "You do not own this land yet";
          if (W2.water[i]) return "That is water";
          if (!W2.build[i]) return "Too steep to build";
          if (W2.road[i] && W2.road[i] < 4) return "A road is in the way";
          if (W2.over[i]) return "A bridge is in the way";
          if (W2.wire[i]) return "A power line is in the way";
          if (W2.bid[i]) return "Something is already here";
          if (z && W2.zone[i] !== z) return "zone";
        }
        for (const i of t3.brush) {
          if (i < 0) return "You do not own this land yet";
          if (W2.water[i]) return "That is water";
          const o = W2.bid[i] && C22.b.get(W2.bid[i]);
          if (o && !o.o) return "Something is already here";
        }
        for (const s of around2(q.x, q.y, Math.hypot(q.w, q.d) + 1)) if (s.k < 2 && runsInto2(s.g, ROADS2[s.t].tw, q)) return "A road is in the way";
        for (const o of frees2) if (boxesMeet2(q, o.box ||= box3(o))) return "Something is already here";
        return "";
      }
      function facing2(hit, w, d, s = hit.s) {
        const T2 = ROADS2[hit.seg.t], o = along2(hit.seg.g, s), nx = -o.ty * hit.side, ny = o.tx * hit.side, rot = Math.atan2(-nx, -ny) / (Math.PI / 2);
        for (const e of [0.02, 0.09, 0.18, 0.3]) {
          const r = T2.tw + e + d / 2, q = { x: o.x + nx * r, y: o.y + ny * r, rot }, b = box3({ x: q.x - w / 2, y: q.y - d / 2, w, d, fw: w, fd: d, rot });
          if (!runsInto2(hit.seg.g, T2.tw, b)) return q;
        }
        return null;
      }
      var curved2 = (s) => s.k === 0 && !s.grid && ROADS2[s.t].zone;
      var record2 = (b) => [b.id, b.s || b.z, b.x, b.y, b.w, b.d, b.fw, b.fd, b.rot, b.lv, b.v, b.pop, b.job, b.hap, b.ab ? 1 : 0, b.bt, b.pw, b.wa, b.prob, b.o || 0];
      var unrecord2 = (r) => ({ id: r[0], ...typeof r[1] === "string" ? { s: r[1] } : { z: r[1] }, x: r[2], y: r[3], w: r[4], d: r[5], fw: r[6], fd: r[7], rot: r[8], lv: r[9], v: r[10], pop: r[11], job: r[12], hap: r[13], ab: r[14], bt: r[15], pw: r[16], wa: r[17], prob: r[18], o: r[19] || 0, trash: 0, bad: 0, fire: 0 });
      function setB2(b, show2) {
        b.seed ??= hash22(b.x, b.y, b.id);
        b.h ??= baseOf2(b);
        cells2(b);
        for (const k of b.cells) {
          W2.bid[k] = b.id;
          if (show2) W2.tree[k] = W2.burnt[k] = 0;
        }
        if (b.o) {
          frees2.add(b);
          for (const k of b.brush) {
            W2.brim[k]++;
            if (show2) W2.tree[k] = 0;
          }
        }
        C22.b.set(b.id, b);
        if (b.s && S2[b.s].rig) W2.rigs++;
        if (!show2) return b;
        W2.ver.tree++;
        dirty2.net = dirty2.lots = true;
        if (b.s) dirty2.cov = true;
        call2("added", b);
        return b;
      }
      function put22(b, rec) {
        if (rec) return setB2(unrecord2(rec), true);
        b.id = hook2.id ? hook2.id() : C22.nid++;
        Object.assign(b, { trash: 0, hap: 60, bad: 0, fire: 0, prob: "" });
        tell2("put", record2(b));
        return setB2(b, true);
      }
      var KINDS3 = ["stone", "coal", "iron", "rare"];
      function place2(s, x, y, rot, free3, o = 0) {
        const c = S2[s], [w, d] = !o && rot % 2 ? [c.d, c.w] : [c.w, c.d];
        if (!free3) pay2(c.cost, "Construction");
        C22.stats.built++;
        tell2("built");
        const ore = c.ore && deposit2(x + w / 2, y + d / 2, c.ore);
        return put22({ s, x, y, w, d, fw: c.w, fd: c.d, rot, o, lv: 1, v: ore?.k ? KINDS3.indexOf(ore.k) : 0, pop: 0, job: 0, bt: free3 ? 1 : 0, pw: 1, wa: 1 });
      }
      function removeB2(b, burn) {
        for (const k of cells2(b)) {
          W2.bid[k] = 0;
          if (burn) W2.burnt[k] = 1;
        }
        if (frees2.delete(b)) for (const k of b.brush) W2.brim[k]--;
        C22.b.delete(b.id);
        if (b.s && S2[b.s].rig) W2.rigs++;
        tell2("del", b.id, burn ? 1 : 0);
        dirty2.net = dirty2.lots = true;
        if (b.s) dirty2.cov = true;
        call2("removed", b, burn);
      }
      function roadOk2(x, y, t3) {
        const i = idx2(x, y);
        if (!owned2(x, y)) return "You do not own this land yet";
        if (W2.bid[i]) return "A building is in the way";
        if (W2.hwy[i]) return "The regional highway stays";
        if (W2.road[i] === t3) return "same";
        const a = corner3(x, y), b = corner3(x + 1, y), c = corner3(x, y + 1), d = corner3(x + 1, y + 1);
        if (!W2.water[i] && Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.1) return "Too steep for a road";
        return "";
      }
      function setRoad2(x, y, t3) {
        const i = idx2(x, y);
        W2.road[i] = t3;
        if (t3) {
          W2.zone[i] = 0;
          W2.tree[i] = 0;
        }
        dirty2.net = dirty2.cov = dirty2.lots = true;
        W2.ver.road++;
        W2.ver.zone++;
        W2.ver.tree++;
      }
      function access2(b, util) {
        const q = box3(b), F2 = (u, v) => [q.x + u * q.c + v * q.s, q.y - u * q.s + v * q.c], ok = (s) => s.k === 0 && ROADS2[s.t].zone && (!util || ROADS2[s.t].util);
        const L2 = [F2(0, q.d), F2(q.w, 0), F2(0, -q.d), F2(-q.w, 0)];
        for (let i = 0; i < b.fw; i++) L2.push(F2(i + 0.5 - q.w, q.d), F2(i + 0.5 - q.w, -q.d));
        for (let i = 0; i < b.fd; i++) L2.push(F2(q.w, i + 0.5 - q.d), F2(-q.w, i + 0.5 - q.d));
        for (const [x, y] of L2) {
          const n3 = nearest2(x, y, 1.5, (s) => ok(s) && project2(s.g, x, y).d < ROADS2[s.t].tw + 0.36);
          if (n3) return { s: n3.seg, p: n3.s, side: n3.side, x, y };
        }
        return null;
      }
      var live3 = (b) => b.bt >= 1 && !b.ab && !b.fire;
      var avg2 = (b, k) => {
        const a = f2[k];
        let s = 0;
        for (const i of b.cells || cells2(b)) s += a[i];
        return s / b.cells.length;
      };
      function monthly2(ahead) {
        const e = C22.eco, set = ahead ? C22.tax : e.paid, tax = {}, fund = ahead ? C22.fund : e.fund, pol = (k) => ahead ? C22.pol[k] ? 1 : 0 : e.pol[k] || 0;
        const o = { R: 0, C: 0, I: 0, O: 0, visitors: 0, sales: 0, grid: 0, duty: 0, data: 0, fees: 0, buy: 0, power: 0, water: 0, waste: 0, safety: 0, health: 0, school: 0, parks: 0, transit: 0, trade: 0, port: 0, marks: 0, roads: 0, policy: 0, staff: 0, loans: 0 };
        for (const k in set) tax[k] = set[k] * (1 - Math.max(0, set[k] - 9) * 0.028);
        const g = (v, k = 1) => 1 + (v - 1) * k * e.in, inR = g(e.wage, 0.6), inC = g(e.cust, 0.45) * g(e.prod, 0.4) * g(e.cyc, 0.5), inI = g(e.prod, 0.8) * g(e.cyc, 0.8) * (1 + e.local * 0.05), inO = g(e.prod, 0.8) * g(e.cyc, 0.6);
        for (const b of C22.b.values()) {
          if (b.bt < 1 || b.ab) continue;
          if (b.s) {
            const c = S2[b.s];
            o[c.c] -= c.up * (fund[c.c] ?? 100) / 100;
            if (c.home) o.R += b.pop * tax.R * 0.17 * inR;
          } else if (b.z <= 2) o.R += b.pop * tax.R * (0.132 + b.lv * 0.016) * inR;
          else if (b.z <= 4) o.C += b.job * tax.C * (0.2 + b.lv * 0.028) * (0.55 + b.hap / 160) * (1 + pol("shops") * 0.12) * inC;
          else if (b.z === 5) o.I += b.job * tax.I * (0.19 + b.lv * 0.02) * (1 - pol("green") * 0.1) * inI;
          else o.O += b.job * tax.O * (0.23 + b.lv * 0.032) * inO;
        }
        for (const s of list3) if (!s.hwy) o.roads -= ROADS2[s.t].up * s.g.L * [1, 2.5, 3.5][s.k] * fund.roads / 100;
        for (const s of net2.rs.values()) o.transit -= ROADS2[s.t].up * (s.g?.L || 0) * [1, 2.5, 3.5][s.k] * fund.transit / 100;
        for (const c of net2.cn) if (walled2(c)) o.port -= wayShape2(c).L * WAYS2[c.t].cost * 6e-3;
        for (const l of net2.li) o[{ power: "power", water: "water", sewer: "water", oil: "trade" }[LINES2[l.t].m]] -= Math.hypot(l.x1 - l.x0, l.y1 - l.y0) * LINES2[l.t].up;
        for (const k in POLICIES2) o.policy -= C22.pop * POLICIES2[k].per * pol(k);
        for (const l of C22.loans) o.loans -= l.pay;
        o.staff = -C22.pop * (0.1 + C22.pop / lerp2(6e4, 46e3, e.in)) * g(e.wage, 0.7);
        o.visitors = C22.tour * 0.9 * clamp2(C22.happy / 70, 0.4, 1.2) * (1 + Math.min(4, e.beds) * 0.12);
        o.sales = (e.flow.sale || 0) + (e.flow.deal || 0);
        o.buy = -(e.flow.buy || 0);
        o.grid = e.flow.grid || 0;
        o.duty = e.flow.duty || 0;
        o.data = e.flow.data || 0;
        o.fees = (e.flow.toll || 0) + (e.flow.parking || 0);
        const diff = C22.hard === 1 ? 1 : C22.hard > 1 ? 0.86 : 1.2;
        for (const k of ["R", "C", "I", "O"]) o[k] *= diff;
        o.net = 0;
        for (const k in o) if (k !== "net") o.net += o[k];
        return o;
      }
      var LOANS2 = [{ sum: 25e3, pay: 820, left: 36 }, { sum: 75e3, pay: 2450, left: 36 }, { sum: 2e5, pay: 5600, left: 48 }];
      function loan2(i) {
        const l = LOANS2[i];
        C22.loans.push({ ...l });
        C22.money += l.sum;
        tell2("loan", i);
      }
      function bond2(sum, rate) {
        C22.loans.push({ sum, pay: Math.round(sum * rate / 1200), left: 60, end: sum, rate });
        C22.money += sum;
        tell2("bond", sum, rate);
      }
      function ignite2(b) {
        if (b.fire || b.bt < 1) return;
        b.fire = 0.01;
        b.heat = 0;
        C22.stats.fires++;
        tell2("fire", b.id, 1);
        call2("fire", b);
        call2("changed", b);
      }
      var hash42 = (a) => {
        let h = 7;
        for (let i = 0; i < a.length; i++) h = Math.imul(h, 31) + Math.round(a[i] * 1e3) | 0;
        return h;
      };
      var text2 = (s) => hash42([...s].map((c) => c.charCodeAt(0) / 1e3));
      var sums2 = () => ({ road: hash42(W2.road), edge: hash42(W2.edge), over: hash42(W2.over), brim: hash42(W2.brim), net: text2(JSON.stringify(packNet2())), zone: hash42(W2.zone), bid: hash42(W2.bid), water: hash42(W2.water), H: hash42(W2.H), own: hash42(W2.own), burnt: hash42(W2.burnt), n: C22.b.size, money: Math.round(C22.money), day: C22.day, tax: JSON.stringify(C22.tax), loans: C22.loans.length, goal: C22.goal, areas: C22.areas, built: hash42([...C22.b.values()].sort((a, b) => a.id - b.id).flatMap((b) => [b.id, b.x, b.y, b.w, b.d, b.lv, b.v, Math.round(b.rot * 100), b.o ? 1 : 0, b.ab ? 1 : 0, b.fire ? 1 : 0, b.z || 9])) });
      var R3 = rng2(3);
      var reseed = () => {
        R3 = rng2(C22.seed + 11 + C22.day);
        sums22 = null;
      };
      var go = (a, b, t3) => {
        const v = a + (b - a) * 2 / t3;
        return Math.abs(b - v) < 1e-4 ? b : v;
      };
      var sums22 = null;
      var out = () => gate2()?.arms[0].s.cm;
      function settleIn(old) {
        const e = C22.eco;
        for (const k in C22.tax) e.paid[k] = e.felt[k] = C22.tax[k];
        for (const k in C22.fund) e.fund[k] = C22.fund[k];
        for (const k in C22.pol) e.pol[k] = C22.pol[k] ? 1 : 0;
        if (old) {
          e.in = 0;
          e.tour = C22.tour || 0;
        }
      }
      function follow() {
        const e = C22.eco, D = C22.deal;
        for (const k in C22.tax) {
          e.paid[k] = go(e.paid[k], C22.tax[k], 75);
          e.felt[k] = go(e.felt[k], C22.tax[k], 110);
        }
        let moved = 0;
        for (const k in C22.fund) {
          const v = go(e.fund[k], C22.fund[k], 60);
          moved = Math.max(moved, Math.abs(v - e.fund[k]));
          e.fund[k] = v;
        }
        if (moved > 0.02 && C22.day % 6 === 0) dirty2.cov = true;
        for (const k in C22.pol) e.pol[k] = go(e.pol[k] || 0, C22.pol[k] ? 1 : 0, 70);
        e.toll = go(e.toll, D.toll || 0, 60);
        e.park = go(e.park, D.park || 0, 60);
        e.in = Math.min(1, e.in + 1 / 360);
      }
      var cycle = (d) => {
        const x = d / 560 + C22.seed % 97;
        return clamp2(1 + fbm2(x, 0.5, 71, 2) * 0.28, 0.8, 1.2);
      };
      function average(homes2) {
        let p = 0, val = 0, pol = 0, crime = 0, park = 0, noise2 = 0, trash = 0;
        for (const b of homes2) {
          const n3 = b.pop;
          p += n3;
          val += avg2(b, "value") * n3;
          pol += avg2(b, "pol") * n3;
          crime += avg2(b, "crime") * n3;
          park += avg2(b, "park") * n3;
          noise2 += avg2(b, "noise") * n3;
          trash += (b.trash || 0) * n3;
        }
        p ||= 1;
        sums22 = { val: val / p, pol: pol / p, crime: crime / p, park: park / p, noise: noise2 / p, trash: trash / p };
      }
      function society(homes2) {
        const e = C22.eco, small22 = clamp2(C22.pop / 900, 0, 1);
        if (!sums22 || C22.day % 5 === 2) average(homes2);
        const a = sums22, tight = C22.workers ? clamp2(C22.jobs / C22.workers, 0.4, 1.6) : 1, free3 = C22.homes ? clamp2(1 - C22.pop / C22.homes, 0, 1) : 0.2;
        const was = e.cyc;
        e.cyc = lerp2(1, cycle(C22.day), small22);
        if (C22.pop > 600) {
          for (const [l, up, text22, tone2] of [[1.08, 1, "The region is booming. Prices, wages and demand are on the rise.", "good"], [0.92, 0, "A slump has hit the region. Trade and tax income will dip for a while.", "warn"]]) if (up ? was < l && e.cyc >= l : was > l && e.cyc <= l) call2("notify", text22, tone2, "cycle");
        }
        e.wage = go(e.wage, clamp2(1 + ((tight - 1) * 0.42 + (C22.edu - 0.33) * 0.4 + (e.cyc - 1) * 0.6) * small22, 0.6, 1.8), 150);
        e.rent = go(e.rent, clamp2(1 + ((a.val - 0.5) * 0.9 + clamp2((0.14 - free3) * 2, -0.3, 0.4) + (e.wage - 1) * 0.5) * small22, 0.45, 2), 160);
        const cs = C22.capf?.health || 0;
        e.sick = go(e.sick, clamp2(0.02 + (a.pol * 0.42 + (1 - cs) * 0.045 + a.trash * 4e-3 + clamp2(C22.sew - 1, 0, 1) * 0.05 + clamp2(e.com - 35, 0, 40) * 8e-4) * small22, 0.01, 0.35), 90);
        e.burden = e.rent * (0.62 + a.val * 0.76) / e.wage;
        e.prod = go(e.prod, clamp2(1 + ((24 - e.com) * 6e-3 - (e.sick - 0.035) * 1.1 + (C22.edu - 0.33) * 0.25 + (C22.happy - 60) * 25e-4) * small22, 0.55, 1.35), 60);
        const emp = C22.workers ? C22.employed / C22.workers : 1;
        e.spend = go(e.spend, clamp2(e.wage * (0.4 + emp * 0.6) * (1.32 - 0.32 * e.burden) * (1.09 - e.paid.R * 0.01) * (0.7 + 0.3 * e.cyc), 0.35, 1.9), 70);
        const needC = C22.jobsBy?.C || 0, buyers = C22.workers * 0.36 * e.spend + C22.tour * 0.25 + 8;
        e.cust = go(e.cust, clamp2(buyers / Math.max(12, needC), 0.4, 1.6), 45);
        const charm = clamp2(0.72 + a.park * 0.4 + (C22.happy - 50) * 8e-3 - a.pol * 1.3 - a.crime * 0.7 - clamp2(80 - C22.flow, 0, 60) * 4e-3 - e.toll * 0.03, 0.2, 1.4);
        e.charm = charm;
        const byTrain = [...C22.b.values()].filter((b) => b.s === "station" && b.st && railed2([...C22.b.values()].filter((q) => q.st)).out.has(b.id)).length;
        e.tour = go(e.tour, (e.sights || 0) * lerp2(1, charm, e.in) * lerp2(1, e.cyc, 0.5) * (1 + Math.min(0.3, byTrain * 0.12)), 130);
        C22.tour = e.tour;
      }
      function commuted(b, m) {
        const e = C22.eco;
        b.com = lerp2(b.com ?? e.com, m, 0.4);
        e.com = lerp2(e.com, m, 1 / 220);
      }
      var season = (d) => [0.25, 0.25, 0.4, 0.7, 1, 1.2, 1.5, 1.9, 2, 1.5, 0.8, 0.4][Math.floor((d + 90) / 30) % 12] / 0.992;
      function yieldOf2(b) {
        const c = S2[b.s];
        if (c.wood) {
          let n3 = 0;
          const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
          for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
            const u = Math.floor(cx + x), v = Math.floor(cy + y);
            if (x * x + y * y < 66 && inMap2(u, v)) n3 += W2.tree[idx2(u, v)];
          }
          return clamp2(n3 / 190, 0, 1.25);
        }
        if (c.crop) return clamp2(1.08 - avg2(b, "pol") * 2.4, 0.1, 1.08);
        return 1;
      }
      function add(g, n3) {
        const e = C22.eco;
        e.stock[g] = (e.stock[g] || 0) + n3;
      }
      var price2 = (g) => GOODS2[g].p * (C22.eco.px[g] ?? 1);
      function trade() {
        const e = C22.eco, D = C22.deal, way = out(), T2 = e.today = { sale: 0, buy: 0, duty: 0, grid: 0, data: 0 };
        const plants = [], has = {};
        let store2 = 0;
        let mined = 0, caught = 0, gone = 0;
        for (const b of C22.b.values()) if (b.s && live3(b)) {
          const c = S2[b.s];
          has[b.s] = (has[b.s] || 0) + 1;
          if (c.make || c.earn) plants.push([b, c]);
          store2 += c.store || 0;
        }
        const depot = has.depot, cap2 = 300 + (depot || 0) * 900 + (has.harbour || 0) * 1500 + (has.freight || 0) * 1200, made2 = {}, wants = {}, due = new Set(e.deals.map((o) => o.g));
        const ports = /* @__PURE__ */ new Set();
        let big = 0;
        for (const b of C22.b.values()) if (b.s === "harbour" && live3(b) && b.net && berthOf2(b).ok) {
          const n3 = clamp2(b.job / S2.harbour.jobs, 0, 1) * (b.pw && b.wa ? 1 : 0.15);
          b.out = 0;
          b.eff = n3;
          big += n3;
          if (n3 > 0.05) ports.add(b.net);
        }
        const pipes = links2("oil"), gang = pipes.E.length ? groups2(pipes.E) : /* @__PURE__ */ new Map(), exits = /* @__PURE__ */ new Set();
        for (const [k, g] of gang) if (k[0] === "r" && (+k.slice(1) === way || ports.has(+k.slice(1)))) exits.add(g);
        const roomFor = (g) => cap2 + (g === "oil" || g === "fuel" || g === "plastics" ? store2 : 0);
        const R222 = railed2([...C22.b.values()].filter((b) => b.s && S2[b.s].stop && live3(b)).map((b) => (b.st = S2[b.s].stop, b)));
        let rail = 0;
        for (const b of C22.b.values()) if (b.s === "freight" && b.net && R222.out.has(b.id)) {
          const n3 = clamp2(b.job / S2.freight.jobs, 0, 1) * (b.pw && b.wa ? 1 : 0.15);
          b.eff = n3;
          rail += n3;
          if (n3 > 0.05) ports.add(b.net);
        }
        e.rail = rail;
        const ship = Math.min(1, big + rail * 0.5), open2 = way || ports.size, full2 = depot || ship > 0.3;
        e.ports = big;
        e.port = go(e.port || 0, ship, 30);
        plants.sort((p, q) => (p[1].use ? 1 : 0) - (q[1].use ? 1 : 0) || (p[1].late ? 1 : 0) - (q[1].late ? 1 : 0));
        const way2 = (b, c) => {
          const g = gang.get("b" + b.id), out2 = g !== void 0 && exits.has(g);
          if (c.rig) return (b.piped = out2 ? 1 : ports.size ? 2 : 0) ? b.piped > 1 ? 0.85 : 1 : 0;
          b.piped = out2 ? 1 : 0;
          return b.net && (b.net === way || ports.has(b.net)) ? c.pool && out2 ? 1.1 : 1 : 0;
        };
        for (const [b, c] of plants) {
          const staff = c.jobs ? clamp2(b.job / c.jobs, 0, 1) : 1, eff = staff * (b.pw && b.wa ? 1 : 0.15) * way2(b, c) * lerp2(1, e.prod, 0.8);
          if (c.earn) {
            T2.data += b.out = c.earn * eff * (0.55 + C22.edu) * lerp2(1, e.cyc, 0.6);
            continue;
          }
          const good2 = c.ore ? MINERALS[b.v] : c.make[0];
          let n3 = (c.ore ? GOODS2[good2].dig : c.make[1]) * eff;
          if (c.wood || c.crop) {
            if (b.yield === void 0 || (C22.day + b.id) % 20 === 0) b.yield = yieldOf2(b);
            n3 *= b.yield * (c.crop ? season(C22.day) : 1);
          }
          if (good2 === "fish") {
            const s = e.fish ?? 1, sea2 = waters2() * 0.25;
            n3 *= berthOf2(b).ok ? Math.min(1, s * 1.5) : 0;
            caught += n3;
            b.sea = sea2;
          }
          if (c.ore) {
            const d = W2.dep[b.dep ??= under3(b)];
            const left = d ? d.amt - (e.dug[b.dep] || 0) : 0;
            if (left <= 0) {
              if (n3 > 0 && !e.done[b.id]) {
                e.done[b.id] = 1;
                call2("notify", `The ${GOODS2[good2].n.toLowerCase()} has run out at one of your mines. Bulldoze it and dig elsewhere.`, "warn", "dug");
              }
              n3 = 0;
            }
            n3 = Math.min(n3, left * 30);
            e.dug[b.dep] = (e.dug[b.dep] || 0) + n3 / 30;
            mined += n3;
          }
          if (c.pool === "oil") {
            const i = b.pl ??= poolAt2(b.x + b.w / 2, b.y + b.d / 2, "oil").i ?? -1, left = i < 0 ? 0 : W2.pools[i].amt - (e.oil[i] || 0);
            if (left <= 0) {
              if (n3 > 0 && !e.done[b.id]) {
                e.done[b.id] = 1;
                call2("notify", `The oil has run out under one of your ${c.rig ? "rigs" : "wells"}. Bulldoze it and drill elsewhere.`, "warn", "dug");
              }
              n3 = 0;
            } else {
              n3 = Math.min(n3 * clamp2(left / W2.pools[i].amt * 5, 0.3, 1), left * 30);
              e.oil[i] = (e.oil[i] || 0) + n3 / 30;
            }
          }
          for (const g in c.use) {
            const need = c.use[g] * eff / 30, alt = c.alt?.[g], own2 = due.has(g) ? 0 : Math.min(need, e.stock[g] || 0), two = alt && !due.has(alt) ? Math.min(need - own2, e.stock[alt] || 0) : 0;
            e.stock[g] = (e.stock[g] || 0) - own2;
            if (two) e.stock[alt] -= two;
            if (alt) wants[alt] = (wants[alt] || 0) + c.use[g] * eff * 0.5;
            T2.buy += (need - own2 - two) * 30 * price2(g) * (1.2 - 0.16 * e.port);
            wants[g] = (wants[g] || 0) + c.use[g] * eff;
          }
          b.out = n3;
          made2[good2] = (made2[good2] || 0) + n3;
          add(good2, n3 / 30);
        }
        e.made = made2;
        if (caught || (e.fish ?? 1) < 1) sea(caught);
        for (const o of e.deals) if (o.g !== "power") {
          const n3 = Math.min(e.stock[o.g] || 0, o.qty - o.done);
          if (n3 > 0) {
            o.done += n3;
            e.stock[o.g] -= n3;
            T2.deal = (T2.deal || 0) + n3 * o.price * 30;
          }
        }
        for (const g in GOODS2) {
          if (!GOODS2[g].dig && !made2[g] && !e.stock[g]) continue;
          const have = e.stock[g] || 0, most = roomFor(g), keep = D.hold[g] ? most : Math.min(most, wants[g] || 0), n3 = open2 ? Math.max(0, have - keep) : 0;
          if (n3 > 0) {
            const all = have - keep > 60 && !D.hold[g] ? Math.max(have / 25, (made2[g] || 0) / 30 * 1.5) : n3, q = Math.min(n3, all);
            e.stock[g] = have - q;
            T2.sale += q * 30 * price2(g) * (full2 ? 1 : 0.7) * (1 + 0.15 * e.port);
            gone += q * 30;
            e.sold[g] = lerp2(e.sold[g] || 0, q * 30, 0.06);
          } else e.sold[g] = lerp2(e.sold[g] || 0, 0, 0.06);
          if (e.stock[g] > most + 60) e.stock[g] = most + 60;
        }
        const J = C22.jobsBy || {}, mk = (J.I || 0) * 0.5 * e.prod, use2 = (J.C || 0) * 0.42 * Math.max(0.5, e.cust) + 1;
        e.goods = go(e.goods, clamp2(mk / use2 + 0.25 * e.port, 0, 2), 60);
        e.shipped = go(e.shipped || 0, ship ? (gone + Math.max(0, mk - use2)) * (0.5 + 0.5 * ship) : 0, 30);
        if (big) {
          for (const b of C22.b.values()) if (b.s === "harbour" && b.eff) b.out = e.shipped * b.eff / big;
        }
        if (open2) T2.duty = Math.max(0, mk - use2) * price2("goods") * 0.03 * (full2 ? 1.4 : 1) * (1 + 0.8 * e.port);
        e.local = go(e.local, clamp2(mined / Math.max(60, (J.I || 0) * 0.5), 0, 1), 90);
        power(has, T2);
        fees(T2);
        for (const k of ["sale", "buy", "duty", "grid", "data", "toll", "parking", "deal"]) e.flow[k] = go(e.flow[k] || 0, T2[k] || 0, 10);
      }
      function sea(n3) {
        const e = C22.eco, was = e.fish ?? 1, all = Math.max(200, waters2() * 0.25);
        e.fish = clamp2(was + (0.3 * was * (1 - was) + 4e-3 - n3 / all) / 30, 0.04, 1);
        if (was >= 0.35 && e.fish < 0.35) call2("notify", "The sea is being overfished and catches are falling. Close a fishing harbour for a while, or let fewer boats out.", "warn", "fish");
        if (was < 0.6 && e.fish >= 0.6) call2("notify", "The fish are back. Nets are full again.", "good", "fish");
      }
      var MINERALS = ["stone", "coal", "iron", "rare"];
      function under3(b) {
        const x = b.x + b.w / 2, y = b.y + b.d / 2;
        let best = -1, bd = 1e9;
        W2.dep.forEach((d, i) => {
          const r = Math.hypot(d.x - x, d.y - y) / d.r;
          if (r < bd) {
            bd = r;
            best = i;
          }
        });
        return best;
      }
      function power(has, T2) {
        const e = C22.eco, D = C22.deal, U2 = C22.util;
        const line = (s, u, per, g) => {
          const n3 = has[s] || 0, spare2 = Math.max(0, u[1] - u[0] * 1.06 - (g === "power" ? owed() : 0));
          const sell = n3 && D[g === "power" ? "sellP" : "sellW"] !== 0 ? Math.min(spare2, n3 * per) : 0;
          e.lines[g] = go(e.lines[g] || 0, sell, 20);
          T2.grid += e.lines[g] * price2(g);
          e.sold[g] = lerp2(e.sold[g] || 0, e.lines[g], 0.06);
        };
        line("gridlink", U2.pw, 300, "power");
        line("waterlink", U2.wa, 1500, "water");
        T2.buyP = (e.imp || 0) * price2("power") * 1.7;
        T2.grid -= T2.buyP;
        for (const o of e.deals) if (o.g === "power") {
          const ok = has.gridlink && U2.pw[1] - U2.pw[0] >= o.qty;
          if (ok) {
            T2.grid += o.qty * o.price;
            o.done++;
          } else o.miss = (o.miss || 0) + 1;
        }
      }
      var owed = () => C22.eco.deals.reduce((s, o) => s + (o.g === "power" ? o.qty : 0), 0);
      function fees(T2) {
        const e = C22.eco;
        let cars3 = 0;
        for (const s of list3) if (s.hwy) cars3 = Math.max(cars3, s.ld[0] + s.ld[1]);
        e.cars = go(e.cars, cars3, 60);
        T2.toll = e.cars * e.toll * 0.55 * (1 - e.toll * 0.045);
        let seats = 0;
        for (const b of C22.b.values()) if (b.z === 4 || b.z === 6) seats += b.job;
        T2.parking = seats * e.park * 0.14 * (1 - e.park * 0.05);
      }
      function market() {
        const e = C22.eco;
        for (const g in GOODS2) {
          const to = e.cyc * (1 - 0.45 * clamp2((e.sold[g] || 0) / (MARKET2(g) * (1 + 0.9 * Math.min(2, e.ports || 0))), 0, 1)) * (1 - e.toll * 0.01);
          e.mood[g] = clamp2((e.mood[g] || 0) * 0.994 + (R3() - 0.5) * 0.02, -0.3, 0.3);
          e.px[g] = go(e.px[g] ?? 1, to + e.mood[g], 60);
        }
      }
      function offers() {
        const e = C22.eco, d = C22.day;
        e.offers = e.offers.filter((o2) => o2.until > d);
        const done = (o2, ok) => {
          e.deals = e.deals.filter((q) => q !== o2);
          const t3 = TOWNS2[o2.town], name = GOODS2[o2.g].n.toLowerCase();
          e.rep[o2.town] = clamp2((e.rep[o2.town] ?? 50) + (ok ? 12 : -18), 0, 100);
          if (ok) {
            earn2(o2.bonus, "deal");
            call2("notify", `Contract done: ${name} for ${t3}. Bonus of §${o2.bonus.toLocaleString("en-US")} paid.`, "good", "deal" + o2.id);
          } else {
            earn2(-o2.fine, "deal");
            call2("notify", `You missed the contract with ${t3} for ${name}. Penalty of §${o2.fine.toLocaleString("en-US")}.`, "bad", "deal" + o2.id);
          }
        };
        for (const o2 of [...e.deals]) {
          if (o2.g === "power") {
            if ((o2.miss || 0) > 20) done(o2, false);
            else if (d >= o2.end) done(o2, true);
          } else if (o2.done >= o2.qty - 0.5) done(o2, true);
          else if (d >= o2.end) done(o2, false);
          else if (o2.end - d === 30 && o2.done < o2.qty * 0.7) call2("notify", `One month left on your ${GOODS2[o2.g].n.toLowerCase()} contract with ${TOWNS2[o2.town]}: ${Math.round(o2.done / o2.qty * 100)}% delivered.`, "warn", "deal" + o2.id);
        }
        if (d % 30 !== 12 || e.offers.length >= 3 || C22.pop < 250) return;
        const got = Object.keys(e.made || {}).filter((g2) => e.made[g2] > 3), spare2 = C22.util.pw[1] - C22.util.pw[0] - owed(), B = [...C22.b.values()].filter((b) => b.s && live3(b)).map((b) => b.s);
        const trader = B.includes("depot") || e.ports > 0.3;
        if (!trader && !B.includes("gridlink")) return;
        const pool5 = trader ? [...got, ...got, ...got] : [];
        if (B.includes("gridlink") && spare2 > 14) pool5.push("power", "power");
        if (trader && C22.lvl > 2 && R3() < 0.25) pool5.push(R3.pick(["stone", "coal", "iron", "timber", "crops"]));
        if (!pool5.length || R3() < 0.5) return;
        const g = R3.pick(pool5), town = R3.i(0, TOWNS2.length - 1), like = (e.rep[town] ?? 50) / 100, o = { id: e.oid++, g, town, until: d + 60 };
        if (g === "power") {
          o.qty = Math.max(5, Math.round(spare2 * R3.r(0.3, 0.75) / 5) * 5);
          o.days = 30 * R3.i(5, 12);
          o.price = +(price2(g) * R3.r(1.12, 1.35 + like * 0.2)).toFixed(2);
          o.bonus = Math.round(o.qty * o.price * 0.8 / 50) * 50;
        } else {
          const rate = e.made[g] || GOODS2[g].dig || 60, m = R3.r(2.5, 6);
          o.qty = Math.max(10, Math.round(rate * m * (1 + 0.3 * e.port) / 10) * 10);
          o.days = Math.round(m * 30 * R3.r(0.95, 1.6) / 10) * 10 + (e.made[g] ? 0 : 150);
          o.price = +(price2(g) * R3.r(1.1, 1.3 + like * 0.25)).toFixed(2);
          o.bonus = Math.max(200, Math.round(o.qty * o.price * R3.r(0.08, 0.18) / 100) * 100);
        }
        if (o.qty * o.price < 250) return;
        o.fine = Math.max(50, Math.round((g === "power" ? o.qty * o.price * 2 : o.qty * o.price * 0.2) / 50) * 50);
        e.offers.push(o);
        call2("notify", `${TOWNS2[town]} wants ${GOODS2[g].n.toLowerCase()}. See Contracts in the Economy panel.`, "", "offer");
      }
      function answer2(id, yes) {
        const e = C22.eco, o = e.offers.find((q) => q.id === id);
        if (!o) return false;
        e.offers = e.offers.filter((q) => q !== o);
        if (yes) e.deals = [...e.deals, { ...o, end: C22.day + o.days, done: 0, miss: 0 }];
        return true;
      }
      var EVENTS = [
        [["iron", "steel"], 0.3, "Shipyards up the coast are short of metal. Iron and steel prices are climbing.", "good"],
        [["crops", "food"], 0.3, "A poor harvest elsewhere has pushed up food prices.", "good"],
        [["coal"], -0.3, "Cheap coal from abroad is flooding the market. Prices are falling.", "warn"],
        [["timber", "furniture"], 0.28, "A building boom next door needs timber and furniture.", "good"],
        [["electronics", "rare"], 0.3, "The world is short of chips. Electronics and rare metals are in demand.", "good"],
        [["oil", "fuel", "plastics"], 0.35, "A pipeline abroad is shut. Oil, fuel and plastics are in short supply, and prices are jumping.", "good"],
        [["oil", "fuel"], -0.3, "New oil fields have opened overseas. Oil and fuel are cheap for now.", "warn"],
        [["power"], 0.3, "A neighbour's power station is down for repairs. Electricity sells high.", "good"]
      ];
      function fairs() {
        const e = C22.eco;
        if (C22.day < e.fair) return;
        const halls = [...C22.b.values()].filter((b) => b.s === "convention" && live3(b) && b.pw && b.wa);
        e.fair = C22.day + R3.i(70, 130);
        if (!halls.length) return;
        const n3 = Math.round((3500 + C22.tour * 2.2 + C22.pop * 0.05) * e.charm * R3.r(0.7, 1.5) / 100) * 100, what = R3.pick(["A book fair", "A food festival", "A car show", "A medical congress", "A games expo", "A farm show", "A film week"]);
        earn2(n3, "fair");
        call2("notify", `${what} filled the convention centre and brought in §${n3.toLocaleString("en-US")}.`, "good", "fair");
      }
      function month() {
        const e = C22.eco, m = C22.inc || {}, inn = Object.values(m).reduce((s, v) => s + Math.max(0, v), 0) / 2 + 1, debt = C22.loans.reduce((s, l) => s + (l.end ? l.end : l.pay * l.left), 0);
        e.credit = go(e.credit, clamp2(62 + clamp2((m.net || 0) / inn * 70, -40, 26) - debt / (inn * 12) * 34 + clamp2(C22.money / (inn * 4), -0.6, 1) * 18, 0, 100), 8);
        for (const g in GOODS2) {
          const h = e.ph[g] ||= [];
          h.push(Math.round((e.px[g] ?? 1) * 1e3) / 1e3);
          if (h.length > 24) h.shift();
        }
        e.hist.push([e.wage, e.rent, e.com, e.sick * 100, e.spend, e.cyc].map((v) => Math.round(v * 100) / 100));
        if (e.hist.length > 24) e.hist.shift();
        if (C22.pop > 800 && R3() < 0.05) {
          const [G22, by, text22, tone2] = R3.pick(EVENTS);
          for (const g of G22) e.mood[g] = by;
          if (G22.some((g) => e.made?.[g] > 0 || e.lines[g] > 0)) call2("notify", text22, tone2, "market");
        }
      }
      function economy(homes2) {
        follow();
        society(homes2);
        trade();
        market();
        offers();
        fairs();
        if (C22.day % 30 === 0) month();
      }
      var R22 = rng2(1);
      ev2.reseed = () => {
        R22 = rng2(C22.seed + 5);
        reseed();
        nAcc = 0;
      };
      var fresh2 = /* @__PURE__ */ new Set();
      var touch3 = (...k) => k.forEach((q) => fresh2.add(q));
      function grow(z, x, y, w, d, rot, lv = 1, o = 0) {
        const k = ZONES2[z].k, odd = !o && rot % 2;
        return put22({ z, x, y, w, d, fw: odd ? d : w, fd: odd ? w : d, rot, o, lv, v: R22.i(0, k === "R1" ? 5 : 2), pop: 0, job: 0, bt: 0, pw: 1, wa: 1 });
      }
      function network() {
        const walk2 = (key22, ok) => {
          let n3 = 0;
          for (const s of list3) s[key22] = 0;
          for (const s0 of list3) {
            if (s0[key22] || !ok(s0)) continue;
            s0[key22] = ++n3;
            const st = [s0];
            while (st.length) {
              const s = st.pop();
              for (const id of [s.a, s.b]) for (const a of net2.n.get(id).arms) if (!a.s[key22] && ok(a.s)) {
                a.s[key22] = n3;
                st.push(a.s);
              }
            }
          }
        };
        walk2("cm", () => true);
        walk2("um", (s) => ROADS2[s.t].util);
        for (const b of C22.b.values()) {
          const r = b.rt = access2(b);
          b.net = r ? r.s.cm : 0;
          b.un = !r ? 0 : r.s.um || access2(b, true)?.s.um || 0;
        }
        dirty2.net = false;
      }
      var dist;
      var tmpA;
      var tmpB;
      var wet2;
      var wetV;
      onSize2(() => {
        dist = F322();
        tmpA = F322();
        tmpB = F322();
        wet2 = F322();
        wetV = -1;
      });
      var PACE = [1.1, 1, 0.72, 0.5];
      function roadSpread(out2, src, range, str) {
        const D = /* @__PURE__ */ new Map(), q = [], pace = (s) => PACE[ROADS2[s.t].cls], at22 = /* @__PURE__ */ new Map();
        const put3 = (id, d) => {
          if (d < range && d < (D.get(id) ?? 1e9) - 1e-4) {
            D.set(id, d);
            q.push(id);
          }
        };
        for (const r of src) if (r) {
          at22.has(r.s) ? at22.get(r.s).push(r.p) : at22.set(r.s, [r.p]);
          put3(r.s.a, r.p * pace(r.s));
          put3(r.s.b, (r.s.g.L - r.p) * pace(r.s));
        }
        for (let i = 0; i < q.length; i++) {
          const n3 = net2.n.get(q[i]), d = D.get(q[i]);
          for (const a of n3.arms) put3(a.end ? a.s.a : a.s.b, d + a.s.g.L * pace(a.s));
        }
        dist.fill(1e9);
        const o = {};
        for (const s of list3) {
          const da = D.get(s.a) ?? 1e9, db = D.get(s.b) ?? 1e9, own2 = at22.get(s), c = pace(s), L2 = s.g.L;
          if (da > range && db > range && !own2 || s.k === 2) continue;
          for (let i = 0, n3 = Math.max(1, Math.round(L2)); i <= n3; i++) {
            const p = L2 * i / n3;
            let d = Math.min(da + p * c, db + (L2 - p) * c);
            if (own2) for (const e of own2) d = Math.min(d, Math.abs(p - e) * c);
            if (d >= range) continue;
            along2(s.g, p, o);
            const x = Math.floor(o.x), y = Math.floor(o.y);
            if (inMap2(x, y) && d < dist[idx2(x, y)]) dist[idx2(x, y)] = d;
          }
        }
        for (let i = 0; i < N2 * N2; i++) if (dist[i] < range) {
          const v = str * (1 - (dist[i] / range) ** 2.2);
          const x = i % N2, y = i / N2 | 0;
          for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
            const m = Math.max(Math.abs(a), Math.abs(b)), X = x + a, Y = y + b;
            if (inMap2(X, Y)) {
              const j = idx2(X, Y), w = v * (1 - m * 0.05);
              if (w > out2[j]) out2[j] = w;
            }
          }
        }
      }
      function radial(out2, cx, cy, r, v, add2 = true) {
        for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N2 - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N2 - 1, cx + r); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
          if (d < 1) {
            const i = idx2(x, y), k = v * (1 - d * d);
            out2[i] = add2 ? Math.min(1, out2[i] + k) : Math.max(out2[i], k);
          }
        }
      }
      var ferries = [];
      function bySea(a, b) {
        for (const l of ferries) for (const [p, q] of [[l.a, l.b], [l.b, l.a]]) if (p.net === a.net && q.net === b.net && live3(p) && live3(q)) {
          const r1 = route3(a.rt, p.rt), r22 = route3(q.rt, b.rt);
          if (r1 && r22) return { legs: [...r1, ...r22], mins: 6 + l.d * 0.35 };
        }
        return null;
      }
      var stations = () => [...C22.b.values()].filter((b) => b.s && S2[b.s].stop && live3(b)).map((b) => (b.st = S2[b.s].stop, b));
      function coverage() {
        for (const k of ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park"]) f2[k].fill(0);
        const by = {}, sails = /* @__PURE__ */ new Set();
        ferries = ferryLines2([...C22.b.values()].filter((b) => b.s === "ferry" && live3(b)));
        for (const l of ferries) sails.add(l.a.id).add(l.b.id);
        for (const b of C22.b.values()) if (b.s && live3(b)) {
          if (b.s === "ferry" && !sails.has(b.id)) continue;
          if (S2[b.s].stop && !railed2(stations()).ok.has(b.id)) continue;
          const c = S2[b.s], fund = (C22.eco.fund[c.c] ?? 100) / 100, ok = b.pw && b.wa ? 1 : 0.35;
          if (c.cov) {
            const k = b.s;
            (by[k] ||= { c, fund, src: [] }).src.push([b.rt, ok]);
          }
          if (c.park) radial(f2.park, b.x + b.w / 2, b.y + b.d / 2, c.park[0], c.park[1] * Math.min(1.2, 0.4 + 0.6 * fund));
        }
        for (const k in by) {
          const { c, fund, src } = by[k];
          for (const ok of [1, 0.35]) {
            const s = src.filter((q) => q[1] === ok).map((q) => q[0]);
            if (s.length) roadSpread(f2[c.cov[0]], s, c.cov[1] * Math.sqrt(fund), c.cov[2] * ok * Math.min(1, 0.35 + 0.65 * fund));
          }
        }
        dirty2.cov = false;
        touch3("fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park");
        call2("cover");
      }
      function environment() {
        touch3("pol", "noise", "traffic", "load");
        const pol = tmpA.fill(0), noi = tmpB.fill(0);
        const P3 = C22.eco.pol, clean = 1 - 0.35 * (P3.green || 0);
        for (const b of C22.b.values()) {
          if (!live3(b)) continue;
          const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
          if (b.s) {
            const c = S2[b.s];
            if (c.pol) radial(pol, cx, cy, c.pol[0], c.pol[1]);
            if (c.noise) radial(noi, cx, cy, c.noise[0], c.noise[1]);
          } else if (b.z === 5) {
            const t3 = tier2(b.lv);
            radial(pol, cx, cy, 3 + b.w, [0.42, 0.24, 0.05][t3] * clean * Math.sqrt(b.w * b.d) / 2);
            radial(noi, cx, cy, 4, [0.35, 0.25, 0.12][t3]);
          } else if (b.z === 4) radial(noi, cx, cy, 3.5, 0.16 + 0.08 * (P3.shops || 0));
          else if (b.z === 3) radial(noi, cx, cy, 2.5, 0.07);
        }
        const jam = dist.fill(0);
        f2.load.fill(0);
        for (const s of list3) {
          const l = s.ld[0] + s.ld[1], c = clamp2(busy2(s) / 1.25, 0, 1);
          for (const i of s.tiles) {
            if (c > jam[i]) jam[i] = c;
            if (l > f2.load[i]) f2.load[i] = l;
          }
        }
        for (let i = 0; i < N2 * N2; i++) {
          f2.traffic[i] = f2.load[i] ? lerp2(f2.traffic[i], jam[i], 0.5) : 0;
          if (f2.load[i] > 60) radial(noi, i % N2 + 0.5, (i / N2 | 0) + 0.5, 2.6, clamp2(f2.load[i] / 5200, 0, 0.3) * 0.35);
        }
        for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
          const i = idx2(x, y);
          let p = pol[i];
          if (W2.tree[i]) p *= 1 - 0.12 * W2.tree[i];
          f2.pol[i] = lerp2(f2.pol[i], p, 0.4);
          f2.noise[i] = lerp2(f2.noise[i], noi[i], 0.5);
        }
      }
      function value() {
        touch3("crime", "value");
        if (wetV !== W2.ver.terrain) {
          wetV = W2.ver.terrain;
          wet2.fill(0);
          for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) if (W2.water[idx2(x, y)]) {
            let edge2 = false;
            for (let k = 0; k < 4; k++) {
              const a = x + DX2[k], b = y + DY2[k];
              if (inMap2(a, b) && !W2.water[idx2(a, b)]) edge2 = true;
            }
            if (edge2) radial(wet2, x + 0.5, y + 0.5, 8, 0.9, false);
          }
        }
        const dens = tmpA.fill(0);
        for (const b of C22.b.values()) if (live3(b) && !b.s) {
          const p = b.pop + b.job;
          radial(dens, b.x + b.w / 2, b.y + b.d / 2, 5, clamp2(p / 600, 0, 0.3));
        }
        const watch2 = 1 - 0.3 * (C22.eco.pol.watch || 0), poor = clamp2(C22.eco.burden - 1.1, 0, 0.6) * C22.eco.in, idle = clamp2(1 - C22.employed / Math.max(1, C22.workers), 0, 0.5);
        for (let i = 0; i < N2 * N2; i++) {
          const sv = (f2.police[i] + f2.health[i] + f2.edu1[i] + f2.edu2[i] * 0.7 + f2.edu3[i] * 0.6 + f2.transit[i] * 0.6 + f2.fire[i] * 0.5) / 5.4;
          f2.crime[i] = lerp2(f2.crime[i], clamp2((dens[i] * 0.75 + 0.1 * (dens[i] > 0 ? 1 : 0) + (idle * 0.4 + poor * 0.3) * (dens[i] > 0.05 ? 1 : 0)) * (1 - f2.police[i] * 0.92) * watch2, 0, 1), 0.4);
          f2.value[i] = lerp2(f2.value[i], clamp2(0.24 + f2.park[i] * 0.34 + wet2[i] * 0.14 + sv * 0.42 + dens[i] * 0.16 + (W2.tree[i] ? 0.03 : 0) - f2.pol[i] * 0.55 - f2.noise[i] * 0.2 - f2.crime[i] * 0.25, 0, 1), 0.4);
        }
      }
      function utilities() {
        const net22 = {};
        const U2 = { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, G42 = (n3) => net22[n3] ||= { p: 0, w: 0, s: 0, i: 0 };
        let bought = 0;
        for (const b of C22.b.values()) if (b.s && live3(b) && b.un) {
          const c = S2[b.s], g = G42(b.un), fund = 1;
          if (c.power) {
            const p = c.power * (c.windy ? windAt(b) : 1) * fund;
            g.p += p;
            U2.pw[1] += p;
            b.out = p;
          }
          if (b.s === "gridlink" && C22.deal.buyP !== 0 && b.net === gate2()?.arms[0].s.cm) g.i += 120;
          if (c.water) {
            g.w += c.water;
            U2.wa[1] += c.water;
          }
          if (c.sewage) {
            g.s += c.sewage;
            U2.se[1] += c.sewage;
          }
          if (c.trash) U2.tr[1] += c.trash;
        }
        let chg = false;
        for (const b of C22.b.values()) {
          const people = b.pop + b.job * 0.6, a = b.w * b.d, c = b.s && S2[b.s];
          b.np = c ? c.draw ? c.draw : c.power || c.rig ? 0 : c.park ? a * 0.15 : a * 0.7 : a * 0.12 + people * (b.z === 5 ? 0.075 : 0.022);
          b.nw = c ? c.wash ? c.wash : c.water || c.power || c.rig ? 0 : a * 2 : people * 0.34 + a * 0.5;
          b.nt = c ? a * 0.4 : people * 0.085 * (1 - 0.25 * (C22.eco.pol.recycle || 0));
          if (b.ab || b.bt < 1) continue;
          U2.pw[0] += b.np;
          U2.wa[0] += b.nw;
          U2.se[0] += b.nw * 0.9;
          U2.tr[0] += b.nt;
          const g = b.un ? G42(b.un) : null;
          let pw = 0, wa = 0;
          if (g) {
            if (g.p >= b.np || !b.np) {
              g.p -= b.np;
              pw = 1;
            } else if (g.i >= b.np) {
              g.i -= b.np;
              bought += b.np;
              pw = 1;
            }
            if (g.w >= b.nw || !b.nw) {
              g.w -= b.nw;
              wa = 1;
            }
          } else if (b.s && S2[b.s].rig) pw = wa = 1;
          if (pw !== b.pw || wa !== b.wa) {
            b.pw = pw;
            b.wa = wa;
            chg = true;
            if (b.s) dirty2.cov = true;
            call2("changed", b);
          }
        }
        C22.eco.imp = bought;
        C22.util = U2;
        C22.sew = U2.se[1] ? clamp2(U2.se[0] / U2.se[1], 0, 3) : U2.se[0] > 40 ? 3 : 0;
      }
      var windAt = (b) => clamp2(0.55 + corner3(Math.floor(b.x), Math.floor(b.y)) * 0.16 + (nearWater2(Math.floor(b.x), Math.floor(b.y), Math.ceil(b.w), Math.ceil(b.d), 4) ? 0.3 : 0), 0.5, 1.5);
      var lots = [null, [], [], [], [], [], []];
      function scanLots() {
        lots = [null, [], [], [], [], [], []];
        const bent = list3.some(curved2);
        for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
          const i = idx2(x, y), z = W2.zone[i];
          if (!z || W2.bid[i] || !W2.build[i] || W2.water[i] || W2.road[i] && W2.road[i] < 4) continue;
          let sq = false;
          for (let k = 0; k < 4; k++) {
            const a = x + DX2[k], b = y + DY2[k];
            if (inMap2(a, b)) {
              const r = W2.road[idx2(a, b)];
              if (r && r < 3) {
                lots[z].push(i);
                sq = true;
                break;
              }
            }
          }
          if (!sq && bent && nearest2(x + 0.5, y + 0.5, 2.2, curved2)) lots[z].push(-i - 1);
        }
        dirty2.lots = false;
      }
      var SIZES22 = { R1: [[1, 1, 5], [1, 2, 6], [2, 2, 1.6]], R2: [[3, 3, 2], [2, 2, 5], [1, 2, 2], [1, 1, 0.6]], C1: [[2, 2, 3], [1, 2, 4], [1, 1, 3]], C2: [[3, 3, 3], [2, 2, 5], [1, 2, 1.5], [1, 1, 0.6]], IN: [[3, 3, 5], [2, 2, 5], [2, 3, 3]], OF: [[3, 3, 3], [2, 2, 5], [1, 2, 1.5], [1, 1, 0.6]] };
      var okLot = (x, y, w, d, z) => {
        for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
          if (!inMap2(i, j)) return false;
          const k = idx2(i, j);
          if (W2.zone[k] !== z || W2.bid[k] || W2.brim[k] || W2.road[k] || W2.edge[k] || W2.over[k] || !W2.build[k] || W2.water[k]) return false;
        }
        return true;
      };
      function tryGrow(z) {
        const L2 = lots[z];
        if (!L2.length) return false;
        const i = L2[R22() * L2.length | 0], x = i % N2, y = i / N2 | 0;
        if (i < 0) return growFree(z, -i - 1);
        if (W2.bid[i] || W2.zone[i] !== z) return false;
        const key22 = ZONES2[z].k;
        const dirs = [0, 1, 2, 3].filter((k2) => {
          const a = x + DX2[k2], b = y + DY2[k2];
          if (!inMap2(a, b)) return false;
          const r = W2.road[idx2(a, b)];
          return r && r < 3;
        });
        if (!dirs.length) return false;
        const k = R22.pick(dirs), opts = SIZES22[key22].map((s) => [s, s[2] * (0.3 + R22())]).sort((a, b) => b[1] - a[1]);
        for (const [[w, d]] of opts) {
          const sh = R22.i(0, w - 1);
          for (let q = 0; q < w; q++) {
            const s = (sh + q) % w;
            let X, Y, WW = w, D = d;
            if (k === 0) {
              X = x - s;
              Y = y - d + 1;
            } else if (k === 2) {
              X = x - s;
              Y = y;
            } else {
              WW = d;
              D = w;
              Y = y - s;
              X = k === 1 ? x - d + 1 : x;
            }
            if (!okLot(X, Y, WW, D, z)) continue;
            let fr2 = 0;
            for (let t3 = 0; t3 < w; t3++) {
              const a = k === 0 ? [X + t3, Y + D] : k === 2 ? [X + t3, Y - 1] : k === 1 ? [X + WW, Y + t3] : [X - 1, Y + t3];
              if (inMap2(...a) && W2.road[idx2(...a)] && W2.road[idx2(...a)] < 3) fr2++;
            }
            if (fr2 < w) continue;
            grow(z, X, Y, WW, D, k);
            return true;
          }
        }
        if (key22 === "IN" && okLot(x, y, 1, 1, z)) return false;
        return false;
      }
      function growFree(z, i) {
        if (W2.bid[i] || W2.zone[i] !== z) return false;
        const hit = nearest2(i % N2 + 0.5, (i / N2 | 0) + 0.5, 2.2, curved2);
        if (!hit) return false;
        const L2 = hit.seg.g.L, opts = SIZES22[ZONES2[z].k].map((s) => [s, s[2] * (0.3 + R22())]).sort((a, b) => b[1] - a[1]);
        for (const [[w, d]] of opts) {
          const fit = (s2) => {
            const t3 = hit.seg.trim;
            if (s2 < 0 || s2 > L2 || t3[0] > 0.05 && s2 < t3[0] + w / 2 - 0.15 || t3[1] > 0.05 && s2 > L2 - t3[1] - w / 2 + 0.15) return null;
            const q2 = facing2(hit, w, d, s2);
            return q2 && !freeOk2(q2.x, q2.y, w, d, q2.rot, z) ? q2 : null;
          };
          let s = hit.s, q = fit(s);
          for (let e = 1; !q && e < 5; e++) q = fit(s = hit.s + (e % 2 ? 1 : -1) * Math.ceil(e / 2) * 0.35);
          if (!q) continue;
          for (let e = 0; e < 30; e++) {
            const n3 = fit(s - 0.07);
            if (!n3) break;
            s -= 0.07;
            q = n3;
          }
          grow(z, q.x - w / 2, q.y - d / 2, w, d, q.rot, 1, 1);
          return true;
        }
        return false;
      }
      var nAcc = 0;
      var homes = [];
      var digs = [];
      var quays2 = [];
      var abroad = (OUT22) => quays2.length && R22() < 0.66 * C22.eco.port ? quays2[R22() * quays2.length | 0] : { rt: OUT22 };
      var works = [];
      var shops = [];
      var inds = [];
      var wpick = (L2, key22) => {
        if (!L2.length) return null;
        let best = null;
        for (let i = 0; i < 2; i++) {
          const b = L2[R22() * L2.length | 0];
          if (!best || b[key22] > best[key22] && R22() < 0.7) best = b;
        }
        return best;
      };
      var out_ = () => {
        const n3 = gate2(), a = n3?.arms[0];
        return a ? { s: a.s, p: a.end ? a.s.g.L : 0, side: 0, out: 1 } : null;
      };
      var busy2 = (s) => (s.ld[0] + s.ld[1]) / ROADS2[s.t].cap;
      function traffic_() {
        traffic();
      }
      function traffic() {
        const n3 = C22.fast ? 4 : 14, OUT22 = out_();
        for (let q = 0; q < n3; q++) {
          let a, b, kind = "car", p = R22();
          if (p < 0.5) {
            a = wpick(homes, "pop");
            b = wpick(works, "job");
          } else if (p < 0.78) {
            a = wpick(homes, "pop");
            b = wpick(shops, "job");
          } else if (p < 0.9) {
            a = wpick(digs.length && R22() < 0.4 ? digs : inds, "job");
            b = R22() < 0.5 ? wpick(shops, "job") : abroad(OUT22);
            kind = "truck";
          } else {
            a = { rt: OUT22 };
            b = wpick(R22() < 0.5 ? shops : works, "job");
          }
          if (!a || !b) continue;
          if (a.id && b.id && R22() < 0.5) {
            const b2 = p < 0.5 ? wpick(works, "job") : wpick(shops, "job");
            if (b2 && Math.hypot(b2.x - a.x, b2.y - a.y) < Math.hypot(b.x - a.x, b.y - a.y)) b = b2;
          }
          nAcc++;
          if (a.id && kind === "car" && R22() < avg2(a, "transit") * (0.45 + 0.15 * (C22.eco.pol.transit || 0))) {
            if (p < 0.5) commuted(a, 6 + 0.5 * (Math.abs(b.x - a.x) + Math.abs(b.y - a.y)));
            continue;
          }
          if (b.z === 4 || b.z === 6) {
            if (R22() < C22.eco.park * 0.045) continue;
          }
          const from = p < 0.5 ? a : null;
          if (R22() < 0.5) [a, b] = [b, a];
          let r = route3(a.rt, b.rt), mins = 3, sea2 = false;
          if (!r && a.id && b.id && a.net !== b.net && ferries.length) {
            const w = bySea(a, b);
            if (w) {
              r = w.legs;
              mins = w.mins;
              sea2 = true;
            }
          }
          if (!r) continue;
          for (const c of r) {
            const s = list3[c >> 1];
            mins += s.g.L / ROADS2[s.t].sp * 0.62 * (1 + 2.4 * clamp2(busy2(s) - 0.5, 0, 1.6));
            s.acc ||= [0, 0];
            s.acc[c & 1]++;
          }
          if (from) commuted(from, mins);
          if (!sea2) call2("path", a.id || 0, b.id || 0, kind);
        }
        if (nAcc >= 168) {
          const trips = C22.pop * 0.42 + C22.jobs * 0.25 + C22.tour * 0.4, k = trips / nAcc * 1.3;
          let tot = 0, bad2 = 0;
          for (const s of list3) {
            const n22 = s.acc || [0, 0];
            for (const d of [0, 1]) s.ld[d] = lerp2(s.ld[d], n22[d] * k, 0.4);
            s.acc = null;
            const l = (s.ld[0] + s.ld[1]) * s.g.L;
            if (s.ld[0] + s.ld[1] > 5) {
              tot += l;
              bad2 += l * clamp2(busy2(s) - 0.65, 0, 1);
            }
          }
          C22.flow = Math.round(100 * (1 - (tot ? bad2 / tot : 0)));
          nAcc = 0;
          fresh2.add("ld");
        }
      }
      var burdenOf = (p) => p > 9 ? 9 - p - (p - 9) ** 2 * 0.1 : 9 - p;
      var util0 = (b) => !b.pw || !b.wa || !b.net;
      function dayTick() {
        C22.day++;
        const d = C22.day;
        if (dirty2.net) network();
        if (dirty2.cov) coverage();
        if (dirty2.lots) scanLots();
        if (d % 2 === 0) utilities();
        if (d % 5 === 1) environment();
        if (d % 5 === 3) value();
        let pop22 = 0, hap = 0, jobs = { C: 0, I: 0, O: 0 }, cap2 = 0, hc = { health: 0, edu1: 0, edu2: 0, edu3: 0 };
        homes = [];
        works = [];
        shops = [];
        inds = [];
        let tour = 0, beds = 0, trashOver = C22.util.tr[1] < C22.util.tr[0] ? 1 - C22.util.tr[1] / C22.util.tr[0] : 0;
        for (const b of C22.b.values()) if (b.s && live3(b)) {
          const c = S2[b.s];
          if (c.cap) hc[c.cov[0]] += c.cap * (C22.eco.fund[c.c] || 100) / 100;
          if (c.tour && !(c.dock && !berthOf2(b).ok)) tour += c.tour;
          if (c.beds) beds++;
        }
        const E2 = C22.eco, soft = E2.in;
        E2.sights = tour;
        E2.beds = beds;
        digs = [];
        quays2 = [];
        for (const b of C22.b.values()) if (b.s === "harbour" && live3(b) && b.eff > 0.2 && b.rt) quays2.push(b);
        const capf = (k) => hc[k] ? clamp2(hc[k] / Math.max(1, C22.pop * (k === "health" ? 0.9 : k === "edu1" ? 0.55 : k === "edu2" ? 0.5 : 0.6)), 0, 1) : 0;
        C22.capf = { health: capf("health"), edu1: capf("edu1"), edu2: capf("edu2"), edu3: capf("edu3") };
        const unemp = C22.workers ? clamp2(1 - C22.employed / C22.workers, 0, 1) : 0, emp = C22.jobs ? clamp2(C22.workers / C22.jobs, 0, 1) : 0;
        let eduSum = 0, worst = {};
        const far2 = gate2()?.arms[0].s.cm;
        for (const b of C22.b.values()) {
          if (b.fire) continue;
          if (b.bt < 1) {
            b.bt = Math.min(1, b.bt + (b.s ? 0.2 : 0.12 + 0.25 / (b.w * b.d)));
            if (b.bt >= 1) {
              call2("changed", b);
              dirty2.cov ||= !!b.s;
            } else continue;
          }
          if (b.s && !S2[b.s].home) {
            const n3 = S2[b.s].jobs;
            if (n3) {
              b.job += clamp2((b.pw && b.wa ? n3 : n3 * 0.3) * clamp2(emp * 1.15, 0.15, 1) - b.job, -n3 * 0.02, n3 * 0.03);
              jobs.I += b.job;
              if ((d + b.id) % 4 === 0) {
                const pr = S2[b.s].rig ? b.piped ? b.job < n3 * 0.4 && b.age > 40 ? "workers" : "" : "pipe" : S2[b.s].stop && !railed2(stations()).ok.has(b.id) ? S2[b.s].stop > 1 ? "freight" : "rail" : !b.net || S2[b.s].make && b.net !== far2 && !quays2.some((q) => q.net === b.net) ? "road" : S2[b.s].dock && !berthOf2(b).ok ? "sea" : !b.pw ? "power" : !b.wa ? "water" : b.job < n3 * 0.4 && b.age > 40 ? "workers" : "";
                b.age = (b.age || 0) + 1;
                if (pr !== b.prob) {
                  b.prob = pr;
                  call2("changed", b);
                }
              }
              if (b.rt) {
                works.push(b);
                if (S2[b.s].make || b.s === "depot") digs.push(b);
              }
            }
            continue;
          }
          const cp = capOf2(b);
          if (b.ab) {
            if (R22() < 0.012) {
              removeB2(b);
            }
            continue;
          }
          if ((d + b.id) % 4 === 0) {
            const gr = clamp2((C22.pop - 90) / 260, 0, 1), t3 = {};
            const util = (b.pw ? 0 : -34) + (b.wa ? 0 : -34) + (b.net ? 0 : -30), sew = C22.sew > 1.02 ? -Math.min(16, (C22.sew - 1) * 26) * gr : 0;
            b.trash = clamp2(b.trash + (trashOver * gr > 0.02 ? trashOver * gr * 4 : -8), 0, 40);
            const cs = (k) => avg2(b, k) * (C22.capf[k] ?? 1);
            let h;
            if (b.z <= 2 || b.s) {
              const big = C22.pop > 350 ? 1 : C22.pop / 350;
              t3.Parks = avg2(b, "park") * 16;
              t3.Health = cs("health") * 15 - 5 * big;
              t3.Schools = cs("edu1") * 9 + cs("edu2") * 5 + cs("edu3") * 4 - 4 * big;
              t3.Police = -avg2(b, "crime") * 34;
              t3["Fire cover"] = avg2(b, "fire") * 6 - 3 * big;
              t3.Transit = avg2(b, "transit") * 6;
              t3.Pollution = -avg2(b, "pol") * 52;
              t3.Noise = -avg2(b, "noise") * 20;
              t3.Garbage = -b.trash * 0.5;
              t3.Sewage = sew;
              t3.Utilities = util;
              const rise = Math.max(0, C22.tax.R - E2.felt.R);
              t3.Taxes = burdenOf(E2.felt.R) * 2.4;
              t3["Tax rise"] = -Math.min(9, rise * 1.5);
              t3.Rent = clamp2((1.08 - E2.rent * (0.62 + (b.val ?? 0.5) * 0.76) / (E2.wage * (0.9 + b.lv * 0.04))) * 20, -16, 6) * soft;
              t3.Wages = clamp2((E2.wage - 1) * 14, -8, 8) * soft;
              t3.Commute = clamp2((24 - (b.com ?? E2.com)) * 0.4, -14, 4) * soft;
              t3.Illness = -clamp2((E2.sick - 0.04) * 60, 0, 12) * soft;
              t3.Jobs = -unemp * 34 + (unemp < 0.06 ? 4 : 0);
              t3.Traffic = (C22.flow - 86) * (0.22 - 0.08 * soft);
              h = 52;
              for (const k in t3) h += t3[k];
            } else {
              const zk = b.z <= 4 ? "C" : b.z === 5 ? "I" : "O";
              t3.Taxes = burdenOf(E2.felt[zk]) * 2.6;
              t3["Tax rise"] = -Math.min(9, Math.max(0, C22.tax[zk] - E2.felt[zk]) * 1.5);
              t3.Wages = clamp2((1 - E2.wage) * 14, -9, 7) * soft;
              t3.Economy = (E2.cyc - 1) * 50 * soft;
              t3.Staff = clamp2((E2.prod - 1) * 26, -9, 7) * soft;
              if (b.z !== 5) t3.Rent = clamp2((1.05 - E2.rent * (0.7 + (b.val ?? 0.5) * 0.6)) * 10, -9, 4) * soft;
              t3.Utilities = util;
              t3.Workers = (emp - 0.75) * 50;
              t3.Traffic = (C22.flow - 84) * 0.3;
              t3.Garbage = -b.trash * 0.4;
              t3.Crime = -avg2(b, "crime") * 26;
              t3["Fire cover"] = avg2(b, "fire") * 7 - 2;
              if (b.z <= 4) {
                t3.Location = avg2(b, "value") * 22 - 5;
                t3.Visitors = Math.min(10, C22.tour / 90);
                t3.Customers = clamp2((E2.cust - 1) * 16, -12, 9) * soft;
                t3.Supplies = clamp2((Math.min(1.15, E2.goods) - 0.75) * 14, -8, 4) * soft;
                if (b.z === 4) t3.Parking = -E2.park * 1.1;
                t3.Noise = 0;
              } else if (b.z === 5) {
                t3.Skills = C22.edu * 14;
                t3.Materials = E2.local * 7;
                t3.Tolls = -E2.toll * 0.7;
              } else {
                t3.Skills = C22.edu * 26 - 8;
                t3.Location = avg2(b, "value") * 18 - 5;
              }
              t3.Sewage = sew;
              h = 56;
              for (const k in t3) h += t3[k];
            }
            b.hap = lerp2(b.hap, clamp2(h + (C22.hBonus || 0), 0, 100), util < 0 ? 0.25 : 0.13);
            b.t = t3;
            b.val = avg2(b, "value");
            if (util < 0 || b.hap < 16) b.bad += 1;
            else b.bad = Math.max(0, b.bad - 2);
            const pr = !b.net ? "road" : !b.pw ? "power" : !b.wa ? "water" : b.trash > 22 ? "trash" : sew < -8 && b.id % 4 === 0 ? "sewage" : b.z > 2 && emp < 0.55 && b.id % 3 === 0 ? "workers" : b.hap < 24 ? "sad" : "";
            if (pr !== b.prob) {
              b.prob = pr;
              call2("changed", b);
            }
            if (pr) worst[pr] = (worst[pr] || 0) + 1;
            if (b.bad > 22 && d > 60) {
              b.ab = 1;
              b.pop = b.job = 0;
              b.prob = "left";
              call2("changed", b);
              continue;
            }
            const lvlNeed = [0, 0, 33, 46, 59, 72][b.lv + 1] ?? 999, sc = b.z ? score(b) : 0;
            b.sc = sc;
            b.need = b.lv < 5 ? lvlNeed : 0;
            const full2 = (b.z <= 2 ? b.pop : b.job) > cp * 0.62;
            if (b.z && b.lv < 5 && sc > lvlNeed && full2 && b.hap > 42 && R22() < 0.12) {
              const t0 = tier2(b.lv);
              b.lv++;
              call2(tier2(b.lv) !== t0 ? "remodel" : "changed", b, 1);
            } else if (b.z && b.lv > 1 && sc < lvlNeed - 30 && R22() < 0.02) {
              const t0 = tier2(b.lv);
              b.lv--;
              call2(tier2(b.lv) !== t0 ? "remodel" : "changed", b, -1);
            }
          }
          if (b.z <= 2 || b.s) {
            const want = cp * clamp2(lerp2(0.25 + b.hap / 70, 0.22 + b.hap / 80, soft), 0, 1) * (C22.dem.R > -20 ? 1 : 0.85);
            b.pop += clamp2(want - b.pop, -cp * (util0(b) ? 0.02 : 8e-3), cp * (b.pop < cp * 0.35 ? 0.05 : 0.02));
            if (b.pop < 0) b.pop = 0;
            pop22 += b.pop;
            hap += b.hap * b.pop;
            eduSum += b.pop * (avg2(b, "edu1") * C22.capf.edu1 * 0.4 + avg2(b, "edu2") * C22.capf.edu2 * 0.35 + avg2(b, "edu3") * C22.capf.edu3 * 0.25);
            if (b.rt) homes.push(b);
            cap2 += cp;
          } else {
            b.job += clamp2(cp * clamp2(0.3 + b.hap / 75, 0, 1) - b.job, -cp * (util0(b) ? 0.03 : 9e-3), cp * (b.job < cp * 0.35 ? 0.1 : 0.025));
            jobs[b.z <= 4 ? "C" : b.z === 5 ? "I" : "O"] += b.job;
            if (b.rt) {
              works.push(b);
              if (b.z <= 4) shops.push(b);
              if (b.z === 5) inds.push(b);
            }
          }
          const risk = (b.z === 5 ? 2.2 : 1) * (1 - avg2(b, "fire") * 0.85) * (1 - 0.5 * (E2.pol.smoke || 0)) * Math.sqrt(b.w * b.d);
          if (C22.pop > 260 && d > 150 && R22() < 135e-7 * risk * (C22.hard || 1)) ignite2(b);
        }
        C22.pop = Math.round(pop22);
        C22.jobsBy = jobs;
        C22.jobs = Math.round(jobs.C + jobs.I + jobs.O);
        C22.workers = Math.round(pop22 * 0.52 * (1 - clamp2(E2.sick - 0.03, 0, 0.3) * soft));
        C22.employed = Math.min(C22.workers, C22.jobs);
        C22.happy = pop22 ? hap / pop22 : 60;
        C22.edu = lerp2(C22.edu, pop22 ? eduSum / pop22 : 0, 0.05);
        C22.worst = worst;
        C22.homes = cap2;
        C22.stats.best = Math.max(C22.stats.best, C22.pop);
        economy(homes);
        demand(jobs);
        const spd = 1 + Math.sqrt(C22.pop) / 26;
        for (const [z, k] of [[1, "R"], [2, "R"], [3, "C"], [4, "C"], [5, "I"], [6, "O"]]) {
          const D = C22.dem[k];
          if (D <= 4) continue;
          let n3 = D / 100 * spd * (C22.pop < 120 ? 1.5 : 0.6);
          while (n3 > 0) {
            if (R22() < n3) tryGrow(z);
            n3--;
          }
        }
        traffic();
        budget();
        if (d % 30 === 0) monthEnd();
        level2();
      }
      function score(b) {
        const a = (k) => avg2(b, k) * (C22.capf?.[k] ?? 1), v = avg2(b, "value") * 100;
        if (b.z <= 2) return v * 0.62 + (a("edu1") * 10 + a("edu2") * 9 + a("edu3") * 8 + a("health") * 9 + a("police") * 5 + a("fire") * 4);
        if (b.z <= 4) return v * 0.6 + Math.min(16, C22.pop / 900) + a("transit") * 10 + a("fire") * 6 + a("police") * 6 + C22.edu * 14 + Math.min(8, C22.tour / 120);
        if (b.z === 5) return 18 + C22.edu * 42 + a("fire") * 12 + a("transit") * 8 + Math.min(14, C22.pop / 1200) + v * 0.12;
        return v * 0.42 + C22.edu * 46 + a("transit") * 10 + a("fire") * 5 + a("police") * 5;
      }
      function demand(j) {
        const w = C22.workers, D = C22.dem, tj = C22.jobs, oShare = clamp2(C22.edu * 0.75 - 0.05, 0, 0.42), E2 = C22.eco, k1 = (v, m) => (v - 1) * m * E2.in, cT = w * 0.36 * (1 + k1(E2.spend, 0.8)) + C22.tour * 0.25 + 8, oT = w * oShare, iT = w * (0.66 - oShare * 0.9) + 12;
        const tx3 = (k, m) => (9 - E2.felt[k] - Math.max(0, C22.tax[k] - E2.felt[k]) * 0.3) * m;
        const s = (a, b) => D[a] = lerp2(D[a], clamp2(b, -100, 100), C22.pop < 300 ? 0.12 : 0.04);
        s("R", 62 * Math.exp(-C22.pop / 260) + 105 * (tj * 1 - w) / (w + 60) + (C22.happy - 48) * 0.75 + 12 + tx3("R", 5) - (C22.homes > C22.pop * 1.25 + 60 ? 30 : 0) + k1(E2.wage, 40) - k1(E2.rent, 30));
        s("C", 115 * (cT - j.C) / (cT * 0.45 + 10) + tx3("C", 5) + k1(E2.cyc, 60));
        s("I", 115 * (iT - j.I) / (iT * 0.45 + 12) + tx3("I", 5) + k1(E2.cyc, 100) - k1(E2.wage, 25) - E2.toll * 1.5);
        s("O", C22.lvl < 5 ? 0 : 115 * (oT - j.O) / (oT * 0.45 + 14) + tx3("O", 5) + k1(E2.cyc, 80));
      }
      function budget() {
        const m = monthly2();
        C22.inc = m;
        const k = 1 / 30;
        for (const a in m) if (a !== "net" && m[a]) earn2(m[a] * k, a);
      }
      function monthEnd() {
        for (const l of C22.loans) {
          l.left--;
          if (l.left <= 0 && l.end) {
            earn2(-l.end, "loans");
            call2("notify", `A city bond has come due. §${l.end.toLocaleString("en-US")} paid back.`, "", "bond");
          } else if (l.left === 6 && l.end) call2("notify", `A bond of §${l.end.toLocaleString("en-US")} comes due in six months. Have the money ready.`, "warn", "bond");
        }
        C22.loans = C22.loans.filter((l) => l.left > 0);
        C22.hist.push([C22.day, C22.pop, Math.round(C22.money), Math.round(C22.happy), Math.round(C22.inc.net || 0), C22.flow]);
        if (C22.hist.length > 240) C22.hist.shift();
        C22.last = C22.month;
        C22.month = {};
        advise();
        if (C22.money < -5e3 && !C22.sandbox && C22.loans.length < 3) warn("broke", "The treasury is empty. Take a loan or cut spending in the Budget panel.", "bad");
        C22.hBonus = 0;
        for (const b of C22.b.values()) if (b.s && S2[b.s].happy && live3(b)) C22.hBonus += S2[b.s].happy;
        if (C22.disasters && C22.pop > 2500 && R22() < 0.03) call2("disaster", R22.pick(["tornado", "meteor", "quake"]));
      }
      function warn(k, text22, tone2) {
        if (warned2[k] && C22.day - warned2[k] < 240) return;
        warned2[k] = C22.day;
        call2("notify", text22, tone2, k);
      }
      function advise() {
        const u = C22.util, w = C22.worst || {}, n3 = C22.b.size || 1;
        if (u.pw[0] > u.pw[1] * 0.92 && u.pw[0] > 3) warn("pw", u.pw[0] > u.pw[1] ? "Parts of the city have no power. Build another plant." : "Power is nearly maxed out.", "bad");
        if (u.wa[0] > u.wa[1] * 0.92 && u.wa[0] > 10) warn("wa", u.wa[0] > u.wa[1] ? "Taps are running dry. Add a water tower or pump." : "Water supply is nearly maxed out.", "bad");
        if (C22.sew > 1.02 && C22.pop > 100) warn("se", "Sewage is backing up. Build a sewage works.", "bad");
        if (C22.pop > 100 && u.tr[0] > 10 && u.tr[0] > u.tr[1]) warn("tr", "Garbage is piling up. Build a landfill.", "bad");
        if (C22.flow < 70) warn("tf", "Drivers are stuck in jams. Upgrade the busiest roads, add a roundabout or a flyover, or build transit.", "bad");
        if (C22.workers > 80 && C22.employed < C22.workers * 0.82) warn("jb", "Unemployment is rising. Zone more shops, industry or offices.", "bad");
        if ((C22.inc.net || 0) < 0 && C22.day > 90) warn("mn", "The city is losing money each month. Check the Budget panel.", "bad");
        const E2 = C22.eco;
        if (C22.pop > 900 && E2.in > 0.4) {
          if (E2.com > 38) warn("cm", `The average trip to work takes ${Math.round(E2.com)} minutes. Bring jobs closer to homes, or speed up the roads.`, "warn");
          if (E2.burden > 1.35) warn("rn", "Rents are eating up people's pay. Zone more homes to bring them down.", "warn");
          if (E2.sick > 0.11) warn("sk", "Many people are off sick. Look at smoke, garbage and health care.", "bad");
        }
        if (C22.pop > 900 && avgPop("pol") > 0.16) warn("po", "Smoke is drifting over homes. Plant trees or move industry away.", "bad");
      }
      var avgPop = (k) => {
        let s = 0, p = 0;
        for (const b of homes) {
          s += avg2(b, k) * b.pop;
          p += b.pop;
        }
        return p ? s / p : 0;
      };
      function level2() {
        while (C22.lvl < LEVELS2.length && C22.pop >= LEVELS2[C22.lvl][0]) {
          C22.lvl++;
          const L2 = LEVELS2[C22.lvl - 1];
          if (!C22.sandbox) C22.money += L2[2];
          call2("level", C22.lvl, L2);
        }
      }
      function prime() {
        network();
        coverage();
        scanLots();
        utilities();
        environment();
        value();
        environment();
        value();
      }
      function fill(lvAt, share = 1) {
        network();
        scanLots();
        for (let z = 1; z <= 6; z++) {
          let miss = 0;
          const n0 = C22.b.size;
          while (miss < 160 && lots[z].length && C22.b.size - n0 < 2400) {
            const n3 = C22.nid;
            if (tryGrow(z)) {
              const b = C22.b.get(n3);
              if (b) {
                b.lv = clamp2(Math.round(lvAt(b)), 1, 5);
                b.bt = 1;
                if (z <= 2) b.pop = capOf2(b) * 0.85 * share;
                else b.job = capOf2(b) * 0.85 * share;
                call2("remodel", b, 0);
              }
            } else miss++;
            if (n3 % 40 === 0) scanLots();
          }
          scanLots();
        }
        prime();
      }
      var ub642 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      var unrle2 = (s, a) => {
        const u = ub642(s);
        let k = 0;
        for (let i = 0; i < u.length; i += 2) {
          a.fill(u[i + 1], k, k + u[i]);
          k += u[i];
        }
      };
      var KEYS22 = ["name", "day", "money", "sandbox", "hard", "nid", "happy", "lvl", "edu", "tax", "fund", "pol", "loans", "dem", "hist", "disasters", "goal", "areas", "stats", "seed", "pop", "jobs", "tour", "eco", "deal"];
      var edits2 = /* @__PURE__ */ new Map();
      function planTown(size) {
        const big = size > 1;
        if (big) {
          W2.own.fill(1);
          C22.areas = AN2 * AN2;
        }
        const cx = 48, cy = HALF2, x0 = big ? 21 : 37, x1 = big ? 116 : 60, y0 = OY2 + (big ? 22 : 49), y1 = OY2 + (big ? 106 : 80), step3 = big ? 7 : 6;
        W2.ver.own++;
        const free3 = (x, y) => owned2(x, y) && !W2.hwy[idx2(x, y)] && !roadOk2(x, y, 1) && !W2.water[idx2(x, y)];
        const lay2 = (x, y, t3) => {
          if (free3(x, y) && W2.road[idx2(x, y)] < t3) setRoad2(x, y, t3);
        };
        const col = [], row2 = [];
        for (let x = cx; x >= x0; x -= step3) col.push(x);
        for (let x = cx + step3; x <= x1; x += step3) col.push(x);
        for (let y = cy; y >= y0; y -= step3) row2.push(y);
        for (let y = cy + step3; y <= y1; y += step3) row2.push(y);
        const main = big ? [cy, cy - step3 * 3, cy + step3 * 3] : [cy], mainX = big ? [cx, cx + step3 * 3, cx - step3 * 2, cx + step3 * 7] : [cx];
        const bridge = (x, y, t3) => {
          if (owned2(x, y) && !W2.hwy[idx2(x, y)]) setRoad2(x, y, t3);
        };
        const xs = [Math.min(...col), Math.max(...col)], ys = [Math.min(...row2), Math.max(...row2)];
        for (const y of row2) for (let x = xs[0]; x <= xs[1]; x++) {
          const m = main.includes(y);
          if (m && big) {
            if (!roadOk2(x, y, 2) || W2.water[idx2(x, y)]) {
              if (corner3(x, y) > -2.2) bridge(x, y, 2);
            }
          } else lay2(x, y, m ? 2 : 1);
        }
        for (const x of col) for (let y = ys[0]; y <= ys[1]; y++) lay2(x, y, mainX.includes(x) ? 2 : 1);
        if (!big) for (let x = 41; x < 48; x++) lay2(x, HALF2, 2);
        trimRoads();
        const tiles = W2.road.slice();
        W2.road.fill(0);
        refreshTiles2();
        fromTiles2(tiles, W2.hwy);
        settle2((i, h) => {
          W2.H[i] = h;
          edits2.set(i, h);
        });
        refreshTiles2();
        const P3 = (s, px2, py3, rmax = 26) => {
          const py22 = py3 + OY2;
          let best = null, bd = 1e9;
          const c = S2[s];
          for (let y = Math.max(0, py22 - rmax); y < Math.min(N2, py22 + rmax); y++) for (let x = Math.max(0, px2 - rmax); x < Math.min(N2, px2 + rmax); x++) {
            const d = Math.hypot(x - px2, y - py22);
            if (d >= bd) continue;
            for (const r of c.w === c.d ? [0] : [0, 1]) {
              const w = r ? c.d : c.w, h = r ? c.w : c.d;
              if (fits2(x, y, w, h)) continue;
              const k = frontage2(x, y, w, h);
              if (k < 0 || c.w !== c.d && k % 2 !== r) continue;
              if (c.shore && !nearWater2(x, y, w, h)) continue;
              bd = d;
              best = [x, y, k];
            }
          }
          if (best) {
            place2(s, ...best, true);
          }
        };
        if (big) {
          [["spire", 62, 58], ["wheel", 70, 80], ["stadium", 36, 88], ["cityhall", 50, 60], ["museum", 60, 74], ["university", 34, 42], ["hospital", 44, 74], ["garden", 56, 50], ["policehq", 55, 68], ["firehq", 40, 58], ["high", 60, 90], ["high", 40, 34], ["park2", 52, 78], ["park2", 66, 64], ["park2", 38, 70], ["sports", 30, 58], ["school", 34, 80], ["school", 56, 36], ["school", 100, 66], ["clinic", 98, 54], ["fire", 100, 74], ["police", 96, 62], ["park2", 96, 70], ["metro", 49, 66], ["metro", 63, 66], ["metro", 49, 46], ["bus", 46, 84], ["plaza", 54, 62], ["plaza", 58, 66], ["plaza", 47, 57], ["park1", 60, 60], ["park1", 44, 66], ["park1", 70, 70], ["nuclear", 20, 100, 40], ["pump", 74, 94], ["pump", 74, 34], ["pump", 74, 50], ["pump", 74, 60], ["sewage", 24, 92], ["sewage", 27, 98], ["sewage", 22, 84], ["recycle", 26, 70], ["recycle", 24, 76], ["incinerator", 22, 62], ["wind", 90, 22], ["wind", 94, 24], ["wind", 98, 22], ["wind", 102, 25], ["solar", 106, 90]].forEach((a) => P3(...a));
        } else [["coal", 37, 50], ["watertower", 60, 50], ["watertower", 59, 79], ["watertower", 37, 79], ["watertower", 60, 66], ["watertower", 37, 70], ["wind", 60, 56], ["wind", 60, 72], ["wind", 37, 58], ["sewage", 38, 78], ["landfill", 42, 50], ["fire", 50, 67], ["police", 46, 67], ["clinic", 52, 58], ["school", 46, 73], ["park2", 50, 60], ["park1", 55, 69], ["play", 43, 73], ["plaza", 49, 63]].forEach((a) => P3(...a));
        const dist2 = (x, y) => Math.min(Math.hypot(x - 54, y - 63 - OY2), big ? Math.hypot(x - 98, y - HALF2) * 1.7 + 6 : 99);
        for (let y = y0 - 3; y <= y1 + 3; y++) for (let x = x0 - 3; x <= x1 + 3; x++) {
          if (!owned2(x, y)) continue;
          const i = idx2(x, y);
          if (W2.road[i] || W2.bid[i] || W2.water[i] || !W2.build[i]) continue;
          let z;
          const d = dist2(x, y), n3 = hash22(Math.floor((x - cx + 70) / step3), Math.floor((y - cy + 70) / step3), 4);
          if (big) z = x < 31 && y > 52 ? 5 : d < 11 ? n3 < 0.5 ? 6 : 4 : d < 19 ? n3 < 0.3 ? 4 : n3 < 0.5 ? 6 : 2 : d < 29 ? n3 < 0.16 ? 3 : 2 : n3 < 0.12 ? 3 : 1;
          else z = y < 55 + OY2 ? 5 : y < 61 + OY2 ? n3 < 0.75 ? 3 : 0 : n3 < 0.14 && d < 14 ? 3 : 1;
          W2.zone[i] = z;
        }
        W2.ver.zone++;
        W2.ver.tree++;
        const skyline = (b) => {
          const d = dist2(b.x + b.w / 2, b.y + b.d / 2);
          return big ? 5.6 - d / 8.5 + (b.seed - 0.5) * 2.2 : 1.2 + b.seed;
        };
        fill(skyline, big ? 0.9 : 0.7);
        for (let i = 0; i < N2 * N2; i++) if (W2.zone[i] && !W2.bid[i] && big && hash22(i, 5) < 0.6) W2.tree[i] = 1;
        C22.fast = true;
        for (let i = 0; i < (big ? 14 : 12); i++) dayTick();
        if (!big) {
          C22.lvl = 1;
          while (C22.lvl < LEVELS2.length && C22.pop >= LEVELS2[C22.lvl][0]) C22.lvl++;
          C22.day = 0;
          C22.month = {};
          C22.money = C22.hard < 1 ? 9e4 : 55e3;
        }
        C22.fast = false;
        W2.ver.tree++;
      }
      function trimRoads() {
        const seen3 = new Uint8Array(N2 * N2), st = [idx2(40, HALF2)];
        seen3[st[0]] = 1;
        while (st.length) {
          const c = st.pop(), x = c % N2, y = c / N2 | 0;
          for (let k = 0; k < 4; k++) {
            const a = x + DX2[k], b = y + DY2[k];
            if (inMap2(a, b)) {
              const j = idx2(a, b);
              if (W2.road[j] && !seen3[j]) {
                seen3[j] = 1;
                st.push(j);
              }
            }
          }
        }
        for (let i = 0; i < N2 * N2; i++) if (W2.road[i] && !seen3[i] && !W2.hwy[i]) W2.road[i] = 0;
        for (let q = 0; q < 8; q++) for (let i = 0; i < N2 * N2; i++) {
          if (!W2.road[i] || W2.hwy[i]) continue;
          const x = i % N2, y = i / N2 | 0;
          let n3 = 0;
          for (let k = 0; k < 4; k++) if (inMap2(x + DX2[k], y + DY2[k]) && W2.road[idx2(x + DX2[k], y + DY2[k])]) n3++;
          if (n3 < 2 && W2.water[i]) W2.road[i] = 0;
        }
        W2.ver.road++;
      }
      var raise = (i, h) => {
        W2.H[i] = h;
        edits2.set(i, h);
      };
      function unpack(s, add2) {
        setSize2(s.gen && SIZES2[s.n] ? s.n : 128);
        generate2(s.map, s.gen);
        reset2();
        edits2.clear();
        for (const k of KEYS22) if (s.c[k] !== void 0) C22[k] = s.c[k];
        C22.eco = { ...newEco2(), ...s.c.eco };
        C22.deal = { ...newDeal2(), ...s.c.deal };
        if (!s.c.eco) settleIn(true);
        unrle2(s.zone, W2.zone);
        if (s.gen) {
          const d = new Uint8Array(W2.tree.length);
          unrle2(s.tree, d);
          for (let i = 0; i < d.length; i++) if (d[i]) W2.tree[i] = d[i] - 1;
        } else unrle2(s.tree, W2.tree);
        if (s.burnt) unrle2(s.burnt, W2.burnt);
        W2.own.set(s.own);
        for (let i = 0; i < s.h.length; i += 2) {
          W2.H[s.h[i]] = s.h[i + 1];
          edits2.set(s.h[i], s.h[i + 1]);
        }
        W2.road.fill(0);
        refreshTiles2();
        if (s.net) {
          unpackNet2(s.net);
          if (!s.net.v) {
            const B = (s.b ? s.b.split(";") : []).map((q) => q.split(",").map(Number)).map((q) => [q[2] + q[12] / 2, q[3] + q[13] / 2, Math.hypot(q[12], q[13]) / 2]);
            const F2 = mend2((x, y, r) => !B.some((b) => Math.hypot(b[0] - x, b[1] - y) < r + b[2]));
            levelLand2(list3.filter((q) => F2.has(q.id)), raise);
          }
          refreshNet2();
          uncover2([...list3, ...rails2], raise);
        } else oldRoads(s);
        refreshTiles2();
        for (const k in W2.ver) W2.ver[k]++;
        if (s.b) for (const r of s.b.split(";")) {
          const p = r.split(","), q = p.map(Number), svc = isNaN(q[1]);
          if (svc && !S2[p[1]]) continue;
          const free3 = q[14] === 1 || q[2] % 1 !== 0 || q[3] % 1 !== 0, odd = !free3 && q[4] % 2;
          add2({ id: q[0], ...svc ? { s: p[1] } : { z: q[1] }, x: q[2], y: q[3], rot: q[4], lv: q[5], v: q[6], pop: q[7], job: q[8], hap: q[9], ab: q[10], bt: q[11], w: q[12], d: q[13], o: free3 ? 1 : 0, fw: odd ? q[13] : q[12], fd: odd ? q[12] : q[13] });
        }
        if (s.net && cover2([...list3, ...rails2], raise)) refreshTiles2();
        dirty2.net = dirty2.cov = dirty2.lots = true;
        prime();
      }
      function oldRoads(s) {
        const road = new Uint8Array(W2.road.length);
        unrle2(s.road, road);
        for (let i = 0; i < road.length; i++) if (road[i] > 3) road[i] = 1;
        fromTiles2(road, W2.hwy);
        settle2(raise);
      }
      var IDS = 512;
      var OWN2 = ["name", "sandbox", "hard", "tax", "fund", "pol", "disasters", "goal", "areas", "deal"];
      var SEND = ["day", "money", "pop", "jobs", "jobsBy", "workers", "employed", "happy", "lvl", "edu", "loans", "dem", "util", "inc", "month", "last", "tour", "flow", "stats", "capf", "worst", "homes", "hBonus", "sew", "nid", "eco", "grid"];
      var log = [];
      var touched2 = /* @__PURE__ */ new Set();
      var pick5 = 0;
      var quiet = true;
      var histN = -1;
      var say3 = (...a) => quiet || log.push(a);
      ev2.added = (b) => say3("add", record2(b));
      ev2.removed = (b, burn) => say3("rem", b.id, burn ? 1 : 0);
      ev2.changed = (b) => quiet || touched2.add(b);
      ev2.remodel = (b, up) => say3("mod", b.id, b.lv, up);
      ev2.path = (a, b, kind) => say3("path", a, b, kind);
      ev2.notify = (t3, tone2, k) => say3("note", t3, tone2, k);
      ev2.fire = (b) => say3("fire", b.id);
      ev2.level = (n3, L2) => say3("level", n3, L2);
      ev2.disaster = (k) => say3("dis", k);
      ev2.cover = () => say3("cover");
      var ids = () => {
        const a = C22.nid;
        C22.nid += IDS;
        return [a, C22.nid];
      };
      var scalars = (keys2) => {
        const c = {};
        for (const k of keys2) c[k] = C22[k];
        return c;
      };
      var maps2 = (all) => {
        const o = {};
        for (const k of all ? Object.keys(f2) : fresh2) {
          if (k === "load") o[k] = f2[k].slice();
          else {
            const a = f2[k], u = o[k] = new Uint8Array(N2 * N2);
            for (let i = 0; i < u.length; i++) u[i] = clamp2(a[i], 0, 1) * 255 + 0.5;
          }
        }
        fresh2.clear();
        return o;
      };
      var numbers = () => {
        const a = new Float32Array(C22.b.size * 5);
        let o = 0;
        for (const b of C22.b.values()) {
          a[o++] = b.id;
          a[o++] = b.pop;
          a[o++] = b.job;
          a[o++] = b.hap;
          a[o++] = b.bt;
        }
        return a;
      };
      var loads2 = () => {
        const a = new Float32Array(list3.length * 2);
        list3.forEach((s, i) => a.set(s.ld, i * 2));
        return a;
      };
      var raise2 = (i, h) => {
        W2.H[i] = h;
        edits2.set(i, h);
      };
      function full() {
        log = [];
        touched2.clear();
        histN = C22.hist.length;
        const c = {};
        for (const k in C22) if (k !== "b") c[k] = C22[k];
        return { full: 1, map: W2.map, size: N2, land: W2.gen, tree0: W2.tree0, ids: ids(), c, H: W2.H.slice(), net: packNet2(), ld: loads2(), zone: W2.zone.slice(), tree: W2.tree.slice(), burnt: W2.burnt.slice(), own: W2.own.slice(), hwy: W2.hwy.slice(), edits: [...edits2], b: [...C22.b.values()].map(record2), f: maps2(true) };
      }
      function load(s) {
        unpack(s, (b) => {
          b.seed = hash22(b.x, b.y, b.id);
          b.trash = b.bad = b.fire = 0;
          b.prob = "";
          b.pw = b.wa = 1;
          setB2(b);
        });
      }
      var doing = {
        new(o) {
          edits2.clear();
          setSize2(o.gen && SIZES2[o.n] ? o.n : 128);
          generate2(o.map, o.gen);
          reset2({ name: o.name || "New Brightwater", sandbox: o.mode === "sandbox", hard: o.mode === "hard" ? 1.3 : o.mode === "easy" ? 0.6 : 1, money: o.mode === "easy" ? 12e4 : o.mode === "hard" ? 45e3 : 7e4, seed: Math.random() * 1e6 | 0 });
          if (o.start === "town" || o.start === "big") {
            planTown(o.start === "big" ? 2 : 1);
            C22.goal = 99;
          } else roads2();
          return full();
        },
        title() {
          edits2.clear();
          setSize2(128);
          generate2("delta");
          reset2({ sandbox: true, seed: 4, lvl: 10, name: "Brightwater" });
          planTown(2);
          C22.fast = true;
          return full();
        },
        load(s) {
          load(s);
          return full();
        },
        grid(k, a) {
          W2[k].set(a);
          if (k === "tree") {
            for (let i = 0; i < N2 * N2; i++) if (W2.bid[i]) W2.tree[i] = 0;
          }
          dirty2.lots = true;
        },
        net(o) {
          unpackNet2(o);
          refreshNet2();
          refreshTiles2();
          dirty2.net = dirty2.cov = dirty2.lots = true;
          for (const b of [...C22.b.values()]) if (clash2(b) || b.z && cells2(b).some((i) => W2.wire[i])) removeB2(b);
        },
        height(a) {
          W2.H.set(a);
          refreshTiles2();
          W2.ver.terrain++;
          dirty2.lots = true;
        },
        put(r) {
          const n3 = unrecord2(r);
          for (const i of cells2(n3)) if (W2.bid[i]) drop2(W2.bid[i]);
          if (n3.o) {
            for (const b of [...frees2]) if (boxesMeet2(box3(b), box3(n3))) removeB2(b);
          }
          quiet = true;
          put22(null, r);
          quiet = false;
        },
        del(id, burn) {
          const b = C22.b.get(id);
          if (!b) return;
          quiet = true;
          removeB2(b, burn);
          quiet = false;
        },
        built() {
          C22.stats.built++;
        },
        pay(n3, why) {
          pay2(n3, why);
        },
        grant(n3) {
          grant2(n3);
        },
        loan(i) {
          loan2(i);
        },
        bond(sum, rate) {
          bond2(sum, rate);
        },
        answer(id, yes) {
          answer2(id, yes);
        },
        fire(id, on2) {
          const b = C22.b.get(id);
          if (!b) return;
          if (on2 && !b.fire) C22.stats.fires++;
          b.fire = on2 ? 0.01 : 0;
        },
        own(o) {
          if (JSON.stringify(o.fund) !== JSON.stringify(C22.fund)) dirty2.cov = true;
          for (const k of OWN2) C22[k] = o[k];
        },
        sel(id) {
          pick5 = id;
        },
        // the page is missing these buildings (it skipped them during an edit that was then undone)
        need(list22) {
          for (const id of list22) if (C22.b.has(id)) log.push(["add", record2(C22.b.get(id))]);
        },
        tick(n3) {
          for (let i = 0; i < n3; i++) dayTick();
          return "days";
        },
        traffic() {
          traffic_();
        }
      };
      function roads2() {
        fromTiles2(W2.road.slice(), W2.hwy);
        settle2(raise2);
        refreshTiles2();
      }
      var drop2 = (id) => {
        const b = C22.b.get(id);
        if (b) removeB2(b);
      };
      self.onmessage = (e) => {
        const { seq: seq2, gen: gen3, cmds } = e.data;
        let out2 = { ack: seq2, gen: gen3 }, days = 0;
        const t0 = performance.now();
        try {
          for (const [k, ...a] of cmds) {
            if (k === "ping") {
              out2.ready = 1;
              continue;
            }
            const whole = k === "new" || k === "load" || k === "title";
            if (whole) quiet = true;
            if (whole) C22.fast = false;
            const r = doing[k](...a);
            if (whole) {
              out2 = { ...out2, ...r };
              quiet = false;
            }
            if (r === "days") days += a[0];
            if (k === "ids") out2.ids = ids();
            if (k === "check") out2.check = sums2();
          }
          if (!out2.full && !out2.ready) {
            for (const b2 of touched2) if (C22.b.has(b2.id)) log.push(["chg", b2.id, b2.pw, b2.wa, b2.ab ? 1 : 0, b2.lv, b2.prob]);
            touched2.clear();
            out2.ev = log;
            log = [];
            out2.c = scalars(SEND);
            out2.days = days;
            if (days) out2.n = numbers();
            if (fresh2.delete("ld")) out2.ld = loads2();
            if (fresh2.size) out2.f = maps2();
            const last4 = C22.hist[C22.hist.length - 1];
            if (days && last4 && last4[0] !== histN) {
              histN = last4[0];
              out2.hist = C22.hist;
            }
            const b = pick5 && C22.b.get(pick5);
            if (b) out2.sel = { id: b.id, t: b.t, val: b.val, sc: b.sc, need: b.need, out: b.out, com: b.com, net: b.net, yield: b.yield, piped: b.piped };
          }
        } catch (err) {
          out2 = { ack: seq2, gen: gen3, err: String(err && err.stack || err) };
        }
        out2.ms = performance.now() - t0;
        const mv2 = [];
        for (const v of [out2.n, out2.H, ...Object.values(out2.f || {})]) if (v) mv2.push(v.buffer);
        self.postMessage(out2, mv2);
      };
      doing.ids = doing.check = () => {
      };
    })();
  }

  // src/save.js
  var save_exports = {};
  __export(save_exports, {
    KEYS2: () => KEYS2,
    SLOTS: () => SLOTS,
    connect: () => connect,
    edits: () => edits,
    list: () => list2,
    pack: () => pack,
    save: () => save,
    unrle: () => unrle,
    unzip: () => unzip,
    zip: () => zip
  });
  var b64 = (u) => {
    let s = "";
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(s);
  };
  var ub64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  var rle = (a) => {
    const o = [];
    for (let i = 0; i < a.length; ) {
      let n3 = 1;
      while (n3 < 255 && a[i + n3] === a[i]) n3++;
      o.push(n3, a[i]);
      i += n3;
    }
    return b64(Uint8Array.from(o));
  };
  var unrle = (s, a) => {
    const u = ub64(s);
    let k = 0;
    for (let i = 0; i < u.length; i += 2) {
      a.fill(u[i + 1], k, k + u[i]);
      k += u[i];
    }
  };
  var KEYS2 = ["name", "day", "money", "sandbox", "hard", "nid", "happy", "lvl", "edu", "tax", "fund", "pol", "loans", "dem", "hist", "disasters", "goal", "areas", "stats", "seed", "pop", "jobs", "tour", "eco", "deal"];
  var edits = /* @__PURE__ */ new Map();
  function pack() {
    const c = {};
    for (const k of KEYS2) c[k] = C2[k];
    const r1 = (n3) => Math.round(n3 * 10) / 10, r33 = (n3) => Math.round(n3 * 1e4) / 1e4;
    const wood = W.gen && W.tree0 ? W.tree.map((v, i) => v === W.tree0[i] ? 0 : v + 1) : W.tree;
    return { v: 1, map: W.map, ...W.gen ? { n: N, gen: W.gen } : {}, at: Date.now(), c, net: packNet(), zone: rle(W.zone), tree: rle(wood), burnt: rle(W.burnt), own: [...W.own], h: [...edits].flatMap(([k, v]) => [k, Math.round(v * 100) / 100]), b: [...C2.b.values()].map((b) => [b.id, b.s || b.z, b.o ? r33(b.x) : b.x, b.o ? r33(b.y) : b.y, b.o ? r33(b.rot) : b.rot, b.lv, b.v, r1(b.pop), r1(b.job), r1(b.hap), b.ab ? 1 : 0, r1(b.bt), b.w, b.d, ...b.o ? [1] : []].join()).join(";") };
  }
  var PRE = "brightwater.save.";
  var cloud = null;
  var base = "";
  var SLOTS = ["auto", "1", "2", "3"];
  var meta = (s) => ({ name: s.c.name, pop: s.c.pop, day: s.c.day, at: s.at, map: s.map, sandbox: !!s.c.sandbox });
  async function connect() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.("db"), window.claude?.use?.("user")]);
      const id = await user?.id?.();
      if (db && id) {
        cloud = db;
        base = "data/users/" + id;
        return true;
      }
    } catch {
    }
    return false;
  }
  var busy = {};
  var LIMIT = 25e4;
  var through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
  var zip = async (t3) => "gz:" + b64(await through(new TextEncoder().encode(t3), new CompressionStream("gzip")));
  var unzip = async (t3) => t3.startsWith("gz:") ? new TextDecoder().decode(await through(ub64(t3.slice(3)), new DecompressionStream("gzip"))) : t3;
  async function save(slot, s = pack()) {
    let ok = false;
    const txt = JSON.stringify(s);
    try {
      localStorage.setItem(PRE + slot, txt);
      ok = true;
    } catch {
    }
    if (cloud && !busy[slot]) {
      busy[slot] = 1;
      try {
        const data = txt.length < LIMIT ? txt : await zip(txt);
        if (data.length < LIMIT) {
          await cloud.collection(base).doc("slot-" + slot).set({ ...meta(s), data });
          ok = true;
        }
      } catch {
      }
      busy[slot] = 0;
    }
    return ok;
  }
  async function list2() {
    const out = {};
    for (const k of SLOTS) {
      try {
        const t3 = localStorage.getItem(PRE + k);
        if (t3) {
          const s = JSON.parse(t3);
          out[k] = { ...meta(s), get: () => s };
        }
      } catch {
      }
    }
    if (cloud) try {
      const q = await Promise.race([cloud.collection(base).get(), new Promise((_, r) => setTimeout(r, 6e3))]);
      for (const d of q.docs) {
        const m = d.data(), k = d.id.replace("slot-", "");
        if (SLOTS.includes(k) && (!out[k] || out[k].at < m.at)) out[k] = { name: m.name, pop: m.pop, day: m.day, at: m.at, map: m.map, get: async () => JSON.parse(await unzip(m.data)) };
      }
    } catch {
    }
    return out;
  }

  // src/check.js
  var hash4 = (a) => {
    let h = 7;
    for (let i = 0; i < a.length; i++) h = Math.imul(h, 31) + Math.round(a[i] * 1e3) | 0;
    return h;
  };
  var text = (s) => hash4([...s].map((c) => c.charCodeAt(0) / 1e3));
  var sums = () => ({ road: hash4(W.road), edge: hash4(W.edge), over: hash4(W.over), brim: hash4(W.brim), net: text(JSON.stringify(packNet())), zone: hash4(W.zone), bid: hash4(W.bid), water: hash4(W.water), H: hash4(W.H), own: hash4(W.own), burnt: hash4(W.burnt), n: C2.b.size, money: Math.round(C2.money), day: C2.day, tax: JSON.stringify(C2.tax), loans: C2.loans.length, goal: C2.goal, areas: C2.areas, built: hash4([...C2.b.values()].sort((a, b) => a.id - b.id).flatMap((b) => [b.id, b.x, b.y, b.w, b.d, b.lv, b.v, Math.round(b.rot * 100), b.o ? 1 : 0, b.ab ? 1 : 0, b.fire ? 1 : 0, b.z || 9])) });

  // src/link.js
  var OWN = ["name", "sandbox", "hard", "tax", "fund", "pol", "disasters", "goal", "areas", "deal"];
  var GRIDS = { zone: "zone", tree: "tree", burnt: "tree", own: "own" };
  var L = { mode: "", ms: 0, tick: 0, wait: 0, onDays: null };
  var port = null;
  var seq = 0;
  var gen = 0;
  var queue = [];
  var owing = [];
  var sent = {};
  var own = "";
  var pool4 = [];
  var asked = null;
  var netSeq = 0;
  var askIds = false;
  var hold = true;
  var ack = 0;
  var post = (cmds, move) => {
    port.postMessage({ seq: ++seq, gen, cmds }, move || []);
    return seq;
  };
  function inline() {
    const me = { postMessage: (d) => setTimeout(() => port.onmessage({ data: d }), 0) };
    sim_worker_default(me);
    return { postMessage: (d) => setTimeout(() => me.onmessage({ data: d }), 0), terminate() {
    } };
  }
  async function connectSim() {
    const ping = (p, ms) => new Promise((ok, no) => {
      const t3 = setTimeout(() => no(new Error("slow")), ms);
      p.onerror = (e) => {
        clearTimeout(t3);
        no(e);
      };
      p.onmessage = () => {
        clearTimeout(t3);
        ok();
      };
      p.postMessage({ seq: 0, gen: -1, cmds: [["ping"]] });
    });
    try {
      if (/[?&]noworker/.test(location.search)) throw 0;
      const url = URL.createObjectURL(new Blob(["(" + sim_worker_default.toString() + ")(self)"], { type: "text/javascript" }));
      const w = new Worker(url);
      await ping(w, 8e3);
      port = w;
      L.mode = "worker";
    } catch {
      port = inline();
      port.onmessage = null;
      L.mode = "page";
    }
    port.onmessage = (e) => receive(e.data);
    port.onerror = (e) => {
      console.error("simulation", e.message || e);
      asked?.no(e);
    };
  }
  function ask(kind, arg) {
    gen++;
    hold = true;
    queue = [];
    L.wait = 0;
    asked?.no?.(new Error("replaced"));
    return new Promise((ok, no) => {
      asked = { ok, no };
      post([[kind, arg]]);
    });
  }
  function adopt(s, add) {
    const cmd = hook.cmd;
    hook.cmd = null;
    setSize(s.size);
    W.map = s.map;
    W.gen = s.land;
    W.tree0 = s.tree0;
    W.H.set(s.H);
    for (const k of ["zone", "tree", "burnt", "own", "hwy"]) W[k].set(s[k]);
    W.bid.fill(0);
    W.brim.fill(0);
    net.s.clear();
    unpackNet(s.net);
    refreshNet();
    loads(s.ld);
    refreshTiles();
    reset();
    Object.assign(C2, s.c);
    edits.clear();
    for (const [k, v] of s.edits) edits.set(k, v);
    for (const r of s.b) add(unrecord(r));
    for (const k in W.ver) W.ver[k]++;
    maps(s.f);
    pool4 = [s.ids];
    askIds = false;
    queue = [];
    owing = [];
    L.wait = 0;
    for (const k in GRIDS) sent[k] = W.ver[GRIDS[k]];
    sent.net = net.ver;
    sent.terrain = W.ver.terrain;
    sent.H = W.H.slice();
    own = ownText();
    hold = false;
    hook.cmd = cmd;
  }
  var ownText = () => JSON.stringify(Object.fromEntries(OWN.map((k) => [k, C2[k]])));
  hook.cmd = (c) => {
    if (hold) return;
    queue.push(c);
    const n3 = c[0] === "pay" ? -c[1] : c[0] === "grant" ? c[1] : c[0] === "loan" ? LOANS[c[1]].sum : c[0] === "bond" ? c[1] : 0;
    if (n3 && !(c[0] === "pay" && C2.sandbox)) owing.push({ seq: seq + 1, n: n3, loan: c[0] === "loan" || c[0] === "bond" });
    if (c[0] === "answer") owing.push({ seq: seq + 1, n: 0, eco: 1 });
  };
  hook.id = () => {
    while (pool4.length && pool4[0][0] >= pool4[0][1]) pool4.shift();
    const left = pool4.reduce((s, p) => s + p[1] - p[0], 0);
    if (left < 200 && !askIds) {
      askIds = true;
      queue.push(["ids"]);
    }
    return pool4.length ? pool4[0][0]++ : 1e7 + (Math.random() * 6e6 | 0);
  };
  var compare = () => new Promise((ok) => {
    queue.push(["check"]);
    L.check = (w) => ok([sums(), w]);
    flush();
  });
  var changed = (a, b) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return true;
    return false;
  };
  function flush(days = 0, traffic = false) {
    if (hold || !port) return;
    const c = [];
    if (sent.terrain !== W.ver.terrain || L.ground) {
      sent.terrain = W.ver.terrain;
      L.ground = false;
      if (changed(sent.H, W.H)) c.push(["height", sent.H = W.H.slice()]);
    }
    if (sent.net !== net.ver) {
      sent.net = net.ver;
      netSeq = seq + 1;
      c.push(["net", packNet()]);
    }
    for (const k in GRIDS) if (sent[k] !== W.ver[GRIDS[k]]) {
      sent[k] = W.ver[GRIDS[k]];
      c.push(["grid", k, W[k].slice()]);
    }
    c.push(...queue);
    queue = [];
    const o = ownText();
    if (o !== own) {
      own = o;
      c.push(["own", JSON.parse(o)]);
    }
    if (days) {
      c.push(["tick", days]);
      L.wait += days;
    }
    if (traffic) c.push(["traffic"]);
    if (c.length) post(c);
  }
  var watch = (id) => {
    if (!hold) queue.push(["sel", id]);
  };
  function loads(a) {
    if (a?.length === list.length * 2) list.forEach((s, i) => s.ld = [a[i * 2], a[i * 2 + 1]]);
  }
  function maps(o) {
    for (const k in o) {
      const a = f[k], u = o[k];
      if (u instanceof Float32Array) a.set(u);
      else for (let i = 0; i < u.length; i++) a[i] = u[i] / 255;
    }
  }
  var free2 = (b) => {
    for (const i of cells(b)) if (W.bid[i] || W.over[i] || b.z && W.wire[i] || !b.o && (W.road[i] || W.edge[i] || W.brim[i])) return false;
    if (!b.o) return true;
    if (clash(b)) return false;
    const q = box(b);
    for (const o of frees) if (boxesMeet(q, box(o))) return false;
    return true;
  };
  var news = {
    add(r) {
      const b = unrecord(r);
      if (free2(b)) setB(b, true);
    },
    rem(b, burn) {
      removeB(b, burn);
    },
    mod(b, lv, up) {
      const was = modelId(b);
      b.lv = lv;
      ev[modelId(b) === was ? "changed" : "remodel"]?.(b, up);
    },
    chg(b, pw, wa, ab, lv, prob2) {
      Object.assign(b, { pw, wa, ab, lv, prob: prob2 });
      ev.changed?.(b);
    },
    fire(b) {
      ignite(b);
    }
  };
  function receive(m) {
    if (m.gen !== gen) return;
    if (m.err) {
      console.error("simulation", m.err);
      L.wait = 0;
      asked?.no(new Error(m.err));
      asked = null;
      return;
    }
    L.ms = m.ms;
    ack = m.ack;
    if (m.full) {
      const a = asked;
      asked = null;
      a?.ok(m);
      return;
    }
    if (hold) return;
    if (m.check) L.check?.(m.check);
    if (m.ids) {
      pool4.push(m.ids);
      askIds = false;
    }
    const cmd = hook.cmd;
    hook.cmd = null;
    const lostIds = [];
    try {
      owing = owing.filter((o) => o.seq > ack);
      const { money: money2, loans, eco: eco2, ...c } = m.c;
      Object.assign(C2, c);
      C2.money = money2 + owing.reduce((s, o) => s + o.n, 0);
      if (!owing.some((o) => o.loan)) C2.loans = loans;
      if (!owing.some((o) => o.eco)) C2.eco = eco2;
      if (m.hist) C2.hist = m.hist;
      if (m.f) maps(m.f);
      if (m.ld && ack >= netSeq) loads(m.ld);
      for (const [k, id, ...a] of m.ev) {
        if (k === "add") news.add(id);
        else if (news[k]) {
          const b = C2.b.get(id);
          if (b) news[k](b, ...a);
        } else if (k === "path") ev.path?.(id, ...a);
        else ev[{ note: "notify", level: "level", dis: "disaster", cover: "cover" }[k]]?.(id, ...a);
      }
      if (m.n) {
        const a = m.n;
        for (let i = 0; i < a.length; i += 5) {
          const b = C2.b.get(a[i]);
          if (!b) {
            lostIds.push(a[i]);
            continue;
          }
          b.pop = a[i + 1];
          b.job = a[i + 2];
          b.hap = a[i + 3];
          const bt = a[i + 4];
          if (bt !== b.bt) {
            b.bt = bt;
            if (bt >= 1) ev.changed?.(b);
          }
        }
      }
      if (m.n && ack === seq && !queue.length && (lostIds.length || C2.b.size !== m.n.length / 5)) {
        const there = /* @__PURE__ */ new Set();
        for (let i = 0; i < m.n.length; i += 5) there.add(m.n[i]);
        for (const b of [...C2.b.values()]) if (!there.has(b.id)) removeB(b);
        if (lostIds.length) queue.push(["need", lostIds]);
        L.fixed = (L.fixed || 0) + 1;
      }
      if (m.sel) {
        const b = C2.b.get(m.sel.id);
        if (b) Object.assign(b, m.sel);
      }
    } finally {
      hook.cmd = cmd;
    }
    if (m.days) {
      L.wait = Math.max(0, L.wait - m.days);
      L.tick = m.ms / m.days;
      L.onDays?.();
    }
  }

  // src/smooth.js
  var KEY = "brightwater.smooth";
  var FLOOR = 0.6;
  var LOW = 45;
  var AIM = 54;
  var read = () => {
    try {
      return localStorage.getItem(KEY) !== "0";
    } catch {
      return true;
    }
  };
  var smooth = { on: read(), told: "" };
  var clock3 = 0;
  var t = 0;
  var n = 0;
  var skip = 3;
  var good = 0;
  var bad = 0;
  var cap = 1;
  var capEnd = 0;
  var raised = -99;
  var before = 0;
  var useless = 0;
  var rest = 0;
  var step2 = null;
  function smoothOn(v) {
    smooth.on = v;
    try {
      localStorage.setItem(KEY, v ? "1" : "0");
    } catch {
    }
    fresh();
    setScale(1);
  }
  function fresh() {
    t = n = good = bad = before = useless = rest = 0;
    cap = 1;
    skip = 2;
  }
  var onStep = (f2) => step2 = f2;
  function govern(real) {
    if (document.visibilityState !== "visible" || real > 1.5) {
      t = n = 0;
      return;
    }
    clock3 += real;
    t += real;
    n++;
    if (t < 1) return;
    const fps2 = n / t, s = R.scale;
    t = n = 0;
    if (skip > 0) {
      skip--;
      return;
    }
    if (before) {
      useless = fps2 < before * 1.06 ? useless + 1 : 0;
      before = 0;
      if (useless > 1) {
        useless = 0;
        rest = clock3 + 60;
        skip = 2;
        setScale(1);
        return;
      }
    }
    if (clock3 > capEnd) cap = 1;
    const can = smooth.on && clock3 > rest && s > FLOOR;
    if (fps2 < LOW && can) {
      if (clock3 - raised < 8) {
        cap = s - 0.05;
        capEnd = clock3 + 120;
      }
      before = fps2;
      good = 0;
      skip = 1;
      setScale(Math.max(FLOOR, s * Math.max(0.75, Math.sqrt(fps2 / AIM))));
      return;
    }
    bad = fps2 < (smooth.on ? 38 : 26) && !can ? bad + 1 : 0;
    if (bad >= 4) {
      bad = 0;
      const q = ["ultra", "high", "medium", "low"], i = q.indexOf(R.quality);
      if (i < 3 && R.auto) {
        setQuality(q[i + 1]);
        setScale(1);
        fresh();
        step2?.(R.quality, true);
      } else if (i < 3 && smooth.told !== R.quality) step2?.(smooth.told = R.quality, false);
      return;
    }
    good = fps2 > 57 && s < cap - 0.01 ? good + 1 : 0;
    if (good >= 6) {
      good = 0;
      raised = clock3;
      skip = 1;
      setScale(Math.min(cap, s + 0.1));
    }
  }
  function firstQuality(mobile) {
    let g = "";
    try {
      const gl = document.createElement("canvas").getContext("webgl2"), e = gl.getExtension("WEBGL_debug_renderer_info");
      g = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
    }
    if (/swiftshader|llvmpipe|basic render|HD Graphics(?! \d{4}.*RTX)/i.test(g) && !/UHD|Iris|Xe/i.test(g)) return "low";
    if (mobile || /Intel(?!.*Arc\(TM\) [AB]\d)|Radeon\(TM\) Graphics|Vega \d+ Graphics|Mali|Adreno|PowerVR/i.test(g)) return "medium";
    return "high";
  }

  // src/perf.js
  var KEY2 = "brightwater.perf";
  var times = [];
  var box2 = null;
  var on = false;
  var t2 = 0;
  var n2 = 0;
  var tri = 0;
  var top = 0;
  var calls = 0;
  var last2 = {};
  var store = (v) => {
    try {
      if (v === void 0) return localStorage.getItem(KEY2) === "1";
      localStorage.setItem(KEY2, v ? "1" : "0");
    } catch {
    }
    return false;
  };
  var M2 = (v) => v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : Math.round(v / 1e3) + "k";
  var perfOn = () => on;
  function showPerf(v, keep = true) {
    on = v;
    box2 ||= document.querySelector("#perf");
    box2.hidden = !v;
    t2 = n2 = tri = top = calls = times.length = 0;
    if (keep) store(v);
    const c = document.querySelector("#o-perf");
    if (c) c.checked = v;
  }
  var initPerf = () => showPerf(store(), false);
  function perfFrame(dt) {
    if (!on) return;
    const i = R.r.info.render;
    n2++;
    t2 += dt;
    tri += i.triangles;
    calls += i.calls;
    if (i.triangles > top) top = i.triangles;
    if (dt < 1) times.push(dt);
    if (times.length > 400) times.splice(0, times.length - 300);
    if (t2 < 0.5) return;
    const s = times.slice().sort((a, b) => b - a);
    last2 = { fps: n2 / t2, low: 1 / (s[Math.floor(s.length * 0.01)] || t2 / n2), tri: tri / n2, top, calls: calls / n2 };
    t2 = n2 = tri = top = calls = 0;
    const c = R.r.domElement;
    box2.querySelector("b").textContent = (last2.fps < 10 ? last2.fps.toFixed(1) : Math.round(last2.fps)) + " fps";
    box2.querySelector("p").textContent = [`${M2(last2.tri)} triangles`, `${M2(last2.top)} at most`, `${Math.round(last2.calls)} draw calls`, `lowest ${Math.round(last2.low)} fps`, `${R.quality[0].toUpperCase() + R.quality.slice(1)}, ${c.width}×${c.height}${R.scale < 1 ? ` (${Math.round(R.scale * 100)}%)` : ""}`, `city update ${L.tick.toFixed(1)} ms${L.mode === "worker" ? "" : " (on page)"}`].join("\n");
  }
  function gpu() {
    try {
      const g = R.r.getContext(), e = g.getExtension("WEBGL_debug_renderer_info");
      return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER);
    } catch {
      return "unknown";
    }
  }
  async function copyPerf(btn) {
    const c = R.r.domElement, text2 = `Brightwater: ${Math.round(last2.fps || 0)} fps (lowest ${Math.round(last2.low || 0)}), ${M2(last2.tri || 0)} triangles (most ${M2(last2.top || 0)}), ${Math.round(last2.calls || 0)} draw calls
${R.quality} graphics, ${c.width}x${c.height}${R.scale < 1 ? ` (${Math.round(R.scale * 100)}% resolution)` : ""}, ${P2.on ? P2.car ? "driving" : "walking" : "city view, zoom " + Math.round(R.c.dist)}
${C2.b.size} buildings, ${C2.pop} residents, city update ${L.tick.toFixed(1)} ms in ${L.mode}
Graphics card: ${gpu()}
${navigator.hardwareConcurrency || "?"} processor threads, ${navigator.deviceMemory || "?"} GB memory or more, ${/Firefox|Edg|Chrome|Safari/.exec(navigator.userAgent)?.[0].replace("Edg", "Edge") || "other"} browser`;
    const say3 = (s) => {
      btn.textContent = s;
      setTimeout(() => btn.textContent = "Copy report", 1800);
    };
    try {
      await navigator.clipboard.writeText(text2);
      say3("Copied");
    } catch {
      const a = document.createElement("textarea");
      a.value = text2;
      document.body.append(a);
      a.select();
      say3(document.execCommand("copy") ? "Copied" : "Could not copy");
      a.remove();
    }
  }

  // src/lay.js
  var lay_exports = {};
  __export(lay_exports, {
    RING: () => RING,
    applyNet: () => applyNet,
    arcTo: () => arcTo,
    buildCut: () => buildCut,
    buildFill: () => buildFill,
    buildLine: () => buildLine,
    buildRail: () => buildRail,
    buildRing: () => buildRing,
    buildRoad: () => buildRoad,
    buildUpgrade: () => buildUpgrade,
    buildWay: () => buildWay,
    cutLine: () => cutLine,
    heading: () => heading,
    lift: () => lift,
    planCut: () => planCut,
    planFill: () => planFill,
    planLine: () => planLine,
    planRail: () => planRail,
    planRing: () => planRing,
    planRoad: () => planRoad,
    planUpgrade: () => planUpgrade,
    planWay: () => planWay,
    railHeading: () => railHeading,
    snap: () => snap,
    snapLine: () => snapLine,
    snapRail: () => snapRail,
    snapWay: () => snapWay,
    toggleLights: () => toggleLights,
    undoNet: () => undoNet,
    wayHeading: () => wayHeading
  });
  var GRADE = 0.2;
  var MAXG = 0.24;
  var lift = (l) => l < 0 ? l * DEEP : l * LEVEL;
  var PRICE = [1, 2.5, 4];
  var SEA2 = 5;
  function snap(u, v, t3, grid, y) {
    const T2 = ROADS[t3], level2 = (h) => y === void 0 || Math.abs(h - y) < 0.4;
    const n3 = nodeNear(u, v, 0.62, (q) => level2(q.h) && !q.out);
    if (n3) return { x: n3.x, y: n3.y, h: n3.h, node: n3 };
    const e = nearest(u, v, 1.1, (s) => project(s.g, u, v).d < Math.max(0.6, ROADS[s.t].tw + 0.12) && level2(high(s, project(s.g, u, v).s)));
    if (e) {
      const s = e.seg;
      let d = e.s;
      const p = along(s.g, d);
      if (grid && s.grid && ROADS[s.t].tw <= 0.5) d = project(s.g, Math.abs(p.tx) > 0.5 ? Math.floor(u) + 0.5 : p.x, Math.abs(p.ty) > 0.5 ? Math.floor(v) + 0.5 : p.y).s;
      for (const [id, at4] of [[s.a, 0], [s.b, s.g.L]]) if (Math.abs(d - at4) < 0.45) {
        const q = net.n.get(id);
        if (!q.out) return { x: q.x, y: q.y, h: q.h, node: q };
      }
      along(s.g, d, p);
      return { x: p.x, y: p.y, h: high(s, d), seg: s, s: d, tx: p.tx, ty: p.ty };
    }
    if (grid) {
      const c = T2.tw > 0.5 && T2.tw !== 0.8 ? 0 : 0.5;
      return { x: Math.floor(u + 0.5 - c) + c, y: Math.floor(v + 0.5 - c) + c };
    }
    return { x: u, y: v };
  }
  function heading(a, b) {
    const n3 = a.node;
    if (n3?.arms.length === 1) return { x: -n3.arms[0].dx, y: -n3.arms[0].dy };
    const D = n3 ? n3.arms.map((q) => [-q.dx, -q.dy]) : a.seg ? [[a.tx, a.ty], [-a.tx, -a.ty]] : [];
    if (!D.length || !b || n3?.ring) return null;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = [(b.x - a.x) / l, (b.y - a.y) / l], [x, y] = D.reduce((p, q) => q[0] * e[0] + q[1] * e[1] > p[0] * e[0] + p[1] * e[1] ? q : p);
    if (x * e[0] + y * e[1] < 0.5) return null;
    const t3 = 0.2 * Math.sign(x * e[1] - y * e[0] || 1);
    return { x: x * Math.cos(t3) - y * Math.sin(t3), y: x * Math.sin(t3) + y * Math.cos(t3) };
  }
  function arcTo(a, d, b) {
    const ex = b.x - a.x, ey = b.y - a.y, f2 = ex * d.x + ey * d.y, l = ex * ex + ey * ey;
    if (f2 < 0.08 * Math.sqrt(l) || l < 0.01) return null;
    const t3 = l / (2 * f2);
    return { x: a.x + d.x * t3, y: a.y + d.y * t3 };
  }
  var wetAt = (x, y, r) => Math.min(land(x, y), land(x + r, y), land(x - r, y), land(x, y + r), land(x, y - r)) < -0.03;
  function meets(g, skip2) {
    const out = [];
    for (let i = 0; i < g.m; i += 1) {
      const n3 = g.straight ? Math.ceil(g.L * 2) : 1;
      for (let q = 0; q < n3; q++) {
        const f2 = (t3) => [lerp(g.X[i], g.X[i + 1], t3), lerp(g.Y[i], g.Y[i + 1], t3)], [ax, ay] = f2(q / n3), [bx, by] = f2((q + 1) / n3);
        for (const s of around((ax + bx) / 2, (ay + by) / 2, 0.5)) for (let j = 0; j < s.g.m; j++) {
          const cx = s.g.X[j], cy = s.g.Y[j], dx = s.g.X[j + 1] - cx, dy = s.g.Y[j + 1] - cy, ex = bx - ax, ey = by - ay, cr = ex * dy - ey * dx;
          if (Math.abs(cr) < 1e-9) continue;
          const t3 = ((cx - ax) * dy - (cy - ay) * dx) / cr, w = ((cx - ax) * ey - (cy - ay) * ex) / cr;
          if (t3 < -1e-6 || t3 > 1 + 1e-6 || w < -1e-6 || w > 1 + 1e-6) continue;
          const d = (i + (q + t3) / n3) / g.m * g.L, sd = (j + w) / s.g.m * s.g.L;
          if (!out.some((o) => o.s === s && Math.abs(o.d - d) < 0.3)) out.push({ d, s, sd, h: high(s, sd), x: ax + ex * t3, y: ay + ey * t3 });
        }
      }
    }
    const res = [];
    for (const o of out.sort((p, q) => p.d - q.d)) {
      for (const [id, at4] of [[o.s.a, 0], [o.s.b, o.s.g.L]]) if (Math.abs(o.sd - at4) < 0.5) {
        const n3 = net.n.get(id);
        Object.assign(o, { node: n3, x: n3.x, y: n3.y, h: n3.h });
      }
      if (skip2(o) || res.some((q) => Math.abs(q.d - o.d) < 0.55 && Math.abs(q.h - o.h) < 0.3)) continue;
      res.push(o);
    }
    for (const n3 of endsNear(g)) if (!skip2(n3) && !res.some((q) => Math.abs(q.d - n3.d) < 0.55 && Math.abs(q.h - n3.h) < 0.3)) res.push(n3);
    return res.sort((p, q) => p.d - q.d);
  }
  function endsNear(g) {
    const seen = /* @__PURE__ */ new Set(), out = [], p = {};
    for (let d = 0; d <= g.L; d += 0.5) {
      along(g, d, p);
      for (const s of around(p.x, p.y, 0.5)) for (const id of [s.a, s.b]) {
        if (seen.has(id)) continue;
        const n3 = net.n.get(id), q = project(g, n3.x, n3.y);
        if (q.d < 0.3) {
          seen.add(id);
          out.push({ d: q.s, node: n3, s, h: n3.h, x: n3.x, y: n3.y });
        }
      }
    }
    return out;
  }
  var wetNear = (x, y, r) => {
    for (let k = 0; k < 12; k++) if (land(x + Math.cos(k * 0.5236) * r, y + Math.sin(k * 0.5236) * r) < 0.02) return true;
    return false;
  };
  var FLOODED = "A tunnel can only come up on dry land. Start or end it further from the shore.";
  function level(g, T2, ds, n3, i0, dir, h0) {
    const out = [], p = {};
    let h = h0;
    for (let i = i0 + dir; i > 0 && i < n3 && Math.abs(i - i0) * ds < 9; i += dir) {
      along(g, ds * i, p);
      let best = null, bd = 1e9;
      for (const s of around(p.x, p.y, 1.6)) {
        const q = project(s.g, p.x, p.y), v = high(s, q.s);
        if (q.d < T2.tw + ROADS[s.t].tw + 0.35 && Math.abs(v - h) < 0.3 && q.d < bd) {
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
  var tooSharp = (dx, dy, arms, min) => arms.some((a) => dx * a.dx + dy * a.dy > Math.cos(min));
  function planRoad(a, c, b, t3, lv) {
    const T2 = ROADS[t3], o = { t: t3, segs: [], cost: 0, why: "", raze: [], len: 0 }, bad2 = (w) => {
      o.why ||= w;
      return o;
    };
    c ||= { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const g = curveTable(a, c, b), L2 = g.L;
    o.len = L2;
    o.g = g;
    if (L2 < 0.6) return bad2("Too short");
    for (let i = 1; i <= g.m && !g.straight; i++) if (Math.abs(turnTo(Math.atan2(g.TY[i - 1], g.TX[i - 1]), Math.atan2(g.TY[i], g.TX[i]))) / (L2 / g.m) > 1 / (T2.tw + 0.22)) bad2("That bend is too tight");
    const same = (e, q) => e.node && q.node ? e.node === q.node : e.seg && q.s === e.seg && Math.abs(q.sd - e.s) < 0.6 || e.node && (q.s.a === e.node.id || q.s.b === e.node.id) && Math.hypot(q.x - e.x, q.y - e.y) < 0.6 || e.seg && q.node && Math.hypot(q.x - e.x, q.y - e.y) < 0.5;
    let X = meets(g, (q) => same(a, q) || same(b, q) || (q.d < 0.35 || q.d > L2 - 0.35) && (a.h !== void 0 && q.d < 0.35 && Math.abs(a.h - q.h) < 0.3 || b.h !== void 0 && q.d > L2 - 0.35 && Math.abs(b.h - q.h) < 0.3));
    const n3 = Math.max(2, Math.ceil(L2 / 0.4)), ds = L2 / n3, p = {}, base2 = [], wet2 = [], sea = [], gr = [];
    for (let i = 0; i <= n3; i++) {
      along(g, ds * i, p);
      const w = wetAt(p.x, p.y, T2.tw + 0.6), s = softLand(p.x, p.y) + LIFT;
      sea.push(w);
      wet2.push(w && lv >= 0);
      gr.push(land(p.x, p.y));
      base2.push(lv < 0 ? w ? clamp(s + lift(lv), -1.05, -0.68) : s + lift(lv) : Math.max(s, w ? OVERWATER : -9) + lift(lv));
    }
    let fix = [];
    if (a.h !== void 0) fix.push({ i: 0, h: a.h });
    if (b.h !== void 0) fix.push({ i: n3, h: b.h });
    const joined = (q) => q.h !== void 0 && !(q.node && q.node.arms.length < 2);
    const part = [];
    const hold2 = (i, dir, v) => {
      const l = level(g, T2, ds, n3, i, dir, v);
      if (l.length) part.push(l[l.length - 1].i);
      return l;
    };
    if (joined(a)) fix.push(...hold2(0, 1, a.h));
    if (joined(b)) fix.push(...hold2(n3, -1, b.h));
    X = X.filter((q) => {
      if (!part.some((i, k) => k === 0 && joined(a) ? q.d <= i * ds + 0.2 : joined(b) && k === part.length - 1 && q.d >= i * ds - 0.2)) return true;
      const e = along(g, q.d), f2 = q.node ? q.node.arms : [along(q.s.g, q.sd)];
      return f2.some((z) => Math.abs(e.tx * (z.dy ?? z.ty) - e.ty * (z.dx ?? z.tx)) > 0.45);
    });
    for (const [q, i] of [[a, 0], [b, n3]]) if (joined(q)) {
      const e = part.length && (i ? part.at(-1) : part[0]);
      if (!e || Math.abs(e - i) * ds < 1.6) continue;
      for (const s of around(q.x, q.y, Math.abs(e - i) * ds)) for (const m of [net.n.get(s.a), net.n.get(s.b)]) if (m.arms.length > 2 && Math.hypot(m.x - q.x, m.y - q.y) > 0.3 && Math.abs(m.h - q.h) < 0.4) {
        const z = project(g, m.x, m.y);
        if (z.d < T2.tw && Math.abs(z.s - i * ds) < Math.abs(e - i) * ds) bad2("Too close to the next junction to merge. Join further away.");
      }
    }
    const profile = () => {
      let h2 = base2.slice();
      const F2 = new Map(fix.map((q) => [q.i, q.h]));
      for (const [i, v] of F2) h2[i] = v;
      for (let k = 0; k < 40; k++) {
        const m = h2.slice();
        for (let i = 0; i <= n3; i++) if (!F2.has(i)) {
          m[i] = 0.5 * h2[i] + 0.25 * ((h2[i - 1] ?? h2[i]) + (h2[i + 1] ?? h2[i]));
          if (wet2[i]) m[i] = Math.max(m[i], OVERWATER);
          else if (sea[i]) m[i] = Math.min(m[i], -0.68);
        }
        h2 = m;
      }
      let fits2 = false;
      for (const G4 of [GRADE, MAXG]) {
        let ok = true;
        const r = h2.map((v, i) => {
          let lo = -1e9, up = 1e9;
          for (const [j, f2] of F2) {
            lo = Math.max(lo, f2 - G4 * ds * Math.abs(i - j));
            up = Math.min(up, f2 + G4 * ds * Math.abs(i - j));
          }
          if (lo > up + 1e-6) ok = false;
          return clamp(v, lo, Math.max(lo, up));
        });
        const A2 = r.slice(), B = r.slice();
        for (let i = 1; i <= n3; i++) {
          A2[i] = Math.max(A2[i], A2[i - 1] - G4 * ds);
          B[i] = Math.min(B[i], B[i - 1] + G4 * ds);
        }
        for (let i = n3 - 1; i >= 0; i--) {
          A2[i] = Math.max(A2[i], A2[i + 1] - G4 * ds);
          B[i] = Math.min(B[i], B[i + 1] + G4 * ds);
        }
        h2 = lv < 0 ? B : A2.map((v, i) => (v + B[i]) / 2);
        fits2 ||= ok;
        if (ok && !(lv < 0 && h2.some((v, i) => sea[i] && v > -0.6))) return h2;
      }
      if (!fits2) bad2("Too steep. Make it longer.");
      return h2;
    };
    let h = profile();
    const joins2 = [];
    for (const q of X) {
      const i = clamp(Math.round(q.d / ds), 1, n3 - 1), dh = h[i] - q.h;
      if (Math.abs(dh) < 0.28) {
        joins2.push(q);
        fix.push({ i, h: q.h });
        if (joined(q)) for (const e of [1, -1]) fix.push(...hold2(i, e, q.h).filter((z) => !fix.some((y) => y.i === z.i)));
      } else if (Math.abs(dh) < 0.44) fix.push({ i, h: q.h + Math.sign(dh) * 0.45 });
    }
    const XT = crossings(g, aroundRail);
    for (const q of XT) {
      const i = clamp(Math.round(q.d / ds), 1, n3 - 1), dh = h[i] - q.h;
      if (Math.abs(dh) < 0.28 && q.s.k === 0) {
        q.level = 1;
        fix.push({ i, h: q.h });
      } else if (Math.abs(dh) < 0.44) fix.push({ i, h: q.h + Math.sign(dh || 1) * 0.45 });
    }
    if (joins2.length || fix.length) h = profile();
    for (const q of X) if (!joins2.includes(q) && Math.abs(h[clamp(Math.round(q.d / ds), 0, n3)] - q.h) < 0.4) bad2("Not enough room to pass over or under that road");
    for (const q of XT) {
      const v = h[clamp(Math.round(q.d / ds), 0, n3)];
      if (!q.level) {
        if (Math.abs(v - q.h) < 0.4) bad2("Not enough room to pass over or under the railway");
        continue;
      }
      if (Math.abs(v - q.h) > 0.05) bad2("Not enough room to pass over or under the railway");
      if (q.sin < 0.5) bad2("A level crossing needs the road to cross at a wider angle");
      if ([a, b, ...joins2].some((z) => z.h !== void 0 && Math.hypot(z.x - q.x, z.y - q.y) < 1.3 && (z.seg || z.node?.arms.length > 1 || z.s?.g))) bad2("A level crossing cannot be at a junction");
    }
    const hAt = (d) => {
      const f2 = clamp(d / ds, 0, n3), i = Math.min(n3 - 1, f2 | 0);
      return lerp(h[i], h[i + 1], f2 - i);
    };
    const kind = h.map((v, i) => sea[i] ? v > 0.2 ? 1 : v < -0.6 ? 2 : 0 : v - gr[i] > 0.25 ? 1 : gr[i] - v > 0.46 ? 2 : 0);
    for (const q of XT) if (q.level && kind[clamp(Math.round(q.d / ds), 0, n3)]) bad2("Not enough room to pass over or under the railway");
    const runs = [];
    for (let i = 0; i <= n3; i++) if (!runs.length || runs[runs.length - 1].k !== kind[i]) runs.push({ k: kind[i], a: i, b: i });
    else runs[runs.length - 1].b = i;
    for (const r of runs) {
      if (r.k === 2 && (r.b - r.a + 1) * ds < 1.2 || r.k === 0 && runs.length > 1 && (r.b - r.a + 1) * ds < 0.7 && r.a > 0 && r.b < n3) r.k = r.k === 2 ? 0 : kind[r.a - 1];
    }
    for (const r of runs) for (let i = r.a; i <= r.b; i++) if (r.k === 0 && h[i] < 0.12) {
      along(g, ds * i, p);
      if (sea[i] || wetNear(p.x, p.y, T2.tw + 1.6)) bad2(FLOODED);
    } else if (r.k === 0 && sea[i]) bad2(FLOODED);
    const cuts2 = [{ d: 0, at: a, h: h[0] }, ...joins2.map((q) => ({ d: q.d, at: q, h: q.h, join: 1 })), { d: L2, at: b, h: h[n3] }];
    for (let i = 1; i < runs.length; i++) if (runs[i].k !== runs[i - 1].k) {
      const d = (runs[i].a - 0.5) * ds;
      if (!cuts2.some((q) => Math.abs(q.d - d) < 0.5)) cuts2.push({ d, h: hAt(d) });
    }
    for (const i of part) if (!cuts2.some((q) => Math.abs(q.d - i * ds) < 0.5)) cuts2.push({ d: i * ds, h: h[i] });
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
    const km = (d0, d1) => {
      const r = [0, 0, 0];
      for (let i = 0; i <= n3; i++) if (ds * i >= d0 - 1e-6 && ds * i <= d1 + 1e-6) r[runs.find((q) => i >= q.a && i <= q.b).k]++;
      return r[1] >= r[0] && r[1] >= r[2] && r[1] ? 1 : r[2] > r[0] ? 2 : 0;
    };
    for (let i = 1; i < all.length; i++) {
      const p2 = all[i - 1], q = all[i], [, m] = piece(a, c, b, p2.t, q.t), P3 = p2.p, Q4 = q.p, C3 = g.straight ? { x: (P3.x + Q4.x) / 2, y: (P3.y + Q4.y) / 2 } : m, k = km(p2.d, q.d), s = { A: p2, B: q, cx: C3.x, cy: C3.y, t: t3, k, g: curveTable(P3, C3, Q4), ha: p2.h, hb: q.h, trim: [0, 0] }, len2 = s.g.L;
      const e = Math.max(0.1, ds), sl = (d) => (hAt(Math.min(L2, d + e)) - hAt(Math.max(0, d - e))) / (Math.min(L2, d + e) - Math.max(0, d - e));
      s.ma = sl(p2.d);
      s.mb = sl(q.d);
      s.wet = k === 1 && wet2[clamp(Math.round((p2.d + q.d) / 2 / ds), 0, n3)];
      o.cost += len2 * T2.cost * (s.wet ? SEA2 : PRICE[k]);
      o.segs.push(s);
    }
    o.cost = Math.round(o.cost);
    const min = t3 === 8 ? 0.11 : T2.cls > 1 ? 0.18 : 0.36, away = [[a, g.TX[0], g.TY[0]], [b, -g.TX[g.m], -g.TY[g.m]]];
    for (const q of joins2) {
      const e = along(g, q.d);
      away.push([q, e.tx, e.ty], [q, -e.tx, -e.ty]);
    }
    for (const [q, dx, dy] of away) {
      let arms = q.node ? q.node.arms : null;
      if (!arms && (q.seg || q.s?.g)) {
        const e = along((q.seg || q.s).g, q.seg ? q.s : q.sd);
        arms = [{ dx: e.tx, dy: e.ty }, { dx: -e.tx, dy: -e.ty }];
      }
      if (arms && tooSharp(dx, dy, arms, min)) bad2("The roads meet at too sharp an angle");
      if (q.node?.ring && arms.length > 2) bad2("That part of the roundabout is taken");
    }
    const J = [a, b, ...joins2].filter((q) => q.h !== void 0);
    for (let d = 0; d <= L2; d += 0.4) {
      along(g, d, p);
      const hh = hAt(d);
      if (J.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < (T2.cls > 1 ? 4.5 : 1.8))) continue;
      for (const s of around(p.x, p.y, 1.2)) {
        const q = project(s.g, p.x, p.y);
        if (q.d > (T2.tw + ROADS[s.t].tw) * 0.86 || Math.abs(high(s, q.s) - hh) > 0.36) continue;
        const e = along(s.g, q.s);
        if (Math.abs(e.tx * p.ty - e.ty * p.tx) < 0.5) bad2("There is already a road here. Use Upgrade to change it.");
      }
      for (const s of aroundRail(p.x, p.y, 1.2)) {
        const q = project(s.g, p.x, p.y);
        if (q.d > (T2.tw + ROADS[s.t].tw) * 0.9 || Math.abs(high(s, q.s) - hh) > 0.36) continue;
        if (!XT.some((z) => Math.hypot(z.x - p.x, z.y - p.y) < (T2.tw + ROADS[s.t].tw) / Math.max(0.3, z.sin) + 0.3)) bad2("The railway is in the way");
      }
    }
    for (const [q, d] of [[a, 0], [b, L2]]) if (q.h === void 0) {
      const e = nearest(q.x, q.y, 2, (s) => Math.abs(high(s, project(s.g, q.x, q.y).s) - hAt(d)) < 0.36 && project(s.g, q.x, q.y).d < T2.tw + ROADS[s.t].tw - 0.1);
      if (e) bad2("Too close to another road. Join it, or stop further away.");
    }
    for (let d = 0; d <= L2; d += 0.4) {
      along(g, d, p);
      for (const r of [-T2.tw * 0.9, 0, T2.tw * 0.9]) if (!owned(Math.floor(p.x - p.ty * r), Math.floor(p.y + p.tx * r))) bad2("You do not own this land yet");
    }
    inTheWay(o);
    if (!o.why && !afford(o.cost)) bad2("Not enough money");
    return o;
  }
  function inTheWay(o, test, keep) {
    const hit = /* @__PURE__ */ new Set(), p = {};
    if (test) for (const b of C2.b.values()) test(b) && hit.add(b);
    for (const s of o.segs) if (s.k < 2) {
      const tw = ROADS[s.t].tw, r = Math.ceil(tw + 0.5), seen = /* @__PURE__ */ new Set();
      for (let i = 0, n3 = Math.ceil(s.g.L * 1.5); i <= n3; i++) {
        along(s.g, s.g.L * i / n3, p);
        for (let y = Math.floor(p.y) - r; y <= p.y + r; y++) for (let x = Math.floor(p.x) - r; x <= p.x + r; x++) if (inMap(x, y) && W.bid[idx(x, y)]) seen.add(W.bid[idx(x, y)]);
      }
      for (const b of [...[...seen].map((i) => C2.b.get(i)), ...frees]) if (b && !hit.has(b) && runsInto(s.g, tw, box(b))) hit.add(b);
    }
    o.raze = [...hit];
    const big = o.raze.find((b) => b.s);
    if (big && !keep) o.why ||= S[big.s].n + " is in the way";
  }
  var keepUndo = () => ({ net: packNet(), zone: W.zone.slice(), tree: W.tree.slice(), H: /* @__PURE__ */ new Map() });
  function applyNet(u, fresh2) {
    roomToMerge(fresh2);
    round();
    derive();
    const F2 = [...list, ...rails].filter((s) => fresh2.has(s.id));
    const roof = /* @__PURE__ */ new Map();
    for (const b of C2.b.values()) for (const i of b.cells) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) roof.set((i / N + c | 0) * 1e3 + i % N + a, b.h - 0.03);
    const n3 = levelLand(F2, (i, h) => {
      if (!u.H.has(i)) u.H.set(i, W.H[i]);
      W.H[i] = h;
      edits.set(i, h);
    }, (x, y) => roof.get(y * 1e3 + x));
    unpackNet(packNet());
    refreshNet();
    refreshTiles();
    if (n3 || u.H.size) W.ver.terrain++;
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
  function nodeAt(q) {
    if (q.node && net.n.has(q.node.id)) return net.n.get(q.node.id);
    let best = null, bd = 0.16;
    for (const n3 of net.n.values()) {
      const d = Math.hypot(n3.x - q.x, n3.y - q.y);
      if (d < bd && Math.abs(n3.h - q.h) < 0.3) {
        bd = d;
        best = n3;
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
  function buildRoad(o) {
    const u = keepUndo(), fresh2 = /* @__PURE__ */ new Set(), all = [o.segs[0].A, ...o.segs.map((s) => s.B)], at4 = /* @__PURE__ */ new Map();
    let nm = o.segs[0].A.p.node?.arms?.find((a) => a.s.nm)?.s.nm;
    nm ||= 1 + (hash2(Math.round(o.segs[0].A.p.x * 10), Math.round(o.segs[0].A.p.y * 10), net.nid) * 9e5 | 0);
    for (const q of all) at4.set(q, (q.p.h !== void 0 ? nodeAt(q.p) : null) || addNode(q.p.x, q.p.y, q.h));
    for (const s of o.segs) {
      const a = at4.get(s.A), b = at4.get(s.B);
      if (a !== b) fresh2.add(addSeg(a, b, s.cx, s.cy, s.t, s.k, { nm }).id);
    }
    const ends = [at4.get(all[0]), at4.get(all[all.length - 1])];
    for (const n3 of ends) {
      if (!net.n.has(n3.id)) continue;
      derive();
      if (n3.arms?.length !== 2) continue;
      const s = fillet(n3, (x, y, r) => ![...C2.b.values()].some((b) => boxDist(box(b), x, y) < r));
      if (!s) continue;
      derive();
      for (const e of [s.a, s.b]) for (const a of net.n.get(e).arms) fresh2.add(a.s.id);
    }
    u.gone = applyNet(u, fresh2);
    return u;
  }
  var RING = [{ r: 1.5, t: 10 }, { r: 2.5, t: 11 }];
  function planRing(at4, big) {
    const { r, t: t3 } = RING[big ? 1 : 0], T2 = ROADS[t3], H = at4.h ?? softLand(at4.x, at4.y, 1.6) + LIFT, o = { ring: 1, x: at4.x, y: at4.y, r, h: H, t: t3, segs: [], raze: [], why: "", cost: Math.round(6.283 * r * T2.cost) }, bad2 = (w) => o.why ||= w;
    for (let i = 0; i < 5; i++) o.segs.push({ ...arc(at4, r, -i * 1.2566, -(i + 1) * 1.2566), t: t3, k: 0, ha: H, hb: H, ma: 0, mb: 0, trim: [0, 0] });
    for (const s of around(at4.x, at4.y, r + 1)) {
      const q = project(s.g, at4.x, at4.y);
      if (q.d > r + T2.tw + ROADS[s.t].tw) continue;
      const dh = high(s, q.s) - H;
      if (Math.abs(dh) > 0.36) continue;
      if (s.k === 2 || s.k === 1) bad2("A roundabout needs level ground");
      if (s.ring) bad2("There is already a roundabout here");
      if (s.hwy) bad2("The regional highway stays");
      if (q.d < r && q.d > r * 0.45 && ![s.a, s.b].some((i) => Math.hypot(net.n.get(i).x - at4.x, net.n.get(i).y - at4.y) < r * 0.9)) bad2("Centre it on the road");
      if (q.d >= r && q.d < r + T2.tw + ROADS[s.t].tw - 0.1) {
        const e = [net.n.get(s.a), net.n.get(s.b)];
        if (!e.some((n3) => Math.hypot(n3.x - at4.x, n3.y - at4.y) < r + 0.8)) bad2("Too close to another road");
      }
    }
    if (wetAt(at4.x, at4.y, r + 0.6)) bad2("A roundabout needs dry land");
    for (let i = 0; i < 16; i++) {
      const x = at4.x + Math.cos(i * 0.3927) * (r + T2.tw), y = at4.y + Math.sin(i * 0.3927) * (r + T2.tw);
      if (!owned(Math.floor(x), Math.floor(y))) bad2("You do not own this land yet");
      if (Math.abs(land(x, y) - H) > 0.9) bad2("Too steep for a roundabout");
    }
    inTheWay(o, (b) => boxDist(box(b), at4.x, at4.y) < r + T2.tw - 0.07);
    if (!o.why && !afford(o.cost)) bad2("Not enough money");
    return o;
  }
  function arc(c, r, a, b) {
    const m = (a + b) / 2, q = r / Math.cos((b - a) / 2), A2 = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, B = { x: c.x + Math.cos(b) * r, y: c.y + Math.sin(b) * r }, C3 = { x: c.x + Math.cos(m) * q, y: c.y + Math.sin(m) * q };
    return { cx: C3.x, cy: C3.y, g: curveTable(A2, C3, B), P: A2, Q: B };
  }
  function buildRing(o) {
    const u = keepUndo(), fresh2 = /* @__PURE__ */ new Set(), on2 = [], { x, y, r, h: H } = o, D = (n3) => Math.hypot(n3.x - x, n3.y - y);
    for (let guard = 0; guard < 60; guard++) {
      let cut2 = null;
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
              cut2 = [s, d];
              break;
            }
          }
          was = now;
        }
        if (cut2) break;
      }
      if (!cut2) break;
      on2.push(splitSeg(...cut2));
    }
    for (const n3 of net.n.values()) if ((Math.abs(D(n3) - r) < 0.14 || n3.arms?.length === 1 && D(n3) > r && D(n3) < r + 0.9) && Math.abs(n3.h - H) < 0.6 && !on2.includes(n3)) on2.push(n3);
    for (const s of [...net.s.values()]) {
      const p = along(s.g, s.g.L / 2);
      if (!s.ring && Math.hypot(p.x - x, p.y - y) < r - 0.05 && Math.abs(high(s, s.g.L / 2) - H) < 0.5) net.s.delete(s.id);
    }
    const used = new Set([...net.s.values()].flatMap((s) => [s.a, s.b]));
    let L2 = on2.filter((n3) => used.has(n3.id)).map((n3) => ({ n: n3, a: Math.atan2(n3.y - y, n3.x - x) }));
    for (const n3 of [...net.n.values()]) if (!used.has(n3.id) && !L2.some((q) => q.n === n3)) net.n.delete(n3.id);
    L2.sort((p, q) => q.a - p.a);
    for (const q of L2) Object.assign(q.n, { x: x + Math.cos(q.a) * r, y: y + Math.sin(q.a) * r, h: H });
    const ring2 = [];
    if (!L2.length) L2 = [{ a: 0, n: addNode(x + r, y, H) }];
    L2.forEach((q, i) => {
      const next2 = L2[(i + 1) % L2.length];
      let gap = q.a - next2.a;
      if (gap <= 1e-6) gap += 2 * Math.PI;
      ring2.push(q);
      const k = Math.ceil(gap / 1.3);
      for (let j = 1; j < k; j++) {
        const a = q.a - gap * j / k;
        ring2.push({ a, n: addNode(x + Math.cos(a) * r, y + Math.sin(a) * r, H) });
      }
    });
    ring2.forEach((q, i) => {
      const z = ring2[(i + 1) % ring2.length];
      let b = z.a;
      while (b >= q.a - 1e-6) b -= 2 * Math.PI;
      const e = arc(o, r, q.a, b);
      fresh2.add(addSeg(q.n, z.n, e.cx, e.cy, o.t, 0, { ring: 1 }).id);
    });
    for (const s of net.s.values()) if (ring2.some((q) => q.n.id === s.a || q.n.id === s.b) && s.k === 0) fresh2.add(s.id);
    const r33 = (v) => Math.round(v * 1e3) / 1e3;
    net.rb.push({ x: r33(x), y: r33(y), r: r33(r), h: r33(H), fresh: 1 });
    u.gone = applyNet(u, fresh2);
    for (const b of [...C2.b.values()]) if (boxDist(box(b), x, y) < r + ROADS[o.t].tw - 0.07) {
      removeB(b);
      u.gone++;
    }
    return u;
  }
  var ringOf = (s) => {
    const p = along(s.g, s.g.L / 2);
    return net.rb.find((o) => Math.abs(Math.hypot(p.x - o.x, p.y - o.y) - o.r) < 0.2);
  };
  function stretch(s) {
    const out = [s], seen = /* @__PURE__ */ new Set([s.id]);
    for (const id of [s.a, s.b]) {
      let n3 = net.n.get(id), cur = s;
      while (n3 && n3.arms.length === 2) {
        const a = n3.arms.find((q) => q.s !== cur);
        if (!a || seen.has(a.s.id) || a.s.t !== s.t || a.s.hwy || a.s.ring) break;
        if (!ROADS[s.t].b && a.s.a === n3.id !== (cur.b === n3.id)) break;
        seen.add(a.s.id);
        out.push(a.s);
        cur = a.s;
        n3 = net.n.get(a.s.a === n3.id ? a.s.b : a.s.a);
      }
    }
    return out;
  }
  function planUpgrade(s, t3) {
    const T2 = ROADS[t3], O = ROADS[s.t], run3 = s.hwy || s.ring ? [s] : stretch(s), o = { up: s, run: run3, t: t3, segs: run3.map((q) => ({ ...q, t: t3 })), raze: [], why: "", cost: 0, flip: s.t === t3 && !T2.b };
    const L2 = run3.reduce((n3, q) => n3 + q.g.L * PRICE[q.k], 0), mine = new Set(run3.flatMap((q) => [q.a, q.b]));
    if (s.hwy) o.why = "The regional highway stays";
    else if (s.ring) o.why = "Place a larger roundabout instead";
    else if (s.t === t3 && !o.flip) o.why = "same";
    else if (o.flip) o.cost = 10;
    else o.cost = Math.round(Math.max(T2.cost * 0.1, T2.cost - O.cost * 0.5) * L2);
    if (T2.tw > O.tw && !o.why) {
      inTheWay(o, null, true);
      for (const q0 of run3) for (let d = 0; d <= q0.g.L; d += 0.5) {
        const p = along(q0.g, d);
        for (const q of around(p.x, p.y, 1.5)) if (!run3.includes(q) && !mine.has(q.a) && !mine.has(q.b)) {
          const e = project(q.g, p.x, p.y);
          if (e.d < (T2.tw + ROADS[q.t].tw) * 0.86 && Math.abs(high(q, e.s) - high(q0, d)) < 0.36) o.why ||= "Another road is too close";
        }
        for (const q of aroundRail(p.x, p.y, 1.5)) {
          const e = project(q.g, p.x, p.y);
          if (e.d < (T2.tw + ROADS[q.t].tw) * 0.86 && Math.abs(high(q, e.s) - high(q0, d)) < 0.36 && Math.abs(along(q.g, e.s).tx * p.ty - along(q.g, e.s).ty * p.tx) < 0.5) o.why ||= "The railway is too close";
        }
      }
    }
    if (!o.why && !afford(o.cost)) o.why = "Not enough money";
    return o;
  }
  function buildUpgrade(o) {
    const u = keepUndo();
    u.back = o.raze.filter((b) => b.s).map((b) => [b.s, b.x, b.y, b.rot, b.o || 0]);
    for (const s of o.run) {
      if (o.flip) [s.a, s.b] = [s.b, s.a];
      else s.t = o.t;
      s.ld = [s.ld[1], s.ld[0]];
    }
    u.gone = applyNet(u, new Set(o.run.map((s) => s.id)));
    return u;
  }
  function planCut(x0, y0, x1, y1) {
    const one = x0 === x1 && y0 === y1, cut2 = [], inside2 = (p2) => p2.x > x0 && p2.y > y0 && p2.x < x1 + 1 && p2.y < y1 + 1, p = {};
    for (const s of [...list, ...rails]) {
      if (s.hwy) continue;
      const n3 = Math.ceil(s.g.L / 0.05);
      let a = -1, runs = [];
      for (let i = 0; i <= n3; i++) {
        along(s.g, s.g.L * i / n3, p);
        const q = inside2(p);
        if (q && a < 0) a = s.g.L * i / n3;
        if ((!q || i === n3) && a >= 0) {
          runs.push([a, s.g.L * i / n3]);
          a = -1;
        }
      }
      runs = runs.filter((r) => r[1] - r[0] > Math.min(0.3, s.g.L * 0.5));
      if (!runs.length) continue;
      if (s.ring || one && !s.grid || s.k) runs = [[0, s.g.L]];
      cut2.push([s, runs]);
    }
    return cut2;
  }
  function buildCut(cut2, u = keepUndo()) {
    for (const [s, runs] of cut2) {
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
          const n3 = splitSeg(cur, a);
          cur = [...net.s.values()].find((q) => q.a === n3.id && q.b === cur.b);
          off += a;
          b -= a;
        }
        if (cur.g.L - b > 0.3) {
          const n3 = splitSeg(cur, b), rest2 = [...net.s.values()].find((q) => q.a === n3.id && q.b === cur.b);
          dropSeg([...net.s.values()].find((q) => q.a === cur.a && q.b === n3.id));
          cur = rest2;
          off += b;
        } else {
          dropSeg(cur);
          break;
        }
      }
    }
    for (const r of net.rb) r.fresh = 0;
    u.gone = applyNet(u, /* @__PURE__ */ new Set());
    return u;
  }
  function cutRail(s, runs) {
    if (!net.rs.has(s.id)) return;
    let cur = s, off = 0;
    const after = (n3, c) => [...net.rs.values()].find((q) => q.a === n3.id && q.b === c.b);
    for (let [a, b] of runs) {
      a -= off;
      b -= off;
      if (a > 0.3) {
        const n3 = splitRail(cur, a, param);
        cur = after(n3, cur);
        off += a;
        b -= a;
      }
      if (cur.g.L - b > 0.3) {
        const n3 = splitRail(cur, b, param), rest2 = after(n3, cur);
        dropRail([...net.rs.values()].find((q) => q.a === cur.a && q.b === n3.id));
        cur = rest2;
        off += b;
      } else {
        dropRail(cur);
        break;
      }
    }
  }
  function undoNet(u) {
    for (const [i, h] of u.H) {
      W.H[i] = h;
      edits.set(i, h);
    }
    unpackNet(u.net);
    refreshNet();
    refreshTiles();
    W.zone.set(u.zone);
    W.tree.set(u.tree);
    for (let i = 0; i < N * N; i++) if (W.bid[i]) W.tree[i] = 0;
    for (const b of [...C2.b.values()]) if (clash(b)) removeB(b);
    if (u.H.size) W.ver.terrain++;
    W.ver.zone++;
    W.ver.tree++;
    dirty.net = dirty.cov = dirty.lots = true;
  }
  function toggleLights(n3) {
    const u = keepUndo();
    n3.lt = n3.ctl === 1 ? 2 : 1;
    u.gone = applyNet(u, /* @__PURE__ */ new Set());
    return u;
  }
  var r32 = (v) => Math.round(v * 1e3) / 1e3;
  function snapWay(u, v, grid) {
    let b = null, bd = 1.2;
    for (const c2 of net.cn) for (const [x, y] of [[c2.x0, c2.y0], [c2.x1, c2.y1]]) {
      const d = Math.hypot(x - u, y - v);
      if (d < bd) {
        bd = d;
        b = { x, y, way: c2, end: 1 };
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
  function wayHeading(a, b) {
    if (!a.way) return null;
    const g = wayShape(a.way);
    if (!a.end) return null;
    const last4 = Math.hypot(a.x - a.way.x1, a.y - a.way.y1) < 0.01, i = last4 ? g.m : 0, k = last4 ? 1 : -1, d = { x: g.TX[i] * k, y: g.TY[i] * k };
    return d.x * (b.x - a.x) + d.y * (b.y - a.y) > 0 ? d : null;
  }
  var TOP = 3.2;
  function planWay(a, c, b, t3) {
    const T2 = WAYS[t3], o = { way: t3, cost: 0, why: "", raze: [], cross: [] }, bad2 = (w) => o.why ||= w;
    c ||= { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const C3 = o.c = { t: t3, x0: r32(a.x), y0: r32(a.y), cx: r32(c.x), cy: r32(c.y), x1: r32(b.x), y1: r32(b.y) }, g = o.g = wayShape(C3), L2 = g.L, p = {}, q = {};
    if (L2 < 1.5) bad2("Too short");
    for (let i = 1; i <= g.m && !g.straight; i++) if (Math.abs(turnTo(Math.atan2(g.TY[i - 1], g.TX[i - 1]), Math.atan2(g.TY[i], g.TX[i]))) / (L2 / g.m) > 1 / (T2.hw + 0.5)) bad2("That bend is too tight for this width");
    let dug = 0, wet2 = 0, n3 = 0;
    for (let d = 0; d <= L2; d += 0.5) {
      along(g, d, p);
      for (const k of [-1, -0.5, 0, 0.5, 1]) {
        const x = p.x - p.ty * k * T2.hw, y = p.y + p.tx * k * T2.hw, h = land(x, y);
        if (!owned(Math.floor(x), Math.floor(y))) bad2("You do not own this land yet");
        if (h > (T2.wall ? TOP : TOP + 1.6)) bad2("The land is too high here. Keep to low ground.");
        if (h < -0.4) wet2++;
        n3++;
        dug += Math.max(0, h + 1);
      }
    }
    if (wet2 > n3 * 0.85) bad2("There is already water here");
    o.cost = Math.round(L2 * T2.cost * (0.25 + 0.5 * dug / n3));
    for (const s of list) {
      const tw = ROADS[s.t].tw, m = Math.max(2, Math.ceil(s.g.L / 0.1));
      if (s.g.X[0] < C3.box[0] - T2.hw - 12 || s.g.X[0] > C3.box[2] + T2.hw + 12 || s.g.Y[0] < C3.box[1] - T2.hw - 12 || s.g.Y[0] > C3.box[3] + T2.hw + 12) continue;
      let from = -1, last4 = 0;
      const end = () => {
        const len2 = last4 - from;
        if (len2 > (2 * (T2.hw + tw) + 2) * 2.2) bad2("A road runs along here");
        if (s.k === 0) o.cross.push({ s, a: from, b: last4 });
        from = -1;
      };
      for (let i = 0; i <= m; i++) {
        const d = s.g.L * i / m;
        along(s.g, d, q);
        const f2 = project(g, q.x, q.y).d - T2.hw;
        if (f2 < tw + (T2.wall ? 0.75 : 0.3)) {
          if (from < 0) from = d;
          last4 = d;
          const h = high(s, d);
          if (s.k === 2 && h > -0.6) bad2("A tunnel is in the way");
          if (s.k < 2 && s.ring) bad2("A roundabout is in the way");
          if (s.k === 0 && h < 0.22) bad2("The road here lies too low for a bridge");
        } else if (from >= 0) end();
      }
      if (from >= 0) end();
    }
    for (const n22 of net.n.values()) if (n22.arms.length !== 2 && n22.arms.some((e) => e.s.k < 2) && project(g, n22.x, n22.y).d < T2.hw + 0.9) bad2(n22.arms.length > 2 ? "A junction is in the way" : "A road ends here. Clear it first.");
    const hit = /* @__PURE__ */ new Set(), seen = /* @__PURE__ */ new Set(), R3 = Math.ceil(T2.hw + 1.5);
    for (let d = 0; d <= L2; d += 0.7) {
      along(g, d, p);
      for (let y = Math.floor(p.y) - R3; y <= p.y + R3; y++) for (let x = Math.floor(p.x) - R3; x <= p.x + R3; x++) if (inMap(x, y) && W.bid[idx(x, y)]) seen.add(W.bid[idx(x, y)]);
    }
    for (const e of [...[...seen].map((i) => C2.b.get(i)), ...frees]) if (e && runsInto(g, T2.hw + (T2.wall ? 0.85 : 0.4), box(e))) hit.add(e);
    o.raze = [...hit];
    const keep = o.raze.find((e) => e.s);
    if (keep) bad2(S[keep.s].n + " is in the way");
    if (!o.why && !afford(o.cost)) bad2("Not enough money");
    return o;
  }
  var touched = (x, y, A2) => {
    for (let k = 0; k < 4; k++) {
      const a = x - (k & 1), b = y - (k >> 1);
      if (inMap(a, b) && (A2 === "bid" ? W.bid[idx(a, b)] : W.road[idx(a, b)] || W.edge[idx(a, b)] === 1)) return true;
    }
    return false;
  };
  var setH = (u, x, y, h) => {
    const i = hi(x, y);
    h = Math.round(h * 100) / 100;
    if (Math.abs(W.H[i] - h) < 5e-3) return;
    if (!u.H.has(i)) u.H.set(i, W.H[i]);
    W.H[i] = h;
    edits.set(i, h);
  };
  var eachCorner = (c, reach2, fn) => {
    const g = wayShape(c), r = WAYS[c.t].hw + reach2, [x0, y0, x1, y1] = c.box;
    for (let y = Math.max(0, Math.ceil(y0 - r)); y <= Math.min(N, y1 + r); y++) for (let x = Math.max(0, Math.ceil(x0 - r)); x <= Math.min(N, x1 + r); x++) {
      const p = project(g, x, y), f2 = p.d - WAYS[c.t].hw;
      if (f2 < reach2) fn(x, y, f2, p);
    }
  };
  function buildWay(o) {
    const u = keepUndo(), fresh2 = /* @__PURE__ */ new Set(), T2 = WAYS[o.way], c = { ...o.c, id: net.nid++ };
    for (const b of o.raze) removeB(b);
    u.razed = o.raze.length;
    const by = /* @__PURE__ */ new Map();
    for (const q of o.cross) by.has(q.s) ? by.get(q.s).push(q) : by.set(q.s, [q]);
    for (const [s0, cuts2] of by) {
      let s = s0, off = 0;
      for (const q of cuts2.sort((m, n3) => m.a - n3.a)) {
        const part = (d) => {
          const b2 = s.b, n3 = splitSeg(s, d);
          return [...net.s.values()].filter((z) => z.a === n3.id || z.b === n3.id).sort((z) => z.b === b2 && z.a === n3.id ? 1 : -1);
        };
        let a = q.a - off, b = q.b - off;
        if (a > 0.35) {
          const [x, y] = part(a);
          fresh2.add(x.id);
          s = y;
          off += a;
          b -= a;
        }
        if (s.g.L - b > 0.35) {
          const [x, y] = part(b);
          x.k = 1;
          fresh2.add(x.id);
          s = y;
          off += b;
        } else s.k = 1;
        fresh2.add(s.id);
      }
    }
    net.cn.push(c);
    const old = /* @__PURE__ */ new Map();
    eachCorner(c, 9, (x, y) => old.set(y * 1e3 + x, softLand(x, y, 2)));
    eachCorner(c, 9, (x, y, f2) => {
      const h = W.H[hi(x, y)], all = channel(x, y, BED)?.f ?? 9;
      if (T2.wall) {
        if (f2 < BED) return setH(u, x, y, Math.min(h, T2.bed));
        if (all < BED || h < 0.02 || touched(x, y, "bid") || touched(x, y, "road")) return;
        const w = clamp(old.get(y * 1e3 + x), 0.36, 1.25), far2 = Math.max(0, f2 - 2);
        setH(u, x, y, clamp(h, w - far2 * 0.3, w + far2 * 0.5));
      } else {
        if (touched(x, y, "bid") || f2 > 0.2 && touched(x, y, "road")) return;
        const dip = fbm(x * 0.2, y * 0.2, 5) * 0.5;
        setH(u, x, y, Math.min(h, f2 < 0 ? Math.max(T2.bed, f2 * 0.95 - 0.05) : f2 < 1.2 ? f2 * 0.34 + dip * 0.2 : 0.4 + (f2 - 1.2) * (0.55 + dip)));
      }
    });
    u.gone = applyNet(u, fresh2);
    clearBanks();
    return u;
  }
  function clearBanks() {
    for (const c of net.cn) {
      const g = wayShape(c), r = WAYS[c.t].hw + (walled(c) ? 1 : 0.5), [x0, y0, x1, y1] = c.box;
      for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(N - 1, y1 + r); y++) for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(N - 1, x1 + r); x++) if (project(g, x + 0.5, y + 0.5).d < r) W.zone[idx(x, y)] = W.tree[idx(x, y)] = 0;
    }
  }
  function planFill(c) {
    const g = wayShape(c), o = { fill: c, g, raze: [], why: "", cost: Math.round(g.L * WAYS[c.t].cost * 0.2) };
    for (const b of C2.b.values()) if (b.s && S[b.s].dock && boxNear(g, WAYS[c.t].hw + 1.5, box(b))) o.why = S[b.s].n + " needs this water";
    if (!o.why && !afford(o.cost)) o.why = "Not enough money";
    return o;
  }
  var boxNear = (g, r, b) => runsInto(g, r, b);
  function buildFill(o) {
    const u = keepUndo(), c = o.fill, g = wayShape(c), T2 = WAYS[c.t], p = {}, fresh2 = /* @__PURE__ */ new Set(), r = T2.hw + (T2.wall ? 1.6 : 2.2), to = [];
    net.cn = net.cn.filter((q) => q !== c);
    eachCorner(c, T2.wall ? BED : 1.4, (x, y, f2, q) => {
      const e = channel(x, y, BED);
      if (e && e.f < (walled(e.way) ? BED : 0.3)) return;
      along(g, q.s, p);
      const a = land(p.x - p.ty * r, p.y + p.tx * r), b = land(p.x + p.ty * r, p.y - p.tx * r), k = (q.side * q.d / r + 1) / 2;
      if (Math.max(a, b) < 0) return;
      to.push([x, y, lerp(a < 0 ? b * 0.5 : a, b < 0 ? a * 0.5 : b, a > 0 && b > 0 ? 1 - k : 0.5)]);
    });
    for (const [x, y, h] of to) if (h > W.H[hi(x, y)]) setH(u, x, y, h);
    for (const s of list) if (s.k === 1 && !s.hwy) {
      along(s.g, s.g.L / 2, p);
      let dry = project(g, p.x, p.y).d < T2.hw + 2;
      for (let i = 0; i <= 6 && dry; i++) {
        along(s.g, s.g.L * i / 6, p);
        if (Math.abs(high(s, s.g.L * i / 6) - land(p.x, p.y)) > 0.3 || land(p.x, p.y) < 0.05) dry = false;
      }
      if (dry) {
        s.k = 0;
        fresh2.add(s.id);
      }
    }
    u.gone = applyNet(u, fresh2);
    return u;
  }
  function snapLine(u, v, t3, grid) {
    const m = LINES[t3].m, b = at(u, v);
    if (b?.s && plugs(b.s, m)) return { x: b.x + b.w / 2, y: b.y + b.d / 2, b };
    let best = null, bd = 1.1;
    for (const l2 of net.li) if (LINES[l2.t].m === m) for (const [x, y] of [[l2.x0, l2.y0], [l2.x1, l2.y1]]) {
      const d = Math.hypot(x - u, y - v);
      if (d < bd) {
        bd = d;
        best = { x, y, li: l2, end: 1 };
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
      const n3 = nearest(u, v, 1.6, (s) => s.k === 0 && (m === "oil" || ROADS[s.t].util));
      if (n3) {
        const p = along(n3.seg.g, n3.s);
        return { x: p.x, y: p.y, s: n3.seg };
      }
    }
    return grid ? { x: Math.floor(u) + 0.5, y: Math.floor(v) + 0.5 } : { x: u, y: v };
  }
  function planLine(a, b, t3) {
    const T2 = LINES[t3], L2 = Math.hypot(b.x - a.x, b.y - a.y), o = { line: t3, a, b, L: L2, raze: [], why: "", cost: 0 }, bad2 = (w) => o.why ||= w;
    if (L2 < 1) return bad2("Too short"), o;
    o.g = curveTable(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b);
    const hit = /* @__PURE__ */ new Set();
    let wet2 = 0, n3 = 0;
    for (let d = 0; d <= L2; d += 0.25) {
      const x = a.x + (b.x - a.x) * d / L2, y = a.y + (b.y - a.y) * d / L2;
      if (!owned(Math.floor(x), Math.floor(y))) bad2("You do not own this land yet");
      if (land(x, y) < -0.2) wet2++;
      n3++;
      if (T2.air) for (const [p, q] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
        const e = at(x + p, y + q);
        if (e && e !== a.b && e !== b.b) hit.add(e);
      }
    }
    o.raze = [...hit];
    const keep = o.raze.find((e) => e.s);
    if (keep) bad2(`${S[keep.s].n} is in the way. Go round it, or bury a cable.`);
    o.cost = Math.round(L2 * T2.cost * (1 + wet2 / n3 * (T2.air ? 0.5 : 1.2)));
    if (!o.why && !afford(o.cost)) bad2("Not enough money");
    return o;
  }
  function buildLine(o) {
    const u = keepUndo(), make2 = (t3, x0, y0, x1, y1) => net.li.push({ id: net.nid++, t: t3, x0: r32(x0), y0: r32(y0), x1: r32(x1), y1: r32(y1) });
    for (const b of o.raze) removeB(b);
    for (const e of [o.a, o.b]) if (e.li && !e.end) {
      const l = net.li.find((q) => q.id === e.li.id);
      if (!l || Math.hypot(e.x - l.x0, e.y - l.y0) < 0.3 || Math.hypot(e.x - l.x1, e.y - l.y1) < 0.3) continue;
      net.li = net.li.filter((q) => q !== l);
      make2(l.t, l.x0, l.y0, e.x, e.y);
      make2(l.t, e.x, e.y, l.x1, l.y1);
    }
    make2(o.line, o.a.x, o.a.y, o.b.x, o.b.y);
    u.gone = applyNet(u, /* @__PURE__ */ new Set());
    return u;
  }
  function cutLine(l) {
    const u = keepUndo();
    net.li = net.li.filter((q) => q !== l);
    u.gone = applyNet(u, /* @__PURE__ */ new Set());
    return u;
  }
  var RGRADE = 0.07;
  var RMAXG = 0.1;
  function snapRail(u, v, grid, y) {
    const level2 = (h) => y === void 0 || Math.abs(h - y) < 0.4;
    const n3 = railNodeNear(u, v, 0.62, (q) => level2(q.h));
    if (n3) return { x: n3.x, y: n3.y, h: n3.h, node: n3, rail: 1 };
    const e = nearestRail(u, v, 0.9, (s) => level2(high(s, project(s.g, u, v).s)));
    if (e) {
      const s = e.seg, d = e.s, p = along(s.g, d);
      for (const [id, at22] of [[s.a, 0], [s.b, s.g.L]]) if (Math.abs(d - at22) < 0.7) {
        const q = net.rn.get(id);
        return { x: q.x, y: q.y, h: q.h, node: q, rail: 1 };
      }
      return { x: p.x, y: p.y, h: high(s, d), seg: s, s: d, tx: p.tx, ty: p.ty, rail: 1 };
    }
    if (grid) return { x: Math.floor(u) + 0.5, y: Math.floor(v) + 0.5 };
    return { x: u, y: v };
  }
  function railHeading(a, b) {
    const D = a.node ? a.node.arms.map((q) => [-q.dx, -q.dy]) : a.seg ? [[a.tx, a.ty], [-a.tx, -a.ty]] : [];
    if (!D.length || !b) return null;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = [(b.x - a.x) / l, (b.y - a.y) / l], [x, y] = D.reduce((p, q) => q[0] * e[0] + q[1] * e[1] > p[0] * e[0] + p[1] * e[1] ? q : p);
    return { x, y };
  }
  function crossings(g, find) {
    const near3 = /* @__PURE__ */ new Set(), out = [];
    for (let d = 0; d <= g.L + 1; d += 1) {
      const p = along(g, d);
      for (const r of find(p.x, p.y, 1.2)) near3.add(r);
    }
    for (const r of near3) for (const c of cuts(g, r.g)) {
      const e = along(g, c.a), f2 = along(r.g, c.b);
      out.push({ d: c.a, s: r, sd: c.b, h: high(r, c.b), sin: Math.abs(e.tx * f2.ty - e.ty * f2.tx), x: e.x, y: e.y });
    }
    return out.sort((p, q) => p.d - q.d);
  }
  function crossingOk(q, road) {
    if (q.sin < 0.5) return "A level crossing needs the road to cross at a wider angle";
    for (const [id, at22] of [[road.a, 0], [road.b, road.g.L]]) if (Math.abs(q.sd - at22) < 1.3 && net.n.get(id)?.arms.length > 2) return "A level crossing cannot be at a junction";
    return "";
  }
  function planRail(a, c, b, t3, lv) {
    const T2 = ROADS[t3], o = { t: t3, rail: 1, segs: [], cost: 0, why: "", raze: [], len: 0 }, bad2 = (w) => {
      o.why ||= w;
      return o;
    };
    c ||= { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const g = curveTable(a, c, b), L2 = g.L;
    o.len = L2;
    o.g = g;
    if (L2 < 1) return bad2("Too short");
    for (let i = 1; i <= g.m && !g.straight; i++) if (Math.abs(turnTo(Math.atan2(g.TY[i - 1], g.TX[i - 1]), Math.atan2(g.TY[i], g.TX[i]))) / (L2 / g.m) > 1 / T2.rmin) {
      bad2("That curve is too tight for trains. Make it wider.");
      break;
    }
    for (const [q, dx, dy] of [[a, g.TX[0], g.TY[0]], [b, -g.TX[g.m], -g.TY[g.m]]]) if (q.rail) {
      const arms = q.node ? q.node.arms.map((z) => [z.dx, z.dy]) : [[q.tx, q.ty], [-q.tx, -q.ty]];
      if (q.node && q.node.arms.length > 2) bad2("Three tracks already meet there");
      if (!arms.some(([x, y]) => -(dx * x + dy * y) > Math.cos(0.33))) bad2("Trains cannot turn that sharply. Join the track in line with it.");
    }
    const own2 = (q, r) => q.rail && (q.node ? r.a === q.node.id || r.b === q.node.id : r === q.seg);
    const XR = crossings(g, around), XT = crossings(g, aroundRail).filter((q) => !(q.d < 0.8 && own2(a, q.s) || q.d > L2 - 0.8 && own2(b, q.s)));
    const X = [...XR.map((q) => ({ ...q, road: 1 })), ...XT];
    const n3 = Math.max(2, Math.ceil(L2 / 0.4)), ds = L2 / n3, p = {}, base2 = [], wet2 = [], sea = [], gr = [];
    for (let i = 0; i <= n3; i++) {
      along(g, ds * i, p);
      const w = wetAt(p.x, p.y, T2.tw + 0.6), s = softLand(p.x, p.y, 2) + LIFT;
      sea.push(w);
      wet2.push(w && lv >= 0);
      gr.push(land(p.x, p.y));
      base2.push(lv < 0 ? w ? clamp(s + lift(lv), -1.05, -0.68) : s + lift(lv) : Math.max(s, w ? OVERWATER : -9) + lift(lv));
    }
    const fix = [];
    if (a.rail) fix.push({ i: 0, h: a.h });
    if (b.rail) fix.push({ i: n3, h: b.h });
    const profile = () => {
      let h2 = base2.slice();
      const F2 = new Map(fix.map((q) => [q.i, q.h]));
      for (const [i, v] of F2) h2[i] = v;
      for (let k = 0; k < 60; k++) {
        const m = h2.slice();
        for (let i = 0; i <= n3; i++) if (!F2.has(i)) {
          m[i] = 0.5 * h2[i] + 0.25 * ((h2[i - 1] ?? h2[i]) + (h2[i + 1] ?? h2[i]));
          if (wet2[i]) m[i] = Math.max(m[i], OVERWATER);
          else if (sea[i]) m[i] = Math.min(m[i], -0.68);
        }
        h2 = m;
      }
      let fits2 = false;
      for (const G4 of [RGRADE, RMAXG]) {
        let ok = true;
        const r = h2.map((v, i) => {
          let lo = -1e9, up = 1e9;
          for (const [j, f2] of F2) {
            lo = Math.max(lo, f2 - G4 * ds * Math.abs(i - j));
            up = Math.min(up, f2 + G4 * ds * Math.abs(i - j));
          }
          if (lo > up + 1e-6) ok = false;
          return clamp(v, lo, Math.max(lo, up));
        });
        const A2 = r.slice(), B = r.slice();
        for (let i = 1; i <= n3; i++) {
          A2[i] = Math.max(A2[i], A2[i - 1] - G4 * ds);
          B[i] = Math.min(B[i], B[i - 1] + G4 * ds);
        }
        for (let i = n3 - 1; i >= 0; i--) {
          A2[i] = Math.max(A2[i], A2[i + 1] - G4 * ds);
          B[i] = Math.min(B[i], B[i + 1] + G4 * ds);
        }
        h2 = lv < 0 ? B : A2.map((v, i) => (v + B[i]) / 2);
        fits2 ||= ok;
        if (ok && !(lv < 0 && h2.some((v, i) => sea[i] && v > -0.6))) return h2;
      }
      if (!fits2) bad2("Too steep for trains. Make it longer.");
      return h2;
    };
    let h = profile();
    for (const q of X) {
      const i = clamp(Math.round(q.d / ds), 1, n3 - 1), dh = h[i] - q.h;
      if (Math.abs(dh) < 0.28 && q.s.k === 0) {
        q.level = 1;
        fix.push({ i, h: q.h });
      } else if (Math.abs(dh) < 0.44) fix.push({ i, h: q.h + Math.sign(dh || 1) * 0.45 });
    }
    if (fix.length) h = profile();
    const hAt = (d) => {
      const f2 = clamp(d / ds, 0, n3), i = Math.min(n3 - 1, f2 | 0);
      return lerp(h[i], h[i + 1], f2 - i);
    };
    const kind = h.map((v, i) => sea[i] ? v > 0.2 ? 1 : v < -0.6 ? 2 : 0 : v - gr[i] > 0.75 || lv > 0 && v - gr[i] > 0.25 ? 1 : gr[i] - v > 0.85 || lv < 0 && gr[i] - v > 0.46 ? 2 : 0);
    for (const q of X) {
      const i = clamp(Math.round(q.d / ds), 0, n3);
      if (q.level) {
        if (Math.abs(h[i] - q.h) > 0.05 || kind[i]) bad2(q.road ? "Not enough room to pass over or under that road" : "Not enough room to pass over or under that track");
        else if (q.road) bad2(crossingOk(q, q.s));
        else if (q.sin < 0.5) bad2("Tracks can only cross each other at a wider angle");
      } else if (Math.abs(h[i] - q.h) < 0.4) bad2(q.road ? "Not enough room to pass over or under that road" : "Not enough room to pass over or under that track");
    }
    const runs = [];
    for (let i = 0; i <= n3; i++) if (!runs.length || runs[runs.length - 1].k !== kind[i]) runs.push({ k: kind[i], a: i, b: i });
    else runs[runs.length - 1].b = i;
    for (const r of runs) if (r.k === 2 && (r.b - r.a + 1) * ds < 1.2 || r.k === 0 && runs.length > 1 && (r.b - r.a + 1) * ds < 0.7 && r.a > 0 && r.b < n3) r.k = r.k === 2 ? 0 : kind[Math.max(0, r.a - 1)];
    for (const r of runs) for (let i = r.a; i <= r.b; i++) if (r.k === 0 && h[i] < 0.12) {
      along(g, ds * i, p);
      if (sea[i] || wetNear(p.x, p.y, T2.tw + 1.6)) bad2(FLOODED);
    } else if (r.k === 0 && sea[i]) bad2(FLOODED);
    const cuts2 = [{ d: 0, at: a, h: h[0] }, { d: L2, at: b, h: h[n3] }];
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
      const p2 = all[i - 1], q = all[i], [, m] = piece(a, c, b, p2.t, q.t), P3 = p2.p, Q4 = q.p, C3 = g.straight ? { x: (P3.x + Q4.x) / 2, y: (P3.y + Q4.y) / 2 } : m;
      const r = [0, 0, 0];
      for (let j = 0; j <= n3; j++) if (ds * j >= p2.d - 1e-6 && ds * j <= q.d + 1e-6) r[kind[j]]++;
      const k = r[1] >= r[0] && r[1] >= r[2] && r[1] ? 1 : r[2] > r[0] ? 2 : 0, s = { A: p2, B: q, cx: C3.x, cy: C3.y, t: t3, k, g: curveTable(P3, C3, Q4), ha: p2.h, hb: q.h, trim: [0, 0] };
      const e = Math.max(0.1, ds), sl = (d) => (hAt(Math.min(L2, d + e)) - hAt(Math.max(0, d - e))) / (Math.min(L2, d + e) - Math.max(0, d - e));
      s.ma = sl(p2.d);
      s.mb = sl(q.d);
      s.wet = k === 1 && wet2[clamp(Math.round((p2.d + q.d) / 2 / ds), 0, n3)];
      o.cost += s.g.L * T2.cost * (s.wet ? SEA2 : PRICE[k]);
      o.segs.push(s);
    }
    o.cost = Math.round(o.cost);
    for (let d = 0; d <= L2; d += 0.4) {
      along(g, d, p);
      const hh = hAt(d);
      const band = (q, tx3, ty, w) => q.rail && Math.abs((p.x - q.x) * ty - (p.y - q.y) * tx3) < w;
      for (const [find, what] of [[around, "a road"], [aroundRail, "a track"]]) for (const s of find(p.x, p.y, 1.2)) {
        const q = project(s.g, p.x, p.y), w = (T2.tw + ROADS[s.t].tw) * 0.9 + 0.05;
        if (what === "a track" && (d < 14 && band(a, g.TX[0], g.TY[0], w) || d > L2 - 14 && band(b, g.TX[g.m], g.TY[g.m], w))) continue;
        if (q.d > (T2.tw + ROADS[s.t].tw) * 0.9 || Math.abs(high(s, q.s) - hh) > 0.36) continue;
        if (X.some((z) => !!z.road === (what === "a road") && Math.hypot(z.x - p.x, z.y - p.y) < (T2.tw + ROADS[s.t].tw) / Math.max(0.3, z.sin) + 0.3)) continue;
        bad2(`There is already ${what} here`);
      }
    }
    for (let d = 0; d <= L2; d += 0.4) {
      along(g, d, p);
      for (const r of [-T2.tw * 0.9, 0, T2.tw * 0.9]) if (!owned(Math.floor(p.x - p.ty * r), Math.floor(p.y + p.tx * r))) bad2("You do not own this land yet");
    }
    inTheWay(o);
    if (!o.why && !afford(o.cost)) bad2("Not enough money");
    return o;
  }
  function railNodeAt(q) {
    const p = q.p;
    if (p.node && net.rn.has(p.node.id)) return net.rn.get(p.node.id);
    if (!p.rail) return null;
    const e = p.seg && net.rs.has(p.seg.id) ? { seg: p.seg, s: p.s } : nearestRail(p.x, p.y, 0.25);
    if (!e) return railNodeNear(p.x, p.y, 0.3);
    shapeRail(e.seg);
    return splitRail(e.seg, e.s, param);
  }
  function buildRail(o) {
    const u = keepUndo(), fresh2 = /* @__PURE__ */ new Set(), all = [o.segs[0].A, ...o.segs.map((s) => s.B)], at22 = /* @__PURE__ */ new Map();
    for (const q of all) at22.set(q, railNodeAt(q) || addRailNode(q.p.x, q.p.y, q.h));
    for (const s of o.segs) {
      const a = at22.get(s.A), b = at22.get(s.B);
      if (a !== b) fresh2.add(addRail(a, b, s.cx, s.cy, s.t, s.k).id);
    }
    u.gone = applyNet(u, fresh2);
    return u;
  }

  // src/game.js
  var game_exports = {};
  __export(game_exports, {
    C: () => C2,
    G: () => G2,
    G2: () => G2,
    GOALS: () => GOALS,
    VIEWS: () => VIEWS,
    bindInput: () => bindInput,
    commit: () => commit,
    confirmGhost: () => confirmGhost,
    doUndo: () => doUndo,
    drive: () => drive2,
    drive2: () => drive2,
    getSel: () => getSel,
    home: () => home,
    landStroke: () => landStroke,
    leaveTitle: () => leaveTitle,
    loadCity: () => loadCity,
    newCity: () => newCity,
    plan: () => plan4,
    roadDown: () => roadDown,
    roadHover: () => roadHover,
    roadPoint: () => roadPoint,
    roadSet: () => roadSet,
    roadUp: () => roadUp,
    rotateGhost: () => rotateGhost,
    run: () => run2,
    sel: () => sel,
    select: () => select,
    setSpeed: () => setSpeed,
    setTool: () => setTool,
    setView: () => setView2,
    setView2: () => setView2,
    step: () => step22,
    takeLine: () => takeLine,
    titleScene: () => titleScene,
    undoCount: () => undoCount,
    wipe: () => wipe
  });

  // src/lines.js
  var HUE = { 1: [1, 0.78, 0.12], 2: [1, 0.9, 0.45], 3: [1, 0.48, 0.1], 4: [0.16, 0.62, 1], 5: [0.62, 0.46, 0.16], 6: [0.62, 0.34, 0.86] };
  var under2 = null;
  var mat = null;
  var keyA = "";
  var keyU = "";
  var wait = 0;
  var ground2 = (x, y) => Math.max(W.quay(x, y) ?? land(x, y), 0);
  function drop(m) {
    if (!m) return null;
    R.scene.remove(m);
    if (R.noAO.includes(m)) R.noAO.splice(R.noAO.indexOf(m), 1);
    m.geometry.dispose();
    return null;
  }
  function below() {
    under2 = drop(under2);
    mat ||= new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      uniforms: { t: { value: 0 } },
      vertexShader: "attribute vec3 hue; attribute vec3 run; varying vec3 c,r; void main(){c=hue;r=run;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec3 c,r; uniform float t; void main(){float a=1.-smoothstep(.7,1.,abs(r.y)); float p=r.z==0.?0.:smoothstep(.55,1.,sin((r.x-t*r.z)*2.4)); vec3 k=mix(c*.75,vec3(1.),p*.55)*(1.-.45*smoothstep(.35,.7,abs(r.y))); gl_FragColor=vec4(k*k,a*.95); \n#include <colorspace_fragment>\n}"
    });
    const P3 = [], H = [], Q4 = [], put3 = (x, y, h, c, a, b, s) => {
      P3.push(x - HALF, h, y - HALF);
      H.push(...c);
      Q4.push(a, b, s);
    };
    const ends = /* @__PURE__ */ new Map();
    for (const l of net.li) for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) {
      const k = LINES[l.t].m + Math.round(x * 20) + "," + Math.round(y * 20);
      ends.set(k, (ends.get(k) || 0) + 1);
    }
    for (const l of net.li) {
      const T2 = LINES[l.t], L2 = len(l), tx3 = (l.x1 - l.x0) / L2, ty = (l.y1 - l.y0) / L2, n3 = Math.ceil(L2), load = C2.grid?.[l.id] || 0, full = clamp(Math.abs(load) / T2.cap, 0, 1), c = full > 0.97 ? [1, 0.2, 0.12] : HUE[l.t], w = 0.15 + 0.06 * Math.min(1, T2.cap / 3e3), v = load ? Math.sign(load) * (0.8 + full * 1.4) : 0;
      for (let i = 0; i < n3; i++) {
        const q = [];
        for (const d of [L2 * i / n3, L2 * (i + 1) / n3]) for (const s of [-1, 1]) {
          const x = l.x0 + tx3 * d - ty * s * w, y = l.y0 + ty * d + tx3 * s * w;
          q.push([x, y, ground2(x, y) + 0.08, c, d, s, v]);
        }
        for (const k of [0, 1, 2, 2, 1, 3]) put3(...q[k]);
      }
      for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) {
        const j = joint(x, y, T2.m), ok = j.b || j.s || ends.get(T2.m + Math.round(x * 20) + "," + Math.round(y * 20)) > 1, h = ground2(x, y) + 0.1;
        for (const [r, hue] of [[0.36, ok ? [1, 1, 1] : [1, 0.15, 0.1]], [0.2, c]]) for (let i = 0; i < 14; i++) {
          put3(x, y, h, hue, 0, 0, 0);
          for (const e of [i, i + 1]) put3(x + Math.cos(e / 14 * 6.2832) * r, y + Math.sin(e / 14 * 6.2832) * r, h, hue, 0, 0, 0);
        }
      }
    }
    if (!P3.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P3, 3));
    g.setAttribute("hue", new THREE.Float32BufferAttribute(H, 3));
    g.setAttribute("run", new THREE.Float32BufferAttribute(Q4, 3));
    under2 = new THREE.Mesh(g, mat);
    under2.renderOrder = 12;
    under2.frustumCulled = false;
    R.scene.add(under2);
    R.noAO.push(under2);
  }
  function drawLines(dt, show2) {
    if (mat) mat.uniforms.t.value += dt;
    if (under2) under2.visible = show2;
    wait -= dt;
    if (wait > 0 && (!show2 || under2 || !net.li.length)) return;
    wait = 0.5;
    const plug = (x, y, m) => joint(x, y, m).b?.id || 0;
    const a = net.li.map((l) => [l.id, l.t, plug(l.x0, l.y0, LINES[l.t].m), plug(l.x1, l.y1, LINES[l.t].m)].join(":")).join() + "|" + (net.li.length ? net.ver + "," + W.ver.terrain : 0);
    if (a !== keyA) {
      keyA = a;
      keyU = "";
    }
    if (!show2) return;
    const u = a + "|" + net.ver + net.li.map((l) => Math.round((C2.grid?.[l.id] || 0) / LINES[l.t].cap * 12) + Math.sign(C2.grid?.[l.id] || 0)).join();
    if (u !== keyU) {
      keyU = u;
      below();
    }
  }
  function clearLines() {
    keyA = keyU = "";
    wait = 0;
  }

  // src/econ.js
  var R2 = rng(3);
  function yieldOf(b) {
    const c = S[b.s];
    if (c.wood) {
      let n3 = 0;
      const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
      for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
        const u = Math.floor(cx + x), v = Math.floor(cy + y);
        if (x * x + y * y < 66 && inMap(u, v)) n3 += W.tree[idx(u, v)];
      }
      return clamp(n3 / 190, 0, 1.25);
    }
    if (c.crop) return clamp(1.08 - avg(b, "pol") * 2.4, 0.1, 1.08);
    return 1;
  }
  function answer(id, yes) {
    const e = C2.eco, o = e.offers.find((q) => q.id === id);
    if (!o) return false;
    e.offers = e.offers.filter((q) => q !== o);
    if (yes) e.deals = [...e.deals, { ...o, end: C2.day + o.days, done: 0, miss: 0 }];
    return true;
  }
  var GRADES = [[85, "AAA", 4], [72, "AA", 5], [60, "A", 6.5], [48, "BBB", 8], [35, "BB", 10], [22, "B", 12.5], [0, "CCC", 16]];

  // src/ui.js
  var ui_exports = {};
  __export(ui_exports, {
    act: () => act,
    bname: () => bname,
    build: () => build2,
    closeAll: () => closeAll,
    closeSheets: () => closeSheets,
    confirmBar: () => confirmBar,
    cost: () => cost2,
    enter: () => enter2,
    enter2: () => enter2,
    goal: () => goal,
    inspect: () => inspect,
    levelUp: () => levelUp,
    moveCost: () => moveCost,
    photo: () => photo,
    refresh: () => refresh,
    refreshSaves: () => refreshSaves,
    roadBar: () => roadBar,
    showTitle: () => showTitle,
    speed: () => speed,
    tileInfo: () => tileInfo,
    toast: () => toast,
    toolState: () => toolState,
    undoState: () => undoState,
    viewState: () => viewState
  });

  // src/landui.js
  var $2 = (q) => document.querySelector(q);
  var KEYS3 = Object.keys(PRESET);
  var HUES2 = { stone: "#d8d4cc", coal: "#22262b", iron: "#b5532c", rare: "#8f5bd6" };
  var pick4 = { map: "delta", n: 128, seed: 0, ...PRESET };
  var timer = 0;
  var plain = () => MAPS[pick4.map] && pick4.n === 128 && !pick4.seed && KEYS3.every((k) => pick4[k] === PRESET[k]);
  var gen2 = () => plain() ? null : { type: pick4.map, seed: pick4.seed || MAPS[pick4.map]?.seed || 7, ...Object.fromEntries(KEYS3.map((k) => [k, pick4[k]])) };
  var landChoice = () => ({ map: pick4.map, n: pick4.n, gen: gen2() });
  function setLand(k, v) {
    pick4[k] = k === "map" ? v : +v;
    words();
    draw3(k === "map" || k === "n" ? 0 : 40);
  }
  function surprise() {
    pick4.seed = 1 + (Math.random() * 99999 | 0);
    for (const k of KEYS3) {
      pick4[k] = Math.round((20 + Math.random() * 65) / 5) * 5;
      $2("#g-" + k).value = pick4[k];
    }
    const all = Object.keys(LANDS).filter((k) => k !== pick4.map);
    const b = $2(`[data-g=map][data-v=${all[Math.random() * all.length | 0]}]`);
    document.querySelectorAll("[data-g=map]").forEach((e) => e.setAttribute("aria-pressed", e === b));
    setLand("map", b.dataset.v);
  }
  function openLand() {
    words();
    draw3(0);
  }
  function words() {
    $2("#map-t").textContent = LANDS[pick4.map].text;
    const weak = R.quality === "low" || matchMedia("(pointer:coarse)").matches;
    $2("#size-t").textContent = pick4.n === 128 ? "Runs well on any computer." : pick4.n === 256 ? "Room for several towns. " + (weak ? "Fine on this device until the city gets very big." : "A very big city needs a good computer.") : weak ? "This device may struggle once a city this size fills up. Large is the safer choice." : "Room for a whole region. A city that fills it needs a strong computer.";
  }
  function draw3(ms) {
    clearTimeout(timer);
    timer = setTimeout(paint, ms);
  }
  function paint() {
    const cv = $2("#lmap"), P3 = cv.width, c = cv.getContext("2d"), g = gen2(), n3 = pick4.n, at4 = surface(pick4.map, g, n3), m = 10 * n3 / 128, k = (n3 + 2 * m) / P3, img = c.createImageData(P3, P3), row2 = new Float32Array(P3 + 1), old = new Float32Array(P3 + 1), dry = pick4.map === "desert", w = g || { type: pick4.map, seed: MAPS[pick4.map].seed, forest: 50 };
    for (let j = 0; j < P3; j++) {
      for (let i = 0; i <= P3; i++) row2[i] = at4(i * k - m, j * k - m);
      for (let i = 0; i < P3; i++) {
        const x = i * k - m, y = j * k - m, h = row2[i], o = (j * P3 + i) * 4, inside2 = x > 0 && y > 0 && x < n3 && y < n3;
        let r, q, b;
        if (h < 0) {
          const s = clamp(1 + h / 2, 0, 1);
          r = 24 + 60 * s;
          q = 100 + 60 * s;
          b = 138 + 40 * s;
        } else {
          const t3 = clamp((h - 2.2) / 8, 0, 1), f2 = inside2 && woods(w, x, y, h) > 0.45 ? 0.72 : 1, s = clamp(1 + (h - row2[i + 1] + (h - (j ? old[i] : h))) * 0.42 / k, 0.5, 1.4);
          r = ((dry ? 208 : h < 0.16 ? 222 : 128) * (1 - t3) + 168 * t3) * f2 * s;
          q = ((dry ? 178 : h < 0.16 ? 208 : 172) * (1 - t3) + 160 * t3) * f2 * s;
          b = ((dry ? 126 : h < 0.16 ? 160 : 84) * (1 - t3) + 150 * t3) * f2 * s;
        }
        const d = inside2 ? 1 : 0.55;
        img.data[o] = r * d;
        img.data[o + 1] = q * d;
        img.data[o + 2] = b * d;
        img.data[o + 3] = 255;
      }
      old.set(row2);
    }
    c.putImageData(img, 0, 0);
    const X = (x) => (x + m) / k;
    for (const d of deposits(pick4.map, g, n3)) {
      c.beginPath();
      c.arc(X(d.x), X(d.y), Math.max(2.6, d.r / k * 0.55), 0, 7);
      c.fillStyle = HUES2[d.k];
      c.fill();
      c.strokeStyle = "#fff";
      c.lineWidth = 1.2;
      c.stroke();
    }
    c.lineWidth = 3;
    c.strokeStyle = "#fff";
    c.beginPath();
    c.moveTo(0, X(n3 / 2 + 0.5));
    c.lineTo(X(41), X(n3 / 2 + 0.5));
    c.stroke();
    c.lineWidth = 2;
    c.setLineDash([6, 4]);
    c.strokeRect(X(32), X(n3 / 2 - 32), 32 / k, 64 / k);
    c.setLineDash([]);
    cv.setAttribute("aria-label", `Map of the land: ${LANDS[pick4.map].name}, ${SIZES[n3].toLowerCase()} size`);
  }

  // src/ecoui.js
  var wage = (e = C2.eco) => Math.round(e.wage * 124) * 10;
  var rentOf = (e = C2.eco) => Math.round(e.rent * 37) * 10;
  var grade = () => GRADES.find((g) => C2.eco.credit >= g[0]) || GRADES[6];
  var pct = (v) => Math.round(v * 100) + "%";
  var price = (g) => GOODS[g].p * (C2.eco.px[g] ?? 1);
  var cash = (p) => "§" + (p < 10 ? p.toFixed(2) : p < 100 ? p.toFixed(1) : fmt(p));
  var trend = (i, good2 = 1) => {
    const h = C2.eco.hist, now = h.at(-1)?.[i], was = h.at(-4)?.[i] ?? h[0]?.[i];
    if (now === void 0 || was === void 0 || h.length < 2) return "";
    const d = now - was, big = Math.abs(d) > Math.max(0.012, Math.abs(was) * 0.018);
    return big ? `<em class="${d * good2 > 0 ? "pos" : "neg"}" title="${d > 0 ? "Rising" : "Falling"} over the last months">${d > 0 ? "▲" : "▼"}</em>` : '<em title="Steady">●</em>';
  };
  var row = (name, val, why, tr = "") => `<li><span><b>${name}</b><small>${why}</small></span><strong>${val}${tr}</strong></li>`;
  function cityTab() {
    const e = C2.eco, un = C2.workers ? 1 - C2.employed / C2.workers : 0, free3 = C2.homes ? 1 - C2.pop / C2.homes : 0, short = C2.jobs > C2.workers * 1.05, share = e.burden * 0.31, L2 = [];
    const wave = e.cyc > 1.07 ? "Boom" : e.cyc > 1.02 ? "Growing" : e.cyc > 0.97 ? "Steady" : e.cyc > 0.92 ? "Slow" : "Slump";
    L2.push(row("Regional economy", wave, e.cyc > 1.02 ? "Good prices and strong demand. Waves like this come and go." : e.cyc < 0.97 ? "Prices and demand are down. It will pass." : "Prices and demand are normal.", trend(5)));
    L2.push(row("Wages", money(wage()), short ? "Firms compete for too few workers. They need more homes nearby." : un > 0.08 ? `${pct(un)} of workers have no job, which keeps pay low.` : C2.edu > 0.45 ? "Educated workers earn more." : "Workers and jobs are in balance.", trend(0)));
    L2.push(row("Rent", money(rentOf()), free3 < 0.08 ? "Almost every home is taken. Zone more homes to bring it down." : e.rent > 1.2 ? "Good locations and good pay push rents up." : "There are homes to spare.", trend(1, -1)));
    L2.push(row("Rent as a share of pay", pct(share), share > 0.4 ? "Too much. People cut spending, and crime creeps up." : share > 0.34 ? "A bit tight." : "Comfortable, so people spend in the shops."));
    L2.push(row("Trip to work", Math.round(e.com) + " min", e.com > 34 ? "Long trips wear people out and make them late. Mix jobs and homes, or add transit." : e.com > 24 ? "Acceptable." : "Short. People arrive fresh and firms get more done.", trend(2, -1)));
    L2.push(row("Off sick", pct(e.sick), e.sick > 0.08 ? "Smoke, garbage and thin health care keep people home." : "Clean air and good care keep people at work.", trend(3, -1)));
    L2.push(row("Work done per person", pct(e.prod), "Follows trips to work, health, schooling and mood."));
    L2.push(row("Money to spend", pct(e.spend), e.spend < 0.85 ? "Rent, taxes or missing jobs leave little for the shops." : e.spend > 1.1 ? "Good pay is filling the tills." : "Normal.", trend(4)));
    L2.push(row("Shops", e.cust > 1.15 ? "Crowded" : e.cust > 0.85 ? "Busy enough" : "Quiet", e.cust > 1.15 ? "Room for more shops." : e.cust > 0.85 ? "Customers and shops are in balance." : "Too many shops for the money people have."));
    L2.push(row("Everyday goods", e.goods > 1.1 ? "Plenty" : e.goods > 0.75 ? "Enough" : "Short", e.goods > 1.1 ? "What the city does not need leaves by truck and earns you a duty." : e.goods > 0.75 ? "Factories keep the shelves full." : "Shops buy from outside at a higher price. Zone more industry."));
    L2.push(row("Visitors", fmt(C2.tour), e.sights ? `The sights could draw ${fmt(e.sights)} a month. ${e.charm < 0.8 ? "Crime, smoke, jams or low spirits put many off." : "Word gets around that it is pleasant here."}` : "Build a landmark or a hotel to bring visitors."));
    return `<p>Everything here moves slowly, and everything pulls on something else.</p><ul class="ec">${L2.join("")}</ul>${e.in < 0.98 ? "<p>This city is from an earlier version. The new rules are being phased in over its first year.</p>" : ""}`;
  }
  var spark = (h) => {
    if (!h || h.length < 2) return '<svg viewBox="0 0 60 20"></svg>';
    const a = Math.min(...h), b = Math.max(...h, a + 0.08);
    return `<svg viewBox="0 0 60 20" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="${h.at(-1) >= h[0] ? "#1b8f5a" : "#d8402a"}" stroke-width="2" vector-effect="non-scaling-stroke" d="${h.map((v, i) => `${i ? "L" : "M"}${(i / (h.length - 1) * 60).toFixed(1)} ${(18 - (v - a) / (b - a) * 16).toFixed(1)}`).join("")}"/></svg>`;
  };
  function marketTab() {
    const e = C2.eco, D = C2.deal, B = new Set([...C2.b.values()].map((b) => b.s)), cap0 = [...C2.b.values()].reduce((n3, b) => n3 + (b.s === "depot" ? 900 : b.s === "harbour" ? 1500 : 0), 300), tanks = [...C2.b.values()].reduce((n3, b) => n3 + (S[b.s]?.store || 0), 0), mine = [], rest2 = [];
    for (const g in GOODS) if (g !== "goods" && g !== "power" && g !== "water") ((e.made[g] || 0) > 0.5 || (e.stock[g] || 0) > 1 ? mine : rest2).push(g);
    const line = (g) => {
      const G4 = GOODS[g], hold2 = !!D.hold[g], cap2 = cap0 + (g === "oil" || g === "fuel" || g === "plastics" ? tanks : 0);
      return `<li class="mk"><span><b>${G4.n}</b><small>${fmt(e.made[g] || 0)} ${G4.u} a month, ${fmt(e.stock[g] || 0)} in store</small></span>${spark(e.ph[g])}<strong>${cash(price(g))}</strong><button class="tg" data-a="hold" data-v="${g}" aria-pressed="${!hold2}" title="${hold2 ? `Stored up to ${fmt(cap2)} ${G4.u}. Click to sell again.` : "Sold every day. Click to keep it for a better price or a contract."}">${hold2 ? "Keeping" : "Selling"}</button></li>`;
    };
    const util = (g, s, k, name) => !B.has(s) ? "" : `<li class="mk"><span><b>${GOODS[g].n}</b><small>${D[k] === 0 ? "Nothing sold" : `${fmt(e.lines[g] || 0)} ${GOODS[g].u} sold a month`}</small></span>${spark(e.ph[g])}<strong>${cash(price(g))}</strong><button class="tg" data-a="line" data-v="${k}" aria-pressed="${D[k] !== 0}" title="${name}">${D[k] === 0 ? "Off" : "Selling"}</button></li>`;
    const u = util("power", "gridlink", "sellP", "Sells what the city does not use") + util("water", "waterlink", "sellW", "Sells what the city does not use");
    let h = "";
    if (!mine.length && !u) h = '<p class="al">You have nothing to sell yet. Open Earn and start with a mine, a farm or a forestry camp.</p>';
    else h = `<ul class="ec">${mine.map(line).join("")}${u}</ul>`;
    if (mine.length && !B.has("depot") && !(e.port > 0.3)) h += "<p>Without a trade depot or a cargo harbour you get 70% of these prices.</p>";
    if (e.port > 0.05) h += `<p>Ships pay ${Math.round(15 * e.port)}% more than these prices and carry ${fmt(e.shipped || 0)} t a month.</p>`;
    if (B.has("gridlink")) h += `<label class="sw"><input type="checkbox" id="buyP" data-i="buyP" ${D.buyP === 0 ? "" : "checked"}><span><b>Buy power when short</b><small>Up to 120 MW for each exchange, at a higher price.${e.imp > 1 ? ` Buying ${fmt(e.imp)} MW now.` : ""}</small></span></label>`;
    return h + `<h3>${mine.length ? "Other prices" : "Prices"}</h3><ul class="pr">${rest2.map((g) => `<li><span>${GOODS[g].n}</span>${spark(e.ph[g])}<b>${cash(price(g))}</b></li>`).join("")}</ul><p>Prices drift with the region. Selling a lot of one thing pushes its price down.</p>`;
  }
  var months = (d) => {
    const m = d / 30;
    return m < 1 ? `${Math.max(0, Math.round(d))} days` : m < 1.75 ? "1 month" : `${Math.round(m)} months`;
  };
  function dealTab() {
    const e = C2.eco, B = [...C2.b.values()], can = B.some((b) => ["depot", "gridlink", "harbour"].includes(b.s));
    const what = (o) => o.g === "power" ? `${fmt(o.qty)} MW of electricity` : `${fmt(o.qty)} ${GOODS[o.g].u} of ${GOODS[o.g].n.toLowerCase()}`;
    let h = "";
    if (e.deals.length) h += "<h3>Running</h3>" + e.deals.map((o) => {
      const p = o.g === "power" ? 1 - (o.end - C2.day) / o.days : o.done / o.qty, left = o.end - C2.day, late = o.g !== "power" && p + 0.15 < 1 - left / o.days;
      return `<div class="deal"><b>${what(o)} for ${TOWNS[o.town]}</b><span class="bar"><i style="width:${clamp(p * 100, 0, 100)}%;background:${late ? "#e8a72c" : "#1b8f5a"}"></i></span><small>${o.g === "power" ? `Keep it flowing for ${months(left)} more.${o.miss ? ` ${o.miss} of 20 days missed.` : ""}` : `${Math.round(p * 100)}% delivered, ${months(left)} left.${late ? " Running late." : ""}`} Bonus ${money(o.bonus)}, penalty ${money(o.fine)}.</small></div>`;
    }).join("");
    h += "<h3>Offers</h3>";
    if (e.offers.length) h += e.offers.map((o) => {
      const over = Math.round((o.price / price(o.g) - 1) * 100), make2 = o.g === "power" ? 0 : e.made[o.g] || 0, need = o.g === "power" ? 0 : Math.max(0, o.qty - (e.stock[o.g] || 0)) / o.days * 30, ok = o.g === "power" ? C2.util.pw[1] - C2.util.pw[0] >= o.qty : make2 >= need;
      return `<div class="deal"><b>${TOWNS[o.town]} wants ${what(o)}</b><small>${o.g === "power" ? `For ${months(o.days)}` : `Within ${months(o.days)}`}, at ${cash(o.price)} each (${over >= 0 ? over + "% above" : -over + "% below"} today's price). Bonus ${money(o.bonus)}, penalty ${money(o.fine)}.</small><small class="${ok ? "pos" : "neg"}">${o.g === "power" ? ok ? "You have enough spare power." : "You do not have this much to spare." : make2 > 0.5 ? ok ? `You make ${fmt(make2)} a month, which is enough.` : `You make ${fmt(make2)} a month and need ${fmt(need)}.` : "You do not make this yet."}</small><div class="two"><button class="btn" data-a="deal" data-v="${o.id}">Accept</button><button class="btn red" data-a="nodeal" data-v="${o.id}">Decline</button></div></div>`;
    }).join("");
    else h += can ? "<p>No offers right now. Towns ask every month or two, mostly for what you already make.</p>" : '<p class="al">Build a trade depot, a cargo harbour or a power exchange and other towns will start to ask.</p>';
    const R3 = TOWNS.map((t3, i) => [t3, e.rep[i] ?? 50]).filter((a) => a[1] !== 50);
    if (R3.length) h += `<h3>How they see you</h3><ul class="pr">${R3.map(([t3, v]) => `<li><span>${t3}</span><span class="bar"><i style="width:${v}%;background:${v < 40 ? "#d8402a" : "#1b8f5a"}"></i></span><b>${v > 70 ? "Trusted" : v > 40 ? "Fine" : "Wary"}</b></li>`).join("")}</ul><p>Trusted cities are offered better prices.</p>`;
    return h;
  }
  var CAUSE = {
    Rent: (b) => b.z <= 2 ? "Rent eats too much of their pay. More homes in the city would bring it down." : "Rent here is high for a business like this.",
    Commute: (b) => `The trip to work takes ${Math.round(b.com ?? C2.eco.com)} minutes. Jobs nearby, faster roads or transit would help.`,
    Wages: (b) => b.z <= 2 ? "Pay is low because there are more workers than jobs." : "Wages are high because workers are scarce. More homes would ease it.",
    "Tax rise": () => "They are still cross about the latest tax rise. That fades in a few months.",
    Taxes: () => "They feel their taxes are too high.",
    Illness: () => "Many people are off sick. Look at smoke, garbage and health care.",
    Jobs: () => "Too many people are looking for work. Zone shops, industry or offices.",
    Pollution: () => "The air is bad. Move industry away or plant trees.",
    Noise: () => "It is too noisy here.",
    Police: () => "They do not feel safe. Police, jobs and lower rents all cut crime.",
    Crime: () => "Crime is hurting business. Police, jobs and lower rents all help.",
    Garbage: () => "Garbage is piling up outside.",
    Sewage: () => "Sewage is backing up. Build another sewage works.",
    Traffic: () => "Jams slow everything down.",
    Workers: () => "There are not enough workers to fill the jobs. Zone more homes.",
    Customers: () => "Too few customers. People need better pay, lower rent or fewer rival shops.",
    Supplies: () => "Shops have to buy goods from far away. More industry would help.",
    Staff: () => "Staff get less done because of long trips, illness or low spirits.",
    Economy: () => "The whole region is in a slump. It will pass.",
    Health: () => "There is little health care in reach.",
    Schools: () => "There is no school in reach.",
    Skills: () => "Workers lack the schooling this business needs.",
    Parking: () => "Parking fees keep some customers away.",
    Tolls: () => "Tolls make every delivery dearer.",
    Location: () => "The location is poor. Parks and services nearby would lift it."
  };
  function cause(b) {
    const t3 = Object.entries(b.t || {}).filter((a) => a[1] < -3 && a[0] !== "Utilities").sort((a, c) => a[1] - c[1])[0];
    return t3 && CAUSE[t3[0]] ? `<p class="why">${CAUSE[t3[0]](b)}</p>` : "";
  }
  function plantRows(b, s) {
    const r = [], e = C2.eco, good2 = s.ore ? ["stone", "coal", "iron", "rare"][b.v] : s.make?.[0];
    if (s.jobs) r.push(["Staff", `${fmt(b.job || 0)} of ${fmt(s.jobs)}`]);
    if (s.earn) r.push(["Earns", money(b.out || 0) + " a month"]);
    if (good2) {
      r.push(["Makes", `${fmt(b.out || 0)} ${GOODS[good2].u} of ${GOODS[good2].n.toLowerCase()} a month`]);
      r.push(["Worth", money((b.out || 0) * price(good2)) + " a month"]);
    }
    for (const g in s.use) {
      const n3 = s.use[g] * clamp((b.job || 0) / s.jobs, 0, 1), own2 = e.made[g] || 0;
      r.push(["Uses", `${fmt(n3)} ${GOODS[g].u} of ${GOODS[g].n.toLowerCase()}${own2 >= n3 * 0.95 ? "" : own2 > 1 ? ", partly bought in" : ", bought in"}`]);
    }
    if (s.ore) {
      const d = deposit(b.x + b.w / 2, b.y + b.d / 2, s.ore);
      r.push(["Left in the ground", typeof d === "string" ? "Nothing" : `${fmt(d.left)} ${GOODS[good2].u}`]);
    }
    if (s.pool) {
      const q = poolAt(b.x + b.w / 2, b.y + b.d / 2, s.pool);
      r.push(["Left in the ground", q.why ? "Nothing" : `${fmt(q.left)} t`], ["Oil goes out by", s.rig ? b.piped === 2 ? "Tanker" : b.piped ? "Pipeline" : "No way yet" : b.piped ? "Pipeline, 10% more" : "Truck"]);
    }
    if (s.store) r.push(["In store", `${fmt((e.stock.oil || 0) + (e.stock.fuel || 0) + (e.stock.plastics || 0))} t of oil, fuel and plastics`]);
    if (b.yield !== void 0 && s.wood) r.push(["Woods nearby", pct(Math.min(1, b.yield))]);
    if (s.crop) r.push(["Soil and air", pct(Math.min(1, clamp(1.08 - avg(b, "pol") * 2.4, 0.1, 1)))]);
    if (b.s === "harbour") r.push(["Ships carry", `${fmt(b.out || 0)} t a month`], ["Better prices", `+${Math.round(15 * (e.port || 0))}%`], ["Trucks kept off the highway", pct(0.66 * (e.port || 0))]);
    if (b.s === "fishery") r.push(["Fish in the sea", `${pct(e.fish ?? 1)}${(e.fish ?? 1) < 0.35 ? ", overfished" : (e.fish ?? 1) < 0.6 ? ", thinning out" : ""}`]);
    if (b.s === "ferry") {
      const n3 = ferryLines([...C2.b.values()].filter((q) => q.s === "ferry" && q.bt >= 1)).filter((l) => l.a.id === b.id || l.b.id === b.id).length;
      r.push(["Sails to", n3 ? `${n3} other stop${n3 > 1 ? "s" : ""}` : "Nowhere yet. Build another stop on the same water."]);
    }
    if (b.s === "gridlink") r.push(["Selling", C2.deal.sellP === 0 ? "Off" : `${fmt(e.lines.power || 0)} MW in all`], ["Buying", `${fmt(e.imp)} MW in all`]);
    if (b.s === "waterlink") r.push(["Selling", C2.deal.sellW === 0 ? "Off" : `${fmt(e.lines.water || 0)} kL in all`]);
    return r;
  }
  var makes = (s) => [
    s.make && !s.ore && `Makes up to ${s.make[1]} t of ${GOODS[s.make[0]].n.toLowerCase()} a month.`,
    s.use && `Uses ${Object.entries(s.use).map(([g, n3]) => `${n3} t of ${GOODS[g].n.toLowerCase()}`).join(" and ")}, bought in if you have none.`,
    s.earn && `Earns up to about ${money(s.earn)} a month.`,
    s.jobs && `Employs ${s.jobs}.`
  ].filter(Boolean).join(" ");

  // src/ui.js
  var $22 = (s) => document.querySelector(s);
  var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var I = {
    // 24px line icons
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.500"/><path d="M3.200 11h6.500M14.300 11h6.500M12 14.500V21"/>',
    roads: '<path d="M8 3 4 21M16 3l4 18M12 4v3M12 10.500v3M12 17v3"/>',
    zones: '<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>',
    power: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>',
    water: '<path d="M12 2.500s7 7.500 7 12.500a7 7 0 0 1-14 0c0-5 7-12.500 7-12.500z"/>',
    waste: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    safety: '<path d="M12 2.500 20 6v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>',
    health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    school: '<path d="m2 9 10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
    parks: '<path d="M12 21v-6M12 15c-5 0-7-3-7-6s3-6.500 7-6.500S19 6 19 9s-2 6-7 6z"/>',
    transit: '<path d="M6 3h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 11h16M8 18l-2 3M16 18l2 3M8 14.500h.01M16 14.500h.01"/>',
    trade: '<path d="m3 9 9-6 9 6v12H3zM9 21v-7h6v7M12 7.500v2.500"/>',
    eco: '<path d="M3 17l5.500-6 4 4L21 6M15 6h6v6"/>',
    marks: '<path d="m12 2 3 6.500 7 .8-5.200 4.800L18.200 21 12 17.500 5.800 21l1.400-6.900L2 9.300l7-.8z"/>',
    port: '<path d="M12 2a2.500 2.500 0 0 1 1.2 4.7V9H17v2h-3.800v8.400c2.700-.4 4.800-2 5.500-4.400l-1.900.8.2-3.800 4 3-1 .4C19 19.500 16 22 12 22s-7-2.500-8-6.600l-1-.4 4-3 .2 3.800-1.900-.8c.7 2.400 2.800 4 5.500 4.400V11H7V9h3.800V6.700A2.500 2.500 0 0 1 12 2z"/>',
    land: '<path d="m2 19 7-12 4.500 7 2.500-3.500L22 19z"/>',
    raze: '<path d="M3 17h11v-6H8L6 7H3zM14 13l3-1 4 6h-7M5 20.500h.01M11 20.500h.01"/>',
    view: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    budget: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    photo: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="3.500"/>',
    undo: '<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    p1: '<path d="m8 5 10 7-10 7z"/>',
    p2: '<path d="m4 5 8 7-8 7zM12 5l8 7-8 7z"/>',
    p3: '<path d="m2 6 6 6-6 6zM9 6l6 6-6 6zM16 6l6 6-6 6z"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    rot: '<path d="M20 12a8 8 0 1 1-3-6.200M20 3v5h-5"/>',
    snd: '<path d="M4 9v6h4l6 5V4L8 9zM17.500 8.500a5 5 0 0 1 0 7"/>',
    mute: '<path d="M4 9v6h4l6 5V4L8 9zM17 9.500l5 5M22 9.500l-5 5"/>',
    people: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M16 4.500a4 4 0 0 1 0 7.500M18 14.500c2.500 1 4 3.500 4 6.500"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.500 3 4 3s3-1 4-3M9 9.500h.01M15 9.500h.01"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.500 8.500C13 7 9.500 7.500 9.500 9.500s5 2.500 5 5-3.500 2.500-5 1"/>',
    disaster: '<path d="M4 4h16M6 8h13M8 12h9M10 16h5M12 20h2"/>'
  };
  var ic2 = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  var G3 = null;
  var cat = null;
  var sheet = null;
  var thumbs = {};
  var bname = (b) => b.s ? S[b.s].n : { R1: b.w * b.d >= 4 ? "Terraced homes" : "House", R2: b.w * b.d >= 9 ? "Apartment tower" : "Apartments", C1: b.w * b.d >= 4 ? "Shopping hall" : "Corner shop", C2: "Downtown store", IN: tier(b.lv) > 1 ? "Clean factory" : "Factory", OF: "Office building" }[ZONES[b.z].k];
  function build2() {
    G3 = G2;
    $22("#cats").innerHTML = CATS.map((c) => `<button class="cat" data-a="cat" data-v="${c.k}" data-k="${c.k}" aria-label="${c.n}">${ic2(c.k)}<span>${c.n}</span></button>`).join("") + `<button class="cat" data-a="raze" data-k="raze" id="b-raze" aria-label="Bulldoze">${ic2("raze")}<span>Bulldoze</span></button>`;
    $22("#tools").innerHTML = [["view", "Info views"], ["budget", "Budget"], ["eco", "Economy"], ["undo", "Undo"], ["photo", "Photo mode"], ["mute", "Sound"], ["menu", "Menu"]].map(([k, n3]) => `<button class="rb" data-a="${k === "mute" ? "sound" : k}" id="b-${k}" title="${n3}" aria-label="${n3}">${ic2(k)}</button>`).join("");
    $22("#spd").innerHTML = [["pause", 0, "Pause"], ["p1", 1, "Normal speed"], ["p2", 2, "Fast"], ["p3", 4, "Very fast"]].map(([k, v, n3]) => `<button data-a="speed" data-v="${v}" title="${n3}" aria-label="${n3}">${ic2(k, 18)}</button>`).join("");
    $22("#chips").innerHTML = `<button class="chip" data-a="budget" title="Treasury">${ic2("coin", 20)}<b id="s-money"></b><i id="s-net"></i></button><button class="chip" data-a="stats" title="Residents">${ic2("people", 20)}<b id="s-pop"></b></button><button class="chip" data-a="viewset" data-v="happy" title="Happiness">${ic2("smile", 20)}<b id="s-hap"></b></button>`;
    document.querySelectorAll("[data-ic]").forEach((e) => e.insertAdjacentHTML("afterbegin", ic2(e.dataset.ic, 26)));
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]");
      if (b) act(b.dataset.a, b.dataset.v, b, e);
    });
    document.addEventListener("input", (e) => {
      const b = e.target.closest("[data-i]");
      if (b) input(b.dataset.i, b);
    });
  }
  function enter2() {
    document.body.dataset.s = "play";
    $22("#title").hidden = true;
    closeAll();
    $22("#toasts").innerHTML = "";
    undoState(0);
    refresh();
  }
  function refresh() {
    const n3 = C2.inc.net || 0, d = date(), L2 = LEVELS[C2.lvl - 1], nx = LEVELS[C2.lvl];
    tx2("#s-money", C2.sandbox ? "No limit" : money(C2.money));
    $22("#s-money").classList.toggle("neg", C2.money < 0);
    tx2("#s-net", (n3 >= 0 ? "+" : "−") + fmt(Math.abs(n3)));
    $22("#s-net").className = n3 < 0 ? "neg" : "pos";
    tx2("#s-pop", fmt(C2.pop));
    tx2("#s-hap", C2.pop ? Math.round(C2.happy) + "%" : "–");
    tx2("#s-name", C2.name);
    tx2("#s-rank", L2[1]);
    tx2("#s-next", nx ? `${nx[1]} at ${fmt(nx[0])}` : "Highest rank");
    $22("#s-bar").style.width = nx ? clamp((C2.pop - L2[0]) / (nx[0] - L2[0]) * 100, 0, 100) + "%" : "100%";
    tx2("#s-date", `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.m]} ${d.d}, year ${d.y}`);
    const h = R.hour, hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10;
    tx2("#s-time", String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0"));
    for (const k of "RCIO") {
      const v = C2.dem[k], e = $22("#d-" + k);
      e.style.height = Math.abs(clamp(v, -100, 100)) / 2 + "%";
      e.classList.toggle("down", v < 0);
    }
    if (sheet === "insp") inspect(getSel(), true);
    else if (sheet === "budget" && tab === "sum") budget2(true);
    else if (sheet === "eco") eco();
    $22("#b-eco").classList.toggle("dot", C2.eco.offers.length > 0);
    if (cat) lockTray();
  }
  var tx2 = (s, t3) => {
    const e = $22(s);
    if (e && e.textContent !== t3) e.textContent = t3;
  };
  function speed(s) {
    document.querySelectorAll("#spd button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.v === s));
  }
  function undoState(n3) {
    $22("#b-undo").disabled = !n3;
  }
  function openCat(k) {
    if (cat === k && !$22("#tray").hidden) {
      setTool(null);
      closeTray();
      return;
    }
    closeSheets(true);
    cat = k;
    setTool(null);
    let h = "";
    const card = (a, v, name, sub, img, lvl, cost22, tip2) => `<button class="card" data-a="${a}" data-v="${v}" data-l="${lvl || 0}" data-c="${cost22 || 0}" title="${esc(tip2 || "")}"><span class="pic">${img}</span><b>${name}</b><small>${sub}</small></button>`;
    if (k === "roads") h = [1, 4, 2, 5, 6, 8, 3, 9, 7].map((i) => ROADS[i]).map((r) => card("road", r.id, r.name, money(r.cost) + " a tile", roadPic(r.id), r.lvl || 0, 0, r.text)).join("");
    else if (k === "zones") h = ZONES.slice(1).map((z, i) => card("zone", i + 1, z.name, z.den, `<i class="zp" style="--z:${ZCOL[i + 1]}">${zonePic(i + 1)}</i>`, z.lvl, 0, z.text)).join("") + card("zone", 0, "Clear zone", "removes zoning", `<i class="zp" style="--z:#c9cfcc">${ic2("close", 30)}</i>`, 0, 0, "Erase zoning from empty land.");
    else if (k === "land") h = card("area", 1, "Buy district", money(areaPrice()), ic2("zones", 38), 0, 0, "Expand onto neighbouring land.") + [["tree", "Plant trees", "§12 a tile", "parks"], ["up", "Raise land", "§35 a tile", "land"], ["down", "Lower land", "§35 a tile", "water"], ["flat", "Level land", "§35 a tile", "menu"]].map((a) => card("land", a[0], a[1], a[2], ic2(a[3], 38), 0, 0, { tree: "Soaks up smoke and lifts land value.", up: "Hold to build hills.", down: "Dig below sea level to make water.", flat: "Smooths slopes to the height where you start." }[a[0]])).join("") + [["meteor", "Meteor"], ["tornado", "Tornado"], ["quake", "Earthquake"]].map((a) => card("disaster", a[0], a[1], "disaster", ic2("disaster", 38), 0, 0, "Cause trouble on purpose. Cannot be undone.")).join("");
    else h = (k === "transit" ? [12, 13].map((i) => ROADS[i]).map((r) => card("road", r.id, r.name, money(r.cost) + " a tile", railPic(r), r.lvl || 0, 0, r.text)).join("") : "") + (k === "port" ? WAYS.slice(1).map((w) => card("way", w.id, w.name, money(w.cost) + " a tile", wayPic(w), w.lvl || 0, 0, w.text)).join("") + card("way", 0, "Fill in", "a river or canal you dug", ic2("close", 34), 0, 0, "Turns a river or canal you dug back into land.") : "") + Object.entries(S).filter(([, s]) => s.c === k).map(([id, s]) => card("svc", id, s.n, money(s.cost), thumbs[id] ? `<img alt="" src="${thumbs[id]}">` : `<img alt="" data-t="${id}">`, s.lvl, s.cost, s.t)).join("");
    if (LINEUP[k]) {
      const L2 = LINEUP[k].map((i) => LINES[i]).map((l) => card("grid", l.id, l.n, money(l.cost) + " a tile", linePic(l), l.lvl || 0, 0, l.text)).join("") + card("grid", 0, "Take away", "a pipeline", ic2("close", 34), 0, 0, "Click an oil pipeline to take it away.");
      h = k === "trade" ? h.replace(/(<button class="card" data-a="svc" data-v="refinery")/, L2 + "$1") : h + L2;
    }
    $22("#tray").innerHTML = `${k === "roads" || LINEUP[k] || k === "port" || k === "transit" ? '<div id="rb"></div>' : ""}<div class="row">${h}</div><p id="tip"></p>`;
    $22("#tray").hidden = false;
    sized2 ||= new ResizeObserver(([e]) => e.target.offsetHeight && document.documentElement.style.setProperty("--tray", e.target.offsetHeight + "px"));
    sized2.observe($22("#tray"));
    document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));
    lockTray();
    $22("#tray").querySelectorAll("img[data-t]").forEach((im) => thumb("S_" + im.dataset.t).then((u) => {
      thumbs[im.dataset.t] = u;
      im.src = u;
    }));
    const t3 = { roads: "Click or drag to lay a road.", zones: "Drag a box beside a street. Buildings arrive when there is demand.", land: "Expand, plant and shape the land.", port: "Dig rivers and canals, or open a harbour. Harbours must stand on the water and touch a road.", transit: "Lay a railway, then put stations along it with a street in front. A track run to the edge of the map joins the region." }[k];
    tipD = t3 || "Pick a building, then click a spot that touches a street.";
    tip(tipD);
    if (k === "roads") {
      setTool({ k: "road", t: 1 });
      roadBar();
    }
    if (k === "port" || k === "transit" || LINEUP[k]) roadBar();
  }
  var tipD = "";
  var tip = (t3) => {
    const e = $22("#tip");
    if (e) e.textContent = t3;
  };
  function lockTray() {
    document.querySelectorAll("#tray .card").forEach((c) => {
      const lk = !unlocked(+c.dataset.l), id = c.dataset.v, one = c.dataset.a === "svc" && S[id].one && [...C2.b.values()].some((b) => b.s === id);
      c.classList.toggle("lock", lk || !!one);
      c.classList.toggle("poor", !lk && +c.dataset.c > 0 && !afford(+c.dataset.c));
      const s = c.querySelector("small");
      if (!s.dataset.o) s.dataset.o = s.textContent;
      const t3 = one ? "Built" : lk ? "At " + LEVELS[+c.dataset.l - 1][1].toLowerCase() : s.dataset.o;
      if (s.textContent !== t3) s.textContent = t3;
    });
  }
  var ZCOL = ["", "#5bbd4f", "#1d8a52", "#4ba5f2", "#2358cf", "#f2b824", "#1bb5ad"];
  var zonePic = (z) => `<svg viewBox="0 0 48 40" width="60" height="50" fill="#fff">${["", '<path d="M8 38V22l10-8 10 8v16zM32 38V26h9v12z"/>', '<path d="M8 38V10h13v28zM25 38V4h14v34z"/>', '<path d="M6 38V18h36v20zM4 18l4-7h32l4 7z"/>', '<path d="M6 38V14h11v24zM19 38V3h12v35zM33 38V18h10v20z"/>', '<path d="M4 38V20l10 6v-6l10 6v-6l10 6V8h8v30z"/>', '<path d="M9 38V6l14-4v36zM26 38V14h13v24z"/>'][z]}</svg>`;
  var roadPic = (t3) => {
    const T2 = ROADS[t3], k = 62, y = (o) => 30 + o * k * Math.min(1, 0.42 / T2.tw + 0.1), bar2 = (o, w, c, d) => `<path stroke="${c}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ""} d="M0 ${y(o).toFixed(1)}h88"/>`;
    let h = `<path fill="${T2.walk ? "#b9b6ac" : "#9aa77e"}" d="M0 0h88v60H0z"/><path fill="${T2.cls ? "#45484b" : "#5d5a53"}" d="M0 ${y(-T2.hw).toFixed(1)}h88V${y(T2.hw).toFixed(1)}H0z"/>`;
    if (T2.med) h += bar2(0, (y(T2.med) - y(-T2.med)).toFixed(1), T2.trees ? "#5f8a3a" : "#e0b43a");
    else if (T2.b) h += bar2(0, 2, "#fff", "9 8");
    for (const s of T2.b ? [1, -1] : [1]) for (let i = 1; i < T2.f; i++) h += bar2(s * (laneOff(T2, i) + laneOff(T2, i - 1)) / 2, 1.4, "#fff", "9 8");
    if (!T2.b) h += `<path fill="#fff" d="M34 ${y(0) - 2}h14v-5l10 7-10 7v-5H34z"/>`;
    if (T2.trees > 1) for (const s of [-1, 1]) for (let x = 8; x < 88; x += 18) h += `<circle cx="${x}" cy="${y(s * 0.9).toFixed(1)}" r="4" fill="#4d7d34"/>`;
    return `<svg viewBox="0 0 88 60" width="88" height="60">${h}</svg>`;
  };
  var MODES = [["line", "Straight", "M4 20 20 4", "Click to start, click to finish. The next stretch carries on from there."], ["curve", "Curve", "M4 20C4 8 10 4 20 4", "Three clicks: the start, the way it should bend, the end."], ["flow", "Follow", "M3 20h6c7 0 5-14 12-14", "Carries on smoothly from the end of another road, or peels off the side of one like a slip road."], ["ring0", "Roundabout", "M12 6a6 6 0 1 0 .01 0M12 2v4M12 18v4", "Click a crossing to turn it into a roundabout. No lights, no waiting."], ["ring1", "Big roundabout", "M12 4a8 8 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0", "Two lanes round a planted middle, for avenues."], ["up", "Upgrade", "M12 20V5M6 11l6-6 6 6", "Click a road to change the whole stretch between junctions to the type picked below. Buildings in the way are cleared."], ["lights", "Lights", "M9 3h6v18H9zM12 7h.01M12 12h.01M12 17h.01", "Click a junction to put up traffic lights, or to take them down again for give-way signs."]];
  var sized2 = null;
  var railPic = (T2) => {
    let h = '<path fill="#8fa26d" d="M0 0h88v60H0z"/>', y0 = T2.tracks > 1 ? [21, 39] : [30];
    h += `<path fill="#8a8277" d="M0 ${y0[0] - 13}h88v${y0.at(-1) - y0[0] + 26}H0z"/>`;
    for (const y of y0) {
      for (let x = 3; x < 88; x += 7) h += `<path fill="#a7a197" d="M${x} ${y - 9}h4v18h-4z"/>`;
      h += `<path stroke="#3d3b39" stroke-width="2.4" d="M0 ${y - 5}h88M0 ${y + 5}h88"/>`;
    }
    return `<svg viewBox="0 0 88 60" width="88" height="60">${h}</svg>`;
  };
  var LINEUP = { trade: [6] };
  var linePic = () => '<svg viewBox="0 0 88 60" width="88" height="60"><path fill="#7fa356" d="M0 0h88v18H0z"/><path fill="#8a6f4e" d="M0 18h88v42H0z"/><path fill="none" stroke="#00000033" stroke-width="14" d="M-4 42h96"/><path fill="none" stroke="#8d5bc0" stroke-width="10" d="M-4 40h96"/><path fill="none" stroke="#ffffff66" stroke-width="2" d="M-4 37h96"/></svg>';
  var RAILHOW = { line: "Click to start, click to finish. From the end of a track it carries straight on, and from the side of one it branches off.", curve: "Three clicks: the start, the way it should bend, the end. Trains need wide curves.", flow: "Carries on smoothly from the end of a track, or branches off the side of one." };
  var WAYHOW = { line: "Click to start, click to finish. Roads in its way get a bridge.", curve: "Three clicks: the start, the way it should bend, the end.", flow: "Carries on smoothly from the end of another channel." };
  var wayPic = (w) => `<svg viewBox="0 0 88 60" width="88" height="60"><path fill="${w.wall ? "#b9b6ac" : "#7fa356"}" d="M0 0h88v60H0z"/>${w.wall ? `<path stroke="#d9d3c4" stroke-width="${12 + w.hw * 9}" d="M0 30h88"/><path stroke="#2d7d9c" stroke-width="${6 + w.hw * 9}" d="M0 30h88"/>` : `<path fill="none" stroke="#dcc894" stroke-width="${9 + w.hw * 6.5}" d="M-4 36c30-22 56 14 98-12"/><path fill="none" stroke="#2d7d9c" stroke-width="${3 + w.hw * 6.5}" d="M-4 36c30-22 56 14 98-12"/>`}</svg>`;
  var roadBar = () => {
    const e = $22("#rb");
    if (!e) return;
    if (LINEUP[cat]) {
      const on2 = G3.tool?.line;
      e.hidden = !on2;
      e.innerHTML = `<div class="seg2"><button data-a="rg" aria-pressed="${G3.road.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
      if (on2 !== void 0) tip(on2 ? LINES[on2].text + " Click to start, then click for each stretch." : "Click an oil pipeline to take it away.");
      return;
    }
    if (cat === "transit") {
      const on2 = G3.tool?.k === "road", m = ["curve", "flow"].includes(G3.road.m) ? G3.road.m : "line", lv2 = ["Tunnel", "Ground", "Bridge", "High bridge", "Highest"][G3.road.lv + 1];
      e.hidden = !on2;
      e.innerHTML = `<div class="seg2" role="group" aria-label="How to draw">${MODES.slice(0, 3).map(([k, n3, d, t3]) => `<button data-a="rm" data-v="${k}" aria-pressed="${m === k}" title="${t3}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="${d}"/></svg>${n3}</button>`).join("")}</div><div class="seg2" role="group" aria-label="Height"><button data-a="rl" data-v="-1" aria-label="Lower" title="Lower (Page Down)">−</button><output>${lv2}</output><button data-a="rl" data-v="1" aria-label="Higher" title="Higher (Page Up)">+</button></div><div class="seg2"><button data-a="rg" aria-pressed="${G3.road.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
      if (on2) tip(ROADS[G3.tool.t].text + " " + RAILHOW[m]);
      return;
    }
    if (cat === "port") {
      const on2 = G3.tool?.way, m = ["curve", "flow"].includes(G3.road.m) ? G3.road.m : "line";
      e.hidden = !on2;
      e.innerHTML = `<div class="seg2" role="group" aria-label="How to draw">${MODES.slice(0, 3).map(([k, n3, d, t3]) => `<button data-a="rm" data-v="${k}" aria-pressed="${m === k}" title="${t3}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="${d}"/></svg>${n3}</button>`).join("")}</div><div class="seg2"><button data-a="rg" aria-pressed="${G3.road.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
      if (on2 !== void 0) tip(on2 ? WAYS[on2].text + " " + WAYHOW[m] : "Click a river or canal you dug to turn it back into land.");
      return;
    }
    const r = G3.road, now = r.m === "ring" ? "ring" + (r.big ? 1 : 0) : r.m, lv = ["Tunnel", "Ground", "Flyover", "High flyover", "Highest"][r.lv + 1];
    e.innerHTML = `<div class="seg2" role="group" aria-label="How to draw">${MODES.map(([k, n3, d, t3]) => `<button data-a="rm" data-v="${k}" aria-pressed="${now === k}" title="${t3}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="${d}"/></svg>${n3}</button>`).join("")}</div><div class="seg2" role="group" aria-label="Height"><button data-a="rl" data-v="-1" aria-label="Lower" title="Lower (Page Down)">−</button><output>${lv}</output><button data-a="rl" data-v="1" aria-label="Higher" title="Higher (Page Up)">+</button></div><div class="seg2"><button data-a="rg" aria-pressed="${r.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
    if (cat === "roads") tip((G3.tool?.k === "road" ? ROADS[G3.tool.t].text + " " : "") + MODES.find((m) => m[0] === now)[3]);
  };
  function toolState(t3) {
    document.querySelectorAll("#tray .card").forEach((c) => {
      const a = c.dataset.a, v = c.dataset.v;
      c.setAttribute("aria-pressed", !!t3 && (a === "road" && t3.k === "road" && t3.line === void 0 && t3.way === void 0 && t3.t === +v || a === "way" && t3.way === +v || a === "grid" && t3.line === +v || a === "zone" && t3.k === "zone" && t3.z === +v || a === "svc" && t3.s === v || a === "land" && t3.m === v || a === "area" && t3.k === "area"));
    });
    $22("#b-raze").setAttribute("aria-pressed", t3?.k === "raze");
    confirmBar(false);
    document.body.classList.toggle("tool", !!t3);
    legend();
    if (t3?.k === "road") roadBar();
    else if (t3) tip(t3.k === "zone" && t3.z ? ZONES[t3.z].text : t3.s ? svcTip(S[t3.s]) : tipD);
  }
  var svcTip = (s) => [s.t, s.power && `Makes ${s.power} MW.`, s.water && `Supplies ${fmt(s.water)} kL.`, s.sewage && `Treats ${fmt(s.sewage)} kL.`, s.trash && `Handles ${fmt(s.trash)} t.`, makes(s), `Upkeep ${money(s.up)} a month.`].filter(Boolean).join(" ");
  function closeTray() {
    cat = null;
    $22("#tray").hidden = true;
    document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", false));
  }
  function confirmBar(on2) {
    $22("#conf").hidden = !on2;
  }
  function cost2(n3, why, x, y, cnt2) {
    const e = $22("#cost");
    if (n3 === null || x === void 0) {
      e.hidden = true;
      return;
    }
    e.hidden = !(n3 || why);
    e.className = why && !/^(Click|Already|\d+ build)/.test(why) ? "bad" : "";
    e.textContent = (n3 ? n3 < 0 ? "Refund " + money(-n3) : money(n3) : "") + (n3 && why ? " · " : "") + (why || "") + (cnt2 > 1 && !why ? ` · ${cnt2} tiles` : "");
    moveCost(x, y);
  }
  function moveCost(x, y) {
    const e = $22("#cost");
    e.style.transform = `translate(${Math.min(x + 18, innerWidth - 250)}px,${Math.max(8, y - 34)}px)`;
  }
  function open(k, h) {
    sheet = k;
    const e = $22("#sheet");
    if (e.dataset.k !== k) e.scrollTop = 0;
    e.dataset.k = k;
    const a = document.activeElement;
    if (a && e.contains(a) && a.type === "range") return;
    const st = e.querySelector(".body")?.scrollTop || 0;
    e.innerHTML = h;
    e.hidden = false;
    const b = e.querySelector(".body");
    if (b) b.scrollTop = st;
  }
  function closeSheets(keep) {
    if (sheet && sheet !== "insp" || keep) {
      sheet = null;
      $22("#sheet").hidden = true;
    }
    if (keep && getSel()) select(null);
  }
  function closeAll() {
    closeSheets(true);
    closeTray();
    $22("#modal").hidden = true;
  }
  var head = (t3, s = "") => `<header><div><h2>${t3}</h2>${s ? `<p>${s}</p>` : ""}</div><button class="x" data-a="close" aria-label="Close">${ic2("close", 20)}</button></header>`;
  var bar = (v, c) => `<span class="bar"><i style="width:${clamp(v, 0, 100)}%;background:${c || (v < 35 ? "#d8402a" : v < 60 ? "#e8a72c" : "#1b8f5a")}"></i></span>`;
  function inspect(b, quiet) {
    if (!b) {
      if (sheet === "insp") {
        sheet = null;
        $22("#sheet").hidden = true;
      }
      return;
    }
    const s = b.s && S[b.s], cap2 = capOf(b);
    let h = head(esc(bname(b)), s ? "City service" : `${ZONES[b.z].name}, level ${b.lv} of 5`) + '<div class="body">';
    if (b.bt < 1) h += `<p>Under construction</p>${bar(b.bt * 100, "#e8792c")}`;
    else if (b.fire) h += `<p class="al">On fire. ${b.hose ? "Crews are fighting it." : "Engines are on the way if a station can reach it."}</p>${bar(b.fire * 100, "#d8402a")}`;
    else if (b.ab) h += '<p class="al">Abandoned. It will be cleared in time, or you can bulldoze it now.</p>';
    else if (s) {
      const r = [];
      if (s.power) r.push(["Output", `${Math.round(b.out ?? s.power)} MW`]);
      if (s.water) r.push(["Supplies", fmt(s.water) + " kL"]);
      if (s.sewage) r.push(["Treats", fmt(s.sewage) + " kL"]);
      if (s.trash) r.push(["Handles", fmt(s.trash) + " t"]);
      if (s.cap) r.push(["Serves", fmt(s.cap) + " residents"]);
      if (s.trucks) r.push(["Engines", s.trucks]);
      if (s.tour) r.push(["Visitors", "up to " + fmt(s.tour) + " a month"]);
      r.push(...plantRows(b, s));
      if (s.home) r.push(["Residents", `${fmt(b.pop)} of ${fmt(s.home)}`]);
      r.push(["Upkeep", money(s.up) + " a month"]);
      h += `<p>${s.t}</p>${prob(b)}<dl>${r.map((a) => `<dt>${a[0]}</dt><dd>${a[1]}</dd>`).join("")}</dl>`;
    } else {
      const occ = b.z <= 2 ? b.pop : b.job;
      h += `${prob(b)}<dl><dt>${b.z <= 2 ? "Residents" : "Workers"}</dt><dd>${fmt(occ)} of ${fmt(cap2)}</dd><dt>Happiness</dt><dd>${Math.round(b.hap)}%</dd></dl>${bar(b.hap)}${b.prob && PR[b.prob] ? "" : cause(b)}`;
      const t3 = Object.entries(b.t || {}).filter((a) => Math.abs(a[1]) >= 1).sort((a, c) => Math.abs(c[1]) - Math.abs(a[1])).slice(0, 11).sort((a, c) => c[1] - a[1]);
      if (t3.length) h += `<h3>What people here feel</h3><ul class="fac">${t3.map(([k, v]) => `<li class="${v > 0 ? "p" : "n"}"><span>${k}</span><i style="--w:${Math.min(50, Math.abs(v) * 2.4)}%"></i><b>${v > 0 ? "+" : "−"}${Math.abs(Math.round(v))}</b></li>`).join("")}</ul>`;
      if (b.lv < 5 && b.need) h += `<h3>Progress to level ${b.lv + 1}</h3>${bar((b.sc || 0) / b.need * 100, "#2b66c9")}<p>${hint2(b)}</p>`;
    }
    open("insp", h + `</div><footer><button class="btn red" data-a="raze-sel">Bulldoze${s ? " and recover " + money(s.cost * 0.25) : ""}</button></footer>`);
  }
  var PR = { util: "No electricity or water: it only touches a country road, which has no wires or pipes. Upgrade that road to a street, or join the building to one.", road: "No street connection.", power: "No electricity.", water: "No running water.", trash: "Garbage is not being collected.", sewage: "Sewage is backing up.", workers: "Cannot find enough workers.", sad: "Close to moving out.", sea: "Ships cannot get here. The water must be wide enough, with no low bridge on the way to the open sea.", pipe: "Its oil has no way ashore. Lay an oil pipeline to a street or a works, or open a cargo harbour.", rail: "No trains yet. Join it by track to another station, or run the track to the edge of the map.", freight: "No trains yet. Run its track to the edge of the map, where the railway joins the region." };
  var bare = (b) => {
    const r = access(b);
    return !!r && !ROADS[r.s.t].util && !access(b, true);
  };
  var prob = (b) => (!b.pw || !b.wa) && bare(b) ? `<p class="al">${PR.util}</p>` : b.s && b.prob === "road" ? `<p class="al">${b.net === 0 ? PR.road : "Not joined by road to the highway, so its goods can not leave."}</p>` : b.prob === "sea" && b.s && berthOf(b).why ? `<p class="al">${berthOf(b).why.replace(/\.?$/, ".")}</p>` : b.prob && PR[b.prob] ? `<p class="al">${PR[b.prob]}</p>` : b.s && (!b.pw || !b.wa) ? `<p class="al">${b.pw ? PR.water : PR.power}</p>` : "";
  function hint2(b) {
    if ((b.sc || 0) >= b.need) return "Ready. Work starts once the building is full and content.";
    const a = (k) => avg(b, k) * (C2.capf?.[k] ?? 1);
    const o = b.z <= 2 ? [["a park nearby", 1 - a("park")], ["a school in reach", 1 - a("edu1")], ["health care", 1 - a("health")], ["less pollution", a("pol") * 3], ["a police station", 0.8 - a("police")], ["a high school", C2.pop > 2400 ? 0.95 - a("edu2") : 0]] : b.z <= 4 ? [["more residents around", C2.pop < 5e3 ? 0.8 : 0], ["better transit", 0.8 - a("transit")], ["a nicer location with parks", 1 - b.val], ["educated residents", 0.9 - C2.edu]] : [["educated workers", 1 - C2.edu], ["fire cover", 1 - a("fire")], ["better transit", 0.7 - a("transit")]];
    const t3 = o.sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => x[0]);
    return `Would help most: ${t3.join(" and ")}.`;
  }
  function tileInfo(p) {
    const q = G3.view === "under" && lineAt(p.wx + HALF, p.wz + HALF, 0.7), l = q?.l, T2 = l && LINES[l.t];
    if (!l) return;
    const L2 = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
    open("line", head(T2.n, `${Math.round(L2)} tiles`) + `<div class="body"><p>${T2.text}</p><dl><dt>Upkeep</dt><dd>${money(L2 * T2.up)} a month</dd></dl></div><footer><button class="btn red" data-a="line-cut" data-v="${l.id}">Take away</button></footer>`);
  }
  var tab = "sum";
  function budget2(quiet) {
    const m = monthly(), to = monthly(true), E2 = C2.eco;
    C2.inc = m;
    let b = "";
    const T2 = [["sum", "Summary"], ["tax", "Taxes"], ["fund", "Services"], ["pol", "Policies"], ["loan", "Loans"]];
    if (tab === "sum") {
      const inc = [["Homes", m.R], ["Shops", m.C], ["Industry", m.I], ["Offices", m.O], ["Visitors", m.visitors], ["Goods sold", m.sales], ["Power, water", Math.max(0, m.grid)], ["Export duty", m.duty], ["Data centres", m.data], ["Tolls, parking", m.fees]].filter((a) => a[1] > 0.5), out = [["City works", m.trade], ["Bought goods", m.buy], ["Bought power", Math.min(0, m.grid)], ["Roads", m.roads], ...CATS.filter((c) => m[c.k] && c.k !== "roads" && c.k !== "trade").map((c) => [c.n, m[c.k]]), ["City staff", m.staff], ["Policies", m.policy], ["Loan payments", m.loans]].filter((a) => a[1] < -0.5).sort((a, c) => a[1] - c[1]), mx = Math.max(1, ...inc.map((a) => a[1]), ...out.map((a) => -a[1]));
      const rows = (L2, c) => L2.map(([n3, v]) => `<li><span>${n3}</span><i style="--w:${Math.abs(v) / mx * 100}%;--c:${c}"></i><b>${money(Math.abs(v))}</b></li>`).join("") || "<li><span>Nothing yet</span></li>";
      b = `<p class="big ${m.net < 0 ? "neg" : "pos"}">${m.net < 0 ? "−" : "+"}${money(Math.abs(m.net)).replace("−", "")}<small> a month</small></p>${Math.abs(to.net - m.net) > Math.max(40, Math.abs(m.net) * 0.02) ? `<p class="why">Heading for ${to.net < 0 ? "−" : "+"}${money(Math.abs(to.net))} a month as your latest changes take hold.</p>` : ""}<h3>Coming in</h3><ul class="rows">${rows(inc, "#1b8f5a")}</ul><h3>Going out</h3><ul class="rows">${rows(out, "#d8402a")}</ul>${chart()}`;
    } else if (tab === "tax") b = "<p>9% is neutral. A change takes about three months to come in, and people need longer to get used to it. High taxes drive some people away, and others avoid paying.</p>" + [["R", "Homes"], ["C", "Shops"], ["I", "Industry"], ["O", "Offices"]].map(([k, n3]) => slider("tax-" + k, n3, C2.tax[k], 0, 20, "%", taxSub(k, m, to))).join("") + "<h3>Fees</h3>" + slider("fee-toll", "Highway toll", C2.deal.toll || 0, 0, 10, "", feeSub("toll")) + slider("fee-park", "City centre parking", C2.deal.park || 0, 0, 8, "", feeSub("park"));
    else if (tab === "fund") b = "<p>Cut funding to save money, or overspend to stretch coverage. Staff take about two months to hire or let go.</p>" + [["safety", "Police and fire"], ["health", "Health"], ["school", "Schools"], ["parks", "Parks"], ["transit", "Transit"], ["roads", "Road upkeep"]].map(([k, n3]) => slider("fund-" + k, n3, C2.fund[k], 50, 150, "%", fundSub(k, m, to))).join("");
    else if (tab === "pol") {
      const ok = C2.sandbox || [...C2.b.values()].some((x) => x.s === "cityhall");
      b = (ok ? "<p>Each policy costs a little for every resident, and takes a couple of months to work fully.</p>" : '<p class="al">Build a city hall to pass policies.</p>') + Object.entries(POLICIES).map(([k, p]) => `<label class="sw"><input type="checkbox" id="pol-${k}" data-i="pol-${k}" ${C2.pol[k] ? "checked" : ""} ${ok ? "" : "disabled"}><span><b>${p.n}</b><small>${p.t} ${money(C2.pop * p.per)} a month.</small></span></label>`).join("");
    } else {
      const gr = grade(), lend = C2.loans.filter((l) => !l.end), bonds = C2.loans.filter((l) => l.end);
      b = `<p>You can hold three loans at once.</p>` + LOANS.map((l, i) => `<div class="loan"><span><b>${money(l.sum)}</b><small>${money(l.pay)} a month for ${l.left} months</small></span><button class="btn" data-a="loan" data-v="${i}" ${lend.length >= 3 ? "disabled" : ""}>Borrow</button></div>`).join("") + `<h3>City bonds</h3><p>Credit rating <b>${gr[1]}</b>. You pay ${gr[2]}% interest a year, and the whole sum back after five years. Savings and a healthy budget lift the rating; debt lowers it.</p>` + BONDS.map((s) => `<div class="loan"><span><b>${money(s)}</b><small>${money(s * gr[2] / 1200)} a month, ${money(s)} after 5 years</small></span><button class="btn" data-a="bond" data-v="${s}" ${bonds.length >= 3 || C2.lvl < 3 && !C2.sandbox ? "disabled" : ""}>Issue</button></div>`).join("") + (C2.lvl < 3 && !C2.sandbox ? "<p>Bonds open up when the city becomes a village.</p>" : "") + (C2.loans.length ? "<h3>Outstanding</h3>" + C2.loans.map((l) => `<p>${money(l.pay)} a month, ${l.left} months left${l.end ? `, then ${money(l.end)}` : ""}</p>`).join("") : "");
    }
    open("budget", head("Budget", C2.sandbox ? "Sandbox: money is unlimited" : "Treasury " + money(C2.money)) + `<nav class="tabs">${T2.map(([k, n3]) => `<button data-a="tab" data-v="${k}" aria-pressed="${tab === k}">${n3}</button>`).join("")}</nav><div class="body">${b}</div>`);
  }
  var taxSub = (k, m, to) => {
    const now = C2.eco.paid[k], off = Math.abs(now - C2.tax[k]) > 0.15;
    return `${money(m[k])} a month${off ? `, heading for ${money(to[k])}. Now at ${now.toFixed(1)}%` : ""}`;
  };
  var fundSub = (k, m, to) => money(Math.abs(m[k])) + " a month" + (Math.abs(C2.eco.fund[k] - C2.fund[k]) > 1.5 ? `, heading for ${money(Math.abs(to[k]))}` : "");
  var feeSub = (k) => k === "toll" ? C2.deal.toll ? `§${C2.deal.toll} a car, ${money(C2.eco.flow.toll || 0)} a month. Fewer visitors, dearer deliveries.` : "Free. A toll earns money from everyone who drives in or out." : C2.deal.park ? `§${C2.deal.park} a visit, ${money(C2.eco.flow.parking || 0)} a month. Fewer cars, but shops lose some customers.` : "Free. Charging earns money and thins out traffic downtown.";
  var ecoTab = "city";
  function eco() {
    const n3 = C2.eco.offers.length, T2 = [["city", "How it is going"], ["market", "Market"], ["deals", "Contracts" + (n3 ? ` (${n3})` : "")]];
    open("eco", head("Economy", LEVELS[C2.lvl - 1][1]) + `<nav class="tabs">${T2.map(([k, t3]) => `<button data-a="etab" data-v="${k}" aria-pressed="${ecoTab === k}">${t3}</button>`).join("")}</nav><div class="body">${ecoTab === "city" ? cityTab() : ecoTab === "market" ? marketTab() : dealTab()}</div>`);
  }
  var slider = (id, n3, v, a, z, u, sub) => `<label class="sl"><span>${n3}<b id="v-${id}">${v}${u}</b></span><input type="range" id="${id}" data-i="${id}" min="${a}" max="${z}" value="${v}"><small id="m-${id}">${sub}</small></label>`;
  function chart() {
    const H = C2.hist.slice(-60);
    if (H.length < 2) return "";
    const w = 300, h = 84, mk = (k, col, n3, f2) => {
      const v = H.map((a) => a[k]), mn = Math.min(0, ...v), mx = Math.max(1, ...v), y = (q) => h - 4 - (q - mn) / (mx - mn) * (h - 10);
      const L2 = v.map((q, i) => `${i ? "L" : "M"}${(i / (v.length - 1) * w).toFixed(1)} ${y(q).toFixed(1)}`).join("");
      return `<figure><figcaption>${n3}<b>${f2(v[v.length - 1])}</b></figcaption><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${L2}L${w} ${h}L0 ${h}z" fill="${col}" opacity=".16"/><path d="${L2}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></figure>`;
    };
    return `<h3>Last ${H.length} months</h3>` + mk(1, "#2b66c9", "Residents", fmt) + mk(2, "#1b8f5a", "Treasury", money) + mk(3, "#e8792c", "Happiness", (v) => v + "%");
  }
  function stats() {
    const u = C2.util, r = (n3, a, z) => {
      const p = z ? a / z * 100 : a > 0 ? 100 : 0;
      return `<li><span>${n3}</span><i style="--w:${clamp(p, 0, 100)}%;--c:${p > 98 ? "#d8402a" : p > 85 ? "#e8a72c" : "#2b66c9"}"></i><b>${fmt(a)} / ${fmt(z)}</b></li>`;
    };
    open("stats", head("City report", LEVELS[C2.lvl - 1][1]) + `<div class="body"><dl><dt>Residents</dt><dd>${fmt(C2.pop)}</dd><dt>Workers</dt><dd>${fmt(C2.workers)}</dd><dt>Jobs</dt><dd>${fmt(C2.jobs)}</dd><dt>Unemployed</dt><dd>${fmt(Math.max(0, C2.workers - C2.employed))}</dd><dt>Education</dt><dd>${Math.round(C2.edu * 100)}%</dd><dt>Traffic flow</dt><dd>${C2.flow}%</dd><dt>Visitors a month</dt><dd>${fmt(C2.tour)}</dd><dt>Buildings</dt><dd>${fmt(C2.b.size)}</dd></dl><h3>Demand against supply</h3><ul class="rows">${r("Power, MW", u.pw[0], u.pw[1])}${r("Water, kL", u.wa[0], u.wa[1])}${r("Sewage, kL", u.se[0], u.se[1])}${r("Garbage, t", u.tr[0], u.tr[1])}</ul>${chart()}</div>`);
  }
  function views() {
    open("views", head("Info views") + `<div class="body"><div class="vg"><button data-a="viewset" data-v="" aria-pressed="${!G3.view}">Normal</button>${Object.entries(VIEWS).map(([k, v]) => `<button data-a="viewset" data-v="${k}" aria-pressed="${G3.view === k}">${v[0]}</button>`).join("")}</div></div>`);
  }
  function viewState() {
    document.querySelectorAll(".vg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === G3.view));
    $22("#b-view").setAttribute("aria-pressed", !!G3.view);
    legend();
  }
  function legend() {
    const k = G3.autoView || G3.view, e = $22("#legend");
    e.hidden = !k;
    if (!k) return;
    const v = VIEWS[k], r = RAMP[v[1]];
    if (k === "under") {
      const O = (n3, c2) => `<span><u style="background:${c2}"></u>${n3}</span>`, c = (a) => `rgb(${a.map((v2) => Math.round(v2 * 225))})`;
      e.innerHTML = `<b>${v[0]}</b><div class="ol">${O("Oil field", `rgb(${r[2]})`)}${O("Oil pipeline", c(HUE[6]))}</div>`;
      return;
    }
    if (k === "ore") {
      e.innerHTML = `<b>${v[0]}</b><div class="ol">${["Stone", "Coal", "Iron", "Rare metals"].map((n3, i) => `<span><u style="background:rgb(${r[i]})"></u>${n3}</span>`).join("")}</div>`;
      return;
    }
    e.innerHTML = `<b>${v[0]}</b><span>${v[2]}</span><i style="background:linear-gradient(90deg,${r.map((c) => `rgb(${c})`).join()})"></i><span>${v[3]}</span>`;
  }
  async function menu() {
    open("menu", head("Menu", esc(C2.name)) + `<div class="body"><label class="tf">City name<input id="cname" data-i="name" maxlength="28" value="${esc(C2.name)}"></label><h3>Saved cities</h3><div id="slots"><p>Looking for saves…</p></div><div class="two"><button class="btn" data-a="export">Export file</button><label class="btn">Import file<input type="file" id="imp" data-i="import" accept=".json,application/json" hidden></label></div><h3>Graphics</h3><div class="vg" id="qual">${qbtn()}</div><label class="sw"><input type="checkbox" id="o-smooth" data-i="smooth" ${smooth.on ? "checked" : ""}><span><b>Keep it smooth</b><small>Draws the city a little less sharply when the frame rate drops.</small></span></label><label class="sw"><input type="checkbox" id="o-tilt" data-i="tilt" ${R.tilt ? "checked" : ""}><span><b>Miniature look</b><small>Soft focus at the edges, like a scale model.</small></span></label><label class="sw"><input type="checkbox" id="o-perf" data-i="perf" ${perfOn() ? "checked" : ""}><span><b>Show performance</b><small>Frame rate and triangle count, with a report to copy.</small></span></label><h3>Time of day</h3><div class="vg">${[["cycle", "Moves"], ["9.5", "Morning"], ["13", "Noon"], ["18.1", "Sunset"], ["21.5", "Night"]].map(([k, n3]) => `<button data-a="tod" data-v="${k}" aria-pressed="${R.dayMode === k}">${n3}</button>`).join("")}</div><label class="sw"><input type="checkbox" id="o-wea" data-i="weather" ${G3.weather ? "checked" : ""}><span><b>Weather and seasons</b><small>Rain, cloud and winter snow.</small></span></label><label class="sw"><input type="checkbox" id="o-dis" data-i="disasters" ${C2.disasters ? "checked" : ""}><span><b>Random disasters</b><small>Rare, once the city passes 2,500 residents.</small></span></label><label class="sw"><input type="checkbox" id="o-mus" data-i="music" ${snd.music ? "checked" : ""}><span><b>Music</b><small>Plays when sound is on.</small></span></label><h3>Controls</h3><dl class="keys"><dt>Move</dt><dd>Drag, WASD or arrows</dd><dt>Turn and tilt</dt><dd>Right-drag, Q and E</dd><dt>Zoom</dt><dd>Wheel or pinch</dd><dt>Pause, speed</dt><dd>Space, 1 2 3</dd><dt>Bulldoze</dt><dd>B</dd><dt>Turn a building</dt><dd>R</dd><dt>Raise or lower a road</dt><dd>Page Up, Page Down</dd><dt>Snap roads to the grid</dt><dd>G, or hold Shift to place freely</dd><dt>Hide the interface</dt><dd>H</dd><dt>Show performance</dt><dd>P</dd></dl><h3>Street mode</h3><dl class="keys"><dt>Drive or walk</dt><dd>WASD or arrows</dd><dt>Look around</dt><dd>Mouse</dd><dt>Get in or out</dt><dd>E</dd><dt>Change view</dt><dd>V</dd><dt>Handbrake or jump</dt><dd>Space</dd><dt>Run</dt><dd>Shift</dd><dt>Back to planning</dt><dd>M</dd></dl><div class="two"><button class="btn red" data-a="totitle">Leave city</button><claude-share></claude-share></div></div>`);
    slots("#slots", true);
  }
  var qbtn = () => ["low", "medium", "high", "ultra"].map((q) => `<button data-a="qual" data-v="${q}" aria-pressed="${R.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join("");
  var found = {};
  async function slots(sel2, canSave) {
    found = await list2();
    const e = $22(sel2);
    if (!e) return;
    const ago = (t3) => {
      const m = (Date.now() - t3) / 6e4;
      return m < 2 ? "just now" : m < 60 ? Math.round(m) + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago";
    };
    const L2 = SLOTS.filter((k) => canSave || found[k]);
    e.innerHTML = L2.map((k) => {
      const s = found[k];
      return `<div class="slot"><span><b>${s ? esc(s.name) : k === "auto" ? "Autosave" : "Empty slot " + esc(k)}</b><small>${s ? `${fmt(+s.pop || 0)} residents, ${k === "auto" ? "autosaved" : "saved"} ${ago(+s.at || 0)}` : k === "auto" ? "Saves itself as you play" : ""}</small></span>${canSave && k !== "auto" ? `<button class="btn" data-a="save" data-v="${k}">Save</button>` : ""}${s ? `<button class="btn" data-a="load" data-v="${k}">Load</button>` : ""}</div>`;
    }).join("") || "<p>No saved cities yet.</p>";
    return found;
  }
  function levelUp(n3, L2) {
    const un = [...ZONES.slice(1).filter((z) => z.lvl === n3).map((z) => z.name), ...ROADS.slice(1).filter((r) => r.lvl === n3).map((r) => r.name), ...Object.values(S).filter((s) => s.lvl === n3).map((s) => s.n)];
    const m = $22("#modal");
    m.innerHTML = `<div class="limit"><h2>${esc(C2.name)}</h2><p>${esc(L2[1])}</p><p class="pop">Pop. ${fmt(C2.pop)}</p></div><div class="after">${L2[2] && !C2.sandbox ? `<p>Grant received: <b>${money(L2[2])}</b></p>` : ""}${un.length ? `<p>Now available: ${un.join(", ")}.</p>` : ""}<button class="btn go" data-a="modal">Carry on</button></div>`;
    m.hidden = false;
    clearTimeout(levelUp.t);
    levelUp.t = setTimeout(() => m.hidden = true, 14e3);
  }
  function toast(t3, tone2 = "", key22, b) {
    const box3 = $22("#toasts");
    if (key22) box3.querySelector(`[data-key="${key22}"]`)?.remove();
    const e = document.createElement("div");
    e.className = "toast " + tone2;
    e.dataset.key = key22 || "";
    e.textContent = t3;
    if (b) {
      const g = document.createElement("button");
      g.textContent = "Go there";
      g.onclick = () => {
        R.c.tx = b.x + b.w / 2 - HALF;
        R.c.tz = b.y + b.d / 2 - HALF;
        R.c.tdist = 16;
      };
      e.append(g);
    }
    box3.append(e);
    while (box3.children.length > 4) box3.firstChild.remove();
    setTimeout(() => e.remove(), tone2 === "bad" ? 9e3 : 5500);
  }
  function goal(g, p) {
    const e = $22("#goal");
    if (!g) {
      e.hidden = true;
      return;
    }
    e.hidden = false;
    tx2("#g-t", g[0]);
    tx2("#g-r", g[2] && !C2.sandbox ? "Grant " + money(g[2]) : "");
    $22("#g-b").style.width = p * 100 + "%";
    e.dataset.v = g[3];
  }
  function photo(on2) {
    G3.photo = on2;
    document.body.classList.toggle("photo", on2);
    if (on2) {
      closeAll();
      setTool(null);
      R.tiltWas = R.tilt;
    }
  }
  function act(a, v, el) {
    const s = play;
    if (!/^(speed|save|load|road|zone|svc)$/.test(a)) s("tap");
    if (a === "drive") drive2();
    else if (a === "st-out") leave();
    else if (a === "st-use") use();
    else if (a === "st-view") setView();
    else if (a === "st-horn") horn2();
    else if (a === "perf-copy") copyPerf(el);
    else if (a === "cat") openCat(v);
    else if (a === "road") {
      if (locked2(el)) return;
      setTool({ k: "road", t: +v, up: G3.road.m === "up" });
    } else if (a === "rm") {
      if (v.startsWith("ring")) G3.road.big = v === "ring1";
      roadSet("m", v.startsWith("ring") ? "ring" : v);
    } else if (a === "rl") roadSet("lv", G3.road.lv + +v);
    else if (a === "rg") roadSet("grid", !G3.road.grid);
    else if (a === "zone") {
      if (locked2(el)) return;
      setTool({ k: "zone", z: +v });
    } else if (a === "svc") {
      if (locked2(el)) return;
      setTool({ k: "place", s: v });
    } else if (a === "land") setTool({ k: "land", m: v });
    else if (a === "way") {
      if (!locked2(el)) setTool({ k: "road", t: 1, way: +v });
    } else if (a === "grid") {
      if (!locked2(el)) setTool({ k: "road", t: 1, line: +v });
    } else if (a === "line-cut") takeLine(+v);
    else if (a === "area") {
      setTool({ k: "area" });
      R.c.tdist = Math.max(R.c.tdist, 85);
      tip(`Next district costs ${money(areaPrice())}. You own ${C2.areas} and may own ${areasAllowed()} at this rank.`);
    } else if (a === "disaster") {
      closeTray();
      ev.disaster(v);
    } else if (a === "raze") {
      const on2 = G3.tool?.k === "raze";
      closeTray();
      closeSheets(true);
      setTool(on2 ? null : { k: "raze" });
    } else if (a === "raze-sel") {
      const b = getSel();
      if (b) {
        if (b.s) {
          grant(S[b.s].cost * 0.25);
        }
        removeB(b);
        s("raze");
      }
    } else if (a === "speed") {
      setSpeed(+v);
      s("tap");
    } else if (a === "view") toggle("views", views);
    else if (a === "viewset") {
      setView2(G3.view === v ? "" : v);
    } else if (a === "budget") toggle("budget", () => {
      tab = "sum";
      budget2();
    });
    else if (a === "stats") toggle("stats", stats);
    else if (a === "tab") {
      tab = v;
      $22("#sheet").dataset.k = "";
      budget2();
    } else if (a === "eco") toggle("eco", eco);
    else if (a === "etab") {
      ecoTab = v;
      $22("#sheet").dataset.k = "";
      eco();
    } else if (a === "hold") {
      C2.deal.hold[v] ? delete C2.deal.hold[v] : C2.deal.hold[v] = 1;
      eco();
    } else if (a === "line") {
      C2.deal[v] = C2.deal[v] === 0 ? 1 : 0;
      eco();
    } else if (a === "deal" || a === "nodeal") {
      if (answer(+v, a === "deal")) hook.cmd?.(["answer", +v, a === "deal"]);
      s(a === "deal" ? "coin" : "tap");
      eco();
    } else if (a === "bond") {
      bond(+v, grade()[2]);
      s("coin");
      budget2();
    } else if (a === "loan") {
      loan(+v);
      s("coin");
      budget2();
    } else if (a === "undo") doUndo();
    else if (a === "photo") photo(!G3.photo);
    else if (a === "menu") toggle("menu", menu);
    else if (a === "sound") {
      setOn(!snd.on);
      $22("#b-mute").innerHTML = ic2(snd.on ? "snd" : "mute");
      $22("#b-mute").setAttribute("aria-pressed", snd.on);
    } else if (a === "close") {
      if (sheet === "insp") select(null);
      sheet = null;
      $22("#sheet").hidden = true;
    } else if (a === "modal") {
      $22("#modal").hidden = true;
    } else if (a === "save") {
      C2.name = C2.name || "My city";
      el.disabled = true;
      el.textContent = "Saving";
      save(v).then((ok) => {
        toast(ok ? "City saved." : "Could not save here. Use Export file instead.", ok ? "good" : "bad", "save");
        slots("#slots", true);
      });
    } else if (a === "load") {
      const s2 = found[v];
      (async () => s2.get())().then((d) => setTimeout(() => loadCity(d).catch(badSave), 20), () => toast("That save could not be read.", "bad", "save"));
    } else if (a === "export") exportFile();
    else if (a === "qual") {
      R.auto = false;
      setQuality(v);
      setScale(1);
      fresh();
      $22("#qual").innerHTML = qbtn();
    } else if (a === "tod") {
      R.dayMode = v;
      if (v !== "cycle") R.hour = +v;
      document.querySelectorAll("[data-a=tod]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v));
    } else if (a === "cbuild") confirmGhost();
    else if (a === "crot") rotateGhost();
    else if (a === "ccancel") setTool(null);
    else if (a === "goal") {
      const k = $22("#goal").dataset.v;
      if (k && cat !== k) openCat(k);
    } else if (a === "totitle") {
      save("auto").then(() => {
        closeAll();
        showTitle();
      });
    } else if (a === "new") {
      $22("#t-main").hidden = true;
      $22("#t-new").hidden = false;
      openLand();
    } else if (a === "back") {
      $22("#t-main").hidden = false;
      $22("#t-new").hidden = $22("#t-load").hidden = true;
    } else if (a === "loadlist") {
      $22("#t-main").hidden = true;
      $22("#t-load").hidden = false;
      slots("#t-slots", false);
    } else if (a === "opt") {
      const g = el.dataset.g;
      if (g === "map" || g === "n") setLand(g, v);
      else opt[g] = v;
      document.querySelectorAll(`[data-g="${el.dataset.g}"]`).forEach((b) => b.setAttribute("aria-pressed", b === el));
    } else if (a === "surprise") surprise();
    else if (a === "start") {
      const n3 = $22("#nname").value.trim() || "New Brightwater";
      $22("#go").textContent = "Surveying the land…";
      setTimeout(() => {
        newCity({ ...opt, ...landChoice(), name: n3 }).catch((e) => e?.message === "replaced" || toast("The city could not be started. Reload the page and try again.", "bad", "save")).then(() => $22("#go").textContent = "Found the city");
      }, 40);
    } else if (a === "cont") {
      const s0 = Object.entries(found).sort((x, y) => y[1].at - x[1].at)[0];
      if (s0) act("load", s0[0]);
    }
  }
  var badSave = (e) => {
    if (e?.message === "replaced") return;
    showTitle();
    toast("That save could not be read.", "bad", "save");
  };
  var opt = { start: "empty", mode: "normal" };
  var locked2 = (el) => {
    if (el.classList.contains("lock")) {
      const l = +el.dataset.l;
      toast(!unlocked(l) ? `Unlocks when the city becomes a ${LEVELS[l - 1][1].toLowerCase()}, at ${fmt(LEVELS[l - 1][0])} residents.` : "You can only build one of these.", "warn", "lock");
      play("no");
      return true;
    }
    return false;
  };
  var toggle = (k, fn) => {
    if (sheet === k) {
      sheet = null;
      $22("#sheet").hidden = true;
      return;
    }
    if (innerWidth < 760) closeTray();
    if (getSel()) select(null);
    fn();
  };
  function input(k, e) {
    if (k.startsWith("tax-")) {
      C2.tax[k[4]] = +e.value;
      tx2("#v-" + k, e.value + "%");
      tx2("#m-" + k, taxSub(k[4], monthly(), monthly(true)));
    } else if (k.startsWith("fund-")) {
      const q = k.slice(5);
      C2.fund[q] = +e.value;
      tx2("#v-" + k, e.value + "%");
      tx2("#m-" + k, fundSub(q, monthly(), monthly(true)));
    } else if (k.startsWith("fee-")) {
      const q = k.slice(4);
      C2.deal[q] = +e.value;
      tx2("#v-" + k, e.value);
      tx2("#m-" + k, feeSub(q));
    } else if (k === "buyP") C2.deal.buyP = e.checked ? 1 : 0;
    else if (k.startsWith("pol-")) C2.pol[k.slice(4)] = e.checked;
    else if (k === "name") C2.name = e.value.slice(0, 28);
    else if (k === "tilt") R.tilt = e.checked ? 1 : 0;
    else if (k === "weather") {
      G3.weather = e.checked;
    } else if (k === "disasters") C2.disasters = e.checked;
    else if (k === "smooth") smoothOn(e.checked);
    else if (k === "perf") showPerf(e.checked);
    else if (k === "music") snd.music = e.checked;
    else if (k.startsWith("g-")) setLand(k.slice(2), e.value);
    else if (k === "import") {
      const f2 = e.files[0];
      if (f2) f2.text().then((t3) => {
        const s = JSON.parse(t3);
        if (!s.c || !landName(s)) throw 0;
        return loadCity(s);
      }).catch(() => toast("That file is not a Brightwater city.", "bad", "save"));
    }
  }
  async function exportFile() {
    const t3 = JSON.stringify(pack()), n3 = (C2.name.replace(/[^\w -]/g, "") || "city") + ".json";
    try {
      const d = await window.claude?.use?.("downloads");
      if (d) {
        await d.save({ filename: n3, data: t3 });
        return;
      }
    } catch {
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([t3], { type: "application/json" }));
    a.download = n3;
    a.click();
  }
  function showTitle() {
    document.body.dataset.s = "title";
    $22("#title").hidden = false;
    $22("#t-main").hidden = false;
    $22("#t-new").hidden = $22("#t-load").hidden = true;
    titleScene().catch(() => {
    });
    refreshSaves();
  }
  async function refreshSaves() {
    found = await list2();
    const n3 = Object.keys(found).length;
    $22("#t-cont").hidden = $22("#t-loadb").hidden = !n3;
    if (n3) {
      const s = Object.values(found).sort((a, b) => b.at - a.at)[0];
      tx2("#t-cn", s.name);
    }
  }

  // src/game.js
  var pools4 = /* @__PURE__ */ new Map();
  var TINT = {
    R1: [[0.9, 0.84, 0.7], [0.8, 0.66, 0.48], [0.6, 0.7, 0.68], [0.86, 0.58, 0.4], [0.52, 0.64, 0.52], [0.9, 0.88, 0.84], [0.7, 0.42, 0.32], [0.46, 0.58, 0.7], [0.9, 0.72, 0.38], [0.72, 0.56, 0.6]],
    R2: [[0.86, 0.8, 0.68], [0.74, 0.5, 0.36], [0.6, 0.34, 0.26], [0.62, 0.68, 0.68], [0.86, 0.68, 0.46], [0.5, 0.57, 0.62], [0.82, 0.76, 0.74], [0.46, 0.32, 0.26], [0.78, 0.62, 0.5]],
    C1: [[0.9, 0.84, 0.72], [0.74, 0.46, 0.32], [0.5, 0.68, 0.68], [0.9, 0.7, 0.36], [0.72, 0.68, 0.64], [0.46, 0.54, 0.62]],
    C2: [[0.96, 0.97, 1], [0.7, 0.88, 1], [1, 0.84, 0.66], [0.62, 0.82, 0.78], [0.82, 0.74, 0.92], [0.56, 0.7, 0.86]],
    IN: [[0.7, 0.74, 0.72], [0.56, 0.66, 0.76], [0.8, 0.68, 0.48], [0.54, 0.62, 0.54], [0.74, 0.54, 0.44]],
    OF: [[0.9, 1, 1], [0.62, 0.86, 1], [0.7, 0.95, 0.88], [1, 0.93, 0.78], [0.56, 0.72, 0.9]]
  };
  var mod = (b) => model(modelId(b));
  var height = (b) => {
    const m = mod(b);
    return Math.min(m.h, 9) * (b.ab ? 1 : b.bt);
  };
  function show(b) {
    const id = modelId(b);
    let p = pools4.get(id);
    if (!p) pools4.set(id, p = new LodPool(R.scene, id, R.city, "b"));
    b.pool = p;
    p.add(b);
    const t3 = b.s ? [1, 1, 1] : TINT[ZONES[b.z].k][Math.floor(b.seed * 97) % TINT[ZONES[b.z].k].length];
    p.data(b.slot, ...t3, b.seed);
    pose2(b);
    joinBlock(b);
    state(b);
    watchB(b, model(id));
    smokeD = true;
  }
  function pose2(b) {
    b.pool.put(b.slot, b.x + b.w / 2 - HALF, b.h, b.y + b.d / 2 - HALF, b.rot * Math.PI / 2, 1, Math.max(0.03, b.bt), 1);
  }
  function state(b) {
    const a = b.pool.S.array, o = b.slot * 4, x = b.pw && !b.ab ? 1 : 0, y = b.ab ? 0.62 : b.fire ? 0.35 : 0, z = sel === b ? 1 : 0, w = b.fire ? 1 : 0;
    if (a[o] !== x || Math.abs(a[o + 1] - y) > 0.01 || a[o + 2] !== z || a[o + 3] !== w) {
      b.pool.state(b.slot, x, y, z, w);
      if (b.baked) b.blk.dirty = true;
    }
    if (b.bt >= 1 && !b.baked) b.blk.dirty = true;
  }
  function hide(b) {
    leaveBlock(b);
    if (b.pool) {
      b.pool.remove(b.slot);
      b.pool = null;
    }
    unwatchB(b);
    uncrane(b.id);
    smokeD = true;
  }
  var smokeD = false;
  var sel = null;
  var iconsT = 0;
  var building = /* @__PURE__ */ new Set();
  ev.added = (b) => {
    show(b);
    if (b.bt < 1) {
      building.add(b);
      if (G2.on) crane(b, mod(b).h);
    }
  };
  ev.removed = (b, burn) => {
    if (sel === b) select(null);
    hide(b);
    building.delete(b);
    if (G2.on) {
      const h = mod(b).h;
      for (let i = 0; i < 10 * b.w * b.d && i < 60; i++) emit(b.x + Math.random() * b.w - HALF, b.h + Math.random() * Math.min(h, 1.2), b.y + Math.random() * b.d - HALF, { vx: Math.random() - 0.5, vz: Math.random() - 0.5, vy: Math.random() * 0.4, s: 0.15, g: 0.35, l: 1.8, c: 0.7, a: 0.45 });
    }
  };
  ev.changed = (b) => {
    if (b.pool) {
      pose2(b);
      state(b);
    }
    if (b.bt >= 1) building.delete(b);
  };
  ev.remodel = (b, up) => {
    hide(b);
    show(b);
    if (up > 0 && G2.on) for (let i = 0; i < 14; i++) emit(b.x + Math.random() * b.w - HALF, b.h + Math.random() * mod(b).h, b.y + Math.random() * b.d - HALF, { vy: 0.5, s: 0.03, g: 0.02, l: 1.3, c: 1.3, a: 0.8 });
  };
  ev.path = (a, b, k) => notePath(a, b, k);
  ev.notify = (t3, tone2, k) => {
    if (G2.on) {
      toast(t3, tone2, k);
      play(tone2 === "bad" ? "no" : "note");
    }
  };
  ev.fire = (b) => {
    if (G2.on) {
      toast("Fire reported at a " + bname(b).toLowerCase() + ".", "bad", "fire", b);
      play("alarm");
    }
  };
  ev.level = (n3, L2) => {
    if (!G2.on) return;
    levelUp(n3, L2);
    play("level");
    for (let i = 0; i < 9; i++) setTimeout(() => {
      firework(R.c.x + (Math.random() - 0.5) * 16, 6 + Math.random() * 4, R.c.z + (Math.random() - 0.5) * 16);
    }, i * 420);
  };
  ev.disaster = (k) => {
    if (G2.on) {
      disaster(k);
      toast({ quake: "Earthquake! Hold on.", meteor: "Meteor spotted. Impact in seconds.", tornado: "Tornado warning. It is on the ground." }[k], "bad", "dis");
      play("alarm");
    }
  };
  ev.cover = () => {
    if (G2.view) G2.viewD = true;
  };
  onAgent((k) => {
    if (k === "boom") play("boom");
    else if (k === "horn") play("horn");
  });
  L.onDays = () => {
    if ((G2.autoView || G2.view) && C2.day % 3 === 0) G2.viewD = true;
  };
  var G2 = { on: false, speed: 1, tool: null, view: "", last: 1, hover: null, photo: false, rot: 0, weather: true, road: { m: "line", lv: 0, grid: true, big: false } };
  var getSel = () => sel;
  function select(b) {
    const o = sel;
    sel = b;
    if (o?.pool) state(o);
    if (b?.pool) state(b);
    watch(b ? b.id : 0);
    inspect(b);
  }
  function wipe() {
    abort();
    G2.on = false;
    undo.length = 0;
    select(null);
    for (const p of pools4.values()) p.clear();
    clearBlocks();
    building.clear();
    clearAgents();
    clearLines();
    C2.b?.clear();
    edits.clear();
    setTool(null);
    setView2("");
    R.shake = 0;
  }
  async function swap(kind, arg) {
    abort();
    G2.on = false;
    const c = await ask(kind, arg);
    wipe();
    adopt(c, (b) => {
      setB(b);
      show(b);
      if (b.bt < 1) building.add(b);
    });
  }
  async function newCity(o) {
    await swap("new", o);
    leaveTitle();
    fresh();
    begin();
    home(o.start === "town" ? 34 : 26);
  }
  async function loadCity(s) {
    await swap("load", s);
    leaveTitle();
    fresh();
    begin();
    home(36);
  }
  function begin() {
    G2.on = true;
    G2.hourBase = G2.keepHour ? R.hour : 9.5;
    R.hour = 9.5;
    seen2 = {};
    setSpeed(1);
    enter2();
  }
  function home(d) {
    let x = 0, y = 0, n3 = 0;
    for (const b of C2.b.values()) {
      x += b.x;
      y += b.y;
      n3++;
    }
    Object.assign(R.c, { tx: n3 ? x / n3 - HALF : 44 - HALF, tz: n3 ? y / n3 - HALF : 0, tyaw: 0.62, tpitch: 0.8, tdist: d });
  }
  function setSpeed(s) {
    G2.speed = s;
    if (s) G2.last = s;
    speed(s);
  }
  var undo = [];
  var pushUndo = (u) => {
    undo.push(u);
    if (undo.length > 40) undo.shift();
    undoState(undo.length);
  };
  function doUndo() {
    const u = undo.pop();
    undoState(undo.length);
    if (!u) return;
    if (u.nu) {
      undoNet(u.nu);
      for (const [s, x, y, rot, o] of u.nu.back || []) if (!canPlace(s, x, y, rot, o) || canPlace(s, x, y, rot, o) === "Not enough money") place(s, x, y, rot, true, o);
      rp = [];
      hovD = true;
    }
    if (u.tiles) {
      for (const [i, z, t3] of u.tiles) {
        if (!W.road[i]) W.zone[i] = z;
        W.tree[i] = t3;
      }
      dirty.lots = true;
      W.ver.zone++;
      W.ver.tree++;
    }
    if (u.b && C2.b.has(u.b.id)) removeB(u.b);
    if (u.h) {
      for (const [k, v] of u.h) {
        W.H[k] = v;
        edits.set(k, v);
      }
      terrainChanged();
    }
    grant(u.cost);
    play("tap");
  }
  var undoCount = () => undo.length;
  function setTool(t3) {
    G2.tool = t3;
    drag = null;
    G2.gp = null;
    rp = [];
    ghost(null);
    showTiles(null);
    showRoad(null);
    cost2(null);
    if (t3?.k === "road" && isRail(t3.t) && (G2.road.m === "up" || G2.road.m === "ring")) G2.road.m = "line";
    else if (t3?.k === "road" && t3.way === void 0 && t3.line === void 0) G2.road.m === "up" && (t3.up = true);
    R.gridT = t3 ? t3.k === "road" || t3.k === "place" || t3.k === "land" ? 0.8 : 1 : 0;
    R.zoneT = t3 && (t3.k === "zone" || t3.k === "road" || t3.k === "place") ? 1 : 0;
    if (t3?.k === "place") {
      const c = S[t3.s];
      G2.autoView = c.ore ? "ore" : c.pool ? "under" : c.crop ? "pol" : c.cov ? c.cov[0] : c.park ? "park" : c.pol && c.pol[1] > 0.5 ? "pol" : "";
    } else if (t3) G2.autoView = t3.line !== void 0 ? "under" : t3.k === "road" && t3.up ? "traffic" : "";
    else G2.autoView = "";
    G2.viewD = true;
    if (t3) select(null);
    toolState(t3);
  }
  function setView2(v) {
    G2.view = v;
    G2.viewD = true;
    viewState(v);
  }
  var VIEWS = { traffic: ["Traffic", "bad", "Free", "Jammed"], happy: ["Happiness", "good", "Miserable", "Delighted"], value: ["Land value", "good", "Low", "High"], pol: ["Pollution", "bad", "Clean", "Toxic"], noise: ["Noise", "bad", "Quiet", "Loud"], crime: ["Crime", "bad", "Safe", "Rough"], fire: ["Fire cover", "cover", "None", "Full"], police: ["Police cover", "cover", "None", "Full"], health: ["Health cover", "cover", "None", "Full"], edu1: ["Primary schools", "cover", "None", "Full"], edu2: ["High schools", "cover", "None", "Full"], edu3: ["University", "cover", "None", "Full"], transit: ["Transit", "cover", "None", "Full"], park: ["Parks", "good", "Bare", "Green"], level: ["Building level", "good", "Level 1", "Level 5"], ore: ["Minerals", "ore", "", ""], under: ["Underground", "under", "", ""] };
  var vf;
  onSize(() => vf = new Float32Array(N * N));
  function applyView() {
    const v = G2.autoView || G2.view;
    G2.viewD = false;
    if (!v) {
      setOverlay(null);
      return;
    }
    const d = VIEWS[v];
    let a = f[v], al = null;
    if (v === "happy" || v === "level") {
      vf.fill(0);
      for (const b of C2.b.values()) {
        if (b.s) continue;
        const q = v === "happy" ? b.hap / 100 : (b.lv - 1) / 4;
        for (const i of cells(b)) vf[i] = q;
      }
      a = vf;
      al = (i) => {
        const b = W.bid[i] && C2.b.get(W.bid[i]);
        return b && !b.s ? 0.95 : 0;
      };
    } else if (v === "ore") {
      vf.fill(0);
      const A2 = new Float32Array(N * N);
      W.dep.forEach((d2, i) => {
        const left = 1 - clamp((C2.eco.dug[i] || 0) / d2.amt, 0, 1);
        for (let y = Math.floor(d2.y - d2.r); y <= d2.y + d2.r; y++) for (let x = Math.floor(d2.x - d2.r); x <= d2.x + d2.r; x++) {
          const q = Math.hypot(x + 0.5 - d2.x, y + 0.5 - d2.y) / d2.r;
          if (q > 1 || !inMap(x, y)) continue;
          vf[idx(x, y)] = ["stone", "coal", "iron", "rare"].indexOf(d2.k) / 3;
          A2[idx(x, y)] = left > 0 ? 0.45 + 0.5 * left * (1 - q * 0.4) : 0.12;
        }
      });
      a = vf;
      al = (i) => A2[i];
    } else if (v === "under") {
      vf.fill(0);
      const A2 = new Float32Array(N * N), E2 = C2.eco;
      W.pools.forEach((d2, i) => {
        if (d2.k !== "oil") return;
        const left = 1 - clamp((E2.oil[i] || 0) / d2.amt, 0, 1);
        for (let y = Math.floor(d2.y - d2.r); y <= d2.y + d2.r; y++) for (let x = Math.floor(d2.x - d2.r); x <= d2.x + d2.r; x++) {
          const q = Math.hypot(x + 0.5 - d2.x, y + 0.5 - d2.y) / d2.r;
          if (q > 1 || !inMap(x, y)) continue;
          vf[idx(x, y)] = 1;
          A2[idx(x, y)] = left > 0 ? 0.5 + 0.45 * left * (1 - q * 0.4) : 0.1;
        }
      });
      a = vf;
      al = (i) => A2[i];
    } else if (v === "traffic") al = (i) => W.road[i] || W.over[i] ? 1 : 0;
    else if (d[1] === "cover") al = (i) => 0.25 + 0.7 * a[i];
    else if (v === "park") {
      a = f.park;
    } else if (d[1] === "bad") al = (i) => 0.35 + 0.6 * Math.min(1, a[i] * 3);
    setOverlay(a, d[1], al);
  }
  var OK = [0.2, 0.85, 0.5];
  var NO = [0.95, 0.22, 0.14];
  var DIM = [0.6, 0.65, 0.68];
  var drag = null;
  var rp = [];
  var rnew = false;
  var rplan = null;
  var strip = (s, col, a, b) => ({ g: s.g, tw: ROADS[s.t].tw, col, a, b, h: (d) => high(s, d) });
  function roadSet(k, v) {
    const r = G2.road;
    if (k === "m") sure = "";
    if (k === "lv") v = clamp(v, -1, 3);
    if (k === "m" && v !== r.m) rp = [];
    r[k] = v;
    if (G2.tool?.k === "road" && G2.tool.way === void 0 && G2.tool.line === void 0) {
      const up = r.m === "up";
      if (up !== !!G2.tool.up) {
        G2.tool.up = up;
        G2.autoView = up ? "traffic" : "";
        G2.viewD = true;
        R.zoneT = up ? 0 : 1;
      }
      hovD = true;
    }
    hovD = true;
    roadBar();
  }
  function roadStop() {
    rp = [];
    rplan = null;
    hovD = true;
  }
  var wayMode = () => ["curve", "flow"].includes(G2.road.m) ? G2.road.m : "line";
  var wayPoint = (p) => snapWay(p.wx + HALF, p.wz + HALF, G2.road.grid && !keys.has("shift"));
  function wayPlan(b) {
    const m = wayMode(), a = rp[0], t3 = G2.tool.way;
    if (m === "curve" && rp.length > 1) return planWay(a, rp[1], b, t3);
    const d = m === "flow" && wayHeading(a, b), c = d && arcTo(a, d, b);
    return planWay(a, c || null, b, t3);
  }
  function wayHover(p) {
    rplan = null;
    if (!p?.in) {
      showRoad(null);
      showTiles(null);
      cost2(null);
      return;
    }
    const t3 = G2.tool.way, flat = (g, hw, col) => ({ g, tw: hw, col, h: (d) => {
      const q = along(g, d);
      return Math.max(0.05, land(q.x, q.y));
    } });
    if (!t3) {
      const c = channel(p.wx + HALF, p.wz + HALF, 0.5)?.way;
      if (!c) {
        showRoad(null);
        cost2(0, "Click a river or canal you dug to fill it in", px, py2);
        return;
      }
      const o2 = rplan = planFill(c);
      showRoad([flat(o2.g, WAYS[c.t].hw, NO)]);
      cost2(o2.cost, o2.why || "Click to fill it in", px, py2);
      return;
    }
    const b = wayPoint(p), spot2 = { x: b.x, y: b.y, h: Math.max(0.05, land(b.x, b.y)), r: b.way ? 0.7 : WAYS[t3].hw, col: b.way ? [1, 0.85, 0.3] : OK };
    if (!rp.length) {
      showRoad(null, spot2);
      showTiles(null);
      cost2(0, "", px, py2);
      return;
    }
    const o = rplan = wayPlan(b), br = o.cross.length;
    showRoad([flat(o.g, WAYS[t3].hw, o.why ? NO : [0.25, 0.6, 0.95]), ...o.why ? [] : o.cross.map((q) => strip(q.s, [1, 0.85, 0.3], q.a, q.b))], spot2);
    razeTiles(o);
    const n3 = o.raze.length, says = [n3 && `${n3} building${n3 > 1 ? "s" : ""} will go`, br && `${br} bridge${br > 1 ? "s" : ""}`].filter(Boolean).join(", ");
    cost2(o.cost, o.why || says, px, py2);
  }
  function wayUp(p, moved) {
    if (!p?.in) return;
    if (!G2.tool.way) {
      wayHover(p);
      const o2 = rplan;
      if (!o2 || roadFail(o2)) return;
      finishRoad(o2, buildFill(o2));
      return;
    }
    if (!rp.length) return;
    if (rnew && !moved) {
      rnew = false;
      return;
    }
    const b = wayPoint(p);
    if (wayMode() === "curve" && rp.length < 2) {
      if (Math.hypot(b.x - rp[0].x, b.y - rp[0].y) > 1) rp.push(b);
      rnew = false;
      hovD = true;
      return;
    }
    const o = wayPlan(b);
    if (roadFail(o)) {
      if (rnew) rp = [];
      rnew = false;
      return;
    }
    const more = !(rnew && moved) && !b.way;
    finishRoad(o, buildWay(o));
    rp = more ? [snapWay(b.x, b.y, false)] : [];
    rnew = false;
    hovD = true;
  }
  var linePoint = (p) => snapLine(p.wx + HALF, p.wz + HALF, G2.tool.line, G2.road.grid && !keys.has("shift"));
  function joins(e, m) {
    if (e.b) return bname(e.b).toLowerCase();
    if (e.s) return "the street";
    if (e.li) return "the line";
    const j = joint(e.x, e.y, m);
    return j.b ? bname(j.b).toLowerCase() : j.s ? "the street" : "";
  }
  function lineHover(p) {
    rplan = null;
    showTiles(null);
    if (!p?.in) {
      showRoad(null);
      cost2(null);
      return;
    }
    const t3 = G2.tool.line, lift2 = (g) => (d) => {
      const q = along(g, d);
      return Math.max(0, land(q.x, q.y)) + 0.05;
    };
    if (!t3) {
      const q = lineAt(p.wx + HALF, p.wz + HALF, 1.2);
      if (!q) {
        showRoad(null);
        cost2(0, "Click a line or pipe to take it away", px, py2);
        return;
      }
      const l = q.l, g = curveTable({ x: l.x0, y: l.y0 }, { x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2 }, { x: l.x1, y: l.y1 });
      rplan = { cut: l, cost: 0 };
      showRoad([{ g, tw: 0.35, col: NO, h: lift2(g) }]);
      cost2(0, `Click to take away this ${LINES[l.t].n.toLowerCase()}`, px, py2);
      return;
    }
    const T2 = LINES[t3], b = linePoint(p), to = joins(b, T2.m), spot2 = { x: b.x, y: b.y, h: Math.max(0.05, land(b.x, b.y)), r: 0.6, col: to ? [1, 0.85, 0.3] : OK };
    if (!rp.length) {
      showRoad(null, spot2);
      cost2(0, to ? `Start at ${to}` : "Start at an oil well, a rig, a works, a store or a street", px, py2);
      return;
    }
    const o = rplan = planLine(rp[0], b, t3), n3 = o.raze.length;
    showRoad(o.g ? [{ g: o.g, tw: 0.22, col: o.why ? NO : HUE[t3], h: lift2(o.g) }] : null, spot2);
    razeTiles(o);
    cost2(o.cost, o.why || [n3 && `${n3} building${n3 > 1 ? "s" : ""} will go`, to ? `Joins ${to}` : "Click to go on. It must end at a street or a building."].filter(Boolean).join(". "), px, py2);
  }
  function takeLine(id) {
    const l = net.li.find((q) => q.id === id);
    if (!l) return;
    const u = cutLine(l);
    u.cost = 0;
    finishRoad({ cost: 0 }, u);
    clearLines();
    select(null);
  }
  function lineUp(p, moved) {
    if (!p?.in) return;
    if (!G2.tool.line) {
      lineHover(p);
      if (rplan?.cut) finishRoad(rplan, cutLine(rplan.cut));
      clearLines();
      return;
    }
    if (!rp.length) return;
    if (rnew && !moved) {
      rnew = false;
      return;
    }
    const b = linePoint(p), o = planLine(rp[0], b, G2.tool.line);
    if (roadFail(o)) {
      if (rnew) rp = [];
      rnew = false;
      return;
    }
    const stop = !!joins(b, LINES[G2.tool.line].m);
    finishRoad(o, buildLine(o));
    clearLines();
    rp = stop ? [] : [snapLine(b.x, b.y, G2.tool.line, false)];
    rnew = false;
  }
  function roadPoint(p) {
    const u = p.wx + HALF, v = p.wz + HALF, r = G2.road, t3 = r.m === "ring" ? r.big ? 11 : 10 : G2.tool.t, free3 = keys.has("shift"), g = r.grid && !free3;
    const deck2 = p.wy !== void 0 && p.wy > softLand(u, v, 0.5) + 0.25;
    if (isRail(t3)) {
      if (r.lv && !deck2) {
        const q = snapRail(u, v, false, Math.max(0.1, softLand(u, v)) + lift(r.lv));
        if (q.node) return q;
      }
      return snapRail(u, v, g, deck2 ? p.wy : softLand(u, v));
    }
    if (r.lv && !deck2) {
      const q = snap(u, v, t3, false, Math.max(0.1, softLand(u, v)) + lift(r.lv));
      if (q.node) return q;
    }
    return snap(u, v, t3, g, deck2 ? p.wy : softLand(u, v));
  }
  function roadPlan(b) {
    const r = G2.road, t3 = G2.tool.t, a = rp[0];
    let c = null;
    if (isRail(t3)) {
      if (r.m === "curve" && rp.length > 1) return planRail(a, rp[1], b, t3, r.lv);
      const d = railHeading(a, b) || (r.m === "flow" ? null : null);
      if (!d) return planRail(a, null, b, t3, r.lv);
      const ex = b.x - a.x, ey = b.y - a.y, l = Math.hypot(ex, ey) || 1;
      if (Math.abs(ex / l * d.y - ey / l * d.x) < 0.01 && ex * d.x + ey * d.y > 0) return planRail(a, null, b, t3, r.lv);
      c = arcTo(a, d, b);
      const o = planRail(a, c, b, t3, r.lv);
      if (!c) o.why ||= "Trains cannot turn back on themselves";
      return o;
    }
    if (r.m === "curve") {
      if (rp.length < 2) return planRoad(a, null, b, t3, r.lv);
      c = rp[1];
    } else if (r.m === "flow") {
      const d = heading(a, b);
      c = d && arcTo(a, d, b);
      if (d && !c) {
        const o = planRoad(a, null, b, t3, r.lv);
        o.why ||= "That turns back on itself";
        return o;
      }
    }
    return planRoad(a, c, b, t3, r.lv);
  }
  function roadHover(p) {
    if (G2.tool.line !== void 0) return lineHover(p);
    if (G2.tool.way !== void 0) return wayHover(p);
    const r = G2.road, t3 = G2.tool;
    rplan = null;
    const under3 = [...list, ...rails].filter((s) => s.k === 2).map((s) => strip(s, [0.35, 0.55, 0.95]));
    if (!p?.in) {
      showRoad(under3);
      showTiles(null);
      cost2(null);
      return;
    }
    const u = p.wx + HALF, v = p.wz + HALF;
    if (r.m === "lights") {
      const n4 = nodeNear(u, v, 0.9, (q) => q.kind === "cross" && q.ctl > 0 && q.ctl < 4 && q.arms.filter((a) => a.T.b || a.end).length > 1);
      rplan = n4 ? { lights: n4, cost: n4.ctl === 1 ? 0 : 150, why: "" } : null;
      showRoad(under3, n4 && { x: n4.x, y: n4.y, h: n4.h, r: 0.6, col: [1, 0.85, 0.3] });
      showTiles(null);
      cost2(rplan?.cost ?? null, n4 ? n4.ctl === 1 ? "Click to take the traffic lights down" : "Click to put up traffic lights" : "Point at a junction", px, py2);
      return;
    }
    if (r.m === "up") {
      const n4 = nodeNear(u, v, 0.4, (q) => q.kind === "cross" && q.ctl > 0 && q.ctl < 4 && q.arms.filter((a) => a.T.b || a.end).length > 1);
      if (n4) {
        rplan = { lights: n4, cost: n4.ctl === 1 ? 0 : 150, why: "" };
        showRoad(under3, { x: n4.x, y: n4.y, h: n4.h, r: 0.5, col: [1, 0.85, 0.3] });
        showTiles(null);
        cost2(rplan.cost, n4.ctl === 1 ? "Click to take the traffic lights out" : "Click to put traffic lights here", px, py2);
        return;
      }
      const hit = nearest(u, v, 1.2, (s) => s.k < 2 && (p.wy === void 0 || Math.abs(high(s, 0) - p.wy) < 1.5));
      if (!hit) {
        showRoad(under3);
        cost2(null);
        return;
      }
      const o2 = rplan = planUpgrade(hit.seg, t3.t), same = o2.why === "same", keep = o2.raze.filter((b2) => b2.s), zn = o2.raze.length - keep.length;
      showRoad([...under3, ...o2.segs.map((s) => strip(s, same ? DIM : o2.why ? NO : keep.length ? [1, 0.7, 0.25] : OK))]);
      razeTiles(o2);
      const what = [zn && `${zn} building${zn > 1 ? "s" : ""} will go`, keep.length && `${[...new Set(keep.map((b2) => S[b2.s].n))].join(", ")} will be pulled down. Click twice to go ahead`].filter(Boolean).join(". ");
      same ? cost2(0, "Already " + (/^[aeiou]/i.test(ROADS[t3.t].name) ? "an " : "a ") + ROADS[t3.t].name.toLowerCase(), px, py2) : cost2(o2.cost, o2.why || (o2.flip ? "Click to turn it round" : what), px, py2);
      return;
    }
    const b = roadPoint(p), H = b.h ?? Math.max(0, softLand(b.x, b.y)) + lift(r.lv);
    if (r.m === "ring") {
      const o2 = rplan = planRing(b, r.big);
      showRoad([...under3, ...o2.segs.map((s) => strip(s, o2.why ? NO : OK))]);
      razeTiles(o2);
      cost2(o2.cost, o2.why, px, py2);
      return;
    }
    const spot2 = { x: b.x, y: b.y, h: H, r: b.node || b.seg ? 0.5 : 0.3, col: b.node || b.seg ? [1, 0.85, 0.3] : OK };
    if (!rp.length) {
      showRoad(under3, spot2);
      showTiles(null);
      cost2(0, "", px, py2);
      return;
    }
    const o = rplan = roadPlan(b);
    o.b = b;
    const col = (s) => o.why ? NO : s.k === 1 ? [0.45, 0.8, 0.95] : s.k === 2 ? [0.35, 0.55, 0.95] : OK;
    showRoad([...under3, ...o.segs.map((s) => strip(s, col(s)))], spot2);
    razeTiles(o);
    const n3 = o.raze.length;
    cost2(o.cost, o.why || (n3 ? `${n3} building${n3 > 1 ? "s" : ""} will go` : ""), px, py2);
  }
  var razeTiles = (o) => showTiles(o.raze.flatMap((b) => cells(b).map((i) => [i % N, i / N | 0, NO])));
  function roadDown(p) {
    if (!p?.in) return;
    if (G2.tool.line !== void 0) {
      rnew = G2.tool.line && !rp.length;
      if (rnew) rp = [linePoint(p)];
      hovD = true;
      return;
    }
    if (G2.tool.way !== void 0) {
      rnew = G2.tool.way && !rp.length;
      if (rnew) rp = [wayPoint(p)];
      hovD = true;
      return;
    }
    const m = G2.road.m;
    if (m === "up" || m === "ring" || m === "lights") {
      roadHover(p);
      return;
    }
    rnew = !rp.length;
    if (rnew) rp = [roadPoint(p)];
    hovD = true;
  }
  function roadUp(p, moved) {
    if (G2.tool.line !== void 0) return lineUp(p, moved);
    if (G2.tool.way !== void 0) return wayUp(p, moved);
    const r = G2.road;
    if (!p?.in) return;
    if (r.m === "up" || r.m === "ring" || r.m === "lights") {
      if (moved && touch2) return;
      roadHover(p);
      const o2 = rplan;
      if (!o2 || o2.why === "same") return;
      if (roadFail(o2)) return;
      const keep = o2.raze?.filter((b2) => b2.s) || [], key4 = keep.map((b2) => b2.id).join() + ":" + (o2.segs?.[0]?.id ?? "");
      if (keep.length && sure !== key4) {
        sure = key4;
        const names = [...new Set(keep.map((b2) => "the " + S[b2.s].n.toLowerCase()))];
        toast(`Click again to upgrade and pull down ${names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0]}.`, "warn", "tool");
        return;
      }
      sure = "";
      finishRoad(o2, o2.lights ? toggleLights(o2.lights) : r.m === "up" ? buildUpgrade(o2) : buildRing(o2));
      return;
    }
    if (!rp.length) return;
    if (rnew && !moved) {
      rnew = false;
      return;
    }
    const b = roadPoint(p);
    if (r.m === "curve" && rp.length < 2) {
      if (Math.hypot(b.x - rp[0].x, b.y - rp[0].y) > 0.5) rp.push(b);
      rnew = false;
      hovD = true;
      return;
    }
    const o = roadPlan(b);
    if (roadFail(o)) {
      if (rnew) rp = [];
      rnew = false;
      return;
    }
    const drag2 = rnew && moved, to = o.segs[o.segs.length - 1];
    if (o.rail) {
      finishRoad(o, buildRail(o));
      const n4 = [...net.rn.values()].find((q) => Math.hypot(q.x - to.B.p.x, q.y - to.B.p.y) < 0.2 && Math.abs(q.h - to.hb) < 0.4);
      rp = drag2 || !n4 || n4.arms.length > 1 ? [] : [{ x: n4.x, y: n4.y, h: n4.h, node: n4, rail: 1 }];
      rnew = false;
      hovD = true;
      return;
    }
    finishRoad(o, buildRoad(o));
    const end = { x: to.B.p.x, y: to.B.p.y, h: to.hb }, n3 = [...net.n.values()].find((q) => Math.hypot(q.x - end.x, q.y - end.y) < 0.2 && Math.abs(q.h - end.h) < 0.4);
    rp = drag2 || !n3 || n3.arms.length > 1 ? [] : [{ x: n3.x, y: n3.y, h: n3.h, node: n3 }];
    rnew = false;
    hovD = true;
  }
  var sure = "";
  function roadFail(o) {
    if (!o.why) return false;
    toast(o.why, "warn", "tool");
    play("no");
    return true;
  }
  function finishRoad(o, u) {
    pay(o.cost, "Construction");
    pushUndo({ nu: u, cost: o.cost });
    play("road");
    hovD = true;
  }
  var rect = (a, b) => {
    const L2 = [];
    for (let y = Math.max(0, Math.min(a.y, b.y)); y <= Math.min(N - 1, Math.max(a.y, b.y)); y++) for (let x = Math.max(0, Math.min(a.x, b.x)); x <= Math.min(N - 1, Math.max(a.x, b.x)); x++) L2.push([x, y]);
    return L2;
  };
  var nearRoad = (x, y) => {
    for (let r = 1; r <= 3; r++) for (let k = 0; k < 4; k++) {
      const a = x + DX[k] * r, b = y + DY[k] * r;
      if (inMap(a, b)) {
        const q = W.road[idx(a, b)];
        if (q && q < 3) return true;
      }
    }
    return !!nearest(x + 0.5, y + 0.5, 3.9, curved);
  };
  function plan4(t3, a, b, flip2) {
    const o = { list: [], cost: 0, why: "", show: [] };
    if (t3.k === "zone") {
      const c = t3.z ? ZC[t3.z] : [1, 0.5, 0.4];
      let far2 = 0;
      for (const [x, y] of rect(a, b)) {
        const i = idx(x, y);
        if (!owned(x, y) || W.road[i] || W.water[i]) continue;
        if (!t3.z) {
          if (W.zone[i]) {
            o.list.push([x, y]);
            o.show.push([x, y, c]);
          }
          continue;
        }
        const g = W.bid[i] ? C2.b.get(W.bid[i]) : null;
        if (!W.build[i] || g && g.s || g && g.z === t3.z || W.zone[i] === t3.z) continue;
        if (!nearRoad(x, y)) {
          far2++;
          o.show.push([x, y, DIM]);
          continue;
        }
        o.list.push([x, y]);
        o.cost += ZONES[t3.z].cost;
        o.show.push([x, y, c]);
      }
      if (!o.list.length) o.why = !owned(b.x, b.y) ? "You do not own this land yet" : far2 ? "Zones must be within 3 tiles of a street" : t3.z ? "Nothing to zone here" : "No zoning here";
    } else if (t3.k === "raze") {
      const bs = /* @__PURE__ */ new Set();
      for (const [x, y] of rect(a, b)) {
        const i = idx(x, y);
        if (!owned(x, y)) continue;
        const g = at(x, y);
        if (g) {
          bs.add(g);
          o.show.push([x, y, NO]);
        } else if (W.tree[i] || W.burnt[i]) {
          o.list.push([x, y]);
          o.show.push([x, y, [1, 0.6, 0.3]]);
        }
      }
      o.b = [...bs];
      const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y);
      o.cut = planCut(x0, y0, Math.max(a.x, b.x), Math.max(a.y, b.y)).filter(([s]) => owned(Math.floor(s.g.X[0]), Math.floor(s.g.Y[0])) || owned(Math.floor(s.g.X[s.g.m]), Math.floor(s.g.Y[s.g.m])));
      o.lanes = o.cut.flatMap(([s, r]) => r.map(([p, q]) => strip(s, NO, p, q)));
      o.cost = -o.b.reduce((s, g) => s + (g.s ? S[g.s].cost * 0.25 : 0), 0) + o.b.filter((g) => g.z && !g.ab).length * 20;
      for (const g of o.b) for (const i of cells(g)) o.show.push([i % N, i / N | 0, NO]);
      if (!o.show.length && !o.cut.length) o.why = owned(b.x, b.y) ? "Nothing to clear here" : "You do not own this land yet";
    } else if (t3.k === "land") {
      const r = t3.m === "tree" ? 1 : 1;
      for (const [x, y] of rect({ x: b.x - r, y: b.y - r }, { x: b.x + r, y: b.y + r })) {
        const i = idx(x, y);
        if (!owned(x, y)) {
          o.why = "You do not own this land yet";
          continue;
        }
        if (t3.m === "tree") {
          if (!W.road[i] && !W.over[i] && !W.bid[i] && !W.water[i] && W.tree[i] < 2) {
            o.list.push([x, y]);
            o.cost += 12;
            o.show.push([x, y, OK]);
          }
        } else if (W.road[i] || W.edge[i] || W.bid[i] || W.brim[i]) o.show.push([x, y, NO]);
        else {
          o.list.push([x, y]);
          o.cost += 35;
          o.show.push([x, y, OK]);
        }
      }
      if (o.list.length) o.why = "";
    } else if (t3.k === "area") {
      const ax = b.x / AREA | 0, ay = b.y / AREA | 0;
      o.area = ay * AN + ax;
      if (W.own[o.area]) o.why = "You already own this district";
      else {
        let adj = false;
        for (let k = 0; k < 4; k++) {
          const x = ax + DX[k], y = ay + DY[k];
          if (x >= 0 && y >= 0 && x < AN && y < AN && W.own[y * AN + x]) adj = true;
        }
        if (!adj) o.why = "Must border land you own";
        else if (C2.areas >= areasAllowed()) o.why = "Reach the next city rank to expand again";
        else o.cost = areaPrice();
      }
      for (let y = ay * AREA; y < ay * AREA + AREA; y++) for (let x = ax * AREA; x < ax * AREA + AREA; x++) if (x % AREA === 0 || y % AREA === 0 || x % AREA === AREA - 1 || y % AREA === AREA - 1 || (x + y) % 4 === 0) o.show.push([x, y, o.why ? NO : OK]);
    }
    if (o.cost > 0 && !afford(o.cost)) {
      o.why = "Not enough money";
      o.poor = true;
      o.show = o.show.map((s) => [s[0], s[1], NO]);
    }
    return o;
  }
  var snap2 = (L2) => L2.map(([x, y]) => {
    const i = idx(x, y);
    return [i, W.zone[i], W.tree[i]];
  });
  function commit(t3, o) {
    if (o.poor || o.why && !o.list.length && !o.b?.length && !o.cut?.length) {
      if (o.why) {
        toast(o.why, "warn", "tool");
        play("no");
      }
      return;
    }
    if (t3.k === "zone") {
      const u = snap2(o.list);
      for (const [x, y] of o.list) {
        const g = at(x, y);
        if (g && !g.s && t3.z) removeB(g);
        W.zone[idx(x, y)] = t3.z;
      }
      pay(o.cost, "Construction");
      dirty.lots = true;
      W.ver.zone++;
      pushUndo({ tiles: u, cost: o.cost });
      play("zone");
    } else if (t3.k === "raze") {
      if (!o.list.length && !o.b.length && !o.cut.length) return;
      const u = snap2(o.list);
      for (const b of o.b) removeB(b);
      const nu = o.cut.length ? buildCut(o.cut) : null;
      for (const [x, y] of o.list) {
        const i = idx(x, y);
        W.tree[i] = 0;
        W.burnt[i] = 0;
      }
      W.ver.tree++;
      pay(o.cost, "Construction");
      if (!o.b.length) pushUndo({ nu, tiles: u, cost: 0 });
      play("raze");
    } else if (t3.k === "area") {
      if (o.why) return;
      W.own[o.area] = 1;
      C2.areas++;
      pay(o.cost, "Land");
      W.ver.zone++;
      W.ver.own++;
      play("coin");
      toast("District bought. Connect it with a road.", "good", "area");
      setTool(null);
    }
  }
  var landT = 0;
  function landStroke(t3, b, dt) {
    if ((landT -= dt) > 0) return;
    landT = 0.11;
    const o = plan4(t3, b, b);
    if (!o.list.length || o.poor) return;
    pay(o.cost, "Construction");
    if (t3.m === "tree") {
      for (const [x, y] of o.list) if (Math.random() < 0.7) {
        W.tree[idx(x, y)] = Math.min(3, W.tree[idx(x, y)] + 1);
      }
      W.ver.tree++;
      play("tap");
      return;
    }
    const cs = /* @__PURE__ */ new Map();
    for (const [x, y] of o.list) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      let ok = true;
      for (let k = 0; k < 4; k++) {
        const a = x + u - (k & 1), c = y + v - (k >> 1);
        if (inMap(a, c) && (W.road[idx(a, c)] || W.edge[idx(a, c)] || W.bid[idx(a, c)] || W.brim[idx(a, c)])) ok = false;
      }
      if (ok) cs.set(hi(x + u, y + v), [x + u, y + v]);
    }
    const lv = corner(b.x, b.y);
    let s = 0;
    for (const k of cs.keys()) s += W.H[k];
    s /= cs.size || 1;
    const tgt = drag?.lv ?? s;
    const uh = [];
    for (const [k, [x, y]] of cs) {
      const d = Math.hypot(x - b.x - 0.5, y - b.y - 0.5), w = clamp(1.25 - d * 0.45, 0.1, 1);
      uh.push([k, W.H[k]]);
      W.H[k] = t3.m === "up" ? Math.min(9, W.H[k] + 0.16 * w) : t3.m === "down" ? Math.max(-2, W.H[k] - 0.16 * w) : W.H[k] + (tgt - W.H[k]) * 0.5;
      edits.set(k, W.H[k]);
    }
    if (drag) {
      drag.uh ||= /* @__PURE__ */ new Map();
      for (const [k, v] of uh) if (!drag.uh.has(k)) drag.uh.set(k, v);
      drag.uc = (drag.uc || 0) + o.cost;
    }
    L.ground = true;
    refreshTiles(b.x - 3, b.y - 3, b.x + 3, b.y + 3);
    terrD = true;
  }
  var terrD = false;
  function terrainChanged() {
    L.ground = true;
    refreshTiles();
    terrD = true;
  }
  function dockGhost(p, s, c) {
    let best = null;
    const L1 = [];
    for (let r = 0; r < 4; r++) {
      const w = r % 2 ? c.d : c.w, d = r % 2 ? c.w : c.d, X = Math.round(p.wx + HALF - w / 2), Y = Math.round(p.wz + HALF - d / 2);
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!fits(X + a, Y + b, w, d)) {
        const o = berth(X + a, Y + b, w, d, sideOf(r), c.dock);
        if (o) L1.push({ x: X + a, y: Y + b, r, w, d, o, q: Math.hypot(a, b) + o.t * 0.1 });
      }
    }
    L1.sort((a, b) => a.q - b.q);
    for (const a of L1) {
      a.why = canPlace(s, a.x, a.y, a.r);
      if (!best || !a.why) best = a;
      if (!a.why) break;
    }
    const at4 = best || { x: Math.round(p.wx + HALF - c.w / 2), y: Math.round(p.wz + HALF - c.d / 2), r: 0, w: c.w, d: c.d };
    if (!best) at4.why = fits(at4.x, at4.y, at4.w, at4.d) || "Its back must stand on open waterfront";
    G2.gp = at4;
    const L2 = [];
    for (let y = at4.y; y < at4.y + at4.d; y++) for (let x = at4.x; x < at4.x + at4.w; x++) L2.push([x, y, at4.why ? NO : OK]);
    showTiles(L2);
    if (best?.o) showRoad([], { x: best.o.x, y: best.o.y, h: 0.06, r: 0.55, col: at4.why ? NO : [0.3, 0.7, 1] });
    else showRoad(null);
    ghost("S_" + s, at4.x + at4.w / 2 - HALF, Math.max(0.1, lotHeight(at4.x, at4.y, at4.w, at4.d)), at4.y + at4.d / 2 - HALF, at4.r * Math.PI / 2, !at4.why);
    cost2(c.cost, at4.why || "", px, py2);
  }
  function ghostAt(p) {
    const t3 = G2.tool, c = S[t3.s];
    if (!p) return;
    let r = G2.rot, w = r % 2 ? c.d : c.w, d = r % 2 ? c.w : c.d, x = Math.round(p.wx + HALF - w / 2), y = Math.round(p.wz + HALF - d / 2);
    if (c.dock) {
      dockGhost(p, t3.s, c);
      return;
    }
    const fr2 = frontage(x, y, w, d);
    if (c.w === c.d) {
      if (fr2 >= 0) r = fr2;
    } else if (fr2 < 0 || fr2 % 2 !== r % 2) {
      const w2 = d, d2 = w, X2 = Math.round(p.wx + HALF - w2 / 2), Y2 = Math.round(p.wz + HALF - d2 / 2), f2 = frontage(X2, Y2, w2, d2);
      if (f2 >= 0 && f2 % 2 !== r % 2) {
        r = f2;
        w = w2;
        d = d2;
        x = X2;
        y = Y2;
      }
    } else r = fr2;
    const hit = frontage(x, y, w, d) < 0 ? nearest(p.wx + HALF, p.wz + HALF, c.d + 1.8, curved) : null, q = hit && facing(hit, c.w, c.d);
    if (q) {
      const X = q.x - c.w / 2, Y = q.y - c.d / 2, why2 = canPlace(t3.s, X, Y, q.rot, 1);
      G2.gp = { x: X, y: Y, r: q.rot, w: c.w, d: c.d, o: 1, why: why2 };
      ghost("S_" + t3.s, q.x - HALF, Math.max(0, softLand(q.x, q.y, 0.8)) + 0.06, q.y - HALF, q.rot * Math.PI / 2, !why2);
      showTiles(null);
      cost2(c.cost, why2 || dig(t3.s, X, Y, c.w, c.d, q.rot, 1), px, py2);
      return;
    }
    const why = canPlace(t3.s, x, y, r);
    G2.gp = { x, y, r, w, d, why };
    const ok = !why;
    const h = c.rig ? 0 : inMap(x, y) && inMap(x + w, y + d) ? Math.max(0, lotHeight(x, y, w, d)) : 0.3;
    ghost("S_" + t3.s, x + w / 2 - HALF, h, y + d / 2 - HALF, r * Math.PI / 2, ok);
    const L2 = [];
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) if (inMap(i, j)) L2.push([i, j, ok ? OK : NO]);
    const rad = c.park ? c.park[0] : 0;
    showTiles(L2);
    cost2(c.cost, why || dig(t3.s, x, y, w, d, r), px, py2);
  }
  function dig(s, x, y, w, d, rot = 0, o = 0) {
    const c = S[s], r = !c.rig && !c.off && access({ x, y, w, d, fw: c.w, fd: c.d, rot, o });
    if (r && !ROADS[r.s.t].util && !access({ x, y, w, d, fw: c.w, fd: c.d, rot, o }, true)) return `Only a country road reaches it, with no wires or pipes: ${c.power ? "its power can not reach the city" : c.water || c.sewage ? "its water can not reach the city" : "it will get no power or water"}. Upgrade the road to a street.`;
    if (c.wood) return `Click to build: ${Math.round(Math.min(1, yieldOf({ s, x, y, w, d })) * 100)}% of full output with the trees here`;
    if (c.pool) {
      const q = poolAt(x + w / 2, y + d / 2, c.pool);
      if (!q.why) return `Click to build: ${fmt(q.left)} t of oil below`;
    }
    const ore = c.ore && deposit(x + w / 2, y + d / 2, c.ore);
    return ore?.left ? `Click to build: ${fmt(ore.left)} t of ${GOODS[ore.k].n.toLowerCase()} below` : "";
  }
  function confirmGhost() {
    const g = G2.gp, t3 = G2.tool;
    if (!g || t3?.k !== "place") return;
    if (g.why) {
      toast(g.why, "warn", "tool");
      play("no");
      return;
    }
    const b = place(t3.s, g.x, g.y, g.r, false, g.o);
    pushUndo({ b, cost: S[t3.s].cost });
    play("build");
    if (S[t3.s].one) setTool(null);
    else if (touch2) {
      G2.gp = null;
      ghost(null);
      showTiles(null);
      confirmBar(false);
    }
  }
  function rotateGhost() {
    G2.rot = (G2.rot + 1) % 4;
    if (hov) ghostAt(hov);
  }
  var px = 0;
  var py2 = 0;
  var hov = null;
  var touch2 = false;
  var ptr = /* @__PURE__ */ new Map();
  var keys = /* @__PURE__ */ new Set();
  var gest = null;
  var topAt2 = (i) => {
    const b = W.bid[i] && C2.b.get(W.bid[i]);
    return b ? b.h + height(b) : 0;
  };
  var planePt = (x, y) => {
    const q = ray(x, y), t3 = (R.c.y - q.origin.y) / q.direction.y;
    return t3 > 0 && t3 < 600 ? [q.origin.x + q.direction.x * t3, q.origin.z + q.direction.z * t3] : null;
  };
  var isDrag = (t3) => t3 && t3.k !== "place" && t3.k !== "area" && t3.k !== "road";
  function bindInput(cv) {
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("pointerdown", (e) => {
      if (!G2.on || P2.on) return;
      cv.focus?.();
      start();
      touch2 = e.pointerType === "touch";
      px = e.clientX;
      py2 = e.clientY;
      ptr.set(e.pointerId, { x: px, y: py2, sx: px, sy: py2, b: e.button });
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
      }
      closeSheets();
      if (ptr.size === 2) {
        drag = null;
        if (rnew) rp = [];
        showRoad(null);
        showTiles(null);
        cost2(null);
        const [a, b] = [...ptr.values()];
        gest = { d: Math.hypot(a.x - b.x, a.y - b.y), an: Math.atan2(b.y - a.y, b.x - a.x), dist: R.c.tdist, yaw: R.c.tyaw, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, p: R.c.tpitch };
        return;
      }
      const t3 = G2.tool;
      if (e.button === 0 && isDrag(t3)) {
        const p = pick(px, py2, null);
        if (p?.in) {
          drag = { a: p, b: p, lv: corner(p.x, p.y) };
          hov = p;
        }
      } else if (e.button === 0 && t3) {
        hov = pick(px, py2);
        if (t3.k === "place") ghostAt(hov);
        if (t3.k === "road") {
          roadDown(hov);
          return;
        }
      }
      if (!drag && (e.button === 0 || e.button === 1)) {
        const g = planePt(px, py2);
        if (g) ptr.get(e.pointerId).g = g;
      }
    });
    cv.addEventListener("pointermove", (e) => {
      if (!G2.on || P2.on) return;
      const q = ptr.get(e.pointerId), ox = px, oy = py2;
      if (ptr.size < 2 || !q) {
        px = e.clientX;
        py2 = e.clientY;
      }
      if (q) {
        q.x = e.clientX;
        q.y = e.clientY;
      }
      if (ptr.size === 2 && gest) {
        const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        R.c.tdist = clamp(gest.dist * gest.d / Math.max(20, d), 4, farthest());
        let da = an - gest.an;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        R.c.tyaw = gest.yaw + da;
        const s = R.c.dist * 16e-4, dx = mx - gest.mx, dy = my - gest.my;
        pan(-dx * s, -dy * s);
        gest.mx = mx;
        gest.my = my;
        return;
      }
      if (q && (q.b === 2 || q.b === 0 && e.altKey)) {
        R.c.tyaw -= (px - ox) * 55e-4;
        R.c.tpitch += (py2 - oy) * 4e-3;
        return;
      }
      if (drag) {
        const p = pick(px, py2, null);
        if (p) {
          drag.b = { ...p, x: clamp(p.x, 0, N - 1), y: clamp(p.y, 0, N - 1) };
          hov = p;
        }
        return;
      }
      if (G2.tool?.k === "road" && (!q || q.b === 0)) {
        hovD = true;
        if (q) q.moved = false;
        if (touch2) hov = pick(px, py2);
        return;
      }
      const tp = G2.tool?.k === "place";
      if (tp && q && touch2) {
        hov = pick(px, py2);
        ghostAt(hov);
        return;
      }
      if (q?.g && Math.hypot(px - q.sx, py2 - q.sy) > 5) {
        q.moved = true;
        const g = planePt(px, py2);
        if (g) {
          const dx = clamp(q.g[0] - g[0], -12, 12), dz = clamp(q.g[1] - g[1], -12, 12);
          R.c.tx += dx;
          R.c.tz += dz;
          R.c.x += dx;
          R.c.z += dz;
          camUpdate(0);
        }
        return;
      }
      hovD = true;
    });
    const up = (e) => {
      const q = ptr.get(e.pointerId);
      ptr.delete(e.pointerId);
      if (gest) {
        if (ptr.size === 0) gest = null;
        return;
      }
      if (!q || !G2.on) return;
      const t3 = G2.tool;
      if (t3?.k === "road" && q.b === 0) {
        if (e.type !== "pointercancel") roadUp(pick(e.clientX, e.clientY), Math.hypot(e.clientX - q.sx, e.clientY - q.sy) > 14);
        else rp = [];
        return;
      }
      if (drag) {
        if (t3?.k === "land") {
          if (drag.uh) pushUndo({ h: [...drag.uh], cost: drag.uc });
        } else if (e.type !== "pointercancel") commit(t3, plan4(t3, drag.a, drag.b, e.shiftKey));
        drag = null;
        showTiles(null);
        showRoad(null);
        cost2(null);
        return;
      }
      if (q.moved || Math.hypot(e.clientX - q.sx, e.clientY - q.sy) > 8) {
        if (!(touch2 && t3?.k === "place")) return;
      }
      if (q.b === 2) {
        if (t3?.k === "road" && rp.length) roadStop();
        else if (t3) setTool(null);
        else select(null);
        return;
      }
      if (q.b !== 0) return;
      if (t3?.k === "place") {
        if (touch2) confirmBar(true);
        else {
          hov = pick(e.clientX, e.clientY);
          ghostAt(hov);
          confirmGhost();
        }
        return;
      }
      if (t3?.k === "area") {
        const p2 = pick(e.clientX, e.clientY);
        if (p2?.in) {
          const o = plan4(t3, p2, p2);
          if (touch2 && G2.areaPick !== o.area) {
            G2.areaPick = o.area;
            showTiles(o.show);
            cost2(o.cost, o.why || "Tap again to buy", px, py2);
          } else commit(t3, o);
        }
        return;
      }
      const p = pick(e.clientX, e.clientY, topAt2);
      const b = p && at(p.x, p.y);
      select(b || null);
      if (b) play("tap");
      else if (p?.in) tileInfo(p);
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", (e) => {
      if (!G2.on || P2.on) return;
      e.preventDefault();
      const k = Math.exp(clamp(e.deltaY, -120, 120) * 16e-4), d0 = R.c.tdist, d1 = clamp(d0 * k, 4, farthest());
      R.c.tdist = d1;
      const g = planePt(e.clientX, e.clientY);
      if (g && d1 !== d0) {
        const m = 1 - d1 / d0;
        R.c.tx += clamp((g[0] - R.c.tx) * m, -8, 8);
        R.c.tz += clamp((g[1] - R.c.tz) * m, -8, 8);
      }
    }, { passive: false });
    addEventListener("keydown", (e) => {
      if (P2.on) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const q = e.key.toLowerCase();
        if (q === " " || q.startsWith("arrow")) e.preventDefault();
        if (q === "p" && !e.repeat) return showPerf(!perfOn());
        if (!e.repeat) keyDown(q);
        return;
      }
      if (!G2.on || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") {
        e.preventDefault();
        doUndo();
        return;
      }
      if (e.ctrlKey || e.metaKey) return;
      keys.add(k);
      if (k === " ") {
        e.preventDefault();
        setSpeed(G2.speed ? 0 : G2.last);
      } else if (k === "1" || k === "2" || k === "3") setSpeed([1, 2, 4][k - 1]);
      else if (k === "escape") {
        if (G2.photo) photo(false);
        else if (rp.length) roadStop();
        else if (G2.tool) setTool(null);
        else if (sel) select(null);
        else closeAll();
      } else if (G2.tool?.k === "road" && (k === "pageup" || k === "]")) roadSet("lv", G2.road.lv + 1);
      else if (G2.tool?.k === "road" && (k === "pagedown" || k === "[")) roadSet("lv", G2.road.lv - 1);
      else if (G2.tool?.k === "road" && k === "g") roadSet("grid", !G2.road.grid);
      else if (k === "r") rotateGhost();
      else if (k === "b") setTool({ k: "raze" });
      else if (k === "h") photo(!G2.photo);
      else if (k === "p" && !e.repeat) showPerf(!perfOn());
      else if (k === "delete" && sel) {
        act("raze-sel");
      }
    });
    addEventListener("keyup", (e) => {
      keys.delete(e.key.toLowerCase());
      keyUp(e.key.toLowerCase());
    });
    addEventListener("blur", () => {
      keys.clear();
      keysClear();
    });
    bind(cv);
    addEventListener("resize", () => resize());
  }
  function pan(dx, dz) {
    const c = R.c, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    c.tx += dx * k + dz * s;
    c.tz += -dx * s + dz * k;
  }
  var hovD = false;
  function keysMove(dt) {
    const c = R.c, v = dt * (6 + c.dist * 0.75);
    let x = 0, z = 0;
    if (keys.has("w") || keys.has("arrowup")) z--;
    if (keys.has("s") || keys.has("arrowdown")) z++;
    if (keys.has("a") || keys.has("arrowleft")) x--;
    if (keys.has("d") || keys.has("arrowright")) x++;
    if (x || z) {
      pan(x * v, z * v);
      hovD = true;
    }
    if (keys.has("q")) c.tyaw -= dt * 1.5;
    if (keys.has("e")) c.tyaw += dt * 1.5;
    if (keys.has("+") || keys.has("=")) c.tdist *= 1 - dt * 1.4;
    if (keys.has("-")) c.tdist *= 1 + dt * 1.4;
  }
  function toolFrame(dt) {
    const t3 = G2.tool;
    if (!t3) return;
    if (t3.k === "road") {
      if (hovD) {
        hovD = false;
        hov = pick(px, py2);
        roadHover(hov);
      } else if (!touch2) moveCost(px, py2);
      return;
    }
    if (drag) {
      if (t3.k === "land") {
        const p = pick(px, py2);
        if (p?.in) {
          landStroke(t3, p, dt);
          showTiles(plan4(t3, p, p).show);
          cost2(null);
        }
        return;
      }
      const key22 = drag.b.x + "," + drag.b.y + keys.has("shift");
      if (key22 !== drag.key) {
        drag.key = key22;
        const o = plan4(t3, drag.a, drag.b, keys.has("shift"));
        showTiles(o.show);
        showRoad(o.lanes);
        cost2(o.cost, o.why, px, py2, o.list.length);
      } else moveCost(px, py2);
      return;
    }
    if (!hovD || touch2) return;
    hovD = false;
    hov = pick(px, py2);
    if (!hov) return;
    if (t3.k === "place") ghostAt(hov);
    else if (hov.in) {
      const o = plan4(t3, hov, hov);
      showTiles(o.show.length ? o.show : o.lanes?.length ? null : [[hov.x, hov.y, NO]]);
      showRoad(o.lanes);
      cost2(o.cost, o.why, px, py2);
    } else {
      showTiles(null);
      cost2(null);
    }
  }
  var cnt = (s) => {
    let n3 = 0;
    for (const b of C2.b.values()) if (b.s === s || Array.isArray(s) && s.includes(b.s)) n3++;
    return n3;
  };
  var roads = () => roadLength();
  var zoned = (z) => {
    let n3 = 0;
    for (let i = 0; i < N * N; i++) if (z.includes(W.zone[i])) n3++;
    return n3;
  };
  var GOALS = [
    ["Lay 12 tiles of street from the end of the highway", () => roads() / 12, 1500, "roads"],
    ["Zone 20 tiles of homes beside the street", () => zoned([1, 2]) / 20, 1500, "zones"],
    ["Connect power: build a wind turbine or coal plant", () => cnt(["wind", "coal", "gas", "solar", "nuclear"]), 2e3, "power"],
    ["Build a water tower", () => cnt(["watertower", "pump"]), 2e3, "water"],
    ["Give people work: zone 12 tiles of industry", () => zoned([5]) / 12, 2e3, "zones"],
    ["Zone 8 tiles of shops near homes", () => zoned([3, 4]) / 8, 1500, "zones"],
    ["Reach 120 residents", () => C2.pop / 120, 3e3, ""],
    ["Build a sewage works and a landfill", () => (Math.min(1, cnt("sewage")) + Math.min(1, cnt(["landfill", "incinerator", "recycle"]))) / 2, 3e3, "water"],
    ["Protect the town with a fire station", () => cnt(["fire", "firehq"]), 2500, "safety"],
    ["Open a primary school and a clinic", () => (Math.min(1, cnt("school")) + Math.min(1, cnt(["clinic", "hospital"]))) / 2, 3500, "school"],
    ["Reach 1,000 residents", () => C2.pop / 1e3, 8e3, ""],
    ["Turn a busy street into an avenue: 10 tiles", () => roadLength((s) => ROADS[s.t].cls === 2 && !s.ring) / 10, 4e3, "roads"],
    ["Lift average happiness to 70", () => C2.happy / 70, 6e3, "parks"],
    ["Buy a new district", () => C2.areas - 2, 5e3, "land"],
    ["Reach 5,000 residents", () => C2.pop / 5e3, 2e4, ""],
    ["Build any landmark", () => cnt(Object.keys(S).filter((k) => S[k].c === "marks")), 15e3, "marks"],
    ["Reach 16,000 residents", () => C2.pop / 16e3, 5e4, ""],
    ["Complete the garden arcology", () => cnt("arcology"), 0, "marks"],
    ["Earn from the land: open a mine, quarry, farm or forestry camp", () => cnt(["mine", "quarry", "farm", "forestry"]), 3e3, "trade"],
    ["Build a trade depot to get full prices and contracts", () => cnt("depot"), 3e3, "trade"],
    ["Earn §3,000 a month from what the city makes and sells", () => ((C2.inc.sales || 0) + (C2.inc.grid || 0) + (C2.inc.data || 0)) / 3e3, 1e4, "trade"],
    ["Run a works that turns raw materials into goods", () => cnt(["furniture", "foodworks", "steel", "electronics"]), 1e4, "trade"],
    ["Put boats on the water: a fishing harbour, or two ferry stops", () => Math.max(cnt("fishery"), ferryLines([...C2.b.values()].filter((b) => b.s === "ferry" && b.bt >= 1)).length), 4e3, "port"],
    ["Open a cargo harbour and trade by sea", () => W.gen?.type === "desert" || W.gen?.type === "lake" || W.map === "lake" ? 1 : cnt("harbour"), 12e3, "port"],
    ["Strike oil: drill an oil well over a dark patch in the Underground view", () => cnt("oilwell") + cnt("oilrig"), 9e3, "trade"],
    ["Open a railway: two stations joined by track", () => {
      const B = [...C2.b.values()].filter((b) => b.s && S[b.s].stop).map((b) => (b.st = S[b.s].stop, b)), ok = railed(B).ok;
      return B.filter((b) => b.s === "station" && ok.has(b.id)).length / 2;
    }, 15e3, "transit"]
  ];
  function goals() {
    const g = GOALS[C2.goal];
    if (!g) {
      goal(null);
      return;
    }
    const p = clamp(g[1](), 0, 1);
    if (p >= 1) {
      grant(g[2]);
      C2.goal++;
      toast("Done: " + g[0] + (g[2] && !C2.sandbox ? ". Grant of " + money(g[2]) + " received." : "."), "good", "goal");
      play("coin");
      goals();
      return;
    }
    goal(g, p);
  }
  var wth = { k: "clear", t: 60 };
  G2.wth = wth;
  function weather2(dt) {
    const m = date().m, winter = m === 11 || m === 0 || m === 1;
    if (G2.weather && (wth.t -= dt) < 0) {
      const r = Math.random();
      wth.k = wth.k === "clear" ? r < 0.55 ? "cloud" : r < 0.8 ? winter ? "snow" : "rain" : "clear" : wth.k === "cloud" && r < 0.4 ? winter ? "snow" : "rain" : "clear";
      wth.t = wth.k === "clear" ? 100 + r * 90 : 35 + r * 30;
    }
    if (!G2.weather) wth.k = "clear";
    const k = Math.min(1, dt * 0.25), wet2 = wth.k === "rain" ? 1 : 0, cl = wth.k === "clear" ? 0 : wth.k === "cloud" ? 0.45 : 0.85;
    R.cloudy = (R.cloudy || 0) + (cl - (R.cloudy || 0)) * k;
    U.uCloud.value += ((wth.k === "clear" ? 0.35 : 0.8) - U.uCloud.value) * k;
    U.uWet.value += (wet2 - U.uWet.value) * k * 0.7;
    const sn = G2.weather && winter ? wth.k === "snow" ? 1 : 0.55 : 0;
    U.uSnow.value += (sn - U.uSnow.value) * dt * 0.06;
    weather(wth.k, dt);
  }
  var last3 = 0;
  var accD = 0;
  var seen2 = {};
  var uiT = 0;
  var saveT = 0;
  var goalT = 0;
  var fps = 60;
  G2.fps = () => fps;
  function sync() {
    const v = W.ver;
    let ids = null;
    if (seen2.terrain !== v.terrain || terrD) {
      ids = updateTerrain();
      if (seen2.terrain !== v.terrain) updateFar();
      seen2.terrain = v.terrain;
      terrD = false;
      seen2.road = -1;
    }
    if (seen2.road !== v.road) {
      if (updateRoads(ids)) furniture();
      seen2.road = v.road;
      seen2.tree = -1;
    }
    if (seen2.zone !== v.zone || seen2.own !== v.own) {
      updateZones();
      seen2.zone = v.zone;
      seen2.own = v.own;
    }
    if (seen2.tree !== v.tree) {
      updateTrees(ids);
      seen2.tree = v.tree;
    }
    if (smokeD) {
      rebuildSmoke(mod);
      smokeD = false;
    }
  }
  G2.sync = sync;
  function drive2() {
    if (P2.on) return;
    const sp = G2.speed;
    if (G2.on) {
      select(null);
      setTool(null);
      setView2("");
      closeAll();
      setSpeed(1);
    } else {
      document.querySelector("#title").hidden = true;
      R.hour = 16.4;
    }
    R.ovT = 0;
    U.uOv.value = 0;
    const ok = enter(() => {
      if (G2.on) setSpeed(sp);
      else {
        document.querySelector("#title").hidden = false;
        Object.assign(R.c, { tx: -6, tz: 1, tpitch: 0.24, tdist: 37 });
        R.hour = 19.3;
      }
    });
    if (!ok) {
      toast("Build a street first, then you can drive on it.", "warn", "drive");
      return;
    }
    P2.lock?.();
  }
  function step22(dt, draw4 = true) {
    const sp = G2.speed, st = P2.on;
    let days = 0, cars3 = false;
    if (G2.on) {
      if (!st) keysMove(dt);
      if (sp) {
        accD += dt * sp * 1.15;
        days = Math.min(4, Math.floor(accD));
        if (L.wait > 3) days = 0;
        accD = Math.min(accD - days, 4);
        for (const b of building) pose2(b);
        fireTick(Math.min(dt, 0.05) * Math.min(2, sp));
      }
      if (!st) toolFrame(dt);
    } else if (G2.title) {
      if (!st) R.c.tyaw += dt * 0.035;
      cars3 = Math.random() < 0.25;
    }
    if (G2.on || G2.title) flush(days, cars3);
    if (R.dayMode === "cycle" && (sp || G2.title)) setHour(R.hour + dt * (G2.title && !st ? 0 : st ? 0.03 : 0.055) * Math.max(1, Math.min(sp, 2)));
    else setHour(R.hour);
    if (G2.on) weather2(dt);
    sync();
    if (G2.viewD) applyView();
    drawLines(dt, (G2.autoView || G2.view) === "under");
    agents(dt, G2.title ? 1 : sp, height, mod);
    if ((iconsT -= dt) < 0) {
      iconsT = 0.2;
      icons(height, !G2.on || G2.photo || R.ovT || st);
    }
    if (P2.on) update2(dt);
    else camUpdate(dt);
    if (draw4) frame(dt);
    else U.uTime.value += dt;
    thumbStep();
    if (G2.on) {
      if ((uiT -= dt) < 0) {
        uiT = 0.25;
        refresh();
      }
      if ((goalT -= dt) < 0) {
        goalT = 1;
        goals();
      }
      if ((saveT += dt) > 75) {
        saveT = 0;
        save("auto");
      }
      tick(R.c.dist, C2.pop);
    }
  }
  onStep((q, done) => toast(done ? "Graphics set to " + q + " to keep things smooth." : `${q[0].toUpperCase() + q.slice(1)} graphics are heavy for this computer. A lower setting will look sharper and run faster.`, "", "qual"));
  function loop(t3) {
    requestAnimationFrame(loop);
    if (G2.hold) return;
    const real = (t3 - last3) / 1e3 || 0.016, dt = Math.min(0.1, real);
    last3 = t3;
    fps = fps * 0.95 + 0.05 / Math.max(1e-3, dt);
    step22(dt);
    perfFrame(real);
    govern(real);
  }
  async function titleScene() {
    G2.title = false;
    await swap("title");
    G2.title = true;
    Object.assign(R.c, { x: -6, z: 1, tx: -6, tz: 1, yaw: 1.15, tyaw: 1.15, pitch: 0.24, tpitch: 0.24, dist: 37, tdist: 37 });
    R.hour = 19.3;
    for (const b of C2.b.values()) {
      b.pw = b.wa = 1;
      b.ab = 0;
      b.prob = "";
      if (b.pool) state(b);
    }
  }
  function leaveTitle() {
    G2.title = false;
  }
  function run2() {
    last3 = performance.now();
    requestAnimationFrame(loop);
  }

  // src/main.js
  var { initAgents: initAgents2 } = agents_exports;
  var say2 = (t3) => {
    document.querySelector("#t-load0").textContent = t3;
  };
  var wait2 = () => new Promise((r) => setTimeout(r, 16));
  async function boot(data) {
    try {
      say2("Shaping the land…");
      await wait2();
      reset();
      const sim = connectSim();
      const cv = document.querySelector("#view");
      const q = new URLSearchParams(location.search).get("q");
      const mob = matchMedia("(pointer:coarse)").matches;
      R.quality = q || firstQuality(mob);
      R.auto = !q;
      init(cv);
      initAgents2();
      build2();
      bindInput(cv);
      say2("Raising the skyline…");
      await wait2();
      await sim;
      if (data?.save) await loadCity(data.save).catch(() => titleScene());
      else await titleScene();
      window.__cat = S;
      window.__g = { Nav: nav_exports, Ships: ships_exports, Net: net_exports, Lay: lay_exports, Rail: rail_exports, Trains: trains_exports, Tr: traffic_exports, C: city_exports, Street: street_exports, X: render_exports, Ag: agents_exports, Game: game_exports, Sim: city_exports, R, UI: ui_exports, W, Save: save_exports, L, compare, flush };
      initPerf();
      if (location.search.includes("hold")) G2.hold = true;
      run2();
      await wait2();
      await wait2();
      document.body.classList.add("ready");
      refreshSaves();
      connect().then((ok) => ok && refreshSaves());
      window.claude?.hot?.snapshot?.(() => G2.on ? { save: pack() } : {});
    } catch (e) {
      console.error(e);
      say2(/webgl/i.test(String(e)) ? "This browser has WebGL turned off, so the 3D city cannot draw. Try Chrome, Edge or Firefox with graphics acceleration on." : "The city could not start: " + e.message);
    }
  }
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
  else boot(window.claude?.hot?.data ?? {});
})();
