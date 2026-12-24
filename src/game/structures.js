import { S, COL, hex } from './kit.js';

// ---------------------------------------------------------------------------
// The dead world, in parts. Every function models one thing in a local frame:
// origin on the ground, +z facing the road, x running along it. Buildings put
// their street front on z = 0 and grow away from the rider.
// ---------------------------------------------------------------------------

const pick = (r, a) => a[Math.floor(r() * a.length)];
const R = (r, a, b) => a + (b - a) * r();
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

export function rubble(K, r, w, d, n, { col = COL.conc, big = 1.3, brick = 0.25, bars = 0.3 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, q = Math.pow(r(), 0.7), x = Math.cos(a) * q * w / 2, z = Math.sin(a) * q * d / 2, s = big * (0.18 + r() * r() * 0.9), y = (1 - q) * big * 0.75;
    const c = r() < brick ? tint(COL.brick, R(r, 0.7, 1.2)) : tint(col, R(r, 0.6, 1.15));
    if (r() < 0.4) K.box('kit', s * R(r, 1, 2.4), s * R(r, 0.25, 0.5), s * R(r, 0.8, 1.6), { x, y: y - s * 0.15, z, ry: r() * 6.28, rx: R(r, -0.6, 0.6), rz: R(r, -0.6, 0.6), col: c, ao: 0.85 });
    else K.rock(s * 0.6, r, { x, y, z, col: c });
    if (r() < bars) K.beam([x, y, z], [x + R(r, -1, 1), y + R(r, 0.5, 1.7), z + R(r, -1, 1)], 0.045, { col: COL.rebar, surf: S.rust });
  }
}

// exposed concrete frame: what is left when the walls have gone
export function frame(K, r, { w, d, y0 = 0, floors, fh = 3.3, bay = 3.4, miss = 0.25, col = COL.conc }) {
  const nx = Math.max(1, Math.round(w / bay)), nz = Math.max(1, Math.round(d / (bay * 1.3)));
  const ax = w / nx, az = d / nz;
  const alive = Array.from({ length: (nx + 1) * (nz + 1) }, () => floors);
  const bx = r() * nx, bz = r() * nz, br = R(r, 0.8, 0.45 * nx + 1);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const q = Math.hypot(i - bx, j - bz); if (q < br) alive[j * (nx + 1) + i] = Math.floor((q / br) * floors); else if (r() < miss * 0.3) alive[j * (nx + 1) + i] -= 1 + Math.floor(r() * 2); }
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const h = Math.max(0, alive[j * (nx + 1) + i]) * fh, x = -w / 2 + i * ax, z = -d + j * az;
    if (h > 0) K.box('kit', 0.42, h + (r() < 0.6 ? R(r, 0, 1.3) : 0), 0.42, { x, y: y0, z, col: tint(col, R(r, 0.85, 1.1)), ao: 1 });
    if (r() < 0.55) for (let k = 0; k < 3; k++) K.beam([x, y0 + h, z], [x + R(r, -0.4, 0.4), y0 + h + R(r, 0.7, 2.2), z + R(r, -0.4, 0.4)], 0.05, { col: COL.rebar, surf: S.rust });
  }
  for (let f = 1; f <= floors; f++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const m = Math.min(alive[j * (nx + 1) + i], alive[j * (nx + 1) + i + 1], alive[(j + 1) * (nx + 1) + i], alive[(j + 1) * (nx + 1) + i + 1]);
    const x = -w / 2 + (i + 0.5) * ax, z = -d + (j + 0.5) * az, y = y0 + f * fh - 0.26;
    if (f <= m && r() > miss * 0.5) K.box('kit', ax + 0.1, 0.26, az + 0.1, { x, y, z, col: tint(col, R(r, 0.8, 1.05)), ao: 1 });
    else if (f === m + 1 && r() < 0.55) K.box('kit', ax * 0.95, 0.24, az * 0.95, { x, y: y - fh * 0.45, z, col: tint(col, 0.85), rz: R(r, 0.45, 0.95) * (r() < 0.5 ? 1 : -1), rx: R(r, -0.2, 0.2), ao: 1 });
    if (f <= m && r() < 0.16) K.box('brick', ax - 0.4, fh * R(r, 0.35, 0.9), 0.22, { x, y: y0 + (f - 1) * fh, z: z + az / 2, col: [0.9, 0.86, 0.8], uo: r() });
  }
}

export function vines(K, r, w, h, n, z = 0.12) { // register ivy sheets; flora turns them into cards
  for (let i = 0; i < n; i++) { const top = r() < 0.55; const vw = R(r, 2.4, 6.5), vh = Math.min(h, R(r, 3, 11)); K.ivy?.(R(r, -w / 2 + 1, w / 2 - 1), top ? h - vh * 0.5 + 0.6 : vh * 0.45, z + r() * 0.12, vw, vh, top); }
}

// ruined apartment / office block; massing of 1-3 volumes, broken crown
export function block(K, r, { w = 20, d = 13, floors = 7, over = 0, skin = null, shop = true, junk = true } = {}) {
  const sk = skin || pick(r, ['facadeA', 'facadeB', 'facadeC']);
  const bay = 3.4, fh = 3.3, tone = R(r, 0.72, 1.12), warm = R(r, 0.92, 1.05), col = [tone * warm, tone, tone * (2 - warm) * 0.97];
  w = Math.max(2, Math.round(w / bay)) * bay; d = Math.max(2, Math.round(d / bay)) * bay;
  const parts = w > 17 ? (r() < 0.5 ? 2 : 3) : 1;
  let x = -w / 2, bays = Math.round(w / bay);
  const y0 = shop ? 3.9 : 0;
  K.box('kit', w + 1.2, 6, d + 1.2, { y: -5.7, z: -d / 2, col: COL.concD });
  if (shop) {
    // ground floor: piers, dead shopfronts, a sagging canopy
    K.box('kit', w - 0.7, y0, d - 0.7, { z: -d / 2 - 0.1, col: COL.black, surf: S.rubber });
    for (let i = 0; i <= bays; i++) K.box('kit', 0.6, y0, 0.7, { x: -w / 2 + i * bay, z: -0.3, col: tint(COL.concD, tone) });
    for (let i = 0; i < bays; i++) { const q = r(), px = -w / 2 + (i + 0.5) * bay; if (q < 0.3) K.box('corr', bay - 0.6, y0 * R(r, 0.45, 0.95), 0.12, { x: px, y: q < 0.15 ? 0 : 0.4, z: -0.18, col: pick(r, [[0.8, 0.5, 0.4], [0.5, 0.6, 0.65], [0.8, 0.75, 0.6]]), rz: R(r, -0.05, 0.05) }); else if (q < 0.5) K.box('brick', bay - 0.6, R(r, 1, 3), 0.25, { x: px, z: -0.3, uo: r() }); else if (q < 0.62) for (let k = 0; k < 4; k++) K.beam([px - 1.2, 0.7 + k * 0.7, -0.1], [px + 1.2, 0.7 + k * 0.7 + R(r, -0.3, 0.3), -0.1], 0.22, { t2: 0.05, col: tint(COL.wood, R(r, 0.6, 1.2)), surf: S.wood }); }
    for (const s of [-1, 1]) K.box('brick', 0.3, y0, d, { x: s * (w / 2 - 0.1), z: -d / 2, col });
    K.box('kit', w + 0.5, 0.45, d + 0.5, { y: y0 - 0.45, z: -d / 2, col: tint(COL.conc, tone) });
    if (r() < 0.6) K.box('kit', w * R(r, 0.3, 0.9), 0.18, 2.4, { x: R(r, -2, 2), y: y0 - 0.9, z: 1.0, rx: R(r, 0.02, 0.4), rz: R(r, -0.06, 0.06), col: COL.steel, surf: S.rust });
  }
  for (let p = 0; p < parts; p++) {
    const pb = p === parts - 1 ? bays : Math.max(1, Math.round((bays / (parts - p)) * R(r, 0.8, 1.2))); bays -= pb;
    if (pb < 1) continue;
    const pw = pb * bay, cx = x + pw / 2; x += pw;
    const f = Math.max(2, Math.round(floors * R(r, 0.55, 1.05))), skel = r() < 0.55 ? Math.min(f - 1, 1 + Math.floor(r() * 3)) : 0, solid = f - skel, h = solid * fh;
    const dd = d - (r() < 0.35 ? bay : 0);
    K.at(cx, 0, 0, 0, () => {
      K.box(sk, pw, h, dd, { y: y0, z: -dd / 2, col, uo: Math.floor(r() * 4) / 4, vo: Math.floor(r() * 4) / 4, ao: 0.85 });
      // string courses, balconies and hung panels give the flat front depth
      for (let q = 1; q <= solid; q += 1 + Math.floor(r() * 3)) K.box('kit', pw + 0.3, 0.2, 0.34, { y: y0 + q * fh - 0.12, z: 0.1, col: tint(COL.conc, tone), ao: 1 });
      if (r() < 0.6) { const bi = Math.floor(r() * pb); for (let q = 1; q < solid; q++) { if (r() < 0.22) continue; const bx = -pw / 2 + (bi + 0.5) * bay, by = y0 + q * fh, sag = r() < 0.18 ? R(r, 0.2, 0.7) : 0; K.box('kit', bay * 0.92, 0.18, 1.35, { x: bx, y: by, z: 0.66, rx: sag, col: tint(COL.conc, tone), ao: 1 }); if (!sag) { K.box('kit', bay * 0.92, 0.95, 0.07, { x: bx, y: by + 0.15, z: 1.3, col: tint(pick(r, [COL.teal, COL.cream, COL.rust, COL.concD]), 0.9), surf: S.rust, ao: 1 }); } } }
      if (skel) frame(K, r, { w: pw - 0.3, d: dd - 0.3, y0: y0 + h, floors: skel, miss: 0.55 });
      else { K.box('kit', pw + 0.4, 0.9, 0.35, { y: y0 + h, z: 0, col: tint(COL.conc, tone) }); K.box('kit', pw + 0.4, 0.9, 0.35, { y: y0 + h, z: -dd, col: tint(COL.conc, tone) }); if (junk) roofJunk(K, r, pw, dd, y0 + h); }
      // a bite taken out of the corner: slabs hanging on their steel
      if (r() < 0.4) for (let q = 0; q < 3; q++) K.box('kit', R(r, 1.5, 3.2), 0.24, R(r, 1.2, 2.4), { x: R(r, -pw / 2, pw / 2), y: y0 + h - R(r, 0.5, 5), z: R(r, 0.2, 0.7), rx: R(r, 0.5, 1.3), rz: R(r, -0.5, 0.5), col: COL.concD, ao: 1 });
      if (over) vines(K, r, pw, y0 + h, Math.round(over * pw * h / 34));
    });
  }
  K.at(R(r, -w / 3, w / 3), 0, 1.2, 0, () => rubble(K, r, w * R(r, 0.35, 0.8), 4.5, 12 + Math.floor(r() * 14)));
  if (over) K.rooftopTrees?.(w, d, floors * fh * 0.6 + y0, over);
}

