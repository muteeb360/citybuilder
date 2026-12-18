// Brightwater: landui.js
// The land part of the New city screen: landscape, size, sliders and the little map.
import { LANDS, PRESET, SIZES, woods } from "./land.js";
import { MAPS, deposits, surface } from "./world.js";
import { R } from "./render.js";
import { clamp } from "./util.js";

const $ = (q) => document.querySelector(q), KEYS = Object.keys(PRESET), HUES = { stone: "#d8d4cc", coal: "#22262b", iron: "#b5532c", rare: "#8f5bd6" };
const pick = { map: "delta", n: 128, seed: 0, ...PRESET };
let timer = 0;

// the first three landscapes at the first size, untouched, are the same land as always
const plain = () => MAPS[pick.map] && pick.n === 128 && !pick.seed && KEYS.every((k) => pick[k] === PRESET[k]);
const gen = () => plain() ? null : { type: pick.map, seed: pick.seed || MAPS[pick.map]?.seed || 7, ...Object.fromEntries(KEYS.map((k) => [k, pick[k]])) };
export const landChoice = () => ({ map: pick.map, n: pick.n, gen: gen() });

export function setLand(k, v) {
  pick[k] = k === "map" ? v : +v;
  words();
  draw(k === "map" || k === "n" ? 0 : 40);
}

export function surprise() {
  pick.seed = 1 + (Math.random() * 99999 | 0);
  for (const k of KEYS) {
    pick[k] = Math.round((20 + Math.random() * 65) / 5) * 5;
    $("#g-" + k).value = pick[k];
  }
  const all = Object.keys(LANDS).filter((k) => k !== pick.map);
  const b = $(`[data-g=map][data-v=${all[Math.random() * all.length | 0]}]`);
  document.querySelectorAll("[data-g=map]").forEach((e) => e.setAttribute("aria-pressed", e === b));
  setLand("map", b.dataset.v);
}

export function openLand() {
  words();
  draw(0);
}

function words() {
  $("#map-t").textContent = LANDS[pick.map].text;
  const weak = R.quality === "low" || matchMedia("(pointer:coarse)").matches;
  $("#size-t").textContent = pick.n === 128 ? "Runs well on any computer." : pick.n === 256 ? "Room for several towns. " + (weak ? "Fine on this device until the city gets very big." : "A very big city needs a good computer.") : weak ? "This device may struggle once a city this size fills up. Large is the safer choice." : "Room for a whole region. A city that fills it needs a strong computer.";
}

function draw(ms) {
  clearTimeout(timer);
  timer = setTimeout(paint, ms);
}

function paint() {
  const cv = $("#lmap"), P = cv.width, c = cv.getContext("2d"), g = gen(), n = pick.n, at = surface(pick.map, g, n), m = 10 * n / 128, k = (n + 2 * m) / P, img = c.createImageData(P, P), row = new Float32Array(P + 1), old = new Float32Array(P + 1), dry = pick.map === "desert", w = g || { type: pick.map, seed: MAPS[pick.map].seed, forest: 50 };
  for (let j = 0; j < P; j++) {
    for (let i = 0; i <= P; i++) row[i] = at(i * k - m, j * k - m);
    for (let i = 0; i < P; i++) {
      const x = i * k - m, y = j * k - m, h = row[i], o = (j * P + i) * 4, inside = x > 0 && y > 0 && x < n && y < n;
      let r, q, b;
      if (h < 0) {
        const s = clamp(1 + h / 2, 0, 1);
        r = 24 + 60 * s;
        q = 100 + 60 * s;
        b = 138 + 40 * s;
      } else {
        const t = clamp((h - 2.2) / 8, 0, 1), f = inside && woods(w, x, y, h) > 0.45 ? 0.72 : 1, s = clamp(1 + ((h - row[i + 1]) + (h - (j ? old[i] : h))) * 0.42 / k, 0.5, 1.4);
        r = ((dry ? 208 : h < 0.16 ? 222 : 128) * (1 - t) + 168 * t) * f * s;
        q = ((dry ? 178 : h < 0.16 ? 208 : 172) * (1 - t) + 160 * t) * f * s;
        b = ((dry ? 126 : h < 0.16 ? 160 : 84) * (1 - t) + 150 * t) * f * s;
      }
      const d = inside ? 1 : 0.55;
      img.data[o] = r * d;
      img.data[o + 1] = q * d;
      img.data[o + 2] = b * d;
      img.data[o + 3] = 255;
    }
    old.set(row);
  }
  c.putImageData(img, 0, 0);
  const X = (x) => (x + m) / k;
  for (const d of deposits(pick.map, g, n)) {
    c.beginPath();
    c.arc(X(d.x), X(d.y), Math.max(2.6, d.r / k * 0.55), 0, 7);
    c.fillStyle = HUES[d.k];
    c.fill();
    c.strokeStyle = "#fff";
    c.lineWidth = 1.2;
    c.stroke();
  }
  // the highway, and the two districts a city starts with
  c.lineWidth = 3;
  c.strokeStyle = "#fff";
  c.beginPath();
  c.moveTo(0, X(n / 2 + 0.5));
  c.lineTo(X(41), X(n / 2 + 0.5));
  c.stroke();
  c.lineWidth = 2;
  c.setLineDash([6, 4]);
  c.strokeRect(X(32), X(n / 2 - 32), 32 / k, 64 / k);
  c.setLineDash([]);
  cv.setAttribute("aria-label", `Map of the land: ${LANDS[pick.map].name}, ${SIZES[n].toLowerCase()} size`);
}
