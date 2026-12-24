// Brightwater: ui.js
import { horn, leave, setView, use } from "./street.js";
import { HALF, clamp, fmt, money } from "./util.js";
import { berthOf, ferryLines } from "./nav.js";
import { landChoice, openLand, setLand, surprise } from "./landui.js";
import { LINES, WAYS } from "./roadinfo.js";
import { lineAt } from "./grid.js";
import { HUE } from "./lines.js";
import { landName } from "./world.js";
import { ROADS, laneOff } from "./roadinfo.js";
import { R, RAMP, setQuality, setScale, thumb } from "./render.js";
import { answer } from "./econ.js";
import { cause, cityTab, dealTab, grade, makes, marketTab, plantRows } from "./ecoui.js";
import { BONDS, bond, hook, C2, LOANS, access, afford, areaPrice, areasAllowed, avg, capOf, date, ev, grant, loan, monthly, removeB, tier, unlocked } from "./city.js";
import { CATS, LEVELS, POLICIES, S, ZONES } from "./catalog.js";
import { play, setOn, snd } from "./audio.js";
import { roadSet, G2, VIEWS, confirmGhost, doUndo, drive2, getSel, loadCity, newCity, rotateGhost, select, setSpeed, setTool, setView2, takeLine, titleScene } from "./game.js";
import { fresh, smooth, smoothOn } from "./smooth.js";
import { copyPerf, perfOn, showPerf } from "./perf.js";
import { SLOTS, list, pack, save } from "./save.js";
import { MPH } from "./mp/hooks.js";

var $2 = (s) => document.querySelector(s);
var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var I = {
  // 24px line icons
  wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.500"/><path d="M3.200 11h6.500M14.300 11h6.500M12 14.500V21"/>',
  roads: '<path d="M8 3 4 21M16 3l4 18M12 4v3M12 10.500v3M12 17v3"/>',
  zones: '<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>',
  power: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>',
  water: '<path d="M12 2.500s7 7.500 7 12.500a7 7 0 0 1-14 0c0-5 7-12.500 7-12.500z"/>',
  waste: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  safety: '<path d="M12 2.500 20 6v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>',
  health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  school: '<path d="m2 9 10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
  parks: '<path d="M12 21v-6M12 15c-5 0-7-3-7-6s3-6.500 7-6.500S19 6 19 9s-2 6-7 6z"/>',
  transit: '<path d="M6 3h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 11h16M8 18l-2 3M16 18l2 3M8 14.500h.01M16 14.500h.01"/>',
  trade: '<path d="m3 9 9-6 9 6v12H3zM9 21v-7h6v7M12 7.500v2.500"/>',
  eco: '<path d="M3 17l5.500-6 4 4L21 6M15 6h6v6"/>',
  marks: '<path d="m12 2 3 6.500 7 .8-5.200 4.800L18.200 21 12 17.500 5.800 21l1.400-6.900L2 9.300l7-.8z"/>',
  port: '<path d="M12 2a2.500 2.500 0 0 1 1.2 4.7V9H17v2h-3.800v8.400c2.700-.4 4.800-2 5.500-4.400l-1.900.8.2-3.800 4 3-1 .4C19 19.500 16 22 12 22s-7-2.500-8-6.600l-1-.4 4-3 .2 3.800-1.900-.8c.7 2.400 2.800 4 5.500 4.400V11H7V9h3.800V6.700A2.500 2.500 0 0 1 12 2z"/>',
  land: '<path d="m2 19 7-12 4.500 7 2.500-3.500L22 19z"/>',
  raze: '<path d="M3 17h11v-6H8L6 7H3zM14 13l3-1 4 6h-7M5 20.500h.01M11 20.500h.01"/>',
  view: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  budget: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  photo: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="3.500"/>',
  undo: '<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  p1: '<path d="m8 5 10 7-10 7z"/>',
  p2: '<path d="m4 5 8 7-8 7zM12 5l8 7-8 7z"/>',
  p3: '<path d="m2 6 6 6-6 6zM9 6l6 6-6 6zM16 6l6 6-6 6z"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  rot: '<path d="M20 12a8 8 0 1 1-3-6.200M20 3v5h-5"/>',
  snd: '<path d="M4 9v6h4l6 5V4L8 9zM17.500 8.500a5 5 0 0 1 0 7"/>',
  mute: '<path d="M4 9v6h4l6 5V4L8 9zM17 9.500l5 5M22 9.500l-5 5"/>',
  people: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M16 4.500a4 4 0 0 1 0 7.500M18 14.500c2.500 1 4 3.500 4 6.500"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.500 3 4 3s3-1 4-3M9 9.500h.01M15 9.500h.01"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.500 8.500C13 7 9.500 7.500 9.500 9.500s5 2.500 5 5-3.500 2.500-5 1"/>',
  disaster: '<path d="M4 4h16M6 8h13M8 12h9M10 16h5M12 20h2"/>',
  mp: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  military: '<path d="M12 2.500 20 6v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/><path d="m9 12 2 2 4-4"/>'
};
var ic2 = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
var G3 = null;
var cat = null;
var sheet = null;
var thumbs = {};
var bname = (b) => b.s ? S[b.s].n : { R1: b.w * b.d >= 4 ? "Terraced homes" : "House", R2: b.w * b.d >= 9 ? "Apartment tower" : "Apartments", C1: b.w * b.d >= 4 ? "Shopping hall" : "Corner shop", C2: "Downtown store", IN: tier(b.lv) > 1 ? "Clean factory" : "Factory", OF: "Office building" }[ZONES[b.z].k];

function build() {
  G3 = G2;
  $2("#cats").innerHTML = CATS.map((c) => `<button class="cat" data-a="cat" data-v="${c.k}" data-k="${c.k}" aria-label="${c.n}">${ic2(c.k)}<span>${c.n}</span></button>`).join("") + `<button class="cat" data-a="raze" data-k="raze" id="b-raze" aria-label="Bulldoze">${ic2("raze")}<span>Bulldoze</span></button>`;
  $2("#tools").innerHTML = [["view", "Info views"], ["budget", "Budget"], ["eco", "Economy"], ["mp", "Multiplayer"], ["undo", "Undo"], ["photo", "Photo mode"], ["mute", "Sound"], ["menu", "Menu"]].map(([k, n]) => `<button class="rb" data-a="${k === "mute" ? "sound" : k}" id="b-${k}" title="${n}" aria-label="${n}">${ic2(k)}</button>`).join("");
  $2("#spd").innerHTML = [["pause", 0, "Pause"], ["p1", 1, "Normal speed"], ["p2", 2, "Fast"], ["p3", 4, "Very fast"]].map(([k, v, n]) => `<button data-a="speed" data-v="${v}" title="${n}" aria-label="${n}">${ic2(k, 18)}</button>`).join("");
  $2("#chips").innerHTML = `<button class="chip" data-a="budget" title="Treasury">${ic2("coin", 20)}<b id="s-money"></b><i id="s-net"></i></button><button class="chip" data-a="stats" title="Residents">${ic2("people", 20)}<b id="s-pop"></b></button><button class="chip" data-a="viewset" data-v="happy" title="Happiness">${ic2("smile", 20)}<b id="s-hap"></b></button>`;
  document.querySelectorAll("[data-ic]").forEach((e) => e.insertAdjacentHTML("afterbegin", ic2(e.dataset.ic, 26)));
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (b) act(b.dataset.a, b.dataset.v, b, e);
  });
  document.addEventListener("input", (e) => {
    const b = e.target.closest("[data-i]");
    if (b) input(b.dataset.i, b);
  });
}

function enter2() {
  document.body.dataset.s = "play";
  $2("#title").hidden = true;
  closeAll();
  $2("#toasts").innerHTML = "";
  undoState(0);
  refresh();
}

