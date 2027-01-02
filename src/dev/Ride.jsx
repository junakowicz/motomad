import React, { Suspense, lazy, useMemo, useState } from 'react';
import { BIKES, getBike } from '../game/bikes.js';
import { ON_BIKE, UPGRADES, applyUpgrades, loadCareer, ownsBike, topOf } from '../game/career.js';
import { loadArsenal } from '../game/weapons.js';
import { lineup } from '../game/faction.js';
import { AREA, areaOf, behindThem, outgrown, ridesAt } from '../game/regions.js';
import { ROADS, SETTLEMENTS, loadRpg, perkMods } from '../game/rpg.js';
import { loadSettings } from '../game/settings.js';
import { TRACKS } from '../game/tracks.js';
import { formatTime } from '../game/Game.js';
import { RoadBadge, rideHere } from '../ui/PickBike.jsx';
import BikeBars from '../ui/BikeBars.jsx';
import { useUntouched } from './untouched.js';

// Any road of the map, in either direction, on any bike with any upgrades. It is the real race (ui/RaceScreen.jsx) with the
// upgrades from this page in place of the ones in your garage, and it saves nothing.
const Race = lazy(() => import('../ui/RaceScreen.jsx'));
const cap = (t) => t.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()), townName = (t) => cap(SETTLEMENTS[t].name);
const LEVELS = Array.from({ length: topOf('engine') + 1 }, (_, n) => [n, n || 'none']), all = (n) => Object.fromEntries(ON_BIKE.map((k) => [k, n]));
const WORK = { engine: 'Engine', tires: 'Tyres', brakes: 'Brakes' };
export const RIDE = { road: ROADS[0].trackId, back: false, up: all(0), rivals: 'hard', rain: false, plain: false };
const KINDS = [['hard', 'Race for the road'], ['job', 'Ordinary ride'], ['none', 'Nobody']];
const BY_AREA = [...new Set(BIKES.map((b) => (b.town ? areaOf(b.town) : 0)))].sort((a, b) => a - b).map((a) => [a ? `Sold in area ${a}` : 'You start with it', BIKES.filter((b) => (b.town ? areaOf(b.town) : 0) === a)]);
const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`, work = (up) => (ON_BIKE.every((k) => up[k] === up.engine) ? (up.engine ? `all upgrades at ${up.engine}` : 'no upgrades') : ON_BIKE.map((k) => `${WORK[k].toLowerCase()} ${up[k]}`).join(', '));

// what is chosen -> the road with its two ends, and the rider as the race wants to have them. The bike is the only one they own, so it is also what the rivals go by
const wayOf = (ride) => { const R = ROADS.find((r) => r.trackId === ride.road) || ROADS[0]; return { R, def: TRACKS.find((t) => t.id === R.trackId), from: ride.back ? R.b : R.a, to: ride.back ? R.a : R.b }; };
function riderOf(ride, bike) {
  const c = loadCareer(), s = loadRpg();
  return { career: { ...c, bikes: [bike], tuned: { ...c.tuned, [bike]: { ...ride.up } }, ...(ride.plain && { skills: Object.fromEntries(Object.keys(c.skills).map((k) => [k, 0])) }) }, mods: ride.plain ? null : perkMods(s.perks, s.gear), s };
}

export function RideList({ ride, set, go, past, verdict, mood }) {
  return <><p>Press a direction and you ride there, with what is chosen on the right. Click a name to choose the road first.</p>
    <ul>{ROADS.map((r) => { const d = TRACKS.find((t) => t.id === r.trackId), note = `look ride ${r.trackId}`, last = past.find((q) => q.road === r.trackId), on = ride.road === r.trackId; return (
      <li key={r.trackId} className={`sb-row ${mood(note)} ${on ? 'is-shown' : ''}`} data-testid={`ride-${r.trackId}`}>
        <button className="sb-name" style={{ '--tint': d.surface === 'dirt' ? '#a8692f' : '#7d8790' }} aria-pressed={on} onClick={() => set({ road: r.trackId })}><b>{d.name}</b><small>{townName(r.a)} (area {AREA[r.a]}) and {townName(r.b)} (area {AREA[r.b]}). {d.surface === 'dirt' ? 'Dirt' : 'Asphalt'}, {r.km} km{last && <em>. {last.how}</em>}</small></button>
        <span className="sb-play">{[false, true].map((back) => <button key={String(back)} className={on && ride.back === back ? 'on' : ''} data-testid={`ride-${r.trackId}-${back ? r.a : r.b}`} onClick={() => { const o = { road: r.trackId, back }; set(o); go(o); }}>TO {SETTLEMENTS[back ? r.a : r.b].name}</button>)}</span>{verdict(note, 'what is wrong with this road?')}
      </li>); })}</ul></>;
}

export function RideStage({ ride, set, go, past, pick, bike, setBike }) {
  const { R, def, from, to } = wayOf(ride), b = getBike(bike), hard = ride.rivals === 'hard', line = (label, what, kids) => <div className="sb-line"><b>{label}</b><span>{kids}</span>{what && <small>{what}</small>}</div>;
  const same = ON_BIKE.every((k) => ride.up[k] === ride.up.engine) ? ride.up.engine : null, own = useMemo(() => { const c = loadCareer(); return ownsBike(bike, c) ? { ...all(0), ...c.tuned?.[bike] } : null; }, [bike]), skill = useMemo(() => loadSettings().riding, []);
  const made = applyUpgrades(b, ride.up), { t, top, late, up } = useMemo(() => { const { career, mods } = riderOf(ride, bike); const up = outgrown(to, hard, def, career); return { ...rideHere(bike, def, mods, career, ride.plain ? {} : undefined), up, late: behindThem(made, to, hard, def, up) }; }, [JSON.stringify(ride), bike]), by = Math.round(Math.abs(late));
  const stand = by < 1 ? 'The bikes are equally fast' : `With equally good riders you come in about ${by} ${by > 1 ? 'seconds' : 'second'} ${late > 0 ? 'after' : 'before'} them`;
  return <section className="sb-stage sb-pit" data-testid="ride-stage">
    <div className="sb-ride"><button className="big" data-testid="ride-go" onClick={() => go({})}>RIDE</button><h2>{townName(from)} to {townName(to)}</h2><RoadBadge track={def} /></div>
    {line('Road', '', <><select aria-label="Road" data-testid="ride-road" value={R.trackId} onChange={(e) => set({ road: e.target.value })}>{ROADS.map((r) => <option key={r.trackId} value={r.trackId}>{TRACKS.find((q) => q.id === r.trackId).name} ({townName(r.a)}, {townName(r.b)})</option>)}</select></>)}
    {line('Direction', 'A road is as hard as the town you ride towards.', pick('Direction', [[false, `To ${townName(R.b)}, area ${AREA[R.b]}`], [true, `To ${townName(R.a)}, area ${AREA[R.a]}`]], ride.back, (back) => set({ back })))}
    {line('Bike', '', <select aria-label="Bike" data-testid="ride-bike" value={bike} onChange={(e) => setBike(e.target.value)}>{BY_AREA.map(([head, list]) => <optgroup key={head} label={head}>{list.map((q) => <option key={q.id} value={q.id}>{q.name}{q.town ? ` (${townName(q.town)})` : ''}</option>)}</optgroup>)}</select>)}
    {line('All upgrades', '', <>{pick('All upgrades', LEVELS, same, (n) => set({ up: all(n) }))}{own && <button data-testid="ride-own" onClick={() => set({ up: own })}>AS IN MY GARAGE</button>}</>)}
    {ON_BIKE.map((k) => <React.Fragment key={k}>{line(WORK[k], '', pick(WORK[k], LEVELS, ride.up[k], (n) => set({ up: { ...ride.up, [k]: n } })))}</React.Fragment>)}
    <BikeBars bike={made} />
    {line('On this road', 'For a careful rider with nobody in the way, in dry weather.', <span data-testid="ride-facts">Up to {Math.round(top)} km/h, {formatTime(t)} to the other end</span>)}
    {line('Rivals', ride.rivals === 'none' ? 'You have the road to yourself.' : <span data-testid="ride-rivals">{up ? `Your bike is better than what belongs here, so half of them are as fast as you, on ${up.rides.map((q) => `${q.bike.name} with ${q.lvl || 'no'} ${q.lvl === 1 ? 'upgrade' : 'upgrades'}`).join(', ')}. The others are` : hard ? 'The strongest ones of the area' : 'The weaker ones of the area'}{up ? ' ' : ', '}on {ridesAt(to, hard, def).map((q) => `${q.bike.name} with ${q.lvl || 'no'} ${q.lvl === 1 ? 'upgrade' : 'upgrades'}`).join(', ')}. {up ? '' : `${stand}. `}RIVAL SKILL is {skill}, as in your settings.</span>, pick('Rivals', KINDS, ride.rivals, (rivals) => set({ rivals })))}
    {line('Rider', ride.plain ? 'No skills, perks or bike parts, and the clothes do nothing. The gun is the one you carry.' : 'Your own, with your gun, clothes, skills, perks and bike parts.', pick('Rider', [[false, 'Mine'], [true, 'A new rider']], ride.plain, (plain) => set({ plain })))}
    {line('Weather', '', pick('Weather', [[false, 'Dry'], [true, 'Rain']], ride.rain, (rain) => set({ rain })))}
    {past.length > 0 && <><h2>Your last rides</h2><ul data-testid="ride-past">{past.map((q) => <li key={q.n} className="sb-row"><span className="sb-name"><b>{q.how}</b><small>{q.what}</small></span></li>)}</ul></>}
    <p>Esc on the road has BACK TO THE SANDBOX. Nothing here touches your save.</p>
  </section>;
}

// told: a ride that is over, for the list of the last ones
export function RideTrial({ at, bike, told, end }) {
  useUntouched();
  const [q] = useState(() => {
    const { R, from, to } = wayOf(at), { career, mods, s } = riderOf(at, bike), contract = at.rivals === 'hard' ? { type: 'milkrun', pos: 1, claim: true, top: 0 } : null;
    return { R, from, to, contract, mods, career, grid: at.rivals === 'none' ? [] : lineup({ ...s, founded: 0 }, contract, { career, arsenal: loadArsenal(), bikeId: bike, trackId: R.trackId }) };
  });
  const over = (rows, earned) => { const me = rows.find((r) => r.isPlayer), t = earned?.ride?.t; told({ n: Math.random(), road: at.road, how: me.out ? 'Wrecked' : `${at.rivals === 'none' ? 'Alone' : `${nth(me.pos)} of ${rows.length}`}${t ? `, ${formatTime(t)}` : ''}`, what: `${townName(q.from)} to ${townName(q.to)} on ${getBike(bike).name}, ${work(at.up)}${at.plain ? ', a new rider' : ''}${at.rain ? ', rain' : ''}${at.rivals === 'job' ? ', ordinary rivals' : ''}` }); };
  return <Suspense fallback={<div className="race-screen" />}><Race bikeId={bike} trackId={q.R.trackId} reverse={at.back} town={q.to} rpgMods={q.mods} banners={{ start: SETTLEMENTS[q.from].name, finish: SETTLEMENTS[q.to].name }} contract={q.contract} grid={q.grid} best={null} onFinished={over} onExit={end} trial={{ career: q.career, plain: at.plain, rain: at.rain, out: 'BACK TO THE SANDBOX' }} /></Suspense>;
}
