import * as THREE from 'three';
import { hex } from '../kit.js';
import { shared, inside, HOLE } from '../materials.js';
import { mbuf, tube as run } from './sporeKit.js';

// ---------------------------------------------------------------------------
// Printed matter: everything on FIRST DRAFT that came out of the nozzle. One
// material, 'print', poured into the Kit's buffers like the rest.
//   aSurf  what it is, how high one line is (m), dirt, weeds and moss
//   uv     WALL: along it, and up through the layers; TOP, UNDER: any two axes
//          in the plane; LINE: round it in tiles, along it in metres
//   WALL   the side of a print: lines lying on each other, a seam where each began
//   TOP    a finished or unfinished face from above: the infill, line by line
//   UNDER  a face that was printed over nothing much: the lines sag
//   LINE   one single line of plastic, as it fell
//   BED    the plate it is all printed on: a grid, and dust
//   PROP   what only holds something up: thin, open, badly joined
// Lines finer than the picture can show turn into their own average, so nothing
// flickers in the distance. The groove normals come from the slope of uv, not
// from differences between neighbouring pixels, for the same reason.
// ---------------------------------------------------------------------------
export const WALL = 0, TOP = 1, UNDER = 2, LINE = 3, BED = 4, PROP = 5;
export const TAU = Math.PI * 2, Q = Math.PI / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], R = (r, a, b) => a + (b - a) * r(), pick = (r, l) => l[Math.floor(r() * l.length)];
// sixty years of sun on cheap plastic, and the colours somebody was only trying out
export const HUE = Object.fromEntries(Object.entries({
  bone: 0xa89c84, sand: 0x9c8b6c, grey: 0x85827a, stone: 0x746f66, slate: 0x4f5250, tea: 0x8d7350, putty: 0x918a76, milk: 0xb4ac98, soil: 0x5f5241, tar: 0x1b1b1b,
  brick: 0x8a5644, sage: 0x74795a, blue: 0x5b6d78, mustard: 0xa3823f, rose: 0x9a7468, coal: 0x33322f, ember: 0xff7a32,
}).map(([k, v]) => [k, hex(v)]));

