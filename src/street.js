// Brightwater: street.js
import { HALF, N, clamp, hash2, idx, inMap, lerp, onSize } from "./util.js";
import { W, corner, ground } from "./world.js";
import { along, high, list, net, roadAt } from "./net.js";
import { ROADS, laneOff } from "./roadinfo.js";
import { BORE, CURB } from "./roads.js";
import { model } from "./models.js";
import { Pool } from "./pool.js";
import { U, cityMaterial } from "./mats.js";
import { R, cockpit, streetCam, streetLook } from "./render.js";
import { C2, at, box, boxDist, frees, modelId } from "./city.js";
import { A, dropCar, emit, getPool } from "./agents.js";
import { engine, play, snd, start } from "./audio.js";

var $ = (s) => document.querySelector(s);
var KMH = 57.6;
var TAU = Math.PI * 2;
var wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
var P2 = { on: false };
var key = /* @__PURE__ */ new Set();
var KIND = { hero: { vm: 3.2, ac: 0.78, n: "Coupe" }, sedan: { vm: 2.5, ac: 0.56, n: "Saloon" }, suv: { vm: 2.4, ac: 0.54, n: "Off-roader" }, taxi: { vm: 2.5, ac: 0.56, n: "Taxi" }, van: { vm: 2.1, ac: 0.42, n: "Van", eye: 0.104, L: 0.31 }, truck: { vm: 1.7, ac: 0.3, n: "Truck", eye: 0.13, L: 0.5, wd: 0.07 }, garbage: { vm: 1.6, ac: 0.3, n: "Garbage truck", eye: 0.12, L: 0.5, wd: 0.07 }, bus: { vm: 1.7, ac: 0.3, n: "Bus", eye: 0.125, L: 0.55, wd: 0.07 }, police: { vm: 3, ac: 0.72, n: "Police car" }, amb: { vm: 2.6, ac: 0.55, n: "Ambulance", eye: 0.105, L: 0.31 }, fire: { vm: 2.2, ac: 0.42, n: "Fire engine", eye: 0.13, L: 0.46, wd: 0.07 } };
var cars2 = [];
var cock;
var steerP;
var whl;
var body;
var look = { y: 0, p: 0, idle: 9 };
var locked = false;
var touch = false;
var stick = { x: 0, y: 0 };
var back = null;
var onExit = null;
var hint = 0;
var CELL2 = 1 / 32;
var plans = /* @__PURE__ */ new Map();

function planOf(id, w, d) {
  let g = plans.get(id);
  if (g) return g;
  const gw = Math.ceil(w / CELL2), gd = Math.ceil(d / CELL2), b = new Uint8Array(gw * gd), p = model(id).geo.attributes.position.array, lo = 0.034, hi2 = 0.115;
  const clip = (q, y, s) => {
    const o = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[i], c = q[(i + 1) % q.length], ia = (a[1] - y) * s >= 0, ic3 = (c[1] - y) * s >= 0;
      if (ia) o.push(a);
      if (ia !== ic3) {
        const t = (y - a[1]) / (c[1] - a[1]);
        o.push([a[0] + (c[0] - a[0]) * t, y, a[2] + (c[2] - a[2]) * t]);
      }
    }
    return o;
  };
  for (let i = 0; i < p.length; i += 9) {
    const ys = [p[i + 1], p[i + 4], p[i + 7]];
    if (Math.max(...ys) < lo || Math.min(...ys) > hi2) continue;
    let q = clip([[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]], lo, 1);
    if (q.length > 2) q = clip(q, hi2, -1);
    for (let k = 1; k < q.length - 1; k++) {
      const a = q[0], e = q[k], c = q[k + 1], m = Math.max(Math.hypot(e[0] - a[0], e[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - e[0], c[2] - e[2])), n = Math.ceil(m / (CELL2 * 0.6)) || 1;
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const s = u / n, t = v / n, x = a[0] + (e[0] - a[0]) * s + (c[0] - a[0]) * t, z = a[2] + (e[2] - a[2]) * s + (c[2] - a[2]) * t, ix = Math.floor((x + w / 2) / CELL2), iz = Math.floor((z + d / 2) / CELL2);
        if (ix >= 0 && iz >= 0 && ix < gw && iz < gd) b[iz * gw + ix] = 1;
      }
    }
  }
  plans.set(id, g = { b, gw, gd });
  return g;
}

// what is under the wheels: the road nearest in height to where we are now, or the ground
var py = 0;
var footing = (x, z, y = py) => {
  const u = x + HALF, v = z + HALF, e = roadAt(u, v, y);
  if (!e) return null;
  if (e.seg.k === 2) return y < ground(x, z) - 0.12 ? e : null;
  return e.seg.k === 1 && y < e.h - 0.3 ? null : e; // walking underneath a bridge
};

// a building's floor plan at a point
function inPlan(b, u, v) {
  if (b.bt < 1) return b.o ? boxDist(box(b), u, v) < -0.08 : u > b.x + 0.08 && v > b.y + 0.08 && u < b.x + b.w - 0.08 && v < b.y + b.d - 0.08;
  const g = planOf(modelId(b), b.fw, b.fd), th2 = b.rot * Math.PI / 2, c = Math.cos(th2), s = Math.sin(th2), dx = u - b.x - b.w / 2, dz = v - b.y - b.d / 2, lx = dx * c - dz * s + b.fw / 2, lz = dx * s + dz * c + b.fd / 2, ix = Math.floor(lx / CELL2), iz = Math.floor(lz / CELL2);
  return ix >= 0 && iz >= 0 && ix < g.gw && iz < g.gd ? g.b[iz * g.gw + ix] : 0;
}

