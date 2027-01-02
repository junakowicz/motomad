import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gangOf, ridesLeft } from '../game/siege.js';
import { isQuiet } from '../game/threat.js';
import {
  SETTLEMENTS, ROADS, roadsFrom, fuelCost, contractsAt,
  levelFromXp, xpForLevel, saveRpg,
} from '../game/rpg.js';
import { TRACKS } from '../game/tracks.js';
import { formatTime } from '../game/Game.js';
import { bestOn } from '../game/best.js';
import { applyUpgrades, loadCareer, toSpend, upgradesOn } from '../game/career.js';
import { getBike } from '../game/bikes.js';
import { AREAS, CLOSE, PLAIN, allLead, areaOf, behindThem, fieldAt, isHard, outgrown } from '../game/regions.js';
import { FRAIL, SAFE } from '../game/roadguns.js';
import { GEAR, gearIn } from '../game/gear.js';
import { BIKE_GUNS, LOST, betterPrice, bikeGunIn, gunCount, lostGunIn, loadArsenal } from '../game/weapons.js';
import { relic } from '../game/iron.js';
import { wares, wanted } from '../game/wares.js';
import { PARTS, lyingIn } from '../game/parts.js';
import { roadJob } from '../game/keepers.js';
import { SIGN } from './signs.js';
import { RECRUITS, canFound, canPlant, crewSlots, foundFaction, flagState, fastTowns, fastTravel, allOurs, fuelPrice, ready, recruitIn, FACTION } from '../game/faction.js';
import { goalOf, gunsOn, the, both, wayTo, lostRoad } from '../game/missions.js';
import { PartIcon, cap } from './Parts.jsx';
import Ledger from './Ledger.jsx';
import { Letter, Ending, Envelope } from './Letter.jsx';
import { Plot } from './Plot.jsx';
import { nextPage, read } from '../game/plotBeats.js';
import { rested } from '../game/plot.js';
import { bannerArt, flagArt } from './cap.js';
import { POWERS, waiting, atFork, atMast, bannerIn, canEnd, heldBy, owedAt, stateOf, IDS } from '../game/powers.js';
import { toMast } from '../game/brawl/road.js';
import { countLine, openIn } from '../game/brawl/jobs.js';
import { GLYPH } from './glyphs.js';
import { PERKS, PERKS_MOST, choices, choosePerk, levelIn, nextPerk, perkOffer, perksDue, textOf, titleOf } from '../game/perks.js';
import { Arena, CHALLENGE, GATE, HowOurs, Ways } from './Arena.jsx';
import { arenaState } from '../game/bosses.js';
import { plateThumb, plateFull } from './menuScene.js';
import { TOWNSFOLK } from '../game/townTalk.js';
import { LifeGauge, Patch } from './Life.jsx';
import { lifeOf } from '../game/life.js';
import { healerOf } from '../game/healers.js';
import { waitingFor } from '../game/surgery.js';
import { grunge } from './grunge.js';
import { play, toggleMute } from './uiSound.js';
import { MW, MH, CABLE, at, ROUTES, routePath, threads, wayPath, roadMarks, mapSheet } from './wastelandMap.js';
import { QUARRY, quarryOf, canHunt, paysHunt, trusts } from '../game/quarry.js';
import { COPIER } from '../game/copy.js';
import { PointsTag } from './Points.jsx';
import { useHauls } from './HaulDoor.jsx';
import { Bill, SIGNED } from './Waybill.jsx';
import { rareIn, rareNow } from './Relics.jsx';
import './menu.css';
import './wasteland.css';
import { tape } from '../game/money.js';

const trackOf = (id) => TRACKS.find((t) => t.id === id);
const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

// what kind of job it is, 24 x 24

// a small screen shows a piece of the sheet, big enough to read. It follows you
// and the road you look at, a finger pushes it about, and Z shows all of it.
function usePaper(here, dest, on, wide = false) { // wide: a long haul, which goes over all of it, so all of it is what you see first
  const win = useRef(null), [box, setBox] = useState([720, 480]), [turned, setAll] = useState(false), all = turned !== wide, [pan, setPan] = useState([0, 0]), drag = useRef(null), moved = useRef(false);
  useEffect(() => { const el = win.current; if (!el) return undefined; const f = () => { if (el.clientWidth) setBox([el.clientWidth, el.clientHeight]); }, o = new ResizeObserver(f); f(); o.observe(el); return () => o.disconnect(); }, [on]);
  useEffect(() => { setPan([0, 0]); }, [here, dest, all]); useEffect(() => { setAll(false); }, [wide]);
  const [w, h] = box, fit = Math.min(w / MW, h / MH), small = fit < 3.6, k = small && !all ? Math.max(3.4, w / MW, h / MH) : fit, [a, b] = [at(here), at(dest)];
  const put = (size, full, mid, off) => (full <= size ? (size - full) / 2 : Math.max(size - full, Math.min(0, size / 2 - mid + off))), x = put(w, MW * k, ((a[0] + b[0]) / 2) * k, pan[0]), y = put(h, MH * k, ((a[1] + b[1]) / 2 - 1) * k, pan[1]);
  const hand = small && !all ? {
    onPointerDown: (e) => { drag.current = [e.clientX, e.clientY, x, y]; moved.current = false; },
    onPointerMove: (e) => { const d = drag.current; if (!d) return; const mx = e.clientX - d[0], my = e.clientY - d[1]; if (!moved.current && Math.hypot(mx, my) < 7) return; moved.current = true; setPan([d[2] + mx - (w / 2 - ((a[0] + b[0]) / 2) * k), d[3] + my - (h / 2 - ((a[1] + b[1]) / 2 - 1) * k)]); },
    onPointerUp: () => { drag.current = null; }, onPointerLeave: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
    onClickCapture: (e) => { if (moved.current) { e.stopPropagation(); moved.current = false; } },
  } : {};
  return { win, small, all, toggle: () => { if (small) { play('move'); setAll(!turned); } }, hand, style: { width: MW * k, height: MH * k, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, transition: drag.current ? 'none' : undefined } };
}

