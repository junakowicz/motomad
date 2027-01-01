import * as THREE from 'three';
import { shared } from './materials.js';

// ---------------------------------------------------------------------------
// Paint on backs and bikes: ready stencils, freehand drawing, and the logo a
// team shares.
//
//   STENCILS, PAINTS, EMBLEMS   what there is to put on
//   loadPaint / savePaint       one small record on this device
//   paintArt                    a picture (logo, decals, drawing) onto a canvas
//   Atlas                       every picture of a race on ONE texture; the
//                               shader reads it (materials.js, `art`), so paint
//                               costs no draw call and no second material
//   wearArt                     gives a rider and machine their tiles
// ---------------------------------------------------------------------------

// paint that has been outside for a while. Index 0 is bare; the order is what a drawing stores
export const PAINTS = [null, '#d9d0b8', '#17130f', '#d9a441', '#a63a22', '#cf611c', '#5c6a3c', '#2f6f69', '#5f8aa0', '#2a3a52', '#6e3a56', '#c07f86', '#8c8a82', '#8fb79a', '#5e3d25', '#e2c84e'];
export const PAINT_NAMES = [null, 'BONE', 'SOOT', 'OCHRE', 'RUST', 'ORANGE', 'MOSS', 'TEAL', 'SKY', 'NIGHT', 'PLUM', 'ROSE', 'STEEL', 'MINT', 'LEATHER', 'YELLOW'];
export const SIZE = 256; // a drawing is this many cells each way

const h1 = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const canvas = (n, m = n) => { const c = document.createElement('canvas'); c.width = n; c.height = m; return c; };
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const poly = (p) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
const wheel = (n, r0, r1, a0 = 0, w = 0.5) => poly(Array.from({ length: n * 4 }, (_, i) => { const k = i % 4, a = a0 + ((Math.floor(i / 4) + [0, w * 0.22, w, w * 1.22][k]) / n) * 2 * Math.PI, r = k === 1 || k === 2 ? r1 : r0; return [Math.cos(a) * r, Math.sin(a) * r]; }));
const star = (n, r0, r1) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 2 * Math.PI - Math.PI / 2, r = i % 2 ? r1 : r0; return [Math.cos(a) * r, Math.sin(a) * r]; }));
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;

