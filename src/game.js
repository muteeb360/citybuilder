// Brightwater: game.js
import { MPH } from "./mp/hooks.js";
import { P2, abort, bind, enter, keyDown, keyUp, keysClear, update } from "./street.js";
import { AREA, DX, DY, HALF, N, clamp, fmt, hash2, idx, inMap, money, onSize, AN } from "./util.js";
import { W, corner, generate, hi, lotHeight, nearWater, owned, refreshTiles } from "./world.js";
import { model } from "./models.js";
import { LodPool, clearBlocks, joinBlock, leaveBlock } from "./blocks.js";
import { U } from "./mats.js";
import { R, ZC, camUpdate, farthest, frame, ghost, pick, ray, resize, setHour, setOverlay, setQuality, showRoad, showTiles, thumbStep, updateFar, updateRoads, updateTerrain, updateTrees, updateZones } from "./render.js";
import { C2, access, afford, areaPrice, areasAllowed, at, canPlace, cells, deposit, poolAt, curved, date, dirty, ev, facing, fireTick, f, fits, frontage, grant, modelId, pay, place, removeB, setB } from "./city.js";
import { along, curveTable, channel, high, land, list, nearest, net, nodeNear, roadLength, softLand } from "./net.js";
import { LINES, ROADS, WAYS } from "./roadinfo.js";
import { joint, lineAt } from "./grid.js";
import { HUE, clearLines, drawLines } from "./lines.js";
import { arcTo, buildCut, buildRing, buildRoad, buildUpgrade, heading, lift, planCut, planRing, planRoad, planUpgrade, snap as snapRoad, toggleLights, undoNet, buildFill, buildWay, planFill, planWay, snapWay, wayHeading, buildLine, cutLine, planLine, snapLine, buildRail, planRail, railHeading, snapRail } from "./lay.js";
import { isRail, rails, railed, stationSpots } from "./rail.js";
import { berth, ferryLines, sideOf } from "./nav.js";
import { perfFrame, perfOn, showPerf } from "./perf.js";
import { fresh, govern, onStep } from "./smooth.js";
import { L, adopt, ask, flush, watch } from "./link.js";
import { GOODS, LEVELS, S, ZONES } from "./catalog.js";
import { yieldOf } from "./econ.js";
import { agents, clearAgents, crane, disaster, emit, firework, furniture, icons, notePath, onAgent, rebuildSmoke, uncrane, unwatchB, watchB, weather } from "./agents.js";
import { play, start, tick } from "./audio.js";
import { edits, save } from "./save.js";
import { act, bname, closeAll, closeSheets, confirmBar, cost, enter2, goal, inspect, levelUp, moveCost, photo, refresh, roadBar, speed, tileInfo, toast, toolState, undoState, viewState } from "./ui.js";

var pools = /* @__PURE__ */ new Map();
var TINT = {
  R1: [[0.9, 0.84, 0.7], [0.8, 0.66, 0.48], [0.6, 0.7, 0.68], [0.86, 0.58, 0.4], [0.52, 0.64, 0.52], [0.9, 0.88, 0.84], [0.7, 0.42, 0.32], [0.46, 0.58, 0.7], [0.9, 0.72, 0.38], [0.72, 0.56, 0.6]],
  R2: [[0.86, 0.8, 0.68], [0.74, 0.5, 0.36], [0.6, 0.34, 0.26], [0.62, 0.68, 0.68], [0.86, 0.68, 0.46], [0.5, 0.57, 0.62], [0.82, 0.76, 0.74], [0.46, 0.32, 0.26], [0.78, 0.62, 0.5]],
  C1: [[0.9, 0.84, 0.72], [0.74, 0.46, 0.32], [0.5, 0.68, 0.68], [0.9, 0.7, 0.36], [0.72, 0.68, 0.64], [0.46, 0.54, 0.62]],
  C2: [[0.96, 0.97, 1], [0.7, 0.88, 1], [1, 0.84, 0.66], [0.62, 0.82, 0.78], [0.82, 0.74, 0.92], [0.56, 0.7, 0.86]],
  IN: [[0.7, 0.74, 0.72], [0.56, 0.66, 0.76], [0.8, 0.68, 0.48], [0.54, 0.62, 0.54], [0.74, 0.54, 0.44]],
  OF: [[0.9, 1, 1], [0.62, 0.86, 1], [0.7, 0.95, 0.88], [1, 0.93, 0.78], [0.56, 0.72, 0.9]]
};
var mod = (b) => model(modelId(b));
var height = (b) => {
  const m = mod(b);
  return Math.min(m.h, 9) * (b.ab ? 1 : b.bt);
};

function show(b) {
  const id = modelId(b);
  let p = pools.get(id);
  if (!p) pools.set(id, p = new LodPool(R.scene, id, R.city, "b"));
  b.pool = p;
  p.add(b);
  const t = b.s ? [1, 1, 1] : TINT[ZONES[b.z].k][Math.floor(b.seed * 97) % TINT[ZONES[b.z].k].length];
  p.data(b.slot, ...t, b.seed);
  pose(b);
  joinBlock(b);
  state(b);
  watchB(b, model(id));
  smokeD = true;
}

function pose(b) {
  b.pool.put(b.slot, b.x + b.w / 2 - HALF, b.h, b.y + b.d / 2 - HALF, b.rot * Math.PI / 2, 1, Math.max(0.03, b.bt), 1);
}

function state(b) {
  const a = b.pool.S.array, o = b.slot * 4, x = b.pw && !b.ab ? 1 : 0, y = b.ab ? 0.62 : b.fire ? 0.35 : 0, z = sel === b ? 1 : 0, w = b.fire ? 1 : 0;
  if (a[o] !== x || Math.abs(a[o + 1] - y) > 0.01 || a[o + 2] !== z || a[o + 3] !== w) {
    b.pool.state(b.slot, x, y, z, w);
    if (b.baked) b.blk.dirty = true;
  }
  if (b.bt >= 1 && !b.baked) b.blk.dirty = true;
}

function hide(b) {
  leaveBlock(b);
  if (b.pool) {
    b.pool.remove(b.slot);
    b.pool = null;
  }
  unwatchB(b);
  uncrane(b.id);
  smokeD = true;
}

var smokeD = false;
var sel = null;
var iconsT = 0;
var building = /* @__PURE__ */ new Set();
ev.added = (b) => {
  show(b);
  if (b.bt < 1) {
    building.add(b);
    if (G2.on) crane(b, mod(b).h);
  }
};
ev.removed = (b, burn) => {
  if (sel === b) select(null);
  hide(b);
  building.delete(b);
  if (G2.on && !b.moving) {
    const h = mod(b).h;
    for (let i = 0; i < 10 * b.w * b.d && i < 60; i++) emit(b.x + Math.random() * b.w - HALF, b.h + Math.random() * Math.min(h, 1.2), b.y + Math.random() * b.d - HALF, { vx: Math.random() - 0.5, vz: Math.random() - 0.5, vy: Math.random() * 0.4, s: 0.15, g: 0.35, l: 1.8, c: 0.7, a: 0.45 });
  }
};
ev.changed = (b) => {
  if (b.pool) {
    pose(b);
    state(b);
  }
  if (b.bt >= 1) building.delete(b);
};
ev.remodel = (b, up) => {
  hide(b);
  show(b);
  if (up > 0 && G2.on) for (let i = 0; i < 14; i++) emit(b.x + Math.random() * b.w - HALF, b.h + Math.random() * mod(b).h, b.y + Math.random() * b.d - HALF, { vy: 0.5, s: 0.03, g: 0.02, l: 1.3, c: 1.3, a: 0.8 });
};
ev.path = (a, b, k) => notePath(a, b, k);
ev.notify = (t, tone2, k) => {
  if (G2.on) {
    toast(t, tone2, k);
    play(tone2 === "bad" ? "no" : "note");
  }
};
ev.fire = (b) => {
  if (G2.on) {
    toast("Fire reported at a " + bname(b).toLowerCase() + ".", "bad", "fire", b);
    play("alarm");
  }
};
ev.level = (n, L) => {
  if (!G2.on) return;
  levelUp(n, L);
  play("level");
  for (let i = 0; i < 9; i++) setTimeout(() => {
    firework(R.c.x + (Math.random() - 0.5) * 16, 6 + Math.random() * 4, R.c.z + (Math.random() - 0.5) * 16);
  }, i * 420);
};
ev.disaster = (k) => {
  if (G2.on) {
    disaster(k);
    toast({ quake: "Earthquake! Hold on.", meteor: "Meteor spotted. Impact in seconds.", tornado: "Tornado warning. It is on the ground." }[k], "bad", "dis");
    play("alarm");
  }
};
ev.cover = () => {
  if (G2.view) G2.viewD = true;
};
onAgent((k) => {
  if (k === "boom") play("boom");
  else if (k === "horn") play("horn");
});
L.onDays = () => {
  if ((G2.autoView || G2.view) && C2.day % 3 === 0) G2.viewD = true;
};
var G2 = { on: false, speed: 1, tool: null, view: "", last: 1, hover: null, photo: false, rot: 0, weather: true, road: { m: "line", lv: 0, grid: true, big: false } };
var getSel = () => sel;

function select(b) {
  const o = sel;
  sel = b;
  if (o?.pool) state(o);
  if (b?.pool) state(b);
  watch(b ? b.id : 0);
  inspect(b);
}

