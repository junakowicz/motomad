// ---------------------------------------------------------------------------
// What a seller cannot finish the job without. The better machines and every
// gun for the bike are built to order: whoever sells one needs one to three
// parts first, and each part is in some other settlement.
//   for     the bike (bikes.js) or bike gun (weapons.js) it goes into
//   who     the person who has it (their lines are under `part` in
//           townTalk.js), and what they want for it:
//             scrap / fuel   a price, or a swap out of your tank
//             deed           something done on the road, see DEEDS in gear.js.
//                            `or` is the scrap that will do instead, for deeds
//                            that a hazard switched off in SETTINGS would block
//             trust          only for riders the town has vouched for
//   job     the pay for one job posted in that town (rpg.js puts it up once
//           somebody has asked you for the part, and until you have it)
//   seen    nobody has it: it is lying about, and this is what you find
// In the belt, everybody who does not sell a bike or a gun holds exactly one part.
// ---------------------------------------------------------------------------
export const PARTS = {
  // SPLINTER
  belt: { for: 'board', town: 'highcliff', who: 'ledge', scrap: 60, name: 'HIDE DRIVE BELT', glyph: 'M59 32a13 13 0 1 1-26 0 13 13 0 1 1 26 0M23 32a9 9 0 1 1-18 0 9 9 0 1 1 18 0M14 23 46 19M14 41l32 4' },
  // NICKEL SAINT
  piston: { for: 'saint', town: 'brine', name: 'BUCKET PISTON', seen: 'A piston the size of a bucket, off the deck engine of the Salt Mercy. Somebody has been using it as a bucket.', glyph: 'M12 6h40v28H12zM12 14h40M12 21h40M25 34l-3 10a11 11 0 1 0 20 0l-3-10M36 48a4 4 0 1 1-8 0 4 4 0 1 1 8 0' },
  spoons: { for: 'saint', town: 'kampong', who: 'tide', trust: 1, name: 'FORTY NICKEL SPOONS', glyph: 'M18 5c7 0 10 6 10 12s-5 9-10 9-10-3-10-9S11 5 18 5M18 26v33M46 5c7 0 10 6 10 12s-5 9-10 9-10-3-10-9 3-12 10-12M46 26v33' },
  // FALCON GP500
  carbs: { for: 'gp500', town: 'ember', who: 'harrow', trust: 1, name: 'FOUR MATCHED CARBURETTORS', glyph: 'M17 24a6 6 0 1 1-12 0 6 6 0 1 1 12 0M31 24a6 6 0 1 1-12 0 6 6 0 1 1 12 0M45 24a6 6 0 1 1-12 0 6 6 0 1 1 12 0M59 24a6 6 0 1 1-12 0 6 6 0 1 1 12 0M11 30v14M25 30v14M39 30v14M53 30v14M4 44h56M4 12h56M20 44v10h24V44' },
  clutch: { for: 'gp500', town: 'neon', who: 'solder', scrap: 110, name: 'DRY CLUTCH', glyph: 'M58 32a26 26 0 1 1-52 0 26 26 0 1 1 52 0M43 32a11 11 0 1 1-22 0 11 11 0 1 1 22 0M32 6v15M32 43v15M6 32h15M43 32h15M14 14l10 10M40 40l10 10M50 14 40 24M24 40 14 50' },
  // SILVER REGENT
  wingskin: { for: 'regent', town: 'verde', who: 'delay', trust: 1, name: 'WING PANEL', glyph: 'M5 46 42 8h17L36 56H14zM21 38l19 8M31 27l16 5M42 16l12 3' },
  canopy: { for: 'regent', town: 'pinehollow', who: 'whistler', deed: ['gunships', 2], or: 150, name: 'GUNSHIP CANOPY', glyph: 'M5 46c2-24 15-34 29-34 16 0 25 15 25 34zM5 46h54v9H5zM29 13c-4 10-5 20-5 33M44 16c4 9 4 19 4 30' },
  rivets: { for: 'regent', town: 'gorge', name: 'SACK OF COPPER RIVETS', seen: 'Half a sack of copper rivets under a tarpaulin, marked PAYROLL.', glyph: 'M5 19a9 9 0 0 1 18 0zM11 19v24h6V19M41 19a9 9 0 0 1 18 0zM47 19v24h6V19M23 34a9 9 0 0 1 18 0zM29 34v24h6V34' },
  // CYCLONE 2019
  gyro: { for: 'akira', town: 'verde', name: 'CABIN GYRO', seen: 'The gyro out of the airliner. It still insists that it is level, and that the tree is wrong.', glyph: 'M58 32a26 26 0 1 1-52 0 26 26 0 1 1 52 0M50 32c0 6-8 10-18 10s-18-4-18-10 8-10 18-10 18 4 18 10M32 6v52' },
  key: { for: 'akira', town: 'neon', who: 'vesper', deed: ['wins', 3], name: 'THE OTHER KEY', glyph: 'M31 19a13 13 0 1 1-26 0 13 13 0 1 1 26 0M28 28l31 31M43 43l8-8M52 52l7-7M19 19a1 1 0 1 1-2 0 1 1 0 1 1 2 0' },
  drillgear: { for: 'akira', town: 'gorge', who: 'grit', deed: ['contracts', 4], name: 'TWO-WAY DRILL GEAR', glyph: 'M37 25a12 12 0 1 1-24 0 12 12 0 1 1 24 0M25 5v8M25 37v8M5 25h8M37 25h8M11 11l5 5M34 34l5 5M39 11l-5 5M16 34l-5 5M57 50a7 7 0 1 1-14 0 7 7 0 1 1 14 0M50 38v5M50 57v5M57 50h5' },
  // BLACK STATIC
  saltcell: { for: 'volt', town: 'brine', who: 'silt', deed: ['legs', 6], name: 'SALT BATTERY', glyph: 'M12 16h40v42H12zM20 16V7h8v9M36 16V7h8v9M12 30c7-6 13 6 20 0s13 6 20 0M25 45h14M32 38v14' },
  bearings: { for: 'volt', town: 'highcliff', who: 'static', deed: ['launchers', 4], or: 170, name: 'SILENT BEARINGS', glyph: 'M59 32a27 27 0 1 1-54 0 27 27 0 1 1 54 0M43 32a11 11 0 1 1-22 0 11 11 0 1 1 22 0M35 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0M35 51a3 3 0 1 1-6 0 3 3 0 1 1 6 0M16 32a3 3 0 1 1-6 0 3 3 0 1 1 6 0M54 32a3 3 0 1 1-6 0 3 3 0 1 1 6 0' },
  winding: { for: 'volt', town: 'kampong', who: 'lek', fuel: 14, name: 'FERRY WINDING', glyph: 'M4 42h8C8 12 26 12 24 42c-1 9-8 9-7 0 2-30 18-30 16 0-1 9-8 9-7 0 2-30 18-30 16 0-1 9-8 9-7 0 2-30 18-30 16 0h9' },
  // SCARLET FEVER
  tramrelay: { for: 'fever', town: 'neon', name: 'TRAM RELAY', seen: 'A relay out of a tram, clicking away to itself. No tram has run here for thirty years. Nobody has told it.', glyph: 'M9 12h46v38H9zM17 50v9M32 50v9M47 50v9M17 23h9l13 8M43 23h5M17 40h30' },
  redglass: { for: 'fever', town: 'lastlight', who: 'fresnel', trust: 1, name: 'RED LAMP GLASS', glyph: 'M32 4 53 17v30L32 60 11 47V17zM11 17l21 13 21-13M32 30v30M11 47l21-17 21 17' },
  hubmotor: { for: 'fever', town: 'gullport', who: 'poll', scrap: 140, name: 'WHEEL MOTOR, NO PAPERS', glyph: 'M59 32a27 27 0 1 1-54 0 27 27 0 1 1 54 0M50 32a18 18 0 1 1-36 0 18 18 0 1 1 36 0M35 19 24 34h7l-2 11 11-15h-7z' },

  // COAL EYE
  swivel: { for: 'laser', town: 'pinehollow', who: 'tallow', scrap: 40, name: 'TURRET SWIVEL', glyph: 'M10 51h44v9H10zM19 51V39h26v12M32 39V28M22 28h20M32 28 53 12M45 7l12 10' },
  // PICKLER
  carboy: { for: 'acid', town: 'ember', name: 'GLASS CARBOY', seen: 'A glass jar as big as a dog, out behind the still. Thirty years of Ember coffee have not left a mark on it. Nothing will.', glyph: 'M25 4h14v11c10 4 16 12 16 22v17c0 4-2 6-6 6H15c-4 0-6-2-6-6V37c0-10 6-18 16-22zM10 40h44' },
  // COLD STORAGE
  coldbarrel: { for: 'ice', town: 'lastlight', who: 'gull', fuel: 12, name: 'THE FOURTH BARREL', glyph: 'M14 5h36v54H14zM14 15h36M14 49h36M32 21v22M22 26l20 12M42 26 22 38' },
  fan: { for: 'ice', town: 'oracle', who: 'cache', scrap: 90, name: 'BLESSED COOLING FAN', glyph: 'M5 5h54v54H5zM54 32a22 22 0 1 1-44 0 22 22 0 1 1 44 0M32 32c-3-10 2-16 9-17M32 32c10-3 16 2 17 9M32 32c3 10-2 16-9 17M32 32c-10 3-16-2-17-9' },
  // BAD WEATHER
  rod: { for: 'shock', town: 'highcliff', name: 'LIGHTNING ROD', seen: 'Copper, taller than you are, and melted at the tip. It has been right a great many times.', glyph: 'M26 60V16M26 4l6 12H20zM14 60h24M17 28h18M19 37h14M54 8 43 24h9L42 42' },
  insulators: { for: 'shock', town: 'kampong', name: 'GLASS INSULATORS', seen: 'Green glass insulators off a power line, strung together as net floats. Nobody has come back for the net.', glyph: 'M25 4h14v9H25zM17 13h30l5 10H12zM17 27h30l5 10H12zM17 41h30l5 10H12zM32 51v9' },
  // SMALL SUN
  magnets: { for: 'plasma', town: 'oracle', who: 'root', trust: 1, name: 'MEMORY MAGNETS', glyph: 'M8 7h15v27a9 9 0 0 0 18 0V7h15v27a24 24 0 0 1-48 0zM8 18h15M41 18h15' },
  carbons: { for: 'plasma', town: 'lastlight', name: 'ARC CARBONS', seen: 'A bundle of carbon rods from the old lamp, wrapped in a newspaper. The news is not good. It is also forty years old.', glyph: 'M12 59V15l5-10 5 10v44zM27 59V15l5-10 5 10v44zM42 59V15l5-10 5 10v44zM7 30h50M7 42h50' },
  gasbottle: { for: 'plasma', town: 'gullport', name: 'TORPEDO FLASK', seen: 'An air flask out of a torpedo. Three hundred atmospheres, and it has never leaked. It has never been let off, either.', glyph: 'M18 60V27c0-8 5-12 14-12s14 4 14 12v33zM27 15V7h10v8M21 6h22M18 37h28' },

  // ---- the south and the east ----
  // SECOND OPINION
  idea: { for: 'second', town: 'oracle', name: 'A SPARE THOUGHT', seen: 'A chip the size of a fingernail, on a little cushion. It is warm. When you look away and back again, it is facing the other way.', glyph: 'M20 20h24v24H20zM27 27h10v10H27zM26 20V9M32 20V6M38 20V9M26 55V44M32 58V44M38 55V44M20 26H9M20 32H6M20 38H9M55 26H44M58 32H44M55 38H44' },
  // TIN BEES
  queen: { for: 'bees', town: 'pinehollow', name: 'THE TIN QUEEN', seen: 'A tin bee as long as your thumb, sitting in an old beehive. The other hives are empty. This one is not empty. It is waiting.', glyph: 'M32 14a6 6 0 1 0 .1 0M27 9l-5-5M37 9l5-5M32 26c-8 0-11 8-9 18l9 16 9-16c2-10-1-18-9-18zM24 36h16M23 43h18M27 51h10M25 28C14 18 6 20 5 26c0 7 9 10 18 8M39 28c11-10 19-8 20-2 0 7-9 10-18 8' },
  // QUIET PLEASE
  horn: { for: 'hush', town: 'lowwater', who: 'sill', trust: 1, name: 'FOGHORN THROAT', glyph: 'M6 27h10v10H6zM16 28l16-6v20l-16-6M32 22 56 8v48L32 42zM56 8a6 24 0 0 1 0 48M20 38v14h9V41' },
  // GOOD NEIGHBOUR
  tracker: { for: 'mirror', town: 'gantry', who: 'tminus', trust: 1, name: 'STAR TRACKER', glyph: 'M10 36 40 14l9 12-30 22zM40 14l6-5 9 12-6 5M10 36l-4 3 9 12 4-3M28 42v18M28 48 16 60M28 48l12 12M52 38l2 5 5 1-4 4 1 5-4-3-5 3 1-5-4-4 5-1z' },
  // THE GARDENER
  bellows: { for: 'gardener', town: 'lowwater', job: 'escort', name: 'LOCK BELLOWS', glyph: 'M8 14h48v7H8zM12 21l5 5-5 5 5 5-5 5 5 5M52 21l-5 5 5 5-5 5 5 5-5 5M17 26h30M17 36h30M14 46h36v6H14zM28 52h8v9h-8z' },
  glassbell: { for: 'gardener', town: 'noon', name: 'BELL JAR', seen: 'A glass bell with a small dead plant under it. The label says THIS ONE WILL BE FINE. The glass is perfect.', glyph: 'M32 4a3 3 0 1 0 .1 0M32 10c-12 0-18 9-18 20v22h36V30c0-11-6-20-18-20zM8 52h48v7H8zM32 52V32M32 40c-7 0-9-5-9-9 6 0 9 3 9 9M32 36c5 0 8-4 8-8-5 0-8 3-8 8' },
  // LONG HANDSHAKE
  spindle: { for: 'thread', town: 'tomorrow', name: 'HOUSE SPINDLE', seen: 'The spindle from a machine that used to knit houses. There is a metre of wall still on it. It is quite a nice wall.', glyph: 'M32 3v58M18 12h28v6H18zM18 46h28v6H18zM22 18c-3 9-3 19 0 28M42 18c3 9 3 19 0 28M20 24h24M19 30h26M19 36h26M20 42h24M45 40l14 12' },
  cord: { for: 'thread', town: 'verde', job: 'duel', name: 'RUDDER CABLE', glyph: 'M32 8a24 24 0 1 0 24 24M32 16a16 16 0 1 0 16 16M32 24a8 8 0 1 0 8 8M32 8h22M56 32v24M50 50h12v10H50zM50 4h10v8H50z' },
  // YESTERDAY
  clock: { for: 'yesterday', town: 'noon', who: 'gnomon', trust: 1, name: 'THE STOPPED CLOCK', glyph: 'M58 34a26 26 0 1 1-52 0 26 26 0 1 1 52 0M32 34V14M32 34V20M32 11v3M32 54v3M9 34h3M52 34h3M24 4h16M32 4v4M34 34a2 2 0 1 1-4 0 2 2 0 1 1 4 0' },
  countdown: { for: 'yesterday', town: 'gantry', name: 'THE LAST TEN SECONDS', seen: 'A reel of tape in a desk drawer. Somebody has written on it, in pencil, TEN TO ONE. DO NOT PLAY. Under that, in ink: WHY NOT.', glyph: 'M56 32a24 24 0 1 1-48 0 24 24 0 1 1 48 0M38 32a6 6 0 1 1-12 0 6 6 0 1 1 12 0M32 12v8M49 42l-7-4M15 42l7-4M50 48h10v10H46' },
  // THE VALET
  ticket: { for: 'valet', town: 'lowwater', name: 'PARKING TICKET', seen: 'A parking ticket under the wiper of a ship. It is made of something that has not faded. The fine is still going up. You can see it go up.', glyph: 'M10 8h44v48l-5-5-6 5-5-5-6 5-6-5-5 5-6-5-5 5zM18 18h20M18 26h28M18 34h28M18 42h12M44 14v8' },
  tone: { for: 'valet', town: 'neon', job: 'duel', name: 'THE PARKING TONE', glyph: 'M8 24h12l14-12v40L20 40H8zM42 24c4 5 4 11 0 16M49 17c8 9 8 21 0 30M56 11c11 13 11 29 0 42' },
  // HEAVY THOUGHT
  plumb: { for: 'heavy', town: 'mothercap', name: 'CROOKED PLUMB BOB', seen: 'A lead weight on a string, hung from a nail. It does not hang straight down. It hangs a little to the east, and it seems quite sure about it.', glyph: 'M20 4h24M32 4 42 30M36 28l12 4-2 9-9 14-5-16zM36 36l11 3M14 60h36' },
  counterweight: { for: 'heavy', town: 'tomorrow', who: 'host', trust: 1, name: 'DEMONSTRATION WEIGHT', glyph: 'M24 14a8 8 0 1 1 16 0M18 20h28l10 38H8zM22 32h20M20 41h24M27 50h10' },
  core: { for: 'heavy', town: 'gorge', job: 'purge', name: 'THE CORE SAMPLE', glyph: 'M22 6h20v52H22zM22 6a10 4 0 0 0 20 0M22 58a10 4 0 0 0 20 0M22 18c7 5 13-3 20 2M22 28c7 6 13-2 20 2M22 36h20M22 42c7-4 13 5 20 0' },
  // ASK ABOVE
  dishkey: { for: 'above', town: 'highcliff', job: 'purge', name: 'UPLINK KEY', glyph: 'M8 10c0 22 16 38 38 38zM27 29 46 10M50 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0M20 44l-6 16h16M50 26c4 4 4 10 0 14M57 20c8 8 8 18 0 26' },
  almanac: { for: 'above', town: 'mothercap', who: 'veil', trust: 1, name: 'ALMANAC OF MOVING LIGHTS', glyph: 'M32 14C24 8 14 8 6 11v42c8-3 18-3 26 3 8-6 18-6 26-3V11c-8-3-18-3-26 3zM32 14v42M14 22l3 3 5-6M40 22h11M40 30h11M14 34h10M14 42h10M45 38l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z' },
  foil: { for: 'above', town: 'lastlight', job: 'escort', name: 'ROLL OF GOLD FOIL', glyph: 'M14 12a8 8 0 1 0 .1 0M14 16a4 4 0 1 0 .1 0M14 12h34v16H14M48 28v8l-5 5 5 5v12H26V28M32 36l8-4M32 46l8-4M54 10l2 5 5 1-4 4 1 5-4-3-4 3 1-5-4-4 5-1z' },
};

