// ---------------------------------------------------------------------------
// Plain goods: the things there is more than one of. Nobody needs them to
// ride; they are what people take instead of scrap, and every town has too
// much of one thing and never enough of another.
//   worth   scrap, on an ordinary day in an ordinary town
//   MARKET  makes: cheap there. wants: they pay more for it there
// Who has how many of them, and what they pay: barter.js.
//
// Four of them do something: the ones with `care`. Three heal you (life.js says how
// much, and use() there puts them on), and with the mortar a healer puts one of your
// riders back together (surgery.js). They are not in anybody's MARKET. Every healer
// has all four and most dealers a few, whatever came with the delivery.
// ---------------------------------------------------------------------------
export const GOODS = {
  rounds: { name: 'ODD CARTRIDGES', worth: 3, text: 'Old cartridges that fit no gun any more. People keep them for small trades.', glyph: 'M12 58V26l6-12 6 12v32zM28 58V26l6-12 6 12v32zM44 58V26l6-12 6 12v32zM12 48h12M28 48h12M44 48h12' },
  cans: { name: 'TINNED FOOD', worth: 4, text: 'A tin without a label, older than you are. Most of them contain peaches.', glyph: 'M12 14c0-9 40-9 40 0v36c0 9-40 9-40 0zM12 14c0 9 40 9 40 0M12 27c0 9 40 9 40 0M12 38c0 9 40 9 40 0' },
  salt: { name: 'SACK OF SALT', worth: 4, text: 'It keeps fish and meat from going bad, and it keeps snails off the vegetables.', glyph: 'M22 16c-14 14-16 42-6 44h32c10-2 8-30-6-44zM20 16h24M24 6c4 5 12 5 16 0l2 10H22zM24 40h16M28 32h8M28 48h8' },
  water: { name: 'CLEAN WATER', worth: 5, text: 'Drinking water, so clean that you can see through it.', glyph: 'M24 5h16v9H24zM24 14c-2 6-8 8-8 16v26c0 3 2 4 4 4h24c2 0 4-1 4-4V30c0-8-6-10-8-16M16 38c6-5 10 5 16 0s10 5 16 0' },
  fish: { name: 'DRIED FISH', worth: 5, text: 'Flat, hard fish that keeps for a year.', glyph: 'M6 32c10-16 28-16 38 0-10 16-28 16-38 0zM44 32l14-12v24zM16 30a2 2 0 1 0 .1 0M26 22c4 6 4 14 0 20M34 24c3 5 3 11 0 16' },
  tar: { name: 'PINE TAR', worth: 5, text: 'A sticky tar that closes roofs, boats and small cuts. It does not wash off.', glyph: 'M12 20h40v38H12zM8 14h48v6H8zM22 20v14c0 5 7 5 7 0v-6c0-4 6-4 6 0v18c0 5 7 5 7 0V20' },
  cards: { name: 'PACK OF CARDS', worth: 5, text: 'A pack of playing cards. One card is missing.', glyph: 'M10 16 34 8l14 40-24 8zM40 10l14 2-6 40M28 24c-5-6-12 0-6 7l8 5 3-9c3-7-4-10-5-3' },
  coffee: { name: 'BURNED COFFEE', worth: 6, text: 'Coffee that was roasted twice, the second time by accident.', glyph: 'M10 24h36v22c0 8-6 12-12 12H22c-6 0-12-4-12-12zM46 28h6c8 0 8 16 0 16h-6M20 16c-4-4 4-6 0-11M30 16c-4-4 4-6 0-11M40 16c-4-4 4-6 0-11' },
  wool: { name: 'GOAT WOOL', worth: 6, text: 'Wool for blankets and coats. Most of it has been washed.', glyph: 'M32 8a24 24 0 1 0 .1 0M14 20c14 2 26 14 30 32M10 32c10 2 18 10 22 23M24 11c14 4 24 14 29 30M38 9c8 4 14 10 17 18' },
  caps: { name: 'DRIED MUSHROOMS', worth: 6, text: 'Dried mushrooms that are safe to eat. They grow in circles in the woods.', glyph: 'M6 28C8 8 40 8 42 28zM20 28c2 10 1 20-2 28h12c-3-8-4-18-2-28M36 42c2-12 22-12 24 0zM45 42c1 6 0 10-2 14h10c-2-4-3-8-2-14' },
  plugs: { name: 'SPARK PLUGS', worth: 7, text: 'Old plugs for petrol engines. About two in three still work.', glyph: 'M27 4h10v8H27zM24 12h16v14H24zM18 26h28v10H18zM24 36h16v14H24zM24 41h16M24 46h16M30 50v6M30 60h10V50' },
  wire: { name: 'COPPER WIRE', worth: 7, text: 'Copper wire, pulled by hand out of the walls of empty houses.', glyph: 'M32 8a24 24 0 1 0 .1 0M32 18a14 14 0 1 0 .1 0M32 13a19 19 0 1 0 .1 0M52 45l8 8-4 6M12 18 24 24M12 46l12-6' },
  oil: { name: 'LAMP OIL', worth: 8, text: 'Oil for lamps. It burns slowly and smells like the inside of a church.', glyph: 'M18 22h28v36H18zM18 22l6-10h16l6 10M28 4h8v8h-8zM32 30c-6 8-8 11-8 14a8 8 0 0 0 16 0c0-3-2-6-8-14z' },
  glass: { name: 'MIRROR GLASS', worth: 8, text: 'Pieces of old mirrors, cut into squares.', glyph: 'M10 10h30v30H10zM24 40v14h30V24H40M16 32l16-16M20 36l14-14M34 48l14-14' },
  chips: { name: 'DEAD CHIPS', worth: 9, text: 'Chips from machines that no longer think. People want them for the gold on their legs.', glyph: 'M16 18h32v28H16zM22 18V8M32 18V8M42 18V8M22 56V46M32 56V46M42 56V46M22 24a2 2 0 1 0 .1 0M28 36h14M28 30h8' },
  soap: { name: 'NEW SOAP', worth: 9, text: 'Factory soap, still in its paper, from the days when every house had a bathroom.', glyph: 'M8 28c0-6 48-6 48 0v18c0 6-48 6-48 0zM8 28c0 6 48 6 48 0M22 42h20M18 14a4 4 0 1 0 .1 0M34 6a5 5 0 1 0 .1 0M46 13a3 3 0 1 0 .1 0' },
  powder: { name: 'BLASTING POWDER', worth: 10, text: 'Powder for blasting rock. Keep it dry and do not shake it.', glyph: 'M14 22c0-7 36-7 36 0v30c0 7-36 7-36 0zM14 30c0 7 36 7 36 0M14 44c0 7 36 7 36 0M32 17V8c0-5 8-5 10-1M46 4l4-2M47 9l5 1M44 12l2 5' },
  valves: { name: 'RADIO VALVES', worth: 11, text: 'Small glass tubes from old radios. They still glow orange when they are on.', glyph: 'M20 44V22c0-18 24-18 24 0v22zM16 44h32v8H16zM22 52v8M32 52v8M42 52v8M27 40V26l5-6 5 6v14M27 32h10' },
  pills: { name: 'FEVER PILLS', worth: 12, text: 'Pills that bring down a fever. Take two and lie down.', glyph: 'M20 6h24v10H20zM16 16h32v42H16zM16 28h32M16 46h32M32 31v12M26 37h12' },
  // ---- what heals you
  cream: { name: 'MYCELIUM CREAM', worth: 9, care: 1, text: 'You get 10% of your life back after each of your next four rides.', glyph: 'M14 24h36v28c0 4-3 6-6 6H20c-3 0-6-2-6-6zM11 14h42v10H11zM23 42c1-10 17-10 18 0zM30 42c1 4 0 6-1 9h6c-1-3-2-5-1-9' },
  bandage: { name: 'SELF-HEALING BANDAGE', worth: 20, care: 1, text: 'Gives you 30% of your life at once. It stays on, and closes the wound of your next bad hit by itself.', glyph: 'M9 41 41 9a10 10 0 0 1 14 14L23 55A10 10 0 0 1 9 41zM22 28l14 14M28 22l14 14M29 32a1 1 0 1 0 .1 0M35 32a1 1 0 1 0 .1 0M32 29a1 1 0 1 0 .1 0M32 35a1 1 0 1 0 .1 0' },
  filler: { name: 'FILLER PASTE', worth: 35, care: 1, text: 'Gives you all of your life back at once. It needs one ride to set, and during that ride your armour does not mend.', glyph: 'M18 22h28v36H18zM22 22l4-8h12l4 8M29 14l1-10h4l1 10M18 30h28M18 50h28M12 58h40M26 36h12M26 43h8' },
  mortar: { name: 'BIOPOLYMER MORTAR', worth: 75, care: 1, text: 'A healer needs one to operate on a rider who went down in a fight on foot. It has no use on the road.', glyph: 'M7 33h50l-6 25H13zM13 33c1-11 12-15 20-10 7-4 15 1 17 10M41 23 46 16M43 14l8 5 7-11-7-4zM32 38.5l6.5 3.7v7.6L32 53.5l-6.5-3.7v-7.6z' },
};
export const PLAIN = Object.keys(GOODS).filter((g) => !GOODS[g].care); // what there is a market for
// how many a healer or a dealer has: [at least, and up to that many more]
const CARES = { healer: { cream: [4, 3], bandage: [3, 2], filler: [2, 2], mortar: [3, 1] }, dealer: { cream: [2, 2], bandage: [1, 2] } };
export const careIn = (slot, r) => Object.fromEntries(Object.entries(CARES[slot] || {}).map(([g, [a, b]]) => [g, a + Math.floor(r() * (b + 1))])); // r: dice of its own, so that nobody else's delivery changes

