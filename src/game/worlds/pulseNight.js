import * as THREE from 'three';
import * as P from './pulseKit.js';
import { now as lvl } from '../detail.js';

// ---------------------------------------------------------------------------
// The light of LIVE WIRE. It goes with the place and not with the clock: at
// Marrow it is always evening, and at the office it is always night, so each
// end looks like the town it leads to. The day goes out under the knot, where
// nobody sees the switch: before it a low sun behind the bone, after it a moon
// on the one side and the glow of the office on the other.
//   light()   sun, moon, haze, what the wet road mirrors
//   vault()   the moon itself, the glow over the office, haze lying in layers
//   mist()    sheets of it out on the land, between what stands there
//   nerves()  every thin thing with a signal in it: one mesh, one call. The
//             signals go to the office, whichever way it is ridden
//   dress()   what sixty years have done to the road: patches, joints, rubber
// ---------------------------------------------------------------------------
const { sst, mix, clamp } = P, rad = (d) => d * Math.PI / 180, dir = (az, el) => new THREE.Vector3(Math.sin(rad(az)) * Math.cos(rad(el)), Math.sin(rad(el)), Math.cos(rad(az)) * Math.cos(rad(el)));
const MOON = dir(15, 21), PREM = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const NOISE = 'float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }';

export function light(W) {
  const w0 = W.dr.look, K0 = w0.sunK, E0 = w0.env, C = (x) => new THREE.Color(x), warm = C(w0.sun), low = C(0xd8a68c), moon = C(0xbacfdc), tint = new THREE.Color(), one = C(0xffffff), late = new THREE.Color(0.52, 0.56, 0.68), night = new THREE.Color(0.62, 0.83, 1.02), haze = new THREE.Color(0.036, 0.043, 0.055), fog = new THREE.Color(); let fog0 = null, sun0 = null;
  const [ox, oz] = W.pt(W.L + 118, 0), sky = vault(W), swap = (W.m.knotA + W.m.knotB) / 2; W.night = { v: 0 };
  const wet0 = P.shared.wet.value; W.t.disposables.push({ dispose() { P.shared.wet.value = wet0; } });
  W.dr.movers.push((time, s, cam) => { const w = W.t.world; if (!w) return; const S0 = W.rev ? W.L - s : s, k = sst(0.02, 0.50, S0 / W.L), n = clamp((S0 - swap) / 60 + 0.5, 0, 1), dark = n > 0.5, dip = Math.abs(n * 2 - 1);
    fog0 ||= w.fog0.clone(); sun0 ||= w.sky.sunDir.clone(); w.sky.sunDir.copy(dark ? MOON : sun0); W.night.v = n; P.shared.wet.value = wet0 * mix(1, 0.26 + 0.38 * sst(W.m.sign, W.m.park, S0), n); // out here it has dried: the road is lighter, and the moon does not blind
    w.look.sunK = (dark ? mix(0.75, 1.9, sst(W.m.sign, W.m.brA, S0)) : K0 * mix(1, 0.5, k)) * (0.12 + 0.88 * dip); w.look.env = E0 * (dark ? 1.3 : mix(1, 0.72, k)) * (0.6 + 0.4 * dip); if (dark) w.sun.color.copy(moon); else w.sun.color.lerpColors(warm, low, k);
    { const c = w.sun.shadow.camera, f = dark ? 600 : 760; if (c.far !== f) { c.far = f; c.updateProjectionMatrix(); } } // the moon shines from ahead: whole streets of the stacks stood in its box with nothing behind them to darken
    w.scene.environmentRotation.set(0, dark ? rad(W.envA) : 0, 0); // the amber that is left in the wet road comes from the office now
    tint.copy(one).lerp(late, k).lerp(night, n); w.sky.mat.uniforms.uTint.value.copy(tint); w.fog0.copy(fog.copy(fog0).multiply(tint)).lerp(haze, n);
    const u = sky.material.uniforms, dx = ox - cam.x, dz = oz - cam.z, d = Math.hypot(dx, dz); u.uOff.value.set(dx / d, dz / d); u.uOn.value = n; u.uNear.value = clamp(1 - d / 4200, 0, 1); u.uEve.value = mix(1, 0.4, sst(W.m.plain, W.L, S0)); sky.visible = n > 0; });
}

