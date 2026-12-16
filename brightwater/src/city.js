// Brightwater: city.js
// City state and the rules for building. This runs on both sides: the page keeps a copy so clicks react at
// once, and the simulation worker keeps the real one (see link.js and worker.js).
import { DX, DY, N, clamp, hash2, idx, inMap } from "./util.js";
import { W, corner, lotHeight, nearWater, owned } from "./world.js";
import { ROADS } from "./roadinfo.js";
import { POLICIES, S, ZONES } from "./catalog.js";

// On the page, hook.cmd sends each edit to the worker and hook.id hands out ids the worker has set aside.
var hook = { cmd: null, id: null };
var tell = (...a) => hook.cmd?.(a);
var F32 = () => new Float32Array(N * N);
var C2 = {};
var ev = {};
var call = (k, ...a) => ev[k] && ev[k](...a);
var FIELDS = ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park", "pol", "noise", "crime", "value", "traffic", "load"];
var f = {};
for (const k of FIELDS) f[k] = F32();
var comp = new Int32Array(N * N);

function reset(o = {}) {
  Object.assign(C2, { name: "New Brightwater", day: 0, money: 7e4, sandbox: false, hard: 1, b: /* @__PURE__ */ new Map(), nid: 1, pop: 0, jobs: 0, workers: 0, employed: 0, happy: 60, lvl: 1, edu: 0, tax: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, loans: [], dem: { R: 60, C: 20, I: 30, O: 0 }, util: { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, hist: [], inc: {}, month: {}, tour: 0, flow: 100, disasters: false, goal: 0, areas: 2, stats: { built: 0, fires: 0, best: 0 }, seed: 1 }, o);
  for (const k of FIELDS) f[k].fill(0);
  acc.fill(0);
  dirty.net = dirty.cov = dirty.lots = true;
  warned = {};
  call("reseed");
}

var warned = {};
var dirty = { net: true, cov: true, lots: true };
var at = (x, y) => inMap(x, y) ? C2.b.get(W.bid[idx(x, y)]) : void 0;
var def = (b) => b.s ? S[b.s] : ZONES[b.z];
var date = (d = C2.day + 90) => ({ y: 1 + Math.floor(d / 360), m: Math.floor(d / 30) % 12, d: d % 30 + 1 });
var afford = (n) => C2.sandbox || C2.money >= n;

function pay(n, why = "Building") {
  if (!C2.sandbox) C2.money -= n;
  C2.month[why] = (C2.month[why] || 0) - n;
  tell("pay", n, why);
}

// money in, outside the monthly budget: goal rewards, refunds, undo
function grant(n) {
  if (C2.sandbox || !n) return;
  C2.money += n;
  tell("grant", n);
}


var earn = (n, why) => {
  if (!C2.sandbox || n > 0) C2.money += n;
  C2.month[why] = (C2.month[why] || 0) + n;
};
var CAPR = { R1: 5, R2: 30, C1: 6, C2: 24, IN: 11, OF: 28 };

function capOf(b) {
  if (b.s) return S[b.s].home || 0;
  const k = ZONES[b.z].k, a = b.w * b.d;
  return Math.round(CAPR[k] * (k === "R1" ? 1 + (a - 1) * 0.5 : a ** 1.04) * (1 + (b.lv - 1) * (k === "R1" ? 0.16 : 0.34)));
}

var tier = (lv) => lv < 3 ? 0 : lv < 5 ? 1 : 2;
var modelId = (b) => b.s ? "S_" + b.s : `${ZONES[b.z].k}_${b.w > b.d && 0 ? 0 : b.fw}x${b.fd}_t${tier(b.lv)}_v${b.v}`;
var fits = (x, y, w, d) => {
  for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
    if (!owned(i, j)) return "You do not own this land yet";
    const k = idx(i, j);
    if (W.water[k]) return "That is water";
    if (!W.build[k]) return "Too steep to build";
    if (W.road[k]) return "A road is in the way";
    if (W.bid[k]) return "Something is already here";
  }
  return "";
};

