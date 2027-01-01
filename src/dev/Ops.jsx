import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SETTLEMENTS, loadRpg, xpForLevel } from '../game/rpg.js';
import { BAD } from '../game/ops.js';
import { MORTAR, operate } from '../game/surgery.js';
import { heal, healScene, healerOf } from '../game/healers.js';
import { heldBy } from '../game/powers.js';
import OpPlate from '../ui/OpPlate.jsx';
import Ledger from '../ui/Ledger.jsx';
import { Patch } from '../ui/Life.jsx';
import { plateFull } from '../ui/menuScene.js';
import { grunge } from '../ui/grunge.js';
import '../ui/menu.css';
import '../ui/wasteland.css';
import './finishes.css';
import { rivets } from '../game/money.js';

// ---------------------------------------------------------------------------
// An operation in the sandbox: one to three of your riders who need one, in front of
// any healer, with or without a mortar and scrap. The talk is the real one (healers.js,
// surgery.js), the ledger as well. All of it is made up, and the save is left alone.
//   <OpsRow go={} />    one line for the list in Pit.jsx
//   <Ops ... />         the thing itself
// ---------------------------------------------------------------------------
const WHO = ['birch', 'pip', 'sluice'], HOW = Object.keys(BAD), leave = { label: '[Leave]', end: true }, back = { label: 'Something else.', to: 'root' };
const THERE = [['any', 'Nobody’s town'], ['friend', 'They trust you'], ['flag', 'Your flag'], ['held', 'Somebody else’s banner']];
const NEW = { ...loadRpg(), flags: {}, freed: {}, fallen: {}, powers: {}, vouch: {} }, HELD = Object.keys(SETTLEMENTS).filter((t) => heldBy(NEW, t));

export function OpsRow({ go }) {
  return <><h2>Operations</h2><ul><li className="sb-row" data-testid="ops"><span className="sb-name"><b>Somebody has to be put back together</b><small>One of your riders lost a piece of themselves. The talk with any healer, with or without a mortar and rivets, and what the ledger says</small></span><span className="sb-play"><button className="big" onClick={() => go({ ops: 1 })}>LOOK</button></span></li></ul></>;
}

const made = (o) => ({ ...NEW, founded: 1, xp: xpForLevel(12), legsRidden: 9, scrap: o.scrap, fuel: 20, bag: o.bag ? { [MORTAR]: o.bag } : {}, stalls: {}, sorry: {}, parts: {}, met: {}, life: { at: 1 }, goal: null, location: o.town, vouch: o.there === 'friend' || o.there === 'flag' ? { [o.town]: 1 } : {}, flags: o.there === 'flag' ? { [o.town]: 1 } : {}, freed: o.there === 'held' ? {} : { [o.town]: 1 },
  crew: WHO.map((id, i) => ({ id, bike: null, gun: null, mount: null, plate: i, trust: 3, hurt: 0, rest: false, rides: 12 - 4 * i, wins: 2 - i, ...(i < o.n && { op: HOW[(HOW.indexOf(o.how) + i) % HOW.length] }) })) });
