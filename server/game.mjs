// Brightwater game server: rooms, players, market, alliances, research, armies, spies, visits and news.
// The server is in charge of everything shared. Each player's own city runs in their browser; it reports a
// summary every few seconds, and the server sends back events for the city to apply (money, goods, damage).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { BRANCH, CITY_NAMES, MISSIONS, MODES, PER_BASE, SPY, TARGETS, TECH, TRADE, UNITS, basePrice, battle, defence, goodName, has, power, researchRate, score, slot, travel } from "../src/mp/rules.js";
import { GOODS } from "../src/catalog.js";

const now = () => Date.now() / 1000;
const rid = (n = 6) => crypto.randomBytes(n).toString("base64url").slice(0, n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v) => Math.round(v);
const COLORS = ["#d8402a", "#2b66c9", "#1b8f5a", "#e8a72c", "#8a4fd0", "#18a3a3", "#d0508f", "#6f7d2a"];
const money = (n) => "§" + Math.round(n).toLocaleString("en-US");

export class Lobby {
  constructor(dir) {
    this.dir = dir;
    this.rooms = new Map();
    this.conns = new Set();
    fs.mkdirSync(path.join(dir, "rooms"), { recursive: true });
    for (const f of fs.readdirSync(path.join(dir, "rooms"))) {
      try {
        const r = Room.from(this, JSON.parse(fs.readFileSync(path.join(dir, "rooms", f), "utf8")));
        this.rooms.set(r.id, r);
      } catch (e) {
        console.error("could not load room", f, e.message);
      }
    }
    if (this.rooms.size) console.log(`Loaded ${this.rooms.size} long-term world(s)`);
    setInterval(() => this.tick(), 1000);
    setInterval(() => this.saveAll(), 20e3);
  }
  online() {
    return [...this.conns].filter((c) => c.player).length;
  }
  connect(ws, ip) {
    const c = { ws, name: "", token: "", room: null, player: null, ip };
    this.conns.add(c);
    ws.onmessage = (txt) => {
      let m;
      try {
        m = JSON.parse(txt);
      } catch {
        return;
      }
      this.handle(c, m);
    };
    ws.onclose = () => {
      this.conns.delete(c);
      if (c.room && c.player) c.room.offline(c.player);
    };
  }
  send(c, m) {
    if (c.ws.open) c.ws.send(m);
  }
  list(tok) {
    return [...this.rooms.values()].map((r) => ({ mine: !!tok && [...r.players.values()].some((p) => p.token === tok), id: r.id, name: r.name, mode: r.mode, phase: r.phase, minutes: r.minutes, max: r.max, players: r.players.size, online: [...r.players.values()].filter((p) => p.online).length, host: r.players.get(r.host)?.name || "" }));
  }
  handle(c, m) {
    const t = m.t;
    if (t === "hello") {
      c.name = String(m.name || "Mayor").slice(0, 20).trim() || "Mayor";
      c.token = /^[\w-]{8,40}$/.test(m.token || "") ? m.token : rid(16);
      this.send(c, { t: "welcome", token: c.token, rooms: this.list(c.token) });
      // straight back into the room this browser was in
      if (m.room && this.rooms.has(m.room)) this.join(c, m.room, true);
      return;
    }
    if (!c.token) return this.send(c, { t: "err", msg: "Say hello first." });
    if (t === "rooms") return this.send(c, { t: "rooms", rooms: this.list(c.token) });
    if (t === "create") {
      const mode = m.mode === "long" ? "long" : "burst";
      const r = new Room(this, { id: rid(5), name: String(m.name || `${c.name}'s ${mode === "long" ? "world" : "match"}`).slice(0, 32), mode, minutes: clamp(+m.minutes || 15, 5, 30), max: clamp(+m.max || (mode === "long" ? 20 : 8), 2, 20) });
      this.rooms.set(r.id, r);
      this.join(c, r.id);
      return;
    }
    if (t === "join") return this.join(c, m.room);
    if (t === "leave") {
      if (c.room) c.room.leaveRoom(c);
      c.room = c.player = null;
      this.send(c, { t: "left", rooms: this.list(c.token) });
      return;
    }
    if (c.room && c.player) c.room.handle(c, c.player, m);
  }
  join(c, id, quiet) {
    const r = this.rooms.get(id);
    if (!r) return quiet ? null : this.send(c, { t: "err", msg: "That room is gone." });
    if (c.room && c.room !== r) c.room.leaveRoom(c);
    const why = r.enter(c);
    if (why) return quiet ? null : this.send(c, { t: "err", msg: why });
  }
  tick() {
    for (const r of this.rooms.values()) {
      try {
        r.tick();
      } catch (e) {
        console.error("tick", r.id, e);
      }
      // empty burst rooms go away after a while
      if (r.mode === "burst" && ![...r.players.values()].some((p) => p.online) && now() - r.lastSeen > 600) this.rooms.delete(r.id);
    }
  }
  saveAll() {
    for (const r of this.rooms.values()) if (r.mode === "long") r.save();
  }
}

class Room {
  constructor(lobby, o) {
    this.lobby = lobby;
    this.id = o.id;
    this.name = o.name;
    this.mode = o.mode;
    // BW_QUICK=1 shortens every wait, for testing
    this.M = { ...MODES[o.mode], ...process.env.BW_QUICK ? { shield: 4, cooldown: 4, build: 1, notice: 4, vote: 4, spyCd: 1, upkeep: 5, travel: 0.4, term: o.mode === "long" ? 20 : 0 } : {} };
    this.minutes = o.minutes;
    this.max = o.max;
    this.host = o.host || null;
    this.phase = o.phase || (o.mode === "long" ? "play" : "lobby");
    this.match = o.match || 0;
    this.startAt = o.startAt || 0;
    this.endAt = o.endAt || 0;
    this.players = new Map();
    this.allies = new Map();
    this.market = o.market || Object.fromEntries(TRADE.map((g) => [g, basePrice(g)]));
    this.moving = o.moving || [];
    this.news = o.news || [];
    this.chat = o.chat || [];
    this.offers = o.offers || [];
    this.final = o.final || null;
    this.nextShock = o.nextShock || now() + (this.mode === "burst" ? 150 : 6 * 3600);
    this.lastSeen = now();
    this.lastSent = 0;
    this.last = now();
    for (const p of o.players || []) this.players.set(p.id, Object.assign(blankPlayer(), p, { online: false, conn: null, visiting: null }));
    for (const a of o.allies || []) this.allies.set(a.id, a);
  }
  static from(lobby, o) {
    return new Room(lobby, o);
  }
  save() {
    const o = { id: this.id, name: this.name, mode: this.mode, minutes: this.minutes, max: this.max, host: this.host, phase: this.phase, match: this.match, startAt: this.startAt, endAt: this.endAt, market: this.market, moving: this.moving, news: this.news.slice(-80), chat: this.chat.slice(-150), offers: this.offers, final: this.final, nextShock: this.nextShock, allies: [...this.allies.values()], players: [...this.players.values()].map(({ conn, online, visiting, ...p }) => p) };
    const f = path.join(this.lobby.dir, "rooms", this.id + ".json");
    fs.writeFileSync(f + ".tmp", JSON.stringify(o));
    fs.renameSync(f + ".tmp", f);
  }

