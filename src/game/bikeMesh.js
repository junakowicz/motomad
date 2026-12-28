import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, wrapped, ammoBox, loom, stud } from './scrap.js';
import { maskMotion } from './materials.js';
import { limber } from './give.js';
import { over } from './fit.js';
import { suitArmour, suitOf, suitShoulders } from './suits.js';
import { worn } from './wear.js';
import { reshade, shades } from './physique.js';
import { buildRider } from './rider.js';
import { lieOn } from './rest.js';
import { buildGun } from './guns.js';
import { RAKE, machineMat, mix, palette, makeWheel, caliper, lump, HP, podFilter } from './bikeParts.js';
import { fitBikeGun, buildBikeGun } from './bikeGuns.js';
import { now as lvl } from './detail.js';
import { CUSTOMS } from './customs.js';

// Procedural motorcycle + rider, asset-free but sculpted: lofted bodywork,
// swept pipes and turned metal, all merged into a handful of meshes that share
// one aged material per machine.
//
// Built facing +Z, pivot at the ground contact point. The machine is jointed the
// way a real one is: root > chassis > steering head > sliding fork legs > wheel,
// and chassis > swingarm > wheel. A bike steered at the hub has something of the kind
// in front too (R.F): arms turning on rig.noseP, or, without one, legs that slide the
// way the wheel does. poseBike() works the suspension.
// createBikeMesh -> { group, chassis, rig, wheels[front,rear], rider, tailOffset, mat, style }

// ---- assembly ----------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0);

export function createBikeMesh(colors, style = 'sport', number = 0, look = null, light = false) { // light: somebody else's machine, never looked at from arm's length
  if (!CUSTOMS[style]) style = 'sport'; // a kind nobody knows
  const grp = new THREE.Group();
  grp.rotation.order = 'YXZ'; // yaw, then pitch (wheelie), then roll (lean)
  const C = CUSTOMS[style], M = palette(colors), mat = machineMat(C.coat);
  light ||= lvl.rank < 2; C.grade?.(light);
  const chassis = new THREE.Group(), steer = new THREE.Group(), lower = new THREE.Group(), arm = new THREE.Group(), nose = new THREE.Group(), front = new THREE.Group(), rear = new THREE.Group();
  const wm = () => new Mold({ worn: !C.clean, fine: true }), R = { K: wm(), S: wm(), L: wm(), A: wm(), F: wm(), give: [], steer: new THREE.Group(), low: new THREE.Group(), bare: !!look?.bare }; // steer, low: for what is not of metal and turns with the bars, or slides with the front wheel
  const rig = { ...C.rig }, [wf, wr] = C.wheels(mat, M), tailOffset = new THREE.Vector3(...C.tail); C.build(R, chassis, mat, M, number);
  front.add(wf); rear.add(wr);
  const hang = (parent, o, p, things) => { o.position.copy(p); parent.add(o); const inner = new THREE.Group(); inner.position.copy(p).negate(); o.add(inner); for (const t of things) if (t) inner.add(t); return inner; };
  const mesh = (K) => (K.parts.length ? K.mesh(mat) : null);
  const limp = limber(R), body = mesh(R.K), turns = mesh(R.S), slides = mesh(R.L); chassis.add(body); front.position.set(0, rig.rf, rig.wf); rear.position.set(0, rig.rr, rig.wr);
  const si = hang(chassis, steer, rig.pivot, [turns, R.steer]);
  rig.hub ??= !rig.slide.z; if (rig.hub) hang(chassis, lower, new THREE.Vector3(0, rig.rf, rig.wf), [front, slides, R.low]); else hang(si, lower, new THREE.Vector3(), [front, slides, R.low]);
  hang(chassis, arm, rig.armP, [rear, mesh(R.A)]); if (R.F.parts.length) { hang(chassis, nose, rig.noseP || new THREE.Vector3(), [mesh(R.F)]); rig.nose = nose; } // arms or legs in front as well, on a wheel steered at the hub
  Object.assign(rig, { steer, lower, arm, home: lower.position.clone(), steerQ: new THREE.Quaternion(), give: limp?.({ K: body, S: turns, L: slides }, rig) });
  // nobody out here has new leathers either
  const old = (c, k, l) => { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s * k, Math.min(0.46, h.l * l)); return mix(q.getHex(), 0x3a2c1e, 0.2); };
  const rider = buildRider({ ...colors, body: old(colors.body, 0.72, 0.5), accent: old(colors.accent, 0.65, 0.52), helmet: old(colors.helmet, 0.74, 0.52) }, M, style, look); chassis.add(rider.group); grp.add(chassis);
  rider.rest = lieOn(rider, style, body); // how low that chest gets before it meets the tank
  maskMotion(grp);
  const pm = { group: grp, chassis, body, rig, wheels: [wf, wr], rider, tailOffset, mat, style, M, rack: C.rack, whip: C.whip, wide: C.wide, live: mat.userData.live, light };
  poseBike(pm, 0, 0, 0);
  return pm;
}

