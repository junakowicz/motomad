import * as THREE from 'three';
import { Mold, fin, sheet, rbox, loft } from './mold.js';
import { Under } from './physique.js';
import { ss } from './fit.js';

// ---------------------------------------------------------------------------
// What townspeople wear over their shirts: coats, aprons, ponchos, belts, packs.
// The body is bound in a riding crouch, and cloth cut there tears at the hips
// when it stands up. So these are cut on a dummy: the same body, on its feet.
// Every corner is then taken back through the bones it goes with to where it
// belongs in the crouch, so that on its feet it is exactly what was cut.
//
// Standing metres: x to its left, y up from the ground, z ahead. az: round the
// body, 0 ahead, a quarter turn is its left.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, { sin, cos, abs, max, min, exp, floor } = Math, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => min(b, max(a, v));
const ROWS = 40, LOW = 0.3, STEP = 0.031, BINS = 40;

// body: the mesh they have on, standing (physique.js upright). bones: posed on their feet
export class Dummy {
  constructor(D, body, bones, J) {
    this.D = D; const g = body, P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, n = P.length / 3, S = new Float32Array(P.length); this.M = D.bones.map((b) => new THREE.Matrix4().makeRotationFromQuaternion(bones[b].quaternion).setPosition(bones[b].position).multiply(new THREE.Matrix4().makeTranslation(-J[b].x, -J[b].y, -J[b].z)));
    const p = V(), q = V(), e = this.M, arm = new Set(D.bones.map((b, i) => (/arm|hand/.test(b) ? i : -1))), dom = new Uint8Array(n); this.trunk = 0; D.bones.forEach((b, i) => { if (/pelvis|spine|clav|thigh/.test(b)) this.trunk |= 1 << i; });
    for (let i = 0; i < n; i++) { p.set(0, 0, 0); let b = 0, sum = 0; for (let c = 0; c < 4; c++) { const w = SW[i * 4 + c]; if (!w) continue; if (w > SW[i * 4 + b]) b = c; sum += w; p.addScaledVector(q.fromArray(P, i * 3).applyMatrix4(e[SI[i * 4 + c]]), w); } p.divideScalar(sum || 1).toArray(S, i * 3); dom[i] = arm.has(SI[i * 4 + b]); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(S, 3)); s.setAttribute('skinIndex', g.attributes.skinIndex); s.setAttribute('skinWeight', g.attributes.skinWeight); s.setIndex(g.index); this.near = new Under(s); this.SI = SI; this.SW = SW; this.S = S; this.I = g.index.array; this.dom = dom; this.none = new Float32Array(S.length);
    const at = (b) => V().copy(bones[b].position); this.neck = at('neck_01'); this.arm = at('upperarm_l'); this.hip = at('thigh_l').y; this.waist = at('spine_01').y + 0.02;
    // how far out the body goes, all round, at every height. Cloth spans a hollow
    const R = []; for (let j = 0; j < ROWS; j++) { const y = LOW + j * STEP, seg = []; let z0 = 9, z1 = -9; for (let t = 0; t < this.I.length; t += 3) { const a = this.I[t], b = this.I[t + 1], c = this.I[t + 2]; if (dom[a] || dom[b] || dom[c]) continue; const T = [a, b, c]; for (let k = 0; k < 3; k++) { const u = T[k] * 3, v = T[(k + 1) % 3] * 3, h0 = S[u + 1] - y, h1 = S[v + 1] - y; if (h0 * h1 >= 0) continue; const f = h0 / (h0 - h1), x = mix(S[u], S[v], f), z = mix(S[u + 2], S[v + 2], f); seg.push(x, z); if (z < z0) z0 = z; if (z > z1) z1 = z; } } R.push({ zc: seg.length ? (z0 + z1) / 2 : null, seg }); }
    for (let j = 0; j < ROWS; j++) if (R[j].zc === null) R[j].zc = (R.slice(0, j).reverse().find((r) => r.zc !== null) || R.find((r) => r.zc !== null)).zc; const zc = R.map((r, j) => (R[max(0, j - 1)].zc + r.zc + R[min(ROWS - 1, j + 1)].zc) / 3); this.zc = zc;
    this.R = R.map(({ seg }, j) => { const b = new Float32Array(BINS); for (let i = 0; i < seg.length; i += 2) { const x = seg[i], z = seg[i + 1] - zc[j], k = ((Math.round((Math.atan2(x, z) / TAU) * BINS) % BINS) + BINS) % BINS; b[k] = max(b[k], Math.hypot(x, z)); } if (seg.length) for (let k = 0; k < BINS; k++) if (!b[k]) { let a = 1; while (!b[(k + a) % BINS] && !b[(k - a + BINS) % BINS]) a++; b[k] = b[(k + a) % BINS] || b[(k - a + BINS) % BINS]; } return b; }); for (let j = 1; j < ROWS; j++) if (!R[j].seg.length) this.R[j] = this.R[j - 1]; for (let j = ROWS - 2; j >= 0; j--) if (!R[j].seg.length && !this.R[j][0]) this.R[j] = this.R[j + 1];
    this.R = this.R.map((b) => b.map((r, k) => max(r, (b[(k + 1) % BINS] + b[(k + BINS - 1) % BINS]) / 2, (b[(k + 2) % BINS] + b[(k + BINS - 2) % BINS]) / 2)));
  }

