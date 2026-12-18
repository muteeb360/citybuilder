// Brightwater: ships.js
// Ships, ferries and boats on the page, and the quays they tie up at. Where they can go comes from nav.js.
// A ship follows a course (a list of points), slows down for its berth, loads, and sails out again.
import { HALF, M, N, clamp, lerp } from "./util.js";
import { R } from "./render.js";
import { C2 } from "./city.js";
import { SHIP, berthOf, cell, course, ferryLines, field, fitsAt, mid, navKey, rounded, seaway, shut, smoothCourse, waters } from "./nav.js";
import { model } from "./models.js";
import { Pool } from "./pool.js";
import { land, quay } from "./net.js";

const KIND = {
  cargo: { c: 3, v: 1.5, turn: 0.42 },
  cruise: { c: 3, v: 1.3, turn: 0.4 },
  ferry: { c: 2, v: 1.15, turn: 0.9 },
  trawler: { c: 1, v: 0.8, turn: 1.2 },
  yacht: { c: 1, v: 0.7, turn: 1.1 },
  boat: { c: 1, v: 0.85, turn: 1.6 }
};
const HUES = [[0.12, 0.2, 0.34], [0.45, 0.09, 0.07], [0.1, 0.3, 0.24], [0.2, 0.21, 0.23], [0.62, 0.3, 0.08]];
const BOX = [[0.72, 0.2, 0.13], [0.16, 0.36, 0.6], [0.85, 0.6, 0.12], [0.2, 0.46, 0.28], [0.86, 0.86, 0.83]];
let fleet = [], crates = [], cranes = [], moored = [], quays = null, quaysK = "", pools = {}, look = 0, clock = 0, spare = 0;
const docks = new Map(); // building id -> { b, at, wait }
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0];
const pool = (k) => pools[k] ||= new Pool(R.scene, model("V_" + k).geo, R.city, 4, true);
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function clearShips() {
  for (const k in pools) pools[k].clear();
  fleet = [];
  crates = [];
  cranes = [];
  moored = [];
  docks.clear();
  quaysK = "-";
  look = 0;
}

function steer(s, P) {
  s.P = P;
  s.S = [0];
  for (let i = 1; i < P.length; i++) s.S.push(s.S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
  s.at = 0;
  s.i = 0;
  s.done = false;
}

function launch(k, P, o = {}) {
  if (P.length < 2) return null;
  const s = { k, ...KIND[k], h: Math.atan2(P[1].x - P[0].x, P[1].y - P[0].y), now: 0, off: 0, size: o.grow ? 0 : 1, t: 0, ...o };
  steer(s, P);
  s.x = P[0].x;
  s.y = P[0].y;
  pool(k).add(s);
  pool(k).data(s.slot, ...k === "cargo" ? pick(HUES) : [1, 1, 1], Math.random());
  fleet.push(s);
  return s;
}

function sink(s) {
  pool(s.k).remove(s.slot);
  fleet.splice(fleet.indexOf(s), 1);
  if (s.dock) s.dock.ship = null;
}

// moves along the course; true when it has arrived
const at = { x: 0, y: 0 };
function point(s, d) {
  const { P, S } = s;
  let i = s.i;
  while (i < S.length - 2 && S[i + 1] < d) i++;
  while (i > 0 && S[i] > d) i--;
  const l = S[i + 1] - S[i] || 1, t = clamp((d - S[i]) / l, 0, 1);
  at.x = lerp(P[i].x, P[i + 1].x, t);
  at.y = lerp(P[i].y, P[i + 1].y, t);
  at.i = i;
  return at;
}
function sail(s, dt) {
  const L = s.S[s.S.length - 1], left = L - s.at, big = SHIP[s.c], ahead = point(s, Math.min(L, s.at + Math.max(0.5, big.len * 0.8))), ax = ahead.x, ay = ahead.y, p = point(s, s.at);
  s.i = p.i;
  const want = left < 0.3 ? s.h : Math.atan2(ax - p.x, ay - p.y), off = turnTo(s.h, want);
  s.h += clamp(off, -s.turn * dt, s.turn * dt);
  // slow for the berth, for sharp turns, and behind another ship
  let v = s.v * Math.min(1, 0.12 + Math.sqrt(left / (s.c > 2 ? 9 : 4)) * (s.stops ? 1 : 9), 0.25 + s.at / (s.c > 2 ? 5 : 1.5)) * clamp(1.25 - Math.abs(off) * 1.1, 0.06, 1);
  if (s.c > 1) for (const o of fleet) if (o !== s && o.c > 1) {
    const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy), f = (dx * Math.sin(s.h) + dy * Math.cos(s.h)) / (d || 1);
    if (f > 0.75 && d < big.len + SHIP[o.c].len + 1.6 && (Math.cos(o.h - s.h) > 0.3 && o.now <= s.now + 0.2 || o.now < 0.05) && !(o.dock && o.dock !== s.dock && o.mode === "dock")) v = Math.min(v, o.now > 0.05 ? o.now * 0.8 : 0.1);
  }
  s.now = lerp(s.now, v, Math.min(1, dt * 1.2));
  s.at += s.now * dt;
  point(s, s.at);
  // keep to the right where there is room
  const i = cell(at.x, at.y), side = s.c > 1 && fitsAt(i, Math.min(3, s.c + 1)) ? clamp(Math.min(left, s.at) / 8 - 0.3, 0, 1) * 0.8 : 0;
  s.off = lerp(s.off, side, Math.min(1, dt * 0.4));
  s.x = at.x - Math.cos(s.h) * s.off;
  s.y = at.y + Math.sin(s.h) * s.off;
  return s.at >= L - 0.015;
}