// steer angle (+ = left), fork and shock compression in metres past static sag
export function poseBike(pm, angle, cf, cr) {
  const r = pm.rig, c = pm.chassis, wb = r.wf - r.wr, k = (cf - cr) / wb;
  c.rotation.x = Math.atan(k); c.position.y = -(cr - k * r.wr); // nose drops as the fork dives
  r.steerQ.setFromAxisAngle(r.axis, angle); r.steer.quaternion.copy(r.steerQ);
  if (r.hub) r.lower.quaternion.setFromAxisAngle(UP, Math.max(-(r.turn ?? 0.16), Math.min(r.turn ?? 0.16, angle)));
  r.lower.position.copy(r.home).addScaledVector(r.slide, cf / r.slide.y); r.give?.(angle, cf / r.slide.y);
  r.arm.rotation.x = Math.asin(Math.max(-0.4, Math.min(0.4, cr / Math.abs(r.wr - r.armP.z))));
  if (r.nose) { if (r.noseP) r.nose.rotation.x = -Math.asin(Math.max(-0.4, Math.min(0.4, cf / (r.wf - r.noseP.z)))); else r.nose.position.copy(r.slide).multiplyScalar(cf / r.slide.y); }
  pm.live?.pose(angle, cf, cr, r.turn ?? 0.16); // what stretches between the frame and the wheels
}

// ---------------------------------------------------------------------------
// applyGearVisuals — the loadout you bought is the loadout you SEE. Bolts
// weapon furniture onto the gun arm, armour plate onto the rider, and
// exhaust hardware onto the bike by career engine level. Idempotent: strips
// its previous additions first, so weapon hot-swaps in-race re-dress cleanly.
// Shared by the race (player mesh) and the garage viewer.
// ---------------------------------------------------------------------------

// Plate is drawn over one flat-backed torso and beaten to the one it is for. What each side of
// this rider's trunk is like, as one smooth curve a sheet of steel could take, in the frame plates hang in
const TRUNK = ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'pelvis'], FLAT = { back: (x) => -(0.137 - 1.46 * x * x), front: (x) => 0.127 - 1.56 * x * x };
function trunkOf(R) {
  if (R.back.userData.trunk) return R.back.userData.trunk;
  R.back.updateMatrix(); const to = new THREE.Matrix4().makeTranslation(R.J.spine_03.x, R.J.spine_03.y, R.J.spine_03.z).multiply(R.back.matrix).invert(), g = R.lods[0], P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex.array, ok = new Set(TRUNK.map((b) => R.skel.bones.indexOf(R.bones[b]))), p = new THREE.Vector3(), n = new THREE.Vector3();
  const base = (x, y) => [1, y, y * y, x * x, x * x * y], side = (s, w, y0, y1) => {
    const A = Array.from({ length: 5 }, () => new Float64Array(6)), pts = []; for (let i = 0; i < P.count; i++) { if (!ok.has(SI[i * 4])) continue; p.fromBufferAttribute(P, i).applyMatrix4(to); if (Math.abs(p.x) > w || p.y < y0 || p.y > y1 || p.z * s < 0) continue; if (n.fromBufferAttribute(N, i).transformDirection(to).z * s < 0.35) continue; const b = base(p.x, p.y); for (let r = 0; r < 5; r++) { for (let c = 0; c < 5; c++) A[r][c] += b[r] * b[c]; A[r][5] += b[r] * p.z; } pts.push([p.x, p.y, p.z]); }
    if (pts.length < 12) return null; for (let c = 0; c < 5; c++) { A[c][c] += 1e-9; for (let r = 0; r < 5; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let q = c; q < 6; q++) A[r][q] -= k * A[c][q]; } }
    const k = A.map((r, i) => r[5] / r[i]), at = (x, y) => { const X = Math.max(-w, Math.min(w, x)), Y = Math.max(y0, Math.min(y1, y)); return base(X, Y).reduce((t, b, i) => t + b * k[i], 0); }, off = pts.map(([x, y, z]) => (z - at(x, y)) * s).sort((a, b) => a - b)[Math.floor(pts.length * 0.88)]; return (x, y) => at(x, y) + s * off; };
  return (R.back.userData.trunk = { back: side(-1, 0.15, -0.18, 0.19), front: side(1, 0.13, -0.09, 0.17) });
}
function beat(R, mesh) {
  const T = trunkOf(R), g = mesh?.geometry; if (!g) return; const P = g.attributes.position, before = shades(g), ss = THREE.MathUtils.smoothstep;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = z < 0 ? 'back' : 'front', w = (1 - ss(y, 0.18, 0.25)) * ss(Math.abs(z), 0.02, 0.07); if (w && T[s]) P.setZ(i, z + w * (T[s](x, y) - FLAT[s](Math.max(-0.16, Math.min(0.16, x))))); }
  P.needsUpdate = true; reshade(g, before); before.dispose(); g.computeBoundingSphere();
}
function mount(host, key, build, mat) {
  const old = host.userData[key];
  if (old) { host.remove(old); old.geometry?.dispose(); host.userData[key] = null; }
  const K = new Mold({ worn: key === 'gearEngine' }); build(K);
  if (!K.parts.length) return;
  const m = K.mesh(mat); host.userData[key] = m; host.add(m);
}

