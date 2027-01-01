// The sandbox's fitting room: everything a rider can wear, and everybody who has a look of their own, described so
// that the turntable (stage.js) can stand them up. Names, prices, stats and colours are the game's; nothing is listed twice.
import { SECTIONS, STATS, inSlot, item, putOn, statLines } from '../game/rack.js';
import { SUITS } from '../game/suits.js';
import { WEAR, fits } from '../game/wear.js';
import { BODY } from '../game/physique.js';
import { SWATCHES, loadStyle, playerLook, styledColors } from '../game/style.js';
import { getBike } from '../game/bikes.js';
import { castOf, regulars } from '../game/crewRide.js';
import { GUESTS, RECRUITS } from '../game/faction.js';
import { LOCALS, POWER_RIDERS, WILDCARDS } from '../game/wildcards.js';
import { POWERS } from '../game/powers.js';
import { cap } from '../game/missions.js';
import { RELICS } from '../game/iron.js';
import { rivets } from '../game/money.js';

const css = (n) => `#${n.toString(16).padStart(6, '0')}`, say = (...parts) => parts.filter(Boolean).join('. ').replace(/([.!?])\./g, '$1');
export { BODY, css };

// ---- what there is to wear: [heading, [{ id, name, what, tint, slot }]]
const OWN = { 'own:hair': ['BRAID', 'Your own hair, down your back'], 'own:scarf': ['SCARF', 'An old rag round your neck'] }; // nobody sells these; the garage has them under BODY
export const WEARS = [
  ...SECTIONS.map(([slot, name]) => [name, inSlot(slot).map((q) => ({ id: q.id, name: q.name, slot, tint: q.colours?.[0] ?? SUITS[slot === 'suit' && q.key]?.look?.(getBike().colors).base,
    what: say(q.text, q.from ? `A relic, never sold. People pay with it in ${RELICS[`wear:${q.id}`].in.map(cap).join(', ')}` : q.towns.length ? `${rivets(q.price)} in ${q.towns.map(cap).join(', ')}` : 'Free, you start with it', statLines(STATS[q.id]).map((l) => l.text).join(', ')) }))]),
  ['YOUR OWN', Object.entries(OWN).map(([id, [name, what]]) => ({ id, name, slot: id.slice(4), tint: BODY[id.slice(4)][1][0], what: say(what, 'Free') }))],
];
const wearOf = (id) => WEARS.flatMap((s) => s[1]).find((q) => q.id === id);

// ---- everybody with a look of their own
const known = new Set(), crew = (side, r) => castOf({ side, ...r, kit: r.kit || { bike: r.bike, lent: false, gun: 'pistol', gunLvl: 1, mount: null, plate: 0 } });
const dressedIn = (l) => [l.suit ? `suit:${l.suit}` : 'suit:race', l.lid && `lid:${l.lid}`, ...(l.wear || []).map((w) => w[0])].map((id) => id && item(id)?.name.toLowerCase()).filter(Boolean);
const people = (list, side = 'foe') => list.map((c) => { let id = typeof c.id === 'number' ? c.name.split(' ').pop().toLowerCase() : c.id; if (known.has(id)) id = `${id}-${side}`; known.add(id); return { id, name: c.name, tint: c.colors.body, cast: c, what: `Wears ${dressedIn(c.look).join(', ')}. Rides ${c.bike.name}` }; });
const wild = (l) => l.map((w) => castOf({ wild: w.id })), by = (p) => POWER_RIDERS.filter((r) => r.power === p);
export const RIDERS = [
  ['THE REGULARS', people(regulars().map((e) => castOf(e)))],
  ...Object.keys(POWERS).map((p) => [POWERS[p].name, people(wild(by(p)))]),
  ['THEY CAN RIDE WITH YOU', people(Object.entries(RECRUITS).filter(([, r]) => !r.power).map(([id, r]) => crew('crew', { ...r, id })))],
  ['ONLY ON SOME ROADS', people(wild(LOCALS))],
  ['ONLY IN LAST ONE STANDING', people(wild(WILDCARDS))],
  ['PEOPLE WHO NEED COMPANY', people(GUESTS.map((g) => crew('guest', g)), 'guest')],
].filter((s) => s[1].length);
const riderOf = (id) => RIDERS.flatMap((s) => s[1]).find((q) => q.id === id);
export const nameIn = (kind, id) => (kind === 'wear' ? wearOf(id) : riderOf(id))?.name;

