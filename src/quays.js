// Brightwater: quays.js
// Draws the stone banks of canals, and the ground beside them cut off exactly at the wall.
import { HALF, clamp, hash2, lerp } from "./util.js";
import { W, corner } from "./world.js";
import { WAYS } from "./roadinfo.js";
import { BED, along, bankCorner, channel, land, net, quay, roadAt, walled, wayShape } from "./net.js";

const STONE = [0.6, 0.57, 0.5], COPE = [0.74, 0.71, 0.63], WET = [0.3, 0.31, 0.26], PATH = [0.66, 0.62, 0.53], UP = [0, 1, 0];
const WIDE = 0.62;

// The outline of a canal as short stretches: { x, y, nx, ny (away from the water), d } point by point, in runs
function outline(c) {
  const g = wayShape(c), hw = WAYS[c.t].hw, p = {}, runs = [], n = Math.max(1, Math.ceil(g.L / (g.straight ? 1 : 0.45)));
  const side = (k) => {
    const r = [];
    for (let i = 0; i <= n; i++) {
      along(g, g.L * i / n, p);
      r.push({ x: p.x - p.ty * k * hw, y: p.y + p.tx * k * hw, nx: -p.ty * k, ny: p.tx * k });
    }
    return r;
  };
  const cap = (end) => {
    along(g, end ? g.L : 0, p);
    const a0 = Math.atan2(p.ty, p.tx) + (end ? 0 : Math.PI), m = Math.ceil(hw * 5) + 3, r = [];
    for (let i = 0; i <= m; i++) {
      const a = a0 - Math.PI / 2 + Math.PI * i / m;
      r.push({ x: p.x + Math.cos(a) * hw, y: p.y + Math.sin(a) * hw, nx: Math.cos(a), ny: Math.sin(a) });
    }
    return r;
  };
  runs.push(side(1), side(-1), cap(0), cap(1));
  return runs;
}

// is there a wall at this point: not inside another channel, and not where the canal opens into water
const stands = (q, c) => {
  const o = channel(q.x, q.y, 0.1, (z) => z !== c);
  if (o && o.f < -0.03) return false;
  const x = q.x + q.nx * 1.3, y = q.y + q.ny * 1.3;
  return (quay(x, y) ?? land(x, y)) > -0.05;
};
const topAt = (x, y) => Math.max(0.3, quay(x, y) ?? land(x, y)) + 0.035;

export function quaysOf(c) {
  if (!walled(c)) return [];
  const out = [];
  for (const r of outline(c)) {
    let len = 0;
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx: (a.nx + b.nx) / 2, ny: (a.ny + b.ny) / 2 };
      len += Math.hypot(b.x - a.x, b.y - a.y);
      if (stands(m, c)) out.push({ a, b, m, len });
    }
  }
  return out;
}

