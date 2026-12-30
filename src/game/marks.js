import * as THREE from 'three';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// What a hit leaves on a smooth body: a picture laid on the clothes, skin or plate
// it landed on. A piece of the surface round the hit is copied and hangs on the same
// joints, so it bends and leans with them. All of one rider's marks are one draw call.
// Nothing here ever moves, fades or closes: a mark is final the moment it is there.
//   strike(r, rec)   one mark, as scars.js writes them down -> { at, dir } or null
//   wipe(r)          all of them off
//   ready(r)         make the first one cost no more than the next, while loading
//   r.marks          { list, geometry, mesh }, only once there is something
// The same list drawn on a body of cubes: wounds.js. The far copy of a rider: lod.js
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mixn = (a, b, t) => a + (b - a) * t, sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- the pictures: 7 kinds and a second bullet hole; through or held; with blood or without
let T = 256; const COLS = 8, ROWS = 4; // T: points across one picture
let noise = null; // a tile of it, asked instead of worked out: there are two million points to paint
function lattice(n, seed) { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(i + 1, seed); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = X % n, b = (X + 1) % n, c = (Y % n) * n, d = ((Y + 1) % n) * n; return mixn(mixn(g[c + a], g[c + b], u), mixn(g[d + a], g[d + b], u), v); }; }
function makeNoise() { const f = (k, seed) => { const o = new Float32Array(T * T), L = [1, 2, 4].map((m) => lattice(k * m, seed + m)); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) o[y * T + x] = L[0]((x * k) / T, (y * k) / T) * 0.55 + L[1]((x * k * 2) / T, (y * k * 2) / T) * 0.29 + L[2]((x * k * 4) / T, (y * k * 4) / T) * 0.16; return o; }; return [f(5, 3), f(14, 11), f(44, 23)]; }
const N = (l, x, y) => noise[l][(((y * T) | 0) & (T - 1)) * T + (((x * T) | 0) & (T - 1))]; // x, y from 0 up