// eased pointer position as --mx / --my, the way the main menu tilts
function useTilt() {
  const root = useRef(null);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0;
    const tick = () => { x += (tx - x) * 0.09; y += (ty - y) * 0.09; root.current?.style.setProperty('--mx', x.toFixed(3)); root.current?.style.setProperty('--my', y.toFixed(3)); raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.003 ? requestAnimationFrame(tick) : 0; };
    const move = (e) => { if (e.pointerType === 'touch') return; tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('pointermove', move); return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return root;
}
function useKeys(handler) { // one listener, always the latest state. One press does one thing: a page that closes on it is gone before the map hears of it
  const f = useRef(null); f.current = handler;
  useEffect(() => { const on = (e) => { if (!e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.altKey) f.current(e); }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);
}

function PerkPick({ rpg, onPick }) {
  const root = useTilt(), kit = useMemo(grunge, []), offer = perkOffer(rpg), n = choices(rpg).length + 1, more = perksDue(rpg) > 1, at = nextPerk(rpg), [sel, setSel] = useState(0);
  const pick = (id) => { play('launch'); setSel(0); onPick(id); };
  useKeys((e) => {
    const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key];
    if (d) { play('move'); setSel((sel + d + offer.length) % offer.length); } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !document.activeElement?.matches?.('button:focus-visible') && offer[sel]) { e.preventDefault(); pick(offer[sel]); }
  });
  return (
    <div className="mm wl wl-perks" ref={root} style={kit.vars}>
      <div className="wl-back" style={{ backgroundImage: `url(${plateThumb('mojave')})` }} /><div className="wl-shade" />
      <div className="wl-perk-stage">
        <div className="mm-tag">LEVEL {levelFromXp(rpg.xp)}</div>
        <h2 className="mm-title">YOU MAY CHOOSE A PERK</h2>
        <div className="wl-cards">
          {offer.map((id, i) => { const two = levelIn(rpg, id) > 0; return (
            <button key={id} className={`wl-card ${sel === i ? 'on' : ''} ${two ? 'two' : ''}`} style={{ '--i': i }} onPointerEnter={() => { if (sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)} onClick={press(() => pick(id))} data-testid={`perk-${id}`}>
              <svg viewBox="0 0 64 64" aria-hidden="true"><path d={GLYPH[id]} /></svg>
              {two && <em>SECOND LEVEL</em>}<b>{two ? titleOf(id, 2) : PERKS[id].name}</b><span>{textOf(id, two ? 2 : 1, two)}</span>
            </button>); })}
        </div>
        <p className="wl-perk-n" data-testid="perk-n">Perk {n} of {PERKS_MOST}. {more ? 'You can choose another one after this.' : at ? `The next one comes at level ${at}.` : 'This is the last one.'}</p>
      </div>
      <footer className="mm-keys wl-keys"><Key k="←→">Choose</Key><Key k="ENTER">Take this perk</Key></footer>
    </div>
  );
}

// a ring somebody drew round a town with a red pen, once and a bit
const scrawl = (l, high) => { const t = high ? -12.4 : -8.6, b = 3.3, m = (t + b) / 2, k = (b - t) / 2; return `M${-l * 0.9} ${m + k * 0.55}C${-l * 1.25} ${m - k * 0.6} ${-l * 0.5} ${t} ${l * 0.2} ${t}S${l * 1.12} ${m - k * 0.7} ${l * 1.05} ${m + k * 0.1}S${l * 0.3} ${b} ${-l * 0.25} ${b - 0.2}S${-l * 1.15} ${m + k * 0.5} ${-l * 0.98} ${m - k * 0.35}S${-l * 0.5} ${t + 0.9} ${-l * 0.1} ${t + 0.5}`; };

// what hangs on the board: long hauls (H, as soon as their rules are here), jobs, the roads out of here, and towns of ours further off that need no race
const boardOf = (s, H) => {
  const contracts = contractsAt(s.location, s), roads = roadsFrom(s.location), fast = fastTowns(s);
  const far = fast.filter((t) => !roads.some((r) => r.dest === t)).map((to) => ({ road: null, c: null, to, way: wayTo(s.location, to, s.flags).roads })).sort((a, b) => a.way.length - b.way.length);
  const hauls = !H ? [] : H.offers(s).map((haul) => { const f = H.facts(haul.story, s), way = f.way.filter((w) => w.k === 'ride').map((w) => ({ trackId: w.track, reversed: w.reversed, km: w.km, a: w.from, b: w.to, dest: w.to })); return { haul, f, road: null, c: null, to: way.at(-1).dest, way }; });
  return { contracts, roads, fast, hauls, jobs: [...hauls, ...contracts.map((c) => ({ road: c.road, c, to: c.road.dest })), ...roads.map((road) => ({ road, c: null, to: road.dest })), ...far] };
};
const nextClaim = (goal, j) => !!j.c?.claim && !!goal?.here && goal.step.ride?.trackId === j.road.trackId && goal.step.ride.dest === j.to && !goal.step.ride.raid; // the contract the pinned flag, or the suggested one, is waiting for
const headOf = (j) => (j.haul ? 'LONG HAULS' : j.c ? 'CONTRACTS' : j.road ? 'ROADS WITHOUT A CONTRACT' : 'ROADS BETWEEN YOUR TOWNS'), countFights = (f) => { const n = f.way.filter((w) => w.k === 'fight').length; return n ? `${n} ${n > 1 ? 'fights' : 'fight'} on foot` : 'no fights'; };
const affords = (s, road) => !road || s.fuel >= fuelCost(road, s);
function firstRow(s, { jobs }, goal) { // what is pinned already points the way
  let i = goal?.pinned && goal.mission.haul && goal.here ? jobs.findIndex((j) => j.haul?.key === goal.mission.haul) : -1; if (i >= 0) return i; if (goal?.pinned && goal.fast) i = jobs.findIndex((j) => !j.c && !j.haul && j.to === goal.fast); else if (goal?.pinned) { const on = (j) => j.road && j.road.trackId === goal.way?.trackId && affords(s, j.road); i = jobs.findIndex((j) => on(j) && (goal.mission.power ? j.c?.power?.id === goal.mission.power : goal.step.ride?.raid ? j.c?.raid === goal.step.ride.raid : goal.mission.kind === 'flag' && goal.here ? !!j.c?.claim : j.c?.partId === goal.step.key)); if (i < 0) i = jobs.findIndex(on); } // the very job, if it is up here
  return i >= 0 ? i : Math.max(0, jobs.findIndex((j) => !j.haul && affords(s, j.road)));
}

// what they ride there, and how you would do on what you have (regions.js). late: seconds behind the best of them, even if nothing goes wrong
const lateOn = (id, town, hard, track, up) => behindThem(applyUpgrades(getBike(id), upgradesOn(getBike(id).id, loadCareer())), town, hard, track, up);
function Rivals({ id, town, c, track, s }) {
  const { gun, mark, hits } = gunsOn(town, s), frail = hits < FRAIL;
  const hard = isHard(c), { bike, lvl } = fieldAt(town, hard), up = outgrown(town, hard, track), late = lateOn(id, town, hard, track, up), by = late > 20 ? Math.round(late / 5) * 5 : Math.round(late);
  const ride = late > CLOSE ? `You would be about ${by} seconds behind.` : late < -CLOSE ? 'Your bike is faster.' : 'Your bike is fast enough.', stand = frail ? `You are out after ${Math.max(1, Math.round(hits))} hits.` : hits < SAFE ? 'You will often be knocked out.' : 'Your armour is good enough.';
  const one = c?.type === 'duel', all = allLead(c?.type, c?.foes?.length), theirs = `as fast as a ${bike.name}${lvl ? ` with ${lvl} engine upgrade${lvl > 1 ? 's' : ''}` : ''}`, yours = up && `as fast as your ${up.best.name}`, shoot = mark > 1 || gun !== 'SERVICE PISTOL' ? `guns up to ${gun} MK${mark}` : 'plain pistols';
  return <p className={`wl-goods ${late > CLOSE || frail ? 'slow' : ''}`} data-testid="rivals">{one ? `Your rival is ${yours || theirs} and has` : up && !all ? `Half of the rivals are ${yours}, the others ${theirs}. They have` : `The rivals are ${yours || theirs} and have`} {shoot}. {ride} {stand}</p>;
}

// The overworld: towns on a painted map, the stages as the roads between
// them. Travel IS the race stage.
export default function WorldMap({ bikeId, rpg, setRpg, lastLeg, onRide, onHaul, onVisit, onArena, onGarage, onExit }) {
  const H = useHauls(), board = useMemo(() => boardOf(rpg, H), [H, rpg.location, rpg.legsRidden, rpg.flags, rpg.parts, rpg.asked, rpg.vouch, rpg.powers, rpg.freed, rpg.owed, rpg.haul, rpg.bag, rpg.siege, rpg.iron]), rare = useMemo(() => rareNow(rpg, H).filter((q) => q.kind !== 'tale'), [H, board]), { contracts, roads, jobs, fast, hauls } = board;
  const canRide = (road) => affords(rpg, road), goal = useMemo(() => goalOf(rpg), [rpg, H]), towards = goal?.way?.trackId;
  const [sel, setSel] = useState(() => firstRow(rpg, board, goal)), came = useRef(rpg.location), [trip, setTrip] = useState(null); // trip: on the way without a race
  const had = useRef(H), chose = useRef(false); useLayoutEffect(() => { if (H && !had.current) { had.current = H; setSel((i) => (chose.current ? i + hauls.length : firstRow(rpg, board, goal))); } }, [H]); // the long hauls go on top of the list, and what you have chosen stays chosen
  const [sheet, setSheet] = useState(null), [out, setOut] = useState(false), [ledger, setLedger] = useState(null), [paper, setPaper] = useState(null), [page, setPage] = useState(null); // ledger: the open tab; paper: 'letter' | 'ending' | 'plot', and then the page is which one
  const root = useTilt(), list = useRef(null), kit = useMemo(grunge, []);
  useEffect(() => { const t = setTimeout(() => setSheet(mapSheet()), 40); return () => clearTimeout(t); }, []); // let the frame land before painting
  useEffect(() => { const L = list.current, r = L?.querySelector('.on'); if (r) L.scrollTop = Math.min(r.offsetTop - 30, Math.max(L.scrollTop, r.offsetTop + r.offsetHeight - L.clientHeight + 8)); }, [sel]);

  const loc = SETTLEMENTS[rpg.location], job = jobs[sel] || jobs[0], { road, c, to } = job, dest = SETTLEMENTS[to], last = road || job.way[job.way.length - 1], track = trackOf(last.trackId), mine = bestOn(rpg, road); // no road: over our own ones, however many
  const level = levelFromXp(rpg.xp), floor = xpForLevel(level), xp = (rpg.xp - floor) / (xpForLevel(level + 1) - floor), ok = canRide(road), cost = road ? fuelCost(road, rpg) : 0;
  const save = (patch) => { const s = { ...rpg, ...patch }; saveRpg(s); setRpg(s); };
  const each = fuelPrice(rpg), canFuel = rpg.scrap >= each && rpg.fuel < rpg.fuelMax; // our own towns fill the tank for nothing
  const refuel = () => { if (!canFuel) return; play('pick'); save({ scrap: rpg.scrap - each, fuel: each ? Math.min(rpg.fuelMax, rpg.fuel + 10) : rpg.fuelMax }); };
  const prey = QUARRY[quarryOf(rpg.location)], game = canHunt(rpg), shoot = () => { if (game) leave(() => onVisit(rpg.location, true), 'pick', 240); };
  const choose = (i) => { chose.current = true; if (i !== sel) { play('move'); setSel(i); } };
  const leave = (fn, sound, ms) => { if (out) return; play(sound); setOut(true); setTimeout(fn, ms); };
  const take = () => { if (job.haul.ready) leave(() => onHaul(job.haul.story), 'launch', 420); else play('back'); };
  const ride = () => { if (job.haul) take(); else if (!road) go(to); else if (ok) leave(() => onRide(road, c), 'launch', 420); else play('back'); };
  const exit = () => leave(onExit, 'back', 240), town = () => leave(() => onVisit(rpg.location), 'pick', 240), garage = () => leave(onGarage, 'pick', 240);
  const arena = arenaState(rpg, rpg.location), inside = onArena && arena.state !== 'shut', [pit, setPit] = useState(false), [how, setHow] = useState(false), fight = () => leave(() => onArena(rpg.location), 'launch', 420), [care, setCare] = useState(false), hurt = lifeOf(rpg).at < 1, patch = () => { play('pick'); setCare(true); }, gate = () => { if (inside) { play('pick'); setPit(true); } };
  const mast = owedAt(rpg, rpg.location), up = !!mast && atMast(rpg, rpg.location), under = () => { if (!mast) return; if (!up) { play('back'); return; } leave(() => { const s = toMast(rpg); if (s) { saveRpg(s); setRpg(s); } }, 'launch', 420); }; // the banner race is won, and they are still standing under it
  // between towns of ours: a second along the roads, and you are there. Any key or tap skips it
  const go = (dest2) => { if (out || trip || !fast.includes(dest2)) return; play('launch'); setTrip({ to: dest2, d: wayPath(wayTo(rpg.location, dest2, rpg.flags).roads) }); };
  const arrive = () => { const s = trip && fastTravel(rpg, trip.to); setTrip(null); if (!s) return; saveRpg(s); setRpg(s); setSel(firstRow(s, boardOf(s, H), goalOf(s))); };
  useEffect(() => { if (!trip) return undefined; const t = setTimeout(arrive, 850); return () => clearTimeout(t); }, [trip]);
  const pickTown = useCallback((id) => { const i = jobs.findIndex((j) => j.to === id && j.c), k = i >= 0 ? i : jobs.findIndex((j) => j.to === id && !j.haul); if (k >= 0) { chose.current = true; play('move'); setSel(k); } }, [jobs]);
  const [picked, setPicked] = useState(0), points = useMemo(() => toSpend(rpg.xp), [rpg.xp]); // points: for the healer in the town
  const pending = rpg.legsRidden > 0 && picked < 3 && perksDue(rpg) > 0;

  const mail = canFound(rpg), done = allOurs(rpg), map = usePaper(rpg.location, to, !pending, !!job.haul);
  useEffect(() => { if (pending) return; if (mail && !rpg.letter) setPaper('letter'); else if (done && !rpg.ended) setPaper('ending'); else { const p = nextPage(rpg); if (p) { setPage(p); setPaper('plot'); } } }, [pending, mail, done]); // the main story, every few rides: plotBeats.js
  const turned = (town) => { if (!town) play('pick'); const s = read(rpg, page); setPaper(null); save({ plot: s.plot, ...(town ? { goal: `flag:${town}` } : null) }); };
  const answer = (yes) => { setPaper(null); if (yes) { play('launch'); save({ ...rested(foundFaction(rpg)), letter: 1 }); setLedger('crew'); } else { play('back'); save({ letter: 1, plot: rested(rpg).plot }); } };
  const next = () => { if (mail && goal?.mission.kind === 'letter') { play('pick'); setPaper('letter'); } else if (goal?.step.key === 'plant' && goal.here) town(); else if (goal?.step.key === 'arena' && goal.here && inside) gate(); else if (goal?.step.key === 'banner' && goal.here && up) under(); else { play('pick'); setLedger('missions'); } };
  useKeys((e) => {
    if (trip) { e.preventDefault(); if (!e.repeat) arrive(); return; }
    if (out || pending || ledger || paper || pit || how || care) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowDown', 's', 'ArrowRight'].includes(k)) { e.preventDefault(); choose((sel + 1) % jobs.length); } else if (['ArrowUp', 'w', 'ArrowLeft'].includes(k)) { e.preventDefault(); choose((sel + jobs.length - 1) % jobs.length); } else if (k === 'c' && !e.repeat) garage(); else if (k === 'Enter' && !e.repeat) { if (document.activeElement?.matches?.('button:focus-visible')) return; e.preventDefault(); ride(); } else if (k === 'Escape') exit(); else if (e.repeat) return; else if (k === 'f') refuel(); else if (k === 'r') patch(); else if (k === 't') town(); else if (k === 'h') shoot(); else if (k === 'b') gate(); else if (k === 'n') under(); else if (k === 'g') go(fast.includes(to) && !job.haul ? to : goal?.fast); else if (k === 'l' || k === 'p') { play('pick'); setLedger('missions'); } else if (k === 'e' && mail) { play('pick'); setPaper('letter'); } else if (k === 'z') map.toggle(); else if (k === 'm') toggleMute();
  });

  const fast4 = useMemo(() => Object.fromEntries(Object.keys(SETTLEMENTS).map((t) => [t, lateOn(bikeId, t, false, PLAIN) > CLOSE || gunsOn(t, rpg).hits < FRAIL])), [bikeId, rpg.crew, rpg.gear, rpg.perks, rpg.wear, rpg.life]); // towns where even an ordinary race is too much for what you ride, or their guns for what you wear
  if (pending) return <PerkPick rpg={rpg} onPick={(id) => { const q = choosePerk(rpg, id); if (!q) return; setPicked(picked + 1); save(q); }} />; // whoever has raced a lot before their first ride out here has many to pick: three at a time

  const strangers = Object.values(TOWNSFOLK[rpg.location] || {}).filter((p) => p?.id && !rpg.met?.[p.id]).length, upgrades = gearIn(rpg.location).filter((id) => !rpg.gear.includes(id)).length;
  // a machine or a gun is a rumour until you have stood in front of whoever sells it
  const shop = wares(rpg), hunt = wanted(shop), sale = (t) => shop.filter((w) => w.town === t && !w.own && !w.sold), mineIn = (t) => shop.find((w) => w.kind === 'bike' && w.sold?.town === t), partsIn = (t) => hunt.filter((p) => p.town === t), few = (l, max = 2) => (l.length > max ? `${the(l[0].name)} and ${l.length - 1} more` : names(l)), item = goal?.pinned && goal.mission.item, nuts = (t) => partsIn(t).filter((p) => !item || PARTS[p.id]?.for === item), // with something pinned, only its own parts are marked
     names = (l) => both(l.map((p) => the(p.name)));
  const { mounts, owned: arms } = loadArsenal(), tuneIn = (t) => { // every dealer makes every gun better, but whoever built it does it for less if they like you
    for (const [id, have, key, name] of rpg.vouch?.[t] ? [[bikeGunIn(t), mounts, 'auto', BIKE_GUNS], [lostGunIn(t), arms, 'gun', LOST]] : []) { const lvl = id && have[id], cost = lvl ? betterPrice(`${key}:${id}`, lvl, gunCount(`${key}:${id}`), rpg) : null; if (cost != null) return `${name[id].name} MK${lvl + 1} for ${tape(cost)}, a quarter off`; }
    return null;
  };
  const built = (w) => w.known && !w.left, offer = (w) => (w.left ? `${w.name}, ${w.parts.length - w.left} of ${w.parts.length} parts found` : `${w.name}, ${tape(w.price)}`);
  const why = (() => {
    const t = rpg.location, got = sale(t).filter(built), bike = sale(t).find((w) => w.kind === 'bike' && !w.known), gun = sale(t).find((w) => w.kind === 'gun' && !w.known), arm = sale(t).find((w) => w.kind === 'arm' && !w.known), litter = lyingIn(t, rpg.parts), who = recruitIn(t);
    if (canPlant(rpg)) return 'You can plant your flag here'; if (mast) return ''; // the button next to it says it
    const friend = IDS.find((id) => POWERS[id].from.town === t && (canEnd(rpg, id) || atFork(rpg, id))); if (friend) return `${cap(POWERS[friend].from.name)} needs a decision from you`;
    const lost = IDS.find((id) => POWERS[id].from.town === t && waiting(rpg, id)); if (lost) return `${cap(POWERS[lost].lead.name)} wants to talk to you`;
    const beds = waitingFor(rpg); if (beds.length) return `${cap(healerOf(t).name)} can operate on ${beds.length > 2 ? 'your riders' : both(beds.map((m) => m.name))}`;
    if (inside && arena.state === 'open' && !rpg.flags[t]) return `${arena.boss.name} is in the arena`;
    const wants = partsIn(t).filter((p) => !p.job && !(rpg.asked?.[p.id] && roadJob(p.id))); if (wants.length) return `Here you can find ${few(wants)}`; // a job is on the board, not in the town
    if (got.length) return got[0].parts.length ? `${got[0].name}: you have every part` : offer(got[0]);
    if (points) return 'The healer can teach you a skill';
    if (rpg.founded && who && !rpg.met?.[who] && !rpg.crew.some((m) => m.id === who)) return 'A rider here is looking for a crew';
    if (bike) return sale(t).filter((w) => w.kind === 'bike').length > 1 ? 'There are bikes for sale here' : 'There is a bike for sale here';
    if (gun) return 'Somebody here builds bike guns';
    if (arm) return 'Somebody here builds an unusual gun';
    const news = IDS.find((id) => POWERS[id].from.town === t && !stateOf(rpg, id).on); if (news) return `${cap(POWERS[news].from.name)} knows ${POWERS[news].name.replace('THE', 'the').replace(/[A-Z]{2,}/g, cap)}`;
    if (strangers) return `${strangers} ${strangers > 1 ? 'people' : 'person'} you have not met`;
    if (litter && !rpg.parts[litter]) return 'A part is guarded in this town';
    if (mineIn(t)) return `The ${mineIn(t).name} you sold is here`;
    if (t === COPIER.town) return 'A machine in there copies bikes and guns';
    return upgrades ? `${upgrades} ${upgrades > 1 ? 'pieces' : 'piece'} of gear sold only here` : 'Talk to the people here';
  })();
  const party = c?.type === 'duel' ? [] : [...(rpg.founded ? ready(rpg) : []).map((m) => RECRUITS[m.id].name), c?.guest?.name].filter(Boolean), lead = (t) => t && goal?.town === t && !goal.here;
  const goods = (() => { // one line: what can be bought there now, or else what is only sold there
    const t = to, list = [...sale(t).filter(built).map(offer), tuneIn(t)].filter(Boolean), near = sale(t).filter((w) => w.known).sort((a, b) => a.left - b.left)[0], own = gearIn(t).filter((id) => !rpg.gear.includes(id)).map((id) => GEAR[id].name);
    return list.length ? `You have every part. In ${cap(t)} they build ${list[0]}${list.length > 1 ? `, and ${list.length - 1} more` : ''}` : near ? `Built in ${cap(t)}: ${offer(near)}` : own.length ? `Sold only in ${cap(t)}: ${own.join(', ')}` : null;
  })();
  const gems = (t) => (t === rpg.location ? [] : rare.filter((q) => q.town === t && !q.again && q.roads < 4)); // relics that somebody there would pay with, and that you haven't got
  // the gate of an arena stands under its town, on the side where no road marks and no job are
  const pits = Object.fromEntries(Object.keys(SETTLEMENTS).map((id) => [id, arenaState(rpg, id)]).filter(([id, a]) => a.boss && (a.state === 'open' || (a.state === 'beaten' && !rpg.flags[id]))).map(([id, a]) => { // a flag says beaten all by itself
    const [x, y] = at(id), busy = roadMarks(rpg.location).filter((q) => q.town === id).map((q) => [q.spot[0] - x, q.spot[1] - y]); if ((rpg.flags[id] || bannerIn(rpg, id)) && contracts.some((q) => q.road.dest === id)) busy.push([3.3, 1.5]); if (nuts(id).length) busy.push([-3.6, -0.3]); if (gems(id).length) busy.push([0, 3.6]);
    const free = ([u, v]) => Math.min(9, ...busy.map(([p, q]) => Math.hypot(p - u, q - v))), [px, py] = [[-3.9, 3.3], [3.9, 3.5], ...(id === rpg.location ? [] : [[0, 4.5]])].sort((p, q) => free(q) - free(p))[0]; return [id, { state: a.state, x: px, y: py }];
  }));
  const middle = [(at(last.a)[0] + at(last.b)[0]) / 2 / MW, (at(last.a)[1] + at(last.b)[1]) / 2 / MH], spot = (x, y, k) => `${(((0.5 - x * k) / (1 - k)) * 100).toFixed(1)}% ${(((0.5 - y * k) / (1 - k)) * 100).toFixed(1)}% / ${k * 100}%`; // a stage without a photo shows its piece of the map
  const here = at(rpg.location), rise = (at(to)[0] - here[0]) * (at(to)[1] - here[1]) < 0, path = road ? routePath(road.trackId, road.reversed) : wayPath(job.way);
  return (
    <div className={`mm wl ${sheet ? 'ready' : ''} ${out ? 'out' : ''}`} ref={root} style={kit.vars}>
      <div className="wl-back" key={track.id} style={{ backgroundImage: `url(${plateThumb(track.id)})` }} /><div className="wl-shade" /><div className="mm-grain" />

      <header className="wl-head">
        <div className="wl-town"><button className="mm-back" onClick={press(exit)} data-testid="world-exit"><i>‹</i> MENU</button><h1 className="mm-title" key={rpg.location}>{loc.name}</h1><p><b>THE ASH BELT, POPULATION {loc.pop}</b>{loc.blurb}</p><Ways f={flagState(rpg, rpg.location)} onAsk={() => { if (!out) setHow(true); }} /></div>
      </header>

      <div className="wl-table">
        <div className={`wl-sheet ${map.small ? 'small' : ''} ${map.all ? 'all' : ''}`} ref={map.win} {...map.hand}>
          <div className="wl-paper" style={map.style}>
          {sheet && <img src={sheet} alt="" draggable={false} />}
          <svg viewBox={`0 0 ${MW} ${MH}`} role="group" aria-label="Map of the Ash Belt">
            <g className="wl-cable" aria-hidden="true"><path d={`M${CABLE[0]} ${CABLE[1] - 9.4}V-60`} className="rope" /><g transform={`translate(${CABLE[0]} 0)`}><g className="lift"><path d="M-.8-1.1H.8V1.1H-.8z" /></g></g></g>
            {ROADS.map((r) => { const near = r.a === rpg.location || r.b === rpg.location; return <g key={r.trackId} className={`wl-road ${near ? 'near' : ''} ${rpg.flags[r.a] && rpg.flags[r.b] ? 'ours' : ''} ${trackOf(r.trackId).surface === 'dirt' ? 'dirt' : ''}`}><path d={ROUTES[r.trackId].d} className="bed" /><path d={ROUTES[r.trackId].d} className="top" />{rpg.flags[r.a] && rpg.flags[r.b] && <path d={threads(r.trackId)} className="net" data-testid={`net-${r.trackId}`}><title>The mycelium joins {cap(r.a)} and {cap(r.b)}</title></path>}</g>; })}
            {rpg.founded > 0 && roadMarks(rpg.location).filter((q) => rpg.won[q.key] && !(rpg.flags[q.town] && rpg.flags[q.from])).map((q) => <path key={q.key} d={q.d} className="wl-vein" data-testid={`vein-${q.key}`} />)}
            <g key={`${path}`} className={`wl-route ${job.haul ? 'haul' : ''}`}><path d={path} className="glow" /><path d={path} className="line" pathLength="100" /></g>
            {rpg.founded > 0 && roadMarks(rpg.location).filter((q) => !rpg.flags[q.town] || lostRoad(rpg, q.town)).map((q) => <g key={q.key} transform={`translate(${q.spot[0]} ${q.spot[1]})`} className={`wl-mark ${rpg.won[q.key] ? 'won' : lostRoad(rpg, q.town)?.trackId === q.key.split('>')[0] ? 'lost' : ''}`}><circle r="1.05" /></g>)}
            {Object.entries(SETTLEMENTS).map(([id, s]) => {
              const [x, y] = at(id), isHere = id === rpg.location, reach = roads.some((r) => r.dest === id), aim = id === to, quick = fast.includes(id), work2 = contracts.filter((q) => q.road.dest === id), ours = !!rpg.flags[id], theirs = bannerIn(rpg, id), state = rpg.founded && !ours ? flagState(rpg, id) : null;
              return (
                <g key={id} transform={`translate(${x} ${y})`} className={`wl-node ${isHere ? 'here' : reach ? 'reach' : 'far'} ${aim ? 'aim' : ''} ${ours ? 'ours' : ''} ${theirs ? 'theirs' : ''} ${quick ? 'fast' : ''}`} onClick={() => (isHere ? town() : (reach || quick) && pickTown(id))} data-testid={`town-${id}`}>
                  <title>{[state ? (state.ready ? `${s.name}: you can plant your flag` : state.roads ? `${s.name}: the arena is open` : `${s.name}: ${state.won} of ${state.need} roads won`) : s.name, countLine(openIn(rpg, id, !isHere), isHere ? 'here' : 'there')].filter(Boolean).join('. ')}</title>
                  {goal?.town === id && <path className="wl-scrawl" d={scrawl(s.name.length * 0.98 + 2.6, ours || theirs)} pathLength="100" data-testid="goal-mark" />}
                  {pits[id] && <g transform={`translate(${pits[id].x} ${pits[id].y})`} className={`wl-pit ${pits[id].state}`} data-testid={`pit-${id}`}><title>{pits[id].state === 'open' ? 'The arena is open' : 'The arena is beaten'}</title><path d="M-1.7 1.7V-.2a1.7 1.7 0 0 1 3.4 0V1.7z" />{pits[id].state === 'beaten' ? <path d="M-.8.3-.15 1 .9-.65" className="tick" /> : <path d="M-.7 1.7V-1.3M0 1.7V-1.7M.7 1.7V-1.3M-1.6.2H1.6" className="tick" />}</g>}
                  {rpg.siege?.town === id && <g className="wl-siege" data-testid={`siege-${id}`}><title>{`${gangOf(rpg).name}: ${ridesLeft(rpg.siege.left)}`}</title><circle r="3.1" /><circle r="3.1" className="two" /><g transform="translate(-4.6 .2)"><circle r="1.75" className="seal" /><text y=".95">{rpg.siege.left}</text></g></g>}
                  <circle r="5" className="hit" /><circle r="1.9" className="ring" /><circle r=".95" className="dot" />
                  {ours && <image href={flagArt()} x="-.62" y="-7.2" width="6.2" height="7.44" />}
                  {theirs && <g data-testid={`banner-${id}`}><title>{`${POWERS[theirs].name} hold ${s.name}`}</title><image href={bannerArt(theirs)} x="-.62" y="-7.2" width="6.2" height="7.44" /></g>}
                  <text y={ours || theirs ? -7.5 : -3.7}>{s.name}{' '}<tspan className={`wl-area ${fast4[id] ? 'hard' : ''}`} data-testid={`area-${id}`}>{areaOf(id)}</tspan></text>
                  {ours && hurt && <g transform="translate(7.1 -2.2)" className="wl-cross" data-testid={`cross-${id}`}><title>{`In ${s.name} the healer is free for you`}</title><path d="M-.62-1.7H.62V-.62H1.7V.62H.62V1.7H-.62V.62H-1.7V-.62H-.62z" /></g>}
                  {nuts(id).length > 0 && <g transform="translate(-3.6 -.3)" className="wl-nut" data-testid={`nut-${id}`}><title>{names(nuts(id))}</title><path d="M-.95-1.65H.95L1.9 0 .95 1.65H-.95L-1.9 0z" /><circle r=".75" /></g>}
                  {gems(id).length > 0 && <g transform="translate(0 3.6)" className="wl-gem" data-testid={`gem-${id}`}><title>{`In ${cap(id)} you can earn ${both(gems(id).map((q) => relic(q.key).name))}`}</title><path d="M0-1.9.5-.5 1.9 0 .5.5 0 1.9-.5.5-1.9 0-.5-.5z" /></g>}
                  {work2.length > 0 && <g transform={ours || theirs ? 'translate(3.3 1.5)' : 'translate(3.3 -.4)'} className={`wl-job ${work2.some((q) => q.relicId) ? 'relic' : ''} ${work2.some((q) => q.partId) ? 'part' : ''}`}><path d="M0-1.9 1.9 0 0 1.9-1.9 0z" /><path d="M0-1V.25M0 .85v.1" className="bang" /></g>}
                </g>
              );
            })}
            {job.haul && job.way.map((r, i) => { const [x, y] = at(r.dest), again = job.way.findIndex((q) => q.dest === r.dest) !== i; return again ? null : <g key={`stop${i}`} transform={`translate(${x} ${y})`} className={`wl-stop ${i === job.way.length - 1 ? 'end' : ''}`} data-testid={`stop-${i + 1}`}><path d="M-1.7-1.5H1.1L1.9-.7V1.7H-1.7z" /><text y=".95">{i + 1}</text></g>; })}
            <g transform={`translate(${here[0]} ${here[1]})`} className="wl-pin"><circle r="2.6" /><circle r="2.6" className="two" /></g>
            <g transform={`translate(${here[0]} ${here[1]})`} className="wl-enter" onClick={town} data-testid="enter-arrow"><g><path d="M0 3.1 2 5.7H8.6V9.9H-8.6V5.7H-2z" /><text y="8.9">ENTER TOWN</text></g></g>
            <path key={trip ? 'trip' : 'look'} d="M0-1.5 1.15 1.2 0 .55-1.15 1.2z" transform="rotate(90)" className={trip ? 'wl-rider-shape trip' : 'wl-rider-shape'} style={{ offsetPath: `path("${trip ? trip.d : path}")` }} data-testid={trip ? 'trip' : undefined} />
          </svg>
          </div>
          <p className="wl-legend" data-testid="legend"><b>1</b> to <b>{AREAS}</b>: how hard the roads are. <b className="hard">Red</b>: too hard for your bike or armour.</p>
          {mail && !paper && <Envelope side={rise ? (lastLeg && came.current === rpg.location ? 'right up' : 'right') : ''} onClick={press(() => { play('pick'); setPaper('letter'); })} />}
          {map.small && <button className={`wl-zoom ${rise ? 'left' : ''}`} onClick={press(map.toggle)} data-testid="map-zoom">{map.all ? 'ZOOM IN' : 'WHOLE MAP'}</button>}
          {lastLeg && came.current === rpg.location && (
            <div className={`wl-last ${lastLeg.contractOk === false || lastLeg.back ? 'bad' : ''}`} data-testid="last-leg">
              <b>{lastLeg.back ? `WRECKED ON THE ROAD TO ${lastLeg.dest}` : `PLACE ${lastLeg.pos} ON THE ROAD TO ${lastLeg.dest}`}</b>
              <span>+{tape(lastLeg.scrap)}, +{lastLeg.xp} XP{lastLeg.contractOk === true && '. Contract paid.'}{lastLeg.contractOk === false && '. Contract failed.'}{lastLeg.relicWon && ` You have earned ${lastLeg.relicWon}.`}{lastLeg.partWon && ` You have found ${the(lastLeg.partWon)}.`}{lastLeg.trustWon && ` ${cap(lastLeg.trustWon)} trusts you.`}</span>
            </div>
          )}
        </div>
      </div>
      {goal && <div className="wl-nextrow"><button className={`wl-next ${goal.pinned ? 'pinned' : ''}`} onClick={press(next)} data-testid="next-step"><b>{goal.pinned ? 'PINNED' : 'NEXT'}</b><span><strong>{goal.mission.name}</strong>{goal.step.text} <em>{goal.step.note}</em></span></button>{goal.fast && <button className="wl-quick" onClick={press(() => go(goal.fast))} data-testid="goal-fast">{goal.fast === goal.town ? 'FAST TRAVEL' : `FAST TRAVEL TO ${SETTLEMENTS[goal.fast].name}`}</button>}</div>}

      <div className="wl-dock">
        <div className="wl-gauge level"><span>LEVEL</span><b>{level}</b><i className="wl-bar"><i style={{ width: `${Math.round(xp * 100)}%` }} /></i><PointsTag n={points} onClick={press(town)} title="A healer in a town can teach you" /></div>
        <div className="wl-gauge"><span>TAPE</span><b data-testid="scrap">{rpg.scrap}</b></div>
        <div className={`wl-gauge fuel ${ok ? '' : 'low'}`}><span>FUEL</span><b>{rpg.fuel}<small>/{rpg.fuelMax}</small></b><i className="wl-bar"><i style={{ width: `${(100 * rpg.fuel) / rpg.fuelMax}%` }} /><em style={{ left: `${(100 * Math.max(0, rpg.fuel - cost)) / rpg.fuelMax}%`, width: `${(100 * Math.min(cost, rpg.fuel)) / rpg.fuelMax}%` }} /></i></div>
        <LifeGauge s={rpg} onOpen={press(patch)} />
        <div className="wl-serv">
          <button onClick={press(refuel)} disabled={!canFuel} data-testid="refuel"><b>REFUEL</b><span>{each ? `+10 fuel, ${tape(each)}` : 'free in your own town'}</span></button>
          <button onClick={press(shoot)} disabled={!game} data-testid="hunt"><b>HUNT {prey.many.replace('MUTANT ', '')}</b><span>{!game ? 'they return after your next ride' : trusts(rpg) ? `pays ${tape(prey.pay)} each` : paysHunt(rpg) ? `pays ${tape(prey.pay)} each, and trust` : 'to earn the town’s trust'}</span></button>
          <button className="list" onClick={press(() => { play('pick'); setLedger('missions'); })} data-testid="ledger-open"><b>LEDGER</b><span>{hunt.length ? `${hunt.length} ${hunt.length > 1 ? 'parts' : 'part'} to find` : shop.some((w) => built(w) && !w.own) ? 'ready to build' : 'bag, crew, faction'}</span></button>
          <button onClick={press(garage)} data-testid="map-garage"><b>GARAGE</b><span>bike, guns, clothes</span></button>
        </div>
      </div>

      <aside className="wl-board">
        <div className="wl-rows" ref={list}>
          {jobs.map((j, i) => (
            <React.Fragment key={i}>
              {(i === 0 || headOf(j) !== headOf(jobs[i - 1])) && <h3>{headOf(j)}</h3>}
              {j.haul ? <button className={`wl-row haul ${i === sel ? 'on' : ''} ${j.haul.kind ? '' : 'once'} ${j.haul.ready ? '' : 'dry'}`} onClick={press(() => choose(i))} data-testid={`haul-${i}`} data-haul={j.haul.key}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SIGNED} /></svg><b>{j.haul.story.name}<small>{j.f.legs[1]} roads without a stop, {countFights(j.f)}</small>{j.f.relic && !j.f.swap && <small className="rare">pays with {j.f.again ? 'another ' : ''}{relic(j.f.relic)?.name}</small>}</b><span>{j.f.relic && !j.f.swap ? 'A RELIC' : j.f.each ? tape(Math.round(j.f.each * j.f.load.n), true) : tape(j.f.scrap, true)}</span></button> :
              <button className={`wl-row ${i === sel ? 'on' : ''} ${j.c?.relicId ? 'relic' : ''} ${j.c?.partId || j.c?.trust ? 'part' : ''} ${j.c?.defend ? 'defend' : ''} ${j.c?.claim ? 'claim' : ''} ${j.c?.power || j.c?.banner ? 'power' : ''} ${canRide(j.road) ? '' : 'dry'}`} onClick={press(() => choose(i))} data-testid={j.c ? `contract-${i}` : `road-${j.to}`}>
                {j.c && (j.c.partId ? <PartIcon id={j.c.partId} /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d={j.c.defend ? SIGN.escort : j.c.team ? SIGN.team : SIGN[j.c.type]} /></svg>)}
                <b>{j.c ? j.c.title : SETTLEMENTS[j.to].name}{j.c?.relicId && <small>pays with {j.c.again ? 'another ' : ''}{j.c.relicName}</small>}{j.c?.partId && <small>pays with {the(j.c.partName)}</small>}{j.c?.trust && <small>{cap(SETTLEMENTS[j.c.trust].name)} will trust you</small>}{j.c?.defend && <small>{ridesLeft(rpg.siege.left)}</small>}{j.c?.power && <small>for {cap(j.c.by)}</small>}{j.c?.claim && <small>{nextClaim(goal, j) ? 'leads to your pinned goal' : `wins the road for ${cap(j.to)}`}</small>}{j.c?.raid && <small>the banner race</small>}{j.c?.stake > 0 && <small className="stake">if you lose, you pay {tape(j.c.stake)}</small>}{!j.c && !jobs.some((q) => q.to === j.to && nextClaim(goal, q)) && (goal?.fast ? j.to === goal.fast : j.road && j.road.trackId === towards) && <i title="leads to your pinned goal">{goal.town === j.to ? 'YOUR GOAL' : 'TOWARDS YOUR GOAL'}</i>}{!j.c && partsIn(j.to).length > 0 && <small>{partsIn(j.to).length > 1 ? `${partsIn(j.to).length} parts to find` : `for ${the(partsIn(j.to)[0].name)}`}</small>}</b>
                <span>{!j.road ? 'FAST TRAVEL' : !canRide(j.road) ? `COSTS ${fuelCost(j.road, rpg)} FUEL` : j.c ? (j.c.partId ? 'A PART' : j.c.trust ? 'TRUST' : j.c.relicId ? 'A RELIC' : tape(j.c.reward, true)) : `${fuelCost(j.road, rpg)} FUEL`}</span>
              </button>}
            </React.Fragment>
          ))}
        </div>
        {job.haul ? <section className="wl-brief haul" key={sel}><Bill H={H} q={job.haul} s={rpg} f={job.f} bike={bikeId} /></section> :
        <section className="wl-brief" key={sel}>
          <div className="wl-photo" style={{ background: `url(${plateThumb(track.id)}) center/cover, url(${sheet}) ${spot(...middle, 3.4)}` }}><img key={track.id} src={plateFull(track.id)} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; }} /><div><small>{!road ? 'YOUR TOWN AT BOTH ENDS' : <>{road.reversed ? 'IN THE OPPOSITE DIRECTION' : track.surface === 'dirt' ? 'DIRT' : 'ASPHALT'}{track.night ? ', NIGHT' : ''}{isQuiet(track.id) ? ', QUIET' : ''}</>}</small><b>{road ? track.name : dest.name}</b></div>{road && <div className="wl-best" data-testid="leg-best">{mine ? <><small>YOUR BEST<i>{getBike(mine.bike).name}</i></small><b>{formatTime(mine.t)}</b></> : <small>NO TIME YET</small>}</div>}</div>
          <Ways f={flagState(rpg, to)} />{heldBy(rpg, to) && !c && <p className="wl-held"><img src={bannerArt(heldBy(rpg, to))} alt="" />{POWERS[heldBy(rpg, to)].name} hold this town. {owedAt(rpg, to) ? 'You have won the race for their banner. Go there and fight for it on foot.' : 'They make fuel and the healer more expensive.'}</p>}{rpg.flags[to] && !c && hurt && <p className="wl-held" data-testid="free-heal"><img src={flagArt()} alt="" />This is your town, so the healer there is free.</p>}{rpg.siege?.town === to && !c && <p className="wl-alarm" data-testid="alarm">{gangOf(rpg).name} are going to attack this town: {ridesLeft(rpg.siege.left)}. {road ? 'If you come first on this road, they give up.' : 'Fast travel does not stop them. Go to a town next to it, ride in from there, and come first.'}</p>}
          <div className="wl-text">
            {mine && <p className="wl-goal wl-mine">Your best: {formatTime(mine.t)}</p>}
            {c ? <><p className="wl-goal">{c.goal}</p>{c.partId && <p className="wl-goods hunt">Pays with {the(c.partName)}</p>}{c.relicId && <p className="wl-goods hunt" data-testid="relic-left">{c.left > 1 ? `This contract stays on the board for ${c.left} more rides.` : 'This contract is gone after your next ride.'}</p>}{c.trust && <p className="wl-goods hunt">Pays with the trust of {cap(SETTLEMENTS[c.trust].name)}</p>}<p>{c.by && <b className="by">{c.by} </b>}{c.desc.replace(/ The pay is the [^.]*\.$/, '')}</p></> : <><p className="wl-goal">{road ? `Ride to ${dest.name}` : 'Both towns are yours, so you do not have to race here.'}</p><p>{dest.blurb}</p></>}
            {road && !rpg.flags[to] && !c?.claim && <p className="wl-goods" data-testid="road-for">{rpg.won[`${road.trackId}>${to}`] ? (rpg.won[`${road.trackId}>${rpg.location}`] ? 'This road is won in both directions.' : `This road is won for ${cap(to)}. To win it for ${cap(rpg.location)} as well, take the contract in ${cap(to)}.`) : `Only the contract wins the road for ${cap(to)}.`}</p>}
            {road && <Rivals id={bikeId} town={to} c={c} track={track} s={rpg} />}
            {road && party.length > 0 && <p className="wl-goods crew">Your crew: {both(party.map(cap))}</p>}{c?.type === 'duel' && rpg.crew.length > 0 && <p className="wl-goods crew">Only the two of you race. Your crew stays at home.</p>}
            {!c?.partId && partsIn(to).length > 0 && <p className="wl-goods hunt">You need from {cap(to)}: {few(partsIn(to), 1)}</p>}
            {!c && rareIn(rare, to).length > 0 && <p className="wl-goods hunt" data-testid="rare-there">Somebody in {cap(to)} pays with {both(rareIn(rare, to))}</p>}
            {goods && !c?.partId && <p className="wl-goods">{goods}</p>}{to === COPIER.town && !c && <p className="wl-goods" data-testid="copier-there">The copy machine there copies bikes and guns</p>}{openIn(rpg, to, !!road) > 0 && <p className="wl-goods" data-testid="fights-there">{countLine(openIn(rpg, to, !!road))}</p>}
          </div>
          <dl>
            <div><dt>DISTANCE</dt><dd>{(road ? road.km : job.way.reduce((a, r) => a + r.km, 0)).toFixed(1)} KM</dd></div><div className={ok ? '' : 'low'}><dt>FUEL</dt><dd>{cost}</dd></div>
            <div><dt>PAYS</dt>{c?.relicId ? <dd style={{ color: c.relicColor }}>{c.relicName}<small> +{Math.round(c.reward * 0.5)}</small></dd> : <dd>{c ? tape(c.reward, true) : road ? 'BY PLACE' : 'NOTHING'}</dd>}</div>
          </dl>
        </section>}
        <div className="wl-gates">
        <button className="wl-gate" onClick={press(town)} data-testid="enter-town" style={{ '--town': `url(${import.meta.env.BASE_URL}plates/town-${rpg.location}.webp)`, '--map': `url(${sheet}) ${spot(here[0] / MW, here[1] / MH, 3)}` }}>
          <span><b>ENTER {loc.name}</b><small>{why}</small>{openIn(rpg, rpg.location) > 0 && <small data-testid="fights-here">{countLine(openIn(rpg, rpg.location), 'here')}</small>}</span><PointsTag n={points} /><i aria-hidden="true" /><i aria-hidden="true" />
        </button>
        {mast && <button className={`wl-arena mast ${up ? 'open' : 'beaten'}`} onClick={press(under)} data-testid="mast"><img src={bannerArt(heldBy(rpg, rpg.location))} alt="" />{up ? <b className="two">FIGHT FOR THE BANNER</b> : <><b>BANNER</b><small>finish a ride or see a healer first</small></>}</button>}
        {inside && <button className={`wl-arena ${arena.state}`} onClick={press(gate)} data-testid="arena-open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={GATE} /></svg>{arena.state === 'open' ? <b className="two">{CHALLENGE}</b> : <><b>ARENA</b><small>beaten</small></>}</button>}
        </div>
        <div className={`wl-off ${fast.includes(to) && road ? 'two' : ''}`}>
          {job.haul && <button className="mm-start wl-ride" disabled={!job.haul.ready} onClick={press(take)} data-testid="haul-take"><span>{job.haul.ready ? 'ACCEPT' : 'NOT NOW'}</span></button>}
          {road && <button className="mm-start wl-ride" disabled={!ok} onClick={press(ride)} data-testid="ride-out"><span>{ok ? 'START' : 'NOT ENOUGH FUEL'}</span></button>}
          {fast.includes(to) && !job.haul && <button className={`wl-fast ${road ? '' : 'only'}`} onClick={press(() => go(to))} data-testid="fast-travel"><b>FAST TRAVEL</b><small>{road ? 'no race, no fuel' : 'no race, no fuel, no pay'}</small></button>}
        </div>
      </aside>

      <footer className="mm-keys wl-keys"><Key k="↑↓">Select</Key><Key k="ENTER">{job.haul ? 'Accept' : 'Start the ride'}</Key><Key k="F">Refuel</Key><Key k="R">Heal</Key><Key k="T">Enter town</Key><Key k="H">Hunt</Key>{inside && <Key k="B">Arena</Key>}{up && <Key k="N">Banner</Key>}{((fast.includes(to) && !job.haul) || goal?.fast) && <Key k="G">Fast travel</Key>}<Key k="L">Ledger</Key><Key k="C">Garage</Key>{mail && <Key k="E">Letter</Key>}<Key k="ESC">Menu</Key></footer>
      {ledger && <Ledger rpg={rpg} save={save} tab={ledger} back="MAP" onTab={setLedger} onClose={() => { play('back'); setLedger(null); }} onEnding={() => { setLedger(null); setPaper('ending'); }} />}
      {care && <Patch s={rpg} save={(s) => { saveRpg(s); setRpg(s); }} onClose={() => setCare(false)} />}
      {how && <HowOurs rpg={rpg} town={rpg.location} onClose={() => setHow(false)} />}
      {pit && <Arena rpg={rpg} town={rpg.location} onFight={() => { setPit(false); fight(); }} onClose={() => setPit(false)} />}
      {paper === 'letter' && <Letter onAnswer={answer} />}{paper === 'plot' && <Plot page={page} rpg={rpg} sheet={sheet} onClose={() => turned()} onPin={turned} />}{paper === 'ending' && <Ending sheet={sheet} rpg={rpg} onClose={() => { play('launch'); setPaper(null); if (!rpg.ended) save({ ended: 1, plot: rested(rpg).plot }); }} />}
      {trip && <div className="wl-skip" onPointerDown={arrive} />}
      <div className="mm-black" />
    </div>
  );
}
