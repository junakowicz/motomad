import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Bench, BIKES, WEAPONS, LOST, BIKE_GUNS } from './soundBench.js';
import { Stage, LIGHTS, LOOKS } from './stage.js';
import { UNIQUES } from '../game/weapons.js';
import { GROUNDS } from '../game/ground.js';
import './sandbox.css';

const KEEP = 'motomad-sandbox-notes', VIEW = 'motomad-sandbox-view', read = (store, k) => { try { return JSON.parse(store.getItem(k)) || {}; } catch { return {}; } }, write = (store, k, v) => { try { store.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
const KIND = { // what the engine is, so that you know what to listen for
  mx250: 'Old two-stroke, one iron cylinder, 250', rat: 'Old V-twin, rusty open pipes', bob: 'Old V-twin, 750, short pipes', fat: 'Big V-twin, long mufflers', motard: 'V-twin across the frame, 650, two open pipes', board: '1910s V-twin, no silencer at all', saint: 'One enormous cylinder',
  gp500: 'Superbike, four in line', regent: 'Big flat twin, 1800', akira: 'Rotary, with motors in the wheels', volt: 'Electric', fever: 'Electric, two motors', milk: 'Electric, four old muscles', tissue: 'Electric, a muscle', nature: 'Electric, two that never agree', ten: 'Electric, stepper',
};
const HAS = { second: ['~', '!'], hush: ['!'], gardener: ['!'], yesterday: ['~', '!'], heavy: ['!'], growth: ['~', '!'], nerve: ['~', '!'], learner: ['!'], spare: ['!', '~'], cells: ['!', '~'] };
const PART = { '!': 'ARRIVES', '~': 'IN BETWEEN' }, BACK = { '!': 'ARRIVES', '~': 'COMES BACK' };
const SLIPS = [['lock', 'LOCK THE BACK WHEEL', 26], ['brake', 'BRAKE HARD', 45], ['wide', 'TOO FAST IN A BEND', 40], ['spin', 'SPIN THE WHEEL', 6], ['roll', 'JUST ROLL ON IT', 28], ['off', 'RUN OFF THE ROAD', 36]];
const TABS = { bikes: 'Bikes', skids: 'Skids', hand: 'Guns in your hand', lost: 'Lost and found', mounts: 'Guns on the bike' };
const ANGLE = { corner: 'Corner', left: 'Left', right: 'Right', front: 'Front', back: 'Back', top: 'Top' };
const nameOf = (q) => (q.kind === 'bike' ? BIKES.find((b) => b.id === q.id) : q.kind === 'mount' ? BIKE_GUNS[q.id] : WEAPONS[q.id] || UNIQUES[q.id] || LOST[q.id])?.name;
const hold = (go, end) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); go(); }, onPointerUp: end, onPointerCancel: end });

