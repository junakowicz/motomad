// The tools the little models of things.js and thingParts.js are made with: cloth, tins, print, cogs.
// Everything is about a metre across, however small the real one is: that is the size at which
// the dirt, the grain and the rust of materials.js look right from close up.
import * as THREE from 'three';
import { fin, turn, tube, rod, rbox, place, sheet } from './mold.js';
import { rng, noise3, dent, thick } from './scrap.js';

const TAU = Math.PI * 2, clamp = (v) => Math.min(1, Math.max(0, v));
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mixC = (a, b, t) => { const q = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return q(16) | q(8) | q(0); };
// one colour with patches of another
export const blot = (a, b, freq = 7, cut = 0.55, seed = 0, soft = 0.12) => (x, y, z) => mixC(a, b, ss(cut - soft, cut + soft, noise3(x * freq + seed, y * freq + seed * 2, z * freq)));

// looked after: no mud on it, only what hands and years leave. soil: how much of that
export const kept = (c, r, m, rust, e, soil = 0.4) => ({ ...fin((x, y, z, i) => mixC(typeof c === 'function' ? c(x, y, z, i) : c, 0x4c3a24, soil * (0.18 + 0.75 * ss(0.48, 0.8, noise3(x * 6 + 9, y * 6, z * 6)) + 0.3 * (noise3(x * 19, y * 19 + 5, z * 19) - 0.4))), r, m, rust, e), clean: true });
export const F = {
  steel: fin(0x8f9294, 0.36, 0.9, 0.3), iron: fin(0x5a4a40, 0.65, 0.8, 0.75), dark: fin(0x1d1c1b, 0.7, 0.3, 0.2), tin: fin(0xa3a39c, 0.34, 0.85, 0.22), rust: fin(0x6b412a, 0.85, 0.3, 0.9), chrome: kept(0xb9bdc0, 0.16, 1, 0.05, 0, 0.1), copper: fin(0xb5622f, 0.32, 0.9, 0.1), brass: fin(0xb08a3e, 0.32, 0.9, 0.15),
  gold: kept(0xd8a23c, 0.22, 1, 0, 0, 0.12), wood: fin(0x6a4a2e, 0.9), pale: fin(0x9c7a4e, 0.88), sack: fin(0x8f7a52, 0.96), paper: fin(0xcfc4a6, 0.9), card: fin(0x9a7b52, 0.93), white: kept(0xd0ccbe, 0.42), bone: fin(0xcfc2a2, 0.6), rubber: fin(0x1b1a19, 0.86), red: fin(0x8c2a1c, 0.55, 0.1, 0.35), ink: kept(0x201a15, 0.85), stencil: fin(0x2a211a, 0.92), twine: fin(0x8a744c, 0.96), leather: fin(0x5b3d26, 0.78), black: kept(0x0f0d0c, 0.16, 0, 0, 0, 0), cloth: fin(0x6d6757, 0.96),
};

// a corner of its own on a bigger model: what goes in is built around 0 and lands there. Colours that depend on the place still see the old one
export function sub(K, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
  return { add(g, f) { if (typeof f.c === 'function') { const p = g.attributes.position.array.slice(), c = f.c; f = { ...f, c: (a, b, d, i) => c(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], i) }; } g.applyMatrix4(M); K.add(g, f); return this; } };
}
export const ring = (R, r, y = 0, seg = 36, rad = 7) => new THREE.TorusGeometry(R, r, rad, seg).rotateX(Math.PI / 2).translate(0, y, 0);
export const ball = (r, x = 0, y = 0, z = 0, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);
export const disc = (r, y, seg = 28) => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2).translate(0, y, 0);
// from the floor up: [[radius, height] ...]
export const lathe = (p, seg = 30) => turn(p, seg, 'y');
export const hex = (r, h, y = 0) => { const g = turn([[0.001, 0], [r * 0.93, 0], [r, h * 0.12], [r, h * 0.88], [r * 0.93, h], [0.001, h]], 6, 'y'); g.translate(0, y, 0); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
export const bolt = (r = 0.03) => { const g = turn([[0.0001, r * 0.8], [r * 0.9, r * 0.8], [r, r * 0.6], [r, 0]], 6, 'y'); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
// a flat shape, facing +z
export const flat = (pts) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)))); return g; };

