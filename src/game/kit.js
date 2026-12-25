import * as THREE from 'three';
import { lam, grunge, skin, shared } from './materials.js';
import { bySize, Heap } from './lod.js';

// ---------------------------------------------------------------------------
// Kit — a small CSG-free modelling API that pours static geometry straight
// into per-stretch, per-material buffers. A refinery is a few hundred calls
// here and three draw calls on screen, and everything behind the camera or
// past the fog is culled a stretch at a time.
// ---------------------------------------------------------------------------

// surface presets for the vertex-shaded 'kit' material:
// [roughness, metalness, rust tendency, emissive gain]
export const S = {
  conc: [0.93, 0, 0, 0], rust: [0.78, 0.25, 0.92, 0], steel: [0.58, 0.55, 0.6, 0], paint: [0.55, 0.1, 0.62, 0],
  wood: [0.94, 0, 0, 0], rubber: [0.92, 0, 0, 0], glass: [0.16, 0.1, 0, 0], rock: [0.92, 0, 0, 0], glow: [0.6, 0, 0, 9], cloth: [0.98, 0, 0, 0],
};
const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const COL = {
  conc: C(0x8d867b), concD: C(0x635e57), concL: C(0xa9a294), steel: C(0x5b5c5a), dark: C(0x211f1d), black: C(0x0b0b0b), rust: C(0x6e4028),
  wood: C(0x5d4d3b), woodD: C(0x3a2f25), rubber: C(0x161616), red: C(0x8c2f22), white: C(0xbdb6a6), yellow: C(0xb8892b), green: C(0x4c5c44), blue: C(0x3d566b), teal: C(0x46645f), cream: C(0xa99c7d), brick: C(0x6d3c2c), glass: C(0x151b1e), rebar: C(0x4a2617),
};
export const hex = C;

class Buf {
  constructor() { this.a = new Float32Array(4096); this.n = 0; }
  push3(x, y, z) { if (this.n + 3 > this.a.length) this.grow(); const a = this.a; a[this.n++] = x; a[this.n++] = y; a[this.n++] = z; }
  push2(x, y) { if (this.n + 2 > this.a.length) this.grow(); this.a[this.n++] = x; this.a[this.n++] = y; }
  push4(p) { if (this.n + 4 > this.a.length) this.grow(); const a = this.a; a[this.n++] = p[0]; a[this.n++] = p[1]; a[this.n++] = p[2]; a[this.n++] = p[3]; }
  grow() { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
  done() { return this.a.slice(0, this.n); }
}

const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();

export class Kit {
  constructor(bakery, track, { night = false } = {}) {
    this.track = track; this.bakery = bakery;
    this.chunks = new Map();
    this.key = 0;
    this.M = new THREE.Matrix4();
    this.stack = [];
    this.verts = 0;
    const get = (n, o) => bakery.get(n, o);
    const L = {
      facadeA: [get('facade', { relief: 0.55, metres: 13.6 }), {}], facadeB: [get('facade', { relief: 0.55, metres: 13.6, seed: 5 }), {}],
      facadeC: [get('facade', { relief: 0.55, metres: 13.6, seed: 11 }), {}],
      curtain: [get('curtain', { relief: 0.4, metres: 13.6 }), {}], factory: [get('factory', { relief: 0.5, metres: 13 }), {}],
      brick: [get('brick', { relief: 0.06, metres: 2.4 }), {}], corr: [get('corrugated', { relief: 0.09, metres: 3 }), {}],
      planks: [get('planks', { relief: 0.05, metres: 2 }), {}],
    };
    this.tile = { facadeA: 13.6, facadeB: 13.6, facadeC: 13.6, curtain: 13.6, factory: 13, brick: 2.4, corr: 3.2, planks: 2.2 };
    this.mats = { kit: grunge(new THREE.MeshStandardMaterial({ vertexColors: true }), { attr: true, amt: 0.95, dust: 0.62, bump: 0.02 }) };
    for (const k in L) this.mats[k] = skin(L[k][0], { vertexColors: true }, { amt: 0.55, dust: 0.4, lit: night ? { curtain: [8, 4], facadeA: [4, 4], facadeB: [4, 4], facadeC: [4, 4] }[k] : null });
    void lam; void shared;
  }

