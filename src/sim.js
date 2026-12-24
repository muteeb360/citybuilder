// Brightwater: sim.js
// The daily simulation. Runs inside the Web Worker only.
import { DX, DY, N, clamp, idx, inMap, lerp, onSize, rng } from "./util.js";
import { W, corner, nearWater } from "./world.js";
import { ROADS } from "./roadinfo.js";
import { LEVELS, S, ZONES } from "./catalog.js";
import { along, gate, list, nearest, net, route } from "./net.js";
import { berthOf, ferryLines } from "./nav.js";
import { commuted, economy, reseed } from "./econ.js";
import { railed } from "./rail.js";
import { C2, F32, access, avg, call, capOf, curved, dirty, earn, ev, f, facing, freeOk, ignite, live, monthly, put2, removeB, tier, warned } from "./city.js";

var R2 = rng(1);
ev.reseed = () => {
  R2 = rng(C2.seed + 5);
  reseed();
  nAcc = 0;
  RS.day = -1;
};

// which info maps changed since the page last got a copy
var fresh = new Set();
var touch = (...k) => k.forEach((q) => fresh.add(q));

function grow(z, x, y, w, d, rot, lv = 1, o = 0) {
  const k = ZONES[z].k, odd = !o && rot % 2;
  return put2({ z, x, y, w, d, fw: odd ? d : w, fd: odd ? w : d, rot, o, lv, v: R2.i(0, k === "R1" ? 5 : 2), pop: 0, job: 0, bt: 0, pw: 1, wa: 1 });
}

// which roads are joined up, and which of those carry pipes and wires to each other
function network() {
  const walk = (key, ok) => {
    let n = 0;
    for (const s of list) s[key] = 0;
    for (const s0 of list) {
      if (s0[key] || !ok(s0)) continue;
      s0[key] = ++n;
      const st = [s0];
      while (st.length) {
        const s = st.pop();
        for (const id of [s.a, s.b]) for (const a of net.n.get(id).arms) if (!a.s[key] && ok(a.s)) {
          a.s[key] = n;
          st.push(a.s);
        }
      }
    }
  };
  walk("cm", () => true);
  walk("um", (s) => ROADS[s.t].util);
  for (const b of C2.b.values()) {
    const r = b.rt = access(b);
    b.net = r ? r.s.cm : 0;
    // on a country road, any other side that touches a street brings power and water
    b.un = !r ? 0 : r.s.um || access(b, true)?.s.um || 0;
  }
  dirty.net = false;
}

var dist, tmpA, tmpB, wet, wetV;
onSize(() => {
  dist = F32();
  tmpA = F32();
  tmpB = F32();
  wet = F32();
  wetV = -1;
});
var PACE = [1.1, 1, 0.72, 0.5];

// how well a service reaches each tile, fading with the distance by road
function roadSpread(out, src, range, str) {
  const D = new Map(), q = [], pace = (s) => PACE[ROADS[s.t].cls], at = /* @__PURE__ */ new Map();
  const put = (id, d) => {
    if (d < range && d < (D.get(id) ?? 1e9) - 1e-4) {
      D.set(id, d);
      q.push(id);
    }
  };
  for (const r of src) if (r) {
    at.has(r.s) ? at.get(r.s).push(r.p) : at.set(r.s, [r.p]);
    put(r.s.a, r.p * pace(r.s));
    put(r.s.b, (r.s.g.L - r.p) * pace(r.s));
  }
  for (let i = 0; i < q.length; i++) {
    const n = net.n.get(q[i]), d = D.get(q[i]);
    for (const a of n.arms) put(a.end ? a.s.a : a.s.b, d + a.s.g.L * pace(a.s));
  }
  dist.fill(1e9);
  const o = {};
  for (const s of list) {
    const da = D.get(s.a) ?? 1e9, db = D.get(s.b) ?? 1e9, own = at.get(s), c = pace(s), L = s.g.L;
    if (da > range && db > range && !own || s.k === 2) continue;
    for (let i = 0, n = Math.max(1, Math.round(L)); i <= n; i++) {
      const p = L * i / n;
      let d = Math.min(da + p * c, db + (L - p) * c);
      if (own) for (const e of own) d = Math.min(d, Math.abs(p - e) * c);
      if (d >= range) continue;
      along(s.g, p, o);
      const x = Math.floor(o.x), y = Math.floor(o.y);
      if (inMap(x, y) && d < dist[idx(x, y)]) dist[idx(x, y)] = d;
    }
  }
  for (let i = 0; i < N * N; i++) if (dist[i] < range) {
    const v = str * (1 - (dist[i] / range) ** 2.2);
    const x = i % N, y = i / N | 0;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
      const m = Math.max(Math.abs(a), Math.abs(b)), X = x + a, Y = y + b;
      if (inMap(X, Y)) {
        const j = idx(X, Y), w = v * (1 - m * 0.05);
        if (w > out[j]) out[j] = w;
      }
    }
  }
}

function radial(out, cx, cy, r, v, add = true) {
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, cx + r); x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
    if (d < 1) {
      const i = idx(x, y), k = v * (1 - d * d);
      out[i] = add ? Math.min(1, out[i] + k) : Math.max(out[i], k);
    }
  }
}

var ferries = [];
// over water between two road networks: the two legs by road and the sailing time
function bySea(a, b) {
  for (const l of ferries) for (const [p, q] of [[l.a, l.b], [l.b, l.a]]) if (p.net === a.net && q.net === b.net && live(p) && live(q)) {
    const r1 = route(a.rt, p.rt), r2 = route(q.rt, b.rt);
    if (r1 && r2) return { legs: [...r1, ...r2], mins: 6 + l.d * 0.35 };
  }
  return null;
}

