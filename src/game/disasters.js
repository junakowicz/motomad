import * as THREE from 'three';
import { S, COL, hex } from './kit.js';
import { machineFace, ring, CYAN, AMBER, VOIDBLACK } from './relics.js';
import { shared } from './materials.js';

// ---------------------------------------------------------------------------
// Disasters — the big things that come down on particular roads (events.js says
// which). setpieces.js picks the place, starts them in front of the player,
// does the collisions and tells the other riders. Each one here says how it is
// built, where it fits, and how it moves.
//   go round it     tree turbine pylon idol   hinged at the foot, over they go
//                   boxes   a stack of containers walks off its corner
//                   slide   the hillside lets go
//                   sink    half the road drops into a hole
//   go under it     crane   the jib swings down; the way is beneath it
//   mind the time   train   the whole road is shut until its tail is past
//                   twister crosses the road; go behind it
// Local frame of a site: x to the left of the road, y up, z the way we ride.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], rr = (r, a, b) => a + (b - a) * r();
const RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.steel };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = V();

const bare = (g) => g.children[0].children[0]; // the one mesh inside a built group
// tapering limb from A to B
function limb(K, A, B, r0, r1, seg, o) { const x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], L = Math.hypot(x, y, z); if (L > 0.02) K.at(A[0], A[1], A[2], Math.atan2(x, z), () => K.lathe('kit', [[r0, -r0 * 0.3], [r1, L]], seg, { cap: false, ...o }), Math.acos(y / L)); }
// square lattice mast between two heights
function lattice(K, y0, y1, w0, w1, n, t, o) {
  const P = (i, y) => { const w = w0 + (w1 - w0) * ((y - y0) / (y1 - y0)); return [[w, w], [-w, w], [-w, -w], [w, -w]][i % 4]; };
  for (let k = 0; k < n; k++) { const a = y0 + (y1 - y0) * k / n, b = y0 + (y1 - y0) * (k + 1) / n; for (let i = 0; i < 4; i++) { const p = P(i, a), q = P(i, b), s = P(i + 1, a), u = P(i + 1, b); K.beam([p[0], a, p[1]], [q[0], b, q[1]], t, o); K.beam([p[0], a, p[1]], [u[0], b, u[1]], t * 0.55, o); K.beam([s[0], a, s[1]], [q[0], b, q[1]], t * 0.55, o); K.beam([q[0], b, q[1]], [u[0], b, u[1]], t * 0.55, o); } }
}

const lamp = (K, x, y, z) => K.lathe('kit', [[0.2, 0], [0.24, 0.2], [0.02, 0.42]], 10, { x, y, z, col: hex(0xff2a14), surf: [0.5, 0, 0, 12] });

// ---- hinged at the foot -----------------------------------------------------------
const PUSH = 1.5 * 9.81 * 1.5; // a long rod on a hinge, hurried a little
// where a rod of length H comes to rest if its tip is to reach `lat`: the first ground it touches, and how high that leaves the tip
function lie(sp, s, side, H, lat, foot, rest) {
  const base = sp.at(s, side * (H + lat)), py = base.y + foot; let end = 9;
  for (let i = 4; i <= 12; i++) { const d = H * i / 12, q = sp.at(s, side * (H + lat - d)); end = Math.min(end, Math.PI / 2 + Math.asin(clamp((py - q.y - rest) / d, -0.6, 0.6))); }
  return { base, py, end, high: py + Math.cos(end) * H - rest - sp.t.heightAt(s) };
}
const hinge = ({ H, lat, foot, rest, r, crown = 0, wide = 4, ...more }) => ({
  reach: H + 4, H, lat,
  fits(sp, s, side) { const q = lie(sp, s, side, H, side ? lat * sp.t.halfWidth : 0, foot, rest); return q.high < 0.9 && q.high > -1.5; },
  place(sp, p) {
    const hw = sp.t.halfWidth, sg = p.side, q = lie(sp, p.s, sg, H, lat * hw, foot, rest), tip = sp.at(p.s, sg * lat * hw), [stump, shaft] = sp.parts[p.kind];
    p.gap = -sg * hw * 0.56; p.near = p.s - wide; p.far = p.s + wide; p.end = q.end; p.th = 0.015; p.w = 0; stump.position.set(q.base.x, q.base.y, q.base.z); shaft.position.set(q.base.x, q.py, q.base.z);
    stump.rotation.y = Math.atan2(tip.x - q.base.x, tip.z - q.base.z); shaft.rotation.set(p.th, stump.rotation.y, 0, 'YXZ'); p.lead = sp.fallTime(q.end, H) + 1.35; this.dress?.(sp, p, shaft, stump);
  },
  start(sp, p) { const b = sp.parts[p.kind][0].position; p.w = 0.13; sp.g.audio.omen(b, this.voice || 'groan'); sp.dust(b, 8, 1.4); sp.g.smoke.haze({ x: b.x, y: b.y + 1, z: b.z }, 6, 2, 1.2); },
  step(sp, p, dt) {
    const o = sp.parts[p.kind][1], g = sp.g;
    if (!p.down) {
      p.w += (PUSH / H) * Math.sin(p.th) * dt; p.th += p.w * dt; if (Math.random() < dt * 12) sp.dust(o.position, 1, 0.8);
      if (p.th >= p.end) {
        p.th = p.end; p.down = 1e-4; o.rotation.x = p.th; o.updateMatrixWorld(); const v = V(), m = sp.at(p.s, 0);
        for (let i = 1; i <= 9; i++) { v.set(0, H * i / 9, 0).applyMatrix4(o.matrixWorld); sp.dust({ x: v.x, y: v.y - rest, z: v.z }, 5, 1.3); if (i % 3 === 0) { g.wreckage.blast({ x: v.x, y: v.y, z: v.z }, v.y - rest, 0.3); g.air.hit(v, 0.6); } }
        g.audio.explosion({ x: m.x, y: m.y, z: m.z }, this.weight || 1.6, 'collapse'); sp.quake(m.x, m.z, (this.weight || 1.6) * 0.55); sp.mow(o.position, v.set(0, H, 0).applyMatrix4(o.matrixWorld), r + 1.6 + crown * 0.5); g.fx.rippleAt({ x: m.x, y: m.y + 1, z: m.z }, g.camera, 0.7); this.land?.(sp, p, o);
      }
    } else p.down += dt;
    o.rotation.x = p.th - (p.down ? 0.03 * Math.exp(-p.down * 5) * Math.abs(Math.sin(p.down * 11)) : 0); o.updateMatrixWorld(); this.live?.(sp, p, dt, o);
    p.solids.push({ a: V().applyMatrix4(o.matrixWorld), b: V(0, H - 0.6, 0).applyMatrix4(o.matrixWorld), r });
    if (crown) p.solids.push({ a: V(0, H * 0.66, 0).applyMatrix4(o.matrixWorld), b: V(0, H - crown * 0.4, 0).applyMatrix4(o.matrixWorld), r: crown });
  },
  ...more,
});

// in SPOREWOOD it is a parasol that never opened: snakeskin leg, scaly head, a soft foot that has rotted through
function drumstick(make, r) {
  const skin = { surf: [0.86, 0, 0, 0] }, bone = hex(0xa28c64), dark = hex(0x5d412a), pale = hex(0xb4a88e), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const stump = make((K) => { K.lathe('kit', [[4.1, -1.2], [3.3, 0.05], [2.5, 0.9], [1.9, 1.35], [1.3, 0.9], [0.02, 0.7]], 20, { col: mul(dark, 0.9), ...skin }); for (let i = 0; i < 40; i++) { const a = rr(r, 0, TAU), q = rr(r, 1.2, 2.1); K.beam([Math.cos(a) * q, 0.7, Math.sin(a) * q], [Math.cos(a) * q * 1.2, rr(r, 1.4, 2.5), Math.sin(a) * q * 1.2], rr(r, 0.06, 0.16), { t2: 0.03, col: mul(pale, rr(r, 0.6, 1)), ...skin }); } for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; K.rock(rr(r, 0.25, 0.6), r, { x: Math.cos(a) * 3.6, y: 0, z: Math.sin(a) * 3.6, col: hex(0x3d3524), surf: S.rock }); } });
  const shaft = make((K) => {
    const bend = (y) => [Math.sin(y * 0.13 + 1) * 0.7 - 0.59, y, Math.sin(y * 0.18) * 0.45], rad = (y) => 1.0 - y * 0.011 + 0.55 * Math.exp(-y * 0.7);
    for (let y = 0, i = 0; y < 21; y += 0.75, i++) limb(K, bend(y), bend(y + 0.79), rad(y) * (i % 2 ? 1.05 : 1), rad(y + 0.75) * (i % 2 ? 0.98 : 1.04), 14, { col: mul(mix(bone, dark, i % 2 ? 0.62 : 0.05), rr(r, 0.85, 1.1)), ...skin }); // cracked into bands as it stretched
    for (let i = 0; i < 30; i++) { const a = r() * TAU; K.beam([Math.cos(a) * 1.2, 0.2, Math.sin(a) * 1.2], [Math.cos(a) * 1.5, rr(r, -1.6, -0.4), Math.sin(a) * 1.5], rr(r, 0.06, 0.18), { t2: 0.03, col: mul(pale, rr(r, 0.6, 1)), ...skin }); }
    const [tx, , tz] = bend(19); K.lathe('kit', [[1.15, 17.6], [1.9, 17.2], [2.05, 17.5], [1.15, 18.2]], 20, { x: tx, z: tz, col: pale, ...skin, cap: false, inner: true }); // the ring
    const head = [[1.0, 19.6], [2.5, 19.0], [2.95, 19.5], [3.1, 20.8], [3.02, 22.2], [2.72, 23.7], [2.2, 25.2], [1.55, 26.4], [1.0, 27.1], [0.78, 27.5], [0.6, 27.95], [0.05, 28.2]], at = (y) => { for (let i = 3; i < head.length; i++) if (y <= head[i][1]) { const [q0, a] = head[i - 1], [q1, b] = head[i]; return [q0 + (q1 - q0) * (y - a) / (b - a), Math.atan2(q0 - q1, b - a)]; } return [0.1, 1.2]; };
    for (let i = 0; i + 1 < head.length; i++) K.lathe('kit', [head[i], head[i + 1]], 30, { x: tx, z: tz, col: mix(bone, dark, clamp((head[i][1] - 20) / 8, 0, 1) * 0.8), ...skin, cap: i + 2 === head.length }); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; K.beam([tx + Math.cos(a) * 1.05, 19.62, tz + Math.sin(a) * 1.05], [tx + Math.cos(a) * 2.5, 19.0, tz + Math.sin(a) * 2.5], 0.06, { t2: 0.14, col: mul(pale, 0.7), ...skin }); }
    for (let y = 19.7, k = 0; y < 27.2; y += 0.42, k++) { const [q, lean] = at(y), n = Math.round(q * 6.4), t = (y - 19.7) / 7.5; for (let i = 0; i < n; i++) { if (r() < 0.2 - t * 0.2) continue; const a = (i + (k % 2) * 0.5 + rr(r, -0.2, 0.2)) / n * TAU, w = rr(r, 0.3, 0.52) * (0.75 + t * 0.5); K.at(tx + Math.sin(a) * q, y, tz + Math.cos(a) * q, a, () => K.box('kit', w * 1.5, w, 0.08, { z: 0.11, rx: -lean + 0.26, rz: Math.PI + rr(r, -0.3, 0.3), col: mul(mix(dark, bone, rr(r, 0, 0.35) * (1 - t)), rr(r, 0.7, 1.1)), ...skin, taper: 0.3 })); } } // the skin tears into rows of flakes, closed at the knob
  });
  return [stump, shaft];
}