  stretch(s) { this.key = Math.floor(s / 110); }

  buf(mat) {
    const k = `${this.key}|${mat}`;
    let b = this.chunks.get(k);
    if (!b) { b = { mat, pos: new Buf(), nor: new Buf(), col: new Buf(), uv: mat === 'kit' ? null : new Buf(), surf: mat === 'kit' ? new Buf() : null }; this.chunks.set(k, b); }
    return b;
  }

  // run fn in a child frame
  at(x, y, z, ry, fn, rx = 0, rz = 0, sc = 1) {
    this.stack.push(this.M.clone());
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sc, sc, sc);
    this.M.multiply(_m.compose(_p, _q, _s));
    fn();
    this.M.copy(this.stack.pop());
  }

  tri(b, A, B, D, col, surf, ua, ub, ud, shA = 1, shB = 1, shD = 1) {
    _a.set(A[0], A[1], A[2]).applyMatrix4(this.M); _b.set(B[0], B[1], B[2]).applyMatrix4(this.M); _u.set(D[0], D[1], D[2]).applyMatrix4(this.M);
    const ax = _a.x, ay = _a.y, az = _a.z, bx = _b.x, by = _b.y, bz = _b.z, cx = _u.x, cy = _u.y, cz = _u.z;
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    b.pos.push3(ax, ay, az); b.pos.push3(bx, by, bz); b.pos.push3(cx, cy, cz);
    b.nor.push3(nx, ny, nz); b.nor.push3(nx, ny, nz); b.nor.push3(nx, ny, nz);
    b.col.push3(col[0] * shA, col[1] * shA, col[2] * shA); b.col.push3(col[0] * shB, col[1] * shB, col[2] * shB); b.col.push3(col[0] * shD, col[1] * shD, col[2] * shD);
    if (b.uv) { b.uv.push2(ua[0], ua[1]); b.uv.push2(ub[0], ub[1]); b.uv.push2(ud[0], ud[1]); } else { b.surf.push4(surf); b.surf.push4(surf); b.surf.push4(surf); }
    this.verts += 3;
  }

  // smooth-normal triangle for round things
  triN(b, P, N, col, surf, U) {
    for (let k = 0; k < 3; k++) {
      _a.set(P[k][0], P[k][1], P[k][2]).applyMatrix4(this.M); _w.set(N[k][0], N[k][1], N[k][2]).transformDirection(this.M);
      b.pos.push3(_a.x, _a.y, _a.z); b.nor.push3(_w.x, _w.y, _w.z); b.col.push3(col[0], col[1], col[2]);
      if (b.uv) b.uv.push2(U[k][0], U[k][1]); else b.surf.push4(surf);
    }
    this.verts += 3;
  }

  quad(mat, A, B, D, E, col, surf = S.conc, uv = null, lo = 1, hi = 1) {
    const b = this.buf(mat), u = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    this.tri(b, A, B, D, col, surf, u[0], u[1], u[2], lo, lo, hi); this.tri(b, A, D, E, col, surf, u[0], u[2], u[3], lo, hi, hi);
  }

