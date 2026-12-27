import * as THREE from 'three';
import { S, COL, hex, Kit } from '../kit.js';
import { shared, grunge } from '../materials.js';
import { mulberry } from '../districts.js';
import { sheet as pour } from './sporeKit.js';
import { ready, sheet, tube, polyMat, HUE, SHELL, SINEW, BITS, FILM, BONE, FLOW, TAU, clamp, mix, sst, mul, mixc, R } from './bitoKit.js';

// ---------------------------------------------------------------------------
// What LIVE WIRE and BITOMER are built of, on top of the polymer of bitoKit.js:
//   'wire'   squares that carry the traffic: they run, wake, count, or go on
//            floor by floor (what they do is in aSurf, see the list below)
//   'label'  everything painted or printed, out of one picture for the lot
//   far      the same materials for what is seen from kilometres away
//   parts    loft, bundle, cabinet, office plant, the mark of the company
// All of it is drawn in the frame the kit is in: front +z, y up.
// ---------------------------------------------------------------------------
export const Q = Math.PI / 2, pick = (r, a) => a[Math.floor(r() * a.length)];
export const RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.rust }, CONC = { col: COL.concD }, WOOD = { col: COL.wood, surf: S.wood };
export const LAMP = hex(0xffb45e), COOL = hex(0x9fdcd4), PALE = hex(0xffe2b4), WARN = hex(0xff7a3c);

// ---- the squares that work ---------------------------------------------------
// aSurf: what it does, then three numbers. uv counts squares.
//   RUN    squares per second along v (sign: which way), squares between two packets, phase
//   WAKE   as RUN, but only once you have come past; the last number is the size of a square, so v is a place on the road
//   COUNT  counts in twos: ticks per second, squares in a row, start
//   FLOOR  windows: a row goes on when live.up has reached it; how bright (0: as bright as the others)
//   SIGN   on, how bright
//   NEAR   goes on when you are this near (first number) to a place on the road (second)
export const RUN = 0, WAKE = 1, COUNT = 2, FLOOR = 3, SIGN = 4, NEAR = 5;
export const live = { me: { value: 0 }, up: { value: 0 }, dir: { value: 1 } }; // the rider, in metres from Marrow; floors that are lit; which way he rides
export function wireMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: shared.time, uMe: live.me, uUp: live.up, uDir: live.dir });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vW; varying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=aSurf; vC=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uTime,uMe,uUp,uDir; varying vec4 vW; varying vec2 vC; float wLit;
      float wh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float wRun(float y,float sp,float per,float ph){ float k=(uTime*abs(sp)-y*sign(sp))/per+ph, g=fract(k); return exp(-g*per*0.30)*(0.35+0.65*wh(vec2(floor(k),ph*31.0))); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 id=floor(vC), f=fract(vC)-0.5; float fw=max(fwidth(vC.x),fwidth(vC.y)), far=clamp((fw-0.30)*1.8,0.0,1.0), K=floor(vW.x+0.5), n=wh(id+vW.w*13.7), on=0.0;
        vec2 q=max(abs(f)-0.25,0.0); float face=mix(1.0-smoothstep(-fw*0.55-0.008,fw*0.55+0.008,length(q)-0.15),0.5,far);
        if(K<0.5) on=wRun(id.y+floor(n*1.6),vW.y,vW.z,vW.w)+0.05*step(0.86,n);
        else if(K<1.5){ float a=(uMe-id.y*vW.w)*uDir, up=smoothstep(-46.0,-18.0,a-n*22.0); on=up*(0.10+0.16*step(0.62,n)+wRun(id.y+floor(n*1.6),vW.y,vW.z,0.3))*step(0.08,n)+0.012; }
        else if(K<2.5) on=step(0.5,fract(uTime*vW.y*exp2(-mod(id.x+id.y*vW.z,26.0))+vW.w+n*0.02))*0.62;
        else if(K<3.5){ float t0=id.y+n*1.3; on=smoothstep(t0,t0+0.2,uUp)*step(0.34,wh(id*1.7+5.0+vW.w))*(0.45+0.55*wh(id+9.0))*(vW.y>0.0?vW.y:1.0); }
        else if(K<4.5) on=vW.y*(1.0-0.75*step(0.988,fract(n*7.0+uTime*(0.11+0.3*n))));
        else on=smoothstep(vW.y+n*24.0,vW.y*0.72+n*24.0,abs(vW.z-uMe));
        wLit=on*face*(0.86+0.35*(1.0-far)*(1.0-dot(f,f)*4.0)); vec3 res=mix(vec3(0.030,0.031,0.031),vec3(0.20,0.18,0.145),n*n*0.7);
        diffuseColor.rgb=mix(vec3(0.008,0.009,0.010),res*(1.0-0.6*min(on,1.0)),face); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*wLit*2.7;');
  };
  m.customProgramCacheKey = () => 'wire';
  return m;
}

