import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Spider from './Spider.jsx';
import { Num } from './Num.jsx';
import { BIKES } from '../game/bikes.js';
import { COLUMNS, DOES, FITTED, KINDS, REFERENCE, SET, WORTH, change, coinsOf, colOf, entry, everything, leverOf, lines, marksOf, measure, measured, moneyOf, ownOf, priceFor, print, rawColumns, rawOf, read, roads, rowOf, rows, rule, sane, scoreIn, seek, shopping, specOf, standout, stepsOf, typeOf } from './numbers.js';

// The tab "Numbers" in the sandbox: tables, a picture, side by side, and numbers that can be tried (numbers.js does the sums).
const NUM = { kind: 'bike', view: 'table', dist: { gun: 15, mount: 25 }, max: '', group: '', sort: {}, vs: [], open: null, up: {} };
const FARS = { gun: [6, 15, 30, 60], mount: [15, 25, 50] }, UNSOLD = 'Relics are never sold, so they aren’t in the picture.';
const HOW = {
  bike: 'Ridden by the game’s own physics on a flat, dry road. The two road times are one careful rider, alone.',
  gun: 'Fired by the game’s own code at riders in front of you, every shot dead on and without your own upgrades. In a race you miss some.',
  mount: 'They aim and fire by themselves. Their marks only make them quicker.',
  wear: `Without your own upgrades. Seconds on the roads are measured on the ${REFERENCE}.`,
  gear: `Without your own upgrades. Seconds on the roads are measured on the ${REFERENCE}, less is better.`,
};

// measures what is missing a little at a time, so that the page never stands still
function useMeasured(want) {
  const [, again] = useReducer((n) => n + 1, 0), todo = want.filter(([r, m, set, s]) => !measured(r, m, set, s)), key = `${want.length}|${todo.length ? want.map(([r, m, set, s]) => `${r.key}${m}${JSON.stringify(set)}${JSON.stringify(s)}`).join() : ''}`;
  useEffect(() => { if (!todo.length) return; let id; const left = [...todo]; const go = () => { const t = performance.now(); while (left.length && performance.now() - t < 40) measure(...left.shift()); again(); if (left.length) id = setTimeout(go, 8); }; id = setTimeout(go, 16); return () => clearTimeout(id); }, [key]);
  return todo.length;
}

const isOn = (r, sel) => r.kind === sel.kind && r.id === sel.id, adds = (kind) => kind === 'wear' || kind === 'gear';
// what there is to know about one of them: opens under its row, or under a picture
function Card({ q, m, tries, put, verdict, onVs, inVs, onFire, close, still, bare, onWeb }) {
  const r = q.r, own = bare ? [] : ownOf(r, m, tries), type = typeOf(r), steps = r.marks > 1 ? stepsOf(r, tries) : [], el = useRef(null); useEffect(() => { if (!still) el.current.scrollIntoView({ block: 'nearest' }); }, []);
  return <div className={`sb-card ${still ? 'is-still' : ''}`} ref={el} data-testid={`card-${r.id}`}>
    <div><p>{r.what}{/[.!?]$/.test(r.what) ? '' : '.'}{type && <> {DOES[type]}.</>}</p>
      <p>{r.price == null ? '' : r.where ? <>Sold in {r.where}{adds(r.kind) && r.towns.length > 1 ? '' : `, ${q.r.towns.map(roads)[0] ? `${roads(r.towns[0])} ${roads(r.towns[0]) > 1 ? 'roads' : 'road'} from where you start` : 'where you start'}`}. </> : r.price ? 'Sold by a dealer in any town. ' : ''}{steps.length > 0 && <>{steps.map((v, i) => `MK${i + 1} ${moneyOf(r, v)}`).join(', ')}. </>}{r.parts.length > 0 && <>It needs {r.parts.length === 1 ? 'a part' : `${r.parts.length} parts`} first: {r.parts.join('; ')}. </>}</p></div>
    {own.length > 0 && <div className="sb-own">{own.map((o) => <label key={o.field}><span>{o.label}</span><Num {...{ r, put }} q={o} /></label>)}</div>}
    <div className="sb-bar">{verdict(`numbers ${r.key}`, 'what is wrong with the numbers?')}<span className="sb-pick"><button className={inVs ? 'on' : ''} aria-pressed={inVs} onClick={onVs}>COMPARE</button>{onFire && <button data-testid="fire-it" onClick={onFire}>FIRE IT ON THE RANGE</button>}{onWeb && !r.looks && <button data-testid="to-web" onClick={onWeb}>SPIDER</button>}{close && <button className="low" onClick={close}>CLOSE</button>}</span></div>
  </div>;
}

