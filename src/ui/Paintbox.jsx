import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EMBLEMS, GROUNDS, MAX_ITEMS, PAINTS, PAINT_NAMES, SIZE, STENCILS, artOf, drawLogo, inkImage, loadPaint, packInk, paintArt, savePaint, stamp, unpackInk } from '../game/decals.js';
import { RECRUITS } from '../game/faction.js';
import { castOf } from '../game/crewRide.js';
import { dressed } from '../game/rack.js';
import { isTouchDevice } from './TouchControls.jsx';
import { play } from './uiSound.js';
import './paintbox.css';

// ---------------------------------------------------------------------------
// Paint on a back, on a machine, and the logo you share. The sheet on the left
// is the picture; the rider beside it wears it while you paint.
// Mouse, finger or keys: a key player walks the rows, and ENTER on MOVE lets
// the arrows push the decal about.
// ---------------------------------------------------------------------------
const PX = 512, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), WHERE = [['back', 'BACK'], ['bike', 'BIKE'], ['logo', 'TEAM LOGO']], TOOLS = [['stencil', 'STENCILS'], ['brush', 'BRUSH']], LOGOS = [['big', 'BIG'], ['small', 'SMALL'], [null, 'NONE']], BRUSH = [3, 7, 14, 26];
const BACK_LINE = 'M170 20C120 40 60 44 34 84L64 250C76 330 92 400 104 500L408 500C420 400 436 330 448 250L478 84C452 44 392 40 342 20C300 48 212 48 170 20Z', BIKE_LINE = 'M18 250C60 120 200 70 330 96C420 112 486 170 498 250C470 340 380 420 250 430C130 436 40 360 18 250Z';
const touch = isTouchDevice();
const copy = (a) => JSON.parse(JSON.stringify(a));
let thumbs = null; // every stencil once, small
const thumb = (id) => { thumbs ||= new Map(); if (!thumbs.has(id)) { const c = document.createElement('canvas'); c.width = c.height = 72; stamp(c.getContext('2d'), 72, [id, 0.5, 0.5, 0.9, 0, 1, 0]); thumbs.set(id, c.toDataURL()); } return thumbs.get(id); };
const logoPic = (l) => { const c = document.createElement('canvas'); c.width = c.height = 96; drawLogo(c.getContext('2d'), l, 48, 48, 44); return c.toDataURL(); };

