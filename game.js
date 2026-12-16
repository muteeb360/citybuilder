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
    abort: () => abort,
    bind: () => bind,
    enter: () => enter,
    horn: () => horn,
    keyDown: () => keyDown,
    keyUp: () => keyUp,
    keysClear: () => keysClear,
    leave: () => leave,
    setView: () => setView,
    update: () => update,
    use: () => use
  });

  // src/util.js
  var N = 128;
  var M = 64;
  var G = N + 2 * M;
  var HALF = N / 2;
  var AREA = 32;
  var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  var lerp = (a, b, t) => a + (b - a) * t;
  var sstep = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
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
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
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
    let a = 0.5, r = 0, t = 0;
    for (let i = 0; i < o; i++) {
      r += a * vnoise(x, y, s + i * 17);
      t += a;
      a *= 0.5;
      x = x * 2.03 + 11.3;
      y = y * 2.03 + 7.7;
    }
    return r / t * 2 - 1;
  }
  var fmt = (n) => Math.round(n).toLocaleString("en-US");
  var money = (n) => (n < 0 ? "−§" : "§") + fmt(Math.abs(n));

  // src/world.js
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

  // src/roads.js
  var ROADS = [
    null,
    { id: 1, name: "Street", cost: 40, up: 0.35, cap: 650, sp: 1.15, hw: 0.3, text: "Two lanes. Cheap, slow, gives access to buildings." },
    { id: 2, name: "Avenue", cost: 110, up: 0.9, cap: 1900, sp: 1.6, hw: 0.38, text: "Four lanes with a planted median. Carries three times the traffic." },
    { id: 3, name: "Highway", cost: 260, up: 1.8, cap: 5200, sp: 2.6, hw: 0.44, text: "Fastest route across town. Buildings cannot front onto it." }
  ];
  var mask = (x, y) => {
    let m = 0;
    for (let k = 0; k < 4; k++) {
      const a = x + DX[k], b = y + DY[k];
      if (inMap(a, b) && W.road[idx(a, b)] || x === 0 && k === 3 && W.hwy[idx(x, y)]) m |= 1 << k;
    }
    return m;
  };
  var bits = (m) => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
  var CELL = 256;
  var COLS = 8;
  var ROWS = 6;
  function roadTexture() {
    const c = document.createElement("canvas");
    c.width = CELL * COLS;
    c.height = CELL * ROWS;
    const g = c.getContext("2d");
    for (let t = 1; t <= 3; t++) for (let m = 0; m < 16; m++) {
      const cell = (t - 1) * 16 + m, ox = cell % COLS * CELL, oy = (cell / COLS | 0) * CELL, S2 = CELL, hw = ROADS[t].hw;
      g.save();
      g.beginPath();
      g.rect(ox, oy, S2, S2);
      g.clip();
      g.translate(ox + S2 / 2, oy + S2 / 2);
      g.fillStyle = t === 3 ? "#5a5c5d" : "#525454";
      g.fillRect(-S2 / 2, -S2 / 2, S2, S2);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.035)`;
        g.fillRect(hash2(i, m, t) * S2 - S2 / 2, hash2(i, m, t + 9) * S2 - S2 / 2, 3, 3);
      }
      const n = bits(m), W1 = "#dcdcd4", Y1 = "#d8b24a", u = S2;
      const line2 = (x0, y0, x1, y1, w, col, dash) => {
        g.strokeStyle = col;
        g.lineWidth = w * u;
        g.setLineDash(dash ? dash.map((d) => d * u) : []);
        g.beginPath();
        g.moveTo(x0 * u, y0 * u);
        g.lineTo(x1 * u, y1 * u);
        g.stroke();
      };
      const arc = (cx, cy, r, a0, w, col, dash) => {
        g.strokeStyle = col;
        g.lineWidth = w * u;
        g.setLineDash(dash ? dash.map((d) => d * u) : []);
        g.beginPath();
        g.arc(cx * u, cy * u, r * u, a0, a0 + Math.PI / 2);
        g.stroke();
      };
      const straight = (len0) => {
        if (t === 1) line2(0, len0, 0, 0.5, 0.016, W1, [0.125, 0.125]);
        else if (t === 2) {
          for (const s of [-1, 1]) {
            line2(s * 0.055, len0, s * 0.055, 0.5, 0.012, Y1);
            line2(s * 0.215, len0, s * 0.215, 0.5, 0.012, W1, [0.125, 0.125]);
          }
          g.fillStyle = "#55702f";
          if (len0 < 0.2) g.fillRect(-0.045 * u, len0 * u, 0.09 * u, (0.5 - len0) * u);
        } else {
          for (const s of [-1, 1]) {
            line2(s * 0.03, len0, s * 0.03, 0.5, 0.014, Y1);
            line2(s * 0.4, len0, s * 0.4, 0.5, 0.014, W1);
            line2(s * 0.16, len0, s * 0.16, 0.5, 0.011, W1, [0.125, 0.125]);
            line2(s * 0.28, len0, s * 0.28, 0.5, 0.011, W1, [0.125, 0.125]);
          }
        }
      };
      const st = m === 5 || m === 10, co = n === 2 && !st;
      if (st) {
        for (const k of m === 5 ? [0, 2] : [1, 3]) {
          g.save();
          g.rotate(-k * Math.PI / 2);
          straight(0);
          g.restore();
        }
      } else if (co) {
        const k = [3, 6, 12, 9].indexOf(m), sx = [1, 1, -1, -1][k] * 0.5, sy = [1, -1, -1, 1][k] * 0.5, a0 = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][k];
        if (t === 1) arc(sx, sy, 0.5, a0, 0.016, W1, [0.1, 0.1]);
        else if (t === 2) {
          for (const s of [-1, 1]) {
            arc(sx, sy, 0.5 + s * 0.055, a0, 0.012, Y1);
            arc(sx, sy, 0.5 + s * 0.215, a0, 0.012, W1, [0.1, 0.1]);
          }
          arc(sx, sy, 0.5, a0, 0.09, "#55702f");
        } else for (const s of [-1, 1]) {
          arc(sx, sy, 0.5 + s * 0.03, a0, 0.014, Y1);
          arc(sx, sy, 0.5 + s * 0.4, a0, 0.014, W1);
          arc(sx, sy, 0.5 + s * 0.16, a0, 0.011, W1, [0.1, 0.1]);
          arc(sx, sy, 0.5 + s * 0.28, a0, 0.011, W1, [0.1, 0.1]);
        }
      } else for (let k = 0; k < 4; k++) if (m >> k & 1) {
        g.save();
        g.rotate(-k * Math.PI / 2);
        if (n === 1) straight(0);
        else if (t < 3) {
          for (let q = -hw + 0.04; q < hw - 0.03; q += 0.075) {
            g.fillStyle = "#d2d2ca";
            g.fillRect(q * u, 0.405 * u, 0.042 * u, 0.07 * u);
          }
          line2(-hw + 0.02, 0.385, 0, 0.385, 0.016, W1);
        } else {
          line2(-0.4, 0.48, 0.4, 0.48, 0.014, W1, [0.04, 0.04]);
        }
        g.restore();
      }
      g.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
  function quad(hw, a, b) {
    const e = 0.5, r = Math.min(0.5 - hw, 0.12), P3 = [], K = 5, curb = [];
    if (a && b) {
      curb.push([hw, e]);
      for (let i = 0; i <= K; i++) {
        const t = Math.PI - i / K * Math.PI / 2;
        curb.push([hw + r + Math.cos(t) * r, hw + r - Math.sin(t) * r]);
      }
      curb.push([e, hw]);
      P3.push(...curb, [e, e]);
    } else if (a) {
      curb.push([hw, e], [hw, 0]);
      P3.push(...curb, [e, 0], [e, e]);
    } else if (b) {
      curb.push([0, hw], [e, hw]);
      P3.push(...curb, [e, e], [0, e]);
    } else {
      for (let i = 0; i <= K + 2; i++) {
        const t = Math.PI / 2 - i / (K + 2) * Math.PI / 2;
        curb.push([Math.cos(t) * hw, Math.sin(t) * hw]);
      }
      P3.push([0, e], ...curb, [e, 0], [e, e]);
    }
    const tri = THREE.ShapeUtils.triangulateShape(P3.map((p) => new THREE.Vector2(p[0], p[1])), []);
    return { P: P3, curb, tri };
  }
  var Q2 = [null, 1, 2, 3].map((_, t) => t ? [0, 1, 2, 3].map((k) => quad(ROADS[t].hw, k & 1, k >> 1)) : null);
  var CURB = 0.022;
  var RoadLayer = class {
    constructor(scene, mat, walkMat, P3) {
      this.scene = scene;
      this.mat = mat;
      this.walkMat = walkMat;
      this.P = P3;
      this.a = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      this.b = new THREE.Mesh(new THREE.BufferGeometry(), walkMat);
      this.a.receiveShadow = this.b.receiveShadow = this.b.castShadow = true;
      this.a.frustumCulled = this.b.frustumCulled = false;
      scene.add(this.a, this.b);
      this.lamps = [];
      this.signals = [];
    }
    build() {
      const ap = [], an = [], au = [], bp = [], bn = [], bc = [], lamps = this.lamps = [], sig = this.signals = [], med = this.median = [];
      const E = 3e-3;
      for (let y = 0; y < N; y++) for (let x = y === 64 ? -56 : 0; x < N; x++) {
        const i = idx(x, y), t = x < 0 ? 3 : W.road[i];
        if (!t) continue;
        const m = x < 0 ? 10 : mask(x, y), h00 = roadCorner(x, y), h10 = roadCorner(x + 1, y), h01 = roadCorner(x, y + 1), h11 = roadCorner(x + 1, y + 1), X = wx(x), Z = wz(y), n = bits(m);
        const H = (u, v) => (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
        const cell = (t - 1) * 16 + m, u0 = (cell % COLS + E) / COLS, u1 = (cell % COLS + 1 - E) / COLS, v0 = 1 - ((cell / COLS | 0) + E) / ROWS, v1 = 1 - ((cell / COLS | 0) + 1 - E) / ROWS;
        const nx = (h00 + h01 - h10 - h11) / 2, nz = (h00 + h10 - h01 - h11) / 2, nl = Math.hypot(nx, 1, nz);
        for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
          ap.push(X + u, H(u, v), Z + v);
          an.push(nx / nl, 1 / nl, nz / nl);
          au.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
        }
        const bridge = Math.max(h00 - corner(x, y), h10 - corner(x + 1, y), h01 - corner(x, y + 1), h11 - corner(x + 1, y + 1)) > 0.12;
        const col = t === 3 ? [0.17, 0.17, 0.165] : bridge ? [0.25, 0.25, 0.24] : [0.2, 0.193, 0.178];
        const push2 = (p, nn, k = 1) => {
          bp.push(...p);
          bn.push(...nn);
          bc.push(col[0] * k, col[1] * k, col[2] * k);
        };
        for (let q = 0; q < 4; q++) {
          const su = q < 2 ? 1 : -1, sv = q === 0 || q === 3 ? 1 : -1, a = m >> (sv > 0 ? 0 : 2) & 1, b = m >> (su > 0 ? 1 : 3) & 1, g = Q2[t][a | b << 1], flip = su * sv < 0, ch = t === 3 ? 0.05 : CURB;
          const at2 = (p, up) => {
            const u = 0.5 + su * p[0], v = 0.5 + sv * p[1];
            return [X + u, H(u, v) + up, Z + v];
          };
          for (const f2 of g.tri) {
            const A2 = at2(g.P[f2[0]], ch), B = at2(g.P[f2[1]], ch), C3 = at2(g.P[f2[2]], ch);
            const up = (B[2] - A2[2]) * (C3[0] - A2[0]) - (B[0] - A2[0]) * (C3[2] - A2[2]) > 0;
            push2(A2, [0, 1, 0]);
            push2(up ? B : C3, [0, 1, 0]);
            push2(up ? C3 : B, [0, 1, 0]);
          }
          for (let c = 0; c < g.curb.length - 1; c++) {
            const p = g.curb[c], r = g.curb[c + 1], A2 = at2(p, 0), B = at2(r, 0), C3 = at2(r, ch), D = at2(p, ch);
            let nn = [-(B[2] - A2[2]), 0, B[0] - A2[0]];
            const l = Math.hypot(...nn) || 1;
            nn = nn.map((k2) => k2 / l);
            const cx = X + 0.5 - A2[0], cz = Z + 0.5 - A2[2];
            let k = 1;
            const mid = at2([g.P.reduce((s, e) => s + e[0], 0) / g.P.length, g.P.reduce((s, e) => s + e[1], 0) / g.P.length], 0);
            if (nn[0] * (mid[0] - A2[0]) + nn[2] * (mid[2] - A2[2]) > 0) k = -1;
            const o = k > 0 ? [A2, B, C3, A2, C3, D] : [B, A2, D, B, D, C3];
            const w = [nn[0] * k, 0, nn[2] * k];
            const crs = (o[1][0] - o[0][0]) * 0;
            for (const z of fix(o, w)) push2(z, w, 1.25);
          }
        }
        if (bridge) {
          const T = 0.1;
          for (let k = 0; k < 4; k++) {
            if (m >> k & 1) continue;
            const e = [[[0, 1], [1, 1]], [[1, 1], [1, 0]], [[1, 0], [0, 0]], [[0, 0], [0, 1]]][k], nn = [DX[k], 0, DY[k]];
            for (const [lo, hi2, ins] of [[-T, CURB, 0], [0.08, 0.1, 0.02], [CURB, 0.1, 0.02]]) {
              const A2 = e[0], B = e[1], a = [X + A2[0] - nn[0] * ins, H(...A2), Z + A2[1] - nn[2] * ins], b = [X + B[0] - nn[0] * ins, H(...B), Z + B[1] - nn[2] * ins];
              if (lo === CURB) {
                for (let s = 0; s < 5; s++) {
                  const f2 = s / 5 + 0.1, p = [a[0] + (b[0] - a[0]) * f2, a[1] + (b[1] - a[1]) * f2, a[2] + (b[2] - a[2]) * f2];
                  boxTo(push2, p[0], p[1] + CURB, p[2], 0.012, 0.08, 0.012);
                }
              } else if (lo > 0) {
                boxTo(push2, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.085, (a[2] + b[2]) / 2, Math.abs(b[0] - a[0]) + 0.014, 0.014, Math.abs(b[2] - a[2]) + 0.014);
              } else for (const z of fix([[a[0], a[1] + lo, a[2]], [b[0], b[1] + lo, b[2]], [b[0], b[1] + hi2, b[2]], [a[0], a[1] + lo, a[2]], [b[0], b[1] + hi2, b[2]], [a[0], a[1] + hi2, a[2]]], nn)) push2(z, nn, 0.8);
            }
          }
          if ((x + y) % 2 === 0 || n > 2) boxTo(push2, X + 0.5, -2.6, Z + 0.5, m === 10 || m & 10 ? 0.16 : 0.7, 2.6 + h00 - 0.05, m === 10 || m & 10 ? 0.7 : 0.16);
        }
        const hw = ROADS[t].hw;
        if (t < 3 && (m === 5 || m === 10)) {
          const k = (x + y) % 2 ? 1 : -1;
          if ((x + y) % 3 !== 2 || t === 2) {
            const u = m === 5 ? 0.5 + k * (hw + 0.04) : 0.5, v = m === 5 ? 0.5 : 0.5 + k * (hw + 0.04);
            lamps.push([X + u, H(u, v) + CURB, Z + v, m === 5 ? k > 0 ? -Math.PI / 2 : Math.PI / 2 : k > 0 ? Math.PI : 0]);
          }
          if (t === 2 && !bridge) med.push([X + 0.5, H(0.5, 0.5), Z + 0.5, m === 5 ? 0 : 1]);
        } else if (t === 3 && (m === 5 || m === 10) && (x + y) % 3 === 0) {
          for (const k of [-1, 1]) {
            const u = m === 5 ? 0.5 + k * 0.47 : 0.5, v = m === 5 ? 0.5 : 0.5 + k * 0.47;
            lamps.push([X + u, H(u, v) + 0.04, Z + v, m === 5 ? k > 0 ? -Math.PI / 2 : Math.PI / 2 : k > 0 ? Math.PI : 0]);
          }
        } else if (t < 3 && n >= 3) {
          for (let k = 0; k < 4; k++) if (m >> k & 1) {
            const s = hw + 0.045, u = [0.5 - s, 0.5 + s, 0.5 + s, 0.5 - s][k], v = [0.5 + s, 0.5 + s, 0.5 - s, 0.5 - s][k];
            sig.push({ i, axis: k & 1, p: [X + u, H(u, v) + CURB, Z + v], r: k * Math.PI / 2 });
          }
        }
      }
      const set = (mesh, p, n, extra) => {
        mesh.geometry.dispose();
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
        for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k], k === "uv" ? 2 : 3));
        mesh.geometry = g;
        mesh.visible = p.length > 0;
      };
      set(this.a, ap, an, { uv: au });
      set(this.b, bp, bn, { color: bc });
    }
  };
  function fix(o, n) {
    const [a, b, c] = o, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    return d >= 0 ? o : [o[0], o[2], o[1], o[3], o[5], o[4]];
  }
  function boxTo(push2, x, y, z, w, h, d) {
    const a = w / 2, b = d / 2;
    for (const [n, q] of [[[0, 0, 1], [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]]], [[0, 0, -1], [[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]]], [[1, 0, 0], [[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]]], [[-1, 0, 0], [[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]]], [[0, 1, 0], [[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]]]]) for (const i of [0, 1, 2, 0, 2, 3]) push2([x + q[i][0], y + q[i][1], z + q[i][2]], n);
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
  var Geo = class {
    constructor() {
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
    tri(a, b, c, col, fx = [0, 0], uv, tint = 0, ns) {
      const A2 = this.w(a), B = this.w(b), C3 = this.w(c);
      let n;
      if (!ns) {
        const u = [B[0] - A2[0], B[1] - A2[1], B[2] - A2[2]], v = [C3[0] - A2[0], C3[1] - A2[1], C3[2] - A2[2]];
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n) || 1;
        n = [n[0] / l, n[1] / l, n[2] / l];
      }
      const k = lin(col);
      [A2, B, C3].forEach((q, i) => {
        this.p.push(q[0], q[1], q[2]);
        const m = ns ? this.wn(ns[i]) : n;
        this.n.push(m[0], m[1], m[2]);
        this.c.push(k[0], k[1], k[2]);
        const t = uv ? uv[i] : [0, 0];
        this.f.push(t[0], t[1], fx[0], tint);
        if (q[1] > this.top) this.top = q[1];
      });
    }
    quad(a, b, c, d, col, ty = 0, u = 1, v = 1, tint = 0, uo = 0, ns) {
      this.tri(a, b, c, col, [ty], [[uo, 0], [uo + u, 0], [uo + u, v]], tint, ns && [ns[0], ns[1], ns[2]]);
      this.tri(a, c, d, col, [ty], [[uo, 0], [uo + u, v], [uo, v]], tint, ns && [ns[0], ns[2], ns[3]]);
      return this;
    }
    // box centred on x,z with its base at y
    box(x, y, z, w, h, d, col, o = {}) {
      const a = w / 2, b = d / 2, ty = o.fx || 0, cw = o.cw || 0.17, fh = o.fh || 0.2, t = o.t ? 1 : 0, s = o.s ?? 1, a2 = a * s, b2 = b * s, Y = y + h, v = ty ? Math.max(1, Math.round(h / fh)) : h;
      const u1 = ty ? Math.max(1, Math.round(w / cw)) : w, u2 = ty ? Math.max(1, Math.round(d / cw)) : d, sd = o.side ?? col, fr = o.front ?? ty;
      this.quad([x - a, y, z + b], [x + a, y, z + b], [x + a2, Y, z + b2], [x - a2, Y, z + b2], col, fr, u1, v, t, 0);
      this.quad([x + a, y, z - b], [x - a, y, z - b], [x - a2, Y, z - b2], [x + a2, Y, z - b2], col, ty, u1, v, t, 37);
      this.quad([x + a, y, z + b], [x + a, y, z - b], [x + a2, Y, z - b2], [x + a2, Y, z + b2], sd, ty, u2, v, t, 71);
      this.quad([x - a, y, z - b], [x - a, y, z + b], [x - a2, Y, z + b2], [x - a2, Y, z - b2], sd, ty, u2, v, t, 113);
      if (!o.open) this.quad([x - a2, Y, z + b2], [x + a2, Y, z + b2], [x + a2, Y, z - b2], [x - a2, Y, z - b2], o.top ?? col, o.tfx ?? (ty >= 20 || ty === 15 ? ty : 0), w * 6, d * 6, o.tt ? 1 : 0);
      return this;
    }
    flat(x, y, z, w, d, col, fx = 0, u = w, v = d) {
      const a = w / 2, b = d / 2;
      this.quad([x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], col, fx, u, v);
      return this;
    }
    // extruded polygon, points counter-clockwise seen from above as [x,z]
    ext(pts, y, h, col, o = {}) {
      const n = pts.length, ty = o.fx || 0, cw = o.cw || 0.17, fh = o.fh || 0.2, v = ty ? Math.max(1, Math.round(h / fh)) : h, s = o.s ?? 1, t = o.t ? 1 : 0;
      let uo = 0;
      const T = (p) => [p[0] * s, p[1] * s];
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = ty ? Math.max(1, Math.round(L / cw)) : L, A2 = T(a), B = T(b);
        let ns;
        if (o.smooth) {
          const f2 = (q) => {
            const l = Math.hypot(...q) || 1;
            return [q[0] / l, 0, q[1] / l];
          };
          ns = [f2(a), f2(b), f2(b), f2(a)];
        }
        this.quad([a[0], y, a[1]], [b[0], y, b[1]], [B[0], y + h, B[1]], [A2[0], y + h, A2[1]], col, ty, u, v, t, uo, ns);
        uo += u;
      }
      if (!o.open) {
        const V = pts.map((p) => new THREE.Vector2(p[0] * s, p[1] * s));
        for (const f2 of THREE.ShapeUtils.triangulateShape(V, [])) {
          const q = f2.map((i) => [V[i].x, y + h, V[i].y]);
          const cr = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]);
          this.tri(q[0], cr < 0 ? q[1] : q[2], cr < 0 ? q[2] : q[1], o.top ?? col, [o.tfx || 0], q.map((k) => [k[0] * 6, k[2] * 6]), o.tt ? 1 : 0);
        }
      }
      return this;
    }
    cyl(x, y, z, r, h, col, o = {}) {
      const n = o.n || 14, pts = [];
      for (let i = 0; i < n; i++) {
        const a = -i / n * Math.PI * 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return this.at(x, 0, z, 0, () => this.ext(pts, y, h, col, { smooth: n > 8, ...o }));
    }
    // hyperboloid / lathe from [radius,height] pairs
    lathe(x, y, z, prof, col, o = {}) {
      const n = o.n || 18;
      this.at(x, y, z, 0, () => {
        for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) {
          const a = -i / n * 6.2832, b = -(i + 1) / n * 6.2832, [r0, h0] = prof[j], [r1, h1] = prof[j + 1], dy = (r0 - r1) / (Math.hypot(h1 - h0, r0 - r1) || 1), k = Math.sqrt(Math.max(0, 1 - dy * dy)), na = [Math.cos(a) * k, dy, Math.sin(a) * k], nb = [Math.cos(b) * k, dy, Math.sin(b) * k];
          this.quad([Math.cos(a) * r0, h0, Math.sin(a) * r0], [Math.cos(b) * r0, h0, Math.sin(b) * r0], [Math.cos(b) * r1, h1, Math.sin(b) * r1], [Math.cos(a) * r1, h1, Math.sin(a) * r1], col, o.fx || 0, 1, 1, o.t ? 1 : 0, i, [na, nb, nb, na]);
        }
      });
      return this;
    }
    dome(x, y, z, r, col, o = {}) {
      const p = [], k = o.k || 6, hh = o.h || r;
      for (let i = 0; i <= k; i++) {
        const a = i / k * Math.PI / 2;
        p.push([Math.cos(a) * r + 1e-4, Math.sin(a) * hh]);
      }
      return this.lathe(x, y, z, p, col, o);
    }
    gable(x, y, z, w, h, d, col, o = {}) {
      const a = w / 2, b = d / 2, e = o.e ?? 0.035, dr = h * e / b, wall = o.wall ?? "#eee", A2 = a + (o.ex ?? 0.03), B = b + e, Y = y - dr, T = 0.025;
      this.quad([x - A2, Y, z + B], [x + A2, Y, z + B], [x + A2, y + h, z], [x - A2, y + h, z], col, F.TILE, A2 * 2 / 0.2, 1, o.t ? 1 : 0);
      this.quad([x + A2, Y, z - B], [x - A2, Y, z - B], [x - A2, y + h, z], [x + A2, y + h, z], col, F.TILE, A2 * 2 / 0.2, 1, o.t ? 1 : 0);
      this.quad([x - A2, Y - T, z + B], [x + A2, Y - T, z + B], [x + A2, Y, z + B], [x - A2, Y, z + B], "#f3f1ea");
      this.quad([x + A2, Y - T, z - B], [x - A2, Y - T, z - B], [x - A2, Y, z - B], [x + A2, Y, z - B], "#f3f1ea");
      for (const s of [1, -1]) {
        const X = x + s * a, Xo = x + s * A2;
        const q = [[X, y, z + b], [X, y, z - b], [X, y + h, z]];
        s > 0 ? this.tri(q[0], q[1], q[2], wall, [0], null, o.wt ?? 1) : this.tri(q[1], q[0], q[2], wall, [0], null, o.wt ?? 1);
        for (const zz of [1, -1]) {
          const p0 = [Xo, Y - T, z + zz * B], p1 = [Xo, y + h - T, z], p2 = [Xo, y + h, z], p3 = [Xo, Y, z + zz * B];
          s * zz > 0 ? this.quad(p0, p1, p2, p3, "#f3f1ea") : this.quad(p1, p0, p3, p2, "#f3f1ea");
        }
      }
      return this;
    }
    hip(x, y, z, w, h, d, col, o = {}) {
      const a = w / 2 + 0.035, b = d / 2 + 0.035, r = Math.max(0, a - b), u = 5, t = o.t ? 1 : 0, Y = y + h;
      this.quad([x - a, y, z + b], [x + a, y, z + b], [x + r, Y, z], [x - r, Y, z], col, F.TILE, a * 2 * u, 1, t);
      this.quad([x + a, y, z - b], [x - a, y, z - b], [x - r, Y, z], [x + r, Y, z], col, F.TILE, a * 2 * u, 1, t);
      this.tri([x + a, y, z + b], [x + a, y, z - b], [x + r, Y, z], col, [F.TILE], [[0, 0], [b * 2 * u, 0], [b * u, 1]], t);
      this.tri([x - a, y, z - b], [x - a, y, z + b], [x - r, Y, z], col, [F.TILE], [[0, 0], [b * 2 * u, 0], [b * u, 1]], t);
      this.box(x, y - 0.02, z, a * 2, 0.02, b * 2, "#f1eee6");
      return this;
    }
    blob(x, y, z, r, col, o = {}) {
      const g = blobGeo(o.d ?? 1), sy = o.sy ?? 1, R3 = rng(x * 991 + z * 577 + y * 131 | 0 + 7);
      const j = /* @__PURE__ */ new Map();
      const pt2 = (i) => {
        const px2 = g[i], py2 = g[i + 1], pz = g[i + 2], k = px2.toFixed(2) + py2.toFixed(2) + pz.toFixed(2);
        if (!j.has(k)) j.set(k, 0.86 + R3() * 0.28);
        const m = j.get(k);
        return [[x + px2 * r * m, y + py2 * r * sy * m, z + pz * r * m], [px2, py2, pz]];
      };
      for (let i = 0; i < g.length; i += 9) {
        const a = pt2(i), b = pt2(i + 3), c = pt2(i + 6);
        this.tri(a[0], b[0], c[0], col, [F.GRASS], null, 0, [a[1], b[1], c[1]]);
      }
      return this;
    }
    // body lofted across x from a side outline of [z, y, half-width]; faces are turned outward automatically
    side(pts, col, o = {}) {
      const n = pts.length, cz = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n, x0 = o.x || 0, ty = [o.fx || 0], t = o.t ? 1 : 0;
      const face = (a, b, c) => {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], q = [(a[0] + b[0] + c[0]) / 3 - x0, (a[1] + b[1] + c[1]) / 3 - cy, (a[2] + b[2] + c[2]) / 3 - cz];
        m[0] * q[0] + m[1] * q[1] + m[2] * q[2] >= 0 ? this.tri(a, b, c, col, ty, null, t) : this.tri(a, c, b, col, ty, null, t);
      };
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n], a = [x0 - p[2], p[1], p[0]], b = [x0 + p[2], p[1], p[0]], c = [x0 + q[2], q[1], q[0]], d = [x0 - q[2], q[1], q[0]];
        face(a, b, c);
        face(a, c, d);
        for (const s of [-1, 1]) face([x0 + s * p[2], p[1], p[0]], [x0 + s * q[2], q[1], q[0]], [x0 + s * Math.max(...pts.map((k) => k[2])) * 0.985, cy, cz]);
      }
      return this;
    }
    disc(x, y, z, r, w, dir) {
      const n = 11, P3 = (i, R3, X) => [X, y + Math.sin(i / n * 6.2832) * R3, z + Math.cos(i / n * 6.2832) * R3], X1 = x + dir * w / 2, X0 = x - dir * w / 2, T = (a, b, c, col) => dir > 0 ? this.tri(a, c, b, col) : this.tri(a, b, c, col);
      for (let i = 0; i < n; i++) {
        T(P3(i, r, X0), P3(i + 1, r, X0), P3(i + 1, r, X1), "#15171a");
        T(P3(i, r, X0), P3(i + 1, r, X1), P3(i, r, X1), "#15171a");
        T(P3(i, r, X1), P3(i + 1, r, X1), P3(i + 1, r * 0.62, X1), "#1d2023");
        T(P3(i, r, X1), P3(i + 1, r * 0.62, X1), P3(i, r * 0.62, X1), "#1d2023");
        T(P3(i, r * 0.62, X1), P3(i + 1, r * 0.62, X1), [X1 - dir * 2e-3, y, z], i % 2 ? "#8f979b" : "#c9ced0");
      }
      return this;
    }
    tree(x, z, s = 1, y = 0) {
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
  var bgs = {};
  var blobGeo = (d) => bgs[d] || (bgs[d] = new THREE.IcosahedronGeometry(1, d).attributes.position.array);
  var lot = (g, w, d, col = "#7d9a55", fx = F.GRASS) => g.box(0, -0.75, 0, w - 0.03, 0.75, d - 0.03, "#8d897f", { top: col, tfx: fx });
  var ac = (g, x, y, z, s = 1) => {
    g.box(x, y, z, 0.12 * s, 0.07 * s, 0.1 * s, "#c3c7c8", { top: "#8b9093" });
    g.cyl(x, y + 0.07 * s, z, 0.035 * s, 8e-3, "#4d5356", { n: 8 });
  };
  function roofStuff(g, R3, w, d, y, n = 3) {
    for (let i = 0; i < n; i++) ac(g, R3.r(-w / 2 + 0.12, w / 2 - 0.12), y, R3.r(-d / 2 + 0.12, d / 2 - 0.12), R3.r(0.8, 1.3));
    if (R3() < 0.5) {
      g.cyl(R3.r(-w / 4, w / 4), y, R3.r(-d / 4, d / 4), 0.06, 0.13, "#b9a58a", { n: 10, top: "#8b7a63" });
    }
  }
  var parapet = (g, w, d, y, col, t = 1, h = 0.05, k = 0.03) => {
    g.box(0, y, d / 2 - k / 2, w, h, k, col, { t });
    g.box(0, y, -d / 2 + k / 2, w, h, k, col, { t });
    g.box(w / 2 - k / 2, y, 0, k, h, d - k * 2, col, { t });
    g.box(-w / 2 + k / 2, y, 0, k, h, d - k * 2, col, { t });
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
    const n = Math.floor(w / 0.17);
    for (let i = 0; i < n; i++) {
      const X = x - w / 2 + (i + 0.5) * w / n;
      g.flat(X + w / n / 2, 7e-3, z, 0.01, Math.min(d, 0.28), "#d8d8d2");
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
      const t = (s - i / k) * Math.PI / 2;
      p.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]);
    }
    return p;
  };
  var ROOFS = ["#8c4a37", "#5d5a58", "#70503c", "#47525b", "#9c5b3e", "#6a4038"];
  function house(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d);
    const f2 = d / 2, hz = f2 - 0.4, fl = tier2 === 0 ? R3() < 0.45 ? 1 : 2 : R3.i(2, 2 + (R3() < 0.3)), H = fl * 0.2 + 0.04, roof = R3.pick(ROOFS), side = R3() < 0.5 ? 1 : -1;
    const bw = tier2 === 2 ? 0.62 : R3.r(0.5, 0.58), bd = R3.r(0.4, 0.46), x0 = -side * 0.1;
    g.box(x0, 0, hz, bw + 0.03, 0.03, bd + 0.03, "#9b958a");
    g.box(x0, 0.03, hz, bw, H - 0.03, bd, "#ffffff", { fx: F.WIN, t: 1, cw: 0.19, fh: 0.2 });
    const st = R3.i(0, 2);
    if (tier2 === 2 && R3() < 0.6) {
      g.box(x0, H, hz, bw + 0.04, 0.03, bd + 0.04, "#f5f3ee");
      g.box(x0 + side * 0.08, H + 0.03, hz - 0.04, bw * 0.55, 0.17, bd * 0.7, "#ffffff", { fx: F.GLASS, cw: 0.12, fh: 0.17 });
      g.box(x0 + side * 0.08, H + 0.2, hz - 0.04, bw * 0.55 + 0.07, 0.02, bd * 0.7 + 0.07, "#efece5");
    } else if (st === 0) g.gable(x0, H, hz, bw, R3.r(0.16, 0.22), bd, roof, { wall: "#fff" });
    else if (st === 1) g.hip(x0, H, hz, bw, R3.r(0.14, 0.19), bd, roof);
    else {
      g.gable(x0, H, hz, bw, 0.18, bd, roof, { wall: "#fff" });
      g.at(x0 + side * bw * 0.22, 0, hz + bd / 2 + 0.02, Math.PI / 2, () => {
        g.box(0, 0.03, 0, 0.14, H - 0.03, bw * 0.42, "#ffffff", { fx: F.WIN, t: 1, cw: 0.16 });
        g.gable(0, H, 0, 0.14, 0.13, bw * 0.42, roof, { wall: "#fff" });
      });
    }
    if (R3() < 0.65) g.box(x0 - side * bw * 0.28, H, hz - bd * 0.2, 0.06, 0.25, 0.06, "#9a5f4a", { fx: F.BRICK });
    door(g, x0 + side * 0.06, 0.03, hz + bd / 2 + 3e-3, 0.065, 0.13, R3.pick(["#7d3128", "#2f4b5d", "#5b3a28", "#31513d"]));
    g.box(x0 + side * 0.06, 0.165, hz + bd / 2 + 0.04, 0.15, 0.015, 0.09, "#f1eee6");
    g.flat(x0 + side * 0.06, 6e-3, f2 - 0.09, 0.07, 0.2, "#b9b2a4");
    const gx = side * (w / 2 - 0.13);
    g.box(gx, 0, hz - 0.02, 0.2, 0.16, 0.34, "#ffffff", { t: 1 });
    g.box(gx, 0.16, hz - 0.02, 0.23, 0.02, 0.37, roof);
    g.box(gx, 0.01, hz + 0.152, 0.15, 0.12, 0.01, "#dfe2e0", { fx: F.METAL });
    g.flat(gx, 6e-3, f2 - 0.12, 0.17, 0.24, "#a9a59b");
    if (R3() < 0.7) car(g, gx, f2 - 0.16, R3() < 0.5 ? 0 : Math.PI, R3.pick(CARC));
    g.tree(-side * (w / 2 - 0.1), f2 - 0.1, R3.r(0.8, 1.15));
    if (R3() < 0.6) hedge(g, x0 - side * 0.12, f2 - 0.03, 0.3, 0.04);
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
      g.at(side * -0.55, 0, 0, 0, () => {
        g.tree(0, hz, 1.6);
        g.tree(0.2, hz - 0.3, 1.2);
      });
    }
    return g;
  }
  function rowhouse(w, d, tier2, R3) {
    const g = new Geo();
    lot(g, w, d);
    const n = 3, uw = (w - 0.2) / n, roof = R3.pick(ROOFS);
    for (let i = 0; i < n; i++) {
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
      const t2 = y + H * 0.7;
      g.box(0, t2, 0, W2 * 0.7, H * 0.3, D * 0.66, "#ffffff", { fx: F.SLIT, t: 1, fh, cw: 0.13, top: "#7f7a72" });
      parapet(g, W2 * 0.72, D * 0.68, y + H, "#e9e2d2", 0, 0.05);
      roofStuff(g, R3, W2 * 0.6, D * 0.55, y + H, 2);
      g.cyl(W2 * 0.15, y + H, -D * 0.1, 0.085, 0.06, "#59483a", { n: 4 });
      g.cyl(W2 * 0.15, y + H + 0.06, -D * 0.1, 0.1, 0.17, "#8a6747", { n: 12 });
      g.cyl(W2 * 0.15, y + H + 0.23, -D * 0.1, 0.105, 0.06, "#5b5149", { n: 12, s: 0.05 });
    } else if (kind === "step") {
      let cw = W2 * 0.95, cd = D * 0.92, left = floors, yy = y;
      const parts2 = [0.42, 0.33, 0.25];
      parts2.forEach((p, i) => {
        const n = Math.max(1, i === 2 ? left : Math.round(floors * p));
        left -= n;
        g.box(0, yy, 0, cw, n * fh, cd, "#ffffff", { fx: i % 2 ? F.RIBBON : F.WIN, t: 1, fh, cw: 0.16, top: "#7f9460", tfx: F.GRASS });
        yy += n * fh;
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
      for (let i = 2; i < floors; i += 3) g.cyl(0, y + i * fh - 0.012, 0, r + 0.018, 0.03, "#f3f4f2", { n: 24 });
      g.cyl(0, y + H, 0, r * 0.78, 0.16, "#dfe3e2", { n: 24, fx: F.GLASS, cw: 0.1, fh: 0.16, top: "#59646a" });
      g.cyl(0, y + H + 0.16, 0, r * 0.85, 0.02, "#f3f4f2", { n: 24 });
      roofStuff(g, R3, r, r, y + H + 0.18, 2);
      if (floors > 12) antenna(g, 0, y + H + 0.18, 0, 0.6);
    } else if (kind === "taper") {
      const tw = W2 * 0.84, p = rnd(tw, D * 0.84, tw * 0.18, 3), n = 3;
      let s = 1, yy = y;
      for (let i = 0; i < n; i++) {
        const h = H / n, k = 1 - 0.1 * (i + 1) * 0.9;
        g.ext(p.map((q) => [q[0] * s, q[1] * s]), yy, h, "#a5bfca", { fx: F.GLASS, t: 1, fh, cw: 0.13, s: k, top: "#6d7578", smooth: 0 });
        s *= k;
        yy += h;
        g.ext(p.map((q) => [q[0] * s * 1.02, q[1] * s * 1.02]), yy - 0.03, 0.04, "#eef0ef");
      }
      g.ext(p.map((q) => [q[0] * s * 0.6, q[1] * s * 0.6]), yy, 0.35, "#c8d2d5", { s: 0.2 });
      antenna(g, 0, yy + 0.3, 0, 0.9);
    } else if (kind === "twin") {
      for (const s of [-1, 1]) {
        const hh = H * (s > 0 ? 1 : 0.8), n = Math.round(floors * (s > 0 ? 1 : 0.8));
        g.at(s * W2 * 0.25, 0, s * D * 0.08, 0, () => {
          g.box(0, y, 0, W2 * 0.38, n * fh, D * 0.6, "#9db8c6", { fx: F.GLASS, t: 1, fh, cw: 0.13, top: "#6d7578" });
          g.box(0, y, D * 0.3 + 0.01, 0.06, n * fh + 0.1, 0.03, "#eceeed");
          parapet(g, W2 * 0.38, D * 0.6, y + n * fh, "#e2e6e7", 0, 0.06);
          roofStuff(g, R3, W2 * 0.3, D * 0.5, y + n * fh, 2);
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
      const n = Math.max(2, Math.round(W2 / 0.42));
      g.box(0, 0, z, W2, H, D, "#ffffff", { fx: F.METAL, t: 1, cw: 0.3, fh: H });
      for (let i = 0; i < n; i++) {
        const a = -W2 / 2 + i * W2 / n, b = a + W2 / n, zz = z + D / 2, zb = z - D / 2, t = H + 0.17;
        g.quad([a, H, zz], [b, H, zz], [b, H, zz], [a, t, zz], "#cfd3d2");
        g.tri([a, H, zz], [b, H, zz], [a, t, zz], "#d6d8d5");
        g.tri([b, H, zb], [a, H, zb], [a, t, zb], "#d6d8d5");
        g.quad([b, H, zz], [b, H, zb], [a, t, zb], [a, t, zz], "#757b7c", F.METAL, 4, 1);
        g.quad([a, H, zb], [a, H, zz], [a, t, zz], [a, t, zb], "#a8c3cb", F.SHOP, 5, 1);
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
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI, b = (i + 1) / n * Math.PI;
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
      const n = 36;
      for (let i = 0; i < n; i++) {
        const a = -i / n * 6.2832, b = -(i + 1) / n * 6.2832, P3 = (t, r, y) => [Math.cos(t) * r * 1, y, Math.sin(t) * r * 0.84];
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
      const n = 7;
      let s = 1.75, y = 0;
      for (let i = 0; i < n; i++) {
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
  function carBody(g, col, o = {}) {
    const t = o.t, k = o.k || 1, w = o.w || 1, Y = (y) => y * k, P3 = { fx: F.PAINT, t }, b = o.back ?? 0;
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
        const n = 10, pr = [[0.01, -0.62], [0.05, -0.5], [0.085, -0.25], [0.09, 0.35], [0.07, 0.5], [0.015, 0.6]];
        for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < n; i++) {
          const a = i / n * 6.283, b = (i + 1) / n * 6.283, [r0, z0] = pr[j], [r1, z1] = pr[j + 1];
          g.quad(k(Math.cos(a) * r0, Math.sin(a) * r0, z0), k(Math.cos(b) * r0, Math.sin(b) * r0, z0), k(Math.cos(b) * r1, Math.sin(b) * r1, z1), k(Math.cos(a) * r1, Math.sin(a) * r1, z1), "#f5f6f4", 0, 1, 1, 0, 0, [[Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(a), Math.sin(a), 0]]);
        }
        for (const q of [1, -1]) {
          const t2 = (a, b, c, d, col) => {
            g.quad(a, b, c, d, col);
            g.quad(b, a, d, c, col);
          };
          t2(k(q * 0.05, -0.02, 0.18), k(q * 0.62, 0.03, -0.14), k(q * 0.62, 0.03, -0.22), k(q * 0.05, -0.02, -0.1), "#d9dddc");
          t2(k(q * 0.02, 0.03, -0.48), k(q * 0.22, 0.05, -0.58), k(q * 0.22, 0.05, -0.63), k(q * 0.02, 0.03, -0.6), "#d9dddc");
          g.box(q * 0.24 * s, -0.07 * s, 0.03 * s, 0.06 * s, 0.06 * s, 0.14 * s, "#3f7fae");
        }
        const t = (a, b, c, d, col) => {
          g.quad(a, b, c, d, col);
          g.quad(b, a, d, c, col);
        };
        t(k(0, 0.05, -0.4), k(0, 0.26, -0.58), k(0, 0.26, -0.66), k(0, 0.05, -0.6), "#3f7fae");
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
    ped(g) {
      const L = F.LEG;
      for (const s of [0, 1]) {
        const x = s ? 85e-4 : -85e-4;
        g.box(x, 4e-3, 0, 0.0135, 0.056, 0.016, "#39414c", { fx: L + s, fh: 9, cw: 9 });
        g.box(x, 0, 3e-3, 0.0135, 7e-3, 0.024, "#1b1d20", { fx: L + s, fh: 9, cw: 9 });
        g.box(s ? 0.0245 : -0.0245, 0.066, 0, 95e-4, 0.038, 0.012, "#ffffff", { t: 1, fx: L + 3 - s, fh: 9, cw: 9 });
        g.box(s ? 0.0245 : -0.0245, 0.056, 0, 85e-4, 0.011, 0.01, "#b98a66", { fx: L + 3 - s, fh: 9, cw: 9 });
      }
      g.side([[-95e-4, 0.057, 0.0165], [-0.0105, 0.08, 0.0185], [-9e-3, 0.105, 0.0195], [8e-3, 0.105, 0.0195], [0.011, 0.085, 0.0185], [95e-4, 0.057, 0.0165]], "#ffffff", { t: 1 });
      g.box(0, 0.104, 0, 0.01, 8e-3, 0.01, "#b98a66");
      g.side([[-0.01, 0.112, 85e-4], [-0.011, 0.128, 95e-4], [-4e-3, 0.134, 75e-4], [6e-3, 0.133, 8e-3], [0.0115, 0.124, 85e-4], [9e-3, 0.111, 65e-4]], "#b98a66");
      g.side([[-0.012, 0.115, 95e-4], [-0.0135, 0.129, 0.0105], [-5e-3, 0.138, 85e-4], [9e-3, 0.135, 9e-3], [9e-3, 0.13, 98e-4], [-4e-3, 0.127, 0.0105]], "#2c211a");
    },
    hero(g) {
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
      const c = "#c22f1c", P3 = { fx: F.PAINT }, D = "#1d2124", T = "#7c4a2a";
      g.side([[0.056, 0.0585, 0.0575], [0.112, 0.0505, 0.0555], [0.136, 0.038, 0.05], [0.1, 0.035, 0.05], [0.056, 0.045, 0.0575]], c, P3);
      for (const s of [-1, 1]) g.box(s * 0.017, 0.0555, 0.05, 7e-3, 15e-4, 0.05, "#f4f1e8");
      g.side([[0.026, 0.03, 0.0555], [0.026, 0.052, 0.0555], [0.034, 0.0605, 0.0555], [0.06, 0.0585, 0.0555], [0.06, 0.03, 0.0555]], D);
      g.box(0, 0.046, 0.0245, 0.108, 35e-4, 2e-3, T);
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
        g.box(s * 0.0545, 0.02, -0.02, 5e-3, 0.0395, 0.092, T);
        g.box(s * 0.0552, 0.0585, -0.022, 6e-3, 3e-3, 0.094, c, P3);
        g.box(s * 0.0515, 0.044, -4e-3, 3e-3, 3e-3, 0.022, D);
        g.side([[-0.04, 0.058, 2e-3], [-0.044, 0.092, 2e-3], [-0.034, 0.092, 2e-3], [-0.028, 0.058, 2e-3]], D, { x: s * 0.049 });
        g.box(s * 0.0655, 0.059, 0.034, 0.013, 0.01, 6e-3, c, P3);
        g.at(s * 0.0655, 0.0605, 0.0308, Math.PI, () => g.quad([-55e-4, 0, 0], [55e-4, 0, 0], [55e-4, 75e-4, 0], [-55e-4, 75e-4, 0], "#9fc0d0", F.CHROME));
        g.box(s * 0.024, 0.024, -0.028, 0.036, 0.014, 0.04, T);
        g.side([[-0.046, 0.034, 0.0165], [-0.058, 0.074, 0.0145], [-0.05, 0.076, 0.0145], [-0.038, 0.036, 0.0165]], T, { x: s * 0.024 });
        g.box(s * 0.024, 0.0765, -0.056, 0.016, 9e-3, 8e-3, T);
      }
      g.box(0, 0.0925, -0.022, 0.098, 3e-3, 0.052, "#d7d0c2");
      g.box(0, 0.0905, 45e-4, 0.098, 45e-4, 4e-3, c, P3);
      g.box(0, 0.0845, 6e-3, 0.024, 65e-4, 3e-3, D);
      g.at(0, 0.085, 42e-4, Math.PI, () => g.quad([-0.011, 0, 0], [0.011, 0, 0], [0.011, 55e-4, 0], [-0.011, 55e-4, 0], "#9fc0d0", F.CHROME));
      g.box(0, 0.014, -0.02, 0.11, 6e-3, 0.14, "#26292b");
      g.box(0, 0.03, -0.085, 0.1, 0.032, 0.03, T);
      g.side([[-0.1, 0.062, 0.05], [-0.14, 0.064, 0.05], [-0.14, 0.05, 0.05], [-0.1, 0.05, 0.05]], c, P3);
    },
    steer(g) {
      const n = 22, R3 = 0.0125, r = 13e-4;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832, b = (i + 1) / n * 6.2832;
        for (let j = 0; j < 5; j++) {
          const u = j / 5 * 6.2832, v = (j + 1) / 5 * 6.2832, Q4 = (t, k) => [Math.cos(t) * (R3 + Math.cos(k) * r), Math.sin(t) * (R3 + Math.cos(k) * r), Math.sin(k) * r];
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
      const n = 18;
      for (const z of [-0.1, 0.1]) for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A2 = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
        for (const [r, t, c, fx] of [[0.96, 0.03, "#f4f5f2", 0], [0.99, 0.012, "#ff7a5a", F.LAMP]]) {
          g.quad([A2[0] * r, A2[1] * r, z], [B[0] * r, B[1] * r, z], [B[0] * (r + t), B[1] * (r + t), z], [A2[0] * (r + t), A2[1] * (r + t), z], c, fx);
          g.quad([B[0] * r, B[1] * r, z], [A2[0] * r, A2[1] * r, z], [A2[0] * (r + t), A2[1] * (r + t), z], [B[0] * (r + t), B[1] * (r + t), z], c, fx);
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
      g.cyl(0, 0, 0, 9e-3, 0.42, "#3d4446", { n: 5 });
      g.box(0, 0.42, 0.06, 0.014, 0.012, 0.14, "#3d4446");
      g.box(0, 0.408, 0.115, 0.03, 0.012, 0.05, "#ffe2b0", { fx: F.LAMP, tfx: 0 });
    },
    signal(g) {
      g.cyl(0, 0, 0, 9e-3, 0.27, "#3d4446", { n: 5 });
      g.box(0, 0.27, 0, 0.035, 0.085, 0.035, "#22282a");
      g.box(0, 0.29, 0.012, 0.022, 0.045, 0.016, "#ffffff", { fx: F.LAMP, t: 1 });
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
  function model(id) {
    let m = made.get(id);
    if (m) return m;
    let g;
    if (id[0] === "S") {
      g = new Geo();
      M_[id.slice(2)](g);
    } else if (id[0] === "V") {
      g = new Geo();
      vehicle[id.slice(2)](g);
    } else {
      const [z, sz, t, v] = id.split("_"), [w, d] = sz.split("x").map(Number), tier2 = +t[1], vi = +v[1], R3 = rng(z.charCodeAt(0) * 971 + z.charCodeAt(1) * 131 + w * 17 + d * 37 + tier2 * 211 + vi * 1013);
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
    m = { id, geo: g.build(), h: g.top, smoke: g.smoke, rot: g.rot, tris: g.p.length / 9 };
    made.set(id, m);
    return m;
  }
  function treeGeo(kind) {
    const p = [], n = [], c = [], s = [], add = (geo, col, x, y, z, sx, sy, sz, sway, jit = 0) => {
      const q = geo.index ? geo.toNonIndexed() : geo, a = q.attributes.position, b = q.attributes.normal, k = lin(col), R3 = rng(9), J = /* @__PURE__ */ new Map();
      for (let i = 0; i < a.count; i++) {
        const key2 = a.getX(i).toFixed(2) + a.getY(i).toFixed(2) + a.getZ(i).toFixed(2);
        if (!J.has(key2)) J.set(key2, 1 + (R3() - 0.5) * jit);
        const m = J.get(key2);
        p.push(x + a.getX(i) * sx * m, y + a.getY(i) * sy * m, z + a.getZ(i) * sz * m);
        const nx = b.getX(i), ny = b.getY(i), nz = b.getZ(i);
        n.push(nx, ny, nz);
        const sh = 0.72 + 0.38 * clamp(a.getY(i) * 0.5 + 0.5, 0, 1);
        c.push(k[0] * sh, k[1] * sh, k[2] * sh);
        s.push(sway);
      }
    };
    const ico = new THREE.IcosahedronGeometry(1, 1), ic0 = new THREE.IcosahedronGeometry(1, 0), trunk = new THREE.CylinderGeometry(0.5, 0.8, 1, 5, 1, true);
    if (kind === "oak") {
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
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("aCol", new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute("aSway", new THREE.Float32BufferAttribute(s, 1));
    return g;
  }

  // src/pool.js
  var _m = new THREE.Matrix4();
  var _q = new THREE.Quaternion();
  var _p = new THREE.Vector3();
  var _s = new THREE.Vector3();
  var UP = new THREE.Vector3(0, 1, 0);
  var Pool = class {
    constructor(scene, geo, mat, cap = 8, shadow = true) {
      this.scene = scene;
      this.src = geo;
      this.mat = mat;
      this.n = 0;
      this.shadow = shadow;
      this.refs = [];
      this.make(cap);
    }
    make(cap) {
      const g = new THREE.BufferGeometry();
      for (const k in this.src.attributes) g.setAttribute(k, this.src.attributes[k]);
      const D = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), S2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      g.setAttribute("iData", D);
      g.setAttribute("iState", S2);
      const m = new THREE.InstancedMesh(g, this.mat, cap);
      m.frustumCulled = false;
      m.castShadow = this.shadow;
      m.receiveShadow = true;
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
      this.cap = cap;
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
        let r = 0, a = 0.5, t2 = 0;
        for (const f3 of l) {
          r += a * f3(x, y);
          t2 += a;
          a *= 0.55;
        }
        return r / t2;
      };
    };
    const f2 = [mk([4, 8, 16, 32], 1), mk([16, 32, 64], 91), mk([64, 128], 47), mk([8, 16, 32, 64, 128], 17)];
    for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) for (let c = 0; c < 4; c++) d[(y * S2 + x) * 4 + c] = f2[c](x, y) * 255;
    const t = new THREE.DataTexture(d, S2, S2);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  var tileTex = (f2 = THREE.LinearFilter) => {
    const t = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N);
    t.magFilter = t.minFilter = f2;
    t.needsUpdate = true;
    return t;
  };
  var U = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uLate: { value: 0 },
    uSnow: { value: 0 },
    uWet: { value: 0 },
    uOv: { value: 0 },
    uOvTex: { value: tileTex() },
    uZoneTex: { value: tileTex(THREE.NearestFilter) },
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
  var common = (
    /*glsl*/
    `
uniform float uTime,uNight,uLate,uSnow,uWet,uOv,uZoneA,uGrid,uCloud; uniform sampler2D uOvTex,uZoneTex,uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float cloudSh(vec2 p){float n=texture2D(uNoise,p*.0045+uTime*vec2(.0011,.0005)).r;return smoothstep(.5,.68,n)*uCloud;}
vec3 overlay(vec3 c,vec2 w,float k){ if(uOv<=0.)return c; vec4 o=texture2D(uOvTex,(w+${HALF.toFixed(1)})/${N.toFixed(1)}); float l=dot(c,vec3(.3,.55,.15)); vec3 b=mix(vec3(.36+l*.45),o.rgb*(.5+l*.6),o.a*k); return mix(c,b,uOv);}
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
c*=(.68+.34*n3.b+.34*n2.b)*(.62+.76*texture2D(uNoise,w*6.).b);
vec3 rock=mix(vec3(.23,.21,.19),vec3(.4,.37,.33),n2.a)*(.65+.6*n3.g);
c=mix(c,rock,smoothstep(.16,.34,sl+(n2.g-.5)*.16)); c=mix(c,rock,smoothstep(9.,14.,h+n2.r*4.)*.75);
c=mix(c,vec3(.85,.88,.93),smoothstep(14.5,17.5,h+n2.g*4.-sl*5.));
vec3 sand=vec3(.62,.52,.35)*(.82+.3*n3.b); c=mix(sand,c,smoothstep(.1,.34,h+(n2.r-.5)*.3)); c=mix(vec3(.12,.16,.13),c,smoothstep(-.9,.02,h));
float sn=uSnow*smoothstep(.2,.5,n3.b+.35-sl*1.5)*smoothstep(.0,.2,h); c=mix(c,vec3(.86,.89,.95),sn);
vec2 t=w+${HALF.toFixed(1)}; bool in_=t.x>0.&&t.y>0.&&t.x<${N}.&&t.y<${N}.;
if(in_){
  vec4 z=texture2D(uZoneTex,t/${N.toFixed(1)}); z.rgb=z.rgb*z.rgb*.8; vec2 f=abs(fract(t)-.5); vec2 fw=fwidth(t);
  float e=max(f.x,f.y); float bd=smoothstep(.42-fw.x,.42+fw.x,e);
  if(z.a>.2&&z.a<.95){ c=mix(c,z.rgb,(uZoneA*.62+.14)*(1.-bd*.5)); c=mix(c,z.rgb*1.3,uZoneA*smoothstep(.40,.43,e)*(1.-smoothstep(.46,.49,e))*.6);}
  float locked=step(.1,z.a)*step(z.a,.2); float lk=z.a<.05?1.:0.;
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.62,.68,.74),lk*(.28+.3*uGrid));
  float gl=smoothstep(.5-fw.x*1.4,.5,f.x)+smoothstep(.5-fw.y*1.4,.5,f.y); c=mix(c,c*1.6+.1,clamp(gl,0.,1.)*uGrid*.3*(1.-clamp(fw.x*5.,0.,1.))*(1.-lk));
  // border of districts you own
  vec2 a=t/32.; vec2 fa=abs(fract(a+.5)-.5)*32.; float own=1.-lk; 
  vec2 nb=vec2(fract(a.x)>.5?1.:-1.,fract(a.y)>.5?1.:-1.);
  float ox=texture2D(uZoneTex,(t+vec2(nb.x,0.))/${N.toFixed(1)}).a, oy=texture2D(uZoneTex,(t+vec2(0.,nb.y))/${N.toFixed(1)}).a;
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
vec2 uvd=(vWp.xz+${(HALF + 64).toFixed(1)})/${(N + 128).toFixed(1)}; float hgt=(uvd.x>0.&&uvd.y>0.&&uvd.x<1.&&uvd.y<1.)?texture2D(uDepth,uvd).r:-3.; float dp=clamp(-hgt,0.,3.);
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
    frame: () => frame,
    ghost: () => ghost,
    init: () => init,
    pick: () => pick,
    ray: () => ray,
    resize: () => resize,
    setHour: () => setHour,
    setOverlay: () => setOverlay,
    setQuality: () => setQuality,
    showTiles: () => showTiles,
    streetCam: () => streetCam,
    streetLook: () => streetLook,
    thumb: () => thumb,
    thumbStep: () => thumbStep,
    updateFar: () => updateFar,
    updateTerrain: () => updateTerrain,
    updateTrees: () => updateTrees,
    updateZones: () => updateZones
  });
  var R = { quality: "high", hour: 10, dayMode: "cycle", shake: 0, noAO: [] };
  var C = (a) => new THREE.Color(a);
  var KEYS = [[0, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75], [4.6, "#101a3c", "#37395a", "#8fa9e0", 0.7, 0.72], [5.8, "#45629a", "#eba581", "#ffa268", 1.3, 0.85], [7.2, "#5a90c8", "#f3d4ac", "#ffcb96", 2.6, 0.95], [10, "#5591cb", "#cfdfe6", "#fff0da", 3.2, 0.95], [15, "#5591cb", "#d2dfe4", "#ffeed4", 3.2, 0.95], [17.2, "#5482ba", "#f5cd9c", "#ffbe7c", 2.9, 0.95], [18.5, "#5570a8", "#f7b083", "#ff9a5e", 2.6, 1.05], [19.3, "#3a4880", "#d98580", "#e69a92", 1.3, 1], [20.3, "#18234a", "#54507a", "#95a6e0", 0.75, 0.8], [21.5, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75], [24, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75]].map((k) => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], k[5]]);
  function init(canvas) {
    const r = R.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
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
    R.roads = new RoadLayer(s, rm, w2);
    buildTerrain();
    buildWater();
    buildTrees();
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
  var Qn = G + 1;
  function buildTerrain() {
    const g = new THREE.BufferGeometry(), n = Qn * Qn, p = new Float32Array(n * 3), ix = new Uint32Array(G * G * 6);
    let k = 0;
    for (let j = 0; j < Qn; j++) for (let i = 0; i < Qn; i++) {
      const o = (j * Qn + i) * 3;
      p[o] = i - M - HALF;
      p[o + 2] = j - M - HALF;
    }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const a = j * Qn + i;
      ix[k++] = a;
      ix[k++] = a + Qn;
      ix[k++] = a + Qn + 1;
      ix[k++] = a;
      ix[k++] = a + Qn + 1;
      ix[k++] = a + 1;
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    R.terrain = new THREE.Mesh(g, R.gmat);
    R.terrain.receiveShadow = true;
    R.terrain.castShadow = true;
    R.terrain.frustumCulled = false;
    R.scene.add(R.terrain);
    const d = new THREE.DataTexture(new Uint16Array(n), Qn, Qn, THREE.RedFormat, THREE.HalfFloatType);
    d.magFilter = d.minFilter = THREE.LinearFilter;
    U.uDepth.value = d;
  }
  function updateTerrain() {
    const g = R.terrain.geometry, p = g.attributes.position.array, n = g.attributes.normal.array, H = W.H, d = U.uDepth.value.image.data;
    for (let j = 0; j < Qn; j++) for (let i = 0; i < Qn; i++) {
      const a = j * Qn + i, o = a * 3;
      p[o + 1] = H[a];
      const x = H[a - (i > 0 ? 1 : 0)] - H[a + (i < G ? 1 : 0)], z = H[a - (j > 0 ? Qn : 0)] - H[a + (j < G ? Qn : 0)], l = Math.hypot(x, 2, z);
      n[o] = x / l;
      n[o + 1] = 2 / l;
      n[o + 2] = z / l;
      d[a] = THREE.DataUtils.toHalfFloat(H[a]);
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    U.uDepth.value.needsUpdate = true;
  }
  function buildWater() {
    const m = R.water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), waterMaterial());
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    m.renderOrder = 1;
    R.scene.add(m);
  }
  var KINDS = ["oak", "pine", "birch"];
  function buildTrees() {
    R.trees = KINDS.map((k) => {
      const g = treeGeo(k), m = new THREE.InstancedMesh(g, R.tmat, 7e3);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      R.scene.add(m);
      return m;
    });
    R.far = ["far", "pine"].map((k) => {
      const m = new THREE.InstancedMesh(treeGeo(k), R.tmat, 6e3);
      m.frustumCulled = false;
      m.count = 0;
      m.receiveShadow = true;
      R.scene.add(m);
      return m;
    });
  }
  var put = (a, o, x, y, z, r, s, sy) => {
    const c = Math.cos(r) * s, q = Math.sin(r) * s;
    a[o] = c;
    a[o + 1] = 0;
    a[o + 2] = -q;
    a[o + 3] = 0;
    a[o + 4] = 0;
    a[o + 5] = sy;
    a[o + 6] = 0;
    a[o + 7] = 0;
    a[o + 8] = q;
    a[o + 9] = 0;
    a[o + 10] = c;
    a[o + 11] = 0;
    a[o + 12] = x;
    a[o + 13] = y;
    a[o + 14] = z;
    a[o + 15] = 1;
  };
  function updateTrees() {
    const cnt2 = [0, 0, 0], med = R.roads.median || [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y), t = W.tree[i];
      if (!t || W.road[i] || W.bid[i]) continue;
      for (let k = 0; k < t; k++) {
        const u = hash2(x, y, 31 + k * 7) * 0.8 + 0.1, v = hash2(x, y, 57 + k * 7) * 0.8 + 0.1, X = wx(x) + u, Z = wz(y) + v, h = ground(X, Z);
        if (h < 0.08) continue;
        const q = hash2(x >> 2, y >> 2, 5) * 0.6 + hash2(x, y, 91 + k) * 0.4, kind = h > 2.2 || q < 0.3 ? 1 : q < 0.8 ? 0 : 2, m = R.trees[kind];
        if (cnt2[kind] >= 7e3) continue;
        const s = 1.1 + hash2(x, y, 13 + k) * 0.9;
        put(m.instanceMatrix.array, cnt2[kind]++ * 16, X, h - 0.02, Z, q * 40, s, s * (0.9 + hash2(x, y, 17 + k) * 0.35));
      }
    }
    for (const a of med) for (const o of [-0.25, 0.25]) {
      if (cnt2[2] >= 7e3) break;
      put(R.trees[2].instanceMatrix.array, cnt2[2]++ * 16, a[0] + (a[3] ? o : 0), a[1], a[2] + (a[3] ? 0 : o), a[0] * 3, 0.62, 0.72);
    }
    R.trees.forEach((m, k) => {
      m.count = cnt2[k];
      m.instanceMatrix.needsUpdate = true;
    });
  }
  function updateFar() {
    const cnt2 = [0, 0];
    for (let j = -M; j < N + M; j++) for (let i = -M; i < N + M; i++) {
      if (i >= 0 && j >= 0 && i < N && j < N) continue;
      const r = hash2(i, j, 3);
      if (r > 0.34) continue;
      const X = i - HALF + hash2(i, j, 8), Z = j - HALF + hash2(i, j, 9), h = ground(X, Z);
      if (h < 0.2 || h > 13 || j >= 63 && j <= 65 && i < 0) continue;
      const k = h > 3 || hash2(i >> 3, j >> 3, 4) < 0.4 ? 1 : 0;
      if (cnt2[k] >= 6e3) continue;
      const s = 1.5 + hash2(i, j, 10) * 1.2;
      put(R.far[k].instanceMatrix.array, cnt2[k]++ * 16, X, h - 0.04, Z, r * 50, s, s * 1.15);
    }
    R.far.forEach((m, k) => {
      m.count = cnt2[k];
      m.instanceMatrix.needsUpdate = true;
    });
  }
  var ZC = [null, [0.36, 0.8, 0.34], [0.1, 0.55, 0.3], [0.3, 0.66, 0.98], [0.12, 0.36, 0.88], [0.98, 0.74, 0.14], [0.1, 0.78, 0.76]];
  function updateZones() {
    const d = U.uZoneTex.value.image.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y), o = i * 4, z = W.zone[i], own = owned(x, y);
      if (z && own) {
        const c = ZC[z];
        d[o] = c[0] * 255;
        d[o + 1] = c[1] * 255;
        d[o + 2] = c[2] * 255;
        d[o + 3] = 160;
      } else d[o + 3] = own ? 30 : 0;
    }
    U.uZoneTex.value.needsUpdate = true;
  }
  var ramp = (st, v) => {
    v = clamp(v, 0, 1) * (st.length - 1);
    const i = Math.min(st.length - 2, v | 0), t = v - i;
    return st[i].map((a, k) => lerp(a, st[i + 1][k], t));
  };
  var RAMP = { good: [[214, 60, 44], [236, 170, 60], [225, 218, 110], [92, 180, 90], [22, 130, 92]], bad: [[235, 240, 236], [246, 214, 120], [238, 130, 50], [190, 36, 48], [96, 12, 60]], cover: [[226, 232, 232], [150, 205, 225], [40, 130, 200], [14, 64, 150]] };
  function setOverlay(field, ramp_, alpha) {
    if (!field) {
      R.ovT = 0;
      return;
    }
    const d = U.uOvTex.value.image.data, st = RAMP[ramp_];
    for (let i = 0; i < N * N; i++) {
      const c = ramp(st, field[i]);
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
    const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), cl = R.ovT ? 0 : R.cloudy || 0;
    const mix = (k, out) => out.copy(a[k]).lerp(b[k], t);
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
    R.sun.intensity = lerp(a[4], b[4], t) * (1 - cl * 0.72);
    R.hemi.color.copy(U.uSky.value).lerp(U.uHor.value, 0.8);
    R.hemi.groundColor.copy(U.uHor.value).multiplyScalar(0.5);
    R.hemi.intensity = lerp(a[5], b[5], t) * (0.95 + cl * 0.3);
    R.scene.environmentIntensity = lerp(a[5], b[5], t) * 0.45;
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
    R.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.pr));
    R.sun.shadow.mapSize.set(o.sh, o.sh);
    R.sun.shadow.map?.dispose();
    R.sun.shadow.map = null;
    R.far.forEach((m) => m.visible = q !== "low");
    R.comp?.dispose?.();
    R.comp = null;
    if (o.post) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), c = R.comp = new THREE.EffectComposer(R.r, rt);
      c.addPass(new THREE.RenderPass(R.scene, R.cam));
      if (o.ao) {
        const a = R.ao = new THREE.GTAOPass(R.scene, R.cam, 4, 4);
        a.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: o.aoF ? 16 : 10, distanceFallOff: 1 });
        a.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
        a.blendIntensity = 0.95;
        if (R.street) a.updateGtaoMaterial({ radius: 0.13, thickness: 0.4 });
        hideForAO(a);
        c.addPass(a);
      }
      const cp = R.cockPass = new THREE.RenderPass(R.cs, R.ccam);
      cp.clear = false;
      cp.clearDepth = true;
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
  function resize() {
    const w = R.r.domElement.clientWidth || innerWidth, h = R.r.domElement.clientHeight || innerHeight;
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
    c.tdist = clamp(c.tdist, 4, 150);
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
  function cockpit(on) {
    R.cockOn = on;
    if (R.cockPass) R.cockPass.enabled = on;
  }
  function streetLook(on) {
    R.street = on;
    R.ao?.updateGtaoMaterial({ radius: on ? 0.13 : 0.55, thickness: on ? 0.4 : 1.2 });
    if (!on) {
      R.cam.rotation.order = "XYZ";
      R.sun.shadow.camera.right = 0;
      cockpit(false);
      R.beam.intensity = 0;
      resize();
    }
  }
  function frame(dt) {
    U.uTime.value += dt;
    U.uOv.value += ((R.ovT || 0) - U.uOv.value) * Math.min(1, dt * 8);
    if (U.uOv.value < 0.01 && !R.ovT) U.uOv.value = 0;
    U.uZoneA.value += ((R.zoneT || 0) - U.uZoneA.value) * Math.min(1, dt * 8);
    U.uGrid.value += ((R.gridT || 0) - U.uGrid.value) * Math.min(1, dt * 8);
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
  function ray(px2, py2) {
    const b = R.r.domElement.getBoundingClientRect();
    nd.set((px2 - b.left) / b.width * 2 - 1, -(py2 - b.top) / b.height * 2 + 1);
    rc.setFromCamera(nd, R.cam);
    return rc.ray;
  }
  function pick(px2, py2, topAt2) {
    const q = ray(px2, py2), o = q.origin, d = q.direction;
    let t = 0;
    const st = 0.18;
    if (d.y >= -0.01 && o.y > 25) return null;
    if (o.y > 24) t = (o.y - 24) / -d.y;
    for (let i = 0; i < 2600; i++, t += st * (t > 120 ? 2 : 1)) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, tx3 = Math.floor(x + HALF), ty = Math.floor(z + HALF), g = Math.max(0, ground(x, z));
      if (topAt2 && inMap(tx3, ty)) {
        const h = topAt2(idx(tx3, ty));
        if (h && y < h) return { x: tx3, y: ty, wx: x, wz: z, hit: 1 };
      }
      const rd = inMap(tx3, ty) && W.road[idx(tx3, ty)] ? Math.max(g, 0.42) : g;
      if (y <= rd) return { x: tx3, y: ty, wx: x, wz: z, in: inMap(tx3, ty) };
      if (t > 500) break;
    }
    return null;
  }
  function showTiles(list2) {
    if (!list2 || !list2.length) {
      R.cursor.visible = false;
      return;
    }
    const p = new Float32Array(list2.length * 18), c = new Float32Array(list2.length * 18);
    let k = 0;
    for (const [x, y, col] of list2) {
      const H = (a, b) => {
        const r = W.road[idx(clamp(a - 1, 0, N - 1), clamp(b - 1, 0, N - 1))] || W.road[idx(clamp(a, 0, N - 1), clamp(b, 0, N - 1))];
        return Math.max(0.05, r ? roadCorner(a, b) : corner(a, b)) + 0.045;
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
    const n = new THREE.BufferGeometry();
    n.setAttribute("position", new THREE.BufferAttribute(p, 3));
    n.setAttribute("color", new THREE.BufferAttribute(c, 3));
    R.cursor.geometry = n;
    R.cursor.visible = true;
  }
  var ghosts = /* @__PURE__ */ new Map();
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

  // src/sim.js
  var sim_exports = {};
  __export(sim_exports, {
    C: () => C2,
    LOANS: () => LOANS,
    OUT: () => OUT,
    afford: () => afford,
    areaPrice: () => areaPrice,
    areasAllowed: () => areasAllowed,
    at: () => at,
    avg: () => avg,
    canPlace: () => canPlace,
    capOf: () => capOf,
    date: () => date,
    dayTick: () => dayTick,
    def: () => def,
    dirty: () => dirty,
    ev: () => ev,
    f: () => f,
    fill: () => fill,
    fireTick: () => fireTick,
    fits: () => fits,
    frontage: () => frontage,
    ignite: () => ignite,
    loan: () => loan,
    modelId: () => modelId,
    monthly: () => monthly,
    pay: () => pay,
    place: () => place,
    prime: () => prime,
    radial: () => radial,
    removeB: () => removeB,
    reset: () => reset,
    roadCost: () => roadCost,
    roadOk: () => roadOk,
    roadSpread: () => roadSpread,
    roadTile: () => roadTile,
    route: () => route,
    score: () => score,
    setRoad: () => setRoad,
    tier: () => tier,
    traffic_: () => traffic_,
    unlocked: () => unlocked,
    windAt: () => windAt
  });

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
    airport: { c: "transit", n: "Airport", w: 7, d: 4, cost: 95e3, up: 1600, noise: [12, 0.8], tour: 900, lvl: 8, one: 1, t: "Planes, visitors and noise. Boosts shops and offices." },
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
    { k: "marks", n: "Landmarks" },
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

  // src/sim.js
  var F32 = () => new Float32Array(N * N);
  var C2 = {};
  var ev = {};
  var call = (k, ...a) => ev[k] && ev[k](...a);
  var FIELDS = ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park", "pol", "noise", "crime", "value", "traffic", "load"];
  var f = {};
  for (const k of FIELDS) f[k] = F32();
  var comp = new Int32Array(N * N);
  function reset(o = {}) {
    Object.assign(C2, { name: "New Brightwater", day: 0, money: 7e4, sandbox: false, hard: 1, b: /* @__PURE__ */ new Map(), nid: 1, pop: 0, jobs: 0, workers: 0, employed: 0, happy: 60, lvl: 1, edu: 0, tax: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, loans: [], dem: { R: 60, C: 20, I: 30, O: 0 }, util: { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, hist: [], inc: {}, month: {}, tour: 0, flow: 100, disasters: false, goal: 0, areas: 2, stats: { built: 0, fires: 0, best: 0 }, seed: 1 }, o);
    for (const k of FIELDS) f[k].fill(0);
    acc.fill(0);
    dirty.net = dirty.cov = dirty.lots = true;
    R2 = rng(C2.seed + 5);
    bal = {};
    warned = {};
  }
  var R2 = rng(1);
  var bal = {};
  var warned = {};
  var dirty = { net: true, cov: true, lots: true };
  var at = (x, y) => inMap(x, y) ? C2.b.get(W.bid[idx(x, y)]) : void 0;
  var def = (b) => b.s ? S[b.s] : ZONES[b.z];
  var date = (d = C2.day + 90) => ({ y: 1 + Math.floor(d / 360), m: Math.floor(d / 30) % 12, d: d % 30 + 1 });
  var afford = (n) => C2.sandbox || C2.money >= n;
  function pay(n, why = "Building") {
    if (!C2.sandbox) C2.money -= n;
    C2.month[why] = (C2.month[why] || 0) - n;
  }
  var earn = (n, why) => {
    if (!C2.sandbox || n > 0) C2.money += n;
    C2.month[why] = (C2.month[why] || 0) + n;
  };
  var CAPR = { R1: 5, R2: 30, C1: 6, C2: 24, IN: 11, OF: 28 };
  function capOf(b) {
    if (b.s) return S[b.s].home || 0;
    const k = ZONES[b.z].k, a = b.w * b.d;
    return Math.round(CAPR[k] * (k === "R1" ? 1 + (a - 1) * 0.5 : a ** 1.04) * (1 + (b.lv - 1) * (k === "R1" ? 0.16 : 0.34)));
  }
  var tier = (lv) => lv < 3 ? 0 : lv < 5 ? 1 : 2;
  var modelId = (b) => b.s ? "S_" + b.s : `${ZONES[b.z].k}_${b.w > b.d && 0 ? 0 : b.fw}x${b.fd}_t${tier(b.lv)}_v${b.v}`;
  var fits = (x, y, w, d) => {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (!owned(i, j)) return "You do not own this land yet";
      const k = idx(i, j);
      if (W.water[k]) return "That is water";
      if (!W.build[k]) return "Too steep to build";
      if (W.road[k]) return "A road is in the way";
      if (W.bid[k]) return "Something is already here";
    }
    return "";
  };
  function frontage(x, y, w, d) {
    let best = -1, bs = 0;
    for (let k = 0; k < 4; k++) {
      let n = 0;
      const L = k % 2 ? d : w;
      for (let i = 0; i < L; i++) {
        const a = k === 0 ? [x + i, y + d] : k === 1 ? [x + w, y + i] : k === 2 ? [x + i, y - 1] : [x - 1, y + i];
        if (inMap(...a)) {
          const r = W.road[idx(...a)];
          if (r && r < 3) n += 1 + r * 0.1;
        }
      }
      if (n / L > bs) {
        bs = n / L;
        best = k;
      }
    }
    return best;
  }
  function canPlace(s, x, y, rot) {
    const c = S[s], [w, d] = rot % 2 ? [c.d, c.w] : [c.w, c.d];
    const e = fits(x, y, w, d);
    if (e) return e;
    if (c.one && [...C2.b.values()].some((b) => b.s === s)) return "You can only build one";
    if (c.shore && !nearWater(x, y, w, d)) return "Must touch a shore";
    if (frontage(x, y, w, d) < 0) return "Must touch a street or avenue";
    if (!afford(c.cost)) return "Not enough money";
    return "";
  }
  function put2(b) {
    b.id = C2.nid++;
    b.seed = hash2(b.x, b.y, b.id);
    b.h = lotHeight(b.x, b.y, b.w, b.d);
    b.trash = 0;
    b.hap = 60;
    b.bad = 0;
    b.fire = 0;
    b.prob = "";
    for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) {
      const k = idx(i, j);
      W.bid[k] = b.id;
      W.tree[k] = 0;
      W.burnt[k] = 0;
    }
    C2.b.set(b.id, b);
    W.ver.tree++;
    dirty.net = dirty.lots = true;
    if (b.s) dirty.cov = true;
    call("added", b);
    return b;
  }
  function place(s, x, y, rot, free) {
    const c = S[s], [w, d] = rot % 2 ? [c.d, c.w] : [c.w, c.d];
    if (!free) pay(c.cost, "Construction");
    C2.stats.built++;
    return put2({ s, x, y, w, d, fw: c.w, fd: c.d, rot, lv: 1, v: 0, pop: 0, job: 0, bt: free ? 1 : 0, pw: 1, wa: 1 });
  }
  function grow(z, x, y, w, d, rot, lv = 1) {
    const k = ZONES[z].k, odd = rot % 2;
    return put2({ z, x, y, w, d, fw: odd ? d : w, fd: odd ? w : d, rot, lv, v: R2.i(0, k === "R1" ? 5 : 2), pop: 0, job: 0, bt: 0, pw: 1, wa: 1 });
  }
  function removeB(b, burn) {
    for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) {
      W.bid[idx(i, j)] = 0;
      if (burn) W.burnt[idx(i, j)] = 1;
    }
    C2.b.delete(b.id);
    dirty.net = dirty.lots = true;
    if (b.s) dirty.cov = true;
    call("removed", b, burn);
  }
  function roadOk(x, y, t) {
    const i = idx(x, y);
    if (!owned(x, y)) return "You do not own this land yet";
    if (W.bid[i]) return "A building is in the way";
    if (W.hwy[i]) return "The regional highway stays";
    if (W.road[i] === t) return "same";
    const a = corner(x, y), b = corner(x + 1, y), c = corner(x, y + 1), d = corner(x + 1, y + 1);
    if (!W.water[i] && Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.1) return "Too steep for a road";
    return "";
  }
  var roadCost = (x, y, t) => {
    const i = idx(x, y), base2 = ROADS[t].cost * (W.water[i] ? 5 : 1);
    return W.road[i] ? Math.max(0, base2 - ROADS[W.road[i]].cost * 0.5) : base2;
  };
  function setRoad(x, y, t) {
    const i = idx(x, y);
    W.road[i] = t;
    if (t) {
      W.zone[i] = 0;
      W.tree[i] = 0;
    }
    dirty.net = dirty.cov = dirty.lots = true;
    W.ver.road++;
    W.ver.zone++;
    W.ver.tree++;
  }
  function network() {
    comp.fill(0);
    let n = 0;
    const st = [];
    for (let i = 0; i < N * N; i++) {
      if (!W.road[i] || comp[i]) continue;
      comp[i] = ++n;
      st.push(i);
      while (st.length) {
        const c = st.pop(), x = c % N, y = c / N | 0;
        for (let k = 0; k < 4; k++) {
          const a = x + DX[k], b = y + DY[k];
          if (inMap(a, b)) {
            const j = idx(a, b);
            if (W.road[j] && !comp[j]) {
              comp[j] = n;
              st.push(j);
            }
          }
        }
      }
    }
    for (const b of C2.b.values()) {
      const r = roadTile(b);
      b.net = r < 0 ? 0 : comp[r];
      b.rt = r;
    }
    dirty.net = false;
  }
  function roadTile(b) {
    const t = [];
    for (let i = 0; i < b.w; i++) t.push([b.x + i, b.y + b.d], [b.x + i, b.y - 1]);
    for (let i = 0; i < b.d; i++) t.push([b.x + b.w, b.y + i], [b.x - 1, b.y + i]);
    let any = -1;
    const fr = [[b.x + (b.w >> 1), b.y + b.d], [b.x + b.w, b.y + (b.d >> 1)], [b.x + (b.w >> 1), b.y - 1], [b.x - 1, b.y + (b.d >> 1)]][b.rot || 0];
    for (const [x, y] of [fr, ...t]) if (inMap(x, y)) {
      const i = idx(x, y), r = W.road[i];
      if (r && r < 3) return i;
    }
    return any;
  }
  var dist = F32();
  var heap = [];
  function roadSpread(out, src, range, str) {
    dist.fill(1e9);
    let q = [];
    for (const s of src) if (s >= 0) {
      dist[s] = 0;
      q.push(s);
    }
    while (q.length) {
      const nx = [];
      for (const c of q) {
        const x = c % N, y = c / N | 0, d0 = dist[c];
        for (let k = 0; k < 4; k++) {
          const a = x + DX[k], b = y + DY[k];
          if (!inMap(a, b)) continue;
          const j = idx(a, b), r = W.road[j];
          if (!r) continue;
          const d = d0 + (r === 1 ? 1 : r === 2 ? 0.72 : 0.5);
          if (d < dist[j] - 1e-4 && d < range) {
            dist[j] = d;
            nx.push(j);
          }
        }
      }
      q = nx;
    }
    for (let i = 0; i < N * N; i++) if (dist[i] < range) {
      const v = str * (1 - (dist[i] / range) ** 2.2);
      const x = i % N, y = i / N | 0;
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
        const m = Math.max(Math.abs(a), Math.abs(b)), X = x + a, Y = y + b;
        if (inMap(X, Y)) {
          const j = idx(X, Y), w = v * (1 - m * 0.05);
          if (w > out[j]) out[j] = w;
        }
      }
    }
  }
  function radial(out, cx, cy, r, v, add = true) {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (d < 1) {
        const i = idx(x, y), k = v * (1 - d * d);
        out[i] = add ? Math.min(1, out[i] + k) : Math.max(out[i], k);
      }
    }
  }
  var live = (b) => b.bt >= 1 && !b.ab && !b.fire;
  function coverage() {
    for (const k of ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park"]) f[k].fill(0);
    const by = {};
    for (const b of C2.b.values()) if (b.s && live(b)) {
      const c = S[b.s], fund = (C2.fund[c.c] ?? 100) / 100, ok = b.pw && b.wa ? 1 : 0.35;
      if (c.cov) {
        const k = b.s;
        (by[k] ||= { c, fund, src: [] }).src.push([b.rt ?? roadTile(b), ok]);
      }
      if (c.park) radial(f.park, b.x + b.w / 2, b.y + b.d / 2, c.park[0], c.park[1] * Math.min(1.2, 0.4 + 0.6 * fund));
    }
    for (const k in by) {
      const { c, fund, src } = by[k];
      for (const ok of [1, 0.35]) {
        const s = src.filter((q) => q[1] === ok).map((q) => q[0]);
        if (s.length) roadSpread(f[c.cov[0]], s, c.cov[1] * Math.sqrt(fund), c.cov[2] * ok * Math.min(1, 0.35 + 0.65 * fund));
      }
    }
    dirty.cov = false;
    call("cover");
  }
  var tmpA = F32();
  var tmpB = F32();
  function environment() {
    const pol = tmpA.fill(0), noi = tmpB.fill(0);
    const clean = C2.pol.green ? 0.65 : 1;
    for (const b of C2.b.values()) {
      if (!live(b)) continue;
      const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
      if (b.s) {
        const c = S[b.s];
        if (c.pol) radial(pol, cx, cy, c.pol[0], c.pol[1]);
        if (c.noise) radial(noi, cx, cy, c.noise[0], c.noise[1]);
      } else if (b.z === 5) {
        const t = tier(b.lv);
        radial(pol, cx, cy, 3 + b.w, [0.42, 0.24, 0.05][t] * clean * Math.sqrt(b.w * b.d) / 2);
        radial(noi, cx, cy, 4, [0.35, 0.25, 0.12][t]);
      } else if (b.z === 4) radial(noi, cx, cy, 3.5, 0.16 + (C2.pol.shops ? 0.08 : 0));
      else if (b.z === 3) radial(noi, cx, cy, 2.5, 0.07);
    }
    for (let i = 0; i < N * N; i++) if (W.road[i]) {
      const c = f.load[i] / ROADS[W.road[i]].cap;
      f.traffic[i] = lerp(f.traffic[i], clamp(c / 1.25, 0, 1), 0.5);
      if (f.load[i] > 60) radial(noi, i % N + 0.5, (i / N | 0) + 0.5, 2.6, clamp(f.load[i] / 5200, 0, 0.3) * 0.35);
    } else {
      f.traffic[i] = 0;
      f.load[i] = 0;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      let p = pol[i];
      if (W.tree[i]) p *= 1 - 0.12 * W.tree[i];
      f.pol[i] = lerp(f.pol[i], p, 0.4);
      f.noise[i] = lerp(f.noise[i], noi[i], 0.5);
    }
  }
  var wet = F32();
  var wetV = -1;
  function value() {
    if (wetV !== W.ver.terrain) {
      wetV = W.ver.terrain;
      wet.fill(0);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (W.water[idx(x, y)]) {
        let edge = false;
        for (let k = 0; k < 4; k++) {
          const a = x + DX[k], b = y + DY[k];
          if (inMap(a, b) && !W.water[idx(a, b)]) edge = true;
        }
        if (edge) radial(wet, x + 0.5, y + 0.5, 8, 0.9, false);
      }
    }
    const dens = tmpA.fill(0);
    for (const b of C2.b.values()) if (live(b) && !b.s) {
      const p = b.pop + b.job;
      radial(dens, b.x + b.w / 2, b.y + b.d / 2, 5, clamp(p / 600, 0, 0.3));
    }
    const watch = C2.pol.watch ? 0.7 : 1, idle = clamp(1 - C2.employed / Math.max(1, C2.workers), 0, 0.5);
    for (let i = 0; i < N * N; i++) {
      const sv = (f.police[i] + f.health[i] + f.edu1[i] + f.edu2[i] * 0.7 + f.edu3[i] * 0.6 + f.transit[i] * 0.6 + f.fire[i] * 0.5) / 5.4;
      f.crime[i] = lerp(f.crime[i], clamp((dens[i] * 0.75 + 0.1 * (dens[i] > 0 ? 1 : 0) + idle * 0.4 * (dens[i] > 0.05 ? 1 : 0)) * (1 - f.police[i] * 0.92) * watch, 0, 1), 0.4);
      f.value[i] = lerp(f.value[i], clamp(0.24 + f.park[i] * 0.34 + wet[i] * 0.14 + sv * 0.42 + dens[i] * 0.16 + (W.tree[i] ? 0.03 : 0) - f.pol[i] * 0.55 - f.noise[i] * 0.2 - f.crime[i] * 0.25, 0, 1), 0.4);
    }
  }
  var avg = (b, k) => {
    const a = f[k];
    let s = 0;
    for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) s += a[idx(i, j)];
    return s / (b.w * b.d);
  };
  function utilities() {
    const net = {};
    const U2 = { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, G4 = (n) => net[n] ||= { p: 0, w: 0, s: 0 };
    for (const b of C2.b.values()) if (b.s && live(b) && b.net) {
      const c = S[b.s], g = G4(b.net), fund = 1;
      if (c.power) {
        const p = c.power * (c.windy ? windAt(b) : 1) * fund;
        g.p += p;
        U2.pw[1] += p;
        b.out = p;
      }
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
    const pooled = C2.pw === void 0;
    let chg = false;
    for (const b of C2.b.values()) {
      const people = b.pop + b.job * 0.6, a = b.w * b.d, c = b.s && S[b.s];
      b.np = c ? c.power ? 0 : c.park ? a * 0.15 : a * 0.7 : a * 0.12 + people * (b.z === 5 ? 0.075 : 0.022);
      b.nw = c ? c.water || c.power ? 0 : a * 2 : people * 0.34 + a * 0.5;
      b.nt = c ? a * 0.4 : people * 0.085 * (C2.pol.recycle ? 0.75 : 1);
      if (b.ab || b.bt < 1) continue;
      U2.pw[0] += b.np;
      U2.wa[0] += b.nw;
      U2.se[0] += b.nw * 0.9;
      U2.tr[0] += b.nt;
      const g = b.net ? G4(b.net) : null;
      let pw = 0, wa = 0;
      if (g) {
        if (g.p >= b.np || !b.np) {
          g.p -= b.np;
          pw = 1;
        }
        if (g.w >= b.nw || !b.nw) {
          g.w -= b.nw;
          wa = 1;
        }
      }
      if (pw !== b.pw || wa !== b.wa) {
        b.pw = pw;
        b.wa = wa;
        chg = true;
        if (b.s) dirty.cov = true;
        call("changed", b);
      }
    }
    C2.util = U2;
    C2.sew = U2.se[1] ? clamp(U2.se[0] / U2.se[1], 0, 3) : U2.se[0] > 40 ? 3 : 0;
  }
  var windAt = (b) => clamp(0.55 + corner(b.x, b.y) * 0.16 + (nearWater(b.x, b.y, b.w, b.d, 4) ? 0.3 : 0), 0.5, 1.5);
  var lots = [null, [], [], [], [], [], []];
  function scanLots() {
    lots = [null, [], [], [], [], [], []];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y), z = W.zone[i];
      if (!z || W.bid[i] || !W.build[i] || W.water[i] || W.road[i]) continue;
      for (let k = 0; k < 4; k++) {
        const a = x + DX[k], b = y + DY[k];
        if (inMap(a, b)) {
          const r = W.road[idx(a, b)];
          if (r && r < 3) {
            lots[z].push(i);
            break;
          }
        }
      }
    }
    dirty.lots = false;
  }
  var SIZES = { R1: [[1, 1, 5], [1, 2, 6], [2, 2, 1.6]], R2: [[3, 3, 2], [2, 2, 5], [1, 2, 2], [1, 1, 0.6]], C1: [[2, 2, 3], [1, 2, 4], [1, 1, 3]], C2: [[3, 3, 3], [2, 2, 5], [1, 2, 1.5], [1, 1, 0.6]], IN: [[3, 3, 5], [2, 2, 5], [2, 3, 3]], OF: [[3, 3, 3], [2, 2, 5], [1, 2, 1.5], [1, 1, 0.6]] };
  var okLot = (x, y, w, d, z) => {
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (!inMap(i, j)) return false;
      const k = idx(i, j);
      if (W.zone[k] !== z || W.bid[k] || W.road[k] || !W.build[k] || W.water[k]) return false;
    }
    return true;
  };
  function tryGrow(z) {
    const L = lots[z];
    if (!L.length) return false;
    const i = L[R2() * L.length | 0], x = i % N, y = i / N | 0;
    if (W.bid[i] || W.zone[i] !== z) return false;
    const key2 = ZONES[z].k;
    const dirs = [0, 1, 2, 3].filter((k2) => {
      const a = x + DX[k2], b = y + DY[k2];
      if (!inMap(a, b)) return false;
      const r = W.road[idx(a, b)];
      return r && r < 3;
    });
    if (!dirs.length) return false;
    const k = R2.pick(dirs), opts = SIZES[key2].map((s) => [s, s[2] * (0.3 + R2())]).sort((a, b) => b[1] - a[1]);
    for (const [[w, d]] of opts) {
      const sh = R2.i(0, w - 1);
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
        let fr = 0;
        for (let t = 0; t < w; t++) {
          const a = k === 0 ? [X + t, Y + D] : k === 2 ? [X + t, Y - 1] : k === 1 ? [X + WW, Y + t] : [X - 1, Y + t];
          if (inMap(...a) && W.road[idx(...a)] && W.road[idx(...a)] < 3) fr++;
        }
        if (fr < w) continue;
        grow(z, X, Y, WW, D, k);
        return true;
      }
    }
    if (key2 === "IN" && okLot(x, y, 1, 1, z)) return false;
    return false;
  }
  var acc = F32();
  var gS = F32();
  var from = new Int32Array(N * N);
  var seen = new Int32Array(N * N);
  var stamp = 0;
  var nAcc = 0;
  function route(a, b, jam = true) {
    if (a < 0 || b < 0 || a === b) return null;
    stamp++;
    const bx = b % N, by = b / N | 0;
    heap.length = 0;
    gS[a] = 0;
    seen[a] = stamp;
    from[a] = -1;
    push(a, 0);
    let it = 0;
    while (heap.length && it++ < 9e3) {
      const c = pop();
      if (c === b) {
        const p = [];
        let q = b;
        while (q >= 0) {
          p.push(q);
          q = from[q];
        }
        return p.reverse();
      }
      const x = c % N, y = c / N | 0, g = gS[c];
      for (let k = 0; k < 4; k++) {
        const X = x + DX[k], Y = y + DY[k];
        if (!inMap(X, Y)) continue;
        const j = idx(X, Y), r = W.road[j];
        if (!r) continue;
        const ng = g + (1 + (jam ? 2.6 * f.traffic[j] ** 2 : 0)) / ROADS[r].sp;
        if (seen[j] !== stamp || ng < gS[j]) {
          seen[j] = stamp;
          gS[j] = ng;
          from[j] = c;
          push(j, ng + (Math.abs(X - bx) + Math.abs(Y - by)) / 2.6);
        }
      }
    }
    return null;
  }
  var hk = [];
  function push(v, k) {
    let i = heap.length;
    heap.push(v);
    hk[i] = k;
    while (i) {
      const p = i - 1 >> 1;
      if (hk[p] <= k) break;
      heap[i] = heap[p];
      hk[i] = hk[p];
      i = p;
    }
    heap[i] = v;
    hk[i] = k;
  }
  function pop() {
    const t = heap[0], v = heap.pop(), n = heap.length, k = hk[n];
    if (n) {
      let i = 0;
      for (; ; ) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= k) break;
        heap[i] = heap[c];
        hk[i] = hk[c];
        i = c;
      }
      heap[i] = v;
      hk[i] = k;
    }
    return t;
  }
  var homes = [];
  var works = [];
  var shops = [];
  var inds = [];
  var wpick = (L, key2) => {
    if (!L.length) return null;
    let best = null;
    for (let i = 0; i < 2; i++) {
      const b = L[R2() * L.length | 0];
      if (!best || b[key2] > best[key2] && R2() < 0.7) best = b;
    }
    return best;
  };
  var OUT = idx(0, 64);
  function traffic_() {
    traffic();
  }
  function traffic() {
    const n = C2.fast ? 4 : 14;
    for (let q = 0; q < n; q++) {
      let a, b, kind = "car", p = R2();
      if (p < 0.5) {
        a = wpick(homes, "pop");
        b = wpick(works, "job");
      } else if (p < 0.78) {
        a = wpick(homes, "pop");
        b = wpick(shops, "job");
      } else if (p < 0.9) {
        a = wpick(inds, "job");
        b = R2() < 0.5 ? wpick(shops, "job") : { rt: OUT };
        kind = "truck";
      } else {
        a = { rt: OUT };
        b = wpick(R2() < 0.5 ? shops : works, "job");
      }
      if (!a || !b) continue;
      if (a.rt !== OUT && b.rt !== OUT && R2() < 0.5) {
        const b2 = p < 0.5 ? wpick(works, "job") : wpick(shops, "job");
        if (b2 && Math.hypot(b2.x - a.x, b2.y - a.y) < Math.hypot(b.x - a.x, b.y - a.y)) b = b2;
      }
      nAcc++;
      if (a.x !== void 0 && kind === "car" && R2() < avg(a, "transit") * (C2.pol.transit ? 0.6 : 0.45)) continue;
      const r = route(a.rt ?? -1, b.rt ?? -1);
      if (!r) continue;
      for (const t of r) acc[t] += 1;
      call("path", r, kind, a, b);
    }
    if (nAcc >= 168) {
      const trips = C2.pop * 0.42 + C2.jobs * 0.25 + C2.tour * 0.4, k = trips / nAcc * 1.3;
      let tot = 0, bad = 0;
      for (let i = 0; i < N * N; i++) if (W.road[i]) {
        f.load[i] = lerp(f.load[i], acc[i] * k, 0.4);
        const c = f.load[i] / ROADS[W.road[i]].cap;
        if (f.load[i] > 5) {
          tot += f.load[i];
          bad += f.load[i] * clamp(c - 0.65, 0, 1);
        }
        acc[i] = 0;
      }
      C2.flow = Math.round(100 * (1 - (tot ? bad / tot : 0)));
      nAcc = 0;
    }
  }
  function dayTick() {
    C2.day++;
    const d = C2.day;
    if (dirty.net) network();
    if (dirty.cov) coverage();
    if (dirty.lots) scanLots();
    if (d % 2 === 0) utilities();
    if (d % 5 === 1) environment();
    if (d % 5 === 3) value();
    let pop2 = 0, hap = 0, jobs = { C: 0, I: 0, O: 0 }, cap = 0, hc = { health: 0, edu1: 0, edu2: 0, edu3: 0 };
    homes = [];
    works = [];
    shops = [];
    inds = [];
    let tour = 0, trashOver = C2.util.tr[1] < C2.util.tr[0] ? 1 - C2.util.tr[1] / C2.util.tr[0] : 0;
    for (const b of C2.b.values()) if (b.s && live(b)) {
      const c = S[b.s];
      if (c.cap) hc[c.cov[0]] += c.cap * (C2.fund[c.c] || 100) / 100;
      if (c.tour) tour += c.tour;
    }
    C2.tour = tour;
    const capf = (k) => hc[k] ? clamp(hc[k] / Math.max(1, C2.pop * (k === "health" ? 0.9 : k === "edu1" ? 0.55 : k === "edu2" ? 0.5 : 0.6)), 0, 1) : 0;
    C2.capf = { health: capf("health"), edu1: capf("edu1"), edu2: capf("edu2"), edu3: capf("edu3") };
    const unemp = C2.workers ? clamp(1 - C2.employed / C2.workers, 0, 1) : 0, emp = C2.jobs ? clamp(C2.workers / C2.jobs, 0, 1) : 0;
    let eduSum = 0, worst = {};
    for (const b of C2.b.values()) {
      if (b.fire) continue;
      if (b.bt < 1) {
        b.bt = Math.min(1, b.bt + (b.s ? 0.2 : 0.12 + 0.25 / (b.w * b.d)));
        if (b.bt >= 1) {
          call("changed", b);
          dirty.cov ||= !!b.s;
        } else continue;
      }
      if (b.s && !S[b.s].home) continue;
      const cp = capOf(b);
      if (b.ab) {
        if (R2() < 0.012) {
          removeB(b);
        }
        continue;
      }
      if ((d + b.id) % 4 === 0) {
        const gr = clamp((C2.pop - 90) / 260, 0, 1), t = {};
        const util = (b.pw ? 0 : -34) + (b.wa ? 0 : -34) + (b.net ? 0 : -30), sew = C2.sew > 1.02 ? -Math.min(16, (C2.sew - 1) * 26) * gr : 0;
        b.trash = clamp(b.trash + (trashOver * gr > 0.02 ? trashOver * gr * 4 : -8), 0, 40);
        const cs = (k) => avg(b, k) * (C2.capf[k] ?? 1);
        let h;
        if (b.z <= 2 || b.s) {
          const big = C2.pop > 350 ? 1 : C2.pop / 350;
          t.Parks = avg(b, "park") * 16;
          t.Health = cs("health") * 15 - 5 * big;
          t.Schools = cs("edu1") * 9 + cs("edu2") * 5 + cs("edu3") * 4 - 4 * big;
          t.Police = -avg(b, "crime") * 34;
          t["Fire cover"] = avg(b, "fire") * 6 - 3 * big;
          t.Transit = avg(b, "transit") * 6;
          t.Pollution = -avg(b, "pol") * 52;
          t.Noise = -avg(b, "noise") * 20;
          t.Garbage = -b.trash * 0.5;
          t.Sewage = sew;
          t.Utilities = util;
          t.Taxes = (9 - C2.tax.R) * 2.4;
          t.Jobs = -unemp * 34 + (unemp < 0.06 ? 4 : 0);
          t.Traffic = (C2.flow - 86) * 0.22;
          h = 52;
          for (const k in t) h += t[k];
        } else {
          const tx3 = { C: C2.tax.C, I: C2.tax.I, O: C2.tax.O }[b.z <= 4 ? "C" : b.z === 5 ? "I" : "O"];
          t.Taxes = (9 - tx3) * 2.6;
          t.Utilities = util;
          t.Workers = (emp - 0.75) * 50;
          t.Traffic = (C2.flow - 84) * 0.3;
          t.Garbage = -b.trash * 0.4;
          t.Crime = -avg(b, "crime") * 26;
          t["Fire cover"] = avg(b, "fire") * 7 - 2;
          if (b.z <= 4) {
            t.Location = avg(b, "value") * 22 - 5;
            t.Visitors = Math.min(10, C2.tour / 90);
            t.Noise = 0;
          } else if (b.z === 5) t.Skills = C2.edu * 14;
          else {
            t.Skills = C2.edu * 26 - 8;
            t.Location = avg(b, "value") * 18 - 5;
          }
          t.Sewage = sew;
          h = 56;
          for (const k in t) h += t[k];
        }
        b.hap = lerp(b.hap, clamp(h + (C2.hBonus || 0), 0, 100), 0.5);
        b.t = t;
        b.val = avg(b, "value");
        if (util < 0 || b.hap < 16) b.bad += 1;
        else b.bad = Math.max(0, b.bad - 2);
        const pr = !b.net ? "road" : !b.pw ? "power" : !b.wa ? "water" : b.trash > 22 ? "trash" : sew < -8 && b.id % 4 === 0 ? "sewage" : b.z > 2 && emp < 0.55 && b.id % 3 === 0 ? "workers" : b.hap < 24 ? "sad" : "";
        if (pr !== b.prob) {
          b.prob = pr;
          call("changed", b);
        }
        if (pr) worst[pr] = (worst[pr] || 0) + 1;
        if (b.bad > 22 && d > 60) {
          b.ab = 1;
          b.pop = b.job = 0;
          b.prob = "left";
          call("changed", b);
          continue;
        }
        const lvlNeed = [0, 0, 33, 46, 59, 72][b.lv + 1] ?? 999, sc = b.z ? score(b) : 0;
        b.sc = sc;
        b.need = b.lv < 5 ? lvlNeed : 0;
        const full = (b.z <= 2 ? b.pop : b.job) > cp * 0.62;
        if (b.z && b.lv < 5 && sc > lvlNeed && full && b.hap > 42 && R2() < 0.12) {
          const t0 = tier(b.lv);
          b.lv++;
          call(tier(b.lv) !== t0 ? "remodel" : "changed", b, 1);
        } else if (b.z && b.lv > 1 && sc < lvlNeed - 30 && R2() < 0.02) {
          const t0 = tier(b.lv);
          b.lv--;
          call(tier(b.lv) !== t0 ? "remodel" : "changed", b, -1);
        }
      }
      if (b.z <= 2 || b.s) {
        const want = cp * clamp(0.25 + b.hap / 70, 0, 1) * (C2.dem.R > -20 ? 1 : 0.85);
        b.pop += clamp(want - b.pop, -cp * 0.04, cp * 0.05);
        if (b.pop < 0) b.pop = 0;
        pop2 += b.pop;
        hap += b.hap * b.pop;
        eduSum += b.pop * (avg(b, "edu1") * C2.capf.edu1 * 0.4 + avg(b, "edu2") * C2.capf.edu2 * 0.35 + avg(b, "edu3") * C2.capf.edu3 * 0.25);
        if (b.rt >= 0) homes.push(b);
        cap += cp;
      } else {
        b.job += clamp(cp * clamp(0.3 + b.hap / 75, 0, 1) - b.job, -cp * 0.05, cp * 0.1);
        jobs[b.z <= 4 ? "C" : b.z === 5 ? "I" : "O"] += b.job;
        if (b.rt >= 0) {
          works.push(b);
          if (b.z <= 4) shops.push(b);
          if (b.z === 5) inds.push(b);
        }
      }
      const risk = (b.z === 5 ? 2.2 : 1) * (1 - avg(b, "fire") * 0.85) * (C2.pol.smoke ? 0.5 : 1) * Math.sqrt(b.w * b.d);
      if (C2.pop > 260 && d > 150 && R2() < 135e-7 * risk * (C2.hard || 1)) ignite(b);
    }
    C2.pop = Math.round(pop2);
    C2.jobsBy = jobs;
    C2.jobs = Math.round(jobs.C + jobs.I + jobs.O);
    C2.workers = Math.round(pop2 * 0.52);
    C2.employed = Math.min(C2.workers, C2.jobs);
    C2.happy = pop2 ? hap / pop2 : 60;
    C2.edu = lerp(C2.edu, pop2 ? eduSum / pop2 : 0, 0.05);
    C2.worst = worst;
    C2.homes = cap;
    C2.stats.best = Math.max(C2.stats.best, C2.pop);
    demand(jobs);
    const spd = 1 + Math.sqrt(C2.pop) / 26;
    for (const [z, k] of [[1, "R"], [2, "R"], [3, "C"], [4, "C"], [5, "I"], [6, "O"]]) {
      const D = C2.dem[k];
      if (D <= 4) continue;
      let n = D / 100 * spd * (C2.pop < 120 ? 1.5 : 0.6);
      while (n > 0) {
        if (R2() < n) tryGrow(z);
        n--;
      }
    }
    traffic();
    budget();
    if (d % 30 === 0) monthEnd();
    level();
  }
  function score(b) {
    const a = (k) => avg(b, k) * (C2.capf?.[k] ?? 1), v = avg(b, "value") * 100;
    if (b.z <= 2) return v * 0.62 + (a("edu1") * 10 + a("edu2") * 9 + a("edu3") * 8 + a("health") * 9 + a("police") * 5 + a("fire") * 4);
    if (b.z <= 4) return v * 0.6 + Math.min(16, C2.pop / 900) + a("transit") * 10 + a("fire") * 6 + a("police") * 6 + C2.edu * 14 + Math.min(8, C2.tour / 120);
    if (b.z === 5) return 18 + C2.edu * 42 + a("fire") * 12 + a("transit") * 8 + Math.min(14, C2.pop / 1200) + v * 0.12;
    return v * 0.42 + C2.edu * 46 + a("transit") * 10 + a("fire") * 5 + a("police") * 5;
  }
  function demand(j) {
    const w = C2.workers, D = C2.dem, tj = C2.jobs, oShare = clamp(C2.edu * 0.75 - 0.05, 0, 0.42), cT = w * 0.36 + C2.tour * 0.25 + 8, oT = w * oShare, iT = w * (0.66 - oShare * 0.9) + 12;
    const tx3 = (k, m) => (9 - C2.tax[k]) * m;
    const s = (a, b) => D[a] = lerp(D[a], clamp(b, -100, 100), 0.12);
    s("R", 62 * Math.exp(-C2.pop / 260) + 105 * (tj * 1 - w) / (w + 60) + (C2.happy - 48) * 0.75 + 12 + tx3("R", 5) - (C2.homes > C2.pop * 1.25 + 60 ? 30 : 0));
    s("C", 115 * (cT - j.C) / (cT * 0.45 + 10) + tx3("C", 5));
    s("I", 115 * (iT - j.I) / (iT * 0.45 + 12) + tx3("I", 5));
    s("O", C2.lvl < 5 ? 0 : 115 * (oT - j.O) / (oT * 0.45 + 14) + tx3("O", 5));
  }
  function monthly() {
    const o = { R: 0, C: 0, I: 0, O: 0, power: 0, water: 0, waste: 0, safety: 0, health: 0, school: 0, parks: 0, transit: 0, marks: 0, roads: 0, policy: 0, staff: 0, loans: 0, visitors: 0 };
    for (const b of C2.b.values()) {
      if (b.bt < 1 || b.ab) continue;
      if (b.s) {
        const c = S[b.s];
        o[c.c] -= c.up * (C2.fund[c.c] ?? 100) / 100;
        if (c.home) o.R += b.pop * C2.tax.R * 0.17;
      } else if (b.z <= 2) o.R += b.pop * C2.tax.R * (0.132 + b.lv * 0.016);
      else if (b.z <= 4) o.C += b.job * C2.tax.C * (0.2 + b.lv * 0.028) * (0.55 + b.hap / 160) * (C2.pol.shops ? 1.12 : 1);
      else if (b.z === 5) o.I += b.job * C2.tax.I * (0.19 + b.lv * 0.02) * (C2.pol.green ? 0.9 : 1);
      else o.O += b.job * C2.tax.O * (0.23 + b.lv * 0.032);
    }
    for (let i = 0; i < N * N; i++) if (W.road[i] && !W.hwy[i]) o.roads -= ROADS[W.road[i]].up * (W.water[i] ? 2.5 : 1) * C2.fund.roads / 100;
    for (const k in C2.pol) if (C2.pol[k]) o.policy -= C2.pop * POLICIES[k].per;
    for (const l of C2.loans) o.loans -= l.pay;
    o.staff = -C2.pop * (0.1 + C2.pop / 6e4);
    o.visitors = C2.tour * 0.9 * clamp(C2.happy / 70, 0.4, 1.2);
    const diff = C2.hard === 1 ? 1 : C2.hard > 1 ? 0.86 : 1.2;
    for (const k of ["R", "C", "I", "O"]) o[k] *= diff;
    o.net = 0;
    for (const k in o) if (k !== "net") o.net += o[k];
    return o;
  }
  function budget() {
    if (C2.day % 5) return;
    const m = monthly();
    C2.inc = m;
    const k = 1 / 6;
    for (const a in m) if (a !== "net" && m[a]) earn(m[a] * k, a);
  }
  function monthEnd() {
    for (const l of C2.loans) l.left--;
    C2.loans = C2.loans.filter((l) => l.left > 0);
    C2.hist.push([C2.day, C2.pop, Math.round(C2.money), Math.round(C2.happy), Math.round(C2.inc.net || 0), C2.flow]);
    if (C2.hist.length > 240) C2.hist.shift();
    C2.last = C2.month;
    C2.month = {};
    advise();
    if (C2.money < -5e3 && !C2.sandbox && C2.loans.length < 3) warn("broke", "The treasury is empty. Take a loan or cut spending in the Budget panel.", "bad");
    C2.hBonus = 0;
    for (const b of C2.b.values()) if (b.s && S[b.s].happy && live(b)) C2.hBonus += S[b.s].happy;
    if (C2.disasters && C2.pop > 2500 && R2() < 0.03) call("disaster", R2.pick(["tornado", "meteor", "quake"]));
  }
  function warn(k, text, tone2) {
    if (warned[k] && C2.day - warned[k] < 240) return;
    warned[k] = C2.day;
    call("notify", text, tone2, k);
  }
  function advise() {
    const u = C2.util, w = C2.worst || {}, n = C2.b.size || 1;
    if (u.pw[0] > u.pw[1] * 0.92 && u.pw[0] > 3) warn("pw", u.pw[0] > u.pw[1] ? "Parts of the city have no power. Build another plant." : "Power is nearly maxed out.", "bad");
    if (u.wa[0] > u.wa[1] * 0.92 && u.wa[0] > 10) warn("wa", u.wa[0] > u.wa[1] ? "Taps are running dry. Add a water tower or pump." : "Water supply is nearly maxed out.", "bad");
    if (C2.sew > 1.02 && C2.pop > 100) warn("se", "Sewage is backing up. Build a sewage works.", "bad");
    if (C2.pop > 100 && u.tr[0] > 10 && u.tr[0] > u.tr[1]) warn("tr", "Garbage is piling up. Build a landfill.", "bad");
    if (C2.flow < 70) warn("tf", "Drivers are stuck in jams. Try avenues, a second route, or transit.", "bad");
    if (C2.workers > 80 && C2.employed < C2.workers * 0.82) warn("jb", "Unemployment is rising. Zone more shops, industry or offices.", "bad");
    if ((C2.inc.net || 0) < 0 && C2.day > 90) warn("mn", "The city is losing money each month. Check the Budget panel.", "bad");
    if (C2.pop > 900 && avgPop("pol") > 0.16) warn("po", "Smoke is drifting over homes. Plant trees or move industry away.", "bad");
  }
  var avgPop = (k) => {
    let s = 0, p = 0;
    for (const b of homes) {
      s += avg(b, k) * b.pop;
      p += b.pop;
    }
    return p ? s / p : 0;
  };
  function level() {
    while (C2.lvl < LEVELS.length && C2.pop >= LEVELS[C2.lvl][0]) {
      C2.lvl++;
      const L = LEVELS[C2.lvl - 1];
      if (!C2.sandbox) C2.money += L[2];
      call("level", C2.lvl, L);
    }
  }
  var areaPrice = () => Math.round(6e3 * 1.55 ** (C2.areas - 2));
  var areasAllowed = () => C2.sandbox ? 16 : 2 + Math.floor((C2.lvl - 1) * 1.5);
  var unlocked = (l) => C2.sandbox || !l || C2.lvl >= l;
  var LOANS = [{ sum: 25e3, pay: 820, left: 36 }, { sum: 75e3, pay: 2450, left: 36 }, { sum: 2e5, pay: 5600, left: 48 }];
  function loan(i) {
    const l = LOANS[i];
    C2.loans.push({ ...l });
    C2.money += l.sum;
  }
  function ignite(b) {
    if (b.fire || b.bt < 1) return;
    b.fire = 0.01;
    b.heat = 0;
    C2.stats.fires++;
    call("fire", b);
    call("changed", b);
  }
  function fireTick(dt) {
    for (const b of C2.b.values()) if (b.fire) {
      b.fire += dt * (b.hose ? -0.16 : 0.022);
      if (b.fire <= 0) {
        b.fire = 0;
        b.hose = 0;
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
      const n0 = C2.b.size;
      while (miss < 160 && lots[z].length && C2.b.size - n0 < 2400) {
        const n = C2.nid;
        if (tryGrow(z)) {
          const b = C2.b.get(n);
          if (b) {
            b.lv = clamp(Math.round(lvAt(b)), 1, 5);
            b.bt = 1;
            if (z <= 2) b.pop = capOf(b) * 0.85 * share;
            else b.job = capOf(b) * 0.85 * share;
            call("remodel", b, 0);
          }
        } else miss++;
        if (n % 40 === 0) scanLots();
      }
      scanLots();
    }
    prime();
  }

  // src/agents.js
  var agents_exports = {};
  __export(agents_exports, {
    A: () => A,
    CCOL: () => CCOL,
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
  var A = { obst: [], me: null, cars: [], peds: [], boats: [], planes: [], pools: {}, maxCars: 520, maxPeds: 380 };
  var rnd2 = (a, b) => a + Math.random() * (b - a);
  var pick2 = (a) => a[Math.random() * a.length | 0];
  var pool = (k, shadow = true) => A.pools[k] ||= new Pool(R.scene, model("V_" + k).geo, R.city, 32, shadow);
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
  var pm;
  var ic;
  var fw;
  function initAgents() {
    pm = billboard(PMAX, `float d=length(u); if(d>1.)discard; float n=texture2D(uNoise,u*.16+k.rg*.7).r; float a=smoothstep(1.,.15,d+n*.55-.2)*k.a; vec3 c=k.b<0.?mix(vec3(1.,.16,.02),vec3(1.,.75,.2),k.r)*2.6:vec3(k.r)*mix(vec3(1.),vec3(.86,.92,1.),k.g)*amb*(.8+.35*u.y); gl_FragColor=vec4(c,a);`);
    fw = billboard(900, `float d=length(u); if(d>1.)discard; gl_FragColor=vec4(k.rgb*3.*(1.-d),(1.-d)*k.a);`, null, { mat: { blending: THREE.AdditiveBlending } });
    ic = billboard(260, `vec2 q=(u*.5+.5); vec2 c=vec2(mod(k.x,4.),floor(k.x/4.)); vec4 t=texture2D(map,vec2((c.x+q.x)/4.,1.-(c.y+1.-q.y)/3.)); if(t.a<.02)discard; gl_FragColor=vec4(t.rgb,t.a*k.a);`, iconAtlas(), { order: 9, mat: { depthTest: false, toneMapped: false }, size: "float s=iP.w*clamp(-p.z*.0135,.16,1.1); p.y+=sin(uTime*2.+iK.y)*.06+s;" });
    A.lampGlow = flatGlow(6e3, "float d=length(u); float a=pow(max(0.,1.-d),2.)*uNight*(1.-uOv); gl_FragColor=vec4(vec3(1.,.7,.38)*a*.8,a);");
    A.headGlow = flatGlow(1200, "float y=u.y*.5+.5; float w=.12+y*.75; float a=smoothstep(w,0.,abs(u.x))*smoothstep(1.,.2,y)*smoothstep(0.,.08,y)*uNight*(1.-uOv); gl_FragColor=vec4(vec3(1.,.93,.78)*a*.5,a);");
    A.fi = new THREE.PointLight("#ff7a2a", 0, 9, 1.6);
    R.scene.add(A.fi);
  }
  function iconAtlas() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 384;
    const g = c.getContext("2d");
    const cols = ["#f2a900", "#1f8fe0", "#39434a", "#7a5a36", "#8a4fc0", "#e03a22", "#5b6468", "#6b7d2c", "#0f9c90", "#25a35a", "#ee4f7a", "#f2a900"];
    const draw = [() => {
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
    draw.forEach((d, i) => {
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
      g.fillStyle = cols[i];
      g.beginPath();
      g.arc(0, 0, 49, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      d();
      g.fill();
      g.fillStyle = cols[i];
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
        g.strokeStyle = cols[i];
        g.beginPath();
        g.arc(0, 20, 12, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
      if (i === 6) {
        g.fillRect(-8, 6, 16, 24);
      }
      g.restore();
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  var ICON = { power: 0, water: 1, road: 2, trash: 3, sad: 4, fire: 5, left: 6, sewage: 7, workers: 8 };
  function emit(x, y, z, o) {
    if (parts.length < PMAX) parts.push({ x, y, z, vx: o.vx || 0, vy: o.vy ?? 0.5, vz: o.vz || 0, s: o.s || 0.1, g: o.g || 0.2, l: o.l || 3, t: 0, c: o.c ?? 0.8, b: o.b ?? 0, a: o.a ?? 0.35, k: o.k || 0 });
  }
  var sparks = [];
  function firework(x, y, z) {
    const c = pick2([[1, 0.4, 0.25], [0.3, 0.8, 1], [1, 0.85, 0.3], [0.6, 1, 0.45], [1, 0.45, 0.8]]);
    for (let i = 0; i < 70 && sparks.length < 880; i++) {
      const a = Math.random() * 6.283, b = Math.acos(rnd2(-1, 1)), v = rnd2(1.8, 2.6);
      sparks.push({ x, y, z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, t: 0, c });
    }
  }
  var lanes = [0, [0.15], [0.135, 0.298], [0.095, 0.22, 0.34]];
  var P = { x: 0, z: 0, y: 0, h: 0 };
  function lanePos(ti, din, dout, t, lane, out) {
    const x = ti % N, y = ti / N | 0, r = W.road[ti] || 1, L = lanes[r], o = L[Math.min(lane, L.length - 1)], cx = x + 0.5, cy = y + 0.5;
    const ix = DX[din], iy = DY[din], ox = DX[dout], oy = DY[dout];
    const ax = cx - ix * 0.5 - iy * o, ay = cy - iy * 0.5 + ix * o, bx = cx + ox * 0.5 - oy * o, by = cy + oy * 0.5 + ox * o;
    let u, v;
    if (din === dout) {
      u = ax + (bx - ax) * t;
      v = ay + (by - ay) * t;
      out.h = Math.atan2(ix, iy);
    } else if ((din + 2) % 4 === dout) {
      const a = t * Math.PI;
      u = lerp(ax, bx, t) + ix * 0.3 * Math.sin(a);
      v = lerp(ay, by, t) + iy * 0.3 * Math.sin(a);
      out.h = Math.atan2(ix * Math.cos(a) + iy * Math.sin(a), iy * Math.cos(a) - ix * Math.sin(a));
    } else {
      const d = ix ? Math.abs(bx - ax) : Math.abs(by - ay), mx = ax + ix * d, my = ay + iy * d, s = 1 - t;
      u = s * s * ax + 2 * s * t * mx + t * t * bx;
      v = s * s * ay + 2 * s * t * my + t * t * by;
      out.h = Math.atan2(2 * s * (mx - ax) + 2 * t * (bx - mx), 2 * s * (my - ay) + 2 * t * (by - my));
    }
    out.x = u - HALF;
    out.z = v - HALF;
    out.y = roadH(x, y, clamp(u - x, 0, 1), clamp(v - y, 0, 1));
    return out;
  }
  var dirOf = (a, b) => {
    const d = b - a;
    return d === N ? 0 : d === 1 ? 1 : d === -N ? 2 : 3;
  };
  var paths = [];
  function notePath(p, kind) {
    if (p.length < 4) return;
    if (paths.length < 260) paths.push([p, kind]);
    else paths[Math.random() * 260 | 0] = [p, kind];
  }
  function clearAgents() {
    for (const k in A.pools) A.pools[k].clear();
    A.cars.length = A.peds.length = A.planes.length = paths.length = parts.length = 0;
    A.boats.length = 0;
    events.length = 0;
    rotors.clear();
    cranes.clear();
    trucksOut.clear();
    sparks.length = 0;
  }
  var KINDS2 = [["sedan", 34], ["suv", 26], ["van", 8], ["taxi", 6]];
  var getPool = pool;
  var CCOL = CC;
  var dropCar = (c) => {
    const q = A.cars.indexOf(c);
    if (q >= 0) kill(q);
  };
  function addCar(path, kind, extra) {
    if (path.some((t) => !W.road[t])) return null;
    const k = extra?.kind || (kind === "truck" ? pick2(["truck", "truck", "van", "garbage"]) : Math.random() < 0.035 && C2.pop > 800 ? pick2(["bus", "police", "amb"]) : (() => {
      let r = Math.random() * 74;
      for (const [n, w] of KINDS2) if ((r -= w) < 0) return n;
      return "sedan";
    })());
    const p = pool(k), c = { p: path, i: 0, t: 0.5, v: 0, lane: Math.random() * 3 | 0, k, pool: p, s: 0, wait: 0, len: k === "bus" ? 0.62 : k === "truck" || k === "fire" || k === "garbage" ? 0.54 : 0.34, ...extra };
    p.add(c);
    const q = pick2(CC);
    p.data(c.slot, ...q, Math.random());
    A.cars.push(c);
    return c;
  }
  var GREEN = 7;
  var phase = (i) => {
    const t = (U.uTime.value + hash2(i, 3) * GREEN * 2) % (GREEN * 2);
    return t < GREEN - 1.2 ? 0 : t < GREEN ? -1 : t < GREEN * 2 - 1.2 ? 1 : -1;
  };
  var sigMask = new Uint8Array(N * N);
  var grid = /* @__PURE__ */ new Map();
  function cars(dt, sp) {
    const want = Math.min(A.maxCars, C2.pop / 9 + 5) * (U.uLate.value > 0.5 ? 0.45 : 1);
    if (paths.length && A.cars.length < want && Math.random() < dt * 40) {
      for (let q = 0; q < (want - A.cars.length > 60 ? 5 : 1); q++) {
        const [p, k] = pick2(paths);
        const c = addCar(p, k);
        if (c && p.length > 12 && q) {
          c.i = Math.random() * (p.length - 4) | 0;
        }
      }
    }
    grid.clear();
    for (const c of A.cars) {
      const ti = c.p[c.i], din = c.i ? dirOf(c.p[c.i - 1], ti) : dirOf(ti, c.p[1]);
      c.key = ti * 16 + din * 4 + Math.min(c.lane, (lanes[W.road[ti]] || [0]).length - 1);
      c.din = din;
      let l = grid.get(c.key);
      if (!l) grid.set(c.key, l = []);
      l.push(c);
    }
    let hg = 0;
    const night = U.uNight.value > 0.02, ha = A.headGlow.instanceMatrix.array;
    for (let q = A.cars.length - 1; q >= 0; q--) {
      const c = A.cars[q], ti = c.p[c.i], r = W.road[ti];
      if (!r) {
        kill(q);
        continue;
      }
      const last2 = c.i >= c.p.length - 1, nx = last2 ? -1 : c.p[c.i + 1], dout = last2 ? c.din : dirOf(ti, nx);
      let vmax = ROADS[r].sp * (c.em ? 1.5 : 0.9) * (dout !== c.din ? 0.62 : 1) * (1 - f.traffic[ti] * 0.35);
      let gap = 9;
      if (!c.em && c.wait < 9) {
        for (const o of grid.get(c.key) || []) if (o !== c && o.t > c.t) gap = Math.min(gap, o.t - c.t - (o.len + c.len) / 2);
        if (gap > 1 && !last2 && W.road[nx]) {
          const l22 = grid.get(nx * 16 + dout * 4 + Math.min(c.lane, lanes[W.road[nx]].length - 1));
          if (l22) for (const o of l22) gap = Math.min(gap, 1 - c.t + o.t - (o.len + c.len) / 2);
        }
        if (!last2 && sigMask[nx] && !sigMask[ti]) {
          const ph = phase(nx);
          let full = false;
          if (c.i + 2 < c.p.length && W.road[c.p[c.i + 2]]) {
            const t2 = c.p[c.i + 2], l3 = grid.get(t2 * 16 + dirOf(nx, t2) * 4 + Math.min(c.lane, lanes[W.road[t2]].length - 1));
            if (l3) {
              for (const o of l3) if (o.t < 0.42 && o.v < 0.12) full = true;
            }
          }
          if (full || ph !== (dout & 1)) {
            const st = 0.86 - c.len / 2 - c.t;
            if (st > -0.08) gap = Math.min(gap, Math.max(0, st));
          }
        }
      }
      if (c.x !== void 0) for (const o of A.obst) {
        if (!o.live && c.wait > 8) continue;
        const dx = o.x - c.x, dz = o.z - c.z;
        if (dx * dx + dz * dz > 1.4) continue;
        const sh = Math.sin(c.h), ch = Math.cos(c.h), fw2 = dx * sh + dz * ch, la = Math.abs(dx * ch - dz * sh);
        if (fw2 > 0 && la < o.r + 0.075) {
          const g2 = fw2 - o.len / 2 - c.len / 2 - 0.04;
          if (g2 < gap) {
            gap = Math.max(0, g2);
            if (o.live && c.wait > 2 && !c.horn) {
              c.horn = 1;
              call_("horn", c);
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
      vmax = Math.min(vmax, gap < 0.05 ? 0 : gap * 2.4);
      c.v += clamp(vmax - c.v, -dt * 5, dt * 1.6);
      if (c.v < 0.04) c.wait += dt * (gap < 0.05 ? 1 : 0);
      else if (c.wait > 9) {
        c.wait += dt;
        if (c.wait > 12) c.wait = 0;
      } else c.wait = 0;
      c.t += c.v * dt;
      c.s = Math.min(1, c.s + dt * 3);
      if (c.t >= 1) {
        if (last2) {
          arrive(c, q);
          continue;
        }
        c.t -= 1;
        c.i++;
        c.din = dout;
        if (c.lane > 2) c.lane = 0;
        if (c.i >= c.p.length - 1 && !c.stay) {
        }
      }
      const l2 = c.i >= c.p.length - 1;
      if (l2 && c.t > 0.5) {
        if (c.em) {
          arrive(c, q);
          continue;
        }
        c.s -= dt * 5;
        if (c.s <= 0) {
          kill(q);
          continue;
        }
      }
      const d2 = l2 ? c.din : dirOf(c.p[c.i], c.p[c.i + 1]);
      lanePos(c.p[c.i], c.din, d2, Math.min(c.t, 1), c.lane, P);
      c.pool.put(c.slot, P.x, P.y + 6e-3, P.z, P.h, clamp(c.s, 0.01, 1));
      c.x = P.x;
      c.z = P.z;
      c.y = P.y;
      c.h = P.h;
      if (night && hg < 1199) {
        const o = hg++ * 16, sx = 0.2, sz = 0.36, cs = Math.cos(P.h), sn = Math.sin(P.h);
        ha[o] = cs * sx;
        ha[o + 1] = 0;
        ha[o + 2] = -sn * sx;
        ha[o + 4] = 0;
        ha[o + 5] = 1;
        ha[o + 6] = 0;
        ha[o + 8] = sn * sz;
        ha[o + 9] = 0;
        ha[o + 10] = cs * sz;
        ha[o + 12] = P.x + sn * 0.48;
        ha[o + 13] = P.y + 0.012;
        ha[o + 14] = P.z + cs * 0.48;
        ha[o + 15] = 1;
      }
    }
    if (night && A.beamAt) {
      const b = A.beamAt, o = hg++ * 16, cs = Math.cos(b.h), sn = Math.sin(b.h);
      ha.fill(0, o, o + 16);
      ha[o] = cs * 0.34;
      ha[o + 2] = -sn * 0.34;
      ha[o + 5] = 1;
      ha[o + 8] = sn * 0.7;
      ha[o + 10] = cs * 0.7;
      ha[o + 12] = b.x + sn * 0.84;
      ha[o + 13] = b.y + 0.012;
      ha[o + 14] = b.z + cs * 0.84;
      ha[o + 15] = 1;
    }
    A.headGlow.count = hg;
    A.headGlow.instanceMatrix.needsUpdate = true;
  }
  function kill(q) {
    const c = A.cars[q];
    c.pool.remove(c.slot);
    A.cars.splice(q, 1);
  }
  function arrive(c, q) {
    if (c.job) {
      c.job(c);
    }
    kill(q);
  }
  function peds(dt) {
    const cx = R.c.x + HALF, cy = R.c.z + HALF, near = R.c.dist < 46, want = near ? Math.min(A.maxPeds, C2.pop / 4) * (U.uLate.value > 0.5 ? 0.2 : 1) : 0;
    const p = pool("ped", true);
    for (let k = 0; k < 6 && A.peds.length < want; k++) {
      const x = Math.floor(cx + rnd2(-16, 16)), y = Math.floor(cy + rnd2(-16, 16));
      if (!inMap(x, y)) continue;
      const i = idx(x, y);
      if (!W.road[i] || W.road[i] === 3 || A.me && Math.hypot(x - cx, y - cy) < 5) continue;
      let nb = 0;
      for (let d = 0; d < 4; d++) if (inMap(x + DX[d], y + DY[d]) && W.bid[idx(x + DX[d], y + DY[d])]) nb++;
      if (!nb) continue;
      const m = mask(x, y), ds = [0, 1, 2, 3].filter((d) => m >> d & 1);
      if (!ds.length) continue;
      const o = { i, d: pick2(ds), s: Math.random() < 0.5 ? 1 : -1, t: Math.random(), v: rnd2(0.1, 0.17), ph: Math.random() * 6, o: rnd2(-0.03, 0.03), l: rnd2(20, 60) };
      p.add(o);
      const q = pick2(CC);
      p.data(o.slot, q[0] + 0.1, q[1] + 0.08, q[2] + 0.08, Math.random());
      A.peds.push(o);
    }
    for (let q = A.peds.length - 1; q >= 0; q--) {
      const o = A.peds[q];
      o.l -= dt;
      const x = o.i % N, y = o.i / N | 0;
      if (o.l < 0 || !W.road[o.i] || !near && Math.random() < 0.1 || Math.abs(x - cx) > 30 || Math.abs(y - cy) > 30) {
        p.remove(o.slot);
        A.peds.splice(q, 1);
        continue;
      }
      o.t += o.v * dt;
      if (o.t >= 1) {
        const X2 = x + DX[o.d], Y2 = y + DY[o.d];
        if (inMap(X2, Y2) && W.road[idx(X2, Y2)] && W.road[idx(X2, Y2)] < 3) {
          o.i = idx(X2, Y2);
          o.t = 0;
        } else {
          o.d = (o.d + 2) % 4;
          o.s *= -1;
          o.t = 0;
        }
      }
      const X = o.i % N, Y = o.i / N | 0, off = (ROADS[W.road[o.i]].hw + 0.08 + o.o) * o.s, u = 0.5 + DX[o.d] * (o.t - 0.5) - DY[o.d] * off, v = 0.5 + DY[o.d] * (o.t - 0.5) + DX[o.d] * off;
      o.ax ??= 0;
      o.az ??= 0;
      let X1 = X + u - HALF, Z1 = Y + v - HALF;
      const me = A.me;
      let sc = 0;
      if (me) {
        const dx = X1 + o.ax - me.x, dz = Z1 + o.az - me.z, d = Math.hypot(dx, dz) || 1, rr = me.car ? 0.16 + Math.min(0.22, Math.abs(me.v) * 0.16) : 0.075;
        if (d < rr) {
          const k = (rr - d) * Math.min(1, dt * (me.car ? 16 : 7));
          let sx = dx / d, sz = dz / d;
          if (me.car && Math.abs(me.v) > 0.25) {
            const rx = -Math.cos(me.h), rz = Math.sin(me.h), q2 = dx * rx + dz * rz >= 0 ? 1 : -1;
            sx = rx * q2;
            sz = rz * q2;
          }
          o.ax += sx * k;
          o.az += sz * k;
          sc = 1;
        } else {
          o.ax *= 1 - dt * 0.8;
          o.az *= 1 - dt * 0.8;
        }
      }
      X1 += o.ax;
      Z1 += o.az;
      p.put(o.slot, X1, roadH(X, Y, clamp(u + o.ax, 0, 1), clamp(v + o.az, 0, 1)) + CURB + Math.abs(Math.sin(U.uTime.value * 9 + o.ph)) * 2e-3, Z1, Math.atan2(DX[o.d], DY[o.d]));
      p.state(o.slot, sc ? 1.6 : 1, 0, 0, 0);
    }
  }
  function boats(dt) {
    if (!A.boats.length) for (let k = 0, g = 0; k < 9 && g < 900; g++) {
      const x = rnd2(-70, 70), z = rnd2(-70, 90);
      if (ground(x, z) > -0.9) continue;
      const t = k < 2 ? "ferry" : "boat", b = { x, z, h: rnd2(0, 6), v: t === "ferry" ? 0.5 : rnd2(0.35, 0.8), pool: pool(t), turn: 0, t };
      b.pool.add(b);
      b.pool.data(b.slot, 1, 1, 1, Math.random());
      A.boats.push(b);
      k++;
    }
    for (const b of A.boats) {
      const L = b.t === "ferry" ? 4 : 2, d = (a) => ground(b.x + Math.sin(b.h + a) * L, b.z + Math.cos(b.h + a) * L);
      const c = d(0), l = d(0.7), r = d(-0.7);
      if (c > -0.6 || l > -0.4 || r > -0.4 || Math.abs(b.x) > 110 || Math.abs(b.z) > 110) {
        if (!b.turn) b.turn = Math.abs(b.x) > 110 || Math.abs(b.z) > 110 ? 1 : l < r ? 1 : -1;
        b.h += b.turn * dt * 1.1;
      } else {
        b.turn = 0;
        b.h += Math.sin(U.uTime.value * 0.2 + b.slot) * dt * 0.06;
      }
      const v = c > -0.45 ? 0.08 : b.v;
      b.x += Math.sin(b.h) * v * dt;
      b.z += Math.cos(b.h) * v * dt;
      b.pool.putQ(b.slot, b.x, 0.02 + Math.sin(U.uTime.value * 1.4 + b.slot) * 0.012, b.z, b.h, Math.sin(U.uTime.value + b.slot) * 0.02, Math.cos(U.uTime.value * 0.8 + b.slot) * 0.03);
      if (Math.random() < dt * 5 && v > 0.2) emit(b.x - Math.sin(b.h) * 0.25, 0.02, b.z - Math.cos(b.h) * 0.25, { vy: 0, s: 0.05, g: 0.07, l: 2, c: 0.95, a: 0.22 });
    }
  }
  var pt = 4;
  function planes(dt) {
    const ap = [...C2.b.values()].find((b) => b.s === "airport" && b.bt >= 1);
    if (ap && (pt -= dt) < 0) {
      pt = rnd2(14, 26);
      const p2 = pool("plane"), o = { t: 0, land: Math.random() < 0.5, b: ap };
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
      const th2 = b.rot * Math.PI / 2, T = o.land ? 1 - o.t : o.t;
      const run2 = -3.2 + (T < 0.22 ? (T / 0.22) ** 2 * 5.6 : 5.6 + (T - 0.22) * 120), up = T < 0.2 ? 0 : (T - 0.2) ** 1.5 * 34;
      const lx = run2, lz = 1.2, cx = b.x + b.w / 2 - HALF, cz = b.y + b.d / 2 - HALF, c = Math.cos(th2), s = Math.sin(th2);
      p.putQ(o.slot, cx + lx * c + lz * s, b.h + 0.02 + up, cz - lx * s + lz * c, th2 + (o.land ? -1 : 1) * Math.PI / 2, (o.land ? 0.05 : -0.2) * clamp(up, 0, 1), 0, clamp((1 - T) * 9, 0.01, 1) * 0.95);
    }
  }
  var rotors = /* @__PURE__ */ new Map();
  var cranes = /* @__PURE__ */ new Map();
  function watchB(b, m) {
    unwatchB(b);
    if (m.rot.length) {
      const L = m.rot.map((r) => {
        const p = pool(r.kind), o = { r };
        p.add(o);
        p.data(o.slot, 1, 1, 1, 0.5);
        o.p = p;
        if (r.kind === "wheel") o.pods = Array.from({ length: 9 }, (_, i) => {
          const pp = pool("pod"), q = { i };
          pp.add(q);
          const c = [[0.85, 0.2, 0.13], [0.95, 0.72, 0.2], [0.16, 0.62, 0.56]][i % 3];
          pp.data(q.slot, ...c, 0);
          return q;
        });
        return o;
      });
      rotors.set(b.id, { b, L });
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
    for (const { b, L } of rotors.values()) {
      const th2 = b.rot * Math.PI / 2, c = Math.cos(th2), s = Math.sin(th2), cx = b.x + b.w / 2 - HALF, cz = b.y + b.d / 2 - HALF, g = b.bt < 1 ? 0.01 : 1;
      for (const o of L) {
        const [x, y, z] = o.r.p, a = (b.pw || b.s === "wind" ? U.uTime.value : 0) * o.r.sp + b.seed * 6;
        o.p.putQ(o.slot, cx + x * c + z * s, b.h + y, cz - x * s + z * c, th2, 0, a, g);
        o.p.state(o.slot, b.pw, 0, 0, 0);
        o.pods?.forEach((q) => {
          const t = a + q.i * 6.2832 / 9, X = Math.cos(t) * 0.97, Y = Math.sin(t) * 0.97;
          A.pools.pod.put(q.slot, cx + X * c, b.h + y + Y - 0.03, cz - X * s, th2, g);
        });
      }
    }
  }
  function crane(b, h) {
    if (cranes.has(b.id) || b.w * b.d < 2 || cranes.size > 40) return;
    const p = pool("scaffold"), o = { b, h: Math.max(0.35, h) };
    p.add(o);
    o.a = { slot: 0 };
    if (b.w * b.d >= 4 && h > 1) {
      o.c1 = {};
      pool("crane").add(o.c1);
      o.c2 = {};
      pool("craneTop").add(o.c2);
    }
    cranes.set(b.id, o);
  }
  function uncrane(id) {
    const o = cranes.get(id);
    if (!o) return;
    A.pools.scaffold.remove(o.slot);
    if (o.c1) {
      A.pools.crane.remove(o.c1.slot);
      A.pools.craneTop.remove(o.c2.slot);
    }
    cranes.delete(id);
  }
  function doCranes() {
    for (const [id, o] of cranes) {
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
      if (Math.random() < 0.03) emit(cx + rnd2(-0.4, 0.4), b.h + 0.05, cz + rnd2(-0.4, 0.4), { s: 0.08, g: 0.16, l: 1.6, vy: 0.1, c: 0.75, a: 0.3 });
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
        emit(b.x + b.w / 2 - HALF + x * c + z * s, b.h + y, b.y + b.d / 2 - HALF - x * s + z * c, { vx: 0.16 + rnd2(-0.03, 0.03), vz: 0.07, vy: 0.34 * Math.sqrt(k) + 0.1, s: 0.06 * k + 0.02, g: 0.15 * k + 0.05, l: 2.6 + k * 1.3, c: steam ? 0.98 : 0.42, b: steam ? 0.2 : 0.5, a: steam ? 0.3 : 0.34 });
      }
    }
  }
  function particles(dt) {
    const d = U.uNight.value;
    pm.m.uniforms.amb.value = lerp(1.05, 0.12, d);
    let n = 0;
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
    const a = pm.P.array, k = pm.K.array;
    for (const p of parts) {
      const o = n++ * 4, q = p.t / p.l;
      a[o] = p.x;
      a[o + 1] = p.y;
      a[o + 2] = p.z;
      a[o + 3] = p.s;
      k[o] = p.k ? 1 - q : p.c;
      k[o + 1] = p.k ? p.x * 7 % 1 : p.b;
      k[o + 2] = p.k ? -1 : 0;
      k[o + 3] = p.a * Math.min(1, q * 8) * (1 - q);
    }
    pm.g.instanceCount = n;
    pm.mesh.visible = n > 0;
    pm.P.needsUpdate = pm.K.needsUpdate = true;
    n = 0;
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
      const o = n++ * 4;
      a2[o] = p.x;
      a2[o + 1] = p.y;
      a2[o + 2] = p.z;
      a2[o + 3] = 0.11 * (1 - p.t / 2);
      k2[o] = p.c[0];
      k2[o + 1] = p.c[1];
      k2[o + 2] = p.c[2];
      k2[o + 3] = 1 - p.t / 1.7;
    }
    fw.g.instanceCount = n;
    fw.mesh.visible = n > 0;
    fw.P.needsUpdate = fw.K.needsUpdate = true;
  }
  function icons(height2, hide2) {
    let n = 0;
    if (!hide2) for (const b of C2.b.values()) {
      const k = b.fire ? "fire" : b.prob;
      if (!k || b.bt < 1) continue;
      if (n >= 260) break;
      const o = n++ * 4;
      ic.P.array[o] = b.x + b.w / 2 - HALF;
      ic.P.array[o + 1] = b.h + height2(b) + 0.12;
      ic.P.array[o + 2] = b.y + b.d / 2 - HALF;
      ic.P.array[o + 3] = 1.15;
      ic.K.array[o] = ICON[k];
      ic.K.array[o + 1] = b.seed * 9;
      ic.K.array[o + 3] = 0.96;
    }
    ic.g.instanceCount = n;
    ic.mesh.visible = n > 0;
    ic.P.needsUpdate = ic.K.needsUpdate = true;
  }
  function furniture() {
    const L = R.roads.lamps, p = pool("lampS", false), n = Math.min(L.length, 6e3);
    p.clear();
    const a = A.lampGlow.instanceMatrix.array;
    for (let i = 0; i < n; i++) {
      const [x, y, z, r] = L[i];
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
    A.lampGlow.count = n;
    A.lampGlow.instanceMatrix.needsUpdate = true;
    const s = pool("signal", false), G4 = R.roads.signals;
    s.clear();
    sigMask.fill(0);
    for (const g of G4) {
      s.add(null);
      s.put(s.n - 1, ...g.p, g.r);
      sigMask[g.i] = 1;
    }
  }
  var sT = 0;
  function signals(dt) {
    if ((sT += dt) < 0.25) return;
    sT = 0;
    const s = A.pools.signal, G4 = R.roads.signals;
    if (!s) return;
    for (let i = 0; i < G4.length; i++) {
      const ph = phase(G4[i].i), c = ph === G4[i].axis ? [0.1, 1, 0.35] : ph < 0 ? [1, 0.6, 0.05] : [1, 0.1, 0.05];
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
    const p = route(roadTile(best), roadTile(b), false) || (roadTile(best) === roadTile(b) ? [roadTile(b)] : null);
    if (!p) return;
    b.sent = (b.sent || 0) + 1;
    trucksOut.set(best.id, (trucksOut.get(best.id) || 0) + 1);
    const free = () => trucksOut.set(best.id, Math.max(0, (trucksOut.get(best.id) || 1) - 1));
    if (p.length < 2) {
      b.hose = 1;
      free();
      return;
    }
    const c = addCar(p, "car", { kind: "fire", em: 1, job: () => {
      b.hose = 1;
      b.sent = 0;
      free();
      call_("hose", b);
    } });
    if (!c) {
      free();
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
      const H = height2(b), n = dt * 40 * Math.min(1, b.fire * 3 + 0.25);
      for (let i = 0; i < n || Math.random() < n - i; i++) {
        const x = b.x + rnd2(0.15, b.w - 0.15) - HALF, z = b.y + rnd2(0.15, b.d - 0.15) - HALF, y = b.h + rnd2(0.3, 1) * H;
        Math.random() < 0.6 ? emit(x, y, z, { k: 1, vy: 0.55, s: 0.09, g: 0.05, l: 0.8, a: 0.85 }) : emit(x, y + 0.1, z, { vx: 0.14, vy: 0.55, s: 0.12, g: 0.26, l: 3.4, c: 0.16, b: 0.2, a: 0.5 });
      }
      if (b.hose && Math.random() < dt * 14) emit(b.x + b.w / 2 - HALF + rnd2(-0.3, 0.3), b.h + H * 0.7, b.y + b.d / 2 - HALF + rnd2(-0.3, 0.3), { vy: 0.4, s: 0.12, g: 0.3, l: 2, c: 1, b: 0.6, a: 0.4 });
    }
    if (big) {
      A.fi.position.set(big.x + big.w / 2 - HALF, big.h + height2(big) + 0.5, big.y + big.d / 2 - HALF);
      A.fi.intensity = 14 + Math.sin(U.uTime.value * 17) * 4;
    } else A.fi.intensity = 0;
  }
  var events = [];
  function disaster(kind, x, y) {
    const B = [...C2.b.values()];
    const t = B.length ? pick2(B) : { x: 46, y: 64 };
    x ??= t.x + 0.5;
    y ??= t.y + 0.5;
    if (kind === "quake") {
      events.push({ kind, t: 0 });
      R.shake = 2;
    } else if (kind === "meteor") {
      const o = { kind, t: 0, x: x - HALF, z: y - HALF };
      pool("meteor", false).add(o);
      events.push(o);
    } else {
      const a = Math.random() * 6.28, o = { kind, t: 0, x: x - HALF + Math.cos(a) * 14, z: y - HALF + Math.sin(a) * 14, tx: x - HALF, tz: y - HALF, vx: 0, vz: 0, life: 22 };
      pool("tornado", true).add(o);
      pool("tornado").data(o.slot, 1, 1, 1, 0);
      events.push(o);
    }
  }
  var smash = (x, z, r, p, fireP) => {
    for (let a = Math.floor(x - r); a <= x + r; a++) for (let b = Math.floor(z - r); b <= z + r; b++) {
      const o = at(a + HALF, b + HALF);
      if (o && !o.fire && Math.random() < p) {
        const cx = o.x + o.w / 2 - HALF, cz = o.y + o.d / 2 - HALF;
        for (let i = 0; i < 8; i++) emit(cx + rnd2(-0.5, 0.5), o.h + rnd2(0, 0.8), cz + rnd2(-0.5, 0.5), { vx: rnd2(-0.5, 0.5), vz: rnd2(-0.5, 0.5), vy: rnd2(0.1, 0.7), s: 0.2, g: 0.35, l: 2.5, c: 0.6, a: 0.5 });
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
            const b = pick2(B);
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
            const a = Math.random() * 6.283, v = rnd2(0.3, 3);
            emit(e.x, ground(e.x, e.z) + 0.2, e.z, { k: q < 45 ? 1 : 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd2(0.4, 2.6), s: 0.35, g: 0.5, l: rnd2(0.8, 3), c: 0.35, a: 0.7 });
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
          e.tx += rnd2(-14, 14);
          e.tz += rnd2(-14, 14);
        }
        const s = clamp(Math.min(e.t, e.life - e.t) / 2, 0.01, 1), g = Math.max(0, ground(e.x, e.z));
        p.putQ(e.slot, e.x, g, e.z, e.t * 9, Math.sin(e.t * 1.3) * 0.08, Math.cos(e.t * 1.1) * 0.08, s);
        for (let q = 0; q < 3; q++) {
          const b = Math.random() * 6.28;
          emit(e.x + Math.cos(b) * 0.5, g + 0.1, e.z + Math.sin(b) * 0.5, { vx: -Math.sin(b) * 1.4, vz: Math.cos(b) * 1.4, vy: rnd2(0.3, 1.6), s: 0.15, g: 0.3, l: 1.6, c: 0.45, a: 0.5 });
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
      const n = 2600, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const x = rnd2(-1, 1), y = Math.random(), z = rnd2(-1, 1);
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
    const u = rain.material.uniforms, on = kind === "rain" || kind === "snow";
    u.al.value = lerp(u.al.value, on ? 1 : 0, Math.min(1, dt));
    if (on) u.snow.value = kind === "snow" ? 1 : 0;
    u.sz.value = R.street ? 3 : clamp(R.c.dist * 0.8, 8, 70);
    u.o.value.set(R.c.x, R.c.y, R.c.z);
    rain.visible = u.al.value > 0.02;
  }
  function agents(dt, sim, height2, get) {
    const sp = Math.min(dt, 0.05) * (sim ? Math.min(2, 0.7 + sim * 0.3) : 0);
    if (sim) {
      cars(sp, sim);
      peds(sp);
      planes(sp);
      fires(sp, height2);
      doEvents(sp);
      smoke(sp);
      doCranes();
    }
    boats(Math.min(dt, 0.05));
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
  function tone(fq, t, d, v, type = "sine", dst = master) {
    const o = ac2.createOscillator(), g = ac2.createGain();
    o.type = type;
    o.frequency.value = fq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(4e-4, t + d);
    o.connect(g).connect(dst);
    o.start(t);
    o.stop(t + d + 0.05);
    return o;
  }
  function noise(t, d, v, fq, q = 0.8) {
    const n = ac2.createBuffer(1, ac2.sampleRate * d, ac2.sampleRate), a = n.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 2;
    const s = ac2.createBufferSource();
    s.buffer = n;
    const f2 = ac2.createBiquadFilter();
    f2.type = "bandpass";
    f2.frequency.value = fq;
    f2.Q.value = q;
    const g = ac2.createGain();
    g.gain.value = v;
    s.connect(f2).connect(g).connect(master);
    s.start(t);
  }
  var FX = { tap: (t) => tone(620, t, 0.07, 0.07, "triangle"), road: (t) => {
    noise(t, 0.12, 0.25, 900);
    tone(150, t, 0.12, 0.12);
  }, zone: (t) => {
    tone(520, t, 0.1, 0.06, "triangle");
    tone(780, t + 0.04, 0.12, 0.05, "triangle");
  }, build: (t) => {
    noise(t, 0.28, 0.5, 260);
    tone(90, t, 0.3, 0.3);
    tone(660, t + 0.09, 0.25, 0.07, "triangle");
  }, raze: (t) => {
    noise(t, 0.45, 0.6, 420);
    noise(t + 0.08, 0.4, 0.4, 180);
  }, no: (t) => {
    tone(190, t, 0.14, 0.1, "square");
    tone(150, t + 0.1, 0.16, 0.09, "square");
  }, coin: (t) => {
    tone(990, t, 0.12, 0.06);
    tone(1480, t + 0.06, 0.2, 0.06);
  }, level: (t) => [523, 659, 784, 1047, 1319].forEach((f2, i) => tone(f2, t + i * 0.09, 0.7, 0.1, "triangle")), alarm: (t) => {
    for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, t + i * 0.17, 0.18, 0.07, "sawtooth");
  }, boom: (t) => {
    noise(t, 1.6, 1.4, 90, 0.4);
    tone(48, t, 1.4, 0.6);
  }, note: (t) => {
    tone(740, t, 0.18, 0.06);
    tone(1110, t + 0.1, 0.3, 0.05);
  } };
  function play(k) {
    if (snd.on && ac2) FX[k]?.(ac2.currentTime);
  }
  var CH = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 370]];
  var PE = [523.3, 587.3, 659.3, 784, 880, 1046.5];
  function tick(zoom, pop2) {
    if (!snd.on || !ac2) return;
    const t = ac2.currentTime;
    amb.gain.setTargetAtTime(0.05 + 0.1 * Math.min(1, pop2 / 6e3) * Math.max(0.2, 1 - zoom / 90), t, 0.6);
    if (!snd.music) return;
    if (next < t) next = t + 0.1;
    while (next < t + 0.5) {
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
      const o = [["sawtooth", 1], ["square", 0.5], ["sawtooth", 2.01]].map(([t2, m]) => {
        const q = ac2.createOscillator(), v = ac2.createGain();
        q.type = t2;
        v.gain.value = m > 1.5 ? 0.22 : 0.5;
        q.connect(v).connect(f2);
        q.start();
        return [q, m];
      });
      f2.connect(g).connect(master);
      eng = { g, f: f2, o };
    }
    const t = ac2.currentTime;
    if (rev < 0) {
      eng.g.gain.setTargetAtTime(0, t, 0.12);
      return;
    }
    const hz = 34 + rev * 92;
    for (const [q, m] of eng.o) q.frequency.setTargetAtTime(hz * m, t, 0.06);
    eng.f.frequency.setTargetAtTime(190 + rev * 620 + load * 520, t, 0.08);
    eng.g.gain.setTargetAtTime(0.055 + load * 0.05, t, 0.08);
  }
  Object.assign(FX, { step: (t) => noise(t, 0.07, 0.22, 340), door: (t) => {
    noise(t, 0.12, 0.6, 210);
    tone(95, t, 0.1, 0.2);
  }, horn: (t) => {
    tone(392, t, 0.34, 0.07, "sawtooth");
    tone(494, t, 0.34, 0.06, "sawtooth");
  }, crash: (t) => {
    noise(t, 0.4, 1.1, 240, 0.5);
    noise(t + 0.02, 0.3, 0.5, 1900);
    tone(60, t, 0.25, 0.4);
  }, skid: (t) => noise(t, 0.3, 0.16, 1500, 3) });

  // src/street.js
  var $ = (s) => document.querySelector(s);
  var KMH = 57.6;
  var TAU = Math.PI * 2;
  var wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  var P2 = { on: false };
  var key = /* @__PURE__ */ new Set();
  var KIND = { hero: { vm: 3.2, ac: 0.78, n: "Coupe" }, sedan: { vm: 2.5, ac: 0.56, n: "Saloon" }, suv: { vm: 2.4, ac: 0.54, n: "Off-roader" }, taxi: { vm: 2.5, ac: 0.56, n: "Taxi" }, van: { vm: 2.1, ac: 0.42, n: "Van", eye: 0.104, L: 0.31 }, truck: { vm: 1.7, ac: 0.3, n: "Truck", eye: 0.13, L: 0.5, wd: 0.07 }, garbage: { vm: 1.6, ac: 0.3, n: "Garbage truck", eye: 0.12, L: 0.5, wd: 0.07 }, bus: { vm: 1.7, ac: 0.3, n: "Bus", eye: 0.125, L: 0.55, wd: 0.07 }, police: { vm: 3, ac: 0.72, n: "Police car" }, amb: { vm: 2.6, ac: 0.55, n: "Ambulance", eye: 0.105, L: 0.31 }, fire: { vm: 2.2, ac: 0.42, n: "Fire engine", eye: 0.13, L: 0.46, wd: 0.07 } };
  var cars2 = [];
  var cock;
  var steerP;
  var whl;
  var body;
  var look = { y: 0, p: 0, idle: 9 };
  var locked = false;
  var touch = false;
  var stick = { x: 0, y: 0 };
  var back = null;
  var onExit = null;
  var hint = 0;
  var CELL2 = 1 / 32;
  var plans = /* @__PURE__ */ new Map();
  function planOf(id, w, d) {
    let g = plans.get(id);
    if (g) return g;
    const gw = Math.ceil(w / CELL2), gd = Math.ceil(d / CELL2), b = new Uint8Array(gw * gd), p = model(id).geo.attributes.position.array, lo = 0.034, hi2 = 0.115;
    const clip = (q, y, s) => {
      const o = [];
      for (let i = 0; i < q.length; i++) {
        const a = q[i], c = q[(i + 1) % q.length], ia = (a[1] - y) * s >= 0, ic3 = (c[1] - y) * s >= 0;
        if (ia) o.push(a);
        if (ia !== ic3) {
          const t = (y - a[1]) / (c[1] - a[1]);
          o.push([a[0] + (c[0] - a[0]) * t, y, a[2] + (c[2] - a[2]) * t]);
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
        const a = q[0], e = q[k], c = q[k + 1], m = Math.max(Math.hypot(e[0] - a[0], e[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - e[0], c[2] - e[2])), n = Math.ceil(m / (CELL2 * 0.6)) || 1;
        for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
          const s = u / n, t = v / n, x = a[0] + (e[0] - a[0]) * s + (c[0] - a[0]) * t, z = a[2] + (e[2] - a[2]) * s + (c[2] - a[2]) * t, ix = Math.floor((x + w / 2) / CELL2), iz = Math.floor((z + d / 2) / CELL2);
          if (ix >= 0 && iz >= 0 && ix < gw && iz < gd) b[iz * gw + ix] = 1;
        }
      }
    }
    plans.set(id, g = { b, gw, gd });
    return g;
  }
  function solid(x, z) {
    const u = x + HALF, v = z + HALF, tx3 = Math.floor(u), ty = Math.floor(v);
    if (tx3 < 0 || ty < 0 || tx3 >= N || ty >= N) return tx3 < 0 && tx3 > -40 && Math.abs(v - 64.5) < 0.44 ? 0 : 3;
    const i = idx(tx3, ty), r = W.road[i];
    if (r) {
      if (W.water[i] || r === 3 && corner(tx3, ty) < 0.1) {
        const m = mask(tx3, ty), a = u - tx3 - 0.5, b = v - ty - 0.5;
        if (b > 0.455 && !(m & 1) || a > 0.455 && !(m & 2) || b < -0.455 && !(m & 4) || a < -0.455 && !(m & 8)) return 1;
      }
      return 0;
    }
    if (W.bid[i]) {
      const b = C2.b.get(W.bid[i]);
      if (!b) return 0;
      if (b.bt < 1) return u > b.x + 0.08 && v > b.y + 0.08 && u < b.x + b.w - 0.08 && v < b.y + b.d - 0.08 ? 1 : 0;
      const g = planOf(modelId(b), b.fw, b.fd), th2 = b.rot * Math.PI / 2, c = Math.cos(th2), s = Math.sin(th2), dx = u - b.x - b.w / 2, dz = v - b.y - b.d / 2, lx = dx * c - dz * s + b.fw / 2, lz = dx * s + dz * c + b.fd / 2, ix = Math.floor(lx / CELL2), iz = Math.floor(lz / CELL2);
      return ix >= 0 && iz >= 0 && ix < g.gw && iz < g.gd ? g.b[iz * g.gw + ix] : 0;
    }
    if (ground(x, z) < -0.015) return 2;
    const t = W.tree[i];
    for (let k = 0; k < t; k++) if (Math.hypot(u - tx3 - hash2(tx3, ty, 31 + k * 7) * 0.8 - 0.1, v - ty - hash2(tx3, ty, 57 + k * 7) * 0.8 - 0.1) < 0.035) return 1;
    return 0;
  }
  function surf(x, z) {
    const u = x + HALF, v = z + HALF, tx3 = Math.floor(u), ty = Math.floor(v);
    if (tx3 < 0 && ty === 64) return roadH(tx3, ty, u - tx3, v - ty);
    if (!inMap(tx3, ty)) return Math.max(0, ground(x, z));
    const i = idx(tx3, ty), r = W.road[i];
    if (r) {
      const m = mask(tx3, ty), a = u - tx3 - 0.5, b = v - ty - 0.5, hw = ROADS[r].hw, A_ = Math.abs(a), B_ = Math.abs(b), ew = m >> (a > 0 ? 1 : 3) & 1, ns = m >> (b > 0 ? 0 : 2) & 1;
      const onRoad = A_ < hw && B_ < hw && (ew || ns || Math.hypot(a, b) < hw) || A_ < hw && ns || B_ < hw && ew;
      return roadH(tx3, ty, u - tx3, v - ty) + (onRoad ? 2e-3 : r === 3 ? 0.05 : CURB);
    }
    if (W.bid[i]) {
      const b = C2.b.get(W.bid[i]);
      if (b) return b.h + 4e-3;
    }
    return ground(x, z);
  }
  var ring = (x, z, r, n = 8) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      if (solid(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true;
    }
    return false;
  };
  function boxHit(c, x, z, h) {
    const s = Math.sin(h), k = Math.cos(h), L = c.L / 2, w = c.wd;
    for (const [f2, r] of [[L, 0], [L, w], [L, -w], [0, w], [0, -w], [-L, 0], [-L, w], [-L, -w], [L * 0.5, w], [L * 0.5, -w], [-L * 0.5, w], [-L * 0.5, -w]]) {
      const q = solid(x + s * f2 - k * r, z + k * f2 + s * r);
      if (q) return q;
    }
    return 0;
  }
  function makeCar(kind, x, z, h, tint) {
    const K = KIND[kind], p = getPool(kind), o = { kind, K, x, z, h, v: 0, lat: 0, y: surf(x, z), pitch: 0, roll: 0, st: 0, spin: 0, L: K.L || 0.27, wd: K.wd || 0.058, tint: tint || [1, 1, 1], pool: p, thr: 0 };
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
    const o = P2.car, K = o.K, on = (...k2) => k2.some((q) => key.has(q));
    let thr = (on("w", "arrowup") ? 1 : 0) - (on("s", "arrowdown") ? 1 : 0) + stick.y, st = (on("d", "arrowright") ? 1 : 0) - (on("a", "arrowleft") ? 1 : 0) + stick.x;
    thr = clamp(thr, -1, 1);
    st = clamp(st, -1, 1);
    const hb = on(" ") || P2.hb;
    o.st += clamp(st - o.st, -dt * (Math.abs(st) > 0.1 ? 3.6 : 5.5), dt * (Math.abs(st) > 0.1 ? 3.6 : 5.5));
    const tx3 = Math.floor(o.x + HALF), ty = Math.floor(o.z + HALF), road = tx3 < 0 || inMap(tx3, ty) && W.road[idx(tx3, ty)], grip = (road ? 8.5 : 4.5) * (1 - U.uWet.value * 0.3 - U.uSnow.value * 0.4) * (hb ? 0.2 : 1), vm = K.vm * (road ? 1 : 0.42);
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
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.02));
    let hit = 0;
    const x0 = o.x, z0 = o.z;
    const stuck = boxHit(o, o.x, o.z, o.h);
    for (let i = 0; i < n; i++) {
      const x = o.x + vx * dt / n, z = o.z + vz * dt / n, q = stuck ? solid(x, z) === 3 ? 3 : 0 : boxHit(o, x, z, h);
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
      if (dx * dx + dz * dz > 0.3) continue;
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
    const t = performance.now();
    if (t - (P2.bt || 0) < 350) return;
    P2.bt = t;
    R.shake = Math.min(1.2, 0.25 + f2 * 0.5);
    play("crash");
    const o = P2.car;
    for (let i = 0; i < 7; i++) emit(o.x + Math.sin(o.h) * 0.13, o.y + 0.05, o.z + Math.cos(o.h) * 0.13, { vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: Math.random() * 0.3, s: 0.012, g: 0.05, l: 0.7, c: 0.9, a: 0.4 });
  }
  function walk(dt) {
    const o = P2.foot, on = (...k2) => k2.some((q) => key.has(q));
    let f2 = (on("w", "arrowup") ? 1 : 0) - (on("s", "arrowdown") ? 1 : 0) + stick.y, r = (on("d", "arrowright") ? 1 : 0) - (on("a", "arrowleft") ? 1 : 0) + stick.x;
    const m = Math.hypot(f2, r);
    if (m > 1) {
      f2 /= m;
      r /= m;
    }
    const run2 = on("shift") || P2.run || Math.hypot(stick.x, stick.y) > 0.96, sp = run2 ? 0.46 : 0.17, s = Math.sin(look.y), c = Math.cos(look.y);
    const k = 1 - Math.exp(-dt * 11);
    o.vx = lerp(o.vx, (s * f2 - c * r) * sp, k);
    o.vz = lerp(o.vz, (c * f2 + s * r) * sp, k);
    const n = Math.max(1, Math.ceil(Math.hypot(o.vx, o.vz) * dt / 0.012)), stuck = ring(o.x, o.z, 0.021);
    for (let i = 0; i < n; i++) {
      const x = o.x + o.vx * dt / n, z = o.z + o.vz * dt / n, ok = (a, b) => (stuck ? solid(a, b) !== 3 : !ring(a, b, 0.021)) && !carAt(a, b);
      if (ok(x, z)) {
        o.x = x;
        o.z = z;
      } else if (ok(x, o.z)) o.x = x;
      else if (ok(o.x, z)) o.z = z;
      else break;
    }
    const g = surf(o.x, o.z);
    if (on(" ") && o.air <= 0) {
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
    const t = (q, L, w) => {
      const dx = x - q.x, dz = z - q.z;
      if (dx * dx + dz * dz > 0.12) return false;
      const s = Math.sin(q.h), c = Math.cos(q.h);
      return Math.abs(dx * s + dz * c) < L / 2 + 0.018 && Math.abs(dx * c - dz * s) < w + 0.018;
    };
    const cur = P2.foot;
    for (const q of cars2) if (t(q, q.L, q.wd) && !(cur && t({ ...q }, q.L, q.wd) && Math.hypot(cur.x - q.x, cur.z - q.z) < Math.hypot(x - q.x, z - q.z))) return true;
    for (const q of A.cars) if (q.x !== void 0 && t(q, q.len, 0.06) && Math.hypot(cur.x - q.x, cur.z - q.z) > Math.hypot(x - q.x, z - q.z)) return true;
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
      if (q.x === void 0 || !KIND[q.k] || q.em) continue;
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
      look.y = o.h;
      look.p = 0;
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
        const D = q.pool.D.array, i = q.slot * 4, t = [D[i], D[i + 1], D[i + 2]], { x, z, h, k } = q;
        dropCar(q);
        o = makeCar(k, x, z, h, t);
        const far = cars2.filter((a) => a !== o).sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z));
        while (far.length > 4) dropMine(far.shift());
      }
      P2.car = o;
      P2.foot = null;
      look.y = 0;
      look.p = 0;
      look.idle = 9;
      carCam.h = o.h;
      play("door");
      say("You are driving: " + o.K.n);
    }
    labels();
  }
  function camera(dt) {
    look.idle += dt;
    const car2 = P2.car, fp = P2.view === 0;
    if (car2 && look.idle > 1.6 && !P2.drag) {
      const k = 1 - Math.exp(-dt * 3.5);
      look.y = lerp(wrap(look.y), 0, k);
      look.p = lerp(look.p, 0, k);
    }
    look.p = clamp(look.p, -1.1, 1.1);
    let x, y, z, yaw, pitch, roll = 0, fov = innerWidth < innerHeight ? 74 : 54;
    const eye = car2 ? car2.K.eye : 0;
    if (car2 && fp) {
      const s = Math.sin(car2.h), c = Math.cos(car2.h), ex = eye ? 0.03 : 0.0235, ey = eye || 0.0745, ez = eye ? car2.L / 2 - 0.05 : -0.02;
      x = car2.x + c * ex + s * ez;
      z = car2.z - s * ex + c * ez;
      y = car2.y + ey - Math.sin(car2.pitch) * ez + Math.sin(car2.roll) * ex;
      look.y = clamp(wrap(look.y), -2.5, 2.5);
      yaw = car2.h + look.y;
      pitch = -car2.pitch * Math.cos(look.y) + look.p - 0.035;
      roll = -car2.roll * Math.cos(look.y) * 0.8;
      fov += clamp(Math.abs(car2.v) * 5, 0, 14);
    } else if (car2) {
      carCam.h += wrap(car2.h + (car2.v < -0.1 ? 0 : 0) - carCam.h) * (1 - Math.exp(-dt * 5));
      yaw = carCam.h + look.y;
      pitch = -0.2 + look.p;
      const L = 0.52 + car2.L * 0.9 + Math.abs(car2.v) * 0.07;
      [x, y, z] = boom(car2.x, car2.y + 0.11 + (eye ? 0.05 : 0), car2.z, yaw, pitch, L);
      fov = 58 + clamp(Math.abs(car2.v) * 6, 0, 16);
      pitch += 0.03;
    } else {
      const f2 = P2.foot, bob = f2.air > 0 ? 0 : Math.sin(f2.ph * 2) * Math.min(1, f2.v / 0.17) * 16e-4;
      yaw = look.y;
      pitch = look.p;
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
  function boom(x, y, z, yaw, pitch, L) {
    const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dz = -Math.cos(yaw) * cp, dy = -Math.sin(pitch);
    let t = 0;
    while (t < L) {
      t += 0.03;
      const X1 = x + dx * t, Z1 = z + dz * t, Y1 = y + dy * t, tx3 = Math.floor(X1 + HALF), ty = Math.floor(Z1 + HALF), b = at(tx3, ty);
      if (Y1 < ground(X1, Z1) + 0.03 || b && Y1 < b.h + model(modelId(b)).h && solid(X1, Z1)) {
        t -= 0.05;
        break;
      }
    }
    t = Math.max(0.06, Math.min(t, L));
    return [x + dx * t, Math.max(y + dy * t, surf(x + dx * t, z + dz * t) + 0.025), z + dz * t];
  }
  var NM = ["Harbour", "Linden", "Foundry", "Orchard", "Kestrel", "Station", "Mill", "Juniper", "Beacon", "Quarry", "Willow", "Market", "Lantern", "Chapel", "Heron", "Copper", "Meadow", "Ferry", "Garnet", "Aspen", "Bridge", "Saddler", "Tanner", "Cedar", "Observatory", "Pilot", "Rowan", "Sailmaker", "Thistle", "Weaver", "Amber", "Dovecote"];
  function streetName(x, y) {
    if (x < 0) return "Regional Highway";
    if (!inMap(x, y)) return "";
    const r = W.road[idx(x, y)];
    if (!r) {
      const b = at(x, y);
      return b?.s ? "" : "";
    }
    if (r === 3) return "Regional Highway";
    const m = mask(x, y), ew = (m & 10) === 10 || m & 10 && !(m & 5) ? 1 : 0, k = ew ? y * 2 : x * 2 + 1;
    return NM[Math.floor(hash2(k, 7, 3) * NM.length)] + " " + (r === 2 ? ew ? "Avenue" : "Boulevard" : ew ? "Street" : "Road");
  }
  var mc;
  var mv = "";
  var mt = 0;
  var MS = 7;
  function mapBase() {
    const v = W.ver.road + "/" + C2.b.size + "/" + W.ver.terrain;
    if (mc && v === mv) return;
    mv = v;
    mc ||= Object.assign(document.createElement("canvas"), { width: N * MS, height: N * MS });
    const g = mc.getContext("2d");
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      g.fillStyle = W.water[i] && !W.road[i] ? "#5da3c9" : corner(x, y) > 3 ? "#8f9b84" : "#9cb985";
      g.fillRect(x * MS, y * MS, MS, MS);
    }
    const col = ["", "#e9dcc6", "#d8c2a2", "#b9cde6", "#93b2dc", "#d9c98d", "#aad6d2"];
    for (const b of C2.b.values()) {
      g.fillStyle = b.s ? "#b98d63" : col[b.z];
      g.fillRect((b.x + 0.1) * MS, (b.y + 0.1) * MS, (b.w - 0.2) * MS, (b.d - 0.2) * MS);
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = W.road[idx(x, y)];
      if (r) {
        g.fillStyle = r === 3 ? "#f2b73c" : r === 2 ? "#fff" : "#f6f7f5";
        const e = r === 1 ? 0.16 : 0, m = mask(x, y);
        g.fillRect((x + e) * MS, (y + e) * MS, (1 - 2 * e) * MS, (1 - 2 * e) * MS);
        if (e) {
          for (let k = 0; k < 4; k++) if (m >> k & 1) g.fillRect((x + (k === 1 ? 1 - e : k === 3 ? 0 : e)) * MS, (y + (k === 0 ? 1 - e : k === 2 ? 0 : e)) * MS, (k & 1 ? e : 1 - 2 * e) * MS, (k & 1 ? 1 - 2 * e : e) * MS);
        }
      }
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
    const T = (x, y, c, r) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc((x - p.x) * MS, (y - p.z) * MS, r, 0, 7);
      g.fill();
    };
    for (const q of A.cars) if (q.x !== void 0 && Math.abs(q.x - p.x) < 8 && Math.abs(q.z - p.z) < 8) T(q.x, q.z, "#4b5a63", 0.9);
    if (P2.foot) for (const q of cars2) T(q.x, q.z, "#c9301c", 2);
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
  var tx = (s, t) => {
    const e = $(s);
    if (e.textContent !== t) e.textContent = t;
  };
  function say(t) {
    tx("#st-say", t);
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
      const n = streetName(Math.floor(p.x + HALF), Math.floor(p.z + HALF));
      if (n) tx("#st-name", n);
      const h = R.hour;
      tx("#st-time", String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.floor(h % 1 * 6) * 10).padStart(2, "0"));
      if (P2.foot) {
        const q = nearestCar();
        $("#st-tip").hidden = !q;
        if (q) tx("#st-tip", (touch ? "Get in: " : "Press E to get in: ") + KIND[q.kind || q.k].n.toLowerCase());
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
    const cx = R.c.x + HALF - 0.5, cy = R.c.z + HALF - 0.5;
    for (let y = 0; y < N; y++) for (let x2 = 0; x2 < N; x2++) {
      const r = W.road[idx(x2, y)];
      if (!r) continue;
      const m2 = mask(x2, y);
      let d = Math.hypot(x2 - cx, y - cy) + (r === 3 ? 30 : 0) + (m2 === 5 || m2 === 10 ? 0 : 4) + (W.water[idx(x2, y)] ? 12 : 0);
      if (d < bd) {
        bd = d;
        best = [x2, y, m2];
      }
    }
    if (!best) return false;
    if (!whl) setup();
    onExit = exit;
    back = { tyaw: R.c.tyaw, tpitch: R.c.tpitch, tdist: R.c.tdist };
    const [bx, by, m] = best, ew = m & 10 ? 1 : 0, ty = W.road[idx(bx, by)], o = [0, 0.15, 0.298, 0.34][ty];
    let dir = ew ? 1 : 0;
    {
      const far = (d) => {
        let n = 0, x2 = bx, y = by;
        while (n < 40 && inMap(x2 + DX[d], y + DY[d]) && W.road[idx(x2 + DX[d], y + DY[d])]) {
          x2 += DX[d];
          y += DY[d];
          n++;
        }
        return n;
      };
      if (far(dir + 2) > far(dir)) dir += 2;
    }
    P2.on = true;
    P2.view = 0;
    P2.hb = P2.run = P2.moved = false;
    P2.foot = null;
    cars2 = [];
    key.clear();
    stick = { x: 0, y: 0 };
    look = { y: 0, p: 0, idle: 9 };
    const x = bx + 0.5 - DY[dir] * o - HALF, z = by + 0.5 + DX[dir] * o - HALF;
    for (const q of [...A.cars]) if (q.x !== void 0 && Math.hypot(q.x - x, q.z - z) < 0.6) dropCar(q);
    P2.car = makeCar("hero", x, z, dir * Math.PI / 2);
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
  function update(dt) {
    dt = Math.min(dt, 0.05);
    if (P2.car) drive(dt);
    else walk(dt);
    const p = P2.car || P2.foot;
    Object.assign(R.c, { x: p.x, z: p.z, tx: p.x, tz: p.z, y: p.y, dist: 5, tdist: 5 });
    A.me = { x: p.x, z: p.z, h: p.h, v: p.v, car: !!P2.car };
    A.obst = cars2.map((q) => ({ x: q.x, z: q.z, r: q.wd, len: q.L, live: q === P2.car }));
    if (P2.foot) A.obst.push({ x: p.x, z: p.z, r: 0.03, len: 0.05, live: 1 });
    camera(dt);
    hud(dt);
  }
  function horn() {
    if (P2.car) play("horn");
  }
  function setView() {
    P2.view = P2.view ? 0 : 1;
    look.y = P2.car ? 0 : look.y;
    look.p = 0;
  }
  function keyDown(k) {
    key.add(k);
    P2.moved ||= /^(w|a|s|d|arrow)/.test(k);
    if (k === "e" || k === "enter") use();
    else if (k === "v" || k === "c") setView();
    else if (k === "f" || k === "h") horn();
    else if (k === "m" || k === "escape" && !locked) leave();
  }
  var keyUp = (k) => key.delete(k);
  var keysClear = () => key.clear();
  var turn = (dx, dy, k) => {
    look.y = wrap(look.y - dx * k);
    look.p -= dy * k * 0.85;
    look.idle = 0;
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
      if (P2.on && locked) turn(e.movementX, e.movementY, 21e-4);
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
      turn(e.clientX - d.x, e.clientY - d.y, e.pointerType === "touch" ? 6e-3 : 45e-4);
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
      if (P2.foot) key.add(" ");
    });
    for (const n of ["pointerup", "pointercancel", "pointerleave"]) ab.addEventListener(n, () => {
      P2.hb = false;
      key.delete(" ");
    });
  }

  // src/game.js
  var game_exports = {};
  __export(game_exports, {
    C: () => C2,
    G: () => G2,
    GOALS: () => GOALS,
    VIEWS: () => VIEWS,
    bindInput: () => bindInput,
    confirmGhost: () => confirmGhost,
    doUndo: () => doUndo,
    drive: () => drive2,
    getSel: () => getSel,
    home: () => home,
    leaveTitle: () => leaveTitle,
    loadCity: () => loadCity,
    newCity: () => newCity,
    planTown: () => planTown,
    rotateGhost: () => rotateGhost,
    run: () => run,
    sel: () => sel,
    select: () => select,
    setSpeed: () => setSpeed,
    setTool: () => setTool,
    setView: () => setView2,
    step: () => step2,
    titleScene: () => titleScene,
    undoCount: () => undoCount,
    wipe: () => wipe
  });

  // src/save.js
  var save_exports = {};
  __export(save_exports, {
    SLOTS: () => SLOTS,
    connect: () => connect,
    edits: () => edits,
    list: () => list,
    pack: () => pack,
    save: () => save,
    unpack: () => unpack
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
      let n = 1;
      while (n < 255 && a[i + n] === a[i]) n++;
      o.push(n, a[i]);
      i += n;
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
  var KEYS2 = ["name", "day", "money", "sandbox", "hard", "nid", "happy", "lvl", "edu", "tax", "fund", "pol", "loans", "dem", "hist", "disasters", "goal", "areas", "stats", "seed", "pop", "jobs", "tour"];
  var edits = /* @__PURE__ */ new Map();
  function pack() {
    const c = {};
    for (const k of KEYS2) c[k] = C2[k];
    const r1 = (n) => Math.round(n * 10) / 10;
    return { v: 1, map: W.map, at: Date.now(), c, road: rle(W.road), zone: rle(W.zone), tree: rle(W.tree), burnt: rle(W.burnt), own: [...W.own], h: [...edits].flatMap(([k, v]) => [k, Math.round(v * 100) / 100]), b: [...C2.b.values()].map((b) => [b.id, b.s || b.z, b.x, b.y, b.rot, b.lv, b.v, r1(b.pop), r1(b.job), r1(b.hap), b.ab ? 1 : 0, r1(b.bt), b.w, b.d].join()).join(";") };
  }
  function unpack(s, add) {
    generate(s.map);
    reset();
    edits.clear();
    for (const k of KEYS2) if (s.c[k] !== void 0) C2[k] = s.c[k];
    unrle(s.road, W.road);
    unrle(s.zone, W.zone);
    unrle(s.tree, W.tree);
    if (s.burnt) unrle(s.burnt, W.burnt);
    W.own.set(s.own);
    for (let i = 0; i < s.h.length; i += 2) {
      W.H[s.h[i]] = s.h[i + 1];
      edits.set(s.h[i], s.h[i + 1]);
    }
    refreshTiles();
    for (const k in W.ver) W.ver[k]++;
    if (s.b) for (const r of s.b.split(";")) {
      const p = r.split(","), q = p.map(Number), svc = isNaN(q[1]);
      const odd = q[4] % 2;
      add({ id: q[0], ...svc ? { s: p[1] } : { z: q[1] }, x: q[2], y: q[3], rot: q[4], lv: q[5], v: q[6], pop: q[7], job: q[8], hap: q[9], ab: q[10], bt: q[11], w: q[12], d: q[13], fw: odd ? q[13] : q[12], fd: odd ? q[12] : q[13] });
    }
    dirty.net = dirty.cov = dirty.lots = true;
    prime();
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
  async function save(slot, s = pack()) {
    let ok = false;
    const txt = JSON.stringify(s);
    try {
      localStorage.setItem(PRE + slot, txt);
      ok = true;
    } catch {
    }
    if (cloud && !busy[slot] && txt.length < 25e4) {
      busy[slot] = 1;
      try {
        await cloud.collection(base).doc("slot-" + slot).set({ ...meta(s), data: txt });
        ok = true;
      } catch {
      }
      busy[slot] = 0;
    }
    return ok;
  }
  async function list() {
    const out = {};
    for (const k of SLOTS) {
      try {
        const t = localStorage.getItem(PRE + k);
        if (t) {
          const s = JSON.parse(t);
          out[k] = { ...meta(s), get: () => s };
        }
      } catch {
      }
    }
    if (cloud) try {
      const q = await Promise.race([cloud.collection(base).get(), new Promise((_, r) => setTimeout(r, 6e3))]);
      for (const d of q.docs) {
        const m = d.data(), k = d.id.replace("slot-", "");
        if (SLOTS.includes(k) && (!out[k] || out[k].at < m.at)) out[k] = { name: m.name, pop: m.pop, day: m.day, at: m.at, map: m.map, get: () => JSON.parse(m.data) };
      }
    } catch {
    }
    return out;
  }

  // src/ui.js
  var ui_exports = {};
  __export(ui_exports, {
    act: () => act,
    bname: () => bname,
    build: () => build,
    closeAll: () => closeAll,
    closeSheets: () => closeSheets,
    confirmBar: () => confirmBar,
    cost: () => cost,
    enter: () => enter2,
    goal: () => goal,
    inspect: () => inspect,
    levelUp: () => levelUp,
    moveCost: () => moveCost,
    photo: () => photo,
    quality: () => quality,
    refresh: () => refresh,
    refreshSaves: () => refreshSaves,
    showTitle: () => showTitle,
    speed: () => speed,
    tileInfo: () => tileInfo,
    toast: () => toast,
    toolState: () => toolState,
    undoState: () => undoState,
    viewState: () => viewState
  });
  var $2 = (s) => document.querySelector(s);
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
    marks: '<path d="m12 2 3 6.500 7 .8-5.200 4.800L18.200 21 12 17.500 5.800 21l1.400-6.900L2 9.300l7-.8z"/>',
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
  function build() {
    G3 = G2;
    $2("#cats").innerHTML = CATS.map((c) => `<button class="cat" data-a="cat" data-v="${c.k}" data-k="${c.k}" aria-label="${c.n}">${ic2(c.k)}<span>${c.n}</span></button>`).join("") + `<button class="cat" data-a="raze" data-k="raze" id="b-raze" aria-label="Bulldoze">${ic2("raze")}<span>Bulldoze</span></button>`;
    $2("#tools").innerHTML = [["view", "Info views"], ["budget", "Budget"], ["undo", "Undo"], ["photo", "Photo mode"], ["mute", "Sound"], ["menu", "Menu"]].map(([k, n]) => `<button class="rb" data-a="${k === "mute" ? "sound" : k}" id="b-${k}" title="${n}" aria-label="${n}">${ic2(k)}</button>`).join("");
    $2("#spd").innerHTML = [["pause", 0, "Pause"], ["p1", 1, "Normal speed"], ["p2", 2, "Fast"], ["p3", 4, "Very fast"]].map(([k, v, n]) => `<button data-a="speed" data-v="${v}" title="${n}" aria-label="${n}">${ic2(k, 18)}</button>`).join("");
    $2("#chips").innerHTML = `<button class="chip" data-a="budget" title="Treasury">${ic2("coin", 20)}<b id="s-money"></b><i id="s-net"></i></button><button class="chip" data-a="stats" title="Residents">${ic2("people", 20)}<b id="s-pop"></b></button><button class="chip" data-a="viewset" data-v="happy" title="Happiness">${ic2("smile", 20)}<b id="s-hap"></b></button>`;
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
    $2("#title").hidden = true;
    closeAll();
    $2("#toasts").innerHTML = "";
    undoState(0);
    refresh();
  }
  function refresh() {
    const n = C2.inc.net || 0, d = date(), L = LEVELS[C2.lvl - 1], nx = LEVELS[C2.lvl];
    tx2("#s-money", C2.sandbox ? "No limit" : money(C2.money));
    $2("#s-money").classList.toggle("neg", C2.money < 0);
    tx2("#s-net", (n >= 0 ? "+" : "−") + fmt(Math.abs(n)));
    $2("#s-net").className = n < 0 ? "neg" : "pos";
    tx2("#s-pop", fmt(C2.pop));
    tx2("#s-hap", C2.pop ? Math.round(C2.happy) + "%" : "–");
    tx2("#s-name", C2.name);
    tx2("#s-rank", L[1]);
    tx2("#s-next", nx ? `${nx[1]} at ${fmt(nx[0])}` : "Highest rank");
    $2("#s-bar").style.width = nx ? clamp((C2.pop - L[0]) / (nx[0] - L[0]) * 100, 0, 100) + "%" : "100%";
    tx2("#s-date", `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.m]} ${d.d}, year ${d.y}`);
    const h = R.hour, hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10;
    tx2("#s-time", String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0"));
    for (const k of "RCIO") {
      const v = C2.dem[k], e = $2("#d-" + k);
      e.style.height = Math.abs(clamp(v, -100, 100)) / 2 + "%";
      e.classList.toggle("down", v < 0);
    }
    if (sheet === "insp") inspect(getSel(), true);
    else if (sheet === "budget" && tab === "sum") budget2(true);
    if (cat) lockTray();
  }
  var tx2 = (s, t) => {
    const e = $2(s);
    if (e && e.textContent !== t) e.textContent = t;
  };
  function speed(s) {
    document.querySelectorAll("#spd button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.v === s));
  }
  function undoState(n) {
    $2("#b-undo").disabled = !n;
  }
  function openCat(k) {
    if (cat === k && !$2("#tray").hidden) {
      setTool(null);
      closeTray();
      return;
    }
    closeSheets(true);
    cat = k;
    setTool(null);
    let h = "";
    const card = (a, v, name, sub, img, lvl, cost2, tip2) => `<button class="card" data-a="${a}" data-v="${v}" data-l="${lvl || 0}" data-c="${cost2 || 0}" title="${esc(tip2 || "")}"><span class="pic">${img}</span><b>${name}</b><small>${sub}</small></button>`;
    if (k === "roads") h = ROADS.slice(1).map((r) => card("road", r.id, r.name, money(r.cost) + " a tile", roadPic(r.id), [0, 0, 2, 4][r.id], 0, r.text)).join("");
    else if (k === "zones") h = ZONES.slice(1).map((z, i) => card("zone", i + 1, z.name, z.den, `<i class="zp" style="--z:${ZCOL[i + 1]}">${zonePic(i + 1)}</i>`, z.lvl, 0, z.text)).join("") + card("zone", 0, "Clear zone", "removes zoning", `<i class="zp" style="--z:#c9cfcc">${ic2("close", 30)}</i>`, 0, 0, "Erase zoning from empty land.");
    else if (k === "land") h = card("area", 1, "Buy district", money(areaPrice()), ic2("zones", 38), 0, 0, "Expand onto neighbouring land.") + [["tree", "Plant trees", "§12 a tile", "parks"], ["up", "Raise land", "§35 a tile", "land"], ["down", "Lower land", "§35 a tile", "water"], ["flat", "Level land", "§35 a tile", "menu"]].map((a) => card("land", a[0], a[1], a[2], ic2(a[3], 38), 0, 0, { tree: "Soaks up smoke and lifts land value.", up: "Hold to build hills.", down: "Dig below sea level to make water.", flat: "Smooths slopes to the height where you start." }[a[0]])).join("") + [["meteor", "Meteor"], ["tornado", "Tornado"], ["quake", "Earthquake"]].map((a) => card("disaster", a[0], a[1], "disaster", ic2("disaster", 38), 0, 0, "Cause trouble on purpose. Cannot be undone.")).join("");
    else h = Object.entries(S).filter(([, s]) => s.c === k).map(([id, s]) => card("svc", id, s.n, money(s.cost), thumbs[id] ? `<img alt="" src="${thumbs[id]}">` : `<img alt="" data-t="${id}">`, s.lvl, s.cost, s.t)).join("");
    $2("#tray").innerHTML = `<div class="row">${h}</div><p id="tip"></p>`;
    $2("#tray").hidden = false;
    document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));
    lockTray();
    $2("#tray").querySelectorAll("img[data-t]").forEach((im) => thumb("S_" + im.dataset.t).then((u) => {
      thumbs[im.dataset.t] = u;
      im.src = u;
    }));
    const t = { roads: "Drag to lay a road. It carries power and water to everything beside it.", zones: "Drag a box beside a street. Buildings arrive when there is demand.", land: "Expand, plant and shape the land." }[k];
    tipD = t || "Pick a building, then click a spot that touches a street.";
    tip(tipD);
  }
  var tipD = "";
  var tip = (t) => {
    const e = $2("#tip");
    if (e) e.textContent = t;
  };
  function lockTray() {
    document.querySelectorAll("#tray .card").forEach((c) => {
      const lk = !unlocked(+c.dataset.l), id = c.dataset.v, one = c.dataset.a === "svc" && S[id].one && [...C2.b.values()].some((b) => b.s === id);
      c.classList.toggle("lock", lk || !!one);
      c.classList.toggle("poor", !lk && +c.dataset.c > 0 && !afford(+c.dataset.c));
      const s = c.querySelector("small");
      if (!s.dataset.o) s.dataset.o = s.textContent;
      const t = one ? "Built" : lk ? "At " + LEVELS[+c.dataset.l - 1][1].toLowerCase() : s.dataset.o;
      if (s.textContent !== t) s.textContent = t;
    });
  }
  var ZCOL = ["", "#5bbd4f", "#1d8a52", "#4ba5f2", "#2358cf", "#f2b824", "#1bb5ad"];
  var zonePic = (z) => `<svg viewBox="0 0 48 40" width="60" height="50" fill="#fff">${["", '<path d="M8 38V22l10-8 10 8v16zM32 38V26h9v12z"/>', '<path d="M8 38V10h13v28zM25 38V4h14v34z"/>', '<path d="M6 38V18h36v20zM4 18l4-7h32l4 7z"/>', '<path d="M6 38V14h11v24zM19 38V3h12v35zM33 38V18h10v20z"/>', '<path d="M4 38V20l10 6v-6l10 6v-6l10 6V8h8v30z"/>', '<path d="M9 38V6l14-4v36zM26 38V14h13v24z"/>'][z]}</svg>`;
  var roadPic = (t) => `<svg viewBox="0 0 88 60" width="88" height="60"><path fill="#b9b6ac" d="M0 0h88v60H0z"/><path fill="#45484b" d="M0 ${[0, 14, 9, 5][t]}h88v${[0, 32, 42, 50][t]}H0z"/>${t === 1 ? '<path stroke="#fff" stroke-width="2" stroke-dasharray="9 8" d="M0 30h88"/>' : t === 2 ? '<path fill="#5f8a3a" d="M0 27h88v6H0z"/><path stroke="#fff" stroke-width="1.600" stroke-dasharray="9 8" d="M0 18h88M0 42h88"/>' : '<path stroke="#e0b43a" stroke-width="3" d="M0 30h88"/><path stroke="#fff" stroke-width="1.600" stroke-dasharray="9 8" d="M0 14h88M0 22h88M0 38h88M0 46h88"/>'}</svg>`;
  function toolState(t) {
    document.querySelectorAll("#tray .card").forEach((c) => {
      const a = c.dataset.a, v = c.dataset.v;
      c.setAttribute("aria-pressed", !!t && (a === "road" && t.k === "road" && t.t === +v || a === "zone" && t.k === "zone" && t.z === +v || a === "svc" && t.s === v || a === "land" && t.m === v || a === "area" && t.k === "area"));
    });
    $2("#b-raze").setAttribute("aria-pressed", t?.k === "raze");
    confirmBar(false);
    document.body.classList.toggle("tool", !!t);
    legend();
    if (t) tip(t.k === "road" ? ROADS[t.t].text : t.k === "zone" && t.z ? ZONES[t.z].text : t.s ? svcTip(S[t.s]) : tipD);
  }
  var svcTip = (s) => [s.t, s.power && `Makes ${s.power} MW.`, s.water && `Supplies ${fmt(s.water)} kL.`, s.sewage && `Treats ${fmt(s.sewage)} kL.`, s.trash && `Handles ${fmt(s.trash)} t.`, `Upkeep ${money(s.up)} a month.`].filter(Boolean).join(" ");
  function closeTray() {
    cat = null;
    $2("#tray").hidden = true;
    document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", false));
  }
  function confirmBar(on) {
    $2("#conf").hidden = !on;
  }
  function cost(n, why, x, y, cnt2) {
    const e = $2("#cost");
    if (n === null || x === void 0) {
      e.hidden = true;
      return;
    }
    e.hidden = !(n || why);
    e.className = why ? "bad" : "";
    e.textContent = (n ? n < 0 ? "Refund " + money(-n) : money(n) : "") + (n && why ? " · " : "") + (why || "") + (cnt2 > 1 && !why ? ` · ${cnt2} tiles` : "");
    moveCost(x, y);
  }
  function moveCost(x, y) {
    const e = $2("#cost");
    e.style.transform = `translate(${Math.min(x + 18, innerWidth - 250)}px,${Math.max(8, y - 34)}px)`;
  }
  function open(k, h) {
    sheet = k;
    const e = $2("#sheet");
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
      $2("#sheet").hidden = true;
    }
    if (keep && getSel()) select(null);
  }
  function closeAll() {
    closeSheets(true);
    closeTray();
    $2("#modal").hidden = true;
  }
  var head = (t, s = "") => `<header><div><h2>${t}</h2>${s ? `<p>${s}</p>` : ""}</div><button class="x" data-a="close" aria-label="Close">${ic2("close", 20)}</button></header>`;
  var bar = (v, c) => `<span class="bar"><i style="width:${clamp(v, 0, 100)}%;background:${c || (v < 35 ? "#d8402a" : v < 60 ? "#e8a72c" : "#1b8f5a")}"></i></span>`;
  function inspect(b, quiet) {
    if (!b) {
      if (sheet === "insp") {
        sheet = null;
        $2("#sheet").hidden = true;
      }
      return;
    }
    const s = b.s && S[b.s], cap = capOf(b);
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
      if (s.tour) r.push(["Visitors", fmt(s.tour) + " a month"]);
      if (s.home) r.push(["Residents", `${fmt(b.pop)} of ${fmt(s.home)}`]);
      r.push(["Upkeep", money(s.up) + " a month"]);
      h += `<p>${s.t}</p>${prob(b)}<dl>${r.map((a) => `<dt>${a[0]}</dt><dd>${a[1]}</dd>`).join("")}</dl>`;
    } else {
      const occ = b.z <= 2 ? b.pop : b.job;
      h += `${prob(b)}<dl><dt>${b.z <= 2 ? "Residents" : "Workers"}</dt><dd>${fmt(occ)} of ${fmt(cap)}</dd><dt>Happiness</dt><dd>${Math.round(b.hap)}%</dd></dl>${bar(b.hap)}`;
      const t = Object.entries(b.t || {}).filter((a) => Math.abs(a[1]) >= 1).sort((a, c) => c[1] - a[1]);
      if (t.length) h += `<h3>What people here feel</h3><ul class="fac">${t.map(([k, v]) => `<li class="${v > 0 ? "p" : "n"}"><span>${k}</span><i style="--w:${Math.min(50, Math.abs(v) * 2.4)}%"></i><b>${v > 0 ? "+" : "−"}${Math.abs(Math.round(v))}</b></li>`).join("")}</ul>`;
      if (b.lv < 5 && b.need) h += `<h3>Progress to level ${b.lv + 1}</h3>${bar((b.sc || 0) / b.need * 100, "#2b66c9")}<p>${hint2(b)}</p>`;
    }
    open("insp", h + `</div><footer><button class="btn red" data-a="raze-sel">Bulldoze${s ? " and recover " + money(s.cost * 0.25) : ""}</button></footer>`);
  }
  var PR = { road: "No street connection.", power: "No electricity.", water: "No running water.", trash: "Garbage is not being collected.", sewage: "Sewage is backing up.", workers: "Cannot find enough workers.", sad: "Close to moving out." };
  var prob = (b) => b.prob && PR[b.prob] ? `<p class="al">${PR[b.prob]}</p>` : b.s && (!b.pw || !b.wa) ? `<p class="al">${b.pw ? PR.water : PR.power}</p>` : "";
  function hint2(b) {
    if ((b.sc || 0) >= b.need) return "Ready. Work starts once the building is full and content.";
    const a = (k) => avg(b, k) * (C2.capf?.[k] ?? 1);
    const o = b.z <= 2 ? [["a park nearby", 1 - a("park")], ["a school in reach", 1 - a("edu1")], ["health care", 1 - a("health")], ["less pollution", a("pol") * 3], ["a police station", 0.8 - a("police")], ["a high school", C2.pop > 2400 ? 0.95 - a("edu2") : 0]] : b.z <= 4 ? [["more residents around", C2.pop < 5e3 ? 0.8 : 0], ["better transit", 0.8 - a("transit")], ["a nicer location with parks", 1 - b.val], ["educated residents", 0.9 - C2.edu]] : [["educated workers", 1 - C2.edu], ["fire cover", 1 - a("fire")], ["better transit", 0.7 - a("transit")]];
    const t = o.sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => x[0]);
    return `Would help most: ${t.join(" and ")}.`;
  }
  function tileInfo(p) {
  }
  var tab = "sum";
  function budget2(quiet) {
    const m = monthly();
    C2.inc = m;
    let b = "";
    const T = [["sum", "Summary"], ["tax", "Taxes"], ["fund", "Services"], ["pol", "Policies"], ["loan", "Loans"]];
    if (tab === "sum") {
      const inc = [["Homes", m.R], ["Shops", m.C], ["Industry", m.I], ["Offices", m.O], ["Visitors", m.visitors]].filter((a) => a[1]), out = [["Roads", m.roads], ...CATS.filter((c) => m[c.k] && c.k !== "roads").map((c) => [c.n, m[c.k]]), ["City staff", m.staff], ["Policies", m.policy], ["Loan payments", m.loans]].filter((a) => a[1]).sort((a, c) => a[1] - c[1]), mx = Math.max(1, ...inc.map((a) => a[1]), ...out.map((a) => -a[1]));
      const rows = (L, c) => L.map(([n, v]) => `<li><span>${n}</span><i style="--w:${Math.abs(v) / mx * 100}%;--c:${c}"></i><b>${money(Math.abs(v))}</b></li>`).join("") || "<li><span>Nothing yet</span></li>";
      b = `<p class="big ${m.net < 0 ? "neg" : "pos"}">${m.net < 0 ? "−" : "+"}${money(Math.abs(m.net)).replace("−", "")}<small> a month</small></p><h3>Coming in</h3><ul class="rows">${rows(inc, "#1b8f5a")}</ul><h3>Going out</h3><ul class="rows">${rows(out, "#d8402a")}</ul>${chart()}`;
    } else if (tab === "tax") b = "<p>Higher taxes bring money now, but slow growth and sour moods. 9% is neutral.</p>" + [["R", "Homes"], ["C", "Shops"], ["I", "Industry"], ["O", "Offices"]].map(([k, n]) => slider("tax-" + k, n, C2.tax[k], 0, 20, "%", money(m[k]) + " a month")).join("");
    else if (tab === "fund") b = "<p>Cut funding to save money, or overspend to stretch coverage.</p>" + [["safety", "Police and fire"], ["health", "Health"], ["school", "Schools"], ["parks", "Parks"], ["transit", "Transit"], ["roads", "Road upkeep"]].map(([k, n]) => slider("fund-" + k, n, C2.fund[k], 50, 150, "%", money(Math.abs(m[k])) + " a month")).join("");
    else if (tab === "pol") {
      const ok = C2.sandbox || [...C2.b.values()].some((x) => x.s === "cityhall");
      b = (ok ? "<p>Each policy costs a little for every resident.</p>" : '<p class="al">Build a city hall to pass policies.</p>') + Object.entries(POLICIES).map(([k, p]) => `<label class="sw"><input type="checkbox" id="pol-${k}" data-i="pol-${k}" ${C2.pol[k] ? "checked" : ""} ${ok ? "" : "disabled"}><span><b>${p.n}</b><small>${p.t} ${money(C2.pop * p.per)} a month.</small></span></label>`).join("");
    } else b = `<p>You can hold three loans at once.</p>` + LOANS.map((l, i) => `<div class="loan"><span><b>${money(l.sum)}</b><small>${money(l.pay)} a month for ${l.left} months</small></span><button class="btn" data-a="loan" data-v="${i}" ${C2.loans.length >= 3 ? "disabled" : ""}>Borrow</button></div>`).join("") + (C2.loans.length ? "<h3>Outstanding</h3>" + C2.loans.map((l) => `<p>${money(l.pay)} a month, ${l.left} months left</p>`).join("") : "");
    open("budget", head("Budget", C2.sandbox ? "Sandbox: money is unlimited" : "Treasury " + money(C2.money)) + `<nav class="tabs">${T.map(([k, n]) => `<button data-a="tab" data-v="${k}" aria-pressed="${tab === k}">${n}</button>`).join("")}</nav><div class="body">${b}</div>`);
  }
  var slider = (id, n, v, a, z, u, sub) => `<label class="sl"><span>${n}<b id="v-${id}">${v}${u}</b></span><input type="range" id="${id}" data-i="${id}" min="${a}" max="${z}" value="${v}"><small id="m-${id}">${sub}</small></label>`;
  function chart() {
    const H = C2.hist.slice(-60);
    if (H.length < 2) return "";
    const w = 300, h = 84, mk = (k, col, n, f2) => {
      const v = H.map((a) => a[k]), mn = Math.min(0, ...v), mx = Math.max(1, ...v), y = (q) => h - 4 - (q - mn) / (mx - mn) * (h - 10);
      const L = v.map((q, i) => `${i ? "L" : "M"}${(i / (v.length - 1) * w).toFixed(1)} ${y(q).toFixed(1)}`).join("");
      return `<figure><figcaption>${n}<b>${f2(v[v.length - 1])}</b></figcaption><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${L}L${w} ${h}L0 ${h}z" fill="${col}" opacity=".16"/><path d="${L}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></figure>`;
    };
    return `<h3>Last ${H.length} months</h3>` + mk(1, "#2b66c9", "Residents", fmt) + mk(2, "#1b8f5a", "Treasury", money) + mk(3, "#e8792c", "Happiness", (v) => v + "%");
  }
  function stats() {
    const u = C2.util, r = (n, a, z) => {
      const p = z ? a / z * 100 : a > 0 ? 100 : 0;
      return `<li><span>${n}</span><i style="--w:${clamp(p, 0, 100)}%;--c:${p > 98 ? "#d8402a" : p > 85 ? "#e8a72c" : "#2b66c9"}"></i><b>${fmt(a)} / ${fmt(z)}</b></li>`;
    };
    open("stats", head("City report", LEVELS[C2.lvl - 1][1]) + `<div class="body"><dl><dt>Residents</dt><dd>${fmt(C2.pop)}</dd><dt>Workers</dt><dd>${fmt(C2.workers)}</dd><dt>Jobs</dt><dd>${fmt(C2.jobs)}</dd><dt>Unemployed</dt><dd>${fmt(Math.max(0, C2.workers - C2.employed))}</dd><dt>Education</dt><dd>${Math.round(C2.edu * 100)}%</dd><dt>Traffic flow</dt><dd>${C2.flow}%</dd><dt>Visitors a month</dt><dd>${fmt(C2.tour)}</dd><dt>Buildings</dt><dd>${fmt(C2.b.size)}</dd></dl><h3>Demand against supply</h3><ul class="rows">${r("Power, MW", u.pw[0], u.pw[1])}${r("Water, kL", u.wa[0], u.wa[1])}${r("Sewage, kL", u.se[0], u.se[1])}${r("Garbage, t", u.tr[0], u.tr[1])}</ul>${chart()}</div>`);
  }
  function views() {
    open("views", head("Info views") + `<div class="body"><div class="vg"><button data-a="viewset" data-v="" aria-pressed="${!G3.view}">Normal</button>${Object.entries(VIEWS).map(([k, v]) => `<button data-a="viewset" data-v="${k}" aria-pressed="${G3.view === k}">${v[0]}</button>`).join("")}</div></div>`);
  }
  function viewState() {
    document.querySelectorAll(".vg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === G3.view));
    $2("#b-view").setAttribute("aria-pressed", !!G3.view);
    legend();
  }
  function legend() {
    const k = G3.autoView || G3.view, e = $2("#legend");
    e.hidden = !k;
    if (!k) return;
    const v = VIEWS[k], r = RAMP[v[1]];
    e.innerHTML = `<b>${v[0]}</b><span>${v[2]}</span><i style="background:linear-gradient(90deg,${r.map((c) => `rgb(${c})`).join()})"></i><span>${v[3]}</span>`;
  }
  async function menu() {
    open("menu", head("Menu", esc(C2.name)) + `<div class="body"><label class="tf">City name<input id="cname" data-i="name" maxlength="28" value="${esc(C2.name)}"></label><h3>Saved cities</h3><div id="slots"><p>Looking for saves…</p></div><div class="two"><button class="btn" data-a="export">Export file</button><label class="btn">Import file<input type="file" id="imp" data-i="import" accept=".json,application/json" hidden></label></div><h3>Graphics</h3><div class="vg" id="qual">${qbtn()}</div><label class="sw"><input type="checkbox" id="o-tilt" data-i="tilt" ${R.tilt ? "checked" : ""}><span><b>Miniature look</b><small>Soft focus at the edges, like a scale model.</small></span></label><h3>Time of day</h3><div class="vg">${[["cycle", "Moves"], ["9.5", "Morning"], ["13", "Noon"], ["18.1", "Sunset"], ["21.5", "Night"]].map(([k, n]) => `<button data-a="tod" data-v="${k}" aria-pressed="${R.dayMode === k}">${n}</button>`).join("")}</div><label class="sw"><input type="checkbox" id="o-wea" data-i="weather" ${G3.weather ? "checked" : ""}><span><b>Weather and seasons</b><small>Rain, cloud and winter snow.</small></span></label><label class="sw"><input type="checkbox" id="o-dis" data-i="disasters" ${C2.disasters ? "checked" : ""}><span><b>Random disasters</b><small>Rare, once the city passes 2,500 residents.</small></span></label><label class="sw"><input type="checkbox" id="o-mus" data-i="music" ${snd.music ? "checked" : ""}><span><b>Music</b><small>Plays when sound is on.</small></span></label><h3>Controls</h3><dl class="keys"><dt>Move</dt><dd>Drag, WASD or arrows</dd><dt>Turn and tilt</dt><dd>Right-drag, Q and E</dd><dt>Zoom</dt><dd>Wheel or pinch</dd><dt>Pause, speed</dt><dd>Space, 1 2 3</dd><dt>Bulldoze</dt><dd>B</dd><dt>Turn a building</dt><dd>R</dd><dt>Bend a road the other way</dt><dd>Shift</dd><dt>Hide the interface</dt><dd>H</dd></dl><h3>Street mode</h3><dl class="keys"><dt>Drive or walk</dt><dd>WASD or arrows</dd><dt>Look around</dt><dd>Mouse</dd><dt>Get in or out</dt><dd>E</dd><dt>Change view</dt><dd>V</dd><dt>Handbrake or jump</dt><dd>Space</dd><dt>Run</dt><dd>Shift</dd><dt>Back to planning</dt><dd>M</dd></dl><div class="two"><button class="btn red" data-a="totitle">Leave city</button><claude-share></claude-share></div></div>`);
    slots("#slots", true);
  }
  var qbtn = () => ["low", "medium", "high", "ultra"].map((q) => `<button data-a="qual" data-v="${q}" aria-pressed="${R.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join("");
  function quality() {
    const e = $2("#qual");
    if (e) e.innerHTML = qbtn();
    toast("Graphics set to " + R.quality + " to keep things smooth.", "", "qual");
  }
  var found = {};
  async function slots(sel2, canSave) {
    found = await list();
    const e = $2(sel2);
    if (!e) return;
    const ago = (t) => {
      const m = (Date.now() - t) / 6e4;
      return m < 2 ? "just now" : m < 60 ? Math.round(m) + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago";
    };
    const L = SLOTS.filter((k) => canSave || found[k]);
    e.innerHTML = L.map((k) => {
      const s = found[k];
      return `<div class="slot"><span><b>${s ? esc(s.name) : k === "auto" ? "Autosave" : "Empty slot " + esc(k)}</b><small>${s ? `${fmt(+s.pop || 0)} residents, ${k === "auto" ? "autosaved" : "saved"} ${ago(+s.at || 0)}` : k === "auto" ? "Saves itself as you play" : ""}</small></span>${canSave && k !== "auto" ? `<button class="btn" data-a="save" data-v="${k}">Save</button>` : ""}${s ? `<button class="btn" data-a="load" data-v="${k}">Load</button>` : ""}</div>`;
    }).join("") || "<p>No saved cities yet.</p>";
    return found;
  }
  function levelUp(n, L) {
    const un = [...ZONES.slice(1).filter((z) => z.lvl === n).map((z) => z.name), ...ROADS.slice(1).filter((r, i) => [0, 2, 4][i] === n).map((r) => r.name), ...Object.values(S).filter((s) => s.lvl === n).map((s) => s.n)];
    const m = $2("#modal");
    m.innerHTML = `<div class="limit"><h2>${esc(C2.name)}</h2><p>${esc(L[1])}</p><p class="pop">Pop. ${fmt(C2.pop)}</p></div><div class="after">${L[2] && !C2.sandbox ? `<p>Grant received: <b>${money(L[2])}</b></p>` : ""}${un.length ? `<p>Now available: ${un.join(", ")}.</p>` : ""}<button class="btn go" data-a="modal">Carry on</button></div>`;
    m.hidden = false;
    clearTimeout(levelUp.t);
    levelUp.t = setTimeout(() => m.hidden = true, 14e3);
  }
  function toast(t, tone2 = "", key2, b) {
    const box = $2("#toasts");
    if (key2) box.querySelector(`[data-key="${key2}"]`)?.remove();
    const e = document.createElement("div");
    e.className = "toast " + tone2;
    e.dataset.key = key2 || "";
    e.textContent = t;
    if (b) {
      const g = document.createElement("button");
      g.textContent = "Go there";
      g.onclick = () => {
        R.c.tx = b.x + b.w / 2 - 64;
        R.c.tz = b.y + b.d / 2 - 64;
        R.c.tdist = 16;
      };
      e.append(g);
    }
    box.append(e);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => e.remove(), tone2 === "bad" ? 9e3 : 5500);
  }
  function goal(g, p) {
    const e = $2("#goal");
    if (!g) {
      e.hidden = true;
      return;
    }
    e.hidden = false;
    tx2("#g-t", g[0]);
    tx2("#g-r", g[2] && !C2.sandbox ? "Grant " + money(g[2]) : "");
    $2("#g-b").style.width = p * 100 + "%";
    e.dataset.v = g[3];
  }
  function photo(on) {
    G3.photo = on;
    document.body.classList.toggle("photo", on);
    if (on) {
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
    else if (a === "st-horn") horn();
    else if (a === "cat") openCat(v);
    else if (a === "road") {
      if (locked2(el)) return;
      setTool({ k: "road", t: +v });
    } else if (a === "zone") {
      if (locked2(el)) return;
      setTool({ k: "zone", z: +v });
    } else if (a === "svc") {
      if (locked2(el)) return;
      setTool({ k: "place", s: v });
    } else if (a === "land") setTool({ k: "land", m: v });
    else if (a === "area") {
      setTool({ k: "area" });
      R.c.tdist = Math.max(R.c.tdist, 85);
      tip(`Next district costs ${money(areaPrice())}. You own ${C2.areas} and may own ${areasAllowed()} at this rank.`);
    } else if (a === "disaster") {
      closeTray();
      ev.disaster(v);
    } else if (a === "raze") {
      const on = G3.tool?.k === "raze";
      closeTray();
      closeSheets(true);
      setTool(on ? null : { k: "raze" });
    } else if (a === "raze-sel") {
      const b = getSel();
      if (b) {
        if (b.s) {
          C2.money += C2.sandbox ? 0 : S[b.s].cost * 0.25;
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
      $2("#sheet").dataset.k = "";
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
      $2("#b-mute").innerHTML = ic2(snd.on ? "snd" : "mute");
      $2("#b-mute").setAttribute("aria-pressed", snd.on);
    } else if (a === "close") {
      if (sheet === "insp") select(null);
      sheet = null;
      $2("#sheet").hidden = true;
    } else if (a === "modal") {
      $2("#modal").hidden = true;
    } else if (a === "save") {
      C2.name = C2.name || "My city";
      el.disabled = true;
      el.textContent = "Saving";
      save(v).then((ok) => {
        toast(ok ? "City saved." : "Could not save here. Use Export file instead.", ok ? "good" : "bad", "save");
        slots("#slots", true);
      });
    } else if (a === "load") {
      try {
        const d = found[v].get();
        setTimeout(() => {
          leaveTitle();
          loadCity(d);
        }, 20);
      } catch {
        toast("That save could not be read.", "bad", "save");
      }
    } else if (a === "export") exportFile();
    else if (a === "qual") {
      R.auto = false;
      setQuality(v);
      $2("#qual").innerHTML = qbtn();
    } else if (a === "tod") {
      R.dayMode = v;
      if (v !== "cycle") R.hour = +v;
      document.querySelectorAll("[data-a=tod]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v));
    } else if (a === "cbuild") confirmGhost();
    else if (a === "crot") rotateGhost();
    else if (a === "ccancel") setTool(null);
    else if (a === "goal") {
      const k = $2("#goal").dataset.v;
      if (k && cat !== k) openCat(k);
    } else if (a === "totitle") {
      save("auto").then(() => {
        closeAll();
        showTitle();
      });
    } else if (a === "new") {
      $2("#t-main").hidden = true;
      $2("#t-new").hidden = false;
    } else if (a === "back") {
      $2("#t-main").hidden = false;
      $2("#t-new").hidden = $2("#t-load").hidden = true;
    } else if (a === "loadlist") {
      $2("#t-main").hidden = true;
      $2("#t-load").hidden = false;
      slots("#t-slots", false);
    } else if (a === "opt") {
      opt[el.dataset.g] = v;
      document.querySelectorAll(`[data-g="${el.dataset.g}"]`).forEach((b) => b.setAttribute("aria-pressed", b === el));
      if (el.dataset.g === "map") tx2("#map-t", MAPS[v].text);
    } else if (a === "start") {
      const n = $2("#nname").value.trim() || "New Brightwater";
      $2("#go").textContent = "Surveying the land…";
      setTimeout(() => {
        leaveTitle();
        newCity({ ...opt, name: n });
        $2("#go").textContent = "Found the city";
      }, 40);
    } else if (a === "cont") {
      const s0 = Object.entries(found).sort((x, y) => y[1].at - x[1].at)[0];
      if (s0) act("load", s0[0]);
    }
  }
  var opt = { map: "delta", start: "empty", mode: "normal" };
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
      $2("#sheet").hidden = true;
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
      tx2("#m-" + k, money(monthly()[k[4]]) + " a month");
    } else if (k.startsWith("fund-")) {
      const q = k.slice(5);
      C2.fund[q] = +e.value;
      dirty.cov = true;
      tx2("#v-" + k, e.value + "%");
      tx2("#m-" + k, money(Math.abs(monthly()[q])) + " a month");
    } else if (k.startsWith("pol-")) C2.pol[k.slice(4)] = e.checked;
    else if (k === "name") C2.name = e.value.slice(0, 28);
    else if (k === "tilt") R.tilt = e.checked ? 1 : 0;
    else if (k === "weather") {
      G3.weather = e.checked;
    } else if (k === "disasters") C2.disasters = e.checked;
    else if (k === "music") snd.music = e.checked;
    else if (k === "import") {
      const f2 = e.files[0];
      if (f2) f2.text().then((t) => {
        const s = JSON.parse(t);
        if (!s.c || !MAPS[s.map]) throw 0;
        leaveTitle();
        loadCity(s);
      }).catch(() => toast("That file is not a Brightwater city.", "bad", "save"));
    }
  }
  async function exportFile() {
    const t = JSON.stringify(pack()), n = (C2.name.replace(/[^\w -]/g, "") || "city") + ".json";
    try {
      const d = await window.claude?.use?.("downloads");
      if (d) {
        await d.save({ filename: n, data: t });
        return;
      }
    } catch {
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([t], { type: "application/json" }));
    a.download = n;
    a.click();
  }
  function showTitle() {
    document.body.dataset.s = "title";
    $2("#title").hidden = false;
    $2("#t-main").hidden = false;
    $2("#t-new").hidden = $2("#t-load").hidden = true;
    titleScene();
    refreshSaves();
  }
  async function refreshSaves() {
    found = await list();
    const n = Object.keys(found).length;
    $2("#t-cont").hidden = $2("#t-loadb").hidden = !n;
    if (n) {
      const s = Object.values(found).sort((a, b) => b.at - a.at)[0];
      tx2("#t-cn", s.name);
    }
  }

  // src/game.js
  var pools = /* @__PURE__ */ new Map();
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
    let p = pools.get(id);
    if (!p) pools.set(id, p = new Pool(R.scene, model(id).geo, R.city, 8));
    b.pool = p;
    p.add(b);
    const t = b.s ? [1, 1, 1] : TINT[ZONES[b.z].k][Math.floor(b.seed * 97) % TINT[ZONES[b.z].k].length];
    p.data(b.slot, ...t, b.seed);
    pose(b);
    state(b);
    watchB(b, model(id));
    smokeD = true;
  }
  function pose(b) {
    b.pool.put(b.slot, b.x + b.w / 2 - HALF, b.h, b.y + b.d / 2 - HALF, b.rot * Math.PI / 2, 1, Math.max(0.03, b.bt), 1);
  }
  function state(b) {
    b.pool.state(b.slot, b.pw && !b.ab ? 1 : 0, b.ab ? 0.62 : b.fire ? 0.35 : 0, sel === b ? 1 : 0, b.fire ? 1 : 0);
  }
  function hide(b) {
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
      pose(b);
      state(b);
    }
    if (b.bt >= 1) building.delete(b);
  };
  ev.remodel = (b, up) => {
    hide(b);
    show(b);
    if (up > 0 && G2.on) for (let i = 0; i < 14; i++) emit(b.x + Math.random() * b.w - HALF, b.h + Math.random() * mod(b).h, b.y + Math.random() * b.d - HALF, { vy: 0.5, s: 0.03, g: 0.02, l: 1.3, c: 1.3, a: 0.8 });
  };
  ev.path = (p, k) => notePath(p, k);
  ev.notify = (t, tone2, k) => {
    if (G2.on) {
      toast(t, tone2, k);
      play(tone2 === "bad" ? "no" : "note");
    }
  };
  ev.fire = (b) => {
    if (G2.on) {
      toast("Fire reported at a " + bname(b).toLowerCase() + ".", "bad", "fire", b);
      play("alarm");
    }
  };
  ev.level = (n, L) => {
    if (!G2.on) return;
    levelUp(n, L);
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
  var G2 = { on: false, speed: 1, tool: null, view: "", last: 1, hover: null, photo: false, rot: 0, weather: true };
  var getSel = () => sel;
  function select(b) {
    const o = sel;
    sel = b;
    if (o?.pool) state(o);
    if (b?.pool) state(b);
    inspect(b);
  }
  function wipe() {
    abort();
    G2.on = false;
    undo.length = 0;
    select(null);
    for (const p of pools.values()) p.clear();
    building.clear();
    clearAgents();
    C2.b?.clear();
    edits.clear();
    setTool(null);
    setView2("");
    R.shake = 0;
  }
  function newCity(o) {
    wipe();
    generate(o.map);
    reset({ name: o.name || "New Brightwater", sandbox: o.mode === "sandbox", hard: o.mode === "hard" ? 1.3 : o.mode === "easy" ? 0.6 : 1, money: o.mode === "easy" ? 12e4 : o.mode === "hard" ? 45e3 : 7e4, seed: Math.random() * 1e6 | 0 });
    if (o.start === "town") {
      planTown(1);
      C2.goal = 99;
    }
    begin();
    home(o.start === "town" ? 34 : 26);
  }
  function loadCity(s) {
    wipe();
    unpack(s, (b) => {
      b.seed = hash2(b.x, b.y, b.id);
      b.h = lotHeight(b.x, b.y, b.w, b.d);
      b.trash = b.bad = b.fire = 0;
      b.prob = "";
      b.pw = b.wa = 1;
      for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) W.bid[idx(i, j)] = b.id;
      C2.b.set(b.id, b);
      show(b);
      if (b.bt < 1) building.add(b);
    });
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
    let x = 0, y = 0, n = 0;
    for (const b of C2.b.values()) {
      x += b.x;
      y += b.y;
      n++;
    }
    Object.assign(R.c, { tx: n ? x / n - HALF : 44 - HALF, tz: n ? y / n - HALF : 0, tyaw: 0.62, tpitch: 0.8, tdist: d });
  }
  function setSpeed(s) {
    G2.speed = s;
    if (s) G2.last = s;
    speed(s);
  }
  function planTown(size) {
    const big = size > 1;
    if (big) {
      W.own.fill(1);
      C2.areas = 16;
    }
    const cx = 48, cy = 64, x0 = big ? 21 : 37, x1 = big ? 116 : 60, y0 = big ? 22 : 49, y1 = big ? 106 : 80, step3 = big ? 7 : 6;
    W.ver.own++;
    const free = (x, y) => owned(x, y) && !W.hwy[idx(x, y)] && !roadOk(x, y, 1) && !W.water[idx(x, y)];
    const lay = (x, y, t) => {
      if (free(x, y) && W.road[idx(x, y)] < t) setRoad(x, y, t);
    };
    const col = [], row = [];
    for (let x = cx; x >= x0; x -= step3) col.push(x);
    for (let x = cx + step3; x <= x1; x += step3) col.push(x);
    for (let y = cy; y >= y0; y -= step3) row.push(y);
    for (let y = cy + step3; y <= y1; y += step3) row.push(y);
    const main = big ? [cy, cy - step3 * 3, cy + step3 * 3] : [cy], mainX = big ? [cx, cx + step3 * 3, cx - step3 * 2, cx + step3 * 7] : [cx];
    const bridge = (x, y, t) => {
      if (owned(x, y) && !W.hwy[idx(x, y)]) setRoad(x, y, t);
    };
    const xs = [Math.min(...col), Math.max(...col)], ys = [Math.min(...row), Math.max(...row)];
    for (const y of row) for (let x = xs[0]; x <= xs[1]; x++) {
      const m = main.includes(y);
      if (m && big) {
        if (!roadOk(x, y, 2) || W.water[idx(x, y)]) {
          if (corner(x, y) > -2.2) bridge(x, y, 2);
        }
      } else lay(x, y, m ? 2 : 1);
    }
    for (const x of col) for (let y = ys[0]; y <= ys[1]; y++) lay(x, y, mainX.includes(x) ? 2 : 1);
    if (!big) for (let x = 41; x < 48; x++) lay(x, 64, 2);
    trimRoads();
    const P3 = (s, px2, py2, rmax = 26) => {
      let best = null, bd = 1e9;
      const c = S[s];
      for (let y = Math.max(0, py2 - rmax); y < Math.min(N, py2 + rmax); y++) for (let x = Math.max(0, px2 - rmax); x < Math.min(N, px2 + rmax); x++) {
        const d = Math.hypot(x - px2, y - py2);
        if (d >= bd) continue;
        for (const r of c.w === c.d ? [0] : [0, 1]) {
          const w = r ? c.d : c.w, h = r ? c.w : c.d;
          if (fits(x, y, w, h)) continue;
          const k = frontage(x, y, w, h);
          if (k < 0 || c.w !== c.d && k % 2 !== r) continue;
          if (c.shore && !nearWater(x, y, w, h)) continue;
          bd = d;
          best = [x, y, k];
        }
      }
      if (best) {
        place(s, ...best, true);
      }
    };
    if (big) {
      [["spire", 62, 58], ["wheel", 70, 80], ["stadium", 36, 88], ["cityhall", 50, 60], ["museum", 60, 74], ["university", 34, 42], ["hospital", 44, 74], ["garden", 56, 50], ["policehq", 55, 68], ["firehq", 40, 58], ["high", 60, 90], ["high", 40, 34], ["park2", 52, 78], ["park2", 66, 64], ["park2", 38, 70], ["sports", 30, 58], ["school", 34, 80], ["school", 56, 36], ["school", 100, 66], ["clinic", 98, 54], ["fire", 100, 74], ["police", 96, 62], ["park2", 96, 70], ["metro", 49, 66], ["metro", 63, 66], ["metro", 49, 46], ["bus", 46, 84], ["plaza", 54, 62], ["plaza", 58, 66], ["plaza", 47, 57], ["park1", 60, 60], ["park1", 44, 66], ["park1", 70, 70], ["nuclear", 20, 100, 40], ["pump", 74, 94], ["pump", 74, 34], ["pump", 74, 50], ["pump", 74, 60], ["sewage", 24, 92], ["sewage", 27, 98], ["sewage", 22, 84], ["recycle", 26, 70], ["recycle", 24, 76], ["incinerator", 22, 62], ["wind", 90, 22], ["wind", 94, 24], ["wind", 98, 22], ["wind", 102, 25], ["solar", 106, 90]].forEach((a) => P3(...a));
    } else [["coal", 37, 50], ["watertower", 60, 50], ["watertower", 59, 79], ["watertower", 37, 79], ["watertower", 60, 66], ["watertower", 37, 70], ["wind", 60, 56], ["wind", 60, 72], ["wind", 37, 58], ["sewage", 38, 78], ["landfill", 42, 50], ["fire", 50, 67], ["police", 46, 67], ["clinic", 52, 58], ["school", 46, 73], ["park2", 50, 60], ["park1", 55, 69], ["play", 43, 73], ["plaza", 49, 63]].forEach((a) => P3(...a));
    const dist2 = (x, y) => Math.min(Math.hypot(x - 54, y - 63), big ? Math.hypot(x - 98, y - 64) * 1.7 + 6 : 99);
    for (let y = y0 - 3; y <= y1 + 3; y++) for (let x = x0 - 3; x <= x1 + 3; x++) {
      if (!owned(x, y)) continue;
      const i = idx(x, y);
      if (W.road[i] || W.bid[i] || W.water[i] || !W.build[i]) continue;
      let z;
      const d = dist2(x, y), n = hash2(Math.floor((x - cx + 70) / step3), Math.floor((y - cy + 70) / step3), 4);
      if (big) z = x < 31 && y > 52 ? 5 : d < 11 ? n < 0.5 ? 6 : 4 : d < 19 ? n < 0.3 ? 4 : n < 0.5 ? 6 : 2 : d < 29 ? n < 0.16 ? 3 : 2 : n < 0.12 ? 3 : 1;
      else z = y < 55 ? 5 : y < 61 ? n < 0.75 ? 3 : 0 : n < 0.14 && d < 14 ? 3 : 1;
      W.zone[i] = z;
    }
    W.ver.zone++;
    W.ver.tree++;
    const skyline = (b) => {
      const d = dist2(b.x + b.w / 2, b.y + b.d / 2);
      return big ? 5.6 - d / 8.5 + (b.seed - 0.5) * 2.2 : 1.2 + b.seed;
    };
    fill(skyline, big ? 0.9 : 0.7);
    for (let i = 0; i < N * N; i++) if (W.zone[i] && !W.bid[i] && big && hash2(i, 5) < 0.6) W.tree[i] = 1;
    C2.fast = true;
    for (let i = 0; i < (big ? 14 : 12); i++) dayTick();
    if (!big) {
      C2.lvl = 1;
      while (C2.lvl < LEVELS.length && C2.pop >= LEVELS[C2.lvl][0]) C2.lvl++;
      C2.day = 0;
      C2.month = {};
      C2.money = C2.hard < 1 ? 9e4 : 55e3;
    }
    C2.fast = false;
    W.ver.tree++;
    building.clear();
  }
  function trimRoads() {
    const seen3 = new Uint8Array(N * N), st = [idx(40, 64)];
    seen3[st[0]] = 1;
    while (st.length) {
      const c = st.pop(), x = c % N, y = c / N | 0;
      for (let k = 0; k < 4; k++) {
        const a = x + DX[k], b = y + DY[k];
        if (inMap(a, b)) {
          const j = idx(a, b);
          if (W.road[j] && !seen3[j]) {
            seen3[j] = 1;
            st.push(j);
          }
        }
      }
    }
    for (let i = 0; i < N * N; i++) if (W.road[i] && !seen3[i] && !W.hwy[i]) W.road[i] = 0;
    for (let q = 0; q < 8; q++) for (let i = 0; i < N * N; i++) {
      if (!W.road[i] || W.hwy[i]) continue;
      const x = i % N, y = i / N | 0;
      let n = 0;
      for (let k = 0; k < 4; k++) if (inMap(x + DX[k], y + DY[k]) && W.road[idx(x + DX[k], y + DY[k])]) n++;
      if (n < 2 && W.water[i]) W.road[i] = 0;
    }
    W.ver.road++;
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
    if (u.tiles) {
      for (const [i, r, z, t] of u.tiles) {
        if (W.bid[i] && r) continue;
        W.road[i] = r;
        if (!W.road[i]) W.zone[i] = z;
        W.tree[i] = t;
      }
      dirty.net = dirty.cov = dirty.lots = true;
      W.ver.road++;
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
    if (!C2.sandbox) C2.money += u.cost;
    play("tap");
  }
  var undoCount = () => undo.length;
  function setTool(t) {
    G2.tool = t;
    drag = null;
    G2.gp = null;
    ghost(null);
    showTiles(null);
    cost(null);
    R.gridT = t ? t.k === "road" || t.k === "place" || t.k === "land" ? 0.8 : 1 : 0;
    R.zoneT = t && (t.k === "zone" || t.k === "road" || t.k === "place") ? 1 : 0;
    if (t?.k === "place") {
      const c = S[t.s];
      G2.autoView = c.cov ? c.cov[0] : c.park ? "park" : c.pol && c.pol[1] > 0.5 ? "pol" : "";
    } else if (t) G2.autoView = t.k === "road" && t.up ? "traffic" : "";
    else G2.autoView = "";
    G2.viewD = true;
    if (t) select(null);
    toolState(t);
  }
  function setView2(v) {
    G2.view = v;
    G2.viewD = true;
    viewState(v);
  }
  var VIEWS = { traffic: ["Traffic", "bad", "Free", "Jammed"], happy: ["Happiness", "good", "Miserable", "Delighted"], value: ["Land value", "good", "Low", "High"], pol: ["Pollution", "bad", "Clean", "Toxic"], noise: ["Noise", "bad", "Quiet", "Loud"], crime: ["Crime", "bad", "Safe", "Rough"], fire: ["Fire cover", "cover", "None", "Full"], police: ["Police cover", "cover", "None", "Full"], health: ["Health cover", "cover", "None", "Full"], edu1: ["Primary schools", "cover", "None", "Full"], edu2: ["High schools", "cover", "None", "Full"], edu3: ["University", "cover", "None", "Full"], transit: ["Transit", "cover", "None", "Full"], park: ["Parks", "good", "Bare", "Green"], level: ["Building level", "good", "Level 1", "Level 5"] };
  var vf = new Float32Array(N * N);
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
        for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) vf[idx(i, j)] = q;
      }
      a = vf;
      al = (i) => {
        const b = W.bid[i] && C2.b.get(W.bid[i]);
        return b && !b.s ? 0.95 : 0;
      };
    } else if (v === "traffic") al = (i) => W.road[i] ? 1 : 0;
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
  function line(a, b, flip) {
    const L = [], dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y), h = flip !== Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    let x = a.x, y = a.y;
    L.push([x, y]);
    if (h) {
      while (x !== b.x) {
        x += dx;
        L.push([x, y]);
      }
      while (y !== b.y) {
        y += dy;
        L.push([x, y]);
      }
    } else {
      while (y !== b.y) {
        y += dy;
        L.push([x, y]);
      }
      while (x !== b.x) {
        x += dx;
        L.push([x, y]);
      }
    }
    return L;
  }
  var rect = (a, b) => {
    const L = [];
    for (let y = Math.max(0, Math.min(a.y, b.y)); y <= Math.min(N - 1, Math.max(a.y, b.y)); y++) for (let x = Math.max(0, Math.min(a.x, b.x)); x <= Math.min(N - 1, Math.max(a.x, b.x)); x++) L.push([x, y]);
    return L;
  };
  var nearRoad = (x, y) => {
    for (let r = 1; r <= 3; r++) for (let k = 0; k < 4; k++) {
      const a = x + DX[k] * r, b = y + DY[k] * r;
      if (inMap(a, b)) {
        const q = W.road[idx(a, b)];
        if (q && q < 3) return true;
      }
    }
    return false;
  };
  function plan(t, a, b, flip) {
    const o = { list: [], cost: 0, why: "", show: [] };
    if (t.k === "road") {
      for (const [x, y] of line(a, b, flip)) {
        const e = roadOk(x, y, t.t);
        if (e === "same" || inMap(x, y) && W.hwy[idx(x, y)]) {
          o.show.push([x, y, DIM]);
          continue;
        }
        if (e) {
          o.why = e;
          o.show.push([x, y, NO]);
          o.stop = true;
        } else {
          o.list.push([x, y]);
          o.cost += roadCost(x, y, t.t);
          o.show.push([x, y, OK]);
        }
      }
      if (o.stop) {
        const i = o.show.findIndex((s) => s[2] === NO);
        const keep = new Set(o.show.slice(0, i).map((s) => s[0] + "," + s[1]));
        o.list = o.list.filter((s) => keep.has(s[0] + "," + s[1]));
        o.cost = o.list.reduce((s, [x, y]) => s + roadCost(x, y, t.t), 0);
      }
    } else if (t.k === "zone") {
      const c = t.z ? ZC[t.z] : [1, 0.5, 0.4];
      let far = 0;
      for (const [x, y] of rect(a, b)) {
        const i = idx(x, y);
        if (!owned(x, y) || W.road[i] || W.water[i]) continue;
        if (!t.z) {
          if (W.zone[i]) {
            o.list.push([x, y]);
            o.show.push([x, y, c]);
          }
          continue;
        }
        const g = W.bid[i] ? C2.b.get(W.bid[i]) : null;
        if (!W.build[i] || g && g.s || g && g.z === t.z || W.zone[i] === t.z) continue;
        if (!nearRoad(x, y)) {
          far++;
          o.show.push([x, y, DIM]);
          continue;
        }
        o.list.push([x, y]);
        o.cost += ZONES[t.z].cost;
        o.show.push([x, y, c]);
      }
      if (!o.list.length) o.why = !owned(b.x, b.y) ? "You do not own this land yet" : far ? "Zones must be within 3 tiles of a street" : t.z ? "Nothing to zone here" : "No zoning here";
    } else if (t.k === "raze") {
      const bs = /* @__PURE__ */ new Set();
      for (const [x, y] of rect(a, b)) {
        const i = idx(x, y);
        if (!owned(x, y)) continue;
        const g = at(x, y);
        if (g) {
          bs.add(g);
          o.show.push([x, y, NO]);
        } else if (W.road[i] && !W.hwy[i]) {
          o.list.push([x, y]);
          o.show.push([x, y, NO]);
        } else if (W.tree[i] || W.burnt[i]) {
          o.list.push([x, y]);
          o.show.push([x, y, [1, 0.6, 0.3]]);
        }
      }
      o.b = [...bs];
      o.cost = -o.b.reduce((s, g) => s + (g.s ? S[g.s].cost * 0.25 : 0), 0) + o.b.filter((g) => g.z && !g.ab).length * 20;
      for (const g of o.b) for (let j = g.y; j < g.y + g.d; j++) for (let i = g.x; i < g.x + g.w; i++) o.show.push([i, j, NO]);
      if (!o.show.length) o.why = owned(b.x, b.y) ? "Nothing to clear here" : "You do not own this land yet";
    } else if (t.k === "land") {
      const r = t.m === "tree" ? 1 : 1;
      for (const [x, y] of rect({ x: b.x - r, y: b.y - r }, { x: b.x + r, y: b.y + r })) {
        const i = idx(x, y);
        if (!owned(x, y)) {
          o.why = "You do not own this land yet";
          continue;
        }
        if (t.m === "tree") {
          if (!W.road[i] && !W.bid[i] && !W.water[i] && W.tree[i] < 2) {
            o.list.push([x, y]);
            o.cost += 12;
            o.show.push([x, y, OK]);
          }
        } else if (W.road[i] || W.bid[i]) o.show.push([x, y, NO]);
        else {
          o.list.push([x, y]);
          o.cost += 35;
          o.show.push([x, y, OK]);
        }
      }
      if (o.list.length) o.why = "";
    } else if (t.k === "area") {
      const ax = b.x / AREA | 0, ay = b.y / AREA | 0;
      o.area = ay * 4 + ax;
      if (W.own[o.area]) o.why = "You already own this district";
      else {
        let adj = false;
        for (let k = 0; k < 4; k++) {
          const x = ax + DX[k], y = ay + DY[k];
          if (x >= 0 && y >= 0 && x < 4 && y < 4 && W.own[y * 4 + x]) adj = true;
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
  var snap = (L) => L.map(([x, y]) => {
    const i = idx(x, y);
    return [i, W.road[i], W.zone[i], W.tree[i]];
  });
  function commit(t, o) {
    if (o.poor || o.why && !o.list.length && !o.b?.length) {
      if (o.why) {
        toast(o.why, "warn", "tool");
        play("no");
      }
      return;
    }
    if (t.k === "road") {
      if (!o.list.length) return;
      const u = snap(o.list);
      for (const [x, y] of o.list) setRoad(x, y, t.t);
      pay(o.cost, "Construction");
      pushUndo({ tiles: u, cost: o.cost });
      play("road");
      if (o.why) toast(o.why, "warn", "tool");
    } else if (t.k === "zone") {
      const u = snap(o.list);
      for (const [x, y] of o.list) {
        const g = at(x, y);
        if (g && !g.s && t.z) removeB(g);
        W.zone[idx(x, y)] = t.z;
      }
      pay(o.cost, "Construction");
      dirty.lots = true;
      W.ver.zone++;
      pushUndo({ tiles: u, cost: o.cost });
      play("zone");
    } else if (t.k === "raze") {
      if (!o.list.length && !o.b.length) return;
      const u = snap(o.list);
      for (const b of o.b) removeB(b);
      for (const [x, y] of o.list) {
        const i = idx(x, y);
        if (W.road[i]) setRoad(x, y, 0);
        W.tree[i] = 0;
        W.burnt[i] = 0;
      }
      W.ver.tree++;
      pay(o.cost, "Construction");
      if (!o.b.length) pushUndo({ tiles: u, cost: 0 });
      play("raze");
    } else if (t.k === "area") {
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
  function landStroke(t, b, dt) {
    if ((landT -= dt) > 0) return;
    landT = 0.11;
    const o = plan(t, b, b);
    if (!o.list.length || o.poor) return;
    pay(o.cost, "Construction");
    if (t.m === "tree") {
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
        if (inMap(a, c) && (W.road[idx(a, c)] || W.bid[idx(a, c)])) ok = false;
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
      W.H[k] = t.m === "up" ? Math.min(9, W.H[k] + 0.16 * w) : t.m === "down" ? Math.max(-2, W.H[k] - 0.16 * w) : W.H[k] + (tgt - W.H[k]) * 0.5;
      edits.set(k, W.H[k]);
    }
    if (drag) {
      drag.uh ||= /* @__PURE__ */ new Map();
      for (const [k, v] of uh) if (!drag.uh.has(k)) drag.uh.set(k, v);
      drag.uc = (drag.uc || 0) + o.cost;
    }
    refreshTiles(b.x - 3, b.y - 3, b.x + 3, b.y + 3);
    terrD = true;
  }
  var terrD = false;
  function terrainChanged() {
    refreshTiles();
    terrD = true;
  }
  function ghostAt(p) {
    const t = G2.tool, c = S[t.s];
    if (!p) return;
    let r = G2.rot, w = r % 2 ? c.d : c.w, d = r % 2 ? c.w : c.d, x = Math.round(p.wx + HALF - w / 2), y = Math.round(p.wz + HALF - d / 2);
    const fr = frontage(x, y, w, d);
    if (c.w === c.d) {
      if (fr >= 0) r = fr;
    } else if (fr < 0 || fr % 2 !== r % 2) {
      const w2 = d, d2 = w, X2 = Math.round(p.wx + HALF - w2 / 2), Y2 = Math.round(p.wz + HALF - d2 / 2), f2 = frontage(X2, Y2, w2, d2);
      if (f2 >= 0 && f2 % 2 !== r % 2) {
        r = f2;
        w = w2;
        d = d2;
        x = X2;
        y = Y2;
      }
    } else r = fr;
    const why = canPlace(t.s, x, y, r);
    G2.gp = { x, y, r, w, d, why };
    const ok = !why;
    const h = inMap(x, y) && inMap(x + w, y + d) ? Math.max(0, lotHeight(x, y, w, d)) : 0.3;
    ghost("S_" + t.s, x + w / 2 - HALF, h, y + d / 2 - HALF, r * Math.PI / 2, ok);
    const L = [];
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) if (inMap(i, j)) L.push([i, j, ok ? OK : NO]);
    const rad = c.park ? c.park[0] : 0;
    showTiles(L);
    cost(c.cost, why, px, py);
  }
  function confirmGhost() {
    const g = G2.gp, t = G2.tool;
    if (!g || t?.k !== "place") return;
    if (g.why) {
      toast(g.why, "warn", "tool");
      play("no");
      return;
    }
    const b = place(t.s, g.x, g.y, g.r);
    pushUndo({ b, cost: S[t.s].cost });
    play("build");
    if (S[t.s].one) setTool(null);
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
  var py = 0;
  var hov = null;
  var touch2 = false;
  var ptr = /* @__PURE__ */ new Map();
  var keys = /* @__PURE__ */ new Set();
  var gest = null;
  var topAt = (i) => {
    const b = W.bid[i] && C2.b.get(W.bid[i]);
    return b ? b.h + height(b) : 0;
  };
  var planePt = (x, y) => {
    const q = ray(x, y), t = (R.c.y - q.origin.y) / q.direction.y;
    return t > 0 && t < 600 ? [q.origin.x + q.direction.x * t, q.origin.z + q.direction.z * t] : null;
  };
  var isDrag = (t) => t && t.k !== "place" && t.k !== "area";
  function bindInput(cv) {
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("pointerdown", (e) => {
      if (!G2.on || P2.on) return;
      cv.focus?.();
      start();
      touch2 = e.pointerType === "touch";
      px = e.clientX;
      py = e.clientY;
      ptr.set(e.pointerId, { x: px, y: py, sx: px, sy: py, b: e.button });
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
      }
      closeSheets();
      if (ptr.size === 2) {
        drag = null;
        showTiles(null);
        cost(null);
        const [a, b] = [...ptr.values()];
        gest = { d: Math.hypot(a.x - b.x, a.y - b.y), an: Math.atan2(b.y - a.y, b.x - a.x), dist: R.c.tdist, yaw: R.c.tyaw, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, p: R.c.tpitch };
        return;
      }
      const t = G2.tool;
      if (e.button === 0 && isDrag(t)) {
        const p = pick(px, py, null);
        if (p?.in) {
          drag = { a: p, b: p, lv: corner(p.x, p.y) };
          hov = p;
        }
      } else if (e.button === 0 && t) {
        hov = pick(px, py);
        if (t.k === "place") ghostAt(hov);
      }
      if (!drag && (e.button === 0 || e.button === 1)) {
        const g = planePt(px, py);
        if (g) ptr.get(e.pointerId).g = g;
      }
    });
    cv.addEventListener("pointermove", (e) => {
      if (!G2.on || P2.on) return;
      const q = ptr.get(e.pointerId), ox = px, oy = py;
      if (ptr.size < 2 || !q) {
        px = e.clientX;
        py = e.clientY;
      }
      if (q) {
        q.x = e.clientX;
        q.y = e.clientY;
      }
      if (ptr.size === 2 && gest) {
        const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        R.c.tdist = clamp(gest.dist * gest.d / Math.max(20, d), 4, 150);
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
        R.c.tpitch += (py - oy) * 4e-3;
        return;
      }
      if (drag) {
        const p = pick(px, py, null);
        if (p) {
          drag.b = { ...p, x: clamp(p.x, 0, N - 1), y: clamp(p.y, 0, N - 1) };
          hov = p;
        }
        return;
      }
      const tp = G2.tool?.k === "place";
      if (tp && q && touch2) {
        hov = pick(px, py);
        ghostAt(hov);
        return;
      }
      if (q?.g && Math.hypot(px - q.sx, py - q.sy) > 5) {
        q.moved = true;
        const g = planePt(px, py);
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
      const t = G2.tool;
      if (drag) {
        if (t?.k === "land") {
          if (drag.uh) pushUndo({ h: [...drag.uh], cost: drag.uc });
        } else if (e.type !== "pointercancel") commit(t, plan(t, drag.a, drag.b, e.shiftKey));
        drag = null;
        showTiles(null);
        cost(null);
        return;
      }
      if (q.moved || Math.hypot(e.clientX - q.sx, e.clientY - q.sy) > 8) {
        if (!(touch2 && t?.k === "place")) return;
      }
      if (q.b === 2) {
        if (t) setTool(null);
        else select(null);
        return;
      }
      if (q.b !== 0) return;
      if (t?.k === "place") {
        if (touch2) confirmBar(true);
        else {
          hov = pick(e.clientX, e.clientY);
          ghostAt(hov);
          confirmGhost();
        }
        return;
      }
      if (t?.k === "area") {
        const p2 = pick(e.clientX, e.clientY);
        if (p2?.in) {
          const o = plan(t, p2, p2);
          if (touch2 && G2.areaPick !== o.area) {
            G2.areaPick = o.area;
            showTiles(o.show);
            cost(o.cost, o.why || "Tap again to buy", px, py);
          } else commit(t, o);
        }
        return;
      }
      const p = pick(e.clientX, e.clientY, topAt);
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
      const k = Math.exp(clamp(e.deltaY, -120, 120) * 16e-4), d0 = R.c.tdist, d1 = clamp(d0 * k, 4, 150);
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
        else if (G2.tool) setTool(null);
        else if (sel) select(null);
        else closeAll();
      } else if (k === "r") rotateGhost();
      else if (k === "b") setTool({ k: "raze" });
      else if (k === "h") photo(!G2.photo);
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
    const t = G2.tool;
    if (!t) return;
    if (drag) {
      if (t.k === "land") {
        const p = pick(px, py);
        if (p?.in) {
          landStroke(t, p, dt);
          showTiles(plan(t, p, p).show);
          cost(null);
        }
        return;
      }
      const key2 = drag.b.x + "," + drag.b.y + keys.has("shift");
      if (key2 !== drag.key) {
        drag.key = key2;
        const o = plan(t, drag.a, drag.b, keys.has("shift"));
        showTiles(o.show);
        cost(o.cost, o.why, px, py, o.list.length);
      } else moveCost(px, py);
      return;
    }
    if (!hovD || touch2) return;
    hovD = false;
    hov = pick(px, py);
    if (!hov) return;
    if (t.k === "place") ghostAt(hov);
    else if (hov.in) {
      const o = plan(t, hov, hov);
      showTiles(o.show.length ? o.show : [[hov.x, hov.y, NO]]);
      cost(o.cost, o.why, px, py);
    } else {
      showTiles(null);
      cost(null);
    }
  }
  var cnt = (s) => {
    let n = 0;
    for (const b of C2.b.values()) if (b.s === s || Array.isArray(s) && s.includes(b.s)) n++;
    return n;
  };
  var roads = () => {
    let n = 0;
    for (let i = 0; i < N * N; i++) if (W.road[i] && !W.hwy[i]) n++;
    return n;
  };
  var zoned = (z) => {
    let n = 0;
    for (let i = 0; i < N * N; i++) if (z.includes(W.zone[i])) n++;
    return n;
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
    ["Turn a busy street into an avenue: 10 tiles", () => {
      let n = 0;
      for (let i = 0; i < N * N; i++) if (W.road[i] === 2) n++;
      return n / 10;
    }, 4e3, "roads"],
    ["Lift average happiness to 70", () => C2.happy / 70, 6e3, "parks"],
    ["Buy a new district", () => C2.areas - 2, 5e3, "land"],
    ["Reach 5,000 residents", () => C2.pop / 5e3, 2e4, ""],
    ["Build any landmark", () => cnt(Object.keys(S).filter((k) => S[k].c === "marks")), 15e3, "marks"],
    ["Reach 16,000 residents", () => C2.pop / 16e3, 5e4, ""],
    ["Complete the garden arcology", () => cnt("arcology"), 0, "marks"]
  ];
  function goals() {
    const g = GOALS[C2.goal];
    if (!g) {
      goal(null);
      return;
    }
    const p = clamp(g[1](), 0, 1);
    if (p >= 1) {
      C2.money += C2.sandbox ? 0 : g[2];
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
  var last = 0;
  var accD = 0;
  var seen2 = {};
  var uiT = 0;
  var saveT = 0;
  var goalT = 0;
  var fps = 60;
  var slow = 0;
  G2.fps = () => fps;
  function sync() {
    const v = W.ver;
    if (seen2.terrain !== v.terrain || terrD) {
      updateTerrain();
      if (seen2.terrain !== v.terrain) updateFar();
      if (terrD) {
        v.road++;
      }
      seen2.terrain = v.terrain;
      terrD = false;
      seen2.tree = -1;
    }
    if (seen2.road !== v.road) {
      R.roads.build();
      furniture();
      seen2.road = v.road;
      seen2.tree = -1;
    }
    if (seen2.zone !== v.zone || seen2.own !== v.own) {
      updateZones();
      seen2.zone = v.zone;
      seen2.own = v.own;
    }
    if (seen2.tree !== v.tree) {
      updateTrees();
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
  function step2(dt, draw = true) {
    const sp = G2.speed, st = P2.on;
    if (G2.on) {
      if (!st) keysMove(dt);
      if (sp) {
        accD += dt * sp * 1.15;
        let n = 0;
        while (accD >= 1 && n++ < 4) {
          accD -= 1;
          dayTick();
          if (G2.autoView || G2.view) G2.viewD = C2.day % 3 === 0 || G2.viewD;
        }
        for (const b of building) pose(b);
        fireTick(Math.min(dt, 0.05) * Math.min(2, sp));
      }
      if (!st) toolFrame(dt);
    } else if (G2.title) {
      if (!st) R.c.tyaw += dt * 0.035;
      if (Math.random() < 0.5) {
        C2.fast = true;
      }
      titleTraffic();
    }
    if (R.dayMode === "cycle" && (sp || G2.title)) setHour(R.hour + dt * (G2.title && !st ? 0 : st ? 0.03 : 0.055) * Math.max(1, Math.min(sp, 2)));
    else setHour(R.hour);
    if (G2.on) weather2(dt);
    sync();
    if (G2.viewD) applyView();
    agents(dt, G2.title ? 1 : sp, height, mod);
    if ((iconsT -= dt) < 0) {
      iconsT = 0.2;
      icons(height, !G2.on || G2.photo || R.ovT || st);
    }
    if (P2.on) update(dt);
    else camUpdate(dt);
    if (draw) frame(dt);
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
  function titleTraffic() {
    if (Math.random() < 0.25) {
      traffic_();
    }
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (G2.hold) return;
    const dt = Math.min(0.1, (t - last) / 1e3 || 0.016);
    last = t;
    fps = fps * 0.95 + 0.05 / Math.max(1e-3, dt);
    step2(dt);
    if (R.auto && document.visibilityState === "visible" && dt < 0.1) {
      slow = fps < 26 ? slow + dt : Math.max(0, slow - dt);
      if (slow > 5) {
        slow = -8;
        const q = ["ultra", "high", "medium", "low"], i = q.indexOf(R.quality);
        if (i < 3) {
          setQuality(q[i + 1]);
          quality();
        }
      }
    }
  }
  function titleScene() {
    wipe();
    generate("delta");
    reset({ sandbox: true, seed: 4, lvl: 10, name: "Brightwater" });
    planTown(2);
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
  function run() {
    last = performance.now();
    requestAnimationFrame(loop);
  }

  // src/main.js
  var { initAgents: initAgents2 } = agents_exports;
  var say2 = (t) => {
    document.querySelector("#t-load0").textContent = t;
  };
  var wait = () => new Promise((r) => setTimeout(r, 16));
  async function boot(data) {
    try {
      say2("Shaping the land…");
      await wait();
      generate("delta");
      reset();
      const cv = document.querySelector("#view");
      const q = new URLSearchParams(location.search).get("q");
      const mob = matchMedia("(pointer:coarse)").matches;
      R.quality = q || (mob ? "medium" : "high");
      R.auto = !q;
      init(cv);
      initAgents2();
      build();
      bindInput(cv);
      say2("Raising the skyline…");
      await wait();
      if (data?.save) loadCity(data.save);
      else {
        titleScene();
      }
      window.__cat = S;
      window.__g = { Street: street_exports, X: render_exports, Ag: agents_exports, Game: game_exports, Sim: sim_exports, R, UI: ui_exports, W, Save: save_exports };
      if (location.search.includes("hold")) G2.hold = true;
      run();
      await wait();
      await wait();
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
