import React, { useEffect, useMemo, useRef, useState } from 'react';
import { gangOf, ridesLeft } from '../game/siege.js';
import { IDS, POWERS, bannerIn, isGone, owedAt, stateOf, townsOf } from '../game/powers.js';
import { SETTLEMENTS, xpForLevel } from '../game/rpg.js';
import { levelIn, perksOf, textOf, titleOf } from '../game/perks.js';
import { GEAR } from '../game/gear.js';
import { getBike } from '../game/bikes.js';
import { loadCareer } from '../game/career.js';
import { loadProfile } from '../game/profile.js';
import { WEAPONS, UNIQUES, LOST, BIKE_GUNS, isSpare, loadArsenal, lvlOf, sparesOf } from '../game/weapons.js';
import { PARTS, partDeal } from '../game/parts.js';
import { bagCount, bagSize, bagged, ironRoom, leftWith, market } from '../game/barter.js';
import { GOODS } from '../game/goods.js';
import { EVERY, allLearned, does, freePoints, inPoints, mostOf, nameOf } from '../game/skills.js';
import { TALLY, loadTally, perkAhead, perkLevel, perkText, roman } from '../game/tally.js';
import { wares } from '../game/wares.js';
import { TRACKS } from '../game/tracks.js';
import { TOWNSFOLK } from '../game/townTalk.js';
import { askable, FACTION, FOUND_AT, SLOTS, RECRUITS, rankOf, crewOf, crewSlots, canFound, dropRider, restRider, stock, share, lend, plateCost, plateRider, kitOf, flagState, flagCount, TOWNS_ALL, allOurs, joinDeal } from '../game/faction.js';
import { pitNews } from '../game/brawl/pitTalk.js';
import { WEAK, lifeOf, percent } from '../game/life.js';
import { missions, goalOf, pin, rumours, owns, wayTo, levelBrings, flagMission, lostRoad, joinText, both, cap } from '../game/missions.js';
import { opMood, opOf } from '../game/ops.js';
import { PartIcon, gunKind, gunPic } from './Parts.jsx';
import Preview from './Preview.jsx';
import { face, shoot } from './faces.js';
import { loadTowns } from '../game/rider.js';
import { GATE, Ways } from './Arena.jsx';
import { arenaState, bossCount, BOSSES } from '../game/bosses.js';
import { GLYPH } from './glyphs.js';
import { capArt, bannerArt, flagArt } from './cap.js';
import { page, note } from './paper.js';
import { SIGNED } from './Waybill.jsx';
import { play } from './uiSound.js';
import { joined } from '../game/plotBeats.js';
import './ledger.css';
import { tape } from '../game/money.js';

// ---------------------------------------------------------------------------
// The ledger: one book for what to do next, what you carry, who rides with you
// and whose towns they are. It lies over the map or the town. Every page takes
// arrows and Enter, and anything can be tapped; a page gets the arrows first
// (nav.current), and what it does not use turns to the next page.
// ---------------------------------------------------------------------------
export const TABS = [['missions', 'MISSIONS'], ['bag', 'BAG'], ['crew', 'CREW'], ['faction', 'FACTION']];
const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
const trackName = (id) => TRACKS.find((t) => t.id === id)?.name || id;
// 24 x 24: machine, gun on the bike, gun in the hand, letter, rider, talk
const KIND = {
  haul: SIGNED,
  work: 'M12 2l9 5v10l-9 5-9-5V7zM8 9l8 7M16 9l-8 7',
  siege: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v5M12 16v.5',
  boss: GATE,
  bike: 'M9.5 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M22.5 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5.5 16l4-7h6l3 7M9 9H6M15.5 9l-1-3h3M9.5 13h6', gun: 'M3 9h11v5H3zM14 10.5h7M14 12.5h7M8 14v6M4 20h8M6 9V6h5v3', arm: 'M2 7h19v4H12l-1 3H8l-1 6H3l1.5-9H2z', letter: 'M2 5h20v14H2zM2 6l10 8 10-8', crew: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c0-9 16-9 16 0', talk: 'M3 4h18v11H11l-5 5v-5H3zM8 9.5h8', learn: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
};
const Icon = ({ kind, power }) => (power ? <img src={bannerArt(power)} alt="" draggable={false} /> : kind === 'flag' ? <img src={flagArt()} alt="" draggable={false} /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d={KIND[kind]} /></svg>);
const Caps = ({ n, of = 3, label }) => <span className="lg-caps" aria-label={label}>{Array.from({ length: of }, (_, i) => <img key={i} src={capArt()} alt="" className={i < n ? '' : 'off'} />)}</span>;
const Health = ({ v, op, hurt }) => <p className={`lg-life ${op || hurt || v < WEAK ? 'low' : ''}`} data-testid="crew-life"><span>Life</span><i><s style={{ width: `${v * 100}%` }} /></i><b>{op ? 'NEEDS AN OPERATION' : hurt ? 'KNOCKED OUT' : `${percent(v)}%`}</b></p>; // how a rider of yours is, always there
const roll = (i, d, n) => Math.min(n - 1, Math.max(0, i + d));

