// Brightwater: blocks.js
// The region is split into blocks of 16 x 16 tiles. Each frame we work out which blocks the camera
// (and the sun's shadow camera) can see, then copy only those instances to the GPU, near ones in full
// detail and far ones as simpler models. Far buildings are baked into one mesh per block.
import { G, HALF, M, clamp, onSize } from "./util.js";
import { W } from "./world.js";
import { model, treeGeo } from "./models.js";

export const BS = 16;
export let BN = 0;
export const SHADOW = 1; // three.js layer used by things that are drawn into the shadow map
let LO = 0;

// Distances at which detail drops, in tiles, for each graphics setting.
export const RANGES = {
  low: { b0: 17, b1: 44, t0: 9, t1: 62, l0: 8, l1: 38, c0: 5, c1: 20, p0: 2.5, p1: 8, pMax: 34, sd: 0, st: 0, sc: 26, sp: 9, err: 0.0032, trees: 11e3, every: 3 },
  medium: { b0: 28, b1: 68, t0: 14, t1: 75, l0: 14, l1: 58, c0: 9, c1: 32, p0: 4, p1: 14, pMax: 46, sd: 12, st: 10, sc: 40, sp: 16, err: 0.002, trees: 22e3, every: 1 },
  high: { b0: 46, b1: 105, t0: 24, t1: 95, l0: 24, l1: 90, c0: 15, c1: 55, p0: 8, p1: 24, pMax: 60, sd: 34, st: 30, sc: 70, sp: 26, err: 0.0012, trees: 4e4, every: 1 },
  ultra: { b0: 75, b1: 160, t0: 42, t1: 140, l0: 45, l1: 150, c0: 26, c1: 90, p0: 14, p1: 40, pMax: 70, sd: 60, st: 55, sc: 110, sp: 40, err: 0.0007, trees: 7e4, every: 1 }
};

export const V = { q: RANGES.high, k: 1, x: 0, y: 0, z: 0, pad: 0, turn: 0, planes: [], shadows: true, stat: {} };

let last = null, bscene, bmat;
export const blocks = [];
onSize(() => {
  for (const b of blocks) if (b.mesh) {
    bscene.remove(b.mesh);
    b.mesh.geometry.dispose();
  }
  BN = G / BS;
  LO = -HALF - M;
  blocks.length = 0;
  last = null;
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) blocks.push({ id: j * BN + i, i, j, x0: LO + i * BS, z0: LO + j * BS, x1: LO + i * BS + BS, z1: LO + j * BS + BS, lo: 0, hi: 1, gh: 1, box: null, vis: 0, sh: 0, d: 0, near: false, set: new Set(), dirty: false, mesh: null, tris: 0 });
});
export const blockAt = (x, z) => blocks[clamp((z - LO) / BS | 0, 0, BN - 1) * BN + clamp((x - LO) / BS | 0, 0, BN - 1)];

// ---- what can be seen ----
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sun = new THREE.Vector3(), sfr = new THREE.Frustum(), scam = new THREE.OrthographicCamera();

// 0 outside, 1 crossing the edge, 2 fully inside
function boxTest(P, x0, y0, z0, x1, y1, z1, pad) {
  let r = 2;
  for (const p of P) {
    const n = p.normal, a = (n.x > 0 ? x1 : x0) * n.x + (n.y > 0 ? y1 : y0) * n.y + (n.z > 0 ? z1 : z0) * n.z + p.constant;
    if (a < -pad) return 0;
    if (r === 2 && (n.x > 0 ? x0 : x1) * n.x + (n.y > 0 ? y0 : y1) * n.y + (n.z > 0 ? z0 : z1) * n.z + p.constant < pad) r = 1;
  }
  return r;
}

export const sphereIn = (x, y, z, r) => {
  const d = Math.hypot(x - V.x, y - V.y, z - V.z), pad = r + V.pad + d * V.turn;
  for (const p of V.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -pad) return false;
  return true;
};

export const forget = () => last = null;