// api.current(k): u, d, l, r, ok, esc from the garage's keys; false when it is not for this page
export default function Paintbox({ shop, rpg, api, focus, onFocus, build }) {
  const crew = useMemo(() => (rpg.founded ? (rpg.crew || []).filter((m) => RECRUITS[m.id]) : []), [rpg]), team = !!rpg.founded;
  const [who, setWho] = useState(0), [where, setWhere] = useState('back'), [tool, setTool] = useState('stencil'), [pen, setPen] = useState('cap'), [colour, setColour] = useState(1), [wide, setWide] = useState(1), [rub, setRub] = useState(false), [at, setAt] = useState(-1), [moving, setMoving] = useState(false), [full, setFull] = useState(false), [, redraw] = useState(0);
  const paint = useRef(null); paint.current ||= loadPaint(); const past = useRef([]), sheet = useRef(null), ink = useRef(null), hand = useRef(null), due = useRef(0), box = useRef(null);
  const man = who ? crew[who - 1] : null, key = man ? man.id : 'me', logo = where === 'logo', P = paint.current, art = logo ? null : artOf(P, key)[where], item = art?.items[at] || null, own = logo && P.logo.emblem === 'own';
  const brushing = own || (!logo && tool === 'brush');

  // ---- what is on the sheet, and on the rider -------------------------------------
  const cells = () => (ink.current ||= unpackInk(logo ? P.logo.own : art.ink));
  const show = () => {
    due.current = 0; const c = sheet.current; if (!c) return; const g = c.getContext('2d'), L = paint.current.logo; g.clearRect(0, 0, PX, PX);
    if (logo) { g.save(); drawLogo(g, own && ink.current ? { ...L, own: ink.current } : L, PX / 2, PX / 2, PX * 0.46); g.restore(); }
    else {
      g.strokeStyle = 'rgba(234,223,200,.2)'; g.fillStyle = 'rgba(234,223,200,.045)'; g.lineWidth = 2; g.setLineDash([9, 8]); const line = new Path2D(where === 'back' ? BACK_LINE : BIKE_LINE); g.fill(line); g.stroke(line); g.setLineDash([]);
      const a = artOf(paint.current, key)[where], t = document.createElement('canvas'); t.width = t.height = PX; paintArt(t.getContext('2d'), PX, ink.current ? { ...a, ink: ink.current } : a, team ? L : null, { worn: false }); g.drawImage(t, 0, 0); t.width = 0;
      const it = a.items[at]; if (it && tool === 'stencil') { const w = it[3] * PX * 1.06; g.save(); g.translate(it[1] * PX, it[2] * PX); g.rotate((it[4] * Math.PI) / 180); g.strokeStyle = moving ? '#ffd27a' : '#f0a32a'; g.lineWidth = moving ? 4 : 2.5; g.setLineDash([14, 7]); g.strokeRect(-w / 2, -w / 2, w, w); g.restore(); }
    }
    const q = ink.current || logo ? copyLive() : paint.current; shop.current?.repaint(q, team || logo);
  };
  const copyLive = () => (logo ? { ...paint.current, logo: { ...paint.current.logo, own: ink.current || paint.current.logo.own }, who: { ...paint.current.who, [key]: { ...artOf(paint.current, key), back: { logo: 'big', items: [], ink: null } } } } : { ...paint.current, who: { ...paint.current.who, [key]: { ...artOf(paint.current, key), [where]: { ...artOf(paint.current, key)[where], ink: ink.current } } } });
  const soon = () => { if (!due.current) due.current = requestAnimationFrame(show); };
  useEffect(() => () => cancelAnimationFrame(due.current), []);
  useEffect(() => { show(); });

  // ---- changes: kept at once, and the last twenty can be taken back ------------------
  const last = useRef({ tag: null, t: 0 });
  const change = (fn, sound = 'move', tag = null) => { // tag: one long push of the same button is one step back
    if (sound) play(sound); const t = performance.now(), on = tag && last.current.tag === tag && t - last.current.t < 700; last.current = { tag, t }; if (!on) past.current.push(JSON.stringify(P)); if (past.current.length > 20) past.current.shift();
    const n = copy(P); if (logo) fn(n.logo); else { const pair = copy(artOf(n, key)); fn(pair[where]); n.who[key] = pair; }
    paint.current = n; setFull(!savePaint(n)); redraw((v) => v + 1);
  };
  const undo = () => { const t = past.current.pop(); if (!t) { play('back'); return; } play('pick'); paint.current = JSON.parse(t); ink.current = null; setAt(-1); setMoving(false); setFull(!savePaint(paint.current)); redraw((v) => v + 1); };
  const clear = () => { setAt(-1); setMoving(false); ink.current = null; change((a) => { if (logo) a.own = null; else { a.items = []; a.ink = null; } }, 'back'); };
  const add = (id) => { if (art.items.length >= MAX_ITEMS) { play('back'); return; } setPen(id); const n = art.items.length; setAt(n); change((a) => a.items.push([id, 0.5, clamp(0.5 + (n % 3) * 0.06, 0, 1), 0.42, 0, colour, 0]), 'pick'); };
  const edit = (fn, sound, tag) => { if (!item) { play('back'); return; } change((a) => fn(a.items[at]), sound, tag && tag + at); };
  const size = (d) => edit((it) => { it[3] = clamp(+(it[3] * (d > 0 ? 1.12 : 1 / 1.12)).toFixed(3), 0.08, 1.4); }, 'move', 'size'), turn = (d) => edit((it) => { it[4] = (((it[4] + d * 7.5) % 360) + 360) % 360; }, 'move', 'turn'), flip = () => edit((it) => { it[6] = it[6] ? 0 : 1; }), away = () => { if (!item) { play('back'); return; } const i = at; setAt(-1); setMoving(false); change((a) => a.items.splice(i, 1), 'back'); };
  const dye = (c) => { setColour(c); setRub(false); if (!logo && tool === 'stencil' && item) edit((it) => { it[5] = c; }); else play('move'); };
  const go = (fn) => { ink.current = null; setAt(-1); setMoving(false); play('move'); fn(); };

  // ---- hand on the sheet -------------------------------------------------------------
  const spot = (e) => { const r = sheet.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const cell = ([x, y]) => (own ? [((x - 0.5) * (PX / (PX * 0.46 * 2.2)) * (220 / (P.logo.ground === 'none' ? 200 : 160)) + 0.5) * SIZE, ((y - 0.5) * (PX / (PX * 0.46 * 2.2)) * (220 / (P.logo.ground === 'none' ? 200 : 160)) + 0.5) * SIZE] : [x * SIZE, y * SIZE]);
  const stroke = (a, b) => { // round, from one place to the next
    const A = cells(), r = BRUSH[wide] / 2, c = rub ? 0 : colour, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, r * 0.4)));
    for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n; for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(SIZE - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(SIZE - 1, x + r); i++) if ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= r * r + 0.3) A[j * SIZE + i] = c; }
  };
  const down = (e) => {
    e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); const p = spot(e), H = (hand.current ||= { on: new Map() }); H.on.set(e.pointerId, p); setMoving(false);
    if (H.on.size === 2 && item && !brushing) { const [a, b] = [...H.on.values()]; H.two = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), s: item[3], t: item[4] }; return; }
    if (H.on.size > 1) return;
    if (brushing) { cells(); H.last = cell(p); stroke(H.last, H.last); soon(); return; }
    if (logo) return; let hit = -1; art.items.forEach((it, i) => { if (Math.hypot(p[0] - it[1], p[1] - it[2]) < it[3] * 0.55) hit = i; }); // the one on top
    if (item && Math.hypot(p[0] - item[1], p[1] - item[2]) < item[3] * 0.55) hit = at; setAt(hit); if (hit >= 0) { const it = art.items[hit]; H.drag = { i: hit, x: it[1] - p[0], y: it[2] - p[1], was: JSON.stringify(P), moved: false }; }
  };
  const move = (e) => {
    const H = hand.current; if (!H?.on.has(e.pointerId)) return; const p = spot(e); H.on.set(e.pointerId, p);
    if (H.two && item) { const [a, b] = [...H.on.values()], it = artOf(paint.current, key)[where].items[at]; if (!a || !b || !it) return; H.drag ||= { i: at, was: JSON.stringify(P) }; H.drag.moved = true; it[3] = clamp(+((H.two.s * Math.hypot(a[0] - b[0], a[1] - b[1])) / Math.max(0.02, H.two.d)).toFixed(3), 0.08, 1.4); it[4] = Math.round((((H.two.t + ((Math.atan2(b[1] - a[1], b[0] - a[0]) - H.two.a) * 180) / Math.PI) % 360) + 360) % 360); soon(); return; }
    if (H.last) { for (const q of e.nativeEvent.getCoalescedEvents?.() || [e]) { const n = cell(spot(q)); stroke(H.last, n); H.last = n; } soon(); return; }
    if (H.drag) { const it = artOf(paint.current, key)[where].items[H.drag.i]; if (!it) return; H.drag.moved = true; it[1] = +clamp(p[0] + H.drag.x, 0, 1).toFixed(3); it[2] = +clamp(p[1] + H.drag.y, 0, 1).toFixed(3); soon(); }
  };
  const up = (e) => {
    const H = hand.current; if (!H?.on.delete(e.pointerId)) return; if (H.last) { H.last = null; const t = packInk(cells()); ink.current = null; change((a) => { if (logo) a.own = t; else a.ink = t; }, null); }
    if (H.two && H.on.size < 2) H.two = null; if (H.drag && !H.on.size) { if (H.drag.moved) { past.current.push(H.drag.was); if (past.current.length > 20) past.current.shift(); setFull(!savePaint(paint.current)); redraw((v) => v + 1); } H.drag = null; }
  };
  const wheel = (e) => { if (item && !brushing) size(e.deltaY < 0 ? 1 : -1); };

  // ---- the rows: the same for a mouse and for four arrows ------------------------------
  const cyc = (list, v, d) => list[(list.indexOf(v) + d + list.length) % list.length], inks = PAINTS.map((_, i) => i).slice(1), picks = STENCILS.map((s) => s.id);
  const rows = [
    ...(crew.length && !logo ? [{ id: 'who', name: 'RIDER', step: (d) => go(() => setWho((who + d + crew.length + 1) % (crew.length + 1))) }] : []),
    { id: 'where', name: 'PLACE', step: (d) => go(() => setWhere(cyc(WHERE.map((w) => w[0]), where, d))) },
    ...(logo ? [{ id: 'emblem', name: 'EMBLEM', step: (d) => change((l) => { l.emblem = cyc([...EMBLEMS.map((q) => q.id), 'own'], l.emblem, d); }) }, { id: 'ground', name: 'BACKGROUND', step: (d) => change((l) => { l.ground = cyc(GROUNDS.map((q) => q[0]), l.ground, d); }) }, ...(own ? [] : [{ id: 'ink', name: 'PAINT', step: (d) => change((l) => { l.ink = cyc(inks, l.ink, d); }) }]), { id: 'base', name: 'BACKGROUND COLOUR', step: (d) => change((l) => { l.base = cyc(inks, l.base, d); }) }]
      : [{ id: 'tool', name: 'TOOL', step: (d) => go(() => setTool(cyc(TOOLS.map((t) => t[0]), tool, d))) }]),
    ...(logo || brushing ? [] : [{ id: 'pick', name: 'STENCIL', step: (d) => { play('move'); setPen(cyc(picks, pen, d)); }, ok: () => add(pen) }]),
    ...(brushing ? [{ id: 'wide', name: 'BRUSH', step: (d) => { play('move'); setWide((wide + d + BRUSH.length) % BRUSH.length); } }] : []),
    ...(logo && !own ? [] : [{ id: 'colour', name: 'PAINT', step: (d) => dye(cyc(inks, colour, d)) }]),
    ...(!logo && !brushing ? [{ id: 'move', name: 'MOVE', step: () => (item ? play('move') : play('back')), ok: () => { if (!item) { if (art.items.length) { setAt(art.items.length - 1); setMoving(true); play('pick'); } else play('back'); } else { play('pick'); setMoving(!moving); } } }, { id: 'size', name: 'SIZE', step: size }, { id: 'turn', name: 'TURN', step: turn }] : []),
    { id: 'do', name: '', acts: [...(!logo && !brushing ? [['FLIP', flip, !item], ['REMOVE', away, !item]] : []), ['UNDO', undo, !past.current.length], ...(logo && !own ? [] : [['REMOVE ALL', clear, logo ? !P.logo.own : !art.items.length && !art.ink]])] },
    ...(!logo && team ? [{ id: 'logo', name: 'TEAM LOGO', step: (d) => change((a) => { a.logo = cyc(LOGOS.map((q) => q[0]), a.logo, d); }) }] : []),
  ];
  const f = Math.min(rows.length - 1, focus), row = rows[f], [act, setAct] = useState(0), nact = Math.min(act, (row?.acts?.length || 1) - 1);
  api.current = (k) => {
    if (moving && item) { if (k === 'ok' || k === 'esc') { play('pick'); setMoving(false); return true; } edit((it) => { it[1] = +clamp(it[1] + (k === 'l' ? -0.02 : k === 'r' ? 0.02 : 0), 0, 1).toFixed(3); it[2] = +clamp(it[2] + (k === 'u' ? -0.02 : k === 'd' ? 0.02 : 0), 0, 1).toFixed(3); }, null, 'move'); return true; }
    if (k === 'esc') return false; if (k === 'u' || k === 'd') { const n = rows.length + 1; play('move'); onFocus(((f + 1 + (k === 'd' ? 1 : -1) + n) % n) - 1); return true; }
    if (f < 0) return false; if (row.acts) { if (k === 'ok') row.acts[nact][2] ? play('back') : row.acts[nact][1](); else { play('move'); setAct((nact + (k === 'l' ? -1 : 1) + row.acts.length) % row.acts.length); } return true; }
    if (k === 'ok') (row.ok || (() => row.step(1)))(); else row.step(k === 'l' ? -1 : 1); return true;
  };
  useEffect(() => { shop.current?.face(where === 'bike' ? -1.2 : 2.85); shop.current?.near(where === 'bike' ? 0.4 : 1); }, [where, who]);
  useEffect(() => { if (!man) { build(null); return; } const cast = castOf({ side: 'crew', ...RECRUITS[man.id], id: man.id, look: dressed(RECRUITS[man.id].look, man.dress), kit: { bike: RECRUITS[man.id].bike, lent: false, gun: 'pistol', gunLvl: 1, mount: null, plate: man.plate || 0 } }); build({ who: man.id, look: cast.look, colors: cast.colors, style: cast.bike.style, armour: cast.tier }); show(); }, [who]);
  useEffect(() => { box.current?.querySelector('.pb-row.on')?.scrollIntoView({ block: 'nearest' }); }, [focus]); useEffect(() => { box.current?.querySelector('.pb-pens .on')?.scrollIntoView({ block: 'nearest' }); }, [pen, where, tool]);

  const press = (fn, i) => (e) => { if (e.detail) e.currentTarget.blur(); if (i !== undefined) onFocus(i); fn(); }, hold = useRef(0), latest = useRef({}); latest.current = { size, turn };
  const still = () => clearInterval(hold.current); useEffect(() => still, []);
  const held = (kind, d, i) => ({ onClick: (e) => { if (!e.detail) { onFocus(i); latest.current[kind](d); } }, onPointerDown: (e) => { e.preventDefault(); onFocus(i); latest.current[kind](d); still(); let n = 0; hold.current = setInterval(() => { if (n++ > 3) latest.current[kind](d); }, 90); }, onPointerUp: still, onPointerLeave: still, onPointerCancel: still }); // press and hold
  const paints = (v, set, i) => <div className="pb-inks">{inks.map((c) => <button key={c} title={PAINT_NAMES[c]} aria-label={PAINT_NAMES[c]} data-testid={`ink-${c}`} className={v === c ? 'on' : ''} style={{ '--c': PAINTS[c] }} onClick={press(() => set(c), i)} />)}</div>;
  const seg = (list, v, set, i, id) => <div className="pb-seg">{list.map(([k, label]) => <button key={label} data-testid={`${id}-${k}`} className={v === k ? 'on' : ''} onClick={press(() => { if (v !== k) set(k); }, i)}>{label}</button>)}</div>;
  const pics = useMemo(() => (logo ? [...EMBLEMS.map((q) => q.id), 'own'].map((id) => [id, id === 'own' && !P.logo.own ? null : logoPic({ ...P.logo, emblem: id })]) : []), [logo, JSON.stringify([P.logo.ground, P.logo.ink, P.logo.base, P.logo.own])]);
  const body = (r, i) => {
    if (r.id === 'who') return <div className="pb-step"><button aria-label="the one before" onClick={press(() => r.step(-1), i)}>‹</button><span data-testid="pb-who">{man ? RECRUITS[man.id].name : 'ME'}</span><button aria-label="the next one" data-testid="pb-who-next" onClick={press(() => r.step(1), i)}>›</button></div>;
    if (r.id === 'where') return seg(WHERE, where, (k) => go(() => setWhere(k)), i, 'where'); if (r.id === 'tool') return seg(TOOLS, tool, (k) => go(() => setTool(k)), i, 'tool');
    if (r.id === 'logo') return seg(LOGOS, art.logo, (k) => change((a) => { a.logo = k; }), i, 'logo'); if (r.id === 'ground') return seg(GROUNDS.map(([k, n]) => [k, k === 'none' ? 'NONE' : n]), P.logo.ground, (k) => change((l) => { l.ground = k; }), i, 'ground');
    if (r.id === 'pick') return <div className="pb-pens">{STENCILS.map((s) => <button key={s.id} title={s.name} aria-label={s.name} data-testid={`pen-${s.id}`} className={pen === s.id ? 'on' : ''} onClick={press(() => add(s.id), i)}><img src={thumb(s.id)} alt="" draggable={false} /></button>)}</div>;
    if (r.id === 'emblem') return <div className="pb-pens pb-marks">{pics.map(([id, src]) => <button key={id} aria-label={EMBLEMS.find((q) => q.id === id)?.name || 'YOUR OWN'} data-testid={`emblem-${id}`} className={P.logo.emblem === id ? 'on' : ''} onClick={press(() => { ink.current = null; change((l) => { l.emblem = id; }); }, i)}>{src ? <img src={src} alt="" draggable={false} /> : null}{id === 'own' && <em>{src ? 'YOURS' : 'DRAW YOUR OWN'}</em>}</button>)}</div>;
    if (r.id === 'ink' || r.id === 'base') return paints(P.logo[r.id], (c) => change((l) => { l[r.id] = c; }), i); if (r.id === 'colour') return paints(rub ? 0 : !logo && item && tool === 'stencil' ? item[5] : colour, dye, i);
    if (r.id === 'wide') return <div className="pb-seg pb-wide">{BRUSH.map((b, n) => <button key={b} aria-label={`Brush ${n + 1}`} data-testid={`brush-${n}`} className={wide === n ? 'on' : ''} onClick={press(() => { play('move'); setWide(n); }, i)}><i style={{ '--s': b / 26 }} /></button>)}<button data-testid="rubber" className={rub ? 'on' : ''} onClick={press(() => { play('move'); setRub(!rub); }, i)}>ERASER</button></div>;
    if (r.id === 'move') return <div className="pb-note" onClick={press(r.ok, i)}>{moving ? 'ARROW KEYS MOVE IT, ENTER PUTS IT DOWN' : item ? touch ? 'DRAG IT ON THE SHEET' : 'DRAG IT, OR USE ENTER AND THE ARROW KEYS' : art.items.length ? 'TAP A DECAL TO MOVE IT' : 'NO DECALS YET'}</div>;
    if (r.id === 'size' || r.id === 'turn') { const val = !item ? '' : r.id === 'size' ? `${Math.round(item[3] * 100)}` : `${Math.round(item[4])}°`, h = (d) => held(r.id, d, i); return <div className={`pb-step ${item ? '' : 'off'}`}><button aria-label={r.id === 'size' ? 'Smaller' : 'Turn left'} data-testid={`${r.id}-less`} {...h(-1)}>‹</button><span>{val}</span><button aria-label={r.id === 'size' ? 'Bigger' : 'Turn right'} data-testid={`${r.id}-more`} {...h(1)}>›</button></div>; }
    return <div className="pb-seg pb-do">{r.acts.map(([label, fn, off], n) => <button key={label} data-testid={`do-${label.toLowerCase().replace(' ', '-')}`} className={`${off ? 'no' : ''} ${i === f && n === nact ? 'at' : ''}`} onClick={press(() => { if (off) play('back'); else fn(); }, i)}>{label}</button>)}</div>;
  };
  const say = full ? 'This device has no space left to store it. You keep it until you close the game.' : logo ? team ? 'You and your crew all wear this logo.' : 'Choose it now. You will wear it when you have a faction of your own.' : brushing ? `${rub ? 'The eraser is on.' : 'Draw on the sheet with the mouse or a finger.'}` : art.items.length >= MAX_ITEMS ? 'There is no room for another decal. Remove one first.' : 'Choose a stencil, and then put it where you want it.';
  const under = (r) => r.id === 'do' || r.id === 'logo', line = (r, i) => <div key={r.id} className={`pb-row pb-${r.id} ${i === f ? 'on' : ''}`}>{r.name && <b>{r.name}</b>}{body(r, i)}</div>;
  return (
    <div className={`pb ${brushing ? 'brushing' : ''}`} ref={box} data-testid="paintbox">
      <div className="pb-left"><canvas ref={sheet} width={PX} height={PX} data-testid="pb-sheet" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} style={{ cursor: brushing ? 'crosshair' : 'grab' }} /><p>{say}</p>{rows.map((r, i) => under(r) && line(r, i))}</div>
      <div className="pb-rows">{rows.map((r, i) => !under(r) && line(r, i))}</div>
    </div>
  );
}
