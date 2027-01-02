import React, { useEffect, useRef, useState } from 'react';
import { Bout } from '../game/brawl/bout.js';
import { pitOf, seedOf, settle, into } from '../game/brawl/purse.js';
import { PITS, inWords } from '../game/brawl/ladder.js';
import { pitWith } from '../game/brawl/pitSide.js';
import { matesAfter } from '../game/brawl/mates.js';
import { opLine } from '../game/ops.js';
import { RECRUITS } from '../game/faction.js';
import { loadCareer } from '../game/career.js';
import { prizes } from '../game/brawl/pitTalk.js';
import { USE as BAG, youOf } from '../game/brawl/you.js';
import { TINT, gunModel, loadArsenal } from '../game/weapons.js';
import { SETTLEMENTS, saveRpg } from '../game/rpg.js';
import { Flesh, percent } from '../game/life.js';
import { lying, searched } from '../game/brawl/spoils.js';
import { listOf } from '../game/wounds.js';
import { TOWNSFOLK } from '../game/townTalk.js';
import { GOODS } from '../game/goods.js';
import { cap } from '../game/missions.js';
import { Choices, Stop } from './Results.jsx';
import { isTouchDevice } from './TouchControls.jsx';
import { LoadTip } from './Tip.jsx';
import { LifeNews } from './Life.jsx';
import Search from './Search.jsx';
import { levelSays } from './Points.jsx';
import { play } from './uiSound.js';
import { grunge } from './grunge.js';
import './menu.css';
import './race.css';
import './arena.css';
import './brawl.css';
import './road.css';
import { tape } from '../game/money.js';

// ---------------------------------------------------------------------------
// THE PIT on screen: loading card, the fight with its panel along the bottom,
// and what came of it. The save changes in one place, over(), once a fight, and
// closing the page changes nothing.
//   town, rpg, setRpg   whose pit, and the save
//   alone               in the pit: your riders stay outside
//   onDone()            back to whoever sent you
//   open                a fight by the road instead of one in the pit (RoadScreen.jsx): { R: { name, ground }, seed, foes, mates, story,
//                       place: what the pause says, over(how, bout): writes it down -> end, page(end): what comes up then,
//                       stop: how to give up everything it belongs to (Haul.jsx),
//                       search: { s, keep(s), write, done(s) }: the save with what the others left (spoils.js), so you can go through it before the last page }
//   trial               a fight that saves nothing (tests, the sandbox): { rung, seed }, and if you like
//                       gun { id, mark }, plate, style: instead of your own, crew: who goes in with you, as mates.js has them. after(summary): what the last
//                       page offers, out: one more line in the pause, open(bout): it is there
// ---------------------------------------------------------------------------
const SEEN = 'motomad-pit';
const NOTES = { bandage: (v) => `Gives back ${v.salve}% of your life and closes one bad wound`, filler: 'Gives back all of your life', powder: 'Throw it. It hurts everybody within two hexes', cans: 'Throw it. Animals stop to eat it' };
const heard = (k) => { try { const s = JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; if (s[k] >= 2) return false; s[k] = (s[k] || 0) + 1; localStorage.setItem(SEEN, JSON.stringify(s)); return true; } catch { return false; } }; // a line of help, twice each
const once = (told = new Set()) => (k) => !told.has(k) && !!told.add(k);

