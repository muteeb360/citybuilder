// Brightwater: worker.js
// The worker's side of the simulation. It owns the real city, applies the page's edits in order, runs days
// when told to, and answers each message with what changed. build.mjs wraps this file in a function that
// takes `self`, so the same code can also run on the page if a browser refuses to start a worker.
import { N, hash2, idx, clamp, setSize } from "./util.js";
import { W, generate, refreshTiles } from "./world.js";
import { SIZES } from "./land.js";
import { sums } from "./check.js";
import { C2, bond, box, boxesMeet, cells, clash, dirty, ev, f, frees, grant, loan, pay, put2, record, removeB, reset, setB, unrecord } from "./city.js";
import { dayTick, fresh, prime, traffic_ } from "./sim.js";
import { answer } from "./econ.js";
import { planTown } from "./town.js";
import { edits } from "./save.js";
import { unpack } from "./restore.js";
import { fromTiles, list, packNet, refreshNet, settle, unpackNet } from "./net.js";

const IDS = 512;
// values the page decides; everything else in the city state comes from here
const OWN = ["name", "sandbox", "hard", "tax", "fund", "pol", "disasters", "goal", "areas", "deal"];
const SEND = ["day", "money", "pop", "jobs", "jobsBy", "workers", "employed", "happy", "lvl", "edu", "loans", "dem", "util", "inc", "month", "last", "tour", "flow", "stats", "capf", "worst", "homes", "hBonus", "sew", "nid", "eco", "grid"];

let log = [], touched = new Set(), pick = 0, quiet = true, histN = -1;
const say = (...a) => quiet || log.push(a);
ev.added = (b) => say("add", record(b));
ev.removed = (b, burn) => say("rem", b.id, burn ? 1 : 0);
ev.changed = (b) => quiet || touched.add(b);
ev.remodel = (b, up) => say("mod", b.id, b.lv, up);
ev.path = (a, b, kind) => say("path", a, b, kind);
ev.notify = (t, tone, k) => say("note", t, tone, k);
ev.fire = (b) => say("fire", b.id);
ev.level = (n, L) => say("level", n, L);
ev.disaster = (k) => say("dis", k);
ev.cover = () => say("cover");

const ids = () => {
  const a = C2.nid;
  C2.nid += IDS;
  return [a, C2.nid];
};

const scalars = (keys) => {
  const c = {};
  for (const k of keys) c[k] = C2[k];
  return c;
};

const maps = (all) => {
  const o = {};
  for (const k of all ? Object.keys(f) : fresh) {
    if (k === "load") o[k] = f[k].slice();
    else {
      const a = f[k], u = o[k] = new Uint8Array(N * N);
      for (let i = 0; i < u.length; i++) u[i] = clamp(a[i], 0, 1) * 255 + 0.5;
    }
  }
  fresh.clear();
  return o;
};

const numbers = () => {
  const a = new Float32Array(C2.b.size * 5);
  let o = 0;
  for (const b of C2.b.values()) {
    a[o++] = b.id;
    a[o++] = b.pop;
    a[o++] = b.job;
    a[o++] = b.hap;
    a[o++] = b.bt;
  }
  return a;
};

const loads = () => {
  const a = new Float32Array(list.length * 2);
  list.forEach((s, i) => a.set(s.ld, i * 2));
  return a;
};
const raise = (i, h) => {
  W.H[i] = h;
  edits.set(i, h);
};

// the whole city, after a new game or a load
function full() {
  log = [];
  touched.clear();
  histN = C2.hist.length;
  const c = {};
  for (const k in C2) if (k !== "b") c[k] = C2[k];
  return { full: 1, map: W.map, size: N, land: W.gen, tree0: W.tree0, ids: ids(), c, H: W.H.slice(), net: packNet(), ld: loads(), zone: W.zone.slice(), tree: W.tree.slice(), burnt: W.burnt.slice(), own: W.own.slice(), hwy: W.hwy.slice(), edits: [...edits], b: [...C2.b.values()].map(record), f: maps(true) };
}

function load(s) {
  unpack(s, (b) => {
    b.seed = hash2(b.x, b.y, b.id);
    b.trash = b.bad = b.fire = 0;
    b.prob = "";
    b.pw = b.wa = 1;
    setB(b);
  });
}

