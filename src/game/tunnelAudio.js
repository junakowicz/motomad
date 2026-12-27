// ---------------------------------------------------------------------------
// The last stop before the speakers. In the open it passes everything through
// untouched; under a roof the bike booms, the top end closes in, and concrete
// throws every sound back: a scatter of close wall slaps, two or three distinct
// echoes down the bore, then a long dark tail that rings on past the exit.
// The slaps are unevenly spaced and smeared: a regular spacing rings like metal.
// ---------------------------------------------------------------------------

const TAIL = 2.4;

function bore(ctx) {
  const sr = ctx.sampleRate, n = Math.floor(TAIL * sr), buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c); let y = 0;
    for (let i = 0; i < n; i++) { // the highs die first
      const t = i / sr, k = 0.07 + 0.4 * Math.exp(-t * 3.4);
      y += k * ((Math.random() * 2 - 1) - y);
      d[i] = y * Math.exp(-t * 2.7) * Math.min(1, t / 0.03) * Math.min(1, (TAIL - t) / 0.2) * 0.55;
    }
    const slap = (at, len, g) => { let z = 0; const a = Math.floor(at * sr), m = Math.floor(len * sr); for (let j = 0; j < m && a + j < n; j++) { z += 0.42 * ((Math.random() * 2 - 1) - z); d[a + j] += z * g * Math.min(1, j / 60) * (1 - j / m) ** 2; } };
    for (let e = 0; e < 8; e++) slap(0.013 + Math.random() ** 1.4 * 0.085, 0.007, 1.1 - e * 0.07);
    for (const [at, g] of [[0.19, 1.9], [0.37, 1.25], [0.6, 0.75]]) slap(at + Math.random() * 0.025, 0.028, g);
  }
  return buf;
}

export class TunnelAudio {
  constructor(ctx) {
    this.ctx = ctx; this.k = 0; this.in = ctx.createGain();
    const F = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
    this.body = F('peaking', 190, 0.7); this.top = F('highshelf', 4200);
    this.in.connect(this.body); this.body.connect(this.top); 
    // quiet and normal sound passes as it is; only what would clip is rounded off
    const end = ctx.createGain(), cap = ctx.createWaveShaper(), cc = new Float32Array(4097); end.gain.value = 0.5; this.end = end;
    for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); cc[i] = a < 0.75 ? x : Math.sign(x) * (0.75 + 0.24 * Math.tanh((a - 0.75) / 0.24)); }
    cap.curve = cc; end.connect(cap); cap.connect(ctx.destination); this.top.connect(end);
    this.send = ctx.createGain(); this.send.gain.value = 0;
    const lo = F('highpass', 110, 0.5), hi = F('lowpass', 3200, 0.5), hall = ctx.createConvolver(); hall.buffer = bore(ctx);
    // a blast in here must not clip the mix: the echo saturates softly instead
    const soft = ctx.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 1.8) * 0.55; soft.curve = cv;
    this.in.connect(this.send); this.send.connect(lo); lo.connect(hi); hi.connect(hall); hall.connect(soft); soft.connect(end);
  }

  // everything steps back while somebody speaks
  hold(on) { this.end.gain.setTargetAtTime(on ? 0.17 : 0.5, this.ctx.currentTime, on ? 0.05 : 0.25); }

  // 0 open road .. 1 deep inside
  set(k) {
    if (Math.abs(k - this.k) < 0.004 && (k > 0) === (this.k > 0)) return;
    this.k = k; const t = this.ctx.currentTime, go = (p, v) => p.setTargetAtTime(v, t, 0.06);
    go(this.send.gain, k * 1.25); go(this.body.gain, k * 4); go(this.top.gain, k * -5); go(this.in.gain, 1 - 0.12 * k);
  }
}