  r(y, az) { const f = clamp((y - LOW) / STEP, 0, ROWS - 1.001), j = floor(f), x = ((((az / TAU) % 1) + 1) % 1) * BINS, k = floor(x) % BINS, u = x - floor(x), k1 = (k + 1) % BINS, A = this.R[j], B = this.R[j + 1]; return mix(mix(A[k], A[k1], u), mix(B[k], B[k1], u), f - j); }
  z(y) { const f = clamp((y - LOW) / STEP, 0, ROWS - 1.001), j = floor(f); return mix(this.zc[j], this.zc[j + 1], f - j); }
  put(y, az, r) { return [sin(az) * r, y, this.z(y) + cos(az) * r]; }
  on(y, az, off) { return this.put(y, az, this.r(y, az) + off); }
  top(x, z) { let h = 0; const { S, I } = this; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, d = (S[b + 2] - S[c + 2]) * (S[a] - S[c]) + (S[c] - S[b]) * (S[a + 2] - S[c + 2]); if (abs(d) < 1e-12) continue; const u = ((S[b + 2] - S[c + 2]) * (x - S[c]) + (S[c] - S[b]) * (z - S[c + 2])) / d, v = ((S[c + 2] - S[a + 2]) * (x - S[c]) + (S[a] - S[c]) * (z - S[c + 2])) / d; if (u < 0 || v < 0 || u + v > 1) continue; h = max(h, u * S[a + 1] + v * S[b + 1] + (1 - u - v) * S[c + 1]); } return h; }

  // how a corner hangs: with the body right under it, or, below the hips, between the hips and each leg
  skirt(p, w) { const b = this.D.bi, k = 0.86 * ss(this.hip + 0.06, this.hip - 0.24, p.y), l = ss(-0.07, 0.07, p.x); w.push([b.pelvis, 1 - k], [b.thigh_l, k * l], [b.thigh_r, k * (1 - l)]); }
  under(p, w) { const o = [0, 0, 0]; if (!this.near.read(p.x, p.y, p.z, this.trunk, this.none, o)) return w.push([this.D.bi.spine_02, 1]); for (let q = 0; q < 3; q++) { const v = this.near.i[q], s = this.near.d[q] / this.near.s; if (q >= this.near.n) break; for (let c = 0; c < 4; c++) if (this.SW[v * 4 + c]) w.push([this.SI[v * 4 + c], (s * this.SW[v * 4 + c]) / 255]); } }

  // geometry modelled on the dummy -> the same in the crouch it is bound in, skinned. hang: (p, w) pushes [bone, share]
  back(g, f, hang) {
    const m = new Mold(); m.add(g, f); const o = m.parts[0], P = o.attributes.position, N = o.attributes.normal, n = P.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), p = V(), d = V(), A = new THREE.Matrix4(), R = new THREE.Matrix3(), B = new Float64Array(this.D.bones.length);
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); const w = []; hang.call(this, p, w); B.fill(0); for (const [b, s] of w) B[b] += s; const top = [...B.keys()].filter((b) => B[b] > 0.004).sort((a, b) => B[b] - B[a]).slice(0, 4), sum = top.reduce((a, b) => a + B[b], 0); let left = 255; A.elements.fill(0);
      top.forEach((b, c) => { const s = c === top.length - 1 ? left : Math.round((B[b] / sum) * 255); left -= s; si[i * 4 + c] = b; sw[i * 4 + c] = s; const E = this.M[b].elements; for (let q = 0; q < 16; q++) A.elements[q] += (E[q] * s) / 255; });
      A.invert(); p.applyMatrix4(A); P.setXYZ(i, p.x, p.y, p.z); d.fromBufferAttribute(N, i).applyMatrix3(R.setFromMatrix4(A)).normalize(); N.setXYZ(i, d.x, d.y, d.z); }
    o.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); if (!(o.index.array instanceof Uint32Array)) o.setIndex(new THREE.BufferAttribute(Uint32Array.from(o.index.array), 1)); return o;
  }
}

