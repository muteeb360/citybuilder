// Brightwater: econ.js
// The slow side of the simulation: wages, rents, commutes, health, trade, tourism and contracts. Nothing here
// jumps. Every number has a place it is heading for and moves a little towards it each day. Worker only,
// except for the state itself (C2.eco), which the page shows.
//
// C2.eco belongs to the worker. C2.deal holds what the player decides (what to sell, tolls) and belongs to the page.
import { N, clamp, fbm, idx, inMap, lerp, rng } from "./util.js";
import { W } from "./world.js";
import { GOODS, MARKET, S, TOWNS } from "./catalog.js";
import { gate, list } from "./net.js";
import { berthOf, waters } from "./nav.js";
import { groups, links } from "./grid.js";
import { railed } from "./rail.js";
import { C2, avg, call, dirty, earn, live, monthly, poolAt } from "./city.js";

let R = rng(3);
export const reseed = () => {
  R = rng(C2.seed + 11 + C2.day);
  sums = null;
};

// moves a towards b; t is roughly how many days it takes to get most of the way
const go = (a, b, t) => {
  const v = a + (b - a) * 2 / t;
  return Math.abs(b - v) < 1e-4 ? b : v;
};
// averages over homes, worked out every few days
let sums = null;
const out = () => gate()?.arms[0].s.cm;

// A city from before this update starts with its taxes and services already settled, and meets the new rules over a year.
export function settleIn(old) {
  const e = C2.eco;
  for (const k in C2.tax) e.paid[k] = e.felt[k] = C2.tax[k];
  for (const k in C2.fund) e.fund[k] = C2.fund[k];
  for (const k in C2.pol) e.pol[k] = C2.pol[k] ? 1 : 0;
  if (old) {
    e.in = 0;
    e.tour = C2.tour || 0;
  }
}

// what the player has set, followed at the pace of real life
function follow() {
  const e = C2.eco, D = C2.deal;
  for (const k in C2.tax) {
    e.paid[k] = go(e.paid[k], C2.tax[k], 75);
    e.felt[k] = go(e.felt[k], C2.tax[k], 110);
  }
  let moved = 0;
  for (const k in C2.fund) {
    const v = go(e.fund[k], C2.fund[k], 60);
    moved = Math.max(moved, Math.abs(v - e.fund[k]));
    e.fund[k] = v;
  }
  if (moved > 0.02 && C2.day % 6 === 0) dirty.cov = true;
  for (const k in C2.pol) e.pol[k] = go(e.pol[k] || 0, C2.pol[k] ? 1 : 0, 70);
  e.toll = go(e.toll, D.toll || 0, 60);
  e.park = go(e.park, D.park || 0, 60);
  e.in = Math.min(1, e.in + 1 / 360);
}

// The regional economy: long waves with smaller ones on top. 1 is normal.
export const cycle = (d) => {
  const x = d / 560 + (C2.seed % 97);
  return clamp(1 + fbm(x, 0.5, 71, 2) * 0.28, 0.8, 1.2);
};

function average(homes) {
  let p = 0, val = 0, pol = 0, crime = 0, park = 0, noise = 0, trash = 0;
  for (const b of homes) {
    const n = b.pop;
    p += n;
    val += avg(b, "value") * n;
    pol += avg(b, "pol") * n;
    crime += avg(b, "crime") * n;
    park += avg(b, "park") * n;
    noise += avg(b, "noise") * n;
    trash += (b.trash || 0) * n;
  }
  p ||= 1;
  sums = { val: val / p, pol: pol / p, crime: crime / p, park: park / p, noise: noise / p, trash: trash / p };
}