export function drawQuay({ a, b, m, len }, o) {
  const P = (q, f, h) => [q.x + q.nx * f, h, q.y + q.ny * f], ha = topAt(a.x + a.nx * WIDE, a.y + a.ny * WIDE), hb = topAt(b.x + b.nx * WIDE, b.y + b.ny * WIDE), IN = [-m.nx, 0, -m.ny], OUT = [m.nx, 0, m.ny], k = 0.93 + 0.12 * hash2(Math.round(m.x * 3), Math.round(m.y * 3), 3), under = roadAt(m.x + m.nx * 0.3, m.y + m.ny * 0.3);
  for (const far of [false, true]) {
    // the wall, darker where the water laps at it, a lip of pale stone, then a paved path
    o.quad(far, P(a, 0, -1.1), P(b, 0, -1.1), P(b, 0, 0.07), P(a, 0, 0.07), IN, WET, k);
    o.quad(far, P(a, 0, 0.07), P(b, 0, 0.07), P(b, 0, hb), P(a, 0, ha), IN, STONE, k);
    if (under && under.seg.k === 0) continue;
    o.quad(far, P(a, 0, ha), P(b, 0, hb), P(b, 0.1, hb), P(a, 0.1, ha), UP, COPE, k);
    o.quad(far, P(a, 0.1, ha), P(b, 0.1, hb), P(b, WIDE, hb), P(a, WIDE, ha), UP, PATH, k);
    o.quad(far, P(a, WIDE, ha), P(b, WIDE, hb), P(b, WIDE, hb - 0.4), P(a, WIDE, ha - 0.4), OUT, STONE, 0.8);
  }
  // bollards, and a ladder now and then
  if (Math.floor(len / 1.6) !== Math.floor((len - Math.hypot(b.x - a.x, b.y - a.y)) / 1.6) && !under) {
    const h = (ha + hb) / 2;
    o.box(false, m.x + m.nx * 0.09, h, m.y + m.ny * 0.09, 0.022, 0.022, 0.07, m.ny, m.nx, [0.12, 0.13, 0.14]);
    if (hash2(Math.round(len), Math.round(m.x), 8) < 0.3) for (const s of [-1, 1]) o.box(false, m.x - m.nx * 0.012 + m.ny * s * 0.04, -0.15, m.y - m.ny * 0.012 - m.nx * s * 0.04, 0.008, 0.008, h + 0.15, 1, 0, [0.5, 0.16, 0.1]);
  }
}

// The ground tiles a wall runs through, cut along it. Adds to the lists that holes() in roads.js fills.
export function cutBanks({ tiles: T, P, N }) {
  const F = (u, v) => channel(u, v, 2.5, walled)?.f ?? 2.5;
  for (const c of net.cn) if (walled(c)) {
    const r = WAYS[c.t].hw + 1.6, [x0, y0, x1, y1] = (wayShape(c), c.box);
    for (let y = Math.floor(y0 - r); y <= y1 + r; y++) for (let x = Math.floor(x0 - r); x <= x1 + r; x++) {
      const id = x + "," + y, f = [F(x, y), F(x + 1, y), F(x, y + 1), F(x + 1, y + 1)];
      if (T.has(id) || Math.min(...f) >= BED || Math.max(...f) <= 0 && F(x + 0.5, y + 0.5) < 0) continue;
      T.add(id);
      const B = [bankCorner(x, y), bankCorner(x + 1, y), bankCorner(x, y + 1), bankCorner(x + 1, y + 1)], D = [corner(x, y), corner(x + 1, y), corner(x, y + 1), corner(x + 1, y + 1)].map((h, i) => f[i] < BED ? h : -1);
      const mix = (H, u, v) => (H[0] * (1 - u) + H[1] * u) * (1 - v) + (H[2] * (1 - u) + H[3] * u) * v, K = 3;
      const l = Math.hypot(B[0] - B[1] + B[2] - B[3], 4, B[0] + B[1] - B[2] - B[3]) || 1, n = [(B[0] - B[1] + B[2] - B[3]) / l, 2 * 2 / l, (B[0] + B[1] - B[2] - B[3]) / l];
      const put = (poly, H, m) => {
        for (let i = 2; i < poly.length; i++) for (const q of [poly[0], poly[i - 1], poly[i]]) {
          P.push(x + q[0] - HALF, mix(H, q[0], q[1]), y + q[1] - HALF);
          N.push(...m);
        }
      };
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        const q = [[i / K, j / K], [i / K, (j + 1) / K], [(i + 1) / K, (j + 1) / K], [(i + 1) / K, j / K]].map(([u, v]) => [u, v, F(x + u, y + v)]);
        for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
          const dry = [], wet = [];
          for (let e = 0; e < 3; e++) {
            const a = t[e], b = t[(e + 1) % 3];
            (a[2] >= 0 ? dry : wet).push(a);
            if (a[2] >= 0 !== b[2] >= 0) {
              const k = clamp(a[2] / (a[2] - b[2]), 0, 1), z = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), 0];
              dry.push(z);
              wet.push(z);
            }
          }
          if (dry.length > 2) put(dry, B, n);
          if (wet.length > 2) put(wet, D, UP);
        }
      }
    }
  }
}
