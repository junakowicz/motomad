import * as THREE from 'three';
import { now as lvl } from './detail.js';
import { FINE, tiles } from './finish.js';

// ---------------------------------------------------------------------------
// Shared material layer. Everything solid is MeshStandardMaterial now, and
// everything static additionally runs through `grunge`: a triplanar pass that
// stains, pits, rusts and dusts the surface from one baked grime tile, in
// world space, so a plain box arrives already thirty years old.
// ---------------------------------------------------------------------------

export const shared = { keepAlpha: { value: 0 }, // 1 outside the race: vehicles stay opaque on a plain canvas
 
  time: { value: 0 },
  grime: { value: null },
  dust: { value: new THREE.Color(0x9a8464) },
  wet: { value: 0 },
  bounce: { value: new THREE.Color(0) }, // light the ground throws back up at whoever rides over it (world.js); none indoors
  decals: { value: null }, // every painted back and bike of a scene on one sheet (decals.js)
  // a hole torn in the ground (disasters.js): centre + road direction, half size + on, and its ragged outline
  holeA: { value: new THREE.Vector4(0, 0, 0, 1) }, holeB: { value: new THREE.Vector4(1, 1, 0, 0) }, holeT: { value: null },
};
export const HOLE = {
  uniforms: (sh) => { sh.uniforms.uHoleA = shared.holeA; sh.uniforms.uHoleB = shared.holeB; sh.uniforms.tHole = shared.holeT; },
  decl: 'uniform vec4 uHoleA,uHoleB; uniform sampler2D tHole;',
  cut: (w) => `if(uHoleB.z>0.5){ vec2 hd=${w}.xz-uHoleA.xy, hq=vec2(dot(hd,vec2(uHoleA.w,-uHoleA.z)),dot(hd,uHoleA.zw))/uHoleB.xy; if(max(abs(hq.x),abs(hq.y))<1.0&&textureLod(tHole,hq*0.5+0.5,0.0).r>0.5) discard; }`,
};

// ---- aerial perspective -----------------------------------------------------
// Replaces three's flat fog in every stock shader: distance measured radially,
// exponential body with a guaranteed close at the far plane, thicker in low
// ground, and tinted toward the sun with the same formula the sky's haze band
// uses, so terrain melts into the sky with no seam. scene.fog.near doubles as
// a density dial (60 = nominal) that the zone moods drive.
const STOCK = {}; for (const k of ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment', 'cube_uv_reflection_fragment']) STOCK[k] = THREE.ShaderChunk[k];
// the hub and menus use three's own fog: hand the chunks back after a race
export function restoreFog() { Object.assign(THREE.ShaderChunk, STOCK); }
export function installFog(sunDir, sunGlow, haloP = 9) {
  const v = (x) => `vec3(${x.x.toFixed(5)},${x.y.toFixed(5)},${x.z.toFixed(5)})`;
  const g = `vec3(${sunGlow.r.toFixed(5)},${sunGlow.g.toFixed(5)},${sunGlow.b.toFixed(5)})`;
  const C = THREE.ShaderChunk;
  // the light of the sky comes out of a stack of blurred pictures: LOW takes the nearest one instead of mixing two
  C.cube_uv_reflection_fragment = lvl.rank > 1 ? STOCK.cube_uv_reflection_fragment : STOCK.cube_uv_reflection_fragment.replace('float mipInt = floor( mip );', 'mip = floor( mip + 0.5 ); mipF = 0.0; float mipInt = mip;');
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vFogW;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogW = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogW;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG
    { float fD = length(vFogW); vec3 fV = vFogW / max(fD, 1e-3);
    #ifdef FOG_EXP2
      float fF = 1.0 - exp(-fogDensity * fogDensity * fD * fD);
    #else
      float fK = fogNear / 60.0;
      float fLow = 1.0 + 0.4 * exp(-max(0.0, cameraPosition.y + vFogW.y - 2.0) * 0.05);
      float fF = 1.0 - exp(-pow(fD * fK * fLow / (fogFar * 0.92), 1.5));
      fF = max(fF, smoothstep(0.72, 1.0, fD / fogFar));
    #endif
      float fS = max(dot(fV, ${v(sunDir)}), 0.0);
      vec3 fC = fogColor + ${g} * (pow(fS, ${haloP.toFixed(1)}) * 0.55 + pow(fS, 4.0) * 0.10);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fC, clamp(fF, 0.0, 1.0)); }
  #endif`;
}

