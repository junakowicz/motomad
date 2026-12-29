// ---------------------------------------------------------------------------
// Wounds as they are written down: lists, nothing to draw. What a hit does to a body of
// cubes is in wounds.js; what is kept from one wasteland ride to the next is in life.js.
//   [kind (+8 when the armour held), bone, x, y, z, way x, y, z, size, seed]   oldest first
// ---------------------------------------------------------------------------
export const TYPES = ['kinetic', 'incendiary', 'shock', 'corrosive', 'cryo', 'explosion', 'scrape'];
export const MOST = 60; // on one body
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sane = (q) => (Array.isArray(q) && q.length === 10 && q.every(Number.isFinite) && q[0] >= 0 && q[0] < 15 && (q[0] & 7) < TYPES.length ? q.map((n, i) => (i === 8 ? clamp(Math.round(n), 14, 120) : i > 1 && i < 8 ? clamp(Math.round(n), -127, 127) : i === 9 ? n & 255 : Math.round(n))) : null);
export const clean = (list) => (Array.isArray(list) ? list.slice(-MOST).map(sane).filter(Boolean) : []); // out of a save, and saves get damaged
// Closes `share` (0..1) of what is there, the oldest first. The last one it gets to is left smaller
export function heal(list, share) { const L = clean(list); let left = clamp(share || 0, 0, 1) * L.reduce((a, q) => a + q[8], 0); while (L.length && left > 0) { if (left >= L[0][8] - 14) { left -= L[0][8]; L.shift(); } else { L[0][8] = Math.round(L[0][8] - left); left = 0; } } return L; }
export const bled = (list) => clean(list).filter((q) => q[0] < 8); // without the dents: plates are beaten flat again after every ride
