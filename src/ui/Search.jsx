import React, { useEffect, useRef, useState } from 'react';
import { THEIRS, inBag, leaveOne, lying, takeAll, takeOne, tell } from '../game/brawl/spoils.js';
import { bagCount, bagSize } from '../game/barter.js';
import { GOODS } from '../game/goods.js';
import { item, worn } from '../game/rack.js';
import { loadStyle } from '../game/style.js';
import { gunAt, handGun, loadArsenal } from '../game/weapons.js';
import { BLOWS, MELEE, blowCard, chosen } from '../game/melee.js';
import { card } from '../game/gunWords.js';
import { Versus } from './Barter.jsx';
import { WearGlyph } from './Wardrobe.jsx';
import { gunKind, gunPic } from './Parts.jsx';
import Preview from './Preview.jsx';
import { play } from './uiSound.js';
import { grunge } from './grunge.js';
import './barter.css';
import './search.css';
import { rivets } from '../game/money.js';

// ---------------------------------------------------------------------------
// WHAT THEY HAD ON THEM. After a fight on foot that you have won, the picture
// stays: press somebody who is lying there (brawl/search.js), and their things
// are on a counter like a dealer’s, beside your bag. Nothing is paid for.
//   B                  the fight (bout.js)
//   s, keep, write     the save with the pile in it (spoils.js), what to do with a new one, and how it is written down (null: not at all)
//   onDone()           you have seen enough. What is still there stays there
// ---------------------------------------------------------------------------
const PICS = { scrap: 'M30.4 12.4A15 10 45 0 1 51.6 33.6zM45.9 27.9L24.7 49.2L20.5 49.2L14.8 43.5L14.8 39.3L36.1 18.1', hide: 'M20 8l6 5h12l6-5 4 8-4 9 6 9-5 6 2 14-8-5-7 7-7-7-8 5 2-14-5-6 6-9-4-9z' };
export function LootPic({ t }) {
  if (t.kind === 'melee' || (t.kind === 'junk' && t.id === 'iron')) return <img src={gunPic(`m:${t.id}`, 1, 0.9)} alt="" draggable={false} />; if (t.kind === 'gun' || t.kind === 'junk') return <img src={gunPic(gunKind(t.id), 1, 0.9)} alt="" draggable={false} />;
  if (t.kind === 'good') return <svg viewBox="0 0 64 64" aria-hidden="true"><path d={GOODS[t.id].glyph} /></svg>; if (t.kind === 'wear') return <WearGlyph slot={item(t.id).slot} />; return <svg viewBox="0 0 64 64" aria-hidden="true"><path d={PICS[t.kind]} /></svg>;
}
const onTable = (t) => (t.kind === 'junk' ? (t.id === 'iron' ? 'melee:iron:1' : `gun:${t.id}:1`) : t.kind === 'gun' || t.kind === 'melee' ? `${t.kind}:${t.id}:1` : t.kind === 'hide' ? null : t.kind === 'scrap' ? 'scrap' : `${t.kind}:${t.id}`);
const FINE = ['gun', 'melee', 'wear'];
// what you have now, for next to what you could have
const best = (a) => BLOWS.filter((id) => id === chosen(a))[0];

function Card({ rows }) { return <ul className="bt-vs sr-card">{rows.map(([n, v]) => <li key={n} className="same"><small>{n}</small><b>{v}</b></li>)}</ul>; }
function About({ t, back, style }) {
  if (!t) return <div className="bt-what none"><p>There is nothing left here.</p></div>;
  const a = loadArsenal(), more = t.metal ? null : t.kind === 'melee' ? <><Card rows={blowCard(t.id, 1)} /><p className="small">{chosen(a) === 'iron' ? `Your tyre iron does ${blowCard('iron', 1)[0][1]} damage.` : `You start with the ${MELEE[best(a)].name.toLowerCase()}, which does ${blowCard(best(a), a.melee[best(a)])[0][1]} damage.`}</p></> : t.kind === 'gun' ? <Card rows={card(gunAt(t.id, 1))} /> : null;
  return (
    <div className={`bt-what ${t.can || back ? '' : 'lock'} ${t.kind === 'wear' && t.can ? 'vs' : ''}`} data-testid="search-what">
      <i><LootPic t={t} /></i><b>{t.name}</b>{t.kind === 'wear' && t.can ? <Versus q={item(t.id)} st={style} on={worn(style).includes(t.id)} trying={false} why="" /> : <p>{t.kind === 'scrap' ? 'Copper rivets are the money here. Everybody accepts them.' : t.kind === 'hide' ? `You get ${rivets(t.metal)} for it.` : t.kind === 'gun' ? `${t.note} ${handGun(t.id)?.blurb || ''}` : t.note}</p>}{more}
      {(t.why || (t.metal > 0 && !['scrap', 'hide'].includes(t.kind)) || back) && <p className="small">{t.why || (back ? 'Click it to put it down here.' : `You get ${rivets(t.metal)} for it.`)}</p>}
    </div>
  );
}

