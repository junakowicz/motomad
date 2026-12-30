// ---------------------------------------------------------------------------
// Carrying a rider to somebody else's page and their pay back home.
//
// A browser keeps a save per web address, so a rider who lives on the usual
// page does not exist on the computer that hosts a race. They travel in the
// address itself, behind the #, which no server ever gets to see:
//   HOST/#rider=...&from=HOME    the save, packed: a copy, the original stays
//   HOME/#home=...               what they earned there, never the save
//   PAGE/#join=482913            the number of a room somebody hosts in their page
//   HOME/#lan=HOST               "somebody there would like to ride as you":
//                                nothing leaves without a button being pressed
// Whatever arrives this way is taken out of the address bar at once and checked
// before it is believed. A save that was here before is put aside, not lost.
//
// Pay is experience: every journey has a number. The page over there adds up what is earned,
// the page at home knows how much of that number it has had already, so the
// same address opened twice, or a pay that never made it home, does no harm.
// ---------------------------------------------------------------------------
import { gainXp, loadRpg } from '../rpg.js';
import { cleanName, forgetProfile, loadProfile } from '../profile.js';
import { forgetPaint } from '../decals.js';
import { levelFromXp, sound } from '../skills.js';

export const DOOR = 'https://motomad.vercel.app', PORT = 5180; // where the game lives for everybody, and what lan/serve.mjs opens
const CARRY = ['motomad-rider', 'motomad-style', 'motomad-career', 'motomad-arsenal', 'motomad-rpg', 'motomad-view', 'motomad-field', 'motomad-paint', 'motomad-tally']; // as in cabinet.js; settings belong to the machine
const STAY = ['motomad-season', 'motomad-times', 'motomad-tips']; // and these to the page: a season alone goes on at home
const ME = 'motomad-lan-me', TRIP = 'motomad-lan-trip', OWED = 'motomad-lan-owed', ASIDE = 'motomad-lan-aside', OUT = 'motomad-lan-out', HOME = 'motomad-lan-home', LAST = 'motomad-lan-last';
const BIG = 1.5e6, LONG = 1.2e6; // letters in one save, and in an address

const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const drop = (k) => { try { localStorage.removeItem(k); } catch { /* it was never there */ } };
const mark = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// ---- addresses ---------------------------------------------------------------
const near = (h) => { if (h === 'localhost' || /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9-]+)*\.local$/.test(h)) return true; const n = h.split('.'); if (n.length !== 4 || n.some((p) => !/^\d{1,3}$/.test(p) || String(+p) !== p || +p > 255)) return false; const [a, b] = n.map(Number); return a === 10 || a === 127 || (a === 172 && b > 15 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254); };
// what somebody typed -> 'host:port' on this very network, or null
export function place(text, port = PORT) {
  const m = /^([a-z0-9.-]{1,80})(?::(\d{1,5}))?$/.exec(String(text ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/,/g, '.')); if (!m || !near(m[1])) return null;
  const p = +(m[2] || port || 0); return p > 0 && p < 65536 ? `${m[1]}:${p}` : null;
}
// a page a rider may go home to: the game's own, or one on this network
function homeAt(text) { try { const u = new URL(text); return (u.protocol === 'https:' && /^motomad(-[a-z0-9-]+)?\.vercel\.app$/.test(u.host)) || (/^https?:$/.test(u.protocol) && near(u.hostname)) ? u.origin : null; } catch { return null; } }
export const lastPlace = () => place(get(LAST)) || '', keepPlace = (p) => set(LAST, p);
export const homePage = () => homeAt(get(HOME)) || DOOR;
export const short = (url) => url.replace(/^https?:\/\//, '');

// ---- packing -------------------------------------------------------------------
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; };
const through = async (u, t, most) => { const r = new Blob([u]).stream().pipeThrough(t).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error('too big'); } out.push(value); } return new Uint8Array(await new Blob(out).arrayBuffer()); };
export async function squeeze(o) { const u = new TextEncoder().encode(JSON.stringify(o)); return globalThis.CompressionStream ? `z${b64(await through(u, new CompressionStream('deflate-raw'), BIG * 2))}` : `p${b64(u)}`; }
export async function unsqueeze(t) { if (typeof t !== 'string' || t.length > LONG || !/^[zp][A-Za-z0-9_-]+$/.test(t)) throw new Error('not a parcel'); let u = un64(t.slice(1)); if (t[0] === 'z') u = await through(u, new DecompressionStream('deflate-raw'), BIG * 2); return JSON.parse(new TextDecoder().decode(u)); }

