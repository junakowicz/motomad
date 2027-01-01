import * as THREE from 'three';
import { Kit, hex } from '../kit.js';
import { shared, inside } from '../materials.js';
import { fbm, vnoise } from '../terrain.js';

// ---------------------------------------------------------------------------
// Giant mushrooms, grown rather than drawn: every one is a stem and a cap with
// its own lean, lobes, tears and rot, and gills that are real folds you can
// look up into. The skin is one material, 'myco', which knows what it covers
// (aSurf.x): cap, gills, stem, cut flesh, pores or black slime.
//
// Poured into the Kit's buffers like everything else beside the road, or baked
// once (bake) and scattered as instances through Flora.
//   aSurf  what it is, light of its own, wetness, moss
//   uv     round it in whole tiles, and along it in metres (gills: which one,
//          and how far out)
// ---------------------------------------------------------------------------
export const CAP = 0, GILL = 1, STEM = 2, FLESH = 3, PORE = 4, SLIME = 5;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const R = (r, a, b) => a + (b - a) * r(), mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const HUE = Object.fromEntries(Object.entries({
  ochre: 0x85683f, straw: 0xa28c64, bone: 0xb4a88e, chalk: 0xc4bba6, umber: 0x5d412a, chestnut: 0x6b4327, bark: 0x3d2c1e, rust: 0x8a4a28, brick: 0x7a3524, olive: 0x6f6a3c, black: 0x0c0b0a, slate: 0x4e4a45, grey: 0x857d70, ghost: 0x9dc0a6, moss: 0x4a4f26,
}).map(([k, v]) => [k, hex(v)]));

// ---- the skin -----------------------------------------------------------------
export function mycoMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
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
      uniform sampler2D tGrime; uniform float uWetK, uTime; centroid varying vec4 vSk; varying vec2 vMu; varying vec3 vGW, vGN; float mH, mMoss, mWet, mThin;
      vec4 mTri(vec3 p, vec3 w){ return texture2D(tGrime,p.zy)*w.x+texture2D(tGrime,p.xz)*w.y+texture2D(tGrime,p.xy)*w.z; }
      vec3 mBump(vec3 N, float h, float k){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k; return normalize(abs(det)*N-g); }`).replace('#include <color_pars_fragment>', inside('color_pars_fragment'))
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 gn=normalize(vGN), w=pow(abs(gn),vec3(4.0)); w/=w.x+w.y+w.z; float K=floor(vSk.x+0.5);
        vec4 a=mTri(vGW*0.19,w), b=mTri(vGW*0.045+0.37,w), c=mTri(vGW*0.8,w); float nearK=clamp(1.3-length(vViewPosition)/70.0,0.0,1.0);
        vec3 col=diffuseColor.rgb; float up=gn.y; mThin=0.0; mWet=vSk.z; mH=a.a;
        col*=0.78+0.44*a.a; col*=1.0-0.46*smoothstep(0.35,0.95,b.r)*0.8; // blotches and old bruises
        if(K<0.5){ // cap: fibres running out from the middle, damp and pitted
          vec4 f=texture2D(tGrime,vMu*vec2(1.0,0.10)), g=texture2D(tGrime,vMu*vec2(3.0,0.34)+0.21);
          col*=0.66+0.42*f.a+0.24*g.a; col*=1.0-0.30*f.b-0.25*smoothstep(0.5,0.9,c.g)*nearK; mH=f.a*0.7+g.a*0.6+c.a*0.5*nearK; }
        else if(K<1.5){ // gills: finer ones between the ones that are modelled, and daylight through the thin edge
          float x=vMu.x*4.0, fw=fwidth(x), l=abs(fract(x)-0.5)*2.0; l=mix(l,0.5,clamp(fw*1.4,0.0,1.0)); col*=0.62+0.62*l; col*=1.0-0.35*b.r; mThin=smoothstep(0.30,1.0,vMu.y)*(0.55+0.45*l)*(1.0-0.5*a.r); mH=l*0.5; }
        else if(K<2.5){ // stem: long fibres, wet below
          vec4 f=texture2D(tGrime,vMu*vec2(1.0,0.055)), g=texture2D(tGrime,vMu*vec2(4.0,0.16)+0.4);
          col*=0.60+0.50*f.a+0.26*g.a; col*=1.0-0.34*smoothstep(0.3,0.8,g.r); mH=f.a*0.9+g.a*0.8+c.a*0.4*nearK; }
        else if(K<3.5){ vec4 g=texture2D(tGrime,vMu*vec2(2.0,0.11)); col*=0.74+0.42*g.a; mH=g.a; mThin=0.12; }
        else if(K<4.5){ vec2 q=fract(vMu*3.0+a.rg*0.3)-0.5; float fw=fwidth(vMu.x*3.0), d=smoothstep(0.42,0.18,length(q)); d=mix(d,0.4,clamp(fw*1.6,0.0,1.0)); col*=1.0-0.62*d; mH=1.0-d; mThin=smoothstep(0.5,1.0,vMu.y)*0.4; }
        else mH=a.a*0.3;
        // moss and rot settle where the rain does
        float seat=K>1.5&&K<2.5?1.0:smoothstep(0.30,0.85,up); mMoss=smoothstep(0.42,0.72,b.r*0.62+a.r*0.38+(vSk.w-0.5)*0.55)*seat*step(0.02,vSk.w);
        if(K>0.5&&K<1.5) mMoss=0.0;
        col=mix(col,mix(vec3(0.055,0.062,0.018),vec3(0.13,0.135,0.045),c.a)*(0.6+0.7*a.a),mMoss*0.9); mH+=mMoss*(0.3+c.a*0.8);
        diffuseColor.rgb=col*(1.0-0.28*uWetK); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness; { float ww=clamp(mWet+uWetK*0.6,0.0,1.0)*(1.0-mMoss); roughnessFactor=clamp(mix(0.93,0.30,ww)+(mH-0.7)*0.22,0.08,1.0); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float vd=length(vViewPosition), bk=0.085*clamp(1.0-vd/75.0,0.0,1.0)*clamp(vd/9.0,0.12,1.0); normal=mBump(normal,mH,bk); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vColor.rgb*vSk.y*(0.86+0.14*sin(uTime*0.9+vGW.x*0.21+vGW.z*0.17));
      #if NUM_DIR_LIGHTS > 0
        totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*vec3(1.0,0.80,0.55)*mThin*0.055*max(directionalLights[0].direction.y*0.0+0.8,0.0);
      #endif`);
  };
  m.customProgramCacheKey = () => 'myco';
  return m;
}

