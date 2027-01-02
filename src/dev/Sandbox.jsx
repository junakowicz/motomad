import React, { Suspense, lazy, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Bench, BIKES, WEAPONS, LOST, BIKE_GUNS } from './soundBench.js';
import { Stage, LIGHTS, LOOKS } from './stage.js';
import { WEARS, RIDERS, FIT, BODY, css, dyes, how, myBody, nameIn, noRoom } from './fitting.js';
import { UNIQUES } from '../game/weapons.js';
import { topOf } from '../game/career.js';
import { GROUNDS } from '../game/ground.js';
import { FINE, RACE, PACK, wish } from '../game/voxel.js';
import { RANGE, RangeList, RangeStage } from './Range.jsx';
import { PIT, PitFight, PitList, PitStage } from './Pit.jsx';
import { HAUL } from './haulWalk.js';
import { HaulList, HaulStage, HaulTrial, haulAt } from './Hauls.jsx';
import { RIDE, RideList, RideStage, RideTrial } from './Ride.jsx';
import PerkList from './Perks.jsx';
import Areas from './Areas.jsx';
import Story from './Story.jsx';
import BikeBars from '../ui/BikeBars.jsx';
import { ON_BIKE, applyUpgrades } from '../game/career.js';
import { GEAR } from '../game/gear.js';
import './sandbox.css';

const Numbers = lazy(() => import('./Numbers.jsx')), TRIES = 'motomad-sandbox-balance'; // brings most of the game with it, so only when asked for

const KEEP = 'motomad-sandbox-notes', VIEW = 'motomad-sandbox-view', read = (store, k) => { try { return JSON.parse(store.getItem(k)) || {}; } catch { return {}; } }, write = (store, k, v) => { try { store.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
const KIND = { // what the engine is, so that you know what to listen for
  mx250: 'Two-stroke, one cylinder, 250', senior: 'Old two-stroke, one iron cylinder, 250', rat: 'Old V-twin, rusty open pipes', bob: 'Old V-twin, 750, short pipes', fat: 'Big V-twin, long mufflers', motard: 'V-twin across the frame, 650, two open pipes', board: '1910s V-twin, no silencer at all', saint: 'One enormous cylinder',
  gp500: 'Big flat twin, 750, both pipes into one', regent: 'Big flat twin, 1800', akira: 'Rotary, with motors in the wheels', volt: 'Electric', fever: 'Electric, two motors', milk: 'Electric, four old muscles', tissue: 'Two muscles, a pump and a turbine', nature: 'Electric, two that never agree', ten: 'Electric, stepper',
};
const HAS = { second: ['~', '!'], hush: ['!'], gardener: ['!'], yesterday: ['~', '!'], heavy: ['!'], growth: ['~', '!'], nerve: ['~', '!'], learner: ['!'], spare: ['!', '~'], cells: ['!', '~'] };
const PART = { '!': 'ARRIVES', '~': 'IN BETWEEN' }, BACK = { '!': 'ARRIVES', '~': 'COMES BACK' };
const SLIPS = [['lock', 'LOCK THE BACK WHEEL', 26], ['brake', 'BRAKE HARD', 45], ['wide', 'TOO FAST IN A BEND', 40], ['spin', 'SPIN THE WHEEL', 6], ['roll', 'JUST ROLL ON IT', 28], ['off', 'RUN OFF THE ROAD', 36]];
const TABS = { bikes: 'Bikes', skids: 'Skids', hand: 'Guns in your hand', lost: 'Lost and found', mounts: 'Guns on the bike', wear: 'Wearables', riders: 'Riders', wounds: 'Wounds', range: 'Shooting range', ride: 'Rides', pit: 'Pit fights', hauls: 'Long hauls', perks: 'Perks', numbers: 'Numbers', areas: 'Areas', story: 'Main story' }, WORN = ['wear', 'rider'];
const HARM = [['kinetic', 'Bullet', 'A hole, a way out on the other side, blood', '#c9a15a'], ['incendiary', 'Fire', 'Burnt cloth and embers that go out', '#ff5a1a'], ['shock', 'Shock', 'A pit and burns that branch', '#38c8ff'], ['corrosive', 'Acid', 'Eaten away, and it keeps running down', '#9be02a'], ['cryo', 'Ice', 'Frost, and cracks right through it', '#9db4ff'], ['explosion', 'Blast', 'A crater, soot and blood', '#d0561e'], ['scrape', 'The road', 'Torn cloth and dirt, after a fall', '#8a7a62']];
const CUBES = [[0, 'Smooth'], [FINE, '1.3 cm'], [RACE, '1.75 cm'], [PACK, '2.6 cm']];
const ANGLE = { corner: 'Corner', left: 'Left', right: 'Right', front: 'Front', back: 'Back', top: 'Top' };
const nameOf = (q) => (WORN.includes(q.kind) ? { name: nameIn(q.kind, q.id) } : q.kind === 'bike' ? BIKES.find((b) => b.id === q.id) : q.kind === 'gear' ? GEAR[q.id] : q.kind === 'mount' ? BIKE_GUNS[q.id] : WEAPONS[q.id] || UNIQUES[q.id] || LOST[q.id])?.name;
const cap = (t) => t[0] + t.slice(1).toLowerCase();
const hold = (go, end) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); go(); }, onPointerUp: end, onPointerCancel: end });

