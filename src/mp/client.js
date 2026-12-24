// Brightwater: mp/client.js
// The page's side of multiplayer: the connection to the game server, our city's reports, the events the server
// sends (money, goods, raids, sabotage), visits to other cities and the cars of visitors.
import { MPH } from "./hooks.js";
import { MODES } from "./rules.js";
import { C2, hook, ignite } from "../city.js";
import { S } from "../catalog.js";
import { G2, drive2, loadCity, newCity, setSpeed } from "../game.js";
import { pack, unzip, zip } from "../save.js";
import { toast } from "../ui.js";
import { play } from "../audio.js";
import { ghosts, strike } from "../agents.js";
import { P2, leave as leaveStreet } from "../street.js";
import { R } from "../render.js";
import { PRESET } from "../land.js";

const KEY = "brightwater.mp.";
const MAPS = ["island", "coast", "delta", "lake", "islands", "valley", "desert"];
const store = {
  get: (k, d = "") => {
    try {
      return localStorage.getItem(KEY + k) ?? d;
    } catch {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(KEY + k, v);
      return true;
    } catch {
      return false;
    }
  },
  del: (k) => {
    try {
      localStorage.removeItem(KEY + k);
    } catch {
    }
  }
};

export const MP = {
  ws: null, status: "off", url: "", name: store.get("name") || "", token: store.get("token"),
  rooms: [], room: null, me: null, mode: null, st: null, match: 0,
  ready: false, starting: false, visiting: null, home: null,
  queue: [], done: new Set(), ghosts: new Map(), form: {}, tab: "world", view: null,
  listeners: new Set(), lastReport: 0, lastSnap: 0, sendT: 0, posT: 0, err: ""
};
const M = () => MODES[MP.mode || "burst"];
const changed = () => {
  for (const f of MP.listeners) f();
};
export const onChange = (f) => MP.listeners.add(f);

// the address of the game server: the page's own host when the server handed us the page
export function defaultUrl() {
  const saved = store.get("url");
  if (saved) return saved;
  if (location.protocol === "http:" && location.host) return `ws://${location.host}/ws`;
  return "";
}

export function connect(url, name) {
  disconnect();
  MP.url = url.trim();
  if (!/^wss?:\/\//.test(MP.url)) MP.url = (location.protocol === "https:" ? "wss://" : "ws://") + MP.url.replace(/^\/+/, "");
  if (!/\/ws$/.test(MP.url)) MP.url = MP.url.replace(/\/$/, "") + "/ws";
  MP.name = (name || "Mayor").slice(0, 20);
  store.set("url", MP.url);
  store.set("name", MP.name);
  MP.status = "connecting";
  MP.err = "";
  changed();
  let ws;
  try {
    ws = new window.WebSocket(MP.url);
  } catch {
    MP.status = "off";
    MP.err = "That address does not work.";
    changed();
    return;
  }
  MP.ws = ws;
  ws.onopen = () => send({ t: "hello", name: MP.name, token: MP.token, room: store.get("room") || undefined });
  ws.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    receive(m);
  };
  ws.onclose = () => {
    if (MP.ws !== ws) return;
    MP.ws = null;
    const was = MP.status;
    MP.status = "off";
    if (was === "connecting") MP.err = "Could not reach the server. Check the address, and that it is running.";
    else if (MP.room) {
      MP.err = "Lost the connection. Trying again…";
      setTimeout(() => !MP.ws && MP.url && connect(MP.url, MP.name), 3e3);
    }
    changed();
  };
}

export function disconnect() {
  if (MP.ws) {
    const w = MP.ws;
    MP.ws = null;
    w.close();
  }
  MP.status = "off";
}

export const send = (m) => {
  if (MP.ws && MP.ws.readyState === 1) MP.ws.send(JSON.stringify(m));
};

function receive(m) {
  const t = m.t;
  if (t === "welcome") {
    MP.token = m.token;
    store.set("token", m.token);
    MP.status = "online";
    MP.rooms = m.rooms || [];
  } else if (t === "rooms" || t === "left") {
    MP.rooms = m.rooms || [];
    if (t === "left") quit(true);
  } else if (t === "joined") {
    if (MP.room !== m.room) {
      MP.ready = false;
      MP.match = 0;
    }
    MP.room = m.room;
    MP.me = m.me;
    MP.mode = m.mode;
    store.set("room", m.room);
    document.body.dataset.mp = "1";
  } else if (t === "state") onState(m);
  else if (t === "ev") {
    for (const e of m.list) if (!MP.done.has(e.id) && !MP.queue.some((q) => q.id === e.id)) MP.queue.push(e);
    drain();
  } else if (t === "visit") enterVisit(m);
  else if (t === "vpos") {
    const g = MP.ghosts.get(m.who) || { cx: m.x, cz: m.z, cy: m.y || 0, ch: m.h };
    Object.assign(g, { x: m.x, y: m.y || 0, z: m.z, h: m.h, k: m.k, name: m.name, at: performance.now() });
    MP.ghosts.set(m.who, g);
    return;
  } else if (t === "err") toast(m.msg, "bad", "mp");
  else if (t === "ok") toast(m.msg, "", "mp");
  changed();
}