// ---- pouring --------------------------------------------------------------------
let Buf = null;
export function mbuf(K, mat = 'myco') { // mat: another skin with the same attributes (bitoKit.js)
  const k = `${K.key}|${mat}`; let b = K.chunks.get(k); if (b) return b;
  if (!Buf) { const q = `${K.key}|kit`, had = K.chunks.has(q); Buf = K.buf('kit').pos.constructor; if (!had) K.chunks.delete(q); }
  b = { mat, pos: new Buf(), nor: new Buf(), col: new Buf(), uv: new Buf(), surf: new Buf() }; K.chunks.set(k, b); return b;
}
// a surface over a grid: P(i,j) -> [x,y,z]. Normals come from the shape itself,
// so lobes and tears shade right. hard: creases between columns stay creases
const G = { p: new Float32Array(0), n: new Float32Array(0) }, _v = new THREE.Vector3();
export function sheet(K, nu, nv, P, { col, uv, surf = [CAP, 0, 0, 0], flip = false, wrap = false, hard = false, skip = null, mat = 'myco' } = {}) {
  const b = mbuf(K, mat), W = nu + 1, n = W * (nv + 1) * 3; if (G.p.length < n) { G.p = new Float32Array(n * 2); G.n = new Float32Array(n * 2); }
  const p = G.p, N = G.n, sg = flip ? -1 : 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = P(i, j), o = (j * W + i) * 3; _v.set(q[0], q[1], q[2]).applyMatrix4(K.M); p[o] = _v.x; p[o + 1] = _v.y; p[o + 2] = _v.z; }
  const cross = (a, a2, c, c2) => { const ux = p[a2] - p[a], uy = p[a2 + 1] - p[a + 1], uz = p[a2 + 2] - p[a + 2], vx = p[c2] - p[c], vy = p[c2 + 1] - p[c + 1], vz = p[c2 + 2] - p[c + 2]; let x = (uy * vz - uz * vy) * sg, y = (uz * vx - ux * vz) * sg, z = (ux * vy - uy * vx) * sg; const l = Math.hypot(x, y, z); return l > 1e-9 ? [x / l, y / l, z / l] : null; };
  const at = (i, j) => (j * W + i) * 3;
  if (!hard) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const i0 = i ? i - 1 : wrap ? nu - 1 : 0, i1 = i < nu ? i + 1 : wrap ? 1 : nu, j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1); let q = cross(at(i0, j), at(i1, j), at(i, j0), at(i, j1));
    if (!q) q = cross(at(i0, j ? j - 1 : 1), at(i1, j ? j - 1 : 1), at(i, j0), at(i, j1)) || [0, sg, 0]; // the pole of a cap
    const o = at(i, j); N[o] = q[0]; N[o + 1] = q[1]; N[o + 2] = q[2];
  }
  const cf = typeof col === 'function' ? col : () => col, sf = typeof surf === 'function' ? surf : null, put = (o, i, j, q, s) => { b.pos.push3(p[o], p[o + 1], p[o + 2]); if (q) b.nor.push3(q[0], q[1], q[2]); else b.nor.push3(N[o], N[o + 1], N[o + 2]); const c = cf(i, j), t = uv(i, j); b.col.push3(c[0], c[1], c[2]); b.uv.push2(t[0], t[1]); b.surf.push4(sf ? sf(i, j) : s); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (skip && skip(i, j)) continue; const a = at(i, j), c = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1); let q = null, q2 = null; if (hard) { q = cross(a, c, a, e) || cross(e, d, a, e) || [0, -1, 0]; q2 = q; }
    if (flip) { put(a, i, j, q, surf); put(d, i + 1, j + 1, q, surf); put(c, i + 1, j, q, surf); put(a, i, j, q2, surf); put(e, i, j + 1, q2, surf); put(d, i + 1, j + 1, q2, surf); }
    else { put(a, i, j, q, surf); put(c, i + 1, j, q, surf); put(d, i + 1, j + 1, q, surf); put(a, i, j, q2, surf); put(d, i + 1, j + 1, q2, surf); put(e, i, j + 1, q2, surf); }
    K.verts += 6;
  }
}

// a round thing along a path. path(t) -> [x,y,z]; rad(t,a) -> metres; col(t,a)
export function tube(K, path, rad, { n = 14, m = 8, col, surf = [STEM, 0, 0, 0.3], tiles = 2, len = 1, close = false, skip = null, inside = false, mat = 'myco' } = {}) {
  const F = []; for (let j = 0; j <= m; j++) { const t = j / m, p = path(t), q0 = path(Math.max(0, t - 0.02)), q1 = path(Math.min(1, t + 0.02)), T = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], l = Math.hypot(...T) || 1; const y = T.map((v) => v / l), ref = Math.abs(y[1]) > 0.75 ? [1, 0, 0] : [0, 1, 0]; let z = [ref[1] * y[2] - ref[2] * y[1], ref[2] * y[0] - ref[0] * y[2], ref[0] * y[1] - ref[1] * y[0]]; const lz = Math.hypot(...z) || 1; z = z.map((v) => v / lz); const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]]; F.push([p, x, z]); }
  sheet(K, n, m, (i, j) => { const a = (i % n) / n * TAU, [p, x, z] = F[j], q = close && j === m ? 0.001 : rad(j / m, a), c = Math.cos(a) * q, s = Math.sin(a) * q; return [p[0] + x[0] * c + z[0] * s, p[1] + x[1] * c + z[1] * s, p[2] + x[2] * c + z[2] * s]; },
    { col: typeof col === 'function' ? (i, j) => col(j / m, (i % n) / n * TAU) : col, uv: (i, j) => [i / n * tiles, j / m * len], surf: typeof surf === 'function' ? (i, j) => surf(j / m, (i % n) / n * TAU) : surf, wrap: true, flip: !inside, skip, mat });
}