function put(s, dt) {
  const T = clock + s.slot * 1.7, small = s.c < 2, p = pool(s.k);
  s.size = Math.min(1, s.size + dt * 0.5);
  if (s.fade) s.size = Math.max(0.01, 1 - s.fade);
  p.putQ(s.slot, s.x - HALF, 0.02 + Math.sin(T * 1.3) * (small ? 0.012 : 0.006), s.y - HALF, s.h, Math.sin(T) * (small ? 0.025 : 0.006), Math.cos(T * 0.8) * (small ? 0.035 : 0.008), s.size);
}

// ---- courses in and out of a berth ----
const wet = (p) => fitsAt(cell(p.x, p.y), 1, true);
function inbound(o, way, c) {
  const P = way.slice(0, -1), q = P[Math.max(0, P.length - 8)] || way[0], k = (o.x - q.x) * o.hx + (o.y - q.y) * o.hy >= 0 ? 1 : -1, r = SHIP[c].len;
  const A = { x: o.x - k * o.hx * r * 2.2 + o.nx * (0.35 + r * 0.25), y: o.y - k * o.hy * r * 2.2 + o.ny * (0.35 + r * 0.25) }, B = { x: o.x - k * o.hx * r * 0.7 + o.nx * 0.04, y: o.y - k * o.hy * r * 0.7 + o.ny * 0.04 };
  while (P.length > 1 && Math.hypot(P.at(-1).x - o.x, P.at(-1).y - o.y) < r * 2.6) P.pop();
  return { P: [...P.slice(0, -1), ...rounded([P.at(-1) || way[0], ...wet(A) ? [A] : [{ x: o.gx, y: o.gy }], B, o], 2)], k };
}
function outbound(o, way, c, k) {
  const r = SHIP[c].len, P = way.slice(1), A = { x: o.x + k * o.hx * r * 1.6 + o.nx * (0.5 + r * 0.3), y: o.y + k * o.hy * r * 1.6 + o.ny * (0.5 + r * 0.3) };
  while (P.length > 1 && Math.hypot(P[0].x - o.x, P[0].y - o.y) < r * 2) P.shift();
  return rounded([{ x: o.x, y: o.y }, ...wet(A) ? [A] : [{ x: o.gx, y: o.gy }], P[0]], 2).concat(P.slice(1));
}
const seaCourse = (o, c) => smoothCourse(course(seaway(c), o.i), c); // berth to sea

