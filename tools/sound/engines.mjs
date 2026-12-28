// The ten petrol engines, worked out from what is in them: gas in the cylinders, valves (or ports) that let it out, the pipes as they
// are drawn on the bike, the hole at the end of them, the air the engine sucks in and the metal that rattles meanwhile.
//   node tools/sound/engines.mjs                bakes all ten (public/sfx/eng-<style>.mp3 and src/game/sfx/engines.js)
//   node tools/sound/engines.mjs saint [fat..]  only those
//   add --wav <folder> to get every loop as a wav as well, or --old to bake from engines-old.mjs what a machine had before (its `how` goes into engineAudio.js)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import OLD from './engines-old.mjs';
import { SR, ROOT, rng, clamp, mixv, biquad, onepole, dcblock, Delay, convolve, peak, rms, gain, fade, wav, pack } from './kit.mjs';

const TAU = Math.PI * 2, PA = 101325, RG = 287, GRID = 160; // loops are whole multiples of 160 samples, which is a whole number at 44100 too: loops that never drift apart

// ---- a pipe: rings as long as sound travels in one sample, each with its own width. Whatever changes width throws a part back
class Pipe {
  constructor(shape, c, loss) { // shape: [[metres from the valve, millimetres across]...]
    const L = shape.at(-1)[0], n = (this.n = Math.max(3, Math.round(L / (c / SR)))); this.A = new Float64Array(n); this.f = new Float64Array(n); this.b = new Float64Array(n); this.r = new Float64Array(n); this.g = 1 - loss;
    for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * L; let k = 1; while (k < shape.length - 1 && shape[k][0] < x) k++; const [x0, d0] = shape[k - 1], [x1, d1] = shape[k], d = mixv(d0, d1, x1 > x0 ? clamp((x - x0) / (x1 - x0), 0, 1) : 1) / 1000; this.A[i] = Math.PI * d * d / 4; }
    for (let i = 0; i < n - 1; i++) this.r[i] = (this.A[i] - this.A[i + 1]) / (this.A[i] + this.A[i + 1]);
  }
  step(left, right) { const { f, b, r, g, n } = this; let fi = f[0]; f[0] = left; for (let i = 0; i < n - 1; i++) { const d = r[i] * (fi - b[i + 1]), nf = (fi + d) * g; b[i] = (b[i + 1] + d) * g; fi = f[i + 1]; f[i + 1] = nf; } b[n - 1] = right; }
}
// a loud wave overtakes itself: the crest is hotter and runs faster than the foot, so a long pipe turns a push into a crack
function steepen(len, c, k, edge) { const d = new Delay(400), D = 60, push = k * len / c * SR * 0.86 / PA, a1 = onepole(edge), a2 = onepole(edge * 1.3); return (x) => { d.put(x); const a = d.get(D); return a2(a1(d.get(D - clamp(push * a, -45, 45)))); }; } // bends and rough walls keep it from becoming a needle
// the open end: long waves turn back upside down, short ones leave
function mouth(d, c, back) { const lp = onepole(0.42 * c / (Math.PI * d / 1000)); return (f) => -back * lp(f); }

// flow through a hole of k (area and all) between two pressures D0 apart, with a pipe of impedance Z on the far side; chokes at the speed of sound
function hole(K, D0, D, Z) { const a = 1 - D0 / D, b = Z / D; if (a + b * K <= 0) return K; const k2 = K * K, q = 1 + k2 * b * b, h = k2 * a * b, s = h * h + q * k2 * (1 - a * a); return s > 0 ? Math.max(0, (Math.sqrt(s) - h) / q) : 0; }

const bump = (x, a, b, p) => (x <= a || x >= b ? 0 : Math.sin(Math.PI * (x - a) / (b - a)) ** p);

