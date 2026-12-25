// Paper for things people wrote on: the ledger's pages, and a letter that has
// come a long way in somebody's jacket. Painted once, used as a background.
import { rng, fbm, mix, ss, canvas, pixels, pictureUrl } from './grunge.js';

const made = {};
// tone: rgb of the clean sheet; ruled: distance of the faint lines, in px; burn: how far the dirt creeps in
export function paper(name, w, h, { seed = 1, tone = [214, 188, 142], ruled = 0, burn = 40, fold = [] } = {}) {
  if (made[name]) return made[name];
  const [low] = pixels(w >> 1, h >> 1, (i, j, o) => {
    const x = i * 2, y = j * 2, e = Math.min(x, y, w - x, h - y), n = fbm(x / 60 + seed, y / 60), g = fbm(x / 5, y / 5 + seed), rag = (fbm(x / 9 + seed, y / 9) - 0.5) * 16, d = ss(-4, burn * 2.2, e + (n - 0.5) * burn * 2.4);
    let k = (0.93 + (n - 0.5) * 0.2 + (g - 0.5) * 0.12) * mix(0.42, 1, d);
    for (const f of fold) { const q = Math.abs((f < 1 ? y / h : x / w + 1) - f) * (f < 1 ? h : w); k *= 1 - 0.13 * ss(5, 0, q); }
    if (ruled && e > 34 && Math.abs((y % ruled) - ruled / 2) < 1.1) k *= 0.93;
    o[0] = Math.min(255, tone[0] * k); o[1] = Math.min(255, tone[1] * k * mix(0.86, 1, d)); o[2] = Math.min(255, tone[2] * k * mix(0.62, 1, d)); o[3] = 255 * ss(3, 6, e + rag);
  });
  const [c, x] = canvas(w, h), R = rng(seed * 31); x.imageSmoothingQuality = 'high'; x.drawImage(low, 0, 0, w, h); x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${R() > 0.5 ? '255,240,205' : '60,32,12'},${0.04 + R() * 0.08})`; x.lineWidth = 0.5 + R(); const a = R() * w, b = R() * h, t = R() * 6.3, l = 6 + R() * 26; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * l, b + Math.sin(t) * l, a + Math.cos(t + 0.6) * l * 1.6, b + Math.sin(t + 0.6) * l * 1.6); x.stroke(); } // fibres
  for (let i = 0; i < 7; i++) { const a = R() * w, b = R() * h, r = 12 + R() * 46, k = x.createRadialGradient(a, b, 0, a, b, r); k.addColorStop(0, 'rgba(70,36,12,.07)'); k.addColorStop(0.82, 'rgba(70,36,12,.12)'); k.addColorStop(1, 'rgba(70,36,12,0)'); x.fillStyle = k; x.fillRect(a - r, b - r, r * 2, r * 2); }
  return (made[name] = `url("${pictureUrl(c, 'image/webp', 0.86)}")`);
}
export const page = () => paper('page', 1100, 720, { seed: 4, tone: [218, 194, 150], ruled: 24, burn: 26 });
export const note = () => paper('note', 560, 420, { seed: 9, tone: [238, 220, 182], burn: 12 });
export const letter = () => paper('letter', 760, 960, { seed: 12, tone: [236, 220, 184], burn: 30, fold: [0.34, 0.67] });

// a jar with a lid of cloth, and one small brown thing glowing in it
let jar = null;
export function jarArt() {
  if (jar) return jar; const [c, g] = canvas(420, 620), R = rng(8), G = (x0, y0, x1, y1, ...st) => { const k = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([a, b]) => k.addColorStop(a, b)); return k; }, body = () => { g.beginPath(); g.moveTo(122, 152); g.bezierCurveTo(112, 186, 62, 190, 58, 246); g.lineTo(58, 516); g.quadraticCurveTo(60, 566, 116, 570); g.lineTo(304, 570); g.quadraticCurveTo(360, 566, 362, 516); g.lineTo(362, 246); g.bezierCurveTo(358, 190, 308, 186, 298, 152); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 34; g.shadowOffsetX = 14; g.shadowOffsetY = 20; g.fillStyle = '#2a2418'; body(); g.fill(); g.restore();
  g.save(); body(); g.clip(); g.fillStyle = G(58, 0, 362, 0, [0, '#4b5344'], [0.18, '#78806a'], [0.5, '#8d9078'], [0.82, '#5d6250'], [1, '#31362b']); g.fillRect(40, 140, 340, 440);
  const glow = g.createRadialGradient(214, 372, 6, 214, 372, 210); glow.addColorStop(0, 'rgba(255,214,128,.95)'); glow.addColorStop(0.35, 'rgba(236,166,70,.5)'); glow.addColorStop(1, 'rgba(200,120,40,0)'); g.fillStyle = glow; g.fillRect(0, 140, 420, 460);
  g.fillStyle = '#2b1a0d'; g.beginPath(); g.moveTo(40, 492); for (let x = 40; x <= 380; x += 12) g.lineTo(x, 486 + Math.sin(x / 26) * 7 + R() * 8); g.lineTo(380, 600); g.lineTo(40, 600); g.fill(); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() > 0.6 ? '150,104,58' : '20,10,4'},${0.3 + R() * 0.5})`; g.beginPath(); g.arc(58 + R() * 304, 500 + R() * 70, 1 + R() * 4, 0, 7); g.fill(); }
  const cap = (x, y, s, t) => { g.save(); g.translate(x, y); g.rotate(t); g.lineJoin = 'round'; g.fillStyle = G(-s * 0.2, 0, s * 0.2, 0, [0, '#f0dcae'], [1, '#a5835a']); g.beginPath(); g.moveTo(-s * 0.13, 0); g.quadraticCurveTo(-s * 0.04, -s * 0.6, -s * 0.11, -s * 1.1); g.lineTo(s * 0.11, -s * 1.1); g.quadraticCurveTo(s * 0.13, -s * 0.5, s * 0.2, 0); g.fill(); g.fillStyle = '#5a3a1e'; g.beginPath(); g.ellipse(0, -s * 1.08, s * 0.7, s * 0.15, 0, 0, 7); g.fill(); g.fillStyle = G(0, -s * 1.8, 0, -s, [0, '#e2a653'], [0.5, '#a5662a'], [1, '#6d3d17']); g.beginPath(); g.moveTo(-s * 0.74, -s * 1.08); g.bezierCurveTo(-s * 0.7, -s * 1.65, -s * 0.28, -s * 1.84, 0, -s * 1.84); g.bezierCurveTo(s * 0.28, -s * 1.84, s * 0.7, -s * 1.65, s * 0.74, -s * 1.08); g.quadraticCurveTo(0, -s * 0.94, -s * 0.74, -s * 1.08); g.fill(); g.fillStyle = 'rgba(255,240,200,.55)'; g.beginPath(); g.ellipse(-s * 0.26, -s * 1.52, s * 0.17, s * 0.09, -0.5, 0, 7); g.fill(); g.restore(); };
  cap(214, 498, 112, -0.05); cap(136, 502, 44, -0.2); cap(296, 506, 56, 0.16); cap(268, 512, 28, 0.02);
  for (let i = 0; i < 70; i++) { const x = 80 + R() * 260, y = 190 + R() * 270; g.fillStyle = `rgba(255,232,170,${0.15 + R() * 0.6})`; g.beginPath(); g.arc(x, y, 0.8 + R() * 2.2, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,240,.28)'; g.beginPath(); g.moveTo(84, 250); g.quadraticCurveTo(84, 214, 112, 204); g.quadraticCurveTo(100, 236, 102, 300); g.lineTo(100, 470); g.quadraticCurveTo(84, 476, 84, 440); g.fill(); g.fillStyle = 'rgba(255,255,240,.14)'; g.fillRect(328, 250, 10, 240); g.restore();
  g.strokeStyle = 'rgba(20,22,14,.8)'; g.lineWidth = 4; body(); g.stroke();
  g.fillStyle = G(96, 0, 324, 0, [0, '#5c3a22'], [0.35, '#a87c4c'], [0.7, '#8a5f36'], [1, '#3c2412']); g.beginPath(); g.moveTo(104, 158); g.quadraticCurveTo(98, 70, 150, 56); g.quadraticCurveTo(210, 40, 272, 56); g.quadraticCurveTo(324, 70, 316, 158); for (let k = 0; k <= 8; k++) g.lineTo(316 - k * 26.5, 158 + (k % 2 ? 30 : 10) + R() * 10); g.closePath(); g.fill(); g.strokeStyle = 'rgba(30,14,6,.55)'; g.lineWidth = 2.5; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(120 + k * 23, 176); g.quadraticCurveTo(130 + k * 20, 110, 160 + k * 12, 62); g.stroke(); }
  g.strokeStyle = '#d2b98a'; g.lineWidth = 7; for (const y of [138, 147]) { g.beginPath(); g.moveTo(104, y); g.quadraticCurveTo(210, y + 22, 317, y); g.stroke(); } g.lineWidth = 5; g.beginPath(); g.moveTo(230, 158); g.quadraticCurveTo(262, 196, 250, 232); g.moveTo(232, 158); g.quadraticCurveTo(214, 200, 226, 220); g.stroke();
  return (jar = c.toDataURL());
}