var stations = () => [...C2.b.values()].filter((b) => b.s && S[b.s].stop && live(b)).map((b) => (b.st = S[b.s].stop, b));
export { stations };
function coverage() {
  for (const k of ["fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park"]) f[k].fill(0);
  const by = {}, sails = new Set();
  ferries = ferryLines([...C2.b.values()].filter((b) => b.s === "ferry" && live(b)));
  for (const l of ferries) sails.add(l.a.id).add(l.b.id);
  for (const b of C2.b.values()) if (b.s && live(b)) {
    if (b.s === "ferry" && !sails.has(b.id)) continue; // one stop alone takes nobody anywhere
    if (S[b.s].stop && !railed(stations()).ok.has(b.id)) continue;
    const c = S[b.s], fund = (C2.eco.fund[c.c] ?? 100) / 100, ok = b.pw && b.wa ? 1 : 0.35;
    if (c.cov) {
      const k = b.s;
      (by[k] ||= { c, fund, src: [] }).src.push([b.rt, ok]);
    }
    if (c.park) radial(f.park, b.x + b.w / 2, b.y + b.d / 2, c.park[0], c.park[1] * Math.min(1.2, 0.4 + 0.6 * fund));
  }
  for (const k in by) {
    const { c, fund, src } = by[k];
    for (const ok of [1, 0.35]) {
      const s = src.filter((q) => q[1] === ok).map((q) => q[0]);
      if (s.length) roadSpread(f[c.cov[0]], s, c.cov[1] * Math.sqrt(fund), c.cov[2] * ok * Math.min(1, 0.35 + 0.65 * fund));
    }
  }
  dirty.cov = false;
  touch("fire", "police", "health", "edu1", "edu2", "edu3", "transit", "park");
  call("cover");
}


function environment() {
  touch("pol", "noise", "traffic", "load");
  const pol = tmpA.fill(0), noi = tmpB.fill(0);
  const P = C2.eco.pol, clean = 1 - 0.35 * (P.green || 0);
  for (const b of C2.b.values()) {
    if (!live(b)) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
    if (b.s) {
      const c = S[b.s];
      if (c.pol) radial(pol, cx, cy, c.pol[0], c.pol[1]);
      if (c.noise) radial(noi, cx, cy, c.noise[0], c.noise[1]);
    } else if (b.z === 5) {
      const t = tier(b.lv);
      radial(pol, cx, cy, 3 + b.w, [0.42, 0.24, 0.05][t] * clean * Math.sqrt(b.w * b.d) / 2);
      radial(noi, cx, cy, 4, [0.35, 0.25, 0.12][t]);
    } else if (b.z === 4) radial(noi, cx, cy, 3.5, 0.16 + 0.08 * (P.shops || 0));
    else if (b.z === 3) radial(noi, cx, cy, 2.5, 0.07);
  }
  const jam = dist.fill(0);
  f.load.fill(0);
  for (const s of list) {
    const l = s.ld[0] + s.ld[1], c = clamp(busy(s) / 1.25, 0, 1);
    for (const i of s.tiles) {
      if (c > jam[i]) jam[i] = c;
      if (l > f.load[i]) f.load[i] = l;
    }
  }
  for (let i = 0; i < N * N; i++) {
    f.traffic[i] = f.load[i] ? lerp(f.traffic[i], jam[i], 0.5) : 0;
    if (f.load[i] > 60) radial(noi, i % N + 0.5, (i / N | 0) + 0.5, 2.6, clamp(f.load[i] / 5200, 0, 0.3) * 0.35);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y);
    let p = pol[i];
    if (W.tree[i]) p *= 1 - 0.12 * W.tree[i];
    f.pol[i] = lerp(f.pol[i], p, 0.4);
    f.noise[i] = lerp(f.noise[i], noi[i], 0.5);
  }
}


