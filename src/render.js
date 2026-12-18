// Brightwater: render.js
import { G, HALF, M, N, clamp, hash2, idx, inMap, lerp, onSize, sstep, wx, wz } from "./util.js";
import { W, corner, ground, owned } from "./world.js";
import { RoadLayer, holes, roadTexture } from "./roads.js";
import { along, roadAt } from "./net.js";
import { boxDist, box, frees } from "./city.js";
import { BS, RANGES, SHADOW, TreeSet, V, addStatic, clearStatics, bakeInit, blockAt, blocks, forget, look, update } from "./blocks.js";
import { OverPass, ScenePass } from "./passes.js";
import { Terrain } from "./terrain.js";
import { model, treeGeo } from "./models.js";
import { Pool } from "./pool.js";
import { U, cityMaterial, groundMaterial, roadMaterial, skyMaterial, treeMaterial, waterMaterial } from "./mats.js";

var R = { scale: 1, base: 1, quality: "high", hour: 10, dayMode: "cycle", shake: 0, noAO: [] };
var C = (a) => new THREE.Color(a);
var KEYS = [[0, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75], [4.6, "#101a3c", "#37395a", "#8fa9e0", 0.7, 0.72], [5.8, "#45629a", "#eba581", "#ffa268", 1.3, 0.85], [7.2, "#5a90c8", "#f3d4ac", "#ffcb96", 2.6, 0.95], [10, "#5591cb", "#cfdfe6", "#fff0da", 3.2, 0.95], [15, "#5591cb", "#d2dfe4", "#ffeed4", 3.2, 0.95], [17.2, "#5482ba", "#f5cd9c", "#ffbe7c", 2.9, 0.95], [18.5, "#5570a8", "#f7b083", "#ff9a5e", 2.6, 1.05], [19.3, "#3a4880", "#d98580", "#e69a92", 1.3, 1], [20.3, "#18234a", "#54507a", "#95a6e0", 0.75, 0.8], [21.5, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75], [24, "#0b1228", "#1f2c4c", "#8fa9e0", 0.75, 0.75]].map((k) => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], k[5]]);