function vault(W) {
  const nu = 40, nv = 7, V = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const d = dir(i / nu * 360, -4 + 60 * Math.pow(j / nv, 1.5)); V.push(d.x * 10, d.y * 10, d.z * 10); if (i < nu && j < nv) { const o = j * (nu + 1) + i; I.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ ...PREM, side: THREE.DoubleSide, fog: false, uniforms: { uOff: { value: new THREE.Vector2(1, 0) }, uOn: { value: 0 }, uNear: { value: 0 }, uMoon: { value: MOON }, uEve: { value: 1 }, uTime: P.shared.time },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec2 uOff; uniform float uOn,uNear,uEve,uTime; uniform vec3 uMoon; ${NOISE}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), a=atan(d.x,d.z); vec2 f=normalize(d.xz);
        float st=n2(vec2(a*2.4+3.,y*46.))*0.6+n2(vec2(a*7.,y*120.+uTime*0.01))*0.4; // haze lies in layers
        float o=max(dot(f,uOff),0.), og=pow(o,10.)*exp(-y*(11.-4.*uNear))*(0.55+0.9*uNear)+pow(o,90.)*exp(-y*4.6)*(0.25+0.55*uNear); vec3 c=vec3(0.36,0.185,0.075)*og*(0.55+0.75*st);
        float ev=max(dot(f,vec2(0.342,-0.940)),0.); c+=(vec3(0.34,0.145,0.050)*pow(ev,7.)*exp(-y*8.5)+vec3(0.075,0.050,0.040)*pow(ev,2.)*exp(-y*4.))*uEve*(0.45+0.85*st); // what is left of the evening, over Marrow
        float s=dot(d,uMoon), q=acos(clamp(s,-1.,1.)); float cl=smoothstep(0.30,0.72,n2(d.xz/(d.y+.12)*1.7+4.)*0.65+n2(d.xz/(d.y+.12)*4.6)*0.35); vec2 mp=vec2(dot(d,normalize(vec3(uMoon.z,0.,-uMoon.x))),d.y-uMoon.y)*46.;
        float disc=smoothstep(0.0180,0.0168,q)*(0.55+0.6*n2(mp*1.6+2.)); c+=vec3(0.78,0.88,1.0)*(disc*1.7*(1.-0.72*cl)+(exp(-q*17.)*0.20+exp(-q*3.6)*0.075)*(0.55+0.7*cl));
        float band=exp(-y*17.)*(0.35+0.65*st), lit=0.6+0.5*max(dot(f,normalize(uMoon.xz)),0.); vec3 hz=vec3(0.042,0.050,0.064)*lit; float A=band*0.62;
        gl_FragColor=vec4((c+hz*A)*uOn,A*uOn); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = -9; W.scene.add(me); W.t.disposables.push(g, m); return me;
}