const WET = { deep: [30, 4, 4], raw: [104, 17, 13], blood: [70, 6, 4], dried: [44, 8, 5], skin: [142, 58, 44] }, DRY = { deep: [13, 12, 11], raw: [112, 98, 74], blood: [31, 28, 25], dried: [44, 39, 33], skin: [96, 84, 66] };
const SOOT = [17, 15, 14], CLOTH = [58, 48, 38], METAL = [132, 129, 122], RUST = [84, 50, 29], DIRT = [84, 71, 55];
const p = { r: 0, g: 0, b: 0, a: 0, h: 0, k: 0 }; // one point: colour, how much of it, height, roughness
function lay(c, k, rough) { if (k <= 0.003) return; if (k > 1) k = 1; const a = k + p.a * (1 - k), t = k / a; p.r = mixn(p.r, c[0], t); p.g = mixn(p.g, c[1], t); p.b = mixn(p.b, c[2], t); p.k = mixn(p.k, rough, t); p.a = a; }
// drops thrown out of the middle and what ran down from it, in one place for all that bleed
function bleed(B, x, y, d, n, seed, much) {
  const u = x * 0.5 + 0.5, v = y * 0.5 + 0.5; const rag = (n - 0.5) * 1.1 + (N(1, u, v) - 0.5) * 0.7, k = B === DRY ? 0.6 : 1, f = N(2, u * 1.3, v * 1.3); much *= k; lay(B.dried, ss(0.5 * much, 0.4 * much, d + rag) * (0.72 + 0.4 * f), 0.8); lay(B.blood, ss(0.4 * much, 0.2 * much, d + rag) * 0.95, 0.5); lay(B.deep, ss(0.42 * much, 0.1 * much, d + rag) * ss(0.42, 0.66, f) * 0.6, 0.45); if (k < 1) return;
  for (let i = 0; i < 3; i++) { const x0 = (rnd(i, seed) - 0.5) * 0.42 * much, L = 0.35 + 0.5 * rnd(i, seed + 1), w = 0.024 + 0.016 * rnd(i, seed + 2), e = x - x0 - (N(0, v * 0.6 + i * 0.3, i * 0.37) - 0.5) * 0.12; if (y > 0.05 || y < -L - 0.05) continue; const q = -y / L, bead = q > 0.86 ? 1.5 : 1 - 0.4 * q; lay(B.blood, ss(w * bead, w * bead * 0.45, Math.abs(e)) * ss(1.06, 0.98, q) * 0.95, 0.5); }
  for (let i = 0; i < 11; i++) { const a = rnd(i, seed + 5) * 6.283, l = 0.4 + 0.48 * rnd(i, seed + 6), s = 0.012 + 0.024 * rnd(i, seed + 7) ** 2, dx = x - Math.cos(a) * l * much, dy = y - Math.sin(a) * l * much; if (dx * dx + dy * dy > 0.01) continue; const al = (dx * Math.cos(a) + dy * Math.sin(a)) * 0.45, ac = -dx * Math.sin(a) + dy * Math.cos(a); lay(B.blood, ss(s, s * 0.5, Math.hypot(al, ac)) * 0.95, 0.6); }
}
function hole(B, x, y, d, a, fine, r, seed) { // cloth torn open round flesh, and a dark middle
  const e = d + (a - 0.5) * r * 1.1 + (fine - 0.5) * r * 0.4; lay(CLOTH, ss(r * 2.1, r * 1.5, e) * 0.75, 0.95); lay(B.raw, ss(r * 1.6, r * 1.35, e), 0.38); lay(B.deep, ss(r * 0.95, r * 0.6, e), 0.3); p.h += 0.5 * ss(r * 2.2, r * 1.6, e) - 1.7 * ss(r * 1.5, r * 0.5, e); void seed;
}
const crater = (d, a, r) => { const e = d + (a - 0.5) * r * 0.5; lay(SOOT, ss(r * 2.4, r * 0.9, e) * 0.7, 0.85); lay(METAL, ss(r * 1.25, r * 0.95, e), 0.36); lay(SOOT, ss(r * 0.55, r * 0.1, e) * 0.75, 0.6); p.h += 0.55 * ss(r * 1.5, r * 1.1, e) - 1.5 * ss(r * 1.1, r * 0.2, e); };
const GUN = (seed, r) => [
  (B, x, y, d, a, b, c) => { bleed(B, x, y, d, a, seed, 1); hole(B, x, y, d, b, c, r, seed); },
  (B, x, y, d, a, b) => { const th = Math.atan2(y, x), ray = N(2, th * 0.6 + 4, 0.3 + seed * 0.1); lay(METAL, ss(0.74, 0.8, ray) * ss(0.75, 0.25, d) * 0.8, 0.4); crater(d, b, r * 1.35); }];
