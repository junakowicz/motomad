// ---------------------------------------------------------------------------
// Keeping the sound thread alive. It has under three milliseconds for each block
// of sound; ask for more and it first crackles, then falls behind for good and
// everything goes silent. So: work out where things are once a block and not for
// every sample, let go of what has faded, keep a limit on how many ring at once,
// and when it does fall behind, throw the echoes and tails overboard.
// ---------------------------------------------------------------------------
const WHERE = ['positionX', 'positionY', 'positionZ', 'orientationX', 'orientationY', 'orientationZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'];

// for a panner or the listener. A moving listener otherwise makes every panner redo its angles 48000 times a second
export function coarse(node) { for (const k of WHERE) { const p = node[k]; if (p && p.automationRate === 'a-rate') try { p.automationRate = 'k-rate'; } catch { /* as it was, only dearer */ } } return node; }

// Sounds that may ring together, oldest out first. add() takes the sources of one sound, the gain they all go through and what to unplug at the end
export class Ring {
  constructor(ctx, max) { this.ctx = ctx; this.max = max; this.on = []; }
  add(sources, gain, unplug) {
    let left = sources.length; const v = { sources, gain, over: false, done: () => { if (v.over) return; v.over = true; const i = this.on.indexOf(v); if (i >= 0) this.on.splice(i, 1); for (const n of unplug) n.disconnect(); } };
    if (!left) { v.done(); return; } for (const s of sources) s.onended = () => { if (--left <= 0) v.done(); };
    this.on.push(v); while (this.on.length > this.max) this.cut(this.on[0]);
  }
  cut(v, tau = 0.05) { const t = this.ctx.currentTime, i = this.on.indexOf(v); if (i >= 0) this.on.splice(i, 1); v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, tau); for (const s of v.sources) try { s.stop(t + tau * 7); } catch { /* not started, or over */ } }
  // now, without waiting for a clock that may have stopped
  drop() { for (const v of [...this.on]) { for (const s of v.sources) try { s.stop(); } catch { /* over */ } v.done(); } }
}

// Is the sound keeping up with the wall clock? Told once a frame; answers how far it fell behind in the last two seconds or so
export class Pulse {
  constructor(ctx) { this.ctx = ctx; this.reset(performance.now()); }
  reset(n) { this.n = this.last = n; this.c = this.ctx.currentTime; }
  behind(n = performance.now()) {
    if (n - this.last > 400 || this.ctx.state !== 'running') { this.reset(n); return 0; } this.last = n; // the page was away, or the sound is not on yet
    const wall = (n - this.n) / 1000, lag = wall - (this.ctx.currentTime - this.c); if (wall > 2) this.reset(n); return lag;
  }
}