// a trip from a cell to some other place within reach; spare keeps it to one search a frame
function outing(i, c, lo, hi) {
  if (spare) return null;
  spare = 1;
  const D = field([i], c, { most: hi }), L = [];
  for (let k = 0; k < D.length; k++) if (D[k] < hi && D[k] > lo) {
    const p = mid(k);
    if (p.x > -M * 0.7 && p.y > -M * 0.7 && p.x < N + M * 0.7 && p.y < N + M * 0.7) L.push(k);
  }
  if (!L.length) return null;
  return smoothCourse(course(D, pick(L)).reverse(), c);
}

const alive = (b) => b.bt >= 1 && !b.ab && !b.fire && C2.b.get(b.id) === b;

// which docks, lines and boats there should be; looked at now and then
function plan() {
  const B = [];
  for (const b of C2.b.values()) if (b.s && KNOWN[b.s] && alive(b)) {
    const o = berthOf(b);
    if (!o.ok) continue;
    B.push(b);
    const d = docks.get(b.id);
    if (!d) docks.set(b.id, { b, at: o.at, wait: rnd(1, 6), ship: null });
    else d.at = o.at;
  }
  const on = new Set(B.map((b) => b.id));
  for (const [id, d] of docks) if (!on.has(id)) {
    docks.delete(id);
    for (const s of fleet.filter((q) => q.home === d || q.dock === d)) sink(s);
  }
  const lines = ferryLines(B), ids = new Set(lines.map((l) => l.id));
  for (const s of fleet.filter((q) => q.line && !ids.has(q.line.id))) sink(s);
  for (const l of lines) if (!fleet.some((s) => s.line?.id === l.id)) sailLine(l);
  // courses that a new bridge or a filled-in canal has cut
  const k = navKey();
  for (const s of [...fleet]) if (s.key !== k) {
    s.key = k;
    for (let d = s.at; d < s.S.at(-1) - 2; d += 1.5) {
      const p = point(s, d);
      if (shut(cell(p.x, p.y), s.c) && d > s.at + 2 && s.S.at(-1) - d > SHIP[s.c].len * 3) {
        sink(s);
        break;
      }
    }
  }
  const want = Math.min(10, Math.round(waters() / 700)), free = fleet.filter((s) => s.free);
  if (free.length < want) {
    const i = cell(rnd(-M * 0.6, N + M * 0.6), rnd(-M * 0.6, N + M * 0.6));
    if (fitsAt(i, 1)) {
      const P = outing(i, 1, 100, 420);
      if (P) launch(Math.random() < 0.3 ? "yacht" : "boat", P, { free: 1, grow: 1 });
    }
  }
  build(B);
}

function sailLine(l) {
  const a = berthOf(l.a).at, b = berthOf(l.b).at, P = smoothCourse(course(field([b.i], 2, { most: 2400 }), a.i), 2);
  if (P.length < 2) return;
  const s = launch("ferry", [{ x: a.x, y: a.y }, ...P.slice(1, -1), { x: b.x, y: b.y }], { line: l, stops: 1, leg: 0, mode: "go" });
  if (s) s.from = P;
}

const KNOWN = { harbour: "cargo", cruise: "cruise", fishery: "trawler", marina: "yacht", ferry: "ferry" }, STAY = { cargo: 24, cruise: 40, trawler: 7, yacht: 9 };