// the cheapest step of a mission that can be done in this very town, now: no
// use sending somebody to a seller without the parts, or to a gate that is shut
const LAST = ['buy', 'arena', 'plant'];
const hereStep = (m, s) => m.steps.filter((q) => {
  if (q.state === 'done' || q.town !== s.location) return false; if (q.state !== 'next' && LAST.includes(q.key)) return false;
  const d = PARTS[q.key] && partDeal(q.key, s); return !(d && d.left && !d.cost);
}).sort((a, b) => a.effort - b.effort)[0] || null;
const far = (m, s) => (m.next?.town ? wayTo(s.location, m.next.town, s.flags).km : 1e4);
const hereFirst = (l, is) => [...l.filter(is), ...l.filter((x) => !is(x))];

// ---- MISSIONS ------------------------------------------------------------------
function Missions({ rpg, save, nav, narrow }) {
  const own = useMemo(owns, [rpg]), all = useMemo(() => missions(rpg, own), [rpg, own]), hear = useMemo(() => rumours(rpg, own), [rpg, own]), goal = goalOf(rpg, own, all), fights = pitNews(rpg);
  const { local, ours, big, goods, long, list } = useMemo(() => { // what can be done right here comes first, the rest by how far it is
    const local = all.filter((q) => hereStep(q, rpg)).sort((a, b) => hereStep(a, rpg).effort - hereStep(b, rpg).effort), rest = all.filter((q) => !local.includes(q)), near = (l) => l.sort((a, b) => far(a, rpg) - far(b, rpg));
    const ours = rest.filter((q) => ['siege', 'letter', 'crew', 'flag', 'power', 'talk'].includes(q.kind)), long = near(rest.filter((q) => q.kind === 'haul')), big = near(rest.filter((q) => q.kind === 'boss')), goods = near(rest.filter((q) => !ours.includes(q) && q.kind !== 'boss' && q.kind !== 'haul'));
    return { local, ours, big, goods, long, list: [...local, ...ours, ...big, ...long, ...goods] };
  }, [all, rpg]);
  const [at, setAt] = useState(() => (goal?.pinned ? goal.mission.id : (local[0] || goal?.mission)?.id)), i = Math.max(0, list.findIndex((m) => m.id === at)), m = list[i], box = useRef(null);
  const toggle = () => { if (!m) return; play('pick'); save(pin(rpg, m.id)); };
  nav.current = (k) => { if (k === 'u' || k === 'd') { const n = roll(i, k === 'u' ? -1 : 1, list.length); if (n !== i) { play('move'); setAt(list[n].id); } return true; } if (k === 'ok') { toggle(); return true; } return false; };
  useEffect(() => { box.current?.querySelector('.on')?.scrollIntoView({ block: narrow ? 'start' : 'nearest' }); }, [at, narrow]); // on a narrow page its steps unfold underneath
  const pinned = m && rpg.goal === m.id, at1 = m && hereStep(m, rpg), step = at1 || m?.next, way = step?.town ? wayTo(rpg.location, step.town, rpg.flags) : null;
  const sheet = m && (
    <section className="lg-note" key={m.id} data-testid="mission">
      <header>
        {m.kind === 'gun' || m.kind === 'arm' ? <img src={gunPic(m.kind === 'gun' ? `a:${m.item}` : gunKind(m.item), 1, 0.9)} alt="" draggable={false} /> : <i className={`big ${m.kind}`}><Icon kind={m.kind} power={m.power} /></i>}
        <div><h3>{m.name}</h3><p>{m.does}</p></div>
      </header>
      <div className="lg-mid">
        {m.who && <p className="lg-from">{m.what} from {m.who} in {cap(m.town)}, {tape(m.price)}.</p>}
        <ol className={m.any ? 'any' : ''}>{m.steps.map((q, n) => <li key={q.key || n} className={`${q.state} ${q === at1 ? 'here' : ''}`}><b>{q.text}{q === at1 && <em>HERE</em>}</b>{q.note && q.state !== 'done' && <span>{q.note}</span>}</li>)}</ol>
        {way && <p className="lg-way">{way.first ? `${way.free ? `By fast travel to ${cap(way.roads[way.free - 1].dest)}` : 'How to get there'}${way.roads[way.free] ? `${way.free ? ', then ' : ': '}${way.roads.length - way.free > 1 ? `${way.roads.length - way.free} roads, first ` : ''}${trackName(way.roads[way.free].trackId)} to ${cap(way.roads[way.free].dest)}` : ''}.` : step.ride ? `You are in the right town. The road is ${trackName(step.ride.trackId)}.` : 'You are in the right town.'}</p>}
      </div>
      <button className={`lg-act ${pinned ? '' : 'hot'}`} onClick={press(toggle)} data-testid="pin">{pinned ? 'REMOVE THE PIN' : 'PIN TO THE MAP'}</button>
    </section>
  );
  const group = (title, rows) => rows.length > 0 && <React.Fragment key={title}><h4>{title}</h4>{rows.map((q) => (
    <React.Fragment key={q.id}>
      <button className={`lg-row ${q === m ? 'on' : ''} ${rpg.goal === q.id ? 'pinned' : ''}`} onClick={press(() => { if (q !== m) { play('move'); setAt(q.id); } })} data-testid={`mission-${q.id}`}>
        <i><Icon kind={q.kind} power={q.power} /></i><b>{q.name}<small>{(hereStep(q, rpg) || q.next)?.text}</small></b>
        {rpg.goal === q.id ? <em className="pin">PINNED</em> : q.kind === 'flag' ? <Ways f={q.state} /> : q.pays ? <em><small>pays </small>{q.pays}</em> : q.price ? <em>{q.price}<small> tape</small></em> : null}
      </button>
      {narrow && q === m && sheet}
    </React.Fragment>
  ))}</React.Fragment>;
  return (
    <div className="lg-two">
      <div className="lg-list" ref={box}>
        {group(`HERE IN ${SETTLEMENTS[rpg.location].name}`, local)}{!local.length && list.length > 0 && <><h4>HERE IN {SETTLEMENTS[rpg.location].name}</h4><p className="lg-none">None of your open missions can be done in this town.</p></>}
        {group('ON THE ROAD', ours)}{group(big.length > 1 ? 'ARENAS WITH A BOSS TO BEAT' : 'AN ARENA WITH A BOSS TO BEAT', big)}{group('LONG HAULS', long)}{group('PARTS THAT BUILDERS NEED', goods)}
        {hear.length > 0 && <div className="lg-hear"><h4>RUMOURS</h4>{hear.slice(0, 3).map((q) => <p key={q.id}>{q.text}</p>)}{hear.length > 3 && <p className="more">And {hear.length - 3} more, which you will learn about when you talk to people.</p>}</div>}
        {fights.length > 0 && <div className="lg-hear"><h4>THE PIT</h4>{fights.map((q) => <p key={q.id} data-testid={q.id}>{q.text}</p>)}</div>}
        {!list.length && <p className="lg-none">You have done everything there is to do here. The roads stay open, and you can ride on as long as you like.</p>}
      </div>
      {!narrow && sheet}
    </div>
  );
}