// ---- paint and print: one picture ------------------------------------------------
// book(): room for a text in the picture, once; put(): that text on a wall
const FONT = "900 100px 'Arial Black', Arial, sans-serif";
export class Labels {
  constructor(size = 2048) {
    const c = this.c = document.createElement('canvas'); c.width = c.height = size; this.g = c.getContext('2d'); this.x = this.y = 4; this.row = 0; this.at = new Map(); this.r = mulberry(17);
    const t = this.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.mat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.85, alphaTest: 0.42, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  room(key, w, h, draw, wear) {
    const old = this.at.get(key); if (old) return old; if (this.x + w + 4 > this.c.width) { this.x = 4; this.y += this.row + 6; this.row = 0; } if (this.y + h > this.c.height) { this.full = (this.full || 0) + 1; return null; } // that wall stays bare
    const g = this.g, r = this.r, { x, y } = this; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h / 90 * wear; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.beginPath(); g.ellipse(r() * w, r() * h, 0.4 + r() * r() * 5.4, 0.4 + r() * 2, r() * 0.5 - 0.25, 0, 7); g.fill(); } g.restore();
    const S0 = this.c.width, q = [x / S0, 1 - (y + h) / S0, (x + w) / S0, 1 - y / S0]; this.x += w + 6; this.row = Math.max(this.row, h); this.at.set(key, q); this.tex.needsUpdate = true; return q;
  }
  // a board (bg) or bare paint (no bg); lines: [text, share of the height]
  text(lines, { bg = null, fg = '#241c14', px = 512, ratio = 0.3, wear = 0.5, frame = 0 } = {}) {
    if (typeof lines === 'string') lines = [[lines, 1]]; px = Math.round(px * 0.6); frame *= 0.6; return this.room(JSON.stringify([lines, bg, fg, ratio]), px, Math.max(24, Math.round(px * ratio)), (g, w, h) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (frame) { g.strokeStyle = fg; g.lineWidth = frame; g.strokeRect(frame * 1.4, frame * 1.4, w - frame * 2.8, h - frame * 2.8); } }
      g.fillStyle = fg; const all = lines.reduce((s, l) => s + l[1], 0); let y = 0; for (const [t, k] of lines) { const lh = h * (bg ? 0.86 : 1) * k / all; g.font = FONT.replace('100', String(Math.round(lh * 0.82))); g.fillText(t, w / 2, y + lh * 0.54 + (bg ? h * 0.07 : 0), w * (bg ? 0.88 : 0.98)); y += lh; } }, wear);
  }
  done(list) { list.push(this.tex, this.mat); }
}
// on the wall of the frame the kit is in, middle at x, foot at y
export function put(K, q, w, h, { x = 0, y = 0, z = 0.04, ry = 0, rx = 0, rz = 0, col = [1, 1, 1], two = false } = {}) { if (!q) return; K.at(x, y, z, ry, () => { const [a, b, c, d] = q, u = [[a, b], [c, b], [c, d], [a, d]]; K.quad('label', [-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], col, S.conc, u); if (two) K.quad('label', [w / 2, 0, -0.01], [-w / 2, 0, -0.01], [-w / 2, h, -0.01], [w / 2, h, -0.01], col, S.conc, u); }, rx, rz); }

// ---- seen from kilometres away ----------------------------------------------------
// The eye reaches 800 m on this road, and the head office is seen from three
// kilometres. Whatever wears these is drawn nearer than it is, on the same spot
// of the picture and in the same order, and thins out in the haze slowly.
export function farther(m, haze = 2300, keep = 0.0) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (sh, r) => { old?.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <project_vertex>', '#include <project_vertex>\n { float L=length(mvPosition.xyz), F=projectionMatrix[3][2]/(projectionMatrix[2][2]+1.0), a=F*0.50; vFar=L; if(L>a){ mvPosition.xyz*=(a+F*0.42*(1.0-exp(-(L-a)/1100.0)))/L; gl_Position=projectionMatrix*mvPosition; } }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <fog_fragment>', `gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,(1.0-exp(-pow(vFar/${haze.toFixed(1)},1.3)))*(1.0-${keep.toFixed(2)}));`); };
  m.customProgramCacheKey = () => `far${haze}|${keep}|${key}`; return m;
}
// one thing by itself, not in the ground's heap: {material name: geometry}
export function solo(K0, fn) {
  const K = Object.assign(Object.create(Kit.prototype), { track: K0.track, chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0, tile: K0.tile, mats: K0.mats }), out = {}; K.stretch = () => {}; fn(K);
  for (const b of K.chunks.values()) { const g = out[b.mat] = new THREE.BufferGeometry(); for (const [n, k, s] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['aSurf', 'surf', 4]]) if (b[k]) g.setAttribute(n, new THREE.BufferAttribute(b[k].done(), s)); }
  return out;
}
export const loose = { poly: () => polyMat(), wire: () => wireMat(), kit: () => grunge(new THREE.MeshStandardMaterial({ vertexColors: true }), { attr: true, amt: 0.8, dust: 0.4, bump: 0.02 }) };

