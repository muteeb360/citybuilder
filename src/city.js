// Brightwater: city.js
// City state and the rules for building. This runs on both sides: the page keeps a copy so clicks react at
// once, and the simulation worker keeps the real one (see link.js and worker.js).
import { N, clamp, hash2, idx, inMap, lerp, onSize, AN } from "./util.js";
import { W, corner, lotHeight, nearWater, owned } from "./world.js";
import { LINES, ROADS, WAYS } from "./roadinfo.js";
import { stationTrack } from "./rail.js";
import { dockAt, sideOf } from "./nav.js";
import { GOODS, POLICIES, S, ZONES } from "./catalog.js";
import { along, around, land, list, nearest, net, project, walled, wayShape } from "./net.js";

// On the page, hook.cmd sends each edit to the worker and hook.id hands out ids the worker has set aside.
var hook = { cmd: null, id: null };
var tell = (...a) => hook.cmd?.(a);
var F32 = () => new Float32Array(N * N);
var C2 = {};
var ev = {};
var call = (k, ...a) => ev[k] && ev[k](...a);
var FIELDS = ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park", "pol", "noise", "crime", "value", "traffic", "load"];
var f = {};
onSize(() => {
  for (const k of FIELDS) f[k] = F32();
});

function reset(o = {}) {
  Object.assign(C2, { name: "New Brightwater", day: 0, money: 7e4, sandbox: false, hard: 1, b: /* @__PURE__ */ new Map(), nid: 1, pop: 0, jobs: 0, workers: 0, employed: 0, happy: 60, lvl: 1, edu: 0, tax: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, loans: [], dem: { R: 60, C: 20, I: 30, O: 0 }, util: { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, hist: [], inc: {}, month: {}, tour: 0, flow: 100, disasters: false, goal: 0, areas: 2, stats: { built: 0, fires: 0, best: 0 }, seed: 1, eco: newEco(), deal: newDeal(), grid: {} }, o);
  for (const k of FIELDS) f[k].fill(0);
  frees.clear();
  dirty.net = dirty.cov = dirty.lots = true;
  warned = {};
  call("reseed");
}

// see econ.js. paid, felt: taxes as collected and as people feel them; in: how far an old city has met the new rules
var newEco = () => ({ paid: { R: 9, C: 9, I: 9, O: 9 }, felt: { R: 9, C: 9, I: 9, O: 9 }, fund: { safety: 100, health: 100, school: 100, parks: 100, transit: 100, roads: 100 }, pol: {}, in: 1, cyc: 1, wage: 1, rent: 1, burden: 1, com: 20, sick: 0.03, prod: 1, spend: 1, cust: 1, goods: 1, local: 0, tour: 0, fish: 1, port: 0, shipped: 0, oil: {}, charm: 1, sights: 0, beds: 0, toll: 0, park: 0, cars: 0, credit: 70, imp: 0, px: {}, ph: {}, mood: {}, sold: {}, stock: {}, made: {}, dug: {}, done: {}, flow: {}, lines: {}, offers: [], deals: [], rep: {}, oid: 1, fair: 90, hist: [] });
var newDeal = () => ({ hold: {}, toll: 0, park: 0, sellP: 1, sellW: 1 });
var warned = {};
var dirty = { net: true, cov: true, lots: true };
var at = (x, y) => inMap(x = Math.floor(x), y = Math.floor(y)) ? C2.b.get(W.bid[idx(x, y)]) : void 0;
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
var modelId = (b) => b.s ? "S_" + b.s + (S[b.s].ore ? ":" + b.v : "") : `${ZONES[b.z].k}_${b.w > b.d && 0 ? 0 : b.fw}x${b.fd}_t${tier(b.lv)}_v${b.v}`;
var fits = (x, y, w, d) => {
  for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
    if (!owned(i, j)) return "You do not own this land yet";
    const k = idx(i, j);
    if (W.water[k]) return "That is water";
    if (!W.build[k]) return "Too steep to build";
    if (W.edge[k] === 2) return "A canal is in the way";
    if (W.road[k] || W.edge[k]) return "A road is in the way";
    if (W.over[k]) return "A bridge is in the way";
    if (W.wire[k]) return "A power line is in the way";
    if (W.bid[k] || W.brim[k]) return "Something is already here";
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

// what stops a service building from going here; o: it stands at an angle, facing a curved road
function canPlace(s, x, y, rot, o) {
  const c = S[s], [w, d] = !o && rot % 2 ? [c.d, c.w] : [c.w, c.d];
  const e = c.rig ? rigFits(x, y, w, d) : o ? freeOk(x + w / 2, y + d / 2, w, d, rot) : fits(x, y, w, d);
  if (e) return e;
  if (c.one && [...C2.b.values()].some((b) => b.s === s)) return "You can only build one";
  if (c.ore) {
    const spot = deposit(x + w / 2, y + d / 2, c.ore);
    if (typeof spot === "string") return spot;
  }
  if (c.pool) {
    const p = poolAt(x + w / 2, y + d / 2, c.pool);
    if (p.why) return p.why;
  }
  if (c.shore && !nearWater(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(d), o ? 2 : 1)) return "Must touch a shore";
  if (c.stop && !stationTrack(x, y, w, d, rot, o)) return "Needs a track along its back: point at a railway";
  if (c.dock) {
    if (o) return "Harbours must stand square to the water";
    const a = dockAt(s, x, y, w, d, sideOf(rot));
    if (typeof a === "string") return a;
  }
  // a station needs no street: people walk to it (a street beside it also lets buses bring them from further off)
  if (!o && !c.off && !c.rig && !c.stop && frontage(x, y, w, d) < 0) return "Must touch a street or avenue";
  if (!afford(c.cost)) return "Not enough money";
  return "";
}

// the mineral deposit a mine here would dig, or why it can not
function deposit(x, y, kinds) {
  let other = "";
  for (let i = 0; i < W.dep.length; i++) {
    const d = W.dep[i];
    if (Math.hypot(d.x - x, d.y - y) > d.r) continue;
    const name = GOODS[d.k].n.toLowerCase();
    if (!kinds.includes(d.k)) other = d.k === "stone" ? "This is stone. Build a quarry here" : `This is ${name}. Build a mine here`;
    else if ((C2.eco.dug[i] || 0) >= d.amt) other = `The ${name} here is used up`;
    else return { ...d, i, left: d.amt - (C2.eco.dug[i] || 0) };
  }
  return other || "Must stand on a mineral deposit";
}

// the oil below a spot (W.pools also holds aquifers, not used for now), or why there is none to have: { i, p, left } or { why }
function poolAt(x, y, k) {
  let used = false;
  for (let i = 0; i < W.pools.length; i++) {
    const p = W.pools[i];
    if (p.k !== k || Math.hypot(p.x - x, p.y - y) > p.r) continue;
    if ((C2.eco.oil[i] || 0) >= p.amt) used = true;
    else return { i, p, left: p.amt - (C2.eco.oil[i] || 0) };
  }
  return { why: used ? "The oil here is used up" : "No oil here. Look for the dark areas." };
}

// an oil rig wants open water
function rigFits(x, y, w, d) {
  for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
    if (!owned(i, j)) return "You do not own this water yet";
    const k = idx(i, j);
    if (!W.water[k] || Math.max(corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)) > -0.5) return "Must stand in open water";
    if (W.over[k]) return "A bridge is in the way";
    if (W.bid[k]) return "Something is already here";
  }
  return "";
}

