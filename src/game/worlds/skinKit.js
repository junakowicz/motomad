import * as THREE from 'three';
import { Kit, S, COL, hex } from '../kit.js';
import { lam, grunge, shared } from '../materials.js';
import { fbm, vnoise } from '../terrain.js';
import { mulberry } from '../districts.js';
import { TAU, mix, mul, mixc, R } from './bitoKit.js';
import { ready } from './dripKit.js';

// ---------------------------------------------------------------------------
// What the skin is made of. 'crust' is the skin itself: bottles, sheets, nets,
// crates and rope, pressed flat by sixty years of sea and bleached. Everything
// that broke off it, was dragged up on it or floats beside it is made here;
// skinLay.js puts it in its place.
//   crust   uv in metres / TILE; the broken edge of a plate is the same picture
//           pulled out sideways, which is what a laminate looks like
//   swell   things afloat ride the same waves as the hem of the skin (skinLay.js)
// ---------------------------------------------------------------------------
export const TILE = 4, Q = Math.PI / 2;
export const RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.steel }, WOOD = { col: hex(0x8a7c66), surf: S.wood }, ROPE = hex(0x7d8f82);
export const pick = (r, l) => l[Math.floor(r() * l.length)];
// plastic that has been out in the sun: never a clean colour
export const FADE = [0xc9c8bd, 0xa3b2b2, 0x8fa295, 0xc7b79a, 0x74807f, 0xb9917c, 0x8d9cab, 0xd2cbb6, 0xb0a27c].map(hex);
export const DARK = [hex(0x23282a), hex(0x2f3a42), hex(0x3a423c)];
const PL = [0.52, 0, 0, 0]; // plastic: no metal in it, no rust