export default function Sandbox() {
  const bench = useMemo(() => new Bench(), []), kept = useMemo(() => read(sessionStorage, VIEW), []), [, again] = useReducer((n) => n + 1, 0), [notes, setNotes] = useState(() => read(localStorage, KEEP)), [copied, setCopied] = useState(false);
  const [tab, setTab] = useState(kept.tab || 'bikes'), [sel, setSel] = useState(kept.sel || { kind: 'bike', id: BIKES[0].id }), [lvl, setLvl] = useState(kept.lvl || 1);
  const [rider, setRider] = useState(kept.rider ?? true), [parts, setParts] = useState(kept.parts || 0), [worn, setWorn] = useState(kept.worn || false), [light, setLight] = useState(kept.light || 'studio'), [turn, setTurn] = useState(false), [lean, setLean] = useState(0);
  const meter = useRef(null), mount = useRef(null), stage = useRef(null), pinEls = useRef({}), b = bench.bike;
  const set = (id, f) => setNotes((n) => { const q = f(n[id] || {}), all = { ...n, [id]: q }; if (!q.is && !q.say && !q.marks?.length) delete all[id]; return all; });
  const lookId = `look ${sel.kind} ${sel.id}`, look = notes[lookId] || {}, marks = look.marks || [];
  useEffect(() => write(localStorage, KEEP, notes), [notes]);

  // ---- the stage. What you look at stays put when the page reloads after a change to a model
  const latest = useRef(); latest.current = { lookId, set };
  useEffect(() => {
    if (kept.sel?.kind === 'bike') bench.bike = BIKES.find((q) => q.id === kept.sel.id) || BIKES[0];
    const s = (stage.current = new Stage(mount.current, { bench, onMark: (p) => latest.current.set(latest.current.lookId, (n) => ({ ...n, marks: [...(n.marks || []), { p, say: '' }] })) })); let first = kept.view; s.onReady = () => { if (first) s.setView(first); first = null; }; if (import.meta.env.DEV) window.__stage = s;
    const save = () => { const o = latest.current.view; write(sessionStorage, VIEW, { ...o, view: s.view() }); }; window.addEventListener('pagehide', save); return () => { save(); window.removeEventListener('pagehide', save); s.dispose(); };
  }, [bench, kept]);
  latest.current.view = { tab, sel, lvl, rider, parts, worn, light };
  useEffect(() => { stage.current.show(sel.kind === 'bike' ? { ...sel, rider, parts } : { ...sel, lvl, worn, bike: b.id }, true); }, [sel, lvl, rider, parts, worn, b.id]);
  useEffect(() => { stage.current.light(light); }, [light]); useEffect(() => { stage.current.turn(turn); }, [turn]); useEffect(() => { stage.current.lean = (lean * Math.PI) / 180; }, [lean]);
  useEffect(() => { stage.current.pins = marks.map((m, i) => [pinEls.current[i], m.p]); });

  useEffect(() => { // the needle, without asking React sixty times a second
    let id; const f = () => { id = requestAnimationFrame(f); const m = meter.current; if (!m) return; m.style.setProperty('--revs', bench.engineOn ? bench.revs : 0); m.querySelector('i').textContent = Math.round(bench.v * 3.6); m.querySelector('em').textContent = bench.engineOn ? (bench.road || bench.ride ? bench.gear : 'N') : '-'; }; f();
    const key = (on) => (e) => { if (/^(text|search|)$/.test(e.target.type ?? 'x')) return; const k = { w: 'gas', W: 'gas', s: 'brake', S: 'brake' }[e.key]; if (!k || e.metaKey || e.ctrlKey) return; e.preventDefault(); if (on && !e.repeat && !bench.engineOn) { bench.sit(bench.bike); again(); } bench.held[k] = on ? 1 : 0; };
    const d = key(true), u = key(false), off = () => { bench.held.gas = bench.held.brake = 0; bench.slide(null); hush(); }; window.addEventListener('keydown', d); window.addEventListener('keyup', u); window.addEventListener('blur', off);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); window.removeEventListener('blur', off); };
  }, [bench]);

  const see = (kind, id) => { if (sel.kind !== kind || sel.id !== id) setSel({ kind, id }); if (kind === 'bike') { if (bench.bike.id !== id) { bench.stop(); bench.bike = BIKES.find((q) => q.id === id); } again(); } };
  const burst = useRef(0), hush = () => clearInterval(burst.current), one = (id, d) => { see('gun', id); bench.shot(id, lvl, d); if (!d) stage.current.fire(); }, fire = (id, cd) => { hush(); one(id); burst.current = setInterval(() => { bench.shot(id, lvl); stage.current.fire(); }, cd * 1000); };
  const say = () => {
    const out = Object.entries(notes).map(([id, n]) => { const L = id.startsWith('look '), at = (n.marks || []).map((m, i) => `\n  mark ${i + 1} at ${m.p.join(', ')}: ${m.say || '(no words)'}`).join(''); return `${L ? '' : 'sound '}${id}: ${[n.is, n.say].filter(Boolean).join(', ')}${at}`; }).join('\n') || 'no notes yet';
    navigator.clipboard?.writeText(out).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };
  const verdict = (id, ask) => (
    <span className="sb-mark">{['GOOD', 'NOT RIGHT'].map((v) => <button key={v} className={notes[id]?.is === v ? 'on' : ''} aria-pressed={notes[id]?.is === v} onClick={() => set(id, (n) => ({ ...n, is: n.is === v ? '' : v }))}>{v}</button>)}<input key={id} type="text" defaultValue={notes[id]?.say || ''} placeholder={ask} aria-label={ask} onBlur={(e) => { const v = e.target.value.trim(); set(id, (n) => ({ ...n, say: v })); }} /></span>
  );
  const mood = (id) => (notes[id]?.is === 'GOOD' ? 'is-good' : notes[id]?.is ? 'is-bad' : '');

  const row = ({ id, name, what, tint, onSee, on, children }) => (
    <li key={id} className={`sb-row ${mood(id)} ${on ? 'is-shown' : ''}`} data-testid={`row-${id}`}>
      {onSee ? <button className="sb-name" style={{ '--tint': tint }} onClick={onSee} aria-pressed={on}><b>{name}</b><small>{what}</small></button> : <span className="sb-name"><b>{name}</b><small>{what}</small></span>}
      <span className="sb-play">{children}</span>{verdict(id, 'what is wrong with the sound?')}
    </li>
  );
  const gun = ([id, w], what) => { const cd = w.levels?.[Math.min(lvl, w.levels.length) - 1]?.cd ?? WEAPONS[w.base]?.levels[1].cd ?? 0.5; return row({ id: `gun ${id}`, name: w.name, what, tint: w.color, on: sel.kind === 'gun' && sel.id === id, onSee: () => see('gun', id), children: <>
    <button onClick={() => one(id)}>SHOT</button><button {...hold(() => fire(id, cd), hush)}>HOLD TO FIRE</button>
    {LOST[id] ? HAS[id].map((p) => <button key={p} className="low" onClick={() => { see('gun', id); bench.lost(id, p); }}>{PART[p]}</button>) : <><button className="low" onClick={() => one(id, 15)}>RIVAL, 15 M</button><button className="low" onClick={() => one(id, 60)}>60 M</button></>}</> }); };
  const mk = <span className="sb-pick">{[1, 2, 3].map((n) => <button key={n} className={lvl === n ? 'on' : ''} aria-pressed={lvl === n} onClick={() => setLvl(n)}>MK{n}</button>)}</span>;

  return (
    <div className="sb">
      <header>
        <h1>SANDBOX</h1>
        <div className="sb-meter" ref={meter}><b>{b.name}</b><span><i>0</i> km/h</span><span>gear <em>-</em></span><div /></div>
        <button className="big" data-testid="gas" {...hold(() => { if (!bench.engineOn) { bench.sit(bench.bike); again(); } bench.held.gas = 1; }, () => { bench.held.gas = 0; })}>GAS <small>W</small></button>
        <button className="big" {...hold(() => { bench.held.brake = 1; }, () => { bench.held.brake = 0; })}>BRAKE <small>S</small></button>
        <label><input type="checkbox" checked={bench.road} onChange={(e) => { const on = e.target.checked; if (!bench.engineOn) bench.sit(bench.bike); bench.road = on; again(); }} />On the road</label>
        <label><input type="checkbox" checked={bench.tunnel} onChange={(e) => { bench.tunnel = e.target.checked; again(); }} />In a tunnel</label>
        <label>Volume<input type="range" min="0" max="1.6" step="0.05" value={bench.volume} onChange={(e) => { bench.loud(+e.target.value); again(); }} /></label>
        <button data-testid="silence" onClick={() => { bench.stop(); hush(); again(); }}>SILENCE</button>
        <button onClick={say} data-testid="copy">{copied ? 'COPIED' : `COPY MY NOTES (${Object.keys(notes).length})`}</button><a href="/">TO THE GAME</a>
      </header>

      <main>
        <section className="sb-list">
          <nav>{Object.entries(TABS).map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} data-testid={`tab-${k}`} onClick={() => { setTab(k); bench.wake(); bench.fetch(k); }}>{n}</button>)}</nav>
          {tab === 'bikes' && <><p>Click a name to see it. Hold GAS to rev on the spot, or switch on “On the road” and ride through the gears.</p>
            <ul>{BIKES.map((q) => row({ id: `bike ${q.id}`, name: q.name, what: KIND[q.id] || '', tint: `#${q.colors.body.toString(16).padStart(6, '0')}`, on: b.id === q.id, onSee: () => see('bike', q.id), children: <>
              <button className={b.id === q.id && bench.engineOn && !bench.ride ? 'on' : ''} onClick={() => { see('bike', q.id); bench.sit(q); again(); }}>SIT ON IT</button><button data-testid={`play-${q.id}`} onClick={() => { see('bike', q.id); bench.play(q); again(); }}>PLAY A RIDE</button><button className="low" onClick={() => { bench.past(q); again(); }}>GOES PAST YOU</button></> }))}</ul></>}
          {tab === 'skids' && <><p>Hold a button. The tyre belongs to {b.name}: pick another bike to change it.</p>
            <div className="sb-pick">{Object.entries(GROUNDS).map(([k, n]) => <button key={k} className={bench.ground === k ? 'on' : ''} aria-pressed={bench.ground === k} onClick={() => { bench.ground = k; again(); }}>{n}</button>)}<label><input type="checkbox" checked={bench.wet} onChange={(e) => { bench.wet = e.target.checked; again(); }} />Rain</label></div>
            <ul>{SLIPS.map(([k, n, v]) => row({ id: `skid ${k}`, name: n, what: `on ${GROUNDS[bench.ground]?.toLowerCase()}${bench.wet ? ', wet' : ''}`, children: <button {...hold(() => bench.slide(k, v), () => bench.slide(null))}>HOLD</button> }))}</ul></>}
          {tab === 'hand' && <><p>{mk}The last eight are relics: one of a kind, built on the frame of a shop gun.</p><ul>{Object.entries(WEAPONS).map((g) => gun(g, 'from the shop'))}{Object.entries(UNIQUES).map((g) => gun(g, `relic, ${g[1].damageType}`))}</ul></>}
          {tab === 'lost' && <><p>{mk}</p><ul>{Object.entries(LOST).map((g) => gun(g, g[1].does))}</ul></>}
          {tab === 'mounts' && <><p>{mk}</p><ul>{Object.entries(BIKE_GUNS).map(([id, w]) => row({ id: `mount ${id}`, name: w.name, what: `${w.what}. ${w.does}`, tint: w.color, on: sel.kind === 'mount' && sel.id === id, onSee: () => see('mount', id), children: <>
            <button onClick={() => { see('mount', id); bench.mount(id, ''); }}>SHOT</button>{(HAS[id] || ['!']).map((p) => <button key={p} className="low" onClick={() => { see('mount', id); bench.mount(id, p); }}>{BACK[p]}</button>)}</> }))}</ul></>}
        </section>

        <section className="sb-stage">
          <div className="sb-view" ref={mount} data-testid="view">{marks.map((m, i) => <span key={i} className="sb-pin" ref={(el) => { pinEls.current[i] = el; }}><b>{i + 1}</b></span>)}</div>
          <div className="sb-bar">
            <span className="sb-pick" role="group" aria-label="Look from">{Object.keys(LOOKS).map((k) => <button key={k} onClick={() => stage.current.look(k)}>{ANGLE[k]}</button>)}</span>
            <span className="sb-pick" role="group" aria-label="Light">{Object.entries(LIGHTS).map(([k, [n]]) => <button key={k} className={light === k ? 'on' : ''} aria-pressed={light === k} onClick={() => setLight(k)}>{n}</button>)}</span>
          </div>
          <div className="sb-bar">
            {sel.kind === 'bike' ? <>
              <label><input type="checkbox" checked={rider} onChange={(e) => setRider(e.target.checked)} />Rider</label>
              <span className="sb-pick" role="group" aria-label="Upgrades">Upgrades{[0, 1, 2, 3].map((n) => <button key={n} className={parts === n ? 'on' : ''} aria-pressed={parts === n} onClick={() => setParts(n)}>{n || 'none'}</button>)}</span>
              <label>Lean<input type="range" min="-50" max="50" value={lean} onChange={(e) => setLean(Math.abs(+e.target.value) < 4 ? 0 : +e.target.value)} /></label></>
              : <label><input type="checkbox" checked={worn} onChange={(e) => setWorn(e.target.checked)} />{sel.kind === 'gun' ? 'In the hand of a rider' : `On ${b.name}`}</label>}
            <label><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} />Turn by itself</label>
          </div>
          <div className={`sb-look ${mood(lookId)}`}>
            <h2>{nameOf(sel)} <small>Drag to turn, scroll to come closer, right drag to move. Click a spot on the model to mark it.</small></h2>
            {verdict(lookId, 'what is wrong with the look?')}
            {marks.map((m, i) => <div className="sb-spot" key={m.p.join()}><b>{i + 1}</b><input type="text" autoFocus={!m.say && i === marks.length - 1} defaultValue={m.say} placeholder="what is wrong here?" aria-label={`Mark ${i + 1}`} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={(e) => { const v = e.target.value.trim(); set(lookId, (n) => ({ ...n, marks: n.marks.map((x, j) => (j === i ? { ...x, say: v } : x)) })); }} /><button onClick={() => set(lookId, (n) => ({ ...n, marks: n.marks.filter((_, j) => j !== i) }))}>REMOVE</button></div>)}
          </div>
        </section>
      </main>
    </div>
  );
}