export default function Search({ B, s, keep, write, bikeId, touch, onDone }) {
  const [on, setOn] = useState(null), [said, setSaid] = useState(null), [sel, setSel] = useState(null), arsenal = loadArsenal(), W = useRef(null); W.current ||= B.look();
  const folk = lying(s).map((b) => ({ ...b, things: b.things.map((t) => tell(t, s, arsenal)) })), body = folk.find((b) => b.i === on) || null, some = folk.some((b) => b.things.some((t) => t.can)), tight = folk.some((b) => b.things.some((t) => !t.can && (t.kind === 'good' || t.kind === 'gun'))), style = loadStyle();
  const list = folk.map((b) => ({ i: b.i, name: b.name, n: b.things.length })), sig = JSON.stringify([list, on]);
  useEffect(() => { W.current.show(list, on); }, [sig]);
  const open = (i) => { setSaid(null); setOn(i); setSel(null); W.current.go(i); }; W.current.onPick = open;
  useEffect(() => { const lift = on == null ? (touch ? 0.08 : 0.05) : matchMedia('(max-aspect-ratio: 9/10)').matches ? 0.37 : matchMedia('(max-height: 520px)').matches ? 0.42 : 0.35; B.world.lift = lift; B.world.haste = 0.7; }, [on == null]);
  const done = () => { if (some && said?.k !== 'left') { play('back'); setSaid({ k: 'left', t: 'You could still take some of their things. Press GO ON again to leave them here.' }); return; } play('pick'); B.looked(); onDone(); };

  // take what there is, from one of them or from everybody, and say what it was
  const take = (of) => {
    const from = of == null ? folk : folk.filter((b) => b.i === of), all = from.flatMap((b) => b.things); if (!all.some((t) => t.can)) { play('back'); return; }
    const { state: q, took } = takeAll(s, write, of ?? THEIRS), gain = q.scrap - s.scrap; play('pick'); keep(q); const got = [...(gain > 0 ? [rivets(gain, true)] : []), ...took.map(({ k, n }) => [all.find((t) => t.k === k), n]).filter(([t]) => t && !t.metal).map(([t, n]) => (n > 1 ? `${t.name} ×${n}` : t.name))], rest = lying(q).find((b) => b.i === of)?.things.length;
    setSaid({ k: 'took', t: `You took ${got.join(', ')}.${of == null && lying(q).some((b) => b.things.length) ? ' There is no room in your bag for the rest.' : ''}` }); if (of == null || !rest) setOn(null);
  };
  const one = (k) => { const t = body.things[k]; if (!t?.can) { play('back'); return; } play('pick'); const had = s.scrap, q = takeOne(s, k, 1e9, write, body.i).state; keep(q); if (!lying(q).find((b) => b.i === body.i)?.things.length) { setSaid({ k: 'took', t: `You took ${t.metal ? rivets(q.scrap - had, true) : t.name}.` }); setOn(null); } };
  const drop = (k) => { const q = leaveOne(s, k, 1, write, body.i); play(q === s ? 'back' : 'move'); if (q !== s) keep(q); };
  const pickOne = (d) => { const L = folk.map((b) => [b.i, W.current.body(b.i).x, W.current.body(b.i).z]), y = B.world.yawT, x = ([, a, b]) => a * Math.cos(y) - b * Math.sin(y); L.sort((a, b) => x(a) - x(b)); const n = L.findIndex(([i]) => i === sel), to = L[(n + d + L.length + (n < 0 && d < 0 ? 1 : 0)) % L.length][0]; play('move'); setSel(to); W.current.light(to); };

  const keys = useRef(null); keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || body) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'q' || k === 'e') { if (!e.repeat) B.turn(k === 'q' ? -1 : 1); return; } if (['ArrowLeft', 'ArrowUp', 'a', 'w'].includes(k) || (k === 'Tab' && e.shiftKey)) { e.preventDefault(); pickOne(-1); } else if (['ArrowRight', 'ArrowDown', 'd', 's', 'Tab'].includes(k)) { e.preventDefault(); pickOne(1); }
    else if (e.repeat) return; else if (k === 'Enter') { e.preventDefault(); if (sel != null) { play('pick'); open(sel); } else if (!some) done(); else pickOne(1); } else if (k === ' ') { e.preventDefault(); take(null); } else if (k === 'Escape') { e.preventDefault(); done(); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const others = folk.filter((b) => b.i !== on && b.things.length), press = (fn) => (e) => { e.currentTarget.blur(); fn(); };

  return (
    <div className={`mm bw sr ${body ? 'town' : ''}`} style={grunge().vars} data-testid="search" data-on={on ?? undefined}>
      {body ? <Counter key={body.i} b={body} s={s} style={style} bikeId={bikeId} touch={touch} next={others[0]} onTake={one} onDrop={drop} onAll={() => take(body.i)} onNext={() => { play('move'); const L = folk.filter((b) => b.things.length), n = L.findIndex((b) => b.i === on); open(L[(n + 1) % L.length].i); }} onBack={() => { play('back'); setOn(null); }} /> : (
        <div className="sr-strip">
          <div><h3>{some ? 'SEE WHAT THEY HAD' : tight ? 'YOUR BAG IS FULL' : 'THERE IS NOTHING LEFT TO TAKE'}</h3><p className={said?.k || ''} data-testid="search-said">{said ? said.t : `${touch ? 'Tap' : 'Click'} somebody who is lying there to look through their things.`}</p></div>
          <button className={some ? 'go' : 'off'} onClick={press(() => take(null))} data-testid="search-all"><b>TAKE EVERYTHING</b>{!touch && <kbd>SPACE</kbd>}</button>
          <button className={some ? '' : 'go'} onClick={press(done)} data-testid="search-done"><b>GO ON</b>{!touch && <kbd>ESC</kbd>}</button>
        </div>
      )}
    </div>
  );
}

