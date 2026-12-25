// ---------------------------------------------------------------------------
// The turtle that draws a road: straights and arcs in real metres, climbs via
// dy, and named marks that become the exact fractions for tunnels, bridges,
// jumps and scenery zones. Used by tracks.js and by worlds/*.js.
// ---------------------------------------------------------------------------
export function makeRoute(cmds) {
  let x = 0, z = 0, h = 0, y = 0, dist = 0;
  const pts = [[0, 0, 0]];
  const marks = {};
  const SEG = 85; // control-point spacing on straights
  for (const c of cmds) {
    if (c.mark) {
      marks[c.mark] = dist;
      continue;
    }
    if (c.s != null) {
      const n = Math.max(1, Math.round(c.s / SEG));
      const step = c.s / n, dy = (c.dy || 0) / n;
      for (let i = 0; i < n; i++) {
        x += Math.sin(h) * step;
        z += Math.cos(h) * step;
        y += dy;
        dist += step;
        pts.push([+x.toFixed(1), +y.toFixed(2), +z.toFixed(1)]);
      }
    } else if (c.a != null) {
      // arc: a = degrees (positive = left), r = radius
      const ang = (c.a * Math.PI) / 180;
      const len = Math.abs(ang) * c.r;
      const n = Math.max(2, Math.round(len / 70));
      const dh = ang / n, step = len / n, dy = (c.dy || 0) / n;
      for (let i = 0; i < n; i++) {
        h += dh;
        x += Math.sin(h) * step;
        z += Math.cos(h) * step;
        y += dy;
        dist += step;
        pts.push([+x.toFixed(1), +y.toFixed(2), +z.toFixed(1)]);
      }
    }
  }
  return {
    points: pts,
    length: dist,
    frac: (m) => (marks[m] ?? 0) / dist,
  };
}

// zones laid end to end: [kind, mark it starts at]
export const chain = (route, list) => list.map(([kind, m], i) => ({ kind, from: m ? route.frac(m) : 0, to: i + 1 < list.length ? route.frac(list[i + 1][1]) : 1 }));
