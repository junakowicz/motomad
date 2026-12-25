import * as THREE from 'three';
import { maskMotion } from './materials.js';
import { Mold, fin, loft, tube, turn, rbox, rod } from './mold.js';

// ---------------------------------------------------------------------------
// Town gear: twenty-two one-off parts, two per settlement, sold or awarded only
// by the people who make them. `mods` multiply (or, for plate / life, add)
// inside Game on Wasteland legs, next to the perks. `deed` parts must be
// earned on the road before their owner will part with them. Every part is
// also a lump of metal hung off the tail of the bike: fitTownGear().
// ---------------------------------------------------------------------------
export const GEAR = {
  tolltank: { town: 'ember', name: 'TOLL-RUNNER TANK', price: 280, tank: 14, does: 'Fuel tank holds 14 more', glyph: 'M14 58V20l10-10h26v48zM24 10v12h14M22 30l20 20M42 30 22 50' },
  guildpapers: { town: 'ember', name: 'GUILD PAPERS', price: 240, deed: ['contracts', 2], does: 'Contracts pay 25% more scrap', glyph: 'M14 6h28l10 10v42H14zM42 6v10h10M22 26h22M22 35h22M22 44h10M48 46a7 7 0 1 1-14 0 7 7 0 1 1 14 0' },
  saltplate: { town: 'brine', name: 'SALT-CURED PLATE', price: 360, mods: { plate: 40 }, does: '40 more armour', glyph: 'M10 12h44v18L32 58 10 30zM32 12v46M10 30h44' },
  brinecooler: { town: 'brine', name: 'BRINE COOLER', price: 300, deed: ['hits', 25], mods: { recharge: 1.25 }, does: 'Guns recharge 25% faster', glyph: 'M10 12h44v40H10zM19 12v40M28 12v40M37 12v40M46 12v40M10 6h12M42 58h12' },
  sawsprocket: { town: 'pinehollow', name: 'CHAINSAW SPROCKET', price: 380, mods: { accel: 1.07 }, does: '7% harder acceleration', glyph: 'M32 6l5 8 9-3 1 10 10 2-4 9 7 7-9 5 2 9-10 0-4 8-8-5-8 5-4-8-10 0 2-9-9-5 7-7-4-9 10-2 1-10 9 3zM40 32a8 8 0 1 1-16 0 8 8 0 1 1 16 0' },
  birdcaller: { town: 'pinehollow', name: 'BIRD CALLER', price: 260, deed: ['gunships', 2], mods: { skyfire: 0.72 }, does: 'Rockets come at you 28% less often', glyph: 'M6 26v12h10l26 14V12L16 26zM50 22c5 6 5 14 0 20M56 14c9 11 9 25 0 36' },
  winchbrakes: { town: 'highcliff', name: 'WINCH BRAKES', price: 300, mods: { brake: 1.2 }, does: 'Brakes bite 20% harder', glyph: 'M56 32a24 24 0 1 1-48 0 24 24 0 1 1 48 0M40 32a8 8 0 1 1-16 0 8 8 0 1 1 16 0M32 8v10M32 46v10M8 32h10M46 32h10' },
  coldear: { town: 'highcliff', name: 'COLD EAR', price: 280, deed: ['launchers', 4], mods: { focus: 1.25 }, does: '25% more bullet time', glyph: 'M10 12c0 24 18 42 42 42zM31 33 50 14M54 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0M22 50l-6 10h16' },
  stormtyres: { town: 'gullport', name: 'STORM TREAD', price: 340, mods: { rain: 1 / 0.84 }, does: 'Rain no longer costs you grip', glyph: 'M32 4C22 20 14 28 14 40a18 18 0 0 0 36 0C50 28 42 20 32 4zM22 40l20-8M22 48l20-8' },
  siphon: { town: 'gullport', name: 'SMUGGLER’S SIPHON', price: 220, deed: ['legs', 4], siphon: 5, does: 'Steal 5 fuel at the end of every ride', glyph: 'M10 58V34h18v24zM19 34V16c0-14 26-14 26 0v24M45 46c-4 5-5 7-5 9a5 5 0 0 0 10 0c0-2-1-4-5-9' },
  turbine: { town: 'verde', name: 'TURBINE INTAKE', price: 440, mods: { top: 1.04 }, does: '4% more top speed', glyph: 'M58 32a26 26 0 1 1-52 0 26 26 0 1 1 52 0M32 32c0-10 6-16 12-18M32 32c10 0 16 6 18 12M32 32c0 10-6 16-12 18M32 32c-10 0-16-6-18-12' },
  feverserum: { town: 'verde', name: 'FEVER SERUM', price: 320, deed: ['top3', 3], mods: { life: 30 }, does: '30 more life', glyph: 'M8 18h48v36H8zM24 18v-8h16v8M32 26v20M22 36h20' },
  capbank: { town: 'neon', name: 'CAPACITOR BANK', price: 400, mods: { charge: 1.3 }, does: 'Guns hold 30% more charge', glyph: 'M36 4 14 36h16l-4 24 24-34H33z' },
  ghostrelay: { town: 'neon', name: 'GHOST RELAY', price: 360, deed: ['kills', 3], mods: { gunCd: 0.88 }, does: 'Every gun fires 12% faster', glyph: 'M12 56V28a20 20 0 0 1 40 0v28l-7-6-6 6-7-6-7 6-6-6zM24 28v5M40 28v5' },
  minerforks: { town: 'gorge', name: 'MINER’S FORKS', price: 340, mods: { dirt: 1.12 }, does: '12% more grip on dirt', glyph: 'M20 4v30M44 4v30M12 14h40M20 34v22M44 34v22M14 42h12M38 42h12M14 50h12M38 50h12' },
  blastcaps: { town: 'gorge', name: 'BLASTING CAPS', price: 340, deed: ['launchers', 6], mods: { breach: 1.4 }, does: '40% more damage to machines', glyph: 'M12 26h12v32H12zM26 26h12v32H26zM40 26h12v32H40zM12 38h40M32 26c0-12 12-8 14-20' },
  longtail: { town: 'kampong', name: 'LONGTAIL SWINGARM', price: 360, mods: { lean: 1.14 }, does: 'Tips into corners 14% quicker', glyph: 'M6 20 44 40M44 40l14-12M44 40l12 14M44 40l2-18M49 40a5 5 0 1 1-10 0 5 5 0 1 1 10 0M8 28l-2-16' },
  keelfairing: { town: 'lastlight', name: 'KEEL FAIRING', price: 380, mods: { top: 1.03 }, does: '3% more top speed', glyph: 'M6 20h52L46 46H26zM14 28h38M30 46v10h10V46' },
  tidetank: { town: 'lastlight', name: 'LAMP OIL CASK', price: 260, deed: ['legs', 7], tank: 10, does: 'Fuel tank holds 10 more', glyph: 'M18 8h28l6 12v24l-6 12H18l-6-12V20zM12 24h40M12 40h40M32 26v12' },
  prayerwheel: { town: 'oracle', name: 'PRAYER FLYWHEEL', price: 400, mods: { accel: 1.05 }, does: '5% harder acceleration', glyph: 'M18 14h28v34H18zM32 4v10M32 48v12M18 24h28M18 38h28M25 24v14M39 24v14' },
  blessedcore: { town: 'oracle', name: 'BLESSED CORE', price: 340, deed: ['wins', 4], mods: { focus: 1.2 }, does: '20% more bullet time', glyph: 'M16 16h32v32H16zM26 26h12v12H26zM22 16V6M32 16V6M42 16V6M22 58V48M32 58V48M42 58V48M16 22H6M16 42H6M58 22H48M58 42H48' },
  netweave: { town: 'kampong', name: 'NET WEAVE', price: 300, deed: ['wins', 2], mods: { mend: 1.6 }, does: 'Armour starts mending sooner, and mends 60% faster', glyph: 'M8 8l48 48M24 8l32 32M40 8l16 16M8 24l32 32M8 40l16 16M56 8 8 56M40 8 8 40M24 8 8 24M56 24 24 56M56 40 40 56' },
};

