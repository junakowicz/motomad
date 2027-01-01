import back from './art/logo-back.webp';
import face from './art/logo-face.webp';

// ---------------------------------------------------------------------------
// Menu hardware, painted once on canvas: torn rust plates, scratched steel, the
// steel edges and the wear mask that eats every headline.
// ---------------------------------------------------------------------------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// tileable value noise, period P cells
function field(P, seed) {
  const R = rng(seed), g = Float32Array.from({ length: P * P }, R), s = (t) => t * t * (3 - 2 * t);
  return (x, y) => { x = ((x % P) + P) % P; y = ((y % P) + P) % P; const i = x | 0, j = y | 0, u = s(x - i), v = s(y - j), a = (p, q) => g[(q % P) * P + (p % P)]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; };
}
const N1 = field(64, 11), N2 = field(64, 23), N3 = field(64, 37);
const fbm = (x, y) => N1(x, y) * 0.5 + N2(x * 2, y * 2) * 0.28 + N3(x * 4, y * 4) * 0.22;
const mix = (a, b, t) => a + (b - a) * t, sat = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
function pixels(w, h, fn) { const [c, x] = canvas(w, h), im = x.createImageData(w, h), o = [0, 0, 0, 0]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { fn(i, j, o); im.data.set(o, (j * w + i) * 4); } x.putImageData(im, 0, 0); return [c, x]; }
// A short address, never the picture itself spelled out: these end up in custom
// properties, and the browser reads every one of them again for every element
// each time the page tilts. Half a megabyte of letters cost 50 ms a frame.
export const pictureUrl = (c, type = 'image/png', q) => { const b = atob(c.toDataURL(type, q).split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); const u = URL.createObjectURL(new Blob([a], { type })), im = new Image(); im.src = u; (pictureUrl.kept ||= []).push(im); return u; };
const url = (c) => `url("${pictureUrl(c)}")`;

export { rng, fbm, mix, ss, sat, canvas, pixels };

// a strip of rust-brown painted sheet, ripped at both ends
function plate(w, h, seed, pal) {
  const [c, x] = pixels(w, h, (i, j, o) => {
    const u = i / w, v = j / h, sx = i / 9 + seed * 7, sy = j / 9 + seed * 3;
    const tear = 0.03 + fbm(j / 7 + seed * 5, 3) * 0.055, tearR = 0.06 + fbm(j / 5 + seed * 9, 9) * 0.2 * (0.4 + v);
    const top = 0.03 + fbm(i / 16, seed) * 0.1, bot = 0.03 + fbm(i / 12, seed + 20) * 0.13;
    const e = Math.min((u - tear) * w, (1 - tearR - u) * w, (v - top) * h, (1 - bot - v) * h);
    const brush = N1(i / 60 + seed, j / 1.6) * 0.5 + N2(i / 25, j / 0.9 + seed) * 0.5, n = fbm(sx, sy), chip = ss(0.72, 0.755, fbm(i / 13 + seed * 2, j / 13 + 40) + (e < 9 ? (9 - e) * 0.026 : 0));
    const k = 0.72 + brush * 0.4 + (n - 0.5) * 0.5 - v * 0.12;
    for (let q = 0; q < 3; q++) o[q] = mix(pal[0][q] * k, pal[1][q] * (0.6 + n * 0.8), chip);
    const lip = ss(3, 0, Math.abs(e - 1.5)) * 0.5; for (let q = 0; q < 3; q++) o[q] = Math.min(255, o[q] * (1 + lip * (v < 0.5 ? 1 : -0.7)));
    o[3] = 255 * ss(0, 1.6, e);
  });
  const R = rng(seed * 99 + 1); x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 46; i++) { x.strokeStyle = R() > 0.5 ? `rgba(255,225,180,${0.05 + R() * 0.16})` : `rgba(20,10,4,${0.1 + R() * 0.3})`; x.lineWidth = 0.4 + R() * 1.2; const a = R() * w, b = R() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (R() - 0.3) * 160, b + (R() - 0.5) * 22); x.stroke(); }
  return url(c);
}
// dark sheet steel with a beaten rim; used as a nine-slice (border-image 40)
function steel(size, seed, alpha) {
  const [c, x] = pixels(size, size, (i, j, o) => {
    const e = Math.min(i, j, size - 1 - i, size - 1 - j) - fbm(i / 11 + seed, j / 11) * 5, n = fbm(i / 9 + seed, j / 9), br = N2(i / 30, j / 1.2 + seed), rust = ss(0.62, 0.86, n + (e < 24 ? (24 - e) * 0.019 : -0.12));
    const k = 0.75 + br * 0.3 + (n - 0.5) * 0.35, rim = ss(5, 2, Math.abs(e - 3)) * 0.9 * (j < i ? 1.2 : 0.5);
    o[0] = mix(31 * k, 92 * (0.5 + n), rust * 0.75) + rim * 46; o[1] = mix(28 * k, 47 * (0.5 + n), rust * 0.75) + rim * 38; o[2] = mix(25 * k, 21 * (0.5 + n), rust * 0.75) + rim * 28;
    o[3] = 255 * ss(-0.5, 1.2, e) * mix(alpha, 1, Math.max(rim * 0.8, rust * 0.35));
  });
  const R = rng(seed + 5); x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(210,190,160,${0.03 + R() * 0.09})`; x.lineWidth = 0.5 + R(); const a = R() * size, b = R() * size, t = R() * 6; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * 50, b + Math.sin(t) * 50); x.stroke(); }
  x.globalCompositeOperation = 'source-over';
  for (const [a, b] of [[17, 17], [size - 17, 17], [17, size - 17], [size - 17, size - 17]]) { const g = x.createRadialGradient(a - 2, b - 2, 0.5, a, b, 6.5); g.addColorStop(0, '#9c8a70'); g.addColorStop(0.45, '#57493a'); g.addColorStop(0.85, '#1b1510'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(a, b, 6.5, 0, 7); x.fill(); }
  return url(c);
}
// alpha mask: solid paint with flecks missing
function wear(size, seed, cut) {
  return url(pixels(size, size, (i, j, o) => { const n = fbm((i / size) * 64, (j / size) * 64 + seed), s = N3((i / size) * 64, (j / size) * 192) * 0.06; o[0] = o[1] = o[2] = 255; o[3] = 255 * (1 - ss(cut, cut + 0.035, n + s)); })[0]);
}

let kit = null;
export function grunge() {
  if (kit) return kit;
  kit = {
    logo: { back, face }, // the name of the game is two pictures: the sheet it is cut from, and its enamel
    vars: {
      '--plate': plate(760, 96, 1, [[176, 112, 52], [44, 30, 22]]), '--plate-hot': plate(760, 120, 4, [[214, 122, 34], [58, 30, 16]]),
      '--plate-dark': plate(760, 96, 7, [[52, 44, 37], [96, 50, 24]]), '--steel': steel(220, 3, 0.8), '--steel-thin': steel(220, 9, 0.62),
      '--wear': wear(320, 5, 0.735), '--wear-soft': wear(320, 21, 0.76),
    },
  };
  return kit;
}
