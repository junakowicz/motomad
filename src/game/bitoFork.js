import { CLS } from './finish.js';
import { graded, of, FIN, mul, mix, clamp, vec, TAU } from './bitoCast.js';
import { comb, fan, strip } from './bitoComb.js';
import { LOT, soft, roll, sst, net, sweep, oval } from './bitoSkin.js';

// ---------------------------------------------------------------------------
// The front of VERSION TEN (bitoTen.js). A blade on each side, one piece and one width from the axle to the hand:
// a hand and a half broad, thin at its front edge, and that edge is one straight line from beside the axle to the
// corner at the top. There the blade is folded outwards like a sheet, round a line that lies nearly level, and lies
// flat, a wing: that is the handlebar. At its end the sheet is folded down, an end plate, and once more, and comes back
// inwards as a second wing under the first, and there it flows into the blade it came from: one loop of the same skin. Both wings look
// down a little in front, so the wind presses the wheel on the road. The hands are between them, on a bar from the
// blade to the end plate; over the knuckles a long opening is cut into the upper wing. What is one piece
// cannot slide, so the axle does: it sits in a block that runs up and down in a slot at the foot of the blade,
// on a rod that goes up into it. One broad crown holds the two of them on the neck of the hull.
//   way(s)   the fold and the loop seen along their axis: s metres on from where the fold begins
//   at(v)    the sheet v metres along it from the axle: its middle, which way is out and which ahead, how wide, how thick; pt(q, h): q ahead of its middle, h out of it
//   slot     the slot in its foot; gap: the opening in the upper wing
//   blade()  crown() hand()   what turns with the bars: left side, bitoTen.js turns it over
//   block()  what slides with the wheel
//   lights() the light: cells of the comb, as wide as a thumb is long, pressed into the front of the mudguard
// ---------------------------------------------------------------------------
const OUT = [1, 0, 0], E = 0.8;

