// What is under the tyres, for the ear: the road itself and what lies beside it. By track.
// Its sounds: public/sfx/gnd-<kind>.mp3, baked by tools/sound/ground.mjs, played by tyreAudio.js.
export const GROUNDS = { asphalt: 'Asphalt', concrete: 'Concrete', metal: 'Steel decking', dirt: 'Dirt', gravel: 'Gravel', sand: 'Sand', grass: 'Dry grass', litter: 'Leaves and needles', mud: 'Mud', salt: 'Salt crust', ash: 'Ash', hide: 'Living skin' };
export const HARD = { asphalt: 1, concrete: 1, metal: 1 }; // where a tyre can cry

// [road, verge], from what the track draws there (looks.js, worlds/*): verge ground by its mix of grass, stones and sand, road by its colour and story
const AT = {
  riviera: ['asphalt', 'grass'], valley: ['asphalt', 'litter'], cliffs: ['asphalt', 'grass'], isla: ['asphalt', 'litter'], corniche: ['asphalt', 'gravel'], canyon: ['asphalt', 'gravel'], kampong: ['asphalt', 'litter'],
  neo: ['asphalt', 'concrete'], // pavements
  mojave: ['dirt', 'sand'], firebreak: ['dirt', 'ash'], saltpan: ['salt', 'salt'], mangrove: ['dirt', 'mud'], quarry: ['dirt', 'gravel'], dunecoast: ['sand', 'sand'], seacliffs: ['asphalt', 'grass'], ascent: ['asphalt', 'gravel'],
  canal: ['dirt', 'mud'], mirrors: ['concrete', 'sand'], sporewood: ['dirt', 'litter'], launch: ['concrete', 'sand'], model: ['concrete', 'grass'],
  drip: ['dirt', 'hide'], // what ran down there and set
  spine: ['asphalt', 'hide'], pulse: ['asphalt', 'gravel'], skin: ['hide', 'sand'], draft: ['concrete', 'gravel'], pipe: ['metal', 'gravel'],
};
// How far the edge of the road wanders to either side of where it was laid, metres. Cast slabs, steel and pavements keep their line
const FRAY = { dirt: 1.05, sand: 1.15, salt: 1, asphalt: 0.42 };
export function frayOf(def) { const g = groundOf(def); return g.verge === 'concrete' ? 0 : FRAY[g.road] || 0; }
export function groundOf(def) { const [road, verge] = AT[def?.id] || (def?.surface === 'dirt' ? ['dirt', 'dirt'] : ['asphalt', 'gravel']); return { road, verge }; } // the yards of the arenas have no name here
