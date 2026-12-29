import * as THREE from 'three';

// ---------------------------------------------------------------------------
// The riders' own heads: a man's and a woman's face with the neck under it, down
// to a finger's width inside the collar. tools/blender/hero/heads.py makes them.
// They are painted corner by corner and go into the rider's kit, so a face costs
// no draw call. Every corner is kept twice: for the crouch and for standing.
//
//   faceOf(build)          whose head: { sex, eye, at, k, frame, chin, skin(a, y) }
//   people(D, fig, look)   the piece for the kit, already on this rider's body
// ---------------------------------------------------------------------------

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WOMAN = 0.95, ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
let H = null;

export function openHeads(buf) {
  const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl; H = { bones: h.bones };
  for (const sex in h.people) {
    const p = h.people[sex], n = p.n, part = (T, at, c) => new T(buf.slice(o + at, o + at + n * c * T.BYTES_PER_ELEMENT)), long = (at) => { const q = part(Int16Array, at, 3), f = new Float32Array(n * 3); for (let i = 0; i < f.length; i++) f[i] = (q[i] / 32767) * h.size; return f; };
    H[sex] = { sex, n, P: long(p.pos), up: long(p.up), N: Float32Array.from(part(Int8Array, p.nor, 3), (v) => v / 127), kind: part(Uint8Array, p.kind, 4), si: part(Uint8Array, p.si, 4), sw: part(Uint8Array, p.sw, 4), ix: Uint32Array.from(new Uint16Array(buf.slice(o + p.ix, o + p.ix + p.t * 6))), J: { head: V(...p.head), neck_01: V(...p.neck) }, eye: V(...p.eye).sub(V(...p.head)), top: p.top - p.head[1] };
    tuck(H[sex]); fitted(H[sex]);
  }
  return H;
}

// Every suit ends 18 mm up the neck from its joint (suits.js). What is below that goes further in under it, and
// what nobody can see is not drawn: a suit has fewer corners than a neck and would let it through between two of them
const RIM = 0.018;
function tuck(p) {
  const nk = V().subVectors(p.J.neck_01, p.J.head), ax = nk.clone().negate().normalize(), q = V(), low = new Float32Array(p.n);
  for (let i = 0; i < p.n; i++) { const t = (low[i] = q.fromArray(p.P, i * 3).sub(nk).dot(ax)), k = 0.011 * ss(RIM + 0.001, RIM - 0.01, t); if (k) for (let j = i * 3; j < i * 3 + 3; j++) { p.P[j] -= p.N[j] * k; p.up[j] -= p.N[j] * k; } }
  const X = p.ix, keep = []; for (let i = 0; i < X.length; i += 3) if (Math.max(low[X[i]], low[X[i + 1]], low[X[i + 2]]) > RIM - 0.012) keep.push(X[i], X[i + 1], X[i + 2]); p.ix = Uint32Array.from(keep);
}

