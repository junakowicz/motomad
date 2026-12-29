import * as THREE from 'three';
import { BIKE_GUNS } from './weapons.js';
import { StreakField } from './fx.js';
import { SOUTH, foe } from './southAuto.js';
import { LOOK as BITO } from './bitoAuto.js';

// ---------------------------------------------------------------------------
// The bolted-on gun at work: it picks the closest thing ahead, turns its head
// to it, and lets go when its cells are full. Shots are things you can watch:
//   laser    a beam that holds on for a moment
//   shock    a bolt that keeps changing its mind, and jumps to the next two
//   ice, acid, plasma    slugs that fly, each dragging its own kind of trail
// The five out of the south and the east do stranger things: southAuto.js.
// Runs on race time, so bullet time leaves them hanging in the air.
// ---------------------------------------------------------------------------
const LOOK = { // light it gives off, what the middle burns at, trail: seconds, width, how torn
  laser: { glow: [3.4, 0.3, 0.07], core: [6.5, 3.4, 2.2] },
  shock: { glow: [0.25, 1.15, 2.6], core: [3.2, 5.2, 6.4] },
  ice: { glow: [0.42, 0.72, 1.05], core: [1.5, 2.1, 2.7], v: 60, turn: 5, fan: [0.42, 0.24], trail: [1.1, 0.1, 0.5, 0.95], orb: 0.4, drop: 0.35, carry: 0.93 },
  acid: { glow: [0.5, 1.25, 0.08], core: [1.7, 2.6, 0.5], v: 46, turn: 4, fan: [0.3, 0.42], trail: [0.65, 0.17, 0.2, 0.75], orb: 0.42, drop: 5.5, carry: 0.97 },
  plasma: { glow: [1.7, 0.36, 2.7], core: [4.2, 2.8, 5.4], v: 32, turn: 3, fan: [0.6, 0.34], trail: [0.6, 0.2, 0.04, 0.8], orb: 0.8, drop: 0, carry: 0.97 },
  bees: { glow: [1.5, 0.72, 0.12], core: [2.4, 1.5, 0.5], heavy: 13 },
  mirror: { glow: [2.6, 2.1, 1.25], core: [6.4, 5.7, 4.2], heavy: 9 },
  thread: { glow: [0.42, 0.33, 0.18], core: [0.95, 0.8, 0.54], heavy: 5, wide: 0.03 },
  valet: { glow: [0.25, 1.3, 0.75], core: [1.4, 3.2, 2.2], heavy: 9 },
  above: { glow: [0.85, 1.35, 2.3], core: [4.6, 5.6, 7.2], heavy: 12 },
  ...BITO,
};
const NOISE = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }`;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a) => (Math.random() - 0.5) * 2 * a;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Vector3();
// covers what is behind it as well as shining: pure additive goes white on a bright sky
const over = { transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// a strip that always faces the camera; points carry their own width and strength
const N = 44;
export class Ribbon {
  constructor(scene) {
    this.p = new Float32Array(N * 6); this.u = new Float32Array(N * 6); const g = (this.geo = new THREE.BufferGeometry()), ix = [];
    for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aU', new THREE.BufferAttribute(this.u, 3)); g.setIndex(ix); g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({ ...over, uniforms: { uG: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uR: { value: 0 }, uP: { value: 5 }, uK: { value: 1 } },
      vertexShader: 'attribute vec3 aU; varying vec3 vU; void main(){ vU=aU; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `${NOISE} varying vec3 vU; uniform vec3 uG,uC; uniform float uT,uR,uP,uK; void main(){ float e=clamp(1.-abs(vU.x),0.,1.);
        float n=fbm(vec2(vU.y*1.5-uT*.6,vU.x*1.7+vU.y*.35)); float g=pow(e,1.5)*mix(1.,smoothstep(.22,.72,n)*1.35,uR), c=pow(e,uP)*uK*vU.z;
        gl_FragColor=vec4((uG*g+uC*c)*vU.z,clamp((g*.55+c)*vU.z,0.,1.)); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 7; scene.add(this.mesh); this.busy = false;
  }
  dress(L, torn, pow, core, k) { const U = this.mat.uniforms; U.uG.value.set(...L.glow).multiplyScalar(k); U.uC.value.set(...L.core).multiplyScalar(k); U.uR.value = torn; U.uP.value = pow; U.uK.value = core; }
  // pts: [x, y, z, half width, strength]
  draw(pts, cam, t) {
    const n = Math.min(N, pts.length); this.mesh.visible = n > 1; if (n < 2) return; let run = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(cam.x - p[0], cam.y - p[1], cam.z - p[2]); _c.crossVectors(_a, _b).normalize().multiplyScalar(p[3]);
      if (i) run += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); const o = i * 6; this.p.set([p[0] + _c.x, p[1] + _c.y, p[2] + _c.z, p[0] - _c.x, p[1] - _c.y, p[2] - _c.z], o); this.u.set([1, p[5] ?? run, p[4], -1, p[5] ?? run, p[4]], o);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aU.needsUpdate = true; this.geo.setDrawRange(0, (n - 1) * 6); this.mat.uniforms.uT.value = t;
  }
  haze(on) { this.mat.depthTest = !on; } // glare: shines past whoever is in the way
  free() { this.busy = false; this.mesh.visible = false; }
}

