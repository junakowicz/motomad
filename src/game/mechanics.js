// ---------------------------------------------------------------------------
// Whoever has the workshop in a town works on your bike: engine, tyres, brakes, a
// level at a time, for scrap. The same work for the same price in all of them, for
// friends too: the price is in career.js (UPGRADES), and so is what a level does.
// It is bolted to that one machine and stays on it. You bring the one you came on,
// and they will do any other you own as well.
//
// What the next level would do is measured, not made up (measure.js): the bike
// that comes out of it is taken down a road nobody can see.
// ---------------------------------------------------------------------------
import { UPGRADES, ON_BIKE, applyUpgrades, loadCareer, ownedBikes, upgradesOn, workOn } from './career.js';
import { getBike } from './bikes.js';
import { flatOut, stopping } from './measure.js';
import { TOWNSFOLK } from './townTalk.js'; // only used inside functions

export const mechanicOf = (town) => TOWNSFOLK[town]?.maker || null;

const seen = new Map(), measured = (kind, fn, b) => { const k = [kind, b.id, b.topSpeed, b.accel, b.brake, b.grip].join(); if (!seen.has(k)) seen.set(k, fn(b)); return seen.get(k); };
const per = (x) => +(100 * x).toFixed(1), to = (a, b) => (a === b ? `${b}` : `${a} → ${b}`);
// what one more level changes, as a sentence; at the top, what all of it has done
export function workDoes(key, bikeId, up) {
  const b = getBike(bikeId), top = up[key] >= UPGRADES[key].costs.length, was = applyUpgrades(b, top ? { ...up, [key]: 0 } : up), is = applyUpgrades(b, top ? up : { ...up, [key]: up[key] + 1 });
  if (key === 'engine') { const [p, q] = [was, is].map((x) => measured('go', flatOut, x)); return `Top speed ${to(Math.round(p.top), Math.round(q.top))} km/h. 0 to 100 in ${to(p.to100.toFixed(2), q.to100.toFixed(2))} s.`; }
  if (key === 'brakes') { const [p, q] = [was, is].map((x) => measured('stop', stopping, x).toFixed(1)); return `From 100 km/h to a stop in ${to(p, q)} m.`; }
  const g = UPGRADES.tires.gives, n = top ? [0, up.tires] : [up.tires, up.tires + 1], [a, c] = [g.grip, g.leanSpeed].map((x) => to(per(x * n[0]), per(x * n[1]))); return n[0] ? `Grip ${a}% better than new. Leans over ${c}% quicker.` : `Grip ${per(g.grip * n[1])}% better than new. Leans over ${per(g.leanSpeed * n[1])}% quicker.`;
}

// ---- how it goes when you talk to them (scene() in HubScreen.jsx) ---------------------------
const ASK = 'Can you do something to my bike?';
const SAYS = { // their own words, when you have asked
  wrench: 'Engine, tyres, brakes. The first job on each is cheap. After that it gets harder, for me and for you.',
  bosun: 'It’s metal, so I can cut it and I can weld it. Which end do we start at?',
  burr: 'If it turns, I can make it turn better. Mind the bench, that blade’s still on.',
  barnacle: 'A bike’s a small boat with two wheels. I can make it go, I can make it hold, and I can make it stop.',
  patch: 'I keep forty fans running with less than this. Wheel it in.',
  crank: 'Bring it here, the winch does the lifting. I’ll do one thing at a time, and I’ll do it properly.',
  bilge: 'It smells better than a boat engine, I’ll say that. What’s it to be?',
  rotor: 'I’ve got parts here from an engine that lifted four hundred people. Something will fit.',
  solder: 'Motor, tyres, brakes. Every customer gets a receipt, and it runs when it leaves.',
  tappet: 'WHAT? Oh, the bike! YES! I can do the engine, the tyres and the brakes!',
  lek: 'Big engine, long shaft, no brakes! For you I’ll do the brakes too.',
  ballast: 'I’ve opened so many boxes by now. There’s always something in one of them that fits a bike.',
  stipe: 'I don’t grow this part, I bolt it on like everybody else. What do you need?',
  glare: 'I polish things until they work. It’s surprising how often that’s enough.',
  jo: 'On the pad you check everything three times. I still do. Engine, tyres or brakes?',
  warranty: 'Finally, something that can be improved. Please don’t tell anybody it was working.',
  sprue: 'I pour the part while you wait, and it’s only hot for an hour. Engine, tyres or brakes?',
  suture: 'I’ll be gentle with it. It may not be alive, but you never know. Where does it hurt?',
  hotfix: 'I’ve got a ticket for engines, a ticket for tyres and a ticket for brakes. All of them are open.',
};
const DONE = { engine: 'Start it up and listen. It’ll go further up than it did.', tires: 'Warm them up before you trust them. Then you can lean on them.', brakes: 'Try them here first. They bite sooner now.' };

export const workAsk = () => ({ label: ASK, to: 'work' });
// talk: { on: the machine on the stand, fixed: what they have just done to it }
export function workScene(c, talk, s, { leave, back, bikeId, career = loadCareer() }) {
  const id = career.bikes.includes(talk.on) ? talk.on : getBike(bikeId).id, up = upgradesOn(id, career), rows = ON_BIKE.map((key) => { const { lvl, max, cost } = workOn(key, id, career), dear = cost !== null && !(s.scrap >= cost); return { label: UPGRADES[key].name, tune: { key, bike: id }, work: { key, lvl, max, cost, dear, does: workDoes(key, id, up) }, locked: cost === null || dear }; }), all = rows.every((r) => r.work.cost === null);
  return { text: talk.fixed ? DONE[talk.fixed] : all ? 'There’s nothing left on this one that I could make any better.' : SAYS[c.id], stand: { id, up, all: ownedBikes(career).map((b) => b.id) }, options: [...rows, back, leave] };
}
