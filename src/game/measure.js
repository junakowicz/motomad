// ---------------------------------------------------------------------------
// What a bike does, measured: the same physics as on the road, on a floor without
// an end and without a bump, and nobody on it but a rider who does one thing. The
// mechanic quotes these numbers (mechanics.js), and the sandbox judges bikes by
// them (src/dev/numbers.js), so the two can never say different things.
// ---------------------------------------------------------------------------
import { TRACKS } from './tracks.js';
import { Floor } from './arena/floor.js';
import { BikePhysics } from './physics.js';

class Flat extends Floor { base() { return 0; } }
const STEP = 1 / 120, still = { throttle: 0, brake: 0, steer: 0, rear: false };
export const TAR = TRACKS.find((t) => t.id === 'riviera'), DIRT = TRACKS.find((t) => t.id === 'saltpan');
const ride = (bike, def, kmh = 0) => { const F = new Flat(def, { r: 9e4 }), P = new BikePhysics(bike, F); F.rider = P; P.placeAt(F.spot(0, -100, 0), 0); P.speed = kmh / 3.6; return P; };
export function flatOut(bike, def = TAR) { const P = ride(bike, def); let t = 0, was = 0, to100 = null, to200 = null; for (let n = 1; t < 120; n++) { P.step({ ...still, throttle: 1 }, STEP); t += STEP; const v = P.speed * 3.6; if (to100 === null && v >= 100) to100 = t; if (to200 === null && v >= 200) to200 = t; if (n % 240 === 0) { if (P.speed - was < 0.01) break; was = P.speed; } } return { top: P.speed * 3.6, to100, to200 }; }
export function stopping(bike, def = TAR) { const P = ride(bike, def, 100), x = P.x, z = P.z; for (let t = 0; P.speed > 0.3 && t < 20; t += STEP) P.step({ ...still, brake: 1 }, STEP); return Math.hypot(P.x - x, P.z - z); }
// the bars hard over at one speed: how wide the circle is, and how long until it is well down on its side
export function bend(bike, kmh, def = TAR) { const P = ride(bike, def, kmh), go = () => P.heading - (P.slip || 0); let turned = 0, n = 0, tip = null; for (let t = STEP; t < 5; t += STEP) { P.speed = kmh / 3.6; const a = go(); P.step({ ...still, steer: 1, throttle: 0.6 }, STEP); if (tip === null && Math.abs(P.lean) > 0.6) tip = t; if (t > 3) { const d = go() - a; turned += Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); n++; } } return { r: kmh / 3.6 / (turned / n / STEP), tip }; }