function wipe() {
  abort();
  G2.on = false;
  undo.length = 0;
  select(null);
  for (const p of pools.values()) p.clear();
  clearBlocks();
  building.clear();
  clearAgents();
  clearLines();
  C2.b?.clear();
  edits.clear();
  setTool(null);
  setView2("");
  R.shake = 0;
}

// The worker builds or reads the city; the old one stays on screen, paused, until the new one is ready.
async function swap(kind, arg) {
  abort();
  G2.on = false;
  const c = await ask(kind, arg);
  wipe();
  adopt(c, (b) => {
    setB(b);
    show(b);
    if (b.bt < 1) building.add(b);
  });
}

async function newCity(o) {
  await swap("new", o);
  leaveTitle();
  fresh();
  begin();
  home(o.start === "town" ? 34 : 26);
}

async function loadCity(s) {
  await swap("load", s);
  leaveTitle();
  fresh();
  begin();
  home(36);
}

function begin() {
  G2.on = true;
  G2.hourBase = G2.keepHour ? R.hour : 9.5;
  R.hour = 9.5;
  seen2 = {};
  setSpeed(1);
  enter2();
}

function home(d) {
  let x = 0, y = 0, n = 0;
  for (const b of C2.b.values()) {
    x += b.x;
    y += b.y;
    n++;
  }
  Object.assign(R.c, { tx: n ? x / n - HALF : 44 - HALF, tz: n ? y / n - HALF : 0, tyaw: 0.62, tpitch: 0.8, tdist: d });
}

function setSpeed(s) {
  // a burst match runs everyone's clock at the same speed
  const m = MPH.speed?.(s);
  if (m != null) s = m;
  G2.speed = s;
  if (s) G2.last = s;
  speed(s);
}



var undo = [];
var pushUndo = (u) => {
  undo.push(u);
  if (undo.length > 40) undo.shift();
  undoState(undo.length);
};

function doUndo() {
  const u = undo.pop();
  undoState(undo.length);
  if (!u) return;
  if (u.nu) {
    undoNet(u.nu);
    for (const [s, x, y, rot, o] of u.nu.back || []) if (!canPlace(s, x, y, rot, o) || canPlace(s, x, y, rot, o) === "Not enough money") place(s, x, y, rot, true, o);
    rp = [];
    hovD = true;
  }
  if (u.tiles) {
    for (const [i, z, t] of u.tiles) {
      if (!W.road[i]) W.zone[i] = z;
      W.tree[i] = t;
    }
    dirty.lots = true;
    W.ver.zone++;
    W.ver.tree++;
  }
  if (u.b && C2.b.has(u.b.id)) removeB(u.b);
  if (u.h) {
    for (const [k, v] of u.h) {
      W.H[k] = v;
      edits.set(k, v);
    }
    terrainChanged();
  }
  grant(u.cost);
  play("tap");
}

var undoCount = () => undo.length;

function setTool(t) {
  G2.tool = t;
  drag = null;
  G2.gp = null;
  rp = [];
  ghost(null);
  showTiles(null);
  showRoad(null);
  cost(null);
  if (t?.k === "road" && isRail(t.t) && (G2.road.m === "up" || G2.road.m === "ring")) G2.road.m = "line"; // tracks have no upgrade or roundabout
  else if (t?.k === "road" && t.way === void 0 && t.line === void 0) G2.road.m === "up" && (t.up = true);
  R.gridT = t ? t.k === "road" || t.k === "place" || t.k === "land" ? 0.8 : 1 : 0;
  R.zoneT = t && (t.k === "zone" || t.k === "road" || t.k === "place") ? 1 : 0;
  if (t?.k === "place") {
    const c = S[t.s];
    G2.autoView = c.ore ? "ore" : c.pool ? "under" : c.crop ? "pol" : c.cov ? c.cov[0] : c.park ? "park" : c.pol && c.pol[1] > 0.5 ? "pol" : "";
  } else if (t) G2.autoView = t.line !== void 0 ? "under" : t.k === "road" && t.up ? "traffic" : "";
  else G2.autoView = "";
  G2.viewD = true;
  if (t) select(null);
  toolState(t);
}

function setView2(v) {
  G2.view = v;
  G2.viewD = true;
  viewState(v);
}

var VIEWS = { traffic: ["Traffic", "bad", "Free", "Jammed"], happy: ["Happiness", "good", "Miserable", "Delighted"], value: ["Land value", "good", "Low", "High"], pol: ["Pollution", "bad", "Clean", "Toxic"], noise: ["Noise", "bad", "Quiet", "Loud"], crime: ["Crime", "bad", "Safe", "Rough"], fire: ["Fire cover", "cover", "None", "Full"], police: ["Police cover", "cover", "None", "Full"], health: ["Health cover", "cover", "None", "Full"], edu1: ["Primary schools", "cover", "None", "Full"], edu2: ["High schools", "cover", "None", "Full"], edu3: ["University", "cover", "None", "Full"], transit: ["Transit", "cover", "None", "Full"], park: ["Parks", "good", "Bare", "Green"], level: ["Building level", "good", "Level 1", "Level 5"], ore: ["Minerals", "ore", "", ""], under: ["Underground", "under", "", ""] };
var vf;
onSize(() => vf = new Float32Array(N * N));

function applyView() {
  const v = G2.autoView || G2.view;
  G2.viewD = false;
  if (!v) {
    setOverlay(null);
    return;
  }
  const d = VIEWS[v];
  let a = f[v], al = null;
  if (v === "happy" || v === "level") {
    vf.fill(0);
    for (const b of C2.b.values()) {
      if (b.s) continue;
      const q = v === "happy" ? b.hap / 100 : (b.lv - 1) / 4;
      for (const i of cells(b)) vf[i] = q;
    }
    a = vf;
    al = (i) => {
      const b = W.bid[i] && C2.b.get(W.bid[i]);
      return b && !b.s ? 0.95 : 0;
    };
  } else if (v === "ore") {
    // deposits, fading as they are dug out
    vf.fill(0);
    const A = new Float32Array(N * N);
    W.dep.forEach((d, i) => {
      const left = 1 - clamp((C2.eco.dug[i] || 0) / d.amt, 0, 1);
      for (let y = Math.floor(d.y - d.r); y <= d.y + d.r; y++) for (let x = Math.floor(d.x - d.r); x <= d.x + d.r; x++) {
        const q = Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) / d.r;
        if (q > 1 || !inMap(x, y)) continue;
        vf[idx(x, y)] = ["stone", "coal", "iron", "rare"].indexOf(d.k) / 3;
        A[idx(x, y)] = left > 0 ? 0.45 + 0.5 * left * (1 - q * 0.4) : 0.12;
      }
    });
    a = vf;
    al = (i) => A[i];
  } else if (v === "under") {
    // oil fields, fading as they are used up
    vf.fill(0);
    const A = new Float32Array(N * N), E = C2.eco;
    W.pools.forEach((d, i) => {
      if (d.k !== "oil") return;
      const left = 1 - clamp((E.oil[i] || 0) / d.amt, 0, 1);
      for (let y = Math.floor(d.y - d.r); y <= d.y + d.r; y++) for (let x = Math.floor(d.x - d.r); x <= d.x + d.r; x++) {
        const q = Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) / d.r;
        if (q > 1 || !inMap(x, y)) continue;
        vf[idx(x, y)] = 1;
        A[idx(x, y)] = left > 0 ? 0.5 + 0.45 * left * (1 - q * 0.4) : 0.1;
      }
    });
    a = vf;
    al = (i) => A[i];
  } else if (v === "traffic") al = (i) => W.road[i] || W.over[i] ? 1 : 0;
  else if (d[1] === "cover") al = (i) => 0.25 + 0.7 * a[i];
  else if (v === "park") {
    a = f.park;
  } else if (d[1] === "bad") al = (i) => 0.35 + 0.6 * Math.min(1, a[i] * 3);
  setOverlay(a, d[1], al);
}

var OK = [0.2, 0.85, 0.5];
var NO = [0.95, 0.22, 0.14];
var DIM = [0.6, 0.65, 0.68];
var drag = null;

// ---- laying roads ----
// Click to start, click again to finish, and the next stretch carries on from there; or just drag.
// rp holds the points chosen so far.
var rp = [];
var rnew = false;
var rplan = null;
var strip = (s, col, a, b) => ({ g: s.g, tw: ROADS[s.t].tw, col, a, b, h: (d) => high(s, d) });

function roadSet(k, v) {
  const r = G2.road;
  if (k === "m") sure = "";
  if (k === "lv") v = clamp(v, -1, 3);
  if (k === "m" && v !== r.m) rp = [];
  r[k] = v;
  if (G2.tool?.k === "road" && G2.tool.way === void 0 && G2.tool.line === void 0) {
    const up = r.m === "up";
    if (up !== !!G2.tool.up) {
      G2.tool.up = up;
      G2.autoView = up ? "traffic" : "";
      G2.viewD = true;
      R.zoneT = up ? 0 : 1;
    }
    hovD = true;
  }
  hovD = true;
  roadBar();
}

function roadStop() {
  rp = [];
  rplan = null;
  hovD = true;
}

// The river and canal tool (tool.way: which one, 0 fills them in) draws like a road, but flat and without joining any.
var wayMode = () => ["curve", "flow"].includes(G2.road.m) ? G2.road.m : "line";
var wayPoint = (p) => snapWay(p.wx + HALF, p.wz + HALF, G2.road.grid && !keys.has("shift"));