// one of them, and your bag: arrows and Enter, a mouse, or a finger, which looks first and takes with the second tap
function Counter({ b, s, style, bikeId, touch, next, onTake, onDrop, onAll, onNext, onBack }) {
  const bag = inBag(s), full = bagCount(s), size = bagSize(s), some = b.things.some((t) => t.can), [at, setAt] = useState({ col: 'their', i: 0 }), [half, setHalf] = useState('their'), box = useRef(null), turn = useRef(null), last = useRef(null);
  const BTN = [['all', 'TAKE EVERYTHING', onAll, !some], ...(next ? [['next', 'NEXT', onNext, false]] : []), ['back', 'BACK', onBack, false]], L = { mine: bag, their: b.things, btn: BTN }, col = L[at.col].length ? at.col : 'btn', i = Math.min(at.i, L[col].length - 1), t = col === 'btn' ? null : L[col][i];
  if (t) last.current = { t, back: col === 'mine' }; const seen = last.current, show = seen && onTable(seen.t), you = useRef(null); you.current ||= { style, bikeId, gear: s.gear };
  const act = (c, k) => { if (c === 'their') onTake(k); else onDrop(L.mine[k].k); };
  const keys = useRef(null); keys.current = (e) => {
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'all', Escape: 'back', Backspace: 'back', Tab: 'next', n: 'next', z: 'z', x: 'x' }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (k === 'z' || k === 'x') { turn.current?.(k === 'z' ? 1 : -1); return; } if (e.repeat && !'udlr'.includes(k)) return;
    if (k === 'all') onAll(); else if (k === 'back') onBack(); else if (k === 'next') { if (next) onNext(); } else if (k === 'ok') { if (col === 'btn') { if (BTN[i][3]) play('back'); else BTN[i][2](); } else act(col, i); }
    else if (col === 'btn') { play('move'); if (k === 'u') setAt({ col: L.their.length ? 'their' : L.mine.length ? 'mine' : 'btn', i: 99 }); else if (k !== 'd') setAt({ col, i: (i + (k === 'r' ? 1 : BTN.length - 1)) % BTN.length }); }
    else { play('move'); if (k === 'd') setAt(i + 1 < L[col].length ? { col, i: i + 1 } : { col: 'btn', i: 0 }); else if (k === 'u') setAt({ col, i: Math.max(0, i - 1) }); else { const c = k === 'l' ? 'mine' : 'their'; if (L[c].length) { setAt({ col: c, i }); setHalf(c); } } }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { box.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' }); }, [col, i]);
  const row = (c) => (q, k) => { const hot = col === c && i === k, note = c === 'mine' ? (q.room > q.n ? `${q.room} PLACES` : '') : q.metal ? rivets(q.metal, true) : q.why ? q.why.replace('.', '') : ''; return (
    <button key={q.k} className={`bt-row ${hot ? 'on' : ''} ${q.can ? '' : 'lock'} ${c === 'their' && FINE.includes(q.kind) && !q.metal ? 'fine' : ''}`} data-on={hot || undefined} data-testid={c === 'mine' ? `sr-bag-${q.id}` : `sr-${q.k}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setAt({ col: c, i: k }); }} onClick={(e) => { e.currentTarget.blur(); if (hot || e.nativeEvent?.pointerType !== 'touch') act(c, k); else { play('move'); setAt({ col: c, i: k }); } }}>
      <i><LootPic t={q} /></i><b>{q.name}</b>{q.n > 1 && !q.metal && <u>×{q.n}</u>}<em>{note}</em></button>); };
  const turnTo = (h) => () => { play('move'); setHalf(h); setAt({ col: h, i: 0 }); };
  return (
    <div className="bt" ref={box} data-testid="search-body">
      <div className="bt-who"><b>{b.name}</b></div>
      <p className="bt-said">{b.line}</p>
      <div className="bt-halves"><button className={half === 'mine' ? 'on' : ''} onClick={turnTo('mine')}>YOUR BAG</button><button className={half === 'their' ? 'on' : ''} onClick={turnTo('their')}>THEIR THINGS</button></div>
      <section className={`bt-shelf mine ${half === 'mine' ? 'show' : ''}`}><header><b>YOUR BAG</b><span className={full >= size ? 'full' : ''} data-testid="search-room">{full} of {size}</span></header><div>{bag.length ? bag.map(row('mine')) : <p>It is empty.</p>}</div><footer>You have {rivets(s.scrap)}.</footer></section>
      <section className="bt-mid">
        {seen && show ? <Preview className="bt-show" thing={show} you={you.current} name={seen.t.name} turn={turn}><LootPic t={seen.t} /></Preview> : <div className="bt-show pv none">{seen && <><i><LootPic t={seen.t} /></i><b>{seen.t.name}</b></>}</div>}
        <About t={t || (b.things.length ? seen?.t : null)} back={col === 'mine'} style={style} />
        <div className={`bt-acts n${BTN.length}`}>{BTN.map(([k, label, fn, off], n) => <button key={k} className={`${k === 'all' ? 'offer' : k} ${off ? 'off' : ''} ${col === 'btn' && i === n ? 'on' : ''}`} onClick={(e) => { e.currentTarget.blur(); if (off) play('back'); else fn(); }} data-testid={`search-body-${k}`}>{label}</button>)}</div>
      </section>
      <section className={`bt-shelf their ${half === 'their' ? 'show' : ''}`}><header><b>THEIR THINGS</b></header><div>{b.things.length ? b.things.map(row('their')) : <p>There is nothing left here.</p>}</div></section>
      {!touch && <footer className="bt-keys"><span><b>↑↓←→</b>Look</span><span><b>ENTER</b>Take it</span><span><b>SPACE</b>Take everything</span>{next && <span><b>TAB</b>Next</span>}<span><b>Z X</b>Turn it</span><span><b>ESC</b>Back</span></footer>}
    </div>
  );
}
