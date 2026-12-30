import React, { useEffect, useRef, useState } from 'react';
import { BEST, NONE, WORST, axesOf, moneyOf, onSpoke, playOf, print, read, scoreIn } from './numbers.js';
import { Num } from './Num.jsx';

// A spider: every number of one thing on its own spoke, further out is better (numbers.js, axesOf). Points can be dragged,
// what comes of it stands beside it and goes into the notes. Below it a small one of everything there is, to pick from.
const HUES = ['#3987e5', '#d55181'], TAU = Math.PI * 2, WAIT = 70; // WAIT: it is measured once the hand rests this long, in ms
const spot = (i, n, r) => [Math.sin((i / n) * TAU) * r, -Math.cos((i / n) * TAU) * r], path = (l) => `M${l.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}Z`;
const adds = (kind) => kind === 'wear' || kind === 'gear', inner = (r) => (adds(r.kind) ? NONE : WORST), said = (l, a) => (l.length > 3 ? `${l.length} of ${a.of}` : l.join(', '));

function Small({ q, m, tries, on, vs, pick, tick, first }) {
  const r = q.r, l = axesOf(r, m, tries).filter((a) => a.core), was = first(q) && axesOf(r, m).filter((a) => a.core), n = l.length, R = 40, shape = (g) => path(g.map((a, i) => spot(i, n, a.pos(a.value) * R)));
  return <li className={`sb-small ${on ? 'on' : ''}`}><button onClick={pick} aria-pressed={on} data-testid={`web-${r.id}`}><svg width="92" height="88" viewBox="-46 -44 92 88" aria-hidden="true"><path className="ring" d={path(l.map((_, i) => spot(i, n, BEST * R)))} /><path className="ring" d={path(l.map((_, i) => spot(i, n, inner(r) * R)))} />{was && <path className="was" d={shape(was)} />}<path className="shape" d={shape(l)} /></svg><b>{r.name}</b><small>{r.price == null ? 'never sold' : moneyOf(r, q.c.first)}{q.tried && <em> changed</em>}</small></button>
    <label title="Keep its outline to compare"><input type="checkbox" checked={vs} onChange={tick} aria-label={`Compare ${r.name}`} /></label></li>;
}

