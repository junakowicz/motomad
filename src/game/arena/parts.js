import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import { softDotTexture } from '../fx.js';
import { signTexture } from '../districts.js';

// ---------------------------------------------------------------------------
// Moving parts every machine is put together from. `make` is this.make of the
// boss: make((K) => {...}) gives one Object3D of merged, worn steel.
//   Spring    something heavy that follows, late, and overshoots
//   Many      one shape many times in one draw call: wheels, arms, buckets
//   Belt      a crawler track that really runs round
//   ram, rod  a hydraulic cylinder, a cable or a bar held between two points
//   Legs      feet that plant and lift, for anything that walks
//   Hot       the inside of a weak spot: dark when shut, glowing when open
//   Lamps     signal lamps that can be switched
//   Signs     painted boards, all of a machine's on one sheet
// ---------------------------------------------------------------------------
const Q = Math.PI / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const _a = V(), _b = V(), _c = V(), _d = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = V(1, 1, 1), _e = new THREE.Euler();
export const RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.steel }, DARK = { col: COL.dark, surf: S.rust }, BLACK = { col: COL.black, surf: S.rubber }, YEL = { col: COL.yellow, surf: S.paint };
export const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k], glow = (c, k = 6) => ({ col: hex(c), surf: [0.5, 0, 0, k] }), rr = (r, a, b) => a + (b - a) * r();
export { S, COL, hex, Q };

export class Spring { constructor(x = 0, hz = 1.2, damp = 0.35) { this.x = x; this.v = 0; this.w = hz * 6.283; this.d = damp; } step(to, dt) { for (let n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; n--;) { this.v += (this.w * this.w * (to - this.x) - 2 * this.d * this.w * this.v) * h; this.x += this.v * h; } return this.x; } set(x) { this.x = x; this.v = 0; return x; } }
// towards a value at so much a second, and angles the short way round
export const go = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step));
export const goA = (x, to, step) => { const d = Math.atan2(Math.sin(to - x), Math.cos(to - x)); return Math.abs(d) <= step ? to : x + Math.sign(d) * step; };

// ---- one shape, many places ------------------------------------------------------------------
export class Many { // obj: what make() gave
  constructor(obj, n, parent, disp) { this.n = n; this.me = obj.children.map((c) => { const i = new THREE.InstancedMesh(c.geometry, c.material, n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; parent.add(i); disp?.push({ dispose: () => i.dispose() }); return i; }); }
  set(i, m) { for (const q of this.me) q.setMatrixAt(i, m); this.dirty = true; }
  put(i, base, x, y, z, rx = 0, ry = 0, rz = 0, k = 1) { _m.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(k)); if (base) _m.premultiply(base); this.set(i, _m); _s.setScalar(1); }
  hide(i) { this.set(i, _m.makeScale(0, 0, 0)); }
  done() { if (!this.dirty) return; this.dirty = false; for (const q of this.me) q.instanceMatrix.needsUpdate = true; }
}

// a big worn tyre lying on its axle along x, r metres high
export const tyre = (K, r = 1, w = 0.8, { hub = COL.rust } = {}) => K.at(-w / 2, 0, 0, 0, () => {
  K.lathe('kit', [[r * 0.56, 0], [r * 0.9, 0.0], [r, w * 0.13], [r, w * 0.87], [r * 0.9, w], [r * 0.56, w]], 22, { rz: -Q, col: COL.rubber, surf: S.rubber, cap: false }); K.lathe('kit', [[0.02, w * 0.3], [r * 0.2, w * 0.24], [r * 0.24, w * 0.4], [r * 0.5, w * 0.34], [r * 0.58, w * 0.02]], 14, { rz: -Q, col: hub, surf: S.rust, cap: false }); K.lathe('kit', [[r * 0.58, w * 0.98], [r * 0.5, w * 0.66], [r * 0.24, w * 0.6], [r * 0.2, w * 0.8], [0.02, w * 0.7]], 14, { rz: -Q, col: hub, surf: S.rust, cap: false });
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; for (const s of [0.27, 0.73]) K.at(w * s, Math.cos(a + s) * r, Math.sin(a + s) * r, 0, () => K.box('kit', w * 0.36, 0.07 * r + 0.02, 0.15 * r, { col: tint(COL.rubber, 0.8), surf: S.rubber, ao: 1 }), a + s); } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; K.box('kit', w * 0.72, 0.09 * r, 0.09 * r, { x: w * 0.5, y: Math.cos(a) * r * 0.36, z: Math.sin(a) * r * 0.36, ...STEEL, ao: 1 }); }
});