// Wages, rents, health and spending. Each one pulls on the others.
function society(homes) {
  const e = C2.eco, small = clamp(C2.pop / 900, 0, 1);
  if (!sums || C2.day % 5 === 2) average(homes);
  const a = sums, tight = C2.workers ? clamp(C2.jobs / C2.workers, 0.4, 1.6) : 1, free = C2.homes ? clamp(1 - C2.pop / C2.homes, 0, 1) : 0.2;
  const was = e.cyc;
  e.cyc = lerp(1, cycle(C2.day), small);
  if (C2.pop > 600) for (const [l, up, text, tone] of [[1.08, 1, "The region is booming. Prices, wages and demand are on the rise.", "good"], [0.92, 0, "A slump has hit the region. Trade and tax income will dip for a while.", "warn"]]) if (up ? was < l && e.cyc >= l : was > l && e.cyc <= l) call("notify", text, tone, "cycle");
  e.wage = go(e.wage, clamp(1 + ((tight - 1) * 0.42 + (C2.edu - 0.33) * 0.4 + (e.cyc - 1) * 0.6) * small, 0.6, 1.8), 150);
  e.rent = go(e.rent, clamp(1 + ((a.val - 0.5) * 0.9 + clamp((0.14 - free) * 2, -0.3, 0.4) + (e.wage - 1) * 0.5) * small, 0.45, 2), 160);
  const cs = C2.capf?.health || 0;
  e.sick = go(e.sick, clamp(0.02 + (a.pol * 0.42 + (1 - cs) * 0.045 + a.trash * 0.004 + clamp(C2.sew - 1, 0, 1) * 0.05 + clamp(e.com - 35, 0, 40) * 8e-4) * small, 0.01, 0.35), 90);
  e.burden = e.rent * (0.62 + a.val * 0.76) / e.wage;
  e.prod = go(e.prod, clamp(1 + ((24 - e.com) * 0.006 - (e.sick - 0.035) * 1.1 + (C2.edu - 0.33) * 0.25 + (C2.happy - 60) * 2.5e-3) * small, 0.55, 1.35), 60);
  const emp = C2.workers ? C2.employed / C2.workers : 1;
  // money people have left after rent and tax
  e.spend = go(e.spend, clamp(e.wage * (0.4 + emp * 0.6) * (1.32 - 0.32 * e.burden) * (1.09 - e.paid.R * 0.01) * (0.7 + 0.3 * e.cyc), 0.35, 1.9), 70);
  const needC = C2.jobsBy?.C || 0, buyers = C2.workers * 0.36 * e.spend + C2.tour * 0.25 + 8;
  e.cust = go(e.cust, clamp(buyers / Math.max(12, needC), 0.4, 1.6), 45);
  // visitors come for the sights, and stay away from smoke, crime and jams
  const charm = clamp(0.72 + a.park * 0.4 + (C2.happy - 50) * 0.008 - a.pol * 1.3 - a.crime * 0.7 - clamp(80 - C2.flow, 0, 60) * 0.004 - e.toll * 0.03, 0.2, 1.4);
  e.charm = charm;
  const byTrain = [...C2.b.values()].filter((b) => b.s === "station" && b.st && railed([...C2.b.values()].filter((q) => q.st)).out.has(b.id)).length;
  e.tour = go(e.tour, (e.sights || 0) * lerp(1, charm, e.in) * lerp(1, e.cyc, 0.5) * (1 + Math.min(0.3, byTrain * 0.12)), 130);
  C2.tour = e.tour;
}

// average of a home's trips to work, kept per building and for the city; m is in minutes
export function commuted(b, m) {
  const e = C2.eco;
  b.com = lerp(b.com ?? e.com, m, 0.4);
  e.com = lerp(e.com, m, 1 / 220);
}

// ---- goods ----
const season = (d) => [0.25, 0.25, 0.4, 0.7, 1, 1.2, 1.5, 1.9, 2, 1.5, 0.8, 0.4][Math.floor((d + 90) / 30) % 12] / 0.992;

// how rich the spot is: trees around a forestry camp, clean flat soil for a farm, the mineral for a mine
export function yieldOf(b) {
  const c = S[b.s];
  if (c.wood) {
    let n = 0;
    const cx = b.x + b.w / 2, cy = b.y + b.d / 2;
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
      const u = Math.floor(cx + x), v = Math.floor(cy + y);
      if (x * x + y * y < 66 && inMap(u, v)) n += W.tree[idx(u, v)];
    }
    return clamp(n / 190, 0, 1.25);
  }
  if (c.crop) return clamp(1.08 - avg(b, "pol") * 2.4, 0.1, 1.08);
  return 1;
}

