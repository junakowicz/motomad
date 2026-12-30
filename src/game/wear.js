import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { suitOf } from './suits.js';
import { LIDS } from './lids.js';
import { over } from './fit.js';

// ---------------------------------------------------------------------------
// What people out here wear over their leathers. Looks only: nothing in this
// file is asked by the physics, the armour or the guns.
//
//   WEAR       every piece: which slot it goes in, what it costs, who sells it
//   dress()    builds a rider's pieces into the one mesh their kit already is,
//              so a mohawk costs triangles but never a draw call
//   Fly        hair, capes and tails: two extra bones each, moved by the wind
//
// look.wear is a list of [id, colour?]. Pieces are sculpted on the standard body
// and go through the same map as boots and belts, so they fit whoever wears them.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const h1 = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

// finishes everybody shares
const LEATHER = fin(0x3e2a1a, 0.78), ROPE = fin(0x8a7450, 0.95), STEEL = fin(0x77746c, 0.42, 0.85, 0.45), IRON = fin(0x3c3a37, 0.55, 0.8, 0.6), RUST = fin(0x5a3a26, 0.7, 0.5, 0.85), RUBBER = fin(0x1d1b19, 0.93), BONE = fin(0xb9ab8a, 0.72), DARK = fin(0x121211, 0.85);
// hair: dark at the root, worn at the tip
const hair = (c, r = 0.86) => fin(mix(c, 0x14100c, 0.12), r);

// ---- shapes -----------------------------------------------------------------
// the helmet's own shell: azimuth from the front, elevation, how far off it
const shell = (a, e, r = 1) => [Math.sin(a) * Math.cos(e) * 0.134 * r, Math.sin(e) * 0.152 * r, Math.cos(a) * Math.cos(e) * 0.166 * r * (Math.cos(a) < 0 ? 1.05 : 1)];
// along the middle of the lid: 0 straight ahead, PI/2 the top, PI the back
const ridge = (t, r = 1, x = 0) => { const k = Math.sqrt(Math.max(0, 1 - (x / 0.134) ** 2)); return [x, Math.sin(t) * 0.152 * k * r, Math.cos(t) * 0.166 * k * r * (Math.cos(t) < 0 ? 1.05 : 1)]; };
const cone = (h, r, seg = 6) => turn([[r, 0], [r * 0.62, h * 0.5], [0.0008, h]], seg, 'y');
const aim = (g, at, dir) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize()); g.applyQuaternion(q); return g.translate(...at); };
const ribbon = (f, n = 10, w = 2) => sheet(f, w, n);
// a strap over the shell from ear to ear, or round it
const strapOver = (H, e0, tilt, w, f, r = 1.012) => H.add(sheet((u, v) => { const a = (u - 0.5) * PI * 0.94, x = Math.sin(a) * 0.136 * r, y = Math.cos(a) * 0.154 * r, t = tilt + (v - 0.5) * w / 0.16; return [x, y * Math.cos(t) + e0 * 0.1, y * Math.sin(t) * 1.06]; }, 20, 1), f);
const roundLid = (H, y, w, f, r = 1.014) => H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, yy = y + (v - 0.5) * w, k = Math.sqrt(Math.max(0, 1 - (yy / 0.152) ** 2)); return [Math.sin(a) * 0.134 * k * r, yy, Math.cos(a) * 0.166 * k * r * (Math.cos(a) < 0 ? 1.05 : 1)]; }, 32, 1), f);
// one feather: a quill with a vane that has seen weather
function feather(G, at, dir, side, len, w, c, tip, seed = 0) {
  const d = V(...dir).normalize(), s = V(...side).addScaledVector(d, -V(...side).dot(d)).normalize(), n = V().crossVectors(d, s), o = V(...at);
  G.add(sheet((u, v) => { const x = u * 2 - 1, k = Math.pow(Math.sin(Math.min(1, v * 1.08 + 0.06) * PI), 0.55) * (v > 0.94 ? 0.55 : 1) * (1 - 0.14 * (h1(Math.floor(v * 9), seed + (x > 0 ? 3 : 0)) > 0.72 ? 1 : 0)); const p = o.clone().addScaledVector(d, v * len).addScaledVector(s, x * w * k * 0.5).addScaledVector(n, -v * v * len * 0.16 + Math.abs(x) * w * 0.14); return [p.x, p.y, p.z]; }, 4, 9), { ...fin(c, 0.82), c: (x, y, z) => { const v = V(x, y, z).sub(o).dot(d) / len; return v > 0.72 + 0.1 * h1(Math.round(v * 30), seed) ? tip : c; } });
}
// a lock of hair, rope or cloth from point to point
const lock = (G, pts, r, f, seg = 9, rad = 5) => G.add(tube(pts, r, seg, rad), f);

// ---- the pieces ----------------------------------------------------------------
// w.head(fn), w.back(fn), w.arm(side, fn), w.hips(fn) build rigid parts in that
// part's own frame; w.fly(spec, fn) builds something that hangs from it.
// back frame: x left, y up the spine, z out of the chest; the back is at -0.12,
// steel plate goes out to -0.155 and the heaviest with spikes to -0.19.
const crestLike = (w, c, { t0 = 0.72, t1 = 2.75, h = 0.105, wide = 0.03, rag = 0.3 }) => w.head((H) => {
  H.add(sheet((u, v) => { const t = t0 - 0.06 + (t1 - t0 + 0.12) * v; return ridge(t, 1.018, (u - 0.5) * wide * 1.9); }, 3, 22), LEATHER);
  const n = 64, dark = mix(c, 0x0c0908, 0.72), tip = mix(c, 0xcbb894, 0.22);
  for (const [x, lean, k] of [[0, 0, 1], [-0.5, -0.16, 0.93], [0.5, 0.16, 0.9], [-1, -0.3, 0.8], [1, 0.3, 0.82]]) H.add(sheet((u, v) => {
    const i = Math.round(u * n), t = t0 + (t1 - t0) * u, env = Math.pow(Math.sin(Math.min(1, Math.max(0, 0.07 + u * 0.9)) * PI), 0.45), hh = h * k * env * (1 - rag * h1(i, x * 7 + 1) * (i % 2 ? 1 : 0.35)), r0 = ridge(t, 1.01, x * wide * 0.5), len = V(...r0).length(), q = 1 + (v * hh) / len;
    return [r0[0] + Math.sin(lean) * v * hh + (h1(i, 4 + x) - 0.5) * 0.008 * v, r0[1] * q, r0[2] * q - v * v * hh * 0.34];
  }, n, 3), { ...fin(c, 0.88), c: (x2, y, z) => { const d = (Math.hypot(x2 / 0.134, y / 0.152, z / 0.17) - 1) * 0.152 / h; return d < 0.2 ? dark : d > 0.8 ? tip : c; } });
});
const mantle = (w, { rows, cols, make }) => w.back((B) => { // laps round the shoulders and over the top of the back
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { const u = ((i + (r % 2) * 0.5 + 0.25) / cols) * 2 - 1, a = u * 1.95; make(B, a, r, i + r * 31); }
}, 'neck');
// a point on that mantle: a round the neck (0 = behind), d how far down it
const NEAR = (a) => 0.034 * Math.max(0, Math.cos(a)); // the back is nearer than the chest is deep
const yoke = (a, d, off = 0) => { const sd = Math.sin(a) ** 2; return [Math.sin(a) * (0.098 + d * 0.66 + off), 0.238 - d * (0.8 * sd + (1 - sd)) + off * 0.2, -Math.cos(a) * (0.085 + Math.min(d * 1.7, 0.058) + off) - 0.02 + NEAR(a)]; };
const flare = (a, d, off = 0) => { const R = 0.088 + d * 1.0, side = Math.abs(Math.sin(a)); return [Math.sin(a) * (R * 1.16 + off), 0.232 - d * (0.34 + 0.62 * (1 - side * 0.6)) - (Math.cos(a) < 0 ? 0.03 : 0) + off * 0.25, -Math.cos(a) * (0.092 + d * 0.5 + off) - 0.02 + NEAR(a)]; };