// A crawler track L long, R the radius it turns on, W wide. roll(d) runs it d metres
export class Belt {
  constructor(make, parent, disp, { L = 8, R = 1, W = 1.1, pitch = 0.62, x = 0, y = 0, z = 0, ry = 0, wheels = 4 } = {}) {
    this.g = new THREE.Group(); this.g.position.set(x, y, z); this.g.rotation.y = ry; parent.add(this.g); this.len = 2 * (L - 2 * R) + 6.283 * R; this.n = Math.round(this.len / pitch); this.L = L; this.R = R; this.at = 0;
    this.shoes = new Many(make((K) => { K.box('kit', W, 0.13, pitch * 0.9, { y: -0.13, ...STEEL, col: tint(COL.steel, 0.55), ao: 0.8 }); K.box('kit', W * 0.94, 0.14, 0.1, { y: 0, z: pitch * 0.2, ...DARK, ao: 1 }); }), this.n, this.g, disp);
    this.g.add(make((K) => { const s = (L - 2 * R) / 2; K.box('kit', W * 0.62, R * 1.05, L - R * 1.5, { y: R * 0.55, ...RUST, ao: 0.6 }); for (const q of [-1, 1]) for (let i = 0; i <= wheels; i++) { const u = -s + 2 * s * i / wheels, big = i === 0 || i === wheels, rad = big ? R * 0.86 : R * 0.46; K.lathe('kit', [[rad * 0.3, 0], [rad, 0.05], [rad, 0.2], [rad * 0.4, 0.3], [0.03, 0.32]], big ? 16 : 11, { x: q * W * 0.3, y: big ? R : R * 0.5, z: u, rz: -q * Q, ...DARK, cap: false }); } })); this.roll(0);
  }
  roll(d) { // shoes one behind the other round the outline
    this.at = (((this.at + d) % this.len) + this.len) % this.len; const { L, R, len, n } = this, s = L - 2 * R, h = s / 2; for (let i = 0; i < n; i++) { let u = (i / n * len + len - this.at) % len, y, z, a; if (u < s) { y = 0.0; z = -h + u; a = Math.PI; } else if ((u -= s) < Math.PI * R) { a = Math.PI - u / R; y = R - Math.cos(u / R) * R; z = h + Math.sin(u / R) * R; } else if ((u -= Math.PI * R) < s) { y = 2 * R; z = h - u; a = 0; } else { u -= s; a = -u / R; y = R + Math.cos(u / R) * R; z = -h - Math.sin(u / R) * R; } this.shoes.put(i, null, 0, y, z, a); } this.shoes.done();
  }
}

// ---- things held between two points (in the parent's frame) ---------------------------------------
export function stretch(o, A, B) { o.position.copy(A); _a.subVectors(B, A); const l = _a.length() || 1e-3; o.quaternion.setFromUnitVectors(UP, _a.multiplyScalar(1 / l)); o.scale.set(1, l, 1); return l; }
export function rod(make, parent, r, o = RUST, seg = 8) { const g = make((K) => K.cyl('kit', r, r, 1, seg, { ...o, cap: false })); parent.add(g); g.set = (A, B) => stretch(g, A, B); return g; }
// a cylinder and its bright rod; long is how much of it is barrel
export function ram(make, parent, r, long = 0.55) {
  const g = new THREE.Group(), a = make((K) => { K.cyl('kit', r, r, 1, 12, { ...YEL, col: tint(COL.yellow, 0.75) }); for (const y of [0, 0.93]) K.lathe('kit', [[r * 1.18, 0], [r * 1.18, 0.07]], 12, { y, ...DARK }); }), b = make((K) => K.cyl('kit', r * 0.55, r * 0.55, 1, 10, { col: [0.62, 0.62, 0.6], surf: S.steel, cap: false })); g.add(a, b); parent.add(g);
  g.set = (A, B) => { _b.subVectors(B, A); const l = _b.length() || 1e-3, q = Math.min(l * 0.86, (g.barrel ||= l * long)); a.position.copy(A); b.position.copy(A); a.quaternion.setFromUnitVectors(UP, _b.multiplyScalar(1 / l)); b.quaternion.copy(a.quaternion); a.scale.set(1, q, 1); b.scale.set(1, l, 1); }; return g;
}

