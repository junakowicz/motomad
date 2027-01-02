// The machines, worst first: you start on the first one and work your way down
// this list. SI units: m/s, m/s^2, radians. `grip` is a friction multiplier
// (1.0 ~ street tyre on asphalt). `soil` 0..1 is how much of a dirt bike it is:
// it slides the per-track surface numbers in tracks.js from road to motocross.
// No bike is below 0.13, a 3 on the DIRT bar: every one of them can ride a dirt road.
//
// town, price   sold for scrap by one person in that settlement and nowhere
//               else. A town may have several. The first five and SCALPEL SM are
//               ready made; the rest are built once you have brought the parts (parts.js).
//               Who sells it, and what they say: `ride` in townTalk.js.
// rider         the one regular who already has one, so you meet it on the road
//               first. `stock`: they never repainted it.
// clue          all the machine page says until you have met the seller
// below         the step below it, where that is not the one before it in the list:
//               two that are as quick as each other (packSpec)
// electric      one gear, no petrol engine to hear. `fluid`: it has that too, but a
//               turbine turns the wheel, so the gear on the screen is a 1 and no E
// style         body, seat, sound and wheels (bikeMesh.js, customs.js)
// The first two numbers, speed and pull, are what the bike does with its engine at level 4 of 5
// (UPGRADES in career.js). It is sold without any of that, so what the engine work costs is paid
// for with something you feel. One level more and it is a little faster than what stands in this list.
const r2 = (v) => Math.round(v * 100) / 100;
export const DONE = { topSpeed: 1.18, accel: 1.24 }; // how much five levels add to what it is sold with
const SOLD = { topSpeed: 1.036 / DONE.topSpeed, accel: 1.048 / DONE.accel }; // what it is sold with: one level above a bike that has all of the list only at level 5. Without that one the first races were too slow
// Brakes and grip in the list grow further apart than they are written: a fast bike that only goes faster is harder to ride than a slow one, and nobody would want it
const BETTER = 1.25, LOW = { brake: 25.5, grip: 1.12 }, more = (k, v) => r2(LOW[k] * (v / LOW[k]) ** BETTER);
const B = (id, name, tagline, style, soil, [top, pull, brake, grip, maxLean, leanSpeed], deal, body, accent, helmet = body, rider = 0x2a2826) => ({
  id, name, tagline, style, soil, topSpeed: r2(top * SOLD.topSpeed), accel: r2(pull * SOLD.accel), brake: more('brake', brake), grip: more('grip', grip), maxLean, leanSpeed, ...deal, colors: { body, accent, rider, helmet },
});

