// Brightwater: trains.js
// Passenger trains on the page. Stations joined by track make a line; trains run along it from station to station
// and back, wait until the track to the next station is clear, and close the level crossings they pass. Only for
// show: what stations do for the city is worked out in sim.js (railed() in rail.js).
import { HALF, clamp, lerp } from "./util.js";
import { R } from "./render.js";
import { C2 } from "./city.js";
import { S } from "./catalog.js";
import { ROADS, trackOff } from "./roadinfo.js";
import { net, pointAt } from "./net.js";
import { edgeOf, rails, stationTrack } from "./rail.js";
import { model } from "./models.js";
import { Pool } from "./pool.js";

const CAR = 0.95, GAP = 0.05, STEP = 0.25, PI = Math.PI;
let trains = [], gates = [], key = "", look = 0, clock = 0;
const pools = {}, held = new Map();
const pool = (k) => pools[k] ||= new Pool(R.scene, model("V_" + k).geo, R.city, 8, true);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const armAt = (s, end) => net.rn.get(end ? s.b : s.a).arms.find((a) => a.s === s && a.end === end);
// ways on from a node for a train that came in along arm p: only those that carry on fairly straight
const onward = (n, p) => n.arms.filter((q) => q !== p && Math.abs(turn(p.ang + PI, q.ang)) < 0.6);

export function clearTrains() {
  for (const k in pools) pools[k].clear();
  trains = [];
  gates = [];
  held.clear();
  key = "";
}

// the shortest way along the track from a to b ({ s, d }), as a list of { s, a, b }: along s from a to b
function route(A, B) {
  if (A.s === B.s) return [{ s: A.s, a: A.d, b: B.d }];
  const dist = new Map(), prev = new Map(), open = [];
  let best = null, bd = 1e9;
  const push = (n, arm, d, from) => {
    const k = n.id + ":" + arm.s.id + ":" + arm.end;
    if (d >= (dist.get(k) ?? 1e9)) return;
    dist.set(k, d);
    prev.set(k, from);
    open.push({ d, n, arm, k });
  };
  push(net.rn.get(A.s.b), armAt(A.s, 1), A.s.g.L - A.d, { t: { s: A.s, a: A.d, b: A.s.g.L } });
  push(net.rn.get(A.s.a), armAt(A.s, 0), A.d, { t: { s: A.s, a: A.d, b: 0 } });
  while (open.length) {
    let m = 0;
    for (let i = 1; i < open.length; i++) if (open[i].d < open[m].d) m = i;
    const { d, n, arm, k } = open.splice(m, 1)[0];
    if (d > bd || d > (dist.get(k) ?? 1e9)) continue;
    for (const q of onward(n, arm)) {
      const s = q.s, from = q.end ? s.g.L : 0, to = q.end ? 0 : s.g.L;
      if (s === B.s) {
        const e = d + Math.abs(B.d - from);
        if (e < bd) {
          bd = e;
          best = { k, t: { s, a: from, b: B.d } };
        }
        continue;
      }
      push(net.rn.get(q.end ? s.a : s.b), armAt(s, q.end ? 0 : 1), d + s.g.L, { k, t: { s, a: from, b: to } });
    }
  }
  if (!best) return null;
  const out = [best.t];
  for (let p = prev.get(best.k); p; p = p.k ? prev.get(p.k) : null) {
    out.unshift(p.t);
    if (!p.k) break;
  }
  return out;
}

// carries on from distance d along s (way: +1 towards b) for up to len, the straightest way at each node
function beyond(s, d, way, len) {
  const out = [];
  let left = len;
  for (let k = 0; k < 20 && left > 1e-3; k++) {
    const end = way > 0 ? s.g.L : 0, run = Math.min(left, Math.abs(end - d));
    out.push({ s, a: d, b: d + way * run });
    left -= run;
    if (left <= 1e-3) break;
    const n = net.rn.get(way > 0 ? s.b : s.a), p = armAt(s, way > 0 ? 1 : 0), Q = onward(n, p);
    if (!Q.length) break;
    const q = Q.reduce((x, y) => Math.abs(turn(p.ang + PI, x.ang)) < Math.abs(turn(p.ang + PI, y.ang)) ? x : y);
    s = q.s;
    way = q.end ? -1 : 1;
    d = q.end ? s.g.L : 0;
  }
  return out;
}
const flip = (P) => P.slice().reverse().map((t) => ({ s: t.s, a: t.b, b: t.a }));

// points along a run of track, on the right-hand track of a double line; and where it crosses roads
function sample(T) {
  const P = [], X = [];
  let at = 0;
  for (const t of T) {
    const L = Math.abs(t.b - t.a), n = Math.max(1, Math.ceil(L / STEP)), way = Math.sign(t.b - t.a) || 1, R2 = ROADS[t.s.t], off = R2.tracks > 1 ? trackOff(R2)[1] * way : 0;
    for (let i = P.length ? 1 : 0; i <= n; i++) {
      const p = pointAt(t.s, t.a + (t.b - t.a) * i / n);
      P.push({ x: p.x - p.ty * off, y: p.y + p.tx * off, h: p.h, at: at + L * i / n });
    }
    for (const x of t.s.xs || []) if ((x.d - t.a) * way >= 0 && (x.d - t.a) * way <= L) X.push({ x, at: at + Math.abs(x.d - t.a) });
    at += L;
  }
  return { P, X, L: at };
}

