// Brightwater: models.js
import { clamp, rng } from "./util.js";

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
// Level of detail being built: 0 full, 1 without small parts, 2 plain shapes for far away and shadows.
// Small parts are dropped inside the builder, so random choices (and so each building's look) stay the same.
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
    // far away, white cornices, roof edges and tall corner posts still show; other thin parts do not
    if (this.lod && !o.keep && !(h > 1 && !this.veh) && (big2(w, h, d) < this.min || this.lod > 1 && !this.veh && Math.min(w, h, d) < 0.055 && (w * d < 0.25 || y < 0.05))) return this;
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
    if (w * d < this.min * 1.6) return this;
    const a = w / 2, b = d / 2;
    this.quad([x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], col, fx, u, v);
    return this;
  }
  // extruded polygon, points counter-clockwise seen from above as [x,z]
  ext(pts, y, h, col, o = {}) {
    if (this.lod > 1 && h < 0.055 && (y < 0.05 || Math.max(...pts.map((p) => Math.abs(p[0]))) * Math.max(...pts.map((p) => Math.abs(p[1]))) < 0.06)) return this;
    if (this.lod > 1 && pts.length > 10 && !o.smooth) pts = corners(pts);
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
    const n0 = o.n || 14, n = this.lod ? Math.min(n0, this.lod > 1 ? r > 0.3 ? 8 : 5 : r > 0.3 ? 14 : r > 0.1 ? 8 : 5) : n0, pts = [];
    if (this.lod && !o.keep && big2(2 * r, h, 2 * r) < this.min) return this;
    for (let i = 0; i < n; i++) {
      const a = -i / n * Math.PI * 2;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return this.at(x, 0, z, 0, () => this.ext(pts, y, h, col, { smooth: n0 > 8, ...o }));
  }
  // hyperboloid / lathe from [radius,height] pairs
  lathe(x, y, z, prof, col, o = {}) {
    const n0 = o.n || 18, n = this.lod > 1 ? Math.min(n0, 8) : this.lod ? Math.min(n0, 12) : n0;
    this.at(x, y, z, 0, () => {
      for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) {
        const a = -i / n * 6.2832, b = -(i + 1) / n * 6.2832, [r0, h0] = prof[j], [r1, h1] = prof[j + 1], dy = (r0 - r1) / (Math.hypot(h1 - h0, r0 - r1) || 1), k = Math.sqrt(Math.max(0, 1 - dy * dy)), na = [Math.cos(a) * k, dy, Math.sin(a) * k], nb = [Math.cos(b) * k, dy, Math.sin(b) * k];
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
    const a = w / 2, b = d / 2, e = o.e ?? 0.035, dr = h * e / b, wall = o.wall ?? "#eee", A2 = a + (o.ex ?? 0.03), B = b + e, Y = y - dr, T = 0.025;
    this.quad([x - A2, Y, z + B], [x + A2, Y, z + B], [x + A2, y + h, z], [x - A2, y + h, z], col, F.TILE, A2 * 2 / 0.2, 1, o.t ? 1 : 0);
    this.quad([x + A2, Y, z - B], [x - A2, Y, z - B], [x - A2, y + h, z], [x + A2, y + h, z], col, F.TILE, A2 * 2 / 0.2, 1, o.t ? 1 : 0);
    if (!this.lod) this.quad([x - A2, Y - T, z + B], [x + A2, Y - T, z + B], [x + A2, Y, z + B], [x - A2, Y, z + B], "#f3f1ea");
    if (!this.lod) this.quad([x + A2, Y - T, z - B], [x - A2, Y - T, z - B], [x - A2, Y, z - B], [x + A2, Y, z - B], "#f3f1ea");
    for (const s of [1, -1]) {
      const X = x + s * a, Xo = x + s * A2;
      const q = [[X, y, z + b], [X, y, z - b], [X, y + h, z]];
      s > 0 ? this.tri(q[0], q[1], q[2], wall, [0], null, o.wt ?? 1) : this.tri(q[1], q[0], q[2], wall, [0], null, o.wt ?? 1);
      if (!this.lod) for (const zz of [1, -1]) {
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
    if (this.lod && 3 * r * r < this.min) return this;
    const g = this.lod > 1 ? octGeo() : blobGeo(this.lod ? 0 : o.d ?? 1), sy = o.sy ?? 1, R3 = rng(x * 991 + z * 577 + y * 131 | 0 + 7);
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
    if (this.lod && Math.max(...pts.map((p) => p[2])) < 0.004) return this;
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
    if (this.lod > 1 || this.lod && !this.veh) return this;
    if (this.lod) {
      const X = x + dir * w / 2, q = (i) => [X, y + Math.sin(i / 6 * 6.2832) * r, z + Math.cos(i / 6 * 6.2832) * r];
      for (let i = 1; i < 5; i++) dir > 0 ? this.tri(q(0), q(i + 1), q(i), "#1d2023") : this.tri(q(0), q(i), q(i + 1), "#1d2023");
      return this;
    }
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
// keep only the ends of the long edges, so a rounded rectangle becomes a chamfered one
var corners = (pts) => {
  const n = pts.length, L = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][1] - p[1])), m = Math.max(...L) * 0.3, r = pts.filter((_, i) => L[i] > m || L[(i + n - 1) % n] > m);
  return r.length > 3 && r.length < n ? r : pts;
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

function roofStuff(g, R3, w, d, y, n = 3) {
  for (let i = 0; i < n; i++) ac(g, R3.r(-w / 2 + 0.12, w / 2 - 0.12), y, R3.r(-d / 2 + 0.12, d / 2 - 0.12), R3.r(0.8, 1.3));
  if (R3() < 0.5) {
    g.cyl(R3.r(-w / 4, w / 4), y, R3.r(-d / 4, d / 4), 0.06, 0.13, "#b9a58a", { n: 10, top: "#8b7a63" });
  }
}

var parapet = (g, w, d, y, col, t = 1, h = 0.05, k = 0.03) => {
  if (g.lod > 1) { // just the outside and the top edge
    if (w * d > 0.2) for (const [r, W1, D1] of [[0, w, d], [1, d, w], [2, w, d], [3, d, w]]) g.at(0, y, 0, r * Math.PI / 2, () => {
      const a = W1 / 2, b = D1 / 2, i = b - k * 1.3;
      g.quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b], col, 0, 1, 1, t);
      g.quad([-a, h, b], [a, h, b], [a, h, i], [-a, h, i], col, 0, 1, 1, t);
    });
    return;
  }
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
    for (let i = 2; i < floors; i += 3) g.cyl(0, y + i * fh - 0.012, 0, r + 0.018, 0.03, "#f3f4f2", { n: 24, open: g.lod > 1 });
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
      g.ext(p.map((q) => [q[0] * s * 1.02, q[1] * s * 1.02]), yy - 0.03, 0.04, "#eef0ef", { open: g.lod > 1 && i < n - 1 });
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
// a digger, for quarries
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
    // terraces cut into the rock, higher at the back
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
    // winding tower over the shaft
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
    // fields in rows, each with its own crop
    for (const [x, z, w, d, c] of [[-0.95, -0.75, 1.9, 1.25, "#c9a94a"], [1.05, -0.75, 1.6, 1.25, "#7d9a3c"], [-1.2, 0.75, 1.35, 1.2, "#8fae4a"]]) {
      g.box(x, 0, z, w, 0.014, d, "#7a5f40");
      const n = Math.round(d / 0.11);
      for (let i = 0; i < n; i++) g.box(x, 0.01, z - d / 2 + (i + 0.5) * d / n, w - 0.08, 0.05 + (i % 3) * 8e-3, 0.06, c, { fx: F.GRASS, keep: 1 });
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
    const R3 = rng(77), C = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a", "#d9d6cc", "#3a4f63"];
    lot(g, 5, 3, "#85847e", 0);
    // rows of boxes, with lanes between them
    for (let r = 0; r < 4; r++) for (let x = 0; x < 6; x++) {
      const n = R3.i(1, 4), X = -2.2 + x * 0.47 + (x > 2 ? 0.22 : 0), Z = -1.22 + r * 0.36;
      for (let y = 0; y < n; y++) g.box(X, y * 0.135, Z, 0.42, 0.13, 0.15, R3.pick(C), { fx: F.METAL, fh: 0.13, cw: 0.05, keep: 1 });
    }
    // the yard crane that spans them
    for (const x of [-2.46, -0.66]) for (const z of [-0.9, -0.5]) g.box(x, 0, z, 0.05, 0.9, 0.05, "#d9822b", { keep: 1 });
    for (const z of [-0.9, -0.5]) g.box(-1.56, 0.88, z, 1.9, 0.07, 0.06, "#d9822b", { keep: 1 });
    g.box(-1.3, 0.8, -0.7, 0.26, 0.12, 0.5, "#e8e4da");
    // shed, office and gate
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
    // a roof like a row of sails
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
    // net lofts in different colours
    for (const [x, c, r] of [[0.55, "#a63c2c", "#4a4f54"], [0.98, "#d8a531", "#5a4438"], [1.28, "#3f7f6a", "#4a4f54"]]) {
      g.box(x, 0, -0.55, 0.3, 0.3, 0.42, c, { front: F.WIN, cw: 0.15, fh: 0.3 });
      g.gable(x, 0.3, -0.55, 0.3, 0.15, 0.42, r, { wall: c, wt: 0 });
    }
    for (let i = 0; i < 9; i++) g.box(0.5 + (i % 3) * 0.13, Math.floor(i / 3) * 0.07, 0.1 + R3.r(-0.02, 0.02), 0.11, 0.065, 0.16, R3.pick(["#3f8fb5", "#d8732a", "#e8e4d8"]));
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
    const C = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a"];
    for (let x = 0; x < 3; x++) for (let y = 0; y < (x === 1 ? 3 : 2); y++) g.box(1.18, y * 0.135, -0.65 + x * 0.17, 0.42, 0.13, 0.14, R3.pick(C), { fx: F.METAL, fh: 0.13, cw: 0.05, keep: 1 });
    for (let i = 0; i < 4; i++) g.box(0.95 + (i % 2) * 0.28, i > 1 ? 0.13 : 0, 0.75, 0.13, 0.13, 0.34, R3.pick(C), { fx: F.METAL, fh: 0.13, cw: 0.05 });
    sign(g, -0.2, 0.43, 0.03, 0.8, 0.09, "#6fb1ff");
  },
  // a goods yard: tracks along the back (-z), a crane over them, containers, and the street in front (+z)
  freight(g) {
    const C = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a", "#d9d6cc"], R3 = rng(5);
    lot(g, 4, 2, "#8d8a80", 0);
    g.box(0, 0, -0.62, 3.94, 0.06, 0.7, "#a9a598");
    for (let i = 0; i < 9; i++) for (let j = 0; j < 1 + (i % 3 === 0 ? 1 : 0); j++) g.box(-1.75 + i * 0.4, 0.06 + j * 0.13, -0.45 + (i % 2) * 0.22, 0.36, 0.12, 0.16, R3.pick(C), { fx: F.METAL, fh: 0.12, cw: 0.06 });
    // a gantry crane on legs
    for (const x of [-0.5, 1.1]) for (const z of [-0.98, 0.0]) g.box(x, 0, z, 0.05, 0.62, 0.05, "#e0b43a", { keep: 1 });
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
    // the beam itself moves: see "nod"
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
    // derrick
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const f of [1, -1]) g.quad([0.1 + a * 0.28 - 0.015 * f, 1.02, -0.15 + b * 0.28], [0.1 + a * 0.28 + 0.015 * f, 1.02, -0.15 + b * 0.28], [0.1 + a * 0.06 + 0.015 * f, 2.5, -0.15 + b * 0.06], [0.1 + a * 0.06 - 0.015 * f, 2.5, -0.15 + b * 0.06], "#c9462f");
    for (const t of [0.2, 0.42, 0.62, 0.8]) g.box(0.1, 1.02 + 1.48 * t, -0.15, 0.58 - t * 0.46, 0.02, 0.58 - t * 0.46, "#c9462f");
    g.box(0.1, 2.5, -0.15, 0.2, 0.05, 0.2, "#f2efe6", K);
    beacon(g, 0.1, 2.56, -0.15);
    // quarters, helipad, tanks, crane and the flare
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
    const R3 = rng(41), ST = "#cfd4d2", P = "#9aa2a4";
    lot(g, 4, 3, "#8d8a80", 0);
    // distilling columns with rings and ladders
    for (const [x, z, r, h] of [[-1.5, -0.95, 0.13, 2], [-1.05, -1.05, 0.17, 1.55], [-0.55, -0.95, 0.11, 1.75], [-0.15, -1.1, 0.14, 1.2]]) {
      g.cyl(x, 0, z, r, h, ST, { n: 14 });
      g.dome(x, h, z, r, ST, { k: 4 });
      for (let t = 0.3; t < 1; t += 0.22) g.cyl(x, h * t, z, r + 0.045, 0.015, "#d9a92b", { n: 12 });
    }
    beacon(g, -1.5, 2.14, -0.95);
    // pipe racks
    for (const z of [-0.5, -0.36]) g.box(-0.7, 0.4, z, 2.2, 0.035, 0.035, P, { keep: 1 });
    for (const x of [-1.7, -1.1, -0.5, 0.1]) g.box(x, 0, -0.43, 0.03, 0.42, 0.22, "#7b8487");
    for (let i = 0; i < 5; i++) g.box(-1.6 + i * 0.42, 0.2, -0.7, 0.03, 0.03, 0.5, R3.pick([P, "#c46a2c", "#3f8fb5"]));
    g.cyl(0.45, 0, -1.2, 0.07, 1.9, "#d8d3c7", { n: 10, s: 0.8 });
    g.cyl(0.45, 1.7, -1.2, 0.062, 0.1, "#c2452f", { n: 10 });
    g.smoke.push([0.45, 1.95, -1.2, 1.3]);
    g.cyl(0.8, 0, -1.25, 0.035, 2.1, "#8a9091", { n: 6, keep: 1 });
    g.blob(0.8, 2.12, -1.25, 0.06, "#ffb13b", { sy: 1.9, d: 0, fx: F.LAMP });
    // storage
    for (const [x, z, r] of [[1.35, -0.8, 0.5], [1.4, 0.35, 0.46], [0.4, 0.2, 0.34]]) {
      g.cyl(x, 0, z, r, 0.34, "#e9e6dc", { n: 26 });
      g.lathe(x, 0.34, z, [[r, 0], [0.02, 0.06]], "#d6d2c6", { n: 26 });
      g.cyl(x, 0.2, z, r + 4e-3, 0.04, "#c46a2c", { n: 26 });
    }
    for (const x of [-1.5, -1.2]) g.dome(x, 0.16, 0.25, 0.17, "#eef0ee", { k: 6 }).cyl(x, 0, 0.25, 0.06, 0.12, P, { n: 6 });
    g.box(-0.9, 0, 1.05, 1.5, 0.34, 0.5, "#e7e2d6", { fx: F.RIBBON, fh: 0.34, cw: 0.2 });
    g.box(-0.9, 0.34, 1.05, 1.56, 0.03, 0.56, "#54646a");
    for (const x of [0.45, 1]) g.at(x, 5e-3, 1.1, 1.57, () => vehicle.truck(g));
    sign(g, -0.9, 0.22, 1.31, 0.6, 0.09, "#ffb13b");
  },
  plastics(g) {
    lot(g, 3, 3, "#94918a", 0);
    g.box(-0.3, 0, -0.55, 2.1, 0.55, 1.4, "#dfe4e6", { fx: F.METAL, fh: 0.55, cw: 0.18, top: "#8a9499" });
    for (let i = 0; i < 4; i++) g.box(-1.05 + i * 0.5, 0.55, -0.55, 0.16, 0.12, 1.1, "#9fb4bd", { fx: F.GLASS, fh: 0.12 });
    const C = ["#d8402a", "#2f6d8c", "#f2c230", "#4f9f6a"];
    for (let i = 0; i < 4; i++) {
      g.cyl(1.15, 0, -1.15 + i * 0.36, 0.14, 0.95, "#f0f1ee", { n: 14 });
      g.lathe(1.15, 0.95, -1.15 + i * 0.36, [[0.14, 0], [0.03, 0.1]], C[i], { n: 14 });
      g.cyl(1.15, 0.7, -1.15 + i * 0.36, 0.143, 0.08, C[i], { n: 14 });
    }
    g.cyl(-1.2, 0, 0.35, 0.06, 1.1, "#c9ccc9", { n: 8 });
    g.smoke.push([-1.2, 1.15, 0.35, 0.5]);
    for (let i = 0; i < 12; i++) g.box(-1.15 + (i % 4) * 0.17, Math.floor(i / 4) % 2 * 0.09, 0.72 + Math.floor(i / 8) * 0.2, 0.14, 0.08, 0.14, C[i % 4]);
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
    // a pylon at the back, transformers in front
    const py = (x, z, H) => {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.quad([x + a * 0.13 - 8e-3, 0, z + b * 0.13], [x + a * 0.13 + 8e-3, 0, z + b * 0.13], [x + a * 0.025 + 8e-3, H, z + b * 0.025], [x + a * 0.025 - 8e-3, H, z + b * 0.025], "#8f9a9e");
        g.quad([x + a * 0.13 + 8e-3, 0, z + b * 0.13], [x + a * 0.13 - 8e-3, 0, z + b * 0.13], [x + a * 0.025 - 8e-3, H, z + b * 0.025], [x + a * 0.025 + 8e-3, H, z + b * 0.025], "#7c878b");
      }
      for (const t of [0.25, 0.5, 0.72]) g.box(x, H * t, z, 0.27 - t * 0.2, 0.012, 0.27 - t * 0.2, "#8f9a9e");
      for (const [t, w] of [[0.7, 0.62], [0.82, 0.5], [0.94, 0.36]]) {
        g.box(x, H * t, z, w, 0.02, 0.025, "#8f9a9e", { keep: 1 });
        for (const s of [-1, 1]) g.cyl(x + s * w / 2, H * t - 0.07, z, 0.012, 0.07, "#5d7f74", { n: 5 });
      }
      beacon(g, x, H + 0.01, z);
    };
    py(-0.45, -0.6, 1.75);
    py(0.55, -0.6, 1.75);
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
    for (let i = 0; i < 4; i++) g.box(-1.05 + i * 0.36, 0, 0.55, 0.26, 0.05 + (i % 2) * 0.06, 0.18, "#c99a5f");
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
    // blast furnace with its charging ramp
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
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2 + (i % 2); k++) g.box(-1.5 + i * 0.42, k * 0.06, 0.65, 0.34, 0.055, 0.36, "#a3aeb3", { fx: F.METAL });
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
      g.box(x, 0.22, 0.53, 1.0, 0.035, 0.012, "#39d0ff", { fx: F.LAMP, keep: 1 });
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
    // a roof like a row of sails
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = -1.75 + i * 3.5 / n, b = a + 3.5 / n, z0 = -0.98, z1 = 1, h = 0.52, t = 1.02 - Math.abs(i - 2) * 0.1;
      g.quad([a, h, z1], [b, h, z1], [b, t, z0 * 0.2], [a, t * 0.94, z0 * 0.2], "#cdd5d6");
      g.quad([b, h, z0], [a, h, z0], [a, t * 0.94, z0 * 0.2], [b, t, z0 * 0.2], "#bcc6c8");
      g.tri([b, h, z1], [b, h, z0], [b, t, z0 * 0.2], "#aab5b8");
      g.tri([a, h, z0], [a, h, z1], [a, t * 0.94, z0 * 0.2], "#aab5b8");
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
  // the platform along the back (-z), where the track runs; the street in front (+z)
  station(g) {
    lot(g, 4, 2, "#b8b2a4", 0);
    g.box(0, 0, -0.68, 3.94, 0.09, 0.62, "#c9c3b4", { top: "#cfc9ba" });
    g.box(0, 0.09, -0.97, 3.94, 3e-3, 0.04, "#f2c230");
    // canopy on posts
    for (let i = 0; i < 7; i++) g.box(-1.65 + i * 0.55, 0.09, -0.62, 0.035, 0.36, 0.035, "#4e5a60", { keep: 1 });
    g.box(0, 0.45, -0.7, 3.7, 0.035, 0.5, "#6f8f97", { top: "#d9dcd8" });
    g.box(0, 0.45, -0.94, 3.7, 0.07, 0.02, "#2f6d8c");
    for (const x of [-1.2, -0.2, 0.8]) bench(g, x, -0.55);
    for (const x of [-1.45, 0.3, 1.5]) sign(g, x, 0.32, -0.9, 0.22, 0.06, "#ffffff");
    // the hall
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
  },
  // ---------- multiplayer: research and military ----------
  lab(g) {
    lot(g, 2, 2, "#9aa98a");
    g.box(-0.15, 0, -0.25, 1.4, 0.5, 0.9, "#eef1f2", { fx: F.RIBBON, fh: 0.25, cw: 0.2, top: "#a9b2b5" });
    g.at(-0.15, 0, -0.25, 0, () => parapet(g, 1.42, 0.92, 0.5, "#d4dadc", 0));
    g.dome(0.35, 0.5, -0.35, 0.26, "#dfe6e8", { k: 6 });
    g.box(0.35, 0.68, -0.35, 0.04, 0.12, 0.3, "#3a4247");
    g.box(-0.55, 0, 0.45, 0.5, 0.28, 0.3, "#9cb9c9", { fx: F.GLASS, cw: 0.12 });
    antenna(g, -0.7, 0.5, -0.5, 0.45);
    sign(g, -0.15, 0.3, 0.21, 0.5, 0.07, "#62d0ff");
    g.tree(0.75, 0.6, 0.9);
  },
  testrange(g) {
    lot(g, 4, 3, "#a49b7f", 0);
    g.box(0, 0, 0.3, 3.6, 0.01, 0.5, "#5f5d58", { top: "#5f5d58" });
    for (let i = 0; i < 7; i++) g.box(-1.6 + i * 0.5, 0.012, 0.3, 0.18, 0.004, 0.04, "#f2efe6");
    g.box(-1.3, 0, -0.8, 1, 0.4, 0.7, "#c9c6b8", { fx: F.METAL, fh: 0.4, cw: 0.3, top: "#6d6f6c" });
    g.gable(0.4, 0, -0.8, 1.2, 0.5, 0.9, "#7d8b75", { wall: "#b9b6a6", wt: 0 });
    for (const [x, z] of [[1.55, -0.9], [1.6, 0.9], [-1.7, 1.1]]) g.box(x, 0, z, 0.3, 0.16, 0.3, "#8a8574", { top: "#6e6a5c" });
    g.lathe(1.2, 0, 0.95, [[0.18, 0], [0.12, 0.25], [0.02, 0.5]], "#d5d2c8", { n: 10 });
    flag(g, -1.8, -0.2, "#d8402a");
    antenna(g, 1.7, 0, -0.2, 1);
  },
  barracks(g) {
    lot(g, 3, 2, "#8f9a6c", 0);
    for (const x of [-0.8, 0.45]) {
      g.box(x, 0, -0.4, 1, 0.34, 0.6, "#c7c2a9", { fx: F.WIN, cw: 0.16, fh: 0.17, top: "#5f6a4a" });
      g.gable(x, 0.34, -0.4, 1, 0.16, 0.6, "#56613f", { wall: "#c7c2a9", wt: 0 });
    }
    g.box(-0.15, 0, 0.45, 2.4, 0.01, 0.7, "#8d8a80", { top: "#8d8a80" });
    for (let i = 0; i < 5; i++) g.at(-1 + i * 0.4, 5e-3, 0.45, 0, () => vehicle.truck(g));
    g.box(1.3, 0, -0.75, 0.05, 0.9, 0.05, "#8a8f91");
    g.box(1.3, 0.9, -0.75, 0.25, 0.14, 0.25, "#6f7a5a");
    flag(g, 1.3, 0.75, "#3f6b3a");
  },
  airbase(g) {
    lot(g, 6, 3, "#8ea06a");
    g.box(0, 0, -0.5, 5.8, 0.01, 0.7, "#55575a", { top: "#55575a" });
    for (let i = 0; i < 12; i++) g.box(-2.6 + i * 0.47, 0.012, -0.5, 0.25, 0.003, 0.04, "#f2efe6");
    g.box(0, 0, 0.35, 4, 0.01, 0.35, "#66686b", { top: "#66686b" });
    for (const x of [-2.2, -1.1]) {
      g.lathe(x, 0, 0.95, [[0.48, 0], [0.42, 0.28], [0.01, 0.46]], "#9aa1a0", { n: 16 });
    }
    g.box(1.6, 0, 0.95, 1.4, 0.4, 0.6, "#c9ccc8", { fx: F.METAL, fh: 0.4, cw: 0.3, top: "#7b8285" });
    g.cyl(0.4, 0, 1.0, 0.12, 0.9, "#d9d6cc", { n: 10 });
    g.box(0.4, 0.9, 1.0, 0.36, 0.2, 0.36, "#8fb0c4", { fx: F.GLASS, cw: 0.1 });
    for (const [x, z, r] of [[-0.3, 0.35, 0.3], [0.5, 0.35, 0.3], [1.3, 0.35, 0.3], [2.2, -0.5, 1.57]]) g.at(x, 0.02, z, r, () => {
      g.box(0, 0.03, 0, 0.06, 0.05, 0.42, "#7b8a8c");
      g.box(0, 0.05, -0.04, 0.42, 0.012, 0.13, "#6d7b7d");
      g.box(0, 0.06, 0.17, 0.16, 0.01, 0.06, "#6d7b7d");
      g.box(0, 0.06, 0.17, 0.012, 0.09, 0.05, "#6d7b7d");
    });
    beacon(g, 0.4, 1.12, 1.0);
  },
  navalbase(g) {
    lot(g, 4, 3, "#8b8c86", 0);
    g.box(0, 0, -1.2, 4, 0.06, 0.6, "#a6a49c", { top: "#9a9890" });
    for (const [x, L] of [[-1, 1.5], [0.9, 1.2]]) g.at(x, 0, -1.25, 1.57, () => {
      g.box(0, 0, 0, 0.26, 0.1, L, "#6f7d86", { top: "#7f8c94" });
      g.box(0, 0.1, -0.05, 0.16, 0.12, L * 0.3, "#8995a0");
      g.cyl(0, 0.22, -0.05, 0.03, 0.18, "#6f7d86", { n: 6 });
      g.box(0, 0.1, L * 0.3, 0.08, 0.05, 0.12, "#5b6770");
    });
    g.box(-0.6, 0, 0.1, 1.6, 0.45, 0.8, "#cfd2cf", { fx: F.METAL, fh: 0.45, cw: 0.3, top: "#6d7a80" });
    g.box(1.2, 0, 0.2, 0.9, 0.55, 0.6, "#e5e3dc", { fx: F.RIBBON, fh: 0.18, cw: 0.15 });
    g.box(1.2, 0.55, 0.2, 0.94, 0.04, 0.64, "#2f4f6c");
    antenna(g, 1.5, 0.55, 0.1, 0.6);
    flag(g, -1.75, 0.9, "#2f4f6c");
  },
  bunker(g) {
    lot(g, 2, 2, "#8c9467");
    g.lathe(0, 0, -0.1, [[0.72, 0], [0.64, 0.18], [0.3, 0.32], [0.01, 0.34]], "#7d8063", { n: 8, fx: F.GRASS });
    g.box(0, 0.06, 0.48, 0.5, 0.09, 0.1, "#3c3d36");
    g.box(0, 0, 0.62, 0.3, 0.22, 0.12, "#86887a");
    for (const a of [0.6, 2.2, 3.9, 5.4]) g.box(Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82, 0.18, 0.14, 0.18, "#a49a7a");
  },
  airdef(g) {
    lot(g, 1, 1, "#8c9467");
    g.cyl(0, 0, 0, 0.3, 0.06, "#8a8c86", { n: 12 });
    g.box(0, 0.06, 0, 0.3, 0.12, 0.3, "#6a7458");
    g.at(0, 0.18, 0, 0.6, () => {
      for (const x of [-0.07, 0.07]) for (const y of [0, 0.08]) g.box(x, y + 0.06, 0.04, 0.06, 0.06, 0.4, "#5d6850");
    });
    g.cyl(0.32, 0, -0.32, 0.015, 0.4, "#8a8f91", { n: 5 });
    g.box(0.32, 0.4, -0.32, 0.16, 0.08, 0.02, "#c9ccc8");
  },
  coastgun(g) {
    lot(g, 2, 2, "#9a9a86", 0);
    g.cyl(0, 0, -0.2, 0.55, 0.16, "#8f8d82", { n: 18 });
    g.dome(0, 0.16, -0.2, 0.36, "#6b725e", { k: 5, h: 0.22 });
    g.at(0, 0.24, -0.2, 0, () => g.box(0, 0, -0.5, 0.06, 0.06, 0.7, "#4e5547"));
    g.box(0.55, 0, 0.6, 0.5, 0.25, 0.35, "#b9b6a6", { fx: F.WIN, cw: 0.2 });
    flag(g, -0.75, 0.7, "#2f4f6c");
  }
};
var wheels = (g, w, zs, r = 0.028) => {
  for (const z of zs) for (const s of [-1, 1]) g.disc(s * w, r, z, r, 0.02, s);
};