// ---- parts: squares ----------------------------------------------------------------
// a panel facing +z, foot at y; cell: size of a square, m
export function pane(K, x, y, z, w, h, mode, { cell = 0.5, col = LAMP, ry = 0, rx = 0, rz = 0, u0 = 0, v0 = 0 } = {}) { const a = Math.max(1, Math.round(w / cell)), b = Math.max(1, Math.round(h / cell)); K.at(x, y, z, ry, () => pour(K, 1, 1, (i, j) => [(i - 0.5) * w, j * h, 0], { col, uv: (i, j) => [u0 + i * a, v0 + j * b], surf: mode, mat: 'wire' }), rx, rz); }
export const pourWire = (K, nu, nv, fn, o) => pour(K, nu, nv, fn, { ...o, mat: 'wire' });
// old resin squares of bitoKit, a few of them lit
export const bits = (K, x, y, z, w, h, { lit = 0.08, col = LAMP, size = 1, ry = 0, rx = 0, uo = 0, wet = 0.2, dirt = 0.4 } = {}) => K.at(x, y, z, ry, () => sheet(K, 1, 1, (i, j) => [(i - 0.5) * w, j * h, 0], { col: mul(col, 0.7), uv: (i, j) => [uo + i * w / size, uo * 0.7 + j * h / size], surf: [BITS, lit, wet, dirt] }), rx);
// letters laid in squares, five by seven
const GLYPH = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', J: '00111000100001000010000101001001100', M: '10001110111010110101100011000110001', Q: '01110100011000110001101011001001101', Z: '11111000010001000100010001000011111', C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01111100001000010011100011000101110', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001010100010000100001000101010001', Y: '10001010100010000100001000010000100', 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', ',': '00000000000000000000001000010001000', '?': '01110100010000100010001000000000100', ':': '00000001000010000000001000010000000', ' ': '0'.repeat(35) };
export function words(K, txt, cell, { col = LAMP, bright = 1, y = 0, z = 0.03, mode = null, back = true, far = false } = {}) {
  const W = (txt.length * 6 - 1) * cell, H = 7 * cell; if (back && far) { const nx = txt.length * 6 + 1, on = (i, j) => { const n = Math.floor((i - 1) / 6), k = (i - 1) % 6; return i > 0 && k < 5 && j > 0 && j < 8 && (GLYPH[txt[n]] || GLYPH[' '])[(7 - j) * 5 + k] === '1'; };
    for (let j = 0; j < 9; j++) for (let i = 0; i < nx; i++) { if (on(i, j)) continue; let k = i; while (k + 1 < nx && k - i < 7 && !on(k + 1, j)) k++; const n0 = k - i + 1; pane(K, -W / 2 + (i - 1 + n0 / 2) * cell, y + (j - 1) * cell, z, n0 * cell, cell, [SIGN, 0.012, 0, 0.3], { cell, col, u0: i, v0: j }); i = k; } } // from kilometres away two layers fight: the dark squares lie round the lit ones, not behind them
  else if (back) pane(K, 0, y - cell, 0, W + cell * 2, H + cell * 2, [SIGN, 0.012, 0, 0.3], { cell, col });
  [...txt].forEach((ch, n) => { const G = GLYPH[ch] || GLYPH[' ']; for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) { if (G[j * 5 + i] !== '1') continue; let k = i; while (k + 1 < 5 && G[j * 5 + k + 1] === '1') k++; const n0 = k - i + 1; pane(K, -W / 2 + (n * 6 + i + n0 / 2) * cell, y + (6 - j) * cell, z, n0 * cell, cell, mode || [SIGN, bright, 0, n * 0.13 + j], { cell, col, u0: n * 6 + i, v0: j }); i = k; } });
  return [W, H];
}