function init(canvas) {
  const r = R.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  // the shadow map is drawn once a frame at most, from things on the shadow layer only
  r.shadowMap.autoUpdate = false;
  const draw = r.shadowMap.render;
  r.shadowMap.render = function(lights, scene, cam) {
    if (scene !== R.scene) return;
    const m = cam.layers.mask;
    cam.layers.mask = 1 << SHADOW;
    draw.call(r.shadowMap, lights, scene, cam);
    cam.layers.mask = m;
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

// everything drawn block by block; made again when a city of another size is opened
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

// returns the blocks whose ground changed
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

// what each tile showed last time, so only blocks with changed trees are rebuilt
// how far back the camera may go
export var farthest = () => N > 128 ? 200 : 150;
var shown;
onSize(() => {
  shown = new Uint8Array(N * N);
  if (R.scene) lay();
});
var near = (u, v) => {
  for (const b of frees) if (Math.abs(b.x + b.w / 2 - u) < 3 && boxDist(box(b), u, v) < 0.05) return true;
  return false;
};

// after the roads change: tunnel mouths and dry cuttings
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
    const i = idx(x, y), t = W.road[i] || W.bid[i] || W.over[i] ? 0 : W.tree[i] + (W.tree[i] && (W.edge[i] || W.brim[i]) ? 10 : 0);
    if (shown[i] === t) continue;
    shown[i] = t;
    D.add(blockAt(wx(x) + 0.5, wz(y) + 0.5).id);
  }
  for (const id of D) {
    const b = blocks[id], X0 = b.x0 + HALF, Y0 = b.z0 + HALF;
    R.trees.start(b);
    R.trees.dirt = true;
    b.built = !!R.roads.blk[id] || b.set.size > 0;
    R.ground.dirt = true; // built blocks keep finer ground
    if (X0 < 0 || Y0 < 0 || X0 >= N || Y0 >= N) continue;
    for (let y = Y0; y < Y0 + BS; y++) for (let x = X0; x < X0 + BS; x++) {
      const tight = shown[idx(x, y)] > 9, t = shown[idx(x, y)] % 10;
      for (let k = 0; k < t; k++) {
        const u = hash2(x, y, 31 + k * 7) * 0.8 + 0.1, v = hash2(x, y, 57 + k * 7) * 0.8 + 0.1, X = wx(x) + u, Z = wz(y) + v, h = ground(X, Z);
        if (h < 0.08) continue;
        if (tight && (roadAt(x + u, y + v, undefined, 0.1) || near(x + u, y + v))) continue;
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
var RAMP = { under: [[52, 138, 232], [134, 98, 52], [44, 30, 58]], ore: [[244, 200, 84], [38, 36, 40], [196, 84, 44], [150, 96, 214]], good: [[214, 60, 44], [236, 170, 60], [225, 218, 110], [92, 180, 90], [22, 130, 92]], bad: [[235, 240, 236], [246, 214, 120], [238, 130, 50], [190, 36, 48], [96, 12, 60]], cover: [[226, 232, 232], [150, 205, 225], [40, 130, 200], [14, 64, 150]] };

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
      // soft shadows are blurred anyway, so work them out at half size: a quarter of the cost
      const size = a.setSize.bind(a);
      a.setSize = (w, h) => size(Math.ceil(w / 2), Math.ceil(h / 2));
      const draw = a.render.bind(a);
      a.render = (r, write, read, ...k) => draw(r, write, city.rt, ...k);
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

// share of the full resolution the 3D view is drawn at (see smooth.js)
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

function cockpit(on) {
  R.cockOn = on;
  if (R.cockPass) {
    R.cockPass.enabled = on;
    if (!on) R.cockPass.shrink();
  }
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

var tick3 = 0;

// Works out what this frame can see, and whether the shadow map is due.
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
    let rd = g;
    if (inMap(tx3, ty) && y < g + 4) {
      const i = idx(tx3, ty);
      if (W.road[i] || W.over[i] || W.edge[i]) rd = Math.max(g, roadAt(x + HALF, z + HALF)?.h ?? g);
    }
    if (y <= rd) return { x: tx3, y: ty, wx: x, wz: z, wy: rd, in: inMap(tx3, ty) };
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
      return Math.max(0.05, corner(a, b), inMap(x, y) && (W.road[idx(x, y)] || W.over[idx(x, y)]) ? (roadAt(x + 0.5, y + 0.5)?.h ?? 0) : 0) + 0.06;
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

// road previews: strips along curves. L: [{ g, tw, h(d), col, a, b }]
function showRoad(L, spot) {
  if (!R.lane) {
    R.lane = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    R.lane.frustumCulled = false;
    R.lane.renderOrder = 5;
    R.scene.add(R.lane);
    R.noAO.push(R.lane);
  }
  if (!L?.length && !spot) {
    R.lane.visible = false;
    return;
  }
  const P = [], C3 = [], put = (p, c) => {
    P.push(p[0] - HALF, p[1], p[2] - HALF);
    C3.push(c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2);
  }, p = {};
  for (const s of L || []) {
    const a = s.a ?? 0, b = s.b ?? s.g.L, n = Math.max(1, Math.ceil((b - a) / (s.g.straight ? 1 : 0.4)));
    let o = null;
    for (let i = 0; i <= n; i++) {
      const d = a + (b - a) * i / n, h = s.h(d) + 0.05;
      along(s.g, d, p);
      const l = [p.x + p.ty * s.tw, h, p.y - p.tx * s.tw], r = [p.x - p.ty * s.tw, h, p.y + p.tx * s.tw];
      if (o) for (const q of [o[0], o[1], r, o[0], r, l]) put(q, s.col);
      o = [l, r];
    }
  }
  if (spot) for (let i = 0; i < 24; i++) {
    const q = (k, r) => [spot.x + Math.cos(k / 24 * 6.2832) * r, spot.h + 0.06, spot.y + Math.sin(k / 24 * 6.2832) * r], a = spot.r - 0.07;
    for (const v of [q(i, a), q(i, spot.r), q(i + 1, spot.r), q(i, a), q(i + 1, spot.r), q(i + 1, a)]) put(v, spot.col);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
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

export { setScale, R, RAMP, ZC, camUpdate, cockpit, frame, ghost, init, pick, ray, resize, setHour, setOverlay, setQuality, showRoad, showTiles, streetCam, streetLook, thumb, thumbStep, updateFar, updateRoads, updateTerrain, updateTrees, updateZones };