// ---- BAG ------------------------------------------------------------------------
function Bag({ rpg, nav, ctx }) {
  const me = useMemo(loadCareer, []), tally = useMemo(loadTally, []), box = useRef(null), all = wares(rpg, ctx.career.bikes, ctx.arsenal.mounts, ctx.arsenal.owned), a = ctx.arsenal;
  nav.current = (k) => { if (k === 'u' || k === 'd') { box.current?.scrollBy({ top: k === 'u' ? -90 : 90 }); return true; } return k === 'ok'; };
  const mineHere = (w) => +(w.known && w.town === rpg.location);
  const parts = Object.keys(PARTS).filter((id) => rpg.parts?.[id]).map((id) => [id, all.find((w) => w.id === PARTS[id].for)]).filter(([, w]) => w && !w.own && !w.sold).sort(([, a], [, b]) => mineHere(b) - mineHere(a)); // built in: gone from the bag
  const goods = hereFirst(bagged(rpg), ([id]) => market(id, rpg).dear.includes(rpg.location)), left = hereFirst(leftWith(rpg, ctx), (q) => q.town === rpg.location);
  const hands = (q) => { const l = [q.you && 'you', ...q.crew.map((id) => cap(RECRUITS[id].name))].filter(Boolean); return q.n < 2 ? (q.you ? 'in use' : l.length ? `with ${l[0]}` : '') : [l.length && `with ${both(l)}`, q.free && `${q.free} spare`].filter(Boolean).join(', '); };
  const things = (slot, ids, name, mk, kind) => ids.map((id) => { const q = share(rpg, slot, id, ctx), w = hands(q); return <li key={id} className={w ? 'used' : ''} data-testid={`own-${slot}-${id}`}>{kind && <img src={gunPic(kind(id), Math.max(1, mk(id)), 0.9)} alt="" draggable={false} />}<b>{name(id)}{q.n > 1 && ` ×${q.n}`}</b><small>{mk(id) ? `MK${mk(id)}` : ''}{(w || isSpare(id)) && <u>{w || 'spare'}</u>}</small></li>; });
  const plain = (id) => id.replace(/^spare:/, ''), hand = Object.keys(a.owned).filter((id) => a.owned[id] && WEAPONS[id]), iron = Object.keys(a.owned).filter((id) => a.owned[id] && (UNIQUES[id] || LOST[id])), rack = Object.keys(a.mounts).filter((id) => a.mounts[id] && BIKE_GUNS[id]);
  return (
    <div className="lg-bag" ref={box}>
      <section className="lg-purse"><div><b>{rpg.scrap}</b><span>tape</span></div><div><b>{rpg.fuel}<small> of {rpg.fuelMax}</small></b><span>fuel</span></div></section>
      <section className="wide"><h4>PARTS</h4>
        {parts.length ? <ul className="lg-parts round">{parts.map(([id, w]) => <li key={id} data-testid={`bag-${id}`}><Preview still thing={`part:${id}`}><PartIcon id={id} /></Preview><b>{PARTS[id].name}</b><small>{w.known ? `For ${w.name}. ${cap(w.who.name)} in ${cap(w.town)} is waiting.` : 'No builder has asked for it yet.'}</small></li>)}</ul> : <p className="lg-none">You carry no parts. The people who build bikes and guns tell you which parts they need.</p>}
      </section>
      <section className="all"><h4>GOODS FOR BARTER <small data-testid="bag-room">{bagCount(rpg, a)} of {bagSize(rpg)} places{ironRoom(rpg, a) > 0 && `, ${ironRoom(rpg, a)} of them for spare guns`}</small></h4>{goods.length ? <ul className="lg-parts three">{goods.map(([id, n]) => { const m = market(id, rpg); return <li key={id} data-testid={`bag-${id}`}><svg viewBox="0 0 64 64" aria-hidden="true"><path d={GOODS[id].glyph} /></svg><b>{GOODS[id].name}{n > 1 && ` ×${n}`}</b><small>{GOODS[id].care ? GOODS[id].text : m.dear.length ? `They pay more in ${both(m.dear.map(cap))}.` : m.cheap.length ? `It is cheap in ${both(m.cheap.map(cap))}, so sell it in another town.` : 'Some towns pay more for it than others.'}</small></li>; })}</ul> : <p className="lg-none">You carry no goods. You can barter with everybody in a town. Buy goods where there are many of them, and sell them where they are missing.</p>}</section>
      {left.length > 0 && <section className="all"><h4>WHAT YOU HAVE SOLD</h4><ul className="lg-parts three plain">{left.map((q) => <li key={q.key + q.who.id} data-testid={`left-${q.key}`}><b>{q.name}{q.lvl > 1 && ` MK${q.lvl}`}{q.n > 1 && ` ×${q.n}`}</b><small>{cap(q.who.name)} in {cap(q.town)} has {q.n > 1 ? 'them' : 'it'}. {tape(q.price)} and {q.n > 1 ? 'one of the two' : 'it'} is yours again.</small></li>)}</ul></section>}
      <section><h4>BIKES</h4><ul className="lg-things">{things('bike', ctx.career.bikes, (id) => getBike(id).name, () => 0)}</ul></section>
      <section><h4>GUNS</h4><ul className="lg-things">{things('gun', hand.flatMap((id) => (sparesOf(id, a).length ? [id, `spare:${id}`] : [id])), (id) => WEAPONS[plain(id)].name, (id) => (isSpare(id) ? sparesOf(id, a)[0] : a.owned[id]), (id) => gunKind(plain(id)))}</ul></section>
      <section><h4>RELICS</h4>{iron.length ? <ul className="lg-things">{things('gun', iron, (id) => (UNIQUES[id] || LOST[id]).name, (id) => lvlOf(a.owned[id]), gunKind)}</ul> : <p className="lg-none">You have none yet. People give them as pay for hard work, and a few builders in the south make them.</p>}</section>
      <section><h4>BIKE GUNS</h4>{rack.length ? <ul className="lg-things">{things('mount', rack, (id) => BIKE_GUNS[id].name, (id) => a.mounts[id], (id) => `a:${id}`)}</ul> : <p className="lg-none">You have none yet.</p>}</section>
      <section className="all" data-testid="bag-tally"><h4>WHAT YOU HAVE SHOT DOWN</h4><ul className="lg-parts three plain">{Object.entries(TALLY).map(([k, t]) => { const n = tally[k], l = perkLevel(k, n), next = perkAhead(k, n); return <li key={k}><b>{t.label.toUpperCase()} {n}</b><small>{l > 0 && `${t.perk} ${roman(l)}: ${perkText(k, l)}. `}{next ? `${l ? 'The next step comes' : `${t.perk}, ${perkText(k, 1)},`} at ${next}.` : 'This is the highest step.'}</small></li>; })}</ul></section>
      <section className="all" data-testid="bag-skills"><h4>YOUR SKILLS</h4><ul className="lg-parts three plain">{EVERY.map((k) => <li key={k}><b>{nameOf(k)} {me.skills[k]} of {mostOf(k)}</b><small>{does(k, me.skills[k])}</small></li>)}</ul><p className="lg-none">{allLearned(me) ? 'You have learned everything.' : `You have ${inPoints(freePoints(me, rpg.xp))}. A healer in any town teaches you a skill for them, and every new level brings more.`}</p></section>
      {rpg.perks.length + rpg.gear.length > 0 && <section className="all"><h4>YOUR PERKS AND GEAR</h4><ul className="lg-parts three">{perksOf(rpg).map((id) => { const l = levelIn(rpg, id); return <li key={id}><svg viewBox="0 0 64 64" aria-hidden="true"><path d={GLYPH[id]} /></svg><b>{titleOf(id, l)}</b><small>{textOf(id, l)}</small></li>; })}{rpg.gear.filter((id) => GEAR[id]).map((id) => <li key={id}><svg viewBox="0 0 64 64" aria-hidden="true"><path d={GEAR[id].glyph} /></svg><b>{GEAR[id].name}</b><small>{GEAR[id].does}</small></li>)}</ul></section>}
    </div>
  );
}

