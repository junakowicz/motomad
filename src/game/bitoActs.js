import * as THREE from 'three';
import { foe } from './southAuto.js';
import { blob } from './bitoGuns.js';

// ---------------------------------------------------------------------------
// What the three hand guns of the last clinic do. LostGuns takes the trigger and
// hands it over; everything here runs on race time like the rest of them:
//   grow   a clot of foam that sticks, swells, weighs and goes off with a thud
//   link   one nerve through two riders: what hurts the first one hurts the second
//   learn  a small round that is worth more every time it meets the same person
// All foam on the road is one InstancedMesh, and a nerve is a tube whose corners
// are written again every frame: nothing is allocated while they are at work.
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a) => (Math.random() - 0.5) * 2 * a, TAU = 6.2832, smooth = (u) => u * u * (3 - 2 * u);
const _q = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), PALE = new THREE.Color(0xb5a684), NONE = { x: 0, z: 0 };
const BLOBS = 132, STICKS = new Set(['rider', 'bike', 'tanker', 'gunship', 'launcher', 'drone']); // what foam will stay on
// how a clot is put together: x, y, z and radius as shares of the whole, and how late each lump joins in
const LAY = [[0, 0, 0, 0.62, 0], [0.42, 0.22, 0.1, 0.42, 0.08], [-0.45, 0.1, -0.12, 0.45, 0.14], [0.1, 0.5, -0.2, 0.42, 0.2], [-0.2, 0.36, 0.34, 0.36, 0.3], [0.3, -0.3, -0.38, 0.4, 0.26], [-0.36, -0.36, 0.26, 0.36, 0.36], [0.16, -0.1, 0.52, 0.36, 0.42], [-0.1, 0.12, -0.58, 0.4, 0.34]];
const RINGS = 64, SIDES = 6, SHOT = 0.34, REEL = 0.24; // SHOT: seconds the cord hangs between you and them. REEL: how much of the stun the hit itself gives, for the rest is what they share
// one lump of it: dull, uneven, darker in the pits
function pitted() { const g = blob(1, 0.1, 2.3, 11), p = g.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color(), n = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i); const h = 0.5 + 0.5 * Math.sin(n.x * 13 + Math.sin(n.y * 9) * 2) * Math.sin(n.z * 12 + n.y * 7), k = 1 + 0.075 * (h - 0.5); p.setXYZ(i, n.x * k, n.y * k, n.z * k); t.setHex(0x857351).lerp(PALE, 0.25 + 0.75 * h).toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }

// one nerve: a cord in a woven sleeve with a crimped ferrule at each end. A pulse makes it swell where it is
class Strand {
  constructor(S, k) {
    const n = (RINGS + 1) * SIDES, ix = []; this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.c = new Float32Array(n * 3); for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES); ix.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    const g = (this.geo = new THREE.BufferGeometry()); for (const [name, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(name, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.16 * k, side: THREE.DoubleSide })); this.mesh.material.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;'); }; // the pale pieces keep a little light of their own, the dark ones none
    this.mesh.frustumCulled = false; this.mesh.visible = false; S.add(this.mesh); this.busy = false;
  }
  // a..b; sag metres of slack, amp metres of trembling, open 0..1 torn in the middle, pain: where along it the pain is (0..1) or below 0, r how thick
  draw(a, b, cam, { sag = 0, amp = 0, t = 0, open = 0, pain = -1, back = -1, r = 0.02, red = 0 }) {
    _d.subVectors(b, a); const len = Math.max(_d.length(), 0.01); _d.divideScalar(len); _u.crossVectors(_d, UP); if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0); _u.normalize(); _v.crossVectors(_u, _d);
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS, half = u < 0.5 ? 0 : 1, f = open ? (half ? 1 - (1 - u) * (1 - open) : u * (1 - open)) : u, w = Math.sin(u * Math.PI), wob = amp * (w * Math.sin(t * 47) + 0.55 * Math.sin(u * 9.4248) * Math.sin(t * 71 + 1)), side = amp * 0.8 * Math.sin(u * 6.2832) * Math.sin(t * 59 + 2);
      const x = a.x + _d.x * len * f + _v.x * wob + _u.x * side, y = a.y + _d.y * len * f - sag * 4 * f * (1 - f) + _v.y * wob, z = a.z + _d.z * len * f + _v.z * wob + _u.z * side, away = Math.hypot(x - cam.x, y - cam.y, z - cam.z), band = Math.floor((u * len) / 0.55) & 1, core = Math.max(r * (1 + 0.05 * away), 0.0034 * away * Math.min(1, r * 90)); // never thinner than the eye can catch at that distance
      const tie = 1.3 * Math.exp(-(((u * len) / 0.3) ** 4)) + 1.3 * Math.exp(-((((1 - u) * len) / 0.3) ** 4)), wide = 0.4 + 0.02 * away, h = pain >= 0 ? Math.exp(-((((u - pain) * len) / wide) ** 2)) : 0, h2 = back >= 0 ? Math.exp(-((((u - back) * len) / wide) ** 2)) : 0, ache = Math.min(1, h + h2), R = core * (1 + tie + 1.5 * ache) * (band ? 1 : 0.76) * (open ? Math.pow(Math.abs(u - 0.5) * 2, 0.5) : 1);
      const pale = band * (1 - Math.min(1, tie)), m = pale + (1 - pale) * ache, cr = 0.045 + (0.5 + 0.08 * red) * m, cg = 0.036 + (0.42 - 0.16 * red) * m, cb = 0.028 + (0.3 - 0.16 * red) * m; /* a sheath in pieces, pale and nearly black in turn: one of the two stands out on any road */ for (let j = 0; j < SIDES; j++) { const o = (i * SIDES + j) * 3, c = Math.cos((j / SIDES) * TAU), s = Math.sin((j / SIDES) * TAU), nx = _u.x * c + _v.x * s, ny = _u.y * c + _v.y * s, nz = _u.z * c + _v.z * s; this.p[o] = x + nx * R; this.p[o + 1] = y + ny * R; this.p[o + 2] = z + nz * R; this.n[o] = nx; this.n[o + 1] = ny; this.n[o + 2] = nz; this.c[o] = cr; this.c[o + 1] = cg; this.c[o + 2] = cb; }
    }
    const A = this.geo.attributes; A.position.needsUpdate = A.normal.needsUpdate = A.color.needsUpdate = true; this.mesh.visible = true;
  }
  free() { this.busy = false; this.mesh.visible = false; }
}

export const LOOK = { grow: { glow: [0.5, 0.42, 0.28], core: [0.8, 0.7, 0.5] }, link: { glow: [0.8, 0.4, 0.3], core: [1.4, 0.9, 0.7] }, learn: { glow: [0.5, 0.42, 0.28], core: [1.4, 1.1, 0.7] } };
export const SHAKE = { grow: 0.3, link: 0.16, learn: 0.07 };

