import { CANAL } from './ditchCanal.js';
import { MIRRORS } from './ditchMirrors.js';

// scenery laid out by hand for these roads; same shape as wonders.js. Nothing
// here asks for stock barriers: every edge is something that stands there.
const kinds = [...Object.keys(CANAL), ...Object.keys(MIRRORS)].filter((k) => /^(ditch|sun)/.test(k));
export const DITCH_ZONES = {
  kinds, whole: kinds, draw: { ...CANAL, ...MIRRORS },
  fence: { ...Object.fromEntries(kinds.map((k) => [k, ['none']])) },
};
