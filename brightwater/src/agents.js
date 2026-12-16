// Brightwater: agents.js
import { DX, DY, HALF, N, clamp, hash2, idx, inMap, lerp } from "./util.js";
import { W, ground, roadH } from "./world.js";
import { CURB, ROADS, mask } from "./roads.js";
import { model } from "./models.js";
import { Pool } from "./pool.js";
import { LodPool } from "./blocks.js";
import { U } from "./mats.js";
import { R } from "./render.js";
import { C2, at, f, ignite, removeB, roadTile, route } from "./city.js";
import { S } from "./catalog.js";

var A = { obst: [], me: null, cars: [], peds: [], boats: [], planes: [], pools: {}, maxCars: 520, maxPeds: 380 };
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

export { A, agents, clearAgents, crane, disaster, dropCar, emit, firework, furniture, getPool, icons, notePath, onAgent, rebuildSmoke, uncrane, unwatchB, watchB, weather, CCOL, dispatch, events, initAgents, phase, smokeList };
