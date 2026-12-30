import React, { Suspense, lazy, useEffect, useState } from 'react';
import { WEAPONS, UNIQUES, LOST } from '../game/weapons.js';
import { PITS, inWords } from '../game/brawl/ladder.js';
import { KINDS } from '../game/brawl/kinds.js';
import { LIKE } from '../game/skills.js';
import { SETTLEMENTS, loadRpg, xpForLevel } from '../game/rpg.js';
import { SUITS } from '../game/suits.js';
import { STATS, statLines } from '../game/rack.js';
import { percent } from '../game/life.js';
import { loadStyle } from '../game/style.js';
import { loadTowns } from '../game/rider.js';
import { MEET, SPECIALS } from '../game/brawl/road.js';
import { TALK } from '../game/brawl/roadTalk.js';
import { STAND } from '../game/brawl/stand.js';
import { mate, matesOf } from '../game/brawl/mates.js';
import { loadArsenal } from '../game/weapons.js';
import { loadCareer } from '../game/career.js';
import { FinishRow, Finishes } from './Finishes.jsx';
import { HitRow, Hits } from './Hits.jsx';

// The pit in the sandbox: all twelve fights, one press each, with whatever you want to have on you. And everything that can meet you on
// the road, with nobody to three riders beside you, on any town's ground.
// It is the real thing (ui/BrawlScreen.jsx) with somebody made up in it, and it saves nothing.
const Brawl = lazy(() => Promise.all([import('../ui/BrawlScreen.jsx'), loadTowns()]).then(([m]) => m));
const Road = lazy(() => Promise.all([import('../ui/RoadScreen.jsx'), import('../ui/BrawlScreen.jsx'), loadTowns()]).then(([m]) => m));
const BAGS = [[{}, 'Empty'], [{ cans: 2, bandage: 1 }, 'A few things'], [{ cans: 3, bandage: 3, powder: 3, filler: 3 }, 'Full']];
const KITS = [ // what people have on them by the time they get there: the same as in brawl/kits.js, which the odds were worked out with
  ['A new rider', { gun: 'pistol', mark: 1, suit: 'race', level: 1, plate: 0, bag: 0 }],
  ['Ember Flat', { gun: 'smg', mark: 1, suit: 'jacket', level: 4, plate: 2, bag: 1 }],
  ['Neo-City', { gun: 'scatter', mark: 2, suit: 'scrap', level: 7, plate: 3, bag: 1 }],
  ['Low Water', { gun: 'rail', mark: 3, suit: 'power', level: 10, plate: 5, bag: 1 }],
];
export const PIT = { mine: false, ...KITS[1][1], life: 1, fresh: false, crew: 1, to: '' };
// everything on the road. at: the town it is shown in, if nobody has picked one
const HOME = { chain: 'highcliff', pace: 'neon', logs: 'pinehollow', strip: 'ember', cart: 'lowwater', iron: 'gorge', cloth: 'oracle', pack: 'ember', rats: 'neon', lizards: 'gorge', scorpions: 'brine', chairs: 'marrow', doorman: 'ember', name: 'mothercap', courier: 'brine', bailiff: 'gullport', twitch: 'noon', tree: 'pinehollow', carrier: 'noon' };
const ROAD = [['On the road', Object.keys(MEET).filter((k) => !MEET[k].once && k !== 'stand').map((id) => ({ road: id, at: HOME[id], name: TALK[id].title }))], ['On the road, only once', SPECIALS.map((id) => ({ road: id, at: HOME[id], name: TALK[id].title }))], ['Standing up for a town', Object.keys(STAND).map((t) => ({ road: 'stand', at: t, name: STAND[t].title }))]];
const RIDERS = [['pip', {}], ['birch', { plate: 1 }], ['sluice', { gun: 'scatter' }]];
const FIGHTS = Object.entries(PITS).flatMap(([town, P]) => P.rungs.map((R, rung) => ({ town, rung, R })));
const GUNS = [['From the shop', WEAPONS], ['Relics', UNIQUES], ['Lost and found', LOST]], nameOf = (id) => (WEAPONS[id] || UNIQUES[id] || LOST[id]).name, cap = (t) => t[0].toUpperCase() + t.slice(1);
const townName = (t) => SETTLEMENTS[t].name, them = (R) => { const n = new Map(); for (const [k, o] of R.them) { const kind = KINDS[k].name.toLowerCase(), w = o?.name ? `${o.name} (${kind.replace('the ', '')})` : cap(kind); n.set(w, (n.get(w) || 0) + 1); } return [...n].map(([w, k]) => (k > 1 ? `${k} × ${w}` : w)).join(', '); };

