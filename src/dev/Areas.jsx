import React, { useMemo, useState } from 'react';
import { AREAS } from '../game/regions.js';
import { everyArea, kitOf, road, stands } from './areas.js';
import { SETTLEMENTS, loadRpg } from '../game/rpg.js';
import { loadCareer } from '../game/career.js';
import { armourNow } from '../game/missions.js';
import { FRAIL, SAFE } from '../game/roadguns.js';

// The plan of the whole game on one page: what there is in each of the six areas, and how long somebody lasts there.
// The sums are in areas.js, and they come from the game itself.
const cap = (t) => t.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()), few = (l) => l.map((b) => b.name).join(', '), span = ([a, b], what = '') => `${a === b ? a : `${a} to ${b}`}${what}`;
const FULL = 24; // hits at which the bar is full
const word = (n) => (n < FRAIL ? ['is-worse', 'Knocked out almost every time'] : n < SAFE ? ['', 'Often knocked out'] : ['is-better', 'Usually gets through']);

export default function Areas() {
  const rows = useMemo(everyArea, []), [who, setWho] = useState(1), [open, setOpen] = useState(null), mine = useMemo(() => armourNow(loadRpg(), loadCareer()), []), kit = who ? kitOf(who) : mine;
  const towns = useMemo(() => (open ? rows[open - 1].ids.map((t) => [t, road(t)]) : []), [open]);
  return <div className="sb-numbers sb-areas"><p>A road is as hard as the town you ride towards. You start in the middle of the map. The areas go from there to the west, the north-west, the east and then the south. Every number here is taken from the game, so it changes when the game does.</p><p>This is the least you meet there. Once you own a better bike, half of the rivals come with bikes as good as yours on every road. Once your armour stands the guns of a harder area, they bring those, and the better your gun, the more armour they wear.</p>
    <div className="sb-tools"><span>How long does a rider last who has the armour of</span><span className="sb-pick">{rows.map((r) => <button key={r.a} className={who === r.a ? 'on' : ''} aria-pressed={who === r.a} data-testid={`kit-${r.a}`} onClick={() => setWho(r.a)}>{r.a === 1 ? 'AREA 1 (THE START)' : `AREA ${r.a}`}</button>)}<button className={who ? '' : 'on'} aria-pressed={!who} data-testid="kit-0" onClick={() => setWho(0)}>MINE</button></span><span>{kit.armour} armour, {kit.life} life</span></div>
    <div className="sb-table" tabIndex={0} role="region" aria-label="The six areas"><table>
      <thead><tr>{['Area', 'Bikes of the rivals', 'STRAY DOG 45 without upgrades', 'Cheapest bike that can win', 'Their guns', 'Hits until this rider is out', 'Best suit and helmet for sale', 'New in the shops', 'Pay'].map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
      <tbody>{rows.map((r) => { const s = stands(r.a, kit), [mood, says] = word(s.n); return <React.Fragment key={r.a}><tr data-testid={`area-${r.a}`} className={open === r.a ? 'is-shown' : ''}>
        <th scope="row"><button className="sb-name" aria-expanded={open === r.a} onClick={() => setOpen(open === r.a ? null : r.a)}><b>{r.a} of {AREAS}</b><small>{r.towns.map(cap).join(', ')}</small></button></th>
        <td className="is-text">{few(r.rides)}</td>
        <td className="is-text">{span(r.late)} seconds behind</td>
        <td className="is-text">{r.win.map((b) => b.name).join(' to ')}<small>{span(r.work)} upgrades on engine, tyres and brakes</small></td>
        <td className="is-text">{r.guns.join(', ')}<small>MK{r.mark}, {r.wait ? `${r.wait} riders wait for you if you fall behind` : 'nobody waits for you'}</small></td>
        <td className="is-text"><span>{s.n < 10 ? s.n.toFixed(1) : Math.round(s.n)}</span><small className={mood}>{says}. One hit takes {s.hit}</small><i style={{ '--k': Math.min(1, s.n / FULL) }} className={s.n < FRAIL ? '' : 'is-plain'} /></td>
        <td><span>+{r.plate} armour</span><i style={{ '--k': r.plate / 80 }} className="is-plain" /></td>
        <td className="is-text">{[['Armour', r.fresh.wear], ['Guns', r.fresh.guns], ['Bikes', r.fresh.bikes], ['Bike guns', r.fresh.mounts]].filter(([, l]) => l.length).map(([t, l]) => <small key={t}><b>{t}</b> {l.map((q) => (r.fresh.plateOf(q) ? `${q.name} +${r.fresh.plateOf(q)}` : q.name)).join(', ')}</small>)}{r.fresh.more > 0 && <small>and {r.fresh.more} other things to wear</small>}</td>
        <td><span>×{r.pay}</span><i style={{ '--k': r.pay / 3 }} className="is-plain" /></td>
      </tr>{open === r.a && <tr className="sb-open"><td colSpan={9}><div className="sb-card"><table><thead><tr><th scope="col">Town</th><th scope="col">Road to it</th><th scope="col">STRAY DOG 45 behind by</th><th scope="col">Cheapest bike that can win</th></tr></thead><tbody>{towns.flatMap(([t, l]) => l.map(({ d, late, win }, i) => <tr key={t + d.id}><th scope="row">{i ? '' : cap(SETTLEMENTS[t].name)}</th><td>{d.name}{d.surface === 'dirt' ? ', dirt' : ''}</td><td>{Math.round(late)} seconds</td><td>{win ? `${win.b.name}${win.l ? ` with ${win.l} upgrades on each part` : ''}` : 'none'}</td></tr>))}</tbody></table></div></td></tr>}</React.Fragment>; })}</tbody></table></div>
    <p>Armour counts twice: there is more to shoot through, and every hit gets weaker. Click an area to see its roads one by one.</p></div>;
}
