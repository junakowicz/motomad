// ---------------------------------------------------------------------------
// Ride bench: a bot rides the real game with hand-stepped frames, so bikes,
// riders and guns can be measured and photographed at any instant.
//   const B = await import('/tools/moto.js'); await B.ride('riviera', { secs: 40 });
// ---------------------------------------------------------------------------
import * as THREE from '/node_modules/three/build/three.module.js';
import { open, close } from '/tools/plates.js';
import { loadRider } from '/src/game/rider.js';
await loadRider();
export { close };
export let G = null;
const DT = 1 / 60, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), deg = 180 / Math.PI;

export function start(id, opts = {}) {
  G = open(id, { bikeId: opts.bike || 'gp500', ...(opts.game || {}) });
  G.renderer.setSize(960, 540, false); G.fx.resize(960, 540); G.gdepth.resize(960, 540);
  G.raceT = opts.raceT ?? -0.05; G.aggroMul = opts.aggro ?? 0;
  if (opts.at) { G.player.placeAt(opts.at * G.track.length, opts.lat || 0); G.player.speed = opts.speed || 0; }
  if (opts.solo) for (const a of G.ais) { a.s = a.progress = 5; a.speed = 0; }
  if (opts.pack) G.ais.forEach((a, i) => { a.s = a.progress = G.player.info.s + 8 + i * 7; a.speed = opts.speed || 0; });
  G.snapCamera(); return G;
}
// steer for a point ahead; lift for corners a decent player would lift for
export function bot(P, t, aggr = 1) {
  const v = Math.max(P.speed, 5), a = t.interpAt(P.info.s + 6 + v * 0.55);
  const want = Math.atan2(a.x - P.x, a.z - P.z), err = wrap(want - P.heading);
  let vmax = 99; for (let d = 0; d < 130; d += 6) { const k = Math.abs(t.interpAt(P.info.s + d).curv); const vc = Math.sqrt((P.spec.grip * 9.81 * 0.9 * aggr) / Math.max(k, 1e-4)); vmax = Math.min(vmax, Math.sqrt(vc * vc + 2 * 9 * d)); }
  return { throttle: v < vmax ? 1 : 0, brake: v > vmax + 2 ? 1 : 0, steer: Math.max(-1, Math.min(1, err * 4.2)), rear: false, reset: false };
}
let hold = null;
export function drive(f) { hold = f; } // override the bot: (P, G) => input
export function step(render = false) {
  const inp = { ...bot(G.player, G.track), ...(hold ? hold(G.player, G) : {}) };
  G.input.update = () => { Object.assign(G.input.state, inp); return G.input.state; };
  G._last = performance.now() - DT * 1000; G.governResolution = () => {};
  const r = G.fx.render; if (!render) G.fx.render = () => {};
  G.frame(); G.fx.render = r;
}
// what the eye sees: nose direction against the way the bike really moves
export function ride(id, { secs = 30, ...o } = {}) {
  start(id, o); const rows = [], n = secs * 60, M = (i) => (i < 0 ? G.playerMesh : G.aiMeshes[i].group);
  const last = new Map();
  for (let k = 0; k < n; k++) {
    step(false);
    for (let i = -1; i < G.ais.length; i++) {
      const g = M(i), p = g.position, q = last.get(i);
      const cur = { x: p.x, z: p.z, h: g.rotation.y, roll: -g.rotation.z };
      if (q) {
        const dx = p.x - q.x, dz = p.z - q.z, v = Math.hypot(dx, dz) / DT, dir = Math.atan2(dx, dz);
        if (v > 8 && v < 120 && !(i < 0 && G.player.crashed)) {
          const H = q.hist || []; H.push(dir); if (H.length > 17) H.shift(); cur.hist = H; // turn rate of the PATH over a quarter second
          const yaw = H.length < 17 ? 0 : wrap(H[16] - H[0]) / (16 * DT); cur.rolls = [...(q.rolls || []), cur.roll].slice(-9);
          rows.push({ i, t: k * DT, v, slip: wrap(g.rotation.y - dir) * deg, jerk: q.dir === undefined ? 0 : Math.abs(wrap(dir - q.dir)) * v / DT, roll: cur.rolls[0] * deg, need: Math.atan2(v * yaw, 9.81) * deg, stun: i < 0 ? G.player.stunTimer > 0 : G.ais[i].stunTimer > 0 });
          cur.dir = dir;
        }
      }
      last.set(i, cur);
    }
  }
  const sum = (f) => { const R = rows.filter(f), a = R.map((r) => Math.abs(r.slip)).sort((x, y) => x - y), b = R.map((r) => Math.abs(r.roll - r.need)).sort((x, y) => x - y), pc = (z, p) => +(z[Math.floor((z.length - 1) * p)] ?? 0).toFixed(1);
    return { n: R.length, slip50: pc(a, 0.5), slip95: pc(a, 0.95), slip99: pc(a, 0.99), slipMax: pc(a, 1), lean50: pc(b, 0.5), lean95: pc(b, 0.95), jerk99: pc(R.map((r) => r.jerk).sort((x, y) => x - y), 0.99), maxRoll: +Math.max(0, ...R.map((r) => Math.abs(r.roll))).toFixed(0) }; };
  return { player: sum((r) => r.i < 0), ai: sum((r) => r.i >= 0 && !r.stun), rows };
}
// photograph the player (or AI i) from views given in the bike's own frame
const sheet = document.createElement('canvas');
export function shoot(views, { who = -1, w = 640, h = 420, cols = 3 } = {}) {
  const R = G.renderer, cam = G.camera, rows = Math.ceil(views.length / cols);
  if (shoot.n === undefined || !shoot.keep) { sheet.width = w * cols; sheet.height = h * rows; shoot.n = 0; }
  sheet.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#222;z-index:100001'; document.body.appendChild(sheet);
  const save = { p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov, a: cam.aspect, n: cam.near };
  R.setSize(w, h, false); G.fx.resize(w, h); G.gdepth.resize(w, h);
  const g = who < 0 ? G.playerMesh : G.aiMeshes[who].group, y = g.rotation.y, c = Math.cos(y), s = Math.sin(y);
  const at = (v) => new THREE.Vector3(g.position.x + v[0] * c + v[2] * s, g.position.y + v[1], g.position.z - v[0] * s + v[2] * c);
  views.forEach((v, i) => {
    cam.fov = v.fov || 32; cam.aspect = w / h; cam.near = 0.05; cam.updateProjectionMatrix();
    cam.position.copy(at(v.eye)); cam.up.set(0, 1, 0); cam.lookAt(at(v.look || [0, 0.75, 0])); cam.updateMatrixWorld();
    G.gdepth.render(G.scene, cam); G.fx.cut(); G.fx.render(G.scene, cam, 0);
    sheet.getContext('2d').drawImage(R.domElement, (i % cols) * w, Math.floor(i / cols) * h);
  });
  cam.position.copy(save.p); cam.quaternion.copy(save.q); cam.fov = save.f; cam.aspect = save.a; cam.near = save.n; cam.updateProjectionMatrix();
}
// a strip in time: every `gap` frames, same view, following the bike
export function strip(view, n, gap, { who = -1, w = 480, h = 360, cols = 4, each } = {}) {
  sheet.width = w * cols; sheet.height = h * Math.ceil(n / cols); const g2 = sheet.getContext('2d'), keep = document.createElement('canvas'); keep.width = sheet.width; keep.height = sheet.height;
  for (let k = 0; k < n; k++) { for (let j = 0; j < gap; j++) { each?.(k * gap + j); step(false); } shoot([view], { who, w, h, cols: 1 }); keep.getContext('2d').drawImage(sheet, (k % cols) * w, Math.floor(k / cols) * h); }
  sheet.width = keep.width; sheet.height = keep.height; g2.drawImage(keep, 0, 0);
}
export const V = {
  side: { eye: [4.2, 1.0, 0] }, right: { eye: [-4.2, 1.0, 0] }, rear: { eye: [0, 1.3, -4.4] }, front: { eye: [0, 1.0, 4.6] },
  q: { eye: [2.6, 1.3, 3.2] }, rq: { eye: [-2.4, 1.5, -3.2] }, chase: { eye: [0, 1.95, -4.9], look: [0, 1.0, 9], fov: 64 },
  upper: { eye: [1.4, 1.6, 1.6], look: [0, 1.15, 0.1] }, gun: { eye: [-1.5, 1.6, 0.9], look: [-0.1, 1.2, 0.5] },
};
export const wipe = () => sheet.remove();
// ---- feel: real key presses through the real input ramp, recorded per frame.
// keys(t) -> string of held keys, e.g. 'w' or 'wa'
export function keysRide(keys, secs, onFrame) {
  const I = G.input, I2 = Object.getPrototypeOf(I), rows = []; delete I.update; I.keys.clear();
  I.state.steer = 0; G.governResolution = () => {}; const R = G.fx.render, qh = new THREE.Quaternion(), e = new THREE.Euler(), hp = new THREE.Vector3(), inv = new THREE.Matrix4();
  for (let k = 0; k < secs * 60; k++) {
    I.keys.clear(); for (const c of keys(k * DT)) I.keys.add(c); I.update = (dt) => I2.update.call(I, dt); G._last = performance.now() - DT * 1000; G.fx.render = () => {}; G.frame(); G.fx.render = R;
    const P = G.player, m = G.playerMesh, h = G.playerRider.head; G.scene.updateMatrixWorld(); h.getWorldPosition(hp); const p = hp.clone().applyMatrix4(inv.copy(m.matrixWorld).invert()); h.getWorldQuaternion(qh); e.setFromQuaternion(qh, 'YXZ');
    const c = G.camera, cd = c.getWorldDirection(new THREE.Vector3()), s = m.position.clone().setY(m.position.y + 0.8).project(c);
    rows.push({ t: k * DT, steer: I.state.steer, v: P.speed, lean: -m.rotation.z, yaw: P.yawRate, s: P.info.s, lat: P.info.lateral, head: [p.x, p.y, p.z], hr: e.z, cam: wrap(Math.atan2(cd.x, cd.z) - m.rotation.y), sx: s.x, crashed: P.crashed }); onFrame?.(k, rows);
  }
  delete I.update; I.keys.clear(); return rows;
}
export function feel(rows, t0) { // how the bike answers a press at t0
  const R = rows.filter((r) => r.t >= t0 && r.t < t0 + 1.4), pk = (f) => R.reduce((a, r) => (Math.abs(f(r)) > Math.abs(a) ? f(r) : a), 0), L = pk((r) => r.lean), Y = pk((r) => r.yaw), at = (f, v) => +((R.find((r) => Math.abs(f(r)) >= Math.abs(v)) || {}).t - t0).toFixed(3);
  return { lean: +(L * deg).toFixed(1), yaw: +(Y * deg).toFixed(1), lean50: at((r) => r.lean, L / 2), yaw50: at((r) => r.yaw, Y / 2), lean90: at((r) => r.lean, L * 0.9), yaw90: at((r) => r.yaw, Y * 0.9), camMax: +(pk((r) => r.cam) * deg).toFixed(1) };
}
export function tremble(rows) { // shake of the helmet relative to the bike, mm, faster than 3 Hz
  const w = 10, o = []; for (let i = w; i < rows.length - w; i++) for (let a = 0; a < 3; a++) { let m = 0; for (let j = -w; j <= w; j++) m += rows[i + j].head[a]; o.push(((rows[i].head[a] - m / (2 * w + 1)) * 1000) ** 2); }
  return +Math.sqrt(o.reduce((x, y) => x + y, 0) / o.length * 3).toFixed(2);
}