// a ball of the stuff, or the flash where it lands
const quad = new THREE.PlaneGeometry(2, 2);
export class Orb {
  constructor(scene) {
    this.mat = new THREE.ShaderMaterial({ ...over, uniforms: { uG: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uK: { value: 1 }, uS: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*length(modelMatrix[0].xyz); c.z+=.25; gl_Position=projectionMatrix*c; }',
      fragmentShader: `${NOISE} varying vec2 vU; uniform vec3 uG,uC; uniform float uT,uK,uS; void main(){ float d=length(vU), a=atan(vU.y,vU.x); if(d>=1.) discard;
        float n=fbm(vec2(a*1.3+uT*1.7,d*3.-uT*4.)); float r=d*(1.+(n-.5)*(.5+uS)); float c=smoothstep(.34,.08,r), g=pow(clamp(1.-r,0.,1.),2.4); float k=mix(1.,smoothstep(.2,.7,n)*1.4,uS);
        gl_FragColor=vec4((uC*c+uG*g*k)*uK,clamp((c+g*.6*k)*uK,0.,1.)); }` });
    this.mesh = new THREE.Mesh(quad, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8; scene.add(this.mesh); this.t = 0;
  }
  dress(L, k) { this.mat.uniforms.uG.value.set(...L.glow).multiplyScalar(k); this.mat.uniforms.uC.value.set(...L.core).multiplyScalar(k); }
  show(p, r, k, t, s = 0) { this.mesh.visible = k > 0.01; this.mesh.position.copy(p); this.mesh.scale.setScalar(r); const U = this.mat.uniforms; U.uT.value = t; U.uK.value = k; U.uS.value = s; }
}

function shardGeometry() { // three long crystals grown into each other
  const g = new THREE.BufferGeometry(), pos = [], one = (l, r, tx, ty, z) => { const o = new THREE.OctahedronGeometry(1, 0).scale(r, r, l).rotateX(tx).rotateY(ty).translate(0, 0, z).toNonIndexed(); pos.push(...o.attributes.position.array); };
  one(0.36, 0.055, 0, 0, 0.02); one(0.2, 0.04, 0.35, 0.3, -0.1); one(0.18, 0.036, -0.3, -0.38, -0.12); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export class AutoGun {
  constructor(G, fitted, mods = {}) {
    this.G = G; this.id = fitted.id; this.lvl = fitted.lvl; this.w = BIKE_GUNS[fitted.id]; this.L = LOOK[fitted.id];
    this.cd = (this.w.cd[fitted.lvl - 1] * (mods.gunCd ?? 1)) / (mods.recharge ?? 1); this.k = clamp(1 / (G.fx.exposure || 1), 0.35, 2.2);
    this.rig = G.playerPM.autoGun; this.ribbons = Array.from({ length: SOUTH[this.id]?.ribbons ?? (this.id === 'shock' ? 8 : this.id === 'laser' ? 2 : 5) }, () => new Ribbon(G.scene)); this.orbs = Array.from({ length: 7 }, () => { const o = new Orb(G.scene); o.dress(this.L, this.k); return o; }); this.spark = this.orbs.pop(); // the last one lives at the muzzle
    this.bits = new StreakField(G.scene, 170, { renderOrder: 6 }); this.bit = Array.from({ length: 170 }, () => ({ t: 0 })); this.bitN = 0;
    if (this.id === 'ice') { this.shardGeo = shardGeometry(); this.shardMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: 0.12, metalness: 0, emissive: 0x7fb4e8, emissiveIntensity: 0.9 * this.k, flatShading: true, transparent: true, opacity: 0.88 }); }
    this.pin = this._pin(); this.south = SOUTH[this.id] ? new SOUTH[this.id](this) : null; this.reset();
  }

