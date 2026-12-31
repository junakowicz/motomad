import React, { useEffect, useMemo, useRef, useState } from 'react';
import { loadCareer, ownedBikes } from '../game/career.js';
import { loadArsenal } from '../game/weapons.js';
import { BODY, plainly } from '../game/physique.js';
import { SWATCHES, loadStyle, saveStyle } from '../game/style.js';
import { NAME_MAX, cleanName, loadProfile, saveProfile } from '../game/profile.js';
import { Workshop, FACING, FORM, SLOTS } from './Garage.jsx';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import './menu.css';
import './garage.css';
import './setup.css';

// First run: name, body, machine. Every step works with a stick and one button
// (the cabinet), a keyboard, a mouse or a thumb.
const STEPS = ['NAME', 'BODY', 'BIKE'], TITLES = ['YOUR NAME', 'YOUR RIDER', 'YOUR BIKE'];
const LINES = ['It appears in the results of every race.', 'This is how you look on the road. You can change it later in the garage.', 'This is your first bike. Better ones are sold in the towns of the wasteland.'];
const CELLS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.', ' ', 'DEL'], COLS = 10, RANDOM = CELLS.length, NEXT = RANDOM + 1;
const HANDLES = ['RUST', 'MAGPIE', 'DIESEL', 'SISTER ASH', 'NAILS', 'HALFTANK', 'CROW', 'SPARKPLUG', 'GRAVEL', 'LAST CALL', 'TWO STROKE', 'MOTH EATER', 'OLD NEWS', 'KEROSENE', 'BAD WEATHER', 'JACKAL'];
const hexed = (n) => '#' + n.toString(16).padStart(6, '0');
const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