// [x, y, z, wide, high, how thick]: sheets of mist that face the eye and take the light of what they lie before
export function mist(W, list) {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(0, 3))), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(3, 6))), 3)); g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ ...PREM, uniforms: { uTime: P.shared.time, uMoon: { value: MOON } }, vertexShader: 'attribute vec3 aP,aS; varying vec2 vU; varying float vK,vS,vL; uniform vec3 uMoon; void main(){ vU=uv; vS=fract(aP.x*.013+aP.z*.037)*20.; vec4 v=viewMatrix*vec4(aP,1.); float d=length(v.xz); vec3 e=normalize(vec3(viewMatrix[0][2],0.,viewMatrix[2][2])); vL=0.7+0.5*max(dot(-e,normalize(vec3(uMoon.x,0.,uMoon.z))),0.); vK=aS.z*smoothstep(60.,220.,d)*exp(-d*0.0008); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); v=viewMatrix*vec4(aP+r*position.x*aS.x+vec3(0.,uv.y*aS.y,0.),1.); gl_Position=projectionMatrix*v; }',
    fragmentShader: `precision highp float; varying vec2 vU; varying float vK,vS,vL; uniform float uTime; ${NOISE} void main(){ float n=n2(vec2(vU.x*7.+vS+uTime*.01,vU.y*2.+vS))*.6+n2(vec2(vU.x*19.-uTime*.02,vU.y*4.+vS))*.4; float a=smoothstep(0.,.22,vU.x)*smoothstep(1.,.78,vU.x)*smoothstep(0.,.10,vU.y)*smoothstep(1.,.15,vU.y+(n-.5)*.7)*vK*(.35+.9*n); gl_FragColor=vec4(vec3(.060,.071,.090)*vL*a,a); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 1; W.scene.add(me); W.t.disposables.push(g, m, q); return me;
}

// lines: { p: [[x, y, z], ...], v: [metres along, ...] or v0, w: width, col, k: how bright, sp: metres a second, per: metres between two signals, soft: a glow and not a wire, low: the last detail that still draws it }
export function nerves(W, lines) {
  const V = [], T = [], A = [], B = [], C = [], I = []; let n = 0;
  for (const l of lines) { if ((l.low || 0) > lvl.rank) continue; const p = l.p, m = p.length; let v = l.v0 || 0; for (let i = 0; i < m; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(m - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = Math.hypot(...t) || 1; if (i) v += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); const vv = l.v ? l.v[i] : v, e = l.fade ? Math.min(1, i / l.fade, (m - 1 - i) / l.fade) : 1;
      for (const s of [-1, 1]) { V.push(...p[i]); T.push(t[0] / q, t[1] / q, t[2] / q); A.push(s, vv, typeof l.w === 'function' ? l.w(i / (m - 1)) : l.w, l.ph ?? 0); B.push(l.sp ?? 90, l.per ?? 60, l.soft ? 1 : 0, l.base ?? 0.10); C.push(...l.col.map((c) => c * (l.k ?? 1) * e)); } if (i) { const o = n + i * 2; I.push(o - 2, o - 1, o, o - 1, o + 1, o); } } n += m * 2; }
  if (!n) return null; const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', V, 3], ['aT', T, 3], ['aA', A, 4], ['aB', B, 4], ['aC', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ ...PREM, side: THREE.DoubleSide, uniforms: { uTime: P.shared.time, uDim: W.night },
    vertexShader: 'attribute vec3 aT,aC; attribute vec4 aA,aB; varying vec3 vC; varying vec4 vB; varying vec3 vA; void main(){ vec4 p=viewMatrix*vec4(position,1.); vec3 t=mat3(viewMatrix)*aT; float d=length(p.xyz), w0=aA.z*.5, w=max(w0,d*.00085); p.xyz+=normalize(cross(t,p.xyz)+1e-5)*aA.x*w; p.xyz*=1.-min(.02,.22/d); vA=vec3(aA.x,aA.y,aA.w); vB=aB; vC=aC*sqrt(w0/w)*exp(-d*.0010); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec3 vC,vA; varying vec4 vB; uniform float uTime; float h(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
      void main(){ float k=(uTime*vB.x-vA.y)/vB.y+vA.z*7.31, g=fract(k), e=h(floor(k)+vA.z*53.), on=exp(-g*vB.y*.075)*(.35+.9*e)*smoothstep(0.,.012,g); float x=abs(vA.x), a=vB.z>.5?exp(-x*x*5.)*(1.-x):smoothstep(1.,.55,x); gl_FragColor=vec4(vC*a*(vB.w+on),0.); }` });
  const me = new THREE.Mesh(g, m); g.computeBoundingSphere(); me.renderOrder = 3; W.scene.add(me); W.t.disposables.push(g, m); return me;
}