// ---- who you are to the others -----------------------------------------------
// The mark finds you again on another day; paid: the seasons that have paid you
export function me() { let m = get(ME); if (typeof m?.id !== 'string' || !/^[a-z0-9]{4,24}$/.test(m.id)) { m = { id: mark(), paid: [] }; set(ME, m); } if (!Array.isArray(m.paid)) m.paid = []; return m; }
export const callMe = (id) => { const id0 = String(id).replace(/\+.*$/, ''); if (/^[a-z0-9]{4,24}$/.test(id0)) set(ME, { ...me(), id: id0 }); }; // "yes, that one is me"
// a season's prize, once. -> what was paid now
export function payPrize(seasonId, n) { const m = me(); if (!(n > 0) || m.paid.includes(seasonId)) return 0; set(ME, { ...m, paid: [...m.paid, seasonId].slice(-20) }); gainXp(n); return n; }
export const isPaid = (seasonId) => me().paid.includes(seasonId);
export function forgetMe() { count(); const owed = owing(); drop(ME); drop(TRIP); if (owed.length) set(OWED, owed.slice(-8)); } // the next player of a cabinet is somebody else; what a visitor earned waits for them

// ---- setting out ---------------------------------------------------------------
export async function pack() {
  const save = {}; for (const k of CARRY) { let v = localStorage.getItem(k); if (v == null) continue; if (k === 'motomad-paint') try { const p = JSON.parse(v); v = JSON.stringify({ ...p, who: p.who?.me ? { me: p.who.me } : {} }); } catch { continue; } save[k] = v; } // your crew stays at home, and so do their pictures
  const out = get(OUT), got = plain(out) ? out : {}, trip = mark(), next = Object.fromEntries([...Object.entries(got).slice(-15), [trip, 0]]); set(OUT, next);
  return squeeze({ v: 1, trip, got, me: me(), save });
}
export const wayTo = async (to) => `http://${to}/#rider=${await pack()}&from=${encodeURIComponent(location.origin)}`;
export const wayForRider = () => `${homePage()}/#lan=${place(location.host, 80)}`; // from here to the page your rider lives on

// ---- arriving --------------------------------------------------------------------
// what the address brought, taken out of the bar at once. -> { what: 'rider' | 'home' | 'lan', text, from } or null
export function takeHash() {
  const c = /^#join=([1-9]\d{5})$/.exec(location.hash); if (c) { history.replaceState(null, '', location.pathname + location.search); return { what: 'join', text: c[1] }; } // the number of a room (peer.js)
  const m = /^#(rider|home|lan)=([^&]*)(?:&from=([^&]*))?$/.exec(location.hash); if (!m) return null; history.replaceState(null, '', location.pathname + location.search);
  let from = null; try { from = homeAt(decodeURIComponent(m[3] || '')); } catch { /* from nowhere */ } return { what: m[1], text: m[2], from: from === location.origin ? null : from };
}
function sane(k, v) { // a save as the game itself could have written it
  if (typeof v !== 'string' || v.length > BIG) return false; if (k === 'motomad-view') return /^[a-z]{1,20}$/.test(v); let o; try { o = JSON.parse(v); } catch { return false; } if (!plain(o)) return false;
  if (k === 'motomad-rider') return !!cleanName(o.name).trim();
  if (k === 'motomad-career') return Number.isFinite(o.points ?? 0) && (o.points ?? 0) >= 0 && ['upgrades', 'skills'].every((q) => o[q] === undefined || (plain(o[q]) && Object.values(o[q]).every(Number.isFinite))) && (o.tuned === undefined || (plain(o.tuned) && Object.values(o.tuned).every((t) => plain(t) && Object.values(t).every(Number.isFinite))));
  if (k === 'motomad-arsenal') return (o.owned === undefined || plain(o.owned)) && (o.mounts == null || plain(o.mounts));
  if (k === 'motomad-rpg') return ['perks', 'crew', 'gear', 'wear'].every((q) => o[q] === undefined || Array.isArray(o[q])) && ['scrap', 'fuel', 'xp'].every((q) => o[q] === undefined || Number.isFinite(o[q])) && ['bag', 'flags', 'won', 'met', 'parts'].every((q) => o[q] === undefined || plain(o[q]));
  return true;
}
// a packed rider, opened and checked, or null
export async function openRider(text) {
  try {
    const p = await unsqueeze(text); if (p?.v !== 1 || !plain(p.save) || typeof p.trip !== 'string' || !/^[a-z0-9]{4,24}$/.test(p.trip) || typeof p.me?.id !== 'string' || !/^[a-z0-9]{4,24}$/.test(p.me.id)) return null;
    const save = {}; for (const k of CARRY) if (p.save[k] != null) { if (!sane(k, p.save[k])) return null; save[k] = p.save[k]; } if (!save['motomad-rider']) return null;
    const w = save['motomad-rpg'] ? JSON.parse(save['motomad-rpg']) : {}, r = JSON.parse(save['motomad-rider']);
    return { trip: p.trip, got: plain(p.got) ? p.got : {}, me: { id: p.me.id, paid: Array.isArray(p.me.paid) ? p.me.paid.filter((x) => typeof x === 'string').slice(-20) : [] }, save, name: cleanName(r.name).trim(), bike: String(r.bike || ''), level: levelFromXp(sound(w.xp)) };
  } catch { return null; }
}