// LOW looks at the grime from the one side the wall faces most, not from three at once
// calm: [x, y, z, inner, outer], a place on a rider where the grime is only seen from far off: broad and soft, no cracks and no spots
const TRI = (calm) => /* glsl */ `
  uniform sampler2D tGrime; uniform vec3 uDust; uniform float uWetK; uniform vec4 uGr;
  varying vec3 vGW; varying vec3 vGN;
  vec4 gG; float gUp; float gRustM;${calm ? `
  vec4 broad(vec2 u,float s){ float m=exp2(s)/float(textureSize(tGrime,0).x); vec2 a=dFdx(u), b=dFdy(u); return textureGrad(tGrime,u,a*max(1.0,m/max(length(a),1e-6)),b*max(1.0,m/max(length(b),1e-6))); } // never finer than that, however close the eye is` : ''}
  void triGrime(){
    vec3 n=normalize(vGN); vec3 w=pow(abs(n),vec3(5.0)); w/=(w.x+w.y+w.z); vec3 p=vGW*uGr.w; ${calm ? `float soft=4.6*(1.0-smoothstep(${calm[3].toFixed(3)},${calm[4].toFixed(3)},length((vGW-vec3(${calm.slice(0, 3).map((x) => x.toFixed(3)).join(',')}))*vec3(0.75,1.0,1.0))));` : ''}
    vec4 far=texture2D(tGrime,p.xz*0.13+p.y*0.09);
    ${lvl.rank > 1 ? `vec4 a=${calm ? 'broad(p.zy,soft)' : 'texture2D(tGrime,p.zy)'}, b=${calm ? 'broad(p.xz,soft)' : 'texture2D(tGrime,p.xz)'}, c=${calm ? 'broad(p.xy,soft)' : 'texture2D(tGrime,p.xy)'};
    gG=a*w.x+vec4(b.rg,0.0,b.a)*w.y+c*w.z;` : `bool top=w.y>0.5; gG=${calm ? 'broad(top?p.xz:w.x>w.z?p.zy:p.xy,soft)' : 'texture2D(tGrime,top?p.xz:w.x>w.z?p.zy:p.xy)'}; if(top) gG.b=0.0;`} gG.r=mix(gG.r,far.r,0.45); gUp=n.y;
  }
  vec3 gBump(vec3 N, float h, float k){
    vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1);
    vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k; return normalize(abs(det)*N-g);
  }
`;

const TRI_LEAN = /* glsl */ `
  uniform sampler2D tGrime; uniform vec3 uDust; uniform float uWetK; uniform vec4 uGr; varying vec3 vGW; varying vec3 vGN; vec4 gG; float gUp; float gRustM;
  void triGrime(){ vec3 n=normalize(vGN), w=abs(n), p=vGW*uGr.w; bool top=w.y>0.71; gG=texture2D(tGrime,top?p.xz:w.x>w.z?p.zy:p.xy); if(top) gG.b=0.0; gG.r=mix(gG.r,0.406,0.45); gUp=n.y; }
