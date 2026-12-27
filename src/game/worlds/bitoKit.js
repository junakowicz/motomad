import * as THREE from 'three';
import { hex } from '../kit.js';
import { shared, inside } from '../materials.js';
import { sheet as pour, tube as run } from './sporeKit.js';

// ---------------------------------------------------------------------------
// What BITOMER made: bits mixed with polymers. One material, 'poly', for all
// three roads and towns below Mothercap, so that they are plainly one works.
// It knows what it covers (aSurf.x):
//   SHELL  cast polymer: milky, a parting line, light comes a little way in
//   SINEW  bundled fibres under tension, wet; the fibres run along v
//   BITS   squares set in polymer. Some are lit, in the colour you give, and the
//          light travels along v; the squares themselves are old dark resin
//   FILM   thin and see-through, wrinkled; hang it with side: both sheets
//   BONE   filled polymer: chalky, full of pores where it has broken
//   FLOW   ran, dripped and set; glossy, with the lines it ran along
//   aSurf  kind, light of its own (BITS: how many are lit, 0..1), wetness, dirt
//   uv     in metres: u round or across, v along
// sheet() and tube() take the same options as the ones in sporeKit.js.
// ---------------------------------------------------------------------------
export const SHELL = 0, SINEW = 1, BITS = 2, FILM = 3, BONE = 4, FLOW = 5;
export const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], R = (r, a, b) => a + (b - a) * r();
// old plastic: nothing here is white any more, and the lights are the colour of a waiting room
export const HUE = Object.fromEntries(Object.entries({
  milk: 0xb9b19d, bone: 0xb3a78c, tea: 0xa8906a, amber: 0xb87a34, flesh: 0xb87f68, muscle: 0x59211b, liver: 0x37191a, sinew: 0xc2a884, grey: 0x8c8a82, slate: 0x44484a, tar: 0x16171a, moss: 0x4a4f30,
  jade: 0x6f9a86, sick: 0x9aa65a, lamp: 0xffd9a0, cool: 0xa8e4e0, alarm: 0xff6a3c, on: 0xf4efe0,
}).map(([k, v]) => [k, hex(v)]));

