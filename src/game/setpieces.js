import * as THREE from 'three';
import { Kit, S, COL } from './kit.js';
import { grunge } from './materials.js';
import { vergeY } from './terrain.js';
import { DISASTERS } from './disasters.js';
import { poolFor, freshFirst, saw } from './events.js';

// ---------------------------------------------------------------------------
// Set pieces — two to four times a race something enormous blocks the road.
// Which ones can happen on a road, and how they are shared out: events.js.
// Ten more of them live in disasters.js; the four that began it are here:
//   stack      a factory chimney cracks at the foot and topples over the road
//   sphere     a gas sphere breaks off its legs and rolls straight across
//   plane      an airliner comes in over your head and slides down one side
//   station    a piece of an orbital station falls out of the sky, burning
// Rules: always announced, always timed to land in FRONT of the player, and
// always leaving a lane. `gap` is that lane; HUD, rivals, trucks and respawns
// all use it, so nobody is ever sent into the wreck.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), R = (a, b) => a + Math.random() * (b - a);
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const STEP = { stack: 'chimney', sphere: 'roller', plane: 'airliner', station: 'module' };
const MODEL_H = 38, BIG = 1.45, STACK_H = MODEL_H * BIG, BALL = 3.4; // the chimney is modelled at 38 m and built at 55

function builder(world, track) { // the world's kit, but grime sticks to the object as it moves
  const K = new Kit(world.bakery, track);
  K.mats = { kit: grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, amt: 0.95, dust: 0.35, bump: 0.02, local: true }) };
  return (fn) => { const g = new THREE.Group(); K.key = 0; fn(K); K.build(g, track.disposables); return g; };
}
// a swept, tapering wing out along +x (or -x)
const wing = (K, sg, len, root, tip, sweep, th, col) => {
  const e = 0.05, P = (x, y, z) => [x * sg, y, z], up = len * 0.07;
  const a = P(0, th / 2, root / 2), b = P(0, th / 2, -root / 2), c = P(len, up + e, -sweep - tip / 2), d = P(len, up + e, -sweep + tip / 2);
  const a2 = P(0, -th / 2, root / 2), b2 = P(0, -th / 2, -root / 2), c2 = P(len, up - e, -sweep - tip / 2), d2 = P(len, up - e, -sweep + tip / 2);
  for (const [p, q, r, s] of [[a, d, c, b], [a2, b2, c2, d2], [a, a2, d2, d], [b, c, c2, b2], [d, d2, c2, c]]) K.quad('kit', p, q, r, s, col, S.paint);
};

// Burning fuel: low upright tongues, one draw call. They cover as well as glow,
// and leave the alpha channel alone (it is the motion-blur mask).
class Fires {
  constructor(root, max = 40) {
    this.max = max; this.t = 0; this.next = 0;
    const q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = (this.geo = new THREE.InstancedBufferGeometry()); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('aP', this.a); g.setAttribute('aQ', this.b); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uT: { value: 0 }, uK: { value: 1 } },
      vertexShader: `attribute vec4 aP; attribute vec3 aQ; varying vec2 vU; varying float vS, vA; uniform float uT;
        void main(){ vU=uv; vS=aQ.x; vA=smoothstep(0.0,0.7,uT-aQ.y); vec2 d=cameraPosition.xz-aP.xyz.xz; d/=max(length(d),0.01);
          vec3 p=aP.xyz+vec3(d.y,0.0,-d.x)*position.x*aP.w*aQ.z; p.y+=position.y*aP.w*(0.35+0.65*vA); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      fragmentShader: `varying vec2 vU; varying float vS, vA; uniform float uT, uK;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float y=vU.y, T=uT*1.0; vec2 o=vec2(vS*17.0,vS*5.0); float w=n(vec2(vU.x*2.0,y*1.6-T*1.5)+o)-0.5; // the whole sheet sways
          float X=(vU.x-0.5)*2.0+w*0.9*y, e=1.0-X*X; vec2 q=vec2(X*2.6,y*1.7-T*2.1)+o; float f=n(q)*0.5+n(q*2.3+3.7)*0.3+n(q*5.1)*0.2;
          float tall=e*(0.35+0.75*n(vec2(X*3.1+vS*9.0,T*1.7))), d=(tall-y)*1.5+(f-0.5)*1.5; d*=smoothstep(0.0,0.35,e)*smoothstep(1.0,0.75,y); // several tongues of uneven height, torn apart at the top
          float a=smoothstep(0.05,0.5,d)*vA*uK; if(a<0.01) discard; float t=clamp(d*0.9,0.0,1.0);
          vec3 c=mix(vec3(0.30,0.03,0.004),vec3(0.95,0.20,0.022),smoothstep(0.05,0.45,t)); c=mix(c,vec3(1.7,0.62,0.11),smoothstep(0.5,1.0,t)); gl_FragColor=vec4(c*a,a*0.75); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; root.add(this.mesh);
  }
  add(x, y, z, size, wide = 0.8) { const i = this.next; this.next = (i + 1) % this.max; this.a.setXYZW(i, x, y, z, size); this.b.setXYZ(i, Math.random() * 10, this.t, wide); this.a.needsUpdate = this.b.needsUpdate = true; this.geo.instanceCount = Math.max(this.geo.instanceCount, i + 1); }
  clear() { this.geo.instanceCount = this.next = 0; }
}