function frontage(x, y, w, d) {
  let best = -1, bs = 0;
  for (let k = 0; k < 4; k++) {
    let n = 0;
    const L = k % 2 ? d : w;
    for (let i = 0; i < L; i++) {
      const a = k === 0 ? [x + i, y + d] : k === 1 ? [x + w, y + i] : k === 2 ? [x + i, y - 1] : [x - 1, y + i];
      if (inMap(...a)) {
        const r = W.road[idx(...a)];
        if (r && r < 3) n += 1 + r * 0.1;
      }
    }
    if (n / L > bs) {
      bs = n / L;
      best = k;
    }
  }
  return best;
}

function canPlace(s, x, y, rot) {
  const c = S[s], [w, d] = rot % 2 ? [c.d, c.w] : [c.w, c.d];
  const e = fits(x, y, w, d);
  if (e) return e;
  if (c.one && [...C2.b.values()].some((b) => b.s === s)) return "You can only build one";
  if (c.shore && !nearWater(x, y, w, d)) return "Must touch a shore";
  if (frontage(x, y, w, d) < 0) return "Must touch a street or avenue";
  if (!afford(c.cost)) return "Not enough money";
  return "";
}

// a building as a flat list, for messages between the page and the worker
var record = (b) => [b.id, b.s || b.z, b.x, b.y, b.w, b.d, b.fw, b.fd, b.rot, b.lv, b.v, b.pop, b.job, b.hap, b.ab ? 1 : 0, b.bt, b.pw, b.wa, b.prob];
var unrecord = (r) => ({ id: r[0], ...typeof r[1] === "string" ? { s: r[1] } : { z: r[1] }, x: r[2], y: r[3], w: r[4], d: r[5], fw: r[6], fd: r[7], rot: r[8], lv: r[9], v: r[10], pop: r[11], job: r[12], hap: r[13], ab: r[14], bt: r[15], pw: r[16], wa: r[17], prob: r[18], trash: 0, bad: 0, fire: 0 });

// puts a finished building record on the map; tell: run the "added" handler too
function setB(b, show) {
  b.seed ??= hash2(b.x, b.y, b.id);
  b.h ??= lotHeight(b.x, b.y, b.w, b.d);
  for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) {
    const k = idx(i, j);
    W.bid[k] = b.id;
    if (show) W.tree[k] = W.burnt[k] = 0;
  }
  C2.b.set(b.id, b);
  if (!show) return b;
  W.ver.tree++;
  dirty.net = dirty.lots = true;
  if (b.s) dirty.cov = true;
  call("added", b);
  return b;
}

// a new building; or, in the worker, one the page has already placed (rec)
function put2(b, rec) {
  if (rec) return setB(unrecord(rec), true);
  b.id = hook.id ? hook.id() : C2.nid++;
  Object.assign(b, { trash: 0, hap: 60, bad: 0, fire: 0, prob: "" });
  tell("put", record(b));
  return setB(b, true);
}

function place(s, x, y, rot, free) {
  const c = S[s], [w, d] = rot % 2 ? [c.d, c.w] : [c.w, c.d];
  if (!free) pay(c.cost, "Construction");
  C2.stats.built++;
  tell("built");
  return put2({ s, x, y, w, d, fw: c.w, fd: c.d, rot, lv: 1, v: 0, pop: 0, job: 0, bt: free ? 1 : 0, pw: 1, wa: 1 });
}

function removeB(b, burn) {
  for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) {
    W.bid[idx(i, j)] = 0;
    if (burn) W.burnt[idx(i, j)] = 1;
  }
  C2.b.delete(b.id);
  tell("del", b.id, burn ? 1 : 0);
  dirty.net = dirty.lots = true;
  if (b.s) dirty.cov = true;
  call("removed", b, burn);
}

function roadOk(x, y, t) {
  const i = idx(x, y);
  if (!owned(x, y)) return "You do not own this land yet";
  if (W.bid[i]) return "A building is in the way";
  if (W.hwy[i]) return "The regional highway stays";
  if (W.road[i] === t) return "same";
  const a = corner(x, y), b = corner(x + 1, y), c = corner(x, y + 1), d = corner(x + 1, y + 1);
  if (!W.water[i] && Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.1) return "Too steep for a road";
  return "";
}