// a box from -100 to 100, y down. d: filled, even-odd; cut: bridges of the stencil, [path, width]; ink: strokes [path, width]
const S = (id, name, d, o = {}) => ({ id, name, d, ...o });
const CAP = 'M-88 8C-86 -52 -46 -84 0 -84C46 -84 86 -52 88 8C60 22 30 28 0 28C-30 28 -60 22 -88 8Z', STEM = 'M-24 37C-10 40 10 40 24 37L32 80C14 90 -14 90 -32 80Z', SPOTS = ring(-26, -38, 13) + ring(24, -52, 10) + ring(48, -14, 10) + ring(-58, -10, 8) + ring(6, -8, 9);
const JAW = (s) => `M-94 ${s * 58}L-94 ${s * 26}${[-78, -52, -26, 0, 26, 52, 78].map((x) => `L${x - 13} ${s * 26}L${x} ${s * -8}L${x + 13} ${s * 26}`).join('')}L94 ${s * 26}L94 ${s * 58}Q0 ${s * 76} -94 ${s * 58}Z`;
export const STENCILS = [
  S('cap', 'METTACAP', CAP + STEM + SPOTS),
  S('skull', 'OX SKULL', 'M-30 -34C-60 -32 -86 -50 -94 -88C-76 -66 -56 -58 -30 -60C-16 -68 16 -68 30 -60C56 -58 76 -66 94 -88C86 -50 60 -32 30 -34C34 -10 24 20 21 52C19 74 12 90 0 90C-12 90 -19 74 -21 52C-24 20 -34 -10 -30 -34ZM-27 -26C-14 -28 -7 -18 -8 -4C-18 -2 -27 -10 -27 -26ZM27 -26C14 -28 7 -18 8 -4C18 -2 27 -10 27 -26ZM-11 56L-4 74L-12 72ZM11 56L4 74L12 72Z', { cut: ['M0 -66L0 -44', 4] }),
  S('flame', 'FIRE', 'M-8 -92C30 -60 14 -34 40 -20C46 -34 42 -44 38 -54C74 -20 84 14 62 50C48 76 24 90 0 90C-34 90 -66 66 -66 26C-66 -4 -46 -20 -38 -48C-26 -38 -22 -26 -22 -14C-2 -34 2 -62 -8 -92ZM2 78C-22 78 -36 60 -32 40C-28 24 -10 18 -6 0C10 14 14 22 14 34C22 30 24 24 24 16C40 34 36 78 2 78Z', { cut: ['M0 70L0 96', 7] }),
  S('claw', 'CLAW', [-58, -14, 30, 72].map((x, i) => `M${x} ${-86 + i * 5}C${x + 24} -40 ${x + 26} 20 ${x - 6} ${88 - Math.abs(i - 1.5) * 14}C${x - 18} 30 ${x - 20} -30 ${x} ${-86 + i * 5}Z`).join('')),
  S('crow', 'CROW', 'M-98 -34C-60 -56 -30 -42 -12 -14C-6 -24 4 -28 16 -23L36 -14L14 -8C16 -4 15 0 13 5C36 -36 66 -50 98 -38C78 -28 72 -12 54 -2C60 0 48 14 35 14C36 24 20 30 10 27C8 46 14 64 24 82L2 68L-12 88C-15 62 -15 46 -17 29C-34 26 -42 18 -44 9C-62 4 -72 -16 -98 -34Z'),
  S('eye', 'EYE', 'M-97 0C-60 -56 60 -56 97 0C60 56 -60 56 -97 0ZM-74 0C-46 -36 46 -36 74 0C46 36 -46 36 -74 0Z' + ring(0, 0, 26) + ring(0, 0, 9), { cut: ['M0 -70L0 -26M0 26L0 70', 7] }),
  S('hand', 'HAND', 'M-34 -14L-40 -66Q-40 -78 -30 -78Q-21 -78 -20 -66L-15 -22L-12 -22L-10 -84Q-8 -95 2 -95Q12 -94 12 -84L11 -22L14 -22L24 -74Q28 -84 38 -81Q47 -78 45 -67L36 -12L40 -10L58 -40Q66 -48 74 -42Q81 -36 76 -26L52 26C44 62 28 90 0 90C-34 90 -44 62 -56 40L-86 8Q-92 -4 -82 -11Q-73 -16 -64 -7L-40 16Z' + ring(2, 34, 15)),
  S('gear', 'GEAR', wheel(9, 68, 92) + ring(0, 0, 34), { cut: ['M0 -40L0 -72M35 20L62 36M-35 20L-62 36', 8] }),
  S('nut', 'NUT', poly([0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * Math.PI) / 3) * 92, Math.sin((i * Math.PI) / 3) * 92])) + ring(0, 0, 44), { cut: ['M0 -30L0 -90M0 30L0 90', 8] }),
  S('spanner', 'SPANNER', 'M-88 -52A40 40 0 0 1 -52 -88L-62 -62L-44 -44L-62 -62Z', { d: null, ink: ['M-44 -44L46 46', 24], more: (g) => { for (const s of [1, -1]) { g.save(); g.rotate(-Math.PI / 4 + (s < 0 ? Math.PI : 0)); g.translate(0, 74); g.beginPath(); g.arc(0, 0, 34, 0.5 * Math.PI + 0.62, 2.5 * Math.PI - 0.62); g.arc(0, -2, 14, 2.5 * Math.PI - 0.9, 0.5 * Math.PI + 0.9, true); g.closePath(); g.fill(); g.restore(); } } }),
  S('star', 'STAR', star(5, 94, 38), { cut: [[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 2 * Math.PI - Math.PI / 2; return `M0 0L${Math.cos(a) * 90} ${Math.sin(a) * 90}`; }).join(''), 4] }),
  S('chevron', 'CHEVRONS', [-34, 16, 66].map((y) => `M-76 ${y}L0 ${y - 50}L76 ${y}L76 ${y + 26}L0 ${y - 24}L-76 ${y + 26}Z`).join('')),
  S('rings', 'TARGET', ring(0, 0, 92) + ring(0, 0, 70) + ring(0, 0, 48) + ring(0, 0, 24), { cut: ['M0 0L0 -96M0 0L83 48M0 0L-83 48', 8] }),
  S('wheel', 'WHEEL', ring(0, 0, 92) + ring(0, 0, 72) + ring(0, 0, 16), { ink: [[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 2 * Math.PI - Math.PI / 2; return `M${Math.cos(a) * 22} ${Math.sin(a) * 22}L${Math.cos(a) * 66} ${Math.sin(a) * 66}`; }).join(''), 9] }),
  S('drop', 'FUEL', 'M0 -92C24 -46 58 -14 58 28C58 64 32 90 0 90C-32 90 -58 64 -58 28C-58 -14 -24 -46 0 -92ZM-38 28C-38 50 -22 66 -2 70C-22 58 -28 44 -26 24Z'),
  S('teeth', 'TEETH', JAW(-1) + JAW(1)),
  S('wing', 'WING', 'M-92 -52C-40 -62 30 -48 94 -74C88 -50 74 -42 60 -36L78 -38C68 -14 50 -8 36 -5L54 -5C40 18 20 22 4 21L20 25C2 42 -22 42 -44 30C-74 14 -88 -18 -92 -52Z', { cut: ['M-70 -34C-30 -30 10 -30 56 -36M-62 -14C-30 -6 0 -4 34 -6M-48 6C-28 16 -14 20 4 21', 5] }),
  S('shell', 'SHELL', 'M-22 -90L22 -90L30 -70L-30 -70ZM-30 -62L30 -62L30 14C28 50 12 78 0 92C-12 78 -28 50 -30 14ZM-58 -88L-30 -52L-30 -28L-58 -50ZM58 -88L30 -52L30 -28L58 -50Z', { cut: ['M-34 14L34 14', 7] }),
  S('bones', 'FISH BONES', 'M96 -30C62 -40 44 -20 38 0C44 20 62 40 96 30C84 14 80 8 88 0C80 -8 84 -14 96 -30Z' + ring(66, -10, 7) + 'M-96 -36L-62 -4L-62 4L-96 36L-86 0Z', { ink: ['M-64 0L44 0M26 -34L20 0L26 34M2 -30L-4 0L2 30M-22 -24L-28 0L-22 24M-44 -17L-48 0L-44 17', 9] }),
  S('snake', 'SNAKE', 'M40 -64C52 -84 76 -90 92 -74C98 -62 84 -48 66 -46Z' + ring(76, -70, 5), { ink: ['M50 -58C10 -78 -50 -66 -44 -28C-38 8 54 -14 54 28C54 66 -36 62 -84 78', 21] }),
  S('pine', 'PINE', 'M0 -94L38 -40L18 -42L56 12L28 8L72 62L-72 62L-28 8L-56 12L-18 -42L-38 -40ZM-11 68L11 68L11 94L-11 94Z', { cut: ['M-40 -14L40 -14M-54 38L54 38', 5] }),
  S('heart', 'HEART', 'M0 84C-60 40 -92 8 -88 -34C-84 -76 -28 -86 0 -42C28 -86 84 -76 88 -34C92 8 60 40 0 84Z', { cut: ['M14 -36L-10 -8L14 14L-8 44M-14 -20L6 -18M-6 2L16 4M-10 26L10 30', 6] }),
  S('moon', 'MOON', 'M34 -90C-30 -92 -80 -46 -80 6C-80 58 -30 96 34 88C-6 72 -30 40 -30 0C-30 -40 -4 -74 34 -90Z' + star(5, 1, 0.4), { more: (g) => { g.save(); g.translate(42, -8); g.scale(0.26, 0.26); g.fill(new Path2D(star(5, 94, 38))); g.restore(); } }),
  S('wave', 'WAVES', [-52, 0, 52].map((y) => `M-96 ${y + 12}C-70 ${y - 36} -44 ${y - 30} -24 ${y}C-8 ${y + 22} 8 ${y + 18} 24 ${y - 6}C44 ${y - 36} 74 ${y - 28} 96 ${y + 4}L96 ${y + 24}C74 ${y - 4} 48 ${y - 8} 32 ${y + 16}C12 ${y + 44} -14 ${y + 42} -34 ${y + 16}C-50 ${y - 6} -72 ${y - 4} -96 ${y + 32}Z`).join('')),
  S('lantern', 'LANTERN', 'M-36 -46L36 -46L48 -30L-48 -30ZM-42 -22L42 -22L36 58L-36 58ZM-50 66L50 66L54 86L-54 86ZM0 -10C16 12 20 22 16 36C12 48 -12 48 -16 36C-20 22 -10 14 0 -10Z', { ink: ['M-26 -52C-30 -96 30 -96 26 -52', 9] }),
  S('tally', 'TALLY', '', { ink: ['M-64 -72L-58 74M-24 -76L-20 72M18 -72L16 76M56 -76L60 72M-92 48L92 -46', 13] }),
  S('tread', 'TYRE TRACK', Array.from({ length: 9 }, (_, i) => { const y = -94 + i * 21; return `M-34 ${y + 9}L-3 ${y}L-3 ${y + 11}L-34 ${y + 20}ZM34 ${y + 9}L3 ${y}L3 ${y + 11}L34 ${y + 20}Z`; }).join('')),
  S('hazard', 'HAZARD', [-4, -3, -2, -1, 0, 1, 2, 3].map((i) => { const x = i * 26, a = (v) => Math.max(-97, Math.min(97, v)); return `M${a(x - 14)} 26L${a(x + 12)} -26L${a(x + 25)} -26L${a(x - 1)} 26Z`; }).join('')),
  S('check', 'CHEQUERS', Array.from({ length: 24 }, (_, i) => (((i % 8) + Math.floor(i / 8)) % 2 ? '' : box(-96 + (i % 8) * 24, -36 + Math.floor(i / 8) * 24, 24, 24))).join('')),
  S('tape', 'TAPE', poly([...Array.from({ length: 9 }, (_, i) => [-96 + 5 * (i % 2), -17 + i * 4.25]), ...Array.from({ length: 9 }, (_, i) => [96 - 5 * (i % 2), 17 - i * 4.25])]), { soft: 0.88 }),
  S('disc', 'ROUND PLATE', ring(0, 0, 94), { solid: true }),
  S('plate', 'SQUARE PLATE', 'M-84 -66Q-84 -74 -76 -74L76 -74Q84 -74 84 -66L84 66Q84 74 76 74L-76 74Q-84 74 -84 66Z' + ring(-70, -60, 5) + ring(70, -60, 5) + ring(-70, 60, 5) + ring(70, 60, 5), { solid: true }),
];
// letters and numbers as strokes on a 4 by 6 grid; the closed ones get a bridge
const G = { A: '06 01 10 30 41 46|03 43', B: '06 00 30 41 42 33 03|33 44 45 36 06', C: '41 30 10 01 05 16 36 45', D: '06 00 30 41 45 36 06', E: '40 00 06 46|03 33', F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '40 45 36 16 05', K: '00 06|40 03 46', L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40', O: '20 30 41 45 36 16 05 01 10 20', P: '06 00 30 41 42 33 03', Q: '20 30 41 45 36 16 05 01 10 20|24 46', R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 23 36 40', X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46', 0: '20 30 41 45 36 16 05 01 10 20', 1: '11 20 26', 2: '01 10 30 41 42 06 46', 3: '01 10 30 41 42 33 13|33 44 45 36 16 05', 4: '36 30 04 44', 5: '40 00 03 33 44 45 36 06', 6: '41 30 10 01 05 16 36 45 44 33 03', 7: '00 40 16', 8: '20 30 41 42 33 13 02 01 10 20|13 04 05 16 36 45 44 33', 9: '05 16 36 45 41 30 10 01 02 13 43' };
for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') STENCILS.push(S(ch, ch, '', { ink: [G[ch].split('|').map((l) => 'M' + l.split(' ').map((p) => `${(p[0] - 2) * 27} ${(p[1] - 3) * 27}`).join('L')).join(''), 25], miter: true, cut: 'ABDOPQR04689'.includes(ch) ? ['M0 -100L0 100', 6] : null, glyph: true }));
const byId = new Map(STENCILS.map((s) => [s.id, s]));

// the shape of a stencil as an alpha mask, made once
const masks = new Map();
function mask(id) {
  if (masks.has(id)) return masks.get(id); const s = byId.get(id); if (!s) return null;
  const n = 256, c = canvas(n), g = c.getContext('2d'); g.translate(n / 2, n / 2); g.scale(n / 212, n / 212); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = s.miter ? 'miter' : 'round'; g.lineCap = s.miter ? 'butt' : 'round';
  if (s.d) g.fill(new Path2D(s.d), 'evenodd'); if (s.ink) { g.lineWidth = s.ink[1]; g.stroke(new Path2D(s.ink[0])); } s.more?.(g);
  g.globalCompositeOperation = 'destination-out'; if (s.cut) { g.lineCap = 'butt'; g.lineWidth = s.cut[1]; g.stroke(new Path2D(s.cut[0])); }
  masks.set(id, c); return c;
}
// years of gravel: what is missing from any paint out here
let chips = null;
function wearMask() {
  if (chips) return chips; const n = 256, c = (chips = canvas(n)), g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff';
  for (let i = 0; i < 330; i++) { const x = h1(i, 1) * n, y = h1(i, 2) * n, r = 0.35 + 2.1 * h1(i, 3) ** 5; g.globalAlpha = 0.45 + 0.5 * h1(i, 4); g.beginPath(); g.ellipse(x, y, r * (1 + h1(i, 5)), r, h1(i, 6) * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const x = h1(i, 11) * n, y = h1(i, 12) * n, a = 0.5 + h1(i, 13) * 0.7, l = 8 + 46 * h1(i, 14); g.globalAlpha = 0.25 + 0.4 * h1(i, 15); g.lineWidth = 0.4 + 0.9 * h1(i, 16); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c;
}
let pot = null; // one spare canvas to tint in
function tint(id, colour) { const m = mask(id); if (!m) return null; pot ||= canvas(256); const g = pot.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = PAINTS[colour] || PAINTS[1]; g.fillRect(0, 0, 256, 256); return pot; }
// a decal: [id, x, y, size, turn, colour, flip], x y from 0 to 1, size as a share of the picture, turn in degrees
export function stamp(g, px, [id, x, y, s, turn, colour, flip]) { const t = tint(id, colour); if (!t) return; g.save(); g.translate(x * px, y * px); g.rotate((turn * Math.PI) / 180); if (flip) g.scale(-1, 1); g.globalAlpha = byId.get(id).soft || 1; const w = s * px * (256 / 212); g.drawImage(t, -w / 2, -w / 2, w, w); g.restore(); }

// ---- the team's logo ---------------------------------------------------------------
const cap = (g, x, y, k, holes = true) => { g.save(); g.translate(x, y); g.scale(k, k); g.fill(new Path2D(CAP + STEM + (holes ? SPOTS : '')), 'evenodd'); g.restore(); };
const put = (g, id, x, y, k, turn = 0) => { const s = byId.get(id); g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; if (s.d) g.fill(new Path2D(s.d), 'evenodd'); if (s.ink) { g.lineWidth = s.ink[1]; g.stroke(new Path2D(s.ink[0])); } s.more?.(g); g.restore(); };
const gap = (g, w, fn) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = w; fn(); g.restore(); };
export const EMBLEMS = [
  { id: 'cap', name: 'THE CAP', draw: (g) => cap(g, 0, 0, 0.96) },
  { id: 'capspan', name: 'CAP AND SPANNER', draw: (g) => { g.save(); g.translate(0, -20); g.scale(0.94, 0.86); g.fill(new Path2D(CAP + SPOTS), 'evenodd'); g.restore(); g.fillRect(-13, 14, 26, 36); g.save(); g.translate(0, 64); g.beginPath(); g.arc(0, 0, 34, 0.5 * Math.PI + 0.6, 2.5 * Math.PI - 0.6); g.lineTo(9, 6); g.lineTo(-9, 6); g.closePath(); g.fill(); g.restore(); } },
  { id: 'wingcap', name: 'WINGED CAP', draw: (g) => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); g.beginPath(); g.moveTo(30, -34); g.bezierCurveTo(56, -40, 78, -52, 98, -74); g.bezierCurveTo(98, -46, 90, -34, 80, -26); g.lineTo(92, -28); g.bezierCurveTo(86, -8, 74, 2, 64, 6); g.lineTo(76, 7); g.bezierCurveTo(66, 24, 48, 30, 32, 28); g.closePath(); g.fill(); g.restore(); } gap(g, 13, () => { g.save(); g.translate(0, 4); g.scale(0.52, 0.72); g.stroke(new Path2D(CAP + STEM)); g.restore(); }); g.save(); g.translate(0, 4); g.scale(0.52, 0.72); g.fill(new Path2D(CAP + STEM + SPOTS), 'evenodd'); g.restore(); } },
  { id: 'root', name: 'ROOT WHEEL', draw: (g) => { put(g, 'wheel', 0, 0, 0.98); gap(g, 12, () => { g.save(); g.scale(0.42, 0.42); g.stroke(new Path2D(CAP + STEM)); g.fill(new Path2D(CAP + STEM)); g.restore(); }); cap(g, 0, 0, 0.42, false); } },
  { id: 'spore', name: 'OPEN HAND', draw: (g) => { put(g, 'hand', 0, 14, 0.86); for (const [x, y, r] of [[-58, -72, 9], [-6, -92, 7], [52, -84, 10], [84, -48, 7], [-86, -44, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } },
  { id: 'lamp', name: 'THE LAMP', draw: (g) => { put(g, 'lantern', 0, 0, 0.92); for (const a of [-0.35, 0, 0.35]) for (const s of [1, -1]) { g.save(); g.rotate(a * s); g.beginPath(); g.moveTo(s * 66, -4); g.lineTo(s * 96, -10); g.lineTo(s * 96, 10); g.closePath(); g.fill(); g.restore(); } } },
  { id: 'crow', name: 'THE CROW', draw: (g) => put(g, 'crow', 0, 0, 1) },
  { id: 'jaw', name: 'THE GRIN', draw: (g) => put(g, 'teeth', 0, 0, 1) },
];
export const GROUNDS = [['disc', 'ROUND'], ['shield', 'SHIELD'], ['nut', 'NUT'], ['patch', 'PATCH'], ['none', 'NO BACKGROUND']];
const GROUND = { disc: ring(0, 0, 97), shield: 'M-84 -88Q0 -104 84 -88L84 4C82 50 44 84 0 99C-44 84 -82 50 -84 4Z', nut: poly([0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * Math.PI) / 3 + Math.PI / 6) * 104, Math.sin((i * Math.PI) / 3 + Math.PI / 6) * 104])), patch: 'M-92 -90L-30 -94L40 -89L93 -92L90 -20L94 40L90 91L20 94L-50 90L-93 93L-90 30L-95 -30Z' };
export const LOGO0 = { emblem: 'cap', ground: 'disc', ink: 3, base: 2, own: null };
export function drawLogo(g, logo, cx, cy, R) {
  const L = { ...LOGO0, ...logo }, c = canvas(Math.max(32, Math.round(R * 2.2))), q = c.getContext('2d'), k = c.width / 220, on = GROUND[L.ground]; q.translate(c.width / 2, c.width / 2); q.scale(k, k); q.fillStyle = q.strokeStyle = PAINTS[L.ink];
  const small = on ? (L.ground === 'shield' ? 0.66 : 0.7) : 0.98, dy = L.ground === 'shield' ? -8 : 0;
  if (L.emblem === 'own') { const p = inkCanvas(L.own); if (p) { q.imageSmoothingQuality = 'high'; const w = on ? 160 : 200; q.drawImage(p, -w / 2, -w / 2, w, w); } } else { q.save(); q.translate(0, dy); q.scale(small, small); (EMBLEMS.find((e) => e.id === L.emblem) || EMBLEMS[0]).draw(q); q.restore(); }
  if (on) { // a rim in the emblem's colour, then the ground behind it all
    q.lineJoin = 'round'; q.save(); q.scale(0.93, 0.93); q.lineWidth = 8; q.stroke(new Path2D(on)); q.restore(); q.globalCompositeOperation = 'destination-over'; q.fillStyle = PAINTS[L.base]; q.fill(new Path2D(on)); }
  g.drawImage(c, cx - R * 1.1, cy - R * 1.1, R * 2.2, R * 2.2);
}

