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
  if (key === 'engine') { const [p, q] = [was, is].map((x) => measured('go', flatOut, x)); return `Top speed ${to(Math.round(p.top), Math.round(q.top))} km/h on flat asphalt. 0 to 100 in ${to(p.to100.toFixed(2), q.to100.toFixed(2))} s.`; }
  if (key === 'brakes') { const [p, q] = [was, is].map((x) => measured('stop', stopping, x).toFixed(1)); return `Stops from 100 km/h in ${to(p, q)} m.`; }
  const g = UPGRADES.tires.gives, n = top ? [0, up.tires] : [up.tires, up.tires + 1], [a, c] = [g.grip, g.leanSpeed].map((x) => to(per(x * n[0]), per(x * n[1]))); return n[0] ? `Grip ${a}% better than new. Leans into corners ${c}% quicker.` : `Grip ${per(g.grip * n[1])}% better than new. Leans into corners ${per(g.leanSpeed * n[1])}% quicker.`;
}

// ---- how it goes when you talk to them (scene() in HubScreen.jsx) ---------------------------
const ASK = 'Can you make my bike better?';
const SAYS = { // their own words, when you have asked
  wrench: 'I can improve the engine, the tyres and the brakes, one level at a time. The first level is cheap, and every one after it costs more.',
  bosun: 'It’s metal, so I can cut it and weld it. Do you want the engine, the tyres or the brakes done?',
  burr: 'If it turns, I can make it turn better. Mind the bench, because the blade is still running.',
  barnacle: 'To me a bike is a small boat with two wheels. I can make it faster, give it more grip and help it stop sooner.',
  patch: 'I keep ninety fans running with worse tools than these. Bring the bike in.',
  crank: 'Bring it here, and the winch will lift it. I do one thing at a time, and I do it properly. It costs tape.',
  bilge: 'It smells better than a boat engine. Shall I do the engine, the tyres or the brakes?',
  rotor: 'I’ve got parts here from the engines of an airliner, and some of them will fit your bike.',
  solder: 'I work on motors, tyres and brakes. Every customer gets a receipt, and the bike runs when it leaves.',
  tappet: 'WHAT? Oh, the bike! YES! I can do the engine, the tyres and the brakes!',
  lek: 'I build boats with a big engine and no brakes. On your bike I’ll do the brakes too.',
  ballast: 'I’ve opened a lot of containers, and some of them had parts for bikes in them. What shall I improve?',
  stipe: 'I grow houses, but bike parts have to be bolted on, here like everywhere else. What do you need?',
  glare: 'I polish parts until they run better, and that’s often enough. What shall I start with?',
  jo: 'On the launch pad we checked everything three times, and I still do that. Engine, tyres or brakes?',
  warranty: 'Good, a bike is something I can improve. Please don’t tell anybody that it was working when you came.',
  sprue: 'I cast the part while you wait, and it’s only soft for an hour. Shall it be engine, tyres or brakes?',
  suture: 'I’ll be gentle with it. My bikes are alive, so I treat yours as if it were too. What does it need?',
  hotfix: 'I have three open tickets for repairs: one for engines, one for tyres and one for brakes. Which one is yours?',
};
const DONE = { engine: 'Start it up and listen. It’s faster now, and it pulls harder.', tires: 'The tyres hold better now, and the bike leans into corners more quickly.', brakes: 'Try the brakes here first. You need less road to stop now.' };

export const workAsk = () => ({ label: ASK, to: 'work' });
// talk: { on: the machine on the stand, fixed: what they have just done to it }
export function workScene(c, talk, s, { leave, back, bikeId, career = loadCareer() }) {
  const id = career.bikes.includes(talk.on) ? talk.on : getBike(bikeId).id, up = upgradesOn(id, career), rows = ON_BIKE.map((key) => { const { lvl, max, cost } = workOn(key, id, career), dear = cost !== null && !(s.scrap >= cost); return { label: UPGRADES[key].name, tune: { key, bike: id }, work: { key, lvl, max, cost, dear, does: workDoes(key, id, up) }, locked: cost === null || dear }; }), all = rows.every((r) => r.work.cost === null);
  return { text: talk.fixed ? DONE[talk.fixed] : all ? 'I can’t make this bike any better. Everything on it is at the highest level.' : SAYS[c.id], stand: { id, up, all: ownedBikes(career).map((b) => b.id) }, options: [...rows, back, leave] };
}
