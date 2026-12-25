import * as THREE from 'three';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// AirStorm — the air is never empty. Grit, ash, embers and torn scraps hang in
// a box that travels with the camera; each one stays put in the WORLD, so it is
// the bike that makes them fly past, stretched along their motion like film
// does. Thin smoke crosses the road at knee height. Where something blew up,
// the air stays thick for several seconds: ride in and it streams by.
// All on the GPU: positions come from a seed, two draw calls in total.
// Nothing here is allowed to hide the road: small or thin, and gone up close.
// ---------------------------------------------------------------------------
const HITS = 5;
const CALM = 0.05; // what is left in the air between waves, as a share of a full storm
const COMMON = /* glsl */ `
  uniform vec3 uBox, uFwd, uWind, uVel; uniform float uT, uBase, uGust; uniform vec4 uHit[${HITS}]; // x, z, radius, strength
  float thick(vec3 w) { float k = 0.0; for (int i = 0; i < ${HITS}; i++) k += uHit[i].w * (1.0 - smoothstep(0.35, 1.0, distance(w.xz, uHit[i].xy) / max(uHit[i].z, 0.01))); return k; }
  vec3 wrap(vec3 seed, vec3 drift, out float edge) {
    vec3 c = cameraPosition + vec3(uFwd.x, 0.0, uFwd.z) * uBox.x * 0.34 + vec3(0.0, uBox.y * 0.28, 0.0);
    vec3 d = mod(seed * uBox + drift - c, uBox) - uBox * 0.5, a = abs(d) / (uBox * 0.5);
    edge = (1.0 - smoothstep(0.75, 1.0, a.x)) * (1.0 - smoothstep(0.75, 1.0, a.z)) * (1.0 - smoothstep(0.8, 1.0, a.y)); return c + d;
  }
`;
const BIT_VERT = COMMON + /* glsl */ `
  attribute vec3 aSeed; attribute vec4 aR; // aR: kind, size, phase, rank
  uniform vec3 uAir; uniform float uPix, uWet;
  varying vec2 vUv; varying vec4 vC;
  void main() {
    vUv = uv; float kind = aR.x, e, ph = aR.z * 6.283;
    vec3 flut = vec3(sin(uT * 1.3 + ph), sin(uT * 1.9 + ph * 2.0) * 0.6, cos(uT * 1.1 + ph * 3.0)) * (0.35 + aR.w * 0.5);
    float k01 = 0.5 + aR.z * 0.8;
    vec3 w = wrap(aSeed, uWind * uT * k01 + vec3(0.0, (kind > 1.5 && kind < 2.5 ? 0.7 : -0.5) * uT * k01, 0.0) + flut, e);
    float k = thick(w), amount = uBase * uGust + k; // rank decides who shows up as the air thickens
    float on = smoothstep(aR.w - 0.04, aR.w + 0.04, amount) * e;
    vec3 col; float size, al, spin = 1.0;
    if (kind < 0.5) { col = uAir * 0.10; size = 0.014 + aR.y * 0.022; al = 0.85 * uWet; }              // grit
    else if (kind < 1.5) { col = uAir * 1.15 + 0.02; size = 0.016 + aR.y * 0.026; al = 0.7; }           // ash
    else if (kind < 2.5) { float f = 0.65 + 0.35 * sin(uT * 23.0 + ph * 9.0); col = vec3(3.4, 0.85, 0.09) * f; size = 0.012 + aR.y * 0.018; al = min(1.0, k * 2.2 + 0.35); } // embers, mostly near fires
    else { col = uAir * vec3(0.34, 0.27, 0.20); size = 0.045 + aR.y * 0.11; al = 0.9 * uWet; spin = 0.25 + 0.75 * abs(sin(uT * (3.0 + aR.y * 5.0) + ph)); } // scraps, tumbling
    vec4 h = viewMatrix * vec4(w, 1.0), t = viewMatrix * vec4(w - (uWind * k01 - uVel) * 0.02, 1.0);
    float z = max(0.1, -h.z), px = z * uPix, wd = max(size * spin, px * 1.3); al *= min(1.0, size * spin / (px * 1.3) + 0.15); // never thinner than a pixel, fainter instead
    vec2 d = h.xy - t.xy; float L = length(d); vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
    float turn = ph * 3.0 + uT * (aR.y - 0.4) * 5.0; dir = normalize(mix(vec2(cos(turn), sin(turn)), dir, smoothstep(size, size * 4.0, L)) + 1e-4); // slow: tumbling any way up; fast: along the streak
    vec3 p = mix(t.xyz, h.xyz, uv.x); p.xy += dir * (uv.x - 0.5) * size + vec2(-dir.y, dir.x) * (uv.y - 0.5) * wd;
    al *= on * smoothstep(0.7, 2.2, z) / (1.0 + L * 0.5);
    vC = vec4(col, al); gl_Position = al < 0.01 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * vec4(p, 1.0);
  }
`;
const BIT_FRAG = 'varying vec2 vUv; varying vec4 vC; void main(){ vec2 q=abs(clamp(vUv,0.,1.)*2.-1.); float a=vC.a*(1.-smoothstep(.55,1.,q.y))*(1.-smoothstep(.6,1.,q.x))*(1.-smoothstep(1.,1.35,q.x+q.y*(.6+.7*step(.5,vUv.x)))); gl_FragColor=vec4(vC.rgb*a,a); }';

