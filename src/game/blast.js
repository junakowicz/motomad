import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Movie explosions. A blast is ONE body of burning fuel, ray-marched as a real
// volume: it swells in a tenth of a second, rolls over itself like a smoke
// ring, chokes on its own soot and lifts away as a black cloud with fire still
// showing through the cracks. Around it: light thrown on the road and the
// buildings, a pressure dome, wreckage trailing smoke.
// An air burst (shot-down rocket) is the same stuff without the ground: a hard
// flash, a ragged black flak puff, no stem and no mushroom.
// ---------------------------------------------------------------------------

// tileable billow noise: R = cauliflower lumps, G = finer wisps
let noiseTex = null;
function billowNoise() {
  if (noiseTex) return noiseTex;
  const N = 48, d = new Uint8Array(N * N * N * 2), f = new Float32Array(d.length);
  let s = 77; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const worley = (C) => {
    const pts = new Float32Array(C * C * C * 3); for (let i = 0; i < pts.length; i++) pts[i] = rnd();
    return (x, y, z) => { // x,y,z in cells
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let m = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const o = (((iz + k + C) % C) * C * C + ((iy + j + C) % C) * C + ((ix + i + C) % C)) * 3;
        const a = ix + i + pts[o] - x, b = iy + j + pts[o + 1] - y, c = iz + k + pts[o + 2] - z, q = a * a + b * b + c * c; if (q < m) m = q;
      }
      return 1 - Math.min(1, Math.sqrt(m));
    };
  };
  const A = worley(4), B = worley(8), C = worley(16); let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N, a = A(u * 4, v * 4, w * 4), b = B(u * 8, v * 8, w * 8), c = C(u * 16, v * 16, w * 16);
    f[o++] = a * 0.62 + b * 0.27 + c * 0.11; f[o++] = b * 0.55 + c * 0.45;
  }
  for (let k = 0; k < 2; k++) { // centre both on a half and use the whole range, so thresholds mean something
    let m = 0, v = 0; for (let i = k; i < f.length; i += 2) m += f[i]; m /= f.length / 2; for (let i = k; i < f.length; i += 2) v += (f[i] - m) ** 2; v = Math.sqrt(v / (f.length / 2));
    for (let i = k; i < f.length; i += 2) d[i] = Math.max(0, Math.min(255, (0.5 + (f[i] - m) / (v * 5)) * 255));
  }
  noiseTex = new THREE.Data3DTexture(d, N, N, N);
  noiseTex.format = THREE.RGFormat; noiseTex.type = THREE.UnsignedByteType; noiseTex.unpackAlignment = 1;
  noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter; noiseTex.wrapS = noiseTex.wrapT = noiseTex.wrapR = THREE.RepeatWrapping;
  noiseTex.needsUpdate = true; return noiseTex;
}