function carBox(g, col, t, k = 1, w = 1) {
  g.box(0, 0.018, 0, 0.112 * w, 0.045 * k, 0.268, col, { fx: F.PAINT, t, tt: t });
  g.box(0, 0.06 * k, -0.02, 0.1 * w, 0.038 * k, 0.14, "#141a20", { fx: F.DARK, s: 0.84, top: col, tfx: F.PAINT, tt: t });
}

function carBody(g, col, o = {}) {
  const t = o.t, k = o.k || 1, w = o.w || 1, Y = (y) => y * k, P3 = { fx: F.PAINT, t }, b = o.back ?? 0;
  if (g.lod > 1 || g.lod && !g.veh) return carBox(g, col, t, k, w);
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
  // ships point along +z; the water is at 0
  cargo(g) {
    const R3 = rng(9), C = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a", "#8a3f6a", "#d9d6cc", "#3a4f63", "#c46a2c"], hull = [[-0.4, 1.35], [-0.2, 2.05], [0, 2.3], [0.2, 2.05], [0.4, 1.35], [0.4, -2.1], [0.33, -2.28], [-0.33, -2.28], [-0.4, -2.1]].reverse();
    g.ext(hull, -0.1, 0.14, "#8f2f22", { keep: 1 });
    g.ext(hull, 0.04, 0.26, "#ffffff", { t: 1, top: "#7d4a3a" });
    g.ext([[-0.2, 1.8], [0, 2.26], [0.2, 1.8]].reverse(), 0.3, 0.08, "#ffffff", { t: 1, top: "#7d4a3a" });
    for (let z = 0; z < 6; z++) {
      const n = [2, 3, 4, 3, 4, 2][z], Z = 1.45 - z * 0.47;
      for (let x = 0; x < 5; x++) for (let y = 0; y < Math.max(1, n - (R3() < 0.35 ? 1 : 0)); y++) g.box(-0.3 + x * 0.15, 0.3 + y * 0.125, Z, 0.142, 0.12, 0.42, R3.pick(C), { fx: F.METAL, fh: 0.12, cw: 0.06, keep: x === 0 || x === 4 || y > 1 });
    }
    g.box(0, 0.3, -1.62, 0.72, 0.5, 0.34, "#f2f1ea", { fx: F.WIN, fh: 0.125, cw: 0.12, keep: 1 });
    g.box(0, 0.8, -1.6, 0.8, 0.1, 0.22, "#26313a", { top: "#f2f1ea", keep: 1 });
    g.box(0, 0.3, -1.95, 0.22, 0.62, 0.2, "#1c5a78", { top: "#15181a" });
    g.cyl(0, 0.9, -1.6, 0.012, 0.26, "#e8e6df", { n: 5 });
    for (const x of [-0.34, 0.34]) g.box(x, 0.45, -2.02, 0.07, 0.07, 0.2, "#e0641f");
  },
  cruise(g) {
    const hull = [[-0.4, 1.2], [-0.24, 1.9], [0, 2.3], [0.24, 1.9], [0.4, 1.2], [0.4, -2.1], [0.3, -2.25], [-0.3, -2.25], [-0.4, -2.1]].reverse(), up = (k, f) => hull.map(([x, z]) => [x * 0.97, z > 1 ? z * k : z * f]);
    g.ext(hull, -0.1, 0.16, "#1b3f66", { keep: 1 });
    g.ext(hull, 0.06, 0.24, "#f7f7f3", { fx: F.WIN, cw: 0.1, fh: 0.12 });
    for (const [y, k, f] of [[0.3, 0.88, 0.97], [0.44, 0.8, 0.95], [0.58, 0.74, 0.92]]) g.ext(up(k, f), y, 0.13, "#fbfbf8", { fx: F.SHOP, cw: 0.09, fh: 0.13, top: "#c9a877" });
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
    const t = (a, b, c, col) => {
      g.tri(a, b, c, col);
      g.tri(a, c, b, col);
    };
    t([0, 0.1, 0.04], [0.035, 0.1, -0.2], [0, 0.55, 0.04], "#ffffff");
    t([0, 0.08, 0.28], [0.02, 0.09, 0.07], [0, 0.46, 0.06], "#f2efe6");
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
    // stays from the top to the end of the boom
    for (const [z, y] of [[1.15, 1.04], [-0.45, 1.06]]) for (const s of [1, -1]) g.quad([-8e-3 * s, 1.41, 0.09], [8e-3 * s, 1.41, 0.09], [8e-3 * s, y, z], [-8e-3 * s, y, z], O);
    g.box(0, 0.9, 0.72, 0.09, 0.07, 0.1, "#26313a");
    g.box(0, 1.42, 0.09, 0.03, 0.03, 0.03, "#ff3020", { fx: F.BEACON });
  },
  ped(g) {
    const L = F.LEG;
    if (g.lod) {
      const K = { keep: 1 };
      if (g.lod > 1) g.box(0, 0, 0, 0.03, 0.06, 0.016, "#39414c", { ...K, open: 1 });
      else for (const s of [0, 1]) g.box(s ? 85e-4 : -85e-4, 0, 0, 0.0135, 0.06, 0.017, "#39414c", { ...K, open: 1, fx: L + s, fh: 9, cw: 9 });
      g.box(0, 0.057, 0, g.lod > 1 ? 0.05 : 0.04, 0.049, 0.02, "#ffffff", { ...K, t: 1, tt: 1 });
      g.box(0, 0.11, 0, 0.018, 0.026, 0.021, "#b98a66", { ...K, top: "#2c211a" });
      return;
    }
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
  nod(g) {
    g.box(0.01, -0.02, 0, 0.66, 0.05, 0.04, "#c9462f", { keep: 1 });
    g.box(-0.34, -0.1, 0, 0.06, 0.17, 0.06, "#a63a27", { keep: 1 });
    g.box(-0.355, -0.34, 0, 0.012, 0.25, 0.012, "#3a3f42");
    g.box(0.31, -0.16, 0, 0.09, 0.2, 0.1, "#3a3f42", { keep: 1 });
  },
  // trains point along +z; 0 is the top of the rails. A coach is 0.95 long.
  loco(g) {
    const R = "#c23b2a", W2 = "#f1efe8";
    g.box(0, -0.06, 0, 0.26, 0.06, 0.9, "#2b2d2f", { keep: 1 });
    g.box(0, 0, -0.06, 0.3, 0.3, 0.8, R, { fx: F.METAL, cw: 0.1, fh: 0.3, top: "#5b5f62", keep: 1 });
    g.box(0, 0.11, -0.06, 0.302, 0.05, 0.8, W2, { keep: 1 });
    // the cab, with a sloping nose
    g.quad([-0.15, 0.3, 0.34], [0.15, 0.3, 0.34], [0.15, 0.08, 0.47], [-0.15, 0.08, 0.47], "#1d2a33");
    g.box(0, 0, 0.405, 0.3, 0.08, 0.13, R, { keep: 1 });
    for (const s of [-1, 1]) g.quad([s * 0.15, 0.3, 0.34], [s * 0.15, 0.08, 0.47], [s * 0.15, 0.08, 0.34], [s * 0.15, 0.3, 0.34], R);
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
    const C = ["#b5523a", "#2f6d8c", "#c9922e", "#4f7f5a"];
    g.box(0, -0.06, 0, 0.26, 0.06, 0.9, "#2b2d2f", { keep: 1 });
    g.box(0, 0, 0, 0.28, 0.04, 0.92, "#4b4f52", { keep: 1 });
    g.box(0, 0.04, 0.22, 0.27, 0.24, 0.44, C[0], { fx: F.METAL, fh: 0.24, cw: 0.06, keep: 1 });
    g.box(0, 0.04, -0.23, 0.27, 0.24, 0.42, C[1], { fx: F.METAL, fh: 0.24, cw: 0.06, keep: 1 });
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
  missile(g) {
    g.lathe(0, -0.5, 0, [[0.01, 0], [0.06, 0.12], [0.07, 0.25], [0.07, 0.9], [0.05, 0.95]], "#e9ece9", { n: 10 });
    for (let i = 0; i < 4; i++) g.at(0, 0.3, 0, i * 1.5708, () => g.box(0.09, 0, 0, 0.08, 0.14, 0.012, "#c23b2b"));
    g.lathe(0, 0.45, 0, [[0.06, 0], [0.09, 0.15], [0.02, 1.1]], "#ffb347", { n: 10, fx: F.LAMP });
  },
  visitor(g) {
    vehicle.sedan(g);
    g.box(0, 0.115, -0.02, 0.05, 0.02, 0.05, "#ffffff", { fx: F.LAMP });
  },
  walker(g) {
    vehicle.ped(g);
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
  const key = lod ? id + "@" + lod : id;
  let m = made.get(key);
  if (m) return m;
  LOD = lod;
  try {
    m = make(id);
  } finally {
    LOD = 0;
  }
  made.set(key, m);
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
  return { id, geo: g.build(), h: g.top, smoke: g.smoke, rot: g.rot, tris: g.p.length / 9 };
}

function treeGeo(kind, lod = 0) {
  const p = [], n = [], c = [], s = [], add = (geo, col, x, y, z, sx, sy, sz, sway, jit = 0, round = 0) => {
    const q = geo.index ? geo.toNonIndexed() : geo, a = q.attributes.position, b = q.attributes.normal, k = lin(col), R3 = rng(9), J = /* @__PURE__ */ new Map();
    for (let i = 0; i < a.count; i++) {
      const key2 = a.getX(i).toFixed(2) + a.getY(i).toFixed(2) + a.getZ(i).toFixed(2);
      if (!J.has(key2)) J.set(key2, 1 + (R3() - 0.5) * jit);
      const m = J.get(key2);
      p.push(x + a.getX(i) * sx * m, y + a.getY(i) * sy * m, z + a.getZ(i) * sz * m);
      const up = round > 1 ? 0.75 : 0, rl = round ? Math.hypot(a.getX(i), a.getY(i) + up, a.getZ(i)) || 1 : 1, nx = round ? a.getX(i) / rl : b.getX(i), ny = round ? (a.getY(i) + up) / rl : b.getY(i), nz = round ? a.getZ(i) / rl : b.getZ(i);
      n.push(nx, ny, nz);
      const sh = 0.72 + 0.38 * clamp(a.getY(i) * 0.5 + 0.5, 0, 1);
      c.push(k[0] * sh, k[1] * sh, k[2] * sh);
      s.push(sway);
    }
  };
  const ico = new THREE.IcosahedronGeometry(1, 1), ic0 = new THREE.IcosahedronGeometry(1, 0), trunk = new THREE.CylinderGeometry(0.5, 0.8, 1, 5, 1, true);
  if (lod) {
    const t3 = new THREE.CylinderGeometry(0.5, 0.8, 1, 3, 1, true), o8 = new THREE.OctahedronGeometry(1, 0), cone = (n2) => new THREE.ConeGeometry(1, 1, n2, 1, true);
    if (kind === "pine") {
      if (lod > 1) add(cone(4), "#2c5030", 0, 0.28, 0, 0.16, 0.48, 0.16, 0.6, 0, 2);
      else for (let i = 0; i < 2; i++) add(cone(6), i ? "#2f5634" : "#28492c", 0, 0.2 + i * 0.2, 0, 0.15 - i * 0.05, 0.26, 0.15 - i * 0.05, 0.5 + i * 0.4);
    } else {
      const [c1, c2, y1, r1, ry] = { oak: ["#47722a", "#5a8734", 0.31, 0.185, 0.17], birch: ["#7d9a3c", "#7d9a3c", 0.36, 0.1, 0.185], far: ["#487029", "#557d35", 0.28, 0.185, 0.19] }[kind];
      if (lod > 1) { // a cut-down crown: leaves above, narrowing to the trunk below
        add(new THREE.ConeGeometry(1, 1, 5, 1, true), c1, 0, y1 + ry * 0.35, 0, r1 * 1.28, ry * 1.45, r1 * 1.28, 1, 0.1, 2);
        add(new THREE.CylinderGeometry(1, 0.45, 1, 5, 1, true), c1, 0, y1 - ry * 0.65, 0, r1 * 1.28, ry * 0.7, r1 * 1.28, 1, 0.1, 2);
      }
      else {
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
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute("aCol", new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute("aSway", new THREE.Float32BufferAttribute(s, 1));
  return g;
}

export { model, treeGeo };
