// Brightwater: pool.js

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
    if (this.shadow) m.layers.enable(1); // also drawn into the shadow map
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

export { Pool };