// ---- caps ------------------------------------------------------------------------
// o: R, prof(t) height of the skin (in R, 0 = where the stem meets it), rim
// thickness, gills or pores below, lobes, tears. Origin: the top of the stem.
export function cap(K, r, o) {
  const { R: RR, prof, rim = 0.03, n = 72, depth = 0.075, tin = 0.12, arch = 0, up = 1.5, pores = false, lobes = 0.06, wave = 0.03, tears = 1, lod = 0, col, gill = HUE.bone, gillD = mul(HUE.umber, 0.55), wet = 0.15, moss = 0.4, glow = 0, tiles = 0, spread = 1, bite = null, lamellae = 0.45, jag = 0, N0 = 50 } = o;
  const N = [N0, 34, 20, 11, 8, 6][lod], J = [10, 7, 5, 4, 3, 2][lod], sd = r() * 90, T = Array.from({ length: Math.round(tears * R(r, 0.6, 1.8)) }, () => [r() * TAU, R(r, 0.05, 0.16), R(r, 0.12, 0.42)]);
  const nz = (a, k, q) => fbm(Math.cos(a) * k + sd + q, Math.sin(a) * k + sd * 1.7, 2) - 0.45;
  const lob = (a) => 1 + lobes * 3.2 * nz(a, 1.1, 0) + lobes * nz(a, 4.5, 3) + (jag ? jag * nz(a, 14, 5) : 0), tear = (a) => { let v = 0; for (const [b, w, d] of T) { let e = Math.abs(a - b); e = Math.min(e, TAU - e); if (e < w) v = Math.max(v, d * Math.pow(1 - e / w, 0.7)); } return v; }, wav = (a) => wave * 2.6 * nz(a, 1.4, 11) + wave * 0.8 * nz(a, 5, 17);
  const D = (a, rr, y, k = rr) => { const q = RR * rr * (1 + (lob(a) - 1) * k * k) * (1 - tear(a) * k * k * k); return [Math.cos(a) * q, RR * (y + wav(a) * k * k), Math.sin(a) * q]; };
  const tl = tiles || Math.max(2, Math.round(RR * TAU / 7)), top = (v) => Math.pow(v, spread), yR = prof(1) - rim;
  const rows = []; for (let j = 0; j <= J; j++) { const t = top(j / J); rows.push([t, prof(t), t]); } if (lod < 5) rows.push([1.004, prof(1) - rim * 0.45, 1]); rows.push([0.985, yR, 1]);
  sheet(K, N, rows.length - 1, (i, j) => D((i % N) / N * TAU, rows[j][0], rows[j][1], rows[j][2]), { col: (i, j) => col(Math.min(1, rows[j][0]), (i % N) / N * TAU), uv: (i, j) => [i / N * tl, rows[j][0] * RR], surf: [CAP, glow, wet, moss], wrap: true, skip: bite && ((i, j) => bite((i + 0.5) / N * TAU, rows[j][0])) });
  // the underside, from the rim in to the stem
  const und = (q) => yR * Math.pow(q, up) + arch * Math.sin(Math.PI * q), M = [5, 4, 2, 2, 1, 1][lod], qr = (j) => 1 - Math.pow(j / M, 1.15), rad = (q) => mix(tin, 0.984, q);
  if (pores || lod > 1) {
    const g = mixc(gill, gillD, pores ? 0.15 : 0.35); sheet(K, N, M, (i, j) => { const q = qr(j); return D((i % N) / N * TAU, rad(q), und(q) - (pores ? 0.05 * Math.sin(Math.PI * Math.min(1, q * 1.02)) : 0)); }, { col: (i, j) => mul(g, 0.55 + 0.45 * qr(j)), uv: (i, j) => (pores ? [i / N * tl * 2, qr(j) * RR * 0.6] : [i / N * n * 0.25, qr(j)]), surf: [pores ? PORE : GILL, glow, wet * 0.5, 0], wrap: true, skip: bite && ((i, j) => bite((i + 0.5) / N * TAU, rad(qr(j)))) });
  } else {
    const nn = Math.round(n * (lod ? 0.62 : 1)), J2 = Array.from({ length: nn }, () => [r() * 0.3 - 0.15, R(r, 0.75, 1.12)]), F = [0, 0.52, 0.78];
    sheet(K, nn * 3, M, (i, j) => {
      const k = Math.floor(i / 3) % nn, m = i % 3, q = qr(j), odd = k % 2, from = odd ? lamellae + J2[k][0] * 0.6 : 0, d = m === 2 ? depth * J2[k][1] * Math.pow(Math.sin(Math.PI * clamp(q * 0.9 + 0.09, 0, 1)), 0.55) * sst(from - 0.02, from + 0.22, q) : 0;
      return D((k + F[m] + J2[k][0] * 0.5 * (m === 2 ? 1 : 0)) / nn * TAU, rad(q), und(q) - d, rad(q));
    }, { col: (i, j) => { const q = qr(j), e = i % 3 === 2; return e ? mul(gill, 0.72 + 0.28 * q) : mixc(gillD, mul(gill, 0.6), q * q * 0.8); }, uv: (i, j) => [i / 3, qr(j)], surf: [GILL, glow, wet * 0.4, 0], hard: true, skip: bite && ((i, j) => bite(((i / 3) % nn) / nn * TAU, rad(qr(j)))) });
  }
  return { at: (a, t, off = 0) => { const p = D(a, t, prof(t)); p[1] += off; return p; }, rimAt: (a) => D(a, 0.99, yR), lob, tear };
}

// ---- stems -----------------------------------------------------------------------
// rises from below the ground to H. lean: where the top stands off from the foot
export function stem(K, r, { H, r0, r1 = r0 * 0.7, foot = 1.5, lean = [0, 0], bow = 0.3, col = HUE.bone, low = HUE.umber, n = 18, m = 9, butt = 5, ridge = 0.05, moss = 0.6, wet = 0.1, deep = 3, glow = 0, band = null, over = 0 }) {
  const sd = r() * 70, L = H + deep + over, ph = r() * TAU, y0 = -deep, path = (t) => { const h = y0 + t * L, u = clamp(h / H, 0, 1.2), e = u * u * (1 - bow) + u * bow; return [lean[0] * e, h, lean[1] * e]; };
  const rad = (t, a) => { const h = y0 + t * L, u = clamp(h / H, 0, 1), f = (foot - 1) * Math.exp(-Math.max(0, h) / (r0 * 1.5)), bt = 1 + f * (1 + 0.42 * Math.cos(a * butt + ph) + 0.25 * Math.cos(a * (butt + 2) + ph * 2)); return mix(r0, r1, u) * bt * (1 + ridge * (Math.sin(a * 9 + ph + u * 2) * 0.5 + Math.sin(a * 17 + sd) * 0.35) + 0.16 * (fbm(Math.cos(a) * 1.3 + sd, Math.sin(a) * 1.3 + h / (r0 * 3) + sd, 2) - 0.45)); };
  tube(K, path, rad, { n, m, len: L, tiles: Math.max(2, Math.round(r0 * TAU / 4)), surf: (t) => { const h = y0 + t * L; return [STEM, glow, wet + 0.35 * Math.exp(-Math.max(0, h) / 2.5), moss * Math.exp(-Math.max(0, h) / (H * 0.16 + 1.5)) + 0.04]; }, col: (t, a) => { const h = y0 + t * L, u = clamp(h / H, 0, 1); let c = mixc(low, col, sst(0, 0.42, u + 0.12 * (fbm(Math.cos(a) * 2 + sd, h * 0.4, 2) - 0.45))); if (band) c = band(c, u, a, h); return c; } });
  return { path: (u) => path((u * H + deep) / L), rad: (u, a = 0) => rad((u * H + deep) / L, a), top: path((H + deep) / L) };
}
// the torn skirt a young cap leaves behind
export function skirt(K, r, st, u, { drop = 1, flare = 1.9, col = HUE.bone, n = 30, folds = 9, ragged = 0.35 } = {}) {
  const [x, y, z] = st.path(u), r0 = st.rad(u) * 0.98, sd = r() * 50, ph = r() * TAU, cut = Array.from({ length: n + 1 }, (_, i) => 1 - ragged * Math.max(0, fbm(Math.cos(i / n * TAU) * 3 + sd, Math.sin(i / n * TAU) * 3, 2) * 2.2 - 0.7));
  for (const side of [0, 1]) sheet(K, n, 3, (i, j) => { const a = (i % n) / n * TAU, t = j / 3, c = cut[i % n], q = r0 * (1 + (flare - 1) * Math.pow(t, 0.8) * (0.85 + 0.15 * Math.sin(a * folds + ph))); return [x + Math.cos(a) * q, y - drop * t * t * c + 0.1 * drop * Math.sin(t * 3) - side * 0.05, z + Math.sin(a) * q]; }, { col: (i, j) => mul(col, (side ? 0.55 : 0.95) - j * 0.05), uv: (i, j) => [i / n * 6, j], surf: [FLESH, 0, 0.1, 0], wrap: true, flip: !!side });
}
// lumps of the old veil left on a cap
export function scabs(K, r, C, { n = 26, size = 0.8, col = HUE.bone, t0 = 0.05, t1 = 0.92, h = 0.45, seg = 7 } = {}) {
  for (let k = 0; k < n; k++) { const a = r() * TAU, t = Math.sqrt(R(r, t0 * t0, t1 * t1)), s = size * R(r, 0.45, 1.25), ph = r() * 9, p = C.at(a, t), e = 0.04, pa = C.at(a + e, t), pt = C.at(a, Math.min(1, t + e)); const u = [pa[0] - p[0], pa[1] - p[1], pa[2] - p[2]], v = [pt[0] - p[0], pt[1] - p[1], pt[2] - p[2]], nn = (q) => { const l = Math.hypot(...q) || 1; return q.map((w) => w / l); }, U = nn(u), V = nn(v), Nn = nn([V[1] * U[2] - V[2] * U[1], V[2] * U[0] - V[0] * U[2], V[0] * U[1] - V[1] * U[0]]), sgn = Nn[1] < 0 ? -1 : 1, c = mul(col, R(r, 0.7, 1.08));
    sheet(K, seg, 2, (i, j) => { const b = (i % seg) / seg * TAU, q = [0.01, 0.62, 1][j] * s * (0.75 + 0.35 * Math.sin(b * 3 + ph)), y = [h, h * 0.85, -0.12][j] * s; return [0, 1, 2].map((w) => p[w] + U[w] * Math.cos(b) * q + V[w] * Math.sin(b) * q + Nn[w] * sgn * y); }, { col: c, uv: (i, j) => [i, j], surf: [FLESH, 0, 0.05, 0.3], wrap: true, flip: sgn < 0 });
  }
}

