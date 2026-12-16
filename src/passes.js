// Brightwater: passes.js
// Only real geometry needs anti-aliasing. These two passes draw it into their own 4x target and hand a plain
// picture to the effects that follow, which then work on ordinary buffers.
const VS = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
const FS = "varying vec2 vUv;uniform sampler2D tDiffuse;void main(){gl_FragColor=texture2D(tDiffuse,vUv);}";
const copier = (o) => new THREE.ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, ...o }));

class Aa {
  constructor(scene, cam, over) {
    Object.assign(this, { scene, cam, over, enabled: true, needsSwap: false, renderToScreen: false, clear: false, direct: false, w: 4, h: 4 });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.put = copier(over ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : { blending: THREE.NoBlending });
  }
  setSize(w, h) {
    this.w = w;
    this.h = h;
  }
  render(r, write, read) {
    if (this.rt.width !== this.w || this.rt.height !== this.h) this.rt.setSize(this.w, this.h);
    const auto = r.autoClear, col = new THREE.Color(), al = r.getClearAlpha();
    r.getClearColor(col);
    r.autoClear = false;
    if (this.over) r.setClearColor(0, 0);
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.cam);
    r.setClearColor(col, al);
    if (!this.direct) this.put.render(r, read, this.rt);
    r.autoClear = auto;
  }
  shrink() {
    if (this.rt.width > 4) this.rt.setSize(4, 4);
  }
  dispose() {
    this.rt.dispose();
    this.put.dispose?.();
  }
}

// the city itself; `direct` when the next pass reads this.rt by itself
export class ScenePass extends Aa {
  constructor(scene, cam) {
    super(scene, cam, false);
  }
}

// the cockpit, laid over the finished picture
export class OverPass extends Aa {
  constructor(scene, cam) {
    super(scene, cam, true);
  }
}