// a dead giant: root plate, bent trunk, a crown of broken limbs
const LEAFY = new Set(['valley', 'isla', 'kampong', 'mangrove']);
const tree = hinge({
  H: 27, lat: 0.16, foot: 1.15, rest: 1.1, r: 1.2, crown: 3, wide: 7, weight: 1.5,
  build(sp, make, r) {
    this.say = sp.t.def.id === 'sporewood' ? 'MUSHROOM COMING DOWN' : 'TREE COMING DOWN'; if (sp.t.def.id === 'sporewood') return drumstick(make, r);
    const id = sp.t.def.id, burnt = id === 'firebreak', snow = id === 'ascent', bark = { col: burnt ? hex(0x15110e) : hex(snow ? 0x54483e : 0x4e3f31), surf: [0.95, 0, 0, 0] }, leaf = LEAFY.has(id), greens = [0x3c4a22, 0x4c5a2a, 0x5a6230, 0x2f3d1f, 0x6b6433].map(hex);
    const stump = make((K) => { K.lathe('kit', [[4.3, -1.2], [3.7, 0.05], [2.7, 0.75], [1.2, 0.95], [0.02, 0.9]], 20, { col: hex(0x3b2e22), surf: S.rock }); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, q = rr(r, 2.1, 3.9); K.rock(rr(r, 0.3, 0.75), r, { x: Math.cos(a) * q, y: 0.05 + Math.max(0, 3.6 - q) * 0.5, z: Math.sin(a) * q, col: hex(0x4a3a2a), surf: S.rock }); } });
    const shaft = make((K) => {
      const bend = (y) => [Math.sin(y * 0.16 + 1) * 0.75 - 0.6, y, Math.sin(y * 0.21) * 0.5], rad = (y) => 1.35 * Math.pow(1 - y / 31, 0.85) + 0.5 * Math.exp(-y * 1.1);
      for (let y = 0; y < 26; y += 2) limb(K, bend(y), bend(y + 2.05), rad(y), rad(y + 2), 12, bark);
      K.lathe('kit', [[0.4, -1.1], [2.5, -0.7], [2.9, -0.2], [1.6, 0.25]], 18, { col: hex(0x3b2e22), surf: S.rock });
      for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + rr(r, -0.2, 0.2), c = Math.cos(a), s = Math.sin(a), L = rr(r, 2.4, 4.1); limb(K, [c, -0.2, s], [c * L * 0.6, -0.5, s * L * 0.6], 0.42, 0.24, 6, bark); limb(K, [c * L * 0.6, -0.5, s * L * 0.6], [c * L, rr(r, -1.6, 0.3), s * L], 0.24, 0.05, 5, bark); }
      const twig = (A, d, len, rd, n) => {
        const l = Math.hypot(...d), B = d.map((v, i) => A[i] + v / l * len); if (B[1] > 28.4) return; limb(K, A, B, rd, rd * 0.55, n > 1 ? 7 : 4, bark);
        if (n > 0) for (let i = 0; i < (n > 1 ? 4 : 3); i++) { const t = rr(r, 0.45, 1), P = A.map((v, j) => v + (B[j] - v) * t); twig(P, [d[0] / l + rr(r, -0.85, 0.85), d[1] / l * 0.8 + rr(r, -0.5, 0.6), d[2] / l + rr(r, -0.85, 0.85)], len * rr(r, 0.45, 0.7), rd * 0.5, n - 1); }
        else if (leaf) for (let i = 0; i < 9; i++) { const k = rr(r, 0.2, 1.1), P = A.map((v, j) => v + (B[j] - v) * k + rr(r, -0.45, 0.45)), a = r() * TAU, w = rr(r, 0.16, 0.34), c = Math.cos(a) * w, s = Math.sin(a) * w, h = rr(r, -0.2, 0.2); K.quad('kit', [P[0] - c, P[1] - h, P[2] - s], [P[0] - s, P[1] + 0.2, P[2] + c], [P[0] + c, P[1] + h, P[2] + s], [P[0] + s, P[1] - 0.2, P[2] - c], mul(greens[Math.floor(r() * 5)], rr(r, 0.7, 1.2)), [0.9, 0, 0, 0]); }
      };
      for (let i = 0; i < 15; i++) { const y = 10 + i * 1.12, a = i * 2.4 + rr(r, -0.4, 0.4), P = bend(y); twig(P, [Math.cos(a), rr(r, 0.35, 0.8), Math.sin(a)], rr(r, 4.6, 7.2) * (1 - (y - 10) / 34), rad(y) * 0.5, 2); }
      if (id === 'mangrove' || id === 'kampong') for (let i = 0; i < 26; i++) { const y = rr(r, 7, 24), a = r() * TAU, P = bend(y), L = rr(r, 1.5, 5); K.quad('kit', [P[0] + Math.cos(a) * 1.3, y, P[2] + Math.sin(a) * 1.3], [P[0] + Math.cos(a) * 1.3 + 0.22, y, P[2] + Math.sin(a) * 1.3], [P[0] + Math.cos(a) * 1.4 + 0.12, y - L, P[2] + Math.sin(a) * 1.4], [P[0] + Math.cos(a) * 1.4, y - L, P[2] + Math.sin(a) * 1.4], hex(0x3e4a26), S.cloth); }
    });
    return [stump, shaft];
  },
  say: 'TREE COMING DOWN', voice: 'wood',
  live(sp, p, dt, o) { // the burnt one is still burning inside
    if (sp.t.def.id === 'firebreak' && sp.near(p, 260)) { const v = V(R(-1, 1), R(4, 26), R(-1, 1)).applyMatrix4(o.matrixWorld); if (Math.random() < dt * 40) sp.g.storm.ember(v.x, v.y, v.z, R(-1, 1), R(1, 4), R(-1, 1), 1); if (Math.random() < dt * 6) sp.g.smoke.spawn({ x: v.x, y: v.y, z: v.z }, 0.5); }
    else if (!p.down && LEAFY.has(sp.t.def.id) && p.th > 0.3 && Math.random() < dt * 40) { const v = V(R(-5, 5), R(12, 27), R(-5, 5)).applyMatrix4(o.matrixWorld); sp.dust({ x: v.x, y: v.y, z: v.z }, 1, 0.35); }
  },
  land(sp, p, o) { if (sp.t.def.id === 'firebreak') for (let i = 0; i < 9; i++) { const v = V(R(-0.8, 0.8), 4 + i * 2.4, -0.9).applyMatrix4(o.matrixWorld); sp.fires.add(v.x, v.y - 0.3, v.z, R(1.1, 2.2), 1.1); } },
});

// the rotor is still turning when the tower gives; the first blades to reach the road break off
const BLADE = 17;
const turbine = hinge({
  H: 42, lat: 0.5, foot: 1.6, rest: 1.35, r: 1.35, wide: 15, weight: 1.9,
  build(sp, make, r) {
    const w = { col: hex(0xb4b2a8), surf: S.paint }, stump = make((K) => { K.lathe('kit', [[4.4, -5], [4.2, 0.5], [2.6, 0.8]], 22, { col: COL.concD }); K.lathe('kit', [[2.2, 0.6], [2.1, 1.7]], 22, { ...w, inner: true, bite: (a, q, k) => Math.sin(k * 2.3) > 0.35 }); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; K.box('kit', 0.16, 0.5, 0.16, { x: Math.cos(a) * 2.35, y: 0.7, z: Math.sin(a) * 2.35, ...RUST }); } });
    const tower = make((K) => {
      K.lathe('kit', [[2.05, 0], [1.75, 12], [1.45, 27], [1.15, 41]], 22, { ...w, inner: true, cap: false }); for (const y of [12, 27]) K.lathe('kit', [[2.02 - y * 0.018, 0], [2.02 - y * 0.018, 0.35]], 22, { y, ...RUST, cap: false });
      K.box('kit', 8.2, 2.7, 2.8, { y: 40.4, x: -0.6, ...w }); K.box('kit', 1.5, 1.2, 2.2, { y: 43, x: -3.4, ...RUST }); if (sp.night) lamp(K, 1, 43.3, 0); K.box('kit', 0.95, 2.1, 0.12, { y: 0.6, z: -2.02, col: COL.dark, surf: S.rust }); for (let y = 3; y < 40; y += 1.2) K.box('kit', 0.5, 0.05, 0.05, { y, z: -2.12 + y * 0.022, ...RUST });
    });
    const rotor = new THREE.Group(), blades = []; rotor.add(make((K) => K.lathe('kit', [[1.5, 0], [1.45, 1.1], [0.9, 2.1], [0.1, 2.5]], 18, { ...w, rz: -Math.PI / 2 })));
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group(); b.rotation.x = i / 3 * TAU; rotor.add(b);
      const inner = make((K) => { K.box('kit', 0.75, 1.6, 0.9, { y: 0.7, x: 1, ...w }); K.box('kit', 0.4, 4.3, 2.2, { y: 1.9, x: 1, ry: 0.25, taper: 0.93, ...w }); for (let k = 0; k < 5; k++) K.beam([1 + rr(r, -0.15, 0.15), 6, rr(r, -0.8, 0.8)], [1 + rr(r, -0.5, 0.5), rr(r, 6.4, 7.6), rr(r, -1, 1)], 0.07, { col: COL.cream, surf: S.cloth }); });
      const outer = make((K) => { K.box('kit', 0.38, BLADE - 6.2, 2.0, { y: 6.2, x: 1, ry: 0.25, taper: 0.3, ...w }); if (i === 0) K.box('kit', 0.36, 2, 1.2, { y: 12.5, x: 1, ry: 0.25, taper: 0.9, col: COL.red, surf: S.paint }); }); b.add(inner, outer); blades.push(outer);
    }
    rotor.position.set(3.6, 41.8, 0); const shaft = new THREE.Group(); shaft.add(tower, rotor); shaft.userData = { rotor, blades }; const shards = blades.map((b) => { const g = b.clone(); return g; });
    return [stump, shaft, ...shards];
  },
  say: 'WIND TURBINE COMING DOWN',
  dress(sp, p, shaft) { p.a = R(0, TAU); p.spin = 1.5; p.T = p.lead - 1.35; p.fly = [null, null, null]; shaft.userData.blades.forEach((b) => (b.visible = true)); for (let i = 0; i < 3; i++) sp.parts.turbine[2 + i].visible = false; shaft.userData.rotor.rotation.x = p.a; shaft.scale.x = p.side; sp.parts.turbine[0].scale.x = p.side; },
  idle(sp, p, dt) { p.a += p.spin * dt; sp.parts.turbine[1].userData.rotor.rotation.x = p.a; },
  live(sp, p, dt, o) {
    const { rotor, blades } = o.userData, W = (x, y) => V(x, y, 0).applyMatrix4(o.matrixWorld), lay = Math.PI + 0.12; // ends with one blade up in the air like a fin
    if (!p.down) { if (p.rate === undefined) { const full = ((lay - Math.PI / 2 + TAU / 6 - p.a) % TAU + TAU) % TAU; let turn = full + TAU; if (turn / p.T < 1.7) turn += TAU; p.rate = turn / p.T; } p.a += p.rate * dt; } else if (p.rate) { const third = TAU / 3, k = lay - Math.PI / 2 + third / 2; p.settle = k + Math.round((p.a - k) / third) * third; p.over = p.a - p.settle; p.rate = 0; } // the ground stops it one blade up, whenever it lands
    rotor.rotation.x = p.down ? p.settle + p.over * Math.exp(-p.down * 8) + 0.04 * Math.exp(-p.down * 2) * Math.sin(p.down * 6) : p.a;
    rotor.updateWorldMatrix(true, true); p.solids.push({ a: W(-3.6, 41.7), b: W(3.8, 41.7), r: 1.45 });
    for (let i = 0; i < 3; i++) {
      const b = blades[i], sh = sp.parts.turbine[2 + i], f = p.fly[i];
      if (!f && b.visible && p.th > 0.8) { b.parent.updateWorldMatrix(true, false); const tip = V(1, BLADE - 1, 0).applyMatrix4(b.parent.matrixWorld), q = sp.t.heightAt(p.s);
        if (tip.y < q - 0.4) { // it met the ground first
          b.visible = false; sh.visible = true; b.matrixWorld.decompose(sh.position, sh.quaternion, sh.scale); const to = sp.at(p.s + (i % 2 ? 9 : -7) + R(-1, 1), p.side * (sp.t.halfWidth * (0.55 + i * 0.22))), mid = V(1, 10, 0).applyMatrix4(b.parent.matrixWorld);
const yaw = to.m.angle + R(-0.16, 0.16), dir = V(Math.sin(yaw), 0, Math.cos(yaw)), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y, dir, V().crossVectors(Y, dir))); // flat on the ground, along the road, on the side it fell from
          p.fly[i] = { t: 0, T: 1.0, from: sh.position.clone(), q0: sh.quaternion.clone(), q1, to: V(to.x, to.y - 0.78, to.z).addScaledVector(dir, -11.6) };
          sp.dust({ x: mid.x, y: q, z: mid.z }, 5, 0.9); sp.g.wreckage.blast({ x: mid.x, y: q + 0.4, z: mid.z }, q, 0.3); sp.g.audio.hit('fall', 0.8); } }
      if (f && f.t >= f.T) p.solids.push({ a: V(1, 6.8, 0).applyMatrix4(sh.matrixWorld), b: V(1, BLADE - 1, 0).applyMatrix4(sh.matrixWorld), r: 0.8 });
      if (f && f.t < f.T) { f.t += dt; const u = Math.min(1, f.t / f.T); sh.position.lerpVectors(f.from, f.to, u); sh.position.y += 7 * u * (1 - u) * 1.6; sh.quaternion.slerpQuaternions(f.q0, f.q1, sst(0, 1, u)); if (u >= 1) sp.dust({ x: f.to.x, y: f.to.y + 1, z: f.to.z }, 3, 0.6); }
    }
  },
  land(sp, p, o) { const v = V(3.6, 41.8, 0).applyMatrix4(o.matrixWorld); sp.g.sparks.burst(v, 50, 11); p.fire = { x: v.x, y: v.y, z: v.z }; p.burn = 14; },
});