// ---- one engine at one speed for a whole number of cycles. how: idle, pull (throttle open), over (throttle shut, the bike pushes the engine)
export function turn(E, rpm, how, secsWanted, seed, { trace, bangs } = {}) {
  const u = rng(seed), two = E.kind === 'two', P = two ? 360 : 720, cps = rpm / (two ? 60 : E.kind === 'rotary' ? 180 : 120), n = (rpm - E.rpm[0]) / (E.rpm[1] - E.rpm[0]);
  const N = Math.max(4, Math.round(secsWanted * cps)), L = Math.round(N / cps * SR / GRID) * GRID, W = Math.ceil(Math.max(two ? 1.6 : 0.42, 5 / cps) * SR / (L / N)) * Math.round(L / N), T = W + L, per = L / N;
  const load = how === 'pull' ? 1 : 0, fires = E.fires, C = fires.length;
  // how even the crank turns: a big single hangs on its compression, a four does not
  const lump = (E.lump || 0) * (E.rpm[0] / rpm) ** 1.6 * (how === 'over' ? 0.5 : 1), w = new Float64Array(1025); { let s = 0; for (let i = 0; i < 1024; i++) { let o = 1; for (const f of fires) o += lump * Math.sin(TAU * (i / 1024 - f / P - 0.03)); s += 1 / Math.max(0.25, o); w[i + 1] = s; } for (let i = 0; i <= 1024; i++) w[i] /= s; }
  const jit = Array.from({ length: N }, (_, k) => (k ? u.gauss() * (E.jitter || 0.004) * (how === 'pull' ? 1 : 2.2) * (1 + 2.5 * (1 - n) ** 4) : 0));
  const phi = new Float64Array(T), cyc = new Int32Array(T); { let k = -Math.round(W / per), j = 0; const at = (q) => (q + jit[((q % N) + N) % N]) * per + W; let a = at(k), z = at(k + 1); for (let i = 0; i < T; i++) { while (i >= z) { k++; a = z; z = at(k + 1); j = 0; } const x = clamp((i - a) / (z - a), 0, 0.999999); while (j < 1023 && w[j + 1] <= x) j++; phi[i] = (j + (x - w[j]) / (w[j + 1] - w[j])) / 1024 * P; cyc[i] = ((k % N) + N) % N; } }
  // how strong each single bang is, and how late: never twice the same, and at idle now and then none at all
  const how0 = how === 'pull' ? E.pull || {} : how === 'over' ? E.over || {} : E.idle || {}, cov = (how0.cov ?? (how === 'pull' ? 0.05 : how === 'idle' ? 0.16 : 0.4)) * (how === 'pull' ? 1 + 1.6 * (1 - n) ** 3 : 1), miss = how0.miss ?? (how === 'over' ? 0.6 : how === 'idle' ? 0.03 : 0);
  const str = fires.map((_, c) => { let was = 1; return Float64Array.from({ length: N }, () => { let s = u() < miss ? 0 : Math.max(0.1, 1 + cov * u.gauss() + (1 - was) * 0.3); if (two && how0.four && u() < how0.four * (1 - n)) s = was > 0.5 ? 0.12 * u() : 1.25; was = s; return s * (E.uneven?.[c] ?? 1) * (how === 'over' ? 0.5 : 1); }); });
  const late = fires.map(() => Float64Array.from({ length: N }, () => u.gauss() * (how === 'pull' ? 3 : 7))), wet = fires.map(() => Float64Array.from({ length: N }, () => (u() < (how0.pop || 0) ? u.r(0.35, 1) : 0))), wetAt = fires.map(() => Float64Array.from({ length: N }, () => u.r(150, 210)));
  // noise that comes round exactly with the loop
  const nz = (f1, f2, s) => { const v = rng(seed + s), raw = Float32Array.from({ length: L }, () => v.white()), hp = onepole(f1), lp = onepole(f2), o = new Float32Array(T); for (let i = 0; i < T; i++) { const x = raw[(((i - W) % L) + L) % L], y = lp(x); o[i] = y - hp(y); } const q = 1 / rms(o); for (let i = 0; i < T; i++) o[i] *= q; return o; };
  const nValve = nz(200, E.rip || 1400, 11), nExit = nz(120, E.jet || 800, 12), nSuck = nz(160, 900, 13), nLeak = nz(900, 3000, 14);

  // the gas
  const cE = E.c || 540, rhoE = PA / (RG * (cE * cE / (1.35 * RG))), cI = 345, rhoI = 1.18, Vs = E.cc / C * 1e-6 * (E.kind === 'rotary' ? 1 : 1), Vc = Vs / (E.cr - 1), rod = 0.27, bore = (Vs * 4 / Math.PI / (E.square || 1)) ** (1 / 3), Ap = Math.PI * bore * bore / 4;
  const pMan = how === 'pull' ? (E.boost || 0.97) * PA : (how === 'idle' ? 0.44 : 0.34) * PA, rot = E.kind === 'rotary';
  const vol = (x) => { const a = x * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return Vc + Vs / 2 * (rot ? 1 - c : 1 - c + rod / 2 * s * s); };
  const vT = new Float64Array(P + 2).map((_, i) => vol(i)), V = (x) => { const j = Math.floor(x), f = x - j; return vT[j] + (vT[j + 1] - vT[j]) * f; };
  const [EO, EC, IO, IC] = E.cam, exA = (E.exA || 0.3) * Ap, inA = (E.inA || 0.36) * Ap, open = E.snap || 1.5;
  const exh = E.pipes.map((q) => ({ ...q, p: new Pipe(q.shape, cE, E.loss || 0.008), steep: steepen(q.shape.at(-1)[0], cE, (E.steep ?? 0.8) * 0.6, E.edge || 2200), hiss: 0 }));
  const cyl = fires.map((f, c) => ({ f, c, m: PA * V(((-f % P) + P) % P) / (RG * 700), p: PA, v: V(((-f % P) + P) % P), fresh: 0, burn: -1, Q: 0, x: 0, pipe: exh.find((q) => q.of.includes(c)), q0: 0, dp: 0 }));
  const suck = (E.inlets || fires.map((_, c) => [c])).map((of) => ({ of, p: new Pipe([[0, E.inD || 40], [E.inL || 0.28, (E.inD || 40) * 1.15]], cI, 0.006), lp: onepole(2600), u: 0 }));
  const crank = two ? { p: PA, V0: Vs * 1.9, reed: 0 } : null;
  // everything after the headers: one pipe or two, with their boxes
  const ends = E.outs.map((o) => { const p = new Pipe(o.shape, cE * (o.cool || 0.92), o.loss || 0.01), d = o.shape.at(-1)[1]; return { ...o, p, end: mouth(d, cE * 0.9, o.back ?? 0.8), A: Math.PI * (d / 1000) ** 2 / 4, u: 0, pack: o.pack ? [onepole(o.pack), onepole(o.pack)] : null, d: new Delay(900), at: (o.far || 0) / 343 * SR }; });
  const out = { exh: new Float32Array(T), jet: new Float32Array(T), suck: new Float32Array(T), knock: new Float32Array(T), leak: new Float32Array(T) }, dt = 1 / SR;
  const Zin = suck.map((s) => rhoI * cI / s.p.A[0]), pops = (bangs || []).map((q) => ({ t: W + Math.round(q.at * SR), a: q.a, e: exh[q.pipe % exh.length] })); if (bangs) cyl.length = 0;

  for (let i = 0; i < T; i++) {
    const ph = phi[i], cy = cyc[i];
    for (const s of suck) s.q = 0; for (const e of exh) e.q = 0;
    for (const z of cyl) {
      let x = ph - z.f, k = cy; if (x < 0) { x += P; k = (k + N - 1) % N; } if (x > 150 && x < 250) z.lit = false; z.x = x;
      const v = V(x); z.p *= Math.exp(1.33 * Math.log(z.v / v)); z.v = v;
      // fire
      const lead = two ? 340 : 700, deg = x > lead ? x - P : x; if (!z.lit && (x > lead || x < 60)) { z.lit = true; const fr = two ? Vs * rhoI * 0.62 * (how === 'pull' ? 1 : how === 'idle' ? 0.34 : 0.2) * (E.band ? 0.62 + 0.55 * Math.exp(-(((rpm - E.band[0]) / E.band[1]) ** 2)) : 1) : Math.min(z.fresh, Vs * 1.5); const kk = x > lead ? (k + 1) % N : k; z.Q = str[z.c][kk] * fr * 2.05e6 * (E.heat || 1); z.t0 = -14 + late[z.c][kk] + (E.late || 0) + (how === 'pull' ? 0 : 8); z.w = (E.burn || 52) * (how === 'pull' ? 1 : 1.35); z.fresh = 0; z.b = 0; const wp = wet[z.c][kk]; if (wp) pops.push({ t: i + Math.round(SR * wetAt[z.c][kk] / 720 / cps), a: wp, e: z.pipe }); }
      if (z.Q > 0) { const s = (deg - z.t0) / z.w, b = s <= 0 ? 0 : s > 1.6 ? 1 : 1 - Math.exp(-5 * s * s * s); if (b > z.b) { const d = 0.4 / v * z.Q * (b - z.b); z.p += d; z.b = b; } }
      // out
      const e = z.pipe, pe = e.p, a0 = two ? (x > EO && x < 360 - EO ? clamp((v - V(EO)) / (V(180) - V(EO)) * 1.15, 0, 1) ** 0.92 : 0) : rot ? clamp((x - EO) / 7, 0, 1) * clamp((EC - x) / 14, 0, 1) : bump(x, EO, EC, open);
      if (a0 > 0) { const Z = rhoE * cE / pe.A[0], pp = PA + 2 * pe.b[0], a = a0 * exA; if (z.p >= pp) { const K = a * 0.66 * z.p / Math.sqrt(RG * Math.max(300, z.p * v / (z.m * RG))) / rhoE, q = hole(K, z.p - pp, 0.46 * z.p, Z) * (1 + (E.tear ?? 0.05) * nValve[i] * Math.min(1, (z.p - pp) / PA * 1.4)), Tc = z.p * v / (z.m * RG), dm = Math.min(q * rhoE * dt, z.m * 0.4); z.p -= 1.33 * RG * Tc * dm / v; z.m -= dm; z.p = Math.max(z.p, 2e4); e.q += q; } else { const K = a * 0.66 * pp / Math.sqrt(RG * 850) / rhoE, q = hole(K, pp - z.p, 0.46 * pp, Z), dm = q * rhoE * dt; z.p += 1.33 * RG * 850 * dm / v; z.m += dm; e.q -= q; } }
      // in
      if (!two) { const s = suck[E.inlets ? E.inlets.findIndex((q) => q.includes(z.c)) : z.c], a = bump(x, IO, IC, 1.4) * inA; if (a > 0) { const Z = Zin[suck.indexOf(s)], pp = pMan + 2 * s.p.b[0]; if (pp >= z.p) { const K = a * 0.66 * pp / Math.sqrt(RG * 315) / rhoI, q = hole(K, pp - z.p, 0.46 * pp, Z), dm = q * rhoI * dt * pMan / PA; z.p += 1.38 * RG * 330 * dm / v; z.m += dm; z.fresh += dm; s.q -= q; } else { const Tc = z.p * v / (z.m * RG), K = a * 0.66 * z.p / Math.sqrt(RG * Tc) / rhoI, q = hole(K, z.p - pp, 0.46 * z.p, Z), dm = Math.min(q * rhoI * dt * pMan / PA, z.m * 0.3); z.p -= 1.33 * RG * Tc * dm / v; z.m -= dm; z.fresh = Math.max(0, z.fresh - dm); s.q += q; } } }
      else { // two-stroke: the piston pumps the crankcase, the crankcase blows the cylinder clean, the reed lets the next lot in
        const s = suck[0], cv = crank.V0 + Vs - (v - Vc); if (crank.v) crank.p *= (crank.v / cv) ** 1.38; crank.v = cv; const tr = x > IO && x < 360 - IO ? clamp((v - V(IO)) / (V(180) - V(IO)), 0, 1) * inA : 0;
        if (tr > 0) { const up = Math.max(crank.p, z.p), K = tr * 0.66 * up / Math.sqrt(RG * 340), q = hole(K, Math.abs(crank.p - z.p), 0.46 * up, 0) * dt; if (crank.p > z.p) { const dm = Math.min(q, crank.p * cv / (RG * 340) * 0.2); crank.p -= 1.38 * RG * 340 * dm / cv; z.p += 1.33 * RG * 340 * dm / v; z.m += dm; } else { const dm = Math.min(q, z.m * 0.2); z.p -= 1.33 * RG * 500 * dm / v; z.m -= dm; crank.p += 1.38 * RG * 400 * dm / cv; } }
        const pp = PA * (how === 'pull' ? 0.99 : 0.62) + 2 * s.p.b[0]; crank.reed += (clamp((pp - crank.p) / 9000, 0, 1) - crank.reed) * 0.09; if (crank.reed > 0.002 && pp > crank.p) { const K = crank.reed * inA * 0.9 * 0.66 * pp / Math.sqrt(RG * 300) / rhoI, q = hole(K, pp - crank.p, 0.46 * pp, Zin[0]); crank.p += 1.38 * RG * 300 * q * rhoI * dt / cv; s.q -= q; }
        z.m = clamp(z.m, Vc * 0.3, Vs * 3); z.p = Math.max(z.p, 3e4); }
      const dp = z.p - z.dp; z.dp = z.p; if (trace) trace(i, z, x, exh, ends); const kx = x > P / 2 ? x - P : x; if (kx > -40 && kx < 100) out.knock[i] += dp * Math.sin(Math.PI * (kx + 40) / 140) ** 2;
    }
    // headers into the pipes behind them
    for (const o of ends) { o.y = 0; o.fs = 0; o.as = o.p.A[0]; }
    for (const e of exh) { const o = ends[e.to]; e.w = e.steep(e.p.f[e.p.n - 1]); e.a = e.p.A[e.p.n - 1]; o.y += e.a * e.w; o.as += e.a; }
    for (const o of ends) o.pj = 2 * (o.y + o.p.A[0] * o.p.b[0]) / o.as;
    for (const e of exh) { const o = ends[e.to], Z = rhoE * cE / e.p.A[0]; let l = e.p.b[0] + Z * e.q; let r = o.pj - e.w; if (e.leak) { const y = e.p.f[e.leak.cell ??= Math.round(e.leak.at * e.p.n)] + e.p.b[e.leak.cell]; out.leak[i] += y * 1e-5 * (1 + 2.2 * nLeak[i]) * (y > 0 ? 1 : 0.4) * e.leak.g; } e.next = [l, r]; }
    // what burns in the pipe instead of the cylinder
    for (const q of pops) { const t = (i - q.t) / SR / (E.bang || 0.0008); if (t < 0 || t > 12) continue; const a = q.a * 5.2e4 * (E.crack || 1) * t * t * Math.exp(2 - 2 * t) * (1 + 0.3 * nValve[i]); q.e.next[1] += a * 0.7; ends[q.e.to].pj += a; }
    for (const e of exh) e.p.step(e.next[0], e.next[1]);
    let sum = 0, js = 0; for (const o of ends) {
      const f = o.p.f[o.p.n - 1], b = o.end(f), U = o.A * (f - b) / (rhoE * cE * 0.92), l = o.pj - o.p.b[0]; let L1 = l; if (o.pack) { L1 = o.pack[0](l); o.p.step(L1, o.pack[1](b)); } else o.p.step(l, b);
      const s = (U - o.u) * SR, v = U / o.A; o.u = U; o.d.put(s * (o.g || 1)); const sp = o.at ? o.d.get(o.at) : s * (o.g || 1); sum += sp; js += Math.sqrt(o.A) * v * Math.min(Math.abs(v), 340) * (v > 0 ? 1 : 0.5) * (o.g || 1);
    }
    out.exh[i] = sum; out.jet[i] = js * nExit[i];
    for (let k = 0; k < suck.length; k++) { const s = suck[k], f = s.p.f[s.p.n - 1], back = mixv(0.8, -0.86, load) , lp = s.lp(f), b = back * lp, U = s.p.A[s.p.n - 1] * (f - b) / (rhoI * cI) * (load ? 1 : 0.35), d = (U - s.u) * SR; s.u = U; out.suck[i] += d + (U < 0 ? -U * 900 : 0) * nSuck[i] * 6 * (E.breath ?? 1); s.p.step(s.p.b[0] + Zin[k] * s.q, b); }
  }

  // the metal: valves landing, tappets taking up their play, the piston crossing over, gears and chain
  const mech = new Float32Array(T), kn = (j) => (E.kern ||= {})[j] ||= tick(rng(900 + j * 77 + E.fires.length), E.clack || 1, j), put = (t, g, j) => { const h = kn(j); for (let q = 0; q < h.length && t + q < T; q++) if (t + q >= 0) mech[t + q] += h[q] * g; }, M = E.mech || {};
  const hits = []; fires.forEach((f, c) => { const w0 = (d) => (((d + f) % P) + P) % P, m = 1 + 0.25 * Math.sin(c * 2.4); if (rot) hits.push([w0(EO), 0.3, 6, c]); else if (two) hits.push([w0(8), 0.9, 6, c], [w0(180), 0.35, 1, c]); else hits.push([w0(EC), 1 * m, c % 3, c], [w0(IC), 0.85 / m, 1 + (c % 2), c], [w0(EO - 6), 0.4 * (M.loose || 1), 3, c], [w0(IO - 6), 0.35 * (M.loose || 1), 4, c], [w0(12), 0.8 * (M.slap ?? 0.6), 6, c]); });
  for (let i = 1; i < T; i++) { const a = phi[i - 1], b = phi[i]; if (b === a) continue; for (const h of hits) if (b > a ? h[0] > a && h[0] <= b : h[0] > a || h[0] <= b) { const vary = 1 + 0.35 * Math.sin(cyc[i] * 12.9898 + h[2] * 7 + h[3] * 3) * (M.loose || 1) * 0.6; put(i, h[1] * vary, h[2]); } }
  // teeth and links are only loud while something pushes on them: a bang takes up the play, then the noise lets go again until the next one
  if (M.gear) { const q = nz(M.gear[1] * 0.6, M.gear[1] * 1.7, 15), wide = Math.min(75, P / C * 0.36), hold = new Float64Array(P).map((_, x) => { let v = 0.03; for (const f of fires) { const d = (((x - f + 8) % P) + P) % P; v += Math.min(1, d / 16) * Math.exp(-d / wide); } return v; }), even = 1 / Math.sqrt(hold.reduce((a, v) => a + v * v, 0) / P); for (let i = 0; i < T; i++) { const a = phi[i] / P * (two ? 1 : rot ? 3 : 2) * M.gear[0] * TAU, g = hold[Math.floor(phi[i]) % P] * even; mech[i] += M.gear[2] * g * (0.75 * q[i] * (0.7 + 0.3 * Math.sin(a)) + (M.gear[3] ?? 0.35) * Math.sin(a + 0.6 * Math.sin(a / M.gear[0]))) * 0.35; } }
  return { out, mech, W, L, N, T, n, how, rpm: N / (L / SR) * (two ? 60 : rot ? 180 : 120) };
}