export class SetPieces {
  constructor(game) {
    this.g = game; const t = (this.t = game.track), scene = game.scene, make = builder(game.world, t), r = seeded(4242);
    this.root = new THREE.Group(); scene.add(this.root);
    const add = (g) => { g.visible = false; this.root.add(g); return g; };

    this.pool = poolFor(t.def.id); const has = (k) => this.pool.includes(k); this.night = !!game.trackDef.night; this.make = make; this.parts = {}; this.groups = {};

    // --- chimney: a stump that stays, and a shaft in three lengths
    if (has('stack')) {
    const rad = (y) => 2.3 - (y / MODEL_H) * 0.95;
    this.stump = add(make((K) => { K.lathe('kit', [[3.3, -7], [3.3, 1.6], [2.5, 2.3], [2.4, 3.0]], 20, { col: COL.concD, inner: true, bite: (a, q, k, j) => j === 2 && Math.sin(k * 2.3) > 0.1 }); for (let i = 0; i < 16; i++) K.rock(0.4 + r() * 0.9, r, { x: (r() - 0.5) * 9, y: 0.1, z: (r() - 0.5) * 9, col: COL.concD }); }));
    this.shaft = add(new THREE.Group()); this.shaft.scale.setScalar(BIG); this.stump.scale.setScalar(BIG); this.lengths = [];
    const cuts = [0, 14, 27, MODEL_H];
    for (let n = 0; n < 3; n++) {
      const a = cuts[n], b = cuts[n + 1], g = make((K) => {
        const p = []; for (let i = 0; i <= 5; i++) { const y = a + ((b - a) * i) / 5; p.push([rad(y), y - a]); }
        const rag = (u, q, k, j) => (j === 4 && n < 2 && Math.sin(k * 1.7 + n) > 0.35) || (j === 0 && Math.sin(k * 2.1 + n * 2) > 0.45);
        K.lathe('kit', p, 22, { col: COL.concL, inner: true, bite: rag });
        for (let y = a + 3; y < b; y += 5.5) K.lathe('kit', [[rad(y) + 0.13, 0], [rad(y) + 0.13, 0.4]], 22, { y: y - a, col: COL.rust, surf: S.rust });
        if (n === 2) for (let i = 0; i < 3; i++) { const y = 28.4 + i * 3.4; K.lathe('kit', [[rad(y) + 0.05, 0], [rad(y + 1.7) + 0.05, 1.7]], 22, { y: y - a, col: COL.red, surf: S.paint, cap: false }); }
        for (let y = a + 0.5; y < b - 0.5; y += 1) K.box('kit', 0.7, 0.05, 0.06, { y: y - a, z: -rad(y) - 0.32, col: COL.rust, surf: S.rust, ao: 1 });
        for (let i = 0; i < 9; i++) { const q = r() * 6.28, y = i % 2 ? 0.2 : b - a - 0.2; K.beam([Math.cos(q) * rad(a), y, Math.sin(q) * rad(a)], [Math.cos(q) * rad(a) * 1.1, y + (i % 2 ? -1.1 : 1), Math.sin(q) * rad(a) * 1.1], 0.05, { col: COL.rebar, surf: S.rust }); }
      }); g.position.y = a; this.shaft.add(g); this.lengths.push(g);
    }

    }

    // --- gas sphere, painted so the eye can read it rolling
    if (has('sphere')) {
    this.ball = add(make((K) => {
      const p = []; for (let i = 0; i <= 18; i++) { const a = -Math.PI / 2 + (i / 18) * Math.PI; p.push([Math.max(0.02, Math.cos(a) * BALL), Math.sin(a) * BALL]); }
      K.lathe('kit', p, 32, { col: COL.cream, surf: S.rust, cap: false });
      for (const y of [-1.7, 0, 1.7]) { const q = Math.sqrt(BALL * BALL - y * y) + 0.05; K.lathe('kit', [[q, -0.22], [q, 0.22]], 32, { y, col: y ? COL.steel : COL.red, surf: y ? S.rust : S.paint, cap: false }); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, c = Math.cos(a), s = Math.sin(a); K.beam([c * BALL, 0, s * BALL], [c * (BALL + 0.35), -0.8 - r() * 0.7, s * (BALL + 0.35)], 0.42, { round: 6, col: COL.steel, surf: S.rust }); }
      K.lathe('kit', [[0.8, BALL - 0.2], [0.8, BALL + 0.25], [0.1, BALL + 0.3]], 14, { col: COL.rust, surf: S.rust });
    }));
    this.legs = add(make((K) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, c = Math.cos(a) * BALL, s = Math.sin(a) * BALL; K.beam([c, -3, s], [c * 1.04, 1.1 + r() * 2, s * 1.04], 0.42, { round: 6, surf: S.rust }); } K.box('kit', 9.5, 3.5, 9.5, { y: -3.3, col: COL.concD }); }));

    }

    // --- airliner: nose along +z; each wing is its own part, one tears off
    if (has('plane')) {
    this.jet = add(make((K) => {
      const c = COL.white; K.lathe('kit', [[0.3, -21], [1.1, -16], [2, -9], [2, 12], [1.75, 15.5], [1.1, 18], [0.05, 19]], 24, { rx: Math.PI / 2, col: c, surf: S.paint, cap: false });
      K.lathe('kit', [[2.02, -7.5], [2.02, 11.5]], 24, { rx: Math.PI / 2, col: COL.red, surf: S.paint, cap: false, bite: (a) => Math.abs(a - 0.02) > 0.022 && Math.abs(a - 0.48) > 0.022 });
      for (let z = -7; z < 13; z += 0.95) for (const s of [-1, 1]) K.box('kit', 0.05, 0.42, 0.3, { x: s * 1.96, y: 0.35, z, col: COL.black, surf: S.glass, ao: 1 });
      for (const s of [-1, 1]) K.box('kit', 0.5, 0.55, 1.1, { x: s * 0.75, y: 0.75, z: 16.2, ry: s * 0.6, rx: -0.5, col: COL.black, surf: S.glass, ao: 1 });
      K.at(0, 1.4, -17, 0, () => wing(K, 1, 6.6, 5, 2.4, 3.4, 0.4, COL.red), 0, Math.PI / 2);
      for (const s of [-1, 1]) K.at(0, 0.5, -17.6, 0, () => wing(K, s, 6, 3, 1.4, 2, 0.28, c));
    }));
    this.wings = [1, -1].map((s) => { const g = make((K) => { wing(K, s, 15, 6.5, 2, 6, 0.7, COL.white); K.lathe('kit', [[0.75, -2], [1.05, -1], [1.05, 0.9], [0.85, 1.6]], 18, { x: s * 5.6, y: -1.05, z: 1.2, rx: Math.PI / 2, col: COL.steel, surf: S.paint, inner: true }); K.box('kit', 0.25, 0.8, 2.4, { x: s * 5.6, y: -0.35, z: 0.2, col: COL.white, surf: S.paint }); }); g.position.set(s * 1.7, -0.9, 0.5); this.jet.add(g); return g; });

    }

    // --- station module: hull, truss, shredded solar arrays
    if (has('station')) {
    this.hulk = add(make((K) => {
      K.lathe('kit', [[0.6, -4.4], [1.9, -3.4], [2.1, -3], [2.1, 2.6], [1.5, 3.4], [1.5, 4.6]], 22, { rx: Math.PI / 2, col: COL.white, surf: S.steel, inner: true, bite: (a, q, k, j) => j > 2 && Math.sin(k * 1.9) > 0.2 });
      for (const z of [-2.9, -0.6, 1.8]) K.lathe('kit', [[2.2, 0], [2.2, 0.28]], 22, { z, rx: Math.PI / 2, col: COL.dark, surf: S.steel });
      for (let i = 0; i < 6; i++) { const x = -4 - i * 0.9; K.beam([x, 0.5, 0.4], [x - 0.9, 0.5, 0.4], 0.12); K.beam([x, 0.5, -0.4], [x - 0.9, 0.5, -0.4], 0.12); K.beam([x, 0.5, -0.4], [x - 0.9, 0.5, 0.4], 0.07); } K.beam([-2, 0.3, 0], [-4, 0.5, 0], 0.4);
      K.box('kit', 3.6, 0.08, 2, { x: -5.6, y: 1.2, z: 1.7, rx: 0.5, rz: 0.2, col: [0.03, 0.05, 0.13], surf: S.glass }); K.box('kit', 2.2, 0.08, 1.8, { x: -5.2, y: 0.9, z: -1.8, rx: -0.8, rz: -0.3, col: [0.03, 0.05, 0.13], surf: S.glass });
      K.lathe('kit', [[0.08, 0], [1.3, 0.55]], 16, { x: 0.6, y: 2.2, z: -1, rx: 0.5, col: COL.white, surf: S.paint, inner: true });
    }));
    }
    this.fires = new Fires(this.root); t.disposables.push(this.fires.geo, this.fires.mat);
    for (const [k, list] of [['stack', [this.stump, this.shaft]], ['sphere', [this.ball, this.legs]], ['plane', [this.jet]], ['station', [this.hulk]]]) if (has(k)) this.parts[k] = list;
    this.acts = Object.fromEntries(Object.entries(DISASTERS).map(([k, D]) => [k, Object.create(D)])); // of this race and no other: what they remember went on holding every race before it
    for (const k of this.pool) if (this.acts[k]) { const q = (this.groups[k] = new THREE.Group()); this.root.add(q); this.parts[k] = this.acts[k].build(this, make, r); q.add(...this.parts[k]); }
    this.list = []; this._v = new THREE.Vector3(); this.mown = [];
    for (const k in this.parts) for (const o of this.parts[k]) o.visible = true;
    game.renderer.compile(this.root, game.camera, scene); // no hitch when the sky falls in
    this.reset();
  }

  at(s, lat) { const m = this.t.interpAt(s), x = m.x + m.nx * lat, z = m.z + m.nz * lat; return { x, z, m, y: Math.abs(lat) <= this.t.wallDist - 0.7 ? vergeY(this.t, s, lat) : this.g.world.land.height(x, z) }; }

  // ---- choosing where ------------------------------------------------------
  // straight enough to see it coming, no bridge or tunnel, no second road, and
  // no building standing where the thing has to stand or fall
  site(kind, a, b) {
    const t = this.t, n = Math.max(1, Math.round((b - a) * t.length / 9)), from = Math.floor(Math.random() * n), hop = [7, 11, 13, 17].find((q) => n % q) || 1;
    for (let i = 0; i < n; i++) { // every place in the stretch, in a scattered order
      const s = a * t.length + ((from + i * hop) % n + Math.random()) * 9, side = Math.random() < 0.5 ? 1 : -1;
      if (!this.open(kind, s)) continue; for (const sg of [side, -side]) if (this.room(kind, s, sg)) return { s, side: sg };
    }
    return null;
  }
  open(kind, s) {
    const t = this.t, len = kind === 'plane' ? 120 : 20; if (s < 380 || s > t.length - 330 || this.list.some((p) => Math.abs(p.s - s) < 420)) return false;
    for (const j of t.def.jumps || []) { const d = s - j.sFrac * t.length; if (d > -50 && d < 150) return false; } // nobody should land in it
    for (let d = -170; d <= len + 30; d += 10) { if (d > -60 && (t.isInTunnel(s + d) || t.isOnBridge(s + d))) return false; if (Math.abs(t.interpAt(s + d).curv) > (d > -70 ? 0.0045 : 0.009)) return false; }
    return true;
  }
  clear(x, z, pad) { for (const o of this.g.world.dress.solid0) if (Math.hypot(x - o[0], z - o[1]) < o[2] + pad) return false; return true; }
  room(kind, s, side) {
    const t = this.t, W = this.g.world, D = this.acts[kind], tall = kind === 'stack' ? STACK_H : D ? D.reach : 0, len = kind === 'plane' ? 120 : 20, wd = t.wallDist;
    if (kind === 'station' || (D && !D.reach)) return !D || D.fits(this, s, side);
    for (const sg of kind === 'sphere' ? [side, -side] : [side]) for (let l = wd + 2; l <= (kind === 'plane' ? wd + 9 : sg !== side ? wd + 11 : tall ? tall + 4 : wd + 24); l += 3) for (let d = 0; d <= len; d += 20) {
      const p = this.at(s + d, l * sg); if (W.land.query(p.x, p.z).d < l - 3 || Math.abs(p.y - p.m.y) > (tall ? 7 : 4) || !this.clear(p.x, p.z, 2.5)) return false;
    }
    return !D || D.fits(this, s, side);
  }
  near(p, d) { return Math.abs(p.s - this.g.player.info.s) < d; }
  // whose coming it is timed for: you, or with several people whoever set it off
  who(p) { return this.g.net?.like(p.by) || this.g.player; }

  reset() {
    this.wipe();
    // the grid counts as well: no place in the first stretch, and room to race between them
    const kinds = freshFirst(this.pool), q = Math.random(), want = q < 0.25 ? 2 : q < 0.72 ? 3 : 4;
    const slots = [[0.1, 0.27], [0.33, 0.49], [0.55, 0.71], [0.77, 0.93]].sort(() => Math.random() - 0.5);
    for (const [a, b] of slots) { if (this.list.length >= want) break; for (let i = 0; i < kinds.length; i++) if (this.add(kinds[i], this.site(kinds[i], a, b))) { kinds.splice(i, 1); break; } }
  }
  // the very same ones another computer has picked: [[kind, s, side], ...]
  lay(list) { this.wipe(); for (const [kind, s, side] of list) if (this.parts[kind]) this.add(kind, { s, side }); }

  wipe() {
    for (const k in this.parts) for (const o of this.parts[k]) o.visible = false;
    for (const v of this.g.tankers?.list || []) if (v.lane !== undefined) v.lateral = v.lane;
    for (const [m, i, e] of this.mown) { m.instanceMatrix.array.set(e, i); m.instanceMatrix.needsUpdate = true; }
    for (const k in this.groups) { this.groups[k].visible = false; this.acts[k].reset?.(this); } for (const p of this.list) p.voice?.stop?.();
    this.mown = []; this.list = []; this.fires.clear(); this.fires.mat.uniforms.uK.value = 1; this.g.boomFx.pyre = null;
  }

  add(kind, at) {
    if (!at) return false; const t = this.t, hw = t.halfWidth, sg = at.side, p = { kind, s: at.s, side: sg, state: 'wait', t: 0, solids: [], near: at.s - 4, far: at.s + 4 }, D = this.acts[kind];
    if (D) { for (const o of this.parts[kind]) o.visible = true; D.place(this, p, this.make); this.list.push(p); return true; }
    if (kind === 'stack') { // falls from `side` and stops just over the middle
      const base = this.at(p.s, sg * (STACK_H + hw * 0.1)), tip = this.at(p.s, sg * hw * 0.1); p.gap = -sg * hw * 0.56; p.py = base.y + 2.6 * BIG;
      const dx = tip.x - base.x, dz = tip.z - base.z; this.stump.position.set(base.x, base.y, base.z); this.shaft.position.set(base.x, p.py, base.z); this.shaft.rotation.set(0, Math.atan2(dx, dz), 0, 'YXZ');
      p.end = Math.PI / 2 + Math.asin(clamp((p.py - tip.y - 1.9) / STACK_H, -0.4, 0.4)); p.th = 0.02; p.w = 0; p.lead = this.fallTime(p.end, STACK_H) + 1.35; this.shaft.visible = this.stump.visible = true;
      this.lengths.forEach((g, i) => { g.rotation.set(0, 0, 0); g.position.set(0, [0, 14, 27][i], 0); });
    } else if (kind === 'sphere') { p.gap = sg * hw * 0.6; p.lat = sg * (t.wallDist + 17); p.v = 0; p.lead = 4.6; const b = this.at(p.s, p.lat); this.ball.position.set(b.x, b.y + BALL + 0.6, b.z); this.ball.quaternion.identity(); this.legs.position.set(b.x, b.y, b.z); this.ball.visible = this.legs.visible = true;
    } else if (kind === 'plane') { p.gap = -sg * hw * 0.5; p.lead = 4.4; p.d = -270; p.v = 100; p.near = p.s - 10; p.far = p.s + 130; for (const w of this.wings) w.visible = true;
    } else { p.gap = -sg * hw * 0.58; p.lead = 4.7; p.T = 2.7; }
    this.list.push(p); return true;
  }

  fallTime(end, H) { let th = 0.02, w = 0.14, t = 0; while (th < end && t < 12) { w += ((1.5 * 9.81 * 1.5) / H) * Math.sin(th) * 0.02; th += w * 0.02; t += 0.02; } return t; }

  // ---- what others need to know ---------------------------------------------
  // a rival's view: which lane to take, and to lift while not in it yet
  block(ai) {
    for (const p of this.list) {
      if (p.state === 'wait' || p.state === 'gone') continue; const ds = p.near - ai.s, D = this.acts[p.kind]; if (ds > 170 || ai.s > p.far + 3) continue;
      if (D?.tell) { const q = D.tell(this, p, ai, ds); if (q) { ai.passSide = 0; return q; } continue; }
      // spoken in the terms ai.js knows: a stopped truck, and the side to take
      const sg = (ai.passSide = Math.sign(p.gap)), clear = (ai.lateral - p.gap) * sg > -1.5; // out of its reach
      if (p.kind === 'sphere' || D?.cross) { // it is still moving: go behind it, or ahead of it if there is time
        const then = p.lat - p.side * p.v * clamp(ds / Math.max(ai.speed, 5), 0, 6), way = then * p.side > 0.5 ? -p.side : p.side, to = way * this.t.halfWidth * 0.62;
        ai.passSide = way; return { ds, v: 4, lat: Math.abs(ai.lateral - to) < 1.6 && Math.abs(then) > 3.5 ? to - way * 3.5 : ai.lateral };
      }
      return { ds, v: 4, lat: clear ? p.gap - sg * 4.1 : ai.lateral }; // whoever has come to a stop still rides round it, slowly
    }
    return null;
  }

  // the lane that is left at s, or null where nothing lies in the way
  lane(s) {
    const p = this.list.find((q) => q.state !== 'wait' && q.state !== 'gone' && Number.isFinite(q.gap) && !this.acts[q.kind]?.shut && s > q.near - 14 && s < q.far + 14);
    return p ? p.gap : null;
  }

  // ---- running them -----------------------------------------------------------
  update(dt, racing) {
    if (dt <= 0) return; const g = this.g, P = g.player; this.fires.t += dt; this.fires.mat.uniforms.uT.value = this.fires.t;
    for (const p of this.list) {
      const D = this.acts[p.kind], off = p.s - P.info.s; if (D) this.groups[p.kind].visible = off < 1100 && off > -400;
      if (p.state === 'wait') {
        const ds = off, N = g.net; if (ds < -5 && !N) { p.state = 'gone'; continue; } if (D?.idle && ds < 1100) D.idle(this, p, dt);
        // half a road is no place for a truck as well: send on, while still out of sight, any that would be there
        if (!p.cleared && (N ? N.boss && N.next(p.s) : ds) < 700) { p.cleared = true; for (const v of g.tankers.list) if (!v.dead && (N ? N.unseen(v.s) : v.s > P.info.s + 280) && v.s < p.far + 260) g.tankers.respawn(v, p.far); }
        if (racing && g.raceT > 0 && ds < p.lead * Math.max(P.speed, 17) && (!N || (N.riding() && ds > 0))) { if (N) N.setOff(p); this.start(p); }
        continue;
      }
      if (p.state === 'gone') continue;
      p.t += dt; p.solids.length = 0; if (D) { D.step(this, p, dt); if (p.state === 'gone') continue; } else this[STEP[p.kind]](p, dt);
      if (p.pyre) { const k = clamp(p.burn / 12, 0, 1), T = this.fires.t; this.fires.mat.uniforms.uK.value = k; g.boomFx.pyre.w = k * 3 * (0.8 + 0.16 * Math.sin(T * 11) + 0.12 * Math.sin(T * 17.3 + 1)); }
      if (p.burn > 0) { p.burn -= dt; const f = p.fire; if (Math.random() < dt * 12) g.smoke.spawn({ x: f.x + R(-1.5, 1.5), y: f.y + 1.5, z: f.z + R(-1.5, 1.5) }, 1); if (Math.random() < dt * 24) g.storm.ember(f.x + R(-2, 2), f.y + 1, f.z + R(-2, 2), R(-1.5, 1.5), R(2.5, 6), R(-1.5, 1.5), 1.1); }
      this.collide(p, dt);
    }
    // trucks take the open lane too
    for (const v of g.tankers.list) {
      v.lane ??= v.lateral; const p = this.list.find((q) => q.state !== 'wait' && q.state !== 'gone' && !this.acts[q.kind]?.shut && v.s > q.near - 110 && v.s < q.far + 12);
      const to = p ? p.gap : v.lane; v.lateral += clamp(to - v.lateral, -4.5 * dt, 4.5 * dt);
    }
  }

  start(p) {
    p.state = 'live'; const g = this.g, D = this.acts[p.kind]; saw(p.kind);
    if (D) { g.flash(`${D.say} — ${D.way || 'KEEP'}${D.shut ? '' : p.gap > 0 ? ' LEFT' : ' RIGHT'}`); g.hud.messageT = 3.4; D.start?.(this, p); return; }
    const name = { stack: 'CHIMNEY COMING DOWN', sphere: 'GAS SPHERE LOOSE', plane: 'AIRLINER GOING DOWN', station: 'STATION COMING DOWN' }[p.kind];
    g.flash(`${name} — KEEP ${p.gap > 0 ? 'LEFT' : 'RIGHT'}`); g.hud.messageT = 3.2;
    if (p.kind === 'stack') { const b = this.stump.position; p.w = 0.14; g.audio.omen(b, 'groan'); this.dust(b, 10, 1.6); g.smoke.haze({ x: b.x, y: b.y + 2, z: b.z }, 8, 2, 1.4); }
    else if (p.kind === 'sphere') { const b = this.ball.position; g.audio.omen(b, 'groan'); this.dust(b, 8, 1.4); g.sparks.burst(b, 40, 9); }
    else if (p.kind === 'plane') { this.jet.visible = true; g.audio.omen(g.player, 'jet'); }
    else { this.hulk.visible = true; const q = this.at(p.s, p.side * this.t.halfWidth * 0.52); p.to = new THREE.Vector3(q.x, q.y + 1.1, q.z); const m = q.m; p.from = new THREE.Vector3(q.x + m.tx * 250 + m.nx * p.side * 130, q.y + 290, q.z + m.tz * 250 + m.nz * p.side * 130); g.audio.omen(p.to, 'jet'); }
  }

  dust(at, n, sc) { const s = this.g.smoke; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = R(2, 8) * sc; s._emit(at.x + Math.cos(a) * sc, at.y + R(0, 1), at.z + Math.sin(a) * sc, Math.cos(a) * v, R(0.6, 3.2), Math.sin(a) * v, R(2, 3.8), R(3, 5.5) * sc, 1, 2); } }
  // whatever grows under it goes down with it (put back for the next race)
  mow(a, b, r) {
    const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, half = Math.sqrt(L) / 2, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    for (const m of this.g.world.flora.meshes) {
      const c = m.boundingSphere; if (c && Math.hypot(c.center.x - mx, c.center.z - mz) > c.radius + half + r) continue; const e = m.instanceMatrix.array; let hit = false;
      for (let i = 0; i < m.instanceMatrix.count * 16; i += 16) {
        const x = e[i + 12], z = e[i + 14], k = clamp(((x - a.x) * dx + (z - a.z) * dz) / L, 0, 1); if (Math.hypot(x - a.x - dx * k, z - a.z - dz * k) > r || Math.abs(e[i + 5]) < 0.05) continue;
        this.mown.push([m, i, e.slice(i, i + 16)]); e[i + 4] *= 0.04; e[i + 5] *= 0.04; e[i + 6] *= 0.04; hit = true;
      }
      if (hit) m.instanceMatrix.needsUpdate = true;
    }
  }
  quake(x, z, k) { const g = this.g, d = Math.hypot(g.player.x - x, g.player.z - z); g.shake = Math.max(g.shake, k * clamp(1.25 - d / 170, 0, 1)); }

  chimney(p, dt) {
    const g = this.g, sh = this.shaft;
    if (!p.down) {
      p.w += ((1.5 * 9.81 * 1.5) / STACK_H) * Math.sin(p.th) * dt; p.th += p.w * dt;
      if (Math.random() < dt * 14) this.dust({ x: sh.position.x, y: sh.position.y, z: sh.position.z }, 1, 0.9);
      if (p.th >= p.end) {
        p.th = p.end; p.down = 1e-4; this.lengths[1].rotation.set(0.02, 0, 0.07); this.lengths[2].rotation.set(-0.02, 0, -0.1); this.lengths[1].position.x = 0.35; this.lengths[2].position.x = -0.75; this.lengths[2].position.y = 27.7;
        const v = this._v;
        for (let i = 0; i <= 9; i++) { sh.rotation.x = p.th; sh.updateMatrixWorld(); v.set(0, 2 + i * 4, 0).applyMatrix4(sh.matrixWorld); this.dust({ x: v.x, y: v.y - 1.6, z: v.z }, 6, 1.5); if (i % 3 === 2) { g.wreckage.blast({ x: v.x, y: v.y - 0.8, z: v.z }, v.y - 1.4, 0.35); g.air.hit(v, 0.7); } }
        const m = this.at(p.s, 0); g.audio.explosion({ x: m.x, y: m.y, z: m.z }, 2, 'collapse'); this.quake(m.x, m.z, 1.1); this.mow(sh.position, v.set(0, MODEL_H, 0).applyMatrix4(sh.matrixWorld), 4.5); g.fx.rippleAt({ x: m.x, y: m.y + 1, z: m.z }, g.camera, 0.8);
      }
    } else p.down += dt;
    sh.rotation.x = p.th - (p.down ? 0.035 * Math.exp(-p.down * 5) * Math.abs(Math.sin(p.down * 11)) : 0); sh.updateMatrixWorld();
    const a = new THREE.Vector3(0, 0, 0).applyMatrix4(sh.matrixWorld), b = new THREE.Vector3(0, MODEL_H, 0).applyMatrix4(sh.matrixWorld); p.solids.push({ a, b, r: 2.1 });
  }

  roller(p, dt) {
    const g = this.g, t = this.t, dir = -p.side, stop = t.wallDist + 6; // rolls to a halt off the far shoulder
    if (p.rest) { if (p.lat * dir < t.halfWidth + 3) p.solids.push({ a: this.ball.position, b: this.ball.position, r: BALL }); return; }
    const left = stop - p.lat * dir; p.v = Math.min(p.v + 7 * dt, 11, Math.sqrt(Math.max(0, 2 * 6 * left)) + 0.15);
    const was = p.lat; p.lat += dir * p.v * dt; const q = this.at(p.s, p.lat), y = q.y + BALL * 0.98, b = this.ball;
    if (left < 0.1) { p.rest = true; p.near = 1e9; p.state = 'gone'; }
    p.vy = (p.vy ?? 0) - 14 * dt; let ny = b.position.y + p.vy * dt; if (ny <= y) { if (p.vy < -3) { this.dust({ x: q.x, y: q.y, z: q.z }, 7, 0.9); this.quake(q.x, q.z, 0.5); g.audio.explosion(q, 0.7, 'collapse'); } p.vy = p.vy < -3 ? -p.vy * 0.22 : 0; ny = y; }
    b.position.set(q.x, ny, q.z); const m = q.m; b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this._v.set(m.nz * dir, 0, -m.nx * dir), Math.abs(p.lat - was) / BALL));
    if (Math.random() < dt * 26) this.dust({ x: q.x, y: q.y, z: q.z }, 1, 0.65); this.quake(q.x, q.z, 0.14);
    if (Math.abs(p.lat) < t.halfWidth + 5) p.solids.push({ a: b.position.clone(), b: b.position.clone(), r: BALL - 0.2 });
    else if (p.lat * dir > 0) p.near = 1e9; // over the road: lane open again
  }

  airliner(p, dt) {
    const g = this.g, t = this.t, hw = t.halfWidth, o = this.jet, sg = p.side;
    if (p.d < 0) { p.d = Math.min(p.d + p.v * dt, 0); } else if (p.v > 0) { p.v = Math.max(0, p.v - 46 * dt); p.d += p.v * dt; }
    const u = clamp(-p.d / 270, 0, 1), sl = clamp(p.d / 105, 0, 1), k = sl * sl * (3 - 2 * sl), lat = sg * (hw + 0.9) * (0.6 + 0.4 * k), q = this.at(p.s + p.d, lat), base = t.heightAt(p.s + p.d);
    const y = base + 1.55 + 40 * Math.pow(u, 1.25);
    o.position.set(q.x, y, q.z); o.rotation.set(u > 0 ? 0.09 - u * 0.02 : 0.015, q.m.angle - sg * (0.03 + 0.19 * k), sg * (u > 0 ? -0.16 : -0.05) * (1 - k * 0.5), 'YXZ');
    o.updateMatrixWorld(); const v = this._v, W = (x, yy, z) => v.set(x, yy, z).applyMatrix4(o.matrixWorld);
    if (p.d < 0) { // an engine on fire all the way down
      for (let i = 0; i < 2; i++) { W(sg * 7.2, -1.8, -2 - i * 2); g.smoke._emit(v.x, v.y, v.z, R(-1, 1), R(0, 1), R(-1, 1), R(1, 1.8), R(1.6, 2.8)); g.storm.ember(v.x, v.y, v.z, R(-3, 3), R(-2, 3), R(-3, 3), 0.5); }
      if (!p.over && p.s + p.d > g.player.info.s - 20) { p.over = true; g.shake = Math.max(g.shake, 0.55); }
    } else {
      if (!p.down) {
        p.down = true; this.wings[sg > 0 ? 1 : 0].visible = false; W(0, -1, 4); const c = { x: v.x, y: base + 0.8, z: v.z }; W(-sg * 6, -1, 0); g.boom({ x: v.x, y: base + 0.8, z: v.z }, 1.3); this.dust(c, 14, 1.5); g.audio.explosion(c, 2, 'collapse'); g.audio.explosion(c, 1.4); this.quake(c.x, c.z, 1.1);
      }
      if ((p.mowT = (p.mowT || 0) - dt) < 0) { p.mowT = 0.12; const a = W(0, 0, -20).clone(); this.mow(a, W(0, 0, 19), 3.4); W(sg * 1.7, 0, 0); a.copy(v); this.mow(a, W(sg * 16, 0, -5), 4); }
      if (this.night && p.v > 6 && p.d - (p.lit ?? -9) > 7) { p.lit = p.d; W(R(-1.2, 1.2), 0, -13); this.fires.add(v.x, base - 0.05, v.z, R(1.2, 2.0), 1.7); } // spilt fuel marks the skid
      if (p.v > 3) { // steel on asphalt
        for (let i = 0; i < 5; i++) { W(R(-1.4, 1.4), -1.7, R(-12, 14)); g.sparks.spray({ x: v.x, y: base + 0.15, z: v.z }, { x: -q.m.tx * 0.6 + R(-0.4, 0.4), y: 0.35, z: -q.m.tz * 0.6 + R(-0.4, 0.4) }, 3, 14, 0.5); }
        W(0, -1.5, -14); if (Math.random() < dt * 40) this.dust({ x: v.x, y: base, z: v.z }, 2, 1); this.quake(o.position.x, o.position.z, 0.4);
      } else if (!p.fire) { W(sg * 5, 0, -1); p.fire = { x: v.x, y: v.y, z: v.z }; p.burn = 45;
        if (this.night) { // no daylight on it: the wreck lights itself
          p.burn = 90; for (let i = 0; i < 14; i++) { const z = -15 + i * 2.2 + R(-0.6, 0.6), low = i % 3 === 0; W(-sg * (low ? 2.2 : 1.3), low ? -1.6 : 1.1, z); this.fires.add(v.x, v.y, v.z, R(1.9, 3.3), 1.35); }
          W(sg * 5.6, -1.2, 0); for (let i = 0; i < 3; i++) this.fires.add(v.x + R(-1, 1), v.y, v.z + R(-1, 1), R(3, 4.2), 1.0);
          W(-sg * 6, 3.4, -5); g.boomFx.pyre = new THREE.Vector4(v.x, v.y, v.z, 0); p.pyre = true;
        } p.near = p.s + p.d - 21; p.far = p.s + p.d + 19; }
    }
    if (u < 0.2) p.solids.push({ a: W(0, 0, -15).clone(), b: W(0, 0, 16.5).clone(), r: 2.0 });
  }

  module(p, dt) {
    const g = this.g, o = this.hulk, k = Math.min(1, p.t / p.T);
    if (k < 1) {
      o.position.lerpVectors(p.from, p.to, k); o.rotation.set(p.t * 2.3, p.t * 1.7, p.t * 1.1);
      const c = o.position, d = this._v.copy(p.from).sub(p.to).multiplyScalar(1 / (p.T * 60)); // a solid rope of fire behind it
      for (let i = 0; i < 4; i++) { const f = i / 4; g.smoke._emit(c.x + d.x * f, c.y + d.y * f, c.z + d.z * f, R(-1.5, 1.5), R(-1, 1), R(-1.5, 1.5), R(1.6, 2.6), R(2.4, 4)); g.storm.ember(c.x + d.x * f, c.y + d.y * f, c.z + d.z * f, d.x * 8 + R(-6, 6), d.y * 8 + R(-6, 6), d.z * 8 + R(-6, 6), 0.9); }
      g.boomFx.glow.set(c.x, c.y, c.z, 2.4);
    } else if (!p.down) {
      p.down = true; o.position.copy(p.to); o.rotation.set(-0.32, this.t.interpAt(p.s).angle + p.side * 0.35 + (p.side > 0 ? Math.PI : 0), 0.22 /* truss points off the road */, 'YXZ'); const c = { x: p.to.x, y: p.to.y - 0.3, z: p.to.z };
      g.boom(c, 2); this.dust(c, 22, 1.8); g.audio.explosion(c, 2.2); g.audio.explosion(c, 1.6, 'collapse'); this.quake(c.x, c.z, 1.3); p.fire = c; p.burn = 45;
    }
    if (k > 0.93) p.solids.push({ a: o.position.clone(), b: o.position.clone(), r: 2.5 });
  }

  collide(p, dt) {
    const g = this.g, P = g.player, D = this.acts[p.kind], over = (x, y, z, pad) => p.solids.find(({ a, b, r }) => { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, k = L ? clamp(((x - a.x) * dx + (z - a.z) * dz) / L, 0, 1) : 0; return Math.hypot(x - a.x - dx * k, z - a.z - dz * k) < r + pad && Math.abs(y + 0.7 - (a.y + (b.y - a.y) * k)) < r + 0.9; }) || (D?.swallows?.(this, p, x, y, z) ? { hole: true } : null);
    if (P.crashed) p.hitP = 2.5; else {
      p.hitP = Math.max(0, (p.hitP || 0) - dt); const hit = over(P.x, P.y, P.z, 0.35);
      if (hit) {
        if (p.hitP > 0 || P.speed < 3) { P.placeAt(P.info.s - (D?.back || 0), p.gap); g.snapCamera(); }
        else { P.again = { lat: p.gap, back: D?.back || 0 }; P.toss = hit.toss || 0; if (hit.hole) P.speed = Math.min(P.speed * 0.4, 13); P.crash(); p.struck = (p.struck || 0) + 1; this.quake(P.x, P.z, 0.7); g.audio.hit(hit.hole ? 'fall' : 'wall', 1); }
      }
    }
    for (const ai of g.ais) { if (ai.eliminated || ai.s < p.near - 60 || ai.s > p.far + 60 || ai.stunTimer > 0) continue; const q = ai.pose(); if (over(q.x, q.y, q.z, 0.3)) { ai.stun(1.1); ai.speed *= 0.35; if (D && !D.shut) ai.hitV = Math.sign(p.gap - ai.lateral) * 5; } }
  }
  // how far the ground has dropped away here
  sag(x, z) { for (const p of this.list) if (p.state === 'live' && this.acts[p.kind]?.sag && this.near(p, 60)) return this.acts[p.kind].sag(this, p, x, z); return 0; }
}