function Table({ kind, list, cols, ranges, first, num, set, m, tries, put, see, sel, mood, verdict, tick, onFire }) {
  const box = useRef(null), by = num.sort[kind] || { k: cols[0].k, d: 1 }, [tip, setTip] = useState(null), at = cols.find((c) => c.k === by.k) || cols[0], said = tip || at;
  const sort = (c) => { const d = by.k === c.k ? -by.d : 1; set({ sort: { ...num.sort, [kind]: { k: c.k, d } } }); };
  const value = (c, q) => (c.raw ? rawOf(q.r, m, tries, c.raw)?.value ?? null : read(c, q)), dir = (at.raw || !at.good ? 1 : -at.good) * by.d;
  const sorted = [...list].sort((a, b) => { const x = value(at, a), y = value(at, b); return x == null || y == null ? (x == null) - (y == null) || a.r.at - b.r.at : (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || a.r.at - b.r.at; }); // what never happens is always last
  return <><p className="sb-what" aria-live="polite"><b>{said.name}</b>{said.what}</p>
    <div className="sb-table" ref={box} tabIndex={0} role="region" aria-label={KINDS[kind]}><table>
      <thead><tr><th scope="col">{KINDS[kind]}</th>{cols.map((c) => <th key={c.k} scope="col" aria-sort={at === c ? (dir > 0 ? 'ascending' : 'descending') : undefined}><button data-testid={`sort-${c.k}`} className={at === c ? 'on' : ''} onClick={() => sort(c)} onPointerEnter={() => setTip(c)} onPointerLeave={() => setTip(null)} onFocus={() => setTip(c)} onBlur={() => setTip(null)}>{c.name}{at === c && <i aria-hidden="true">{dir > 0 ? ' ▲' : ' ▼'}</i>}</button></th>)}</tr></thead>
      <tbody>{sorted.map((q) => { const r = q.r, open = num.open === r.key, was = first(q); return <React.Fragment key={r.key}>
        <tr className={`${open || isOn(r, sel) ? 'is-shown' : ''} ${mood(`numbers ${r.key}`)}`} data-testid={`row-${r.id}`}>
          <th scope="row"><input type="checkbox" checked={num.vs.includes(r.key)} onChange={() => tick(r.key)} aria-label={`Compare ${r.name}`} title="Compare" /><button className="sb-name" style={{ '--tint': r.tint }} aria-expanded={open} onClick={() => { set({ open: open ? null : r.key }); see(r); }}><b>{r.name}</b><small>{r.looks ? 'Looks only' : r.group || r.where || 'Yours from the start'}{q.tried && <em> changed</em>}</small></button></th>
          {cols.map((c) => { if (c.raw) { const o = rawOf(r, m, tries, c.raw); return <td key={c.k}>{o && <Num {...{ r, put }} q={o} />}</td>; }
            const text = print(c, q), k = scoreIn(c, q, ranges[c.k]), old = was && print(c, was) !== text ? print(c, was) : null, top = c.judge && k === 1 && ranges[c.k].max !== ranges[c.k].min;
            return <td key={c.k} className={`${c.text ? 'is-text' : ''} ${top ? 'is-best' : ''} ${old ? 'is-tried' : ''}`} data-k={c.k}><span>{text}</span>{old && <small>was {old || 'nothing'}</small>}{k != null && <i style={{ '--k': Math.max(0.02, k) }} className={c.good && !['price', 'sum', 'next', 'far'].includes(c.k) ? '' : 'is-plain'} />}</td>; })}
        </tr>
        {open && <tr className="sb-open"><td colSpan={cols.length + 1}><Card {...{ q, m, tries, put, verdict }} inVs={num.vs.includes(r.key)} onVs={() => tick(r.key)} onFire={r.kind === 'gun' || r.kind === 'mount' ? () => onFire(r) : null} close={() => set({ open: null })} onWeb={() => set({ view: 'web' })} /></td></tr>}
      </React.Fragment>; })}</tbody></table>{!sorted.length && <p>Nothing costs that little.</p>}</div></>;
}

// two or three of them, the first is what the others are measured by
function Versus({ list, kind, m, tries, put, drop }) {
  const cols = COLUMNS[kind], a = list[0], raw = rawColumns(kind).filter((c) => list.some((q) => rawOf(q.r, m, tries, c.raw)));
  const cell = (c, q) => { const v = read(c, q), w = read(c, a), text = print(c, q) || '–', was = print(c, a) || '–'; if (q === a || typeof v !== 'number' || typeof w !== 'number' || text === was) return [text, null];
    const d = v - w, far = c.diff?.(v, w); if (far === '') return [text, <small>as good as the same</small>]; const paid = ['price', 'sum', 'next', 'far'].includes(c.k), worth = !c.good ? '' : paid ? (d > 0 ? (c.k === 'far' ? 'further' : 'dearer') : c.k === 'far' ? 'closer' : 'cheaper') : d * c.good > 0 ? 'better' : 'worse'; return [text, <small className={worth && !paid ? `is-${worth}` : undefined}>{[far, worth].filter(Boolean).join(', ')}</small>]; };
  return <div className="sb-table sb-versus" tabIndex={0} role="region" aria-label="Side by side"><table><thead><tr><th scope="col">Side by side</th>{list.map((q) => <th key={q.r.key} scope="col"><b style={{ '--tint': q.r.tint }}>{q.r.name}</b><button className="low" onClick={() => drop(q.r.key)}>TAKE OUT</button></th>)}</tr></thead>
    <tbody>{cols.map((c) => { const l = list.map((q) => cell(c, q)); return l.every(([t]) => t === '–') ? null : <tr key={c.k} className={l.every(([t]) => t === l[0][0]) ? 'is-same' : ''}><th scope="row" title={c.what}>{c.name}</th>{l.map(([t, more], i) => <td key={i} className={c.text ? 'is-text' : ''}><span>{t}</span>{more}</td>)}</tr>; })}
      <tr><th scope="row" className="sb-head">Raw numbers</th></tr>{raw.map((c) => <tr key={c.k}><th scope="row">{c.what.split('. ')[0]}</th>{list.map((q) => { const o = rawOf(q.r, m, tries, c.raw); return <td key={q.r.key}>{o ? <Num {...{ put }} r={q.r} q={o} /> : '–'}</td>; })}</tr>)}</tbody></table></div>;
}

// what it costs against what it is good for. Up is always better, so the bargains are at the top left.
// A dot can be picked up: sideways is its price, up and down is the number that does most for it (numbers.js, seek)
const NEAR = 9; // this close to where it was, that way stays as it is
function Picture({ list, kind, num, set, go, first, m, set1, tries, keep }) {
  const cols = COLUMNS[kind].filter((c) => !c.text && c.good && !['price', 'sum', 'next', 'far', 'per'].includes(c.k)), c = colOf(kind, num.up[kind]) || colOf(kind, WORTH[kind]), coins = coinsOf(kind), [paid, setCoin] = useState('scrap'), coin = coins.includes(paid) ? paid : coins[0], [over, setOver] = useState(null), el = useRef(null), [size, setSize] = useState([760, 430]);
  const [held, setHeld] = useState(null), [busy, setBusy] = useState(''), [did, setDid] = useState(''), live = useRef(0); useEffect(() => () => { live.current = -1; }, []);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setSize([Math.max(320, e.contentRect.width), Math.max(280, Math.min(560, e.contentRect.width * 0.58, window.innerHeight - 470))])); ro.observe(el.current); return () => ro.disconnect(); }, []);
  const pts = list.filter((q) => q.c.sum != null && q.r.coin === coin && !q.r.looks).map((q) => ({ q, v: read(c, q), old: first(q) })).filter((p) => typeof p.v === 'number'), [W, H] = size, L = 62, R = 18, T = 14, B = 40;
  const most = Math.max(100, ...pts.map((p) => p.q.c.sum)), lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v)), pad = (hi - lo || 1) * 0.07, x = (v) => L + (v / (most * 1.04)) * (W - L - R), y = (v) => { const k = (v - lo + pad) / (hi - lo + pad * 2 || 1); return T + (c.good > 0 ? 1 - k : k) * (H - T - B); };
  const sumAt = (X) => Math.max(0, ((X - L) / (W - L - R)) * most * 1.04), worthAt = (Y) => { const k = (Y - T) / (H - T - B); return lo - pad + (c.good > 0 ? 1 - k : k) * (hi - lo + pad * 2 || 1); };
  const nice = (span, n) => { const s = span / n, p = 10 ** Math.floor(Math.log10(s || 1)); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= s) || s; }, stepX = nice(most, 6), stepY = nice(hi - lo || 1, 4), ticksX = Array.from({ length: Math.floor(most / stepX) + 1 }, (_, i) => i * stepX), ticksY = Array.from({ length: 9 }, (_, i) => (Math.ceil(lo / stepY) + i) * stepY).filter((v) => v <= hi);
  const boxes = [], names = pts.map((p) => ({ ...p, X: x(p.q.c.sum), Y: y(p.v) })).sort((a, b) => (num.vs.includes(b.q.r.key) - num.vs.includes(a.q.r.key)) || a.Y - b.Y).map((p) => { const w = p.q.r.name.length * 6.6; for (const [dx, dy, end] of [[9, 4, 0], [-9, 4, 1], [0, -10, 2], [0, 19, 2]]) { const l = p.X + dx - (end === 1 ? w : end === 2 ? w / 2 : 0), t = p.Y + dy - 11, b = [l, t, l + w, t + 14]; if (l < L || l + w > W || boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue; if (pts.some((o) => o !== p && o.q !== p.q && x(o.q.c.sum) > b[0] - 5 && x(o.q.c.sum) < b[2] + 5 && y(o.v) > b[1] - 5 && y(o.v) < b[3] + 5)) continue; boxes.push(b); return { ...p, at: [p.X + dx, p.Y + dy, ['start', 'end', 'middle'][end]] }; } return p; });
  const at = held && names.find((p) => p.q.r.key === held.key), show = !held && over && names.find((p) => p.q.r.key === over), say = (v, q) => c.show(v, q);

  // ---- picked up, moved and put down
  const down = (e, p) => { if (busy || e.button) return; e.preventDefault(); e.currentTarget.focus?.(); e.currentTarget.setPointerCapture(e.pointerId); go(p.q.r); setHeld({ key: p.q.r.key, x0: e.clientX, y0: e.clientY, X: p.X, Y: p.Y, side: false, up: false, can: !!leverOf(p.q.r, m, c, tries) }); };
  const move = (e, p) => { if (!held || held.key !== p.q.r.key) return; const dx = e.clientX - held.x0, dy = e.clientY - held.y0, side = Math.abs(dx) > NEAR && p.q.r.price != null, up = Math.abs(dy) > NEAR && held.can; setHeld({ ...held, side, up, tall: Math.abs(dy) > NEAR, X: side ? Math.max(L, Math.min(W - R, p.X + dx)) : p.X, Y: up ? Math.max(T, Math.min(H - B, p.Y + dy)) : p.Y }); };
  const drop = async (p) => {
    if (!held) return; const { side, up, X, Y } = held, r = p.q.r, id = ++live.current, said = []; setHeld(null); if (!side && !up) { if (!held.can && held.tall) setDid(`No single number does “${c.name.toLowerCase()}” for ${r.name}, so up and down does nothing here.`); return; } let t = tries;
    if (side) { const v = priceFor(r, m, t, sumAt(X)); if (v !== p.q.c.first) said.push(`price ${p.q.c.first.toLocaleString('en-US')} → ${v.toLocaleString('en-US')}`); t = change(t, r, 'price', v, r.price); }
    if (up) { const a = leverOf(r, m, c, t), to = worthAt(Y); let best = null; setBusy(`Looking for the right number for ${r.name}…`); for (best of seek(r, m, set1, t, c, to)) { await new Promise((ok) => setTimeout(ok, 0)); if (live.current !== id) return; }
      t = change(t, r, a.field, best[0], a.was); if (best[0] !== a.value) said.push(`${a.name.toLowerCase()} ${a.show(a.value)} → ${a.show(best[0])}`); }
    setBusy(''); keep(t); setDid(said.length ? `${r.name}: ${said.join(', ')}. It’s in your notes.` : `${r.name} stays as it is, it doesn’t get closer than that.`);
  };
  return <div className="sb-chart"><div className="sb-pick"><label>Going up<select value={c.k} data-testid="chart-up" onChange={(e) => set({ up: { ...num.up, [kind]: e.target.value } })}>{cols.map((o) => <option key={o.k} value={o.k}>{o.name}</option>)}</select></label>{coins.length > 1 && <span className="sb-pick" role="group" aria-label="Paid in">Paid in{coins.map((k) => [k, k]).map(([k, n]) => <button key={k} className={coin === k ? 'on' : ''} aria-pressed={coin === k} onClick={() => setCoin(k)}>{n}</button>)}</span>}</div>
    <p>{c.what}. Higher up is better, further left is cheaper. {kind === 'gun' ? UNSOLD : ''}</p>
    <div ref={el} className={`sb-plot ${busy ? 'is-busy' : ''}`}><svg width={W} height={H} role="group" aria-label={`${KINDS[kind]}: ${c.name} against price`}>
      {ticksX.map((v) => <g key={v}><line x1={x(v)} x2={x(v)} y1={T} y2={H - B} /><text x={x(v)} y={H - B + 18} textAnchor="middle">{v.toLocaleString('en-US')}</text></g>)}{ticksY.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{c.show(v, { r: { coin }, x: { out0: { shots: '' }, out100: { shots: '' } } }).replace(/, $/, '')}</text></g>)}
      <text x={W - R} y={H - 6} textAnchor="end">All of it, {coin}</text>
      {names.map((p) => { const v = p.old && read(c, p.old); return typeof v === 'number' && p.old.c.sum != null && <g key={p.q.r.key} className="sb-from"><line x1={x(p.old.c.sum)} y1={y(v)} x2={p.X} y2={p.Y} /><circle cx={x(p.old.c.sum)} cy={y(v)} r="4" /></g>; })}
      {at && (held.side || held.up) && <g className="sb-from"><line x1={at.X} y1={at.Y} x2={held.X} y2={held.Y} /><circle cx={at.X} cy={at.Y} r="4" /></g>}
      {names.map((p) => { const on = p === at, X = on ? held.X : p.X, Y = on ? held.Y : p.Y; return <g key={p.q.r.key} className={`sb-dot ${on || over === p.q.r.key || num.open === p.q.r.key ? 'on' : ''} ${p.q.tried ? 'is-tried' : ''}`} role="button" tabIndex={0} aria-label={`${p.q.r.name}, ${moneyOf(p.q.r, p.q.c.sum)}, ${say(p.v, p.q)}`} data-testid={`dot-${p.q.r.id}`} onPointerEnter={() => setOver(p.q.r.key)} onPointerLeave={() => setOver(null)} onFocus={() => setOver(p.q.r.key)} onBlur={() => setOver(null)} onPointerDown={(e) => down(e, p)} onPointerMove={(e) => move(e, p)} onPointerUp={() => drop(p)} onPointerCancel={() => setHeld(null)} onKeyDown={(e) => { if (e.key === 'Enter') go(p.q.r); if (e.key === 'Escape') setHeld(null); }}><circle cx={X} cy={Y} r="13" className="hit" /><circle cx={X} cy={Y} r="5" />{p.at && !on && <text x={p.at[0]} y={p.at[1]} textAnchor={p.at[2]}>{p.q.r.name}</text>}</g>; })}
    </svg>{(show || at) && (() => { const p = at || show, X = at ? held.X : p.X, Y = at ? held.Y : p.Y; return <div className="sb-tip" style={{ ...(X > W / 2 ? { right: W - X - 10 } : { left: X - 10 }), ...(Y > H / 2 ? { bottom: H - Y + 16 } : { top: Y + 16 }) }}><b>{say(at && held.up ? worthAt(Y) : p.v, p.q)}</b><span>{p.q.r.name}</span><span>{moneyOf(p.q.r, at && held.side ? Math.round(sumAt(X) / 10) * 10 : p.q.c.sum)}</span></div>; })()}</div>
    <p className="sb-did" aria-live="polite" data-testid="did">{busy || did || 'Click a dot to see it on the right. Drag it sideways to change its price, up or down to change what it can do.'}</p></div>;
}

