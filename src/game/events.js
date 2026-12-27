// ---------------------------------------------------------------------------
// Which disasters belong to which road. A race draws two to four of them, the
// ones that have not been seen lately first, and never the same one twice.
//   built in setpieces.js   stack sphere plane station
//   built in disasters.js   tree turbine pylon idol crane boxes slide train
//                           twister sink
// ---------------------------------------------------------------------------
export const POOL = {
  riviera: ['turbine', 'crane', 'boxes', 'train', 'plane', 'stack'],
  valley: ['tree', 'slide', 'pylon', 'train', 'sink', 'plane'],
  cliffs: ['slide', 'crane', 'turbine', 'sink', 'sphere', 'plane'],
  isla: ['tree', 'sink', 'train', 'boxes', 'plane', 'sphere'],
  corniche: ['slide', 'crane', 'sink', 'turbine', 'pylon', 'station'],
  canyon: ['slide', 'twister', 'pylon', 'turbine', 'station', 'stack'],
  kampong: ['tree', 'boxes', 'sink', 'train', 'pylon', 'sphere'],
  neo: ['idol', 'crane', 'boxes', 'sink', 'pylon', 'station', 'plane'],
  mojave: ['twister', 'train', 'pylon', 'plane', 'station', 'sphere'],
  firebreak: ['tree', 'twister', 'pylon', 'slide', 'plane', 'stack'],
  saltpan: ['twister', 'turbine', 'train', 'sink', 'station', 'boxes'],
  mangrove: ['tree', 'sink', 'boxes', 'pylon', 'plane', 'sphere'],
  quarry: ['slide', 'crane', 'sphere', 'stack', 'train', 'boxes'],
  dunecoast: ['twister', 'turbine', 'boxes', 'train', 'plane', 'station'],
  seacliffs: ['slide', 'sink', 'turbine', 'crane', 'station', 'boxes'],
  ascent: ['idol', 'tree', 'pylon', 'sink', 'station', 'crane'],
  canal: ['crane', 'boxes', 'station', 'sink', 'pylon', 'plane'],
  mirrors: ['twister', 'pylon', 'train', 'station', 'turbine', 'plane'],
  sporewood: ['tree', 'sink', 'boxes', 'pylon', 'plane', 'station'],
  launch: ['station', 'stack', 'sphere', 'crane', 'train', 'plane'],
  model: ['idol', 'crane', 'sink', 'train', 'pylon', 'station'],
  drip: ['stack', 'boxes', 'sink', 'sphere', 'slide', 'plane'],
  spine: ['crane', 'sink', 'station', 'pylon', 'plane', 'slide'],
  pulse: ['idol', 'boxes', 'crane', 'pylon', 'station', 'sink'],
  skin: ['plane', 'boxes', 'twister', 'sink', 'station', 'crane'],
  draft: ['crane', 'sink', 'stack', 'slide', 'idol', 'pylon'],
  pipe: ['boxes', 'sink', 'sphere', 'pylon', 'stack', 'crane'],
};
export const poolFor = (id) => POOL[id] || ['stack', 'sphere', 'plane', 'station'];
export const canSink = (id) => poolFor(id).includes('sink');

// what was seen in the last races, newest last
const KEY = 'motomad-events', KEEP = 7;
let seen = null;
const load = () => { if (!seen) { try { seen = JSON.parse(localStorage.getItem(KEY)) || []; } catch { seen = []; } if (!Array.isArray(seen)) seen = []; } return seen; };
export function freshFirst(kinds) { // the longer ago, the likelier; a little luck so it is not a rota
  const S = load(), age = (k) => { const i = S.lastIndexOf(k); return i < 0 ? KEEP + 2 : S.length - i; };
  return kinds.map((k) => [age(k) + Math.random() * 3.5, k]).sort((a, b) => b[0] - a[0]).map((q) => q[1]);
}
export function saw(kind) { seen = [...load(), kind].slice(-KEEP); try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* private window: forget */ } }
