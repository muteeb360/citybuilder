// Brightwater: town.js
// Lays out the ready-made towns (title screen and "a small town" start). Runs inside the worker.
import { AN, DX, DY, HALF, N, OY, hash2, idx, inMap } from "./util.js";
import { W, corner, nearWater, owned, refreshTiles } from "./world.js";
import { LEVELS, S } from "./catalog.js";
import { C2, fits, frontage, place, roadOk, setRoad } from "./city.js";
import { dayTick, fill } from "./sim.js";
import { fromTiles, settle } from "./net.js";
import { edits } from "./save.js";

function planTown(size) {
  const big = size > 1;
  if (big) {
    W.own.fill(1);
    C2.areas = AN * AN;
  }
  const cx = 48, cy = HALF, x0 = big ? 21 : 37, x1 = big ? 116 : 60, y0 = OY + (big ? 22 : 49), y1 = OY + (big ? 106 : 80), step3 = big ? 7 : 6;
  W.ver.own++;
  const free = (x, y) => owned(x, y) && !W.hwy[idx(x, y)] && !roadOk(x, y, 1) && !W.water[idx(x, y)];
  const lay = (x, y, t) => {
    if (free(x, y) && W.road[idx(x, y)] < t) setRoad(x, y, t);
  };
  const col = [], row = [];
  for (let x = cx; x >= x0; x -= step3) col.push(x);
  for (let x = cx + step3; x <= x1; x += step3) col.push(x);
  for (let y = cy; y >= y0; y -= step3) row.push(y);
  for (let y = cy + step3; y <= y1; y += step3) row.push(y);
  const main = big ? [cy, cy - step3 * 3, cy + step3 * 3] : [cy], mainX = big ? [cx, cx + step3 * 3, cx - step3 * 2, cx + step3 * 7] : [cx];
  const bridge = (x, y, t) => {
    if (owned(x, y) && !W.hwy[idx(x, y)]) setRoad(x, y, t);
  };
  const xs = [Math.min(...col), Math.max(...col)], ys = [Math.min(...row), Math.max(...row)];
  for (const y of row) for (let x = xs[0]; x <= xs[1]; x++) {
    const m = main.includes(y);
    if (m && big) {
      if (!roadOk(x, y, 2) || W.water[idx(x, y)]) {
        if (corner(x, y) > -2.2) bridge(x, y, 2);
      }
    } else lay(x, y, m ? 2 : 1);
  }
  for (const x of col) for (let y = ys[0]; y <= ys[1]; y++) lay(x, y, mainX.includes(x) ? 2 : 1);
  if (!big) for (let x = 41; x < 48; x++) lay(x, HALF, 2);
  trimRoads();
  const tiles = W.road.slice();
  W.road.fill(0);
  refreshTiles();
  fromTiles(tiles, W.hwy);
  settle((i, h) => {
    W.H[i] = h;
    edits.set(i, h);
  });
  refreshTiles();
  const P3 = (s, px2, py, rmax = 26) => {
    const py2 = py + OY;
    let best = null, bd = 1e9;
    const c = S[s];
    for (let y = Math.max(0, py2 - rmax); y < Math.min(N, py2 + rmax); y++) for (let x = Math.max(0, px2 - rmax); x < Math.min(N, px2 + rmax); x++) {
      const d = Math.hypot(x - px2, y - py2);
      if (d >= bd) continue;
      for (const r of c.w === c.d ? [0] : [0, 1]) {
        const w = r ? c.d : c.w, h = r ? c.w : c.d;
        if (fits(x, y, w, h)) continue;
        const k = frontage(x, y, w, h);
        if (k < 0 || c.w !== c.d && k % 2 !== r) continue;
        if (c.shore && !nearWater(x, y, w, h)) continue;
        bd = d;
        best = [x, y, k];
      }
    }
    if (best) {
      place(s, ...best, true);
    }
  };
  if (big) {
    [["spire", 62, 58], ["wheel", 70, 80], ["stadium", 36, 88], ["cityhall", 50, 60], ["museum", 60, 74], ["university", 34, 42], ["hospital", 44, 74], ["garden", 56, 50], ["policehq", 55, 68], ["firehq", 40, 58], ["high", 60, 90], ["high", 40, 34], ["park2", 52, 78], ["park2", 66, 64], ["park2", 38, 70], ["sports", 30, 58], ["school", 34, 80], ["school", 56, 36], ["school", 100, 66], ["clinic", 98, 54], ["fire", 100, 74], ["police", 96, 62], ["park2", 96, 70], ["metro", 49, 66], ["metro", 63, 66], ["metro", 49, 46], ["bus", 46, 84], ["plaza", 54, 62], ["plaza", 58, 66], ["plaza", 47, 57], ["park1", 60, 60], ["park1", 44, 66], ["park1", 70, 70], ["nuclear", 20, 100, 40], ["pump", 74, 94], ["pump", 74, 34], ["pump", 74, 50], ["pump", 74, 60], ["sewage", 24, 92], ["sewage", 27, 98], ["sewage", 22, 84], ["recycle", 26, 70], ["recycle", 24, 76], ["incinerator", 22, 62], ["wind", 90, 22], ["wind", 94, 24], ["wind", 98, 22], ["wind", 102, 25], ["solar", 106, 90]].forEach((a) => P3(...a));
  } else [["coal", 37, 50], ["watertower", 60, 50], ["watertower", 59, 79], ["watertower", 37, 79], ["watertower", 60, 66], ["watertower", 37, 70], ["wind", 60, 56], ["wind", 60, 72], ["wind", 37, 58], ["sewage", 38, 78], ["landfill", 42, 50], ["fire", 50, 67], ["police", 46, 67], ["clinic", 52, 58], ["school", 46, 73], ["park2", 50, 60], ["park1", 55, 69], ["play", 43, 73], ["plaza", 49, 63]].forEach((a) => P3(...a));
  const dist2 = (x, y) => Math.min(Math.hypot(x - 54, y - 63 - OY), big ? Math.hypot(x - 98, y - HALF) * 1.7 + 6 : 99);
  for (let y = y0 - 3; y <= y1 + 3; y++) for (let x = x0 - 3; x <= x1 + 3; x++) {
    if (!owned(x, y)) continue;
    const i = idx(x, y);
    if (W.road[i] || W.bid[i] || W.water[i] || !W.build[i]) continue;
    let z;
    const d = dist2(x, y), n = hash2(Math.floor((x - cx + 70) / step3), Math.floor((y - cy + 70) / step3), 4);
    if (big) z = x < 31 && y > 52 ? 5 : d < 11 ? n < 0.5 ? 6 : 4 : d < 19 ? n < 0.3 ? 4 : n < 0.5 ? 6 : 2 : d < 29 ? n < 0.16 ? 3 : 2 : n < 0.12 ? 3 : 1;
    else z = y < 55 + OY ? 5 : y < 61 + OY ? n < 0.75 ? 3 : 0 : n < 0.14 && d < 14 ? 3 : 1;
    W.zone[i] = z;
  }
  W.ver.zone++;
  W.ver.tree++;
  const skyline = (b) => {
    const d = dist2(b.x + b.w / 2, b.y + b.d / 2);
    return big ? 5.6 - d / 8.5 + (b.seed - 0.5) * 2.2 : 1.2 + b.seed;
  };
  fill(skyline, big ? 0.9 : 0.7);
  for (let i = 0; i < N * N; i++) if (W.zone[i] && !W.bid[i] && big && hash2(i, 5) < 0.6) W.tree[i] = 1;
  C2.fast = true;
  for (let i = 0; i < (big ? 14 : 12); i++) dayTick();
  if (!big) {
    C2.lvl = 1;
    while (C2.lvl < LEVELS.length && C2.pop >= LEVELS[C2.lvl][0]) C2.lvl++;
    C2.day = 0;
    C2.month = {};
    C2.money = C2.hard < 1 ? 9e4 : 55e3;
  }
  C2.fast = false;
  W.ver.tree++;
}

function trimRoads() {
  const seen3 = new Uint8Array(N * N), st = [idx(40, HALF)];
  seen3[st[0]] = 1;
  while (st.length) {
    const c = st.pop(), x = c % N, y = c / N | 0;
    for (let k = 0; k < 4; k++) {
      const a = x + DX[k], b = y + DY[k];
      if (inMap(a, b)) {
        const j = idx(a, b);
        if (W.road[j] && !seen3[j]) {
          seen3[j] = 1;
          st.push(j);
        }
      }
    }
  }
  for (let i = 0; i < N * N; i++) if (W.road[i] && !seen3[i] && !W.hwy[i]) W.road[i] = 0;
  for (let q = 0; q < 8; q++) for (let i = 0; i < N * N; i++) {
    if (!W.road[i] || W.hwy[i]) continue;
    const x = i % N, y = i / N | 0;
    let n = 0;
    for (let k = 0; k < 4; k++) if (inMap(x + DX[k], y + DY[k]) && W.road[idx(x + DX[k], y + DY[k])]) n++;
    if (n < 2 && W.water[i]) W.road[i] = 0;
  }
  W.ver.road++;
}

export { planTown, trimRoads };