// live wires come down with it
const pylon = hinge({
  H: 33, lat: 0.1, foot: 0.2, rest: 0.95, r: 1.25, wide: 8, weight: 1.35,
  build(sp, make, r) {
    const o = { col: hex(0x6a6a66), surf: S.rust }, stump = make((K) => { for (const x of [-3, 3]) for (const z of [-3, 3]) K.box('kit', 1.5, 2.2, 1.5, { x, z, y: -1.6, taper: 0.8, col: COL.concD }); for (let i = 0; i < 6; i++) K.beam([rr(r, -3, 3), 0.4, 3 * (i % 2 ? 1 : -1)], [rr(r, -3.4, 3.4), rr(r, 0.9, 1.8), 3 * (i % 2 ? 1 : -1) + rr(r, -0.5, 0.5)], 0.14, o); });
    const shaft = make((K) => {
      lattice(K, 0, 20, 3, 0.95, 6, 0.24, o); lattice(K, 20, 33, 0.95, 0.5, 6, 0.17, o); K.lathe('kit', [[0.7, 0], [0.02, 2]], 4, { y: 33, ...o });
      for (const [y, w] of [[21, 6.4], [25.5, 7.6], [30, 5.4]]) for (const s of [-1, 1]) {
        for (const z of [-0.6, 0.6]) { K.beam([s * 0.7, y, z], [s * w, y + 0.5, 0], 0.13, o); K.beam([s * 0.7, y + 1.5, z], [s * w, y + 0.5, 0], 0.1, o); } for (let k = 1; k < 4; k++) K.beam([s * (0.7 + (w - 0.7) * k / 4), y + k * 0.12, 0.45], [s * (0.7 + (w - 0.7) * k / 4), y + 1.5 - k * 0.25, -0.45], 0.06, o);
        for (let k = 0; k < 6; k++) K.lathe('kit', [[0.06, 0], [0.2, 0.05], [0.06, 0.12]], 9, { x: s * w, y: y - 0.2 - k * 0.24, col: hex(0x3a4a46), surf: S.glass }); let P = [s * w, y - 1.7, 0]; for (let k = 0; k < 9; k++) { const q = [P[0] + s * rr(r, -0.3, 0.6), P[1] - rr(r, 1, 1.9), P[2] - rr(r, 0.4, 1.4)]; if (q[1] < 2) break; K.beam(P, q, 0.07, { round: 3, col: COL.black, surf: S.rubber }); P = q; }
      }
      K.box('kit', 1, 0.7, 0.06, { y: 3.6, z: -2.7, col: COL.yellow, surf: S.paint }); if (sp.night) for (const [x, y] of [[0, 35], [6.4, 21.8], [-6.4, 21.8]]) lamp(K, x, y, 0);
    });
    return [stump, shaft];
  },
  say: 'POWER LINE COMING DOWN',
  live(sp, p, dt, o) { // arcs, white-blue, never regular
    for (const [y, w] of [[21, 6.4], [25.5, 7.6], [30, 5.4]]) p.solids.push({ a: V(-w, y + 0.6, 0).applyMatrix4(o.matrixWorld), b: V(w, y + 0.6, 0).applyMatrix4(o.matrixWorld), r: 0.75 });
    p.arc = (p.arc ?? 0.1) - dt; const hot = p.down ? Math.exp(-p.down * 0.09) : 1; if (p.arc > 0 || !sp.near(p, 240)) return; p.arc = R(0.08, 0.7) / hot; const s = Math.random() < 0.5 ? 1 : -1, v = V(s * R(3, 7), R(18, 31), R(-0.8, 0.4)).applyMatrix4(o.matrixWorld);
    sp.g.sparks.burst(v, 22, 9); sp.g.boomFx.glow.set(v.x, v.y, v.z, 1.5 + Math.random()); if (Math.random() < 0.6) sp.g.audio.omen(v, 'arc');
  },
});

// something people used to kneel to
const idol = hinge({
  H: 24, lat: 0.2, foot: 1.2, rest: 2.0, r: 2.1, crown: 2.8, weight: 2,
  build(sp, make, r) {
    const st = { col: hex(0x6f6c66), surf: S.conc }, stump = make((K) => { K.box('kit', 9, 3, 9, { y: -2.4, col: COL.concD }); K.box('kit', 7, 0.7, 7, { y: 0.6, ...st }); for (let i = 0; i < 26; i++) K.rock(rr(r, 0.3, 0.8), r, { x: rr(r, -4, 4), y: 1.2, z: rr(r, -4, 4), col: hex(0x5a5751) }); for (let i = 0; i < 12; i++) { const a = r() * TAU; K.beam([Math.cos(a) * 1.8, 1, Math.sin(a) * 1.8], [Math.cos(a) * 2.2, rr(r, 1.8, 3), Math.sin(a) * 2.2], 0.09, { col: COL.rebar, surf: S.rust }); } });
    const body = make((K) => {
      K.lathe('kit', [[2.7, 0], [2.5, 4], [1.95, 10], [2.1, 13.4], [2.5, 15], [2.1, 16.6], [1.0, 17.4]], 20, { ...st, bite: (a, q, k, j) => j < 2 && Math.sin(k * 1.7 + j) > 0.86, inner: true }); // a robe of stone, a cabinet inside it
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = Math.cos(a), s = Math.sin(a); K.beam([c * 2.72, 0.1, s * 2.72], [c * 2.0, 10.5, s * 2.0], 0.24, st); } K.box('kit', 3.4, 9, 0.5, { y: 4, z: 0, x: 0, col: VOIDBLACK, surf: S.steel });
      for (const s of [-1, 1]) { limb(K, [0.4, 14.6, s * 2.1], [2.0, 10.6, s * 1.7], 0.72, 0.55, 10, st); limb(K, [2.0, 10.6, s * 1.7], [2.7, 11.6, s * 0.25], 0.55, 0.36, 10, st); } K.box('kit', 0.5, 1.9, 1.7, { x: 2.9, y: 10.9, col: VOIDBLACK, surf: S.steel }); // holding a dead screen to its heart
      for (let i = 0; i < 16; i++) K.cable([rr(r, -1.8, 1.8), rr(r, 9, 15), 2.0], [rr(r, -2.4, 2.4), rr(r, 1, 6), 2.7], rr(r, 0.2, 0.9), 0.06, 6);
    });
    const head = new THREE.Group(); head.position.set(0, 20.4, 0); head.add(make((K) => machineFace(K, r, { h: 7.4, eyes: [0, 0] })));
    const eyes = make((K) => { for (const s of [-1, 1]) K.lathe('kit', [[0.42, 0], [0.3, 0.16], [0.02, 0.2]], 16, { x: s * 1.0, y: 0.5, z: 2.72, rx: Math.PI / 2, col: CYAN, surf: [0.5, 0, 0, 9] }); }); head.add(eyes);
    const halo = make((K) => ring(K, r, { rad: 4.6, t: 0.24, rays: 26, c: AMBER, gap: 0.1 })); const shaft = new THREE.Group(); shaft.add(body, head); shaft.userData = { head, eyes };
    return [stump, shaft, halo];
  },
  say: 'IDOL COMING DOWN',
  dress(sp, p, shaft) { const { head, eyes } = shaft.userData, h = sp.parts.idol[2]; head.rotation.y = -p.side * Math.PI / 2; shaft.children[0].rotation.y = p.side > 0 ? Math.PI : 0; head.rotation.z = 0; head.position.set(0, 20.4, 0); eyes.visible = true; h.visible = true; p.roll = null; p.spin = 0; this.crownIt(sp, p); },
  crownIt(sp, p) { const { head } = sp.parts.idol[1].userData, h = sp.parts.idol[2]; sp.parts.idol[1].updateMatrixWorld(); _v.set(0, 0.7, -1.5).applyMatrix4(head.matrixWorld); h.position.copy(_v); head.getWorldQuaternion(h.quaternion); h.quaternion.multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), p.spin)); },
  idle(sp, p, dt) { p.spin += dt * 0.25; this.crownIt(sp, p); },
  live(sp, p, dt, o) {
    const { eyes } = o.userData, h = sp.parts.idol[2], g = sp.g, dir = -p.side; eyes.visible = p.down ? p.down < 1.6 && Math.sin(p.down * 40) > p.down - 0.6 : Math.random() > 0.12;
    if (!p.down) { p.spin += dt * (0.25 + p.th * 3); this.crownIt(sp, p); return; }
    const c = (p.roll ||= { lat: p.side * sp.t.halfWidth * 0.2 + dir * 2, v: 15, a: 0, tip: 0, tv: 0 }), end = sp.t.wallDist + 5; // the halo rolls on alone, and lies down like a coin
    if (c.lat * dir < end) { const was = c.lat; c.lat += dir * Math.max(3, c.v) * dt; c.v -= 4 * dt; c.a += Math.abs(c.lat - was) / 4.9; if (Math.random() < dt * 30) { const q = sp.at(p.s, c.lat); g.sparks.burst({ x: q.x, y: q.y + 0.1, z: q.z }, 3, 5); } }
    else if (c.tip < 1.5) { c.tv += dt * 3.2 * Math.sin(c.tip + 0.08); c.tip = Math.min(1.5, c.tip + c.tv * dt); if (c.tip === 1.5) { const q = sp.at(p.s, c.lat); sp.dust(q, 5, 0.8); g.audio.hit('fall', 0.7); } }
    const q = sp.at(p.s, c.lat); h.position.set(q.x, q.y + 4.9 * Math.cos(c.tip) + 0.3 * Math.sin(c.tip), q.z); h.quaternion.setFromEuler(_e.set(-c.tip, q.m.angle, 0, 'YXZ')).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), -dir * c.a)); if (Math.abs(c.lat) < sp.t.halfWidth + 2) p.solids.push({ a: V(q.x, q.y + 1, q.z), b: V(q.x, q.y + 1, q.z), r: 0.8 });
  },
});

