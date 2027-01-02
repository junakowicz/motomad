import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MW, MH } from './wastelandMap.js';

// The map in its window. The map is as wide as the window or wider, so a part of it is outside. It glides to the road
// you have chosen, a hand pushes it about, a mouse close to the border scrolls it, and Z shows all of it. The position
// is written straight to the page: nothing else has to be drawn again while the map moves.
const READ = 3.4; // pixels for one unit of the map: with less, the names of the towns are too small to read
const WAIT = 130; // ms a mouse has to stay near the border, or the map would move whenever you pass it on the way to a button
const ROOM = [11, 9]; // what a name and a flag take beside a town
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// where one side of the map starts, with its point `mid` in the middle of what you see; `a` is what the title takes
const side = (size, full, mid, a) => (full <= size - a ? a + (size - a - full) / 2 : clamp(a + (size - a) / 2 - mid, size - full, a));
// g: the window, w x h, of which the title takes `top`. A view is the point in its middle and the size of one unit
export const spotOf = (g, [cx, cy, k]) => [side(g.w, MW * k, cx * k, 0), side(g.h, MH * k, cy * k, g.top)];
export const heldIn = (g, c) => { const [x, y] = spotOf(g, c), k = c[2]; return [(g.w / 2 - x) / k, (g.top + (g.h - g.top) / 2 - y) / k, k]; }; // no further than the edge of the map
export function viewOf(g, p, whole) { // the whole road, as big as the map gets. If it is too long for the window, at least the end of it
  const end = p.at(-1), h = g.h - g.top, X = p.map((q) => q[0]), Y = p.map((q) => q[1]), a = [Math.min(...X), Math.min(...Y)], b = [Math.max(...X), Math.max(...Y)];
  const full = Math.min(g.w / MW, h / MH), big = Math.max(READ, g.w / MW, h / MH), k = whole ? full : clamp(Math.min(g.w / (b[0] - a[0] + ROOM[0] * 2), h / (b[1] - a[1] + ROOM[1] * 2)), p.long ? full : big, big);
  const mid = [0, 1].map((i) => { const half = [g.w, h][i] / 2 / k - ROOM[i]; return half > 0 ? clamp((a[i] + b[i]) / 2, end[i] - half, end[i] + half) : end[i]; });
  return heldIn(g, [...mid, k]);
}

// pts: the road or roads to show, the last point is where they lead. on: the window is on the page
export function usePaper(pts, key, on, sound) {
  const win = useRef(null), paper = useRef(null), [all, setAll] = useState(false), m = useRef(null), seen = useRef({});
  seen.current = { pts, all };
  m.current ??= (() => {
    let g = null, at = null, to = null, base = 0, raf = 0, last = 0, edge = null, drag = null, moved = false, more = '';
    const spot = (c) => spotOf(g, c), held = (c) => heldIn(g, c);
    const draw = (still) => {
      const k = at[2], el = paper.current; let [x, y] = spot(at); if (!el) return;
      if (still || !base) { x = Math.round(x); y = Math.round(y); if (Math.abs(base - k) > 1e-4) { base = k; el.style.width = `${MW * k}px`; el.style.height = `${MH * k}px`; } }
      el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${Math.abs(k - base) > 1e-4 ? ` scale(${(k / base).toFixed(5)})` : ''}`;
      const q = [y < g.top - 3 && 'up', y + MH * k > g.h + 3 && 'down', x < -3 && 'left', x + MW * k > g.w + 3 && 'right'].filter(Boolean).join(' '); if (q !== more) win.current.dataset.more = more = q;
    };
    const frame = (t) => {
      raf = 0; if (!g || !at || !paper.current) return; const dt = Math.min(50, last ? t - last : 16); last = t; let goes = false;
      if (edge) { const r = clamp((t - edge.t - WAIT) / 300, 0, 1), d = (r * Math.min(g.w, g.h) * 0.75 * dt) / 1000 / to[2], was = to; to = held([to[0] + edge.x * d, to[1] + edge.y * d, to[2]]); goes = r === 0 || Math.hypot(to[0] - was[0], to[1] - was[1]) > 1e-4; }
      const f = drag || calm() ? 1 : 1 - Math.exp(-dt / 95); at = at.map((v, i) => v + (to[i] - v) * f);
      if (Math.hypot(to[0] - at[0], to[1] - at[1]) * to[2] > 0.4 || Math.abs(to[2] - at[2]) > 0.004) goes = true; else if (!goes) at = to;
      draw(!goes); if (goes) run(); else last = 0;
    };
    const run = () => { raf ||= requestAnimationFrame(frame); };
    const aim = (jump) => { if (!g) return; to = viewOf(g, seen.current.pts, seen.current.all); if (jump || !at) { at = to; base = 0; draw(true); } else run(); };
    const size = () => { const el = win.current; if (!el?.clientWidth) return; const r = el.getBoundingClientRect(), head = el.closest('.wl')?.querySelector('.wl-head')?.getBoundingClientRect(); g = { w: el.clientWidth, h: el.clientHeight, top: head ? clamp(head.bottom - r.top, 0, r.height / 3) : 0 }; more = ''; aim(true); };
    const stop = () => { edge = null; };
    const hand = {
      onPointerDown: (e) => { stop(); moved = false; if (!e.target.closest('button')) drag = { x: e.clientX, y: e.clientY, from: at }; },
      onPointerMove: (e) => {
        if (!g || !at) return;
        if (drag) { const x = e.clientX - drag.x, y = e.clientY - drag.y; if (!moved && Math.hypot(x, y) < 7) return; moved = true; to = held([drag.from[0] - x / at[2], drag.from[1] - y / at[2], drag.from[2]]); run(); return; }
        if (e.pointerType !== 'mouse' || e.buttons || e.target.closest('button, .reach, .fast, .here, .wl-enter')) { stop(); return; } // over a town you can click the map stands still
        const r = win.current.getBoundingClientRect(), z = clamp(Math.min(g.w, g.h) * 0.17, 40, 140), pull = (p, s) => (p < z ? -0.3 - 0.7 * (1 - p / z) : p > s - z ? 0.3 + 0.7 * (1 - (s - p) / z) : 0), x = pull(e.clientX - r.left, g.w), y = pull(e.clientY - r.top, g.h);
        if (!x && !y) stop(); else { edge = { x, y, t: edge?.t ?? performance.now() }; run(); }
      },
      onPointerUp: () => { drag = null; }, onPointerCancel: () => { drag = null; }, onPointerLeave: () => { drag = null; stop(); },
      onClickCapture: (e) => { if (moved) { e.stopPropagation(); moved = false; } },
    };
    return { size, aim, hand, off: () => { cancelAnimationFrame(raf); raf = 0; edge = drag = null; }, still: () => { edge = null; } };
  })();
  useLayoutEffect(() => { const el = win.current; if (!el) return undefined; const o = new ResizeObserver(() => m.current.size()); m.current.size(); o.observe(el); return () => { o.disconnect(); m.current.off(); }; }, [on]);
  useEffect(() => { m.current.still(); m.current.aim(); }, [key, all]);
  return { win, paper, all, hand: m.current.hand, toggle: () => { sound('move'); setAll(!all); } };
}
