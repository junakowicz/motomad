import * as THREE from 'three';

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
};

// ---- aerial perspective -----------------------------------------------------
// Replaces three's flat fog in every stock shader: distance measured radially,
// exponential body with a guaranteed close at the far plane, thicker in low
// ground, and tinted toward the sun with the same formula the sky's haze band
// uses, so terrain melts into the sky with no seam. scene.fog.near doubles as
// a density dial (60 = nominal) that the zone moods drive.
const STOCK = {}; for (const k of ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment']) STOCK[k] = THREE.ShaderChunk[k];
// the hub and menus use three's own fog: hand the chunks back after a race
export function restoreFog() { Object.assign(THREE.ShaderChunk, STOCK); }
export function installFog(sunDir, sunGlow, haloP = 9) {
  const v = (x) => `vec3(${x.x.toFixed(5)},${x.y.toFixed(5)},${x.z.toFixed(5)})`;
  const g = `vec3(${sunGlow.r.toFixed(5)},${sunGlow.g.toFixed(5)},${sunGlow.b.toFixed(5)})`;
  const C = THREE.ShaderChunk;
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

const TRI = /* glsl */ `
  uniform sampler2D tGrime; uniform vec3 uDust; uniform float uWetK; uniform vec4 uGr;
  varying vec3 vGW; varying vec3 vGN;
  vec4 gG; float gUp; float gRustM;
  void triGrime(){
    vec3 n=normalize(vGN); vec3 w=pow(abs(n),vec3(5.0)); w/=(w.x+w.y+w.z); vec3 p=vGW*uGr.w;
    vec4 a=texture2D(tGrime,p.zy), b=texture2D(tGrime,p.xz), c=texture2D(tGrime,p.xy);
    vec4 far=texture2D(tGrime,p.xz*0.13+p.y*0.09);
    gG=a*w.x+vec4(b.rg,0.0,b.a)*w.y+c*w.z; gG.r=mix(gG.r,far.r,0.45); gUp=n.y;
  }
  vec3 gBump(vec3 N, float h, float k){
    vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1);
    vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k; return normalize(abs(det)*N-g);
  }
`;

// opts: amt staining, rust, dust, scale (tiles per metre), attr = per-vertex
// (roughness, metalness, rust, emissive) from the prop kit
export function grunge(mat, { amt = 0.8, rust = 0.25, dust = 0.55, scale = 0.35, attr = false, bump = 0.012, local = false, lit = null } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tGrime = shared.grime;
    sh.uniforms.uDust = shared.dust;
    sh.uniforms.uWetK = shared.wet;
    sh.uniforms.uGr = { value: new THREE.Vector4(amt, rust, dust, scale) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGW; varying vec3 vGN; ${attr ? 'attribute vec4 aSurf; varying vec4 vSurf;' : ''}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 gw=vec4(transformed,1.0); vec3 gn=objectNormal;
        #ifdef USE_INSTANCING
          gw=instanceMatrix*gw; gn=mat3(instanceMatrix)*gn;
        #endif
        ${local ? 'vGW=gw.xyz; vGN=gn;' : 'vGW=(modelMatrix*gw).xyz; vGN=mat3(modelMatrix)*gn;'}
        ${attr ? 'vSurf=aSurf;' : ''} }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${TRI}${attr ? 'varying vec4 vSurf;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        triGrime();
        { float rk=${attr ? 'vSurf.z' : 'uGr.y'};
          float st=gG.r*uGr.x, run=gG.b*uGr.x;
          diffuseColor.rgb*=1.0-0.42*st*smoothstep(0.1,0.7,gG.r)-0.30*run; diffuseColor.rgb*=0.82+0.36*gG.a;
          gRustM=smoothstep(0.52,0.78,gG.r*0.55+gG.g*0.22+run*0.18+gG.a*0.22+(rk-0.5)*0.75)*step(0.01,rk);
          vec3 rc=mix(vec3(0.20,0.075,0.026),vec3(0.075,0.032,0.018),clamp(gG.g*1.4+gG.a*0.4,0.0,1.0)); rc=mix(rc,vec3(0.34,0.15,0.055),smoothstep(0.55,0.8,gG.a)*0.6);
          diffuseColor.rgb=mix(diffuseColor.rgb,rc,gRustM);
          float dm=smoothstep(0.45,0.95,gUp)*uGr.z*(0.45+0.75*gG.r); diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(0.65+0.5*gG.a),clamp(dm,0.0,0.92)); gRustM=max(gRustM,dm);
          diffuseColor.rgb*=1.0-uWetK*0.35; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${attr ? 'roughnessFactor=vSurf.x;' : ''}
        roughnessFactor=clamp(mix(roughnessFactor+(gG.a-0.6)*0.35+gG.r*0.12,0.95,gRustM),0.05,1.0); roughnessFactor=mix(roughnessFactor,roughnessFactor*0.45,uWetK);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${attr ? 'metalnessFactor=vSurf.y;' : ''}
        metalnessFactor*=1.0-gRustM*0.9;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float bk=${bump.toFixed(4)}*clamp(1.0-length(vViewPosition)/38.0,0.0,1.0); normal=gBump(normal,gG.a+gRustM*0.25,bk); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${attr ? 'totalEmissiveRadiance+=vColor.rgb*vSurf.w;' : ''}
        ${lit ? `{ vec2 wc=vMapUv*vec2(${lit[0]}.0,${lit[1]}.0); vec2 id=floor(wc); vec3 q=fract(vec3(id.xyx+floor(vGW.xzx*0.02)*7.0)*0.1031); q+=dot(q,q.yzx+33.33); float hw=fract((q.x+q.y)*q.z); float gl=smoothstep(0.42,0.2,texture2D(roughnessMap,vRoughnessMapUv).g); float on=step(0.80,hw)*gl; vec3 lc=hw>0.95?vec3(0.35,0.75,1.0):hw>0.92?vec3(1.0,0.25,0.4):vec3(1.0,0.62,0.28); totalEmissiveRadiance+=lc*on*(0.25+1.5*fract(hw*57.0)); }` : ''}`);
  };
  const key = `grunge|${attr}|${local}|${bump}|${lit}`;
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
  return grunge(new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normal, roughnessMap: set.orm, metalnessMap: set.orm,
    aoMap: set.orm, metalness: 1, roughness: 1, ...p }), { amt: 0.6, rust: 0, dust: 0.5, bump: 0.006, ...g });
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