// ---- the crane: the jib comes down, the mast stays -------------------------------------
const JIB = 36, MAST = 23.5;
const crane = {
  reach: 34, say: 'CRANE COMING DOWN', way: 'GO UNDER IT, KEEP',
  foot(sp, s, side) { const lat = -side * sp.t.halfWidth * 0.2, y = sp.t.heightAt(s); let D = 27; for (let i = 0; i < 4; i++) { const h = sp.at(s, lat + side * D).y + MAST - y - 0.7; D = Math.sqrt(Math.max(100, JIB * JIB - h * h)); } return { lat: lat + side * D, y }; },
  fits(sp, s, side) { const f = this.foot(sp, s, side), q = sp.at(s, f.lat); return Math.abs(f.lat) > sp.t.wallDist + 4.5 && Math.abs(q.y - f.y) < 5 && sp.clear(q.x, q.z, 5); },
  build(sp, make, r) {
    const c = { col: hex(0xa87a22), surf: S.paint }, mast = make((K) => {
      K.box('kit', 6, 4, 6, { y: -3.2, col: COL.concD }); lattice(K, 0.8, MAST, 0.95, 0.95, 11, 0.2, c); K.lathe('kit', [[1.5, 0], [1.5, 0.7]], 18, { y: MAST, ...RUST });
      K.box('kit', 1.7, 2.2, 1.9, { x: 1.9, y: MAST + 0.4, z: 0.4, col: COL.cream, surf: S.paint }); K.box('kit', 1.72, 1.1, 1.5, { x: 1.92, y: MAST + 1.2, z: 0.75, col: COL.black, surf: S.glass }); lattice(K, MAST + 0.7, MAST + 6, 0.8, 0.15, 3, 0.16, c);
      for (const x of [-0.7, 0.7]) { K.beam([x, MAST + 0.9, 0], [x, MAST + 1.1, -12], 0.2, c); K.beam([x * 0.2, MAST + 6, 0], [x, MAST + 1.2, -11], 0.08, RUST); } for (let i = 0; i < 9; i++) K.beam([-0.7, MAST + 1, -i * 1.3], [0.7, MAST + 1, -i * 1.3 - 1.3], 0.09, c); for (let i = 0; i < 4; i++) K.box('kit', 1.9, 3, 0.8, { y: MAST - 1.4, z: -8.6 - i * 0.85, col: i % 2 ? COL.conc : COL.concD });
    });
    const jib = make((K) => { // triangular section, two chords below and one above
      const n = 24, z = (i) => i / n * JIB, w = 0.75, h = 1.45, k = (i) => 1 - 0.35 * i / n; for (let i = 0; i < n; i++) { const a = k(i), b = k(i + 1); for (const s of [-1, 1]) { K.beam([s * w * a, 0, z(i)], [s * w * b, 0, z(i + 1)], 0.17, c); K.beam([s * w * a, 0, z(i)], [0, h * b, z(i + 0.5)], 0.085, c); K.beam([0, h * b, z(i + 0.5)], [s * w * b, 0, z(i + 1)], 0.085, c); } K.beam([0, h * a, z(i - 0.5 < 0 ? 0 : i - 0.5)], [0, h * b, z(i + 0.5)], 0.17, c); K.beam([-w * a, 0, z(i)], [w * b, 0, z(i + 1)], 0.075, c); }
      K.box('kit', 1.5, 0.5, 1.6, { y: -0.6, z: JIB - 5, ...RUST }); if (sp.night) for (const q of [6, 14, 22, 30, JIB]) lamp(K, 0, 1.5, q); for (let i = 0; i < 5; i++) K.cable([0, 1.4, 6 + i * 6], [rr(r, -1, 1), -rr(r, 1.5, 4), 7 + i * 6], 0.3, 0.05, 5);
    });
    const load = new THREE.Group(), slings = make((K) => { K.beam([0, 1.3, -2.6], [0, 4.6, 0], 0.07, STEEL); K.beam([0, 1.3, 2.6], [0, 4.6, 0], 0.07, STEEL); K.box('kit', 0.6, 0.9, 0.4, { y: 4.5, col: COL.yellow, surf: S.paint }); }), slack = make((K) => { K.box('kit', 0.6, 0.9, 0.4, { x: 1.5, y: 0.1, z: 0.5, rz: 1.45, ry: 0.5, col: COL.yellow, surf: S.paint }); for (const z of [-2.6, 2.6]) K.cable([0, 1.3, z], [1.5, 0.35, 0.5], 0.35, 0.07, 6); });
    load.add(make((K) => { for (let i = 0; i < 9; i++) K.box('kit', 0.34, 0.44, 9, { x: (i % 3 - 1) * 0.42 + rr(r, -0.05, 0.05), y: Math.floor(i / 3) * 0.46, z: rr(r, -0.7, 0.7), ry: rr(r, -0.02, 0.02), ...(i % 4 ? RUST : STEEL) }); for (const z of [-2.6, 2.6]) K.box('kit', 1.5, 1.5, 0.14, { y: -0.05, z, col: COL.dark, surf: S.rust });  }), slings, slack);
    const line = make((K) => K.beam([0, 0, 0], [0, 1, 0], 0.07, { round: 4, col: COL.black, surf: S.steel }));
    return [mast, jib, load, line];
  },
  place(sp, p) {
    const f = this.foot(sp, p.s, p.side), q = sp.at(p.s, f.lat), m = q.m, [mast, jib, load, line] = sp.parts.crane, yaw = Math.atan2(-m.nx * p.side, -m.nz * p.side); p.gap = p.side * sp.t.halfWidth * 0.6;
    mast.position.set(q.x, q.y, q.z); mast.rotation.set(0, yaw, 0); p.root = V(q.x, q.y + MAST + 0.9, q.z); jib.position.copy(p.root); p.th = 0; p.w = 0; p.end = Math.asin(clamp((p.root.y - f.y - 0.55) / JIB, 0, 1)); jib.rotation.set(0, yaw, 0, 'YXZ'); let th = 0.03, w = 0, t = 0; while (th < p.end && t < 9) { w += (PUSH / JIB) * Math.cos(th) * 0.02; th += w * 0.02; t += 0.02; } p.lead = 1.5 + t + 1.35;
    p.rest = sp.at(p.s, -p.side * sp.t.halfWidth * 0.62); load.rotation.set(0, m.angle, 0); line.visible = load.children[1].visible = true; load.children[2].visible = false; this.hang(sp, p, 0);
  },
  hang(sp, p, sway) { const [, jib, load, line] = sp.parts.crane; jib.updateMatrixWorld(); const v = V(0, -0.6, JIB - 5).applyMatrix4(jib.matrixWorld), floor = p.rest.y + 0.05; load.position.set(v.x + sway * p.rest.m.nx, Math.max(floor, v.y - 12.5), v.z + sway * p.rest.m.nz); line.position.copy(load.position); line.position.y += 5.2; line.scale.y = Math.max(0.1, v.y - line.position.y); },
  idle(sp, p) { this.hang(sp, p, Math.sin(sp.g.raceT * 0.7) * 0.5); },
  start(sp, p) { sp.g.audio.omen(p.root, 'groan'); sp.g.sparks.burst(p.root, 40, 8); },
  step(sp, p, dt) {
    const [, jib, load, line] = sp.parts.crane, g = sp.g;
    if (p.t < 1.5) { jib.rotation.x = 0.03 * sst(0, 1.5, p.t) * (1 + Math.sin(p.t * 17) * 0.25); if (Math.random() < dt * 9) g.sparks.burst({ x: p.root.x, y: p.root.y + 4, z: p.root.z }, 14, 7); this.hang(sp, p, Math.sin(g.raceT * 0.7) * 0.5 + Math.sin(p.t * 5) * 0.3 * p.t); p.th = jib.rotation.x; return; } // the stays part one by one
    if (!p.down) {
      p.w += (PUSH / JIB) * Math.cos(p.th) * dt; p.th += p.w * dt; if (p.th >= p.end) { p.th = p.end; p.down = 1e-4; }
      jib.rotation.x = p.th; const was = load.position.y; this.hang(sp, p, 0); if (load.position.y <= p.rest.y + 0.06 && was > p.rest.y + 0.06) { load.position.set(p.rest.x, p.rest.y + 0.05, p.rest.z); load.rotation.y = p.rest.m.angle + 0.3 * p.side; line.visible = load.children[1].visible = false; load.children[2].visible = true; p.landed = true; sp.dust(p.rest, 9, 1); g.audio.explosion(p.rest, 1, 'collapse'); sp.quake(p.rest.x, p.rest.z, 0.6); }
      if (p.landed) { load.position.set(p.rest.x, p.rest.y + 0.05, p.rest.z); load.rotation.y = p.rest.m.angle + 0.3 * p.side; }
      if (p.down) { jib.updateMatrixWorld(); const v = V(0, 0, JIB).applyMatrix4(jib.matrixWorld); sp.dust(v, 12, 1.3); g.sparks.burst(v, 60, 12); g.wreckage.blast(v, v.y - 0.4, 0.4); g.audio.explosion(v, 1.5, 'collapse'); sp.quake(v.x, v.z, 0.9); g.air.hit(v, 0.8); }
    } else { p.down += dt; jib.rotation.x = p.th - 0.025 * Math.exp(-p.down * 4) * Math.abs(Math.sin(p.down * 9)); sp.parts.crane[0].rotation.x = 0.012 * Math.exp(-p.down * 1.5) * Math.sin(p.down * 7); }
    jib.updateMatrixWorld(); p.solids.push({ a: V(0, 0.5, 0).applyMatrix4(jib.matrixWorld), b: V(0, 0.3, JIB).applyMatrix4(jib.matrixWorld), r: 0.75 });
    if (p.landed) { load.updateMatrixWorld(); p.solids.push({ a: V(0, 0.6, -3.7).applyMatrix4(load.matrixWorld), b: V(0, 0.6, 3.7).applyMatrix4(load.matrixWorld), r: 0.95 }); }
  },
};

// ---- a stack of containers ----------------------------------------------------------------
const BOX = { w: 2.44, h: 2.6, l: 10.4 };
const boxes = {
  reach: 26, len: 0, say: 'CONTAINERS COMING DOWN',
  fits(sp, s, side) { for (const z of [-5, 0, 5]) for (const l of [2.2, 5, 8]) { const q = sp.at(s + z, side * (sp.t.wallDist + l)); if (Math.abs(q.y - q.m.y) > 1.7 || !sp.clear(q.x, q.z, 3)) return false; } return true; },
  build(sp, make, r) {
    const cols = [0x8a3b2a, 0x3f5a5c, 0x9a7a35, 0x4d5a3c, 0x8d8a80, 0x6a3a2c, 0x2f4658, 0x7a5a3a].map(hex), list = [];
    for (let i = 0; i < 8; i++) list.push(make((K) => {
      const { w, h, l } = BOX, col = cols[i], c = { col, surf: S.paint }, y0 = -h / 2; for (const x of [-1, 1]) for (const z of [-1, 1]) K.box('kit', 0.2, h, 0.2, { x: x * (w / 2 - 0.1), y: y0, z: z * (l / 2 - 0.1), col: mul(col, 0.7), surf: S.rust });
      for (const x of [-1, 1]) for (const y of [y0, h / 2 - 0.18]) K.box('kit', 0.16, 0.18, l, { x: x * (w / 2 - 0.08), y, col: mul(col, 0.7), surf: S.rust }); K.box('kit', w - 0.1, 0.12, l - 0.1, { y: y0 + 0.08, col: COL.woodD, surf: S.wood }); K.box('kit', w - 0.12, 0.05, l - 0.12, { y: h / 2 - 0.1, ...c });
      const n = 34, x0 = w / 2 - 0.1, x1 = w / 2 - 0.04; for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const a = -l / 2 + 0.1 + (l - 0.2) * k / n, b = a + (l - 0.2) / n / 2, d = a + (l - 0.2) / n, t = h / 2 - 0.1, q = y0 + 0.1; K.quad('kit', [s * x1, q, a], [s * x1, q, b], [s * x1, t, b], [s * x1, t, a], col, S.paint); K.quad('kit', [s * x0, q, b], [s * x0, q, d], [s * x0, t, d], [s * x0, t, b], mul(col, 0.8), S.paint); }
      const open = i === 2 || i === 5; for (const z of [-1, 1]) { if (z < 0 && open) { for (const s of [-1, 1]) K.box('kit', w / 2, h - 0.2, 0.06, { x: s * (w / 2 + 0.45), y: y0 + 0.1, z: z * (l / 2 + 0.4), ry: s * 0.9, ...c }); for (let k = 0; k < 12; k++) K.box(k % 3 ? 'kit' : 'kit', rr(r, 0.4, 0.8), rr(r, 0.3, 0.7), rr(r, 0.4, 0.9), { x: rr(r, -0.7, 0.7), y: y0 + 0.2, z: -l / 2 + rr(r, 0, 1.6), ry: r() * 3, col: k % 2 ? COL.wood : COL.cream, surf: S.wood }); } else { K.box('kit', w - 0.2, h - 0.2, 0.06, { y: y0 + 0.1, z: z * (l / 2 - 0.06), ...c }); for (const x of [-0.75, -0.3, 0.3, 0.75]) K.box('kit', 0.05, h - 0.3, 0.05, { x, y: y0 + 0.15, z: z * (l / 2), ...STEEL }); } }
    }));
    list.push(make((K) => K.box('kit', 8.5, 5, 13, { y: -4.86, col: COL.concD }))); return list;
  },
  place(sp, p) {
    const t = sp.t, hw = t.halfWidth, sg = p.side, L = sp.parts.boxes, a0 = t.wallDist + 2.2, base = sp.at(p.s, sg * (a0 + 2)); p.gap = -sg * hw * 0.56; p.lead = 4.2; p.near = p.s - 9; p.far = p.s + 12; L[8].position.set(base.x, base.y + 0.1, base.z); L[8].rotation.set(0, base.m.angle, 0);
    // [column, level, where it ends: share of the half width, along, yaw, quarter rolls, height it lies at]
    const plan = [[0, 0, null], [0, 1, 1.42, -3.5, 0.16, 1, 0], [0, 2, 0.86, 5.5, -0.34, 2, 0], [0, 3, 0.3, -4.5, 0.3, 3, 0], [1, 0, null], [1, 1, null], [1, 2, 1.5, 7, 0.75, 2, 0], [1, 3, 0.66, 0.6, 0.62, 2, 1]];
    p.box = plan.map(([c, k, to, z, yaw, roll, up], i) => {
      const lat = sg * (a0 + c * (BOX.w + 0.35)), y = base.y + 0.14 + BOX.h * (k + 0.5), b = { o: L[i], lat, y, k, c, j: R(-0.12, 0.12), z0: R(-0.3, 0.3) }; b.o.position.set(base.x + base.m.nx * (lat - sg * (a0 + 2)), y, base.z + base.m.nz * (lat - sg * (a0 + 2))); b.o.rotation.set(0, base.m.angle + b.j * 0.3, 0, 'YXZ');
      if (to != null) { const e = sp.at(p.s + z, sg * hw * to), hy = (roll % 2 ? BOX.w : BOX.h) / 2; Object.assign(b, { to: V(e.x, e.y + hy + up * 2.5, e.z), yaw: yaw * sg, roll: roll * Math.PI / 2, rel: 1.35 + (3 - k) * 0.13 + c * 0.22, up }); } return b;
    });
    p.ang = base.m.angle; p.n = base.m;
  },
  start(sp, p) { const b = p.box[0].o.position; sp.g.audio.omen(b, 'groan'); sp.dust({ x: b.x, y: b.y - 1, z: b.z }, 8, 1.2); },
  step(sp, p, dt) {
    const sg = p.side, m = p.n;
    for (const b of p.box) {
      if (!b.to) continue; const o = b.o;
      if (p.t < b.rel) { const a = 0.2 * Math.pow(p.t / 1.35, 2.6), h = b.k * BOX.h, dx = -sg * (h * Math.sin(a) + b.k * a * 0.5); b.x0 ??= o.position.clone(); o.position.set(b.x0.x + m.nx * dx, b.x0.y - h * (1 - Math.cos(a)), b.x0.z + m.nz * dx); o.rotation.z = sg * a; continue; }
      if (!b.from) { b.from = o.position.clone(); b.a0 = o.rotation.z; b.yaw0 = o.rotation.y; b.fly = 0; b.T = Math.sqrt(2 * Math.max(0.6, b.from.y - b.to.y) / 9.81) * 1.12; b.vy = (b.to.y - b.from.y) / b.T + 4.905 * b.T; }
      b.fly += dt; const u = Math.min(1, b.fly / b.T), k = 0.86 * u + 0.14 * (1 - Math.exp(-Math.max(0, b.fly - b.T) * 5)) * (u >= 1 ? 1 : 0), w = Math.max(0, b.fly - b.T);
      o.position.set(b.from.x + (b.to.x - b.from.x) * k, u < 1 ? b.from.y + b.vy * b.fly - 4.905 * b.fly * b.fly : b.to.y + 0.16 * Math.exp(-w * 6) * Math.abs(Math.sin(w * 11)), b.from.z + (b.to.z - b.from.z) * k);
      o.rotation.set(b.up ? 0.16 * u : 0, b.yaw0 + b.yaw * sst(0, 1, u), sg * (b.a0 * sg + (b.roll - b.a0 * sg) * u) + 0.05 * Math.exp(-w * 5) * Math.sin(w * 17) * (u < 1 ? 0 : 1), 'YXZ');
      if (u >= 1 && !b.hit) { b.hit = true; const q = { x: b.to.x, y: b.to.y - 1.2, z: b.to.z }; sp.dust(q, 8, 1.1); sp.g.sparks.burst(q, 26, 9); sp.g.audio.explosion(q, 0.95, 'collapse'); sp.g.audio.hit('fall', 0.6); sp.quake(q.x, q.z, 0.75); sp.g.air.hit(o.position, 0.6); if (b.k === 3 && !b.c) sp.mow(V(p.box[0].o.position.x, 0, p.box[0].o.position.z), o.position, 6); }
      if (w > 0 && w < 0.45 && Math.random() < dt * 40) sp.g.sparks.burst({ x: o.position.x, y: b.to.y - 1.15, z: o.position.z }, 5, 6);
      o.updateMatrixWorld(); const l = BOX.l / 2 - 1; p.solids.push({ a: V(0, 0, -l).applyMatrix4(o.matrixWorld), b: V(0, 0, l).applyMatrix4(o.matrixWorld), r: 1.3 });
    }
  },
};

