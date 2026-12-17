// Brightwater: check.js
// Checksums of the city, to test that the page's copy and the worker's agree.
import { W } from "./world.js";
import { C2 } from "./city.js";
import { packNet } from "./net.js";

const hash = (a) => {
  let h = 7;
  for (let i = 0; i < a.length; i++) h = Math.imul(h, 31) + Math.round(a[i] * 1000) | 0;
  return h;
};

const text = (s) => hash([...s].map((c) => c.charCodeAt(0) / 1000));

export const sums = () => ({ road: hash(W.road), edge: hash(W.edge), over: hash(W.over), brim: hash(W.brim), net: text(JSON.stringify(packNet())), zone: hash(W.zone), bid: hash(W.bid), water: hash(W.water), H: hash(W.H), own: hash(W.own), burnt: hash(W.burnt), n: C2.b.size, money: Math.round(C2.money), day: C2.day, tax: JSON.stringify(C2.tax), loans: C2.loans.length, goal: C2.goal, areas: C2.areas, built: hash([...C2.b.values()].sort((a, b) => a.id - b.id).flatMap((b) => [b.id, b.x, b.y, b.w, b.d, b.lv, b.v, Math.round(b.rot * 100), b.o ? 1 : 0, b.ab ? 1 : 0, b.fire ? 1 : 0, b.z || 9])) });