// How a helmet sits on it. Helmets are made round a skull of .134 x .152 x .166 whose
// middle is at the height of the eyes (lids.js): this head's own size in those terms,
// and how far out its skin is all round at every height, for straps and goggles
const ROUND = 120, ROWS = 70, LOW = -0.26, STEP = 0.005;
function fitted(p) {
  const { P, kind, n, eye, top } = p; let w = 0, f = -9, b = 9; for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; if (kind[i * 4 + 3] || y < eye.y + 0.027) continue; w = Math.max(w, Math.abs(P[i * 3])); f = Math.max(f, P[i * 3 + 2]); b = Math.min(b, P[i * 3 + 2]); }
  p.wide = w - 0.0015; const at = (p.at = V(0, eye.y + 0.0036, (f + b) / 2)), k = (p.k = V((w + 0.0155) / 0.134, (top - at.y + 0.0125) / 0.152, ((f - b) / 2 + 0.013) / 0.166)); const fix = (p.fix = p.sex === 'f' ? 1 / WOMAN : 1); p.frame = new THREE.Matrix4().compose(at.clone().multiplyScalar(fix), new THREE.Quaternion(), k.clone().multiplyScalar(fix)); // WOMAN: how much smaller than a man's the numbers of a build (physique.js) make her head; this one is hers already
  // the skin, sampled close enough on its triangles that no row is missed
  const T = Array.from({ length: ROWS }, () => new Float32Array(ROUND)), I = p.ix, q = V(), a = V(), c = V(), d = V(); let chin = null;
  for (let t = 0; t < I.length; t += 3) { if (kind[I[t] * 4 + 3]) continue; a.fromArray(P, I[t] * 3); c.fromArray(P, I[t + 1] * 3); d.fromArray(P, I[t + 2] * 3); const m = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(c), a.distanceTo(d), c.distanceTo(d)) / 0.0025));
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { q.copy(a).multiplyScalar(1 - (u + v) / m).addScaledVector(c, u / m).addScaledVector(d, v / m); if (Math.abs(q.x) < 0.004 && q.z > eye.z - 0.022 && (!chin || q.y < chin.y)) chin = q.clone(); if (q.y < p.J.neck_01.y - p.J.head.y + 0.02 + 0.9 * Math.max(0, eye.z - 0.09 - q.z)) continue; q.sub(at).divide(k); const j = Math.round((q.y - LOW) / STEP); if (j < 0 || j >= ROWS) continue; const r = Math.hypot(q.x, q.z), e = Math.round((Math.atan2(q.x, q.z) / (2 * Math.PI) + 1) * ROUND) % ROUND; if (r > T[j][e]) T[j][e] = r; } }
  for (let j = ROWS - 2; j >= 0; j--) if (T[j].reduce((a, v) => a + (v > 0), 0) < ROUND / 4) T[j].set(T[j + 1]); // nothing was found this low: as the one above
  for (const r of T) { const s = r.slice(); for (let e = 0; e < ROUND; e++) if (!s[e]) { let l = 1, m = 1; while (l < ROUND && !s[(e - l + ROUND) % ROUND]) l++; while (m < ROUND && !s[(e + m) % ROUND]) m++; r[e] = l === ROUND ? 0.1 : (s[(e - l + ROUND) % ROUND] * m + s[(e + m) % ROUND] * l) / (l + m); } }
  // what lies over it lies over it smoothly: a strap does not follow the folds of an ear
  p.T = T; p.calm = T.map((_, j) => { const o = new Float32Array(ROUND); for (let e = 0; e < ROUND; e++) { let s = 0, m = 0; for (let v = -4; v <= 4; v++) for (let u = -5; u <= 5; u++) { const g = Math.exp(-(v * v) / 8 - (u * u) / 12); s += g * T[Math.min(ROWS - 1, Math.max(0, j + v))][(e + u + ROUND) % ROUND]; m += g; } o[e] = s / m; } return o; });
  p.chin = chin.sub(at).divide(k).toArray();
  // [how far out, sideways, ahead] for the angle and the height a helmet maker asks for. calm: laid over it, not on it
  p.skin = (an, y, calm = false) => { const x = Math.sin(an) * 0.1246, z = Math.cos(an) * 0.1544, l = Math.hypot(x, z), e = ((Math.atan2(x, z) / (2 * Math.PI) + 1) * ROUND) % ROUND, j = Math.min(ROWS - 1.001, Math.max(0, (y - LOW) / STEP)), e0 = Math.floor(e), j0 = Math.floor(j), u = e - e0, v = j - j0, S = calm ? p.calm : T, t = (a1, b1) => S[a1][b1 % ROUND]; return [(t(j0, e0) * (1 - u) + t(j0, e0 + 1) * u) * (1 - v) + (t(j0 + 1, e0) * (1 - u) + t(j0 + 1, e0 + 1) * u) * v, x / l, z / l]; };
}
export const faceOf = (build) => H?.[build?.bust ? 'f' : 'm'];