const rings = (a, b, k, sd) => (t, an) => mixc(a, b, clamp(0.5 + 0.5 * Math.sin(t * k + 2.4 * fbm(Math.cos(an) * 1.6 + sd, Math.sin(an) * 1.6 + t * 2, 2)), 0, 1));

// ---- the species -------------------------------------------------------------------
// Each stands on y = 0 and answers with where its cap is, so things can be hung on it.

// PENNY BUN: a loaf on a barrel. Sponge underneath, no gills
export function bun(K, r, { R: RR = 9, H = RR * R(r, 0.9, 1.25), lean = [R(r, -0.2, 0.2) * RR, R(r, -0.2, 0.2) * RR], tilt = R(r, -0.16, 0.16), lod = 0, moss = 0.5, tone = 1, wet = 0.25 } = {}) {
  const sd = r() * 60, s = stem(K, r, { H, r0: RR * 0.36, r1: RR * 0.25, foot: 1.35, lean, butt: 4, ridge: 0.04, n: [22, 14, 9, 7, 5, 3][lod], m: [10, 7, 4, 3, 2, 1][lod], col: mul(HUE.straw, 0.95), low: HUE.umber, over: RR * 0.14, moss, band: (c, u, a, h) => mul(c, 0.82 + 0.26 * Math.abs(Math.sin(a * 7 + h * 1.1) * Math.sin(a * 7 - h * 1.1))) });
  let C; K.at(...s.top, r() * 6, () => { C = cap(K, r, { R: RR, lod, prof: (t) => 0.13 + 0.40 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 0.62) - 0.06 * t, rim: 0.09, pores: true, tin: 0.24, up: 1.2, arch: -0.02, lobes: 0.035, wave: 0.03, tears: 0.7, wet, moss, spread: 0.82, col: (t, a) => mul(mixc(mixc(HUE.umber, HUE.chestnut, fbm(Math.cos(a) * 2 + sd, Math.sin(a) * 2 + t * 3, 2)), HUE.ochre, sst(0.72, 1, t) * 0.7), tone * (0.8 + 0.4 * fbm(Math.cos(a) * 5 + sd, t * 6, 2))), gill: HUE.olive, gillD: mul(HUE.olive, 0.5) }); }, tilt, tilt * 0.6);
  return { stem: s, cap: C, R: RR, H, top: s.top };
}

// VEILCAP: the broad ochre one; a skirt on the stem, a torn sack at its foot, scabs on the cap
export function veilcap(K, r, { R: RR = 14, H = RR * R(r, 1.05, 1.5), rs = RR * 0.115, lean = [R(r, -0.22, 0.22) * RR, R(r, -0.22, 0.22) * RR], tilt = R(r, -0.12, 0.12), lod = 0, moss = 0.45, tone = 1, sack = true, hue = HUE.ochre, tears = 1.2, bite = null, n = Math.round(clamp(RR * 4.6, 44, 96)), N0 = 50 } = {}) {
  const sd = r() * 60, s = stem(K, r, { H, r0: rs * 1.25, r1: rs * 0.85, foot: 1.7, lean, butt: 5, n: [22, 14, 8, 6, 4, 3][lod], m: [11, 7, 4, 3, 2, 1][lod], col: HUE.bone, low: mul(HUE.umber, 1.1), over: RR * 0.12, moss: 0.7 });
  if (lod < 2) skirt(K, r, s, 0.78, { drop: rs * 1.5, flare: 2.1, col: HUE.bone, n: lod ? 18 : 32 }); if (sack && lod < 2) for (const side of [0, 1]) { const q = rs * 2.1, m = 24, ph = r() * 9; sheet(K, m, 3, (i, j) => { const a = (i % m) / m * TAU, t = j / 3; return [Math.cos(a) * q * (1 + 0.18 * Math.sin(t * 2.6) - side * 0.05), -1 + t * (rs * 2.4 + 1) * (0.8 + 0.3 * Math.sin(a * 4 + ph) * t), Math.sin(a) * q * (1 + 0.18 * Math.sin(t * 2.6) - side * 0.05)]; }, { col: (i, j) => mul(HUE.straw, (side ? 0.4 : 0.8) - j * 0.05), uv: (i, j) => [i / m * 5, j], surf: [FLESH, 0, 0.2, 0.5], wrap: true, flip: !side }); }
  let C; K.at(...s.top, r() * 6, () => {
    C = cap(K, r, { R: RR, lod, n, N0, prof: (t) => 0.12 + 0.17 * (1 - Math.pow(t, 2.3)) + 0.05 * Math.exp(-t * t * 40) - 0.05 * Math.pow(t, 7), rim: 0.028, tin: rs * 0.8 / RR, depth: 0.075, up: 1.25, arch: 0.015, lobes: 0.055, wave: 0.045, tears, wet: 0.35, moss, bite, spread: 0.9, col: (t, a) => mul(mixc(mixc(hue, HUE.umber, sst(0.45, 0, t) * 0.7), HUE.straw, sst(0.8, 1, t) * 0.55), tone * (0.72 + 0.5 * fbm(Math.cos(a) * 3 + sd, Math.sin(a) * 3 + t * 4, 2))), gill: HUE.bone, gillD: mul(HUE.umber, 0.6) });
    if (lod < 2) scabs(K, r, C, { n: Math.round((lod ? 10 : 24) * clamp(RR / 14, 0.6, 1.6)), size: RR * 0.052, col: HUE.bone, seg: 5 });
  }, tilt, tilt * -0.7);
  return { stem: s, cap: C, R: RR, H, top: s.top };
}