function solid(x, z) {
  const u = x + HALF, v = z + HALF, tx3 = Math.floor(u), ty = Math.floor(v), e = footing(x, z);
  if (e) {
    const T = e.T, s = e.seg;
    // railings and tunnel walls, except where another road opens
    if (s.k && e.d > T.tw - 0.045 && e.s > s.trim[0] && e.s < s.g.L - s.trim[1]) return 1;
    if (u < -50) return 3;
    return 0;
  }
  const g = ground(x, z);
  if (py > g + 0.22 && py > 0.2 && roadAt(x0_ + HALF, z0_ + HALF, py)?.seg.k === 1) return 1; // off the side of a bridge
  if (py < g - 0.25) return 1; // out through a tunnel wall
  if (!inMap(tx3, ty)) return 3;
  const i = idx(tx3, ty);
  if (W.bid[i]) {
    const b = C2.b.get(W.bid[i]);
    if (b && inPlan(b, u, v)) return 1;
  }
  if (W.brim[i]) {
    for (const b of frees) if (Math.abs(b.x + b.w / 2 - u) < 3 && boxDist(box(b), u, v) < 0 && inPlan(b, u, v)) return 1;
  }
  if (W.bid[i]) return 0;
  // the roundabout island is a kerb you can drive over, but not its trees
  if (g < -0.015 && W.edge[i] !== 1) return 2;
  const t = W.road[i] || W.over[i] ? 0 : W.tree[i];
  for (let k = 0; k < t; k++) if (Math.hypot(u - tx3 - hash2(tx3, ty, 31 + k * 7) * 0.8 - 0.1, v - ty - hash2(tx3, ty, 57 + k * 7) * 0.8 - 0.1) < 0.035) return 1;
  return 0;
}
var x0_ = 0;
var z0_ = 0;

function surf(x, z) {
  const u = x + HALF, v = z + HALF, tx3 = Math.floor(u), ty = Math.floor(v), e = footing(x, z);
  if (e) {
    const T = e.T, n = net.n.get(e.s < e.seg.g.L / 2 ? e.seg.a : e.seg.b), inside = n.kind === "cross" && Math.hypot(n.x - u, n.y - v) < Math.max(...n.arms.map((a) => a.trim)) ;
    let on = e.d < T.hw;
    if (!on && inside) on = n.arms.some((a) => {
      const f = (u - n.x) * a.dx + (v - n.y) * a.dy;
      return f > 0 && Math.abs(-(u - n.x) * a.dy + (v - n.y) * a.dx) < a.T.hw;
    });
    return e.h + (on ? 2e-3 : T.walk ? CURB : T.cls > 2 || e.seg.t === 8 ? 0.05 : 2e-3);
  }
  if (!inMap(tx3, ty)) return Math.max(0, ground(x, z));
  const i = idx(tx3, ty);
  if (W.bid[i]) {
    const b = C2.b.get(W.bid[i]);
    if (b) return b.h + 4e-3;
  }
  for (const r of net.rb) if (Math.hypot(u - r.x, v - r.y) < r.r) return r.h + 0.05;
  return ground(x, z);
}

