// ---------------------------------------------------------------------------
// Your own best time on every leg of the map. There and back are two legs: the
// road is the same, the ride is not. The save keeps, for each legKey,
//   t      the clock at the line, in seconds
//   bike   what you rode
//   sp     the clock at every CUTS-th of the way, so that the next ride can be
//          held against it while it is still going on
// A wrecked rider has no time. Whatever job you were on, the road is as long.
// Races from the menu have a list of their own, one time for each track: out in
// the wasteland your perks and gear ride along, and that would not be fair.
// ---------------------------------------------------------------------------
import { legKey } from './faction.js'; // only used inside functions

export const CUTS = 32;
const cent = (t) => Math.round(t * 100) / 100;
const good = (b) => !!b && b.t > 0;

export const bestOn = (s, road) => { const b = road && s?.best?.[legKey(road.trackId, road.dest)]; return good(b) ? b : null; };

// one ride against the clock. end: where the line is, best: what there is to beat, or null
export class Pace {
  constructor(end, best) { this.end = end; this.face(best); this.reset(); }
  reset() { this.sp = []; this.gap = null; }
  face(best) { this.best = good(best) ? best : null; this.live = this.best?.sp?.length === CUTS - 1; } // something else to beat
  // s: the furthest you have been, t: the clock there
  at(s, t) {
    const f = (s / this.end) * CUTS; while (this.sp.length < CUTS - 1 && f >= this.sp.length + 1) this.sp.push(cent(t));
    if (!this.live || f < 1) return; // nothing to go by before the first mark
    const i = Math.min(CUTS - 1, Math.floor(f)), a = this.best.sp[i - 1], b = i < CUTS - 1 ? this.best.sp[i] : this.best.t; this.gap = t - (a + (b - a) * Math.min(1, f - i));
  }
  done(t, bike) { while (this.sp.length < CUTS - 1) this.sp.push(cent(t)); return { t: cent(t), bike, sp: this.sp }; }
}

// a ride that got there -> { best: the new list, news: { t, old, fresh } }. Equal is not faster
export function keepBest(s, road, ride) {
  if (!good(ride)) return { best: s.best || {}, news: null };
  const old = bestOn(s, road), fresh = !old || ride.t < old.t;
  return { best: fresh ? { ...s.best, [legKey(road.trackId, road.dest)]: { t: ride.t, bike: ride.bike, sp: ride.sp } } : s.best, news: { t: ride.t, old: old?.t ?? null, fresh } };
}

// ---- races from the menu and the championship: { track: { t, bike, sp } } ----
const KEY = 'motomad-times';
export function loadTimes() { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([, b]) => good(b))) : {}; } catch { return {}; } }
export const timeOn = (track) => loadTimes()[track] || null;
export function keepTime(track, ride) {
  if (!good(ride)) return null;
  const all = loadTimes(), old = all[track], fresh = !old || ride.t < old.t;
  if (fresh) try { localStorage.setItem(KEY, JSON.stringify({ ...all, [track]: ride })); } catch { /* private mode etc. */ }
  return { t: ride.t, old: old?.t ?? null, fresh };
}