function crustPaint(g, W) {
  const r = mulberry(41), T = ['#cdd0c8', '#a4b4b6', '#8c9f92', '#d3cab4', '#6d787a', '#bd9480', '#8b9cab', '#b8ab88', '#dcd9cf', '#444c4e'], c = () => T[Math.floor(r() * T.length)], px = W / TILE; // pixels to a metre
  g.fillStyle = '#a79f8d'; g.fillRect(0, 0, W, W); g.lineJoin = g.lineCap = 'round';
  const all = (x, y, rad, f) => { for (const ox of [0, W, -W]) for (const oy of [0, W, -W]) if (x + ox > -rad && x + ox < W + rad && y + oy > -rad && y + oy < W + rad) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } }, shade = (k) => { g.shadowColor = `rgba(20,18,14,${k})`; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 3; };
  const film = (n, lo, hi, al) => { for (let i = 0; i < n; i++) { const R0 = R(r, lo, hi) * px, k = 5 + Math.floor(r() * 4), P = Array.from({ length: k }, (_, j) => { const a = j / k * TAU, q = R0 * (0.55 + 0.5 * r()); return [Math.cos(a) * q, Math.sin(a) * q * 0.75]; }), rot = r() * 6.3, col = c(), F = Array.from({ length: 7 }, () => [R(r, -0.7, 0.7) * R0, R(r, -0.5, 0.5) * R0, R(r, -0.7, 0.7) * R0, R(r, -0.5, 0.5) * R0]); all(r() * W, r() * W, R0, () => { g.rotate(rot); g.globalAlpha = al; shade(0.5); g.fillStyle = col; g.beginPath(); P.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.clip(); g.lineWidth = 2.4; for (const [a, b, d, e] of F) { g.strokeStyle = 'rgba(255,255,250,.30)'; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + d) / 2 + 9, (b + e) / 2 - 9, d, e); g.stroke(); g.strokeStyle = 'rgba(20,22,20,.28)'; g.beginPath(); g.moveTo(a, b + 3); g.quadraticCurveTo((a + d) / 2 + 9, (b + e) / 2 - 5, d, e + 3); g.stroke(); } }); } };
  const net = (n) => { for (let i = 0; i < n; i++) { const R0 = R(r, 0.25, 0.7) * px, col = pick(r, ['rgba(70,112,104,.75)', 'rgba(150,96,62,.6)', 'rgba(64,72,70,.8)', 'rgba(170,170,150,.7)']), rot = r() * 3, st = R(r, 9, 15); all(r() * W, r() * W, R0, () => { g.rotate(rot); g.beginPath(); g.ellipse(0, 0, R0, R0 * 0.6, 0, 0, 7); g.clip(); g.strokeStyle = col; g.lineWidth = 1.7; g.beginPath(); for (let u = -R0; u < R0; u += st) { g.moveTo(u, -R0); g.bezierCurveTo(u + 9, -R0 / 3, u - 9, R0 / 3, u + 5, R0); g.moveTo(-R0, u); g.bezierCurveTo(-R0 / 3, u - 9, R0 / 3, u + 9, R0, u + 3); } g.stroke(); }); } };
  const rope = (n) => { for (let i = 0; i < n; i++) { const l = R(r, 0.3, 1.1) * px, col = pick(r, ['#5f8279', '#9a6a48', '#cfc8b4', '#4b5a66']), rot = r() * 6.3, w = R(r, 3, 6), a = R(r, -0.5, 0.5) * l, b = R(r, -0.5, 0.5) * l; all(r() * W, r() * W, l, () => { g.rotate(rot); shade(0.6); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-l / 2, 0); g.bezierCurveTo(-l / 6, a, l / 6, b, l / 2, 0); g.stroke(); g.shadowColor = 'transparent'; g.setLineDash([3, 4]); g.strokeStyle = 'rgba(20,20,16,.35)'; g.lineWidth = w * 0.7; g.stroke(); }); } };
  const bits = (n) => { for (let i = 0; i < n; i++) { const q = r(), col = c(), rot = r() * 6.3, l = R(r, 0.09, 0.2) * px, w = l * R(r, 0.3, 0.42); all(r() * W, r() * W, l * 1.2, () => { g.rotate(rot); shade(0.75); g.fillStyle = col;
    if (q < 0.42) { g.beginPath(); g.moveTo(-l * 0.5, -w / 2); g.lineTo(l * 0.16, -w / 2); g.quadraticCurveTo(l * 0.36, -w / 2, l * 0.40, -w * 0.16); g.lineTo(l * 0.52, -w * 0.16); g.lineTo(l * 0.52, w * 0.16); g.lineTo(l * 0.40, w * 0.16); g.quadraticCurveTo(l * 0.36, w / 2, l * 0.16, w / 2); g.lineTo(-l * 0.5, w / 2); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-l * 0.46, -w * 0.32, l * 0.6, w * 0.14); g.strokeStyle = 'rgba(20,24,24,.30)'; g.lineWidth = 1.4; for (const x of [-0.3, -0.12, 0.06]) { g.beginPath(); g.moveTo(l * x, -w / 2); g.lineTo(l * x + 3, w / 2); g.stroke(); } if (l > 30) { g.fillStyle = '#7a3b2e'; g.fillRect(l * 0.5, -w * 0.18, l * 0.07, w * 0.36); } }
    else if (q < 0.62) { g.beginPath(); g.arc(0, 0, l * 0.13, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(20,20,20,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, l * 0.08, 0, 7); g.stroke(); }
    else if (q < 0.78) { g.fillRect(-l * 0.4, -w * 0.12, l * 0.8, w * 0.24); } else if (q < 0.9) { g.beginPath(); g.moveTo(-l * 0.4, -w * 0.3); g.lineTo(l * 0.3, -w * 0.5); g.lineTo(l * 0.4, w * 0.3); g.lineTo(-l * 0.1, w * 0.5); g.fill(); }
    else { g.shadowColor = 'transparent'; g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(-l * 0.8, -l * 0.5, l * 1.6, l); for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(-l * 0.8 + k * l * 0.32, -l * 0.5); g.lineTo(-l * 0.8 + k * l * 0.32, l * 0.5); g.stroke(); } } }); } };
  const sand = (n, al) => { g.shadowColor = 'transparent'; for (let i = 0; i < n; i++) { const q = R(r, 8, 46), x = r() * W, y = r() * W, a = al * R(r, 0.4, 1), rot = r() * 3; all(x, y, q * 2, () => { g.rotate(rot); const f = g.createRadialGradient(0, 0, 0, 0, 0, q); f.addColorStop(0, `rgba(190,180,156,${a})`); f.addColorStop(1, 'rgba(190,180,156,0)'); g.scale(1.7, 1); g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2); }); } };
  film(80, 0.35, 1.1, 0.95); net(16); bits(500); film(46, 0.2, 0.6, 0.8); rope(34); bits(760); net(12); film(14, 0.2, 0.5, 0.7); bits(420); rope(22); sand(260, 0.6);
}
// the extra materials of this road; once per Kit
export function stuff(K, disposables) {
  ready(K); if (K.mats.crust) return K; const c = document.createElement('canvas'); c.width = c.height = 1024; crustPaint(c.getContext('2d'), 1024);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; disposables.push(t);
  K.mats.crust = lam({ map: t, color: new THREE.Color(1.75, 1.72, 1.66), bumpMap: t, bumpScale: 1.4, vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }, { amt: 0.55, rust: 0, dust: 0.5, bump: 0.01 }); K.tile.crust = TILE; return K;
}
// same waves for everything that floats: metres up at a place of the sea
export const SWELL = 'float swell(vec2 p){ return sin(p.x*.11+p.y*.07+uTime*.95)*.15+sin(p.y*.16-p.x*.05+uTime*.70)*.16+sin(p.x*.31+p.y*.27-uTime*1.6)*.045; }';
export function afloat(m, { attr = null } = {}) { // attr: name of the float attribute that says how loose a corner is; none: all of it
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (sh) => { was?.call(m, sh); sh.uniforms.uTime = shared.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; ${attr ? `attribute float ${attr};` : ''} ${SWELL}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 at=vec2(0.0);
      #ifdef USE_INSTANCING
        at=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz; float sc=length(instanceMatrix[1].xyz); float w0=swell(at), wx=swell(at+vec2(2.,0.))-w0, wz=swell(at+vec2(0.,2.))-w0; transformed.y+=(w0+(instanceMatrix*vec4(position,0.)).x*wx*.5+(instanceMatrix*vec4(position,0.)).z*wz*.5)/max(sc,.01);
      #else
        at=(modelMatrix*vec4(position,1.)).xz; float w0=swell(at)*${attr || '1.0'}; transformed.y+=w0; objectNormal=normalize(objectNormal+vec3(swell(at-vec2(.8,0.))-swell(at+vec2(.8,0.)),0.,swell(at-vec2(0.,.8))-swell(at+vec2(0.,.8)))*.6*${attr || '1.0'}); transformedNormal=normalMatrix*objectNormal; vNormal=normalize(transformedNormal);
      #endif
      }`); }; m.customProgramCacheKey = () => `${key}|afloat|${attr}`; return m;
}
// one geometry out of a drawing, to be planted many times
export function bake(K0, fn, mat = 'kit', seed = 5) {
  const K = Object.assign(Object.create(Kit.prototype), { chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0, tile: K0.tile, mats: K0.mats }); fn(K, mulberry(seed)); const b = K.chunks.get(`0|${mat}`), g = new THREE.BufferGeometry();
  for (const [n, k, s] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['aSurf', 'surf', 4]]) if (b[k]) g.setAttribute(n, new THREE.BufferAttribute(b[k].done(), s)); return g;
}
// cloth on a pole: it hangs on x 0 and streams out along +x
export function ragMat() { const m = junkMat(), was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (sh) => { was.call(m, sh); sh.uniforms.uTime = shared.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float f=max(position.x,0.0), o=0.0; 
      #ifdef USE_INSTANCING
        o=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;
      #endif
        float g=.75+.25*sin(uTime*.6+o*.05), a=position.x*2.6-uTime*8.*g+o+position.y*.8; transformed.z+=(sin(a)*.17+sin(a*2.3+1.)*.06)*f; transformed.y-=f*f*(.05+.10*(1.-g)); objectNormal=normalize(objectNormal+vec3(-cos(a)*.45*min(f,1.),0.,0.)); transformedNormal=normalMatrix*objectNormal; vNormal=normalize(transformedNormal); }`); }; m.customProgramCacheKey = () => `${key}|rag`; return m; }