function value() {
  touch("crime", "value");
  if (wetV !== W.ver.terrain) {
    wetV = W.ver.terrain;
    wet.fill(0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (W.water[idx(x, y)]) {
      let edge = false;
      for (let k = 0; k < 4; k++) {
        const a = x + DX[k], b = y + DY[k];
        if (inMap(a, b) && !W.water[idx(a, b)]) edge = true;
      }
      if (edge) radial(wet, x + 0.5, y + 0.5, 8, 0.9, false);
    }
  }
  const dens = tmpA.fill(0);
  for (const b of C2.b.values()) if (live(b) && !b.s) {
    const p = b.pop + b.job;
    radial(dens, b.x + b.w / 2, b.y + b.d / 2, 5, clamp(p / 600, 0, 0.3));
  }
  const watch = 1 - 0.3 * (C2.eco.pol.watch || 0), poor = clamp(C2.eco.burden - 1.1, 0, 0.6) * C2.eco.in, idle = clamp(1 - C2.employed / Math.max(1, C2.workers), 0, 0.5);
  for (let i = 0; i < N * N; i++) {
    const sv = (f.police[i] + f.health[i] + f.edu1[i] + f.edu2[i] * 0.7 + f.edu3[i] * 0.6 + f.transit[i] * 0.6 + f.fire[i] * 0.5) / 5.4;
    f.crime[i] = lerp(f.crime[i], clamp((dens[i] * 0.75 + 0.1 * (dens[i] > 0 ? 1 : 0) + (idle * 0.4 + poor * 0.3) * (dens[i] > 0.05 ? 1 : 0)) * (1 - f.police[i] * 0.92) * watch, 0, 1), 0.4);
    f.value[i] = lerp(f.value[i], clamp(0.24 + f.park[i] * 0.34 + wet[i] * 0.14 + sv * 0.42 + dens[i] * 0.16 + (W.tree[i] ? 0.03 : 0) - f.pol[i] * 0.55 - f.noise[i] * 0.2 - f.crime[i] * 0.25, 0, 1), 0.4);
  }
}

function utilities() {
  const net = {};
  const U2 = { pw: [0, 0], wa: [0, 0], se: [0, 0], tr: [0, 0] }, G4 = (n) => net[n] ||= { p: 0, w: 0, s: 0, i: 0 };
  let bought = 0;
  for (const b of C2.b.values()) if (b.s && live(b) && b.un) {
    const c = S[b.s], g = G4(b.un), fund = 1;
    if (c.power) {
      const p = c.power * (c.windy ? windAt(b) : 1) * fund;
      g.p += p;
      U2.pw[1] += p;
      b.out = p;
    }
    if (b.s === "gridlink" && C2.deal.buyP !== 0 && b.net === gate()?.arms[0].s.cm) g.i += 120;
    if (c.water) {
      g.w += c.water;
      U2.wa[1] += c.water;
    }
    if (c.sewage) {
      g.s += c.sewage;
      U2.se[1] += c.sewage;
    }
    if (c.trash) U2.tr[1] += c.trash;
  }
  let chg = false;
  for (const b of C2.b.values()) {
    const people = b.pop + b.job * 0.6, a = b.w * b.d, c = b.s && S[b.s];
    b.np = c ? c.draw ? c.draw : c.power || c.rig ? 0 : c.park ? a * 0.15 : a * 0.7 : a * 0.12 + people * (b.z === 5 ? 0.075 : 0.022);
    b.nw = c ? c.wash ? c.wash : c.water || c.power || c.rig ? 0 : a * 2 : people * 0.34 + a * 0.5;
    b.nt = c ? a * 0.4 : people * 0.085 * (1 - 0.25 * (C2.eco.pol.recycle || 0));
    if (b.ab || b.bt < 1) continue;
    U2.pw[0] += b.np;
    U2.wa[0] += b.nw;
    U2.se[0] += b.nw * 0.9;
    U2.tr[0] += b.nt;
    const g = b.un ? G4(b.un) : null;
    let pw = 0, wa = 0;
    if (g) {
      if (g.p >= b.np || !b.np) {
        g.p -= b.np;
        pw = 1;
      } else if (g.i >= b.np) {
        // short of power: bought from the neighbours over the power exchange
        g.i -= b.np;
        bought += b.np;
        pw = 1;
      }
      if (g.w >= b.nw || !b.nw) {
        g.w -= b.nw;
        wa = 1;
      }
    } else if (b.s && (S[b.s].rig || S[b.s].stop)) pw = wa = 1; // stands at sea, or by the railway with no street: runs on its own
    if (pw !== b.pw || wa !== b.wa) {
      b.pw = pw;
      b.wa = wa;
      chg = true;
      if (b.s) dirty.cov = true;
      call("changed", b);
    }
  }
  C2.eco.imp = bought;
  C2.util = U2;
  C2.sew = U2.se[1] ? clamp(U2.se[0] / U2.se[1], 0, 3) : U2.se[0] > 40 ? 3 : 0;
}

var windAt = (b) => clamp(0.55 + corner(Math.floor(b.x), Math.floor(b.y)) * 0.16 + (nearWater(Math.floor(b.x), Math.floor(b.y), Math.ceil(b.w), Math.ceil(b.d), 4) ? 0.3 : 0), 0.5, 1.5);
var lots = [null, [], [], [], [], [], []];

function scanLots() {
  lots = [null, [], [], [], [], [], []];
  const bent = list.some(curved);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = idx(x, y), z = W.zone[i];
    if (!z || W.bid[i] || !W.build[i] || W.water[i] || W.road[i] && W.road[i] < 4) continue;
    let sq = false;
    for (let k = 0; k < 4; k++) {
      const a = x + DX[k], b = y + DY[k];
      if (inMap(a, b)) {
        const r = W.road[idx(a, b)];
        if (r && r < 3) {
          lots[z].push(i);
          sq = true;
          break;
        }
      }
    }
    // beside a curved or slanting road: a negative number
    if (!sq && bent && nearest(x + 0.5, y + 0.5, 2.2, curved)) lots[z].push(-i - 1);
  }
  dirty.lots = false;
}

var SIZES = { R1: [[1, 1, 5], [1, 2, 6], [2, 2, 1.6]], R2: [[3, 3, 2], [2, 2, 5], [1, 2, 2], [1, 1, 0.6]], C1: [[2, 2, 3], [1, 2, 4], [1, 1, 3]], C2: [[3, 3, 3], [2, 2, 5], [1, 2, 1.5], [1, 1, 0.6]], IN: [[3, 3, 5], [2, 2, 5], [2, 3, 3]], OF: [[3, 3, 3], [2, 2, 5], [1, 2, 1.5], [1, 1, 0.6]] };
var okLot = (x, y, w, d, z) => {
  for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
    if (!inMap(i, j)) return false;
    const k = idx(i, j);
    if (W.zone[k] !== z || W.bid[k] || W.brim[k] || W.road[k] || W.edge[k] || W.over[k] || !W.build[k] || W.water[k]) return false;
  }
  return true;
};

function tryGrow(z) {
  const L = lots[z];
  if (!L.length) return false;
  const i = L[R2() * L.length | 0], x = i % N, y = i / N | 0;
  if (i < 0) return growFree(z, -i - 1);
  if (W.bid[i] || W.zone[i] !== z) return false;
  const key2 = ZONES[z].k;
  const dirs = [0, 1, 2, 3].filter((k2) => {
    const a = x + DX[k2], b = y + DY[k2];
    if (!inMap(a, b)) return false;
    const r = W.road[idx(a, b)];
    return r && r < 3;
  });
  if (!dirs.length) return false;
  const k = R2.pick(dirs), opts = SIZES[key2].map((s) => [s, s[2] * (0.3 + R2())]).sort((a, b) => b[1] - a[1]);
  for (const [[w, d]] of opts) {
    const sh = R2.i(0, w - 1);
    for (let q = 0; q < w; q++) {
      const s = (sh + q) % w;
      let X, Y, WW = w, D = d;
      if (k === 0) {
        X = x - s;
        Y = y - d + 1;
      } else if (k === 2) {
        X = x - s;
        Y = y;
      } else {
        WW = d;
        D = w;
        Y = y - s;
        X = k === 1 ? x - d + 1 : x;
      }
      if (!okLot(X, Y, WW, D, z)) continue;
      let fr = 0;
      for (let t = 0; t < w; t++) {
        const a = k === 0 ? [X + t, Y + D] : k === 2 ? [X + t, Y - 1] : k === 1 ? [X + WW, Y + t] : [X - 1, Y + t];
        if (inMap(...a) && W.road[idx(...a)] && W.road[idx(...a)] < 3) fr++;
      }
      if (fr < w) continue;
      grow(z, X, Y, WW, D, k);
      return true;
    }
  }
  if (key2 === "IN" && okLot(x, y, 1, 1, z)) return false;
  return false;
}