function add(g, n) {
  const e = C2.eco;
  e.stock[g] = (e.stock[g] || 0) + n;
}

export const price = (g) => GOODS[g].p * (C2.eco.px[g] ?? 1);

function trade() {
  const e = C2.eco, D = C2.deal, way = out(), T = e.today = { sale: 0, buy: 0, duty: 0, grid: 0, data: 0 };
  const plants = [], has = {};
  let store = 0;
  let mined = 0, caught = 0, gone = 0;
  for (const b of C2.b.values()) if (b.s && live(b)) {
    const c = S[b.s];
    has[b.s] = (has[b.s] || 0) + 1;
    if (c.make || c.earn) plants.push([b, c]);
    store += c.store || 0;
  }
  const depot = has.depot, cap = 300 + (depot || 0) * 900 + (has.harbour || 0) * 1500 + (has.freight || 0) * 1200, made = {}, wants = {}, due = new Set(e.deals.map((o) => o.g)); // goods promised to another town are not used up at home
  // harbours at work: ships take what trucks would, at better prices and in bigger loads
  const ports = new Set();
  let big = 0;
  for (const b of C2.b.values()) if (b.s === "harbour" && live(b) && b.net && berthOf(b).ok) {
    const n = clamp(b.job / S.harbour.jobs, 0, 1) * (b.pw && b.wa ? 1 : 0.15);
    b.out = 0;
    b.eff = n;
    big += n;
    if (n > 0.05) ports.add(b.net);
  }
  // oil pipes: which wells, rigs and works are joined, and whether their pipes reach a way out
  const pipes = links("oil"), gang = pipes.E.length ? groups(pipes.E) : new Map(), exits = new Set();
  for (const [k, g] of gang) if (k[0] === "r" && (+k.slice(1) === way || ports.has(+k.slice(1)))) exits.add(g);
  // oil, fuel and plastics can wait in tanks for a better price
  const roomFor = (g) => cap + (g === "oil" || g === "fuel" || g === "plastics" ? store : 0);
  // freight terminals that trains can reach from the region: like a small harbour each
  const R2 = railed([...C2.b.values()].filter((b) => b.s && S[b.s].stop && live(b)).map((b) => (b.st = S[b.s].stop, b)));
  let rail = 0;
  for (const b of C2.b.values()) if (b.s === "freight" && b.net && R2.out.has(b.id)) {
    const n = clamp(b.job / S.freight.jobs, 0, 1) * (b.pw && b.wa ? 1 : 0.15);
    b.eff = n;
    rail += n;
    if (n > 0.05) ports.add(b.net);
  }
  e.rail = rail;
  const ship = Math.min(1, big + rail * 0.5), open = way || ports.size, full = depot || ship > 0.3;
  e.ports = big;
  e.port = go(e.port || 0, ship, 30);
  // raw materials first, then the works that use them
  plants.sort((p, q) => (p[1].use ? 1 : 0) - (q[1].use ? 1 : 0) || (p[1].late ? 1 : 0) - (q[1].late ? 1 : 0));
  const way2 = (b, c) => {
    const g = gang.get("b" + b.id), out2 = g !== void 0 && exits.has(g);
    if (c.rig) return (b.piped = out2 ? 1 : ports.size ? 2 : 0) ? b.piped > 1 ? 0.85 : 1 : 0;
    b.piped = out2 ? 1 : 0;
    return b.net && (b.net === way || ports.has(b.net)) ? c.pool && out2 ? 1.1 : 1 : 0;
  };
  for (const [b, c] of plants) {
    const staff = c.jobs ? clamp(b.job / c.jobs, 0, 1) : 1, eff = staff * (b.pw && b.wa ? 1 : 0.15) * way2(b, c) * lerp(1, e.prod, 0.8);
    if (c.earn) {
      T.data += b.out = c.earn * eff * (0.55 + C2.edu) * lerp(1, e.cyc, 0.6);
      continue;
    }
    const good = c.ore ? MINERALS[b.v] : c.make[0];
    let n = (c.ore ? GOODS[good].dig : c.make[1]) * eff;
    if (c.wood || c.crop) {
      if (b.yield === void 0 || (C2.day + b.id) % 20 === 0) b.yield = yieldOf(b);
      n *= b.yield * (c.crop ? season(C2.day) : 1);
    }
    if (good === "fish") {
      const s = e.fish ?? 1, sea = waters() * 0.25;
      n *= berthOf(b).ok ? Math.min(1, s * 1.5) : 0;
      // what the water can feed: a quarter grows back in a month at best
      caught += n;
      b.sea = sea;
    }
    if (c.ore) {
      const d = W.dep[b.dep ??= under(b)];
      const left = d ? d.amt - (e.dug[b.dep] || 0) : 0;
      if (left <= 0) {
        if (n > 0 && !e.done[b.id]) {
          e.done[b.id] = 1;
          call("notify", `The ${GOODS[good].n.toLowerCase()} has run out at one of your mines. Bulldoze it and dig elsewhere.`, "warn", "dug");
        }
        n = 0;
      }
      n = Math.min(n, left * 30);
      e.dug[b.dep] = (e.dug[b.dep] || 0) + n / 30;
      mined += n;
    }
    if (c.pool === "oil") {
      const i = b.pl ??= poolAt(b.x + b.w / 2, b.y + b.d / 2, "oil").i ?? -1, left = i < 0 ? 0 : W.pools[i].amt - (e.oil[i] || 0);
      if (left <= 0) {
        if (n > 0 && !e.done[b.id]) {
          e.done[b.id] = 1;
          call("notify", `The oil has run out under one of your ${c.rig ? "rigs" : "wells"}. Bulldoze it and drill elsewhere.`, "warn", "dug");
        }
        n = 0;
      } else {
        // the last fifth of a field comes up slowly
        n = Math.min(n * clamp(left / W.pools[i].amt * 5, 0.3, 1), left * 30);
        e.oil[i] = (e.oil[i] || 0) + n / 30;
      }
    }
    for (const g in c.use) {
      // what the city does not have is bought in at a mark-up
      const need = c.use[g] * eff / 30, alt = c.alt?.[g], own = due.has(g) ? 0 : Math.min(need, e.stock[g] || 0), two = alt && !due.has(alt) ? Math.min(need - own, e.stock[alt] || 0) : 0;
      e.stock[g] = (e.stock[g] || 0) - own;
      if (two) e.stock[alt] -= two;
      if (alt) wants[alt] = (wants[alt] || 0) + c.use[g] * eff * 0.5;
      T.buy += (need - own - two) * 30 * price(g) * (1.2 - 0.16 * e.port);
      wants[g] = (wants[g] || 0) + c.use[g] * eff;
    }
    b.out = n;
    made[good] = (made[good] || 0) + n;
    add(good, n / 30);
  }
  e.made = made;
  if (caught || (e.fish ?? 1) < 1) sea(caught);
  // contracts come first
  for (const o of e.deals) if (o.g !== "power") {
    const n = Math.min(e.stock[o.g] || 0, o.qty - o.done);
    if (n > 0) {
      o.done += n;
      e.stock[o.g] -= n;
      T.deal = (T.deal || 0) + n * o.price * 30;
    }
  }
  // the rest is sold, unless the player keeps it; own works get a month's reserve
  for (const g in GOODS) {
    if (!GOODS[g].dig && !made[g] && !e.stock[g]) continue;
    const have = e.stock[g] || 0, most = roomFor(g), keep = D.hold[g] ? most : Math.min(most, wants[g] || 0), n = open ? Math.max(0, have - keep) : 0;
    if (n > 0) {
      const all = have - keep > 60 && !D.hold[g] ? Math.max(have / 25, (made[g] || 0) / 30 * 1.5) : n, q = Math.min(n, all);
      e.stock[g] = have - q;
      T.sale += q * 30 * price(g) * (full ? 1 : 0.7) * (1 + 0.15 * e.port);
      gone += q * 30;
      e.sold[g] = lerp(e.sold[g] || 0, q * 30, 0.06);
    } else e.sold[g] = lerp(e.sold[g] || 0, 0, 0.06);
    if (e.stock[g] > most + 60) e.stock[g] = most + 60;
  }
  // private factories make everyday goods; the city's shops sell them and the rest leaves by truck
  const J = C2.jobsBy || {}, mk = (J.I || 0) * 0.5 * e.prod, use = (J.C || 0) * 0.42 * Math.max(0.5, e.cust) + 1;
  e.goods = go(e.goods, clamp(mk / use + 0.25 * e.port, 0, 2), 60);
  e.shipped = go(e.shipped || 0, ship ? (gone + Math.max(0, mk - use)) * (0.5 + 0.5 * ship) : 0, 30);
  if (big) for (const b of C2.b.values()) if (b.s === "harbour" && b.eff) b.out = e.shipped * b.eff / big;
  if (open) T.duty = Math.max(0, mk - use) * price("goods") * 0.03 * (full ? 1.4 : 1) * (1 + 0.8 * e.port);
  e.local = go(e.local, clamp(mined / Math.max(60, (J.I || 0) * 0.5), 0, 1), 90);
  power(has, T);
  fees(T);
  for (const k of ["sale", "buy", "duty", "grid", "data", "toll", "parking", "deal"]) e.flow[k] = go(e.flow[k] || 0, T[k] || 0, 10);
}
// The shoal feeding in these waters: e.fish is 1 when nobody fishes. It grows back fastest at half.
function sea(n) {
  const e = C2.eco, was = e.fish ?? 1, all = Math.max(200, waters() * 0.25);
  e.fish = clamp(was + (0.3 * was * (1 - was) + 0.004 - n / all) / 30, 0.04, 1);
  if (was >= 0.35 && e.fish < 0.35) call("notify", "The sea is being overfished and catches are falling. Close a fishing harbour for a while, or let fewer boats out.", "warn", "fish");
  if (was < 0.6 && e.fish >= 0.6) call("notify", "The fish are back. Nets are full again.", "good", "fish");
}
export const MINERALS = ["stone", "coal", "iron", "rare"];
export function under(b) {
  const x = b.x + b.w / 2, y = b.y + b.d / 2;
  let best = -1, bd = 1e9;
  W.dep.forEach((d, i) => {
    const r = Math.hypot(d.x - x, d.y - y) / d.r;
    if (r < bd) {
      bd = r;
      best = i;
    }
  });
  return best;
}