const KINDS = [
  GUN(3, 0.115),
  [ // fire: raw where the clothes burnt away, char round it
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.75 + (b - 0.5) * 0.25; lay(RUST, ss(0.86, 0.62, e) * 0.5, 0.95); lay(SOOT, ss(0.76, 0.56, e) * 0.97, 0.95); const m = ss(0.5, 0.36, e), cr = ss(0.09, 0.02, Math.abs(b - 0.5)); lay(B.raw, m * 0.97, 0.36); lay(B.skin, m * ss(0.55, 0.7, c) * 0.6, 0.4); lay(SOOT, m * cr * 0.9, 0.9); lay(B.deep, ss(0.2, 0.08, e) * 0.85, 0.3); p.h += c * 0.8 * ss(0.8, 0.5, e) - 0.9 * m - 0.5 * m * cr; },
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.7; lay(SOOT, ss(0.88, 0.4, e) * 0.94, 0.95); lay(RUST, ss(0.7, 0.5, e) * ss(0.5, 0.62, b) * 0.85, 0.9); const f = ss(0.6, 0.45, e) * ss(0.5, 0.54, a * 0.4 + c * 0.6); lay(METAL, f * 0.9, 0.5); p.h += (b * 0.8 - f * 0.7) * ss(0.85, 0.5, e); }],
  [ // shock: burnt along the ways it took
    (B, x, y, d, a, b, c) => { const v1 = Math.abs(a - 0.5), v2 = Math.abs(b - 0.5), l = ss(0.045 * (1.2 - d), 0.008, v1) * ss(0.95, 0.5, d), m = ss(0.05 * (1.1 - d), 0.01, v2) * ss(0.7, 0.3, d); lay(B.raw, Math.max(l, m * 0.8) * 0.4 + ss(0.5, 0.1, d + (a - 0.5) * 0.6) * 0.3, 0.6); lay(SOOT, Math.max(l, m) * 0.93, 0.9); hole(B, x, y, d, b, c, 0.12, 5); lay(SOOT, ss(0.34, 0.2, d + (b - 0.5) * 0.3) * ss(0.1, 0.19, d) * 0.7, 0.9); p.h -= Math.max(l, m) * 0.7; },
    (B, x, y, d, a, b) => { const l = ss(0.05 * (1.2 - d), 0.008, Math.abs(a - 0.5)) * ss(0.95, 0.4, d), m = ss(0.05 * (1.1 - d), 0.01, Math.abs(b - 0.5)) * ss(0.65, 0.3, d); lay(SOOT, Math.max(l, m) * 0.95, 0.8); lay([70, 66, 74], ss(0.55, 0.1, d + (a - 0.5) * 0.5) * 0.55, 0.45); crater(d, b, 0.12); }],
  [ // acid: eaten through in places
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.8; lay([92, 92, 42], ss(0.88, 0.6, e) * 0.62, 0.4); const q = b * 0.7 + c * 0.3 + ss(0.75, 0.1, e) * 0.34, m = ss(0.6, 0.66, q) * ss(0.85, 0.7, e); lay([60, 50, 26], ss(0.52, 0.6, q) * ss(0.88, 0.7, e), 0.5); lay(B.raw, m * 0.95, 0.28); lay(B.deep, ss(0.76, 0.86, q) * m, 0.28); p.h -= 1.5 * m; },
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.8, q = b * 0.7 + c * 0.3 + ss(0.75, 0.1, e) * 0.3; lay([88, 92, 54], ss(0.88, 0.5, e) * 0.68, 0.5); const m = ss(0.56, 0.62, q) * ss(0.85, 0.65, e); lay(METAL, m * 0.85, 0.62); lay(RUST, ss(0.7, 0.8, q) * m * 0.9, 0.9); p.h -= m; }],
  [ // frost: dead white, split
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.7; lay([150, 164, 172], ss(0.92, 0.45, e) * (0.45 + 0.6 * c), 0.55); lay([98, 74, 92], ss(0.5, 0.22, e) * 0.8, 0.45); lay([176, 188, 194], ss(0.6, 0.72, c) * ss(0.85, 0.6, e) * 0.9, 0.4); const k = ss(0.035, 0.008, Math.abs(b - 0.5)) * ss(0.75, 0.5, e); lay(B.raw, k * 0.95, 0.35); lay(B.deep, ss(0.13, 0.05, e) * 0.9, 0.35); p.h += c * 0.5 - k; },
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.7, k = ss(0.03, 0.006, Math.abs(b - 0.5)) * ss(0.8, 0.5, e); lay([158, 172, 180], ss(0.92, 0.35, e) * (0.4 + 0.7 * c), 0.5); lay(SOOT, k * 0.85, 0.7); p.h += c * 0.4 - k; }],
  [ // a blast: splinters, soot
    (B, x, y, d, a, b, c) => { const e = d + (a - 0.5) * 0.8; lay(SOOT, ss(0.95, 0.25, e) * 0.72, 0.95); bleed(B, x, y, d, a, 9, 0.95); for (let i = 0; i < 9; i++) { const t = i * 2.4 + rnd(i, 2), l = i ? 0.2 + 0.5 * rnd(i, 4) : 0.05, r = i ? 0.028 + 0.045 * rnd(i, 6) : 0.13, q = Math.hypot(x - Math.cos(t) * l, y - Math.sin(t) * l); if (q < r * 3.4) hole(B, x, y, q, b, c, r, i); } },
    (B, x, y, d, a, b) => { lay(SOOT, ss(0.98, 0.2, d + (a - 0.5) * 0.8) * 0.88, 0.95); for (let i = 0; i < 10; i++) { const t = i * 2.4 + rnd(i, 2), l = 0.1 + 0.62 * rnd(i, 4), r = 0.03 + 0.06 * rnd(i, 6), q = Math.hypot(x - Math.cos(t) * l, y - Math.sin(t) * l); if (q < r * 2.6) crater(q, b, r); } }],
  [ // the road: rubbed off in one direction
    (B, x, y, d, a) => { const s = N(1, x * 0.12 + 2, y * 1.6 + 3), t = N(2, x * 0.1 + 1, y * 1.1 + 2), e = Math.hypot(x, y * 1.35) + (a - 0.5) * 0.6; lay(DIRT, ss(0.92, 0.6, e) * (0.35 + 0.6 * t), 0.95); lay(B.dried, ss(0.72, 0.5, e) * ss(0.4, 0.52, s) * 0.9, 0.6); lay(B.raw, ss(0.6, 0.42, e) * ss(0.48, 0.58, t) * 0.95, 0.42); lay(B.blood, ss(0.5, 0.3, e) * ss(0.56, 0.64, s) * 0.8, 0.32); p.h -= t * ss(0.8, 0.5, e); },
    (B, x, y, d, a) => { const t = N(2, x * 0.08 + 1, y * 1.2 + 2), e = Math.hypot(x, y * 1.35) + (a - 0.5) * 0.6; lay(DIRT, ss(0.9, 0.6, e) * 0.35, 0.95); lay(METAL, ss(0.85, 0.6, e) * ss(0.5, 0.6, t) * 0.92, 0.38); lay(SOOT, ss(0.8, 0.5, e) * ss(0.42, 0.34, t) * 0.7, 0.8); p.h -= t * ss(0.85, 0.5, e); }],
  GUN(17, 0.15),
];
let art = null;
function atlas() {
  if (art) return art; const w = T * COLS, h = T * ROWS, tex = (srgb) => { const t = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t; };
  return (art = { map: tex(true), nrm: tex(false), done: [false, false] });
}
const half = (dry) => { // one half of the sheet, the first time anybody needs it
  const A = atlas(), o = dry ? 1 : 0; if (A.done[o]) return; A.done[o] = true; noise ||= makeNoise(); const w = T * COLS, C = A.map.image.data, M = A.nrm.image.data, B = dry ? DRY : WET, H = new Float32Array(T * T), K = new Float32Array(T * T);
  for (let kind = 0; kind < COLS; kind++) for (let held = 0; held < 2; held++) {
    const f = KINDS[kind][held], x0 = kind * T, y0 = (o * 2 + held) * T, ox = kind * 0.31 + held * 0.17, oy = kind * 0.53;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const x = ((i + 0.5) / T) * 2 - 1, y = ((j + 0.5) / T) * 2 - 1, d = Math.sqrt(x * x + y * y), u = x * 0.5 + 0.5, v = y * 0.5 + 0.5; p.r = SOOT[0]; p.g = SOOT[1]; p.b = SOOT[2]; p.a = p.h = 0; p.k = 0.9;
      if (d < 1.2) f(B, x, y, d, N(0, u + ox, v + oy), N(1, u + oy, v + ox), N(2, u + ox, v + oy)); const q = ((y0 + j) * w + x0 + i) * 4, m = Math.max(Math.abs(x), Math.abs(y)), g = 0.82 + 0.36 * N(2, u * 1.7 + 0.2, v * 1.7);
      C[q] = Math.min(255, p.r * g); C[q + 1] = Math.min(255, p.g * g); C[q + 2] = Math.min(255, p.b * g); C[q + 3] = 255 * p.a * ss(0.99, 0.9, m); H[j * T + i] = p.h * p.a; K[j * T + i] = p.k;
    }
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const a = H[j * T + Math.max(0, i - 1)] - H[j * T + Math.min(T - 1, i + 1)], b = H[Math.max(0, j - 1) * T + i] - H[Math.min(T - 1, j + 1) * T + i], k = 2.6 * (T / 256), X = a * k, Y = b * k, l = 1 / Math.sqrt(X * X + Y * Y + 1), q = ((y0 + j) * w + x0 + i) * 4; M[q] = 127.5 + 127.5 * X * l; M[q + 1] = 127.5 + 127.5 * Y * l; M[q + 2] = 127.5 + 127.5 * l; M[q + 3] = 255 * K[j * T + i]; }
  }
  A.map.needsUpdate = A.nrm.needsUpdate = true;
};