// one small thing of metal landing on another: thick, dead and dirty, over in a few thousandths of a second
function tick(u, big, j) { const n = Math.round(SR * (j === 6 ? 0.016 : 0.009)), o = new Float32Array(n), base = [2300, 3100, 1750, 4100, 3600, 2700, 420][j] / big; const f = [1, 1.47, 2.13].map((r) => biquad('bandpass', base * r * u.r(0.93, 1.07), j === 6 ? 1.1 : 2.2)), g = [1, 0.7, 0.5]; for (let i = 0; i < n; i++) { const t = i / SR, x = (i < 3 ? 3 : 0) + u.white() * Math.exp(-t / (j === 6 ? 0.004 : 0.0011)); let y = 0; f.forEach((q, k) => { y += q(x) * g[k]; }); o[i] = y * Math.exp(-t / (j === 6 ? 0.005 : 0.0022)); } return o.map((v) => v / 1.2); }

// the yard it stands in: road, wall of a house somewhere, no hall
export function yard(seed, dull = 1) { const u = rng(seed), h = new Float32Array(Math.round(0.24 * SR)); h[0] = 1; const put = (t, g, cut, len) => { const f = onepole(cut), a = Math.round(t * SR), n = Math.round(len * SR); for (let i = 0; i < n && a + i < h.length; i++) h[a + i] += f(u.white()) * g * Math.exp(-4 * i / n) * Math.min(1, i / 8); }; put(0.0011, 0.32, 4200 / dull, 0.0016); for (let k = 0; k < 16; k++) { const t = 0.006 + 0.15 * u() ** 1.6; put(t, 0.12 * Math.exp(-t * 14) * u.r(0.4, 1), 3000 * Math.exp(-t * 6) / dull, 0.004 + 0.03 * t); } return h; }

