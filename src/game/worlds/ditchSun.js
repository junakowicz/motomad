import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import { grunge, lam, shared } from '../materials.js';
import { fbm } from '../terrain.js';
import { R, Q, clamp, lerp, ss, tint, mix, rng } from './ditchLib.js';

// ---------------------------------------------------------------------------
// The machine at the middle of MIRROR SEA: ten thousand mirrors that show the
// real sky, the tower they are aimed at, and the light between the two.
// ---------------------------------------------------------------------------
export const WHITE = [0.86, 0.84, 0.8], ALU = [0.66, 0.67, 0.67], FRAME = [0.5, 0.52, 0.53], SAND = hex(0xd2bf98), CLEAN = [0.5, 0.05, 0.12, 0], FOIL = [0.34, 0.7, 0.06, 0], PAINT = [0.55, 0.12, 0.3, 0];

// two skins for what was never let go: painted white, and wrapped in foil. Boxes in them wear their own colour on top
export function clean(z) { const K = z.k; if (K.mats.white) return; K.mats.white = lam({ vertexColors: true, roughness: 0.6, metalness: 0.02 }, { amt: 0.34, rust: 0.02, dust: 0.3, bump: 0.004 }); K.mats.foil = lam({ vertexColors: true, roughness: 0.3, metalness: 0.7 }, { amt: 0.26, rust: 0.01, dust: 0.25, bump: 0.004 }); const box = K.box; K.box = function (m, w, h, d, o = {}) { return box.call(this, m, w, h, d, (m === 'white' || m === 'foil') && !o.capCol ? { ...o, capCol: o.col } : o); }; }

// pour something through the kit, but keep the geometry instead of letting it join the stretch
export function own(z, fn) {
  const K = z.k, key = K.key, M = K.M.clone(); K.key = 'own'; K.M.identity(); fn(K); K.key = key; K.M.copy(M); const b = K.chunks.get('own|kit'); K.chunks.delete('own|kit'); const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.pos.done(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nor.done(), 3)); g.setAttribute('color', new THREE.BufferAttribute(b.col.done(), 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(b.surf.done(), 4)); z.t.disposables.push(g); return g;
}
const join = (parts) => { const g = new THREE.BufferGeometry(), N = parts.reduce((n, p) => n + p.g.attributes.position.count, 0); for (const [k, w] of [['position', 3], ['normal', 3], ['color', 3], ['aSurf', 4]]) { const a = new Float32Array(N * w); let o = 0; for (const p of parts) { a.set(p.g.attributes[k].array, o); o += p.g.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, w)); } const f = new Float32Array(N); let o = 0; for (const p of parts) { f.fill(p.k, o, o + p.g.attributes.position.count); o += p.g.attributes.position.count; } g.setAttribute('aPart', new THREE.BufferAttribute(f, 1)); return g; };