export class Acts {
  constructor(L) { this.L = L; this.G = L.G; this.clots = []; this.lumps = []; this.bits = Array.from({ length: 40 }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0.1, y: 0 })); this.bitN = 0; this.links = []; this.shot = { t: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), s: null }; this.know = { o: null, n: 0, t: 0 }; this.o = {}; }
  reset() {
    this.clots.length = this.lumps.length = this.links.length = 0; for (const b of this.bits) b.t = 0; this.shot.t = 0; this.shot.s = null; this.know.o = null; this.know.n = this.know.t = 0; this.idle = false; if (this.foam) { this.foam.count = 0; this.foam.visible = false; } for (const s of this.strands || []) s.free(); const g = this.G.playerRider?.gun; if (g?.id === 'learner') g.know = 0;
  }
  // the things they are drawn with, once per race and only for the gun you carry
  kit(act, S, add) {
    if (act === 'grow' && !this.foam) { const g = pitted(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); this.foam = add(new THREE.InstancedMesh(g, m, BLOBS)); this.foam.frustumCulled = false; this.foam.castShadow = false; this.foam.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.foam.count = 1; _m.makeScale(0.0001, 0.0001, 0.0001); this.foam.setMatrixAt(0, _m); }
    if (act === 'link' && !this.strands) this.strands = Array.from({ length: 4 }, () => new Strand(S, this.L.k));
  }
  put(x, y, z, r, sx = 1, sy = 1, sz = 1, a = 0) { if (this.n >= BLOBS || r < 0.004) return; this.foam.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _r.setFromEuler(_e.set(a * 0.7, a, a * 0.4)), _s.set(r * sx, r * sy, r * sz))); }

  // where a thing is now, in the middle of its back; null once it is out of it
  spot(e, out) { const o = e.o; if (e.zone === 'rider') { const p = this.L.chest(o, out); if (p) p.y -= 0.12; return p; } if (o.dead || o.falling) return null; if (o.headPos) return out.copy(o.headPos); if (o.mesh?.position) { out.copy(o.mesh.position); if (e.zone === 'tanker') out.y += 1.7; return out; } return out.copy(e.end); }
  velocity(e, out) { const o = e.o; if (e.zone === 'rider') { const h = o.pose().heading; return out.set(Math.sin(h) * o.speed, 0, Math.cos(h) * o.speed); } return out.set(0, 0, 0); }

  // --- GROWTH SPURT ---------------------------------------------------------------------------
  grow(w, origin, dir, M) {
    const G = this.G, T = G.pickTarget(origin, dir, w.range || 160), end = origin.clone().addScaledVector(dir, T.best ? T.bestT : 60); let zone = T.bestZone === 'bike' ? 'rider' : T.bestZone, o = T.best; if (o?.friend || (zone === 'rider' && !foe(o))) o = null; // it does not take to your own people
    if (this.clots.length > 7) this.burst(this.clots.shift()); const c = { w, o: null, zone, t: 0, u: 0, seed: Math.random() * 40, a: M.clone(), p: M.clone(), end, on: false, k: 1, up: 0, T: 0.2, s: 0, lat: 0, hill: M.y, em: 0 };
    if (o && !STICKS.has(zone) && !G.fight) { G.firePellet(origin, dir, M, w); o = null; } // a barrel or a rocket does not wait for it to swell
    if (o) { c.o = o; const d = end.distanceTo(M); c.T = clamp(d / 85, 0.1, 1.1); c.up = d * 0.03; } else { const L = this.L.land(origin, dir, M, 60, 0.18, 0.95, 1.5); c.T = L.T; c.b = L.p; c.s = L.s; c.lat = L.lat; c.up = 0.4 + L.d * 0.03; }
    this.clots.push(c);
  }
  _fly(c, dt) {
    const G = this.G, P = G.player, u = Math.min(1, c.t / c.T); c.a.x += Math.sin(P.heading) * P.speed * dt; c.a.z += Math.cos(P.heading) * P.speed * dt; const to = c.o ? this.spot(c, _q) : c.b; if (!to) { c.o = null; return true; } if (c.o) c.end.copy(to);
    c.p.lerpVectors(c.a, to, u); c.p.y += Math.sin(u * 3.1416) * c.up; const x = c.p.x, y = c.p.y, z = c.p.z, far = 1 + 0.018 * c.p.distanceTo(G.camera.position); _d.subVectors(to, c.a).normalize(); for (let i = 0; i < 4; i++) this.put(x - _d.x * i * 0.17 * far, y - _d.y * i * 0.17 * far + 0.03 * Math.sin(c.t * 40 + i), z - _d.z * i * 0.17 * far, [0.13, 0.11, 0.075, 0.045][i] * far, 1, 1, 1, c.t * 14 + i);
    if (u < 1) return false; if (c.o) { this.stick(c); return false; }
    for (const a of G.ais) if (foe(a) && this.L.chest(a, _q) && Math.hypot(_q.x - c.b.x, _q.z - c.b.z) < 2 && Math.abs(_q.y - 1 - c.b.y) < 2) { c.o = a; c.zone = 'rider'; this.stick(c); return false; } // near enough to be stood in
    if (this.lumps.length > 4) this.lumps.shift(); this.lumps.push({ w: c.w, p: c.b, s: c.s, lat: c.lat, t: 0, T: 4.6, seed: c.seed, met: new Set(), you: 0 }); this.chunks(c.b, 5, 2.2, NONE); G.stamps.stamp(c.b.x, c.b.y, c.b.z, 0.7); this.L.snd?.play('growth~', this.L.near(c.b) * 0.8); return true;
  }
  stick(c) {
    const G = this.G, w = c.w; c.on = true; c.t = 0; c.T = w.grow; for (const q of this.clots) if (q !== c && q.on && q.o === c.o && q.k < 1.5) { q.k += 0.5; q.t = Math.min(q.t + 0.25, q.T); c.k = 0; break; } // a second helping joins the first
    this.spot(c, _q); this.L.snd?.play('growth~', this.L.near(_q)); if (c.zone === 'rider') { c.o.hitReactT = Math.max(c.o.hitReactT || 0, 0.5); c.o.mineT = G.raceT; G.statBikeHits++; } G.hud.hitT = Math.max(G.hud.hitT, 0.25); this.chunks(_q, 3, 2, this.velocity(c, _v));
  }
  // rides along, swells a lump at a time, and is heavy
  _swell(c, dt) {
    if (!c.k) return true; const G = this.G, w = c.w, u = clamp(c.t / c.T, 0, 1), at = this.spot(c, _q); if (!at) { this.burst(c, 0.5); return true; } c.end.copy(at); let sn = 0, cs = 1, roll = 0, R = 0.66, x = at.x, y = at.y, z = at.z;
    if (c.zone === 'rider') { const a = c.o, p = a.pose(); sn = Math.sin(p.heading); cs = Math.cos(p.heading); roll = a.lean || 0; x -= sn * 0.34; z -= cs * 0.34; y -= 0.1; if (a.speed > 14) a.speed -= a.speed * w.drag * c.k * (0.12 + 0.3 * u) * dt; a.throttleRamp = Math.min(a.throttleRamp, 1 - w.drag * 1.6 * (0.3 + 0.7 * u)); a.mineT = G.raceT; if (Math.sin(c.t * 2.1 + c.seed) > 0.97) a.hitV += rnd(0.5); }
    else R = c.zone === 'drone' ? 0.6 : 1.15; R *= (0.75 + 0.25 * w.blast / 5) * Math.sqrt(c.k); const last = u > 0.86 ? (u - 0.86) / 0.14 : 0, puff = 1 + 0.22 * smooth(last) + (last ? 0.05 * Math.sin(c.t * 70) : 0); // it draws breath before it goes
    for (let i = 0; i < LAY.length; i++) { const L = LAY[i], g = smooth(clamp((u * 1.25 - L[4]) / 0.62, 0, 1)), r = R * L[3] * (0.2 + 0.8 * g) * puff * (1 + 0.045 * Math.sin(c.t * 7 + i * 2.1 + c.seed)); if (g <= 0 && i > 1) continue; const q = R * (0.35 + 0.65 * g), lx = L[0] * q, ly = L[1] * q, lz = L[2] * q, x1 = lx * Math.cos(roll) + ly * Math.sin(roll), y1 = ly * Math.cos(roll) - lx * Math.sin(roll); this.put(x + x1 * cs + lz * sn, y + y1, z - x1 * sn + lz * cs, r, 1, 0.92, 1.05, c.seed + i); }
    if (c.t < c.T) return false; this.burst(c); return true;
  }
  // a thud, not a firework: it opens, falls apart and is heavy on everybody round it
  burst(c, k = 1) {
    const G = this.G, w = c.w, R = w.blast; if (!c.on || !c.k) return; _d.copy(c.end); const p = _d.clone(), v = c.o ? this.velocity(c, new THREE.Vector3()) : NONE, full = c.k * k; this.L.snd?.play('growth!', this.L.near(p)); G.shake = Math.max(G.shake, clamp(0.7 - p.distanceTo(G.camera.position) / 60, 0, 0.45));
    this.chunks(p, 11, 4.4, v); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rnd(0.2), q = 2 + Math.random() * 3.4; G.dust.p._emit(p.x + Math.cos(a) * 0.5, p.y + rnd(0.3) - 0.2, p.z + Math.sin(a) * 0.5, v.x * 0.72 + Math.cos(a) * q, 0.2 + Math.random() * 0.5, v.z * 0.72 + Math.sin(a) * q, 0.55 + Math.random() * 0.5, 0.9 + Math.random() * 0.9, 1, 2); }
    if (c.o && c.zone !== 'rider' && !c.o.dead) G.hitMachine(c.zone, c.o, w.dmg * full, p);
    for (const a of G.ais) { if (!foe(a) || !this.L.chest(a, _q)) continue; const own = a === c.o, d = own ? 0 : Math.hypot(_q.x - p.x, _q.z - p.z); if (d > R || Math.abs(_q.y - p.y) > 3.5) continue; const f = own ? 1 : 0.75 - 0.45 * (d / R); this.L.hit(a, w, _q.clone(), f * full, w.stun * f); if (!own) a.hitV = clamp(a.hitV + (a.lateral < (c.o?.lateral ?? 0) ? -3 : 3) * f, -5, 5); }
    for (const [zone, L] of [['tanker', G.tankers.list], ['launcher', G.fight ? [] : G.launchers.list], ['drone', G.drones.list], ['gunship', G.gunships.list]]) for (const o of [...L]) { if (o === c.o || o.dead || o.falling) continue; const q = o.headPos || o.mesh.position; if (q.distanceTo(p) < R + (zone === 'drone' ? 0 : 1.5)) G.hitMachine(zone, o, w.dmg * 0.5 * full, q.clone()); }
    const P = G.player, pd = Math.hypot(P.x - p.x, P.z - p.z); if (pd < R * 0.6 && !P.crashed) G.damagePlayer(8 * full, 0); // you were standing in it
  }
  chunks(p, n, v, base) { for (let i = 0; i < n; i++) { const b = this.bits[this.bitN], a = (i / n) * TAU + rnd(0.5), q = v * (0.4 + Math.random() * 0.8); this.bitN = (this.bitN + 1) % this.bits.length; b.t = b.T = 0.9 + Math.random() * 0.7; b.r = 0.07 + Math.random() * 0.13; b.p.set(p.x + Math.cos(a) * 0.25, p.y + rnd(0.2), p.z + Math.sin(a) * 0.25); b.v.set(base.x * 0.8 + Math.cos(a) * q, 0.4 + Math.random() * v * 0.42, base.z * 0.8 + Math.sin(a) * q); b.floor = p.y - 1; b.s = Math.random() * 9; b.down = false; } }
  _chunks(dt) {
    const G = this.G; for (const b of this.bits) { if (b.t <= 0) continue; b.t -= dt; if (b.t <= 0) continue; if (!b.down) { b.v.y -= 11 * dt; b.p.addScaledVector(b.v, dt); if (b.v.y < 0 && b.p.y < b.floor + 1.2) { const y = G.roadY(b.p.x, b.p.z, (b.h ||= { hint: null })); if (b.p.y < y + b.r * 0.5) { b.p.y = y + b.r * 0.35; b.down = true; b.h.hint = null; } } } const f = Math.min(1, (b.t / b.T) * 2.4), sq = b.down ? 0.55 : 1; this.put(b.p.x, b.p.y, b.p.z, b.r * f, 1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq), b.s + (b.down ? 0 : b.t * 7)); }
  }
  // left on the road it sets for a few seconds and holds whoever comes through. That includes you
  _lump(l, dt) {
    const G = this.G, P = G.player; l.t += dt; if (l.t > l.T) return true; const w = l.w, g = smooth(Math.min(1, l.t / 0.5)), dry = clamp((l.T - l.t) / 0.7, 0, 1), R = 1.35 * g;
    for (const a of G.ais) { if (l.met.has(a) || !foe(a) || !this.L.chest(a, _q)) continue; const ds = l.s - a.s; if (ds > 0.8 || ds < -a.speed * dt - 1.2 || Math.abs(a.lateral - l.lat) > R + 0.35 || Math.abs(_q.y - 1 - l.p.y) > 2) continue; l.met.add(a); a.speed *= 1 - w.drag * 0.75; a.throttleRamp = Math.min(a.throttleRamp, 0.35); a.hitV += rnd(2.4); a.hitReactT = Math.max(a.hitReactT || 0, 0.6); a.mineT = G.raceT; this.wade(l, a.pose().heading, a.speed); }
    if (l.you <= 0) { if (!P.crashed && !P.airborne && !G.playerDowned && Math.hypot(P.x - l.p.x, P.z - l.p.z) < R + 0.4 + P.speed * dt * 0.5 && Math.abs(P.y - l.p.y) < 2) { l.you = 1; if (P.speed > 14) P.speed *= 1 - w.drag * 0.55; P.hitV = clamp((P.hitV || 0) + rnd(0.8), -2, 2); G.shake = Math.max(G.shake, 0.5); this.wade(l, P.heading, P.speed); } } else l.you -= dt;
    if (G.fight && !l.seen && G.fight.boss.alive && l.t > 0.3) { const h = G.fight.boss.heart(); if (Math.hypot(h.x - l.p.x, h.z - l.p.z) < 5) { l.seen = true; G.fight.boss.affect('grow', 0.6); } }
    for (let i = 0; i < 7; i++) { const a = i * 2.399 + l.seed, d = R * 0.62 * Math.sqrt(i / 6.2), r = R * (0.5 - 0.035 * i) * (0.4 + 0.6 * dry) * (1 + 0.03 * Math.sin(l.t * 5 + i)); this.put(l.p.x + Math.cos(a) * d, l.p.y + r * 0.22 * dry, l.p.z + Math.sin(a) * d, r, 1, 0.62 * (0.35 + 0.65 * dry), 1, a); } return false;
  }
  wade(l, h, v) { _v.set(Math.sin(h) * v * 0.55, 0, Math.cos(h) * v * 0.55); _d.set(l.p.x, l.p.y + 0.4, l.p.z); this.chunks(_d, 7, 3, _v); l.t = Math.max(l.t, l.T - 1.6); this.L.snd?.play('growth~', this.L.near(l.p)); }

  // --- SHARED NERVE ---------------------------------------------------------------------------
  link(w, origin, dir, M) {
    const G = this.G, T = G.comes(origin, dir, w), end = T.end.clone(), a = T.best && T.bestZone === 'rider' ? T.best : null; /* there is no nerve in a mudguard */ if (!T.best && end.distanceTo(M) > 60) end.sub(M).setLength(60).add(M); this.shot.a.copy(M); this.shot.b.copy(end); this.shot.t = SHOT; this.shot.o = null; if (!this.shot.s) this.shot.s = this.strands[3]; if (T.best?.friend) return;
    if (!a) { G.firePellet(origin, dir, M, w, T); return; } if (!foe(a)) return; this.L.chest(a, _q); this.shot.o = a; const old = this.links.find((l) => !l.cut && (l.a === a || l.b === a)); if (old) this.look(old); this.L.hit(a, w, end, 1, w.stun * REEL); if (a.eliminated) return;
    if (old) { old.t = 0; old.w = w; old.e = 1; this._feel(old); return; }
    let b = null, bd = w.reach * 0.92; this.L.chest(a, _p); for (const x of G.ais) { if (x === a || !foe(x) || !this.L.chest(x, _q) || this.links.some((l) => !l.cut && (l.a === x || l.b === x))) continue; const d = _q.distanceTo(_p); if (d < bd) { bd = d; b = x; } } if (!b) return; // nobody to share it with
    let s = this.strands.find((x, i) => i < 3 && !x.busy); if (!s) { const o = this.links.shift(); s = o.s; } s.busy = true; const l = { w, a, b, s, t: 0, e: 1, out: 0, pain: 0, back: -1, cut: 0, la: 0, lb: 0, hum: 0.5 }; this.look(l); this.links.push(l); b.hitReactT = Math.max(b.hitReactT || 0, 0.4); this.L.snd?.play('nerve~', this.L.near(_p), 0.06);
  }
  look(l) { l.la = l.a.armor + l.a.hp; l.lb = l.b.armor + l.b.hp; }
  // whatever one of them lost since the last look, the other one loses a share of
  _feel(l) {
    const A = l.a.armor + l.a.hp, B = l.b.armor + l.b.hp; let da = l.la - A, db = l.lb - B; if (da < 0) l.la = A; if (db < 0) l.lb = B; if (da < 1.2) da = 0; if (db < 1.2) db = 0; if (!da && !db) return;
    if (da && !l.b.eliminated) this.pass(l, l.b, da, 0); if (db && !l.a.eliminated) this.pass(l, l.a, db, 1); this.look(l);
  }
  pass(l, to, lost, way) {
    const G = this.G; if (!this.L.chest(to, _q)) return; const r = G.aiHit(to, Math.min(90, lost * l.w.share), G.gunStun * l.w.stun * 0.45, 'kinetic'); to.hitReactT = Math.max(to.hitReactT || 0, r === 'armor' ? 0.45 : 0.9); to.speed *= r === 'armor' ? 0.97 : 0.86; G.sparks.burst(_q, 9, 5); l.e = 1; if (way) l.back = 1; else l.pain = 0; this.L.snd?.play('nerve~', this.L.near(_q)); G.hud.hitT = Math.max(G.hud.hitT, 0.2);
  }
  _links(dt) {
    const L = this.L, cam = this.G.camera.position, o = this.o; for (let i = this.links.length - 1; i >= 0; i--) {
      const l = this.links[i], w = l.w, A = L.chest(l.a, _q), B = L.chest(l.b, _p); l.t += dt; l.e *= Math.exp(-dt * 3.2);
      if (!l.cut) { this._feel(l); const k = w.share * 0.9, a = l.a, b = l.b; if (a.slowT > 0 || b.slowT > 0) { a.slowT = Math.max(a.slowT || 0, (b.slowT || 0) * k); b.slowT = Math.max(b.slowT || 0, a.slowT * k); } if (a.burnT > 0 || b.burnT > 0) { if (a.burnT > 0 && !(b.burnT > 0)) b.burnDps = a.burnDps; else if (!(a.burnT > 0)) a.burnDps = b.burnDps; a.burnT = Math.max(a.burnT || 0, (b.burnT || 0) * k); b.burnT = Math.max(b.burnT || 0, a.burnT * k); } } // ice and fire go through it as well
      if (A) (l.pa ||= new THREE.Vector3()).copy(A); if (B) (l.pb ||= new THREE.Vector3()).copy(B); if (!l.pa || !l.pb) { l.s.free(); this.links.splice(i, 1); continue; } const d = l.pa.distanceTo(l.pb), ten = clamp(d / w.reach, 0, 1);
      if (!l.cut && (!A || !B || d > w.reach || l.t > w.link)) { l.cut = 0.0001; L.snd?.play('nerve!', L.near(l.pa)); if (d > w.reach) for (const x of [l.a, l.b]) if (!x.eliminated) { x.hitReactT = Math.max(x.hitReactT || 0, 0.6); x.speed *= 0.95; } } // it lets go at both ends at once
      if (l.cut) { l.cut += dt / 0.42; if (l.cut >= 1) { l.s.free(); this.links.splice(i, 1); continue; } }
      l.hum -= dt; if (!l.cut && ten > 0.72 && l.hum <= 0) { l.hum = 0.9 - ten * 0.4; l.e = Math.max(l.e, 0.5); L.snd?.play('nerve~', L.near(l.pa) * 0.5); } if (l.pain >= 0) { l.pain += dt * (22 / Math.max(d, 4)); if (l.pain > 1.1) l.pain = -1; } if (l.back >= 0) { l.back -= dt * (22 / Math.max(d, 4)); if (l.back < -0.1) l.back = -1; }
      l.pa.y -= 0.05; l.pb.y -= 0.05; o.sag = Math.max(0, 0.34 * (1 - ten * 1.5)) * (1 - l.cut); o.amp = (0.025 + 0.13 * l.e + 0.05 * Math.max(0, ten - 0.7)) * (1 + 2.5 * l.cut); o.t = L.now; o.open = l.cut ? smooth(l.cut) : 0; o.pain = l.pain; o.back = l.back; o.r = 0.019 * (1.25 - 0.45 * ten) * Math.min(1, l.t / 0.12); o.red = clamp((ten - 0.5) * 1.6, 0, 1); l.s.draw(l.pa, l.pb, cam, o);
    }
  }
  _shot(dt) { // the cord itself: out of the prongs, onto them, and let go
    const s = this.shot, P = this.G.player, o = this.o; if (!s.s) return; s.t -= dt; if (s.t <= 0) { s.s.free(); s.s = null; return; } const m = this.G.playerRider.muzzle; m.getWorldPosition(s.a); if (s.o && this.L.chest(s.o, _q)) s.b.copy(_q); else { s.b.x += Math.sin(P.heading) * P.speed * dt; s.b.z += Math.cos(P.heading) * P.speed * dt; }
    const u = 1 - s.t / SHOT, f = u < 0.25 ? u / 0.25 : 1; _p.lerpVectors(s.a, s.b, f); _v.lerpVectors(s.a, s.b, u < 0.45 ? 0 : smooth((u - 0.45) / 0.55) * 0.98); _q.copy(_v); o.sag = 0.12 * f; o.amp = 0.03 + 0.1 * u; o.t = this.L.now; o.open = 0; o.pain = u * 1.2; o.back = -1; o.r = 0.014; o.red = 0.2; s.s.draw(_q, _p, this.G.camera.position, o);
  }

  // --- FAST LEARNER ---------------------------------------------------------------------------
  learn(w, origin, dir, M) {
    const G = this.G, K = this.know, seen = G.pickTarget(origin, dir, w.range || 160), sure = G.oddsOn(seen, w) !== null, wide = sure ? Math.min(w.spread, 0.18 / seen.bestT) : w.spread; if (wide) { dir.x += rnd(wide); dir.y += rnd(wide); dir.z += rnd(wide); dir.normalize(); } const T = G.comes(origin, dir, w, sure ? seen : null), o = T.best; _q.copy(T.end); G.spawnTracer(M, _q.clone());
    if (o?.friend || (o && (T.bestZone === 'rider' || T.bestZone === 'bike') && !foe(o))) return; if (o && o === K.o && K.t > 0) K.n++; else if (o) { K.n = 0; K.o = o; } const k = Math.min(w.most, 1 + w.learn * K.n), was = this.knows; if (o) K.t = w.keep;
    G.firePellet(origin, dir, M, { ...w, dmg: w.dmg * k }, T); G.impactFlash.scale.setScalar(0.2 + 0.4 * (k - 1) / (w.most - 1)); this.knows = o ? (k - 1) / (w.most - 1) : was || 0; if (this.knows >= 0.999 && !(was >= 0.999)) this.L.snd?.play('learner!', 1); if (o && K.n > 2) { G.sparks.burst(_q, Math.round(3 + 9 * this.knows), 5 + 4 * this.knows); }
  }
  _learn(dt) { const K = this.know; if (K.t > 0) { K.t -= dt; const o = K.o; if (o && (o.eliminated || o.dead)) K.t = 0; } if (K.t <= 0 && this.knows > 0) { this.knows = Math.max(0, this.knows - dt * 3); K.o = null; K.n = 0; } const g = this.G.playerRider.gun; if (g?.id === 'learner') g.know = this.knows || 0; } // it goes out square by square

  update(dt) {
    if (this.foam) { this.n = 0; for (let i = this.clots.length - 1; i >= 0; i--) { const c = this.clots[i]; c.t += dt; if (c.on ? this._swell(c, dt) : this._fly(c, dt)) this.clots.splice(this.clots.indexOf(c), 1); } for (let i = this.lumps.length - 1; i >= 0; i--) if (this._lump(this.lumps[i], dt)) this.lumps.splice(i, 1); this._chunks(dt); if (this.n || this.foam.count) { this.foam.count = this.n; this.foam.visible = this.n > 0; this.foam.instanceMatrix.needsUpdate = true; } }
    if (this.strands) { this._links(dt); this._shot(dt); } this._learn(dt);
  }
}
