// ---------------------------------------------------------------------------
// Tunnel mouths. The portal's concrete face is solid, and where the road runs
// straight through the mouth a pier stands in the middle of it, holding up the
// lintel, with a blunt striped nose on either end. The road splits round it.
//   track.mouths   { s, d }        d: which way along the road is outside
//   track.islands  { s, d, a, b }  the pier, from a to b along the road
// Distances here are `e`, metres out from the mouth: + outside, - inside.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { S, COL, hex } from './kit.js';

const HALF = 0.5, OUT = 7.9, IN = 4.4, FACE = 4.7; // the pier: half its width, how far it reaches out and in; where the portal begins
const BIKE = 0.35, NOSE = 0.9, REACH = HALF + BIKE; // half a bike across, half a bike along
const PAINT = 60, EARLY = 150; // hatching on the road before it; where rivals pick a side
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Room for it: straight enough on both sides of the mouth to see it in time,
// road enough for two abreast either way round, and nobody coming down on it.
function fits(t, s, d) {
  if (t.halfWidth < 5.8 || s < 300 || s > t.finishS - 200) return false;
  for (let e = -70; e <= 90; e += 5) if (Math.abs(t.interpAt(s + d * e).curv) > (Math.abs(e) < 35 ? 0.0022 : 0.0036)) return false;
  return !(t.def.jumps || []).some((j) => Math.abs(j.sFrac * t.length - s) < 170);
}

export function planPortals(t) {
  t.mouths = []; t.islands = [];
  for (const T of t.def.tunnels || []) for (const [f, d] of [[T.from, -1], [T.to, 1]]) {
    const s = clamp(Math.floor(f * (t.N - 1)), 0, t.N - 1) * t.ds; t.mouths.push({ s, d });
    if (fits(t, s, d)) t.islands.push({ s, d, a: s - (d > 0 ? IN : OUT), b: s + (d > 0 ? OUT : IN) });
    for (const m of t.samples) if ((m.s - s) * d >= 0 && (m.s - s) * d < FACE) m.wallD = m.wallL = m.wallR = Math.min(m.wallD, t.halfWidth + 1.6); // the walls start at the face, not at the first arch
  }
}

// ---- for the player (physics.js) ----------------------------------------------
// q0, q: where they were on the road and where this step puts them. Returns what
// they run into: { side } is the way off it, `at` the nearest free place across;
// `square` means head on, `stop` that they were hardly moving.
export function meet(t, q0, q, v) {
  for (const p of t.mouths) {
    const e = (q.s - p.s) * p.d, e0 = (q0.s - p.s) * p.d, far = Math.abs(q.lateral) - t.halfWidth;
    if (e < FACE + NOSE && e0 >= FACE + NOSE && far > 1.9) { const side = -Math.sign(q.lateral); return v < 6 ? { side, stop: 1, at: q.lateral + side * 0.03, back: -p.d * (e0 - e) } : { square: 1, side, again: { lat: -side * (t.halfWidth - 1.6), back: p.d * -4 } }; }
  }
  for (const p of t.islands) {
    if (q.s < p.a - NOSE || q.s > p.b + NOSE || Math.abs(q.lateral) >= REACH) continue;
    const beside = q0.s > p.a - NOSE && q0.s < p.b + NOSE && Math.abs(q0.lateral) > REACH - 0.2, side = Math.sign(beside ? q0.lateral : q.lateral) || 1, on = q0.s <= p.a - NOSE ? 1 : -1;
    if (beside || REACH - Math.abs(q.lateral) < 0.25) return { side, at: side * REACH, clip: !beside }; // along the flank, or a corner of the nose
    if (v < 6) return { side, stop: 1, at: q.lateral + side * 0.03, back: Math.min(0.2, on > 0 ? q.s - p.a + NOSE : p.b + NOSE - q.s) * on };
    return { square: 1, side, again: { lat: side * 2.6, back: 2 * on } };
  }
  return null;
}
// nobody is put down inside it, or right in front of it
export function besideIt(t, s, lat) {
  for (const p of t.islands) if (s > p.a - 60 && s < p.b + 30 && Math.abs(lat) < 2.4) return (Math.sign(lat) || 1) * 2.6;
  return lat;
}