export function roofJunk(K, r, w, d, y) {
  const n = Math.floor(r() * 4) + 1;
  for (let i = 0; i < n; i++) {
    const x = R(r, -w / 2 + 1.4, w / 2 - 1.4), z = R(r, -d + 1.5, -1.5), q = r();
    if (q < 0.3) { K.box('kit', R(r, 1.5, 3), R(r, 1, 1.8), R(r, 1.4, 2.4), { x, y, z, col: COL.steel, surf: S.rust }); }
    else if (q < 0.55) { K.cyl('corr', 1.2, 1.2, 2.2, 12, { x, y: y + 1.3, z, col: [0.7, 0.6, 0.5] }); K.cyl('kit', 1.35, 0.1, 0.8, 12, { x, y: y + 3.5, z, col: COL.rust, surf: S.rust }); for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) K.beam([x + a, y, z + b], [x + a, y + 1.4, z + b], 0.14); }
    else if (q < 0.8) { const h = R(r, 4, 9), l = R(r, -0.25, 0.25); K.beam([x, y, z], [x + l * h, y + h, z], 0.12); for (let k = 1; k < 4; k++) K.beam([x + l * h * k / 4 - 0.7, y + h * k / 4, z], [x + l * h * k / 4 + 0.7, y + h * k / 4, z], 0.05); }
    else K.box('brick', 1.2, 2.4, 1.2, { x, y, z });
  }
}

