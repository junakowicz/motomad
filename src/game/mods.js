// What perks, town gear, clothes and bonuses have in common: each is a few names with a number, and this puts two of them
// together. Most are factors. These few are added up instead
export const SUM = ['plate', 'life', 'regen', 'shut', 'grow', 'ap', 'stretch', 'luck', 'duck', 'trigger', 'combo', 'ap1', 'trigger1', 'combo1', 'pockets', 'snipe', 'slay', 'cornered']; // from stretch on: melee on the road, and the fights on foot (brawl/kinds.js)
const DRY = 1 / 0.84; // rain takes a sixth of the grip, and nothing gives you more than that back
export function addMods(a, b) { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = SUM.includes(k) ? (o[k] || 0) + v : (o[k] ?? 1) * v; if (o.rain > DRY) o.rain = DRY; return o; }
