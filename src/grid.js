// Brightwater: grid.js
// Power lines, cables and pipes: what their ends join, where pylons stand, and how much flows through each one.
// Streets with pipes and wires underneath share freely among themselves, as they always did. A line joins two such
// street networks, or a plant that stands away from any street, and carries no more than its capacity.
// Both sides use this file; only the worker solves the flows.
import { clamp, idx, inMap } from "./util.js";
import { W } from "./world.js";
import { LINES, ROADS } from "./roadinfo.js";
import { S } from "./catalog.js";
import { nearest, net } from "./net.js";
import { C2, at, live } from "./city.js";

export const MEDIA = ["power", "water", "sewer", "oil"];
export const len = (l) => Math.hypot(l.x1 - l.x0, l.y1 - l.y0);

// can a line of this kind plug into the building?
export function plugs(s, m) {
  const c = S[s];
  if (!c) return false;
  if (m === "power") return !!(c.power || c.hub || s === "gridlink");
  if (m === "water") return !!(c.water || c.tank || s === "waterlink");
  if (m === "sewer") return !!c.sewage;
  return !!(c.pool === "oil" || c.store || c.use?.oil || c.burn || s === "harbour" || s === "depot");
}
const carries = (m) => (s) => s.k === 0 && (m === "oil" || ROADS[s.t].util);

// what the end of a line at (x, y) joins: { b } a building, { s } a street, or nothing
export function joint(x, y, m) {
  const b = at(x, y);
  if (b?.s && plugs(b.s, m)) return { b };
  if (m === "power") return {};
  const n = nearest(x, y, 1.1, carries(m));
  return n && n.d < ROADS[n.seg.t].tw + 0.15 ? { s: n.seg } : {};
}
const spot = (x, y) => "p" + Math.round(x * 50) + "," + Math.round(y * 50);
const nodeOf = (x, y, m) => {
  const j = joint(x, y, m);
  return j.b ? "b" + j.b.id : j.s ? "r" + (m === "oil" ? j.s.cm : j.s.um) : spot(x, y);
};

// All the links of one kind: lines, and the buildings that pass what they carry on to their own street.
export function links(m) {
  const E = [], hubs = new Set();
  for (const l of net.li) if (LINES[l.t].m === m) {
    const a = nodeOf(l.x0, l.y0, m), b = nodeOf(l.x1, l.y1, m);
    for (const k of [a, b]) if (k[0] === "b") hubs.add(+k.slice(1));
    if (a !== b) E.push({ a, b, cap: LINES[l.t].cap, id: l.id });
  }
  for (const id of hubs) {
    const b = C2.b.get(id), r = m === "oil" ? b.net : b.un;
    if (r) E.push({ a: "b" + id, b: "r" + r, cap: live(b) ? S[b.s].hub || 1e9 : 0, id: 0 });
  }
  return { E, hubs };
}

// Sends as much as it can from where it is made to where it is wanted, shortest way first. Call send() again with more
// sources or takers and it goes on with the room that is left. Returns what each source gave and each taker got.
export class Flow {
  constructor(E) {
    this.ix = new Map();
    this.to = [[], []];
    this.on = [];
    this.S = this.node("S");
    this.T = this.node("T");
    this.E = E.map((e) => [e, this.arc(this.node(e.a), this.node(e.b), e.cap, e.cap)]);
  }
  node(k) {
    let i = this.ix.get(k);
    if (i === void 0) {
      this.ix.set(k, i = this.ix.size);
      this.to[i] = [];
    }
    return i;
  }
  // arcs lie in pairs: i and i ^ 1 are the two directions
  arc(a, b, cap, back = 0) {
    const i = this.on.length;
    this.on.push({ to: b, cap, full: cap }, { to: a, cap: back, full: back });
    this.to[a].push(i);
    this.to[b].push(i + 1);
    return i;
  }
  send(give, take) {
    const A = [...give].filter((q) => q[1] > 1e-6).map(([k, v]) => [k, this.arc(this.S, this.node(k), v)]), B = [...take].filter((q) => q[1] > 1e-6).map(([k, v]) => [k, this.arc(this.node(k), this.T, v)]);
    for (let guard = 0; guard < 5e3; guard++) {
      const from = new Int32Array(this.ix.size).fill(-1), q = [this.S];
      from[this.S] = -2;
      for (let i = 0; i < q.length && from[this.T] === -1; i++) for (const e of this.to[q[i]]) {
        const o = this.on[e];
        if (o.cap > 1e-6 && from[o.to] === -1) {
          from[o.to] = e;
          q.push(o.to);
        }
      }
      if (from[this.T] === -1) break;
      let n = 1e12;
      for (let v = this.T; v !== this.S; v = this.on[from[v] ^ 1].to) n = Math.min(n, this.on[from[v]].cap);
      for (let v = this.T; v !== this.S; v = this.on[from[v] ^ 1].to) {
        this.on[from[v]].cap -= n;
        this.on[from[v] ^ 1].cap += n;
      }
    }
    const used = (L) => new Map(L.map(([k, i]) => [k, this.on[i].full - this.on[i].cap]));
    const out = { gave: used(A), got: used(B) };
    // what they still want is asked for again by the next send, so it must not count twice
    for (const [, i] of B) this.on[i].full -= this.on[i].cap, this.on[i].cap = 0;
    return out;
  }
  // what runs through each line, by its id
  loads() {
    const o = {};
    for (const [e, i] of this.E) if (e.id) o[e.id] = this.on[i].full - this.on[i].cap; // below 0: it runs from the far end to the near one
    return o;
  }
}