// ---- one mirror ------------------------------------------------------------
export const HUB = 5.1, MW = 12, MH = 9;
// parts: 0 stands still, 1 turns with the glass, 2 is the glass (its colour is where on the glass we are)
function mirror(z, near) {
  const P = (k, fn) => ({ k, g: own(z, fn) }), a = MW / 2, b = MH / 2, D = 0.95;
  const glass = P(2, (K) => { K.quad('kit', [-a, -b, D + 0.09], [a, -b, D + 0.09], [a, b, D + 0.09], [-a, b, D + 0.09], [1, 1, 1], CLEAN); }); const c = glass.g.attributes.color, p = glass.g.attributes.position; for (let i = 0; i < p.count; i++) c.setXYZ(i, p.getX(i) / MW + 0.5, p.getY(i) / MH + 0.5, 0);
  const turn = P(1, (K) => {
    const F = { col: FRAME, surf: PAINT }, back = [0.74, 0.76, 0.77]; K.quad('kit', [a, -b, D], [-a, -b, D], [-a, b, D], [a, b, D], back, PAINT);
    for (const [A, B] of [[[-a, -b], [a, -b]], [[a, -b], [a, b]], [[a, b], [-a, b]], [[-a, b], [-a, -b]]]) K.quad('kit', [A[0], A[1], D], [B[0], B[1], D], [B[0], B[1], D + 0.09], [A[0], A[1], D + 0.09], [0.7, 0.7, 0.68], CLEAN);
    if (!near) { K.box('kit', MW * 0.94, 0.5, 0.5, { y: -0.25, z: 0.2, ...F, ao: 1 }); for (const x of [-a * 0.55, a * 0.55]) K.box('kit', 0.14, MH * 0.9, 0.55, { x, y: -b * 0.9, z: 0.65, ...F, ao: 1, caps: false }); return; }
    K.beam([-a * 0.95, 0, 0], [a * 0.95, 0, 0], 0.62, { round: 8, ...F }); for (const x of [-0.92, -0.46, 0.46, 0.92]) { const X = x * a; K.beam([X, -b * 0.94, D - 0.12], [X, b * 0.94, D - 0.12], 0.13, F); K.beam([X, -b * 0.62, D - 0.55], [X, b * 0.62, D - 0.55], 0.1, F); for (const s of [-1, 1]) { K.beam([X, s * b * 0.94, D - 0.12], [X, s * b * 0.62, D - 0.55], 0.1, F); K.beam([X, s * b * 0.62, D - 0.55], [X, 0, 0], 0.1, F); K.beam([X, s * b * 0.4, D - 0.12], [X, s * b * 0.2, D - 0.55], 0.08, F); } }
    for (const y of [-0.8, -0.4, 0.4, 0.8]) K.box('kit', MW * 0.98, 0.12, 0.1, { y: y * b, z: D - 0.07, ...F, ao: 1 }); K.box('kit', 1.0, 0.9, 0.9, { y: -0.5, z: -0.35, col: tint(FRAME, 0.7), surf: PAINT }); K.box('kit', 0.5, 0.34, 0.7, { x: 0.7, y: -0.2, z: -0.4, col: hex(0x8a6a20), surf: PAINT });
  });
  const foot = P(0, (K) => { const h = HUB + 3; if (!near) { K.box('kit', 0.62, h + 14.7, 0.62, { y: -18, col: WHITE, surf: CLEAN, caps: false }); return; } K.cyl('kit', 0.42, 0.34, h - 0.4, 10, { y: -3, col: WHITE, surf: CLEAN }); K.cyl('kit', 1.05, 1.0, 9.32, 12, { y: -9, col: COL.concL }); K.lathe('kit', [[0.6, 0], [0.6, 0.12]], 10, { y: 0.32, col: FRAME, surf: PAINT }); K.box('kit', 0.6, 1.0, 0.36, { x: 0, y: 0.9, z: -0.5, col: WHITE, surf: CLEAN }); K.box('kit', 0.09, 0.09, 0.03, { x: 0.14, y: 1.7, z: -0.7, col: [0.2, 0.9, 0.5], surf: [0.5, 0, 0, 4] }); K.beam([0.2, 0.9, -0.5], [0.3, 0.1, -1.3], 0.07, { col: COL.black, surf: S.rubber }); });
  return join([glass, turn, foot]);
}

// aAim: tilt of the glass from upright, its place in the slow drift, dirt, what is missing
const MOVE = `attribute float aPart; attribute vec4 aAim; uniform float uTime; varying vec4 vAim; varying vec3 vGl; varying vec3 vMN, vMU, vMX; varying float vPart;
  float aimed(){ vec3 o=instanceMatrix[3].xyz; float w=sin(dot(o.xz,vec2(.0071,.0093))-uTime*.11); w=smoothstep(.93,1.,w); return aAim.x+(.022*sin(uTime*.16+aAim.y*6.283)+.30*w)*(1.-aAim.w*.8); }
  vec3 turned(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, p.y*c+p.z*s, p.z*c-p.y*s); }`;
