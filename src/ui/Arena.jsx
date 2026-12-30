import React, { useEffect, useMemo, useRef } from 'react';
import { arenaState, atStake, attempt, ATTEMPTS, bossPay, REMATCH } from '../game/bosses.js';
import { loadArsenal } from '../game/weapons.js';
import { FOUND_AT, canFound, flagState } from '../game/faction.js';
import { SETTLEMENTS } from '../game/rpg.js';
import { cap, flagMission, lostRoad } from '../game/missions.js';
import { WEAK, lifeOf, percent } from '../game/life.js';
import { healPrice, healerOf } from '../game/healers.js';
import { play } from './uiSound.js';

// the arena's gate, a grille in an arch. 24 x 24, drawn in lines
export const GATE = 'M3 21.5V11a9 9 0 0 1 18 0v10.5M7.6 19.5V8M12 19.5V6.2M16.4 19.5V8M3.4 13h17.2M6.4 19.4l1.2 2.4 1.2-2.4M10.8 19.4l1.2 2.4 1.2-2.4M15.2 19.4l1.2 2.4 1.2-2.4';
// how far a town is from being ours, in one row: its roads, its arena, its flag
const ROAD = 'M8.5 3 4 21M15.5 3 20 21M12 3.5v3M12 10.5v3M12 17.5v3', FLAG = 'M6 22V3M6 4h14l-4 4.5L20 13H6';
export function Ways({ f, words = false, onAsk = null }) { // with onAsk it's a button, and says what the three are for
  const row = [[ROAD, f.roads ? 'done' : f.won ? 'now' : '', words ? `ROADS ${f.won} OF ${f.need}` : `${f.won}/${f.need}`], [GATE, f.boss ? 'done' : f.roads ? 'now' : '', words && 'ARENA'], [FLAG, f.flag ? 'done' : f.ready ? 'now' : '', words && 'FLAG']];
  const label = `${f.won} of ${f.need} roads won, ${f.boss ? 'arena beaten' : f.roads ? 'arena open' : 'arena shut'}, ${f.flag ? 'our flag' : 'no flag yet'}`, marks = row.map(([d, state, text]) => <i key={d} className={state}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{text}</i>);
  if (onAsk) return <button className={`ways ask ${words ? 'words' : ''}`} aria-label={`${label}. How does this work?`} onClick={(e) => { e.currentTarget.blur(); play('pick'); onAsk(); }} data-testid="ways">{marks}<i className="q" aria-hidden="true">?</i></button>;
  return <span className={`ways ${words ? 'words' : ''}`} role="img" aria-label={label} data-testid="ways">{marks}</span>;
}
// What those three are, how to get them and what it's all for. The steps are the ledger's own, so the two never disagree
export function HowOurs({ rpg, town, onClose }) {
  const f = flagState(rpg, town), T = cap(town), m = useMemo(() => flagMission(town, rpg), [rpg, town]), born = useRef(performance.now()), shut = useRef(null); shut.current = () => { play('back'); onClose(); };
  useEffect(() => { const k = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); if (e.repeat || performance.now() - born.current < 250) return; if (['Enter', 'Escape', 'Backspace', ' '].includes(e.key)) { e.preventDefault(); shut.current(); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, []);
  const roads = m.steps.filter((q) => f.legs.some((l) => l.trackId === q.key)), rest = m.steps.filter((q) => !roads.includes(q)), own = !!rpg.founded, line = (q, note) => <li key={q.key} className={q.done ? 'done' : ''}><b>{q.text}</b>{note && !q.done && q.note && <span>{q.note}</span>}</li>;
  return (
    <div className="ar how" onClick={(e) => { if (e.target === e.currentTarget) shut.current(); }} role="dialog" aria-modal="true" aria-label={`How ${T} becomes yours`} data-testid="how-ours">
      <section>
        <small>HOW A TOWN BECOMES YOURS</small>
        <h2>{SETTLEMENTS[town].name}</h2>
        <div className="cols"><div>
        <h3>1. WIN THE ROADS <em>{f.won} OF {f.need}</em></h3>
        {!f.roads && <p>Go to the town at the other end, take the contract for the road there, and come first yourself.{own && ' Your riders can’t win it for you.'}</p>}
        <ul>{roads.map((q) => line(q, false))}</ul>
        </div><div>
        <h3>2. {f.held ? 'THE BANNER, THE ARENA AND THE FLAG' : 'THE ARENA AND THE FLAG'}</h3>
        <ul>{rest.map((q) => line(!own && q.key === 'banner' ? { ...q, note: 'The job for it comes once you have your own faction.' } : q, true))}{!own && [
          { key: 'letter', text: 'Start your own faction.', note: canFound(rpg) ? 'There is a letter for you on the map. Open it.' : `Reach level ${FOUND_AT}, and a letter comes for you on the map. Every ride counts.` },
          { key: 'plant', text: `Plant the flag in ${T}.` },
        ].map((q) => line(q, true))}</ul>
        <h3>WHAT YOU GET</h3>
        <p>In a town with your flag, fuel and the healer are free and the shops are cheaper. It also gives you 3 scrap for every ride you finish. Between towns that are yours, you can travel without racing.</p>
        </div></div>
        <nav><button className="mm-start" onClick={() => shut.current()} data-testid="how-ok"><span>GOT IT</span></button></nav>
      </section>
    </div>
  );
}
// one line while it is shut, for people who have started winning roads
export const CHALLENGE = 'CHALLENGE THE BOSS';
export const chances = (s, town) => { const left = ATTEMPTS - attempt(s, town) + 1; return left === 1 ? 'Last attempt. Lose, and one road is theirs again.' : left === ATTEMPTS ? `You have ${left} attempts.` : `${left} attempts left.`; };
export const quiet = (s, town) => { const a = arenaState(s, town), lost = lostRoad(s, town); if (lost) return `${lost.name} is theirs again. Win it back, and the arena opens.`; return a.boss && a.state === 'shut' && !s.flags?.[town] ? `The arena opens when ${a.left === 1 ? 'one more road is' : `${a.left} more roads are`} ours.` : null; };

// Who is waiting inside, before you say yes. Tells the hint and never the trick.
export function Arena({ rpg: s0, town, onFight, onClose }) {
  const { boss, state } = arenaState(s0, town), pay = bossPay(s0, town), again = state === 'beaten', keys = useRef(null), born = useRef(performance.now());
  const tryNo = attempt(s0, town), later = useMemo(() => Math.round(boss.pay * REMATCH / 10) * 10, [boss]), risk = atStake(s0, town);
  const poor = useMemo(() => { const a = loadArsenal(); return boss.life > 0 && !Object.values(a.mounts).some(Boolean) && !Object.keys(a.owned).some((id) => a.owned[id] && id !== 'pistol'); }, []); // nothing better than the pistol; a machine without a life is not shot at all
  keys.current = (e) => { if (e.repeat || performance.now() - born.current < 250) return; if (e.key === 'Enter') { e.preventDefault(); onFight(); } else if (e.key === 'Escape' || e.key === 'Backspace' || e.key.toLowerCase() === 'b') onClose(); };
  useEffect(() => { const f = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); keys.current(e); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  const press = (fn) => (e) => { e.currentTarget.blur(); fn(); };
  return (
    <div className="ar" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="arena">
      <section>
        <small>THE ARENA OF {cap(town).toUpperCase()}</small>
        <h2>{boss.name}</h2>
        <p className="what">{boss.what}.</p>
        <div className="ar-size" aria-label={`${boss.size} metres long`}><i style={{ width: `${(100 * boss.size) / 74}%` }}><b>{boss.size} METRES</b></i><span><u style={{ width: `${(100 * 2.1) / 74}%` }} />you</span></div>
        <p className="hint">{boss.hint}</p>
        <p className="pay">{again ? `Beaten already. Another go pays ${pay.scrap} scrap and risks nothing.` : `Beat it${s0.founded && !s0.flags[town] ? `, and ${cap(town)} takes your flag` : ''}. It pays ${pay.scrap} scrap, and ${later} after that.`}</p>
        {risk && <p className="ar-tries" data-testid="stake"><span aria-hidden="true">{Array.from({ length: ATTEMPTS }, (_, i) => <i key={i} className={i + 1 < tryNo ? 'gone' : i + 1 === tryNo ? 'now' : ''} />)}</span><b>{tryNo === ATTEMPTS ? 'LAST ATTEMPT' : `ATTEMPT ${tryNo} OF ${ATTEMPTS}`}</b>{tryNo === ATTEMPTS ? 'Lose, or leave in the middle, and one road is theirs again.' : 'Lose all three, and one road is theirs again. Leaving in the middle counts as one.'}</p>}
        {risk && poor && <p className="risk" data-testid="poor">All you have is a pistol. In there that is not shooting, it is knocking.</p>}
        {lifeOf(s0).at < WEAK && <p className="risk" data-testid="weak">You only have {percent(lifeOf(s0).at)}% of your life. {cap(healerOf(town).name)} can heal you here{healPrice(s0, town) ? ` for ${healPrice(s0, town)} scrap` : ' for nothing'}.</p>}
        <nav><button className={`mm-start ${again ? '' : 'long'}`} onClick={press(onFight)} data-testid="arena-go"><span>{again ? 'AGAIN' : CHALLENGE}</span></button><button className="ar-no" onClick={press(() => { play('back'); onClose(); })} data-testid="arena-no">NOT TODAY</button></nav>
      </section>
    </div>
  );
}