// ---- how they are drawn. Laid a little nearer to the eye than they are, more so far away, where a rider has fewer corners
let ink = null;
function paper() {
  if (ink) return ink; const A = atlas(), m = (ink = new THREE.MeshStandardMaterial({ map: A.map, normalMap: A.nrm, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1, metalness: 0, transparent: true, depthWrite: false, alphaTest: 0.02 }));
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; // what is written there tells the lens what moves
  m.userData.kept = true; m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSpot; varying vec4 vSpot;').replace('#include <project_vertex>', '#include <project_vertex>\n vSpot=aSpot; { float L=length(mvPosition.xyz); vec4 c=projectionMatrix*vec4(mvPosition.xyz*(1.0-min(0.12,0.004+0.0025*L)/max(L,0.2)),1.0); gl_Position.z=c.z/c.w*gl_Position.w; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSpot;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 e=abs(vSpot.xy-0.5); diffuseColor.a*=step(max(e.x,e.y),0.499)*smoothstep(0.0,1.0,vSpot.w); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(texture2D(normalMap,vNormalMapUv).a,0.2,1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSpot.z*smoothstep(0.08,0.2,dot(diffuseColor.rgb,vec3(0.33)))*0.7;');
  };
  m.customProgramCacheKey = () => 'marks'; return m;
}