// ---- the hillside ------------------------------------------------------------------------
const slide = {
  reach: 0, say: 'ROCKSLIDE',
  fits(sp, s, side) { const y = sp.t.heightAt(s), wd = sp.t.wallDist; let up = -9; for (const l of [16, 21, 26]) up = Math.max(up, Math.min(sp.at(s - 7, side * (wd + l)).y, sp.at(s + 7, side * (wd + l)).y) - y); if (up < 5) return false; for (const l of [3, 10, 18]) for (const z of [-7, 7]) { const q = sp.at(s + z, side * (wd + l)); if (!sp.clear(q.x, q.z, 1.5) || sp.g.world.land.query(q.x, q.z).d < wd + l - 4) return false; } return true; },
  build(sp, make, r) {
    const G = sp.g.world.look.ground, base = hex(G.rock), set = [1, 1, 0].map((d, i) => { const g = make((K) => K.rock(1, r, { col: mul(base, 0.95 - i * 0.12), surf: S.rock, flat: 0.82, detail: d })); return bare(g); });
    const N = [16, 26, 90], root = new THREE.Group(); this.sets = set.map((m, i) => { const I = new THREE.InstancedMesh(m.geometry, m.material, N[i]); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; root.add(I); return I; }); return [root];
  },
  place(sp, p) {
    const t = sp.t, hw = t.halfWidth, sg = p.side, wd = t.wallDist, piles = []; p.gap = -sg * hw * 0.56; p.lead = 5.0; p.near = p.s - 9; p.far = p.s + 9; p.rocks = []; const big = (l, z, r) => { let y = 0; for (const q of piles) { const d = Math.hypot(l - q[0], z - q[1]); if (d < (r + q[2]) * 0.8) y = Math.max(y, q[3] + Math.sqrt(Math.max(0, ((r + q[2]) * 0.8) ** 2 - d * d)) * 0.7); } piles.push([l, z, r, y]); return y; };
    this.sets.forEach((I, k) => {
      for (let i = 0; i < I.count; i++) {
        const r = k === 0 ? R(1.1, 2.1) : k === 1 ? R(0.55, 1.05) : R(0.1, 0.36), run = Math.pow(Math.random(), k === 2 ? 0.7 : 0.9), over = k > 0 && i % 9 === 4; // a few go straight across and off the far side
        const l1 = over ? -(wd + R(1, 5)) : k === 2 ? hw * R(-0.55, 1.5) : hw * (-0.02 + r * 0.12) + run * (wd - hw * 0.2), z1 = R(-1, 1) * (k === 2 ? 11 : 8.5) * (1 - 0.35 * (1 - run)), l0 = wd + R(9, 26), z0 = z1 * R(0.5, 1.1), path = []; for (let j = 0; j <= 20; j++) { const u = j / 20; path.push(sp.at(p.s + z0 + (z1 - z0) * u, sg * (l0 + (l1 - l0) * u)).y); }
        p.rocks.push({ I, i, k, r, l0, l1, z0, z1, path, up: over || k === 2 ? 0 : big(l1, z1, r), t0: over ? R(0.5, 1.1) : R(0.4, 2.4) + (k === 0 ? 0.3 * (1 - run) : 0), T: R(1.5, 2.2) * (over ? 0.85 : 1), vy: 0, spring: k === 0 ? 0.24 : R(0.3, 0.5), q: new THREE.Quaternion().setFromEuler(_e.set(R(0, 6), R(0, 6), R(0, 6))), at: V(), c: 0, s: V(r * R(0.8, 1.25), r * R(0.8, 1.1), r * R(0.8, 1.25)) });
      }
    });
    this.draw(sp, p, 0);
  },
  draw(sp, p, dt) {
    const M = new THREE.Matrix4(), sg = p.side, g = sp.g;
    for (const b of p.rocks) {
      if (b.still) continue; const u = clamp((p.t - b.t0) / b.T, 0, 1), f = u * u * (3 - 2 * u) * 0.55 + (1 - (1 - u) ** 2) * 0.45 * Math.min(1, u * 5), was = b.f || 0, l = b.l0 + (b.l1 - b.l0) * f, c = f * 20, j = Math.min(19, Math.floor(c)), m = sp.t.interpAt(p.s + b.z0 + (b.z1 - b.z0) * f);
      const floor = b.path[j] + (b.path[j + 1] - b.path[j]) * (c - j) + b.r * 0.62 + b.up * sst(0.6, 1, u); let y = floor, hit = 0; b.f = f;
      if (dt && b.y !== undefined) { b.vy -= 17 * dt; y = b.y + b.vy * dt; if (y <= floor) { hit = -b.vy; y = floor; b.vy = u < 1 && hit > 1.2 ? hit * b.spring : Math.max(0, (floor - b.y) / dt) * (u < 1 ? 0.5 : 0); } } // over walls and ledges it drops, and it bounces where it lands
      b.y = y; b.at.set(m.x + m.nx * l * sg, y, m.z + m.nz * l * sg);
      if (u > 0) { b.q.premultiply(_q.setFromAxisAngle(_v.set(-m.tx * sg, 0, -m.tz * sg).negate(), -(f - was) * Math.abs(b.l1 - b.l0) / b.r * 0.8)); if (hit > 3 && b.k < 2 && b.r > 0.8) { sp.dust({ x: b.at.x, y: y - b.r, z: b.at.z }, 3, 0.8); if (l < sp.t.wallDist + 4) sp.quake(b.at.x, b.at.z, 0.03 * b.r * hit); if (b.r > 1.2) g.audio.hit('fall', clamp(hit * b.r / 26, 0.15, 0.8)); } }
      M.compose(b.at, b.q, b.s); b.I.setMatrixAt(b.i, M); b.I.instanceMatrix.needsUpdate = true; if (u >= 1 && y <= floor + 0.01 && Math.abs(b.vy) < 0.3) b.still = true;
    }
  },
  start(sp, p) { const q = sp.at(p.s, p.side * (sp.t.wallDist + 14)); p.src = q; sp.g.audio.omen(q, 'slide'); sp.dust(q, 12, 1.6); },
  step(sp, p, dt) {
    if (p.t < 7) this.draw(sp, p, dt); const g = sp.g, wd = sp.t.wallDist; // a curtain of dust runs ahead of it
    if (p.t < 3.6) { if (Math.random() < dt * 34) { const u = sst(0.3, 2.6, p.t), q = sp.at(p.s + R(-9, 9), p.side * (wd + 20 - u * (wd + 14) + R(-3, 5))); sp.dust(q, 1, 1.5); } sp.quake(p.src.x, p.src.z, 0.22); }
    if (!p.boomed && p.t > 1.7) { p.boomed = true; const q = sp.at(p.s, p.side * sp.t.halfWidth); g.audio.explosion(q, 1.7, 'collapse'); sp.quake(q.x, q.z, 0.8); sp.mow(sp.at(p.s, p.side * (wd + 16)), sp.at(p.s, p.side * 2), 9); g.air.hit(V(q.x, q.y, q.z), 0.8); }
    for (const b of p.rocks) if (b.k < 2 && b.r > 0.6 && p.t > b.t0) p.solids.push({ a: b.at, b: b.at, r: b.r * 0.92 });
  },
};