  reset() {
    for (const a of this.G.ais) a.spareT = 0;
    this.now = 0; this.charge = 0; this.lock = null; this.yaw = 0; this.pitch = 0; this.kick = 0; this.beam = null; this.shots = 0;
    for (const b of this.bolts || []) b.mesh?.removeFromParent(); this.bolts = []; for (const r of this.ribbons) r.free(); for (const o of this.orbs) { o.t = 0; o.mesh.visible = false; } this.spark.mesh.visible = false;
    this.bit.forEach((b, i) => { b.t = 0; this.bits.hide(i); }); this.bits.commit(); this.pin.visible = false; this.south?.reset(); this._hud();
  }

  // ---- who ------------------------------------------------------------------
  // where a target is right now; null once it is out of the game
  at(t, out) {
    const o = t.o;
    if (t.kind === 'rider') { if (o.eliminated || o.finishTime != null) return null; const p = o.pose(); return out.set(p.x, p.y + 0.95, p.z); }
    if (t.fly) return (t.kind === 'rocket' ? this.G.launchers.rockets : t.kind === 'mini' ? this.G.birds.shots : this.G.drones.nades).includes(o) ? out.copy(o.pos) : null; // rockets and grenades: only the mirror asks
    if (o.dead || o.falling) return null;
    if (t.kind === 'launcher') return out.copy(o.headPos);
    out.copy(o.mesh.position); if (t.kind === 'tanker') out.y += 1.6; return out;
  }
  find() {
    const first = this.south?.find?.(); if (first) return first;
    const G = this.G, P = G.player, h = P.heading, fx = Math.sin(h), fz = Math.cos(h), T = G.track; let best = null, bd = 1e9;
    const look = (kind, o, range, wide = 0.84) => {
      const t = { kind, o }; if (!this.at(t, _q)) return; const dx = _q.x - P.x, dz = _q.z - P.z, d = Math.hypot(dx, dz, _q.y - P.y); if (d > range || d < 4 || (dx * fx + dz * fz) / Math.max(0.01, Math.hypot(dx, dz)) < wide) return;
      const s = this.lock?.o === o ? d - 3 : d; if (s < bd) { bd = s; best = t; t.d = d; }
    };
    for (const a of G.foes) { const ds = a.s - P.info.s; if (ds < 3 || ds > this.w.range + 14 || this.south?.skip?.(a)) continue; // ahead by road, so never through the inside of a hairpin
      let hill = false; for (const u of [0.3, 0.5, 0.7]) if (T.heightAt(P.info.s + ds * u) > P.y + 0.9 + (a.y - P.y) * u + 0.6) hill = true; if (!hill) look('rider', a, this.w.range); }
    const safe = (v, blast) => { const p = v.mesh.position; return v.hp > this.w.machine * G.breachMul || Math.hypot(p.x - P.x, p.z - P.z) > blast; }; // it will not set off something you are about to ride past
    for (const v of G.tankers.list) if (!v.dead && safe(v, 11 * v.kind.blast + 6)) look('tanker', v, this.w.range);
    for (const v of [...G.gunships.list, ...G.birds.list, ...G.hunters.list]) if (!v.dead && !v.falling && v.mode !== 'wait') look('gunship', v, this.w.range + 25, 0.8);
    for (const v of G.launchers.list) if (!v.dead && safe(v, 16)) look('launcher', v, this.w.range + 25, 0.8);
    for (const v of G.drones.list) if (!v.dead) look('drone', v, this.w.range, 0.8);
    return best;
  }