// curtain-wall high-rise, sheared or shedding its skin
export function skyscraper(K, r, { w = 24, d = 22, h = 95, over = 0 } = {}) {
  const T = 13.6, u = T / 8, sk = r() < 0.62 ? 'curtain' : pick(r, ['facadeA', 'facadeC']), k = R(r, 0.8, 1.25), col = [k, k * R(r, 0.95, 1.02), k * R(r, 0.9, 1.05)];
  w = Math.round(w / u) * u; d = Math.round(d / u) * u;
  K.box('kit', w + 5, 10, d + 5, { y: -9.2, z: -d / 2, col: COL.concD });
  K.box('kit', w + 3.5, 6.4, d + 3.5, { z: -d / 2, col: COL.concD }); // podium
  for (let i = 0; i < 7; i++) K.box('kit', (w + 3) / 7 - 0.9, 4.4, 0.3, { x: -w / 2 - 1.5 + (i + 0.5) * (w + 3) / 7, y: 0.5, z: 1.72, col: COL.black, surf: S.glass, ao: 1 });
  let y = 6.4, cw = w, cd = d; const tiers = 1 + Math.floor(r() * 3);
  const lean = r() < 0.16 ? R(r, 0.04, 0.12) * (r() < 0.5 ? -1 : 1) : 0;
  K.at(0, 0, -d / 2, 0, () => {
    for (let t = 0; t < tiers; t++) {
      const th = Math.round((h - y) * (t === tiers - 1 ? 1 : R(r, 0.45, 0.65)) / 3.4) * 3.4;
      K.box(sk, cw, th, cd, { y, col, ao: t ? 1 : 0.8, uo: Math.floor(r() * 8) / 8, vo: Math.floor(r() * 8) / 8 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box('kit', 0.8, th, 0.8, { x: sx * cw / 2, y, z: sz * cd / 2, col: COL.conc, ao: 1 });
      for (let q = 13.6; q < th; q += 13.6 + 3.4 * Math.floor(r() * 3)) K.box('kit', cw + 0.7, 0.7, cd + 0.7, { y: y + q, col: tint(COL.concD, k), ao: 1 });
      y += th; if (t < tiers - 1) { cw = Math.max(u * 5, Math.round(cw * R(r, 0.62, 0.85) / u) * u); cd = Math.max(u * 5, Math.round(cd * R(r, 0.62, 0.85) / u) * u); }
    }
    const q = r();
    if (q < 0.6) K.at(0, 0, cd / 2, 0, () => frame(K, r, { w: cw - 1, d: cd - 1, y0: y, floors: 2 + Math.floor(r() * 4), fh: 3.4, bay: 5, miss: 0.6 }));
    else { K.box('kit', cw + 0.5, 1.4, cd + 0.5, { y, col: COL.concD }); K.at(0, 0, cd / 2, 0, () => roofJunk(K, r, cw, cd, y + 1.4)); const mh = R(r, 10, 24); K.beam([0, y, 0], [R(r, -1.5, 1.5), y + mh, 0], 0.4); }
  }, lean, lean * 0.7);
  if (over) vines(K, r, w, Math.min(34, h * 0.4), Math.round(over * w * 0.8), 1.8);
  rubble(K, r, w * 1.3, 9, 26, { big: 1.8 });
}

// sawtooth-roofed production hall
export function factoryHall(K, r, { len = 52, d = 26, h = 11.5, over = 0, corr = r() < 0.3 } = {}) {
  const bayW = 13 / 3, n = Math.max(3, Math.round(len / bayW)); len = n * bayW; const col = [R(r, 0.85, 1.1), R(r, 0.8, 1), R(r, 0.78, 0.95)];
  const sk = corr ? 'corr' : 'factory', V = h / 13;
  K.box('kit', len + 1, 5, d + 1, { y: -4.6, z: -d / 2, col: COL.concD });
  const holeA = Math.floor(r() * n), hw = r() < 0.6 ? 1 + Math.floor(r() * 2) : 0;
  const wall = (z, front) => {
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * bayW, gone = front && i >= holeA && i < holeA + hw, u = i / 3;
      const hh = gone ? h * R(r, 0.12, 0.4) : h;
      const A = [x - bayW / 2, 0, z], B = [x + bayW / 2, 0, z], D = [x + bayW / 2, gone ? hh * R(r, 0.6, 1.6) : h, z], E = [x - bayW / 2, gone ? hh * R(r, 0.6, 1.6) : h, z];
      const uv = sk === 'factory' ? [[u, 0], [u + 1 / 3, 0], [u + 1 / 3, D[1] / h], [u, E[1] / h]] : [[u * 4, 0], [u * 4 + 4 / 3, 0], [u * 4 + 4 / 3, D[1] / 3.2], [u * 4, E[1] / 3.2]];
      if (front) K.quad(sk, A, B, D, E, col, S.conc, uv, 0.7, 1); else K.quad(sk, B, A, E, D, col, S.conc, uv, 0.7, 1);
      if (gone) { K.beam([x, 0, z - 0.3], [x, h, z - 0.3], 0.35, { surf: S.rust, col: COL.rust }); }
      if (front) { K.box('kit', 0.7, h + 0.3, 0.5, { x: x - bayW / 2, z: z + 0.05, col: tint(COL.brick, 0.9) }); }
    }
  };
  wall(0, true); wall(-d, false);
  for (const s of [-1, 1]) { const x = s * len / 2; const p = s > 0 ? [[x, 0, 0], [x, 0, -d], [x, h, -d], [x, h, 0]] : [[x, 0, -d], [x, 0, 0], [x, h, 0], [x, h, -d]]; K.quad(sk, ...p, col, S.conc, [[0, 0], [2, 0], [2, sk === 'factory' ? 1 : h / 3.2], [0, sk === 'factory' ? 1 : h / 3.2]], 0.7, 1); }
  K.box('kit', len - 1, 0.2, d - 1, { y: 0.02, z: -d / 2, col: COL.dark });
  // saw teeth: glazed riser + sheeted slope, some down to bare trusses
  const teeth = Math.max(3, Math.round(len / 8)), tw = len / teeth, th = 3.8;
  for (let i = 0; i < teeth; i++) {
    const x0 = -len / 2 + i * tw, x1 = x0 + tw, bare = r() < 0.24;
    for (let q = 0; q <= 4; q++) { const z = -d * q / 4; K.beam([x0, h, z], [x0, h + th, z], 0.2); K.beam([x0, h + th, z], [x1, h, z], 0.2); K.beam([x0, h, z], [x1, h, z], 0.16); }
    if (!bare) { K.quad('corr', [x0, h + th, 0.3], [x1, h, 0.3], [x1, h, -d - 0.3], [x0, h + th, -d - 0.3], [0.62, 0.52, 0.45], S.conc, [[0, 0], [tw / 3.2, 0], [tw / 3.2, d / 3.2], [0, d / 3.2]]); K.quad('corr', [x0, h, 0], [x0, h, -d], [x0, h + th, -d], [x0, h + th, 0], [0.3, 0.32, 0.32], S.conc, [[0, 0], [d / 3.2, 0], [d / 3.2, 1], [0, 1]]); }
    K.tri(K.buf('brick'), [x0, h, 0.02], [x1, h, 0.02], [x0, h + th, 0.02], col, S.conc, [0, 0], [tw / 2.4, 0], [0, th / 2.4]);
  }
  if (hw) K.at(-len / 2 + (holeA + hw / 2) * bayW, 0, 1, 0, () => rubble(K, r, hw * bayW * 1.4, 7, 30, { col: COL.brick, brick: 0.7 }));
  if (over) vines(K, r, len, h, Math.round(over * len / 3.2), 0.4);
}

export function smokestack(K, r, { h = 58, rad = 2.7, brick = r() < 0.6 } = {}) {
  const broken = r() < 0.35, hh = broken ? h * R(r, 0.5, 0.8) : h, seg = 18, top = rad * 0.6, prof = [], N = 12;
  for (let i = 0; i <= N; i++) prof.push([rad + (top - rad) * (i / N) * (hh / h), (i / N) * hh]);
  K.lathe('kit', [[rad * 1.5, -5], [rad * 1.5, 3.2], [rad * 1.1, 4]], seg, { col: COL.concD });
  K.lathe(brick ? 'brick' : 'kit', prof, seg, { col: brick ? [0.85, 0.62, 0.52] : COL.concL, inner: true, bite: broken ? (a, t, k) => t > 0.86 && Math.sin(k * 1.9 + hh) > (1 - t) * 6 - 0.6 : null });
  for (let i = 1; i < 6; i++) { const t = i / 6, q = rad + (top - rad) * t * (hh / h); K.lathe('kit', [[q + 0.12, 0], [q + 0.12, 0.4]], seg, { y: t * hh, col: COL.rust, surf: S.rust }); }
  if (!brick) for (let i = 0; i < 3; i++) { const t = 0.72 + i * 0.1, q = rad + (top - rad) * t * (hh / h) + 0.05; if (!broken) K.lathe('kit', [[q, 0], [q - 0.05, hh * 0.05]], seg, { y: t * hh, col: COL.red, surf: S.paint, cap: false }); }
  for (let y = 2; y < hh - 2; y += 1.2) K.box('kit', 0.7, 0.05, 0.06, { x: 0, y, z: rad + (top - rad) * (y / h) + 0.35, col: COL.rust, surf: S.rust, ao: 1 });
}

// cooling tower: the silhouette nobody mistakes
export function coolingTower(K, r, { h = 88, rad = 34 } = {}) {
  const seg = 44, N = 16, prof = [], bA = r(), bw = R(r, 0.07, 0.2), dam = r() < 0.65;
  for (let i = 0; i <= N; i++) { const t = i / N, y = 7 + t * (h - 7), q = rad * Math.sqrt(0.36 + 0.64 * Math.pow((t - 0.74) / 0.74, 2)); prof.push([q, y]); }
  K.lathe('kit', prof, seg, { col: COL.concL, inner: true, cap: false, bite: dam ? (a, t) => { let q = Math.abs(a - bA); q = Math.min(q, 1 - q); return t > 0.42 && q < bw * (t - 0.42) / 0.58 * (1 + 0.6 * Math.sin(t * 40 + a * 90)); } : null });
  const n = 30; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 0.5) / n) * 6.283, c = ((i + 1) / n) * 6.283, q = rad * 1.05; const B = [Math.cos(b) * prof[0][0], 7.2, Math.sin(b) * prof[0][0]]; K.beam([Math.cos(a) * q, -2, Math.sin(a) * q], B, 0.8, { col: COL.concD, surf: S.conc }); K.beam([Math.cos(c) * q, -2, Math.sin(c) * q], B, 0.8, { col: COL.concD, surf: S.conc }); }
  K.lathe('kit', [[rad * 1.12, -6], [rad * 1.12, 0.6]], seg, { col: COL.concD }); if (dam) K.at(Math.cos(bA * 6.28) * rad, 0, Math.sin(bA * 6.28) * rad, 0, () => rubble(K, r, 24, 24, 40, { big: 3.6 }));
}

export function tank(K, r, { rad = 7, h = 9 } = {}) {
  const c = pick(r, [COL.cream, COL.white, COL.rust, COL.teal]); K.lathe('corr', [[rad, -2], [rad, h]], 26, { col: tint(c, 1.7), cap: false }); K.lathe('kit', [[rad, h], [rad * 0.5, h + rad * 0.13], [0.1, h + rad * 0.17]], 26, { col: tint(c, 0.8), surf: S.rust });
  for (let i = 0; i < 14; i++) { const a = i * 0.16, q = rad + 0.55; K.box('kit', 1, 0.07, 0.9, { x: Math.cos(a) * q, y: 0.3 + i * h / 14, z: Math.sin(a) * q, ry: -a, col: COL.steel, surf: S.rust, ao: 1 }); }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, b = ((i + 1) / 26) * 6.283; K.beam([Math.cos(a) * rad, h + 1, Math.sin(a) * rad], [Math.cos(b) * rad, h + 1, Math.sin(b) * rad], 0.07); if (i % 2) K.beam([Math.cos(a) * rad, h, Math.sin(a) * rad], [Math.cos(a) * rad, h + 1, Math.sin(a) * rad], 0.07); }
}

export function sphereTank(K, r, rad = 6.5) {
  const p = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; p.push([Math.max(0.02, Math.cos(a) * rad), Math.sin(a) * rad]); }
  K.lathe('kit', p, 22, { y: rad + 3, col: COL.cream, surf: S.rust, cap: false }); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; K.beam([Math.cos(a) * rad, -1, Math.sin(a) * rad], [Math.cos(a) * rad * 0.99, rad + 3, Math.sin(a) * rad * 0.99], 0.5, { round: 6, col: COL.steel, surf: S.rust }); const b = ((i + 1) / 9) * 6.283; K.beam([Math.cos(a) * rad, 0.5, Math.sin(a) * rad], [Math.cos(b) * rad, rad + 1, Math.sin(b) * rad], 0.09); }
}