const db = (x) => 10 ** (x / 20);
// put the parts together at the levels the machine asks for (dB against the exhaust), shape, let it out into the air
export function mixdown(E, r, IR) {
  const { out, mech, W, L, T, how, n } = r, lv = { suck: -9, jet: -14, mech: -22, knock: -20, leak: -60, ...E.mix, ...(how === 'pull' ? {} : { suck: -26, jet: -17, mech: -15, knock: -30, ...E.shut }), ...(how === 'idle' ? { mech: -13, ...E.still } : {}) };
  const f = { exh: [dcblock(16)], jet: [], suck: [dcblock(20), biquad('peak', E.box?.[0] || 220, E.box?.[1] || 1.2, E.box?.[2] || 6), onepole(E.box?.[3] || 2400)], mech: [biquad('highpass', 260, 0.7)], knock: [biquad('highpass', 420, 0.7), onepole(E.hard || 2200)], leak: [biquad('highpass', 700, 0.7)] };
  const s = new Float32Array(T); const parts = { ...out, mech }, seen = {}; for (const k in f) { const a = parts[k].map((v) => v); for (let i = 0; i < T; i++) { let v = a[i]; for (const q of f[k]) v = q(v); a[i] = v; } const z = rms(a, W, T) || 1; seen[k] = z; if (k === 'leak' && lv.leak < -50) continue; const g = (k === 'exh' ? 1 : db(lv[k] - (k === 'mech' ? (E.drown || 0) * n : 0))) / z; for (let i = 0; i < T; i++) s[i] += a[i] * g; }
  const eq = (E.eq || []).map((q) => biquad(...q)), top = onepole((E.top || 9000) * (how === 'pull' ? 1 : 0.8) * (0.75 + 0.25 * n)); for (let i = 0; i < T; i++) { let v = s[i]; for (const q of eq) v = q(v); s[i] = v; }
  // the weight of it on a microphone: peaks give way a little
  const z0 = rms(s, W, T), dr = 1 + (E.squash || 0) * Math.min(1, n * 3); for (let i = 0; i < T; i++) { const x = s[i] / z0 / 3.1 * dr; s[i] = top(Math.tanh(x * 1.15)); }
  const wetS = convolve(s, IR), o = wetS.slice(W, W + L), q = Math.round(0.03 * SR), gap = wetS.slice(W - q, W).map((v, i) => v - wetS[W + L - q + i]); if (rms(gap) > 0.03 * rms(o)) throw new Error(`${how} at ${Math.round(r.rpm)}: the end of the loop does not run into its beginning`); let m = 0; for (const v of o) m += v; m /= L; for (let i = 0; i < L; i++) o[i] -= m; return o;
}