  // ---------- players coming and going ----------
  enter(c) {
    let p = [...this.players.values()].find((q) => q.token === c.token);
    if (!p) {
      if (this.players.size >= this.max) return "That room is full.";
      if (this.mode === "burst" && this.phase !== "lobby") return "That match has already started.";
      p = blankPlayer();
      p.id = rid(4);
      p.token = c.token;
      p.name = c.name;
      p.slot = this.freeSlot();
      p.city = CITY_NAMES[p.slot % CITY_NAMES.length];
      p.joined = now();
      p.shield = this.mode === "long" ? now() + this.M.shield : 0;
      this.players.set(p.id, p);
      if (!this.host) this.host = p.id;
      this.say(`${p.name} joined.`, "join");
    }
    p.name = c.name || p.name;
    p.conn = c;
    p.online = true;
    c.room = this;
    c.player = p;
    this.lastSeen = now();
    this.lobby.send(c, { t: "joined", room: this.id, me: p.id, mode: this.mode });
    this.flush(p);
    this.soon();
    return null;
  }
  freeSlot() {
    const used = new Set([...this.players.values()].map((p) => p.slot));
    for (let i = 0; ; i++) if (!used.has(i)) return i;
  }
  offline(p) {
    p.online = false;
    p.conn = null;
    p.visiting = null;
    if (this.mode === "burst" && this.phase === "lobby") {
      this.players.delete(p.id);
      if (this.host === p.id) this.host = [...this.players.keys()][0] || null;
    }
  }
  leaveRoom(c) {
    const p = c.player;
    if (!p) return;
    if (this.mode === "burst" && this.phase === "lobby") {
      this.players.delete(p.id);
      this.say(`${p.name} left.`, "join");
      if (this.host === p.id) this.host = [...this.players.keys()][0] || null;
    } else this.offline(p);
    p.conn = null;
  }

  // ---------- helpers ----------
  P(id) {
    return this.players.get(id);
  }
  say(text, kind = "news", to) {
    const n = { at: now(), text, kind };
    if (to) n.to = to;
    this.news.push(n);
    if (this.news.length > 120) this.news.splice(0, this.news.length - 120);
  }
  report(p, r) {
    p.reports.unshift({ at: now(), ...r });
    p.reports.length = Math.min(p.reports.length, 30);
  }
  // an event for a player's city: kept until their page says it was applied
  event(p, e) {
    e.id = ++p.evSeq;
    p.events.push(e);
    if (p.events.length > 200) p.events.splice(0, p.events.length - 200);
    this.flush(p);
  }
  flush(p) {
    if (p.online && p.conn && p.events.length) this.lobby.send(p.conn, { t: "ev", list: p.events });
  }
  // money and goods to or from a player's city, kept in step with their last report until the next one
  charge(p, money2, goods, why) {
    const g = {};
    for (const k in goods || {}) if (goods[k]) g[k] = goods[k];
    if (!money2 && !Object.keys(g).length) return;
    if (p.sum) {
      p.sum.money = (p.sum.money || 0) + (money2 || 0);
      p.sum.goods ||= {};
      for (const k in g) p.sum.goods[k] = (p.sum.goods[k] || 0) + g[k];
    }
    this.event(p, { k: "charge", money: round(money2 || 0), goods: g, why });
  }
  canPay(p, cost, goods) {
    if (this.sandbox(p)) return null;
    if ((p.sum?.money ?? 0) < cost) return `Not enough money: ${money(cost)} needed.`;
    for (const k in goods || {}) if ((p.sum?.goods?.[k] || 0) < goods[k]) return `Not enough ${goodName(k).toLowerCase()}: ${round(goods[k])} t needed.`;
    return null;
  }
  sandbox(p) {
    return !!p.sum?.sandbox;
  }
  ally(p) {
    return p.ally ? this.allies.get(p.ally) : null;
  }
  sameSide(a, b) {
    return a.ally && a.ally === b.ally;
  }
  scale(t) {
    return t * this.M.tech;
  }
  err(p, msg) {
    if (p.conn) this.lobby.send(p.conn, { t: "err", msg });
  }
  ok(p, msg) {
    if (p.conn) this.lobby.send(p.conn, { t: "ok", msg });
  }