// distillation column with platforms, ladders and drooping pipework
export function column(K, r, { h = 34, rad = 1.7 } = {}) {
  const c = pick(r, [COL.rust, COL.steel, COL.cream]); K.lathe('kit', [[rad * 1.5, -2], [rad * 1.35, 2.5], [rad, 3], [rad, h * 0.62], [rad * 0.72, h * 0.66], [rad * 0.72, h], [0.2, h + rad * 0.6]], 16, { col: c, surf: S.rust });
  for (let y = 7; y < h; y += R(r, 5, 8)) { const q = (y > h * 0.64 ? rad * 0.72 : rad) + 1.1; K.lathe('kit', [[q, 0], [q, 0.12]], 14, { y, col: COL.steel, surf: S.rust }); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, b = ((i + 1) / 14) * 6.283, X = [Math.cos(a) * q, y + 1.1, Math.sin(a) * q]; K.beam(X, [Math.cos(b) * q, y + 1.1, Math.sin(b) * q], 0.05); K.beam([X[0], y, X[2]], X, 0.05); } }
  K.pipe([[rad + 0.5, 1, 0], [rad + 0.5, h * 0.9, 0], [0, h + rad * 0.4, 0]], 0.2, 6);
}

export function pipeRack(K, r, { len = 50, h = 7.5, n = 5 } = {}) {
  const w = 0.55 * n + 0.6, st = 7; for (let x = -len / 2; x <= len / 2; x += st) { for (const z of [-w / 2, w / 2]) K.beam([x, -2, z], [x, h, z], 0.3, { surf: S.rust }); for (const y of [h * 0.68, h]) K.beam([x, y, -w / 2 - 0.4], [x, y, w / 2 + 0.4], 0.26, { surf: S.rust }); if (r() < 0.4) K.beam([x, 0, -w / 2], [x + st, h * 0.68, -w / 2], 0.12); }
  for (let lv = 0; lv < 2; lv++) for (let i = 0; i < n; i++) { const z = -w / 2 + 0.5 + i * 0.55, q = R(r, 0.1, 0.24), y = (lv ? h : h * 0.68) + 0.13 + q, c = pick(r, [COL.rust, COL.steel, COL.cream, COL.teal, COL.red]); const cut = r() < 0.3 ? R(r, -len / 3, len / 3) : len / 2; K.pipe([[-len / 2, y, z], [cut, y, z]], q, 7, { col: c }); if (cut < len / 2) K.pipe([[cut, y, z], [cut + 3.5, y - R(r, 1.5, 4), z + 0.4]], q, 7, { col: c }); }
}

export function silos(K, r, { n = 4, h = 26, rad = 3.8 } = {}) {
  const w = n * rad * 2; for (let i = 0; i < n; i++) for (const z of [-rad, -rad * 3]) { const c = tint(COL.concL, R(r, 0.8, 1.05)); const q = r() < 0.16; K.lathe('kit', [[rad, -3], [rad, q ? h * 0.7 : h]], 18, { x: -w / 2 + (i + 0.5) * rad * 2, z, col: c, inner: q, bite: null }); }
  K.box('corr', w * 0.9, 7, rad * 3, { y: h, z: -rad * 2, col: [0.6, 0.55, 0.5] }); K.box('kit', w, 0.5, rad * 4.1, { y: h - 0.2, z: -rad * 2, col: COL.concD }); K.box('corr', 5, 13, 5, { x: w / 2 - 2, y: h, z: -rad * 2, col: [0.55, 0.42, 0.36] });
  for (let y = 1; y < h; y += 1.4) K.box('kit', 0.6, 0.05, 0.3, { x: -w / 2 + rad, y, z: 0.12, col: COL.rust, surf: S.rust });
}

// boxed conveyor gallery between two heights
export function gallery(K, r, A, B, { w = 3.2, h = 3.2, tower = 14 } = {}) {
  const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), rx = -Math.atan2(dy, L), D = Math.hypot(L, dy);
  K.at(A[0], A[1], A[2], ry, () => {
    const n = Math.max(2, Math.round(D / 6)); for (let i = 0; i < n; i++) { const z = (i + 0.5) * D / n, l = D / n; const torn = r() < 0.16; K.box('kit', w, 0.3, l, { y: 0, z, col: COL.steel, surf: S.rust }); if (!torn) { for (const s of [-1, 1]) if (r() > 0.12) K.box('corr', 0.1, h, l, { x: s * w / 2, y: 0.3, z, col: [0.6, 0.46, 0.38] }); K.box('corr', w + 0.3, 0.12, l, { y: h + 0.3, z, col: [0.5, 0.4, 0.34] }); } for (const s of [-1, 1]) { K.beam([s * w / 2, 0.2, z - l / 2], [s * w / 2, h + 0.3, z - l / 2], 0.18); K.beam([s * w / 2, 0.2, z - l / 2], [s * w / 2, h + 0.3, z + l / 2], 0.12); } }
  }, rx);
  void tower;
}

export function trestle(K, r, x, z, h, { w = 3.6, ry = 0, y0 = -3 } = {}) {
  K.at(x, 0, z, ry, () => { for (const s of [-1, 1]) for (const t of [-1, 1]) K.beam([s * w * 0.75, y0, t * w * 0.5], [s * w * 0.45, h, t * w * 0.35], 0.4, { surf: S.rust, col: COL.rust }); const n = Math.max(2, Math.round((h - y0) / 5)); for (let i = 0; i < n; i++) { const a = y0 + (h - y0) * i / n, b = y0 + (h - y0) * (i + 1) / n, q = 0.75 - 0.3 * i / n, q2 = 0.75 - 0.3 * (i + 1) / n; for (const t of [-0.42, 0.42]) { K.beam([-w * q, a, t * w], [w * q2, b, t * w], 0.14); K.beam([w * q, a, t * w], [-w * q2, b, t * w], 0.14); K.beam([-w * q2, b, t * w], [w * q2, b, t * w], 0.18); } } });
}

// one span of dead motorway: deck, girders, parapets, hanging steel
export function deckSpan(K, r, len, { w = 11, ragA = false, ragB = false } = {}) { // along +x from 0
  const n = Math.round(len / 4), l = len / n; for (let i = 0; i < n; i++) { const e = (ragA && i === 0) || (ragB && i === n - 1), x = (i + 0.5) * l; K.box('kit', l + 0.02, 0.42, e ? w * R(r, 0.4, 0.8) : w, { x, y: 0, z: e ? R(r, -1.5, 1.5) : 0, rz: e ? (ragA && i === 0 ? 0.3 : -0.3) : 0, col: tint(COL.conc, 0.9), ao: 1 }); if (e) for (let k = 0; k < 9; k++) { const z = R(r, -w / 2, w / 2), o = ragA && i === 0 ? -1 : 1; K.beam([x + o * l * 0.4, 0.1, z], [x + o * (l * 0.5 + R(r, 0.6, 2.6)), R(r, -2.4, 0.2), z + R(r, -0.4, 0.4)], 0.06, { col: COL.rebar, surf: S.rust }); } else for (const s of [-1, 1]) if (r() > 0.14) K.box('kit', l * 0.98, 0.95, 0.28, { x, y: 0.42, z: s * (w / 2 - 0.2), col: tint(COL.concL, R(r, 0.8, 1)), ao: 1 }); }
  for (const z of [-w * 0.34, 0, w * 0.34]) K.box('kit', len, 1.7, 0.6, { x: len / 2, y: -1.7, z, col: tint(COL.concD, 0.95), ao: 0.8 });
}
export function pier(K, r, h, { w = 9, y0 = -6 } = {}) { // hammerhead
  K.box('kit', 2.1, h - y0 - 1.6, w * 0.42, { y: y0, col: COL.conc, ao: 0.7 }); K.box('kit', 2.4, 1.7, w, { y: h - 1.7, col: COL.conc, ao: 1 }); if (r() < 0.5) for (let k = 0; k < 5; k++) K.beam([1.1, h - 4 - k * 0.5, R(r, -1.4, 1.4)], [1.12, h - 2, R(r, -1.4, 1.4)], 0.06, { col: COL.rebar, surf: S.rust });
}

// drawbridge-scale lattice girder tower for hanging bridges, 90 m+
export function bridgeTower(K, r, { h = 105, w = 17 } = {}) {
  for (const s of [-1, 1]) { K.box('kit', 5, h + 12, 6.5, { x: s * w / 2, y: -12, taper: 0.62, col: COL.rust, surf: S.rust }); }
  for (let i = 1; i <= 5; i++) { const y = h * (0.14 + i * 0.168), q = 1 - 0.0 * i; K.box('kit', w * q, 3, 4, { y: y - 3, col: COL.rust, surf: S.rust, ao: 1 }); if (i < 5) { K.beam([-w / 2 + 1.5, y, 0], [w / 2 - 1.5, y + h * 0.168 - 3, 0], 1.3, { col: COL.rust, surf: S.rust }); K.beam([w / 2 - 1.5, y, 0], [-w / 2 + 1.5, y + h * 0.168 - 3, 0], 1.3, { col: COL.rust, surf: S.rust }); } }
}

