import fs from 'fs';
export const U = 0.0564444; // one unit of these files in metres
const mul = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
export const app = (m, v) => [0, 1, 2].map((i) => m[i * 3] * v[0] + m[i * 3 + 1] * v[1] + m[i * 3 + 2] * v[2]);
const D = Math.PI / 180, rz = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, -s, 0, s, c, 0, 0, 0, 1]; }, ry = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rx = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [1, 0, 0, 0, c, -s, 0, s, c]; };
export function read(file) {
  const L = fs.readFileSync(file, 'utf8').split(/\r?\n/), J = []; const st = []; let i = 0, cur = null, end = false;
  for (; i < L.length; i++) { const w = L[i].trim().split(/\s+/); if (w[0] === 'ROOT' || w[0] === 'JOINT') { cur = { name: w[1], p: st.length ? st.at(-1) : -1, off: [0, 0, 0], end: null }; J.push(cur); } else if (w[0] === 'End') end = true; else if (w[0] === '{') { if (!end) st.push(J.length - 1); else st.push(-9); } else if (w[0] === '}') { const q = st.pop(); if (q === -9) end = false; } else if (w[0] === 'OFFSET') { const o = w.slice(1).map(Number); if (end) J[st.at(-2)].end = o; else cur.off = o; } else if (w[0] === 'MOTION') break; }
  const n = +L[i + 1].split(':')[1], dt = +L[i + 2].split(':')[1], F = L.slice(i + 3, i + 3 + n).map((l) => l.trim().split(/\s+/).map(Number)), ix = Object.fromEntries(J.map((j, k) => [j.name, k]));
  const pose = (f) => { const v = F[f], P = [], R = []; let c = 0; J.forEach((j, k) => { let t = j.off; if (k === 0) { t = v.slice(0, 3); c = 3; } const m = mul(mul(rz(v[c]), ry(v[c + 1])), rx(v[c + 2])); c += 3; if (k === 0) { P.push(t); R.push(m); } else { const q = app(R[j.p], t); P.push(q.map((x, a) => x + P[j.p][a])); R.push(mul(R[j.p], m)); } }); return { p: (nm) => P[ix[nm]].map((x) => x * U), r: (nm) => R[ix[nm]], tip: (nm) => app(R[ix[nm]], J[ix[nm]].end || [0, 0, 1]).map((x, a) => (x + P[ix[nm]][a]) * U) }; };
  return { names: J.map((j) => j.name), n, dt, pose };
}