var ring = (x, z, r, n = 8) => {
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    if (solid(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true;
  }
  return false;
};

function boxHit(c, x, z, h) {
  const s = Math.sin(h), k = Math.cos(h), L = c.L / 2, w = c.wd;
  for (const [f2, r] of [[L, 0], [L, w], [L, -w], [0, w], [0, -w], [-L, 0], [-L, w], [-L, -w], [L * 0.5, w], [L * 0.5, -w], [-L * 0.5, w], [-L * 0.5, -w]]) {
    const q = solid(x + s * f2 - k * r, z + k * f2 + s * r);
    if (q) return q;
  }
  return 0;
}

function makeCar(kind, x, z, h, tint, y) {
  if (y !== void 0) py = y;
  const K = KIND[kind], p = getPool(kind), o = { kind, K, x, z, h, v: 0, lat: 0, y: surf(x, z), pitch: 0, roll: 0, st: 0, spin: 0, L: K.L || 0.27, wd: K.wd || 0.058, tint: tint || [1, 1, 1], pool: p, thr: 0 };
  p.add(o);
  p.data(o.slot, ...o.tint, 0.4);
  if (kind === "hero") {
    o.w = [0, 1, 2, 3].map(() => {
      const q = {};
      whl.add(q);
      return q;
    });
  }
  cars2.push(o);
  poseCar(o);
  return o;
}

function dropMine(o) {
  o.pool.remove(o.slot);
  o.w?.forEach((q) => whl.remove(q.slot));
  cars2.splice(cars2.indexOf(o), 1);
}

function poseCar(o, hide2) {
  if (hide2) {
    o.pool.putQ(o.slot, 0, -60, 0, 0, 0, 0, 1e-3);
    o.w?.forEach((q) => whl.putQ(q.slot, 0, -60, 0, 0, 0, 0, 1e-3));
    return;
  }
  o.pool.putQ(o.slot, o.x, o.y, o.z, o.h, o.pitch, o.roll);
  if (!o.w) return;
  const s = Math.sin(o.h), c = Math.cos(o.h);
  o.w.forEach((q, i) => {
    const f2 = i < 2 ? 0.084 : -0.084, r = i % 2 ? 0.0535 : -0.0535;
    whl.putQ(q.slot, o.x + c * r + s * f2, o.y + 0.028 - Math.sin(o.pitch) * f2, o.z - s * r + c * f2, o.h + (i < 2 ? -o.st * 0.55 : 0), o.spin, 0);
  });
}

var carCam = { y: 0, d: 0, h: 0 };

function drive(dt) {
  const o = P2.car, K = o.K;
  py = o.y;
  x0_ = o.x;
  z0_ = o.z;
  const on = (...k2) => k2.some((q) => key.has(q));
  let thr = (on("w", "arrowup") ? 1 : 0) - (on("s", "arrowdown") ? 1 : 0) + stick.y, st = (on("d", "arrowright") ? 1 : 0) - (on("a", "arrowleft") ? 1 : 0) + stick.x;
  thr = clamp(thr, -1, 1);
  st = clamp(st, -1, 1);
  const hb = on(" ") || P2.hb;
  o.st += clamp(st - o.st, -dt * (Math.abs(st) > 0.1 ? 3.6 : 5.5), dt * (Math.abs(st) > 0.1 ? 3.6 : 5.5));
  const road = !!footing(o.x, o.z), grip = (road ? 8.5 : 4.5) * (1 - U.uWet.value * 0.3 - U.uSnow.value * 0.4) * (hb ? 0.2 : 1), vm = K.vm * (road ? 1 : 0.42);
  if (thr > 0) o.v += (o.v < 0 ? 2.2 : K.ac * Math.max(0, 1 - o.v / vm)) * thr * dt;
  else if (thr < 0) o.v += (o.v > 0.02 ? 1.9 : K.ac * 0.8 * Math.max(0, 1 + o.v / 0.55)) * thr * dt;
  else o.v -= Math.sign(o.v) * Math.min(Math.abs(o.v), dt * (0.09 + Math.abs(o.v) * 0.12));
  if (o.v > vm) o.v -= dt * 1.4 * (o.v - vm + 0.1);
  if (hb) o.v -= Math.sign(o.v) * Math.min(Math.abs(o.v), dt * 1.05);
  const ang = o.st * 0.58 / (1 + Math.abs(o.v) * 0.85), mx = (hb ? 2.1 : 1.35) / Math.max(0.2, Math.abs(o.v));
  const yaw = clamp(o.v / (o.L * 0.62) * Math.tan(ang), -mx, mx);
  const dh = -yaw * dt;
  let h = o.h + dh;
  o.lat += o.v * yaw * dt * (hb ? 0.95 : 0.2);
  o.lat *= Math.exp(-grip * dt);
  const s = Math.sin(h), c = Math.cos(h), vx = s * o.v + c * o.lat, vz = c * o.v - s * o.lat;
  const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.02));
  let hit = 0;
  const x0 = o.x, z0 = o.z;
  const stuck = boxHit(o, o.x, o.z, o.h);
  for (let i = 0; i < n; i++) {
    const x = o.x + vx * dt / n, z = o.z + vz * dt / n, q = stuck ? solid(x, z) === 3 ? 3 : 0 : boxHit(o, x, z, h);
    if (!q) {
      o.x = x;
      o.z = z;
      o.h = h;
      continue;
    }
    hit = q;
    if (!boxHit(o, x, o.z, o.h)) {
      o.x = x;
    } else if (!boxHit(o, o.x, z, o.h)) {
      o.z = z;
    } else break;
  }
  if (hit) {
    const f2 = Math.abs(o.v);
    if (hit === 3) say("That is the edge of the region.");
    const mvd = Math.hypot(o.x - x0, o.z - z0), want = Math.hypot(vx, vz) * dt;
    if (mvd > want * 0.55 && hit !== 3) {
      o.v *= 1 - dt * 1.6;
      o.h += wrap(Math.atan2((o.x - x0) * Math.sign(o.v), (o.z - z0) * Math.sign(o.v)) - o.h) * Math.min(1, dt * 5);
      if (boxHit(o, o.x, o.z, o.h)) o.h = h;
      if (boxHit(o, o.x, o.z, o.h)) o.h = h - dh;
    } else {
      if (f2 > 0.22) bump(f2);
      o.v *= f2 > 0.22 ? -0.22 : 0;
    }
    o.lat = 0;
  }
  for (const q of A.cars) {
    if (q.x === void 0) continue;
    const dx = q.x - o.x, dz = q.z - o.z;
    if (dx * dx + dz * dz > 0.3 || Math.abs(q.y - o.y) > 0.2) continue;
    const f2 = dx * s + dz * c, r = dx * c - dz * s, ov = (o.L + q.len) / 2 - 0.03 - Math.abs(f2), or = o.wd + 0.062 - Math.abs(r);
    if (ov > 0 && or > 0) {
      const rel = Math.abs(o.v) + q.v;
      if (rel > 0.3 && !(q.safe > performance.now())) {
        q.stun = 1.2;
        q.v = 0;
        q.safe = performance.now() + 5e3;
      }
      if (or < ov) {
        const m = -Math.sign(r || 1) * or;
        if (!boxHit(o, o.x + c * m, o.z - s * m, o.h)) {
          o.x += c * m;
          o.z -= s * m;
        }
        o.v *= 0.985;
      } else {
        const m = -Math.sign(f2) * ov;
        if (!boxHit(o, o.x + s * m, o.z + c * m, o.h)) {
          o.x += s * m;
          o.z += c * m;
        }
        if (o.v * f2 > 0) {
          if (rel > 0.22) {
            bump(rel);
          }
          o.v *= -0.18;
        }
      }
    }
  }
  for (const q of cars2) if (q !== o) {
    const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
    if (d < 0.19 && d > 0) {
      const m = 0.19 - d;
      q.x += dx / d * m * 0.6;
      q.z += dz / d * m * 0.6;
      if (Math.abs(o.v) > 0.22) bump(Math.abs(o.v));
      o.v *= 0.8;
      poseCar(q);
    }
  }
  const S2 = Math.sin(o.h), K2 = Math.cos(o.h), l = o.L * 0.32, hf = surf(o.x + S2 * l, o.z + K2 * l), hk2 = surf(o.x - S2 * l, o.z - K2 * l), hr = surf(o.x - K2 * 0.045, o.z + S2 * 0.045), hl = surf(o.x + K2 * 0.045, o.z - S2 * 0.045), k = 1 - Math.exp(-dt * 16), ty2 = (hf + hk2 + hl + hr) / 4;
  o.y = Math.abs(ty2 - o.y) > 0.6 ? ty2 : lerp(o.y, ty2, k);
  const acc2 = (o.v - (o.pv ?? o.v)) / Math.max(dt, 4e-3);
  o.pv = o.v;
  o.pitch = lerp(o.pitch, -Math.atan2(hf - hk2, l * 2) * 0.85 - clamp(acc2 * 0.012, -0.03, 0.03), k * 0.7);
  o.roll = lerp(o.roll, Math.atan2(hl - hr, 0.09) * 0.55 - clamp(yaw * o.v * 0.03, -0.045, 0.045), k * 0.7);
  o.spin += o.v * dt / 0.028;
  const slip = Math.abs(o.lat);
  if (slip > 0.16 || hb && Math.abs(o.v) > 0.4) {
    for (const r of [-1, 1]) if (Math.random() < 0.5) emit(o.x - S2 * 0.09 + K2 * 0.05 * r, o.y + 0.012, o.z - K2 * 0.09 - S2 * 0.05 * r, { s: 0.02, g: 0.09, l: 0.9, vy: 0.05, c: road ? 0.85 : 0.5, a: 0.25 });
    P2.sk = (P2.sk || 0) - dt;
    if (P2.sk < 0) {
      P2.sk = 0.22;
      play("skid");
    }
  } else if (!road && Math.abs(o.v) > 0.4 && Math.random() < 0.4) emit(o.x - S2 * 0.1, o.y + 0.01, o.z - K2 * 0.1, { s: 0.02, g: 0.12, l: 1, vy: 0.06, c: 0.55, b: 0, a: 0.28 });
  if (snd.on) {
    const g = Math.abs(o.v) / K.vm * 4, ge = g % 1;
    engine(0.12 + (g < 1 ? g : 0.45 + ge * 0.55) * 0.9, Math.max(0, thr));
  }
  o.thr = thr;
}