`;

// Layered wear for machines people kept alive: topcoat over primer over steel.
// Paint lets go where metal is folded or handled (aWear.y, from the geometry),
// low parts carry mud, and everything around the engine is black with oil.
// aWear: x painted, y edge exposure, z on at all, and what it is made of (finish.js; guns share the material)
const WORN = /* glsl */ `
  centroid varying vec3 vWear; float gBare, gOil;
  float wh(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
  float wn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float wf(vec3 p){ return wn(p)*0.52+wn(p*2.13+7.1)*0.28+wn(p*4.4+3.7)*0.2; }
`;
const WORN_COLOR = /* glsl */ `
  gBare=0.0; gOil=0.0; float wRust=0.0, wMud=0.0;
  if(vWear.z>0.5){ vec3 q=vGW; float nearK=clamp(1.4-length(vViewPosition)/22.0,0.0,1.0);
    float a=wf(q*8.0), b=mix(0.5,wf(q*34.0+a*2.0),nearK);
    float scr=smoothstep(0.80,0.90,wn(vec3(q.x*60.0,q.y*170.0+q.z*40.0,q.z*7.0)))*smoothstep(0.45,0.62,a)*nearK;
    float c=a*0.62+b*0.50+vWear.y*0.34+scr*0.22, pt=vWear.x;
    vec3 col=diffuseColor.rgb; float L=dot(col,vec3(0.3,0.59,0.11));
    col=mix(col,L*vec3(0.95,0.84,0.68)+0.006,0.06+0.16*smoothstep(0.1,0.9,gUp)); col*=0.62+0.56*a; // chalked by the sun, blotchy
    float grub=smoothstep(0.60,0.36,wf(q*3.1+4.0)), drip=smoothstep(0.52,0.78,wn(vec3(q.x*46.0,q.y*3.0,q.z*46.0)))*smoothstep(0.35,0.6,a);
    col=mix(col,col*vec3(0.40,0.35,0.29)+vec3(0.012,0.009,0.006),clamp(grub*0.75+drip*0.5*(1.0-abs(gUp)),0.0,0.9)); // hand grime and old rain
    vec3 prim=mix(vec3(0.17,0.065,0.042),vec3(0.20,0.20,0.19),step(0.5,wn(q*2.3+9.0)));
    float pr=smoothstep(0.665,0.685,c); gBare=smoothstep(0.715,0.735,c)*pt;
    col=mix(col,prim,pr); col=mix(col,vec3(0.25,0.24,0.23)*(0.7+0.6*b),gBare/max(pt,0.001));
    diffuseColor.rgb=mix(diffuseColor.rgb,col,pt);
    wRust=pt*smoothstep(0.735,0.82,c+(a-0.5)*0.22); // the middle of a chip has had years to rust
    vec3 e=(q-vec3(0.0,0.42,0.02))*vec3(2.6,3.4,2.5); gOil=exp(-dot(e,e))*smoothstep(0.34,0.62,a)*0.85;
    wMud=smoothstep(0.58,0.10,q.y+(a-0.5)*0.7)*smoothstep(0.36,0.60,b*0.6+a*0.5)*0.72;
  }
`;

// With smoothed edges a pixel is painted even when only its corner touches a triangle, and its colour is then
// reckoned at the middle of the pixel, outside the triangle: on a sliver that runs off to hundreds or below zero,
// and the glow makes a coloured flash of it. `centroid` reckons it where the two really meet.
export const inside = (k) => THREE.ShaderChunk[k].replace(/varying /g, 'centroid varying ');

// POTATO: the same wear, but the blotches come out of the one look at the grime that has been taken anyway. Above,
// every pixel of a machine throws about a hundred dice for them
const WORN_COLOR_LEAN = /* glsl */ `
  gBare=0.0; gOil=0.0; float wRust=0.0, wMud=0.0;
  if(vWear.z>0.5){ vec3 q=vGW; float a=clamp(0.5+(gG.a-0.724)*0.8+(gG.g-0.09)*0.25,0.0,1.0), b=clamp(0.5+(gG.r-0.406)*0.75,0.0,1.0), c=a*0.62+b*0.50+vWear.y*0.34, pt=vWear.x;
    vec3 col=diffuseColor.rgb; col=mix(col,dot(col,vec3(0.3,0.59,0.11))*vec3(0.95,0.84,0.68)+0.006,0.06+0.16*smoothstep(0.1,0.9,gUp)); col*=0.62+0.56*a;
    col=mix(col,col*vec3(0.40,0.35,0.29)+vec3(0.012,0.009,0.006),0.7*smoothstep(0.42,0.75,gG.r));
    gBare=smoothstep(0.705,0.745,c)*pt; col=mix(col,vec3(0.18,0.13,0.11),smoothstep(0.655,0.695,c)); col=mix(col,vec3(0.25,0.24,0.23)*(0.7+0.6*b),gBare/max(pt,0.001));
    diffuseColor.rgb=mix(diffuseColor.rgb,col,pt); wRust=pt*smoothstep(0.735,0.82,c);
    vec3 e=(q-vec3(0.0,0.42,0.02))*vec3(2.6,3.4,2.5); gOil=exp(-dot(e,e))*smoothstep(0.34,0.62,a)*0.85; wMud=smoothstep(0.58,0.10,q.y+(a-0.5)*0.7)*smoothstep(0.36,0.60,b*0.6+a*0.5)*0.72;
  }
`;

// opts: amt staining, rust, dust, scale (tiles per metre), attr = per-vertex
// (roughness, metalness, rust, emissive) from the prop kit
// Paint somebody put on by hand. aDec: place in the picture, how much of it this
// corner catches, and whose picture (0 the back's, 1 the bike's, more: tile + 2)
const DEC_V = 'attribute vec4 aDec; uniform vec2 uTile; centroid varying vec4 vDec;', DEC_F = 'uniform sampler2D tDec; centroid varying vec4 vDec; float gDec;';
const DEC = /* glsl */ `
  gDec=0.0; { vec2 q=vDec.xy, dx=dFdx(q)*0.94, dy=dFdy(q)*0.94;
    if(vDec.z>0.02&&vDec.w>-0.5&&q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0){
      float T=floor(vDec.w+0.5), b=T>79.5?80.0:T>63.5?64.0:0.0, n=T>79.5?2.0:T>63.5?4.0:8.0; T-=b; float r=floor(T/n+0.001);
      vec4 d=textureGrad(tDec,(vec2(T-r*n,r)+0.03+0.94*q)/n,dx/n,dy/n); d.rgb=min(d.rgb/pow(max(d.a,0.02),2.2),vec3(1.0));
      gDec=d.a*smoothstep(0.25,0.6,vDec.z)*(1.0-0.45*smoothstep(0.5,0.85,gG.r));
      diffuseColor.rgb=mix(diffuseColor.rgb,d.rgb*(0.8+0.3*gG.a),gDec); } }`;

export function grunge(mat, { amt = 0.8, rust = 0.25, dust = 0.55, scale = 0.35, attr = false, bump = 0.012, local = false, lit = null, worn = false, art = false, fine = false, calm = null } = {}) {
  fine &&= worn && attr && lvl.rank > 1; // the grain of things costs up to three more looks at a picture: not on a small machine
  const rides = worn || local === 'bind', lean = lvl.lean; // a machine, or somebody on one
  if (art) mat.userData.tile = { value: new THREE.Vector2(-1, -1) };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tGrime = shared.grime;
    sh.uniforms.uDust = shared.dust;
    sh.uniforms.uWetK = shared.wet; if (rides) sh.uniforms.uBounce = shared.bounce; if (art) { sh.uniforms.tDec = shared.decals; sh.uniforms.uTile = mat.userData.tile; }
    if (fine) sh.uniforms.tFine = tiles();
    sh.uniforms.uGr = { value: new THREE.Vector4(amt, rust, dust, scale) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGW; varying vec3 vGN; ${attr ? 'attribute vec4 aSurf; centroid varying vec4 vSurf;' : ''}${worn ? 'attribute vec3 aWear; centroid varying vec3 vWear;' : ''}${art ? DEC_V : ''}`)
      .replace('#include <color_pars_vertex>', inside('color_pars_vertex'))
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 gw=vec4(transformed,1.0); vec3 gn=objectNormal;
        #ifdef USE_INSTANCING
          gw=instanceMatrix*gw; gn=mat3(instanceMatrix)*gn;
        #endif
        ${local === 'bind' ? 'vGW=position; vGN=normal;' : local ? 'vGW=gw.xyz; vGN=gn;' : 'vGW=(modelMatrix*gw).xyz; vGN=mat3(modelMatrix)*gn;'}
        ${attr ? 'vSurf=aSurf;' : ''} ${worn ? 'vWear=aWear;' : ''} ${art ? 'vDec=vec4(aDec.xyz/8192.0,aDec.w<0.5?uTile.x:aDec.w<1.5?uTile.y:aDec.w-2.0);' : ''} }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${lean ? TRI_LEAN : TRI(calm)}${attr ? 'centroid varying vec4 vSurf;' : ''}${worn ? WORN : ''}${art ? DEC_F : ''}${fine ? FINE : ''}`)
      .replace('#include <color_pars_fragment>', inside('color_pars_fragment'))
      .replace('#include <color_fragment>', `#include <color_fragment>
        triGrime();
        ${worn ? 'if(abs(vWear.z-(vWear.z>0.5?1.0:0.0))>19.5) { gG=vec4(gG.r*0.12,0.0,0.0,0.62); gUp=min(gUp,0.62); }' : ''} // glass and lacquer (CLS.GLASS): somebody wipes it
        ${fine ? 'fine();' : ''} ${art ? DEC : ''}
        ${worn ? (lean ? WORN_COLOR_LEAN : WORN_COLOR) : ''} ${worn && art ? 'gDec*=1.0-gBare;' : ''}
        { float rk=${attr ? 'vSurf.z' : 'uGr.y'};
          float st=gG.r*uGr.x, run=gG.b*uGr.x;
          diffuseColor.rgb*=1.0-0.42*st*smoothstep(0.1,0.7,gG.r)-0.30*run; diffuseColor.rgb*=0.82+0.36*gG.a;
          gRustM=smoothstep(0.52,0.78,gG.r*0.55+gG.g*0.22+run*0.18+gG.a*0.22+(rk-0.5)*0.75)*step(0.01,rk);
          ${worn ? 'gRustM=max(gRustM,wRust);' : ''}
          vec3 rc=mix(vec3(0.20,0.075,0.026),vec3(0.075,0.032,0.018),clamp(gG.g*1.4+gG.a*0.4,0.0,1.0)); rc=mix(rc,vec3(0.34,0.15,0.055),smoothstep(0.55,0.8,gG.a)*0.6);
          diffuseColor.rgb=mix(diffuseColor.rgb,rc,gRustM);
          float dm=smoothstep(0.45,0.95,gUp)*uGr.z*(0.45+0.75*gG.r); diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(0.65+0.5*gG.a),clamp(dm,0.0,0.92)); gRustM=max(gRustM,dm);
          ${worn ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.014,0.012,0.010),gOil); diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(0.34+0.34*gG.a),wMud); gRustM=max(gRustM,wMud);' : ''}
          diffuseColor.rgb*=1.0-uWetK*0.35; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${attr ? 'roughnessFactor=vSurf.x;' : ''} ${art ? 'roughnessFactor=mix(roughnessFactor,0.7,gDec);' : ''} ${fine ? 'roughnessFactor+=fR;' : ''}
        roughnessFactor=clamp(mix(roughnessFactor+(gG.a-0.6)*0.35+gG.r*0.12,0.95,gRustM),0.05,1.0); ${worn ? 'roughnessFactor=mix(roughnessFactor,0.42,max(gBare*(1.0-gRustM),gOil*0.8));' : ''} roughnessFactor=mix(roughnessFactor,roughnessFactor*0.45,uWetK);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${attr ? 'metalnessFactor=vSurf.y;' : ''} ${art ? 'metalnessFactor*=1.0-0.96*gDec;' : ''}
        ${worn ? 'metalnessFactor=mix(metalnessFactor,0.85,gBare); metalnessFactor*=1.0-gOil*0.7;' : ''}
        metalnessFactor*=1.0-gRustM*0.9;`)
      .replace('#include <normal_fragment_maps>', lean ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
        { float bk=${bump.toFixed(4)}*clamp(1.0-length(vViewPosition)/38.0,0.0,1.0); normal=gBump(normal,gG.a+gRustM*0.25${worn ? '-gBare*0.5' : ''},bk); ${fine ? 'vec3 fn=normalize(vGN); normal=normalize(normal+normalMatrix*(fD-fn*dot(fD,fn))*(1.0-0.55*max(gRustM,gOil)));' : ''} }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${attr ? 'totalEmissiveRadiance+=vColor.rgb*vSurf.w;' : ''}
        ${lit ? `{ vec2 wc=vMapUv*vec2(${lit[0]}.0,${lit[1]}.0); vec2 id=floor(wc); vec3 q=fract(vec3(id.xyx+floor(vGW.xzx*0.02)*7.0)*0.1031); q+=dot(q,q.yzx+33.33); float hw=fract((q.x+q.y)*q.z); float gl=smoothstep(0.42,0.2,texture2D(roughnessMap,vRoughnessMapUv).g); float on=step(0.80,hw)*gl; vec3 lc=hw>0.95?vec3(0.35,0.75,1.0):hw>0.92?vec3(1.0,0.25,0.4):vec3(1.0,0.62,0.28); totalEmissiveRadiance+=lc*on*(0.25+1.5*fract(hw*57.0)); }` : ''}`);
    if (rides) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBounce;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float dn=0.5-0.5*inverseTransformDirection(normal,viewMatrix).y; reflectedLight.indirectDiffuse+=uBounce*dn*BRDF_Lambert(material.diffuseColor); }');
    if (fine) sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=fA; reflectedLight.indirectSpecular*=fA*fA; reflectedLight.directSpecular*=mix(1.0,fA,0.6);');
  };
  const key = `grunge${lean ? '-lean' : ''}|${attr}|${local}|${bump}|${lit}|${worn}|${art}|${fine}|${calm}`;
  mat.customProgramCacheKey = () => key;
  return mat;
}

