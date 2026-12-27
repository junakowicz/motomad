import * as P from './pipeKit.js';
import { FARM } from './pipeFarm.js';
import { BORE } from './pipeBore.js';
import { BREAK } from './pipeBreak.js';
import { VALVE } from './pipeValve.js';
import { BACK } from './pipeBack.js';
import { AMBER } from './pipeAmber.js';
import { SORT } from './pipeSort.js';
import { plain } from './pipePlain.js';

// ---------------------------------------------------------------------------
// PIPE DREAM, place by place. All of it is laid out once, on one plan of the
// whole road (metres from Monomer, left is left on the way to Bitomer).
// ---------------------------------------------------------------------------
function yard(z) {
  if (z.yard) return z.yard; P.ready(z); const pd = P.plan(z.t), l = new P.Lay(z, { a: 0, b: z.t.length }, 31), Y = (z.yard = { l, pd, U: pd.U, shade: [], own: new Set() });
  z.billboards = () => {}; // the company never needed to advertise in here
  z.crossings = () => {}; z.f.plain ||= true;
  // the dark: how dim the world gets, how much the lamp gives
  const h = new P.THREE.SpotLight(0xffe9c4, 0, 130, 0.5, 0.85, 1.35); z.scene.add(h, h.target); z.t.setLightDim = (d) => { const w = z.t.world; if (w) { w.head = h; w.dim = d * d * 0.8; } };
  // the valve's blade is an island in the road (portal.js), told to it only now, when the stock piers have been drawn: this one is ours. And light goes through the amber: it casts no shadow
  let told = false; (z.movers ||= []).push(() => { if (told) return; told = true; for (const o of z.k.group.children) if (o.material === z.k.mats.amber) { o.castShadow = false; o.renderOrder = 4; } const t = z.t; if (!t.mouths.length) t.mouths.push({ s: -1e6, d: 1 }); t.islands.push(...(Y.islands || [])); });
  return Y;
}
// once the zones have drawn: what needs all of them, and what goes on moving
const last = (z, Y) => { plain(z, Y.top); P.guards(z, Y.l); P.shadeRoad(z, Y.l, Y.shade); };
const kinds = ['pdFarm', 'pdBore', 'pdBreak', 'pdValve', 'pdBack', 'pdAmber', 'pdSort'], parts = { ...FARM, ...BORE, ...BREAK, ...VALVE, ...BACK, ...AMBER, ...SORT };
export const ROAD = Object.fromEntries(kinds.map((k) => [k, function () { const Y = yard(this); Y.l.r = this.r = P.rng(101 + kinds.indexOf(k) * 17); if (parts[k]) parts[k](this, Y); Y.own.add(k); if (Y.own.size === kinds.length) last(this, Y); }]));
