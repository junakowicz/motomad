import * as THREE from 'three';
import { SETTLEMENTS, ROADS } from '../game/rpg.js';
import { TRACKS } from '../game/tracks.js';
import { rng, fbm, mix, ss, sat, canvas, pixels } from './grunge.js';

// ---------------------------------------------------------------------------
// The Ash Belt, drawn by hand on a sheet that has been folded, wetted and
// burnt: shaded relief, coast, and ink for what grows or stands there. Later
// somebody went south and east, and glued the old sheet, torn edge and all,
// onto the corner of a bigger one: other paper, another hand, survey lines. What
// lies below Mothercap nobody drew. A machine down there printed it, in small
// squares on a strip of plastic film, and it was taped over the bottom edge.
// Map units are 210 x 176: the old sheet is 150 x 100, the second ends at about
// 139, the film starts at 134. Settlements are stored in units of 1.5 and 1.
// ---------------------------------------------------------------------------
export const MW = 210, MH = 176;
export const at = (id) => [SETTLEMENTS[id].x * 1.5, SETTLEMENTS[id].y];

// each road keeps the true shape of its stage, laid between its two towns
export const ROUTES = Object.fromEntries(ROADS.map((r) => {
  const def = TRACKS.find((t) => t.id === r.trackId), A = at(r.a), B = at(r.b);
  const s = new THREE.CatmullRomCurve3(def.points.map((p) => new THREE.Vector3(p[0], 0, p[2])), false, 'centripetal').getSpacedPoints(70);
  const a = s[0], b = s[s.length - 1], L2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
  const loc = s.map((p) => { const x = p.x - a.x, z = p.z - a.z, X = b.x - a.x, Z = b.z - a.z; return [(x * X + z * Z) / L2, (z * X - x * Z) / L2]; });
  const wide = Math.max(1e-4, ...loc.map((p) => Math.abs(p[1]))), k = Math.min(1, 0.12 / wide), dx = B[0] - A[0], dy = B[1] - A[1];
  const pts = loc.map(([u, v]) => { u = sat(u); v *= k; return [A[0] + dx * u - dy * v, A[1] + dy * u + dx * v]; });
  return [r.trackId, { pts, d: pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join('') }];
}));
const line = (p) => p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(2)},${q[1].toFixed(2)}`).join('');
export const routePath = (id, reversed) => line(reversed ? [...ROUTES[id].pts].reverse() : ROUTES[id].pts);
// several roads in one go, for a trip over what is ours
export const wayPath = (roads) => line(roads.flatMap((r) => (r.reversed ? [...ROUTES[r.trackId].pts].reverse() : ROUTES[r.trackId].pts)));
// The mycelium between two towns that both have a mettacap: three threads that wind round the road, with short side threads.
// Worked out once for every road and always the same
const grown = {};
export function threads(id) {
  if (grown[id]) return grown[id]; const P = ROUTES[id].pts, N = P.length - 1, r = ((n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; })([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1), out = [];
  const side = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let k = 0; k < 3; k++) {
    const f = 2.2 + r() * 2.6, g = 5 + r() * 4, u = r() * 6.3, v = r() * 6.3, w = 0.95 + r() * 0.5, path = P.map((p, i) => { const t = i / N, [nx, ny] = side(i), o = (Math.sin(t * f * 6.283 + u) * w + Math.sin(t * g * 6.283 + v) * 0.35) * Math.min(1, Math.sin(t * Math.PI) * 4); return [p[0] + nx * o, p[1] + ny * o]; }); out.push(line(path));
    // side threads leave along the road, bend away from it and split once
    for (let i = 2 + Math.floor(r() * 6); i < N - 2; i += 6 + Math.floor(r() * 8)) {
      const [nx, ny, tx, ty] = side(i), q = r() < 0.5 ? -1 : 1, d = r() < 0.5 ? -1 : 1, l = 1.6 + r() * 2.6, h = q * l * (0.35 + r() * 0.5), [x, y] = path[i], to = (a, b) => `${(tx * d * a + nx * b).toFixed(2)},${(ty * d * a + ny * b).toFixed(2)}`;
      out.push(`M${x.toFixed(2)},${y.toFixed(2)}c${to(l * 0.45, h * 0.05)} ${to(l * 0.7, h * 0.45)} ${to(l, h)}`, `M${(x + tx * d * l * 0.62 + nx * h * 0.38).toFixed(2)},${(y + ty * d * l * 0.62 + ny * h * 0.38).toFixed(2)}q${to(l * 0.3, h * 0.02)} ${to(l * 0.55, -h * 0.12)}`);
    }
  }
  return (grown[id] = out.join(''));
}
// how a leg into a town is marked: the last stretch of the road, and a spot on
// it for a pin. Pins keep clear of names, signs, each other, and of the arrow
// under the town you are in.
const marks = {};
export function roadMarks(here) {
  if (marks[here]) return marks[here];
  const out = [], names = Object.keys(SETTLEMENTS).map((id) => [...at(id), SETTLEMENTS[id].name.length * 0.95 + 1.9]), [hx, hy] = at(here);
  const free = (x, y) => !names.some(([a, b, l]) => Math.hypot(x - a, y - b) < 6.4 || (Math.abs(x - a) < l && y > b - 8.2 && y < b - 2.4)) && !(Math.abs(x - hx) < 9.8 && y > hy + 1.8 && y < hy + 11) && !out.some((q) => Math.hypot(x - q.spot[0], y - q.spot[1]) < 2.6);
  for (const r of ROADS) for (const [town, from] of [[r.a, r.b], [r.b, r.a]]) {
    const p = r.b === town ? [...ROUTES[r.trackId].pts].reverse() : ROUTES[r.trackId].pts; let d = 0, i = 1, n = 0, spot = null;
    for (; i < p.length && (d < 16 || !spot); i++) { d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d < 11) n = i; if (!spot && free(p[i][0], p[i][1])) { spot = p[i]; n = Math.max(n, i); } if (d > 24) break; }
    out.push({ key: `${r.trackId}>${town}`, town, from, d: line(p.slice(0, n + 1).reverse()), spot: spot || p[Math.min(p.length - 1, n)], crowded: !spot });
  }
  return (marks[here] = out);
}

// > 0 is water
export function water(x, y) {
  const n = fbm(x / 7 + 3, y / 7 + 9) - 0.5, west = 4.5 + n * 11 - x + ss(60, 80, y) * 3;
  const isle = Math.hypot(x - 39, (y - 88) * 1.25) - 12 - n * 13, big = fbm(x / 26 + 40, y / 26 + 7) - 0.5, south = Math.min(y - 77 - n * 14 - ss(58, 92, x) * 90 + big * 26 * ss(94, 112, y), isle);
  const lagoon = 6.5 + n * 9 - Math.hypot((x - 148.5) * 0.8, y - 71);
  if (x < 100 && y < 104) return Math.max(west, south, lagoon);
  const east = x - 205 - n * 13 - ss(52, 38, y) * 22 - ss(98, 112, y) * 22, bay = 13.5 + n * 11 - Math.hypot((x - 157) * 0.42, y - 147);
  return Math.max(west, south, lagoon, east, bay);
}
// the old sheet ends in a tear; > 0 is on it
const inside = (x, y) => Math.min(150 + (fbm(y / 5 + 60, 2) - 0.5) * 8 + (fbm(y / 0.9, 21) - 0.5) * 1.6 - x, 98.6 + (fbm(x / 5 + 11, 40) - 0.5) * 7 + (fbm(x / 0.9, 33) - 0.5) * 1.6 - y);
// whoever drew the second one did not get the coast to meet
const wet = (x, y, old) => (old > 0 ? water(x, y) : water(x + 0.8, y - 1));
const near = (x, y, id, r) => { const p = at(id); return sat(1 - Math.hypot(x - p[0], y - p[1]) / r); };
const ROADS_3 = ['drip', 'spine', 'pulse', 'skin', 'draft', 'pipe'].flatMap((id) => ROUTES[id].pts);
const LAWN = [174.5, 105.5, 200.5, 129.5], lawn = (x, y) => x > LAWN[0] && x < LAWN[2] && y > LAWN[1] && y < LAWN[3]; // the model city, laid out with a ruler
const LAST = (x) => 139.2 + (fbm(x / 6 + 8, 71) - 0.5) * 2.6; // where the second sheet ends
// the film: cut by a machine, so its edges are straight, and nearly square to the rest. > 0 is on it
export const film = (x, y) => { const a = x - 4.6, b = 205.4 - x, c = y - 134.4 - (x - 105) * 0.011, d = 174.6 - y + (x - 105) * 0.004, r = 3, u = Math.min(a, b), v = Math.min(c, d); return u < r && v < r ? r - Math.hypot(r - u, r - v) : Math.min(u, v); };
export const sea3 = (x, y) => { const n = fbm(x / 7 + 13, y / 7 + 51) - 0.5; return Math.max(57 + n * 17 - ss(150, 166, y) * -9 - x, Math.hypot((x - 157) * 0.5, y - 134) * -1 + 9 + n * 9, y - 171.6 - n * 8 + ss(66, 82, x) * 1.4); };
export const TOWER = [181, 19], CABLE = [203, 60]; // what the mirrors look at, and where the cable is tied down

// block letters the way a cold hand prints them, on a grid of 4 x 6
const ABC = { A: '062046 1434', B: '06003041423303 3344453606', C: '4130100105163645', D: '06002041452606', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323', H: '0006 4046 0343', I: '2026', J: '4045361605', K: '0006 4003 1246', L: '000646', M: '0600234046', N: '06004640', O: '100105163645413010', P: '06003041423303', Q: '100105163645413010 2446', R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046 4006', Y: '002340 2326', Z: '00400646', 0: '100105163645413010', 1: '112026', 2: '01103041420646', 3: '01103041423313 334445361605', 4: '36300444', 5: '4000023344453616', 6: '3010010516364544330 3'.replace(' ', ''), 7: '004016', 8: '100103143445361605', 9: '4333120110304146', '.': '2526', ',': '2517', '?': '0110304142232425 2626', '’': '2011', '!': '2024 2626', '-': '1333' };

let sheet = null;
export function mapSheet() {
  if (sheet) return sheet;
  const w = 945, h = 792, S = w / MW, H = new Float32Array(w * h), W = new Float32Array(w * h), I = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / S, y = j / S, q = j * w + i, old = (I[q] = x > 158 || y > 107 ? -9 : x < 141 && y < 90 ? 9 : inside(x, y)), ridge = 1 - Math.abs(fbm(x / 11 + 20, y / 11) - 0.5) * 3.4;
    W[q] = wet(x, y, old);
    const rough = old > 0 ? 0.32 + near(x, y, 'gorge', 34) * 0.9 + near(x, y, 'highcliff', 30) * 0.4 + near(x, y, 'oracle', 17) * 1.5 : (0.2 + near(x, y, 'mothercap', 30) * 0.25) * (1 - near(x, y, 'gantry', 20)) * (1 - ss(0, 0.4, near(x, y, 'tomorrow', 26)));
    H[q] = (fbm(x / 9, y / 9 + 30) * (old > 0 ? 0.5 : 0.34) + ridge * ridge * rough) * ss(1, -9, W[q]);
  }
  const [low] = pixels(w, h, (i, j, o) => {
    const x = i / S, y = j / S, q = j * w + i, a = H[q], r = H[j * w + Math.min(w - 1, i + 1)], d = H[Math.min(h - 1, j + 1) * w + i], lit = sat(0.5 + (r - a) * 5.5 + (d - a) * 6.5), k0 = I[q], old = k0 > 0;
    const grain = fbm(i / 6, j / 6), blot = fbm(i / 70 + 4, j / 70 + 8), sea = ss(-0.25, 0.25, W[q]);
    let R = 186, G = 152, B = 104; const to = (r1, g1, b1, k) => { R = mix(R, r1, k); G = mix(G, g1, k); B = mix(B, b1, k); };
    if (old) {
      to(176, 104, 66, near(x, y, 'gorge', 36)); to(122, 118, 70, Math.max(near(x, y, 'pinehollow', 30), near(x, y, 'verde', 15) * 1.4, near(x, y, 'kampong', 22) * 0.7) * 0.8);
      to(212, 194, 158, near(x, y, 'brine', 24) * 0.7); to(138, 120, 100, near(x, y, 'neon', 26) * 0.7); to(196, 186, 150, near(x, y, 'lastlight', 15) * 0.7); to(214, 208, 196, ss(0.25, 0.8, near(x, y, 'oracle', 15)) * 0.8);
    } else { // paler, greener paper
      R = 190; G = 172; B = 132; const wood = Math.max(near(x, y, 'mothercap', 32), sat(1 - Math.hypot((x - 130) * 0.8, y - 113) / 20) * 0.9);
      to(118, 92, 58, ss(0, 0.6, wood) * 0.85); to(226, 212, 170, near(x, y, 'noon', 34) * 0.8); to(150, 142, 128, near(x, y, 'gantry', 24) * 0.8); if (lawn(x, y)) { R = 132; G = 148; B = 92; }
    }
    const fine = old ? 11 : 15, ln = Math.abs(((a * fine) % 1) - 0.5) < 0.045 ? 0.86 : 1, k = (old ? 0.5 + lit * 0.95 : 0.62 + lit * 0.72) * ln, wave = 0.92 + 0.1 * Math.sin(W[q] * 4.2 + grain * 2) * ss(9, 0, W[q]);
    const [sr, sg, sb] = old ? [84, 94, 84] : [98, 110, 104]; R = mix(R * k, sr * wave, sea); G = mix(G * k, sg * wave, sea); B = mix(B * k, sb * wave, sea);
    const shore = Math.abs(W[q]) < 0.28 ? 0.45 : 1, edge = Math.min(i / S, j / S, (w - 1 - i) / S, Math.max(0, LAST(x) - y)), e = old ? Math.min(edge, k0 * 1.35) : edge * 1.7, burn = ss(0.4, 9, e + (blot - 0.5) * 9 + (grain - 0.5) * 3);
    let f = (0.94 + grain * 0.42) * mix(0.8, 1.12, ss(0.36, 0.6, blot)) * shore * mix(old ? 0.3 : 0.42, 1, burn);
    if (!old) { // the survey grid it was printed with, and the shadow of the paper on top
      const g = Math.min(Math.abs(((x + 7.5) % 15) - 7.5), Math.abs(((y + 7.5) % 15) - 7.5)); if (g < 0.12) { R = mix(R, 150, 0.4); G = mix(G, 82, 0.4); B = mix(B, 58, 0.4); } f *= mix(0.42, 1, ss(0, 3.4, -k0 + (grain - 0.5)));
    }
    const lip = old && edge > 2 ? ss(0.75, 0.3, k0) : 0; // bare fibre along the tear
    if (y > 131) { // the film, and what shows through it of the sheet below
      const F = film(x, y), pap = LAST(x) - y; f *= mix(0.55, 1, ss(-0.05, 1.5, -F)); if (F > 0) {
        const seen = ss(-0.12, 0.12, pap) * 0.3, on = ss(0, 0.32, F), gl = ss(0.93, 1, Math.sin((x * 0.8 + y * 1.6) * 0.055 + grain * 0.25)) * 0.16, rim = 1 - ss(0.1, 0.5, F), m = (0.92 + grain * 0.2 + (blot - 0.5) * 0.4) * mix(0.66, 1, ss(0, 10, F + (blot - 0.5) * 8)) * (pap < 0 && pap > -0.9 ? 0.86 : 1);
        const c = [192, 188, 168].map((v, q2) => { const u = [R, G, B][q2] * f; return Math.min(255, mix(pap > 0 ? u : 0, mix(mix(v * m, u, seen), 255, gl) + rim * 34, pap > 0 ? on : 1)); }); o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 255 * (pap > 0 ? 1 : on); return;
      }
      if (pap < 1.2) { o[0] = R * f; o[1] = G * f; o[2] = B * f; o[3] = 255 * ss(0.15, 0.5, Math.min(edge, pap) + (grain - 0.5) * 2.1); return; }
    }
    o[0] = mix(Math.min(255, R * f), 226, lip); o[1] = mix(Math.min(255, G * f * mix(0.84, 1, burn)), 206, lip); o[2] = mix(Math.min(255, B * f * mix(0.66, 1, burn)), 168, lip); o[3] = 255 * ss(0.15, 0.5, edge + (grain - 0.5) * 2.1);
  });
  const Z = 2.24, [c, g] = canvas(w * Z, h * Z), U = S * Z; g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, w * Z, h * Z);
  g.globalCompositeOperation = 'source-atop'; g.scale(U, U); g.lineCap = g.lineJoin = 'round';
  const R = rng(77), ink = (a = 0.8) => { g.strokeStyle = `rgba(36,20,9,${a})`; }, roads = Object.values(ROUTES).flatMap((r) => r.pts);
  const poly = (p, fill, shut = !!fill) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (shut) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } g.stroke(); };
  const oval = (x, y, a, b, fill, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } g.stroke(); };
  const turned = (x, y, t, fn) => { g.save(); g.translate(x, y); g.rotate(t); fn(); g.restore(); };
  const tree = (x, y, s) => { ink(0.75); g.lineWidth = 0.13; for (let k = 0; k < 3; k++) { const t = y - s * (1.9 - k * 0.55), q = s * (0.34 + k * 0.2); poly([[x, t - s * 0.35], [x + q, t + s * 0.45], [x - q, t + s * 0.45]], k % 2 ? '#4c5230' : '#565b36'); } poly([[x, y - s * 0.35], [x, y]]); };
  const palm = (x, y, s) => { ink(0.8); g.lineWidth = 0.16; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.3, y - s * 0.8, x + s * 0.12, y - s * 1.7); g.stroke(); g.strokeStyle = 'rgba(58,66,32,.95)'; g.lineWidth = 0.22; for (let k = 0; k < 6; k++) { const t = -0.2 - k * 0.55; g.beginPath(); g.moveTo(x + s * 0.12, y - s * 1.7); g.quadraticCurveTo(x + Math.cos(t) * s * 0.7, y - s * 1.9 + Math.sin(t) * s * 0.4, x + Math.cos(t) * s, y - s * 1.45 + Math.sin(t) * s * 0.3); g.stroke(); } };
  const mesa = (x, y, s) => { ink(0.8); g.lineWidth = 0.14; const t = s * (0.5 + R() * 0.25), hh = s * (1 + R() * 0.7); poly([[x - s, y], [x - t, y - hh], [x + t, y - hh * 0.94], [x + s * 1.05, y]], '#a25a35'); poly([[x + t * 0.2, y - hh * 0.96], [x + t, y - hh * 0.94], [x + s * 1.05, y], [x + s * 0.3, y]], '#74391f'); ink(0.4); for (let k = 0; k < 4; k++) { const u = -t + R() * t; poly([[x + u, y - hh * 0.9], [x + u * 1.25, y - hh * 0.25]]); } };
  const tower = (x, y, s) => { ink(0.85); g.lineWidth = 0.12; const q = s * (0.28 + R() * 0.2), hh = s * (1.3 + R() * 2.3), br = R() * 0.5; poly([[x - q, y], [x - q, y - hh], [x - q * 0.2, y - hh + br], [x + q * 0.3, y - hh * 0.93], [x + q, y - hh + br * 1.6], [x + q, y]], '#6d5c49'); g.fillStyle = 'rgba(30,18,10,.55)'; g.fillRect(x + q * 0.25, y - hh * 0.9, q * 0.75, hh * 0.9); for (let v = 0.5; v < hh - 0.7; v += 0.42) if (R() > 0.35) { g.fillStyle = R() > 0.82 ? '#f2b23c' : 'rgba(24,14,8,.8)'; g.fillRect(x - q * 0.72, y - v - 0.2, q * 0.6, 0.18); } };
  const dune = (x, y, s) => { ink(0.38); g.lineWidth = 0.15; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.1, y - s * 0.7, x + s, y); g.moveTo(x - s * 0.1, y - s * 0.34); g.quadraticCurveTo(x + s * 0.2, y - s * 0.05, x + s * 0.1, y + s * 0.12); g.stroke(); };
  const pan = (x, y, s) => { ink(0.35); g.lineWidth = 0.12; poly([[x - s, y - s * 0.35], [x + s * 0.8, y - s * 0.5], [x + s, y + s * 0.25], [x - s * 0.9, y + s * 0.4]], 'rgba(238,228,204,.55)'); };
  const peak = (x, y, s) => { ink(0.85); g.lineWidth = 0.15; const hh = s * (1.5 + R() * 0.8), t = [x + s * 0.08, y - hh], j = (u, v) => [x + s * u, y - hh * v]; poly([j(-1, 0), j(-0.45, 0.55), t, j(0.5, 0.5), j(1.05, 0)], '#8b7f70'); poly([t, j(0.5, 0.5), j(1.05, 0), j(0.25, 0), j(0.12, 0.5)], '#574a3e'); poly([j(-0.36, 0.64), t, j(0.38, 0.62), j(0.2, 0.52), j(0.06, 0.66), j(-0.12, 0.5)], '#eee6d6'); };
  const reed = (x, y, s) => { g.strokeStyle = 'rgba(56,58,28,.8)'; g.lineWidth = 0.14; for (let k = -2; k <= 2; k++) poly([[x + k * 0.22, y], [x + k * 0.34, y - s * (0.9 - Math.abs(k) * 0.14)]]); };
  // ---- the second hand
  const TOPS = ['#a86e34', '#8f5a2c', '#b98a4a', '#7a4a28', '#c4a068'];
  const shroom = (x, y, s, top = TOPS[Math.floor(R() * 5)]) => { // stem, gills, cap
    ink(0.85); g.lineWidth = 0.1 + s * 0.035; const r = s * (0.75 + R() * 0.3), t = y - s * (1.05 + R() * 0.35), b = (R() - 0.5) * s * 0.3;
    g.beginPath(); g.moveTo(x - s * 0.14, y); g.quadraticCurveTo(x - s * 0.05 + b, y - s * 0.5, x - s * 0.1, t); g.lineTo(x + s * 0.12, t); g.quadraticCurveTo(x + s * 0.12 + b, y - s * 0.5, x + s * 0.2, y); g.closePath(); g.fillStyle = '#d6c49c'; g.fill(); g.stroke();
    oval(x, t, r, r * 0.24, '#4d3420'); g.beginPath(); g.moveTo(x - r, t); g.bezierCurveTo(x - r * 0.95, t - r * 0.85, x - r * 0.35, t - r * 1.02, x, t - r * 1.02); g.bezierCurveTo(x + r * 0.35, t - r * 1.02, x + r * 0.95, t - r * 0.85, x + r, t); g.quadraticCurveTo(x, t + r * 0.16, x - r, t); g.fillStyle = top; g.fill(); g.stroke();
    g.save(); g.clip(); g.fillStyle = 'rgba(30,14,5,.38)'; g.beginPath(); g.ellipse(x + r * 0.62, t - r * 0.2, r * 0.6, r * 0.95, 0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,236,190,.4)'; g.beginPath(); g.ellipse(x - r * 0.35, t - r * 0.66, r * 0.26, r * 0.13, -0.5, 0, 7); g.fill(); g.restore();
  };
  const ship = (x, y, s, t, hull = '#7a4a34') => turned(x, y, t, () => { // side on, lying where the water left it
    ink(0.9); g.lineWidth = 0.15; poly([[-s, -s * 0.2], [s * 0.72, -s * 0.2], [s * 1.12, -s * 0.36], [s * 0.86, s * 0.14], [-s * 0.86, s * 0.16]], hull); g.fillStyle = 'rgba(24,12,6,.42)'; g.fillRect(-s * 0.9, 0, s * 1.76, s * 0.14);
    poly([[-s * 0.86, -s * 0.2], [-s * 0.86, -s * 0.62], [-s * 0.5, -s * 0.62], [-s * 0.5, -s * 0.2]], '#cdbd9a'); poly([[-s * 0.74, -s * 0.62], [-s * 0.74, -s * 0.86], [-s * 0.62, -s * 0.86], [-s * 0.62, -s * 0.62]], '#8a3a24');
    for (let k = 0; k < 6; k++) for (let v = 0; v < (k % 3 ? 2 : 1); v++) { g.lineWidth = 0.09; poly([[-s * 0.4 + k * s * 0.18, -s * 0.2 - v * s * 0.13], [-s * 0.4 + k * s * 0.18, -s * 0.33 - v * s * 0.13], [-s * 0.23 + k * s * 0.18, -s * 0.33 - v * s * 0.13], [-s * 0.23 + k * s * 0.18, -s * 0.2 - v * s * 0.13]], ['#9a5a34', '#5e6a58', '#a88a4a', '#54606a'][(k + v) % 4]); }
  });
  const rocket = (x, y, s, t = 0) => turned(x, y, t, () => { ink(0.9); g.lineWidth = 0.13; const q = s * 0.13; for (const k of [-1, 1]) poly([[k * q, -s * 0.28], [k * q * 2.5, 0], [k * q, 0]], '#7a3a24'); poly([[-q, 0], [-q, -s * 0.76], [-q * 0.55, -s * 0.92], [0, -s], [q * 0.55, -s * 0.92], [q, -s * 0.76], [q, 0]], '#d8ccb2'); g.fillStyle = 'rgba(40,22,10,.42)'; g.fillRect(q * 0.25, -s * 0.78, q * 0.75, s * 0.78); g.fillStyle = '#8a3a22'; g.fillRect(-q, -s * 0.6, q * 2, s * 0.07); });
  const lattice = (x, y, s, q = 0.5) => { ink(0.75); g.lineWidth = 0.12; for (const k of [-1, 1]) poly([[x + k * q, y], [x + k * q * 0.7, y - s]]); g.lineWidth = 0.08; for (let v = 0; v < s; v += q * 1.3) { poly([[x - q, y - v], [x + q, y - v - q * 1.2]]); poly([[x + q, y - v], [x - q, y - v - q * 1.2]]); } };
  const write = (t, x, y, s, o = {}) => turned(x, y, o.turn || 0, () => { // printed by hand, in pencil
    g.lineWidth = s * 0.11; g.strokeStyle = o.col || 'rgba(48,22,10,.78)'; let u = 0; const k = s / 6;
    for (const ch of t) { const q = ABC[ch]; if (!q) { u += 3.4; continue; } const dy = (R() - 0.5) * 0.7; for (const st of q.split(' ')) { g.beginPath(); for (let i = 0; i < st.length; i += 2) { const X = (u + +st[i] + (R() - 0.5) * 0.45 - +st[i + 1] * 0.12) * k, Y = (+st[i + 1] + dy + (R() - 0.5) * 0.4) * k; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); } u += ch === 'I' || ch === '.' || ch === ',' || ch === '1' ? 3.8 : 5.6; }
  });

  // the big ditch: out of the lagoon, along the road, past the lock and down to a sea that no longer comes in
  const ditch = [[147.6, 77.6], [145.8, 82], [143.6, 86.5], ...ROUTES.canal.pts.filter((p, i) => i % 6 === 0 && p[1] > 90), at('lowwater'), [153, 110], [154.5, 117], [153.5, 124], [156, 131], [157, 138]];
  { const cur = new THREE.CatmullRomCurve3(ditch.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'), P = cur.getSpacedPoints(150).map((p) => [p.x, p.y]), N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const side = (o) => P.map((p, i) => [p[0] + N[i][0] * o, p[1] + N[i][1] * o]), stroke = (o, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; poly(side(o)); };
    g.lineCap = 'butt'; stroke(0, 7.4, 'rgba(60,40,22,.3)'); stroke(0, 6, '#a3906c'); stroke(0, 4.5, '#6b573c'); stroke(0.25, 3.7, '#c8b48a'); stroke(-1.5, 0.9, 'rgba(40,24,12,.4)'); g.lineCap = 'round';
    ink(0.7); for (const o of [-3, 3]) { g.lineWidth = 0.18; poly(side(o)); } for (const o of [-2.25, 2.25]) { g.lineWidth = 0.13; poly(side(o)); }
    g.lineWidth = 0.09; ink(0.5); P.forEach((p, i) => { for (const s of [-1, 1]) if (i % 2) poly([[p[0] + N[i][0] * 2.25 * s, p[1] + N[i][1] * 2.25 * s], [p[0] + N[i][0] * 3 * s, p[1] + N[i][1] * 3 * s]]); });
    ink(0.28); for (let i = 3; i < P.length - 3; i += 2) { const o = (R() - 0.5) * 3, q = [P[i][0] + N[i][0] * o, P[i][1] + N[i][1] * o]; poly([q, [q[0] + R() - 0.5, q[1] + R() - 0.5], [q[0] + R() * 1.6 - 0.8, q[1] + R() * 1.6 - 0.8]]); } // cracked mud
    for (const f of [0.004, 0.5, 0.63]) { const i = Math.round(f * 150), p = P[i], n = N[i]; g.lineWidth = 0.8; ink(0.9); poly([[p[0] + n[0] * 3.4, p[1] + n[1] * 3.4], [p[0] - n[0] * 3.4, p[1] - n[1] * 3.4]]); g.lineWidth = 0.4; g.strokeStyle = '#7f8a80'; poly([[p[0] + n[0] * 3.2, p[1] + n[1] * 3.2], [p[0] - n[0] * 3.2, p[1] - n[1] * 3.2]]); } // the gates of the lock
  }
  // whatever stands about: trees on the old half, and the new hand's own things on the other
  const spots = []; for (let j = 0; j < 58; j++) for (let i = 0; i < 86; i++) spots.push([(i + R()) * 2.46, (j + R()) * 2.44]);
  spots.sort((a, b) => a[1] - b[1]);
  const box = Object.keys(SETTLEMENTS).map((id) => [...at(id), SETTLEMENTS[id].name.length * 0.95 + 1.5]), wood = ROUTES.sporewood.pts, cut = new THREE.CatmullRomCurve3(ditch.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getSpacedPoints(60);
  const taken = (x, y, r = 0) => box.some(([a, b, l]) => Math.hypot(x - a, y - b) < 3.4 + r || (Math.abs(x - a) < l + r && y < b + r && y > b - 7.5)) || roads.some((p) => Math.abs(p[0] - x) < 1.5 + r && y - p[1] > -0.8 && y - p[1] < 2.6 + r) || cut.some((p) => Math.hypot(p.x - x, p.y - y) < 4.2 + r);
  const kept = [[158, 60, 9], [171, 88, 9], [CABLE[0] - 1, CABLE[1] - 3, 7], [178, 60, 7], [185, 86, 5], [100, 112, 7]]; // room for the big pieces
  for (const [x, y] of spots) {
    const old = x < 141 && y < 90 ? 9 : inside(x, y); if (wet(x, y, old) > -0.9 || x > 207 || y > 137 || film(x, y) > -1.6 || y < 4 || Math.abs(old) < 1.4 || taken(x, y)) continue; const q = R();
    if (old > 0) {
      const jungle = near(x, y, 'verde', 15), kam = near(x, y, 'kampong', 19), holy = near(x, y, 'oracle', 15), sea = near(x, y, 'lastlight', 11);
      if (holy > q * 0.7) peak(x, y, 1.5 + holy * 1.7); else if (sea > q * 1.3) (q < 0.3 ? tower : tree)(x, y, 0.9); else if (jungle > 0) { if (q < 0.75) (q < 0.4 ? palm : tree)(x, y, 1.5 + R() * 0.6); } else if (near(x, y, 'pinehollow', 25) > q * 0.9) tree(x, y, 1.25 + R() * 0.6);
      else if (near(x, y, 'gorge', 27) > q * 1.5) mesa(x, y, 1.3 + R() * 1.3); else if (near(x, y, 'neon', 15) > q * 0.85) tower(x, y, 1.1 + R() * 0.7); else if (near(x, y, 'brine', 14) > q * 1.2) pan(x, y, 1.1 + R() * 0.7);
      else if (kam > q) (R() > 0.55 ? palm : reed)(x, y, 1.3); else if (near(x, y, 'highcliff', 15) > q * 1.6) mesa(x, y, 1.2); else if (q > 0.86) dune(x, y, 1.4 + R() * 1.2); else if (q < 0.012) tree(x, y, 1);
      continue;
    }
    if (kept.some(([a, b, r]) => Math.hypot(a - x, b - y) < r) || (x > LAWN[0] - 2 && x < LAWN[2] + 2 && y > LAWN[1] - 1 && y < LAWN[3] + 3) || Math.hypot(x - TOWER[0], y - TOWER[1]) < 19) continue;
    const deep = Math.max(near(x, y, 'mothercap', 27), sat(1 - Math.min(...wood.map((p) => Math.hypot(p[0] - x, p[1] - y))) / 9) * 0.8);
    if (deep > q * 0.62) shroom(x, y, 0.9 + R() * 0.9 + deep * 1.3); else if (q > 0.84) dune(x, y, 1.4 + R() * 1.4); else if (q < 0.03) { ink(0.7); g.lineWidth = 0.14; poly([[x, y], [x + 0.1, y - 1.5], [x - 0.6, y - 2.2]]); poly([[x + 0.08, y - 1], [x + 0.7, y - 1.7]]); } // a dead tree
  }
  shroom(98.5, 119, 7.6, '#a8702e'); // the one they live under
  { ink(0.8); g.lineWidth = 0.12; for (let k = 0; k < 7; k++) { const x = 93.4 + k * 1.75, y = 119.6 + (k % 2) * 0.9; poly([[x - 0.55, y], [x - 0.55, y - 0.75], [x, y - 1.3], [x + 0.55, y - 0.75], [x + 0.55, y]], '#c9b48a'); g.fillStyle = '#f2b23c'; g.fillRect(x - 0.18, y - 0.6, 0.36, 0.36); } }

  // mirrors, in rows round the thing they all look at
  { const [tx, ty] = TOWER, glow = g.createRadialGradient(tx, ty - 7, 0, tx, ty - 7, 13); glow.addColorStop(0, 'rgba(255,250,222,.95)'); glow.addColorStop(0.16, 'rgba(255,240,190,.6)'); glow.addColorStop(1, 'rgba(255,236,180,0)');
    for (let r = 5.4, n = 0; r < 18.6; r += 2.15, n++) for (let a = -0.5 - n * 0.02; a < 2.5 + n * 0.04; a += 1.75 / r) { const x = tx + Math.cos(a) * r * 1.12, y = ty + Math.sin(a) * r; if (taken(x, y, -0.4) || x > 206 || y < 3) continue;
      if (R() < 0.05) continue; turned(x, y, a * 0.6 - 0.9, () => { g.fillStyle = 'rgba(40,24,10,.4)'; g.fillRect(-0.55, -0.1, 1.3, 0.75); ink(0.75); g.lineWidth = 0.09; poly([[-0.62, -0.38], [0.62, -0.38], [0.62, 0.32], [-0.62, 0.32]], R() < 0.28 ? '#fffbe9' : '#d9dccb'); }); }
    g.strokeStyle = 'rgba(255,248,214,.3)'; g.lineWidth = 0.16; for (let a = -0.3; a < 2.4; a += 0.21) poly([[tx + Math.cos(a) * 17 * 1.12, ty + Math.sin(a) * 17], [tx, ty - 7.4]]);
    ink(0.9); g.lineWidth = 0.16; poly([[tx - 1, ty + 0.6], [tx - 0.45, ty - 6.6], [tx + 0.45, ty - 6.6], [tx + 1, ty + 0.6]], '#8c7f6a'); g.fillStyle = 'rgba(40,22,10,.45)'; g.beginPath(); g.moveTo(tx + 0.1, ty + 0.6); g.lineTo(tx + 0.05, ty - 6.6); g.lineTo(tx + 0.45, ty - 6.6); g.lineTo(tx + 1, ty + 0.6); g.fill(); poly([[tx - 0.9, ty - 6.6], [tx - 0.9, ty - 8.4], [tx + 0.9, ty - 8.4], [tx + 0.9, ty - 6.6]], '#fffdf0'); g.fillStyle = glow; g.fillRect(tx - 14, ty - 21, 28, 28);
    // the light goes west in a pipe, as far as the glue
    g.strokeStyle = 'rgba(40,24,12,.75)'; g.lineWidth = 0.7; const pipe = [[tx - 1, ty - 0.4], [173, 15.4], [165, 14.6], [158, 16], [152.6, 15.6]]; poly(pipe); g.strokeStyle = '#a89878'; g.lineWidth = 0.4; poly(pipe); ink(0.7); g.lineWidth = 0.14; for (let k = 0; k < 9; k++) { const x = 154 + k * 2.6, y = 15.2 + Math.sin(k) * 0.3; poly([[x, y], [x, y + 1.3]]); } }

  // Gantry: pads, what stands on them, and the foot of the cable (the cable itself leaves the paper: WorldMap draws it)
  { const pad = (x, y, s, burnt) => { ink(0.6); g.lineWidth = 0.14; oval(x, y, s, s * 0.5, burnt ? '#4a3c2e' : '#b3a78e'); oval(x, y, s * 0.68, s * 0.34, burnt ? '#2c2118' : null); if (burnt) for (let k = 0; k < 9; k++) { const a = k * 0.7; poly([[x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.35], [x + Math.cos(a) * s * (1.2 + R() * 0.5), y + Math.sin(a) * s * (0.6 + R() * 0.25)]]); } };
    pad(173.5, 57, 3); lattice(171.4, 57, 7.4); rocket(173.6, 57.2, 7.8); pad(187.6, 48.6, 2.6); lattice(185.8, 48.6, 6); pad(174.6, 66.4, 2.9, 1); rocket(166.5, 63.6, 6.4, 1.42);
    const [cx, cy] = CABLE; ink(0.85); g.lineWidth = 0.16; oval(cx, cy + 0.8, 4.4, 1.9, '#8f8470'); oval(cx, cy + 0.3, 2.9, 1.2, '#b8ac92'); for (const k of [-1, 1]) { lattice(cx + k * 2.4, cy + 0.6, 7.2, 0.55); ink(0.8); g.lineWidth = 0.14; poly([[cx + k * 2.4, cy - 6.6], [cx, cy - 9.6]]); } poly([[cx - 0.8, cy + 0.5], [cx - 0.45, cy - 9.4], [cx + 0.45, cy - 9.4], [cx + 0.8, cy + 0.5]], '#5c5244'); }

  // a wheel that used to turn in the sky, and came down in one piece
  turned(171, 88, -0.32, () => { ink(0.85); for (const [r, col] of [[6.6, '#8a7d6a'], [5.3, null]]) { g.lineWidth = 0.17; g.beginPath(); g.ellipse(0, 0, r, r * 0.62, 0, Math.PI * 0.94, Math.PI * 2.1); if (col) { g.ellipse(0, 0, 5.3, 5.3 * 0.62, 0, Math.PI * 2.1, Math.PI * 0.94, true); g.closePath(); g.fillStyle = col; g.fill(); } g.stroke(); }
    g.lineWidth = 0.3; for (const a of [3.5, 4.3, 5.1, 5.9]) poly([[Math.cos(a) * 5.3, Math.sin(a) * 3.3], [0, -0.1]]); oval(0, 0, 1.2, 0.8, '#a5967c'); g.lineWidth = 0.1; for (let a = 3.05; a < 6.5; a += 0.17) poly([[Math.cos(a) * 5.4, Math.sin(a) * 3.35], [Math.cos(a) * 6.5, Math.sin(a) * 4.03]]); });
  for (const [x, y, s] of [[166, 91.6, 2.6], [174, 91.2, 3.2], [178, 88.6, 1.8]]) dune(x, y, s);

  // Tomorrow: every house the same, every lawn the same, drawn with a ruler and never by this hand
  { const [x0, y0, x1, y1] = LAWN, busy = (x, y) => box.some(([a, b, l]) => (Math.abs(x - a) < l + 0.4 && y > b - 7.8 && y < b - 1.4) || Math.hypot(x - a, y - b) < 3) || roads.some((p) => Math.hypot(p[0] - x, p[1] - y) < 2);
    g.strokeStyle = 'rgba(232,226,204,.9)'; g.lineWidth = 0.55; for (let x = x0; x <= x1 + 0.1; x += 4.333) poly([[x, y0], [x, y1]]); for (let y = y0; y <= y1 + 0.1; y += 4) poly([[x0, y], [x1, y]]); g.lineWidth = 0.1; g.strokeStyle = 'rgba(40,44,30,.6)'; poly([[x0 - 0.6, y0 - 0.6], [x1 + 0.6, y0 - 0.6], [x1 + 0.6, y1 + 0.6], [x0 - 0.6, y1 + 0.6]], null, true);
    for (let y = y0 + 2; y < y1; y += 4) for (let x = x0 + 1.25; x < x1; x += 2.1665) { if (busy(x, y)) continue; g.lineWidth = 0.09; g.strokeStyle = 'rgba(34,30,24,.85)'; g.fillStyle = 'rgba(30,40,20,.35)'; g.fillRect(x - 0.45, y + 0.42, 1.3, 0.24); poly([[x - 0.62, y + 0.55], [x - 0.62, y - 0.2], [x, y - 0.8], [x + 0.62, y - 0.2], [x + 0.62, y + 0.55]], '#eae6d8'); poly([[x - 0.72, y - 0.14], [x, y - 0.86], [x + 0.72, y - 0.14]], '#b0654a'); g.fillStyle = '#7ff0d0'; g.fillRect(x - 0.16, y + 0.02, 0.32, 0.5); } }

  ship(161, 124.4, 4.6, 0.16); ship(146.6, 128.6, 3.2, -0.2, '#4f5a5a'); ship(153.9, 121, 3, 1.62, '#8a5a34');
  { ink(0.85); g.lineWidth = 0.16; ship(40, 126, 4.2, -0.1, '#4c4038'); g.strokeStyle = 'rgba(200,206,190,.5)'; g.lineWidth = 0.2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(34 + k * 0.6, 127.4 + k * 0.7); g.quadraticCurveTo(40, 126.6 + k, 46.6 - k * 0.8, 127.2 + k * 0.8); g.stroke(); } } // one that still floats, more or less
  // the roads to the island cross open water on whatever was sunk there
  for (const id of ['isla', 'mangrove', 'seacliffs', 'skin']) { const p = ROUTES[id].pts, run = p.filter((q) => (film(q[0], q[1]) > 0 ? sea3(q[0], q[1]) : wet(q[0], q[1], inside(q[0], q[1]))) > -0.2); for (const [k, q] of run.entries()) { const i = p.indexOf(q), b = p[Math.min(p.length - 1, i + 1)], a = p[Math.max(0, i - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; g.lineWidth = 1.5; g.strokeStyle = 'rgba(176,150,108,.55)'; poly([a, b]); if (k % 2) { ink(0.75); g.lineWidth = 0.24; poly([[q[0] + n[0] * 1.15, q[1] + n[1] * 1.15], [q[0] - n[0] * 1.15, q[1] - n[1] * 1.15]]); } } }

  // ---- the film. Everything on it is squares: land, water, and a part that is still to come
  { const CELL = 0.92, DONE = 158, spine = ROUTES.spine.pts, pulse = ROUTES.pulse.pts, dist = (P, x, y) => { let m = 99; for (const p of P) m = Math.min(m, Math.hypot(p[0] - x, p[1] - y)); return m; };
    const hgt = (x, y) => fbm(x / 8 + 70, y / 8 + 5) * 0.8 + 0.9 * Math.exp(-(((dist(spine, x, y - 1.6)) / 3.4) ** 2)) + 0.5 * near(x, y, 'monomer', 11) * fbm(x / 2.6, y / 2.6 + 9);
    const [mx, my] = at('marrow'), [bx, by] = at('bitomer');
    g.save(); g.beginPath(); for (const [x, y] of [[5, 133.3], [205, 135.5], [205, 175], [5, 174.2]]) g.lineTo(x, y); g.clip(); g.globalAlpha = 0.86; g.drawImage(low, 0, 0, MW, MH); g.restore(); // what was drawn on the sheet below is only just to be seen
    for (let j = 0; j < 46; j++) for (let i = 0; i < 226; i++) { const x = 1 + i * CELL, y = 133.6 + j * CELL; if (film(x, y) < 0.9) continue;
      const late = x - DONE - (fbm(3, y / 2.5) - 0.5) * 7; if (late > 0 && (late > 7 || R() < 0.35 + late * 0.12)) continue; // not printed yet
      if (dist(ROADS_3, x, y) < 0.8) continue; const W3 = sea3(x, y), a = hgt(x, y), lit = sat(0.56 + (hgt(x + 0.8, y) - a) * 5.2 + (hgt(x, y + 0.8) - a) * 5.8); let k, col;
      if (W3 > 0) { k = 0.62 + 0.3 * sat(W3 / 9) + ((j & 1) ? 0.08 : -0.1); col = [54, 74, 76]; } else { k = 0.05 + (1 - lit) * 0.95; col = [mix(96, 116, near(x, y, 'marrow', 17)), mix(90, 62, near(x, y, 'marrow', 17)), mix(70, 50, near(x, y, 'marrow', 17))]; if (W3 > -0.9) k = 0.96; const o3 = near(x, y, 'monomer', 14); col = [mix(col[0], 142, o3 * 0.6), mix(col[1], 104, o3 * 0.6), mix(col[2], 56, o3 * 0.6)]; }
      const s = CELL * Math.sqrt(sat(k)) * 0.93; if (s < 0.2) continue; g.fillStyle = `rgba(${col.map(Math.round)},${W3 > 0 ? 0.8 : 0.66})`; g.beginPath(); g.roundRect(x - s / 2, y - s / 2, s, s, s * 0.22); g.fill(); }
    const bit = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x - s / 2, y - s / 2, s, s, s * 0.24); g.fill(); };
    // the works at Monomer: silos, and what comes out of the chimney
    for (const [x, y, s] of [[67.6, 144.6, 5.2], [70.4, 145.2, 6.4], [73.3, 145.8, 5.6]]) { ink(0.85); g.lineWidth = 0.14; const q = s * 0.21; poly([[x - q, y], [x - q, y - s * 0.72], [x - q * 0.5, y - s * 0.94], [x + q * 0.5, y - s * 0.94], [x + q, y - s * 0.72], [x + q, y]], '#c8b795'); g.fillStyle = 'rgba(40,26,14,.4)'; g.fillRect(x + q * 0.2, y - s * 0.72, q * 0.8, s * 0.72); g.lineWidth = 0.08; for (let v = 0.16; v < 0.72; v += 0.14) poly([[x - q, y - s * v], [x + q, y - s * v]]); }
    { const x = 90.6, y = 143.4; ink(0.85); g.lineWidth = 0.14; poly([[x - 0.9, y], [x - 0.55, y - 8.4], [x + 0.55, y - 8.4], [x + 0.9, y]], '#a08a68'); g.fillStyle = '#8a3a24'; g.fillRect(x - 0.6, y - 7.6, 1.2, 0.8); for (let k = 0; k < 90; k++) { const a = R() * 6.283, r = Math.sqrt(R()) * 7.5; bit(x + 1 + Math.cos(a) * r * 1.3, y - 6.6 + Math.sin(a) * r * 0.8 + r * 0.25, 0.16 + R() * 0.16, 'rgba(244,238,220,.95)'); } }
    // whatever lies along the second road, from the tail to the ribs
    { const n = spine.length, at2 = (u) => { const f = u * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i, p = spine[i], q = spine[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { x: mix(p[0], q[0], t), y: mix(p[1], q[1], t), t: Math.atan2(q[1] - p[1], q[0] - p[0]), l }; };
      for (let k = 0; k < 17; k++) { const u = 0.17 + k * 0.038, p = at2(u), s = 0.62 + k * 0.075; turned(p.x, p.y - 2.5 - s, p.t, () => { ink(0.85); g.lineWidth = 0.11; poly([[-s * 0.5, s * 0.5], [-s * 0.62, -s * 0.1], [-s * 0.16, -s * 0.34], [0, -s * 1.5], [s * 0.2, -s * 0.34], [s * 0.6, -s * 0.1], [s * 0.5, s * 0.5]], '#d2c5a4'); g.fillStyle = 'rgba(48,24,14,.45)'; g.fillRect(s * 0.1, -s * 0.2, s * 0.4, s * 0.62); }); } }
    for (const k of [-1, 1]) for (let q = 0; q < 6; q++) { const x = mx + k * (4.6 + q * 0.35) + (q - 2.5) * 0.2, y = my + 3.4 - q * 0.2, hh = 9.6 - Math.abs(q - 2.2) * 0.9, off = q * 1.9 - 1; g.lineCap = 'round'; for (const [lw, col] of [[0.86, 'rgba(36,20,9,.85)'], [0.6, '#d6c9a8']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x + k * off * 0.9, y + off * 0.15); g.bezierCurveTo(x + k * (off * 0.9 + 3.4), y - hh * 0.35, x + k * (off * 0.9 + 1.6), y - hh, x + k * (off * 0.9 - 2.6), y - hh * 1.02); g.stroke(); } }
    // the third road is lit
    pulse.forEach((p, i) => { if (i % 2 || i < 4 || i > pulse.length - 5) return; const a = pulse[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, nx = -(p[1] - a[1]) / l, ny = (p[0] - a[0]) / l; for (const s of [-1.35, 1.35]) bit(p[0] + nx * s, p[1] + ny * s, i % 6 ? 0.42 : 0.62, i % 6 ? 'rgba(38,46,46,.9)' : '#d98f3c'); });
    // head office
    { const x = bx - 13.6, y = by + 5.4; ink(0.9); g.lineWidth = 0.15; poly([[x - 1.9, y], [x - 1.9, y - 9], [x + 1.9, y - 9], [x + 1.9, y]], '#5a5f5c'); g.fillStyle = 'rgba(16,14,12,.42)'; g.fillRect(x + 0.7, y - 9, 1.2, 9); for (let v = 0; v < 8; v++) for (let u = 0; u < 4; u++) bit(x - 1.3 + u * 0.86, y - 0.9 - v * 1.02, 0.5, (u * 7 + v * 5) % 9 < 2 ? '#f2c268' : 'rgba(18,20,20,.8)');
      ink(0.95); g.lineWidth = 0.1; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { bit(x + u * 0.98, y - 11.4 + v * 0.98, 1.5, '#241d16'); } bit(x, y - 11.4, 1.72, 'rgba(188,184,164,1)'); bit(x, y - 11.4, 1.42, '#241d16'); }
    // somebody out there puts a hand up
    turned(33, 158, 0.08, () => { ink(0.85); g.lineWidth = 0.14; const f = [[-1.5, -4.4, -0.16], [-0.6, -5.3, -0.05], [0.35, -5.2, 0.05], [1.25, -4.4, 0.17]]; poly([[-1.5, 1.4], [-1.9, -1.6], [1.6, -1.6], [1.3, 1.4]], '#cdbf9e'); for (const [x, y, t] of f) turned(x, -1.4, t, () => { for (const [v0, v1] of [[0, 0.42], [0.44, 0.74], [0.76, 1]]) poly([[-0.38, (y + 1.4) * v0], [-0.34, (y + 1.4) * v1], [0.34, (y + 1.4) * v1], [0.38, (y + 1.4) * v0]], '#d8cbab'); }); turned(-1.9, -0.6, -0.9, () => poly([[-0.36, 0], [-0.3, -2.5], [0.3, -2.5], [0.36, 0]], '#cdbf9e'));
      g.strokeStyle = 'rgba(206,214,200,.65)'; g.lineWidth = 0.2; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(0, 1.5, 2.6 + k * 1.2, 0.5 + k * 0.32, 0, 0, 7); g.stroke(); } });
    // how far the printer has got
    { const x = 170.5, y = 152; g.strokeStyle = 'rgba(40,34,26,.8)'; g.lineWidth = 0.22; g.beginPath(); g.roundRect(x, y, 26, 2.6, 0.6); g.stroke(); for (let k = 0; k < 15; k++) if (k < 9) bit(x + 1.35 + k * 1.67, y + 1.3, 1.36, k === 8 ? '#b8652c' : 'rgba(44,40,32,.85)');
      for (const [a, b] of [[164, 139.4], [201.4, 139.4], [201.4, 170.6], [9, 170.6]]) { g.lineWidth = 0.1; g.strokeStyle = 'rgba(36,30,22,.7)'; g.beginPath(); g.arc(a, b, 0.9, 0, 7); g.moveTo(a - 1.6, b); g.lineTo(a + 1.6, b); g.moveTo(a, b - 1.6); g.lineTo(a, b + 1.6); g.stroke(); } ['#2c3a3a', '#8a3a24', '#b98a3c', '#1c1814'].forEach((c2, k) => bit(192.4 + k * 1.7, 170.6, 1.3, c2)); }
    // air that got under it, and the hand that smoothed it down
    for (const [x, y, r] of [[44, 138.6, 1.1], [112, 137.4, 0.8], [147, 160, 1.4], [60, 168, 0.9], [184, 164.6, 1.2], [104.6, 150, 0.7]]) { g.strokeStyle = 'rgba(255,255,245,.4)'; g.lineWidth = 0.16; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0.4, 2.6, 5.2); g.stroke(); g.strokeStyle = 'rgba(30,22,12,.3)'; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0.4, -0.4, 2.1); g.stroke(); }
    write('NO WAY THROUGH', 172.6, 149.6, 1.9, { col: 'rgba(40,34,26,.85)' }); write('PRINTED LAST WEEK', 165.2, 161.6, 1.4, { turn: -0.03, col: 'rgba(120,34,14,.9)' }); write('PEOPLE SEEN HERE', 24, 163.8, 1.5, { turn: -0.03, col: 'rgba(232,226,204,.8)' }); write('PLASTIC, NOT SNOW', 100.4, 138.8, 1.5, { turn: 0.04 }); write('KEEP QUIET HERE', 134, 160.4, 1.5, { turn: -0.04, col: 'rgba(120,34,14,.9)' });
  }

  // ---- what happened to the paper
  const crease = (x, y, l, up) => { const k = up ? g.createLinearGradient(x - 1.3, 0, x + 1.3, 0) : g.createLinearGradient(0, y - 1.4, 0, y + 1.4); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(0.48, 'rgba(20,10,4,.3)'); k.addColorStop(0.54, 'rgba(255,240,205,.24)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; if (up) g.fillRect(x - 1.3, y, 2.6, l); else g.fillRect(x, y - 1.4, l, 2.8); };
  for (const x of [37.5, 75, 112.5]) crease(x, 0, 98, 1); crease(0, 50, 149, 0); crease(181.5, 0, 134, 1); crease(60, 99, 35, 1); crease(121, 99, 35, 1); crease(0, 120.5, MW, 0); crease(151, 46, 60, 0);
  g.strokeStyle = 'rgba(66,34,12,.16)'; for (const [x, y, r, l, a, b] of [[112, 90, 7.2, 0.5, 0.3, 5.9], [112, 90, 7.5, 0.18, 0.3, 5.9], [187, 95, 6.4, 0.45, 2.2, 7.6], [187, 95, 6.7, 0.16, 2.2, 7.6]]) { g.lineWidth = l; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }
  { const [x, y] = [15, 124], k = g.createRadialGradient(x, y, 1, x, y, 9); k.addColorStop(0, 'rgba(44,24,10,.1)'); k.addColorStop(0.75, 'rgba(52,28,12,.5)'); k.addColorStop(1, 'rgba(52,28,12,0)'); g.strokeStyle = k; g.lineWidth = 0.17; for (let a = 0; a < 6.283; a += 0.045) { const r = 7.4 + R() * 1.1; poly([[x + Math.cos(a) * (1.3 + R() * 0.8), y + Math.sin(a) * (1.3 + R() * 0.8)], [x + Math.cos(a + 0.03) * r, y + Math.sin(a + 0.03) * r]]); } } // somebody left a cap on it overnight
  for (const [x, y, r, a] of [[130, 134, 5, 0.12], [166, 76, 3.4, 0.16], [205, 121, 4, 0.14]]) { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(30,16,6,${a * 2})`); k.addColorStop(0.7, `rgba(40,20,8,${a})`); k.addColorStop(1, 'rgba(40,20,8,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // tape, gone yellow
  for (const [x, y, t] of [[150, 9, 0.06], [149.6, 47, -0.1], [150.6, 88, 0.05], [118, 99, 1.53], [62, 98.6, 1.66], [17, 98.4, 1.6], [22, 134, 1.6], [141, 135, 1.52], [193, 135.6, 1.6]]) turned(x, y, t, () => { const q = [[-5.4, -1.7]]; for (let k = 0; k <= 6; k++) q.push([-5.4 + (k % 2) * 0.45, -1.7 + k * 0.567]); for (let k = 6; k >= 0; k--) q.push([5.4 - (k % 2) * 0.45, -1.7 + k * 0.567]); g.fillStyle = 'rgba(222,190,120,.42)'; g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.strokeStyle = 'rgba(90,60,24,.35)'; g.lineWidth = 0.12; g.stroke(); const k = g.createLinearGradient(-5, 0, 5, 0); k.addColorStop(0, 'rgba(255,240,200,.25)'); k.addColorStop(0.5, 'rgba(90,54,20,.22)'); k.addColorStop(1, 'rgba(255,240,200,.2)'); g.fillStyle = k; g.fill(); });
  turned(13, 89.5, 0, () => { ink(0.75); g.lineWidth = 0.16; g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); const L = k % 2 ? 4.2 : 6.2; poly([[0, -L], [0.8, -0.9], [0, 0]], 'rgba(40,22,10,.85)'); poly([[0, -L], [-0.8, -0.9], [0, 0]], 'rgba(214,184,134,.85)'); } });

  // ---- and what somebody wrote on it
  write('NEW LAND. NOT CHECKED', 154, 5.4, 1.6, { turn: 0.015 }); write('STRONG LIGHT', 185.4, 6, 1.7, { turn: -0.04, col: 'rgba(120,34,14,.85)' });
  write('NO WATER HERE', 108.6, 131.6, 1.4, { turn: -0.02 }); write('GROUND HUMS', 79, 107.6, 1.9, { turn: -0.12 }); write('NOBODY LIVES HERE', 181.4, 132.6, 1.8, { turn: -0.03 }); write('ROCKET STAGE', 164.5, 96.6, 1.4, { turn: -0.06 });
  write('SEA', 26, 113.4, 2.2, { turn: -0.04, col: 'rgba(222,212,184,.6)' }); write('PAD 6', 168.6, 71.6, 1.6, { col: 'rgba(120,34,14,.85)' });
  sheet = c.toDataURL('image/webp', 0.9); return sheet;
}
