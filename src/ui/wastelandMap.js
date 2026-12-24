import * as THREE from 'three';
import { SETTLEMENTS, ROADS } from '../game/rpg.js';
import { TRACKS } from '../game/tracks.js';
import { rng, fbm, mix, ss, sat, canvas, pixels } from './grunge.js';

// ---------------------------------------------------------------------------
// The Ash Belt, drawn by hand on a sheet that has been folded, wetted and
// burnt: shaded relief, coast, and ink for what grows or stands there.
// Map units are 150 x 100; settlements are stored in percent.
// ---------------------------------------------------------------------------
export const MW = 150, MH = 100;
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
export const routePath = (id, reversed) => { const p = ROUTES[id].pts; return (reversed ? [...p].reverse() : p).map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(2)},${q[1].toFixed(2)}`).join(''); };

// > 0 is water
function water(x, y) {
  const n = fbm(x / 7 + 3, y / 7 + 9) - 0.5, west = 4.5 + n * 11 - x + ss(60, 80, y) * 3;
  const isle = Math.hypot(x - 39, (y - 88) * 1.25) - 12 - n * 13, south = Math.min(y - 77 - n * 14 - ss(58, 92, x) * 40, isle);
  const lagoon = 6.5 + n * 9 - Math.hypot((x - 146) * 0.8, y - 80);
  return Math.max(west, south, lagoon);
}
const near = (x, y, id, r) => { const p = at(id); return sat(1 - Math.hypot(x - p[0], y - p[1]) / r); };

let sheet = null;
export function mapSheet() {
  if (sheet) return sheet;
  const w = 750, h = 500, S = w / MW, H = new Float32Array(w * h), W = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / S, y = j / S, q = j * w + i, ridge = 1 - Math.abs(fbm(x / 11 + 20, y / 11) - 0.5) * 3.4;
    W[q] = water(x, y);
    H[q] = (fbm(x / 9, y / 9 + 30) * 0.5 + ridge * ridge * (0.32 + near(x, y, 'gorge', 34) * 0.9 + near(x, y, 'highcliff', 30) * 0.4 + near(x, y, 'oracle', 17) * 1.5)) * ss(1, -9, W[q]);
  }
  const [low] = pixels(w, h, (i, j, o) => {
    const x = i / S, y = j / S, q = j * w + i, a = H[q], r = H[j * w + Math.min(w - 1, i + 1)], d = H[Math.min(h - 1, j + 1) * w + i], lit = sat(0.5 + (r - a) * 5.5 + (d - a) * 6.5);
    const grain = fbm(i / 6, j / 6), blot = fbm(i / 70 + 4, j / 70 + 8), sea = ss(-0.25, 0.25, W[q]);
    const red = near(x, y, 'gorge', 36), green = Math.max(near(x, y, 'pinehollow', 30), near(x, y, 'verde', 15) * 1.4, near(x, y, 'kampong', 22) * 0.7), pale = near(x, y, 'brine', 24), ash = near(x, y, 'neon', 26);
    let R = 186, Gc = 152, B = 104;
    R = mix(R, 176, red); Gc = mix(Gc, 104, red); B = mix(B, 66, red); R = mix(R, 122, green * 0.8); Gc = mix(Gc, 118, green * 0.8); B = mix(B, 70, green * 0.8);
    R = mix(R, 212, pale * 0.7); Gc = mix(Gc, 194, pale * 0.7); B = mix(B, 158, pale * 0.7); R = mix(R, 138, ash * 0.7); Gc = mix(Gc, 120, ash * 0.7); B = mix(B, 100, ash * 0.7);
    const chalk = near(x, y, 'lastlight', 15) * 0.7, snow = ss(0.25, 0.8, near(x, y, 'oracle', 15)) * 0.8; R = mix(R, 196, chalk); Gc = mix(Gc, 186, chalk); B = mix(B, 150, chalk); R = mix(R, 214, snow); Gc = mix(Gc, 208, snow); B = mix(B, 196, snow);
    const line = Math.abs(((a * 11) % 1) - 0.5) < 0.045 ? 0.86 : 1, k = (0.5 + lit * 0.95) * line;
    const wave = 0.92 + 0.1 * Math.sin(W[q] * 4.2 + grain * 2) * ss(9, 0, W[q]);
    R = mix(R * k, 84 * wave, sea); Gc = mix(Gc * k, 94 * wave, sea); B = mix(B * k, 84 * wave, sea);
    const shore = Math.abs(W[q]) < 0.28 ? 0.45 : 1, e = Math.min(i, j, w - 1 - i, h - 1 - j) / S, burn = ss(0.4, 9, e + (blot - 0.5) * 9 + (grain - 0.5) * 3), f = (0.94 + grain * 0.42) * mix(0.8, 1.12, ss(0.36, 0.6, blot)) * shore * mix(0.3, 1, burn);
    o[0] = Math.min(255, R * f); o[1] = Math.min(255, Gc * f * mix(0.84, 1, burn)); o[2] = Math.min(255, B * f * mix(0.66, 1, burn)); o[3] = 255 * ss(0.15, 0.5, e + (grain - 0.5) * 2.1);
  });
  const Z = 2.4, [c, g] = canvas(w * Z, h * Z), U = S * Z; g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, w * Z, h * Z);
  g.globalCompositeOperation = 'source-atop'; g.scale(U, U); g.lineCap = g.lineJoin = 'round';
  const R = rng(77), ink = (a = 0.8) => { g.strokeStyle = `rgba(36,20,9,${a})`; }, roads = Object.values(ROUTES).flatMap((r) => r.pts);
  const poly = (p, fill) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); } g.stroke(); };
  const tree = (x, y, s) => { ink(0.75); g.lineWidth = 0.13; for (let k = 0; k < 3; k++) { const t = y - s * (1.9 - k * 0.55), q = s * (0.34 + k * 0.2); poly([[x, t - s * 0.35], [x + q, t + s * 0.45], [x - q, t + s * 0.45]], k % 2 ? '#4c5230' : '#565b36'); } poly([[x, y - s * 0.35], [x, y]]); };
  const palm = (x, y, s) => { ink(0.8); g.lineWidth = 0.16; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.3, y - s * 0.8, x + s * 0.12, y - s * 1.7); g.stroke(); g.strokeStyle = 'rgba(58,66,32,.95)'; g.lineWidth = 0.22; for (let k = 0; k < 6; k++) { const t = -0.2 - k * 0.55; g.beginPath(); g.moveTo(x + s * 0.12, y - s * 1.7); g.quadraticCurveTo(x + Math.cos(t) * s * 0.7, y - s * 1.9 + Math.sin(t) * s * 0.4, x + Math.cos(t) * s, y - s * 1.45 + Math.sin(t) * s * 0.3); g.stroke(); } };
  const mesa = (x, y, s) => { ink(0.8); g.lineWidth = 0.14; const t = s * (0.5 + R() * 0.25), hh = s * (1 + R() * 0.7); poly([[x - s, y], [x - t, y - hh], [x + t, y - hh * 0.94], [x + s * 1.05, y]], '#a25a35'); poly([[x + t * 0.2, y - hh * 0.96], [x + t, y - hh * 0.94], [x + s * 1.05, y], [x + s * 0.3, y]], '#74391f'); ink(0.4); for (let k = 0; k < 4; k++) { const u = -t + R() * t; poly([[x + u, y - hh * 0.9], [x + u * 1.25, y - hh * 0.25]]); } };
  const tower = (x, y, s) => { ink(0.85); g.lineWidth = 0.12; const q = s * (0.28 + R() * 0.2), hh = s * (1.3 + R() * 2.3), br = R() * 0.5; poly([[x - q, y], [x - q, y - hh], [x - q * 0.2, y - hh + br], [x + q * 0.3, y - hh * 0.93], [x + q, y - hh + br * 1.6], [x + q, y]], '#6d5c49'); g.fillStyle = 'rgba(30,18,10,.55)'; g.fillRect(x + q * 0.25, y - hh * 0.9, q * 0.75, hh * 0.9); for (let v = 0.5; v < hh - 0.7; v += 0.42) if (R() > 0.35) { g.fillStyle = R() > 0.82 ? '#f2b23c' : 'rgba(24,14,8,.8)'; g.fillRect(x - q * 0.72, y - v - 0.2, q * 0.6, 0.18); } };
  const dune = (x, y, s) => { ink(0.38); g.lineWidth = 0.15; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.1, y - s * 0.7, x + s, y); g.moveTo(x - s * 0.1, y - s * 0.34); g.quadraticCurveTo(x + s * 0.2, y - s * 0.05, x + s * 0.1, y + s * 0.12); g.stroke(); };
  const pan = (x, y, s) => { ink(0.35); g.lineWidth = 0.12; poly([[x - s, y - s * 0.35], [x + s * 0.8, y - s * 0.5], [x + s, y + s * 0.25], [x - s * 0.9, y + s * 0.4]], 'rgba(238,228,204,.55)'); };
  const peak = (x, y, s) => { ink(0.85); g.lineWidth = 0.15; const hh = s * (1.5 + R() * 0.8), t = [x + s * 0.08, y - hh], j = (u, v) => [x + s * u, y - hh * v]; poly([j(-1, 0), j(-0.45, 0.55), t, j(0.5, 0.5), j(1.05, 0)], '#8b7f70'); poly([t, j(0.5, 0.5), j(1.05, 0), j(0.25, 0), j(0.12, 0.5)], '#574a3e'); poly([j(-0.36, 0.64), t, j(0.38, 0.62), j(0.2, 0.52), j(0.06, 0.66), j(-0.12, 0.5)], '#eee6d6'); };
  const reed = (x, y, s) => { g.strokeStyle = 'rgba(56,58,28,.8)'; g.lineWidth = 0.14; for (let k = -2; k <= 2; k++) poly([[x + k * 0.22, y], [x + k * 0.34, y - s * (0.9 - Math.abs(k) * 0.14)]]); };
  const spots = []; for (let j = 0; j < 40; j++) for (let i = 0; i < 60; i++) spots.push([(i + R()) * 2.5, (j + R()) * 2.5]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of spots) {
    if (water(x, y) > -0.9 || x > 147 || y < 4) continue;
    if (Object.keys(SETTLEMENTS).some((id) => { const p = at(id); return Math.hypot(x - p[0], y - p[1]) < 3.4 || (Math.abs(x - p[0]) < 9 && y < p[1] && y > p[1] - 7.5); }) || roads.some((p) => Math.abs(p[0] - x) < 1.5 && y - p[1] > -0.8 && y - p[1] < 2.6)) continue;
    const q = R(), jungle = near(x, y, 'verde', 15), kam = near(x, y, 'kampong', 19);
    const holy = near(x, y, 'oracle', 15), sea = near(x, y, 'lastlight', 11);
    if (holy > q * 0.7) peak(x, y, 1.5 + holy * 1.7); else if (sea > q * 1.3) (q < 0.3 ? tower : tree)(x, y, 0.9); else if (jungle > 0) { if (q < 0.75) (q < 0.4 ? palm : tree)(x, y, 1.5 + R() * 0.6); } else if (near(x, y, 'pinehollow', 25) > q * 0.9) tree(x, y, 1.25 + R() * 0.6);
    else if (near(x, y, 'gorge', 27) > q * 1.5) mesa(x, y, 1.3 + R() * 1.3); else if (near(x, y, 'neon', 15) > q * 0.85) tower(x, y, 1.1 + R() * 0.7); else if (near(x, y, 'brine', 14) > q * 1.2) pan(x, y, 1.1 + R() * 0.7);
    else if (kam > q) (R() > 0.55 ? palm : reed)(x, y, 1.3); else if (near(x, y, 'highcliff', 15) > q * 1.6) mesa(x, y, 1.2); else if (q > 0.86) dune(x, y, 1.4 + R() * 1.2); else if (q < 0.012) tree(x, y, 1);
  }
  // coffee, creases, a compass
  g.strokeStyle = 'rgba(66,34,12,.16)'; for (const [r, l] of [[7.2, 0.5], [7.5, 0.18]]) { g.lineWidth = l; g.beginPath(); g.arc(112, 90, r, 0.3, 5.9); g.stroke(); }
  for (const x of [37.5, 75, 112.5]) { const k = g.createLinearGradient(x - 1.3, 0, x + 1.3, 0); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(0.48, 'rgba(20,10,4,.3)'); k.addColorStop(0.54, 'rgba(255,240,205,.24)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - 1.3, 0, 2.6, 100); }
  { const k = g.createLinearGradient(0, 48.6, 0, 51.4); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(0.48, 'rgba(20,10,4,.3)'); k.addColorStop(0.54, 'rgba(255,240,205,.24)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 48.6, 150, 2.8); }
  g.save(); g.translate(74, 89); ink(0.75); g.lineWidth = 0.16; g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); const L = k % 2 ? 4.2 : 6.2; poly([[0, -L], [0.8, -0.9], [0, 0]], 'rgba(40,22,10,.85)'); poly([[0, -L], [-0.8, -0.9], [0, 0]], 'rgba(214,184,134,.85)'); } g.restore();
  sheet = c.toDataURL('image/webp', 0.9); return sheet;
}