export default function BrawlScreen({ town, bikeId, rpg, setRpg, onDone, trial = null, open = null, alone = false }) {
  const mount = useRef(null), bout = useRef(null), was = useRef(trial && !open ? { ...rpg, location: town, pit: { rung: { [town]: trial.rung }, last: {} } } : rpg), told = useRef(false), P = useRef(null); P.current ||= open ? { R: open.R, i: 0, n: 1 } : (() => { const p = pitOf(was.current, town), side = pitWith(was.current, town, { bikeId, career: loadCareer(), arsenal: loadArsenal() }, { alone, trial }); return { ...p, side, R: { ...p.R, name: side.title } }; })();
  const { R, i, n, side } = P.current, [v, set] = useState(null), [ready, setReady] = useState(false), [up, setUp] = useState(false), [paused, setPaused] = useState(false), [bag, setBag] = useState(null), [end, setEnd] = useState(null), [look, setLook] = useState(null), [mine, setMine] = useState(null),  home = SETTLEMENTS[town]?.name || cap(town), touch = isTouchDevice();

  useEffect(() => {
    let B = null; const t = setTimeout(() => { // the card first, then the long build
      const s = was.current, { w, style: st, plate, mods, mark, you } = youOf(s, bikeId, trial), life = into(s);
      const flesh = new Flesh(you, life, mods), g = gunModel(w.id), folk = TOWNSFOLK[town] || {}, host = open ? null : Object.values(folk).find((c) => c?.id === PITS[town].host) || null;
      B = new Bout(mount.current, { town, R, seed: open?.seed ?? trial?.seed ?? seedOf(s, town), hue: PITS[town]?.hue, open, side, you, flesh, look: { bikeId, gun: g, gunLvl: mark, tint: w.unique ? TINT[w.damageType] : null, plate, gear: s.gear, wounds: life.wounds, style: st }, host, onChange: set, onOver: (how) => over(how), says: trial ? once() : heard, touch });
      B.you.harm = { list: () => listOf(B.world.cast[0].r), crew: () => Object.fromEntries(B.f.all.filter((a) => a.i && !a.foe && !a.guest).map((a) => [a.id, listOf(B.world.cast[a.i].r)])) }; B.you.flash = (m) => B.tell(low(m) + '.', 'good'); bout.current = window.__brawl = B; set(B.state); trial?.open?.(B); B.world.warm(); B.meet(); setReady(true);
    }, 120);
    return () => { clearTimeout(t); if (!B) return; B.dispose(); bout.current = null; if (window.__brawl === B) window.__brawl = null; };
  }, [town, bikeId]);

  // how it ended, once. A moment to look at it, then the sheet
  const search = open ? open.search : mine && { s: mine, write: trial ? null : saveRpg, keep: (q) => { setMine(q); if (!trial) setRpg(q); } }, bodies = useRef(null); bodies.current = search?.s;
  const last = (e, how) => setTimeout(() => { if (how === 'won' && bodies.current && lying(bodies.current).some((b) => b.things.length)) setLook(e); else setEnd(e); }, how === 'won' ? 1500 : 1100); // won, and somebody is lying there: their things first
  const over = (how) => { if (told.current) return; told.current = true; setBag(null); const B = bout.current; if (open) { last(open.over(how, B), how); return; } const { state, summary } = settle(was.current, town, { how, out: B.you.flesh?.out?.() ?? null, used: B.you.used || {}, mates: side.mates.length ? matesAfter(B.f) : null, down: B.f.all.filter((a) => a.foe && a.out === 'down') }, trial ? () => {} : undefined); if (!trial) setRpg(state); summary.fell = how === 'won' && B.you.out === 'down'; setMine(state); last(summary, how); };
  const looked = () => { const q = searched(search.s, search.write); if (search.done) search.done(q); else search.keep(q); setLook(null); setEnd(look); };
  const hold = (on) => { const B = bout.current; if (!B) return; B.world.paused = on; setPaused(on); }, quit = () => { hold(false); const B = bout.current; if (B && !B.over) { B.over = 'lost'; B.mine = false; B.hint(); over('lost'); } };
  const keys = useRef(null); keys.current = (e) => { if (e.repeat || !up || end || look) return; if (e.key === 'Escape') { if (paused) return; if (bag) setBag(null); else if (bout.current?.mode !== 'act') bout.current.back(); else { e.stopPropagation(); hold(true); } } else if (/^[bg]$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !paused && v?.mine) { const k = /b/i.test(e.key) ? 'bag' : 'arms'; setBag((q) => (q === k ? null : k)); play('move'); } else if (bag === 'arms' && !paused && v?.mine && armsOf(v)[LETTERS.indexOf(e.key)]) { e.stopPropagation(); e.preventDefault(); const [kind, g] = armsOf(v)[LETTERS.indexOf(e.key)]; setBag(null); bout.current.draw(kind, g.id); } };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  useEffect(() => { if (!v?.mine) setBag(null); }, [v?.mine]);
  const B = bout.current, some = v ? BAG.filter((k) => v.bag[k] > 0) : [];

  return (
    <div className={`race-screen brawl-screen${touch ? ' touch' : ''}`} data-testid="brawl-screen">
      <div className="canvas-mount" ref={mount} />
      {v && up && !end && !look && (
        <div className="mm bw" style={grunge().vars} data-testid="brawl-hud">
          <div className="bw-top"><b>{R.name}</b><span data-testid="brawl-whose">{v.whose === 'YOU' && v.crew.length > 0 ? `YOUR TURN, ROUND ${Math.max(1, v.turn)}` : v.whose === 'YOU' || !v.whose ? `TURN ${Math.max(1, v.turn)}` : `${v.whose}’S TURN`.replace('S’S', 'S’')}</span></div>
          {v.crew.length > 0 && <Crew v={v} B={B} touch={touch} />}
          <ol className="bw-log" data-testid="brawl-log" style={{ '--n': v.crew.length }}>{v.log.slice(touch ? -3 : -5).map((l) => <li key={l.n} className={l.k}>{l.t}</li>)}</ol>
          {v.inMark && v.mine && <div className="bw-warn" role="alert">THE NEXT SHOT LANDS WHERE {v.me.i ? `${v.me.name} STANDS` : 'YOU STAND'}</div>}
          {v.aim && <Parts B={B} aim={v.aim} ap={v.ap} />}
          {v.mode === 'aim' && !v.aim && <div className="bw-say">Choose whom to aim at.</div>}
          {(v.mode === 'powder' || v.mode === 'cans') && <div className="bw-say">Choose where to throw it. {touch ? '' : 'Esc puts it back into the bag.'}</div>}
          {bag === 'arms' && <Arms v={v} touch={touch} pick={(kind, id) => { setBag(null); B.draw(kind, id); }} />}
          {bag === 'bag' && <div className="bw-bag" data-testid="brawl-bag">{BAG.map((k) => { const have = v.bag[k] || 0; return <button key={k} disabled={!have || v.ap < v.bagAp} data-testid={`use-${k}`} onClick={() => { setBag(null); if (k === 'powder' || k === 'cans') B.pick(k); else B.use(k); }}><b>{low(GOODS[k].name)}</b><i>{have}</i><small>{k === 'bandage' ? NOTES[k](v) : NOTES[k]}</small></button>; })}<p>Using an item costs {v.bagAp} AP.{v.crew.length > 0 && ` All of you share one bag. This is for ${v.me.i ? Name(v.me.name) : 'you'}.`}</p></div>}
          <Panel v={v} B={B} bag={bag} setBag={setBag} some={some.length} touch={touch} />
          <div className="bw-side"><button onClick={() => hold(true)} aria-label="Pause" data-testid="brawl-hold"><svg viewBox="0 0 24 24"><path d="M7 4h3.6v16H7zM13.4 4H17v16h-3.6z" /></svg></button>{[-1, 1].map((d) => <button key={d} title={d < 0 ? 'Turn the view left (Q)' : 'Turn the view right (E)'} onClick={() => B.turn(d)} aria-label={d < 0 ? 'Turn the view left' : 'Turn the view right'}><svg viewBox="0 0 24 24" style={d < 0 ? null : { transform: 'scaleX(-1)' }}><path d="M4 9l5-5v3.2c6 .2 10 3.6 11 11.8-2.4-4.6-5.6-6.4-11-6.4V15z" /></svg></button>)}{v.loose && !v.over && <button onClick={(e) => { e.currentTarget.blur(); B.home(); }} aria-label="Show everybody again" title="Show everybody again (C)" data-testid="brawl-home"><svg viewBox="0 0 24 24"><path d="M3 3h6.4v2.6H5.6v3.8H3zM14.6 3H21v6.4h-2.6V5.6h-3.8zM3 14.6h2.6v3.8h3.8V21H3zM18.4 14.6H21V21h-6.4v-2.6h3.8zM12 8.6a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8z" /></svg></button>}</div>
        </div>
      )}
      <div className="mm arena-card" style={grunge().vars}><LoadTip at={trial ? null : open ? 'open' : 'pit'} ready={ready} title={R.name} image={`town-${town}`} go={open ? 'START' : 'START THE FIGHT'} onOpen={() => { setUp(true); bout.current?.begin(); }} /></div>
      {paused && (
        <div className="mm rr rr-pause" style={grunge().vars} data-stops-keys="1" data-testid="brawl-pause"><div className="rr-left">
          <div className="mm-tag">{open ? open.place : `THE PIT OF ${home}`}</div><h2 className="mm-title">PAUSED</h2>
          {open?.stop ? <Stop stop={open.stop} onResume={() => hold(false)} extra={[{ name: 'GIVE UP', line: 'This fight counts as lost', go: quit, test: 'give-up' }]} /> : <Choices items={[{ name: 'RESUME', go: () => hold(false), test: 'resume' }, { name: 'GIVE UP', line: 'Counts as lost', go: quit, test: 'give-up' }, ...(trial?.out ? [trial.out] : [])]} onEsc={() => hold(false)} />}
        </div></div>
      )}
      {look && !end && B && <Search B={B} s={search.s} keep={search.keep} write={search.write} bikeId={bikeId} touch={touch} onDone={looked} />}
      {end && open && open.page(end)}
      {end && !open && <Sheet end={end} R={R} i={i} n={n} town={town} home={home} items={trial?.after?.(end)} onDone={() => onDone({ town, id: PITS[town].host, how: end.how, top: !!end.top, trust: !!end.trust })} />}
    </div>
  );
}

