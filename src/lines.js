// Brightwater: lines.js
// Draws oil pipelines in the underground view. Page only.
import { HALF, clamp } from "./util.js";
import { W } from "./world.js";
import { R } from "./render.js";
import { C2 } from "./city.js";
import { LINES } from "./roadinfo.js";
import { land, net } from "./net.js";
import { joint, len } from "./grid.js";

export const HUE = { 1: [1, 0.78, 0.12], 2: [1, 0.9, 0.45], 3: [1, 0.48, 0.1], 4: [0.16, 0.62, 1], 5: [0.62, 0.46, 0.16], 6: [0.62, 0.34, 0.86] };
let under = null, mat = null, keyA = "", keyU = "", wait = 0;
const ground = (x, y) => Math.max(W.quay(x, y) ?? land(x, y), 0);

function drop(m) {
  if (!m) return null;
  R.scene.remove(m);
  if (R.noAO.includes(m)) R.noAO.splice(R.noAO.indexOf(m), 1);
  m.geometry.dispose();
  return null;
}

// The underground view: ribbons along each pipeline, a white dot where an end is joined and a red one where it is loose.
function below() {
  under = drop(under);
  mat ||= new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: "attribute vec3 hue; attribute vec3 run; varying vec3 c,r; void main(){c=hue;r=run;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 c,r; uniform float t; void main(){float a=1.-smoothstep(.7,1.,abs(r.y)); float p=r.z==0.?0.:smoothstep(.55,1.,sin((r.x-t*r.z)*2.4)); vec3 k=mix(c*.75,vec3(1.),p*.55)*(1.-.45*smoothstep(.35,.7,abs(r.y))); gl_FragColor=vec4(k*k,a*.95); \n#include <colorspace_fragment>\n}"
  });
  const P = [], H = [], Q = [], put = (x, y, h, c, a, b, s) => {
    P.push(x - HALF, h, y - HALF);
    H.push(...c);
    Q.push(a, b, s);
  };
  const ends = new Map();
  for (const l of net.li) for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) {
    const k = LINES[l.t].m + Math.round(x * 20) + "," + Math.round(y * 20);
    ends.set(k, (ends.get(k) || 0) + 1);
  }
  for (const l of net.li) {
    const T = LINES[l.t], L = len(l), tx = (l.x1 - l.x0) / L, ty = (l.y1 - l.y0) / L, n = Math.ceil(L), load = C2.grid?.[l.id] || 0, full = clamp(Math.abs(load) / T.cap, 0, 1), c = full > 0.97 ? [1, 0.2, 0.12] : HUE[l.t], w = 0.15 + 0.06 * Math.min(1, T.cap / 3000), v = load ? Math.sign(load) * (0.8 + full * 1.4) : 0;
    for (let i = 0; i < n; i++) {
      const q = [];
      for (const d of [L * i / n, L * (i + 1) / n]) for (const s of [-1, 1]) {
        const x = l.x0 + tx * d - ty * s * w, y = l.y0 + ty * d + tx * s * w;
        q.push([x, y, ground(x, y) + 0.08, c, d, s, v]);
      }
      for (const k of [0, 1, 2, 2, 1, 3]) put(...q[k]);
    }
    // a white dot where an end is joined to something, a red one where it is loose
    for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) {
      const j = joint(x, y, T.m), ok = j.b || j.s || ends.get(T.m + Math.round(x * 20) + "," + Math.round(y * 20)) > 1, h = ground(x, y) + 0.1;
      for (const [r, hue] of [[0.36, ok ? [1, 1, 1] : [1, 0.15, 0.1]], [0.2, c]]) for (let i = 0; i < 14; i++) {
        put(x, y, h, hue, 0, 0, 0);
        for (const e of [i, i + 1]) put(x + Math.cos(e / 14 * 6.2832) * r, y + Math.sin(e / 14 * 6.2832) * r, h, hue, 0, 0, 0);
      }
    }
  }
  if (!P.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("hue", new THREE.Float32BufferAttribute(H, 3));
  g.setAttribute("run", new THREE.Float32BufferAttribute(Q, 3));
  under = new THREE.Mesh(g, mat);
  under.renderOrder = 12;
  under.frustumCulled = false;
  R.scene.add(under);
  R.noAO.push(under);
}

// show: the underground view is open
export function drawLines(dt, show) {
  if (mat) mat.uniforms.t.value += dt;
  if (under) under.visible = show;
  wait -= dt;
  if (wait > 0 && (!show || under || !net.li.length)) return;
  wait = 0.5;
  const plug = (x, y, m) => joint(x, y, m).b?.id || 0;
  const a = net.li.map((l) => [l.id, l.t, plug(l.x0, l.y0, LINES[l.t].m), plug(l.x1, l.y1, LINES[l.t].m)].join(":")).join() + "|" + (net.li.length ? net.ver + "," + W.ver.terrain : 0);
  if (a !== keyA) {
    keyA = a;
    keyU = "";
  }
  if (!show) return;
  const u = a + "|" + net.ver + net.li.map((l) => Math.round((C2.grid?.[l.id] || 0) / LINES[l.t].cap * 12) + Math.sign(C2.grid?.[l.id] || 0)).join();
  if (u !== keyU) {
    keyU = u;
    below();
  }
}
export function clearLines() {
  keyA = keyU = "";
  wait = 0;
}