function Rule({ tries }) {
  const R = useMemo(() => rule(tries), [JSON.stringify(tries['gun pistol'] || 0)]), i = R.who.indexOf(100);
  return <div className="sb-rule" data-testid="rule"><h2>Full armour is one charge of the pistol, minus one shot</h2><table><thead><tr><th scope="col">SERVICE PISTOL</th><th scope="col">Shots in a charge</th>{R.who.map((v) => <th key={v} scope="col">Armour of {v}</th>)}<th scope="col">Your rule</th></tr></thead>
    <tbody>{R.marks.map((k) => { const d = k.need[i] - (k.shots - 1); return <tr key={k.mark}><th scope="row">MK{k.mark}</th><td>{k.shots}</td>{k.need.map((n, j) => <td key={j}>gone after {n}</td>)}<td className={d ? 'is-worse' : 'is-better'}>{d ? `${Math.abs(d)} ${Math.abs(d) > 1 ? 'shots' : 'shot'} ${d > 0 ? 'too many' : 'too few'}` : 'holds'}</td></tr>; })}</tbody></table><p>A plain rider has 100. The regulars start with {R.who[0]} at the back and go up to {R.who[R.who.length - 1]} at the front{R.marks[0].need[R.who.length - 1] > R.marks[0].shots ? ', so with the first pistol a charge isn’t enough for the best of them' : ''}.</p></div>;
}

