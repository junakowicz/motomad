// ---------------------------------------------------------------------------
// The main menu's stage. Each circuit has a plate: a graded frame of the real
// track plus its depth (tools/plates.js). The plate is hung on a relief mesh
// built from that depth, so moving the camera gives true parallax, and the
// player's own bike stands in it, lit by a light probe taken on the spot.
//
// Space: the plate's anchor. Origin on the tarmac, +z down the road, so the
// camera at z = -3.9 has +x on its LEFT.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { SurfaceBakery } from '../game/surfaces.js';
import { shared } from '../game/materials.js';
import { createBikeMesh, applyGearVisuals } from '../game/bikeMesh.js';
import { RideBody } from '../game/ride.js';
import { getBike } from '../game/bikes.js';
import { ownedBikes } from '../game/career.js';
import { CUSTOMS } from '../game/customs.js';
import { styledColors, playerLook } from '../game/style.js';
import { gunModel, fittedBikeGun } from '../game/weapons.js';
import { fitPixels } from '../game/settings.js';
import { room, useLevel, levelOf } from '../game/detail.js';

const BASE = `${import.meta.env.BASE_URL}plates/`;
export const plateThumb = (id) => `${BASE}${id}-s.webp`;
export const plateFull = (id) => `${BASE}${id}.webp`;
let metaPromise = null;
const loadMeta = () => (metaPromise ||= fetch(`${BASE}plates.json`).then((r) => r.json()).catch((e) => { metaPromise = null; throw e; }));
const bitmap = (url, flip) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); })
  .then((b) => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));

