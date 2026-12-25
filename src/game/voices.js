import { coarse } from './soundLoad.js';

// ---------------------------------------------------------------------------
// The pack's voices: pain, last cries, war shouts and laughter. Real people,
// all CC0 from opengameart.org: Female Hurt Grunts & Groans, Female Exasperated
// Yell, Maniacal Laughter Pack 1, Evil Cackle Laugh 2, Gotcha! (AuraVoice),
// Female RPG Voice Starter Pack (Cici Fyre), Female Warrior Cheer, Male
// Grunt/Yelling sounds, Pain sounds (EmoPreben), Grunts of male death and
// pain, Evil Laugh, Evil Laugh 2, Evil laughter (qubodup).
//
// One file per sex; each entry is [start, length] in seconds.
// ---------------------------------------------------------------------------
const CLIPS = {
  m: { hurt: [[0, 0.452], [0.572, 0.57], [1.262, 0.665], [2.047, 0.525], [2.692, 0.57], [3.382, 0.678], [4.18, 0.47], [4.77, 0.47], [5.36, 0.55], [6.03, 0.34], [6.49, 0.44], [7.05, 0.52], [7.69, 0.62]], die: [[8.43, 1.27], [9.82, 2.12], [12.06, 1.65], [13.83, 1.48], [15.43, 1.13]], shout: [[16.68, 1.5], [18.3, 1.265], [19.685, 0.915], [20.72, 0.9], [21.74, 1.32], [23.18, 1.035], [24.335, 1.2], [25.655, 1.26], [27.035, 0.75]], laugh: [[27.905, 2.36], [30.385, 1.862], [32.367, 2.46]] },
  f: { hurt: [[0, 0.68], [0.8, 0.609], [1.529, 0.415], [2.064, 0.757], [2.941, 0.905], [3.967, 0.511], [4.598, 0.328], [5.046, 0.379], [5.545, 0.465], [6.129, 0.375], [6.625, 0.384]], die: [[7.129, 1.14], [8.389, 0.867]], shout: [[9.375, 1.223], [10.718, 0.95], [11.788, 0.87], [12.778, 0.48], [13.378, 0.555], [14.053, 0.543], [14.716, 0.557]], laugh: [[15.394, 2.695], [18.208, 2.36], [20.688, 2.08], [22.888, 1.45], [24.458, 2.237], [26.815, 2.22], [29.155, 2.36]] },
};
const RANK = { shout: 1, laugh: 1, hurt: 2, die: 3 }, LEVEL = { hurt: 1.5, die: 1.9, shout: 1.5, laugh: 1.45 };
const REST = { hurt: 0.55, shout: 5, laugh: 7, die: 0 }; // seconds before the same rider does that again
const CROWD = 1.1, MOUTHS = 4, EARSHOT = 170;

