import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LoadTip } from './Tip.jsx';
import { HubWorld } from '../game/hub.js';
import { loadArsenal, gunModel, BIKE_GUNS, LOST, DAMAGE_TYPES, gunCount, bikeGunIn, bikeGunPrice, buyBikeGun, fitBikeGun, fittedBikeGun, lostGunIn, lostGunPrice, buyLostGun, equipWeapon, saveArsenal } from '../game/weapons.js';
import { applyUpgrades, buyUpgrade, learn, loadCareer, grantBike, saveCareer, toSpend, upgradesOn } from '../game/career.js';
import { mechanicOf, workAsk, workScene } from '../game/mechanics.js';
import { offers, getBike } from '../game/bikes.js';
import BikeBars from './BikeBars.jsx';
import { SETTLEMENTS, errand, fuelCost, questHere, raidHere, saveRpg, settlePower } from '../game/rpg.js';
import { GEAR, DEEDS, deedLeft, gearPrice, buyGear, bikePrice } from '../game/gear.js';
import { TOWNSFOLK, folkOf } from '../game/townTalk.js';
import { haulsHere, loadHauls } from '../game/haul.js';
import { Bill } from './Waybill.jsx';
import { handOver, heldBy, leftWith } from '../game/barter.js';
import { PARTS, partWith, partDeal, takePart, missing, partsOf } from '../game/parts.js';
import { wares } from '../game/wares.js';
import { RECRUITS, joinDeal, hireRider, canPlant, plantFlag, flagCount, flagState, legsInto, lentTo, takeBack, TOWNS_ALL } from '../game/faction.js';
import { goalOf, both, tester, DO } from '../game/missions.js';
import { elderOf, joinLine } from '../game/plotBeats.js';
import { NEED, NOW } from '../game/plotTalk.js';
import { renew } from './renew.js';
import { PartIcon, PartRows, cap, gunKind, gunPic } from './Parts.jsx';
import Preview from './Preview.jsx';
import Ledger from './Ledger.jsx';
import Copier from './Copier.jsx';
import { COPIER, inWords } from '../game/copy.js';
import { relic } from '../game/iron.js';
import { Arena, CHALLENGE, GATE, HowOurs, Ways, chances, quiet } from './Arena.jsx';
import { arenaState } from '../game/bosses.js';
import { face, shoot } from './faces.js';
import { bannerArt, flagArt } from './cap.js';
import { SIGN } from './signs.js';
import HuntView from './HuntView.jsx';
import { payWith, pitOf } from '../game/brawl/purse.js';
import { pitWith } from '../game/brawl/pitSide.js';
import { ASK, goIns, hostOf, pitAfter, pitLine, prizes, waiting as whoWaits } from '../game/brawl/pitTalk.js';
import FavourView from './FavourView.jsx';
import { LIVES, WORDS, keeperOf, jobOf, roadJob, wordId } from '../game/keepers.js';
import Barter from './Barter.jsx';
import { LifeChip, Patch, healLabel } from './Life.jsx';
import { lifeOf } from '../game/life.js';
import { ails, heal, healScene, healerOf } from '../game/healers.js';
import { PointsTag, Purse, SkillLine, WorkLine } from './Points.jsx';
import { operate, waitingFor } from '../game/surgery.js';
import OpPlate from './OpPlate.jsx';
import { QUARRY, STANDS, WINS, quarryOf, canHunt, paysHunt, trusts, needOf, howTrust } from '../game/quarry.js';
import { goStand, standAfter, wayIn } from '../game/brawl/stand.js';
import { collect, goJob, hear, jobWith, jobsIn, keptBy, loadTalk, prizeNames, room, talkHere } from '../game/brawl/jobs.js';
import { moreHere, moreOf } from '../game/brawl/work.js';
import { toMast } from '../game/brawl/road.js';
import { putOn } from '../game/rack.js';
import { loadStyle, playerLook, saveStyle } from '../game/style.js';
import { LETTERS, POWERS, atMast, boId, fatePower, mayJoin, waiting, atFork, forkPower, bannerIn, canEnd, endsOf, heldBy as heldTown, isGone, IDS, joinIn, jobNow, owedAt, personPower, standing, stateOf } from '../game/powers.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import './menu.css';
import './wasteland.css';
import { rivets } from '../game/money.js';

// the flag that comes up out of the ground is in worlds/flag.js, once it is there
const flagFile = Object.values(import.meta.glob('../game/worlds/flag.js'))[0];
const growFlag = async (hub) => { if (hub.growFlag) hub.growFlag(); else (await flagFile?.())?.growFlag?.(hub); };
// somebody who rides with you now is not standing about here any more
function leaves(hub, id) {
  const n = hub.npcs.find((q) => q.id === id); if (!n) return;
  hub.npcs = hub.npcs.filter((q) => q !== n); hub.folk = hub.folk.filter((q) => q !== n); hub.colliders = hub.colliders.filter((c) => !(c.r === 0.28 && Math.hypot(c.x - n.x, c.z - n.z) < 0.05));
  hub.scene.remove(n.group); if (n.pin) hub.scene.remove(n.pin); n.dispose();
}

// put down in front of somebody, as if you had walked there
function before(hub, n) {
  const P = hub.player; for (let k = 0; k < 14; k++) { const a = n.h + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45, x = n.x + Math.sin(a) * 1.55, z = n.z + Math.cos(a) * 1.55; if (!hub.walkable(x, z)) continue; P.x = x; P.z = z; P.y = hub.floor(x, z); P.h = Math.atan2(n.x - x, n.z - z); break; }
  hub.intro = 1;
}

const fetchRoad = () => Promise.all([fetchPit(), import('./RoadScreen.jsx')]); // and so does whoever is waiting outside the town
const fetchPit = () => import('./BrawlScreen.jsx'); // comes on its own, the first time somebody asks about a fight
const personOf = (town, id) => haulsHere()?.strangerOf(id) || personPower(id) || keeperOf(id) || moreOf(id) || folkOf(town, id) || null, deals = (n) => !['found', 'hired'].includes(n.at) && !keeperOf(n.id) && !personPower(n.id) && !n.id.startsWith('haul-') && !moreOf(n.id) && n.id !== COPIER.id; // deals: they have a shelf
const forAll = (key, say) => { const n = gunCount(key); return n > 1 ? `${say} All ${inWords(n)} of them.` : say; }; // a level is for every one of a kind, and paid once for each

// Somebody who knows one of the three (powers.js), or one of theirs under their banner
function powerScene(town, c, talk, s, { back, leave }) {
  const { at, asked, line } = talk, id = c.power, P = POWERS[id], q = stateOf(s, id), go = (job, first) => { const cost = fuelCost(job.road, s), dry = s.fuel < cost; return { label: `${first}${dry ? ` It takes ${cost} fuel, and you have ${Math.floor(s.fuel)}.` : ''}`, road: job, locked: dry }; };
  if (c.dare) { // wants a race for the town
    if (!heldTown(s, town)) return { text: 'We’re leaving. You’ve won.', options: [leave] };
    if (owedAt(s, town)) return atMast(s, town) ? { text: 'You won the race, so we let you through. But we’re not taking the banner down for you. If you want it down, you’ll have to fight us here, on foot.', options: [{ label: 'Then I’ll fight you for it.', mast: true }, leave] } : { text: 'You’re too badly hurt to fight again. Finish a ride first, or see a healer. We’ll still be here.', options: [leave] };
    if (at === 'dare') { const job = raidHere(s); return { text: `You and your crew race four of ours on the road to ${cap(job.road.dest)}. If one of you comes first, we let you through to the banner. After that you can fight us for it.`, contract: job, options: [go(job, 'We’ll race you.'), { ...back, label: 'Not now.' }, leave] }; }
    return { text: line, options: [{ label: 'I want that banner down.', to: 'dare' }, leave] };
  }
  if (c.lead) { // the one who led them, and what you do about it
    const l = P.lead, who = P.boss, d = joinDeal(who, s), cup = q.joins ? l.yes : l.no, bye = { label: '[Leave]', end: true };
    if (at === 'hired') return { text: '“Then I’ll come with you,” they say. They own nothing but the clothes they are wearing.', rider: who, options: [{ label: 'I’ll lend you what you need.', end: true, ledger: 'crew' }, { label: 'I’ll see you on the road.', end: true }] };
    if (at === 'done') return { text: l[q.fate].say, options: [bye] };
    if (at === 'tea') return { text: l.tea, options: [{ label: 'Wait.', to: 'cup' }] };
    if (waiting(s, id)) return at === 'sure' ? { text: 'They look at you and wait.', options: [{ label: 'Kill them.', fate: [id, 'kill'] }, { ...back, label: 'No. I need a moment.' }] }
      : { text: l.text, options: [{ label: 'Go. I don’t want to see you again.', fate: [id, 'spare'] }, ...(s.founded ? [{ label: 'Sit down. Drink this with me. [Share a mettacap]', fate: [id, 'tea'] }] : []), { label: '[Reach for your gun]', to: 'sure' }, bye] };
    if (!mayJoin(s, id)) return { text: cup, options: [bye] };
    const no = { label: 'Not now. Wait here for me.', end: true };
    return { text: d.sorry ? '“I should go,” they say. “It didn’t work the last time.” But they stay where they are.' : cup, rider: who, options: !d.room ? [no] : [{ label: d.cost ? `I’m sorry. Take ${rivets(d.cost)}${s.scrap < d.cost ? `. (You have ${s.scrap}.)` : ' and come back.'}` : 'I’d like you to ride with me.', hire: who, locked: s.scrap < d.cost }, no] };
  }
  if (at === 'over') return { text: line, options: [...(waiting(s, id) ? [{ label: `[Go over to ${cap(P.lead.name)}]`, meet: id }] : []),{ label: 'Is it over?', end: true }] };
  if (q.end != null) return { text: at === 'fate' ? (q.fate === 'tea' ? (q.joins ? P.lead.joined : P.lead.noAfter) : P.lead[q.fate].then) : at === 'then' ? P.fork.opts[q.fork].then : P.ends[q.end].after, options: [...(at !== 'fate' && q.fate ? [{ label: `Have you heard from ${cap(P.lead.name)}?`, to: 'fate' }] : []), ...(at === 'then' ? [] : [{ label: q.fork != null ? `And ${P.fork.name.toLowerCase()}?` : 'What happened to the others?', to: 'then' }]), { label: '[Leave]', end: true }] };
  if (at === 'fork') return { text: P.fork.text, options: [...P.fork.opts.map((o, n) => ({ label: o.label, fork: [id, n] })), { ...back, label: 'I need to think about it.' }] };
  if (at === 'plea') return { text: P.plea[1], options: [{ label: 'Let me think about that.', to: 'decide' }] };
  if (at === 'result') return { text: P.fork.opts[q.fork].then, options: [{ label: 'What do we do now?', to: 'decide' }] }; // what came of the first decision, before the second
  if (at === 'decide') return { text: P.choice, options: [{ label: P.plea[0], to: 'plea' }, ...P.ends.map((o, n) => ({ label: o.label, settle: [id, n] })), { ...back, label: 'I need to think about it.' }] };
  if (at === 'offer') return { text: P.offer, options: [{ label: 'I’ll do it.', enlist: id }, { ...back, label: 'I’ll think about it.' }, leave] };
  if (at === 'job') {
    const k = jobNow(s, id), job = questHere(s, id), [a, b] = endsOf(k.on);
    return { text: k.ask, contract: job, options: [job ? go(job, 'I’ll start the ride now.') : { label: `Then I’ll ride to ${cap(a)} or ${cap(b)}, and start there.`, end: true }, back, leave] };
  }
  const options = P.ask.filter((_, i) => !asked.includes(i)).map(([label, say]) => ({ label, say, spend: P.ask.findIndex((z) => z[0] === label) }));
  options.unshift(canEnd(s, id) ? { label: 'I’m ready to decide.', to: 'result' } : atFork(s, id) ? { label: 'You wanted to talk to me?', to: 'fork' } : q.on ? { label: 'What do we do next?', to: 'job' } : { label: 'What can I do about them?', to: 'offer' });
  return { text: line, options: [...options, leave] };
}