// point at distance d along a sampled run
const tmp = { x: 0, y: 0, h: 0 };
function at(P, d) {
  let lo = 0, hi = P.length - 1;
  if (d <= P[0].at) return Object.assign(tmp, P[0]);
  if (d >= P[hi].at) return Object.assign(tmp, P[hi]);
  while (hi - lo > 1) {
    const m = lo + hi >> 1;
    if (P[m].at < d) lo = m;
    else hi = m;
  }
  const a = P[lo], b = P[hi], f = (d - a.at) / (b.at - a.at || 1);
  tmp.x = lerp(a.x, b.x, f);
  tmp.y = lerp(a.y, b.y, f);
  tmp.h = lerp(a.h, b.h, f);
  return tmp;
}

// The lines: stations (kind 1) or freight terminals (2) joined by track, and the edge of the map where a track runs
// out into the region, in the order a train calls at them
function lines(kind) {
  const st = [...C2.b.values()].filter((b) => b.s && S[b.s].stop === kind).map((b) => ({ b, q: stationTrack(b.x, b.y, b.w, b.d, b.rot, b.o) })).filter((o) => o.q);
  for (const n of net.rn.values()) if (edgeOf(n)) {
    const a = n.arms[0];
    st.push({ edge: 1, q: { s: a.s, d: a.end ? Math.max(0, a.s.g.L - 0.3) : Math.min(0.3, a.s.g.L) } });
  }
  const out = [], used = new Set();
  for (const o of st) {
    if (used.has(o)) continue;
    const grp = [o];
    used.add(o);
    for (const p of st) if (!used.has(p) && route(o.q, p.q)) {
      grp.push(p);
      used.add(p);
    }
    if (grp.length < 2 || grp.every((p) => p.edge)) continue;
    // from one end of the line to the other, nearest next
    const far = (a) => grp.reduce((m, p) => {
      const r = route(a.q, p.q), l = r ? r.reduce((s, t) => s + Math.abs(t.b - t.a), 0) : 0;
      return l > m[1] ? [p, l] : m;
    }, [a, -1])[0];
    const order = [far(grp[0])], left = new Set(grp.filter((p) => p !== order[0]));
    while (left.size) {
      const a = order.at(-1);
      let best = null, bl = 1e9;
      for (const p of left) {
        const r = route(a.q, p.q), l = r ? r.reduce((s, t) => s + Math.abs(t.b - t.a), 0) : 1e9;
        if (l < bl) {
          bl = l;
          best = p;
        }
      }
      if (!best || bl > 1e8) break;
      order.push(best);
      left.delete(best);
    }
    if (order.length > 1) out.push(order);
  }
  return out;
}

// a journey from station a to station b, standing centred at a at the start and at b at the end
function leg(a, b, len) {
  const T = route(a.q, b.q);
  if (!T) return null;
  const f = T[0], l = T.at(-1), w0 = Math.sign(f.b - f.a) || 1, w1 = Math.sign(l.b - l.a) || 1;
  const back = flip(beyond(f.s, f.a, -w0, len / 2 + 0.6)), ahead = beyond(l.s, l.b, w1, len / 2 + 0.6);
  const run = sample([...back, ...T, ...ahead]), pre = back.reduce((s, t) => s + Math.abs(t.b - t.a), 0), main = T.reduce((s, t) => s + Math.abs(t.b - t.a), 0);
  // where the head of the train is at each end, kept on the track
  run.u0 = Math.min(run.L, pre + Math.min(len / 2, main));
  run.u1 = Math.max(run.u0, Math.min(run.L - 0.15, pre + main + len / 2));
  run.segs = T.map((t) => t.s.id + (ROADS[t.s.t].tracks > 1 ? ":" + Math.sign(t.b - t.a) : ""));
  return run;
}

function plan() {
  const k = net.ver + "|" + [...C2.b.values()].filter((b) => b.s && S[b.s].stop).map((b) => b.id).join();
  if (k === key) return;
  key = k;
  for (const t of trains) free(t);
  for (const kk in pools) pools[kk].clear();
  trains = [];
  for (const kind of [1, 2]) for (const order of lines(kind)) {
    const cars = kind > 1 ? 5 : order.length > 3 ? 4 : 3, len = cars * CAR + (cars - 1) * GAP, legs = [];
    for (let i = 0; i + 1 < order.length; i++) {
      const go = leg(order[i], order[i + 1], len), back = leg(order[i + 1], order[i], len);
      if (go && back) legs.push([go, back]);
    }
    if (!legs.length) continue;
    const L = legs.reduce((s, l) => s + l[0].L, 0), single = legs.some((l) => l[0].segs.some((q) => !q.includes(":"))), n = single ? 1 : clamp(Math.round(L / 40), 1, 3);
    for (let j = 0; j < n; j++) {
      // an engine at each end, so it can run back the way it came
      const t = { legs, i: Math.floor(j * legs.length / n), dir: j % 2 ? -1 : 1, cars, len, v: 0, wait: 2 + j * 4, kinds: Array.from({ length: cars }, (_, c) => c === 0 || c === cars - 1 && kind < 2 ? "loco" : kind > 1 ? "wagon" : "coach") };
      t.u = run(t).u0;
      trains.push(t);
    }
  }
  for (const kk in pools) pools[kk].clear();
  for (const t of trains) t.slots = t.kinds.map((k2) => pool(k2).add(null));
  gatesFor();
}
const run = (t) => t.legs[t.i][t.dir > 0 ? 0 : 1];