// Returns true when the camera has moved far enough that the lists must be made again.
export function look(cam, dirL, sunDir, sunTarget, ext, span) {
  const p = cam.position, q = cam.quaternion;
  const step = clamp(span * 0.012, 0.12, 1.2), turn = 0.02;
  if (last && !last.force && p.distanceTo(last.p) < step && 2 * Math.acos(Math.min(1, Math.abs(q.dot(last.q)))) < turn && Math.abs(cam.fov - last.fov) < 0.8 && last.asp === cam.aspect && last.sun.distanceTo(sunDir) < 0.02 && last.t.distanceTo(sunTarget) < step * 2 && Math.abs(last.ext - ext) < ext * 0.05) return false;
  last = { p: p.clone(), q: q.clone(), fov: cam.fov, asp: cam.aspect, sun: sunDir.clone(), t: sunTarget.clone(), ext };
  V.x = p.x;
  V.y = p.y;
  V.z = p.z;
  V.pad = step * 1.5;
  V.turn = turn + 0.012;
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
    const o = b.box || b, hi = Math.max(b.hi, b.gh), dx = Math.max(o.x0 - V.x, 0, V.x - o.x1), dy = Math.max(b.lo - V.y, 0, V.y - hi), dz = Math.max(o.z0 - V.z, 0, V.z - o.z1);
    b.d = Math.hypot(dx, dy, dz) * V.k;
    const pad = V.pad + b.d * V.turn;
    b.vis = boxTest(V.planes, o.x0, b.lo, o.z0, o.x1, hi, o.z1, pad);
    b.near = b.d < V.q.b1;
    b.sh = 0;
    if (V.shadows && boxTest(sfr.planes, o.x0, b.lo, o.z0, o.x1, hi, o.z1, V.pad)) {
      const h = hi - b.lo, sx = kx * h, sz = kz * h;
      if (b.vis || boxTest(V.planes, Math.min(o.x0, o.x0 + sx), b.lo, Math.min(o.z0, o.z0 + sz), Math.max(o.x1, o.x1 + sx), hi, Math.max(o.z1, o.z1 + sz), pad)) b.sh = 1;
    }
  }
  return true;
}