// ---- the machines. rpm: idle, limiter. fires: crank degrees. cam: exhaust opens, shuts, intake opens, shuts (after the bang). Lengths in metres, widths in millimetres, off the bikes themselves
const V45 = [0, 315], FOUR = [134, 392, 338, 596];
export const ENGINES = {
  // a 250 two-stroke: fires every turn, one fat chamber in dented steel. Below the pipe it four-strokes and blubbers
  cross: { kind: 'two', cc: 250, cr: 8.5, square: 0.93, rpm: [1750, 9400], fires: [0], cam: [84, 0, 114, 0], exA: 0.34, inA: 0.34, inD: 36, inL: 0.2, c: 520, steep: 1.1, band: [8000, 1900], jitter: 0.012, lump: 0.25, squash: 0.25,
    pipes: [{ of: [0], to: 0, shape: [[0, 38], [0.27, 42]] }], outs: [{ shape: [[0, 42], [0.2, 70], [0.34, 116], [0.47, 118], [0.68, 25], [0.95, 23], [0.96, 52], [1.2, 52], [1.21, 25], [1.26, 25]], back: 0.8, loss: 0.014 }],
    idle: { cov: 0.35, miss: 0.1, four: 0.8 }, pull: { cov: 0.14, four: 0.75 }, over: { cov: 0.5, miss: 0.55 }, mix: { suck: -9, jet: -9, mech: -20, knock: -15 }, eq: [['lowshelf', 250, 0.7, 4.5], ['peak', 230, 0.8, 5.5], ['peak', 650, 0.75, -4], ['peak', 3000, 0.8, 5]], spit: 1500, bang: 0.0006, top: 11000, burn: 42 },
  // a small iron two-stroke from before all this: soft squeeze, a long bent header and a slim silencer full of baffles that ends in a fishtail. Off the gas it fires when it feels like it
  stroke: { kind: 'two', cc: 250, cr: 6.6, square: 0.95, rpm: [1050, 6400], fires: [0], cam: [98, 0, 122, 0], exA: 0.28, inA: 0.28, inD: 24, inL: 0.16, c: 490, steep: 0.75, band: [4600, 1700], jitter: 0.014, lump: 0.3, squash: 0.3,
    pipes: [{ of: [0], to: 0, shape: [[0, 32], [0.55, 34]] }], outs: [{ shape: [[0, 34], [0.1, 60], [0.34, 62], [0.35, 24], [0.42, 24], [0.43, 62], [0.66, 60], [0.67, 26], [0.8, 34]], back: 0.84, loss: 0.012 }],
    idle: { cov: 0.32, miss: 0.08, four: 0.8 }, pull: { cov: 0.13, four: 0.5 }, over: { cov: 0.5, miss: 0.55 }, clack: 0.9, mech: { loose: 1, slap: 0.8, gear: [23, 1900, 0.7] }, mix: { suck: -11, jet: -9, mech: -13, knock: -15 }, drown: 4, eq: [['lowshelf', 170, 0.7, -2], ['peak', 380, 0.8, -1.5], ['peak', 1350, 0.8, 6], ['peak', 3300, 0.8, 4]], spit: 1700, bang: 0.0007, top: 9500, burn: 46 },
  // four dead bikes: a slack old 1450 twin, open pipes sawn off by eye, a joint that blows, tappets nobody ever set
  rat: { cc: 1450, cr: 7.2, square: 0.9, rpm: [740, 4700], fires: V45, uneven: [1.08, 0.86], cam: [128, 392, 340, 594], exA: 0.26, inD: 40, inL: 0.24, inlets: [[0, 1]], c: 520, steep: 1, jitter: 0.012, lump: 0.35,
    pipes: [{ of: [0], to: 0, shape: [[0, 42], [0.5, 42]] }, { of: [1], to: 1, shape: [[0, 42], [0.42, 42]], leak: { at: 0.2, g: 1 } }], outs: [{ shape: [[0, 45], [0.42, 45]], far: 0 }, { shape: [[0, 45], [0.33, 45]], far: 0.15, g: 0.9 }],
    idle: { cov: 0.26, miss: 0.09 }, pull: { cov: 0.11, miss: 0.012 }, over: { cov: 0.5, miss: 0.5, pop: 0.05 }, clack: 1.25, mech: { loose: 1.8, slap: 1, gear: [27, 1500, 0.5] }, mix: { leak: -9, mech: -14, jet: -12 }, eq: [['lowshelf', 105, 0.7, 5.3], ['peak', 480, 0.7, -7], ['peak', 3000, 0.7, 6], ['highshelf', 2000, 0.7, 2.8]], spit: 1500, bang: 0.0013 },
  // 750 side-valve: low squeeze, slow fire, two short pipes one over the other, nothing in them
  bob: { cc: 750, cr: 5.4, square: 0.72, rpm: [860, 4900], fires: V45, uneven: [1, 0.93], cam: [134, 384, 350, 588], exA: 0.24, inD: 32, inL: 0.2, inlets: [[0, 1]], c: 500, steep: 0.9, edge: 4000, tear: 0.12, rip: 3800, breath: 0.1, burn: 70, jitter: 0.008, lump: 0.25, squash: 0.25,
    pipes: [{ of: [0], to: 0, shape: [[0, 38], [0.34, 38]] }, { of: [1], to: 1, shape: [[0, 38], [0.26, 38]] }], outs: [{ shape: [[0, 48], [0.22, 48]] }, { shape: [[0, 48], [0.22, 48]], far: 0.06 }],
    idle: { cov: 0.2, miss: 0.04 }, over: { cov: 0.4, miss: 0.6 }, clack: 1.1, mech: { loose: 1.2, slap: 0.7, gear: [23, 2100, 0.5] }, mix: { mech: -21, jet: -17, knock: -20 }, drown: 6, dull: 3, eq: [['lowshelf', 100, 0.7, -6.5], ['peak', 370, 0.85, 11], ['peak', 1000, 0.7, -2.5], ['highshelf', 3000, 0.7, 1.5]], top: 6500, spit: 1200, bang: 0.0011 },
  // 1750 twin breathing through two long boxes: big soft lungs, everything above a man's voice stays in the wool
  fat: { cc: 1750, cr: 9, square: 0.92, rpm: [780, 5100], fires: V45, uneven: [1, 0.95], cam: [138, 384, 346, 584], exA: 0.24, inD: 46, inL: 0.3, inlets: [[0, 1]], c: 500, steep: 0.7, edge: 3600, tear: 0.14, rip: 3400, breath: 0.1, jitter: 0.012, lump: 0.3,
    pipes: [{ of: [0], to: 0, shape: [[0, 45], [0.62, 45]] }, { of: [1], to: 1, shape: [[0, 45], [0.48, 45]] }], outs: [{ shape: [[0, 45], [0.12, 45], [0.13, 95], [0.36, 95], [0.37, 34], [0.44, 34], [0.45, 95], [0.7, 95], [0.71, 42], [0.8, 42]], pack: 4200 }, { shape: [[0, 45], [0.18, 45], [0.19, 95], [0.42, 95], [0.43, 34], [0.5, 34], [0.51, 95], [0.76, 95], [0.77, 42], [0.86, 42]], pack: 4200, far: 0.1 }],
    idle: { cov: 0.17, miss: 0.03 }, over: { cov: 0.4, miss: 0.5 }, mech: { loose: 0.7, slap: 0.6, gear: [25, 1700, 0.5] }, mix: { suck: -13, jet: -22, mech: -25, knock: -24 }, dull: 2.6, eq: [['peak', 225, 0.65, 9], ['highshelf', 900, 0.6, -4.5], ['peak', 560, 0.9, -4], ['peak', 1300, 0.8, -3], ['highshelf', 2400, 0.7, 3.5]], top: 6000, spit: 700, bang: 0.0018 },
  // 650 twin with water round it, the crank lying along the bike and a cylinder out to each side: bang, a short wait, bang, a long wait. Each has a straight pipe of its own with nothing in it
  motard: { cc: 650, cr: 10.5, square: 1.5, rpm: [1150, 9700], fires: [0, 280], uneven: [1, 0.95], cam: [128, 392, 336, 600], exA: 0.34, inA: 0.4, inD: 37, inL: 0.2, c: 540, steep: 1.05, edge: 5200, tear: 0.08, rip: 4200, snap: 1.2, jitter: 0.008, lump: 0.22, squash: 0.25,
    pipes: [{ of: [0], to: 0, shape: [[0, 36], [0.55, 38]] }, { of: [1], to: 1, shape: [[0, 36], [0.68, 38]] }], outs: [{ shape: [[0, 42], [0.62, 44]], back: 0.88 }, { shape: [[0, 42], [0.58, 44]], back: 0.88, far: 0.05 }],
    idle: { cov: 0.17, miss: 0.03 }, over: { cov: 0.45, miss: 0.5, pop: 0.04 }, mech: { loose: 0.8, slap: 0.4, gear: [23, 2000, 0.6] }, mix: { suck: -8, jet: -13, mech: -19, knock: -18 }, drown: 4, hard: 2800, eq: [['lowshelf', 110, 0.7, 0.5], ['peak', 620, 0.8, 3], ['highshelf', 2600, 0.7, -1.5]], top: 8500, spit: 1500, bang: 0.0009 },
  // 1912: a litre of open valve gear and pipes no longer than a hand
  board: { cc: 1000, cr: 5.6, square: 0.95, rpm: [920, 5400], fires: V45, uneven: [1, 0.96], cam: [126, 390, 345, 590], exA: 0.3, inD: 38, inL: 0.16, inlets: [[0, 1]], c: 560, steep: 0.5, burn: 64, snap: 1.25, jitter: 0.009, lump: 0.25,
    pipes: [{ of: [0], to: 0, shape: [[0, 44], [0.12, 46]] }, { of: [1], to: 1, shape: [[0, 44], [0.12, 46]] }], outs: [{ shape: [[0, 46], [0.13, 47]], back: 0.8 }, { shape: [[0, 46], [0.09, 47]], back: 0.8, far: 0.22 }],
    idle: { cov: 0.22, miss: 0.05 }, over: { cov: 0.4, miss: 0.5 }, clack: 0.85, mech: { loose: 2, slap: 0.8, gear: [31, 1900, 0.35] }, mix: { mech: -11, jet: -9, suck: -12 }, still: { mech: -7 }, eq: [['lowshelf', 155, 0.7, -10], ['peak', 600, 0.75, -2.3], ['highshelf', 1100, 0.6, 7], ['highshelf', 2500, 0.7, 5.5]], top: 12000, spit: 2200, bang: 0.0008 },
  // one cylinder the size of a bucket and one straight pipe all the way out
  saint: { cc: 1200, cr: 8, square: 0.88, rpm: [600, 4300], fires: [0], cam: [130, 388, 342, 592], exA: 0.26, inD: 50, inL: 0.34, c: 520, steep: 1.1, burn: 58, jitter: 0.014, lump: 0.42, squash: 0.9,
    pipes: [{ of: [0], to: 0, shape: [[0, 50], [0.8, 52]] }], outs: [{ shape: [[0, 52], [0.62, 60]], back: 0.9 }],
    idle: { cov: 0.17, miss: 0.02 }, over: { cov: 0.45, miss: 0.45 }, clack: 1.2, mech: { loose: 1, slap: 1.2 }, mix: { suck: -8, mech: -20, knock: -17 }, eq: [['lowshelf', 95, 0.7, 4], ['peak', 700, 0.8, -4], ['peak', 450, 0.75, 1.8], ['highshelf', 1500, 0.7, 1.8]], top: 6000, spit: 1200, bang: 0.0015 },
  // 750 flat twin with its valves on top: left, right, left, both headers into one flat box that hangs across the back. Opened up, squeezed harder and let off the leash
  sport: { cc: 750, cr: 10, square: 1, rpm: [1000, 8800], at: [1000, 1420, 1960, 2680, 3650, 4950, 6650, 8800], fires: [0, 360], uneven: [1, 0.94], cam: [130, 392, 336, 602], exA: 0.3, inA: 0.38, inD: 34, inL: 0.26, c: 520, steep: 0.8, edge: 3000, tear: 0.06, rip: 3000, jitter: 0.007, lump: 0.16, fit: true,
    pipes: [{ of: [0], to: 0, shape: [[0, 38], [0.62, 40]] }, { of: [1], to: 0, shape: [[0, 38], [0.8, 40]] }], outs: [{ shape: [[0, 54], [0.08, 54], [0.09, 120], [0.4, 120], [0.41, 50], [0.62, 50]], pack: 3600, back: 0.86 }],
    idle: { cov: 0.12, miss: 0.01 }, pull: { cov: 0.07 }, over: { cov: 0.4, miss: 0.55, pop: 0.01 }, clack: 0.95, mech: { loose: 1.4, slap: 0.4, gear: [19, 1500, 0.8, 1.1] }, mix: { suck: -10, jet: -16, mech: -15, knock: -22 }, still: { mech: -10 }, drown: 7, breath: 0.2, dull: 2, eq: [['lowshelf', 90, 0.7, -1.2], ['peak', 155, 0.8, -6.3], ['peak', 370, 0.8, -8.5], ['peak', 1280, 0.8, -7], ['highshelf', 2900, 0.7, 1]], top: 6500, spit: 1100, bang: 0.0011 },
  // 1800 boxer: a bang every turn, left, right, through copper that runs the length of the keel
  regent: { cc: 1800, cr: 9.4, square: 1.07, rpm: [760, 5700], fires: [0, 360], uneven: [1, 0.97], cam: [142, 380, 350, 580], exA: 0.24, inD: 48, inL: 0.36, c: 480, steep: 0.25, snap: 1.7, jitter: 0.005, lump: 0.12,
    pipes: [{ of: [0], to: 0, shape: [[0, 46], [1.1, 48]] }, { of: [1], to: 1, shape: [[0, 46], [1.1, 48]] }], outs: [{ shape: [[0, 48], [0.1, 48], [0.11, 110], [0.42, 110], [0.43, 38], [0.6, 38], [0.61, 110], [0.86, 110], [0.87, 46], [1, 46]], pack: 900 }, { shape: [[0, 48], [0.1, 48], [0.11, 110], [0.42, 110], [0.43, 38], [0.6, 38], [0.61, 110], [0.86, 110], [0.87, 46], [1, 46]], pack: 900, far: 0.12 }],
    idle: { cov: 0.08, miss: 0 }, over: { cov: 0.3, miss: 0.6 }, mech: { slap: 0.4, gear: [19, 900, 0.9] }, mix: { suck: -9, jet: -20, mech: -13, knock: -30 }, eq: [['lowshelf', 85, 0.7, 9.5], ['peak', 230, 0.75, -7.2], ['highshelf', 900, 0.7, -2.5]], spit: 600, dull: 2, top: 3600 },
  // two rotors, six chambers. The port is a hole in the wall that a corner of the rotor tears open, so it buzzes and does not bark
  akira: { kind: 'rotary', cc: 1960, cr: 9.4, square: 1, rpm: [1550, 10600], fires: [0, 120, 240, 360, 480, 600], uneven: [1, 0.94, 1.03, 0.97, 1.05, 0.95], cam: [128, 392, 342, 606], exA: 0.3, inA: 0.3, inD: 44, inL: 0.22, inlets: [[0, 2, 4], [1, 3, 5]], c: 620, steep: 1.2, jitter: 0.004,
    pipes: [{ of: [0, 2, 4], to: 0, shape: [[0, 46], [0.4, 48]] }, { of: [1, 3, 5], to: 0, shape: [[0, 46], [0.44, 48]] }], outs: [{ shape: [[0, 62], [0.4, 62], [0.41, 84], [0.66, 84], [0.67, 58], [0.76, 58]], pack: 7000, back: 0.88 }],
    idle: { cov: 0.3, miss: 0.12 }, pull: { cov: 0.1 }, over: { cov: 0.6, miss: 0.6, pop: 0.035 }, crack: 1.2, mech: { gear: [29, 2400, 0.6] }, mix: { suck: -9, jet: -10, mech: -26, knock: -24 }, eq: [['lowshelf', 380, 0.7, -8.8], ['peak', 900, 0.75, -0.8], ['highshelf', 2500, 0.7, 4.8]], top: 13000, spit: 3000, bang: 0.0005 },
};