// what each engine level bolts on; the race bike and the garage card share it
function engineGear(K, engineLvl) {
  const steelB = fin(0x3a4048, 0.35, 0.9, 0.1);
  const chrome = fin(0x77736c, 0.42, 0.9, 0.55), hot = fin(0x5f4534, 0.5, 0.85, 0.75);
  if (engineLvl >= 1) { // second pipe, left side
    K.add(tube([[-0.05, 0.25, 0.08], [-0.1, 0.25, -0.12], [-0.15, 0.33, -0.32], [-0.17, 0.43, -0.44]], 0.025, 16, 10), hot);
    K.add(loft([[-0.38, 0, 0, 0.03, 0.03, 1], [-0.42, 0, 0, 0.048, 0.055, 0.85], [-0.7, 0, 0, 0.05, 0.057, 0.85], [-0.74, 0, 0, 0.036, 0.042, 0.9]], { seg: 16, sub: 2 }).rotateX(0.42).translate(-0.175, 0.21, -0.025), chrome);
  }
  if (engineLvl >= 2) for (const s of [1, -1]) { // supercharger snouts + braided lines
    K.add(turn([[0.018, -0.03], [0.036, -0.02], [0.04, 0.02], [0.03, 0.03], [0.026, 0.0]], 14, 'z').translate(s * 0.215, 0.62, 0.1), chrome); K.add(tube([[s * 0.205, 0.62, 0.06], [s * 0.21, 0.54, 0.0], [s * 0.15, 0.48, -0.02]], 0.013, 10, 8), steelB);
  }
  if (engineLvl >= 3) { // open zoomie stacks, race-red cam cover
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) K.add(tube([[s * 0.12, 0.5, -0.1 - i * 0.05], [s * 0.19, 0.56, -0.26 - i * 0.05], [s * 0.21, 0.68, -0.42 - i * 0.06]], 0.017, 10, 8), hot);
    K.add(rbox(0.27, 0.03, 0.15, 0.01, 0, 0.67, 0.13, 0.32), fin(0x5c2018, 0.6, 0.2, 0.5));
  }
}

