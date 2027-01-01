import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Bill } from '../ui/Waybill.jsx';
import { KITS, whoGoes, quiet } from './Pit.jsx';
import { jobOf, skip, walk } from './haulWalk.js';
import * as H from '../game/hauls.js';
import { loadTowns } from '../game/rider.js';
import { loadCareer } from '../game/career.js';
import { loadArsenal } from '../game/weapons.js';
import { SETTLEMENTS } from '../game/rpg.js';

// The long hauls in the sandbox: every one that is told once, and the seven that repeat, from any town with any number of roads. Start
// one, or go straight to a stage in the middle. It is the real thing (ui/Haul.jsx), and it writes nothing down.
const Job = lazy(() => Promise.all([import('../ui/Haul.jsx'), loadTowns()]).then(([m]) => m));
const inWords = (t) => t && t[0] + t.slice(1).toLowerCase(), townName = (t) => H.townName(t);
const WHAT = { parcel: 'Somebody else wants to bring it in', supplies: 'A lot of something a town needs', medic: 'Against the clock', bag: 'You bring your own things', escort: 'Somebody rides beside you', hunt: 'One town ahead of you', round: 'Points for every road' };
const AS = { race: 'Ride', parcel: 'Parcel', escort: 'Escort', duel: 'Race for two', purge: 'Take them all out', chase: 'Stay close', mark: 'Take one out', chased: 'They are after you', down: 'Shoot things down', round: 'Points' };
const kitOf = (h) => (h.who === 'mine' ? { mine: true } : { mine: false, crew: 0, life: 1, ...KITS[h.who]?.[1] });
// who rides, with something in the bag and in the pocket if it isn't you, so that every answer on a page can be pressed
function riderOf(h, T, bike) {
  const { rpg, ...own } = whoGoes(kitOf(h)), made = h.who === 'mine' ? rpg : { ...rpg, legsRidden: 40, scrap: 200 }, give = T.with?.give || {};
  return { s: { ...made, location: T.town, bag: { ...made.bag, ...Object.fromEntries(Object.entries(give).map(([g, n]) => [g, Math.max(n, made.bag?.[g] || 0)])) }, haul: { on: null, done: {}, again: {}, past: [], n: 0 } }, own: h.who === 'mine' ? null : own, ctx: { career: loadCareer(), arsenal: loadArsenal(), bikeId: bike } };
}

export function HaulList({ haul, set, go, past, verdict, mood }) {
  const row = (id, name, what, tint) => { const note = `look haul ${id}`, how = past[id]; return (
    <li key={id} className={`sb-row ${mood(note)} ${haul.id === id ? 'is-shown' : ''}`} data-testid={`hauls-${id}`}>
      <button className="sb-name" style={{ '--tint': tint }} aria-pressed={haul.id === id} onClick={() => set({ id })}><b>{name}</b><small>{what}{how && <em>. {how}</em>}</small></button>
      <span className="sb-play"><button className="big" onClick={() => { set({ id }); go({ id }); }}>GO</button></span>{verdict(note, 'what is wrong with this job?')}
    </li>); };
  return <><p>Jobs over two to five roads. Click a name to see all of it, or press GO and ride. On every page there are two extra lines that skip the road or the fight.</p>
    <h2>Only once</h2><ul>{H.TALES.map((T) => { const g = H.shape(T); return row(T.id, T.name, `${townName(T.town)}. ${g.legs[0] === g.legs[1] ? g.legs[0] : g.legs.join(' to ')} roads. ${T.short.replace(/\.$/, '')}`, '#b98a4a'); })}</ul>
    <h2>The ones that repeat</h2><ul>{H.KINDS.map((k) => row(k, inWords(H.KIND[k].label), WHAT[k], '#6f8a5a'))}</ul></>;
}