// marks: { a, b: from, to; l0, l1: its edges in metres to the left (or functions of the place); kind, col, k: how much of it, rough, seed }
export const PATCH = 0, RUBBER = 1, JOINT = 2;
export function dress(W, marks) {
  const V = [], N = [], U = [], A = [], C = [], I = []; let n = 0; const hw = W.hw, r = W.r;
  for (const q of marks) { const len = q.b - q.a, nv = Math.max(1, Math.ceil(len / 4)), fl = (v) => (typeof v === 'function' ? v : () => v), L0 = fl(q.l0), L1 = fl(q.l1), wide = Math.abs(L1(q.a) - L0(q.a)), nu = wide > 3 ? 4 : wide > 1.2 ? 2 : 1, sd = q.seed ?? r() * 99;
    for (let j = 0; j <= nv; j++) { const S0 = q.a + len * j / nv, m = W.f(S0), l0 = L0(S0), l1 = L1(S0); for (let i = 0; i <= nu; i++) { const l = mix(l0, l1, i / nu), y = m.y + 0.02 - 0.05 * (l / hw) ** 2 + 0.006; V.push(m.x + m.nx * l, y, m.z + m.nz * l); N.push(0, 1, 0); U.push((i / nu) * Math.abs(l1 - l0), S0 - q.a, Math.abs(l1 - l0), len); A.push(q.kind, q.k ?? 1, q.rough ?? 0.8, sd); C.push(...q.col); } }
    const flip = L1(q.a) > L0(q.a); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = n + j * (nu + 1) + i, p = o + nu + 1; if (flip) I.push(o, p, o + 1, o + 1, p, p + 1); else I.push(o, o + 1, p, o + 1, p + 1, p); } n += (nu + 1) * (nv + 1); }
  if (!n) return null; const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', V, 3], ['normal', N, 3], ['aU', U, 4], ['aM', A, 4], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { sh.uniforms.tGrime = P.shared.grime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aU,aM; varying vec4 vU4,vM4; varying vec3 vRW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vU4=aU; vM4=aM; vRW=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tGrime; varying vec4 vU4,vM4; varying vec3 vRW; float dR;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 g=texture2D(tGrime,vRW.xz*.21+vM4.w), q=texture2D(tGrime,vRW.xz*.031+vM4.w*.7); float ex=min(vU4.x,vU4.z-vU4.x), ey=min(vU4.y,vU4.w-vU4.y), K=floor(vM4.x+.5), a=1.; dR=vM4.z;
        if(K<.5){ float e=min(ex,ey)+(g.a-.5)*.16; a=smoothstep(.02,.10,e); float seam=smoothstep(.30,.12,e)*step(.02,e); diffuseColor.rgb*=(.72+.5*g.a)*(.8+.4*q.a); diffuseColor.rgb*=1.-.62*seam; dR=mix(dR,.5,seam); a*=1.-.55*smoothstep(.55,.82,g.r*.6+q.r*.5); }
        else if(K<1.5){ float tr=.55+.45*step(.35,fract(vU4.x/max(vU4.z,.01)*4.)); a=tr*smoothstep(.0,.05,ex)*smoothstep(0.,vU4.w*.25,ey)*smoothstep(.22,.62,g.a*.6+q.a*.5); }
        else { float e=min(ex,ey)+(g.a-.5)*.05; a=smoothstep(.0,.05,e); diffuseColor.rgb*=.7+.6*g.a; }
        diffuseColor.a=a*vM4.y; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=dR;'); };
  m.customProgramCacheKey = () => 'dress'; const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.renderOrder = -1; me.frustumCulled = false; W.scene.add(me); W.t.disposables.push(g, m); return me;
}