// ---- parts: cast things -------------------------------------------------------------
// rings of rounded corners, one over the other: [{ y, w, d, r, x, z }]
export function ring({ w, d, r = 0.4, x = 0, z = 0, y = 0 }, n = 3) { const P = [], a = w / 2 - r, b = d / 2 - r; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, Q], [-1, -1, Math.PI], [1, -1, 3 * Q]]) for (let i = 0; i <= n; i++) { const t = a0 + Q * i / n; P.push([x + sx * a + Math.cos(t) * r, y, z + sz * b + Math.sin(t) * r]); } return P; }
export function loft(K, rings, { col = HUE.tea, surf = [SHELL, 0, 0, 0.35], n = 3, cap = true, foot = false, inside = false } = {}) {
  const L = rings.map((q) => ring(q, n)), N = L[0].length, U = [0]; for (let i = 0; i < N; i++) { const a = L[0][i], b = L[0][(i + 1) % N]; U.push(U[i] + Math.hypot(b[0] - a[0], b[2] - a[2])); } const cf = typeof col === 'function' ? col : () => col;
  sheet(K, N, L.length - 1, (i, j) => L[j][i % N], { col: (i, j) => cf(j / (L.length - 1), i / N), uv: (i, j) => [U[i], rings[j].y], surf, wrap: true, flip: !inside });
  for (const [on, k, up] of [[cap, L.length - 1, true], [foot, 0, false]]) if (on) { const q = rings[k], C = [q.x || 0, q.y, q.z || 0]; sheet(K, N, 1, (i, j) => (j ? C : L[k][i % N]), { col: cf(k ? 1 : 0, 0), uv: (i, j) => (j ? [C[0], C[2]] : [L[k][i % N][0], L[k][i % N][2]]), surf, flip: up, hard: true }); }
}
export const cast = (K, w, h, d, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, r = 0.18, taper = 1, n = 2, ...o } = {}) => K.at(x, y, z, ry, () => loft(K, [{ y: 0, w, d, r }, { y: h, w: w * taper, d: d * taper, r }], { n, foot: y > 0.3 || rx || rz, ...o }), rx, rz);
// through points, smoothly
export function spline(P) { const n = P.length - 1; return (t) => { const u = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); }; }
export const span = (path, m = 24) => { let l = 0, p = path(0); for (let i = 1; i <= m; i++) { const q = path(i / m); l += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } return l; };
// a bundle of strands round one another along a path; each strand is a tendon or a nerve
export function bundle(K, r, path, rad, { strands = 7, twist = 0.05, m = 14, seg = 6, cols = [HUE.flesh, HUE.muscle, HUE.sinew, HUE.tea], len = span(path), lit = 0.1, light = LAMP, core = true, sd = r() * 9, wet = 0.45, t0 = 0 } = {}) {
  const fr = (t) => { const p = path(t), a = path(Math.max(0, t - 0.01)), b = path(Math.min(1, t + 0.01)), T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...T) || 1, y = T.map((v) => v / l), ref = Math.abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let z = [ref[1] * y[2] - ref[2] * y[1], ref[2] * y[0] - ref[0] * y[2], ref[0] * y[1] - ref[1] * y[0]]; const lz = Math.hypot(...z) || 1; z = z.map((v) => v / lz); return [p, [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], z]; };
  const RR = typeof rad === 'function' ? rad : () => rad; if (core) tube(K, path, (t) => RR(t) * 0.72, { n: seg + 1, m, col: mul(HUE.liver, 0.8), len, tiles: 3, surf: [SINEW, 0, wet, 0.2] });
  for (let k = 0; k < strands; k++) { const a0 = k / strands * TAU + sd, c = cols[k % cols.length], nerve = lit && (k % 3 === 1), fat = 0.85 + 0.3 * ((k * 7 + 3) % 5) / 5;
    tube(K, (t) => { const [p, x, z] = fr(t), a = a0 + (t * len + t0) * twist, q = RR(t) * 0.66; return [0, 1, 2].map((i) => p[i] + (x[i] * Math.cos(a) + z[i] * Math.sin(a)) * q); }, (t) => RR(t) * (1.9 / Math.max(5, strands)) * 1.35 * fat, { n: seg, m, len, tiles: nerve ? 2 : 1, col: nerve ? light : (t) => mul(c, 0.8 + 0.25 * Math.sin(t * len * 0.21 + k * 2)), surf: nerve ? [BITS, lit, wet, 0.25] : [SINEW, 0, wet, 0.25] }); }
}
// where a bundle goes into something: a cast collar with a rim
export const plug = (K, rad, { h = 1.4, col = HUE.bone, x = 0, y = 0, z = 0, rx = 0, rz = 0, ry = 0, n = 14 } = {}) => K.at(x, y, z, ry, () => { const P = [[rad * 1.05, 0], [rad * 1.35, 0.12 * h], [rad * 1.35, 0.4 * h], [rad * 1.16, 0.5 * h], [rad * 1.2, 0.86 * h], [rad * 0.98, h]]; sheet(K, n, P.length - 1, (i, j) => { const a = (i % n) / n * TAU; return [Math.cos(a) * P[j][0], P[j][1], Math.sin(a) * P[j][0]]; }, { col: (i, j) => mul(col, j > 1 && j < 4 ? 0.8 : 1), uv: (i, j) => [i / n * 8 * rad, P[j][1]], surf: [SHELL, 0, 0, 0.45], wrap: true, flip: true }); }, rx, rz);

