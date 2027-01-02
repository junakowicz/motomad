import * as THREE from 'three';
import { World } from './world.js';
import { ZONE_MOODS } from './looks.js';
import { openEdges } from './fall.js';
import { planPortals } from './portal.js';
import { easeRoad } from './roadline.js';

// Track: an OPEN A->B Catmull-Rom spline sampled every ~3 m into a lookup
// table. Everything queries this table: physics (nearest centreline point,
// lateral offset, ground height), AI (curvature lookahead), rendering (road
// ribbon), and the React minimap. `s` clamps to [0, length] — no wrapping.

export class Track {
  constructor(def) {
    this.def = def;
    this.halfWidth = def.width / 2;
    this.wallDist = def.width / 2 + def.margin;

    const pts = def.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    if (def.fine) this.curve.arcLengthDivisions = pts.length * 60; // measured finely enough that every step of the road really is as long as the next
    this.length = this.curve.getLength();
    this.finishS = this.length - 60; // the finish line, shy of the very end

    const N = (this.N = Math.max(400, Math.round(this.length / 3)));
    this.ds = this.length / (N - 1);
    this.samples = [];
    const tans = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const p = this.curve.getPointAt(u);
      const t = this.curve.getTangentAt(u);
      t.y = 0;
      t.normalize();
      tans.push(t);
      this.samples.push({
        x: p.x, y: p.y, z: p.z,
        tx: t.x, tz: t.z,
        nx: t.z, nz: -t.x, // left normal = up x tangent
        s: i * this.ds,
        angle: Math.atan2(t.x, t.z),
        curv: 0,
      });
    }
    // no crest sharper than the speed allows (roadline.js), and what is a hump on purpose on top of that
    const S = this.samples, far = S.slice(1).map((q, i) => Math.max(0.01, Math.hypot(q.x - S[i].x, q.z - S[i].z)));
    const line = easeRoad(S.map((q) => q.y), far, def.surface, (def.jumps || []).map((j) => j.sFrac * this.length), def.calm ? tans.map((a, i) => { const b = tans[Math.min(N - 1, i + 1)]; return (a.x * b.z - a.z * b.x) / this.ds; }) : null);
    S.forEach((q, i) => { q.y = line[i] + this.bump(q.s); });
    // signed curvature from tangent rotation between neighbours, lightly
    // smoothed; the open ends just copy their neighbour
    const raw = [];
    for (let i = 0; i < N - 1; i++) {
      const a = tans[i], b = tans[i + 1];
      raw.push((a.x * b.z - a.z * b.x) / this.ds);
    }
    raw.push(raw[raw.length - 1]);
    for (let i = 0; i < N; i++) {
      const im = Math.max(0, i - 1), ip = Math.min(N - 1, i + 1);
      this.samples[i].curv = (raw[im] + raw[i] + raw[ip]) / 3;
    }

    // per-sample barrier distance: tunnels and bridges narrow the corridor
    // so physics can't clip through tunnel walls or off a bridge deck
    for (let i = 0; i < N; i++) {
      const s = i * this.ds;
      let wd = this.wallDist;
      if (this.isInTunnel(s)) wd = this.halfWidth + 1.6;
      else if (this.isOnBridge(s)) wd = this.halfWidth + 0.9;
      this.samples[i].wallD = wd;
      // per-side limits: guardrails narrow one side only (buildRoadFurniture)
      this.samples[i].wallL = wd;
      this.samples[i].wallR = wd;
    }