const VERT = /* glsl */ `
  varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const FRAG = /* glsl */ `
  precision highp float; precision highp sampler3D;
  uniform sampler3D tN; uniform sampler2D tGDepth;
  uniform vec2 uScreen; uniform vec3 uSoftP;
  uniform vec3 uO, uLo, uHi, uSun, uSunCol, uSky;
  uniform float uR, uT, uSeed, uCapR, uCapH, uRoll, uHot, uGone, uAir, uEarly, uOp, uJit;
  uniform mat4 uVP; uniform vec3 uFwd;
  varying vec3 vW;

  // x = density, y = depth inside the body, z = lump noise
  vec3 field(vec3 p, bool fine) {
    vec3 q = p - vec3(0.0, uCapH, 0.0);
    float body = 1.0 - length(q * vec3(1.0, 1.0 + 0.16 * (1.0 - uAir), 1.0)) / uCapR;
    // the stem it drags up behind it, pinched in the middle
    float y01 = clamp(p.y / max(uCapH, 0.01), 0.0, 1.0);
    float sr = uCapR * (0.36 + 0.34 * pow(1.0 - y01, 3.0) + 0.24 * y01);
    float mask = step(p.y, uCapH) * smoothstep(-0.12, 0.1, p.y) * (1.0 - uAir) * (1.0 - uGone * 0.6);
    float stem = (1.0 - length(p.xz) / sr) * 0.55 - (1.0 - mask) * 2.0;
    float b = max(body, stem); b = b < 0.0 ? b * 2.4 : b;
    if (b + 0.635 - uGone * 0.85 <= 0.0) return vec3(0.0, b, 0.5); // empty air: skip the textures, spend the steps inside
    float rho = length(q.xz) + 1e-4; vec2 dir = q.xz / rho;
    // vortex ring: hot gas climbs the middle and folds down the outside
    vec2 k = vec2(rho - uCapR * 0.62, q.y);
    float a = uRoll * exp(-dot(k, k) / (uCapR * uCapR * 0.55)), c = cos(a), s = sin(a);
    vec2 kr = vec2(c * k.x - s * k.y, s * k.x + c * k.y);
    vec3 n = vec3(dir * (kr.x + uCapR * 0.62), kr.y).xzy;
    // the skin is carried outward with the gas, so lumps grow instead of swimming
    vec3 u = n / uCapR * 0.36 + uSeed + vec3(0.0, -uT * 0.022, 0.0);
    float lump = texture(tN, u).r;
    float wisp = fine ? texture(tN, mix(q, n, 0.35) / uCapR * 1.12 + uSeed + vec3(0.0, -uT * 0.06, 0.0)).g : 0.5;
    float e = b - 0.10 + (lump - 0.5) * 1.05 + (wisp - 0.5) * 0.42 - uGone * 0.85;
    e = min(e, (b + 0.8) * 2.0); // nothing may reach the walls of its box
    return vec3(clamp(e * mix(9.0, 3.2, smoothstep(0.3, 2.6, uT)), 0.0, 1.0), b, lump * 0.7 + wisp * 0.3);
  }
  vec3 burn(float h) { // soot red -> orange -> yellow -> white
    vec3 c = vec3(1.0, 0.085, 0.006) * smoothstep(0.02, 0.38, h) * 1.1;
    c += vec3(1.6, 0.52, 0.045) * smoothstep(0.26, 0.72, h) * 2.1;
    c += vec3(2.0, 1.45, 0.55) * smoothstep(0.68, 1.25, h) * 3.6; return c;
  }
  float viewZ(float d) { return (uSoftP.x * uSoftP.y) / ((uSoftP.y - uSoftP.x) * d - uSoftP.y); }

  void main() {
    vec3 ro = (cameraPosition - uO) / uR, rd = normalize(vW - cameraPosition);
    vec3 inv = 1.0 / rd, t0 = (uLo - ro) * inv, t1 = (uHi - ro) * inv, a = min(t0, t1), b = max(t0, t1);
    float tn = max(max(a.x, max(a.y, a.z)), 0.05), tf = min(b.x, min(b.y, b.z));
    // stop at the road
    float gd = -viewZ(texture2D(tGDepth, gl_FragCoord.xy / uScreen).x) / max(dot(rd, uFwd), 0.05) / uR;
    tf = min(tf, gd);
    if (tf <= tn) discard;
    float ds = (tf - tn) / float(STEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJit); // moves every frame, so the eye averages it away
    float t = tn + ds * j, Tr = 1.0, first = -1.0; vec3 col = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * t; vec3 f = field(p, true);
      if (f.x > 0.01) {
        if (first < 0.0 && f.x > 0.08) first = t;
        // fuel still burns in the folds between lumps; the lumps themselves soot over
        float heat = uHot + f.y * 0.55 * smoothstep(-0.6, 0.6, uHot) - (f.z - 0.5) * 1.5 - 0.22;
        heat += uEarly * 1.4;
        float occ = field(p + uSun * uCapR * 0.30, false).x;
        float up = 0.55 + 0.45 * clamp((p.y - uCapH) / uCapR, -1.0, 1.0);
        vec3 soot = vec3(0.085, 0.074, 0.064) * mix(0.75, 1.5, smoothstep(1.4, 5.0, uT));
        // sunlight that gets through + sky + the fire lighting its own smoke
        float q = length(p - vec3(0.0, uCapH, 0.0)) / uCapR;
        vec3 lit = soot * (uSunCol * (0.16 + 0.84 * exp(-occ * 1.5)) * (0.25 + 0.75 * smoothstep(-0.9, 1.0, dot(p - vec3(0.0, uCapH, 0.0), uSun) / uCapR)) * (0.35 + 0.9 * f.z) + uSky * up + vec3(2.4, 0.62, 0.10) * max(uHot + 0.2, 0.0) * exp(-q * 1.5) * 3.0);
        vec3 e = burn(heat) * (0.35 + 0.65 * f.x);
        float ab = 1.0 - exp(-f.x * ds * mix(13.0, 7.0, smoothstep(0.5, 4.0, uT)));
        ab *= smoothstep(0.0, uSoftP.z / uR, gd - t);
        col += Tr * ab * (lit + e); Tr *= 1.0 - ab;
        if (Tr < 0.02) break;
      }
      t += ds;
    }
    float al = 1.0 - Tr; if (al < 0.004) discard;
    if (first < 0.0) first = tn;
    vec4 clip = uVP * vec4(uO + (ro + rd * first) * uR, 1.0);
    gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0); // bikes and walls in front stay in front
    gl_FragColor = vec4(col, al) * uOp; // see-through: you still have to ride
  }
