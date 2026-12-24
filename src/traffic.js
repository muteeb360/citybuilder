// Brightwater: traffic.js
// Cars and people. Every car has a trip from one building (or the way out of the region) to another, keeps to its
// lane, follows the car in front, and obeys lights, signs, roundabouts and crossings. People walk from door to
// door on the pavements and cross at junctions.
import { HALF, clamp, hash2, lerp } from "./util.js";
import { ROADS, laneOff } from "./roadinfo.js";
import { along, gate, high, list, net, pointAt, roadAt, route, slow } from "./net.js";
import { CURB } from "./roads.js";
import { U } from "./mats.js";
import { R } from "./render.js";
import { C2, access, box } from "./city.js";
import { A, CCOL, getPool, horn } from "./agents.js";

const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0];
const KINDS = [["sedan", 34], ["suv", 26], ["van", 8], ["taxi", 6]];
const LEN = { bus: 0.62, truck: 0.54, fire: 0.54, garbage: 0.54 };
const GREEN = 7, AMBER = 1.3, GAP = 0.07;
export const T = { trips: [], fill: true, ver: 0 };

export function noteTrip(a, b, kind) {
  if (T.trips.length < 400) T.trips.push([a, b, kind]);
  else T.trips[Math.random() * 400 | 0] = [a, b, kind];
}
export function clearTraffic() {
  A.cars.length = A.peds.length = T.trips.length = 0;
  T.fill = true;
}

// which way has green: { g: group, amber }
export function phase(n) {
  const p = (n.sgs || 1) * GREEN, t = (U.uTime.value + hash2(n.id, 3) * p) % p, q = t % GREEN;
  return { g: t / GREEN | 0, amber: q > GREEN - AMBER };
}

// ---- geometry of driving ----
const lanesOf = (s, d) => d ? ROADS[s.t].b : ROADS[s.t].f;
const startOf = (l) => l.s.trim[l.d ? 1 : 0], endOf = (l) => l.s.g.L - l.s.trim[l.d ? 0 : 1];
const nodeAfter = (l) => net.n.get(l.d ? l.s.a : l.s.b);

// point at travel distance x, off to the right
const tmp = {};
function spot(l, x, off, o) {
  pointAt(l.s, l.d ? l.s.g.L - x : x, tmp);
  const k = l.d ? -1 : 1;
  o.tx = tmp.tx * k;
  o.ty = tmp.ty * k;
  o.x = tmp.x - o.ty * off;
  o.y = tmp.y + o.tx * off;
  o.h = tmp.h;
  return o;
}

// the curve a car takes through a junction, from one lane to another
function link(n, p, i, q, j) {
  const key = p.s.id + "," + p.d + "," + i + "," + q.s.id + "," + q.d + "," + j, M = n.links ||= new Map();
  let c = M.get(key);
  if (c) return c;
  const a = spot(p, endOf(p), laneOff(ROADS[p.s.t], i), {}), b = spot(q, startOf(q), laneOff(ROADS[q.s.t], j), {}), l = Math.hypot(b.x - a.x, b.y - a.y), cr = a.tx * b.ty - a.ty * b.tx, dt = a.tx * b.tx + a.ty * b.ty, k = l * (dt < -0.6 ? 0.9 : 0.4), m = 10;
  c = { n, p, q, i, j, X: [], Y: [], H: [], S: [0], turn: Math.abs(cr) < 0.4 && dt > 0 ? 0 : cr > 0 ? 1 : -1, hit: new Map() };
  for (let e = 0; e <= m; e++) {
    const t = e / m, s = 1 - t, A0 = s * s * s, A1 = 3 * s * s * t, A2 = 3 * s * t * t, A3 = t * t * t;
    c.X.push(A0 * a.x + A1 * (a.x + a.tx * k) + A2 * (b.x - b.tx * k) + A3 * b.x);
    c.Y.push(A0 * a.y + A1 * (a.y + a.ty * k) + A2 * (b.y - b.ty * k) + A3 * b.y);
    c.H.push(lerp(a.h, b.h, t * t * (3 - 2 * t)));
    if (e) c.S.push(c.S[e - 1] + Math.hypot(c.X[e] - c.X[e - 1], c.Y[e] - c.Y[e - 1]));
  }
  c.L = c.S[m];
  const bend = Math.acos(clamp(dt, -1, 1));
  c.v = bend > 0.15 ? clamp(Math.sqrt(0.95 * c.L / bend), 0.28, 3) : 9;
  M.set(key, c);
  return c;
}

function onLink(c, x, o) {
  let i = 0;
  while (i < 9 && c.S[i + 1] < x) i++;
  const f = clamp((x - c.S[i]) / Math.max(1e-5, c.S[i + 1] - c.S[i]), 0, 1);
  o.x = lerp(c.X[i], c.X[i + 1], f);
  o.y = lerp(c.Y[i], c.Y[i + 1], f);
  o.h = lerp(c.H[i], c.H[i + 1], f);
  // smooth heading: blend the chords either side
  const dir = (k) => [c.X[k + 1] - c.X[k], c.Y[k + 1] - c.Y[k]], a = dir(i), b = dir(clamp(f > 0.5 ? i + 1 : i - 1, 0, 9)), w = Math.abs(f - 0.5);
  o.tx = a[0] * (1 - w) + b[0] * w;
  o.ty = a[1] * (1 - w) + b[1] * w;
  return o;
}

// Where path b gets in the way of path a: how far along b that stretch ends. 0: never.
function meet(a, b) {
  let r = a.hit.get(b);
  if (r === undefined) {
    r = 0;
    // long ways through a merge are looked at in finer steps
    const ka = Math.max(1, Math.ceil(a.L / 1.8)), kb = Math.max(1, Math.ceil(b.L / 1.8)), at = (V, i, k) => {
      const q = Math.min(9, i / k | 0);
      return lerp(V[q], V[q + 1], i / k - q);
    };
    for (let i = 0; i <= 10 * ka; i++) {
      const x = at(a.X, i, ka), y = at(a.Y, i, ka);
      for (let j = 0; j <= 10 * kb; j++) if (Math.hypot(x - at(b.X, j, kb), y - at(b.Y, j, kb)) < 0.135) r = Math.max(r, at(b.S, j, kb) + 0.02);
    }
    a.hit.set(b, r);
  }
  return r;
}