// ---- who it is ------------------------------------------------------------------
// The same face every time for the same rider: skin, hair and beard come from the look or, when it says nothing, from the name
const SKINS = [0xb98a6c, 0xa97a5e, 0x96694c, 0x865a3f, 0x6e4730, 0x57361f], HAIRS = [0x15110e, 0x2a211b, 0x35221a, 0x4a2f1c, 0x6e5434, 0x5d5a55];
const hash = (l) => l.reduce((a, v) => Math.imul(a ^ Math.round(v * 1000), 16777619) >>> 0, 2166136261);
const h1 = (n) => { let x = (n ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
export function complexion(look, sex) {
  const b = look?.build, s = look?.seed ?? (look?.rider != null ? hash([look.rider, b?.tall ?? 1, b?.shoulder ?? 1, b?.arms ?? 1]) : null), skin = look?.skin ?? (s == null ? (sex === 'f' ? SKINS[1] : SKINS[2]) : SKINS[Math.floor(h1(s) * SKINS.length)]), dark = new THREE.Color(skin).getHSL({}).l < 0.2;
  return { skin, hair: look?.hair ?? look?.braid ?? (s == null ? (sex === 'f' ? HAIRS[2] : HAIRS[1]) : HAIRS[Math.floor(h1(s + 7) * (dark ? 2 : HAIRS.length))]), beard: sex === 'f' ? 0 : look?.beard ?? (s == null ? 0.34 : 0.12 + 0.6 * h1(s + 13)), iris: [0x4c6470, 0x5c4a2c, 0x3f2a18, 0x56604a][dark ? 2 : s == null ? (sex === 'f' ? 1 : 0) : Math.floor(h1(s + 19) * 4)] };
}

const h3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
const soft = (x, y, z) => { const i = Math.floor, a = i(x), b = i(y), c = i(z), f = (t) => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c), L = (p, q, t) => p + (q - p) * t; return L(L(L(h3(a, b, c), h3(a + 1, b, c), u), L(h3(a, b + 1, c), h3(a + 1, b + 1, c), u), v), L(L(h3(a, b, c + 1), h3(a + 1, b, c + 1), u), L(h3(a, b + 1, c + 1), h3(a + 1, b + 1, c + 1), u), v), w); };
// colour and finish of every corner. deep: lips and cheeks go down with the skin, or they glow on a dark one
function painted(p, who) {
  const { n, up: P, kind, eye } = p, C = new Float32Array(n * 3), F = new Float32Array(n * 4), c = new THREE.Color(), q = new THREE.Color(), man = p.sex === 'm', skin = new THREE.Color(who.skin), light = (q) => q.r * 0.21 + q.g * 0.72 + q.b * 0.07, deep = 0.3 + 0.7 * Math.min(1, light(skin) / light(new THREE.Color(SKINS[2]))), of = (h, k) => skin.clone().lerp(new THREE.Color(h).multiplyScalar(deep), k), hair = new THREE.Color(who.hair), lip = of(man ? 0x6e3a30 : 0x7c2f30, 0.55), warm = of(0x8a3a28, 0.45), pale = of(0xffe2c4, 0.3), ex = 0.0282, rim = V();
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1] - eye.y, z = P[i * 3 + 2], ax = Math.abs(x), k = kind[i * 4 + 3]; let r = 0.55;
    if (k) { c.set(k === 1 ? 0xb9b1a6 : k === 2 ? who.iris : 0x050505); r = 0.16; }
    else {
      const ahead = ss(0.02, 0.055, z - eye.z + 0.07); c.copy(skin).lerp(warm, 0.3 * soft(x * 38, y * 38, z * 38)).lerp(pale, 0.3 * soft(x * 90 + 7, y * 90, z * 90));
      c.lerp(warm, 0.42 * Math.exp(-(((ax - 0.039) / 0.018) ** 2) - (((y + 0.032) / 0.018) ** 2)) * ahead + 0.4 * Math.exp(-((x / 0.013) ** 2) - (((y + 0.038) / 0.0145) ** 2)) * ahead);
      if (man) { const low = ss(-0.042, -0.068, y) * ss(-0.155, -0.113, y) * ahead * (1 - kind[i * 4] / 255); c.lerp(q.copy(hair).lerp(skin, 0.25), low * who.beard * (0.8 + 0.4 * soft(x * 300, y * 300, z * 300))); r += 0.15 * low * who.beard; }
      c.lerp(lip, 0.75 * Math.min(1, (kind[i * 4] / 255) * 1.2)); const sc = ss(0.2, 0.8, (kind[i * 4 + 2] / 255) * (0.75 + 0.25 * soft(x * 420, y * 420, z * 420))); c.lerp(hair, sc * 0.93); r += 0.25 * sc;
      const bx = (ax - 0.0325) / 0.0195, by = y - (man ? 0.0172 : 0.0196) - 0.0036 * (1 - bx * bx); c.lerp(hair, (man ? 0.85 : 0.75) * Math.max(0, 1 - Math.abs(bx) ** 4) * Math.exp(-((by / (man ? 0.0046 : 0.0036)) ** 2)) * ahead);
      rim.set((ax - ex) / 1.25, y, 0); c.lerp(q.copy(skin).multiplyScalar(0.3), 0.6 * Math.exp(-(((rim.length() - 0.0104) / 0.0024) ** 2)) * ahead * (y > -0.002 ? 1 : 0.4)); // lashes
    }
    c.toArray(C, i * 3); F[i * 4] = r; }
  return { C, F };
}
const paints = new Map(); // by what they look like: a pack of eight has a handful of them
function paint(p, who) { const key = `${p.sex}|${who.skin}|${who.hair}|${who.beard.toFixed(2)}|${who.iris}`; let c = paints.get(key); if (!c) { if (paints.size > 40) paints.clear(); paints.set(key, (c = painted(p, who))); } return c; }

