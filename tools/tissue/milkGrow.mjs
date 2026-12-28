// Grows the bones of MILK TEETH (milkBones.mjs) and writes them down for the game: src/game/milkBone.js.
//   node tools/tissue/milkGrow.mjs            all of them, fine
//   node tools/tissue/milkGrow.mjs --quick    a coarse sketch, to look at a line
import { writeFileSync } from 'node:fs'; import { skin, crisp, collapse, ridges, bytes } from './field.mjs'; import * as B from './milkBones.mjs';
// which way each straight piece of a bone runs, seen from the side: the grain follows it. y0, z0, y1, z1 in mm, its angle in mrad, and what to
// take off so that the lines go on where one piece runs into another; what is nearly parallel counts as parallel
const runs = (S) => { const L = []; for (const o of S.ops) if (!o.cut) for (const c of o.L) if (c.n && c.e < 2) for (const q of c.s) { const l = Math.hypot(q[5], q[6]); if (l < 0.012) continue; let a = Math.atan2(q[6], q[5]); if (a < 0) a += Math.PI; const p = L[L.length - 1]; if (p && Math.abs(p[4] - a) < 0.02 && Math.hypot(p[2] - q[1], p[3] - q[2]) < 1e-4) { p[2] += q[5]; p[3] += q[6]; p[5] += l; } else L.push([q[1], q[2], q[1] + q[5], q[2] + q[6], a, l]); }
  L.sort((a, b) => b[5] - a[5]); const over = (p, y, z) => z * Math.cos(p[4]) - y * Math.sin(p[4]), dist = (p, y, z) => { const u = p[2] - p[0], v = p[3] - p[1], t = Math.max(0, Math.min(1, ((y - p[0]) * u + (z - p[1]) * v) / (u * u + v * v))); return Math.hypot(y - p[0] - u * t, z - p[1] - v * t); };
  L.forEach((p, i) => { const D = L.slice(0, i), o = D.find((q) => Math.abs(q[4] - p[4]) < 0.05); if (o) { p[4] = o[4]; p[6] = o[6]; return; } let b = 0.03, y = p[0], z = p[1], v = 0; for (const q of D) for (const e of [0, 2]) { const d = dist(q, p[e], p[e + 1]); if (d < b) { b = d; [y, z] = [p[e], p[e + 1]]; v = over(q, y, z) - q[6]; } } p[6] = over(p, y, z) - v; });
  return L.flatMap((p) => [p[0], p[1], p[2], p[3], p[4], p[6]].map((v) => Math.round(v * 1000))); };
const quick = process.argv.includes('--quick'), out = new URL('../../src/game/milkBone.js', import.meta.url), all = {}, way = {}; let sum = 0;
//            cell    corners of the half: full, light
const HOW = { fore: [0.0040, 4150, 1900], back: [0.0042, 7050, 3100], hind: [0.0040, 3400, 1500], tusk: [0.0032, 620, 300], spoke: [0.0032, 290, 170] };
for (const [n, [h, full, light]] of Object.entries(HOW)) {
  const t = Date.now(), S = B[n](), H = quick ? h * 1.6 : h, M = crisp(skin(S, H), S, H), F = collapse(M, full), L = collapse(F, light), [E, low] = ridges(F, L.idx.map((i) => L.was[i]), S), b = bytes(E, low); all[n] = Buffer.from(b).toString('base64'); sum += b.length; if (n !== 'tusk' && n !== 'spoke') way[n] = runs(S);
  console.log(n, `${M.idx.length / 3} -> ${F.idx.length / 3} / ${L.idx.length / 3} triangles of one side, ${F.ao.length} -> ${E.ao.length} corners, ${b.length} bytes, ${Date.now() - t} ms`, M.loose.length ? `loose: ${M.loose.join('; ')}` : '');
}
writeFileSync(out, `// Made by tools/tissue/milkGrow.mjs from tools/tissue/milkBones.mjs. Do not write in here.\n// One side of each bone: corners, normals, hollows, triangles, and the triangles of the light build. bitoCast.js: bone()\nexport const BONES = {\n${Object.entries(all).map(([k, v]) => `  ${k}: '${v}',`).join('\n')}\n};\n// which way its pieces run, seen from the side: y0, z0, y1, z1, angle, offset, all in thousandths\nexport const RUNS = {\n${Object.entries(way).map(([k, v]) => `  ${k}: [${v.join(', ')}],`).join('\n')}\n};\n`); console.log(`${(sum / 1024).toFixed(0)} KB`);