// spare power and water go down the line to the neighbours
function power(has, T) {
  const e = C2.eco, D = C2.deal, U = C2.util;
  const line = (s, u, per, g) => {
    const n = has[s] || 0, spare = Math.max(0, u[1] - u[0] * 1.06 - (g === "power" ? owed() : 0));
    const sell = n && D[g === "power" ? "sellP" : "sellW"] !== 0 ? Math.min(spare, n * per) : 0;
    e.lines[g] = go(e.lines[g] || 0, sell, 20);
    T.grid += e.lines[g] * price(g);
    e.sold[g] = lerp(e.sold[g] || 0, e.lines[g], 0.06);
  };
  line("gridlink", U.pw, 300, "power");
  line("waterlink", U.wa, 1500, "water");
  T.buyP = (e.imp || 0) * price("power") * 1.7;
  T.grid -= T.buyP;
  for (const o of e.deals) if (o.g === "power") {
    const ok = has.gridlink && U.pw[1] - U.pw[0] >= o.qty;
    if (ok) {
      T.grid += o.qty * o.price;
      o.done++;
    } else o.miss = (o.miss || 0) + 1;
  }
}
const owed = () => C2.eco.deals.reduce((s, o) => s + (o.g === "power" ? o.qty : 0), 0);

function fees(T) {
  const e = C2.eco;
  let cars = 0;
  for (const s of list) if (s.hwy) cars = Math.max(cars, s.ld[0] + s.ld[1]);
  e.cars = go(e.cars, cars, 60);
  T.toll = e.cars * e.toll * 0.55 * (1 - e.toll * 0.045);
  let seats = 0;
  for (const b of C2.b.values()) if (b.z === 4 || b.z === 6) seats += b.job;
  T.parking = seats * e.park * 0.14 * (1 - e.park * 0.05);
}

