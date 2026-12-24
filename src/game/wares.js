// Everything the settlements build or sell for the bike, and how far along you
// are with each. The map, the machine page and the garage all read this.
import { BIKES } from './bikes.js';
import { BIKE_GUNS, bikeGunPrice, loadArsenal } from './weapons.js';
import { loadCareer } from './career.js';
import { bikePrice } from './gear.js';
import { PARTS, partsOf } from './parts.js';
import { TOWNSFOLK } from './townTalk.js';

const seller = (town, what) => Object.values(TOWNSFOLK[town]).find((p) => p[what]);
export const folk = (id) => { for (const t of Object.values(TOWNSFOLK)) for (const p of Object.values(t)) if (p.id === id) return p; return null; };

// known: you have met whoever sells it, so you know the price and the parts
export function wares(s, bikes = loadCareer().bikes, mounts = loadArsenal().mounts) {
  const row = (kind, id, name, town, own, price) => {
    const who = seller(town, kind === 'bike' ? 'ride' : 'gun'), parts = partsOf(id).map((p) => ({ id: p, got: !!s.parts?.[p] }));
    return { kind, id, name, town, who, own, price, parts, left: parts.filter((p) => !p.got).length, known: !!s.met?.[who.id] };
  };
  return [
    ...BIKES.filter((b) => b.town).map((b) => row('bike', b.id, b.name, b.town, bikes.includes(b.id), bikePrice(b, s))),
    ...Object.entries(BIKE_GUNS).map(([id, g]) => row('gun', id, g.name, g.town, !!mounts[id], bikeGunPrice(id, 0, s))),
  ];
}
// the parts somebody has asked you for, that you do not have yet
export const wanted = (list) => list.filter((w) => w.known && !w.own).flatMap((w) => w.parts.filter((p) => !p.got).map((p) => ({ ...p, ...PARTS[p.id], item: w })));