const BUILD = {
  // ---- on the lid
  crest: (w, c) => crestLike(w, c, {}),
  nails: (w) => w.head((H) => { let k = 0; for (const x of [0, -0.062, 0.062]) for (let i = 0; i < (x ? 5 : 7); i++) { const t = 0.9 + i * (x ? 0.34 : 0.29) + (x ? 0.12 : 0), p = ridge(t, 1.0, x), h = (x ? 0.05 : 0.07) * (0.8 + 0.4 * h1(k, 3)); H.add(aim(cone(h, 0.0095, 6), p, [p[0] * 1.5, p[1], p[2] - 0.05]), k % 4 === 1 ? RUST : STEEL); H.add(aim(turn([[0.016, 0], [0.013, 0.006], [0.001, 0.007]], 8, 'y'), ridge(t, 1.004, x), [p[0] * 1.4, p[1], p[2]]), IRON); k++; } }),
  saw: (w) => w.head((H) => {
    const a0 = 0.5, a1 = 2.95, R = 0.25, cy = 0.0, cz = -0.03, N = 21, edge = (a, r) => [cy + Math.sin(a) * r, cz + Math.cos(a) * r];
    for (const s of [1, -1]) H.add(sheet((u, v) => { const a = a0 + (a1 - a0) * u, k = (u * N) % 1, tooth = k < 0.34 ? 0.72 + k * 0.8 : 1 - (k - 0.34) * 0.42, r = 0.128 + (R * (0.945 + 0.055 * tooth) - 0.128) * v, [y, z] = edge(a, r); return [s * 0.0016 * (v > 0.9 ? 0.5 : 1), y, z]; }, N * 6, 3), { ...STEEL, c: (x, y, z) => { const r = Math.hypot(y - cy, z - cz); return r > R * 0.95 ? 0xc4c0b2 : r < R * 0.8 ? 0x7a4a2c : 0x8f8a7e; }, rust: 0.5 });
    for (const t of [0.8, 1.55, 2.3]) for (const s of [1, -1]) H.add(place(rbox(0.012, 0.034, 0.03, 0.003), ...ridge(t, 1.05, s * 0.012), PI / 2 - t), IRON); // angle iron holds it
  }),
  dreads: (w, c) => {
    w.fly({ part: 'head', at: [0, -0.085, -0.135], dir: [0, -0.92, -0.4], len: 0.5, soft: 22, most: 1.15, droop: 0.7, w: 8, clear: 0.12 }, (G) => { for (let i = 0; i < 13; i++) { const u = i / 12 * 2 - 1, L = 0.5 * (0.74 + 0.26 * h1(i, 2)) * (1 - 0.16 * Math.abs(u)), x = u * 0.095, z = -0.142 + Math.abs(u) ** 2 * 0.055, j = (h1(i, 5) - 0.5) * 0.05, f = i % 3 === 1 ? hair(mix(c, 0x0d0a08, 0.45)) : hair(c); lock(G, [[x * 0.8, -0.05, z + 0.02], [x, -0.085 - L * 0.1, z - 0.018], [x * 1.24 + j * 0.5, -0.085 - L * 0.52, z - 0.03 - L * 0.24], [x * 1.5 + j, -0.085 - L * 0.94, z - L * 0.43]], (t) => 0.0142 * (1 - 0.35 * t) * (0.86 + 0.2 * Math.abs(Math.sin(t * 17 + i))), f, 14, 5); if (i % 3 === 0) G.add(aim(turn([[0.0135, -0.007], [0.0145, 0], [0.0135, 0.007]], 7, 'y'), [x * 1.12 + j * 0.5, -0.085 - L * 0.52, z - 0.03 - L * 0.24], [0, -0.9, -0.42]), i % 2 ? STEEL : fin(0x8a6a34, 0.45, 0.8, 0.3)); } });
  },
  tail: (w, c) => {
    w.head((H) => { H.add(aim(turn([[0.034, -0.004], [0.031, 0.02], [0.024, 0.036], [0.018, 0.038]], 12, 'y'), ridge(2.05, 1.0), [0, 0.8, -0.6]), LEATHER); H.add(aim(turn([[0.027, 0.028], [0.029, 0.031], [0.026, 0.034]], 12, 'y'), ridge(2.05, 1.0), [0, 0.8, -0.6]), STEEL); });
    w.fly({ part: 'head', at: [0, 0.165, -0.105], dir: [0, -0.34, -0.94], len: 0.46, soft: 18, most: 1.7, droop: 0.5, w: 7, clear: 0.12 }, (G) => { for (let i = 0; i < 12; i++) { const a = i * 2.4, k = Math.sqrt((i + 0.5) / 12), x = Math.cos(a) * k, y = Math.sin(a) * k, L = 0.8 + 0.2 * h1(i, 8); lock(G, [[x * 0.012, 0.15 + y * 0.008, -0.088], [x * 0.026, 0.178 + y * 0.016, -0.15], [x * 0.04, 0.135 + y * 0.026, -0.105 - 0.24 * L], [x * 0.03, 0.03 + y * 0.03, -0.105 - 0.42 * L]], (t) => 0.0135 * (1 - 0.8 * t * t), i % 3 ? hair(c) : hair(mix(c, 0x0c0806, 0.4)), 12, 5); } });
  },
  feathers: (w, c) => {
    w.head((H) => { H.add(place(rbox(0.012, 0.05, 0.062, 0.005), 0.128, 0.05, -0.07, 0, -0.42, 0.28), LEATHER); for (const z of [-0.05, -0.09]) H.add(aim(turn([[0.007, 0], [0.005, 0.004], [0.001, 0.005]], 7, 'y'), [0.136, 0.055, z], [1, 0.2, -0.3]), STEEL); });
    w.fly({ part: 'head', at: [0.126, 0.055, -0.075], dir: [0.16, 0.42, -0.9], len: 0.3, soft: 60, w: 17, z: 0.35, stiff: 0.86, clear: null }, (G) => { const at = [0.126, 0.05, -0.075]; [[0.1, 0.34, -0.94, 0.27], [0.2, 0.66, -0.74, 0.31], [0.3, 0.92, -0.42, 0.24], [0.26, 0.05, -0.96, 0.2]].forEach(([x, y, z, L], i) => feather(G, at, [x, y, z], [0, 0.6, 0.7], L, 0.05, i % 2 ? mix(c, 0x0c0b0a, 0.35) : c, 0xc9bda2, i)); G.add(turn([[0.013, -0.012], [0.015, 0], [0.013, 0.012]], 8).translate(0.128, 0.052, -0.08), ROPE); });
  },
  topknot: (w, c) => {
    w.head((H) => {
      const o = [0, 0.112, -0.128], f = hair(c), d = hair(mix(c, 0x0c0806, 0.4)); H.add(aim(turn([[0.04, -0.008], [0.036, 0.012], [0.03, 0.016]], 14, 'y'), [0, 0.098, -0.117], [0, 0.6, -0.8]), LEATHER);
      for (let i = 0; i < 4; i++) { const r = 0.042 - i * 0.0075; H.add(aim(turn(Array.from({ length: 7 }, (_, k) => [r + Math.cos((k / 6) * 2 * PI) * 0.015, Math.sin((k / 6) * 2 * PI) * 0.015]), 16, 'y'), [0, o[1] + i * 0.0105, o[2] - i * 0.014], [0.14 * (i % 2 ? 1 : -1), 0.6, -0.8]), i % 2 ? d : f); } // wound round and round
      for (const s of [1, -1]) { const a = [s * 0.128, 0.214, -0.13], b = [-s * 0.1, 0.082, -0.172]; H.add(rod(a, b, 0.0052, 7), STEEL); H.add(turn([[0.001, -0.01], [0.0085, -0.005], [0.0095, 0.003], [0.001, 0.01]], 10).translate(...a), s > 0 ? fin(0x9c2f22, 0.4, 0.2, 0.15) : fin(0xb08a3a, 0.4, 0.7, 0.2)); } // two long pins
    });
    w.fly({ part: 'head', at: [0, 0.145, -0.175], dir: [0, -0.62, -0.78], len: 0.26, soft: 16, most: 1.3, droop: 0.4, w: 9, clear: 0.12 }, (G) => { for (let i = 0; i < 6; i++) { const u = i / 5 * 2 - 1; lock(G, [[u * 0.012, 0.15, -0.15], [u * 0.026, 0.158, -0.195], [u * 0.044, 0.09, -0.27], [u * 0.056, -0.01, -0.325 - 0.02 * (i % 2)]], (t) => 0.0105 * (1 - 0.8 * t), i % 2 ? hair(c) : hair(mix(c, 0x0c0806, 0.4)), 9, 5); } });
  },
  antlers: (w) => w.head((H) => { for (const s of [1, -1]) { const b = [s * 0.084, 0.118, 0.012], k = s > 0 ? 1 : 0.86, P = (x, y, z) => [b[0] + s * x * k, b[1] + y * k, b[2] + z * k]; const f = { ...BONE, c: (x, y) => (y > 0.27 ? 0xc6b896 : 0x7a6546) }; H.add(tube([b, P(0.035, 0.05, -0.015), P(0.09, 0.105, -0.06), P(0.115, 0.19, -0.075)], (t) => 0.0125 * (1 - 0.72 * t), 14, 7), f); H.add(tube([P(0.03, 0.045, -0.012), P(0.045, 0.085, 0.03), P(0.05, 0.13, 0.052)], (t) => 0.009 * (1 - 0.8 * t), 8, 6), f); if (s > 0) H.add(tube([P(0.088, 0.1, -0.058), P(0.14, 0.12, -0.095), P(0.165, 0.165, -0.115)], (t) => 0.0085 * (1 - 0.8 * t), 8, 6), f); for (let i = 0; i < 3; i++) H.add(aim(turn([[0.0165, -0.004], [0.0185, 0], [0.0165, 0.004]], 9, 'y'), P(0.004 + i * 0.003, 0.002 + i * 0.008, 0), [s * 0.55, 0.8, -0.1]), ROPE); } roundLid(H, 0.096, 0.016, ROPE); }),
  lamp: (w) => w.head((H) => {
    roundLid(H, 0.074, 0.024, LEATHER); H.add(place(rbox(0.075, 0.06, 0.03, 0.008), 0, 0.094, 0.146, -0.42), IRON);
    H.add(aim(turn([[0.02, -0.012], [0.036, 0.004], [0.037, 0.024], [0.033, 0.026], [0.029, 0.014]], 18, 'y'), [0, 0.1, 0.156], [0, -0.05, 1]), STEEL); H.add(aim(turn([[0.029, 0.014], [0.018, 0.019], [0.001, 0.021]], 16, 'y'), [0, 0.1, 0.156], [0, -0.05, 1]), fin(0xffd693, 0.25, 0, 0, 2.6));
    H.add(place(rbox(0.09, 0.058, 0.034, 0.008), 0, 0.03, -0.18, 0.1), fin(0x4c5138, 0.7, 0.1, 0.5)); H.add(place(rbox(0.012, 0.012, 0.008, 0.003), 0.028, 0.042, -0.199, 0.1), fin(0xffb347, 0.4, 0, 0, 3.2)); // battery on the back, still warm
    H.add(tube([[-0.04, 0.03, -0.175], [-0.12, 0.075, -0.1], [-0.13, 0.09, 0.02], [-0.05, 0.112, 0.132]], 0.0045, 16, 5), DARK);
  }),
  aerials: (w) => w.head((H) => { H.add(place(rbox(0.036, 0.075, 0.066, 0.007), -0.142, 0.012, -0.045), fin(0x4f553f, 0.7, 0.1, 0.55)); H.add(place(rbox(0.004, 0.03, 0.04, 0.001), -0.162, 0.024, -0.045), DARK); for (const [z, x, y, L] of [[-0.065, -0.2, 0.36, 1], [-0.03, -0.175, 0.27, 1]]) { H.add(tube([[-0.146, 0.045, z], [-0.158, y * 0.55, z - 0.03], [x, y, z - 0.11]], (t) => 0.0042 * (1 - 0.6 * t) * L, 14, 5), STEEL); H.add(turn([[0.001, -0.007], [0.0075, 0], [0.001, 0.007]], 7).translate(x, y, z - 0.11), fin(0xb03a22, 0.5)); H.add(aim(turn([[0.0075, 0], [0.0065, 0.022], [0.004, 0.026]], 8, 'y'), [-0.146, 0.044, z], [-0.05, 1, -0.05]), IRON); } }),
  hood: (w, c) => w.head((H) => { // scales cut out of tyres, lapped like a roof, spread like a cobra's neck
    for (let r = 0; r < 4; r++) { const n = 13 - r, q = r / 3; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, a = PI + u * 2.0, sd = Math.abs(Math.sin(a)), R = 1.03 + q * (0.2 + 0.34 * sd * sd), y = 0.012 - q * (0.1 + 0.05 * sd), p = shell(a, 0, R), nx = Math.sin(a), nz = Math.cos(a), W = 0.058 * (1 + q * 0.5), L = 0.06 + 0.012 * sd, dn = V(nx * (0.4 + sd * 0.12), -0.86, nz * 0.42).normalize(), sx = V(nz, 0, -nx), up = V().crossVectors(sx, dn); const rim = (r + i) % 5 === 2 ? mix(c, 0x1a1816, 0.45) : c;
      H.add(sheet((s, t) => { const x = s * 2 - 1, k = t > 0.6 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.6) / 0.42) ** 2)) : 1, o = V(p[0], y, p[2]).addScaledVector(sx, x * W * 0.5 * k).addScaledVector(dn, t * L).addScaledVector(up, -(x * x) * 0.006 + 0.004 * (i % 2)); return [o.x, o.y, o.z]; }, 4, 4), { ...RUBBER, c: rim }); if (r === 3) H.add(aim(turn([[0.0065, 0], [0.005, 0.004], [0.001, 0.005]], 6, 'y'), V(p[0], y, p[2]).addScaledVector(dn, 0.016).addScaledVector(up, 0.006).toArray(), up.toArray()), STEEL); } }
  }),

  // ---- in front of the face
  gas: (w) => w.head((H) => {
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 0.92, e = -0.1 - v * 0.72, p = shell(a, e, 1.03); return [p[0], Math.max(p[1], -0.122), p[2] + 0.034 * Math.min(1, v * 3)]; }, 18, 8), fin(0x24221f, 0.82)); H.add(loft([[0.17, 0, -0.07, 0.044, 0.036, 0.9], [0.205, 0, -0.078, 0.038, 0.032, 0.9], [0.232, 0, -0.082, 0.026, 0.022, 0.95]], { seg: 16, sub: 2 }), fin(0x2c2a26, 0.7));
    for (const s of [1, -1]) { const at = [s * 0.076, -0.078, 0.172], d = [s * 0.86, -0.12, 0.42]; H.add(aim(turn([[0.024, 0], [0.026, 0.012], [0.04, 0.016], [0.042, 0.052], [0.038, 0.057], [0.03, 0.056], [0.001, 0.056]], 18, 'y'), at, d), { ...fin(0x5d6048, 0.6, 0.35, 0.55) }); for (let i = 0; i < 3; i++) H.add(aim(turn([[0.0425, 0.022 + i * 0.01], [0.044, 0.025 + i * 0.01], [0.0425, 0.028 + i * 0.01]], 18, 'y'), at, d), IRON); H.add(tube([[s * 0.1, -0.05, 0.13], [s * 0.139, -0.03, 0.03], [s * 0.125, -0.03, -0.09], [s * 0.04, -0.03, -0.172]], 0.007, 14, 5), LEATHER); }
  }),
  weld: (w) => w.head((H) => { // a foundry's face plate, hinged at the ears
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.02, y = 0.088 - v * 0.222, k = 1 + 0.06 * Math.sin(v * PI); return [Math.sin(a) * 0.152 * k, y, Math.cos(a) * 0.182 * k + 0.02 + v * 0.016]; }, 20, 8), { ...fin(0x4a4a46, 0.5, 0.75, 0.7) }); H.add(sheet((u, v) => { const a = (u * 2 - 1) * 0.42, y = 0.05 - v * 0.05; return [Math.sin(a) * 0.162, y, Math.cos(a) * 0.194 + 0.026]; }, 10, 1), fin(0x0a0f0c, 0.12, 0.3)); for (const [y0, y1] of [[0.056, 0.05], [0, -0.006]]) H.add(sheet((u, v) => { const a = (u * 2 - 1) * 0.46; return [Math.sin(a) * 0.164, y0 + (y1 - y0) * v, Math.cos(a) * 0.196 + 0.027]; }, 10, 1), STEEL);
    for (const s of [1, -1]) { H.add(turn([[0.001, 0.012], [0.022, 0.009], [0.024, 0]].map(([a, b]) => [a, b * s]), 12).translate(s * 0.142, 0.03, 0.05), RUST); H.add(turn([[0.001, 0.008], [0.007, 0.006], [0.008, 0]].map(([a, b]) => [a, b * s]), 7).translate(s * 0.15, 0.03, 0.05), STEEL); H.add(place(rbox(0.005, 0.022, 0.082, 0.002), s * 0.1395, 0.03, 0.084, 0, s * -0.06), IRON); }
  }),
  grille: (w) => w.head((H) => { for (let i = 0; i < 7; i++) { const y = 0.062 - i * 0.026; H.add(tube(Array.from({ length: 7 }, (_, k) => { const a = (k / 6 * 2 - 1) * 0.86; return [Math.sin(a) * 0.153, y, Math.cos(a) * 0.186 + 0.016]; }), 0.0052, 12, 5), i % 3 === 1 ? RUST : STEEL); } for (const a of [-0.86, 0, 0.86]) H.add(rod([Math.sin(a) * 0.153, 0.076, Math.cos(a) * 0.186 + 0.014], [Math.sin(a) * 0.153, -0.108, Math.cos(a) * 0.186 + 0.014], 0.0072, 6), IRON); for (const s of [1, -1]) for (const y of [0.05, -0.05]) { H.add(tube([[s * 0.116, y, 0.137], [s * 0.127, y, 0.09], [s * 0.126, y - 0.002, 0.03]], 0.0045, 6, 5), LEATHER); H.add(aim(turn([[0.009, -0.004], [0.007, 0.004], [0.001, 0.005]], 7, 'y'), [s * 0.128, y - 0.002, 0.026], [s, 0, 0.1]), IRON); } }),

  // ---- on the shoulders
  tyre: (w) => { for (const s of [1, -1]) w.arm(s, (A) => { // a slice of an old crosser, tread out
    const f = (u, v, k = 0) => over(s, -1.35 + u * 2.7, -0.3 + v * 1.75, 0.113 + k);
    A.add(sheet((u, v) => f(u, v), 16, 9), RUBBER); A.add(sheet((u, v) => f(u, v, -0.012), 10, 5), fin(0x2b2119, 0.95));
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const u = (i + (j % 2 ? 0.75 : 0.3)) / 7.4, v = 0.1 + j * 0.2, p = f(u, v, 0.004), q = f(u, v, 0.05); A.add(aim(new THREE.BoxGeometry(0.027, 0.017, 0.021), p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]), j % 2 ? RUBBER : fin(0x272320, 0.95)); }
  }, 0.1); for (const s of [1, -1]) w.sling(s, LEATHER); },
  spikes: (w) => { for (const s of [1, -1]) w.arm(s, (A) => { A.add(sheet((u, v) => over(s, -1.2 + u * 2.4, -0.05 + v * 1.4, 0.106), 12, 7), LEATHER); let k = 0; for (const [b, n] of [[0.28, 3], [0.75, 4], [1.2, 3]]) for (let i = 0; i < n; i++) { const p = over(s, (i / (n - 1) - 0.5) * 1.7, b, 0.105), h = 0.052 * (0.8 + 0.4 * h1(k, 6)); A.add(aim(cone(h, 0.009, 6), p, [p[0] * 1.15, p[1], p[2]]), k++ % 3 === 1 ? RUST : STEEL); } }, 0.1); for (const s of [1, -1]) w.sling(s, LEATHER); },
  pelt: (w, c) => mantle(w, { rows: 5, cols: 17, make: (B, a, r, k) => { const d0 = 0.012 + r * 0.033, L = 0.085 + 0.03 * h1(k, 2), p = V(...yoke(a, d0, 0.016 - r * 0.001)), e = V(...yoke(a + (h1(k, 3) - 0.5) * 0.16, d0 + L * 0.9, 0.03 + 0.012 * h1(k, 5))), m = p.clone().lerp(e, 0.55).add(V(Math.sin(a) * 0.014, 0.006, -Math.cos(a) * 0.014)), f = hair(h1(k, 4) > 0.6 ? mix(c, 0xb8aa90, 0.35) : h1(k, 4) < 0.25 ? mix(c, 0x120e0a, 0.5) : c, 0.95); B.add(tube([p.toArray(), m.toArray(), e.toArray()], (t) => 0.021 * Math.pow(1 - t, 0.7) + 0.001, 4, 4), f); } }),
  ruff: (w, c) => mantle(w, { rows: 3, cols: 15, make: (B, a, r, k) => { const d0 = 0.004 + r * 0.045, p = flare(a, d0, 0.02), e = V(...flare(a, d0 + 0.13, 0.05 - r * 0.012 + 0.02 * h1(k, 2))), d = e.sub(V(...p)).normalize(); feather(B, p, d.toArray(), [Math.cos(a), 0, Math.sin(a)], 0.15 + 0.045 * h1(k, 1) + r * 0.014, 0.05, h1(k, 7) > 0.7 ? mix(c, 0x3a4450, 0.4) : c, r === 0 && k % 4 === 0 ? 0xb9ab90 : mix(c, 0x000000, 0.4), k); } }),
  knuckle: (w) => { // it grew on the Hand, in Marrow, and it was still growing when it was cut: four fingers lie over the left shoulder, a thumb over the right
    const RAW = 0x43231b, SINEW = fin(0x5d3b2c, 0.55), B0 = new THREE.Color(0x776c55), B1 = new THREE.Color(0x3b2e21), C = new THREE.Color(), grain = (k) => ({ ...fin(0x776c55, 0.62, 0, 0), c: (x, y, z) => C.copy(B0).lerp(B1, Math.min(0.85, 0.1 + 0.34 * (0.5 + 0.5 * Math.sin(x * 210 + z * 170 + k * 3)) * (0.5 + 0.5 * Math.sin(y * 90 + x * 60 + k)) + 0.75 * ss(0.121, 0.114, Math.hypot(x, y, z)))).getHex() }); // dark where it goes down into the skin
    const at = (s, a, b, r) => over(s, a, b, r), bone = (A, s, a, b0, b1, r, k, da = 0) => { // a shaft, and at either end the two knobs of a joint
      const n = 9, P = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return at(s, a + da * t, b0 + (b1 - b0) * t, 0.1165 + r * 0.55 + 0.004 * Math.sin(t * PI)); }); A.add(tube(P, (t) => r * (0.66 + 0.42 * Math.exp(-((t / 0.13) ** 2)) + 0.5 * Math.exp(-(((1 - t) / 0.15) ** 2))) * (t < 0.03 || t > 0.97 ? 0.55 : 1), 20, 9), grain(k));
      for (const [b, q, z] of [[b1, 0.72, 1], [b0, 0.5, -1]]) for (const m of [-1, 1]) { const o = at(s, a + (b === b1 ? da : 0) + m * r * 3.6, b + z * 0.02, 0.1165 + r * 0.72); A.add(new THREE.SphereGeometry(r * q, 9, 6).translate(...o), grain(k + m)); }
    };
    const skin = (A, s, a0, a1, b0, b1) => { const f = (u, v, r) => at(s, a0 + (a1 - a0) * u, b0 + (b1 - b0) * v + 0.07 * Math.sin(u * 17 + s) * (v - 0.5), r), n = 10, rim = [...Array.from({ length: n }, (_, i) => [i / n, 0]), ...Array.from({ length: n }, (_, i) => [1, i / n]), ...Array.from({ length: n }, (_, i) => [1 - i / n, 1]), ...Array.from({ length: n }, (_, i) => [0, 1 - i / n])];
      A.add(sheet((u, v) => f(u, v, 0.1155 + 0.0016 * Math.sin(v * 31 + u * 9)), 18, 12), { ...fin(RAW, 0.5), c: (x, y, z) => mix(RAW, 0x1b0f0b, 0.35 + 0.35 * Math.sin(x * 130 + z * 90)) }); A.add(sheet((u, v) => f(...rim[Math.round(u * rim.length) % rim.length], 0.1155 - v * 0.014), rim.length, 1), fin(0x2a1610, 0.6)); };
    w.arm(1, (A) => { skin(A, 1, -1.16, 1.16, 0.0, 1.12); for (let i = 0; i < 4; i++) { const a = -0.86 + i * 0.575, l = [0.02, 0.09, 0.06, -0.04][i], r = [0.0155, 0.0175, 0.0165, 0.014][i]; bone(A, 1, a, 0.02, 0.88 + l, r, i, 0.03 * (i - 1.5)); bone(A, 1, a * 1.05, 0.99 + l, 1.36 + l * 1.3, r * 0.82, i + 7); } for (const b of [0.3, 0.62]) A.add(tube(Array.from({ length: 13 }, (_, i) => { const a = -1.14 + i * 0.19; return at(1, a, b, 0.1165 + 0.0205 * Math.max(0, Math.cos((a + 0.86) / 0.575 * 2 * PI)) ** 0.7 + 0.002); }), 0.0026, 44, 5), SINEW); }, 0.1);
    w.arm(-1, (A) => { skin(A, -1, -0.62, 0.62, 0.02, 0.98); bone(A, -1, -0.06, 0.03, 0.74, 0.021, 4, 0.06); bone(A, -1, 0.0, 0.88, 1.28, 0.0175, 5, 0.03); for (const b of [0.26, 0.56]) A.add(tube([-0.6, -0.34, -0.17, 0, 0.17, 0.34, 0.6].map((a) => at(-1, a, b, 0.1175 + 0.031 * Math.max(0, 1 - (a / 0.36) ** 2) ** 0.7)), 0.0028, 26, 5), SINEW); }, 0.1); for (const s of [1, -1]) w.sling(s, fin(0x3a261c, 0.7));
  },
  plank: (w) => w.pack(0.075, (B) => { // off a barricade: red and white, somebody's boot print
    const W = 0.6, H = 0.12, y0 = 0.17, z0 = -0.196, bend = (x) => z0 + x * x * 0.42, n = 9, sl = 0.05; for (let i = -1; i <= n; i++) B.add(sheet((u, v) => { const y = (v - 0.5) * H, x = Math.min(W / 2, Math.max(-W / 2, -W / 2 + ((i + u) / n) * W + (0.5 - v) * sl)); return [x, y0 + y, bend(x) - 0.0065]; }, 2, 3), i % 2 ? fin(0xc9c0aa, 0.72, 0, 0.3) : fin(0x9c2a1c, 0.68, 0, 0.35));
    B.add(sheet((u, v) => { const x = (u - 0.5) * W; return [x, y0 + (v - 0.5) * H, bend(x) + 0.0065]; }, 10, 1), fin(0x5a452e, 0.9)); for (const [v0, v1] of [[0.5, 0.5], [-0.5, -0.5]]) B.add(sheet((u, v) => { const x = (u - 0.5) * W; return [x, y0 + v0 * H, bend(x) + (v * 2 - 1) * 0.0065]; }, 10, 1), fin(0x5a452e, 0.9)); for (const s of [1, -1]) B.add(sheet((u, v) => [s * W / 2, y0 + (u - 0.5) * H, bend(W / 2) + (v * 2 - 1) * 0.0065], 1, 1), fin(0x5a452e, 0.9));
    for (const s of [1, -1]) { B.add(turn([[0.001, -0.006], [0.02, -0.004], [0.022, 0.002]], 12, 'z').translate(s * 0.245, y0, bend(0.245) - 0.009), fin(0xc8641a, 0.25, 0.1, 0, 0.5)); B.add(tube([[s * 0.13, y0 + 0.03, bend(0.13) + 0.004], [s * 0.13, 0.225, -0.1], [s * 0.125, 0.2, 0.05]], 0.0085, 10, 6), LEATHER); B.add(tube([[s * 0.1, y0 - 0.04, bend(0.1) + 0.004], [s * 0.1, 0.07, -0.13]], 0.0085, 6, 6), IRON); }
  }),

  // ---- on the back
  spanner: (w) => w.pack(0.095, (B) => { // two hands and a foot on the bar to use it
    const L = 0.7, f = fin(0x5a5852, 0.42, 0.9, 0.4), K = new Mold(), t = 0.011; K.add(loft([[-L * 0.4, 0, 0, 0.017, t * 0.8, 0.7], [L * 0.34, 0, 0, 0.022, t * 0.8, 0.7]], { axis: 'y', seg: 10, sub: 2 }), f);
    const jaw = (cy, flip) => { const N = 22; for (const z of [t, -t]) K.add(sheet((u, v) => { const a = flip * (PI / 2) + 0.62 + u * (2 * PI - 1.24), r = 0.028 + v * 0.036; return [Math.cos(a) * r * 1.02, cy + Math.sin(a) * r, z]; }, N, 1), f); for (const r of [0.028, 0.064]) K.add(sheet((u, v) => { const a = flip * (PI / 2) + 0.62 + u * (2 * PI - 1.24); return [Math.cos(a) * r * 1.02, cy + Math.sin(a) * r, (v * 2 - 1) * t]; }, N, 1), f); }; jaw(L * 0.41, 1);
    K.add(turn([[0.024, -t], [0.05, -t], [0.05, t], [0.024, t], [0.024, -t]], 18, 'z').translate(0, -L * 0.43, 0), f); for (const g of K.parts) { g.rotateZ(0.62).translate(-0.02, 0.045, -0.208); for (const k of ['color', 'aSurf']) g.deleteAttribute(k); B.add(g, f); }
    for (const y of [0.12, -0.05]) { const x = -0.02 - (y - 0.045) * Math.tan(0.62); B.add(place(rbox(0.058, 0.026, 0.05, 0.008), x, y, -0.196, 0, 0, 0.62), LEATHER); }
  }),
  bottles: (w, c) => w.pack(0.076, (B) => { for (const s of [1, -1]) { const x = s * 0.066, z = -0.214, f = fin(s > 0 ? c : mix(c, 0x9a9484, 0.3), 0.5, 0.35, 0.5); B.add(turn([[0.001, -0.205], [0.042, -0.198], [0.056, -0.18], [0.057, 0.07], [0.049, 0.1], [0.022, 0.12], [0.014, 0.122], [0.014, 0.136], [0.001, 0.137]], 18, 'y').translate(x, 0.035, z), { ...f, c: (q, y) => (y > 0.06 && y < 0.09 ? 0xc9c0aa : f.c) }); B.add(turn([[0.001, -0.007], [0.018, -0.006], [0.02, 0], [0.018, 0.006], [0.001, 0.007]], 10).translate(x + s * 0.018, 0.165, z), fin(0xa8842e, 0.4, 0.8, 0.3)); B.add(rod([x, 0.165, z], [x + s * 0.018, 0.165, z], 0.006, 6), IRON); } B.add(tube([[0.058, 0.17, -0.208], [0.02, 0.2, -0.215], [-0.02, 0.2, -0.215], [-0.058, 0.17, -0.208]], 0.006, 12, 6), fin(0x8a6a34, 0.4, 0.85, 0.3)); for (const y of [-0.06, 0.055]) B.add(sheet((u, v) => { const a = (u * 2 - 1), x = a * 0.112; return [x * 1.18, y + (v - 0.5) * 0.026, -0.168 - 0.106 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 5)), 0.4)]; }, 18, 1), IRON); B.add(place(rbox(0.21, 0.24, 0.012, 0.004), 0, 0.0, -0.163), IRON);
    B.add(tube([[0.0, 0.2, -0.215], [0.08, 0.225, -0.18], [0.15, 0.19, -0.07], [0.13, 0.13, 0.07]], 0.0085, 18, 6), DARK); }),
  cape: (w, c) => { const rag = (u) => 0.86 + 0.14 * h1(Math.floor(u * 11), 3) - (h1(Math.floor(u * 11), 9) > 0.7 ? 0.16 : 0);
    w.back((B) => { B.add(sheet((u, v) => { const p = yoke((u * 2 - 1) * 1.75, 0.006 + v * 0.075, 0.03 + 0.008 * Math.sin(u * 23) * v); return p; }, 26, 5), fin(mix(c, 0x1a1510, 0.18), 0.94)); B.add(turn([[0.001, 0.008], [0.017, 0.005], [0.019, 0]], 10, 'z').translate(0.05, 0.14, 0.125), STEEL); }, 'neck');
    w.fly({ part: 'back', at: [0, 0.165, -0.132], dir: [0, -0.985, -0.17], len: 0.66, soft: 24, most: 1.4, droop: 0.7, w: 6.5, clear: -0.02 }, (G) => G.add(sheet((u, v) => { const x = u * 2 - 1, L = 0.66 * rag(u), y = 0.185 - v * L, W = 0.2 + v * 0.15 + 0.012 * Math.sin(v * 5), fold = 0.033 + Math.sin(x * 9.5 + 0.6) * 0.016 * (0.35 + v) + 0.012 * v * Math.sin(v * 9 + x * 2) + Math.sin(x * 21) * 0.004; return [x * W, y - Math.abs(x) ** 3 * 0.02, -0.162 - v * L * 0.17 + fold + Math.abs(x) ** 2.4 * 0.075 * (1 - v * 0.6)]; }, 33, 14), { ...fin(c, 0.95), c: (x, y) => { const k = 0.5 + 0.5 * Math.sin(x * 60 + y * 9) * Math.sin(y * 31); return y < -0.34 + 0.05 * Math.sin(x * 40) ? mix(c, 0x1c1712, 0.5) : mix(c, 0x1c1712, 0.12 + 0.16 * k); } })); },
  coat: (w, c) => { const f = { ...fin(c, 0.92), c: (x, y, z) => mix(c, 0x241c14, 0.1 + 0.2 * h1(Math.round(x * 30), Math.round(z * 14 + y * 9))) };
    w.back((B) => { B.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.5, p = yoke(a, 0.004 + Math.min(1, v * 1.12) * 0.15, 0.006 + 0.018 * Math.sin(Math.min(1, v * 1.12) * 2.4)), k = Math.max(0, v - 0.62) / 0.38; return [p[0] * (1 - 0.1 * k), p[1] - 0.012 * k, p[2] + 0.052 * k * k * Math.cos(a)]; }, 26, 9), f); // the hem lies down on the back, so nobody looks in under it
      for (const s of [1, -1]) B.add(sheet((u, v) => { const a = s * (0.12 + u * 1.75), p = yoke(a, 0.0, 0.004 + v * 0.012); return [p[0], p[1] + v * 0.044 - 0.006, p[2]]; }, 10, 3), f); }, 'neck'); // storm flap and a turned-up collar
    w.fly({ part: 'hips', at: [0, 0.055, -0.115], dir: [0, -0.42, -0.9], len: 0.56, soft: 20, most: 1.8, droop: 0.35, w: 6, clear: null, floor: -0.3 }, (G) => { for (const s of [1, -1]) G.add(sheet((u, v) => { const x = s * (0.05 * v + u * (0.19 + v * 0.1)), L = 0.56 * (0.88 + 0.12 * h1(Math.floor(u * 6), s + 2)), side = Math.max(0, u - 0.55) / 0.45, d = u * u * 0.2 * v; return [x, 0.075 - v * L * 0.42 - side * side * 0.05 * (1 - v) + 0.012 * Math.sin(u * 11 + v * 3) - d * 0.86, -0.105 - v * L * 0.9 + side * side * 0.09 * (1 - v) + d * 0.5]; }, 13, 12), { ...f, c: (x, y, z) => (z < -0.5 ? mix(c, 0x1c1712, 0.5) : mix(c, 0x241c14, 0.12 + 0.16 * h1(Math.round(x * 24), Math.round(z * 12)))) }); }); },
  hump: (w, c) => w.back((B) => { // a shell off a racing sidecar, cut down: blunt behind the helmet, thin at the belt. A beaded rim, a rib down the middle, louvres, and four straps
    const Y0 = 0.304, Y1 = -0.045, base = -0.064, f = fin(c, 0.5, 0.12, 0.62), tall = (v) => 0.112 * Math.min(1, 0.6 + 3.2 * v) ** 0.8 * (1 - ss(0.16, 1.02, v)) ** 0.85 + 0.004, wide = (v) => 0.036 + 0.054 * (1 - ss(0.25, 1.05, v)) * (0.86 + 0.14 * ss(0, 0.16, v));
    const at = (u, v, h = 0) => { const a = u * 2 - 1, q = Math.sign(a) * Math.abs(a) ** 0.9 * (PI / 2), e = Math.cos(q) ** 0.78, W = wide(v) + h; return [Math.sin(q) * W, Y0 + (Y1 - Y0) * v + 0.016 * e * (1 - Math.min(1, v * 8)), base - (tall(v) + h) * e]; };
    B.add(sheet((u, v) => at(u, v), 26, 26), { ...f, c: (x, y, z) => mix(c, 0x2a201a, 0.1 + 0.3 * h1(Math.round(x * 60), Math.round(y * 45)) * ss(0.1, -0.05, y)) }); for (const s of [1, -1]) B.add(sheet((u, v) => at(0.5 + s * (0.125 + (u - 0.5) * 0.052), 0.02 + v * 0.94, 0.0022), 2, 24), { ...fin(0xb3a98c, 0.6, 0, 0.6) });
    B.add(sheet((u, v) => { const p = at(1 - u, 0); return [p[0] * (1 - v * 0.98), p[1] - v * v * 0.012, base + (p[2] - base) * (1 - v * 0.98)]; }, 22, 5), { ...f, c: mix(c, 0x14110e, 0.35) }); // its nose, dished to clear the helmet
    B.add(sheet((u, v) => { const y = 0.02 + v * 0.93, p = at(0.5, y), k = 0.006 * Math.sin(u * PI) ** 0.7 * Math.min(1, v * 12, (1 - v) * 9); return [(u - 0.5) * 0.015, p[1], p[2] - k + 0.0004]; }, 6, 22), { ...f, c: mix(c, 0x14110e, 0.2) });
    B.add(tube(Array.from({ length: 41 }, (_, i) => { const t = i / 40, v = Math.abs(t * 2 - 1), p = at(t < 0.5 ? 0 : 1, 1 - v); return [p[0] * (t === 0.5 ? 0 : 1), p[1], base + 0.001]; }).reverse(), 0.0036, 60, 5), IRON);
    for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const v = 0.09 + i * 0.155, p = at(s > 0 ? 0.985 : 0.015, v, 0.0004); B.add(turn([[0.0004, 0.0022], [0.003, 0.0014], [0.0038, 0]], 6, 'z').rotateY(s * 1.35).translate(...p), STEEL); }
      for (let i = 0; i < 3; i++) { const v = 0.3 + i * 0.075, a = [0.8, 0.86, 0.92].map((q) => at(s > 0 ? q : 1 - q, v, 0.0012)), b = [0.8, 0.86, 0.92].map((q) => at(s > 0 ? q : 1 - q, v + 0.034, 0.0012)); B.add(sheet((u, q) => { const j = Math.round((s > 0 ? u : 1 - u) * 2), k = j === 1 ? q : 0.12 + q * 0.76; return a[j].map((m, d) => m + (b[j][d] - m) * k); }, 2, 1), DARK); } } // louvres, to let the heat out
    for (const v of [0.2, 0.72]) B.add(sheet((u, q) => { const p = at(u, v + (q - 0.5) * 0.048, 0.0022); return p; }, 22, 1), LEATHER); B.add(place(rbox(0.03, 0.026, 0.006, 0.003), 0.052, at(0.79, 0.2)[1], at(0.79, 0.2)[2] - 0.004, 0, 0.72), STEEL);
    for (const s of [1, -1]) { const p = at(s > 0 ? 1 : 0, 0.72); B.add(tube([[p[0], p[1], base + 0.004], [s * 0.1, p[1] + 0.01, base + 0.016], [s * 0.138, p[1] + 0.026, base + 0.058]], 0.0055, 8, 5), LEATHER); }
  }),
  spine: (w) => { w.pack(0.06, (B) => { for (let i = 0; i < 7; i++) { const y = 0.215 - i * 0.052, z = -0.146 - 0.022 * Math.sin(i / 6 * PI), h = 0.05 + 0.045 * Math.sin((i + 0.8) / 7 * PI); B.add(place(loft([[-0.02, 0, 0, 0.026, 0.014, 0.8], [0, 0, 0, 0.034, 0.02, 0.8], [0.02, 0, 0, 0.026, 0.014, 0.8]], { axis: 'y', seg: 10, sub: 1 }), 0, y, z + 0.006), BONE); B.add(aim(cone(h, 0.0145, 7).scale(0.62, 1, 1.35), [0, y, z - 0.008], [0, -0.42, -1]), { ...BONE, c: (a, b, q) => (q < z - 0.05 ? 0xd2c6a8 : 0x9c8c6a) }); for (const s of [1, -1]) B.add(tube([[s * 0.022, y, z + 0.004], [s * 0.062, y + 0.004, z + 0.002], [s * 0.082, y - 0.016, z + 0.018]], (t) => 0.0078 * (1 - 0.6 * t), 6, 5), BONE); } }); },

  // ---- round the neck and across the chest
  chain: (w) => w.sash(0.72, 0.013, (at, out, along, i) => { const g = new THREE.TorusGeometry(0.0135, 0.0044, 4, 7); g.scale(1, 1.5, 1); return [g, i % 2, i % 5 === 0 ? RUST : STEEL]; }, 0.0262),
  rope: (w) => { for (const [o, r] of [[-0.018, 0.0115], [0.004, 0.0125], [0.025, 0.011]]) w.loop(0.72, o, r, ROPE); },
  scarf: (w, c) => { const b = mix(c, 0xcabb98, 0.72), stripe = (q) => (Math.floor(q * 15) % 2 ? b : c);
    w.neck((T) => { for (let i = 0; i < 3; i++) T.add(loft([[-0.014 + i * 0.022, 0, 0, 0.092 - i * 0.006, 0.097 - i * 0.006, 1], [0.002 + i * 0.022, 0, 0.003, 0.108 - i * 0.007, 0.112 - i * 0.006, 1], [0.018 + i * 0.022, 0, 0, 0.09 - i * 0.006, 0.094 - i * 0.006, 1]], { axis: 'y', seg: 20, sub: 2 }).rotateZ((i - 1) * 0.1), { ...fin(c, 0.97), c: (x, y, z) => stripe((Math.atan2(x, z) / 6.283 + 1) * 1.4) }); });
    w.fly({ part: 'back', at: [-0.05, 0.215, -0.108], dir: [-0.04, -0.98, -0.2], len: 0.62, soft: 17, most: 1.7, droop: 0.6, w: 7.5, clear: 0.03 }, (G) => { for (const [x0, L, k] of [[-0.05, 0.62, 0], [-0.02, 0.45, 1]]) G.add(ribbon((u, v) => [x0 + (u - 0.5) * 0.066 + Math.sin(v * 6 + k) * 0.012, 0.232 - v * L * 0.97, -0.101 - 0.035 * Math.min(1, v * 6) - v * L * 0.2 + Math.sin(u * PI) * 0.006 - k * 0.008], 20, 3), { ...fin(c, 0.97), c: (x, y) => stripe((0.232 - y) * 1.6) }); }); },

  // ---- on the belt
  tools: (w) => w.hips((B) => {
    for (const [x, z, r, a, b, d] of [[0.155, -0.07, 0.62, 0.075, 0.085, 0.036], [-0.05, -0.148, 0, 0.09, 0.07, 0.036]]) { B.add(place(rbox(a, b, d, 0.01), x, 0.0, z, 0, PI - r * 1.6, 0), LEATHER); B.add(place(rbox(a * 1.04, b * 0.42, d * 1.12, 0.008), x, 0.026, z, 0, PI - r * 1.6, 0), fin(0x33210f, 0.8)); }
    const bar = (x, z, L, kind, tilt) => { const p = (q, dx = 0) => [x + dx + tilt * q, 0.035 - q, z - q * 0.12]; B.add(rod(p(0), p(L), 0.0068, 6), kind ? fin(0x6b4a2a, 0.85) : STEEL); if (kind) B.add(place(rbox(0.082, 0.026, 0.026, 0.005), ...p(L), 0, 0.3, 0), IRON); else B.add(turn([[0.009, -0.006], [0.0185, -0.006], [0.0185, 0.006], [0.009, 0.006], [0.009, -0.006]], 12, 'z').translate(...p(L + 0.012)), STEEL); };
    bar(0.055, -0.155, 0.17, 0, 0.1); bar(0.085, -0.146, 0.14, 0, 0.16); bar(0.02, -0.16, 0.12, 0, 0.03); bar(-0.135, -0.1, 0.19, 1, -0.12);
  }),
  pots: (w) => { w.fly({ part: 'hips', at: [0.09, 0.02, -0.14], dir: [0, -0.8, -0.6], len: 0.24, soft: 34, w: 11, z: 0.3, clear: null, floor: -0.42 }, (G) => { const tin = fin(0x8b887e, 0.4, 0.85, 0.35), soot = fin(0x1c1917, 0.75, 0.4, 0.3); // a kettle and a pan: dinner is where you stop
    G.add(rod([0.09, 0.03, -0.13], [0.095, -0.03, -0.19], 0.004, 5), ROPE); G.add(aim(turn([[0.001, 0], [0.058, 0], [0.063, 0.02], [0.056, 0.062], [0.032, 0.075], [0.012, 0.079], [0.012, 0.09], [0.001, 0.092]], 18, 'y'), [0.098, -0.095, -0.205], [0.12, 1, 0.2]), { ...tin, c: (x, y) => (y < -0.075 ? 0x2a2522 : 0x8b887e) }); G.add(tube([[0.05, -0.05, -0.2], [0.065, 0.012, -0.19], [0.125, 0.018, -0.19], [0.152, -0.04, -0.2]], 0.004, 12, 5), IRON); G.add(tube([[0.15, -0.07, -0.21], [0.178, -0.05, -0.215], [0.195, -0.02, -0.22]], (t) => 0.011 - t * 0.005, 8, 6), tin);
    G.add(turn([[0.001, 0], [0.068, 0], [0.08, 0.03], [0.077, 0.03], [0.066, 0.004], [0.001, 0.004]], 20, 'z').rotateY(0.25).translate(-0.02, -0.12, -0.215), soot); G.add(rod([-0.02, -0.045, -0.205], [-0.012, 0.045, -0.15], 0.0065, 6), IRON); }); },
};

