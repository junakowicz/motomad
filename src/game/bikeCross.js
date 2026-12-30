import * as THREE from 'three';
import { fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, Skin, rng, cut, dent, thick, slab, bolted, wrapped, clampOn, jerry, bedroll, lampCan, loom, noise3, stud } from './scrap.js';
import { RAKE, mix, numberMat, decal, forks, caliper, lump, drive, cable, oddPaint, HP, numPlate, podFilter } from './bikeParts.js';

// The machine everybody starts on (style 'cross'): a two-stroke motocrosser that farms kept alive.

// what the can stands in: two hoops of bar hung from the seat rail, under it and up again on the outside, rails along them, a stay down to the frame
function carrier(K, M) {
  const bar = (p, r = 0.0065, n = 20) => K.add(tube(p, r, n, 6), M.steel), lip = 0.665;
  for (const z of [-0.555, -0.685]) {
    const top = [-0.072, 0.848 - (z + 0.555) * 0.1, z]; bar([top, [-0.115, 0.83, z], [-0.137, 0.79, z], [-0.1385, 0.7, z], [-0.1385, 0.62, z], [-0.146, 0.603, z], [-0.19, 0.6, z], [-0.234, 0.603, z], [-0.2415, 0.62, z], [-0.2415, lip, z]], 0.0068, 34);
    K.add(turn([[0.0155, -0.013], [0.0185, -0.011], [0.0185, 0.011], [0.0155, 0.013]], 12, 'z').rotateX(-0.1).translate(top[0] + 0.002, top[1] - 0.001, z), M.steel); K.add(rbox(0.01, 0.026, 0.02, 0.003, top[0] - 0.017, top[1] - 0.004, z), M.steel); K.add(stud(0.006, 0.006).rotateY(-HP).translate(top[0] - 0.021, top[1] - 0.004, z), X.bolt);
  }
  bar([[-0.2415, lip, -0.535], [-0.2415, lip, -0.705]], 0.0068, 4); bar([[-0.1385, 0.735, -0.545], [-0.1385, 0.735, -0.695]], 0.006, 4); bar([[-0.1385, lip, -0.71], [-0.146, lip, -0.716], [-0.234, lip, -0.716], [-0.2415, lip, -0.705]], 0.006, 12); bar([[-0.1385, lip, -0.53], [-0.146, lip, -0.524], [-0.234, lip, -0.524], [-0.2415, lip, -0.535]], 0.006, 12);
  bar([[-0.139, 0.625, -0.553], [-0.112, 0.63, -0.42], [-0.104, 0.61, -0.335]], 0.0075, 10); K.add(rbox(0.012, 0.03, 0.03, 0.004, -0.106, 0.612, -0.336, 0.6), M.steel); K.add(stud(0.0075, 0.008).rotateY(-HP).translate(-0.112, 0.612, -0.336), X.bolt);
  for (const x of [-0.17, -0.21]) K.add(rbox(0.02, 0.004, 0.15, 0.001, x, 0.6075, -0.62), M.steel); // two slats under it
}
function buildCross(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r), q = number % 2 ? 1 : -1;
  forks(S, L, M, { top: 1.08, tubeF: M.gold, slideF: M.chrome });
  caliper(L, M, 0.075, 0.34, 0.6, 0.5, M.cast);
  for (const s of [1, -1]) L.add(thick(dent(cut(sheet((u, v) => { const a = (u * 2 - 1) * 1.2, y = 0.36 + v * 0.26, z = 0.72 - (y - 0.32) * 0.4523; return [s * (0.1 + Math.cos(a) * 0.036), y, z + Math.sin(a) * 0.045 + 0.014]; }, 10, 14), (x, y) => (s === q ? 1 : 0.55 - y + (noise3(x * 60, y * 20, 1) - 0.5) * 0.06)), s + 4, 0.003, 18), 0.003), s === q ? A : X.plate);
  // Lamp and number plate share one bracket: two pairs of clamps on the fork tubes, a bent bar down each side that joins them, the
  // plate (cut from a road sign) bolted on in front of the bars, the lamp in two ears below it
  S.add(thick(dent(sheet((u, v) => { const s = u * 2 - 1, w = 0.1 - Math.abs(v - 0.4) * 0.05; return [s * w, 1.1 - v * 0.2, 0.497 + v * 0.084 - s * s * 0.022]; }, 12, 12), 3, 0.003, 16, [[0.05, 0.94, 0.55, 0.04, 0.01]])), fin(0x9a8f74, 0.6, 0.1, 0.4, 0, 1));
  lampCan(S, M, 0, 0.838, 0.655, 0.056, true); S.add(rbox(0.128, 0.012, 0.03, 0.004, 0, 0.898, 0.607, -0.4), M.steel);
  for (const s of [1, -1]) {
    const at = (y) => 0.72 - (y - 0.32) * Math.tan(RAKE), bolt = (x, y, z) => S.add(stud(0.0078, 0.0065).translate(x, y, z), X.bolt);
    for (const y of [1.035, 0.862]) { S.add(turn([[0.0285, -0.016], [0.034, -0.014], [0.034, 0.014], [0.0285, 0.016]], 16, 'y').rotateX(-RAKE).translate(s * 0.1, y, at(y)), M.steel); S.add(rbox(0.03, 0.026, 0.022, 0.004, s * 0.1, y + 0.008, at(y) + 0.036, -RAKE), M.steel); bolt(s * 0.1, y + 0.011, at(y) + 0.047); }
    S.add(tube([[s * 0.1, 1.04, at(1.035) + 0.036], [s * 0.094, 1.062, 0.468], [s * 0.081, 1.066, 0.492], [s * 0.075, 1.02, 0.514], [s * 0.074, 0.93, 0.552], [s * 0.07, 0.885, 0.59], [s * 0.0655, 0.842, 0.628]], 0.0068, 30, 7), M.steel);
    S.add(tube([[s * 0.1, 0.868, at(0.862) + 0.036], [s * 0.094, 0.862, 0.55], [s * 0.072, 0.862, 0.608]], 0.0068, 12, 7), M.steel);
    S.add(rbox(0.006, 0.062, 0.05, 0.004, s * 0.063, 0.842, 0.632, -0.15), M.steel); S.add(stud(0.009, 0.008).rotateY(s * HP).translate(s * 0.065, 0.838, 0.64), X.bolt); // ear, and the bolt the lamp tips on
    bolt(s * 0.074, 1.062, 0.507); bolt(s * 0.07, 0.932, 0.565);
  }
  for (const s of [1, -1]) {
    K.add(tube([[s * 0.03, 0.9, 0.42], [s * 0.1, 0.78, 0.2], [s * 0.115, 0.68, -0.08], [s * 0.11, 0.45, -0.2]], 0.021, 16, 10), M.steel);
    K.add(tube([[s * 0.02, 0.84, 0.42], [s * 0.08, 0.5, 0.29], [s * 0.1, 0.26, 0.18], [s * 0.1, 0.25, -0.12], [s * 0.11, 0.43, -0.21]], 0.016, 20, 8), M.steel);
    K.add(tube([[s * 0.1, 0.72, -0.1], [s * 0.09, 0.84, -0.45], [s * 0.05, 0.88, -0.86]], 0.012, 10, 8), M.steel); K.add(tube([[s * 0.11, 0.5, -0.2], [s * 0.09, 0.8, -0.5]], 0.01, 6, 6), M.steel);
    K.add(place(slab(0.11, 0.09, number + s, { bend: 0.002, chop: 0.55 }), s * 0.137, 0.66, -0.06, 0, s * HP, s * 0.5), X.plate);
    for (const p of [[s * 0.1, 0.78, 0.2], [s * 0.112, 0.7, -0.06], [s * 0.09, 0.8, -0.48]]) K.add(turn([[0.018, -0.008], [0.024, -0.003], [0.0245, 0.003], [0.018, 0.008]], 10, 'z').translate(...p), X.weld);
    // crash bar out of water pipe
    K.add(tube([[s * 0.09, 0.6, 0.3], [s * 0.2, 0.55, 0.3], [s * 0.225, 0.42, 0.24], [s * 0.1, 0.3, 0.2]], 0.0105, 20, 8), X.rusty);
    K.add(rbox(0.05, 0.22, 0.12, 0.008, s * 0.115, 0.7, 0.26, -0.2), M.dark); for (let i = 0; i < 6; i++) K.add(rbox(0.052, 0.007, 0.115, 0.002, s * 0.116, 0.62 + i * 0.032, 0.276 - i * 0.0064, -0.2), M.steel);
    if (s === q) { // one real shroud
      const f = (u, v) => { const lead = 0.43 - v * 0.22, trail = -0.06 + v * 0.18, z = lead + (trail - lead) * u, y = 0.93 - v * 0.4 - u * 0.02; return [s * (0.145 + 0.03 * Math.sin((1 - u) * 2.2) * (1 - v * 0.55)), y, z]; }, tear = (x, y, z) => y - 0.575 - (noise3(z * 24, 2, number) - 0.5) * 0.09, hit = [[s * 0.17, 0.78, 0.25, 0.05, 0.014]];
      K.add(thick(dent(cut(sheet(f, 22, 22), tear), number, 0.004, 12, hit), 0.0035), P);
      K.add(dent(cut(sheet((u, v) => { v = 0.05 + v * 0.9; const k = Math.min(0.97, Math.max(0.03, 0.34 + u * 0.2 - v * 0.22 + 0.08)), p = f(k, v); p[0] += s * 0.0045; return p; }, 6, 22), tear), number, 0.004, 12, hit), A);
      new Skin([sheet(f, 14, 14)]).patch(K, X.plate, [s * 0.4, 0.84, 0.07], [-s, 0, 0], 0.1, 0.08, 0.3, { bolt: X.bolt, seed: number + 6, lift: 0.007 });
    } else { // and one beaten out of whatever was lying about
      bolted(K, 0.32, 0.17, number + 9, odd, X.bolt, [s * 0.17, 0.82, 0.2, 0, s * HP, -s * 0.12], { bend: 0.014, chop: 0.5 }); bolted(K, 0.17, 0.13, number + 10, X.rusty, X.bolt, [s * 0.168, 0.7, 0.28, 0, s * HP, s * 0.2], { bend: 0.006 });
    }
    K.add(rbox(0.1, 0.014, 0.045, 0.004, s * 0.22, 0.375, -0.08), M.steel); for (let i = 0; i < 4; i++) K.add(rbox(0.008, 0.012, 0.045, 0.002, s * (0.18 + i * 0.025), 0.386, -0.08), M.steel);
  }
  const tank = dent(loft([[0.33, 0, 0.88, 0.06, 0.04, 0.75], [0.24, 0, 0.9, 0.115, 0.07, 0.68], [0.08, 0, 0.88, 0.12, 0.072, 0.68], [-0.04, 0, 0.86, 0.09, 0.05, 0.75]], { seg: 30, sub: 6 }), number, 0.004, 12, [[0.08, 0.95, 0.12, 0.045, 0.014]]), ts = new Skin([tank]);
  ts.patch(K, X.leather, [-0.05, 1.3, 0.12], [0, -1, 0], 0.03, 0.34, 0, { nu: 3, nv: 20, chop: 0 }).patch(K, X.plate, [0.25, 1.05, 0.05], [-1, -0.8, 0], 0.08, 0.06, 0.2, { bolt: X.bolt, seed: 3 }); K.add(tank, P);
  K.add(turn([[0.034, 0], [0.036, 0.02], [0.03, 0.026], [0.001, 0.026]], 10, 'y').translate(0.02, 0.968, 0.18), X.rusty);
  K.add(dent(loft([[0.12, 0, 0.925, 0.05, 0.02, 0.8], [0.0, 0, 0.9, 0.09, 0.05, 0.75], [-0.3, 0, 0.87, 0.115, 0.05, 0.72], [-0.6, 0, 0.9, 0.11, 0.045, 0.72], [-0.68, 0, 0.915, 0.09, 0.025, 0.8]], { seg: 24, sub: 6 }), number, 0.005, 18), M.seat);
  for (const z of [-0.18, -0.38, -0.53]) K.add(loft([[z, 0, 0.885, 0.117, 0.053, 0.72], [z - 0.045, 0, 0.885, 0.117, 0.053, 0.72]], { seg: 20, sub: 1 }), X.tape);
  K.add(thick(dent(cut(sheet((u, v) => { const s = u * 2 - 1, w = 0.115 - v * 0.03; return [s * w, 0.9 + v * 0.1 - Math.pow(v, 3) * 0.02 - Math.pow(Math.abs(s), 2.5) * 0.045, -0.6 - v * 0.44]; }, 14, 16), (x, y, z) => z + 0.94 + (noise3(x * 40, 8, number) - 0.5) * 0.08), number + 2, 0.004, 13)), P);
  // rebar rack and a roll
  for (const s of [1, -1]) { K.add(tube([[s * 0.09, 0.84, -0.5], [s * 0.115, 0.95, -0.62], [s * 0.115, 0.995, -0.94]], (t) => 0.0065 + 0.0008 * Math.sin(t * 260), 60, 6), X.rusty); } for (const z of [-0.7, -0.8, -0.92]) K.add(rod([-0.115, 0.975 + (-0.7 - z) * 0.07, z], [0.115, 0.975 + (-0.7 - z) * 0.07, z], 0.0055, 6), X.rusty);
  if (!R.bare) { bedroll(K, 0, 1.05, -0.79, 0.34, 0.062, number); }
  K.add(rbox(0.075, 0.028, 0.02, 0.006, 0, 0.955, -0.95, 0.2), M.dark); K.add(rbox(0.06, 0.02, 0.012, 0.004, 0, 0.955, -0.963, 0.2), M.tail);
  lump(K, M, { y: 0.44, z: 0.02, tilt: 0.12 }); podFilter(K, -0.11, 0.62, -0.1, -1);
  K.add(thick(dent(sheet((u, v) => { const a = (u * 2 - 1) * 1.1; return [Math.sin(a) * 0.14, 0.275 - Math.cos(a) * 0.05 + Math.pow(1 - v, 3) * 0.12, 0.25 - v * 0.4]; }, 14, 12), 5, 0.006, 15), 0.005), X.plate);
  drive(K, W, M, { f: M.steel, x: 0.08 });
  const pipe = [[0.03, 0.6, 0.12], [0.06, 0.54, 0.26], [0.13, 0.4, 0.3], [0.165, 0.42, 0.14], [0.155, 0.58, 0.0], [0.145, 0.68, -0.18], [0.14, 0.72, -0.34]];
  K.add(dent(tube(pipe, (t) => 0.02 + 0.043 * Math.pow(Math.sin(Math.min(1, t * 1.12) * Math.PI), 1.5) + (Math.abs((t * 9) % 1 - 0.5) > 0.47 ? 0.002 : 0), 80, 14), number, 0.004, 16), X.rusty); clampOn(K, pipe, 0.021, 0.02); clampOn(K, pipe, 0.024, 0.93);
  const can = [[0.142, 0.727, -0.33], [0.142, 0.768, -0.62]]; wrapped(K, can, 0.036, 16, 60);
  { // the end of the can: a cap black with soot, the pipe out of it, and the soot it has blown forward over the wrap
    const soot = fin(0x0b0a09, 0.96, 0, 0.02), T = (d) => [0.142, 0.768 + d * 0.14, -0.62 - d * 0.99], tilt = (g, d) => g.rotateX(Math.PI - 0.1404).translate(...T(d));
    K.add(tilt(turn([[0.0375, -0.085], [0.0392, -0.07], [0.0398, -0.004], [0.036, 0.004], [0.0235, 0.012], [0.0235, 0.002]], 20, 'z'), 0), { ...soot, c: (x, y, z) => mix(0x2b231b, 0x0b0a09, Math.min(1, Math.max(0, (-0.53 - z) / 0.05 + (noise3(x * 60, y * 60, z * 40) - 0.5) * 0.7))) });
    K.add(tilt(turn([[0.0185, -0.01], [0.021, 0.0], [0.021, 0.058], [0.0225, 0.062], [0.0225, 0.067], [0.0165, 0.066], [0.016, 0.0], [0.001, -0.004]], 18, 'z'), 0), soot);
  }
  S.add(tube([[-0.36, 1.05, 0.36], [-0.22, 1.07, 0.4], [-0.09, 1.07, 0.42], [0, 1.065, 0.42], [0.09, 1.07, 0.42], [0.22, 1.07, 0.4], [0.36, 1.05, 0.36]], 0.0125, 24, 8), M.steel);
  S.add(tube([[-0.14, 1.12, 0.415], [0, 1.12, 0.417], [0.14, 1.12, 0.415]], (t) => 0.019 + 0.003 * ((t * 9) % 1), 50, 9), X.wrap);
  const bow = new THREE.CatmullRomCurve3([[0.39, 0.35], [0.396, 0.415], [0.376, 0.456], [0.312, 0.472], [0.247, 0.464], [0.213, 0.44], [0.203, 0.41]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  for (const s of [1, -1]) {
    S.add(rod([s * 0.1, 1.07, 0.42], [s * 0.14, 1.12, 0.415], 0.009, 6), M.steel); S.add(tube([[s * 0.25, 1.067, 0.39], [s * 0.31, 1.059, 0.375], [s * 0.37, 1.049, 0.357]], (t) => 0.0165 + 0.003 * ((t * 10) % 1), 44, 9), X.leather);
    S.add(thick(dent(cut(sheet((u, v) => { const b = bow.getPoint(u); return [s * (0.3 + (b.x - 0.3) * 1.09), 1.12 - v * 0.125, 0.4 + (b.z - 0.4) * 1.25 - 0.01 * v * v]; }, 22, 8), (x, y) => (s === q ? 1 : 0.1) * 0.2 + y - 1.03 - (noise3(x * 30, 2, 2) - 0.5) * 0.03), s + 9, 0.004, 16)), s === q ? P : X.plate);
    { // it goes round the knuckles on a flat bar of its own, from the end of the handlebar to a clamp inside the grip
      const g = (t, y) => { const b = bow.getPoint(t); return [s * b.x, y, b.z]; }; S.add(tube([0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((t) => g(t, 1.05 + t * 0.019)), 0.0062, 30, 7), M.steel);
      S.add(rod([s * 0.366, 1.05, 0.358], [s * 0.392, 1.047, 0.35], 0.0165, 12), M.dark); S.add(rbox(0.026, 0.036, 0.05, 0.006, s * 0.203, 1.069, 0.412), M.dark); for (const t of [0.34, 0.68]) S.add(stud(0.008, 0.014).rotateX(HP).translate(...g(t, 1.05 + t * 0.019).map((a, i) => (i === 2 ? a + 0.014 : a))), X.bolt);
    }
    cable(K, M, [[s * 0.2, 1.07, 0.43], [s * 0.15, 1.0, 0.56], [s * 0.13, 0.8, 0.56], [s * 0.09, 0.42, 0.62]]);
  }
  loom(S, [0.02, 0.85, 0.575], [0.05, 1.05, 0.425], number, 3, 0.02); loom(K, [-0.05, 0.84, 0.36], [-0.12, 0.5, 0.05], number + 3, 4, 0.05);
  const nm = numberMat(number, true); decal(R.steer, nm, 0.14, 0, 1.012, 0.5485, -0.4, 0);
  numPlate(K, grp, nm, [0.19, 0.83, -0.42], 1, fin(0x8f866f, 0.65, 0.1, 0.4, 0, 1), 0.2, 0.17, number + 41, 0.06);
  if (number % 3) { numPlate(K, grp, nm, [-0.15, 0.8, -0.36], -1, odd, 0.19, 0.17, number + 43, -0.08); jerry(K, [-0.19, 0.72, -0.62, 0.05, 0, 0], fin(0x565b42, 0.7, 0.05, 0.45, 0, 1), 0.085, 0.22, 0.17); carrier(K, M); } else numPlate(K, grp, nm, [-0.15, 0.78, -0.42], -1, X.plate, 0.22, 0.18, number + 43, -0.08);
}

export function crossBike({ raked, wire }) {
  const wf = 0.72, r = 0.32, wheel = (mat, M, w) => wire(mat, M, r, w, { discs: 1, rim: M.dark, wall: 0.075, knobs: true });
  return { cross: {
    rig: { ...raked({ wf, wr: -0.68, rf: r, rr: r, rake: RAKE, armP: [0, 0.41, -0.22], sag: 0.05, maxF: 0.13, maxR: 0.12, maxSteer: 0.7 }), pivot: new THREE.Vector3(0, 0.9, wf - 0.58 * Math.tan(RAKE) - 0.03) }, build: buildCross, tail: [0, 0.96, -0.92], rack: [1.125, -0.90, [0.115, 0.975, -0.78]], discs: [0.06, 0.066, 0.86], oneDisc: true, leg: 0.128,
    wheels: (mat, M) => [wheel(mat, M, 0.1), wheel(mat, M, 0.135)], lamps: [[0, 0.838, 0.685]], room: 1.08,
  } };
}