function wayPlan(b) {
  const m = wayMode(), a = rp[0], t = G2.tool.way;
  if (m === "curve" && rp.length > 1) return planWay(a, rp[1], b, t);
  const d = m === "flow" && wayHeading(a, b), c = d && arcTo(a, d, b);
  return planWay(a, c || null, b, t);
}

function wayHover(p) {
  rplan = null;
  if (!p?.in) {
    showRoad(null);
    showTiles(null);
    cost(null);
    return;
  }
  const t = G2.tool.way, flat = (g, hw, col) => ({ g, tw: hw, col, h: (d) => {
    const q = along(g, d);
    return Math.max(0.05, land(q.x, q.y));
  } });
  if (!t) {
    const c = channel(p.wx + HALF, p.wz + HALF, 0.5)?.way;
    if (!c) {
      showRoad(null);
      cost(0, "Click a river or canal you dug to fill it in", px, py);
      return;
    }
    const o = rplan = planFill(c);
    showRoad([flat(o.g, WAYS[c.t].hw, NO)]);
    cost(o.cost, o.why || "Click to fill it in", px, py);
    return;
  }
  const b = wayPoint(p), spot = { x: b.x, y: b.y, h: Math.max(0.05, land(b.x, b.y)), r: b.way ? 0.7 : WAYS[t].hw, col: b.way ? [1, 0.85, 0.3] : OK };
  if (!rp.length) {
    showRoad(null, spot);
    showTiles(null);
    cost(0, "", px, py);
    return;
  }
  const o = rplan = wayPlan(b), br = o.cross.length;
  showRoad([flat(o.g, WAYS[t].hw, o.why ? NO : [0.25, 0.6, 0.95]), ...o.why ? [] : o.cross.map((q) => strip(q.s, [1, 0.85, 0.3], q.a, q.b))], spot);
  razeTiles(o);
  const n = o.raze.length, says = [n && `${n} building${n > 1 ? "s" : ""} will go`, br && `${br} bridge${br > 1 ? "s" : ""}`].filter(Boolean).join(", ");
  cost(o.cost, o.why || says, px, py);
}

function wayUp(p, moved) {
  if (!p?.in) return;
  if (!G2.tool.way) {
    wayHover(p);
    const o = rplan;
    if (!o || roadFail(o)) return;
    finishRoad(o, buildFill(o));
    return;
  }
  if (!rp.length) return;
  if (rnew && !moved) {
    rnew = false;
    return;
  }
  const b = wayPoint(p);
  if (wayMode() === "curve" && rp.length < 2) {
    if (Math.hypot(b.x - rp[0].x, b.y - rp[0].y) > 1) rp.push(b);
    rnew = false;
    hovD = true;
    return;
  }
  const o = wayPlan(b);
  if (roadFail(o)) {
    if (rnew) rp = [];
    rnew = false;
    return;
  }
  const more = !(rnew && moved) && !b.way;
  finishRoad(o, buildWay(o));
  rp = more ? [snapWay(b.x, b.y, false)] : [];
  rnew = false;
  hovD = true;
}

// The tool for power lines and pipes (tool.line: which one, 0 takes them away): one click to start, one for each stretch.
var linePoint = (p) => snapLine(p.wx + HALF, p.wz + HALF, G2.tool.line, G2.road.grid && !keys.has("shift"));
// in words, what an end of a line would be joined to
function joins(e, m) {
  if (e.b) return bname(e.b).toLowerCase();
  if (e.s) return "the street";
  if (e.li) return "the line";
  const j = joint(e.x, e.y, m);
  return j.b ? bname(j.b).toLowerCase() : j.s ? "the street" : "";
}

function lineHover(p) {
  rplan = null;
  showTiles(null);
  if (!p?.in) {
    showRoad(null);
    cost(null);
    return;
  }
  const t = G2.tool.line, lift2 = (g) => (d) => {
    const q = along(g, d);
    return Math.max(0, land(q.x, q.y)) + 0.05;
  };
  if (!t) {
    const q = lineAt(p.wx + HALF, p.wz + HALF, 1.2);
    if (!q) {
      showRoad(null);
      cost(0, "Click a line or pipe to take it away", px, py);
      return;
    }
    const l = q.l, g = curveTable({ x: l.x0, y: l.y0 }, { x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2 }, { x: l.x1, y: l.y1 });
    rplan = { cut: l, cost: 0 };
    showRoad([{ g, tw: 0.35, col: NO, h: lift2(g) }]);
    cost(0, `Click to take away this ${LINES[l.t].n.toLowerCase()}`, px, py);
    return;
  }
  const T = LINES[t], b = linePoint(p), to = joins(b, T.m), spot = { x: b.x, y: b.y, h: Math.max(0.05, land(b.x, b.y)), r: 0.6, col: to ? [1, 0.85, 0.3] : OK };
  if (!rp.length) {
    showRoad(null, spot);
    cost(0, to ? `Start at ${to}` : "Start at an oil well, a rig, a works, a store or a street", px, py);
    return;
  }
  const o = rplan = planLine(rp[0], b, t), n = o.raze.length;
  showRoad(o.g ? [{ g: o.g, tw: 0.22, col: o.why ? NO : HUE[t], h: lift2(o.g) }] : null, spot);
  razeTiles(o);
  cost(o.cost, o.why || [n && `${n} building${n > 1 ? "s" : ""} will go`, to ? `Joins ${to}` : "Click to go on. It must end at a street or a building."].filter(Boolean).join(". "), px, py);
}

// "Take away" on the panel of a line
export function takeLine(id) {
  const l = net.li.find((q) => q.id === id);
  if (!l) return;
  const u = cutLine(l);
  u.cost = 0;
  finishRoad({ cost: 0 }, u);
  clearLines();
  select(null);
}

function lineUp(p, moved) {
  if (!p?.in) return;
  if (!G2.tool.line) {
    lineHover(p);
    if (rplan?.cut) finishRoad(rplan, cutLine(rplan.cut));
    clearLines();
    return;
  }
  if (!rp.length) return;
  if (rnew && !moved) {
    rnew = false;
    return;
  }
  const b = linePoint(p), o = planLine(rp[0], b, G2.tool.line);
  if (roadFail(o)) {
    if (rnew) rp = [];
    rnew = false;
    return;
  }
  const stop = !!joins(b, LINES[G2.tool.line].m);
  finishRoad(o, buildLine(o));
  clearLines();
  rp = stop ? [] : [snapLine(b.x, b.y, G2.tool.line, false)];
  rnew = false;
}

function roadPoint(p) {
  const u = p.wx + HALF, v = p.wz + HALF, r = G2.road, t = r.m === "ring" ? r.big ? 11 : 10 : G2.tool.t, free = keys.has("shift"), g = r.grid && !free;
  const deck = p.wy !== void 0 && p.wy > softLand(u, v, 0.5) + 0.25;
  if (isRail(t)) {
    if (r.lv && !deck) {
      const q = snapRail(u, v, false, Math.max(0.1, softLand(u, v)) + lift(r.lv));
      if (q.node) return q;
    }
    return snapRail(u, v, g, deck ? p.wy : softLand(u, v));
  }
  if (r.lv && !deck) {
    // a road end in the air or underground is easy to miss: look for one at the height being built
    const q = snapRoad(u, v, t, false, Math.max(0.1, softLand(u, v)) + lift(r.lv));
    if (q.node) return q;
  }
  return snapRoad(u, v, t, g, deck ? p.wy : softLand(u, v));
}

function roadPlan(b) {
  const r = G2.road, t = G2.tool.t, a = rp[0];
  let c = null;
  if (isRail(t)) {
    // a track always leaves a track it joins in line with it
    if (r.m === "curve" && rp.length > 1) return planRail(a, rp[1], b, t, r.lv);
    const d = railHeading(a, b) || (r.m === "flow" ? null : null);
    if (!d) return planRail(a, null, b, t, r.lv);
    const ex = b.x - a.x, ey = b.y - a.y, l = Math.hypot(ex, ey) || 1;
    if (Math.abs(ex / l * d.y - ey / l * d.x) < 0.01 && ex * d.x + ey * d.y > 0) return planRail(a, null, b, t, r.lv);
    c = arcTo(a, d, b);
    const o = planRail(a, c, b, t, r.lv);
    if (!c) o.why ||= "Trains cannot turn back on themselves";
    return o;
  }
  if (r.m === "curve") {
    if (rp.length < 2) return planRoad(a, null, b, t, r.lv);
    c = rp[1];
  } else if (r.m === "flow") {
    const d = heading(a, b);
    c = d && arcTo(a, d, b);
    if (d && !c) {
      const o = planRoad(a, null, b, t, r.lv);
      o.why ||= "That turns back on itself";
      return o;
    }
  }
  return planRoad(a, c, b, t, r.lv);
}

