import * as THREE from 'three';
import { Kit } from '../kit.js';
import { shared, inside } from '../materials.js';
import { sheet as pour, tube as run } from './sporeKit.js';
import * as P from './bitoKit.js';

// ---------------------------------------------------------------------------
// What THE DRIP and MONOMER are made of, beside the polymer of bitoKit.js:
//   'bead'   pellets in bulk: single ones underfoot, a pale grain further off.
//            aSurf: 0, 0, damp, dust. uv is not used, it goes by the place
//   'film'   torn sheeting: really see-through, dense where it folds, both faces in
//            one sheet, and no shadow, light gets by. aSurf as the FILM of bitoKit.js
//   litter   pellets lying loose on a road: uv is metres across and along,
//            aSurf.y how many. A mesh of its own, not part of the Kit
//   crust    the set lake: plates and cracks, baked once
// and the shapes that come up everywhere: drips, curtains, heaps, torn sheeting.
// ---------------------------------------------------------------------------
const { HUE, TAU, clamp, mul, mixc, sst, R, sheet, tube, FLOW, FILM, SHELL } = P;
export const PELLET = [0.62, 0.575, 0.485], AMBER = [0.60, 0.33, 0.11];
export const HONEY = (t) => mixc(HUE.milk, HUE.amber, t); // 0 milk .. 1 amber

// how fast the lens goes, 0 standing .. 1 at 145 km/h: single pellets run together into streaks then, as they do for an eye
export const go = { value: 0 };
const TURN = 'mat2(0.7986,-0.6018,0.6018,0.7986)', BACK = 'mat2(0.3090,0.9511,-0.9511,0.3090)'; // no two layers line up
const HEAD = `uniform sampler2D tGrime; uniform float uTime, uGo; varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN; vec3 bN; float bNear, bLit;
  float bh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  // pellets strewn by chance: one to a cell of S metres, lying anywhere in it, from R.x to R.y cells in radius; P is how many of the cells have one, w a pixel in metres.
  // x how much of this pixel is pellet, yz which way it faces, w which one it is; shade: the dark a pellet sits in
  vec4 pel(vec2 p,float S,float P,vec2 R,float w,inout float shade){ vec2 q=p/S, b=floor(q-0.5); float top=0.0; vec4 o=vec4(0.0);
    for(int i=0;i<4;i++){ vec2 c=b+vec2(float(i&1),float(i>>1)); float h=bh(c); if(fract(h*91.7)>P) continue; vec2 d=q-c-0.5-(vec2(bh(c+31.7),fract(h*57.3))-0.5)*0.72; float r=mix(R.x,R.y,fract(h*13.9)), l=length(d);
      shade=max(shade,smoothstep(1.75*r,0.7*r,l)); float z=r*r-l*l, k=clamp((r-l)/max(w/S*1.3,0.12*r),0.0,1.0); if(z>top){ top=z; o=vec4(max(o.x,k),d/r,h); } }
    return o; }
  vec3 pelCol(float h){ return h>0.985?vec3(1.0,0.52,0.20):h>0.972?vec3(0.30,0.29,0.28):vec3(0.84+0.30*fract(h*37.0)); }`;
const VERT = `#include <fog_vertex>
  { vec4 gw=vec4(transformed,1.0); vec3 gn=objectNormal;
  #ifdef USE_INSTANCING
    gw=instanceMatrix*gw; gn=mat3(instanceMatrix)*gn;
  #endif
  vGW=(modelMatrix*gw).xyz; vGN=mat3(modelMatrix)*gn; vSk=aSurf; vMu=uv; }`;
const THROUGH = `#include <emissivemap_fragment>
  #if NUM_DIR_LIGHTS > 0
  { vec3 L=directionalLights[0].direction, V=normalize(vViewPosition), n=normalize(vNormal); float t=pow(clamp(dot(V,-normalize(L+n*0.35))*0.5+0.5,0.0,1.0),3.0), wrap=clamp((dot(n,L)+0.55)/1.55,0.0,1.0); totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*vec3(1.0,0.86,0.66)*(0.014*t+0.010*wrap)*bLit; }
  #endif`;