export const junkMat = () => grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, amt: 0.7, dust: 0.35, bump: 0.01, local: 'bind' });

// ---- the skin, broken ----------------------------------------------------------------
// a plate of it: w x d and h thick, its top at y 0, two layers coming apart at the edge
export function slab(K, r, { w = 3, d = 2, h = 0.4, n = 9, tone = 1, col = mixc([1, 1, 1], pick(r, FADE), 0.35) } = {}) {
  const u0 = r() * 3, v0 = r() * 3, O = Array.from({ length: n }, (_, i) => { const a = (i + R(r, -0.32, 0.32)) / n * TAU, q = R(r, 0.8, 1.08), c = Math.cos(a), s = Math.sin(a), k = q / Math.pow(Math.pow(Math.abs(c), 3) + Math.pow(Math.abs(s), 3), 1 / 3); return [c * k * w / 2, R(r, -0.05, 0.03), s * k * d / 2]; }), top = mul(col, tone), low = mul(col, tone * 0.72);
  const uv = (p) => [u0 + p[0] / TILE, v0 + p[2] / TILE], M = O.map((p) => [p[0] * 1.04 + R(r, -0.08, 0.08), -h * R(r, 0.4, 0.6), p[2] * 1.04 + R(r, -0.08, 0.08)]), M2 = M.map((p) => [p[0] * 0.93, p[1] - 0.02, p[2] * 0.93]), B = M.map((p) => [p[0] * R(r, 0.9, 1.0), -h, p[2] * R(r, 0.9, 1.0)]), c0 = [0, R(r, -0.02, 0.07), 0]; let L = 0; const b = K.buf('crust');
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(O[j][0] - O[i][0], O[j][2] - O[i][2]), side = (A, C, k, t) => K.quad('crust', C[i], C[j], A[j], A[i], k, null, [[L * 0.05 + u0, v0 + t + 0.42], [(L + l) * 0.05 + u0, v0 + t + 0.42], [(L + l) * 0.05 + u0, v0 + t], [L * 0.05 + u0, v0 + t]], 0.75, 1);
    K.tri(b, c0, O[j], O[i], top, null, uv(c0), uv(O[j]), uv(O[i])); side(O, M, top, 0); side(M2, B, low, 0.5); L += l; }
}
// where two rafts met: plates pushed up on one another, len along x, its face to +z
export function ridge(K, r, { len = 4.6, h = 1.2 } = {}) {
  for (let x = -len / 2; x < len / 2; x += R(r, 0.9, 1.5)) { const k = h * R(r, 0.45, 1), w = R(r, 1.3, 2.7), d = R(r, 1.2, 2.1), up = r() < 0.72 ? R(r, 0.45, 1.05) : R(r, 0.05, 0.25), sg = r() < 0.75 ? 1 : -1; K.at(x + R(r, -0.2, 0.2), k * (up > 0.4 ? 0.62 : 0.32), R(r, -0.45, 0.25), R(r, -0.45, 0.45), () => slab(K, r, { w, d, h: R(r, 0.22, 0.42), n: 7, tone: R(r, 0.85, 1.1) }), sg * up, R(r, -0.2, 0.2)); }
}
// a heap of trawl, sagging under its own weight; len along x
export function heap(K, r, { w = 3.4, d = 2, h = 1.1, col = pick(r, [hex(0x5d7a70), hex(0x8a6a52), hex(0x6a7274), hex(0x9a9478)]) } = {}) {
  const N = 11, M = 5, sd = r() * 50; const P = (i, j) => { const a = i / N * TAU, q = 1 - j / M, k = 1 + 0.35 * (fbm(Math.cos(a) * 1.3 + sd, Math.sin(a) * 1.3, 2) - 0.45), y = h * Math.pow(1 - q * q, 0.75) * (0.75 + 0.6 * vnoise(Math.cos(a) * q * 2.2 + sd, Math.sin(a) * q * 2.2)) - (j ? 0 : 0.25); return [Math.cos(a) * q * k * w / 2, y, Math.sin(a) * q * k * d / 2]; };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1), c = mul(col, 1.15 + 0.5 * vnoise(i * 0.9 + sd, j * 1.3)), u = (p) => [p[0] / 1.6 + sd, (p[2] + p[1]) / 1.6]; K.quad('crust', B, A, D, C, c, null, [u(B), u(A), u(D), u(C)], 0.85, 1); }
}
// ---- things ---------------------------------------------------------------------------
export function ball(K, r, rad, col = pick(r, FADE), o = {}) { const P = []; for (let i = 0; i <= 5; i++) { const a = -Q + i / 5 * Math.PI; P.push([Math.max(0.01, Math.cos(a) * rad), Math.sin(a) * rad]); } K.lathe('kit', P, 9, { col, surf: PL, ...o }); }
export const FLOATS = [hex(0xa85a36), hex(0xc0a45a), hex(0xc4c0b2), hex(0x3c4244), hex(0x8e4438), hex(0x5c7a82)];
export function fishbox(K, r, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, col = pick(r, FADE) } = {}) { K.at(x, y, z, ry, () => { const o = { col, surf: PL, ao: 0.8 }; K.box('kit', 0.8, 0.05, 0.48, o); for (const s of [-1, 1]) { K.box('kit', 0.8, 0.27, 0.035, { z: s * 0.235, ...o, rx: s * -0.06 }); K.box('kit', 0.035, 0.27, 0.48, { x: s * 0.39, ...o, rz: s * 0.06 }); } K.box('kit', 0.88, 0.035, 0.05, { y: 0.26, z: 0.27, ...o }); K.box('kit', 0.88, 0.035, 0.05, { y: 0.26, z: -0.27, ...o }); }, rx, rz); }
export function pallet(K, r, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, col = pick(r, [hex(0x3f6076), hex(0x7a7468), hex(0x2b2f30)]) } = {}) { K.at(x, y, z, ry, () => { const o = { col, surf: PL, caps: true }; for (const u of [-0.5, 0, 0.5]) K.box('kit', 1.2, 0.09, 0.1, { z: u * 0.9, ...o }); for (let i = 0; i < 6; i++) K.box('kit', 0.14, 0.03, 1.0, { x: -0.53 + i * 0.212, y: 0.1, ...o }); }, rx, rz); }
export function drum(K, r, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, col = pick(r, [hex(0x3d6478), hex(0x9a9684), hex(0x32383a), hex(0x8a5c3a)]) } = {}) { K.at(x, y, z, ry, () => { K.lathe('kit', [[0.24, 0], [0.29, 0.04], [0.29, 0.28], [0.305, 0.3], [0.29, 0.32], [0.29, 0.58], [0.305, 0.6], [0.29, 0.62], [0.29, 0.86], [0.24, 0.9]], 11, { col, surf: PL }); K.cyl('kit', 0.045, 0.045, 0.03, 6, { x: 0.14, y: 0.9, col: COL.dark }); }, rx, rz); }
export function tyre(K, r, rad = 0.34, w = 0.2, { seg = 14, ...o } = {}) { K.lathe('kit', seg > 11 ? [[rad * 0.58, w * 0.1], [rad * 0.72, 0], [rad * 0.95, w * 0.08], [rad, w * 0.3], [rad, w * 0.7], [rad * 0.95, w * 0.92], [rad * 0.72, w], [rad * 0.58, w * 0.9]] : [[rad * 0.58, w * 0.2], [rad * 0.74, 0], [rad, w * 0.18], [rad, w * 0.82], [rad * 0.74, w], [rad * 0.58, w * 0.8]], seg, { col: [0.036, 0.035, 0.034], surf: S.rubber, inner: false, cap: false, ...o }); }
export function coil(K, r, { rad = 0.5, n = 4, t = 0.05, col = pick(r, [ROPE, hex(0x9a7a52), hex(0xb4ac96)]) } = {}) { for (let k = 0; k < n; k++) { const q = rad * R(r, 0.8, 1.05), dx = R(r, -0.06, 0.06), dz = R(r, -0.06, 0.06); let p = null; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, c = [Math.cos(a) * q + dx, 0.05 + k * t * 1.7 + 0.03 * Math.sin(a * 3 + k), Math.sin(a) * q + dz]; if (p) K.beam(p, c, t * 2, { round: 4, col, surf: S.cloth }); p = c; } } }
// a line of rope with floats on it, sagging from post to post. pts: tops of the posts
export function floatline(K, r, A, B, { sag = 0.35, n = 5 } = {}) { K.cable(A, B, sag, 0.03, 8, ROPE); for (let i = 1; i < n; i++) { const t = (i + R(r, -0.2, 0.2)) / n; K.at(mix(A[0], B[0], t), mix(A[1], B[1], t) - Math.sin(t * Math.PI) * sag - 0.05, mix(A[2], B[2], t), 0, () => ball(K, r, R(r, 0.1, 0.17), pick(r, FLOATS))); } }
// black pipe as wide as a man is thick, the kind fish farms float on; pts in the present frame
export function float2(K, pts, { rad = 0.24, gap = 0.62, col = DARK[0], rail = true, seg = 8 } = {}) { let p = null; for (const q of pts) { if (p) { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * gap / 2, nz = dx / l * gap / 2; for (const s of [-1, 1]) K.beam([p[0] + nx * s, p[1], p[2] + nz * s], [q[0] + nx * s, q[1], q[2] + nz * s], rad * 2, { round: seg, col, surf: PL }); if (rail) { K.box('kit', gap + rad * 2 + 0.1, 0.12, 0.26, { x: p[0], y: p[1] + rad - 0.02, z: p[2], ry: Math.atan2(dx, dz), col: mul(col, 1.5), surf: PL }); K.beam([p[0], p[1] + rad, p[2]], [p[0], p[1] + rad + 0.95, p[2]], 0.09, { round: 5, col, surf: PL }); K.beam([p[0], p[1] + rad + 0.92, p[2]], [q[0], q[1] + rad + 0.92, q[2]], 0.09, { round: 5, col, surf: PL }); } } p = q; } }