// a lot that faces a curved road: pick a size, then slide along the kerb until it meets its neighbour
function growFree(z, i) {
  if (W.bid[i] || W.zone[i] !== z) return false;
  const hit = nearest(i % N + 0.5, (i / N | 0) + 0.5, 2.2, curved);
  if (!hit) return false;
  const L = hit.seg.g.L, opts = SIZES[ZONES[z].k].map((s) => [s, s[2] * (0.3 + R2())]).sort((a, b) => b[1] - a[1]);
  for (const [[w, d]] of opts) {
    const fit = (s) => {
      const t = hit.seg.trim;
      if (s < 0 || s > L || t[0] > 0.05 && s < t[0] + w / 2 - 0.15 || t[1] > 0.05 && s > L - t[1] - w / 2 + 0.15) return null;
      const q = facing(hit, w, d, s);
      return q && !freeOk(q.x, q.y, w, d, q.rot, z) ? q : null;
    };
    let s = hit.s, q = fit(s);
    for (let e = 1; !q && e < 5; e++) q = fit(s = hit.s + (e % 2 ? 1 : -1) * Math.ceil(e / 2) * 0.35);
    if (!q) continue;
    for (let e = 0; e < 30; e++) {
      const n = fit(s - 0.07);
      if (!n) break;
      s -= 0.07;
      q = n;
    }
    grow(z, q.x - w / 2, q.y - d / 2, w, d, q.rot, 1, 1);
    return true;
  }
  return false;
}

var nAcc = 0, nRail = 0;
var homes = [];
var digs = [];
var quays = [];
// where goods leave: up to two thirds of the trucks go to a harbour instead of the highway
var abroad = (OUT) => quays.length && R2() < 0.66 * C2.eco.port ? quays[R2() * quays.length | 0] : { rt: OUT };
var works = [];
var shops = [];
var inds = [];
var wpick = (L, key2) => {
  if (!L.length) return null;
  let best = null;
  for (let i = 0; i < 2; i++) {
    const b = L[R2() * L.length | 0];
    if (!best || b[key2] > best[key2] && R2() < 0.7) best = b;
  }
  return best;
};
// the way out of the region
var out_ = () => {
  const n = gate(), a = n?.arms[0];
  return a ? { s: a.s, p: a.end ? a.s.g.L : 0, side: 0, out: 1 } : null;
};
var busy = (s) => (s.ld[0] + s.ld[1]) / ROADS[s.t].cap;

