import React from 'react';
import { PERKS_MOST, PERKS, STEPS } from '../game/perks.js';
import { GLYPH } from '../ui/glyphs.js';

// Every perk there is, in the order in which they can turn up, so that nobody has to ride to level 28 to read one.
const FROM = [...new Set(Object.values(PERKS).map((p) => p.from))].sort((a, b) => a - b);
export default function PerkList({ verdict, mood }) {
  return <><p>At levels {STEPS.slice(0, -1).join(', ')} and {STEPS.at(-1)} you choose one of three. That makes {PERKS_MOST} of the {Object.keys(PERKS).length} below. The three are picked from what you do not have yet.</p>
    {FROM.map((n) => <React.Fragment key={n}><h2>{n ? `From level ${STEPS[n]}` : 'From the start'}</h2><ul>{Object.entries(PERKS).filter(([, p]) => p.from === n).map(([id, p]) => { const note = `look perk ${id}`; return (
      <li key={id} className={`sb-row ${mood(note)}`} data-testid={`row-perk ${id}`}><span className="sb-name sb-perk"><svg viewBox="0 0 64 64" aria-hidden="true"><path d={GLYPH[id]} /></svg><b>{p.name}</b><small>{p.desc}</small></span><span className="sb-play">{verdict(note, 'what is wrong with this perk?')}</span></li>); })}</ul></React.Fragment>)}</>;
}
