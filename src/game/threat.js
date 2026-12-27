// ---------------------------------------------------------------------------
// How much a road shoots at you from its edges and from the sky. Quiet roads
// are for riding: no aircraft, no bomb drones, at most a single rocket tower.
// Rivals keep their guns on them, and trucks and road events stay.
//   isQuiet(trackId)            for a map or a job board
//   threatOf(trackId, contract) what the game puts on that road
// ---------------------------------------------------------------------------
const QUIET = { // rocket towers left on it
  valley: 0, canyon: 0, corniche: 0, isla: 1, mangrove: 0, seacliffs: 1, ascent: 0, mirrors: 0, sporewood: 0, drip: 0, spine: 1, skin: 0, pipe: 0,
};
const TARGETS = ['launchers', 'gunships', 'vertibirds', 'hunters', 'drones'];

export const isQuiet = (id) => id in QUIET;
export const needsTargets = (type) => TARGETS.includes(type); // jobs that are about shooting those down

// A job that got onto a quiet road all the same brings its own targets, so it
// can be won: towers enough here, the wanted aircraft and drones in Game.js.
export function threatOf(id, contract = null) {
  if (!isQuiet(id)) return { quiet: false, towers: Infinity, drones: 2 };
  return { quiet: true, towers: contract?.type === 'launchers' ? contract.n + 2 : QUIET[id], drones: contract?.type === 'drones' ? 2 : 0 };
}

// such a job goes out on another road of that town, or becomes another job
const OTHER = ['delivery', 'kills', 'milkrun', 'assassin'];
export function hotRoad(roads, road, type, pick) {
  if (!needsTargets(type) || !isQuiet(road.trackId)) return { road, type };
  const hot = roads.filter((r) => !isQuiet(r.trackId));
  return hot.length ? { road: hot[pick % hot.length], type } : { road, type: OTHER[pick % OTHER.length] };
}