// ---- the ground gives way ------------------------------------------------------------------
const GX = 6, GZ = 9, HALF = 12.5, DEEP = 7.5;
const sink = {
  reach: 0, say: 'ROAD COLLAPSING',
  fits(sp, s, side) { for (const z of [-12, 0, 12]) { const q = sp.at(s + z, side * (sp.t.halfWidth + 3)), m = sp.t.interpAt(s + z), w = side > 0 ? m.wallL : m.wallR; if (w < sp.t.wallDist - 0.5 || w > sp.t.wallDist + 2 || !sp.clear(q.x, q.z, 1)) return false; } return true; },
  build() { this.mat = null; this.kept = false; this.root = new THREE.Group(); const c = document.createElement('canvas'); c.width = c.height = 256; this.mask = c; this.tex = new THREE.CanvasTexture(c); this.tex.flipY = false; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; shared.holeT.value = this.tex; return [this.root]; },
  place(sp, p, make) {
    const t = sp.t, hw = t.halfWidth, sg = p.side, x0 = -hw * 0.1, x1 = hw + 2.4, r = Math.random; p.gap = -sg * hw * 0.58; p.lead = 3.9; p.near = p.s - HALF; p.far = p.s + HALF; for (const o of [...this.root.children]) { this.root.remove(o); o.traverse((q) => q.geometry?.dispose()); }
    // a jittered net, its corners pulled in: every slab shares its edges with its neighbours
    const N = []; for (let j = 0; j <= GZ; j++) { N.push([]); for (let i = 0; i <= GX; i++) { const a = i / GX * 2 - 1, b = j / GZ * 2 - 1, k = 0.62, x = a * (1 - k + k * Math.sqrt(1 - b * b / 2)), z = b * (1 - k + k * Math.sqrt(1 - a * a / 2)), jx = R(-0.3, 0.3), jz = R(-0.55, 0.55); N[j].push([sg * ((x0 + x1) / 2 + x * (x1 - x0) / 2 + jx), z * HALF + jz]); } }
    const G = (l, z, dy = 0) => { const m = t.interpAt(p.s + z), e = Math.abs(l); return [m.x + m.nx * l, (e <= hw ? m.y + 0.02 - 0.05 * (l / hw) ** 2 : sp.at(p.s + z, l).y) + dy, m.z + m.nz * l]; };
    const ringN = []; for (let i = 0; i < GX; i++) ringN.push(N[0][i]); for (let j = 0; j < GZ; j++) ringN.push(N[j][GX]); for (let i = GX; i > 0; i--) ringN.push(N[GZ][i]); for (let j = GZ; j > 0; j--) ringN.push(N[j][0]); const C0 = [sg * (x0 + x1) / 2, 0]; p.edge = [];
    for (let i = 0; i < ringN.length; i++) { const a = ringN[i], b = ringN[(i + 1) % ringN.length]; p.edge.push(a); for (const u of [0.33, 0.67]) p.edge.push([a[0] + (b[0] - a[0]) * u + R(-0.22, 0.22), a[1] + (b[1] - a[1]) * u + R(-0.22, 0.22)]); } p.ring = p.edge.map((q) => G(q[0], q[1]));
    // the outline, as the road and ground shaders will read it
    const m = t.interpAt(p.s), W = Math.max(...p.ring.map((q) => Math.abs((q[0] - m.x) * m.tz - (q[2] - m.z) * m.tx))) + 1, L = HALF + 3, x = this.mask.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.beginPath(); p.ring.forEach((q, i) => { const dx = q[0] - m.x, dz = q[2] - m.z, u = ((dx * m.tz - dz * m.tx) / W * 0.5 + 0.5) * 256, v = ((dx * m.tx + dz * m.tz) / L * 0.5 + 0.5) * 256; i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.closePath(); x.fill(); this.tex.needsUpdate = true; shared.holeA.value.set(m.x, m.z, m.tx, m.tz); shared.holeB.value.set(W, L, 0, 0);
    // the pit: ragged tar and hardcore at the lip, then earth, then the dark
    const soil = mul(hex(sp.g.world.look.ground.soil), 0.8), layers = [[0, 0, COL.dark], [-0.28, 0.06, mul(COL.concD, 0.5)], [-0.8, 0.1, mul(COL.concD, 0.75)], [-1.9, 0.12, soil], [-4.2, 0.2, mul(soil, 0.7)], [-DEEP, 0.42, mul(soil, 0.35)]];
    const pit = make((K) => { const Q = layers.map(([y, inn], k) => p.edge.map((q, i) => { const n = 1 + (k > 2 ? Math.sin(i * 1.7 + k) * 0.09 : 0), f = 1 - inn * n; return G(C0[0] + (q[0] - C0[0]) * f, q[1] * f, y + (k > 1 ? Math.sin(i * 2.3 + k * 2) * 0.22 : 0)); })), n = p.edge.length; for (let k = 0; k < layers.length - 1; k++) for (let i = 0; i < n; i++) K.quad('kit', Q[k][i], Q[k][(i + 1) % n], Q[k + 1][(i + 1) % n], Q[k + 1][i], mul(layers[k + 1][2], 0.85 + 0.3 * r()), S.rock); const c = G(C0[0], 0, -DEEP - 0.4), F = Q[layers.length - 1]; for (let i = 0; i < n; i++) K.quad('kit', F[i], F[(i + 1) % n], c, c, mul(soil, 0.3), S.rock); for (let i = 0; i < 9; i++) { const q = p.edge[Math.floor(r() * n)], a = G(C0[0] + (q[0] - C0[0]) * 0.99, q[1] * 0.99, -R(0.5, 1.2)), b = G(C0[0] + (q[0] - C0[0]) * R(0.6, 0.85), q[1] * R(0.6, 0.85), -R(0.6, 2.4)); K.beam(a, b, i % 3 ? 0.07 : 0.34, i % 3 ? { col: COL.rebar, surf: S.rust } : { round: 8, ...RUST }); } });
    // the slabs
    const top = { P: [], U: [] }, kit = { P: [], C: [], F: [] }; p.slab = []; const put = (S2, tri, uv, c, sf) => { if (uv) { for (let i = 0; i < 3; i++) { S2.top.push(top.P.length / 3); top.P.push(...tri[i]); top.U.push(...uv[i]); } } else for (let i = 0; i < 3; i++) { S2.kit.push(kit.P.length / 3); kit.P.push(...tri[i]); kit.C.push(...c); kit.F.push(...sf); } };
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const q = [N[j][i], N[j][i + 1], N[j + 1][i + 1], N[j + 1][i]], A = q.map((a) => G(a[0], a[1])), B = q.map((a) => G(a[0] * 0.98 + C0[0] * 0.02, a[1] * 0.98, -R(0.35, 0.6))), S2 = { top: [], kit: [], c: V(...[0, 1, 2].map((k) => (A[0][k] + A[1][k] + A[2][k] + A[3][k]) / 4)) }, onRoad = Math.abs(q.reduce((a, b) => a + b[0], 0) / 4) < hw, uv = q.map((a) => [(1 - a[0] / hw) / 2, (p.s + a[1]) / 40]), wind = sg > 0 ? [[0, 3, 1], [1, 3, 2]] : [[0, 1, 3], [1, 2, 3]]; // lit from above whichever side it is on
      for (const T of wind) put(S2, T.map((k) => A[k]), onRoad ? T.map((k) => uv[k]) : null, mul(soil, 1.1), S.rock); for (let k = 0; k < 4; k++) { const n2 = (k + 1) % 4, c = mul(COL.dark, 1 + r() * 0.8); put(S2, [A[k], B[k], A[n2]], null, c, S.rock); put(S2, [A[n2], B[k], B[n2]], null, c, S.rock); } put(S2, [B[0], B[1], B[2]], null, mul(soil, 0.7), S.rock); put(S2, [B[0], B[2], B[3]], null, mul(soil, 0.7), S.rock);
      const a = i / (GX - 1) * 2 - 1, b = j / (GZ - 1) * 2 - 1, rim = Math.max(Math.abs(a), Math.abs(b)), out = V(S2.c.x, 0, S2.c.z).sub(V(...G(C0[0], 0)).setY(0)).normalize(); p.slab.push({ ...S2, rim, t0: 0.85 + rim * 0.75 + R(0, 0.35), hang: rim > 0.95 && r() < 0.42, heave: (i === 0 || j === GZ - 1 || (j === 0 && r() < 0.4)) && r() < 0.75 ? R(0.35, 0.95) : 0, ax: V(-out.z, 0, out.x).negate(), w: R(0.5, 1.4), tw: R(-0.6, 0.6), y: 0, v: 0, a: 0, crack: R(-1, 1) });
    }
    const mk = (d, mat, extra) => { const g = new THREE.BufferGeometry(); d.P0 = new Float32Array(d.P); g.setAttribute('position', new THREE.Float32BufferAttribute(d.P, 3)); extra(g); g.computeVertexNormals(); d.g = g; d.N0 = g.attributes.normal.array.slice(); const q = new THREE.Mesh(g, mat); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; return q; };
    const pitMat = bare(pit).material, M1 = mk(top, sp.g.world.roadMat, (g) => g.setAttribute('uv', new THREE.Float32BufferAttribute(top.U, 2))), M2 = mk(kit, pitMat, (g) => { g.setAttribute('color', new THREE.Float32BufferAttribute(kit.C, 3)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(kit.F, 4)); });
    // the road's own material would cut the slabs out with the road: theirs reads the same but has no hole in it
    const own = sp.g.world.roadMat, mat = own.clone(); mat.onBeforeCompile = (sh, q) => { own.onBeforeCompile(sh, q); sh.uniforms.uHoleB = { value: new THREE.Vector4(1, 1, 0, 0) }; }; mat.customProgramCacheKey = () => 'slab'; M1.material = this.mat ||= mat; if (!this.kept) { this.kept = true; t.disposables.push(this.mat, this.tex); }
    p.top = top; p.kit = kit; p.M = [pit, M1, M2]; this.root.add(pit, M1, M2); this.root.children.forEach((o) => (o.visible = false)); p.floor = G(C0[0], 0)[1] - DEEP;
  },
  start(sp, p) { const q = sp.at(p.s, p.side * sp.t.halfWidth * 0.5); p.mid = q; for (const o of p.M) o.visible = true; shared.holeB.value.z = 1; sp.g.audio.omen(q, 'slide'); },
  step(sp, p, dt) {
    const g = sp.g, T = p.t; sp.quake(p.mid.x, p.mid.z, T < 2.6 ? 0.2 : 0);
    if (T < 3 && Math.random() < dt * 26) { const e = p.ring[Math.floor(Math.random() * p.ring.length)]; sp.dust({ x: e[0], y: e[1], z: e[2] }, 1, T > 0.8 ? 1.1 : 0.45); }
    if (!p.boomed && T > 1.05) { p.boomed = true; g.audio.explosion(p.mid, 1.8, 'collapse'); sp.quake(p.mid.x, p.mid.z, 0.9); sp.dust(p.mid, 16, 1.6); g.air.hit(V(p.mid.x, p.mid.y, p.mid.z), 0.8); sp.mow(sp.at(p.s - 9, p.side * (sp.t.halfWidth + 1)), sp.at(p.s + 9, p.side * (sp.t.halfWidth + 1)), 2.6); }
    if (T > 1 && sp.near(p, 380) && Math.random() < dt * 15) { const a = R(0, TAU), k = R(0, 0.6), e = p.ring[Math.floor(Math.random() * p.ring.length)]; g.smoke._emit(p.mid.x + (e[0] - p.mid.x) * k, p.mid.y - 1, p.mid.z + (e[2] - p.mid.z) * k, Math.cos(a), R(5, 9), Math.sin(a), R(1.8, 3), R(2.6, 4.6), 1, 2); } // seen from a long way back
    if (T < 6) for (const s of p.slab) {
      if (T < s.t0) { const k = sst(0.05, 0.8, T); s.y = -0.07 * k * Math.abs(s.crack) - 0.06 * k * (1 - s.rim); s.a = 0.028 * k * s.crack; }
      else if (s.heave) { s.v += (s.heave - s.y) * 60 * dt - s.v * 8 * dt; s.y += s.v * dt; s.a = -0.5 * s.y; } // pushed up by what went down
      else if (s.hang) { s.v += (0.75 - s.a) * 26 * dt - s.v * 3.5 * dt; s.a += s.v * dt; s.y = -0.5 * s.a; }
      else if (!s.rest) { s.v -= 14 * dt; s.y += s.v * dt; s.a += s.w * dt; s.tw *= 1 + dt * 0.4; if (s.c.y + s.y < p.floor + 0.7) { s.rest = true; s.y = p.floor + 0.7 - s.c.y; } }
      else continue;
      _q.setFromAxisAngle(s.ax, s.a); if (T > s.t0 && !s.hang && !s.heave) _q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.tw * (T - s.t0)));
      for (const [ids, d] of [[s.top, p.top], [s.kit, p.kit]]) { const P = d.g.attributes.position.array, Nn = d.g.attributes.normal.array; for (const i of ids) { const k = i * 3; _v.set(d.P0[k] - s.c.x, d.P0[k + 1] - s.c.y, d.P0[k + 2] - s.c.z).applyQuaternion(_q); P[k] = _v.x + s.c.x; P[k + 1] = _v.y + s.c.y + s.y; P[k + 2] = _v.z + s.c.z; _v.set(d.N0[k], d.N0[k + 1], d.N0[k + 2]).applyQuaternion(_q); Nn[k] = _v.x; Nn[k + 1] = _v.y; Nn[k + 2] = _v.z; } d.g.attributes.position.needsUpdate = d.g.attributes.normal.needsUpdate = true; }
    }
  },
  // metres inside the edge, negative outside
  depth(p, x, z) { const E = p.ring; let inn = false, d = 1e9; for (let i = 0, j = E.length - 1; i < E.length; j = i++) { const a = E[i], b = E[j]; if ((a[2] > z) !== (b[2] > z) && x < (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2]) + a[0]) inn = !inn; const dx = b[0] - a[0], dz = b[2] - a[2], k = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - dx * k, z - a[2] - dz * k)); } return inn ? d : -d; },
  swallows(sp, p, x, y, z) { return p.t > 1.1 && y < sp.t.heightAt(p.s) + 1.2 && this.depth(p, x, z) > 0.2; },
  sag(sp, p, x, z) { if (p.t < 1.1) return 0; const d = this.depth(p, x, z); return d > 0 ? DEEP * 0.82 * sst(0, 3.4, d) : 0; },
  reset() { shared.holeB.value.z = 0; },
};