// ---- freehand -------------------------------------------------------------------------
// A drawing is SIZE x SIZE paint numbers. Stored as runs, four bits of colour and
// four of length, in base64. One that is still too big keeps half the cells.
const ROOM = 16000; // characters a drawing may take
const runs = (a) => { const out = []; for (let i = 0; i < a.length;) { let n = 1; while (i + n < a.length && a[i + n] === a[i] && n < 65551) n++; if (n < 16) out.push((a[i] << 4) | (n - 1)); else { const m = n - 16; out.push((a[i] << 4) | 15, m >> 8, m & 255); } i += n; } return out; };
export function packInk(a) {
  if (!a || !a.some((v) => v)) return null; let n = SIZE, b = a;
  for (;;) { const r = runs(b); let s = ''; for (let i = 0; i < r.length; i += 4096) s += String.fromCharCode(...r.slice(i, i + 4096)); const t = `${n}:${btoa(s)}`; if (t.length <= ROOM || n <= 64) return t; const h = n / 2, d = new Uint8Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) d[y * h + x] = b[(y * 2 + 1) * n + x * 2 + 1] || b[y * 2 * n + x * 2]; b = d; n = h; }
}
export function unpackInk(t) {
  const out = new Uint8Array(SIZE * SIZE); if (typeof t !== 'string') return out;
  try { const [head, body] = t.split(':'), n = +head, k = SIZE / n; if (![64, 128, 256].includes(n)) return out; const s = atob(body), a = new Uint8Array(n * n); let o = 0; for (let i = 0; i < s.length && o < a.length; i++) { const b = s.charCodeAt(i); let m = (b & 15) + 1; if (m === 16) m = 16 + (s.charCodeAt(++i) << 8) + s.charCodeAt(++i); a.fill(b >> 4, o, o + m); o += m; }
    if (k === 1) return a; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) out[y * SIZE + x] = a[Math.floor(y / k) * n + Math.floor(x / k)]; } catch { /* a torn drawing is no drawing */ }
  return out;
}
const RGB = PAINTS.map((h) => (h ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : null));
export function inkImage(a, c = canvas(SIZE)) { const g = c.getContext('2d'), im = g.createImageData(SIZE, SIZE), d = im.data; for (let i = 0; i < a.length; i++) { const p = RGB[a[i]]; if (p) { d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2]; d[i * 4 + 3] = 255; } } g.putImageData(im, 0, 0); return c; }
const inkCanvas = (t) => (t ? inkImage(t instanceof Uint8Array ? t : unpackInk(t)) : null);

