import * as THREE from 'three';

// ---------------------------------------------------------------------------
// PostFX — one hand-rolled fullscreen pass (no EffectComposer):
//   * blast ripples: radial screen-space distortion rings from explosions
//   * grade: gentle saturation/contrast lift, soft glow, vignette
// The scene renders into a multisampled RT, then the quad shader writes to
// the canvas. One extra pass, trivially cheap on anything with a GPU.
// ---------------------------------------------------------------------------

const MAX_RIPPLES = 4;

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const QUAD_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uAspect;
  uniform float uGlow;       // soft bloom-ish lift (night/neon tracks)
  // ripples: xy = screen uv centre, z = age 0..1, w = strength
  uniform vec4 uRipples[${MAX_RIPPLES}];

  void main() {
    vec2 uv = vUv;

    // --- explosion shockwaves: expanding rings of radial displacement
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = uRipples[i];
      if (r.w <= 0.001) continue;
      vec2 d = vUv - r.xy;
      d.x *= uAspect;
      float dist = length(d);
      float radius = r.z * 0.55;                       // grows across the screen
      float ring = exp(-pow((dist - radius) * 22.0, 2.0));
      float fade = (1.0 - r.z);
      uv += normalize(d + 1e-5) * ring * fade * r.w * 0.022 / uAspect;
    }

    vec3 col = texture2D(tDiffuse, uv).rgb;

    // --- grade: soft glow lift (neon pops at night), saturation, contrast
    col += col * col * uGlow;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, 1.08);                  // +8% saturation
    col = mix(col, smoothstep(0.0, 1.0, col), 0.22);   // gentle s-curve

    // --- vignette (gentle)
    vec2 vd = vUv - 0.5;
    col *= 1.0 - dot(vd, vd) * 0.32;

    gl_FragColor = vec4(col, 1.0);
    // the offscreen pass skips the renderer's canvas colorspace step, so
    // convert linear -> sRGB here or the whole game renders gamma-dark
    #include <colorspace_fragment>
  }
