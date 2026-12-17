// Brightwater: restore.js
// Reads a saved city (any save since the first release). Runs inside the worker.
import { W, generate, refreshTiles } from "./world.js";
import { C2, dirty, reset } from "./city.js";
import { prime } from "./sim.js";
import { KEYS2, edits, unrle } from "./save.js";

function unpack(s, add) {
  generate(s.map);
  reset();
  edits.clear();
  for (const k of KEYS2) if (s.c[k] !== void 0) C2[k] = s.c[k];
  unrle(s.road, W.road);
  unrle(s.zone, W.zone);
  unrle(s.tree, W.tree);
  if (s.burnt) unrle(s.burnt, W.burnt);
  W.own.set(s.own);
  for (let i = 0; i < s.h.length; i += 2) {
    W.H[s.h[i]] = s.h[i + 1];
    edits.set(s.h[i], s.h[i + 1]);
  }
  refreshTiles();
  for (const k in W.ver) W.ver[k]++;
  if (s.b) for (const r of s.b.split(";")) {
    const p = r.split(","), q = p.map(Number), svc = isNaN(q[1]);
    const odd = q[4] % 2;
    add({ id: q[0], ...svc ? { s: p[1] } : { z: q[1] }, x: q[2], y: q[3], rot: q[4], lv: q[5], v: q[6], pop: q[7], job: q[8], hap: q[9], ab: q[10], bt: q[11], w: q[12], d: q[13], fw: odd ? q[13] : q[12], fd: odd ? q[12] : q[13] });
  }
  dirty.net = dirty.cov = dirty.lots = true;
  prime();
}

export { unpack };