// ---- putting it on ---------------------------------------------------------------
const PART = { head: 'head', back: 'spine_03', neck: 'neck_01', hips: 'pelvis' };
export const flyBones = (look) => worn(look).reduce((n, [id]) => n + (FLIES[id] || 0) * 2, (suitOf(look)?.fly || 0) * 2);
const FLIES = { dreads: 1, tail: 1, feathers: 1, topknot: 1, cape: 1, coat: 1, scarf: 1, pots: 1 };

// kit: the Kit of rider.js; frames: { head, back, neck, hips } as matrices into the bind pose
export function bench({ kit, D, J, frames, section, cap }) {
  const chains = [], own = !!D.town, sit = (n, bone, hang) => { if (own) for (const g of kit.list.slice(n)) g.userData = { ...g.userData, sits: [bone, hang] }; }, put = (part, fn, hang) => { const n = kit.list.length; kit.on(PART[part], frames[part], fn); if (part === 'back' || part === 'hips') sit(n, PART[part], hang); }; // it lies on that spot of the back again once its rider stands (physique.js, resat)
  const ring = (tilt) => { const up = J.neck_01.clone().sub(J.spine_03).normalize(); return section(J.spine_03.clone().addScaledVector(up, 0.07), up.clone().multiplyScalar(tilt).add(V(-0.69, 0, 0)).normalize(), ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01']); };
  return {
    // a back slopes away to the belt: what is carried on it leans with it
    pack: (sink, fn, y = 0.1, k = 0.2) => { const n = kit.list.length; kit.on('spine_03', frames.back.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, sink)).multiply(new THREE.Matrix4().makeRotationX(-k)).multiply(new THREE.Matrix4().makeTranslation(0, -y, 0)), fn); sit(n, 'spine_03'); },
    chains, head: (fn) => put('head', fn), back: (fn, hang) => put('back', fn, hang), neck: (fn) => put('neck', fn), hips: (fn) => put('hips', fn),
    arm: cap, // (s, fn, r, lift) => a pad on that shoulder, see Kit.cap
    // the strap that holds it, round the arm. at: how far down it; gap: what is worn under it
    sling: (s, f, at = 0.42, gap = 0.003) => { const q = s > 0 ? 'l' : 'r', a = J[`upperarm_${q}`], d = J[`lowerarm_${q}`].clone().sub(a); kit.strap(a.clone().addScaledVector(d, at), d, [`upperarm_${q}`, `clavicle_${q}`, `lowerarm_${q}`], 0.026, 0.005, f, gap); },
    fly: (spec, fn) => {
      const K = new Mold(); fn(K); const at = V(...spec.at), dir = V(...spec.dir).normalize(), F = frames[spec.part], bone = PART[spec.part], g = mergeGeometries(K.parts.map((p) => { if (!(p.index.array instanceof Uint32Array)) p.setIndex(new THREE.BufferAttribute(Uint32Array.from(p.index.array), 1)); return p; })), P = g.attributes.position, n = P.count, along = new Float32Array(n), p = V();
      for (let i = 0; i < n; i++) along[i] = p.fromBufferAttribute(P, i).sub(at).dot(dir) / spec.len; g.applyMatrix4(F);
      const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = D.bi[bone]; sw[i * 4] = 255; } const list = kit.list.length; kit.push(g, si, sw);
      if (spec.part === 'back' || spec.part === 'hips') sit(list, bone, spec.part === 'back' ? 'neck' : V(...spec.at).applyMatrix4(F)); const k = F.elements, scale = Math.hypot(k[0], k[1], k[2]); chains.push({ ...spec, bone, along, list, at: at.applyMatrix4(F), rest: dir.transformDirection(F), len: spec.len * scale });
    },
    // links or strands along a loop from one shoulder to the other hip, wherever the leathers really are
    sash: (tilt, off, make, step) => { const L = ring(tilt); if (!L) return; const C = new THREE.CatmullRomCurve3(L.pts.map((q, i) => q.clone().addScaledVector(L.out[i], off)), true), n = Math.round(C.getLength() / step), q = V(), t = V(), o = V(); for (let i = 0; i < n; i++) { const u = i / n; C.getPointAt(u, q); C.getTangentAt(u, t); const k = Math.round(u * L.pts.length) % L.pts.length; o.copy(q).sub(L.c).addScaledVector(t, -o.dot(t)); o.addScaledVector(t, -o.dot(t)).normalize(); const [g, turnIt, f] = make(q, o, t, i), x = V().crossVectors(t, o); g.applyMatrix4(turnIt ? new THREE.Matrix4().makeBasis(o, t, x.negate()) : new THREE.Matrix4().makeBasis(x, t, o)); g.translate(q.x, q.y, q.z); const K = new Mold(); K.add(g, f); const m = g.attributes.position.count, si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4); for (let v = 0; v < m; v++) for (let c = 0; c < 4; c++) { si[v * 4 + c] = L.si[k][c]; sw[v * 4 + c] = L.sw[k][c]; } kit.push(K.parts[0], si, sw); } },
    loop: (tilt, shift, r, f) => { const L = ring(tilt); if (!L) return; const N = L.pts.length, up = J.neck_01.clone().sub(J.spine_03).normalize(), ax = up.multiplyScalar(tilt).add(V(-0.69, 0, 0)).normalize(), pts = L.pts.map((q, i) => q.clone().addScaledVector(L.out[i], 0.014 + r * 0.4).addScaledVector(ax, shift)), seg = 72, rad = 6, C = new THREE.CatmullRomCurve3(pts, true), g = new THREE.TubeGeometry(C, seg, r, rad, true), m = g.attributes.position.count, si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4); const all = {}; for (let k = 0; k < N; k++) for (let c = 0; c < 4; c++) all[L.si[k][c]] = (all[L.si[k][c]] || 0) + L.sw[k][c] / N;
      const tied = L.si.map((ids, k) => { const o = {}; for (const b in all) o[b] = all[b] * 0.65; for (let c = 0; c < 4; c++) o[ids[c]] += L.sw[k][c] * 0.35; const e = Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 4), t = e.reduce((x, y) => x + y[1], 0); return e.map(([b, w]) => [+b, Math.round((w / t) * 255)]); }); // a rope moves as one
      for (let v = 0; v < m; v++) { const e = tied[Math.round((Math.floor(v / (rad + 1)) / seg) * N) % N]; e.forEach(([b, w], c) => { si[v * 4 + c] = b; sw[v * 4 + c] = w; }); } const K = new Mold(); K.add(g, { ...f, c: (x, y, z) => mix(f.c, 0x2e2416, 0.18 + 0.3 * (0.5 + 0.5 * Math.sin((x + y + z) * 190))) }); kit.push(K.parts[0], si, sw); },
  };
}
export function dress(look, o) {
  const w = bench(o), S = suitOf(look), top = LIDS[look?.lid]?.top || 1, d = S?.deep || 0, B = o.frames.back.clone(), scaled = (m, k) => m.clone().scale(V(k, k, k));
  const bulky = bench({ ...o, frames: { ...o.frames, back: B.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -d)) } }), tall = top > 1 ? bench({ ...o, frames: { ...o.frames, head: scaled(o.frames.head, top) } }) : w; // over a thicker suit, a bigger dome
  for (const q of [bulky, tall]) q.chains.length = 0;
  for (const [id, c] of worn(look)) { const s = WEAR[id]?.slot, q = s === 'lid' ? tall : d && s !== 'face' && s !== 'belt' && s !== 'neck' ? bulky : w, n = q.chains.length; BUILD[id]?.(q, c ?? WEAR[id]?.colour ?? 0x3a3026, o.colors); if (q !== w) w.chains.push(...q.chains.splice(n)); }
  if (look?.band) for (const s of [1, -1]) band(o, s, look.band, S?.sleeve || 1);
  return w.chains;
}
// cloth wound twice round the upper arm: who rides with whom
function band({ kit, J }, s, colour, thick) {
  const [a, b] = s > 0 ? ['upperarm_l', 'lowerarm_l'] : ['upperarm_r', 'lowerarm_r'], d = J[b].clone().sub(J[a]), R = 0.0575 * thick, F = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.clone().normalize())).setPosition(J[a].clone().addScaledVector(d, 0.56));
  kit.on(a, F, (A) => A.add(turn([[R * 0.98, -0.034], [R * 1.05, -0.028], [R * 1.01, -0.012], [R * 1.06, 0.004], [R * 1.02, 0.016], [R * 1.07, 0.027], [R * 0.97, 0.034]], 18), fin(colour, 0.95, 0, 0.42, 0.16)));
}
// what of it can be worn together with this suit and this lid
export function fits(look, id) {
  const slot = WEAR[id]?.slot, L = LIDS[look?.lid], q = suitOf(look)?.fits?.[slot]; if (!slot) return false;
  if (slot === 'lid') return !L || L.top > 0 || (id === 'feathers' || id === 'dreads') && !L.top && look.lid !== 'power' && look.lid !== 'mask'; if (slot === 'face') return !L || !!L.face;
  return q === undefined ? true : q !== false && q.includes(id);
}
export const worn = (look) => (look?.wear || []).filter(([id]) => fits(look, id));