// everything there is to change to: [guns or blows, one of them (bout.js arms)], in the order of the list and of its keys
const LETTERS = '1234567890', armsOf = (v) => [...v.guns.map((g) => ['gun', g]), ...v.blows.map((g) => ['blow', g])];
function Arms({ v, pick, touch }) {
  const mates = v.crew.length > 0, L = armsOf(v), row = ([kind, g], k) => { const free = g.one, cant = !free && v.ap < 1, d = g.lo === g.hi ? g.lo : `${g.lo} to ${g.hi}`;
    return <button key={g.id} className={g.now ? 'on' : ''} disabled={cant || g.now} aria-current={g.now || undefined} onClick={() => pick(kind, g.id)} data-testid={`arm-${g.id}`}>{!touch && k < 10 && <kbd>{LETTERS[k]}</kbd>}<b>{g.name}{g.lvl > 1 && <u>MK{g.lvl}</u>}</b><em>{g.now ? 'IN YOUR HAND' : free ? 'FREE' : '1 AP'}</em><small>{g.n > 1 ? `${g.n} × ` : ''}{d} damage, {g.ap} AP{kind === 'gun' ? `, ${g.left} ${g.left === 1 ? 'shot' : 'shots'} left` : g.reach > 1 ? `, reaches ${g.reach} hexes` : ''}</small></button>; };
  return (
    <div className="bw-bag bw-arms" data-testid="brawl-arms"><div className="bw-list">
      {v.guns.length > 0 && <h3>GUNS</h3>}{L.map((x, k) => (x[0] === 'gun' ? row(x, k) : null))}
      <h3>MELEE WEAPONS</h3>{L.map((x, k) => (x[0] === 'blow' ? row(x, k) : null))}
    </div><p>{v.me.i ? `${Name(v.me.name)} uses the gun you lent them and the tyre iron. You can only change your own weapons.` : `Changing your weapon costs 1 AP. ${v.guns.length > 1 ? 'All your guns use the same charge. ' : ''}${mates ? 'Guns you lent to your crew are not here.' : ''}`}</p></div>
  );
}