export const DEEDS = { contracts: 'contracts finished', hits: 'hits landed', gunships: 'gunships down', launchers: 'towers destroyed', legs: 'legs ridden', top3: 'top 3 finishes', kills: 'riders taken out', wins: 'legs won' }; // counted by applyLegResult
export const gearIn = (town) => Object.keys(GEAR).filter((id) => GEAR[id].town === town);
export const deedLeft = (id, s) => { const d = GEAR[id].deed; return d ? Math.max(0, d[1] - (s.deeds?.[d[0]] || 0)) : 0; };
export const gearPrice = (id, s) => Math.round(GEAR[id].price * (s.vouch?.[GEAR[id].town] ? 0.75 : 1));

// a machine sold in a settlement: same deal for a friend of the town
export const bikePrice = (b, s) => Math.round(b.price * (s.vouch?.[b.town] ? 0.75 : 1));

export function buyGear(s, id) { // -> new state, or null
  const g = GEAR[id], cost = gearPrice(id, s);
  if (!g || s.gear.includes(id) || deedLeft(id, s) || s.scrap < cost) return null;
  return { ...s, scrap: s.scrap - cost, gear: [...s.gear, id], fuelMax: s.fuelMax + (g.tank || 0) };
}

// the machine itself; anything Game keeps for itself reads the mods directly
export function tuneBike(b, m, { rain, dirt }) {
  return { ...b, topSpeed: b.topSpeed * (m.top ?? 1), accel: b.accel * (m.accel ?? 1), brake: b.brake * (m.brake ?? 1), leanSpeed: b.leanSpeed * (m.lean ?? 1), grip: b.grip * (rain ? m.rain ?? 1 : 1) * (dirt ? m.dirt ?? 1 : 1) };
}