// ---- buildings at any angle ----
// b.o marks one. It keeps x, y, w, d as if it were not turned, and rot is in quarter turns but not whole.
// Its tiles are those whose centre it covers; tiles it only clips are counted in W.brim.
var frees = /* @__PURE__ */ new Set();
var box = (b) => {
  const t = b.rot * Math.PI / 2;
  return { x: b.x + b.w / 2, y: b.y + b.d / 2, c: Math.cos(t), s: Math.sin(t), w: b.fw / 2, d: b.fd / 2 };
};

// signed distance from a point to a turned rectangle; below 0 is inside
var boxDist = (q, u, v) => {
  const dx = u - q.x, dy = v - q.y, a = Math.abs(dx * q.c - dy * q.s) - q.w, b = Math.abs(dx * q.s + dy * q.c) - q.d;
  return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
};

function coverTiles(q) {
  const own = [], brush = [], r = Math.hypot(q.w, q.d) + 0.71;
  for (let y = Math.floor(q.y - r); y <= q.y + r; y++) for (let x = Math.floor(q.x - r); x <= q.x + r; x++) {
    const dx = x + 0.5 - q.x, dy = y + 0.5 - q.y, a = Math.abs(dx * q.c - dy * q.s), b = Math.abs(dx * q.s + dy * q.c), e = 0.5 * (Math.abs(q.c) + Math.abs(q.s));
    if (a < q.w && b < q.d) own.push(inMap(x, y) ? idx(x, y) : -1);
    else if (a < q.w + e - 0.06 && b < q.d + e - 0.06 && Math.abs(dx) < q.w * Math.abs(q.c) + q.d * Math.abs(q.s) + 0.44 && Math.abs(dy) < q.w * Math.abs(q.s) + q.d * Math.abs(q.c) + 0.44) brush.push(inMap(x, y) ? idx(x, y) : -1);
  }
  if (!own.length) {
    const x = Math.floor(q.x), y = Math.floor(q.y), i = inMap(x, y) ? idx(x, y) : -1;
    own.push(i);
    return { own, brush: brush.filter((k) => k !== i) };
  }
  return { own, brush };
}