// the lane to be in at the end of a stretch, and the one to turn into
function nextLane(l, q, lane) {
  const n = nodeAfter(l), a = spot(l, endOf(l), 0, {}), b = spot(q, startOf(q), 0, {}), cr = a.tx * b.ty - a.ty * b.tx, dt = a.tx * b.tx + a.ty * b.ty, n1 = lanesOf(l.s, l.d), n2 = lanesOf(q.s, q.d);
  if (n.kind !== "cross") return { from: lane, to: Math.min(lane, n2 - 1) };
  if (l.s.ring && !q.s.ring) return { from: n1 - 1, to: n2 - 1 };
  if (q.s.ring) return { from: lane, to: l.s.ring ? Math.min(lane, n2 - 1) : lane >= n1 - 1 ? n2 - 1 : 0 };
  if (Math.abs(cr) > 0.4 || dt < 0) return cr > 0 ? { from: n1 - 1, to: n2 - 1 } : { from: 0, to: 0 };
  // straight on, or a slip road joining or leaving: the lane that lines up best
  const T1 = ROADS[l.s.t], T2 = ROADS[q.s.t];
  let best = null, bd = 1e9;
  for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) {
    const A1 = laneOff(T1, i), x = a.x - a.ty * A1, y = a.y + a.tx * A1, o = laneOff(T2, j), d = Math.abs(-(b.x - b.ty * o - x) * a.ty + (b.y + b.tx * o - y) * a.tx) + Math.abs(i - lane) * 0.09;
    if (d < bd) {
      bd = d;
      best = { from: i, to: j };
    }
  }
  return best;
}

function plan(c) {
  const l = c.r[c.i], q = c.r[c.i + 1];
  if (!q) {
    c.nx = null;
    c.want = lanesOf(l.s, l.d) - 1;
    return;
  }
  c.nx = nextLane(l, q, c.lane);
  c.want = c.nx.from;
}

// ---- trips ----
// each leg remembers what the road was like, to notice when it has been changed
const leg = (s, d) => ({ s, d, t: s.t, a: s.a, L: s.g.L, k: s.key });
const legs = (codes) => codes.map((c) => leg(list[c >> 1], c & 1));
export function doorOf(b) {
  if (b.rv !== net.ver) {
    b.rv = net.ver;
    b.rt = access(b);
  }
  return b.rt;
}
const wayOut = () => {
  const n = gate(), a = n?.arms[0];
  return a ? { s: a.s, p: a.end ? a.s.g.L : 0, side: 0, out: 1 } : null;
};
const endpoint = (id) => {
  if (!id) return wayOut();
  const b = C2.b.get(id);
  const d = b && b.bt >= 1 ? doorOf(b) : null;
  if (!d) return null;
  // a drive never opens right onto a junction
  const t = d.s.trim, L = d.s.g.L, lo = t[0] + 0.22, up = L - t[1] - 0.22;
  return { ...d, p: lo < up ? clamp(d.p, lo, up) : (t[0] + L - t[1]) / 2 };
};

export function addCar(codes, from, to, kind, extra) {
  const k = extra?.kind || (kind === "truck" ? pick(["truck", "truck", "van", "garbage"]) : Math.random() < 0.035 && C2.pop > 800 ? pick(["bus", "police", "amb"]) : (() => {
    let r = Math.random() * 74;
    for (const [n, w] of KINDS) if ((r -= w) < 0) return n;
    return "sedan";
  })());
  const r = legs(codes), l = r[0], p = getPool(k), c = { r, i: 0, u: l.d ? l.s.g.L - from.p : from.p, v: 0, lane: 0, lat: 0, k, pool: p, s: 0, wait: 0, sq: 0, len: LEN[k] || 0.34, from, to, go: null, j: null, out: from.out ? 1 : 0, in: 0, tl: r[r.length - 1], ...extra };
  c.lane = c.want = lanesOf(l.s, l.d) - 1;
  if (from.out) c.lane = Math.random() * lanesOf(l.s, l.d) | 0;
  c.lat = laneOff(ROADS[l.s.t], c.lane);
  p.add(c);
  p.data(c.slot, ...pick(CCOL), Math.random());
  plan(c);
  A.cars.push(c);
  return c;
}

export function dropCar(c) {
  const q = A.cars.indexOf(c);
  if (q >= 0) kill(q);
}
function kill(q) {
  const c = A.cars[q];
  c.pool.remove(c.slot);
  A.cars.splice(q, 1);
}

// After the roads change: carry on if the route still stands, otherwise find another way from here.
function remap() {
  T.ver = net.ver;
  for (let q = A.cars.length - 1; q >= 0; q--) {
    const c = A.cars[q], r = c.r.slice(c.i).map((l) => ({ ...l, s: net.s.get(l.s.id) }));
    const end = c.toId ? endpoint(c.toId) : c.to?.out ? wayOut() : c.to && net.s.get(c.to.s.id) && { ...c.to, s: net.s.get(c.to.s.id) };
    if (end && r.every((l) => l.s && l.s.t === l.t && l.s.a === l.a && Math.abs(l.s.g.L - l.L) < 0.02) && r[r.length - 1].s === end.s) {
      c.r = r;
      c.i = 0;
      c.to = end;
      c.tl = c.r[c.r.length - 1];
      if (c.j) c.j = { ...c.j, c: link(nodeAfter(c.r[0]), c.r[0], c.j.c.i, c.r[1], c.j.c.j) };
      c.go = c.go && nodeAfter(c.r[0]);
      continue;
    }
    const at = c.x === undefined ? null : roadAt(c.x + HALF, c.z + HALF, c.y, 0.1);
    if (at && end) {
      const o = along(at.seg.g, at.s), d = o.tx * Math.sin(c.h) + o.ty * Math.cos(c.h) < 0 && ROADS[at.seg.t].b ? 1 : 0, w = route({ s: at.seg, p: at.s, side: 0, d }, end, 2);
      if (w) {
        c.r = legs(w);
        c.i = 0;
        c.u = d ? at.seg.g.L - at.s : at.s;
        c.lane = clamp(c.lane, 0, lanesOf(at.seg, d) - 1);
        c.lat = at.d * at.side * (d ? -1 : 1);
        c.j = c.go = null;
        c.in = 0;
        c.to = end;
        c.tl = c.r[c.r.length - 1];
        plan(c);
        continue;
      }
    }
    kill(q);
  }
  for (let q = A.peds.length - 1; q >= 0; q--) {
    const o = A.peds[q];
    if (o.L.some((l) => {
      const s = net.s.get(l.s.id);
      return !s || s.key !== l.k || s.t !== l.t;
    })) dropPed(q);
    else {
      for (const l of o.L) l.s = net.s.get(l.s.id);
      o.x = o.next = null;
    }
  }
}

// ---- cars ----
const lanes = new Map(), keyOf = (s, d, l) => s.i * 8 + d * 4 + l;
const laneList = (s, d, l) => lanes.get(keyOf(s, d, l)) || [];
const inside = new Map(); // cars in each junction

