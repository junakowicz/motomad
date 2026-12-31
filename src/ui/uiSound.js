// Menu foley: relay clicks and a steel latch, synthesised on demand.
let ctx = null, noise = null, muted = false;
export const toggleMute = () => (muted = !muted);
function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    ctx = new A(); noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}
// for what sounds on and on: the same speakers, or nothing while the sound is off or nobody has pressed anything yet
export const speakers = () => { const c = muted || !(navigator.userActivation?.hasBeenActive ?? true) ? null : ac(); if (c?.state === 'suspended') c.resume(); return c; };
function hit({ f, q = 6, dur, vol, at = 0, tone = 0, drop = 0.6 }) {
  const c = ctx, t = c.currentTime + at, g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(c.destination);
  const n = c.createBufferSource(); n.buffer = noise; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; n.connect(b).connect(g); n.start(t, Math.random() * 0.2, dur);
  if (tone) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * drop, t + dur); o.connect(g); o.start(t); o.stop(t + dur); }
}
// air: noise that goes from one pitch over a second to a third, and swells in the middle
function sweep({ f, q = 1, dur, vol, at = 0, peak = 0.55 }) {
  const c = ctx, t = c.currentTime + at, g = c.createGain(), n = c.createBufferSource(), b = c.createBiquadFilter(); n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f[0], t); b.frequency.exponentialRampToValueAtTime(f[1], t + dur * peak); b.frequency.exponentialRampToValueAtTime(f[2], t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * peak); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(b).connect(g).connect(c.destination); n.start(t, Math.random() * 0.4); n.stop(t + dur + 0.02);
}
// a small petrol engine: how fast it fires, [when, hertz] one after the other
function motor(revs, dur, vol) {
  const c = ctx, t = c.currentTime, g = c.createGain(), l = c.createBiquadFilter(), n = c.createBufferSource(), nb = c.createBiquadFilter(), ng = c.createGain(), am = c.createGain(); l.type = 'lowpass'; l.frequency.value = 1500; l.Q.value = 0.7; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); l.connect(g).connect(c.destination);
  for (const [k, w, v] of [[1, 'sawtooth', 0.5], [0.5, 'square', 0.32], [2.01, 'sawtooth', 0.14]]) { const o = c.createOscillator(), og = c.createGain(); o.type = w; og.gain.value = v; for (const [i, [at, hz]] of revs.entries()) if (i) o.frequency.linearRampToValueAtTime(hz * k, t + at); else o.frequency.setValueAtTime(hz * k, t); o.connect(og).connect(l); if (k === 1) { const s = c.createGain(); s.gain.value = 0.5; o.connect(s).connect(am.gain); } o.start(t); o.stop(t + dur + 0.02); }
  n.buffer = noise; n.loop = true; nb.type = 'bandpass'; nb.frequency.value = 2100; nb.Q.value = 0.6; ng.gain.value = 0.5; am.gain.value = 0.3; n.connect(nb).connect(am).connect(ng).connect(g); n.start(t); n.stop(t + dur + 0.02); // the exhaust: it hisses in time
}
const SOUNDS = {
  // ---- on foot: what people hit each other with
  draw: () => { sweep({ f: [700, 1700, 1100], q: 0.9, dur: 0.14, vol: 0.12 }); hit({ f: 1300, q: 1.6, dur: 0.05, vol: 0.28, at: 0.12 }); },
  swish: () => sweep({ f: [420, 1500, 700], q: 1.1, dur: 0.2, vol: 0.26 }),
  heavy: () => sweep({ f: [170, 620, 240], q: 0.9, dur: 0.34, vol: 0.5, peak: 0.6 }),
  chain: () => { sweep({ f: [500, 1300, 800], q: 0.9, dur: 0.44, vol: 0.2, peak: 0.7 }); for (let i = 0; i < 9; i++) hit({ f: 2000 + Math.random() * 1700, q: 2.4, dur: 0.03, vol: 0.07 + Math.random() * 0.08, at: i * 0.045 + Math.random() * 0.02 }); },
  links: () => { hit({ f: 420, q: 0.9, dur: 0.12, vol: 0.55 }); for (let i = 0; i < 6; i++) hit({ f: 1700 + Math.random() * 1800, q: 2, dur: 0.04, vol: 0.2 - i * 0.02, at: 0.01 + i * 0.03 }); },
  cut: () => { hit({ f: 2300, q: 0.8, dur: 0.07, vol: 0.34 }); hit({ f: 520, q: 1.1, dur: 0.13, vol: 0.5, at: 0.012 }); },
  pound: () => { hit({ f: 150, q: 0.7, dur: 0.28, vol: 0.6, tone: 74, drop: 0.5 }); hit({ f: 950, q: 1, dur: 0.05, vol: 0.4 }); },
  ram: () => { hit({ f: 240, q: 0.8, dur: 0.16, vol: 0.5, tone: 96, drop: 0.5 }); hit({ f: 1700, q: 0.8, dur: 0.04, vol: 0.5 }); sweep({ f: [3200, 2600, 1500], q: 0.5, dur: 0.34, vol: 0.13, at: 0.04, peak: 0.12 }); },
  arc: () => { for (let i = 0; i < 7; i++) hit({ f: 2600 + Math.random() * 2200, q: 1, dur: 0.018, vol: 0.09, at: i * 0.05 + Math.random() * 0.03 }); },
  zap: () => { for (let i = 0; i < 12; i++) hit({ f: 1500 + Math.random() * 3000, q: 0.8, dur: 0.02 + Math.random() * 0.02, vol: 0.3 - i * 0.018, at: i * 0.021 + Math.random() * 0.012, tone: i % 3 ? 0 : 100, drop: 0.96 }); },
  saw: () => motor([[0, 60], [0.12, 78], [0.42, 176], [0.74, 190], [0.86, 142], [1.12, 150], [1.3, 118], [1.6, 62]], 1.62, 0.2),
  grind: () => { sweep({ f: [2600, 3300, 2300], q: 0.8, dur: 0.17, vol: 0.32, peak: 0.25 }); hit({ f: 380, q: 0.9, dur: 0.13, vol: 0.45 }); },

  move: () => hit({ f: 3400, q: 5, dur: 0.035, vol: 0.16 }),
  pick: () => { hit({ f: 1500, q: 3, dur: 0.07, vol: 0.4, tone: 190 }); hit({ f: 4200, q: 7, dur: 0.12, vol: 0.1, at: 0.03 }); },
  back: () => hit({ f: 700, q: 2, dur: 0.09, vol: 0.35, tone: 120 }),
  shot: () => { hit({ f: 900, q: 0.6, dur: 0.22, vol: 0.9, tone: 150, drop: 0.3 }); hit({ f: 2600, q: 0.8, dur: 0.07, vol: 0.5 }); hit({ f: 380, q: 0.8, dur: 0.6, vol: 0.18, at: 0.07 }); },
  rattle: () => { hit({ f: 1300, q: 0.7, dur: 0.09, vol: 0.55, tone: 170, drop: 0.4 }); hit({ f: 420, q: 0.9, dur: 0.3, vol: 0.08, at: 0.04 }); },
  reload: () => { hit({ f: 1900, q: 6, dur: 0.06, vol: 0.4 }); hit({ f: 900, q: 4, dur: 0.09, vol: 0.45, at: 0.45, tone: 150 }); hit({ f: 2600, q: 6, dur: 0.07, vol: 0.45, at: 0.78 }); },
  yelp: () => { hit({ f: 1500, q: 9, dur: 0.16, vol: 0.12, at: 0.05, tone: 880, drop: 0.45 }); hit({ f: 300, q: 1.5, dur: 0.14, vol: 0.35, at: 0.22 }); },
  squeak: () => { hit({ f: 3600, q: 9, dur: 0.1, vol: 0.14, at: 0.04, tone: 1900, drop: 0.7 }); hit({ f: 300, q: 2, dur: 0.07, vol: 0.2, at: 0.16 }); },
  crack: () => { hit({ f: 2100, q: 2, dur: 0.06, vol: 0.55, at: 0.02 }); hit({ f: 700, q: 3, dur: 0.12, vol: 0.4, at: 0.05, tone: 240 }); },
  quack: () => { for (const at of [0.04, 0.17]) hit({ f: 1100, q: 5, dur: 0.1, vol: 0.18, at, tone: 420, drop: 0.7 }); },
  snarl: () => { for (let i = 0; i < 5; i++) hit({ f: 330, q: 2.5, dur: 0.09, vol: 0.4, at: i * 0.07, tone: 95 }); },
  bite: () => { hit({ f: 500, q: 1.2, dur: 0.18, vol: 0.9, tone: 110, drop: 0.5 }); hit({ f: 1800, q: 3, dur: 0.06, vol: 0.4, at: 0.04 }); },
  launch: () => { hit({ f: 320, q: 1, dur: 0.5, vol: 0.7, tone: 74, drop: 0.45 }); hit({ f: 2300, q: 9, dur: 0.4, vol: 0.16, at: 0.02 }); },
};
export function play(name) {
  if (muted || !(navigator.userActivation?.hasBeenActive ?? true)) return; // browsers stay silent until the first press
  const c = ac(); if (!c) return; if (c.state === 'suspended') c.resume(); SOUNDS[name]?.();
}
