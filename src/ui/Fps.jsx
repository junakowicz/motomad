import React, { useEffect, useRef, useState } from 'react';
import { loadSettings } from '../game/settings.js';
import { now as detail } from '../game/detail.js';

// ---------------------------------------------------------------------------
// The FPS meter: frames a second, how long a frame takes, the longest one of the
// last few seconds (that is the stutter you feel), the lines of picture being
// drawn and the level of detail in force. On every screen, when settings say so.
// It counts in a plain loop and writes twice a second, so it costs next to nothing.
// ---------------------------------------------------------------------------
const EVERY = 500, MEMORY = 6; // ms between two readings; readings the longest frame is kept for

export default function Fps() {
  const [on, set] = useState(() => loadSettings().fps);
  useEffect(() => { const f = () => set(loadSettings().fps); window.addEventListener('motomad-settings', f); return () => window.removeEventListener('motomad-settings', f); }, []);
  return on ? <Meter /> : null;
}

function Meter() {
  const box = useRef(null);
  useEffect(() => {
    const [big, small] = box.current.children, worst = new Array(MEMORY).fill(0); let id = 0, last = 0, n = 0, sum = 0, top = 0, k = 0;
    const tick = (t) => {
      id = requestAnimationFrame(tick); const ms = t - last; last = t; if (ms > 2000 || ms <= 0) { n = sum = top = 0; return; } // another tab was in front
      n++; sum += ms; if (ms > top) top = ms; if (sum < EVERY) return;
      const fps = (1000 * n) / sum; worst[k++ % MEMORY] = top; let lines = 0; for (const c of document.querySelectorAll('canvas')) if (c.height > lines && c.clientHeight > innerHeight * 0.5) lines = c.height;
      big.textContent = `${Math.round(fps)} FPS`; box.current.dataset.pace = fps < 28 ? 'bad' : fps < 50 ? 'so' : 'good';
      small.textContent = `${(sum / n).toFixed(1)} ms, longest ${Math.round(Math.max(...worst))} ms${lines ? `, ${lines} lines` : ''}, detail ${detail.id}`; n = sum = top = 0;
    };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, []);
  return <div className="fps" ref={box} data-testid="fps" aria-hidden="true"><b>-- FPS</b><span /></div>;
}