// room behind the last car of a lane, measured from where the lane begins
function roomIn(l, lane) {
  const a = laneList(l.s, l.d, lane), c = a[a.length - 1];
  if (c) return { gap: c.u - c.len / 2 - startOf(l), v: c.v };
  // nobody on the road itself, but maybe somebody just leaving it
  let gap = 99, v = 9;
  for (const o of inside.get(nodeAfter(l)) || []) if (o.j && o.j.c.p.s === l.s && o.j.c.p.d === l.d && o.j.c.i === lane) {
    const g = endOf(l) - startOf(l) + o.j.x - o.len / 2;
    if (g < gap) {
      gap = g;
      v = o.v;
    }
  }
  return { gap, v };
}

function armOf(n, l, end) {
  return n.arms.find((a) => a.s === l.s && a.end === end);
}

function mayEnter(c, n, w, dist) {
  if (c.em) return true;
  const here = inside.get(n) || [], l = c.r[c.i], q = c.r[c.i + 1], my = armOf(n, l, l.d ? 0 : 1), out = armOf(n, q, q.d ? 1 : 0);
  // somebody is on the crossing
  if (my?.ped || out?.ped) return false;
  // keep the junction clear: only go if there is room on the far side
  const r = roomIn(q, w.j);
  let need = c.len + GAP;
  for (const o of here) if (o !== c && o.w?.q.s === q.s && o.w.j === w.j) need += o.len + GAP;
  if (r.gap < need && !(r.v > 0.35 && r.gap > need - 0.3)) return false;
  for (const o of here) if (o !== c && o.w && o.w.i + o.w.p.s.i * 9 !== w.i + w.p.s.i * 9) {
    if (o.w.q.s === w.q.s && o.w.j === w.j) {
      // both want the same lane: take turns like a zip, as long as there is a car's length between
      if (Math.abs(w.L + Math.max(0, dist) - (o.w.L - (o.j ? o.j.x : 0))) < (o.len + c.len) / 2 + 0.16) return false;
      continue;
    }
    const e = meet(w, o.w);
    if (e && n.slips && o.j && o.v > 0.3) {
      // a merge is long: crossing behind or well ahead of somebody is fine
      const their = (e - o.j.x) / o.v, own = (meet(o.w, w) + Math.max(0, dist)) / Math.max(0.6, c.v);
      if (their < -0.35 || Math.abs(their - own) > 1) continue;
      return false;
    }
    if (e && (o.j ? o.j.x : -0.1) - o.len / 2 < e) return false;
  }
  if (c.late) return true;
  const ctl = n.ctl, hurry = c.wait > 14;
  if (ctl === 1) {
    const ph = phase(n);
    if (my && ph.g !== my.sg) return false;
    if (ph.amber && !(c.wait > 2 && w.turn < 0)) return false;
  }
  if (ctl === 4 && l.s.ring) return true;
  const rank = (a) => n.slips ? a?.main ? 1 : 0 : a?.T.cls ?? 0, top = ctl === 2 ? Math.max(...n.arms.map(rank)) : 0, mine = rank(my);
  if (n.slips && ctl === 2 && mine === top && c.wait < 4) {
    // let somebody in who has been waiting at the slip road
    for (const a of n.arms) if (!a.main) for (let d = a.end ? 0 : 1, e = lanesOf(a.s, d) - 1; e >= 0; e--) {
      const o = laneList(a.s, d, e)[0];
      if (o && o.nx && !o.go && o.wait > 4 && o.wait > c.wait + 2 && meet(w, pathOf(o))) return false;
    }
  }
  if (ctl === 2 && mine === top && w.turn >= 0) return true;
  // give way to those who come first
  for (const a of n.arms) {
    if (a === my) continue;
    const d = a.end ? 0 : 1, k = lanesOf(a.s, d);
    if (!k) continue;
    if (ctl === 1 && (a.sg !== my?.sg || w.turn >= 0 && true)) continue;
    if (ctl === 2 && rank(a) < Math.max(mine, top)) continue;
    if (ctl === 4 && !a.s.ring) continue;
    for (let e = 0; e < k; e++) {
      const o = laneList(a.s, d, e)[0];
      if (!o || !o.nx || o.go || n.slips && o.v < 0.06 && o.wait + 2 < c.wait) continue;
      const left = endOf({ s: a.s, d }) - o.u - o.len / 2, t = left / Math.max(0.45, o.v);
      if (ctl === 3) {
        if (o.stop && o.stop < (c.stop || 1e12) && left < 0.4 && meet(w, pathOf(o))) return false;
        continue;
      }
      if (ctl === 1 && pathOf(o).turn < 0) continue;
      if (t < (ctl === 4 ? 0.95 : 1.5) * (hurry ? 0.4 : 1) && meet(w, pathOf(o))) return false;
    }
  }
  return true;
}
const pathOf = (c) => link(nodeAfter(c.r[c.i]), c.r[c.i], c.lane, c.r[c.i + 1], c.nx.from === c.lane ? c.nx.to : nextLane(c.r[c.i], c.r[c.i + 1], c.lane).to);

const P = {}, Q = {};
function bendSpeed(s) {
  if (s.vb === undefined) {
    let m = 0;
    const g = s.g;
    if (!g.straight) for (let i = 1; i <= g.m; i++) m = Math.max(m, Math.hypot(g.TX[i] - g.TX[i - 1], g.TY[i] - g.TY[i - 1]) / (g.L / g.m));
    s.vb = m > 0.02 ? Math.sqrt(1.35 / m) : 9;
  }
  return s.vb;
}

// Queues as they are now: cars that crawl or stand make that road slower in the routes other cars pick (s.lv)
const qn = new Map();
function queues(dt) {
  qn.clear();
  for (const c of A.cars) if (!c.j && c.out >= 1 && !c.in && c.v < 0.3) {
    const l = c.r[c.i], k = l.s.i * 2 + l.d;
    qn.set(k, (qn.get(k) || 0) + 1);
  }
  const f = Math.min(1, dt * 0.25);
  for (const s of list) {
    const e = s.lv ||= [0, 0];
    for (const d of [0, 1]) {
      const n = qn.get(s.i * 2 + d) || 0, want = n ? Math.min(6, n * 1.6 / Math.max(1, lanesOf(s, d)) / Math.max(0.5, s.g.L)) : 0;
      e[d] += (want - e[d]) * f;
    }
  }
}