// ---- the mark -------------------------------------------------------------------------
// Four rounded squares and a bigger one over their middle, which is open at two
// corners. Strokes in a unit square, y up, as in public/bitomer.png.
export const MARK = (() => {
  const rr = (x0, y0, x1, y1, r) => { const P = []; for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, Q], [x0 + r, y0 + r, 2 * Q], [x1 - r, y0 + r, 3 * Q]]) for (let i = 0; i <= 4; i++) P.push([cx + Math.cos(a + Q * i / 4) * r, cy + Math.sin(a + Q * i / 4) * r]); P.push(P[0]); return P; };
  const B = [0.272, 0.274, 0.898, 0.912], out = [], hid = ([x, y]) => x > B[0] + 0.005 && x < B[2] - 0.005 && y > B[1] + 0.005 && y < B[3] - 0.005, fine = (P) => { const O = []; for (let i = 0; i + 1 < P.length; i++) { const n = Math.max(1, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 0.03)); for (let k = 0; k < n; k++) O.push([mix(P[i][0], P[i + 1][0], k / n), mix(P[i][1], P[i + 1][1], k / n)]); } O.push(P[P.length - 1]); return O; };
  const cut = (P, skip) => { let run = []; for (const p of fine(P)) { if (skip(p)) { if (run.length > 1) out.push(run); run = []; } else run.push(p); } if (run.length > 1) out.push(run); };
  for (const [x, y] of [[0, 0.515], [0.53, 0.515], [0, 0], [0.53, 0]]) cut(rr(x, y, x + 0.47, y + 0.475, 0.085), hid);
  cut(rr(B[0], B[1], B[2], B[3], 0.09), ([x, y]) => (x > 0.77 && y > 0.8) || (x < 0.40 && y < 0.40)); return out;
})();
// cast in the round, size metres high, standing on y
export function mark(K, size, t, { surf = S.paint, col = HUE.bone, x = 0, y = 0, z = 0, glow = null } = {}) { for (const run of MARK) for (let i = 0; i + 1 < run.length; i++) { const a = run[i], b = run[i + 1], A = [x + (a[0] - 0.5) * size, y + a[1] * size, z], C = [x + (b[0] - 0.5) * size, y + b[1] * size, z], l = Math.hypot(C[0] - A[0], C[1] - A[1]); K.at((A[0] + C[0]) / 2, (A[1] + C[1]) / 2, z, 0, () => { K.box('kit', l + t * 0.8, t, t * 0.9, { y: -t / 2, col, surf, ao: 0.8 }); if (glow) K.box('kit', l + t * 0.2, t * 0.5, 0.04, { y: -t / 4, z: t * 0.45 + 0.02, col: glow[0], surf: [0.5, 0, 0, glow[1]], ao: 1, caps: false }); }, 0, Math.atan2(C[1] - A[1], C[0] - A[0])); } }
export function markFlat(g, x, y, s, fg, w = 0.045) { g.strokeStyle = fg; g.lineWidth = s * w; g.lineCap = 'round'; for (const run of MARK) { g.beginPath(); run.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x + p[0] * s, y + (1 - p[1]) * s)); g.stroke(); } }