function refresh() {
  const n = C2.inc.net || 0, d = date(), L = LEVELS[C2.lvl - 1], nx = LEVELS[C2.lvl];
  tx2("#s-money", C2.sandbox ? "No limit" : money(C2.money));
  $2("#s-money").classList.toggle("neg", C2.money < 0);
  tx2("#s-net", (n >= 0 ? "+" : "−") + fmt(Math.abs(n)));
  $2("#s-net").className = n < 0 ? "neg" : "pos";
  tx2("#s-pop", fmt(C2.pop));
  tx2("#s-hap", C2.pop ? Math.round(C2.happy) + "%" : "–");
  tx2("#s-name", C2.name);
  tx2("#s-rank", L[1]);
  tx2("#s-next", nx ? `${nx[1]} at ${fmt(nx[0])}` : "Highest rank");
  $2("#s-bar").style.width = nx ? clamp((C2.pop - L[0]) / (nx[0] - L[0]) * 100, 0, 100) + "%" : "100%";
  tx2("#s-date", `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.m]} ${d.d}, year ${d.y}`);
  const h = R.hour, hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10;
  tx2("#s-time", String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0"));
  for (const k of "RCIO") {
    const v = C2.dem[k], e = $2("#d-" + k);
    e.style.height = Math.abs(clamp(v, -100, 100)) / 2 + "%";
    e.classList.toggle("down", v < 0);
  }
  if (sheet === "insp") inspect(getSel(), true);
  else if (sheet === "budget" && tab === "sum") budget2(true);
  else if (sheet === "eco") eco();
  $2("#b-eco").classList.toggle("dot", C2.eco.offers.length > 0);
  if (cat) lockTray();
}

var tx2 = (s, t) => {
  const e = $2(s);
  if (e && e.textContent !== t) e.textContent = t;
};

function speed(s) {
  document.querySelectorAll("#spd button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.v === s));
}

function undoState(n) {
  $2("#b-undo").disabled = !n;
}

function openCat(k) {
  if (cat === k && !$2("#tray").hidden) {
    setTool(null);
    closeTray();
    return;
  }
  closeSheets(true);
  cat = k;
  setTool(null);
  let h = "";
  const card = (a, v, name, sub, img, lvl, cost2, tip2) => `<button class="card" data-a="${a}" data-v="${v}" data-l="${lvl || 0}" data-c="${cost2 || 0}" title="${esc(tip2 || "")}"><span class="pic">${img}</span><b>${name}</b><small>${sub}</small></button>`;
  if (k === "roads") h = [1, 4, 2, 5, 6, 8, 3, 9, 7].map((i) => ROADS[i]).map((r) => card("road", r.id, r.name, money(r.cost) + " a tile", roadPic(r.id), r.lvl || 0, 0, r.text)).join("");
  else if (k === "zones") h = ZONES.slice(1).map((z, i) => card("zone", i + 1, z.name, z.den, `<i class="zp" style="--z:${ZCOL[i + 1]}">${zonePic(i + 1)}</i>`, z.lvl, 0, z.text)).join("") + card("zone", 0, "Clear zone", "removes zoning", `<i class="zp" style="--z:#c9cfcc">${ic2("close", 30)}</i>`, 0, 0, "Erase zoning from empty land.");
  else if (k === "land") h = card("area", 1, "Buy district", money(areaPrice()), ic2("zones", 38), 0, 0, "Expand onto neighbouring land.") + [["tree", "Plant trees", "§12 a tile", "parks"], ["up", "Raise land", "§35 a tile", "land"], ["down", "Lower land", "§35 a tile", "water"], ["flat", "Level land", "§35 a tile", "menu"]].map((a) => card("land", a[0], a[1], a[2], ic2(a[3], 38), 0, 0, { tree: "Soaks up smoke and lifts land value.", up: "Hold to build hills.", down: "Dig below sea level to make water.", flat: "Smooths slopes to the height where you start." }[a[0]])).join("") + [["meteor", "Meteor"], ["tornado", "Tornado"], ["quake", "Earthquake"]].map((a) => card("disaster", a[0], a[1], "disaster", ic2("disaster", 38), 0, 0, "Cause trouble on purpose. Cannot be undone.")).join("");
  else h = (k === "transit" ? [12, 13].map((i) => ROADS[i]).map((r) => card("road", r.id, r.name, money(r.cost) + " a tile", railPic(r), r.lvl || 0, 0, r.text)).join("") : "") + (k === "port" ? WAYS.slice(1).map((w) => card("way", w.id, w.name, money(w.cost) + " a tile", wayPic(w), w.lvl || 0, 0, w.text)).join("") + card("way", 0, "Fill in", "a river or canal you dug", ic2("close", 34), 0, 0, "Turns a river or canal you dug back into land.") : "") + Object.entries(S).filter(([, s]) => s.c === k).map(([id, s]) => card("svc", id, s.n, money(s.cost), thumbs[id] ? `<img alt="" src="${thumbs[id]}">` : `<img alt="" data-t="${id}">`, s.lvl, s.cost, s.t)).join("");
  if (LINEUP[k]) {
    // pipelines come after the wells and rigs they join
    const L = LINEUP[k].map((i) => LINES[i]).map((l) => card("grid", l.id, l.n, money(l.cost) + " a tile", linePic(l), l.lvl || 0, 0, l.text)).join("") + card("grid", 0, "Take away", "a pipeline", ic2("close", 34), 0, 0, "Click an oil pipeline to take it away.");
    h = k === "trade" ? h.replace(/(<button class="card" data-a="svc" data-v="refinery")/, L + "$1") : h + L;
  }
  $2("#tray").innerHTML = `${k === "roads" || LINEUP[k] || k === "port" || k === "transit" ? '<div id="rb"></div>' : ""}<div class="row">${h}</div><p id="tip"></p>`;
  $2("#tray").hidden = false;
  // the legend of a view sits just above the tray, however tall that is
  sized ||= new ResizeObserver(([e]) => e.target.offsetHeight && document.documentElement.style.setProperty("--tray", e.target.offsetHeight + "px"));
  sized.observe($2("#tray"));
  document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));
  lockTray();
  $2("#tray").querySelectorAll("img[data-t]").forEach((im) => thumb("S_" + im.dataset.t).then((u) => {
    thumbs[im.dataset.t] = u;
    im.src = u;
  }));
  const t = { military: "Bases train forces; bunkers, air defence and coastal guns protect the city. Armies and research are in the multiplayer panel.", roads: "Click or drag to lay a road.", zones: "Drag a box beside a street. Buildings arrive when there is demand.", land: "Expand, plant and shape the land.", port: "Dig rivers and canals, or open a harbour. Harbours must stand on the water and touch a road.", transit: "Lay a railway, then put stations along it with a street in front. A track run to the edge of the map joins the region." }[k];
  tipD = t || "Pick a building, then click a spot that touches a street.";
  tip(tipD);
  if (k === "roads") {
    setTool({ k: "road", t: 1 });
    roadBar();
  }
  if (k === "port" || k === "transit" || LINEUP[k]) roadBar();
}

var tipD = "";
var tip = (t) => {
  const e = $2("#tip");
  if (e) e.textContent = t;
};

function lockTray() {
  document.querySelectorAll("#tray .card").forEach((c) => {
    const lk = !unlocked(+c.dataset.l), id = c.dataset.v, one = c.dataset.a === "svc" && S[id].one && [...C2.b.values()].some((b) => b.s === id);
    c.classList.toggle("lock", lk || !!one);
    c.classList.toggle("poor", !lk && +c.dataset.c > 0 && !afford(+c.dataset.c));
    const s = c.querySelector("small");
    if (!s.dataset.o) s.dataset.o = s.textContent;
    const t = one ? "Built" : lk ? "At " + LEVELS[+c.dataset.l - 1][1].toLowerCase() : s.dataset.o;
    if (s.textContent !== t) s.textContent = t;
  });
}