// pit: what is chosen, set: change it, go: start one, past: how the last ones ended
export function PitList({ go, past, verdict, mood }) {
  useEffect(() => { import('../ui/BrawlScreen.jsx'); loadTowns().catch(() => {}); }, []); // so that the first one starts at once
  return <><HitRow go={go} /><FinishRow go={go} /><p>Press FIGHT and you are in it, with what is chosen under “Who goes in”.</p>
    {Object.entries(PITS).map(([town, P]) => <React.Fragment key={town}><h2>{townName(town)}</h2><ul>{P.rungs.map((R, rung) => { const note = `look pit ${R.name}`, how = past[R.name]; return (
      <li key={R.name} className={`sb-row ${mood(note)}`} data-testid={`pit-${town}-${rung}`}>
        <span className="sb-name" style={{ '--tint': `#${P.hue.toString(16).padStart(6, '0')}` }}><b>{rung + 1}. {cap(inWords(R.name))}</b><small>{them(R)}. Pays {R.pay}{how && <em>. {how}</em>}</small></span>
        <span className="sb-play"><button className="big" onClick={() => go({ town, rung })}>FIGHT</button></span>{verdict(note, 'what is wrong with this fight?')}
      </li>); })}</ul></React.Fragment>)}
    {ROAD.map(([head, list]) => <React.Fragment key={head}><h2>{head}</h2><ul>{list.map((q) => { const note = `look road ${q.name}`, how = past[q.name], talk = q.road !== 'stand' && !TALK[q.road].opts.some((o) => o.fight); return (
      <li key={q.name} className={`sb-row ${mood(note)}`} data-testid={`road-${q.road === 'stand' ? q.at : q.road}`}>
        <span className="sb-name"><b>{cap(inWords(q.name))}</b><small>{q.road === 'stand' ? `For the trust of ${townName(q.at)}` : talk ? 'Nobody to fight' : 'Talk or fight'}{how && <em>. {how}</em>}</small></span>
        <span className="sb-play"><button className="big" onClick={() => go(q)}>GO</button></span>{verdict(note, 'what is wrong with this one?')}
      </li>); })}</ul></React.Fragment>)}</>;
}

