import * as THREE from 'three';
import { LOST, UNIQUES } from './weapons.js';
import { Ribbon, Orb } from './autogun.js';
import { Decal, foe, points } from './southAuto.js';
import { SmokePlumes, StreakField } from './fx.js';
import { LostAudio } from './lostAudio.js';
import { lump } from './guns.js';
import { Acts, LOOK as BITO, SHAKE } from './bitoActs.js';
import { OwnWay } from './ownWay.js';

// ---------------------------------------------------------------------------
// The five lost hand guns at work. Game hands the shot over (tryShoot) and this
// does the rest, on race time, so bullet time leaves it all hanging in the air:
//   seek   the round keeps asking itself whether you meant that rider
//   shove  no round: the quiet rolls out over the road and pushes
//   turn   a puffball; whoever rides through it remembers who their real troubles are
//   echo   the hit happens, and a moment later it has happened again
//   well   a heavy little place that comes along for a bit, and everything leans in
//   grow, link, learn   live in bitoActs.js
// Damage goes through the same doors as every other gun (aiHit, hitMachine).
// ---------------------------------------------------------------------------
export { foe };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a) => (Math.random() - 0.5) * 2 * a, TAU = 6.2832, smooth = (u) => u * u * (3 - 2 * u);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Vector3(), _ax = new THREE.Vector3();
// every gun of one frame, strangest first: the order the wheel and the number keys go through
export const shelf = (base) => [...Object.keys(LOST).filter((u) => LOST[u].base === base), ...Object.keys(UNIQUES).filter((u) => UNIQUES[u].base === base), base];

const LOOK = {
  seek: { glow: [2.2, 0.85, 0.12], core: [5.2, 2.7, 0.7] },
  shove: { glow: [0.5, 0.48, 0.42], core: [1, 0.95, 0.85] },
  turn: { glow: [0.5, 0.36, 0.14], core: [0.8, 0.6, 0.3] },
  echo: { glow: [0.42, 0.62, 0.85], core: [2.1, 2.7, 3.2] },
  well: { glow: [0.5, 0.22, 1.1], core: [0.01, 0.01, 0.02] }, ...BITO,
};
const HUM = 0.6; // how strong a sideways push the cone gives at its far end

// the front itself: glass with dust in it. x across the arc -1..1, y 0 at the back .. 1 at the leading edge
const FRONT = { vert: 'attribute vec2 aP; varying vec2 vP; varying float vF; void main(){ vP=aP; vec4 m=modelViewMatrix*vec4(position,1.); vF=-m.z; gl_Position=projectionMatrix*m; }',
  frag: `varying vec2 vP; varying float vF; uniform float uK,uT; uniform vec3 uC; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ float e=smoothstep(1.,.86,abs(vP.x)); float lead=exp(-pow((vP.y-.93)*17.,2.)), dark=exp(-pow((vP.y-.78)*10.,2.)), body=smoothstep(0.,.8,vP.y); float s=n(vec2(vP.x*30.,vP.y*2.5-uT*7.)), g=n(vec2(vP.x*9.+uT*5.,uT*4.)), w=n(vec2(vP.x*85.,vP.y*9.+uT*11.)); lead*=.18+.82*g*g; dark*=.55+.45*s;
  float a=(lead*.26+dark*.46+body*.07*s*w)*e*uK; vec3 c=uC*(lead*.24+dark*.05+body*.05*s*w)*e*uK; gl_FragColor=vec4(c,clamp(a,0.,.7)); }` };
// the mouth of the heavy place, on the road: a hole in the light, and things sliding into it
const WELL = `float d=length(vU), a=atan(vU.y,vU.x); float sw=a+log(d+.03)*1.5; float st=pow(.5+.5*sin(sw*13.+sin(sw*5.)*2.),5.)*smoothstep(.12,.4,d); float run=fract(log(d+.04)*1.3+uT*1.7+sin(a*3.)*.12); float band=smoothstep(.0,.25,run)*smoothstep(1.,.45,run);
  float hole=smoothstep(.34,.03,d), dim=smoothstep(1.,.06,d); float rim=exp(-pow((d-.2)*22.,2.)); float k=uK*smoothstep(1.,.8,d); vec3 c=uC*(rim*.022+st*band*.018*dim); gl_FragColor=vec4(c*k,clamp((hole*.97+dim*dim*.5+st*band*.34*dim)*k,0.,.97));`;

export class LostGuns {
  constructor(G) { this.G = G; this.bito = new Acts(this); this.own = new OwnWay(G); /* and what the last relics do */ this.k = clamp(1 / (G.fx.exposure || 1), 0.35, 2.2); this.sun = G.track.world?.sky?.sunDir || new THREE.Vector3(0.4, 0.8, 0.3); this.lit = clamp(1 / (G.fx.exposure || 1), 0.12, 1) * (G.trackDef.night ? 0.45 : 1); this.reset(); }

  reset() {
    this.now = 0; this.held = null; this.heldT = 0; for (const r of this.rounds || []) this.drop(r); this.rounds = []; this.echoes = []; this.waves = []; this.clouds = []; this.wells = []; this.flash = null; this.bito.reset(); this.own.reset();
    for (const a of this.G.ais || []) a.turnT = 0; if (this.lens) this.G.fx.ripples[3].set(0, 0, 1, 0); this.lens = false;
    const K = this.kit; if (!K) return; for (const r of K.rib || []) r.free(); for (const o of K.orb || []) { o.t = 0; o.held = false; o.mesh.visible = false; } for (const m of K.hide) m.visible = false; if (this.bits) { this.bit.forEach((b, i) => { b.t = 0; this.bits.hide(i); }); this.bits.commit(); }
  }