function Hints({ num, set, tries, verdict, mood, see, measuring }) {
  const all = everything().length, l = useMemo(() => (measuring ? null : standout(tries)), [measuring, tries]), max = +num.max || 300, buys = useMemo(() => (measuring ? null : shopping(max, tries)), [measuring, max, tries]);
  const open = (key) => { const r = rowOf(key); set({ kind: r.kind, view: 'table', group: '', max: '', open: key }); see(r); };
  return <>{!l ? <p>Measuring everything, {all - measuring} of {all}…</p> : <>
    <p>Things worth a look, worked out from the tables. Nothing here is wrong by itself. Say what you think, it goes into your notes.</p>
    <ol className="sb-hints">{l.map((h) => <li key={h.title} className={mood(`numbers ${h.about[0]}`)} data-testid="hint"><button className="sb-name" style={{ '--tint': rowOf(h.about[0]).tint }} onClick={() => open(h.about[0])}><b>{h.title}</b></button><p>{h.why}</p>
      <div className="sb-bar">{verdict(`numbers ${h.about[0]}`, 'what do you want to do about it?')}{h.about.length > 1 && <button className="low" onClick={() => { const r = rowOf(h.about[0]); set({ kind: r.kind, view: 'versus', vs: h.about }); see(r); }}>COMPARE</button>}</div></li>)}{!l.length && <li>Nothing stands out.</li>}</ol>
    <h2>What do you get for <input type="text" inputMode="numeric" className="sb-max" defaultValue={max} key={max} aria-label="Rivets" data-testid="buy-max" onBlur={(e) => set({ max: `${parseInt(e.target.value, 10) || ''}` })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /> rivets?</h2>
    <ul className="sb-buys">{buys.map((b) => <li key={b.name}><span>{b.name}</span>{b.best ? <button className="sb-name" style={{ '--tint': b.best.r.tint }} onClick={() => open(b.best.r.key)}><b>{b.best.r.name}</b><small>{b.say}</small></button> : <small>{b.say}</small>}<small>{b.n > 1 ? `the best of ${b.n}` : ''}</small></li>)}</ul></>}
    <Rule tries={tries} /></>;
}

export default function Numbers({ num: chosen, set, bal, setBal, sel, see: look3d, lvl, setLvl, parts, setParts, verdict, mood, pick, fire }) {
  const num = { ...NUM, ...chosen }, { kind, view } = num, look = kind === 'look', tries = bal.tries || {}, see = (r) => look3d(r.kind, r.id), keep = (t) => setBal({ tries: t, lines: lines(t) }), put = (r, field, v, was) => keep(change(tries, r, field, v, was));
  useEffect(() => { const t = sane(bal.tries); keep(t); }, []); // the game may have moved on since they were typed
  const set1 = useMemo(() => (kind === 'bike' ? { parts } : adds(kind) ? {} : { dist: num.dist[kind] }), [kind, parts, num.dist]), m = kind === 'gun' || kind === 'mount' ? lvl : 1;
  const want = useMemo(() => (look ? everything().map((r) => [r, 1, SET[r.kind], specOf(r, 1, tries)]) : rows(kind).flatMap((r) => [[r, m, set1, specOf(r, m, tries)], [r, m, set1, specOf(r, m)]])), [look, kind, m, set1, bal.tries]), measuring = useMeasured(want);
  const all = look ? [] : rows(kind).map((r) => entry(r, m, set1, tries, false)), cols = look ? [] : view === 'raw' ? rawColumns(kind) : COLUMNS[kind], groups = look || kind === 'mount' || kind === 'bike' || kind === 'gear' ? [] : [...new Set(rows(kind).map((r) => r.group))];
  const ranges = useMemo(() => Object.fromEntries(cols.filter((c) => !c.raw).map((c) => { const l = all.map((q) => read(c, q)).filter((v) => typeof v === 'number'); return [c.k, l.length ? { min: Math.min(...l), max: Math.max(...l) } : null]; })), [measuring, cols, set1, m, bal.tries]);
  const list = all.filter((q) => (!num.group || q.r.group === num.group) && (!num.max || (q.c.sum != null && q.c.sum <= +num.max))), first = (q) => (q.tried ? entry(q.r, m, set1, {}, false) : null), vs = num.vs.filter((k) => rowOf(k)?.kind === kind), versus = view === 'versus' && vs.length > 1;
  const tick = (key) => { const has = vs.includes(key), l = has ? vs.filter((k) => k !== key) : [...vs, key].slice(-3); set({ vs: l, ...(l.length < 2 && view === 'versus' && { view: 'table' }) }); }, n = Object.values(tries).reduce((s, o) => s + Object.keys(o).length, 0);
  const shoot = (r) => fire(r, m, num.dist[kind], tries[r.key] ? specOf(r, m, tries) : null), about = (r) => ({ inVs: vs.includes(r.key), onVs: () => tick(r.key), onFire: r.kind === 'gun' || r.kind === 'mount' ? () => shoot(r) : null }), shown = num.open && list.find((q) => q.r.key === num.open);
  return <div className="sb-numbers">
    <div className="sb-kinds" role="group" aria-label="What">{[...Object.entries(KINDS), ['look', 'What stands out']].map(([k, name]) => <button key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} data-testid={`kind-${k}`} onClick={() => set({ kind: k, view: view === 'versus' ? 'table' : view, group: '', open: null })}>{name}</button>)}</div>
    {n > 0 && <div className="sb-tries" data-testid="tries"><b>{n === 1 ? 'One number changed' : `${n} numbers changed`}, only here</b><span>{(bal.lines || []).join(' · ')}</span><button onClick={() => keep({})} data-testid="undo-all">ALL BACK</button></div>}
    {look ? <Hints {...{ num, set, tries, verdict, mood, see, measuring }} /> : <>
      <div className="sb-tools">
        {pick('Show', [['table', 'In play'], ['raw', 'Raw numbers'], ['chart', 'Price and worth'], ['web', 'Spider'], ...(vs.length > 1 ? [['versus', `Side by side (${vs.length})`]] : [])], view === 'versus' && !versus ? 'table' : view, (v) => set({ view: v }))}
        {kind === 'bike' && <span className="sb-pick">Upgrades{pick('Upgrades', Array.from({ length: FITTED.most + 1 }, (_, i) => [i, i || 'none']), parts, setParts)}{parts > 0 && <small>all {FITTED.n} of them {FITTED.cost(parts, BIKES[0].id).toLocaleString('en-US')} {FITTED.coin} on a {BIKES[0].name}, {FITTED.cost(parts, BIKES.at(-1).id).toLocaleString('en-US')} on a {BIKES.at(-1).name}</small>}</span>}
        {(kind === 'gun' || kind === 'mount') && pick('Mark', Array.from({ length: marksOf(kind) }, (_, i) => [i + 1, `MK${i + 1}`]), lvl, setLvl)}{FARS[kind] && <span className="sb-pick">From{pick('From', FARS[kind].map((d) => [d, `${d} m`]), num.dist[kind], (d) => set({ dist: { ...num.dist, [kind]: d } }))}</span>}
        {groups.length > 0 && !versus && <select value={num.group} aria-label="Only" data-testid="group" onChange={(e) => set({ group: e.target.value })}><option value="">All of them</option>{groups.map((g) => <option key={g}>{g}</option>)}</select>}
        {!versus && <label>Costs at most<input type="text" inputMode="numeric" className="sb-max" placeholder="any" key={num.max} defaultValue={num.max} data-testid="max" onBlur={(e) => set({ max: `${parseInt(e.target.value, 10) || ''}` })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>}
      </div>
      {versus ? <Versus {...{ kind, m, tries, put }} list={vs.map((k) => all.find((q) => q.r.key === k))} drop={tick} />
        : view === 'chart' ? <><Picture {...{ list, kind, num, set, first, m, set1, tries, keep }} go={(r) => { set({ open: r.key }); see(r); }} />{shown && <Card key={shown.r.key} still q={shown} {...{ m, tries, put, verdict }} {...about(shown.r)} close={() => set({ open: null })} onWeb={() => set({ view: 'web' })} />}</>
          : view === 'web' ? <Spider {...{ list, all, kind, num, set, m, tries, put, keep, first, ranges, see, sel, tick }} vs={vs} card={(q) => <Card key={q.r.key} still bare q={q} {...{ m, tries, put, verdict }} {...about(q.r)} />} />
          : <Table {...{ kind, list, cols, ranges, first, num, set, m, tries, put, see, sel, mood, verdict, tick }} onFire={shoot} />}
      <p className="sb-how">{measuring ? `Measuring, ${measuring} to go. ` : ''}{view === 'raw' ? 'Type over a number to try it. Nothing in the game changes, your list goes into COPY MY NOTES.' : view === 'table' ? `${HOW[kind]} The longer a bar, the better; under a price it is the price.${adds(kind) ? '' : ' Tick two or three to compare them.'}` : view === 'web' ? '' : HOW[kind]}</p></>}
  </div>;
}