  // ---------- messages ----------
  // everyone's view goes out shortly after anything changes
  soon() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.lastSent = now();
      for (const q of this.players.values()) if (q.online) this.sendState(q);
    }, 120);
  }
  handle(c, p, m) {
    const t = m.t;
    this.lastSeen = now();
    if (t !== "report" && t !== "vpos" && t !== "ack") this.soon();
    if (t === "ack") {
      const ids = new Set(m.ids || []);
      p.events = p.events.filter((e) => !ids.has(e.id));
      return;
    }
    if (t === "report") {
      const s = m.sum || {};
      p.sum = { pop: +s.pop || 0, money: +s.money || 0, net: +s.net || 0, happy: +s.happy || 0, edu: +s.edu || 0, lvl: +s.lvl || 1, goods: s.goods || {}, bases: s.bases || {}, sandbox: !!s.sandbox, day: s.day || 0, city: String(s.city || p.city).slice(0, 28) };
      p.city = p.sum.city;
      p.sumAt = now();
      return;
    }
    if (t === "snap") {
      if (typeof m.data === "string" && m.data.length < 12e6) {
        p.snap = m.data;
        p.snapAt = now();
        for (const q of this.players.values()) if (q.waitSnap === p.id) this.sendVisit(q, p);
      }
      return;
    }
    if (t === "start") return this.start(p);
    if (t === "restart") return this.restart(p);
    if (t === "chat") return this.chatMsg(p, m);
    if (t === "market") return this.trade(p, m);
    if (t === "offer") return this.offer(p, m);
    if (t === "answer") return this.answer(p, m);
    if (t === "research") return this.pick(p, m.tech);
    if (t === "recruit") return this.recruit(p, m.unit, m.n);
    if (t === "attack") return this.attack(p, m);
    if (t === "spy") return this.spy(p, m);
    if (t === "diplo") return this.diplo(p, m);
    if (t === "ally") return this.allyOp(p, m);
    if (t === "visit") return this.visit(p, m.target);
    if (t === "unvisit") {
      p.visiting = null;
      p.waitSnap = null;
      return;
    }
    if (t === "vpos") {
      // visitors see each other and the owner; the owner sees the visitors
      const target = p.visiting || p.id;
      const msg = { t: "vpos", who: p.id, name: p.name, x: +m.x || 0, z: +m.z || 0, h: +m.h || 0, k: m.k === "walk" ? "walk" : "car" };
      for (const q of this.players.values()) if (q !== p && q.online && (q.visiting === target || q.id === target && !q.visiting)) this.lobby.send(q.conn, msg);
      return;
    }
  }

  // ---------- match flow ----------
  start(p) {
    if (this.mode !== "burst" || this.phase !== "lobby") return;
    if (p.id !== this.host) return this.err(p, "Only the host can start.");
    this.match++;
    this.phase = "play";
    this.startAt = now() + 6;
    this.endAt = this.startAt + this.minutes * 60;
    this.moving = [];
    this.offers = [];
    this.allies.clear();
    this.final = null;
    this.news = [];
    this.market = Object.fromEntries(TRADE.map((g) => [g, basePrice(g)]));
    this.nextShock = this.startAt + 150;
    let i = 0;
    for (const q of this.players.values()) {
      Object.assign(q, blankPlayer(), { id: q.id, token: q.token, name: q.name, conn: q.conn, online: q.online, slot: i, city: CITY_NAMES[i % CITY_NAMES.length] });
      q.shield = this.startAt + this.M.shield;
      i++;
    }
    this.say(`The match begins: ${this.minutes} minutes. Build, trade, ally and fight.`, "big");
  }
  restart(p) {
    if (this.mode !== "burst" || this.phase !== "over" || p.id !== this.host) return;
    this.phase = "lobby";
    for (const [id, q] of this.players) if (!q.online) this.players.delete(id);
  }
  finish() {
    this.phase = "over";
    const rows = [...this.players.values()].map((q) => ({ id: q.id, name: q.name, city: q.city, ally: this.allies.get(q.ally)?.name || "", ...score(q) })).sort((a, b) => b.total - a.total);
    const byAlly = {};
    for (const r of rows) if (r.ally) byAlly[r.ally] = (byAlly[r.ally] || 0) + r.total;
    const topAlly = Object.entries(byAlly).sort((a, b) => b[1] - a[1])[0];
    this.final = { rows, ally: topAlly ? { name: topAlly[0], total: topAlly[1] } : null };
    this.say(rows.length ? `Time! ${rows[0].name} of ${rows[0].city} wins with ${rows[0].total} points.` : "Time!", "big");
    if (topAlly) this.say(`Strongest alliance: ${topAlly[0]} with ${topAlly[1]} points.`, "big");
  }

  // ---------- chat ----------
  chatMsg(p, m) {
    const text = String(m.text || "").slice(0, 240).trim();
    if (!text) return;
    const ch = m.ch === "ally" ? "ally" : m.ch && m.ch !== "all" && this.P(m.ch) ? m.ch : "all";
    if (ch === "ally" && !p.ally) return this.err(p, "You are not in an alliance.");
    this.chat.push({ at: now(), from: p.id, name: p.name, ch, ally: ch === "ally" ? p.ally : undefined, text });
    if (this.chat.length > 300) this.chat.splice(0, this.chat.length - 300);
  }

  // ---------- the market ----------
  trade(p, m) {
    const g = m.g, q = Math.floor(+m.qty || 0);
    if (!TRADE.includes(g) || q <= 0 || q > 1e5) return;
    const base = basePrice(g), cap = GOODS[g].m, logi = has(p, "logistics") ? 0.08 : 0;
    if (m.op === "sell") {
      if ((p.sum?.goods?.[g] || 0) < q) return this.err(p, `You have only ${round(p.sum?.goods?.[g] || 0)} t of ${goodName(g).toLowerCase()}.`);
      const avgP = this.market[g] * (1 - 0.125 * q / cap), got = q * avgP * (0.95 + logi);
      this.market[g] = Math.max(base * 0.3, this.market[g] * (1 - 0.25 * q / cap));
      this.charge(p, got, { [g]: -q }, "Market sale");
      this.ok(p, `Sold ${q} t of ${goodName(g).toLowerCase()} for ${money(got)}.`);
    } else {
      const avgP = this.market[g] * (1 + 0.125 * q / cap), cost = q * avgP * (1.05 - logi);
      const why = this.canPay(p, cost);
      if (why) return this.err(p, why);
      this.market[g] = Math.min(base * 3, this.market[g] * (1 + 0.25 * q / cap));
      this.charge(p, -cost, { [g]: q }, "Market purchase");
      this.ok(p, `Bought ${q} t of ${goodName(g).toLowerCase()} for ${money(cost)}.`);
    }
  }

  // ---------- offers between players: trades, gifts and peace ----------
  offer(p, m) {
    const to = this.P(m.to);
    if (!to || to === p) return;
    const clean = (o) => ({ money: Math.max(0, Math.floor(+o?.money || 0)), goods: Object.fromEntries(Object.entries(o?.goods || {}).filter(([g, n]) => TRADE.includes(g) && +n > 0).map(([g, n]) => [g, Math.floor(+n)])) });
    const kind = m.kind === "peace" ? "peace" : "trade";
    const o = { id: rid(6), kind, from: p.id, to: to.id, give: clean(m.give), get: clean(m.get), note: String(m.note || "").slice(0, 120), at: now(), until: now() + (this.mode === "burst" ? 90 : 86400) };
    if (kind === "trade") {
      const why = this.canPay(p, o.give.money, o.give.goods);
      if (why) return this.err(p, why);
      if (!o.give.money && !Object.keys(o.give.goods).length && !o.get.money && !Object.keys(o.get.goods).length) return this.err(p, "An offer needs something in it.");
    }
    this.offers.push(o);
    this.ok(p, kind === "peace" ? `Peace offered to ${to.name}.` : `Offer sent to ${to.name}.`);
  }
  answer(p, m) {
    const i = this.offers.findIndex((o) => o.id === m.id && (o.to === p.id || o.from === p.id));
    if (i < 0) return;
    const o = this.offers[i];
    this.offers.splice(i, 1);
    const a = this.P(o.from), b = this.P(o.to);
    if (!a || !b || !m.yes || o.from === p.id) {
      if (a && o.from !== p.id) this.report(a, { k: "offer", text: `${b?.name || "They"} turned down your ${o.kind === "peace" ? "peace offer" : "offer"}.` });
      return;
    }
    if (o.kind === "peace") {
      const until = now() + (this.mode === "burst" ? 180 : 3 * 86400);
      a.treaty[b.id] = until;
      b.treaty[a.id] = until;
      this.say(`${a.name} and ${b.name} signed a peace treaty.`, "diplo");
      return;
    }
    const w1 = this.canPay(a, o.give.money, o.give.goods), w2 = this.canPay(b, o.get.money, o.get.goods);
    if (w1 || w2) return this.err(p, w1 ? `${a.name} can no longer pay.` : w2);
    const neg = (x) => Object.fromEntries(Object.entries(x).map(([g, n]) => [g, -n]));
    const sum = (x, y) => {
      const r = { ...x };
      for (const k in y) r[k] = (r[k] || 0) + y[k];
      return r;
    };
    this.charge(a, o.get.money - o.give.money, sum(neg(o.give.goods), o.get.goods), "Trade with " + b.name);
    this.charge(b, o.give.money - o.get.money, sum(neg(o.get.goods), o.give.goods), "Trade with " + a.name);
    a.rep = clamp(a.rep + 1, 0, 100);
    b.rep = clamp(b.rep + 1, 0, 100);
    this.report(a, { k: "offer", text: `${b.name} accepted your offer.` });
    const what = (x) => [x.money ? money(x.money) : "", ...Object.entries(x.goods).map(([g, n]) => `${n} t ${goodName(g).toLowerCase()}`)].filter(Boolean).join(", ") || "nothing";
    this.say(`Trade: ${a.name} gave ${what(o.give)} to ${b.name} for ${what(o.get)}.`, "trade");
  }

  // ---------- research ----------
  pick(p, t) {
    const T = TECH[t];
    if (!T || has(p, t)) return;
    if (!T.req.every((r) => has(p, r))) return this.err(p, "Research what it builds on first.");
    p.cur = t;
  }

  // ---------- armies ----------
  recruit(p, u, n) {
    const U = UNITS[u];
    n = Math.floor(+n || 0);
    if (!U || n <= 0 || n > 200) return;
    if (U.tech && !has(p, U.tech)) return this.err(p, `Research ${TECH[U.tech].n} first.`);
    const bases = p.sum?.bases?.[U.base] || 0;
    if (!bases) return this.err(p, `Build a ${U.base === "barracks" ? "barracks" : U.base === "airbase" ? "air base" : "naval base"} first.`);
    const room = bases * PER_BASE[U.base] - this.count(p, U.base);
    if (room < n) return this.err(p, room > 0 ? `Room for only ${room} more. Build another base.` : "Your bases are full. Build another.");
    const goods = Object.fromEntries(Object.entries(U.goods).map(([g, k]) => [g, k * n]));
    const why = this.canPay(p, U.cost * n, goods);
    if (why) return this.err(p, why);
    this.charge(p, -U.cost * n, Object.fromEntries(Object.entries(goods).map(([g, k]) => [g, -k])), "Military");
    p.queue.push({ u, n, at: now() + this.M.build * (1 + Math.min(2, n * 0.05)) });
    this.ok(p, `Training ${n} ${U.n.toLowerCase()}.`);
  }
  // units of one kind of base: at home, on the move and in training
  count(p, base) {
    let n = 0;
    const of = (o) => {
      for (const [k, v] of Object.entries(o || {})) if (UNITS[k]?.base === base) n += v;
    };
    of(p.army);
    for (const q of p.queue) if (UNITS[q.u].base === base) n += q.n;
    for (const a of this.moving) if (a.from === p.id) of(a.units);
    return n;
  }
  attack(p, m) {
    if (this.phase !== "play" || now() < this.startAt) return this.err(p, "The match has not started.");
    const d = this.P(m.target);
    if (!d || d === p) return;
    if (this.sameSide(p, d)) return this.err(p, `${d.name} is your ally. Leave or betray the alliance first.`);
    if (d.shield > now()) return this.err(p, `${d.name} is under a peace shield for ${dur(d.shield - now())}.`);
    if (d.hitAt + this.M.cooldown > now()) return this.err(p, `${d.name} was hit recently. Wait ${dur(d.hitAt + this.M.cooldown - now())}.`);
    const units = {};
    for (const [k, v] of Object.entries(m.units || {})) {
      const n = Math.floor(+v || 0);
      if (UNITS[k] && n > 0) {
        if ((p.army[k] || 0) < n) return this.err(p, `You have only ${p.army[k] || 0} ${UNITS[k].n.toLowerCase()} at home.`);
        units[k] = n;
      }
    }
    if (!Object.keys(units).length) return this.err(p, "Pick some units to send.");
    // land forces without ships or planes go the long way round, by the regional highway
    const b = p.sum?.bases || {}, slow = Object.keys(units).some((k) => UNITS[k].dom === "land") && !b.navalbase && !b.airbase && !b.harbour;
    if (p.treaty[d.id] > now()) {
      p.rep = clamp(p.rep - 20, 0, 100);
      delete p.treaty[d.id];
      delete d.treaty[p.id];
      this.say(`${p.name} broke a peace treaty with ${d.name}!`, "betray");
    }
    const atWar = this.ally(p)?.wars?.includes(d.ally);
    if (!atWar) p.rep = clamp(p.rep - 2, 0, 100);
    for (const k in units) p.army[k] -= units[k];
    p.shield = 0;
    const a = { id: rid(6), from: p.id, to: d.id, units, mission: MISSIONS[m.mission] ? m.mission : "raid", aim: TARGETS[m.aim] ? m.aim : "", at: now(), arrive: now() + travel(slot(p.slot), slot(d.slot), units, this.M.travel, has(p, "logistics")) * (slow ? 1.6 : 1), ret: false };
    this.moving.push(a);
    this.ok(p, `Forces on the way to ${d.city}. Arrival in ${dur(a.arrive - now())}.`);
  }
  arrive(a) {
    const p = this.P(a.from), d = this.P(a.to);
    if (!p) return;
    if (a.ret) {
      for (const k in a.units) p.army[k] = (p.army[k] || 0) + a.units[k];
      if (Object.values(a.units).some((n) => n > 0)) this.report(p, { k: "back", text: "Your forces are home." });
      return;
    }
    if (!d) return this.home(p, a.units);
    const R = battle(p, d, a.units, Math.random(), this.mode);
    for (const k in R.dLost) d.army[k] = Math.max(0, (d.army[k] || 0) - R.dLost[k]);
    const lostTxt = (L) => Object.entries(L).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${UNITS[k].n.toLowerCase()}`).join(", ") || "none";
    if (R.win) {
      const cash = Math.max(0, Math.min(R.moneyCap, (d.sum?.money || 0) * R.take));
      const goods = {};
      const stock = Object.entries(d.sum?.goods || {}).filter(([g, n]) => TRADE.includes(g) && n > 5).sort((x, y) => y[1] * basePrice(y[0]) - x[1] * basePrice(x[0])).slice(0, 4);
      for (const [g, n] of stock) goods[g] = Math.floor(n * 0.15);
      this.event(d, { k: "raided", from: p.name, city: p.city, strikes: R.strikes, aim: a.mission === "strike" ? a.aim : "", money: round(cash), goods });
      if (d.sum) {
        d.sum.money -= cash;
        for (const g in goods) d.sum.goods[g] -= goods[g];
      }
      this.charge(p, cash, goods, "War spoils");
      p.wins++;
      p.loot += cash + Object.entries(goods).reduce((t, [g, n]) => t + n * basePrice(g), 0);
      d.losses++;
      this.say(`${p.city} ${a.mission === "strike" ? `struck the ${TARGETS[a.aim]?.toLowerCase() || "city"} of` : "raided"} ${d.city}${cash > 0 ? ` and took ${money(cash)}` : ""}.`, "war");
    } else {
      d.wins++;
      this.say(`${d.city} drove off an attack from ${p.city}.`, "war");
    }
    d.hitAt = now();
    const text = (me) => `${R.win === me ? "Victory" : "Defeat"} at ${d.city}. Strength ${round(R.r * 100)}% of the defence. Our losses: ${lostTxt(me ? R.lost : R.dLost)}. Their losses: ${lostTxt(me ? R.dLost : R.lost)}.${R.win ? ` ${R.strikes} strike${R.strikes > 1 ? "s" : ""} on the city.` : ""}`;
    this.report(p, { k: "battle", win: R.win, text: text(true) });
    this.report(d, { k: "battle", win: !R.win, text: `${p.city} attacked. ` + text(false) });
    this.home(p, R.back, a.to);
  }
  home(p, units, fromId) {
    const f = this.P(fromId);
    const t = f ? travel(slot(f.slot), slot(p.slot), units, this.M.travel, has(p, "logistics")) : 3;
    this.moving.push({ id: rid(6), from: p.id, to: fromId || p.id, units, ret: true, at: now(), arrive: now() + t });
  }

  // ---------- spies ----------
  spy(p, m) {
    const d = this.P(m.target), S = SPY[m.mission];
    if (!d || d === p || !S) return;
    if (S.tech && !has(p, S.tech)) return this.err(p, `Research ${TECH[S.tech].n} first.`);
    if (p.spyAt + this.M.spyCd > now()) return this.err(p, `Your spies need ${dur(p.spyAt + this.M.spyCd - now())} more.`);
    const why = this.canPay(p, S.cost);
    if (why) return this.err(p, why);
    this.charge(p, -S.cost, {}, "Spies");
    p.spyAt = now();
    const chance = clamp(S.base + (has(p, "intel") ? 0.15 : 0) - (has(d, "counter") ? 0.2 : 0) - Math.min(0.2, (d.sum?.bases?.police || 0) * 0.01), 0.1, 0.9);
    const ok = Math.random() < chance, caught = !ok && Math.random() < 0.7;
    if (caught) {
      p.rep = clamp(p.rep - 5, 0, 100);
      this.report(d, { k: "spy", text: `We caught a spy from ${p.city} trying to ${S.n.toLowerCase()}.` });
      this.report(p, { k: "spy", text: `Our spy was caught in ${d.city}.` });
      this.say(`A spy from ${p.city} was caught in ${d.city}.`, "spy");
      return;
    }
    if (!ok) return this.report(p, { k: "spy", text: `Our spy in ${d.city} found nothing and slipped away.` });
    if (m.mission === "scout") {
      const D = defence(d);
      this.report(p, { k: "spy", text: `Report on ${d.city}: treasury ${d.sum?.sandbox ? "unlimited" : money(d.sum?.money || 0)}, army ${Object.entries(d.army).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${UNITS[k].n.toLowerCase()}`).join(", ") || "none at home"}, defence land ${round(D.land)}, air ${round(D.air)}, sea ${round(D.sea)}. Research: ${d.tech.map((t) => TECH[t].n).join(", ") || "none"}.` });
    } else if (m.mission === "steal") {
      const can = d.tech.filter((t) => !has(p, t) && TECH[t].req.every((r) => has(p, r)));
      if (!can.length) return this.report(p, { k: "spy", text: `${d.city} has no research we can use yet.` });
      const t = can[Math.floor(Math.random() * can.length)];
      p.prog[t] = (p.prog[t] || 0) + this.scale(TECH[t].cost) * 0.5;
      this.report(p, { k: "spy", text: `We copied half of ${TECH[t].n} from ${d.city}.` });
      this.report(d, { k: "spy", text: "Someone broke into our research labs." });
    } else {
      this.event(d, { k: "sabotage" });
      this.report(p, { k: "spy", text: `Our agents blacked out a power plant in ${d.city}.` });
      this.report(d, { k: "spy", text: "Sabotage! A power plant was blacked out." });
      this.say(`Saboteurs struck a power plant in ${d.city}.`, "spy");
    }
  }

  // ---------- diplomacy ----------
  diplo(p, m) {
    if (m.op === "peace") return this.offer(p, { to: m.to, kind: "peace" });
  }

  // ---------- alliances ----------
  allyOp(p, m) {
    const op = m.op, A = this.ally(p);
    const role = A ? (A.leader === p.id ? "leader" : A.roles[p.id] || "member") : "";
    if (op === "create") {
      if (A) return this.err(p, "Leave your alliance first.");
      const name = String(m.name || "").slice(0, 24).trim();
      if (!name) return this.err(p, "Give the alliance a name.");
      if (p.noJoin > now()) return this.err(p, `No one will ally with you for ${dur(p.noJoin - now())}.`);
      const a = { id: rid(5), name, tag: String(m.tag || name.slice(0, 3)).toUpperCase().slice(0, 4), color: COLORS[this.allies.size % COLORS.length], leader: p.id, members: [p.id], roles: {}, bank: 0, votes: [], election: null, term: this.M.term ? now() + this.M.term : 0, applicants: [], invites: [], wars: [], founded: now(), log: [] };
      this.allies.set(a.id, a);
      p.ally = a.id;
      this.say(`${p.name} founded the alliance ${a.name} [${a.tag}].`, "ally");
      return;
    }
    if (op === "apply") {
      const a = this.allies.get(m.ally);
      if (!a || A) return;
      if (p.noJoin > now()) return this.err(p, `No one will ally with you for ${dur(p.noJoin - now())}.`);
      if (a.invites.includes(p.id)) return this.joinAlly(p, a);
      if (!a.applicants.includes(p.id)) a.applicants.push(p.id);
      this.propose(a, null, { kind: "admit", target: p.id });
      this.ok(p, `Asked to join ${a.name}. The members will vote.`);
      return;
    }
    if (op === "accept") {
      const a = this.allies.get(m.ally);
      if (!a || A || !a.invites.includes(p.id)) return;
      return this.joinAlly(p, a);
    }
    if (!A) return this.err(p, "You are not in an alliance.");
    if (op === "invite") {
      if (role !== "leader" && role !== "council") return this.err(p, "Only the leader and council can invite.");
      const q = this.P(m.to);
      if (!q || q.ally === A.id) return;
      if (!A.invites.includes(q.id)) A.invites.push(q.id);
      this.report(q, { k: "ally", text: `${A.name} invites you to join.`, invite: A.id });
      return;
    }
    if (op === "leave") {
      if (p.leaving) return;
      p.leaving = now() + this.M.notice;
      this.allyLog(A, `${p.name} gave notice and leaves in ${dur(this.M.notice)}.`);
      return;
    }
    if (op === "betray") {
      const share = A.members.length ? Math.floor(A.bank / A.members.length) : 0;
      A.bank -= share;
      if (share) this.charge(p, share, {}, "Alliance funds");
      p.rep = clamp(p.rep - 25, 0, 100);
      this.dropMember(A, p, "betray");
      this.say(`${p.name} betrayed ${A.name}${share ? `, taking ${money(share)} from the treasury` : ""}!`, "betray");
      for (const id of A.members) this.report(this.P(id), { k: "ally", text: `${p.name} has betrayed us.` });
      return;
    }
    if (op === "propose") return this.propose(A, p, m);
    if (op === "vote") {
      const v = A.votes.find((x) => x.id === m.vote);
      if (!v || v.target === p.id) return;
      v.yes = v.yes.filter((x) => x !== p.id);
      v.no = v.no.filter((x) => x !== p.id);
      (m.yes ? v.yes : v.no).push(p.id);
      this.settleVote(A, v);
      return;
    }
    if (op === "deposit") {
      const n = Math.floor(+m.amount || 0);
      if (n <= 0) return;
      const why = this.canPay(p, n);
      if (why) return this.err(p, why);
      this.charge(p, -n, {}, "Alliance funds");
      A.bank += n;
      this.allyLog(A, `${p.name} paid ${money(n)} into the treasury.`);
      return;
    }
    if (op === "pay") {
      if (role !== "leader" && role !== "treasurer") return this.err(p, "Only the leader and treasurer can pay from the treasury.");
      const q = this.P(m.to), n = Math.floor(+m.amount || 0);
      if (!q || q.ally !== A.id || n <= 0 || n > A.bank) return this.err(p, "The treasury cannot pay that.");
      A.bank -= n;
      this.charge(q, n, {}, "Alliance funds");
      this.allyLog(A, `${p.name} paid ${money(n)} from the treasury to ${q.name}.`);
      return;
    }
    if (op === "role") {
      if (role !== "leader") return this.err(p, "Only the leader gives out roles.");
      const q = this.P(m.to);
      if (!q || q.ally !== A.id || q.id === p.id) return;
      const r = ["council", "treasurer", "general"].includes(m.role) ? m.role : null;
      if (r === "council" && Object.values(A.roles).filter((x) => x === "council").length >= 3) return this.err(p, "The council has three seats.");
      if (r === "treasurer" || r === "general") for (const id in A.roles) if (A.roles[id] === r) delete A.roles[id];
      if (r) A.roles[q.id] = r;
      else delete A.roles[q.id];
      this.allyLog(A, r ? `${q.name} is now ${r}.` : `${q.name} no longer holds a role.`);
      return;
    }
    if (op === "stand") {
      if (!A.election) return this.err(p, "There is no election.");
      A.election.cands[p.id] ||= [];
      this.allyLog(A, `${p.name} stands for leader.`);
      return;
    }
    if (op === "elect") {
      if (!A.election || !A.election.cands[m.cand]) return;
      for (const k in A.election.cands) A.election.cands[k] = A.election.cands[k].filter((x) => x !== p.id);
      A.election.cands[m.cand].push(p.id);
      return;
    }
    if (op === "war" || op === "peace" || op === "kick" || op === "noconf") return this.propose(A, p, { kind: op, target: m.target });
  }
  joinAlly(p, a) {
    if (a.members.length >= this.M.ally) return this.err(p, `${a.name} is full (${this.M.ally} members).`);
    a.members.push(p.id);
    a.invites = a.invites.filter((x) => x !== p.id);
    a.applicants = a.applicants.filter((x) => x !== p.id);
    a.votes = a.votes.filter((v) => !(v.kind === "admit" && v.target === p.id));
    p.ally = a.id;
    p.leaving = 0;
    this.say(`${p.name} joined ${a.name}.`, "ally");
  }
  dropMember(A, p, why) {
    A.members = A.members.filter((x) => x !== p.id);
    delete A.roles[p.id];
    p.ally = null;
    p.leaving = 0;
    if (why === "betray") p.noJoin = now() + this.M.notice;
    for (const v of A.votes) {
      v.yes = v.yes.filter((x) => x !== p.id);
      v.no = v.no.filter((x) => x !== p.id);
    }
    if (!A.members.length) {
      this.allies.delete(A.id);
      this.say(`${A.name} has broken up.`, "ally");
      return;
    }
    if (A.leader === p.id) {
      A.leader = null;
      this.election(A, "The leader is gone.");
    }
  }
  allyLog(A, text) {
    A.log.unshift({ at: now(), text });
    A.log.length = Math.min(A.log.length, 40);
  }
  propose(A, p, m) {
    const kind = m.kind, target = m.target;
    if (!["admit", "kick", "war", "peace", "noconf"].includes(kind)) return;
    if (p) {
      const role = A.leader === p.id ? "leader" : A.roles[p.id] || "member";
      if ((kind === "war" || kind === "peace") && !["leader", "council", "general"].includes(role)) return this.err(p, "Only the leader, council and general can call a war or peace vote.");
      if (kind === "noconf" && !A.leader) return;
    }
    if (kind === "war" && (!this.allies.has(target) || target === A.id || A.wars.includes(target))) return;
    if (kind === "peace" && !A.wars.includes(target)) return;
    if (kind === "kick" && (!A.members.includes(target) || target === A.leader)) return this.err(p, "A leader can only go by a vote of no confidence.");
    if (A.votes.some((v) => v.kind === kind && v.target === (kind === "noconf" ? A.leader : target))) return;
    const v = { id: rid(5), kind, target: kind === "noconf" ? A.leader : target, by: p?.id || null, yes: p ? [p.id] : [], no: [], until: now() + this.M.vote };
    A.votes.push(v);
    const tn = this.P(v.target)?.name || this.allies.get(v.target)?.name || "";
    this.allyLog(A, { admit: `Vote: let ${tn} join?`, kick: `Vote: expel ${tn}?`, war: `Vote: declare war on ${tn}?`, peace: `Vote: make peace with ${tn}?`, noconf: `Vote of no confidence in ${tn}.` }[kind]);
    this.settleVote(A, v);
  }
  settleVote(A, v, late) {
    const voters = A.members.filter((x) => x !== v.target).length || 1;
    const pass = v.yes.length > voters / 2 || late && v.yes.length > v.no.length;
    const fail = v.no.length >= voters / 2 || late && !pass;
    if (!pass && !fail) return;
    A.votes = A.votes.filter((x) => x !== v);
    const t = this.P(v.target), ta = this.allies.get(v.target);
    if (!pass) return this.allyLog(A, `The vote failed.`);
    if (v.kind === "admit" && t && !t.ally) this.joinAlly(t, A);
    else if (v.kind === "kick" && t && t.ally === A.id) {
      this.dropMember(A, t, "kick");
      this.say(`${A.name} expelled ${t.name}.`, "ally");
      this.report(t, { k: "ally", text: `You were expelled from ${A.name}.` });
    } else if (v.kind === "war" && ta) {
      A.wars.push(ta.id);
      ta.wars.includes(A.id) || ta.wars.push(A.id);
      this.say(`${A.name} declared war on ${ta.name}!`, "war");
    } else if (v.kind === "peace" && ta) {
      A.wars = A.wars.filter((x) => x !== ta.id);
      ta.wars = ta.wars.filter((x) => x !== A.id);
      this.say(`${A.name} and ${ta.name} made peace.`, "diplo");
    } else if (v.kind === "noconf" && t && A.leader === t.id) {
      A.leader = null;
      this.say(`${A.name} voted out its leader, ${t.name}.`, "betray");
      this.election(A, `${t.name} lost a vote of no confidence.`);
    }
  }
  election(A, why) {
    if (A.election) return;
    A.election = { until: now() + this.M.vote, cands: {} };
    this.allyLog(A, `${why} An election is open: stand, then vote.`);
  }
  closeElection(A) {
    const E = A.election;
    A.election = null;
    let best = null, bv = -1;
    for (const [id, vs] of Object.entries(E.cands)) {
      const q = this.P(id);
      if (!q || q.ally !== A.id) continue;
      const v = vs.filter((x) => A.members.includes(x)).length + (q.rep / 1000);
      if (v > bv) {
        bv = v;
        best = q;
      }
    }
    if (!best) best = A.members.map((id) => this.P(id)).filter(Boolean).sort((a, b) => b.rep - a.rep)[0];
    if (!best) return;
    A.leader = best.id;
    delete A.roles[best.id];
    A.term = this.M.term ? now() + this.M.term : 0;
    this.say(`${best.name} was elected leader of ${A.name}.`, "ally");
  }

  // ---------- visits ----------
  visit(p, target) {
    const d = this.P(target);
    if (!d || d === p) return;
    p.visiting = d.id;
    if (d.online && d.conn) {
      p.waitSnap = d.id;
      this.event(d, { k: "snapReq" });
      // an old snapshot will do if the owner is slow
      setTimeout(() => {
        if (p.waitSnap === d.id && d.snap) this.sendVisit(p, d);
      }, 8e3);
    } else if (d.snap) this.sendVisit(p, d);
    else return this.err(p, `${d.city} has not been shared yet.`);
  }
  sendVisit(p, d) {
    p.waitSnap = null;
    if (!p.online || p.visiting !== d.id) return;
    this.lobby.send(p.conn, { t: "visit", target: d.id, name: d.name, city: d.city, data: d.snap });
    const pay = round((300 + Math.sqrt(d.sum?.pop || 0) * 25) * (has(d, "tourism") ? 1.6 : 1));
    if (d.lastTourist?.[p.id] > now() - (this.mode === "burst" ? 60 : 3600)) return;
    d.lastTourist ||= {};
    d.lastTourist[p.id] = now();
    this.charge(d, pay, {}, "Visitors");
    this.report(d, { k: "visit", text: `${p.name} from ${p.city} is visiting your city and spent ${money(pay)}.` });
  }

  // ---------- the clock ----------
  tick() {
    const t = now(), dt = Math.min(5, t - this.last);
    this.last = t;
    if (this.phase === "play" && t >= this.startAt) {
      for (const p of this.players.values()) this.tickPlayer(p, dt, t);
      // armies arrive
      const due = this.moving.filter((a) => a.arrive <= t);
      this.moving = this.moving.filter((a) => a.arrive > t);
      for (const a of due) this.arrive(a);
      // prices drift back
      const k = dt / (this.mode === "burst" ? 70 : 4 * 3600);
      for (const g of TRADE) this.market[g] += (basePrice(g) - this.market[g]) * k;
      // the world throws something in now and then
      if (t > this.nextShock) {
        this.nextShock = t + (this.mode === "burst" ? 140 + Math.random() * 80 : (5 + Math.random() * 4) * 3600);
        this.shock();
      }
      // alliances: votes, notice periods, elections, terms
      for (const A of [...this.allies.values()]) {
        for (const v of [...A.votes]) if (v.until <= t) this.settleVote(A, v, true);
        if (A.election && A.election.until <= t) this.closeElection(A);
        if (A.term && A.term <= t && A.leader && !A.election) {
          A.term = 0;
          this.election(A, "The leader's term is up.");
        }
        for (const id of [...A.members]) {
          const q = this.P(id);
          if (q?.leaving && q.leaving <= t) {
            this.dropMember(A, q, "leave");
            this.say(`${q.name} left ${A.name}.`, "ally");
          }
        }
      }
      this.offers = this.offers.filter((o) => o.until > t);
      if (this.mode === "burst" && t >= this.endAt) this.finish();
    }
    if (t - this.lastSent >= (this.mode === "burst" ? 1 : 2)) {
      this.lastSent = t;
      for (const p of this.players.values()) if (p.online) this.sendState(p);
    }
  }
  tickPlayer(p, dt, t) {
    // research
    if (p.cur && !has(p, p.cur)) {
      p.prog[p.cur] = (p.prog[p.cur] || 0) + researchRate(p.sum) * dt;
      const T = TECH[p.cur];
      if (p.prog[p.cur] >= this.scale(T.cost)) {
        if (T.tier === 3 && !(p.sum?.bases?.testrange > 0)) p.proto = p.cur;
        else {
          p.tech.push(p.cur);
          p.proto = null;
          this.report(p, { k: "tech", text: `Research done: ${T.n}. ${T.t}` });
          if (T.tier === 3) this.say(`${p.city} has finished ${T.n}.`, "tech");
          delete p.prog[p.cur];
          p.cur = null;
        }
      }
    }
    // training
    for (const q of [...p.queue]) if (q.at <= t) {
      p.army[q.u] = (p.army[q.u] || 0) + q.n;
      p.queue.splice(p.queue.indexOf(q), 1);
    }
    // upkeep
    p.upAcc = (p.upAcc || 0) + dt;
    if (p.upAcc >= this.M.upkeep) {
      p.upAcc = 0;
      let n = 0;
      const all = { ...p.army };
      for (const a of this.moving) if (a.from === p.id) for (const k in a.units) all[k] = (all[k] || 0) + a.units[k];
      for (const [k, v] of Object.entries(all)) n += (UNITS[k]?.up || 0) * v;
      if (n > 0) this.charge(p, -n * (has(p, "banking") ? 0.75 : 1), {}, "Military upkeep");
    }
  }
  shock() {
    const g = ["oil", "steel", "electronics", "food", "fuel", "rare", "plastics"][Math.floor(Math.random() * 7)];
    const up = Math.random() < 0.6, f = up ? 1.5 + Math.random() * 0.5 : 0.55;
    this.market[g] = clamp(this.market[g] * f, basePrice(g) * 0.3, basePrice(g) * 3);
    this.say(up ? `Shortage! ${goodName(g)} prices jump ${round((f - 1) * 100)}%.` : `Glut: ${goodName(g).toLowerCase()} floods the market, prices fall.`, "market");
  }

  // ---------- what each player sees ----------
  sendState(p) {
    if (!p.conn) return;
    const t = now(), A = this.ally(p);
    const pub = (q) => ({ id: q.id, name: q.name, city: q.city, slot: q.slot, online: q.online, pop: round(q.sum?.pop || 0), lvl: q.sum?.lvl || 1, ally: q.ally, rep: round(q.rep), shield: Math.max(0, round(q.shield - t)), hit: Math.max(0, round(q.hitAt + this.M.cooldown - t)), score: score(q).total, treaty: p.treaty[q.id] > t ? round(p.treaty[q.id] - t) : 0, snap: !!q.snap, war: !!(A && q.ally && A.wars.includes(q.ally)) });
    const view = {
      t: "state",
      now: t,
      room: { id: this.id, name: this.name, mode: this.mode, phase: this.phase, minutes: this.minutes, startAt: this.startAt, endAt: this.endAt, host: this.host, match: this.match, final: this.final },
      me: { id: p.id, city: p.city, army: p.army, queue: p.queue.map((q) => ({ u: q.u, n: q.n, left: Math.max(0, round(q.at - t)) })), tech: p.tech, cur: p.cur, prog: p.cur ? round(p.prog[p.cur] || 0) : 0, partial: p.prog, proto: p.proto, rate: Math.round(researchRate(p.sum) * 10) / 10, rep: round(p.rep), ally: p.ally, shield: Math.max(0, round(p.shield - t)), spy: Math.max(0, round(p.spyAt + this.M.spyCd - t)), leaving: p.leaving ? round(p.leaving - t) : 0, score: score(p), def: defence(p), power: round(power(p.army, p)), reports: p.reports.slice(0, 20), noJoin: Math.max(0, round((p.noJoin || 0) - t)) },
      players: [...this.players.values()].map(pub),
      allies: [...this.allies.values()].map((a) => ({ id: a.id, name: a.name, tag: a.tag, color: a.color, leader: a.leader, members: a.members, wars: a.wars, size: a.members.length })),
      ally: A ? { id: A.id, bank: round(A.bank), roles: A.roles, votes: A.votes.map((v) => ({ ...v, left: round(v.until - t) })), election: A.election ? { left: round(A.election.until - t), cands: A.election.cands } : null, term: A.term ? round(A.term - t) : 0, applicants: A.applicants, invites: A.invites, log: A.log.slice(0, 20) } : null,
      market: Object.fromEntries(TRADE.map((g) => [g, Math.round(this.market[g] * 100) / 100])),
      moving: this.moving.filter((a) => a.from === p.id || a.to === p.id && !a.ret).map((a) => ({ id: a.id, from: a.from, to: a.to, ret: a.ret, mission: a.mission, aim: a.aim, left: Math.max(0, round(a.arrive - t)), total: round(a.arrive - a.at), units: a.from === p.id ? a.units : null })),
      news: this.news.filter((n) => !n.to || n.to === p.id).slice(-40),
      chat: this.chat.filter((c) => c.ch === "all" || c.ch === "ally" && c.ally === p.ally || c.ch === p.id || c.from === p.id && c.ch !== "ally").slice(-60),
      offers: this.offers.filter((o) => o.to === p.id || o.from === p.id).map((o) => ({ ...o, left: round(o.until - t) })),
      invites: [...this.allies.values()].filter((a) => a.invites.includes(p.id)).map((a) => a.id)
    };
    this.lobby.send(p.conn, view);
  }
}

function blankPlayer() {
  return { id: "", token: "", name: "", city: "", slot: 0, online: false, conn: null, sum: null, sumAt: 0, army: {}, queue: [], tech: [], cur: null, prog: {}, proto: null, rep: 50, ally: null, leaving: 0, noJoin: 0, wins: 0, losses: 0, loot: 0, shield: 0, hitAt: -1e9, spyAt: -1e9, events: [], evSeq: 0, reports: [], snap: "", snapAt: 0, visiting: null, waitSnap: null, treaty: {}, upAcc: 0, joined: 0 };
}

function dur(s) {
  s = Math.max(0, Math.round(s));
  if (s < 90) return `${s} s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  if (s < 172800) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} days`;
}

export { BRANCH };