var ZCOL = ["", "#5bbd4f", "#1d8a52", "#4ba5f2", "#2358cf", "#f2b824", "#1bb5ad"];
var zonePic = (z) => `<svg viewBox="0 0 48 40" width="60" height="50" fill="#fff">${["", '<path d="M8 38V22l10-8 10 8v16zM32 38V26h9v12z"/>', '<path d="M8 38V10h13v28zM25 38V4h14v34z"/>', '<path d="M6 38V18h36v20zM4 18l4-7h32l4 7z"/>', '<path d="M6 38V14h11v24zM19 38V3h12v35zM33 38V18h10v20z"/>', '<path d="M4 38V20l10 6v-6l10 6v-6l10 6V8h8v30z"/>', '<path d="M9 38V6l14-4v36zM26 38V14h13v24z"/>'][z]}</svg>`;
var roadPic = (t) => {
  const T = ROADS[t], k = 62, y = (o) => 30 + o * k * Math.min(1, 0.42 / T.tw + 0.1), bar = (o, w, c, d) => `<path stroke="${c}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ""} d="M0 ${y(o).toFixed(1)}h88"/>`;
  let h = `<path fill="${T.walk ? "#b9b6ac" : "#9aa77e"}" d="M0 0h88v60H0z"/><path fill="${T.cls ? "#45484b" : "#5d5a53"}" d="M0 ${y(-T.hw).toFixed(1)}h88V${y(T.hw).toFixed(1)}H0z"/>`;
  if (T.med) h += bar(0, (y(T.med) - y(-T.med)).toFixed(1), T.trees ? "#5f8a3a" : "#e0b43a");
  else if (T.b) h += bar(0, 2, "#fff", "9 8");
  for (const s of T.b ? [1, -1] : [1]) for (let i = 1; i < T.f; i++) h += bar(s * (laneOff(T, i) + laneOff(T, i - 1)) / 2, 1.4, "#fff", "9 8");
  if (!T.b) h += `<path fill="#fff" d="M34 ${y(0) - 2}h14v-5l10 7-10 7v-5H34z"/>`;
  if (T.trees > 1) for (const s of [-1, 1]) for (let x = 8; x < 88; x += 18) h += `<circle cx="${x}" cy="${y(s * 0.9).toFixed(1)}" r="4" fill="#4d7d34"/>`;
  return `<svg viewBox="0 0 88 60" width="88" height="60">${h}</svg>`;
};