`;

export class PostFX {
  constructor(renderer, width, height, opts = {}) {
    this.renderer = renderer;
    const pr = renderer.getPixelRatio();
    this.rt = new THREE.WebGLRenderTarget(width * pr, height * pr, {
      samples: 4, // keep MSAA through the offscreen pass
    });
    this.uniforms = {
      tDiffuse: { value: this.rt.texture },
      uTime: { value: 0 },
      uAspect: { value: width / Math.max(1, height) },
      uGlow: { value: opts.night ? 0.33 : 0.10 },
      uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 1, 0)) },
    };
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT, fragmentShader: QUAD_FRAG,
      uniforms: this.uniforms, depthWrite: false, depthTest: false,
    });
    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    this.ripples = this.uniforms.uRipples.value;
    this.rippleIdx = 0;
    this._v = new THREE.Vector3();
  }

  resize(width, height) {
    const pr = this.renderer.getPixelRatio();
    this.rt.setSize(width * pr, height * pr);
    this.uniforms.uAspect.value = width / Math.max(1, height);
  }

  // project a world-space blast onto the screen and start a ripple there
  rippleAt(worldPos, camera, strength = 1) {
    this._v.set(worldPos.x, worldPos.y, worldPos.z).project(camera);
    if (this._v.z > 1 || this._v.z < -1) return; // behind the camera
    const r = this.ripples[this.rippleIdx];
    this.rippleIdx = (this.rippleIdx + 1) % MAX_RIPPLES;
    r.set((this._v.x + 1) / 2, (this._v.y + 1) / 2, 0, strength);
  }

  render(scene, camera, dt) {
    this.uniforms.uTime.value += dt;
    for (const r of this.ripples) {
      if (r.w > 0.001) {
        r.z += dt * 1.6; // ring expansion over ~0.6 s
        if (r.z >= 1) r.set(0, 0, 1, 0);
      }
    }
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  dispose() {
    this.rt.dispose();
  }
}

// ---------------------------------------------------------------------------
// ExplosionFX — world-space detail for every blast:
//   * fireball: noise-displaced shader sphere, white-hot core rolling over
//     to orange then gone (~0.7 s)
//   * shockwave: flat expanding additive ring hugging the ground
// Meshes are pooled; Game calls spawn() from every explosion site.
// ---------------------------------------------------------------------------

const FIRE_VERT = /* glsl */ `
  uniform float uAge;
  varying float vNoise;
  varying vec3 vNormal;
  // cheap 3D wobble — three sine fields beat against each other
  float wob(vec3 p, float t) {
    return sin(p.x * 5.1 + t * 9.0) * sin(p.y * 4.3 - t * 7.0) * sin(p.z * 4.7 + t * 8.0);
  }
  void main() {
    vNormal = normal;
    float n = wob(position, uAge * 2.0);
    vNoise = n;
    vec3 p = position * (1.0 + uAge * 1.9) + normal * n * (0.25 + uAge * 0.55);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FIRE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uAge;
  varying float vNoise;
  varying vec3 vNormal;
  void main() {
    // white-hot core -> orange -> deep red as it ages; noise mottles it
    vec3 hot = vec3(1.0, 0.97, 0.75);
    vec3 mid = vec3(1.0, 0.45, 0.08);
    vec3 old = vec3(0.45, 0.08, 0.02);
    vec3 col = mix(hot, mid, smoothstep(0.0, 0.45, uAge + vNoise * 0.15));
    col = mix(col, old, smoothstep(0.45, 0.95, uAge + vNoise * 0.1));
    float alpha = (1.0 - uAge) * (0.9 - vNoise * 0.25);
    gl_FragColor = vec4(col, max(alpha, 0.0));
  }
`;

const POOL = 4;

export class ExplosionFX {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    const ringGeo = new THREE.RingGeometry(0.82, 1.0, 40);
    const ballGeo = new THREE.SphereGeometry(1, 20, 16);
    for (let i = 0; i < POOL; i++) {
      const fireMat = new THREE.ShaderMaterial({
        vertexShader: FIRE_VERT, fragmentShader: FIRE_FRAG,
        uniforms: { uAge: { value: 1 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const ball = new THREE.Mesh(ballGeo, fireMat);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffcc88, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ball.visible = ring.visible = false;
      scene.add(ball, ring);
      this.items.push({ ball, ring, fireMat, ringMat, age: 1, scale: 1 });
    }
    this.next = 0;
  }

  spawn(p, scale = 1) {
    const it = this.items[this.next];
    this.next = (this.next + 1) % POOL;
    it.age = 0;
    it.scale = scale;
    it.ball.position.set(p.x, p.y + 0.6 * scale, p.z);
    it.ball.scale.setScalar(1.6 * scale);
    it.ball.visible = true;
    it.ring.position.set(p.x, Math.max(p.y - 0.8, 0.15) + 0.25, p.z);
    it.ring.scale.setScalar(0.5);
    it.ring.visible = true;
  }

  update(dt) {
    for (const it of this.items) {
      if (it.age >= 1) continue;
      it.age = Math.min(1, it.age + dt / 0.7);
      it.fireMat.uniforms.uAge.value = it.age;
      // the ring races outward ahead of the fireball and thins out
      it.ring.scale.setScalar(0.5 + it.age * 16 * it.scale);
      it.ringMat.opacity = 0.85 * (1 - it.age) * (1 - it.age);
      if (it.age >= 1) it.ball.visible = it.ring.visible = false;
    }
  }
}

// ---------------------------------------------------------------------------
// BlastStorm — the war-zone particle storm layered onto every explosion:
//   * embers: hundreds of additive sparks fading white->orange->red->out
//     (vertex-color fade: additive black == invisible, so each ember dims
//     individually with zero shader work)
//   * dirt: heavy brown debris fountaining up and raining back down, dying
//     where it lands
//   * shrapnel: glowing chunks stretched along their velocity — white-hot
//     streaks that arc, slow, and gutter out
// One pooled set of buffers shared by all blasts; also feeds rocket trails
// and burning wrecks so the whole battlefield keeps smouldering.
// ---------------------------------------------------------------------------

const EMBER_N = 900, DIRT_N = 600, SHRAP_N = 110;

// soft round sprite for point particles — the default PointsMaterial square
// reads as a hard box the moment particles get big or close
let _hardDot = null;
export function hardDotTexture() {
  if (_hardDot) return _hardDot;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.42, 'rgba(255,255,255,1)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  _hardDot = new THREE.CanvasTexture(c);
  return _hardDot;
}

let _softDot = null;
export function softDotTexture() {
  if (_softDot) return _softDot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.72)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _softDot = new THREE.CanvasTexture(c);
  return _softDot;
}

export class BlastStorm {
  constructor(scene) {
    // --- embers: a bright head point + a RIBBON tail — an instanced thin
    // box stretched from the lagging tail point to the head, so the trail
    // has real world-space width (GL lines are stuck at 1px) and bends
    // with the particle's arc
    this.eGeo = new THREE.BufferGeometry();
    this.ePos = new Float32Array(EMBER_N * 3);
    this.eVel = new Float32Array(EMBER_N * 3);
    this.eTail = new Float32Array(EMBER_N * 3);
    this.eLife = new Float32Array(EMBER_N);
    this.eMax = new Float32Array(EMBER_N);
    this.eCol = new Float32Array(EMBER_N * 3);
    for (let i = 0; i < EMBER_N; i++) this.ePos[i * 3 + 1] = -999;
    this.eGeo.setAttribute('position', new THREE.BufferAttribute(this.ePos, 3));
    this.eGeo.setAttribute('color', new THREE.BufferAttribute(this.eCol, 3));
    const eMat = new THREE.PointsMaterial({
      size: 0.3, vertexColors: true, transparent: true, opacity: 1,
      depthWrite: false, blending: THREE.AdditiveBlending,
      map: hardDotTexture(),
    });
    this.embers = new THREE.Points(this.eGeo, eMat);
    this.embers.frustumCulled = false;
    this.embers.renderOrder = 5;
    scene.add(this.embers);

    const ribGeo = new THREE.BoxGeometry(1, 0.028, 0.028);
    ribGeo.translate(0.5, 0, 0); // stretches from tail (origin) to head
    const ribMat = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.eRib = new THREE.InstancedMesh(ribGeo, ribMat, EMBER_N);
    this.eRib.frustumCulled = false;
    this.eRib.renderOrder = 5;
    scene.add(this.eRib);

    // --- dirt: DARK debris ribbons (normal blending, so they read against
    // the bright sky where additive glow washes out), heavy gravity, dying
    // where they land
    this.dVelA = new Float32Array(DIRT_N * 3);
    this.dPosA = new Float32Array(DIRT_N * 3);
    this.dTail = new Float32Array(DIRT_N * 3);
    this.dLife = new Float32Array(DIRT_N);
    this.dGround = new Float32Array(DIRT_N);
    const dRibGeo = new THREE.BoxGeometry(1, 0.035, 0.035);
    dRibGeo.translate(0.5, 0, 0);
    const dRibMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 });
    this.dRib = new THREE.InstancedMesh(dRibGeo, dRibMat, DIRT_N);
    this.dRib.frustumCulled = false;
    scene.add(this.dRib);
    this.dNext = 0;
    this.eNext = 0;

    // --- shrapnel (instanced glowing chunks, stretched along velocity)
    const sGeo = new THREE.BoxGeometry(1, 0.035, 0.035);
    sGeo.translate(0.5, 0, 0);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xffc060, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.shrap = new THREE.InstancedMesh(sGeo, sMat, SHRAP_N);
    this.shrap.frustumCulled = false;
    this.shrap.renderOrder = 5;
    this.sVel = [];
    this.sLife = new Float32Array(SHRAP_N);
    this.sGround = new Float32Array(SHRAP_N);
    this.sPos = [];
    for (let i = 0; i < SHRAP_N; i++) {
      this.sVel.push(new THREE.Vector3());
      this.sPos.push(new THREE.Vector3(0, -999, 0));
    }
    scene.add(this.shrap);
    this.sNext = 0;

    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._x = new THREE.Vector3(1, 0, 0);
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._d = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    // park every instance out of sight
    this._m4.makeTranslation(0, -999, 0);
    for (let i = 0; i < EMBER_N; i++) this.eRib.setMatrixAt(i, this._m4);
    for (let i = 0; i < DIRT_N; i++) this.dRib.setMatrixAt(i, this._m4);
    for (let i = 0; i < SHRAP_N; i++) this.shrap.setMatrixAt(i, this._m4);
  }

  // stretch instance i of `mesh` from point a to point b
  _ribbon(mesh, i, ax, ay, az, bx, by, bz, minLen) {
    this._a.set(ax, ay, az);
    this._d.set(bx - ax, by - ay, bz - az);
    const len = this._d.length();
    if (len < 1e-4) {
      this._m4.makeTranslation(ax, ay, az);
      mesh.setMatrixAt(i, this._m4);
      return;
    }
    this._d.multiplyScalar(1 / len);
    this._q.setFromUnitVectors(this._x, this._d);
    this._s.set(Math.max(minLen, len), 1, 1);
    this._m4.compose(this._a, this._q, this._s);
    mesh.setMatrixAt(i, this._m4);
  }

  _hide(mesh, i) {
    this._m4.makeTranslation(0, -999, 0);
    mesh.setMatrixAt(i, this._m4);
  }

  // one ember, e.g. shed by a rocket in flight or a burning wreck
  ember(x, y, z, vx = 0, vy = 1.5, vz = 0, life = 0.6) {
    const i = this.eNext;
    this.eNext = (this.eNext + 1) % EMBER_N;
    this.ePos[i * 3] = x; this.ePos[i * 3 + 1] = y; this.ePos[i * 3 + 2] = z;
    this.eTail[i * 3] = x; this.eTail[i * 3 + 1] = y; this.eTail[i * 3 + 2] = z;
    this.eVel[i * 3] = vx; this.eVel[i * 3 + 1] = vy; this.eVel[i * 3 + 2] = vz;
    this.eLife[i] = this.eMax[i] = life * (0.7 + Math.random() * 0.6);
  }

  // the main event: ember-ribbon storm + dirt streamers + shrapnel streaks
  blast(p, scale = 1) {
    const s = Math.min(scale, 2.2);
    const nE = Math.round(130 * s);
    for (let k = 0; k < nE; k++) {
      const i = this.eNext;
      this.eNext = (this.eNext + 1) % EMBER_N;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const v = (6 + Math.random() * 26) * (0.7 + s * 0.3);
      this.ePos[i * 3] = p.x; this.ePos[i * 3 + 1] = p.y + 0.4; this.ePos[i * 3 + 2] = p.z;
      this.eTail[i * 3] = p.x; this.eTail[i * 3 + 1] = p.y + 0.4; this.eTail[i * 3 + 2] = p.z;
      this.eVel[i * 3] = Math.sin(ph) * Math.cos(th) * v;
      this.eVel[i * 3 + 1] = Math.abs(Math.cos(ph)) * v * 0.9 + 3;
      this.eVel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * v;
      this.eLife[i] = this.eMax[i] = 0.7 + Math.random() * 1.2;
    }
    const nD = Math.round(100 * s);
    for (let k = 0; k < nD; k++) {
      const i = this.dNext;
      this.dNext = (this.dNext + 1) % DIRT_N;
      const th = Math.random() * Math.PI * 2;
      this.dPosA[i * 3] = p.x + Math.cos(th) * 0.6;
      this.dPosA[i * 3 + 1] = p.y + 0.2;
      this.dPosA[i * 3 + 2] = p.z + Math.sin(th) * 0.6;
      this.dTail[i * 3] = this.dPosA[i * 3];
      this.dTail[i * 3 + 1] = this.dPosA[i * 3 + 1];
      this.dTail[i * 3 + 2] = this.dPosA[i * 3 + 2];
      this.dVelA[i * 3] = Math.cos(th) * (2 + Math.random() * 9);
      this.dVelA[i * 3 + 1] = 9 + Math.random() * 17 * (0.7 + s * 0.3);
      this.dVelA[i * 3 + 2] = Math.sin(th) * (2 + Math.random() * 9);
      this.dLife[i] = 1.2 + Math.random() * 1.4;
      this.dGround[i] = p.y;
      const sh = 0.1 + Math.random() * 0.16; // sooty brown, near-black
      this._c.setRGB(sh * 1.5, sh * 1.1, sh * 0.75);
      this.dRib.setColorAt(i, this._c);
    }
    if (this.dRib.instanceColor) this.dRib.instanceColor.needsUpdate = true;
    const nS = Math.round(14 * s);
    for (let k = 0; k < nS; k++) {
      const i = this.sNext;
      this.sNext = (this.sNext + 1) % SHRAP_N;
      const th = Math.random() * Math.PI * 2;
      const up = 0.15 + Math.random() * 0.8;
      const v = 16 + Math.random() * 30;
      this.sPos[i].set(p.x, p.y + 0.6, p.z);
      this.sVel[i].set(Math.cos(th) * v * (1 - up), v * up, Math.sin(th) * v * (1 - up));
      this.sLife[i] = 1.1 + Math.random() * 1.1;
      this.sGround[i] = p.y;
    }
  }

  update(dt) {
    if (dt <= 0) return;
    // embers: drag + light gravity; the tail chases the head so each
    // ribbon bends along the particle's arc
    const tailK = Math.min(1, dt * 2.4);
    for (let i = 0; i < EMBER_N; i++) {
      if (this.eLife[i] <= 0) continue;
      this.eLife[i] -= dt;
      if (this.eLife[i] <= 0) {
        this.ePos[i * 3 + 1] = -999;
        this._hide(this.eRib, i);
        continue;
      }
      const drag = Math.pow(0.35, dt);
      this.eVel[i * 3] *= drag;
      this.eVel[i * 3 + 1] = this.eVel[i * 3 + 1] * drag - 7 * dt;
      this.eVel[i * 3 + 2] *= drag;
      this.ePos[i * 3] += this.eVel[i * 3] * dt;
      this.ePos[i * 3 + 1] += this.eVel[i * 3 + 1] * dt;
      this.ePos[i * 3 + 2] += this.eVel[i * 3 + 2] * dt;
      this.eTail[i * 3] += (this.ePos[i * 3] - this.eTail[i * 3]) * tailK;
      this.eTail[i * 3 + 1] += (this.ePos[i * 3 + 1] - this.eTail[i * 3 + 1]) * tailK;
      this.eTail[i * 3 + 2] += (this.ePos[i * 3 + 2] - this.eTail[i * 3 + 2]) * tailK;
      const t = 1 - this.eLife[i] / this.eMax[i]; // 0 fresh -> 1 dead
      const flick = 0.75 + 0.25 * Math.sin(i * 37.7 + t * 40);
      const cr = (1.0 - t * 0.55) * flick;
      const cg = Math.max(0, 0.82 - t * 1.1) * flick;
      const cb = Math.max(0, 0.45 - t * 1.6) * flick;
      this.eCol[i * 3] = cr; this.eCol[i * 3 + 1] = cg; this.eCol[i * 3 + 2] = cb;
      this._ribbon(this.eRib, i,
        this.eTail[i * 3], this.eTail[i * 3 + 1], this.eTail[i * 3 + 2],
        this.ePos[i * 3], this.ePos[i * 3 + 1], this.ePos[i * 3 + 2], 0.15);
      this._c.setRGB(cr * 0.85, cg * 0.7, cb * 0.5);
      this.eRib.setColorAt(i, this._c);
    }
    this.eGeo.attributes.position.needsUpdate = true;
    this.eGeo.attributes.color.needsUpdate = true;
    this.eRib.instanceMatrix.needsUpdate = true;
    if (this.eRib.instanceColor) this.eRib.instanceColor.needsUpdate = true;

    // dirt streamers: ballistic dark ribbons, dying where they land
    const dTailK = Math.min(1, dt * 4.5);
    for (let i = 0; i < DIRT_N; i++) {
      if (this.dLife[i] <= 0) continue;
      this.dLife[i] -= dt;
      this.dPosA[i * 3] += this.dVelA[i * 3] * dt;
      this.dPosA[i * 3 + 1] += this.dVelA[i * 3 + 1] * dt;
      this.dPosA[i * 3 + 2] += this.dVelA[i * 3 + 2] * dt;
      this.dVelA[i * 3 + 1] -= 26 * dt;
      this.dTail[i * 3] += (this.dPosA[i * 3] - this.dTail[i * 3]) * dTailK;
      this.dTail[i * 3 + 1] += (this.dPosA[i * 3 + 1] - this.dTail[i * 3 + 1]) * dTailK;
      this.dTail[i * 3 + 2] += (this.dPosA[i * 3 + 2] - this.dTail[i * 3 + 2]) * dTailK;
      if (this.dLife[i] <= 0 ||
          (this.dVelA[i * 3 + 1] < 0 && this.dPosA[i * 3 + 1] < this.dGround[i] + 0.05)) {
        this.dLife[i] = 0;
        this._hide(this.dRib, i);
        continue;
      }
      this._ribbon(this.dRib, i,
        this.dTail[i * 3], this.dTail[i * 3 + 1], this.dTail[i * 3 + 2],
        this.dPosA[i * 3], this.dPosA[i * 3 + 1], this.dPosA[i * 3 + 2], 0.12);
    }
    this.dRib.instanceMatrix.needsUpdate = true;

    // shrapnel: streaks stretched along velocity, guttering as they slow
    for (let i = 0; i < SHRAP_N; i++) {
      if (this.sLife[i] <= 0) continue;
      this.sLife[i] -= dt;
      const P = this.sPos[i], V = this.sVel[i];
      V.multiplyScalar(Math.pow(0.55, dt));
      V.y -= 14 * dt;
      P.addScaledVector(V, dt);
      if (this.sLife[i] <= 0 || (V.y < 0 && P.y < this.sGround[i] + 0.05)) {
        this.sLife[i] = 0;
        this._hide(this.shrap, i);
        continue;
      }
      const sp = V.length();
      this._d.copy(V).normalize();
      this._q.setFromUnitVectors(this._x, this._d);
      this._s.set(Math.max(0.3, sp * 0.09), 1, 1);
      this._m4.compose(P, this._q, this._s);
      this.shrap.setMatrixAt(i, this._m4);
    }
    this.shrap.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// GroundStamps — permanent scorch marks stamped on the ground at every blast.
// One InstancedMesh of flat quads with a charred radial texture; each stamp
// is placed for the rest of the stage (oldest recycled past the cap). Sits
// just above the surface with polygon offset so it never z-fights the road.
// ---------------------------------------------------------------------------

let _scorchTex = null;
function scorchTexture() {
  if (_scorchTex) return _scorchTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // dark charred centre fading to nothing, with an irregular sooty rim
  const grad = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(6,5,4,0.92)');
  grad.addColorStop(0.45, 'rgba(20,16,12,0.72)');
  grad.addColorStop(0.75, 'rgba(30,24,18,0.32)');
  grad.addColorStop(1, 'rgba(30,24,18,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  // ragged blast-splatter tendrils + ash flecks
  let s = 0x9e3779b9;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2;
    const r = S / 2 * (0.5 + rnd() * 0.5);
    g.strokeStyle = `rgba(8,6,5,${0.3 + rnd() * 0.4})`;
    g.lineWidth = 1 + rnd() * 2.5;
    g.beginPath();
    g.moveTo(S / 2, S / 2);
    g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    g.stroke();
  }
  // punch a soft transparent bite or two so it's not a perfect disc
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(S / 2 + (rnd() - 0.5) * S * 0.5, S / 2 + (rnd() - 0.5) * S * 0.5,
      6 + rnd() * 12, 0, Math.PI * 2);
    g.fill();
  }
  _scorchTex = new THREE.CanvasTexture(c);
  return _scorchTex;
}

export class GroundStamps {
  constructor(scene, max = 60) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2); // lie flat on the ground
    const mat = new THREE.MeshBasicMaterial({
      map: scorchTexture(), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._up = new THREE.Vector3(0, 1, 0);
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this.next = 0;
    this.count = 0;
    this.reset();
  }

  // lay a scorch at (x, groundY, z), flat, random yaw, sized by radius
  stamp(x, groundY, z, radius) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    this.count = Math.min(this.count + 1, this.max);
    this._q.setFromAxisAngle(this._up, Math.random() * Math.PI * 2);
    this._p.set(x, groundY + 0.05, z);
    this._s.set(radius, 1, radius);
    this._m4.compose(this._p, this._q, this._s);
    this.mesh.setMatrixAt(i, this._m4);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  reset() {
    this._m4.makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, this._m4);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.next = 0;
    this.count = 0;
  }
}

// ---------------------------------------------------------------------------
// SkidMarks — persistent rubber laid on the road by hard braking and
// powerslides. Each mark is one instanced flat quad stretched between the
// previous contact point and the current one, so a continuous slide draws a
// continuous stripe (curved through corners, segment by segment). Marks
// stay for the whole race; the oldest recycle past the cap.
// ---------------------------------------------------------------------------

export class SkidMarks {
  constructor(scene, max = 700) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0.5, 0, 0); // tail at origin, stretches +X
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.42, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._up = new THREE.Vector3(0, 1, 0);
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this.next = 0;
    this.last = null; // previous contact point of the current stripe
    this.reset();
  }

  // call every frame with the wheel contact point while skidding;
  // call breakStripe() when the skid ends so stripes don't join up
  addPoint(x, y, z, strength) {
    if (this.last) {
      const dx = x - this.last.x, dz = z - this.last.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) return;      // wait for enough travel
      if (len < 6) {              // teleport guard
        const i = this.next;
        this.next = (this.next + 1) % this.max;
        this._q.setFromAxisAngle(this._up, Math.atan2(-dz, dx));
        this._p.set(this.last.x, y + 0.035, this.last.z);
        this._s.set(len + 0.06, 1, 0.13 + strength * 0.08);
        this._m4.compose(this._p, this._q, this._s);
        this.mesh.setMatrixAt(i, this._m4);
        // darker rubber for harder slides
        this._c.setScalar(0.24 - strength * 0.16);
        this.mesh.setColorAt(i, this._c);
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      }
    }
    this.last = { x, z };
  }

  breakStripe() {
    this.last = null;
  }

  reset() {
    this._m4.makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, this._m4);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.next = 0;
    this.last = null;
  }
}
