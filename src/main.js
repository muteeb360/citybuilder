// Brightwater: main.js
import * as street_exports from "./street.js";
import { W } from "./world.js";
import { L, compare, connectSim, flush } from "./link.js";
import { firstQuality } from "./smooth.js";
import { initPerf } from "./perf.js";
import * as render_exports from "./render.js";
import * as net_exports from "./net.js";
import * as lay_exports from "./lay.js";
import * as rail_exports from "./rail.js";
import * as trains_exports from "./trains.js";
import * as traffic_exports from "./traffic.js";
import * as city_exports from "./city.js";
import { R, init } from "./render.js";
import * as sim_exports from "./city.js";
import { reset } from "./city.js";
import { S } from "./catalog.js";
import * as agents_exports from "./agents.js";
import * as game_exports from "./game.js";
import { G2, bindInput, loadCity, run, titleScene } from "./game.js";
import * as save_exports from "./save.js";
import * as nav_exports from "./nav.js";
import * as ships_exports from "./ships.js";
import { connect, pack } from "./save.js";
import * as ui_exports from "./ui.js";
import { build, refreshSaves } from "./ui.js";
import * as mp_exports from "./mp/client.js";
import "./mp/panel.js";

var { initAgents: initAgents2 } = agents_exports;
var say2 = (t) => {
  document.querySelector("#t-load0").textContent = t;
};
var wait = () => new Promise((r) => setTimeout(r, 16));

async function boot(data) {
  try {
    say2("Shaping the land…");
    await wait();
    reset();
    const sim = connectSim();
    const cv = document.querySelector("#view");
    const q = new URLSearchParams(location.search).get("q");
    const mob = matchMedia("(pointer:coarse)").matches;
    R.quality = q || firstQuality(mob);
    R.auto = !q;
    init(cv);
    initAgents2();
    build();
    bindInput(cv);
    say2("Raising the skyline…");
    await wait();
    await sim;
    if (data?.save) await loadCity(data.save).catch(() => titleScene());
    else await titleScene();
    window.__cat = S;
    window.__g = { Nav: nav_exports, Ships: ships_exports, Net: net_exports, Lay: lay_exports, Rail: rail_exports, Trains: trains_exports, Tr: traffic_exports, C: city_exports, Street: street_exports, X: render_exports, Ag: agents_exports, Game: game_exports, Sim: sim_exports, R, UI: ui_exports, W, Save: save_exports, L, compare, flush, MP: mp_exports, S };
    initPerf();
    if (location.search.includes("hold")) G2.hold = true;
    run();
    await wait();
    await wait();
    document.body.classList.add("ready");
    refreshSaves();
    connect().then((ok) => ok && refreshSaves());
    window.claude?.hot?.snapshot?.(() => G2.on ? { save: pack() } : {});
  } catch (e) {
    console.error(e);
    say2(/webgl/i.test(String(e)) ? "This browser has WebGL turned off, so the 3D city cannot draw. Try Chrome, Edge or Firefox with graphics acceleration on." : "The city could not start: " + e.message);
  }
}

if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data ?? {});
