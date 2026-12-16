// Brightwater: roadinfo.js
// Road types and the neighbour mask. Used by the simulation worker too, so no three.js here.
import { DX, DY, idx, inMap } from "./util.js";
import { W } from "./world.js";

var ROADS = [
  null,
  { id: 1, name: "Street", cost: 40, up: 0.35, cap: 650, sp: 1.15, hw: 0.3, text: "Two lanes. Cheap, slow, gives access to buildings." },
  { id: 2, name: "Avenue", cost: 110, up: 0.9, cap: 1900, sp: 1.6, hw: 0.38, text: "Four lanes with a planted median. Carries three times the traffic." },
  { id: 3, name: "Highway", cost: 260, up: 1.8, cap: 5200, sp: 2.6, hw: 0.44, text: "Fastest route across town. Buildings cannot front onto it." }
];
var mask = (x, y) => {
  let m = 0;
  for (let k = 0; k < 4; k++) {
    const a = x + DX[k], b = y + DY[k];
    if (inMap(a, b) && W.road[idx(a, b)] || x === 0 && k === 3 && W.hwy[idx(x, y)]) m |= 1 << k;
  }
  return m;
};
var bits = (m) => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);

export { ROADS, bits, mask };