export function portalCrane(K, r, { h = 34, span = 24 } = {}) {
  const c = pick(r, [COL.blue, COL.yellow, COL.red]), o = { col: c, surf: S.paint };
  for (const x of [-span / 2, span / 2]) for (const z of [-4.5, 4.5]) K.beam([x, -2, z], [x * 0.86, h, z * 0.5], 0.9, o);
  for (const x of [-span / 2, span / 2]) { K.beam([x * 0.93, h * 0.5, -3.6], [x * 0.93, h * 0.5, 3.6], 0.6, o); K.beam([x, 1, -4.5], [x * 0.93, h * 0.5, 3.4], 0.3, o); }
  K.box('kit', span + 26, 2.4, 2.6, { x: 7, y: h, col: c, surf: S.paint, ao: 1 }); K.beam([0, h + 2, 0], [0, h + 14, 0], 0.8, o); K.beam([0, h + 14, 0], [span / 2 + 19, h + 2.4, 0], 0.22, o); K.beam([0, h + 14, 0], [-span / 2 - 5, h + 2.4, 0], 0.22, o); K.box('corr', 5, 4, 4.4, { x: -span / 2 + 2, y: h + 2.4, col: [0.6, 0.55, 0.45] }); const cx = R(r, 4, span / 2 + 14); K.beam([cx, h, 0], [cx + 0.6, h * 0.45, 0], 0.12); K.box('kit', 1.1, 1.5, 0.7, { x: cx + 0.6, y: h * 0.45 - 1.5, col: COL.yellow, surf: S.rust });
}

export function towerCrane(K, r, { h = 52, jib = 44 } = {}) {
  const c = COL.yellow, o = { col: c, surf: S.paint }, q = 0.9; for (const x of [-q, q]) for (const z of [-q, q]) K.beam([x, -2, z], [x, h, z], 0.2, o); for (let y = 0; y < h; y += 2.6) { K.beam([-q, y, q], [q, y + 2.6, q], 0.1, o); K.beam([q, y, -q], [-q, y + 2.6, -q], 0.1, o); K.beam([-q, y, -q], [-q, y + 2.6, q], 0.1, o); K.beam([q, y, q], [q, y + 2.6, -q], 0.1, o); }
  const sag = r() < 0.4 ? R(r, 0.2, 0.7) : 0; K.at(0, h, 0, r() * 6.28, () => { K.beam([0, 0, 0], [0, 8, 0], 0.7, o); K.at(0, 0, 0, 0, () => { for (let x = 0; x < jib; x += 2.4) { K.beam([x, 0, -0.7], [x + 2.4, 0, -0.7], 0.14, o); K.beam([x, 0, 0.7], [x + 2.4, 0, 0.7], 0.14, o); K.beam([x, 1.5, 0], [x + 2.4, 1.5, 0], 0.14, o); K.beam([x, 0, -0.7], [x + 1.2, 1.5, 0], 0.08, o); K.beam([x + 1.2, 1.5, 0], [x + 2.4, 0, 0.7], 0.08, o); } }, 0, -sag); K.beam([0, 8, 0], [jib * 0.7 * Math.cos(sag), 1.5 - jib * 0.7 * Math.sin(sag), 0], 0.08); K.box('kit', 12, 0.5, 1.6, { x: -6, col: c, surf: S.paint }); K.box('kit', 3, 2.6, 2, { x: -10, y: -2.4, col: COL.concD }); K.beam([0, 8, 0], [-11, 0.4, 0], 0.08); });
}

export function pylon(K, r, { h = 38 } = {}) {
  const o = { col: COL.steel, surf: S.rust }, w = (y) => 3.4 * (1 - y / h) + 0.7, lv = [0, 8, 15, 21, 26, 30, 33.5, h]; const tw = R(r, -0.1, 0.1);
  K.at(0, 0, 0, tw, () => { for (let i = 0; i < lv.length - 1; i++) { const a = lv[i] - (i ? 0 : 1.5), b = lv[i + 1], p = w(lv[i]), q = w(b); for (const [x, z, x2, z2] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { K.beam([x * p, a, z * p], [x * q, b, z * q], 0.22, o); K.beam([x * p, a, z * p], [x2 * q, b, z2 * q], 0.1, o); K.beam([x2 * p, a, z2 * p], [x * q, b, z * q], 0.1, o); } }
    for (const [y, l] of [[26, 9.5], [31, 8], [35.5, 6.5]]) { for (const s of [-1, 1]) { K.beam([0, y, 0], [s * l, y + 0.4, 0], 0.22, o); K.beam([0, y + 2.4, 0], [s * l, y + 0.4, 0], 0.14, o); K.beam([s * l, y + 0.4, 0], [s * l, y - 1.6, 0], 0.16, { col: COL.teal, surf: S.glass }); } } });
}

export function waterTower(K, r, { h = 18 } = {}) {
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.beam([a * 3, -2, b * 3], [a * 1.9, h, b * 1.9], 0.34, { surf: S.rust }); for (let i = 0; i < 3; i++) { const y = h * i / 3, y2 = h * (i + 1) / 3, q = 3 - 1.1 * i / 3, q2 = 3 - 1.1 * (i + 1) / 3; for (const s of [-1, 1]) { K.beam([-q, y, s * q], [q2, y2, s * q2], 0.1); K.beam([q, y, s * q], [-q2, y2, s * q2], 0.1); K.beam([s * q, y, -q], [s * q2, y2, q2], 0.1); K.beam([-q2, y2, s * q2], [q2, y2, s * q2], 0.16); } }
  K.lathe('corr', [[3.3, h], [3.3, h + 5]], 20, { col: [0.75, 0.52, 0.42], cap: false }); K.lathe('kit', [[3.6, h + 5], [0.1, h + 7.4]], 20, { col: COL.rust, surf: S.rust }); K.lathe('kit', [[0.3, h - 1.2], [3.3, h]], 20, { col: COL.rust, surf: S.rust, cap: false }); K.pipe([[0, 0, 0], [0, h - 1, 0]], 0.3, 7);
}

export function radioMast(K, r, { h = 62 } = {}) {
  const q = 0.8, o = { col: COL.red, surf: S.paint }; for (let y = -1; y < h; y += 2.2) { const c = Math.floor(y / 11) % 2 ? COL.white : COL.red; const P = [0, 1, 2].map((k) => [Math.cos(k * 2.094) * q, Math.sin(k * 2.094) * q]); for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3]; K.beam([a[0], y, a[1]], [a[0], y + 2.2, a[1]], 0.13, { ...o, col: c }); K.beam([a[0], y, a[1]], [b[0], y + 2.2, b[1]], 0.07, { ...o, col: c }); } }
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; for (const t of [0.5, 0.92]) K.cable([0, h * t, 0], [Math.cos(a) * h * 0.42, 0, Math.sin(a) * h * 0.42], 1.4, 0.035, 5); } for (let k = 0; k < 4; k++) K.lathe('kit', [[0.05, 0], [1.1, 0.5]], 12, { x: 0.9, y: h * R(r, 0.5, 0.95), rz: -1.4, ry: r() * 6, col: COL.white, surf: S.paint, inner: true });
}