export function polyMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrime = shared.grime; sh.uniforms.uWetK = shared.wet; sh.uniforms.uTime = shared.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; centroid varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN;').replace('#include <color_pars_vertex>', inside('color_pars_vertex'))
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 gw=vec4(transformed,1.0); vec3 gn=objectNormal;
        #ifdef USE_INSTANCING
          gw=instanceMatrix*gw; gn=mat3(instanceMatrix)*gn;
        #endif
        vGW=(modelMatrix*gw).xyz; vGN=mat3(modelMatrix)*gn; vSk=aSurf; vMu=uv; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tGrime; uniform float uWetK, uTime; centroid varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN; float pH, pThin, pGloss, pLit;
      float ph1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec4 pTri(vec3 p, vec3 w){ return texture2D(tGrime,p.zy)*w.x+texture2D(tGrime,p.xz)*w.y+texture2D(tGrime,p.xy)*w.z; }
      vec3 pBump(vec3 N, float h, float k){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k; return normalize(abs(det)*N-g); }`).replace('#include <color_pars_fragment>', inside('color_pars_fragment'))
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 gn=normalize(vGN), w=pow(abs(gn),vec3(4.0)); w/=w.x+w.y+w.z; float K=floor(vSk.x+0.5), vd=length(vViewPosition), nearK=clamp(1.3-vd/70.0,0.0,1.0);
        vec4 a=pTri(vGW*0.17,w), b=pTri(vGW*0.04+0.37,w), c=pTri(vGW*0.9,w); vec3 col=diffuseColor.rgb; pThin=0.0; pLit=0.0; pGloss=0.45; pH=a.a*0.25;
        float dirt=vSk.w*smoothstep(0.30,0.85,b.r*0.6+a.r*0.55);
        if(K<0.5){ // cast: nearly even, with the join of the mould and the swirl it cooled with
          vec4 s=texture2D(tGrime,vMu*vec2(0.05,0.013)+b.rg*0.10); col*=0.86+0.22*s.a+0.10*a.a; col=mix(col,col*vec3(1.0,0.86,0.62),smoothstep(0.35,0.9,s.r)*0.5); // it goes yellow in patches
          float x=abs(fract(vMu.x*0.125)-0.5)*8.0, fw=fwidth(vMu.x)*1.3, l=1.0-smoothstep(0.03,0.03+fw,x); l*=clamp(0.05/max(fw,0.01),0.0,1.0); col*=1.0-0.35*l; pH+=0.7*l; col*=1.0-0.30*smoothstep(0.55,0.9,c.g)*nearK; pThin=0.34; pGloss=0.42+0.25*a.a; }
        else if(K<1.5){ // fibres
          vec4 f=texture2D(tGrime,vMu*vec2(0.9,0.030)), g=texture2D(tGrime,vMu*vec2(3.6,0.10)+0.4); float q=f.a*0.6+g.a*0.4; col*=0.42+0.95*q; col=mix(col,col*vec3(1.25,1.2,1.12),smoothstep(0.62,0.85,g.a)*0.6); pH=q*1.5; pThin=0.22; pGloss=0.26+0.3*(1.0-q); }
        else if(K<2.5){ // squares, half a metre each, let in flush; every fourth one is really four
          vec2 q=vMu*2.0, id=floor(q); float sp=step(0.74,ph1(id*0.37+7.0)); vec2 q2=mix(q,q*2.0,sp); id=mix(id,floor(q2)+91.0,sp); vec2 f=abs(fract(q2)-0.5); float fw=fwidth(q2.x)+fwidth(q2.y), e=max(f.x,f.y), far=clamp(fw*0.7,0.0,1.0);
          float gap=mix(smoothstep(0.42-fw*0.5,0.42+fw*0.5,e),0.28,far), n=ph1(id), on=step(1.0-vSk.y,ph1(id+17.3)), wave=0.35+0.65*smoothstep(0.0,0.16,fract(vMu.y*0.018-uTime*0.34+n*0.12))*smoothstep(1.0,0.35,fract(vMu.y*0.018-uTime*0.34+n*0.12)); wave*=0.75+0.25*step(0.06,fract(n*7.0+uTime*(0.2+n)));
          float lip=(1.0-far)*smoothstep(0.30,0.33,e)*(1.0-gap), dead=step(0.93,ph1(id+3.1)); pLit=mix(on,vSk.y,far)*(1.0-gap)*wave*(1.0-dead); // the colour is the colour of its light; the square itself is old resin
          col=mix(vec3(0.030,0.031,0.030),vec3(0.30,0.275,0.225),n*n*0.9)*(0.7+0.5*a.a)*(1.0-0.35*lip); col=mix(col,vec3(0.010,0.011,0.012),max(gap,dead*(1.0-far)*0.8)); col=mix(col,col*0.4,pLit); pH=(1.0-gap)*(0.6+0.8*n)*(1.0-far); pGloss=0.5-0.2*n; }
        else if(K<3.5){ // film: a screen door, so it needs no sorting; dense where it folds
          vec4 f=texture2D(tGrime,vMu*vec2(0.35,0.06)), g=texture2D(tGrime,vMu*vec2(0.9,0.22)+0.3); float fold=smoothstep(0.45,0.8,f.a*0.7+g.a*0.4), face=abs(dot(normalize(vNormal),normalize(vViewPosition)));
          float op=clamp(0.20+0.45*fold+0.45*(1.0-face)+0.5*dirt,0.0,1.0), ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); if(ign>op) discard; col*=0.8+0.5*fold; pH=f.a+g.a*0.6; pThin=0.42; pGloss=0.16; }
        else if(K<4.5){ vec4 g=texture2D(tGrime,vMu*vec2(0.5,0.09)); col*=0.74+0.30*g.a+0.12*a.a; float pore=smoothstep(0.60,0.82,c.g*0.6+c.a*0.45)*nearK; col*=1.0-0.55*pore; pH=g.a*0.5-pore*0.9; pThin=0.12; pGloss=0.82; }
        else { vec4 f=texture2D(tGrime,vMu*vec2(0.8,0.05)+b.rg*0.2); col*=0.78+0.34*f.a; pH=f.a*1.1; pThin=0.42; pGloss=0.12+0.16*a.r; }
        col*=1.0-0.62*dirt; pGloss=mix(pGloss,0.92,dirt); pThin*=1.0-dirt; pGloss=mix(pGloss,min(pGloss,0.14),vSk.z);
        float up=smoothstep(0.35,0.9,gn.y)*step(0.02,vSk.w); col=mix(col,vec3(0.10,0.085,0.062)*(0.7+0.6*a.a),up*vSk.w*0.5*smoothstep(0.3,0.7,a.r+b.a*0.3)); // dust lies where dust can
        diffuseColor.rgb=col*(1.0-0.22*uWetK); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(pGloss,min(pGloss,0.2),uWetK*0.7)+(pH-0.5)*0.08,0.07,1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float vd=length(vViewPosition), bk=0.07*clamp(1.0-vd/75.0,0.0,1.0)*clamp(vd/9.0,0.12,1.0); normal=pBump(normal,pH,bk); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float K=floor(vSk.x+0.5); if(K>1.5&&K<2.5) totalEmissiveRadiance+=vColor.rgb*pLit*2.6; else totalEmissiveRadiance+=vColor.rgb*vSk.y*(0.85+0.15*sin(uTime*0.8+vMu.y*0.3)); }
      #if NUM_DIR_LIGHTS > 0
      { // light that went in on the far side and came out on this one, warmer
        vec3 L=directionalLights[0].direction, V=normalize(vViewPosition), n=normalize(vNormal); float through=pow(clamp(dot(V,-normalize(L+n*0.35))*0.5+0.5,0.0,1.0),3.0), wrap=clamp((dot(n,L)+0.55)/1.55,0.0,1.0);
        totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*vec3(1.0,0.82,0.60)*pThin*(0.050*through+0.034*wrap); }
      #endif`);
  };
  m.customProgramCacheKey = () => 'poly';
  return m;
}
// once per Kit, before the first sheet: K.mats.poly has to be there when it builds
export const ready = (K) => { K.mats.poly ||= polyMat(); return K; };
export const sheet = (K, nu, nv, P, o = {}) => pour(K, nu, nv, P, { surf: [SHELL, 0, 0, 0.3], ...o, mat: 'poly' });
export const tube = (K, path, rad, o = {}) => run(K, path, rad, { surf: [SINEW, 0, 0.3, 0.2], tiles: 2, ...o, mat: 'poly' });
void THREE;