// PARASOL: all height, a flat hat with a knob, brown scales in rings, snakeskin leg
export function parasol(K, r, { R: RR = 11, H = RR * R(r, 1.9, 2.5), rs = RR * 0.062, lean = [R(r, -0.35, 0.35) * RR, R(r, -0.35, 0.35) * RR], tilt = R(r, -0.14, 0.14), lod = 0, moss = 0.25, tone = 1 } = {}) {
  const sd = r() * 60, s = stem(K, r, { H, r0: rs * 1.35, r1: rs * 0.85, foot: 1.9, lean, bow: 0.55, butt: 3, ridge: 0.03, n: [18, 12, 8, 6, 4, 3][lod], m: [16, 10, 5, 4, 2, 1][lod], col: HUE.straw, low: HUE.umber, over: RR * 0.1, moss: 0.5, band: (c, u, a, h) => mixc(c, HUE.umber, 0.55 * sst(0.45, 0.62, vnoise(a * 1.9 + 3, h * 0.9 + sd))) });
  if (lod < 2) skirt(K, r, s, 0.72, { drop: rs * 1.1, flare: 2.3, col: HUE.straw, folds: 5, n: 24, ragged: 0.2 });
  let C; K.at(...s.top, r() * 6, () => {
    C = cap(K, r, { R: RR, lod, n: Math.round(clamp(RR * 6, 48, 84)), prof: (t) => 0.10 + 0.10 * (1 - Math.pow(t, 1.7)) + 0.075 * Math.exp(-Math.pow(t / 0.13, 2)) - 0.03 * Math.pow(t, 6), rim: 0.02, tin: rs * 0.9 / RR + 0.03, depth: 0.085, up: 1.1, arch: 0.03, lobes: 0.045, wave: 0.05, tears: 1.6, wet: 0.05, moss, jag: 0.05, col: (t, a) => { const q = fbm(Math.cos(a) * (3 + t * 9) + sd, Math.sin(a) * (3 + t * 9) + sd, 2), k = sst(0.40, 0.56, q + 0.16 * Math.sin(t * 34)) * (1 - t * 0.55); return mul(mixc(HUE.bone, HUE.umber, Math.max(k, sst(0.2, 0.08, t))), tone); }, gill: HUE.chalk, gillD: mul(HUE.grey, 0.6) });
    if (lod < 2) scabs(K, r, C, { n: lod ? 14 : 36, size: RR * 0.04, col: HUE.umber, t0: 0.16, h: 0.3, seg: 5 });
  }, tilt, tilt * 0.5);
  return { stem: s, cap: C, R: RR, H, top: s.top };
}

// INK CAP: a shaggy bell that dissolves from the hem up and drips
export function inkcap(K, r, { R: RR = 6, H = RR * R(r, 2.9, 3.6), rs = RR * 0.15, lean = [R(r, -0.4, 0.4) * RR, R(r, -0.4, 0.4) * RR], tilt = R(r, -0.12, 0.12), lod = 0, melt = R(r, 0.2, 0.9), drips = true, glow = 0 } = {}) {
  const sd = r() * 60, open = 1 + melt * 0.35, tall = 1.75 - melt * 0.75, s = stem(K, r, { H, r0: rs * 1.3, r1: rs * 0.9, foot: 1.5, lean, n: [16, 10, 7, 6, 4, 3][lod], m: [14, 8, 5, 4, 2, 1][lod], col: mul(HUE.bone, 0.9), low: HUE.slate, over: RR * 0.1, moss: 0.35, wet: 0.3, glow, band: (c, u) => mixc(c, HUE.black, sst(0.5, 0.15, u) * 0.4) });
  let C; K.at(...s.top, r() * 6, () => {
    C = cap(K, r, { R: RR * open, lod, n: 50, prof: (t) => 0.2 - tall / open * Math.pow(t, 2.1 - melt * 0.5), rim: 0.02, tin: 0.17, up: 1.7 - melt * 0.4, depth: 0.05, lobes: 0.04, wave: 0.09, tears: 2.5, jag: 0.10 + melt * 0.12, spread: 0.62, wet: 0.5, moss: 0.05, glow: 0, lamellae: 0.2,
      col: (t, a) => { const q = fbm(Math.cos(a) * 6 + sd, Math.sin(a) * 6 + t * 13, 2), k = sst(0.92 - melt * 0.45, 0.98 - melt * 0.1, t + 0.10 * (q - 0.45)); return mixc(mul(mixc(HUE.chalk, HUE.umber, sst(0.46, 0.6, q) * 0.75 * sst(0, 0.2, t) + sst(0.14, 0.03, t) * 0.7), 0.85), HUE.black, k); }, gill: mul(HUE.slate, 0.5), gillD: HUE.black });
    if (lod < 2) scabs(K, r, C, { n: lod ? 12 : 30, size: RR * 0.1, col: mul(HUE.bone, 0.8), t0: 0.12, t1: 0.66, h: 0.35, seg: 5 });
    if (drips && lod < 2) for (let k = 0, n = lod ? 7 : 16; k < n; k++) { const a = r() * TAU, p = C.rimAt(a), l = RR * R(r, 0.1, 0.75) * (0.5 + melt), w = RR * R(r, 0.014, 0.036); tube(K, (t) => [p[0] * (1 - 0.02 * t), p[1] + 0.1 - l * t, p[2] * (1 - 0.02 * t)], (t) => w * (1.7 * Math.exp(-t * 9) + 0.35 + 1.3 * Math.exp(-Math.pow((t - 0.93) / 0.06, 2))), { n: 5, m: 7, col: HUE.black, surf: [SLIME, 0, 1, 0], close: true }); }
  }, tilt, tilt);
  return { stem: s, cap: C, R: RR * open, H, top: s.top };
}