// Hair and cloth. Every chain is two bones that follow the head, the back or the
// hips and turn to where the wind and their own weight take them. All in the
// bike's space, so leaning swings them too.
const _p = V(), _r = V(), _t = V(), _n = V(), _q = new THREE.Quaternion(), noise = (t, k) => Math.sin(t * 1.7 + k) * 0.5 + Math.sin(t * 3.1 + k * 2.3) * 0.32 + Math.sin(t * 5.3 + k * 4.1) * 0.18;
export class Fly {
  // map: figure() of another body, or null; first: index of the first extra bone
  constructor(chains, bones, J0, map, outward, small = outward) { // small: the same for the small of the back
    this.t = h1(chains.length, 5) * 50; this.outward = outward; this.small = small; // away from the back, bind pose
    this.L = chains.map((c, i) => { const m = map?.[c.bone], at = m ? m.put(c.at.clone()) : c.at, jp = m ? m.j : J0[c.bone]; const rest = m ? c.rest.clone().applyMatrix4(m.A) : c.rest.clone(), len = c.len * rest.length(); rest.normalize(); return { c, a: bones[i * 2], b: bones[i * 2 + 1], at, rest, len, off: at.clone().sub(jp), mid: at.clone().addScaledVector(rest, len * 0.45), d: null, v: V(), e: V(), u: V(), k: i * 7.7 }; });
  }