  // ---- drawing kit: built for the gun you carry, the first time you carry it -----------------
  ready(act) {
    if (this.kits?.[act]) { this.kit = this.kits[act]; return this.kit; }
    const S = this.G.scene, K = { hide: [], act }, L = LOOK[act], add = (m) => { m.visible = false; S.add(m); K.hide.push(m); return m; }, ribs = (n) => { K.rib = Array.from({ length: n }, () => new Ribbon(S)); }, orbs = (n) => { K.orb = Array.from({ length: n }, () => { const o = new Orb(S); o.dress(L, this.k); return o; }); };
    (this.kits ||= {})[act] = this.kit = K;
    if (!this.bits) { this.bits = new StreakField(S, 150, { additive: false, renderOrder: 5 }); this.bit = Array.from({ length: 150 }, () => ({ t: 0 })); this.bitN = 0; this.bit.forEach((_, i) => this.bits.hide(i)); this.bits.commit(); }
    this.bito.kit(act, S, add); if (act === 'seek') { ribs(6); orbs(6); K.rib.forEach((r) => r.dress(L, 0, 4, 1, this.k)); K.eye = add(this.badge((x) => { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.ellipse(32, 32, 24, 13, 0, 0, TAU); x.stroke(); x.beginPath(); x.arc(32, 32, 5, 0, TAU); x.fillStyle = '#fff'; x.fill(); }, L.core, false)); }
    if (act === 'shove') K.front = [0, 1].map(() => add(this.sheet()));
    if (act === 'turn') {
      K.ball = [0, 1, 2].map(() => add(new THREE.Mesh(K.g ||= lump(0.17, 0.05, 3, 4), K.m ||= new THREE.MeshStandardMaterial({ color: 0xcdb684, roughness: 0.95 })))); K.sign = Array.from({ length: 12 }, () => add(this.badge(mushroom, [0.95, 0.85, 0.62], true, (K.sm ||= {}))));
      const c = new THREE.Color(0xa07c48).multiplyScalar(0.25 + 0.75 * this.lit), G = this.G; K.haze = new SmokePlumes(S, G.gdepth, G.camera, { count: 150, size: 1, opacity: 0.42, dustLit: c, dustDark: c.clone().multiplyScalar(0.34), sunDir: this.sun.clone(), glow: G.boomFx.glow, softDist: 0.9 }); K.haze.points.renderOrder = 4;
    }
    if (act === 'echo') { ribs(4); orbs(3); K.ring = add(this.badge((x) => { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(32, 32, 28, 0.3, TAU - 0.3); x.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; x.beginPath(); x.moveTo(32 + Math.cos(a) * 21, 32 + Math.sin(a) * 21); x.lineTo(32 + Math.cos(a) * 25, 32 + Math.sin(a) * 25); x.stroke(); } }, L.core, true)); }
    if (act === 'well') { ribs(2); K.rib.forEach((r) => r.dress({ glow: [0.02, 0.012, 0.05], core: [0, 0, 0] }, 0.5, 1.5, 1, 1)); K.hole = [0, 1].map(() => { const d = new Decal(S, WELL, 3); d.mat.uniforms.uC.value.set(0.8, 0.65, 1.3).multiplyScalar(this.k * 0.8); K.hide.push(d.mesh); return d; }); K.dark = [0, 1].map(() => add(this.lensMesh())); K.core = [0, 1].map(() => add(new THREE.Mesh(K.g ||= new THREE.IcosahedronGeometry(0.15, 1), K.m ||= new THREE.MeshStandardMaterial({ color: 0x050409, roughness: 0.9 })))); }
    this.warm = 3; return K; // drawn once with nothing on it, so the shader is not built at the moment of the shot
  }
  badge(draw, col, near, share = {}) {
    if (!share.m) { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); share.m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(...col).multiplyScalar(this.k * (near ? 0.75 : 0.4)), transparent: true, depthWrite: false, depthTest: near, fog: false, sizeAttenuation: near }); }
    const s = new THREE.Sprite(share.m); s.renderOrder = 9; return s;
  }
  sheet() {
    const W = 25, H = 7, g = new THREE.BufferGeometry(), p = new Float32Array(W * H * 3), q = new Float32Array(W * H * 2), ix = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { q[(j * W + i) * 2] = (i / (W - 1)) * 2 - 1; q[(j * W + i) * 2 + 1] = j / (H - 1); if (i && j) { const o = j * W + i; ix.push(o, o - 1, o - W, o - 1, o - W - 1, o - W); } }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.BufferAttribute(q, 2)); g.setIndex(ix); g.userData = { W, H };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FRONT.vert, fragmentShader: FRONT.frag, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Vector3(1.25, 1.18, 1.05).multiplyScalar(this.lit * (this.G.trackDef.night ? 2.6 : 1.1)) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = 6; return m;
  }
  lensMesh() { // air that light does not get out of so easily
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Vector3(0.62, 0.5, 1.05).multiplyScalar(this.k * (this.G.trackDef.night ? 1.7 : 1)) } }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*c; }',
      fragmentShader: 'varying vec2 vU; uniform float uK,uT; uniform vec3 uC; void main(){ float d=length(vU); if(d>=1.) discard; float a=atan(vU.y,vU.x); float hole=smoothstep(.36,.2,d), halo=pow(1.-d,2.2); float rim=exp(-pow((d-.38)*20.,2.))*(.12+.88*pow(.5+.5*sin(a+uT*1.3),4.)); gl_FragColor=vec4(uC*rim*uK*.13,clamp(hole+halo*.62,0.,1.)*uK); }' })); m.frustumCulled = false; m.renderOrder = 7; return m;
  }

  // ---- the trigger ---------------------------------------------------------------------------
  shoot(w) {
    const G = this.G, { origin, dir } = G.aimRay(), k = G.playerRider.gun?.kick; this.ready(w.act); G.playerMesh.updateWorldMatrix(true, true); const M = new THREE.Vector3(); G.playerRider.muzzle.getWorldPosition(M);
    G.gunBlast(G.playerRide, M, dir, G.player.speed); G.shake = Math.max(G.shake, { seek: 0.12, shove: 0.12, turn: 0.3, echo: 0.3, well: 0.5, ...SHAKE }[w.act]); G.camKick = (G.camKick || 0) + 0.02 * (k?.body || 0.3); this.snd?.play(w.id); (this[w.act] ? this : this.bito)[w.act](w, origin.clone(), dir.clone(), M);
  }
  // the hit itself, by the same rules as a round out of any other gun
  hit(a, w, p, k = 1, stun = w.stun) {
    const G = this.G; G.harm.mark({ x: G.player.x, y: G.player.y + 1.2, z: G.player.z }, p); const r = G.aiHit(a, w.dmg * 25 * k, G.gunStun * stun, w.damageType), flesh = r !== 'armor'; a.speed *= flesh ? 0.7 + 0.3 * (1 - Math.min(1, k)) : 0.96; a.hitReactT = Math.max(a.hitReactT || 0, flesh ? 0.9 : 0.45); G.sparks.burst(p, flesh ? 22 : 15, 6.5); G.hud.hitT = Math.max(G.hud.hitT, flesh ? 0.4 : 0.25);
    if (flesh) { G.statHits++; G.audio.hitRider(p, true); G.shake = Math.max(G.shake, 0.3); } else { G.statBikeHits++; G.audio.hitBike(p); } return r;
  }
  near(p) { return clamp(1.15 - p.distanceTo(this.G.camera.position) / 95, 0.2, 1); }
  // where a rider is, chest high; null once they are out of it
  chest(a, out) { if (a.eliminated || a.fall || a.finishTime != null) return null; const p = a.pose(); return out.set(p.x, p.y + 1, p.z); }

  // SECOND OPINION
  seek(w, origin, dir, M) {
    const G = this.G, a = this.heldT > 0 ? this.held : null, T = G.pickTarget(origin, dir, w.range || 160); let ok = a && this.chest(a, _q);
    if (ok) { _d.subVectors(_q, M); const d = _d.length(); ok = d < 130 && _d.normalize().dot(dir) > 0.8; } if (T.best && T.bestZone !== 'rider' && T.bestZone !== 'bike') ok = false; // you are plainly pointing at something else
    const r = this.kit.rib.find((x) => !x.busy); if (!ok || !r) { G.firePellet(origin, dir, M, w); this.streak(M, T.best ? _a.copy(origin).addScaledVector(dir, T.bestT) : _a.copy(origin).addScaledVector(dir, 120)); return; }
    r.busy = true; const o = this.kit.orb.find((x) => !x.held); if (o) o.held = true; const side = Math.random() < 0.5 ? 1 : -1, h = Math.atan2(dir.x, dir.z) + side * (0.24 + Math.random() * 0.14); // it leaves in the wrong direction. It always does
    this.rounds.push({ kind: 'seek', w, a, r, o, t: 0, tick: 0.055, S: 58, p: M.clone(), u: new THREE.Vector3(Math.sin(h), dir.y + 0.07 + Math.random() * 0.06, Math.cos(h)).normalize(), v: new THREE.Vector3(), last: _q.clone(), tv: new THREE.Vector3(Math.sin(a.pose().heading) * a.speed, 0, Math.cos(a.pose().heading) * a.speed), tail: points(30), n: 0 }); this.snd?.play('second~', 0.9, 0.05);
  }
  streak(a, b) { const f = { a: a.clone(), b: b.clone(), t: 0.07 }; this.flash = f; }
  _seek(b, dt) {
    const G = this.G, P = G.player, ok = b.a && this.chest(b.a, _q); if (ok) { b.tv.lerp(_a.subVectors(_q, b.last).divideScalar(Math.max(dt, 1e-3)), 0.35); if (b.tv.lengthSq() > 14400) b.tv.setLength(60); b.last.copy(_q); } else b.a = null;
    b.tick -= dt; if (ok && b.tick <= 0) { // looks again, and jerks round by a few degrees: a thought at a time
      b.tick = 0.042 + Math.random() * 0.05; _d.subVectors(_q, b.p); const far = _d.length(); _d.normalize(); const ang = Math.acos(clamp(b.u.dot(_d), -1, 1)), step = Math.min(ang, 0.13 + b.t * 0.45), over = far > 8 ? rnd(0.15) : 0; _ax.crossVectors(b.u, _d); if (_ax.lengthSq() > 1e-8) b.u.applyAxisAngle(_ax.normalize(), step + over).normalize(); b.k = 1;
    }
    b.k = (b.k || 0) * Math.exp(-dt * 26); const far = ok ? b.p.distanceTo(_q) : 1e9, go = b.S * dt; b.p.addScaledVector(b.u, go).addScaledVector(b.tv, dt);
    if (ok && far < go + 0.9) { b.p.copy(_q); this.hit(b.a, b.w, b.p); this.snd?.play('second!', this.near(b.p)); return true; }
    for (const v of G.tankers.list) if (!v.dead && Math.hypot(v.mesh.position.x - b.p.x, v.mesh.position.z - b.p.z) < 1.9 && Math.abs(b.p.y - v.mesh.position.y - 1.4) < 1.8) { G.hitMachine('tanker', v, b.w.dmg, b.p); return true; } // a truck is a truck
    if (b.t > 2.4 || b.p.y < G.track.heightAt(clamp(P.info.s, 0, G.track.length)) - 40) { G.sparks.burst(b.p, 5, 4); return true; }
    // the bends it made stay in front of you, square and visible
    const L = b.tail, vx = Math.sin(P.heading) * P.speed * dt, vz = Math.cos(P.heading) * P.speed * dt; if (!b.n++) for (const p of L) { p[0] = b.p.x; p[1] = b.p.y; p[2] = b.p.z; } for (let i = 0; i < L.length - 1; i++) { const p = L[i], n = L[i + 1]; p[0] = n[0] + vx; p[1] = n[1]; p[2] = n[2] + vz; } const e = L[L.length - 1]; e[0] = b.p.x; e[1] = b.p.y; e[2] = b.p.z;
    const cam = G.camera.position; for (let i = 0; i < L.length; i++) { const f = i / (L.length - 1); L[i][3] = 0.026 * (0.35 + 0.65 * f) * (1 + 0.05 * Math.hypot(L[i][0] - cam.x, L[i][1] - cam.y, L[i][2] - cam.z)); L[i][4] = f * f * 0.9; L[i][5] = i * 0.4; } b.r.draw(L, cam, this.now); if (b.o) b.o.show(b.p, 0.26 + 0.2 * b.k + 0.004 * b.p.distanceTo(cam), 0.9, this.now, 0); return false;
  }

  // QUIET PLEASE
  shove(w, origin, dir) {
    const G = this.G, P = G.player, h = P.heading, T = G.pickTarget(origin, dir, w.range); this.snd?.hush(0.3); this.waves.push({ w, t: 0, T: (w.range + 6) / 125, s: P.info.s, lat: P.info.lateral, r: 0, done: new Set(), m: this.kit.front.find((f) => !f.userData.busy) }); const W = this.waves.at(-1); if (W.m) W.m.userData.busy = true;
    if (T.best) { const end = origin.addScaledVector(dir, T.bestT); G.hitMachine(T.bestZone, T.best, w.dmg, end); } _a.set(P.x + Math.sin(h) * 14, P.y + 0.6, P.z + Math.cos(h) * 14); G.fx.rippleAt(_a, G.camera, 0.9);
  }
  _shove(W, dt) {
    const G = this.G, T = G.track, w = W.w, P = G.player, half = 0.62; W.t += dt; W.s += P.speed * dt * 0.9; if (W.t >= W.T + 0.12) { if (W.m) { W.m.visible = false; W.m.userData.busy = false; } return true; }
    const r0 = W.r; W.r = Math.min(w.range + 6, 1.5 + 125 * W.t); const u = W.t / W.T, k = Math.min(1, W.t / 0.04) * clamp((1.12 - u) * 3, 0, 1), lim = T.halfWidth + 2.6, hw = Math.min(half, Math.asin(Math.min(1, (lim * 1.25) / Math.max(W.r, 0.1))));
    for (const a of G.ais) { // the crowd goes to the sides of the road
      if (W.done.has(a) || !foe(a) || !this.chest(a, _q)) continue; const ds = a.s - W.s, dl = a.lateral - W.lat, d = Math.hypot(ds, dl); if (ds < 0.5 || d > W.r || d > w.range || Math.abs(Math.atan2(dl, ds)) > half + 0.12) continue; W.done.add(a);
      const side = Math.abs(dl) > 0.35 ? Math.sign(dl) : Math.sign(a.lateral) || (Math.random() < 0.5 ? 1 : -1), f = 1 - (1 - HUM) * (d / w.range), sm = T.sampleAt(a.s), room = Math.min(T.halfWidth + 0.2, (side > 0 ? sm.wallL : sm.wallR) - 1.5) - side * a.lateral; a.hitV = side * Math.min(w.push * 1.5 * f, Math.max(1.4, room * 4.2)); // to the edge, not over it
      this.hit(a, w, _q, 1, w.stun * f); a.stun(G.gunStun * w.stun * 0.75 * f); a.speed *= 0.95;
    }
    for (const r of [...G.launchers.rockets, ...G.drones.nades]) { const dx = r.pos.x - P.x, dz = r.pos.z - P.z, d = Math.hypot(dx, dz), fw = dx * Math.sin(P.heading) + dz * Math.cos(P.heading); if (r.shoved || d > W.r || d > w.range || fw < d * 0.75 || r.pos.y - P.y > 9) continue; r.shoved = true; const s = Math.sign(dx * Math.cos(P.heading) - dz * Math.sin(P.heading)) || 1; r.vel.x += Math.cos(P.heading) * s * 13; r.vel.z -= Math.sin(P.heading) * s * 13; r.vel.y += 3; } // what flies is pushed as well
    const D = G.dust.p, n = Math.ceil((W.r - r0) / 0.9); for (let i = 0; i < n; i++) { const r = r0 + ((i + Math.random()) / n) * (W.r - r0), a = rnd(hw), l = W.lat + Math.sin(a) * r, s = Math.min(T.length - 3, W.s + Math.cos(a) * r); if (Math.abs(l) > lim) continue; const m = T.interpAt(s), v = P.speed * 0.55 + 14; D._emit(m.x + m.nx * l, T.heightAt(s) + 0.05, m.z + m.nz * l, m.tx * v + m.nx * Math.sin(a) * 9, 0.7 + Math.random() * 0.8, m.tz * v + m.nz * Math.sin(a) * 9, 0.7 + Math.random() * 0.6, 1.0 + Math.random() * 0.9, 1, 2);
      if (i % 2) this.toss(m.x + m.nx * l, T.heightAt(s) + 0.05, m.z + m.nz * l, m.tx * (v + 6) + rnd(3), 1.5 + Math.random() * 2.2, m.tz * (v + 6) + rnd(3), 0.35, 0.02, 0); }
    if (W.m) { const g = W.m.geometry, { W: X, H } = g.userData, p = g.attributes.position.array, deep = Math.min(5.5, W.r * 0.45); for (let j = 0; j < H; j++) { const v = j / (H - 1), r = W.r - (1 - v) * deep, up = 0.06 + 1.15 * Math.pow(v, 2.6) * Math.min(1, W.r / 10) * (1 - 0.35 * u); for (let i = 0; i < X; i++) { const a = ((i / (X - 1)) * 2 - 1) * hw, l = W.lat + Math.sin(a) * r, s = clamp(W.s + Math.cos(a) * r, 0, T.length - 3), m = T.interpAt(s), o = (j * X + i) * 3; p[o] = m.x + m.nx * l; p[o + 1] = T.heightAt(s) + up; p[o + 2] = m.z + m.nz * l; } } g.attributes.position.needsUpdate = true; W.m.visible = true; W.m.material.uniforms.uK.value = k; W.m.material.uniforms.uT.value = this.now; }
    if (!W.thump && W.t > 0.3) { W.thump = true; G.shake = Math.max(G.shake, 0.5); } return false;
  }

  // THE GARDENER
  turn(w, origin, dir, M) {
    const G = this.G, L = this.land(origin, dir, M, 42, 0.35, 1.05, 6), mesh = this.kit.ball.find((x) => !x.visible); if (mesh) mesh.visible = true;
    this.rounds.push({ kind: 'turn', w, t: 0, T: L.T, a: M.clone(), b: L.p, s: L.s, lat: L.lat, up: 1.1 + L.d * 0.045, mesh, p: M.clone() }); void G;
  }
  // where a lobbed thing should come down: a little ahead of whoever you point at, else on the road you point at
  land(origin, dir, M, v, lo, hi, lead) {
    const G = this.G, T = G.track, P = G.player; let who = null, bc = 3.2; for (const a of G.ais) { if (!this.chest(a, _q)) continue; _d.subVectors(_q, origin); const t = _d.dot(dir); if (t < 4 || t > 130) continue; const c = Math.sqrt(Math.max(0, _d.lengthSq() - t * t)) - t * 0.012; if (c < bc) { bc = c; who = a; } }
    let s, lat, d; if (who) { this.chest(who, _q); d = _q.distanceTo(M); const t = clamp(d / v, lo, hi); s = who.s + who.speed * t + lead; lat = clamp(who.lateral + who.latVel * t * 0.6, -T.halfWidth, T.halfWidth); }
    else { const o = { hint: P.hintIdx ?? null }; let t = 8; for (; t < 85; t += 2.5) { _a.copy(origin).addScaledVector(dir, t); if (_a.y < G.roadY(_a.x, _a.z, o) + 0.2) break; } _a.copy(origin).addScaledVector(dir, t); const q = T.nearest(_a.x, _a.z, o.hint), m = T.interpAt(q.s); s = Math.max(P.info.s + 7, q.s) + P.speed * clamp(t / v, lo, hi) * 0.85; lat = clamp((_a.x - m.x) * m.nx + (_a.z - m.z) * m.nz, -T.halfWidth - 2, T.halfWidth + 2); d = t; }
    s = Math.min(s, T.length - 8); const m = T.interpAt(s); return { s, lat, d, who, T: clamp(d / v, lo, hi), p: new THREE.Vector3(m.x + m.nx * lat, T.heightAt(s), m.z + m.nz * lat) };
  }
  _lob(b, dt) { // carried at the speed of the bike it left, down onto a place that stands still
    const u = Math.min(1, b.t / b.T); b.p.lerpVectors(b.a, b.b, u); b.p.y += Math.sin(u * 3.1416) * b.up; if (b.mesh) { b.mesh.position.copy(b.p); b.mesh.rotation.x += dt * 7; b.mesh.rotation.z += dt * 3; b.mesh.scale.setScalar(1 + 0.02 * b.p.distanceTo(this.G.camera.position)); } return u >= 1;
  }
  _turn(b, dt) {
    const G = this.G; if (Math.random() < dt * 40) this.toss(b.p.x, b.p.y, b.p.z, rnd(1), rnd(1), rnd(1), 0.5, 0.025, 1); if (!this._lob(b, dt)) return false; const C = { w: b.w, t: 0, T: 4.4, p: b.b, s: b.s, em: 0, seen: new Set() }; this.clouds.push(C); this.snd?.play('gardener!', this.near(b.b)); const H = this.kits.turn.haze, R = b.w.blast;
    for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU + rnd(0.3), v = R * (0.35 + 0.75 * Math.random()); H._emit(b.b.x + Math.cos(a) * 0.5, b.b.y + 0.35 + Math.random() * 0.4, b.b.z + Math.sin(a) * 0.5, Math.cos(a) * v, 0.25 + Math.random() * 0.5, Math.sin(a) * v, 1.8 + Math.random() * 1.5, 1.5 + Math.random() * 1.0, 1, 2); } // rolls out, does not go up
    for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, v = 2 + Math.random() * R; this.toss(b.b.x, b.b.y + 0.3, b.b.z, Math.cos(a) * v, 0.6 + Math.random() * 1.6, Math.sin(a) * v, 1.4, 0.03, 1); }
    for (const a of G.ais) if (this.chest(a, _q) && Math.hypot(_q.x - b.b.x, _q.z - b.b.z) < 2.6) { this.hit(a, b.w, _q, foe(a) ? 1 : 0.5); (C.hit ||= new Set()).add(a); } return true;
  }
  _cloud(C, dt) {
    const G = this.G, w = C.w, R = w.blast, H = this.kits.turn.haze; C.t += dt; if (C.t > C.T) return true; C.em += dt * (C.t < C.T - 1.2 ? 13 : 0); while (C.em > 1) { C.em--; const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R * 0.85; H._emit(C.p.x + Math.cos(a) * r, C.p.y + 0.3 + Math.random() * 0.45, C.p.z + Math.sin(a) * r, rnd(0.5), 0.08 + Math.random() * 0.16, rnd(0.5), 1.5 + Math.random() * 1.1, 1.3 + Math.random() * 0.9, 1, 2); if (Math.random() < 0.8) this.toss(C.p.x + Math.cos(a) * r, C.p.y + 0.4, C.p.z + Math.sin(a) * r, rnd(0.4), 0.3 + Math.random() * 0.6, rnd(0.4), 1.5, 0.026, 1); }
    for (let i = 0; i < G.ais.length; i++) { const a = G.ais[i]; if (C.seen.has(a) || !foe(a) || !this.chest(a, _q)) continue; if (Math.hypot(_q.x - C.p.x, _q.z - C.p.z) > R + a.speed * dt * 0.5 || Math.abs(_q.y - C.p.y) > 3) continue;
      C.seen.add(a); if (!C.hit?.has(a)) G.statBikeHits++; a.turnT = w.turn; a.mineT = G.raceT; a.hitReactT = Math.max(a.hitReactT || 0, 0.5); const c = G.combat[i]; if (c) { if (c.target?.isPlayer) { c.target = null; a.aiming = false; } c.cd = Math.min(c.cd, 0.2 + Math.random() * 0.7); } for (let j = 0; j < 9; j++) this.toss(_q.x + rnd(0.4), _q.y + rnd(0.5), _q.z + rnd(0.4), Math.sin(a.pose().heading) * a.speed * 0.9 + rnd(1.5), rnd(1), Math.cos(a.pose().heading) * a.speed * 0.9 + rnd(1.5), 0.6, 0.03, 1); }
    return false;
  }
  // who a turned rider is really angry with: the nearest other rival, in front or behind. Never you, never yours
  grudge(ai, racers) { let b = null, bd = 48; for (const r of racers) { if (r.isPlayer || r.ref === ai || !foe(r.ref) || r.ref.stunTimer > 0 || r.ref.finishTime != null) continue; const d = Math.abs(r.progress - ai.progress) + (r.ref.turnT > 0 ? 4 : 0); if (d < bd) { bd = d; b = r; } } return b; }
  _turned(dt) {
    const G = this.G, S = this.kits?.turn?.sign; let n = 0; for (let i = 0; i < G.ais.length; i++) { const a = G.ais[i]; if (!(a.turnT > 0)) continue; a.turnT -= dt; if (a.turnT <= 0 || !this.chest(a, _q)) { a.turnT = 0; continue; } const c = G.combat[i]; if (c && !c.target && c.cd > 1.5) c.cd = 1.5; // they have a lot to say to each other
      const sp = a.speed, h = a.pose().heading; if (Math.random() < dt * 16) this.toss(_q.x + rnd(0.35), _q.y + rnd(0.5), _q.z + rnd(0.35), Math.sin(h) * sp * 0.8 + rnd(0.5), 0.2 + rnd(0.4), Math.cos(h) * sp * 0.8 + rnd(0.5), 0.7, 0.024, 1);
      const s = S?.[n++]; if (s) { const d = _q.distanceTo(G.camera.position), pop = Math.min(1, a.turnT * 3); s.visible = true; s.position.set(_q.x, _q.y + 1.15 + 0.004 * d, _q.z); s.scale.setScalar((0.27 + d * 0.0095) * pop); } }
    if (S) for (; n < S.length; n++) S[n].visible = false;
  }

  // YESTERDAY
  echo(w, origin, dir, M) {
    const G = this.G, T = G.pickTarget(origin, dir, w.range || 160), end = origin.clone().addScaledVector(dir, T.best ? T.bestT : 120), kind = T.bestZone === 'bike' ? 'rider' : T.bestZone; G.firePellet(origin, dir, M, w); this.beam(M, end, 0.42, 1);
    if (T.best && ['rider', 'tanker', 'gunship', 'launcher', 'drone'].includes(kind)) this.echoes.push({ w, o: T.best, kind, zone: T.bestZone, t: 0, end: end.clone() });
  }
  beam(a, b, T, k, ghost = null) { const R = this.kits.echo.rib, i = ghost ? 2 : 0; this.beams ||= []; this.beams = this.beams.filter((x) => x.i !== i); this.beams.push({ i, a: a.clone(), b: b.clone(), t: T, T, k, ghost, seed: Math.random() * 40 }); R[i].dress(LOOK.echo, 0.1, 6, 1.1, this.k * (ghost ? 0.62 : 1)); R[i + 1].dress(LOOK.echo, 0.75, 9, 0, this.k * (ghost ? 0.7 : 0.55)); }
  _beams(dt) {
    if (!this.beams?.length) return; const G = this.G, P = G.player, cam = G.camera.position, R = this.kits.echo.rib, vx = Math.sin(P.heading) * P.speed * dt, vz = Math.cos(P.heading) * P.speed * dt, L = (this.bp ||= points(22));
    this.beams = this.beams.filter((B) => { B.t -= dt; if (B.t <= 0) { R[B.i].free(); R[B.i + 1].free(); return false; } B.a.x += vx; B.a.z += vz; if (B.ghost) { if (this.where(B.ghost, _q)) B.b.copy(_q); } else { B.b.x += vx; B.b.z += vz; } const u = 1 - B.t / B.T; _d.subVectors(B.b, B.a);
      for (const j of [0, 1]) { for (let i = 0; i < L.length; i++) { const g = i / (L.length - 1), x = B.a.x + _d.x * g, y = B.a.y + _d.y * g, z = B.a.z + _d.z * g, p = L[i], far = 1 + 0.055 * Math.hypot(x - cam.x, y - cam.y, z - cam.z), lag = B.ghost ? 1 - g : g; // the first goes out and fades from the gun; the ghost runs the other way
          p[0] = x; p[1] = y; p[2] = z; p[3] = (j ? 0.12 + 0.16 * u : 0.02) * far; p[4] = B.k * Math.pow(clamp(1 - u * 1.25 + lag * 0.25, 0, 1), 1.6) * (B.ghost ? 0.55 + 0.45 * Math.sign(Math.sin(g * 38 + B.seed)) : 1); p[5] = g * 9 + B.seed; } R[B.i + j].draw(L, cam, this.now * 0.4); } return true; });
  }
  where(e, out) { if (e.kind === 'rider') return this.chest(e.o, out); if (e.o.dead || e.o.falling) return null; return e.kind === 'launcher' ? out.copy(e.o.headPos) : out.copy(e.o.mesh.position); }
  _echoes(dt) {
    const G = this.G, K = this.kits?.echo; if (!K) return; K.ring.visible = false; if (!this.echoes.length) return;
    this.echoes = this.echoes.filter((e) => { e.t += dt; const w = e.w, left = w.late - e.t, at = this.where(e, _q); if (!at) return false; // it has nobody left to happen to
      const d = _q.distanceTo(G.camera.position); if (left > 0) { const u = clamp(e.t / w.late, 0, 1); if (!e.pre && left < 0.8) { e.pre = true; this.snd?.play('yesterday~', this.near(_q) * 0.9, Math.max(0, left - 0.9)); } K.ring.visible = true; K.ring.position.copy(_q); K.ring.scale.setScalar((0.5 + 2.4 * (1 - smooth(u))) * (1 + d * 0.012)); K.ring.material.rotation = -u * TAU; K.ring.material.opacity = 0.12 + 0.55 * u * u; return true; } // a hand goes round once
      G.playerRider.muzzle.getWorldPosition(_m); this.beam(_m, _q, 0.5, 0.9, e); const o = K.orb.find((x) => !(x.t > 0)); if (o) { o.t = o.T = 0.3; o.at = e; o.r = 0.75; } this.snd?.play('yesterday!', this.near(_q));
      if (e.zone === 'bike') { G.sparks.burst(_q, 14, 6); G.audio.hitBike(_q); G.statBikeHits++; e.o.hitReactT = 0.45; } else if (e.kind === 'rider') this.hit(e.o, w, _q.clone(), w.echo, w.stun * 0.8); else G.hitMachine(e.kind, e.o, w.dmg * w.echo, _q.clone()); return false; });
  }

  // HEAVY THOUGHT
  well(w, origin, dir, M) { const L = this.land(origin, dir, M, 40, 0.4, 1.2, 1.5), mesh = this.kit.core.find((x) => !x.visible); if (mesh) mesh.visible = true; const r = this.kit.rib.find((x) => !x.busy); if (r) r.busy = true; this.rounds.push({ kind: 'well', w, t: 0, T: L.T, a: M.clone(), b: L.p, s: L.s, lat: L.lat, who: L.who, up: 0.5 + L.d * 0.02, mesh, r, tail: points(14), n: 0, p: M.clone() }); }
  _well(b, dt) {
    const G = this.G, P = G.player, done = this._lob(b, dt), L = b.tail, cam = G.camera.position, vx = Math.sin(P.heading) * P.speed * dt * 0.9, vz = Math.cos(P.heading) * P.speed * dt * 0.9; if (!b.n++) for (const p of L) { p[0] = b.p.x; p[1] = b.p.y; p[2] = b.p.z; }
    for (let i = 0; i < L.length - 1; i++) { const p = L[i], n = L[i + 1]; p[0] = n[0] + vx; p[1] = n[1]; p[2] = n[2] + vz; } const e = L[L.length - 1]; e[0] = b.p.x; e[1] = b.p.y; e[2] = b.p.z; for (let i = 0; i < L.length; i++) { const f = i / (L.length - 1); L[i][3] = 0.05 + 0.2 * f; L[i][4] = f * 0.8; L[i][5] = i * 0.5; } b.r?.draw(L, cam, this.now); if (!done) return false;
    const i = this.wells.some((x) => x.i === 0) ? 1 : 0; this.wells = this.wells.filter((x) => x.i !== i); this.wells.push({ i, w: b.w, t: 0, s: b.s, lat: b.lat, v: (b.who && !b.who.eliminated ? b.who.speed : P.speed) * 0.82, p: b.b.clone(), em: 0, st: 0 }); // it lands with the speed it had, and rolls on
    this.snd?.play('heavy!', this.near(b.b)); G.shake = Math.max(G.shake, clamp(0.9 - b.b.distanceTo(cam) / 60, 0.1, 0.6)); G.dust.burst({ x: b.b.x, y: b.b.y + 0.4, z: b.b.z }, 20, 5); G.stamps.stamp(b.b.x, b.b.y, b.b.z, 1.3); const g = G.tankers.list.find((v) => !v.dead && Math.hypot(v.mesh.position.x - b.b.x, v.mesh.position.z - b.b.z) < 5); if (g) G.hitMachine('tanker', g, b.w.dmg * 1.5, b.b);
    for (const a of G.ais) if (this.chest(a, _q) && Math.hypot(_q.x - b.b.x, _q.z - b.b.z) < b.w.blast * 0.42) this.hit(a, b.w, _q); return true;
  }
  _heavy(H, dt) {
    const G = this.G, T = G.track, P = G.player, w = H.w, K = this.kits.well, end = w.hold + 0.28; H.t += dt; const D = K.hole[H.i], O = K.dark[H.i]; if (H.t > end) { D.mesh.visible = O.visible = false; if (this.lens === H) { this.lens = false; G.fx.ripples[3].set(0, 0, 1, 0); } return true; }
    H.v *= Math.exp(-dt * 0.62); H.s = Math.min(T.length - 6, H.s + H.v * dt); const m = T.interpAt(H.s), y = T.heightAt(H.s); H.p.set(m.x + m.nx * H.lat, y, m.z + m.nz * H.lat); const k = Math.min(1, H.t / 0.16) * (H.t > w.hold ? 1 - (H.t - w.hold) / 0.28 : 1), R = w.blast;
    // everything near it leans in: sideways towards it, and its weight on the brakes
    for (const a of G.ais) { if (!this.chest(a, _q)) continue; const ds = a.s - H.s, dl = H.lat - a.lateral, d = Math.hypot(ds, dl); if (d > R || Math.abs(_q.y - 1 - y) > 3) continue; const f = k * Math.pow(1 - d / R, 0.6); a.hitV = clamp(a.hitV + Math.sign(dl) * Math.min(1, Math.abs(dl) / 0.8) * 26 * f * dt, -5.5, 5.5); if (a.speed > 14) a.speed -= (ds > 0 ? 12 : 8.5) * f * dt; a.throttleRamp = Math.min(a.throttleRamp, 1 - 0.75 * f); a.mineT = G.raceT; if (!(a.wellT > this.now)) { a.wellT = this.now + 0.4; a.hitReactT = Math.max(a.hitReactT || 0, 0.3); } }
    if (!P.crashed && !G.playerDowned && !P.airborne) { const ds = P.info.s - H.s, dl = H.lat - P.info.lateral, d = Math.hypot(ds, dl); if (d < R * 0.8 && Math.abs(P.y - y) < 3) { const f = k * Math.pow(1 - d / (R * 0.8), 0.7); P.hitV = clamp(P.hitV + Math.sign(dl) * Math.min(1, Math.abs(dl) / 0.8) * 16 * f * dt, -3, 3); if (P.speed > 14) P.speed -= 7 * f * dt; G.shake = Math.max(G.shake, 0.16 * f); } } // you as well, if you ride into your own idea
    D.lay(T, H.s, H.lat, R * 0.78, 0.09); D.mesh.visible = true; D.mat.uniforms.uK.value = k; D.mat.uniforms.uT.value = H.t; O.visible = true; O.position.set(H.p.x, y + 0.95, H.p.z); O.scale.setScalar((1.55 + 0.06 * Math.sin(H.t * 17)) * (0.4 + 0.6 * k)); O.material.uniforms.uK.value = k; O.material.uniforms.uT.value = this.now;
    // the bend in the air: one of the shock-ring slots of the last pass, held still and turned inside out
    _a.set(H.p.x, y + 0.95, H.p.z); const dc = _a.distanceTo(G.camera.position); _b.copy(_a).project(G.camera); if (_b.z < 1 && dc > 4) { const size = clamp(1.9 / (dc * 2 * Math.tan((G.camera.fov * Math.PI) / 360)), 0.02, 0.4); G.fx.ripples[3].set((_b.x + 1) / 2, (_b.y + 1) / 2, clamp(size / 0.55, 0.03, 0.8), 1.7 * k * clamp(size * 9, 0.3, 1)); this.lens = H; } else if (this.lens === H) G.fx.ripples[3].set(0, 0, 1, 0);
    H.em += dt * 80 * k; while (H.em > 1) { H.em--; const a = Math.random() * TAU, r = R * (0.45 + 0.5 * Math.random()), life = 0.42 + Math.random() * 0.25, v = r / life, x = H.p.x + Math.cos(a) * r, z = H.p.z + Math.sin(a) * r, y1 = T.heightAt(H.s + (x - H.p.x) * m.tx + (z - H.p.z) * m.tz) + 0.05 + Math.random() * 0.12; this.toss(x, y1, z, -Math.cos(a) * v + m.tx * H.v, (y - y1) / life + (T.heightAt(H.s + 4) - y) * 0.25 * H.v, -Math.sin(a) * v + m.tz * H.v, life, 0.035 + Math.random() * 0.05, 2); if (Math.random() < 0.65) G.dust.p._emit(x, y1 + 0.07, z, -Math.cos(a) * v * 1.1 + m.tx * H.v, 0.1, -Math.sin(a) * v * 1.1 + m.tz * H.v, life * 1.3, 0.95, 1, 2); }
    return false;
  }

  // ---- specks: 0 grit, thrown and falling; 1 spores, which take their time; 2 stones that slide ---------------------
  toss(x, y, z, vx, vy, vz, life, w, soft) { const b = this.bit[this.bitN]; this.bitN = (this.bitN + 1) % this.bit.length; b.t = b.T = life * (0.7 + Math.random() * 0.5); b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.w = w; b.soft = soft; b.g = 0.6 + Math.random() * 0.5; }
  _bits(dt) {
    if (!this.bits) return; let any = false; const l = this.lit; for (let i = 0; i < this.bit.length; i++) { const b = this.bit[i]; if (b.t <= 0) continue; any = true; b.t -= dt; if (b.t <= 0) { this.bits.hide(i); continue; } if (b.soft === 1) { const q = Math.exp(-dt * 1.6); b.vx *= q; b.vy = b.vy * q + dt * 0.12; b.vz *= q; b.vx += rnd(4) * dt; b.vz += rnd(4) * dt; } else if (!b.soft) b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const u = Math.min(1, (b.t / b.T) * 3), q = b.g * l, e = 0.012; if (b.soft === 1) this.bits.set(i, b.x - b.vx * e, b.y - b.vy * e - 0.02, b.z - b.vz * e, b.x, b.y + 0.02, b.z, 0.82 * q, 0.62 * q, 0.3 * q, b.w * u); else this.bits.set(i, b.x - b.vx * e, b.y - b.vy * e, b.z - b.vz * e, b.x, b.y, b.z, 0.24 * q, 0.2 * q, 0.16 * q, b.w * u); }
    if (any || this.stale) this.bits.commit(); this.stale = any;
  }

  // ---- every frame --------------------------------------------------------------------------------
  update(dt, racing) {
    const G = this.G, w = G.weapon, A = G.audio; if (w.act) { if (this.kit?.act !== w.act) this.ready(w.act); if (A.ready) { this.snd ||= new LostAudio(A); this.snd.want(w.id, w.lvl); } } if (this.snd) this.snd.work(); if (this.own.cold) this.own.dry(); if (w.special || this.own.stuck.length) this.own.update(dt);
    if (!this.kits) { this._turned(dt); return; } this.now += dt; if (this.warm > 0) { this.warm--; for (const m of [...this.kit.hide, ...(this.kit.rib || []).map((r) => r.mesh), ...(this.kit.orb || []).map((o) => o.mesh)]) { if (this.warm === 2) { m.userData.k = m.scale.x; m.scale.setScalar(0.0001); m.visible = true; } else if (this.warm === 0) { m.visible = false; m.scale.setScalar(m.userData.k || 1); } } } if (dt <= 0) return;
    // SECOND OPINION remembers who was in the sight
    const K = this.kits.seek; if (K && !this.warm) { let on = false; if (w.act === 'seek' && G.gunOut && racing) { this.heldT -= dt; this.look = (this.look || 0) - dt; if (this.look <= 0) { this.look = 0.05; const { origin, dir } = G.aimRay(); let b = null, bc = 1.4; for (const a of G.ais) { if (!foe(a) || !this.chest(a, _q)) continue; _d.subVectors(_q, origin); const t = _d.dot(dir); if (t < 4 || t > 125) continue; const c = Math.sqrt(Math.max(0, _d.lengthSq() - t * t)) - t * 0.035; if (c < bc) { bc = c; b = a; } } if (b) { this.held = b; this.heldT = 2.6; } } on = this.heldT > 0 && this.held && !!this.chest(this.held, _q); }
      K.eye.visible = on; if (on) { K.eye.position.set(_q.x, _q.y + 1.05, _q.z); const shut = this.now % 2.3 < 0.09 ? 0.15 : 1; K.eye.scale.set(0.034, 0.034 * shut, 1); K.eye.material.opacity = 0.7 * Math.min(1, this.heldT * 1.2); } } // it blinks
    if (this.rounds.length) this.rounds = this.rounds.filter((b) => { b.t += dt; const end = b.kind === 'seek' ? this._seek(b, dt) : b.kind === 'turn' ? this._turn(b, dt) : this._well(b, dt); if (end) this.drop(b); return !end; });
    if (this.waves.length) this.waves = this.waves.filter((x) => !this._shove(x, dt)); if (this.clouds.length) this.clouds = this.clouds.filter((x) => !this._cloud(x, dt)); if (this.wells.length) this.wells = this.wells.filter((x) => !this._heavy(x, dt)); if (this.kits.turn) this.kits.turn.haze.update(dt, G.camera);
    this.bito.update(dt); this._echoes(dt); if (this.kits.echo) this._beams(dt); this._turned(dt); this._bits(dt); const E = this.kits.echo; if (E) for (const o of E.orb) if (o.t > 0) { o.t -= dt; if (o.at && this.where(o.at, _q)) o.mesh.position.copy(_q); const u = 1 - o.t / o.T; o.show(o.mesh.position, o.r * (0.4 + u), Math.pow(1 - u, 1.5), this.now, 0.6); if (o.t <= 0) o.mesh.visible = false; }
    if (this.flash && K) { const r = K.rib.at(-1); this.flash.t -= dt; if (this.flash.t <= 0) { if (!r.busy) r.free(); this.flash = null; } else if (!r.busy) { const f = this.flash, L = (this.fp ||= points(12)); for (let i = 0; i < 12; i++) { const g = i / 11, p = L[i]; p[0] = f.a.x + (f.b.x - f.a.x) * g; p[1] = f.a.y + (f.b.y - f.a.y) * g; p[2] = f.a.z + (f.b.z - f.a.z) * g; p[3] = 0.012 + 0.0011 * g * f.a.distanceTo(f.b); p[4] = 0.8 * g; p[5] = g; } r.draw(L, G.camera.position, this.now); } }
  }
  drop(b) { b.r?.free(); if (b.o) { b.o.held = false; b.o.mesh.visible = false; } if (b.mesh) b.mesh.visible = false; }
  dispose() { this.snd?.dispose(); } // everything drawn hangs in the scene, and the scene is swept as a whole
}
function mushroom(x) { x.fillStyle = '#fff'; x.strokeStyle = '#2a1c0c'; x.lineWidth = 3; x.beginPath(); x.moveTo(26, 34); x.quadraticCurveTo(28, 48, 23, 57); x.lineTo(41, 57); x.quadraticCurveTo(36, 48, 38, 34); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#c9823a'; x.beginPath(); x.moveTo(6, 35); x.quadraticCurveTo(8, 7, 32, 7); x.quadraticCurveTo(56, 7, 58, 35); x.quadraticCurveTo(32, 41, 6, 35); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ffe9bd'; for (const [a, b, r] of [[22, 22, 4.5], [37, 16, 4], [45, 27, 3.5]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); } }