function Web({ r, m, tries, put, vs, whole, at, setAt, onTouch }) {
  const el = useRef(null), svg = useRef(null), [[W, H], setSize] = useState([540, 400]), [held, setHeld] = useState(null), [over, setOver] = useState(-1), timer = useRef(0), sent = useRef(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setSize([Math.max(300, e.contentRect.width), Math.max(370, Math.min(560, window.innerHeight - 410))])); ro.observe(el.current); return () => { ro.disconnect(); clearTimeout(timer.current); }; }, []);
  const l = axesOf(r, m, tries, whole).map((a) => (held?.k === a.k ? { ...a, value: held.v, tried: held.v !== a.was } : a)), n = l.length, R = Math.min((W - 236) / 2, (H - 96) / 2), of = (v, i) => spot(i, n, l[i].pos(v) * R), now = l.map((a, i) => of(a.value, i)), changed = l.some((a) => a.tried), pin = l.findIndex((a) => a.k === at);
  // the words around it: one line each once there are many, and pushed up or down until none lies on another
  const thin = n > 16, gap = thin ? 16 : 31, tags = l.map((a, i) => { const [x, y] = spot(i, n, R + 14), side = Math.abs(x) < R * 0.12 ? 'middle' : x > 0 ? 'start' : 'end'; return { x, side, y: y + (side === 'middle' ? (y < 0 ? (thin ? -3 : -16) : thin ? 12 : 10) : thin ? 4 : -2 + (y / (R + 14)) * 8) }; });
  for (const side of ['start', 'end']) { const g = tags.filter((t) => t.side === side).sort((a, b) => a.y - b.y), mid = g.findIndex((t) => t.y > 0); for (let i = mid - 1; i >= 0; i--) if (g[i + 1]) g[i].y = Math.min(g[i].y, g[i + 1].y - gap); for (let i = Math.max(1, mid); i < g.length; i++) g[i].y = Math.max(g[i].y, g[i - 1].y + gap); }
  const middle = (e) => { const b = svg.current.getBoundingClientRect(); return [e.clientX - b.left - W / 2, e.clientY - b.top - H / 2]; }, near = (e) => { const [x, y] = middle(e), a = (Math.atan2(x, -y) + TAU) % TAU; return Math.hypot(x, y) < 6 ? -1 : Math.round((a / TAU) * n) % n; };
  const send = (a, v) => { sent.current = v; put(r, a.field, v, a.was); }, take = (a, v) => { setHeld((h) => h && { ...h, v }); clearTimeout(timer.current); timer.current = setTimeout(() => send(a, v), WAIT); };
  // you can take hold of a spoke anywhere: the point moves as far as the hand does, so a click alone changes nothing
  const down = (e) => { if (e.button) return; const i = near(e); if (i < 0) return; e.preventDefault(); const a = l[i]; svg.current.setPointerCapture(e.pointerId); setAt(a.k); onTouch(); svg.current.querySelectorAll('.sb-knob')[i]?.focus({ preventScroll: true }); sent.current = null; setHeld({ k: a.k, i, v: a.value, p0: a.pos(a.value), from: middle(e), start: a.value }); };
  const move = (e) => { if (!held) { const i = near(e); if (i !== over) setOver(i); return; } const a = l[held.i], [x, y] = middle(e), [ux, uy] = spot(held.i, n, 1), d = ((x - held.from[0]) * ux + (y - held.from[1]) * uy) / R; if (!held.gone && Math.abs(d) * R < 3) return; if (!held.gone) setHeld((h) => ({ ...h, gone: true })); const v = a.snap(a.val(Math.max(0.03, Math.min(1, held.p0 + d)))); if (v !== held.v) take(a, v); };
  const up = () => { if (!held) return; clearTimeout(timer.current); if (held.v !== (sent.current ?? held.start)) send(l[held.i], held.v); setHeld(null); };
  const key = (e, a) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const st = Math.max(a.step(a.value), ['price', 'more2', 'more3'].includes(a.k) ? 10 : 0) * (e.shiftKey ? 5 : 1), v = a.snap(a.value + d * (a.less ? -1 : 1) * st); put(r, a.field, v, a.was); } if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); put(r, a.field, a.was, a.was); } };
  return <div className="sb-web" ref={el}><svg ref={svg} width={W} height={H} role="group" aria-label={`${r.name}: all its numbers, further out is better`} className={held ? 'is-held' : over >= 0 ? 'is-over' : ''} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setOver(-1)}>
    <g transform={`translate(${W / 2} ${H / 2})`}>
      <path className="middle" d={path(l.map((a, i) => of(a.mid, i)))} />{[inner(r), BEST].map((k) => <path key={k} className="ring" d={path(l.map((_, i) => spot(i, n, k * R)))} />)}
      {l.map((a, i) => { const [x, y] = spot(i, n, R); return <line key={a.k} x2={x} y2={y} className={i === (held?.i ?? over) || i === pin ? 'on' : ''} />; })}
      {changed && <path className="was" d={path(l.map((a, i) => of(a.was, i)))} />}
      {vs.map((q, j) => { const p = l.map((a, i) => [onSpoke(q.r, m, tries, a.k), i]).filter(([v]) => v != null).map(([v, i]) => of(v, i)); return <g key={q.r.key} style={{ '--c': HUES[j] }}><path className="other" d={path(p)} />{p.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" />)}</g>; })}
      <path className="shape" d={path(now)} />
      {l.map((a, i) => { const { x, y, side } = tags[i]; return <text key={a.k} x={x} y={y} textAnchor={side} className={`${i === (held?.i ?? over) || i === pin ? 'on' : ''} ${a.tried ? 'is-tried' : ''} ${a.lent ? 'is-none' : ''}`}><tspan x={x}>{a.name}</tspan>{thin ? <tspan className="v"> {a.show(a.value)}</tspan> : <tspan x={x} dy="15" className="v">{a.show(a.value)}</tspan>}{a.tried && <tspan className="w"> was {a.show(a.was)}</tspan>}</text>; })}
      {l.map((a, i) => <circle key={a.k} className={`sb-knob ${a.tried ? 'is-tried' : ''} ${i === pin ? 'on' : ''}`} cx={now[i][0]} cy={now[i][1]} r={i === pin || i === (held?.i ?? over) ? 7 : 5} tabIndex={0} role="slider" aria-label={`${a.name}: ${a.label}`} aria-valuemin={Math.min(a.lo, a.value)} aria-valuemax={Math.max(a.hi, a.value)} aria-valuenow={a.value} aria-valuetext={a.show(a.value)} data-testid={`knob-${a.k}`} onFocus={() => setAt(a.k)} onKeyDown={(e) => key(e, a)} />)}
    </g></svg></div>;
}

export default function Spider({ list, all, kind, num, set, m, tries, put, keep, first, ranges, see, sel, tick, vs, card }) {
  const few = list.filter((q) => !q.r.looks), key = [num.open, `${sel.kind} ${sel.id}`].find((k) => all.some((q) => q.r.key === k && !q.r.looks)) || few[0]?.r.key, q = all.find((o) => o.r.key === key), [at, setAt] = useState(null), [whole, setWhole] = useState(false), top = useRef(null);
  useEffect(() => { if (!q) return; if (num.open !== key) set({ open: key }); see(q.r); }, [key]);
  if (!q) return <p>Nothing costs that little.</p>;
  const r = q.r, l = axesOf(r, m, tries, whole), a = l.find((o) => o.k === at) || l.find((o) => ['dmg', 'plate', 'accel'].includes(o.k)) || l[0], others = vs.filter((k) => k !== key).slice(0, 2).map((k) => all.find((o) => o.r.key === k)).filter((o) => o && !o.r.looks), old = first(q), seen = few.some((o) => o.r.key === key) ? few : [q, ...few], n = seen.findIndex((o) => o.r.key === key), go = (k, up) => { set({ open: k }); if (up) top.current.scrollIntoView({ block: 'nearest' }); }, groups = [...new Set(seen.map((o) => o.r.group || ''))];
  return <div className="sb-spider">
    <div className="sb-pick" ref={top}><button aria-label="The one before" onClick={() => go(seen[(n + seen.length - 1) % seen.length].r.key)}>‹</button><select value={key} aria-label="Which one" data-testid="web-pick" onChange={(e) => go(e.target.value)}>{groups.length > 1 ? groups.map((g) => <optgroup key={g} label={g}>{seen.filter((o) => (o.r.group || '') === g).map((o) => <option key={o.r.key} value={o.r.key}>{o.r.name}</option>)}</optgroup>) : seen.map((o) => <option key={o.r.key} value={o.r.key}>{o.r.name}</option>)}</select><button aria-label="The next one" onClick={() => go(seen[(n + 1) % seen.length].r.key)}>›</button>
      {adds(kind) && <label><input type="checkbox" checked={whole} data-testid="web-all" onChange={(e) => setWhole(e.target.checked)} />Everything {kind === 'gear' ? 'gear' : 'clothes'} can have</label>}{q.tried && <button className="low" data-testid="web-back" onClick={() => { const { [r.key]: _, ...rest } = tries; keep(rest); }}>AS IT WAS</button>}</div>
    <div className="sb-both"><div>
      <Web key={kind} {...{ r, m, tries, put, whole, setAt }} at={a.k} vs={others} onTouch={() => see(r)} />
      <ul className="sb-legend"><li className="is-this">{r.name}</li>{others.map((o, j) => <li key={o.r.key} style={{ '--c': HUES[j] }}>{o.r.name}<button className="low" aria-label={`Take ${o.r.name} out`} onClick={() => tick(o.r.key)}>×</button></li>)}{q.tried && <li className="is-was">as it is in the game</li>}<li className="is-middle">the middle of all {l[0].of}{kind === 'wear' && ' worn there'}</li>{adds(kind) && <li className="is-none">nothing at all</li>}</ul></div>
      <div className="sb-comes"><h2>What it comes to</h2><table><tbody>{playOf(kind).map((c) => { const text = print(c, q), was = old && print(c, old), k = scoreIn(c, q, ranges[c.k]), v = read(c, q), w = old && read(c, old), d = was != null && was !== text && typeof v === 'number' && typeof w === 'number' ? (v - w) * c.good : 0; return text && <tr key={c.k} title={c.what}><th scope="row">{c.name}{k != null && <i style={{ '--k': Math.max(0.02, k) }} />}</th><td><span className={d > 0 ? 'is-better' : d < 0 ? 'is-worse' : ''}>{text}</span>{was != null && was !== text && <small>was {was || 'nothing'}</small>}</td></tr>; })}</tbody></table></div></div>
    <div className="sb-spoke" data-testid="spoke"><b>{a.name}</b><Num {...{ r, put }} q={a} /><span>{a.label !== a.name && `${a.label}. `}Best is {a.show(a.best[0])} ({said(a.best[1], a)}), last is {a.show(a.last[0])} ({said(a.last[1], a)}).</span></div>
    <p className="sb-how">Drag a point, or click it and type. {adds(kind) ? 'Outside the inner ring it gives you something, inside it costs you.' : 'Further out is always better.'} Nothing in the game changes, your list goes into COPY MY NOTES.</p>
    {card(q)}
    <h2>{kind === 'wear' && num.group ? num.group : 'All of them'} <small>Click one to work on it. Tick one to keep its outline above.</small></h2>
    <ul className="sb-smalls">{few.map((o) => <Small key={o.r.key} q={o} {...{ m, tries, first }} on={o.r.key === key} vs={vs.includes(o.r.key)} pick={() => go(o.r.key, true)} tick={() => tick(o.r.key)} />)}</ul>
  </div>;
}