  // tell the kit's corners which of the bones they hang on: base = index of the first
  bind(g, base, starts) { const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; this.L.forEach((l, i) => { const s0 = starts[l.c.list]; l.c.along.forEach((t, n) => { const v = s0 + n, w0 = 1 - ss(0, 0.14, t), wb = ss(0.3, 0.72, t), a = Math.round(w0 * 255), b = Math.round((1 - w0) * wb * 255); SI.setXYZW(v, SI.getX(v), base + i * 2, base + i * 2 + 1, 0); SW.array.set([a, 255 - a - b, b, 0], v * 4); }); delete l.c.along; }); SI.needsUpdate = SW.needsUpdate = true; }

  // their rider stands up: where they hang from has moved along with the back (physique.js, resat)
  moved(M, starts, skel, base) { this.L.forEach((l, i) => { const m = M.get(starts[l.c.list]); if (!m) return; l.off.sub(l.at); l.at.applyMatrix4(m); l.off.add(l.at); l.rest.transformDirection(m); l.mid.copy(l.at).addScaledVector(l.rest, l.len * 0.45); l.d = null; skel.boneInverses[base + i * 2].makeTranslation(-l.at.x, -l.at.y, -l.at.z); skel.boneInverses[base + i * 2 + 1].makeTranslation(-l.mid.x, -l.mid.y, -l.mid.z); }); }

