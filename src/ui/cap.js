// The mettacap and the flag it is on, as pictures for the screens.
import { rng } from './grunge.js';
import { drawCap as paint } from '../game/worlds/cap.js';
import { POWERS, drawMark } from '../game/powers.js';
export const drawCap = (g, x, y, size, color) => paint(g, x, y, size, { color, detail: size > 50 ? 1 : 0 });

const art = {}, sheet = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c.toDataURL(); };
// a rag on a stick with the cap on it; the foot of the stick is at 14, 186 of 160 x 192
const rag = (who, dye, mark) => (art[`flag${who}`] ||= sheet(160, 192, (g) => {
  const R = rng(5); g.lineCap = g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 7; g.shadowOffsetX = 4; g.shadowOffsetY = 5;
  g.strokeStyle = '#1d1007'; g.lineWidth = 11; g.beginPath(); g.moveTo(14, 186); g.lineTo(16, 10); g.stroke();
  const cloth = () => { g.beginPath(); g.moveTo(18, 16); g.bezierCurveTo(55, 2, 88, 34, 146, 18); g.lineTo(140, 40); g.lineTo(149, 58); g.lineTo(137, 78); g.lineTo(144, 104); g.bezierCurveTo(92, 120, 58, 88, 18, 106); g.closePath(); };
  cloth(); g.lineWidth = 9; g.stroke(); g.shadowColor = 'transparent'; g.fillStyle = dye; g.fill(); g.save(); g.clip();
  const f = g.createLinearGradient(18, 0, 150, 20); for (const [a, c] of [[0, 'rgba(60,30,8,.5)'], [0.2, 'rgba(255,226,150,.35)'], [0.45, 'rgba(70,36,8,.32)'], [0.7, 'rgba(255,226,150,.3)'], [1, 'rgba(60,30,8,.45)']]) f.addColorStop(a, c); g.fillStyle = f; g.fillRect(0, 0, 160, 130);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(48,24,8,${0.08 + R() * 0.2})`; g.beginPath(); g.arc(18 + R() * 130, 12 + R() * 96, 1 + R() * 6, 0, 7); g.fill(); } g.restore();
  mark(g); g.strokeStyle = '#7a5a34'; g.lineWidth = 5; g.beginPath(); g.moveTo(14, 184); g.lineTo(16, 11); g.stroke();
}));
export const flagArt = () => rag('', '#d9a441', (g) => drawCap(g, 80, 62, 62, '#2f1b0c'));
export const bannerArt = (id) => rag(id, POWERS[id].color, (g) => drawMark(g, id, 82, 62, 64, POWERS[id].dark)); // theirs
export const capArt = (color = '#d9a441', edge = '#1d1007') => (art[color + edge] ||= sheet(96, 96, (g) => { for (let a = 0; a < 12; a++) drawCap(g, 48 + Math.cos(a / 6 * Math.PI) * 6, 48 + Math.sin(a / 6 * Math.PI) * 6, 70, edge); drawCap(g, 48, 48, 70, color); }));