var roadCost = (x, y, t) => {
  const i = idx(x, y), base2 = ROADS[t].cost * (W.water[i] ? 5 : 1);
  return W.road[i] ? Math.max(0, base2 - ROADS[W.road[i]].cost * 0.5) : base2;
};

function setRoad(x, y, t) {
  const i = idx(x, y);
  W.road[i] = t;
  if (t) {
    W.zone[i] = 0;
    W.tree[i] = 0;
  }
  dirty.net = dirty.cov = dirty.lots = true;
  W.ver.road++;
  W.ver.zone++;
  W.ver.tree++;
}

function roadTile(b) {
  const t = [];
  for (let i = 0; i < b.w; i++) t.push([b.x + i, b.y + b.d], [b.x + i, b.y - 1]);
  for (let i = 0; i < b.d; i++) t.push([b.x + b.w, b.y + i], [b.x - 1, b.y + i]);
  let any = -1;
  const fr = [[b.x + (b.w >> 1), b.y + b.d], [b.x + b.w, b.y + (b.d >> 1)], [b.x + (b.w >> 1), b.y - 1], [b.x - 1, b.y + (b.d >> 1)]][b.rot || 0];
  for (const [x, y] of [fr, ...t]) if (inMap(x, y)) {
    const i = idx(x, y), r = W.road[i];
    if (r && r < 3) return i;
  }
  return any;
}

var heap = [];
var live = (b) => b.bt >= 1 && !b.ab && !b.fire;
var avg = (b, k) => {
  const a = f[k];
  let s = 0;
  for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) s += a[idx(i, j)];
  return s / (b.w * b.d);
};
var acc = F32();
var gS = F32();
var from = new Int32Array(N * N);
var seen = new Int32Array(N * N);
var stamp = 0;

function route(a, b, jam = true) {
  if (a < 0 || b < 0 || a === b) return null;
  stamp++;
  const bx = b % N, by = b / N | 0;
  heap.length = 0;
  gS[a] = 0;
  seen[a] = stamp;
  from[a] = -1;
  push(a, 0);
  let it = 0;
  while (heap.length && it++ < 9e3) {
    const c = pop();
    if (c === b) {
      const p = [];
      let q = b;
      while (q >= 0) {
        p.push(q);
        q = from[q];
      }
      return p.reverse();
    }
    const x = c % N, y = c / N | 0, g = gS[c];
    for (let k = 0; k < 4; k++) {
      const X = x + DX[k], Y = y + DY[k];
      if (!inMap(X, Y)) continue;
      const j = idx(X, Y), r = W.road[j];
      if (!r) continue;
      const ng = g + (1 + (jam ? 2.6 * f.traffic[j] ** 2 : 0)) / ROADS[r].sp;
      if (seen[j] !== stamp || ng < gS[j]) {
        seen[j] = stamp;
        gS[j] = ng;
        from[j] = c;
        push(j, ng + (Math.abs(X - bx) + Math.abs(Y - by)) / 2.6);
      }
    }
  }
  return null;
}

var hk = [];

function push(v, k) {
  let i = heap.length;
  heap.push(v);
  hk[i] = k;
  while (i) {
    const p = i - 1 >> 1;
    if (hk[p] <= k) break;
    heap[i] = heap[p];
    hk[i] = hk[p];
    i = p;
  }
  heap[i] = v;
  hk[i] = k;
}

function pop() {
  const t = heap[0], v = heap.pop(), n = heap.length, k = hk[n];
  if (n) {
    let i = 0;
    for (; ; ) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && hk[c + 1] < hk[c]) c++;
      if (hk[c] >= k) break;
      heap[i] = heap[c];
      hk[i] = hk[c];
      i = c;
    }
    heap[i] = v;
    hk[i] = k;
  }
  return t;
}