  // ---- every frame ------------------------------------------------------------
  update(dt, racing) {
    const G = this.G, live = racing && !G.player.crashed && !G.playerDowned; this.now += dt; if (dt <= 0) return; if (!this.voice && G.audio?.ready) this.voice = G.audio.bikeGunOn?.(this.id) || true;
    if (live) this.charge = Math.min(1, this.charge + dt / this.cd);
    this.seek = (this.seek || 0) - dt; if (!live) this.lock = null; else if (this.seek <= 0 || (this.lock && !this.at(this.lock, _q))) { this.seek = 0.1; this.lock = this.find(); }
    // turn the head; the mount leans with the bike, so aim in its own space
    const g = this.rig; let on = false, wy = 0, wp = 0; g.root.updateWorldMatrix(true, false);
    if (this.lock && this.at(this.lock, _m)) { _a.copy(_m); g.root.worldToLocal(_a); const W = this.south?.wide; wy = clamp(Math.atan2(_a.x, _a.z), W ? -1.5 : -0.8, W ? 1.5 : 0.8); wp = clamp(-Math.atan2(_a.y, Math.hypot(_a.x, _a.z)), W ? -1.3 : -0.95, 0.4); on = true; }
    const q = 1 - Math.exp(-(this.lock?.fly ? 20 : 9) * dt); this.yaw += (wy - this.yaw) * q; this.pitch += (wp - this.pitch) * q; this.kick *= Math.exp(-dt * 11);
    g.head.rotation.set(this.pitch - this.kick * 0.22, this.yaw, 0); g.head.position.z = -this.kick * 0.045; on = on && Math.abs(wy - this.yaw) + Math.abs(wp - this.pitch) < 0.1;
    if (live && on && !this.south?.busy && (this.south?.ready ? this.south.ready(this.lock) && (this.lock.fly || this.charge >= 1) : this.charge >= 1)) this.fire(this.lock);
    // light gathers at the muzzle over the last of the wait
    g.muzzle.updateWorldMatrix(true, false); g.muzzle.getWorldPosition(_m); const w = live ? clamp((this.charge - 0.6) / 0.4, 0, 1) : 0; if (!this.south?.quiet) this.spark.show(_m, 0.05 + 0.1 * w * w + this.kick * 0.3, w * w * (0.62 + 0.12 * Math.sin(this.now * 40)) + this.kick, this.now, 0.3);
    if (this.south) this.south.update(dt); else { this._bolts(dt); this._beam(dt); }
    for (const o of this.orbs) if (o.t > 0) { o.t -= dt; const u = 1 - o.t / o.T; o.show(o.mesh.position, o.r * (0.35 + 0.65 * Math.pow(u, 0.4)), Math.pow(1 - u, 1.7) * 1.5, this.now, 0.9); if (o.t <= 0) o.mesh.visible = false; }
    this._bits(dt); this._mark(live); this._hud();
  }