export class VoiceAudio {
  // out: where voices go; bed: the gain everything else runs through, dipped under them
  constructor(ctx, out, bed) {
    this.ctx = ctx; this.bed = bed; this.bedLevel = bed?.gain.value; this.buf = {}; this.live = []; this.last = new Map(); this.crowdT = -9;
    this.bus = ctx.createGain(); this.bus.gain.value = 1;
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 2; c.attack.value = 0.004; c.release.value = 0.16; // gentle: near and far must stay apart
    const edge = ctx.createBiquadFilter(); edge.type = 'highpass'; edge.frequency.value = 320; edge.Q.value = 0.5; // chest and breath only carry to someone right beside you
    const up = ctx.createGain(); up.gain.value = 0.48; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.1;
    this.bus.connect(edge); edge.connect(c); c.connect(up); up.connect(lim); lim.connect(out);
    // the open road answering: a few late slaps off walls and a short dark tail
    this.air = ctx.createConvolver(); const sr = ctx.sampleRate, n = Math.floor(sr * 1.1), ir = ctx.createBuffer(2, n, sr);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const q = i / sr; y += 0.3 * ((Math.random() * 2 - 1) - y); d[i] = q < 0.02 ? 0 : y * Math.exp(-q * 5.5) * 0.5; } for (let e = 0; e < 5; e++) { const at = Math.floor((0.045 + e * 0.06 + Math.random() * 0.04) * sr); for (let j = 0; j < 240; j++) d[at + j] += (Math.random() * 2 - 1) * (1 - j / 240) * 0.9 * Math.exp(-e * 0.45); } }
    this.air.buffer = ir; this.air.connect(this.bus);
    for (const s of ['m', 'f']) fetch(`${import.meta.env.BASE_URL || '/'}sfx/rider-${s}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => { this.buf[s] = b; }).catch(() => { /* silent riders */ });
  }

  get ready() { return !!(this.buf.m && this.buf.f); }

  // who: { id, sex, pitch, at() -> {x,y,z}, own: the player, always heard }; ear: listener position
  say(kind, who, ear, delay = 0) {
    const buf = this.buf[who.sex], t = this.ctx.currentTime + delay; if (!buf || (kind !== 'die' && who.out?.())) return false;
    const p = who.at(); if (Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z) > EARSHOT) return false;
    const L = this.last.get(who.id) || {}, talk = RANK[kind] === 1; if (t - (L[kind] ?? -99) < REST[kind] * (who.own ? 2 : 1)) return false;
    if (talk && t - this.crowdT < CROWD) return false; // one loudmouth at a time
    const own = this.live.find((v) => v.id === who.id); if (own) { if (RANK[own.kind] > RANK[kind]) return false; this.cut(own); }
    if (this.live.length >= MOUTHS) { const low = this.live.reduce((a, b) => (RANK[b.kind] < RANK[a.kind] ? b : a)); if (!who.own && RANK[low.kind] >= RANK[kind]) return false; this.cut(low); }
    const set = CLIPS[who.sex][kind]; let n = Math.floor(Math.random() * set.length); if (n === L['#' + kind]) n = (n + 1) % set.length; // never the same take twice
    L[kind] = t; L['#' + kind] = n; this.last.set(who.id, L); if (talk) this.crowdT = t;
    const [off, len] = set[n], src = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), pan = coarse(this.ctx.createPanner()), rate = who.pitch * (0.97 + Math.random() * 0.06);
    src.buffer = buf; src.playbackRate.value = rate; f.type = 'lowpass'; const far = Math.hypot(p.x - ear.x, p.z - ear.z); f.frequency.value = 800 + 3000 * Math.exp(-far / 45); g.gain.value = LEVEL[kind] * (who.own ? 0.85 : 1); // through a helmet, then through the air
    pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 10; pan.rolloffFactor = 1.3; /* the guns' own curve (audio.js makePanner): a shout louder than the shot sounds like it is in your ear */
    src.connect(f); f.connect(g); g.connect(pan); const dry = this.ctx.createGain(), wet = this.ctx.createGain(); dry.gain.value = 0.62 - 0.3 * Math.min(1, far / 60); wet.gain.value = 0.5 + 0.4 * Math.min(1, far / 50); pan.connect(dry); dry.connect(this.bus); pan.connect(wet); wet.connect(this.air);
    const v = { id: who.id, kind, src, g, pan, who }; this.place(v, true); this.live.push(v);
    src.onended = () => { pan.disconnect(); dry.disconnect(); wet.disconnect(); const i = this.live.indexOf(v); if (i >= 0) this.live.splice(i, 1); };
    src.start(t, off, len);
    if (this.bed) { const d = Math.hypot(p.x - ear.x, p.z - ear.z), dip = 1 - 0.1 * Math.min(1, 15 / Math.max(d, 1)), b = this.bed.gain; // the near ones clear the most room
      b.cancelScheduledValues(t); b.setTargetAtTime(this.bedLevel * dip, t, 0.025); b.setTargetAtTime(this.bedLevel, t + Math.min(0.9, len / rate) * 0.8, 0.18); }
    return true;
  }

  cut(v) { const t = this.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.015); try { v.src.stop(t + 0.08); } catch { /* over already */ } const i = this.live.indexOf(v); if (i >= 0) this.live.splice(i, 1); }

  place(v, snap) {
    const p = v.who.at(), P = v.pan, t = this.ctx.currentTime; if (!P.positionX) { P.setPosition(p.x, p.y, p.z); return; }
    for (const [a, x] of [[P.positionX, p.x], [P.positionY, p.y], [P.positionZ, p.z]]) if (snap) a.value = x; else a.setTargetAtTime(x, t, 0.04);
  }

  update() { for (const v of this.live) this.place(v, false); } // the voice rides along with its owner
}