// ---- the train --------------------------------------------------------------------------------
const CARS = [13, 11.5, 11.5, 11.5, 11.5, 11.5], GAP = 1.1, TLEN = CARS.reduce((a, b) => a + b + GAP, 0) - GAP, GRADE = 0.05, HOLD = 1.2;
const train = {
  reach: 0, say: 'RUNAWAY TRAIN', way: 'GO BEHIND IT', shut: true, back: 16,
  mouth: (sp) => sp.t.wallDist + 25,
  bed(sp, s) { // rail height along the line: never under the ground, never steep, level at the road
    const y = sp.t.heightAt(s) + 0.03, n = Math.ceil((this.mouth(sp) + 14) / 3), G = new Map(); for (let i = -n; i <= n; i++) { const l = i * 3; if (Math.abs(l) <= sp.t.halfWidth + 2.5) { G.set(i, y); continue; } let h = -1e9; for (const z of [-2.4, 0, 2.4]) h = Math.max(h, sp.at(s + z, l).y + 0.25); G.set(i, h); }
    const out = new Map(); for (let i = -n; i <= n; i++) { let h = -1e9; for (let j = -n; j <= n; j++) h = Math.max(h, G.get(j) - Math.abs(i - j) * 3 * GRADE); out.set(i, h); } return { y, n, out, ok: out.get(0) < y + 0.05 };
  },
  fits(sp, s) {
    const t = sp.t, W = sp.g.world, e = this.mouth(sp) + 12; if (Math.abs(t.heightAt(s + 8) - t.heightAt(s - 8)) > 0.7) return false; for (const z of [-6, 0, 6]) { const m = t.interpAt(s + z); if (m.wallL < t.wallDist - 0.5 || m.wallR < t.wallDist - 0.5) return false; }
    for (const g of [1, -1]) for (let l = t.halfWidth + 4; l <= e; l += 4) { const q = sp.at(s, g * l); if (W.land.query(q.x, q.z).d < l - 5 || q.y < q.m.y - 7 || (W.land.sea != null && q.y < W.land.sea + 0.4) || !sp.clear(q.x, q.z, 3.2)) return false; } return this.bed(sp, s).ok;
  },
  build(sp, make, r) {
    const cars = [], bog = (K, z) => { for (const x of [-0.78, 0.78]) { for (const d of [-0.9, 0.9]) K.lathe('kit', [[0.46, 0], [0.5, 0.04], [0.46, 0.14]], 16, { x: x - 0.07, y: 0.5, z: z + d, rz: Math.PI / 2, ...STEEL }); K.box('kit', 0.16, 0.34, 2.6, { x: x * 1.25, y: 0.4, z, col: COL.dark, surf: S.rust }); } K.box('kit', 1.7, 0.3, 0.7, { y: 0.55, z, col: COL.dark, surf: S.rust }); };
    CARS.forEach((L, i) => cars.push(make((K) => { // +z is the way it runs
      bog(K, L / 2 - 2.2); bog(K, -L / 2 + 2.2); K.box('kit', 0.4, 0.3, L + 0.9, { y: 0.85, col: COL.dark, surf: S.rust });
      if (i === 0) {
        const c = { col: hex(0x7c3a24), surf: S.paint }; K.box('kit', 2.8, 0.5, L, { y: 1.05, ...RUST }); K.box('kit', 1.9, 2.0, 7, { y: 1.5, z: -2.6, ...c }); K.box('kit', 2.8, 2.7, 2.6, { y: 1.5, z: 2.6, ...c }); K.box('kit', 2.9, 0.14, 2.9, { y: 4.15, z: 2.6, col: COL.dark, surf: S.rust }); K.box('kit', 1.9, 1.7, 2.4, { y: 1.5, z: 5.0, ...c });
        K.box('kit', 2.3, 0.8, 0.06, { y: 3.05, z: 3.92, col: COL.black, surf: S.glass }); for (const s of [-1, 1]) { K.box('kit', 0.06, 0.8, 1.7, { x: s * 1.41, y: 3.05, z: 2.6, col: COL.black, surf: S.glass }); for (let k = 0; k < 8; k++) K.box('kit', 0.05, 1.3, 0.5, { x: s * 0.97, y: 1.8, z: -5.6 + k * 0.8, col: mul(c.col, 0.5), surf: S.rust }); K.beam([s * 1.32, 2.5, -6], [s * 1.32, 2.5, 6.1], 0.05, STEEL); for (let z = -6; z < 6.2; z += 1.7) K.beam([s * 1.32, 1.5, z], [s * 1.32, 2.5, z], 0.05, STEEL); }
        K.hull([[6.2, 0.25], [7.6, 0.25], [6.3, 1.9]], 1.55, 1.2, { col: hex(0x3a3632), surf: S.rust }); for (let k = -3; k <= 3; k++) K.beam([k * 0.42, 0.25, 7.65], [k * 0.34, 1.9, 6.36], 0.09, { col: COL.yellow, surf: S.paint }); K.lathe('kit', [[0.34, 0], [0.34, 0.12]], 14, { y: 2.75, z: 6.2, rx: Math.PI / 2, col: hex(0xffe0a0), surf: [0.4, 0, 0, 22] }); K.lathe('kit', [[0.3, 0], [0.24, 0.9]], 12, { y: 3.5, z: -3, ...RUST, inner: true }); for (const s of [-0.5, 0.5]) K.lathe('kit', [[0.05, 0], [0.16, 0.7]], 10, { x: s * 0.4, y: 4.4, z: 2.4, rx: Math.PI / 2, ...STEEL, inner: true });
      } else if (i === 1 || i === 4) { // tank
        const c = { col: i === 1 ? hex(0x4a4c46) : hex(0x8a8474), surf: S.rust }; K.lathe('kit', [[0.4, -L / 2 + 0.2], [1.25, -L / 2 + 0.6], [1.42, -L / 2 + 1.1], [1.42, L / 2 - 1.1], [1.25, L / 2 - 0.6], [0.4, L / 2 - 0.2]], 22, { y: 2.55, rx: Math.PI / 2, ...c }); K.lathe('kit', [[0.5, 0], [0.5, 0.5], [0.2, 0.6]], 14, { y: 3.9, ...RUST }); for (const z of [-3.4, 0, 3.4]) K.lathe('kit', [[1.45, 0], [1.45, 0.14]], 22, { y: 2.55, z, rx: Math.PI / 2, ...RUST, cap: false }); K.box('kit', 2.4, 0.2, L - 0.6, { y: 1.05, ...RUST });
      } else if (i === 2 || i === 5) { // boxcar
        const c = { col: hex(i === 2 ? 0x5e3a2a : 0x445250), surf: S.paint }, w = 2.8, h = 2.9; K.box('kit', w, h, L - 0.3, { y: 1.1, ...c }); for (const s of [-1, 1]) { for (let k = 0; k < 13; k++) K.box('kit', 0.1, h - 0.1, 0.14, { x: s * w / 2, y: 1.12, z: -L / 2 + 0.5 + k * (L - 1) / 12, col: mul(c.col, 0.75), surf: S.rust }); K.box('kit', 0.12, h - 0.4, 2.3, { x: s * (w / 2 + 0.06), y: 1.2, z: 1, col: mul(c.col, 1.25), surf: S.paint }); } K.box('kit', w + 0.1, 0.12, L - 0.1, { y: 4, col: COL.dark, surf: S.rust }); K.box('kit', 0.6, 0.08, L, { y: 4.14, ...RUST });
      } else { // hopper full of scrap
        const c = { col: hex(0x57503f), surf: S.rust }, w = 2.8; K.box('kit', w, 0.2, L - 0.4, { y: 1.1, ...c }); for (const s of [-1, 1]) { K.box('kit', 0.1, 1.9, L - 0.4, { x: s * w / 2, y: 1.2, ...c }); K.box('kit', w, 1.9, 0.1, { z: s * (L / 2 - 0.2), y: 1.2, ...c }); for (let k = 0; k < 9; k++) K.box('kit', 0.16, 1.9, 0.12, { x: s * (w / 2 + 0.07), y: 1.2, z: -L / 2 + 0.7 + k * (L - 1.4) / 8, col: mul(c.col, 0.7), surf: S.rust }); } for (let k = 0; k < 34; k++) K.rock(rr(r, 0.3, 0.7), r, { x: rr(r, -1, 1), y: rr(r, 2.4, 3.3), z: rr(r, -L / 2 + 0.9, L / 2 - 0.9), col: k % 3 ? COL.rust : COL.steel, surf: S.rust });
      }
    })));
    this.line = new THREE.Group(); this.lamps = [0, 1].map((k) => make((K) => { for (const s of [-1, 1]) for (const f of [-1, 1]) K.lathe('kit', [[0.2, 0], [0.16, 0.05], [0.02, 0.07]], 14, { x: s * (sp.t.halfWidth + 1.7) + (k ? 0.42 : -0.42), y: 2.55, z: s * -4 + (f > 0 ? 0.12 : -0.12), ry: f > 0 ? 0 : Math.PI, rx: Math.PI / 2, col: hex(0xff2a10), surf: [0.4, 0, 0, 16] }); })); return [this.line, ...this.lamps, ...cars];
  },
  place(sp, p, make) {
    const t = sp.t, B = (p.bed = this.bed(sp, p.s)), M = this.mouth(sp), hw = t.halfWidth, m = t.interpAt(p.s), L = this.line; p.gap = 0; p.lead = 6; p.front = -M - 4; p.v = 26; p.m = m; p.near = p.s - 5; p.far = p.s + 3.5; for (const o of [...L.children]) { L.remove(o); o.traverse((q) => q.geometry?.dispose()); }
    const y0 = m.y, at = (i) => B.out.get(clamp(i, -B.n, B.n)) - y0, H = (l) => { const f = l / 3, i = Math.floor(f); return at(i) + (at(i + 1) - at(i)) * (f - i); }; p.H = H;
    L.add(make((K) => {
      for (let l = -M - 9; l < M + 9; l += 0.62) { if (Math.abs(l) < hw + 1.2) continue; K.box('kit', 0.26, 0.16, 2.5, { x: l, y: H(l) - 0.13, z: R(-0.06, 0.06), ry: R(-0.05, 0.05), col: mul(COL.woodD, R(0.8, 1.3)), surf: S.wood }); }
      for (let l = -M - 9; l < M + 9; l += 3) { const a = H(l), b = H(l + 3), road = Math.abs(l + 1.5) < hw + 1.5; for (const z of [-0.74, 0.74]) K.beam([l, a + (road ? 0.0 : 0.08), z], [l + 3, b + (road ? 0.0 : 0.08), z], road ? 0.09 : 0.14, { col: road ? hex(0x8a8680) : hex(0x6b5140), surf: road ? [0.35, 0.7, 0.1, 0] : S.rust });
        if (!road) { const c = mul(hex(0x6a6258), R(0.9, 1.1)), w0 = 1.9, w1 = 5.4; for (const s of [-1, 1]) K.quad('kit', [l, a - 0.06, s * w0], [l + 3, b - 0.06, s * w0], [l + 3, b - 5, s * w1 * 1.6], [l, a - 5, s * w1 * 1.6], c, S.rock); K.quad('kit', [l, a - 0.06, w0], [l + 3, b - 0.06, w0], [l + 3, b - 0.06, -w0], [l, a - 0.06, -w0], c, S.rock); for (let k = 0; k < 5; k++) K.rock(R(0.08, 0.2), Math.random, { x: l + R(0, 3), y: a - 0.03, z: R(-1.8, 1.8), col: c, surf: S.rock }); } }
      for (const z of [-1.5, 0, 1.5]) for (let k = 0; k < 6; k++) if (Math.random() > 0.12) K.box('kit', hw * 2 / 6 - 0.06, 0.05, z ? 1.1 : 1.2, { x: -hw + (k + 0.5) * hw * 2 / 6, y: 0.0, z: z * 0.98, ry: R(-0.01, 0.01), col: mul(COL.woodD, R(0.9, 1.4)), surf: S.wood });
      for (const s of [-1, 1]) K.at(s * (hw + 1.7), at(Math.round(s * (hw + 1.7) / 3)) - 0.1, s * -4, 0, () => { K.beam([0, -1, 0], [0, 3.7, 0], 0.14, { col: COL.white, surf: S.paint, round: 7 }); for (const a of [-0.8, 0.8]) K.box('kit', 1.9, 0.2, 0.05, { y: 3.3, rz: a, z: 0.08, col: COL.white, surf: S.paint }); K.box('kit', 1.3, 0.5, 0.12, { y: 2.3, col: COL.black, surf: S.paint }); });
      for (const s of [-1, 1]) K.at(s * M, H(s * M), 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, () => { // a gallery it comes out of, and one it goes into
        for (const x of [-1, 1]) { K.box('kit', 1.3, 13, 12, { x: x * 3.1, y: -6, z: 5.4, col: COL.conc }); K.box('kit', 7, 6.5, 0.9, { x: x * 6.6, y: -3.4, z: 1.2 + 0, ry: x * -0.5, taper: 0.9, col: COL.concD }); } K.box('kit', 8, 1.5, 12.6, { y: 5.6, z: 5.4, col: COL.concD }); K.box('kit', 8.6, 1.0, 0.8, { y: 6.6, z: -0.4, col: COL.concL }); K.box('kit', 5, 7, 0.3, { y: -0.6, z: 11, col: COL.black, surf: S.rock }); for (let k = 0; k < 9; k++) K.box('kit', 0.95, 0.5, 0.06, { x: -4 + k, y: 5.9, z: -0.92, rz: 0.6, col: k % 2 ? COL.black : COL.yellow, surf: S.paint }); for (let k = 0; k < 16; k++) K.rock(R(0.4, 1.2), Math.random, { x: R(-6, 6), y: 7.1, z: R(1, 11), col: hex(sp.g.world.look.ground.soil), surf: S.rock });
      });
    })); L.position.set(m.x, y0, m.z); L.rotation.set(0, m.angle, 0); for (const o of this.lamps) { o.position.copy(L.position); o.rotation.copy(L.rotation); o.visible = false; } this.set(sp, p);
  },
  // front is how far along the line the nose is, counted from the side it comes from
  set(sp, p) {
    const cars = sp.parts.train.slice(3), m = p.m, sg = p.side, M = this.mouth(sp); let f = p.front;
    CARS.forEach((L, i) => { const c = f - L / 2, l = -c * sg, o = cars[i], ya = p.H(-(c + 3) * sg), yb = p.H(-(c - 3) * sg); o.visible = Math.abs(c) < M + 5.5 && p.front > -M - 3; o.position.set(m.x + m.nx * l, m.y + (ya + yb) / 2 + 0.1, m.z + m.nz * l); o.rotation.set(-Math.atan2(ya - yb, 6) + Math.sin(p.front * 0.7 + i) * 0.003, Math.atan2(-m.nx * sg, -m.nz * sg), Math.sin(p.front * 0.45 + i * 1.3) * 0.012, 'YXZ'); f -= L + GAP; }); p.tail = f + GAP;
  },
  start(sp, p) { const m = p.m, M = this.mouth(sp); p.at = V(m.x + m.nx * M * p.side, m.y + 2, m.z + m.nz * M * p.side); p.voice = sp.g.audio.omen(p.at, 'train'); },
  step(sp, p, dt) {
    const g = sp.g, P = sp.who(p), hw = sp.t.halfWidth, M = this.mouth(sp); if (p.t < 40) this.lamps.forEach((o, k) => (o.visible = p.tail < hw + 6 && (p.t * 2.2 | 0) % 2 === k));
    // it leaves just as you get there: a little faster or slower for whoever is coming, never by much
    const eta = clamp((p.s - 4 - P.info.s) / Math.max(P.speed, 14), 0.3, 8), left = (P.info.s < p.s ? P.info.lateral * -p.side : -hw) + 4.5 - p.tail, want = left > 0 && P.info.s < p.s ? clamp(left / Math.max(0.2, eta - 0.8), 24, 38) : 28; p.v += clamp(want - p.v, -10 * dt, 14 * dt); if (p.t > HOLD) p.front += p.v * dt; this.set(sp, p);
    const nose = clamp(p.front, -M, M), tail = clamp(p.tail, -M, M), m = p.m, W = (c, y) => V(m.x - m.nx * c * p.side, m.y + p.H(-c * p.side) + y, m.z - m.nz * c * p.side); p.voice?.move(W(clamp((nose + tail) / 2, -M, M), 2)); // its voice travels with it
    if (p.tail > M + 6) { p.state = 'gone'; for (const o of sp.parts.train.slice(3)) o.visible = false; return; }
    if (nose > -hw - 6 && tail < hw + 6) { sp.quake(m.x, m.z, 0.3); if (Math.random() < dt * 22) { const z = Math.random() < 0.5 ? 0.75 : -0.75, c = R(Math.max(tail, -hw), Math.min(nose, hw)), q = W(c, 0.1); g.sparks.burst({ x: q.x + m.tx * z, y: q.y, z: q.z + m.tz * z }, 5, 7); } if (Math.random() < dt * 26) { const q = W(R(Math.max(tail, -M), Math.min(nose, M)), 0.2); sp.dust(q, 1, 0.8); } }
    for (const s of [-1, 1]) { const q = sp.at(p.s - 4 * s, s * (hw + 1.7)), v = V(q.x, m.y + 1, q.z); p.solids.push({ a: v, b: v, r: 0.12 }); } // the crossing signs
    if (nose > tail) p.solids.push({ a: W(nose - 1.2, 1.6), b: W(Math.max(tail + 1.2, -M), 1.6), r: 1.46 }); // as wide as the cars
    if (tail > hw + 2) p.near = 1e9; // road is open again
  },
  // stop for it, unless you will be across before it gets here or it will be gone when you arrive
  tell(sp, p, ai, ds) { const hw = sp.t.halfWidth, eta = ds / Math.max(ai.speed, 6), hold = Math.max(0, HOLD - p.t), inn = hold + (-hw - 2 - p.front) / p.v, out = hold + (hw * 0.4 - p.tail) / p.v; if ((eta + 0.35 < inn && ds > 0) || eta > out + 0.25) return null; return { ds: ds - 3, v: 0, lat: ai.lateral }; },
};