function dockWork(d, dt) {
  const k = KNOWN[d.b.s], c = KIND[k].c;
  if (k === "ferry") return;
  if (k === "trawler" || k === "yacht") {
    // boats that belong here go out and come back
    if (fleet.filter((s) => s.home === d).length < (k === "yacht" ? 3 : 2) && (d.wait -= dt) < 0 && d.b.pw !== 0) {
      const P = outing(d.at.i, c, 130, k === "yacht" ? 380 : 480);
      if (!P) return void (d.wait = 2);
      launch(k, outbound(d.at, P, c, Math.random() < 0.5 ? 1 : -1), { home: d, mode: "out", stops: 1, back: P, grow: 1 });
      d.wait = rnd(6, 18);
    }
    return;
  }
  if (!d.ship && (d.wait -= dt) < 0 && d.b.pw && !d.b.prob) {
    const way = seaCourse(d.at, c);
    if (way.length < 2) return void (d.wait = 20);
    const o = inbound(d.at, way.slice().reverse(), c);
    d.ship = launch(k, o.P, { dock: d, mode: "in", stops: 1, grow: 1, side: o.k, way });
    d.wait = rnd(10, 35);
  }
}

function crew(s, dt) {
  if (s.mode === "in" && s.done) {
    s.mode = "dock";
    s.t = STAY[s.k] * rnd(0.8, 1.3);
  } else if (s.mode === "dock") {
    const o = s.dock.at, to = Math.atan2(o.hx * s.side, o.hy * s.side);
    s.h += turnTo(s.h, to) * Math.min(1, dt * 1.5);
    s.now = 0;
    s.x = lerp(s.x, o.x, Math.min(1, dt));
    s.y = lerp(s.y, o.y, Math.min(1, dt));
    s.off = 0;
    if ((s.t -= dt) < 0 && !crates.some((c) => c.s === s)) {
      s.mode = "away";
      s.stops = 0;
      steer(s, outbound(o, s.way, s.c, s.side));
    }
  } else if (s.mode === "away" && s.done) {
    s.fade = (s.fade || 0) + dt * 0.5;
    if (s.fade >= 1) sink(s);
  } else if (s.mode === "out" && s.done) {
    s.mode = "fish";
    s.t = s.k === "yacht" ? rnd(2, 6) : rnd(12, 22);
    s.a = s.h;
  } else if (s.mode === "fish") {
    // nets out, round in a slow circle
    s.now = lerp(s.now, s.k === "yacht" ? 0.1 : 0.28, dt);
    s.h += dt * 0.35;
    s.x += Math.sin(s.h) * s.now * dt;
    s.y += Math.cos(s.h) * s.now * dt;
    if ((s.t -= dt) < 0) {
      s.mode = "home";
      const o = inbound(s.home.at, s.back.slice().reverse(), s.c);
      o.P[0] = { x: s.x, y: s.y };
      s.side = o.k;
      steer(s, o.P);
    }
  } else if (s.mode === "home" && s.done) {
    s.fade = (s.fade || 0) + dt * (s.size > 0.5 ? 0.12 : 1);
    if (s.fade >= 1) sink(s);
  } else if (s.mode === "go" && s.done) {
    s.mode = "wait";
    s.t = rnd(4, 7);
  } else if (s.mode === "wait" && (s.t -= dt) < 0) {
    s.mode = "go";
    s.leg ^= 1;
    const a = berthOf(s.leg ? s.line.b : s.line.a).at, b = berthOf(s.leg ? s.line.a : s.line.b).at, P = s.leg ? s.from.slice().reverse() : s.from;
    if (!a || !b) return sink(s);
    steer(s, [{ x: a.x, y: a.y }, ...P.slice(1, -1), { x: b.x, y: b.y }]);
  } else if (s.free && s.done) {
    const P = outing(cell(s.x, s.y), 1, 100, 420);
    if (P) {
      P[0] = { x: s.x, y: s.y };
      steer(s, P);
    } else if (!spare) sink(s);
  }
}