// ---- the surface of a rider, as it was before anybody bent it: clothes, kit, plates
const NEXT = { pelvis: ['spine_01', 'thigh_l', 'thigh_r'], spine_01: ['spine_02', 'pelvis'], spine_02: ['spine_01', 'spine_03', 'pelvis'], spine_03: ['spine_02', 'spine_01', 'clavicle_l', 'clavicle_r', 'neck_01'], neck_01: ['spine_03', 'head'], head: ['neck_01'] };
for (const s of ['l', 'r']) Object.assign(NEXT, { [`clavicle_${s}`]: ['spine_03', `upperarm_${s}`], [`upperarm_${s}`]: [`clavicle_${s}`, `lowerarm_${s}`], [`lowerarm_${s}`]: [`upperarm_${s}`, `hand_${s}`], [`hand_${s}`]: [`lowerarm_${s}`], [`thigh_${s}`]: ['pelvis', `calf_${s}`], [`calf_${s}`]: [`thigh_${s}`, `foot_${s}`], [`foot_${s}`]: [`calf_${s}`, `ball_${s}`] });
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _n = new THREE.Matrix3(), _p = V(), _q = V();
function parts(r) {
  const out = [], bones = r.skel.bones, dig = (o, bone, up) => { for (const c of o.children) { if (c === r.gunMount || c.userData.double || c.visible === false) continue; const b = bones.indexOf(c); if (b >= 0) { dig(c, b, null); continue; } c.updateMatrix(); const M = up ? up.clone().multiply(c.matrix) : c.matrix.clone(); if (c.isMesh && !c.isInstancedMesh && !c.material.transparent && c.geometry.attributes.position && c.geometry.attributes.normal) { if (c.isSkinnedMesh) { if (c.skeleton === r.skel) out.push([c === r.suit ? r.lods[0] : c.geometry, -1, null]); } else if (bone >= 0) out.push([c.geometry, bone, M]); } if (c.children.length) dig(c, bone, M); } };
  dig(r.group, -1, null); return out;
}
function skinOf(r) {
  if (r.surface) return (r._skin ||= { key: 'double', ...r.surface() }); // nothing is left of them but a double (lod.js)
  const L = parts(r), key = L.map((q) => q[0].uuid).join(); if (r._skin?.key === key) return r._skin; let n = 0, t = 0; for (const [g] of L) { n += g.attributes.position.count; t += g.index ? g.index.count : g.attributes.position.count; }
  const S = { key, p: new Float32Array(n * 3), n: new Float32Array(n * 3), j: new Uint8Array(n * 4), w: new Uint8Array(n * 4), own: new Uint8Array(n), i: new Uint32Array(t) }; let v0 = 0, i0 = 0;
  for (const [g, bone, M] of L) {
    const P = g.attributes.position, O = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight; if (M) { _m.copy(r.skel.boneInverses[bone]).invert().multiply(M); _n.getNormalMatrix(_m); }
    for (let v = 0; v < P.count; v++) { const a = v0 + v; _p.fromBufferAttribute(P, v); _q.fromBufferAttribute(O, v); if (M) { _p.applyMatrix4(_m); _q.applyMatrix3(_n).normalize(); } _p.toArray(S.p, a * 3); _q.toArray(S.n, a * 3);
      if (M) { S.own[a] = S.j[a * 4] = bone; S.w[a * 4] = 255; } else { let best = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(v, k), b = J.getComponent(v, k); S.j[a * 4 + k] = b; S.w[a * 4 + k] = Math.round(w * 255); if (w > best) { best = w; S.own[a] = b; } } } }
    if (g.index) for (let k = 0; k < g.index.count; k++) S.i[i0++] = v0 + g.index.getX(k); else for (let k = 0; k < P.count; k++) S.i[i0++] = v0 + k; v0 += P.count;
  }
  return (r._skin = S);
}
const near = (r, b) => { const B = r.skel.bones, ok = new Uint8Array(256); ok[b] = 1; for (const n of NEXT[B[b].name] || []) { const i = B.findIndex((q) => q.name === n); if (i >= 0) ok[i] = 1; } return ok; };
// where a line first comes out on that part of the body -> { t, x } or null
function meet(S, ok, A, D, want) {
  const { p: P, i: I, own } = S; let best = 1e9, at = -1; const ax = A.x, ay = A.y, az = A.z, dx = D.x, dy = D.y, dz = D.z;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k]; if (!ok[own[a]]) continue; const i = a * 3, j = I[k + 1] * 3, l = I[k + 2] * 3, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[l] - P[i], vy = P[l + 1] - P[i + 1], vz = P[l + 2] - P[i + 2];
    const hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx, det = ux * hx + uy * hy + uz * hz; if (det < 1e-10) continue; const f = 1 / det, sx = ax - P[i], sy = ay - P[i + 1], sz = az - P[i + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = f * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue; const t = f * (vx * qx + vy * qy + vz * qz); if (t < 0) continue; const c = want === undefined ? t : Math.abs(t - want); if (c < best) { best = c; at = t; }
  }
  return at < 0 ? null : at;
}

