// ---------------------------------------------------------------------------
// The way round, for two networks that allow no direct way to each other. Then a
// relay in between passes the packets on (TURN). Cloudflare runs one. This asks
// it for a password that is good for a day, and only that password ever reaches
// a player's browser: the key itself stays on the server, in its environment.
//   TURN_KEY_ID, TURN_KEY_SECRET   from the Cloudflare dashboard, Realtime, TURN
// Without the two there is no relay, and direct ways work as they always did.
// ---------------------------------------------------------------------------
const API = 'https://rtc.live.cloudflare.com/v1/turn/keys', DAY = 86400;
// the quick way first, and two that get through where little else does. More of them only make the start slower
const good = (u) => typeof u === 'string' && /^turns?:/.test(u) && (/:3478\?transport=udp$/.test(u) || /:443\?transport=(udp|tcp)$/.test(u));

export function ways(env = process.env, call = fetch) {
  const id = env.TURN_KEY_ID?.trim(), secret = env.TURN_KEY_SECRET?.trim(); if (!id || !secret) return null;
  return async () => {
    const r = await call(`${API}/${encodeURIComponent(id)}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: DAY }), signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`relay ${r.status}`); const { iceServers } = await r.json();
    const ice = [iceServers].flat().filter((s) => s?.username && s.credential).map((s) => ({ urls: [s.urls].flat().filter(good), username: s.username, credential: s.credential })).filter((s) => s.urls.length);
    if (!ice.length) throw new Error('relay: no way in the answer'); return ice;
  };
}
