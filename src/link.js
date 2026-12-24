// Brightwater: link.js
// The page's side of the simulation. Edits are applied to the page's copy at once and sent to the worker;
// the worker's answers are folded back in. Money spent since the worker's last answer is kept on top of it.
import simMain from "sim-worker";
import { setSize } from "./util.js";
import { list, net, packNet, refreshNet, unpackNet } from "./net.js";
import { W, refreshTiles } from "./world.js";
import { C2, LOANS, boxesMeet, box, cells, clash, ev, f, frees, hook, ignite, modelId, removeB, reset, setB, unrecord } from "./city.js";
import { edits } from "./save.js";
import { sums } from "./check.js";

const OWN = ["name", "sandbox", "hard", "tax", "fund", "pol", "disasters", "goal", "areas", "deal"];
const GRIDS = { zone: "zone", tree: "tree", burnt: "tree", own: "own" };

export const L = { mode: "", ms: 0, tick: 0, wait: 0, onDays: null };
let port = null, seq = 0, gen = 0, queue = [], owing = [], sent = {}, own = "", pool = [], asked = null, netSeq = 0, askIds = false, hold = true, ack = 0;

const post = (cmds, move) => {
  port.postMessage({ seq: ++seq, gen, cmds }, move || []);
  return seq;
};

// same code, run on the page: only used if a worker cannot start
function inline() {
  const me = { postMessage: (d) => setTimeout(() => port.onmessage({ data: d }), 0) };
  simMain(me);
  return { postMessage: (d) => setTimeout(() => me.onmessage({ data: d }), 0), terminate() {
  } };
}

export async function connectSim() {
  const ping = (p, ms) => new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error("slow")), ms);
    p.onerror = (e) => {
      clearTimeout(t);
      no(e);
    };
    p.onmessage = () => {
      clearTimeout(t);
      ok();
    };
    p.postMessage({ seq: 0, gen: -1, cmds: [["ping"]] });
  });
  try {
    if (/[?&]noworker/.test(location.search)) throw 0;
    const url = URL.createObjectURL(new Blob(["(" + simMain.toString() + ")(self)"], { type: "text/javascript" }));
    const w = new Worker(url);
    await ping(w, 8e3);
    port = w;
    L.mode = "worker";
  } catch {
    port = inline();
    port.onmessage = null;
    L.mode = "page";
  }
  port.onmessage = (e) => receive(e.data);
  port.onerror = (e) => {
    console.error("simulation", e.message || e);
    asked?.no(e);
  };
}

// new, load and title all replace the whole city; resolves with a function that puts it on the page
export function ask(kind, arg) {
  gen++;
  hold = true;
  queue = [];
  L.wait = 0;
  asked?.no?.(new Error("replaced"));
  return new Promise((ok, no) => {
    asked = { ok, no };
    post([[kind, arg]]);
  });
}

export function adopt(s, add) {
  const cmd = hook.cmd;
  hook.cmd = null;
  setSize(s.size);
  W.map = s.map;
  W.gen = s.land;
  W.tree0 = s.tree0;
  W.H.set(s.H);
  for (const k of ["zone", "tree", "burnt", "own", "hwy"]) W[k].set(s[k]);
  W.bid.fill(0);
  W.brim.fill(0);
  net.s.clear();
  unpackNet(s.net);
  refreshNet();
  loads(s.ld);
  refreshTiles();
  reset();
  Object.assign(C2, s.c);
  edits.clear();
  for (const [k, v] of s.edits) edits.set(k, v);
  for (const r of s.b) add(unrecord(r));
  for (const k in W.ver) W.ver[k]++;
  maps(s.f);
  pool = [s.ids];
  askIds = false;
  queue = [];
  owing = [];
  L.wait = 0;
  for (const k in GRIDS) sent[k] = W.ver[GRIDS[k]];
  sent.net = net.ver;
  sent.terrain = W.ver.terrain;
  sent.H = W.H.slice();
  own = ownText();
  hold = false;
  hook.cmd = cmd;
}

const ownText = () => JSON.stringify(Object.fromEntries(OWN.map((k) => [k, C2[k]])));

hook.cmd = (c) => {
  if (hold) return;
  queue.push(c);
  const n = c[0] === "pay" ? -c[1] : c[0] === "grant" ? c[1] : c[0] === "loan" ? LOANS[c[1]].sum : c[0] === "bond" ? c[1] : c[0] === "mp" ? c[1].money || 0 : 0;
  if (n && !((c[0] === "pay" || c[0] === "mp") && C2.sandbox)) owing.push({ seq: seq + 1, n, loan: c[0] === "loan" || c[0] === "bond" });
  if (c[0] === "answer") owing.push({ seq: seq + 1, n: 0, eco: 1 });
};

hook.id = () => {
  while (pool.length && pool[0][0] >= pool[0][1]) pool.shift();
  const left = pool.reduce((s, p) => s + p[1] - p[0], 0);
  if (left < 200 && !askIds) {
    askIds = true;
    queue.push(["ids"]);
  }
  return pool.length ? pool[0][0]++ : 1e7 + (Math.random() * 6e6 | 0);
};

// for testing: resolves with the page's and the worker's checksums once all edits have been answered
export const compare = () => new Promise((ok) => {
  queue.push(["check"]);
  L.check = (w) => ok([sums(), w]);
  flush();
});

const changed = (a, b) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return true;
  return false;
};