function roadHover(p) {
  if (G2.tool.line !== void 0) return lineHover(p);
  if (G2.tool.way !== void 0) return wayHover(p);
  const r = G2.road, t = G2.tool;
  rplan = null;
  const under = [...list, ...rails].filter((s) => s.k === 2).map((s) => strip(s, [0.35, 0.55, 0.95]));
  if (!p?.in) {
    showRoad(under);
    showTiles(null);
    cost(null);
    return;
  }
  const u = p.wx + HALF, v = p.wz + HALF;
  if (r.m === "lights") {
    const n = nodeNear(u, v, 0.9, (q) => q.kind === "cross" && q.ctl > 0 && q.ctl < 4 && q.arms.filter((a) => a.T.b || a.end).length > 1);
    rplan = n ? { lights: n, cost: n.ctl === 1 ? 0 : 150, why: "" } : null;
    showRoad(under, n && { x: n.x, y: n.y, h: n.h, r: 0.6, col: [1, 0.85, 0.3] });
    showTiles(null);
    cost(rplan?.cost ?? null, n ? n.ctl === 1 ? "Click to take the traffic lights down" : "Click to put up traffic lights" : "Point at a junction", px, py);
    return;
  }
  if (r.m === "up") {
    const n = nodeNear(u, v, 0.4, (q) => q.kind === "cross" && q.ctl > 0 && q.ctl < 4 && q.arms.filter((a) => a.T.b || a.end).length > 1);
    if (n) {
      rplan = { lights: n, cost: n.ctl === 1 ? 0 : 150, why: "" };
      showRoad(under, { x: n.x, y: n.y, h: n.h, r: 0.5, col: [1, 0.85, 0.3] });
      showTiles(null);
      cost(rplan.cost, n.ctl === 1 ? "Click to take the traffic lights out" : "Click to put traffic lights here", px, py);
      return;
    }
    const hit = nearest(u, v, 1.2, (s) => s.k < 2 && (p.wy === void 0 || Math.abs(high(s, 0) - p.wy) < 1.5));
    if (!hit) {
      showRoad(under);
      cost(null);
      return;
    }
    const o = rplan = planUpgrade(hit.seg, t.t), same = o.why === "same", keep = o.raze.filter((b) => b.s), zn = o.raze.length - keep.length;
    showRoad([...under, ...(o.why && !same ? o.run.map((q) => ({ s: q, a: 0, b: q.g.L })) : o.parts).map((p) => strip({ ...p.s, t: t.t }, same ? DIM : o.why ? NO : keep.length ? [1, 0.7, 0.25] : OK, p.a, p.b))]);
    razeTiles(o);
    const mv = o.move?.length || 0;
    const nar = Math.round(o.narrow || 0);
    const what = [nar && `${nar} tile${nar > 1 ? "s" : ""} beside another road stay${nar > 1 ? "" : "s"} as ${nar > 1 ? "they are" : "it is"}`, mv && `${mv} building${mv > 1 ? "s" : ""} will move back`, zn && `${zn} building${zn > 1 ? "s" : ""} will go`, keep.length && `${[...new Set(keep.map((b) => S[b.s].n))].join(", ")} will be pulled down. Click twice to go ahead`].filter(Boolean).join(". ");
    same ? cost(0, "Already " + (/^[aeiou]/i.test(ROADS[t.t].name) ? "an " : "a ") + ROADS[t.t].name.toLowerCase(), px, py) : cost(o.cost, o.why || (o.flip ? "Click to turn it round" : what), px, py);
    return;
  }
  const b = roadPoint(p), H = b.h ?? Math.max(0, softLand(b.x, b.y)) + lift(r.lv);
  if (r.m === "ring") {
    const o = rplan = planRing(b, r.big);
    showRoad([...under, ...o.segs.map((s) => strip(s, o.why ? NO : OK))]);
    razeTiles(o);
    cost(o.cost, o.why, px, py);
    return;
  }
  const spot = { x: b.x, y: b.y, h: H, r: b.node || b.seg ? 0.5 : 0.3, col: b.node || b.seg ? [1, 0.85, 0.3] : OK };
  if (!rp.length) {
    showRoad(under, spot);
    showTiles(null);
    cost(0, "", px, py);
    return;
  }
  const o = rplan = roadPlan(b);
  o.b = b;
  const col = (s) => o.why ? NO : s.k === 1 ? [0.45, 0.8, 0.95] : s.k === 2 ? [0.35, 0.55, 0.95] : OK;
  showRoad([...under, ...o.segs.map((s) => strip(s, col(s)))], spot);
  razeTiles(o);
  const n = o.raze.length;
  cost(o.cost, o.why || (n ? `${n} building${n > 1 ? "s" : ""} will go` : ""), px, py);
}

// red: pulled down; blue: where a building that makes way will stand
var razeTiles = (o) => showTiles([...o.raze.flatMap((b) => cells(b).map((i) => [i % N, i / N | 0, NO])), ...(o.move || []).flatMap((m) => m.cells.map((i) => [i % N, i / N | 0, [0.35, 0.65, 1]]))]);

function roadDown(p) {
  if (!p?.in) return;
  if (G2.tool.line !== void 0) {
    rnew = G2.tool.line && !rp.length;
    if (rnew) rp = [linePoint(p)];
    hovD = true;
    return;
  }
  if (G2.tool.way !== void 0) {
    rnew = G2.tool.way && !rp.length;
    if (rnew) rp = [wayPoint(p)];
    hovD = true;
    return;
  }
  const m = G2.road.m;
  if (m === "up" || m === "ring" || m === "lights") {
    roadHover(p);
    return;
  }
  rnew = !rp.length;
  if (rnew) rp = [roadPoint(p)];
  hovD = true;
}

function roadUp(p, moved) {
  if (G2.tool.line !== void 0) return lineUp(p, moved);
  if (G2.tool.way !== void 0) return wayUp(p, moved);
  const r = G2.road;
  if (!p?.in) return;
  if (r.m === "up" || r.m === "ring" || r.m === "lights") {
    if (moved && touch2) return;
    roadHover(p);
    const o = rplan;
    if (!o || o.why === "same") return;
    if (roadFail(o)) return;
    // special buildings in the way: only on a second click
    const keep = o.raze?.filter((b) => b.s) || [], key = keep.map((b) => b.id).join() + ":" + (o.segs?.[0]?.id ?? "");
    if (keep.length && sure !== key) {
      sure = key;
      const names = [...new Set(keep.map((b) => "the " + S[b.s].n.toLowerCase()))];
      toast(`Click again to upgrade and pull down ${names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0]}.`, "warn", "tool");
      return;
    }
    sure = "";
    finishRoad(o, o.lights ? toggleLights(o.lights) : r.m === "up" ? buildUpgrade(o) : buildRing(o));
    return;
  }
  if (!rp.length) return;
  if (rnew && !moved) {
    rnew = false;
    return; // the first click only sets the start
  }
  const b = roadPoint(p);
  if (r.m === "curve" && rp.length < 2) {
    if (Math.hypot(b.x - rp[0].x, b.y - rp[0].y) > 0.5) rp.push(b);
    rnew = false;
    hovD = true;
    return;
  }
  const o = roadPlan(b);
  if (roadFail(o)) {
    if (rnew) rp = [];
    rnew = false;
    return;
  }
  const drag2 = rnew && moved, to = o.segs[o.segs.length - 1];
  if (o.rail) {
    finishRoad(o, buildRail(o));
    const n = [...net.rn.values()].find((q) => Math.hypot(q.x - to.B.p.x, q.y - to.B.p.y) < 0.2 && Math.abs(q.h - to.hb) < 0.4);
    rp = drag2 || !n || n.arms.length > 1 ? [] : [{ x: n.x, y: n.y, h: n.h, node: n, rail: 1 }];
    rnew = false;
    hovD = true;
    return;
  }
  finishRoad(o, buildRoad(o));
  // carry on from the end, unless it ran into another road
  const end = { x: to.B.p.x, y: to.B.p.y, h: to.hb }, n = [...net.n.values()].find((q) => Math.hypot(q.x - end.x, q.y - end.y) < 0.2 && Math.abs(q.h - end.h) < 0.4);
  rp = drag2 || !n || n.arms.length > 1 ? [] : [{ x: n.x, y: n.y, h: n.h, node: n }];
  rnew = false;
  hovD = true;
}

var sure = "";
function roadFail(o) {
  if (!o.why) return false;
  toast(o.why, "warn", "tool");
  play("no");
  return true;
}

function finishRoad(o, u) {
  pay(o.cost, "Construction");
  pushUndo({ nu: u, cost: o.cost });
  play("road");
  hovD = true;
}

var rect = (a, b) => {
  const L = [];
  for (let y = Math.max(0, Math.min(a.y, b.y)); y <= Math.min(N - 1, Math.max(a.y, b.y)); y++) for (let x = Math.max(0, Math.min(a.x, b.x)); x <= Math.min(N - 1, Math.max(a.x, b.x)); x++) L.push([x, y]);
  return L;
};
var nearRoad = (x, y) => {
  for (let r = 1; r <= 3; r++) for (let k = 0; k < 4; k++) {
    const a = x + DX[k] * r, b = y + DY[k] * r;
    if (inMap(a, b)) {
      const q = W.road[idx(a, b)];
      if (q && q < 3) return true;
    }
  }
  return !!nearest(x + 0.5, y + 0.5, 3.9, curved);
};