function bump(f2) {
  const t = performance.now();
  if (t - (P2.bt || 0) < 350) return;
  P2.bt = t;
  R.shake = Math.min(1.2, 0.25 + f2 * 0.5);
  play("crash");
  const o = P2.car;
  for (let i = 0; i < 7; i++) emit(o.x + Math.sin(o.h) * 0.13, o.y + 0.05, o.z + Math.cos(o.h) * 0.13, { vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: Math.random() * 0.3, s: 0.012, g: 0.05, l: 0.7, c: 0.9, a: 0.4 });
}

function walk(dt) {
  const o = P2.foot;
  py = o.y;
  x0_ = o.x;
  z0_ = o.z;
  const on = (...k2) => k2.some((q) => key.has(q));
  let f2 = (on("w", "arrowup") ? 1 : 0) - (on("s", "arrowdown") ? 1 : 0) + stick.y, r = (on("d", "arrowright") ? 1 : 0) - (on("a", "arrowleft") ? 1 : 0) + stick.x;
  const m = Math.hypot(f2, r);
  if (m > 1) {
    f2 /= m;
    r /= m;
  }
  const run2 = on("shift") || P2.run || Math.hypot(stick.x, stick.y) > 0.96, sp = run2 ? 0.46 : 0.17, s = Math.sin(look.y), c = Math.cos(look.y);
  const k = 1 - Math.exp(-dt * 11);
  o.vx = lerp(o.vx, (s * f2 - c * r) * sp, k);
  o.vz = lerp(o.vz, (c * f2 + s * r) * sp, k);
  const n = Math.max(1, Math.ceil(Math.hypot(o.vx, o.vz) * dt / 0.012)), stuck = ring(o.x, o.z, 0.021);
  for (let i = 0; i < n; i++) {
    const x = o.x + o.vx * dt / n, z = o.z + o.vz * dt / n, ok = (a, b) => (stuck ? solid(a, b) !== 3 : !ring(a, b, 0.021)) && !carAt(a, b);
    if (ok(x, z)) {
      o.x = x;
      o.z = z;
    } else if (ok(x, o.z)) o.x = x;
    else if (ok(o.x, z)) o.z = z;
    else break;
  }
  const g = surf(o.x, o.z);
  if (on(" ") && o.air <= 0) {
    o.vy = 0.3;
    o.air = 1;
  }
  if (o.air > 0) {
    o.vy -= dt * 1.05;
    o.y += o.vy * dt;
    if (o.y <= g && o.vy < 0) {
      o.y = g;
      o.air = 0;
      play("step");
    }
  } else o.y = lerp(o.y, g, 1 - Math.exp(-dt * 18));
  const v = Math.hypot(o.vx, o.vz);
  o.v = v;
  if (v > 0.03) {
    o.h = o.h + wrap(Math.atan2(o.vx, o.vz) - o.h) * Math.min(1, dt * 12);
    o.ph += dt * (4.5 + v * 14);
    if (o.air <= 0 && Math.floor(o.ph / Math.PI) !== o.lp) {
      o.lp = Math.floor(o.ph / Math.PI);
      play("step");
    }
  }
  engine(-1);
}

function carAt(x, z) {
  const t = (q, L, w) => {
    const dx = x - q.x, dz = z - q.z;
    if (dx * dx + dz * dz > 0.12) return false;
    const s = Math.sin(q.h), c = Math.cos(q.h);
    return Math.abs(dx * s + dz * c) < L / 2 + 0.018 && Math.abs(dx * c - dz * s) < w + 0.018;
  };
  const cur = P2.foot;
  for (const q of cars2) if (t(q, q.L, q.wd) && !(cur && t({ ...q }, q.L, q.wd) && Math.hypot(cur.x - q.x, cur.z - q.z) < Math.hypot(x - q.x, z - q.z))) return true;
  for (const q of A.cars) if (q.x !== void 0 && t(q, q.len, 0.06) && Math.hypot(cur.x - q.x, cur.z - q.z) > Math.hypot(x - q.x, z - q.z)) return true;
  return false;
}

function nearestCar() {
  const f2 = P2.foot;
  let b = null, bd = 0.3;
  for (const q of cars2) {
    const d = Math.hypot(q.x - f2.x, q.z - f2.z) - q.L * 0.3;
    if (d < bd) {
      bd = d;
      b = q;
    }
  }
  for (const q of A.cars) {
    if (q.x === void 0 || !KIND[q.k] || q.em) continue;
    const d = Math.hypot(q.x - f2.x, q.z - f2.z) - q.len * 0.3 + 0.04;
    if (d < bd) {
      bd = d;
      b = q;
    }
  }
  return b;
}