// ---- for the others ----------------------------------------------------------
// what is ahead of a rival, in the terms ai.js knows: something standing there,
// and the side to take. A side is picked once, away from any truck that will be
// in that lane by then.
export function fork(t, ai, trucks) {
  for (const p of t.islands) {
    const ds = p.a - ai.s; if (ds > EARLY || ai.s > p.b + 1) continue;
    const near = ai.near.truck; if (near && near.ds > 0 && near.ds < ds - 20) return null; // first things first
    if (ai.fork !== p) {
      const when = Math.max(0, ds) / Math.max(ai.speed, 12), cost = (sg) => Math.abs(sg * 2.6 - ai.lateral) + trucks.reduce((c, v) => { const at = v.s + (v.dead ? 0 : v.speed * when); return c + (v.lateral * sg > 0 && at > p.a - 30 && at < p.b + 50 ? 20 : 0); }, 0);
      ai.fork = p; ai.forkSide = cost(1) <= cost(-1) ? 1 : -1;
    }
    ai.passSide = ai.forkSide; return { ds, v: 5, lat: -ai.forkSide };
  }
  if (ai.fork) { ai.fork = null; ai.passSide = 0; }
  return null;
}
// the same concrete for them, whatever state they are in when they get there
export function bump(t, ai, dt) {
  const hold = (s) => { const over = ai.s - s; ai.s -= over; ai.progress -= over; }, knock = (side) => { if (!ai.eliminated && ai.stunTimer <= 0) { ai.stun(1.1); ai.hitV = side * 5; } ai.speed *= 0.35; };
  const was = ai.s - ai.speed * dt;
  for (const p of t.mouths) {
    const e = (ai.s - p.s) * p.d, side = -Math.sign(ai.lateral); if (e > FACE + NOSE || e < 0 || p.d > 0 || Math.abs(ai.lateral) < t.halfWidth + 1.9) continue;
    hold(p.s + p.d * (FACE + NOSE)); if (ai.speed > 6) knock(side); ai.lateral += side * 3 * dt; return true;
  }
  for (const p of t.islands) {
    if (ai.s < p.a - NOSE || ai.s > p.b + NOSE || Math.abs(ai.lateral) >= REACH) continue; const side = Math.sign(ai.lateral) || ai.forkSide || 1;
    if (was > p.a - NOSE || REACH - Math.abs(ai.lateral) < 0.2) { ai.lateral = side * REACH; ai.latVel = Math.max(0, ai.latVel * side) * side; ai.speed = Math.max(Math.min(ai.speed, 4), ai.speed - 14 * dt); return true; }
    hold(p.a - NOSE); if (ai.speed > 6) knock(side); ai.lateral += side * 3 * dt; return true;
  }
  return false;
}
// a machine on its side (o: { x, z, v, dir }), at q on the road
export function slideOff(t, o, q) {
  for (const p of t.islands) {
    if (q.s < p.a - 0.7 || q.s > p.b + 0.7 || Math.abs(q.lateral) >= 1.1) continue; const side = Math.sign(q.lateral) || 1, sm = q.sample, over = side * 1.1 - q.lateral;
    if (Math.abs(q.lateral) < 0.8 && (q.s < p.a || q.s > p.b)) { const back = q.s < p.a ? p.a - 0.7 - q.s : p.b + 0.7 - q.s; o.x += sm.tx * back; o.z += sm.tz * back; o.dir = sm.angle + (back < 0 ? 1 : 0) * Math.PI - side * (back < 0 ? 0.9 : -0.9); o.v *= 0.25; return true; } // end on: thrown back off it
    o.x += sm.nx * over; o.z += sm.nz * over; const rel = Math.atan2(Math.sin(o.dir - sm.angle), Math.cos(o.dir - sm.angle)); if (rel * side < 0) { o.dir = sm.angle - rel * 0.4; o.v *= 0.72; return true; }
  }
  return false;
}
// and the rider who came off it
export function fallOff(t, rd, hint) {
  if (!t.islands.length) return; const c = rd.p.pelvis, q = t.nearest(c.x, c.z, hint), p = t.islands.find((i) => q.s > i.a - 3 && q.s < i.b + 3); if (!p) return;
  const sm = q.sample, top = (e) => (e > -1 && e < 4 ? 9 : 1.2);
  for (const n in rd.p) {
    const a = rd.p[n], o = rd.o[n], dx = a.x - sm.x, dz = a.z - sm.z, lat = dx * sm.nx + dz * sm.nz, s = sm.s + dx * sm.tx + dz * sm.tz, w = HALF + 0.12; if (Math.abs(lat) > w || s < p.a - 0.1 || s > p.b + 0.1 || a.y > sm.y + top((s - p.s) * p.d)) continue;
    const ox = o.x - sm.x, oz = o.z - sm.z, os = sm.s + ox * sm.tx + oz * sm.tz, end = os <= p.a - 0.1 ? p.a - 0.1 - s : os >= p.b + 0.1 ? p.b + 0.1 - s : 0, side = (Math.sign(lat) || 1) * w - lat;
    if (end) { a.x += sm.tx * end; a.z += sm.tz * end; } else { a.x += sm.nx * side; a.z += sm.nz * side; } // back the way it came, or out of the flank
    o.x += (a.x - o.x) * 0.5; o.z += (a.z - o.z) * 0.5;
  }
}