// drawing modes, height and snapping for the road tools
var MODES = [["line", "Straight", "M4 20 20 4", "Click to start, click to finish. The next stretch carries on from there."], ["curve", "Curve", "M4 20C4 8 10 4 20 4", "Three clicks: the start, the way it should bend, the end."], ["flow", "Follow", "M3 20h6c7 0 5-14 12-14", "Carries on smoothly from the end of another road, or peels off the side of one like a slip road."], ["ring0", "Roundabout", "M12 6a6 6 0 1 0 .01 0M12 2v4M12 18v4", "Click a crossing to turn it into a roundabout. No lights, no waiting."], ["ring1", "Big roundabout", "M12 4a8 8 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0", "Two lanes round a planted middle, for avenues."], ["up", "Upgrade", "M12 20V5M6 11l6-6 6 6", "Click a road to change the whole stretch between junctions to the type picked below. Buildings in the way are cleared."], ["lights", "Lights", "M9 3h6v18H9zM12 7h.01M12 12h.01M12 17h.01", "Click a junction to put up traffic lights, or to take them down again for give-way signs."]];
var sized = null;
var railPic = (T) => {
  let h = '<path fill="#8fa26d" d="M0 0h88v60H0z"/>', y0 = T.tracks > 1 ? [21, 39] : [30];
  h += `<path fill="#8a8277" d="M0 ${y0[0] - 13}h88v${y0.at(-1) - y0[0] + 26}H0z"/>`;
  for (const y of y0) {
    for (let x = 3; x < 88; x += 7) h += `<path fill="#a7a197" d="M${x} ${y - 9}h4v18h-4z"/>`;
    h += `<path stroke="#3d3b39" stroke-width="2.4" d="M0 ${y - 5}h88M0 ${y + 5}h88"/>`;
  }
  return `<svg viewBox="0 0 88 60" width="88" height="60">${h}</svg>`;
};
var LINEUP = { trade: [6] };
var linePic = () => '<svg viewBox="0 0 88 60" width="88" height="60"><path fill="#7fa356" d="M0 0h88v18H0z"/><path fill="#8a6f4e" d="M0 18h88v42H0z"/><path fill="none" stroke="#00000033" stroke-width="14" d="M-4 42h96"/><path fill="none" stroke="#8d5bc0" stroke-width="10" d="M-4 40h96"/><path fill="none" stroke="#ffffff66" stroke-width="2" d="M-4 37h96"/></svg>';
var RAILHOW = { line: "Click to start, click to finish. From the end of a track it carries straight on, and from the side of one it branches off.", curve: "Three clicks: the start, the way it should bend, the end. Trains need wide curves.", flow: "Carries on smoothly from the end of a track, or branches off the side of one." };
var WAYHOW = { line: "Click to start, click to finish. Roads in its way get a bridge.", curve: "Three clicks: the start, the way it should bend, the end.", flow: "Carries on smoothly from the end of another channel." };
var wayPic = (w) => `<svg viewBox="0 0 88 60" width="88" height="60"><path fill="${w.wall ? "#b9b6ac" : "#7fa356"}" d="M0 0h88v60H0z"/>${w.wall ? `<path stroke="#d9d3c4" stroke-width="${12 + w.hw * 9}" d="M0 30h88"/><path stroke="#2d7d9c" stroke-width="${6 + w.hw * 9}" d="M0 30h88"/>` : `<path fill="none" stroke="#dcc894" stroke-width="${9 + w.hw * 6.500}" d="M-4 36c30-22 56 14 98-12"/><path fill="none" stroke="#2d7d9c" stroke-width="${3 + w.hw * 6.500}" d="M-4 36c30-22 56 14 98-12"/>`}</svg>`;
var roadBar = () => {
  const e = $2("#rb");
  if (!e) return;
  if (LINEUP[cat]) {
    const on = G3.tool?.line;
    e.hidden = !on;
    e.innerHTML = `<div class="seg2"><button data-a="rg" aria-pressed="${G3.road.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
    if (on !== void 0) tip(on ? LINES[on].text + " Click to start, then click for each stretch." : "Click an oil pipeline to take it away.");
    return;
  }
  if (cat === "transit") {
    const on = G3.tool?.k === "road", m = ["curve", "flow"].includes(G3.road.m) ? G3.road.m : "line", lv = ["Tunnel", "Ground", "Bridge", "High bridge", "Highest"][G3.road.lv + 1];
    e.hidden = !on;
    e.innerHTML = `<div class="seg2" role="group" aria-label="How to draw">${MODES.slice(0, 3).map(([k, n, d, t]) => `<button data-a="rm" data-v="${k}" aria-pressed="${m === k}" title="${t}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="${d}"/></svg>${n}</button>`).join("")}</div><div class="seg2" role="group" aria-label="Height"><button data-a="rl" data-v="-1" aria-label="Lower" title="Lower (Page Down)">−</button><output>${lv}</output><button data-a="rl" data-v="1" aria-label="Higher" title="Higher (Page Up)">+</button></div><div class="seg2"><button data-a="rg" aria-pressed="${G3.road.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
    if (on) tip(ROADS[G3.tool.t].text + " " + RAILHOW[m]);
    return;
  }
  if (cat === "port") {
    const on = G3.tool?.way, m = ["curve", "flow"].includes(G3.road.m) ? G3.road.m : "line";
    e.hidden = !on;
    e.innerHTML = `<div class="seg2" role="group" aria-label="How to draw">${MODES.slice(0, 3).map(([k, n, d, t]) => `<button data-a="rm" data-v="${k}" aria-pressed="${m === k}" title="${t}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="${d}"/></svg>${n}</button>`).join("")}</div><div class="seg2"><button data-a="rg" aria-pressed="${G3.road.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
    if (on !== void 0) tip(on ? WAYS[on].text + " " + WAYHOW[m] : "Click a river or canal you dug to turn it back into land.");
    return;
  }
  const r = G3.road, now = r.m === "ring" ? "ring" + (r.big ? 1 : 0) : r.m, lv = ["Tunnel", "Ground", "Flyover", "High flyover", "Highest"][r.lv + 1];
  e.innerHTML = `<div class="seg2" role="group" aria-label="How to draw">${MODES.map(([k, n, d, t]) => `<button data-a="rm" data-v="${k}" aria-pressed="${now === k}" title="${t}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="${d}"/></svg>${n}</button>`).join("")}</div><div class="seg2" role="group" aria-label="Height"><button data-a="rl" data-v="-1" aria-label="Lower" title="Lower (Page Down)">−</button><output>${lv}</output><button data-a="rl" data-v="1" aria-label="Higher" title="Higher (Page Up)">+</button></div><div class="seg2"><button data-a="rg" aria-pressed="${r.grid}" title="Keep ends to the tile grid (G). Hold Shift to place freely.">Snap to grid</button></div>`;
  if (cat === "roads") tip((G3.tool?.k === "road" ? ROADS[G3.tool.t].text + " " : "") + MODES.find((m) => m[0] === now)[3]);
};

function toolState(t) {
  document.querySelectorAll("#tray .card").forEach((c) => {
    const a = c.dataset.a, v = c.dataset.v;
    c.setAttribute("aria-pressed", !!t && (a === "road" && t.k === "road" && t.line === void 0 && t.way === void 0 && t.t === +v || a === "way" && t.way === +v || a === "grid" && t.line === +v || a === "zone" && t.k === "zone" && t.z === +v || a === "svc" && t.s === v || a === "land" && t.m === v || a === "area" && t.k === "area"));
  });
  $2("#b-raze").setAttribute("aria-pressed", t?.k === "raze");
  confirmBar(false);
  document.body.classList.toggle("tool", !!t);
  legend();
  if (t?.k === "road") roadBar();
  else if (t) tip(t.k === "zone" && t.z ? ZONES[t.z].text : t.s ? svcTip(S[t.s]) : tipD);
}

var svcTip = (s) => [s.t, s.power && `Makes ${s.power} MW.`, s.water && `Supplies ${fmt(s.water)} kL.`, s.sewage && `Treats ${fmt(s.sewage)} kL.`, s.trash && `Handles ${fmt(s.trash)} t.`, makes(s), `Upkeep ${money(s.up)} a month.`].filter(Boolean).join(" ");

function closeTray() {
  cat = null;
  $2("#tray").hidden = true;
  document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", false));
}

function confirmBar(on) {
  $2("#conf").hidden = !on;
}

function cost(n, why, x, y, cnt2) {
  const e = $2("#cost");
  if (n === null || x === void 0) {
    e.hidden = true;
    return;
  }
  e.hidden = !(n || why);
  e.className = why && !/^(Click|Already|\d+ build)/.test(why) ? "bad" : "";
  e.textContent = (n ? n < 0 ? "Refund " + money(-n) : money(n) : "") + (n && why ? " · " : "") + (why || "") + (cnt2 > 1 && !why ? ` · ${cnt2} tiles` : "");
  moveCost(x, y);
}

function moveCost(x, y) {
  const e = $2("#cost");
  e.style.transform = `translate(${Math.min(x + 18, innerWidth - 250)}px,${Math.max(8, y - 34)}px)`;
}

function open(k, h) {
  sheet = k;
  const e = $2("#sheet");
  if (e.dataset.k !== k) e.scrollTop = 0;
  e.dataset.k = k;
  const a = document.activeElement;
  if (a && e.contains(a) && a.type === "range") return;
  const st = e.querySelector(".body")?.scrollTop || 0;
  e.innerHTML = h;
  e.hidden = false;
  const b = e.querySelector(".body");
  if (b) b.scrollTop = st;
}

function closeSheets(keep) {
  if (sheet && sheet !== "insp" || keep) {
    sheet = null;
    $2("#sheet").hidden = true;
  }
  if (keep && getSel()) select(null);
}

function closeAll() {
  closeSheets(true);
  closeTray();
  $2("#modal").hidden = true;
}

var head = (t, s = "") => `<header><div><h2>${t}</h2>${s ? `<p>${s}</p>` : ""}</div><button class="x" data-a="close" aria-label="Close">${ic2("close", 20)}</button></header>`;
var bar = (v, c) => `<span class="bar"><i style="width:${clamp(v, 0, 100)}%;background:${c || (v < 35 ? "#d8402a" : v < 60 ? "#e8a72c" : "#1b8f5a")}"></i></span>`;

function inspect(b, quiet) {
  if (!b) {
    if (sheet === "insp") {
      sheet = null;
      $2("#sheet").hidden = true;
    }
    return;
  }
  const s = b.s && S[b.s], cap = capOf(b);
  let h = head(esc(bname(b)), s ? "City service" : `${ZONES[b.z].name}, level ${b.lv} of 5`) + '<div class="body">';
  if (b.bt < 1) h += `<p>Under construction</p>${bar(b.bt * 100, "#e8792c")}`;
  else if (b.fire) h += `<p class="al">On fire. ${b.hose ? "Crews are fighting it." : "Engines are on the way if a station can reach it."}</p>${bar(b.fire * 100, "#d8402a")}`;
  else if (b.ab) h += '<p class="al">Abandoned. It will be cleared in time, or you can bulldoze it now.</p>';
  else if (s) {
    const r = [];
    if (s.power) r.push(["Output", `${Math.round(b.out ?? s.power)} MW`]);
    if (s.water) r.push(["Supplies", fmt(s.water) + " kL"]);
    if (s.sewage) r.push(["Treats", fmt(s.sewage) + " kL"]);
    if (s.trash) r.push(["Handles", fmt(s.trash) + " t"]);
    if (s.cap) r.push(["Serves", fmt(s.cap) + " residents"]);
    if (s.trucks) r.push(["Engines", s.trucks]);
    if (s.tour) r.push(["Visitors", "up to " + fmt(s.tour) + " a month"]);
    r.push(...plantRows(b, s));
    if (s.home) r.push(["Residents", `${fmt(b.pop)} of ${fmt(s.home)}`]);
    if (s.stop === 1 && !b.prob) r.push(["Passengers", `${fmt(Math.round(b.ride || 0))} a day`], ["Fares", money((b.ride || 0) * 0.25) + " a month"]);
    if (s.stop === 2 && !b.prob) r.push(["Off the roads", `${fmt(Math.round(b.fr || 0))} lorries a day`]);
    r.push(["Upkeep", money(s.up) + " a month"]);
    h += `<p>${s.t}</p>${prob(b)}<dl>${r.map((a) => `<dt>${a[0]}</dt><dd>${a[1]}</dd>`).join("")}</dl>`;
  } else {
    const occ = b.z <= 2 ? b.pop : b.job;
    h += `${prob(b)}<dl><dt>${b.z <= 2 ? "Residents" : "Workers"}</dt><dd>${fmt(occ)} of ${fmt(cap)}</dd><dt>Happiness</dt><dd>${Math.round(b.hap)}%</dd></dl>${bar(b.hap)}${b.prob && PR[b.prob] ? "" : cause(b)}`;
    const t = Object.entries(b.t || {}).filter((a) => Math.abs(a[1]) >= 1).sort((a, c) => Math.abs(c[1]) - Math.abs(a[1])).slice(0, 11).sort((a, c) => c[1] - a[1]);
    if (t.length) h += `<h3>What people here feel</h3><ul class="fac">${t.map(([k, v]) => `<li class="${v > 0 ? "p" : "n"}"><span>${k}</span><i style="--w:${Math.min(50, Math.abs(v) * 2.4)}%"></i><b>${v > 0 ? "+" : "−"}${Math.abs(Math.round(v))}</b></li>`).join("")}</ul>`;
    if (b.lv < 5 && b.need) h += `<h3>Progress to level ${b.lv + 1}</h3>${bar((b.sc || 0) / b.need * 100, "#2b66c9")}<p>${hint2(b)}</p>`;
  }
  open("insp", h + `</div><footer><button class="btn red" data-a="raze-sel">Bulldoze${s ? " and recover " + money(s.cost * 0.25) : ""}</button></footer>`);
}

var PR = { util: "No electricity or water: it only touches a country road, which has no wires or pipes. Upgrade that road to a street, or join the building to one.", road: "No street connection.", power: "No electricity.", water: "No running water.", trash: "Garbage is not being collected.", sewage: "Sewage is backing up.", workers: "Cannot find enough workers.", sad: "Close to moving out.", sea: "Ships cannot get here. The water must be wide enough, with no low bridge on the way to the open sea.", pipe: "Its oil has no way ashore. Lay an oil pipeline to a street or a works, or open a cargo harbour.", rail: "No trains yet. Join it by track to another station, or run the track to the edge of the map.", freight: "No trains yet. Run its track to the edge of the map, where the railway joins the region." };
// it touches no road with wires and pipes, only a country road
var bare = (b) => {
  const r = access(b);
  return !!r && !ROADS[r.s.t].util && !access(b, true);
};
var prob = (b) => (!b.pw || !b.wa) && bare(b) ? `<p class="al">${PR.util}</p>` : b.s && b.prob === "road" ? `<p class="al">${b.net === 0 ? PR.road : "Not joined by road to the highway, so its goods can not leave."}</p>` : b.prob === "sea" && b.s && berthOf(b).why ? `<p class="al">${berthOf(b).why.replace(/\.?$/, ".")}</p>` : b.prob && PR[b.prob] ? `<p class="al">${PR[b.prob]}</p>` : b.s && (!b.pw || !b.wa) ? `<p class="al">${b.pw ? PR.water : PR.power}</p>` : "";

function hint2(b) {
  if ((b.sc || 0) >= b.need) return "Ready. Work starts once the building is full and content.";
  const a = (k) => avg(b, k) * (C2.capf?.[k] ?? 1);
  const o = b.z <= 2 ? [["a park nearby", 1 - a("park")], ["a school in reach", 1 - a("edu1")], ["health care", 1 - a("health")], ["less pollution", a("pol") * 3], ["a police station", 0.8 - a("police")], ["a high school", C2.pop > 2400 ? 0.95 - a("edu2") : 0]] : b.z <= 4 ? [["more residents around", C2.pop < 5e3 ? 0.8 : 0], ["better transit", 0.8 - a("transit")], ["a nicer location with parks", 1 - b.val], ["educated residents", 0.9 - C2.edu]] : [["educated workers", 1 - C2.edu], ["fire cover", 1 - a("fire")], ["better transit", 0.7 - a("transit")]];
  const t = o.sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => x[0]);
  return `Would help most: ${t.join(" and ")}.`;
}