export const BIKES = [
  B('mx250', 'VIPERA MX250', 'A light two-stroke motocross bike. It is the slowest of all, but the best one on dirt.', 'cross', 1, [54, 12, 25.5, 1.12, 0.84, 3.5], { price: 0 }, 0xf2c000, 0x1c3fb0, 0xf2c000, 0x2a2a30),
  B('senior', 'VIPERA SENIOR', 'The ninety-year-old two-stroke that your own bike comes from. It is a little faster, and almost as good on dirt.', 'stroke', 0.8, [57, 12.2, 25.5, 1.12, 0.84, 3.2], { price: 268, town: 'ember', stock: true, rider: 'M. SLIDER', clue: 'The courier broker in the first town of your journey sells a small black bike, older than yours and a little faster.' }, 0x1b1b1d, 0xd9cb98, 0xf2c000, 0x2a2a30),
  B('rat', 'TETANUS 88', 'A chopper, welded together from old couriers’ bikes. It is faster than the VIPERAS, but slower to turn and worse on dirt.', 'rat', 0.4, [60, 12.3, 25.5, 1.1, 0.83, 2.5], { price: 450, town: 'ember', rider: 'B. WOBBLE', clue: 'A chopper, welded together from old couriers’ bikes, is for sale in the first town of your journey.' }, 0x7a4a2c, 0x4c5a4a, 0x57504a),
  B('bob', 'STRAY DOG 45', 'A road bike with every unnecessary part cut off. It turns better than a chopper.', 'bob', 0.3, [63, 12.6, 26, 1.12, 0.84, 2.7], { price: 540, town: 'brine', rider: 'A. RAPTOR', clue: 'A ship cutter in the salt town has cut a heavy bike down to a light one.' }, 0x2c3a34, 0xb8a47a, 0xb8a47a),
  B('fat', 'BIG DEACON', 'A very heavy cruiser on solid steel wheels. It is the slowest bike to lean into a corner.', 'fat', 0.15, [67, 12.9, 26.5, 1.14, 0.85, 2.3], { price: 640, town: 'gullport', rider: 'G. CHICANE', clue: 'A retired smuggler on the pier of a harbour town sells a deacon’s heavy bike.' }, 0x4a1420, 0xc9b892, 0x4a1420),
  B('board', 'SPLINTER', 'An old board racer with a wooden tank. Bikes of this kind had no brakes, but this one does. It copes fairly well with dirt.', 'board', 0.5, [71, 13.6, 28, 1.18, 0.9, 2.9], { price: 900, town: 'pinehollow', stock: true, rider: 'L. DUSTER', clue: 'A saw doctor in the deep woods is building a racing bike with a wooden tank.' }, 0x5a1c14, 0xc8a860, 0xc8a860),
  B('saint', 'NICKEL SAINT', 'A light, nickel-plated bike with one enormous cylinder. It is fast and grips well on the road, but not on dirt.', 'saint', 0.2, [74, 14, 29, 1.21, 0.93, 3], { price: 1080, town: 'highcliff', stock: true, rider: 'J. APEX', clue: 'A winch hand in a town high in the mountains is building a bike plated with nickel.' }, 0x8a2a1a, 0xb08a48, 0xc9c6bc),
  B('motard', 'SCALPEL SM', 'A black V-twin from which all unnecessary weight was cut. It is not very fast, but no other road bike leans into corners so quickly, and it copes with dirt.', 'motard', 0.6, [71, 14.2, 29.3, 1.24, 0.95, 3.5], { price: 1260, below: 'board', town: 'verde', rider: 'P. HAIRPIN', clue: 'A doctor on a jungle island has rebuilt a black bike to make it lighter.' }, 0x1b1c1f, 0xb9bcc0, 0xe4e0d6),
  B('gp500', 'FALCON GP500', 'An old dark red bike with two big cylinders at the sides and a shaft instead of a chain. It is fast on asphalt and bad on dirt.', 'sport', 0.13, [78, 14.2, 30, 1.24, 0.96, 2.8], { price: 1280, town: 'gorge', rider: 'S. COBRA', clue: 'A clerk at a mine in the red rocks is repairing the red bike of the company director.' }, 0xd41f2c, 0xffffff, 0xd41f2c, 0x22222a),
  B('regent', 'SILVER REGENT', 'A long, heavy streamliner with a riveted metal hull. It is slow to turn, but on a straight it beats every cheaper bike.', 'regent', 0.13, [83, 14.6, 30.5, 1.25, 0.95, 2.5], { price: 1540, town: 'lastlight', stock: true, rider: 'T. VULTURE', clue: 'A boat builder near the last lighthouse on the coast is building a bike with a metal hull.' }, 0xb9b6a8, 0x8a5a2e, 0xd8d4c6),
  B('akira', 'CYCLONE 2019', 'A blue petrol bike from Neo-City. Both wheels are driven, so it slides less.', 'akira', 0.17, [85, 15.4, 31.5, 1.27, 0.96, 2.5], { price: 1840, town: 'kampong', rider: 'D. NITRO', clue: 'Fishermen in a town on stilts have pulled a blue bike out of the river and are repairing it.' }, 0x16a4cc, 0xb9a883, 0xd8101e, 0x9a1622),
  B('volt', 'BLACK STATIC', 'An electric bike without gears. It accelerates much harder than any petrol bike.', 'volt', 0.13, [88, 19, 33, 1.3, 1, 2.8], { price: 2180, town: 'neon', stock: true, electric: true, rider: 'K. BLAZE', tag: 0x9fb4c0, clue: 'A dealer in the city that never turns its lights off is building an electric bike.' }, 0x23262a, 0xaeb4b8, 0x23262a, 0x1c1e22),
  B('fever', 'SCARLET FEVER', 'An electric bike with a motor in each wheel, faster than BLACK STATIC. You sit low inside it, and it leaves a trail of red light.', 'fever', 0.17, [93.5, 19.2, 34, 1.33, 1, 2.7], { price: 2600, town: 'oracle', stock: true, electric: true, trail: 2.6, rider: 'R. TORQUE', clue: 'Monks at the top of a very long climb have a red electric bike that arrived without a rider.' }, 0xc4101a, 0xe8e2d4, 0xc4101a, 0x5a1218),
  // bits mixed with polymers: out of the works below Mothercap. The first of them stands further east, for show
  B('milk', 'MILK TEETH', 'The first bike that Bitomer grew, sixty years ago. It is electric, and four muscles on a frame of yellowed bone turn the back wheel.', 'milk', 0.13, [95.5, 19.6, 34.8, 1.36, 1.01, 2.9], { price: 2780, town: 'tomorrow', stock: true, electric: true, rider: 'G. MOLAR', tag: 0xd2b264, clue: 'The first bike that Bitomer ever grew is on show in a model town, next to a perfect lawn.' }, 0xcdb06a, 0x7d3526, 0xcdb06a, 0x3a2c22),
  B('tissue', 'SOFT TISSUE', 'It has no battery and no petrol engine. Two muscles pump a living fluid round, and the fluid turns a turbine in the back axle. A scratch heals within a day.', 'tissue', 0.13, [97.5, 20, 35.5, 1.39, 1.02, 3.1], { price: 2950, town: 'monomer', stock: true, electric: true, fluid: true, rider: 'F. MOULD', tag: 0xe6ddc8, clue: 'A plant far in the south pours living bikes into moulds, like candles.' }, 0xe6ddc8, 0x9c2f26, 0xe6ddc8, 0x4a2420),
  B('nature', 'SECOND NATURE', 'An electric bike with an eye. It sees the road ahead and leans into corners before you do.', 'nature', 0.17, [101, 20.5, 36.5, 1.43, 1.02, 3.1], { price: 3350, town: 'marrow', stock: true, electric: true, rider: 'V. TENDON', tag: 0x6fc0a8, clue: 'In a town built of ribs, a bike has been raised like an animal and fed on scraps.' }, 0x2f4a48, 0xd8b26a, 0x2f4a48, 0x1c2a2a),
  B('ten', 'VERSION TEN', 'The fastest bike there is. It is electric, with a motor in each wheel and a honeycomb frame, in which small squares are still moving into place.', 'ten', 0.17, [105, 21, 38, 1.48, 1.03, 3.2], { price: 3800, town: 'bitomer', stock: true, electric: true, trail: 1.6, rider: 'A. BIT', tag: 0xf4f1ea, clue: 'At Bitomer’s head office there is a bike that the company never released.' }, 0xeeeae0, 0x2a2b2e, 0xeeeae0, 0x2a2b2e),
];