  // ---- fire --------------------------------------------------------------------
  fire(t) {
    const G = this.G; this.charge = 0; this.kick = 1; this.shots++; this.rig.muzzle.getWorldPosition(_m); G.audio.bikeGun(this.id);
    this.at(t, _q); _d.subVectors(_q, _m).normalize(); const v = G.player.speed, h = G.player.heading; if (!this.south?.quiet) this._throw(_m, _d, 9, 7, 0.4, Math.sin(h) * v, Math.cos(h) * v);
    if (this.south) { this.south.fire(t); return; }
    if (this.id === 'laser') { this.beam = { t: 0.46, T: 0.46, target: t, end: _q.clone(), tick: 0 }; this.strike(t, _q.clone()); return; }
    if (this.id === 'shock') {
      const links = [{ from: null, to: t, end: _q.clone() }]; let last = t; // on to whoever rides beside them
      const near = t.kind === 'rider' ? G.foes.filter((a) => a !== t.o && !a.eliminated && a.finishTime == null) : [];
      for (let i = 0; i < 2 && near.length; i++) { this.at(last, _a); let b = null, bd = 15; for (const a of near) { const p = a.pose(), d = Math.hypot(p.x - _a.x, p.z - _a.z); if (d < bd) { bd = d; b = a; } } if (!b) break; near.splice(near.indexOf(b), 1); const n = { kind: 'rider', o: b }; links.push({ from: last, to: n, end: this.at(n, new THREE.Vector3()) }); last = n; }
      this.beam = { t: 0.42, T: 0.42, links, tick: 0 }; links.forEach((l, i) => this.strike(l.to, l.end.clone(), i ? 0.6 : 1)); return;
    }
    const L = this.L, b = { t: 0, target: t, p: _m.clone(), v: _d.clone().multiplyScalar(L.v), trail: [], rib: this.ribbons.find((r) => !r.busy), spin: Math.random() * 6, bx: Math.sin(h) * v * L.carry, bz: Math.cos(h) * v * L.carry }; const out = L.v * L.fan[0] * (0.8 + 0.4 * Math.random()); b.v.x += Math.cos(h) * out; b.v.z -= Math.sin(h) * out; b.v.y += L.v * L.fan[1]; // swings wide on the gun's side, then comes in: straight ahead your own rider would hide it
    b.v.x += Math.sin(h) * v; b.v.z += Math.cos(h) * v;
    if (b.rib) { b.rib.busy = true; b.rib.dress(L, L.trail[3], this.id === 'plasma' ? 2.6 : 5, this.id === 'ice' ? 0.35 : 0.8, this.k); }
    if (this.shardGeo) { b.mesh = new THREE.Mesh(this.shardGeo, this.shardMat); G.scene.add(b.mesh); }
    b.orb = this.orbs.find((o) => o.t <= 0 && !o.held); if (b.orb) b.orb.held = true; this.bolts.push(b);
  }

  _bolts(dt) {
    const G = this.G, L = this.L;
    for (const b of this.bolts) {
      b.t += dt; if (!b.done) {
        const alive = b.target && this.at(b.target, _q); if (!alive) b.target = null;
        if (alive) { // it leads by the other bike's own movement, so it always gets there
          if (!b.last) b.last = _q.clone(); const tv = _a.subVectors(_q, b.last).divideScalar(Math.max(dt, 1e-3)); if (tv.lengthSq() > 14400) tv.set(0, 0, 0); (b.tv ||= tv.clone()).lerp(tv, 0.3); b.last.copy(_q);
          _d.subVectors(_q, b.p); const far = _d.length(); _d.normalize().multiplyScalar(L.v * (0.85 + b.t * 0.7)).add(b.tv); b.v.lerp(_d, 1 - Math.exp(-(L.turn + b.t * 9) * dt));
          const step = _b.copy(b.v).sub(b.tv).multiplyScalar(dt), reach = step.length() + 0.75; if (far < reach) { b.p.copy(_q); this.strike(b.target, _q.clone()); b.done = true; }
        }
        if (!b.done) { b.p.addScaledVector(b.v, dt); if (b.t > 4 || (!alive && b.t > 0.4 && (b.lost = (b.lost || 0) + dt) > 0.7)) { this.splash(b.p, 0.5); b.done = true; } }
        b.trail.push({ x: b.p.x, y: b.p.y, z: b.p.z, t: this.now, r: Math.random(), n: (b.run = (b.run || 0) + b.v.length() * dt) }); if (b.trail.length > N) b.trail.shift();
        if (Math.random() < dt * (this.id === 'plasma' ? 45 : 34)) this._throw(b.p, _d.set(rnd(1), rnd(1), rnd(1)), 1, 1.6, 0.5, b.v.x * 0.55, b.v.z * 0.55);
      }
      const [life, w0, w1] = L.trail; while (b.trail.length && this.now - b.trail[0].t > life) b.trail.shift();
      for (const p of b.trail) { p.x += b.bx * dt; p.z += b.bz * dt; } // it keeps most of the bike's own speed: the trail hangs ahead of you, never across the road you are reading
      if (b.rib) b.rib.draw(b.trail.map((p, i) => { const a = (this.now - p.t) / life, tip = b.done ? 1 : Math.min(1, (b.trail.length - 1 - i) / 2 + 0.4); return [p.x + (p.r - 0.5) * a * 0.12, p.y - L.drop * a * a * life * life * 0.5, p.z, (w0 + (w1 - w0) * Math.sqrt(a)) * tip, Math.pow(1 - a, this.id === 'ice' ? 1.2 : 1.7) * (this.id === 'ice' ? 0.62 : 1), p.n]; }), G.camera.position, this.now);
      if (b.orb && !b.done) b.orb.show(b.p, L.orb * (1 + 0.07 * Math.sin(b.t * 31)), this.id === 'ice' ? 0.42 : 1, this.now + b.spin, this.id === 'acid' ? 0.15 : 0.35);
      if (b.mesh) { b.mesh.visible = !b.done; b.mesh.position.copy(b.p); b.mesh.lookAt(_a.copy(b.p).add(b.v)); b.mesh.rotateZ(b.t * 9 + b.spin); }
      if (b.done && b.orb) { b.orb.held = false; b.orb.mesh.visible = false; b.orb = null; }
    }
    this.bolts = this.bolts.filter((b) => { if (!b.done || b.trail.length > 1) return true; b.rib?.free(); b.mesh?.removeFromParent(); return false; });
  }

