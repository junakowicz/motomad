// recordings (BVH) -> src/game/gaitData.js: one averaged, left/right even cycle per way of walking
import fs from 'fs'; import { cycles, mix, deg, N } from './cycle.mjs';
const T = (s, a) => a.map((n) => `${s}_${String(n).padStart(2, '0')}`);
const SETS = { easy: T('07', [1, 2, 3, 6, 7, 8, 9, 10, 11]), firm: T('08', [1, 2, 3, 6, 8, 9, 10]), level: T('35', [1, 2, 3, 4, 5, 6, 7]), light: T('91', [22]), calm: T('91', [29]), loose: T('104', [19]), slow: T('104', [35, 36]), jog: T('35', [17, 19, 20, 21, 22, 23, 24, 25, 26]) };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], at = (a, u) => { const n = a.length, g = ((u % 1) + 1) % 1 * n, i = Math.floor(g), e = g - i, p = (k) => a[(i + k + n) % n], [A, B, C, D] = [p(-1), p(0), p(1), p(2)]; return B + 0.5 * e * (C - A + e * (2 * A - 5 * B + 4 * C - D + e * (3 * (B - C) + D - A))); };
const smooth = (a, k = 1) => { for (let q = 0; q < k; q++) a = a.map((x, i) => (a[(i + a.length - 1) % a.length] + 2 * x + a[(i + 1) % a.length]) / 4); return a; };
// the boot everybody here wears, by the ankle: height, back edge, and where it rolls over in front
export const BOOT = { h: 0.09, heel: -0.065, toe: 0.18 }; const need = (th) => Math.max(...[BOOT.heel, BOOT.toe].map((z) => BOOT.h * Math.cos(th) - z * Math.sin(th))); // th > 0: toes up
const roll = (th) => { const z = th > 0 ? BOOT.heel : BOOT.toe; return z + (-z * Math.cos(th)) - BOOT.h * Math.sin(th); }; // ankle, ahead of where it is over a flat foot
const out = {}; for (const [name, files] of Object.entries(SETS)) {
  const cs = files.flatMap((f) => { try { return cycles(`${process.env.S}/mocap-dl/bvh/${f}.bvh`).out; } catch { return []; } }); if (!cs.length) { console.log(name, 'nothing'); continue; }
  const c = mix(cs), F = c.fr, leg = mean(F.map((x) => x.l.thigh + x.l.shin)), S = c.v * c.T, ch = {}, get = (fn) => F.map(fn);
  // ---- the left foot
  const flat = med(F.slice(4, 11).map((x) => x.l.pitch)), th = get((x) => x.l.pitch - flat), ay = get((x) => x.l.a[1]), ay0 = med(ay.slice(4, 11)), toeZ = get((x) => x.l.t[2]), heelY = ay;
  // F: where the ankle would be over the same foot put flat. It stands still from the heel coming down until the toe goes
  const M = 400, pc = th.map((x) => Math.max(-0.8, Math.min(0.42, x))), fz0 = get((x) => x.l.a[2]).map((z, i) => z - roll(pc[i]) * leg / 0.856), fine = Array.from({ length: M }, (_, i) => at(fz0, i / M)), go = fine.map((z, i) => (fine[(i + 3) % M] - fine[(i + M - 3) % M]) * M / 6 / S + 1), G = (i) => Math.abs(go[((i % M) + M) % M]);
  let off = Math.round(0.3 * M); while (off < M && G(off) < 0.45) off++; let on = Math.round(0.2 * M); while (on > -0.2 * M && G(on) < 0.45) on--;
  const u0 = on / M, duty = (off - on) / M, sh = (a) => a.map((_, i) => at(a, i / N + u0)), TH = sh(th).map((x) => x), y = sh(ay), pitch = smooth(TH.map((x, i) => { const u = i / N, e = Math.min(1, Math.max(0, (u - duty) / 0.08)); return Math.max(-0.8 - 0.45 * e, Math.min(0.42, x)); }), 1);
  let lift = y.map((q, i) => q - ay0 + BOOT.h * leg / 0.856 - need(pitch[i])); lift = lift.map((q, i) => { const u = i / N; if (u < duty || u > 0.995) return 0; const e = Math.min(1, (u - duty) / 0.06, (1 - u) / 0.06); return Math.max(q, 0.012) * e; });
  let fz = sh(get((x) => x.l.a[2])).map((z, i) => (z - roll(pitch[i]) * leg / 0.856) / S); const i0 = Math.ceil(0.08 * N), i1 = Math.floor(duty * N * 0.7), k = mean(fz.slice(i0, i1 + 1).map((z, j) => z + (i0 + j) / N)); fz = fz.map((z, i) => (i / N < duty ? k - i / N : z)); { const e = 1; fz = fz.map((z, i) => (i / N >= duty && i / N < duty + 0.05 ? z * 0.5 + (k - i / N) * 0.5 : z)); void e; }
  const Z = (a) => { const m = mean(a); return a.map((x) => x - m); }, zc = mean(fz);
  ch.fz = fz.map((z) => z); ch.fx = sh(get((x) => x.l.a[0])).map((x) => x / leg); ch.lift = lift.map((q) => q / leg); ch.pitch = pitch;
  // ---- the middle of them
  ch.hx = sh(get((x) => x.hip[0])).map((x) => x / leg); ch.hy = sh(get((x) => x.hip[1])).map((x) => (x - ay0) / leg); ch.hz = sh(get((x) => x.hip[2])).map((x) => x / leg);
  for (const [k2, a] of [['p', 'pel'], ['c', 'chest'], ['n', 'head']]) ['y', 'p', 'r'].forEach((q, j) => { ch[k2 + q] = Z(sh(get((x) => x[a][j]))); });
  for (const [k2, a] of [['u', 'u'], ['e', 'f']]) ['x', 'y', 'z'].forEach((q, j) => { ch[k2 + q] = sh(get((x) => x.l[a][j])); });
  const r = (a) => `${(Math.min(...a)).toFixed(3)}..${(Math.max(...a)).toFixed(3)}`; console.log(name.padEnd(6), `cycles ${c.n}/${cs.length} v ${c.v.toFixed(2)} T ${c.T.toFixed(2)} stride/leg ${(S / leg).toFixed(2)} on ${u0.toFixed(3)} duty ${duty.toFixed(3)} | lift ${r(ch.lift)} pitch ${r(pitch.map((x) => x * deg))} fz ${r(fz)} hy ${r(ch.hy)} hx ${r(ch.hx)} fx ${mean(ch.fx).toFixed(3)}`);
  out[name] = { v: c.v / Math.sqrt(9.81 * leg), s: S / leg, duty, ch };
}
const KEYS = Object.keys(out.easy.ch), lines = Object.entries(out).map(([n, c]) => { const q = [], buf = Buffer.alloc(KEYS.length * N * 2); KEYS.forEach((k, i) => { const m = Math.max(...c.ch[k].map(Math.abs), 1e-6); q.push(+m.toPrecision(5)); c.ch[k].forEach((x, j) => buf.writeInt16LE(Math.round(x / m * 32767), (i * N + j) * 2)); }); return `  ${n}: { v: ${c.v.toFixed(3)}, s: ${c.s.toFixed(3)}, duty: ${c.duty.toFixed(3)}, k: [${q.join(', ')}],\n    d: '${buf.toString('base64')}' },`; });
fs.writeFileSync(process.argv[2], `// Made by tools/gait/pack.mjs from recordings of real people walking and jogging; do not edit by hand.
// "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
// One step with each foot, ${N} moments, from the left heel coming down. Lengths in legs, fz in strides, angles in radians.
// v: speed / sqrt(g leg)  s: stride / leg  duty: how long the foot is on the ground  k: what 32767 stands for in each row
export const ROWS = '${KEYS.join(' ')}'.split(' '), N = ${N};
export const WALKS = {\n${lines.join('\n')}\n};\n`); console.log('bytes', fs.statSync(process.argv[2]).size);