// ---- walking ----------------------------------------------------------------------------------------------
// Two bones and a foot from hip to ground. The thigh and shin objects are built hanging down from their upper joint: y 0 to -length
export function limb(thigh, shin, foot, hip, at, L1, L2, pole) { // all in one frame; pole: where the knee points
  _a.subVectors(at, hip); const d = clamp(_a.length(), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.02); _a.normalize(); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize(); const c = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), s = Math.sqrt(Math.max(0, 1 - c * c));
  _c.copy(_a).multiplyScalar(c).addScaledVector(_b, s); bone(thigh, hip, _c, _b); _d.copy(hip).addScaledVector(_c, L1); _c.copy(hip).addScaledVector(_a, d).sub(_d).normalize(); bone(shin, _d, _c, _b); if (foot) foot.position.copy(hip).addScaledVector(_a, d); return _d;
}
const _x = V(), _z = V(), _y = V(); function bone(o, p, dir, fwd) { _y.copy(dir).negate(); _z.copy(fwd).addScaledVector(_y, -fwd.dot(_y)).normalize(); _x.crossVectors(_y, _z); o.position.copy(p); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

// Where the feet of a walker stand. rest: [[x, z], ...] in the body's frame. Feed it where the body is and how it moves;
// a foot that has been left behind lifts, swings and plants, never two neighbours at once. onPlant(i, foot) shakes the ground
export class Legs {
  constructor(rest, { step = 5, time = 0.9, lift = 3, lead = 0.55, max = 1, onLift = null, onPlant = null } = {}) { Object.assign(this, { rest, step, time, lift, lead, max, onLift, onPlant }); this.f = rest.map(() => ({ x: 0, y: 0, z: 0, up: -1, ax: 0, az: 0, bx: 0, bz: 0, h: 0 })); this.next = 0; this.hold = false; }
  place(x, z, ry) { const c = Math.cos(ry), s = Math.sin(ry); this.rest.forEach(([u, v], i) => { const f = this.f[i]; f.x = x + u * c + v * s; f.z = z - u * s + v * c; f.y = 0; f.up = -1; }); }
  want(i, x, z, ry, out) { const [u, v] = this.rest[i], c = Math.cos(ry), s = Math.sin(ry); out.x = x + u * c + v * s; out.z = z - u * s + v * c; return out; }
  lifted() { let n = 0; for (const f of this.f) if (f.up >= 0) n++; return n; }
  update(dt, x, z, ry, vx = 0, vz = 0, w = 0, floor = null) {
    const n = this.f.length, T = this.time * (1 + this.lead), lim = this.step * (this.urge || 1); let up = this.lifted(); this.worst = 0; for (let i = 0; i < n; i++) { const f = this.f[i]; if (f.up >= 0) { f.e = 0; continue; } this.want(i, x + vx * T, z + vz * T, ry + w * T, _a); f.e = Math.hypot(_a.x - f.x, _a.z - f.z); if (f.e > this.worst) this.worst = f.e; }
    while (up < this.max && !this.hold) { // the leg that is furthest behind goes first, and its neighbours stand still for it
      let i = -1, best = lim; for (let k = 0; k < n; k++) { const q = (this.next + k) % n, f = this.f[q]; if (f.up >= 0 || f.e <= best) continue; if (n > 3) { const a = this.f[(q + 1) % n], b = this.f[(q + n - 1) % n]; if (a.up >= 0 || b.up >= 0 || a.e > f.e + 0.05 || b.e > f.e + 0.05) continue; } best = f.e; i = q; }
      if (i < 0) break; const f = this.f[i]; this.want(i, x + vx * T, z + vz * T, ry + w * T, _a); f.up = 0; f.ax = f.x; f.az = f.z; f.bx = _a.x; f.bz = _a.z; f.h = this.lift * clamp(f.e / this.step, 0.6, 1.3); f.e = 0; this.next = (i + 1) % n; up++; this.onLift?.(i, f);
    }
    for (let i = 0; i < n; i++) { const f = this.f[i]; if (f.up < 0) { f.y = floor ? floor.base(f.x, f.z) : 0; continue; } f.up += dt / this.time; const u = Math.min(1, f.up), m = u * u * (3 - 2 * u); f.x = f.ax + (f.bx - f.ax) * m; f.z = f.az + (f.bz - f.az) * m; const y1 = floor ? floor.base(f.x, f.z) : 0; f.y = y1 + f.h * (u < 0.62 ? Math.sin(u / 0.62 * Q) : Math.cos((u - 0.62) / 0.38 * Q) ** 0.8); if (u >= 1) { f.up = -1; f.y = y1; this.onPlant?.(i, f); } } // up slowly, down hard
  }
}

// ---- light ----------------------------------------------------------------------------------------------------
// What is inside an open weak spot. set(open 0..1, heat 0..1) is what Weak calls as `glow`
export class Hot {
  constructor(make, parent, disp, fn, { col = 0xff5a14, size = 7, x = 0, y = 0, z = 0, idle = 0.05, k = 3 } = {}) {
    this.mesh = make(fn); this.mat = new THREE.MeshStandardMaterial({ color: 0x1a0d07, emissive: col, emissiveIntensity: 0, roughness: 0.6 }); this.mesh.traverse((o) => { if (o.isMesh) o.material = this.mat; }); parent.add(this.mesh); disp.push(this.mat); this.idle = idle; this.k = k; this.x = 0; this.t = 0;
    this.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.sp.position.set(x, y, z); this.sp.scale.setScalar(size); this.size = size; parent.add(this.sp); disp.push(this.sp.material); this.set = (o, h) => { this.x += (Math.max(this.idle, o) - this.x) * 0.16; this.t += 0.016; const p = 0.72 + 0.28 * Math.sin(this.t * 9); this.mat.emissiveIntensity = this.x * p * this.k + h * 7; this.sp.material.opacity = clamp((this.x - this.idle) * 0.62 * p + h * 0.5, 0, 1); this.sp.visible = this.sp.material.opacity > 0.01; };
  }
}
// n lamps as one mesh: set(i, colour, brightness)
export class Lamps {
  constructor(parent, disp, spots, r = 0.2) { const g = new THREE.SphereGeometry(r, 8, 6), m = new THREE.MeshBasicMaterial({ toneMapped: false }); this.me = new THREE.InstancedMesh(g, m, spots.length); const M = new THREE.Matrix4(); this.c = new THREE.Color(); spots.forEach((p, i) => { this.me.setMatrixAt(i, M.makeTranslation(...p)); this.me.setColorAt(i, this.c.set(0x120c08)); }); this.me.frustumCulled = false; parent.add(this.me); disp.push(g, m, { dispose: () => this.me.dispose() }); this.n = spots.length; }
  set(i, col, k = 1) { this.c.set(col).multiplyScalar(k); this.me.setColorAt(i, this.c); this.me.instanceColor.needsUpdate = true; }
  all(col, k) { for (let i = 0; i < this.n; i++) this.set(i, col, k); }
}
// lines: [[text, background, ink], ...]. put(parent, which, w, h, x, y, z, ry) hangs one up
export class Signs {
  constructor(disp, r, lines) {
    const n = this.n = lines.length, H = Math.min(256, 1024 / n); this.disp = disp; const tex = signTexture(1024, Math.round(H * n), (g, w) => lines.forEach(([t, bg, fg], i) => { const y = i * H; g.fillStyle = bg; g.fillRect(0, y, w, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(9, y + 9, w - 18, H - 18); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = H * 0.8; do { g.font = `${s}px Impact, "Arial Narrow Bold", sans-serif`; s -= 4; } while (g.measureText(t).width > w - 70); g.fillText(t, w / 2, y + H / 2 + 5); }), r);
    this.mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 }); disp.push(tex, this.mat);
  }
  put(parent, k, w, h, x, y, z, ry = 0, rx = 0) { const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, 1 - (k + 1 - U.getY(i)) / this.n); const m = new THREE.Mesh(g, this.mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.castShadow = false; m.receiveShadow = true; parent.add(m); this.disp.push(g); return m; }
}