// boxes swinging between ship and quay under the cranes
function cargo(dt) {
  for (const q of cranes) {
    const s = q.d.ship, o = q.d.at, busy = s?.mode === "dock" && s.t > 1;
    q.x += clamp((busy ? q.to : q.e0) - q.x, -dt * 0.25, dt * 0.25);
    if (busy && Math.abs(q.to - q.x) < 0.02 && !q.crate) {
      if (q.n-- <= 0) {
        q.to = clamp(q.e0 + rnd(-0.7, 0.7), -o.half + 0.3, o.half - 0.3);
        q.n = 3;
      } else {
        const c = { q, s, t: 0, out: Math.random() < 0.5 };
        pool("crate").add(c);
        pool("crate").data(c.slot, ...pick(BOX), 0.5);
        q.crate = c;
        crates.push(c);
      }
    }
    const u = o.t - 0.34, X = o.x - o.nx * (SHIP[3].beam + 0.07) + o.nx * (u - o.t) + o.hx * q.x, Y = o.y - o.ny * (SHIP[3].beam + 0.07) + o.ny * (u - o.t) + o.hy * q.x;
    pool("qcrane").put(q.slot, X - HALF, q.h, Y - HALF, Math.atan2(o.nx, o.ny));
    const c = q.crate;
    if (c) {
      c.t += dt / 4.2;
      const t = c.out ? 1 - c.t : c.t, e = clamp((t - 0.25) / 0.5, 0, 1), r = e * e * (3 - 2 * e), up = Math.min(1, Math.min(t, 1 - t) * 4), f = lerp(0.78, -0.34, r), lo = lerp(0.42, q.h, r);
      pool("crate").put(c.slot, X + o.nx * f - HALF, lerp(lo, q.h + 0.82, up * up * (3 - 2 * up)), Y + o.ny * f - HALF, Math.atan2(o.hx, o.hy));
      if (c.t >= 1) {
        pool("crate").remove(c.slot);
        crates.splice(crates.indexOf(c), 1);
        q.crate = null;
      }
    }
  }
}