// TRUMPET: a chanterelle; the ridges run on down the stem, the lip rolls and splits
export function trumpet(K, r, { R: RR = 8, H = RR * R(r, 1.3, 1.7), lean = [R(r, -0.3, 0.3) * RR, R(r, -0.3, 0.3) * RR], lod = 0, hue = HUE.rust, tone = 1 } = {}) {
  const sd = r() * 60, rb = RR * 0.17, n = [44, 24, 14, 10][lod], m = [12, 8, 5, 4][lod], N = [56, 34, 18, 12][lod], nz = (a, k, q) => fbm(Math.cos(a) * k + sd + q, Math.sin(a) * k + sd, 2) - 0.45, lip = (a) => 1 + 0.5 * nz(a, 1.5, 0) + 0.22 * nz(a, 5, 2), wav = (a) => RR * (0.55 * nz(a, 1.8, 6) + 0.25 * nz(a, 6, 9));
  const rad = (t, a) => rb * (1 + 0.7 * Math.exp(-t * 9)) + (RR - rb) * Math.pow(t, 2.7) * (1 + (lip(a) - 1) * t), pos = (t, a, d) => { const q = rad(t, a) - d, e = t * t, y = -2 + (H + 2) * Math.pow(t, 0.82) + wav(a) * Math.pow(t, 6) - RR * 0.13 * Math.pow(t, 14); return [lean[0] * e + Math.cos(a) * q, y, lean[1] * e + Math.sin(a) * q]; };
  if (lod < 2) { const F = [0, 0.45, 0.74]; sheet(K, n * 3, m, (i, j) => { const k = Math.floor(i / 3) % n, t = j / m, a = (k + F[i % 3]) / n * TAU, fork = k % 2 ? sst(0.5, 0.75, t) : 1, d = i % 3 === 2 ? 0 : RR * 0.05 * sst(0.18, 0.7, t) * fork * (1 - 0.7 * Math.pow(t, 8)); return pos(t, a, d); }, { col: (i, j) => mul(mixc(mixc(HUE.umber, hue, sst(0, 0.25, j / m)), HUE.straw, i % 3 === 2 ? 0.45 : 0.05), tone * (i % 3 === 2 ? 1 : 0.62)), uv: (i, j) => [i / 3, 0.25 + 0.5 * j / m], surf: (i, j) => [j < 2 ? STEM : GILL, 0, 0.15, j < 2 ? 0.7 : 0], hard: true, flip: true }); }
  else sheet(K, N, m, (i, j) => pos(j / m, (i % N) / N * TAU, 0), { col: (i, j) => mul(mixc(HUE.umber, hue, sst(0, 0.3, j / m)), tone * 0.85), uv: (i, j) => [i / N * n, 0.25 + 0.5 * j / m], surf: [GILL, 0, 0.1, 0], wrap: true, flip: true });
  sheet(K, N, 7, (i, j) => { const a = (i % N) / N * TAU, t = 1 - j / 7, p = pos(1, a, 0), c = [lean[0], H * 0.62, lean[1]], q = Math.pow(t, 0.8); return [mix(c[0], p[0], t), mix(c[1], p[1] + 0.03 * RR, Math.pow(t, 0.55)) + Math.sin(t * Math.PI) * RR * 0.05, mix(c[2], p[2], t) + 0 * q]; }, { col: (i, j) => mul(mixc(mul(hue, 0.55), HUE.ochre, 1 - j / 7), tone * (0.8 + 0.4 * nz((i % N) / N * TAU, 5, j))), uv: (i, j) => [i / N * 8, (1 - j / 7) * RR], surf: [CAP, 0, 0.45, 0.25], wrap: true, flip: true });
  return { R: RR, H, top: [lean[0], H, lean[1]], at: (a, t = 1) => pos(t, a, 0) };
}

// SHELF: grows out of a wall, from the plane z = 0 toward +z. Banded like a cut log
export function shelf(K, r, { R: RR = 2, d = RR * R(r, 0.7, 1), th = RR * 0.3, lod = 0, hue = r(), wet = 0.1, moss = 0.35, droop = 0.12, glow = 0 } = {}) {
  const N = [18, 12, 7, 5][lod], J = [7, 5, 3, 2][lod], sd = r() * 60, A = hue < 0.35 ? [HUE.umber, HUE.ochre] : hue < 0.7 ? [HUE.bark, HUE.rust] : [HUE.slate, HUE.bone], e = (a) => 1 + 0.32 * (fbm(a * 1.7 + sd, sd, 2) - 0.45) + 0.1 * Math.sin(a * 7 + sd), P = (a, t) => { const q = t * e(a); return [Math.cos(a) * RR * q, -droop * RR * t * t + 0.05 * RR * Math.sin(a * 5 + sd) * t * t + th * 0.9 * Math.pow(1 - t, 0.7), Math.sin(a) * d * q - 0.06 * RR]; };
  const band = (t) => { const w = 0.5 + 0.5 * Math.sin(t * 21 + sd + Math.sin(t * 9) * 1.4); return mul(mixc(A[0], A[1], w * 0.8), 0.75 + 0.35 * w); };
  sheet(K, N, J, (i, j) => P(i / N * Math.PI, j / J), { col: (i, j) => (j > J - 1 ? mul(HUE.bone, 0.95) : band(j / J * e(i / N * 3.14))), uv: (i, j) => [i / N * 3, j / J * RR], surf: [CAP, glow, wet, moss] });
  sheet(K, N, 3, (i, j) => { const t = [1, 0.93, 0.5, 0][j], p = P(i / N * Math.PI, Math.min(t, 1)); return [p[0], j ? p[1] - th * [0, 0.32, 0.8, 1.3][j] : p[1], p[2]]; }, { col: (i, j) => mul(HUE.bone, [0.95, 0.85, 0.6, 0.42][j]), uv: (i, j) => [i / N * RR * 2, (1 - j / 3) * RR], surf: [PORE, glow, 0, 0] });
}
// a colony of them climbing a wall w wide and h high
export function shelves(K, r, { w = 6, h = 14, n = 14, R: RR = 2, y = 0, lod = 1, hue = r(), z = 0, taper = 0.6, moss = 0.35 } = {}) { let a = R(r, -0.4, 0.4); for (let i = 0; i < n; i++) { const t = (i + r() * 0.7) / n, s = RR * mix(1, 1 - taper, t) * R(r, 0.6, 1.15); a = clamp(a + R(r, -0.5, 0.5), -0.9, 0.9); K.at(a * w / 2 * (1 - 0.4 * t), y + t * h, z, R(r, -0.16, 0.16), () => shelf(K, r, { R: s, lod: s > 1.6 ? lod : Math.min(3, lod + 1), hue: clamp(hue + R(r, -0.08, 0.08), 0, 1), moss }), R(r, -0.06, 0.1), R(r, -0.14, 0.14)); } }