// ---- one mark ---------------------------------------------------------------------------
const SIZE = [[0.17, 0.085], [0.15, 0.15], [0.12, 0.1], [0.13, 0.12], [0.13, 0.13], [0.18, 0.17], [0.13, 0.12]]; // metres from the middle to the edge of the picture: through, held
const ATTRS = [['position', 3, Float32Array], ['normal', 3, Float32Array], ['uv', 2, Float32Array], ['aSpot', 4, Float32Array], ['skinIndex', 4, Uint8Array], ['skinWeight', 4, Uint8Array]];
function grow(g, nv, ni) {
  const had = g.attributes.position; if (had && nv <= had.count && ni <= g.index.count) return false; const cv = Math.max(1024, nv, (had?.count || 0) * 2), ci = Math.max(4096, ni, (g.index?.count || 0) * 2);
  if (had) g.dispose(); for (const [k, n, A] of ATTRS) { const a = new A(cv * n), o = g.attributes[k]; if (o) a.set(o.array); g.setAttribute(k, new THREE.BufferAttribute(a, n, k === 'skinWeight')); } const i = new Uint32Array(ci); if (g.index) i.set(g.index.array); g.setIndex(new THREE.BufferAttribute(i, 1)); return true;
}
function bookOf(r) {
  if (r.marks) return r.marks; const g = new THREE.BufferGeometry(); grow(g, 1, 1); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 2);
  const mesh = sheet(g, r.skel); mesh.bind(r.skel, new THREE.Matrix4()); mesh.layers.mask = r.suit.layers.mask; r.group.add(mesh); return (r.marks = { list: [], geometry: g, mesh, nv: 0, ni: 0 });
}
export function sheet(g) { const m = new THREE.SkinnedMesh(g, paper()); m.userData.double = true; m.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 2); m.receiveShadow = true; m.renderOrder = 1; Object.defineProperty(m, 'castShadow', { get: () => false, set() {} }); return m; } // a picture has no shade of its own, whoever asks for one
// where room is short the sheet is a quarter of the size, whoever is hurt from now on
function fits() { const t = lvl.lean ? 128 : 256; if (t === T) return; forget(); art = ink = noise = null; T = t; }
export function ready(r, dry = false) { fits(); half(dry); skinOf(r); bookOf(r); }

