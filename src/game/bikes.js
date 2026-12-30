// The machines, worst first: you start on the first one and work your way down
// this list. SI units: m/s, m/s^2, radians. `grip` is a friction multiplier
// (1.0 ~ street tyre on asphalt). `soil` 0..1 is how much of a dirt bike it is:
// it slides the per-track surface numbers in tracks.js from road to motocross.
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
const B = (id, name, tagline, style, soil, [topSpeed, accel, brake, grip, maxLean, leanSpeed], deal, body, accent, helmet = body, rider = 0x2a2826) => ({
  id, name, tagline, style, soil, topSpeed, accel, brake, grip, maxLean, leanSpeed, ...deal, colors: { body, accent, rider, helmet },
});

export const BIKES = [
  B('mx250', 'VIPERA MX250', 'Two-stroke motocrosser. Slow, light, and eats dirt for breakfast.', 'cross', 1, [54, 12, 25.5, 1.12, 0.84, 3.5], { price: 0 }, 0xf2c000, 0x1c3fb0, 0xf2c000, 0x2a2a30),
  B('senior', 'VIPERA SENIOR', 'The bike yours comes from. Ninety years old, all iron and rust, and still a little quicker.', 'stroke', 0.8, [57, 12.2, 25.5, 1.12, 0.84, 3.2], { price: 268, town: 'ember', stock: true, rider: 'M. SLIDER', clue: 'There is an older one than yours, and it is quicker. It stands in the first town you ever rode into.' }, 0x1b1b1d, 0xd9cb98, 0xf2c000, 0x2a2a30),
  B('rat', 'TETANUS 88', 'A chopper made of four dead bikes and one live one. Sit up, hold on, do not scratch yourself.', 'rat', 0.4, [60, 12.3, 25.5, 1.1, 0.83, 2.5], { price: 450, town: 'ember', rider: 'B. WOBBLE', clue: 'Welded up by people who deliver things, in the first town you ever rode into.' }, 0x7a4a2c, 0x4c5a4a, 0x57504a),
  B('bob', 'STRAY DOG 45', 'A bobber. Everything that did not help it move was cut off.', 'bob', 0.3, [63, 12.6, 26, 1.12, 0.84, 2.7], { price: 540, town: 'brine', rider: 'A. RAPTOR', clue: 'Cut down to nothing by somebody who usually cuts up ships.' }, 0x2c3a34, 0xb8a47a, 0xb8a47a),
  B('fat', 'BIG DEACON', 'A church on two solid wheels. Slow to turn, slower to stop smiling.', 'fat', 0.15, [67, 12.9, 26.5, 1.14, 0.85, 2.3], { price: 640, town: 'gullport', rider: 'G. CHICANE', clue: 'Last seen on a pier, among crates that belong to nobody.' }, 0x4a1420, 0xc9b892, 0x4a1420),
  B('board', 'SPLINTER', 'A board racer with a wooden tank. Built to run flat out before brakes were invented; somebody added brakes.', 'board', 0.5, [71, 13.6, 28, 1.18, 0.9, 2.9], { price: 900, town: 'pinehollow', stock: true, rider: 'L. DUSTER', clue: 'Somebody out in the deep woods still builds them, one plank at a time.' }, 0x5a1c14, 0xc8a860, 0xc8a860),
  B('saint', 'NICKEL SAINT', 'Forty kilos of nickel around one enormous cylinder. There is nothing left to take off.', 'saint', 0.2, [74, 14, 29, 1.21, 0.93, 3], { price: 1080, town: 'highcliff', stock: true, rider: 'J. APEX', clue: 'Polished by hand in a town so high up that the air is thin.' }, 0x8a2a1a, 0xb08a48, 0xc9c6bc),
  B('motard', 'SCALPEL SM', 'A black V-twin, cut down to one line from the lamp to the saddle. Light, sharp, happiest where the road ties itself in knots.', 'motard', 0.6, [71, 14.2, 29.3, 1.24, 0.95, 3.5], { price: 1260, below: 'board', town: 'verde', rider: 'P. HAIRPIN', clue: 'A doctor operated on it, out where the parrots are.' }, 0x1b1c1f, 0xb9bcc0, 0xe4e0d6),
  B('gp500', 'FALCON GP500', 'Factory superbike. Brutal top end, needs asphalt.', 'sport', 0, [78, 14.2, 30, 1.24, 0.96, 2.8], { price: 1280, town: 'gorge', rider: 'S. COBRA', clue: 'The company director kept it for Sundays, down in the red rocks. He left on a Monday.' }, 0xd41f2c, 0xffffff, 0xd41f2c, 0x22222a),
  B('regent', 'SILVER REGENT', 'A streamliner built like a boat. Long, heavy, and still pulling when the rest have run out.', 'regent', 0, [83, 14.6, 30.5, 1.25, 0.95, 2.5], { price: 1540, town: 'lastlight', stock: true, rider: 'T. VULTURE', clue: 'The hull was laid by a boat builder, within sight of the last lamp on the coast.' }, 0xb9b6a8, 0x8a5a2e, 0xd8d4c6),
  B('akira', 'CYCLONE 2019', 'Two-wheel-drive prototype. The blue legend of Neo-City.', 'akira', 0, [85, 15.4, 31.5, 1.27, 0.96, 2.5], { price: 1840, town: 'kampong', rider: 'D. NITRO', clue: 'It went into the river in Neo-City with its lights on. Rivers go somewhere.' }, 0x16a4cc, 0xb9a883, 0xd8101e, 0x9a1622),
  B('volt', 'BLACK STATIC', 'Electric. No gears, no petrol, only a howl that keeps climbing.', 'volt', 0, [88, 19, 33, 1.3, 1, 2.8], { price: 2180, town: 'neon', stock: true, electric: true, rider: 'K. BLAZE', tag: 0x9fb4c0, clue: 'Traded in silence, in a city that never turns its lights off.' }, 0x23262a, 0xaeb4b8, 0x23262a, 0x1c1e22),
  B('fever', 'SCARLET FEVER', 'Electric, a motor in each wheel, and you climb down into it. It leaves a red line in the air behind it.', 'fever', 0, [93.5, 19.2, 34, 1.33, 1, 2.7], { price: 2600, town: 'oracle', stock: true, electric: true, trail: 2.6, rider: 'R. TORQUE', clue: 'Left humming at the top of a very long climb, among people who pray to machines.' }, 0xc4101a, 0xe8e2d4, 0xc4101a, 0x5a1218),
  // bits mixed with polymers: out of the works below Mothercap. The first of them stands further east, for show
  B('milk', 'MILK TEETH', 'Electric. The first bike Bitomer ever grew. Sixty years old, yellow as an old tooth, and all four muscles still pull.', 'milk', 0, [95.5, 19.6, 34.8, 1.36, 1.01, 2.9], { price: 2780, town: 'tomorrow', stock: true, electric: true, rider: 'G. MOLAR', tag: 0xd2b264, clue: 'The first one they ever grew stands in a show town, next to a lawn nobody may walk on.' }, 0xcdb06a, 0x7d3526, 0xcdb06a, 0x3a2c22),
  B('tissue', 'SOFT TISSUE', 'Two muscles pump a living fluid round, and it turns a turbine in the back axle. No battery, no petrol. If you drop it, give it a day and it will be fine.', 'tissue', 0, [97.5, 20, 35.5, 1.39, 1.02, 3.1], { price: 2950, town: 'monomer', stock: true, electric: true, fluid: true, rider: 'F. MOULD', tag: 0xe6ddc8, clue: 'Somebody a long way south pours them, like candles.' }, 0xe6ddc8, 0x9c2f26, 0xe6ddc8, 0x4a2420),
  B('nature', 'SECOND NATURE', 'Electric, and it can see. It leans before you do. After a week you stop minding.', 'nature', 0, [101, 20.5, 36.5, 1.43, 1.02, 3.1], { price: 3350, town: 'marrow', stock: true, electric: true, rider: 'V. TENDON', tag: 0x6fc0a8, clue: 'It was not built. It was raised, on scraps, in a town made of ribs.' }, 0x2f4a48, 0xd8b26a, 0x2f4a48, 0x1c2a2a),
  B('ten', 'VERSION TEN', 'Electric, with a motor in each wheel. You can look in through the holes, where small squares are still finding their places. It is being finished while you ride it.', 'ten', 0, [105, 21, 38, 1.48, 1.03, 3.2], { price: 3800, town: 'bitomer', stock: true, electric: true, trail: 1.6, rider: 'A. BIT', tag: 0xf4f1ea, clue: 'Head office never released it. It got out by itself.' }, 0xeeeae0, 0x2a2b2e, 0xeeeae0, 0x2a2b2e),
];

