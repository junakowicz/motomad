// How far the main story has been told. Every finished ride and every fight on
// foot counts one (rpg.js, brawl/purse.js, brawl/meet.js), and after a few of them the map shows a
// page about what all this is for. What the pages say: plotBeats.js.
//   plot: { n: rides and fights so far, at: n when the last page was shown, seen: [ids, the latest last] }
const num = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
export function plotOf(s) { const p = s?.plot || {}; return { n: num(p.n), at: Math.min(num(p.at), num(p.n)), seen: Array.isArray(p.seen) ? p.seen.filter((q) => typeof q === 'string') : [] }; }
export const counted = (s) => { const p = plotOf(s); return { ...s, plot: { ...p, n: p.n + 1 } }; };
export const told = (s, id, also = []) => { const p = plotOf(s), gone = [...also, id]; return { ...s, plot: { n: p.n, at: p.n, seen: [...p.seen.filter((q) => !gone.includes(q)), ...gone] } }; };
export const rested = (s) => { const p = plotOf(s); return { ...s, plot: { ...p, at: p.n } }; }; // the first letter and the ending tell the story themselves: the next page waits its full time
export const EVERY = 3, LATER = 4, LONG = 40; // a page after so many of them, and after so many once you have done a lot
export const waited = (s) => { const p = plotOf(s); return p.n - p.at; };
export const isDue = (s) => waited(s) >= (plotOf(s).n < LONG ? EVERY : LATER);
