// Brightwater: terrain.js
// One vertex grid for the whole region. Each block picks a triangle pattern: full detail where the ground is
// rough or close, coarser where the error would be under a pixel or so. Block edges always keep every vertex,
// so neighbours with different detail meet without cracks.
import { G, M, N, onSize } from "./util.js";
import { W } from "./world.js";
import { ROADS, WAYS } from "./roadinfo.js";
import { list, net, pointAt, project, wayShape } from "./net.js";
import { rails } from "./rail.js";
import { BN, BS, Picked, SHADOW, V, blocks } from "./blocks.js";

const STEPS = [1, 2, 4, 8];
let Qn, tmpl;

const patterns = () => STEPS.map((s) => {
  const t = [], id = (x, y) => y * Qn + x, tri = (a, b, c) => {
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    if (!up) return;
    for (const p of up > 0 ? [a, b, c] : [a, c, b]) t.push(id(p[0], p[1]));
  };
  const cells = (a, b, q) => {
    for (let y = a; y < b; y += q) for (let x = a; x < b; x += q) {
      tri([x, y], [x, y + q], [x + q, y + q]);
      tri([x, y], [x + q, y + q], [x + q, y]);
    }
  };
  if (s === 1) cells(0, BS, 1);
  else {
    cells(s, BS - s, s);
    const inner = [];
    for (let i = s; i <= BS - s; i += s) inner.push(i);
    for (let e = 0; e < 4; e++) {
      const P = (u, v) => e === 0 ? [u, v] : e === 1 ? [u, BS - v] : e === 2 ? [v, u] : [BS - v, u];
      let i = 0, j = 0;
      while (i < BS || j < inner.length - 1) {
        if (j >= inner.length - 1 || i < BS && i + 0.5 < (inner[j] + inner[j + 1]) / 2) {
          tri(P(i, 0), P(i + 1, 0), P(inner[j], s));
          i++;
        } else {
          tri(P(i, 0), P(inner[j + 1], s), P(inner[j], s));
          j++;
        }
      }
    }
  }
  return Uint32Array.from(t);
});

onSize(() => {
  Qn = G + 1;
  tmpl = patterns();
});

export class Terrain {
  constructor(scene, mat) {
    const n = Qn * Qn, p = this.p = new Float32Array(n * 3);
    for (let j = 0; j < Qn; j++) for (let i = 0; i < Qn; i++) {
      p[(j * Qn + i) * 3] = i - G / 2;
      p[(j * Qn + i) * 3 + 2] = j - G / 2;
    }
    this.n = new Float32Array(n * 3);
    this.at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(this.n, 3) };
    const mk = (layer) => {
      const g = new THREE.BufferGeometry();
      for (const k in this.at) g.setAttribute(k, this.at[k]);
      const m = new THREE.Mesh(g, mat);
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
    const d = this.tex = new THREE.DataTexture(new Uint16Array(n), Qn, Qn, THREE.RedFormat, THREE.HalfFloatType);
    d.magFilter = d.minFilter = THREE.LinearFilter;
    this.err = blocks.map(() => [0, 0, 0, 0]);
    this.idx = blocks.map((b) => STEPS.map(() => null));
    this.old = null;
    this.dirt = true;
    // the ground around tunnel mouths, cut finer so it can have a hole (see holes in roads.js)
    this.patch = new THREE.Mesh(new THREE.BufferGeometry(), mat);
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
  open({ tiles, P, N: nn }) {
    const now = blocks.map(() => null);
    for (const t of tiles) {
      const [x, y] = t.split(",").map(Number), i = x + M, j = y + M, b = (j / BS | 0) * BN + (i / BS | 0);
      (now[b] ||= new Set()).add((j % BS) * BS + i % BS);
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
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3));
    this.patch.geometry.dispose();
    this.patch.geometry = g;
    this.patch.visible = P.length > 0;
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
    // A tunnel whose roof reaches above the water line would fill with water where the ground over it is low
    // (cities from before cover() in net.js). It is dry inside.
    const o = {};
    for (const s of [...list, ...rails]) if (s.k === 2) {
      const w = ROADS[s.t].tw + 0.15, m = Math.max(1, Math.ceil(s.g.L / 0.25));
      for (let i = 0; i <= m; i++) {
        pointAt(s, s.g.L * i / m, o);
        if (o.h + 0.3 < -0.02) continue;
        for (const f of [-1, 0, 1]) {
          const fx = o.x - o.ty * f * w, fy = o.y + o.tx * f * w;
          for (const cy of [Math.floor(fy), Math.ceil(fy)]) for (const cx of [Math.floor(fx), Math.ceil(fx)]) {
            if (cx < -M || cy < -M || cx > N + M || cy > N + M) continue;
            const a = (cy + M) * Qn + cx + M;
            if (W.H[a] < 0.06) now.push(a);
          }
        }
      }
    }
    // beside a stone bank the water is deep right up to the wall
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
    const H = W.H, { p, n } = this, d = this.tex.image.data, all = !this.old;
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
      n[o] = x / l;
      n[o + 1] = 2 / l;
      n[o + 2] = z / l;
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
    const H = W.H, base = b.j * BS * Qn + b.i * BS, e = this.err[b.id];
    let lo = 1e9, hi = -1e9;
    for (let y = 0; y <= BS; y++) for (let x = 0; x <= BS; x++) {
      const h = H[base + y * Qn + x];
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
    b.lo = lo;
    b.gh = hi;
    b.hi = Math.max(hi + 1, b.set.size ? b.hi : 0);
    for (let k = 1; k < STEPS.length; k++) {
      const s = STEPS[k];
      let m = 0;
      for (let y = 1; y < BS; y++) for (let x = 1; x < BS; x++) {
        if (!(x % s) && !(y % s)) continue;
        const X = x - x % s, Y = y - y % s, u = x % s / s, v = y % s / s, at = (i, j) => H[base + (Y + j * s) * Qn + X + i * s], h = v >= u ? at(0, 0) + (at(0, 1) - at(0, 0)) * v + (at(1, 1) - at(0, 1)) * u : at(0, 0) + (at(1, 0) - at(0, 0)) * u + (at(1, 1) - at(1, 0)) * v;
        m = Math.max(m, Math.abs(h - H[base + y * Qn + x]));
      }
      e[k] = m;
    }
  }
  list(b, k) {
    if (this.idx[b.id][k]) return this.idx[b.id][k];
    const base = b.j * BS * Qn + b.i * BS, gone = this.gone[b.id];
    let t = tmpl[k];
    if (gone) t = t.filter((_, i) => !gone.has(i / 6 | 0)); // full detail: 6 numbers for each tile, row by row
    return this.idx[b.id][k] = t.map((v) => v + base);
  }
  gather() {
    this.dirt = false;
    const A = [], S = [];
    let ka = "", ks = "";
    for (const b of blocks) {
      const e = this.err[b.id];
      if (b.vis && b.gh > -1.15) {
        const tol = Math.min(b.d * V.q.err, b.built ? 0.01 : 9);
        let k = 3;
        while (k && e[k] > tol) k--;
        if (this.gone[b.id]) k = 0;
        A.push(this.list(b, k));
        ka += b.id + "." + k + ",";
      }
      if (b.sh && b.gh > 0.6 && b.gh - b.lo > 0.9) {
        let k = 3;
        while (k && e[k] > 0.1) k--;
        S.push(this.list(b, k));
        ks += b.id + "." + k + ",";
      }
    }
    this.pm.set(A, ka);
    this.ps.set(S, ks);
  }
}
