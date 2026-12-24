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
function hit({ f, q = 6, dur, vol, at = 0, tone = 0, drop = 0.6 }) {
  const c = ctx, t = c.currentTime + at, g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(c.destination);
  const n = c.createBufferSource(); n.buffer = noise; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; n.connect(b).connect(g); n.start(t, Math.random() * 0.2, dur);
  if (tone) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * drop, t + dur); o.connect(g); o.start(t); o.stop(t + dur); }
}
const SOUNDS = {
  move: () => hit({ f: 3400, q: 5, dur: 0.035, vol: 0.16 }),
  pick: () => { hit({ f: 1500, q: 3, dur: 0.07, vol: 0.4, tone: 190 }); hit({ f: 4200, q: 7, dur: 0.12, vol: 0.1, at: 0.03 }); },
  back: () => hit({ f: 700, q: 2, dur: 0.09, vol: 0.35, tone: 120 }),
  launch: () => { hit({ f: 320, q: 1, dur: 0.5, vol: 0.7, tone: 74, drop: 0.45 }); hit({ f: 2300, q: 9, dur: 0.4, vol: 0.16, at: 0.02 }); },
};
export function play(name) {
  if (muted || !(navigator.userActivation?.hasBeenActive ?? true)) return; // browsers stay silent until the first press
  const c = ac(); if (!c) return; if (c.state === 'suspended') c.resume(); SOUNDS[name]?.();
}