export const MARKET = {
  ember: { makes: ['coffee', 'plugs'], wants: ['fish', 'pills', 'soap', 'salt'] },
  brine: { makes: ['salt', 'cans'], wants: ['coffee', 'water', 'tar'] },
  pinehollow: { makes: ['tar'], wants: ['salt', 'plugs', 'cards', 'soap'] },
  lastlight: { makes: ['oil'], wants: ['fish', 'wool', 'glass'] },
  oracle: { makes: ['chips'], wants: ['oil', 'valves', 'coffee'] },
  highcliff: { makes: ['wool', 'water'], wants: ['tar', 'powder', 'cans'] },
  gullport: { makes: ['fish', 'cards'], wants: ['oil', 'plugs', 'pills'] },
  verde: { makes: ['pills'], wants: ['cans', 'wire', 'cards'] },
  neon: { makes: ['wire', 'chips'], wants: ['fish', 'coffee', 'caps'] },
  gorge: { makes: ['powder'], wants: ['water', 'cans', 'cards'] },
  kampong: { makes: ['fish'], wants: ['salt', 'oil', 'wire'] },
  lowwater: { makes: ['water', 'cans'], wants: ['soap', 'tar', 'cards'] },
  mothercap: { makes: ['caps'], wants: ['salt', 'wool', 'glass'] },
  noon: { makes: ['glass'], wants: ['water', 'coffee', 'wool'] },
  gantry: { makes: ['valves', 'wire'], wants: ['pills', 'caps', 'powder'] },
  tomorrow: { makes: ['soap'], wants: ['coffee', 'cans', 'chips', 'salt'] },
  monomer: { makes: ['cans'], wants: ['fish', 'wool', 'pills'] },
  marrow: { makes: ['pills', 'oil'], wants: ['chips', 'glass', 'soap'] },
  bitomer: { makes: ['chips', 'cards'], wants: ['coffee', 'caps', 'wool', 'plugs'] },
};
export const localWorth = (id, town) => GOODS[id].worth * (MARKET[town]?.makes.includes(id) ? 0.75 : MARKET[town]?.wants.includes(id) ? 1.35 : 1);