function monthly() {
  const o = { R: 0, C: 0, I: 0, O: 0, power: 0, water: 0, waste: 0, safety: 0, health: 0, school: 0, parks: 0, transit: 0, marks: 0, roads: 0, policy: 0, staff: 0, loans: 0, visitors: 0 };
  for (const b of C2.b.values()) {
    if (b.bt < 1 || b.ab) continue;
    if (b.s) {
      const c = S[b.s];
      o[c.c] -= c.up * (C2.fund[c.c] ?? 100) / 100;
      if (c.home) o.R += b.pop * C2.tax.R * 0.17;
    } else if (b.z <= 2) o.R += b.pop * C2.tax.R * (0.132 + b.lv * 0.016);
    else if (b.z <= 4) o.C += b.job * C2.tax.C * (0.2 + b.lv * 0.028) * (0.55 + b.hap / 160) * (C2.pol.shops ? 1.12 : 1);
    else if (b.z === 5) o.I += b.job * C2.tax.I * (0.19 + b.lv * 0.02) * (C2.pol.green ? 0.9 : 1);
    else o.O += b.job * C2.tax.O * (0.23 + b.lv * 0.032);
  }
  for (let i = 0; i < N * N; i++) if (W.road[i] && !W.hwy[i]) o.roads -= ROADS[W.road[i]].up * (W.water[i] ? 2.5 : 1) * C2.fund.roads / 100;
  for (const k in C2.pol) if (C2.pol[k]) o.policy -= C2.pop * POLICIES[k].per;
  for (const l of C2.loans) o.loans -= l.pay;
  o.staff = -C2.pop * (0.1 + C2.pop / 6e4);
  o.visitors = C2.tour * 0.9 * clamp(C2.happy / 70, 0.4, 1.2);
  const diff = C2.hard === 1 ? 1 : C2.hard > 1 ? 0.86 : 1.2;
  for (const k of ["R", "C", "I", "O"]) o[k] *= diff;
  o.net = 0;
  for (const k in o) if (k !== "net") o.net += o[k];
  return o;
}

var areaPrice = () => Math.round(6e3 * 1.55 ** (C2.areas - 2));
var areasAllowed = () => C2.sandbox ? 16 : 2 + Math.floor((C2.lvl - 1) * 1.5);
var unlocked = (l) => C2.sandbox || !l || C2.lvl >= l;
var LOANS = [{ sum: 25e3, pay: 820, left: 36 }, { sum: 75e3, pay: 2450, left: 36 }, { sum: 2e5, pay: 5600, left: 48 }];

function loan(i) {
  const l = LOANS[i];
  C2.loans.push({ ...l });
  C2.money += l.sum;
  tell("loan", i);
}

function ignite(b) {
  if (b.fire || b.bt < 1) return;
  b.fire = 0.01;
  b.heat = 0;
  C2.stats.fires++;
  tell("fire", b.id, 1);
  call("fire", b);
  call("changed", b);
}

function fireTick(dt) {
  for (const b of C2.b.values()) if (b.fire) {
    b.fire += dt * (b.hose ? -0.16 : 0.022);
    if (b.fire <= 0) {
      b.fire = 0;
      b.hose = 0;
      tell("fire", b.id, 0);
      call("changed", b);
      call("fireOut", b);
    } else if (b.fire >= 1) {
      const nb = [];
      for (let k = 0; k < 4; k++) {
        const o = at(b.x + (k === 0 ? -1 : k === 1 ? b.w : 0), b.y + (k === 2 ? -1 : k === 3 ? b.d : 0));
        if (o && !o.fire && o !== b) nb.push(o);
      }
      removeB(b, true);
      call("lost", b);
      for (const o of nb) if (Math.random() < 0.3 * (1 - avg(o, "fire") * 0.8)) ignite(o);
    }
  }
}

export { C2 as C, setB, grant, hook, record, unrecord, warned, C2, CAPR, F32, FIELDS, LOANS, acc, afford, areaPrice, areasAllowed, at, avg, call, canPlace, capOf, comp, date, def, dirty, earn, ev, f, fireTick, fits, from, frontage, gS, heap, hk, ignite, live, loan, modelId, monthly, pay, place, pop, push, put2, removeB, reset, roadCost, roadOk, roadTile, route, seen, setRoad, tier, unlocked };