export default function Sandbox() {
  const kept = useMemo(() => read(sessionStorage, VIEW), []), bench = useMemo(() => Object.assign(new Bench(), { bike: BIKES.find((q) => q.id === (kept.bike || kept.sel?.id)) || BIKES[0] }), [kept]), [, again] = useReducer((n) => n + 1, 0), [notes, setNotes] = useState(() => Object.fromEntries(Object.entries(read(localStorage, KEEP)).map(([k, n]) => [k.replace('numbers wear gear:', 'numbers gear '), n]))), [copied, setCopied] = useState(false), [sure, setSure] = useState(false), [wiped, setWiped] = useState(0);
  const [tab, setTab] = useState(kept.tab || 'bikes'), [sel, setSel] = useState(kept.sel || { kind: 'bike', id: BIKES[0].id }), [lvl, setLvl] = useState(kept.lvl || 1);
  const [rider, setRider] = useState(kept.rider ?? true), [parts, setParts] = useState(kept.parts || 0), [worn, setWorn] = useState(kept.worn || false), [light, setLight] = useState(kept.light || 'studio'), [turn, setTurn] = useState(false), [cell, setCell] = useState(kept.cell ?? (wish().voxel ? FINE : 0)), [harm, setHarm] = useState({ type: 'kinetic', held: false, size: 1, ...kept.harm }), [lean, setLean] = useState(0);
  const [fit, setFit] = useState({ ...FIT, dye: {}, ...kept.fit }), dress = (o) => setFit((f) => ({ ...f, ...o })), clothes = WORN.includes(sel.kind);
  const [ask, setAsk] = useState({ ...RANGE, ...kept.ask }), aim = (o) => setAsk((q) => ({ ...q, ...o })), game = useRef(null), away = ['range', 'ride', 'pit', 'hauls', 'areas', 'story'].includes(tab);
  const [pit, setPit] = useState({ ...PIT, ...kept.pit }), [fight, setFight] = useState(null), [past, setPast] = useState({}), enter = (f) => setFight(f && { ...f, seed: f.plan || f.work ? f.seed : pit.fresh ? Math.floor(Math.random() * 1e6) : undefined, n: Math.random() });
  const [haul, setHaul] = useState({ ...HAUL, ...kept.haul }), [trip, setTrip] = useState(null), [ends, setEnds] = useState({}), pickHaul = (o) => setHaul((q) => ({ ...q, ...o })), setOut = (h) => { const at = haulAt(h, b.id); setTrip(at && { ...at, n: Math.random() }); return !!at; };
  const [ride, setRide] = useState({ ...RIDE, ...kept.ride }), [leg, setLeg] = useState(null), [rides, setRides] = useState(kept.rides || []), road = { ride, past: rides, set: (o) => setRide((q) => ({ ...q, ...o })), go: (o) => setLeg({ ...ride, ...o, n: Math.random() }) };
  const [num, setNum] = useState(kept.num || null), [bal, setBal] = useState(() => read(localStorage, TRIES)); // the tab Numbers, and the numbers tried in it (numbers.js)
  const meter = useRef(null), mount = useRef(null), stage = useRef(null), pinEls = useRef({}), b = bench.bike;
  const set = (id, f) => setNotes((n) => { const q = f(n[id] || {}), all = { ...n, [id]: q }; if (!q.is && !q.say && !q.marks?.length) delete all[id]; return all; });
  const lookId = `look ${sel.kind} ${sel.id}`, look = notes[lookId] || {}, marks = look.marks || [];
  const wears = clothes ? { ...sel, bike: b.id, ...fit, dye: fit.dye[sel.id] ?? null } : null, posed = clothes ? how(wears) : '', tight = clothes ? noRoom(wears) : '', tints = sel.kind === 'wear' ? dyes(wears) : [];
  useEffect(() => write(localStorage, KEEP, notes), [notes]); useEffect(() => write(localStorage, TRIES, bal), [bal]);

  // ---- the stage. What you look at stays put when the page reloads after a change to a model
  const latest = useRef(); latest.current = { lookId, set, posed };
  useEffect(() => {
    const s = (stage.current = new Stage(mount.current, { bench, onMark: (m) => latest.current.set(latest.current.lookId, (n) => ({ ...n, marks: [...(n.marks || []), { ...m, ...(latest.current.posed && { how: latest.current.posed }), say: '' }] })) })); let first = kept.view; s.onReady = () => { if (first) s.setView(first); first = null; }; if (import.meta.env.DEV) window.__stage = s;
    const save = () => { const o = latest.current.view; write(sessionStorage, VIEW, { ...o, view: s.view() }); }; window.addEventListener('pagehide', save); return () => { save(); window.removeEventListener('pagehide', save); s.dispose(); };
  }, [bench, kept]);
  latest.current.view = { tab, sel, bike: b.id, lvl, rider, parts, worn, light, fit, cell, harm, ask, pit, haul, num, ride, rides }; const people = clothes || (sel.kind === 'bike' ? rider : sel.kind === 'gun' && worn), wounds = tab === 'wounds';
  useEffect(() => { stage.current.sleep(away); if (away) { bench.stop(); hush(); again(); } bench.away = away; }, [away]); useEffect(() => { stage.current.cubes(cell); }, [cell]); useEffect(() => { stage.current.aim = wounds ? harm : null; }, [wounds, cell, harm]); useEffect(() => { if (!wounds) return; if (!people) { setRider(true); setSel({ kind: 'bike', id: b.id }); } }, [wounds]);
  useEffect(() => { stage.current.show(wears || (sel.kind === 'bike' ? { ...sel, rider, parts } : { ...sel, lvl, worn, bike: b.id }), true); }, [sel, lvl, rider, parts, worn, b.id, fit]);
  useEffect(() => { stage.current.light(light); }, [light]); useEffect(() => { stage.current.turn(turn); }, [turn]); useEffect(() => { stage.current.lean = (lean * Math.PI) / 180; }, [lean]);
  useEffect(() => { stage.current.pins = marks.map((m, i) => [pinEls.current[i], m.how && !m.on && m.how !== posed ? null : m]); }); // a spot on the machine under a rider is only there while he sits on it

  useEffect(() => { // the needle, without asking React sixty times a second
    let id; const f = () => { id = requestAnimationFrame(f); const m = meter.current; if (!m) return; m.style.setProperty('--revs', bench.engineOn ? bench.revs : 0); m.querySelector('i').textContent = Math.round(bench.v * 3.6); m.querySelector('em').textContent = bench.engineOn ? (bench.road || bench.ride ? bench.gear : 'N') : '-'; }; f();
    const key = (on) => (e) => { if (/^(text|search|)$/.test(e.target.type ?? 'x')) return; const k = { w: 'gas', W: 'gas', s: 'brake', S: 'brake' }[e.key]; if (!k || e.metaKey || e.ctrlKey || bench.away) return; e.preventDefault(); if (on && !e.repeat && !bench.engineOn) { bench.sit(bench.bike); again(); } bench.held[k] = on ? 1 : 0; };
    const d = key(true), u = key(false), off = () => { bench.held.gas = bench.held.brake = 0; bench.slide(null); hush(); }; window.addEventListener('keydown', d); window.addEventListener('keyup', u); window.addEventListener('blur', off);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); window.removeEventListener('blur', off); };
  }, [bench]);

  const see = (kind, id) => { if (sel.kind !== kind || sel.id !== id) setSel({ kind, id }); if (kind === 'bike') { if (bench.bike.id !== id) { bench.stop(); bench.bike = BIKES.find((q) => q.id === id); } again(); } };
  const burst = useRef(0), hush = () => clearInterval(burst.current), one = (id, d) => { see('gun', id); bench.shot(id, lvl, d); if (!d) stage.current.fire(); }, fire = (id, cd) => { hush(); one(id); burst.current = setInterval(() => { bench.shot(id, lvl); stage.current.fire(); }, cd * 1000); };
  const say = () => {
    const out = [...Object.entries(notes).map(([id, n]) => { const L = id.startsWith('look '), at = (n.marks || []).map((m, i) => `\n  mark ${i + 1} at ${m.p.join(', ')}${m.how ? ` (${m.how})` : ''}: ${m.say || '(no words)'}`).join(''); return `${L || id.startsWith('numbers ') ? '' : 'sound '}${id}: ${[n.is, n.say].filter(Boolean).join(', ')}${at}`; }), ...(bal.lines || [])].join('\n') || 'no notes yet';
    navigator.clipboard?.writeText(out).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };
  // gone for good, so it asks once. wiped: the text fields keep their own words, and start again with it
  const count = Object.keys(notes).length + (bal.lines?.length || 0), clear = () => { if (!sure) return setSure(true); setNotes({}); setBal({}); setWiped((n) => n + 1); setSure(false); };
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const verdict = (id, ask) => (
    <span className="sb-mark">{['GOOD', 'NOT RIGHT'].map((v) => <button key={v} className={notes[id]?.is === v ? 'on' : ''} aria-pressed={notes[id]?.is === v} onClick={() => set(id, (n) => ({ ...n, is: n.is === v ? '' : v }))}>{v}</button>)}{ask && <input key={`${id} ${wiped}`} type="text" defaultValue={notes[id]?.say || ''} placeholder={ask} aria-label={ask} onBlur={(e) => { const v = e.target.value.trim(); set(id, (n) => ({ ...n, say: v })); }} />}</span>
  );
  const mood = (id) => (notes[id]?.is === 'GOOD' ? 'is-good' : notes[id]?.is ? 'is-bad' : '');

  const row = ({ id, name, what, tint, onSee, on, children }) => (
    <li key={id} className={`sb-row ${mood(id)} ${on ? 'is-shown' : ''}`} data-testid={`row-${id}`}>
      {onSee ? <button className="sb-name" style={{ '--tint': tint }} onClick={onSee} aria-pressed={on}><b>{name}</b><small>{what}</small></button> : <span className="sb-name"><b>{name}</b><small>{what}</small></span>}
      <span className="sb-play">{children}</span>{verdict(id, 'what is wrong with the sound?')}
    </li>
  );
  const worns = (kind, sections) => sections.map(([head, list]) => <React.Fragment key={head}><h2>{head}</h2><ul>{list.map((q) => { const id = `${kind} ${q.id}`, note = `look ${id}`; return ( // there is nothing to hear here, so the row and the stage share one note
    <li key={id} className={`sb-row ${mood(note)} ${sel.kind === kind && sel.id === q.id ? 'is-shown' : ''}`} data-testid={`row-${id}`}>
      <button className="sb-name" style={{ '--tint': q.tint == null ? undefined : css(q.tint) }} onClick={() => see(kind, q.id)} aria-pressed={sel.kind === kind && sel.id === q.id}><b>{q.name}</b><small>{q.what}</small></button>
      <span className="sb-play" onClickCapture={() => see(kind, q.id)}>{verdict(note)}</span>
    </li>); })}</ul></React.Fragment>);
  const pick = (label, opts, on, go) => <span className="sb-pick" role="group" aria-label={label}>{opts.map(([v, n]) => <button key={String(v)} className={on === v ? 'on' : ''} aria-pressed={on === v} onClick={() => go(v)}>{n}</button>)}</span>;
  const pose = pick('Pose', [['stand', 'Standing'], ['sit', sel.kind === 'rider' ? 'On their own machine' : `Sitting on ${b.name}`]], fit.pose, (v) => dress({ pose: v }));
  const gun = ([id, w], what) => { const cd = w.levels?.[Math.min(lvl, w.levels.length) - 1]?.cd ?? WEAPONS[w.base]?.levels[1].cd ?? 0.5; return row({ id: `gun ${id}`, name: w.name, what, tint: w.color, on: sel.kind === 'gun' && sel.id === id, onSee: () => see('gun', id), children: <>
    <button onClick={() => one(id)}>SHOT</button><button {...hold(() => fire(id, cd), hush)}>HOLD TO FIRE</button>
    {LOST[id] ? HAS[id].map((p) => <button key={p} className="low" onClick={() => { see('gun', id); bench.lost(id, p); }}>{PART[p]}</button>) : <><button className="low" onClick={() => one(id, 15)}>RIVAL, 15 M</button><button className="low" onClick={() => one(id, 60)}>60 M</button></>}</> }); };
  const mk = <span className="sb-pick">{[1, 2, 3].map((n) => <button key={n} className={lvl === n ? 'on' : ''} aria-pressed={lvl === n} onClick={() => setLvl(n)}>MK{n}</button>)}</span>;

  return <>
    {fight && <PitFight key={fight.n} at={fight} pit={pit} bike={b.id} volume={bench.volume} end={(r, to) => { if (r) setPast((q) => ({ ...q, [r.name]: r.how })); enter(to); }} />}
    {trip && <HaulTrial key={trip.n} at={trip} bike={b.id} volume={bench.volume} again={() => setOut(trip.h)} end={(how) => { if (how) setEnds((q) => ({ ...q, [trip.id]: how })); setTrip(null); }} />}
    {leg && <RideTrial key={leg.n} at={leg} bike={b.id} told={(r) => setRides((q) => [r, ...q].slice(0, 12))} end={() => setLeg(null)} />}
    <div className="sb" hidden={!!fight || !!trip || !!leg}>
      <header>
        <h1>SANDBOX</h1>
        <div className="sb-meter" ref={meter}><b>{b.name}</b><span><i>0</i> km/h</span><span>gear <em>-</em></span><div /></div>
        {!away && tab !== 'numbers' && <><button className="big" data-testid="gas" {...hold(() => { if (!bench.engineOn) { bench.sit(bench.bike); again(); } bench.held.gas = 1; }, () => { bench.held.gas = 0; })}>GAS <small>W</small></button>
        <button className="big" {...hold(() => { bench.held.brake = 1; }, () => { bench.held.brake = 0; })}>BRAKE <small>S</small></button>
        <label><input type="checkbox" checked={bench.road} onChange={(e) => { const on = e.target.checked; if (!bench.engineOn) bench.sit(bench.bike); bench.road = on; again(); }} />On the road</label>
        <label><input type="checkbox" checked={bench.tunnel} onChange={(e) => { bench.tunnel = e.target.checked; again(); }} />In a tunnel</label></>}
        <label>Volume<input type="range" min="0" max="1.6" step="0.05" value={bench.volume} onChange={(e) => { bench.loud(+e.target.value); again(); }} /></label>
        <button data-testid="silence" onClick={() => { bench.stop(); hush(); again(); }}>SILENCE</button>
        <button onClick={say} data-testid="copy">{copied ? 'COPIED' : `COPY MY NOTES (${count})`}</button><button onClick={clear} disabled={!count} data-testid="clear">{sure ? `SURE? DELETE ${count}` : 'CLEAR MY NOTES'}</button><a href="/">TO THE GAME</a>
      </header>

      <main className={tab === 'numbers' ? 'is-wide' : ['areas', 'story'].includes(tab) ? 'is-alone' : undefined}>
        <section className="sb-list">
          <nav>{Object.entries(TABS).map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} data-testid={`tab-${k}`} onClick={() => { setTab(k); bench.wake(); bench.fetch(k); }}>{n}</button>)}</nav>
          {tab === 'bikes' && <><p>Click a name to see it. Hold GAS to rev on the spot, or switch on “On the road” and ride through the gears.</p>
            <ul>{BIKES.map((q) => row({ id: `bike ${q.id}`, name: q.name, what: KIND[q.id] || '', tint: `#${q.colors.body.toString(16).padStart(6, '0')}`, on: b.id === q.id, onSee: () => see('bike', q.id), children: <>
              <button className={b.id === q.id && bench.engineOn && !bench.ride ? 'on' : ''} onClick={() => { see('bike', q.id); bench.sit(q); again(); }}>SIT ON IT</button><button data-testid={`play-${q.id}`} onClick={() => { see('bike', q.id); bench.play(q); again(); }}>PLAY A RIDE</button><button className="low" onClick={() => { bench.past(q); again(); }}>GOES PAST YOU</button></> }))}</ul></>}
          {tab === 'skids' && <><p>Hold a button. The tyre belongs to {b.name}: pick another bike to change it.</p>
            <div className="sb-pick">{Object.entries(GROUNDS).map(([k, n]) => <button key={k} className={bench.ground === k ? 'on' : ''} aria-pressed={bench.ground === k} onClick={() => { bench.ground = k; again(); }}>{n}</button>)}<label><input type="checkbox" checked={bench.wet} onChange={(e) => { bench.wet = e.target.checked; again(); }} />Rain</label></div>
            <ul>{SLIPS.map(([k, n, v]) => row({ id: `skid ${k}`, name: n, what: `on ${GROUNDS[bench.ground]?.toLowerCase()}${bench.wet ? ', wet' : ''}`, children: <button {...hold(() => bench.slide(k, v), () => bench.slide(null))}>HOLD</button> }))}</ul></>}
          {tab === 'hand' && <><p>{mk}The ones after the shop’s five are relics: nobody sells them, people pay you with them, and any dealer makes them better. Each has a model of its own, and handles like the shop gun it is counted with.</p><ul>{Object.entries(WEAPONS).map((g) => gun(g, 'from the shop'))}{Object.entries(UNIQUES).map((g) => gun(g, g[1].does || `relic, ${g[1].damageType}`))}</ul></>}
          {tab === 'lost' && <><p>{mk}</p><ul>{Object.entries(LOST).map((g) => gun(g, g[1].does))}</ul></>}
          {tab === 'wear' && <><p>Everything a rider can wear. Click a name to see it on somebody.</p>{worns('wear', WEARS)}</>}
          {tab === 'riders' && <><p>Everybody with a look of their own, as you meet them on the road.</p>{worns('rider', RIDERS)}</>}
          {wounds && <><p>Pick what hits them, then click on the rider: that is where it lands.</p>
            <div className="sb-pick">{pick('Armour', [[false, 'Through the armour'], [true, 'The armour held']], harm.held, (held) => setHarm({ ...harm, held }))}{pick('How hard', [[0.7, 'Light'], [1, 'Pistol'], [1.6, 'Heavy']], harm.size, (size) => setHarm({ ...harm, size }))}</div>
            <ul>{HARM.map(([id, name, what, tint]) => <li key={id} className={`sb-row ${mood(`look wound ${id}`)} ${harm.type === id ? 'is-shown' : ''}`} data-testid={`row-wound ${id}`}>
              <button className="sb-name" style={{ '--tint': tint }} onClick={() => setHarm({ ...harm, type: id })} aria-pressed={harm.type === id}><b>{name}</b><small>{what}</small></button>
              <span className="sb-play"><button data-testid={`hit-${id}`} onClick={() => { const h = { ...harm, type: id }; setHarm(h); stage.current.shoot(h); }}>ANYWHERE</button>{verdict(`look wound ${id}`)}</span></li>)}</ul>
            <div className="sb-pick"><button data-testid="wound-limb" onClick={() => stage.current.limb()}>TAKE SOMETHING OFF</button><button data-testid="wound-open" onClick={() => stage.current.open()}>CUT THEM OPEN</button><button data-testid="wound-half" onClick={() => stage.current.mend(0.5)}>HEAL HALF</button><button data-testid="wound-none" onClick={() => stage.current.mend()}>WHOLE AGAIN</button></div></>}
          {tab === 'pit' && <PitList {...{ past, verdict, mood }} go={enter} />}
          {tab === 'hauls' && <HaulList {...{ haul, verdict, mood }} past={ends} set={pickHaul} go={(o) => setOut({ ...haul, ...o })} />}
          {tab === 'ride' && <RideList {...{ ...road, verdict, mood }} />}
          {tab === 'perks' && <PerkList {...{ verdict, mood }} />}
          {tab === 'areas' && <Areas />}
          {tab === 'story' && <Story />}
          {tab === 'numbers' && <Suspense fallback={<p>Loading…</p>}><Numbers {...{ num, bal, setBal, sel, see, lvl, setLvl, parts, setParts, verdict, mood, pick }} set={(o) => setNum((q) => ({ ...q, ...o }))} fire={(r, at, dist, nums) => { aim({ gun: r.id, mount: r.kind === 'mount', lvl: at, dist: dist > 40 ? 50 : dist > 20 ? 25 : dist, nums }); setTab('range'); }} /></Suspense>}
          {tab === 'range' && <RangeList {...{ ask, game, verdict, mood, pick, hold }} set={aim} />}
          {tab === 'mounts' && <><p>{mk}</p><ul>{Object.entries(BIKE_GUNS).map(([id, w]) => row({ id: `mount ${id}`, name: w.name, what: `${w.what}. ${w.does}`, tint: w.color, on: sel.kind === 'mount' && sel.id === id, onSee: () => see('mount', id), children: <>
            <button onClick={() => { see('mount', id); bench.mount(id, ''); }}>SHOT</button>{(HAS[id] || ['!']).map((p) => <button key={p} className="low" onClick={() => { see('mount', id); bench.mount(id, p); }}>{BACK[p]}</button>)}</> }))}</ul></>}
        </section>

        {tab === 'pit' && <PitStage {...{ pit, pick }} go={enter} set={(o) => setPit((q) => ({ ...q, ...o }))} />}
        {tab === 'ride' && <RideStage {...{ ...road, pick }} bike={b.id} setBike={(id) => see('bike', id)} />}
        {tab === 'hauls' && <HaulStage {...{ haul, pick }} bike={b.id} set={pickHaul} go={(o) => setOut({ ...haul, ...o })} />}
        {tab === 'range' && <RangeStage {...{ ask, game, pick }} set={aim} bike={b.id} volume={bench.volume} />}
        <section className="sb-stage" hidden={away}>
          <div className="sb-view" ref={mount} data-testid="view">{marks.map((m, i) => <span key={i} className="sb-pin" ref={(el) => { pinEls.current[i] = el; }}><b>{i + 1}</b></span>)}</div>
          <div className="sb-bar">
            <span className="sb-pick" role="group" aria-label="Look from">{Object.keys(LOOKS).map((k) => <button key={k} onClick={() => stage.current.look(k)}>{ANGLE[k]}</button>)}</span>
            <span className="sb-pick" role="group" aria-label="Light">{Object.entries(LIGHTS).map(([k, [n]]) => <button key={k} className={light === k ? 'on' : ''} aria-pressed={light === k} onClick={() => setLight(k)}>{n}</button>)}</span>
          </div>
          {people && tab !== 'numbers' && <div className="sb-bar"><span className="sb-pick">Cubes{pick('Cubes', CUBES, cell, setCell)}</span></div>}
          {sel.kind === 'wear' && tab !== 'numbers' && <div className="sb-bar">
            {pose}{pick('Outfit', [[false, 'Only this'], [true, 'With my outfit']], fit.mine, (mine) => dress({ mine, ...(mine && myBody()) }))}
            <span className="sb-pick">Armour{pick('Armour', [0, 1, 2, 3].map((n) => [n, n || 'none']), fit.plate, (plate) => dress({ plate }))}</span>
            {[['sex', 'Body'], ['frame', 'Build'], ['height', 'Height']].map(([k, label]) => <React.Fragment key={k}>{pick(label, BODY[k].map(([v, n]) => [v, cap(n)]), fit[k], (v) => dress({ [k]: v }))}</React.Fragment>)}
          </div>}
          <div className="sb-bar">
            {clothes ? <>
              {sel.kind === 'rider' && pose}
              {tints.length > 1 && <span className="sb-pick" role="group" aria-label="Colour">{tints.map(([c, hue]) => <button key={hue + c} className={`sb-dye ${(wears.dye ?? tints[0][0]) === c ? 'on' : ''}`} style={{ '--c': hue }} aria-pressed={(wears.dye ?? tints[0][0]) === c} title={c == null ? 'As the machine' : hue} aria-label={c == null ? 'As the machine' : hue} onClick={() => dress({ dye: { ...fit.dye, [sel.id]: c } })} />)}</span>}
              {fit.pose === 'sit' && <label>Lean<input type="range" min="-50" max="50" value={lean} onChange={(e) => setLean(Math.abs(+e.target.value) < 4 ? 0 : +e.target.value)} /></label>}</>
              : sel.kind === 'bike' ? <>
              <label><input type="checkbox" checked={rider} onChange={(e) => setRider(e.target.checked)} />Rider</label>
              <span className="sb-pick" role="group" aria-label="Upgrades">Upgrades{Array.from({ length: topOf('engine') + 1 }, (_, n) => n).map((n) => <button key={n} className={parts === n ? 'on' : ''} aria-pressed={parts === n} onClick={() => setParts(n)}>{n || 'none'}</button>)}</span>
              <label>Lean<input type="range" min="-50" max="50" value={lean} onChange={(e) => setLean(Math.abs(+e.target.value) < 4 ? 0 : +e.target.value)} /></label></>
              : sel.kind !== 'gear' && <label><input type="checkbox" checked={worn} onChange={(e) => setWorn(e.target.checked)} />{sel.kind === 'gun' ? 'In the hand of a rider' : `On ${b.name}`}</label>}
            <label><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} />Turn by itself</label>
          </div>
          <div className={`sb-look ${mood(lookId)}`}>
            <h2>{nameOf(sel)} <small>{tight && <em>There is no room for it with {tight} on. </em>}Drag to turn, scroll to come closer, right drag to move. {wounds ? 'Click on the rider to shoot there.' : 'Click a spot on the model to mark it.'}</small></h2>
            {sel.kind === 'bike' && <BikeBars bike={applyUpgrades(BIKES.find((q) => q.id === sel.id), Object.fromEntries(ON_BIKE.map((k) => [k, parts])))} />}
            {verdict(lookId, 'what is wrong with the look?')}
            {marks.map((m, i) => <div className="sb-spot" key={m.p.join()}><b>{i + 1}</b><input type="text" autoFocus={!m.say && i === marks.length - 1} defaultValue={m.say} placeholder="what is wrong here?" aria-label={`Mark ${i + 1}`} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={(e) => { const v = e.target.value.trim(); set(lookId, (n) => ({ ...n, marks: n.marks.map((x, j) => (j === i ? { ...x, say: v } : x)) })); }} />{m.how && m.how !== posed && <small>{m.how}</small>}<button onClick={() => set(lookId, (n) => ({ ...n, marks: n.marks.filter((_, j) => j !== i) }))}>REMOVE</button></div>)}
          </div>
        </section>
      </main>
    </div>
  </>;
}