// where the bike stands per menu page: sx = screen x (-1..1), dist metres
// from the lens, yaw off "facing us", fov, blur = background defocus
const VIEWS = {
  home: { sx: 0.36, dist: 3.75, yaw: -0.72, fov: 40, blur: 0.9, tilt: 0 },
  deploy: { sx: 0.46, dist: 5.9, yaw: -0.95, fov: 43, blur: 0.15, tilt: 0.035 },
  machine: { sx: 0.27, dist: 3.7, yaw: -1.15, fov: 38, blur: 2.4, tilt: -0.045 },
  season: { sx: 2.1, dist: 5.9, yaw: -0.95, fov: 43, blur: 2.4, tilt: 0.035 }, // two plates cover the page: the machine waits outside
  options: { sx: 0.62, dist: 3.5, yaw: -0.5, fov: 38, blur: 3.2, tilt: 0 },
};
const ROOM = { sport: 1, cross: 1.08, akira: 1.24 }; // longer machines stand further back
const LAMPS = { sport: [[0.083, 0.838, 0.91], [-0.083, 0.838, 0.91]], cross: [[0, 0.865, 0.72]], akira: [[0, 0.485, 1.14]] };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const NOISE = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }`;

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class MenuScene {
  constructor(mount, { light = false, calm = false, onFrame = null, onReady = null } = {}) {
    Object.assign(this, { mount, light, calm, onFrame, onReady }); useLevel(levelOf()); const rm = (this.rm = room());
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    this.prCap = Math.min(window.devicePixelRatio || 1, light ? 1.5 : 2, rm.pr);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.autoClear = false; r.setClearColor(0x050403);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(r.domElement);
    this.back = new THREE.Scene(); this.scene = new THREE.Scene(); this.front = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 1, 0.05, 1500);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.bakery = new SurfaceBakery(r, { size: light ? 256 : rm.bake });
    shared.grime.value = this.bakery.get('grime', { relief: 0.03, metres: 3 }).map;
    shared.keepAlpha.value = 1; shared.wet.value = 0; shared.dust.value.set(0x5c4f3e);
    this.cache = new Map(); this.view = 'home'; this.v = { ...VIEWS.home };
    this.mouse = new THREE.Vector2(); this.m = new THREE.Vector2(); this.spinV = 0; this.spin = 0; this.t = 0; this.flash = 0; this.push = 0; this.launching = false;
    this._lights(); this._ground(); this._air(); this._frameLayer(); this._wet(); this._blocks();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(mount); this.resize();
    this._move = (e) => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
    this._tilt = (e) => { if (e.gamma == null) return; const land = innerWidth > innerHeight; this.mouse.set(THREE.MathUtils.clamp((land ? e.beta : e.gamma) / 25, -1, 1), 0); };
    window.addEventListener('pointermove', this._move); if (light) window.addEventListener('deviceorientation', this._tilt);
    this._last = performance.now();
    r.setAnimationLoop(() => this.frame());
  }

  _lights() {
    const s = (this.sun = new THREE.DirectionalLight(0xffffff, 0)); s.castShadow = true;
    s.shadow.mapSize.setScalar(Math.min(this.light ? 1024 : 2048, this.rm.sun)); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.015; s.shadow.radius = 5;
    Object.assign(s.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 24 });
    // two studio lights nobody would find on that road: a soft key from the
    // menu side so the paint reads, and a cool kicker along the far edge
    this.key = new THREE.DirectionalLight(0xffe2c0, 0); this.kick = new THREE.DirectionalLight(0x9fc0ff, 0);
    this.scene.add(s, s.target, this.key, this.key.target, this.kick, this.kick.target);
  }

  _ground() {
    const g = (this.pad = new THREE.Group()); this.scene.add(g);
    this.catcher = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.5, depthWrite: false }));
    this.catcher.rotation.x = -Math.PI / 2; this.catcher.receiveShadow = true; this.catcher.renderOrder = 1;
    const ao = canvasTex(128, 256, (x, w, h) => { // contact: two tyre patches in a soft body shadow
      const blob = (cx, cy, rx, ry, a) => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const q = x.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.45, `rgba(0,0,0,${a * 0.55})`); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(-1, -1, 2, 2); x.restore(); };
      blob(w / 2, h / 2, w * 0.42, h * 0.48, 0.62); blob(w / 2, h * 0.22, w * 0.17, h * 0.13, 0.85); blob(w / 2, h * 0.78, w * 0.19, h * 0.14, 0.9);
    });
    this.ao = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.6), new THREE.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false, toneMapped: false }));
    this.ao.rotation.x = -Math.PI / 2; this.ao.position.y = 0.004; this.ao.renderOrder = 2;
    g.add(this.catcher, this.ao);
    this.bikes = new THREE.Group(); g.add(this.bikes);
    this.glowTex = canvasTex(256, 256, (x) => { const q = x.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.08, 'rgba(255,248,230,.75)'); q.addColorStop(0.25, 'rgba(255,225,180,.22)'); q.addColorStop(0.6, 'rgba(255,200,140,.05)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); });
    this.streakTex = canvasTex(512, 32, (x, w, h) => { const im = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = Math.abs(i / (w - 1) * 2 - 1), v = Math.abs(j / (h - 1) * 2 - 1); const a = Math.pow(1 - u, 2.6) * Math.exp(-v * v * 14); im.data.set([255, 236, 208, a * 255], (j * w + i) * 4); } x.putImageData(im, 0, 0); });
  }

  // ---- everything that floats ---------------------------------------------
  _air() {
    const N = this.light ? 160 : 420, seed = new Float32Array(N * 4), pos = new Float32Array(N * 3);
    for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uT: { value: 0 }, uPx: { value: 1 }, uC: { value: new THREE.Color() }, uK: { value: 1 }, uEmber: { value: 0 }, uWind: { value: new THREE.Vector3(0.3, 0.02, -0.1) } },
      vertexShader: `attribute vec4 seed; uniform float uT,uPx,uEmber; uniform vec3 uWind; varying float vA; varying float vS;
        void main(){ float r=seed.w; vec3 box=vec3(9.,3.6,10.);
          vec3 p=seed.xyz*box+uWind*uT*(.5+r)+vec3(sin(uT*.6+r*40.),sin(uT*.43+r*91.),cos(uT*.51+r*17.))*.12+vec3(0.,uEmber*uT*(.25+r*.5),0.);
          p=mod(p,box)-vec3(4.5,.15,3.4); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float z=max(-v.z,.05);
          float big=step(.94,r); float focus=clamp(abs(z-3.8)*.35,0.,1.5);
          gl_PointSize=min(uPx*(3.4+focus*5.+big*9.)*(1.6/z+.35),uPx*44.); vS=seed.x;
          vA=(1.-uEmber)*(.5/(1.+focus*3.+big*2.))+uEmber*(.95/(1.+focus)); vA*=smoothstep(.35,1.,z)*(.55+.45*sin(uT*(1.+r*3.)+r*60.)); }`,
      fragmentShader: `uniform vec3 uC; uniform float uK,uEmber; varying float vA,vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=mix(smoothstep(1.,.2,d),exp(-d*d*5.),uEmber); vec3 c=mix(uC,mix(vec3(1.,.28,.05),vec3(1.,.62,.2),vS),uEmber); gl_FragColor=vec4(c*a*vA*uK,1.); }`,
    }));
    this.motes.frustumCulled = false; this.front.add(this.motes);
    const R = this.light ? 260 : 700, rp = new Float32Array(R * 6), rs = new Float32Array(R * 8);
    for (let i = 0; i < R; i++) { const s = [Math.random(), Math.random(), Math.random(), Math.random()]; rs.set(s, i * 8); rs.set(s, i * 8 + 4); rp[i * 6 + 4] = 1; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('seed', new THREE.BufferAttribute(rs, 4));
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color(0x9fb2cc) } },
      vertexShader: `attribute vec4 seed; uniform float uT; varying float vA; void main(){ vec3 box=vec3(11.,5.,13.); float sp=8.5+seed.w*2.5; vec3 p=vec3(seed.x*box.x+uT*.5,mod(seed.y*box.y-uT*sp,box.y),seed.z*box.z); p.x=mod(p.x,box.x); p-=vec3(5.5,.3,3.); p.y+=position.y*.24; p.x-=position.y*.015; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; vA=(1.-position.y)*.5/(1.+max(-v.z-2.,0.)*.12)*smoothstep(.4,1.2,-v.z); }`,
      fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vA; void main(){ gl_FragColor=vec4(uC*vA*uK,1.); }',
    }));
    this.rain.frustumCulled = false; this.front.add(this.rain);
    // slow banks of haze between the layers of the plate and behind the bike
    this.haze = [[26, 0.22, 60], [11, 0.17, 30], [5.4, 0.1, 15]].map(([z, a, w], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { uT: { value: i * 31 }, uC: { value: new THREE.Color() }, uA: { value: a }, uK: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `${NOISE} varying vec2 vUv; uniform float uT,uA,uK; uniform vec3 uC; void main(){ vec2 p=vUv*vec2(5.,1.7); float n=fbm(p+vec2(uT*.035,uT*.006)+fbm(p*1.7-uT*.02)*.8); float e=smoothstep(0.,.25,vUv.x)*smoothstep(1.,.75,vUv.x)*smoothstep(0.,.22,vUv.y)*pow(smoothstep(1.,.1,vUv.y),1.4); gl_FragColor=vec4(uC,smoothstep(.32,.95,n)*e*uA*2.*uK); }`,
      }));
      m.position.set(0, w * 0.105, z); m.rotation.y = Math.PI; m.renderOrder = 10 + i; this.back.add(m); return m;
    });
    const add = (tex, o) => new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, ...o }));
    this.sunGlow = add(this.glowTex, { opacity: 0 }); this.sunStreak = add(this.streakTex, { opacity: 0 }); this.sunGlow.renderOrder = 20; this.sunStreak.renderOrder = 21;
    this.back.add(this.sunGlow, this.sunStreak); this.addSprite = add;
  }

  // out-of-focus wreckage hanging right in front of the lens
  _frameLayer() {
    const soft = (w, h, k, draw) => canvasTex(w, h, (x) => { const s = document.createElement('canvas'); s.width = w / k; s.height = h / k; const c = s.getContext('2d'); c.scale(1 / k, 1 / k); draw(c, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h); });
    const cables = soft(1024, 512, 7, (c, w, h) => {
      c.strokeStyle = '#000'; c.lineCap = 'round';
      const hang = (x0, y0, x1, y1, sag, lw) => { c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); c.stroke(); };
      hang(120, -20, 1060, 40, 190, 13); hang(330, -20, 1060, 150, 150, 8); hang(560, -20, 1060, -10, 330, 10); hang(700, -20, 1060, 250, 60, 17);
      for (let i = 0; i < 26; i++) { const x = 380 + i * 25, y = 60 + Math.sin(i * 1.9) * 40, l = 40 + ((i * 53) % 130); c.lineWidth = 3 + (i % 3) * 2; c.beginPath(); c.moveTo(x, y - 60); c.quadraticCurveTo(x + 14, y + l * 0.5, x - 6 + (i % 5) * 4, y + l); c.stroke(); c.fillStyle = '#000'; for (let j = 0; j < 5; j++) { c.beginPath(); c.ellipse(x + ((j * 37 + i * 11) % 24) - 12, y + (l * j) / 5, 11, 6, j + i, 0, 7); c.fill(); } }
    });
    const weeds = soft(1024, 512, 9, (c, w, h) => {
      c.strokeStyle = '#000'; c.fillStyle = '#000'; c.lineCap = 'round';
      for (let i = 0; i < 90; i++) { const x = 330 + ((i * 97) % 720), l = 70 + ((i * 61) % 210) * (x / 1050), b = ((i * 29) % 110) - 40; c.lineWidth = 5 + (i % 4) * 3; c.beginPath(); c.moveTo(x, h + 20); c.quadraticCurveTo(x + b * 0.2, h - l * 0.6, x + b, h - l); c.stroke(); }
      c.beginPath(); c.moveTo(520, h + 10); c.lineTo(640, h - 60); c.lineTo(800, h - 86); c.lineTo(930, h - 150); c.lineTo(1040, h - 130); c.lineTo(1040, h + 10); c.fill();
      c.lineWidth = 15; c.beginPath(); c.moveTo(880, h); c.lineTo(850, h - 260); c.lineTo(800, h - 300); c.stroke(); c.lineWidth = 11; c.beginPath(); c.moveTo(950, h); c.lineTo(985, h - 330); c.stroke();
    });
    this.frames = [cables, weeds].map((map, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.93, color: 0x0a0806, depthTest: false, depthWrite: false, toneMapped: false })); m.renderOrder = 40 + i; this.front.add(m); return m; });
  }

  // standing water: the bike again, upside down, smeared by the road
  _wet() {
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
    this.wetMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { tM: { value: this.mirror.texture }, uFoot: { value: 0 }, uK: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `${NOISE} varying vec2 vUv; uniform sampler2D tM; uniform float uFoot,uK,uT; void main(){ float d=max(uFoot-vUv.y,0.); vec2 q=vUv*vec2(150.,46.); vec2 w=vec2(vn(q+uT*.5)-.5,vn(q*1.4-uT*.7)-.5)*(.003+d*.035);
        vec4 s=vec4(0.); for(int i=0;i<7;i++){ float o=(float(i)-3.)/3.; s+=texture2D(tM,vUv+w+vec2(o*.0016,o*.016*(.25+d*4.))); } s/=7.; float pud=smoothstep(.25,.6,fbm(vUv*vec2(9.,16.))); float a=s.a*uK*(.3+.7*pud)*(1.-smoothstep(0.,.5,d));
        gl_FragColor=vec4(s.rgb/max(s.a,.01)*2.4+.002,min(a,.9));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.wetMat); q.frustumCulled = false; this.pool = new THREE.Scene(); this.pool.add(q);
  }
  // a machine that is not yours yet: the bike and its shadow drawn a few dozen
  // rows high, so you get its size and its colours and have to guess the rest.
  // Paid for, it sharpens step by step (this.reveal runs 0..1).
  _blocks() {
    this.pix = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.pixMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tM: { value: this.pix.texture } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tM; void main(){ vec4 s=texture2D(tM,vUv); if(s.a<.004) discard; gl_FragColor=vec4(s.rgb/s.a,s.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=s.a; }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pixMat); q.frustumCulled = false; this.wall = new THREE.Scene(); this.wall.add(q);
  }
  _hidden(cam) {
    const r = this.renderer, h = Math.round((cam.aspect < 0.9 ? 60 : 44) * 2 ** Math.floor(this.reveal * 5)), w = Math.max(4, Math.round(h * cam.aspect)); if (this.pix.height !== h || this.pix.width !== w) this.pix.setSize(w, h);
    r.setClearAlpha(0); r.setRenderTarget(this.pix); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); r.setClearAlpha(1); r.render(this.wall, cam);
  }
  _reflect(cam) {
    const r = this.renderer, hide = [this.catcher, this.ao, ...this.lamps.flatMap((l) => [l.s])]; for (const o of hide) o.visible = false;
    this.bikes.scale.y = -1; r.shadowMap.autoUpdate = false; r.setClearAlpha(0); r.setRenderTarget(this.mirror); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); r.setClearAlpha(1); r.shadowMap.autoUpdate = true;
    this.bikes.scale.y = 1; this.bikes.updateMatrixWorld(true); for (const o of hide) o.visible = true;
    this.wetMat.uniforms.uT.value = this.t; this.wetMat.uniforms.uFoot.value = this.pad.position.clone().project(cam).y * 0.5 + 0.5 + 0.06; r.render(this.pool, cam);
  }

  // ---- plates ----------------------------------------------------------------
  async _plate(id) {
    if (this.cache.has(id)) { const p = this.cache.get(id); this.cache.delete(id); this.cache.set(id, p); return p; }
    const meta = (await loadMeta())[id];
    const [col, dep, env] = await Promise.all([bitmap(plateFull(id), true), bitmap(`${BASE}${id}-d.png`, true), bitmap(`${BASE}${id}-e.png`, false)]);
    if (this.dead) return null;
    const tex = (im, o) => { const t = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = false; Object.assign(t, o); t.needsUpdate = true; return t; };
    const map = tex(col, { anisotropy: 4 }), depth = tex(dep, { generateMipmaps: false, minFilter: THREE.LinearFilter });
    // probe: undo the square-root encoding, hand it to three as linear light
    const cv = document.createElement('canvas'); cv.width = env.width; cv.height = env.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(env, 0, 0);
    const src = cx.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height, f = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 4; for (let c = 0; c < 3; c++) f[b + c] = half((src[a + c] / 255) ** 2 * 9); f[b + 3] = half(1); }
    const eq = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.HalfFloatType); eq.mapping = THREE.EquirectangularReflectionMapping; eq.minFilter = eq.magFilter = THREE.LinearFilter; eq.wrapS = THREE.RepeatWrapping; eq.needsUpdate = true;
    const envRT = this.pmrem.fromEquirectangular(eq); eq.dispose();
    const cam = new THREE.PerspectiveCamera(); cam.position.fromArray(meta.eye); cam.lookAt(...meta.look); cam.updateMatrixWorld();
    // is the sun actually visible in the picture?
    const sunP = new THREE.Vector3().fromArray(meta.sunDir).multiplyScalar(400).add(cam.position), q = sunP.clone().applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
    const tn = Math.tan(THREE.MathUtils.degToRad(meta.fov / 2)); let sunOn = 0;
    if (q.z < 0) { const u = 0.5 + q.x / -q.z / tn / meta.aspect / 2, v = 0.5 - q.y / -q.z / tn / 2; if (u > 0.01 && u < 0.99 && v > -0.05 && v < 0.99) { const s = document.createElement('canvas'); s.width = 120; s.height = 58; const sx = s.getContext('2d', { willReadFrequently: true }); sx.drawImage(col, 0, 0, 120, 58); const px = sx.getImageData(Math.floor(u * 119), 57 - Math.floor(Math.max(v, 0.02) * 57), 1, 1).data; sunOn = THREE.MathUtils.smoothstep((px[0] + px[1] + px[2]) / 765, 0.72, 0.95); } }
    const gx = this.light ? 180 : 300, gy = this.light ? 88 : 146, geo = new THREE.PlaneGeometry(1, 1, gx, gy);
    const mat = new THREE.ShaderMaterial({
      transparent: true, toneMapped: false, side: THREE.DoubleSide, defines: { TAPS: this.light ? 9 : 22 },
      uniforms: { tC: { value: map }, tD: { value: depth }, uTan: { value: new THREE.Vector2(tn * meta.aspect, tn) }, uNear: { value: meta.near }, uMix: { value: 0 }, uBlur: { value: 0 }, uDim: { value: 1 }, uSeed: { value: Math.random() * 50 } },
      vertexShader: `uniform sampler2D tD; uniform vec2 uTan; uniform float uNear; varying vec2 vUv; varying float vD;
        void main(){ vec2 u=(uv-.5)*1.14+.5; vUv=u; float d=texture2D(tD,clamp(u,.002,.998)).x; vD=d; float z=min(uNear/max(d,.0033),600.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4((u.x*2.-1.)*uTan.x*z,(u.y*2.-1.)*uTan.y*z,-z,1.); }`,
      fragmentShader: `${NOISE} uniform sampler2D tC; uniform float uMix,uBlur,uDim,uSeed; varying vec2 vUv; varying float vD;
        void main(){ float far=1.-smoothstep(.0,.42,vD); float b=uBlur*far; vec2 px=max(abs(dFdx(vUv)),abs(dFdy(vUv)))*vec2(2400.,1170.); float lod=max(log2(max(px.x,px.y)),0.); vec3 c=texture2D(tC,vUv,b*.7).rgb;
          if(b>.35){ vec2 r=vec2(.00072,.00148)*b*1.9; float w=1.; vec3 s=c; for(int i=0;i<TAPS;i++){ float a=float(i)*2.39996,k=sqrt((float(i)+.7)/float(TAPS)); vec3 t=texture2DLodEXT(tC,vUv+vec2(cos(a),sin(a))*r*k*2.4,max(lod,1.2+b*.85)).rgb; float g=1.+dot(t,t)*1.6; s+=t*g; w+=g; } c=s/w; }
          // far things arrive first, the road under the bike last
          float n=fbm(vUv*vec2(15.,7.)+uSeed)*.55+vD*.5+(1.-vUv.y)*.12; float e=uMix*1.3-n; float a=smoothstep(0.,.09,e); if(a<.004) discard;
          c+=vec3(1.,.5,.18)*smoothstep(.09,.0,abs(e-.045))*(1.-step(.999,uMix))*.55;
          gl_FragColor=vec4(c*uDim,a); }`,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.matrixAutoUpdate = false; mesh.matrix.copy(cam.matrixWorld); mesh.matrixWorldNeedsUpdate = true; mesh.frustumCulled = false;
    const p = { id, meta, mesh, mat, map, depth, envRT, cam, sunP, sunOn };
    this.renderer.initTexture(map); this.cache.set(id, p);
    for (const [k, o] of this.cache) { if (this.cache.size <= 5) break; if (o !== this.cur && o !== this.next && o !== p) { this._drop(o); this.cache.delete(k); } }
    return p;
  }
  _drop(p) { this.back.remove(p.mesh); p.map.dispose(); p.depth.dispose(); p.envRT.dispose(); p.mat.dispose(); p.mesh.geometry.dispose(); p.map.image.close?.(); }

  async setTrack(id) {
    if (this.want === id) return; this.want = id;
    let p; try { p = await this._plate(id); } catch (e) { console.warn('menu plate', id, e); if (this.want === id) this.want = null; this.onReady?.(); return; }
    if (this.dead || !p || this.want !== id) return;
    if (this.next && this.next !== p) this._settle();
    if (p === this.cur) return;
    // each plate is its own world: the newcomer must not be cut by the old depth
    p.mesh.onBeforeRender = (r) => r.clearDepth(); this.back.add(p.mesh); p.mesh.renderOrder = 1; p.mat.uniforms.uMix.value = 0; this.next = p; this.swapped = false;
    if (!this.cur) { this._relight(p); this._settle(); this.onReady?.(); }
  }
  _settle() { // the incoming plate becomes the picture
    const p = this.next; if (!p) return; if (!this.swapped) this._relight(p);
    if (this.cur && this.cur !== p) this.back.remove(this.cur.mesh);
    p.mat.uniforms.uMix.value = 1; p.mesh.renderOrder = 0; this.cur = p; this.next = null;
  }
  _relight(p) {
    this.swapped = true; const { meta } = p, day = !meta.night;
    this.scene.environment = p.envRT.texture; this.scene.environmentIntensity = day ? 1 : 1.5;
    this.renderer.toneMappingExposure = Math.min(meta.exposure, 2.4) * 0.58;
    const ex = 1 / this.renderer.toneMappingExposure; // studio lights hold their look whatever the plate's exposure
    this.sunDir = new THREE.Vector3().fromArray(meta.sunDir); if (this.sunDir.y < 0.28) this.sunDir.setY(0.28).normalize();
    this.sun.color.setRGB(...meta.sun); this.sun.intensity = meta.sunK * (day ? 0.25 + 1.35 * meta.lit : 2.6);
    this.catcher.material.opacity = day ? 0.18 + 0.44 * meta.lit : 0.4;
    const fog = new THREE.Color(meta.fog); this.key.intensity = (day ? 1.25 : 2.9) * ex; this.key.color.set(0xffe6cc).lerp(fog, 0.25);
    this.kick.intensity = (day ? 1.5 : 2.2) * ex; this.kick.color.set(day ? 0xb8ccff : 0xff4fa0);
    for (const h of this.haze) { h.material.uniforms.uC.value.setRGB(...fog.clone().convertLinearToSRGB().toArray(), THREE.LinearSRGBColorSpace); h.material.uniforms.uK.value = day ? 1 : 0.75; }
    const U = this.motes.material.uniforms, air = meta.air; U.uEmber.value = air === 'embers' ? 1 : 0; U.uK.value = air === 'rain' ? 0.12 : day ? 0.85 : 0.3; U.uC.value.setRGB(...meta.sun.map((x) => 0.35 + x * 0.65), THREE.LinearSRGBColorSpace);
    if (air === 'sand') U.uWind.value.set(-1.7, 0.05, -0.3); else if (air === 'ash') U.uWind.value.set(-0.25, -0.22, -0.05); else U.uWind.value.set(-0.28, 0.015, -0.1);
    this.rain.material.uniforms.uK.value = air === 'rain' ? 1 : 0; this.wetMat.uniforms.uK.value = air === 'rain' ? (day ? 0.5 : 1) : 0; this.accent = meta;
    this.sunGlow.position.copy(p.sunP); this.sunStreak.position.copy(p.sunP); this.sunGlow.scale.setScalar(230); this.sunStreak.scale.set(560, 11, 1); this.sunK = p.sunOn;
    this.sunGlow.material.color.setRGB(...meta.sun); this.sunStreak.material.color.setRGB(...meta.sun);
  }

  // ---- the bike ----------------------------------------------------------------
  setBike(bikeId, { career, arsenal, style }) {
    if (this.pm) { this.bikes.remove(this.pm.group); const mats = new Set(); this.pm.group.traverse((o) => { o.geometry?.dispose(); if (o.material && !o.isSprite) mats.add(o.material); }); mats.forEach((m) => m.dispose?.()); }
    const b = getBike(bikeId), mine = ownedBikes(career).includes(b), same = this.bikeId === b.id; this.reveal = !mine ? 0 : same && this.reveal < 1 ? 0.01 : 1; this.locked = !mine; this.bikeId = b.id;
    const st = b.style, pm = (this.pm = createBikeMesh(styledColors(b.colors), st, 7, playerLook()));
    applyGearVisuals(pm, { weaponId: gunModel(arsenal.owned[arsenal.equipped] ? arsenal.equipped : 'pistol'), armourLvl: career.upgrades.armour, engineLvl: career.upgrades.engine, upgrades: career.upgrades, auto: fittedBikeGun(arsenal) });
    pm.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.room = CUSTOMS[st]?.room || ROOM[st] || 1; this.lamps = (CUSTOMS[st]?.lamps || LAMPS[st] || LAMPS.sport).map((p) => { const g = this.addSprite(this.glowTex, { color: 0xfff0d2 }), s = this.addSprite(this.streakTex, { color: 0xffe2b0 }); g.position.fromArray(p); s.position.fromArray(p); g.position.z += 0.03; s.position.z += 0.03; pm.group.add(g, s); g.renderOrder = 30; s.renderOrder = 31; return { g, s }; });
    this.ride = new RideBody(pm); this.bikes.add(pm.group); this.roll = this.pmSeen ? 2.6 : 0; this.pmSeen = true; this.settle = 0;
    for (let i = 0; i < 40; i++) this._pose(0.1); // settled before anyone sees it
  }
  _pose(dt) {
    const pm = this.pm, r = pm.rider, moving = Math.min(1, this.roll * 1.2), br = Math.sin(this.t * 1.7);
    const yaw = this._yaw ?? 0, look = THREE.MathUtils.clamp(-this.m.x * 0.5 - Math.sin(yaw) * 0.45, -0.75, 0.75); // the rider watches the cursor
    pm.group.updateMatrixWorld(); r.group.position.y = br * 0.0015;
    this.ride.update(dt, { speed: this.launching ? 9 : moving * 4, lean: 0, yaw: 0, steer: 0, top: 65, onRoad: true, throttle: this.launching ? 1 : 0, look, want: 0 });
  }

  setView(name) { if (VIEWS[name]) { this.view = name; if (name !== 'machine') { this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)); } } }
  drag(dx) { this.spinV = THREE.MathUtils.clamp(dx * 0.12, -2.4, 2.4); this.spin += dx * 0.009; this.dragT = 1.6; }
  launch() { this.launching = true; this.flash = 1; }

  // the dial on the settings page has moved
  setDetail() { const rm = (this.rm = room()), s = this.sun.shadow; this.prCap = Math.min(window.devicePixelRatio || 1, this.light ? 1.5 : 2, rm.pr); s.map?.dispose(); s.map = null; s.mapSize.setScalar(Math.min(this.light ? 1024 : 2048, rm.sun)); this.resize(); }

  resize() {
    const w = this.mount.clientWidth || innerWidth, h = this.mount.clientHeight || innerHeight;
    fitPixels(this.renderer, h, this.prCap); this.renderer.setSize(w, h); this._mirrorSize(); this.cam.aspect = w / h; this.motes.material.uniforms.uPx.value = this.renderer.getPixelRatio() * h / 900;
  }

  _mirrorSize() { // a puddle must not give away what the blocks hide
    const w = this.mount.clientWidth || innerWidth, h = this.mount.clientHeight || innerHeight, k = this.reveal < 1 ? 44 / h : 0.5, W = Math.round(w * k), H = Math.round(h * k); if (this.mirror.width !== W || this.mirror.height !== H) this.mirror.setSize(W, H);
  }

  frame(step) {
    const now = performance.now(); if (step == null && now - this._last < this.rm.gap) return; const dt = step ?? Math.min(0.05, (now - this._last) / 1000); this._last = now; this.t += dt;
    if (!this.cur || !this.pm) return;
    const v = this.v, V = VIEWS[this.view], cam = this.cam, asp = cam.aspect, tall = asp < 0.9;
    for (const k in V) v[k] = damp(v[k], V[k], 3.4, dt);
    const k = this.calm ? 0.25 : 1; this.m.x = damp(this.m.x, this.mouse.x * k, 3.2, dt); this.m.y = damp(this.m.y, this.mouse.y * k, 3.2, dt);
    const P = this.cur, idle = this.calm ? 0 : 1, dx = this.m.x + Math.sin(this.t * 0.21) * 0.3 * idle, dy = this.m.y + Math.sin(this.t * 0.31) * 0.22 * idle;
    const pushed = this.push; this.push = damp(this.push, this.launching ? 1 : 0, 2.2, dt);
    // the lens: never wider than the plate, a hand's width of travel
    const tMax = Math.min(Math.tan(THREE.MathUtils.degToRad(v.fov / 2)), 0.745 / asp, tall ? 0.3 : 9);
    if (tall) cam.setViewOffset(asp * 100, 100, 0, 19, asp * 100, 100); else if (cam.view) cam.clearViewOffset(); // upright: lift the picture clear of the board
    cam.fov = THREE.MathUtils.radToDeg(Math.atan(tMax)) * 2 * (1 - this.push * 0.16); cam.updateProjectionMatrix();
    cam.position.copy(P.cam.position); cam.quaternion.copy(P.cam.quaternion);
    cam.translateX(dx * 0.3); cam.translateY(-dy * 0.1); cam.rotateY(dx * 0.022 * (asp > 1.9 ? 0.6 : 1)); cam.rotateX(v.tilt * 0.6 - dy * 0.008); cam.updateMatrixWorld();
    // stand the bike at its mark on the screen
    const base = P.cam, fx = new THREE.Vector3(0, 0, -1).applyQuaternion(base.quaternion).setY(0).normalize(), rx = new THREE.Vector3(1, 0, 0).applyQuaternion(base.quaternion);
    const sx = tall ? v.sx * 0.12 : v.sx * Math.min(1, 0.55 + asp * 0.28), dist = v.dist * this.room * (tall ? 1.8 : asp < 1.3 ? 1.14 : 1);
    this.pad.position.copy(base.position).setY(0).addScaledVector(fx, dist).addScaledVector(rx, sx * dist * tMax * asp);
    if ((this.dragT = (this.dragT || 0) - dt) < 0 && this.view !== 'machine') this.spin = damp(this.spin, 0, 2.5, dt);
    this.spin += this.spinV * dt * (this.dragT < 1.55 ? 1 : 0); this.spinV *= Math.exp(-dt * 2.6);
    this._yaw = v.yaw + this.spin; const yaw = Math.PI + this._yaw, g = this.pm.group;
    const [wf, wr] = this.pm.wheels, { rf, rr } = this.pm.rig; let gone = this.launching ? (this.push - pushed) * 1.1 : 0; // metres rolled this frame
    if (this.roll > 0.001) { const o = this.roll; this.roll = damp(this.roll, 0, 3.6, dt); gone += o - this.roll; this.settle = Math.min(0.05, (o - this.roll) * 1.2); } else this.settle = damp(this.settle, 0, 6, dt);
    g.rotation.y = yaw; g.rotation.x = this.settle * 0.5; g.rotation.z = -0.045 * (1 - Math.min(1, this.roll)) * (this.launching ? 0 : 1);
    const back = this.roll + this.push * -1.1 * (this.launching ? 1 : 0); g.position.set(-Math.sin(yaw) * back, 0, -Math.cos(yaw) * back);
    if (this.launching) { g.position.y = Math.sin(this.t * 90) * 0.0025; }
    wf.rotation.x += gone / rf; wr.rotation.x += Math.max(gone / rr, this.launching ? dt * 40 : 0); // the front follows the road, the rear breaks loose
    this.ao.position.x = g.position.x; this.ao.position.z = g.position.z; this.ao.rotation.set(-Math.PI / 2, 0, yaw);
    this._pose(dt); shared.time.value = this.t;
    const c = this.pad.position; this.sun.position.copy(this.sunDir).multiplyScalar(9).add(c); this.sun.target.position.copy(c);
    this.key.position.copy(c).addScaledVector(rx, -3.2).addScaledVector(fx, -3).setY(3.1); this.key.target.position.copy(c).setY(0.6);
    this.kick.position.copy(c).addScaledVector(rx, 4).addScaledVector(fx, 2.6).setY(2.2); this.kick.target.position.copy(c).setY(0.6);
    // lamps bloom when they look at you
    this.flash = damp(this.flash, 0, 1.6, dt); const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), to = cam.position.clone().sub(c).setY(0).normalize(), face = Math.max(0, fwd.dot(to));
    const lk = Math.pow(face, 5) * (0.55 + 0.04 * Math.sin(this.t * 31) * Math.sin(this.t * 7)) + this.flash * 0.9 * face;
    for (const { g: q, s } of this.lamps) { q.scale.setScalar(0.34 + lk * 0.85 + this.flash * 1.6); q.material.opacity = lk; s.scale.set(1.1 + lk * 1.6 + this.flash * 3, 0.035 + lk * 0.03, 1); s.material.opacity = lk * 0.75; }
    // plate dissolve
    if (this.next) { const u = this.next.mat.uniforms.uMix; u.value = Math.min(1, u.value + dt / 0.95); if (u.value > 0.45 && !this.swapped) this._relight(this.next); if (u.value >= 1) this._settle(); }
    for (const p of [this.cur, this.next]) if (p) p.mat.uniforms.uBlur.value = v.blur;
    const sunA = this.sunK * (0.2 + 0.05 * Math.sin(this.t * 0.9)); this.sunGlow.material.opacity = damp(this.sunGlow.material.opacity, sunA, 4, dt); this.sunStreak.material.opacity = this.sunGlow.material.opacity * 0.9;
    for (const h of this.haze) h.material.uniforms.uT.value += dt;
    this.motes.material.uniforms.uT.value = this.t; this.rain.material.uniforms.uT.value = this.t;
    // wreckage frame, pinned to the still camera so it slides against everything
    const fh = 2 * tMax * 1.05, fw = fh * asp; this.frames.forEach((m, i) => { const s = Math.min(fw * 0.62, fh * 1.7); m.scale.setScalar(s); m.quaternion.copy(base.quaternion); m.position.copy(base.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(base.quaternion), 1.05).addScaledVector(rx, fw / 2 - s * 0.36).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(base.quaternion), i ? -fh / 2 + s * 0.13 : fh / 2 - s * 0.1); m.rotateZ(Math.sin(this.t * 0.5 + i) * 0.006); m.visible = !tall; });
    if (!this.locked && this.reveal < 1) this.reveal = Math.min(1, this.reveal + dt / 1.1); this._mirrorSize();
    const r = this.renderer; r.clear(); r.render(this.back, cam); if (this.wetMat.uniforms.uK.value) this._reflect(cam); r.clearDepth(); if (this.reveal < 1) this._hidden(cam); else r.render(this.scene, cam); r.render(this.front, cam);
    this.onFrame?.(dx, dy);
  }

  dispose() {
    this.dead = true; this.renderer.setAnimationLoop(null); this.ro.disconnect();
    window.removeEventListener('pointermove', this._move); window.removeEventListener('deviceorientation', this._tilt);
    for (const p of this.cache.values()) this._drop(p); this.cache.clear();
    for (const s of [this.back, this.scene, this.front]) s.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose?.(); m.dispose?.(); } });
    this.mirror.dispose(); this.wetMat.dispose(); this.pix.dispose(); this.pixMat.dispose(); this.bakery.dispose(); this.pmrem.dispose(); shared.grime.value = null;
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