// --- vehicles --------------------------------------------------------------
export function wheel(K, x, y, z, r, w = 0.24) { K.lathe('kit', [[r * 0.55, 0], [r, 0.02], [r, w - 0.02], [r * 0.55, w]], 12, { x: x - w / 2, y, z, rz: -Math.PI / 2, col: COL.rubber, surf: S.rubber }); K.lathe('kit', [[0.02, 0.05], [r * 0.56, 0.03], [r * 0.56, w * 0.9]], 8, { x: x - w / 2, y, z, rz: -Math.PI / 2, col: COL.rust, surf: S.rust }); }
export function car(K, r, { kind = pick(r, ['sedan', 'sedan', 'hatch', 'pickup', 'van']), burnt = r() < 0.35 } = {}) {
  const base = burnt ? hex(0x2b211b) : pick(r, [COL.red, COL.white, COL.blue, COL.teal, COL.cream, COL.steel, hex(0x5a5f38)]), sf = [burnt ? 0.95 : 0.5, 0.15, burnt ? 1 : R(r, 0.5, 0.85), 0], o = { col: tint(base, 0.85), surf: sf }, flat = r() < 0.5 ? -0.16 : 0; const arch = (c, R0 = 0.42) => [[c - R0, 0.28], [c - R0 * 0.72, 0.60], [c, 0.72], [c + R0 * 0.72, 0.60], [c + R0, 0.28]];
  K.at(0, flat, 0, 0, () => {
    const F = 1.36, B = -1.3, hood = r() < 0.4;
    const low = kind === 'van' ? [[-2.3, 0.3], ...arch(B), ...arch(F), [2.2, 0.32], [2.28, 0.75], [2.05, 1.05], [1.2, 1.2], [-2.3, 1.2]] : kind === 'pickup' ? [[-2.5, 0.42], ...arch(B - 0.1), ...arch(F), [2.3, 0.4], [2.36, 0.85], [2.2, 1.02], [0.9, 1.1], [-0.6, 1.1], [-0.6, 1.02], [-2.5, 1.02]] : [[-2.2, 0.34], ...arch(B), ...arch(F), [2.1, 0.3], [2.2, 0.62], [2.02, 0.82], [0.9, 0.96], [-1.35, 0.98], [-2.12, 0.92], [-2.24, 0.6]];
    K.hull(low, 0.88, 0.82, o);
    const roofY = kind === 'van' ? 2.05 : kind === 'pickup' ? 1.78 : 1.46, cab = kind === 'van' ? [[-2.28, 1.18], [1.25, 1.18], [0.75, roofY], [-2.22, roofY]] : kind === 'pickup' ? [[-0.58, 1.08], [1.0, 1.08], [0.42, roofY], [-0.48, roofY]] : kind === 'hatch' ? [[-2.0, 0.95], [0.95, 0.94], [0.2, roofY], [-1.55, roofY]] : [[-1.5, 0.96], [0.95, 0.94], [0.22, roofY], [-0.95, roofY]];
    K.hull(cab, 0.8, 0.62, { col: COL.black, surf: S.glass, roof: null }); // dark glasshouse...
    const [a, b, c, d] = cab, w0 = 0.805, w1 = 0.635; for (const s of [-1, 1]) { K.beam([s * w0, a[1], a[0]], [s * w1, d[1], d[0]], 0.1, o); K.beam([s * w0, b[1], b[0]], [s * w1, c[1], c[0]], 0.09, o); K.beam([s * 0.81, 0.95, -0.25], [s * 0.64, roofY, -0.35], 0.1, o); if (kind === 'van') K.box('kit', 0.06, 0.85, 2.0, { x: s * 0.74, y: 1.19, z: -1.25, rz: s * 0.17, ...o, ao: 1 }); } K.box('kit', w1 * 2 + 0.08, 0.07, Math.abs(c[0] - d[0]) + 0.1, { y: roofY - 0.03, z: (c[0] + d[0]) / 2, rx: r() < 0.3 ? 0.06 : 0, ...o, ao: 1 });
    if (hood) K.box('kit', 1.45, 0.05, 1.1, { y: 0.93, z: 1.0, rx: -R(r, 0.7, 1.1), ...o, ao: 1 });
    for (const s of [-1, 1]) { K.box('kit', 0.34, 0.16, 0.06, { x: s * 0.6, y: 0.62, z: 2.13, col: r() < 0.5 ? COL.black : COL.white, surf: S.glass, ao: 1 }); K.box('kit', 0.3, 0.14, 0.05, { x: s * 0.62, y: 0.68, z: kind === 'pickup' ? -2.5 : -2.2, col: hex(0x4a0f0c), surf: S.glass, ao: 1 }); }
    K.box('kit', 1.76, 0.2, 0.16, { y: 0.36, z: 2.2, rz: R(r, -0.12, 0.12), col: COL.steel, surf: S.rust, ao: 1 }); K.box('kit', 1.76, 0.2, 0.14, { y: 0.38, z: kind === 'pickup' ? -2.55 : -2.3, col: COL.steel, surf: S.rust, ao: 1 });
    for (const s of [-1, 1]) for (const z of [F, kind === 'pickup' ? B - 0.1 : B]) if (r() > 0.3) wheel(K, s * 0.78, 0.33 - flat * (flat ? 0.4 : 0), z, 0.33);
  });
}
export function bus(K, r) {
  const c = pick(r, [COL.yellow, COL.red, COL.teal, COL.white]), o = { col: c, surf: [0.6, 0.15, 0.8, 0] }; K.box('kit', 2.5, 1.25, 11, { y: 0.45, ...o }); K.box('kit', 2.36, 1.0, 10.8, { y: 1.7, col: COL.black, surf: S.glass, ao: 1 }); K.box('kit', 2.5, 0.35, 11, { y: 2.65, ...o, ao: 1 });
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) K.box('kit', 0.09, 1.02, 0.16, { x: s * 1.21, y: 1.68, z: -5.4 + i * 1.35, ...o, ao: 1 }); for (const s of [-1, 1]) for (const z of [-3.3, 3.6]) wheel(K, s * 1.12, 0.45, z, 0.48, 0.3); K.box('kit', 2.5, 0.25, 0.2, { y: 0.4, z: 5.55, col: COL.steel, surf: S.rust });
}
export function truck(K, r) {
  const c = pick(r, [COL.red, COL.blue, COL.white, COL.green]), o = { col: c, surf: [0.6, 0.15, 0.85, 0] }; K.hull([[2.2, 0.7], [5.4, 0.7], [5.5, 1.9], [5.0, 2.05], [4.5, 3.3], [2.3, 3.35]], 1.2, 1.1, o); K.box('kit', 2.1, 0.75, 0.5, { y: 2.15, z: 4.68, rx: 0.36, col: COL.black, surf: S.glass, ao: 1 }); for (const s of [-1, 1]) K.box('kit', 0.05, 0.8, 1.1, { x: s * 1.17, y: 2.1, z: 3.7, col: COL.black, surf: S.glass, ao: 1 });
  K.box('kit', 1, 0.35, 14, { y: 0.75, z: -1.8, col: COL.steel, surf: S.rust }); const q = r(); if (q < 0.45) K.lathe('kit', [[0.05, 0], [1.2, 0.5], [1.2, 9.5], [0.05, 10]], 16, { y: 2.3, z: -8.8, rx: Math.PI / 2, col: COL.cream, surf: S.rust }); else if (q < 0.8) K.box('corr', 2.5, 2.7, 10, { y: 1.15, z: -3.8, col: pick(r, [[0.9, 0.5, 0.4], [0.5, 0.62, 0.75], [0.85, 0.8, 0.7]]) }); else K.box('kit', 2.5, 0.25, 10, { y: 1.1, z: -3.8, col: COL.wood, surf: S.wood });
  for (const s of [-1, 1]) for (const z of [4.4, 1.5, -6.2, -7.4]) if (r() > 0.15) wheel(K, s * 1.05, 0.5, z, 0.52, 0.34);
}
export function container(K, r, o = {}) { const c = pick(r, [[1.1, 0.45, 0.32], [0.42, 0.62, 0.8], [0.5, 0.7, 0.55], [1.1, 0.8, 0.35], [0.9, 0.88, 0.82]]); K.box('corr', 6.1, 2.6, 2.44, { col: c, capCol: tint(c, 0.3), ...o }); }
export function railcar(K, r) { const q = r(); K.box('kit', 2.6, 0.4, 12, { y: 0.95, col: COL.dark, surf: S.rust }); if (q < 0.4) K.lathe('kit', [[0.05, 0], [1.35, 0.4], [1.35, 10.8], [0.05, 11.2]], 16, { y: 2.6, z: -5.6, rx: Math.PI / 2, col: COL.dark, surf: S.rust }); else if (q < 0.75) K.box('corr', 2.8, 2.9, 11.6, { y: 1.35, col: pick(r, [[0.9, 0.45, 0.34], [0.6, 0.5, 0.42]]) }); else for (const s of [-1, 1]) { K.box('corr', 0.12, 1.6, 11.6, { x: s * 1.35, y: 1.35, col: [0.7, 0.45, 0.35] }); } for (const z of [-4, 4]) for (const s of [-1, 1]) for (const k of [-0.9, 0.9]) wheel(K, s * 0.75, 0.45, z + k, 0.45, 0.14); }