// What a person says next, worked out from who they are, what you have asked
// this visit, and what your save says you have done.
function scene(town, c, talk, s, mine, guns, bikeId, side) { // side: who would go into the pit with you, and who is in it then
  const long = haulsHere()?.asks(s, town, c?.id) || []; // jobs over several roads, haulTown.js
  const { at, asked, line } = talk, leave = { label: '[Leave]', end: true }, back = { label: 'I have another question.', to: 'root' }, swap = (key) => ({ label: 'Can I trade you something for it?', barter: key }); // the same thing, on the table
  if (at.startsWith('haul:')) { const q = long.find((k) => `haul:${k.key}` === at); return q ? { text: haulsHere().say(q.story.ask, s), haul: q, options: [...(q.ready ? [{ label: q.story.yes, haul: q.story }] : []), { ...back, label: q.ready ? q.story.no : 'I’ll come back later.' }, leave] } : { text: line, options: [back, leave] }; }
  const job = talkHere() && c && jobWith(s, town, c.id), keeps = c ? keptBy(s, town, c.id) : []; // something that has to be done on foot, brawl/jobs.js
  if (at === 'help') return job ? { text: talkHere().askOf(s, job), work: (job.ready || job.told) && job, options: [...(job.ready ? [{ label: 'I’ll go now.', job: job.id }] : []), { ...back, label: job.ready ? 'Not today.' : 'I have another question.' }, leave] } : { text: line, options: [back, leave] };
  const wants = [...(keeps.length ? [{ label: `You are keeping something for me: ${prizeNames(keeps.map((k) => ({ kind: 'good', ...k })))}.${room(s) ? '' : ' My bag is still full.'}`, collect: true, locked: !room(s) }] : []), ...long.map((q) => ({ label: q.bring, to: `haul:${q.key}` })), ...(job ? [{ label: 'Do you need help with anything?', to: 'help' }] : [])];
  if (at === 'found') { // nobody's: no haggling
    const got = !!s.parts[talk.part], w = wares(s, mine, guns.mounts, guns.owned).find((x) => x.id === PARTS[talk.part].for);
    if (!got) return { text: PARTS[talk.part].seen, part: talk.part, options: [{ label: 'Take it with you.', take: talk.part }, { label: 'Leave it here.', end: true }] };
    return { text: w.known ? `${w.who.name} in ${cap(w.town)} needs this.` : 'You put it in your bag. Somebody will need this part to build a bike or a gun.', part: talk.part, options: [{ label: 'Close the bag.', end: true }] };
  }
  const onRoad = (key) => { // a job on the road: now, or later from the board
    const job = errand(key, s, town), cost = fuelCost(job.road, s), dry = s.fuel < cost, said = !!s.asked?.[key];
    return { contract: job, options: [{ label: `${said ? 'I’ll start the ride now.' : 'I’ll start the ride now.'}${dry ? ` It takes ${cost} fuel, and you have ${Math.floor(s.fuel)}.` : ''}`, road: job, locked: dry }, ...(said ? [] : [{ label: 'I’ll do it later. Put the contract on the board.', ask: key }]), back, leave] };
  };
  if (c.heals) return healScene(town, c, talk, s, { leave, back, more: wants });
  if (c.power) return powerScene(town, c, talk, s, { back, leave });
  const mends = c.id === mechanicOf(town)?.id; if (mends && at === 'work') return workScene(c, talk, s, { leave, back, bikeId });
  if (c.part && c.job) { // whoever keeps an eye on something that is nobody's
    const id = c.part, w = wares(s, mine, guns.mounts, guns.owned).find((x) => x.id === PARTS[id].for), go = { label: at === 'lost' ? 'I’ll try again.' : 'I’ll do it.', favour: { ...c, part: id } };
    if (s.parts[id]) return { text: talk.took ? (w.known ? `${cap(w.who.name)} in ${cap(w.town)} needs this.` : 'You put it in your bag. Somebody will need this part to build a bike or a gun.') : 'You have already got it.', part: talk.took ? id : null, options: [{ label: 'Thank you.', end: true }] };
    if (s.favours?.[id]) return { text: c.won, part: id, options: [{ label: 'I’ll take it.', take: id }, { label: 'I’ll come back for it.', end: true }] };
    if (at === 'lost') return { text: c.lost, plate: c, options: [go, { ...leave, label: 'Not now.' }] };
    if (at === 'favour' && roadJob(id)) return { text: c.ask, ...onRoad(id) };
    if (at === 'favour') return { text: c.ask, plate: c, options: [go, { ...back, label: 'Maybe later.' }, leave] };
    if (at === 'look') return { text: PARTS[id].seen, part: id, options: [{ label: 'What do you want for it?', to: 'favour' }, back, leave] };
    return { text: line, options: [{ label: 'What have you got there?', to: 'look' }, { label: s.asked?.[id] ? 'I have a question about that contract.' : 'What do you want for it?', to: 'favour' }, leave] };
  }
  if (at === 'other') return { text: WORDS[town].ask, ...onRoad(wordId(town)) }; // for the town's trust
  const prey = quarryOf(town), word = { label: 'How can I earn the town’s trust?', to: 'test' };
  const way = at === 'test' && wayIn(s, town); // some towns would rather have you fight for them, and all of them still have the animals
  if (way) return { text: way.text, way, options: [...(way.by === 'pit' ? [{ label: `I’ll go and see ${cap(way.host.toUpperCase())}.`, end: true }] : way.ready ? [{ label: 'I’ll be there when they come.', stand: true }] : []), { label: 'I’d rather go on the hunt.', to: 'beasts' }, { label: s.asked?.[wordId(town)] ? 'I have a question about the other contract.' : 'Is there another way to earn your trust?', to: 'other' }, { ...back, label: 'Maybe later.' }, leave] };
  if (at === 'test' || at === 'beasts') return { text: c.test.ask, prey, options: [{ label: 'I’ll take care of it.', hunt: true }, { label: s.asked?.[wordId(town)] ? 'I have a question about the other contract.' : 'Is there another way to earn your trust?', to: 'other' }, { ...back, label: 'Maybe later.' }, leave] };
  const bout = c.id === hostOf(town) && pitOf(s, town); // whoever runs the pit here
  if (at === 'pit') return { text: pitLine(s, town, side?.mates), bout: bout.ready && bout, side, options: [...(bout.ready ? goIns(side?.mates || []) : []), { ...back, label: bout.ready ? 'Not today.' : 'I have another question.' }, leave] };
  if (at === 'gear') {
    const g = GEAR[c.gear], left = deedLeft(c.gear, s), cost = gearPrice(c.gear, s), own = s.gear.includes(c.gear);
    if (own) return { text: c.sold, gear: c.gear, options: [back, leave] };
    if (left) return { text: c.held, gear: c.gear, options: [back, leave] };
    return { text: c.pitch, gear: c.gear, options: [{ label: s.scrap >= cost ? `Bolt it to my bike. ${rivets(cost)}.` : `Bolt it to my bike. It costs ${rivets(cost)}, and you have ${s.scrap}.`, buy: c.gear, locked: s.scrap < cost }, swap(`gear:${c.gear}`), back, leave], g };
  }
  const sells = offers(c, town), had = (b) => mine.includes(b.id), away = (b) => !had(b) && heldBy(s, `bike:${b.id}`); // away: you had it, and sold it to somebody else
  if (at.startsWith('ride:')) {
    const [b, say] = sells.find(([q]) => at === `ride:${q.id}`), got = had(b), gone = away(b), cost = bikePrice(b, s), short = s.scrap < cost;
    if (got) return { text: say.sold, bike: b, options: [back, leave] };
    if (gone) return { text: gone.town === town ? `You sold it to ${cap(gone.who.name)}, here in this town. You can buy it back there.` : `You sold it to ${cap(gone.who.name)} in ${cap(gone.town)}. You can buy it back there.`, options: [back, leave] };
    if (missing(b.id, s).length) return { text: say.need, bike: b, options: [{ ...back, label: 'I’ll look for the parts.' }, leave] };
    return { text: say.pitch, bike: b, options: [{ label: short ? `I’ll buy it. It costs ${rivets(cost)}, and you have ${s.scrap}.` : `I’ll buy it. ${rivets(cost)}.`, ride: b, locked: short }, swap(`bike:${b.id}`), back, leave] };
  }
  const gid = c.gun && bikeGunIn(town), gun = gid && BIKE_GUNS[gid], lvl = gid ? guns.mounts[gid] || 0 : 0;
  if (at === 'gun') {
    if (!lvl && missing(gid, s).length) return { text: c.gun.need, gun: gid, options: [{ ...back, label: 'I’ll look for the parts.' }, leave] };
    const cost = bikeGunPrice(gid, lvl, s), short = s.scrap < cost, say = lvl ? forAll(`auto:${gid}`, 'Improve it.') : 'Bolt it to my bike.', options = [back, leave];
    if (cost != null) options.unshift({ label: short ? `${say} ${rivets(cost)}, and you have ${s.scrap}.` : `${say} ${rivets(cost)}.`, gun: gid, locked: short }, swap(`${lvl ? 'up:' : ''}auto:${gid}`));
    if (lvl && guns.mount !== gid) { const w = lentTo(s, 'mount', gid, gunCount(`auto:${gid}`, guns)); options.unshift({ label: w ? `I’ll take it back from ${cap(w)}.` : 'Put it back on my bike.', fit: gid }); }
    return { text: !lvl ? c.gun.pitch : cost != null ? c.gun.better : c.gun.done, gun: gid, options };
  }
  const aid = c.arm && lostGunIn(town), own = aid ? guns.owned[aid] || 0 : 0; // the guns for the hand that somebody here made
  if (at === 'arm') {
    if (!own && missing(aid, s).length) return { text: c.arm.need, arm: aid, options: [{ ...back, label: 'I’ll look for the parts.' }, leave] };
    const cost = lostGunPrice(aid, own, s), short = s.scrap < cost, say = own ? forAll(`gun:${aid}`, 'Improve it.') : 'I’ll buy it.', options = [back, leave];
    if (cost != null) options.unshift({ label: short ? `${say} ${rivets(cost)}, and you have ${s.scrap}.` : `${say} ${rivets(cost)}.`, arm: aid, locked: short }, swap(`${own ? 'up:' : ''}gun:${aid}`));
    if (own && guns.equipped !== aid) { const w = lentTo(s, 'gun', aid, gunCount(`gun:${aid}`, guns)); options.unshift({ label: w ? `I’ll take it back from ${cap(w)}.` : 'I’ll carry it from now on.', carry: aid }); }
    return { text: !own ? c.arm.pitch : cost != null ? c.arm.better : c.arm.done, arm: aid, options };
  }
  if (at === 'join') {
    const d = joinDeal(c.id, s), w = c.join, no = { ...back, label: 'Maybe later.' };
    if (!d.founded) return { text: w.early, options: [back, leave] };
    if (!d.room) return { text: w.full, rider: c.id, options: [no, leave] };
    const options = [no, leave], short = s.scrap < d.cost, say = d.sorry ? 'I’m sorry. Take this and come back.' : d.left ? 'I’ll pay you instead.' : 'I’d like you to ride with me.';
    if (d.cost) options.unshift({ label: `${say} ${rivets(d.cost)}${short ? `, and you have ${s.scrap}` : ''}.`, hire: c.id, locked: short });
    else if (d.open) options.unshift({ label: 'I’d like you to ride with me.', hire: c.id });
    else if (d.trust) options.unshift({ label: `Then I’ll go on the hunt. Where are the ${QUARRY[prey].many.toLowerCase()}?`, hunt: true });
    return { text: d.owes ? 'You sent me away when I needed an operation. Somebody else paid for it, and I still owe them the money. If you pay that debt, I’ll come back.' : d.sorry ? w.sorry : d.left || !d.open ? w.held : w.pitch, rider: c.id, options };
  }
  if (at === 'hired') return { text: c.join.gone, rider: c.id, options: [{ label: 'I’ll lend you what you need.', end: true, ledger: 'crew' }, { label: 'I’ll see you on the road.', end: true }] };
  const pid = partWith(c.id), deal = pid && partDeal(pid, s);
  if (at === 'part') {
    if (deal.own) return { text: c.part.gone, part: pid, options: [back, leave] };
    const { open, cost, fuel } = deal, options = [back, leave];
    if (cost) options.unshift({ label: `${open ? 'Agreed.' : 'I’ll pay you instead.'} ${rivets(cost)}${s.scrap < cost ? `, and you have ${s.scrap}` : ''}.`, take: pid, locked: s.scrap < cost }, swap(`part:${pid}`));
    else if (fuel) options.unshift({ label: `I’ll give you ${fuel} fuel for it${s.fuel < fuel ? `, but I have only ${s.fuel}` : ''}.`, take: pid, locked: s.fuel < fuel });
    else if (open) options.unshift({ label: 'Thank you. I’ll take good care of it.', take: pid });
    else if (PARTS[pid].trust && c.test) options.unshift(word);
    return { text: open ? c.part.pitch : c.part.held, part: pid, options };
  }
  const options = c.ask.filter((_, i) => !asked.includes(i)).map(([label, say, since]) => ({ label, say: since && s.bosses?.[town] ? since : say, spend: c.ask.findIndex((q) => q[0] === label) }));
  if (c.id === elderOf(town).id && !asked.includes('people')) options.push(s.flags?.[town] ? { label: 'What has changed since the flag went up?', say: NOW[town][1], spend: 'people' } : { label: 'How are people doing here?', say: NEED[town][1], spend: 'people' }); // the main story
  if (c.test && !trusts(s, town)) options.push(word);
  const kept = (key) => !!s.stalls?.[c.id]?.hold?.[key]; // traded in here: it is on the shelf, under BARTER, not for sale a second time
  if (bout) options.unshift({ label: ASK, to: 'pit' });
  if (c.gear && !kept(`gear:${c.gear}`)) options.unshift({ label: s.gear.includes(c.gear) ? `About the ${GEAR[c.gear].name}.` : 'Do you have anything special?', to: 'gear' });
  if (pid && !deal.own) options.unshift({ label: c.part.ask, to: 'part' });
  if (c.join) options.unshift({ label: c.join.ask, to: 'join' });
  if (aid && !kept(`gun:${aid}`)) options.unshift({ label: own ? `About ${LOST[aid].name}.` : c.arm.ask, to: 'arm' });
  if (gid && !kept(`auto:${gid}`)) options.unshift({ label: lvl ? `About the ${gun.name}.` : c.gun.ask, to: 'gun' });
  if (mends) options.unshift(workAsk());
  options.unshift(...wants);
  options.unshift(...sells.filter(([b]) => !kept(`bike:${b.id}`)).map(([b, say]) => ({ label: had(b) || away(b) ? `About the ${b.name}.` : say.ask, to: `ride:${b.id}` })));
  return { text: line, options: [...options, leave] };
}

