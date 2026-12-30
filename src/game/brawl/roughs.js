import { person } from '../physique.js';
import { RECRUITS } from '../faction.js';
import { POWER_RIDERS } from '../wildcards.js';

// ---------------------------------------------------------------------------
// People without a name who stand in the road. Each has a body of their own and
// is called after it, so that a line in the log says who it was. What they wear
// is what they leave behind, if it is still in one piece (spoils.js): suit and
// lid are the same ones the dealers sell.
//   cloth   what they have dyed it in, by whose they are
// With `suit` and `lid` of their own (gen.js) it is only the body that comes from
// here, and what they are called goes by whatever you would notice first.
// ---------------------------------------------------------------------------
const B = (name, suit, lid, o) => ({ name, suit, lid, o });
export const ROUGHS = [
  B('THE TALL ONE', 'rags', 'plate', { who: 'm', build: { tall: 1.13, shoulder: 0.98, chest: [0.9, 0.9], waist: [0.8, 0.82], arms: 0.82, legs: 0.86 } }),
  B('THE BIG ONE', 'scrap', 'bucket', { who: 'm', build: { tall: 1.05, shoulder: 1.2, chest: [1.26, 1.2], waist: [1.24, 1.28], arms: 1.3, legs: 1.16, belly: 0.05, neck: 1.2 } }),
  B('THE SMALL ONE', 'jacket', 'mask', { who: 'w', build: { tall: 0.87, waist: [0.72, 0.8], arms: 0.78 } }),
  B('THE ONE WITH THE BRAID', 'hide', 'open', { who: 'w', build: { tall: 1.0, waist: [0.66, 0.76], arms: 0.84 }, braid: 0x3a2618, loose: true }),
  B('THE ONE IN THE HOOD', 'robe', 'wrap', { who: 'm', build: { tall: 0.99, chest: [0.94, 0.94], waist: [0.9, 0.94], arms: 0.88, legs: 0.92 }, skin: 0x6a452e }),
  B('THE ONE WITH THE LAMP', 'hazard', 'miner', { who: 'w', build: { tall: 1.06, shoulder: 1.04, waist: [0.8, 0.86], arms: 0.96 } }),
  B('THE ONE WITH THE HORNS', 'scrap', 'horn', { who: 'm', build: { tall: 1.02, shoulder: 1.1, chest: [1.08, 1.06], waist: [0.98, 1], arms: 1.08, legs: 1.04 } }),
  B('THE OLD ONE WITH THE CAP', 'jacket', 'cap', { who: 'm', build: { tall: 0.94, chest: [0.9, 0.92], waist: [1.02, 1.1], arms: 0.8, legs: 0.86, belly: 0.05 }, skin: 0xb98a6c }),
];
// what you would call them, by the lid and then by the body. A body is the same one every time, so that nobody has to be built twice
const LID = { horn: 'THE ONE WITH THE HORNS', bucket: 'THE ONE UNDER THE BUCKET', mask: 'THE ONE IN THE RUBBER HOOD', miner: 'THE ONE WITH THE LAMP', cap: 'THE ONE IN THE CAP', wrap: 'THE ONE IN THE HEADSCARF', plate: 'THE ONE BEHIND THE STEEL', riot: 'THE ONE WITH THE VISOR', combat: 'THE ONE IN THE HELMET', open: 'THE ONE WITH THE GOGGLES' };
const BODY = ['THE TALL ONE', 'THE BIG ONE', 'THE SMALL ONE', 'THE ONE WITH THE BRAID', null, null, null, 'THE OLD ONE'];
export const callsOf = (a) => [BODY[a.rough], LID[a.lid]].filter(Boolean);
export const SIZE = [0, 1, -1, 0, 0, 0, 0, -1]; // a big one takes more and is easier to hit, a small one the other way round
const CLOTH = { red: [0x9c1f26, 0x1c1a1c, 0x3a2628], cut: [0xd6d2c4, 0x3c4a2c, 0x7a7868], toll: [0x2c5a90, 0xc09a40, 0x2c3a50], ours: [0xd9a441, 0x3a2413, 0x5a4326], dust: [0x6e6048, 0x4a4a42, 0x5a4a36],
  sand: [0x9a7a4a, 0x5a4a32, 0x6e5a3e], coal: [0x3a3a3c, 0x26262a, 0x34302e], rust: [0x8a4a2a, 0x4a3020, 0x5a3a2a], moss: [0x5a6a42, 0x3a4430, 0x464a34], bone: [0xb8ac90, 0x6a604e, 0x7a6e5a], sky: [0x5a7a8a, 0x3a4a52, 0x46545a] };
export const PLAIN_CLOTH = ['dust', 'sand', 'coal', 'rust', 'moss', 'bone', 'sky'];
// a: a fighter with `rough` (which body), `cloth` and what is still in one piece; or `who`, somebody with a name -> { look, paint }
export function bodyOf(a) {
  const known = POWER_RIDERS.find((r) => r.id === a.who) || RECRUITS[a.who]; if (known) return { look: known.look, paint: known.paint };
  const R = ROUGHS[(a.rough || 0) % ROUGHS.length], c = CLOTH[a.cloth] || CLOTH.dust; return { look: person({ ...R.o, rider: c[2], suit: a.suit === undefined ? R.suit : a.suit, lid: a.lid || R.lid, scarf: c[0], ...(a.skin != null && { skin: a.skin }), ...(a.wear && { wear: a.wear }) }), paint: c };
}