// ---- how it is shown. pose: stand | sit. mine: with what the player has on in the game
export const FIT = { pose: 'stand', sex: 'm', frame: 'mid', height: 'mid', mine: false, plate: 0 };
export const myBody = () => { const { sex = FIT.sex, frame = FIT.frame, height = FIT.height } = loadStyle(); return { sex, frame, height }; };
const paint = (q) => { const c = getBike(q.bike).colors; return q.mine ? styledColors(c) : { ...c }; };
export function dyes(q) { // the colours it comes in: [[value, what it looks like]], as sold first. null: whatever goes with the machine
  const { slot, id } = wearOf(q.id), of = { suit: 'rider', helmet: 'helmet' }[slot]; if (id === 'lid:power') return []; // goes with the leathers (lids.js), helmet paint does nothing to it
  if (of) return [[null, css(paint(q)[of])], ...SWATCHES[of].map((c) => [c, css(c)])];
  return (id.startsWith('own:') ? BODY[slot].slice(1).map((c) => c[0]) : item(id).colours || []).map((c) => [c, css(c)]);
}
const word = (k, f) => (f[k] === 'mid' ? '' : BODY[k].find((o) => o[0] === f[k])[1].toLowerCase());
export function how(q) { // in words, for whoever reads a mark: where the body was when it was made
  const out = [q.pose === 'sit' ? `sitting on ${q.kind === 'rider' ? riderOf(q.id).cast.bike.id : q.bike}` : 'standing']; if (q.kind === 'rider') return out[0];
  const b = [word('height', q), word('frame', q), q.sex === 'f' ? 'woman' : ''].filter(Boolean).join(' '); if (b) out.push(b); if (q.mine) out.push('with my outfit'); if (q.plate) out.push(`armour ${q.plate}`); if (q.dye != null && q.dye !== dyes(q)[0]?.[0]) out.push(`in ${css(q.dye)}`); return out.join(', ');
}

// q: { kind: 'wear' | 'rider', id, bike, dye, ...FIT } -> who stands there: { slot, bike, look, colors, number, plate, rank, cast }
export function outfit(q) {
  if (q.kind === 'rider') { const c = riderOf(q.id).cast; return { slot: 'all', bike: c.bike, look: c.look, colors: c.colors, number: c.number + 2, plate: c.tier, rank: c.rank, cast: c }; }
  const { slot } = wearOf(q.id), bike = getBike(q.bike), own = q.id.startsWith('own:'), { sex, frame, height } = q, st = { ...(q.mine ? loadStyle() : {}), sex, frame, height };
  const on = own ? { ...st, [slot]: q.dye ?? BODY[slot][1][0] } : putOn(st, q.id, q.dye ?? undefined), colors = paint(q); if (q.dye != null && slot === 'suit') colors.rider = q.dye; if (q.dye != null && slot === 'helmet') colors.helmet = q.dye;
  return { slot: own ? `own ${slot}` : slot, bike, look: playerLook(on), colors, number: 7, plate: q.plate, rank: 0, cast: null };
}
// a thing there is no room for with the rest of it on: what is in the way, or nothing
export function noRoom(q) { if (q.kind !== 'wear' || !WEAR[q.id]) return ''; const o = outfit(q); return fits(o.look, q.id) ? '' : item(['lid', 'face'].includes(o.slot) ? `lid:${o.look.lid}` : `suit:${o.look.suit}`)?.name || ''; }