function onState(m) {
  const old = MP.st;
  MP.st = m;
  const r = m.room;
  if (r.phase === "play" && m.now >= r.startAt - 0.5) {
    if (r.mode === "burst" && r.match !== MP.match) startCity(true);
    else if (!MP.ready && !MP.starting) startCity(false);
  }
  if (r.phase === "over" && old?.room.phase === "play") {
    MP.tab = "world";
    toast("Time is up! See the results in the multiplayer panel.", "", "mp");
    play("level");
  }
  // warnings for attacks on the way
  const inc = m.moving.filter((a) => a.to === MP.me && !a.ret && a.from !== MP.me);
  for (const a of inc) if (!old?.moving.some((b) => b.id === a.id)) {
    const p = m.players.find((q) => q.id === a.from);
    toast(`Forces from ${p?.city || "a rival"} are on the way! Arrival in ${fmtS(a.left)}.`, "bad", "inc");
    play("alarm");
  }
  for (const r2 of m.me.reports) if (!old || !old.me.reports.some((x) => x.at === r2.at && x.text === r2.text)) {
    if (r2.k === "tech" || r2.k === "visit" || r2.k === "ally" || r2.k === "spy") toast(r2.text, r2.k === "spy" ? "bad" : "", "rep");
  }
}

export const fmtS = (s) => s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} days`;

// our own city for this room: a fresh town for a burst match, or the one we keep for a long-term world
async function startCity(fresh) {
  if (MP.starting || performance.now() < (MP.retryAt || 0)) return;
  MP.starting = true;
  MP.ready = false;
  const st = MP.st, me = st.players.find((p) => p.id === MP.me);
  try {
    if (MP.visiting) await returnHome(true);
    let saved = null;
    if (!fresh && MP.mode === "long") {
      const t = store.get("city." + MP.room);
      if (t) try {
        saved = JSON.parse(await unzip(t));
      } catch {
      }
    }
    if (saved) await loadCity(saved);
    else {
      // each match deals new land: the landscape from the player's place, the details from the match
      const map = MAPS[(me?.slot || 0) % MAPS.length], seed = 1 + ([...MP.room].reduce((t, c) => t * 31 + c.charCodeAt(0), st.room.match) + (me?.slot || 0) * 977) % 99991;
      await newCity({ map, n: 128, gen: { type: map, seed, ...PRESET, ore: 65 }, start: "town", mode: "normal", name: me?.city || "New Brightwater" });
      if (M().start) hook.cmd?.(["mp", { money: M().start, why: "Starting grant" }]);
    }
    MP.match = st.room.match;
    MP.ready = true;
    MPH.on = true;
    MP.queue = MP.queue.filter((e) => !MP.done.has(e.id));
    setSpeed(M().speed);
    toast(MP.mode === "burst" ? "The match has begun. Grow fast: everyone's clock is running." : "Welcome to the world. Your city is kept on this computer and shared with the server.", "", "mp");
    setTimeout(() => {
      report();
      sendSnap();
    }, 1500);
  } catch (e) {
    console.error(e);
    MP.retryAt = performance.now() + 15e3;
    toast("Your city could not be started. Trying again soon; or leave and join again.", "bad", "mp");
  }
  MP.starting = false;
  changed();
}

// what the server needs to know about our city
export function summary() {
  const n = {};
  for (const b of C2.b.values()) if (b.s && (b.bt ?? 1) >= 1) n[b.s] = (n[b.s] || 0) + 1;
  const bases = { barracks: n.barracks || 0, airbase: n.airbase || 0, navalbase: n.navalbase || 0, airdef: n.airdef || 0, coastgun: n.coastgun || 0, bunker: n.bunker || 0, lab: n.lab || 0, testrange: n.testrange || 0, university: n.university || 0, datacentre: n.datacentre || 0, high: n.high || 0, police: (n.police || 0) + (n.policehq || 0) * 3, harbour: n.harbour || 0 };
  const goods = {};
  for (const [g, v] of Object.entries(C2.eco?.stock || {})) if (v > 0.5) goods[g] = Math.floor(v);
  return { pop: Math.round(C2.pop || 0), money: Math.round(C2.money || 0), net: Math.round(C2.inc?.net || 0), happy: Math.round(C2.happy || 0), edu: C2.edu || 0, lvl: C2.lvl || 1, goods, bases, sandbox: !!C2.sandbox, day: C2.day, city: C2.name };
}
function report() {
  if (!MP.ready || MP.visiting) return;
  MP.lastReport = performance.now();
  send({ t: "report", sum: summary() });
}
async function sendSnap() {
  if (!MP.ready || MP.visiting) return;
  MP.lastSnap = performance.now();
  try {
    send({ t: "snap", data: await zip(JSON.stringify(pack())) });
  } catch (e) {
    console.error("snapshot", e);
  }
}
async function saveLocal() {
  if (!MP.ready || MP.visiting || MP.mode !== "long" || !MP.room) return;
  try {
    store.set("city." + MP.room, await zip(JSON.stringify(pack())));
  } catch {
  }
}

// events from the server, applied once each, then confirmed
function drain() {
  if (!MP.ready || MP.visiting) return;
  const ids = [];
  while (MP.queue.length) {
    const e = MP.queue.shift();
    if (MP.done.has(e.id)) {
      ids.push(e.id);
      continue;
    }
    try {
      apply(e);
    } catch (err) {
      console.error("event", e, err);
    }
    MP.done.add(e.id);
    ids.push(e.id);
  }
  if (ids.length) send({ t: "ack", ids });
}

const neg = (o) => Object.fromEntries(Object.entries(o || {}).map(([g, n]) => [g, -n]));
const TELL = { "War spoils": 1, "Visitors": 1, "Alliance funds": 1, "Starting grant": 1 };
function apply(e) {
  if (e.k === "charge") {
    hook.cmd?.(["mp", { money: e.money || 0, goods: e.goods || {}, why: e.why || "World" }]);
    if (TELL[e.why] && e.money > 0) toast(`${e.why}: +§${Math.round(e.money).toLocaleString("en-US")}`, "", "cash");
  } else if (e.k === "raided") {
    hook.cmd?.(["mp", { money: -(e.money || 0), goods: neg(e.goods), why: "War losses" }]);
    const hits = targets(e.strikes || 1, e.aim);
    hits.forEach((b, i) => setTimeout(() => strike(b.x + b.w / 2, b.y + b.d / 2), 600 + i * 900));
    toast(`${e.city || e.from} broke through! ${hits.length} strike${hits.length === 1 ? "" : "s"} on the city${e.money ? `, §${Math.round(e.money).toLocaleString("en-US")} taken` : ""}.`, "bad", "raid", hits[0]);
    play("alarm");
  } else if (e.k === "sabotage") {
    const b = targets(1, "power")[0];
    if (b) {
      ignite(b);
      strike(b.x + b.w / 2, b.y + b.d / 2, 0.6);
    }
    toast("Sabotage! A power plant is on fire.", "bad", "raid", b);
    play("alarm");
  } else if (e.k === "snapReq") sendSnap();
}

// buildings that strikes aim at: a kind of building, or anything of value, mostly in the busy parts of town
function targets(n, aim) {
  const B = [...C2.b.values()].filter((b) => (b.bt ?? 1) >= 1);
  const is = { power: (b) => S[b.s]?.power > 0, industry: (b) => b.z === 5 || S[b.s]?.c === "trade", port: (b) => !!S[b.s]?.dock, military: (b) => S[b.s]?.c === "military" };
  let L = aim && is[aim] ? B.filter(is[aim]) : [];
  if (!L.length) L = B.filter((b) => !b.s || S[b.s]?.c !== "parks");
  const out = [];
  while (out.length < n && L.length) {
    let tot = 0;
    for (const b of L) tot += b.w * b.d + (b.lv || 1);
    let r = Math.random() * tot, k = 0;
    for (; k < L.length - 1; k++) if ((r -= L[k].w * L[k].d + (L[k].lv || 1)) <= 0) break;
    out.push(L[k]);
    L.splice(k, 1);
  }
  return out;
}

// ---------- visits ----------
export function visit(id) {
  if (!MP.ready) return;
  toast("Asking for the city…", "", "mp");
  send({ t: "visit", target: id });
}
async function enterVisit(m) {
  if (!MP.ready || MP.starting) return;
  let s;
  try {
    s = JSON.parse(await unzip(m.data));
  } catch {
    toast("That city could not be opened.", "bad", "mp");
    return;
  }
  if (!MP.visiting) {
    await saveLocal();
    MP.home = { save: pack(), cam: { tx: R.c.tx, tz: R.c.tz, tdist: R.c.tdist, tyaw: R.c.tyaw, tpitch: R.c.tpitch }, speed: G2.speed };
  }
  if (P2.on) leaveStreet();
  MP.visiting = { id: m.target, name: m.name, city: m.city };
  MP.ghosts.clear();
  await loadCity(s);
  setSpeed(1);
  document.body.dataset.visit = "1";
  banner();
  toast(`Welcome to ${m.city}. Take a drive, or look around. Your own city waits while you are away.`, "", "mp");
  changed();
}
export async function returnHome(quiet) {
  if (!MP.visiting || MP.returning) return;
  // the visited city stays "visiting" until home is loaded again, so nothing reports or saves it as ours
  MP.returning = true;
  const h = MP.home;
  send({ t: "unvisit" });
  MP.ghosts.clear();
  if (P2.on) leaveStreet();
  try {
    if (h) {
      await loadCity(h.save);
      Object.assign(R.c, h.cam);
      setSpeed(h.speed || M().speed);
    }
  } finally {
    MP.visiting = null;
    MP.returning = false;
    MP.home = null;
    delete document.body.dataset.visit;
    banner();
  }
  if (!quiet) toast("Back home.", "", "mp");
  drain();
  changed();
}
function banner() {
  let e = document.getElementById("mp-visit");
  if (!MP.visiting) {
    e?.remove();
    return;
  }
  if (!e) {
    e = document.createElement("div");
    e.id = "mp-visit";
    document.getElementById("hud").append(e);
  }
  e.innerHTML = `<span>Visiting <b></b></span><button class="btn" data-a="mp-drive">Drive here</button><button class="btn" data-a="mp-home">Go home</button>`;
  e.querySelector("b").textContent = `${MP.visiting.city} (${MP.visiting.name})`;
}

// ---------- leaving ----------
export function leaveRoom() {
  send({ t: "leave" });
  quit(false);
}
async function quit(fromServer) {
  if (MP.visiting) await returnHome(true);
  await saveLocal();
  MP.room = MP.me = MP.st = null;
  MP.ready = false;
  MPH.on = false;
  MP.match = 0;
  MP.queue = [];
  store.del("room");
  delete document.body.dataset.mp;
  if (!fromServer) changed();
}

// ---------- every frame: reports, visitor cars ----------
const tags = new Map();
function frame(dt) {
  if (!MP.room) return;
  const now = performance.now();
  if (MP.ready && !MP.visiting) {
    if (now - MP.lastReport > M().report * 1e3) report();
    if (MP.mode === "long" && now - MP.lastSnap > 300e3) sendSnap();
  }
  // our position for others in the same city
  if (P2.on && (MP.posT -= dt) < 0) {
    MP.posT = 0.2;
    const p = P2.car || P2.foot;
    if (p) send({ t: "vpos", x: p.x, y: p.y || 0, z: p.z, h: p.h, k: P2.car ? "car" : "walk" });
  }
  // everyone else's, smoothed
  const L = [];
  for (const [id, g] of MP.ghosts) {
    if (now - g.at > 4e3) {
      MP.ghosts.delete(id);
      continue;
    }
    const k = Math.min(1, dt * 8);
    g.cx += (g.x - g.cx) * k;
    g.cy += (g.y - g.cy) * k;
    g.cz += (g.z - g.cz) * k;
    let dh = g.h - g.ch;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    g.ch += dh * k;
    L.push({ id, x: g.cx, y: g.cy, z: g.cz, h: g.ch, k: g.k, name: g.name });
  }
  ghosts(L);
  labels(L);
}
const _v = new THREE.Vector3();
function labels(L) {
  const hud = document.getElementById("hud");
  for (const [id, e] of tags) if (!L.some((g) => g.id === id)) {
    e.remove();
    tags.delete(id);
  }
  for (const g of L) {
    let e = tags.get(g.id);
    if (!e) {
      e = document.createElement("div");
      e.className = "mp-tag";
      e.textContent = g.name;
      hud.append(e);
      tags.set(g.id, e);
    }
    _v.set(g.x, g.y + 0.4, g.z).project(R.cam);
    const vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
    e.style.display = vis ? "" : "none";
    if (vis) e.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(0)}px,${((1 - _v.y) / 2 * innerHeight).toFixed(0)}px) translate(-50%,-100%)`;
  }
}

MPH.frame = frame;
MPH.autosave = () => {
  saveLocal();
};
MPH.speed = (s) => {
  if (!MPH.on || MP.visiting) return null;
  if (MP.mode === "burst" && MP.st?.room.phase === "play") return M().speed;
  return null;
};
MPH.leave = () => {
  if (MP.room) leaveRoom();
};
export { drive2 };