function use() {
  if (!P2.on) return;
  if (P2.car) {
    const o = P2.car;
    if (Math.abs(o.v) > 0.35) {
      say("Slow down before you get out.");
      return;
    }
    const s = Math.sin(o.h), c = Math.cos(o.h);
    let sp = null;
    for (const [r, f2] of [[0.1, 0.01], [-0.1, 0.01], [0.1, -0.08], [-0.1, -0.08], [0, -0.22], [0, 0.22], [0.16, 0], [-0.16, 0]]) {
      const x = o.x + c * r * (o.wd / 0.058) + s * f2, z = o.z - s * r * (o.wd / 0.058) + c * f2;
      if (!ring(x, z, 0.021)) {
        sp = [x, z];
        break;
      }
    }
    sp ||= [o.x, o.z];
    o.v = o.lat = 0;
    P2.foot = { x: sp[0], z: sp[1], y: surf(...sp), h: o.h, vx: 0, vz: 0, vy: 0, air: 0, ph: 0, v: 0 };
    P2.last = o;
    P2.car = null;
    look.y = o.h;
    look.p = 0;
    poseCar(o);
    play("door");
    engine(-1);
  } else {
    const q = nearestCar();
    if (!q) {
      say("No car close enough. Walk up to one.");
      return;
    }
    let o = q;
    if (!q.K) {
      const D = q.pool.D.array, i = q.slot * 4, t = [D[i], D[i + 1], D[i + 2]], { x, z, h, k, y } = q;
      dropCar(q);
      o = makeCar(k, x, z, h, t, y);
      const far = cars2.filter((a) => a !== o).sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z));
      while (far.length > 4) dropMine(far.shift());
    }
    P2.car = o;
    P2.foot = null;
    look.y = 0;
    look.p = 0;
    look.idle = 9;
    carCam.h = o.h;
    play("door");
    say("You are driving: " + o.K.n);
  }
  labels();
}

function camera(dt) {
  look.idle += dt;
  const car2 = P2.car, fp = P2.view === 0;
  if (car2 && look.idle > 1.6 && !P2.drag) {
    const k = 1 - Math.exp(-dt * 3.5);
    look.y = lerp(wrap(look.y), 0, k);
    look.p = lerp(look.p, 0, k);
  }
  look.p = clamp(look.p, -1.1, 1.1);
  let x, y, z, yaw, pitch, roll = 0, fov = innerWidth < innerHeight ? 74 : 54;
  const eye = car2 ? car2.K.eye : 0;
  if (car2 && fp) {
    const s = Math.sin(car2.h), c = Math.cos(car2.h), ex = eye ? 0.03 : 0.0235, ey = eye || 0.0745, ez = eye ? car2.L / 2 - 0.05 : -0.02;
    x = car2.x + c * ex + s * ez;
    z = car2.z - s * ex + c * ez;
    y = car2.y + ey - Math.sin(car2.pitch) * ez + Math.sin(car2.roll) * ex;
    look.y = clamp(wrap(look.y), -2.5, 2.5);
    yaw = car2.h + look.y;
    pitch = -car2.pitch * Math.cos(look.y) + look.p - 0.035;
    roll = -car2.roll * Math.cos(look.y) * 0.8;
    fov += clamp(Math.abs(car2.v) * 5, 0, 14);
  } else if (car2) {
    carCam.h += wrap(car2.h + (car2.v < -0.1 ? 0 : 0) - carCam.h) * (1 - Math.exp(-dt * 5));
    yaw = carCam.h + look.y;
    pitch = -0.2 + look.p;
    const L = 0.52 + car2.L * 0.9 + Math.abs(car2.v) * 0.07;
    [x, y, z] = boom(car2.x, car2.y + 0.11 + (eye ? 0.05 : 0), car2.z, yaw, pitch, L);
    fov = 58 + clamp(Math.abs(car2.v) * 6, 0, 16);
    pitch += 0.03;
  } else {
    const f2 = P2.foot, bob = f2.air > 0 ? 0 : Math.sin(f2.ph * 2) * Math.min(1, f2.v / 0.17) * 16e-4;
    yaw = look.y;
    pitch = look.p;
    if (fp) {
      x = f2.x;
      z = f2.z;
      y = f2.y + 0.112 + bob;
      fov += f2.v > 0.3 ? 5 : 0;
    } else {
      [x, y, z] = boom(f2.x - Math.cos(yaw) * 0.028, f2.y + 0.118, f2.z + Math.sin(yaw) * 0.028, yaw, pitch - 0.08, 0.3);
      pitch -= 0.06;
      fov = 58;
    }
  }
  streetCam(x, y, z, yaw, pitch, roll, fov);
  P2.yaw = yaw;
  const inCar = car2 && fp && !eye;
  cockpit(!!inCar);
  if (inCar) {
    const S2 = 10, wp = new THREE.Vector3(car2.x - x, car2.y - y, car2.z - z).multiplyScalar(S2);
    cock.putQ(0, wp.x, wp.y, wp.z, car2.h, car2.pitch, car2.roll, S2);
    const c = car2.tint;
    cock.data(0, ...c, 0.4);
    cock.state(0, U.uNight.value > 0.3 ? 1 : 0.5, 0, 0, 0);
    sw.position.copy(wp);
    sw.quaternion.setFromEuler(new THREE.Euler(car2.pitch, car2.h, car2.roll, "YXZ"));
    sw.scale.setScalar(S2);
    sw.updateMatrixWorld();
    swIn.rotation.set(-0.42, Math.PI, 0, "YXZ");
    swIn.updateMatrixWorld();
    const m = new THREE.Matrix4().makeRotationZ(-car2.st * 1.5).premultiply(swIn.matrixWorld);
    m.toArray(steerP.mesh.instanceMatrix.array, 0);
    steerP.mesh.instanceMatrix.needsUpdate = true;
  }
  if (car2) poseCar(car2, fp);
  if (P2.foot) {
    if (fp) body.putQ(0, 0, -60, 0, 0, 0, 0, 1e-3);
    else {
      body.put(0, P2.foot.x, P2.foot.y, P2.foot.z, P2.foot.h, 1);
      body.state(0, clamp(P2.foot.v * 6, 0, 1.5), 0, 0, 0);
    }
  } else body.putQ(0, 0, -60, 0, 0, 0, 0, 1e-3);
  const nt = U.uNight.value;
  if (car2 && nt > 0.05) {
    const s = Math.sin(car2.h), c = Math.cos(car2.h);
    R.beam.position.set(car2.x + s * 0.14, car2.y + 0.07, car2.z + c * 0.14);
    R.beam.target.position.set(car2.x + s * 2, car2.y - 0.05, car2.z + c * 2);
    R.beam.target.updateMatrixWorld();
    R.beam.intensity = nt * 5;
    A.beamAt = car2;
  } else {
    R.beam.intensity = 0;
    A.beamAt = null;
  }
}

