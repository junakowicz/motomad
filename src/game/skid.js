import * as THREE from 'three';
import { SmokePlumes } from './fx.js';
import { vergeY } from './terrain.js';
import { now as lvl } from './detail.js';
import { HARD } from './ground.js';

// ---------------------------------------------------------------------------
// What tyres do when they let go. One reading of slip per bike drives all of
// it: the rubber on the road, the smoke, a locked wheel, and (audio.js) the
// noise, so the eye and the ear always agree. Nothing here feeds back into the
// physics.
// ---------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// What a turning tyre lifts off the ground and lets go of again, puffs a second at full speed. Swept tar, steel and skin give nothing
const LIFTS = { sand: 26, dirt: 21, ash: 21, salt: 17, gravel: 14, litter: 9, grass: 9, mud: 5 };

const VERT = /* glsl */ `
  attribute vec4 aS; // across -1..1, metres along, strength, half width (minus: loose ground)
  varying vec4 vS; varying vec3 vW; varying float vD;
  void main(){ vS=aS; vW=position; vec4 mv=modelViewMatrix*vec4(position,1.0); vD=-mv.z; gl_Position=projectionMatrix*mv; }`;
// The result MULTIPLIES the road: rubber darkens tarmac in sun, shade, tunnel
// and at night alike, and the stones still show through it.
const FRAG = /* glsl */ `
  precision highp float;
  uniform float uWet; uniform vec2 uFog; varying vec4 vS; varying vec3 vW; varying float vD;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){
    float x=vS.x,a=vS.y,k=vS.z,far=smoothstep(8.,40.,vD);
    float rag=n(vec2(a*7.,sign(x)*3.+vS.w*40.))*.6+n(vec2(a*31.,sign(x)*9.))*.4;
    float body=smoothstep(1.,.72,abs(x)+(rag-.5)*.2);
    float fog=1.-smoothstep(uFog.x,uFog.y,vD); vec3 c;
    if(vS.w<0.){ // a furrow: turned earth, a crumbled lip, the bite of the knobs
      float lug=smoothstep(.3,.7,abs(fract(a*7.5+abs(x)*.35)-.5)*2.), clod=n(vW.xz*34.);
      k=k*(1.6-.6*k); float cut=smoothstep(.8,.45,abs(x)+(rag-.5)*.3), lip=smoothstep(.5,.78,abs(x))*body;
      c=vec3(1.)-vec3(.68,.7,.72)*cut*(.6+.4*mix(lug,.6,far))*(.7+.6*mix(clod,.5,far))*k+vec3(.24,.21,.17)*lip*k*(.4+clod);
    } else {
      float streak=n(vec2(x*7.+vS.w*90.,a*.55))*.6+n(vec2(x*19.,a*1.7))*.4;    // the rubber drags out in lines
      float stone=mix(n(vW.xz*95.)*.6+n(vW.xz*41.)*.4,.5,far);                  // and only takes on the tops of the stones
      float d=body*(.5+.75*streak)*(.62+.38*x*x+.25*k);
      d*=smoothstep(1.02-1.25*k,1.5-1.1*k,stone+.42*streak+.34);
      d=clamp(d*(.35+.85*k),0.,.93)*(1.-.62*uWet);
      c=mix(vec3(1.),vec3(.13,.125,.12),d);
    }
    gl_FragColor=vec4(mix(vec3(1.),c,fog),1.);
  }`;

const STEP = 0.3; // metres between cross-sections, crawling; longer at speed

class Marks {
  constructor(scene, { wet, max }) {
    this.max = max; this.n = 0; this.top = 0;
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(max * 6);
    for (let i = 0; i < max; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
    this.P = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage); this.S = new THREE.BufferAttribute(new Float32Array(max * 16), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.P); g.setAttribute('aS', this.S); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { uWet: { value: wet }, uFog: { value: new THREE.Vector2(60, 400) } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    this.mesh.onBeforeRender = () => { if (scene.fog) mat.uniforms.uFog.value.set(scene.fog.near, scene.fog.far ?? 400); };
    scene.add(this.mesh);
  }
  // t: one tyre's running stripe. k 0 lifts the pen, tapering what it drew.
  draw(t, x, y, z, k, half, v, soft) {
    this.v = v; if (t.on && t.soft !== soft) t.on = false; t.soft = soft; // tarmac to dirt: a new stripe
    if (k < 0.03) { if (t.on) { this.put(t, x, y, z, 0, half); t.on = false; } return; }
    if (!t.on) { t.on = true; t.x = x; t.y = y; t.z = z; t.k = 0; t.w = half; t.px = null; return; }
    this.put(t, x, y, z, k, half);
  }
  put(t, x, y, z, k, half) {
    const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (d > 7) { t.on = false; return; } if (d < (k ? STEP + 0.5 * Math.min(1, this.v / 20) : 0.02)) return;
    const nx = dz / d, nz = -dx / d; if (t.px === null) { t.px = nx; t.pz = nz; }
    const i = this.n; this.n = (i + 1) % this.max; this.top = Math.max(this.top, i + 1);
    const a = t.a || 0, b = a + d, P = this.P.array, S = this.S.array;
    P.set([t.x - t.px * t.w, t.y, t.z - t.pz * t.w, t.x + t.px * t.w, t.y, t.z + t.pz * t.w, x - nx * half, y, z - nz * half, x + nx * half, y, z + nz * half], i * 12);
    const s = t.soft ? -1 : 1; S.set([-1, a, t.k, t.w * s, 1, a, t.k, t.w * s, -1, b, k, half * s, 1, b, k, half * s], i * 16);
    this.P.addUpdateRange(i * 12, 12); this.S.addUpdateRange(i * 16, 16); this.P.needsUpdate = this.S.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, this.top * 6);
    t.x = x; t.y = y; t.z = z; t.k = k; t.w = half; t.px = nx; t.pz = nz; t.a = b;
  }
  reset() { this.n = this.top = 0; this.mesh.geometry.setDrawRange(0, 0); }
}

