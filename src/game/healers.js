// ---------------------------------------------------------------------------
// One in every town who patches you up: all of it, at once, while you wait.
// The price follows what is missing, and you see it before you say yes. Where
// your flag is up they want nothing; where somebody else's banner hangs it costs
// more, like the fuel. Who they are and what they say: healTalk.js. What life
// is and how it lasts: life.js, and every bit they give back goes through there.
// ---------------------------------------------------------------------------
import { HEALERS } from './healTalk.js';
import { crewHurt, give, lifeOf, patchCrew } from './life.js';
import { BAG, askFor, bagCount, shelf, strike } from './barter.js';
import { POWERS, heldBy } from './powers.js'; // these two only used inside functions
import { SETTLEMENTS } from './rpg.js';

const WHOLE = 60;                // scrap for all of it, from nothing to full
const FRIEND = 0.75, HELD = 1.4; // of that: for a friend of the town, and under somebody else's banner

export const healerOf = (town) => HEALERS[town] || null;
export const freeHere = (s, town = s.location) => !!s.flags?.[town];
export const freeTowns = (s) => Object.keys(SETTLEMENTS).filter((t) => freeHere(s, t));
export function healPrice(s, town = s.location) {
  const gone = 1 - lifeOf(s).at; if (gone <= 0 || freeHere(s, town)) return 0;
  return Math.max(1, Math.round(gone * WHOLE * (s.vouch?.[town] ? FRIEND : 1) * (heldBy(s, town) ? HELD : 1)));
}
// Whoever rides with you is patched up in the same go, and costs nothing extra
export const ails = (s) => lifeOf(s).at < 1 || crewHurt(s);
export function heal(s, town = s.location) { // -> new state, or null
  const cost = healPrice(s, town); return !ails(s) || !(s.scrap >= cost) ? null : { ...patchCrew(give(s, 1)), scrap: s.scrap - cost };
}

// one of their three things, over the counter: the same shelf and the same price as under BARTER, in one press.
// ctx: what you own besides (barter.js) -> { n, cost, why } and the new state, or null
export const onShelf = (s, id, town = s.location) => { const n = shelf(s, town, healerOf(town).id).goods[id] || 0, cost = askFor(id, town, s); return { n, cost, why: !n ? 'Sold out until your next ride.' : !(s.scrap >= cost) ? `You have ${s.scrap} scrap.` : bagCount(s) >= BAG ? 'Your bag is full.' : null }; };
export function buyOne(s, id, ctx, town = s.location) { const q = onShelf(s, id, town), r = q.why ? null : strike(s, town, healerOf(town).id, { scrap: q.cost }, { [`good:${id}`]: 1 }, ctx); return r?.ok ? r.rpg : null; }

// what they say next (scene() in HubScreen.jsx). heals: put the bar and the price under it
const said = (id) => POWERS[id].name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
export function healScene(town, c, talk, s, { leave }) {
  const { at, asked, line } = talk, full = !ails(s), mine = lifeOf(s).at < 1, cost = healPrice(s, town), by = heldBy(s, town), short = s.scrap < cost;
  if (at === 'healed') return { text: c.done, heals: true, options: [{ label: 'Thank you.', end: true }] };
  const more = asked.length ? '' : full ? c.fine : freeHere(s, town) ? c.ours : by ? `${said(by)} take a part of what I earn, so I have to ask for more.` : '';
  const options = c.ask.filter((_, i) => !asked.includes(i)).map(([label, say]) => ({ label, say, spend: c.ask.findIndex((q) => q[0] === label) }));
  if (!full) options.unshift({ label: !mine ? 'Patch up my crew.' : !cost ? 'Patch me up.' : short ? `Patch me up. ${cost} scrap, and you have ${s.scrap}.` : `Patch me up. ${cost} scrap.`, heal: true, locked: short });
  return { text: more ? `${line} ${more}` : line, heals: mine, options: [...options, leave] };
}