// ---- a cabinet: a block of flats for memories -------------------------------------------
// front +z at z = 0. lod 0 beside the road, 1 behind it, 2 on the skyline
export function cabinet(K, r, { w = 16, d = 13, h = 40, lod = 0, hue = null, lit = 0.05, light = LAMP, count = 0.14, open = 0.1, seed = r() * 90 } = {}) {
  const c0 = hue || pick(r, [HUE.tea, HUE.bone, HUE.grey, mixc(HUE.tea, HUE.moss, 0.35), mixc(HUE.bone, HUE.slate, 0.5)]), c = mul(c0, R(r, 0.5, 0.76)), dk = mul(c, 0.6), y0 = lod > 1 ? -2 : 1.1;
  if (lod < 2) K.box('kit', w + 0.9, 3.4, d + 0.7, { y: -2.2, z: -d / 2, ...CONC });
  loft(K, lod > 1 ? [{ y: y0, w, d, r: 0.9, z: -d / 2 }, { y: h, w: w * 0.97, d: d * 0.97, r: 0.9, z: -d / 2 }] : [{ y: y0, w, d, r: 1.1, z: -d / 2 }, { y: h * 0.5, w: w * 1.006, d: d * 1.006, r: 1.1, z: -d / 2 }, { y: h - 1.4, w, d, r: 1.1, z: -d / 2 }, { y: h - 0.9, w: w * 0.93, d: d * 0.92, r: 1.0, z: -d / 2 }, { y: h, w: w * 0.92, d: d * 0.9, r: 1.0, z: -d / 2 }], { col: (t) => mul(c, 0.72 + 0.3 * t), n: lod ? 1 : 3, surf: [BONE, 0, 0, 0.75] }); // chalked by sixty summers: gloss would turn a wall this size white in the moon
  const back = () => { K.box('kit', w - 1.5, h - y0 - 2.4, 0.5, { y: y0 + 1, z: -d - 0.02, col: mul(c, 0.42), surf: S.conc }); K.box('kit', w * 0.3, h - y0 - 5, 0.4, { x: -w * 0.24, y: y0 + 2, z: -d - 0.3, col: mul(c, 0.3), surf: S.rust }); pane(K, w * 0.2, y0 + 4, -d - 0.32, 1.2, (h - y0) * 0.7, [RUN, 11 + (seed % 9), 40, seed % 1], { cell: 0.6, col: light, ry: Math.PI }); }; // the back looks out over the plain: matt, or the moon turns it white
  const fw = w - 2.4, fy = y0 + (lod > 1 ? 4 : 2.4), fh = h - fy - 2.6; if (lod > 1) { for (const [x, z, ry, ww] of [[0, 0.03, 0, fw], [w / 2 + 0.02, -d / 2, Q, d - 2.4], [-w / 2 - 0.02, -d / 2, -Q, d - 2.4]]) bits(K, x, fy, z, ww, fh, { lit: lit * 0.4, col: light, size: 2.6, ry, uo: seed }); back(); return; }
  bits(K, 0, fy, 0.03, fw, fh, { lit, col: light, size: 1.7, uo: seed });
  back();
  const nb = Math.max(2, Math.round(fw / 3.6)), bw = fw / nb, nr = Math.max(2, Math.round(fh / 7.2)), rh = fh / nr, deep = lod ? 0.35 : 0.55;
  for (let i = 0; i <= nb; i++) cast(K, lod ? 0.5 : 0.62, fh + 0.4, deep, { x: -fw / 2 + i * bw, y: fy - 0.2, z: deep / 2 - 0.05, r: 0.12, n: lod ? 1 : 2, col: mul(c, 0.92), surf: [SHELL, 0, 0, 0.5], cap: false });
  for (let j = 0; j <= nr; j++) cast(K, fw + 0.7, 0.55, deep + 0.18, { y: fy + j * rh - 0.28, z: deep / 2 - 0.02, r: 0.12, n: 1, col: mul(c, 0.8), surf: [SHELL, 0, 0, 0.7] });
  for (let i = 0; i < nb; i++) for (let j = 0; j < nr; j++) { const x = -fw / 2 + (i + 0.5) * bw, y = fy + j * rh + 0.3, a = bw - 0.7, b = rh - 0.62, q = r();
    if (q < count) pane(K, x, y, 0.07, a, b, [COUNT, R(r, 0.5, 9), Math.round(a / 0.58), r()], { cell: 0.58, col: light });
    else if (q < count + open && !lod) { K.box('kit', a, b, 0.06, { x, y, z: 0.06, col: hex(0x0a0908), ao: 1 }); for (let k = 0; k < 4; k++) if (r() < 0.7) { const out = R(r, 0.5, 2.2), yy = y + k * b / 4 + 0.1; cast(K, a - 0.2, b / 4 - 0.3, out, { x, y: yy, z: out / 2, r: 0.1, n: 1, col: mul(c, 1.05), surf: [SHELL, 0, 0, 0.4] }); K.box('kit', a - 0.6, b / 4 - 0.7, 0.05, { x, y: yy + 0.2, z: out + 0.02, col: hex(0x14110e), ao: 1 }); } }
    else if (q < count + open + 0.14) { K.box('kit', a, b, 0.05, { x, y, z: 0.06, col: mul(dk, 0.4), ao: 1 }); if (!lod) for (let k = 0; k < 7; k++) K.box('kit', a, 0.16, 0.34, { x, y: y + (k + 0.3) * b / 7, z: 0.18, rx: 0.6, col: mul(dk, 0.9), surf: S.paint, ao: 1 }); } }
  if (lod) return; // what people and sixty years have added
  for (const q of [1, -1]) { const x = q * (w / 2 + 0.02); if (r() < 0.75) pane(K, x + q * 0.05, y0 + 5, -1.7, 1.2, h - 12, [RUN, pick(r, [1, -1]) * R(r, 14, 30), Math.round(R(r, 22, 50)), r()], { cell: 0.6, col: light, ry: q * Q }); const lx = x + q * 0.22, lz = -d + 2.2; for (const zz of [-0.35, 0.35]) K.beam([lx, 0, lz + zz], [lx, h + 1, lz + zz], 0.07, RUST); for (let y = 1; y < h; y += 0.9) K.beam([lx, y, lz - 0.35], [lx, y, lz + 0.35], 0.05, RUST); }
  for (let k = 0; k < 3; k++) K.box('kit', R(r, 1.4, 3), R(r, 1, 2.4), R(r, 1.4, 3), { x: R(r, -w, w) * 0.3, y: h - 0.05, z: -d / 2 + R(r, -d, d) * 0.25, col: pick(r, [COL.steel, COL.concD, dk]), surf: S.rust }); K.beam([w * 0.3, h, -d * 0.6], [w * 0.3, h + R(r, 5, 12), -d * 0.6], 0.16, RUST);
}

