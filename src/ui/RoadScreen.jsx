import React, { useEffect, useRef, useState } from 'react';
import BrawlScreen from './BrawlScreen.jsx';
import { choose, into, meeting, nameOf, settleFight } from '../game/brawl/meet.js';
import { goOn, leaveOne, pileOf, takeAll, takeOne, tell } from '../game/brawl/spoils.js';
import { matesAfter, matesOf } from '../game/brawl/mates.js';
import { opLine } from '../game/ops.js';
import { roadOf } from '../game/brawl/road.js';
import { bodyOf } from '../game/brawl/roughs.js';
import { prizeNames } from '../game/brawl/jobs.js';
import { youOf } from '../game/brawl/you.js';
import { RECRUITS } from '../game/faction.js';
import { bagCount, bagSize, bagged } from '../game/barter.js';
import { GOODS } from '../game/goods.js';
import { item } from '../game/rack.js';
import { percent } from '../game/life.js';
import { saveRpg } from '../game/rpg.js';
import { loadArsenal } from '../game/weapons.js';
import { loadCareer } from '../game/career.js';
import { WearGlyph } from './Wardrobe.jsx';
import { gunKind, gunPic } from './Parts.jsx';
import { LifeNews } from './Life.jsx';
import { levelSays } from './Points.jsx';
import { plateFull } from './menuScene.js';
import { play } from './uiSound.js';
import { grunge } from './grunge.js';
import './menu.css';
import './race.css';
import './arena.css';
import './wasteland.css';
import './barter.css';
import './road.css';