// ---- CREW -------------------------------------------------------------------------
const SLOT = [['bike', 'BIKE'], ['gun', 'GUN'], ['mount', 'BIKE GUN'], ['plate', 'ARMOUR']];
const TEA = { pitch: 'There is a lot I want to put right. Tell me where we begin.', gone: 'Thank you for the time in your crew.' };
const quote = (id) => Object.values(TOWNSFOLK[RECRUITS[id].town] || {}).find((p) => p?.id === id)?.join || TEA;
const soon = (rpg) => (canFound(rpg) ? 'There is a letter for you on the map. Read it first, and you can start a faction.' : `When you reach level ${FOUND_AT}, a letter comes for you. With it you can start a faction and take riders into your crew.`);

function Crew({ rpg, save, nav, ctx }) {
  const crew = crewOf(rpg), slots = crewSlots(rpg), [at, setAt] = useState([0, 0]), [open, setOpen] = useState(null), [sure, setSure] = useState(null), [, redraw] = useState(0), box = useRef(null);
  useEffect(() => { let off = false; const t = setTimeout(() => { loadTowns().then(() => { if (!off && shoot(crew.map((m) => m.id))) redraw((n) => n + 1); }).catch(() => {}); }, 60); return () => { off = true; clearTimeout(t); }; }, [crew.length]);
  const c = Math.min(at[0], Math.max(0, crew.length - 1)), r = at[1], m = crew[c], go = (a, b) => { play('move'); setSure(null); setAt([a, b]); };
  const picks = (who, slot) => [{ id: null, name: slot === 'bike' ? getBike(RECRUITS[who.id].bike).name : slot === 'gun' ? 'PISTOL' : 'NOTHING', own: true }, ...stock(rpg, slot, ctx).filter((q) => !(slot === 'gun' && q.id === 'pistol'))];
  const now = (who, slot) => (who[slot] && share(rpg, slot, who[slot], ctx).crew.includes(who.id) ? who[slot] : null), stuck = (q) => !q.own && q.n < 2 && q.you; // the only one, and it is under you or in your hand
  const has = (q, who) => { if (q.own) return open.slot === 'mount' ? 'no bike gun' : 'their own'; if (stuck(q)) return 'you are using it'; if (q.crew.includes(who.id)) return q.n > 1 ? `has one of ${q.n}` : 'has it now'; if (q.free) return q.n > 1 ? `${q.free} of ${q.n} free` : 'free'; const from = cap(RECRUITS[q.crew.at(-1)].name); return q.n > 1 ? `none free, ${from} has the last one` : `${from} has it`; };
  const start = (who, slot) => {
    if (slot === 'plate') { const s = plateRider(rpg, who.id); play(s ? 'launch' : 'back'); if (s) save(s); return; }
    const list = picks(who, slot); play('pick'); setOpen({ id: who.id, slot, i: Math.max(0, list.findIndex((q) => q.id === now(who, slot))) });
  };
  const give = (q) => { const s = stuck(q) ? null : lend(rpg, open.id, open.slot, q.id, ctx); play(s ? 'pick' : 'back'); if (s) { save(s); setOpen(null); } };
  const rest = (who) => { play('pick'); save(restRider(rpg, who.id, !who.rest)); }, drop = (who) => { if (sure !== who.id) { play('move'); setSure(who.id); return; } play('back'); setSure(null); setAt([0, 0]); save(dropRider(rpg, who.id)); };
  nav.current = (k) => {
    if (open) { const list = picks(crew.find((q) => q.id === open.id), open.slot); if (k === 'esc' || k === 'l') { play('back'); setOpen(null); } else if (k === 'ok') give(list[open.i]); else if (k === 'u' || k === 'd') { play('move'); setOpen({ ...open, i: (open.i + (k === 'u' ? -1 : 1) + list.length) % list.length }); } return true; }
    if (!m) return k !== 'l' && k !== 'r' && k !== 'esc';
    if (k === 'u' || k === 'd') { const n = roll(r, k === 'u' ? -1 : 1, 6); if (n !== r) go(c, n); return true; }
    if (k === 'l' || k === 'r') { const n = c + (k === 'l' ? -1 : 1); if (n < 0 || n >= crew.length) return false; go(n, r); return true; }
    if (k === 'ok') { if (r < 4) start(m, SLOT[r][0]); else if (r === 4) rest(m); else drop(m); return true; }
    if (k === 'esc' && sure) { setSure(null); return true; } return false;
  };
  useEffect(() => { box.current?.querySelector('.lg-pick .on, .lg-slot.on, .lg-foot .on')?.scrollIntoView({ block: 'nearest' }); }, [at, open?.i]);
  if (!rpg.founded) return <p className="lg-lone" data-testid="crew-soon">{soon(rpg)}</p>;
  const free = Object.keys(RECRUITS).filter((id) => !crew.some((q) => q.id === id) && (RECRUITS[id].power ? askable(rpg, id) : rpg.met?.[id])).map((id) => joinText(id, rpg)).sort((a, b) => a.effort - b.effort);
  const lifeIn = (who) => lifeOf(rpg).fit[who.id] ?? 1; // what a fight on foot has left them with
  return (
    <div className="lg-crew" ref={box}>
      {crew.map((who, n) => {
        const kit = kitOf(rpg, who, ctx), sorry = quote(who.id)?.gone;
        return (
          <section key={who.id} className={`lg-man ${n === c ? 'on' : ''} ${who.rest || who.hurt || opOf(who) ? 'home' : ''}`} data-testid={`crew-${who.id}`}>
            <header>
              <div className="lg-face">{face(who.id) && <img src={face(who.id)} alt={who.name} draggable={false} />}</div>
              <div><h3>{who.name}</h3><p className="tag">{'★'.repeat(who.stars)}<s>{'★'.repeat(5 - who.stars)}</s> {who.tag}</p>
                <p className="trust">Trust <Caps n={who.trust} label={`trust ${who.trust} of 3`} /></p>
                <p className="record">{who.rides} {who.rides === 1 ? 'ride' : 'rides'}, {who.wins} won</p><Health v={opOf(who) || who.hurt ? 0 : lifeIn(who)} op={!!opOf(who)} hurt={who.hurt > 0} /></div>
            </header>
            <p className={`mood ${who.hurt || opOf(who) ? 'bad' : who.trust === 1 || who.rest ? '' : 'talk'}`}>{opOf(who) ? (sure === who.id ? `Then somebody else pays for the operation. If you want them back later, it costs ${tape(joinDeal(who.id, dropRider(rpg, who.id)).cost)}.` : opMood(opOf(who))) : who.hurt ? `Hurt. Cannot ride for ${who.hurt} more ${who.hurt === 1 ? 'ride' : 'rides'}.` : who.trust === 1 ? 'You have hit them too often. If you hit them once more, they leave.' : who.rest ? 'Stays at home on the next ride.' : sorry}</p>
            {SLOT.map(([slot, label], k) => {
              const cost = plateCost(who), mine = slot !== 'plate' && now(who, slot), away = slot !== 'plate' && who[slot] && !mine;
              return (
                <button key={slot} className={`lg-slot ${n === c && r === k ? 'on' : ''} ${mine ? 'lent' : ''} ${slot === 'plate' && (cost == null || rpg.scrap < cost) ? 'poor' : ''}`} onClick={press(() => { setSure(null); setAt([n, k]); start(who, slot); })} data-testid={`slot-${who.id}-${slot}`}>
                  <small>{label}</small>
                  {slot === 'plate' ? <><b className="lg-pips">{[1, 2, 3].map((v) => <i key={v} className={v <= who.plate ? 'on' : ''} />)}</b><span>{cost == null ? 'the best there is' : `the next step, ${tape(cost)}`}</span></>
                    : <><b>{slot === 'bike' ? getBike(kit.bike).name : slot === 'gun' ? stock(rpg, 'gun', ctx).find((q) => q.id === mine)?.name || 'PISTOL' : mine ? BIKE_GUNS[mine].name : 'NOTHING'}</b><span>{away ? (share(rpg, slot, who[slot], ctx).n > 1 ? 'you are using the last one' : 'you took it back') : mine ? 'lent by you' : slot === 'mount' ? '' : 'their own'}</span></>}
                </button>
              );
            })}
            <div className="lg-foot">
              <button className={n === c && r === 4 ? 'on' : ''} onClick={press(() => { setAt([n, 4]); setSure(null); rest(who); })} data-testid={`rest-${who.id}`}>{who.rest ? 'BRING ALONG' : 'LEAVE AT HOME'}</button>
              <button className={`${n === c && r === 5 ? 'on' : ''} ${sure === who.id ? 'sure' : ''}`} onClick={press(() => { setAt([n, 5]); drop(who); })} data-testid={`drop-${who.id}`}>{sure === who.id ? 'PRESS AGAIN TO CONFIRM' : 'SEND AWAY'}</button>
            </div>
            {open?.id === who.id && (
              <div className="lg-pick" data-testid="lend">
                <h4>{SLOT.find((q) => q[0] === open.slot)[1]} FOR {who.name}<button onClick={press(() => { play('back'); setOpen(null); })} aria-label="Close">×</button></h4>
                <p>While you lend something, you cannot use it yourself, unless you have more than one. {open.slot === 'gun' ? 'You get spare guns from the people you beat in fights.' : 'The copy machine in Tomorrow makes copies.'}</p>
                <div>{picks(who, open.slot).map((q, k) => <button key={q.id || 'own'} className={`${k === open.i ? 'on' : ''} ${stuck(q) ? 'no' : ''}`} onClick={press(() => give(q))} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && k !== open.i) setOpen({ ...open, i: k }); }} data-testid={`lend-${q.id || 'own'}`}><b>{q.name}{q.lvl > 1 && ` MK${q.lvl}`}</b><span>{q.spare && 'spare, '}{has(q, who)}</span></button>)}</div>
              </div>
            )}
          </section>
        );
      })}
      {Array.from({ length: SLOTS.length - crew.length }, (_, k) => crew.length + k).map((n) => (
        <section key={n} className="lg-man empty" data-testid={`empty-${n}`}>
          {n < slots ? <><h3>A FREE PLACE IN YOUR CREW</h3>{n === crew.length ? free.length ? <><p>Riders who might join you:</p><ul>{free.slice(0, 4).map((q) => <li key={q.key}><b>{q.text}</b>{q.note}</li>)}</ul></> : <p>Talk to people in the towns. Some of them are riders who are looking for a crew.</p> : <p>One more place is free as well.</p>}</> : <><h3>LEVEL {SLOTS[n]}</h3><p>From this level on you can take one more rider into your crew.</p></>}
        </section>
      ))}
    </div>
  );
}