// ---- office plants: moulded, and they grew all the same ----------------------------------
const leafy = (K, P, nu, nv, o) => { sheet(K, nu, nv, P, o); sheet(K, nu, nv, P, { ...o, flip: !o.flip, col: typeof o.col === 'function' ? (i, j) => mul(o.col(i, j), 0.62) : mul(o.col, 0.62) }); };
export function pot(K, rad, h, { col = HUE.tea, soil = true, y = 0 } = {}) { const n = 18, P = [[rad * 0.72, 0], [rad * 0.94, h * 0.84], [rad * 1.06, h * 0.84], [rad * 1.08, h], [rad * 0.96, h], [rad * 0.94, h * 0.86]]; K.at(0, y, 0, 0, () => { sheet(K, n, 5, (i, j) => { const a = (i % n) / n * TAU; return [Math.cos(a) * P[j][0], P[j][1], Math.sin(a) * P[j][0]]; }, { col: (i, j) => mul(col, j < 1 ? 0.7 : 1), uv: (i, j) => [i / n * rad * 6, P[j][1]], surf: [SHELL, 0, 0, 0.6], wrap: true, flip: true }); if (soil) K.lathe('kit', [[rad * 0.95, h * 0.88], [0.02, h * 0.93]], n, { col: hex(0x2a231b), cap: false }); }); }
export function officePlant(K, r, { h = 12, kind = pick(r, ['blade', 'monster', 'rubber']), lod = 0, potted = true, hue = HUE.moss, fine = lod ? 4 : 8 } = {}) {
  const pr = h * 0.17, ph = h * 0.2, g0 = mixc(hue, HUE.jade, r() * 0.35), old = mixc(g0, HUE.sick, 0.45), sf = [SHELL, 0, 0.35, 0.4]; if (potted) pot(K, pr, ph, { col: pick(r, [HUE.tea, HUE.bone, HUE.slate, HUE.amber]) }); const y0 = potted ? ph * 0.86 : 0;
  if (kind === 'blade') { const n = lod ? 7 : 13; for (let k = 0; k < n; k++) { const a = k * 2.4 + r(), q = pr * 0.6 * Math.sqrt(k / n), hh = h * R(r, 0.5, 0.86), wd = h * R(r, 0.05, 0.075), lean = R(r, 0.04, 0.2), tw = R(r, -0.8, 0.8), nv = lod ? 4 : 7; K.at(Math.cos(a) * q, y0, Math.sin(a) * q, a, () => leafy(K, (i, j) => { const t = j / nv, ww = wd * (0.75 + 0.6 * Math.sin(t * 2.3)) * Math.pow(1 - t, 0.42), u = (i / 2 - 0.5) * 2, b = tw * t; return [hh * lean * t * t + Math.sin(b) * u * ww, hh * t, Math.cos(b) * u * ww + (1 - u * u) * ww * 0.25]; }, 2, nv, { col: (i, j) => (i === 1 ? mul(g0, 0.7 + 0.5 * ((j * 7) % 3) / 3) : old), uv: (i, j) => [i * wd, j / nv * hh], surf: sf })); } return; }
  const n = kind === 'rubber' ? (lod ? 9 : 17) : lod ? 6 : 11, top = h * 0.82; if (kind === 'rubber') tube(K, (t) => [Math.sin(t * 3) * h * 0.02, y0 + (top - y0) * t, Math.cos(t * 2.3) * h * 0.02], (t) => h * (0.022 - 0.012 * t), { n: 7, m: 6, col: HUE.moss, len: h, surf: [SHELL, 0, 0.2, 0.5] });
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, a = k * 2.399 + r() * 0.5, mon = kind === 'monster', L = h * (mon ? R(r, 0.24, 0.34) : R(r, 0.17, 0.23)), base = mon ? [0, y0, 0] : [Math.sin(t * 3) * h * 0.02, y0 + (top - y0) * (0.18 + 0.8 * t), Math.cos(t * 2.3) * h * 0.02], reach = mon ? h * R(r, 0.2, 0.34) * (1.1 - t * 0.7) : h * 0.05, tip = [base[0] + Math.cos(a) * reach, mon ? y0 + (top - y0) * (0.35 + 0.62 * t) : base[1] + h * 0.04, base[2] + Math.sin(a) * reach];
    tube(K, (u) => [mix(base[0], tip[0], u * u), mix(base[1], tip[1], Math.sin(u * Q)), mix(base[2], tip[2], u * u)], () => h * 0.0085, { n: 5, m: mon ? 6 : 2, col: old, len: h * 0.5, surf: [SHELL, 0, 0.2, 0.4] });
    const nu = fine, nv = fine, W = L * (mon ? 0.46 : 0.24), dr = R(r, 0.25, 0.7), shape = (v) => (mon ? Math.pow(Math.sin(Math.PI * Math.pow(clamp(v * 0.94 + 0.05, 0, 1), 0.62)), 0.75) : Math.pow(Math.sin(Math.PI * clamp(v * 0.97 + 0.02, 0, 1)), 0.7));
    K.at(tip[0], tip[1], tip[2], Q - a, () => leafy(K, (i, j) => { const v = j / nv, u = (i / nu - 0.5) * 2, ww = W * shape(v); return [u * ww, -Math.abs(u) * ww * 0.18 + (mon ? 0.16 : 0.3) * L * Math.sin(v * 2.2) - dr * L * v * v, v * L - (mon ? L * 0.12 * (1 - Math.abs(u) * 1.6) * (1 - v) : 0)]; }, nu, nv, { col: (i) => (Math.abs(i - nu / 2) < 0.6 ? old : mul(g0, 0.75 + 0.3 * ((i * 5) % 3) / 3)), uv: (i, j) => [i / nu * W * 2, j / nv * L], surf: sf, flip: true, skip: mon && fine > 5 ? (i, j) => (i < nu * 0.25 || i >= nu * 0.75) && j % 2 === 1 && j < nv - 1 : null })); }
}

