import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mold, fin, loft, tube, turn, sheet, rbox } from './mold.js';
import { grunge } from './materials.js';
import { thick } from './scrap.js';
import { figure, upright } from './physique.js';
import { bench, dress, Fly, flyBones, worn } from './wear.js';
import { cutBody, over, tailor } from './fit.js';
import { suitOf, workbench } from './suits.js';
import { LIDS, lidOf } from './lids.js';

// ---------------------------------------------------------------------------
// The rider: a real body in cloth-draped leathers (tools/blender builds it),
// one skinned mesh, bound IN the riding position so elbows, hips and knees
// keep their shape where it matters. Hard kit — helmet, boots, armour cups,
// straps — is sculpted here and skinned along.
//
// Every bone is a direct child of rider.group and carries a rotation away from
// the bind pose, in bike space (x left, y up, z forward). No parent chains: the
// solver below places joints, the crash ragdoll places the same joints.
// ---------------------------------------------------------------------------

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
let D = null; // decoded model: bones, joints, lods[geometry], textures

export async function loadRider() {
  if (D) return D;
  const base = `${import.meta.env.BASE_URL}models/`;
  const tex = (f) => new THREE.TextureLoader().loadAsync(base + f).then((t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; });
  const [buf, nrm, mask] = await Promise.all([fetch(base + 'rider.bin').then((r) => { if (!r.ok) throw new Error(`rider.bin ${r.status}`); return r.arrayBuffer(); }), tex('rider-n.webp'), tex('rider-m.webp')]);
  const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl;
  const J = {}; for (const k in h.joints) J[k] = V(...h.joints[k]);
  const lods = h.lods.map((l) => {
    const g = new THREE.BufferGeometry(), q = new Int16Array(buf.slice(o + l.pos, o + l.pos + l.n * 8)), p = new Float32Array(l.n * 3);
    for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = (q[i * 4 + k] / 32767) * 2;
    const nb = new Int8Array(buf.slice(o + l.nor, o + l.nor + l.n * 4)), nn = new Int8Array(l.n * 3); for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = nb[i * 4 + k];
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf.slice(o + l.uv, o + l.uv + l.n * 4)), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf.slice(o + l.ji, o + l.ji + l.n * 4)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf.slice(o + l.we, o + l.we + l.n * 4)), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(o + l.ix, o + l.ix + l.i * 2)), 1));
    return g;
  });
  // the same mesh as other people, and as somebody standing: what each adds to it, corner by corner
  const more = {}, people = {}; for (const n of Object.keys(h.lods[0].more)) more[n] = h.lods.map((l) => { const [at, k] = l.more[n], q = new Int16Array(buf.slice(o + at, o + at + l.n * 6)), f = new Float32Array(l.n * 3); for (let i = 0; i < f.length; i++) f[i] = (q[i] / 32767) * k; return f; });
  for (const n in h.people) { people[n] = {}; for (const k in h.people[n]) people[n][k] = V(...h.people[n][k]); }
  // the head is its own bone here, after the exported ones
  const up = {}; for (const n of ['m', 'f']) up[n] = h.lods.map((l) => new Int8Array(buf.slice(o + l.up[n], o + l.up[n] + l.n * 4))); // how the standing ones are shaded
  D = { bones: [...h.bones, 'head'], J, lods, more, people, up, nrm, mask, bi: {} };
  D.bones.forEach((b, i) => { D.bi[b] = i; });
  return D;
}