// prices wander with the region, fall when a lot is sold and recover when it is not
function market() {
  const e = C2.eco;
  for (const g in GOODS) {
    const to = e.cyc * (1 - 0.45 * clamp((e.sold[g] || 0) / (MARKET(g) * (1 + 0.9 * Math.min(2, e.ports || 0))), 0, 1)) * (1 - e.toll * 0.01);
    e.mood[g] = clamp((e.mood[g] || 0) * 0.994 + (R() - 0.5) * 0.02, -0.3, 0.3);
    e.px[g] = go(e.px[g] ?? 1, to + e.mood[g], 60);
  }
}

// ---- contracts with the neighbouring towns ----
function offers() {
  const e = C2.eco, d = C2.day;
  e.offers = e.offers.filter((o) => o.until > d);
  const done = (o, ok) => {
    e.deals = e.deals.filter((q) => q !== o);
    const t = TOWNS[o.town], name = GOODS[o.g].n.toLowerCase();
    e.rep[o.town] = clamp((e.rep[o.town] ?? 50) + (ok ? 12 : -18), 0, 100);
    if (ok) {
      earn(o.bonus, "deal");
      call("notify", `Contract done: ${name} for ${t}. Bonus of §${o.bonus.toLocaleString("en-US")} paid.`, "good", "deal" + o.id);
    } else {
      earn(-o.fine, "deal");
      call("notify", `You missed the contract with ${t} for ${name}. Penalty of §${o.fine.toLocaleString("en-US")}.`, "bad", "deal" + o.id);
    }
  };
  for (const o of [...e.deals]) {
    if (o.g === "power") {
      if ((o.miss || 0) > 20) done(o, false);
      else if (d >= o.end) done(o, true);
    } else if (o.done >= o.qty - 0.5) done(o, true);
    else if (d >= o.end) done(o, false);
    else if (o.end - d === 30 && o.done < o.qty * 0.7) call("notify", `One month left on your ${GOODS[o.g].n.toLowerCase()} contract with ${TOWNS[o.town]}: ${Math.round(o.done / o.qty * 100)}% delivered.`, "warn", "deal" + o.id);
  }
  if (d % 30 !== 12 || e.offers.length >= 3 || C2.pop < 250) return;
  const got = Object.keys(e.made || {}).filter((g) => e.made[g] > 3), spare = C2.util.pw[1] - C2.util.pw[0] - owed(), B = [...C2.b.values()].filter((b) => b.s && live(b)).map((b) => b.s);
  const trader = B.includes("depot") || e.ports > 0.3;
  if (!trader && !B.includes("gridlink")) return;
  const pool = trader ? [...got, ...got, ...got] : [];
  if (B.includes("gridlink") && spare > 14) pool.push("power", "power");
  if (trader && C2.lvl > 2 && R() < 0.25) pool.push(R.pick(["stone", "coal", "iron", "timber", "crops"]));
  if (!pool.length || R() < 0.5) return;
  const g = R.pick(pool), town = R.i(0, TOWNS.length - 1), like = (e.rep[town] ?? 50) / 100, o = { id: e.oid++, g, town, until: d + 60 };
  if (g === "power") {
    o.qty = Math.max(5, Math.round(spare * R.r(0.3, 0.75) / 5) * 5);
    o.days = 30 * R.i(5, 12);
    o.price = +(price(g) * R.r(1.12, 1.35 + like * 0.2)).toFixed(2);
    o.bonus = Math.round(o.qty * o.price * 0.8 / 50) * 50;
  } else {
    const rate = e.made[g] || GOODS[g].dig || 60, m = R.r(2.5, 6);
    o.qty = Math.max(10, Math.round(rate * m * (1 + 0.3 * e.port) / 10) * 10);
    o.days = Math.round(m * 30 * R.r(0.95, 1.6) / 10) * 10 + (e.made[g] ? 0 : 150);
    o.price = +(price(g) * R.r(1.1, 1.3 + like * 0.25)).toFixed(2);
    o.bonus = Math.max(200, Math.round(o.qty * o.price * R.r(0.08, 0.18) / 100) * 100);
  }
  if (o.qty * o.price < 250) return;
  o.fine = Math.max(50, Math.round((g === "power" ? o.qty * o.price * 2 : o.qty * o.price * 0.2) / 50) * 50);
  e.offers.push(o);
  call("notify", `${TOWNS[town]} wants ${GOODS[g].n.toLowerCase()}. See Contracts in the Economy panel.`, "", "offer");
}

