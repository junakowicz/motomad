import { SETTLEMENTS } from '../rpg.js';
import { GOODS } from '../goods.js';
import { PITS, inWords } from './ladder.js';
import { pitOf } from './purse.js';

// What the three who run a pit say about it, and what the ledger does.
//   tell[i]   the fight that is on, once it is its turn     again   all four are won
//   wait      you have fought since you last rode           won, top, lost, left   back in front of them
//   both      you may bring your riders, or not           ash       what is said instead when Foreman Ash rides with you now
export const ASK = 'Is there a fight tonight?';
const SAY = {
  ember: {
    tell: [
      'There is. We’ve got a pit behind the old bus, and people pay to watch. Tonight it’s three coyotes from the hills. You go in on foot, with your gun and whatever’s in your bag. They’ll all come for you at once, so put your back to something.',
      'They liked you, so this one is harder. The big old one the others follow, and two of his. He’s been shot before and it only made him careful. He bites twice as hard.',
      'Two Redline riders want to earn some scrap, Fuse and Double Shift. These two shoot back. Get behind something low, and don’t let Double Shift get close to you.',
      'That leaves the Doorman. He looks after the gate, and nobody’s ever got past him. He fires one straight up, and it comes down where you were standing. So don’t be there any more.',
    ],
    both: 'Your riders can go in with you. Then I put more in there too, so it stays a fight.',
    again: 'You’ve beaten everything we had. I can still put something in there with you, but people know how it ends now, so it pays less.', wait: 'Not twice in a row, you’d fall over. Ride somewhere and come back, and I’ll have it ready.',
    won: 'That was good. Here’s your money. Come back when you’ve been somewhere, and we’ll do another one.', top: 'Nobody’s ever done that. He wants to shake your hand when he can move his again. This is from me, on top of the money.', lost: 'There you are. You were out for an hour. I can’t pay you for that one, but you can try it again when you’ve been somewhere.', left: 'You walked out. You’re allowed to, but nobody pays for it. Try it again when you’ve been somewhere.',
  },
  neon: {
    tell: [
      'Under the old car park, yes. Six rats, as big as dogs. One is nothing. Six are a problem, because they get round you. Fight them in a corner.',
      'Three from the Redline, after work. Double Shift runs at you with a scatter gun, Blink sprays, and Twitch waits behind something. Take the one who runs first.',
      'Two scorpions. They were in a crate that was meant for somebody else. The sting goes on hurting for a while after it hits you. You can shoot the sting off, if you aim.',
      'The Landlord. He owns this building, and he does this because he enjoys it. He brings two rats. When he fires straight up, look at the ground and move.',
    ],
    both: 'Bring your riders in, or don’t. If you do, I open the gate for a few more on the other side.',
    again: 'I’m out of things that can beat you. I can still fill the pit, but nobody bets against you now. It pays less.', wait: 'Not again tonight. Ride somewhere first. Then we’ll see.',
    won: 'Clean work. That’s your money. There’s more when you’ve been somewhere.', top: 'The Landlord says you can stay here for free. I’d take the money. And this, it’s from me.', lost: 'You lost. Somebody carried you out, and it wasn’t me. No pay. Come back when you’ve been somewhere.', left: 'No fight, no money. Come back when you’ve been somewhere, and it’ll still be here.',
  },
  lowwater: {
    tell: [
      'Every night, between the containers. Three lizards from the cliffs. Their skin is as hard as a door, so the first few shots only take that off. After that they’re soft. Do you want to?',
      'Four people from the Clearcut are in town: Kindling, Mr. Clean, Stump and Foreman Ash. That’s a lot of guns at once. Ash stays far back and hits hard, so stay out of Ash’s sight.',
      'I opened a container, and there were three scorpions in it. Big ones. So now they’re yours, if you want them. Bring a bandage.',
      'She worked the big gate at the dam, so everybody calls her the Floodgate. Salt will be shooting for her from the back. Nobody has ever beaten them. Come with a good gun, or come later.',
    ],
    ash: { 1: 'Four people from the Clearcut are in town: Kindling, Mr. Clean, Stump, and somebody new who’s got Ash’s old job. That’s a lot of guns at once. The new one stays far back and hits hard, so stay out of sight.' },
    both: 'Your riders can go in with you! I’ve got more where these came from, so it’ll be just as hard.',
    again: 'There’s nothing left in the containers that would worry you. I can run one of the old ones again, but it pays less.', wait: 'One at a time! Take a run somewhere and come back, and I’ll set it up.',
    won: 'They’re still shouting out there! Here’s your money. Take a run somewhere and I’ll set up the next one.', top: 'You beat the Floodgate. I didn’t think I’d see that. Here’s your money, and here’s something out of my own containers.', lost: 'You’re awake! We put you on a garden chair. No money for that one, I’m sorry. Go for a ride and try it again.', left: 'You came out again. That’s all right, some do. There’s no money in it, but you can try it again after a ride.',
  },
};
export const hostOf = (town) => PITS[town]?.host || null;
export const pitLine = (s, town, crew = []) => { const p = pitOf(s, town), T = SAY[town]; return !p.ready ? T.wait : `${p.again ? T.again : ((s.crew || []).some((c) => c.id === 'ash') && T.ash?.[p.i]) || T.tell[p.i]}${crew.length ? ` ${T.both}` : ''}`; }; // crew: who could go in with you
export const named = (l) => { const L = l.map((m) => title(m.name)); return L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || ''; };
export const goIns = (crew) => (crew.length ? [{ label: crew.length > 1 ? `${named(crew)} are coming with me.` : `${named(crew)}${/(s|x|z|sh|ch)$/i.test(crew[0].name) ? ' is' : '’s'} coming with me.`, brawl: 'all' }, { label: 'I’ll go in alone.', brawl: 'alone' }] : [{ label: 'I’ll fight.', brawl: 'alone' }]); // what you can say to that
// what the page before the fight says about who comes and who is waiting. n, pay: with them. p: pitOf(). one: how many it is for you alone
const NUM = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], are = (n) => `${n === 1 ? 'is' : 'are'} ${NUM[n] || n}`;
export const waiting = (crew, n, pay, p) => `With ${named(crew)} there ${are(n)} of them, for ${pay} scrap. Alone there ${are(p.R.them.length)}, for ${p.pay}.`;
export const pitAfter = (town, m) => `${SAY[town][m.top ? 'top' : m.how]}${m.trust ? ' And that’s two. Everybody in town knows you now, so you’ll get a friend’s price from all of us.' : ''}`;
export const prizes = (top) => Object.entries(top).map(([k, n]) => `${n > 1 ? `${n} ` : 'a '}${GOODS[k].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(' and ');

const title = (n) => n.toLowerCase().replace(/(^|[ -])[a-z]/g, (m) => m.toUpperCase());
// for the ledger: where you can fight, how far you are, and who to ask. Only what you have heard of
export const pitNews = (s) => Object.keys(PITS).map((t) => ({ town: t, p: pitOf(s, t) })).filter(({ town, p }) => p.rung > 0 || s.met?.[PITS[town].host] || s.location === town).map(({ town, p }) => { const N = PITS[town].host, who = N[0].toUpperCase() + N.slice(1); return { id: `pit:${town}`, text: `${title(SETTLEMENTS[town].name)}, ask ${who}. ${p.again ? 'You have won all four. They still pay a little.' : p.rung ? `You have won ${p.rung} of ${p.n}. Next: ${inWords(p.R.name)}, for ${p.pay} scrap.` : `Fights on foot, for ${p.pay} scrap and up.`}${p.ready || p.again ? '' : ' Not before you have ridden somewhere.'}` }; });
