// Brightwater: perf.js
// The on-screen frame rate and triangle counter, with a report friends can copy and send.
import { R } from "./render.js";
import { C2 } from "./city.js";
import { L } from "./link.js";
import { P2 } from "./street.js";

const KEY = "brightwater.perf", times = [];
let box = null, on = false, t = 0, n = 0, tri = 0, top = 0, calls = 0, last = {};

const store = (v) => {
  try {
    if (v === undefined) return localStorage.getItem(KEY) === "1";
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
  }
  return false;
};
const M = (v) => v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : Math.round(v / 1e3) + "k";

export const perfOn = () => on;

export function showPerf(v, keep = true) {
  on = v;
  box ||= document.querySelector("#perf");
  box.hidden = !v;
  t = n = tri = top = calls = times.length = 0;
  if (keep) store(v);
  const c = document.querySelector("#o-perf");
  if (c) c.checked = v;
}

export const initPerf = () => showPerf(store(), false);

// once a frame, after drawing; dt is the true time since the last one, in seconds
export function perfFrame(dt) {
  if (!on) return;
  const i = R.r.info.render;
  n++;
  t += dt;
  tri += i.triangles;
  calls += i.calls;
  if (i.triangles > top) top = i.triangles;
  if (dt < 1) times.push(dt);
  if (times.length > 400) times.splice(0, times.length - 300);
  if (t < 0.5) return;
  const s = times.slice().sort((a, b) => b - a);
  last = { fps: n / t, low: 1 / (s[Math.floor(s.length * 0.01)] || t / n), tri: tri / n, top, calls: calls / n };
  t = n = tri = top = calls = 0;
  const c = R.r.domElement;
  box.querySelector("b").textContent = (last.fps < 10 ? last.fps.toFixed(1) : Math.round(last.fps)) + " fps";
  box.querySelector("p").textContent = [`${M(last.tri)} triangles`, `${M(last.top)} at most`, `${Math.round(last.calls)} draw calls`, `lowest ${Math.round(last.low)} fps`, `${R.quality[0].toUpperCase() + R.quality.slice(1)}, ${c.width}×${c.height}${R.scale < 1 ? ` (${Math.round(R.scale * 100)}%)` : ""}`, `city update ${L.tick.toFixed(1)} ms${L.mode === "worker" ? "" : " (on page)"}`].join("\n");
}

function gpu() {
  try {
    const g = R.r.getContext(), e = g.getExtension("WEBGL_debug_renderer_info");
    return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER);
  } catch {
    return "unknown";
  }
}

export async function copyPerf(btn) {
  const c = R.r.domElement, text = `Brightwater: ${Math.round(last.fps || 0)} fps (lowest ${Math.round(last.low || 0)}), ${M(last.tri || 0)} triangles (most ${M(last.top || 0)}), ${Math.round(last.calls || 0)} draw calls
${R.quality} graphics, ${c.width}x${c.height}${R.scale < 1 ? ` (${Math.round(R.scale * 100)}% resolution)` : ""}, ${P2.on ? P2.car ? "driving" : "walking" : "city view, zoom " + Math.round(R.c.dist)}
${C2.b.size} buildings, ${C2.pop} residents, city update ${L.tick.toFixed(1)} ms in ${L.mode}
Graphics card: ${gpu()}
${navigator.hardwareConcurrency || "?"} processor threads, ${navigator.deviceMemory || "?"} GB memory or more, ${/Firefox|Edg|Chrome|Safari/.exec(navigator.userAgent)?.[0].replace("Edg", "Edge") || "other"} browser`;
  const say = (s) => {
    btn.textContent = s;
    setTimeout(() => btn.textContent = "Copy report", 1800);
  };
  try {
    await navigator.clipboard.writeText(text);
    say("Copied");
  } catch {
    const a = document.createElement("textarea");
    a.value = text;
    document.body.append(a);
    a.select();
    say(document.execCommand("copy") ? "Copied" : "Could not copy");
    a.remove();
  }
}
