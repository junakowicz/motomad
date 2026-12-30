import * as THREE from 'three';
import { INK } from '../wounds.js';
import { wish } from '../voxel.js';
import { play } from '../../ui/uiSound.js';
import { Husk, prepareHusk } from './husk.js';
import { Hide, prepareHide } from './pelt.js';
import { at as spot, under } from './hex.js';
import { REG_OF, Torn, prepare, smooth as ss, vec as V } from './torn.js';
import { Tumble, corners, reachOf, rot } from './tumble.js';

// ---------------------------------------------------------------------------
// How a finishing hit looks. finish.js has decided which one it is; here it is
// played: what is done to the body and when, how hard it is thrown, what stays on
// the ground, how long everybody else waits for it. A body that has been taken
// apart is one draw call, as it was before, and lies there until the fight is over.
//
//   const E = new Endings(world, audio)      E.frame(real seconds)   E.dispose()
//   E.show(who, end, { dir, from, to, again })   -> false: the ordinary fall will do
//        who: a body from cast.js, end: what finish.js says, dir: the way they were hit,
//        from, to: in the world, again: fires the gun that did it once more, for an automatic
//   await E.rest(s)      s seconds, or for as long as an ending wants to be looked at
//   E.skip()             any key and any press: enough of it. What falls falls on
//
// FULL: all of it. NO BLOOD: the same motion, and wool where there was meat. OFF: the
// ordinary fall. Smooth bodies can be thrown but not opened, so they keep to the
// endings where nothing has to come off.
// ---------------------------------------------------------------------------
const SLOW = 0.3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), O = new THREE.Object3D();
const dice = (seed) => { let s = (seed ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const light = ([r, g, b]) => new THREE.Color((r / 255) ** 2, (g / 255) ** 2, (b / 255) ** 2);

// how hard they hold the pose they had (T.tone): 60 a plank, 5 to 25 somebody standing, 0.3 still enough to stay on their feet, 0.1 knees that give, LIMP nobody at home
// ---- somebody on two legs. Every one of them gets h (a Show, below), does what happens at once, and says how
// long the others wait. h.at(s, fn): later, h.go: every step until it says it is over
const LIMP = 0.02, LEGS = ['hip', 'knee'], shot = (h) => (h.end.base === 'rail' ? 1 : 0);
const MAN = {
  // through and through. A pistol: they stand for a moment as if nothing had happened, go down on their knees, and over. A rail gun takes them off their feet
  hole(h) {
    const { T, d, r } = h, rail = shot(h), head = h.end.part === 'head', limb = h.end.part === 'leg' || h.end.part === 'arm', on = head ? 'head' : 'chest';
    if (h.cubes) { if (limb) { const s = r() < 0.5 ? 'l' : 'r', n = `${h.end.part === 'leg' ? 'thigh' : 'arm'}_${s}`, p = T.part(n); h.spray(n, T.shot(0, T.into(n, p.p[0] - d.x * 0.1, p.p[1] - 0.04, p.p[2] - d.z * 0.1), T.way(n, d), 'kinetic', 1.9, REG_OF(n), h.lost()), 1.2); } else { const p = T.part(on), k = clamp((h.to?.x ?? p.p[0]) - p.p[0], -0.04, 0.04), q = T.into(on, p.p[0] + k, p.p[1] + (head ? 0 : 0.02 + r() * 0.05), p.p[2]), L = h.lost(); q.head = head; T.hole(q, T.way(on, d), head ? (rail ? 0.075 : 0.05) : rail ? 0.082 : 0.056, L); h.spray(on, L, rail ? 2.2 : 1.3); } }
    h.splash(rail ? 1.5 : 0.8, rail ? 0.62 : 0.42); h.pool(0.62);
    if (rail) { T.tone(5, ...LEGS); T.tone(1.6, 'waist', 'neck'); T.tone(0.4, 'shoulder', 'elbow'); h.throw(3.6, 0.7, { hips: 0.75, thigh: 0.45, shin: 0.2 }); h.at(0.22, () => T.tone(LIMP)); return 1.15; }
    T.tone(head ? 0.3 : 9); T.tone(0.8, 'shoulder', 'elbow'); h.throw(head ? 1.5 : 0.75, 0, { hips: 0.5, thigh: 0.2, shin: 0 }); if (head) { T.tone(LIMP); return 1.05; }
    const s = r() < 0.5 ? 1 : -1, way = r() < 0.6 ? -1 : 0.4; h.at(0.34, () => h.kneel()); h.at(0.84, () => { h.goes(); h.tip(1, 1.9, d.x * way + d.z * s * 0.55, d.z * way - d.x * s * 0.55); }); return 1.55;
  },
  // the front of them, all at once, and off their feet
  open(h) {
    const { T, d, r } = h, L = h.lost(); if (h.cubes) { const p = T.part('chest'); T.crater(T.into('chest', p.p[0] + (r() - 0.5) * 0.05, p.p[1] + 0.01, p.p[2]), T.way('chest', d), 0.15, 0.17, 0.12, L); h.spray('chest', L, 1.4); }
    T.tone(1.2); T.tone(LIMP, 'shoulder', 'elbow', 'neck'); h.throw(3.3, 1.2, { hips: 0.85, thigh: 0.6, shin: 0.35 }); h.splash(1.3, 0.7); h.pool(0.8);
    if (h.cubes && r() < 0.45) { const s = r() < 0.5 ? 'l' : 'r'; T.cut(`shoulder_${s}`); h.fling(`arm_${s}`, V(d.x * 1.2 + (r() - 0.5) * 3, 2.4, d.z * 1.2 + (r() - 0.5) * 3), 9); }
    h.at(0.2, () => T.tone(LIMP)); return 1.25;
  },
  // round after round. They are kept standing by it, and drop when it stops
  riddled(h) {
    const { T, d, r } = h, n = 7, gap = 0.075, spots = ['chest', 'chest', 'hips', 'thigh_l', 'chest', 'arm_r', 'chest', 'thigh_r', 'hips', 'fore_l', 'head']; T.tone(14, ...LEGS); T.tone(5, 'waist', 'neck'); T.tone(1.2, 'shoulder', 'elbow'); h.throw(0.35, 0, { thigh: 0.1, shin: 0 }); h.splash(1, 0.6); h.pool(0.7);
    for (let i = 0; i < n; i++) h.at(i * gap, () => { const on = i === n - 1 ? 'head' : spots[Math.floor(r() * (spots.length - 1))], p = T.part(on), off = () => (r() - 0.5) * 1.3, L = h.lost(); if (i) { h.again?.(V(p.p[0], p.p[1], p.p[2])); h.sound('slap', p.p); }
      if (h.cubes) { T.shot(i, T.into(on, p.p[0] + off() * p.box[0] - d.x * 0.3, p.p[1] + off() * p.box[1], p.p[2] + off() * p.box[0] - d.z * 0.3), T.way(on, d), 'kinetic', 0.85, REG_OF(on), L); h.spray(on, L, 0.8); }
      const k = on === 'head' || /arm|fore/.test(on) ? 1.5 : 0.62; T.body.kick(p, [p.p[0] + off() * 0.12, p.p[1] + 0.08, p.p[2] + off() * 0.12], [d.x * k, 0.12, d.z * k]); });
    h.at(n * gap + 0.05, () => { T.tone(0.05); T.tone(0.4, 'waist'); }); h.at(n * gap + 0.45, () => T.tone(LIMP)); return 1.55;
  },
  // straight through at the waist. For a moment it looks as if nothing had happened
  halves(h) {
    const { T, d, r } = h, lean = (r() - 0.5) * 0.7; if (!h.cubes) return MAN.hole(h); T.across(0.02 + r() * 0.03, lean); T.tone(26); T.body.fall = 0.35; h.throw(0.25, 0, { hips: 0, thigh: 0, shin: 0 }); h.pool(0.75, 'chest'); h.at(0.5, () => h.pool(0.5, 'hips'));
    h.at(0.2, () => { T.body.fall = 1; T.loose('waist'); T.tone(0.08, 'neck', 'shoulder', 'elbow'); T.tone(8, ...LEGS); const s = Math.sign(lean) || 1; T.body.push(T.part('chest'), [d.x * 1.5 + d.z * s * 0.9, 0.5, d.z * 1.5 - d.x * s * 0.9], [d.z * 2.4, s * 1.4, -d.x * 2.4]); h.spray('chest', [], 1.1, 'off'); h.sound('slap', T.part('chest').p); });
    h.at(0.62, () => { T.tone(0.05, 'hip_l', 'knee_l'); T.tone(0.35, 'hip_r', 'knee_r'); }); h.at(1, () => T.tone(LIMP)); return 1.7;
  },
  // what a rocket does. Not everything comes off, and nothing goes far: they were heavy
  apart(h) {
    const { T, d, r, from } = h; if (!h.cubes) return null; const all = ['neck', 'shoulder_l', 'shoulder_r', 'waist', 'hip_l', 'hip_r', 'knee_l', 'knee_r'].map((n) => [r() * (n === 'waist' ? 1.4 : n === 'neck' ? 0.8 : 1), n]).sort((a, b) => b[0] - a[0]).map((q) => q[1]), off = all.filter((n, i) => i < 4 && !(n.startsWith('knee') && all.indexOf(n.replace('knee', 'hip')) < 4)); T.open(off); const L = h.lost(), c = T.part('chest'), w = V(d.x, -0.35, d.z).normalize();
    T.crater(T.into('chest', c.p[0], c.p[1] - 0.04, c.p[2]), T.way('chest', w), 0.13, 0.15, 0.09, L); h.spray('chest', L, 1.4); T.loose(...off); T.tone(LIMP); h.soot(V(from?.x ?? c.p[0] - d.x, 0.5, from?.z ?? c.p[2] - d.z), 0.62);
    const x = from?.x ?? c.p[0] - d.x, z = from?.z ?? c.p[2] - d.z; for (const p of T.body.parts) { const a = V(p.p[0] - x, 0, p.p[2] - z), l = a.length() || 1; a.divideScalar(l).multiplyScalar(p.group === c.group ? 1.8 : 2.2 + r() * 1.4); T.body.push(p, [a.x + (r() - 0.5) * 1.7, (p.group === c.group ? 1.3 : 1.9) + r() * 1.4, a.z + (r() - 0.5) * 1.7], p.group === c.group ? [d.z * 2, 0, -d.x * 2] : [(r() - 0.5) * 16, (r() - 0.5) * 9, (r() - 0.5) * 16]); }
    h.splash(0.5, 0.95); h.at(0.55, () => { h.pool(0.6); h.pool(0.34, off.includes('waist') ? 'hips' : T.body.parts.find((p) => p.group !== c.group)?.name || 'hips'); }); return 1.5;
  },
  // it goes on eating after they have stopped moving. Bones and boots are the last to go
  melted(h) {
    const { T, d, r } = h; if (!h.cubes) return null; const c = T.part('chest'), eat = T.eaten(T.into('chest', c.p[0] - d.x * 0.1, c.p[1], c.p[2] - d.z * 0.1), 0.07); T.tone(4); T.body.fall = 0.75; T.body.thick = 1.2; T.body.awake = true; h.throw(0.5, 0, { hips: 0.4, thigh: 0.1, shin: 0 }); h.pool(0.5, 'hips', 'goo', 0.25, 1.2); h.pool(0.95, 'chest', 'goo', 1.25, 1.3); h.at(0.3, () => h.kneel(2)); h.at(0.8, () => { h.goes(); h.tip(r() < 0.5 ? 1 : -1, 2.6); }); let fit = 0.35;
    h.go = (t, dt) => { const k = ss(0, 2.1, t); T.body.thick = 1.2 + 4 * k; if ((fit -= dt) < 0) { fit = 0.3; T.fit(T.now()); } const done = eat(0.9 * k, 420); if (h.each(0.12)) h.fume(0.35); if (t > 2.2 || done) { T.fit(T.now()); T.tone(0); T.body.awake = false; T.body.thick = 0.6; T.body.wake(); return true; } return false; }; return 1.75;
  },
  // from where it went in until there is nothing left of the colours. On their knees first, and then drawn up as they always are
  burnt(h) {
    const { T, d, r } = h; if (!h.cubes) return null; const c = T.part('chest'), run = T.spreading(T.into('chest', c.p[0] - d.x * 0.12, c.p[1] - 0.05, c.p[2] - d.z * 0.12), 1.35, T.charring()); T.tone(9); T.tone(2, 'shoulder', 'elbow'); h.throw(0.5, 0, { hips: 0.5, thigh: 0.15, shin: 0 }); T.body.awake = true; h.at(1.3, () => h.pool(0.8, 'chest', 'soot', 0.05, 1.4));
    const draw = (n, x, tone) => { const j = T.joint(n); if (j) { j.pose = [clamp(x, j.lo[0], j.hi[0]), j.pose[1] * 0.4, j.pose[2] * 0.4]; j.tone = tone; } }; h.at(0.32, () => { h.kneel(2.5); draw('neck', 0.4, 1.5); draw('waist', 0.35, 1.2); }); h.at(0.86, () => { const s = r() < 0.5 ? 1 : -1; h.goes(); h.tip(1, 2.1, d.x * 0.3 + d.z * s, d.z * 0.3 - d.x * s); });
    h.at(1.5, () => { for (const s of ['l', 'r']) { draw(`elbow_${s}`, -1.7, 0.55); draw(`shoulder_${s}`, -0.7, 0.4); draw(`hip_${s}`, -0.8, 0.3); draw(`knee_${s}`, 1.3, 0.35); } }); h.go = (t) => { const done = run(t); if (h.each(0.07)) h.fume(t < 1.6 ? 0.55 : 0.3, 'soot'); if (t > 2.4) T.body.awake = false; return done && t > 4.5; }; return 1.7;
  },
  // hoarfrost, a moment when nothing moves at all, and then they do not hold together any more
  frozen(h) {
    const { T, d, r } = h; if (!h.cubes) return null; const c = T.part('chest'), run = T.spreading(T.into('chest', c.p[0] - d.x * 0.12, c.p[1], c.p[2] - d.z * 0.12), 3.4, T.frosting()); h.hold = true; h.go = (t) => run(t); h.at(0.4, () => T.cracks());
    h.at(0.62, () => { h.hold = false; run(9); h.letGo(); T.shards(1); const L = T.body.parts, m = T.body.parts[T.lead] || L[0]; for (const p of L) { const x = p.p[0] - m.p[0], z = p.p[2] - m.p[2], k = 1 + (p.p[1] - 0.9) * 0.7; T.body.push(p, [d.x * 1.15 * k + x * 2.2 + (r() - 0.5) * 0.7, (r() - 0.3) * 0.7, d.z * 1.15 * k + z * 2.2 + (r() - 0.5) * 0.7], [(r() - 0.5) * 5, (r() - 0.5) * 4, (r() - 0.5) * 5]); } h.sound('break', c.p); h.spray('chest', [], 1.8, 'cryo'); h.stain('frost', c.p[0] + d.x * 0.25, c.p[2] + d.z * 0.25, 0.85, { grow: 0.4 }); }); return 1.55;
  },
  // everything they have pulls at once, and they fall the way a plank does
  current(h) {
    const { T, d, r } = h, c = T.part('chest'); T.tone(60); if (h.cubes) { const run = T.veins(T.into('chest', c.p[0] - d.x * 0.14, c.p[1], c.p[2] - d.z * 0.14), 11); h.go = (t) => { if (t < 0.45) { for (const p of T.body.parts) if (/arm|fore|head|chest/.test(p.name)) T.body.push(p, [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5], [(r() - 0.5) * 2.6, (r() - 0.5) * 2.6, (r() - 0.5) * 2.6]); } if (t > 0.3 && t < 3 && h.each(0.16)) h.fume(0.3, 'soot'); return run(t / 0.5) && t > 3; }; }
    for (const s of ['l', 'r']) { const e = T.joint(`elbow_${s}`), k = T.joint(`knee_${s}`), a = T.joint(`shoulder_${s}`); e.pose = [clamp(e.pose[0] - 0.5, e.lo[0], -0.4), e.pose[1], e.pose[2]]; k.pose[0] *= 0.6; a.pose[0] *= 0.75; e.tone = a.tone = k.tone = 7; } T.body.fall = 0.25; h.at(0.5, () => { T.body.fall = 1; h.throw(1.25, 0, { hips: 0.62, thigh: 0.4, shin: 0.06, head: 1.3 }); }); h.at(1.3, () => T.tone(0.1)); return 1.5;
  },
  // one blow, and there is nobody at home any more. Straight down, on the face
  iron(h) {
    const { T, d, r } = h, s = r() < 0.5 ? 1 : -1, w = V(d.x * 0.45 + d.z * s, -0.28, d.z * 0.45 - d.x * s).normalize(), low = h.end.part === 'leg'; if (h.cubes) { const L = h.lost(); T.dent(T.way('head', w), 0.08, 0.06, L); h.spray('head', L, 0.9); } T.tone(LIMP); T.tone(0.4, 'waist', ...LEGS); h.tip(1, 1.7, w.x * 0.9 + d.x * 0.35, w.z * 0.9 + d.z * 0.35); T.body.kick(T.part('head'), T.part('head').p, [w.x * 2.6, -0.3, w.z * 2.6]); if (low) T.tone(0, `knee_${s > 0 ? 'l' : 'r'}`);
    h.splash(0.6, 0.3, w); h.pool(0.62, 'head'); h.at(0.3, () => T.tone(LIMP)); return 1.15;
  },
  // they are pulled over by it, and it does not let go at once
  mauled(h) {
    const { T, d, r } = h, bite = (on, k, up = 0) => { const p = T.part(on), L = h.lost(); if (h.cubes) { T.shot(0, T.into(on, p.p[0] - d.x * 0.25, p.p[1] + up, p.p[2] - d.z * 0.25), T.way(on, d), 'scrape', 1.5, REG_OF(on), L); T.shot(0, T.into(on, p.p[0] - d.x * 0.25, p.p[1] + up, p.p[2] - d.z * 0.25), T.way(on, d), 'explosion', 0.42 * k, REG_OF(on), L); h.spray(on, L, 0.7); } h.sound('bite', p.p); T.body.kick(p, [p.p[0], p.p[1], p.p[2]], [-d.x * 1.5 + (r() - 0.5) * 1.4, -0.7, -d.z * 1.5 + (r() - 0.5) * 1.4]); };
    T.tone(1.5); T.tone(0.05, 'shoulder', 'elbow'); bite(r() < 0.5 ? 'fore_l' : 'fore_r', 1); h.at(0.24, () => { bite(r() < 0.5 ? 'thigh_l' : 'thigh_r', 1.2); h.kneel(3); }); h.at(0.5, () => { bite('chest', 1.7, 0.17); h.goes(); h.tip(-1, 2.4); }); h.at(1.05, () => { h.tip(-1, 1.1); h.sound('bite', T.part('chest').p); }); h.splash(0.4, 0.35, V(-d.x, 0, -d.z)); h.pool(0.6); return 1.5;
  },
};
const THROWN = new Set(['hole', 'open', 'riddled', 'current', 'iron', 'mauled']); // what a smooth body can do as well

// ---- animals: shorter, and nothing drawn out
const LIMBS = { coyote: ['head', 'fl', 'fr', 'bl', 'br', 'tail'], rat: ['head', 'tail', 'bl', 'br'], lizard: ['tail', 'head', 'fl', 'br'], scorpion: ['cl', 'cr', 'a0', 'b0', 'l1', 'r1', 'l2', 'r2'] };
const BEAST = {
  shot(h, v, up, spin = 3) { const { T, d, r } = h; h.hit(); T.tone(0.6); T.push([d.x * v, up, d.z * v], [0, 0, 0]); T.body.push(T.body.parts[0], [0, 0, 0], [d.z * spin, (r() - 0.5) * spin, -d.x * spin]); BEAST.roll(h); h.at(0.2, () => T.tone(LIMP)); },
  // one with short legs would lie there as if nothing had happened: over on its side or its back with it
  roll(h) { if (h.c.kind !== 'lizard' && h.c.kind !== 'rat') return; const { T, d, r } = h, p = T.body.parts[0], a = rot(p.q, +(p.long === 0), +(p.long === 1), +(p.long == null || p.long === 2), [0, 0, 0]), s = (a[2] * d.x - a[0] * d.z > 0 ? 1 : -1) * (6 + r() * 3) * (h.c.kind === 'rat' ? 0.7 : 1); const w = a.map((v) => -v * s), up = h.c.kind === 'lizard' ? 1.7 : 1.1; for (const q of T.body.parts) { const x = q.p[0] - p.p[0], y = q.p[1] - p.p[1], z = q.p[2] - p.p[2]; T.body.push(q, [w[1] * z - w[2] * y, up + w[2] * x - w[0] * z, w[0] * y - w[1] * x], w); } },
  off(h, n, v = 2.2) { const { T, d, r } = h, L = LIMBS[h.c.kind].filter((q) => T.has(q)).map((q) => [r(), q]).sort((a, b) => b[0] - a[0]).slice(0, n).map((q) => q[1]); for (const q of L) { const p = T.part(q); T.cut(q); T.body.push(p, [d.x * v * 0.6 + (r() - 0.5) * v, 1.4 + r() * v * 0.6, d.z * v * 0.6 + (r() - 0.5) * v], [(r() - 0.5) * 12, (r() - 0.5) * 8, (r() - 0.5) * 12]); } if (L.length) h.spray(null, [], 0.8, 'off'); },
  hole(h) { h.T.crater?.(h.d, 'kinetic', 1.9 * (h.c.scale || 1)); BEAST.shot(h, shot(h) ? 3.4 : 1.6, 0.9); h.splash(1, 0.4); h.pool(0.42); return 0.7; },
  open(h) { h.T.crater?.(h.d, 'explosion', 1.25 * (h.c.scale || 1)); BEAST.shot(h, 2.5, 1.4, 5); BEAST.off(h, 1); h.splash(0.9, 0.45); h.pool(0.5); return 0.8; },
  riddled(h) { const { T, d, r } = h; T.tone(1.5); for (let i = 0; i < 4; i++) h.at(i * 0.075, () => { if (i) { h.again?.(V(...T.at)); h.sound('slap', T.at); } T.push([d.x * 0.6 + (r() - 0.5) * 0.4, 0.35, d.z * 0.6 + (r() - 0.5) * 0.4]); h.spray(null, [], 0.5); h.hit(0.8); }); h.at(0.3, () => BEAST.roll(h)); h.at(0.36, () => T.tone(LIMP)); h.pool(0.45); return 0.85; },
  halves(h) { BEAST.shot(h, 1.6, 1.1); BEAST.off(h, h.c.kind === 'scorpion' ? 3 : 1, 1.4); h.pool(0.5); return 0.85; },
  apart(h) { h.T.crater?.(h.d, 'explosion', 1.5 * (h.c.scale || 1)); BEAST.shot(h, 1.9, 2.1, 5); BEAST.off(h, 3, 2.7); h.soot(); h.at(0.5, () => h.pool(0.55)); return 0.95; },
  melted(h) { const { T } = h; T.tone(0.3); T.body.fall = 0.8; T.body.thick = 3; T.body.awake = true; h.at(0.2, () => T.tone(0.1)); h.at(1.6, () => { T.body.awake = false; T.body.thick = 0; }); h.dye(1.5, [0.052, 0.046, 0.016], 0.9); h.pool(0.4, null, 'goo', 0.55, 0.7); h.pool(0.75, null, 'goo', 1.35, 0.7); h.go = (t, dt) => { T.sunk = 0.42 * h.c.tall * 0.5 * ss(0.7, 2.2, t); T.pose(); if (h.each(0.15)) h.fume(0.3); return t > 2.3; }; return 0.95; },
  burnt(h) { const { T, d } = h; T.tone(2.5); T.push([d.x * 0.7, 0.2, d.z * 0.7]); h.at(0.35, () => { T.tone(0.05); BEAST.roll(h); }); h.dye(1.7, [0.013, 0.011, 0.01], 1); h.pool(0.6, null, 'soot', 0.3, 0.6); h.go = (t) => { if (h.each(0.1)) h.fume(0.4, 'soot'); return t > 3; }; return 0.9; },
  frozen(h) { const { T, d, r } = h; h.hold = true; h.dye(3, [0.4, 0.47, 0.52], 0.8); h.at(0.42, () => { h.hold = false; if (!h.dry) T.kind = 'ice'; T.cut(...T.body.joints.map((j) => j.name).filter((n) => !/^(sa|sb|tail2|cl2|cr2|[ab][1-4])$/.test(n))); T.tone(40); for (const p of T.body.parts) T.body.push(p, [d.x * 0.9 + (r() - 0.5) * 1.4, r() * 0.9, d.z * 0.9 + (r() - 0.5) * 1.4], [(r() - 0.5) * 6, (r() - 0.5) * 4, (r() - 0.5) * 6]); h.sound('break', T.at); h.spray(null, [], 1.1, 'cryo'); h.stain('frost', T.at[0], T.at[2], 0.6, { grow: 0.3 }); }); return 0.95; },
  current(h) { const { T, d, r } = h; T.tone(50); h.dye(1.2, [0.03, 0.026, 0.022], 0.55); h.go = (t) => { if (t < 0.32) T.push([(r() - 0.5) * 0.3, 0.05, (r() - 0.5) * 0.3], [(r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.6]); if (h.each(0.16)) h.fume(0.25, 'soot'); return t > 1.6; }; h.at(0.32, () => T.push([d.x * 0.9, 0.5, d.z * 0.9], [d.z * 3.4, 0, -d.x * 3.4])); h.at(1.1, () => T.tone(1)); return 0.9; },
  iron(h) { BEAST.shot(h, 1.3, 0.35, 2); const { T, d } = h, p = T.part('head'); if (p) T.body.push(p, [d.x * 1.4, -0.6, d.z * 1.4]); h.pool(0.3); return 0.7; },
};

// ---- one of them, being played ------------------------------------------------------------
class Show {
  constructor(E, c, end, hit) { Object.assign(this, hit); this.E = E; this.w = E.w; this.c = c; this.end = end; this.d = hit.dir; this.r = dice(end.seed); this.beast = !!c.p; this.dry = wish().wounds === 'dry'; this.t = 0; this.todo = []; this.tick = 0; this.waits = 1; this.over = false; this.hold = false; }
  begin() {
    const { E, c, end } = this, f = E.w.fight.g, opt = { seed: end.seed, dry: this.dry, posts: E.posts, inside: f.open ? null : (x, z) => f.all.has(under(x, z)) }; if (this.beast) { this.T = new (c.r ? Hide : Husk)(c, { ...opt, ends: E.ends, kind: this.dry ? 'dry' : c.kind === 'scorpion' ? 'ichor' : 'meat', shed: (L) => { const n = L.length >> 2, m = (i) => { let s = 0; for (let j = i; j < L.length; j += 4) s += L[j]; return s / n; }; this.w.gore.shed(V(m(0), m(1), m(2)), this.d, null, 'kinetic', L, { size: 0.5, cell: c.r.vox.cell, ichor: c.kind === 'scorpion' }); } }); this.T.dim(); this.waits = BEAST[end.k](this); this.at(this.waits + 0.3, () => this.T.tone(end.k === 'frozen' ? 20 : 0)); return; }
    const r = c.r; this.cubes = !!r.vox?.on; r.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); if (end.k !== 'frozen') this.letGo(); c.g.updateMatrixWorld(true); this.w.scene.attach(r.group); this.T = new Torn(r, opt); this.waits = MAN[end.k](this) ?? 1; if (end.k === 'frozen') return; for (const s of [0.95, 1.6, 2.3, 2.6]) this.at(s, () => this.sits()); if (end.k !== 'burnt') { this.at(Math.max(0.8, this.waits - 0.3), () => this.lay()); this.at(2.7, () => this.T.tone(0)); }
  }
  at(s, fn) { this.todo.push([s, fn]); this.todo.sort((a, b) => a[0] - b[0]); }
  each(s) { if (this.t - this.tick < s) return false; this.tick = this.t; return true; }
  lost() { return []; }
  // whatever goes wrong in here, nobody stands and waits for it
  step(dt) { try { this.go1(dt); } catch (e) { console.error(e); this.over = true; this.let(); } }
  go1(dt) {
    if (this.over) return; if (!this.T) { if (this.E.w.gore.wait.some((q) => q.r === this.c.r) && (this.late = (this.late || 0) + 1) < 4) return; if (this.E.began === this.w.frames) return; this.E.began = this.w.frames; this.begin(); } // the ordinary wound first, then this, and never two of them in one picture
    this.t += dt; const { T, t } = this; while (this.todo.length && this.todo[0][0] <= t) this.todo.shift()[1](); if (this.go?.(t, dt)) this.go = null; T.step(this.hold ? 0 : dt, dt); if (this.gun) { this.gun.body.step(dt); this.gun.pose(); }
    for (const h of T.body.hits) { if (h.v > 1.4 && t - (this.fell || -1) > 0.09) { this.fell = t; const k = clamp(h.v / 6, 0.12, 0.8) * clamp(Math.sqrt(h.part.m / 20), 0.35, 1); this.E.audio.thud(k); this.w.puff(h.x, 0, h.z, 3 + Math.round(k * 12), 1 + k * 1.4); } } T.body.hits.length = 0;
    const a = T.at; this.c.x = a[0]; this.c.z = a[2]; if (t >= this.waits) this.let(); if (T.still && !this.todo.length && !this.go && !T.runs && !T.dirty && t > this.waits && (!this.gun || this.gun.body.still)) this.over = true;
  }
  let() { if (this.done) { this.done(); this.done = null; } }
  dispose() { this.T?.dispose(); this.let(); this.gun?.it.removeFromParent(); }

  // ---- what the scripts say
  throw(v, up, share = {}) { const { T, d } = this; for (const p of T.body.parts) { const k = share[p.name.split('_')[0]] ?? 1; T.body.push(p, [d.x * v * k, up * k, d.z * v * k], [d.z * v * k * 0.42, 0, -d.x * v * k * 0.42]); } }
  // over they go: the upper half that way (1: with the hit, -1: against it), and down
  tip(way, v, x = this.d.x * way, z = this.d.z * way) { const { T } = this; for (const n of ['chest', 'head', 'hips']) { const k = n === 'hips' ? 0.35 : 1; T.body.push(T.part(n), [x * v * k, -0.35 * v * k, z * v * k], [z * v * k * 1.2, 0, -x * v * k * 1.2]); } }
  // on their knees: those give, and the rest of them stays up for the moment. Then they go over in one piece
  kneel(hold = 5) { const { T } = this; T.tone(LIMP, 'knee', 'shoulder', 'elbow'); T.tone(2, 'waist', 'neck'); for (const s of ['l', 'r']) { const j = T.joint(`hip_${s}`); if (j) { j.pose = [0.05, j.pose[1] * 0.5, j.pose[2] * 0.5]; j.tone = hold; } } }
  goes() { const { T } = this; T.tone(LIMP); T.tone(0.45, 'waist', 'hip'); T.tone(0.1, 'neck'); }
  // nobody is left sitting there. The way they lean already
  sits() { const { T } = this, c = T.part('chest'), p = T.part('hips'), up = rot(c.q, 0, 1, 0, [0, 0, 0]), half = c.group !== p.group; if ((half ? up[1] < 0.5 : c.p[1] < 0.36) || Math.hypot(...c.v) > 1.1) return; if (half) { this.fells(c); return; } let x = c.p[0] - p.p[0], z = c.p[2] - p.p[2], l = Math.hypot(x, z); if (l < 0.05) { x = this.d.x; z = this.d.z; l = 1; } this.tip(1, 1.5, x / l, z / l); }
  // half of somebody stands well on a flat cut, with an arm on either side. So it goes over the narrow edge, slowly: onto the back or the face, and the other way if something was in the way
  fells(c) { const { T } = this, f = rot(c.q, 0, 0, 1, [0, 0, 0]), l = Math.hypot(f[0], f[2]) || 1, way = (this.felt ??= f[0] * this.d.x + f[2] * this.d.z > 0 ? 1 : -1); this.felt = -way; T.tone(LIMP, 'neck', 'shoulder', 'elbow'); T.body.tilt = { part: c, x: (f[0] / l) * way, z: (f[2] / l) * way }; T.body.wake(); }
  // how somebody lies when nothing holds them any more: long, one leg a little bent, the arms somewhere beside them and never up in the air
  lay(tone = 0.16) {
    const { T, r } = this, q = r() < 0.5 ? 'l' : 'r', set = (n, tone, x, y = 0, z = 0) => { const j = T.joint(n); if (!j) return; const p = [x, y, z]; for (let i = 0; i < 3; i++) p[i] = clamp(p[i], j.lo[i], j.hi[i]); j.pose = p; j.tone = tone; }; set('waist', tone, 0.05 + r() * 0.2, (r() - 0.5) * 0.7, (r() - 0.5) * 0.3); set('neck', tone * 0.7, 0.1 + r() * 0.3, (r() - 0.5) * 1.5, (r() - 0.5) * 0.4);
    for (const s of ['l', 'r']) { const m = s === 'l' ? 1 : -1, bent = s === q ? 0.3 + r() * 0.7 : r() * 0.15; set(`hip_${s}`, tone, -bent * 0.6, m * (0.1 + bent * 0.4), m * (0.06 + r() * 0.25)); set(`knee_${s}`, tone, 0.1 + bent * 1.1); set(`shoulder_${s}`, tone * 0.8, 0.1 - r() * 0.35, 0, m * (0.2 + r() * 1.1)); set(`elbow_${s}`, tone * 0.6, -0.15 - r() * 0.9); }
  }
  fling(n, v, spin = 8) { const { T, r } = this, g = T.part(n).group; for (const p of T.body.parts) if (p.group === g) T.body.push(p, v.toArray(), [(r() - 0.5) * spin * 2, (r() - 0.5) * spin, (r() - 0.5) * spin * 2]); }
  // what comes out of them: the cubes that are gone, and crumbs. on: the part of the body it is, L: what take() has written down
  spray(on, L = [], k = 1, type = 'kinetic') {
    const { T, d } = this, p = on ? T.part(on).p : T.at, at = V(p[0], p[1], p[2]); if (Array.isArray(L) && this.lastLost !== L && L.length && on) { this.lastLost = L; const o = []; for (let i = 0; i < L.length; i += 2) { T.out(on, L[i], O.position); o.push(O.position.x, O.position.y, O.position.z, L[i + 1]); } L = o; } else L = [];
    this.w.gore.shed(at, d, null, type, L, { size: Math.min(1, k * 0.42), cell: this.c.r?.vox?.cell || (this.beast ? 0.02 : 0.026), robot: false, ichor: this.c.kind === 'scorpion' });
  }
  hit(k = 1) { const p = this.to || V(...this.T.at), r = this.r; this.T.hit(V(p.x - this.d.x * 0.12 + (r() - 0.5) * 0.14, p.y + (r() - 0.5) * 0.08, p.z - this.d.z * 0.12 + (r() - 0.5) * 0.14), 0.11 * k * (this.c.scale || 1)); }
  soot(from, k = 1) { if (this.beast) { this.dye(9, [0.03, 0.026, 0.022], 0.6); return; } this.T.scorch(this.T.into('chest', from.x, from.y, from.z), k); }
  dye(speed, c, share) { const p = this.T.at; this.T.paint(V(p[0] - this.d.x * 0.3, p[1], p[2] - this.d.z * 0.3), speed, new THREE.Color(...c), this.dry && c[1] > 0.1 ? share * 0.6 : share); }
  fume(k, kind = 'dust') { const { T, r } = this, L = T.body.parts, p = L[Math.floor(r() * L.length)].p; this.w.dirt.p._emit(p[0] + (r() - 0.5) * 0.2, p[1] + 0.08, p[2] + (r() - 0.5) * 0.2, (r() - 0.5) * 0.25, 0.35 + r() * 0.4, (r() - 0.5) * 0.25, 0.9 + r() * 0.8, k * (0.8 + r() * 0.7), kind === 'soot' ? 0 : 1, 0); }
  sound(k, p) { const A = this.E.audio, at = { x: p[0], y: p[1], z: p[2] }; if (k === 'slap') A.hitRider(at, true); else if (k === 'bite') play('bite'); else if (k === 'break') { A.hit('wall', 0.3); A.thud(0.6); } }
  stain(kind, x, z, R, o = {}) { if (this.dry && kind === 'blood') return; this.E.stains.add(kind === 'blood' && this.c.kind === 'scorpion' ? 'ichor' : kind, x, z, R, { seed: this.r(), ...o }); }
  // drops on the ground behind them, once they have had time to land. far: metres, R: how wide
  splash(far, R, d = this.d) { const p = this.beast ? this.T.at : this.T.part('chest').p, x = p[0], z = p[2]; this.at(0.3, () => this.stain('blood', x + d.x * far * 0.75, z + d.z * far * 0.75, R * 1.3, { drops: 1, yaw: Math.atan2(d.x, d.z), long: 1 + far * 0.35, grow: 0.12 })); }
  // and what runs out of them, where they lie. It starts when that part of them is down
  pool(R, on = 'chest', kind = 'blood', soon = 0, grow = 2.2) { const T = this.T, p = this.beast ? T.body.parts[0] : T.part(on), wait = () => { if (!T.still && kind === 'blood' && (p.p[1] > 0.42 || Math.hypot(p.v[0], p.v[2]) > 0.6) && this.t < 3) { this.at(this.t + 0.1, wait); return; } this.stain(kind, p.p[0], p.p[2], R, { grow, seed: this.r() }); }; this.at(soon || 0.25, wait); }
  // whatever they had in their hand falls by itself
  letGo() {
    const c = this.c, w = this.w, it = c.fists && !c.arm ? c.iron : c.gun && !c.arm && !c.fists ? c.gun.group : null; if (c.iron && c.iron !== it) c.iron.visible = false; if (!it) return; c.g.updateMatrixWorld(true); const q0 = it.getWorldQuaternion(new THREE.Quaternion()), B = new THREE.Box3(), inv = it.matrixWorld.clone().invert(), M = new THREE.Matrix4(); let some = false; it.traverse((o) => { if (!o.isMesh || !o.visible || o.material.transparent) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); B.union(o.geometry.boundingBox.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld))); some = true; }); if (!some) return;
    const s = it.getWorldScale(V()), m = B.getCenter(V()).multiply(s), h = B.getSize(V()).multiply(s).multiplyScalar(0.5), at = m.clone().applyQuaternion(q0).add(it.getWorldPosition(V())), pts = corners((f) => { for (const x of [-h.x, h.x]) for (const y of [-h.y, h.y]) for (const z of [-h.z, h.z]) f(x, y, z); }); w.scene.attach(it); const p = { m: 3, box: h.toArray().map((v) => Math.max(0.015, v)), pts, reach: reachOf(pts), p: at.toArray(), q: q0.toArray(), bounce: 0.2, grip: 0.7 }, body = new Tumble({ parts: [p], posts: this.E.posts }), r = this.r; body.push(p, [this.d.x * 0.7 + (r() - 0.5) * 0.8, 0.5, this.d.z * 0.7 + (r() - 0.5) * 0.8], [(r() - 0.5) * 4, (r() - 0.5) * 4, (r() - 0.5) * 4]);
    const e = V(), q = new THREE.Quaternion(); this.gun = { body, it, pose() { q.set(...p.q); it.quaternion.copy(q); it.position.copy(e.copy(m).negate().applyQuaternion(q)).add(e.set(...p.p)); } };
  }
}