export const getBike = (id) => BIKES.find((b) => b.id === id) || BIKES[0];
export const bikesIn = (town) => BIKES.filter((b) => b.town === town);
// what one person sells -> [[machine, what they say about it]]. `ride` is one talk or a list of them; `bike` says which, where a town has more than one
export const offers = (p, town) => [p?.ride || []].flat().map((say) => [say.bike ? getBike(say.bike) : bikesIn(town)[0], say]);
export const bikeOf = (rider) => BIKES.find((b) => b.rider === rider) || null;

// The four bars of a machine, read off the real numbers: 1 to LEVELS. Every scale begins
// just under the weakest one there is and ends at the best, so two bikes next to each
// other in the list hardly ever look the same.
export const LEVELS = 24;
export const BARS = [['SPEED', 'speed', (b) => b.topSpeed, 50, 105], ['ACCEL', 'accel', (b) => b.accel, 11, 21], ['GRIP', 'grip', (b) => b.grip * Math.sqrt(b.leanSpeed), 1.65, 2.65], ['DIRT', 'dirt', (b) => b.soil ?? 0, 0, 1]];
export const bikeLevels = (b) => Object.fromEntries(BARS.map(([, key, of, low, high]) => [key, Math.min(LEVELS, Math.max(1, Math.round(((of(b) - low) / (high - low)) * LEVELS)))]));

// what this road's surface does to this machine
export function surfaceMods(def, b) {
  const s = def.bikeMods.sport, c = def.bikeMods.cross, k = b.soil ?? 0, L = (n) => s[n] + (c[n] - s[n]) * k;
  return { grip: L('grip'), topSpeed: L('topSpeed'), accel: L('accel') };
}

// RIVAL SKILL and the machine. Up to 5 the field is a little behind you. From there
// it closes in, and at 8 there is no handicap left (even: 1): your machine, with
// everything on it. 9 and 10 go past that: more engine, tyre and brake than you have.
export const EDGE = 0.03; // for each step above 8
export const dial = (level = 5) => ({ even: Math.min(1, Math.max(0, (level - 5) / 3)), edge: 1 + EDGE * Math.max(0, level - 8) });
export const sharpen = (b, edge) => { const o = { ...b }; for (const k of ['topSpeed', 'accel', 'brake', 'grip']) o[k] = b[k] * edge; return o; };

// What the whole field rides against you, whatever their machines look like:
// halfway between your own (without your upgrades) and the one a step below it.
// Moving up is felt at once, and nobody else on the grid gets more than you.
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