// Sends this frame's edits, and asks for `days` more days. Nothing is sent when there is nothing to say.
export function flush(days = 0, traffic = false) {
  if (hold || !port) return;
  const c = [];
  if (sent.terrain !== W.ver.terrain || L.ground) {
    sent.terrain = W.ver.terrain;
    L.ground = false;
    if (changed(sent.H, W.H)) c.push(["height", sent.H = W.H.slice()]);
  }
  if (sent.net !== net.ver) {
    sent.net = net.ver;
    netSeq = seq + 1;
    c.push(["net", packNet()]);
  }
  for (const k in GRIDS) if (sent[k] !== W.ver[GRIDS[k]]) {
    sent[k] = W.ver[GRIDS[k]];
    c.push(["grid", k, W[k].slice()]);
  }
  c.push(...queue);
  queue = [];
  const o = ownText();
  if (o !== own) {
    own = o;
    c.push(["own", JSON.parse(o)]);
  }
  if (days) {
    c.push(["tick", days]);
    L.wait += days;
  }
  if (traffic) c.push(["traffic"]);
  if (c.length) post(c);
}

export const watch = (id) => {
  if (!hold) queue.push(["sel", id]);
};

// traffic on each road, in the order of the list both sides build
function loads(a) {
  if (a?.length === list.length * 2) list.forEach((s, i) => s.ld = [a[i * 2], a[i * 2 + 1]]);
}

function maps(o) {
  for (const k in o) {
    const a = f[k], u = o[k];
    if (u instanceof Float32Array) a.set(u);
    else for (let i = 0; i < u.length; i++) a[i] = u[i] / 255;
  }
}

const free = (b) => {
  for (const i of cells(b)) if (W.bid[i] || W.over[i] || b.z && W.wire[i] || !b.o && (W.road[i] || W.edge[i] || W.brim[i])) return false;
  if (!b.o) return true;
  if (clash(b)) return false;
  const q = box(b);
  for (const o of frees) if (boxesMeet(q, box(o))) return false;
  return true;
};

// The worker's news, replayed on the page. Anything that clashes with an edit the worker has not seen yet
// is skipped: the worker will undo it when that edit arrives.
const news = {
  add(r) {
    const b = unrecord(r);
    if (free(b)) setB(b, true);
  },
  rem(b, burn) {
    removeB(b, burn);
  },
  mod(b, lv, up) {
    const was = modelId(b);
    b.lv = lv;
    ev[modelId(b) === was ? "changed" : "remodel"]?.(b, up);
  },
  chg(b, pw, wa, ab, lv, prob) {
    Object.assign(b, { pw, wa, ab, lv, prob });
    ev.changed?.(b);
  },
  fire(b) {
    ignite(b);
  }
};

function receive(m) {
  if (m.gen !== gen) return;
  if (m.err) {
    console.error("simulation", m.err);
    L.wait = 0;
    asked?.no(new Error(m.err));
    asked = null;
    return;
  }
  L.ms = m.ms;
  ack = m.ack;
  if (m.full) {
    const a = asked;
    asked = null;
    a?.ok(m);
    return;
  }
  if (hold) return;
  if (m.check) L.check?.(m.check);
  if (m.ids) {
    pool.push(m.ids);
    askIds = false;
  }
  const cmd = hook.cmd;
  hook.cmd = null;
  const lostIds = [];
  try {
    owing = owing.filter((o) => o.seq > ack);
    const { money, loans, eco, ...c } = m.c;
    Object.assign(C2, c);
    C2.money = money + owing.reduce((s, o) => s + o.n, 0);
    if (!owing.some((o) => o.loan)) C2.loans = loans;
    if (!owing.some((o) => o.eco)) C2.eco = eco;
    if (m.hist) C2.hist = m.hist;
    if (m.f) maps(m.f);
    if (m.ld && ack >= netSeq) loads(m.ld);
    for (const [k, id, ...a] of m.ev) {
      if (k === "add") news.add(id);
      else if (news[k]) {
        const b = C2.b.get(id);
        if (b) news[k](b, ...a);
      } else if (k === "path") ev.path?.(id, ...a);
      else ev[{ note: "notify", level: "level", dis: "disaster", cover: "cover" }[k]]?.(id, ...a);
    }
    if (m.n) {
      const a = m.n;
      for (let i = 0; i < a.length; i += 5) {
        const b = C2.b.get(a[i]);
        if (!b) {
          lostIds.push(a[i]);
          continue;
        }
        b.pop = a[i + 1];
        b.job = a[i + 2];
        b.hap = a[i + 3];
        const bt = a[i + 4];
        if (bt !== b.bt) {
          b.bt = bt;
          if (bt >= 1) ev.changed?.(b);
        }
      }
    }
    // once every edit has been answered the two copies must match; put right anything that does not
    if (m.n && ack === seq && !queue.length && (lostIds.length || C2.b.size !== m.n.length / 5)) {
      const there = new Set();
      for (let i = 0; i < m.n.length; i += 5) there.add(m.n[i]);
      for (const b of [...C2.b.values()]) if (!there.has(b.id)) removeB(b);
      if (lostIds.length) queue.push(["need", lostIds]);
      L.fixed = (L.fixed || 0) + 1;
    }
    if (m.sel) {
      const b = C2.b.get(m.sel.id);
      if (b) Object.assign(b, m.sel);
    }
  } finally {
    hook.cmd = cmd;
  }
  if (m.days) {
    L.wait = Math.max(0, L.wait - m.days);
    L.tick = m.ms / m.days;
    L.onDays?.();
  }
}
