import { AIRider } from './ai.js';
import { TAR } from './measure.js';
import { Track } from './track.js';

// A real road, start to finish, by one and the same careful rider with nobody else about: how long it takes, in
// seconds, and the fastest it ever goes, in km/h. The loading screen tells by this which bike is the one for the
// road (PickBike.jsx), and the sandbox judges bikes by it (src/dev/numbers.js). One ride takes a few milliseconds.
const stages = {};
export function overRoad(bike, def = TAR) {
  const T = (stages[def.id] ||= new Track(def));
  return sameDice(() => { const a = new AIRider(T, bike, { skill: 0.93, startS: 0 }); let t = 0, top = 0; while (a.progress < T.finishS && t < 900) { a.step(1 / 60, 9); t += 1 / 60; if (a.speed > top) top = a.speed; } return { t, top: top * 3.6 }; });
}

// the same dice every time, so that a number does not flicker when nothing was changed
export function sameDice(fn) { const was = Math.random; let a = 9; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; try { return fn(); } finally { Math.random = was; } }