var sw;
var swIn;

function boom(x, y, z, yaw, pitch, L) {
  const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dz = -Math.cos(yaw) * cp, dy = -Math.sin(pitch);
  const low = y < ground(x, z) - 0.02;
  let t = 0;
  while (t < L) {
    t += 0.03;
    const X1 = x + dx * t, Z1 = z + dz * t, Y1 = y + dy * t, tx3 = Math.floor(X1 + HALF), ty = Math.floor(Z1 + HALF), b = at(tx3, ty);
    if (Y1 < ground(X1, Z1) + 0.03 && !(low && Y1 < y + BORE) || low && Y1 > y + BORE - 0.15 || b && Y1 < b.h + model(modelId(b)).h && solid(X1, Z1)) {
      t -= 0.05;
      break;
    }
  }
  t = Math.max(0.06, Math.min(t, L));
  return [x + dx * t, Math.max(y + dy * t, surf(x + dx * t, z + dz * t) + 0.025), z + dz * t];
}

var NM = ["Harbour", "Linden", "Foundry", "Orchard", "Kestrel", "Station", "Mill", "Juniper", "Beacon", "Quarry", "Willow", "Market", "Lantern", "Chapel", "Heron", "Copper", "Meadow", "Ferry", "Garnet", "Aspen", "Bridge", "Saddler", "Tanner", "Cedar", "Observatory", "Pilot", "Rowan", "Sailmaker", "Thistle", "Weaver", "Amber", "Dovecote"];

function streetName(u, v) {
  const e = footing(u - HALF, v - HALF);
  if (!e) return "";
  const s = e.seg, T = e.T;
  if (s.hwy) return "Regional Highway";
  if (s.ring) return NM[Math.floor(hash2(Math.round(s.g.X[0] / 3), Math.round(s.g.Y[0] / 3), 5) * NM.length)] + " Circus";
  const ew = Math.abs(s.g.TX[0]) > 0.7 ? 1 : 0, k = s.grid && !s.nm ? ew ? Math.floor(v) * 2 : Math.floor(u) * 2 + 1 : 500 + (s.nm || s.id), n = NM[Math.floor(hash2(k, 7, 3) * NM.length)];
  if (T.cls > 2) return n + " Expressway";
  if (s.t === 8) return n + " Slip Road";
  if (s.t === 6) return n + " Lane";
  return n + " " + (T.cls > 1 ? ew ? "Avenue" : "Boulevard" : s.k === 1 ? "Bridge" : s.g.straight ? ew ? "Street" : "Road" : "Crescent");
}

var mc;
var mv = "";
var mt = 0;
var MS = 7;
onSize(() => {
  mc = null;
  MS = N > 256 ? 5 : 7; // some phones refuse very large canvases
});

function mapBase() {
  const v = W.ver.road + "/" + C2.b.size + "/" + W.ver.terrain;
  if (mc && v === mv) return;
  mv = v;
  mc ||= Object.assign(document.createElement("canvas"), { width: N * MS, height: N * MS });
  const g = mc.getContext("2d");
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y);
    g.fillStyle = W.water[i] ? "#5da3c9" : corner(x, y) > 3 ? "#8f9b84" : "#9cb985";
    g.fillRect(x * MS, y * MS, MS, MS);
  }
  const col = ["", "#e9dcc6", "#d8c2a2", "#b9cde6", "#93b2dc", "#d9c98d", "#aad6d2"];
  for (const b of C2.b.values()) {
    g.fillStyle = b.s ? "#b98d63" : col[b.z];
    if (b.o) {
      g.save();
      g.translate((b.x + b.w / 2) * MS, (b.y + b.d / 2) * MS);
      g.rotate(-b.rot * Math.PI / 2);
      g.fillRect((0.1 - b.w / 2) * MS, (0.1 - b.d / 2) * MS, (b.w - 0.2) * MS, (b.d - 0.2) * MS);
      g.restore();
    } else g.fillRect((b.x + 0.1) * MS, (b.y + 0.1) * MS, (b.w - 0.2) * MS, (b.d - 0.2) * MS);
  }
  g.lineCap = "round";
  for (const k of [2, 0, 1]) for (const q of [...list].sort((a, b) => ROADS[a.t].cls - ROADS[b.t].cls)) if (q.k === k) {
    const T = ROADS[q.t], p = {};
    g.strokeStyle = k === 2 ? "#8b9a94" : T.cls > 2 ? "#f2b73c" : "#fff";
    g.lineWidth = Math.max(0.5, T.hw * 1.9) * MS * (T.cls < 2 ? 1 : 1.05);
    g.beginPath();
    for (let i = 0, n = q.g.straight ? 1 : q.g.m; i <= n; i++) {
      along(q.g, q.g.L * i / n, p);
      i ? g.lineTo(p.x * MS, p.y * MS) : g.moveTo(p.x * MS, p.y * MS);
    }
    g.stroke();
  }
}

