import React, { lazy, useEffect } from 'react';
import { roadOf } from '../game/brawl/road.js';
import { saveRpg } from '../game/rpg.js';
import { renew } from './renew.js';

// The way to RoadScreen.jsx, which comes on its own and early (main.jsx). If it does not come at all, because the page is older than
// the game or the network is gone, nobody is standing in the road: a ride that is over must never end in front of a door that won't open.
export const RoadScreen = lazy(() => import('./RoadScreen.jsx').catch(async () => ({ default: (await renew('townvisit')) ? () => null : Nobody })));
function Nobody({ rpg, setRpg, onDone }) { useEffect(() => { const n = { ...rpg, road: { ...roadOf(rpg), on: null } }; delete n.road.pile; saveRpg(n); setRpg(n); onDone(null); }, []); return null; }