export const getBike = (id) => BIKES.find((b) => b.id === id) || BIKES[0];
export const bikesIn = (town) => BIKES.filter((b) => b.town === town);
// what one person sells -> [[machine, what they say about it]]. `ride` is one talk or a list of them; `bike` says which, where a town has more than one
export const offers = (p, town) => [p?.ride || []].flat().map((say) => [say.bike ? getBike(say.bike) : bikesIn(town)[0], say]);
export const bikeOf = (rider) => BIKES.find((b) => b.rider === rider) || null;

// The five bars of a machine, read off the real numbers: 1 to LEVELS. Every scale begins just under the
// weakest one there is and ends at the best with all of its engine, tyres and brakes done, so every step
// of work on any bike has room to show, and two bikes next to each other in the list hardly ever look the same.
export const LEVELS = 24;
export const BARS = [['SPEED', 'speed', (b) => b.topSpeed, 42, 108.8], ['ACCEL', 'accel', (b) => b.accel, 8.8, 22], ['BRAKES', 'brakes', (b) => b.brake, 24, 54.7], ['GRIP', 'grip', (b) => b.grip * Math.sqrt(b.leanSpeed), 1.62, 3.55], ['DIRT', 'dirt', (b) => b.soil ?? 0, 0, 1]];
export const bikeLevels = (b) => Object.fromEntries(BARS.map(([, key, of, low, high]) => [key, Math.min(LEVELS, Math.max(1, Math.round(((of(b) - low) / (high - low)) * LEVELS)))]));

