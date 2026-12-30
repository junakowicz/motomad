import * as THREE from 'three';
import { sight, now as lvl } from './detail.js';
import { shared, HOLE } from './materials.js';
import { canSink } from './events.js';
import { snug, onCard } from './lod.js';

// ---------------------------------------------------------------------------
// Terrain — one heightfield the whole stage agrees on. height(x,z) is the
// single source of truth: the mesh is built from it and every prop is stood
// on it. Near the road it follows the roadbed, then rolls out into hills,
// cuttings, river gorges and coastline depending on the stage and the zone.
// ---------------------------------------------------------------------------

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function hash(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), fx), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
}
export function fbm(x, z, o = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) {
    s += a * vnoise(x, z); n += a; a *= 0.5;
    const t = x * 1.62 - z * 1.18 + 13.7; z = x * 1.18 + z * 1.62 + 5.1; x = t;
  }
  return s / n;
}

// the roadside strip: height at sample s, d metres from the centre line
export const vergeAt = (s, d, side, hw) => { const x = s.x + s.nx * d * side, z = s.z + s.nz * d * side, e = d - hw; return s.y - 0.05 - 0.23 * sstep(0.1, 2.6, e) + (fbm(x / 2.7, z / 2.7, 3) - 0.5) * 0.34 * sstep(0.3, 2.5, e); };
const vergeOffs = (hw, wd) => [hw - 0.7, hw + 0.15, hw + 0.7, hw + 1.6, hw + 3, hw + 4.8, wd - 0.6, wd + 1.4, wd + 4.5];
// the same surface between its vertices, for tyres and their tracks
export function vergeY(T, s, lateral) {
  const f = Math.min(T.N - 1.001, Math.max(0, s / T.ds)), i = Math.floor(f), u = f - i, side = lateral >= 0 ? 1 : -1, O = vergeOffs(T.halfWidth, T.wallDist).slice(0, 7).sort((a, b) => a - b), d = Math.min(Math.abs(lateral), O[6]);
  let k = 0; while (k < 5 && O[k + 1] < d) k++; const w = Math.min(1, Math.max(0, (d - O[k]) / (O[k + 1] - O[k] || 1))), h = (n) => { const S = T.samples[n], a = vergeAt(S, O[k], side, T.halfWidth); return a + (vergeAt(S, O[k + 1], side, T.halfWidth) - a) * w; };
  const a = h(i); return a + (h(i + 1) - a) * u;
}

export class Terrain {
  constructor(track, look) {
    this.t = track; this.look = look;
    this.off = (track.def.id.length * 137.7 + track.def.id.charCodeAt(0) * 31.3) % 1000;
    const S = track.samples, N = track.N;
    this.step = 4;
    const nC = Math.ceil(N / this.step);
    this.cx = new Float32Array(nC); this.cz = new Float32Array(nC); this.cy = new Float32Array(nC);
    for (let k = 0; k < nC; k++) { const s = S[Math.min(N - 1, k * this.step)]; this.cx[k] = s.x; this.cz[k] = s.z; this.cy[k] = s.y; }
    this.nC = nC;

    // per-sample ground recipe, blurred so zones dissolve into each other
    const keys = ['ash', 'crack', 'grass', 'rubble', 'mud', 'rock', 'field', 'sand', 'cut', 'lake', 'tunnel', 'urban', 'edge', 'wall', 'bore', 'drop'];
    this.rec = {};
    for (const k of keys) this.rec[k] = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const s = i * track.ds;
      const m = track.moodAt ? track.moodAt(s) : null;
      if (m && m.ground) for (const k in m.ground) this.rec[k][i] = m.ground[k];
      const z = track.zoneAt(s / track.length);
      if (z === 'cut') this.rec.cut[i] = 1;
      if (z === 'lake') this.rec.lake[i] = 1;
      if (track.isInTunnel(s)) this.rec.tunnel[i] = this.rec.bore[i] = 1;
      const d = track.districtAt ? track.districtAt(s) : null;
      if (d && d.urban) this.rec.urban[i] = d.urban;
    }
    const W = Math.round(28 / track.ds);
    for (const k of keys) {
      if (k === 'tunnel') continue;
      const src = this.rec[k], dst = new Float32Array(N);
      let acc = 0;
      for (let i = -W; i < N + W; i++) {
        acc += src[Math.min(N - 1, Math.max(0, i + W))] || 0;
        acc -= src[Math.min(N - 1, Math.max(0, i - W - 1))] || 0;
        if (i >= 0 && i < N) dst[i] = Math.max(0, Math.min(1, acc / (2 * W + 1)));
      }
      this.rec[k] = dst;
    }