// the player's answer; also run on the page, so the panel reacts at once
export function answer(id, yes) {
  const e = C2.eco, o = e.offers.find((q) => q.id === id);
  if (!o) return false;
  e.offers = e.offers.filter((q) => q !== o);
  if (yes) e.deals = [...e.deals, { ...o, end: C2.day + o.days, done: 0, miss: 0 }];
  return true;
}

const EVENTS = [
  [["iron", "steel"], 0.3, "Shipyards up the coast are short of metal. Iron and steel prices are climbing.", "good"],
  [["crops", "food"], 0.3, "A poor harvest elsewhere has pushed up food prices.", "good"],
  [["coal"], -0.3, "Cheap coal from abroad is flooding the market. Prices are falling.", "warn"],
  [["timber", "furniture"], 0.28, "A building boom next door needs timber and furniture.", "good"],
  [["electronics", "rare"], 0.3, "The world is short of chips. Electronics and rare metals are in demand.", "good"],
  [["oil", "fuel", "plastics"], 0.35, "A pipeline abroad is shut. Oil, fuel and plastics are in short supply, and prices are jumping.", "good"],
  [["oil", "fuel"], -0.3, "New oil fields have opened overseas. Oil and fuel are cheap for now.", "warn"],
  [["power"], 0.3, "A neighbour's power station is down for repairs. Electricity sells high.", "good"]
];

