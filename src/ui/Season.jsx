import React, { useEffect, useRef, useState } from 'react';
import { FORMATS, ME, seasonOf, begin, reset } from '../game/season.js';
import { TRACKS } from '../game/tracks.js';
import { riderName } from '../game/profile.js';
import { grunge } from './grunge.js';
import { play, toggleMute } from './uiSound.js';
import { plateFull } from './menuScene.js';
import { Board, Choices, nth } from './Results.jsx';
import { riderOf } from '../game/wildcards.js';
import './season.css';

const KINDS = ['full', 'last'], ord = (n) => nth(n).toLowerCase(), many = (n) => n.toLocaleString('en-US');
const place = (id) => TRACKS.find((t) => t.id === id).name;

// where you are in a season, in one line
export function whereAt(kind, v) {
  if (!v) return kind === 'full' ? `${TRACKS.length} races, 13 riders` : '16 races, 17 riders';
  if (kind === 'full') return v.over ? (v.place === 1 ? `You are the champion, with ${v.pts} points` : `Finished ${ord(v.place)} with ${v.pts} points`) : `Race ${v.race + 1} of ${v.total}${v.race ? `, ${ord(v.place)} with ${v.pts} point${v.pts === 1 ? '' : 's'}` : ''}`;
  if (v.over) return v.champion === ME ? 'You were the last one standing' : v.champion ? `Lost the duel with ${v.champion}, 2nd of 17` : `Out after race ${v.race}, ${ord(v.place)} of 17`;
  return `Race ${v.race + 1} of ${v.total}, ${v.left === 2 ? `you and ${v.field.find((n) => n !== ME)}` : `${v.left} riders left`}`;
}

// one mark for every race, or one for every rider
export const LID = 'M12 2.5c-5.6 0-9.2 4-9.2 9.6v4.9c0 2.7 1.9 4.5 4.6 4.5h9.2c2.7 0 4.6-1.8 4.6-4.5v-4.9c0-5.6-3.6-9.6-9.2-9.6zM5.6 10.2c4.2-1.3 8.6-1.3 12.8 0l-1 5.2c-3.6.9-7.2.9-10.8 0z'; // a helmet from the front, the visor cut out
function Marks({ kind, v }) {
  if (kind === 'full') return <div className="sn-marks races" aria-hidden="true">{Array.from({ length: v?.total || TRACKS.length }, (_, i) => <i key={i} className={!v || i > v.race ? '' : i === v.race ? 'now' : 'done'}>{v && i < v.race ? <u className={v.mine[i] === 1 ? 'won' : ''}>{v.mine[i]}</u> : null}</i>)}</div>;
  const here = v ? v.left : 17, home = v?.over && v.champion !== ME; // you are the first of them, for as long as you are there
  return <div className="sn-marks" aria-hidden="true">{Array.from({ length: 17 }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={v && i === (home ? v.place - 1 : 0) ? (home ? 'me gone' : 'me') : i < here ? '' : 'gone'}><path d={LID} fillRule="evenodd" /></svg>)}</div>;
}

