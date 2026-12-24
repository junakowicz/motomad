// Set-piece bench: where they land on every stage, how wide the lane stays,
// what the pack does about it, and pictures of each one.
import * as THREE from '/node_modules/three/build/three.module.js';
import * as B from '/tools/moto.js';
import { TRACKS } from '/src/game/tracks.js';
export { B };
export const ids = TRACKS.map((t) => t.id);
// put exactly one event of this kind on the road, wherever it fits
export function only(kind, a = 0.14, b = 0.9) {
  const S = B.G.pieces; S.list = []; for (const k in S.parts) for (const o of S.parts[k]) o.visible = false;
  for (let i = 0; i < 12; i++) if (S.add(kind, S.site(kind, a, b))) return S.list[0]; return null;
}
// widest strip of asphalt a bike (0.35 either side) can use, at the tightest point
export function lane(p) {
  const t = B.G.track, hw = t.halfWidth; let worst = 99, at = 0;
  for (let s = p.s - 40; s < p.s + 160; s += 1) {
    let run = 0, best = 0;
    for (let l = -hw; l <= hw; l += 0.1) { const m = t.interpAt(s), x = m.x + m.nx * l, z = m.z + m.nz * l;
      const hit = p.solids.some(({ a, b, r }) => { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, k = L ? Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / L)) : 0; return Math.hypot(x - a.x - dx * k, z - a.z - dz * k) < r + 0.35; });
      run = hit ? 0 : run + 0.1; best = Math.max(best, run); }
    if (best < worst) { worst = best; at = s - p.s; }
  }
  return [+worst.toFixed(1), at];
}
export function census(id, n = 30) {
  B.start(id, { solo: true }); const S = B.G.pieces, o = { id, hw: B.G.track.halfWidth, counts: [0, 0, 0, 0], kinds: {} };
  for (let i = 0; i < n; i++) { S.reset(); o.counts[S.list.length]++; for (const p of S.list) o.kinds[p.kind] = (o.kinds[p.kind] || 0) + 1; } return o;
}
// ride at it with the pack around; a careful rider takes the open lane
export function run(id, kind, { dodge = true, secs = 30, speed = 45 } = {}) {
  B.start(id, { solo: true }); const G = B.G, p = only(kind); if (!p) return { id, kind, none: true };
  const P = G.player, s0 = Math.max(30, p.s - speed * p.lead - 760 + 0 * speed); P.placeAt(s0, 0); P.speed = speed; G.ais.forEach((a, i) => { a.s = a.progress = s0 - 30 + i * 9; a.speed = speed; });
  let crash = 0, why = null, seen = null, minGap = 99; const hits = new Set(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  B.drive(() => { const m = G.track.interpAt(P.info.s + 6 + P.speed * 0.55), l = dodge && p.state !== 'wait' && P.info.s < p.far + 5 ? p.gap : 0; return { throttle: P.speed < speed ? 1 : 0, brake: 0, steer: Math.max(-1, Math.min(1, wrap(Math.atan2(m.x + m.nx * l - P.x, m.z + m.nz * l - P.z) - P.heading) * 4.2)) }; });
  let was = false; const st = G.ais.map((a) => { const f = a.stun.bind(a); a.stun = (d) => { if (d === 1.1) hits.add(a); f(d); }; return a; });
  for (let i = 0; i < secs * 60; i++) { B.step(); if (P.crashed && !was && p.state !== 'wait') { crash++; why = [+(P.info.s - p.s).toFixed(1), +P.info.lateral.toFixed(1), +p.t.toFixed(1), p.state, 'truck ' + Math.min(...G.tankers.list.map((v) => Math.round(Math.abs(v.s - P.info.s))))]; } was = P.crashed; if (p.state !== 'wait' && seen === null) seen = +((p.s - P.info.s) / Math.max(P.speed, 1)).toFixed(1); if (p.solids.length && i % 6 === 0) minGap = Math.min(minGap, lane(p)[0]); }
  return { id, kind, warn: seen, lane: minGap, struck: p.struck || 0, gap: +p.gap.toFixed(1), crash, why, passed: P.info.s > p.far && p.far < 1e8 || P.info.s > p.s, aiHit: hits.size, aiPast: st.filter((a) => a.s > p.s).length };
}
let out = null;
export function film(id, kind, times, view, { W = 640, H = 400, C = 3, speed = 40, chase = true } = {}) {
  B.start(id, { solo: true }); const G = B.G, p = only(kind); if (!p) return null; const P = G.player; P.placeAt(Math.max(30, p.s - speed * p.lead - 5), 0); P.speed = speed;
  if (!G.fx.benched) { G.fx.benched = true; const r = G.fx.render.bind(G.fx); G.fx.render = (sc, cam, ...a) => { G.gdepth.render(sc, cam); return r(sc, cam, ...a); }; }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  B.drive(() => { const m = G.track.interpAt(P.info.s + 6 + P.speed * 0.55), l = p.state === 'wait' ? 0 : p.gap; return { throttle: P.speed < speed ? 1 : 0, brake: 0, steer: Math.max(-1, Math.min(1, wrap(Math.atan2(m.x + m.nx * l - P.x, m.z + m.nz * l - P.z) - P.heading) * 4.2)) }; });
  for (let i = 0; i < 300 && p.state === 'wait'; i++) B.step();
  const o = document.createElement('canvas'); o.width = W * C; o.height = H * Math.ceil(times.length / C); const g = o.getContext('2d'); let k = 0;
  times.forEach((t, i) => { while (k < t * 60) { B.step(); k++; } B.shoot([view || B.V.chase], { w: W, h: H, cols: 1 }); g.drawImage([...document.querySelectorAll('canvas')].find((e) => e.style.zIndex === '100001'), (i % C) * W, Math.floor(i / C) * H); });
  out = o; return { s: p.s, side: p.side, gap: p.gap };
}
export const send = async (url) => fetch(url, { method: 'POST', body: await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.88)) }).then((r) => r.text());
// cost: median and worst frame while it happens (gl.readPixels forces the GPU to finish)
export function cost(id, kind) {
  B.start(id, { solo: true }); const G = B.G, p = only(kind); if (!p) return kind + ' none'; const P = G.player, gl = G.renderer.getContext(), px = new Uint8Array(4), speed = 40; G.renderer.setSize(1440, 900, false); G.fx.resize(1440, 900); G.gdepth.resize(1440, 900);
  P.placeAt(Math.max(30, p.s - speed * (p.lead + 2)), 0); P.speed = speed; const before = [], during = []; const F = () => { const t = performance.now(); B.step(true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  for (let i = 0; i < 30; i++) F(); for (let i = 0; i < 400; i++) { const w = p.state === 'wait', t = F(); (w ? before : during).push(t); }
  const q = (a, f) => +[...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * f)].toFixed(1); return { kind, before: [q(before, 0.5), q(before, 1)], during: [q(during, 0.5), q(during, 0.95), q(during, 1)] };
}
// a restart must put every tree back
export function restore(id) {
  B.start(id, { solo: true }); const G = B.G, sum = () => G.world.flora.meshes.reduce((a, m) => a + m.instanceMatrix.array.reduce((x, y) => x + Math.abs(y), 0), 0), a = sum(); const p = only('stack'); if (!p) return 'none';
  const v = new THREE.Vector3(); G.pieces.mow(G.pieces.at(p.s, 60), G.pieces.at(p.s, -60), 15); void v; const n = G.pieces.mown.length, b = sum(); G.restart(); return { cut: n, changed: a !== b, restored: Math.abs(sum() - a) < 1e-3 * 1, max: G.pieces.list.length };
}
