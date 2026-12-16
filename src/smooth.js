// Brightwater: smooth.js
// Keeps the game smooth on weak graphics chips. When the frame rate drops it lowers the resolution the 3D view
// is drawn at (menus and text stay sharp), and raises it again when there is room. If the player has not
// picked a graphics setting, it also steps that down when resolution alone is not enough.
import { R, setQuality, setScale } from "./render.js";

const KEY = "brightwater.smooth", FLOOR = 0.6, LOW = 45, AIM = 54;
const read = () => {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
};
export const smooth = { on: read(), told: "" };
let clock = 0, t = 0, n = 0, skip = 3, good = 0, bad = 0, cap = 1, capEnd = 0, raised = -99, before = 0, useless = 0, rest = 0, step = null;

export function smoothOn(v) {
  smooth.on = v;
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
  }
  fresh();
  setScale(1);
}

// forget what was learned: after a new graphics setting, a new city, or going in and out of street mode
export function fresh() {
  t = n = good = bad = before = useless = rest = 0;
  cap = 1;
  skip = 2;
}
export const onStep = (f) => step = f;

// real: seconds since the last frame. Judges once a second.
export function govern(real) {
  if (document.visibilityState !== "visible" || real > 1.5) {
    t = n = 0;
    return;
  }
  clock += real;
  t += real;
  n++;
  if (t < 1) return;
  const fps = n / t, s = R.scale;
  t = n = 0;
  if (skip > 0) {
    skip--;
    return;
  }
  if (before) { // the resolution was just lowered: did it help?
    useless = fps < before * 1.06 ? useless + 1 : 0;
    before = 0;
    if (useless > 1) { // no, something else is slow, so give the sharpness back
      useless = 0;
      rest = clock + 60;
      skip = 2;
      setScale(1);
      return;
    }
  }
  if (clock > capEnd) cap = 1;
  const can = smooth.on && clock > rest && s > FLOOR;
  if (fps < LOW && can) {
    if (clock - raised < 8) { // the last step up was too much: stay below it for a while
      cap = s - 0.05;
      capEnd = clock + 120;
    }
    before = fps;
    good = 0;
    skip = 1;
    setScale(Math.max(FLOOR, s * Math.max(0.75, Math.sqrt(fps / AIM))));
    return;
  }
  bad = fps < (smooth.on ? 38 : 26) && !can ? bad + 1 : 0;
  if (bad >= 4) {
    bad = 0;
    const q = ["ultra", "high", "medium", "low"], i = q.indexOf(R.quality);
    if (i < 3 && R.auto) {
      setQuality(q[i + 1]);
      setScale(1);
      fresh();
      step?.(R.quality, true);
    } else if (i < 3 && smooth.told !== R.quality) step?.(smooth.told = R.quality, false);
    return;
  }
  good = fps > 57 && s < cap - 0.01 ? good + 1 : 0;
  if (good >= 6) {
    good = 0;
    raised = clock;
    skip = 1;
    setScale(Math.min(cap, s + 0.1));
  }
}

// a sensible first setting: chips built into the processor start on Medium, or Low if they are old or tiny
export function firstQuality(mobile) {
  let g = "";
  try {
    const gl = document.createElement("canvas").getContext("webgl2"), e = gl.getExtension("WEBGL_debug_renderer_info");
    g = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
  }
  if (/swiftshader|llvmpipe|basic render|HD Graphics(?! \d{4}.*RTX)/i.test(g) && !/UHD|Iris|Xe/i.test(g)) return "low";
  if (mobile || /Intel(?!.*Arc\(TM\) [AB]\d)|Radeon\(TM\) Graphics|Vega \d+ Graphics|Mali|Adreno|PowerVR/i.test(g)) return "medium";
  return "high";
}
