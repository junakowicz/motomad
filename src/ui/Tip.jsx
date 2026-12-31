import React, { useEffect, useRef, useState } from 'react';
import { pickTip, markTip } from '../game/tips.js';
import { loadRpg } from '../game/rpg.js';
import { isTouchDevice } from './TouchControls.jsx';
import { plateFull } from './menuScene.js';
import './tip.css';

const READ = 2500; // up this long, and it counts as read
export const TIP_HOLD = 7000; // a new one keeps the loading card up this long at most; any key sends it away
export const onward = (what) => (isTouchDevice() ? `TAP TO ${what}` : `PRESS ANY KEY TO ${what}`);

// one rule of the game per loading screen. at: road | wild | town | arena
export function useTip(at, c = {}) { return useState(() => { const t = pickTip(at, { rpg: loadRpg(), touch: isTouchDevice(), ...c }); return t && { ...t, since: performance.now() }; })[0]; }
// how much longer it should stay. Loading counts, so a slow machine never waits twice
export function tipLeft(tip) { const left = tip?.fresh ? TIP_HOLD - (performance.now() - tip.since) : 0; return left > 600 ? left : 0; }

export default function Tip({ tip }) {
  useEffect(() => { if (!tip) return; const t = setTimeout(() => markTip(tip.id), READ); return () => clearTimeout(t); }, [tip]);
  return tip && <div className="tip" data-testid="tip" data-tip={tip.id}><b>{tip.title}</b><p>{tip.text}</p></div>;
}

// A whole loading screen: a picture (the name of a plate), where you are going
// and one rule. Put it on top and keep it mounted: it leaves by itself once the
// place is ready and a new tip has had its time (hold false: at once). onOpen: the place is in view.
export function LoadTip({ at, ready, title, image, go = 'START', hold = true, onOpen }) {
  const tip = useTip(at), [up, setUp] = useState(2), open = useRef(onOpen), [bare, setBare] = useState(!image); open.current = onOpen; // 2 up, 1 fading, 0 gone
  useEffect(() => {
    if (!ready || up !== 2) return;
    const leave = () => { setUp(1); open.current?.(); }, left = hold ? tipLeft(tip) : 0; if (!left) { leave(); return; }
    const wake = performance.now() + 350, timer = setTimeout(leave, left);
    const key = (e) => { e.preventDefault?.(); e.stopImmediatePropagation(); if (!e.repeat && performance.now() > wake) leave(); }; // that key was for this page, not for the place behind it
    window.addEventListener('keydown', key, true); window.addEventListener('pointerdown', key, true);
    return () => { clearTimeout(timer); window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', key, true); };
  }, [ready, up]);
  useEffect(() => { if (up !== 1) return; const t = setTimeout(() => setUp(0), 900); return () => clearTimeout(t); }, [up]);
  return up > 0 && (
    <div className={`mm-load tip-load ${up === 1 ? 'gone' : ''}`} aria-hidden={up === 1} data-testid="load-tip">
      {!bare && <img src={plateFull(image)} alt="" onError={() => setBare(true)} />}<div className="mm-shade" />
      <div className="mm-load-text"><h2 className="mm-title">{title}</h2><Tip tip={tip} /><div className={`go tip-go ${ready && hold ? 'on' : ''}`}>{ready && hold ? onward(go) : 'LOADING'}</div></div>
    </div>
  );
}
