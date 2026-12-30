// ---------------------------------------------------------------------------
// THE PACKAGE RUN. There is one rule: whoever brings the package over the line
// wins, unless they are the last one over it. Being last on the way there costs
// nobody anything. Nothing in here draws or moves, it only says who counts:
//
//   - A rider: { s: how far they have come, home: the clock at the line or null,
//     out: wrecked before they got there, own: rides for you }.
//   - Riders who are out are nobody you can be ahead of, and neither are your own
//     riders, who leave the package to you. With nobody left to be behind, you are
//     not last.
//   - Over the line is over the line: from then on nobody takes the package from
//     anybody or picks it up, and what happens to them there changes nothing.
//   - If it does not count, the places go by who was over the line first.
// ---------------------------------------------------------------------------
export const PACK = 'Get the package there, but not in last place'; // what every contract for one asks
export const NEAR = 1000; // m before the line: from here on last place is no longer something for later

const ahead = (a, b) => (a.home !== null ? b.home === null || a.home < b.home : b.home === null && a.s > b.s);
const counts = (r) => !r.out && !r.own;

export function isLast(all, c) {
  let n = 0; for (const r of all) if (r !== c && counts(r)) { if (!ahead(r, c)) return false; n++; }
  return n > 0;
}

// How it looks for whoever has it: 0 it counts, 1 last with the line still far
// off, 2 last and close to it, 3 last with everybody home, so nobody left to pass
export function warn(all, c, end) {
  if (!isLast(all, c)) return 0;
  for (const r of all) if (r !== c && counts(r) && r.home === null) return end - c.s > NEAR ? 1 : 2;
  return 3;
}

// Is it settled? c: whoever has it, or null. me: you. lies: how far up the road it
// lies while nobody has it -> null while it is open, or
//   { how: 'in', by }    they brought it in, and that wins
//   { how: 'last', by }  they came last with it, so it does not count
//   { how: 'none' }      nobody can bring it in any more
//   { how: 'open', by }  you are out, and the race ends with you
// Once you are home there is no need to wait for a single straggler, because whatever
// they carry, they are last. Nor for riders who have already gone past it: they do not turn back.
export function settled(all, c, me, lies = Infinity) {
  if (c && c.home !== null) return { how: isLast(all, c) ? 'last' : 'in', by: c };
  if (me.out) return { how: 'open', by: c };
  if (me.home === null) return null;
  let left = 0, can = !!c; for (const r of all) if (counts(r) && r.home === null) { left++; if (r.s < lies + 4) can = true; }
  return left > 1 && can ? null : c && !c.out ? { how: 'last', by: c } : { how: 'none', by: null };
}

// everybody, best first
export function places(all, end) {
  const list = [...all].sort((a, b) => (a.home !== null && b.home !== null ? a.home - b.home : a.home !== null ? -1 : b.home !== null ? 1 : !!a.out - !!b.out || b.s - a.s));
  if (end?.how === 'in') list.unshift(list.splice(list.indexOf(end.by), 1)[0]);
  return list;
}

// where somebody came over the line, whatever they had with them
export function over(all, r) { let n = 1; for (const o of all) if (o !== r && o.home !== null && o.home < r.home) n++; return n; }