`;
const DOME_FRAG = /* glsl */ `
  varying vec3 vN, vV; uniform float uA;
  void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * pow(f, 2.2) * (1.0 - smoothstep(0.86, 1.0, f)) * uA, 1.0); }
`;
const DOME_VERT = 'varying vec3 vN, vV; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }';

const ease = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const POOL = 6;
const OPACITY = 0.7;        // how much of the view a blast may cover
const OPACITY_COOK = 0.45;  // secondaries sit inside the first cloud: thinner, or the stack goes solid again

export class ExplosionFX {
  constructor(scene, gdepth, camera, { quality = 2, sunDir, sunColor, sunK = 2, sky = 0x8899aa, skyK = 1, night = false } = {}) {
    this.camera = camera; this.items = []; this.next = 0; this.night = night;
    const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 40, 24);
    const sun = new THREE.Color(sunColor ?? 0xffffff).multiplyScalar(sunK), amb = new THREE.Color(sky).multiplyScalar(skyK);
    this.vp = new THREE.Matrix4(); this.fwd = new THREE.Vector3();
    for (let i = 0; i < POOL; i++) {
      const U = (value) => ({ value });
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, defines: { STEPS: quality > 1 ? 84 : quality ? 48 : 26 },
        uniforms: {
          tN: U(billowNoise()), tGDepth: U(gdepth.rt.depthTexture), uScreen: U(gdepth.screen), uSoftP: U(new THREE.Vector3(camera.near, camera.far, 1.6)),
          uO: U(new THREE.Vector3()), uLo: U(new THREE.Vector3()), uHi: U(new THREE.Vector3()), uSun: U((sunDir || new THREE.Vector3(0, 1, 0)).clone().normalize()), uSunCol: U(sun), uSky: U(amb),
          uR: U(1), uT: U(0), uSeed: U(0), uCapR: U(1), uCapH: U(1), uRoll: U(0), uHot: U(1), uGone: U(0), uAir: U(0), uEarly: U(0), uOp: U(OPACITY), uJit: U(0), uVP: U(this.vp), uFwd: U(this.fwd),
        },
        transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.BackSide, // back faces: the camera may ride through it
      });
      const vol = new THREE.Mesh(box, mat); vol.renderOrder = 7; vol.visible = false;
      vol.onBeforeRender = (r, sc, cam) => { this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); cam.getWorldDirection(this.fwd); mat.uniforms.uSoftP.value.set(cam.near, cam.far, 1.6); };
      const domeMat = new THREE.ShaderMaterial({ vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, uniforms: { uA: U(0) }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const dome = new THREE.Mesh(ball, domeMat); dome.renderOrder = 8; dome.visible = false;
      scene.add(vol, dome); this.items.push({ vol, dome, mat, domeMat, on: false, t: 0, T: 1, R: 1, air: false });
    }
    // one light, owned by whichever blast is brightest from here. It always
    // exists (at zero) so nothing recompiles in the middle of a race.
    this.light = quality > 0 ? new THREE.PointLight(0xff8a3a, 0, 95, 1.5) : null;
    if (this.light) scene.add(this.light);
    this.glow = new THREE.Vector4(0, -999, 0, 0); // xyz + strength: smoke and dust near the fire pick it up
  }

  spawn(p, scale = 1, air = false, groundY = p.y - 0.8, secondary = false) {
    const it = this.items[this.next]; this.next = (this.next + 1) % POOL;
    it.on = true; it.t = 0; it.air = air; it.scale = scale; it.R = (air ? 2.5 : 3.1) * Math.pow(scale, 0.8); it.T = air ? 2.6 : 4.6 + scale * 0.9;
    const u = it.mat.uniforms; u.uSeed.value = Math.random() * 7; u.uR.value = it.R; u.uAir.value = air ? 1 : 0; u.uOp.value = secondary ? OPACITY_COOK : OPACITY;
    u.uO.value.set(p.x, air ? p.y : groundY, p.z); it.lean = (Math.random() - 0.5) * 0.3;
    it.dome.position.set(p.x, air ? p.y : groundY, p.z); it.flick = Math.random() * 9;
    this._shape(it); it.vol.visible = true; it.dome.visible = true;
  }

  _shape(it) {
    const u = it.mat.uniforms, t = it.t, T = it.T, air = it.air, x = t / T;
    // detonation, then drag, then slow swelling as it drinks in air
    const r = air ? 0.36 + 0.86 * (1 - Math.exp(-t * 11)) + 0.24 * t : 0.38 + 0.98 * (1 - Math.exp(-t * 7.5)) + 0.26 * Math.pow(t, 0.8);
    // it hangs for a beat, then buoyancy takes the whole mass up
    const h = air ? t * 0.12 : 0.42 + 0.30 * (1 - Math.exp(-t * 6)) + 0.72 * (t - (1 - Math.exp(-t * 1.5)) / 1.5);
    u.uT.value = t; u.uCapR.value = r; u.uCapH.value = h; u.uRoll.value = (air ? 0.5 : 1.55) * (1 - Math.exp(-t * 0.8)) + t * (air ? 0.05 : 0.06);
    u.uEarly.value = Math.exp(-t * (air ? 26 : 13)); const burn = air ? 0.42 : 2.1 + it.scale * 0.5;
    u.uHot.value = 1.02 - 1.25 * Math.pow(t / burn, 0.85); u.uGone.value = ease(x, 0.34, 1) * 1.55;
    const w = r * 1.42, lo = u.uLo.value, hi = u.uHi.value; lo.set(-w, air ? h - w : -0.12, -w); hi.set(w, h + w, w);
    it.vol.scale.set(w * 2, hi.y - lo.y, w * 2).multiplyScalar(it.R);
    it.vol.position.copy(u.uO.value); it.vol.position.y += (lo.y + hi.y) * 0.5 * it.R;
  }

  update(dt) {
    this.jit = ((this.jit || 0) + 0.618034) % 1;
    let best = 0, src = null; const cam = this.camera;
    for (const it of this.items) {
      if (!it.on) continue; it.t += dt;
      if (it.t >= it.T) { it.on = it.vol.visible = it.dome.visible = false; continue; }
      this._shape(it); it.mat.uniforms.uJit.value = this.jit; const t = it.t;
      if (it.dome.visible) { // the pressure front: gone before you are sure you saw it
        it.dome.scale.setScalar((1.2 + t * 58) * Math.sqrt(it.scale)); it.domeMat.uniforms.uA.value = 0.3 * Math.max(0, 1 - t / 0.24) ** 2; if (t > 0.24) it.dome.visible = false;
      }
      const f = it.scale * (Math.exp(-t * 9) * 3.2 + Math.max(0, 1 - t / (it.air ? 0.5 : 1.9)) ** 1.4 * (0.85 + 0.15 * Math.sin(t * 47 + it.flick) * Math.sin(t * 31)));
      const w = f / (1 + it.vol.position.distanceToSquared(cam.position) / 3600);
      if (w > best) { best = w; src = it; it.f = f; }
    }
    const p = this.pyre, pw = p ? p.w / (1 + ((p.x - cam.position.x) ** 2 + (p.z - cam.position.z) ** 2) / 3600) : 0;
    if (src && best >= pw) {
      const u = src.mat.uniforms, y = u.uO.value.y + Math.max(1.6, u.uCapH.value * src.R);
      this.glow.set(u.uO.value.x, y, u.uO.value.z, src.f);
      if (this.light) { this.light.position.set(u.uO.value.x, y, u.uO.value.z); this.light.intensity = src.f * (this.night ? 130 : 260); }
    } else if (pw > 0) { // nothing brighter exploding: a burning wreck borrows the light (setpieces.js)
      this.glow.set(p.x, p.y, p.z, p.w * 0.2); if (this.light) { this.light.position.set(p.x, p.y, p.z); this.light.intensity = p.w * (this.night ? 130 : 260); }
    } else { this.glow.w = 0; if (this.light) this.light.intensity = 0; }
  }
}

// ---------------------------------------------------------------------------
// Wreckage — a handful of torn panels, not a fountain. They fly flat and far,
// tumble, bounce, and some of them burn all the way down.
// ---------------------------------------------------------------------------
export class Wreckage {
  constructor(scene, n = 120) {
    const g = new THREE.BoxGeometry(1, 0.16, 0.7, 2, 1, 2).toNonIndexed(), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), h = Math.sin(x * 91.7 + z * 47.3) * 0.5; a.setXYZ(i, x * (0.8 + h * 0.5), y + h * 0.28, z * (0.85 - h * 0.45)); }
    g.computeVertexNormals();
    this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.78, metalness: 0.45 }), n);
    this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m);
    this.n = n; this.k = 0; this.o = new THREE.Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix();
    this.l = Array.from({ length: n }, (_, i) => { this.m.setMatrixAt(i, this.o.matrix); return { t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, g: 0, burn: false, acc: 0 }; });
  }

  blast(p, groundY, scale) {
    const n = Math.round(9 + 12 * scale);
    for (let i = 0; i < n; i++) {
      const q = this.l[this.k]; this.k = (this.k + 1) % this.n; const a = Math.random() * 6.283, out = (7 + Math.random() * 15) * (0.75 + scale * 0.25);
      q.t = 3.2 + Math.random() * 1.6; q.g = groundY; q.burn = i < 2 + scale * 2.5; q.acc = 0; q.s = (q.burn ? 0.26 : 0.14) + Math.random() * 0.3 * Math.min(1.4, scale);
      q.p.set(p.x + Math.cos(a) * 0.6, p.y + 0.5, p.z + Math.sin(a) * 0.6); q.v.set(Math.cos(a) * out, 4 + Math.random() * 9 * (0.7 + scale * 0.25), Math.sin(a) * out);
      q.r.set(Math.random() * 6, Math.random() * 6, 0); q.w.set(Math.random() * 18 - 9, Math.random() * 14 - 7, Math.random() * 18 - 9);
    }
  }

  update(dt, smoke, storm) {
    if (dt <= 0) return; let any = false;
    for (let i = 0; i < this.n; i++) {
      const q = this.l[i]; if (q.t <= 0) continue; any = true; q.t -= dt;
      q.v.y -= 13 * dt; q.p.addScaledVector(q.v, dt);
      const fl = q.g + q.s * 0.12; if (q.p.y < fl) { q.p.y = fl; q.v.y = q.v.y < -2 ? -q.v.y * 0.32 : 0; const k = q.v.y ? 0.62 : Math.exp(-dt * 5); q.v.x *= k; q.v.z *= k; q.w.multiplyScalar(q.v.y ? 0.6 : Math.exp(-dt * 7)); }
      q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt;
      if (q.burn) { q.acc += dt * 26; while (q.acc > 1) { q.acc -= 1; const R = () => Math.random() - 0.5;
        smoke._emit(q.p.x, q.p.y + 0.15, q.p.z, q.v.x * 0.1 + R() * 0.5, 0.7 + Math.random() * 0.6, q.v.z * 0.1 + R() * 0.5, 0.7 + Math.random() * 0.6, 0.55 + Math.random() * 0.45);
        storm.ember(q.p.x + R() * 0.2, q.p.y, q.p.z + R() * 0.2, q.v.x * 0.35 + R() * 2, q.v.y * 0.3 + 0.8 + R() * 2, q.v.z * 0.35 + R() * 2, 0.32); } }
      this.o.position.copy(q.p); this.o.rotation.copy(q.r); this.o.scale.setScalar(q.s * Math.min(1, q.t * 3)); if (q.t <= 0) this.o.scale.setScalar(0);
      this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix);
    }
    if (any) this.m.instanceMatrix.needsUpdate = true;
  }
}