// ---- materials ---------------------------------------------------------------
// L (suits.js, `look`): what a suit is made of. stuff: roughness, metal, how deep its
// seams are; mask: how much of the racing cut's stripes, panels and grey is left; patch: mended with what
// there was; skin, legs, shirt: the colours aTint asks for
const LEATHERS = { stuff: [0.46, 0, 1], mask: [1, 1, 1], patch: 0 };
function suitMat(base, acc, dark, L = LEATHERS) {
  const m = grunge(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, normalMap: D.nrm }), { amt: 0.7, rust: 0, dust: 0.3, scale: 1.3, bump: 0.0008, local: 'bind', art: true });
  const prev = m.onBeforeCompile, U = { tMask: { value: D.mask }, uBase: { value: new THREE.Color(base) }, uAcc: { value: new THREE.Color(acc) }, uDark: { value: new THREE.Color(dark) }, uSkin: { value: new THREE.Color(L.skin ?? 0x7a5138) }, uLegs: { value: new THREE.Color(L.legs ?? base) }, uShirt: { value: new THREE.Color(L.shirt ?? base) }, uStuff: { value: V(...L.stuff) }, uMk: { value: V(...L.mask) }, uPatch: { value: L.patch || 0 }, uUp: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    prev(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint=aTint.xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tMask; uniform vec3 uBase,uAcc,uDark,uSkin,uLegs,uShirt,uStuff,uMk; uniform float uPatch,uUp; varying vec3 vTint;
        vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
        vec3 mended(vec2 p){ vec2 c=floor(p),f=p-c; float a=9.0,b=9.0,id=0.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h2(c+g),r=g+o-f; float d=max(abs(r.x),abs(r.y))*0.6+0.4*length(r); if(d<a){ b=a; a=d; id=o.x*0.7+o.y*0.3; } else if(d<b) b=d; } return vec3(id,b-a,a); }`)
      .replace('triGrime();\n', `vec3 mk=texture2D(tMask,vNormalMapUv).rgb; vec4 nt=texture2D(normalMap,vNormalMapUv); nt.b=mix(max(nt.b,0.3),1.0,uUp*0.45); // folds are deepest in the crouch: standing, they are open
        mk*=uMk; diffuseColor.rgb=mix(mix(mix(uBase,uDark,mk.g),uAcc,mk.r),vec3(0.42,0.39,0.33),mk.b*0.75);
        float seam=0.0; diffuseColor.rgb=mix(diffuseColor.rgb,uShirt,vTint.z); diffuseColor.rgb=mix(diffuseColor.rgb,uLegs*(1.0-0.35*mk.g),vTint.y);
        if(uPatch>0.01){ vec3 q=mended(vNormalMapUv*vec2(17.0,15.0)); float k=uPatch*(1.0-vTint.x); seam=(1.0-smoothstep(0.03,0.09,q.y))*k; diffuseColor.rgb*=1.0+k*(q.x-0.5)*0.85; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.18,0.98,0.78),k*step(0.62,q.x)); diffuseColor.rgb*=1.0-0.55*seam; }
        diffuseColor.rgb=mix(diffuseColor.rgb,uSkin,smoothstep(0.35,0.65,vTint.x)); float bare=smoothstep(0.35,0.65,vTint.x); diffuseColor.rgb*=0.55+0.45*nt.b; triGrime();\n`)
      .replace('roughnessFactor=clamp(', 'roughnessFactor=mix(mix(uStuff.x,max(uStuff.x,0.8),max(mk.g,max(vTint.y,vTint.z))),0.62,bare); roughnessFactor=mix(roughnessFactor,0.72,gDec); roughnessFactor=clamp(')
      .replace('#include <normal_fragment_maps>', `{ vec3 mn; mn.xy=(nt.xy*2.0-1.0)*1.15*uStuff.z*(1.0-0.75*bare); mn.z=sqrt(max(0.05,1.0-dot(mn.xy,mn.xy))); normal=normalize(tbn*mn); }`)
      .replace('#include <aomap_fragment>', '{ float ao=nt.b; reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=0.45+0.55*ao; }');
  };
  m.shadowSide = THREE.FrontSide; // the skin nearest the sun casts the shadow: from the far side a low sun would leak into the fold of the hip
  m.customProgramCacheKey = () => 'suit'; m.userData.paint = U;
  return m;
}
// the same leathers as plain colours, corner by corner: fn(vertex of lods[0], colour out)
let sheets = null;
export function suitPaint(r) {
  const px = (im) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256); return g.getImageData(0, 0, 256, 256).data; };
  sheets ||= { m: px(D.mask.image), n: px(D.nrm.image) }; const { uBase, uAcc, uDark, uSkin, uLegs, uShirt, uStuff, uMk } = r.suit.material.userData.paint, T = r.lods[0].attributes.aTint, K = uMk.value, uv = r.lods[0].attributes.uv, base = uBase.value, acc = uAcc.value, dark = uDark.value, grey = new THREE.Color().setRGB(0.42, 0.39, 0.33);
  const f = (v, out) => { const x = Math.min(255, Math.max(0, Math.floor(uv.getX(v) * 256))), y = Math.min(255, Math.max(0, Math.floor((1 - uv.getY(v)) * 256))), o = (y * 256 + x) * 4; out.copy(base).lerp(dark, (K.y * sheets.m[o + 1]) / 255).lerp(acc, (K.x * sheets.m[o]) / 255).lerp(grey, ((K.z * sheets.m[o + 2]) / 255) * 0.75); if (T) out.lerp(uShirt.value, T.getZ(v)).lerp(uLegs.value, T.getY(v)).lerp(uSkin.value, T.getX(v) > 0.5 ? 1 : 0); out.multiplyScalar(0.55 + 0.45 * sheets.n[o + 2] / 255); };
  f.rough = Math.max(0.6, uStuff.value.x); return f;
}
export const kitMat = () => grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: 'bind', amt: 0.95, dust: 0.3, scale: 1.1, bump: 0.0012, art: true });

// ---- kit building --------------------------------------------------------------
// a limb's own frame: origin at the joint, -y down the bone, +z to the front
const M4 = (o, dn, front) => { const y = dn.clone().normalize().negate(), z = front.clone().addScaledVector(y, -front.dot(y)).normalize(), x = V().crossVectors(y, z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(o); };
class Kit {
  constructor(fig = null, body = undefined) { this.list = []; this.fig = fig; this.body = body; } // fig: whose body it is for (physique.js); all but the straps is made on the standard one and moved. body: what they have on, the straps go round that

  // rigid on one bone, modelled in a local frame
  on(bone, F, build, own = false) { // own: F is on this rider's body already
    const K = new Mold(); build(K); if (!K.parts.length) return;
    const g = mergeAll(K.parts); if (F) g.applyMatrix4(F);
    const n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = D.bi[bone]; sw[i * 4] = 255; }
    g.userData.cut = own; this.push(g, si, sw);
  }

  // something over a shoulder, modelled round its joint for a body that reaches `r` from
  // it. Laid on the body that is there, `lift` off it, and moved by what lies under it
  cap(dome, F, r, build, lift = 0.002) {
    const K = new Mold(); build(K); if (!K.parts.length) return;
    const g = mergeAll(K.parts), P = g.attributes.position, N = g.attributes.normal, n = P.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), p = V(), out = { R: 0, w: new Float32Array(5), own: null };
    const sharp = () => { const c = new THREE.BufferGeometry(); c.setAttribute('position', P); c.setIndex(g.index); c.computeVertexNormals(); return c.attributes.normal; }, n0 = sharp().clone();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(P, i); const l = p.length() || 1; dome(p.divideScalar(l), out); p.multiplyScalar(out.R + lift + Math.max(0, l - r)); P.setXYZ(i, p.x, p.y, p.z);
      const o = [0, 1, 2, 3, 4].sort((a, b) => out.w[b] - out.w[a]), sum = o.slice(0, 4).reduce((a, k) => a + out.w[k], 0) || 1; let left = 255; for (let c = 3; c >= 0; c--) { const w = c ? Math.round((out.w[o[c]] / sum) * 255) : left; si[i * 4 + c] = out.own[o[c]]; sw[i * 4 + c] = w; left -= w; }
    }
    const n1 = sharp(); for (let i = 0; i < n; i++) { p.set(N.getX(i) + n1.getX(i) - n0.getX(i), N.getY(i) + n1.getY(i) - n0.getY(i), N.getZ(i) + n1.getZ(i) - n0.getZ(i)).normalize(); N.setXYZ(i, p.x, p.y, p.z); }
    g.applyMatrix4(F); this.push(g, si, sw);
  }

  push(g, si, sw) { g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); this.list.push(g); }

  // a strap cut from the leathers' true cross-section, so it always fits:
  // slice the body with a plane, push the loop out, give it width
  strap(o, nrm, bones, w, t, f, gap = 0.002, own = false) { // own: goes with these bones and no other, however the limb below it swings
    const f0 = this.fig, body = this.body || f0?.lods[0]; if (f0) { const m = f0.map[bones[0]]; o = o.clone().sub(D.J[bones[0]]).applyMatrix4(m.A).add(m.j); } // a strap is pulled tight round whoever wears it
    const L = section(o, nrm.clone().normalize(), bones, null, body); if (!L) return null;
    let edge = null; // how far the body falls away under the lower and the upper rim
    if (own) {
      const ok = new Set(bones.map((b) => D.bi[b])), home = D.bi[bones[0]], n = nrm.clone().normalize(); L.si = L.si.map((r) => r.map((b) => (ok.has(b) ? b : home)));
      edge = [-1, 1].map((s) => { const m = L.c.clone().addScaledVector(n, s * w / 2), E = section(m, n, bones, m, body), k = L.R.length, d = L.R.map((R, i) => (E ? Math.max(-0.03, Math.min(0.006, E.R[i] - R)) : 0)); return d.map((_, i) => (d[(i + k - 2) % k] + d[(i + k - 1) % k] + d[i] * 2 + d[(i + 1) % k] + d[(i + 2) % k]) / 6); });
    }
    const N = L.pts.length, pos = [], idx = [], si = new Uint8Array(N * 16), sw = new Uint8Array(N * 16), ax = nrm.clone().normalize();
    for (let i = 0; i < N; i++) {
      const p = L.pts[i], out = L.out[i], q = [[-w / 2, gap - 0.004], [-w / 2 * 0.82, gap + t], [w / 2 * 0.82, gap + t], [w / 2, gap - 0.004]];
      q.forEach(([a, b0], k) => { const b = b0 + (edge ? edge[k >> 1][i] * (k % 3 ? 0.82 : 1) : 0); pos.push(p.x + ax.x * a + out.x * b, p.y + ax.y * a + out.y * b, p.z + ax.z * a + out.z * b); for (let c = 0; c < 4; c++) { si[(i * 4 + k) * 4 + c] = L.si[i][c]; sw[(i * 4 + k) * 4 + c] = L.sw[i][c]; } });
      for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = ((i + 1) % N) * 4 + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const K = new Mold(); K.add(g, f); this.push(K.parts[0], si, sw); K.parts[0].userData.cut = !!f0; return L;
  }

  // hair or cloth lying from the helmet down the back: neck at the top, chest at the end
  trail(pts, r, flat, f) {
    const K = new Mold(), c = tube(pts, r, 40, 8); if (flat < 1) { const P = c.attributes.position; for (let i = 0; i <= 40; i++) { let y = 0; for (let j = 0; j < 8; j++) y += P.getY(i * 9 + j) / 8; for (let j = 0; j <= 8; j++) P.setY(i * 9 + j, y + (P.getY(i * 9 + j) - y) * flat); } c.computeVertexNormals(); }
    K.add(c, f); const g = K.parts[0], n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const t = Math.min(1, Math.floor(i / 9) / 40 * 1.4), w = Math.round(t * 255); si[i * 4] = D.bi.neck_01; sw[i * 4] = 255 - w; si[i * 4 + 1] = D.bi.spine_03; sw[i * 4 + 1] = w; }
    this.push(g, si, sw);
  }

  mesh(mat, skel) {
    const g = mergeAll(this.list), done = []; let n = 0; for (const p of this.list) { const c = p.attributes.position.count; if (p.userData.cut) done.push([n, n + c]); n += c; } if (this.fig) this.fig.wear(g, -1, done);
    const m = new THREE.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.bind(skel, new THREE.Matrix4()); return m;
  }
}
const mergeAll = (parts) => mergeGeometries(parts.map((p) => { if (!(p.index.array instanceof Uint32Array)) p.setIndex(new THREE.BufferAttribute(Uint32Array.from(p.index.array), 1)); return p; }));

function section(o, n, bones, mid = null, g = D.lods[0]) { // mid: measure from here, to lay one cut over another
  const P = g.attributes.position, I = g.index.array, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, ok = new Set(bones.map((b) => D.bi[b])), S = [];
  const dom = (i) => { let b = 0; for (let k = 1; k < 4; k++) if (SW.array[i * 4 + k] > SW.array[i * 4 + b]) b = k; return SI.array[i * 4 + b]; };
  const p = [V(), V(), V()], c = V();
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]]; if (!v.every((i) => ok.has(dom(i)))) continue;
    v.forEach((i, k) => p[k].fromBufferAttribute(P, i)); const d = p.map((q) => q.clone().sub(o).dot(n));
    for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (d[k] * d[m] < 0) { const f = d[k] / (d[k] - d[m]); const q = p[k].clone().lerp(p[m], f), i = f < 0.5 ? v[k] : v[m]; S.push({ q, i }); c.add(q); } }
  }
  if (S.length < 8) return null; if (mid) c.copy(mid); else c.divideScalar(S.length);
  const u = V(Math.abs(n.x) > 0.8 ? 0 : 1, Math.abs(n.x) > 0.8 ? 1 : 0, 0).addScaledVector(n, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), N = 40, bin = new Array(N).fill(null);
  for (const s of S) { const r = s.q.clone().sub(c), a = Math.atan2(r.dot(w), r.dot(u)), k = ((Math.round((a / (2 * Math.PI)) * N) % N) + N) % N, R = r.length(); if (!bin[k] || R > bin[k].R) bin[k] = { R, i: s.i }; }
  for (let k = 0; k < N; k++) if (!bin[k]) { let a = 1; while (!bin[(k + a) % N] && !bin[(k - a + N) % N]) a++; bin[k] = { ...(bin[(k + a) % N] || bin[(k - a + N) % N]) }; }
  const out = { c, R: [], pts: [], out: [], si: [], sw: [] };
  for (let k = 0; k < N; k++) { // webbing spans hollows instead of sinking into them
    const R = Math.max(bin[k].R, (bin[(k + 1) % N].R + bin[(k + N - 1) % N].R) / 2, (bin[(k + 2) % N].R + bin[(k + N - 2) % N].R) / 2 * 0.99), a = (k / N) * 2 * Math.PI, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
    out.R.push(R); out.pts.push(c.clone().addScaledVector(d, R)); out.out.push(d); const i = bin[k].i; out.si.push([0, 1, 2, 3].map((x) => SI.array[i * 4 + x])); out.sw.push([0, 1, 2, 3].map((x) => SW.array[i * 4 + x]));
  }
  return out;
}

// seats: where the body and its contact points live on each machine
// rest: the point on top of the footrest the sole lies on. sole: how far the toes point up, radians (0: flat). at: which
// part of the sole lies there, metres ahead of the ankle: 0.12 the ball, 0.03 the arch, -0.05 the heel. From these the
// ankle follows, so a boot is always on its rest and never hovers over it. foot, toe: the same said by hand
// wall: 0..1, how firmly a high back rest holds the body: it neither slides about nor folds over the bars
const SEAT = {
  sport: { hip: V(0, 0.9, -0.33), pel: -0.08, chest: -0.08, rest: V(0.232, 0.369, -0.195), sole: -0.06, at: 0.1, grip: V(0.32, 0.962, 0.316), knee: V(0.36, 0.45, 1), elbow: V(0.62, -0.78, -0.2), crouch: 0.42, down: V(0.42, 0.09, -0.2), wrist: 0 },
  cross: { hip: V(0, 0.985, -0.27), pel: -0.2, chest: -0.26, rest: V(0.22, 0.393, -0.08), sole: -0.04, at: 0.07, grip: V(0.31, 1.058, 0.375), knee: V(0.34, 0.3, 1), elbow: V(0.72, -0.72, -0.2), crouch: 0.44, down: V(0.4, 0.09, -0.12), wrist: -0.1 },
  stroke: { hip: V(0, 0.79, -0.34), pel: -0.06, chest: -0.04, rest: V(0.2, 0.3155, -0.24), sole: -0.03, at: 0.1, grip: V(0.303, 0.901, 0.256), knee: V(0.33, 0.4, 1), elbow: V(0.72, -0.68, -0.18), crouch: 0.36, down: V(0.38, 0.09, -0.2), wrist: 0 },
  akira: { hip: V(0, 0.852, -0.375), pel: -0.08, chest: 0, rest: V(0.235, 0.288, -0.03), sole: 0, at: 0.06, grip: V(0.308, 0.928, 0.295), knee: V(0.34, 0.4, 1), elbow: V(0.7, -0.7, -0.2), crouch: 0.46, down: V(0.42, 0.09, -0.12), wrist: 0.02 },
  // customs.js. Feet forward and hands high on the cruisers, folded up on the racers
  rat: { hip: V(0, 0.8, -0.44), pel: -0.3, chest: -0.34, rest: V(0.255, 0.379, 0.334), sole: 0.5, at: 0.03, grip: V(0.375, 1.17, 0.23), sweep: 0.2, knee: V(0.46, 0.85, 0.6), elbow: V(0.3, -0.95, -0.1), crouch: -0.14, down: V(0.42, 0.09, -0.08), wrist: -0.42 }, // sits up and hangs on
  bob: { hip: V(0, 0.795, -0.36), pel: -0.12, chest: -0.1, rest: V(0.258, 0.345, 0.06), sole: 0.1, at: 0.05, grip: V(0.32, 0.937, 0.322), knee: V(0.42, 0.7, 0.8), elbow: V(0.6, -0.8, -0.2), crouch: 0.38, down: V(0.4, 0.09, -0.1), wrist: 0.02 },
  fat: { hip: V(0, 0.75, -0.38), pel: -0.16, chest: -0.16, rest: V(0.29, 0.288, 0.12), sole: 0.06, at: 0.03, grip: V(0.34, 0.955, 0.282), knee: V(0.5, 0.8, 0.7), elbow: V(0.66, -0.74, -0.2), crouch: 0.36, down: V(0.44, 0.09, -0.1), wrist: 0.05 },
  motard: { hip: V(0, 0.795, -0.355), pel: 0.04, chest: 0.06, rest: V(0.226, 0.3405, -0.402), sole: -0.14, at: 0.1, grip: V(0.25, 0.746, 0.4345), knee: V(0.42, 0.2, 1), elbow: V(0.5, -0.86, -0.12), crouch: 0.54, down: V(0.42, 0.09, -0.26), wrist: 0.05 },
  board: { hip: V(0, 0.945, -0.38), pel: 0.06, chest: 0.1, rest: V(0.2, 0.412, -0.17), sole: -0.14, at: 0.11, grip: V(0.295, 0.8, 0.345), knee: V(0.24, 0.25, 1), elbow: V(0.5, -0.86, -0.14), crouch: 0.5, down: V(0.38, 0.09, -0.24), wrist: 0.08 },
  saint: { hip: V(0, 0.83, -0.4), pel: 0.04, chest: 0.06, rest: V(0.205, 0.352, -0.2), sole: -0.14, at: 0.11, grip: V(0.285, 0.838, 0.375), knee: V(0.26, 0.3, 1), elbow: V(0.48, -0.87, -0.12), crouch: 0.52, down: V(0.38, 0.09, -0.26), wrist: 0.05 },
  regent: { hip: V(0, 0.8, -0.38), pel: 0.04, chest: 0.08, rest: V(0.25, 0.333, -0.195), sole: -0.1, at: 0.1, grip: V(0.27, 0.79, 0.385), knee: V(0.34, 0.32, 1), elbow: V(0.5, -0.86, -0.14), crouch: 0.54, down: V(0.42, 0.09, -0.22), wrist: 0.05 },
  fever: { hip: V(0, 0.61, -0.31), pel: -0.45, chest: -1.36, rest: V(0.27, 0.36, 0.566), sole: 0.65, at: 0.06, grip: V(0.27, 0.891, 0.142), knee: V(0.55, 1, 0.3), elbow: V(0.7, -0.7, -0.1), crouch: 0, down: V(0.42, 0.09, 0.1), wrist: 0.05, wall: 0.8 }, // hips and back against the wall, shoulders on the pad, legs out in front
  volt: { hip: V(0, 0.84, -0.4), pel: 0.04, chest: 0.06, rest: V(0.245, 0.332, -0.16), sole: -0.14, at: 0.1, grip: V(0.27, 0.876, 0.38), knee: V(0.34, 0.32, 1), elbow: V(0.48, -0.87, -0.12), crouch: 0.54, down: V(0.42, 0.09, -0.26), wrist: 0.03 },
  // bitoBikes.js
  milk: { hip: V(0, 0.862, -0.365), pel: 0.03, chest: 0.05, rest: V(0.232, 0.373, -0.2), sole: -0.14, at: 0.11, grip: V(0.283, 0.888, 0.397), knee: V(0.3, 0.3, 1), elbow: V(0.5, -0.86, -0.12), crouch: 0.47, down: V(0.4, 0.09, -0.24), wrist: 0.03 },
  tissue: { hip: V(0, 0.8, -0.39), pel: 0.05, chest: 0.11, rest: V(0.2, 0.351, -0.214), sole: -0.14, at: 0.11, grip: V(0.277, 0.79, 0.406), knee: V(0.28, 0.3, 1), elbow: V(0.48, -0.87, -0.12), crouch: 0.52, down: V(0.38, 0.09, -0.26), wrist: 0.05 },
  nature: { hip: V(0, 0.862, -0.375), pel: 0.02, chest: 0.05, rest: V(0.232, 0.375, -0.29), sole: -0.14, at: 0.11, grip: V(0.264, 0.884, 0.356), knee: V(0.3, 0.3, 1), elbow: V(0.5, -0.86, -0.12), crouch: 0.43, down: V(0.42, 0.09, -0.26), wrist: -0.22 },
  ten: { hip: V(0, 0.775, -0.330), pel: -0.04, chest: -0.06, rest: V(0.236, 0.339, -0.122), sole: 0, at: 0.09, grip: V(0.276, 0.899, 0.367), knee: V(0.3, 0.3, 1), elbow: V(0.56, -0.80, -0.20), crouch: 0.18, down: V(0.4, 0.09, -0.24), wrist: 0.03 },
};
// the boot's outer edge from the ankle: x outward, y up, z to the toe
const EDGE = [[0.034, -0.095, -0.075], [0.034, -0.095, 0.02], [0.049, -0.096, 0.13], [0.034, -0.087, 0.205], [0.056, -0.062, 0.15], [0.049, -0.05, 0.13], [0.044, -0.028, -0.045]];
// where the ankle is, and how the boot is turned, when its sole lies on the footrest
function stand(seat, J) {
  if (!seat.rest) return seat; const toe = V().subVectors(J.ball_l, J.foot_l).normalize(), rx = Math.asin(toe.y) - (seat.sole || 0), xx = V(1, 0, 0).addScaledVector(toe, -toe.x).normalize();
  const c = V(0, -0.096, seat.at ?? 0.08).applyMatrix4(new THREE.Matrix4().makeBasis(xx, V().crossVectors(toe, xx), toe)).applyQuaternion(E3(rx, 0, 0, new THREE.Quaternion()));
  return { ...seat, foot: seat.rest.clone().sub(c), toe: rx };
}
export const NECK = 0.84; // a helmet and a collar hide most of a neck: the bare one reads as a stalk
const HOLD = V(0.255, 0.985, 0.41); // the bar inside the bind pose's fists

// look (optional, see physique.js): another body, helmet, scarf, braid
export function buildRider(colors, M, style, look = null) {
  if (!D) throw new Error('loadRider() has not finished');
  const J = D.J, seat = stand(SEAT[style] || SEAT.sport, J), group = new THREE.Group(), bones = {};
  const cut = suitOf(look), fig = look?.build ? figure(D, look.build) : null, Jf = fig ? fig.J : J, lods = cut ? cutBody(D, fig, look.suit, cut) : fig ? fig.lods : D.lods; // kit is sculpted on the standard body, then worn
  for (const b of D.bones) { const o = new THREE.Bone(); o.position.copy(Jf[b]); o.name = b; bones[b] = o; group.add(o); }
  const loose = Array.from({ length: flyBones(look) }, () => { const o = new THREE.Bone(); group.add(o); return o; }); // hair, capes, coat tails (wear.js)
  const inv = D.bones.map((b) => new THREE.Matrix4().makeTranslation(-Jf[b].x, -Jf[b].y, -Jf[b].z)), skel = new THREE.Skeleton([...D.bones.map((b) => bones[b]), ...loose], [...inv, ...loose.map(() => new THREE.Matrix4())]);
  const sphere = new THREE.Sphere(V(0, 0.9, 0), 1.5), Lk = cut ? { ...cut.look(colors), skin: look.skin ?? undefined } : LEATHERS, suitC = Lk.base ?? mix(colors.rider, 0x4a3f34, 0.35), acc = Lk.acc ?? mix(colors.body, 0x3a3228, 0.34), dk = Lk.dark ?? mix(colors.rider, 0x0a0a0b, look?.dark ?? 0.72);
  const suit = new THREE.SkinnedMesh(lods[0], suitMat(suitC, acc, dk, Lk)); suit.castShadow = suit.receiveShadow = true; suit.bind(skel, new THREE.Matrix4());

  const edge = {}, limbs = {}, T0 = tailor(D);
  // how far the body reaches from a limb's own axis, `y` along it: k 0 sideways, 2 to the front
  const reach = (F, y, names, k = 2, sd = 1) => { const E = F.clone().invert(), P = D.lods[0].attributes.position, ok = new Set(names.map((n) => D.bi[n])), q = V(); let m = 0; for (let i = 0; i < P.count; i++) { if (!ok.has(T0.dom[i])) continue; q.fromBufferAttribute(P, i).applyMatrix4(E); if (Math.abs(q.y - y) < 0.024 && Math.abs(k ? q.x : q.z) < 0.026) m = Math.max(m, k ? q.z : q.x * sd); } return m; };
  const strapF = fin(0x4a3420, 0.72), buckle = fin(0x8c8574, 0.4, 0.8, 0.3), plate = fin(0x24262a, 0.42, 0.1, 0.05), dark = fin(dk, 0.62), boot = cut ? fin(cut.boot, cut.heavy ? 0.5 : 0.72, cut.heavy ? 0.6 : 0, 0.2) : fin(0x17171a, 0.5, 0.05, 0.05), stripe = cut ? fin(cut.trim, 0.7, 0, 0.15) : fin(mix(colors.body, 0x2a2420, 0.25), 0.45, 0, 0.15), scuff = fin(0x6e6a62, 0.5, 0.3, 0.25);
  const K = new Kit(fig, lods[0]), kit = kitMat(), stout = fig ? fig.flesh.fat + fig.flesh.mus * 0.5 : 0;
  K.on('head', new THREE.Matrix4().makeTranslation(0, 1.432, 0.224).scale(V(0.93, 0.93, 0.93)), (H) => LIDS[lidOf(look, style)].build(H, colors, M, look?.scarf ?? undefined));
  if (!cut) { const d = J.head.clone().sub(J.neck_01); K.strap(J.neck_01.clone().addScaledVector(d, 0.12 + 0.3 * stout), d.clone().add(V(0, 0.02, 0)), stout > 0.3 ? ['neck_01', 'spine_03'] : ['neck_01', 'spine_03', 'clavicle_l', 'clavicle_r'], 0.034, 0.005, fin(0x141416, 0.85), 0.003); } // the collar, cut to the neck in it
  // torso: spine protector over the hump, chest strap, belt
  const up = J.neck_01.clone().sub(J.spine_03).normalize(), FB = M4(J.spine_03.clone(), up.clone().negate(), V(0, -1, 0.6)); // y along the spine, z out of the chest
  const probe = (y, zs) => { const F1 = FB.clone().invert(), P = D.lods[0].attributes.position, q = V(); let z = 0; for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).applyMatrix4(F1); if (Math.abs(q.x) < 0.045 && Math.abs(q.y - y) < 0.025 && Math.abs(q.z) < 0.3) z = zs > 0 ? Math.max(z, q.z) : Math.min(z, q.z); } return z; };
  const round = cut ? cutBody(D, null, look.suit, cut)[0].attributes.position.array : undefined, armF = (s) => FB.clone().setPosition(J[s > 0 ? 'upperarm_l' : 'upperarm_r']), cap = (kit2, s, fn, r, lift) => kit2.cap(tailor(D).dome(s, armF(s), round), armF(s), r, fn, lift);
  const zb = [0.27, 0.2, 0.13, 0.06, -0.01, -0.08].map((y) => [y, probe(y, -1)]);
  if (!cut) K.on('spine_03', FB, (T) => {
    zb.slice(1, 4).forEach(([y, z], i) => T.add(rbox(0.1 - i * 0.008, 0.058, 0.024, 0.01, 0, y, z - 0.004, (zb[Math.max(0, i)][1] - zb[i + 2][1]) / 0.14), plate));
    if (!worn(look).length && (look?.hump ?? style === 'sport')) T.add(loft([[0.1, 0, zb[2][1] + 0.01, 0.03, 0.012, 0.9], [0.17, 0, zb[1][1] - 0.012, 0.066, 0.04, 0.85], [0.26, 0, zb[0][1] - 0.02, 0.078, 0.055, 0.85], [0.325, 0, zb[0][1] + 0.005, 0.05, 0.045, 0.9]], { axis: 'y', seg: 18, sub: 4 }), { ...stripe, c: (x) => (Math.abs(x) < 0.013 ? 0xc9c2b0 : stripe.c) });
  });
  const TB = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'];
  if (!cut) K.strap(J.spine_01.clone().addScaledVector(V(0, 0.8, 0.5).normalize(), 0.012), V(0, 0.86, 0.5), ['pelvis', 'spine_01', 'spine_02'], 0.055, 0.006, strapF, 0.002, true);
  const bd = !cut && K.strap(J.spine_03.clone().addScaledVector(up, 0.1), up.clone().multiplyScalar(0.72).add(V(0.69 - 0.25 * stout, 0, 0)), TB, 0.036, 0.006, strapF);
  if (bd) for (let i = 0; i < bd.pts.length; i++) if (bd.out[i].dot(FB.getPosition ? V(0, -1, 0.6).normalize() : V(0, -1, 0)) > 0.35 && i % 2 === 0) { const p = bd.pts[i].clone().addScaledVector(bd.out[i], 0.016), z = bd.out[i], y = up; K.on('spine_03', new THREE.Matrix4().makeBasis(V().crossVectors(y, z).normalize(), y, z).setPosition(p), (T) => T.add(rbox(0.022, 0.05, 0.02, 0.006), i % 4 ? buckle : strapF), true); }

  for (const [sd, s] of [['l', 1], ['r', -1]]) {
    const j = (n) => J[`${n}_${sd}`], b = (n) => `${n}_${sd}`, dir = (a, c) => j(c).clone().sub(j(a));
    const elbowOut = V(0.75 * s, -0.6, -0.1), kneeF = V(0.25 * s, 0.25, 1);
    // shoulder cup, elbow slider, forearm guard
    const FU = M4(j('upperarm'), dir('upperarm', 'lowerarm'), V(0.4 * s, 0.7, -0.2)).scale(V(0.85, 0.95, 0.82)), FL = M4(j('lowerarm'), dir('lowerarm', 'hand'), elbowOut).scale(V(0.86, 1, 0.84));
    if (!cut && !worn(look).some(([id]) => id === 'tyre' || id === 'spikes')) cap(K, s, (A) => { A.add(sheet((u, v) => { const x = u * 2 - 1, e = Math.max(Math.abs(x), Math.abs(v * 2 - 1)); return over(s, x * (1.25 - 0.35 * v * v), -0.02 + v * 1.45, 0.114 - 0.013 * e ** 6); }, 14, 10), plate); A.add(sheet((u, v) => over(s, (u * 2 - 1) * (0.42 - 0.12 * v), 0.4 + v * 0.6, 0.117), 5, 4), scuff); }, 0.1);
    if (!cut) { const own = [b('upperarm'), b('lowerarm')], z = [0.05, 0, -0.06, -0.14].map((y) => reach(FL, y, own)), top = Math.max(...z); K.on(b('lowerarm'), FL, (A) => { A.add(loft([[0.05, 0, z[0] - 0.014, 0.026, 0.018, 0.85], [0.0, 0, z[1] - 0.014, 0.04, 0.026, 0.8], [-0.06, 0, z[2] - 0.011, 0.037, 0.021, 0.8], [-0.14, 0, z[3] - 0.01, 0.026, 0.014, 0.85]], { axis: 'y', seg: 16, sub: 3 }), plate); A.add(rbox(0.034, 0.05, 0.014, 0.006, 0, -0.006, top + 0.009), scuff); }); }
    // gauntlet: flared cuff, velcro, knuckle armour
    const LA = ['lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'].filter((q) => q.endsWith(sd)), wd = dir('lowerarm', 'hand');
    K.strap(j('lowerarm').clone().addScaledVector(wd, 0.78), wd, LA, 0.075, 0.007, dark, 0.004); K.strap(j('lowerarm').clone().addScaledVector(wd, 0.9), wd, LA, 0.028, 0.012, stripe, 0.003);
    const fw = J[`knuckle_${sd}`].clone().sub(j('hand')).normalize(), FH = M4(J[`knuckle_${sd}`].clone(), fw.clone().negate(), V(0, 1, 0.25));
    K.on(b('hand'), FH, (A) => { A.add(rbox(0.086, 0.034, 0.016, 0.007, 0, -0.004, 0.017), plate); for (let i = 0; i < 4; i++) A.add(rbox(0.017, 0.02, 0.012, 0.005, -0.031 + i * 0.0207, 0.022, 0.012, -0.5), scuff); });
    // knee: cup over the front, slider outside, ground flat, then the boot
    const FT = M4(j('thigh'), dir('thigh', 'calf'), kneeF), cd = dir('calf', 'foot'), FC = M4(j('calf'), cd, kneeF), L = cd.length();
    limbs[b('upperarm')] = M4(j('upperarm'), dir('upperarm', 'lowerarm'), V(0.4 * s, 0.7, -0.2)); limbs[b('thigh')] = FT;
    K.on(b('calf'), FC, (A) => {
      if (!cut) { const own = [b('calf'), b('thigh')], z = [0.045, 0, -0.07, -0.13].map((y) => reach(FC, y, own)), x = reach(FC, -0.03, own, 0, s); A.add(loft([[0.045, 0, z[0] - 0.012, 0.034, 0.017, 0.8], [0.0, 0, z[1] - 0.014, 0.05, 0.027, 0.75], [-0.07, 0, z[2] - 0.011, 0.046, 0.023, 0.75], [-0.13, 0, z[3] - 0.012, 0.035, 0.016, 0.8]], { axis: 'y', seg: 18, sub: 3 }), plate); A.add(rbox(0.024, 0.085, 0.056, 0.011, s * (x + 0.005), -0.03, 0.012, 0, 0, s * 0.06), scuff); }
      // boot shaft with a hinged ankle and buckles
      A.add(loft([[-L * 0.42, 0, -0.016, 0.066, 0.073, 0.92], [-L * 0.5, 0, -0.014, 0.066, 0.073, 0.92], [-L * 0.7, 0, -0.008, 0.055, 0.062, 0.92], [-L * 0.88, 0, 0, 0.047, 0.056, 0.95], [-L * 1.0, 0, 0.0, 0.044, 0.056, 0.95]], { axis: 'y', seg: 22, sub: 3 }), boot);
      { // shin plate: a thin shell bent round the front of the boot, rounded off at the top and narrow at the ankle
        const at = (y, a, o) => { const k = Math.min(1, Math.max(0, (y - 0.42) / 0.46)), rx = 0.066 - k * 0.019 + o, rz = 0.073 - k * 0.017 + o; return [Math.sin(a) * rx, -L * y, -0.016 + k * 0.016 + Math.cos(a) * rz]; }, wide = (v) => (0.84 - 0.24 * v) * (1 - 0.72 * Math.abs(v * 2 - 1) ** 5) ** 0.75;
        A.add(thick(sheet((u, w) => { const q = 1 - u * 2, v = 0.5 - 0.5 * Math.cos(w * Math.PI); return at(0.41 + v * 0.44 - 0.012 * q * q * (1 - 2 * v), q * wide(v), 0.0075 + 0.004 * Math.exp(-q * q * 22) - 0.003 * q ** 4); }, 12, 8), 0.004), stripe);
      }
      for (const y of [0.55, 0.68, 0.8]) { A.add(loft([[-L * y, 0, -0.01, 0.066 - (y - 0.55) * 0.06, 0.071 - (y - 0.55) * 0.05, 0.92], [-L * y - 0.018, 0, -0.01, 0.065 - (y - 0.55) * 0.06, 0.07 - (y - 0.55) * 0.05, 0.92]], { axis: 'y', seg: 18, sub: 1 }), strapF); A.add(rbox(0.012, 0.022, 0.03, 0.004, s * (0.066 - (y - 0.55) * 0.06), -L * y - 0.009, 0.01), buckle); }
      A.add(turn([[0.02, 0], [0.02, 0.012], [0.001, 0.014]].map(([a, q]) => [a, q * s]), 14).translate(s * 0.042, -L * 0.98, 0), M.steel);
    });
    const FF = M4(j('foot'), V(0, -1, -0.12), J[`ball_${sd}`].clone().sub(j('foot')).setY(-0.0));
    const toe = V().subVectors(J[`ball_${sd}`], j('foot')).normalize(), F2 = new THREE.Matrix4(), xx = V(1, 0, 0).addScaledVector(toe, -toe.x).normalize(); F2.makeBasis(xx, V().crossVectors(toe, xx), toe).setPosition(j('foot')); limbs[b('foot')] = F2;
    edge[sd] = EDGE.map(([x, y, z]) => V(x * s, y, z).applyMatrix4(F2).sub(j('foot')));
    K.on(b('foot'), F2, (A) => {
      A.add(loft([[-0.072, 0, -0.03, 0.03, 0.034, 0.85], [-0.05, 0, -0.022, 0.039, 0.05, 0.85], [0.0, 0, -0.012, 0.041, 0.06, 0.88], [0.06, 0, -0.034, 0.042, 0.044, 0.85], [0.13, 0, -0.05, 0.048, 0.031, 0.8], [0.185, 0, -0.056, 0.044, 0.025, 0.8], [0.212, 0, -0.06, 0.03, 0.016, 0.85]], { seg: 20, sub: 3 }), boot);
      A.add(loft([[-0.075, 0, -0.082, 0.034, 0.012, 0.6], [0.02, 0, -0.084, 0.034, 0.01, 0.6], [0.13, 0, -0.085, 0.048, 0.01, 0.6], [0.205, 0, -0.078, 0.034, 0.008, 0.7]], { seg: 16, sub: 3 }), M.rubber);
      A.add(rbox(0.02, 0.022, 0.07, 0.008, s * 0.044, -0.05, 0.15, 0, -s * 0.12), scuff); A.add(loft([[-0.07, 0, -0.03, 0.036, 0.04, 0.8], [-0.045, 0, -0.028, 0.043, 0.046, 0.8]], { seg: 14, sub: 1 }), plate);
      A.add(rbox(0.05, 0.012, 0.045, 0.005, 0, -0.012, 0.085, 0.42), stripe);
    });
    void FF;
    if (s === -1) { // holster on the gun side
      const TL = ['thigh_r', 'pelvis']; K.strap(j('thigh').clone().addScaledVector(dir('thigh', 'calf'), 0.42), dir('thigh', 'calf'), TL, 0.034, 0.005, strapF); K.strap(j('thigh').clone().addScaledVector(dir('thigh', 'calf'), 0.6), dir('thigh', 'calf'), TL, 0.028, 0.005, strapF);
      const out = cut ? 0.012 + (cut.deep || 0) * 0.4 : 0; K.on('thigh_r', FT, (A) => { A.add(rbox(0.03, 0.17, 0.082, 0.012, -0.108 - out, -0.2, 0.0), strapF); A.add(rbox(0.012, 0.14, 0.06, 0.005, -0.126 - out, -0.2, 0.0), fin(0x33240f, 0.7)); });
    } else K.strap(j('thigh').clone().addScaledVector(dir('thigh', 'calf'), 0.5), dir('thigh', 'calf'), ['thigh_l', 'pelvis'], 0.03, 0.005, strapF);
  }
  if (look?.scarf != null) { // rag round the neck, one end loose down the back
    const rag = fin(mix(look.scarf, 0x3a3024, 0.2), 0.97), d = J.head.clone().sub(J.neck_01), F = M4(J.neck_01.clone(), d.clone().negate(), V(0, -0.5, 1));
    K.on('neck_01', F, (T) => { for (let i = 0; i < 3; i++) T.add(loft([[-0.012 + i * 0.022, 0, 0, 0.09 - i * 0.006, 0.095 - i * 0.006, 1], [0.002 + i * 0.022, 0, 0.003, 0.104 - i * 0.007, 0.108 - i * 0.006, 1], [0.018 + i * 0.022, 0, 0, 0.088 - i * 0.006, 0.092 - i * 0.006, 1]], { axis: 'y', seg: 20, sub: 2 }).rotateZ((i - 1) * 0.09), rag); });
    K.trail([[-0.05, 1.352, 0.04], [-0.075, 1.36, -0.01], [-0.085, 1.325, -0.075], [-0.095, 1.262, -0.135]], (t) => 0.02 + t * 0.012, 0.4, rag);
  }
  let fly = null;
  const tools = { kit: K, D, J, section, colors, cap: (...a) => cap(K, ...a), frames: { head: new THREE.Matrix4().makeTranslation(0, 1.432, 0.224).scale(V(0.93, 0.93, 0.93)), back: FB, neck: M4(J.neck_01.clone(), J.neck_01.clone().sub(J.head), V(0, -0.5, 1)), hips: M4(J.pelvis.clone(), V(0, -0.86, -0.5), V(0, -0.5, 0.86)) } }, starts = [], hung = dress(look, tools);
  if (cut) { const c = workbench(bench(tools), { kit: K, D, fit: tailor(D), limbs }); cut.build(c, colors); hung.push(...c.chains); }
  K.list.reduce((n, g) => { starts.push(n); return n + g.attributes.position.count; }, 0);
  const kitMesh = K.mesh(kit, skel); group.add(suit, kitMesh);
  if (hung.length) { const off = V().setFromMatrixColumn(FB, 2).negate().normalize(), small = V(1, 0, 0).cross(J.spine_02.clone().sub(J.pelvis)).normalize(); if (small.dot(off) < 0) small.negate(); fly = new Fly(hung, loose, J, fig?.map, off, small); fly.bind(kitMesh.geometry, D.bones.length, starts); fly.L.forEach((l, i) => { skel.boneInverses[D.bones.length + i * 2].makeTranslation(-l.at.x, -l.at.y, -l.at.z); skel.boneInverses[D.bones.length + i * 2 + 1].makeTranslation(-l.mid.x, -l.mid.y, -l.mid.z); }); }
  for (const m of [suit, kitMesh]) m.boundingSphere = sphere;

  // the torso frame armour and chevrons bolt to: back plate surface at z = -0.118
  const back = new THREE.Object3D(); { const z = (probe(0.13, -1) + probe(0.2, -1)) / 2; const F = FB.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.13, z + 0.118)); F.premultiply(new THREE.Matrix4().makeTranslation(-J.spine_03.x, -J.spine_03.y, -J.spine_03.z)); F.decompose(back.position, back.quaternion, back.scale); if (fig) { fig.map.spine_03.put(back.position.add(J.spine_03)).sub(Jf.spine_03); back.scale.set(fig.wide, look.build.tall * (look.build.bust ? 0.86 : 1), fig.wide); if (look.build.bust) back.position.addScaledVector(up, 0.02); // plate stops short of the waist
      } bones.spine_03.add(back); }
  const head = new THREE.Group(); head.position.set(0, 1.432, 0.224).sub(J.head); head.scale.setScalar(0.93); if (fig) { head.position.multiplyScalar(look.build.head); head.scale.multiplyScalar(look.build.head); } bones.head.add(head);
  // the weapon hangs in the right fist: +z down the barrel, +y sights
  const gunMount = new THREE.Group(), f0 = J.knuckle_r.clone().sub(J.hand_r).normalize(), hx = V(1, 0, 0.12); // index side of the right hand
  gunMount.quaternion.setFromRotationMatrix(frame(f0, hx)); gunMount.position.set(-HOLD.x, HOLD.y, HOLD.z).sub(J.hand_r); gunMount.visible = false; bones.hand_r.add(gunMount);
  const muzzle = new THREE.Object3D(); gunMount.add(muzzle);
  const bind = {}; for (const [sd, s] of [['l', 1], ['r', -1]]) {
    bind['a' + sd] = limbBind(Jf[`upperarm_${sd}`], Jf[`lowerarm_${sd}`], Jf[`hand_${sd}`]); bind['g' + sd] = limbBind(Jf[`thigh_${sd}`], Jf[`calf_${sd}`], Jf[`foot_${sd}`]); void s;
  }
  const rider = {
    group, bones, skel, suit, kitMesh, back, head, gunMount, muzzle, gun: null, style, seat, bind, edge, J: Jf, lods, look, lod: 0, mats: [suit.material, kit],
    gunUp: 0, aim: V(0, 0, 1), pts: null, fly,
    // plates for both shoulders, bought later than the suit: build(lay, m), lay(fn, r, lift) as in Kit.cap
    shoulders(build) { const k = new Kit(fig, lods[0]); for (const m of [1, -1]) build((fn, r, lift) => cap(k, m, fn, r, lift), m); const o = k.mesh(kit, skel); o.boundingSphere = sphere; return o; },
    // off the bike and on their feet: the body as it is standing, with everything worn on it (physique.js)
    afoot() {
      if (this.standing) return; this.standing = true; const up = upright(D, look?.build, this.lods, kitMesh.geometry); for (const g of this.lods) if (g.userData.own) g.dispose(); kitMesh.geometry.dispose();
      group.traverse((o) => { if (o.isSkinnedMesh && o !== suit && o !== kitMesh && o.skeleton === skel) o.geometry = upright(D, look?.build, this.lods, o.geometry).kit; });
      this.lods = up.body; suit.geometry = up.body[this.lod]; kitMesh.geometry = up.kit; suit.material.userData.paint.uUp.value = 1;
    },
    dispose() { for (const g of this.lods) if (g.userData.own) g.dispose(); kitMesh.geometry.dispose(); kit.dispose(); suit.material.dispose(); skel.dispose(); },
  };
  if (fig) settle(rider, seat, fig); else if (fly) poseRider(rider, {});
  return rider;
}
// same machine, other body: lean until the elbows are as bent as everyone else's
function settle(r, seat, { lift, slide, rear }) {
  const at = seat.hip.clone(); at.y += lift; at.z += seat.wall ? Math.max(slide, 0) + rear : slide; // short riders sit up against the tank
  if (seat.wall) at.z = Math.max(at.z, seat.foot.z - Math.sqrt(Math.max(0, (0.965 * (r.bind.gl.L1 + r.bind.gl.L2)) ** 2 - (seat.foot.x - r.J.thigh_l.x) ** 2 - (seat.foot.y - at.y) ** 2))); // or, lying back, as far forward as it takes to reach the pedals
  const J = D.J, B = r.bones, own = r.J, arm = r.bind.al.L1 + r.bind.al.L2, arm0 = J.upperarm_l.distanceTo(J.lowerarm_l) + J.lowerarm_l.distanceTo(J.hand_l);
  r.J = J; poseRider(r, {}); const W = V(seat.grip.x, seat.grip.y, seat.grip.z).sub(V(HOLD.x, HOLD.y, HOLD.z).sub(J.hand_l)), want = B.upperarm_l.position.distanceTo(W) / arm0; r.J = own;
  let best = 0, e = 1e9; for (let c = -0.4; c <= 0.401; c += 0.02) { r.seat = { ...seat, chest: seat.chest + c, hip: at }; poseRider(r, {}); const q = Math.abs(B.upperarm_l.position.distanceTo(W) / arm - want) + Math.abs(c) * 0.02; if (q < e) { e = q; best = c; } }
  r.seat = { ...seat, chest: seat.chest + best, hip: at }; poseRider(r, {});
}
export function setRiderLod(r, l) { if (r.lod !== l) { r.lod = l; r.suit.geometry = r.lods[l]; } }

// ---- solver --------------------------------------------------------------------
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4();
// rotation matrix: z along d, y toward p
function frame(d, p) { const z = d.clone().normalize(), y = p.clone().addScaledVector(z, -p.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z); }
function frameQ(d, p, out) { _z.copy(d).normalize(); _y.copy(p).addScaledVector(_z, -p.dot(_z)); if (_y.lengthSq() < 1e-8) _y.set(0, 1, 0.01).addScaledVector(_z, -_z.y); _y.normalize(); _x.crossVectors(_y, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
function limbBind(a, k, e) { // bones' bind frames, bend direction as the reference
  const u = k.clone().sub(a), l = e.clone().sub(k), c = e.clone().sub(a).normalize(), bend = u.clone().addScaledVector(c, -u.dot(c)).normalize();
  return { L1: u.length(), L2: l.length(), u: frameQ(u, bend, new THREE.Quaternion()).invert(), l: frameQ(l, bend, new THREE.Quaternion()).invert(), bend };
}
const _d = V(), _c = V(), _b = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _k = V(), _e = V(), _t = V();
// two bones from joint A reaching for E, bending toward `pole`
function limb(rider, up, lo, B, A, E, pole, outK, outE) {
  _d.subVectors(E, A); const dist = clamp(_d.length(), 0.12, B.L1 + B.L2 - 0.004); _d.normalize(); outE.copy(A).addScaledVector(_d, dist);
  const ca = clamp((B.L1 * B.L1 + dist * dist - B.L2 * B.L2) / (2 * B.L1 * dist), -1, 1), a = Math.acos(ca);
  _b.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize();
  outK.copy(A).addScaledVector(_d, ca * B.L1).addScaledVector(_b, Math.sin(a) * B.L1);
  const U = rider.bones[up], L = rider.bones[lo]; U.position.copy(A); L.position.copy(outK);
  U.quaternion.copy(frameQ(_c.subVectors(outK, A), _b, _q)).multiply(B.u); L.quaternion.copy(frameQ(_c.subVectors(outE, outK), _b, _q)).multiply(B.l);
}
// share the wrist's twist with the forearm so the sleeve never candy-wraps
function shareTwist(L, H, axis, k) {
  _q.copy(H).multiply(_q2.copy(L).invert()); const p = _q.x * axis.x + _q.y * axis.y + _q.z * axis.z, n = Math.hypot(p, _q.w); if (n < 1e-5) return;
  let a = 2 * Math.atan2(p, _q.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; L.premultiply(_q.setFromAxisAngle(axis, clamp(a, -2, 2) * k));
}
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ'));
const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qs = new THREE.Quaternion(), qh = new THREE.Quaternion(), off = V(), hip = V(), pole = V(), foot = V(), wr = V(), sh = V(), tmp = V();

// A neck bends back as the ribs go over, so the head stays above the shoulders
// instead of hanging out in front of them: it keeps a fifth of the lean, a third
// when they lie on the tank. Lying back, the chin comes forward a little.
export const HIPS = 0.7; // how much of a bow the hips do; the back does the rest
export function neckUp(J, neck, ribs) {
  tmp.subVectors(J.neck_01, J.spine_03).applyQuaternion(ribs); const a = Math.atan2(tmp.z, tmp.y), want = 0.03 + (a > 0 ? 0.2 + 0.11 * a : -0.25) * a;
  tmp.subVectors(J.head, J.neck_01).applyQuaternion(neck); neck.premultiply(E3(want - Math.atan2(tmp.z, Math.max(tmp.y, 0.01)), 0, 0, qs));
}

// S (all optional, 0 = seated at rest):
//   x,y,z pelvis shift; pp,pr,py pelvis pitch/roll/yaw; cp,cr,cy chest; hp,hr,hy head
//   kneeL/R 0..1 out; out{L,R} 0..1 MX leg out; down 0..1 left foot planted
//   steer quaternion + pivot of the bars; twist: throttle wrist; shrug
//   gun 0..1 raised, aim (bike-space dir), kick {z,p,r}, roll: bike's lean
export function poseRider(r, S) {
  const J = r.J, B = r.bones, st = r.seat, side = [['l', 1], ['r', -1]];
  E3(st.pel + (S.pp || 0), S.py || 0, S.pr || 0, qP); E3(st.chest + (S.cp || 0), S.cy || 0, S.cr || 0, qC);
  // pelvis: hips stay where the seat says
  off.set(0, J.thigh_l.y, J.thigh_l.z).sub(J.pelvis).applyQuaternion(qP); hip.copy(st.hip); hip.x += S.x || 0; hip.y += S.y || 0; hip.z += S.z || 0;
  B.pelvis.quaternion.copy(qP); B.pelvis.position.copy(hip).sub(off);
  let prev = 'pelvis'; for (const [b, k] of [['spine_01', 0.22], ['spine_02', 0.55], ['spine_03', 1], ['neck_01', 1]]) {
    B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position);
    if (b === 'neck_01') { E3(S.hp || 0, S.hy || 0, S.hr || 0, qh); B[b].quaternion.slerpQuaternions(qC, qh, 0.5); neckUp(J, B[b].quaternion, qC); } else B[b].quaternion.slerpQuaternions(qP, qC, k);
    prev = b;
  }
  B.head.position.subVectors(J.head, J.neck_01).multiplyScalar(NECK - 0.2 * (S.race || 0)).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position); B.head.quaternion.copy(qh);

  const roll = S.roll || 0, cr = Math.cos(roll), sr = Math.sin(roll), base = S.floor ?? 0, high = (p) => p.y * cr - p.x * sr - base; // height over the road, leaned
  for (const [sd, s] of side) {
    // ---- legs
    hip.subVectors(J[`thigh_${sd}`], J.pelvis).applyQuaternion(qP).add(B.pelvis.position);
    const out = (s > 0 ? S.outL : S.outR) || 0, kn = (s > 0 ? S.kneeL : S.kneeR) || 0, dn = s > 0 ? S.down || 0 : 0, G = r.bind['g' + sd];
    foot.set(st.foot.x * s, st.foot.y, st.foot.z); if (kn) foot.x += s * 0.012 * kn;
    if (out > 0.005) foot.lerp(tmp.set(0.44 * s, 0.4, 0.42), out);
    if (dn > 0.005) { tmp.set(st.down.x * s, st.down.y, st.down.z); foot.lerp(tmp, dn); foot.y += Math.sin(dn * Math.PI) * 0.06; }
    // boots sit on the pegs, toes tucked; level out when the leg comes off
    E3(st.toe * (1 - Math.max(out, dn)) + (S.toe || 0) - (out * 0.62 + dn * 0.6) + kn * 0.12, s * (kn * 0.08 + out * 0.25), -roll * dn, qs);
    // the inside boot is drawn clear of the road the short way: up, and in against the bike
    let lift = 0; for (let pass = 0; pass < 2; pass++) {
      let low = 0; for (const e of r.edge[sd]) low = Math.min(low, high(tmp.copy(e).applyQuaternion(qs)) + base);
      lift = 0.006 * (1 - dn) - low - high(foot); if (pass || lift <= 0) break; // planted, the sole rests on the road
      qs.premultiply(E3(-0.42 * Math.min(1, lift / 0.09) * (1 - dn), 0, 0, _q)); // the ankle gives first, toes up
    }
    if (lift > 0) { const inn = Math.min(0.035, lift * Math.max(0, sr * s)) * (1 - dn); foot.x -= s * inn; foot.y += (lift - inn * Math.max(0, sr * s)) / Math.max(0.35, cr); }
    let k = kn; for (let i = 0; i < 5; i++) {
      pole.copy(st.knee); pole.x *= s; pole.lerp(tmp.set(1.25 * s, -0.12, 0.5), k); if (dn) pole.lerp(tmp.set(0.4 * s, 0.3, 1), dn);
      limb(r, `thigh_${sd}`, `calf_${sd}`, G, hip, foot, pole, _k, _e); if (high(_k) > 0.078 * Math.max(1, r.look?.build?.legs || 1) || k < 0.05) break; k *= 0.62;
    }
    if (dn > 0.005) { const gap = _e.distanceTo(foot); if (gap > 0.004) qs.multiply(E3(Math.asin(Math.min(0.92, gap / 0.125)) * dn, 0, 0, _q)); } // short legs stop on tiptoe
    B[`foot_${sd}`].position.copy(_e); B[`foot_${sd}`].quaternion.copy(qs);
    // ---- arms: collarbones float a little, fists stay on the bar
    const cl = B[`clavicle_${sd}`], A = r.bind['a' + sd], gun = s < 0 ? r.gunUp : 0;
    cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position);
    cl.quaternion.copy(qC).multiply(E3(0, s * ((S.shrug || 0) - 0.19 * (S.race || 0) + (gun ? gun * -0.12 : 0)), s * ((S.hunch || 0) + 0.1 * (S.race || 0)), _q));
    sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    E3(st.wrist + (s < 0 ? -(S.twist || 0) : 0), s * (st.sweep || 0), 0, qh); if (S.steerQ) qh.premultiply(S.steerQ);
    wr.set(st.grip.x * s, st.grip.y, st.grip.z); if (S.steerQ) wr.sub(S.pivot).applyQuaternion(S.steerQ).add(S.pivot);
    wr.sub(tmp.set(HOLD.x * s, HOLD.y, HOLD.z).sub(D.J[`hand_${sd}`]).applyQuaternion(qh));
    pole.copy(st.elbow); pole.x *= s;
    if (S.elbow) { const o = Math.abs(S.elbow); if (s === Math.sign(S.x || 0)) pole.x += s * 0.3 * o; else pole.x -= s * 0.55 * o; } // inside elbow toward the road, outside one lies along the tank
    if (gun > 0.001) {
      const g = r.gun, kick = S.kick || ZERO, a = r.aim, hold = g?.hold || HOLD_PISTOL;
      // the pistol comes up out of the thigh holster in an arc, then settles on the line
      const ease = gun * gun * (3 - 2 * gun);
      tmp.copy(a); _t.set(0, 1, 0); _x.crossVectors(_t, tmp).normalize(); _t.crossVectors(tmp, _x);
      tmp.applyAxisAngle(_x, -(kick.p || 0) + (1 - ease) * 1.15); _t.applyAxisAngle(_x, -(kick.p || 0) + (1 - ease) * 1.15); _t.applyAxisAngle(tmp, (kick.r || 0) + hold.cant);
      frameQ(tmp, _t, _q2); _q2.multiply(_q.copy(r.gunMount.quaternion).invert()); // hand delta that puts the barrel on the line
      // the arm is stretched out in one line from shoulder to target; a shot
      // drives it back through the elbow and lifts it from the shoulder
      off.copy(a).applyAxisAngle(_x, -(kick.p || 0) * 0.45).multiplyScalar(A.L1 + A.L2 - 0.005 - Math.max(0, kick.z || 0) * 1.5).add(sh);
      off.lerp(foot.set(-0.3, 0.86, -0.12), (1 - ease) * 0.9);
      wr.lerp(off, ease); qh.slerp(_q2, Math.min(1, ease * 1.6)); pole.lerp(foot.set(-0.7, -0.75, -0.15), ease);
    }
    limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A, sh, wr, pole, _k, _e);
    const H = B[`hand_${sd}`]; H.position.copy(_e); H.quaternion.copy(qh); shareTwist(B[`lowerarm_${sd}`].quaternion, qh, tmp.subVectors(_e, _k).normalize(), 0.55);
  }
  r.fly?.place(r);
}
const ZERO = { z: 0, p: 0, r: 0 }, HOLD_PISTOL = { reach: 0.5, drop: -0.02, in: 0.05, cant: 0 };

// ---- crash: the same joints as loose masses ---------------------------------------
const RN = ['pelvis', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
const RL = [['pelvis', 'neck_01'], ['neck_01', 'head'], ['pelvis', 'thigh_l'], ['pelvis', 'thigh_r'], ['thigh_l', 'thigh_r'], ['neck_01', 'upperarm_l'], ['neck_01', 'upperarm_r'], ['upperarm_l', 'upperarm_r'], ['upperarm_l', 'thigh_l'], ['upperarm_r', 'thigh_r'], ['upperarm_l', 'thigh_r'], ['upperarm_r', 'thigh_l'], ['neck_01', 'thigh_l'], ['neck_01', 'thigh_r'],
  ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']];
const RAD = { pelvis: 0.13, neck_01: 0.12, head: 0.15, upperarm_l: 0.09, upperarm_r: 0.09, thigh_l: 0.1, thigh_r: 0.1 };
const LIMITS = [['head', 'upperarm_l', 0.2], ['head', 'upperarm_r', 0.2], ['head', 'pelvis', 0.5], ['hand_l', 'upperarm_l', 0.2], ['hand_r', 'upperarm_r', 0.2], ['foot_l', 'thigh_l', 0.3], ['foot_r', 'thigh_r', 0.3], ['calf_l', 'upperarm_l', 0.24], ['calf_r', 'upperarm_r', 0.24], ['calf_l', 'calf_r', 0.13], ['foot_l', 'foot_r', 0.15]];
export class Ragdoll {
  // rider.group must already be in world space; velocities in m/s, spin in rad/s
  constructor(r, vel, spin) {
    this.r = r; r.group.updateMatrixWorld(true); this.p = {}; this.o = {}; this.rest = false; this.hit = 0;
    const c = r.bones.pelvis.getWorldPosition(V()), dt = 1 / 120;
    for (const n of RN) { const p = r.bones[n].getWorldPosition(V()), v = p.clone().sub(c).cross(spin).negate().add(vel); this.p[n] = p; this.o[n] = p.clone().addScaledVector(v, -dt); }
    this.links = RL.map(([a, b]) => [a, b, r.J[a].distanceTo(r.J[b])]); // bones keep their length, spine included
    r.group.position.set(0, 0, 0); r.group.quaternion.identity(); r.group.scale.set(1, 1, 1); this.acc = 0; this.front = V(0, 0, 1);
  }

  step(dt, ground) { this.acc = Math.min(this.acc + dt, 0.06); while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.tick(1 / 120, ground); } this.r.fly?.step(this.r, dt, 5); this.pose(); }

  tick(h, ground) {
    const P = this.p, O = this.o;
    for (const n of RN) {
      const p = P[n], o = O[n], R = RAD[n] || 0.055; _t.subVectors(p, o).multiplyScalar(0.9992); o.copy(p); p.add(_t); p.y -= 9.81 * h * h;
      const g = ground(p.x, p.z) + R;
      if (p.y < g) { const vy = p.y - o.y; this.hit = Math.max(this.hit, -vy / h); p.y = g; o.y = p.y + vy * 0.22; const f = n === 'head' ? 0.95 : 0.962; o.x = p.x - (p.x - o.x) * f; o.z = p.z - (p.z - o.z) * f; } // leather on tarmac
    }
    for (let k = 0; k < 6; k++) {
      for (const [a, b, L] of this.links) { _d.subVectors(P[b], P[a]); const l = _d.length() || 1e-6, c = ((l - L) / l) * 0.5; P[a].addScaledVector(_d, c); P[b].addScaledVector(_d, -c); }
      for (const [a, b, L] of LIMITS) { _d.subVectors(P[b], P[a]); const l = _d.length() || 1e-6; if (l < L) { const c = ((l - L) / l) * 0.4; P[a].addScaledVector(_d, c); P[b].addScaledVector(_d, -c); } }
    }
  }

  pose() { // joints -> bones
    const P = this.p, B = this.r.bones, J = this.r.J;
    const body = (up, down, L, R, bu, bl, q) => { _t.subVectors(up, down); _c.subVectors(L, R); frameQ(_t, _c, q); return q.multiply(frameQ(bu, bl, _q2).invert()); };
    const mid = _k.addVectors(P.thigh_l, P.thigh_r).multiplyScalar(0.5).clone(), m0 = V().addVectors(J.thigh_l, J.thigh_r).multiplyScalar(0.5), X = V(1, 0, 0);
    body(P.neck_01, mid, P.thigh_l, P.thigh_r, V().subVectors(J.neck_01, m0), X, qP); body(P.neck_01, mid, P.upperarm_l, P.upperarm_r, V().subVectors(J.neck_01, m0), X, qC);
    B.pelvis.quaternion.copy(qP); B.pelvis.position.subVectors(J.pelvis, m0).applyQuaternion(qP).add(mid);
    let prev = 'pelvis'; for (const [b, k] of [['spine_01', 0.3], ['spine_02', 0.6], ['spine_03', 1], ['neck_01', 1]]) { B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position); B[b].quaternion.slerpQuaternions(qP, qC, k); prev = b; }
    _t.subVectors(P.head, P.neck_01); body(P.head, P.neck_01, P.upperarm_l, P.upperarm_r, V().subVectors(J.head, J.neck_01), X, qh); B.head.quaternion.slerpQuaternions(qC, qh, 0.5); B.head.position.subVectors(J.head, J.neck_01).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position);
    this.front.set(0, 0, 1).applyQuaternion(qC);
    for (const [sd, s] of [['l', 1], ['r', -1]]) {
      const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC); void s;
      for (const [u, l, e, b, sg] of [['upperarm', 'lowerarm', 'hand', 'a', -1], ['thigh', 'calf', 'foot', 'g', 1]]) {
        const A = P[`${u}_${sd}`], K = P[`${l}_${sd}`], E = P[`${e}_${sd}`]; _d.subVectors(E, A).normalize(); _b.subVectors(K, A); _b.addScaledVector(_d, -_b.dot(_d)); pole.copy(this.front).multiplyScalar(sg).addScaledVector(_d, -sg * this.front.dot(_d)).normalize(); if (_b.length() < 0.05 || _b.dot(pole) < -0.02) _b.copy(pole); // knees and elbows fold the right way
        limb(this.r, `${u}_${sd}`, `${l}_${sd}`, this.r.bind[b + sd], A.clone(), E.clone(), _b.clone(), _k, _e); const H = B[`${e}_${sd}`]; H.position.copy(_e); H.quaternion.copy(B[`${l}_${sd}`].quaternion);
      }
    }
    this.r.fly?.place(this.r);
  }
}

// for people on foot (townsfolk.js)
export { limb, suitMat, Kit as SkinKit, M4 };
export const riderModel = () => D;