function plan(t, a, b, flip) {
  const o = { list: [], cost: 0, why: "", show: [] };
  if (t.k === "zone") {
    const c = t.z ? ZC[t.z] : [1, 0.5, 0.4];
    let far = 0;
    for (const [x, y] of rect(a, b)) {
      const i = idx(x, y);
      if (!owned(x, y) || W.road[i] || W.water[i]) continue;
      if (!t.z) {
        if (W.zone[i]) {
          o.list.push([x, y]);
          o.show.push([x, y, c]);
        }
        continue;
      }
      const g = W.bid[i] ? C2.b.get(W.bid[i]) : null;
      if (!W.build[i] || g && g.s || g && g.z === t.z || W.zone[i] === t.z) continue;
      if (!nearRoad(x, y)) {
        far++;
        o.show.push([x, y, DIM]);
        continue;
      }
      o.list.push([x, y]);
      o.cost += ZONES[t.z].cost;
      o.show.push([x, y, c]);
    }
    if (!o.list.length) o.why = !owned(b.x, b.y) ? "You do not own this land yet" : far ? "Zones must be within 3 tiles of a street" : t.z ? "Nothing to zone here" : "No zoning here";
  } else if (t.k === "raze") {
    const bs = /* @__PURE__ */ new Set();
    for (const [x, y] of rect(a, b)) {
      const i = idx(x, y);
      if (!owned(x, y)) continue;
      const g = at(x, y);
      if (g) {
        bs.add(g);
        o.show.push([x, y, NO]);
      } else if (W.tree[i] || W.burnt[i]) {
        o.list.push([x, y]);
        o.show.push([x, y, [1, 0.6, 0.3]]);
      }
    }
    o.b = [...bs];
    const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y);
    o.cut = planCut(x0, y0, Math.max(a.x, b.x), Math.max(a.y, b.y)).filter(([s]) => owned(Math.floor(s.g.X[0]), Math.floor(s.g.Y[0])) || owned(Math.floor(s.g.X[s.g.m]), Math.floor(s.g.Y[s.g.m])));
    o.lanes = o.cut.flatMap(([s, r]) => r.map(([p, q]) => strip(s, NO, p, q)));
    o.cost = -o.b.reduce((s, g) => s + (g.s ? S[g.s].cost * 0.25 : 0), 0) + o.b.filter((g) => g.z && !g.ab).length * 20;
    for (const g of o.b) for (const i of cells(g)) o.show.push([i % N, i / N | 0, NO]);
    if (!o.show.length && !o.cut.length) o.why = owned(b.x, b.y) ? "Nothing to clear here" : "You do not own this land yet";
  } else if (t.k === "land") {
    const r = t.m === "tree" ? 1 : 1;
    for (const [x, y] of rect({ x: b.x - r, y: b.y - r }, { x: b.x + r, y: b.y + r })) {
      const i = idx(x, y);
      if (!owned(x, y)) {
        o.why = "You do not own this land yet";
        continue;
      }
      if (t.m === "tree") {
        if (!W.road[i] && !W.over[i] && !W.bid[i] && !W.water[i] && W.tree[i] < 2) {
          o.list.push([x, y]);
          o.cost += 12;
          o.show.push([x, y, OK]);
        }
      } else if (W.road[i] || W.edge[i] || W.bid[i] || W.brim[i]) o.show.push([x, y, NO]);
      else {
        o.list.push([x, y]);
        o.cost += 35;
        o.show.push([x, y, OK]);
      }
    }
    if (o.list.length) o.why = "";
  } else if (t.k === "area") {
    const ax = b.x / AREA | 0, ay = b.y / AREA | 0;
    o.area = ay * AN + ax;
    if (W.own[o.area]) o.why = "You already own this district";
    else {
      let adj = false;
      for (let k = 0; k < 4; k++) {
        const x = ax + DX[k], y = ay + DY[k];
        if (x >= 0 && y >= 0 && x < AN && y < AN && W.own[y * AN + x]) adj = true;
      }
      if (!adj) o.why = "Must border land you own";
      else if (C2.areas >= areasAllowed()) o.why = "Reach the next city rank to expand again";
      else o.cost = areaPrice();
    }
    for (let y = ay * AREA; y < ay * AREA + AREA; y++) for (let x = ax * AREA; x < ax * AREA + AREA; x++) if (x % AREA === 0 || y % AREA === 0 || x % AREA === AREA - 1 || y % AREA === AREA - 1 || (x + y) % 4 === 0) o.show.push([x, y, o.why ? NO : OK]);
  }
  if (o.cost > 0 && !afford(o.cost)) {
    o.why = "Not enough money";
    o.poor = true;
    o.show = o.show.map((s) => [s[0], s[1], NO]);
  }
  return o;
}

var snap = (L) => L.map(([x, y]) => {
  const i = idx(x, y);
  return [i, W.zone[i], W.tree[i]];
});

function commit(t, o) {
  if (o.poor || o.why && !o.list.length && !o.b?.length && !o.cut?.length) {
    if (o.why) {
      toast(o.why, "warn", "tool");
      play("no");
    }
    return;
  }
  if (t.k === "zone") {
    const u = snap(o.list);
    for (const [x, y] of o.list) {
      const g = at(x, y);
      if (g && !g.s && t.z) removeB(g);
      W.zone[idx(x, y)] = t.z;
    }
    pay(o.cost, "Construction");
    dirty.lots = true;
    W.ver.zone++;
    pushUndo({ tiles: u, cost: o.cost });
    play("zone");
  } else if (t.k === "raze") {
    if (!o.list.length && !o.b.length && !o.cut.length) return;
    const u = snap(o.list);
    for (const b of o.b) removeB(b);
    const nu = o.cut.length ? buildCut(o.cut) : null;
    for (const [x, y] of o.list) {
      const i = idx(x, y);
      W.tree[i] = 0;
      W.burnt[i] = 0;
    }
    W.ver.tree++;
    pay(o.cost, "Construction");
    if (!o.b.length) pushUndo({ nu, tiles: u, cost: 0 });
    play("raze");
  } else if (t.k === "area") {
    if (o.why) return;
    W.own[o.area] = 1;
    C2.areas++;
    pay(o.cost, "Land");
    W.ver.zone++;
    W.ver.own++;
    play("coin");
    toast("District bought. Connect it with a road.", "good", "area");
    setTool(null);
  }
}

var landT = 0;

function landStroke(t, b, dt) {
  if ((landT -= dt) > 0) return;
  landT = 0.11;
  const o = plan(t, b, b);
  if (!o.list.length || o.poor) return;
  pay(o.cost, "Construction");
  if (t.m === "tree") {
    for (const [x, y] of o.list) if (Math.random() < 0.7) {
      W.tree[idx(x, y)] = Math.min(3, W.tree[idx(x, y)] + 1);
    }
    W.ver.tree++;
    play("tap");
    return;
  }
  const cs = /* @__PURE__ */ new Map();
  for (const [x, y] of o.list) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    let ok = true;
    for (let k = 0; k < 4; k++) {
      const a = x + u - (k & 1), c = y + v - (k >> 1);
      if (inMap(a, c) && (W.road[idx(a, c)] || W.edge[idx(a, c)] || W.bid[idx(a, c)] || W.brim[idx(a, c)])) ok = false;
    }
    if (ok) cs.set(hi(x + u, y + v), [x + u, y + v]);
  }
  const lv = corner(b.x, b.y);
  let s = 0;
  for (const k of cs.keys()) s += W.H[k];
  s /= cs.size || 1;
  const tgt = drag?.lv ?? s;
  const uh = [];
  for (const [k, [x, y]] of cs) {
    const d = Math.hypot(x - b.x - 0.5, y - b.y - 0.5), w = clamp(1.25 - d * 0.45, 0.1, 1);
    uh.push([k, W.H[k]]);
    W.H[k] = t.m === "up" ? Math.min(9, W.H[k] + 0.16 * w) : t.m === "down" ? Math.max(-2, W.H[k] - 0.16 * w) : W.H[k] + (tgt - W.H[k]) * 0.5;
    edits.set(k, W.H[k]);
  }
  if (drag) {
    drag.uh ||= /* @__PURE__ */ new Map();
    for (const [k, v] of uh) if (!drag.uh.has(k)) drag.uh.set(k, v);
    drag.uc = (drag.uc || 0) + o.cost;
  }
  L.ground = true;
  refreshTiles(b.x - 3, b.y - 3, b.x + 3, b.y + 3);
  terrD = true;
}

var terrD = false;

function terrainChanged() {
  L.ground = true;
  refreshTiles();
  terrD = true;
}

// A harbour turns its back to the nearest water, and looks a tile or two around for a spot that works.
function dockGhost(p, s, c) {
  let best = null;
  const L1 = [];
  for (let r = 0; r < 4; r++) {
    const w = r % 2 ? c.d : c.w, d = r % 2 ? c.w : c.d, X = Math.round(p.wx + HALF - w / 2), Y = Math.round(p.wz + HALF - d / 2);
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!fits(X + a, Y + b, w, d)) {
      const o = berth(X + a, Y + b, w, d, sideOf(r), c.dock);
      if (o) L1.push({ x: X + a, y: Y + b, r, w, d, o, q: Math.hypot(a, b) + o.t * 0.1 });
    }
  }
  L1.sort((a, b) => a.q - b.q);
  for (const a of L1) {
    a.why = canPlace(s, a.x, a.y, a.r);
    if (!best || !a.why) best = a;
    if (!a.why) break;
  }
  const at = best || { x: Math.round(p.wx + HALF - c.w / 2), y: Math.round(p.wz + HALF - c.d / 2), r: 0, w: c.w, d: c.d };
  if (!best) at.why = fits(at.x, at.y, at.w, at.d) || "Its back must stand on open waterfront";
  G2.gp = at;
  const L2 = [];
  for (let y = at.y; y < at.y + at.d; y++) for (let x = at.x; x < at.x + at.w; x++) L2.push([x, y, at.why ? NO : OK]);
  showTiles(L2);
  // where the ships will lie
  if (best?.o) showRoad([], { x: best.o.x, y: best.o.y, h: 0.06, r: 0.55, col: at.why ? NO : [0.3, 0.7, 1] });
  else showRoad(null);
  ghost("S_" + s, at.x + at.w / 2 - HALF, Math.max(0.1, lotHeight(at.x, at.y, at.w, at.d)), at.y + at.d / 2 - HALF, at.r * Math.PI / 2, !at.why);
  cost(c.cost, at.why || "", px, py);
}