  // off the machine: there is no saddle under a coat, so it may hang straight down. Whoever walks steps and places it himself
  afoot(r) { for (const l of this.L) if (l.c.floor != null) l.c = { ...l.c, floor: null, clear: 0.05 }; for (let i = 0; i < 60; i++) this.step(r, 0.05, 0); this.place(r); }

  // V speed, lean and its rate (rad/s), + left
  step(r, dt, speed, lean = 0, rate = 0) {
    this.t += Math.min(dt, 0.1) * (0.6 + Math.min(1.6, speed / 22)); const h = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(h / 0.012)), q = h / n, back = r.bones.spine_03.quaternion, low = r.bones.spine_01.quaternion; // the tips fall over the lower back
    for (const l of this.L) {
      const c = l.c, P = r.bones[c.bone], blow = Math.min(c.most ?? 9, (speed / c.soft) ** 2), gust = (0.03 + 0.1 * Math.min(1, speed / 30)) * (c.stiff ? 0.5 : 1); _t.set(Math.sin(lean * 0.3), -Math.cos(lean * 0.3), -blow); _t.normalize();
      _t.x += noise(this.t * 2, l.k) * gust; _t.y += noise(this.t * 2.3, l.k + 9) * gust * 0.8; _r.copy(l.rest).applyQuaternion(P.quaternion); if (c.stiff) _t.lerp(_r, c.stiff); _t.normalize(); this.clear(c, _t, back);
      if (!l.d) { l.d = _t.clone(); l.e.copy(_t); }
      const W = c.w || 8, Z = c.z || 0.6; for (let i = 0; i < n; i++) { l.v.x -= rate * q * (c.stiff ? 0.6 : 1.6); l.v.addScaledVector(_p.subVectors(_t, l.d), W * W * q).multiplyScalar(Math.max(0, 1 - 2 * Z * W * q)); l.d.addScaledVector(l.v, q).normalize(); const W2 = W * 0.72; l.u.addScaledVector(_p.subVectors(l.d, l.e).setY(l.d.y - l.e.y - (c.droop || 0) * (0.6 + 0.4 * noise(this.t * 1.3, l.k + 4))), W2 * W2 * q).multiplyScalar(Math.max(0, 1 - 2 * Z * 0.8 * W2 * q)); l.e.addScaledVector(l.u, q).normalize(); }
      this.clear(c, l.d, back); this.clear(c, l.e, low, 0.7, this.small);
    }
  }

  // nothing goes through the back it lies on, or the seat under it
  clear(c, d, back, k = 1, out = this.outward) { if (c.clear != null) { _n.copy(out).applyQuaternion(back); const o = d.dot(_n); if (o < c.clear * k) d.addScaledVector(_n, c.clear * k - o).normalize(); } if (c.floor != null && (d.y < c.floor || d.z > -0.5)) { d.y = Math.max(d.y, c.floor); d.x = Math.max(-0.35, Math.min(0.35, d.x)); d.z = -Math.sqrt(Math.max(0.05, 1 - d.x * d.x - d.y * d.y)); d.normalize(); } }

  place(r) { for (const l of this.L) { const P = r.bones[l.c.bone]; _r.copy(l.rest).applyQuaternion(P.quaternion); if (!l.d) { l.d = _r.clone(); l.e.copy(_r); } l.a.position.copy(l.off).applyQuaternion(P.quaternion).add(P.position); l.a.quaternion.copy(_q.setFromUnitVectors(_r, l.d)).multiply(P.quaternion); l.b.position.copy(l.rest).multiplyScalar(l.len * 0.45).applyQuaternion(l.a.quaternion).add(l.a.position); l.b.quaternion.copy(_q.setFromUnitVectors(_r, l.e)).multiply(P.quaternion); } }
}