// ---- one drawn list of instances ----
export class Slot {
  constructor(scene, geo, mat, layer, ds) {
    Object.assign(this, { scene, geo, mat, layer, ds, n: 0, cap: 0, mesh: null });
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
  push(P, i) {
    if (this.n >= this.cap) this.grow(Math.max(8, this.cap * 2));
    const a = this.mesh.instanceMatrix.array, o = this.n * 16, s = i * 16, M_ = P.M;
    for (let k = 0; k < 16; k++) a[o + k] = M_[s + k];
    if (this.ds) {
      const d = this.D.array, t = this.S.array, u = this.n * 4, v = i * 4, D = P.D.array, S = P.S.array;
      for (let k = 0; k < 4; k++) {
        d[u + k] = D[v + k];
        t[u + k] = S[v + k];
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
}

// ---- instances of one model ----
const pools = new Set();
const E = new THREE.Euler(), Qt = new THREE.Quaternion(), Ps = new THREE.Vector3(), Sc = new THREE.Vector3(), Mx = new THREE.Matrix4();

// kind: "b" building, "c" car, "p" person, "l" street lamp or signal
export class LodPool {
  constructor(scene, id, mat, kind) {
    const m = model(id), bb = m.geo.boundingBox || (m.geo.computeBoundingBox(), m.geo.boundingBox);
    Object.assign(this, { id, kind, n: 0, cap: 0, refs: [], dirt: true, live: kind === "c" || kind === "p" });
    this.cy = (bb.min.y + bb.max.y) / 2;
    this.r = Math.hypot((bb.max.x - bb.min.x) / 2, (bb.max.y - bb.min.y) / 2, (bb.max.z - bb.min.z) / 2) + 0.05;
    this.top = bb.max.y;
    const mk = (lod, layer) => {
      let s = null;
      return () => s ||= new Slot(scene, model(id, lod).geo, mat, layer, true);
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
    const { M, kind, r, cy, use, refs } = this, q = V.q, n = this.n;
    for (const s of use) s?.begin();
    const add = (k, i) => (use[k] ||= this.mk[k]()).push(this, i);
    for (let i = 0; i < n; i++) {
      const o = i * 16, x = M[o + 12], y = M[o + 13], z = M[o + 14];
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
    for (const s of use) s?.end();
  }
  drop() {
    pools.delete(this);
  }
}

// ---- far buildings: one mesh for each block ----
export const bakeInit = (scene, mat) => {
  bscene = scene;
  bmat = mat;
};

export function joinBlock(b) {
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

export function leaveBlock(b) {
  if (!b.blk) return;
  b.blk.set.delete(b);
  b.blk.dirty = true;
  b.blk = null;
}

const cpu = new Map();
function far(id) {
  let o = cpu.get(id);
  if (!o) {
    const a = model(id, 2).geo.attributes;
    cpu.set(id, o = { n: a.position.count, p: a.position.array, m: a.normal.array, c: a.aCol.array, f: a.aFx.array });
  }
  return o;
}
const U16 = (v) => Math.max(0, Math.min(65535, Math.round(v * 65535)));
const U8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

function bake(k) {
  k.dirty = false;
  const L = [];
  let n = 0;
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
    L.push([b, g]);
    n += g.n;
  }
  k.box = o;
  k.tris = n / 3;
  if (k.mesh) {
    bscene.remove(k.mesh);
    k.mesh.geometry.dispose();
    k.mesh = null;
  }
  if (!n) return;
  const p = new Float32Array(n * 3), nr = new Int8Array(n * 4), c = new Uint16Array(n * 4), f = new Float32Array(n * 4), D = new Uint16Array(n * 4), S = new Uint8Array(n * 4);
  let v = 0;
  for (const [b, g] of L) {
    const t = b.rot * Math.PI / 2, cs = b.o ? Math.cos(t) : Math.round(Math.cos(t)), sn = b.o ? Math.sin(t) : Math.round(Math.sin(t)), X = b.x + b.w / 2 - HALF, Y = b.h, Z = b.y + b.d / 2 - HALF, dA = b.pool.D.array, sA = b.pool.S.array, s = b.slot * 4;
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
      f.set(g.f.subarray(i * 4, i * 4 + 4), o4);
      D[o4] = d0;
      D[o4 + 1] = d1;
      D[o4 + 2] = d2;
      D[o4 + 3] = d3;
      S[o4] = s0;
      S[o4 + 1] = s1;
      S[o4 + 2] = s2;
      S[o4 + 3] = s3;
    }
  }
  const G4 = new THREE.BufferGeometry(), A = (k2, a, s, nm) => G4.setAttribute(k2, new THREE.BufferAttribute(a, s, nm));
  A("position", p, 3);
  A("normal", nr, 4, true);
  A("aCol", c, 4, true);
  A("aFx", f, 4);
  A("iData", D, 4, true);
  A("iState", S, 4, true);
  const m = k.mesh = new THREE.Mesh(G4, bmat);
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.castShadow = m.receiveShadow = true;
  bscene.add(m);
}

// ---- trees, kept in lists for each block ----
export class TreeSet {
  constructor(scene, kinds, mat, ranges, slots) {
    this.kinds = kinds.map((k) => ({ k, L: blocks.map(() => ({ M: new Float32Array(0), n: 0 })), s: [0, 1, 2].map((l) => new Slot(scene, treeGeo(k, l), mat, 0, false)), sh: [1, 2].map((l) => new Slot(scene, treeGeo(k, l), mat, SHADOW, false)) }));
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
      const a = new Float32Array(Math.max(128, l.M.length * 2));
      a.set(l.M);
      l.M = a;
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
    // Seen from afar a big forest is thinned out to a set number of trees, and those left grow to fill the gaps.
    let far = 0;
    if (this.on) for (const b of blocks) if ((b.vis || b.sh) && b.d > q.t1 * 0.8) for (const k of this.kinds) far += k.L[b.id].n;
    const keep = far > q.trees ? Math.max(0.08, 1.25 ** Math.floor(Math.log(q.trees / far) / Math.log(1.25))) : 1, fat = Math.min(2.3, keep ** -0.5), tall = 1 + (fat - 1) * 0.3;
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
}

// ---- triangles picked from one big shared buffer (roads, terrain) ----
export class Picked {
  constructor(mesh) {
    this.mesh = mesh;
    this.key = "";
  }
  // lists: [Uint32Array | [start, count]], offset by base
  set(parts, key) {
    if (key === this.key) return;
    this.key = key;
    let n = 0;
    for (const p of parts) n += p.length === 2 && !p.buffer ? p[1] : p.length;
    const g = this.mesh.geometry;
    let ix = g.index;
    if (!ix || ix.array.length < n) {
      if (ix) {
        // a new index must replace the old GPU buffer, so rebuild the geometry wrapper around the same attributes
        const g2 = new THREE.BufferGeometry();
        for (const k in g.attributes) g2.setAttribute(k, g.attributes[k]);
        this.mesh.geometry = g2;
        // Other meshes may share these buffers. Let go of them first: disposing would delete them, and a mesh
        // that shares them would go on drawing the old copy, blind to every later change.
        for (const k in g.attributes) g.deleteAttribute(k);
        g.dispose();
      }
      ix = new THREE.BufferAttribute(new Uint32Array(Math.ceil(n * 1.4) + 300), 1);
      ix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.geometry.setIndex(ix);
    }
    const a = ix.array;
    let o = 0;
    for (const p of parts) {
      if (p.length === 2 && !p.buffer) for (let i = 0, s = p[0]; i < p[1]; i++) a[o++] = s + i;
      else {
        a.set(p, o);
        o += p.length;
      }
    }
    ix.clearUpdateRanges();
    if (n) ix.addUpdateRange(0, n);
    ix.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, n);
    this.mesh.visible = n > 0;
  }
}

export function clearBlocks() {
  for (const b of blocks) {
    b.set.clear();
    b.dirty = true;
  }
}

const statics = [];
export const addStatic = (o) => statics.push(o);
export const clearStatics = () => statics.length = 0;

// Bakes a few changed blocks, then refreshes the lists that need it.
export function update(moved) {
  let n = 0;
  const t = performance.now();
  for (const b of blocks) if (b.dirty && (n++ < 2 || performance.now() - t < 2.5)) {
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