// fairs and conferences, for a city that has somewhere to hold them
function fairs() {
  const e = C2.eco;
  if (C2.day < e.fair) return;
  const halls = [...C2.b.values()].filter((b) => b.s === "convention" && live(b) && b.pw && b.wa);
  e.fair = C2.day + R.i(70, 130);
  if (!halls.length) return;
  const n = Math.round((3500 + C2.tour * 2.2 + C2.pop * 0.05) * e.charm * R.r(0.7, 1.5) / 100) * 100, what = R.pick(["A book fair", "A food festival", "A car show", "A medical congress", "A games expo", "A farm show", "A film week"]);
  earn(n, "fair");
  call("notify", `${what} filled the convention centre and brought in §${n.toLocaleString("en-US")}.`, "good", "fair");
}

// how safe it is to lend to this city, 0 to 100
export const GRADES = [[85, "AAA", 4], [72, "AA", 5], [60, "A", 6.5], [48, "BBB", 8], [35, "BB", 10], [22, "B", 12.5], [0, "CCC", 16]];
export const grade = () => GRADES.find((g) => C2.eco.credit >= g[0]) || GRADES[6];

function month() {
  const e = C2.eco, m = C2.inc || {}, inn = Object.values(m).reduce((s, v) => s + Math.max(0, v), 0) / 2 + 1, debt = C2.loans.reduce((s, l) => s + (l.end ? l.end : l.pay * l.left), 0);
  e.credit = go(e.credit, clamp(62 + clamp((m.net || 0) / inn * 70, -40, 26) - debt / (inn * 12) * 34 + clamp(C2.money / (inn * 4), -0.6, 1) * 18, 0, 100), 8);
  for (const g in GOODS) {
    const h = e.ph[g] ||= [];
    h.push(Math.round((e.px[g] ?? 1) * 1000) / 1000);
    if (h.length > 24) h.shift();
  }
  e.hist.push([e.wage, e.rent, e.com, e.sick * 100, e.spend, e.cyc].map((v) => Math.round(v * 100) / 100));
  if (e.hist.length > 24) e.hist.shift();
  if (C2.pop > 800 && R() < 0.05) {
    const [G, by, text, tone] = R.pick(EVENTS);
    for (const g of G) e.mood[g] = by;
    if (G.some((g) => e.made?.[g] > 0 || e.lines[g] > 0)) call("notify", text, tone, "market");
  }
}

export function economy(homes) {
  follow();
  society(homes);
  trade();
  market();
  offers();
  fairs();
  if (C2.day % 30 === 0) month();
}
