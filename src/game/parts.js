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
//   seen    nobody has it: it is lying about, and this is what you find
// Everybody who does not sell a bike or a gun holds exactly one part.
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
};

export const partsOf = (item) => Object.keys(PARTS).filter((id) => PARTS[id].for === item);
export const partWith = (who) => Object.keys(PARTS).find((id) => PARTS[id].who === who) || null;
export const lyingIn = (town) => Object.keys(PARTS).find((id) => PARTS[id].town === town && PARTS[id].seen) || null;
export const missing = (item, s) => partsOf(item).filter((id) => !s.parts?.[id]);

// where you stand with whoever has it: is it on offer, and for what
export function partDeal(id, s) {
  const p = PARTS[id], left = p.deed ? Math.max(0, p.deed[1] - (s.deeds?.[p.deed[0]] || 0)) : 0;
  const scrap = p.scrap || (left ? p.or : 0) || 0, off = s.vouch?.[p.town] ? 0.75 : 1;
  return { own: !!s.parts?.[id], left, open: p.trust ? !!s.vouch?.[p.town] : !left, cost: Math.round(scrap * off), full: scrap, fuel: p.fuel || 0 };
}
export function takePart(s, id) { // -> new state, or null
  const d = partDeal(id, s);
  if (d.own || (!d.open && !d.cost) || s.scrap < d.cost || s.fuel < d.fuel) return null;
  return { ...s, scrap: s.scrap - d.cost, fuel: s.fuel - d.fuel, parts: { ...s.parts, [id]: 1 } };
}