export function Ops({ end }) {
  const [o, setO] = useState({ n: 1, how: 'halves', town: 'pinehollow', there: 'any', bag: 0, scrap: 300 }), [s, setS] = useState(() => made(o)), first = (town) => ({ at: 'root', asked: [], line: healerOf(town).again, learned: null }), [talk, setTalk] = useState(() => first(o.town)), [pick, setPick] = useState(0), [book, setBook] = useState(null), [care, setCare] = useState(false), keys = useRef(null), kit = useMemo(grunge, []);
  const set = (x) => { const q = { ...o, ...x }; if (q.there === 'held' && !HELD.includes(q.town)) q.town = HELD[0]; setO(q); setS(made(q)); setTalk(first(q.town)); setPick(0); }, c = healerOf(o.town), node = healScene(o.town, c, talk, s, { leave, back });
  const choose = (opt) => { if (!opt || opt.locked || opt.learn) return; setPick(0); if (opt.end) { setTalk(first(o.town)); return; } if (opt.heal) { const q = heal(s, o.town); if (q) { setS(q); setTalk({ ...talk, at: 'healed' }); } return; } if (opt.operate) { const q = operate(s, opt.operate, o.town); if (q) { setS(q); setTalk({ ...talk, at: `up:${opt.operate}` }); } return; }
    setTalk(opt.say ? { ...talk, at: 'root', asked: [...talk.asked, opt.spend], line: opt.say } : { ...talk, at: opt.to }); };
  keys.current = (e) => { if (book || care || e.repeat) return; const l = node.options; if (e.key === 'Escape') { if (talk.at === 'root') end(null, null); else setTalk(first(o.town)); } else if (l[+e.key - 1]) choose(l[+e.key - 1]); else if (e.key === 'ArrowDown') setPick((pick + 1) % l.length); else if (e.key === 'ArrowUp') setPick((pick + l.length - 1) % l.length); else if (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible, select')) choose(l[pick]); };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const some = (k, L) => L.map(([v, name]) => <button key={v} className={o[k] === v ? 'on' : ''} aria-pressed={o[k] === v} onClick={(e) => { e.currentTarget.blur(); set({ [k]: v }); }} data-testid={`ops-${k}-${v}`}>{name}</button>);
  return <div className="sb-ops"><div className="mm wl town ready" style={kit.vars} data-testid="ops-stage">
    <img src={plateFull(`town-${o.town}`)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /><div className="wl-grade" />
    <header className="wl-sign"><h1 className="mm-title">{SETTLEMENTS[o.town].name}</h1><p>You have {rivets(s.scrap)} and {s.bag[MORTAR] || 'no'} {s.bag[MORTAR] > 1 ? 'mortars' : 'mortar'}.</p></header>
    <div className="wl-dlg"><div className="wl-who"><b>{c.name}</b><span>{c.role}</span></div><p className="wl-says">{node.text}</p>{(node.op || node.up) && <OpPlate op={node.op} up={node.up} />}
      {node.options.map((q, i) => <button key={q.label} className={`wl-opt ${q.locked ? 'locked' : ''} ${pick === i ? 'on' : ''}`} onPointerEnter={() => setPick(i)} onClick={(e) => { e.currentTarget.blur(); choose(q); }}><i>{i + 1}</i>{q.label}</button>)}</div>
    {care && <Patch s={s} town={o.town} save={setS} onClose={() => setCare(false)} />}{book && <Ledger rpg={s} save={setS} tab={book} back="SANDBOX" onTab={setBook} onClose={() => setBook(null)} />}</div>
    {!book && !care && <div className="sb-finbar sb-hitbar" data-testid="ops-bar">
      <div className="sb-hitrow"><b>WAITING</b>{some('n', [[1, 'One'], [2, 'Two'], [3, 'All three']])}<i />{some('how', HOW.map((k) => [k, BAD[k].replace(/^./, (q) => q.toUpperCase())]))}<button onClick={() => end(null, null)} data-testid="ops-back">BACK TO THE SANDBOX</button></div>
      <div className="sb-hitrow"><b>WHERE</b><select aria-label="Town" value={o.town} onChange={(e) => set({ town: e.target.value, ...(o.there === 'held' && !HELD.includes(e.target.value) && { there: 'any' }) })} data-testid="ops-town">{Object.keys(SETTLEMENTS).map((t) => <option key={t} value={t}>{SETTLEMENTS[t].name}</option>)}</select><i />{some('there', THERE)}</div>
      <div className="sb-hitrow"><b>YOU HAVE</b>{some('bag', [[0, 'No mortar'], [1, 'One'], [2, 'Two']])}<i />{some('scrap', [[0, 'No rivets'], [60, '60'], [300, '300'], [900, '900']])}<button onClick={() => setBook('crew')} data-testid="ops-ledger">THE LEDGER</button><button onClick={() => setBook('missions')} data-testid="ops-missions">WHAT TO DO NEXT</button><button onClick={() => setCare(true)} data-testid="ops-patch">PATCH UP</button><button onClick={() => set({})} data-testid="ops-again">FROM THE START</button></div></div>}</div>;
}