// a piece of cloth on the floor, in its own folds
export function rag(w, d, seed = 1, h = 0.03, t = 0.008) { const r = rng(seed), o = [r(), r(), r(), r()].map((v) => 0.84 + v * 0.2), mix = (a, b, k) => a + (b - a) * k; return thick(sheet((u, v) => { const x = (0.5 - u) * w * mix(o[0], o[1], v) * (1 + 0.05 * Math.sin(v * 9 + seed) + 0.03 * Math.sin(v * 21 + seed)), z = (v - 0.5) * d * mix(o[2], o[3], u) * (1 + 0.05 * Math.sin(u * 8 + seed * 2) + 0.03 * Math.sin(u * 19 + seed)), e = ss(0.32, 0.5, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5))); return [x, t + h * 1.6 * Math.max(0, noise3(x * 5 + seed, 1, z * 5) - 0.3) + h * (0.35 + 0.9 * e) * Math.max(0, Math.sin(x * 9 + z * 14 + seed)) + h * 0.5 * Math.max(0, Math.sin(x * 17 - z * 12 + seed * 2)), z]; }, 34, 28), t); }
// a sack of something, tied at the neck or open. -> front(x, y): how far forward it comes there
export function bag(K, { w = 0.5, h = 0.6, d = 0.4, seed = 1, f = F.sack, neck = 0.16, tie = 0.8, folds = 13, open = 0, sag = 0.03 }) {
  const N = 46, V = 26, P = (a, v) => {
    const fold = ss(0.42, 1, v / tie), low = Math.min(1, v / 0.09), belly = Math.sqrt(1 - (1 - low) ** 2) * (1 + sag * 2 * Math.sin(Math.min(1, v / tie) * Math.PI) - 0.1 * ss(0.3, 0.75, v / tie)), at = open ? 1 - (1 - open) * ss(0.62, 1, v) : v < tie ? 1 - (1 - neck / (w / 2)) * ss(0.5, 1, v / tie) ** 1.7 : (neck / (w / 2)) * (1 + 2.1 * ((v - tie) / (1 - tie)) ** 0.8);
    const e = 0.62 + 0.38 * Math.max(fold, open ? 0.6 : 0), c = Math.cos(a), s = Math.sin(a), R = belly * at * (1 + (open ? 0.03 : 0.13) * fold * Math.cos(a * folds + 2 * noise3(v * 3, seed, 1)) + 0.09 * (noise3(c * 1.6 + seed, v * 3.4, s * 1.6) - 0.5));
    return [Math.sign(c) * Math.abs(c) ** e * R * w / 2 + 0.05 * w * Math.sin(v * 2.4 + seed), h * v - (open && v > 0.9 ? 0 : 0) + 0.012 * Math.sin(a * 3 + seed) * v, Math.sign(s) * Math.abs(s) ** e * R * d / 2];
  };
  K.add(thick(sheet((u, v) => P(-u * TAU, Math.max(0.0001, v)), N, V), 0.008), f); if (!open) for (const o of [0, 0.022]) K.add(tube(Array.from({ length: 13 }, (_, i) => { const p = P((i / 12) * TAU, tie + o); return [p[0] * 1.07, p[1], p[2] * 1.07]; }), 0.011, 30, 6), F.twine);
  return (x, y) => { let lo = 0, hi = Math.PI; const v = clamp(y / h); for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (P(m, v)[0] > x) lo = m; else hi = m; } return P(lo, v)[2] + 0.004; };
}

