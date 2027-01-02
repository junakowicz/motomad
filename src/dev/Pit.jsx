import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { WEAPONS, UNIQUES, LOST } from '../game/weapons.js';
import { PITS, inWords } from '../game/brawl/ladder.js';
import { KINDS } from '../game/brawl/kinds.js';
import { ARM_IDS, ARM_PRICE, HIT, LIKE } from '../game/skills.js';
import { SETTLEMENTS, loadRpg, xpForLevel } from '../game/rpg.js';
import { SUITS } from '../game/suits.js';
import { STATS, statLines } from '../game/rack.js';
import { goIn, percent } from '../game/life.js';
import { loadStyle } from '../game/style.js';
import { loadTowns } from '../game/rider.js';
import { ANYBODY, SPECIALS, around } from '../game/brawl/road.js';
import { TALK } from '../game/brawl/roadTalk.js';
import { STAND } from '../game/brawl/stand.js';
import { prizeNames, prizeOf } from '../game/brawl/jobs.js';
import { afterOf, askOf, makeOne } from '../game/brawl/jobTalk.js';
import { HAS, JOBS, KINDS as ABOUT, SLOTS, personAt, workOf } from '../game/brawl/work.js';
import { pageOf as bannerPage } from '../game/brawl/banner.js';
import { WHO, plan, planOf } from '../game/brawl/plan.js';
import { REGULARS } from '../game/brawl/regulars.js';
import { FACE, calledOf } from '../game/brawl/regularTalk.js';
import { AREA } from '../game/regions.js';
import { meeting } from '../game/brawl/meet.js';
import { GOAL, gradeOf, stands } from '../game/brawl/match.js';
import { youOf } from '../game/brawl/you.js';
import { dice } from '../game/brawl/hex.js';
import { POWERS, bannerIn } from '../game/powers.js';
import { mate, matesOf } from '../game/brawl/mates.js';
import { loadArsenal } from '../game/weapons.js';
import { BLOWS, MELEE } from '../game/melee.js';
import { loadCareer } from '../game/career.js';
import { FinishRow, Finishes } from './Finishes.jsx';
import { HitRow, Hits } from './Hits.jsx';
import { Ops, OpsRow } from './Ops.jsx';

