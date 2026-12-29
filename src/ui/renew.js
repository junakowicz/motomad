// ---------------------------------------------------------------------------
// A page that was open while the game got an update still asks for files of the
// old copy, and those are gone. So whatever comes later than the page itself (a
// boss, the pit) looks here when it does not arrive: is there a newer copy, then
// load that and stand in the same place again. The save is on this device and
// nothing has begun yet, so it costs the player nothing.
// ---------------------------------------------------------------------------
const KEY = 'motomad-back', SOON = 60000;
const entry = () => document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src').split('/').pop();

// true: there is a newer copy. false: this is the one. null: nobody answers
export async function newer() {
  try { const r = await fetch(window.location.pathname, { cache: 'no-store' }), me = entry(); if (!r.ok) return null; const page = await r.text(); return !!me && page.includes('/assets/index-') && !page.includes(me); } catch { return null; }
}
export function comeBack(to) { try { sessionStorage.setItem(KEY, JSON.stringify({ to, at: Date.now() })); } catch { /* then it is the menu */ } window.location.reload(); }

// where this page was sent back to, or null
export const BACK = (() => {
  try { const o = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); return ['arena', 'townvisit'].includes(o?.to) && Date.now() - o.at < SOON ? o.to : null; } catch { return null; }
})();
// it did not arrive. true: the page is on its way out. Not twice in a row, or it could go round for ever
export async function renew(to) { if (BACK === to && performance.now() < SOON) return false; if (!(await newer())) return false; comeBack(to); return true; }