// first: there is no rider yet. onCancel: but there is another game to go back to (games.js)
export default function RiderSetup({ bikeId, onBike, onDone, first, onCancel = null }) {
  const mount = useRef(null), shop = useRef(null), drag = useRef(null);
  const [step, setStep] = useState(0), [name, setName] = useState(() => loadProfile().name), [cell, setCell] = useState(() => (loadProfile().name ? NEXT : 0));
  const [sel, setSel] = useState(0), [style, setStyle] = useState(loadStyle), [failed, setFailed] = useState(false);
  const [save] = useState(() => ({ career: loadCareer(), arsenal: loadArsenal() }));
  const kit = useMemo(grunge, []), touch = useMemo(isTouchDevice, []), named = name.trim().length > 0;

  useEffect(() => {
    let w = null; try { w = shop.current = new Workshop(mount.current); } catch (e) { console.warn('workshop unavailable', e); setFailed(true); }
    return () => { w?.dispose(); shop.current = null; };
  }, []);
  useEffect(() => { shop.current?.setBike(bikeId, save.career, save.arsenal, style); }, [bikeId, save, style]);

  const own = useMemo(() => ownedBikes(save.career), [save]);
  const rows = useMemo(() => (step === 1
    ? FORM.map(([id, label]) => ({ id, label, opts: BODY[id], def: plainly(id, style) }))
    : [...(own.length > 1 ? [{ id: 'bike', label: 'BIKE', opts: own.map((b) => [b.id, b.name]) }] : []), ...SLOTS.map(([id, label]) => ({ id, label, def: null, opts: [[null, 'AS IT CAME'], ...SWATCHES[id].map((h) => [h])] }))]), [step, own, style.sex]);
  const skinned = step === 1 && rows[sel]?.id === 'skin'; useEffect(() => { shop.current?.near(skinned ? 2 : 0); shop.current?.face(skinned ? FACING : null); }, [skinned]); // a tone is picked looking them in the face
  const valueOf = (r) => (r.id === 'bike' ? bikeId : style[r.id] ?? r.def);
  const set = (r, v) => { play('move'); if (r.id === 'bike') onBike(v); else { const st = { ...style, [r.id]: v }; saveStyle(st); setStyle(st); } };

  const to = (n) => {
    if (n > step && !named) { play('back'); setStep(0); setCell(0); return; }
    if (n < 0) { if (onCancel) { play('back'); onCancel(); } else if (!first) { play('back'); onDone(); } return; }
    if (n >= STEPS.length) { play('launch'); saveProfile({ name: name.trim(), bike: bikeId }); onDone(); return; }
    play(n > step ? 'pick' : 'back'); setStep(n); setSel(0);
  };
  const type = (ch) => { play(ch !== 'DEL' && name.length >= NAME_MAX ? 'back' : 'move'); setName((n) => (ch === 'DEL' ? n.slice(0, -1) : cleanName(n + ch))); };
  const hit = (i) => {
    setCell(i);
    if (i === NEXT) to(1); else if (i === RANDOM) { play('pick'); const o = HANDLES.filter((h) => h !== name); setName(o[Math.floor(Math.random() * o.length)]); } else type(CELLS[i]);
  };
  const roam = (k) => {
    play('move');
    setCell((c) => {
      if (c >= RANDOM) return k === 'l' ? RANDOM : k === 'r' ? NEXT : k === 'u' ? RANDOM - COLS + (c === NEXT ? 7 : 2) : c === NEXT ? 7 : 2;
      const x = c % COLS, y = Math.floor(c / COLS);
      if (k === 'l' || k === 'r') return y * COLS + (x + (k === 'r' ? 1 : COLS - 1)) % COLS;
      const ny = y + (k === 'd' ? 1 : -1); return ny < 0 || ny * COLS >= RANDOM ? (x < COLS / 2 ? RANDOM : NEXT) : ny * COLS + x;
    });
  };

  const keys = useRef(null);
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey && e.key.length > 1) return;
    const arrow = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.key], ok = e.key === 'Enter' || (step > 0 && e.key === ' ');
    if (ok && document.activeElement?.matches?.('.mm button:focus-visible')) return; // Tab users press what they focused
    if (arrow || ok || e.key === 'Escape' || e.key === 'Backspace' || (step === 0 && e.key.length === 1)) e.preventDefault(); else if (e.key.length > 1) return;
    if (e.key === 'Escape') { if (!e.repeat) to(step - 1); return; }
    if (step === 0) {
      if (arrow) roam(arrow); else if (ok) { if (!e.repeat) hit(cell); }
      else if (e.key === 'Backspace') type('DEL');
      else if (cleanName(`A${e.key}`).length > 1) { type(e.key); setCell(NEXT); } // someone typing wants Enter to mean done
      return;
    }
    const k = arrow || { w: 'u', s: 'd', a: 'l', d: 'r' }[e.key.toLowerCase()];
    if (ok) { if (!e.repeat) to(step + 1); } else if (e.key === 'Backspace') { if (!e.repeat) to(step - 1); }
    else if (k === 'u' || k === 'd') { play('move'); setSel((s) => (s + (k === 'd' ? 1 : rows.length - 1)) % rows.length); }
    else if (k) { const r = rows[sel], all = r.opts.map((o) => o[0]), i = Math.max(0, all.indexOf(valueOf(r))); set(r, all[(i + (k === 'r' ? 1 : all.length - 1)) % all.length]); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); };

  return (
    <div className="mm gx su ready" style={kit.vars} data-testid="rider-setup">
      <div className={`mm-scene ${failed ? 'none' : ''}`} ref={mount} onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current != null) { shop.current?.drag(e.clientX - drag.current); drag.current = e.clientX; } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      <div className="mm-shade" /><div className="mm-grain" />
      <header className="gx-top">
        <div className="su-steps">{STEPS.map((s, i) => <button key={s} className={`${i === step ? 'on' : ''} ${i < step ? 'done' : ''}`} onClick={press(() => { if (i !== step) to(i); })}>{i + 1} {s}</button>)}</div>
        <h2 className="mm-title" key={step}>{TITLES[step]}</h2>
      </header>

      <div className="gx-board su-board" key={step}>
        <p className="mm-sub">{LINES[step]}</p>
        {step === 0 ? (
          <>
            <div className="su-name" aria-live="polite" data-testid="setup-name"><span>{name || <em>NO NAME YET</em>}</span>{name.length < NAME_MAX && named && <i />}</div>
            <div className="mm-sheet su-keys">
              {CELLS.map((c, i) => <button key={c} className={`${cell === i ? 'on' : ''} ${c.length > 1 || c === ' ' ? 'word' : ''}`} aria-label={c === ' ' ? 'space' : c === 'DEL' ? 'delete' : c} data-testid={`key-${c}`} onClick={press(() => hit(i))}>{c === ' ' ? 'SPC' : c}</button>)}
            </div>
          </>
        ) : (
          <div className={`mm-sheet gx-paint ${step === 1 ? 'su-body' : ''}`}>
            {rows.map((r, i) => (
              <div key={r.id} className={i === sel ? 'on' : ''}>
                <b>{r.label}</b>
                <div>{r.opts.map(([v, label]) => <button key={label || v} data-testid={label && `${r.id}-${v}`} aria-label={label ? undefined : `${r.label} ${hexed(v)}`} aria-pressed={valueOf(r) === v} className={`${label ? 'stock' : ''} ${valueOf(r) === v ? 'on' : ''}`} style={label ? undefined : { '--c': hexed(v) }} onClick={press(() => { setSel(i); set(r, v); })}>{label}</button>)}</div>
              </div>
            ))}
          </div>
        )}
        <div className="gx-acts">
          {step === 0 ? <button className={`gx-act ${cell === RANDOM ? 'hot' : ''}`} onClick={press(() => hit(RANDOM))} data-testid="setup-random">RANDOM NAME</button>
            : <button className="gx-act" onClick={press(() => to(step - 1))} data-testid="setup-back">BACK</button>}
          <button className={`gx-act ${(step || touch || cell === NEXT) && named ? 'hot' : ''} ${named ? '' : 'no'}`} onClick={press(() => to(step + 1))} data-testid="setup-next">{step < 2 ? 'NEXT' : first ? 'START THE GAME' : 'DONE'}</button>
          {step === 0 && (!first || onCancel) && <button className="gx-act" onClick={press(() => to(-1))} data-testid="setup-cancel">{onCancel ? 'BACK TO THE OLD GAME' : 'CANCEL'}</button>}
        </div>
      </div>
      {!touch && <footer className="mm-keys gx-keys">{step === 0 ? <><Key k="A–Z">Type</Key><Key k="↑↓←→">Pick a letter</Key><Key k="ENTER">Press</Key></> : <><Key k="↑↓">Select</Key><Key k="←→">Change</Key><Key k="ENTER">{step === 2 ? 'Done' : 'Next'}</Key></>}{(step > 0 || !first || onCancel) && <Key k="ESC">Back</Key>}</footer>}
    </div>
  );
}