export function HaulStage({ haul, set, go, pick, bike }) {
  const kind = H.KINDS.includes(haul.id), T = useMemo(() => jobOf(haul), [JSON.stringify(haul)]), side = useMemo(() => T && riderOf(haul, T, bike).s, [T, haul.who, bike]), [lost, setLost] = useState('');
  const line = (label, what, kids) => <div className="sb-line"><b>{label}</b><span>{kids}</span>{what && <small>{what}</small>}</div>, seed = (n) => set({ seed: Math.min(999999, Math.max(1, Math.floor(n) || 1)) });
  const jump = (at) => { const ok = go({ at }); setLost(ok === false ? at : ''); };
  return <section className="sb-stage sb-pit sb-hauls" data-testid="hauls-stage">
    <h2>{T ? T.name : 'No such way'}</h2>
    {kind && <>
      {line('From', '', <select aria-label="From" data-testid="hauls-town" value={haul.town || 'ember'} onChange={(e) => set({ town: e.target.value })}>{Object.keys(SETTLEMENTS).map((t) => <option key={t} value={t}>{townName(t)}</option>)}</select>)}
      {line('Roads', '', pick('Roads', [2, 3, 4, 5].map((n) => [n, n]), haul.legs, (legs) => set({ legs })))}
      {line('Number', 'The same number is the same job, every time.', <><input type="number" min="1" max="999999" aria-label="Number" data-testid="hauls-seed" value={haul.seed} onChange={(e) => seed(+e.target.value)} /><button data-testid="hauls-other" onClick={() => seed(1 + Math.random() * 999998)}>ANOTHER ONE</button></>)}</>}
    {line('Who rides', haul.who === 'mine' ? 'You, with everything you have. Nothing is used up.' : 'With 200 rivets, and with whatever the job asks for in the bag.', pick('Who rides', [...KITS.map(([n], i) => [i, n]), ['mine', 'You']], haul.who, (who) => set({ who })))}
    {!T && <p>There’s no way of {haul.legs} roads for this from {townName(haul.town || 'ember')}.</p>}
    {T && <><Bill H={H} q={{ key: T.id, kind: T.kind, story: T }} s={side} />
      <h2>What is in it</h2><p>START HERE takes you there as if everything before it had gone well, or as well as it has to for this page.</p>
      <ul>{Object.entries(T.stages).map(([id, st]) => <li key={id} className="sb-row"><span className="sb-name" style={{ '--tint': st.ride ? '#d9a441' : st.fight ? '#cf4a2c' : st.end !== undefined ? '#6f9e4a' : '#6b5a41' }}><b>{st.title ? st.title : H.ROAD[st.ride] ? `${townName(H.ROAD[st.ride].a)} and ${townName(H.ROAD[st.ride].b)}` : id}</b><small>{st.ride ? `${AS[st.as || 'race']}. ${st.goal}` : st.fight ? 'Fight on foot' : st.end !== undefined ? 'An end' : 'A page with a choice'}{lost === id && <em>. No way led there this time. Try once more.</em>}</small></span>
        <span className="sb-play"><button data-testid={`hauls-at-${id}`} onClick={() => jump(id)}>START HERE</button></span></li>)}</ul></>}
    <p>Esc on the road or in a fight has QUIT THE JOB. Nothing here touches your save.</p>
  </section>;
}

// h: what is chosen, and at: the stage to begin with -> what HaulTrial wants, or null if no way leads there
export function haulAt(h, bike) { const T = jobOf(h); if (!T) return null; const { s, own, ctx } = riderOf(h, T, bike), q = walk(s, T, bike, h.at, ctx, h.at ? 1 + Math.floor(Math.random() * 1e5) : h.seed); return q && { s: q, own, ctx, id: h.id, h }; }
export function HaulTrial({ at, bike, volume, end, again }) {
  // what a race writes down by itself, whoever starts it: how good the others have become, and which tips you have seen
  useEffect(() => { const own = ['motomad-field', 'motomad-tips'].map((k) => [k, localStorage.getItem(k)]); return () => own.forEach(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }); }, []);
  const [now, setNow] = useState({ s: at.s, n: 0 }), o = now.s.haul.on, st = o && !o.over ? H.stageOf(now.s) : null, back = { name: 'BACK TO THE SANDBOX', test: 'hauls-out', go: () => end(o?.over ? `${{ done: 'Done', failed: 'Failed', quit: 'Given up' }[o.over.how]}${o.over.end ? `, the end called “${o.over.end}”` : ''}` : 'Left in the middle') };
  const over = (name, how, line) => ({ name, line, test: `hauls-${how}`, go: () => setNow((q) => ({ s: skip(q.s, how, at.ctx), n: q.n + 1 })) });
  const out = o?.over ? [{ name: 'ONCE MORE', test: 'hauls-again', go: again }, back] : [...(st?.ride ? [over('SKIP THE ROAD', 'won', 'as if it had gone well'), over('SKIP IT, AND LOSE', 'lost', 'as if it had gone wrong')] : st?.fight ? [over('SKIP THE FIGHT', 'won', 'as if you had won'), over('SKIP IT, AND LOSE', 'lost', 'as if they had won')] : []), back];
  return <Suspense fallback={<div className="race-screen" />}><Job key={now.n} rpg={now.s} setRpg={() => {}} bikeId={bike} onDone={() => end(null)} onOut={() => end(null)} trial={{ out, brawl: at.own && { ...at.own, open: quiet(volume) }, onSave: (s) => setNow((q) => ({ ...q, s })) }} /></Suspense>;
}