// a lamp nobody pays for: what light at `lamps` [x, y, z, how strong, how far] does to a tube along path, per corner, as light of its own
export const uplit = (path, rad, lamps, surf = [BONE, 0, 0, 0.45]) => (t, a) => { const p = path(t), q0 = path(Math.max(0, t - 0.02)), q1 = path(Math.min(1, t + 0.02)), T = q1.map((v, i) => v - q0[i]), l = Math.hypot(...T) || 1, y = T.map((v) => v / l), ref = Math.abs(y[1]) > 0.75 ? [1, 0, 0] : [0, 1, 0]; let z = [ref[1] * y[2] - ref[2] * y[1], ref[2] * y[0] - ref[0] * y[2], ref[0] * y[1] - ref[1] * y[0]]; const lz = Math.hypot(...z) || 1; z = z.map((v) => v / lz); const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], n = x.map((v, i) => v * Math.cos(a) + z[i] * Math.sin(a)), R0 = rad(t); let g = 0;
  for (const [X, Y, Z, k, far] of lamps) { const d = [X - p[0] - n[0] * R0, Y - p[1] - n[1] * R0, Z - p[2] - n[2] * R0], w = Math.hypot(...d); g += k * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / w * 0.85 + 0.15) / (1 + (w / far) ** 2); } return [surf[0], Math.min(1.6, g), surf[2], surf[3]]; };

// all the materials of this road in a kit; once, before anything is drawn
export function equip(K, disp, size = 2048) { ready(K); K.mats.wire ||= wireMat(); if (!K.labels) { K.labels = new Labels(size); K.mats.label = K.labels.mat; K.labels.tex.userData.labels = K.labels; K.tile = { ...K.tile, label: 1, wire: 1, poly: 1 }; K.labels.done(disp); } return K; }
export { S, COL, hex, shared, ready, sheet, tube, polyMat, HUE, SHELL, SINEW, BITS, FILM, BONE, FLOW, TAU, clamp, mix, sst, mul, mixc, R };
