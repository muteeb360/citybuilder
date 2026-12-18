// Brightwater: restore.js
// Reads a saved city (any save since the first release). Runs inside the worker.
import { setSize } from "./util.js";
import { SIZES } from "./land.js";
import { W, generate, refreshTiles } from "./world.js";
import { C2, dirty, newDeal, newEco, reset } from "./city.js";
import { S } from "./catalog.js";
import { rails } from "./rail.js";
import { settleIn } from "./econ.js";
import { prime } from "./sim.js";
import { KEYS2, edits, unrle } from "./save.js";
import { cover, fromTiles, list, refreshNet, levelLand, mend, settle, uncover, unpackNet } from "./net.js";

const raise = (i, h) => {
  W.H[i] = h;
  edits.set(i, h);
};

function unpack(s, add) {
  setSize(s.gen && SIZES[s.n] ? s.n : 128);
  generate(s.map, s.gen);
  reset();
  edits.clear();
  for (const k of KEYS2) if (s.c[k] !== void 0) C2[k] = s.c[k];
  // fields added to these since the city was saved; and a city from before there was an economy
  C2.eco = { ...newEco(), ...s.c.eco };
  C2.deal = { ...newDeal(), ...s.c.deal };
  if (!s.c.eco) settleIn(true);
  unrle(s.zone, W.zone);
  if (s.gen) {
    // only what differs from the trees the map started with
    const d = new Uint8Array(W.tree.length);
    unrle(s.tree, d);
    for (let i = 0; i < d.length; i++) if (d[i]) W.tree[i] = d[i] - 1;
  } else unrle(s.tree, W.tree);
  if (s.burnt) unrle(s.burnt, W.burnt);
  W.own.set(s.own);
  for (let i = 0; i < s.h.length; i += 2) {
    W.H[s.h[i]] = s.h[i + 1];
    edits.set(s.h[i], s.h[i + 1]);
  }
  W.road.fill(0);
  refreshTiles();
  if (s.net) {
    unpackNet(s.net);
    if (!s.net.v) {
      // from the first day of curved roads: put right merges and corners, keeping clear of buildings
      const B = (s.b ? s.b.split(";") : []).map((q) => q.split(",").map(Number)).map((q) => [q[2] + q[12] / 2, q[3] + q[13] / 2, Math.hypot(q[12], q[13]) / 2]);
      const F = mend((x, y, r) => !B.some((b) => Math.hypot(b[0] - x, b[1] - y) < r + b[2]));
      levelLand(list.filter((q) => F.has(q.id)), raise);
    }
    refreshNet();
    uncover([...list, ...rails], raise); // cities saved by the first version with curved roads
  } else oldRoads(s);
  refreshTiles();
  for (const k in W.ver) W.ver[k]++;
  if (s.b) for (const r of s.b.split(";")) {
    const p = r.split(","), q = p.map(Number), svc = isNaN(q[1]);
    if (svc && !S[p[1]]) continue; // a kind of building since taken out of the game
    const free = q[14] === 1 || q[2] % 1 !== 0 || q[3] % 1 !== 0, odd = !free && q[4] % 2;
    add({ id: q[0], ...svc ? { s: p[1] } : { z: q[1] }, x: q[2], y: q[3], rot: q[4], lv: q[5], v: q[6], pop: q[7], job: q[8], hap: q[9], ab: q[10], bt: q[11], w: q[12], d: q[13], o: free ? 1 : 0, fw: odd ? q[13] : q[12], fd: odd ? q[12] : q[13] });
  }
  // ground that has sunk to the roof of a tunnel (after the buildings, which keep theirs)
  if (s.net && cover([...list, ...rails], raise)) refreshTiles();
  dirty.net = dirty.cov = dirty.lots = true;
  prime();
}

// Cities saved before roads could curve hold a map of road tiles. Their roads become a network in the same
// places, and the ground along them is levelled to match.
function oldRoads(s) {
  const road = new Uint8Array(W.road.length);
  unrle(s.road, road);
  // a city with curved roads that an older version of the game has saved again
  for (let i = 0; i < road.length; i++) if (road[i] > 3) road[i] = 1;
  fromTiles(road, W.hwy);
  settle(raise);
}

export { unpack };