// Stations and freight terminals snap to the railway nearest the pointer: beside it, facing away, along the stretch
// next to the pointer, square to the map or at an angle as the track runs. The nearest spot that works wins.
function stationGhost(p, s, c) {
  const u = p.wx + HALF, v = p.wz + HALF, L = stationSpots(u, v, c.w, c.d);
  let best = null;
  for (const a of L) {
    a.why = canPlace(s, a.x, a.y, a.r, a.o);
    if (!best) best = a;
    if (!a.why) {
      best = a;
      break;
    }
  }
  if (!best) {
    const x = Math.round(u - c.w / 2), y = Math.round(v - c.d / 2);
    best = { x, y, r: 0, o: 0, w: c.w, d: c.d, why: rails.length ? "Point next to a railway: it stands beside the track" : "Lay a railway first: it stands beside the track" };
  }
  G2.gp = best;
  const cx = best.x + best.w / 2, cy = best.y + best.d / 2, ok = !best.why;
  const h = best.o ? Math.max(0, softLand(cx, cy, 0.8)) + 0.06 : inMap(best.x, best.y) && inMap(best.x + best.w, best.y + best.d) ? Math.max(0, lotHeight(best.x, best.y, best.w, best.d)) : 0.3;
  ghost("S_" + s, cx - HALF, h, cy - HALF, best.r * Math.PI / 2, ok);
  if (best.o) showTiles(null);
  else {
    const T2 = [];
    for (let j = best.y; j < best.y + best.d; j++) for (let i = best.x; i < best.x + best.w; i++) if (inMap(i, j)) T2.push([i, j, ok ? OK : NO]);
    showTiles(T2);
  }
  cost(c.cost, best.why || (c.stop === 1 ? "Click to build. Trains run once a second station is on the line, or the track reaches the map edge" : "Click to build. Goods trains run once its track reaches the map edge"), px, py);
}

function ghostAt(p) {
  const t = G2.tool, c = S[t.s];
  if (!p) return;
  let r = G2.rot, w = r % 2 ? c.d : c.w, d = r % 2 ? c.w : c.d, x = Math.round(p.wx + HALF - w / 2), y = Math.round(p.wz + HALF - d / 2);
  if (c.dock) {
    dockGhost(p, t.s, c);
    return;
  }
  if (c.stop) {
    stationGhost(p, t.s, c);
    return;
  }
  const fr = frontage(x, y, w, d);
  if (c.w === c.d) {
    if (fr >= 0) r = fr;
  } else if (fr < 0 || fr % 2 !== r % 2) {
    const w2 = d, d2 = w, X2 = Math.round(p.wx + HALF - w2 / 2), Y2 = Math.round(p.wz + HALF - d2 / 2), f2 = frontage(X2, Y2, w2, d2);
    if (f2 >= 0 && f2 % 2 !== r % 2) {
      r = f2;
      w = w2;
      d = d2;
      x = X2;
      y = Y2;
    }
  } else r = fr;
  // beside a curved road the building turns to face it
  const hit = frontage(x, y, w, d) < 0 ? nearest(p.wx + HALF, p.wz + HALF, c.d + 1.8, curved) : null, q = hit && facing(hit, c.w, c.d);
  if (q) {
    const X = q.x - c.w / 2, Y = q.y - c.d / 2, why = canPlace(t.s, X, Y, q.rot, 1);
    G2.gp = { x: X, y: Y, r: q.rot, w: c.w, d: c.d, o: 1, why };
    ghost("S_" + t.s, q.x - HALF, Math.max(0, softLand(q.x, q.y, 0.8)) + 0.06, q.y - HALF, q.rot * Math.PI / 2, !why);
    showTiles(null);
    cost(c.cost, why || dig(t.s, X, Y, c.w, c.d, q.rot, 1), px, py);
    return;
  }
  const why = canPlace(t.s, x, y, r);
  G2.gp = { x, y, r, w, d, why };
  const ok = !why;
  const h = c.rig ? 0 : inMap(x, y) && inMap(x + w, y + d) ? Math.max(0, lotHeight(x, y, w, d)) : 0.3;
  ghost("S_" + t.s, x + w / 2 - HALF, h, y + d / 2 - HALF, r * Math.PI / 2, ok);
  const L = [];
  for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) if (inMap(i, j)) L.push([i, j, ok ? OK : NO]);
  const rad = c.park ? c.park[0] : 0;
  showTiles(L);
  cost(c.cost, why || dig(t.s, x, y, w, d, r), px, py);
}

// what a mine or a forestry camp would find here
function dig(s, x, y, w, d, rot = 0, o = 0) {
  const c = S[s], r = !c.rig && !c.off && access({ x, y, w, d, fw: c.w, fd: c.d, rot, o });
  if (r && !ROADS[r.s.t].util && !access({ x, y, w, d, fw: c.w, fd: c.d, rot, o }, true)) return `Only a country road reaches it, with no wires or pipes: ${c.power ? "its power can not reach the city" : c.water || c.sewage ? "its water can not reach the city" : "it will get no power or water"}. Upgrade the road to a street.`;
  if (c.wood) return `Click to build: ${Math.round(Math.min(1, yieldOf({ s, x, y, w, d })) * 100)}% of full output with the trees here`;
  if (c.pool) {
    const q = poolAt(x + w / 2, y + d / 2, c.pool);
    if (!q.why) return `Click to build: ${fmt(q.left)} t of oil below`;
  }
  const ore = c.ore && deposit(x + w / 2, y + d / 2, c.ore);
  return ore?.left ? `Click to build: ${fmt(ore.left)} t of ${GOODS[ore.k].n.toLowerCase()} below` : "";
}

function confirmGhost() {
  const g = G2.gp, t = G2.tool;
  if (!g || t?.k !== "place") return;
  if (g.why) {
    toast(g.why, "warn", "tool");
    play("no");
    return;
  }
  const b = place(t.s, g.x, g.y, g.r, false, g.o);
  pushUndo({ b, cost: S[t.s].cost });
  play("build");
  if (S[t.s].one) setTool(null);
  else if (touch2) {
    G2.gp = null;
    ghost(null);
    showTiles(null);
    confirmBar(false);
  }
}

function rotateGhost() {
  G2.rot = (G2.rot + 1) % 4;
  if (hov) ghostAt(hov);
}

var px = 0;
var py = 0;
var hov = null;
var touch2 = false;
var ptr = /* @__PURE__ */ new Map();
var keys = /* @__PURE__ */ new Set();
var gest = null;
var topAt = (i) => {
  const b = W.bid[i] && C2.b.get(W.bid[i]);
  return b ? b.h + height(b) : 0;
};
var planePt = (x, y) => {
  const q = ray(x, y), t = (R.c.y - q.origin.y) / q.direction.y;
  return t > 0 && t < 600 ? [q.origin.x + q.direction.x * t, q.origin.z + q.direction.z * t] : null;
};
var isDrag = (t) => t && t.k !== "place" && t.k !== "area" && t.k !== "road";