// tyres by level: fresh blocks -> wider and deeper -> widest, bolts through the tread
const TYRE_W = [1, 1.06, 1.14, 1.2];
function tyreFor(mat, M, spec, L, front = false) {
  const w = spec.w * (front || spec.slim ? 1 + (TYRE_W[L] - 1) * 0.35 : TYRE_W[L]), // the front has a fork and a mudguard to clear, a slim machine both
    g = makeWheel(mat, M, { ...spec, w, tread: L });
  const K = new Mold();
  if (L >= 2) for (const s of [1, -1]) K.add(turn([[spec.r - 0.066, s * w * 0.4], [spec.r - 0.066, s * w * 0.43], [spec.r - 0.088, s * w * 0.41]], 44), M.chrome); // clamped bead ring
  if (L >= 3) for (let i = 0; i < 24; i++) for (const x of [-0.15, 0.15]) K.add(place(stud(0.0072, 0.013).rotateX(-HP).translate(x * w, spec.r + 0.0145, 0), 0, 0, 0, ((i + (x > 0 ? 0.5 : 0)) / 24) * 6.283), M.chrome);
  if (K.parts.length) g.add(K.mesh(mat));
  return g;
}
function brakeDisc(K, M, x, Rd) { // drilled, bolted to the hub on six fingers; wheel space
  K.add(turn([[Rd * 0.66, x - 0.0045], [Rd, x - 0.0045], [Rd, x + 0.0045], [Rd * 0.66, x + 0.0045], [Rd * 0.66, x - 0.0045]], 52), { ...M.chrome, r: 0.42, rust: 0.12, c: (a, y, z) => (Math.hypot(y, z) < Rd * 0.7 ? 0x5a3a26 : 0x9a9790) });
  for (let i = 0; i < 6; i++) K.add(place(rbox(0.01, Rd * 0.68, 0.018, 0.002, 0, Rd * 0.36, 0), x, 0, 0, (i / 6) * 6.283), M.gold);
  for (let i = 0; i < 24; i++) for (const s of [1, -1]) { const a = (i / 24) * 6.283, q = Rd * (i % 2 ? 0.79 : 0.9); K.add(turn([[0.0055, s * 0.0045], [0.0055, s * 0.0052], [0.0001, s * 0.0052]], 8).translate(x, Math.cos(a) * q, Math.sin(a) * q), fin(0x080706, 1)); }
}
function brakeCaliper(K, M, L, s, x, cy, cz, Rd, t) { // t round the axle, 0 = up, + = forward
  const y = cy + Math.cos(t) * Rd * 0.92, z = cz + Math.sin(t) * Rd * 0.92, k = L > 1 ? 1.12 : 0.95;
  K.add(rbox(0.05, 0.054 * k, 0.1 * k, 0.012, x, y, z, t), { ...M.accent, c: mix(M.accent.c, 0x3d2f22, 0.42), rust: 0.75 });
  for (const e of [-1, 1]) K.add(turn([[0.014 * k, 0], [0.014 * k, s * 0.007], [0.001, s * 0.008]], 14).translate(x + s * 0.025, y - Math.sin(t) * e * 0.024 * k, z + Math.cos(t) * e * 0.024 * k), X.bolt);
  return [x, y, z];
}
const DISC = [0, 0.158, 0.176, 0.192];
// a salvaged scope over one eye -> a rangefinder on top of it -> a radio and whip aerial; helmet space
function focusGear(K, M, L) {
  const lens = fin(0x24170d, 0.12, 0.35, 0.1), pad = fin(0x3e2a1a, 0.8) /* leather between it and the head */, tubeAt = (x, y, z, q, f) => { K.add(turn([[0.001, -0.05], [q * 0.8, -0.05], [q * 0.8, 0], [q, 0.004], [q, 0.045], [q * 0.82, 0.045], [q * 0.8, 0.036]], 18, 'z').translate(x, y, z), f); K.add(turn([[0.001, 0.038], [q * 0.8, 0.036]], 16, 'z').translate(x, y, z), lens); };
  if (L >= 1) {
    K.add(rbox(0.014, 0.05, 0.08, 0.004, 0.139, 0.035, 0.05), X.plate); for (const z of [0.025, 0.075]) K.add(stud(0.006, 0.005).rotateY(HP).translate(0.146, 0.05, z), X.bolt); K.add(rbox(0.02, 0.036, 0.062, 0.004, 0.126, 0.036, 0.048), pad);
    K.add(rod([0.142, 0.03, 0.08], [0.132, 0.02, 0.16], 0.007, 8), M.steel); tubeAt(0.105, 0.015, 0.185, 0.026, M.cast);
    loom(K, [0.145, 0.02, 0.03], [0.09, -0.15, -0.08], 5, 2, 0.02);
  }
  if (L >= 2) { tubeAt(0.112, 0.066, 0.165, 0.018, X.rusty); K.add(rbox(0.012, 0.05, 0.02, 0.003, 0.118, 0.042, 0.165), X.bolt); K.add(rbox(0.03, 0.03, 0.1, 0.006, 0.148, 0.072, -0.02), M.cast); }
  if (L >= 3) {
    K.add(rbox(0.036, 0.085, 0.06, 0.006, 0.15, -0.02, -0.05), fin(0x4f553f, 0.7, 0.1, 0.55)); K.add(rbox(0.004, 0.03, 0.036, 0.001, 0.17, -0.005, -0.05), M.dark); K.add(rbox(0.022, 0.05, 0.044, 0.004, 0.124, -0.02, -0.05), pad);
    K.add(tube([[0.15, 0.02, -0.065], [0.155, 0.12, -0.08], [0.15, 0.25, -0.12]], (t) => 0.0048 - t * 0.0025, 14, 6), X.bolt);
  }
}