// single shots. pop: what is left in the pipe goes off after the throttle shuts, one bang or two. box: the dogs of the gearbox and the slack going out of the drive
export function pop(E, k, IR) {
  const u = rng(4000 + k * 17), n = E.pipes.length, bangs = [{ at: 0.004, a: 1, pipe: k }]; if (k % 2) bangs.push({ at: 0.004 + u.r(0.028, 0.06), a: u.r(0.5, 0.8), pipe: k + (n > 1 ? 1 : 0) });
  const r = turn(E, E.rpm[0] * 2, 'over', 0.34, 700 + k, { bangs }), s = r.out.exh.slice(r.W), q = r.out.jet.slice(r.W), z = peak(s), y = peak(q) || 1, lp = onepole(E.spit || 1800), l2 = onepole((E.spit || 1800) * 1.5), dc = dcblock(24); for (let i = 0; i < s.length; i++) s[i] = l2(lp(s[i] / z + 0.12 * q[i] / y)); const w = peak(s); for (let i = 0; i < s.length; i++) s[i] = dc(Math.tanh(s[i] / w * 1.7));
  return fade(convolve(s, IR).slice(0, Math.round(0.36 * SR)), 0.0005, 0.12);
}
export function box(E, k, IR) {
  const u = rng(5000 + k * 31), big = E.cc / 1000, n = Math.round(0.2 * SR), o = new Float32Array(n), f = u.r(0.95, 1.05) * 150 / big ** 0.35, th = [biquad('bandpass', f, 1.1), biquad('bandpass', f * 2.3, 1.3)], lp = onepole(700); const at = [0, u.r(0.012, 0.02) * (0.7 + 0.5 * big)];
  for (let i = 0; i < n; i++) { let x = 0; at.forEach((t, j) => { const d = i / SR - t; if (d >= 0) x += (j ? 1 : 0.5) * (d < 0.0004 ? 3 : 0) + (j ? 1 : 0.5) * u.white() * Math.exp(-d / 0.006); }); x = lp(x); o[i] = th[0](x) * 2.4 + th[1](x); }
  at.forEach((t, j) => { const h = tick(rng(60 + k + j), 1.2 + 0.5 * big, j ? 2 : 4), a = Math.round(t * SR); for (let i = 0; i < h.length; i++) o[a + i] += h[i] * (j ? 0.5 : 0.3); });
  return fade(convolve(o, IR).slice(0, Math.round(0.22 * SR)), 0.0005, 0.08);
}