function tileInfo(p) {
  // pipelines are buried, so they can be clicked only in the underground view
  const q = G3.view === "under" && lineAt(p.wx + HALF, p.wz + HALF, 0.7), l = q?.l, T = l && LINES[l.t];
  if (!l) return;
  const L = Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
  open("line", head(T.n, `${Math.round(L)} tiles`) + `<div class="body"><p>${T.text}</p><dl><dt>Upkeep</dt><dd>${money(L * T.up)} a month</dd></dl></div><footer><button class="btn red" data-a="line-cut" data-v="${l.id}">Take away</button></footer>`);
}

var tab = "sum";

function budget2(quiet) {
  const m = monthly(), to = monthly(true), E = C2.eco;
  C2.inc = m;
  let b = "";
  const T = [["sum", "Summary"], ["tax", "Taxes"], ["fund", "Services"], ["pol", "Policies"], ["loan", "Loans"]];
  if (tab === "sum") {
    const inc = [["Homes", m.R], ["Shops", m.C], ["Industry", m.I], ["Offices", m.O], ["Visitors", m.visitors], ["Goods sold", m.sales], ["Power, water", Math.max(0, m.grid)], ["Export duty", m.duty], ["Data centres", m.data], ["Tolls, parking", m.fees]].filter((a) => a[1] > 0.5), out = [["City works", m.trade], ["Bought goods", m.buy], ["Bought power", Math.min(0, m.grid)], ["Roads", m.roads], ...CATS.filter((c) => m[c.k] && c.k !== "roads" && c.k !== "trade").map((c) => [c.n, m[c.k]]), ["City staff", m.staff], ["Policies", m.policy], ["Loan payments", m.loans]].filter((a) => a[1] < -0.5).sort((a, c) => a[1] - c[1]), mx = Math.max(1, ...inc.map((a) => a[1]), ...out.map((a) => -a[1]));
    const rows = (L, c) => L.map(([n, v]) => `<li><span>${n}</span><i style="--w:${Math.abs(v) / mx * 100}%;--c:${c}"></i><b>${money(Math.abs(v))}</b></li>`).join("") || "<li><span>Nothing yet</span></li>";
    b = `<p class="big ${m.net < 0 ? "neg" : "pos"}">${m.net < 0 ? "−" : "+"}${money(Math.abs(m.net)).replace("−", "")}<small> a month</small></p>${Math.abs(to.net - m.net) > Math.max(40, Math.abs(m.net) * 0.02) ? `<p class="why">Heading for ${to.net < 0 ? "−" : "+"}${money(Math.abs(to.net))} a month as your latest changes take hold.</p>` : ""}<h3>Coming in</h3><ul class="rows">${rows(inc, "#1b8f5a")}</ul><h3>Going out</h3><ul class="rows">${rows(out, "#d8402a")}</ul>${chart()}`;
  } else if (tab === "tax") b = "<p>9% is neutral. A change takes about three months to come in, and people need longer to get used to it. High taxes drive some people away, and others avoid paying.</p>" + [["R", "Homes"], ["C", "Shops"], ["I", "Industry"], ["O", "Offices"]].map(([k, n]) => slider("tax-" + k, n, C2.tax[k], 0, 20, "%", taxSub(k, m, to))).join("") + "<h3>Fees</h3>" + slider("fee-toll", "Highway toll", C2.deal.toll || 0, 0, 10, "", feeSub("toll")) + slider("fee-park", "City centre parking", C2.deal.park || 0, 0, 8, "", feeSub("park"));
  else if (tab === "fund") b = "<p>Cut funding to save money, or overspend to stretch coverage. Staff take about two months to hire or let go.</p>" + [["safety", "Police and fire"], ["health", "Health"], ["school", "Schools"], ["parks", "Parks"], ["transit", "Transit"], ["roads", "Road upkeep"]].map(([k, n]) => slider("fund-" + k, n, C2.fund[k], 50, 150, "%", fundSub(k, m, to))).join("");
  else if (tab === "pol") {
    const ok = C2.sandbox || [...C2.b.values()].some((x) => x.s === "cityhall");
    b = (ok ? "<p>Each policy costs a little for every resident, and takes a couple of months to work fully.</p>" : '<p class="al">Build a city hall to pass policies.</p>') + Object.entries(POLICIES).map(([k, p]) => `<label class="sw"><input type="checkbox" id="pol-${k}" data-i="pol-${k}" ${C2.pol[k] ? "checked" : ""} ${ok ? "" : "disabled"}><span><b>${p.n}</b><small>${p.t} ${money(C2.pop * p.per)} a month.</small></span></label>`).join("");
  } else {
    const gr = grade(), lend = C2.loans.filter((l) => !l.end), bonds = C2.loans.filter((l) => l.end);
    b = `<p>You can hold three loans at once.</p>` + LOANS.map((l, i) => `<div class="loan"><span><b>${money(l.sum)}</b><small>${money(l.pay)} a month for ${l.left} months</small></span><button class="btn" data-a="loan" data-v="${i}" ${lend.length >= 3 ? "disabled" : ""}>Borrow</button></div>`).join("") + `<h3>City bonds</h3><p>Credit rating <b>${gr[1]}</b>. You pay ${gr[2]}% interest a year, and the whole sum back after five years. Savings and a healthy budget lift the rating; debt lowers it.</p>` + BONDS.map((s) => `<div class="loan"><span><b>${money(s)}</b><small>${money(s * gr[2] / 1200)} a month, ${money(s)} after 5 years</small></span><button class="btn" data-a="bond" data-v="${s}" ${bonds.length >= 3 || C2.lvl < 3 && !C2.sandbox ? "disabled" : ""}>Issue</button></div>`).join("") + (C2.lvl < 3 && !C2.sandbox ? "<p>Bonds open up when the city becomes a village.</p>" : "") + (C2.loans.length ? "<h3>Outstanding</h3>" + C2.loans.map((l) => `<p>${money(l.pay)} a month, ${l.left} months left${l.end ? `, then ${money(l.end)}` : ""}</p>`).join("") : "");
  }
  open("budget", head("Budget", C2.sandbox ? "Sandbox: money is unlimited" : "Treasury " + money(C2.money)) + `<nav class="tabs">${T.map(([k, n]) => `<button data-a="tab" data-v="${k}" aria-pressed="${tab === k}">${n}</button>`).join("")}</nav><div class="body">${b}</div>`);
}

