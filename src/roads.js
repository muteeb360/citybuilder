// Brightwater: roads.js
import { DX, DY, HALF, N, hash2, idx, wx, wz } from "./util.js";
import { W, corner, roadCorner } from "./world.js";
import { ROADS, bits, mask } from "./roadinfo.js";
import { BS, Picked, SHADOW, V, blockAt, blocks } from "./blocks.js";

var CELL = 256;
var COLS = 8;
var ROWS = 6;

function roadTexture() {
  const c = document.createElement("canvas");
  c.width = CELL * COLS;
  c.height = CELL * ROWS;
  const g = c.getContext("2d");
  for (let t = 1; t <= 3; t++) for (let m = 0; m < 16; m++) {
    const cell = (t - 1) * 16 + m, ox = cell % COLS * CELL, oy = (cell / COLS | 0) * CELL, S2 = CELL, hw = ROADS[t].hw;
    g.save();
    g.beginPath();
    g.rect(ox, oy, S2, S2);
    g.clip();
    g.translate(ox + S2 / 2, oy + S2 / 2);
    g.fillStyle = t === 3 ? "#5a5c5d" : "#525454";
    g.fillRect(-S2 / 2, -S2 / 2, S2, S2);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.035)`;
      g.fillRect(hash2(i, m, t) * S2 - S2 / 2, hash2(i, m, t + 9) * S2 - S2 / 2, 3, 3);
    }
    const n = bits(m), W1 = "#dcdcd4", Y1 = "#d8b24a", u = S2;
    const line2 = (x0, y0, x1, y1, w, col, dash) => {
      g.strokeStyle = col;
      g.lineWidth = w * u;
      g.setLineDash(dash ? dash.map((d) => d * u) : []);
      g.beginPath();
      g.moveTo(x0 * u, y0 * u);
      g.lineTo(x1 * u, y1 * u);
      g.stroke();
    };
    const arc = (cx, cy, r, a0, w, col, dash) => {
      g.strokeStyle = col;
      g.lineWidth = w * u;
      g.setLineDash(dash ? dash.map((d) => d * u) : []);
      g.beginPath();
      g.arc(cx * u, cy * u, r * u, a0, a0 + Math.PI / 2);
      g.stroke();
    };
    const straight = (len0) => {
      if (t === 1) line2(0, len0, 0, 0.5, 0.016, W1, [0.125, 0.125]);
      else if (t === 2) {
        for (const s of [-1, 1]) {
          line2(s * 0.055, len0, s * 0.055, 0.5, 0.012, Y1);
          line2(s * 0.215, len0, s * 0.215, 0.5, 0.012, W1, [0.125, 0.125]);
        }
        g.fillStyle = "#55702f";
        if (len0 < 0.2) g.fillRect(-0.045 * u, len0 * u, 0.09 * u, (0.5 - len0) * u);
      } else {
        for (const s of [-1, 1]) {
          line2(s * 0.03, len0, s * 0.03, 0.5, 0.014, Y1);
          line2(s * 0.4, len0, s * 0.4, 0.5, 0.014, W1);
          line2(s * 0.16, len0, s * 0.16, 0.5, 0.011, W1, [0.125, 0.125]);
          line2(s * 0.28, len0, s * 0.28, 0.5, 0.011, W1, [0.125, 0.125]);
        }
      }
    };
    const st = m === 5 || m === 10, co = n === 2 && !st;
    if (st) {
      for (const k of m === 5 ? [0, 2] : [1, 3]) {
        g.save();
        g.rotate(-k * Math.PI / 2);
        straight(0);
        g.restore();
      }
    } else if (co) {
      const k = [3, 6, 12, 9].indexOf(m), sx = [1, 1, -1, -1][k] * 0.5, sy = [1, -1, -1, 1][k] * 0.5, a0 = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][k];
      if (t === 1) arc(sx, sy, 0.5, a0, 0.016, W1, [0.1, 0.1]);
      else if (t === 2) {
        for (const s of [-1, 1]) {
          arc(sx, sy, 0.5 + s * 0.055, a0, 0.012, Y1);
          arc(sx, sy, 0.5 + s * 0.215, a0, 0.012, W1, [0.1, 0.1]);
        }
        arc(sx, sy, 0.5, a0, 0.09, "#55702f");
      } else for (const s of [-1, 1]) {
        arc(sx, sy, 0.5 + s * 0.03, a0, 0.014, Y1);
        arc(sx, sy, 0.5 + s * 0.4, a0, 0.014, W1);
        arc(sx, sy, 0.5 + s * 0.16, a0, 0.011, W1, [0.1, 0.1]);
        arc(sx, sy, 0.5 + s * 0.28, a0, 0.011, W1, [0.1, 0.1]);
      }
    } else for (let k = 0; k < 4; k++) if (m >> k & 1) {
      g.save();
      g.rotate(-k * Math.PI / 2);
      if (n === 1) straight(0);
      else if (t < 3) {
        for (let q = -hw + 0.04; q < hw - 0.03; q += 0.075) {
          g.fillStyle = "#d2d2ca";
          g.fillRect(q * u, 0.405 * u, 0.042 * u, 0.07 * u);
        }
        line2(-hw + 0.02, 0.385, 0, 0.385, 0.016, W1);
      } else {
        line2(-0.4, 0.48, 0.4, 0.48, 0.014, W1, [0.04, 0.04]);
      }
      g.restore();
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function quad(hw, a, b, K0 = 5) {
  const e = 0.5, r = Math.min(0.5 - hw, 0.12), P3 = [], K = K0, curb = [];
  if (a && b) {
    curb.push([hw, e]);
    for (let i = 0; i <= K; i++) {
      const t = Math.PI - i / K * Math.PI / 2;
      curb.push([hw + r + Math.cos(t) * r, hw + r - Math.sin(t) * r]);
    }
    curb.push([e, hw]);
    P3.push(...curb, [e, e]);
  } else if (a) {
    curb.push([hw, e], [hw, 0]);
    P3.push(...curb, [e, 0], [e, e]);
  } else if (b) {
    curb.push([0, hw], [e, hw]);
    P3.push(...curb, [e, e], [0, e]);
  } else {
    const J = K > 1 ? K + 2 : 2;
    for (let i = 0; i <= J; i++) {
      const t = Math.PI / 2 - i / J * Math.PI / 2;
      curb.push([Math.cos(t) * hw, Math.sin(t) * hw]);
    }
    P3.push([0, e], ...curb, [e, 0], [e, e]);
  }
  const tri = THREE.ShapeUtils.triangulateShape(P3.map((p) => new THREE.Vector2(p[0], p[1])), []);
  return { P: P3, curb, tri };
}

var Q2 = [null, 1, 2, 3].map((_, t) => t ? [0, 1, 2, 3].map((k) => quad(ROADS[t].hw, k & 1, k >> 1)) : null);
var Q2far = [null, 1, 2, 3].map((_, t) => t ? [0, 1, 2, 3].map((k) => quad(ROADS[t].hw, k & 1, k >> 1, 1)) : null);
var CURB = 0.022;
// Roads are built block by block and kept, so an edit only rebuilds the blocks it touches. Each block has a
// near version (kerbs, railings) and a far one (flat pavements); all of them live in two shared buffers and
// only the triangles of visible blocks are listed for drawing.
var RoadLayer = class {
  constructor(scene, mat, walkMat) {
    const mk = (m, layer) => {
      const q = new THREE.Mesh(new THREE.BufferGeometry(), m);
      q.frustumCulled = false;
      q.layers.set(layer);
      q.receiveShadow = true;
      q.visible = false;
      scene.add(q);
      return q;
    };
    this.a = mk(mat, 0);
    this.b = mk(walkMat, 0);
    this.s = mk(walkMat, SHADOW);
    this.s.castShadow = true;
    this.pa = new Picked(this.a);
    this.pb = new Picked(this.b);
    this.ps = new Picked(this.s);
    this.lamps = [];
    this.signals = [];
    this.median = [];
    this.old = null;
    this.blk = blocks.map(() => null);
    this.gen = 0;
    this.dirt = true;
  }
  // redo: blocks whose ground height changed
  build(redo) {
    const all = !this.old, D = new Set(redo || []);
    this.old ||= new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      if (!all && this.old[i] === W.road[i]) continue;
      this.old[i] = W.road[i];
      for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) D.add(blockAt(wx(x + u) + 0.5, wz(y + v) + 0.5).id);
    }
    if (all) for (const b of blocks) D.add(b.id);
    if (!D.size) return false;
    for (const id of D) {
      const b = blocks[id], o = { ap: [], an: [], au: [], bp: [], bn: [], bc: [], cp: [], cn: [], cc: [], lamps: [], sig: [], med: [], bridge: false }, X0 = b.x0 + HALF, Y0 = b.z0 + HALF;
      for (let y = Math.max(0, Y0); y < Math.min(N, Y0 + BS); y++) for (let x = y === 64 ? Math.max(-56, X0) : Math.max(0, X0); x < Math.min(N, X0 + BS); x++) {
        this.tile(x, y, o, false);
        this.tile(x, y, o, true);
      }
      for (const k of ["ap", "an", "au", "bp", "bn", "bc", "cp", "cn", "cc"]) o[k] = new Float32Array(o[k]);
      this.blk[id] = o.ap.length ? o : null;
    }
    this.lamps = [];
    this.signals = [];
    this.median = [];
    let na = 0, nb = 0;
    for (const o of this.blk) if (o) {
      o.a0 = na / 3;
      na += o.ap.length;
      o.b0 = nb / 3;
      nb += o.bp.length;
      o.c0 = nb / 3;
      nb += o.cp.length;
      for (const l of o.lamps) this.lamps.push(l);
      for (const l of o.sig) this.signals.push(l);
      for (const l of o.med) this.median.push(l);
    }
    const fill = (n, keys, size) => {
      const r = new Float32Array(n / 3 * size);
      let at2 = 0;
      for (const o of this.blk) if (o) for (const k of keys) {
        r.set(o[k], at2);
        at2 += o[k].length;
      }
      return new THREE.BufferAttribute(r, size);
    };
    const set = (P, at2) => {
      const g = new THREE.BufferGeometry();
      for (const k in at2) g.setAttribute(k, at2[k]);
      P.mesh.geometry.dispose();
      P.mesh.geometry = g;
      P.key = "";
    };
    set(this.pa, { position: fill(na, ["ap"], 3), normal: fill(na, ["an"], 3), uv: fill(na, ["au"], 2) });
    const walk = { position: fill(nb, ["bp", "cp"], 3), normal: fill(nb, ["bn", "cn"], 3), color: fill(nb, ["bc", "cc"], 3) };
    set(this.pb, walk);
    set(this.ps, walk);
    this.gen++;
    this.dirt = true;
    return true;
  }
  gather() {
    this.dirt = false;
    const A2 = [], B = [], S2 = [], near = V.q.l0 * 1.6;
    let ka = this.gen + ":", kb = ka, ks = ka;
    for (const b of blocks) {
      const o = this.blk[b.id];
      if (!o) continue;
      if (b.vis) {
        A2.push([o.a0, o.ap.length / 3]);
        ka += b.id + ",";
        const n = b.d < near;
        B.push(n ? [o.b0, o.bp.length / 3] : [o.c0, o.cp.length / 3]);
        kb += b.id + (n ? "n" : "f");
      }
      if (b.sh) {
        const n = b.d < V.q.sd;
        if (n || o.bridge) {
          S2.push(n ? [o.b0, o.bp.length / 3] : [o.c0, o.cp.length / 3]);
          ks += b.id + (n ? "n" : "f");
        }
      }
    }
    this.pa.set(A2, ka);
    this.pb.set(B, kb);
    this.ps.set(S2, ks);
  }
  tile(x, y, o, low) {
    const ap = low ? [] : o.ap, an = low ? [] : o.an, au = low ? [] : o.au, bp = low ? o.cp : o.bp, bn = low ? o.cn : o.bn, bc = low ? o.cc : o.bc, lamps = o.lamps, sig = o.sig, med = o.med, E = 3e-3;
    const i = idx(x, y), t = x < 0 ? 3 : W.road[i];
    if (!t) return;
    const m = x < 0 ? 10 : mask(x, y), h00 = roadCorner(x, y), h10 = roadCorner(x + 1, y), h01 = roadCorner(x, y + 1), h11 = roadCorner(x + 1, y + 1), X = wx(x), Z = wz(y), n = bits(m);
    const H = (u, v) => (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
    const cell = (t - 1) * 16 + m, u0 = (cell % COLS + E) / COLS, u1 = (cell % COLS + 1 - E) / COLS, v0 = 1 - ((cell / COLS | 0) + E) / ROWS, v1 = 1 - ((cell / COLS | 0) + 1 - E) / ROWS;
    const nx = (h00 + h01 - h10 - h11) / 2, nz = (h00 + h10 - h01 - h11) / 2, nl = Math.hypot(nx, 1, nz);
    for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
      ap.push(X + u, H(u, v), Z + v);
      an.push(nx / nl, 1 / nl, nz / nl);
      au.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
    }
    const bridge = Math.max(h00 - corner(x, y), h10 - corner(x + 1, y), h01 - corner(x, y + 1), h11 - corner(x + 1, y + 1)) > 0.12;
    const col = t === 3 ? [0.17, 0.17, 0.165] : bridge ? [0.25, 0.25, 0.24] : [0.2, 0.193, 0.178];
    const push2 = (p, nn, k = 1) => {
      bp.push(...p);
      bn.push(...nn);
      bc.push(col[0] * k, col[1] * k, col[2] * k);
    };
    for (let q = 0; q < 4; q++) {
      const su = q < 2 ? 1 : -1, sv = q === 0 || q === 3 ? 1 : -1, a = m >> (sv > 0 ? 0 : 2) & 1, b = m >> (su > 0 ? 1 : 3) & 1, g = (low ? Q2far : Q2)[t][a | b << 1], flip = su * sv < 0, ch = t === 3 ? 0.05 : CURB;
      const at2 = (p, up) => {
        const u = 0.5 + su * p[0], v = 0.5 + sv * p[1];
        return [X + u, H(u, v) + up, Z + v];
      };
      for (const f2 of g.tri) {
        const A2 = at2(g.P[f2[0]], ch), B = at2(g.P[f2[1]], ch), C3 = at2(g.P[f2[2]], ch);
        const up = (B[2] - A2[2]) * (C3[0] - A2[0]) - (B[0] - A2[0]) * (C3[2] - A2[2]) > 0;
        push2(A2, [0, 1, 0]);
        push2(up ? B : C3, [0, 1, 0]);
        push2(up ? C3 : B, [0, 1, 0]);
      }
      if (!low) for (let c = 0; c < g.curb.length - 1; c++) {
        const p = g.curb[c], r = g.curb[c + 1], A2 = at2(p, 0), B = at2(r, 0), C3 = at2(r, ch), D = at2(p, ch);
        let nn = [-(B[2] - A2[2]), 0, B[0] - A2[0]];
        const l = Math.hypot(...nn) || 1;
        nn = nn.map((k2) => k2 / l);
        const cx = X + 0.5 - A2[0], cz = Z + 0.5 - A2[2];
        let k = 1;
        const mid = at2([g.P.reduce((s, e) => s + e[0], 0) / g.P.length, g.P.reduce((s, e) => s + e[1], 0) / g.P.length], 0);
        if (nn[0] * (mid[0] - A2[0]) + nn[2] * (mid[2] - A2[2]) > 0) k = -1;
        const o = k > 0 ? [A2, B, C3, A2, C3, D] : [B, A2, D, B, D, C3];
        const w = [nn[0] * k, 0, nn[2] * k];
        const crs = (o[1][0] - o[0][0]) * 0;
        for (const z of fix(o, w)) push2(z, w, 1.25);
      }
    }
    if (bridge) {
      o.bridge = true;
      const T = 0.1;
      for (let k = 0; k < 4; k++) {
        if (m >> k & 1) continue;
        const e = [[[0, 1], [1, 1]], [[1, 1], [1, 0]], [[1, 0], [0, 0]], [[0, 0], [0, 1]]][k], nn = [DX[k], 0, DY[k]];
        for (const [lo, hi2, ins] of [[-T, CURB, 0], [0.08, 0.1, 0.02], [CURB, 0.1, 0.02]]) {
          const A2 = e[0], B = e[1], a = [X + A2[0] - nn[0] * ins, H(...A2), Z + A2[1] - nn[2] * ins], b = [X + B[0] - nn[0] * ins, H(...B), Z + B[1] - nn[2] * ins];
          if (low && lo !== -T) continue;
          if (lo === CURB) {
            for (let s = 0; s < 5; s++) {
              const f2 = s / 5 + 0.1, p = [a[0] + (b[0] - a[0]) * f2, a[1] + (b[1] - a[1]) * f2, a[2] + (b[2] - a[2]) * f2];
              boxTo(push2, p[0], p[1] + CURB, p[2], 0.012, 0.08, 0.012);
            }
          } else if (lo > 0) {
            boxTo(push2, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.085, (a[2] + b[2]) / 2, Math.abs(b[0] - a[0]) + 0.014, 0.014, Math.abs(b[2] - a[2]) + 0.014);
          } else for (const z of fix([[a[0], a[1] + lo, a[2]], [b[0], b[1] + lo, b[2]], [b[0], b[1] + hi2, b[2]], [a[0], a[1] + lo, a[2]], [b[0], b[1] + hi2, b[2]], [a[0], a[1] + hi2, a[2]]], nn)) push2(z, nn, 0.8);
        }
      }
      if ((x + y) % 2 === 0 || n > 2) boxTo(push2, X + 0.5, -2.6, Z + 0.5, m === 10 || m & 10 ? 0.16 : 0.7, 2.6 + h00 - 0.05, m === 10 || m & 10 ? 0.7 : 0.16);
    }
    if (low) return;
    const hw = ROADS[t].hw;
    if (t < 3 && (m === 5 || m === 10)) {
      const k = (x + y) % 2 ? 1 : -1;
      if ((x + y) % 3 !== 2 || t === 2) {
        const u = m === 5 ? 0.5 + k * (hw + 0.04) : 0.5, v = m === 5 ? 0.5 : 0.5 + k * (hw + 0.04);
        lamps.push([X + u, H(u, v) + CURB, Z + v, m === 5 ? k > 0 ? -Math.PI / 2 : Math.PI / 2 : k > 0 ? Math.PI : 0]);
      }
      if (t === 2 && !bridge) med.push([X + 0.5, H(0.5, 0.5), Z + 0.5, m === 5 ? 0 : 1]);
    } else if (t === 3 && (m === 5 || m === 10) && (x + y) % 3 === 0) {
      for (const k of [-1, 1]) {
        const u = m === 5 ? 0.5 + k * 0.47 : 0.5, v = m === 5 ? 0.5 : 0.5 + k * 0.47;
        lamps.push([X + u, H(u, v) + 0.04, Z + v, m === 5 ? k > 0 ? -Math.PI / 2 : Math.PI / 2 : k > 0 ? Math.PI : 0]);
      }
    } else if (t < 3 && n >= 3) {
      for (let k = 0; k < 4; k++) if (m >> k & 1) {
        const s = hw + 0.045, u = [0.5 - s, 0.5 + s, 0.5 + s, 0.5 - s][k], v = [0.5 + s, 0.5 + s, 0.5 - s, 0.5 - s][k];
        sig.push({ i, axis: k & 1, p: [X + u, H(u, v) + CURB, Z + v], r: k * Math.PI / 2 });
      }
    }
  }
};

function fix(o, n) {
  const [a, b, c] = o, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  return d >= 0 ? o : [o[0], o[2], o[1], o[3], o[5], o[4]];
}

function boxTo(push2, x, y, z, w, h, d) {
  const a = w / 2, b = d / 2;
  for (const [n, q] of [[[0, 0, 1], [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]]], [[0, 0, -1], [[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]]], [[1, 0, 0], [[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]]], [[-1, 0, 0], [[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]]], [[0, 1, 0], [[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]]]]) for (const i of [0, 1, 2, 0, 2, 3]) push2([x + q[i][0], y + q[i][1], z + q[i][2]], n);
}

export { CURB, ROADS, RoadLayer, mask, roadTexture };
