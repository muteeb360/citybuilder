// Brightwater: util.js

// N: tiles along one side of the map (128, 256 or 384). It changes when a city of another size is opened, so never
// copy it, or anything worked out from it, into a constant. Arrays sized by it are made in an onSize() function.
// M: margin of land around the map. AN: districts along a side. OY: how far the starting area lies further down
// than on the first map size.
var N = 128;
var M = 64;
var G = N + 2 * M;
var HALF = N / 2;
var AREA = 32;
var AN = N / AREA;
var OY = HALF - 64;
var sized = [];
var onSize = (f) => {
  sized.push(f);
  f();
};
function setSize(n = 128) {
  if (n === N) return;
  N = n;
  G = N + 2 * M;
  HALF = N / 2;
  AN = N / AREA;
  OY = HALF - 64;
  for (const f of sized) f();
}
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

export { AN, OY, onSize, setSize, AREA, DX, DY, G, HALF, M, N, clamp, fbm, fmt, hash2, idx, inMap, lerp, money, rng, sstep, wx, wz };