// a tin with rolled rims and beads pressed into it. T: a corner (sub), label: a strip of paper that is still on it
export function tin(K, T, { r = 0.2, h = 0.4, seed = 1, beads = 5, f = null, hits = [], open = false, label = null }) {
  const B = Array.from({ length: beads }, (_, i) => h * (0.28 + (0.44 * i) / Math.max(1, beads - 1))).flatMap((y) => [[r, y - 0.013], [r * 0.972, y - 0.004], [r * 0.972, y + 0.004], [r, y + 0.013]]), body = [[0.001, 0.02], [r * 0.93, 0.02], [r * 0.955, 0.002], [r * 1.03, 0.0], [r * 1.045, 0.012], [r * 1.03, 0.024], [r, 0.032], ...B, [r, h - 0.032], [r * 1.03, h - 0.024], [r * 1.045, h - 0.012], [r * 1.03, h], ...(open ? [[r * 0.965, h - 0.004], [r * 0.955, h - 0.03], [r * 0.955, 0.03]] : [[r * 0.955, h - 0.002], [r * 0.93, h - 0.02], [r * 0.6, h - 0.02], [r * 0.57, h - 0.014], [0.001, h - 0.014]])];
  T.add(dent(lathe(body, 40), seed, 0.004, 9, hits), f || fin((x, y, z) => mixC(0xa9a89f, 0x6e4a2c, ss(0.5, 0.78, noise3(x * 8 + seed, y * 8, z * 8) + 0.5 * Math.max(ss(0.05, 0, y), ss(h - 0.05, h, y)))), 0.36, 0.8, 0.3));
  if (label) { const [y0, y1, a0, a1, c] = label; T.add(sheet((u, v) => { const a = a0 + (a1 - a0) * u, tear = Math.min(u, 1 - u) < 0.02 ? 0.03 : 0, yy = y0 + (y1 - y0) * v; const rr = r + 0.005 + 0.02 * ss(0.93, 1, u); return [Math.sin(a) * rr, yy + (noise3(a * 5, seed, v * 3) - 0.5) * (0.05 + tear) * (v > 0.5 ? 1 : 0.6), Math.cos(a) * rr]; }, 26, 6), fin(blot(c, 0x8a6a44, 9, 0.62, seed), 0.9)); }
}