// ---- by train ----
// Stations with trains, and freight terminals joined to the region, worked out once a day. People within a walk of a
// station take the train to a station near where they are going, on the same line, when that is quicker than the drive
// (or when no road goes there at all). Works near a freight terminal send their goods away by rail.
let RS = { day: -1, st: [], fr: [] };
const WALK = 10, LOAD = 11;
function railStops() {
  if (RS.day === C2.day) return RS;
  const B = stations(), R = railed(B), at = (b) => ({ b, x: b.x + b.w / 2, y: b.y + b.d / 2, g: R.at.get(b.id) });
  RS = { day: C2.day, st: B.filter((b) => b.s === "station" && R.ok.has(b.id)).map(at), fr: B.filter((b) => b.s === "freight" && R.out.has(b.id)).map(at) };
  return RS;
}
function nearStop(L, b, r) {
  const x = b.x + (b.w || 0) / 2, y = b.y + (b.d || 0) / 2;
  let best = null, bd = r;
  for (const o of L) {
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best && { o: best, d: bd };
}
function byTrain(a, b) {
  const L = railStops().st;
  if (L.length < 2 || !a.id || !b.id) return null;
  const p = nearStop(L, a, WALK), q = p && nearStop(L, b, WALK);
  if (!q || p.o === q.o || p.o.g !== q.o.g) return null;
  // the walk at each end, a wait on the platform, and the ride
  return { p, q, mins: 3 + (p.d + q.d) * 0.85 + Math.hypot(p.o.x - q.o.x, p.o.y - q.o.y) * 1.25 / 3.2 * 0.62 };
}

function traffic_() {
  traffic();
}

function traffic() {
  const n = C2.fast ? 4 : 14, OUT = out_();
  for (let q = 0; q < n; q++) {
    let a, b, kind = "car", p = R2();
    if (p < 0.5) {
      a = wpick(homes, "pop");
      b = wpick(works, "job");
    } else if (p < 0.78) {
      a = wpick(homes, "pop");
      b = wpick(shops, "job");
    } else if (p < 0.9) {
      a = wpick(digs.length && R2() < 0.4 ? digs : inds, "job");
      b = R2() < 0.5 ? wpick(shops, "job") : abroad(OUT);
      kind = "truck";
    } else {
      a = { rt: OUT };
      b = wpick(R2() < 0.5 ? shops : works, "job");
    }
    if (!a || !b) continue;
    if (a.id && b.id && R2() < 0.5) {
      const b2 = p < 0.5 ? wpick(works, "job") : wpick(shops, "job");
      if (b2 && Math.hypot(b2.x - a.x, b2.y - a.y) < Math.hypot(b.x - a.x, b.y - a.y)) b = b2;
    }
    nAcc++;
    if (a.id && kind === "car" && R2() < avg(a, "transit") * (0.45 + 0.15 * (C2.eco.pol.transit || 0))) {
      // on the bus or the metro; or the train, where a station on the line is near both ends
      const t = byTrain(a, b);
      if (t) {
        t.p.o.b.rideAcc = (t.p.o.b.rideAcc || 0) + 1;
        t.q.o.b.rideAcc = (t.q.o.b.rideAcc || 0) + 1;
        nRail++;
      }
      if (p < 0.5) commuted(a, t ? Math.min(t.mins, 6 + 0.5 * (Math.abs(b.x - a.x) + Math.abs(b.y - a.y))) : 6 + 0.5 * (Math.abs(b.x - a.x) + Math.abs(b.y - a.y)));
      continue;
    }
    // some leave the car at home where parking costs money
    if (b.z === 4 || b.z === 6) if (R2() < C2.eco.park * 0.045) continue;
    const from = p < 0.5 ? a : null;
    // half the trips are the drive home
    if (R2() < 0.5) [a, b] = [b, a];
    // goods from works near a freight terminal leave by rail
    if (kind === "truck" && a.id && !b.id) {
      const t = nearStop(railStops().fr, a, LOAD);
      if (t) {
        t.o.b.frAcc = (t.o.b.frAcc || 0) + 1;
        continue;
      }
    }
    const tr = kind === "car" ? byTrain(a, b) : null;
    let r = route(a.rt, b.rt), mins = 3, sea = false;
    if (!r && a.id && b.id && a.net !== b.net && ferries.length) {
      const w = bySea(a, b);
      if (w) {
        r = w.legs;
        mins = w.mins;
        sea = true;
      }
    }
    if (r) for (const c of r) {
      const s = list[c >> 1];
      mins += s.g.L / ROADS[s.t].sp * 0.62 * (1 + 2.4 * clamp(busy(s) - 0.5, 0, 1.6));
    }
    // the train, if it beats the drive (people will put up with a little longer for no jams and no parking)
    if (tr && (!r || tr.mins < mins * 1.15)) {
      tr.p.o.b.rideAcc = (tr.p.o.b.rideAcc || 0) + 1;
      tr.q.o.b.rideAcc = (tr.q.o.b.rideAcc || 0) + 1;
      nRail++;
      if (from) commuted(from, tr.mins);
      continue;
    }
    if (!r) continue;
    for (const c of r) {
      const s = list[c >> 1];
      s.acc ||= [0, 0];
      s.acc[c & 1]++;
    }
    if (from) commuted(from, mins);
    if (!sea) call("path", a.id || 0, b.id || 0, kind);
  }
  if (nAcc >= 168) {
    const trips = C2.pop * 0.42 + C2.jobs * 0.25 + C2.tour * 0.4, k = trips / nAcc * 1.3;
    let tot = 0, bad = 0;
    for (const s of list) {
      const n2 = s.acc || [0, 0];
      for (const d of [0, 1]) s.ld[d] = lerp(s.ld[d], n2[d] * k, 0.4);
      s.acc = null;
      const l = (s.ld[0] + s.ld[1]) * s.g.L;
      if (s.ld[0] + s.ld[1] > 5) {
        tot += l;
        bad += l * clamp(busy(s) - 0.65, 0, 1);
      }
    }
    C2.flow = Math.round(100 * (1 - (tot ? bad / tot : 0)));
    // riders a day at each station, lorry loads a day at each freight terminal
    for (const o of railStops().st) {
      o.b.ride = lerp(o.b.ride || 0, (o.b.rideAcc || 0) * k / 2, 0.4);
      o.b.rideAcc = 0;
    }
    for (const o of railStops().fr) {
      o.b.fr = lerp(o.b.fr || 0, (o.b.frAcc || 0) * k, 0.4);
      o.b.frAcc = 0;
    }
    C2.byRail = lerp(C2.byRail || 0, nRail / nAcc, 0.4);
    nAcc = 0;
    nRail = 0;
    fresh.add("ld");
  }
}

// high taxes hurt more and more
const burdenOf = (p) => p > 9 ? 9 - p - (p - 9) ** 2 * 0.1 : 9 - p;
const util0 = (b) => !b.pw || !b.wa || !b.net;

function dayTick() {
  C2.day++;
  const d = C2.day;
  if (dirty.net) network();
  if (dirty.cov) coverage();
  if (dirty.lots) scanLots();
  if (d % 2 === 0) utilities();
  if (d % 5 === 1) environment();
  if (d % 5 === 3) value();
  let pop2 = 0, hap = 0, jobs = { C: 0, I: 0, O: 0 }, cap = 0, hc = { health: 0, edu1: 0, edu2: 0, edu3: 0 };
  homes = [];
  works = [];
  shops = [];
  inds = [];
  let tour = 0, beds = 0, trashOver = C2.util.tr[1] < C2.util.tr[0] ? 1 - C2.util.tr[1] / C2.util.tr[0] : 0;
  for (const b of C2.b.values()) if (b.s && live(b)) {
    const c = S[b.s];
    if (c.cap) hc[c.cov[0]] += c.cap * (C2.eco.fund[c.c] || 100) / 100;
    if (c.tour && !(c.dock && !berthOf(b).ok)) tour += c.tour;
    if (c.beds) beds++;
  }
  const E = C2.eco, soft = E.in;
  E.sights = tour;
  E.beds = beds;
  digs = [];
  quays = [];
  for (const b of C2.b.values()) if (b.s === "harbour" && live(b) && b.eff > 0.2 && b.rt) quays.push(b);
  const capf = (k) => hc[k] ? clamp(hc[k] / Math.max(1, C2.pop * (k === "health" ? 0.9 : k === "edu1" ? 0.55 : k === "edu2" ? 0.5 : 0.6)), 0, 1) : 0;
  C2.capf = { health: capf("health"), edu1: capf("edu1"), edu2: capf("edu2"), edu3: capf("edu3") };
  const unemp = C2.workers ? clamp(1 - C2.employed / C2.workers, 0, 1) : 0, emp = C2.jobs ? clamp(C2.workers / C2.jobs, 0, 1) : 0;
  let eduSum = 0, worst = {};
  const far = gate()?.arms[0].s.cm;
  for (const b of C2.b.values()) {
    if (b.fire) continue;
    if (b.bt < 1) {
      b.bt = Math.min(1, b.bt + (b.s ? 0.2 : 0.12 + 0.25 / (b.w * b.d)));
      if (b.bt >= 1) {
        call("changed", b);
        dirty.cov ||= !!b.s;
      } else continue;
    }
    if (b.s && !S[b.s].home) {
      const n = S[b.s].jobs;
      if (n) {
        // the city's own mines and works take on staff like any other employer
        b.job += clamp((b.pw && b.wa ? n : n * 0.3) * clamp(emp * 1.15, 0.15, 1) - b.job, -n * 0.02, n * 0.03);
        jobs.I += b.job;
        if ((d + b.id) % 4 === 0) {
          const pr = S[b.s].rig ? b.piped ? b.job < n * 0.4 && b.age > 40 ? "workers" : "" : "pipe" : S[b.s].stop && !railed(stations()).ok.has(b.id) ? S[b.s].stop > 1 ? "freight" : "rail" : !b.net && !S[b.s].stop || S[b.s].make && b.net !== far && !quays.some((q) => q.net === b.net) ? "road" : S[b.s].dock && !berthOf(b).ok ? "sea" : !b.pw ? "power" : !b.wa ? "water" : b.job < n * 0.4 && b.age > 40 ? "workers" : "";
          b.age = (b.age || 0) + 1;
          if (pr !== b.prob) {
            b.prob = pr;
            call("changed", b);
          }
        }
        if (b.rt) {
          works.push(b);
          if (S[b.s].make || b.s === "depot") digs.push(b);
        }
      }
      continue;
    }
    const cp = capOf(b);
    if (b.ab) {
      if (R2() < 0.012) {
        removeB(b);
      }
      continue;
    }
    if ((d + b.id) % 4 === 0) {
      const gr = clamp((C2.pop - 90) / 260, 0, 1), t = {};
      const util = (b.pw ? 0 : -34) + (b.wa ? 0 : -34) + (b.net ? 0 : -30), sew = C2.sew > 1.02 ? -Math.min(16, (C2.sew - 1) * 26) * gr : 0;
      b.trash = clamp(b.trash + (trashOver * gr > 0.02 ? trashOver * gr * 4 : -8), 0, 40);
      const cs = (k) => avg(b, k) * (C2.capf[k] ?? 1);
      let h;
      if (b.z <= 2 || b.s) {
        const big = C2.pop > 350 ? 1 : C2.pop / 350;
        t.Parks = avg(b, "park") * 16;
        t.Health = cs("health") * 15 - 5 * big;
        t.Schools = cs("edu1") * 9 + cs("edu2") * 5 + cs("edu3") * 4 - 4 * big;
        t.Police = -avg(b, "crime") * 34;
        t["Fire cover"] = avg(b, "fire") * 6 - 3 * big;
        t.Transit = avg(b, "transit") * 6;
        t.Pollution = -avg(b, "pol") * 52;
        t.Noise = -avg(b, "noise") * 20;
        t.Garbage = -b.trash * 0.5;
        t.Sewage = sew;
        t.Utilities = util;
        const rise = Math.max(0, C2.tax.R - E.felt.R);
        t.Taxes = burdenOf(E.felt.R) * 2.4;
        t["Tax rise"] = -Math.min(9, rise * 1.5);
        t.Rent = clamp((1.08 - E.rent * (0.62 + (b.val ?? 0.5) * 0.76) / (E.wage * (0.9 + b.lv * 0.04))) * 20, -16, 6) * soft;
        t.Wages = clamp((E.wage - 1) * 14, -8, 8) * soft;
        t.Commute = clamp((24 - (b.com ?? E.com)) * 0.4, -14, 4) * soft;
        t.Illness = -clamp((E.sick - 0.04) * 60, 0, 12) * soft;
        t.Jobs = -unemp * 34 + (unemp < 0.06 ? 4 : 0);
        t.Traffic = (C2.flow - 86) * (0.22 - 0.08 * soft);
        h = 52;
        for (const k in t) h += t[k];
      } else {
        const zk = b.z <= 4 ? "C" : b.z === 5 ? "I" : "O";
        t.Taxes = burdenOf(E.felt[zk]) * 2.6;
        t["Tax rise"] = -Math.min(9, Math.max(0, C2.tax[zk] - E.felt[zk]) * 1.5);
        t.Wages = clamp((1 - E.wage) * 14, -9, 7) * soft;
        t.Economy = (E.cyc - 1) * 50 * soft;
        t.Staff = clamp((E.prod - 1) * 26, -9, 7) * soft;
        if (b.z !== 5) t.Rent = clamp((1.05 - E.rent * (0.7 + (b.val ?? 0.5) * 0.6)) * 10, -9, 4) * soft;
        t.Utilities = util;
        t.Workers = (emp - 0.75) * 50;
        t.Traffic = (C2.flow - 84) * 0.3;
        t.Garbage = -b.trash * 0.4;
        t.Crime = -avg(b, "crime") * 26;
        t["Fire cover"] = avg(b, "fire") * 7 - 2;
        if (b.z <= 4) {
          t.Location = avg(b, "value") * 22 - 5;
          t.Visitors = Math.min(10, C2.tour / 90);
          t.Customers = clamp((E.cust - 1) * 16, -12, 9) * soft;
          t.Supplies = clamp((Math.min(1.15, E.goods) - 0.75) * 14, -8, 4) * soft;
          if (b.z === 4) t.Parking = -E.park * 1.1;
          t.Noise = 0;
        } else if (b.z === 5) {
          t.Skills = C2.edu * 14;
          t.Materials = E.local * 7;
          t.Tolls = -E.toll * 0.7;
        }
        else {
          t.Skills = C2.edu * 26 - 8;
          t.Location = avg(b, "value") * 18 - 5;
        }
        t.Sewage = sew;
        h = 56;
        for (const k in t) h += t[k];
      }
      b.hap = lerp(b.hap, clamp(h + (C2.hBonus || 0), 0, 100), util < 0 ? 0.25 : 0.13);
      b.t = t;
      b.val = avg(b, "value");
      if (util < 0 || b.hap < 16) b.bad += 1;
      else b.bad = Math.max(0, b.bad - 2);
      const pr = !b.net ? "road" : !b.pw ? "power" : !b.wa ? "water" : b.trash > 22 ? "trash" : sew < -8 && b.id % 4 === 0 ? "sewage" : b.z > 2 && emp < 0.55 && b.id % 3 === 0 ? "workers" : b.hap < 24 ? "sad" : "";
      if (pr !== b.prob) {
        b.prob = pr;
        call("changed", b);
      }
      if (pr) worst[pr] = (worst[pr] || 0) + 1;
      if (b.bad > 22 && d > 60) {
        b.ab = 1;
        b.pop = b.job = 0;
        b.prob = "left";
        call("changed", b);
        continue;
      }
      const lvlNeed = [0, 0, 33, 46, 59, 72][b.lv + 1] ?? 999, sc = b.z ? score(b) : 0;
      b.sc = sc;
      b.need = b.lv < 5 ? lvlNeed : 0;
      const full = (b.z <= 2 ? b.pop : b.job) > cp * 0.62;
      if (b.z && b.lv < 5 && sc > lvlNeed && full && b.hap > 42 && R2() < 0.12) {
        const t0 = tier(b.lv);
        b.lv++;
        call(tier(b.lv) !== t0 ? "remodel" : "changed", b, 1);
      } else if (b.z && b.lv > 1 && sc < lvlNeed - 30 && R2() < 0.02) {
        const t0 = tier(b.lv);
        b.lv--;
        call(tier(b.lv) !== t0 ? "remodel" : "changed", b, -1);
      }
    }
    if (b.z <= 2 || b.s) {
      const want = cp * clamp(lerp(0.25 + b.hap / 70, 0.22 + b.hap / 80, soft), 0, 1) * (C2.dem.R > -20 ? 1 : 0.85);
      b.pop += clamp(want - b.pop, -cp * (util0(b) ? 0.02 : 8e-3), cp * (b.pop < cp * 0.35 ? 0.05 : 0.02));
      if (b.pop < 0) b.pop = 0;
      pop2 += b.pop;
      hap += b.hap * b.pop;
      eduSum += b.pop * (avg(b, "edu1") * C2.capf.edu1 * 0.4 + avg(b, "edu2") * C2.capf.edu2 * 0.35 + avg(b, "edu3") * C2.capf.edu3 * 0.25);
      if (b.rt) homes.push(b);
      cap += cp;
    } else {
      b.job += clamp(cp * clamp(0.3 + b.hap / 75, 0, 1) - b.job, -cp * (util0(b) ? 0.03 : 9e-3), cp * (b.job < cp * 0.35 ? 0.1 : 0.025));
      jobs[b.z <= 4 ? "C" : b.z === 5 ? "I" : "O"] += b.job;
      if (b.rt) {
        works.push(b);
        if (b.z <= 4) shops.push(b);
        if (b.z === 5) inds.push(b);
      }
    }
    const risk = (b.z === 5 ? 2.2 : 1) * (1 - avg(b, "fire") * 0.85) * (1 - 0.5 * (E.pol.smoke || 0)) * Math.sqrt(b.w * b.d);
    if (C2.pop > 260 && d > 150 && R2() < 135e-7 * risk * (C2.hard || 1)) ignite(b);
  }
  C2.pop = Math.round(pop2);
  C2.jobsBy = jobs;
  C2.jobs = Math.round(jobs.C + jobs.I + jobs.O);
  C2.workers = Math.round(pop2 * 0.52 * (1 - clamp(E.sick - 0.03, 0, 0.3) * soft));
  C2.employed = Math.min(C2.workers, C2.jobs);
  C2.happy = pop2 ? hap / pop2 : 60;
  C2.edu = lerp(C2.edu, pop2 ? eduSum / pop2 : 0, 0.05);
  C2.worst = worst;
  C2.homes = cap;
  C2.stats.best = Math.max(C2.stats.best, C2.pop);
  economy(homes);
  demand(jobs);
  const spd = 1 + Math.sqrt(C2.pop) / 26;
  for (const [z, k] of [[1, "R"], [2, "R"], [3, "C"], [4, "C"], [5, "I"], [6, "O"]]) {
    const D = C2.dem[k];
    if (D <= 4) continue;
    let n = D / 100 * spd * (C2.pop < 120 ? 1.5 : 0.6);
    while (n > 0) {
      if (R2() < n) tryGrow(z);
      n--;
    }
  }
  traffic();
  budget();
  if (d % 30 === 0) monthEnd();
  level();
}

function score(b) {
  const a = (k) => avg(b, k) * (C2.capf?.[k] ?? 1), v = avg(b, "value") * 100;
  if (b.z <= 2) return v * 0.62 + (a("edu1") * 10 + a("edu2") * 9 + a("edu3") * 8 + a("health") * 9 + a("police") * 5 + a("fire") * 4);
  if (b.z <= 4) return v * 0.6 + Math.min(16, C2.pop / 900) + a("transit") * 10 + a("fire") * 6 + a("police") * 6 + C2.edu * 14 + Math.min(8, C2.tour / 120);
  if (b.z === 5) return 18 + C2.edu * 42 + a("fire") * 12 + a("transit") * 8 + Math.min(14, C2.pop / 1200) + v * 0.12;
  return v * 0.42 + C2.edu * 46 + a("transit") * 10 + a("fire") * 5 + a("police") * 5;
}

function demand(j) {
  const w = C2.workers, D = C2.dem, tj = C2.jobs, oShare = clamp(C2.edu * 0.75 - 0.05, 0, 0.42), E = C2.eco, k1 = (v, m) => (v - 1) * m * E.in, cT = w * 0.36 * (1 + k1(E.spend, 0.8)) + C2.tour * 0.25 + 8, oT = w * oShare, iT = w * (0.66 - oShare * 0.9) + 12;
  const tx3 = (k, m) => (9 - E.felt[k] - Math.max(0, C2.tax[k] - E.felt[k]) * 0.3) * m;
  const s = (a, b) => D[a] = lerp(D[a], clamp(b, -100, 100), C2.pop < 300 ? 0.12 : 0.04);
  s("R", 62 * Math.exp(-C2.pop / 260) + 105 * (tj * 1 - w) / (w + 60) + (C2.happy - 48) * 0.75 + 12 + tx3("R", 5) - (C2.homes > C2.pop * 1.25 + 60 ? 30 : 0) + k1(E.wage, 40) - k1(E.rent, 30));
  s("C", 115 * (cT - j.C) / (cT * 0.45 + 10) + tx3("C", 5) + k1(E.cyc, 60));
  s("I", 115 * (iT - j.I) / (iT * 0.45 + 12) + tx3("I", 5) + k1(E.cyc, 100) - k1(E.wage, 25) - E.toll * 1.5);
  s("O", C2.lvl < 5 ? 0 : 115 * (oT - j.O) / (oT * 0.45 + 14) + tx3("O", 5) + k1(E.cyc, 80));
}

function budget() {
  const m = monthly();
  C2.inc = m;
  const k = 1 / 30;
  for (const a in m) if (a !== "net" && m[a]) earn(m[a] * k, a);
}

function monthEnd() {
  for (const l of C2.loans) {
    l.left--;
    if (l.left <= 0 && l.end) {
      earn(-l.end, "loans");
      call("notify", `A city bond has come due. §${l.end.toLocaleString("en-US")} paid back.`, "", "bond");
    } else if (l.left === 6 && l.end) call("notify", `A bond of §${l.end.toLocaleString("en-US")} comes due in six months. Have the money ready.`, "warn", "bond");
  }
  C2.loans = C2.loans.filter((l) => l.left > 0);
  C2.hist.push([C2.day, C2.pop, Math.round(C2.money), Math.round(C2.happy), Math.round(C2.inc.net || 0), C2.flow]);
  if (C2.hist.length > 240) C2.hist.shift();
  C2.last = C2.month;
  C2.month = {};
  advise();
  if (C2.money < -5e3 && !C2.sandbox && C2.loans.length < 3) warn("broke", "The treasury is empty. Take a loan or cut spending in the Budget panel.", "bad");
  C2.hBonus = 0;
  for (const b of C2.b.values()) if (b.s && S[b.s].happy && live(b)) C2.hBonus += S[b.s].happy;
  if (C2.disasters && C2.pop > 2500 && R2() < 0.03) call("disaster", R2.pick(["tornado", "meteor", "quake"]));
}

function warn(k, text, tone2) {
  if (warned[k] && C2.day - warned[k] < 240) return;
  warned[k] = C2.day;
  call("notify", text, tone2, k);
}

function advise() {
  const u = C2.util, w = C2.worst || {}, n = C2.b.size || 1;
  if (u.pw[0] > u.pw[1] * 0.92 && u.pw[0] > 3) warn("pw", u.pw[0] > u.pw[1] ? "Parts of the city have no power. Build another plant." : "Power is nearly maxed out.", "bad");
  if (u.wa[0] > u.wa[1] * 0.92 && u.wa[0] > 10) warn("wa", u.wa[0] > u.wa[1] ? "Taps are running dry. Add a water tower or pump." : "Water supply is nearly maxed out.", "bad");
  if (C2.sew > 1.02 && C2.pop > 100) warn("se", "Sewage is backing up. Build a sewage works.", "bad");
  if (C2.pop > 100 && u.tr[0] > 10 && u.tr[0] > u.tr[1]) warn("tr", "Garbage is piling up. Build a landfill.", "bad");
  if (C2.flow < 70) warn("tf", "Drivers are stuck in jams. Upgrade the busiest roads, add a roundabout or a flyover, or build transit.", "bad");
  if (C2.workers > 80 && C2.employed < C2.workers * 0.82) warn("jb", "Unemployment is rising. Zone more shops, industry or offices.", "bad");
  if ((C2.inc.net || 0) < 0 && C2.day > 90) warn("mn", "The city is losing money each month. Check the Budget panel.", "bad");
  const E = C2.eco;
  if (C2.pop > 900 && E.in > 0.4) {
    if (E.com > 38) warn("cm", `The average trip to work takes ${Math.round(E.com)} minutes. Bring jobs closer to homes, or speed up the roads.`, "warn");
    if (E.burden > 1.35) warn("rn", "Rents are eating up people's pay. Zone more homes to bring them down.", "warn");
    if (E.sick > 0.11) warn("sk", "Many people are off sick. Look at smoke, garbage and health care.", "bad");
  }
  if (C2.pop > 900 && avgPop("pol") > 0.16) warn("po", "Smoke is drifting over homes. Plant trees or move industry away.", "bad");
}

var avgPop = (k) => {
  let s = 0, p = 0;
  for (const b of homes) {
    s += avg(b, k) * b.pop;
    p += b.pop;
  }
  return p ? s / p : 0;
};

function level() {
  while (C2.lvl < LEVELS.length && C2.pop >= LEVELS[C2.lvl][0]) {
    C2.lvl++;
    const L = LEVELS[C2.lvl - 1];
    if (!C2.sandbox) C2.money += L[2];
    call("level", C2.lvl, L);
  }
}

function prime() {
  network();
  coverage();
  scanLots();
  utilities();
  environment();
  value();
  environment();
  value();
}

function fill(lvAt, share = 1) {
  network();
  scanLots();
  for (let z = 1; z <= 6; z++) {
    let miss = 0;
    const n0 = C2.b.size;
    while (miss < 160 && lots[z].length && C2.b.size - n0 < 2400) {
      const n = C2.nid;
      if (tryGrow(z)) {
        const b = C2.b.get(n);
        if (b) {
          b.lv = clamp(Math.round(lvAt(b)), 1, 5);
          b.bt = 1;
          if (z <= 2) b.pop = capOf(b) * 0.85 * share;
          else b.job = capOf(b) * 0.85 * share;
          call("remodel", b, 0);
        }
      } else miss++;
      if (n % 40 === 0) scanLots();
    }
    scanLots();
  }
  prime();
}

export { fresh, R2, SIZES, advise, avgPop, budget, coverage, dayTick, demand, dist, environment, fill, grow, homes, inds, level, lots, monthEnd, nAcc, network, okLot, prime, radial, roadSpread, scanLots, score, shops, tmpA, tmpB, traffic, traffic_, tryGrow, utilities, value, warn, wet, wetV, windAt, works, wpick };