export class Endings {
  constructor(w, audio) {
    this.w = w; this.audio = audio; this.live = []; this.slow = null; const f = w.fight.g; this.posts = [...f.tall].map((h) => [...spot(h), 0.6, 3]).concat([...f.low].map((h) => [...spot(h), 0.55, 0.8])); this.stains = new Stains(w.scene); w.disp.push(this.stains); // what animals look like where something came off. Drawn once while loading, so that nothing has to be built when it is needed
    this.ends = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 }); w.disp.push(this.ends); if (w.cast.some((c) => c.p)) { this.first = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), this.ends); this.first.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); this.first.frustumCulled = false; this.first.receiveShadow = true; this.first.position.y = -2; w.disp.push(this.first.geometry); w.scene.add(this.first); }
    this.off = wish().wounds === 'off'; this.queue = this.off ? [] : w.cast.filter((c) => c.a.i >= 0).slice(); this.press = (e) => { if (!e.repeat) this.skip(); }; window.addEventListener('pointerdown', this.press, true); window.addEventListener('keydown', this.press, true);
  }
  dispose() { window.removeEventListener('pointerdown', this.press, true); window.removeEventListener('keydown', this.press, true); for (const s of this.live) s.dispose(); this.live.length = 0; }

  show(c, end, hit) {
    if (this.off || !end || c.lying || c.away) return false; if (!c.p && !c.r.vox?.on && !THROWN.has(end.k)) return false; if (c.p && !BEAST[end.k]) return false; const s = new Show(this, c, end, { ...hit, dir: hit.dir.clone().setY(0).normalize() }); c.lying = true; c.upT = 0; c.show = s; this.live.push(s);
    this.wait = new Promise((done) => { s.done = done; }); const still = this.w.still || this.w.rate > 1; this.slow = still ? null : { t: 0, a: end.last ? 0.95 : 0.5, b: end.last ? 1.6 : 0.9 }; this.since = 0; if (!end.last) { this.close = true; this.w.closeT = Math.max(this.w.closeT, 0.45); } return true;
  }
  // real seconds: the curve of the slowing down, and getting one body ready at a time while there is nothing else to do
  frame(dt) {
    this.since += dt; const S = this.slow, w = this.w; if (this.first && (this.n = (this.n || 0) + 1) > 4) { this.first.removeFromParent(); this.first = null; } if (S) { S.t += dt; const k = SLOW + (1 - SLOW) * ss(S.a, S.b, S.t); if (k >= 0.99 || w.rate > 1) { this.slow = null; w.slowT = 0; } else { w.slowK = k; w.slowT = 0.2; } }
    const c = this.queue.shift(); if (c) { if (!c.p) prepare(c.r); else { prepareHusk(c); if (c.r) prepareHide(c.r); } } this.stains.step(dt * (S ? w.slowK : 1));
  }
  // the ground as it was. For the sandbox
  clear() { for (const s of this.live) s.let(); this.live.length = 0; this.stains.clear(); this.wait = null; this.slow = null; this.w.slowT = 0; }
  async rest(s) { if (!this.wait) return this.w.wait(s); const p = this.wait; await p; if (this.wait !== p) return null; this.wait = null; if (this.close) { this.close = false; if (this.w.closeT < 0.5) this.w.closeT = 0; } return null; }
  skip() { if (!this.wait || this.since < 0.25) return; this.slow = null; this.w.slowT = 0; for (const s of this.live) s.let(); }
}