const loops = (E) => { if (E.at) return E.at; const K = E.steps || 8, [a, b] = E.rpm, o = []; for (let k = 0; k < K; k++) o.push(a * (b / a) ** (k / (K - 1))); return o; };

// two loops that are blended must push at the same moment, but a pipe answers later in the turn the faster it goes. So a loop is started a little earlier or later, wherever it fits best on the ones it will be blended with
const Q = 720, beat = (a, N) => { const o = new Float64Array(Q), n = new Float64Array(Q); for (let i = 0; i < a.length; i++) { const x = i * N / a.length, q = Math.floor((x - Math.floor(x)) * Q); o[q] += a[i]; n[q]++; } const z = Math.sqrt(o.reduce((s, v, i) => s + (o[i] = v / (n[i] || 1)) ** 2, 0)) || 1; return o.map((v) => v / z); };
function fit(a, N, onto) { const b = beat(a, N); let best = -1e9, at = 0; for (let l = -Q / 4; l < Q / 4; l++) { let s = -1e-4 * Math.abs(l); for (const c of onto) for (let i = 0; i < Q; i++) s += c[i] * b[(i + l + Q) % Q]; if (s > best) { best = s; at = l; } } const d = Math.round(at / Q * a.length / N) + a.length; return a.map((_, i) => a[(i + d) % a.length]); }