// ---- one picture --------------------------------------------------------------------------
// art: { logo: 'big' | 'small' | null, items: [decal], ink }. ink may be packed or the live cells
export const MAX_ITEMS = 16;
export function paintArt(g, px, art, logo, { worn = true } = {}) {
  g.clearRect(0, 0, px, px); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (logo && art.logo) { if (art.logo === 'small') drawLogo(g, logo, px * 0.5, px * 0.17, px * 0.15); else drawLogo(g, logo, px * 0.5, px * 0.5, px * 0.47); }
  for (const it of art.items || []) stamp(g, px, it);
  const p = inkCanvas(art.ink); if (p) g.drawImage(p, 0, 0, px, px);
  if (worn) { g.globalCompositeOperation = 'destination-out'; g.drawImage(wearMask(), 0, 0, px, px); g.globalCompositeOperation = 'source-over'; }
}

// ---- what is kept ---------------------------------------------------------------------------
const KEY = 'motomad-paint'; let live = null; // if the device will not store it, it lasts until the page is closed
const num = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), dye = (v, d) => (PAINTS[v] ? v | 0 : d);
const cleanItem = (i) => (Array.isArray(i) && byId.has(String(i[0])) ? [String(i[0]), num(i[1], 0, 1, 0.5), num(i[2], 0, 1, 0.5), num(i[3], 0.08, 1.4, 0.4), num(i[4], -360, 360, 0), dye(i[5], 1), i[6] ? 1 : 0] : null);
const cleanInk = (t) => (typeof t === 'string' && t.length <= ROOM + 8 && /^(64|128|256):[A-Za-z0-9+/=]*$/.test(t) ? t : null);
const cleanArt = (a) => ({ logo: a?.logo === null ? null : a?.logo === 'small' ? 'small' : 'big', items: (Array.isArray(a?.items) ? a.items : []).map(cleanItem).filter(Boolean).slice(0, MAX_ITEMS), ink: cleanInk(a?.ink) });
const cleanLogo = (l) => ({ emblem: l?.emblem === 'own' || EMBLEMS.some((e) => e.id === l?.emblem) ? l.emblem : LOGO0.emblem, ground: GROUNDS.some((q) => q[0] === l?.ground) ? l.ground : LOGO0.ground, ink: dye(l?.ink, LOGO0.ink), base: dye(l?.base, LOGO0.base), own: cleanInk(l?.own) });
export function loadPaint() {
  let raw = live; if (!raw) try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* bare metal */ }
  return cleanPaint(raw);
}
export function cleanPaint(raw) { // also what comes in from another rider's computer
  const who = {}; for (const k of Object.keys(raw?.who || {}).slice(0, 12)) who[k] = { back: cleanArt(raw.who[k]?.back), bike: cleanArt(raw.who[k]?.bike) };
  return { v: 1, logo: cleanLogo(raw?.logo), who };
}
// true when it is on the device
export function savePaint(p) { const t = JSON.stringify(p); try { localStorage.setItem(KEY, t); live = null; return true; } catch { live = JSON.parse(t); return false; } }
export const forgetPaint = () => { live = null; };
export const artOf = (p, who) => p.who[who] || { back: cleanArt(), bike: cleanArt() };
export const bare = (art, logo) => !(logo && art.logo) && !art.items.length && !art.ink;