function drawMap() {
  const cv = $("#st-map"), S2 = cv.width, g = cv.getContext("2d"), p = P2.car || P2.foot, z = 2.4;
  mapBase();
  g.save();
  g.fillStyle = "#7fb0cb";
  g.fillRect(0, 0, S2, S2);
  g.translate(S2 / 2, S2 * 0.6);
  g.rotate(P2.yaw + Math.PI);
  g.scale(z, z);
  g.drawImage(mc, -(p.x + HALF) * MS, -(p.z + HALF) * MS);
  const T = (x, y, c, r) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc((x - p.x) * MS, (y - p.z) * MS, r, 0, 7);
    g.fill();
  };
  for (const q of A.cars) if (q.x !== void 0 && Math.abs(q.x - p.x) < 8 && Math.abs(q.z - p.z) < 8) T(q.x, q.z, "#4b5a63", 0.9);
  if (P2.foot) for (const q of cars2) T(q.x, q.z, "#c9301c", 2);
  g.restore();
  g.save();
  g.translate(S2 / 2, S2 * 0.6);
  g.rotate(P2.car ? -(P2.car.h - P2.yaw) : 0);
  g.fillStyle = "#00643f";
  g.strokeStyle = "#fff";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, -15);
  g.lineTo(11, 12);
  g.lineTo(0, 6);
  g.lineTo(-11, 12);
  g.closePath();
  g.stroke();
  g.fill();
  g.restore();
}

var tx = (s, t) => {
  const e = $(s);
  if (e.textContent !== t) e.textContent = t;
};

function say(t) {
  tx("#st-say", t);
  $("#st-say").hidden = false;
  hint = 3;
}

var keysT = 0;

function labels() {
  keysT = 14;
  $("#st-keys").style.opacity = 1;
  const car2 = !!P2.car, k = touch ? "" : car2 ? [["W S", "Drive"], ["A D", "Steer"], ["Space", "Handbrake"], ["E", "Get out"], ["V", "Change view"], ["F", "Horn"], ["M", "Back to planning"]] : [["W A S D", "Walk"], ["Shift", "Run"], ["Space", "Jump"], ["E", "Get in a car"], ["V", "Change view"], ["M", "Back to planning"]];
  $("#st-keys").innerHTML = k ? k.map(([a, b]) => `<span><kbd>${a}</kbd>${b}</span>`).join("") : "";
  $("#st").classList.toggle("foot", !car2);
  tx("#st-use", car2 ? "Get out" : "Get in");
  tx("#st-act", car2 ? "Brake" : "Jump");
}

function hud(dt) {
  if ((mt -= dt) < 0) {
    mt = 0.05;
    drawMap();
    const p = P2.car || P2.foot, v = P2.car ? Math.abs(P2.car.v) * KMH : P2.foot.v * KMH;
    tx("#st-v", String(Math.round(v)));
    const n = streetName(p.x + HALF, p.z + HALF);
    if (n) tx("#st-name", n);
    const h = R.hour;
    tx("#st-time", String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.floor(h % 1 * 6) * 10).padStart(2, "0"));
    if (P2.foot) {
      const q = nearestCar();
      $("#st-tip").hidden = !q;
      if (q) tx("#st-tip", (touch ? "Get in: " : "Press E to get in: ") + KIND[q.kind || q.k].n.toLowerCase());
    } else $("#st-tip").hidden = true;
    $("#st-look").hidden = locked || touch || P2.moved;
  }
  if (hint > 0 && (hint -= dt) <= 0) $("#st-say").hidden = true;
  if (keysT > 0 && (keysT -= dt) <= 0) $("#st-keys").style.opacity = 0;
}

function setup() {
  const cm = cityMaterial(), f0 = cm.onBeforeCompile;
  cm.onBeforeCompile = (q) => {
    f0(q);
    for (const k of ["uSnow", "uOv", "uWet", "uCloud"]) q.uniforms[k] = { value: 0 };
  };
  whl = getPool("whl");
  body = new Pool(R.scene, model("V_ped").geo, R.city, 1);
  body.add();
  body.data(0, 0.16, 0.36, 0.62, 0);
  cock = new Pool(R.cs, model("V_cockpit").geo, cm, 1, false);
  cock.add();
  steerP = new Pool(R.cs, model("V_steer").geo, cm, 1, false);
  steerP.add();
  sw = new THREE.Object3D();
  swIn = new THREE.Object3D();
  swIn.position.set(0.022, 0.0555, 0.0125);
  sw.add(swIn);
}

function enter(exit) {
  if (P2.on) return false;
  let best = null, bd = 1e9;
  const cx = R.c.x + HALF, cy = R.c.z + HALF;
  for (const s of list) {
    if (s.ring || s.k === 2 || s.g.L - s.trim[0] - s.trim[1] < 0.6) continue;
    const m = along(s.g, s.g.L / 2), d = Math.hypot(m.x - cx, m.y - cy) + (ROADS[s.t].cls > 2 ? 30 : 0) + (s.k ? 12 : 0);
    if (m.x > 0 && d < bd) {
      bd = d;
      best = s;
    }
  }
  if (!best) return false;
  if (!whl) setup();
  onExit = exit;
  back = { tyaw: R.c.tyaw, tpitch: R.c.tpitch, tdist: R.c.tdist };
  P2.on = true;
  P2.view = 0;
  P2.hb = P2.run = P2.moved = false;
  P2.foot = null;
  cars2 = [];
  key.clear();
  stick = { x: 0, y: 0 };
  look = { y: 0, p: 0, idle: 9 };
  // start in the right-hand lane, heading for the longer stretch of road
  const T = ROADS[best.t], m = along(best.g, best.g.L / 2), far = (d) => {
    let q = best, e = d, n = 0;
    while (n++ < 12) {
      const a = net.n.get(e ? q.a : q.b).arms.filter((z) => z.s !== q);
      if (!a.length) break;
      q = a[0].s;
      e = a[0].end;
    }
    return n;
  }, d = T.b && far(1) > far(0) ? -1 : 1, off = laneOff(T, Math.max(0, (d > 0 ? T.f : T.b) - 1)), x = m.x - m.ty * d * off - HALF, z = m.y + m.tx * d * off - HALF, y0 = high(best, best.g.L / 2);
  for (const q of [...A.cars]) if (q.x !== void 0 && Math.hypot(q.x - x, q.z - z) < 0.6) dropCar(q);
  P2.car = makeCar("hero", x, z, Math.atan2(m.tx * d, m.ty * d), void 0, y0);
  carCam.h = P2.car.h;
  touch = matchMedia("(pointer:coarse)").matches;
  mv = "";
  streetLook(true);
  document.body.classList.add("street");
  $("#st").hidden = false;
  $("#st").classList.toggle("touch", touch);
  say(touch ? "Left pad drives. Drag the view to look around." : "You are in the car. W to go, E to get out.");
  hint = 6;
  labels();
  return true;
}