var cells = (b) => {
  if (b.cells) return b.cells;
  if (b.o) {
    const t = coverTiles(box(b));
    b.brush = t.brush.filter((i) => i >= 0);
    return b.cells = t.own.filter((i) => i >= 0);
  }
  const a = [];
  for (let j = b.y; j < b.y + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) a.push(idx(i, j));
  return b.cells = a;
};

var baseOf = (b) => {
  if (b.s && S[b.s].rig) return 0;
  if (!b.o) return lotHeight(b.x, b.y, b.w, b.d);
  const q = box(b);
  let m = -9;
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) m = Math.max(m, land(q.x + u * q.w * q.c + v * q.d * q.s, q.y - u * q.w * q.s + v * q.d * q.c));
  return m + 0.035;
};

var boxesMeet = (p, q) => {
  const dx = q.x - p.x, dy = q.y - p.y;
  if (dx * dx + dy * dy > (Math.hypot(p.w, p.d) + Math.hypot(q.w, q.d)) ** 2) return false;
  for (const [a, b] of [[p.c, -p.s], [p.s, p.c], [q.c, -q.s], [q.s, q.c]]) {
    const r = (o) => o.w * Math.abs(o.c * a - o.s * b) + o.d * Math.abs(o.s * a + o.c * b);
    if (Math.abs(dx * a + dy * b) > r(p) + r(q) - 0.03) return false;
  }
  return true;
};

// does a road with this shape and half width run into the rectangle?
var runsInto = (g, tw, q) => {
  const r = Math.hypot(q.w, q.d) + tw, p = project(g, q.x, q.y);
  if (p.d > r) return false;
  const n = Math.ceil(g.L / 0.25), o = {};
  for (let i = 0; i <= n; i++) {
    along(g, g.L * i / n, o);
    if (boxDist(q, o.x, o.y) < tw - 0.07) return true;
  }
  return false;
};
var clash = (b, only) => {
  const q = box(b);
  if (only) return only.some((s) => s.k < 2 && runsInto(s.g, ROADS[s.t].tw, q));
  for (const s of around(q.x, q.y, Math.hypot(q.w, q.d) + 1)) if (s.k < 2 && runsInto(s.g, ROADS[s.t].tw, q)) return true;
  return false;
};

