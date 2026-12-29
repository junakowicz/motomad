import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { loadRider, loadTowns } from './game/rider.js';
import './styles.css';

// every scene with a bike in it needs the rider's body, the menu included. The people of the towns come after it, while you look at the menu
const root = createRoot(document.getElementById('root'));
const go = (tries) => loadRider().then(() => { root.render(<App />); setTimeout(() => loadTowns().catch(() => {}), 300); }).catch((e) => {
  console.error('rider model failed to load', e);
  if (tries > 0) setTimeout(() => go(tries - 1), 800);
  else root.render(<p style={{ color: '#c9b48a', font: '16px monospace', padding: 32 }}>The rider model could not be loaded. Check the connection and reload.</p>);
});
if (import.meta.env.DEV && window.location.pathname.startsWith('/devsandbox')) import('./dev/Sandbox.jsx').then((m) => root.render(<m.default />)); // for the workshop only, never on the live site
else go(3);