// groups of joined-up oil pipes: node -> group number
export function groups(E) {
  const up = new Map(), top = (a) => {
    while (up.get(a) !== a) a = up.get(a);
    return a;
  };
  for (const e of E) {
    for (const k of [e.a, e.b]) if (!up.has(k)) up.set(k, k);
    up.set(top(e.a), top(e.b));
  }
  const o = new Map();
  for (const k of up.keys()) o.set(k, top(k));
  return o;
}

// ---- pylons ----
// Evenly along the line, stepping aside for roads and buildings. The ends get one too, unless they are at a plant.
export function pylons(l) {
  const T = LINES[l.t], L = len(l), n = Math.max(1, Math.ceil(L / T.span)), tx = (l.x1 - l.x0) / L, ty = (l.y1 - l.y0) / L, out = [];
  const free = (x, y) => {
    const i = inMap(Math.floor(x), Math.floor(y)) ? idx(Math.floor(x), Math.floor(y)) : -1;
    return i >= 0 && !W.road[i] && !W.bid[i] && W.edge[i] !== 1 && W.edge[i] !== 2;
  };
  for (let i = 0; i <= n; i++) {
    const end = i === 0 || i === n, d0 = L * i / n;
    let d = d0;
    if (end) {
      const b = at(l.x0 + tx * d, l.y0 + ty * d);
      if (b?.s && plugs(b.s, "power")) {
        out.push({ x: l.x0 + tx * d, y: l.y0 + ty * d, b });
        continue;
      }
    } else for (const e of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5]) if (free(l.x0 + tx * (d0 + e), l.y0 + ty * (d0 + e))) {
      d = d0 + e;
      break;
    }
    out.push({ x: l.x0 + tx * d, y: l.y0 + ty * d, end });
  }
  return out;
}

// the tiles under a line in the air, kept free of houses
export function wireTiles() {
  W.wire.fill(0);
  for (const l of net.li) if (LINES[l.t].air) {
    const L = len(l), n = Math.ceil(L * 2);
    for (let i = 0; i <= n; i++) {
      const x = l.x0 + (l.x1 - l.x0) * i / n, y = l.y0 + (l.y1 - l.y0) * i / n;
      for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) if (inMap(Math.floor(x + a), Math.floor(y + b))) W.wire[idx(Math.floor(x + a), Math.floor(y + b))] = 1;
    }
  }
}

// the line nearest to a point, for taking one away
export function lineAt(u, v, most = 0.8) {
  let b = null;
  for (const l of net.li) {
    const L = len(l), t = clamp(((u - l.x0) * (l.x1 - l.x0) + (v - l.y0) * (l.y1 - l.y0)) / (L * L), 0, 1), x = l.x0 + (l.x1 - l.x0) * t, y = l.y0 + (l.y1 - l.y0) * t, d = Math.hypot(x - u, y - v);
    if (d < most) {
      most = d;
      b = { l, t, x, y, d };
    }
  }
  return b;
}
