import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { SETTLEMENTS, loadRpg } from '../game/rpg.js';
import { ALL, pageOf, quietAt } from '../game/plotBeats.js';
import { LETTER } from '../game/southTalk.js';
import { EVERY, LATER, LONG } from '../game/plot.js';
import { mapSheet } from '../ui/wastelandMap.js';
import { Plot } from '../ui/Plot.jsx';
import { grunge } from '../ui/grunge.js';
import '../ui/menu.css';
import '../ui/wasteland.css';

// Every page of the main story in one list, and how each of them looks on the map.
const KINDS = [['start', 'The first time somebody opens the map'], ['need', 'What people in a town without a flag say'], ['now', 'What they say once the flag is up'], ['road', 'Two towns with a flag, and help between them'], ['veil', 'Letters from Mother Veil, after so many flags'], ['quiet', 'Why the Quiet happened, after so many flags, and the day Version Nine is beaten'], ['area', 'The first time in a new area'], ['foe', 'The hostile factions']];
const SHOWN = { start: 0, need: 3, now: 8, road: 12, veil: 0, area: 6, foe: 5 };
function saveFor(page) { // a made-up save in which this page could come
  const towns = Object.keys(SETTLEMENTS), v = page.id.split(':')[1], n = page.kind === 'veil' ? +v : page.kind === 'quiet' ? (v === 'end' ? 16 : quietAt(v)) : SHOWN[page.kind], must = ['now', 'road'].includes(page.kind) ? page.towns : [], not = page.kind === 'need' ? page.towns : [];
  const flags = Object.fromEntries([...new Set([...must, ...towns.filter((t) => !not.includes(t))])].slice(0, n).map((t) => [t, 1])), first = page.kind === 'start';
  return { ...loadRpg(), founded: +!first, letter: +!first, xp: first ? 0 : 4000, legsRidden: first ? 0 : 30, location: page.towns[0] || 'ember', flags, goal: null, ended: 0 };
}
export default function Story() {
  const [kind, setKind] = useState('need'), [open, setOpen] = useState(null), pages = useMemo(() => { const s = loadRpg(); return ALL.map((id) => pageOf(id, s)); }, []), list = pages.filter((p) => p.kind === kind), sheet = useMemo(mapSheet, []);
  return <div className="sb-numbers sb-areas sb-story"><p>The main story comes back as a page on the map after every {EVERY} rides or fights, and after every {LATER} once a player has done {LONG} of them. There are {pages.length} pages, and none of them comes twice before all the fitting ones have been shown. Mother Veil’s first letter comes on its own, at level 3.</p>
    <div className="sb-tools"><span className="sb-pick">{KINDS.map(([k, t]) => <button key={k} className={k === kind ? 'on' : ''} aria-pressed={k === kind} title={t} onClick={() => setKind(k)} data-testid={`story-${k}`}>{t} ({pages.filter((p) => p.kind === k).length})</button>)}</span></div>
    <div className="sb-table" tabIndex={0} role="region" aria-label="Pages of the main story"><table><thead><tr>{['Who', 'Title', 'Text', ''].map((t, i) => <th key={i} scope="col">{t}</th>)}</tr></thead>
      <tbody>{list.map((p) => <tr key={p.id}><th scope="row">{p.from}{p.role && <small>{p.role}</small>}</th><td className="is-text">{p.title}</td><td className="is-text is-long">{p.text.join(' ')}</td><td><button onClick={() => setOpen(p)} data-testid={`show-${p.id}`}>SHOW</button></td></tr>)}</tbody></table></div>
    {kind === 'veil' && <p><b>{LETTER.title}.</b> {LETTER.text.join(' ')}</p>}
    {open && createPortal(<div className="mm wl ready sb-page" style={grunge().vars}><Plot page={open} rpg={saveFor(open)} sheet={sheet} onClose={() => setOpen(null)} onPin={() => setOpen(null)} /></div>, document.body)}</div>;
}
