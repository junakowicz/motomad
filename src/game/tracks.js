// Point-to-point stages (A -> B), each roughly the length of three laps of
// the old circuits. Routes are authored with a tiny turtle builder: straights
// and arcs in real metres, elevation via dy, and named marks that become the
// exact fraction anchors for tunnels, bridges and jumps.

function makeRoute(cmds) {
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

// ------------------------------------------------------------- the stages

const riviera = makeRoute([
  { s: 480 },
  { a: -65, r: 220 },
  { s: 300, dy: 5 },
  { a: 55, r: 190 },
  { s: 260 },
  { a: -100, r: 130 },
  { s: 420, dy: 4 },
  { mark: 'tunA' }, { s: 90 }, { a: 40, r: 260 }, { s: 120 }, { mark: 'tunB' },
  { s: 220, dy: -4 },
  { a: -20, r: 240 },
  { s: 300 },
  { mark: 'brA' }, { s: 150, dy: 1 }, { a: 25, r: 300 }, { s: 100 }, { mark: 'brB' },
  { s: 260, dy: -3 },
  { a: 90, r: 120 },
  { s: 300, dy: 4 },
  { a: -50, r: 260 },
  { s: 420, dy: -5 },
  { a: 60, r: 170 },
  { s: 320 },
  { a: -60, r: 170 },
  { s: 430 },
  { a: 25, r: 240 },
  { s: 480 },
]);

const valley = makeRoute([
  { s: 600 },
  { a: 35, r: 380 },
  { s: 500, dy: 6 },
  { a: -45, r: 320 },
  { s: 420 },
  { mark: 'tunA' }, { s: 300, dy: 4 }, { mark: 'tunB' },
  { s: 260 },
  { a: 60, r: 260 },
  { s: 550, dy: 5 },
  { a: -35, r: 400 },
  { s: 400 },
  { mark: 'brA' }, { s: 260 }, { mark: 'brB' },
  { s: 300, dy: -6 },
  { a: 70, r: 240 },
  { s: 620, dy: -5 },
  { a: -60, r: 280 },
  { s: 480 },
  { a: 40, r: 350 },
  { s: 640, dy: -4 },
]);

const cliffs = makeRoute([
  { s: 380, dy: 6 },
  { a: -55, r: 200, dy: 6 },
  { s: 300, dy: -8 },
  { a: 65, r: 170, dy: 4 },
  { s: 340, dy: 10 },
  { a: -40, r: 260, dy: -6 },
  { s: 300, dy: -8 },
  { mark: 'brA' }, { s: 240 }, { mark: 'brB' },
  { s: 260, dy: 8 },
  { a: 95, r: 140, dy: 4 },
  { s: 380, dy: -10 },
  { a: -75, r: 170, dy: 6 },
  { s: 300, dy: 8 },
  { mark: 'tunA' }, { s: 260 }, { mark: 'tunB' },
  { s: 320, dy: -12 },
  { a: 60, r: 200, dy: 4 },
  { s: 420, dy: 9 },
  { a: -90, r: 150, dy: -6 },
  { s: 340, dy: -9 },
  { a: 45, r: 240, dy: 5 },
  { s: 460, dy: -6 },
]);

const isla = makeRoute([
  { s: 420, dy: 2 },
  { a: -60, r: 210 },
  { s: 380, dy: 6 },
  { a: 80, r: 160, dy: 4 },
  { s: 300, dy: 6 },
  { mark: 'tunA' }, { s: 320 }, { mark: 'tunB' },
  { s: 280, dy: 4 },
  { a: -95, r: 150 },
  { s: 420, dy: -4 },
  { a: 50, r: 260 },
  { mark: 'brA' }, { s: 260 }, { mark: 'brB' },
  { s: 300, dy: 2 },
  { a: -45, r: 240 },
  { s: 460, dy: 3 },
  { mark: 'jump' },
  { s: 240, dy: -5 },
  { a: 70, r: 190, dy: -4 },
  { s: 420, dy: -3 },
  { a: -80, r: 170 },
  { s: 340 },
  { a: 60, r: 220, dy: -3 },
  { s: 560 },
  { a: -35, r: 300 },
  { s: 620, dy: -3 },
]);

const neo = makeRoute([
  { s: 850 },
  { mark: 'tunA' }, { s: 520 }, { mark: 'tunB' },
  { s: 420 },
  { a: -80, r: 200 },
  { s: 700 },
  { a: 90, r: 170 },
  { s: 900 },
  { mark: 'tunC' }, { s: 620 }, { mark: 'tunD' },
  { s: 380 },
  { a: -95, r: 180 },
  { s: 760 },
  { a: 60, r: 240 },
  { s: 520 },
  { a: -45, r: 280 },
  { s: 880 },
  { a: 85, r: 190 },
  { s: 640 },
]);

const mojave = makeRoute([
  { s: 340 },
  { a: 70, r: 130 },
  { s: 260, dy: 4 },
  { a: -90, r: 110 },
  { s: 300, dy: 3 },
  { mark: 'jumpA' },
  { s: 220, dy: -3 },
  { a: 55, r: 150 },
  { s: 340, dy: 4 },
  { a: -120, r: 100 },
  { s: 280, dy: -4 },
  { a: 80, r: 120 },
  { s: 360 },
  { mark: 'jumpB' },
  { s: 240, dy: 2 },
  { a: -60, r: 140 },
  { s: 300, dy: -3 },
  { mark: 'brA' }, { s: 180 }, { mark: 'brB' },
  { s: 260 },
  { a: 100, r: 110 },
  { s: 320, dy: 3 },
  { a: -70, r: 130 },
  { s: 400, dy: -3 },
  { a: 45, r: 180 },
  { s: 420 },
]);

export const TRACKS = [
  {
    id: 'riviera',
    name: 'RIVIERA RUN',
    subtitle: `Coastal sprint A→B — ${(riviera.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 8,
    points: riviera.points,
    bumps: null,
    jumps: [],
    tunnels: [{ from: riviera.frac('tunA'), to: riviera.frac('tunB') }],
    bridges: [{ from: riviera.frac('brA'), to: riviera.frac('brB'), water: true }],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.93, accel: 1.0 },
    },
    colors: {
      sky: 0x77b5e5, fog: 0xa8cbe8, ground: 0x4e8f3a,
      road: '#5a5a60', roadEdge: '#e8e8e8', shoulder: 0x447c33,
      wallA: '#d42b1e', wallB: '#f0f0f0',
    },
    fogDist: 900,
    scenery: 'pine',
  },
  {
    id: 'valley',
    name: 'PINE VALLEY TT',
    subtitle: `Forest valley stage — tunnel & viaduct — ${(valley.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 8,
    points: valley.points,
    bumps: null,
    jumps: [],
    tunnels: [{ from: valley.frac('tunA'), to: valley.frac('tunB') }],
    bridges: [{ from: valley.frac('brA'), to: valley.frac('brB'), water: true }],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0x9fc0d4, fog: 0xaebfb9, ground: 0x3c6a2e,
      road: '#55575e', roadEdge: '#e6e6e6', shoulder: 0x33552a,
      wallA: '#5a6a74', wallB: '#e2e6ea',
    },
    fogDist: 480,
    scenery: 'pine',
    forest: {
      kind: 'sequoia', count: 1700, minDist: 2, spread: 70,
      minScale: 1.0, maxScale: 2.3, leafColor: 0x3c6b38, trunkColor: 0x7a4530,
    },
    valley: { color: 0x2e5226 },
  },
  {
    id: 'cliffs',
    name: 'AZURE CLIFFS',
    subtitle: `Hilly cliff-road stage above the sea — ${(cliffs.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 8,
    points: cliffs.points,
    bumps: null,
    jumps: [],
    tunnels: [{ from: cliffs.frac('tunA'), to: cliffs.frac('tunB') }],
    bridges: [{ from: cliffs.frac('brA'), to: cliffs.frac('brB'), water: true }],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0x8ec8ea, fog: 0xbcd8e8, ground: 0x7aa855,
      road: '#5c5c62', roadEdge: '#f0f0f0', shoulder: 0x6a9448,
      wallA: '#2277cc', wallB: '#f4f4f4',
    },
    fogDist: 820,
    scenery: 'palm',
    island: { margin: 140 },
  },
  {
    id: 'isla',
    name: 'ISLA VERDE',
    subtitle: `Jungle island stage — tunnel, gorge bridge & the jump — ${(isla.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 8,
    points: isla.points,
    bumps: null,
    jumps: [{ sFrac: isla.frac('jump'), height: 2.0, width: 18 }],
    tunnels: [{ from: isla.frac('tunA'), to: isla.frac('tunB') }],
    bridges: [{ from: isla.frac('brA'), to: isla.frac('brB'), water: true }],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0x8ecfe0, fog: 0xc2ded2, ground: 0x3f7a33,
      road: '#4e5054', roadEdge: '#e8e8e8', shoulder: 0x35682c,
      wallA: '#2c7a4c', wallB: '#f0f0f0',
    },
    fogDist: 750,
    scenery: 'pine',
    forest: {
      count: 950, minDist: 4, spread: 78, minScale: 1.0, maxScale: 2.3,
      leafColor: 0x1e5c2a, trunkColor: 0x6a4a2c,
    },
    island: { margin: 130 },
  },
  {
    id: 'neo',
    name: 'NEO-CITY RUN',
    subtitle: `Night expressway sprint — long tunnels, neon — ${(neo.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 16,
    margin: 6,
    points: neo.points,
    bumps: null,
    jumps: [],
    tunnels: [
      { from: neo.frac('tunA'), to: neo.frac('tunB') },
      { from: neo.frac('tunC'), to: neo.frac('tunD') },
    ],
    bridges: [],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0x0a0d1c, fog: 0x131a33, ground: 0x101018,
      road: '#34343c', roadEdge: '#8fd8ff', shoulder: 0x16161e,
      wallA: '#2a2f42', wallB: '#8899bb',
    },
    fogDist: 760,
    scenery: 'city',
    night: { hemi: 0.5, sun: 0.3, sunColor: 0x8899dd },
    neon: true,
    city: { towers: 400, neons: 170, billboards: 28 },
  },
  {
    id: 'mojave',
    name: 'MOJAVE CROSS',
    subtitle: `Desert rally stage — whoops & tabletops — ${(mojave.length / 1000).toFixed(1)} km`,
    surface: 'dirt',
    width: 16,
    margin: 10,
    points: mojave.points,
    bumps: { amp: 0.32, wavelength: 34 },
    jumps: [
      { sFrac: mojave.frac('jumpA'), height: 2.4, width: 16 },
      { sFrac: mojave.frac('jumpB'), height: 1.7, width: 13 },
    ],
    tunnels: [],
    bridges: [{ from: mojave.frac('brA'), to: mojave.frac('brB'), water: false }],
    offroad: { grip: 0.42, topSpeed: 0.5, drag: 0.06 },
    bikeMods: {
      sport: { grip: 0.72, topSpeed: 0.8, accel: 0.85 },
      cross: { grip: 0.95, topSpeed: 1.0, accel: 1.0 },
    },
    colors: {
      sky: 0xf2b96e, fog: 0xe8c491, ground: 0xc49a58,
      road: '#8a6a42', roadEdge: '#c9a86a', shoulder: 0xb08a4e,
      wallA: '#8a5a2a', wallB: '#d8c090',
    },
    fogDist: 750,
    scenery: 'desert',
  },
];

export function getTrack(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