export const partsOf = (item) => Object.keys(PARTS).filter((id) => PARTS[id].for === item);
export const partWith = (who) => Object.keys(PARTS).find((id) => PARTS[id].who === who) || null;
export const lyingIn = (town) => Object.keys(PARTS).find((id) => PARTS[id].town === town && PARTS[id].seen) || null;
export const missing = (item, s) => partsOf(item).filter((id) => !s.parts?.[id]);

// where you stand with whoever has it: is it on offer, and for what
export function partDeal(id, s) {
  const p = PARTS[id], left = p.deed ? Math.max(0, p.deed[1] - (s.deeds?.[p.deed[0]] || 0)) : 0;
  const scrap = p.scrap || (left ? p.or : 0) || 0, off = s.vouch?.[p.town] ? 0.75 : 1;
  return { own: !!s.parts?.[id], left, job: p.job || null, open: p.job ? false : p.trust ? !!s.vouch?.[p.town] : !left, cost: Math.round(scrap * off), full: scrap, fuel: p.fuel || 0 };
}
export function takePart(s, id) { // -> new state, or null
  const d = partDeal(id, s);
  if (d.own || (!d.open && !d.cost) || s.scrap < d.cost || s.fuel < d.fuel) return null;
  return { ...s, scrap: s.scrap - d.cost, fuel: s.fuel - d.fuel, parts: { ...s.parts, [id]: 1 } };
}
// jobs worth posting in this town: the pay is a part somebody has asked you for
export const partJobs = (town, s, known) => Object.keys(PARTS).filter((id) => PARTS[id].town === town && PARTS[id].job && !s.parts?.[id] && known(PARTS[id].for));
