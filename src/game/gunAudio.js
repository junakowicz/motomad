// ---------------------------------------------------------------------------
// What a hand gun sounds like. Every gun is baked ahead of time from its own
// parts (tools/sound/guns.mjs) into one file; here they are only put together:
//   n  your own shot, k the kick, a the action, r what rattles on a worn one,
//   t  the tail, one for each side      m  somebody 15 m away      f  60 m away
//   l, b  on a few of them: what it does where it lands, or in between
// A few takes of each, never the same one twice running. While you hold the
// trigger every shot cuts the tail of the last one short, and the last tail of
// all is longer and carries what the whole burst has stirred up.
// ---------------------------------------------------------------------------
import { loadPack } from './soundBank.js';
import { coarse } from './soundLoad.js';
import { LOST } from './weapons.js';
import LIST from './sfx/guns.js';

const LOUD = 4; // the baker counts on it
const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const gunFile = (id) => (LIST[`gun-${id}`] ? id : 'pistol');

export class GunAudio {
  constructor(A) {
    this.A = A; this.ctx = A.ctx; this.have = {}; this.on = {}; this.line = Promise.resolve(); this.last = {}; this.burst = { n: 0, at: -9, tail: -9, v: null }; this.pans = []; this.turn = 0;
  }

  // the takes of each part, sorted: { n: [...], k: [...], ... } or null, and then it asks again, but not with every shot
  load(id) {
    return (this.on[id] ||= loadPack(this.ctx, `gun-${id}`, LIST[`gun-${id}`]).then((p) => { if (!p) { setTimeout(() => { this.on[id] = null; }, 10000); return null; } const S = {}; for (const k in p) (S[k[0]] ||= []).push(p[k]); return (this.have[id] = S); }));
  }
  // one after the other in this order, so that they never all arrive in the same frame
  want(ids) { for (const id of new Set(ids.map(gunFile))) if (!this.have[id]) this.line = this.line.then(() => this.load(id)); }

  take(S, k, id) { const L = S[k]; if (!L) return null; const was = this.last[id + k] ?? -1; let i = Math.floor(Math.random() * (was < 0 || L.length < 2 ? L.length : L.length - 1)); if (was >= 0 && L.length > 1 && i >= was) i++; this.last[id + k] = i; return L[i]; }
  source(buf, to, at, rate = 1, g = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; if (g !== 1) { const q = this.ctx.createGain(); q.gain.value = g; s.connect(q); q.connect(to); } else s.connect(to); s.start(at); return s; }

  // false: not here yet, and on its way
  play(vol, pos, id, lvl = 1) {
    id = gunFile(pos && LOST[id] ? LOST[id].base : id); const S = this.have[id], c = this.ctx; if (!S) { const w = this.load(id); if (c.state !== 'suspended') return false; w.then((p) => { if (p) this.play(vol, pos, id, lvl); }); return true; } // the clock stands still: nobody is waiting for this shot, so let it have its own voice
    if (pos) this.away(S, vol, pos, id); else this.own(S, vol, id, clamp(lvl, 1, 3)); return true;
  }

  own(S, vol, id, lvl) {
    const c = this.ctx, t = c.currentTime, B = this.burst, out = c.createGain(), rate = R(0.975, 1.025), up = lvl - 1, all = [], T = this.take.bind(this, S); out.gain.value = LOUD * vol * R(0.94, 1.06); out.connect(this.A.gunBus);
    all.push(this.source(T('n', id), out, t, rate)); if (S.k) all.push(this.source(T('k', id), out, t, rate, 1 + 0.26 * up)); // better kept: more behind it, a quicker and tighter action, and nothing loose
    if (S.a) { const q = R(0.98, 1.02) * (1 + 0.05 * up); all.push(this.source(T('a', id), out, t + (LIST.late[id] || 0) / q, q)); } if (S.r && up < 2) all.push(this.source(T('r', id), out, t + (LIST.late[id] || 0), R(0.9, 1.1), 1 - 0.5 * up)); this.A.shots.add(all, out, [out]);
    if (!S.t) return; B.n = t - B.at < 0.45 && B.id === id ? B.n + 1 : 0; B.at = t; B.id = id; if (B.n && t - B.tail < 0.15) return; // at twelve a second every other shot is enough
    if (B.v && !B.v.over) this.A.shots.cut(B.v, 0.05); B.tail = t; const k = Math.min(1, B.n / 6), g = c.createGain(), ears = c.createChannelMerger(2), flip = Math.random() < 0.5 ? 1 : 0; g.gain.value = LOUD * vol * (1 + 0.5 * k); ears.connect(g); g.connect(this.A.gunBus);
    const L = [0, 1].map((i) => { const s = c.createBufferSource(); s.buffer = S.t[i ^ flip]; s.playbackRate.value = R(0.96, 1.04) * (1 - 0.16 * k); s.connect(ears, 0, i); s.start(t); return s; });
    this.A.shots.add(L, g, [ears, g]); B.v = this.A.shots.on.at(-1);
  }

  away(S, vol, pos, id) {
    const c = this.ctx, E = this.A.blasts.pos, d = Math.hypot(pos.x - E.x, pos.y - E.y, pos.z - E.z), at = c.currentTime + Math.min(0.3, (d / 340) * 0.7), far = sm(d, 24, 46), near = 1 - sm(d, 5, 12), out = c.createGain(), all = [], rate = R(0.97, 1.03);
    out.gain.value = LOUD * vol * R(0.93, 1.07); const p = (this.pans[this.turn = (this.turn + 1) % 8] ||= this.panner()); this.A.setPannerPos(p, pos.x, pos.y, pos.z, true); out.connect(p);
    for (const [k, w] of [['n', near], ['m', (1 - near) * (1 - far)], ['f', far]]) if (w > 0.03 && S[k]) all.push(this.source(this.take(S, k, id), out, at, rate, Math.sqrt(w)));
    this.A.shots.add(all, out, [out]);
  }
  // what a gun has besides its shot, somewhere on the road: l, something landed; b, something in between
  part(id, k, pos) {
    const S = this.have[id], c = this.ctx; if (!S?.[k]) return; const E = this.A.blasts.pos, d = Math.hypot(pos.x - E.x, pos.y - E.y, pos.z - E.z), out = c.createGain(), p = (this.pans[this.turn = (this.turn + 1) % 8] ||= this.panner());
    out.gain.value = LOUD * 1.1; this.A.setPannerPos(p, pos.x, pos.y, pos.z, true); out.connect(p); this.A.shots.add([this.source(this.take(S, k, id), out, c.currentTime + Math.min(0.3, (d / 340) * 0.7), R(0.97, 1.03))], out, [out]);
  }
  panner() { const p = this.A.makePanner(0, 0, 0); p.connect(this.A.gunBus); return coarse(p); }
}
