// Brightwater: roads.js
// Draws the road network (net.js): curved strips with kerbs and pavements, junctions of any shape, bridges,
// tunnels, markings, lamp and signal positions. Built block by block; an edit only rebuilds the blocks it touches.
import { HALF, clamp, hash2, idx, inMap, lerp } from "./util.js";
import { W } from "./world.js";
import { ROADS, laneOff, trackOff } from "./roadinfo.js";
import { isRail, rails } from "./rail.js";
import { along, around, curveTable, high, land, leads, list, net, pointAt, project } from "./net.js";
import { cutBanks, drawQuay, quaysOf } from "./quays.js";
import { Picked, SHADOW, V, blockAt, blocks } from "./blocks.js";

export const CURB = 0.022, BORE = 0.3;
const PX = 210, TH = 256, PERIOD = 1.2, PAD = 8, TW = 2048;
const cols = []; // where each road type sits in the texture: [u of the left edge, u of the right edge]
let plainU = 0, whiteU = 0;

export function roadTexture() {
  const c = document.createElement("canvas");
  c.width = TW;
  c.height = TH;
  const g = c.getContext("2d"), W1 = "#dcdcd4", Y1 = "#d8b24a", V1 = TH / PERIOD;
  let x = 0;
  const speck = (x0, w, t) => {
    for (let i = 0; i < w * 1.6; i++) {
      g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.035)`;
      g.fillRect(x0 + hash2(i, t, 1) * w, hash2(i, t, 9) * TH, 3, 3);
    }
  };
  for (let t = 1; t < ROADS.length; t++) {
    if (ROADS[t].rail) continue;
    const T = ROADS[t], w = Math.round(2 * T.hw * PX), mid = x + PAD + w / 2, half = t === 10 || t === 11;
    g.fillStyle = T.cls > 2 ? "#5a5c5d" : T.cls ? "#525454" : "#5c5a55";
    g.fillRect(x, 0, w + 2 * PAD, TH);
    speck(x, w + 2 * PAD, t);
    const line = (o, wd, col, dash) => {
      g.fillStyle = col;
      const X = mid + o * PX - wd * PX / 2;
      if (!dash) g.fillRect(X, 0, wd * PX, TH);
      else for (let v = 0; v < PERIOD - 0.01; v += dash * 2) g.fillRect(X, (v + dash / 2) * V1, wd * PX, dash * V1);
    };
    const e = T.cls > 2 || t === 8 ? 0.03 : 0.012;
    // between lanes
    for (const s of T.b ? [1, -1] : [1]) for (let i = 0; i < T.f - 1; i++) line(s * (laneOff(T, i) + laneOff(T, i + 1)) / 2, 0.012, W1, half ? 0.1 : 0.2);
    if (T.b && !T.med) line(0, t === 6 ? 0.012 : 0.016, W1, t === 6 ? 0.1 : 0.15);
    if (T.med) {
      if (T.cls > 2) {
        g.fillStyle = "#6d6e6c";
        g.fillRect(mid - T.med * 0.5 * PX, 0, T.med * PX, TH);
      }
      for (const s of [-1, 1]) line(s * (T.med + 0.006), 0.012, Y1);
    }
    if (T.cls > 2 || t === 8) for (const s of [-1, 1]) line(s * (T.hw - e), 0.013, !T.b && s < 0 ? Y1 : W1);
    if (half) line(-(T.hw - 0.02), 0.012, W1);
    cols[t] = [(x + PAD) / TW, (x + PAD + w) / TW];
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

// the raised strip beside the asphalt: its height and colour
const edge = (T) => T.cls > 2 || T.id === 8 ? 0.05 : T.walk ? CURB : 2e-3;
const PAVE = [0.72, 0.7, 0.65], CONC = [0.55, 0.55, 0.53], DECKC = [0.8, 0.8, 0.77], GRAVEL = [0.36, 0.29, 0.2], LAWN = [0.17, 0.3, 0.07];
const tint = (T, k) => T.cls > 2 || T.id === 8 ? CONC : !T.walk ? GRAVEL : k ? DECKC : PAVE;

// steps along a road: close together only where it bends
function steps(s, a, b, near) {
  const g = s.g, out = [a], tol = near ? 4e-3 : 0.02, L = b - a, n = Math.max(1, Math.ceil(L / 0.25)), p = {}, q = {}, m = {};
  let from = a;
  for (let i = 1; i < n; i++) {
    const d = a + L * (i + 1) / n, c = (from + d) / 2;
    along(g, from, p);
    along(g, d, q);
    along(g, c, m);
    const sag = g.straight ? 0 : Math.hypot((p.x + q.x) / 2 - m.x, (p.y + q.y) / 2 - m.y) * (1 + ROADS[s.t].tw), rise = Math.abs((high(s, from) + high(s, d)) / 2 - high(s, c));
    if (sag > tol || rise > 6e-3 || d - from > 4 || s.slip && d - from > 0.3 && (s.slip & 1 && from < 5 || s.slip & 2 && s.g.L - d < 5)) {
      from = a + L * i / n;
      out.push(from);
    }
  }
  out.push(b);
  return out;
}

class Out {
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
    const P = m ? this.dp : this.ap, N = m ? this.dn : this.an, U = m ? this.du : this.au;
    P.push(a[0] - HALF, a[1], a[2] - HALF, b[0] - HALF, b[1], b[2] - HALF, c[0] - HALF, c[1], c[2] - HALF);
    N.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    U.push(...ua, ...ub, ...uc);
  }
  flat(a, b, c, d, m) {
    const u = [m ? whiteU : plainU, 0.5];
    this.road(a, b, c, u, u, u, m);
    if (d) this.road(a, c, d, u, u, u, m);
  }
  // anything solid. n: the way it faces; far: goes in the simple version
  tri(far, a, b, c, n, col, k = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) [b, c] = [c, b];
    const P = far ? this.cp : this.bp, N = far ? this.cn : this.bn, C = far ? this.cc : this.bc;
    for (const p of [a, b, c]) {
      P.push(p[0] - HALF, p[1], p[2] - HALF);
      N.push(n[0], n[1], n[2]);
      C.push(col[0] * k, col[1] * k, col[2] * k);
    }
  }
  quad(far, a, b, c, d, n, col, k) {
    this.tri(far, a, b, c, n, col, k);
    this.tri(far, a, c, d, n, col, k);
  }
  // an upright face between two ground points
  wall(far, p, q, lo, hi, n, col, k) {
    this.quad(far, [p[0], p[1] + lo, p[2]], [q[0], q[1] + lo, q[2]], [q[0], q[1] + hi, q[2]], [p[0], p[1] + hi, p[2]], n, col, k);
  }
  // a box turned by (c, s): hx across, hz along
  box(far, x, y, z, hx, hz, h, c, s, col, k = 1, top = true) {
    const P = (u, v, e) => [x + u * c + v * s, y + e, z - u * s + v * c];
    for (const [u0, v0, u1, v1, nx, nz] of [[-hx, hz, hx, hz, 0, 1], [hx, -hz, -hx, -hz, 0, -1], [hx, hz, hx, -hz, 1, 0], [-hx, -hz, -hx, hz, -1, 0]]) this.quad(far, P(u0, v0, 0), P(u1, v1, 0), P(u1, v1, h), P(u0, v0, h), [nx * c + nz * s, 0, -nx * s + nz * c], col, k);
    if (top) this.quad(far, P(-hx, hz, h), P(hx, hz, h), P(hx, -hz, h), P(-hx, -hz, h), [0, 1, 0], col, k);
  }
}
const UP = [0, 1, 0], DOWN = [0, -1, 0];

// a cross-section of the road at distance d: the point at offset o (right is +)
function section(s, d) {
  const p = pointAt(s, d);
  p.at = (o, up = 0) => [p.x - p.ty * o, p.h + up, p.y + p.tx * o];
  p.r = [-p.ty, 0, p.tx];
  p.l = [p.ty, 0, -p.tx];
  return p;
}

const inBlock = (b, x, y) => !b || blockAt(x - HALF, y - HALF) === b;

// Where a slip road runs beside its highway, the kerb between them is left out.
function onRoad(s, p, q) {
  const x = (p[0] + q[0]) / 2, y = (p[2] + q[2]) / 2, h = (p[1] + q[1]) / 2;
  for (const o of around(x, y, 0.8)) if (o !== s) {
    const e = project(o.g, x, y);
    if (e.d < ROADS[o.t].hw + 0.03 && Math.abs(high(o, e.s) - h) < 0.16) return true;
  }
  return false;
}

// the underside of a bridge, the roof of a tunnel
const SILT = [0.34, 0.33, 0.27];
function under(o, far, s, T, p, q) {
  if (s.k === 1) o.quad(far, p.at(-T.tw, -0.1), p.at(T.tw, -0.1), q.at(T.tw, -0.1), q.at(-T.tw, -0.1), DOWN, CONC, 0.7);
  if (s.k === 2) o.quad(far, p.at(-T.tw, BORE), p.at(T.tw, BORE), q.at(T.tw, BORE), q.at(-T.tw, BORE), DOWN, CONC);
}

// one road, only the parts that lie in block b
function segment(s, b, o) {
  const T = ROADS[s.t], L = s.g.L, a = s.trim[0], e = L - s.trim[1], ch = edge(T), col = tint(T, s.k), [u0, u1] = cols[s.t];
  if (e - a < 1e-3) return;
  const kerb = { 1: [s.side[0][1], L - s.side[1][0]], [-1]: [s.side[0][0], L - s.side[1][1]] };
  for (const far of [false, true]) {
    let S = steps(s, a, e, !far), p = section(s, S[0]);
    for (let i = 1; i < S.length; i++) {
      const q = section(s, S[i]);
      if (inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2)) {
        if (!far) {
          const v0 = S[i - 1] / PERIOD, v1 = S[i] / PERIOD, A = p.at(-T.hw), B = p.at(T.hw), C = q.at(T.hw), D = q.at(-T.hw);
          o.road(A, B, C, [u0, v0], [u1, v0], [u1, v1]);
          o.road(A, C, D, [u0, v0], [u1, v1], [u0, v1]);
          if (T.trees) {
            const m = T.med - 8e-3;
            o.quad(far, p.at(-m, CURB), p.at(m, CURB), q.at(m, CURB), q.at(-m, CURB), UP, LAWN);
            o.wall(far, p.at(m), q.at(m), 0, CURB, p.r, PAVE, 1.2);
            o.wall(far, p.at(-m), q.at(-m), 0, CURB, p.l, PAVE, 1.2);
            if (i === 1) o.wall(far, p.at(-m), p.at(m), 0, CURB, [-p.tx, 0, -p.ty], PAVE, 1.2);
            if (i === S.length - 1) o.wall(far, q.at(-m), q.at(m), 0, CURB, [q.tx, 0, q.ty], PAVE, 1.2);
          }
        }
        under(o, far, s, T, p, q);
        if (s.k === 2 && Math.max(p.h - land(p.x, p.y), q.h - land(q.x, q.y)) > -BORE - 0.05) {
          // a tube on the bed of deep water
          const w = T.tw + 0.06, up = BORE + 0.03;
          o.quad(far, p.at(-w, up), p.at(w, up), q.at(w, up), q.at(-w, up), UP, SILT);
          for (const k of [1, -1]) o.wall(far, p.at(k * w), q.at(k * w), -0.7, up, k > 0 ? p.r : p.l, SILT, 0.8);
        }
      }
      p = q;
    }
    // pavements or barriers, each side from where its own corner ends
    for (const k of [1, -1]) {
      if (kerb[k][1] - kerb[k][0] < 1e-3) continue;
      S = steps(s, kerb[k][0], kerb[k][1], !far);
      p = section(s, S[0]);
      for (let i = 1; i < S.length; i++) {
        const q = section(s, S[i]);
        if (inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2) && !(s.face & (k > 0 ? 1 : 2) && onRoad(s, p.at(k * (T.hw + T.tw) / 2), q.at(k * (T.hw + T.tw) / 2)))) {
          const n = k > 0 ? p.r : p.l, back = k > 0 ? p.l : p.r;
          o.quad(far, p.at(k * T.hw, ch), p.at(k * T.tw, ch), q.at(k * T.tw, ch), q.at(k * T.hw, ch), UP, col);
          if (!far && ch > 0.01) o.wall(far, p.at(k * T.hw), q.at(k * T.hw), s.slip ? -0.12 : 0, ch, back, col, 1.25);
          if (s.k === 0) !far && o.wall(far, p.at(k * T.tw), q.at(k * T.tw), -0.1, ch, n, col, 0.8);
          else if (s.k === 1) deck(o, far, p.at(k * T.tw), q.at(k * T.tw), n, back, T, ch, S[i] - S[i - 1]);
          else {
            o.wall(far, p.at(k * T.tw), q.at(k * T.tw), ch, BORE, back, CONC, 1.5);
            if (!far) o.wall(far, p.at(k * (T.tw - 2e-3)), q.at(k * (T.tw - 2e-3)), BORE * 0.78, BORE * 0.86, back, [4, 3.4, 2.4]);
          }
        }
        p = q;
      }
    }
  }
  if (s.k === 1) {
    o.bridge = true;
    const n = s.arc ? 0 : Math.max(1, Math.round(L / 2.4));
    for (let i = 0; i < n; i++) pier(o, b, section(s, L * (i + 0.5) / n), T, s);
  }
  // street lamps and trees
  const put = (gap, fn) => {
    const n = Math.max(1, Math.round((e - a) / gap));
    if (e - a > 0.5) for (let i = 0; i < n; i++) {
      const p = section(s, a + (e - a) * (i + 0.5) / n), x = Math.floor(p.x), y = Math.floor(p.y);
      if (s.k === 0 && inMap(x, y) && W.over[idx(x, y)]) continue; // no room under a bridge
      if (inBlock(b, p.x, p.y)) fn(p, i);
    }
  };
  const lamp = (p, k, off, up) => {
    const A = p.at(k * off, up);
    o.lamps.push([A[0] - HALF, A[1], A[2] - HALF, Math.atan2(p.ty * k, -p.tx * k)]);
  };
  if (s.k < 2 && T.cls > 2) put(3, (p) => {
    for (const k of T.hw < 0.5 ? [1, -1] : [1, -1]) lamp(p, k, T.tw - 0.03, ch - 0.01);
  });
  else if (s.k < 2 && T.walk && T.cls < 2) put(1.6, (p, i) => lamp(p, (i + s.id) % 2 ? 1 : -1, T.hw + 0.04, ch));
  else if (s.k < 2 && T.walk) put(1.7, (p, i) => {
    for (const k of T.hw > 0.5 ? [1, -1] : [i % 2 ? 1 : -1]) lamp(p, k, T.hw + 0.04, ch);
  });
  if (T.trees && s.k === 0) {
    put(0.55, (p, i) => {
      const A = p.at(0, CURB);
      o.med.push([A[0] - HALF, A[1], A[2] - HALF, i]);
    });
    if (T.trees > 1) put(1.1, (p, i) => {
      for (const k of [1, -1]) {
        const A = p.at(k * (T.tw - 0.1), ch);
        o.med.push([A[0] - HALF, A[1], A[2] - HALF, i + 3]);
      }
    });
  }
  // direction arrows on one-way roads
  if (!T.b && s.t < 10) put(s.t === 8 ? 3 : 4, (p) => {
    for (let i = 0; i < T.f; i++) arrow(o, p, laneOff(T, i));
  });
}

// ---- railways ----
const BALLAST = [0.2, 0.185, 0.17], SLEEPER = [0.4, 0.34, 0.28], STEEL = [0.2, 0.19, 0.18], SHINE = [0.62, 0.62, 0.64], GAUGE = 0.085;
// one track, only the parts in block b. Where a road crosses on the level, the rails lie flush in it.
function railSeg(s, b, o) {
  const T = ROADS[s.t], L = s.g.L, offs = trackOff(T), bw = T.tw * 0.74, top = 0.035;
  const gaps = (s.xs || []).map((x) => [x.d - x.rw - 0.04, x.d + x.rw + 0.04]);
  const inGap = (d) => gaps.some(([a, e]) => d > a && d < e);
  // the stretches between level crossings
  const runs = [];
  let from = 0;
  for (const [a, e] of gaps.slice().sort((p, q) => p[0] - q[0])) {
    if (a > from + 1e-3) runs.push([from, Math.min(a, L)]);
    from = Math.max(from, e);
  }
  if (from < L - 1e-3) runs.push([from, L]);
  for (const far of [false, true]) {
    for (const [ra, rb] of runs) {
      const S = steps(s, ra, rb, !far);
      let p = section(s, S[0]);
      for (let i = 1; i < S.length; i++) {
        const q = section(s, S[i]);
        if (inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2)) {
          // ballast: a flat top and sloping sides, or a deck on a bridge, or the floor of a tunnel
          o.quad(far, p.at(-bw, top), p.at(bw, top), q.at(bw, top), q.at(-bw, top), UP, BALLAST);
          for (const k of [1, -1]) {
            const n = k > 0 ? p.r : p.l, back = k > 0 ? p.l : p.r;
            if (s.k === 0) o.quad(far, p.at(k * bw, top), p.at(k * T.tw, -0.06), q.at(k * T.tw, -0.06), q.at(k * bw, top), [n[0] * 0.6, 0.8, n[2] * 0.6], BALLAST, 0.9);
            else if (s.k === 1) {
              o.quad(far, p.at(k * bw, top), p.at(k * T.tw, top), q.at(k * T.tw, top), q.at(k * bw, top), UP, DECKC, 0.9);
              deck(o, far, p.at(k * T.tw, top), q.at(k * T.tw, top), n, back, T, 0.06, S[i] - S[i - 1]);
            } else {
              o.quad(far, p.at(k * bw, top), p.at(k * T.tw, top), q.at(k * T.tw, top), q.at(k * bw, top), UP, CONC, 0.8);
              o.wall(far, p.at(k * T.tw), q.at(k * T.tw), top, BORE, back, CONC, 1.5);
            }
          }
          under(o, far, s, T, p, q);
          for (const off of offs) {
            if (far) {
              o.quad(far, p.at(off - GAUGE - 0.01, top + 0.012), p.at(off + GAUGE + 0.01, top + 0.012), q.at(off + GAUGE + 0.01, top + 0.012), q.at(off - GAUGE - 0.01, top + 0.012), UP, STEEL, 1.2);
              continue;
            }
            for (const g of [-GAUGE, GAUGE]) {
              const A = p.at(off + g - 0.008, top + 0.04), B2 = p.at(off + g + 0.008, top + 0.04), C = q.at(off + g + 0.008, top + 0.04), D = q.at(off + g - 0.008, top + 0.04);
              o.quad(far, A, B2, C, D, UP, SHINE);
              o.wall(far, p.at(off + g + 0.008), q.at(off + g + 0.008), top + 0.012, top + 0.04, p.r, STEEL);
              o.wall(far, p.at(off + g - 0.008), q.at(off + g - 0.008), top + 0.012, top + 0.04, p.l, STEEL);
            }
          }
        }
        p = q;
      }
      // sleepers, near only
      if (!far) for (let d = ra + 0.07; d < rb; d += 0.13) {
        const p2 = section(s, d);
        if (!inBlock(b, p2.x, p2.y)) continue;
        for (const off of offs) {
          const f = (u, v) => [p2.x - p2.ty * u + p2.tx * v, p2.h + top + 0.012, p2.y + p2.tx * u + p2.ty * v];
          o.quad(false, f(off - 0.16, -0.025), f(off + 0.16, -0.025), f(off + 0.16, 0.025), f(off - 0.16, 0.025), UP, SLEEPER);
        }
      }
    }
    // across a road: only the rails show, flush with the asphalt
    for (const [ga, gb] of gaps) {
      const a = Math.max(0, ga), e = Math.min(L, gb);
      if (e - a < 0.02) continue;
      const p = section(s, a), q = section(s, e);
      if (!inBlock(b, (p.x + q.x) / 2, (p.y + q.y) / 2)) continue;
      for (const off of offs) for (const g of [-GAUGE, GAUGE]) o.quad(far, p.at(off + g - 0.012, 0.006), p.at(off + g + 0.012, 0.006), q.at(off + g + 0.012, 0.006), q.at(off + g - 0.012, 0.006), UP, far ? STEEL : SHINE, far ? 1 : 0.8);
      if (!far) for (const off of offs) o.quad(false, p.at(off - 0.13, 0.004), p.at(off + 0.13, 0.004), q.at(off + 0.13, 0.004), q.at(off - 0.13, 0.004), UP, [0.4, 0.4, 0.39]);
    }
  }
  if (s.k === 1) {
    o.bridge = true;
    const n = Math.max(1, Math.round(L / 2.4));
    for (let i = 0; i < n; i++) pier(o, b, section(s, L * (i + 0.5) / n), T, s);
  }
}

// where tracks end or go underground
function railNode(n, b, o) {
  if (!inBlock(b, n.x, n.y)) return;
  const A = n.arms;
  if (A.length === 1 && A[0].s.k < 2) {
    // a buffer stop
    const p = A[0], T = p.T, c = -p.dy, s = p.dx;
    for (const far of [false, true]) for (const off of trackOff(T)) {
      const x = n.x - p.dy * off + p.dx * 0.12, y = n.y + p.dx * off + p.dy * 0.12;
      o.box(far, x, n.h + 0.03, y, 0.14, 0.05, 0.12, c, -s, [0.62, 0.2, 0.14]);
      if (!far) o.box(far, x - p.dx * 0.06, n.h + 0.12, y - p.dy * 0.06, 0.16, 0.012, 0.02, c, -s, [0.92, 0.9, 0.86]);
    }
  }
  if (A.some((p) => p.s.k === 2) && A.some((p) => p.s.k !== 2)) for (const p of A) if (p.s.k === 2) portal(n, p, o);
}

function arrow(o, p, off) {
  const P = (f, r) => [p.x + p.tx * f - p.ty * (off + r), p.h + 3e-3, p.y + p.ty * f + p.tx * (off + r)];
  o.flat(P(-0.14, -8e-3), P(-0.14, 8e-3), P(0.04, 8e-3), P(0.04, -8e-3), 1);
  o.flat(P(0.04, -0.032), P(0.04, 0.032), P(0.14, 0), null, 1);
}

// the side of a bridge: edge beam and railing
function deck(o, far, p, q, n, back, T, ch, len) {
  o.wall(far, p, q, -0.1, ch, n, DECKC, 0.8);
  const off = (a, d) => [a[0] + back[0] * d, a[1], a[2] + back[2] * d];
  if (ch > 0.04) {
    const a = off(p, 0.03), b = off(q, 0.03);
    o.wall(far, p, q, ch, 0.1, n, CONC, 1.25);
    if (far) return;
    o.wall(far, a, b, ch, 0.1, back, CONC, 1.35);
    o.quad(far, [p[0], p[1] + 0.1, p[2]], [q[0], q[1] + 0.1, q[2]], [b[0], b[1] + 0.1, b[2]], [a[0], a[1] + 0.1, a[2]], UP, CONC, 1.25);
    return;
  }
  if (far) return;
  const a = off(p, 0.012), b = off(q, 0.012), c = off(p, 0.026), d = off(q, 0.026);
  o.wall(far, a, b, 0.088, 0.102, n, DECKC);
  o.wall(far, c, d, 0.088, 0.102, back, DECKC);
  o.quad(far, [a[0], a[1] + 0.102, a[2]], [b[0], b[1] + 0.102, b[2]], [d[0], d[1] + 0.102, d[2]], [c[0], c[1] + 0.102, c[2]], UP, DECKC);
  const m = Math.max(1, Math.round(len / 0.22)), l = Math.hypot(n[0], n[2]) || 1;
  for (let i = 0; i < m; i++) {
    const t = (i + 0.5) / m, x = lerp(a[0], b[0], t) + back[0] * 7e-3, y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t) + back[2] * 7e-3;
    o.box(far, x, y + ch, z, 6e-3, 6e-3, 0.09 - ch, n[2] / l, n[0] / l, DECKC, 1, false);
  }
}

function pier(o, b, p, T, own) {
  if (!inBlock(b, p.x, p.y)) return;
  const g = land(p.x, p.y), top = p.h - 0.1;
  if (top - g < 0.16) return;
  for (const s of around(p.x, p.y, 1)) if (s !== own && s.k < 2 && high(s, project(s.g, p.x, p.y).s) < p.h - 0.2 && project(s.g, p.x, p.y).d < ROADS[s.t].tw + 0.08) return;
  const wet = g < -0.05, base = g - 0.3, c = p.tx, s = p.ty; // local x is across the road, local z along it
  for (const far of [false, true]) {
    const w = wet ? T.tw * 0.62 : Math.min(0.1, T.tw * 0.4);
    if (T.tw > 0.7 && !wet) for (const k of [-0.5, 0.5]) {
      const A = p.at(k * T.tw);
      o.box(far, A[0], base, A[2], 0.085, 0.085, top - base, -s, c, CONC, 1.35, false);
    } else o.box(far, p.x, base, p.y, w, wet ? 0.1 : 0.085, top - base, -s, c, CONC, 1.35, false);
    if (!wet) o.box(far, p.x, top - 0.07, p.y, T.tw * 0.82, 0.1, 0.07, -s, c, CONC, 1.25);
  }
}

// where an arm meets its junction: the cross-section, looking outwards (right is towards the next arm)
function mouth(p, t = p.s.trim[p.end]) {
  const s = p.s, L = s.g.L, q = pointAt(s, p.end ? L - t : t), k = p.end ? -1 : 1, dx = q.tx * k, dy = q.ty * k;
  return { x: q.x, y: q.y, h: q.h, dx, dy, at: (o, up = 0) => [q.x - dy * o, q.h + up, q.y + dx * o] };
}

// a rounded corner from a to b, whose roads run in directions da and db
function corner(a, b, da, db, K) {
  const cr = da.dx * db.dy - da.dy * db.dx, ex = b[0] - a[0], ez = b[2] - a[2], gap = Math.hypot(ex, ez);
  let cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2;
  if (Math.abs(cr) > 0.09) {
    const t = (ex * db.dy - ez * db.dx) / cr; // along -da from a
    const u = (ex * da.dy - ez * da.dx) / cr;
    if (t < 0.02 && u < 0.02 && t > -4 * gap - 0.5 && u > -4 * gap - 0.5) {
      cx = a[0] + da.dx * t;
      cz = a[2] + da.dy * t;
    }
  } else K = 1;
  if (gap < 0.03) K = 1;
  const P = [];
  for (let i = 0; i <= K; i++) {
    const t = i / K, s = 1 - t;
    P.push([s * s * a[0] + 2 * s * t * cx + t * t * b[0], lerp(a[1], b[1], t), s * s * a[2] + 2 * s * t * cz + t * t * b[2]]);
  }
  return P;
}

const side = (p, q, sg) => {
  const x = q[2] - p[2], z = -(q[0] - p[0]), l = Math.hypot(x, z) || 1;
  return [x / l * sg, 0, z / l * sg];
};

// The arc through a bend, as a road of its own: same lanes, kerbs and planting as the roads it joins.
// Where one side is on the ground and the other on a bridge, the halves differ.
function bendOf(n) {
  const [p, q] = n.arms, sp = p.s, sq = q.s, m = mouth(p), w = mouth(q), flip = p.end === 0, a = flip ? w : m, b = flip ? m : w; // one-way roads keep their direction
  if (sp.k === sq.k) return [arcSeg(a, n, b, sp.t, sp.k, sp)];
  const half = (u, v) => ({ x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 }), c = { ...half(half(a, n), half(n, b)), h: (a.h + b.h) / 2 }, A = flip ? sq : sp, B = flip ? sp : sq;
  return [arcSeg(a, half(a, n), c, A.t, A.k === 2 ? 0 : A.k, A), arcSeg(c, half(n, b), b, B.t, B.k === 2 ? 0 : B.k, B)];
}
function arcSeg(a, c, b, t, k, like) {
  const g = curveTable(a, c, b), m = (b.h - a.h) / g.L;
  return { id: like.id, t, k, g, ha: a.h, hb: b.h, ma: m, mb: m, trim: [0, 0], side: [[0, 0], [0, 0]], slip: 0, face: 0, arc: 1 };
}

// Two roads that part slowly share their asphalt. The one that branches off takes the height of the other where
// they overlap, so that no edge shows.
function lateral(q, P) {
  const e = project(q.s.g, P[0], P[2]), c = pointAt(q.s, e.s), k = q.end ? -1 : 1;
  return { off: ((P[2] - c.y) * c.tx - (P[0] - c.x) * c.ty) * k, h: c.h, tx: c.tx, ty: c.ty };
}
function blend(p, q, P) {
  if (!q || leads(p, q)) return P;
  const l = lateral(q, P), f = 1 - clamp((Math.abs(l.off) - q.T.hw) / 0.2, 0, 1);
  return f ? [P[0], lerp(P[1], l.h, f), P[2]] : P;
}
const sides = (p) => {
  const A = net.n.get(p.end ? p.s.b : p.s.a).arms, i = A.indexOf(p), b = A[(i + A.length - 1) % A.length];
  return { [-1]: b.next < 0.75 ? b : null, 1: p.next < 0.75 ? A[(i + 1) % A.length] : null };
};

// at a merge every arm runs right up to the node, plain asphalt on its own slope
function apron(o, far, p) {
  const s = p.s, T = p.T, t = s.trim[p.end], S = sides(p), K = Math.max(1, Math.ceil(t / (far ? 1 : 0.3))), [u0, u1] = cols[s.t];
  // a wide road may not stick out on the far side of a narrow one beside it
  const reach = (m, side, w, f) => {
    const q = S[side];
    if (!q || leads(p, q)) return side * w;
    const l = lateral(q, m.at(side * w)), off = l.off * side - (f ? q.T.tw : q.T.hw);
    return off > 0 ? side * Math.max(0, w - off / Math.max(0.6, Math.abs(l.tx * m.dx + l.ty * m.dy))) : side * w;
  };
  const row = (m) => {
    const a = reach(m, -1, T.hw), c = reach(m, 1, T.hw), R = [];
    for (let i = 0; i <= 6; i++) {
      const P = m.at(lerp(a, c, i / 6));
      R.push(blend(p, S[-1], blend(p, S[1], P)));
    }
    return R;
  };
  let u = mouth(p, 0), U = far ? null : row(u);
  for (let j = 1; j <= K; j++) {
    const v = mouth(p, t * j / K), V = far ? null : row(v);
    if (!far) for (let i = 0; i < 6; i++) {
      o.flat(U[i], U[i + 1], V[i + 1], V[i]);
      if (!p.main) continue;
      // the lanes of the main road run on through the merge
      const up = (q) => [q[0], q[1] + 3e-3, q[2]], x = (m, q) => lerp(u0, u1, 0.5 + ((q[2] - m.y) * m.dx - (q[0] - m.x) * m.dy) * (p.end ? -1 : 1) / T.hw / 2);
      const d0 = t * (j - 1) / K, d1 = t * j / K, v0 = (p.end ? s.g.L - d0 : d0) / PERIOD, v1 = (p.end ? s.g.L - d1 : d1) / PERIOD, [A, B, C, D] = [U[i], U[i + 1], V[i + 1], V[i]].map(up), a = [x(u, A), v0], b = [x(u, B), v0], c = [x(v, C), v1], e = [x(v, D), v1];
      o.road(A, B, C, a, b, c, 1);
      o.road(A, C, D, a, c, e, 1);
    }
    if (s.k) {
      const h = s.k === 1 ? -0.1 : BORE;
      o.quad(far, u.at(reach(u, -1, T.tw, 1), h), u.at(reach(u, 1, T.tw, 1), h), v.at(reach(v, 1, T.tw, 1), h), v.at(reach(v, -1, T.tw, 1), h), DOWN, CONC, 0.7);
    }
    u = v;
    U = V;
  }
}

// between two roads that part slowly: asphalt until there is room for both kerbs, then a blunt end
function nose(o, far, p, q) {
  const t = Math.min(p.s.side[p.end][1], q.s.side[q.end][0]), n = Math.max(2, Math.ceil(t / 0.3)), up = p.s.k === 1 && q.s.k === 1, low = (v) => [v[0], v[1] - 0.1, v[2]];
  let a = null, b = null;
  for (let i = 0; i <= n; i++) {
    const m = mouth(p, t * i / n), w = mouth(q, t * i / n), c = blend(p, q, m.at(p.T.hw)), d = blend(q, p, w.at(-q.T.hw));
    const open = (d[0] - c[0]) * -m.dy + (d[2] - c[2]) * m.dx > 0, mid = lerp3(c, d, 0.5);
    if (open && a) {
      if (!far) o.flat(a, b, d, c);
      if (up) o.quad(far, low(a), low(b), low(d), low(c), DOWN, CONC, 0.7);
    }
    if (open && i === n) {
      const ch = Math.max(edge(p.T), edge(q.T)), r = [-(m.dx + w.dx), 0, -(m.dy + w.dy)], l = Math.hypot(r[0], r[2]) || 1, f = [r[0] / l, 0, r[2] / l];
      if (ch > 0.01) o.wall(far, c, d, 0, ch, f, tint(p.T, p.s.k), 1.25);
      if (up) o.wall(far, c, d, -0.1, 0, f.map((v) => -v), CONC, 1.25);
    }
    a = open ? c : mid; // from where the edges cross, so that no gap is left
    b = open ? d : mid;
  }
}
const lerp3 = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

// one edge of the taper between two roads of different width: leaves and arrives in line with each
function taper(a, b, da, db, K) {
  const l = Math.hypot(a[0] - b[0], a[2] - b[2]), P = [];
  for (let i = 0; i <= K; i++) {
    const t = i / K, u = t * t * (3 - 2 * t), v = t * (1 - t) * (1 - t) * l, w = t * t * (t - 1) * l;
    P.push([lerp(a[0], b[0], u) - da.dx * v + db.dx * w, lerp(a[1], b[1], t), lerp(a[2], b[2], u) - da.dy * v + db.dy * w]);
  }
  return P;
}

function junction(n, b, o) {
  if (!inBlock(b, n.x, n.y)) return;
  const A = n.arms;
  if (n.kind === "end") {
    if (n.out) return;
    const p = A[0], T = p.T, m = mouth(p), k = p.s.k;
    if (k === 2) return;
    for (const far of [false, true]) {
      const K = far ? 4 : 10, R = (r, i, up) => {
        const t = Math.PI * i / K, c = Math.cos(t) * r, s = Math.sin(t) * r;
        return [m.x - m.dy * c - m.dx * s, m.h + up, m.y + m.dx * c - m.dy * s];
      };
      const ch = edge(T), col = tint(T, k);
      for (let i = 0; i < K; i++) {
        const a = R(T.hw, i, 0), c = R(T.hw, i + 1, 0), a2 = R(T.tw, i, 0), c2 = R(T.tw, i + 1, 0), out = side(a, c, 1), inn = out.map((v) => -v);
        const face = out[0] * (a[0] - m.x) + out[2] * (a[2] - m.y) > 0 ? out : inn, rear = face.map((v) => -v);
        if (!far) {
          const C = [m.x, m.h, m.y], up = (a[2] - C[2]) * (c[0] - C[0]) - (a[0] - C[0]) * (c[2] - C[2]) > 0;
          o.flat(C, up ? a : c, up ? c : a);
        }
        const L = (q, e) => [q[0], q[1] + e, q[2]];
        o.quad(far, L(a, ch), L(a2, ch), L(c2, ch), L(c, ch), UP, col);
        if (!far && ch > 0.01) o.wall(far, a, c, 0, ch, rear, col, 1.25);
        if (k === 1) deck(o, far, a2, c2, face, rear, T, ch, 0.2);
        else if (!far) o.wall(far, a2, c2, -0.1, ch, face, col, 0.8);
        if (k === 1) o.tri(far, [m.x, m.h - 0.1, m.y], L(a2, -0.1), L(c2, -0.1), DOWN, CONC, 0.7);
      }
    }
    if (k === 1) {
      o.bridge = true;
      pier(o, b, section(p.s, p.end ? p.s.g.L : 0), T, p.s);
    }
    return;
  }
  if (n.kind === "bend") {
    for (const s of bendOf(n)) segment(s, null, o);
    if (A.some((p) => p.s.k !== 2)) for (const p of A) if (p.s.k === 2) portal(n, p, o);
    return;
  }
  const M = A.map((p) => mouth(p)), up = A.every((p) => p.s.k === 1), deep = A.every((p) => p.s.k === 2), C = [n.x, n.h, n.y];
  if (n.kind !== "run") {
    for (const far of [false, true]) for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length, p = A[i], q = A[j];
      if (n.slips) {
        if (i === 0) for (const e of A) apron(o, far, e);
        if (p.next < 0.75) {
          nose(o, far, p, q);
          continue;
        }
      }
      const m = n.slips ? mouth(p, p.s.side[p.end][1]) : M[i], w = n.slips ? mouth(q, q.s.side[q.end][0]) : M[j], ca = edge(p.T), cb = edge(q.T), col = tint(p.T.walk ? p.T : q.T, up);
      // a ramp that starts inside a wider road: the edge follows that road until the ramp has left it
      const S0 = n.slips ? sides(p) : 0, S1 = n.slips ? sides(q) : 0, wide = S1 && S1[1] && q.s.side[q.end][0] > 0.3 ? [S1[1], -1, q.s.side[q.end][0]] : S0 && S0[-1] && p.s.side[p.end][1] > 0.3 ? [S0[-1], 1, p.s.side[p.end][1]] : null;
      const follow = (a, b, w0) => {
        const [x, sg, len] = wide, e = (d) => mouth(x, d).at(sg * (w0 ? x.T.tw : x.T.hw)), N = Math.ceil(len / (far ? 1.2 : 0.4)), [u, v] = sg < 0 ? [a, b] : [b, a], e0 = e(0), e1 = e(len), P = [];
        for (let i = 0; i <= N; i++) {
          const c = e(len * i / N), f = i / N;
          P.push(c.map((z, k) => z + lerp(u[k] - e0[k], v[k] - e1[k], f)));
        }
        return sg < 0 ? P : P.reverse();
      };
      const shape = wide ? (a, b, x, y, K) => follow(a, b, K < 0) : n.kind === "join" ? taper : corner, inner = shape(m.at(p.T.hw), w.at(-q.T.hw), m, w, far ? 2 : n.kind === "join" ? 8 : 6), outer = shape(m.at(p.T.tw), w.at(-q.T.tw), m, w, wide ? -1 : inner.length - 1), K = inner.length - 1;
      if (!far) {
        if (!n.slips) o.flat(C, m.at(-p.T.hw), m.at(p.T.hw));
        const z = n.slips ? 8e-3 : 0, dn = (v) => [v[0], v[1] - z, v[2]]; // just under the lanes of a merge
        if (wide) {
          const N = wide[1] < 0 ? 0 : K, E = inner.map((_, i) => dn(mouth(wide[0], wide[2] * (wide[1] < 0 ? i : K - i) / K).at(wide[1] * (wide[0].T.hw - 0.05))));
          for (let e = 0; e < K; e++) o.flat(E[e], dn(inner[e]), dn(inner[e + 1]), E[e + 1]);
          o.flat(dn(C), E[N], dn(inner[N]));
        } else for (let e = 0; e < K; e++) o.flat(dn(C), dn(inner[e]), dn(inner[e + 1]));
      }
      for (let e = 0; e < K; e++) {
        const c0 = lerp(ca, cb, e / K), c1 = lerp(ca, cb, (e + 1) / K), a = inner[e], c = inner[e + 1], a2 = outer[Math.min(e, outer.length - 1)], c2 = outer[Math.min(e + 1, outer.length - 1)], L = (v, h) => [v[0], v[1] + h, v[2]];
        if (p.T.walk || q.T.walk || ca > 0.01 && cb > 0.01 || p.T.cls === q.T.cls) o.quad(far, L(a, c0), L(a2, c0), L(c2, c1), L(c, c1), UP, col);
        const f = side(a, c, 1), t = f[0] * (a[0] - a2[0]) + f[2] * (a[2] - a2[2]) > 0 ? f : f.map((v) => -v), r = t.map((v) => -v);
        if (!far && Math.max(c0, c1) > 0.01) o.quad(far, L(a, n.slips ? -0.12 : 0), L(c, n.slips ? -0.12 : 0), L(c, c1), L(a, c0), t, col, 1.25);
        if (up) deck(o, far, a2, c2, r, t, ca < cb ? p.T : q.T, Math.min(c0, c1), Math.hypot(a2[0] - c2[0], a2[2] - c2[2]));
        else if (deep) o.wall(far, a2, c2, 0, BORE, t, CONC, 1.5);
        else if (!far) o.quad(far, L(a2, -0.1), L(c2, -0.1), L(c2, c1), L(a2, c0), r, col, 0.8);
        if (up) o.tri(far, L(C, -0.1), L(a2, -0.1), L(c2, -0.1), DOWN, CONC, 0.7);
        if (deep) o.tri(far, L(C, BORE), L(a2, BORE), L(c2, BORE), DOWN, CONC);
      }
      if (up && !n.slips) o.tri(far, [C[0], C[1] - 0.1, C[2]], m.at(-p.T.tw, -0.1), m.at(p.T.tw, -0.1), DOWN, CONC, 0.7);
      if (deep) o.tri(far, [C[0], C[1] + BORE, C[2]], m.at(-p.T.tw, BORE), m.at(p.T.tw, BORE), DOWN, CONC);
    }
    if (up) {
      o.bridge = true;
      const big = A.reduce((s, p) => p.T.tw > s.T.tw ? p : s);
      pier(o, b, section(big.s, big.end ? big.s.g.L : 0), n.slips ? { ...big.T, tw: big.T.tw * 0.8 } : big.T, big.s);
    }
  }
  if (n.kind === "join" && (A[0].T.trees || A[1].T.trees) && A[0].T.b && A[1].T.b) {
    // the planted strip runs on, or narrows to a point where the other road has none
    const w = (p) => p.T.trees ? p.T.med - 8e-3 : 4e-3, [m, v] = M, wa = w(A[0]), wb = w(A[1]), L = (q) => [q[0], q[1] + CURB, q[2]];
    for (const far of [false, true]) {
      const K = far ? 2 : 8, a = taper(m.at(wa), v.at(-wb), m, v, K), c = taper(m.at(-wa), v.at(wb), m, v, K);
      for (let i = 0; i < K; i++) {
        o.quad(far, L(c[i]), L(a[i]), L(a[i + 1]), L(c[i + 1]), UP, LAWN);
        for (const [x, y] of [[a, c], [c, a]]) {
          const f = [x[i][0] - y[i][0], 0, x[i][2] - y[i][2]], l = Math.hypot(f[0], f[2]) || 1;
          o.wall(far, x[i], x[i + 1], 0, CURB, f.map((z) => z / l), PAVE, 1.2);
        }
      }
    }
  }
  // tunnel mouths
  if (n.kind !== "cross") for (const p of A) if (p.s.k === 2 && A.some((q) => q.s.k !== 2)) portal(n, p, o);
  if (n.kind !== "cross") return;
  // markings and signals
  A.forEach((p, i) => {
    const T = p.T, s = p.s, room = s.g.L - s.trim[0] - s.trim[1], t = s.trim[p.end], ins = T.b > 0 || p.end === 1;
    const Q = (d) => {
      const q = pointAt(s, p.end ? s.g.L - t - d : t + d), k = p.end ? -1 : 1;
      return (off) => [q.x - q.ty * k * off, q.h + 3e-3, q.y + q.tx * k * off];
    };
    const bar = (d0, d1, o0, o1) => {
      const a = Q(d0), c = Q(d1);
      o.flat(a(o0), a(o1), c(o1), c(o0), 1);
    };
    if (room > 0.5 && T.walk && n.ctl && !s.ring && !n.slips) for (let x = -T.hw + 0.03; x < T.hw - 0.04; x += 0.075) if (Math.abs(x + 0.02) > T.med) bar(0.02, 0.1, x, x + 0.042);
    if (ins && room > 0.4 && n.ctl) {
      const minor = n.ctl !== 2 || (n.slips ? !p.main : T.cls < Math.max(...A.map((q) => q.T.cls))), a = T.b ? -T.hw + 0.015 : -T.hw + 0.015, c = T.b ? -T.med - 0.01 : T.hw - 0.015;
      if (n.ctl === 4 ? !s.ring : n.ctl === 2 && minor) for (let x = a; x < c - 0.02; x += 0.06) bar(0.13, 0.15, x, x + 0.036);
      else if (n.ctl !== 4 && minor) bar(0.13, 0.152, a, c);
    }
    if (n.ctl === 1 && ins) {
      const q = Q(0.07), v = q(T.hw + 0.045), m = M[i];
      o.sig.push({ n: n.id, g: p.sg, p: [v[0] - HALF, v[1] + edge(T) - 3e-3, v[2] - HALF], r: Math.atan2(m.dx, m.dy) });
    }
  });
}

function portal(n0, p, o) {
  const t = p.s.trim[p.end], n = { x: n0.x + p.dx * t, y: n0.y + p.dy * t, h: n0.h };
  const T = p.T, c = -p.dy, s = p.dx; // local x across the road, local z along it
  const col = [0.62, 0.58, 0.52];
  for (const far of [false, true]) {
    for (const k of [-1, 1]) {
      const r = k * (T.tw + 0.3);
      o.box(far, n.x - p.dy * r + p.dx * 0.05, n.h - 0.3, n.y + p.dx * r + p.dy * 0.05, 0.3, 0.09, 0.76, c, -s, col);
    }
    o.box(far, n.x + p.dx * 0.05, n.h + BORE, n.y + p.dy * 0.05, T.tw, 0.09, 0.16, c, -s, col);
    o.box(far, n.x + p.dx * 0.05, n.h + 0.46, n.y + p.dy * 0.05, T.tw + 0.62, 0.11, 0.03, c, -s, col, 1.2);
  }
}

// ---- tunnel mouths: the hillside needs a hole ----
export function holes() {
  const M = [];
  for (const n of net.n.values()) if (n.kind !== "cross") for (const p of n.arms) if (p.s.k === 2 && n.arms.some((q) => q.s.k !== 2)) {
    const o = n.arms.find((q) => q.s.k !== 2);
    const t = p.s.trim[p.end];
    M.push({ near: [...around(n.x + p.dx * t, n.y + p.dy * t, 4)].filter((s) => s.k < 2), x: n.x + p.dx * t, y: n.y + p.dy * t, h: n.h, dx: p.dx, dy: p.dy, w: p.T.tw, g: Math.max(0, (high(o.s, o.end ? o.s.g.L - 1.5 : Math.min(1.5, o.s.g.L)) - n.h) / 1.5) });
  }
  for (const n of net.rn.values()) for (const p of n.arms) if (p.s.k === 2 && n.arms.some((q) => q.s.k !== 2)) {
    const o = n.arms.find((q) => q.s.k !== 2);
    M.push({ near: [...around(n.x, n.y, 4), ...rails].filter((s) => s.k < 2 && s !== o.s && Math.hypot(s.g.X[0] - n.x, s.g.Y[0] - n.y) < 12), x: n.x, y: n.y, h: n.h, dx: p.dx, dy: p.dy, w: p.T.tw, g: Math.max(0, (high(o.s, o.end ? o.s.g.L - 1.5 : Math.min(1.5, o.s.g.L)) - n.h) / 1.5) });
  }
  const local = (m, u, v) => {
    const a = u - m.x, b = v - m.y;
    return [a * m.dx + b * m.dy, Math.abs(-a * m.dy + b * m.dx)];
  };
  // the ground beside a mouth: a steep-sided cutting in front of it, solid earth level with the wall behind it
  const shape = (u, v, h) => {
    for (const m of M) {
      const [f, r] = local(m, u, v);
      if (f < -2.2 || f > 2.4 || r > m.w + 1.6) continue;
      const bank = Math.max(0, r - m.w - 0.1) * 2.4;
      if (f <= 0.04) h = Math.min(h, m.h - 0.035 - f * m.g + bank);
      else {
        let up = m.h + BORE + 0.15 - Math.max(0, r - m.w - 0.45) * 2.4 - Math.max(0, f - 1) * 1.2;
        // never over another road that runs close by
        if (up > h) for (const s of m.near) {
          const q = project(s.g, u, v), d = q.d - ROADS[s.t].tw;
          if (d < 0.5 && q.s > 0.02 && q.s < s.g.L - 0.02) up = Math.min(up, high(s, q.s) - (s.k ? 0.14 : 0.06) + Math.max(0, d) * 2.4);
        }
        h = Math.max(h, up);
      }
    }
    return h;
  };
  const inside = (u, v) => M.some((m) => {
    const [f, r] = local(m, u, v);
    return f > -0.09 && f < 0.14 && r < m.w;
  });
  const T = /* @__PURE__ */ new Set(), P = [], N = [], K = 12;
  for (const m of M) for (let y = Math.floor(m.y - 4); y <= m.y + 4; y++) for (let x = Math.floor(m.x - 4); x <= m.x + 4; x++) {
    const id = x + "," + y, [f, r] = local(m, x + 0.5, y + 0.5);
    if (T.has(id) || f < -1.8 || f > 2 || r > m.w + 1.6) continue;
    T.add(id);
    // the same two triangles the ground is made of, cut small
    const H = [land(x, y), land(x + 1, y), land(x, y + 1), land(x + 1, y + 1)], raw = (u, v) => v >= u ? H[0] + (H[2] - H[0]) * v + (H[3] - H[2]) * u : H[0] + (H[1] - H[0]) * u + (H[3] - H[1]) * v;
    const at = (u, v) => shape(x + u, y + v, raw(u, v)), any = (u, v) => shape(u, v, land(u, v));
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
      const c = [i / K, j / K, (i + 1) / K, (j + 1) / K];
      if (inside(x + (c[0] + c[2]) / 2, y + (c[1] + c[3]) / 2)) continue;
      for (const [u, v] of [[0, 1], [0, 3], [2, 3], [0, 1], [2, 3], [2, 1]].map(([a, b]) => [c[a], c[b]])) {
        P.push(x + u - HALF, at(u, v), y + v - HALF);
        const e = 0.12, X = x + u, Y = y + v, dx = (any(X - e, Y) - any(X + e, Y)) / (2 * e), dz = (any(X, Y - e) - any(X, Y + e)) / (2 * e), l = Math.hypot(dx, 1, dz);
        N.push(dx / l, 1 / l, dz / l);
      }
    }
  }
  const o = { tiles: T, P, N };
  cutBanks(o);
  return o;
}

// the middle of a roundabout
function island(r, o) {
  const K = 28, P = (q, i, h) => [r.x + Math.cos(i / K * 6.28319) * q, r.h + h, r.y + Math.sin(i / K * 6.28319) * q], R = r.r - ROADS[r.r > 2 ? 11 : 10].tw + 0.02;
  for (const far of [false, true]) for (let i = 0; i < K; i += far ? 2 : 1) {
    const e = far ? 2 : 1;
    o.quad(far, P(R, i, CURB - 2e-3), P(R, i + e, CURB - 2e-3), P(R * 0.45, i + e, 0.09), P(R * 0.45, i, 0.09), UP, LAWN);
    o.tri(far, P(R * 0.45, i, 0.09), P(R * 0.45, i + e, 0.09), P(0, 0, 0.12), UP, LAWN, 1.15);
  }
  const m = r.r > 2 ? 9 : 4;
  for (let i = 0; i < m; i++) {
    const a = i / m * 6.283 + 0.4, q = i % 3 && m > 4 ? R * 0.62 : R * 0.3;
    o.med.push([r.x + Math.cos(a) * q - HALF, r.h + 0.06, r.y + Math.sin(a) * q - HALF, i, 1.25]);
  }
}

const hashS = (t) => {
  let h = 7;
  for (let i = 0; i < t.length; i++) h = Math.imul(h, 31) + t.charCodeAt(i) | 0;
  return h;
};
const r2 = (v) => Math.round(v * 500);

export class RoadLayer {
  constructor(scene, mat, walkMat) {
    const mk = (m, layer) => {
      const q = new THREE.Mesh(new THREE.BufferGeometry(), m);
      q.frustumCulled = false;
      q.layers.set(layer);
      q.receiveShadow = true;
      q.visible = false;
      scene.add(q);
      return q;
    };
    this.a = mk(mat, 0);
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
    const D = new Set(), now = blocks.map(() => 0), S = blocks.map(() => new Set()), J = blocks.map(() => []), I = blocks.map(() => []), Q = blocks.map(() => []), p = {};
    for (const s of [...list, ...rails]) {
      const h = hashS([s.key, s.t, s.k, s.ring, s.slip, (s.xs || []).map((x) => r2(x.d) + "/" + r2(x.rw)).join(":"), s.side.flat().map(r2), r2(s.ha), r2(s.hb), r2(s.ma), r2(s.mb), r2(s.trim[0]), r2(s.trim[1])].join()), n = Math.ceil(s.g.L / 1) + 1;
      s.sg_ = h;
      for (let i = 0; i <= n; i++) {
        along(s.g, s.g.L * i / n, p);
        const b = blockAt(p.x - HALF, p.y - HALF).id;
        if (S[b].has(s)) continue;
        S[b].add(s);
        now[b] = now[b] + h | 0;
      }
    }
    for (const n of net.n.values()) {
      const b = blockAt(n.x - HALF, n.y - HALF).id;
      J[b].push(n);
      now[b] = now[b] + hashS(n.ctl + "," + n.arms.map((a) => a.s.sg_ + a.end).join()) * 3 | 0;
    }
    const RN = blocks.map(() => []);
    for (const n of net.rn.values()) {
      const b = blockAt(n.x - HALF, n.y - HALF).id;
      RN[b].push(n);
      now[b] = now[b] + hashS(n.arms.map((a) => a.s.sg_ + a.end).join()) * 11 | 0;
    }
    for (const r of net.rb) {
      const b = blockAt(r.x - HALF, r.y - HALF).id;
      I[b].push(r);
      now[b] = now[b] + hashS([r.x, r.y, r.r, r.h].join()) * 5 | 0;
    }
    for (const c of net.cn) for (const q of quaysOf(c)) {
      const b = blockAt(q.m.x - HALF, q.m.y - HALF).id;
      Q[b].push(q);
      now[b] = now[b] + hashS([r2(q.m.x), r2(q.m.y), r2(q.m.nx)].join()) * 7 | 0;
    }
    for (const b of blocks) if (now[b.id] !== this.sum[b.id]) D.add(b.id);
    for (const id of redo || []) if (this.blk[id]) D.add(id);
    this.sum = now;
    if (!D.size) return false;
    for (const id of D) {
      const b = blocks[id], o = new Out();
      for (const s of S[id]) (isRail(s.t) ? railSeg : segment)(s, b, o);
      for (const n of RN[id]) railNode(n, b, o);
      for (const n of J[id]) junction(n, b, o);
      for (const r of I[id]) island(r, o);
      for (const q of Q[id]) drawQuay(q, o);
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
    const fill = (n, keys, size) => {
      const r = new Float32Array(n / 3 * size);
      let at = 0;
      for (const o of this.blk) if (o) for (const k of keys) {
        r.set(o[k], at);
        at += o[k].length;
      }
      return new THREE.BufferAttribute(r, size);
    };
    const set = (P, at) => {
      const g = new THREE.BufferGeometry();
      for (const k in at) g.setAttribute(k, at[k]);
      P.mesh.geometry.dispose();
      P.mesh.geometry = g;
      P.key = "";
    };
    set(this.pa, { position: fill(na, ["ap", "dp"], 3), normal: fill(na, ["an", "dn"], 3), uv: fill(na, ["au", "du"], 2) });
    const walk = { position: fill(nb, ["bp", "cp"], 3), normal: fill(nb, ["bn", "cn"], 3), color: fill(nb, ["bc", "cc"], 3) };
    set(this.pb, walk);
    set(this.ps, walk);
    this.gen++;
    this.dirt = true;
    this.redone = D;
    return true;
  }
  gather() {
    this.dirt = false;
    const A2 = [], B = [], S2 = [], near = V.q.l0 * 1.6;
    let ka = this.gen + ":", kb = ka, ks = ka;
    for (const b of blocks) {
      const o = this.blk[b.id];
      if (!o) continue;
      if (b.vis) {
        const n = b.d < near;
        A2.push([o.a0, (o.ap.length + (n ? o.dp.length : 0)) / 3]);
        B.push(n ? [o.b0, o.bp.length / 3] : [o.c0, o.cp.length / 3]);
        ka += b.id + (n ? "n" : "f");
        kb += b.id + (n ? "n" : "f");
      }
      if (b.sh) {
        const n = b.d < V.q.sd;
        if (n || o.bridge) {
          S2.push(n ? [o.b0, o.bp.length / 3] : [o.c0, o.cp.length / 3]);
          ks += b.id + (n ? "n" : "f");
        }
      }
    }
    this.pa.set(A2, ka);
    this.pb.set(B, kb);
    this.ps.set(S2, ks);
  }
}
