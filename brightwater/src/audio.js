// Brightwater: audio.js

var ac2;
var master;
var mus;
var amb;
var next = 0;
var step = 0;
var snd = { on: false, music: true };

function start() {
  if (ac2) return;
  try {
    ac2 = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  master = ac2.createGain();
  master.gain.value = 0;
  const c = ac2.createDynamicsCompressor();
  master.connect(c).connect(ac2.destination);
  mus = ac2.createGain();
  mus.gain.value = 0.16;
  const d = ac2.createDelay(1), fb = ac2.createGain();
  d.delayTime.value = 0.42;
  fb.gain.value = 0.42;
  mus.connect(master);
  mus.connect(d);
  d.connect(fb).connect(d);
  d.connect(master);
  const b = ac2.createBuffer(1, ac2.sampleRate * 4, ac2.sampleRate), a = b.getChannelData(0);
  let l = 0;
  for (let i = 0; i < a.length; i++) {
    l = l * 0.985 + (Math.random() * 2 - 1) * 0.015;
    a[i] = l * 5;
  }
  const s = ac2.createBufferSource();
  s.buffer = b;
  s.loop = true;
  const f2 = ac2.createBiquadFilter();
  f2.type = "lowpass";
  f2.frequency.value = 480;
  amb = ac2.createGain();
  amb.gain.value = 0;
  s.connect(f2).connect(amb).connect(master);
  s.start();
}

function setOn(v) {
  start();
  snd.on = v;
  if (!ac2) return;
  ac2.resume?.();
  master.gain.setTargetAtTime(v ? 0.8 : 0, ac2.currentTime, 0.2);
}

function tone(fq, t, d, v, type = "sine", dst = master) {
  const o = ac2.createOscillator(), g = ac2.createGain();
  o.type = type;
  o.frequency.value = fq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(4e-4, t + d);
  o.connect(g).connect(dst);
  o.start(t);
  o.stop(t + d + 0.05);
  return o;
}

function noise(t, d, v, fq, q = 0.8) {
  const n = ac2.createBuffer(1, ac2.sampleRate * d, ac2.sampleRate), a = n.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 2;
  const s = ac2.createBufferSource();
  s.buffer = n;
  const f2 = ac2.createBiquadFilter();
  f2.type = "bandpass";
  f2.frequency.value = fq;
  f2.Q.value = q;
  const g = ac2.createGain();
  g.gain.value = v;
  s.connect(f2).connect(g).connect(master);
  s.start(t);
}

var FX = { tap: (t) => tone(620, t, 0.07, 0.07, "triangle"), road: (t) => {
  noise(t, 0.12, 0.25, 900);
  tone(150, t, 0.12, 0.12);
}, zone: (t) => {
  tone(520, t, 0.1, 0.06, "triangle");
  tone(780, t + 0.04, 0.12, 0.05, "triangle");
}, build: (t) => {
  noise(t, 0.28, 0.5, 260);
  tone(90, t, 0.3, 0.3);
  tone(660, t + 0.09, 0.25, 0.07, "triangle");
}, raze: (t) => {
  noise(t, 0.45, 0.6, 420);
  noise(t + 0.08, 0.4, 0.4, 180);
}, no: (t) => {
  tone(190, t, 0.14, 0.1, "square");
  tone(150, t + 0.1, 0.16, 0.09, "square");
}, coin: (t) => {
  tone(990, t, 0.12, 0.06);
  tone(1480, t + 0.06, 0.2, 0.06);
}, level: (t) => [523, 659, 784, 1047, 1319].forEach((f2, i) => tone(f2, t + i * 0.09, 0.7, 0.1, "triangle")), alarm: (t) => {
  for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, t + i * 0.17, 0.18, 0.07, "sawtooth");
}, boom: (t) => {
  noise(t, 1.6, 1.4, 90, 0.4);
  tone(48, t, 1.4, 0.6);
}, note: (t) => {
  tone(740, t, 0.18, 0.06);
  tone(1110, t + 0.1, 0.3, 0.05);
} };

function play(k) {
  if (snd.on && ac2) FX[k]?.(ac2.currentTime);
}

var CH = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 370]];
var PE = [523.3, 587.3, 659.3, 784, 880, 1046.5];

function tick(zoom, pop2) {
  if (!snd.on || !ac2) return;
  const t = ac2.currentTime;
  amb.gain.setTargetAtTime(0.05 + 0.1 * Math.min(1, pop2 / 6e3) * Math.max(0.2, 1 - zoom / 90), t, 0.6);
  if (!snd.music) return;
  if (next < t) next = t + 0.1;
  while (next < t + 0.5) {
    const b = step % 16, c = CH[(step / 16 | 0) % 4];
    if (b === 0) c.forEach((f2, i) => {
      tone(f2 / 2, next + i * 0.05, 5.6, 0.15, "sine", mus);
      tone(f2, next + i * 0.07, 4.8, 0.05, "triangle", mus);
    });
    if (Math.random() < (b % 4 === 0 ? 0.5 : 0.22)) tone(PE[Math.random() * 6 | 0] / (Math.random() < 0.3 ? 2 : 1), next, 1.5, 0.09, "sine", mus);
    next += 0.38;
    step++;
  }
}

var eng;

function engine(rev, load) {
  if (!ac2) return;
  if (!eng) {
    const g = ac2.createGain(), f2 = ac2.createBiquadFilter();
    g.gain.value = 0;
    f2.type = "lowpass";
    const o = [["sawtooth", 1], ["square", 0.5], ["sawtooth", 2.01]].map(([t2, m]) => {
      const q = ac2.createOscillator(), v = ac2.createGain();
      q.type = t2;
      v.gain.value = m > 1.5 ? 0.22 : 0.5;
      q.connect(v).connect(f2);
      q.start();
      return [q, m];
    });
    f2.connect(g).connect(master);
    eng = { g, f: f2, o };
  }
  const t = ac2.currentTime;
  if (rev < 0) {
    eng.g.gain.setTargetAtTime(0, t, 0.12);
    return;
  }
  const hz = 34 + rev * 92;
  for (const [q, m] of eng.o) q.frequency.setTargetAtTime(hz * m, t, 0.06);
  eng.f.frequency.setTargetAtTime(190 + rev * 620 + load * 520, t, 0.08);
  eng.g.gain.setTargetAtTime(0.055 + load * 0.05, t, 0.08);
}

Object.assign(FX, { step: (t) => noise(t, 0.07, 0.22, 340), door: (t) => {
  noise(t, 0.12, 0.6, 210);
  tone(95, t, 0.1, 0.2);
}, horn: (t) => {
  tone(392, t, 0.34, 0.07, "sawtooth");
  tone(494, t, 0.34, 0.06, "sawtooth");
}, crash: (t) => {
  noise(t, 0.4, 1.1, 240, 0.5);
  noise(t + 0.02, 0.3, 0.5, 1900);
  tone(60, t, 0.25, 0.4);
}, skid: (t) => noise(t, 0.3, 0.16, 1500, 3) });

export { engine, play, setOn, snd, start, tick };
