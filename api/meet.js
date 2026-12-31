import { createHash } from 'node:crypto';
import { getCache } from '@vercel/functions';
import { meeting, shelf } from '../lan/meet.mjs';
import { ways } from '../lan/ways.mjs';

// The only thing the website does for a race among friends: it introduces their
// browsers to each other (lan/meet.mjs). What it is told is kept for a minute
// or two in Vercel's Runtime Cache, which needs no setting up, and in this very
// process as well: the newer of the two counts, so that either may forget.
const near = shelf(), box = (v) => ({ v, at: Date.now() }), far = () => { try { return getCache({ namespace: 'meet' }); } catch { return null; } };
const store = {
  async get(k) { const [a, b] = await Promise.all([near.get(k), far()?.get(k).catch(() => null)]); return (!b || (a && a.at >= b.at) ? a : b)?.v ?? null; },
  async set(k, v, s) { const o = box(v); await Promise.all([near.set(k, o, s), far()?.set(k, o, { ttl: s }).catch(() => {})]); },
  async del(k) { await this.set(k, null, 100); }, // written down as gone, so that an older copy elsewhere does not bring it back
};
const meet = meeting(store, ways()), say = (status, o) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  let same = false; try { same = new URL(request.headers.get('origin')).host === (request.headers.get('x-forwarded-host') || request.headers.get('host')); } catch { /* from nowhere */ } if (!same) return say(403, { error: 'only for the game' });
  let q; try { const t = await request.text(); if (t.length > 16000) return say(413, { error: 'too long' }); q = JSON.parse(t); } catch { return say(400, { error: 'what?' }); }
  const ip = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim(), from = ip ? createHash('sha256').update(`meet ${ip}`).digest('hex').slice(0, 24) : null; // only to count wrong numbers
  try { return say(...await meet(q, from)); } catch { return say(500, { error: 'try again' }); }
}