// ---- FACTION --------------------------------------------------------------------------
function Faction({ rpg, save, nav, onEnding }) {
  const rank = rankOf(rpg.xp, rpg.ended), up = rank.next, towns = Object.keys(SETTLEMENTS), [at, setAt] = useState(() => Math.max(0, towns.indexOf(/^flag:/.test(rpg.goal || '') ? rpg.goal.slice(5) : rpg.location))), grid = useRef(null);
  const town = towns[at], f = flagState(rpg, town), done = allOurs(rpg), pinned = rpg.goal === `flag:${town}`, next = rank.level + 1, floor = xpForLevel(rank.level), top = xpForLevel(next);
  const toggle = () => { if (f.flag) { play('back'); return; } play('pick'); save(pin(rpg, `flag:${town}`)); };
  nav.current = (k) => {
    if (!rpg.founded) return k === 'ok' || k === 'u' || k === 'd'; const cols = getComputedStyle(grid.current).gridTemplateColumns.split(' ').length, d = { u: -cols, d: cols, l: -1, r: 1 }[k];
    if (k === 'ok') { toggle(); return true; } if (!d) return false; if ((k === 'l' && at % cols === 0) || (k === 'r' && (at % cols === cols - 1 || at === towns.length - 1))) return false;
    const n = at + d; if (n >= 0 && n < towns.length) { play('move'); setAt(n); } return true;
  };
  useEffect(() => { grid.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const bar = <section className="lg-rank"><div><h3>{rank.name}</h3><span>level {rank.level}</span></div><i><u style={{ width: `${Math.round((100 * (rpg.xp - floor)) / (top - floor))}%` }} /></i><p>{top - rpg.xp} XP to level {next}. {levelBrings(next, rpg)}.{up && up.level === next ? ` Your rank will then be ${cap(up.name)}.` : up ? ` From level ${up.level} on your rank is ${cap(up.name)}.` : ''}</p></section>;
  if (!rpg.founded) return <div className="lg-fac">{bar}<p className="lg-lone" data-testid="faction-soon">{soon(rpg)}</p></div>;
  const m = f.flag ? null : flagMission(town, rpg), pit = arenaState(rpg, town), gone = lostRoad(rpg, town);
  return (
    <div className="lg-fac">
      <div className="lg-side">
        <section className="lg-name"><img src={flagArt()} alt="" /><div><h3>{FACTION.name}</h3><p>{flagCount(rpg)} of {TOWNS_ALL()} towns<br />{bossCount(rpg)} of {Object.keys(BOSSES).length} bosses beaten<br /><span data-testid="fac-net">{joined(rpg).length} {joined(rpg).length === 1 ? 'road' : 'roads'} joined by the mycelium</span></p></div></section>
        {bar}
        <section className="lg-foes" data-testid="foes"><h4>HOSTILE FACTIONS</h4>{IDS.map((id) => { const q = stateOf(rpg, id), P = POWERS[id], t = townsOf(rpg, id); return <p key={id} className={isGone(rpg, id) ? 'gone' : ''}><img src={bannerArt(id)} alt="" /><span><b>{P.name}</b> {isGone(rpg, id) ? 'Beaten, and gone for good.' : `${t.length ? `Their banner flies over ${t.map(cap).join(', ')}.` : 'They hold no towns.'} ${q.on ? `${q.step} of ${P.jobs.length} contracts done.` : `${cap(P.from.name)} in ${cap(P.from.town)} knows how to stop them.`}`}</span></p>; })}</section>
        <section className="lg-gives"><h4>WHAT A FLAG GIVES YOU</h4><p>The mettacap under it joins the town to its neighbours. Fuel and the healer are free, all prices are a quarter lower, and you get 3 tape for every ride. Fast travel works between your towns.</p>{rpg.ended ? <p data-testid="after">You held every town on the map. From time to time a gang attacks one of them. Come first on any road into it before the time is up, or you lose the flag.{rpg.held ? ` You have stopped ${rpg.held} attacks so far.` : ''}</p> : <p>With all {TOWNS_ALL()} flags no town is alone any more, and you get gold paint and the highest rank.</p>}{(done || rpg.ended > 0) && <button className="lg-act hot" onClick={press(() => { play('pick'); onEnding?.(); })} data-testid="ending-open">READ THE LAST LETTER</button>}</section>
      </div>
      <div className="lg-side">
        <div className="lg-towns" ref={grid}>
          {towns.map((t, i) => { const q = flagState(rpg, t); return <button key={t} className={`${i === at ? 'on' : ''} ${q.flag ? 'ours' : ''} ${q.ready ? 'ready' : ''}`} onClick={press(() => { if (i !== at) { play('move'); setAt(i); } })} data-testid={`fac-${t}`}><b>{SETTLEMENTS[t].name}</b>{!(q.flag && q.boss) && <Ways f={q} />}{q.flag ? <img src={flagArt()} alt="ours" /> : bannerIn(rpg, t) && <img src={bannerArt(bannerIn(rpg, t))} alt={POWERS[bannerIn(rpg, t)].name} />}</button>; })}
        </div>
        <section className="lg-town" key={town} data-testid="fac-town">
          <h3>{SETTLEMENTS[town].name}</h3><Ways f={f} words />
          {f.flag && rpg.siege?.town === town ? <p className="alarm">{gangOf(rpg).name} are going to attack this town: {ridesLeft(rpg.siege.left)}. Come first on any road into {cap(town)}.</p> : f.flag ? <p>This town is yours. Fuel and the healer are free here.</p> : (
            <>{f.held && <p className="alarm" data-testid="fac-held">{POWERS[f.held].name} hold this town. {owedAt(rpg, town) ? <>You have won the race for {cap(town)}. Go there and fight for the banner on foot.</> : <>First win the banner race on any road to {cap(town)}. Then fight the people who guard the banner.</>}</p>}<p>Each road has its own contract, in the town where it starts. Take it and come first yourself. If you ride away from here, you win the road for the town at the other end.</p><ul>{f.legs.map((l) => <li key={l.trackId} className={l.won ? 'won' : ''}>{trackName(l.trackId)}, from {cap(l.from)}<span>{l.won ? 'won' : l.trackId === gone?.trackId ? 'lost again' : 'not won yet'}</span></li>)}</ul>
              {f.ready ? <p>Go there and plant your flag.</p> : null}
              {m && <button className={`lg-act ${pinned ? '' : 'hot'}`} onClick={press(toggle)} data-testid="pin-town">{pinned ? 'REMOVE THE PIN' : 'PIN TO THE MAP'}</button>}</>
          )}
          <p className={`pit ${pit.state}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={GATE} /></svg>{pit.state === 'shut' ? 'The arena opens when you have won every road into the town.' : pit.state === 'open' ? `The arena is open. The boss is ${pit.boss.name}.` : `${pit.boss.name} is beaten.`}</p>
        </section>
      </div>
    </div>
  );
}

const narrowNow = () => matchMedia('(max-aspect-ratio: 9/10)').matches;
export default function Ledger({ rpg, save, tab = 'missions', back = 'MAP', onTab, onClose, onEnding }) {
  const nav = useRef(null), [narrow, setNarrow] = useState(narrowNow), i = TABS.findIndex((t) => t[0] === tab), keys = useRef(null);
  const ctx = useMemo(() => ({ career: loadCareer(), arsenal: loadArsenal(), bikeId: loadProfile().bike }), [rpg]);
  const turn = (d) => { play('pick'); onTab(TABS[(i + d + TABS.length) % TABS.length][0]); };
  keys.current = (e) => {
    const c = e.key.length === 1 ? e.key.toLowerCase() : e.key, k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'ok', Escape: 'esc', Backspace: 'esc' }[c];
    if (TABS[+c - 1]) { e.preventDefault(); if (TABS[+c - 1][0] !== tab) { play('pick'); onTab(TABS[+c - 1][0]); } return; }
    if (c === 'l' || c === 'p') { if (!e.repeat) onClose(); return; }
    if (!k || (k === 'ok' && (e.repeat || document.activeElement?.matches?.('.lg button:focus-visible')))) return;
    e.preventDefault(); if (nav.current?.(k)) return; if (k === 'l' || k === 'r') turn(k === 'l' ? -1 : 1); else if (k === 'esc' && !e.repeat) onClose();
  };
  useEffect(() => { // while the book is open, no key reaches what is underneath
    const f = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); keys.current(e); }, w = () => setNarrow(narrowNow());
    window.addEventListener('keydown', f, true); window.addEventListener('resize', w); return () => { window.removeEventListener('keydown', f, true); window.removeEventListener('resize', w); };
  }, []);
  const Page = { missions: Missions, bag: Bag, crew: Crew, faction: Faction }[tab];
  return (
    <div className="lg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="ledger" style={{ '--page': page(), '--note': note() }}>
      <div className="lg-in">
        <header className="lg-top">
          <nav>{TABS.map(([id, name], n) => <button key={id} className={id === tab ? 'on' : ''} onClick={press(() => { if (id !== tab) { play('pick'); onTab(id); } })} data-testid={`ledger-${id}`}><i>{n + 1}</i>{name}</button>)}</nav>
          <button className="lg-back" onClick={press(onClose)} data-testid="ledger-close">{back}<i>×</i></button>
        </header>
        <div className={`lg-page ${tab}`}><Page key={tab} rpg={rpg} save={save} nav={nav} ctx={ctx} narrow={narrow} onEnding={onEnding} /></div>
        <footer className="lg-keys"><span><b>1 2 3 4</b>or <b>←→</b>Page</span><span><b>↑↓</b>{tab === 'bag' ? 'Scroll' : 'Select'}</span>{tab !== 'bag' && <span><b>ENTER</b>{tab === 'crew' ? 'Change' : 'Pin or unpin'}</span>}<span><b>ESC</b>{back === 'MAP' ? 'Map' : 'Town'}</span></footer>
      </div>
    </div>
  );
}