const WISP_VERT = COMMON + /* glsl */ `
  attribute vec3 aSeed; attribute vec4 aR; uniform vec3 uAir; uniform float uFloor; varying vec2 vUv; varying vec4 vC; varying float vS;
  void main() {
    vUv = uv; vS = aR.z * 19.0; float e; vec3 w = wrap(vec3(aSeed.x, 0.5, aSeed.z), uWind * uT * (0.6 + aR.z * 0.7), e);
    float k = thick(w), size = 3.2 + aR.y * 4.5; w.y = uFloor + size * 0.26 + aR.w * (0.8 + k * 2.0);
    vec4 m = viewMatrix * vec4(w, 1.0); m.xy += (uv - 0.5) * size * vec2(1.7, 0.85);
    float al = e * smoothstep(5.0, 13.0, -m.z) * min(0.34, 0.19 * uGust + k * 0.18);
    vC = vec4(uAir * mix(0.85, 0.42, min(1.0, k)), al); gl_Position = al < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * m;
  }
`;
const WISP_FRAG = /* glsl */ `
  uniform float uT; varying vec2 vUv; varying vec4 vC; varying float vS;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec2 q = vUv * 2.0 - 1.0, p = vUv * vec2(3.4, 2.2) + vS + vec2(uT * 0.10, 0.0); float f = n(p) * 0.6 + n(p * 2.3 + 7.0) * 0.4;
    float a = vC.a * smoothstep(1.0, 0.1, length(q)) * smoothstep(0.22, 0.75, f) * 1.5; gl_FragColor = vec4(vC.rgb * a, a);
  }
`;

export class AirStorm {
  constructor(scene, camera, { quality = 2, air, rain = false } = {}) {
    this.camera = camera; this.hits = Array.from({ length: HITS }, () => ({ v: new THREE.Vector4(0, 0, 1, 0), s: 0, t: 99 })); this.k = 0;
    this.wave = { from: CALM, to: CALM, t: 0, T: 2 + Math.random() * 5, up: false, hold: true };
    this.last = null; this.vel = new THREE.Vector3(); this.fwd = new THREE.Vector3(); this._d = new THREE.Vector3();
    const U = (value) => ({ value });
    this.u = { uGust: U(CALM), uT: U(0), uBox: U(new THREE.Vector3(56, 14, 56)), uFwd: U(this.fwd), uWind: U(new THREE.Vector3(3.2, 0, 1.7)), uVel: U(this.vel), uBase: U(rain ? 0.23 : 0.385),
      uHit: U(this.hits.map((h) => h.v)), uAir: U(air), uPix: U(0.001), uWet: U(rain ? 0.35 : 1), uFloor: U(0) };
    const make = (n, vs, fs, kind) => {
      const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
      const a = new Float32Array(n * 3), b = new Float32Array(n * 4); // in order of rank, so that only those who show up need to be sent
      for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) a[i * 3 + j] = Math.random(); b.set([kind(Math.random()), Math.random() ** 2, Math.random(), (i + Math.random()) / n], i * 4); }
      g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: this.u, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m;
    };
    this.bits = make((this.most = Math.min(lvl.bits, [3000, 10000, 20000][quality])), BIT_VERT, BIT_FRAG, (r) => (r < 0.44 ? 0 : r < 0.72 ? 1 : r < 0.90 ? 2 : 3));
    this.wisps = make([14, 40, 70][quality], WISP_VERT, WISP_FRAG, () => 0); this.wisps.renderOrder = 5;
  }

  // weather comes in waves: near-clear air, a front building, the storm, then it
  // blows through. No two the same length or strength.
  _gust(dt) {
    const w = this.wave; w.t += dt;
    if (w.t >= w.T) {
      const R = (a, b) => a + Math.random() * (b - a); w.t = 0; w.from = w.to;
      if (w.hold) { w.hold = false; w.up = !w.up; w.to = w.up ? (Math.random() < 0.6 ? 1 : R(0.45, 0.8)) : CALM; w.T = w.up ? R(3, 5.5) : R(4, 7); } // front rolls in / clears
      else { w.hold = true; w.T = w.up ? R(6, 12) : R(11, 20); } // stays that way a while
    }
    const x = Math.min(1, w.t / w.T); this.u.uGust.value = w.from + (w.to - w.from) * x * x * (3 - 2 * x);
  }

  // something blew up here: the air stays full of it
  hit(p, scale = 1) { const h = this.hits[this.k]; this.k = (this.k + 1) % HITS; h.v.set(p.x, p.z, 1, 0); h.s = Math.min(1.8, 0.75 + scale * 0.6); h.t = 0; h.r = 15 + 11 * scale; }

  clear() { for (const h of this.hits) { h.t = 99; h.v.w = 0; } this.last = null; }

  update(dt, floorY) {
    const c = this.camera, u = this.u; c.getWorldDirection(this.fwd); u.uFloor.value = floorY; u.uPix.value = (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, window.innerHeight);
    if (dt <= 0) return; u.uT.value += dt; this._gust(dt);
    if (this.last) { this._d.copy(c.position).sub(this.last).divideScalar(dt); if (this._d.lengthSq() < 22500) this.vel.lerp(this._d, 1 - Math.exp(-dt * 12)); } else this.last = new THREE.Vector3();
    this.last.copy(c.position);
    let k = u.uBase.value * u.uGust.value; for (const h of this.hits) if (h.t < 9) k += h.v.w; const n = Math.min(this.most, lvl.bits); this.bits.geometry.instanceCount = Math.min(n, Math.ceil(this.most * Math.min(1, k + 0.045)));
    for (const h of this.hits) if (h.t < 9) { h.t += dt; h.v.z = h.r * (1 - Math.exp(-h.t * 5)) + h.t * 0.8; h.v.w = h.s * Math.min(1, h.t * 8) * Math.max(0, 1 - h.t / 9) ** 1.2; }
  }
}