  _beam(dt) {
    const B = this.beam; if (!B) return; B.t -= dt; const cam = this.G.camera.position; if (B.t <= 0) { this.beam = null; for (const r of this.ribbons) r.free(); return; }
    const u = B.t / B.T; this.rig.muzzle.getWorldPosition(_m); const line = (r, a, b, w, k, near = 1) => { const p = []; for (let i = 0; i < 12; i++) { const f = i / 11; const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, z = a.z + (b.z - a.z) * f; p.push([x, y, z, w * (1 + 0.075 * Math.hypot(x - cam.x, y - cam.y, z - cam.z)), k * (near + (1 - near) * Math.min(1, f * 1.6))]); } r.draw(p, cam, this.now * 9); };
    if (this.id === 'laser') {
      const at = this.at(B.target, _q); if (at) B.end.copy(at); const f = Math.min(1, u * 1.6) * (0.86 + 0.14 * Math.sin(this.now * 90)); const [c, h] = this.ribbons; c.dress(this.L, 0, 4, 1.1, this.k); h.dress(this.L, 0.6, 9, 0, this.k * 0.32); h.haze(true);
      line(c, _m, B.end, 0.04 + 0.02 * u, f); line(h, _m, B.end, 0.17, f, 0.3); if (Math.random() < dt * 60) { this._throw(B.end, _d.subVectors(_m, B.end).normalize(), 2, 6, 0.9); } return;
    }
    B.tick -= dt; if (B.tick <= 0) { B.tick = 0.034; B.seed = Array.from({ length: 96 }, () => rnd(1)); }
    { const g = this.ribbons[7], e = B.links[0].end; g.dress(this.L, 0.6, 9, 0, this.k * 0.3); g.haze(true); const p = []; for (let i = 0; i < 12; i++) { const f = i / 11, x = _m.x + (e.x - _m.x) * f, y = _m.y + (e.y - _m.y) * f, z = _m.z + (e.z - _m.z) * f; p.push([x, y, z, 0.24 * (1 + 0.07 * Math.hypot(x - cam.x, y - cam.y, z - cam.z)), u * (0.3 + 0.7 * Math.min(1, f * 1.6))]); } g.draw(p, cam, this.now * 9); }
    let from = _m.clone(), ri = 0; B.links.forEach((l, n) => { const at = this.at(l.to, _q); if (at) l.end.copy(at); const strands = n ? 1 : 3; for (let s = 0; s < strands && ri < 7; s++) this._bolt(this.ribbons[ri++], from, l.end, B.seed, n * 17 + s * 29, s, u, cam); from = l.end.clone(); });
  }
  _bolt(r, a, b, seed, o, s, u, cam) { // jagged at three sizes, pinned at both ends
    const d = a.distanceTo(b), n = clamp(Math.round(d * 0.9), 9, 30), amp = Math.min(1.5, d * 0.045) * (s ? 1.25 : 1), p = [], S = (i) => seed[((Math.floor(i) + o) % 96 + 96) % 96], at = (x) => { const f = x - Math.floor(x); return S(x) * (1 - f) + S(x + 1) * f; };
    _a.subVectors(b, a).normalize(); _b.set(-_a.z, 0, _a.x); const stop = s ? 0.45 + 0.2 * s : 1; r.dress(this.L, 0, s ? 5 : 3.4, s ? 0.5 : 1, this.k * (s ? 0.55 : 1));
    for (let i = 0; i < n; i++) { const f = (i / (n - 1)) * stop, k = Math.min(1, f * 7, s ? 1 : (1 - f) * 7), x = (at(f * 5) + at(f * 13 + 31) * 0.45 + S(i + 50) * 0.22) * amp * k, y = (at(f * 6 + 40) * 0.6 + at(f * 14 + 11) * 0.3 + S(i + 70) * 0.18) * amp * k; const X = a.x + (b.x - a.x) * f + _b.x * x, Y = a.y + (b.y - a.y) * f + y, Z = a.z + (b.z - a.z) * f + _b.z * x, far = 1 + 0.06 * Math.hypot(X - cam.x, Y - cam.y, Z - cam.z); p.push([X, Y, Z, (s ? 0.04 * (1 - (i / n) * 0.7) : 0.09) * far, Math.min(1, u * 1.8) * (0.7 + 0.3 * Math.abs(S(i))) * (s ? 1 - i / n : 1)]); }
    r.draw(p, cam, this.now);
  }