// what this road's surface does to this machine
export function surfaceMods(def, b) {
  const s = def.bikeMods.sport, c = def.bikeMods.cross, k = b.soil ?? 0, L = (n) => s[n] + (c[n] - s[n]) * k;
  return { grip: L('grip'), topSpeed: L('topSpeed'), accel: L('accel') };
}

// RIVAL SKILL, 1 to 10, and what it stands for. RUNGS is the ladder everything is worked out on, here and in
// rivals.js (coach). At its 5 the riders are as written there, on a machine a little behind yours. From there
// they close in, and at 8 there is no handicap left (even: 1): your machine, with everything on it. 9 and 10 go
// past that: more engine, tyre and brake than you have.
// The levels of the menu do not lie evenly on it. On rung 5 a clean ride had eight to twelve seconds on the best
// of them and no reason to fight for anything, so that is level 3 now. At level 5 a clean ride has a second or
// two, and whoever makes a mistake has lost them. At 8 it is level.
export const EDGE = 0.03; // for each step above 8
export const RUNGS = [1, 1, 3, 5, 6.5, 7.5, 7.7, 7.85, 8, 9, 10];
export const dial = (level = 5) => { const rung = RUNGS[level] ?? RUNGS[5]; return { rung, even: Math.min(1, Math.max(0, (rung - 5) / 3)), edge: 1 + EDGE * Math.max(0, rung - 8) }; };
export const sharpen = (b, edge) => { const o = { ...b }; for (const k of ['topSpeed', 'accel', 'brake', 'grip']) o[k] = b[k] * edge; return o; };

// What the whole field rides against you, whatever their machines look like:
// halfway between your own (without your upgrades) and the one a step below it.
// Moving up is felt at once, and nobody else on the grid gets more than you (but for a race for a road).
// What you bolt on afterwards they follow later, and never quite all the way: keepup.js.
export function packSpec(b, def, even = 0) {
  const lo = b.below ? getBike(b.below) : BIKES[Math.max(0, BIKES.findIndex((x) => x.id === b.id) - 1)], o = { ...b };
  for (const k of ['topSpeed', 'accel', 'brake', 'grip', 'maxLean', 'leanSpeed']) o[k] = b[k] + (Math.min(b[k], lo[k]) - b[k]) * 0.5 * (1 - even);
  if (def.surface === 'dirt') o.soil = b.soil + (1 - b.soil) / 10; // they brought something for the dirt; so could you
  return o;
}

// and whatever comes of all that, on this road and in this weather nobody has
// more engine, speed, tyre or brake under them than you have (times the edge of RIVAL SKILL 9 and 10)
export function noBetter(b, you, def, edge = 1) {
  const m = surfaceMods(def, b), y = surfaceMods(def, you), o = { ...b };
  for (const k of ['topSpeed', 'accel', 'grip']) o[k] = Math.min(b[k], (edge * you[k] * y[k]) / m[k]);
  o.brake = Math.min(b.brake, edge * you.brake); return o;
}