function freeOk(cx, cy, w, d, rot, z) {
  const q = box({ x: cx - w / 2, y: cy - d / 2, w, d, fw: w, fd: d, rot }), t = coverTiles(q);
  for (const i of t.own) {
    if (i < 0 || !owned(i % N, i / N | 0)) return "You do not own this land yet";
    if (W.water[i]) return "That is water";
    if (!W.build[i]) return "Too steep to build";
    if (W.road[i] && W.road[i] < 4) return "A road is in the way";
    if (W.over[i]) return "A bridge is in the way";
    if (W.wire[i]) return "A power line is in the way";
    if (W.bid[i]) return "Something is already here";
    if (z && W.zone[i] !== z) return "zone";
  }
  for (const i of t.brush) {
    if (i < 0) return "You do not own this land yet";
    if (W.water[i]) return "That is water";
    const o = W.bid[i] && C2.b.get(W.bid[i]);
    if (o && !o.o) return "Something is already here";
  }
  for (const s of around(q.x, q.y, Math.hypot(q.w, q.d) + 1)) if (s.k < 2 && runsInto(s.g, ROADS[s.t].tw, q)) return "A road is in the way";
  for (const o of frees) if (boxesMeet(q, o.box ||= box(o))) return "Something is already here";
  return "";
}

// the spot on a curved road facing (u, v), pushed back until the front clears the kerb
function facing(hit, w, d, s = hit.s) {
  const T = ROADS[hit.seg.t], o = along(hit.seg.g, s), nx = -o.ty * hit.side, ny = o.tx * hit.side, rot = Math.atan2(-nx, -ny) / (Math.PI / 2);
  for (const e of [0.02, 0.09, 0.18, 0.3]) {
    const r = T.tw + e + d / 2, q = { x: o.x + nx * r, y: o.y + ny * r, rot }, b = box({ x: q.x - w / 2, y: q.y - d / 2, w, d, fw: w, fd: d, rot });
    if (!runsInto(hit.seg.g, T.tw, b)) return q;
  }
  return null;
}
var curved = (s) => s.k === 0 && !s.grid && ROADS[s.t].zone;

// a building as a flat list, for messages between the page and the worker
var record = (b) => [b.id, b.s || b.z, b.x, b.y, b.w, b.d, b.fw, b.fd, b.rot, b.lv, b.v, b.pop, b.job, b.hap, b.ab ? 1 : 0, b.bt, b.pw, b.wa, b.prob, b.o || 0];
var unrecord = (r) => ({ id: r[0], ...typeof r[1] === "string" ? { s: r[1] } : { z: r[1] }, x: r[2], y: r[3], w: r[4], d: r[5], fw: r[6], fd: r[7], rot: r[8], lv: r[9], v: r[10], pop: r[11], job: r[12], hap: r[13], ab: r[14], bt: r[15], pw: r[16], wa: r[17], prob: r[18], o: r[19] || 0, trash: 0, bad: 0, fire: 0 });

