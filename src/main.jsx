import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { loadRider, loadTowns } from './game/rider.js';
import './styles.css';

// every scene with a bike in it needs the rider's body, the menu included. The people of the towns come after it, while you look at the menu
const root = createRoot(document.getElementById('root'));
// Three more small files are for later: the turntable in the shops, the pit, and what meets you on the road. They come now too, one after the other. An update takes the old ones off the server, but not out of a page that has them (renew.js)
const early = () => [() => import('./ui/showcase.js'), () => import('./ui/BrawlScreen.jsx'), () => import('./ui/RoadScreen.jsx')].reduce((p, get) => p.then(get).catch(() => {}), Promise.resolve());
// letters are also painted into pictures (the name on the menu, the names over the riders), so the font has to be here before the first of them. A font that doesn’t come holds nobody up for long
const letters = Promise.race([Promise.all(['Motomad Title', 'Motomad', 'Motomad Text'].map((f) => document.fonts.load(`16px '${f}'`))).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
const go = (tries) => Promise.all([loadRider(), letters]).then(() => { root.render(<App />); setTimeout(() => loadTowns().catch(() => {}).then(early), 300); }).catch((e) => {
  console.error('rider model failed to load', e);
  if (tries > 0) setTimeout(() => go(tries - 1), 800);
  else root.render(<p style={{ color: '#c9b48a', font: '18px var(--cond)', padding: 32 }}>The rider could not be loaded. Check your connection and reload the page.</p>);
});
if (import.meta.env.DEV && window.location.pathname.startsWith('/devsandbox')) import('./dev/Sandbox.jsx').then((m) => root.render(<m.default />)); // for the workshop only, never on the live site
else go(3);