// The pit in the sandbox: all twelve fights, one press each, with whatever you want to have on you. And everything that can meet you on
// the road, on any town's ground. Both with nobody to three riders beside you.
// It is the real thing (ui/BrawlScreen.jsx) with somebody made up in it, and it saves nothing.
const Brawl = lazy(() => Promise.all([import('../ui/BrawlScreen.jsx'), loadTowns()]).then(([m]) => m));
const Road = lazy(() => Promise.all([import('../ui/RoadScreen.jsx'), import('../ui/BrawlScreen.jsx'), loadTowns()]).then(([m]) => m));
const cap = (t) => t && t[0].toUpperCase() + t.slice(1), townName = (t) => SETTLEMENTS[t].name;
const BAGS = [[{}, 'Empty'], [{ cans: 2, bandage: 1 }, 'A few things'], [{ cans: 3, bandage: 3, powder: 3, filler: 3 }, 'Full']];
export const KITS = [ // what people have on them by the time they get there: the same as in brawl/kits.js, which the odds were worked out with
  ['A new rider', { gun: 'pistol', mark: 1, suit: 'race', level: 1, plate: 0, arm: 0, bag: 0 }],
  ['Ember Flat', { gun: 'smg', mark: 1, suit: 'jacket', level: 4, plate: 2, arm: 3, bag: 1 }],
  ['Neo-City', { gun: 'scatter', mark: 2, suit: 'scrap', level: 7, plate: 3, arm: 6, bag: 1 }],
  ['Low Water', { gun: 'rail', mark: 3, suit: 'power', level: 10, plate: 5, arm: 7, bag: 1 }],
];
export const PIT = { mine: false, ...KITS[1][1], life: 1, fresh: false, crew: 1, to: '', seed: 7, who: '', about: '' };
// everything on the road that somebody has written down. at: the town it is shown in, if nobody has picked one
const HOME = { chairs: 'marrow', doorman: 'ember', name: 'mothercap', courier: 'brine', bailiff: 'gullport', twitch: 'noon', tree: 'pinehollow', carrier: 'noon' };
const NEW = { ...loadRpg(), founded: 1, flags: {}, freed: {}, road: null, parts: {}, wear: [] }, HELD = Object.keys(SETTLEMENTS).filter((t) => bannerIn(NEW, t));
const HARD = { easy: 'Easy', even: 'Even', hard: 'Hard' };
const ROAD = [['Under a banner', HELD.map((t) => ({ road: 'banner', at: t, name: `BANNER, ${SETTLEMENTS[t].name}`, what: `${cap(inWords(POWERS[bannerIn(NEW, t)].name))}, with ${bannerPage(NEW, t).who}` }))],
  ['Jobs in the towns', Object.keys(HAS).flatMap((t) => Object.keys(JOBS).filter((id) => JOBS[id].town === t).map((id) => ({ road: 'job', job: id, at: t, name: JOBS[id].title, what: `${townName(t)}, ${cap(inWords(personAt(t, JOBS[id].by).name))}. ${HARD[JOBS[id].hard]}. You get: ${prizeNames(prizeOf(NEW, JOBS[id], { owned: {}, extra: {} })).toLowerCase()}` })))],
  ['Standing up for a town', Object.keys(STAND).map((t) => ({ road: 'stand', at: t, name: STAND[t].title, what: `For the trust of ${townName(t)}` }))],
  ['People with a name', Object.entries(REGULARS).map(([id, [area, [who]]]) => { const F = FACE[id], towns = Object.keys(AREA).filter((t) => AREA[t] === area), at = towns.find((t) => F.who.includes(townName(t).split(' ')[0])) || towns[0], W = WHO[who]; return { road: ANYBODY, lead: id, at, plan: [who, 'line', 'strewn', W.arms[0], W.why[0]].join(':'), name: F.name, what: `Area ${area}. ${cap((F.arm === 'iron' ? MELEE[F.blow].name : `${WEAPONS[F.arm].name}${F.mark > 1 ? ` MK${F.mark}` : ''}`).toLowerCase())}. ${calledOf(id)}, ${F.who}` }; })],
  ['On the road, only once', SPECIALS.map((id) => ({ road: id, at: HOME[id], name: TALK[id].title, what: TALK[id].opts.some((o) => o.fight) ? 'Talk or fight' : 'Nobody to fight' }))]];
const KINDS_OF = { robbers: 'Robbers', toll: 'Toll Kings', red: 'The Redline', cut: 'The Clearcut', pickers: 'People taking a wreck apart', deserters: 'Deserters', guards: 'Guards who are nervous', hunters: 'Hunters with dogs', posse: 'People looking for somebody', iron: 'Somebody in iron', thieves: 'Thieves', pump: 'People at a pump', feud: 'Two sides already at it', flag: 'People pulling down your flag', coyotes: 'Coyotes', rats: 'Rats', lizards: 'Lizards', scorpions: 'Scorpions' };
const RIDERS = [['pip', {}], ['birch', { plate: 1 }], ['sluice', { gun: 'scatter' }]];
const FIGHTS = Object.entries(PITS).flatMap(([town, P]) => P.rungs.map((R, rung) => ({ town, rung, R })));
const GUNS = [['From the shop', WEAPONS], ['Relics', UNIQUES], ['Lost and found', LOST]], nameOf = (id) => (WEAPONS[id] || UNIQUES[id] || LOST[id]).name;
const them = (R) => { const n = new Map(); for (const [k, o] of R.them) { const kind = KINDS[k].name.toLowerCase(), w = o?.name ? `${o.name} (${kind.replace('the ', '')})` : cap(kind); n.set(w, (n.get(w) || 0) + 1); } return [...n].map(([w, k]) => (k > 1 ? `${k} × ${w}` : w)).join(', '); };

