import React, { useEffect, useRef, useState } from 'react';
import { WEAPONS, UNIQUES, LOST, BIKE_GUNS } from '../game/weapons.js';

// The shooting range in the sandbox: the picture and what goes with it (range.js), and the list of guns.
const ROADS = [['riviera', 'Sun'], ['valley', 'Overcast'], ['neo', 'Night'], ['saltpan', 'Dirt road']];
const SETS = [['Guns in your hand', WEAPONS, () => 'from the shop'], ['Relics', UNIQUES, (w) => `one of a kind, ${w.damageType}`], ['Lost and found', LOST, (w) => w.does], ['Guns on the bike', BIKE_GUNS, (w) => `${w.what}. ${w.does}`]];
export const RANGE = { gun: 'pistol', mount: false, lvl: 1, dist: 15, ride: false, close: true, plate: true, tough: false, slow: 1, road: 'riviera' };

// ask: what is chosen, set: change it, game: a ref to the open range
export function RangeList({ ask, set, game, verdict, mood, pick, hold }) {
  const take = (gun, mount) => { if (ask.gun !== gun || ask.mount !== mount) set({ gun, mount, nums: null }); }, act = (gun, mount, f) => { take(gun, mount); requestAnimationFrame(() => game.current && f(game.current)); }; // the gun first, then the shot
  return <><p>Pick a gun and click on somebody in the picture. Hold the button to keep firing. SHOT aims for you.</p>
    <div className="sb-pick">{pick('Mark', [[1, 'MK1'], [2, 'MK2'], [3, 'MK3']], ask.lvl, (lvl) => set({ lvl, nums: null }))}{ask.nums && <span className="sb-pick" data-testid="with-nums"><b>With your changed numbers</b><button onClick={() => set({ nums: null })}>AS IN THE GAME</button></span>}</div>
    {SETS.map(([head, list, what]) => { const mount = list === BIKE_GUNS; return <React.Fragment key={head}><h2>{head}</h2><ul>{Object.entries(list).map(([id, w]) => { const on = ask.gun === id && ask.mount === mount, note = `look shot ${id}`; return (
      <li key={id} className={`sb-row ${mood(note)} ${on ? 'is-shown' : ''}`} data-testid={`shoot-${id}`}>
        <button className="sb-name" style={{ '--tint': w.color }} onClick={() => take(id, mount)} aria-pressed={on}><b>{w.name}</b><small>{what(w)}</small></button>
        <span className="sb-play"><button onClick={() => act(id, mount, (R) => R.shot())}>SHOT</button><button {...hold(() => act(id, mount, (R) => R.hold(true)), () => requestAnimationFrame(() => game.current?.hold(false)))}>HOLD TO FIRE</button></span>{verdict(note, 'what is wrong with it?')}
      </li>); })}</ul></React.Fragment>; })}</>;
}

export function RangeStage({ ask, set, game, bike, volume, pick }) {
  const el = useRef(null), bar = useRef(null), [state, setState] = useState('loading'), now = useRef(); now.current = { ask, volume };
  useEffect(() => {
    let R = null, gone = false; setState('loading'); const t = setTimeout(async () => { // the word first, then the work: building a road holds the page up
      try { const { openRange } = await import('./range.js'); if (gone) return; const got = await openRange(el.current, { road: ask.road, bikeId: bike }); if (gone) { got.dispose(); return; } R = game.current = got; R.set(now.current.ask); R.loud(now.current.volume); if (import.meta.env.DEV) window.__range = R; setState('open'); } catch (e) { console.error('range', e); if (!gone) setState('failed'); }
    }, 60);
    return () => { gone = true; clearTimeout(t); R?.dispose(); if (game.current === R) game.current = null; };
  }, [ask.road, bike, game]);
  useEffect(() => { game.current?.set(ask); }, [ask, game]); useEffect(() => { game.current?.loud(volume); }, [volume, game]);
  useEffect(() => { let id; const f = () => { id = requestAnimationFrame(f); const R = game.current, b = bar.current; if (!R || !b) return; const T = R.target; b.style.setProperty('--plate', T.armor); b.style.setProperty('--life', T.hp); b.querySelector('b').textContent = T.name; b.querySelector('em').textContent = T.said || (T.out ? 'out, back in a moment' : ''); }; f(); return () => cancelAnimationFrame(id); }, [game]);
  return <section className="sb-stage" data-testid="range">
    <div className="sb-view sb-range" ref={el}>{state !== 'open' && <p className="sb-wait">{state === 'loading' ? 'Loading the range…' : 'The range did not open. Pick another road to try again.'}</p>}
      <div className="sb-foe" ref={bar}><b /><span className="plate" title="Armour" /><span className="life" title="Life" /><em /></div></div>
    <div className="sb-bar">{pick('Look from', [[true, 'Close to them'], [false, 'From your bike']], ask.close, (close) => set({ close }))}{pick('Road', ROADS, ask.road, (road) => set({ road }))}</div>
    <div className="sb-bar"><span className="sb-pick">Time{pick('Time', [[1, 'Real'], [0.25, '1/4'], [0.08, '1/12']], ask.slow, (slow) => set({ slow }))}</span><span className="sb-pick">Distance{pick('Distance', [[6, '6 m'], [15, '15 m'], [25, '25 m'], [50, '50 m']], ask.dist, (dist) => set({ dist }))}</span></div>
    <div className="sb-bar">{pick('They', [[false, 'Standing'], [true, 'Riding']], ask.ride, (ride) => set({ ride }))}{pick('Armour', [[true, 'With armour'], [false, 'No armour']], ask.plate, (plate) => set({ plate }))}
      <label><input type="checkbox" checked={ask.tough} onChange={(e) => set({ tough: e.target.checked })} />They never go down</label><button data-testid="range-whole" onClick={() => game.current?.whole()}>WHOLE AGAIN</button></div>
    <div className="sb-look"><h2><small>{ask.close ? 'Right drag goes round them, the wheel comes closer. ' : 'You stand where you would in a race. '}{ask.mount && ask.gun === 'valet' && !ask.ride ? 'THE VALET stops a bike that is moving: switch to Riding. ' : ''}{ask.mount && ask.gun === 'above' && ask.dist < 14 ? 'ASK ABOVE keeps 13 m away from you: pick 15 m or more. ' : ''}The truck behind them can be shot too. Wounds stay until you press WHOLE AGAIN. Nothing here touches your save.</small></h2></div>
  </section>;
}
