import { Skin } from './skinLay.js';
import { wreck } from './skinShip.js';
import { hand } from './skinHand.js';
import { beach, bank } from './skinShore.js';
import { raft, open } from './skinRaft.js';
import { outfall } from './skinOutfall.js';

const KINDS = ['skbeach', 'skraft', 'skship', 'skhand', 'skbank', 'skopen', 'skout'];
const lay = {
  skbeach(W, a, b) { beach(W, a, b); W.verges(a, b, ['logs', 'nets']); },
  skraft(W, a, b) { raft(W, a, b); W.wear(a + 20, b, 7); W.verges(a, b, ['ridge', 'pipe', 'nets', 'rope', 'boxes', 'tyres']); W.crust(a, b); W.litter(a, b); },
  skship(W, a, b) { wreck(W); W.wear(a, b, 6); W.verges(a, b, ['ridge', 'nets', 'boxes']); W.crust(a, b); W.litter(a, b); },
  skhand(W, a, b) { hand(W, W.m.wave, 95, 45, W.m.wave - 130); W.wear(a, b, 5); W.verges(a, b, ['ridge', 'pipe']); W.crust(a, b); W.litter(a, b); },
  skbank(W, a, b) { bank(W, a, b); W.verges(a, b, ['ridge', 'tyres', 'rope']); W.crust(a, b); W.litter(a, b); },
  skopen(W, a, b) { open(W, a, b); W.wear(a, b, 6); W.verges(a, b, ['ridge']); W.crust(a, b); W.litter(a, b); },
  skout(W, a, b) { outfall(W, a, b); W.wear(a, a + 200, 6); W.crust(a, b); W.litter(a, b); },
};
// The whole road is laid at once by whichever zone comes first, so both directions are the same place.
const all = function () { if (this.skin) return; this.skin = new Skin(this); this.skin.plant(lay, KINDS); };
export const SKIN_ZONES = { kinds: KINDS, whole: KINDS, fence: Object.fromEntries(KINDS.map((k) => [k, ['none']])), draw: Object.fromEntries(KINDS.map((k) => [k, all])) };