// pit: what is chosen, set: change it, go: start one, past: how the last ones ended
export function PitList({ go, past, verdict, mood }) {
  useEffect(() => { import('../ui/BrawlScreen.jsx'); loadTowns().catch(() => {}); }, []); // so that the first one starts at once
  return <><HitRow go={go} /><FinishRow go={go} /><OpsRow go={go} /><p>Press FIGHT and you are in it, with what is chosen under “Who goes in”.</p>
    {Object.entries(PITS).map(([town, P]) => <React.Fragment key={town}><h2>{townName(town)}</h2><ul>{P.rungs.map((R, rung) => { const note = `look pit ${R.name}`, how = past[R.name]; return (
      <li key={R.name} className={`sb-row ${mood(note)}`} data-testid={`pit-${town}-${rung}`}>
        <span className="sb-name" style={{ '--tint': `#${P.hue.toString(16).padStart(6, '0')}` }}><b>{rung + 1}. {cap(inWords(R.name))}</b><small>{them(R)}. Pays {R.pay}{how && <em>. {how}</em>}</small></span>
        <span className="sb-play"><button className="big" onClick={() => go({ town, rung })}>FIGHT</button></span>{verdict(note, 'what is wrong with this fight?')}
      </li>); })}</ul></React.Fragment>)}
    {ROAD.map(([head, list]) => <React.Fragment key={head}><h2>{head}</h2><ul>{list.map((q) => { const note = `look road ${q.name}`, how = past[q.name]; return (
      <li key={q.name} className={`sb-row ${mood(note)}`} data-testid={`road-${['stand', 'job', 'banner'].includes(q.road) ? `${q.road === 'stand' ? '' : `${q.road}-`}${q.job || q.at}` : q.lead ? `lead-${q.lead}` : q.road}`}>
        <span className="sb-name"><b>{cap(inWords(q.name))}</b><small>{q.what}{how && <em>. {how}</em>}</small></span>
        <span className="sb-play"><button className="big" onClick={() => go(q)}>GO</button></span>{verdict(note, 'what is wrong with this one?')}
      </li>); })}</ul></React.Fragment>)}</>;
}

