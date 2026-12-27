// ---------------------------------------------------------------------------
// The ground of PIPE DREAM, and which parts of the road have a roof. Places
// are metres from Monomer (u), left is left on the way to Bitomer, whichever
// way the road is ridden.
// ---------------------------------------------------------------------------
export const RAD = 13, UP = 7.4; // the bore: its radius inside, and how far its axis lies over the road
export const SKIN = 0.75; // how thick the main is
export const BIG = 26, AX = 25.14; // the trunk main the road rides on: its radius outside, and how far its axis lies under the deck
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const wob = (x, z) => Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017) * 0.6 + Math.sin(x * 0.057 - z * 0.043) * 0.4; // -1..1

// the numbers everybody here needs, once per track
export function plan(t) {
  if (t.pd) return t.pd;
  const L = t.length, rev = t.def.zones[0].from > 0.5, U = Object.fromEntries(Object.entries(t.def.marks).map(([k, v]) => [k, v * L])), S = (u) => (rev ? L - u : u), y = (u) => t.heightAt(S(u));
  const m = t.interpAt(S((U.gap + U.slit) / 2)), g = rev ? -1 : 1;
  const pd = (t.pd = { U, L, rev, S, y, mid: { x: m.x, z: m.z, fx: m.tx * g, fz: m.tz * g, lx: m.nx * g, lz: m.nz * g, y: m.y }, half: (U.slit - U.gap) / 2 });
  pd.farm = y(U.ramp * 0.5); pd.plain = y(U.hallE) - 0.4; pd.deck = y(U.gap); pd.floor = pd.plain - 43.5; // the floor of the dry lake the trunk main crosses
  const frame = (u) => { const q = t.interpAt(S(u)); return { x: q.x, z: q.z, fx: q.tx * g, fz: q.tz * g }; }; pd.shore = [frame(U.top), frame(U.down)]; // its two banks run straight across
  pd.fall = U.top + 150; pd.pump = U.sleeve + 385; // the frozen fall over the road, and the pumping engine
  pd.gap = [U.sleeve - 15, U.sleeve + 15]; // a length of the trunk that was never put in
  pd.open = [[U.top + 206, 38, -1], [U.sleeve + 150, 40, 1], [U.sleeve + 262, 36, -1]]; // landings beside the deck whose rail has gone: from here one can go down. [u, metres, side]
  // roofs: [from, to, how much of a tunnel it is]
  pd.roofs = [[U.b1 + 2, U.gap - 2, 1], [U.gap + 12, U.slit + 6, 0.45], [U.hall + 9, U.hallE - 9, 0.9], [pd.fall - 13, pd.fall + 13, 0.5], [pd.gap[0] + 3, pd.gap[1] - 3, 0.4], [pd.pump - 17, pd.pump + 17, 0.5], [U.am, U.amE, 0.75], [U.sort - 2, U.sortE - 13, 0.9]];
  return pd;
}

// Everything that asks a track what is overhead (the light, the echo, aircraft,
// the high cameras, whoever scatters stones) hears about these roofs. Called when
// the land has been measured, so no hill is heaped on top of them.
function roofed(t) {
  const { U, S, roofs } = plan(t), R = roofs.map(([a, b, k]) => [Math.min(S(a), S(b)), Math.max(S(a), S(b)), k]);
  t.isInTunnel = (s) => { for (const r of R) if (s >= r[0] && s <= r[1]) return true; return false; };
  t.tunnelAt = (s) => { let k = 0; for (const r of R) k = Math.max(k, r[2] * clamp((Math.min(s - r[0], r[1] - s) + 8) / 22)); return k; };
  // where there is a wall on either side, metres from the middle of the road: [u, left, right]
  const W = t.wallDist, E = t.halfWidth + 1.15, B = 10.1, keys = [
    [U.ramp + 20, W, W], [U.b1 - 14, B, B], [U.slit - 6, B, B], [U.slit + 26, E + 0.6, E], [U.slit + 62, W, E], // rails take over from here
  ], back = [[U.hallE + 6, W, W], [U.hallE + 46, E, E], [U.am + 3, E, E], [U.am + 24, B, B], [U.amE - 24, B, B], [U.amE - 3, E, E], [U.amE + 120, E, E], [U.amE + 158, 10.5, 10.5], [U.amE + 166, 10.5, 10.5]];
  const V = (U.hall + U.hallE) / 2, hall = [[V - 52, W, W], [V - 12, 7.7, 7.7], [V + 12, 7.7, 7.7], [V + 52, W, W]];
  const lim = (t.pdLim = (u) => { for (const K of [keys, hall, back]) { if (u < K[0][0] || u > K[K.length - 1][0]) continue; let i = 1; while (u > K[i][0]) i++; const a = K[i - 1], b = K[i], q = ss(a[0], b[0], u); return [lerp(a[1], b[1], q), lerp(a[2], b[2], q)]; } return null; });
  const { rev, L } = plan(t), uOf = (s) => (rev ? L - s : s);
  // the planners' rails stay where the road lies on open ground; on the bridges and in the valve hall there are walls of its own
  const mine = (u) => (u > U.ramp && u < U.slit + 7) || (u > U.hall - 4 && u < U.amE + 90) || (u > U.sort - 1 && u < U.sortE - 12); t.rails = t.rails.flatMap(([a, b, sd]) => { const out = []; let p = -1; for (let i = a; i <= b + 1; i++) { const on = i <= b && !mine(uOf(t.samples[i].s)); if (on && p < 0) p = i; if (!on && p >= 0) { if (i - p > 8) out.push([p, i - 1, sd]); p = -1; } } return out; });
  // one more where the road leaves the main through its side
  { const at = (u) => t.samples.findIndex((m) => m.s >= (rev ? L - u : u)), [a, b] = [at(U.slit + 7), at(U.slit + 62)].sort((x, y) => x - y); t.rails.push([a, b, rev ? -1 : 1]);
    // and on the other side the rail of the bend starts right at the end of the kerb
    const g = [at(U.slit + 4), at(U.slit + 40)].sort((x, y) => x - y), o = t.rails.find((r) => r[2] === (rev ? 1 : -1) && r[0] <= g[1] && r[1] >= g[0]); if (o) { if (rev) o[1] = g[1]; else o[0] = g[0]; } }
  for (const m of t.samples) { const u = uOf(m.s), l = lim(u) || ((u > U.hall - 4 && u < U.hallE + 8) || (u > U.sort - 1 && u < U.sortE - 12) ? [W, W] : null); if (!l) continue; const [a, b] = rev ? [l[1], l[0]] : l, both = (u > U.slit + 26 && u < U.hall - 4) || (u > U.amE + 90 && u < U.sort - 4); m.wallL = both ? Math.min(a, m.wallL) : a; m.wallR = both ? Math.min(b, m.wallR) : b; m.wallD = Math.min(m.wallL, m.wallR);
    for (const [a0, n, sd] of plan(t).open) { const q = Math.min(u - a0, a0 + n - u); if (q < 0) continue; const w = q < 7 ? lerp(E, W, ss(0, 7, q)) : W + 9 * clamp((q - 10) / 3); if ((sd > 0) !== rev) m.wallL = w; else m.wallR = w; } } // where the rails of a bend are there as well, the nearer one counts
}