// where to hit: one press, or its number
function Parts({ B, aim, ap }) {
  return (
    <div className="bw-parts" data-testid="brawl-parts"><h3>{aim.name}</h3>
      {aim.parts.map((p, k) => <button key={p.k} disabled={!p.ok || !!p.why || ap < p.ap} data-testid={`part-${p.k}`} onClick={() => B.hit(aim.i, p.k)}><kbd>{k + 1}</kbd><b>{p.name}</b><i>{p.ok ? `${p.chance}%` : '-'}</i><small>{p.ok ? p.why ? low(p.why) : p.tip : p.why ? low(p.why) : ''}</small><em>{p.ap} AP</em></button>)}
      <button className="bw-x" onClick={() => B.back()} data-testid="aim-back">BACK</button>
    </div>
  );
}
const Cap = (s) => s[0].toUpperCase() + s.slice(1), Name = (s) => s.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());

// yours: who they are, how they are, and who can go now. Press one, or its number, and it is their turn first
function Crew({ v, B, touch }) {
  const all = v.orders === 'all';
  return (
    <div className="bw-crew" data-testid="brawl-pals">
      <ul>{v.crew.map((p) => <li key={p.i}><button className={`${p.on ? 'on' : ''} ${p.go ? 'go' : ''} ${p.out ? 'out' : ''}`} disabled={!p.go} aria-current={p.on || undefined} onClick={(e) => { e.currentTarget.blur(); B.turnTo(p.i); }} data-testid={`crew-${p.id}`} title={p.go ? `${p.name} first (${p.k})` : undefined}>
        <kbd>{p.k}</kbd><b>{p.name}</b>{p.out ? <em>{p.out === 'gone' ? 'AWAY' : 'DOWN'}</em> : <i className="bw-life"><s style={{ width: `${Math.round(p.life * 100)}%` }} /><u style={{ width: `${Math.round(p.armor * 100)}%` }} /></i>}
      </button></li>)}</ul>
      <button className="bw-orders" role="switch" aria-checked={all} aria-label="Whose turns you play" onClick={(e) => { e.currentTarget.blur(); B.order(); }} data-testid="brawl-orders" title="Whose turns you play (O)"><span>YOU CONTROL</span><b className={all ? 'on' : ''}>EVERYBODY</b><b className={all ? '' : 'on'}>ONLY YOURSELF</b>{!touch && <kbd>O</kbd>}</button>
    </div>
  );
}
const low = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase();

