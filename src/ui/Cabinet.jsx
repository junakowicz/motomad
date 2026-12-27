import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TRACKS } from '../game/tracks.js';
import { IDLE_S, WARN_S, HELD_S } from '../game/cabinet.js';
import { plateFull } from './menuScene.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import './menu.css';
import './setup.css';

// Nobody playing: the stages go by until somebody presses something.
export function StartScreen({ onStart }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * TRACKS.length)), kit = useMemo(grunge, []), go = useRef(onStart); go.current = onStart;
  useEffect(() => {
    const born = performance.now(), t = setInterval(() => setI((n) => (n + 1) % TRACKS.length), 7000);
    const f = (e) => { if (e.repeat || e.key === 'F2' || e.metaKey || e.ctrlKey || e.altKey || performance.now() - born < 500) return; e.preventDefault(); play('launch'); go.current(); };
    window.addEventListener('keydown', f); window.addEventListener('click', f);
    return () => { clearInterval(t); window.removeEventListener('keydown', f); window.removeEventListener('click', f); };
  }, []);
  return (
    <div className="mm ready cab" style={kit.vars} data-testid="start-screen">
      <img className="cab-back" key={i} src={plateFull(TRACKS[i].id)} alt="" draggable={false} /><div className="mm-shade" /><div className="mm-grain" />
      <div className="cab-mid">
        <div className="cab-logo" aria-label="MOTOMAD"><img src={kit.logo.back} alt="" draggable={false} /><img src={kit.logo.face} alt="" draggable={false} /></div>
        <p>PRESS ANY BUTTON</p>
      </div>
      <span className="cab-place">{TRACKS[i].name}</span>
    </div>
  );
}

// Counts the seconds since anyone touched anything. Any input answers the warning.
export function IdleWatch({ onIdle, limit: most = IDLE_S }) {
  const [left, setLeft] = useState(null), warn = useRef(false), done = useRef(onIdle); done.current = onIdle; warn.current = left != null;
  useEffect(() => {
    let last = performance.now(), mx = null, my = null, fired = false; const keys = new Set(), touches = new Set();
    const wake = () => { last = performance.now(); if (warn.current) { warn.current = false; setLeft(null); } };
    const down = (e) => { if (e.repeat) return; keys.add(e.code); if (warn.current) { e.preventDefault(); e.stopImmediatePropagation(); } wake(); }; // the answering press does nothing else
    const up = (e) => { keys.delete(e.code); wake(); };
    const pdown = (e) => { touches.add(e.pointerId); wake(); }, pup = (e) => { touches.delete(e.pointerId); wake(); };
    const move = (e) => { if (e.clientX === mx && e.clientY === my) return; const first = mx === null; mx = e.clientX; my = e.clientY; if (!first) wake(); }; // browsers also send moves when the page shifts under a still mouse
    const blur = () => { keys.clear(); touches.clear(); };
    const on = [['keydown', down], ['keyup', up], ['pointerdown', pdown], ['pointerup', pup], ['pointercancel', pup], ['pointermove', move], ['wheel', wake], ['blur', blur]];
    on.forEach(([n, f]) => window.addEventListener(n, f, true));
    const t = setInterval(() => {
      const limit = (import.meta.env.DEV && window.__idleS) || most, rest = (keys.size || touches.size ? Math.max(limit, HELD_S) : limit) + WARN_S - (performance.now() - last) / 1000;
      if (rest <= 0) { if (!fired) { fired = true; done.current(); } } else setLeft(rest <= WARN_S ? Math.ceil(rest) : null);
    }, 250);
    return () => { clearInterval(t); on.forEach(([n, f]) => window.removeEventListener(n, f, true)); };
  }, [most]);
  if (left == null) return null;
  return <div className="mm cab-idle" role="alert" data-testid="idle-warning"><p>STILL THERE? <b>{left}</b></p></div>;
}