// --- street clutter ----------------------------------------------------------
export function jersey(K, r, o = {}) { const h = 0.95; K.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, () => { const c = tint(COL.concL, R(r, 0.75, 1.05)), L = 1.95; const p = [[0.34, 0], [0.32, 0.12], [0.14, 0.42], [0.09, h]]; for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const [a, y0] = p[i], [b, y1] = p[i + 1]; const A = [-L, y0, s * a], B = [L, y0, s * a], D = [L, y1, s * b], E = [-L, y1, s * b]; if (s > 0) K.quad('kit', A, B, D, E, c); else K.quad('kit', B, A, E, D, c); } K.quad('kit', [-L, h, 0.09], [L, h, 0.09], [L, h, -0.09], [-L, h, -0.09], c); for (const s of [-1, 1]) { const A = [s * L, 0, 0.34], B = [s * L, 0, -0.34], D = [s * L, h, -0.09], E = [s * L, h, 0.09]; if (s > 0) K.quad('kit', A, B, D, E, c); else K.quad('kit', B, A, E, D, c); } }, o.rx || 0, o.rz || 0); }
export function lampPost(K, r, { h = 9 } = {}) { const l = R(r, -0.16, 0.16); K.at(0, 0, 0, 0, () => { K.cyl('kit', 0.13, 0.08, h, 7, { y: -0.4, col: COL.steel, surf: S.rust }); if (r() > 0.25) { K.beam([0, h - 0.6, 0], [0, h, 2.1], 0.1); K.box('kit', 0.32, 0.14, 0.8, { y: h - 0.1, z: 2.3, col: COL.steel, surf: S.rust }); } }, l * 0.6, l); }
export function utilityPole(K, r, { h = 9.5 } = {}) { K.cyl('kit', 0.17, 0.12, h + 1, 7, { y: -1, col: COL.woodD, surf: S.wood }); K.beam([-1.3, h - 1, 0], [1.3, h - 1 + R(r, -0.2, 0.2), 0], 0.14, { col: COL.woodD, surf: S.wood }); if (r() < 0.6) K.beam([-0.9, h - 2, 0], [0.9, h - 2, 0], 0.13, { col: COL.woodD, surf: S.wood }); for (const x of [-1.2, -0.5, 0.5, 1.2]) K.cyl('kit', 0.06, 0.05, 0.22, 6, { x, y: h - 0.93, col: COL.teal, surf: S.glass }); if (r() < 0.25) K.cyl('kit', 0.32, 0.32, 0.95, 10, { x: 0.45, y: h - 3.2, col: COL.steel, surf: S.rust }); }
export function shack(K, r) {
  const w = R(r, 4, 7), d = R(r, 3.4, 5), h = R(r, 2.3, 3), m = pick(r, ['planks', 'corr', 'corr', 'brick']), c = pick(r, [[1, 0.9, 0.8], [0.8, 0.9, 0.95], [1, 0.7, 0.55]]); K.box(m, w, h, d, { z: -d / 2, col: c }); K.box('corr', w + 0.9, 0.09, d + 1.3, { y: h + 0.15, z: -d / 2 + 0.2, rx: R(r, 0.06, 0.2), rz: R(r, -0.05, 0.05), col: [0.7, 0.55, 0.45] }); K.box('kit', 0.95, 1.95, 0.08, { x: R(r, -w / 4, w / 4), z: 0.03, col: COL.black }); if (r() < 0.6) K.box('kit', 0.9, 0.8, 0.07, { x: w * 0.32, y: 1.1, z: 0.03, col: COL.black }); K.box('corr', R(r, 2, 4), 0.06, 1.8, { x: R(r, -1, 1), y: h - 0.25, z: 0.9, rx: 0.16, col: [0.75, 0.6, 0.5] }); K.beam([w * 0.3, 0, 1.6], [w * 0.3, h - 0.3, 1.6], 0.1, { col: COL.wood, surf: S.wood }); K.beam([-w * 0.3, 0, 1.6], [-w * 0.3, h - 0.3, 1.6], 0.1, { col: COL.wood, surf: S.wood }); K.cyl('kit', 0.09, 0.09, 1.6, 6, { x: -w * 0.3, y: h, z: -d * 0.7, col: COL.rust, surf: S.rust });
}
// gabled house with half its roof gone; stilt raises it over water
export function house(K, r, { stilt = false, over = 0 } = {}) {
  const w = R(r, 7, 11), d = R(r, 6.5, 9), fl = stilt ? 1 : 1 + Math.floor(r() * 2), h = fl * 2.9, y0 = stilt ? 2.1 : 0, m = stilt ? 'planks' : pick(r, ['brick', 'brick', 'planks']), c = pick(r, [[1.05, 1, 0.92], [0.9, 0.92, 0.95], [1.1, 0.9, 0.76]]);
  if (stilt) { for (const x of [-w * 0.45, 0, w * 0.45]) for (const z of [-0.4, -d / 2, -d + 0.4]) K.beam([x, -4, z], [x, y0, z], 0.24, { col: COL.woodD, surf: S.wood }); K.box('planks', w + 1.6, 0.18, d + 2.4, { y: y0 - 0.18, z: -d / 2 + 0.6, col: [0.8, 0.75, 0.7] }); } else K.box('kit', w + 0.3, 3.4, d + 0.3, { y: -3.1, z: -d / 2, col: COL.concD });
  K.box(m, w, h, d, { y: y0, z: -d / 2, col: c, uo: r() }); const rh = R(r, 1.7, 3.2), e = 0.55, half = r() < 0.55, rc = stilt ? [0.62, 0.5, 0.4] : [0.72, 0.42, 0.32];
  for (const s of [-1, 1]) { const n = 5; for (let i = 0; i < n; i++) { const x0 = -w / 2 - e + i * (w + 2 * e) / n, x1 = x0 + (w + 2 * e) / n; if (half && s > 0 && r() < 0.5) { K.beam([x0, y0 + h, 0.2], [x0, y0 + h + rh, -d / 2], 0.14, { col: COL.woodD, surf: S.wood }); continue; } const z0 = s > 0 ? e : -d - e, A = [x0, y0 + h - 0.25, z0], B = [x1, y0 + h - 0.25, z0], D = [x1, y0 + h + rh, -d / 2], E = [x0, y0 + h + rh, -d / 2], uv = [[0, 0], [0.8, 0], [0.8, 1.6], [0, 1.6]]; if (s > 0) K.quad('corr', A, B, D, E, rc, S.conc, uv); else K.quad('corr', B, A, E, D, rc, S.conc, uv); } }
  for (const s of [-1, 1]) { const x = s * w / 2, A = [x, y0 + h, 0], B = [x, y0 + h, -d], D = [x, y0 + h + rh, -d / 2], b = K.buf(m); if (s > 0) K.tri(b, A, B, D, c, S.conc, [0, 0], [3, 0], [1.5, 1]); else K.tri(b, B, A, D, c, S.conc, [0, 0], [3, 0], [1.5, 1]); }
  K.box('kit', 1, 2.1, 0.1, { x: R(r, -w / 5, w / 5), y: y0, z: 0.02, col: COL.black }); for (let f = 0; f < fl; f++) for (const x of [-w * 0.32, w * 0.32]) { K.box('kit', 1.15, 1.25, 0.08, { x, y: y0 + 0.95 + f * 2.9, z: 0.02, col: COL.black, surf: S.glass }); K.box('kit', 1.4, 0.12, 0.2, { x, y: y0 + 0.86 + f * 2.9, z: 0.06, col: COL.wood, surf: S.wood }); if (r() < 0.4) K.beam([x - 0.7, y0 + 1.2 + f * 2.9, 0.1], [x + 0.7, y0 + 1.8 + f * 2.9, 0.1], 0.2, { t2: 0.05, col: COL.wood, surf: S.wood }); } if (!stilt) K.box('brick', 0.9, rh + 1.6, 0.9, { x: w * 0.28, y: h, z: -d * 0.6 }); if (over) vines(K, r, w, h + rh * 0.4, Math.round(over * 5), 0.2);
}