export function PitStage({ pit, set, pick, go }) {
  const own = pit.mine, suit = statLines(STATS[`suit:${pit.suit}`]).map((l) => l.text).join(', '), line = (label, what, kids) => <div className="sb-line"><b>{label}</b><span>{kids}</span>{what && <small>{what}</small>}</div>;
  return <section className="sb-stage sb-pit" data-testid="pit-stage">
    <h2>Who goes in</h2>
    {line('Start from', own ? 'Your gun, clothes, level, armour, life and bag from the wasteland. Nothing is used up.' : 'What riders usually have when they reach that town. Change anything below.', pick('Start from', [...KITS.map(([n], i) => [i, n]), ['mine', 'My own rider']], own ? 'mine' : KITS.findIndex(([, k]) => Object.keys(k).every((q) => k[q] === pit[q])), (v) => set(v === 'mine' ? { mine: true } : { mine: false, ...KITS[v][1] })))}
    {!own && <>
      {line('Gun', '', <><select aria-label="Gun" data-testid="pit-gun" value={pit.gun} onChange={(e) => set({ gun: e.target.value })}>{GUNS.map(([head, list]) => <optgroup key={head} label={head}>{Object.keys(list).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</optgroup>)}</select>{pick('Mark', [[1, 'MK1'], [2, 'MK2'], [3, 'MK3']], pit.mark, (mark) => set({ mark }))}</>)}
      {line('Melee weapon', `${MELEE[pit.blow || 'iron'].does}. The others are with you as well, and so are the guns every dealer sells: WEAPONS in the fight, or G.`, <><select aria-label="Melee weapon" data-testid="pit-blow" value={pit.blow || 'iron'} onChange={(e) => set({ blow: e.target.value })}>{BLOWS.map((id) => <option key={id} value={id}>{MELEE[id].name}</option>)}</select>{pick('Its mark', [[1, 'MK1'], [2, 'MK2'], [3, 'MK3']], pit.edge || 1, (edge) => set({ edge }))}</>)}
      {line('Clothes', suit || 'Does nothing for you', <select aria-label="Clothes" data-testid="pit-suit" value={pit.suit} onChange={(e) => set({ suit: e.target.value })}>{Object.entries(SUITS).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}</select>)}
      {line('Level', 'The higher, the harder you hit with a melee weapon', pick('Level', [1, 4, 7, 10, 15].map((n) => [n, n]), pit.level, (level) => set({ level })))}
      {line('Weapon skills', `SHORT GUNS, LONG GUNS, ENERGY GUNS and MELEE, all at this level. Each level lets you hit ${HIT}% more often.`, pick('Weapon skills', [0, ...ARM_PRICE].map((_, n) => [n, n || 'none']), pit.arm || 0, (arm) => set({ arm })))}
      {line('Tough', 'The skill a healer teaches', pick('Tough', LIKE.map((_, n) => [n, n || 'none']), pit.plate, (plate) => set({ plate })))}
      {line('Life', '', pick('Life', [[1, '100%'], [0.7, '70%'], [0.4, '40%']], pit.life, (life) => set({ life })))}
      {line('Bag', Object.entries(BAGS[pit.bag][0]).map(([k, n]) => `${n} ${{ cans: 'tinned food', bandage: n > 1 ? 'bandages' : 'bandage', powder: 'blasting powder', filler: 'filler paste' }[k]}`).join(', '), pick('Bag', BAGS.map(([, n], i) => [i, n]), pit.bag, (bag) => set({ bag })))}
    </>}
    {line('Ground', '', pick('Ground', [[false, 'The same every time'], [true, 'A new one every time']], pit.fresh, (fresh) => set({ fresh })))}
    {line('Beside you', 'In the pits and on the road. There are more of them to fight then, or stronger ones.', pick('Beside you', [0, 1, 2, 3].map((n) => [n, n || 'nobody']), pit.crew, (crew) => set({ crew })))}
    {line('On the road to', '', <select aria-label="On the road to" data-testid="pit-to" value={pit.to} onChange={(e) => set({ to: e.target.value })}><option value="">Where it belongs</option>{Object.keys(SETTLEMENTS).map((t) => <option key={t} value={t}>{townName(t)}</option>)}</select>)}
    {go && <Made pit={pit} set={set} go={go} />}
    <p>Esc in a fight has BACK TO THE SANDBOX. Nothing here touches your save.</p>
  </section>;
}

// ---- one that is made up on the spot, the same one for the same number. What is on the page, and what match.js thought of both sides
const LANDS = Object.keys(SETTLEMENTS), madeAt = (pit) => { const r = dice(pit.seed * 101 + 5), to = pit.to || LANDS[Math.floor(r() * LANDS.length)], from = to === 'ember' ? 'brine' : 'ember', { rpg } = whoGoes(pit), x = { ...around({ ...rpg, flags: pit.who === 'flag' ? { [to]: 1 } : rpg.flags }, { from, to }), mates: pit.crew }; return { road: ANYBODY, at: to, seed: pit.seed, plan: plan(x, [], r, { who: pit.who }), name: 'MADE UP ON THE SPOT' }; };
// the same for the jobs in the towns that never run out. Everything that is only there once is done, so anybody can have one
const ALL = Object.fromEntries(Object.keys(JOBS).map((id) => [id, 1])), isWork = (pit) => pit.about !== '', ON = Object.keys(ABOUT);
const workAt = (pit) => { const r = dice(pit.seed * 103 + 9), to = pit.to || LANDS[Math.floor(r() * LANDS.length)], { rpg } = whoGoes(pit), who = SLOTS.filter((by) => personAt(to, by)), by = who[Math.floor(r() * who.length)], s = { ...rpg, bag: {}, location: to, road: { done: ALL } }, q = makeOne(s, to, by, pit.seed, workOf(null), [], pit.about === 'any' ? null : pit.about); return { road: 'job', job: `made:${q.n}`, at: to, seed: q.n, work: { list: { [to]: [q] } }, name: 'A JOB MADE UP ON THE SPOT' }; };
const anyAt = (pit) => (isWork(pit) ? workAt(pit) : madeAt(pit));
function Made({ pit, set, go }) {
  const at = useMemo(() => anyAt(pit), [JSON.stringify(pit)]), M = useMemo(() => { const { own, crew, rpg } = roadSide(at, pit, 'ember'), { you } = youOf(rpg, 'rat', own); you.hp = you.hpMax * goIn(rpg).share; const side = { you, mates: crew.map((m) => m.a) }, m = meeting(rpg, side, rpg.road.on); return m && { m, f: m.F, j: m.job && [askOf(rpg, m.job), afterOf(m.job, 'won'), afterOf(m.job, 'lost')], by: m.job?.who.name, us: gradeOf(you, side.mates), sum: stands(you, side.mates, m.F.foes) }; }, [at]);
  const P = planOf(at.plan || at.work.list[at.at][0].p), num = (v) => v.toFixed(2);
  return <div data-testid="made"><h2>Made up on the spot</h2>
    <div className="sb-line"><b>Number</b><span><input type="number" min="1" max="999999" aria-label="Number" data-testid="made-seed" value={pit.seed} onChange={(e) => set({ seed: Math.min(999999, Math.max(1, Math.floor(+e.target.value) || 1)) })} /><button data-testid="made-other" onClick={() => set({ seed: 1 + Math.floor(Math.random() * 999999) })}>ANOTHER ONE</button><button className="big" data-testid="made-go" onClick={() => go(at)}>GO</button></span><small>The same number is the same fight, as long as nothing else on this page changes.</small></div>
    <div className="sb-line"><b>What</b><span><select aria-label="What" data-testid="made-about" value={pit.about} onChange={(e) => set({ about: e.target.value })}><option value="">Somebody on the road</option><option value="any">A job in a town, any kind</option>{ON.map((k) => <option key={k} value={k}>A job in a town: {inWords(ABOUT[k][0])}</option>)}</select></span></div>
    {!isWork(pit) && <div className="sb-line"><b>Who</b><span><select aria-label="Who" data-testid="made-who" value={pit.who} onChange={(e) => set({ who: e.target.value })}><option value="">Anybody</option>{Object.keys(WHO).map((k) => <option key={k} value={k}>{KINDS_OF[k] || k}</option>)}</select></span></div>}
    {M?.j && <div className="sb-line" data-testid="made-job"><b>{cap(inWords(M.by))}</b><span>{M.j[0]}</span><small>You get: {prizeNames(M.m.T.prize)}. If you win: {M.j[1]} If you lose: {M.j[2]}</small></div>}
    {M && <div className="sb-line" data-testid="made-what"><b>{M.m.title}</b><span>{M.m.text}</span><small>{townName(at.at)}. {M.f.facts.join(' ')} <b>{M.f.stands}.</b> {['how they stand', 'ground', 'weapons', 'why'].map((n, i) => `${n}: ${[P.how, P.ground, P.arms, P.why][i]}`).join(', ')}.<br />It wanted you to win {percent(M.f.goal)} of 100 ({M.f.mood}, and {percent(GOAL[M.f.mood])} is the middle of that), and thinks that you win {percent(M.f.odds)}. You and yours: {num(M.us)} on a scale from nothing (0) to the best there is (1). Your side against theirs: {num(M.sum)}. Level is 0, and more than that is yours.</small></div>}
  </div>;
}

// at: { town, rung, seed }. end(how it went or null, where to next: a fight, or null for the sandbox)
export const whoGoes = (pit) => (pit.mine ? { rpg: loadRpg() } : { rpg: { ...loadRpg(), xp: xpForLevel(pit.level), perks: [], gear: [], legsRidden: 0, bag: BAGS[pit.bag][0], life: { at: pit.life } }, gun: { id: pit.gun, mark: pit.mark }, guns: Object.keys(WEAPONS).filter((id) => id !== pit.gun).map((id) => ({ id, mark: pit.mark })), blow: { id: pit.blow || 'iron', mark: pit.edge || 1 }, plate: LIKE[pit.plate] || 0, arms: Object.fromEntries(ARM_IDS.map((k) => [k, pit.arm || 0])), style: { ...loadStyle(), suit: pit.suit === 'race' ? null : pit.suit, lid: undefined, wear: {} } });
export const quiet = (volume) => (B) => { const A = B.stage.audio, on = A.ensure; A.ensure = (...a) => { const r = on.apply(A, a); if (A.master) A.master.gain.value = 0.5 * volume; return r; }; A.ensure(); };
export function PitFight(props) { return props.at.ops ? <Ops {...props} /> : props.at.hits ? <Hits {...props} who={whoGoes(props.pit)} open={quiet(props.volume)} /> : props.at.finish ? <Finishes {...props} who={whoGoes(props.pit)} open={quiet(props.volume)} /> : props.at.road ? <RoadTrial {...props} /> : <InPit {...props} />; }
function InPit({ at, pit, bike, volume, end }) {
  const [who] = useState(() => whoGoes(pit)), [crew] = useState(() => beside(who.rpg, pit, bike));
  const here = FIGHTS.findIndex((f) => f.town === at.town && f.rung === at.rung), next = FIGHTS[here + 1];
  const tell = (s) => s && { name: FIGHTS[here].R.name, how: s.how === 'won' ? `Won, ${percent(s.life.left)}% life left` : s.how === 'left' ? 'You left' : 'Lost' };
  const { rpg, ...trial } = who, more = [{ name: 'FIGHT AGAIN', to: at }, ...(next ? [{ name: `NEXT: ${next.R.name}`, to: next }] : []), { name: 'BACK TO THE SANDBOX', to: null }];
  return <Suspense fallback={<div className="race-screen" />}><Brawl town={at.town} bikeId={bike} rpg={rpg} trial={{ rung: at.rung, seed: at.seed, ...trial, crew, out: { name: 'BACK TO THE SANDBOX', test: 'pit-out', go: () => end(null, null) }, open: quiet(volume), after: (s) => more.map((m, i) => ({ name: m.name, test: ['pit-again', 'pit-next', 'pit-back'][m.to ? i : 2], go: () => end(tell(s), m.to) })) }} /></Suspense>;
}
// who goes with you: your own riders first if it is your own rider, and then somebody made up
const beside = (rpg, pit, bike) => { const mine = pit.mine ? matesOf(rpg, { career: loadCareer(), arsenal: loadArsenal(), bikeId: bike }) : [], more = RIDERS.filter(([id]) => !mine.some((m) => m.id === id)).map(([id, o]) => mate(id, { ...o, plate: Math.max(o.plate || 0, Math.floor(pit.level / 5)) })); return [...mine, ...more].slice(0, pit.crew); };
// at: { road: which one, at: the town it belongs to, name, seed, plan }
const roadSide = (at, pit, bike) => { const { rpg, ...own } = whoGoes(pit), fixed = ['stand', 'job', 'banner', ANYBODY].includes(at.road), to = fixed ? at.at : pit.to || at.at;
    return { own, crew: beside(rpg, pit, bike), rpg: { ...rpg, scrap: Math.max(60, rpg.scrap || 0), fuel: Math.max(20, rpg.fuel || 0), location: to, ...(at.road === 'banner' && { founded: 1, flags: { ...rpg.flags, [to]: undefined }, freed: { ...rpg.freed, [to]: undefined }, owed: { [to]: { seed: at.seed ?? 7, at: null, life: 1 } } }), road: { on: { id: at.road, seed: at.seed ?? 7, from: to === 'ember' ? 'brine' : 'ember', to, track: null, ...(at.plan && { plan: at.plan }), ...(at.lead && { lead: at.lead }), ...(at.job && { job: at.job }) }, ...(at.work && { work: at.work, done: ALL }) } } }; };
function RoadTrial({ at, pit, bike, volume, end }) {
  const [who] = useState(() => roadSide({ ...at, seed: at.seed ?? 1 + Math.floor(Math.random() * 999999) }, pit, bike)); // other dice every time, as on the road: who has what, and what of it still works
  const more = at.road === ANYBODY || at.work ? [{ name: 'ANOTHER ONE', test: 'pit-other', go: (s) => { const seed = 1 + Math.floor(Math.random() * 999999); end(s, anyAt({ ...pit, seed })); } }] : [];
  const back = () => end(null, null), tell = (s) => s && { name: at.name, how: { won: `Won, ${percent(s.life?.left ?? 1)}% life left`, lost: 'Lost', left: 'You left' }[s.how] || 'You talked' };
  return <Suspense fallback={<div className="race-screen" />}><Road rpg={who.rpg} bikeId={bike} setRpg={() => {}} onDone={back} trial={{ ...who.own, crew: who.crew, out: { name: 'BACK TO THE SANDBOX', test: 'pit-out', go: back }, open: quiet(volume), again: (s) => [{ name: 'AGAIN', test: 'pit-again', go: () => end(tell(s), at) }, ...more.map((m) => ({ ...m, go: () => m.go(tell(s)) })), { name: 'BACK TO THE SANDBOX', test: 'pit-back', go: () => end(tell(s), null) }] }} /></Suspense>;
}
