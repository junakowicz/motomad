// ---------------------------------------------------------------------------
// Introduces two browsers to each other, and then has no part in anything they
// say. Whoever hosts gets a number of six digits; whoever types it leaves a
// first hello under it, the host leaves the answer, and from there on the two
// talk directly. All of it is forgotten within a couple of minutes.
//
// store: { get(key), set(key, value, seconds), del(key) }. It may be slow to
// tell others and may forget at any time, and two people may write at once, so
// everybody repeats what they want until they have it, and nothing here counts
// on having been read before.
//   host   { code, key }            I am here, who is at the door?  -> { knocks } | { taken }
//   answer { code, key, who, sdp }  the answer to one of them       -> { ok }
//   shut   { code, key }            nobody else, please             -> { ok }
//   knock  { code, who, sdp }       let me in; asked until there is -> { sdp } | { wait } | { none } | { many }
//   ways   { code, key? }           is there a relay (ways.mjs)?    -> { ice } | { ice: null } | { none } | { many }
// Only a host and those who know a number hear of the relay. Everybody gets the
// same password for a few hours, so it is rarely asked for.
// from: who is asking, as far as the server can tell, or null. Trying one number
// after the other gets nobody anywhere: after WRONG of them there is a pause.
// ---------------------------------------------------------------------------
const ROOM = 100, AGAIN = 30, KNOCK = 45, MOST = 12, LONG = 8000, WRONG = 60, PAUSE = 600, WAYS = 6 * 3600; // seconds; how many at the door; letters in a hello; wrong knocks, and the seconds they are remembered; how long one password for the relay is handed out
const isCode = (v) => typeof v === 'string' && /^[1-9]\d{5}$/.test(v), isKey = (v) => typeof v === 'string' && /^[a-z0-9]{8,40}$/.test(v), isSdp = (v) => typeof v === 'string' && v.length <= LONG && v.startsWith('v=0') && !/\nm=(audio|video)/.test(v);

export function meeting(store, ways = null) {
  const round = async (now) => { // no relay is no reason not to try the direct way
    if (!ways) return null; const had = await store.get('ways'); if (had?.ice && now - had.at < WAYS * 1000) return had.ice;
    try { const ice = await ways(); await store.set('ways', { ice, at: now }, WAYS); return ice; } catch (e) { console.error(String(e?.message || e)); return null; }
  };
  return async (q, from = null, now = Date.now()) => {
    if (!q || typeof q !== 'object' || !isCode(q.code)) return [400, { error: 'no such number' }];
    const door = `door:${q.code}`, line = `line:${q.code}`, back = (who) => `back:${q.code}:${who}`, fresh = (l) => (Array.isArray(l) ? l : []).filter((k) => now - k.at < KNOCK * 1000);
    if (q.do === 'knock') {
      if (!isKey(q.who) || !isSdp(q.sdp)) return [400, { error: 'not a hello' }];
      const bad = `wrong:${from}`, [room, sdp, l, n] = await Promise.all([store.get(door), store.get(back(q.who)), store.get(line), from && store.get(bad)]); if (n >= WRONG) return [200, { many: 1 }]; if (sdp) return [200, { sdp }]; if (!room) { if (from) await store.set(bad, (n || 0) + 1, PAUSE); return [200, { none: 1 }]; }
      const at = fresh(l); if (!at.some((k) => k.who === q.who)) { if (at.length >= MOST) return [200, { wait: 1 }]; await store.set(line, [...at, { who: q.who, sdp: q.sdp, at: now }], KNOCK); }
      return [200, { wait: 1 }];
    }
    if (q.do === 'ways' && q.key === undefined) { const bad = `wrong:${from}`, [room, n] = await Promise.all([store.get(door), from && store.get(bad)]); if (n >= WRONG) return [200, { many: 1 }]; if (!room) { if (from) await store.set(bad, (n || 0) + 1, PAUSE); return [200, { none: 1 }]; } return [200, { ice: await round(now) }]; }
    if (!isKey(q.key)) return [400, { error: 'whose door?' }];
    const room = await store.get(door); if (room && room.key !== q.key) return [200, { taken: 1 }];
    if (q.do === 'host') { if (!room || now - room.at > AGAIN * 1000) await store.set(door, { key: q.key, at: now }, ROOM); return [200, { knocks: fresh(await store.get(line)).map(({ who, sdp }) => ({ who, sdp })) }]; }
    if (q.do === 'ways') return [200, room ? { ice: await round(now) } : { none: 1 }];
    if (q.do === 'answer') { if (!isKey(q.who) || !isSdp(q.sdp)) return [400, { error: 'not an answer' }]; await store.set(back(q.who), q.sdp, KNOCK); return [200, { ok: 1 }]; }
    if (q.do === 'shut') { if (room) await Promise.all([store.del(door), store.del(line)]); return [200, { ok: 1 }]; }
    return [400, { error: 'what?' }];
  };
}

// a store in this very process
export function shelf(clock = Date.now) {
  const m = new Map();
  return { async get(k) { const e = m.get(k); if (!e) return null; if (e.till < clock()) { m.delete(k); return null; } return e.v; }, async set(k, v, s) { if (m.size > 2000) for (const [q, e] of m) if (e.till < clock()) m.delete(q); m.set(k, { v, till: clock() + s * 1000 }); }, async del(k) { m.delete(k); } };
}

// for a plain Node server
export function answer(meet, req, res) {
  const say = (n, o) => { res.writeHead(n, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  let same = false; try { same = new URL(req.headers.origin).host === req.headers.host; } catch { /* no */ }
  if (req.method !== 'POST' || !same) { say(403, { error: 'only for the game' }); return; }
  let t = ''; req.setEncoding('utf8'); req.on('data', (d) => { t += d; if (t.length > LONG * 2) req.destroy(); }); req.on('end', async () => { let q; try { q = JSON.parse(t); } catch { say(400, { error: 'what?' }); return; } try { say(...await meet(q)); } catch { say(500, { error: 'try again' }); } });
}
