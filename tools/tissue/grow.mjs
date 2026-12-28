// Grows the bones of SOFT TISSUE (bones.mjs) and writes them down for the game: src/game/tissueBone.js.
//   node tools/tissue/grow.mjs            all of them, fine
//   node tools/tissue/grow.mjs --quick    a coarse sketch, to look at a line
import { writeFileSync } from 'node:fs'; import { skin, crisp, collapse, ridges, bytes } from './field.mjs'; import * as B from './bones.mjs';
// the lines its pieces run along, seen from the side, in mm: the grain follows them. [y, z] one after the other, 9999 between two lines
const runs = (S) => S.run.flatMap((L, i) => [...(i ? [9999] : []), ...L.flat().map((v) => Math.round(v * 1000))]);
const quick = process.argv.includes('--quick'), out = new URL('../../src/game/tissueBone.js', import.meta.url), all = {}, way = {}; let sum = 0;
//            cell    corners of the half: full, light
const HOW = { back: [0.0040, 6500, 2400], fore: [0.0036, 2000, 700], link: [0.0028, 640, 220], hind: [0.0030, 760, 240], head: [0.0032, 1500, 420], shell: [0.0034, 3900, 1100] };
for (const [n, [h, full, light]] of Object.entries(HOW)) {
  const t = Date.now(), S = B[n](), H = quick ? h * 1.6 : h, M = crisp(skin(S, H), S, H), F = collapse(M, full), L = collapse(F, light), [E, low] = ridges(F, L.idx.map((i) => L.was[i]), S), b = bytes(E, low); all[n] = Buffer.from(b).toString('base64'); sum += b.length; way[n] = runs(S);
  console.log(n, `${M.idx.length / 3} -> ${F.idx.length / 3} / ${L.idx.length / 3} triangles of one side, ${F.ao.length} -> ${E.ao.length} corners, ${b.length} bytes, ${Date.now() - t} ms`, M.loose.length ? `loose: ${M.loose.join('; ')}` : '');
}
writeFileSync(out, `// Made by tools/tissue/grow.mjs from tools/tissue/bones.mjs. Do not write in here.\n// One side of each bone: corners, normals, hollows, triangles, and the triangles of the light build. bitoCast.js: bone()\nexport const BONES = {\n${Object.entries(all).map(([k, v]) => `  ${k}: '${v}',`).join('\n')}\n};\n// the lines its pieces run along, seen from the side: y, z, y, z ... in thousandths, 9999 between two lines\nexport const RUNS = {\n${Object.entries(way).map(([k, v]) => `  ${k}: [${v.join(', ')}],`).join('\n')}\n};\n`); console.log(`${(sum / 1024).toFixed(0)} KB`);