// what is left of a trip, in time
const timeLeft = (r, i, u) => {
  let k = 0;
  for (let j = i; j < r.length; j++) k += (j === i ? Math.max(0, endOf(r[j]) - u) : r[j].s.g.L) * slow(r[j].s, r[j].d, 2) + 0.3;
  return k;
};
function reroute(c) {
  const l = c.r[c.i], end = c.to;
  if (!end?.s || end.s.i === undefined || list[end.s.i] !== end.s) return;
  const w = route({ s: l.s, p: l.d ? l.s.g.L - c.u : c.u, side: 0, d: l.d }, end, 2);
  if (!w || list[w[0] >> 1] !== l.s) return;
  const R = legs(w);
  if (timeLeft(R, 0, c.u) < timeLeft(c.r, c.i, c.u) * 0.85 - 0.3) {
    c.r = R;
    c.i = 0;
    c.tl = R[R.length - 1];
    plan(c);
  }
}

export function cars(dt) {
  if (T.ver !== net.ver) remap();
  spawn(dt);
  lanes.clear();
  inside.clear();
  const put = (n, c) => inside.has(n) ? inside.get(n).push(c) : inside.set(n, [c]);
  for (const c of A.cars) {
    const l = c.r[c.i];
    if (c.in > 0.35 || !c.out || c.em) continue; // still on the drive, or weaving past everyone
    if (c.j) {
      put(c.j.c.n, c);
      continue;
    }
    if (c.go) put(c.go, c);
    const k = keyOf(l.s, l.d, c.lane), a = lanes.get(k);
    a ? a.push(c) : lanes.set(k, [c]);
    // halfway between lanes: in the way in both
    const off = c.lat - laneOff(ROADS[l.s.t], c.lane);
    if (Math.abs(off) > 0.05) {
      const e = c.lane + Math.sign(off), k2 = keyOf(l.s, l.d, e), b = lanes.get(k2);
      if (e >= 0 && e < lanesOf(l.s, l.d)) b ? b.push(c) : lanes.set(k2, [c]);
    }
  }
  for (const [k, a] of lanes) {
    a.sort((p, q) => q.u - p.u);
    for (let i = 0; i < a.length; i++) if (a[i].lane === k % 4) a[i].li = i;
  }
  queues(dt);
  let budget = 8; // new routes worked out this frame
  const night = U.uNight.value > 0.02, ha = A.headGlow.instanceMatrix.array, now = performance.now();
  let hg = 0;
  for (let q = A.cars.length - 1; q >= 0; q--) {
    const c = A.cars[q];
    // stuck or crawling: is there a quicker way from here, now that the queues are known?
    if (!c.j && !c.go && c.out >= 1 && !c.in && c.i < c.r.length - 1 && (c.rr = (c.rr ?? 1 + Math.random() * 3) - dt) < 0) {
      c.rr = 2.5 + Math.random() * 2.5;
      if ((c.v < ROADS[c.r[c.i].s.t].sp * 0.4 || c.wait > 1.5) && budget-- > 0) reroute(c);
    }
    const l = c.r[c.i], TT = ROADS[l.s.t], last = c.i === c.r.length - 1;
    let vmax = (c.j ? Math.min(c.j.c.v, TT.sp * 0.9) : Math.min(TT.sp * 0.9, bendSpeed(l.s))) * (c.em ? 1.4 : 1) * (c.k === "truck" || c.k === "bus" || c.k === "garbage" ? 0.85 : 1), gap = 9;
    const front = c.u + c.len / 2;
    if (c.out < 1 && !c.from.out) {
      // pulling out of a drive
      if (c.out === 0 && !clear(c, l)) {
        c.wait += dt;
        if (c.wait > 25) {
          kill(q);
          continue;
        }
        draw(c, -1);
        continue;
      }
      if (!c.out) {
        const k = keyOf(l.s, l.d, c.lane), a = lanes.get(k);
        a ? a.push(c) : lanes.set(k, [c]);
      }
      c.wait = 0;
      c.out = Math.min(1, c.out + dt * 1.1);
      c.v = 0.25;
      doorway(c, l, c.out);
      draw(c, clamp(c.out * 4, 0.01, 1));
      hg = glow(ha, hg, night, c);
      continue;
    }
    if (c.in) {
      c.in += dt * 1.1;
      if (c.in >= 1) {
        c.job?.(c);
        kill(q);
        continue;
      }
      doorway(c, l, 1 - c.in);
      draw(c, clamp((1 - c.in) * 4, 0.01, 1));
      hg = glow(ha, hg, night, c);
      continue;
    }
    if (c.j) {
      const w = c.j.c, r = roomIn(c.r[c.i + 1], w.j);
      gap = w.L - c.j.x - c.len / 2 + r.gap;
      for (const o of inside.get(w.n) || []) if (o !== c && o.j) {
        if (o.j.c === w || o.j.c.q.s === w.q.s && o.j.c.j === w.j) {
          const a = w.L - c.j.x, b = o.j.c.L - o.j.x;
          if (b < a || b === a && o.slot < c.slot) gap = Math.min(gap, a - b - (c.len + o.len) / 2);
        } else if (o.j.c.p.s === w.p.s && o.j.c.i === w.i && o.j.x > c.j.x && o.j.x < 0.6) gap = Math.min(gap, o.j.x - c.j.x - (c.len + o.len) / 2);
      }
    } else {
      const a = laneList(l.s, l.d, c.lane), end = endOf(l);
      if (c.li > 0) {
        const o = a[c.li - 1];
        gap = o.u - o.len / 2 - front;
      } else if (last) {
        if (c.to?.out) gap = 9;
      } else {
        const n = nodeAfter(l), w = pathOf(c), D = end - front, line = n.kind === "cross" && n.ctl && !(n.ctl === 4 && l.s.ring) ? TT.walk || !TT.zone && n.ctl !== 4 ? 0.15 : 0.1 : 0.02;
        vmax = Math.min(vmax, Math.sqrt(w.v * w.v + 3 * Math.max(0, D)));
        if (n.kind === "cross" && !c.go) {
          const s = D - line;
          if (s < 0.3 + c.v * c.v * 0.35) {
            if (s < 0.08 && c.v < 0.1) c.stop ||= now;
            if (s < -0.22 || mayEnter(c, n, w, s)) {
              c.go = n;
              c.w = w;
              put(n, c);
            } else gap = Math.min(gap, Math.max(0, s));
          } else gap = Math.min(gap, s + 0.4);
        }
        if (c.go || n.kind !== "cross") {
          const r = roomIn(c.r[c.i + 1], w.j);
          gap = Math.min(gap, D + w.L + r.gap);
          for (const o of inside.get(n) || []) if (o !== c && o.j) {
            if (o.j.c.q.s === w.q.s && o.j.c.j === w.j) gap = Math.min(gap, D + o.j.x - o.len / 2 + Math.max(0, w.L - o.j.c.L));
            else if (o.j.c.p.s === l.s && o.j.c.i === c.lane && o.j.x < 0.6) gap = Math.min(gap, D + o.j.x - o.len / 2);
          }
        }
      }
      // stop in time at the end of the trip
      if (last && !c.to?.out) {
        const left = (l.d ? l.s.g.L - c.to.p : c.to.p) - c.u;
        vmax = Math.min(vmax, Math.sqrt(0.05 + 2.4 * Math.max(0, left)));
        if (left < 0.02) {
          c.in = 1e-3;
          continue;
        }
      }
      // a level crossing with its barriers down
      if (l.s.xs) for (const x of l.s.xs) if (x.shut) {
        const X = (l.d ? l.s.g.L - x.sd : x.sd) - x.tw - 0.14;
        if (X - front > -0.12) gap = Math.min(gap, Math.max(0, X - front));
      }
      shift(c, l, gap, dt);
    }
    if (c.em) gap = 9; // sirens on: straight down the middle
    if (c.x !== undefined) for (const o of A.obst) {
      if (!o.live && c.wait > 8) continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      if (dx * dx + dz * dz > 1.4) continue;
      const sh = Math.sin(c.h), ch = Math.cos(c.h), f = dx * sh + dz * ch, la = Math.abs(dx * ch - dz * sh);
      if (f > 0 && la < o.r + 0.075 && Math.abs((o.y ?? c.y) - c.y) < 0.25) {
        const g = f - o.len / 2 - c.len / 2 - 0.04;
        if (g < gap) {
          gap = Math.max(0, g);
          if (o.live && c.wait > 2 && !c.horn) {
            c.horn = 1;
            horn(c);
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
    const g = Math.max(0, gap - GAP);
    vmax = Math.min(vmax, g < 0.012 ? 0 : Math.sqrt(0.004 + 2.6 * g), g * 2.6 + 0.02);
    if (c.late > 0) {
      c.late -= dt;
      vmax = Math.max(vmax, 0.25);
    }
    c.v += clamp(vmax - c.v, -dt * 4.5, dt * (c.k === "truck" || c.k === "bus" ? 0.7 : 1.15));
    c.v = Math.max(0, c.v);
    if (c.v < 0.04) {
      c.wait += dt;
      if (c.wait > 30) {
        // hopelessly stuck: squeeze through, and after a few tries give up the trip
        c.late = 1.5;
        c.wait = 10;
        if (++c.sq > 3) {
          kill(q);
          continue;
        }
      }
    } else if (c.v > 0.15) c.wait = 0;
    c.s = Math.min(1, c.s + dt * 2);
    const go = c.v * dt;
    if (c.j) {
      c.j.x += go;
      if (c.j.x >= c.j.c.L) {
        const w = c.j.c, over = c.j.x - w.L;
        c.j = null;
        c.go = null;
        c.w = null;
        c.stop = 0;
        c.i++;
        c.lane = w.j;
        c.u = startOf(c.r[c.i]) + over;
        c.lat = laneOff(ROADS[c.r[c.i].s.t], w.j);
        plan(c);
      }
    } else {
      c.u += go;
      if (c.u >= endOf(l)) {
        if (last) {
          if (c.to?.out) {
            kill(q);
            continue;
          }
          c.in = 1e-3;
        } else {
          const w = pathOf(c);
          c.res = c.lat - laneOff(TT, c.lane);
          c.j = { c: w, x: c.u - endOf(l) };
          c.w = w;
        }
      }
    }
    if (c.j) {
      onLink(c.j.c, c.j.x, P);
      const e = (c.res || 0) * Math.max(0, 1 - c.j.x / Math.max(0.1, c.j.c.L)), m = Math.hypot(P.tx, P.ty) || 1;
      P.x -= P.ty / m * e;
      P.y += P.tx / m * e;
      P.up = (c.j.c.H[10] - c.j.c.H[0]) / Math.max(0.3, c.j.c.L);
    } else {
      const k = c.r[c.i], goal = laneOff(ROADS[k.s.t], c.lane) * (c.em && ROADS[k.s.t].b ? 0.25 : 1), was = c.lat;
      c.lat += clamp(goal - c.lat, -dt * 0.24, dt * 0.24) * Math.min(1, c.v * 3);
      spot(k, c.u, c.lat, P);
      const yaw = c.v > 0.05 ? (c.lat - was) / Math.max(1e-4, c.v * dt) * 0.8 : 0, tx = P.tx;
      P.tx -= P.ty * yaw;
      P.ty += tx * yaw;
      const D = k.d ? k.s.g.L - c.u : c.u;
      P.up = (high(k.s, D + 0.06) - high(k.s, D - 0.06)) / 0.12 * (k.d ? -1 : 1);
    }
    pose(c, P);
    draw(c, clamp(c.s, 0.01, 1));
    hg = glow(ha, hg, night, c);
  }
  if (night && A.beamAt) {
    const b = A.beamAt;
    hg = lightAt(ha, hg, b.x, b.y, b.z, b.h, 0.34, 0.7, 0.84);
  }
  A.headGlow.count = hg;
  A.headGlow.instanceMatrix.needsUpdate = true;
}

function pose(c, p) {
  c.x = p.x - HALF;
  c.z = p.y - HALF;
  c.y = p.h;
  c.h = Math.atan2(p.tx, p.ty);
  c.pt = -Math.atan(p.up || 0);
}
function draw(c, s) {
  if (s < 0) c.pool.putQ(c.slot, 0, -60, 0, 0, 0, 0, 1e-3);
  else c.pool.putQ(c.slot, c.x, c.y + 6e-3, c.z, c.h, c.pt || 0, 0, s);
}
function lightAt(a, n, x, y, z, h, sx, sz, f) {
  if (n >= 1199) return n;
  const o = n * 16, cs = Math.cos(h), sn = Math.sin(h);
  a.fill(0, o, o + 16);
  a[o] = cs * sx;
  a[o + 2] = -sn * sx;
  a[o + 5] = 1;
  a[o + 8] = sn * sz;
  a[o + 10] = cs * sz;
  a[o + 12] = x + sn * f;
  a[o + 13] = y + 0.012;
  a[o + 14] = z + cs * f;
  a[o + 15] = 1;
  return n + 1;
}
const glow = (a, n, night, c) => night ? lightAt(a, n, c.x, c.y, c.z, c.h, 0.2, 0.36, 0.48) : n;

// is there a gap in the lane to pull out into?
function clear(c, l) {
  for (const o of laneList(l.s, l.d, c.lane)) if (o !== c) {
    const g = o.u - c.u;
    if (g > 0 ? g < (o.len + c.len) / 2 + 0.1 : -g < (o.len + c.len) / 2 + 0.15 + o.v * 0.9) return false;
  }
  return true;
}

// between a building's door and the lane: t 0 at the door, 1 in the lane
function doorway(c, l, t) {
  const e = c.in ? c.to : c.from;
  spot(l, c.u, c.lat, P);
  const s = e.side * (l.d ? -1 : 1), tw = ROADS[l.s.t].tw + 0.1, f = c.in ? 0.35 : -0.35, A0 = spot(l, clamp(c.u + f, 0, l.s.g.L), s * tw, Q), u = t * t * (3 - 2 * t);
  const dx = P.x - A0.x, dy = P.y - A0.y, k = 4 * u * (1 - u) * 0.12 * (c.in ? -1 : 1);
  const X = lerp(A0.x, P.x, u) - P.tx * k, Y = lerp(A0.y, P.y, u) - P.ty * k, w = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.75;
  P.x = X;
  P.y = Y;
  const m = Math.hypot(dx, dy) || 1, g = c.in ? -1 : 1, ax = P.tx * (1 - w) + dx / m * g * w, ay = P.ty * (1 - w) + dy / m * g * w;
  P.tx = ax;
  P.ty = ay;
  P.h += t < 0.4 ? CURB : CURB * Math.max(0, 1 - (t - 0.4) * 5);
  P.up = 0;
  pose(c, P);
}

// change lanes: into the one needed for the next turn, or past someone slow
function shift(c, l, gap, dt) {
  const n = lanesOf(l.s, l.d);
  if (n < 2 || c.go || Math.abs(c.lat - laneOff(ROADS[l.s.t], c.lane)) > 0.03) return;
  const left = endOf(l) - c.u;
  let to = c.lane;
  if (c.want !== c.lane && (left < 5 || Math.random() < dt)) to += Math.sign(c.want - c.lane);
  else if (gap < 0.8 && left > 3.5 && c.v > 0.3 && c.v < ROADS[l.s.t].sp * 0.6 && Math.random() < dt * 1.5) to += Math.random() < 0.5 ? 1 : -1;
  if (to === c.lane || to < 0 || to >= n || left < 0.9 || c.v < 0.15) return;
  for (const o of laneList(l.s, l.d, to)) {
    const g = o.u - c.u, s = (o.len + c.len) / 2 + 0.06;
    if (g > 0 ? g < s : -g < s + Math.max(0, o.v - c.v) * 0.6) return;
  }
  c.lane = to;
  plan(c);
}

// Before the simulation has reported any trips: home to work and back, shopping, lorries in and out.
function guess() {
  const B = [...C2.b.values()].filter((b) => b.bt >= 1 && !b.ab && b.z), homes = B.filter((b) => b.z < 3), works = B.filter((b) => b.z > 2);
  if (!homes.length || !works.length) return;
  for (let i = 0; i < 300; i++) {
    const a = Math.random() < 0.85 ? pick(homes).id : 0, w = pick(works), t = [a, w.id];
    if (Math.random() < 0.5) t.reverse();
    T.trips.push([...t, a ? "car" : w.z === 5 ? "truck" : "car"]);
  }
}

// ---- what you see matches the simulation ----
// The simulation counts every trip in the city (s.ld), but only a few hundred cars can be drawn. So about half of
// them are spent where the camera is: each road in view gets as many cars as its load says, placed already under way
// and sent on to a real destination. Those far from view are taken away again.
let fillT = 0;
function view() {
  if (R.street) return { x: R.cam.position.x + HALF, y: R.cam.position.z + HALF, r: 24 };
  return { x: R.c.x + HALF, y: R.c.z + HALF, r: clamp(R.c.dist * 0.8, 10, 56) };
}
// cars a lane should hold, per tile, at this load (ld / capacity): about one car every three car lengths when full
const dens = (b) => 1.05 * clamp(b, 0, 1.3);
// how many cars may be drawn at once, by graphics setting
const CAP = { low: 720, medium: 900, high: 1100, ultra: 1200 }, carCap = () => CAP[R.quality] || A.maxCars;
function fillView(dt) {
  if ((fillT -= dt) > 0 || !list.length) return;
  fillT = 0.35;
  const V = view(), late = U.uLate.value > 0.5 ? 0.5 : 1, have = new Map();
  // take away view cars that have drifted far from it
  for (let q = A.cars.length - 1; q >= 0; q--) {
    const c = A.cars[q];
    if (c.fill && c.x !== undefined && Math.hypot(c.x + HALF - V.x, c.z + HALF - V.y) > V.r * 1.5 + 6) kill(q);
  }
  for (const c of A.cars) {
    if (c.j || !c.out || c.in > 0.35) continue;
    const l = c.r[c.i], h = have.get(l.s) || have.set(l.s, [0, 0]).get(l.s);
    h[l.d]++;
  }
  const need = [];
  for (const s of list) {
    const T0 = ROADS[s.t];
    if (!T0.cap || s.g.L < 0.8) continue;
    const m = pointAt(s, s.g.L / 2), far = Math.hypot(m.x - V.x, m.y - V.y) - s.g.L / 2;
    if (far > V.r) continue;
    const all = T0.f + T0.b, h = have.get(s) || [0, 0];
    for (const d of [0, 1]) {
      const n = d ? T0.b : T0.f;
      if (!n) continue;
      const usable = Math.max(0, s.g.L - s.trim[0] - s.trim[1] - 0.4), want = dens(s.ld[d] / (T0.cap * n / all)) * n * usable * late;
      const miss = want - h[d];
      if (miss >= 1 || miss > 0 && Math.random() < miss) need.push([s, d, miss, n, usable]);
    }
  }
  if (!need.length) return;
  // the view comes first: cars far out of sight make room for it
  const miss = need.reduce((t, a) => t + a[2], 0);
  for (let q = A.cars.length - 1; q >= 0 && carCap() - A.cars.length < Math.min(miss, 40); q--) {
    const c = A.cars[q];
    if (!c.fill && c.x !== undefined && !c.em && Math.hypot(c.x + HALF - V.x, c.z + HALF - V.y) > V.r * 2 + 10) kill(q);
  }
  const room = carCap() - A.cars.length;
  if (room <= 0) return;
  need.sort((a, b) => b[2] - a[2]);
  let made = 0, tries = 0;
  const most = Math.min(room, 40);
  for (let q = 0; made < most && tries < 90 && need.length; q = (q + 1) % need.length) {
    tries++;
    const it = need[q], [s, d, , n, usable] = it;
    if (it[2] < 0.5) {
      need.splice(q, 1);
      q--;
      continue;
    }
    const lo = s.trim[d ? 1 : 0] + 0.2, u = lo + Math.random() * usable, lane = Math.random() * n | 0;
    // never on top of another car
    if (laneList(s, d, lane).some((o) => Math.abs(o.u - u) < 0.75)) continue;
    const t = T.trips.length ? pick(T.trips) : null, id = t ? t[Math.random() < 0.5 ? 1 : 0] : 0, to = (id && endpoint(id)) || wayOut();
    if (!to) continue;
    const from = { s, p: d ? s.g.L - u : u, side: 0, d, out: 1 }, r = route(from, to, 2);
    if (!r || list[r[0] >> 1] !== s || (r[0] & 1) !== d) continue;
    const c = addCar(r, from, to, t?.[2] === "truck" && Math.random() < 0.5 ? "truck" : "car", { toId: to.out ? undefined : id, fill: 1 });
    c.u = u;
    c.lane = lane;
    c.want = Math.min(c.want, n - 1);
    c.lat = laneOff(ROADS[s.t], lane);
    c.s = 1;
    c.v = ROADS[s.t].sp * 0.5;
    plan(c);
    it[2]--;
    made++;
  }
}

// how many cars, and where they come from
function spawn(dt) {
  fillView(dt);
  // the rest of the cars come from trips across the whole city
  const want = Math.min(carCap() * 0.35, C2.pop / 8 + 5) * (U.uLate.value > 0.5 ? 0.45 : 1);
  if (T.fill && list.length) guess();
  if (!T.trips.length || !list.length) return;
  const n = T.fill ? 700 : A.cars.length < want && Math.random() < dt * 30 ? want - A.cars.length > 60 ? 4 : 1 : 0;
  T.fill = false;
  const full = n > 10;
  for (let q = 0; q < n && A.cars.length < want; q++) {
    const [a, b, k] = pick(T.trips), from = endpoint(a), to = endpoint(b);
    if (!from || !to) continue;
    if (from.out && [0, 1, 2].some((l) => laneList(from.s, 0, l).some((o) => o.u < 0.9))) continue;
    const r = route(from, to, 2);
    if (!r) continue;
    const c = addCar(r, from, to, k, { toId: b });
    if (!full) continue;
    // a city that has just opened already has traffic under way
    c.out = 1;
    c.i = Math.random() * c.r.length | 0;
    const l = c.r[c.i];
    c.lane = Math.random() * lanesOf(l.s, l.d) | 0;
    c.lat = laneOff(ROADS[l.s.t], c.lane);
    const e = c.i === c.r.length - 1 && !to.out ? l.d ? l.s.g.L - to.p : to.p : endOf(l);
    c.u = lerp(startOf(l), e, Math.random() * 0.9);
    c.s = 1;
    plan(c);
    if (A.cars.some((o) => o !== c && o.r[o.i].s === l.s && o.r[o.i].d === l.d && o.lane === c.lane && Math.abs(o.u - c.u) < 0.7)) dropCar(c);
  }
}

// ---- people ----
let nearB = [], nearT = 0;
const walkOff = (t) => (ROADS[t].walk ? (ROADS[t].hw + ROADS[t].tw) / 2 : ROADS[t].tw - 0.04);

function dropPed(q) {
  getPool("ped").remove(A.peds[q].slot);
  A.peds.splice(q, 1);
}

// Walking round a junction from one pavement to another. Returns corner points; those with `arm` are reached by
// crossing that road.
function corners(n, from, sg, to, want) {
  const A0 = n.arms, k = A0.length, i0 = A0.indexOf(from), i1 = A0.indexOf(to), run = (dir) => {
    const out = [];
    let i = i0, s = sg, x = 0;
    for (let e = 0; e < k * 2 + 2; e++) {
      if (i === i1 && (e || i0 !== i1) && (want === 0 || s === want)) return { out, x, s };
      if (s === dir) {
        i = (i + dir + k) % k;
        s = -dir;
        out.push({ i, s });
      } else {
        s = dir;
        x++;
        out.push({ i, s, arm: A0[i] });
      }
    }
    return { out, x: 99, s };
  };
  const a = run(1), b = run(-1);
  return a.x < b.x || a.x === b.x && a.out.length <= b.out.length ? a : b;
}
function cornerAt(a, s) {
  const S = a.s, L = S.g.L, t = Math.min(S.trim[a.end] + 0.06, L / 2), p = pointAt(S, a.end ? L - t : t), k = a.end ? -1 : 1, o = walkOff(S.t) * s;
  return { x: p.x - p.ty * k * o, y: p.y + p.tx * k * o, h: p.h + CURB };
}

function newPed(full) {
  const a = pick(nearB), b = pick(nearB);
  if (!a || a === b) return;
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d > 16 || d < 1.5) return;
  const f = doorOf(a), t = doorOf(b);
  if (!f || !t || f.s === t.s && f.side !== t.side) return;
  const r = route({ ...f, side: 0 }, { ...t, side: 0 }, false, true);
  if (!r) return;
  const o = { L: legs(r), i: 0, f, t, sd: f.side, pts: [], q: 0, v: rnd(0.1, 0.17), ph: Math.random() * 6, o: rnd(-0.035, 0.035), s: 0, ax: 0, az: 0, arm: null };
  const q = box(a), e = { x: lerp(f.x, q.x, 0.15), y: lerp(f.y, q.y, 0.15) };
  o.x1 = e.x;
  o.y1 = e.y;
  o.h1 = a.h;
  if (full) {
    o.i = Math.random() * o.L.length | 0;
    if (o.i) o.sd = Math.random() < 0.5 ? 1 : -1;
    const l = o.L[o.i], p = pointAt(l.s, l.s.g.L * Math.random());
    o.x1 = p.x - p.ty * o.sd * walkOff(l.s.t);
    o.y1 = p.y + p.tx * o.sd * walkOff(l.s.t);
    o.h1 = p.h + CURB;
    const R2 = Math.hypot(o.x1 - HALF - R.c.x, o.y1 - HALF - R.c.z);
    if (full === 1 && R2 < 9) return;
    o.mid = full === 2 ? 1 : 0;
  }
  if (full === 2) o.s = 1;
  walkLeg(o, true);
  const p = getPool("ped");
  p.add(o);
  const c = pick(CCOL);
  p.data(o.slot, c[0] + 0.1, c[1] + 0.08, c[2] + 0.08, Math.random());
  A.peds.push(o);
}

// fills o.pts with the way along the current road and round the next corner
function walkLeg(o, start) {
  const l = o.L[o.i], last = o.i === o.L.length - 1, L = l.s.g.L, off = walkOff(l.s.t) * o.sd, w = o.o * (ROADS[l.s.t].walk ? 1 : 0.4);
  const at = (p) => {
    const e = pointAt(l.s, p), k = off + w;
    return { x: e.x - e.ty * k, y: e.y + e.tx * k, h: e.h + CURB };
  };
  // where along this road we are now
  let from;
  if (start) {
    const g = l.s.g;
    let bd = 1e9;
    for (let i = 0; i <= 24; i++) {
      const p = along(g, L * i / 24), d = Math.hypot(p.x - o.x1, p.y - o.y1);
      if (d < bd) {
        bd = d;
        from = L * i / 24;
      }
    }
    if (o.i === 0 && !o.mid && Math.abs(from - o.f.p) < 0.6) from = o.f.p;
  } else from = l.d ? L - l.s.trim[1] - 0.06 : l.s.trim[0] + 0.06;
  const to = last ? o.t.p : l.d ? l.s.trim[0] + 0.06 : L - l.s.trim[1] - 0.06, n = Math.max(1, Math.ceil(Math.abs(to - from) / (l.s.g.straight ? 2 : 0.5)));
  o.pts = [];
  o.q = 0;
  for (let i = 0; i <= n; i++) o.pts.push(at(clamp(lerp(from, to, i / n), 0, L)));
  if (last) {
    const b = o.t;
    o.pts.push({ x: b.x, y: b.y, h: at(b.p).h, end: 1 });
    return;
  }
  const N2 = nodeAfter(l), q = o.L[o.i + 1], a = N2.arms.find((e) => e.s === l.s && e.end === (l.d ? 0 : 1)), z = N2.arms.find((e) => e.s === q.s && e.end === (q.d ? 1 : 0));
  if (!a || !z) {
    o.pts.push({ ...o.pts[n], end: 1 });
    return;
  }
  const sg = a.end ? -o.sd : o.sd, goal = o.i + 1 === o.L.length - 1 ? z.end ? -o.t.side : o.t.side : 0, r = corners(N2, a, sg, z, goal);
  for (const c of r.out) o.pts.push({ ...cornerAt(N2.arms[c.i], c.s), arm: c.arm, n: N2 });
  o.sd = z.end ? -r.s : r.s;
}

function mayCross(a, n) {
  if (a.ped) return true;
  if (n.ctl === 1) {
    const p = phase(n);
    if (p.g === a.sg || p.amber) return false;
  }
  for (const c of inside.get(n) || []) if (c.w && (c.w.q.s === a.s || c.w.p.s === a.s)) return false;
  if (n.ctl === 1) return true;
  const d = a.end ? 0 : 1;
  for (let e = 0; e < lanesOf(a.s, d); e++) {
    const c = laneList(a.s, d, e)[0];
    if (c && (endOf({ s: a.s, d }) - c.u) / Math.max(0.3, c.v) < 1.1 && c.v > 0.1) return false;
  }
  return true;
}

export function peds(dt) {
  const near = R.c.dist < 46, cx = R.c.x + HALF, cy = R.c.z + HALF;
  if ((nearT -= dt) < 0) {
    nearT = 1;
    nearB = near ? [...C2.b.values()].filter((b) => b.bt >= 1 && !b.ab && Math.abs(b.x - cx) < 26 && Math.abs(b.y - cy) < 26) : [];
  }
  const want = near && nearB.length > 3 ? Math.min(A.maxPeds, C2.pop / 4, nearB.length * 3) * (U.uLate.value > 0.5 ? 0.2 : 1) : 0, few = A.peds.length < want * 0.15;
  for (let k = 0; k < (few ? 60 : 4) && A.peds.length < want; k++) newPed(few ? 2 : A.peds.length < want * 0.7 && k % 2 ? 1 : 0);
  for (const n of crossing) n.ped = 0;
  crossing.length = 0;
  for (const o of A.peds) if (o.arm) {
    o.arm.ped = (o.arm.ped || 0) + 1;
    crossing.push(o.arm);
  }
  const p = getPool("ped");
  for (let q = A.peds.length - 1; q >= 0; q--) {
    const o = A.peds[q];
    if (!near && Math.random() < 0.1 || Math.abs(o.x1 - cx) > 36 || Math.abs(o.y1 - cy) > 36) {
      dropPed(q);
      continue;
    }
    if (!o.pts.length || o.x === null && (o.x = 0, true)) walkLeg(o, true);
    let g = o.pts[o.q], still = false;
    if (g.arm && !o.arm) {
      if (mayCross(g.arm, g.n)) o.arm = g.arm;
      else still = true;
    }
    if (!still && o.s >= 0) {
      const dx = g.x - o.x1, dy = g.y - o.y1, d = Math.hypot(dx, dy), st = o.v * dt * (o.arm ? 1.5 : 1);
      if (d <= st || d < 4e-3) {
        o.x1 = g.x;
        o.y1 = g.y;
        o.h1 = g.h;
        o.arm = null;
        if (g.end) o.s = -1;
        else if (++o.q >= o.pts.length) {
          o.i++;
          walkLeg(o);
        }
      } else {
        o.x1 += dx / d * st;
        o.y1 += dy / d * st;
        o.h1 += (g.h - (g.arm ? Math.min(CURB, CURB) * 0.9 : 0) - o.h1) * Math.min(1, st / d * (g.arm ? 3 : 1));
        o.hd = Math.atan2(dx, dy);
      }
    }
    if (o.s < 0) {
      o.fade = (o.fade ?? 1) - dt * 3;
      if (o.fade <= 0) {
        dropPed(q);
        continue;
      }
    } else o.s = Math.min(1, o.s + dt * 2.5);
    let X = o.x1 - HALF, Z = o.y1 - HALF;
    const me = A.me;
    let sc = 0;
    if (me) {
      const dx = X + o.ax - me.x, dz = Z + o.az - me.z, d = Math.hypot(dx, dz) || 1, rr = me.car ? 0.16 + Math.min(0.22, Math.abs(me.v) * 0.16) : 0.075;
      if (d < rr && Math.abs((me.y ?? o.h1) - o.h1) < 0.2) {
        const k = (rr - d) * Math.min(1, dt * (me.car ? 16 : 7));
        let sx = dx / d, sz = dz / d;
        if (me.car && Math.abs(me.v) > 0.25) {
          const rx = -Math.cos(me.h), rz = Math.sin(me.h), e = dx * rx + dz * rz >= 0 ? 1 : -1;
          sx = rx * e;
          sz = rz * e;
        }
        o.ax += sx * k;
        o.az += sz * k;
        sc = 1;
      } else {
        o.ax *= 1 - dt * 0.8;
        o.az *= 1 - dt * 0.8;
      }
    }
    X += o.ax;
    Z += o.az;
    p.put(o.slot, X, o.h1 + (still ? 0 : Math.abs(Math.sin(U.uTime.value * 9 + o.ph)) * 2e-3), Z, o.hd || 0, clamp(o.s < 0 ? o.fade : o.s, 0.01, 1));
    p.state(o.slot, sc ? 1.6 : still ? 0 : 1, 0, 0, 0);
  }
}
const crossing = [];