    // river gorges under the bridges
    this.rivers = (track.def.bridges || []).map((b) => {
      const i0 = Math.max(0, Math.floor(b.from * (N - 1))), i1 = Math.min(N - 1, Math.floor(b.to * (N - 1)));
      const m = S[(i0 + i1) >> 1];
      let minY = Infinity;
      for (let i = i0; i <= i1; i++) minY = Math.min(minY, S[i].y);
      const len = (i1 - i0) * track.ds;
      return { x: m.x, z: m.z, tx: m.tx, tz: m.tz, nx: m.nx, nz: m.nz, half: len * 0.42, i0, i1,
        waterY: track.def.seaSide ? track.def.seaLevel - 4 : minY - (b.deep ?? (track.def.clouds != null ? 60 : Math.max(9, Math.min(17, len * 0.1)))), water: !!b.water };
    });
    this.sea = track.def.seaLevel ?? (track.def.island ? -3.2 : null);
    this.seaSide = track.def.seaSide || 0; // a road along the lip of the land
    // lakes: water sits below the lowest road in the flooded stretch
    this.lakes = [];
    for (const z of track.def.zones || []) {
      if (z.kind !== 'lake') continue;
      let minY = Infinity;
      for (let i = Math.floor(z.from * (N - 1)); i <= Math.floor(z.to * (N - 1)); i++) minY = Math.min(minY, S[i].y);
      this.lakes.push({ ...z, y: minY - 1.5 });
    }
    this._q = { d: 0, i: 0, base: 0, side: 1 };
  }

  // nearest road sample, signed side, and a smooth regional elevation.
  // near: what near() worked out for the square this point is in, if there is one
  query(x, z, near = null) {
    let best = Infinity, bi = 0, sw = 0, sy = 0;
    const { cx, cz, cy, nC } = this;
    if (near) {
      for (const k of near.k) { const dx = x - cx[k], dz = z - cz[k], d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; bi = k; } }
      sw = 1; sy = near.base(x, z);
    } else for (let k = 0; k < nC; k++) {
      const dx = x - cx[k], dz = z - cz[k], d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = k; }
      const w = 1 / ((d2 + 2500) * (d2 + 2500));
      sw += w; sy += w * cy[k];
    }
    const S = this.t.samples, N = this.t.N;
    let b2 = Infinity, si = 0;
    const c = bi * this.step;
    for (let i = Math.max(0, c - this.step); i <= Math.min(N - 1, c + this.step); i++) {
      const dx = x - S[i].x, dz = z - S[i].z, d2 = dx * dx + dz * dz;
      if (d2 < b2) { b2 = d2; si = i; }
    }
    const s = S[si];
    const along = (x - s.x) * s.tx + (z - s.z) * s.tz;
    const lat = (x - s.x) * s.nx + (z - s.z) * s.nz;
    const q = this._q;
    q.i = si; q.base = sy / sw; q.side = lat >= 0 ? 1 : -1; q.lat = lat;
    q.over = si === N - 1 ? Math.max(0, along) : si === 0 ? Math.max(0, -along) : 0; // metres past either end of the road
    q.d = Math.abs(along) <= this.t.ds ? Math.abs(lat) : Math.sqrt(b2);
    // interpolate road height so slopes don't terrace
    const j = Math.max(0, Math.min(N - 1, si + (along >= 0 ? 1 : -1)));
    q.y = lerp(s.y, S[j].y, Math.min(1, Math.abs(along) / this.t.ds));
    return q;
  }

  height(x, z) { return this.heightQ(x, z, this.query(x, z)); }

  // A tile asks for more than a thousand points close together. The road samples any of
  // them can be nearest to are few, and the regional elevation bends so slowly that a
  // point every 12 m and a smooth curve between them says the same, to 2 cm at the very worst.
  // The points lie on one grid for the whole land, so tiles still meet exactly.
  near(x0, z0, size, st) {
    const { cx, cz, cy, nC } = this, a = x0 - st, b = z0 - st, c = x0 + size + st, d = z0 + size + st, lo = new Float64Array(nC); let least = Infinity;
    for (let k = 0; k < nC; k++) {
      const x = cx[k], z = cz[k], nx = Math.max(a - x, 0, x - c), nz = Math.max(b - z, 0, z - d), fx = Math.max(Math.abs(x - a), Math.abs(x - c)), fz = Math.max(Math.abs(z - b), Math.abs(z - d));
      lo[k] = nx * nx + nz * nz; const f = fx * fx + fz * fz; if (f < least) least = f;
    }
    const k = []; for (let i = 0; i < nC; i++) if (lo[i] <= least) k.push(i);
    const G = 12, n = size / G + 5, B = new Float64Array(n * n), ox = x0 - 2 * G, oz = z0 - 2 * G;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ox + i * G, z = oz + j * G; let sw = 0, sy = 0;
      for (let q = 0; q < nC; q++) { const dx = x - cx[q], dz = z - cz[q], e = dx * dx + dz * dz + 2500, w = 1 / (e * e); sw += w; sy += w * cy[q]; }
      B[j * n + i] = sy / sw;
    }
    const cub = (p, q, r, s, t) => q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
    return { k, base: (x, z) => {
      const u = (x - ox) / G, v = (z - oz) / G, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, o = (j - 1) * n + i - 1;
      return cub(cub(B[o], B[o + 1], B[o + 2], B[o + 3], s), cub(B[o + n], B[o + n + 1], B[o + n + 2], B[o + n + 3], s), cub(B[o + 2 * n], B[o + 2 * n + 1], B[o + 2 * n + 2], B[o + 2 * n + 3], s), cub(B[o + 3 * n], B[o + 3 * n + 1], B[o + 3 * n + 2], B[o + 3 * n + 3], s), t);
    } };
  }

  // 0 bare rock .. 1 snowfield
  snowAt(x, z, h) { const S = this.t.def.snow; return S ? sstep(S[0], S[1], h + (fbm(x / 60, z / 60 + 4, 3) - 0.5) * 60) : 0; }

  heightQ(x, z, q) {
    const T = this.t, L = this.look, wd = T.wallDist, dd = q.d - wd, i = q.i, o = this.off;
    const R = this.rec;
    const cut = R.cut[i], lake = R.lake[i], urban = R.urban[i];
    // rolling country
    const n1 = fbm(x / 310 + o, z / 310 - o, 4), n2 = fbm(x / 46 + o, z / 46, 3), n3 = vnoise(x / 9, z / 9);
    let far = q.base - 0.6 + (Math.pow(n1, 1.6) * 1.9 - 0.42) * L.hills * sstep(12 + urban * 50, 300, dd);
    if (T.def.valley) far += (24 + 36 * n1) * sstep(16, 125, dd) * (1 - R.lake[i]);
    far += (n2 - 0.42) * (5.2 - 3.5 * urban) * sstep(3, 34, dd);
    const near = q.y - 0.32 + (n3 - 0.5) * 0.34 * sstep(-2, 4, dd);
    let h = lerp(near, far, sstep(5 + urban * 14, 64 + urban * 60, dd));
    // blasted cutting: benches of raw rock right behind the fence
    if (cut > 0.01) {
      const jag = fbm(x / 13 + 3, z / 13, 3);
      const f1 = sstep(2.0 + jag * 3.5, 6.5 + jag * 3, dd) * 7.5, f2 = sstep(12 + jag * 5, 18 + jag * 5, dd) * (6 + 9 * n1), f3 = sstep(30 + jag * 9, 42 + jag * 9, dd) * 10 * n1;
      h += (f1 + f2 + f3) * cut * (0.72 + 0.55 * n2);
    }
    // sand waves
    if (R.sand[i] > 0.01) {
      const w = x * 0.021 + z * 0.012 + n2 * 0.9;
      const r = Math.pow(0.5 + 0.5 * Math.sin(w * 6.283), 1.7);
      h += r * 7.5 * R.sand[i] * sstep(4, 46, dd);
    }
    if (R.rubble[i] > 0.01) h += Math.max(0, n2 - 0.5) * 6 * R.rubble[i] * sstep(2, 10, dd);
    if (lake > 0.01) {
      let ly = -1e9; const f = i / (T.N - 1);
      for (const k of this.lakes) if (f > k.from - 0.03 && f < k.to + 0.03) ly = k.y;
      if (ly > -1e8) h = lerp(h, Math.min(h, ly - 2.6 + (n2 - 0.4) * 5.0), lake * sstep(1.5, 13, dd));
    }
    if (this.t.def.snow) { // a real mountain: crags standing off the road, and long falls between
      const cr = 1 - Math.abs(2 * fbm(x / 230 + o, z / 230 + 7, 3) - 1);
      const out = sstep(55, 360, dd), cr2 = 1 - Math.abs(2 * fbm(x / 58 - o, z / 58, 3) - 1);
      h += (Math.pow(cr, 3.4) * 120 + cr * cr2 * cr2 * 34) * sstep(34, 230, dd) - out * Math.max(0, q.base + 10) * 0.97 + out * Math.pow(cr, 4.5) * Math.max(60, q.base) * 0.95;
      if (R.drop[i] > 0.01 && q.side === T.def.dropSide) { const e = dd - Math.max(2, R.edge[i] * 100 + (n2 - 0.45) * 14); h = lerp(h, q.y - 104 + cr * 34 + Math.pow(cr, 4) * 120 * sstep(190, 420, dd), R.drop[i] * (1 - sstep(70, 190, q.over)) * (0.42 * sstep(0, 13, e) + 0.58 * sstep(8, 80, e))); }
      if (q.over > 0) h = lerp(h, q.y - 0.35 + (n2 - 0.5) * 0.8, sstep(0, 14, q.over) * (1 - sstep(50, 105, Math.abs(q.lat))) * (1 - sstep(165, 250, q.over))); // level ground past the road's end
    }
    if (T.def.land) h = T.def.land(this, x, z, q); // a road that lays its own ground on the sea (worlds/skin.js)
    else if (this.seaSide) {
      const jag = fbm(x / 17 + o, z / 17, 3) - 0.5, nose = fbm(x / 64 + 9, z / 64 - o, 2) - 0.5;
      if (q.side === this.seaSide) { // turf to the lip, then chalk, straight down into the surf
        const tun = R.tunnel[i], lip = Math.max(tun ? 15 + jag * 6 : 1.6, R.edge[i] * 100 * (1 + nose * 0.9) + jag * 7), e = dd - lip; let top = near + (n2 - 0.42) * 2.6 * sstep(3, 24, dd); if (tun) top = q.y + 7.5 + sstep(-14, 40, dd) * (10 + 22 * n1);
        const reef = Math.max(0, fbm(x / 12, z / 12 + o, 3) - 0.47) * 58 * sstep(74, 14, e), foot = this.sea - 8.5 + reef;
        const fall = 0.62 * sstep(-0.5, 3, e) + 0.38 * sstep(2.5, 7, e); // the visible face is wonders.js cliffs()
        h = lerp(top, foot, fall);
      } else if (R.wall[i] > 0.01) h += R.wall[i] * (sstep(1.4 + jag * 4, 7 + jag * 5, dd) * 10 + sstep(12 + jag * 9, 19 + jag * 9, dd) * (9 + 13 * n1) + sstep(30, 48, dd) * 18 * n1);
    } else if (this.sea != null) {
      // ragged coastline: headlands and coves
      const reach = 58 + (n1 - 0.35) * 150 + n2 * 18;
      h = lerp(h, this.sea - 7 - n2 * 3, sstep(reach, reach + 36, dd));
    }
    for (const r of this.rivers) {
      const dx = x - r.x, dz = z - r.z, u = dx * r.tx + dz * r.tz, v = dx * r.nx + dz * r.nz;
      if (Math.abs(v) > 460 || Math.abs(u) > r.half * 2.4 + 40) continue;
      const me = Math.sin(v * 0.012 + o) * 16 * sstep(20, 120, Math.abs(v)) + (n2 - 0.5) * 10;
      const inB = i >= r.i0 - 3 && i <= r.i1 + 3;
      const guard = inB ? 1 : sstep(3, 42, dd);
      const c2 = sstep(r.half + 9, r.half * 0.45, Math.abs(u + me)) * guard * sstep(460, 300, Math.abs(v));
      h = lerp(h, Math.min(h, r.waterY - 3.4), c2);
    }
    // mountain over a tunnel; the mesh drops its mouth triangles
    const spur = T.def.snow || this.seaSide; // here the hill over a bore melts into the land instead of ending in a wall
    if (spur && dd > 4 && R.bore[i] > 0.01 && !(this.seaSide && q.side === this.seaSide)) { const k = lerp(R.tunnel[i], R.bore[i], sstep(4, 14, dd)) * sstep(230, 45, dd); h = lerp(h, Math.max(h, q.y + 7.5 + sstep(-14, 40, dd) * (10 + 22 * n1)), k); }
    else if (R.tunnel[i] && !(spur && dd > 0)) h = Math.max(h, q.y + 7.5 + sstep(-14, 40, dd) * (10 + 22 * n1));
    else if (dd < 0) h -= sstep(2.5, -2, dd) * 0.9; // duck under the verge ribbon
    if (T.def.dig) h = T.def.dig(h, x, z, q, this); // a road may shape its own ground
    return h;
  }

  // ---- mesh --------------------------------------------------------------

  build(scene, bakery, grimeSet) {
    const T = this.t, L = this.look, S = T.samples;
    this.mat = this.makeMaterial(bakery, grimeSet);
    this.group = new THREE.Group();
    const reach = sight(T.def.fogDist) * 0.98;
    const ROOT = 384;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
    const cd = (x, z, half) => { // distance from the road to a cell
      let b = Infinity;
      for (let k = 0; k < this.nC; k++) {
        const dx = Math.max(0, Math.abs(x - this.cx[k]) - half), dz = Math.max(0, Math.abs(z - this.cz[k]) - half);
        const d = dx * dx + dz * dz; if (d < b) b = d;
      }
      return Math.sqrt(b);
    };
    const rec = (x, z, size) => {
      const half = size / 2, d = cd(x + half, z + half, half);
      if (d > reach) return;
      if (size > 96 && d < size * 0.42) {
        if (half === 96) this.sheet = []; // the four finest tiles of a square go out together: one draw call, not four
        for (const [a, b] of [[0, 0], [half, 0], [0, half], [half, half]]) rec(x + a, z + b, half);
        if (half === 96) { this.lay(this.sheet, true); this.sheet = null; }
        return;
      }
      const one = this.chunk(x, z, size, size === 96 ? 32 : 24); if (!one) return; if (this.sheet) this.sheet.push(one); else this.lay([one], size === 96);
    };
    for (let x = Math.floor((x0 - reach) / ROOT) * ROOT; x < x1 + reach; x += ROOT)
      for (let z = Math.floor((z0 - reach) / ROOT) * ROOT; z < z1 + reach; z += ROOT) rec(x, z, ROOT);
    scene.add(this.group);
  }

  // ground recipe at a point -> layer weights + tint
  paint(q, x, z, out) {
    const M = this.look.mix, R = this.rec, i = q.i, dd = q.d - this.t.wallDist;
    const n = fbm(x / 58 + 7, z / 58, 3);
    const ash = R.ash[i], crack = R.crack[i], gz = R.grass[i], rub = R.rubble[i], mud = R.mud[i], field = R.field[i], sand = R.sand[i], rock = R.rock[i], urb = R.urban[i];
    out[0] = Math.max(0, Math.min(1, M.grass * (0.55 + 0.9 * n) + gz * 0.35 + field * 0.6 - ash * 0.6 - crack * 0.7 - rub * 0.35 - sand * 0.9 - urb * 0.2 - rock * 0.3));
    out[1] = Math.max(0, Math.min(1, M.gravel * (0.5 + n) + rub * 0.55 + rock * 0.35 + ash * 0.15 + urb * 0.25 - sand * 0.4 - field * 0.3));
    out[2] = Math.max(0, Math.min(1, M.sand * (0.4 + 1.1 * n) + sand * 0.9 + (this.sea != null ? sstep(8, 0, this._h - this.sea) * 0.9 : 0) - gz * 0.3));
    out[3] = Math.max(0, Math.min(1, rock * 0.25));
    let r = 1, g = 1, b = 1;
    const mixc = (cr, cg, cb, k) => { r = lerp(r, cr, k); g = lerp(g, cg, k); b = lerp(b, cb, k); };
    mixc(0.26, 0.23, 0.21, ash * 0.92 * (0.6 + 0.4 * n)); mixc(1.12, 1.06, 0.96, crack * 0.6); mixc(0.62, 0.58, 0.5, mud * 0.8);
    mixc(1.22, 1.05, 0.68, field * 0.6); mixc(0.78, 0.85, 0.68, gz * 0.6); mixc(0.74, 0.72, 0.71, Math.max(rub, urb * 0.6) * 0.7);
    const v = 0.82 + 0.36 * fbm(x / 21, z / 21 + 9, 2);
    // wet shoreline
    if (this.sea != null) { const w = sstep(2.2, 0.2, this._h - this.sea); r *= 1 - 0.5 * w; g *= 1 - 0.45 * w; b *= 1 - 0.4 * w; }
    out[4] = r * v; out[5] = g * v; out[6] = b * v;
    if (this.t.def.snow) { const k = this.snowAt(x, z, this._h); out[0] *= 1 - k; out[1] *= 1 - 0.85 * k; out[2] = Math.max(out[2] * (1 - k), k * 1.1); out[3] *= 1 - 0.6 * k; for (const [c, w] of [[4, 1.32], [5, 1.38], [6, 1.5]]) out[c] = lerp(out[c], w * (0.9 + 0.2 * n), k); }
    if (this.t.def.tint) this.t.def.tint(this, x, z, q, out);
    void dd;
  }

  chunk(x0, z0, size, div) {
    const n = div + 3, st = size / div; // one-cell apron for seamless normals
    const H = new Float32Array(n * n), out = new Float32Array(7);
    const cols = new Float32Array((div + 1) * (div + 1) * 3), mix = new Float32Array((div + 1) * (div + 1) * 4);
    const dist = new Float32Array((div + 1) * (div + 1)), tun = new Uint8Array((div + 1) * (div + 1));
    const near = st < 12 ? this.near(x0, z0, size, st) : null;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + (i - 1) * st, z = z0 + (j - 1) * st;
      const q = this.query(x, z, near), h = this.heightQ(x, z, q);
      H[j * n + i] = h;
      if (i >= 1 && j >= 1 && i <= div + 1 && j <= div + 1) {
        const k = (j - 1) * (div + 1) + i - 1;
        this._h = h; this.paint(q, x, z, out);
        mix.set([out[0], out[1], out[2], out[3]], k * 4); cols.set([out[4], out[5], out[6]], k * 3);
        dist[k] = q.d; tun[k] = this.rec.tunnel[q.i] ? 1 : 0;
      }
    }
    if ((this.seaSide || this.t.def.land) && H.every((h) => h < this.sea - 1.5)) return null; // open sea floor: nobody will look
    const m = div + 1, V = m * m + m * 4;
    const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), aM = new Float32Array(V * 4), aC = new Float32Array(V * 3);
    let k = 0;
    const put = (i, j, drop) => {
      const c = (j + 1) * n + i + 1, l = H[c - 1], r = H[c + 1], u = H[c - n], d = H[c + n];
      const nx = l - r, ny = 2 * st, nz = u - d, il = 1 / Math.hypot(nx, ny, nz), s = j * m + i;
      pos.set([x0 + i * st, H[c] - drop, z0 + j * st], k * 3); nor.set([nx * il, ny * il, nz * il], k * 3);
      aM.set(mix.subarray(s * 4, s * 4 + 4), k * 4); aC.set(cols.subarray(s * 3, s * 3 + 3), k * 3);
      return k++;
    };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) put(i, j, 0);
    const idx = [], far = []; // far: the same ground with a quarter of the triangles
    const mouth = this.t.halfWidth + 4.5;
    const open = (i, j) => { const a = j * m + i, b = a + 1, c = a + m, d = c + 1, mixT = tun[a] + tun[b] + tun[c] + tun[d]; return mixT > 0 && mixT < 4 && Math.min(dist[a], dist[b], dist[c], dist[d]) < mouth; }; // tunnel mouth
    for (let j = 0; j < div; j++) for (let i = 0; i < div; i++) {
      if (open(i, j)) continue; const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    for (let j = 0; j < div; j += 2) for (let i = 0; i < div; i += 2) {
      const holes = open(i, j) || open(i + 1, j) || open(i, j + 1) || open(i + 1, j + 1), n2 = holes ? 1 : 2;
      for (let v = 0; v < 2; v += n2) for (let u = 0; u < 2; u += n2) { if (holes && open(i + u, j + v)) continue; const a = (j + v) * m + i + u, b = a + n2, c = a + m * n2, d = c + n2; far.push(a, c, b, b, c, d); }
    }
    // skirts hide the seams between resolutions
    const drop = size * 0.05;
    for (const e of [0, 1, 2, 3]) {
      const b0 = k;
      for (let t = 0; t < m; t++) put(e === 0 ? t : e === 1 ? div : e === 2 ? t : 0, e === 0 ? 0 : e === 1 ? t : e === 2 ? div : t, drop);
      for (let t = 0; t < div; t++) {
        const g = (u) => (e === 0 ? u : e === 1 ? u * m + div : e === 2 ? div * m + u : u * m);
        const a = g(t), b = g(t + 1), c = b0 + t, d = b0 + t + 1;
        if ((tun[a] || tun[b]) && Math.min(dist[a], dist[b]) < mouth + 6) continue; // never hang into a bore
        for (const I of [idx, far]) if (e === 0 || e === 1) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d);
      }
    }
    return { pos, nor, aM, aC, idx, far };
  }

  // tiles into one mesh; its index holds the full ground first, then the coarse one
  lay(tiles, cast) {
    if (!tiles.length) return; const geo = new THREE.BufferGeometry(), join = (k, n) => { const a = new Float32Array(tiles.reduce((q, t) => q + t[k].length, 0)); let o = 0; for (const t of tiles) { a.set(t[k], o); o += t[k].length; } return new THREE.BufferAttribute(a, n); };
    geo.setAttribute('position', join('pos', 3)); geo.setAttribute('normal', join('nor', 3)); geo.setAttribute('aMix', join('aM', 4)); geo.setAttribute('color', join('aC', 3));
    const all = []; let full = 0; for (const k of ['idx', 'far']) { let v0 = 0; for (const t of tiles) { for (const i of t[k]) all.push(i + v0); v0 += t.pos.length / 3; } if (k === 'idx') full = all.length; }
    geo.setIndex(all); geo.setDrawRange(0, full); if (lvl.lean) snug(geo);
    const mesh = new THREE.Mesh(geo, this.mat); mesh.receiveShadow = true; mesh.castShadow = cast; mesh.layers.enable(1); mesh.matrixAutoUpdate = false;
    this.group.add(mesh); this.t.disposables.push(geo); this.keep(mesh, full, all.length - full); if (lvl.rank < 1) onCard(geo);
  }

  // every piece of ground, and the part of its index the coarse version lives in
  keep(mesh, full, rest = 0) { const g = mesh.geometry; g.computeBoundingBox(); g.computeBoundingSphere(); (this.pieces ||= []).push({ m: mesh, g, b: g.boundingBox, full, rest, far: false }); }

  // coarse: metres from which a quarter of the triangles will do; soft: how far the depth pass needs ground
  view(cam, coarse, soft) {
    const x = cam.position.x, z = cam.position.z;
    for (const p of this.pieces || []) { const b = p.b, dx = Math.max(b.min.x - x, 0, x - b.max.x), dz = Math.max(b.min.z - z, 0, z - b.max.z), d = Math.sqrt(dx * dx + dz * dz), far = p.rest > 0 && d > coarse * (p.far ? 0.9 : 1);
      p.m.visible = d < cam.far; p.m.layers.mask = d < soft ? 3 : 1; if (far !== p.far) { p.far = far; if (far) p.g.setDrawRange(p.full, p.rest); else p.g.setDrawRange(0, p.full); } }
  }

  // roadside strip sharing the terrain material: exact against the road
  // edge where a 3 m grid would poke through the tarmac
  buildVerge(scene) {
    const T = this.t, S = T.samples, hw = T.halfWidth, wd = T.wallDist;
    const offs = vergeOffs(hw, wd);
    const out = new Float32Array(7);
    const CH = 60;
    for (let c0 = 0; c0 < T.N - 1; c0 += CH) {
      const c1 = Math.min(T.N - 1, c0 + CH), rows = c1 - c0 + 1, m = offs.length;
      const pos = new Float32Array(rows * m * 6), aM = new Float32Array(rows * m * 8), aC = new Float32Array(rows * m * 6);
      const idx = [];
      for (const side of [1, -1]) for (let r = 0; r < rows; r++) {
        const i = c0 + r, s = S[i];
        for (let k = 0; k < m; k++) {
          const d = offs[k], x = s.x + s.nx * d * side, z = s.z + s.nz * d * side, v = r * m + k + (side > 0 ? 0 : rows * m);
          const e = d - hw;
          let y = vergeAt(s, d, side, hw);
          const q = { d, i, y: s.y, base: s.y, side };
          if (k >= m - 2 && side === this.seaSide) y = Math.min(y, this.height(x, z) + 0.1);
          else if (k >= m - 2) y = Math.max(y, Math.min(this.height(x, z), s.y + 1.2)) - (k === m - 1 ? 0.35 : 0);
          pos.set([x, y, z], v * 3);
          this._h = y; this.paint(q, x, z, out);
          const w = sstep(2.6, 0.2, e); // spilled gravel and dust right at the edge
          aM.set([out[0] * (1 - w * 0.85), Math.min(1, out[1] + w * 0.55), out[2], out[3]], v * 4);
          aC.set([out[4], out[5], out[6]], v * 3);
          if (r && k && !T.isOnBridge(i * T.ds) && !T.isOnBridge((i - 1) * T.ds)) {
            const a = v - m - 1, b = v - m, c = v - 1;
            if (side > 0) idx.push(a, c, b, b, c, v); else idx.push(a, b, c, b, v, c);
          }
        }
      }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aMix', new THREE.BufferAttribute(aM, 4));
      g.setAttribute('color', new THREE.BufferAttribute(aC, 3));
      g.setIndex(idx); g.computeVertexNormals(); if (lvl.lean) snug(g);
      const mesh = new THREE.Mesh(g, this.mat);
      mesh.receiveShadow = true; mesh.layers.enable(1); mesh.matrixAutoUpdate = false;
      scene.add(mesh); T.disposables.push(g); this.keep(mesh, idx.length); if (lvl.rank < 1) onCard(g);
    }
  }

  makeMaterial(bakery, grime) {
    const G = this.look.ground, c = (x) => new THREE.Color(x).multiplyScalar(1.55);
    const s = {}; for (const k of ['soil', 'grass', 'gravel', 'rock', 'sand']) s[k] = bakery.get(k, { relief: k === 'grass' ? 0.07 : k === 'rock' ? 0.22 : 0.09, metres: 4 });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), rank = lvl.rank;
    // the ground fills half the picture. Up close every layer is laid out twice, at two sizes, so that no tile
    // shows, each with its own relief; LOW lays them once with one relief for all, LOWEST paints it flat
    const two = (k, a, b, f) => (rank > 1 ? `mix(texture2D(t_${k},${a}),texture2D(t_${k},${b}),${f})` : `texture2D(t_${k},${a})`);
    mat.onBeforeCompile = (sh) => {
      const U = sh.uniforms;
      for (const k in s) {
        U['t_' + k] = { value: s[k].map }; U['n_' + k] = { value: s[k].normal };
        U['c_' + k] = { value: c(G[k]) };
      }
      U.tGrime = { value: grime.map }; U.uWetK = shared.wet;
      const hole = canSink(this.t.def?.id); if (hole) HOLE.uniforms(sh);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aMix; varying vec4 vMix; varying vec3 vTW; varying vec3 vTN;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvMix=aMix; vTW=(modelMatrix*vec4(transformed,1.0)).xyz; vTN=objectNormal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec4 vMix; varying vec3 vTW; varying vec3 vTN; uniform sampler2D tGrime; uniform float uWetK; ${hole ? HOLE.decl : ''}
          ${Object.keys(s).map((k) => `uniform sampler2D t_${k}, n_${k}; uniform vec3 c_${k};`).join('\n')}
          vec3 gNrm; float gRough; float gPud;`)
        .replace('#include <color_fragment>', `
          ${hole ? HOLE.cut('vTW') : ''}
          { vec2 p=vTW.xz; vec3 N=normalize(vTN); vec2 u1=p*0.25, u2=mat2(0.8,-0.6,0.6,0.8)*p*0.061; float dist=length(vViewPosition);
            vec4 g1=texture2D(tGrime,p*0.021), g2=texture2D(tGrime,p*0.0043+0.3);
            float farK=smoothstep(14.0,70.0,dist)*0.6;
            // rock on the steeps, projected from the side it faces
            vec3 aN=abs(N); vec2 rp=(aN.x>aN.z?vTW.zy:vTW.xy)*vec2(0.16,0.16); float steep=smoothstep(0.80,0.58,N.y+(g1.a-0.6)*0.25);
            vec4 so=${two('soil', 'u1', 'u2', 'farK')};
            vec4 gr=${two('grass', 'u1*1.1', 'u2*1.7', 'farK')};
            vec4 gv=${two('gravel', 'u1*0.8', 'u2', 'farK')};
            vec4 sa=${two('sand', 'u1*0.7', 'u2*0.9', 'farK*0.8')};
            vec4 ro=${two('rock', 'rp', 'rp*0.23+0.4', '0.45')};
            float ng=g1.r*0.6+g1.a*0.4, nb=g2.r;
            float wG=smoothstep(0.0,0.35,vMix.x*1.25-ng*0.75-nb*0.15+0.12), wV=smoothstep(0.0,0.3,vMix.y*1.15-g1.g*0.4-(1.0-ng)*0.72+0.05), wS=smoothstep(0.0,0.4,vMix.z*1.3-ng*0.7);
            vec4 W=vec4(1.0,wV*1.6,wS*1.8,wG*1.9); W*=vec4(0.35+so.a,0.25+gv.a,0.45+sa.a*0.7,0.3+gr.a); W=pow(W,vec4(3.0)); W/=dot(W,vec4(1.0));
            float wR=clamp(max(steep,vMix.w*step(0.5,ng)),0.0,1.0); wR=smoothstep(0.25,0.75,wR+(ro.a-0.5)*0.35*step(0.01,wR));
            vec3 col=so.rgb*c_soil*W.x+gv.rgb*c_gravel*W.y+sa.rgb*c_sand*W.z+gr.rgb*c_grass*W.w; col=mix(col,ro.rgb*c_rock,wR);
            col*=0.78+0.44*g2.a; col*=0.84+0.32*g1.a; col*=1.0-0.22*smoothstep(0.35,0.8,g2.r);
            float hh=mix(so.a*W.x+gv.a*W.y+sa.a*W.z+gr.a*W.w,ro.a,wR);
            ${rank > 0 ? `vec2 t=(${rank > 1 ? 'texture2D(n_soil,u1).xy*W.x+texture2D(n_gravel,u1*0.8).xy*W.y+texture2D(n_sand,u1*0.7).xy*W.z+texture2D(n_grass,u1*1.1).xy*W.w' : 'texture2D(n_soil,u1).xy'})*2.0-1.0;
            float nf=clamp(1.0-dist/120.0,0.15,1.0); vec3 flatN=normalize(N+vec3(t.x,0.0,-t.y)*1.15*nf);
            vec2 tr=(texture2D(n_rock,rp).xy*2.0-1.0)*1.5; vec3 rN=normalize(N+(aN.x>aN.z?vec3(0.0,tr.y,tr.x):vec3(tr.x,tr.y,0.0)));
            gNrm=normalize(mix(flatN,rN,wR));` : 'gNrm=N;'} gRough=mix(0.96,0.88,wR);
            gPud=uWetK*smoothstep(0.52,0.36,ng*0.7+hh*0.45)*smoothstep(0.93,0.99,N.y); col*=1.0-uWetK*0.38; gRough=mix(gRough,0.6,uWetK*0.7); gRough=mix(gRough,0.05,gPud); gNrm=normalize(mix(gNrm,N,gPud)); col*=1.0-gPud*0.45;
            diffuseColor.rgb*=col*vColor.rgb; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNrm,0.0)).xyz);');
    };
    this.t.disposables.push(mat);
    return mat;
  }
}

