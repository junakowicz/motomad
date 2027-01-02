import React from 'react';
import { AGAIN, PERKS_MOST, PERKS, STEPS, textOf } from '../game/perks.js';
import { GLYPH } from '../ui/glyphs.js';

// Every perk there is with both its levels, in the order in which they can turn up, so that nobody has to ride to level 28 to read one.
const FROM = [...new Set(Object.values(PERKS).map((p) => p.from))].sort((a, b) => a - b), two = (n) => STEPS[AGAIN(Object.keys(PERKS).find((id) => PERKS[id].from === n))]; // two: the level from which the second one can come
export default function PerkList({ verdict, mood }) {
  return <><p>At levels {STEPS.slice(0, -1).join(', ')} and {STEPS.at(-1)} you choose one of three. That makes {PERKS_MOST} choices, and there are {Object.keys(PERKS).length} perks with two levels each. One of the three is for the road, one for the fights on foot and one of either. From level {STEPS[10]} on, the last one is the second level of a perk you have.</p>
    {FROM.map((n) => <React.Fragment key={n}><h2>{n ? `From level ${STEPS[n]}` : 'From the start'}, the second level from level {two(n)}</h2><ul>{Object.entries(PERKS).filter(([, p]) => p.from === n).map(([id, p]) => { const note = `look perk ${id}`; return (
      <li key={id} className={`sb-row ${mood(note)}`} data-testid={`row-perk ${id}`}><span className="sb-name sb-perk"><svg viewBox="0 0 64 64" aria-hidden="true"><path d={GLYPH[id]} /></svg><b>{p.name}</b><small>I: {textOf(id, 1)}<br />II: {textOf(id, 2, true)}{p.foot ? ' It does not count for your rivals on the road.' : ''}</small></span><span className="sb-play">{verdict(note, 'what is wrong with this perk?')}</span></li>); })}</ul></React.Fragment>)}</>;
}