export class TyreFX {
  constructor(scene, gdepth, camera, { track, dirt, wet, damp = 0, night, dust, sunDir, glow, quality = 2, ground = null }) {
    this.ground = ground; /* ground.js: what the road and its edge are, for the ear */ this.track = track; this.dirt = dirt; this.wet = wet; this.dust = dust; this.cam = camera; this.bikes = [];
    this.marks = new Marks(scene, { wet: wet ? 1 : damp * 0.45, max: quality > 1 ? 14000 : 5000 });
    const lit = new THREE.Color(0xb5b0a8).lerp(scene.fog ? scene.fog.color : new THREE.Color(0xb5b0a8), 0.4).multiplyScalar(night ? 0.16 : wet ? 0.6 : 1), dark = lit.clone().multiplyScalar(0.5);
    this.smoke = new SmokePlumes(scene, gdepth, camera, { count: 320, size: 0.8, opacity: wet ? 0.26 : 0.46, dustLit: lit, dustDark: dark, sunDir, glow, softDist: 0.5 });
    this.smoke.points.renderOrder = 4;
  }

  // i: v, brake 0..1, rear (locked by hand), slide 0..1 (grip asked for past
  // what there is), wide 0..1 (the bend is too fast), slip (rad), throttle,
  // lean, wheelie, air, onRoad, s, lateral, kind (whose tyres). Returns this bike's slip reading.
  bike(id, g, rig, i, dt) {
    const B = (this.bikes[id] ||= { r: {}, f: {}, brake: 0, slide: 0, spin: 0, push: 0, lock: 0, t: id * 1.7, acc: 0, rear: 0, front: 0, corner: 0 });
    B.kind = i.kind; const v = Math.abs(i.v), down = !i.air, loose = this.dirt || !i.onRoad; B.t += dt;
    const ease = (key, to, up, dn) => { B[key] += (to - B[key]) * (1 - Math.exp(-dt / (to > B[key] ? up : dn))); return B[key]; };
    // a dab leaves next to nothing; keep squeezing and the tyres start to give
    const brake = ease('brake', down ? sm(i.brake, 0.5, 1) * sm(v, 5, 13) : 0, 0.16, 0.05);
    // Pushed past the grip in a fast bend a bike does not spin round, it runs
    // wide on both tyres. The numbers are small and the rubber is not: it
    // builds while you hold it there, and faster is worse. (A grippy bike tops
    // out near 0.024 at full lean, a loose one near 0.06: both are at the edge.)
    const push = down ? sm(i.slide, 0.004, 0.026) * (0.35 + 0.65 * sm(v, 18, 42)) * (0.66 + 0.34 * (i.wide || 0)) : 0;
    const over = ease('push', push, 0.16, 0.1);
    const slide = Math.max(over, ease('slide', down && v > 5 ? Math.max(sm(i.slide, 0.09, 0.35), sm(Math.abs(i.slip || 0), 0.05, 0.16)) : 0, 0.05, 0.12));
    const spin = ease('spin', down && i.throttle > 0.85 && v > 0.4 ? sm(v, 10, 3) : 0, 0.04, 0.12);
    ease('lock', down && i.rear && v > 2 ? 1 : 0, 0.05, 0.08);
    // hard on the front, the back wheel goes light and skips along the road
    const hop = 0.5 + 0.5 * Math.sin(B.t * 57 + Math.sin(B.t * 23) * 1.4), skip = 1 - brake * (1 - B.lock) * (loose ? 0.35 : 0.72) * sm(hop, 0.35, 0.8);
    B.rear = clamp(Math.max(B.lock * sm(v, 1.5, 6), brake * 0.85 * skip, slide, spin * 0.75), 0, 1);
    B.front = i.wheelie > 0.05 ? 0 : clamp(Math.max(brake * (loose ? 0.4 : 0.5), slide * 0.45, over * 0.8), 0, 1); // running wide, the front lets go first
    B.corner = over;
    B.v = v; B.on = i.onRoad; B.air = i.air; B.x = g.position.x; B.y = g.position.y; B.z = g.position.z;
    // ---- rubber
    const h = g.rotation.y, sh = Math.sin(h), ch = Math.cos(h), side = 0.075 * Math.sin(i.lean || 0), u = i.lateral / this.track.halfWidth, crown = 0.034 - 0.05 * u * u, yaw = Math.abs(Math.sin(i.slip || 0));
    const at = (z) => [B.x + sh * z + ch * side, i.onRoad ? this.track.heightAt(i.s + z) + crown : vergeY(this.track, i.s + z, i.lateral) + 0.03, B.z + ch * z - sh * side];
    const [rx, ry, rz] = at(rig.wr), [fx, fy, fz] = at(rig.wf), press = 1 - 0.3 * Math.min(1, Math.abs(i.lean || 0)); // on its shoulder a tyre writes a thinner line
    this.marks.draw(B.r, rx, ry, rz, B.rear, (loose ? 0.095 : 0.078) * press + yaw * 0.09, v, loose);
    this.marks.draw(B.f, fx, fy, fz, B.front, (loose ? 0.06 : 0.048) * press + yaw * 0.04, v, loose);
    // ---- the road dust or the water that every tyre trails: low, thin, gone in a moment
    const road = this.ground ? (i.onRoad ? this.ground.road : this.ground.verge) : loose ? 'dirt' : 'asphalt', soft = !HARD[road], many = down ? (this.wet ? (soft ? 5 : 20) : LIFTS[road] || 0) * [0, 0.35, 0.75, 1][lvl.rank] : 0;
    if (many && v > 7 && (id || !soft || this.wet) && !this.track.isInTunnel?.(i.s) && g.position.distanceToSquared(this.cam.position) < 4200) { // under the player's own wheel soft ground is Game's business
      B.wake = (B.wake || 0) + many * sm(v, soft ? 5 : 12, 42) * dt;
      while (B.wake >= 1) {
        B.wake -= 1; const R = () => Math.random() - 0.5, drag = i.v * (this.wet ? 0.45 : 0.3) * (0.6 + Math.random() * 0.5), P = this.wet ? this.smoke : this.dust.p;
        P._emit(rx + R() * 0.14 - sh * 0.25, ry + 0.06, rz + R() * 0.14 - ch * 0.25, sh * drag + R() * 0.9, (this.wet ? 0.9 : 0.35) + Math.random() * 0.7, ch * drag + R() * 0.9, (soft ? 0.8 : 0.45) + Math.random() * 0.6, (soft ? 0.7 : 0.36) + Math.random() * (soft ? 0.8 : 0.4), soft && !this.wet ? 1 : 2.3, 2);
      }
    }
    // ---- smoke: a tyre has to be cooked for it, so it lags and it is rare
    const hot = loose ? B.rear : Math.max(B.lock, slide * 0.9, over * 0.75, spin * 0.8, brake * 0.42) * sm(v, 1, 9);
    B.acc += hot * hot * dt * (loose ? 26 : 62) * (id === 0 ? 1 : 0.6);
    while (B.acc >= 1) {
      B.acc -= 1; const R = () => Math.random() - 0.5, carry = i.v * (0.62 + Math.random() * 0.22); // the wheel drags its smoke along before the air takes it
      if (loose) { this.dust.spawn({ x: rx, y: ry + 0.12, z: rz }, 0.46); continue; }
      this.smoke._emit(rx + R() * 0.2, ry + 0.08, rz + R() * 0.2, sh * carry + R() * 1.3, 0.35 + Math.random() * 0.6, ch * carry + R() * 1.3, (this.wet ? 0.4 : 0.6) + Math.random() * 0.8, 0.42 + Math.random() * 0.5 + hot * 0.35, 1, 2);
    }
    return B;
  }
  lift(id) { const B = this.bikes[id]; if (B) { B.r.on = B.f.on = false; B.v = B.rear = B.front = B.corner = B.push = B.brake = B.slide = B.spin = B.lock = 0; } }
  update(dt) { const V = this.smoke.vel, k = Math.exp(-dt * 2.4); for (let i = 0; i < V.length; i += 3) { V[i] *= k; V[i + 2] *= k; } this.smoke.update(dt, this.cam); }
  reset() { this.marks.reset(); this.bikes.length = 0; }
}