// ---- quays and jetties: from the back of the lot out to deep water ----
function build(B) {
  const k = B.map((b) => [b.id, b.h, b.s, berthOf(b).at.t.toFixed(2)].join(":")).join();
  if (k === quaysK) return;
  quaysK = k;
  for (const c of crates) pool("crate").remove(c.slot);
  for (const c of cranes) pool("qcrane").remove(c.slot);
  for (const c of moored) pool(c.k).remove(c.slot);
  crates = [];
  cranes = [];
  moored = [];
  const P = [], Nn = [], C = [];
  const quad = (a, b, c, d, n, col) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ok = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0;
    for (const p of ok ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
      P.push(p[0] - HALF, p[1], p[2] - HALF);
      Nn.push(...n);
      C.push(...col);
    }
  };
  for (const b of B) {
    const o = berthOf(b).at, e0 = { x: o.x - o.nx * (o.t + SHIP[S_DOCK[b.s]].beam + 0.07), y: o.y - o.ny * (o.t + SHIP[S_DOCK[b.s]].beam + 0.07) };
    // a box in the lot's own directions: e along the water, t out from the lot
    const box = (a, c, t0, t1, y0, y1, top, wall = top) => {
      const q = (e, t, y) => [e0.x + o.hx * e + o.nx * t, y, e0.y + o.hy * e + o.ny * t];
      quad(q(a, t0, y1), q(c, t0, y1), q(c, t1, y1), q(a, t1, y1), [0, 1, 0], top);
      quad(q(a, t1, y0), q(c, t1, y0), q(c, t1, y1), q(a, t1, y1), [o.nx, 0, o.ny], wall);
      quad(q(a, t0, y0), q(a, t1, y0), q(a, t1, y1), q(a, t0, y1), [-o.hx, 0, -o.hy], wall);
      quad(q(c, t0, y0), q(c, t1, y0), q(c, t1, y1), q(c, t0, y1), [o.hx, 0, o.hy], wall);
    };
    const X = (e, t) => [e0.x + o.hx * e + o.nx * t, e0.y + o.hy * e + o.ny * t], wall = quay(...X(0, 0.4)), h = Math.max(b.h, 0.24, (wall ?? 0) + 0.05), w = o.half, CON = [0.55, 0.54, 0.5], PALE = [0.66, 0.65, 0.6], WOOD = [0.4, 0.29, 0.19], DARK = [0.09, 0.09, 0.1], YEL = [0.8, 0.58, 0.08];
    if (b.s === "harbour" || b.s === "cruise") {
      box(-w + 0.02, w - 0.02, -0.05, o.t, -1.3, h, CON, [0.42, 0.41, 0.38]);
      box(-w + 0.02, w - 0.02, o.t - 0.1, o.t + 0.01, h, h + 0.035, YEL);
      for (let e = -w + 0.3; e < w; e += 0.62) {
        box(e - 0.04, e + 0.04, o.t, o.t + 0.05, -0.1, h - 0.06, DARK);
        box(e + 0.28, e + 0.33, o.t - 0.22, o.t - 0.17, h, h + 0.07, DARK);
      }
      if (b.s === "harbour") for (const r of [0.2, 0.55]) box(-w + 0.05, w - 0.05, o.t - r - 0.012, o.t - r + 0.012, h, h + 0.012, [0.3, 0.29, 0.28]);
      else {
        // a covered walk to the ship
        box(-0.22, 0.22, -0.1, o.t - 0.12, h + 0.3, h + 0.34, [0.85, 0.87, 0.88]);
        for (const e of [-0.2, 0.2]) box(e - 0.012, e + 0.012, 0, o.t - 0.14, h, h + 0.3, [0.45, 0.62, 0.68]);
        box(-0.16, 0.16, o.t - 0.12, o.t + 0.16, h + 0.24, h + 0.42, [0.75, 0.78, 0.8]);
      }
      if (b.s === "harbour") for (const e of [-w * 0.46, w * 0.46]) {
        const q = { d: docks.get(b.id), x: e, e0: e, to: e, n: 2, h };
        pool("qcrane").add(q);
        pool("qcrane").data(q.slot, 1, 1, 1, 0.4);
        cranes.push(q);
      }
    } else {
      const g = b.s === "ferry" ? 0.42 : b.s === "marina" ? 0.2 : w * 0.8, deck = [], m = Math.max(2, Math.ceil(o.t / 0.4));
      // from the lot down to a landing at the height of a boat's deck, but never into the ground
      for (let i = 0; i <= m; i++) {
        const t = -0.06 + (o.t + 0.06) * i / m, ground = Math.max(...[-g, 0, g].map((e) => land(...X(e, t))), ...[-g, 0, g].map((e) => quay(...X(e, t)) ?? -9));
        deck.push([t, Math.max(lerp(h, 0.27, clamp((t - 0.1) / Math.max(0.4, o.t - 0.5), 0, 1)), ground + 0.06)]);
      }
      const y = deck[m][1], top = b.s === "fishery" ? PALE : WOOD, rim = b.s === "fishery" ? CON : WOOD;
      for (let i = 1; i <= m; i++) {
        const [t0, y0] = deck[i - 1], [t1, y1] = deck[i], q = (e, t, v) => [e0.x + o.hx * e + o.nx * t, v, e0.y + o.hy * e + o.ny * t];
        quad(q(-g, t0, y0), q(g, t0, y0), q(g, t1, y1), q(-g, t1, y1), [0, 1, 0], top);
        for (const z of [-1, 1]) quad(q(z * g, t0, y0 - 0.06), q(z * g, t1, y1 - 0.06), q(z * g, t1, y1), q(z * g, t0, y0), [o.hx * z, 0, o.hy * z], rim);
        if (i === m) quad(q(-g, t1, y1 - 0.06), q(g, t1, y1 - 0.06), q(g, t1, y1), q(-g, t1, y1), [o.nx, 0, o.ny], rim);
        if (i % 2) for (const e of [-g + 0.05, g - 0.05]) box(e - 0.03, e + 0.03, t1 - 0.03, t1 + 0.03, -1.2, y1 - 0.04, WOOD);
      }
      for (const e of [-g + 0.05, g - 0.05]) box(e - 0.035, e + 0.035, o.t - 0.05, o.t + 0.02, -1.2, y + 0.12, [0.25, 0.19, 0.13]);
      if (b.s === "marina") {
        // a floating walkway with boats on both sides, as far as there is water for them
        for (const z of [-1, 1]) {
          let e = 0.2;
          const free = (a) => {
            const [x1, y1] = X(z * a, o.t + 0.1), [x2, y2] = X(z * a, o.t + 0.9);
            return fitsAt(cell(x1, y1), 1, true) && fitsAt(cell(x2, y2), 1, true);
          };
          while (e < w + 1.6 && free(e + 0.45)) {
            e += 0.45;
            const c = { k: e * 7 % 3 < 1.6 ? "yacht" : "boat", z: X(z * (e - 0.2), o.t + 0.36), h: Math.atan2(-o.nx, -o.ny) };
            pool(c.k).add(c);
            pool(c.k).data(c.slot, 1, 1, 1, Math.random());
            moored.push(c);
            box(Math.min(z * e - 0.02, z * e + 0.02), Math.max(z * e - 0.02, z * e + 0.02), o.t + 0.06, o.t + 0.6, 0.02, 0.075, WOOD);
          }
          if (e > 0.3) box(z > 0 ? 0 : -e, z > 0 ? e : 0, o.t - 0.08, o.t + 0.06, 0.02, 0.085, WOOD);
        }
      }
    }
  }
  if (quays) {
    R.scene.remove(quays);
    quays.geometry.dispose();
    quays = null;
  }
  if (!P.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  quays = new THREE.Mesh(g, R.rmat[1]);
  quays.castShadow = quays.receiveShadow = true;
  quays.layers.enable(1);
  R.scene.add(quays);
}
const S_DOCK = { harbour: 3, cruise: 3, ferry: 2, fishery: 1, marina: 1 };

