// scenery laid out by hand for this road; same shape as sporeZones.js. Every
// edge here is something that stands there, so no stock barriers.
import { ROAD } from './pipeRoad.js';
const kinds = Object.keys(ROAD);
export const PIPE_ZONES = { kinds, whole: kinds, fence: Object.fromEntries(kinds.map((k) => [k, ['none']])), draw: ROAD };
