// ---------------------------------------------------------------------------
// How sharply a road may bend up and down.
//
// The faster you go, the gentler the top of a rise has to be, or the road falls
// away quicker than you can. Real roads are laid for the speed that is ridden on
// them: so are these, for the fastest machine there is. A crest you do leave the
// ground on is there on purpose (`jumps` of a track), and nothing else is.
//
// The roads up and down the hills stay where they are. Only the corners between
// one slope and the next are rounded off, over as many metres as it takes.
// ---------------------------------------------------------------------------
const G = 9.81, bend = (kmh) => G / (kmh / 3.6) ** 2; // the crest that just lifts you at this speed
export const CREST = { asphalt: bend(340), dirt: bend(290) }; // no wheel leaves the bare road below this
const DIP = 1.6;             // the foot of a slope only presses you down: it may be this much sharper
const CALM = 0.19;           // `calm` roads: nobody is pushed or lifted by more of their weight than this, at the speed that can be ridden there
const JUMP = [150, bend(620)]; // before and behind a jump, so many metres nearly straight: you land on a road, not beyond the edge of a hill

// y: heights of the samples, d: metres from each to the next, jumps: where along it the jumps are, in metres
// turn: how sharply the road bends to the side, for calm roads only
export function easeRoad(y, d, surface, jumps = [], turn = null) {
  const n = y.length, top = CREST[surface] || CREST.asphalt, c = new Float64Array(n), at = new Float64Array(n); for (let i = 1; i < n; i++) at[i] = at[i - 1] + d[i - 1];
  for (let i = 0; i < n; i++) { let k = 1; for (const s of jumps) k = Math.min(k, Math.max(0, (Math.abs(at[i] - s) - JUMP[0]) / 60)); c[i] = JUMP[1] + (Math.max(top, JUMP[1]) - JUMP[1]) * k; }
  if (turn) { const v = pace(turn, d); for (let i = 0; i < n; i++) c[i] = Math.min(c[i], CALM * G / v[i]); }
  const foot = turn ? 1 : DIP, back = turn ? 140 : 26, rounds = turn ? 20 : 6;
  const g = new Float64Array(n - 1), out = Float64Array.from(y); let sharp = false;
  for (let i = 0; i < n - 1; i++) { g[i] = (y[i + 1] - y[i]) / d[i]; if (i && (g[i - 1] - g[i] > c[i] * d[i] || g[i] - g[i - 1] > c[i] * foot * d[i])) sharp = true; }
  if (!sharp) return out; // most of the old roads
  const want = Float64Array.from(y), hi = new Float64Array(n - 1), lo = new Float64Array(n - 1);
  for (let round = 0; round < rounds; round++) {
    // the steepest and the flattest line that never turns quicker than it may; half way between them it does not either
    for (let i = 0; i < n - 1; i++) hi[i] = lo[i] = (want[i + 1] - want[i]) / d[i];
    for (let i = 1; i < n - 1; i++) { const m = c[i] * d[i]; hi[i] = Math.min(hi[i], hi[i - 1] + m * foot); lo[i] = Math.max(lo[i], lo[i - 1] - m); }
    for (let i = n - 3; i >= 0; i--) { const m = c[i + 1] * d[i + 1]; hi[i] = Math.min(hi[i], hi[i + 1] + m); lo[i] = Math.max(lo[i], lo[i + 1] - m * foot); }
    out[0] = y[0]; for (let i = 0; i < n - 1; i++) out[i + 1] = out[i] + d[i] * (hi[i] + lo[i]) / 2;
    if (round === rounds - 1) break;
    // what that has added up to by the end of the road: given back slowly, over a few hundred metres
    let off = out.map((v, i) => y[i] - v); for (let k = 0; k < 3; k++) off = blur(off, back);
    for (let i = 0; i < n; i++) want[i] += off[i];
  }
  return out;
}

// the square of the speed the fastest machine can have at every place: what the bends let through, and what can be gained or lost between them
function pace(turn, d) {
  const n = turn.length, v = new Float64Array(n), most = (320 / 3.6) ** 2; for (let i = 0; i < n; i++) v[i] = Math.min(most, 1.3 * G / Math.max(1e-5, Math.abs(turn[i])));
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], v[i - 1] + 22 * d[i - 1]); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], v[i + 1] + 22 * d[i]);
  return v;
}

function blur(a, w) {
  const n = a.length, out = new Float64Array(n); let sum = 0, m = 0;
  for (let i = -w; i < n; i++) { if (i + w < n) { sum += a[i + w]; m++; } if (i - w - 1 >= 0) { sum -= a[i - w - 1]; m--; } if (i >= 0) out[i] = sum / m; }
  return out;
}
