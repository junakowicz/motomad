import { Works } from './dripLay.js';
import { rags, beads } from './dripFields.js';
import { pour, samples } from './dripPour.js';
import { extruder, breath, snowgate } from './dripWorks.js';

// ---------------------------------------------------------------------------
// The zones of THE DRIP, laid out by hand, each a place of its own:
//   dripFields.js   rags, beads
//   dripPour.js     pour, samples
//   dripWorks.js    extruder, breath, snowgate
// The first zone that is reached plants the whole road, always in the same
// order, so that both directions get the same place.
// ---------------------------------------------------------------------------
const KINDS = ['rags', 'beads', 'pour', 'samples', 'extruder', 'breath', 'snowgate'], lay = { rags, beads, pour, samples, extruder, breath, snowgate };
const draw = Object.fromEntries(KINDS.map((k) => [k, function () { if (!this.works) { const W = this.works = new Works(this); W.plant(lay, KINDS); } }]));
export const DRIP_ZONES = { kinds: KINDS, whole: KINDS, fence: Object.fromEntries(KINDS.map((k) => [k, ['none']])), draw };