const lay = (key, common, colour, extra = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, ...extra });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { tGrime: shared.grime, uTime: shared.time, uGo: go, ...(m.userData.uniforms || {}) });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN;').replace('#include <color_pars_vertex>', inside('color_pars_vertex')).replace('#include <fog_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + common).replace('#include <color_pars_fragment>', inside('color_pars_fragment')).replace('#include <color_fragment>', '#include <color_fragment>\n' + colour)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bRough;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(bN,0.0)).xyz);').replace('#include <emissivemap_fragment>', THROUGH); };
  m.customProgramCacheKey = () => key; return m; };

export const beadMat = () => lay('bead', ' float bRough;', `
  { vec3 gn=normalize(vGN), an=abs(gn); bool up=an.y>0.5; vec2 p=up?vGW.xz:an.x>an.z?vGW.zy:vGW.xy; float vd=length(vViewPosition), w=max(length(dFdx(p)),length(dFdy(p)));
    vec4 g1=texture2D(tGrime,vGW.xz*0.037+0.2), g2=texture2D(tGrime,p*0.23), g3=texture2D(tGrime,p*1.7); bNear=smoothstep(0.030,0.010,w)*(1.0-0.92*uGo); vec3 col=diffuseColor.rgb, grain=vec3(0.80+0.34*(g3.a-0.5)+0.22*(g2.a-0.5)); bN=vec3(0.0); bLit=1.0;
    if(bNear>0.0){ float sh=0.0; vec4 a=pel(p,0.052,1.0,vec2(0.40,0.64),w,sh), b=pel(${TURN}*p,0.066,0.55,vec2(0.30,0.46),w,sh); b.yz=b.yz*${TURN}; a.yzw=mix(a.yzw,b.yzw,step(0.5,b.x)); a.x=max(a.x,b.x);
      col*=mix(grain,mix(vec3(0.44,0.40,0.34)*(0.8+0.5*g3.a),pelCol(a.w)*(0.80+0.24*(1.0-dot(a.yz,a.yz))),a.x),bNear); bN=(up?vec3(a.y,0.0,a.z):an.x>an.z?vec3(0.0,a.z,a.y):vec3(a.y,a.z,0.0))*0.8*bNear*a.x; } else col*=grain;
    if(up){ vec2 W=vec2(0.86,0.51); float x=dot(vGW.xz,W)*7.5+g1.a*9.0+g2.a*2.2; float k=clamp(1.4-vd/52.0,0.0,1.0)*smoothstep(0.35,0.6,g1.g*0.6+g2.r*0.5); bN+=vec3(W.x,0.0,W.y)*cos(x)*0.17*k; col*=1.0+0.07*sin(x)*k; } // the wind's own writing
    float dust=vSk.w*smoothstep(0.34,0.80,g1.r*0.65+g2.r*0.45); col=mix(col,col*vec3(0.62,0.52,0.38),dust); col*=0.90+0.20*g1.a; bRough=mix(0.5,0.88,max(dust,1.0-bNear)); diffuseColor.rgb=col; }`);