// tyres, brakes and focus: only rebuilt when a level changes, since a weapon
// swap mid-race comes through here too
function fitUpgrades(pm, { tires = 0, brakes = 0, focus = 0 }) {
  const u = pm.group.userData, { M, mat, rig } = pm, C = CUSTOMS[pm.style], hub = rig.hub;
  if ((u.tireLvl || 0) !== tires) {
    for (const w of pm.wheels) {
      const spec = w.userData.spec, old = w.userData.tyre || [w.children[0]]; for (const m of old) { w.remove(m); m.geometry.dispose(); }
      w.userData.tyre = [...tyreFor(mat, M, spec, tires, w === pm.wheels[0]).children]; w.add(...w.userData.tyre);
    }
    u.tireLvl = tires;
  }
  if (C.brakes && (u.brakeLvl || 0) !== brakes) { // a machine with brakes of its own kind
    for (const [host, key, what] of [[pm.wheels[0], 'gearDisc', 'front wheel'], [rig.lower.children[0], 'gearCaliper', 'front caliper'], [pm.wheels[1], 'gearDisc', 'rear wheel'], [rig.arm.children[0], 'gearCaliper', 'rear caliper']]) mount(host, key, (K) => { if (brakes) C.brakes(K, brakes, what); }, mat);
    u.brakeLvl = brakes;
  }
  if ((u.brakeLvl || 0) !== brakes) {
    const Rd = DISC[brakes] * C.discs[2], xs = C.oneDisc ? [C.discs[0]] : [C.discs[0], -C.discs[0]], rx = C.discs[1], leg = C.leg ?? C.discs[0] + 0.062, fw = C.fore ? -1 : 1, // fore: a caliper of its own sits behind the fork, so these go ahead of it
      dz = (y) => rig.wf - (y - rig.rf) * Math.tan(C.rig.rake ?? RAKE) - 0.011, // down the fork leg
      F = [rig.rf, rig.wf], B = [rig.rr, rig.wr];
    mount(pm.wheels[0], 'gearDisc', (K) => { if (brakes) for (const x of xs) brakeDisc(K, M, x, Rd); }, mat);
    mount(rig.lower.children[0], 'gearCaliper', (K) => { if (brakes) for (const x of xs) {
      const s = Math.sign(x); for (const t of brakes > 2 ? [-1.0, -1.85] : [-1.4]) {
        const p = brakeCaliper(K, M, brakes, s, x + s * 0.004, ...F, Rd, t * fw);
        if (hub && C.carrier) K.add(place(rbox(0.008, Rd * 0.8, 0.04, 0.003, 0, Rd * 0.4, 0), x + s * 0.0135, ...F, t * fw), M.cast); // held by the part of the hub that does not roll
        if (brakes > 1 && !hub) K.add(tube(C.hose ? [p, [p[0] + s * 0.03, p[1] + 0.05, p[2] - 0.02], ...C.hose(K, M, t > -1.5)] : [p, [p[0] + s * 0.03, p[1] + 0.07, p[2] - 0.05], [s * leg, 0.56, dz(0.56)], [s * (leg - 0.003), 0.66, dz(0.66)]], 0.0055, 18, 6), X.plate); // braided line up the leg
      }
      if (!hub) K.add(rod([s * (leg - 0.028), F[0] + 0.12, F[1] - (fw < 0 ? 0.03 : 0.055)], [x + s * 0.02, F[0] + 0.07, F[1] - fw * Rd * 0.85], 0.011, 6), M.steel); // bracket off the slider
    } }, mat);
    const rear = brakes > 1 && !hub; // the back gets one from the second level
    mount(pm.wheels[1], 'gearDisc', (K) => { if (rear) brakeDisc(K, M, rx, Rd * 0.78); }, mat);
    mount(rig.arm.children[0], 'gearCaliper', (K) => { if (rear) { const p = brakeCaliper(K, M, 1, 1, rx + 0.004, ...B, Rd * 0.78, C.aft ?? 0.9); K.add(rod(p, [rx + 0.049, B[0] + 0.03, B[1] + 0.2], 0.009, 6), M.steel); } }, mat);
    u.brakeLvl = brakes;
  }
  if (pm.rider.head && (u.focusLvl || 0) !== focus) { mount(pm.rider.head, 'gearFocus', (K) => focusGear(K, M, focus), mat); u.focusLvl = focus; }
}