function bindInput(cv) {
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointerdown", (e) => {
    if (!G2.on || P2.on) return;
    cv.focus?.();
    start();
    touch2 = e.pointerType === "touch";
    px = e.clientX;
    py = e.clientY;
    ptr.set(e.pointerId, { x: px, y: py, sx: px, sy: py, b: e.button });
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
    }
    closeSheets();
    if (ptr.size === 2) {
      drag = null;
      if (rnew) rp = [];
      showRoad(null);
      showTiles(null);
      cost(null);
      const [a, b] = [...ptr.values()];
      gest = { d: Math.hypot(a.x - b.x, a.y - b.y), an: Math.atan2(b.y - a.y, b.x - a.x), dist: R.c.tdist, yaw: R.c.tyaw, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, p: R.c.tpitch };
      return;
    }
    const t = G2.tool;
    if (e.button === 0 && isDrag(t)) {
      const p = pick(px, py, null);
      if (p?.in) {
        drag = { a: p, b: p, lv: corner(p.x, p.y) };
        hov = p;
      }
    } else if (e.button === 0 && t) {
      hov = pick(px, py);
      if (t.k === "place") ghostAt(hov);
      if (t.k === "road") {
        roadDown(hov);
        return;
      }
    }
    if (!drag && (e.button === 0 || e.button === 1)) {
      const g = planePt(px, py);
      if (g) ptr.get(e.pointerId).g = g;
    }
  });
  cv.addEventListener("pointermove", (e) => {
    if (!G2.on || P2.on) return;
    const q = ptr.get(e.pointerId), ox = px, oy = py;
    if (ptr.size < 2 || !q) {
      px = e.clientX;
      py = e.clientY;
    }
    if (q) {
      q.x = e.clientX;
      q.y = e.clientY;
    }
    if (ptr.size === 2 && gest) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      R.c.tdist = clamp(gest.dist * gest.d / Math.max(20, d), 4, farthest());
      let da = an - gest.an;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      R.c.tyaw = gest.yaw + da;
      const s = R.c.dist * 16e-4, dx = mx - gest.mx, dy = my - gest.my;
      pan(-dx * s, -dy * s);
      gest.mx = mx;
      gest.my = my;
      return;
    }
    if (q && (q.b === 2 || q.b === 0 && e.altKey)) {
      R.c.tyaw -= (px - ox) * 55e-4;
      R.c.tpitch += (py - oy) * 4e-3;
      return;
    }
    if (drag) {
      const p = pick(px, py, null);
      if (p) {
        drag.b = { ...p, x: clamp(p.x, 0, N - 1), y: clamp(p.y, 0, N - 1) };
        hov = p;
      }
      return;
    }
    if (G2.tool?.k === "road" && (!q || q.b === 0)) {
      hovD = true;
      if (q) q.moved = false;
      if (touch2) hov = pick(px, py);
      return;
    }
    const tp = G2.tool?.k === "place";
    if (tp && q && touch2) {
      hov = pick(px, py);
      ghostAt(hov);
      return;
    }
    if (q?.g && Math.hypot(px - q.sx, py - q.sy) > 5) {
      q.moved = true;
      const g = planePt(px, py);
      if (g) {
        const dx = clamp(q.g[0] - g[0], -12, 12), dz = clamp(q.g[1] - g[1], -12, 12);
        R.c.tx += dx;
        R.c.tz += dz;
        R.c.x += dx;
        R.c.z += dz;
        camUpdate(0);
      }
      return;
    }
    hovD = true;
  });
  const up = (e) => {
    const q = ptr.get(e.pointerId);
    ptr.delete(e.pointerId);
    if (gest) {
      if (ptr.size === 0) gest = null;
      return;
    }
    if (!q || !G2.on) return;
    const t = G2.tool;
    if (t?.k === "road" && q.b === 0) {
      if (e.type !== "pointercancel") roadUp(pick(e.clientX, e.clientY), Math.hypot(e.clientX - q.sx, e.clientY - q.sy) > 14);
      else rp = [];
      return;
    }
    if (drag) {
      if (t?.k === "land") {
        if (drag.uh) pushUndo({ h: [...drag.uh], cost: drag.uc });
      } else if (e.type !== "pointercancel") commit(t, plan(t, drag.a, drag.b, e.shiftKey));
      drag = null;
      showTiles(null);
      showRoad(null);
      cost(null);
      return;
    }
    if (q.moved || Math.hypot(e.clientX - q.sx, e.clientY - q.sy) > 8) {
      if (!(touch2 && t?.k === "place")) return;
    }
    if (q.b === 2) {
      if (t?.k === "road" && rp.length) roadStop();
      else if (t) setTool(null);
      else select(null);
      return;
    }
    if (q.b !== 0) return;
    if (t?.k === "place") {
      if (touch2) confirmBar(true);
      else {
        hov = pick(e.clientX, e.clientY);
        ghostAt(hov);
        confirmGhost();
      }
      return;
    }
    if (t?.k === "area") {
      const p2 = pick(e.clientX, e.clientY);
      if (p2?.in) {
        const o = plan(t, p2, p2);
        if (touch2 && G2.areaPick !== o.area) {
          G2.areaPick = o.area;
          showTiles(o.show);
          cost(o.cost, o.why || "Tap again to buy", px, py);
        } else commit(t, o);
      }
      return;
    }
    const p = pick(e.clientX, e.clientY, topAt);
    const b = p && at(p.x, p.y);
    select(b || null);
    if (b) play("tap");
    else if (p?.in) tileInfo(p);
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => {
    if (!G2.on || P2.on) return;
    e.preventDefault();
    const k = Math.exp(clamp(e.deltaY, -120, 120) * 16e-4), d0 = R.c.tdist, d1 = clamp(d0 * k, 4, farthest());
    R.c.tdist = d1;
    const g = planePt(e.clientX, e.clientY);
    if (g && d1 !== d0) {
      const m = 1 - d1 / d0;
      R.c.tx += clamp((g[0] - R.c.tx) * m, -8, 8);
      R.c.tz += clamp((g[1] - R.c.tz) * m, -8, 8);
    }
  }, { passive: false });
  addEventListener("keydown", (e) => {
    if (P2.on) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const q = e.key.toLowerCase();
      if (q === " " || q.startsWith("arrow")) e.preventDefault();
      if (q === "p" && !e.repeat) return showPerf(!perfOn());
      if (!e.repeat) keyDown(q);
      return;
    }
    if (!G2.on || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") {
      e.preventDefault();
      doUndo();
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    keys.add(k);
    if (k === " ") {
      e.preventDefault();
      setSpeed(G2.speed ? 0 : G2.last);
    } else if (k === "1" || k === "2" || k === "3") setSpeed([1, 2, 4][k - 1]);
    else if (k === "escape") {
      if (G2.photo) photo(false);
      else if (rp.length) roadStop();
      else if (G2.tool) setTool(null);
      else if (sel) select(null);
      else closeAll();
    } else if (G2.tool?.k === "road" && (k === "pageup" || k === "]")) roadSet("lv", G2.road.lv + 1);
    else if (G2.tool?.k === "road" && (k === "pagedown" || k === "[")) roadSet("lv", G2.road.lv - 1);
    else if (G2.tool?.k === "road" && k === "g") roadSet("grid", !G2.road.grid);
    else if (k === "r") rotateGhost();
    else if (k === "b") setTool({ k: "raze" });
    else if (k === "h") photo(!G2.photo);
    else if (k === "p" && !e.repeat) showPerf(!perfOn());
    else if (k === "delete" && sel) {
      act("raze-sel");
    }
  });
  addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
    keyUp(e.key.toLowerCase());
  });
  addEventListener("blur", () => {
    keys.clear();
    keysClear();
  });
  bind(cv);
  addEventListener("resize", () => resize());
}

function pan(dx, dz) {
  const c = R.c, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
  c.tx += dx * k + dz * s;
  c.tz += -dx * s + dz * k;
}

var hovD = false;

function keysMove(dt) {
  const c = R.c, v = dt * (6 + c.dist * 0.75);
  let x = 0, z = 0;
  if (keys.has("w") || keys.has("arrowup")) z--;
  if (keys.has("s") || keys.has("arrowdown")) z++;
  if (keys.has("a") || keys.has("arrowleft")) x--;
  if (keys.has("d") || keys.has("arrowright")) x++;
  if (x || z) {
    pan(x * v, z * v);
    hovD = true;
  }
  if (keys.has("q")) c.tyaw -= dt * 1.5;
  if (keys.has("e")) c.tyaw += dt * 1.5;
  if (keys.has("+") || keys.has("=")) c.tdist *= 1 - dt * 1.4;
  if (keys.has("-")) c.tdist *= 1 + dt * 1.4;
}

function toolFrame(dt) {
  const t = G2.tool;
  if (!t) return;
  if (t.k === "road") {
    if (hovD) {
      hovD = false;
      hov = pick(px, py);
      roadHover(hov);
    } else if (!touch2) moveCost(px, py);
    return;
  }
  if (drag) {
    if (t.k === "land") {
      const p = pick(px, py);
      if (p?.in) {
        landStroke(t, p, dt);
        showTiles(plan(t, p, p).show);
        cost(null);
      }
      return;
    }
    const key2 = drag.b.x + "," + drag.b.y + keys.has("shift");
    if (key2 !== drag.key) {
      drag.key = key2;
      const o = plan(t, drag.a, drag.b, keys.has("shift"));
      showTiles(o.show);
      showRoad(o.lanes);
      cost(o.cost, o.why, px, py, o.list.length);
    } else moveCost(px, py);
    return;
  }
  if (!hovD || touch2) return;
  hovD = false;
  hov = pick(px, py);
  if (!hov) return;
  if (t.k === "place") ghostAt(hov);
  else if (hov.in) {
    const o = plan(t, hov, hov);
    showTiles(o.show.length ? o.show : o.lanes?.length ? null : [[hov.x, hov.y, NO]]);
    showRoad(o.lanes);
    cost(o.cost, o.why, px, py);
  } else {
    showTiles(null);
    cost(null);
  }
}

