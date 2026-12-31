import React, { useEffect, useRef, useState } from 'react';
import { comeBack, newer } from './renew.js';
import './preview.css';

// the turntable and all the little models come when the first of them is wanted: nobody waits for them before a race
let lib = null; const fetchLib = () => (lib ??= import('./showcase.js').catch((e) => { lib = null; throw e; }));

// A thing in the round, turning. Drag it, or push it from outside: turn.current(-1 | 1).
//   thing     what it is, see onshow.js: 'part:belt', 'good:cans', 'bike:rat', 'gun:pistol:2', 'wear:lid:bucket' ...
//   you       { style, bikeId, gear }: whose back or bike it goes on. Left out: what the save says
//   children  what stands there while there is nothing to see: its little drawing
//   still     one picture that does not turn, for lists
//   onNone    there is nothing to be seen, ever: no model, or no WebGL
export default function Preview({ thing, you, still = false, turn, name = '', onNone, onTap, className = '', children }) {
  const canvas = useRef(null), box = useRef(null), show = useRef(null), hand = useRef(null), [state, setState] = useState('wait'), [note, setNote] = useState(''), [old, setOld] = useState(false); // old: this page is from before an update, and the turntable of its day is gone
  const want = useRef(null); want.current = [thing, you];
  useEffect(() => {
    let gone = false; const el = box.current, wheel = (e) => { e.preventDefault(); show.current?.zoom(Math.exp(-e.deltaY * 0.0012)); }; if (turn) turn.current = (d) => show.current?.push(d); if (!still) el.addEventListener('wheel', wheel, { passive: false });
    fetchLib().then(({ Showcase }) => { if (gone) return; show.current = new Showcase(canvas.current, { still, on: (k, m) => { setState(k); setNote(m?.note || ''); } }); show.current.show(...want.current); }).catch(async () => { if (gone) return; setState('none'); if (!still && await newer() && !gone) setOld(true); });
    return () => { gone = true; el.removeEventListener('wheel', wheel); if (turn) turn.current = null; show.current?.close(); show.current = null; };
  }, []);
  useEffect(() => { show.current?.show(thing, you); }, [thing, you]);
  useEffect(() => { onNone?.(state === 'none'); }, [state === 'none']);
  const drag = still ? {} : {
    onPointerDown: (e) => { if (e.button || !show.current) return; e.currentTarget.setPointerCapture(e.pointerId); hand.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, far: 0 }; show.current.hold = true; },
    onPointerMove: (e) => { const h = hand.current; if (!h || !show.current) return; const k = 3.4 / box.current.clientWidth, dx = e.clientX - h.x, dy = e.clientY - h.y, dt = Math.max(1, e.timeStamp - h.t); h.far += Math.hypot(dx, dy); show.current.turn(-dx * k, dy * k); h.v = h.v * 0.5 + ((-dx * k * 1000) / dt) * 0.5; Object.assign(h, { x: e.clientX, y: e.clientY, t: e.timeStamp }); },
    onPointerUp: (e) => { const h = hand.current; hand.current = null; if (!h || !show.current) return; show.current.hold = false; if (h.far < 6) onTap?.(); else show.current.let(e.timeStamp - h.t < 60 ? h.v : 0); },
    onPointerCancel: () => { hand.current = null; if (show.current) show.current.hold = false; },
  };
  return (
    <div className={`pv ${state} ${still ? 'still' : ''} ${className}`} ref={box} data-testid="preview" data-state={state} data-thing={thing || undefined} role="img" aria-label={name} {...drag}>
      <i>{children}</i><canvas ref={canvas} />{name && <b>{name}{note && <small>{note}</small>}</b>}
      {old && <button className="pv-old" onPointerDown={(e) => e.stopPropagation()} onClick={() => comeBack('townvisit')} data-testid="preview-old">THERE IS A NEW VERSION OF THE GAME<small>Load it to see this. You will still be in this town afterwards.</small></button>}
    </div>
  );
}