const TURN = `float mA=aimed(); if(aPart>.5) transformed=turned(transformed,mA)+vec3(0.,${HUB.toFixed(2)},0.);`;
export function glassMat(z, T) {
  const sky = z.t.skyDome.material.uniforms, m = grunge(new THREE.MeshStandardMaterial({ vertexColors: true }), { attr: true, amt: 0.7, dust: 0.5, bump: 0.01 }), pre = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    pre.call(m, sh, r); Object.assign(sh.uniforms, { uTime: shared.time, tSky: sky.tSky, uSunV: sky.uSun, uTow: { value: new THREE.Vector4(T.x, T.z, T.y, T.y + T.h) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${MOVE}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if(aPart>.5) objectNormal=turned(objectNormal,aimed());').replace('#include <begin_vertex>', `#include <begin_vertex>\n${TURN}
      vPart=aPart; vAim=aAim; vGl=color; mat3 mI=mat3(instanceMatrix); vMN=mI*turned(vec3(0.,0.,1.),mA); vMU=mI*turned(vec3(0.,1.,0.),mA); vMX=mI*vec3(1.,0.,0.);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vAim; varying vec3 vGl, vMN, vMU, vMX; varying float vPart; uniform sampler2D tSky; uniform vec3 uSunV; uniform vec4 uTow; uniform float uTime;
      float mh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 fG=vGl.xy*vec2(4.,3.), fC=floor(fG), fF=fract(fG); float fH=mh(fC+floor(vAim.y*977.)); if(vPart>1.5){ if(fH<vAim.w) discard; diffuseColor.rgb=vec3(.02); }`)
      .replace('#include <opaque_fragment>', `if(vPart>1.5){
        vec3 d=normalize(vFogW), n=normalize(vMN-vMX*((fC.x+.5)/4.-.5)*.05-vMU*((fC.y+.5)/3.-.5)*.04+vMX*(fH-.5)*.012+vMU*(fract(fH*7.7)-.5)*.012), r=reflect(d,n);
        vec3 c=textureLod(tSky,vec2(atan(r.z,r.x)*.15915494+.5,asin(clamp(r.y,-1.,1.))*.31830989+.5),0.).rgb*vec3(.80,.86,.90);
        if(r.y<0.) c=mix(c,vec3(.52,.45,.34),smoothstep(0.,-.12,r.y));
        vec2 w=uTow.xy-(cameraPosition.xz+vFogW.xz); float rl=max(dot(r.xz,r.xz),1e-4), k=dot(w,r.xz)/rl, off=length(w-r.xz*k), y=cameraPosition.y+vFogW.y+r.y*k; // the tower, standing in the glass
        if(k>0.&&y<uTow.w){ float q=(uTow.w-y)/(uTow.w-uTow.z), rad=mix(9.,6.,1.-q); if(off<rad){ float hot=step(.045,q)*step(q,.155); c=mix(vec3(.62,.60,.56)*(.55+.45*smoothstep(rad,-rad,dot(w-r.xz*k,vec2(r.z,-r.x)/sqrt(rl)))),vec3(2.6,2.4,2.0),hot); } }
        vec2 dh=normalize(-d.xz), nh=normalize(vMN.xz); float ph=atan(dh.x*nh.y-dh.y*nh.x,dot(dh,nh)), j=(vAim.y-.5)*.5+(fH-.5)*.09; // one after another catches the light as you pass
        float fl=smoothstep(.060,.0,min(abs(abs(ph)-.82-j),abs(ph-.18-j*1.4)))*smoothstep(4.,14.,length(vFogW))*(1.-vAim.z);
        c+=vec3(1.,.95,.84)*fl*1.9; float s=max(dot(r,uSunV),0.); c+=vec3(1.,.93,.78)*(pow(s,60.)*.55+smoothstep(.9975,.9997,s)*2.4); c=min(c,vec3(2.8,2.65,2.35)); // never bright enough to hide the road
        float nr=clamp(1.3-length(vFogW)/110.,0.,1.); vec2 e=min(fF,1.-fF)*vec2(3.,3.); float gap=smoothstep(.055,.02,min(e.x,e.y)); c=mix(c,vec3(.07,.07,.065),gap*mix(.35,.95,nr));
        float dirt=clamp(vAim.z*(.45+1.1*gG.r)+vAim.z*smoothstep(.35,.0,vGl.y)*.5,0.,.96); c=mix(c,outgoingLight*0.+uDust*(.75+.9*max(dot(n,uSunV),0.)),dirt);
        c*=1.-.35*smoothstep(.5,.9,gG.b)*vAim.z; outgoingLight=c; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'heliostat'; const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = (sh) => { sh.uniforms.uTime = shared.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${MOVE}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${TURN}`); }; dep.customProgramCacheKey = () => 'heliostat-depth'; z.t.disposables.push(m, dep); return [m, dep];
}

// all the mirrors of the road, collected first and stood up together
export class Mirrors {
  constructor(z, T) { this.z = z; this.T = T; this.cells = new Map(); this.n = 0; this.r = rng(4242); }
  // x, z, metres along the ride; tilt null means aimed at the tower; near decides which model
  add(x, z, s, { y = null, tilt = null, yaw = null, dirt = 0.1, gone = 0, near = true, sc = 1, roll = 0, side = 0 } = {}) {
    const T = this.T, dx = T.x - x, dz = T.z - z, d = Math.hypot(dx, dz), e = tilt ?? clamp(0.56 + 0.30 * Math.atan2(T.y + T.h * 0.9, d) + (this.r() - 0.5) * 0.012, 0.3, 1.2), k = `${Math.floor(s / (near ? 90 : 180))}|${side}|${near ? 1 : 0}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { near, m: [], a: [] }));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y ?? this.z.g.height(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw ?? Math.atan2(dx, dz), roll, 'YXZ')), new THREE.Vector3(sc, sc, sc)); c.m.push(...m.elements); c.a.push(e, this.r(), dirt, gone); this.n++;
  }
  build() {
    const [mat, dep] = glassMat(this.z, this.T), geo = [mirror(this.z, false), mirror(this.z, true)], grp = new THREE.Group();
    for (const c of this.cells.values()) { const n = c.a.length / 4, src = geo[c.near ? 1 : 0], g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setAttribute('aAim', new THREE.InstancedBufferAttribute(new Float32Array(c.a), 4)); const im = new THREE.InstancedMesh(g, mat, n); im.instanceMatrix.array.set(c.m); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, HUB, 0), 8); im.computeBoundingSphere(); im.customDepthMaterial = dep; im.castShadow = c.near; im.receiveShadow = c.near; grp.add(im); this.z.t.disposables.push(g); }
    this.cells.clear(); this.z.scene.add(grp); return grp;
  }
}