const POW = 50;
// rec: see scars.js. fresh: just now, so the line comes from outside. dry: no blood in it
export function strike(r, rec, { fresh = false, dry = false } = {}) {
  const [t, b, x, y, z, dx, dy, dz, s, seed] = rec, bone = r.skel.bones[b], kind = t & 7, held = t >= 8 ? 1 : 0; if (!bone || kind > 6 || !r.J[bone.name]) return null; half(dry); const S = skinOf(r), J = V().setFromMatrixPosition(_b.copy(r.skel.boneInverses[b]).invert()), P = V(x / 200, y / 200, z / 200).add(J), D = V(dx, dy, dz).normalize(), ok = near(r, b), one = new Uint8Array(256); one[b] = 1; if (!D.lengthSq()) return null;
  const back = 0.45, A = P.clone().addScaledVector(D, -back); let h = meet(S, one, A, D, fresh ? undefined : back) ?? meet(S, ok, A, D, fresh ? undefined : back);
  if (h === null) { let best = 0.03, v = -1; for (let i = 0; i < S.own.length; i++) if (ok[S.own[i]]) { const q = (S.p[i * 3] - P.x) ** 2 + (S.p[i * 3 + 1] - P.y) ** 2 + (S.p[i * 3 + 2] - P.z) ** 2; if (q < best) { best = q; v = i; } } if (v < 0) return null; P.fromArray(S.p, v * 3); D.fromArray(S.n, v * 3).negate(); } else P.copy(A).addScaledVector(D, h);
  const C = r.front; if (C && Math.hypot(Math.abs(P.x) - C.p.x, P.y - C.p.y, P.z - C.p.z) < 0.065) { // not there on a woman: a hand higher, on the breastbone side
    const O = V(P.x * 0.55, C.p.y, C.p.z).addScaledVector(C.up, 0.1).addScaledVector(C.n, 0.3), I = C.n.clone().negate(), g = meet(S, ok, O, I); if (g !== null) { P.copy(O).addScaledVector(I, g); D.copy(I); }
  }
  const R = SIZE[kind][held] * (0.62 + 0.38 * (s / POW)) * (0.9 + 0.25 * rnd(seed, 3)), Z = V(), I = S.i; let n = 0; // which way that place faces: the mean of what lies round it
  for (let v = 0; v < S.own.length; v++) { if (!ok[S.own[v]]) continue; const i = v * 3, q = (S.p[i] - P.x) ** 2 + (S.p[i + 1] - P.y) ** 2 + (S.p[i + 2] - P.z) ** 2; if (q > R * R * 0.5 || S.n[i] * D.x + S.n[i + 1] * D.y + S.n[i + 2] * D.z > 0) continue; const w = 1 - q / (R * R); Z.x += S.n[i] * w; Z.y += S.n[i + 1] * w; Z.z += S.n[i + 2] * w; n++; }
  if (n) Z.normalize().addScaledVector(D, -0.35).normalize(); else Z.copy(D).negate();
  const Y = Math.abs(Z.y) > 0.93 ? V(0, 0, -1) : V(0, 1, 0), X = V().crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); const turn = kind === 6 ? (rnd(seed, 1) - 0.5) * 1.2 : held || kind === 2 || kind === 4 ? rnd(seed, 1) * 6.283 : (rnd(seed, 1) - 0.5) * 0.5, c = Math.cos(turn), q = Math.sin(turn), X2 = X.clone().multiplyScalar(c).addScaledVector(Y, q), Y2 = Y.clone().multiplyScalar(c).addScaledVector(X, -q);
  const M = bookOf(r), g = M.geometry, col = kind === 0 && rnd(seed, 2) > 0.5 ? 7 : kind, row = (dry ? 2 : 0) + held, flip = rnd(seed, 4) > 0.5 ? -1 : 1, of = new Map(), tri = [], deep = Math.max(0.045, R * 0.75);
  const at = (v) => { let e = of.get(v); if (e) return e; const i = v * 3, px = S.p[i] - P.x, py = S.p[i + 1] - P.y, pz = S.p[i + 2] - P.z; e = { k: -1, w: 0, u: (flip * (px * X2.x + py * X2.y + pz * X2.z)) / R, v: (px * Y2.x + py * Y2.y + pz * Y2.z) / R, z: px * Z.x + py * Z.y + pz * Z.z, f: S.n[i] * Z.x + S.n[i + 1] * Z.y + S.n[i + 2] * Z.z }; e.w = ok[S.own[v]] ? ss(deep, deep * 0.55, Math.abs(e.z)) * ss(0, 0.3, e.f) : 0; of.set(v, e); return e; }; // it thins out where the body turns away or ends
  for (let k = 0; k < I.length; k += 3) {
    const i = I[k], o = i * 3; if (!ok[S.own[i]] && !ok[S.own[I[k + 1]]] && !ok[S.own[I[k + 2]]]) continue; if (Math.abs(S.p[o] - P.x) > R * 2 + 0.1 || Math.abs(S.p[o + 1] - P.y) > R * 2 + 0.1 || Math.abs(S.p[o + 2] - P.z) > R * 2 + 0.1) continue; const a = at(i), e = at(I[k + 1]), f = at(I[k + 2]);
    if (Math.min(a.u, e.u, f.u) > 1 || Math.max(a.u, e.u, f.u) < -1 || Math.min(a.v, e.v, f.v) > 1 || Math.max(a.v, e.v, f.v) < -1 || a.w + e.w + f.w <= 0) continue; tri.push(i, I[k + 1], I[k + 2]);
  }
  if (!tri.length) return null; let nv = M.nv; for (const v of tri) { const e = of.get(v); if (e.k < 0) e.k = nv++; } const v0 = M.nv, i0 = M.ni, fullNew = grow(g, nv, i0 + tri.length), G = g.attributes;
  for (const [v, e] of of) { if (e.k < 0) continue; const k = e.k; for (let c2 = 0; c2 < 3; c2++) { G.position.array[k * 3 + c2] = S.p[v * 3 + c2]; G.normal.array[k * 3 + c2] = S.n[v * 3 + c2]; } for (let c2 = 0; c2 < 4; c2++) { G.skinIndex.array[k * 4 + c2] = S.j[v * 4 + c2]; G.skinWeight.array[k * 4 + c2] = S.w[v * 4 + c2]; }
    const u = e.u * 0.5 + 0.5, w = e.v * 0.5 + 0.5; G.uv.array[k * 2] = (col + u) / COLS; G.uv.array[k * 2 + 1] = (row + w) / ROWS; G.aSpot.array.set([u, w, held, e.w], k * 4); }
  for (let k = 0; k < tri.length; k++) g.index.array[i0 + k] = of.get(tri[k]).k; M.nv = nv; M.ni = i0 + tri.length; g.setDrawRange(0, M.ni);
  if (!fullNew) { for (const [k, m] of ATTRS) { G[k].addUpdateRange(v0 * m, (nv - v0) * m); G[k].needsUpdate = true; } g.index.addUpdateRange(i0, tri.length); g.index.needsUpdate = true; }
  const i8 = (o) => Math.max(-127, Math.min(127, Math.round(o))), keep = rec.slice(); if (fresh) { P.sub(J); keep[2] = i8(P.x * 200); keep[3] = i8(P.y * 200); keep[4] = i8(P.z * 200); } M.list.push(keep); return { rec: keep, held: !!held };
}
export function wipe(r) { const M = r?.marks; if (!M) return; M.list.length = 0; M.nv = M.ni = 0; M.geometry.setDrawRange(0, 0); }
export function drop(r) { const M = r?.marks; if (!M) return; M.mesh.removeFromParent(); M.geometry.dispose(); r.marks = null; r._skin = null; }
// the renderer is going: whoever draws next sends the pictures up again
export function forget() { ink?.dispose(); if (art) { art.map.dispose(); art.nrm.dispose(); } }