// dt: seconds of play, 0 while paused; emit: the particle maker in agents.js
export function ships(dt, real, emit) {
  clock += real;
  spare = 0;
  if ((look -= real) < 0) {
    look = 0.7;
    plan();
  }
  if (dt) {
    for (const d of docks.values()) dockWork(d, dt);
    for (const s of [...fleet]) {
      if (s.mode !== "dock" && s.mode !== "wait" && s.mode !== "fish" && !s.done) s.done = sail(s, dt);
      crew(s, dt);
      if (s.now > 0.22 && Math.random() < dt * (s.c > 2 ? 14 : 5)) {
        const l = SHIP[s.c].len * 0.9, e = rnd(-1, 1) * SHIP[s.c].beam;
        emit(s.x - HALF - Math.sin(s.h) * l + Math.cos(s.h) * e, 0.02, s.y - HALF - Math.cos(s.h) * l - Math.sin(s.h) * e, { vy: 0, s: s.c > 2 ? 0.12 : 0.05, g: s.c > 2 ? 0.16 : 0.07, l: s.c > 2 ? 4 : 2, c: 0.95, a: 0.2 });
      }
      if (s.c > 2 && Math.random() < dt * (s.mode === "dock" ? 0.6 : 2)) emit(s.x - HALF - Math.sin(s.h) * 1.75, 1.05, s.y - HALF - Math.cos(s.h) * 1.75, { vy: 0.18, s: 0.07, g: 0.14, l: 4, c: 0.45, a: 0.22 });
    }
    cargo(dt);
  }
  for (const s of fleet) put(s, dt);
  for (const c of moored) {
    const T = clock + c.slot * 2.1;
    pool(c.k).putQ(c.slot, c.z[0] - HALF, 0.02 + Math.sin(T) * 0.008, c.z[1] - HALF, c.h, Math.sin(T * 0.9) * 0.02, Math.cos(T) * 0.03, 0.92);
  }
}
export const shipList = () => fleet;
