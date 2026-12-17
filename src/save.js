// Brightwater: save.js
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
var KEYS2 = ["name", "day", "money", "sandbox", "hard", "nid", "happy", "lvl", "edu", "tax", "fund", "pol", "loans", "dem", "hist", "disasters", "goal", "areas", "stats", "seed", "pop", "jobs", "tour"];
var edits = /* @__PURE__ */ new Map();

function pack() {
  const c = {};
  for (const k of KEYS2) c[k] = C2[k];
  const r1 = (n) => Math.round(n * 10) / 10, r3 = (n) => Math.round(n * 1e4) / 1e4;
  return { v: 1, map: W.map, at: Date.now(), c, road: rle(W.road), net: packNet(), zone: rle(W.zone), tree: rle(W.tree), burnt: rle(W.burnt), own: [...W.own], h: [...edits].flatMap(([k, v]) => [k, Math.round(v * 100) / 100]), b: [...C2.b.values()].map((b) => [b.id, b.s || b.z, b.o ? r3(b.x) : b.x, b.o ? r3(b.y) : b.y, b.o ? r3(b.rot) : b.rot, b.lv, b.v, r1(b.pop), r1(b.job), r1(b.hap), b.ab ? 1 : 0, r1(b.bt), b.w, b.d, ...b.o ? [1] : []].join()).join(";") };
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

async function save(slot, s = pack()) {
  let ok = false;
  const txt = JSON.stringify(s);
  try {
    localStorage.setItem(PRE + slot, txt);
    ok = true;
  } catch {
  }
  if (cloud && !busy[slot] && txt.length < 25e4) {
    busy[slot] = 1;
    try {
      await cloud.collection(base).doc("slot-" + slot).set({ ...meta(s), data: txt });
      ok = true;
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
      if (SLOTS.includes(k) && (!out[k] || out[k].at < m.at)) out[k] = { name: m.name, pop: m.pop, day: m.day, at: m.at, map: m.map, get: () => JSON.parse(m.data) };
    }
  } catch {
  }
  return out;
}

export { KEYS2, SLOTS, connect, edits, list, pack, save, unrle };