export function forkOf(RIG) {
  const ax = [0, Math.cos(RIG.rake), -Math.sin(RIG.rake)], fw = [0, -ax[2], ax[1]], leg = (v, f = 0, x = 0) => [x, RIG.rf + ax[1] * v + fw[1] * f, RIG.wf + ax[2] * v + fw[2] * f], stem = (t, f = 0, x = 0) => leg(t, f - 0.02 * ax[1], x); // on the leg, over the axle; on the axis it turns round
  const LOW = -0.069, W0 = 0.0775, X0 = 0.1115, X1 = 0.1330, STEEP = 0.09875, soften = Math.atan(STEEP), lean = RIG.rake + soften, WL = W0 / Math.cos(soften); // half its width; how far out it is beside the axle, and where the fold begins; how much steeper than the way it slides its edges lie
  const edge = soft([[-0.3, 0.0775 + 0.04 * STEEP], [-0.02, 0.0775 + 0.04 * STEEP], [1.2, 0.0775 - 1.18 * STEEP]], 0.03), deep = soft([[-0.3, 0.0180], [0.10, 0.0178], [0.32, 0.0162], [0.50, 0.0142], [0.62, 0.0126], [1.2, 0.0120]], 0.03); // how far ahead of the axle its front edge is: a straight line; half its thickness
  // the sheet, still flat: its middle, and which way it is cut across: down there square to the way the axle slides, from VB on square to its edges
  const VB = 0.46, along = [0, Math.cos(lean), -Math.sin(lean)], cross = (v) => { const g = mix(RIG.rake, lean, sst(0.24, VB, v)); return [0, Math.sin(g), Math.cos(g)]; }, c0 = leg(VB, edge(VB) - WL), line = (v) => (v <= VB ? leg(v, edge(v) - WL) : vec.add(c0, along, v - VB)), broad = (v) => W0 / Math.cos(lean - mix(RIG.rake, lean, sst(0.24, VB, v)));
  // the fold: round a line that falls a little towards the front (k), as tight as a thumb is thick. The upper wing lies so high that its back edge is at HIGH, WIDE from the middle
  const HIGH = 0.8830, WIDE = 0.2175, BACK = W0 - 0.0150, RF = 0.040, A0 = 0.042, A1 = 1.697, tilt = -0.055, k = [0, Math.sin(tilt), Math.cos(tilt)], u = [0, k[2], -k[1]], FL = RF * (A1 - A0), go = (a) => RF * (Math.cos(A0) - Math.cos(a)), rise = (a) => RF * (Math.sin(a) - Math.sin(A0));
  const H1 = FL + (WIDE - X1 - go(A1)) / Math.sin(A1), q0 = vec.add(c0, cross(VB), -BACK), per = vec.dot(along, k) / vec.dot(along, u), H0 = (HIGH - u[1] * (rise(A1) + (H1 - FL) * Math.cos(A1)) - k[1] * (vec.dot(q0, k) + (H1 - vec.dot(q0, u)) * per)) / (u[1] + k[1] * per), out = (X1 - X0) / (H0 - vec.dot(leg(0), u));
  // the loop: out to the end plate, down it, back in. GAP: from the middle of one wing to the middle of the other; FAR: how far out the plate is; ROOT: where the lower wing ends, inside the blade
  const GAP = 0.125, FAR = 0.3900, ROOT = 0.1300, RT = 0.030, A2 = Math.PI + 0.05, A3 = A1 + Math.PI, legs = [[FL, A0, A1]], X = (R, a, b) => R * (Math.cos(a) - Math.cos(b)), Yy = (R, a, b) => R * (Math.sin(b) - Math.sin(a));
  { const L1 = (FAR - X(RT, A1, Math.PI) - X1 - go(A1)) / Math.sin(A1), dx = X(RT, A1, A2) + X(RT, A2, A3), dy = Yy(RT, A1, A2) + Yy(RT, A2, A3), L2 = (GAP - dx * Math.cos(A1) + dy * Math.sin(A1)) / (Math.sin(A2) * Math.cos(A1) - Math.cos(A2) * Math.sin(A1)); legs.push([L1, A1, A1], [RT * (A2 - A1), A1, A2], [L2, A2, A2], [RT * (A3 - A2), A2, A3], [0.30, A3, A3]); }
  const way = (s) => { if (s < 0) return [Math.max(X0, X1 + s * out), s, 0]; let x = X1, y = 0; for (const [i, [l, a, b]] of legs.entries()) { const d = i === legs.length - 1 ? s : Math.min(s, l), g = a + ((b - a) * d) / l; if (a === b) { x += Math.sin(a) * d; y += Math.cos(a) * d; } else { const R = l / (b - a); x += X(R, a, g); y += Yy(R, a, g); } if (d === s) return [x, y, g]; s -= l; } return [x, y, A3]; };
  const S1 = legs[0][0] + legs[1][0], S2 = S1 + legs[2][0], S3 = S2 + legs[3][0], S4 = S3 + legs[4][0], S5 = S4 + (way(S4)[0] - ROOT) / -Math.sin(A3); // where the upper wing ends, the plate begins and ends, the lower wing begins, and ends
  // its two edges, ahead along k. The sheet is swept back as it goes out; the plate is a little shorter, and the lower wing comes forward again and, near the blade, closes up with its back edge
  const su = vec.dot(along, u), hs = W0 * vec.dot(cross(1), u), sm = (v) => vec.dot(c0, u) - H0 + (v - VB) * su, vm = (s) => VB + (s + H0 - vec.dot(c0, u)) / su, kc = (s) => vec.dot(c0, k) + (s + H0 - vec.dot(c0, u)) * per, hk = W0 * vec.dot(cross(1), k) - hs * per, SWEEP = 0.47, less = soft([[-1, 0], [FL * 0.4, 0], [S1, (S1 - FL * 0.4) * (-per - SWEEP)], [S1 + 1, (S1 - FL * 0.4) * (-per - SWEEP)]], 0.03);
  const over = (s) => kc(Math.min(s, S1)) + less(Math.min(s, S1)), side = (s) => [kc(s) + hk, kc(s) - hk], root = side(way(S5)[1]), Kf = soft([[-0.5, 0], [S1 - 0.090, 0], [S1, -0.040], [S2, -0.052], [S3, -0.026], [S4, -0.018], [S4 + 0.055, 0.030], [S5 - 0.090, -0.004 + (S5 - 0.090 - S4) * 0.50], [S5 - 0.030, root[0] - 0.054 - over(S1) - hk], [S5 + 0.1, root[0] - 0.050 - over(S1) - hk]], 0.030), Kb = soft([[-0.5, 0], [S1 - 0.040, 0], [S1, 0.006], [S2, 0.016], [S3, 0.040], [S4, 0.046], [S5 - 0.085, 0.040 + (S5 - 0.085 - S4) * 0.44], [S5 - 0.018, root[1] + 0.010 - over(S1) + hk], [S5 + 0.1, root[1] + 0.014 - over(S1) + hk]], 0.022), kf = (s) => over(s) + hk + Kf(s), kb = (s) => over(s) - hk + Kb(s);
  const sheet = (p) => vec.dot(p, u) - H0, put = (s, K, h = 0) => { const [x, y, a] = way(s); return vec.add(vec.add([x + Math.cos(a) * h, 0, 0], k, K), u, H0 + y - Math.sin(a) * h); }; // a point of the sheet, folded
  const FILLET = 0.030, wing = (s) => (s < S2 ? 1 : mix(1, 0.86, sst(S2, S4, s))), near = (s) => (s < S4 ? 9 : Math.max(0, way(s)[0] - ROOT - 0.0100)), flare = (s) => { const x = near(s) + 0.0035; return x > FILLET ? 0 : FILLET - Math.sqrt(FILLET ** 2 - (FILLET - x) ** 2); };
  const at = (v) => { const low = v < VB, c = line(v), w = cross(v), s0 = sm(v), t = low ? 0 : 1 - sst(FL + 0.01, S1 - 0.012, s0), a = s0 + hs * t, b = s0 - hs * t, Ka = low ? 0 : kf(a), Kz = low ? 0 : kb(b), tip = per * (1 - sst(0, 0.045, near(s0))), W = low ? broad(v) : Math.hypot(a - b, Ka - Kz) / 2, pt = low ? (q, h = 0) => { const p = vec.add(c, w, q); return put(sheet(p), vec.dot(p, k), h); } : (q, h = 0) => { const e = (q / W + 1) / 2; return put(mix(b, a, e), mix(Kz, Ka, e) + h * tip, h); }, o = pt(0), n = pt(0, 0.001);
    return { v, o, pt, a: vec.unit(vec.sub(n, o)), b: vec.unit(vec.sub(pt(0.001), pt(-0.001))), f: v < 0.2 ? edge(v) - WL : 0, W: W * roll((v - LOW) / 0.060, 2.1), D: deep(Math.min(v, 0.7)) * wing(s0) * roll((v - LOW) / 0.022, 2.2) + flare(s0) }; }; // f: ahead of what its middle is: of the axle down there
  // what the hand is on: from the blade to the end plate, midway between the wings. mid(x, z): a point there
  const mid = (x, K) => { const l = (x - X1 - go(A1) - Math.cos(A1) * GAP / 2) / Math.sin(A1); return vec.add(vec.add([x, 0, 0], k, K), u, H0 + rise(A1) + l * Math.cos(A1) - Math.sin(A1) * GAP / 2); }, zat = (x, z) => { let K = 0; for (let i = 0; i < 6; i++) K += (z - mid(x, K)[2]) / k[2]; return mid(x, K); }, B0 = zat(0.1360, 0.4050), B1 = zat(FAR - 0.004, 0.2950), hold = vec.unit(vec.sub(B1, B0)), G0 = 0.0820, long = 0.1350, g0 = vec.add(B0, hold, G0), g1 = vec.add(g0, hold, long), flat = vec.unit(vec.sub(k, hold.map((q) => q * vec.dot(k, hold)))); // its two ends, along it, which way is ahead of it
  const thick = (S, q) => { const u = clamp(q / S.W, -1, 1); return S.D * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2 / E)), E / 2) * (u > 0 ? 1 - 0.42 * u * u : 1); }; // half of it, q ahead of its middle: least in front, that is the edge
  const face = (v, f) => { const S = at(v); return S.pt(f - S.f, thick(S, f - S.f))[0]; }; // its outside beside the wheel

  // the slot: a long hole with round ends, r at its edge. rows: how far in, how deep
  const slot = { r: 0.0215, a: -0.029, b: 0.065 }, round = (d, h, m) => { const P = []; for (const [c, a0] of [[slot.b, 0], [slot.a, Math.PI]]) for (let i = 0; i <= m; i++) { const a = a0 + (i / m) * Math.PI, r = slot.r - d, f = Math.cos(a) * r, v = c + Math.sin(a) * r; P.push([f, v, h]); } return P; }, spot = ([f, v, h], w) => leg(v, f, (w ?? face(v, f)) - h);

  // the opening in the wing: [ahead of its middle, along it, which way the hole is], d further out than what one sees. Behind it a strip is left, and the bar is under it
  const gap = (n, d) => { const y0 = -0.0500 - d, y1 = 0.0150 + d, v0 = vm(FL + 0.056) - d, v1 = vm(S1 - 0.019) + d, P = []; [[y1, v1, 0.022], [y0, v1, 0.014], [y0, v0, 0.014], [y1, v0, 0.026]].forEach(([f, v, r0], k) => { const r = r0 + d, cf = f + (f === y1 ? -r : r), cv = v + (v === v1 ? -r : r); for (let i = 0; i <= n; i++) { const a = ((k + i / n) * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); P.push([cf + c * r, cv + s * r, -c, -s]); } }); return P; }, ROLL = 0.010;

  function blade(T, gun) {
    const lite = graded(), even = (a, b, n) => Array.from({ length: n }, (_, i) => vm(mix(a, b, (i + 1) / n))), root = (d) => vm(S5 - d);
    const V = lite ? [LOW + 0.002, -0.058, -0.035, 0.02, 0.16, 0.34, vm(-hs), ...even(-hs, FL + hs, 4), vm(mix(FL, S1, 0.75)), vm(S1), ...even(S1, S2, 2), vm(S3), ...even(S3, S4, 2), root(0.09), root(0.030), root(0.012), root(0)]
      : [LOW + 0.0012, LOW + 0.005, -0.056, -0.040, -0.015, 0.02, 0.06, 0.10, 0.17, 0.24, 0.31, 0.38, 0.45, vm(-hs - 0.004), ...even(-hs - 0.004, FL + hs + 0.004, 20), ...even(FL + hs + 0.004, S1, 7), ...even(S1, S2, 6), vm(mix(S2, S3, 0.5)), vm(S3), ...even(S3, S4, 6), ...even(S4, S5 - 0.052, 6), ...[0.044, 0.037, 0.030, 0.024, 0.019, 0.0155, 0.0130, 0.0115, 0.006, 0].map(root)];
    const S = V.map(at), n = lite ? 10 : 16, sec = Array.from({ length: n }, (_, j) => { const t = ((j + 0.5) / n) * TAU, s = Math.sin(t); return [Math.sign(s) * Math.pow(Math.abs(s), E), Math.cos(t) > 0 ? 1 : -1]; }), L = S.map((s) => sec.map(([u, k]) => s.pt(u * s.W, k * thick(s, u * s.W)))), m = lite ? 4 : 9, open = gap(lite ? 1 : 5, ROLL);
    const G = comb(() => OUT, [], 1, [round(-0.0030, 0, m).map(([f, v]) => [f, v]), ...[0, 10].map((h) => open.map(([f, v]) => [f + h, v]))]), mine = new Map(L.flatMap((l, i) => l.map((p) => [p, S[i].o]))), inside = (p) => mine.get(p); // every point looks away from the middle of its own section: another part of the loop may be nearer
    net(T, L.length - 1, n, (i, j) => L[i][j % n], inside, gun, { ring: true, lot: LOT, tol: 0.0006, bend: 0.005, x: (i, j) => (sec[j % n][0] > 0.98 ? 0.5 : -0.1), G, uv: (p, i, j) => [S[i].f + sec[j % n][0] * S[i].W + (sec[j % n][1] > 0 ? 0 : 10), S[i].v] });
    fan(T, L[0].map((p) => T.v(...p, ...ax.map((v) => -v), gun.c, gun, 0.5, LOT)));
    // round the opening one face rolls over into the other
    { const K = lite ? 2 : 4, R = Array.from({ length: K + 1 }, (_, k) => { const t = (k / K) * Math.PI, c = Math.cos(t), d = Math.sin(t); return open.map(([f, v, x, y]) => { const s = at(v), h = thick(s, f), z = at(v + y * d * ROLL), e = vec.unit(vec.sub(at(v + 0.001).pt(f), at(v - 0.001).pt(f))); return T.v(...z.pt(f + x * d * ROLL, c * h), ...vec.unit(vec.add(vec.add(vec.add([0, 0, 0], s.a, c), s.b, x * d), e, y * d)), gun.c, gun, 0.2 + 0.4 * d, LOT); }); }); for (let k = 0; k < K; k++) strip(T, R[k], R[k + 1], true); }
    // the edge of the slot rolls inwards; the block runs on two strips of bronze
    const inn = ([f, v]) => { const c = clamp(v, slot.a, slot.b), l = Math.hypot(f, v - c) || 1; return [0, 1, 2].map((i) => (-f * fw[i] + (c - v) * ax[i]) / l); }, rows = lite ? [[-0.0030, -0.0002, 0], [0.0016, 0.0030, 0.6], [0.0024, 0.0220, 1]] : [[-0.0030, -0.0002, 0], [-0.0006, 0.0002, 0.25], [0.0014, 0.0016, 0.62], [0.0024, 0.0044, 0.95], [0.0024, 0.0090, 1]];
    const R = rows.map(([d, h, k], i) => round(d, h, m).map((q) => T.v(...spot(q), ...vec.unit(vec.add(OUT.map((v) => v * (1 - k)), inn(q), k)), mul(gun.c, [1, 1, 0.95, 0.7, 0.45][i]), gun, [0, 0.3, 0.92, 0.5, 0][i], LOT)));
    for (let k = 0; k + 1 < R.length; k++) strip(T, R[k], R[k + 1], true);
    const deepest = X0 - 0.0050, wall = (d, x, f, c) => round(d, 0, m).map((q) => T.v(...spot(q, x), ...inn(q), c, f)), SLIDE = { ...FIN.bronze, c: mul(FIN.bronze.c, 0.55) };
    if (!lite) strip(T, wall(0.0024, face(0.02, 0.019) - 0.0086, SLIDE, SLIDE.c), wall(0.0024, deepest, SLIDE, mul(SLIDE.c, 0.35)), true);
    fan(T, round(0.0024, 0, m).map((q) => T.v(...spot(q, deepest), ...OUT, FIN.dark.c.map((v) => v * 0.16), FIN.dark)));
  }
  // slides: the block, the end of the axle in it, the rod over it
  function block(T) {
    T.tile(leg(0, 0, X0 + 0.0035), OUT, ax, [0.0190, 0.0440, 0.0365], 0.0150, FIN.dark, { n: 3, b: 0.0020 });
    T.lathe([[0.0128, 0], [0.0128, 0.0028], [0.0112, 0.0044], [0.0066, 0.0044], [0.0060, 0.0014], [0.0001, 0.0014]], leg(0, 0, X0 + 0.0127), OUT, FIN.mill, 20); T.bar(leg(0.015, 0, X0 + 0.002), leg(0.150, 0, X0 + 0.001), 0.0058, FIN.chrome, 9, false);
  }
  // the stem, and one crown on its foot, low between the blades and as high as a hand is broad: its arms run out into them. More it does not need, the blades are stiff enough to stand on it alone, so there is nothing above it
  const CROWN = 0.4750, TOP = 0.4995;
  function crown(T, gun) {
    T.bar(stem(CROWN - 0.050), stem(CROWN), 0.0165, FIN.steel, 14, false); T.lathe([[0.0305, -0.0420], [0.0322, -0.0380], [0.0322, -0.0275], [0.0300, -0.0240]], stem(CROWN), ax, FIN.dark, 26); T.lathe([[0.0300, 0.0225], [0.0295, 0.0290], [0.0270, 0.0318], [0.0190, 0.0326], [0.0185, 0.0310], [0.0120, 0.0310]], stem(CROWN), ax, { ...gun, x: -0.1 }, 26); T.lathe([[0.0125, 0.0300], [0.0125, 0.0365], [0.0110, 0.0380], [0.0060, 0.0380], [0.0055, 0.0350], [0.0001, 0.0350]], stem(CROWN), ax, FIN.steel, 6); // the bearing it stands on, the cap, the nut
    const at = [[0, 0.0225, 0.0430, 0, 0.0010], [0.030, 0.0222, 0.0425, -0.0010, 0.0010], [0.060, 0.0236, 0.0420, -0.0050, 0.0004], [0.088, 0.0300, 0.0465, -0.0120, -0.0012], [0.108, 0.0420, 0.0545, -0.0185, -0.0030], [0.1240, 0.0590, 0.0630, -0.0228, -0.0050]] /* across, half its height, half its depth, forward, up */, all = [...at.slice(1).reverse().map(([x, ...r]) => [-x, ...r]), ...at];
    sweep(T, all.map(([x, h, q, f, o]) => oval(stem(CROWN + o, f, x), ax, h, fw, q, graded() ? 6 : 20, 0.76)), gun, { smooth: 4, caps: [false, false], x: -0.1 });
  }
  // what the hand is on: a bar with rubber round it, collars where it goes into the skin, the lever in front of it, a switch for the thumb
  function hand(T) {
    const up = vec.unit(vec.cross(flat, hold)), on = (t, f, h) => vec.add(vec.add(vec.add(B0, hold, t), flat, f), up, h), all = vec.len(vec.sub(B1, B0)), bar = { ...FIN.steel, c: mul(FIN.steel.c, 0.55) };
    T.bar(B0, B1, 0.0096, FIN.dark, 14, false); for (const [t, s] of [[0.0125, 1], [all - 0.0070, -1]]) T.lathe([[0.0175, -0.0060], [0.0165, 0.0030], [0.0096, 0.0060]], on(t, 0, 0), hold.map((q) => q * s), FIN.dark, 18);
    const pr = [[0.0096, -0.0040], [0.0190, -0.0026], [0.0190, 0.0020], [0.0172, 0.0046]]; for (let i = 0; i < 7; i++) { const k = (long - 0.016) / 7, t = 0.009 + i * k; pr.push([0.0171, t + k * 0.34], [0.0160, t + k * 0.86]); } pr.push([0.0188, long - 0.004], [0.0188, long + 0.001], [0.0096, long + 0.002]); T.lathe(pr, g0, hold, of(CLS.RUBBER, 0x1d1b19, 0.74), 22);
    const q = G0 - 0.024, p0 = on(q, 0.034, 0), p3 = on(G0 + long * 0.90, 0.050, -0.004); T.lathe([[0.0100, -0.0100], [0.0165, -0.0092], [0.0165, 0.0092], [0.0100, 0.0100]], on(q, 0, 0), hold, FIN.dark, 16); T.tile(on(q, 0.0200, 0), up, hold, [0.0130, 0.0165, 0.0320], 0.0040, FIN.dark, { n: 1, b: 0.0014 }); // a clamp on the bar, and the pin the lever turns on
    T.lathe([[0.0001, -0.0092], [0.0070, -0.0088], [0.0070, 0.0088], [0.0001, 0.0092]], p0, up, bar, 14); T.pipe([p0, on(G0 - 0.004, 0.043, -0.001), on(G0 + 0.030, 0.050, -0.003), on(G0 + long * 0.62, 0.047, -0.004), p3], (t) => 0.0064 - 0.0022 * t, bar, { seg: 10, n: 7, flat: 0.55, cap: true, ref: up }); T.lathe([[0.0001, -0.0060], [0.0042, -0.0042], [0.0060, 0], [0.0042, 0.0042], [0.0001, 0.0060]], p3, hold, bar, 10);
    T.tile(on(G0 - 0.0440, -0.0030, 0.0020), vec.unit(vec.add(up, flat, -0.6)), hold, [0.0330, 0.0170, 0.0300], 0.0055, FIN.plastic, { n: 1, b: 0.0015 }); T.tile(on(G0 - 0.0440, -0.0125, 0.0165), vec.unit(vec.add(up, flat, -0.6)), hold, [0.0050, 0.0080, 0.0100], 0.0020, of(CLS.POLY, 0x6e2a1c, 0.45), { n: 1, b: 0.0008 });
  }

  // ---- the light. It lies on the guard's own curve: u across it, v along it, both in metres. t: the tyre's section (c, R), gap: how far out the sheet is
  const FROM = 0.80, TO = 1.66, RISE = 0.0100, K = 0.30; // from facing up and ahead to a hand above the lower edge; how much the guard swells there, so that the light has room over the tyre; size of the cells
  const lift = (a, u) => RISE * sst(FROM - 0.38, FROM + 0.02, a) * (1 - sst(TO + 0.01, TO + 0.20, a)) * (1 - sst(0.026, 0.082, Math.abs(u)));
  function lights(t, gap) {
    const R = t.R + gap, rv = t.c + R + RISE, on = (u, v) => { const a = v / rv, q = u / R, r = t.c + R * Math.cos(q) + lift(a, u) * 1; return [R * Math.sin(q), RIG.rf + Math.cos(a) * r, RIG.wf + Math.sin(a) * r]; }, pitch = 0.108 * K, row = pitch * 0.8660254, n = Math.floor(((TO - FROM) * rv) / row), cells = [];
    for (let i = 0; i <= n; i++) { const three = i % 2 === 0, end = Math.min(i, n - i), v = (FROM + TO) * 0.5 * rv + (i - n / 2) * row; for (const u of three ? [-1, 0, 1] : [-1.5, -0.5, 0.5, 1.5]) { const q = Math.abs(u), lit = q > 1.2 || end === 0 ? 0 : [1, 0.92, 0.5][q * 2]; if (end < 2 && q > 0.6 && !lit) continue; cells.push([u * pitch, v, { lit, deep: lit ? 0.0080 : 0.0024 }]); } } // brightest in the middle; the last ones on every side have a bottom of steel
    const G = comb(on, cells, K); for (const q of G.cells) /* comb() is made for the left flank of the hull, where outwards is left. Here it is away from the axle */ if (vec.dot(q.n, vec.sub(q.o, [0, RIG.rf, RIG.wf])) < 0) q.n = q.n.map((v) => -v); return { G, uv: (u, a) => [u, a * rv], lift: (a, u) => lift(a, u), R };
  }
  const WARM = [1.0, 0.86, 0.66];
  function glow(T, G, gun, light = 1.15) {
    for (const { rim, o, n, pan } of G.cells) { const flat = (d) => vec.add(d, n, -vec.dot(d, n)), m = rim.length, few = m > 6 ? rim.filter((_, i) => !(i & 1)).map((p, i) => vec.lerp(p, rim[i * 2 + 1], 0.5)) : rim, six = few.length, ring = (s, h, level, N, c, f, x, R = few) => R.map((p) => { const d = vec.sub(p, o), q = vec.add(vec.add(o, level ? flat(d) : d, 1 - s / 0.015), n, -h), i = vec.unit(flat(d)).map((v) => -v); return T.v(...q, ...vec.unit(vec.add(n.map((v) => v * (1 - N)), i, N)), c, f, x, LOT); });
      const top = ring(-0.0008, 0.0006, false, 0.1, gun.c, gun, 0.4, rim), lip = ring(0.0010, 0.0010, false, 0.6, gun.c, gun, 0.92, rim), down = (a, b) => { if (a.length === b.length) strip(T, a, b, true); else for (let k = 0; k < six; k++) { const j = (k + 1) % six; fan(T, [a[k * 2], a[k * 2 + 1], b[k]]); fan(T, [a[k * 2 + 1], a[j * 2], b[j], b[k]]); } }; strip(T, top, lip, true);
      const e = light * pan.lit; if (!pan.lit) { const low = ring(0.0048, pan.deep, true, 0.35, mul(gun.c, 0.92), gun, -1); down(lip, low); fan(T, low); continue; }
      const HOT = of(CLS.NONE, WARM, 0.35, { e }), wall = { ...gun, e: 0.6 * e }, dim = { ...gun, e: 0 }, foot = ring(0.0034, pan.deep, true, 1, mul(WARM, 0.15), wall, -1); down(ring(0.0010, 0.0010, false, 0.9, mul(gun.c, 0.8), dim, -1, rim), foot);
      const edge = ring(0.0034, pan.deep, true, 0, mul(WARM, 0.09), HOT, 0), mid = ring(0.0085, pan.deep, true, 0, mul(WARM, 0.36), HOT, 0), c = T.v(...vec.add(o, n, -pan.deep), ...n, mul(WARM, 0.60), HOT, 0, LOT); strip(T, edge, mid, true); for (let k = 0; k < six; k++) fan(T, [c, mid[k], mid[(k + 1) % six]]); }
  }
  return { ax, fw, leg, stem, at, face, slot, blade, block, crown, hand, lights, glow, CROWN, TOP, FROM, TO, grip: [g0, g1], put, way, S: [S1, S2, S3, S4, S5], front: (v) => at(v).pt(at(v).W) };
}