export function dig(h, x, z, q, land) {
  const t = land.t, pd = plan(t); if (!t.pdLim) roofed(t);
  const { U, rev, L, mid } = pd, s = t.samples[q.i].s, u = rev ? L - s : s, lat = rev ? -q.lat : q.lat, d = q.d, w = wob(x, z);
  // --- the farm: flat, and a cutting for the ramp
  if (u < U.b1) {
    const flat = pd.farm - 0.45 + w * 0.12, k = ss(U.ramp - 60, U.ramp + 10, u); h = lerp(h, flat + ss(90, 420, d) * w * 3, Math.max(k, 0.85 * ss(260, 60, d)) * ss(-1, 12, d - 5));
    if (u > U.ramp) { const cut = ss(17.6, 14.2, d); h = lerp(h, q.y - 1.4, cut); }
  }
  // --- the main lies in the ground, its back showing; nothing may come up through its floor
  else if (u < U.slit + 8 && !(u > U.gap - 40)) h = bury(h, d, q, pd, w, 1);
  if (u > U.gap - 40 && u < U.slit + 150) {
    const ax = (x - mid.x) * mid.fx + (z - mid.z) * mid.fz, v = (x - mid.x) * mid.lx + (z - mid.z) * mid.lz, near = Math.abs(v); // along the bridge, and across it
    let top = pd.farm - 1 + w * 1.4 + ss(60, 300, near) * w * 5; top = lerp(top, pd.deck - 0.4, ss(40, 78, ax)); // the far bank is level with the road
    if (near < 19 && ax < 0) top = lerp(pd.deck - UP + 0.4, top, ss(16.5, 19, near)); if (ax > 0 && u < U.slit + 8) top = lerp(pd.deck - 7, top, ss(16, 18.5, near));
    const bend = v * (v > 0 ? -0.42 : -0.3) + Math.sin(v * 0.019) * 16 * ss(30, 120, near), a = Math.abs(ax - bend), half = pd.half - 16 + Math.sin(v * 0.05) * 5 * ss(16, 50, near) + w * 3;
    const floor = pd.deck - 54 + near * 0.012 + w * 1.6, wall = ss(half + 3, half - 17, a) * 0.72 + ss(half - 20, half - 62, a) * 0.28, e = ss(620, 380, near);
    const g = lerp(top, floor, wall * e); h = u > U.slit + 8 ? lerp(g, h, ss(U.slit + 60, U.slit + 140, u) * (1 - wall)) : g;
    if (u > U.slit + 8 && d < 26) h = lerp(q.y - 0.42, h, ss(13, 26, d) * (1 - 0));
  }
  // --- floors to build on
  const pad = (a, b, wide) => ss(a - 30, a, u) * ss(b + 30, b, u) * ss(wide + 30, wide, d); let k = Math.max(pad(U.hall, U.hallE, 62), 0); if (k > 0) h = lerp(h, q.y - 0.5, k); k = pad(U.sort, U.sortE + 40, 100); if (k > 0) h = lerp(h, pd.y(U.sort) - 0.5, k);
  // --- the plain, a long way under the road
  k = ss(U.hallE - 6, U.hallE + 50, u) * ss(U.amE + 210, U.amE + 90, u); if (k > 0) {
    let far = pd.plain - 0.2 + w * 0.35 * ss(6, 40, d) + ss(120, 600, d) * (w * 5 + 1.5); // and in it the bed of a lake that has gone
    const [p, e] = pd.shore, bed = ss(-175, -30, (x - p.x) * p.fx + (z - p.z) * p.fz) * ss(185, 50, (x - e.x) * e.fx + (z - e.z) * e.fz); if (bed > 0) far = lerp(far, pd.floor + w * 0.5, bed * (1 - 0.92 * ss(430 + w * 70, 650 + w * 40, d)));
    h = lerp(h, far, k); if (d < 14) h = Math.min(h, q.y - 0.75); }
  return h;
}
function bury(h, d, q, pd, w, up) { const g = pd.farm - 0.6 + w * 1.6 * ss(16, 60, d) + ss(80, 420, d) * (w * 7 + 2) * up; void h; return lerp(q.y - UP + 0.4, g, ss(16.5, 19.5, d)); }