var taxSub = (k, m, to) => {
  const now = C2.eco.paid[k], off = Math.abs(now - C2.tax[k]) > 0.15;
  return `${money(m[k])} a month${off ? `, heading for ${money(to[k])}. Now at ${now.toFixed(1)}%` : ""}`;
};
var fundSub = (k, m, to) => money(Math.abs(m[k])) + " a month" + (Math.abs(C2.eco.fund[k] - C2.fund[k]) > 1.5 ? `, heading for ${money(Math.abs(to[k]))}` : "");
var feeSub = (k) => k === "toll" ? C2.deal.toll ? `§${C2.deal.toll} a car, ${money(C2.eco.flow.toll || 0)} a month. Fewer visitors, dearer deliveries.` : "Free. A toll earns money from everyone who drives in or out." : C2.deal.park ? `§${C2.deal.park} a visit, ${money(C2.eco.flow.parking || 0)} a month. Fewer cars, but shops lose some customers.` : "Free. Charging earns money and thins out traffic downtown.";
var ecoTab = "city";
function eco() {
  const n = C2.eco.offers.length, T = [["city", "How it is going"], ["market", "Market"], ["deals", "Contracts" + (n ? ` (${n})` : "")]];
  open("eco", head("Economy", LEVELS[C2.lvl - 1][1]) + `<nav class="tabs">${T.map(([k, t]) => `<button data-a="etab" data-v="${k}" aria-pressed="${ecoTab === k}">${t}</button>`).join("")}</nav><div class="body">${ecoTab === "city" ? cityTab() : ecoTab === "market" ? marketTab() : dealTab()}</div>`);
}

var slider = (id, n, v, a, z, u, sub) => `<label class="sl"><span>${n}<b id="v-${id}">${v}${u}</b></span><input type="range" id="${id}" data-i="${id}" min="${a}" max="${z}" value="${v}"><small id="m-${id}">${sub}</small></label>`;

function chart() {
  const H = C2.hist.slice(-60);
  if (H.length < 2) return "";
  const w = 300, h = 84, mk = (k, col, n, f2) => {
    const v = H.map((a) => a[k]), mn = Math.min(0, ...v), mx = Math.max(1, ...v), y = (q) => h - 4 - (q - mn) / (mx - mn) * (h - 10);
    const L = v.map((q, i) => `${i ? "L" : "M"}${(i / (v.length - 1) * w).toFixed(1)} ${y(q).toFixed(1)}`).join("");
    return `<figure><figcaption>${n}<b>${f2(v[v.length - 1])}</b></figcaption><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${L}L${w} ${h}L0 ${h}z" fill="${col}" opacity=".16"/><path d="${L}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></figure>`;
  };
  return `<h3>Last ${H.length} months</h3>` + mk(1, "#2b66c9", "Residents", fmt) + mk(2, "#1b8f5a", "Treasury", money) + mk(3, "#e8792c", "Happiness", (v) => v + "%");
}

function stats() {
  const u = C2.util, r = (n, a, z) => {
    const p = z ? a / z * 100 : a > 0 ? 100 : 0;
    return `<li><span>${n}</span><i style="--w:${clamp(p, 0, 100)}%;--c:${p > 98 ? "#d8402a" : p > 85 ? "#e8a72c" : "#2b66c9"}"></i><b>${fmt(a)} / ${fmt(z)}</b></li>`;
  };
  open("stats", head("City report", LEVELS[C2.lvl - 1][1]) + `<div class="body"><dl><dt>Residents</dt><dd>${fmt(C2.pop)}</dd><dt>Workers</dt><dd>${fmt(C2.workers)}</dd><dt>Jobs</dt><dd>${fmt(C2.jobs)}</dd><dt>Unemployed</dt><dd>${fmt(Math.max(0, C2.workers - C2.employed))}</dd><dt>Education</dt><dd>${Math.round(C2.edu * 100)}%</dd><dt>Traffic flow</dt><dd>${C2.flow}%</dd><dt>Visitors a month</dt><dd>${fmt(C2.tour)}</dd><dt>Buildings</dt><dd>${fmt(C2.b.size)}</dd></dl><h3>Demand against supply</h3><ul class="rows">${r("Power, MW", u.pw[0], u.pw[1])}${r("Water, kL", u.wa[0], u.wa[1])}${r("Sewage, kL", u.se[0], u.se[1])}${r("Garbage, t", u.tr[0], u.tr[1])}</ul>${chart()}</div>`);
}

function views() {
  open("views", head("Info views") + `<div class="body"><div class="vg"><button data-a="viewset" data-v="" aria-pressed="${!G3.view}">Normal</button>${Object.entries(VIEWS).map(([k, v]) => `<button data-a="viewset" data-v="${k}" aria-pressed="${G3.view === k}">${v[0]}</button>`).join("")}</div></div>`);
}