// ---- all the pictures of a scene on one texture -------------------------------------------------
// Tiles 0..63 are an eighth of the sheet, 64..79 a quarter, 80..83 half.
const GRID = [[0, 8], [64, 4], [80, 2]];
export class Atlas {
  constructor(px = 1024) {
    this.px = px; this.c = canvas(px); this.g = this.c.getContext('2d'); this.used = new Uint8Array(64); this.any = false;
    const t = (this.tex = new THREE.CanvasTexture(this.c)); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; t.flipY = false;
  }
  // size 0 small, 1 a quarter, 2 half; -1 when the sheet is full
  // small ones fill up one quarter after the other, so that there is room left for big ones
  tile(size = 0) { const [base, n] = GRID[size], k = 8 / n; for (let i = 0; i < n * n; i++) { const q = i >> 2, x = size ? i % n : (q % 4) * 2 + (i & 1), y = size ? Math.floor(i / n) : (q >> 2) * 2 + ((i >> 1) & 1); let free = true; for (let b = 0; b < k && free; b++) for (let a = 0; a < k; a++) if (this.used[(y * k + b) * 8 + x * k + a]) { free = false; break; } if (!free) continue; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) this.used[(y * k + b) * 8 + x * k + a] = 1; return base + y * n + x; } return -1; }
  draw(tile, fn) { if (tile < 0) return; const [base, n] = GRID[tile >= 80 ? 2 : tile >= 64 ? 1 : 0], i = tile - base, s = this.px / n, m = Math.max(1, Math.round(s * 0.03)), g = this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect((i % n) * s, Math.floor(i / n) * s, s, s); g.translate((i % n) * s + m, Math.floor(i / n) * s + m); const c = canvas(s - 2 * m); fn(c.getContext('2d'), s - 2 * m); g.drawImage(c, 0, 0); c.width = 0; g.restore(); this.tex.needsUpdate = true; this.any = true; }
  use() { shared.decals.value = this.tex; return this; } // before every picture: there may be another scene alive
  dispose() { if (shared.decals.value === this.tex) shared.decals.value = null; this.tex.dispose(); this.c.width = this.c.height = 0; }
}