var cnt = (s) => {
  let n = 0;
  for (const b of C2.b.values()) if (b.s === s || Array.isArray(s) && s.includes(b.s)) n++;
  return n;
};
var roads = () => roadLength();
var zoned = (z) => {
  let n = 0;
  for (let i = 0; i < N * N; i++) if (z.includes(W.zone[i])) n++;
  return n;
};
var GOALS = [
  ["Lay 12 tiles of street from the end of the highway", () => roads() / 12, 1500, "roads"],
  ["Zone 20 tiles of homes beside the street", () => zoned([1, 2]) / 20, 1500, "zones"],
  ["Connect power: build a wind turbine or coal plant", () => cnt(["wind", "coal", "gas", "solar", "nuclear"]), 2e3, "power"],
  ["Build a water tower", () => cnt(["watertower", "pump"]), 2e3, "water"],
  ["Give people work: zone 12 tiles of industry", () => zoned([5]) / 12, 2e3, "zones"],
  ["Zone 8 tiles of shops near homes", () => zoned([3, 4]) / 8, 1500, "zones"],
  ["Reach 120 residents", () => C2.pop / 120, 3e3, ""],
  ["Build a sewage works and a landfill", () => (Math.min(1, cnt("sewage")) + Math.min(1, cnt(["landfill", "incinerator", "recycle"]))) / 2, 3e3, "water"],
  ["Protect the town with a fire station", () => cnt(["fire", "firehq"]), 2500, "safety"],
  ["Open a primary school and a clinic", () => (Math.min(1, cnt("school")) + Math.min(1, cnt(["clinic", "hospital"]))) / 2, 3500, "school"],
  ["Reach 1,000 residents", () => C2.pop / 1e3, 8e3, ""],
  ["Turn a busy street into an avenue: 10 tiles", () => roadLength((s) => ROADS[s.t].cls === 2 && !s.ring) / 10, 4e3, "roads"],
  ["Lift average happiness to 70", () => C2.happy / 70, 6e3, "parks"],
  ["Buy a new district", () => C2.areas - 2, 5e3, "land"],
  ["Reach 5,000 residents", () => C2.pop / 5e3, 2e4, ""],
  ["Build any landmark", () => cnt(Object.keys(S).filter((k) => S[k].c === "marks")), 15e3, "marks"],
  ["Reach 16,000 residents", () => C2.pop / 16e3, 5e4, ""],
  ["Complete the garden arcology", () => cnt("arcology"), 0, "marks"],
  ["Earn from the land: open a mine, quarry, farm or forestry camp", () => cnt(["mine", "quarry", "farm", "forestry"]), 3e3, "trade"],
  ["Build a trade depot to get full prices and contracts", () => cnt("depot"), 3e3, "trade"],
  ["Earn §3,000 a month from what the city makes and sells", () => ((C2.inc.sales || 0) + (C2.inc.grid || 0) + (C2.inc.data || 0)) / 3e3, 1e4, "trade"],
  ["Run a works that turns raw materials into goods", () => cnt(["furniture", "foodworks", "steel", "electronics"]), 1e4, "trade"],
  ["Put boats on the water: a fishing harbour, or two ferry stops", () => Math.max(cnt("fishery"), ferryLines([...C2.b.values()].filter((b) => b.s === "ferry" && b.bt >= 1)).length), 4e3, "port"],
  ["Open a cargo harbour and trade by sea", () => W.gen?.type === "desert" || W.gen?.type === "lake" || W.map === "lake" ? 1 : cnt("harbour"), 12e3, "port"],
  ["Strike oil: drill an oil well over a dark patch in the Underground view", () => cnt("oilwell") + cnt("oilrig"), 9e3, "trade"],
  ["Open a railway: two stations joined by track", () => {
    const B = [...C2.b.values()].filter((b) => b.s && S[b.s].stop).map((b) => (b.st = S[b.s].stop, b)), ok = railed(B).ok;
    return B.filter((b) => b.s === "station" && ok.has(b.id)).length / 2;
  }, 15e3, "transit"]
];

function goals() {
  const g = GOALS[C2.goal];
  if (!g) {
    goal(null);
    return;
  }
  const p = clamp(g[1](), 0, 1);
  if (p >= 1) {
    grant(g[2]);
    C2.goal++;
    toast("Done: " + g[0] + (g[2] && !C2.sandbox ? ". Grant of " + money(g[2]) + " received." : "."), "good", "goal");
    play("coin");
    goals();
    return;
  }
  goal(g, p);
}

var wth = { k: "clear", t: 60 };
G2.wth = wth;

function weather2(dt) {
  const m = date().m, winter = m === 11 || m === 0 || m === 1;
  if (G2.weather && (wth.t -= dt) < 0) {
    const r = Math.random();
    wth.k = wth.k === "clear" ? r < 0.55 ? "cloud" : r < 0.8 ? winter ? "snow" : "rain" : "clear" : wth.k === "cloud" && r < 0.4 ? winter ? "snow" : "rain" : "clear";
    wth.t = wth.k === "clear" ? 100 + r * 90 : 35 + r * 30;
  }
  if (!G2.weather) wth.k = "clear";
  const k = Math.min(1, dt * 0.25), wet2 = wth.k === "rain" ? 1 : 0, cl = wth.k === "clear" ? 0 : wth.k === "cloud" ? 0.45 : 0.85;
  R.cloudy = (R.cloudy || 0) + (cl - (R.cloudy || 0)) * k;
  U.uCloud.value += ((wth.k === "clear" ? 0.35 : 0.8) - U.uCloud.value) * k;
  U.uWet.value += (wet2 - U.uWet.value) * k * 0.7;
  const sn = G2.weather && winter ? wth.k === "snow" ? 1 : 0.55 : 0;
  U.uSnow.value += (sn - U.uSnow.value) * dt * 0.06;
  weather(wth.k, dt);
}

var last = 0;
var accD = 0;
var seen2 = {};
var uiT = 0;
var saveT = 0;
var goalT = 0;
var fps = 60;
G2.fps = () => fps;

function sync() {
  const v = W.ver;
  let ids = null;
  if (seen2.terrain !== v.terrain || terrD) {
    ids = updateTerrain();
    if (seen2.terrain !== v.terrain) updateFar();
    seen2.terrain = v.terrain;
    terrD = false;
    seen2.road = -1;
  }
  if (seen2.road !== v.road) {
    if (updateRoads(ids)) furniture();
    seen2.road = v.road;
    seen2.tree = -1;
  }
  if (seen2.zone !== v.zone || seen2.own !== v.own) {
    updateZones();
    seen2.zone = v.zone;
    seen2.own = v.own;
  }
  if (seen2.tree !== v.tree) {
    updateTrees(ids);
    seen2.tree = v.tree;
  }
  if (smokeD) {
    rebuildSmoke(mod);
    smokeD = false;
  }
}
G2.sync = sync;

function drive2() {
  if (P2.on) return;
  const sp = G2.speed;
  if (G2.on) {
    select(null);
    setTool(null);
    setView2("");
    closeAll();
    setSpeed(1);
  } else {
    document.querySelector("#title").hidden = true;
    R.hour = 16.4;
  }
  R.ovT = 0;
  U.uOv.value = 0;
  const ok = enter(() => {
    if (G2.on) setSpeed(sp);
    else {
      document.querySelector("#title").hidden = false;
      Object.assign(R.c, { tx: -6, tz: 1, tpitch: 0.24, tdist: 37 });
      R.hour = 19.3;
    }
  });
  if (!ok) {
    toast("Build a street first, then you can drive on it.", "warn", "drive");
    return;
  }
  P2.lock?.();
}

function step2(dt, draw = true) {
  const sp = G2.speed, st = P2.on;
  let days = 0, cars = false;
  if (G2.on) {
    if (!st) keysMove(dt);
    if (sp) {
      accD += dt * sp * 1.15;
      // ask for the days that are due, unless the worker is still busy with the last ones
      days = Math.min(4, Math.floor(accD));
      if (L.wait > 3) days = 0;
      accD = Math.min(accD - days, 4);
      for (const b of building) pose(b);
      fireTick(Math.min(dt, 0.05) * Math.min(2, sp));
    }
    if (!st) toolFrame(dt);
  } else if (G2.title) {
    if (!st) R.c.tyaw += dt * 0.035;
    cars = Math.random() < 0.25;
  }
  if (G2.on || G2.title) flush(days, cars);
  if (R.dayMode === "cycle" && (sp || G2.title)) setHour(R.hour + dt * (G2.title && !st ? 0 : st ? 0.03 : 0.055) * Math.max(1, Math.min(sp, 2)));
  else setHour(R.hour);
  if (G2.on) weather2(dt);
  sync();
  if (G2.viewD) applyView();
  drawLines(dt, (G2.autoView || G2.view) === "under");
  agents(dt, G2.title ? 1 : sp, height, mod);
  if ((iconsT -= dt) < 0) {
    iconsT = 0.2;
    icons(height, !G2.on || G2.photo || R.ovT || st);
  }
  if (P2.on) update(dt);
  else camUpdate(dt);
  MPH.frame?.(dt);
  if (draw) frame(dt);
  else U.uTime.value += dt;
  thumbStep();
  if (G2.on) {
    if ((uiT -= dt) < 0) {
      uiT = 0.25;
      refresh();
    }
    if ((goalT -= dt) < 0) {
      goalT = 1;
      goals();
    }
    if ((saveT += dt) > 75) {
      saveT = 0;
      if (MPH.on) MPH.autosave?.();
      else save("auto");
    }
    tick(R.c.dist, C2.pop);
  }
}

onStep((q, done) => toast(done ? "Graphics set to " + q + " to keep things smooth." : `${q[0].toUpperCase() + q.slice(1)} graphics are heavy for this computer. A lower setting will look sharper and run faster.`, "", "qual"));

function loop(t) {
  requestAnimationFrame(loop);
  if (G2.hold) return;
  const real = (t - last) / 1e3 || 0.016, dt = Math.min(0.1, real);
  last = t;
  fps = fps * 0.95 + 0.05 / Math.max(1e-3, dt);
  step2(dt);
  perfFrame(real);
  govern(real);
}

async function titleScene() {
  G2.title = false;
  await swap("title");
  G2.title = true;
  Object.assign(R.c, { x: -6, z: 1, tx: -6, tz: 1, yaw: 1.15, tyaw: 1.15, pitch: 0.24, tpitch: 0.24, dist: 37, tdist: 37 });
  R.hour = 19.3;
  for (const b of C2.b.values()) {
    b.pw = b.wa = 1;
    b.ab = 0;
    b.prob = "";
    if (b.pool) state(b);
  }
}

function leaveTitle() {
  G2.title = false;
}

function run() {
  last = performance.now();
  requestAnimationFrame(loop);
}

export { roadDown, roadHover, roadPoint, roadSet, roadUp, commit, landStroke, plan, G2, VIEWS, bindInput, confirmGhost, doUndo, drive2, getSel, leaveTitle, loadCity, newCity, rotateGhost, run, select, setSpeed, setTool, setView2, titleScene, C2 as C, G2 as G, GOALS, drive2 as drive, home, sel, setView2 as setView, step2 as step, undoCount, wipe };