// The first page of the championship: which of the two, and how far you are in
// each. Arrows or stick, ENTER and ESC reach everything; it has its own keys,
// so the menu keeps its hands off while it is up.
export function Formats({ first, onGo, onLan, onBack }) {
  const [all, setAll] = useState(() => ({ full: seasonOf('full'), last: seasonOf('last') }));
  const [at, setAt] = useState(() => first || KINDS.find((k) => all[k] && !all[k].over) || 'full'), [low, setLow] = useState(false), [ask, setAsk] = useState(null); // ask: 'keep' | 'reset' is what is selected in the question
  const running = (k) => !!all[k] && !all[k].over, born = useRef(performance.now()), keys = useRef(null), col = useRef(at === 'lan' ? 'full' : at); if (at !== 'lan') col.current = at;
  const aim = (k, l = false) => { if (ask || (k === at && l === low)) return; play('move'); setAt(k); setLow(l); };
  const down = (d) => { // what lies above and below: upright, the plates stand one above the other
    const stop = (k) => [[k, false], ...(running(k) ? [[k, true]] : [])], all = [...(window.matchMedia('(max-aspect-ratio: 9/10)').matches ? KINDS : [col.current]).flatMap(stop), ['lan', false]], i = all.findIndex(([k, l]) => k === at && l === low), n = all[i + d]; if (n) aim(...n);
  };
  const go = (k) => { play('pick'); if (!running(k)) begin(k); onGo(k); };
  const wipe = () => { play('launch'); reset(at); setAll({ ...all, [at]: null }); setAsk(null); setLow(false); };
  const keep = () => { play('back'); setAsk(null); };
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'ok', Escape: 'esc', Backspace: 'esc', m: 'mute' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k || (e.repeat && (k === 'ok' || k === 'esc'))) return;
    if (k === 'ok' && document.activeElement?.matches?.('.mm button:focus-visible')) return; // Tab users press what they focused
    e.preventDefault(); if (performance.now() - born.current < 200) return;
    if (k === 'mute') toggleMute();
    else if (ask) { if (k === 'esc') keep(); else if (k === 'ok') (ask === 'reset' ? wipe : keep)(); else { play('move'); setAsk(ask === 'reset' ? 'keep' : 'reset'); } }
    else if (k === 'esc') onBack();
    else if (k === 'ok') { if (at === 'lan') { play('pick'); onLan(); } else if (low) { play('pick'); setAsk('keep'); } else go(at); }
    else if (k === 'l' || k === 'r') { const n = KINDS[(KINDS.indexOf(at) + 1) % 2]; if (at === 'lan') aim(KINDS[k === 'r' ? 1 : 0]); else aim(n, low && running(n)); }
    else down(k === 'd' ? 1 : -1);
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const press = (fn) => (e) => { e.stopPropagation(); if (e.detail) e.currentTarget.blur(); fn(); };
  return (
    <section className="sn" data-testid="formats">
      <header><button className="mm-back" onClick={press(onBack)} data-testid="menu-back"><i>‹</i> BACK</button><h2 className="mm-title">CHAMPIONSHIP</h2></header>
      <div className="sn-two">
        {KINDS.map((k) => {
          const v = all[k], on = at === k, run = running(k), asking = on && !!ask;
          return (
            <article key={k} className={`sn-plate ${k} ${on ? 'on' : ''}`} data-testid={`format-${k}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') aim(k); }} onClick={() => { if (!ask) go(k); }}>
              <img src={plateFull(v && !v.over ? v.tracks[v.race] : k === 'full' ? 'riviera' : 'neo')} alt="" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
              <div className="sn-in">
                <h3>{FORMATS[k].name}</h3>
                <p>{FORMATS[k].line}</p>
                <Marks kind={k} v={v} />
                <div className="sn-where" data-testid={`where-${k}`}><b>{whereAt(k, v)}</b>{run && <span>Next: {place(v.tracks[v.race])}</span>}</div>
                {asking ? (
                  <nav className="sn-ask" role="alertdialog" aria-label="Reset this season?" data-testid="ask-reset">
                    <p>Do you want to delete this season? You cannot get it back.</p>
                    <button className={ask === 'keep' ? 'on' : ''} onPointerEnter={() => setAsk('keep')} onClick={press(keep)} data-testid="reset-no">KEEP IT</button>
                    <button className={ask === 'reset' ? 'on' : ''} onPointerEnter={() => setAsk('reset')} onClick={press(wipe)} data-testid="reset-yes">DELETE IT</button>
                  </nav>
                ) : (
                  <nav>
                    <button className={`sn-go ${on && !low ? 'on' : ''}`} onFocus={() => aim(k)} onClick={press(() => go(k))} data-testid={`${run ? 'continue' : 'start'}-${k}`}><span>{run ? 'CONTINUE' : v ? 'START AGAIN' : 'START'}</span></button>
                    {run && <button className={`sn-reset ${on && low ? 'on' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') aim(k, true); }} onPointerLeave={() => aim(k)} onFocus={() => aim(k, true)} onClick={press(() => { play('pick'); setAt(k); setLow(true); setAsk('keep'); })} data-testid={`reset-${k}`}>RESET</button>}
                  </nav>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <button className={`sn-lan ${at === 'lan' ? 'on' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') aim('lan'); }} onFocus={() => aim('lan')} onClick={press(() => { if (ask) return; play('pick'); onLan(); })} data-testid="with-friends">
        <svg viewBox="0 0 68 24" aria-hidden="true">{[0, 22, 44].map((x) => <path key={x} d={LID} fillRule="evenodd" transform={`translate(${x})`} />)}</svg><b>WITH FRIENDS</b><span>Two to four friends in one championship, each on their own screen, on one network or over the internet</span>
      </button>
    </section>
  );
}

// ---- after a race ------------------------------------------------------------
const FIRST = ['They were the first to be wrecked. All others who were wrecked ride again.', 'They were wrecked before anybody else, and that counts as last place.', 'Their bike was the first to be wrecked in this race.'];
const LATE = ['They came last in this race.', 'They were the last rider to reach the finish.', 'All other riders were faster.', 'They crossed the line behind everybody else.'];
export function GoesHome({ v, mine = ME }) { // the one line that matters
  const me = v.home.name === mine, last = v.left === 1 && (v.champion ?? mine) === mine && !me, say = me ? (v.home.wrecked ? 'You were the first one to be wrecked, and that counts as last place.' : 'You came last, and the last rider is out.') : last ? 'You are the only one left.' : (v.home.wrecked ? FIRST : LATE)[v.race % (v.home.wrecked ? FIRST : LATE).length];
  return <div className={`sn-home ${me ? 'me' : ''}`} data-testid="goes-home"><h3><b>{me ? 'YOU' : v.home.name}</b> <span>{me ? 'ARE OUT' : 'IS OUT'}</span></h3><p>{say}</p></div>;
}
// what the table says about somebody in a season of LAST ONE STANDING
export const fateOf = (v, r, alone = true) => (v?.home && (alone && r.isPlayer ? ME : r.name) === v.home.name ? 'IS OUT' : r.out ? 'WRECKED' : null);

// a season for several people as a table: the front, and everybody who is one of them
export function rowsOf(v, mine, most = 99) {
  const full = v.kind === 'full', back = v.table.filter((r, i) => r.human && i >= most).length;
  return v.table.filter((r, i) => r.human || i < most - back).map((r) => ({ n: full ? r.place : r.place || '', name: r.name, as: r.name, me: r.name === mine, pal: r.human, gone: !full && r.race != null, value: full ? r.pts : r.place === 1 ? 'STANDING' : r.race != null ? `RACE ${r.race + 1}` : 'STILL IN', rival: r.human ? null : riderOf(r.name), bare: true }));
}

// ---- when it is over -----------------------------------------------------------
export function SeasonEnd({ kind, onAgain, onDone }) {
  const [v] = useState(() => seasonOf(kind)); useEffect(() => { if (!v?.over) onDone(); }, []); if (!v?.over) return null;
  const won = v.champion === ME, { prize } = v;
  const title = won ? 'CHAMPION' : kind === 'full' ? v.champion : `${nth(v.place)} OF 17`;
  const say = kind === 'full'
    ? (won ? `${v.total} races, 13 riders, one champion.` : `They win the championship. You came ${ord(v.place)}.`)
    : won ? 'Sixteen riders are out, and you are the last one left. You win the championship.' : v.place === 2 ? `In the last race it was only you and ${v.table[0].name}, and ${v.table[0].name} won.` : `You are out, and the season goes on without you. ${v.table.filter((r) => !r.place).length} riders are still in it.`;
  return (
    <div className="mm rr rr-champ sn-end" style={grunge().vars} data-testid="season-end">
      <img className="rr-back" src={plateFull(v.tracks[Math.min(v.race, v.total) - 1])} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><div className="mm-shade" /><div className="mm-grain" />
      <div className="rr-left">
        <div className="mm-tag">{won ? riderName() : FORMATS[kind].name}</div>
        <h2 className="mm-title">{title}</h2>
        <p className="mm-sub">{say}</p>
        {prize > 0 && <p className="sn-prize" data-testid="prize"><b>+{many(prize)}</b> XP {won ? 'for the title' : `for ${ord(v.place)} place`}</p>}
        <Choices items={[{ name: 'START AGAIN', line: kind === 'full' ? 'From the first race' : 'The same riders on new roads', go: onAgain, test: 'season-again' }, { name: 'MENU', go: onDone, test: 'season-done' }]} onEsc={onDone} />
      </div>
      <div className="rr-right"><div className="rr-sheet"><h3>{kind === 'last' ? 'WHO IS OUT, AND SINCE WHEN' : 'POINTS'}</h3><Board rows={v.table.map((r, i) => ({ n: kind === 'full' ? i + 1 : r.place || '', name: r.name, me: r.name === ME, gone: kind === 'last' && r.place > 1, value: kind === 'full' ? r.pts : r.place === 1 ? 'STANDING' : r.place ? `RACE ${r.race + 1}` : 'STILL RIDING', rival: riderOf(r.name), bare: kind === 'last' }))} /></div></div>
    </div>
  );
}