// ---- on the bike -----------------------------------------------------------------
const M = {
  red: fin(0x8c2a1c, 0.6, 0.1, 0.45), green: fin(0x4a5a38, 0.65, 0.1, 0.4), iron: fin(0x5a4a40, 0.6, 0.8, 0.7), steel: fin(0x8a8d90, 0.35, 0.9, 0.25), dark: fin(0x1d1c1b, 0.7, 0.3, 0.2), rubber: fin(0x161514, 0.92), brass: fin(0xa57c36, 0.35, 0.9, 0.2), wood: fin(0x6a4a2e, 0.9), cream: fin(0xcfc4a6, 0.7, 0, 0.3),
  hazard: fin(0xd98a1c, 0.6, 0, 0.3), blue: fin(0x39c8ff, 0.3, 0, 0, 2.6), lime: fin(0x9cf04a, 0.3, 0, 0, 1.8), cloth: fin(0xa86a34, 0.95), net: fin(0x55705a, 0.95),
};
const at = (g, x, y, z) => g.translate(x, y, z);
// each part hangs in its own spot; origin at the end of the tail, +z forward
const HANG = {
  keelfairing(K) { K.add(loft([[-0.2, 0, -0.02, 0.004, 0.02, 0.9], [-0.05, 0, 0, 0.016, 0.07, 0.85], [0.14, 0, 0.01, 0.024, 0.085, 0.85], [0.26, 0, 0.02, 0.006, 0.03, 0.9]], { axis: 'z', seg: 14, sub: 3 }).translate(0, -0.19, 0.02), M.wood); K.add(rbox(0.012, 0.012, 0.4, 0.003, 0, -0.275, 0.04), M.brass); },
  tidetank(K) { K.add(turn([[0.001, 0.1], [0.05, 0.098], [0.062, 0.06], [0.066, 0], [0.062, -0.06], [0.05, -0.098], [0.001, -0.1]], 20, 'x').translate(-0.02, 0.16, 0.3), M.brass); for (const x of [-0.07, 0.03]) K.add(turn([[0.066, -0.008], [0.071, -0.006], [0.071, 0.006], [0.066, 0.008]], 20, 'x').translate(x, 0.16, 0.3), M.iron); },
  prayerwheel(K) { K.add(turn([[0.001, 0.075], [0.044, 0.072], [0.05, 0.06], [0.044, 0.05], [0.044, -0.05], [0.05, -0.06], [0.044, -0.072], [0.001, -0.075]], 22, 'y').translate(0.25, 0.1, 0.32), M.brass); K.add(rod([0.25, 0, 0.32], [0.25, 0.22, 0.32], 0.007), M.steel); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; K.add(rbox(0.008, 0.05, 0.008, 0.002, 0.25 + Math.cos(a) * 0.045, 0.1, 0.32 + Math.sin(a) * 0.045), M.red); } },
  blessedcore(K) { K.add(rbox(0.08, 0.08, 0.03, 0.006, -0.25, 0.12, 0.34), M.dark); K.add(rbox(0.04, 0.04, 0.006, 0.002, -0.25, 0.12, 0.322), M.blue); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) K.add(rbox(0.014, 0.004, 0.004, 0.001, -0.25 + s * 0.046, 0.092 + i * 0.014, 0.34), M.brass); K.add(rod([-0.25, 0.08, 0.34], [-0.2, 0.0, 0.18], 0.006), M.iron); },
  tolltank(K) { K.add(rbox(0.13, 0.27, 0.21, 0.022, 0.215, -0.1, 0.16), M.red); for (const r of [0.75, -0.75]) K.add(rbox(0.006, 0.22, 0.018, 0.003, 0.283, -0.1, 0.16, r), M.iron); K.add(tube([[0.215, 0.03, 0.22], [0.215, 0.075, 0.2], [0.215, 0.075, 0.13], [0.215, 0.03, 0.11]], 0.012, 10, 8), M.iron); K.add(rbox(0.142, 0.022, 0.222, 0.004, 0.215, -0.04, 0.16), M.rubber); },
  siphon(K) { for (let i = 0; i < 3; i++) K.add(at(new THREE.TorusGeometry(0.085 - i * 0.006, 0.012, 8, 22).rotateY(Math.PI / 2), 0.3 + i * 0.014, -0.13, 0.16), M.rubber); K.add(rod([0.31, -0.2, 0.2], [0.31, -0.3, 0.24], 0.009), M.brass); },
  brinecooler(K) { K.add(rbox(0.05, 0.24, 0.2, 0.008, -0.2, -0.1, 0.17), M.dark); for (let i = 0; i < 8; i++) K.add(rbox(0.1, 0.008, 0.2, 0.002, -0.215, -0.2 + i * 0.028, 0.17), M.steel); K.add(tube([[-0.2, 0.03, 0.12], [-0.19, 0.08, 0.2], [-0.13, 0.03, 0.34]], 0.013, 12, 8), M.brass); },
  capbank(K) { for (let i = 0; i < 3; i++) { K.add(at(turn([[0.001, 0.1], [0.024, 0.098], [0.026, 0.09], [0.026, -0.09], [0.001, -0.1]], 14, 'y'), -0.29, -0.09, 0.1 + i * 0.062), M.dark); K.add(at(turn([[0.027, 0.03], [0.029, 0.026], [0.029, 0.0], [0.027, -0.004]], 14, 'y'), -0.29, -0.06, 0.1 + i * 0.062), M.blue); } },
  saltplate(K) { for (const s of [1, -1]) { K.add(rbox(0.012, 0.15, 0.24, 0.004, s * 0.155, -0.02, 0.4, 0, s * 0.08, s * 0.16), M.steel); for (const y of [-0.05, 0.05]) for (const z of [-0.09, 0.09]) K.add(at(new THREE.SphereGeometry(0.009, 8, 6), s * 0.163, -0.02 + y, 0.4 + z), M.iron); } },
  sawsprocket(K) { const n = 18, p = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.283, r = i % 2 ? 0.092 : 0.114; p.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); } const sh = new THREE.Shape(p); sh.holes.push(new THREE.Path().absarc(0, 0, 0.024, 0, 6.283, true)); K.add(at(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }).rotateY(Math.PI / 2), 0.17, -0.27, 0.3), M.steel); K.add(at(turn([[0.001, 0.016], [0.03, 0.014], [0.03, -0.01]], 12, 'x'), 0.182, -0.27, 0.3), M.brass); },
  winchbrakes(K) { K.add(turn([[0.001, -0.1], [0.058, -0.1], [0.058, -0.088], [0.034, -0.084], [0.04, 0], [0.034, 0.084], [0.058, 0.088], [0.058, 0.1], [0.001, 0.1]], 18, 'x').translate(0, -0.13, -0.02), M.iron); for (let i = 0; i < 8; i++) K.add(at(new THREE.TorusGeometry(0.042, 0.009, 6, 16).rotateY(Math.PI / 2), -0.066 + i * 0.019, -0.13, -0.02), M.steel); K.add(tube([[0.03, -0.17, -0.02], [0.03, -0.24, -0.03], [0.045, -0.26, -0.05], [0.02, -0.27, -0.06]], 0.008, 10, 6), M.iron); },
  longtail(K) { K.add(rod([0, -0.02, 0.02], [0, 0.0, -0.13], 0.012), M.brass); for (let i = 0; i < 3; i++) { const g = loft([[0.01, 0, 0, 0.012, 0.007, 0.9], [0.05, 0, 0, 0.032, 0.005, 0.9], [0.1, 0, 0, 0.02, 0.003, 0.9]], { axis: 'y', seg: 10, sub: 2 }); K.add(at(g.rotateY(0.5).rotateZ(i * 2.094), 0, 0.0, -0.13), M.brass); } },
  coldear(K) { K.add(turn([[0.001, 0], [0.04, 0.008], [0.08, 0.032], [0.098, 0.055], [0.1, 0.05], [0.08, 0.026], [0.001, -0.006]], 22, 'z').rotateX(-0.5).rotateY(Math.PI).translate(-0.1, 0.2, 0.05), M.cream); K.add(rod([-0.1, 0.05, 0.08], [-0.1, 0.2, 0.05], 0.009), M.steel); K.add(rod([-0.1, 0.2, 0.05], [-0.1, 0.235, -0.03], 0.005), M.steel); K.add(at(new THREE.SphereGeometry(0.012, 8, 6), -0.1, 0.235, -0.03), M.lime); },
  birdcaller(K) { K.add(turn([[0.012, 0.12], [0.016, 0.05], [0.034, 0], [0.062, -0.045], [0.066, -0.043], [0.04, 0.004], [0.001, 0.1]], 20, 'z').rotateX(-0.25).translate(0.1, 0.15, 0.03), M.hazard); K.add(rod([0.1, 0.04, 0.07], [0.1, 0.14, 0.06], 0.009), M.iron); },
  guildpapers(K) { K.add(rod([0.05, 0.0, 0.12], [0.065, 0.62, 0.02], 0.006), M.steel); const g = new THREE.PlaneGeometry(0.24, 0.15, 10, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 0.12) / 0.24; p.setXYZ(i, Math.sin(u * 7) * 0.02 * u, p.getY(i) * (1 - u * 0.45), -u * 0.24); } g.computeVertexNormals(); K.add(at(g, 0.064, 0.53, 0.03), M.cloth); K.add(rbox(0.012, 0.1, 0.014, 0.002, 0.066, 0.53, -0.04), M.dark); },
  feverserum(K) { K.add(rbox(0.14, 0.08, 0.11, 0.014, 0, 0.06, 0.17), M.cream); K.add(rbox(0.07, 0.006, 0.02, 0.001, 0, 0.102, 0.17), M.red); K.add(rbox(0.02, 0.006, 0.07, 0.001, 0, 0.102, 0.17), M.red); K.add(rbox(0.06, 0.018, 0.004, 0.001, 0, 0.06, 0.113), M.red); },
  netweave(K) { K.add(loft([[-0.15, 0, 0, 0.03, 0.03, 0.9], [-0.1, 0, 0, 0.05, 0.045, 0.85], [0.1, 0, 0, 0.05, 0.045, 0.85], [0.15, 0, 0, 0.03, 0.03, 0.9]], { axis: 'y', seg: 14, sub: 3 }).rotateZ(Math.PI / 2).translate(0, 0.045, 0.29), M.net); for (const x of [-0.12, -0.04, 0.05, 0.12]) K.add(at(new THREE.SphereGeometry(0.024, 10, 8), x, 0.095, 0.28), x > 0 ? M.hazard : M.cream); },
  stormtyres(K) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; K.add(at(new THREE.TorusGeometry(0.022, 0.007, 6, 10).rotateY(i % 2 ? 0.4 : 1.57), -0.19, -0.29 + Math.sin(a) * 0.075, 0.32 + Math.cos(a) * 0.075), M.steel); } K.add(rod([-0.15, -0.21, 0.32], [-0.2, -0.21, 0.32], 0.01), M.iron); },
  turbine(K) { K.add(turn([[0.066, -0.05], [0.074, -0.04], [0.078, 0.04], [0.07, 0.052], [0.062, 0.04], [0.06, -0.04]], 24, 'z').translate(-0.2, 0.0, 0.46), M.steel); for (let i = 0; i < 9; i++) K.add(at(rbox(0.018, 0.058, 0.004, 0.001, 0, 0.032, 0, 0, 0.6).rotateZ(i / 9 * 6.283), -0.2, 0, 0.48), M.iron); K.add(turn([[0.001, 0.05], [0.014, 0.03], [0.018, -0.02]], 12, 'z').translate(-0.2, 0, 0.47), M.red); },
  ghostrelay(K) { K.add(rbox(0.05, 0.05, 0.12, 0.008, -0.11, 0.075, 0.2), M.dark); for (let i = 0; i < 3; i++) K.add(rbox(0.012, 0.012, 0.012, 0.002, -0.11, 0.105, 0.165 + i * 0.035), M.lime); K.add(tube([[-0.11, 0.08, 0.26], [-0.13, 0.12, 0.33], [-0.12, 0.05, 0.42]], 0.006, 10, 6), M.red); },
  minerforks(K) { K.add(rod([0.19, -0.02, 0.5], [0.2, 0.03, 0.06], 0.013), M.wood); K.add(loft([[-0.12, 0, -0.03, 0.006, 0.006, 0.9], [-0.05, 0, 0, 0.012, 0.012, 0.8], [0.05, 0, 0, 0.012, 0.012, 0.8], [0.12, 0, -0.03, 0.006, 0.006, 0.9]], { axis: 'y', seg: 10, sub: 3 }).translate(0.2, 0.035, 0.06), M.steel); },
  blastcaps(K) { for (let i = 0; i < 3; i++) K.add(turn([[0.001, 0.09], [0.017, 0.088], [0.017, -0.088], [0.001, -0.09]], 12, 'z').translate(0.09 + (i === 2 ? 0.018 : i * 0.036), 0.06 + (i === 2 ? 0.031 : 0), 0.2), M.red); K.add(rbox(0.082, 0.07, 0.016, 0.006, 0.108, 0.073, 0.2), M.dark); K.add(tube([[0.108, 0.09, 0.11], [0.12, 0.12, 0.07], [0.09, 0.13, 0.04]], 0.004, 8, 5), M.cream); },
};

