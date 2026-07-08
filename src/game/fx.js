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