  // ---- landing --------------------------------------------------------------------
  strike(t, p, k = 1) {
    const G = this.G, W = this.w, d = Math.hypot(p.x - G.player.x, p.z - G.player.z); this.splash(p, this.id === 'plasma' ? 1.25 : k); if (k === 1) G.audio.bikeGun(this.id, true, clamp(1.15 - d / 90, 0.2, 1));
    if (t.kind !== 'rider') { G.hitMachine(t.kind, t.o, W.machine, p, false); return; }
    this._rider(t.o, W.dmg * k, W.stun * k, p);
    if (this.id === 'plasma') for (const a of G.foes) { if (a === t.o || a.eliminated) continue; const q = a.pose(); if (Math.hypot(q.x - p.x, q.z - p.z) < 5) this._rider(a, W.dmg * 0.4, 0, p); }
  }
  // o: what it costs them in pace, and whether this one is worth counting and hearing
  _rider(a, dmg, stun, p, o = null) {
    const G = this.G; G.harm.mark({ x: G.player.x, y: G.player.y + 1, z: G.player.z }, null, { laser: 'incendiary', plasma: 'incendiary', ice: 'cryo', acid: 'corrosive' }[this.id]); const r = G.aiHit(a, dmg, stun, this.id === 'acid' ? 'corrosive' : 'kinetic'), flesh = r !== 'armor';
    a.hitReactT = Math.max(a.hitReactT || 0, flesh ? 0.7 : 0.35); a.speed *= flesh ? o?.flesh ?? 0.86 : o?.plate ?? (this.id === 'ice' ? 0.93 : 0.97);
    if (o?.quiet) { if (flesh && o.count) G.statHits++; } else if (flesh) { G.statHits++; G.audio.hitRider(p); if (this.id === 'laser') { a.burnT = Math.max(a.burnT || 0, 1.4); a.burnDps = 8; } if (this.id === 'ice') a.slowT = Math.max(a.slowT || 0, 1.5); } else G.audio.hitBike(p); // on plate it pays nothing: only the gun in your hand does
    return flesh;
  }
  splash(p, k = 1) {
    const o = this.orbs.find((x) => x.t <= 0 && !x.held); if (o) { o.mesh.position.copy(p); o.T = o.t = this.id === 'plasma' ? 0.42 : 0.26; o.r = (this.id === 'plasma' ? 1.9 : 0.85) * k; }
    this._throw(p, _d.set(0, 0.7, 0), Math.round((this.id === 'plasma' ? 40 : 24) * Math.min(1, k)), this.id === 'plasma' ? 11 : 7, 1.1); if (this.id === 'plasma') this.G.fx.rippleAt?.(p, this.G.camera, 0.35);
  }