// PUFFBALL: cracked like dry mud; an old one is open at the top and brown inside
export function puff(K, r, { R: RR = 3, lod = 0, burst = r() < 0.4, tone = 1 } = {}) {
  const N = [28, 18, 12, 9, 7][lod], J = [14, 10, 7, 5, 3][lod], sd = r() * 60, end = burst ? 0.86 : 1, P = (a, v) => { const th = v * Math.PI * end, k = 1 + 0.10 * (fbm(Math.cos(a) * 1.5 + sd, Math.sin(a) * 1.5 + v * 2, 2) - 0.45) * 2 - 0.10 * Math.exp(-v * 7) * Math.abs(Math.sin(a * 6 + sd)), q = Math.sin(th) * RR * k * (1 + 0.12 * Math.sin(v * 3)); return [Math.cos(a) * q, RR * 0.86 * (1 - Math.cos(th) * 1.0) * 0.96 - RR * 0.28 + (burst && v === 1 ? RR * 0.1 * Math.sin(a * 5 + sd) : 0), Math.sin(a) * q]; };
  sheet(K, N, J, (i, j) => P((i % N) / N * TAU, j / J), { col: (i, j) => { const a = (i % N) / N * TAU, v = j / J, c = Math.abs(vnoise(Math.cos(a) * 5 + sd, Math.sin(a) * 5 + v * 9) - 0.5) * 2; return mul(mixc(mixc(HUE.umber, HUE.bone, sst(0.05, 0.22, c)), HUE.ochre, sst(0.35, 0.05, v) * 0.6 + sst(0.7, 1, v) * 0.35), tone * (0.8 + 0.25 * c)); }, uv: (i, j) => [i / N * 5, j / J * RR * 2.4], surf: [FLESH, 0, 0.05, 0.45], wrap: true, flip: true });
  if (burst) sheet(K, N, 3, (i, j) => { const p = P((i % N) / N * TAU, 1), t = j / 3; return [p[0] * (1 - t), p[1] - RR * 0.4 * Math.sin(t * 1.57), p[2] * (1 - t)]; }, { col: (i, j) => mul(HUE.umber, 0.8 - j * 0.18), uv: (i, j) => [i / N * 4, j], surf: [FLESH, 0, 0, 0], wrap: true, flip: true });
}

// MOREL: a honeycomb on a stalk
export function morel(K, r, { R: RR = 4, H = RR * 3.4, lod = 0, tone = 1, lean = [R(r, -0.3, 0.3) * RR, R(r, -0.3, 0.3) * RR] } = {}) {
  const hs = H * 0.36, s = stem(K, r, { H: hs, r0: RR * 0.62, r1: RR * 0.5, foot: 1.25, lean: [lean[0] * 0.3, lean[1] * 0.3], col: HUE.bone, low: HUE.straw, n: [18, 12, 8, 7][lod], m: lod > 1 ? 3 : 6, ridge: 0.08, over: RR * 0.3 }), c = [9, 8, 7, 6][lod], N = c * [6, 5, 4, 2][lod], M = [42, 26, 14, 8][lod], sd = r() * 60, hc = H - hs, rowsN = 7;
  const pit = (a, t) => { const v = t * rowsN + fbm(Math.cos(a) * 2 + sd, Math.sin(a) * 2, 2) * 0.9, k = Math.floor(v), u = a / TAU * c + (k % 2) * 0.5, x = Math.abs(u - Math.floor(u) - 0.5) * 2, y = Math.abs(v - k - 0.5) * 2; return sst(0.95, 0.35, Math.max(x, y * 0.9 + x * 0.1)); };
  sheet(K, N, M, (i, j) => { const a = (i % N) / N * TAU, t = j / M, e = Math.pow(Math.sin(Math.PI * mix(0.17, 0.985, Math.pow(t, 0.8))), 0.72) * (1 - 0.25 * t), q = RR * e * (1 - 0.27 * pit(a, t)) + (j === M ? -RR * e : 0) * 0.98; return [s.top[0] + lean[0] * 0.7 * t + Math.cos(a) * q, hs - RR * 0.25 + hc * t, s.top[2] + lean[1] * 0.7 * t + Math.sin(a) * q]; }, { col: (i, j) => { const k = pit((i % N) / N * TAU, j / M); return mul(mixc(HUE.straw, mul(HUE.umber, 0.5), k), tone); }, uv: (i, j) => [i / N * 6, j / M * hc], surf: [FLESH, 0, 0.15, 0.15], wrap: true, flip: true });
  return { stem: s, R: RR, H, top: [s.top[0] + lean[0] * 0.7, H, s.top[2] + lean[1] * 0.7] };
}

// CORAL: antlers, paler toward the tips
export function coral(K, r, { R: RR = 2, lod = 0, hue = HUE.ochre, tone = 1 } = {}) {
  const deep = lod > 1 ? 2 : lod ? 3 : 4, grow = (p, d, l, w, k) => { const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l], b = [p[0] + d[0] * l * 0.5 + R(r, -0.1, 0.1) * l, p[1] + d[1] * l * 0.5, p[2] + d[2] * l * 0.5 + R(r, -0.1, 0.1) * l], c0 = mixc(mul(hue, 0.7), HUE.straw, k / deep), c1 = mixc(mul(hue, 0.7), HUE.straw, (k + 1) / deep), end = k === deep - 1; tube(K, (t) => (t < 0.5 ? p.map((v, q) => mix(v, b[q], t * 2)) : b.map((v, q) => mix(v, e[q], t * 2 - 1))), (t) => w * (1 - 0.35 * t), { n: k ? (lod ? 3 : 4) : 6, m: lod ? 1 : 2, col: (t) => mul(mixc(c0, c1, t), tone), surf: [FLESH, 0, 0.1, k ? 0 : 0.4], close: end }); if (end) return; const n = k ? 2 + (r() < 0.45 ? 1 : 0) : 5; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 1.6, sp = k ? 0.55 : 0.75, q = [d[0] + Math.cos(a) * sp, d[1] * 1.15 + 0.25, d[2] + Math.sin(a) * sp], L = Math.hypot(...q); grow(e, q.map((v) => v / L), l * R(r, 0.55, 0.85), w * 0.62, k + 1); } };
  grow([0, -0.3 * RR, 0], [0, 1, 0], RR * 0.55, RR * 0.26, 0);
}

// LION'S BEARD: a waterfall of soft spines, hung from an edge (origin at the top)
export function beard(K, r, { w = 2, h = 2.4, n = 46, tone = 1, glow = 0 } = {}) { sheet(K, 10, 3, (i, j) => { const a = i / 10 * Math.PI, t = j / 3; return [Math.cos(a) * w * 0.55 * Math.sin((0.25 + t * 0.75) * 1.57), 0.25 * h - t * h * 0.42, Math.sin(a) * w * 0.38 * Math.sin((0.25 + t * 0.75) * 1.57)]; }, { col: mul(HUE.chalk, 0.8 * tone), uv: (i, j) => [i, j], surf: [FLESH, glow, 0.1, 0.1], flip: false }); for (let k = 0; k < n; k++) { const x = R(r, -1, 1), u = r(), y = h * (0.2 - 0.36 * u), z = Math.sqrt(Math.max(0, 1 - x * x)) * w * 0.36 * (0.5 + 0.6 * u), l = h * R(r, 0.28, 0.72) * (1 - 0.45 * x * x), q = w * R(r, 0.018, 0.034); tube(K, (t) => [x * w * 0.5, y - l * t, z + w * 0.06 * Math.sin(t * 2)], (t) => q * (1 - 0.75 * t), { n: 4, m: 2, col: (t) => mul(mixc(HUE.bone, HUE.chalk, t), tone * (0.75 + 0.25 * t)), surf: [FLESH, glow, 0.1, 0], close: true }); } }