// --- one-off monuments -------------------------------------------------------
export function shipHull(K, r, { L = 70 } = {}) { const w = L * 0.075, h = L * 0.17, N = 14, col = hex(0x5a2c20), up = hex(0x272b2e); const sec = (t) => { const b = Math.pow(Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.95) * 0.5 + 0.0), 0.7), bow = t > 0.72 ? 1 - Math.pow((t - 0.72) / 0.28, 1.8) : 1; const q = w * Math.min(b, bow); return { x: -L / 2 + t * L, q, k: h * (t > 0.75 ? 1 + (t - 0.75) * 0.9 : 1) }; }; for (let i = 0; i < N; i++) { const a = sec(i / N), b = sec((i + 1) / N); for (const s of [-1, 1]) for (const [y0, y1, m0, m1, c] of [[0, 0.45, 0.55, 0.95, col], [0.45, 1, 0.95, 1, up]]) { if (s > 0 && i === 6 && y0 > 0) continue; const A = [a.x, a.k * y0, s * a.q * m0], B = [b.x, b.k * y0, s * b.q * m0], D = [b.x, b.k * y1, s * b.q * m1], E = [a.x, a.k * y1, s * a.q * m1]; if (s > 0) K.quad('kit', A, B, D, E, c, S.rust); else K.quad('kit', B, A, E, D, c, S.rust); } K.quad('kit', [a.x, a.k * 0.97, a.q], [b.x, b.k * 0.97, b.q], [b.x, b.k * 0.97, -b.q], [a.x, a.k * 0.97, -a.q], COL.rust, S.rust); } K.box('kit', L * 0.14, h * 0.9, w * 1.5, { x: -L * 0.36, y: h, col: COL.white, surf: S.rust }); K.box('kit', L * 0.1, h * 0.45, w * 1.8, { x: -L * 0.35, y: h * 1.9, col: COL.white, surf: S.rust }); K.box('kit', L * 0.102, h * 0.16, w * 1.82, { x: -L * 0.35, y: h * 2.05, col: COL.black, surf: S.glass, ao: 1 }); K.cyl('kit', w * 0.3, w * 0.27, h * 0.8, 12, { x: -L * 0.4, y: h * 1.9, col: COL.red, surf: S.rust }); for (const x of [-0.12, 0.1, 0.28]) { K.beam([L * x, h, 0], [L * x, h * 2.2, 0], 0.5, { surf: S.rust }); K.beam([L * x, h * 1.3, 0], [L * (x + 0.13), h * 2, 0], 0.3, { surf: S.rust }); } }
export function airliner(K, r) { const c = COL.white, p = [[0.05, 0], [1.3, 1.4], [2.0, 4], [2.0, 27], [1.5, 33], [0.35, 40]]; K.at(0, 2.2, 0, 0, () => { K.lathe('kit', p.slice(0, 4), 20, { z: 18, rx: -Math.PI / 2, col: c, surf: S.paint, inner: true, cap: false }); K.at(1.5, -0.8, -12, 0.16, () => K.lathe('kit', p.slice(3).map(([a, b]) => [a, b - 27]), 20, { rx: -Math.PI / 2, col: c, surf: S.paint, inner: true, cap: false })); for (const s of [-1, 1]) { K.at(s * 1.6, -0.9, 3, s * -0.45, () => K.box('kit', s > 0 ? 17 : 9, 0.4, 4, { x: s * (s > 0 ? 8.5 : 4.5), col: c, surf: S.paint, rz: s * 0.06 }), 0, 0); K.lathe('kit', [[0.8, 0], [1.0, 1], [0.7, 3.6]], 14, { x: s * 6.5, y: -1.7, z: 0.6, rx: Math.PI / 2, col: COL.steel, surf: S.paint, inner: true }); } K.box('kit', 0.35, 7, 4, { x: 4, y: 0.4, z: -23, rx: -0.4, col: COL.red, surf: S.paint, taper: 0.7 }); for (let i = 0; i < 24; i++) for (const s of [-1, 1]) K.box('kit', 0.06, 0.34, 0.24, { x: s * 1.97, y: 0.35, z: 13 - i, col: COL.black, surf: S.glass, ao: 1 }); }, 0.05, 0.09); rubble(K, r, 26, 26, 24, { col: COL.steel }); }
export function ferris(K, r, { rad = 22 } = {}) { const y = rad + 5, o = { col: COL.teal, surf: S.rust }, n = 20; for (const z of [-1.6, 1.6]) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; if (i % 9 !== 4) K.beam([Math.cos(a) * rad, y + Math.sin(a) * rad, z], [Math.cos(b) * rad, y + Math.sin(b) * rad, z], 0.3, o); K.beam([Math.cos(a) * rad * 0.7, y + Math.sin(a) * rad * 0.7, z], [Math.cos(b) * rad * 0.7, y + Math.sin(b) * rad * 0.7, z], 0.16, o); K.beam([0, y, z], [Math.cos(a) * rad, y + Math.sin(a) * rad, z], 0.13, o); } for (const s of [-1, 1]) K.beam([s * rad * 0.52, -2, z * 2.2], [0, y, z], 0.8, o); } K.beam([0, y, -2.6], [0, y, 2.6], 1.4, { ...o, round: 10 }); for (let i = 0; i < n; i += 1) { if (r() < 0.3) continue; const a = (i / n) * 6.283, x = Math.cos(a) * rad, q = y + Math.sin(a) * rad; K.beam([x, q, -1.6], [x, q, 1.6], 0.14, o); K.box('kit', 1.7, 1.5, 1.7, { x, y: q - 2.4, rz: R(r, -0.3, 0.3), col: pick(r, [COL.red, COL.yellow, COL.blue]), surf: S.rust }); } }
export function dish(K, r, { rad = 13 } = {}) { const p = []; for (let i = 0; i <= 7; i++) { const q = i / 7; p.push([Math.max(0.05, q * rad), q * q * rad * 0.32]); } K.box('corr', 9, 6, 9, { col: [0.7, 0.68, 0.62] }); K.beam([0, 5, 0], [0, 13, 0], 2.6, { col: COL.conc, surf: S.conc }); K.at(0, 13, 0, r() * 6, () => { K.lathe('kit', p, 28, { col: COL.white, surf: S.paint, inner: true, cap: false, bite: (a, t, k, j) => ((k * 7 + j * 13) % 29) < 3 }); for (let k = 0; k < 3; k++) K.beam([Math.cos(k * 2.1) * rad * 0.8, rad * 0.2, Math.sin(k * 2.1) * rad * 0.8], [0, rad * 0.75, 0], 0.22, { surf: S.rust }); }, 0.75); }
// colossal toppled statue: head and raised arm out of the ground
export function colossus(K, r) { const c = COL.concL, o = { col: c, surf: S.conc }; K.at(0, 0, 0, 0.3, () => { K.rock(7, () => 0.5, { y: 5.4, col: c, flat: 1.25, detail: 2 }); K.box('kit', 1.6, 4.6, 2.2, { y: 4.3, z: 6.0, taper: 0.55, rx: -0.12, ...o }); for (const s of [-1, 1]) { K.box('kit', 3, 0.9, 1.3, { x: s * 2.4, y: 8.2, z: 5.7, rz: s * -0.1, ...o }); K.rock(0.9, () => 0.5, { x: s * 2.4, y: 7.2, z: 5.9, col: COL.concD, flat: 0.7, detail: 1 }); } K.box('kit', 3.4, 0.55, 0.9, { y: 2.8, z: 6.0, ...o }); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; K.beam([Math.sin(a) * 6.5, 11.5, Math.cos(a) * 1.5], [Math.sin(a) * 13.5, 17 + Math.cos(a) * 4, Math.cos(a) * 2], 1, { ...o, t2: 0.5 }); } }, -0.24, 0.18); K.at(17, 0, -4, 0, () => { K.lathe('kit', [[3, -4], [2.5, 8], [2.1, 16]], 14, { rz: -0.35, ...o }); K.rock(3, r, { x: 6, y: 17, col: c, flat: 1.1, detail: 1 }); }); rubble(K, r, 30, 18, 40, { big: 2.4 }); }

// retaining wall / dam face used to line cuttings
export function damWall(K, r, { len = 60, h = 22 } = {}) { const n = Math.round(len / 10); for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * 10; K.at(x, 0, 0, 0, () => { K.box('kit', 10, h + 8, 3, { y: -8, z: -2.4, col: tint(COL.concL, R(r, 0.85, 1)), ao: 0.7 }); K.hull([[0.4, -8], [0.4, 0], [-0.9, h * 0.9], [-1.2, h * 0.9], [-1.2, -8]], 0.9, 0.9, { col: COL.conc, surf: S.conc }); if (r() < 0.35) { K.lathe('kit', [[1.5, 0], [1.5, 1.4]], 16, { x: 5, y: h * 0.32, z: -1, rx: Math.PI / 2, col: COL.concD, inner: true }); K.lathe('kit', [[0.02, 0], [1.35, 0]], 16, { x: 5, y: h * 0.32, z: -0.7, rx: Math.PI / 2, col: COL.black }); } }); } K.box('kit', len, 1.1, 0.4, { y: h, z: -1.1, col: COL.conc }); K.box('kit', len, 0.6, 4.6, { y: h - 0.6, z: -2.4, col: COL.conc }); }