function viewState() {
  document.querySelectorAll(".vg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === G3.view));
  $2("#b-view").setAttribute("aria-pressed", !!G3.view);
  legend();
}

function legend() {
  const k = G3.autoView || G3.view, e = $2("#legend");
  e.hidden = !k;
  if (!k) return;
  const v = VIEWS[k], r = RAMP[v[1]];
  if (k === "under") {
    const O = (n, c) => `<span><u style="background:${c}"></u>${n}</span>`, c = (a) => `rgb(${a.map((v) => Math.round(v * 225))})`;
    e.innerHTML = `<b>${v[0]}</b><div class="ol">${O("Oil field", `rgb(${r[2]})`)}${O("Oil pipeline", c(HUE[6]))}</div>`;
    return;
  }
  if (k === "ore") {
    e.innerHTML = `<b>${v[0]}</b><div class="ol">${["Stone", "Coal", "Iron", "Rare metals"].map((n, i) => `<span><u style="background:rgb(${r[i]})"></u>${n}</span>`).join("")}</div>`;
    return;
  }
  e.innerHTML = `<b>${v[0]}</b><span>${v[2]}</span><i style="background:linear-gradient(90deg,${r.map((c) => `rgb(${c})`).join()})"></i><span>${v[3]}</span>`;
}

async function menu() {
  open("menu", head("Menu", esc(C2.name)) + `<div class="body"><label class="tf">City name<input id="cname" data-i="name" maxlength="28" value="${esc(C2.name)}"></label><h3>Saved cities</h3><div id="slots"><p>Looking for saves…</p></div><div class="two"><button class="btn" data-a="export">Export file</button><label class="btn">Import file<input type="file" id="imp" data-i="import" accept=".json,application/json" hidden></label></div><h3>Graphics</h3><div class="vg" id="qual">${qbtn()}</div><label class="sw"><input type="checkbox" id="o-smooth" data-i="smooth" ${smooth.on ? "checked" : ""}><span><b>Keep it smooth</b><small>Draws the city a little less sharply when the frame rate drops.</small></span></label><label class="sw"><input type="checkbox" id="o-tilt" data-i="tilt" ${R.tilt ? "checked" : ""}><span><b>Miniature look</b><small>Soft focus at the edges, like a scale model.</small></span></label><label class="sw"><input type="checkbox" id="o-perf" data-i="perf" ${perfOn() ? "checked" : ""}><span><b>Show performance</b><small>Frame rate and triangle count, with a report to copy.</small></span></label><h3>Time of day</h3><div class="vg">${[["cycle", "Moves"], ["9.5", "Morning"], ["13", "Noon"], ["18.1", "Sunset"], ["21.5", "Night"]].map(([k, n]) => `<button data-a="tod" data-v="${k}" aria-pressed="${R.dayMode === k}">${n}</button>`).join("")}</div><label class="sw"><input type="checkbox" id="o-wea" data-i="weather" ${G3.weather ? "checked" : ""}><span><b>Weather and seasons</b><small>Rain, cloud and winter snow.</small></span></label><label class="sw"><input type="checkbox" id="o-dis" data-i="disasters" ${C2.disasters ? "checked" : ""}><span><b>Random disasters</b><small>Rare, once the city passes 2,500 residents.</small></span></label><label class="sw"><input type="checkbox" id="o-mus" data-i="music" ${snd.music ? "checked" : ""}><span><b>Music</b><small>Plays when sound is on.</small></span></label><h3>Controls</h3><dl class="keys"><dt>Move</dt><dd>Drag, WASD or arrows</dd><dt>Turn and tilt</dt><dd>Right-drag, Q and E</dd><dt>Zoom</dt><dd>Wheel or pinch</dd><dt>Pause, speed</dt><dd>Space, 1 2 3</dd><dt>Bulldoze</dt><dd>B</dd><dt>Turn a building</dt><dd>R</dd><dt>Raise or lower a road</dt><dd>Page Up, Page Down</dd><dt>Snap roads to the grid</dt><dd>G, or hold Shift to place freely</dd><dt>Hide the interface</dt><dd>H</dd><dt>Show performance</dt><dd>P</dd></dl><h3>Street mode</h3><dl class="keys"><dt>Drive or walk</dt><dd>WASD or arrows</dd><dt>Look around</dt><dd>Mouse</dd><dt>Get in or out</dt><dd>E</dd><dt>Change view</dt><dd>V</dd><dt>Handbrake or jump</dt><dd>Space</dd><dt>Run</dt><dd>Shift</dd><dt>Back to planning</dt><dd>M</dd></dl><div class="two"><button class="btn red" data-a="totitle">Leave city</button><claude-share></claude-share></div></div>`);
  slots("#slots", true);
}

var qbtn = () => ["low", "medium", "high", "ultra"].map((q) => `<button data-a="qual" data-v="${q}" aria-pressed="${R.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join("");

var found = {};

async function slots(sel2, canSave) {
  found = await list();
  const e = $2(sel2);
  if (!e) return;
  const ago = (t) => {
    const m = (Date.now() - t) / 6e4;
    return m < 2 ? "just now" : m < 60 ? Math.round(m) + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago";
  };
  const L = SLOTS.filter((k) => canSave || found[k]);
  e.innerHTML = L.map((k) => {
    const s = found[k];
    return `<div class="slot"><span><b>${s ? esc(s.name) : k === "auto" ? "Autosave" : "Empty slot " + esc(k)}</b><small>${s ? `${fmt(+s.pop || 0)} residents, ${k === "auto" ? "autosaved" : "saved"} ${ago(+s.at || 0)}` : k === "auto" ? "Saves itself as you play" : ""}</small></span>${canSave && k !== "auto" ? `<button class="btn" data-a="save" data-v="${k}">Save</button>` : ""}${s ? `<button class="btn" data-a="load" data-v="${k}">Load</button>` : ""}</div>`;
  }).join("") || "<p>No saved cities yet.</p>";
  return found;
}

function levelUp(n, L) {
  // online, a big card would get in the way of the race: a note will do
  if (MPH.on) {
    toast(`${C2.name} is now a ${L[1].toLowerCase()}${L[2] && !C2.sandbox ? `. Grant: ${money(L[2])}` : ""}.`, "", "lvl");
    return;
  }
  const un = [...ZONES.slice(1).filter((z) => z.lvl === n).map((z) => z.name), ...ROADS.slice(1).filter((r) => r.lvl === n).map((r) => r.name), ...Object.values(S).filter((s) => s.lvl === n).map((s) => s.n)];
  const m = $2("#modal");
  m.innerHTML = `<div class="limit"><h2>${esc(C2.name)}</h2><p>${esc(L[1])}</p><p class="pop">Pop. ${fmt(C2.pop)}</p></div><div class="after">${L[2] && !C2.sandbox ? `<p>Grant received: <b>${money(L[2])}</b></p>` : ""}${un.length ? `<p>Now available: ${un.join(", ")}.</p>` : ""}<button class="btn go" data-a="modal">Carry on</button></div>`;
  m.hidden = false;
  clearTimeout(levelUp.t);
  levelUp.t = setTimeout(() => m.hidden = true, 14e3);
}

function toast(t, tone2 = "", key2, b) {
  const box = $2("#toasts");
  if (key2) box.querySelector(`[data-key="${key2}"]`)?.remove();
  const e = document.createElement("div");
  e.className = "toast " + tone2;
  e.dataset.key = key2 || "";
  e.textContent = t;
  if (b) {
    const g = document.createElement("button");
    g.textContent = "Go there";
    g.onclick = () => {
      R.c.tx = b.x + b.w / 2 - HALF;
      R.c.tz = b.y + b.d / 2 - HALF;
      R.c.tdist = 16;
    };
    e.append(g);
  }
  box.append(e);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => e.remove(), tone2 === "bad" ? 9e3 : 5500);
}

function goal(g, p) {
  const e = $2("#goal");
  if (!g) {
    e.hidden = true;
    return;
  }
  e.hidden = false;
  tx2("#g-t", g[0]);
  tx2("#g-r", g[2] && !C2.sandbox ? "Grant " + money(g[2]) : "");
  $2("#g-b").style.width = p * 100 + "%";
  e.dataset.v = g[3];
}

function photo(on) {
  G3.photo = on;
  document.body.classList.toggle("photo", on);
  if (on) {
    closeAll();
    setTool(null);
    R.tiltWas = R.tilt;
  }
}

function act(a, v, el) {
  const s = play;
  if (a.startsWith("mp")) {
    s("tap");
    MPH.act?.(a, v, el);
    return;
  }
  if (!/^(speed|save|load|road|zone|svc)$/.test(a)) s("tap");
  if (a === "drive") drive2();
  else if (a === "st-out") leave();
  else if (a === "st-use") use();
  else if (a === "st-view") setView();
  else if (a === "st-horn") horn();
  else if (a === "perf-copy") copyPerf(el);
  else if (a === "cat") openCat(v);
  else if (a === "road") {
    if (locked2(el)) return;
    setTool({ k: "road", t: +v, up: G3.road.m === "up" });
  } else if (a === "rm") {
    if (v.startsWith("ring")) G3.road.big = v === "ring1";
    roadSet("m", v.startsWith("ring") ? "ring" : v);
  } else if (a === "rl") roadSet("lv", G3.road.lv + +v);
  else if (a === "rg") roadSet("grid", !G3.road.grid);
  else if (a === "zone") {
    if (locked2(el)) return;
    setTool({ k: "zone", z: +v });
  } else if (a === "svc") {
    if (locked2(el)) return;
    setTool({ k: "place", s: v });
  } else if (a === "land") setTool({ k: "land", m: v });
  else if (a === "way") {
    if (!locked2(el)) setTool({ k: "road", t: 1, way: +v });
  } else if (a === "grid") {
    if (!locked2(el)) setTool({ k: "road", t: 1, line: +v });
  } else if (a === "line-cut") takeLine(+v);
  else if (a === "area") {
    setTool({ k: "area" });
    R.c.tdist = Math.max(R.c.tdist, 85);
    tip(`Next district costs ${money(areaPrice())}. You own ${C2.areas} and may own ${areasAllowed()} at this rank.`);
  } else if (a === "disaster") {
    closeTray();
    ev.disaster(v);
  } else if (a === "raze") {
    const on = G3.tool?.k === "raze";
    closeTray();
    closeSheets(true);
    setTool(on ? null : { k: "raze" });
  } else if (a === "raze-sel") {
    const b = getSel();
    if (b) {
      if (b.s) {
        grant(S[b.s].cost * 0.25);
      }
      removeB(b);
      s("raze");
    }
  } else if (a === "speed") {
    setSpeed(+v);
    s("tap");
  } else if (a === "view") toggle("views", views);
  else if (a === "viewset") {
    setView2(G3.view === v ? "" : v);
  } else if (a === "budget") toggle("budget", () => {
    tab = "sum";
    budget2();
  });
  else if (a === "stats") toggle("stats", stats);
  else if (a === "tab") {
    tab = v;
    $2("#sheet").dataset.k = "";
    budget2();
  } else if (a === "eco") toggle("eco", eco);
  else if (a === "etab") {
    ecoTab = v;
    $2("#sheet").dataset.k = "";
    eco();
  } else if (a === "hold") {
    C2.deal.hold[v] ? delete C2.deal.hold[v] : C2.deal.hold[v] = 1;
    eco();
  } else if (a === "line") {
    C2.deal[v] = C2.deal[v] === 0 ? 1 : 0;
    eco();
  } else if (a === "deal" || a === "nodeal") {
    if (answer(+v, a === "deal")) hook.cmd?.(["answer", +v, a === "deal"]);
    s(a === "deal" ? "coin" : "tap");
    eco();
  } else if (a === "bond") {
    bond(+v, grade()[2]);
    s("coin");
    budget2();
  } else if (a === "loan") {
    loan(+v);
    s("coin");
    budget2();
  } else if (a === "undo") doUndo();
  else if (a === "photo") photo(!G3.photo);
  else if (a === "menu") toggle("menu", menu);
  else if (a === "sound") {
    setOn(!snd.on);
    $2("#b-mute").innerHTML = ic2(snd.on ? "snd" : "mute");
    $2("#b-mute").setAttribute("aria-pressed", snd.on);
  } else if (a === "close") {
    if (sheet === "insp") select(null);
    sheet = null;
    $2("#sheet").hidden = true;
  } else if (a === "modal") {
    $2("#modal").hidden = true;
  } else if (a === "save") {
    C2.name = C2.name || "My city";
    el.disabled = true;
    el.textContent = "Saving";
    save(v).then((ok) => {
      toast(ok ? "City saved." : "Could not save here. Use Export file instead.", ok ? "good" : "bad", "save");
      slots("#slots", true);
    });
  } else if (a === "load") {
    const s = found[v];
    (async () => s.get())().then((d) => setTimeout(() => loadCity(d).catch(badSave), 20), () => toast("That save could not be read.", "bad", "save"));
  } else if (a === "export") exportFile();
  else if (a === "qual") {
    R.auto = false;
    setQuality(v);
    setScale(1);
    fresh();
    $2("#qual").innerHTML = qbtn();
  } else if (a === "tod") {
    R.dayMode = v;
    if (v !== "cycle") R.hour = +v;
    document.querySelectorAll("[data-a=tod]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v));
  } else if (a === "cbuild") confirmGhost();
  else if (a === "crot") rotateGhost();
  else if (a === "ccancel") setTool(null);
  else if (a === "goal") {
    const k = $2("#goal").dataset.v;
    if (k && cat !== k) openCat(k);
  } else if (a === "totitle") {
    if (MPH.on) MPH.leave?.();
    (MPH.on ? Promise.resolve() : save("auto")).then(() => {
      closeAll();
      showTitle();
    });
  } else if (a === "new") {
    $2("#t-main").hidden = true;
    $2("#t-new").hidden = false;
    openLand();
  } else if (a === "back") {
    $2("#t-main").hidden = false;
    $2("#t-new").hidden = $2("#t-load").hidden = true;
  } else if (a === "loadlist") {
    $2("#t-main").hidden = true;
    $2("#t-load").hidden = false;
    slots("#t-slots", false);
  } else if (a === "opt") {
    const g = el.dataset.g;
    if (g === "map" || g === "n") setLand(g, v);
    else opt[g] = v;
    document.querySelectorAll(`[data-g="${el.dataset.g}"]`).forEach((b) => b.setAttribute("aria-pressed", b === el));
  } else if (a === "surprise") surprise();
  else if (a === "start") {
    const n = $2("#nname").value.trim() || "New Brightwater";
    $2("#go").textContent = "Surveying the land…";
    setTimeout(() => {
      newCity({ ...opt, ...landChoice(), name: n }).catch((e) => e?.message === "replaced" || toast("The city could not be started. Reload the page and try again.", "bad", "save")).then(() => $2("#go").textContent = "Found the city");
    }, 40);
  } else if (a === "cont") {
    const s0 = Object.entries(found).sort((x, y) => y[1].at - x[1].at)[0];
    if (s0) act("load", s0[0]);
  }
}

// the city on screen is left as it was, so go back to the title rather than to a half-loaded city
var badSave = (e) => {
  if (e?.message === "replaced") return;
  showTitle();
  toast("That save could not be read.", "bad", "save");
};
var opt = { start: "empty", mode: "normal" };
var locked2 = (el) => {
  if (el.classList.contains("lock")) {
    const l = +el.dataset.l;
    toast(!unlocked(l) ? `Unlocks when the city becomes a ${LEVELS[l - 1][1].toLowerCase()}, at ${fmt(LEVELS[l - 1][0])} residents.` : "You can only build one of these.", "warn", "lock");
    play("no");
    return true;
  }
  return false;
};
var toggle = (k, fn) => {
  if (sheet === k) {
    sheet = null;
    $2("#sheet").hidden = true;
    return;
  }
  if (innerWidth < 760) closeTray();
  if (getSel()) select(null);
  fn();
};

function input(k, e) {
  if (k.startsWith("mpi")) MPH.input?.(k, e);
  else if (k.startsWith("tax-")) {
    C2.tax[k[4]] = +e.value;
    tx2("#v-" + k, e.value + "%");
    tx2("#m-" + k, taxSub(k[4], monthly(), monthly(true)));
  } else if (k.startsWith("fund-")) {
    const q = k.slice(5);
    C2.fund[q] = +e.value;
    tx2("#v-" + k, e.value + "%");
    tx2("#m-" + k, fundSub(q, monthly(), monthly(true)));
  } else if (k.startsWith("fee-")) {
    const q = k.slice(4);
    C2.deal[q] = +e.value;
    tx2("#v-" + k, e.value);
    tx2("#m-" + k, feeSub(q));
  } else if (k === "buyP") C2.deal.buyP = e.checked ? 1 : 0;
  else if (k.startsWith("pol-")) C2.pol[k.slice(4)] = e.checked;
  else if (k === "name") C2.name = e.value.slice(0, 28);
  else if (k === "tilt") R.tilt = e.checked ? 1 : 0;
  else if (k === "weather") {
    G3.weather = e.checked;
  } else if (k === "disasters") C2.disasters = e.checked;
  else if (k === "smooth") smoothOn(e.checked);
  else if (k === "perf") showPerf(e.checked);
  else if (k === "music") snd.music = e.checked;
  else if (k.startsWith("g-")) setLand(k.slice(2), e.value);
  else if (k === "import") {
    const f2 = e.files[0];
    if (f2) f2.text().then((t) => {
      const s = JSON.parse(t);
      if (!s.c || !landName(s)) throw 0;
      return loadCity(s);
    }).catch(() => toast("That file is not a Brightwater city.", "bad", "save"));
  }
}

async function exportFile() {
  const t = JSON.stringify(pack()), n = (C2.name.replace(/[^\w -]/g, "") || "city") + ".json";
  try {
    const d = await window.claude?.use?.("downloads");
    if (d) {
      await d.save({ filename: n, data: t });
      return;
    }
  } catch {
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([t], { type: "application/json" }));
  a.download = n;
  a.click();
}

function showTitle() {
  document.body.dataset.s = "title";
  $2("#title").hidden = false;
  $2("#t-main").hidden = false;
  $2("#t-new").hidden = $2("#t-load").hidden = true;
  titleScene().catch(() => {
  });
  refreshSaves();
}

async function refreshSaves() {
  found = await list();
  const n = Object.keys(found).length;
  $2("#t-cont").hidden = $2("#t-loadb").hidden = !n;
  if (n) {
    const s = Object.values(found).sort((a, b) => b.at - a.at)[0];
    tx2("#t-cn", s.name);
  }
}

var curSheet = () => sheet;
export { curSheet, head, open as openSheet, roadBar, act, bname, build, closeAll, closeSheets, confirmBar, cost, enter2, goal, inspect, levelUp, moveCost, photo, refresh, refreshSaves, speed, tileInfo, toast, toolState, undoState, viewState, enter2 as enter, showTitle };