// what it would mean for the ones on your side
const own = (l) => <>{l.hit && <em className="bw-own hit">Hurts {l.hit} as well</em>}{l.way && <em className="bw-own">A miss can hit {l.way}</em>}</>;

function Panel({ v, B, bag, setBag, some, touch }) {
  const box = useRef(null); useEffect(() => { const fit = () => { const w = box.current?.parentElement?.clientHeight; const row = window.innerWidth < window.innerHeight * 0.8 && v.crew.length ? 0.05 : 0; if (w) B.world.lift = Math.min(0.2, (box.current.offsetHeight / w) * 0.52) - row; }; fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, [B]); // the middle of the picture is the middle of what the strip leaves free
  const mates = v.crew.some((p) => p.i && !p.out); const g = v.gun, pc = (a, b) => `${Math.max(0, Math.min(1, a / (b || 1))) * 100}%`, off = !v.mine, l = v.line;
  return (
    <div className={`bw-panel ${off ? 'off' : ''}`} ref={box}>
      <div className={`bw-body ${v.crew.length ? 'named' : ''} ${v.me.face ? 'faced' : ''}`}>
        {v.me.face && <img key={v.me.i} className="bw-face" src={v.me.face} alt="" draggable={false} />}{v.crew.length > 0 && <div className="bw-who" data-testid="brawl-me"><b>{v.me.name}</b></div>}
        <div className="bw-stat life"><span>LIFE</span><i><s style={{ width: pc(v.hp, v.hpMax) }} /></i><b>{v.hp}</b></div>
        <div className="bw-stat arm"><span>ARMOUR</span><i><s style={{ width: pc(v.armor, v.armorMax) }} /></i><b>{v.armor}</b></div>
        <div className="bw-ills">{v.bad.leg && <em>WOUNDED LEG, EACH HEX COSTS 2 AP</em>}{v.bad.arm && <em>WOUNDED ARM, YOU HIT LESS OFTEN</em>}</div>
      </div>
      <div className="bw-mid">
        <div className="bw-ap" role="meter" aria-valuemin={0} aria-valuemax={v.apMax} aria-valuenow={v.ap} aria-label="Action points" data-testid="brawl-ap" data-ap={v.ap}><span>AP</span>{Array.from({ length: v.apMax }, (_, i) => <i key={i} className={i < v.ap ? (i >= v.ap - v.cost ? 'use' : 'on') : ''} />)}<b>{v.mine ? v.cost ? `${v.ap} - ${v.cost}` : v.ap : ''}</b></div>
        <div className="bw-line">{l ? l.why ? l.tip ? <><b>{low(l.why)}</b><small>{l.tip}</small></> : <><b>{l.name}</b> {low(l.why)}</> : l.blast ? <><b>{low(l.name)}</b> {l.hit ? '' : `${l.name === 'FUEL' ? 'Explodes, and hurts' : 'Hurts'} everybody within two hexes`}{own(l)}</> : <><b>{l.name}</b> {l.fist ? `with ${/^THE /.test(v.iron.name) ? '' : 'the '}${v.iron.name.toLowerCase()}, ` : ''}{l.lo === l.hi ? l.lo : `${l.lo} to ${l.hi}`} damage{own(l)}{l.list.length > 0 && <small data-testid="brawl-sum">{l.list.map(([t, n], k) => `${low(t)} ${k && n > 0 ? '+' : ''}${n}`).join(', ')}</small>}</> : v.mine ? <span className="bw-quiet">{touch ? 'Tap an enemy to attack. To walk, tap the ground twice.' : 'Click an enemy to attack, or the ground to walk there.'}</span> : v.whose && v.whose !== 'YOU' && !v.over ? <button className={`bw-hurry ${v.hurry ? 'on' : ''}`} onPointerDown={() => B.hurry(true)} onPointerUp={() => B.hurry(false)} onPointerLeave={() => B.hurry(false)}>{touch ? 'HOLD TO MAKE IT FASTER' : 'HOLD SPACE TO MAKE IT FASTER'}</button> : null}</div>
      </div>
      <div className="bw-acts">
        <button className={`bw-gun ${v.fist ? 'fist' : ''}`} disabled={off || !g} onClick={() => B.swap()} data-testid="brawl-swap" title={g ? `${g.name} or ${v.iron.name} (X)` : undefined}><b>{v.fist ? v.iron.name : g?.name}</b><small>{v.fist ? `${v.iron.ap} AP, ${v.iron.reach > 1 ? `REACHES ${v.iron.reach} HEXES` : 'ONLY AT CLOSE RANGE'}` : `${g.ap} AP, ${g.shots} ${g.shots === 1 ? 'SHOT' : 'SHOTS'} LEFT`}</small>{g && <i><s style={{ width: pc(g.left, g.pool) }} /></i>}{g && <kbd>X</kbd>}</button>
        <button className={bag === 'arms' ? 'on' : ''} disabled={off} onClick={() => setBag(bag === 'arms' ? null : 'arms')} data-testid="brawl-arms-open" title="Take out another weapon (G)"><b>WEAPONS</b><kbd>G</kbd></button>
        <button className={v.mode === 'aim' ? 'on' : ''} disabled={off} onClick={() => B.aim()} data-testid="brawl-aim"><b>AIM</b><kbd>F</kbd></button>
        <button className={v.dry && v.ap >= 2 ? 'hot' : ''} disabled={off || v.fist || !g || g.left >= g.pool || v.ap < 2} onClick={() => B.charge()} data-testid="brawl-charge"><b>CHARGE</b><small>2 AP</small><kbd>R</kbd></button>
        <button className={bag === 'bag' ? 'on' : ''} disabled={off || !some} onClick={() => setBag(bag === 'bag' ? null : 'bag')} data-testid="brawl-bag-open"><b>BAG</b><kbd>B</kbd></button>
        <button className={(v.gate && v.turn > 1) || v.way ? 'hot' : ''} disabled={off} onClick={() => B.leave()} data-testid="brawl-leave"><b>{v.gate ? v.open ? 'RUN AWAY' : 'LEAVE THE PIT' : v.way ? v.open ? 'GO TO THE END OF THE ROAD' : 'GO TO THE GATE' : 'LEAVE'}</b><kbd>L</kbd></button>
        {v.crew.length > 0 && <button className={`bw-let ${v.auto && v.too ? 'on' : ''}`} disabled={!mates || v.orders !== 'all' || !(v.mine ? v.me.i : v.auto)} onClick={(e) => { e.currentTarget.blur(); B.handOver(); }} data-testid="brawl-let" title="This rider finishes the turn without you (T)"><b>{v.auto && !v.mine ? 'THE NEXT TURN AS WELL' : 'LET THEM DECIDE'}</b><small>{v.mine && v.me.i ? `${v.me.name}, THIS TURN` : ''}</small><kbd>T</kbd></button>}
        <button className="bw-end" disabled={off} onClick={() => B.end()} data-testid="brawl-end"><b>END TURN</b><small>{v.mine && v.ap ? `KEEP ${v.ap} AP` : ''}</small><kbd>SPACE</kbd></button>
      </div>
    </div>
  );
}

// the last page
function Sheet({ end, R, i, n, town, home, items, onDone }) { // items: a trial has its own, and no next time
  const won = end.how === 'won', next = won && !end.last && !items ? PITS[town].rungs[Math.min(n - 1, i + 1)] : null, top = end.top && prizes(end.top), some = end.mates.filter((m) => m.down || m.fit < 0.995);
  return (
    <div className={`mm rr a-end ${won ? 'won' : 'lost'}`} style={grunge().vars} data-stops-keys="1" data-testid={`brawl-${end.how}`}><div className="rr-left">
      <div className="mm-tag">THE PIT OF {home}</div><h2 className="mm-title">{won ? 'YOU WON' : end.how === 'left' ? 'YOU LEFT' : 'YOU LOST'}</h2>
      <p className="a-line">{won ? `${Cap(inWords(R.name))}. ${end.fell ? 'You went down, but your crew won the fight.' : 'You are paid, and the people here will remember it.'}` : `${end.how === 'left' ? 'You left the fight, so you are not paid.' : end.mates.length ? 'You and your crew were carried out. You are not paid.' : 'You were carried out. You are not paid.'}${items ? '' : ' You can try the same fight again after your next ride.'}`}</p>
      {won && <div className="rr-sheet rr-pay"><table><tbody><tr><td>Tape</td><td /><td>+{end.pay}</td></tr><tr><td>Experience</td><td /><td>+{end.xp}</td></tr></tbody></table></div>}
      {top && <p className="a-road good" data-testid="brawl-top"><b>YOU HAVE WON EVERY FIGHT IN THIS PIT</b>You also get {top} for it.</p>}
      {end.trust && <p className="a-road good" data-testid="brawl-trust"><b>{home} TRUSTS YOU NOW</b>You have won two fights in this pit. Everything in this town is now a quarter cheaper for you.</p>}
      {next && !top && <p className="a-road good"><b>THE NEXT FIGHT: {next.name}</b>{tape(next.pay)}. You have to finish a ride first.</p>}
      {end.levelUp && !items && <p className="a-road good"><b>LEVEL {end.levelUp}</b>{levelSays()}</p>}
      {some.length > 0 && <ul className="road-facts" data-testid="brawl-mates">{some.map((m) => <li key={m.id} className={m.down ? 'bad' : ''}>{m.op ? opLine(Name(RECRUITS[m.id].name), m.op) : m.down ? `${Name(RECRUITS[m.id].name)} is hurt and stays at home for one ride.` : `${Name(RECRUITS[m.id].name)} has ${percent(m.fit)}% life left. It comes back little by little with each ride.`}</li>)}</ul>}
      {end.life && <LifeNews n={end.life} />}
      <Choices items={items || [{ name: `BACK TO ${home.toUpperCase()}`, go: onDone, test: 'to-town' }]} />
    </div></div>
  );
}