// ---- on the body -------------------------------------------------------------------
// Where every corner is on this rider: each goes with its bones, and what comes out of the
// collar is as thick there, all the way round, as the collar that was cut for this body
function placed(D, fig, p, S, flat) {
  const n = p.n, o = new Float32Array(n * 3), q = V(), d = V(), r = V(), M = H.bones.map((b) => fig.map[b]), own = p.sex === 'f' ? D.people.f : D.J; // own: the joints of the average one of them, whose head this is
  for (let i = 0; i < n; i++) {
    q.fromArray(S, i * 3); if (flat && p.kind[i * 4 + 1] > 20 && Math.abs(q.x) > p.wide) q.x = Math.sign(q.x) * (p.wide + 0.08 * (Math.abs(q.x) - p.wide)); q.add(p.J.head);
    d.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = p.sw[i * 4 + k] / 255; if (!w) continue; const j = p.si[i * 4 + k], m = M[j]; d.addScaledVector(r.copy(q).sub(own[H.bones[j]]).multiplyScalar(j === 2 ? p.fix : 1).applyMatrix4(m.A).add(m.j), w); } d.toArray(o, i * 3);
  }
  const N = round(fig.J), { fit, t0, want } = collar(D, fig, p, o, N), lid = p.at.y - 0.1 * p.k.y; // lid: where the leather of a helmet ends, and nothing may be thicker than it is there
  for (let i = 0; i < n; i++) { q.fromArray(o, i * 3); const [a, R, t] = N.of(q); if (t > t0 + 0.055) continue; let g = 1 + (at(fit, a) - 1) * ss(t0 + 0.055, t0 + 0.004, t) * ss(lid + 0.002, lid - 0.02, S[i * 3 + 1]); if (t < t0 - 0.001) g = Math.min(g, (at(want, a) - 0.004) / R); if (g !== 1) q.addScaledVector(N.out, R * (g - 1)).toArray(o, i * 3); }
  return o;
}
// round a neck: at which angle (0: the throat), how far from its middle, how far up from its joint. out: that way
function round(J) { const nk = J.neck_01, up = V().subVectors(J.head, nk).normalize(), on = V(1, 0, 0).cross(up).normalize(), out = V(); return { out, of(q) { out.subVectors(q, nk); const t = out.dot(up); out.addScaledVector(up, -t); const R = out.length() || 1e-6; out.divideScalar(R); return [Math.atan2(out.x, out.dot(on)), R, t]; } }; }
const TURN = 48, at = (T, a) => { const x = ((a / (2 * Math.PI) + 1) % 1) * TURN, i = Math.floor(x) % TURN, f = x - Math.floor(x); return T[i] * (1 - f) + T[(i + 1) % TURN] * f; };
// points round a neck, in any order, made into how far out it is at each of TURN angles
function hoop(L) { L.sort((a, b) => a[0] - b[0]); const T = new Float32Array(TURN), n = L.length; for (let i = 0; i < TURN; i++) { let a = (i / TURN) * 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI; let k = L.findIndex((q) => q[0] >= a); if (k < 0) k = n; const [a0, r0] = L[(k + n - 1) % n], [a1, r1] = L[k % n], w = ((a1 - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), f = w ? (((a - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) / w : 0; T[i] = r0 + (r1 - r0) * Math.min(1, f); } return T; }
const collars = new WeakMap(); // D.rim: the corners of the suit's edge
function collar(D, fig, p, o, N) {
  if (collars.has(fig)) return collars.get(fig); const P = fig.lods[0].attributes.position, q = V(), edge = Array.from(D.rim, (i) => N.of(q.fromBufferAttribute(P, i))), t0 = edge.reduce((s, e) => s + e[2], 0) / edge.length, h = t0 + 0.003, cut = [], X = p.ix, a = V(), b = V();
  for (let i = 0; i < X.length; i += 3) for (let e = 0; e < 3; e++) { a.fromArray(o, X[i + e] * 3); b.fromArray(o, X[i + ((e + 1) % 3)] * 3); const ta = N.of(a)[2] - h, tb = N.of(b)[2] - h; if (ta < 0 !== tb < 0) { const c = N.of(q.copy(a).lerp(b, ta / (ta - tb))); if (c[1] < 0.14) cut.push(c); } }
  const want = hoop(edge), has = cut.length > 8 ? hoop(cut) : want, c = { t0, want, fit: want.map((v, i) => Math.min(1.6, Math.max(0.6, (v - 0.003) / has[i]))) }; collars.set(fig, c); return c;
}

export function people(D, fig, look, flat = false) { // flat: their ears are under something
  const p = faceOf(look?.build), who = paint(p, complexion(look, p.sex)), g = new THREE.BufferGeometry(), n = p.n, si = new Uint8Array(n * 4); for (let i = 0; i < si.length; i++) si[i] = D.bi[H.bones[p.si[i]]];
  g.setAttribute('position', new THREE.BufferAttribute(placed(D, fig, p, p.P, flat), 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.N.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(who.C.slice(), 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(who.F.slice(), 4)); g.setIndex(new THREE.BufferAttribute(p.ix.slice(), 1)); g.userData.cut = true;
  return { g, si, sw: p.sw.slice(), stand: (kit, at) => { kit.attributes.position.array.set(placed(D, fig, p, p.up, flat), at * 3); kit.attributes.normal.array.set(p.N, at * 3); } }; // stand: this part of a kit that has got to its feet
}