// ---- print -----------------------------------------------------------------------
const L = { A: '0003142320,0121', B: '000414231202,12211000', C: '24040020', D: '00041423211000', E: '20000424,0212', F: '000424,0212', G: '240400202212', H: '0004,2024,0222', I: '1014', J: '24211001', K: '0004,240220', L: '040020', M: '0004122420', N: '00042024', O: '0004242000', P: '0004242202', Q: '0004242000,1120', R: '0004242202,1220', S: '240402222000', T: '1014,0424', U: '04002024', V: '041024', W: '0400112024', X: '0024,0420', Y: '041224,1210', Z: '04240020', 0: '0004242000', 1: '031410', 2: '042422020020', 3: '04242000,0222', 4: '040222,2420', 5: '240402222000', 6: '240400202202', 7: '042410', 8: '0004242000,0222', 9: '2024040222', '-': '0222', '/': '0024', '.': '1011', '!': '1012,1314', '?': '0424221211' }; // every letter in strokes: x, y, x, y on a grid of two by four
const STROKE = Object.fromEntries(Object.entries(L).map(([k, s]) => [k, s.split(',').map((l) => { const q = l, p = []; for (let i = 0; i + 1 < q.length; i += 2) p.push([+q[i], +q[i + 1]]); return p; })]));
// words, h high, their middle at x, y. on(x, y) -> how far forward the thing they are written on is there
export function print(text, h, { x = 0, y = 0, on = () => 0, bold = 0.17, worn = 0, seed = 1 } = {}) {
  const pos = [], idx = [], r = rng(seed), u = h / 4, w = (h * bold) / 2, x0 = x - ((text.length * 3 - 1) * u) / 2;
  [...text].forEach((ch, n) => { for (const l of STROKE[ch] || []) for (let i = 0; i + 1 < l.length; i++) {
    const a = [x0 + (n * 3 + l[i][0]) * u, y + (l[i][1] - 2) * u], b = [x0 + (n * 3 + l[i + 1][0]) * u, y + (l[i + 1][1] - 2) * u], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = ((b[0] - a[0]) / d) * w, ty = ((b[1] - a[1]) / d) * w, k = Math.max(1, Math.ceil(d / (u * 1.4))); a[0] -= tx; a[1] -= ty; b[0] += tx; b[1] += ty;
    for (let j = 0; j < k; j++) { if (worn && r() < worn) continue; const q = pos.length / 3; for (const [t, s] of [[j / k, 1], [(j + 1) / k, 1], [(j + 1) / k, -1], [j / k, -1]]) { const X = a[0] + (b[0] - a[0]) * t + ty * s, Y = a[1] + (b[1] - a[1]) * t - tx * s; pos.push(X, Y, on(X, Y)); } idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; let z = 0; for (let i = 0; i < N.count; i++) z += N.getZ(i); if (z < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.computeVertexNormals(); } return g;
}
export const roundOn = (r) => (x) => Math.sqrt(Math.max(0, r * r - x * x)) + 0.004; // on a tin

// ---- metal -----------------------------------------------------------------------
// a cog with its teeth, lying flat. twist: how far the teeth run round from one face to the other, cone: how much smaller the top is, hole: its bore
export function cog(R, n, h, { depth = 0.09, twist = 0, cone = 1, hole = 0.3, rim = 0 } = {}) {
  const pos = [], idx = [], rows = twist ? 7 : 2, m = n * 4, r1 = R * (1 - depth), H = R * hole, tri = (a, b, c) => { const i = pos.length / 3; pos.push(...a, ...b, ...c); idx.push(i, i + 1, i + 2); }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const P = (i, j) => { const t = j / (rows - 1), k = i % 4, a = ((Math.floor(i / 4) + [0.06, 0.2, 0.36, 0.5][k] + 0.22) / n) * TAU + twist * (twist && Math.abs(twist) > 5 ? 0 : 1) * t, s = 1 - (1 - cone) * t, r = (k === 0 || k === 3 ? r1 : R) * s; return [Math.cos(a) * r, h * t, Math.sin(a) * r]; }, C = (i, y, s = 1) => { const a = (i / m) * TAU; return [Math.cos(a) * H * s, y, Math.sin(a) * H * s]; };
  for (let i = 0; i < m; i++) { for (let j = 0; j < rows - 1; j++) quad(P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1)); const top = P(i, rows - 1), tn = P((i + 1) % m, rows - 1), low = P(i, 0), ln = P((i + 1) % m, 0); quad(top, C(i, h), C(i + 1, h), tn); quad(ln, C(i + 1, 0), C(i, 0), low); quad(C(i, 0), C(i + 1, 0), C(i + 1, h), C(i, h)); } void rim;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a spring standing up
export const spring = (r, h, turns, t) => tube(Array.from({ length: turns * 8 + 1 }, (_, i) => [Math.cos((i / 8) * TAU) * r, t + ((h - 2 * t) * i) / (turns * 8), Math.sin((i / 8) * TAU) * r]), t, turns * 14, 6);
// a coil of rope, wire or cable: many rounds that lie the way they fell
export function coil(K, f, { R = 0.3, r = 0.012, n = 12, w = 0.05, seed = 1, y = 0, squash = 1 }) { const q = rng(seed); for (let i = 0; i < n; i++) { const a = q() * TAU, e = q() * 0.05, dr = (q() - 0.5) * w * 1.6, dy = q() * w, p = q() * 6; K.add(tube(Array.from({ length: 25 }, (_, j) => { const t = (j / 24) * TAU, R1 = R + dr + e * R * Math.cos(2 * t + a) + 0.006 * Math.sin(5 * t + p); return [Math.cos(t) * R1, y + r + dy * squash + 0.5 * w * squash * (0.5 + 0.5 * Math.sin(t + a)), Math.sin(t) * R1]; }), r, 56, 6), f); } }
export { fin, turn, tube, rod, rbox, place, sheet, rng, noise3, dent, thick, TAU };