// ---- things that are seen past the end of the air -----------------------------
// geometry drawn at any distance: held just inside the far plane, and the haze only gets part of it
export function beacon(z, geo, haze = 0.72) {
  const m = grunge(new THREE.MeshStandardMaterial({ vertexColors: true }), { attr: true, amt: 0.4, dust: 0.3, bump: 0.01 }), pre = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { pre.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace(/}\s*$/, ' gl_Position.z=min(gl_Position.z,gl_Position.w*.99995); }'); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `vec3 cl=gl_FragColor.rgb; float far=smoothstep(250.,2600.,length(vFogW));\n#include <fog_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,cl,mix(${haze.toFixed(2)},.42,far));`); };
  m.customProgramCacheKey = () => 'beacon' + haze; const me = new THREE.Mesh(geo, m); me.frustumCulled = false; me.castShadow = me.receiveShadow = true; z.scene.add(me); z.t.disposables.push(m); return me;
}

// the light on its way from the mirrors to the top of the tower, where there is dust to show it
export function rays(z, T, list, { k = 0.05, col = 0xfff0d0 } = {}) {
  const A = [], C = [], U = [], I = []; for (const [x, y, zz, w] of list) { const o = A.length / 3; for (let i = 0; i < 4; i++) { A.push(x, y, zz); C.push(T.x, T.y + T.h * 0.9, T.z); U.push(i % 3 === 0 ? -1 : 1, i < 2 ? 0 : 1, w); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aTo', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: shared.time, uC: { value: new THREE.Color(col).multiplyScalar(k) } },
    vertexShader: 'attribute vec3 aTo, aU; varying vec3 vU; varying vec3 vW; void main(){ vec3 p=mix(position,aTo,aU.y), ax=normalize(aTo-position), sd=normalize(cross(ax,cameraPosition-p)); p+=sd*aU.x*mix(aU.z,3.4,aU.y); vU=aU; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z=min(gl_Position.z,gl_Position.w*.9999); }',
    fragmentShader: 'varying vec3 vU; varying vec3 vW; uniform float uT; uniform vec3 uC; float h(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); } float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); } void main(){ float e=1.-abs(vU.x); float a=e*e*(3.-2.*e)*(.25+.9*n(vW*.03+vec3(uT*.05,-uT*.03,0.)))*smoothstep(0.,.12,vU.y)*(.35+.65*vU.y); float d=length(vW-cameraPosition); a*=smoothstep(8.,60.,d); gl_FragColor=vec4(uC*a,1.); }' });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 7; z.scene.add(me); z.t.disposables.push(g, m); return me;
}
// a soft ball of light that no haze swallows; r in metres, never smaller than a spark
export function halo(z, x, y, zz, r, k, col = 0xfff2d8) {
  const g = new THREE.PlaneGeometry(2, 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: new THREE.Vector4(x, y, zz, r) }, uC: { value: new THREE.Color(col).multiplyScalar(k) } }, vertexShader: 'uniform vec4 uP; varying vec2 vU; void main(){ vU=position.xy; vec4 p=viewMatrix*vec4(uP.xyz,1.); float r=max(uP.w,-p.z*.028); p.xy+=position.xy*r; gl_Position=projectionMatrix*p; gl_Position.z=min(gl_Position.z,gl_Position.w*.9999)-.0*r; }', fragmentShader: 'varying vec2 vU; uniform vec3 uC; void main(){ float d=length(vU); float a=pow(max(0.,1.-d),2.6)+pow(max(0.,1.-abs(vU.y)*14.),2.)*pow(max(0.,1.-abs(vU.x)),3.)*.35; gl_FragColor=vec4(uC*a,1.); }' });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 8; z.scene.add(me); z.t.disposables.push(g, m); return me;
}