export function applyGearVisuals(pm, { weaponId = 'pistol', weaponLvl = 1, tint = null, armourLvl = 0, engineLvl = 0, rank = 0, upgrades = {}, auto } = {}) {
  CUSTOMS[pm.style].grade?.(pm.light); fitUpgrades(pm, upgrades);
  if (auto !== undefined) fitBikeGun(pm, auto); // left out: whatever is on there stays on

  // ---- the weapon itself, in the right fist
  const gm = pm.rider.gunMount, tag = `${weaponId}|${weaponLvl}|${tint}`;
  if (gm.userData.tag !== tag) {
    const old = pm.rider.gun; if (old) { gm.remove(old.group); old.group.traverse((o) => o.geometry?.dispose()); }
    const g = (pm.rider.gun = buildGun(weaponId, pm.mat, weaponLvl, tint)); gm.userData.tag = tag; gm.add(g.group); pm.rider.muzzle.position.set(...g.muzzle);
  }

  // ---- armour plate, one tier at a time. The first lies on the shoulders and moves with them
  const R = pm.rider, had = R.group.userData; if (R.shoulders && !!had.gearShoulders !== armourLvl >= 1) {
    if (had.gearShoulders) { R.group.remove(had.gearShoulders); had.gearShoulders.geometry.dispose(); had.gearShoulders = null; } else {
      const S = suitOf(R.look), F = [fin(0x767c82, 0.4, 0.85, 0.42), fin(0x4a5056, 0.45, 0.85, 0.5)], on = (n) => worn(R.look).some(([id]) => id === n), under = on('tyre'), thick = under ? -0.0075 : on('spikes') ? 0 : 0.018, wide = under ? 1.65 : 1.3, k = under ? 1.22 : 1; // under a slice of tyre the steel shows round the edge, through steel the spikes still stand
      R.group.add(had.gearShoulders = R.shoulders((lay, m) => (S ? suitShoulders(lay, m, S) : lay((K) => { for (let i = 0; i < 3; i++) K.add(sheet((u, v) => over(m, (u * 2 - 1) * wide, -0.1 + (i * 0.44 + v * 0.56) * k, 0.11 - i * 0.004 + 0.008 * v), 12, 4), F[i % 2]); }, 0.1, thick))));
    }
  }
  // the others are laid on the torso's own frame
  if (pm.rider.back) mount(pm.rider.back, 'gearArmor', (K) => {
    const steel = fin(0x767c82, 0.4, 0.85, 0.42), steelD = fin(0x4a5056, 0.45, 0.85, 0.5), amber = fin(0xff9a18, 0.5, 0, 0.05, 0.9), rivet = fin(0x9a968c, 0.4, 0.9, 0.2);
    const curved = (w, h, z0, bow, f, y0, s = -1) => K.add(sheet((u, v) => { const a = u * 2 - 1, k = 1 - Math.pow(Math.abs(v * 2 - 1), 4) * 0.12; return [a * w * k, y0 + (0.5 - v) * h, s * (z0 - a * a * bow)]; }, 12, 8), f);
    const hair = pm.rider.look?.braid; if (hair != null) { // a plait from under the helmet, over whatever is on the back
      const o = [0.012, 0.018, 0.05, 0.055][armourLvl] || 0.012, x = armourLvl ? 0.075 : 0.03, P = [[0, 0.262, -0.05], [x * 0.3, 0.215, -0.088 - o * 0.7], [x * 0.75, 0.14, -0.112 - o], [x, 0.04, -0.112 - o * 0.95], [x * 1.05, -0.12, -0.112 - o * 0.85], [x, -0.18, -0.108 - o * 0.8]];
      if (pm.rider.look.loose) for (let i = 0; i < 9; i++) { // hair let down: locks fanned across the shoulders
        const u = (i - 4) / 4, len = 1 - Math.abs(u) * 0.28 + Math.sin(i * 5.1) * 0.09, h = 0.012 * Math.cos(u * 1.5) + 0.004 * (i % 2);
        K.add(tube([[u * 0.03, 0.262, -0.05], [u * 0.055, 0.21, -0.09 - o * 0.7 - h], [u * 0.085, 0.12, -0.115 - o - h], [u * 0.1 + Math.sin(i * 2.3) * 0.012, 0.02, -0.115 - o - h], [u * 0.105 + Math.sin(i * 3.7) * 0.02, 0.12 - 0.3 * len, -0.112 - o * 0.85 - h]], (t) => 0.028 * (1 - 0.72 * t * t) * (0.9 + 0.1 * Math.sin(t * 9 + i)), 24, 6), fin(i % 3 ? hair : mix(hair, 0x0c0806, 0.35), 0.8));
      } else {
      K.add(tube(P, (t) => (0.031 - t * 0.011) * (0.78 + 0.3 * Math.abs(Math.sin(t * 26))) * (t > 0.97 ? 0.5 : 1), 64, 8), fin(hair, 0.85)); K.add(tube([P[4], P[4].map((v, i) => (v + P[5][i]) / 2)], 0.022, 4, 8), fin(0x5a2018, 0.8)); }
    }
    const suit = suitOf(pm.rider.look), deep = suit?.deep || 0; if (suit) { suitArmour(K, suit, armourLvl); armourLvl = -armourLvl; } // the same tiers, in that suit's own stuff
    const shell = worn(pm.rider.look).some(([id]) => id === 'hump'); // a hard shell on the back takes the place of the plate there
    if (armourLvl >= 2) { if (!shell) curved(0.155, 0.34, 0.152, 0.035, steelD, 0.0); curved(0.15, 0.24, 0.142, 0.035, steel, 0.05, 1); for (const s of shell ? [] : [1, -1]) for (const y of [0.13, -0.13]) K.add(turn([[0.001, 0.006], [0.01, 0.003], [0.011, 0]], 8, 'z').rotateY(Math.PI).translate(s * 0.115, y, -0.142), rivet); }
    if (armourLvl >= 3) { if (!shell) for (let i = 0; i < 5; i++) K.add(loft([[0, 0, 0, 0.036, 0.012, 0.8], [0.055, 0, 0, 0.012, 0.02, 0.8]], { axis: 'y', seg: 8, sub: 1 }).rotateX(-0.45).translate(0, 0.12 - i * 0.066, -0.16), steel); K.add(sheet((u, v) => { const a = (u - 0.5) * 5; return [Math.sin(a) * (0.1 + v * 0.02), 0.2 + v * 0.075, -Math.cos(a) * (0.095 + v * 0.015)]; }, 18, 3), steel); }
    // rank chevrons: the pack wears its plate count in amber you can COUNT at
    // 30 m. Bare back = nothing to chew through but flesh.
    for (let k = 0; k < rank; k++) for (const s of [1, -1]) K.add(rbox(0.09, 0.024, 0.01, 0.003, s * 0.036, 0.1 - k * 0.07, (shell ? [-0.226, -0.213, -0.182][k] ?? -0.16 : Math.abs(armourLvl) >= 3 ? -0.185 : -0.163) - deep, 0, 0, s * 0.55), amber);
  }, pm.mat);
  if (pm.rider.back) beat(pm.rider, pm.rider.back.userData.gearArmor);

  // ---- engine hardware by level -----------------------------------------
  mount(pm.chassis, 'gearEngine', (K) => (CUSTOMS[pm.style]?.engine || engineGear)(K, engineLvl), pm.mat);
  maskMotion(pm.group);
}

