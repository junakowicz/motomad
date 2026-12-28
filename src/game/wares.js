// Everything the settlements build or sell for the bike, and how far along you
// are with each. The map, the machine page and the garage all read this.
import { BIKES, offers } from './bikes.js';
import { BIKE_GUNS, bikeGunPrice, LOST, lostGunPrice, loadArsenal } from './weapons.js';
import { loadCareer } from './career.js';
import { bikePrice } from './gear.js';
import { PARTS, partsOf } from './parts.js';
import { TOWNSFOLK } from './townTalk.js';
import { heldBy } from './barter.js';

// a seller has the key `ride`, `gun` or `arm` in townTalk.js
const seller = (town, kind, id) => Object.values(TOWNSFOLK[town] || {}).find((p) => (kind === 'bike' ? offers(p, town).some(([b]) => b.id === id) : p[kind]));
export const folk = (id) => { for (const t of Object.values(TOWNSFOLK)) for (const p of Object.values(t)) if (p.id === id) return p; return null; };

// known: you have met whoever sells it, so you know the price and the parts
// kind: bike, gun (bolted to the bike), arm (in the hand)
// sold: a machine you had, and sold -> { who, town } it stands with now, or null
export function wares(s, bikes = loadCareer().bikes, mounts = loadArsenal().mounts, owned = loadArsenal().owned) {
  const row = (kind, id, name, town, own, price) => {
    const who = seller(town, kind, id), parts = partsOf(id).map((p) => ({ id: p, got: !!s.parts?.[p] }));
    return { kind, id, name, town, who, own, price, parts, left: parts.filter((p) => !p.got).length, known: !!s.met?.[who.id], sold: kind === 'bike' && !own ? heldBy(s, `bike:${id}`) : null };
  };
  return [
    ...BIKES.filter((b) => b.town).map((b) => row('bike', b.id, b.name, b.town, bikes.includes(b.id), bikePrice(b, s))),
    ...Object.entries(BIKE_GUNS).map(([id, g]) => row('gun', id, g.name, g.town, !!mounts[id], bikeGunPrice(id, 0, s))),
    ...Object.entries(LOST).map(([id, g]) => row('arm', id, g.name, g.town, !!owned[id], lostGunPrice(id, 0, s))),
  ];
}
// the parts somebody has asked you for, that you do not have yet
export const wanted = (list) => list.filter((w) => w.known && !w.own && !w.sold).flatMap((w) => w.parts.filter((p) => !p.got).map((p) => ({ ...p, ...PARTS[p.id], item: w })));