export function bake(style, wavs, old) {
  const E = (old && OLD[style]) || ENGINES[style], seed = [...style].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7), IR = yard(seed, E.dull || 1), parts = {}, info = { rpm: E.rpm, per: E.kind === 'two' ? 60 : E.kind === 'rotary' ? 180 : 120, fires: E.fires.length, ...(E.fit ? { fit: 1 } : {}), at: [], pull: [], over: [] }, say = [], was = {};
  loops(E).forEach((rpm, k) => {
    for (const how of k ? ['pull', 'over'] : ['idle']) {
      const long = how === 'idle' ? 2.8 : how === 'pull' ? 1.5 + 0.08 * ((k * 5) % 4) : 0.94 + 0.05 * ((k * 3) % 4), r = turn(E, rpm, how, long, seed + k * 101 + (how === 'over' ? 50 : 0)), raw = mixdown(E, r, IR), key = how === 'idle' ? 'idle' : how[0] + k, on = how === 'over' ? [was.pull, was.over] : [was.pull], a = E.fit && k ? fit(raw, r.N, on) : raw; was[how === 'over' ? how : 'pull'] = beat(a, r.N); if (!k) was.over = was.pull;
      const g = Math.min(0.21 / rms(a), 0.9 / peak(a)), b = gain(a, g); parts[key] = { a: b, loop: true }; const g1 = +(1 / rms(b)).toFixed(3); if (how !== 'over') { info.at[k] = Math.round(r.rpm); info.pull[k] = [r.N, g1]; } if (how !== 'pull') info.over[k] = [r.N, g1];
      say.push(`${key.padEnd(5)} ${String(Math.round(r.rpm)).padStart(6)} rpm ${String(r.N).padStart(4)} turns ${(r.L / SR).toFixed(2)} s  crest ${(peak(b) / rms(b)).toFixed(1)}`); if (wavs) wav(join(wavs, `${style}-${key}.wav`), b);
    }
  });
  for (let k = 0; k < 4; k++) { const a = pop(E, k, IR); parts[`pop${k}`] = gain(a, 0.9 / peak(a)); } for (let k = 0; k < 2; k++) { const a = box(E, k, IR); parts[`box${k}`] = gain(a, 0.9 / peak(a)); }
  if (wavs) for (const k in parts) if (!parts[k].loop) wav(join(wavs, `${style}-${k}.wav`), parts[k]);
  for (const k in parts) if (!(parts[k].a || parts[k]).every(Number.isFinite) || !peak(parts[k].a || parts[k])) throw new Error(`${style} ${k}: not a sound`);
  return { parts, info, say };
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), w = args.indexOf('--wav'), wavs = w >= 0 ? args.splice(w, 2)[1] : null, o = args.indexOf('--old'), old = o >= 0 && !!args.splice(o, 1); if (wavs) mkdirSync(wavs, { recursive: true });
  const todo = args.length ? args : Object.keys(ENGINES), file = join(ROOT, 'src/game/sfx/engines.js'), had = existsSync(file) ? (await import(pathToFileURL(file))).default : {};
  let next = 0; const one = () => new Promise((ok, no) => { const go = () => { if (next >= todo.length) return ok(); const W = new Worker(fileURLToPath(import.meta.url), { workerData: { style: todo[next++], wavs, old } }); W.on('message', (m) => { had[m.style] = m.entry; console.log(`${m.style}  ${(statSync(join(ROOT, `public/sfx/eng-${m.style}.mp3`)).size / 1000).toFixed(0)} kB  ${m.took} s\n  ${m.say.join('\n  ')}`); }); W.on('error', no); W.on('exit', go); }; go(); });
  await Promise.all(Array.from({ length: 5 }, one));
  mkdirSync(join(ROOT, 'src/game/sfx'), { recursive: true }); const line = (o) => JSON.stringify(o).replace(/"([a-z]\w*)":/g, '$1:');
  writeFileSync(file, `// written by tools/sound/engines.mjs. rpm: idle and limiter. at: how fast each loop turns. pull, over: [whole cycles in the loop, what brings it to the loudness of the others]. fit: 1 when the loops were lined up to push together.\n// list: what lies where in public/sfx/eng-<style>.mp3, in seconds [from, long, loops]\nexport default {\n${Object.keys(ENGINES).filter((k) => had[k]).map((k) => `  ${k}: ${line(had[k])},`).join('\n')}\n};\n`);
} else if (!isMainThread && workerData?.style) {
  const { style, wavs, old } = workerData, t0 = Date.now(), { parts, info, say } = bake(style, wavs, old), list = pack(`eng-${style}`, parts, { kbps: 80 }); parentPort.postMessage({ style, entry: { ...info, list }, say, took: ((Date.now() - t0) / 1000).toFixed(1) });
}