// ---------------------------------------------------------------------------
// markBounty — the Guild has a price on this rider. Hazard-striped tail plate,
// a blood-red X across their back, and a warpaint helmet, so the mark reads
// from behind at speed even before the skull pin swims into view.
// ---------------------------------------------------------------------------

export function markBounty(pm) {
  if (pm.group.userData.bountyMark) return; // once per mesh
  const red = fin(0xd81c14, 0.5, 0, 0, 0.7), black = fin(0x141414, 0.6);
  const K = new Mold(), [ty, tz] = CUSTOMS[pm.style].mark || [pm.tailOffset.y - 0.13, pm.tailOffset.z - 0.03]; // hazard-striped plate bolted over the tail
  for (let i = 0; i < 6; i++) K.add(rbox(0.05, 0.13, 0.006, 0.002, -0.125 + i * 0.05, ty, tz, 0.15, 0, -0.35), i % 2 ? black : red);
  const g = K.mesh(pm.mat); pm.group.userData.bountyMark = g; pm.chassis.add(g);
  if (pm.rider.back) { // red X — the part you stare at while chasing
    const X = new Mold(); for (const r of [0.72, -0.72]) X.add(rbox(0.045, 0.36, 0.01, 0.004, 0, 0.0, -0.19 - (suitOf(pm.rider.look)?.deep || 0), 0, 0, r), red);
    const m = X.mesh(pm.mat); beat(pm.rider, m); pm.rider.back.userData.bountyX = m; pm.rider.back.add(m);
  }
  if (pm.rider.head) { const W = new Mold(); for (const s of [1, -1]) W.add(sheet((u, v) => { const x = s * 0.05 + (u - 0.5) * 0.032, z = 0.1 - v * 0.22; return [x, 0.004 + 0.152 * Math.sqrt(Math.max(0, 1 - (x / 0.134) ** 2 - (z / 0.168) ** 2)), z]; }, 3, 14), red); pm.rider.head.add(W.mesh(pm.mat)); }
}

// ---------------------------------------------------------------------------
// makeVariantModel — the parts on the garage cards. Same castings, wheels and
// wear as the bikes, taken off and put on the bench. Built in bike space so oil
// and mud land where they would in use. Each level adds hardware you can see.
// ---------------------------------------------------------------------------
const VM = { body: 0xd41f2c, accent: 0xe6dfd0, helmet: 0x6a6f63, rider: 0x3a352f };