export function PitStage({ pit, set, pick }) {
  const own = pit.mine, suit = statLines(STATS[`suit:${pit.suit}`]).map((l) => l.text).join(', '), one = !!UNIQUES[pit.gun], line = (label, what, kids) => <div className="sb-line"><b>{label}</b><span>{kids}</span>{what && <small>{what}</small>}</div>;
  return <section className="sb-stage sb-pit" data-testid="pit-stage">
    <h2>Who goes in</h2>
    {line('Start from', own ? 'Your gun, clothes, level, armour, life and bag from the wasteland. Nothing is used up.' : 'What riders usually have when they reach that town. Change anything below.', pick('Start from', [...KITS.map(([n], i) => [i, n]), ['mine', 'My own rider']], own ? 'mine' : KITS.findIndex(([, k]) => Object.keys(k).every((q) => k[q] === pit[q])), (v) => set(v === 'mine' ? { mine: true } : { mine: false, ...KITS[v][1] })))}
    {!own && <>
      {line('Gun', one ? 'One of a kind: it has no marks.' : '', <><select aria-label="Gun" data-testid="pit-gun" value={pit.gun} onChange={(e) => set({ gun: e.target.value })}>{GUNS.map(([head, list]) => <optgroup key={head} label={head}>{Object.keys(list).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</optgroup>)}</select>{!one && pick('Mark', [[1, 'MK1'], [2, 'MK2'], [3, 'MK3']], pit.mark, (mark) => set({ mark }))}</>)}
      {line('Clothes', suit || 'Does nothing for you', <select aria-label="Clothes" data-testid="pit-suit" value={pit.suit} onChange={(e) => set({ suit: e.target.value })}>{Object.entries(SUITS).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}</select>)}
      {line('Level', 'The higher, the better you hit', pick('Level', [1, 4, 7, 10, 15].map((n) => [n, n]), pit.level, (level) => set({ level })))}
      {line('Tough', 'The skill a healer teaches', pick('Tough', LIKE.map((_, n) => [n, n || 'none']), pit.plate, (plate) => set({ plate })))}
      {line('Life', '', pick('Life', [[1, '100%'], [0.7, '70%'], [0.4, '40%']], pit.life, (life) => set({ life })))}
      {line('Bag', Object.entries(BAGS[pit.bag][0]).map(([k, n]) => `${n} ${{ cans: 'tinned food', bandage: n > 1 ? 'bandages' : 'bandage', powder: 'blasting powder', filler: 'filler paste' }[k]}`).join(', '), pick('Bag', BAGS.map(([, n], i) => [i, n]), pit.bag, (bag) => set({ bag })))}
    </>}
    {line('Ground', '', pick('Ground', [[false, 'The same every time'], [true, 'A new one every time']], pit.fresh, (fresh) => set({ fresh })))}
    {line('On the road with you', 'Your riders come along on the road, and never into a pit.', pick('On the road with you', [0, 1, 2, 3].map((n) => [n, n || 'nobody']), pit.crew, (crew) => set({ crew })))}
    {line('On the road to', '', <select aria-label="On the road to" data-testid="pit-to" value={pit.to} onChange={(e) => set({ to: e.target.value })}><option value="">Where it belongs</option>{Object.keys(SETTLEMENTS).map((t) => <option key={t} value={t}>{townName(t)}</option>)}</select>)}
    <p>Esc in a fight has BACK TO THE SANDBOX. Nothing here touches your save.</p>
  </section>;
}

// at: { town, rung, seed }. end(how it went or null, where to next: a fight, or null for the sandbox)
const whoGoes = (pit) => (pit.mine ? { rpg: loadRpg() } : { rpg: { ...loadRpg(), xp: xpForLevel(pit.level), perks: [], pendingPerks: 0, gear: [], legsRidden: 0, bag: BAGS[pit.bag][0], life: { at: pit.life } }, gun: { id: pit.gun, mark: pit.mark }, plate: LIKE[pit.plate] || 0, style: { ...loadStyle(), suit: pit.suit === 'race' ? null : pit.suit, lid: undefined, wear: {} } });
const quiet = (volume) => (B) => { const A = B.stage.audio, on = A.ensure; A.ensure = (...a) => { const r = on.apply(A, a); if (A.master) A.master.gain.value = 0.5 * volume; return r; }; A.ensure(); };
export function PitFight(props) { return props.at.hits ? <Hits {...props} who={whoGoes(props.pit)} open={quiet(props.volume)} /> : props.at.finish ? <Finishes {...props} who={whoGoes(props.pit)} open={quiet(props.volume)} /> : props.at.road ? <RoadTrial {...props} /> : <InPit {...props} />; }
function InPit({ at, pit, bike, volume, end }) {
  const [who] = useState(() => whoGoes(pit));
  const here = FIGHTS.findIndex((f) => f.town === at.town && f.rung === at.rung), next = FIGHTS[here + 1];
  const tell = (s) => s && { name: FIGHTS[here].R.name, how: s.how === 'won' ? `Won, ${percent(s.life.left)}% life left` : s.how === 'left' ? 'You left' : 'Lost' };
  const { rpg, ...trial } = who, more = [{ name: 'FIGHT AGAIN', to: at }, ...(next ? [{ name: `NEXT: ${next.R.name}`, to: next }] : []), { name: 'BACK TO THE SANDBOX', to: null }];
  return <Suspense fallback={<div className="race-screen" />}><Brawl town={at.town} bikeId={bike} rpg={rpg} trial={{ rung: at.rung, seed: at.seed, ...trial, out: { name: 'BACK TO THE SANDBOX', test: 'pit-out', go: () => end(null, null) }, open: quiet(volume), after: (s) => more.map((m, i) => ({ name: m.name, test: ['pit-again', 'pit-next', 'pit-back'][m.to ? i : 2], go: () => end(tell(s), m.to) })) }} /></Suspense>;
}
// at: { road: which one, at: the town it belongs to, name, seed }
function RoadTrial({ at, pit, bike, volume, end }) {
  const [who] = useState(() => { const { rpg, ...own } = whoGoes(pit), to = at.road === 'stand' ? at.at : pit.to || at.at, mine = pit.mine ? matesOf(rpg, { career: loadCareer(), arsenal: loadArsenal(), bikeId: bike }) : [], more = RIDERS.filter(([id]) => !mine.some((m) => m.id === id)).map(([id, o]) => mate(id, { ...o, plate: Math.max(o.plate || 0, Math.floor(pit.level / 5)) }));
    return { own, crew: [...mine, ...more].slice(0, pit.crew), rpg: { ...rpg, scrap: Math.max(60, rpg.scrap || 0), fuel: Math.max(20, rpg.fuel || 0), location: to, road: { on: { id: at.road, seed: at.seed ?? 7, from: to === 'ember' ? 'brine' : 'ember', to, track: null } } } }; });
  const back = () => end(null, null), tell = (s) => s && { name: at.name, how: { won: `Won, ${percent(s.life?.left ?? 1)}% life left`, lost: 'Lost', left: 'You left' }[s.how] || 'You talked' };
  return <Suspense fallback={<div className="race-screen" />}><Road rpg={who.rpg} bikeId={bike} setRpg={() => {}} onDone={back} trial={{ ...who.own, crew: who.crew, out: { name: 'BACK TO THE SANDBOX', test: 'pit-out', go: back }, open: quiet(volume), again: (s) => [{ name: 'AGAIN', test: 'pit-again', go: () => end(tell(s), at) }, { name: 'BACK TO THE SANDBOX', test: 'pit-back', go: () => end(tell(s), null) }] }} /></Suspense>;
}