const tripNow = () => { const t = get(TRIP); return typeof t?.id === 'string' && Number.isFinite(t.earned) && Number.isFinite(t.seen) ? t : null; };
export const visiting = () => tripNow(); // { id, who, from, seen, earned } while a rider from another page is here
// somebody who lives on this page, and whom an arrival must not simply replace
export const native = () => (tripNow() ? null : loadProfile().name || null);
const aside = () => { const l = get(ASIDE); return Array.isArray(l) ? l.filter((a) => plain(a?.save)) : []; }; // the last one put away first
export const asideName = () => { try { return cleanName(JSON.parse(aside()[0].save['motomad-rider']).name).trim() || null; } catch { return null; } };

const ALL = [...CARRY, ...STAY], all = () => Object.fromEntries(ALL.map((k) => [k, localStorage.getItem(k)]));
const lay = (save) => { for (const k of ALL) if (save[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, save[k]); forgetProfile(); forgetPaint(); };
const owing = () => { const o = get(OWED), t = tripNow(), l = Array.isArray(o) ? o.filter((q) => q?.id && q.who && q.earned > 0) : []; return t?.earned > 0 ? [...l.filter((q) => q.id !== t.id), { id: t.id, who: t.who, earned: t.earned }] : l; };

// The rider moves in. Whoever lives here is put aside first; without the room
// for that nothing changes. -> { back: pay from an earlier visit that never made it home } or null
export function moveIn(p, from) {
  count(); const was = all(), wasMe = get(ME), owed = owing(), here = native(), had = aside();
  try {
    if (here) { const a = JSON.stringify([{ save: was, me: wasMe }, ...had].slice(0, 4)); localStorage.setItem(ASIDE, a); if (localStorage.getItem(ASIDE) !== a) return null; }
    const mine = owed.filter((q) => q.who === p.me.id), back = Math.round(mine.reduce((n, q) => n + Math.max(0, q.earned - (+p.got[q.id] || 0)), 0)), same = tripNow()?.who === p.me.id;
    lay({ ...(same ? Object.fromEntries(STAY.map((k) => [k, was[k]])) : {}), ...p.save }); if (back) gainXp(back);
    localStorage.setItem(TRIP, JSON.stringify({ id: p.trip, who: p.me.id, from: from || null, xp: loadRpg().xp, seen: 0, earned: back })); set(ME, p.me); set(OWED, owed.filter((q) => q.who !== p.me.id).slice(-8)); if (from) set(HOME, from);
    return { back };
  } catch (e) { console.warn('the rider could not move in', e); try { lay(was); if (here) set(ASIDE, had); } catch { /* as good as it gets */ } return null; }
}
// the one who lives here comes back. The visitor's pay stays written down until they come again
export function bringBack() { const [a, ...rest] = aside(); if (!a) return false; count(); const owed = owing(); try { lay(a.save); } catch { return false; } if (a.me) set(ME, a.me); else drop(ME); set(OWED, owed.slice(-8)); drop(TRIP); if (rest.length) set(ASIDE, rest); else drop(ASIDE); return true; }

// ---- the pay ---------------------------------------------------------------------
// Whatever comes in counts. Called about once a second
export function count() { const t = tripNow(); if (!t) return null; const p = loadRpg().xp; if (p === t.xp) return t; const n = { ...t, xp: p, earned: t.earned + (Number.isFinite(t.xp) ? Math.max(0, p - t.xp) : 0) }; set(TRIP, n); return n; } // a visit that began when races paid PTS has no xp in it yet: what it had earned by then stays, one for one
export async function wayHome() { const t = count(); return t && `${homeAt(t.from) || homePage()}/#home=${await squeeze({ v: 1, trip: t.id, who: t.who, earned: Math.round(t.earned), name: loadProfile().name, paid: me().paid })}`; }
// back home: what was not here yet is added. -> { added, name } or null: not a rider who left from here
export async function unload(text) {
  let p; try { p = await unsqueeze(text); } catch { return null; } const out = get(OUT);
  if (p?.v !== 1 || !plain(out) || !Object.hasOwn(out, p.trip) || p.who !== me().id || !Number.isFinite(p.earned) || p.earned < 0 || p.earned > 1e7) return null;
  const added = Math.max(0, Math.round(p.earned) - (+out[p.trip] || 0)); if (added) { if (!set(OUT, { ...out, [p.trip]: Math.round(p.earned) })) return null; gainXp(added); } // written down first, so that it can only ever come once
  if (Array.isArray(p.paid)) { const m = me(); set(ME, { ...m, paid: [...new Set([...m.paid, ...p.paid.filter((x) => typeof x === 'string')])].slice(-20) }); }
  return { added, name: cleanName(p.name).trim(), level: levelFromXp(loadRpg().xp) };
}