function vmEngine(M, mat, L) {
  const K = new Mold({ worn: true });
  lump(K, M, { y: 0.45 }); podFilter(K, 0.12, 0.6, -0.1, 1); podFilter(K, -0.12, 0.6, -0.1, -1);
  for (const x of [-0.075, -0.025, 0.025, 0.075]) wrapped(K, [[x, 0.63, 0.17], [x, 0.57, 0.27], [x * 0.95, 0.4, 0.27], [x * 0.6, 0.27, 0.17], [x * 0.3, 0.24, 0.02]], 0.0155, 18, 46);
  loom(K, [-0.05, 0.68, 0.1], [-0.12, 0.47, 0.02], 7, 3, 0.03);
  engineGear(K, L); return K.mesh(mat);
}
// the rear wheel of the Falcon with that level's tyre on it
function vmTires(M, mat, L) {
  const g = tyreFor(mat, M, { r: 0.32, w: 0.175, kind: 'sport', discs: 0, rim: M.cast }, L);
  g.traverse((o) => o.geometry?.translate(0, 0.62, 0)); // on the bench, not axle-deep: mud only at the bottom
  return g;
}
function vmBrakes(M, mat, L) {
  const K = new Mold(), Rd = DISC[L];
  K.add(turn([[0.014, -0.085], [0.03, -0.08], [0.036, -0.05], [0.046, -0.03], [0.046, 0.03], [0.036, 0.05], [0.03, 0.08], [0.014, 0.085]], 22), M.cast);
  for (const x of [-0.066, 0.066]) { brakeDisc(K, M, x, Rd); for (const t of L > 2 ? [-1.0, -1.85] : [-1.4]) { const p = brakeCaliper(K, M, L, Math.sign(x), x, 0, 0, Rd, t); if (L > 1) K.add(tube([p, [p[0] * 1.5, p[1] + 0.08, p[2] - 0.05], [p[0] * 1.2, 0.27, -0.13]], 0.0055, 18, 6), X.plate); } }
  return K.mesh(mat);
}
function vmFocus(L) {
  const pm = createBikeMesh(VM, 'sport', 7), r = pm.rider, root = new THREE.Group(); fitUpgrades(pm, { focus: L }); r.gunMount.visible = false; r.group.removeFromParent();
  const at = new THREE.Vector3(), t = new THREE.Group(); // frame the head; the shoulders run off the card
  r.group.updateMatrixWorld(true); r.head.getWorldPosition(at); r.group.position.sub(at); t.add(r.group); t.scale.setScalar(2.5); root.add(t); return root;
}

export function makeVariantModel(kind, lvl) {
  const L = Math.max(1, Math.min(3, Math.round(lvl) || 1));
  if (kind.startsWith('a:')) { // a gun for the bike, on the bench without its bracket
    const w = buildBikeGun(kind.slice(2), L, machineMat()).root, root = new THREE.Group(), t = new THREE.Group(); w.position.set(0, 0.005, -0.02); t.add(w); t.rotation.set(0.12, -Math.PI / 2 + 0.62, 0); t.scale.setScalar(2.75); root.add(t); return root;
  }
  const g = new THREE.Group(), frame = kind === 'gun' ? 'pistol' : kind.startsWith('w:') ? kind.slice(2) : null;
  if (frame) { // the very gun you will carry, side on
    const w = buildGun(frame, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide }), L).group, bb = new THREE.Box3().setFromObject(w), c = bb.getCenter(new THREE.Vector3()), n = bb.getSize(new THREE.Vector3());
    w.position.copy(c).negate(); const t = new THREE.Group(), root = new THREE.Group(); t.add(w); t.rotation.y = -Math.PI / 2 + 0.35; t.scale.setScalar(1.12 / Math.max(n.z, n.y * 1.35)); root.add(t); return root;
  }
  if (kind === 'armour') { // the plate on the person who will wear it
    const pm = createBikeMesh({ body: 0x8d8a82, accent: 0xb5532a, helmet: 0x3a3d42, rider: 0x3a352f }, 'sport', 7);
    applyGearVisuals(pm, { weaponId: 'pistol', armourLvl: L, engineLvl: 0 }); const r = pm.rider.group, root = new THREE.Group();
    pm.rider.gunMount.visible = false; r.removeFromParent(); r.position.set(0, -1.12, -0.1); const t = new THREE.Group(); t.add(r); t.scale.setScalar(1.25); root.add(t); return root;
  }
  if (kind === 'focus') return vmFocus(L);
  const M = palette(VM), mat = machineMat(), build = { engine: vmEngine, tires: vmTires, brakes: vmBrakes }[kind];
  if (build) g.add(build(M, mat, L)); else { const K = new Mold({ worn: true }); ammoBox(K, [0, 0, 0], X.rusty); g.add(K.mesh(mat)); }
  // centred, one scale per kind so a bigger part looks bigger
  const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()), root = new THREE.Group();
  g.position.copy(c).negate(); root.add(g); root.scale.setScalar({ engine: 1.6, tires: 1.65, brakes: 2.15 }[kind] || 2);
  return root;
}