  // ---- bits: ice chips, acid drops, sparks of the right colour ----------------------
  _throw(p, dir, n, speed, spread, vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const b = this.bit[this.bitN]; this.bitN = (this.bitN + 1) % this.bit.length; const s = speed * (0.35 + Math.random()); b.t = b.T = 0.2 + Math.random() * (this.id === 'acid' || this.id === 'ice' ? 0.5 : 0.32); b.x = p.x; b.y = p.y; b.z = p.z; b.vx = (dir.x + rnd(spread)) * s + vx; b.vy = (dir.y + rnd(spread)) * s; b.vz = (dir.z + rnd(spread)) * s + vz; } }
  _bits(dt) {
    const heavy = this.L.heavy ?? { ice: 15, acid: 21, laser: 14, shock: 4, plasma: 3 }[this.id], drag = Math.pow(0.3, dt), G = this.L.glow, C = this.L.core, wide = this.L.wide ?? ({ ice: 0.035, acid: 0.05, plasma: 0.04 }[this.id] || 0.024), long = this.id === 'acid' ? 0.018 : 0.034;
    this.bit.forEach((b, i) => { if (b.t <= 0) return; b.t -= dt; if (b.t <= 0) { this.bits.hide(i); return; } b.vx *= drag; b.vy = b.vy * drag - heavy * dt; b.vz *= drag; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const u = b.t / b.T, h = u * u * this.k * 0.5, c = (j) => (G[j] * 0.8 + C[j] * u * 0.4) * (h + 0.12 * u); this.bits.set(i, b.x - b.vx * long, b.y - b.vy * long, b.z - b.vz * long, b.x, b.y, b.z, c(0), c(1), c(2), wide * (0.4 + 0.6 * u)); });
    this.bits.commit();
  }

  // ---- telling the rider ----------------------------------------------------------------
  _pin() { // four small corners round whoever is next: a hint, barely there
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 2.5; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = a ? 58 : 6, Y = b ? 58 : 6, sx = a ? -1 : 1, sy = b ? -1 : 1; x.beginPath(); x.moveTo(X + sx * 14, Y); x.lineTo(X, Y); x.lineTo(X, Y + sy * 14); x.stroke(); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(this.w.color).multiplyScalar(this.k), transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false })); s.renderOrder = 20; s.visible = false; this.G.scene.add(s); return s;
  }
  _mark(live) {
    const on = live && this.lock && this.charge > 0.55 && this.at(this.lock, _q); this.pin.visible = !!on; if (!on) return; this.pin.position.copy(_q); const big = this.lock.fly || this.lock.kind === 'rider' || this.lock.kind === 'drone' ? 1.25 : 3, d = Math.max(4, _q.distanceTo(this.G.camera.position)); // closes in as it charges
    this.pin.scale.setScalar(clamp((big / d) * 0.75, 0.024, 0.12) * (1.35 - 0.35 * clamp((this.charge - 0.55) / 0.45, 0, 1))); this.pin.material.opacity = 0.2 * clamp((this.charge - 0.55) / 0.25, 0, 1);
  }
  _hud() { this.G.hud.auto = { what: this.w.what.toUpperCase(), color: this.w.color, frac: this.charge }; }
}