// ---- what it looks like ---------------------------------------------------------
const PAL = { black: hex(0x1a1815), yellow: hex(0xb98a1e) }, WORN = [0.7, 0.05, 0.75, 0], BACK = [0.5, 0.05, 0.55, 0.12]; // the yellow throws a little light back
// stripes running down and away from the middle: go round me, either side.
// P(u, y) is the surface, u from -1 to 1 across it
function stripes(K, P, y0, y1, seg, back = BACK, drop = 0.55, pitch = 0.44) {
  for (let i = 0; i < seg; i++) {
    const u0 = -1 + (2 * i) / seg, u1 = -1 + (2 * (i + 1)) / seg; K.quad('kit', P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1), PAL.black, WORN);
    for (let k = -1; k * pitch < y1 - y0 + drop; k++) {
      const at = (u, h) => clamp(y0 + k * pitch + h - Math.abs(u) * drop, y0, y1), q = [at(u0, 0), at(u1, 0), at(u1, pitch / 2), at(u0, pitch / 2)]; if (q[2] - q[1] < 0.01 && q[3] - q[0] < 0.01) continue;
      K.quad('kit', P(u0, q[0], 0.008), P(u1, q[1], 0.008), P(u1, q[2], 0.008), P(u0, q[3], 0.008), PAL.yellow, back);
    }
  }
}
function nose(K, dark) { // at the origin, pointing down +z. In the dark its paint has to do more
  const R = HALF - 0.02, back = dark ? [0.5, 0.05, 0.55, 0.55] : BACK; stripes(K, (u, y, o = 0) => [Math.sin(u * 1.57) * (R + o), y, Math.cos(u * 1.57) * (R + o)], -0.4, 1.22, 8, back);
  for (let i = 0; i < 8; i++) { const a = -1.57 + i * 0.3925, b = a + 0.3925; K.quad('kit', [0, 1.22, 0], [Math.sin(a) * R, 1.22, Math.cos(a) * R], [Math.sin(b) * R, 1.22, Math.cos(b) * R], [0, 1.22, 0], COL.rust, S.rust); }
  for (const x of [-0.34, 0.34]) K.beam([x, 0.9, -0.2], [x, 2.95, -0.2], 0.09, { surf: S.rust });
  K.box('kit', 0.98, 1.5, 0.05, { y: 1.42, z: -0.16, col: COL.dark, surf: S.rust }); stripes(K, (u, y, o = 0) => [u * 0.47, y, -0.13 + o], 1.46, 2.88, 2, back, 0.5, 0.5);
  for (const x of [-0.42, 0.42]) for (const y of [1.55, 2.8]) K.cyl('kit', 0.05, 0.045, 0.03, 8, { x, y, z: -0.12, rx: 1.57, col: hex(0xd07a18), surf: [0.3, 0, 0, dark ? 3 : 1.1] });
  K.box('kit', 0.26, 0.08, 0.26, { y: 2.95, z: -0.2, col: COL.dark, surf: S.rust }); K.lathe('kit', [[0.13, 0], [0.14, 0.1], [0.11, 0.2], [0.02, 0.25]], 10, { y: 3.03, z: -0.2, col: hex(0xff9a2a), surf: [0.5, 0, 0, 9] }); // one lamp that still works
  for (const [x, z] of [[-0.12, -0.32], [0.12, -0.32], [-0.12, -0.08], [0.12, -0.08]]) K.beam([x, 3.02, z], [x * 0.5, 3.29, -0.2 + (z + 0.2) * 0.5], 0.02, { surf: S.rust });
}
// a yellow diamond on a post: the road divides
function divides(K) {
  K.beam([0, -0.6, -0.06], [0, 2.5, -0.06], 0.09, { surf: S.rust }); const c = 2.05, h = 0.78, q = (k, z, col, surf) => K.quad('kit', [0, c - h * k, z], [h * k, c, z], [0, c + h * k, z], [-h * k, c, z], col, surf);
  q(1, 0, PAL.black, WORN); q(0.93, 0.012, PAL.yellow, BACK); K.quad('kit', [0, c - h, -0.02], [-h, c, -0.02], [0, c + h, -0.02], [h, c, -0.02], COL.dark, S.rust);
  const bar = (a, b) => K.beam([a[0], a[1], 0.012], [b[0], b[1], 0.012], 0.1, { t2: 0.02, col: PAL.black, surf: WORN }); bar([0, c - 0.42], [0, c - 0.12]); for (const x of [1, -1]) { bar([0, c - 0.14], [x * 0.24, c + 0.06]); bar([x * 0.24, c + 0.03], [x * 0.24, c + 0.36]); }
}
export function drawPortals(W) {
  const t = W.t, K = W.kit, night = !!t.def.night, P = [], U = [], I = [], w = t.halfWidth + 2.1, X = w + 0.1;
  for (const p of t.mouths) { // the lining is an arch and the opening is square: wall up the corners
    const m = t.interpAt(p.s); K.stretch(p.s + p.d); K.at(m.x, m.y, m.z, m.angle + (p.d < 0 ? Math.PI : 0), () => { for (const q of [1, -1]) for (const [a, b] of [[[X, 2.4], [w * 0.98, 2.6]], [[w * 0.98, 2.6], [w * 0.85, 4.4]], [[w * 0.85, 4.4], [w * 0.49, 5.6]]]) for (const f of [1, -1]) { const c = [q * X, 5.7, -0.25], A = [q * a[0], a[1], -0.25], D = [q * b[0], b[1], -0.25]; if (q * f > 0) K.quad('kit', c, D, A, c, COL.concD); else K.quad('kit', c, A, D, c, COL.concD); } });
  }
  for (const p of t.islands) {
    const m = t.interpAt(p.s), y = (e) => t.heightAt(p.s + p.d * e), grade = (y(8) - y(-5)) / 13; K.stretch(p.s + p.d);
    K.at(m.x, m.y, m.z, m.angle + (p.d < 0 ? Math.PI : 0), () => {
      K.box('kit', 0.92, 6.8, 4.9, { y: -1, z: 1.5, col: COL.concD, ao: 0.6 }); K.box('kit', 1.0, 1.35, 5, { y: -1, z: 1.5, col: COL.conc }); // the pier and its foot
      K.box('kit', 1.5, 0.45, 5, { y: 4.62, z: 1.5, col: COL.conc }); K.box('kit', 2.4, 0.5, 5.1, { y: 5.05, z: 1.5, col: COL.conc }); // and what it carries
      K.box('kit', 0.94, 0.3, 4.9, { y: 1.15, z: 1.5, col: COL.yellow, surf: S.paint }); for (const x of [-0.45, 0.45]) for (const z of [-0.93, 3.93]) K.box('kit', 0.11, 2.4, 0.11, { x, y: 0, z, col: COL.rust, surf: S.rust });
      for (const [z0, z1] of [[3.9, OUT - 0.48], [-0.9, -IN + 0.48]]) { const f = Math.sign(z1 - z0); K.hull(f > 0 ? [[z0, -0.6], [z1, -0.6], [z1, 1.02], [z0, 1.3]] : [[z1, -0.6], [z0, -0.6], [z0, 1.3], [z1, 1.02]], 0.5, 0.33, { col: COL.conc, surf: S.conc }); K.at(0, 0, z1, f > 0 ? 0 : Math.PI, () => nose(K, night || f < 0)); }
      for (const u of [-1, 1]) for (let k = 0; k < 14; k++) { const x0 = u * (0.75 + k * 0.62), x1 = x0 + u * 0.31, lean = u * 0.3; if (Math.abs(x1) > X + 1) break; const A = [x0, 5.72, 4.47], D = [x1, 5.72, 4.47], E = [x1 - lean, 6.38, 4.47], F = [x0 - lean, 6.38, 4.47]; if (u > 0) K.quad('kit', A, D, E, F, PAL.yellow, BACK); else K.quad('kit', D, A, F, E, PAL.yellow, BACK); } // the bar across the top, striped to be seen from far off
    }, -Math.atan(grade));
    for (const q of [1, -1]) { const e = 118, i = t.interpAt(p.s + p.d * e), dd = t.halfWidth + 2; if (t.isOnBridge(p.s + p.d * e)) break; K.stretch(p.s + p.d * e); K.at(i.x + i.nx * dd * q, i.y - 0.3, i.z + i.nz * dd * q, i.angle + (p.d < 0 ? Math.PI : 0), () => divides(K), 0, q * 0.05); }
    // worn hatching that opens out in front of either end and steers you off the middle line
    for (const [e0, f] of [[OUT + 0.3, 1], [-IN - 0.3, -1]]) {
      const n = Math.round(PAINT / 3), base = P.length / 3; for (let i = 0; i <= n; i++) {
        const e = e0 + (f * PAINT * i) / n, q = t.interpAt(p.s + p.d * e), w = 1.05 - 0.93 * (i / n); for (const k of [1, -1]) { P.push(q.x + q.nx * w * k, q.y + 0.035, q.z + q.nz * w * k); U.push(k > 0 ? 0 : 1, i / n); }
        K.stretch(p.s + p.d * e); if (i && i % 2 === 0 && i < n) for (const k of [1, -1]) K.at(q.x + q.nx * w * k, q.y + 0.01, q.z + q.nz * w * k, q.angle, () => { K.box('kit', 0.13, 0.05, 0.11, { col: COL.dark, surf: S.rust }); K.box('kit', 0.1, 0.03, 0.12, { y: 0.012, col: hex(0xd07a18), surf: [0.3, 0, 0, night || f < 0 ? 5 : 1.2] }); }); // studs along its edges
        if (i) { const a = base + i * 2; if (p.d * f > 0) I.push(a - 2, a - 1, a, a, a - 1, a + 1); else I.push(a - 2, a, a - 1, a, a + 1, a - 1); }
      }
      if (night || f < 0) for (let e = PAINT + 6; e < 130; e += 8) { const q = t.interpAt(p.s + p.d * (e0 + f * e)); K.stretch(p.s + p.d * (e0 + f * e)); K.at(q.x, q.y + 0.01, q.z, q.angle, () => { K.box('kit', 0.15, 0.05, 0.12, { col: COL.dark, surf: S.rust }); K.box('kit', 0.12, 0.03, 0.13, { y: 0.012, col: hex(0xd07a18), surf: [0.3, 0, 0, 5] }); }); } // and, in the dark, a line of them leading up to it
    }
  }
  if (!I.length) return;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 2560; const g = cv.getContext('2d'); g.strokeStyle = g.fillStyle = '#c39a35';
  g.fillRect(4, 0, 12, 2560); g.fillRect(112, 0, 12, 2560); for (let y2 = -60; y2 < 2500; y2 += 118) { g.beginPath(); g.moveTo(16, y2); g.lineTo(64, y2 + 70); g.lineTo(112, y2); g.lineTo(112, y2 + 44); g.lineTo(64, y2 + 114); g.lineTo(16, y2 + 44); g.fill(); }
  let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 4400; i++) { g.globalAlpha = 0.25 + r() * 0.6; g.beginPath(); g.ellipse(r() * 128, r() * 2560, 0.5 + r() * r() * 5, 1 + r() * r() * 22, 0, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.flipY = false;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.74, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const me = new THREE.Mesh(geo, mat); me.receiveShadow = true; W.scene.add(me); t.disposables.push(tex, mat, geo);
}