// ---- the wardrobe --------------------------------------------------------------
// slot, what it says on the tag, scrap, where, and the colours it comes in (first = as sold)
const HAIR = [0x8a2f1c, 0x15110e, 0x5a3a1e, 0xa88a55, 0x3f5a4a, 0x7a7468], CLOTH = [0x5a4632, 0x3a2f28, 0x6e2a1e, 0x3e4430, 0x2f3b46, 0x8c7f62];
export const SLOTS = [['lid', 'ON THE LID'], ['face', 'FACE'], ['shoulders', 'SHOULDERS'], ['back', 'BACK'], ['neck', 'NECK'], ['belt', 'BELT']];
const W = (slot, name, price, towns, text, colours) => ({ slot, name, price, towns, text, colours, colour: colours?.[0] });
export const WEAR = {
  crest: W('lid', 'BRISTLE CREST', 120, ['ember', 'neon', 'gorge', 'gullport', 'verde', 'gantry', 'tomorrow'], 'The head of a street broom, dyed and bolted down the middle.', [0xb4481c, 0x15110e, 0x8a1f1a, 0x4a6a3a, 0xb8952e, 0x6a6a68]),
  nails: W('lid', 'NAIL CROWN', 90, ['gorge', 'pinehollow', 'ember', 'lowwater', 'oracle', 'monomer'], 'Railway nails, points up. Nobody pats your head twice.'),
  saw: W('lid', 'SAW BLADE', 160, ['pinehollow', 'gorge', 'gantry', 'lowwater', 'monomer'], 'Half a mill saw on two brackets. It still has all its teeth.'),
  dreads: W('lid', 'ROPE LOCKS', 130, ['kampong', 'mothercap', 'verde', 'lastlight', 'noon', 'neon', 'marrow'], 'Tarred rope and real hair, with brass rings. It takes a day to tie.', HAIR),
  tail: W('lid', 'HORSE TAIL', 110, ['brine', 'highcliff', 'lowwater', 'ember', 'noon', 'kampong', 'bitomer'], 'The horse is fine. It was glad to be rid of it.', [0x15110e, 0x5a3a1e, 0x8a8478, 0x8a2f1c, 0xa88a55]),
  feathers: W('lid', 'GULL FEATHERS', 60, ['gullport', 'lastlight', 'mothercap', 'brine', 'highcliff', 'ember', 'bitomer'], 'Four long ones, tied over the left ear. The gull threw them.', [0x8d8a82, 0x1a1816, 0x5a3a22, 0x3c4a52]),
  topknot: W('lid', 'TOPKNOT AND PINS', 100, ['verde', 'kampong', 'oracle', 'neon', 'brine', 'mothercap', 'tomorrow', 'marrow'], 'Wound up tight and held with two steel pins.', HAIR),
  antlers: W('lid', 'ANTLERS', 150, ['pinehollow', 'highcliff', 'mothercap', 'verde', 'marrow'], 'Dropped in the wood last winter. The owner has new ones.'),
  lamp: W('lid', 'PIT LAMP', 80, ['gorge', 'oracle', 'tomorrow', 'lowwater', 'lastlight', 'pinehollow', 'noon', 'monomer', 'bitomer'], 'A miner’s lamp and its battery. It lights your hands, not the road.'),
  aerials: W('lid', 'WHIP AERIALS', 70, ['oracle', 'neon', 'gantry', 'tomorrow', 'gullport', 'lastlight', 'monomer', 'bitomer'], 'A field radio with two whips. It mostly picks up weather.'),
  hood: W('lid', 'SCALE HOOD', 190, ['brine', 'gullport', 'kampong', 'gantry', 'noon', 'highcliff', 'marrow'], 'Forty scales cut out of truck tyres. It keeps stones off your neck.', [0x2c2a26, 0x3e4a34, 0x4a3524, 0x59544a]),
  gas: W('face', 'GAS MASK', 95, ['brine', 'verde', 'tomorrow'], 'Two filters. One was changed this year.'),
  weld: W('face', 'WELDER’S PLATE', 110, ['ember', 'gorge', 'gantry'], 'A foundry mask with a slot to look out of.'),
  grille: W('face', 'TRUCK GRILLE', 75, ['gullport', 'tomorrow'], 'Seven bars off the front of a lorry. Bugs hate it.'),
  tyre: W('shoulders', 'TYRE SHOULDERS', 105, ['ember', 'highcliff'], 'Two slices of an old crosser, tread out.'),
  spikes: W('shoulders', 'SPIKED PADS', 115, ['neon', 'gorge'], 'Leather, nails, and a poor sense of humour.'),
  pelt: W('shoulders', 'WOLF PELT', 170, ['pinehollow'], 'Warm, heavy, and it still smells of the wolf.', [0x5e564a, 0x3a3029, 0x8a7a5e, 0x24201d]),
  ruff: W('shoulders', 'CROW RUFF', 180, ['lastlight'], 'A collar of black feathers. The crows count them.', [0x17171a, 0x3a3430, 0x8d8a82]),
  plank: W('shoulders', 'ROAD BLOCK', 140, ['gullport'], 'A plank off a barricade, red and white, across both shoulders.'),
  knuckle: { ...W('shoulders', 'KNUCKLE', 0, [], 'It grew on the Hand, and it still thinks it’s attached. Small wounds close under it.'), from: 'highcliff' }, // nobody sells it
  spanner: W('back', 'BIG SPANNER', 125, ['ember'], 'Seventy centimetres of it. There is one bolt that fits.'),
  bottles: W('back', 'GAS BOTTLES', 135, ['verde', 'lowwater'], 'Two bottles and a brass tap. Empty, they say.', [0x2f5a78, 0x8a2a1c, 0x4f553f, 0x8a8478]),
  cape: W('back', 'TORN CAPE', 95, ['oracle', 'brine', 'noon'], 'It was a tent, then a sail. Now it is yours.', CLOTH),
  coat: W('back', 'DUSTER COAT', 145, ['gorge', 'mothercap'], 'Long tails, turned-up collar, sand in every pocket.', [0x8a7350, 0x4a3828, 0x2c2a28, 0x5c5a44]),
  hump: W('back', 'AIRFLOW HUMP', 180, ['ember', 'gullport', 'highcliff', 'neon', 'gantry', 'tomorrow'], 'It fills the gap behind your helmet, so the air slides over you instead of pulling you back.', [0x6e2a1e, 0x1d1b19, 0x9a7a2c, 0x8a8478, 0x2f4a5e, 0x4a5638]),
  spine: W('back', 'BONE SPINE', 200, ['kampong'], 'Seven bones down your back. Nobody has said of what.'),
  chain: W('neck', 'TOW CHAIN', 65, ['gorge', 'gullport', 'noon'], 'From one shoulder to the other hip. You will hear yourself coming.'),
  rope: W('neck', 'ROPE COIL', 50, ['highcliff', 'gullport', 'lowwater'], 'Three turns of good rope. Somebody always needs a rope.'),
  scarf: W('neck', 'LONG SCARF', 45, ['lastlight', 'kampong', 'noon'], 'Knitted in the lighthouse, one winter, one lamp.', [0x7a2f22, 0x3a4a5a, 0x4a5a38, 0x9a7a2c, 0x2a2623]),
  tools: W('belt', 'TOOL BELT', 55, ['ember', 'verde', 'gantry'], 'Three spanners, a hammer, and a pouch of things that fell off.'),
  pots: W('belt', 'KETTLE AND PAN', 40, ['kampong', 'oracle'], 'Dinner is wherever you stop.'),
};
