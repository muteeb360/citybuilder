// Brightwater: agents.js
import { clearTrains, runTrains } from "./trains.js";
import { HALF, clamp, lerp } from "./util.js";
import { ground } from "./world.js";
import { net, route } from "./net.js";
import { clearShips, ships } from "./ships.js";
import { T as TR, addCar, cars, clearTraffic, doorOf, dropCar, noteTrip, peds, phase } from "./traffic.js";
import { model } from "./models.js";
import { Pool } from "./pool.js";
import { LodPool } from "./blocks.js";
import { U } from "./mats.js";
import { R } from "./render.js";
import { C2, at, ignite, removeB } from "./city.js";
import { S } from "./catalog.js";

var A = { obst: [], me: null, cars: [], peds: [], planes: [], pools: {}, maxCars: 520, maxPeds: 380 };
var rnd2 = (a, b) => a + Math.random() * (b - a);
var pick2 = (a) => a[Math.random() * a.length | 0];
// cars, people and street lamps have simpler versions for when they are far away
var LODS = { sedan: "c", suv: "c", van: "c", taxi: "c", truck: "c", bus: "c", fire: "c", police: "c", amb: "c", garbage: "c", hero: "c", ped: "p", lampS: "l", signal: "l" };
var pool = (k, shadow = true) => A.pools[k] ||= LODS[k] ? new LodPool(R.scene, "V_" + k, R.city, LODS[k]) : new Pool(R.scene, model("V_" + k).geo, R.city, 8, shadow);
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

var ICON = { power: 0, water: 1, road: 2, trash: 3, sad: 4, fire: 5, left: 6, sewage: 7, workers: 8, sea: 1, pipe: 1, rail: 2, freight: 2 };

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

var notePath = noteTrip;

function clearAgents() {
  for (const k in A.pools) A.pools[k].clear();
  clearTraffic();
  A.planes.length = parts.length = 0;
  clearShips();
  clearTrains();
  events.length = 0;
  rotors.clear();
  cranes.clear();
  trucksOut.clear();
  sparks.length = 0;
}

var getPool = pool;
var CCOL = CC;
var horn = (c) => call_("horn", c);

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
      const [x, y, z] = o.r.p, w = (b.pw || b.s === "wind" ? U.uTime.value : 0) * o.r.sp + b.seed * 6, a = o.r.nod ? Math.sin(w) * o.r.nod : w;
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
    const n = net.n.get(G4[i].n), ph = n && phase(n), c = !n ? [0, 0, 0] : ph.g !== G4[i].g ? [1, 0.1, 0.05] : ph.amber ? [1, 0.6, 0.05] : [0.1, 1, 0.35];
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
  const free = () => trucksOut.set(best.id, Math.max(0, (trucksOut.get(best.id) || 1) - 1));
  const c = addCar(p, a, z, "car", { toId: b.id, kind: "fire", em: 1, job: () => {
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
  const t = B.length ? pick2(B) : { x: 46, y: HALF };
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

// a missile strike at a tile position (multiplayer raids); r: how far the blast reaches, in tiles
function strike(tx, ty, r = 1.1) {
  const a = Math.random() * 6.283, o = { kind: "strike", t: 0, x: tx - HALF, z: ty - HALF, dx: Math.cos(a) * 26, dz: Math.sin(a) * 26, r };
  pool("missile", false).add(o);
  events.push(o);
}

// other players driving or walking in the same city: [{x, y, z, h, k}]
var GHOST = [[1, 0.25, 0.2], [0.2, 0.55, 1], [0.2, 0.85, 0.3], [1, 0.75, 0.1], [0.75, 0.3, 1], [0.1, 0.85, 0.85]];
function ghosts(L) {
  for (const [k, list] of [["visitor", L.filter((g) => g.k !== "walk")], ["walker", L.filter((g) => g.k === "walk")]]) {
    if (!list.length && !A.pools[k]) continue;
    const p = pool(k, true);
    while (p.n < list.length) p.add(null);
    while (p.n > list.length) p.remove(p.n - 1);
    list.forEach((g, i) => {
      p.put(i, g.x, g.y, g.z, g.h);
      const c = GHOST[[...g.id].reduce((t, ch) => t + ch.charCodeAt(0), 0) % GHOST.length];
      p.data(i, c[0], c[1], c[2], 0);
    });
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
    } else if (e.kind === "strike") {
      // a missile from a rival city: in fast and low, then a blast that wrecks a few buildings
      const k = e.t / 1.7, p = A.pools.missile, g0 = ground(e.x, e.z), y = lerp(30, g0, k), x = e.x - (1 - k) * e.dx, z = e.z - (1 - k) * e.dz;
      p.putQ(e.slot, x, y, z, Math.atan2(e.dx, e.dz), -Math.atan2(Math.hypot(e.dx, e.dz), 30 - g0), 0, 1.1);
      for (let q = 0; q < 2; q++) emit(x, y, z, { k: q ? 0 : 1, vy: 0.2, s: 0.3, g: 0.2, l: 1, c: 0.4, a: 0.6 });
      if (k >= 1) {
        p.remove(e.slot);
        events.splice(i, 1);
        R.shake = Math.max(R.shake, 1.6);
        call_("boom");
        for (let q = 0; q < 60; q++) {
          const a = Math.random() * 6.283, v = rnd2(0.3, 2.4);
          emit(e.x, g0 + 0.2, e.z, { k: q < 30 ? 1 : 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd2(0.4, 2.2), s: 0.3, g: 0.5, l: rnd2(0.8, 2.5), c: 0.35, a: 0.7 });
        }
        smash(e.x, e.z, e.r, 0.85, 0.4);
      }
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

export { ghosts, strike, TR, horn, A, agents, clearAgents, crane, disaster, dropCar, emit, firework, furniture, getPool, icons, notePath, onAgent, rebuildSmoke, uncrane, unwatchB, watchB, weather, CCOL, dispatch, events, initAgents, phase, smokeList };
