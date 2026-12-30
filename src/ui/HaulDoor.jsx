import React, { lazy, useEffect, useState } from 'react';
import { haulsHere, loadHauls } from '../game/haul.js';
import { renew } from './renew.js';

// The way to Haul.jsx, which is a file of its own. If it does not come (the page is older than the game, or there is no network), the
// job waits: it is in the save, nothing is lost, and you are back in the menu instead of in front of a door that won't open.
export const fetchHaul = () => import('./Haul.jsx');
export const Haul = lazy(() => fetchHaul().catch(async () => ({ default: (await renew('townvisit')) ? () => null : Shut })));
// the rules of the long hauls, for the board and the towns: null until they are here, and then you are drawn once more
export function useHauls() { const [H, set] = useState(haulsHere); useEffect(() => { let on = true; if (!H) loadHauls().then((m) => on && set(m), () => {}); return () => { on = false; }; }, []); return H; }
function Shut({ onOut }) { useEffect(() => { onOut(); }, []); return null; }
