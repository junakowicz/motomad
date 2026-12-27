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
const SOUNDS = {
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