// ---- open water -------------------------------------------------------------
export function waterMaterial(color, { rough = 0.09, horizon = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.0, transparent: true, opacity: 0.94 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.time; sh.uniforms.tGrime = shared.grime;
    if (horizon) { // open sea keeps its own colour far out, so there is a horizon and not just haze
      sh.uniforms.uHor = { value: horizon }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHor;')
        .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,uHor,.66*smoothstep(.12,.95,length(vFogW)/fogFar));'); }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWW;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWW; uniform float uTime; uniform sampler2D tGrime;
        float wh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        vec3 wn(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.-2.*f), du=6.*f*(1.-f); float a=wh(i),b=wh(i+vec2(1,0)),c=wh(i+vec2(0,1)),d=wh(i+1.);
          return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }`)
      .replace('#include <normal_fragment_maps>', `
        { vec2 p=vWW.xz; vec2 g=vec2(0.0); float d=length(vViewPosition); float t=uTime;
          g+=wn(p*0.23+vec2(t*.22,t*.13)).yz*.40; g+=wn(p*0.71-vec2(t*.31,-t*.2)).yz*.32; g+=wn(p*2.3+vec2(-t*.7,t*.5)).yz*.22*clamp(1.-d/90.,0.,1.); g+=wn(p*6.1+vec2(t*1.1,t*.9)).yz*.12*clamp(1.-d/30.,0.,1.);
          g*=0.30/(1.+d*.008); normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x,1.,-g.y)),0.)).xyz); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float sc=texture2D(tGrime,vWW.xz*.012+uTime*.0006).r; float sc2=texture2D(tGrime,vWW.xz*.09).a; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.1+vec3(.012,.012,.004),smoothstep(.5,.75,sc)*sc2); }`);
  };
  return m;
}