function free(t) {
  for (const [k, o] of held) if (o === t) held.delete(k);
}
function take(t) {
  const r = run(t);
  if (r.segs.some((k) => held.has(k) && held.get(k) !== t)) return false;
  for (const k of r.segs) held.set(k, t);
  return true;
}

// level crossings: posts and arms on both sides of the track
function gatesFor() {
  gates = [];
  for (const k of ["gatepost", "gatearm"]) pools[k]?.clear();
  const seen = new Set();
  for (const s of rails) for (const x of s.xs || []) {
    if (seen.has(x)) continue;
    seen.add(x);
    const r = x.road, T = ROADS[r.t], p = pointAt(r, x.sd);
    for (const k of [-1, 1]) {
      // before the crossing, on the right of traffic coming that way
      const fx = -k * p.tx, fy = -k * p.ty, side = T.hw + 0.07, back = x.tw + 0.18, gx = x.x + fx * back - fy * side, gy = x.y + fy * back + fx * side;
      gates.push({ x, k: xkey(x), gx, gy, h: p.h, ry: Math.atan2(fy, -fx), post: pool("gatepost").add(null), arm: pool("gatearm").add(null), len: T.hw * 2 / 0.5, lv: 0 });
    }
  }
}

const xkey = (x) => x.rail.id + ":" + x.road.id + ":" + Math.round(x.d * 10);
let live = new Map();
export function trainList() {
  return trains;
}

export function runTrains(dt, real) {
  clock += real;
  if ((look -= real) < 0) {
    look = 0.8;
    plan();
  }
  const shut = new Set();
  live = new Map(rails.flatMap((s) => (s.xs || []).map((x) => [xkey(x), x])));
  for (const t of trains) {
    let r = run(t);
    if (t.wait > 0) {
      t.wait -= dt;
      t.v = 0;
      if (t.wait <= 0 && !take(t)) t.wait = 0.5; // the track ahead is held: wait a little longer
    } else {
      const left = r.u1 - t.u, top = 0.95 + (ROADS[rails[0]?.t]?.tracks > 1 ? 0.4 : 0);
      const want = Math.min(top, Math.sqrt(0.02 + 1.1 * Math.max(0, left)));
      t.v = t.v < want ? Math.min(want, t.v + dt * 0.35) : want;
      t.u += t.v * dt;
      if (t.u >= r.u1 - 0.01) {
        // arrived: let go of the track behind, turn round at the end of the line
        free(t);
        const n = t.legs.length;
        if (t.dir > 0 && t.i === n - 1 || t.dir < 0 && t.i === 0) t.dir = -t.dir;
        else t.i += t.dir;
        r = run(t);
        t.u = r.u0;
        t.wait = 4 + Math.random() * 2;
      }
    }
    // the crossings ahead of the engine, and those still under the train
    for (const c of r.X) if (c.at > t.u - t.len - 0.3 && c.at < t.u + (t.wait > 0 ? 0.6 : 3.2)) shut.add(xkey(c.x));
    draw(t, r);
  }
  // by name: the network may have been worked out again since the run was planned
  for (const s of rails) for (const x of s.xs || []) x.shut = shut.has(xkey(x)) ? 1 : 0;
  for (const g of gates) {
    g.x = live.get(g.k) || g.x;
    g.lv = clamp(g.lv + (g.x.shut ? 1 : -1) * dt * 0.8, 0, 1);
    pool("gatepost").put(g.post, g.gx - HALF, g.h, g.gy - HALF, g.ry);
    pool("gatearm").putQ(g.arm, g.gx - HALF, g.h + 0.19, g.gy - HALF, g.ry, 0, lerp(1.45, 0, g.lv), 1);
  }
}

function draw(t, r) {
  for (let c = 0; c < t.cars; c++) {
    const mid = t.u - CAR / 2 - c * (CAR + GAP), f = { ...at(r.P, mid + CAR * 0.42) }, b = at(r.P, mid - CAR * 0.42);
    const x = (f.x + b.x) / 2, y = (f.y + b.y) / 2, h = (f.h + b.h) / 2, back = c && c === t.cars - 1 && t.kinds[c] === "loco", yaw = Math.atan2(f.x - b.x, f.y - b.y) + (back ? PI : 0), pitch = -Math.atan2(f.h - b.h, CAR * 0.84) * (back ? -1 : 1);
    pool(t.kinds[c]).putQ(t.slots[c], x - HALF, h + 0.075, y - HALF, yaw, pitch, 0, 1);
  }
}
