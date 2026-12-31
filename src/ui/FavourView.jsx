import React, { useEffect, useRef, useState } from 'react';
import { LIVES, PREY, jobOf } from '../game/keepers.js';

// Words over the one job that is done on the spot: holding off the animals for a
// keeper, behind the sight of game/hunt.js.
export default function FavourView({ game, keeper, onDone }) {
  const [s, setS] = useState({ ...game.state }), root = useRef(null), sight = useRef(null), over = useRef(false);
  const lose = () => { if (over.current) return; over.current = true; onDone(false); };
  useEffect(() => { // follow the game; only re-render when a word changes
    game.begin(); let raf, last = '';
    const tick = () => {
      const st = game.state, k = JSON.stringify(st); if (k !== last) { last = k; setS({ ...st }); }
      if (st.phase === 'on' && st.bitten >= LIVES) game.finish(); if (sight.current) { sight.current.style.left = `${(game.aim.x + 1) * 50}%`; sight.current.style.top = `${(1 - game.aim.y) * 50}%`; } root.current?.style.setProperty('--hurt', game.hurt.toFixed(3));
      if (st.phase === 'done' && !over.current) { over.current = true; const won = st.bitten < LIVES; setTimeout(() => onDone(won), 1100); }
      raf = requestAnimationFrame(tick);
    }; tick(); return () => cancelAnimationFrame(raf);
  }, [game]);
  useEffect(() => {
    const d = (e) => { if (e.key === 'Escape') { e.preventDefault(); lose(); return; } if (['Enter', ' ', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) game.trigger = true; } else if (e.key.toLowerCase() === 'r') game.reload(); }, u = (e) => { if (['Enter', ' ', 'e', 'E'].includes(e.key)) game.trigger = false; };
    window.addEventListener('keydown', d); window.addEventListener('keyup', u); return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, [game]);
  const at = (e) => { const b = root.current.getBoundingClientRect(); game.point(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  const hands = { onPointerMove: at, onPointerDown: (e) => { if (s.phase !== 'on') return; at(e); if (e.button === 2) game.reload(); else game.trigger = true; }, onPointerUp: () => { if (game.w.cd < 0.2) game.trigger = false; }, onContextMenu: (e) => e.preventDefault() };
  const bites = LIVES - (s.bitten || 0), on = s.phase === 'on';
  return (
    <div className={`hunt-view favour ${s.phase}`} ref={root} {...hands} data-testid="favour">
      <i className="hunt-hurt" />
      <div className="hunt-goal"><b>{jobOf(keeper).title}</b><span><s>{s.left}</s> still to come, <s>{Math.max(0, bites)}</s> {bites === 1 ? 'bite' : 'bites'} left</span></div>
      {s.bitten > 0 && on && <p className="hunt-word" key={s.bitten}>BITTEN</p>}
      {s.phase === 'done' && <p className="hunt-word calm">{bites > 0 ? `ALL ${PREY[keeper.prey]} ARE GONE` : 'BITTEN TOO OFTEN'}</p>}
      {on && <>
        <svg ref={sight} className={`hunt-sight ${s.hot ? 'hot' : ''}`} viewBox="-20 -20 40 40" aria-hidden="true"><circle r="1.3" /><path d="M0-15V-8M0 8V15M-15 0H-8M8 0H15" /></svg>
        <button className={`hunt-ammo ${s.reload ? 'dry' : ''}`} onPointerDown={(e) => { e.stopPropagation(); game.reload(); }} aria-label="Reload"><span>{Array.from({ length: s.clip }, (_, i) => <i key={i} className={i < s.ammo ? 'on' : ''} />)}</span><b>{s.reload ? 'RELOADING' : s.gun}</b></button>
        <button className="fav-quit" onPointerDown={(e) => e.stopPropagation()} onClick={lose} data-testid="favour-quit">GIVE UP <i>ESC</i></button>
      </>}
    </div>
  );
}