// CAGE: the lattice fungus, a red ball of holes. Rust red, and the only red here
export function cage(K, r, { R: RR = 4, w = RR * 0.11, tone = 1, y = RR * 0.8 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, key = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`, E = new Map(), C = new Map(); // the dual net: five- and six-sided holes
  for (let f = 0; f < P.count; f += 3) { const c = [0, 1, 2].map((q) => (P.getComponent(f, q) + P.getComponent(f + 1, q) + P.getComponent(f + 2, q)) / 3), l = Math.hypot(...c), m = c.map((v) => v / l); C.set(f, m); for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = [key(f + a), key(f + b)].sort().join('|'); if (E.has(k)) E.get(k).push(f); else E.set(k, [f]); } } g.dispose();
  const sd = r() * 50, q = (m) => { const k = RR * (1 + 0.22 * (fbm(m[0] * 1.6 + sd, m[2] * 1.6 + m[1], 2) - 0.45)); return [m[0] * k, y + m[1] * k * 1.08, m[2] * k]; };
  for (const [, F] of E) { if (F.length < 2) continue; const a = C.get(F[0]), b = C.get(F[1]); if (a[1] < -0.86 && b[1] < -0.86) continue; if (r() < 0.05) continue; tube(K, (t) => { const m = a.map((v, k) => mix(v, b[k], t)), l = Math.hypot(...m); return q(m.map((v) => v / l)); }, (t, an) => w * (0.95 + 0.4 * Math.pow(Math.abs(t - 0.5) * 2, 3) + 0.1 * Math.sin(an * 3 + t * 20)), { n: 6, m: 5, len: RR * 0.6, tiles: 2, col: (t, an) => mul(mixc(HUE.brick, HUE.rust, 0.5 + 0.5 * Math.sin(an + t * 9)), tone * (0.85 + 0.25 * Math.sin(t * 25 + sd))), surf: [FLESH, 0, 0.35, 0.1] }); }
}

// GHOST: thin, pale, and lit from inside; they stand in crowds on dead things
export function ghost(K, r, { R: RR = 0.5, H = RR * R(r, 2.6, 4.2), lod = 2, glow = 0.45, lean = [R(r, -0.8, 0.8) * RR, R(r, -0.8, 0.8) * RR], tilt = R(r, -0.3, 0.3) } = {}) {
  const s = stem(K, r, { H, r0: RR * 0.11, r1: RR * 0.08, foot: 1.3, lean, bow: 0.1, col: HUE.ghost, low: HUE.grey, n: lod > 4 ? 3 : lod > 1 ? 4 : 8, m: lod > 4 ? 1 : lod > 2 ? 2 : 5, deep: RR * 0.4, moss: 0, glow: glow * 0.22, ridge: 0 }); K.at(...s.top, 0, () => cap(K, r, { R: RR, lod, n: 30, prof: (t) => 0.3 - 0.62 * Math.pow(t, 2.2), rim: 0.02, tin: 0.12, up: 1.7, depth: 0.08, lobes: 0.03, wave: 0.03, tears: 0, spread: 0.75, glow, wet: 0.5, moss: 0, tiles: 3, col: (t) => mul(mixc(HUE.grey, HUE.ghost, sst(0, 0.75, t)), 0.8), gill: HUE.ghost, gillD: mul(HUE.ghost, 0.5) }), tilt, tilt); return { top: s.top };
}

// METTACAP: small, brown, and pleased to see you
export function mettacap(K, r, { R: RR = 0.16, H = RR * R(r, 1.2, 1.9), lod = 1, glow = 0, lean = [R(r, -0.35, 0.35) * RR, R(r, -0.35, 0.35) * RR], tilt = R(r, -0.18, 0.18) } = {}) {
  const sd = r() * 50, s = stem(K, r, { H, r0: RR * 0.27, r1: RR * 0.2, foot: 1.35, lean, butt: 2, col: HUE.bone, low: HUE.straw, n: [14, 10, 7, 6, 4, 3][lod], m: lod > 4 ? 1 : lod > 2 ? 2 : 5, deep: RR * 0.5, moss: 0.1, over: RR * 0.12, ridge: 0.02, glow: glow * 0.35 });
  K.at(...s.top, r() * 6, () => cap(K, r, { R: RR, lod, n: 42, prof: (t) => 0.14 + 0.46 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.75) + 0.07 * Math.exp(-t * t * 30) - 0.05 * t, rim: 0.05, tin: 0.2, up: 1.3, depth: 0.08, lobes: 0.02, wave: 0.02, tears: 0, spread: 0.85, wet: 0.4, moss: 0, glow: glow * 0.12, tiles: 4, col: (t, a) => mul(mixc(mixc(HUE.umber, HUE.chestnut, sst(0, 0.7, t)), HUE.ochre, sst(0.75, 1, t) * 0.75), 0.95 + 0.3 * fbm(Math.cos(a) * 3 + sd, t * 4, 2)), gill: glow ? hex(0xffb45a) : HUE.straw, gillD: mul(HUE.umber, 0.8) }), tilt, tilt * 0.4);
  return { top: s.top };
}

// ---- fallen things and threads -------------------------------------------------------
// long pale threads from A to B: a few strands, some of which let go
export function threads(K, r, A, B, { n = 5, sag = 1.2, w = 0.02, spread = 0.5, col = HUE.bone } = {}) { for (let i = 0; i < n; i++) { const j = () => R(r, -spread, spread), a = [A[0] + j(), A[1] + j() * 0.6, A[2] + j()], b = [B[0] + j(), B[1] + j() * 0.6, B[2] + j()]; if (r() < 0.22) { const l = R(r, 0.8, 3.2); K.cable(a, [a[0] + j() * 0.3, a[1] - l, a[2] + j() * 0.3], 0, w * 0.8, 2, mul(col, 0.8)); } else K.cable(a, b, sag * R(r, 0.5, 1.6), w * R(r, 0.6, 1.5), 7, mul(col, R(r, 0.6, 1))); } }
// roots: fat cords along the ground through pts, half buried
export function cord(K, r, pts, w, { col = HUE.umber, n = 7, moss = 0.7, tip = 0.25 } = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), v = new THREE.Vector3(), L = c.getLength(), sd = r() * 50; tube(K, (t) => { c.getPoint(clamp(t, 0, 1), v); return [v.x, v.y, v.z]; }, (t, a) => w * mix(1, tip, t * t) * (1 + 0.14 * Math.sin(a * 3 + t * 14 + sd) + 0.25 * (vnoise(t * L * 0.6, sd) - 0.5)), { n, m: Math.max(4, Math.round(L / 1.4)), len: L, tiles: 1, col: (t) => mul(mixc(col, HUE.straw, 0.25 * vnoise(t * 9, sd)), 0.9), surf: [STEM, 0, 0.2, moss], close: true }); }

// ---- instances -----------------------------------------------------------------------
// draw once into a scratch kit and keep the geometry
export function bake(fn, r) {
  const K = Object.assign(Object.create(Kit.prototype), { chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0 }); fn(K, r); const b = K.chunks.get('0|myco'), g = new THREE.BufferGeometry();
  for (const [name, k, n] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['aSurf', 'surf', 4]]) g.setAttribute(name, new THREE.BufferAttribute(b[k].done(), n)); return g;
}
export { rings, mixc, mul, sst, mix, clamp, R };