function leave() {
  if (!P2.on) return;
  const p = P2.car || P2.foot;
  P2.on = false;
  for (const o of [...cars2]) dropMine(o);
  body.putQ(0, 0, -60, 0, 0, 0, 0, 1e-3);
  A.obst = [];
  A.me = null;
  A.beamAt = null;
  engine(-1);
  if (document.pointerLockElement) document.exitPointerLock();
  Object.assign(R.c, back, { x: p.x, z: p.z, tx: p.x, tz: p.z, y: p.y, dist: 6, yaw: P2.yaw + Math.PI, pitch: 0.4 });
  R.c.tyaw = R.c.yaw + wrap(back.tyaw - R.c.yaw);
  streetLook(false);
  document.body.classList.remove("street");
  $("#st").hidden = true;
  P2.car = P2.foot = null;
  const f2 = onExit;
  onExit = null;
  f2?.();
}

function abort() {
  onExit = null;
  leave();
}

function update(dt) {
  dt = Math.min(dt, 0.05);
  if (P2.car) drive(dt);
  else walk(dt);
  const p = P2.car || P2.foot;
  Object.assign(R.c, { x: p.x, z: p.z, tx: p.x, tz: p.z, y: p.y, dist: 5, tdist: 5 });
  A.me = { x: p.x, z: p.z, y: p.y, h: p.h, v: p.v, car: !!P2.car };
  A.obst = cars2.map((q) => ({ x: q.x, z: q.z, y: q.y, r: q.wd, len: q.L, live: q === P2.car }));
  if (P2.foot) A.obst.push({ x: p.x, z: p.z, y: p.y, r: 0.03, len: 0.05, live: 1 });
  camera(dt);
  hud(dt);
}

function horn() {
  if (P2.car) play("horn");
}

function setView() {
  P2.view = P2.view ? 0 : 1;
  look.y = P2.car ? 0 : look.y;
  look.p = 0;
}

function keyDown(k) {
  key.add(k);
  P2.moved ||= /^(w|a|s|d|arrow)/.test(k);
  if (k === "e" || k === "enter") use();
  else if (k === "v" || k === "c") setView();
  else if (k === "f" || k === "h") horn();
  else if (k === "m" || k === "escape" && !locked) leave();
}

var keyUp = (k) => key.delete(k);
var keysClear = () => key.clear();
var turn = (dx, dy, k) => {
  look.y = wrap(look.y - dx * k);
  look.p -= dy * k * 0.85;
  look.idle = 0;
  P2.moved = true;
};

function bind(cv) {
  const lock = () => {
    if (touch || locked) return;
    try {
      const r = cv.requestPointerLock?.();
      r?.catch?.(() => {
      });
    } catch {
    }
  };
  P2.lock = lock;
  document.addEventListener("pointerlockchange", () => {
    locked = document.pointerLockElement === cv;
  });
  document.addEventListener("mousemove", (e) => {
    if (P2.on && locked) turn(e.movementX, e.movementY, 21e-4);
  });
  let d = null;
  cv.addEventListener("pointerdown", (e) => {
    if (!P2.on) return;
    if (e.pointerType === "mouse") lock();
    start();
    d = { i: e.pointerId, x: e.clientX, y: e.clientY };
    P2.drag = true;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
    }
  });
  cv.addEventListener("pointermove", (e) => {
    if (!P2.on || !d || d.i !== e.pointerId || locked) return;
    turn(e.clientX - d.x, e.clientY - d.y, e.pointerType === "touch" ? 6e-3 : 45e-4);
    d.x = e.clientX;
    d.y = e.clientY;
  });
  const up = () => {
    d = null;
    P2.drag = false;
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  const pad = $("#st-pad"), kn = pad.firstElementChild;
  let pi = null;
  const mv2 = (e) => {
    const b = pad.getBoundingClientRect(), r = b.width / 2;
    let x = (e.clientX - b.left - r) / (r * 0.72), y = -(e.clientY - b.top - r) / (r * 0.72);
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    stick = { x: Math.abs(x) < 0.12 ? 0 : x, y: Math.abs(y) < 0.15 ? 0 : y };
    kn.style.transform = `translate(${x * r * 0.55}px,${-y * r * 0.55}px)`;
  };
  pad.addEventListener("pointerdown", (e) => {
    pi = e.pointerId;
    pad.setPointerCapture(pi);
    mv2(e);
  });
  pad.addEventListener("pointermove", (e) => {
    if (e.pointerId === pi) mv2(e);
  });
  const pu = () => {
    pi = null;
    stick = { x: 0, y: 0 };
    kn.style.transform = "";
  };
  pad.addEventListener("pointerup", pu);
  pad.addEventListener("pointercancel", pu);
  const ab = $("#st-act");
  ab.addEventListener("pointerdown", () => {
    P2.hb = true;
    if (P2.foot) key.add(" ");
  });
  for (const n of ["pointerup", "pointercancel", "pointerleave"]) ab.addEventListener(n, () => {
    P2.hb = false;
    key.delete(" ");
  });
}

export { P2, abort, bind, enter, horn, keyDown, keyUp, keysClear, leave, setView, update, use, P2 as P };