// ---------------------------------------------------------------------------
// WHAT MEETS YOU ON THE ROAD, on screen: who it is and what you can do, the
// fight if you want one (BrawlScreen.jsx), and what is lying there afterwards.
// The save changes the moment you have chosen, or the fight is over: a page
// that is closed after that opens at the things on the ground, not before them.
//   onStart, onDone   the page is up, and you have gone on (App.jsx)
//   trial             nothing is written down: { out: () => {}, open(bout) }, for the sandbox
// ---------------------------------------------------------------------------
const cap = (t) => t.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export default function RoadScreen({ rpg, setRpg, bikeId, onStart, onDone, trial = null }) {
  const [s, set] = useState(rpg), write = trial ? null : saveRpg, keep = (n) => { set(n); if (!trial) setRpg(n); }, first = useRef(null);
  first.current ||= (() => { const on = roadOf(s).on, crew = trial?.crew || (on ? matesOf(s, { career: loadCareer(), arsenal: loadArsenal(), bikeId }) : []); const { you } = youOf(s, bikeId, trial); you.hp = you.hpMax * into(s).share; return { on, crew, M: meeting(s, { you, mates: crew.map((m) => m.a) }, on, trial?.how), town: nameOf(on?.to || s.location) }; })();
  const { on, crew, M, town } = first.current, [stage, setStage] = useState(on ? 'talk' : 'after'), [sum, setSum] = useState(null);
  useEffect(() => { onStart?.(); }, []);
  const pick = (o) => { if (o.locked) { play('back'); return; } play('pick'); if (o.fight) { setStage('fight'); return; } const r = choose(s, o.i, M, write || (() => {})); if (!r) return; keep(r.state); setSum(r.summary); setStage('after'); };
  const go = () => { play('pick'); const q = pileOf(s) ? goOn(s, write) : s; keep(q); onDone(sum); };
  const after = (e) => <After sum={e} s={s} town={town} fought={stage === 'fight'} keep={keep} write={write} onGo={go} again={trial?.again} />;

  if (stage === 'fight') return <BrawlScreen town={on.to} bikeId={bikeId} rpg={s} setRpg={() => {}} trial={trial} open={{
    R: { name: M.title, ground: M.F.ground }, seed: on.seed, foes: M.F.foes, mates: [...crew, ...M.F.guests.map((g) => (g.look ? g : { ...g, ...bodyOf(g.a) }))], story: M.F.story === 'banner' ? `banner:${M.T.id}` : M.F.story, place: M.stand || M.banner ? town.toUpperCase() : `ON THE ROAD TO ${town.toUpperCase()}`,
    over: (how, B) => { const r = settleFight(s, { how, out: B.you.flesh?.out?.() ?? null, used: B.you.used || {}, down: B.f.all.filter((a) => a.foe && a.out === 'down'), mates: matesAfter(B.f) }, M, write || (() => {})); keep(r.state); setSum(r.summary); return r.summary; },
    page: after }} />;
  return (
    <div className="race-screen road-screen" data-testid="road-screen">
      <img className="rr-back" src={plateFull(`town-${on?.to || s.location}`)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      {stage === 'talk' ? (
        <div className="mm rr road" style={grunge().vars} data-testid="road-talk" data-meet={on.id}><div className="rr-left">
          <div className="mm-tag">{M.stand ? 'OUTSIDE' : M.banner ? 'THE BANNER OVER' : 'ON THE ROAD TO'} {town.toUpperCase()}</div><h2 className="mm-title">{M.title}</h2>
          <p className="a-line">{M.text}</p>
          {M.fair && <Fair f={M.fair} get={M.T.prize} />}
          <Opts items={trial ? [...M.opts, { i: 'out', label: trial.out.name }] : M.opts} onPick={(o) => (o.i === 'out' ? trial.out.go() : pick(o))} />
          <With s={s} crew={crew} />
        </div></div>
      ) : after(sum)}
    </div>
  );
}

// what you are up against, before you say yes: how many, with what in their hands, how much on, and how that is next to you and yours. get: what
// they have promised you for it (jobs.js)
const TONE = (p) => (p >= 0.74 ? 'good' : p >= 0.565 ? '' : 'bad');
function Fair({ f, get }) { return <div className="road-fair" data-testid="road-fair"><b className={TONE(f.odds)}>{f.stands}</b><p>{f.facts.join(' ')}</p>{get && <p className="get">You are paid with <u>{prizeNames(get)}</u></p>}</div>; }

// who got off with you, and how all of you are
function With({ s, crew }) {
  const me = into(s).share, bar = (v) => <i className={v < 0.45 ? 'low' : ''}><s style={{ width: `${percent(v)}%` }} /></i>;
  return <ul className="road-with" data-testid="road-with"><li><b>YOU</b>{bar(me)}<span>{percent(me)}%</span></li>{crew.map((m) => { const v = m.a.hp / m.a.hpMax; return <li key={m.id}><b>{m.name}</b>{bar(v)}<span>{percent(v)}%</span></li>; })}</ul>;
}

// what you can do about it: arrows and Enter, a number, a mouse or a thumb. The first moment does not count, you may still be leaning on the throttle
function Opts({ items, onPick }) {
  const [sel, setSel] = useState(0), born = useRef(performance.now()), keys = useRef(null), hit = (o) => { if (performance.now() - born.current > 500) onPick(o); };
  keys.current = (e) => { const d = { ArrowUp: -1, w: -1, ArrowDown: 1, s: 1 }[e.key]; if (e.metaKey || e.ctrlKey || e.altKey) return; if (d) { e.preventDefault(); if (e.repeat) return; play('move'); setSel((sel + d + items.length) % items.length); } else if (e.repeat) return; else if (e.key === 'Enter') { e.preventDefault(); hit(items[sel]); } else if (items[+e.key - 1]) { setSel(+e.key - 1); hit(items[+e.key - 1]); } };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  return <nav className="rr-list road-list">{items.map((o, i) => (
    <button key={o.i} className={`mm-item ${sel === i ? 'on' : ''} ${o.locked ? 'locked' : ''}`} aria-disabled={o.locked || undefined} style={{ '--i': i }} data-testid={`road-${o.fight ? 'fight' : o.i}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)} onClick={(e) => { e.currentTarget.blur(); onPick(o); }}>
      <span className="mm-name">{o.label}</span>{o.cost && <span className="mm-line">{o.cost}</span>}
    </button>))}</nav>;
}

// ---- how it went, and what is lying there
const HOW = { won: 'YOU WON', lost: 'YOU LOST', left: 'YOU HAVE LEFT THE FIGHT' };
function After({ sum, s, town, fought, keep, write, onGo, again }) {
  const [had] = useState(() => !!pileOf(s)?.things.length), lines = [], on = again ? 'BACK TO THE SANDBOX' : `${sum?.stand ? 'BACK TO' : sum?.banner ? 'GO INTO' : 'RIDE ON TO'} ${town.toUpperCase()}`;
  if (sum) {
    if (sum.freed) lines.push(['good', `You have taken down the banner in ${nameOf(sum.freed)}. ${sum.roads}`]); if (sum.prize) lines.push(['good', `You get ${prizeNames(sum.prize)}.`]); if (sum.kept?.length) lines.push(['', `Your bag is full. ${cap(prizeNames(sum.kept.map((k) => ({ kind: 'good', ...k }))))} is kept for you in ${town} until you have room.`]);
    if (sum.how === 'lost' && !sum.stand && !sum.banner) { if (!sum.wild) lines.push(['bad', sum.lost ? `They took ${sum.lost} scrap from you.` : 'You had nothing that they wanted.']); else if (sum.lost) lines.push(['bad', `You lost ${sum.lost} scrap on the way.`]); } if (sum.paid) lines.push(['', `You paid ${sum.paid} scrap.`]); if (sum.fuel) lines.push(['', `You used ${sum.fuel} fuel.`]);
    if (sum.gave) lines.push(['', `${Object.entries(sum.gave).map(([g, k]) => `${k} ${GOODS[g].name.toLowerCase()}`).join(', ')} gone.`]); if (sum.life > 0) lines.push(['good', `You got back ${percent(sum.life)}% of your life.`]);
    if (sum.xp) lines.push(['good', `+${sum.xp} XP.`]); if (sum.trust) lines.push(['good', `${nameOf(sum.trust)} trusts you now.`]); if (sum.pass) lines.push(['good', 'They gave you a receipt. From now on you do not have to pay at any of their road blocks.']);
    if (sum.level) lines.push(['good', `Level ${sum.level}. ${levelSays()}`]);
    for (const m of sum.mates || []) if (m.down || m.fit < 0.995) lines.push([m.down ? 'bad' : '', m.op ? opLine(cap(RECRUITS[m.id].name), m.op) : m.down ? `${cap(RECRUITS[m.id].name)} is hurt and stays at home for one ride.` : `${cap(RECRUITS[m.id].name)} has ${percent(m.fit)}% life left. It comes back little by little with each ride.`]);
  }
  return (
    <div className={`mm rr road a-end ${fought ? 'over' : ''}`} style={grunge().vars} data-stops-keys="1" data-testid={sum ? `road-${sum.how}` : 'road-left'}>
      <div className="rr-left"><div className="mm-tag">{sum ? sum.title : `ON THE ROAD TO ${town.toUpperCase()}`}</div><h2 className="mm-title">{sum ? HOW[sum.how] || (sum.stand || sum.banner ? 'YOU DID NOT FIGHT' : 'YOU RIDE ON') : 'LOOK AT WHAT THEY LEFT'}</h2>
        <p className="a-line">{sum ? sum.text : 'Everything still lies where they dropped it.'}</p>
        {lines.length > 0 && <ul className="road-facts" data-testid="road-facts">{lines.map(([k, t]) => <li key={t} className={k}>{t}</li>)}</ul>}
        {sum?.life?.was !== undefined && <LifeNews n={sum.life} />}
        {had && again && <nav className="rr-list">{again(sum).slice(0, -1).map((o) => <button key={o.name} className="mm-item" data-testid={o.test} onClick={o.go}><span className="mm-name">{o.name}</span></button>)}</nav>}
        {!had && <Plain items={again ? again(sum) : [{ name: on, go: onGo, test: 'road-on' }]} />}
      </div>
      {had && <Loot s={s} on={on} keep={keep} write={write} onGo={again ? () => { again(sum).at(-1).go(); } : onGo} />}
    </div>
  );
}
function Plain({ items }) { // one way on, or what the sandbox offers
  const [sel, setSel] = useState(0), keys = useRef(null), born = useRef(performance.now());
  keys.current = (e) => { const d = { ArrowUp: -1, w: -1, ArrowDown: 1, s: 1 }[e.key]; if (d) { e.preventDefault(); if (!e.repeat) { play('move'); setSel((sel + d + items.length) % items.length); } } else if ((e.key === 'Enter' || e.key === 'Escape') && !e.repeat && performance.now() - born.current > 400) { e.preventDefault(); items[e.key === 'Enter' ? sel : items.length - 1].go(); } };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  return <nav className="rr-list">{items.map((o, i) => <button key={o.name} className={`mm-item ${sel === i ? 'on' : ''}`} data-testid={o.test} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSel(i); }} onClick={(e) => { e.currentTarget.blur(); o.go(); }}><span className="mm-name">{o.name}</span></button>)}</nav>;
}

// ---- like the barter table: what is lying there, and your bag beside it. Press a thing and it is on the other side
const PICS = { scrap: 'M32 6l6 8 10-2 2 10 9 5-5 9 5 9-9 5-2 10-10-2-6 8-6-8-10 2-2-10-9-5 5-9-5-9 9-5 2-10 10 2zM40 32a8 8 0 1 1-16 0 8 8 0 1 1 16 0', hide: 'M20 8l6 5h12l6-5 4 8-4 9 6 9-5 6 2 14-8-5-7 7-7-7-8 5 2-14-5-6 6-9-4-9z' };
function Pic({ t }) { if (t.kind === 'melee') return <img src={gunPic(`m:${t.id}`, 1, 0.9)} alt="" draggable={false} />; if (t.kind === 'good') return <svg viewBox="0 0 64 64" aria-hidden="true"><path d={GOODS[t.id].glyph} /></svg>; if (t.kind === 'wear') return <WearGlyph slot={item(t.id).slot} />; if (t.kind === 'gun' || t.kind === 'junk') return <img src={gunPic(gunKind(t.id), 1, 0.9)} alt="" draggable={false} />; return <svg viewBox="0 0 64 64" aria-hidden="true"><path d={PICS[t.kind]} /></svg>; }
function Loot({ s, on, keep, write, onGo }) {
  const a = loadArsenal(), pile = (pileOf(s)?.things || []).map((t) => tell(t, s, a)), bag = bagged(s), full = bagCount(s), [at, setAt] = useState({ col: 0, i: 0 }), born = useRef(performance.now()), box = useRef(null), some = pile.some((t) => t.can);
  const cols = [pile, bag, [1, 2]], col = at.col < 2 && !cols[at.col].length ? 2 : at.col, i = Math.min(at.i, cols[col].length - 1), look = col === 0 ? pile[i] : col === 1 ? { name: GOODS[bag[i][0]].name, note: GOODS[bag[i][0]].text, back: 1 } : null;
  const done = (n) => { if (n !== s) keep(n); }, take = (k) => { const t = pile[k]; if (!t?.can) { play('back'); return; } play('pick'); done(takeOne(s, k, 1e9, write).state); }, drop = (k) => { play('move'); done(leaveOne(s, bag[k][0], 1, write)); }, all = () => { if (!some) { play('back'); return; } play('pick'); done(takeAll(s, write).state); }, press = (c, k) => (c === 0 ? take(k) : c === 1 ? drop(k) : k ? onGo() : all());
  const keys = useRef(null); keys.current = (e) => {
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'all', Escape: 'go' }[e.key]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (e.repeat && k.length > 1) return; if (k.length > 1 && performance.now() - born.current < 500) return;
    if (k === 'ok') press(col, i); else if (k === 'all') all(); else if (k === 'go') onGo(); else if (k === 'd') { play('move'); if (col < 2 && i + 1 < cols[col].length) setAt({ col, i: i + 1 }); else setAt({ col: 2, i: some ? 0 : 1 }); } else if (k === 'u') { play('move'); if (col === 2) setAt({ col: pile.length ? 0 : bag.length ? 1 : 2, i: pile.length ? 99 : bag.length ? 99 : i }); else setAt({ col, i: Math.max(0, i - 1) }); }
    else { play('move'); if (col === 2) setAt({ col: 2, i: 1 - i }); else setAt({ col: k === 'r' ? (bag.length ? 1 : 0) : pile.length ? 0 : 1, i }); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { box.current?.querySelector('.bt-row.on')?.scrollIntoView({ block: 'nearest' }); }, [col, i]);
  const row = (c, k, t, n, cls, em) => <button key={c ? t.id : t.k} className={`bt-row ${col === c && i === k ? 'on' : ''} ${cls}`} data-testid={c ? `bag-${t.id}` : `loot-${t.k}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setAt({ col: c, i: k }); }} onClick={(e) => { e.currentTarget.blur(); setAt({ col: c, i: k }); press(c, k); }}><i><Pic t={t} /></i><b>{t.name}</b>{n > 1 && <u>×{n}</u>}<em className={/^\d/.test(em) ? 'n' : ''}>{em}</em></button>;
  return (
    <div className="rr-right road-loot" data-testid="road-loot" ref={box}><div className="rr-sheet">
      <div className="road-two">
        <section className="bt-shelf"><header><b>ON THE GROUND</b></header><div>{pile.length ? pile.map((t, k) => row(0, k, t, t.metal ? 0 : t.n, `${t.can ? '' : 'lock'} ${['gun', 'melee', 'wear'].includes(t.kind) ? 'fine' : ''}`, t.metal ? `${t.metal} SCRAP` : t.why ? t.why.replace('.', '') : '')) : <p>There is nothing left here.</p>}</div></section>
        <section className="bt-shelf"><header><b>YOUR BAG</b><span className={full >= bagSize(s) ? 'full' : ''} data-testid="road-room">{full} of {bagSize(s)}</span></header><div>{bag.length ? bag.map(([id, n], k) => row(1, k, { kind: 'good', id, name: GOODS[id].name }, n, '', '')) : <p>It is empty.</p>}</div></section>
      </div>
      <p className="road-note">{look ? <><b>{look.name}</b> {look.note}{look.back ? ' Click a thing to put it down.' : look.why ? ` ${look.why}` : ''}</> : `You have ${s.scrap} scrap.`}</p>
      <div className="road-acts"><button className={`${some ? '' : 'off'} ${col === 2 && i === 0 ? 'on' : ''}`} onClick={(e) => { e.currentTarget.blur(); all(); }} data-testid="road-all">TAKE EVERYTHING</button><button className={`go ${col === 2 && i === 1 ? 'on' : ''}`} onClick={(e) => { e.currentTarget.blur(); onGo(); }} data-testid="road-on">{on}</button></div>
    </div></div>
  );
}