// ---- on the ground --------------------------------------------------------------------------
// All of it is one draw call, there from the start with nothing in it, so that it is built while loading
const ROOM = 18, KIND = { blood: [0.03, 0.0068, 0.005, 0.55, 0], ichor: [0.07, 0.062, 0.016, 0.45, 0], goo: [0.047, 0.044, 0.014, 0.32, 0], soot: [0.014, 0.012, 0.011, 1, 1], frost: [0.3, 0.34, 0.37, 0.8, 1] }; // colour, how rough, 1: a soft edge
class Stains {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = (this.mat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.how = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4); this.what = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 2), 2); g.setAttribute('aHow', this.how); g.setAttribute('aWhat', this.what); this.how.setUsage(THREE.DynamicDrawUsage);
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aHow; attribute vec2 aWhat; varying vec2 vAt; flat varying vec4 vHow; flat varying vec2 vWhat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt=position.xz; vHow=aHow; vWhat=aWhat;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vAt; flat varying vec4 vHow; flat varying vec2 vWhat; float sH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float sN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sH(i),sH(i+vec2(1,0)),f.x),mix(sH(i+vec2(0,1)),sH(i+vec2(1,1)),f.x),f.y); } float sThin;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q=vAt; float s=vHow.x*61., n=sN(q*3.1+s)*.6+sN(q*8.3+s*1.7)*.28+sN(q*21.+s)*.12, d=length(q), a; // vHow: seed, how far it has grown, drops, strength
          float body=vHow.y*(.52+.62*(n-.42)); if(vHow.z>.5) body*=.2+.34*sN(q*5.+s); a=1.-smoothstep(body-mix(.035,.3,vWhat.y),body+mix(.012,.12,vWhat.y),d);
          for(int k=0;k<2;k++){ float w=k==0?6.5:13.; vec2 c=q*w+s*(1.+float(k)), i=floor(c), o=vec2(sH(i+3.1),sH(i+7.7))-.5, e=c-i-.5-o*.55; float far=length((i+.5+o*.55-s*(1.+float(k)))/w), z=sH(i+11.)*mix(.16,.34,vHow.z)*(1.-smoothstep(.35,1.,far)); if(sH(i+19.)<mix(.16,.62,vHow.z)*(1.-far*.55)&&far<vHow.y*1.02) a=max(a,(1.-smoothstep(z-.09,z,length(e)))*(1.-vWhat.y)); }
          a*=1.-smoothstep(.93,1.,d); sThin=smoothstep(.9,.25,d/max(body,.01)); diffuseColor.rgb*=mix(1.35,.8,sThin)*(.86+.28*n); diffuseColor.a=a*vHow.w; if(diffuseColor.a<.01) discard; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(min(1.,vWhat.x+.35),vWhat.x,sThin);');
    };
    m.customProgramCacheKey = () => 'stains'; this.mesh = new THREE.InstancedMesh(g, m, ROOM); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 0.5; O.scale.setScalar(0); O.position.set(0, -5, 0); O.updateMatrix(); for (let i = 0; i < ROOM; i++) { this.mesh.setMatrixAt(i, O.matrix); this.mesh.setColorAt(i, new THREE.Color(0, 0, 0)); } scene.add(this.mesh); this.n = 0; this.live = [];
  }
  add(kind, x, z, R, { seed = 0, drops = 0, yaw = 0, long = 1, grow = 1.5 } = {}) {
    const K = KIND[kind], i = this.n++ % ROOM; O.position.set(x, 0.012 + i * 0.0006, z); O.rotation.set(0, drops ? yaw : seed * 6.283, 0); O.scale.set(R, 1, R * (drops ? long : 1)); O.updateMatrix(); this.mesh.setMatrixAt(i, O.matrix); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.setColorAt(i, new THREE.Color(K[0], K[1], K[2])); this.mesh.instanceColor.needsUpdate = true;
    this.what.setXY(i, K[3], K[4]); this.what.needsUpdate = true; this.how.setXYZW(i, seed, 0, drops, kind === 'frost' ? 0.42 : kind === 'soot' ? 0.8 : 0.94); this.how.needsUpdate = true; this.live = this.live.filter((q) => q.i !== i); this.live.push({ i, t: 0, grow });
  }
  clear() { this.live.length = 0; for (let i = 0; i < ROOM; i++) this.how.setW(i, 0); this.how.needsUpdate = true; }
  step(dt) { if (!this.live.length) return; for (const q of this.live) { q.t += dt; this.how.setY(q.i, 1 - Math.exp((-q.t / q.grow) * 2.4)); } this.how.needsUpdate = true; this.live = this.live.filter((q) => q.t < q.grow * 2.2); }
  dispose() { this.mesh.dispose(); this.mat.dispose(); }
}