const doing = {
  new(o) {
    edits.clear();
    setSize(o.gen && SIZES[o.n] ? o.n : 128);
    generate(o.map, o.gen);
    reset({ name: o.name || "New Brightwater", sandbox: o.mode === "sandbox", hard: o.mode === "hard" ? 1.3 : o.mode === "easy" ? 0.6 : 1, money: o.mode === "easy" ? 12e4 : o.mode === "hard" ? 45e3 : 7e4, seed: Math.random() * 1e6 | 0 });
    if (o.start === "town" || o.start === "big") { // big: for speed tests only
      planTown(o.start === "big" ? 2 : 1);
      C2.goal = 99;
    } else roads();
    return full();
  },
  title() {
    edits.clear();
    setSize(128);
    generate("delta");
    reset({ sandbox: true, seed: 4, lvl: 10, name: "Brightwater" });
    planTown(2);
    C2.fast = true;
    return full();
  },
  load(s) {
    load(s);
    return full();
  },
  grid(k, a) {
    W[k].set(a);
    if (k === "tree") for (let i = 0; i < N * N; i++) if (W.bid[i]) W.tree[i] = 0;
    dirty.lots = true;
  },
  net(o) {
    unpackNet(o);
    refreshNet();
    refreshTiles();
    dirty.net = dirty.cov = dirty.lots = true;
    // a house may have gone up here a moment before the page heard about it: the road wins
    for (const b of [...C2.b.values()]) if (clash(b) || b.z && cells(b).some((i) => W.wire[i])) removeB(b);
  },
  height(a) {
    W.H.set(a);
    refreshTiles();
    W.ver.terrain++;
    dirty.lots = true;
  },
  put(r) {
    const n = unrecord(r);
    for (const i of cells(n)) if (W.bid[i]) drop(W.bid[i]);
    if (n.o) {
      for (const b of [...frees]) if (boxesMeet(box(b), box(n))) removeB(b);
    }
    quiet = true;
    put2(null, r);
    quiet = false;
  },
  del(id, burn) {
    const b = C2.b.get(id);
    if (!b) return;
    quiet = true;
    removeB(b, burn);
    quiet = false;
  },
  built() {
    C2.stats.built++;
  },
  pay(n, why) {
    pay(n, why);
  },
  grant(n) {
    grant(n);
  },
  // multiplayer: money and goods from the game server (trade, spoils, losses, upkeep)
  mp(o) {
    const m = +o.money || 0, why = o.why || "World";
    if (m) {
      if (!C2.sandbox) C2.money += m;
      C2.month[why] = (C2.month[why] || 0) + m;
    }
    const st = C2.eco.stock;
    for (const g in o.goods || {}) st[g] = Math.max(0, (st[g] || 0) + (+o.goods[g] || 0));
  },
  loan(i) {
    loan(i);
  },
  bond(sum, rate) {
    bond(sum, rate);
  },
  answer(id, yes) {
    answer(id, yes);
  },
  fire(id, on) {
    const b = C2.b.get(id);
    if (!b) return;
    if (on && !b.fire) C2.stats.fires++;
    b.fire = on ? 0.01 : 0;
  },
  own(o) {
    if (JSON.stringify(o.fund) !== JSON.stringify(C2.fund)) dirty.cov = true;
    for (const k of OWN) C2[k] = o[k];
  },
  sel(id) {
    pick = id;
  },
  // the page is missing these buildings (it skipped them during an edit that was then undone)
  need(list) {
    for (const id of list) if (C2.b.has(id)) log.push(["add", record(C2.b.get(id))]);
  },
  tick(n) {
    for (let i = 0; i < n; i++) dayTick();
    return "days";
  },
  traffic() {
    traffic_();
  }
};

// the tile map of a new region becomes a road network
function roads() {
  fromTiles(W.road.slice(), W.hwy);
  settle(raise);
  refreshTiles();
}

const drop = (id) => {
  const b = C2.b.get(id);
  if (b) removeB(b);
};

self.onmessage = (e) => {
  const { seq, gen, cmds } = e.data;
  let out = { ack: seq, gen }, days = 0;
  const t0 = performance.now();
  try {
    for (const [k, ...a] of cmds) {
      if (k === "ping") {
        out.ready = 1;
        continue;
      }
      const whole = k === "new" || k === "load" || k === "title";
      if (whole) quiet = true;
      if (whole) C2.fast = false; // only the title screen samples traffic lightly
      const r = doing[k](...a);
      if (whole) {
        out = { ...out, ...r };
        quiet = false;
      }
      if (r === "days") days += a[0];
      if (k === "ids") out.ids = ids();
      if (k === "check") out.check = sums();
    }
    if (!out.full && !out.ready) {
      for (const b of touched) if (C2.b.has(b.id)) log.push(["chg", b.id, b.pw, b.wa, b.ab ? 1 : 0, b.lv, b.prob]);
      touched.clear();
      out.ev = log;
      log = [];
      out.c = scalars(SEND);
      out.days = days;
      if (days) out.n = numbers();
      if (fresh.delete("ld")) out.ld = loads();
      if (fresh.size) out.f = maps();
      const last = C2.hist[C2.hist.length - 1];
      if (days && last && last[0] !== histN) {
        histN = last[0];
        out.hist = C2.hist;
      }
      const b = pick && C2.b.get(pick);
      if (b) out.sel = { id: b.id, t: b.t, val: b.val, sc: b.sc, need: b.need, out: b.out, com: b.com, net: b.net, yield: b.yield, piped: b.piped, ride: b.ride, fr: b.fr };
    }
  } catch (err) {
    out = { ack: seq, gen, err: String(err && err.stack || err) };
  }
  out.ms = performance.now() - t0;
  const mv = [];
  for (const v of [out.n, out.H, ...Object.values(out.f || {})]) if (v) mv.push(v.buffer);
  self.postMessage(out, mv);
};
doing.ids = doing.check = () => {
};
