import { crewOf } from './faction.js'; // all of these only used inside functions
import { opOf, onFeet } from './ops.js';
import { askFor, nextDelivery, shelf } from './barter.js';
import { heldBy } from './powers.js';
import { healerOf, FRIEND, HELD, freeHere } from './healers.js';
import { OPENS, WAKES } from './surgeryTalk.js';
import { rivets } from './money.js';

// ---------------------------------------------------------------------------
// Putting somebody back together. Any healer in any town, one rider at a time, and
// every time it takes one biopolymer mortar: yours if there is one in your bag,
// or else theirs, on the bill. The work is paid like the rest they do: a friend's
// price, more under somebody else's banner, nothing where your flag is up. The
// mortar costs the same everywhere, because it costs them the same.
// Who needs one, and why: ops.js. This is one more of the services in healers.js.
//
// What it comes to is worked out from how often it happens (.ops-run.mjs, RATE=1).
// ---------------------------------------------------------------------------
export const WORK = 40; // scrap for the work alone
export const MORTAR = 'mortar'; // its name in goods.js

export const workPrice = (s, town = s.location) => (freeHere(s, town) ? 0 : Math.round(WORK * (s.vouch?.[town] ? FRIEND : 1) * (heldBy(s, town) ? HELD : 1)));
const name = (m) => m.name.toLowerCase().replace(/(^|[ -])([a-z])/g, (q, a, b) => a + b.toUpperCase());
export const waitingFor = (s) => crewOf(s).filter(opOf).map((m) => ({ id: m.id, name: name(m), kind: opOf(m) })); // everybody of yours who needs one
// what it would cost here and now -> { id, name, kind, own: the mortar is yours, mortar, work, cost, wait: rides until they have one again, why: why not }, or null
export function opDeal(s, id, town = s.location) {
  const m = waitingFor(s).find((q) => q.id === id), h = healerOf(town); if (!m || !h) return null; const own = s.bag?.[MORTAR] > 0, there = own || shelf(s, town, h.id).goods[MORTAR] > 0;
  const mortar = own ? 0 : askFor(MORTAR, town, s), work = workPrice(s, town), cost = mortar + work; return { ...m, own, mortar, work, cost, wait: there ? 0 : nextDelivery(s, h.id), why: !there ? 'none' : !(s.scrap >= cost) ? 'scrap' : null };
}
export function operate(s, id, town = s.location) { // -> new state, or null
  const d = opDeal(s, id, town); if (!d || d.why) return null; const q = onFeet({ ...s, scrap: s.scrap - d.cost }, id);
  if (d.own) { const bag = { ...s.bag }; bag[MORTAR] -= 1; if (!(bag[MORTAR] > 0)) delete bag[MORTAR]; return { ...q, bag }; }
  const who = healerOf(town).id, S = shelf(s, town, who), old = s.stalls?.[who], now = old?.t === S.t ? old : null; // one less on their shelf, and paid for, the same as in barter.js
  return { ...q, stalls: { ...s.stalls, [who]: { t: S.t, scrap: (now?.scrap || 0) + d.mortar, d: { ...now?.d, [MORTAR]: (now?.d?.[MORTAR] || 0) - 1 }, hold: { ...S.hold } } } };
}

// ---- what you say to a healer about it: a line for each of them, then the price, then they are up
const again = (s, but = null) => waitingFor(s).filter((m) => m.id !== but).map((m) => ({ label: `Can you put ${m.name} back together?`, to: `op:${m.id}` }));
export const operating = {
  asks: ({ s }) => again(s),
  pages: {
    op({ s, town, talk, back, leave }) {
      const d = opDeal(s, talk.at.slice(3), town); if (!d) return null; const rides = `${d.wait} ${d.wait === 1 ? 'ride' : 'rides'}`;
      return { text: d.why === 'none' ? `I can, but an operation takes a biopolymer mortar, and I’ve used my last one. The next delivery comes in ${rides}. If you find one before that, bring it to me.` : OPENS[town], op: d,
        options: [...(d.why === 'none' ? [] : [{ label: d.why ? `Do it. ${rivets(d.cost)}, and you have ${s.scrap || 0}.` : d.cost ? `Do it. ${rivets(d.cost)}.` : 'Do it.', operate: d.id, locked: !!d.why }]), { ...back, label: 'Not now.' }, leave] };
    },
    up({ s, c, talk }) {
      const id = talk.at.slice(3), m = crewOf(s).find((q) => q.id === id); if (!m || opOf(m)) return null;
      return { text: c.done, up: { id, name: m.name, says: WAKES[id] }, options: [{ label: 'Thank you.', end: true }, ...again(s, id)] };
    },
  },
};