export function fitTownGear(pm, ids = []) {
  const old = pm.chassis.userData.townGear; if (old) { pm.chassis.remove(old); old.geometry.dispose(); pm.chassis.userData.townGear = null; }
  const list = ids.filter((id) => HANG[id]); if (!list.length) return;
  const K = new Mold({ worn: true }); for (const id of list) HANG[id](K);
  K.add(rod([-0.2, -0.0, 0.18], [0.2, -0.0, 0.18], 0.011), M.iron); K.add(rod([-0.2, -0.0, 0.08], [0.2, -0.0, 0.08], 0.011), M.iron); // the rack it all hangs from
  if (pm.rack) for (const s of [1, -1]) { const [x, y, z] = pm.rack[2], b = [s * x, y - pm.rack[0], z - pm.rack[1]]; for (const f of [0.18, 0.08]) K.add(rod([s * 0.11, 0, f], b, 0.009), M.iron); } // legs down to the frame
  const m = K.mesh(pm.mat); const wide = pm.style === 'akira' || pm.wide; m.position.set(0, pm.rack ? pm.rack[0] : pm.tailOffset.y + (wide ? 0.27 : 0), pm.rack ? pm.rack[1] : pm.tailOffset.z + 0.02); if (wide) m.scale.x = 1.25; pm.chassis.userData.townGear = m; pm.chassis.add(m); maskMotion(pm.group);
}
