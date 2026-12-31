import * as THREE from 'three';
import { Boss, wrap, ease } from './boss.js';
import { Belt, Hot, Lamps, Signs, Spring, stretch, rod, go, goA, tint, rr, S, COL, Q, RUST, STEEL, DARK, YEL } from './parts.js';

// ---------------------------------------------------------------------------
// THE UNDERSTUDY: a demolition crane that stands in wherever a town's own
// machine is not there yet. One heavy thing on a cable. It swings it, or it
// drops it on where you are going; and while the ball sticks in the floor the
// winch at the back stands open.
// ---------------------------------------------------------------------------
export const def = {
  name: 'THE UNDERSTUDY', size: 34, life: 42, what: 'A demolition crane that stands in when a town has no machine of its own', intro: 'TONIGHT A REPLACEMENT MACHINE WILL FIGHT.', hint: 'When its ball is stuck in the floor, ride behind the cab and shoot the open winch.',
  beaten: 'The crane bends down to the floor and does not get up again.', lost: 'It is only a replacement, but it was good enough.',
};
export const says = ['The counterweight is off. It leans on its own ball now.', 'Now it swings the ball twice in a row.'];
export const nudge = 'Let the ball come down beside you. While it is stuck, ride behind the cab and shoot the winch.';
export const arena = { shape: { r: 96 }, floor: 'slab', crowd: 0.9, banners: ['REPLACEMENT SERVICE', 'NO REFUNDS', 'THE SHOW GOES ON', 'STANDING ROOM ONLY'] };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), DT = 1 / 60, LEN = 25, HIP = 4.4, FRONT = 3.4;
const _a = V(), _b = V(), _t = V();