// A sheet with its outside outside, or the shadows fall on the wrong face of it. It goes round the axis at (0, z)
export function cloak(f, nu, nv, z = 0) { const g = sheet(f, nu, nv), P = g.attributes.position, N = g.attributes.normal, c = typeof z === 'function' ? z : () => z; let s = 0; for (let i = 0; i < P.count; i++) s += N.getX(i) * P.getX(i) + N.getZ(i) * (P.getZ(i) - c(P.getY(i))); if (s >= 0) return g; const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; return g; }
// colour of worn cloth: never the same twice
export const worn = (c, k = 0.13, tw = 0) => { const f = fin(0, 0.97), a = new THREE.Color(c), o = new THREE.Color(); f.c = (x, y, z) => o.copy(a).multiplyScalar(1 + k * sin(x * 37 + sin(z * 29) * 2 + tw) * sin(y * 31 + x * 11) - 0.04).getHex(); return f; };
const rigid = (b) => function (p, w) { w.push([this.D.bi[b], 1]); }, soft = function (p, w) { if (p.y < this.hip + 0.05) this.skirt(p, w); else this.under(p, w); };

// w: { coat, apron, poncho, hood, pack, belt }, cloth and trim colours; short: a jacket. => a list of parts, ready to be merged
export function dress(K, w, { fine = true, tw = 0 } = {}) {
  const cut = (f, nu, nv) => cloak(f, nu, nv, (y) => K.z(y)), out = [], put = (g, f, hang = soft) => out.push(K.back(g, f, hang)), hide = fin(0x3b2a1b, 0.8), brass = fin(0x7a6238, 0.45, 0.6, 0.3), ribbon = (pts, wide, f, hang, n = 14) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), q = V(), d = V(), x = V(); put(cut((u, v) => { c.getPoint(v, q); c.getTangent(v, d); const o = V(q.x, 0, q.z - K.z(q.y)); o.y = ss(1.38, 1.46, q.y) * 0.3; o.normalize(); x.crossVectors(d, o).normalize(); const up = ss(K.arm.y - 0.05, K.arm.y + 0.01, q.y); if (up) { o.set(1, 0, 0).addScaledVector(d, -d.x).normalize(); x.lerp(o, up).normalize(); } return [q.x + x.x * (u - 0.5) * wide, q.y + x.y * (u - 0.5) * wide, q.z + x.z * (u - 0.5) * wide]; }, 1, n), f, hang); };
  const { hip, neck, arm } = K, chest = arm.y - 0.055, hi = hip + 0.02;
  // the way of a strap from the chest over the shoulder, on the skin: from the point a to depth z1, at x1 by then
  const climb = (a, x1, z1, off, n = 4) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, x = mix(a[0], x1, Math.min(1, t * 1.4)), z = mix(a[2] - 0.012, z1, t ** 0.8); return [x, Math.max(a[1] + 0.012 * (i + 1), K.top(x, z) + off), z]; });
  // cloth hangs from the widest place above it
  const hang = (y, az, k = 1) => { let r = K.r(y, az); for (const h of [hi + 0.12, hi + 0.04, hi - 0.03]) if (h > y) r = max(r, K.r(h, az) * k); return r; };
  if (w.coat) {
    const f = worn(w.cloth, 0.13, tw), end = w.short ? hip - 0.03 : mix(0.62, 0.5, abs(sin(tw))), open = (y) => 0.1 + 0.24 * ss(chest - 0.25, chest + 0.06, y) + 0.16 * ss(hip, end, y) * (w.short ? 0 : 1), y0 = chest + 0.035, sway = (az, y) => 0.005 * sin(az * 5 + tw) * ss(chest, hip, y) + (0.004 + 0.016 * ss(hip, 0.5, y)) * sin(az * 9 + tw * 2 + sin(y * 7)) * ss(hip + 0.12, hip - 0.2, y) + 0.003 * sin(y * 47 + az * 3 + tw);
    put(cut((u, v) => { const y = mix(y0, end + 0.012 * sin(u * 11 + tw), v), o = open(y), az = o + u * (TAU - 2 * o), edge = min(u, 1 - u); return K.put(y, az, hang(y, az) + 0.004 + 0.02 * ss(y0, y0 - 0.06, y) + 0.03 * ss(hip, 0.45, y) + sway(az, y) + 0.004 * ss(0.03, 0, edge)); }, fine ? 30 : 18, fine ? 17 : 10), f);
    for (const m of [1, -1]) { put(cut((u, v) => { const y = mix(y0 + 0.012, chest - 0.2, v), az = m * (open(y) - 0.03 + u * 0.52 * (1 - v ** 2.2) * (0.6 + 0.4 * ss(0, 0.1, v))); return K.on(y, az, 0.016 + 0.014 * ss(y0 + 0.02, y0 - 0.05, y) + 0.005 * sin(u * Math.PI)); }, 4, fine ? 8 : 4), f); // lapels
      put(cut((u, v) => { const y = mix(hip + 0.055, hip - 0.055, v), az = m * (0.62 + u * 0.62); return K.put(y, az, hang(y, az) + 0.034 + 0.005 * sin(u * Math.PI) + (v < 0.2 ? 0.004 : 0)); }, 4, 4), f); }
  }
  if (w.apron) { const f = worn(0x3b2a1b, 0.2, tw), y0 = chest + 0.0, y1 = mix(0.5, 0.6, abs(cos(tw))); f.r = 0.78; const half = (y) => 0.52 + 0.75 * ss(chest - 0.08, K.waist + 0.04, y); let last = 0;
    put(cut((u, v) => { const y = mix(y0, y1 + 0.03 * cos((u * 2 - 1) * 1.4), v), az = (u * 2 - 1) * half(y); last = y; return K.put(y, az, hang(y, az, 0.98) + 0.009 + 0.007 * ss(K.waist, chest, y) + 0.012 * ss(hip, y1, y) + 0.003 * sin(u * 8 + v * 6 + tw) + (0.003 + 0.007 * ss(hip, y1, y)) * sin(az * 8 + tw)); }, fine ? 16 : 10, fine ? 15 : 9), f); void last;
    for (const m of [1, -1]) { const a = K.on(chest + 0.012, m * 0.46, 0.015); ribbon([K.on(y0 - 0.02, m * 0.42, 0.02), a, ...climb(a, m * 0.096, neck.z + 0.01, 0.007), [m * 0.075, K.top(m * 0.082, neck.z - 0.045) + 0.012, neck.z - 0.05], [0, neck.y + 0.026, neck.z - 0.082]], 0.024, hide, K.under, fine ? 20 : 11); }
    put(cut((u, v) => { const az = 1.05 + u * (TAU - 2.1); return K.put(K.waist + 0.02 + v * 0.03, az, K.r(K.waist + 0.03, az) + 0.009); }, fine ? 24 : 12, 1), hide); put(cut((u, v) => { const y = mix(K.waist - 0.03, K.waist - 0.14, v), az = 0.12 + u * 0.75; return K.put(y, az, hang(y, az, 0.98) + 0.02 + 0.006 * sin(u * 3.1)); }, 6, 4), f); }
  // over the shoulders: short under a hood, long as a poncho
  const crest = [[0.62, 0], [1, 0.012]].map(([k, z]) => K.top(arm.x * k + (k === 1 ? 0.012 : 0), arm.z + z)), drape = (low, f, off, n, rows, row = (v) => v) => put(cut((u, v0) => { const v = row(v0), az = u * TAU, side = sin(az) ** 2, front = max(0, cos(az)), yn = neck.y + 0.03, sx = arm.x, sy = arm.y, hem = low(side, front), wide = K.r(chest - 0.03, az) + 0.012;
    const P = [[0.078, yn], [mix(0.115, sx * 0.62, side), mix(yn - 0.052, crest[0] + 0.014, side)], [mix(wide * 0.93, sx + 0.03, side), mix(chest + 0.045, crest[1] + 0.012, side)], [mix(wide + 0.012, sx + 0.08, side), mix(chest - 0.08, sy - 0.07, side)], [mix(wide + 0.03, sx + 0.1, side), mix(chest - 0.36, sy - 0.33, side)]]; // the line from the neck over the shoulder and down
    let k = 0, t = v * 4; const at = (t) => { k = min(3, floor(t)); const e = t - k, g = (i, c) => P[clamp(i, 0, 4)][c], cr = (c) => 0.5 * (2 * g(k, c) + (g(k + 1, c) - g(k - 1, c)) * e + (2 * g(k - 1, c) - 5 * g(k, c) + 4 * g(k + 1, c) - g(k + 2, c)) * e * e + (3 * g(k, c) - g(k - 1, c) - 3 * g(k + 1, c) + g(k + 2, c)) * e * e * e); return [cr(0), cr(1)]; };
    { let a = 0, b = 4; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (at(m)[1] > hem) a = m; else b = m; } t = v * a; } const [r, y] = at(t), fall = ss(chest + 0.06, chest - 0.3, y), x = r + off + (0.002 + 0.015 * fall) * sin(az * 9 + tw + sin(az * 2) * 1.6) + 0.007 * fall * sin(az * 17 + tw * 2) + 0.004 * sin(y * 60 + az * 2 + tw) * ss(chest, neck.y, y); return [sin(az) * x, y, mix(neck.z, K.z(chest), ss(0, 0.5, v)) + cos(az) * x]; }, n, rows), f, function (p, q) { const l = 0.55 * ss(arm.x - 0.05, arm.x + 0.08, abs(p.x)); q.push([this.D.bi.spine_03, 1 - l], [this.D.bi[p.x > 0 ? 'upperarm_l' : 'upperarm_r'], l]); });
  if (w.poncho) { const f = worn(w.cloth, 0.1, tw), band = worn(w.trim, 0.1, tw).c, base = f.c, n = fine ? 38 : 24, rows = fine ? 15 : 9; f.c = (x, y, z, i) => { const j = rows - floor(i / (n + 1)); return j === 1 || j === 2 ? band(x, y, z) : base(x, y, z); }; drape((side) => mix(chest - 0.34, chest - 0.2, side), f, 0, n, rows, (v) => { const j = rows - v * rows; return j < 3.5 ? 1 - [0, 0.05, 0.095, 0.105][Math.round(j)] : ((1 - j / rows) / (1 - 4 / rows)) * 0.86; }); } // a woven band above the hem
  if (w.hood) drape((side, front) => chest + mix(0.0 - 0.05 * front, 0.06, side) + (w.poncho ? 0.05 : 0), worn(w.cloth, 0.1, tw + 1), w.poncho ? 0.01 : w.coat ? 0.012 : 0.004, fine ? 28 : 18, fine ? 7 : 4);
  if (w.pack) { const canvas = worn(0x4a4a34, 0.1, tw), y = chest - 0.12, b = K.z(y) - K.r(y, Math.PI) - (w.coat ? 0.028 : w.poncho ? 0.045 : 0.004), on = rigid('spine_03'); put(rbox(0.29, 0.36, 0.14, 0.045, 0, y, b - 0.07), canvas, on); put(rbox(0.3, 0.12, 0.15, 0.04, 0, y + 0.135, b - 0.072), canvas, on); put(loft([[-0.19, 0, 0, 0.055, 0.055, 1], [-0.185, 0, 0, 0.062, 0.062, 1], [0.185, 0, 0, 0.062, 0.062, 1], [0.19, 0, 0, 0.055, 0.055, 1]], { axis: 'y', seg: 14, sub: 1 }).rotateZ(Math.PI / 2).translate(0, y + 0.245, b - 0.055), worn(w.trim, 0.1, tw), on);
    for (const m of [1, -1]) { put(rbox(0.024, 0.15, 0.012, 0.004, m * 0.08, y + 0.09, b - 0.148), hide, on); put(rbox(0.03, 0.026, 0.014, 0.004, m * 0.08, y + 0.03, b - 0.15), brass, on); if (w.poncho) continue; const o = w.coat ? 0.05 : 0.01, z = arm.z; const a = K.on(chest + 0.01, m * 0.58, o * 0.8 + 0.004); ribbon([[m * 0.13, y - 0.1, b + 0.005], K.on(chest - 0.2, m * 1.25, o), K.on(chest - 0.1, m * 0.74, o), a, ...climb(a, m * 0.115, z, 0.009 + o * 0.1), [m * 0.11, y + 0.17, b + 0.012]], 0.034, hide, K.under, fine ? 26 : 13); } }
  if (w.belt) { const o = w.coat ? 0.03 : 0.006, y = K.waist - 0.005; put(cut((u, v) => { const az = u * TAU, e = v === 0 || v === 1 ? -0.004 : 0.004; return K.put(y + mix(-0.022, 0.022, v) + 0.006 * cos(az), az, K.r(y, az) + o + e); }, fine ? 24 : 16, 3), hide); if (!w.apron) put(rbox(0.05, 0.036, 0.01, 0.004, 0, y + 0.006, K.z(y) + K.r(y, 0) + o + 0.006), brass); }
  return out;
}