export const filmMat = () => lay('film', ' float bRough;', `
  { vec4 f=texture2D(tGrime,vMu*vec2(0.35,0.06)), g=texture2D(tGrime,vMu*vec2(0.9,0.22)+0.3), h=texture2D(tGrime,vMu*0.031+0.6); float fold=smoothstep(0.45,0.8,f.a*0.7+g.a*0.4), edge=1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))), dirt=vSk.w*smoothstep(0.35,0.8,h.r*0.7+f.r*0.4);
    diffuseColor.a=clamp(0.24+0.40*fold+0.42*edge*edge+0.55*dirt,0.0,0.94); diffuseColor.rgb=diffuseColor.rgb*(0.80+0.45*fold)*(1.0-0.55*dirt); bN=vec3(0.0); bNear=0.0; bLit=3.2; bRough=mix(0.24+0.2*g.a,0.85,dirt); }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide });

// what lies loose on a road: in soft patches with bare road between them, thick at the edges and along the flanks of the ruts, none where wheels go, and a little of it always on the move.
// Single pellets only as long as they are bigger than a pixel, the tone of so many of them from there on. The stains are read blurred (the last number), their scratches would rule lines across the road
export const litterMat = (wind = [0.86, 0.51]) => { const m = lay('litter', ' float bRough; uniform vec2 uWind;', `
  { vec2 p=vGW.xz; float w=max(length(dFdx(p)),length(dFdy(p))), k=vSk.y, X=vMu.x, A=abs(X); bLit=1.0; bNear=smoothstep(0.028,0.011,w)*(1.0-0.94*uGo);
    vec4 g1=texture2D(tGrime,vec2(X*0.055,vMu.y*0.017),4.0), g2=texture2D(tGrime,p*0.19,1.5), g3=texture2D(tGrime,p*0.83);
    float ruts=0.0, flank=0.0; for(int i=0;i<4;i++){ float fi=float(i), d=abs(X-(fi-1.5)*1.75-0.75*sin(vMu.y*(0.021+fi*0.006)+fi*2.3)), q=0.55+0.45*sin(vMu.y*0.05+fi*4.0); ruts=max(ruts,smoothstep(0.42,0.12,d)*q); flank=max(flank,smoothstep(0.30,0.52,d)*smoothstep(0.95,0.55,d)*q); }
    float patchy=smoothstep(0.45,0.60,g1.a*0.55+g2.r*0.30+g3.a*0.15), edge=smoothstep(3.2,7.4,A)*(1.0-0.75*smoothstep(8.6,11.0,A)), lane=step(A,6.4);
    float c=k*(1.45*edge*(0.35+0.85*patchy)+1.05*patchy*(1.0-edge)+0.75*flank*(0.25+patchy)*lane)-1.25*ruts*(0.30+k*0.5)*lane;
    float b=dot(p,vec2(-uWind.y,uWind.x)), a=dot(p,uWind); float run=texture2D(tGrime,vec2(a*0.010-uTime*0.062,b*0.075+0.03*sin(a*0.11)),4.0).a*0.62+texture2D(tGrime,vec2(a*0.037-uTime*0.21,b*0.19),3.0).a*0.38; c+=0.45*min(1.0,k*2.2)*smoothstep(0.50,0.68,run);
    c=clamp(c,0.0,1.0); if(c<0.012||k<0.004) discard; float P=clamp(c*(0.55+0.9*g3.a),0.0,0.95), D=smoothstep(0.50,0.95,c), keep=1.0-(1.0-0.23*P)*(1.0-0.27*P)*(1.0-0.68*D); keep*=1.0+0.5*uGo*(texture2D(tGrime,vec2(X*0.42,vMu.y*0.006),2.5).a-0.5); // so many of them, seen as one
    vec3 tone=vec3(0.70+0.2*g3.a); bN=vec3(0.0);
    if(bNear>0.0){ float sh=0.0; vec4 q=vec4(0.0), a1=pel(p,0.070,P,vec2(0.17,0.35),w,sh), a2=pel(${TURN}*p+7.3,0.050,P,vec2(0.20,0.38),w,sh); if(D>0.0) q=pel(${BACK}*p+3.1,0.052,D,vec2(0.38,0.62),w,sh); q.yz=q.yz*${BACK}; a2.yz=a2.yz*${TURN};
      q.yzw=mix(q.yzw,a2.yzw,step(0.5,a2.x)); q.yzw=mix(q.yzw,a1.yzw,step(0.5,a1.x)); q.x=max(q.x,max(a1.x,a2.x)); float sunk=fract(q.w*7.7), all=1.0-(1.0-q.x)*(1.0-0.42*sh); // half of them trodden in: flatter, and the colour of the road
      vec3 one=pelCol(fract(q.w*7.3))*mix(vec3(1.0),vec3(0.70,0.61,0.47),smoothstep(0.35,1.0,sunk)*(0.45+0.55*dot(q.yz,q.yz)))*(0.86+0.16*(1.0-dot(q.yz,q.yz)));
      tone=mix(tone,mix(vec3(0.16,0.13,0.10),one,q.x/max(all,0.01)),bNear); keep=mix(keep,all*(1.0-0.22*sunk*q.x),bNear); bN=vec3(q.y,0.0,q.z)*(0.85-0.45*sunk)*bNear*q.x; }
    diffuseColor.a=keep; diffuseColor.rgb*=tone*(0.86+0.2*g2.a); bRough=mix(0.9,0.55,bNear); }`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.userData.uniforms = { uWind: { value: new THREE.Vector2(...wind) } }; return m; };

// plates of a lake that set in one night: r how far to the nearest crack, g and b which way a plate has tilted, a its tone
let plates = null;
function plateTex() {
  if (plates) return plates; const n = 512, C = 9, r = (x, y, k) => { const v = Math.sin(((x + C) % C) * 127.1 + ((y + C) % C) * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n * C, y = j / n * C, cx = Math.floor(x), cy = Math.floor(y); let d1 = 9, d2 = 9, id = [0, 0], P1 = [0, 0], P2 = [0, 0];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const px = cx + a + 0.12 + 0.76 * r(cx + a, cy + b, 1), py = cy + b + 0.12 + 0.76 * r(cx + a, cy + b, 2), q = Math.hypot(px - x, py - y); if (q < d1) { d2 = d1; P2 = P1; d1 = q; P1 = [px, py]; id = [cx + a, cy + b]; } else if (q < d2) { d2 = q; P2 = [px, py]; } }
    const l = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]) || 1, e = (d2 * d2 - d1 * d1) / (2 * l); d.set([clamp(e * 2.6, 0, 1) * 255, r(...id, 3) * 255, r(...id, 4) * 255, r(...id, 5) * 255], (j * n + i) * 4); }
  plates = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); plates.wrapS = plates.wrapT = THREE.RepeatWrapping; plates.magFilter = THREE.LinearFilter; plates.minFilter = THREE.LinearMipmapLinearFilter; plates.generateMipmaps = true; plates.anisotropy = 8; plates.needsUpdate = true; return plates;
}
export const crustMat = () => { const m = lay('crust', ' float bRough; uniform sampler2D tPl;', `
  { vec2 p=vGW.xz; vec4 g1=texture2D(tGrime,p*0.013), g2=texture2D(tGrime,p*0.09+0.3), a=texture2D(tPl,p*0.0105+(g2.rg-0.5)*0.012), b=texture2D(tPl,p*0.043+(g2.ga-0.5)*0.03); float vd=length(vViewPosition), k=clamp(1.3-vd/90.0,0.0,1.0);
    float c1=smoothstep(0.075,0.02,a.r), c2=smoothstep(0.10,0.03,b.r)*step(0.45,g1.a+g2.r*0.3)*k; vec3 col=diffuseColor.rgb*(0.78+0.30*a.a+0.10*b.a*k); col=mix(col,col*vec3(1.0,0.82,0.55),smoothstep(0.35,0.8,g1.r)*0.65); // tea, where it is thick
    float rim=smoothstep(0.26,0.08,a.r)*(1.0-c1); col*=1.0+0.16*rim; col=mix(col,vec3(0.105,0.058,0.022),max(c1,c2*0.75)); float drift=smoothstep(0.60,0.78,g1.g*0.55+g2.a*0.42); col=mix(col,vec3(0.60,0.56,0.47),drift*0.55*(1.0-c1)); col*=0.9+0.2*g2.a;
    bN=vec3(a.g-0.5,0.0,a.b-0.5)*0.10+vec3(b.g-0.5,0.0,b.b-0.5)*0.07*k; bRough=mix(0.20+0.28*g2.a,0.75,max(max(c1,c2),drift)); bLit=1.6; diffuseColor.rgb=col; }`); m.userData.uniforms = { tPl: { value: plateTex() } }; return m; };

// once per Kit, before the first shape
// the shared polymer with its small bumps let go sooner: hung in walls this high they would only glitter,
// and what has flowed is smooth: its picture is too coarse for bumps and breaks up into dashes
const polyMat = () => { const m = P.polyMat(), base = m.onBeforeCompile; m.onBeforeCompile = (sh) => { base(sh); sh.fragmentShader = sh.fragmentShader.replace('bk=0.07*clamp(1.0-vd/75.0,0.0,1.0)', 'bk=mix(0.03,0.003,step(4.5,vSk.x))*clamp(1.0-vd/24.0,0.0,1.0)').replace('(pH-0.5)*0.08,0.07,1.0)', '(pH-0.5)*0.08+0.20*clamp(length(vViewPosition)/45.0,0.0,1.0),0.20,1.0)'); }; m.customProgramCacheKey = () => 'polyDrip'; return m; };
export const ready = (K) => { K.mats.poly ||= polyMat(); P.ready(K); K.mats.bead ||= beadMat(); K.mats.film ||= filmMat(); return K; };

// ---- shapes ---------------------------------------------------------------------
// one shape as an instance: fn draws it into an empty Kit, mat is what it is made of
export function bake(fn, r, mat = 'poly') {
  const K = Object.assign(Object.create(Kit.prototype), { chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0, mats: { poly: 1, bead: 1, film: 1 }, tile: {} }); fn(K, r); const b = K.chunks.get('0|' + mat), g = new THREE.BufferGeometry();
  for (const [name, k, n] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['aSurf', 'surf', 4]]) if (b[k]) g.setAttribute(name, new THREE.BufferAttribute(b[k].done(), n)); return g;
}
export const bead = (K, nu, nv, Pt, o = {}) => pour(K, nu, nv, Pt, { col: PELLET, uv: () => [0, 0], surf: [0, 0, 0, 0.5], ...o, mat: 'bead' });
// a heap of pellets: round foot, soft top, the slope loose stuff lies at
export function heap(K, r, { w = 3, d = w, h = w * 0.3, n = 14, m = 5, col = PELLET, x = 0, y = 0, z = 0, ry = 0, dust = 0.5, sink = 0.15, lean = 0 } = {}) {
  const sd = r() * 9; K.at(x, y - sink, z, ry, () => bead(K, n, m, (i, j) => { const a = i / n * TAU, t = 1 - j / m, k = 1 + 0.10 * Math.sin(a * 3 + sd) + 0.06 * Math.sin(a * 7 + sd * 2); return [Math.cos(a) * w * t * k + lean * (1 - t) * w, h * Math.pow(1 - t, 0.9) * (1 - 0.12 * (1 - t)) * (1 + 0.05 * Math.sin(a * 5 + sd)), Math.sin(a) * d * t * k]; }, { wrap: true, flip: true, col, surf: [0, 0, 0, dust] }));
}
// what has blown up against something: high along x at the back (z = 0), running out towards +z
export function bank(K, r, len, { h = 1, d = 2.4, n = Math.max(4, Math.round(len / 1.4)), m = 4, dust = 0.5, col = PELLET, y = 0 } = {}) {
  const sd = r() * 9, H = (u) => (0.55 + 0.45 * Math.sin(u * 5.1 + sd) * Math.sin(u * 2.3 + sd * 2)) * sst(0, 0.12, u) * sst(1, 0.88, u); bead(K, n, m, (i, j) => { const u = i / n, t = j / m, q = H(u); return [(u - 0.5) * len, y - 0.12 + (h * q + 0.12) * Math.pow(1 - t, 1.5), t * d * (0.5 + 0.7 * q)]; }, { col, surf: [0, 0, 0, dust], flip: true });
}
// torn sheeting: Pt gives the points, w and h how big it is
export function film(K, nu, nv, Pt, { col = HUE.milk, w = 4, h = 3, wet = 0.1, dirt = 0.2, skip = null, glow = 0 } = {}) { pour(K, nu, nv, Pt, { col, uv: (i, j) => [i / nu * w, j / nv * h], surf: [FILM, glow, wet, dirt], skip, mat: 'film' }); }
// a rag of it hanging from A to B, h long, torn below
export function rag(K, r, A, B0, h, { nu = 7, nv = 5, sag = 0.4, blow = 0.5, col = null, dirt = 0.25, tear = 0.55 } = {}) {
  const sd = r() * 9, l = Math.hypot(B0[0] - A[0], B0[1] - A[1], B0[2] - A[2]) || 1, nx = (B0[2] - A[2]) / l, nz = -(B0[0] - A[0]) / l, end = Array.from({ length: nu + 1 }, (_, i) => h * (1 - tear * Math.pow(r(), 1.3)) * (0.75 + 0.25 * Math.sin(i * 1.3 + sd)));
  film(K, nu, nv, (i, j) => { const u = i / nu, v = j / nv, L = end[i] * v, q = (Math.sin(u * 7 + sd + v * 2) * 0.16 + Math.sin(u * 17 + sd) * 0.06 + blow * v * v * (0.6 + 0.4 * Math.sin(u * 4 + sd))) * h * 0.35; return [A[0] + (B0[0] - A[0]) * u + nx * q, A[1] + (B0[1] - A[1]) * u - sag * 4 * u * (1 - u) - L, A[2] + (B0[2] - A[2]) * u + nz * q]; }, { w: l, h, col: col || mixc(HUE.milk, HUE.grey, r() * 0.6), dirt });
}
// one frozen drip: hangs from y0 down to y1. reach: it got to the ground and made a foot there
export function drip(K, r, x, y0, y1, z, rad, { reach = false, amber = r(), glow = 0.12, n = 9, m = 8, wet = 0.6, bow = 0.25 } = {}) {
  const sd = r() * 9, H = y0 - y1, bx = R(r, -bow, bow), bz = R(r, -bow, bow), k0 = 1.5 + r() * 0.8; // thick where it left, thin in the middle, a bead at the end
  tube(K, (t) => [x + bx * Math.sin(t * 2.6 + sd), y0 - H * t, z + bz * Math.sin(t * 2.1 + sd * 2)], (t, a) => { const top = k0 * Math.pow(1 - t, 3.0), body = 0.62 - 0.25 * t, foot = reach ? 1.5 * Math.pow(t, 9) * 1.6 : 0.42 * Math.exp(-Math.pow((t - 0.93) / 0.05, 2)) - (t > 0.97 ? 0.45 : 0); return Math.max(0.02, rad * (body + top + foot) * (1 + 0.10 * Math.sin(a * 3 + t * 5 + sd) + 0.05 * Math.sin(t * 40 + sd))); },
    { n, m, len: H, tiles: Math.max(1, Math.round(rad * 5)), close: !reach, col: (t, a) => mul(HONEY(clamp(amber + 0.35 * t - 0.15 + 0.12 * Math.sin(a * 2 + t * 9 + sd), 0, 1)), 0.92 + 0.2 * t), surf: (t) => [FLOW, glow * (0.6 + 0.9 * t), wet, reach ? 0.35 * Math.pow(t, 4) : 0.05] });
}
// a wall of drips that ran together: folds along x, w wide, from y0 down to foot(u) at the bottom
export function curtain(K, r, w, y0, foot, { nu = Math.max(8, Math.round(w * 3)), nv = 9, deep = 0.55, amber = 0.5, glow = 0.16, lean = 0, both = true } = {}) {
  const sd = r() * 20, ph = (u) => u * w * 1.9 + 0.8 * Math.sin(u * w * 0.55 + sd), F = (u, v) => deep * (0.55 + 0.45 * v) * (0.62 * Math.sin(ph(u)) + 0.30 * Math.sin(u * w * 4.7 + sd) + 0.35 * Math.sin(u * w * 0.8 + sd * 2)), tip = (u) => foot(u) + 0.55 * deep * Math.sin(ph(u) + 1.57) * 0.5 + (foot(u) > 1 ? 1.3 * (1 - sst(0, 0.8, Math.min(u, 1 - u) * w)) : 0);
  for (const side of both ? [0, 1] : [0]) sheet(K, nu, nv, (i, j) => { const u = i / nu, v = j / nv, y1 = tip(u), e = side ? -1 : 1, thick = (0.20 + 0.22 * Math.max(0, Math.sin(ph(u)))) * (j === nv ? 0.05 : 1) * (0.6 + 0.4 * v) * (0.08 + 0.92 * sst(0, 0.45, Math.min(u, 1 - u) * w)); return [(u - 0.5) * w, y0 + (y1 - y0) * v, F(u, v) + lean * v + e * thick]; },
    { col: (i, j) => { const u = i / nu, v = j / nv; return mul(HONEY(clamp(amber + 0.42 * Math.sin(ph(u) * 0.5 + sd) * 0.6 + 0.25 * v - 0.12, 0, 1)), 0.85 + 0.25 * v); }, uv: (i, j) => [i / nu * w * 1.5, j / nv * (y0 - foot(0.5))], surf: (i, j) => [FLOW, glow * (0.35 + 0.65 * j / nv) * (0.7 + 0.6 * Math.max(0, Math.sin(ph(i / nu) + 3.1))), 0.55, 0.12], flip: !!side });
}

// ---- the company's mark ------------------------------------------------------------
// four rounded squares and a bigger one over their middle, its line open in three places; x, y, s: where and how big on the canvas
export function mark(g, x, y, s, ink, ground) {
  const u = s / 190, box = (a, b, w, h, q) => { g.beginPath(); g.moveTo(x + (a + q) * u, y + b * u); for (const [cx, cy, ex, ey] of [[a + w, b, a + w, b + h], [a + w, b + h, a, b + h], [a, b + h, a, b], [a, b, a + w, b]]) g.arcTo(x + cx * u, y + cy * u, x + ex * u, y + ey * u, q * u); g.closePath(); };
  g.save(); g.lineWidth = 6.5 * u; g.strokeStyle = ink; g.lineCap = 'butt'; for (const [a, b] of [[3, 3], [98, 3], [3, 98], [98, 98]]) { box(a, b, 88, 88, 18); g.stroke(); }
  box(50, 14, 118, 118, 24); g.fillStyle = ground; g.fill(); g.lineWidth = 8 * u; g.beginPath(); g.moveTo(x + 50 * u, y + 108 * u); g.lineTo(x + 50 * u, y + 38 * u); g.arcTo(x + 50 * u, y + 14 * u, x + 74 * u, y + 14 * u, 24 * u); g.lineTo(x + 142 * u, y + 14 * u); g.stroke();
  g.beginPath(); g.moveTo(x + 168 * u, y + 40 * u); g.lineTo(x + 168 * u, y + 108 * u); g.arcTo(x + 168 * u, y + 132 * u, x + 144 * u, y + 132 * u, 24 * u); g.lineTo(x + 74 * u, y + 132 * u); g.stroke(); g.restore();
}
export { HUE, TAU, clamp, mul, mixc, sst, R, sheet, tube, run, SHELL, FLOW, FILM };
export const { SINEW, BITS, BONE, mix } = P;