// puts a finished building record on the map; tell: run the "added" handler too
function setB(b, show) {
  b.seed ??= hash2(b.x, b.y, b.id);
  b.h ??= baseOf(b);
  cells(b);
  for (const k of b.cells) {
    W.bid[k] = b.id;
    if (show) W.tree[k] = W.burnt[k] = 0;
  }
  if (b.o) {
    frees.add(b);
    for (const k of b.brush) {
      W.brim[k]++;
      if (show) W.tree[k] = 0;
    }
  }
  C2.b.set(b.id, b);
  if (b.s && S[b.s].rig) W.rigs++;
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

const KINDS = ["stone", "coal", "iron", "rare"];
function place(s, x, y, rot, free, o = 0) {
  const c = S[s], [w, d] = !o && rot % 2 ? [c.d, c.w] : [c.w, c.d];
  if (!free) pay(c.cost, "Construction");
  C2.stats.built++;
  tell("built");
  const ore = c.ore && deposit(x + w / 2, y + d / 2, c.ore);
  return put2({ s, x, y, w, d, fw: c.w, fd: c.d, rot, o, lv: 1, v: ore?.k ? KINDS.indexOf(ore.k) : 0, pop: 0, job: 0, bt: free ? 1 : 0, pw: 1, wa: 1 });
}

// the same building, slid to another spot (a road got wider): all it has is kept
function moveB(b, x, y) {
  const r = record(b);
  b.moving = 1;
  removeB(b);
  r[2] = x;
  r[3] = y;
  // a new id: the worker hears of the road change before the move, drops the old one itself, and must not take
  // the moved one for it
  r[0] = hook.id ? hook.id() : C2.nid++;
  const n = setB(unrecord(r), true);
  tell("put", r);
  return n;
}

function removeB(b, burn) {
  for (const k of cells(b)) {
    W.bid[k] = 0;
    if (burn) W.burnt[k] = 1;
  }
  if (frees.delete(b)) for (const k of b.brush) W.brim[k]--;
  C2.b.delete(b.id);
  if (b.s && S[b.s].rig) W.rigs++;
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

// where a building meets the road: its front first, then any other side. { s: segment, p: distance along, side }
// util: only roads with pipes and wires count
// the points round a building's edge where a drive can meet a street
function doorPoints(b) {
  const q = box(b), F = (u, v) => [q.x + u * q.c + v * q.s, q.y - u * q.s + v * q.c];
  const L = [F(0, q.d), F(q.w, 0), F(0, -q.d), F(-q.w, 0)];
  for (let i = 0; i < b.fw; i++) L.push(F(i + 0.5 - q.w, q.d), F(i + 0.5 - q.w, -q.d));
  for (let i = 0; i < b.fd; i++) L.push(F(q.w, i + 0.5 - q.d), F(-q.w, i + 0.5 - q.d));
  return L;
}
const REACH = 0.62;

function access(b, util) {
  const ok = (s) => s.k === 0 && ROADS[s.t].zone && (!util || ROADS[s.t].util), L = doorPoints(b);
  for (const [x, y] of L) {
    // up to half a tile of pavement between the kerb and the lot still counts: a street on the grid widened into a
    // boulevard runs half a tile wider each side, and the buildings that made way for it stand that far back
    const n = nearest(x, y, 2, (s) => ok(s) && project(s.g, x, y).d < ROADS[s.t].tw + REACH);
    if (n) return { s: n.seg, p: n.s, side: n.side, x, y };
  }
  return null;
}

var live = (b) => b.bt >= 1 && !b.ab && !b.fire;
var avg = (b, k) => {
  const a = f[k];
  let s = 0;
  for (const i of b.cells || cells(b)) s += a[i];
  return s / b.cells.length;
};

// Money in and out over a month. ahead: where it is heading once taxes, funding and policies have settled.
function monthly(ahead) {
  const e = C2.eco, set = ahead ? C2.tax : e.paid, tax = {}, fund = ahead ? C2.fund : e.fund, pol = (k) => ahead ? C2.pol[k] ? 1 : 0 : e.pol[k] || 0;
  const o = { R: 0, C: 0, I: 0, O: 0, visitors: 0, sales: 0, grid: 0, duty: 0, data: 0, fees: 0, buy: 0, power: 0, water: 0, waste: 0, safety: 0, health: 0, school: 0, parks: 0, transit: 0, trade: 0, port: 0, marks: 0, roads: 0, policy: 0, staff: 0, loans: 0 };
  // the higher a tax, the more of it people find ways around
  for (const k in set) tax[k] = set[k] * (1 - Math.max(0, set[k] - 9) * 0.028);
  // what people and firms earn decides what a tax brings in
  const g = (v, k = 1) => 1 + (v - 1) * k * e.in, inR = g(e.wage, 0.6), inC = g(e.cust, 0.45) * g(e.prod, 0.4) * g(e.cyc, 0.5), inI = g(e.prod, 0.8) * g(e.cyc, 0.8) * (1 + e.local * 0.05), inO = g(e.prod, 0.8) * g(e.cyc, 0.6);
  for (const b of C2.b.values()) {
    if (b.bt < 1 || b.ab) continue;
    if (b.s) {
      const c = S[b.s];
      o[c.c] -= c.up * (fund[c.c] ?? 100) / 100;
      if (c.home) o.R += b.pop * tax.R * 0.17 * inR;
      if (b.ride) o.transit += b.ride * 0.25; // fares
    } else if (b.z <= 2) o.R += b.pop * tax.R * (0.132 + b.lv * 0.016) * inR;
    else if (b.z <= 4) o.C += b.job * tax.C * (0.2 + b.lv * 0.028) * (0.55 + b.hap / 160) * (1 + pol("shops") * 0.12) * inC;
    else if (b.z === 5) o.I += b.job * tax.I * (0.19 + b.lv * 0.02) * (1 - pol("green") * 0.1) * inI;
    else o.O += b.job * tax.O * (0.23 + b.lv * 0.032) * inO;
  }
  for (const s of list) if (!s.hwy) o.roads -= ROADS[s.t].up * s.g.L * [1, 2.5, 3.5][s.k] * fund.roads / 100;
  for (const s of net.rs.values()) o.transit -= ROADS[s.t].up * (s.g?.L || 0) * [1, 2.5, 3.5][s.k] * fund.transit / 100;
  for (const c of net.cn) if (walled(c)) o.port -= wayShape(c).L * WAYS[c.t].cost * 0.006; // quays need care
  for (const l of net.li) o[{ power: "power", water: "water", sewer: "water", oil: "trade" }[LINES[l.t].m]] -= Math.hypot(l.x1 - l.x0, l.y1 - l.y0) * LINES[l.t].up;
  for (const k in POLICIES) o.policy -= C2.pop * POLICIES[k].per * pol(k);
  for (const l of C2.loans) o.loans -= l.pay;
  // a bigger city needs more staff, and they want the going wage
  o.staff = -C2.pop * (0.1 + C2.pop / lerp(6e4, 4.6e4, e.in)) * g(e.wage, 0.7);
  o.visitors = C2.tour * 0.9 * clamp(C2.happy / 70, 0.4, 1.2) * (1 + Math.min(4, e.beds) * 0.12);
  o.sales = (e.flow.sale || 0) + (e.flow.deal || 0);
  o.buy = -(e.flow.buy || 0);
  o.grid = e.flow.grid || 0;
  o.duty = e.flow.duty || 0;
  o.data = e.flow.data || 0;
  o.fees = (e.flow.toll || 0) + (e.flow.parking || 0);
  const diff = C2.hard === 1 ? 1 : C2.hard > 1 ? 0.86 : 1.2;
  for (const k of ["R", "C", "I", "O"]) o[k] *= diff;
  o.net = 0;
  for (const k in o) if (k !== "net") o.net += o[k];
  return o;
}

// on bigger maps you may own more land, and the price climbs more gently
var areaPrice = () => {
  const n = C2.areas - 2;
  return Math.round(AN > 4 ? 6e3 * 1.28 ** Math.min(n, 10) * 1.035 ** Math.max(0, n - 10) : 6e3 * 1.55 ** n);
};
var areasAllowed = () => C2.sandbox ? AN * AN : 2 + Math.floor((C2.lvl - 1) * (AN > 4 ? (AN * AN - 2) / 9 : 1.5));
var unlocked = (l) => C2.sandbox || !l || C2.lvl >= l;
var LOANS = [{ sum: 25e3, pay: 820, left: 36 }, { sum: 75e3, pay: 2450, left: 36 }, { sum: 2e5, pay: 5600, left: 48 }];

function loan(i) {
  const l = LOANS[i];
  C2.loans.push({ ...l });
  C2.money += l.sum;
  tell("loan", i);
}

// City bonds: the interest is paid monthly, the whole sum comes due after five years.
var BONDS = [5e4, 15e4, 4e5];
function bond(sum, rate) {
  C2.loans.push({ sum, pay: Math.round(sum * rate / 1200), left: 60, end: sum, rate });
  C2.money += sum;
  tell("bond", sum, rate);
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

export { REACH, doorPoints, moveB, poolAt, BONDS, bond, deposit, newEco, newDeal, C2 as C, setB, grant, hook, record, unrecord, warned, C2, CAPR, F32, FIELDS, LOANS, access, afford, areaPrice, areasAllowed, at, avg, boxDist, box, boxesMeet, call, canPlace, capOf, cells, clash, curved, date, def, dirty, earn, ev, f, facing, fireTick, fits, freeOk, frees, frontage, ignite, live, loan, modelId, monthly, pay, place, put2, removeB, reset, roadOk, runsInto, setRoad, tier, unlocked };