export function printMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrime = shared.grime; sh.uniforms.uWetK = shared.wet; sh.uniforms.uDustC = shared.dust; HOLE.uniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; centroid varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN;').replace('#include <color_pars_vertex>', inside('color_pars_vertex'))
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 gw=vec4(transformed,1.0); vec3 gn=objectNormal;
        #ifdef USE_INSTANCING
          gw=instanceMatrix*gw; gn=mat3(instanceMatrix)*gn;
        #endif
        vGW=(modelMatrix*gw).xyz; vGN=mat3(modelMatrix)*gn; vSk=aSurf; vMu=uv; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tGrime; uniform float uWetK; uniform vec3 uDustC; ${HOLE.decl} centroid varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN; float pGloss, pTilt, pLump; vec2 pAxis;
      float ph1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
      vec4 pTri(vec3 p, vec3 w){ return texture2D(tGrime,p.zy)*w.x+texture2D(tGrime,p.xz)*w.y+texture2D(tGrime,p.xy)*w.z; }
      // one bundle of lines: c counts them. gives groove, which side of the line this is, and how much of it can be seen
      vec3 pLines(float c, float fw){ float f=fract(c)*2.0-1.0, see=1.0-smoothstep(0.22,0.62,fw); return vec3(mix(0.24,smoothstep(0.55-fw,1.0,abs(f)),see),f*abs(f)*see,see); }`).replace('#include <color_pars_fragment>', inside('color_pars_fragment'))
      .replace('#include <color_fragment>', `${HOLE.cut('vGW')}
      #include <color_fragment>
      { vec3 gn=normalize(vGN), w=pow(abs(gn),vec3(4.0)); w/=w.x+w.y+w.z; float K=floor(vSk.x+0.5), lay=max(vSk.y,0.02), vd=length(vViewPosition), dirt=vSk.z, green=vSk.w;
        vec4 a=pTri(vGW*0.17,w), b=pTri(vGW*0.037+0.37,w); vec3 col=diffuseColor.rgb, soil=uDustC*1.5; float groove=0.0; pTilt=0.0; pLump=0.0; pAxis=vec2(0.0,1.0); pGloss=0.62;
        if(K<0.5||K>4.5){ // the side of it
          float c=vMu.y/lay, fw=fwidth(c); vec3 l=pLines(c,fw); float id=floor(c), n=ph1(id+37.0), c2=c/7.0, s2=1.0-smoothstep(0.2,0.6,fwidth(c2)), n2=ph1(floor(c2)+11.0);
          col*=1.0+(n-0.5)*0.22*l.z+(n2-0.5)*0.16*s2; groove=l.x; pTilt=l.y*0.85;
          float u=vMu.x/9.0+0.25*floor(n2*4.0), fu=fwidth(vMu.x), sx=abs(fract(u)-0.5)*9.0+(n-0.5)*0.35*l.z, seam=(1.0-smoothstep(0.10,0.22+fu,sx))*clamp(0.3/max(fu,0.01),0.0,1.0); // every line starts somewhere
          col*=1.0-0.30*seam; pLump=seam;
          vec4 st=texture2D(tGrime,vec2(vMu.x*0.085,vMu.y*0.011)+0.2); float run=smoothstep(0.42,0.85,st.r*0.7+b.r*0.4)*dirt; col*=1.0-0.42*run; // what the rain brought down
          float hol=smoothstep(0.80,0.92,ph1(id*3.7+floor(vMu.x*0.7+n*9.0)*1.3))*(1.0-smoothstep(0.08,0.30,fw))*step(0.4,dirt); col*=1.0-0.38*hol; // the pump ran dry
          if(K>4.5){ float t=vMu.x/0.42, ft=fwidth(t), g2=1.0-smoothstep(0.2,0.6,ft); groove=max(groove,mix(0.2,smoothstep(0.7,1.0,abs(fract(t)*2.0-1.0)),g2)*0.7); }
          col=mix(col,soil*0.72,groove*(0.25+0.60*dirt)*smoothstep(0.15,0.6,a.r+b.a*0.4)); col*=1.0-0.42*groove; pGloss=0.52+0.30*a.a+0.2*run; }
        else if(K<2.5){ // from above, or from below: infill
          float flipd=step(0.5,ph1(floor(vGW.y/1.5)+3.0)); vec2 d=mix(vec2(0.7071,0.7071),vec2(0.7071,-0.7071),flipd); float c=dot(vMu,d)/lay, fw=fwidth(c); vec3 l=pLines(c,fw); float n=ph1(floor(c)+71.0);
          col*=1.0+(n-0.5)*0.24*l.z; groove=l.x*0.9; pTilt=l.y*0.7; pAxis=d; if(K>1.5){ col*=0.62; col*=1.0-0.3*l.z*n; pTilt*=1.3; }
          float bed=K<1.5?smoothstep(0.18,0.86,a.r*0.55+b.r*0.62-0.30+dirt*0.42+groove*0.18):0.35*groove; col=mix(col,soil*(0.62+0.55*a.a),bed*0.92); pTilt*=1.0-bed*0.85; col*=1.0-0.34*groove*(1.0-bed); pGloss=mix(0.60,0.96,bed); }
        else if(K<3.5){ // one line on its own: rings where the pump beat, matt where it dried
          float c=vMu.y/lay, fw=fwidth(c); vec3 l=pLines(c,fw); vec4 f=texture2D(tGrime,vMu*vec2(0.7,0.045)); col*=0.80+0.34*f.a; col*=1.0+(ph1(floor(c))-0.5)*0.12*l.z; groove=l.x*0.35; pTilt=l.y*0.30; float dn=smoothstep(0.45,0.85,b.r*0.6+a.r*0.5)*dirt; col=mix(col,soil*0.8,dn*0.75); col*=1.0-0.3*groove; pGloss=0.30+0.25*a.a+0.5*dn; }
        else { // the plate, its grid, and what has blown over it
          vec2 p1=vMu/5.0, p2=vMu/25.0, f1=fwidth(p1), f2=fwidth(p2), g1=abs(fract(p1-0.5)-0.5), g2=abs(fract(p2-0.5)-0.5), wd1=vec2(0.012), wd2=vec2(0.0062);
          vec2 q1=(1.0-smoothstep(wd1,wd1+f1*1.4,g1))*clamp(wd1/max(f1,1e-4)*1.6,0.0,1.0), q2=(1.0-smoothstep(wd2,wd2+f2*1.4,g2))*clamp(wd2/max(f2,1e-4)*1.8,0.0,1.0); float ln=max(max(q1.x,q1.y)*0.42,max(q2.x,q2.y)*0.80);
          float dust=smoothstep(0.38,0.80,b.r*0.75+a.r*0.35+dirt*0.24-0.12); col*=0.86+0.22*a.a; col=mix(col,col*vec3(0.86,0.80,0.72),smoothstep(0.4,0.9,b.g)*0.6); vec4 z=texture2D(tGrime,vGW.xz*vec2(0.004,0.021)); col*=0.90+0.20*z.a;
          col=mix(col,vec3(0.085,0.105,0.115),ln*(1.0-dust*0.72)); col=mix(col,soil*(0.95+0.4*a.a),dust*0.66); pGloss=0.82+0.14*dust; }
        // weather settles where weather can
        float up=smoothstep(0.35,0.85,gn.y), moss=smoothstep(0.44,0.96,b.r*0.55+a.r*0.40+(green-0.5)*0.55+groove*0.12)*step(0.02,green)*(K<0.5?0.30+0.5*smoothstep(0.55,0.8,b.a):up); 
        col=mix(col,mix(vec3(0.060,0.058,0.026),vec3(0.17,0.150,0.070),a.a)*(0.7+0.5*b.a),moss*0.88); pGloss=mix(pGloss,0.97,moss); pTilt*=1.0-0.6*moss;
        diffuseColor.rgb=col*(1.0-0.25*uWetK); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(pGloss,min(pGloss,0.25),uWetK*0.7),0.12,1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // lean the normal across the line, along the way uv grows
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1), v=dot(vMu,pAxis); vec3 g=(dFdx(v)*r1+dFdy(v)*r2)*sign(det); float gl=length(g);
        if(gl>1e-9) normal=normalize(normal+g/gl*pTilt); }`);
  };
  m.customProgramCacheKey = () => 'print';
  return m;
}
export const ready = (K) => { K.mats.print ||= printMat(); return K; };

// ---- pouring ----------------------------------------------------------------
const V = new THREE.Vector3(), put = (b, K, p, n, c, u, v, s) => { V.set(p[0], p[1], p[2]).applyMatrix4(K.M); b.pos.push3(V.x, V.y, V.z); V.set(n[0], n[1], n[2]).transformDirection(K.M); b.nor.push3(V.x, V.y, V.z); b.col.push3(c[0], c[1], c[2]); b.uv.push2(u, v); b.surf.push4(s); };
// a rectangle: corners counter-clockwise from the outside, one or two normals (left, right), colour below and above
export function face(K, A, B, C, D, nl, nr, lo, hi, uv, s, b = mbuf(K, 'print')) {
  put(b, K, A, nl, lo, uv[0], uv[1], s); put(b, K, B, nr, lo, uv[2], uv[3], s); put(b, K, C, nr, hi, uv[4], uv[5], s); put(b, K, A, nl, lo, uv[0], uv[1], s); put(b, K, C, nr, hi, uv[4], uv[5], s); put(b, K, D, nl, hi, uv[6], uv[7], s); K.verts += 6;
}
const NY = [0, 1, 0], ND = [0, -1, 0];
export function flat(K, P, y, c, s, { up = true, fan = null } = {}) { // a level face, fanned from its middle
  const b = mbuf(K, 'print'), n = P.length, m = fan || [P.reduce((q, p) => q + p[0], 0) / n, P.reduce((q, p) => q + p[1], 0) / n], N = up ? NY : ND, one = (p) => put(b, K, [p[0], y, p[1]], N, c, p[0], p[1], s);
  for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; if (up) { one(m); one(q); one(p); } else { one(m); one(p); one(q); } } K.verts += n * 3;
}
// a wall round an outline [[x, z], ...] (counter-clockwise from above, x right, z towards you), y0 to y1
export function round(K, P, y0, y1, c, s, { out = null, v0 = 0, close = true, lo = 0.62, smooth = false, inner = false } = {}) {
  const n = P.length, T = out || P, sg = inner ? -1 : 1, N = []; let u = 0; const m = close ? n : n - 1, b = mbuf(K, 'print');
  for (let i = 0; i < m; i++) { const p = P[i], q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; N.push([-(q[1] - p[1]) / l * -1 * sg, 0, -(q[0] - p[0]) / l * sg]); }
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % n, p = P[i], q = P[j], p1 = T[i], q1 = T[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-4) continue; let a = N[i], d = N[i];
    if (smooth) { const pr = N[(i - 1 + m) % m], nx = N[(i + 1) % m]; a = [a[0] + pr[0], 0, a[2] + pr[2]]; d = [d[0] + nx[0], 0, d[2] + nx[2]]; }
    const cc = typeof c === 'function' ? c(i) : c, k0 = mul(cc, lo); if (sg > 0) face(K, [q[0], y0, q[1]], [p[0], y0, p[1]], [p1[0], y1, p1[1]], [q1[0], y1, q1[1]], d, a, k0, cc, [u + l, y0 + v0, u, y0 + v0, u, y1 + v0, u + l, y1 + v0], s, b); else face(K, [p[0], y0, p[1]], [q[0], y0, q[1]], [q1[0], y1, q1[1]], [p1[0], y1, p1[1]], a, d, k0, cc, [u, y0 + v0, u + l, y0 + v0, u + l, y1 + v0, u, y1 + v0], s, b); u += l;
  }
}
export const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i)); // outlines are given in the order of the angle
export const rect = (w, d, x = 0, z = 0) => [[x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2], [x - w / 2, z + d / 2]].reverse();
export const disc = (n, q, x = 0, z = 0) => ring(n, (a) => [x + Math.cos(a) * q, z + Math.sin(a) * q]);
// a printed block: side, top, and its belly if it hangs in the air
export function block(K, P, y0, y1, c, { lay = 0.3, dirt = 0.5, green = 0.2, top = true, belly = false, topCol = null, v0 = 0, out = null, lo = 0.62, smooth = false, prop = false } = {}) {
  round(K, P, y0, y1, c, [prop ? PROP : WALL, lay, dirt, green * 0.6], { out, v0, lo, smooth }); if (top) flat(K, out || P, y1, topCol || c, [TOP, lay * 1.4, dirt, green]); if (belly) flat(K, P, y0, mul(c, 0.8), [UNDER, lay * 1.4, dirt * 0.5, 0], { up: false });
}
// one line of plastic along a path: t -> [x, y, z]. A thick one is rounded off where it was cut
export function line(K, path, rad, { n = 7, m = 10, len = 10, col = HUE.bone, lay = 0.5, dirt = 0.5, green = 0.1, close = true } = {}) {
  const rf = typeof rad === 'function' ? rad : () => rad, surf = [LINE, lay, dirt, green]; run(K, path, rf, { n, m, len, tiles: 2, close: close && rf(1) < 0.2, col, surf, mat: 'print' }); if (!close) return;
  for (const e of [0, 1]) { const q = rf(e); if (q < 0.2) continue; const p = path(e), b = path(e ? 0.98 : 0.02), d = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], l = Math.hypot(...d) || 1, y = d.map((v) => v / l), ref = Math.abs(y[1]) > 0.75 ? [1, 0, 0] : [0, 1, 0]; let z = [ref[1] * y[2] - ref[2] * y[1], ref[2] * y[0] - ref[0] * y[2], ref[0] * y[1] - ref[1] * y[0]]; const lz = Math.hypot(...z) || 1; z = z.map((v) => v / lz); const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], bf = mbuf(K, 'print');
    const v = (i, k) => { const a = i / n * TAU, c = Math.cos(k * 0.785), h = Math.sin(k * 0.785), o = [0, 1, 2].map((j) => (x[j] * Math.cos(a) + z[j] * Math.sin(a)) * c + y[j] * h); put(bf, K, [0, 1, 2].map((j) => p[j] + o[j] * q * (k ? 1 : 0.985) - y[j] * h * q * 0.35), o, col, i / n * 2, e * len + k * q * 0.4, surf); }; // half a ball, a little flat
    for (let i = 0; i < n; i++) { v(i, 0); v(i + 1, 1); v(i + 1, 0); v(i, 0); v(i, 1); v(i + 1, 1); v(i, 1); v(i, 2); v(i + 1, 1); } K.verts += n * 9; }
}