// drop-in successors to the old Lambert / Phong constructors
export function lam(p = {}, g = {}) {
  const { emissiveMap, ...rest } = p;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...rest, ...(emissiveMap ? { emissiveMap } : {}) });
  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
  return g === null ? m : grunge(m, g);
}

export function pho({ shininess = 30, specular, ...p } = {}, g = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: Math.max(0.12, Math.pow(2 / (shininess + 2), 0.38)), metalness: 0.1, ...p });
  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
  return g ? grunge(m, g) : m;
}

// textured building/sheet surfaces (baked sets) with the same ageing on top
export function skin(set, p = {}, g = {}) {
  const m = grunge(new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normal, roughnessMap: set.orm, metalnessMap: set.orm,
    aoMap: set.orm, metalness: 1, roughness: 1, ...p }), { amt: 0.6, rust: 0, dust: 0.5, bump: 0.006, ...g });
  if (m.metalnessMap === set.orm && m.roughnessMap === set.orm && m.aoMap === set.orm) { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh) => { was(sh); oneLook(sh); }; m.customProgramCacheKey = () => key + '|orm'; }
  return m;
}

// The tolerance that keeps walls and hills free of false stripes also cuts off the first hand's breadths of every
// shadow: the wheels of a bike stood in the sun with their shade a step beside them. A road is flat and casts none itself.
export function meetsShadows(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('directionalLightShadows[ i ].shadowNormalBias', 'directionalLightShadows[ i ].shadowNormalBias * 0.1'));
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('directionalLightShadow.shadowBias', 'directionalLightShadow.shadowBias * 0.12'));
}

// shade, roughness and metalness lie in one picture: look at it once, not three times
export function oneLook(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'texelRoughness.r'));
  sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#ifdef USE_METALNESSMAP\n float metalnessFactor = metalness * texelRoughness.b;\n#else\n float metalnessFactor = metalness;\n#endif');
}

// vehicles write alpha 0 so the motion-blur pass can tell "moves with the
// camera" from "world rushing past"
export function maskMotion(root) {
  root.traverse((o) => {
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (!m || !m.isMeshStandardMaterial || m.transparent || m.userData.masked) continue;
      m.userData.masked = true;
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
      m.onBeforeCompile = (sh, r) => {
        prev.call(m, sh, r); sh.uniforms.uKeepA = shared.keepAlpha;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uKeepA;').replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n gl_FragColor.a = uKeepA;');
      };
      m.customProgramCacheKey = () => `mask|${key}`;
    }
  });
}