// ---- long things beside the road ------------------------------------------------
// a cross-section carried along the road: P = [[metres past the fence line, height], ...]
export function sweep(l, side, u0, u1, P, { col = WHITE, surf = S.conc, mat = 'kit', step = 6, land = false, gap = 0, vary = 0.1, y = 0, drop = 0, cap = true } = {}) {
  const K = l.K, n = Math.max(1, Math.round((u1 - u0) / step)); let prev = null; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, base = l.m(u).y, c = P.map(([dd, h]) => { const p = l.at(u, side * (l.wd + dd)); p[1] = (land ? l.z.g.height(p[0], p[2]) : base) + y + (h <= drop ? h - 1.2 : h); return p; });
    if (prev && !(gap && l.r() < gap)) { K.stretch(l.S(u)); const C = tint(col, 1 - vary / 2 + l.r() * vary); for (let j = 0; j < P.length - 1; j++) { const cc = Array.isArray(P[j][2]) ? tint(P[j][2], 1 - vary / 2 + l.r() * vary) : C, sf = P[j][3] || surf; if (side > 0) K.quad(mat, prev[j], c[j], c[j + 1], prev[j + 1], cc, sf); else K.quad(mat, c[j], prev[j], prev[j + 1], c[j + 1], cc, sf); }
      if (cap && (i === 1 || i === n)) { const e = i === 1 ? prev : c, m = e.length; for (let j = 1; j < m - 1; j++) { const A = e[0], B = e[j], D = e[j + 1]; if ((side > 0) === (i === 1)) K.quad(mat, A, B, D, D, C, surf); else K.quad(mat, A, D, B, B, C, surf); } } } prev = c; }
}
// a pipe along the road: thick as a horse where the light goes down to the city
export function duct(l, side, u0, u1, dd, h, rad, { col = ALU, surf = FOIL, mat = 'foil', step = 7, seg = 12, cradle = 1, land = false, bands = true } = {}) {
  const P = Array.from({ length: seg + 1 }, (_, i) => { const a = -i / seg * Math.PI * 2 - Q; return [dd + Math.cos(a) * rad, h + Math.sin(a) * rad]; }); sweep(l, side, u0, u1, P, { col, surf, mat, step, land, drop: -99, vary: 0.1, cap: true });
  const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; l.put(u, side * (l.wd + dd), (K, r, gy) => { const y0 = land ? gy(0, 0) : 0; if (bands) K.lathe(mat, [[rad + 0.05, -0.12], [rad + 0.05, 0.12]], seg, { y: y0 + h, rx: Q, z: 0, col: tint(col, 0.75), surf }); if (cradle && i % cradle === 0) { const g = Math.min(gy(0, 0), y0 + h - rad) - 0.8; K.box('kit', rad * 1.7, h + y0 - rad * 0.7 - g, 0.5, { y: g, col: COL.concL, taper: 0.8 }); } }); }
}
// sand the wind has leaned against something
export function drift(l, side, u0, u1, { h = 1.6, w = 7, dd = 0, step = 3, col = SAND, back = 0 } = {}) {
  const K = l.K, n = Math.max(1, Math.round((u1 - u0) / step)); let prev = null; const Pf = [[0, 0], [0.12, 0.2], [0.3, 0.62], [0.46, 0.95], [0.56, 1], [0.7, 0.62], [1, 0]];
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, f = l.a + u, e = Math.sin(clamp(i / n, 0.001, 0.999) * Math.PI) ** 0.6, k = h * e * (0.35 + 1.2 * fbm(f / 17 + side * 7, 3.1, 2)), wob = (fbm(f / 21, side * 9 + 2, 2) - 0.5) * 3 * e, c = Pf.map(([a, b], j) => { const lat = l.wd + dd + a * w + (j ? wob * Math.min(1, a * 2.5) : 0), p = l.at(u, side * lat), g = l.z.g.height(p[0], p[2]); return [p[0], j === 0 ? Math.min(g, p[1]) - 0.4 : j === Pf.length - 1 ? g - 0.4 : Math.max(g, p[1] - 0.5) + k * b - 0.12 + back, p[2]]; });
    if (prev) { K.stretch(l.S(u)); for (let j = 0; j < Pf.length - 1; j++) { const C = tint(col, 0.86 + 0.2 * fbm(f / 7, j * 2 + side, 2)); if (side > 0) K.quad('kit', prev[j], c[j], c[j + 1], prev[j + 1], C, S.rock); else K.quad('kit', c[j], prev[j], prev[j + 1], c[j + 1], C, S.rock); } } prev = c; }
}
// broken glass, kept as painted plates: bright on one face, grey on the other
export function shard(K, r, w, h, o = {}) { const k = 0.8 + r() * 0.5; K.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, () => { const a = w / 2, b = h / 2, c = R(r, -0.3, 0.6) * a, y = [-b, -b, b * R(r, 0.2, 1), b], P = [[-a, y[0]], [a, y[1]], [a * R(r, 0.4, 1), y[2]], [c, y[3]]]; K.quad('kit', ...P.map(([x, q]) => [x, q, 0.04]), [0.62 * k, 0.72 * k, 0.8 * k], [0.09, 0.95, 0, 0]); K.quad('kit', ...[1, 0, 3, 2].map((i) => [P[i][0], P[i][1], -0.04]), [0.3, 0.31, 0.3], S.paint); K.beam([P[0][0], P[0][1], 0], [P[1][0], P[1][1], 0], 0.09, { col: FRAME, surf: S.rust }); K.beam([P[1][0], P[1][1], 0], [P[2][0], P[2][1], 0], 0.09, { col: FRAME, surf: S.rust }); }, o.rx || 0, o.rz || 0); }
void lerp; void ss; void mix;