function GearPlate({ id, rpg }) {
  const g = GEAR[id], own = rpg.gear.includes(id), left = deedLeft(id, rpg), cost = gearPrice(id, rpg), deed = g.deed && DEEDS[g.deed[0]];
  return (
    <div className={`wl-gear ${own ? 'own' : ''}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true"><path d={g.glyph} /></svg>
      <div><b>{g.name}</b><span>{g.does}</span></div>
      <em>{own ? 'FITTED' : left ? <>{g.deed[1] - left}<small>/{g.deed[1]} {deed}</small></> : <>{cost}<small> rivets{cost < g.price ? `, was ${g.price}` : ''}</small></>}</em>
    </div>
  );
}

function BikePlate({ bike, rpg, own }) {
  const cost = bikePrice(bike, rpg), need = !own && partsOf(bike.id).length > 0;
  return (
    <div className={`wl-gear wl-bike ${own ? 'own' : ''} ${need ? 'needs' : ''}`} data-testid="bike-plate">
      <div><b>{bike.name}</b>{need ? <PartRows item={bike.id} rpg={rpg} /> : <span>{bike.tagline}</span>}</div>
      <BikeBars bike={bike} />
      <em>{own ? 'YOURS' : <>{cost}<small> rivets{cost < bike.price ? `, was ${bike.price}` : ''}</small></>}</em>
    </div>
  );
}

// the machine on the stand, and in the bars what the job you are looking at would add
function StandPlate({ id, up, all, then, onTurn }) {
  const b = getBike(id), go = (d) => (e) => { e.currentTarget.blur(); onTurn(d); }, more = then && then.cost !== null ? applyUpgrades(b, { ...up, [then.key]: then.lvl + 1 }) : null;
  return (
    <div className="wl-gear wl-bike wl-stand own" data-testid="stand-plate" data-bike={id}>
      <div><b>{b.name}</b>{all.length > 1 ? <p><button onClick={go(-1)} aria-label="The bike before">‹</button><small>{all.indexOf(id) + 1} of your {all.length}</small><button onClick={go(1)} aria-label="The next bike">›</button></p> : <span>{b.tagline}</span>}</div>
      <BikeBars bike={applyUpgrades(b, up)} then={more} />
    </div>
  );
}

// the picture, what it does, and the only thing a level changes: the wait
function GunPlate({ id, rpg, guns }) {
  const g = BIKE_GUNS[id], lvl = guns.mounts[id] || 0, cost = bikeGunPrice(id, lvl, rpg), full = lvl ? (g.more[lvl - 1] || 0) * gunCount(`auto:${id}`, guns) : g.price, need = !lvl && missing(id, rpg).length > 0;
  return (
    <div className={`wl-gear wl-gun ${lvl ? 'own' : ''} ${need ? 'needs' : ''}`} style={{ '--c': g.color }} data-testid="gun-plate">
      <img src={gunPic(`a:${id}`, Math.min(3, lvl + 1), 0.9)} alt="" draggable={false} />
      <div><b>{g.name}</b><span>{g.does}. It aims and fires by itself.</span>
        {need ? <PartRows item={id} rpg={rpg} /> : <ul>{g.cd.map((t, i) => <li key={t} className={i + 1 === lvl ? 'on' : i === lvl ? 'next' : ''}><small>MK{i + 1}</small>every {t} s</li>)}</ul>}</div>
      <em>{cost == null ? 'MK3' : <>{cost}<small> rivets{cost < full ? `, was ${full}` : ''}</small></>}</em>
    </div>
  );
}

// the same for a gun that goes in the hand: what it does is the point, a level makes it quicker
function ArmPlate({ id, rpg, guns }) {
  const g = LOST[id], lvl = guns.owned[id] || 0, cost = lostGunPrice(id, lvl, rpg), full = lvl ? (g.more[lvl - 1] || 0) * gunCount(`gun:${id}`, guns) : g.price, need = !lvl && missing(id, rpg).length > 0;
  return (
    <div className={`wl-gear wl-gun ${lvl ? 'own' : ''} ${need ? 'needs' : ''}`} style={{ '--c': g.color }} data-testid="arm-plate">
      <img src={gunPic(gunKind(id), Math.min(3, lvl + 1), 0.9)} alt="" draggable={false} />
      <div><b>{g.name}</b><span>{g.does}. {DAMAGE_TYPES[g.damageType].name.toLowerCase().replace(/^./, (c) => c.toUpperCase())}, carried in the hand.</span>
        {need ? <PartRows item={id} rpg={rpg} /> : <ul>{g.levels.map((l, i) => <li key={i} className={i + 1 === lvl ? 'on' : i === lvl ? 'next' : ''}><small>MK{i + 1}</small>every {l.cd} s</li>)}</ul>}</div>
      <em>{cost == null ? 'MK3' : <>{cost}<small> rivets{cost < full ? `, was ${full}` : ''}</small></>}</em>
    </div>
  );
}

// what they want hunted, how many of them it takes, and what it is good for
function PreyPlate({ kind, town }) {
  const q = QUARRY[kind];
  return (
    <div className="wl-gear wl-prey" data-testid="prey-plate">
      <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6V20M32 44V58M6 32H20M44 32H58M50 32a18 18 0 1 1-36 0 18 18 0 1 1 36 0M34 32a2 2 0 1 1-4 0 2 2 0 1 1 4 0" /></svg>
      <div><b>HUNT {q.many}</b><span>Hit more than half of them, and {cap(town)} trusts you. Then everything here is a quarter cheaper, and people give you things that strangers do not get.</span></div>
      <em>{needOf(kind)}<small> of {q.n}</small></em>
    </div>
  );
}

// a keeper's job in the town: what to do, and how it is won
function FavourPlate({ k }) {
  const j = jobOf(k);
  return <div className="wl-gear wl-prey" data-testid="favour-plate"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6V20M32 44V58M6 32H20M44 32H58M50 32a18 18 0 1 1-36 0 18 18 0 1 1 36 0" /></svg><div><b>{j.title}</b><span>{j.how}</span></div><em>{LIVES}<small> bites</small></em></div>;
}
// a fight that is good for a town's trust: outside the town, or two in its pit
function WayPlate({ w, town }) {
  return <div className="wl-gear wl-prey" data-testid="way-plate"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 54 19V45L32 58 10 45V19ZM22 24 42 42M42 24 22 42" /></svg><div><b>{w.title}</b><span>{w.by === 'pit' ? `A fight on foot, alone or with your crew. You can fight once after each ride. When you have won twice, ${cap(town)} trusts you.` : `A fight on foot. The riders who are with you fight beside you. If you win, ${cap(town)} trusts you.`}</span></div>{w.by === 'pit' && <em>{w.won}<small> of {WINS}</small></em>}</div>;
}
// something somebody here needs done on foot, and what they give you for it
const HARD = { easy: 'You are stronger than they are.', even: 'You are about equally strong.', hard: 'They are stronger than you are.' };
function WorkPlate({ w }) {
  return <div className="wl-gear wl-prey" data-testid="work-plate"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 54 19V45L32 58 10 45V19ZM22 24 42 42M42 24 22 42" /></svg><div><b>{w.title}</b><span>{w.ready ? `A fight on foot. The riders who are with you fight beside you. ${HARD[w.hard]} When you get there you can still turn back.` : 'You have to finish a ride first.'} You get: {prizeNames(w.prize)}.{w.rare ? ` ${relic(w.rare.key).text}` : ''}</span></div></div>;
}
// tonight in the pit: who against, how far up you are, and what it pays. side: pitSide.js
function BoutPlate({ p, rpg, side }) {
  const { at } = lifeOf(rpg), L = side?.mates || [], pay = payWith(p, L.length);
  return <div className="wl-gear wl-prey" data-testid="bout-plate"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 54 19V45L32 58 10 45V19ZM22 24 42 42M42 24 22 42" /></svg><div><b>{p.R.name}</b><span>{p.again ? 'You have won this one before.' : `Fight ${p.i + 1} of ${p.n} in this pit.`} A fight on foot, in turns. You are paid only if you win.{L.length ? ` ${whoWaits(L, side.foes.length, pay, p)}` : ''}{p.top ? ` For the last one you also get ${prizes(p.top)}.` : ''}{at < 0.7 ? ` You have ${Math.round(at * 100)}% of your life.` : ''}{L.filter((m) => m.a.hp < m.a.hpMax * 0.7).map((m) => ` ${cap(m.name)} has ${Math.round((100 * m.a.hp) / m.a.hpMax)}%${at < 0.7 ? '' : ' life'} left.`)}</span></div><em>{pay}<small> rivets</small></em></div>;
}
// and one on the road
const TAG = { purge: (c) => [c.n, 'riders'], assassin: (c) => (c.top ? ['TOP', c.top] : [1, 'rider']), delivery: () => ['NOT', 'last'], escort: (c) => [c.foes.length, 'after you'], duel: () => [1, 'against you'], milkrun: (c) => [c.foes?.length || 0, 'against you'] };
function RoadPlate({ c }) {
  const [n, of] = TAG[c.type](c);
  return <div className="wl-gear wl-prey" data-testid="road-plate"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={c.team ? SIGN.team : SIGN[c.type]} /></svg><div><b>{c.title}</b><span>{c.goal}. The road to {cap(SETTLEMENTS[c.road.dest].name)}, {c.road.km.toFixed(1)} km.</span></div><em>{n}<small> {of}</small></em></div>;
}

// who it is, how good they are, and what they want before they come along
function RiderPlate({ id, rpg }) {
  const r = RECRUITS[id], d = joinDeal(id, rpg), [, redraw] = useState(0);
  useEffect(() => { const t = setTimeout(() => { if (shoot([id])) redraw((n) => n + 1); }, 30); return () => clearTimeout(t); }, [id]);
  const wants = d.inCrew ? 'They are in your crew now.' : !d.room ? (d.needsLevel ? `Your crew is full. At level ${d.needsLevel} there is one more place.` : 'Your crew is full. Three riders are the most you can have.') : d.owes ? 'You let them go when they needed an operation, and somebody else paid for it.' : d.sorry ? 'They left your crew once.' : d.trust && !d.open ? `The town has to trust you first. To earn its trust, ${howTrust(r.town, 'here')}.` : d.left ? `First you have to ${DO[d.deed[0]](d.deed[1])}. So far: ${d.deed[1] - d.left}.` : 'Ready to join your crew.';
  return (
    <div className={`wl-gear wl-rider ${d.inCrew ? 'own' : ''}`} data-testid="rider-plate">
      <i>{face(id) && <img src={face(id)} alt="" draggable={false} />}</i>
      <div><b>{r.name}</b><span className="tag">{'★'.repeat(r.stars)}<s>{'★'.repeat(5 - r.stars)}</s> {r.tag}. Rides a {getBike(r.bike).name}.</span><span>{wants}</span></div>
      <em>{d.inCrew ? 'IN YOUR CREW' : !d.room ? null : d.cost ? <>{d.cost}<small> rivets{d.cost < d.full ? `, was ${d.full}` : ''}</small></> : d.open ? 'FREE' : null}</em>
    </div>
  );
}

// one part: whose it is, who is waiting for it, and what it takes
function PartPlate({ id, rpg, mine, guns }) {
  const p = PARTS[id], d = partDeal(id, rpg), w = wares(rpg, mine, guns.mounts, guns.owned).find((x) => x.id === p.for);
  return (
    <div className={`wl-gear wl-part ${d.own ? 'own' : ''}`} data-testid="part-plate">
      <Preview thing={`part:${id}`} name=""><PartIcon id={id} /></Preview>
      <div><b>{p.name}</b><span>{w.known ? `For ${w.name}. ${cap(w.who.name)} in ${cap(w.town)} is waiting for it` : 'A builder in one of the towns will need it'}</span></div>
      <em>{d.own ? 'YOURS' : p.seen ? (d.open ? 'FREE TO TAKE' : <small>guarded</small>) : d.left ? <>{p.deed[1] - d.left}<small>/{p.deed[1]} {DEEDS[p.deed[0]]}</small></> : d.cost ? <>{d.cost}<small> rivets{d.cost < d.full ? `, was ${d.full}` : ''}</small></> : d.fuel ? <>{d.fuel}<small> fuel</small></> : d.open ? 'A GIFT' : <small>only for friends of {cap(p.town)}</small>}</em>
    </div>
  );
}

export default function HubScreen({ hunting = false, met = null, onMet, rpg, setRpg, onExit, onBike, onRide, onHaul, onArena, onGarage, onBrawl, townId = 'ember', bikeId, name = 'EMBER FLAT', subtitle = 'A crossroads town living off road tolls and burned coffee.' }) {
  const mountRef = useRef(null);
  const hubRef = useRef(null);
  const [near, setNear] = useState(null), [bike, setBike] = useState(false), [loot, setLoot] = useState(null), [out, setOut] = useState(false);
  const [talk, setTalk] = useState(null); // { id, name, role, at, asked, line }
  const [shop, setShop] = useState(null), [look, setLook] = useState([]); // { id, name, role, put, back } the counter you are standing at; what you hold up in front of the mirror
  const [ledger, setLedger] = useState(null), [ours, setOurs] = useState(false); // the open page of the ledger; the card after planting a flag

  useEffect(() => {
    let raf, hub = null;
    const start = () => { // after the loading card has had a frame to show
    const arsenal = loadArsenal(), s = (rpg.crew || []).reduce((q, m) => handOver(q, m.id), talkHere()?.openWork(rpg, townId, (haulsHere()?.offers(rpg, townId) || []).map((q) => q.story.by)) || rpg), sold = leftWith(s).filter((q) => q.kind === 'bike'); if (s !== rpg) save(s);
    hub = new HubWorld(mountRef.current, townId, name, { bikeId, career: loadCareer(), weapon: gunModel(arsenal.owned[arsenal.equipped] ? arsenal.equipped : 'pistol'), gear: rpg.gear, auto: fittedBikeGun(arsenal), owned: [...loadCareer().bikes, ...sold.map((q) => q.id)], sold: sold.filter((q) => q.town === townId).map((q) => ({ id: q.id, who: q.who.id })), parts: rpg.parts, crew: rpg.crew, flag: !!rpg.flags?.[townId], banner: bannerIn(rpg, townId), standing: [...standing(rpg, townId), ...(haulsHere()?.strangers(rpg, townId) || []), ...moreHere(townId)], wounds: lifeOf(rpg).wounds });
    if (met && met.town === townId) { const n = hub.npcs.find((q) => q.id === (met.after ? met.after.id : met.stand ? tester(townId)?.id : met.id)); onMet?.(); if (n && met.sent) { before(hub, n); setSent({ n: { id: n.id, name: n.name, role: n.role }, page: met.page, put: met.put }); } else if (n) { before(hub, n); hub.locked = true; setPick(0); setTalk({ id: n.id, name: n.name, role: n.role, at: 'root', asked: [], line: met.after ? met.after.line : met.stand ? standAfter(townId, met.how) : pitAfter(townId, met) }); } } // out of the pit, and back in front of whoever sent you in
    hub.onMeet = (id) => { if (id === 'bike') leaveRef.current?.(); else if (id === 'loot' || hub.state.near?.id === id) openRef.current?.(); };
    hubRef.current = hub; if (hunting && canHunt(rpg)) startRef.current?.();
    window.__hub = hub;
    setReady(true);
    const poll = () => {
      setNear(hub.state.near); setBike(hub.state.bike); setLoot(hub.state.loot);
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    };
    let gone = false; const wait = setTimeout(() => Promise.all([loadHauls().catch(() => null), loadTalk().catch(() => null)]).then(() => { if (!gone) start(); }), 60); // who else stands here depends on what they are asking for
    return () => {
      gone = true; clearTimeout(wait); cancelAnimationFrame(raf);
      hub?.dispose(); hubRef.current = null;
      if (window.__hub === hub) window.__hub = null;
    };
  }, [townId]);

  const [hunt, setHunt] = useState(null), [dark, setDark] = useState(false), startRef = useRef(null);
  const prey = quarryOf(townId), game = canHunt(rpg, townId), [round, setRound] = useState(0), [from, setFrom] = useState(null); // from: who sent you, and what you were talking about
  const cut = (fn) => { setDark(true); setTimeout(() => { fn(); setTimeout(() => setDark(false), 120); }, 260); }; // a blink between the two views
  const begin = () => { const hub = hubRef.current; if (!hub || hub.locked || out || !game) return; play('pick'); hub.locked = true; cut(() => { if (hub.disposed) return; setHunt(hub.startHunt(prey)); }); };
  startRef.current = () => { const hub = hubRef.current; setHunt(hub.startHunt(prey)); };
  const stalk = () => { // straight from the dialogue
    const hub = hubRef.current; if (!hub || out || dark || !game) return; play('pick'); setFrom({ ...talk, at: talk.at === 'test' ? talk.via || 'root' : talk.at });
    cut(() => { if (hub.disposed) return; setTalk(null); setHunt(hub.startHunt(prey)); });
  };
  const again = () => cut(() => { const hub = hubRef.current; if (!hub || hub.disposed) return; const h = hub.startHunt(prey); h.begin(); setRound((n) => n + 1); setHunt(h); });
  const endHunt = () => cut(() => { // back to where you were, and to whoever you were talking to
    const hub = hubRef.current; hub?.stopHunt(); setHunt(null); if (!from || !hub) return;
    hub.locked = true; setPick(0); setTalk({ ...from, line: personOf(townId, from.id)?.again }); setFrom(null);
  });
  // ---- a job for whoever guards a part: a blink, and you are at it; another, and you are back in front of them
  const [favour, setFavour] = useState(null); // { game, who, n }
  const oblige = (k) => { const hub = hubRef.current; if (!hub || out || dark) return; play('pick'); const who = { id: talk.id, name: talk.name, role: talk.role }; cut(() => { if (hub.disposed) return; setTalk(null); const game = hub.startFavour(k); setFavour({ game, who, k }); }); };
  const obliged = (won) => { const { who: n, k } = favour; if (won) save({ ...rpg, favours: { ...rpg.favours, [k.part]: 1 } }); cut(() => { const hub = hubRef.current; if (!hub || hub.disposed) return; hub.stopFavour(); hub.locked = true; setFavour(null); setPick(0); setTalk({ ...n, at: won ? 'root' : 'lost', asked: [], line: personOf(townId, n.id).again }); }); };
  const rideNow = (job) => { if (out || dark || !onRide) return; play('launch'); if (job.key && !rpg.asked?.[job.key]) save({ ...rpg, asked: { ...rpg.asked, [job.key]: 1 } }); setOut(true); setTimeout(() => onRide(job.road, job), 420); }; // straight from the talk onto the road
  const [ready, setReady] = useState(false), openRef = useRef(null), leaveRef = useRef(null);
  const kit = useMemo(grunge, []);
  const [pick, setPick] = useState(0), [mine, setMine] = useState(() => loadCareer().bikes), [copying, setCopying] = useState(false), [guns, setGuns] = useState(loadArsenal);
  const side = useMemo(() => (talk?.at === 'pit' && pitOf(rpg, townId)?.ready ? pitWith(rpg, townId, { bikeId, arsenal: guns, career: { bikes: mine, extra: loadCareer().extra } }) : null), [talk?.at, townId, rpg, guns, mine, bikeId]);
  const who = talk ? personOf(townId, talk.id) : null, node = talk ? scene(townId, who, talk, rpg, mine, guns, bikeId, side) : null;
  const save = (s) => { saveRpg(s); setRpg(s); };

  const open = () => {
    const hub = hubRef.current, n = hub?.state.near;
    if (!hub || hub.locked) return;
    const k = !n && hub.state.loot && hub.npcs.find((q) => q.id === `keep-${hub.state.loot}`); if (k) { play('pick'); hub.locked = true; speak({ id: k.id, name: k.name, role: k.role }); return; }
    if (n?.id === COPIER.id) { if (hub.copier.walk()) return; play('pick'); hub.locked = true; hub.keys = {}; setCopying(true); return; } // it stands there like a person, but there is nobody to talk to
    if (!n) { if (hub.state.loot) { play('pick'); hub.locked = true; setPick(0); setTalk({ id: 'loot', name: 'SOMETHING LYING HERE', role: 'it belongs to nobody', at: 'found', part: hub.state.loot, asked: [] }); } return; }
    play('pick'); hub.locked = true; speak(n);
  };
  const speak = (n) => {
    setPick(0); const c = personOf(townId, n.id); setTalk({ ...n, at: 'root', asked: [], line: haulsHere()?.afterwards(rpg, n.id) || (!rpg.met[n.id] ? c.hi : c.end && rpg.bosses?.bitomer ? c.end : c.again) }); // whoever was in one of your long hauls knows you, even if you have never been to their town
    if (!rpg.met[n.id]) save({ ...rpg, met: { ...rpg.met, [n.id]: 1 } });
  };
  const ride = () => { if (out || !hubRef.current || hubRef.current.locked) return; play('launch'); hubRef.current.locked = true; setOut(true); setTimeout(onExit, 420); }; // on the bike and back to the map
  const garage = () => { if (out || !onGarage || !hubRef.current || hubRef.current.locked) return; play('pick'); hubRef.current.locked = true; setOut(true); setTimeout(onGarage, 240); }; // bike, guns and clothes, and back into this town
  openRef.current = open; leaveRef.current = ride;
  const close = (page = null) => {
    play('back'); const gone = (talk?.at === 'hired' || (talk?.at === 'done' && personPower(talk.id)?.lead)) && talk.id; setTalk(null);
    if (gone) cut(() => { const hub = hubRef.current; if (hub && !hub.disposed) leaves(hub, gone); }); // the lens blinks, and the spot is empty
    if (page) openBook(page); else hubRef.current.locked = false;
  };
  const openBook = (page) => { hubRef.current.locked = true; setLedger(page); }, shutBook = () => { play('back'); setLedger(null); hubRef.current.locked = false; };
  const ready4 = canPlant(rpg) && rpg.location === townId, plant = () => { // the reason you came
    const hub = hubRef.current, s = ready4 && plantFlag(rpg); if (!s || !hub || hub.locked || out) return;
    play('launch'); hub.locked = true; save(s); setOurs(true); growFlag(hub).catch((e) => console.warn('no flag to grow', e));
  }, planted = () => { play('pick'); setOurs(false); hubRef.current.locked = false; };
  const arena = arenaState(rpg, townId), inside = onArena && arena.state !== 'shut', hush = quiet(rpg, townId), [pit, setPit] = useState(false), [how, setHow] = useState(false); // the arena, once every road here is won
  const first = inside && arena.state === 'open' && !rpg.flags[townId], opens = legsInto(townId).filter((l) => rpg.flags[l.from]).map((l) => cap(l.from)); // first: nothing in this town matters more; opens: roads that are ours at both ends once this flag is up
  const gate = () => { const hub = hubRef.current; if (!inside || !hub || hub.locked || out) return; play('pick'); hub.locked = true; setPit(true); }, fight = () => { play('launch'); setPit(false); setOut(true); setTimeout(() => onArena(townId), 420); };
  const [points, setPoints] = useState(toSpend); useEffect(() => { setPoints(toSpend(rpg.xp)); }, [rpg.xp]); // for the healer: the tag hangs over them for as long as you could learn something
  const goal = useMemo(() => goalOf(rpg), [rpg, guns, mine, points]);
  const choose = (opt) => {
    if (!opt) return;
    if (opt.locked) { play('back'); return; }
    if (opt.end) { close(opt.ledger); return; }
    if (opt.hunt) { stalk(); return; }
    if (opt.favour) { oblige(opt.favour); return; }
    if (opt.road) { rideNow(opt.road); return; }
    if (opt.haul) { if (out || dark) return; play('launch'); setOut(true); setTimeout(() => onHaul(opt.haul), 420); return; }
    if (opt.to === 'pit') fetchPit().catch(() => {});
    if ((opt.to === 'test' && STANDS.includes(townId)) || opt.to === 'help') fetchRoad().catch(() => {});
    if (opt.to === 'help') { const j = jobWith(rpg, townId, talk.id); if (j?.ready && !j.told) save(hear(rpg, j)); } // from now on it’s in the list of missions
    if (opt.collect) { const r = collect(rpg, townId, talk.id); if (!r.took.length) { play('back'); return; } play('launch'); save(r.state); setPick(0); setTalk({ ...talk, at: 'root', line: keptBy(r.state, townId, talk.id).length ? 'Take as much as you can carry. I’ll keep the rest for you.' : 'Here you are. That is all of it.' }); return; }
    if (opt.stand || opt.job || opt.mast) { if (out || dark) return; play('launch'); setOut(true); Promise.all([fetchRoad(), new Promise((r) => setTimeout(r, 420))]).then(() => { const n = opt.mast ? toMast(rpg) : opt.job ? goJob(rpg, townId, opt.job) : goStand(rpg, townId); if (!n) return; if (opt.mast) saveRpg(n); setRpg(n); }, async () => { if (await renew('townvisit')) return; setOut(false); setTalk((q) => q && { ...q, at: 'root', line: 'I can’t show it to you now. Check your connection, and then ask me again.' }); }); return; }
    if (opt.brawl) { if (out || dark || !onBrawl) return; play('launch'); setOut(true); Promise.all([fetchPit(), new Promise((r) => setTimeout(r, 420))]).then(() => onBrawl(opt.brawl === 'alone'), async () => { if (await renew('townvisit')) return; setOut(false); setTalk((q) => q && { ...q, at: 'root', line: 'The gate doesn’t open. Check your connection, and then ask me again.' }); }); return; }
    if (opt.heal) { mend(); return; }
    if (opt.operate) { const s = !out && operate(rpg, opt.operate, townId); if (!s) { play('back'); return; } play('launch'); save(s); setPick(0); setTalk({ ...talk, at: `up:${opt.operate}` }); return; }
    if (opt.learn) { if (!learn(opt.learn)) { play('back'); return; } play('launch'); setPoints(toSpend()); setTalk({ ...talk, learned: opt.learn }); return; } // stays on the page: whoever has points for two takes two
    if (opt.tune) { const r = buyUpgrade(opt.tune.key, opt.tune.bike, rpg); if (!r) { play('back'); return; } play('launch'); save(r.rpg); if (opt.tune.bike === bikeId) hubRef.current.tuned(); setTalk({ ...talk, fixed: opt.tune.key }); return; } // you can stand there and have all of it done
    if (opt.enlist) { play('launch'); save(joinIn(rpg, opt.enlist)); setPick(0); setTalk({ ...talk, at: 'job' }); return; }
    if (opt.meet) { const l = POWERS[opt.meet].lead; play('pick'); setPick(0); setTalk({ id: boId(opt.meet), name: l.name, role: l.role, at: 'root', asked: [], line: l.text }); return; }
    if (opt.fate) { const [p, how] = opt.fate, s = fatePower(rpg, p, how); if (!s) return; play(how === 'kill' ? 'back' : 'launch'); save(s); setPick(0); setTalk({ ...talk, at: how === 'tea' ? 'tea' : 'done' }); return; }
    if (opt.fork) { const [p, n] = opt.fork, s = forkPower(rpg, p, n); if (!s) return; play('launch'); save(s); setPick(0); setTalk({ ...talk, at: 'root', line: POWERS[p].fork.opts[n].say }); return; }
    if (opt.settle) { const [p, how] = opt.settle, s = settlePower(rpg, p, how); if (!s) return; play('launch'); save(s); setPick(0); setTalk({ ...talk, at: 'over', line: `${POWERS[p].ends[how].say} ${LETTERS[IDS.filter((q) => isGone(s, q)).length - 1]}` }); return; }
    if (opt.ask) { play('pick'); save({ ...rpg, asked: { ...rpg.asked, [opt.ask]: 1 } }); close(); return; }
    setPick(0);
    if (opt.take) { const s = takePart(rpg, opt.take); if (!s) return; play('launch'); save(s); if (talk.at === 'found' || keeperOf(talk.id)) hubRef.current.takeLoot(); if (keeperOf(talk.id)) setTalk({ ...talk, took: true }); return; }
    if (opt.buy) { const s = buyGear(rpg, opt.buy); if (!s) return; play('launch'); save(s); hubRef.current.gear(s.gear); return; }
    if (opt.barter) { trade(talk, opt.barter === true ? null : opt.barter); return; }
    if (opt.hire) { const s = hireRider(rpg, opt.hire); if (!s) return; play('launch'); save(handOver(s, opt.hire)); for (const l of hubRef.current.lots) if (l.who === opt.hire) l.who = TOWNSFOLK[townId].elder.id; setTalk((t) => ({ ...t, at: 'hired' })); return; }
    if (opt.arm || opt.carry) { // in your hand, and on your back when you ride out
      let a; if (opt.carry) { a = equipWeapon(opt.carry); const s = a && takeBack(rpg, 'gun', opt.carry, a); if (s && s !== rpg) save(s); } else { const r = buyLostGun(opt.arm, rpg); if (!r) return; a = r.arsenal; save(r.rpg); }
      if (a) { play('launch'); setGuns({ ...a }); } return;
    }
    if (opt.gun || opt.fit) { // on the bike while you watch
      let a; if (opt.fit) { a = fitBikeGun(opt.fit); const s = a && takeBack(rpg, 'mount', opt.fit, a); if (s && s !== rpg) save(s); } else { const r = buyBikeGun(opt.gun, rpg); if (!r) return; a = r.arsenal; save(r.rpg); }
      play('launch'); setGuns(a); hubRef.current.auto(fittedBikeGun(a)); return;
    }
    if (opt.ride) { // paid in scrap, and it is the one you leave on
      const cost = bikePrice(opt.ride, rpg); if (rpg.scrap < cost || mine.includes(opt.ride.id) || missing(opt.ride.id, rpg).length) return;
      play('launch'); setMine(grantBike(opt.ride.id).bikes); save({ ...rpg, scrap: rpg.scrap - cost }); onBike?.(opt.ride.id); hubRef.current.ride(opt.ride.id); return;
    }
    play('move');
    if (opt.say) setTalk((t) => ({ ...t, at: 'root', asked: [...t.asked, opt.spend], line: opt.say }));
    else setTalk((t) => ({ ...t, at: opt.to, via: t.at, learned: null, fixed: null }));
  };

  const [sent, setSent] = useState(null); useEffect(() => { // out of the garage, and straight to what you came for
    if (!sent || !ready) return; setSent(null); if (sent.put) { trade(sent.n, sent.put); return; } play('pick'); hubRef.current.locked = true; speak(sent.n); if (sent.page) setTalk((t) => ({ ...t, at: sent.page }));
  }, [sent, ready]);
  const turn = (d) => { const l = node?.stand?.all || []; if (l.length < 2) return; play('move'); setTalk({ ...talk, on: l[(l.indexOf(node.stand.id) + d + l.length) % l.length], fixed: null }); }; // the next of your machines onto the stand
  const beds = waitingFor(rpg); useEffect(() => { if (ready) hubRef.current?.tag(healerOf(townId)?.id, beds.length ? '+' : points); }, [points, ready, beds.length]); // somebody of yours needs an operation: that comes first
  useEffect(() => { if (ready && talkHere()) hubRef.current?.sign(jobsIn(rpg, townId).filter((j) => j.ready).map((j) => j.who.id)); }, [rpg.road, rpg.legsRidden, ready, townId]); // who needs somebody for a fight now
  // ---- patched up: one press, whether you are talking or just standing there
  const [care, setCare] = useState(false), hurt = ails(rpg), medic = near && folkOf(townId, near.id)?.heals && hurt, dear = medic && !heal(rpg, townId); // dear: not enough scrap
  const mend = () => { const hub = hubRef.current, s = hub && !out && heal(rpg, townId); if (!s) { play('back'); return; } play('launch'); const n = talk || near; save({ ...s, met: { ...s.met, [n.id]: 1 } }); hub.locked = true; setPick(0); setTalk({ id: n.id, name: n.name, role: n.role, at: 'healed', asked: [] }); };
  const patch = () => { const hub = hubRef.current; if (!hub || hub.locked || out) return; play('pick'); hub.locked = true; hub.keys = {}; setCare(true); };
  // ---- barter: what is on your back while you look at it comes off again if you do not take it
  const trade = (n, put = null) => {
    const hub = hubRef.current; if (!hub || out || (hub.locked && !talk)) return; play('pick'); hub.locked = true; hub.lift = 0.3; hub.closer = true; hub.keys = {};
    setShop({ id: n.id, name: n.name, role: n.role, put, back: talk }); if (!rpg.met[n.id]) save({ ...rpg, met: { ...rpg.met, [n.id]: 1 } }); // you have seen the shelf, so you know the prices
  };
  const unshop = (talks) => {
    const hub = hubRef.current, n = shop; setShop(null); setLook([]); hub.lift = 0; hub.closer = false;
    if (talks) { play('pick'); if (n.back) setTalk({ ...n.back, at: 'root' }); else speak(n); setPick(0); } else { play('back'); setTalk(null); hub.locked = false; }
  };
  const copied = (r) => { setGuns(r.arsenal); save(r.rpg); }, uncopy = (lend) => { setCopying(false); if (lend === true) { play('pick'); openBook('crew'); } else { play('back'); hubRef.current.locked = false; } };
  const ctx = useMemo(() => ({ arsenal: guns, career: { bikes: mine, extra: loadCareer().extra }, style: loadStyle(), bikeId }), [guns, mine, bikeId, rpg]);
  const traded = (r) => { // everything changes hands at once, and onto the bike while you watch
    const hub = hubRef.current, a = r.arsenal, was = JSON.stringify(fittedBikeGun(guns)), geared = r.rpg.gear.join() !== rpg.gear.join(), bikes = (l) => l.filter((q) => q.kind === 'bike');
    saveArsenal(a); setGuns(a); { const { bikes: b, extra } = r.career; saveCareer({ ...loadCareer(), bikes: b, ...(extra && { extra }) }); if (b.join() !== mine.join()) setMine(b); } saveStyle(r.style); save(r.rpg);
    if (JSON.stringify(fittedBikeGun(a)) !== was) hub.auto(fittedBikeGun(a)); if (geared) hub.gear(r.rpg.gear); if (r.ride && (r.ride !== bikeId || bikes(r.got).length)) { onBike?.(r.ride); hub.ride(r.ride); } for (const q of bikes(r.got)) { hub.unlot(q.id); const w = leftWith(r.rpg).find((l) => l.key === `bike:${q.id}` && l.town === townId); if (w) hub.lot(q.id, w.who.id); } for (const q of bikes(r.gone)) hub.lot(q.id, shop.id); // sold: it stays right here, and so does the next one of a kind
    play(r.got.some((q) => !['good', 'scrap'].includes(q.kind)) ? 'launch' : 'pick');
  };
  const was = useRef(null);
  useEffect(() => { const hub = hubRef.current; if (!hub?.player) return; const want = look.reduce((a, id) => putOn(a, id), loadStyle()), key = JSON.stringify([want.suit || null, want.lid || null, want.wear || {}]); if (was.current == null || was.current === key) { was.current = key; return; } was.current = key; hub.redress(playerLook(want)); }, [look.join(), shop, rpg]);
  const marks = JSON.stringify(lifeOf(rpg).wounds); useEffect(() => { const hub = hubRef.current; if (hub?.player && JSON.stringify(hub.wounds) !== marks) hub.hurt(JSON.parse(marks)); }, [marks]); // patched up: watch them close

  const keys = useRef(null); // one listener, always the latest state
  keys.current = (e) => {
    if (e.repeat || !hubRef.current || out || hunt || favour || dark || ledger || pit || how || shop || copying || care) return;
    if (ours) { if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') { e.preventDefault(); planted(); } return; }
    if (!talk && ready4 && e.key.toLowerCase() === 'f') { plant(); return; }
    if (!talk && (e.key.toLowerCase() === 'l' || e.key.toLowerCase() === 'p')) { play('pick'); openBook('missions'); return; }
    if (e.key.toLowerCase() === 't' && (talk ? deals(talk) : near && deals(near))) { trade(talk || near); return; }
    if (!talk && e.key.toLowerCase() === 'c') { garage(); return; }
    if (!talk && e.key.toLowerCase() === 'h') { begin(); return; }
    if (!talk && e.key.toLowerCase() === 'b') { gate(); return; }
    if (!talk && e.key.toLowerCase() === 'r') { if (medic) mend(); else patch(); return; }
    if (e.key === 'Escape') { if (talk) close(); else { play('back'); onExit(); } return; }
    if (!talk) { if (e.key.toLowerCase() === 'e' || (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible'))) { if (near || loot) open(); else if (bike) ride(); } return; }
    const o = node.options, sells = deals(talk), n = o.length + (sells ? 1 : 0); // one step past the last answer: the BARTER plate
    if (o[+e.key - 1]) choose(o[+e.key - 1]);
    else if (node.stand && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'd')) turn(e.key === 'ArrowLeft' || e.key === 'a' ? -1 : 1);
    else if (e.key === 'ArrowDown' || e.key === 's') { play('move'); setPick((pick + 1) % n); }
    else if (e.key === 'ArrowUp' || e.key === 'w') { play('move'); setPick((pick + n - 1) % n); }
    else if (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible')) { e.preventDefault(); if (o[pick]) choose(o[pick]); else if (sells) trade(talk); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  const busy = talk || shop || favour || copying;
  return (
    <div className={`mm wl town ${ready ? 'ready' : ''} ${out || dark ? 'out' : ''} ${hunt || favour ? 'hunting' : ''} ${shop || copying ? 'trading' : ''}`} style={kit.vars}>
      <div className="wl-view" ref={mountRef} />
      <div className="wl-grade" /><div className="mm-grain" />

      <header className="wl-sign">
        <button className="mm-back" onClick={(e) => { e.currentTarget.blur(); play('back'); onExit(); }} data-testid="town-exit"><i>‹</i> MAP</button>
        <h1 className="mm-title">{name}</h1><p>{subtitle}</p>{bannerIn(rpg, townId) && !busy && !hunt && !ours && <p className="wl-held" data-testid="held"><img src={bannerArt(bannerIn(rpg, townId))} alt="" />{POWERS[bannerIn(rpg, townId)].name} hold this town</p>}{!rpg.flags[townId] && !busy && !hunt && !ours && <Ways f={flagState(rpg, townId)} words onAsk={() => { const hub = hubRef.current; if (!hub || hub.locked || out) return; hub.locked = true; setHow(true); }} />}{!busy && !hunt && !ours && hush && <p className="wl-shut" data-testid="arena-shut">{hush}</p>}
        {!busy && !hunt && !ours && goal && (goal.pinned || goal.here) && !ready4 && !(first && goal.step.key === 'arena') && <button className={`wl-next ${goal.pinned ? 'pinned' : ''}`} onClick={(e) => { e.currentTarget.blur(); if (hubRef.current?.locked) return; if (goal.here && goal.step.key === 'arena' && inside) { gate(); return; } play('pick'); openBook('missions'); }} data-testid="next-step"><b>{goal.pinned ? 'PINNED' : 'NEXT'}</b><span><strong>{goal.mission.name}</strong>{goal.step.text}</span></button>}
      </header>

      {favour && <FavourView game={favour.game} keeper={favour.k} onDone={obliged} />}
      {hunt && <HuntView key={round} hunt={hunt} rpg={rpg} setRpg={setRpg} town={name} townId={townId} onAgain={again} onDone={endHunt} />}
      {ready4 && !busy && !hunt && !out && !ours && <button className="wl-plant" onClick={(e) => { e.currentTarget.blur(); plant(); }} data-testid="plant"><img src={flagArt()} alt="" draggable={false} /><span><b>PLANT THE FLAG</b>{arena.boss ? `${arena.boss.name} is beaten.` : 'Every road is won.'} <i>The people who guard it are waiting for you.</i></span></button>}
      {first && !busy && !hunt && !out && !ours && <button className="wl-plant pit" onClick={(e) => { e.currentTarget.blur(); gate(); }} data-testid="arena-open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={GATE} /></svg><span><b>{CHALLENGE}</b>{arena.boss.name} is waiting. {chances(rpg, townId)}</span></button>}
      {ours && (
        <div className="hunt-card wl-ours" data-testid="ours">
          <img src={flagArt()} alt="" draggable={false} />
          <div><h2>{name} IS OURS</h2><p>The mettacap is planted next to the fire, and the first people have sat down around it.</p><p data-testid="ours-net">{joinLine(rpg, townId)}</p>
            <p className="gives">Fuel and the healer are free here now, everything is a quarter cheaper, and the town gives you 3 rivets for every ride you finish. That makes {flagCount(rpg)} of {TOWNS_ALL()} towns.</p>{opens.length > 0 && <p className="gives" data-testid="fast-news">The {opens.length > 1 ? 'roads' : 'road'} to {both(opens)} {opens.length > 1 ? 'are' : 'is'} ours at both ends. You can use FAST TRAVEL on the map there, without a race.</p>}</div>
          <button className="mm-start" onClick={(e) => { e.currentTarget.blur(); planted(); }} data-testid="ours-close"><span>CONTINUE</span></button>
        </div>
      )}
      {!busy && !hunt && !out && !ours && (
        <button className={`wl-hunt ${game ? '' : 'spent'}`} disabled={!game} onClick={(e) => { e.currentTarget.blur(); begin(); }} data-testid="hunt-open"><b>{game ? `HUNT ${QUARRY[prey].many}` : 'NO ANIMALS LEFT'}</b><span>{!game ? 'they return after your next ride' : trusts(rpg, townId) ? `pays ${rivets(QUARRY[prey].pay)} each` : paysHunt(rpg) ? `pays ${rivets(QUARRY[prey].pay)} each, and earns trust` : 'to earn the town’s trust'}</span></button>
      )}
      {!busy && !hunt && !out && !ours && inside && !first && <button className={`wl-arena ${arena.state}`} onClick={(e) => { e.currentTarget.blur(); gate(); }} data-testid="arena-open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={GATE} /></svg><b>{arena.state === 'open' ? CHALLENGE : 'ARENA'}</b><small>{arena.state === 'open' ? `${arena.boss.name} is in there` : `${arena.boss.name} is beaten`}</small></button>}

      {!busy && !hunt && !ours && near && <div className="wl-near"><button className="wl-talk" onClick={(e) => { e.currentTarget.blur(); open(); }} data-testid="talk"><b>{near.id === COPIER.id ? 'USE THE' : 'TALK TO'} {near.name}</b><span>{beds.length > 0 && near.id === healerOf(townId)?.id ? `can operate on ${beds.length > 2 ? 'your riders' : both(beds.map((m) => m.name))}` : near.role}</span>{near.id === healerOf(townId)?.id && <PointsTag n={points} />}</button>{medic && <button className="wl-trade wl-heal" disabled={dear} onClick={(e) => { e.currentTarget.blur(); mend(); }} data-testid="heal"><b>HEAL</b><span>{healLabel(rpg, townId)}</span></button>}{deals(near) && <button className="wl-trade" onClick={(e) => { e.currentTarget.blur(); trade(near); }} data-testid="barter-open"><b>BARTER</b><span>trade goods and rivets</span></button>}</div>}

      {!busy && !hunt && !ours && !near && loot && !out && <button className="wl-talk" onClick={(e) => { e.currentTarget.blur(); open(); }} data-testid="loot"><b>SOMETHING LYING HERE</b><span>have a look at it</span></button>}

      {!busy && !hunt && !ours && !near && !loot && bike && !out && <button className="wl-talk" onClick={(e) => { e.currentTarget.blur(); ride(); }} data-testid="mount"><b>GET ON THE BIKE</b><span>back to the map</span></button>}

      {shop && <Barter key={shop.id} person={shop} town={townId} rpg={rpg} ctx={ctx} put={shop.put} onStrike={traded} onLook={setLook} onTalk={() => unshop(true)} onClose={() => unshop(false)} />}

      {copying && <Copier hub={hubRef.current} rpg={rpg} ctx={ctx} onMade={copied} onLend={() => uncopy(true)} onClose={() => uncopy()} />}

      {talk && !shop && node && (
        <div className="wl-dlg">
          <div className="wl-who"><b>{talk.name}</b><span>{talk.role}</span></div>{deals(talk) && <button className={`wl-tobarter ${pick >= node.options.length ? 'on' : ''}`} onPointerEnter={() => setPick(node.options.length)} onClick={(e) => { e.currentTarget.blur(); trade(talk); }} data-testid="talk-barter">BARTER</button>}
          <p className="wl-says">{node.text}</p>
          {node.stand && <StandPlate {...node.stand} then={node.options[pick]?.work} onTurn={turn} />}
          {node.skills && !node.skills.all && <Purse {...node.skills} xp={rpg.xp} />}
          {node.part && <PartPlate id={node.part} rpg={rpg} mine={mine} guns={guns} />}
          {node.plate && <FavourPlate k={node.plate} />}
          {node.contract && <RoadPlate c={node.contract} />}
          {node.prey && <PreyPlate kind={node.prey} town={townId} />}
          {node.bout && <BoutPlate p={node.bout} rpg={rpg} side={node.side} />}
          {node.haul && <Bill H={haulsHere()} q={node.haul} s={rpg} slim bike={bikeId} />}
          {node.way && <WayPlate w={node.way} town={townId} />}{node.work && <WorkPlate w={node.work} />}
          {node.gear && <GearPlate id={node.gear} rpg={rpg} />}
          {node.arm && <ArmPlate id={node.arm} rpg={rpg} guns={guns} />}
          {node.rider && <RiderPlate id={node.rider} rpg={rpg} />}
          {(node.op || node.up) && <OpPlate op={node.op} up={node.up} />}
          {node.gun && <GunPlate id={node.gun} rpg={rpg} guns={guns} />}
          {node.bike && <BikePlate bike={node.bike} rpg={rpg} own={mine.includes(node.bike.id)} />}
          {node.options.map((o, i) => (
            <button key={o.label} className={`wl-opt ${o.locked ? 'locked' : ''} ${pick === i ? 'on' : ''}`} onPointerEnter={() => setPick(i)} onClick={(e) => { e.currentTarget.blur(); choose(o); }}><i>{i + 1}</i>{o.skill ? <SkillLine s={o.skill} /> : o.work ? <WorkLine name={o.label} w={o.work} /> : o.label}</button>
          ))}
        </div>
      )}

      {care && <Patch s={rpg} town={townId} save={save} onClose={() => { setCare(false); hubRef.current.locked = false; }} />}
      {how && <HowOurs rpg={rpg} town={townId} onClose={() => { setHow(false); hubRef.current.locked = false; }} />}
      {pit && <Arena rpg={rpg} town={townId} onFight={fight} onClose={() => { setPit(false); hubRef.current.locked = false; }} />}
      {ledger && <Ledger rpg={rpg} save={save} tab={ledger} back="TOWN" onTab={setLedger} onClose={shutBook} />}
      <div className="mm-black" /><LoadTip at="town" hold={false} ready={ready} title={name} image={`town-${rpg.location}`} />
      {!busy && !hunt && !ours && <div className="wl-books">{!out && <LifeChip s={rpg} onOpen={(e) => { e.currentTarget.blur(); patch(); }} />}{onGarage && <button className="wl-book" onClick={(e) => { e.currentTarget.blur(); garage(); }} data-testid="town-garage">GARAGE<span>bike, guns, clothes</span></button>}<button className="wl-book" onClick={(e) => { e.currentTarget.blur(); if (hubRef.current?.locked) return; play('pick'); openBook('missions'); }} data-testid="ledger-open">LEDGER<span>missions, bag, crew</span></button></div>}
      {!busy && !hunt && !ours && <footer className="mm-keys wl-keys"><span className="mm-key"><b>WASD</b>or click to walk</span><span className="mm-key"><b>E</b>Talk, or get on your bike</span><span className="mm-key"><b>T</b>Barter</span><span className="mm-key"><b>R</b>Heal</span>{ready4 && <span className="mm-key"><b>F</b>Plant the flag</span>}<span className="mm-key"><b>H</b>Hunt</span>{inside && <span className="mm-key"><b>B</b>Arena</span>}<span className="mm-key"><b>L</b>Ledger</span>{onGarage && <span className="mm-key"><b>C</b>Garage</span>}<span className="mm-key"><b>ESC</b>Map</span></footer>}
    </div>
  );
}