export class Understudy extends Boss {
  build() {
    const { make, disp, r } = this, q = r; this.car = new THREE.Group(); this.up = new THREE.Group(); this.up.position.y = 2.9; this.arm = new THREE.Group(); this.arm.position.set(0, HIP - 2.9, FRONT); this.root.add(this.car, this.up); this.up.add(this.arm);
    this.belts = [-1, 1].map((s) => new Belt(make, this.car, disp, { L: 11, R: 1.25, W: 2.0, x: s * 3.5, wheels: 5 }));
    this.car.add(make((K) => { K.box('kit', 5.4, 0.9, 4.6, { y: 1.5, ...RUST }); for (const s of [-1, 1]) for (const z of [-1.9, 1.9]) K.beam([s * 1.6, 1.9, z * 0.7], [s * 3.4, 1.5, z], 0.5, DARK); K.cyl('kit', 2.3, 2.5, 0.5, 26, { y: 2.4, ...STEEL }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; K.box('kit', 0.3, 0.42, 0.3, { x: Math.sin(a) * 2.5, y: 2.44, z: Math.cos(a) * 2.5, ry: a, ...DARK }); } }));
    this.up.add(make((K) => { // the house: engine room behind, cab on the left, an A-frame over it all
      K.box('kit', 6.4, 0.5, 9.6, { y: 0.1, z: -1.2, ...DARK }); for (const s of [-1, 1]) K.box('kit', 0.16, 3.3, 6.4, { x: s * 3.1, y: 0.6, z: -2.4, col: tint(COL.yellow, 0.85), surf: S.paint }); K.box('kit', 6.5, 0.18, 6.6, { y: 3.9, z: -2.4, col: tint(COL.yellow, 0.6), surf: S.paint }); K.box('kit', 6.1, 3.2, 0.16, { y: 0.6, z: 0.75, col: tint(COL.yellow, 0.8), surf: S.paint });
      for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) K.box('kit', 0.1, 0.1, 5.4, { x: s * 3.2, y: 1.1 + i * 0.36, z: -2.6, rz: s * 0.4, ...DARK }); K.beam([s * 2.5, 0.5, 2.8], [s * 1.0, 8.6, -1.6], 0.34, RUST); K.beam([s * 1.0, 8.6, -1.6], [s * 2.6, 0.5, -5.2], 0.3, RUST); K.box('kit', 0.5, 1.3, 1.5, { x: s * 1.5, y: 0.6, z: 3.1, ...RUST }); }
      K.beam([-1.2, 8.5, -1.6], [1.2, 8.5, -1.6], 0.4, STEEL); K.at(-2.35, 0.5, 2.6, 0, () => { K.box('kit', 1.7, 1.0, 2.4, { col: tint(COL.yellow, 0.9), surf: S.paint }); K.box('kit', 1.5, 1.3, 2.2, { y: 1.0, col: [0.05, 0.06, 0.06], surf: S.steel }); K.box('kit', 1.8, 0.14, 2.6, { y: 2.3, ...RUST }); for (const x of [-0.78, 0.78]) for (const z of [-1.1, 1.1]) K.box('kit', 0.12, 1.4, 0.12, { x, y: 0.95, z, ...DARK }); });
      for (const x of [0.6, 1.5]) K.cyl('kit', 0.2, 0.2, 2.2, 10, { x, y: 3.9, z: -1.2, ...DARK }); for (const s of [-1, 1]) K.box('kit', 2.0, 3.0, 0.3, { x: s * 2.2, y: 0.6, z: -5.75, ...RUST });
    }));
    const board = new Signs(disp, r, [['MIND YOUR HEAD', '#1c1712', '#e8c33a'], ['UNDERSTUDY', '#7b2418', '#e4d8b8']]); board.put(this.up, 0, 4.6, 0.75, 0.4, 3.1, 0.86); for (const s of [-1, 1]) board.put(this.up, 1, 4.8, 1.1, s * 3.24, 2.6, -2.6, s * Q);
    this.weight = make((K) => { for (let i = 0; i < 3; i++) K.box('kit', 5.6 - i * 0.4, 0.95, 1.5, { x: rr(q, -0.1, 0.1), y: i * 0.98, col: tint(COL.conc, 0.8), surf: S.conc }); for (const s of [-1, 1]) K.box('kit', 0.24, 3.2, 1.7, { x: s * 1.7, y: -0.1, ...DARK }); }); this.up.add(this.weight); this.home = V(0, 3.95, -5.0);
    const hot = new Hot(make, this.up, disp, (K) => { K.at(-1.05, 0, 0, 0, () => K.cyl('kit', 0.75, 0.75, 2.1, 18, { rz: -Q })); for (let i = 0; i < 8; i++) K.box('kit', 0.14, 0.2, 1.6, { x: -0.95 + i * 0.27, y: -0.1, rx: i * 0.4 }); }, { y: 1.9, z: -6.1, size: 8 }); hot.mesh.position.set(0, 1.9, -5.7);
    this.winch = this.weak(this.up, { y: 1.9, z: -6.0, r: 1.7, name: 'winch', glow: hot.set });
    this.arm.add(make((K) => { // the boom, tapering, laced
      const w = (t) => 1.15 - 0.6 * Math.abs(t - 0.3), c = (t, x, y) => [x * w(t), y * w(t) * 0.9, 0.6 + t * (LEN - 0.6)]; for (const x of [-1, 1]) for (const y of [-1, 1]) for (let i = 0; i < 12; i++) K.beam(c(i / 12, x, y), c((i + 1) / 12, x, y), 0.17, YEL); for (let i = 0; i < 12; i++) { const t = i / 12, u = (i + 1) / 12, f = i % 2 ? 1 : -1; for (const x of [-1, 1]) K.beam(c(t, x, f), c(u, x, -f), 0.09, RUST); for (const y of [-1, 1]) K.beam(c(t, f, y), c(u, -f, y), 0.09, RUST); }
      K.box('kit', 1.5, 1.1, 1.2, { y: -0.55, z: LEN - 0.4, ...DARK }); K.at(-0.35, -0.3, LEN + 0.2, 0, () => K.cyl('kit', 0.8, 0.8, 0.7, 18, { rz: -Q, ...STEEL }));
    }));
    this.ball = make((K) => { K.lathe('kit', Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI; return [Math.sin(a) * 2.0 + 0.001, -Math.cos(a) * 2.0]; }), 22, { col: tint(COL.steel, 0.45), surf: S.rust, cap: false }); K.cyl('kit', 0.5, 0.75, 0.6, 12, { y: 1.85, ...DARK }); for (let i = 0; i < 9; i++) { const a = q() * 6.28, e = rr(q, -0.7, 0.7); K.box('kit', 0.5, 0.5, 0.2, { x: Math.sin(a) * Math.cos(e) * 1.94, y: Math.sin(e) * 1.94, z: Math.cos(a) * Math.cos(e) * 1.94, ry: a, rx: -e, ...DARK }); } }); this.root.add(this.ball);
    this.fight.hits.look('lump', make((K) => { for (let i = 0; i < 4; i++) K.box('kit', rr(q, 1, 2.2), rr(q, 0.7, 1.4), rr(q, 1, 2), { x: rr(q, -0.6, 0.6), y: rr(q, -0.9, 0.2), z: rr(q, -0.6, 0.6), ry: q() * 3, rx: q(), col: tint(COL.conc, 0.7), surf: S.conc }); for (let i = 0; i < 5; i++) K.beam([rr(q, -0.7, 0.7), 0, rr(q, -0.7, 0.7)], [rr(q, -2, 2), rr(q, -0.4, 1.6), rr(q, -2, 2)], 0.05, RUST); }));
    this.cable = rod(make, this.root, 0.09, DARK, 6); this.stay = [-1, 1].map((s) => rod(make, this.up, 0.07, DARK, 5)); this.stayA = [-1, 1].map((s) => V(s * 1.0, 8.6, -1.6)); this.lamps = new Lamps(this.up, disp, [[-1.2, 8.9, -1.6], [1.2, 8.9, -1.6], [-2.9, 1.3, 3.95], [-1.9, 1.3, 3.95]], 0.24);
    for (const s of [-1, 1]) this.solid(this.car, { x: s * 3.5, w: 2.2, d: 11, y0: 0, y1: 2.7, run: 50, name: 'the tracks' }); this.solid(this.up, { z: -1.4, w: 6.6, d: 9.8, y0: -0.3, y1: 4.4, name: 'the cab' }); this.solid(this.car, { w: 5.2, d: 4.4, y0: 1.95, y1: 3, name: 'the carrier' }); this.bob = this.solid(this.ball, { r: 1.95, y0: -2, y1: 2, run: 58, name: 'the ball' });
    this.lean = new Spring(0, 0.8, 0.3); this.b = V(); this.bp = V(); this.tip = V(); this.voice = this.sound.voice('diesel', { pos: { x: 0, y: 3, z: 0 }, ref: 22, gain: 0.5 });
  }
  start() {
    Object.assign(this, { x: 0, z: 14, h: Math.PI, hu: 2.4, luff: 0.72, wantH: null, wantL: 0.72, rate: 0.5, L: 12, wantLen: 12, v: 0, power: 0, mode: 'sleep', drop: 0, down: 0, dead: 0, sm: 0, sag: 0 }); this.up.add(this.weight); this.weight.position.copy(this.home); this.weight.rotation.set(0, 0, 0); this.bent = 0; this._place(0); this._tip(); this.b.copy(this.tip).y -= this.L; this.bp.copy(this.b);
  }
  wake(k) { this.power = ease(k / 0.6); this.wantL = 0.42 + 0.4 * ease((k - 0.2) / 0.7); if (k > 0.25 && !this._w) { this._w = true; this.sound.at('groan', this.root.position, 1.1); } if (!k) this._w = false; if (k >= 1 && this.mode === 'sleep') this.mode = 'hunt'; }
  heart() { const h = (this._h ||= { x: 0, y: 7, z: 0 }); h.x = this.x; h.z = this.z; return h; }

  *brain() {
    const P = this.g.player; let n = 0; yield 1.6;
    for (;;) { const d = Math.hypot(P.x - this.x, P.z - this.z); if (P.crashed) { yield 0.5; continue; } if (d < 34 && n % 2 === 0) { yield* this.swing(); if (this.level > 1) yield* this.swing(0.8); } else if (d < 44) yield* this.slam(); else yield* this.fling(); n++; yield 1.1 - this.level * 0.25; }
  }
  *swing(warn = 1.1) { // wind up the other way, then all the way round
    const P = this.g.player, a = Math.atan2(P.x - this.x, P.z - this.z), s = Math.sign(wrap(this.hu - a)) || 1, d = clamp(Math.hypot(P.x - this.x, P.z - this.z), 12, 25); this.mode = 'swing'; this.fight.tell('ball', warn); this.sound.at('groan', this.root.position, 0.9, 1.3); this.fight.hits.marks.ring_(this.x, this.z, d + 5, warn + 1.1, { dir: a, arc: 1.25, high: 1.4 });
    this.wantL = Math.acos(clamp((d - FRONT) / LEN, 0.2, 0.95)); this.wantLen = 99; this.wantH = a + s * 1.15; this.rate = 1.5; yield warn; this.sound.at('rev', this.root.position, 0.9); this.wantH = this.hu; let t = 0; yield () => { t += DT; const k = Math.min(1, t / 0.5); this.wantH = wrap(this.wantH - s * k * 1.9 * DT); this.rate = 9; return t > 1.75; }; this.wantH = null; this.rate = 0.5; this.wantLen = 11; this.wantL = 0.82; yield 0.9; this.mode = 'hunt';
  }
  *slam() { // up over where you will be, and let go
    const F = this.fight, T = 1.65, p = F.ahead(T, 0.85), dx = p.x - this.x, dz = p.z - this.z, d = clamp(Math.hypot(dx, dz), 10, 27), a = Math.atan2(dx, dz); p.x = this.x + Math.sin(a) * d; p.z = this.z + Math.cos(a) * d; this.mode = 'drop'; F.tell('drop', T); F.hits.marks.ring_(p.x, p.z, 5.2, T); this.sound.at('hiss', this.root.position, 0.9); this.sound.at('groan', this.root.position, 0.7, 1.6);
    this.wantH = a; this.rate = 3.2; this.wantL = Math.acos(clamp((d - FRONT) / LEN, 0.2, 0.97)); this.wantLen = 5; this.at = p; this.drop = 0; const y0 = this.b.y; let t = 0; this.scripted = true; _t.copy(this.b); const from = _t.clone(); yield () => { t += DT; const u = ease(t / (T - 0.5)), f = clamp((t - (T - 0.5)) / 0.5, 0, 1), top = Math.max(y0, 13); this.b.set(from.x + (p.x - from.x) * u, y0 + (top - y0) * u - (top - 1.5) * f * f, from.z + (p.z - from.z) * u); this.bp.copy(this.b); return t >= T; };
    F.slam(p.x, p.z, 1.2); F.quake(p.x, p.z, 1); const P = this.g.player, q = Math.hypot(P.x - p.x, P.z - p.z); if (q < 5.2) F.harm('drop', q < 3 ? 56 : 32, { from: p, throwUp: q < 3 ? 4 : 0, stun: 0.9 }); F.breakCover(p.x, p.z, 4.5, 90);
    this.wantH = null; this.rate = 0; this.sag = 1; yield 0.35; this.sound.at('snap', this.root.position, 0.7); this.winch.open = true; let k = 0; yield () => { k += DT; if (Math.random() < 0.1) this.g.smoke.column({ x: p.x, y: 1, z: p.z }, 1, 0.8); return k > 7.8 - this.level * 0.6; }; this.winch.open = false; this.sag = 0; F.tell('lift', 0.8); this.sound.at('groan', this.root.position, 1); yield 0.8; this.scripted = false; this.bp.copy(this.b); this.wantLen = 11; this.wantL = 0.82; this.rate = 0.5; yield 0.8; this.mode = 'hunt';
  }

  *fling() { // too far for the cable: it knocks a piece out of the floor and sends that
    const F = this.fight, P = this.g.player; this.mode = 'fling'; this.wantLen = 99; this.wantL = 0.75; F.tell('lump', 0.9); this.sound.at('groan', this.root.position, 0.9, 1.4); yield 0.9; this.sound.at('slam', this.b, 0.9); this.g.wreckage.blast({ x: this.b.x, y: 0.6, z: this.b.z }, 0, 0.5);
    for (let i = 0; i < 3 + this.level + Math.round(F.bored * 2); i++) { const T = 1.5 + Math.hypot(P.x - this.b.x, P.z - this.b.z) / 90, to = F.ahead(T, i ? 0.55 + Math.random() * 0.55 : 0.9); F.hits.lob('lump', _t.set(this.b.x, 1.5, this.b.z), to, { T, r: 4.4, dmg: 38, arc: 13, kind: 'lump', boom: -0.8, spin: 3, throwUp: 3 }); yield 0.32; } this.wantLen = 11; this.wantL = 0.82; yield 0.7; this.mode = 'hunt';
  }

  hurt(n) {
    if (n === 1) this.shed(this.weight, { vx: -Math.sin(this.hu) * 5, vz: -Math.cos(this.hu) * 5, up: 3, spin: [-1.6, 0.2, 0.3], rest: { x: -Q, z: 0 }, low: 0.8, weight: 2 }); else this.bent = 1;
    this.scripted = false; this.winch.open = false; this.sag = 0; this.jobs.length = 0; this.mode = 'hunt'; this.wantH = null; this.rate = 0.5; this.wantLen = 11; this.wantL = 0.82; this.bp.copy(this.b); this.fight.quake(this.x, this.z, 0.8); this.run((function* (me) { yield 1.4; yield* me.brain(); })(this), 'brain');
  }
  stagger() { this.lean.v += 0.5; }

  update(dt) {
    if (!(dt > 0)) { this._place(0); return; } const P = this.g.player, dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); let v = 0;
    if (this.alive) {
      if ((this.mode === 'hunt' || this.mode === 'fling') && this.fight.live) { const e = wrap(a - this.h); this.h = goA(this.h, a, dt * (0.34 + 0.05 * this.level)); v = d > 19 ? (6.5 + this.level) * clamp(1.4 - Math.abs(e), 0, 1) : d < 11 ? -2.5 : 0; }
      this.hu = goA(this.hu, this.wantH ?? a, dt * Math.max(this.rate, 0)); this.luff = go(this.luff, this.wantL, dt * (this.mode === 'drop' ? 0.7 : 0.45));
    }
    this.v = go(this.v, v, dt * 5); this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; const e = this.floor.edge(this.x, this.z); if (e.d < 13) { this.x += e.nx * (13 - e.d); this.z += e.nz * (13 - e.d); }
    const turn = this.mode === 'hunt' ? clamp(wrap(a - this.h), -1, 1) * 1.2 : 0; this.belts[0].roll((this.v + turn) * dt); this.belts[1].roll((this.v - turn) * dt); this.lean.step(-this.v * 0.006, dt); this._place(dt); this._ball(dt); this._life(dt, d);
  }
  _place() { const y = this.floor.base(this.x, this.z); this.root.position.set(0, 0, 0); this.car.position.set(this.x, y, this.z); this.car.rotation.y = this.h; this.up.position.set(this.x, y + 2.9, this.z); this.up.rotation.set(this.lean.x, this.hu, 0, 'YXZ'); this.arm.rotation.x = -this.luff; this.arm.rotation.z = this.bent * 0.12; this.root.updateMatrixWorld(true); }
  _tip() { return this.tip.set(0, -0.3, LEN + 0.9).applyMatrix4(this.arm.matrixWorld); }
  _ball(dt) { // a weight on a cable: it comes late and goes too far
    const T = this._tip(), b = this.b, p = this.bp; if (this.alive) { const g = this.floor.base(b.x, b.z), low = T.y - g - 2.15; this.L = go(this.L, Math.min(this.wantLen, low), dt * 14);
      if (!this.scripted) { const n = 3, h = dt / n; for (let i = 0; i < n; i++) { _a.copy(b).sub(p).multiplyScalar(1 - 0.7 * h); p.copy(b); b.add(_a); b.y -= 15 * h * h; _b.copy(b).sub(T); const l = _b.length(); if (l > this.L) b.copy(T).addScaledVector(_b, this.L / l); if (b.y < g + 2.02) { b.y = g + 2.02; p.y = b.y; if (Math.random() < 0.15) this.g.sparks.burst({ x: b.x, y: g + 0.1, z: b.z }, 6, 7); } } } } else if (b.y > this.floor.base(b.x, b.z) + 1.7) { this.fv = (this.fv || 0) + 15 * dt; b.y -= this.fv * dt; if (b.y <= this.floor.base(b.x, b.z) + 1.7) this.fight.slam(b.x, b.z, 1); }
    this.ball.position.copy(b); this.cable.visible = this.alive || !this.cut; if (this.cable.visible) stretch(this.cable, _a.copy(b).setY(b.y + 2.2), T); for (let i = 0; i < 2; i++) stretch(this.stay[i], this.stayA[i], _b.set((i ? 1 : -1) * 0.6, 0.8, LEN - 1).applyEuler(this.arm.rotation).add(this.arm.position));
  }
  _life(dt, d) { const G = this.g, o = this.voice; o.pos.x = this.x; o.pos.z = this.z; o.level = this.power * (this.mode === 'swing' || this.mode === 'drop' ? 1 : 0.6); o.rate = this.mode === 'swing' ? 1.25 : 0.85 + Math.abs(this.v) * 0.03; this.sm -= dt * this.power; if (this.sm < 0 && this.power > 0.1) { this.sm = 0.12 - this.level * 0.03; _t.set(1.0, 6.3, -1.2).applyMatrix4(this.up.matrixWorld); G.smoke._emit(_t.x, _t.y, _t.z, (Math.random() - 0.5) * 0.7, 2.6, (Math.random() - 0.5) * 0.7, 1.2 + Math.random(), 0.9 + this.level * 0.5, 0, 0); } if (Math.abs(this.v) > 2 && Math.random() < dt * 9) G.dust.spawn(_t.set(this.x + (Math.random() - 0.5) * 8, 0.3, this.z + (Math.random() - 0.5) * 8), 1); const k = this.mode === 'swing' || this.mode === 'drop'; this.lamps.set(0, 0xffa020, this.power * (k && Math.sin(this.t * 16) > 0 ? 8 : 1)); this.lamps.set(1, 0xffa020, this.power * (k && Math.sin(this.t * 16) < 0 ? 8 : 1)); this.lamps.set(2, 0xffe2b0, 5 * this.power); this.lamps.set(3, 0xffe2b0, 5 * this.power); void d; }
  won() { this.mode = 'idle'; this.wantH = null; this.rate = 0; }

  *fall() { // the ball goes, the boom goes after it, and then it sits down
    const F = this.fight, G = this.g; this.cut = true; this.fv = 0; this.scripted = false; this.sound.at('snap', this.root.position, 1.3); let t = 0, w = 0; yield 0.7; this.sound.at('groan', this.root.position, 1.3);
    yield () => { t += DT; w += (0.25 + Math.cos(this.luff) * 0.5) * DT; this.luff -= w * DT; const y = this._tip().y; if (y < 0.9) { F.slam(this.tip.x, this.tip.z, 1.5); F.quake(this.x, this.z, 1); for (let i = 1; i < 9; i++) G.smoke.column({ x: this.x + Math.sin(this.hu) * i * 3.2, y: 0.4, z: this.z + Math.cos(this.hu) * i * 3.2 }, 2, 1.5); G.audio.explosion(this.tip, 1, 'collapse'); return true; } return false; };
    let k = 0; const l0 = this.lean.x; yield () => { k += DT; this.lean.x = l0 + ease(k / 1.4) * 0.16; if (k > 0.2 && Math.random() < 0.2) G.smoke.column({ x: this.x, y: 4, z: this.z }, 1, 1.5); this.power = clamp(1 - k, 0, 1); return k > 3; };
  }
}
export { Understudy as Boss };