    planPortals(this);
    this.planRails();
    this.disposables = [];
  }

  inRanges(s, ranges) {
    const f = s / this.length;
    return (ranges || []).some((r) => f >= r.from && f <= r.to);
  }

  isInTunnel(s) {
    return this.inRanges(s, this.def.tunnels);
  }

  // how deep under a roof: 0 outside, 1 well inside, ramping at the mouths
  tunnelAt(s) {
    let k = 0;
    for (const r of this.def.tunnels || []) k = Math.max(k, Math.min(1, (Math.min(s - r.from * this.length, r.to * this.length - s) + 8) / 22));
    return k;
  }

  isOnBridge(s) {
    return this.inRanges(s, this.def.bridges);
  }

  isInVillage(s) {
    return this.inRanges(s, this.def.villages);
  }

  // environment zone at stage fraction f — null means the track's default
  zoneAt(f) {
    for (const z of this.def.zones || []) {
      if (f >= z.from && f <= z.to) return z.kind;
    }
    return null;
  }

  // stretches that shed their fences: bare land opens up, towns and
  // lakesides have their own edges, rock gardens need the view
  zoneOpen(s) {
    const k = this.zoneAt(s / this.length);
    return k === 'barren' || k === 'burned' || k === 'town'
      || k === 'lake' || k === 'spires' || k === 'dunes';
  }

  // zones that bring their own dressing reject the default scenery
  zoneBare(k) {
    return k === 'barren' || k === 'burned' || k === 'town'
      || k === 'lake' || k === 'spires' || k === 'dunes' || k === 'orchard';
  }

  // Extra elevation on top of the spline: whoop rollers + tabletop jumps.
  // Used both by physics (ground height) and mesh building so they agree.
  bump(s) {
    const d = this.def;
    let h = 0;
    if (d.bumps) {
      // irregular dune rollers: seeded CLUSTERS of 2-4 gaussian swells with
      // long flat runs between — reads like natural desert, not corrugation
      if (!this._whoops) this._buildWhoops();
      for (const w of this._whoops) {
        const dx = s - w.s;
        if (dx > -80 && dx < 80) h += w.a * Math.exp(-(dx * dx) / (w.w * w.w));
      }
    }
    for (const j of d.jumps || []) {
      const c = j.sFrac * this.length;
      const dx = Math.abs(s - c); // open track: no wraparound distance
      h += j.height * Math.exp(-(dx * dx) / (j.width * j.width));
    }
    return h;
  }

  _buildWhoops() {
    let seed = 5;
    for (const ch of this.def.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rng = mulberry32(seed ^ 0x7a11);
    const amp = this.def.bumps.amp;
    const list = [];
    let s = 180 + rng() * 220; // the grid always sits flat
    while (s < this.length - 220) {
      const n = 2 + Math.floor(rng() * 3); // 2-4 rollers per cluster
      for (let k = 0; k < n && s < this.length - 220; k++) {
        list.push({ s, a: amp * (0.8 + rng() * 0.35), w: 20 + rng() * 6 }); // long enough to roll over them at speed, not to be thrown by each one
        s += 75 + rng() * 45;
      }
      s += 240 + rng() * 220; // flat run before the next cluster
    }
    this._whoops = list;
  }

  // Nearest centreline sample to (x, z). `hint` is the previous result index;
  // we only search a window around it so nearby-but-separate track sections
  // can't steal the query (and it's cheap).
  nearest(x, z, hint = null) {
    const N = this.N;
    let best = -1, bestD = Infinity;
    const scan = (i) => {
      const sm = this.samples[i];
      const dx = x - sm.x, dz = z - sm.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    };
    if (hint == null) {
      for (let i = 0; i < N; i++) scan(i);
    } else {
      const lo = Math.max(0, hint - 30), hi = Math.min(N - 1, hint + 30);
      for (let i = lo; i <= hi; i++) scan(i);
    }
    const sm = this.samples[best];
    const dx = x - sm.x, dz = z - sm.z;
    const lateral = dx * sm.nx + dz * sm.nz;
    const along = dx * sm.tx + dz * sm.tz;
    // How far along between this sample and the next one: by the room left to
    // both, not by metres from this one. Samples are not all equally far apart,
    // and in a bend their normals are not parallel: counting from one side only,
    // the ground made a step wherever the nearest sample changed, and a step of
    // a few centimetres is enough to throw a bike into the air at any speed.
    const on = this.samples[best + (along < 0 ? -1 : 1)];
    let ds = along;
    if (on) {
      const a = Math.abs(along), b = Math.max(0, along < 0 ? (x - on.x) * on.tx + (z - on.z) * on.tz : (on.x - x) * on.tx + (on.z - z) * on.tz);
      ds = a + b > 1e-6 ? Math.sign(along) * this.ds * a / (a + b) : 0;
    }
    const s = Math.min(Math.max(sm.s + ds, 0), this.length);
    return { index: best, sample: sm, lateral, s };
  }

  clampS(s) {
    return Math.min(Math.max(s, 0), this.length);
  }

  sampleAt(s) {
    s = this.clampS(s);
    return this.samples[Math.min(this.N - 1, Math.round(s / this.ds))];
  }

  // Smoothly interpolated point on the centreline. Anything that PLACES an
  // object by s must use this, not sampleAt — nearest-sample rounding
  // quantizes positions to the 3 m grid and moving objects visibly jump.
  interpAt(s) {
    s = this.clampS(s);
    const f = s / this.ds;
    const i = Math.min(this.N - 2, Math.floor(f));
    const t = f - i;
    const a = this.samples[i], b = this.samples[i + 1];
    let tx = a.tx + (b.tx - a.tx) * t;
    let tz = a.tz + (b.tz - a.tz) * t;
    const inv = 1 / (Math.hypot(tx, tz) || 1);
    tx *= inv; tz *= inv;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      tx, tz, nx: tz, nz: -tx,
      angle: Math.atan2(tx, tz),
      curv: a.curv + (b.curv - a.curv) * t,
      wallD: a.wallD,
      wallL: a.wallL,
      wallR: a.wallR,
      ...(a.lk !== undefined && { lo: a.lo + (b.lo - a.lo) * t, ld: a.ld + (b.ld - a.ld) * t, lk: a.lk + (b.lk - a.lk) * t }), // the best line: bestLine.js
    };
  }

  // Continuous ground height along the stage. Physics divides height deltas
  // by dt to follow terrain, so this MUST interpolate — snapping to the
  // nearest 3 m sample turns every slope into velocity spikes.
  heightAt(s) {
    s = this.clampS(s);
    const f = s / this.ds;
    const i = Math.min(this.N - 2, Math.floor(f));
    const t = f - i;
    const a = this.samples[i], b = this.samples[i + 1];
    return a.y + (b.y - a.y) * t;
  }

  // sharp bends (local curvature maxima, r < ~230 m) and the guardrails that
  // guard them. Rails are SOLID: they narrow the physics corridor on their
  // side, so they are decided here and only drawn by World. Dirt stages get
  // none — nobody maintains barriers out there.
  planRails() {
    const N = this.N, ds = this.ds, hw = this.halfWidth, S = this.samples;
    this.bends = [];
    this.rails = []; // [i0, i1, side]
    let last = -1e9;
    for (let i = 20; i < N - 20; i++) {
      const c = Math.abs(S[i].curv);
      if (c < 1 / 230) continue;
      let isMax = true;
      for (let j = i - 12; j <= i + 12; j++) if (Math.abs(S[j].curv) > c) { isMax = false; break; }
      if (!isMax || i * ds - last < 150) continue;
      last = i * ds;
      this.bends.push(i);
    }
    if (this.def.surface === 'dirt') return;
    const need = [new Uint8Array(N), new Uint8Array(N)]; // [left(+1), right(-1)]
    const span = Math.round(120 / ds);
    for (const bi of this.bends) {
      const k = (Math.sign(S[bi].curv) || 1) > 0 ? 0 : 1;
      for (let j = Math.max(0, bi - span); j < Math.min(N, bi + span); j++) need[k][j] = 1;
    }
    if (!this.def.railsAtBends) for (let i = 0; i < N; i++) if (S[i].y > 9) need[0][i] = need[1][i] = 1;
    for (const [k, side] of [[0, 1], [1, -1]]) {
      let start = null;
      for (let i = 0; i <= N; i++) {
        const s = i * ds, on = i < N && need[k][i] && !this.isOnBridge(s) && !this.isInTunnel(s);
        if (on && start === null) start = i;
        if (on || start === null) continue;
        if (i - start > 10) {
          const a = start, b = i - 1, field = side > 0 ? 'wallL' : 'wallR';
          this.rails.push([a, b, side]);
          // ramp in over ~10 samples so entering a run never snaps the bike
          // (from a bridge or a tunnel it runs straight on: it is narrow there already)
          const shut = (j) => j >= 0 && j < N && (this.isOnBridge(j * ds) || this.isInTunnel(j * ds)), A = shut(a - 1) ? 1 : 0, B = shut(b + 1) ? 1 : 0;
          for (let j = a; j <= b; j++) {
            const t = Math.min(1, A || (j - a) / 10, B || (b - j) / 10), cur = S[j][field];
            S[j][field] = Math.min(cur, cur - (cur - (hw + 0.88)) * t);
          }
        }
        start = null;
      }
    }
  }

  // can a rider go over the side here? (side: +1 left, -1 right)
  openAt(sm, side) { return (side > 0 ? sm.wallL : sm.wallR) > this.wallDist + 2; }

  // ground/fog recipe and built-up district at a point of the stage
  moodAt(s) { return ZONE_MOODS[this.zoneAt(s / this.length)] || null; }

  districtAt(s) {
    for (const d of this.plan || []) if (s >= d.a && s < d.b) return d;
    return null;
  }

  // ---------------------------------------------------------------- visuals

  build(scene, renderer, opts) {
    this.world = new World(this, scene, renderer, opts);
    openEdges(this);
  }

  // fade the scene when the player is inside a tunnel (Game drives this)
  setLightDim(d) {
    if (this.world) this.world.dim = d;
  }

  dispose() {
    for (const d of this.disposables) d.dispose && d.dispose();
    this.disposables = [];
    if (this.world) this.world.dispose();
  }
}

// deterministic PRNG so the same stage always has the same swells
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
