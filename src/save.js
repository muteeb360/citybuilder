// Brightwater: save.js
import { N } from "./util.js";
import { W } from "./world.js";
import { C2 } from "./city.js";
import { packNet } from "./net.js";

var b64 = (u) => {
  let s = "";
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};
var ub64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
var rle = (a) => {
  const o = [];
  for (let i = 0; i < a.length; ) {
    let n = 1;
    while (n < 255 && a[i + n] === a[i]) n++;
    o.push(n, a[i]);
    i += n;
  }
  return b64(Uint8Array.from(o));
};
var unrle = (s, a) => {
  const u = ub64(s);
  let k = 0;
  for (let i = 0; i < u.length; i += 2) {
    a.fill(u[i + 1], k, k + u[i]);
    k += u[i];
  }
};
var KEYS2 = ["name", "day", "money", "sandbox", "hard", "nid", "happy", "lvl", "edu", "tax", "fund", "pol", "loans", "dem", "hist", "disasters", "goal", "areas", "stats", "seed", "pop", "jobs", "tour", "eco", "deal"];
var edits = /* @__PURE__ */ new Map();

function pack() {
  const c = {};
  for (const k of KEYS2) c[k] = C2[k];
  const r1 = (n) => Math.round(n * 10) / 10, r3 = (n) => Math.round(n * 1e4) / 1e4;
  // a forest is mostly noise and packs badly: on the newer maps only changed tiles are kept
  const wood = W.gen && W.tree0 ? W.tree.map((v, i) => v === W.tree0[i] ? 0 : v + 1) : W.tree;
  return { v: 1, map: W.map, ...W.gen ? { n: N, gen: W.gen } : {}, at: Date.now(), c, net: packNet(), zone: rle(W.zone), tree: rle(wood), burnt: rle(W.burnt), own: [...W.own], h: [...edits].flatMap(([k, v]) => [k, Math.round(v * 100) / 100]), b: [...C2.b.values()].map((b) => [b.id, b.s || b.z, b.o ? r3(b.x) : b.x, b.o ? r3(b.y) : b.y, b.o ? r3(b.rot) : b.rot, b.lv, b.v, r1(b.pop), r1(b.job), r1(b.hap), b.ab ? 1 : 0, r1(b.bt), b.w, b.d, ...b.o ? [1] : []].join()).join(";") };
}

var PRE = "brightwater.save.";
var cloud = null;
var base = "";
var SLOTS = ["auto", "1", "2", "3"];
var meta = (s) => ({ name: s.c.name, pop: s.c.pop, day: s.c.day, at: s.at, map: s.map, sandbox: !!s.c.sandbox });

async function connect() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.("db"), window.claude?.use?.("user")]);
    const id = await user?.id?.();
    if (db && id) {
      cloud = db;
      base = "data/users/" + id;
      return true;
    }
  } catch {
  }
  return false;
}

var busy = {};
// The cloud copy has a size limit, so a save too long for it is zipped first.
var LIMIT = 25e4;
var through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
var zip = async (t) => "gz:" + b64(await through(new TextEncoder().encode(t), new CompressionStream("gzip")));
var unzip = async (t) => t.startsWith("gz:") ? new TextDecoder().decode(await through(ub64(t.slice(3)), new DecompressionStream("gzip"))) : t;

async function save(slot, s = pack()) {
  let ok = false;
  const txt = JSON.stringify(s);
  try {
    localStorage.setItem(PRE + slot, txt);
    ok = true;
  } catch {
  }
  if (cloud && !busy[slot]) {
    busy[slot] = 1;
    try {
      const data = txt.length < LIMIT ? txt : await zip(txt);
      if (data.length < LIMIT) {
        await cloud.collection(base).doc("slot-" + slot).set({ ...meta(s), data });
        ok = true;
      }
    } catch {
    }
    busy[slot] = 0;
  }
  return ok;
}

async function list() {
  const out = {};
  for (const k of SLOTS) {
    try {
      const t = localStorage.getItem(PRE + k);
      if (t) {
        const s = JSON.parse(t);
        out[k] = { ...meta(s), get: () => s };
      }
    } catch {
    }
  }
  if (cloud) try {
    const q = await Promise.race([cloud.collection(base).get(), new Promise((_, r) => setTimeout(r, 6e3))]);
    for (const d of q.docs) {
      const m = d.data(), k = d.id.replace("slot-", "");
      if (SLOTS.includes(k) && (!out[k] || out[k].at < m.at)) out[k] = { name: m.name, pop: m.pop, day: m.day, at: m.at, map: m.map, get: async () => JSON.parse(await unzip(m.data)) };
    }
  } catch {
  }
  return out;
}

export { zip, unzip, KEYS2, SLOTS, connect, edits, list, pack, save, unrle };