// ---- the twister -----------------------------------------------------------------------------------
const TALL = 92, NOISE = 'float h3(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); } float fb(vec3 p){ return n3(p)*0.55+n3(p*2.3+7.1)*0.28+n3(p*5.1+3.7)*0.17; }';
const twister = {
  reach: 0, say: 'TWISTER', way: 'STAY', cross: true,
  fits: () => true,
  build(sp, make, r) {
    const W = sp.g.world, L = W.look, dust = new THREE.Color(L.ground.soil).lerp(new THREE.Color(L.ground.sand || L.ground.soil), 0.5), sun = new THREE.Color(L.sun), g = new THREE.CylinderGeometry(1, 1, 1, 44, 40, true).translate(0, 0.5, 0), root = new THREE.Group();
    const mk = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: k ? THREE.FrontSide : THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uT: { value: 0 }, uK: { value: 1 }, uW: { value: k }, uDust: { value: dust }, uSun: { value: sun }, uDir: { value: W.sky.sunDir.clone() }, uFog: { value: W.fog0 }, uFar: W.farU || { value: sp.g.scene.fog.far } },
      vertexShader: `uniform float uT,uW; varying float vH; varying vec3 vN,vP,vQ; void main(){ float h=uv.y, a=uv.x*6.28318; vH=h; vec2 d=vec2(cos(a),sin(a));
        float rad=mix(1.5,13.0,pow(h,1.55))+3.2*exp(-h*22.0); rad*=1.0+uW*0.45+0.11*sin(a*3.0+uT*5.0-h*16.0)+0.07*sin(a*5.0-uT*3.0+h*31.0); rad+=uW*1.2;
        vec2 c=vec2(sin(uT*0.7+h*3.3),cos(uT*0.55+h*2.6))*h*8.0+vec2(sin(uT*2.1+h*9.0),cos(uT*1.7+h*8.0))*1.1*h; 
        vec3 p=vec3(d.x*rad+c.x,h*${TALL.toFixed(1)},d.y*rad+c.y); vN=vec3(d.x,-0.18,d.y); vQ=vec3(d,h); vec4 w=modelMatrix*vec4(p,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${NOISE} uniform float uT,uK,uW,uFar; uniform vec3 uDust,uSun,uDir,uFog; varying float vH; varying vec3 vN,vP,vQ;
        void main(){ float h=vH, sp=uT*(5.2-3.0*h)*(1.0-0.4*uW)+h*7.0, c=cos(sp),s=sin(sp); vec2 d=mat2(c,-s,s,c)*vQ.xy; float n=fb(vec3(d*(1.7+uW),h*13.0-uT*(1.3+uW))), n2=fb(vec3(d*3.6,h*34.0-uT*2.4));
          vec3 V=cameraPosition-vP; float D=length(V); V/=D; float f=abs(dot(normalize(vN),V)); float edge=smoothstep(0.05,0.62,f+(n-0.5)*0.5);
          float a=edge*mix(0.35+0.95*smoothstep(0.25,0.7,n),smoothstep(0.42,0.8,n2)*0.55,uW); a*=1.0-smoothstep(0.72,1.0,h); a*=smoothstep(0.0,0.012,h); a=clamp(a*uK,0.0,0.97); if(a<0.01) discard;
          float l=0.5+0.5*dot(normalize(vN),uDir); vec3 col=uDust*(0.16+0.62*l*l*uSun+0.10*n2)*(0.55+0.75*n)*(0.75+0.5*h); col=mix(col,uFog,clamp(D/uFar,0.0,1.0)*0.75+smoothstep(0.55,1.0,h)*0.35); gl_FragColor=vec4(col*a,a); }` });
    this.skin = [mk(0), mk(1)]; for (const m of this.skin) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 4; root.add(q); sp.t.disposables.push(m); } sp.t.disposables.push(g);
    const bit = bare(make((K) => { K.box('kit', 1, 0.08, 1, { col: COL.rust, surf: S.rust }); K.box('kit', 0.12, 0.12, 1.3, { x: 0.3, y: 0.05, col: COL.wood, surf: S.wood }); })); this.bits = new THREE.InstancedMesh(bit.geometry, bit.material, 54); this.bits.frustumCulled = false; this.bits.castShadow = true; root.add(this.bits);
    this.orb = Array.from({ length: 54 }, () => ({ h: Math.pow(r(), 1.8) * 40, a: r() * TAU, w: rr(r, 1.7, 3.2), q: rr(r, 1.1, 2.1), s: [rr(r, 0.2, 1.5), 1, rr(r, 0.2, 1.7)], t: rr(r, 0, 9), up: rr(r, 1, 4) })); return [root];
  },
  place(sp, p) { p.lat = p.side * (sp.t.wallDist + 40); p.v = 0; p.k = 1; p.gap = p.side * sp.t.halfWidth * 0.68; p.lead = 5.4; p.near = p.s - 5; p.far = p.s + 5; this.put(sp, p, 0); },
  put(sp, p, dt) {
    const o = sp.parts.twister[0], T = (this.T = (this.T || 0) + dt), wob = Math.sin(T * 0.8) * 2.2, q = sp.at(p.s + wob, p.lat), M = new THREE.Matrix4(); o.position.set(q.x, q.y - 0.4, q.z); p.eye = q; for (const m of this.skin) { m.uniforms.uT.value = T; m.uniforms.uK.value = p.k; }
    this.orb.forEach((b, i) => { b.a -= b.w * dt * (1.6 - b.h / 60); b.h += b.up * dt; if (b.h > 44) b.h = 0; const h = b.h / TALL, rad = (1.5 + 11.5 * Math.pow(h, 1.55) + 3.2 * Math.exp(-h * 22)) * b.q + 1; M.compose(_v.set(Math.cos(b.a) * rad + Math.sin(T * 0.7 + h * 3.3) * h * 8, b.h + 0.4, Math.sin(b.a) * rad + Math.cos(T * 0.55 + h * 2.6) * h * 8), _q.setFromEuler(_e.set(T * b.w + b.t, T * 2.1 + b.t, b.t)), V(...b.s).multiplyScalar(p.k > 0.5 ? 1 : 0.001)); this.bits.setMatrixAt(i, M); }); this.bits.instanceMatrix.needsUpdate = true;
    if (sp.near(p, 330) && p.k > 0.4) { if (Math.random() < dt * 34) { const a = Math.random() * TAU, d = R(2, 6); sp.g.smoke._emit(q.x + Math.cos(a) * d, q.y + R(0, 1.5), q.z + Math.sin(a) * d, Math.sin(a) * 9, R(1.5, 5), -Math.cos(a) * 9, R(1, 2), R(3, 6), 1, 2); } }
  },
  idle(sp, p, dt) { p.lat = p.side * (sp.t.wallDist + 40 + Math.sin(sp.g.raceT * 0.13) * 7); this.put(sp, p, dt); },
  start(sp, p) { p.voice = sp.g.audio.omen(p.eye, 'wind'); },
  step(sp, p, dt) {
    const g = sp.g, P = sp.who(p), hw = sp.t.halfWidth, dir = -p.side, ahead = P.info.s < p.s, eta = clamp((p.s - P.info.s) / Math.max(P.speed, 14), 0.4, 9), rem = (dir * hw * 0.42 - p.lat) * dir, want = ahead && rem > 0 ? clamp(rem / eta, 6, 19) : ahead ? 2.5 : 11; // on the far half of the road when you come by
    p.v += clamp(want - p.v, -16 * dt, 13 * dt); p.lat += dir * p.v * dt; this.put(sp, p, dt); p.voice?.move(p.eye); sp.quake(p.eye.x, p.eye.z, 0.16);
    if (p.lat * dir > sp.t.wallDist + 25) { p.k = Math.max(0, p.k - dt * 0.35); if (!p.k) { p.state = 'gone'; sp.parts.twister[0].visible = false; p.voice?.stop(); return; } }
    if (Math.abs(p.lat) < hw + 6) p.solids.push({ a: V(p.eye.x, p.eye.y, p.eye.z), b: V(p.eye.x, p.eye.y, p.eye.z), r: 2.5, toss: 5 }); else if (p.lat * dir > 0) p.near = 1e9;
  },
};

export const DISASTERS = { tree, turbine, pylon, idol, crane, boxes, slide, train, twister, sink };