  // box standing on y, centred in x/z. For skins, uv is metric (snapped to
  // whole tiles-of-bays when snap is set) so windows never get sliced.
  box(mat, w, h, d, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, col = COL.conc, surf = S.conc, taper = 1, uo = 0, vo = 0, ao = 0.72, caps = true, capCol = null } = {}) {
    const go = () => {
      const a = w / 2, c = d / 2, a1 = a * taper, c1 = c * taper;
      const t = this.tile[mat] || 1, V = h / t;
      const side = (A, B, D, E, W) => this.quad(mat, A, B, D, E, col, surf, [[uo, vo], [uo + W / t, vo], [uo + W / t, vo + V], [uo, vo + V]], ao, 1);
      side([-a, 0, c], [a, 0, c], [a1, h, c1], [-a1, h, c1], w); side([a, 0, -c], [-a, 0, -c], [-a1, h, -c1], [a1, h, -c1], w);
      side([a, 0, c], [a, 0, -c], [a1, h, -c1], [a1, h, c1], d); side([-a, 0, -c], [-a, 0, c], [-a1, h, c1], [-a1, h, -c1], d);
      if (caps) {
        const cm = mat === 'kit' ? mat : 'kit', cc = capCol || (mat === 'kit' ? col : COL.concD), cs = mat === 'kit' ? surf : S.conc;
        this.quad(cm, [-a1, h, c1], [a1, h, c1], [a1, h, -c1], [-a1, h, -c1], cc, cs);
        if (y > 0.3 || rx || rz) this.quad(cm, [-a, 0, -c], [a, 0, -c], [a, 0, c], [-a, 0, c], cc, cs, null, 0.6, 0.6);
      }
    };
    if (x || y || z || ry || rx || rz) this.at(x, y, z, ry, go, rx, rz); else go();
  }

  // surface of revolution; prof = [[radius,y],...]
  lathe(mat, prof, seg, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, col = COL.conc, surf = S.conc, inner = false, bite = null, cap = true } = {}) {
    this.at(x, y, z, ry, () => {
      const b = this.buf(mat), t = this.tile[mat] || 1;
      const ring = (k) => { const a = (k / seg) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
      for (let j = 0; j < prof.length - 1; j++) {
        const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], sl = (r0 - r1) / (Math.hypot(y1 - y0, r0 - r1) || 1);
        for (let k = 0; k < seg; k++) {
          if (bite && bite(k / seg, (j + 0.5) / (prof.length - 1), k, j)) continue;
          const [c0, s0] = ring(k), [c1, s1] = ring(k + 1), P = [c0 * r0, y0, s0 * r0], Q = [c1 * r0, y0, s1 * r0], R = [c1 * r1, y1, s1 * r1], T = [c0 * r1, y1, s0 * r1];
          const n0 = [c0, sl, s0], n1 = [c1, sl, s1], u = (q) => (q / seg) * 2 * Math.PI * Math.max(r0, r1) / t;
          const U = [[u(k), y0 / t], [u(k + 1), y0 / t], [u(k + 1), y1 / t], [u(k), y1 / t]];
          this.triN(b, [P, R, Q], [n0, n1, n1], col, surf, [U[0], U[2], U[1]]); this.triN(b, [P, T, R], [n0, n0, n1], col, surf, [U[0], U[3], U[2]]);
          if (inner) { const i0 = [-c0, 0, -s0], i1 = [-c1, 0, -s1], dk = [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5]; this.triN(b, [P, Q, R], [i0, i1, i1], dk, surf, [U[0], U[1], U[2]]); this.triN(b, [P, R, T], [i0, i1, i0], dk, surf, [U[0], U[2], U[3]]); }
        }
      }
      if (cap && !inner) {
        const kb = this.buf('kit'), cs = mat === 'kit' ? surf : S.conc;
        const [r, h] = prof[prof.length - 1];
        if (r > 0.02) for (let k = 0; k < seg; k++) { const [c0, s0] = ring(k), [c1, s1] = ring(k + 1); this.triN(kb, [[0, h, 0], [c1 * r, h, s1 * r], [c0 * r, h, s0 * r]], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], col, cs, null); }
      }
    }, rx, rz);
  }

  cyl(mat, r0, r1, h, seg, o) { this.lathe(mat, [[r0, 0], [r1, h]], seg, o); }

  // square or round member between two points
  beam(A, B, t, { col = COL.steel, surf = S.steel, round = 0, t2 = t } = {}) {
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz);
    if (L < 1e-4) return;
    this.stack.push(this.M.clone());
    _u.set(dx / L, dy / L, dz / L); _q.setFromUnitVectors(_w.set(0, 1, 0), _u); _p.set(A[0], A[1], A[2]); _s.set(1, 1, 1);
    this.M.multiply(_m.compose(_p, _q, _s));
    if (round) this.cyl('kit', t / 2, t / 2, L, round, { col, surf, cap: false });
    else this.box('kit', t, L, t2, { col, surf, ao: 1, caps: L < 6 });
    this.M.copy(this.stack.pop());
  }

  pipe(pts, r, seg, o = {}) { for (let i = 1; i < pts.length; i++) this.beam(pts[i - 1], pts[i], r * 2, { round: seg, col: COL.rust, surf: S.rust, ...o }); }

  cable(A, B, sag, r = 0.03, n = 8, col = COL.black) {
    let p = A;
    for (let i = 1; i <= n; i++) { const t = i / n, q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - Math.sin(t * Math.PI) * sag, A[2] + (B[2] - A[2]) * t]; this.beam(p, q, r * 2, { round: 3, col, surf: S.rubber }); p = q; }
  }

  // broken lump: low-poly blob with its vertices kicked about
  rock(r, rng, { x = 0, y = 0, z = 0, col = COL.conc, surf = S.conc, flat = 0.7, detail = 0 } = {}) {
    const g = (Kit._ico ||= [new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1), new THREE.IcosahedronGeometry(1, 2)])[detail];
    const P = g.attributes.position, sd = rng() * 100, b = this.buf('kit');
    const sx = 0.7 + rng() * 0.7, sz = 0.7 + rng() * 0.7;
    const v = (i) => { const a = P.getX(i), c = P.getY(i), d = P.getZ(i), h = Math.sin(a * 5.1 + sd) * Math.cos(c * 4.3 + sd * 1.7) * Math.sin(d * 4.7 + sd * 0.6), k = r * (0.86 + 0.38 * h); return [a * k * sx, c * k * flat, d * k * sz]; };
    this.at(x, y, z, rng() * 6.28, () => { for (let i = 0; i < P.count; i += 3) this.tri(b, v(i), v(i + 1), v(i + 2), col, surf); }, (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.6);
  }

  // extruded side profile (cars, hulls); pts in (z,y), clockwise from the
  // front seen from +x; hw half-width bottom, hw2 half-width at yTop
  hull(pts, hw, hw2, { col = COL.red, surf = S.paint, mat = 'kit', roof = null } = {}) {
    const ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = (y) => hw + (hw2 - hw) * ((y - y0) / Math.max(1e-3, y1 - y0));
    const b = this.buf(mat), n = pts.length;
    const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const [i, j, k] of tris) {
      const A = pts[i], B = pts[j], D = pts[k], z = [0, 0];
      const cr = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
      const R = (p) => [w(p[1]), p[1], p[0]], Lf = (p) => [-w(p[1]), p[1], p[0]];
      if (cr > 0) { this.tri(b, R(A), R(D), R(B), col, surf, z, z, z); this.tri(b, Lf(A), Lf(B), Lf(D), col, surf, z, z, z); }
      else { this.tri(b, R(A), R(B), R(D), col, surf, z, z, z); this.tri(b, Lf(A), Lf(D), Lf(B), col, surf, z, z, z); }
    }
    let area = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    for (let i = 0; i < n; i++) {
      let p = pts[i], q = pts[(i + 1) % n]; if (area > 0) { const t = p; p = q; q = t; }
      const c = roof && p[1] > y1 - 0.02 && q[1] > y1 - 0.02 ? roof : col;
      this.quad(mat, [-w(p[1]), p[1], p[0]], [w(p[1]), p[1], p[0]], [w(q[1]), q[1], q[0]], [-w(q[1]), q[1], q[0]], c, surf);
    }
  }

  build(scene, disposables) {
    const grp = new THREE.Group(); this.heap = new Heap();
    for (const [, b] of this.chunks) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.pos.done(), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.nor.done(), 3));
      g.setAttribute('color', new THREE.BufferAttribute(b.col.done(), 3));
      if (b.uv) g.setAttribute('uv', new THREE.BufferAttribute(b.uv.done(), 2));
      if (b.surf) g.setAttribute('aSurf', new THREE.BufferAttribute(b.surf.done(), 4));
      const m = new THREE.Mesh(bySize(g), this.mats[b.mat]);
      m.castShadow = m.receiveShadow = true; this.heap.add(m);
      grp.add(m); disposables.push(g);
    }
    for (const k in this.mats) disposables.push(this.mats[k]);
    scene.add(grp);
    this.group = grp;
    this.chunks.clear();
    return grp;
  }
}
