import { SETTLEMENTS } from '../rpg.js';
import { GOODS } from '../goods.js';
import { PITS, inWords } from './ladder.js';
import { pitOf } from './purse.js';
import { rivets } from '../money.js';

// What the three who run a pit say about it, and what the ledger does.
//   tell[i]   the fight that is on, once it is its turn     again   all four are won
//   wait      you have fought since you last rode           won, top, lost, left   back in front of them
//   both      you may bring your riders, or not           ash       what is said instead when Foreman Ash rides with you now
export const ASK = 'Is there a fight tonight?';
const SAY = {
  ember: {
    tell: [
      'There is. We’ve got a pit behind the old bus, and people pay to watch. Tonight it’s three coyotes from the hills. You go in on foot, with your gun and whatever’s in your bag. They’ll all come for you at once, so put your back to something solid.',
      'They liked you, so this one is harder. It’s the old coyote that leads the pack, with two of the others. He’s been shot before, and he still won’t run. He bites harder and takes twice as many hits.',
      'Two Redline riders want to earn some rivets, Fuse and Double Shift. They shoot back, so get behind something low. Don’t let Double Shift get close, because that’s where a scattergun does most damage.',
      'That leaves the Doorman. He looks after the gate, and nobody’s ever got past him. When he fires straight up, the ground turns orange where the shell will land. Walk off it before you end your turn.',
    ],
    both: 'Your riders can go in with you. If they do, I’ll put in more as well, so it’s just as hard.',
    again: 'You’ve beaten everything we had. I can run an old fight again, but people know how it ends now, so it pays less.', wait: 'Not twice in a row, you’d fall over. Ride somewhere and come back, and I’ll have it ready.',
    won: 'That was a good fight. Here are your rivets. Come back when you’ve been somewhere, and we’ll do another one.', top: 'Nobody’s ever beaten the Doorman before. He wants to shake your hand when he can move his again. Here are your rivets, and this is from me.', lost: 'There you are. You were unconscious for an hour. I can’t pay you for that fight, but you can try it again when you’ve been somewhere.', left: 'You walked out. You’re allowed to, but nobody pays for it. Try it again when you’ve been somewhere.',
  },
  neon: {
    tell: [
      'Yes, under the old car park. Six rats, as big as dogs. One is easy, but six will get round you. Fight them in a corner, where only a few can reach you.',
      'Three riders from the Redline. Double Shift runs at you with a scattergun, Blink has a submachine gun, and Twitch shoots from behind cover. Take Double Shift first.',
      'Two scorpions. They were in a crate that was meant for somebody else. The poison in their sting goes on hurting you for three turns. You can shoot the sting off, if you aim at it.',
      'The Landlord. He owns this building, and he fights because he enjoys it. He brings two rats. When he fires straight up, the shell lands on the orange ground. Get off it before you end your turn.',
    ],
    both: 'You can bring your riders. If you do, I’ll let a few more in on the other side.',
    again: 'I’ve got nothing left that can beat you. I can run an old fight again, but nobody bets against you now, so it pays less.', wait: 'Not again tonight. Ride somewhere first, and then ask me again.',
    won: 'Clean work. Here are your rivets. There’s another fight when you’ve been somewhere.', top: 'The Landlord says you can stay here without paying rent. Here are your rivets, and something extra from me.', lost: 'You lost, and somebody had to carry you out. No pay. Come back when you’ve been somewhere.', left: 'You walked out, so there’s no pay. Come back when you’ve been somewhere, and it’ll still be here.',
  },
  lowwater: {
    tell: [
      'There’s one every night, between the containers. Tonight it’s three lizards from the cliffs. Their skin works like armour, so your first shots only break that. After that they’re easy to hurt. Do you want to?',
      'Four people from the Clearcut are in town: Kindling, Mr. Clean, Stump and Foreman Ash. That’s four guns at once. Ash has a rail gun and hits hard from far back, so stay out of Ash’s sight.',
      'I opened a container, and there were three big scorpions in it. You can fight them, if you want. Bring a bandage, because it stops the poison.',
      'She worked the big gate at the dam, so everybody calls her the Floodgate. When she fires straight up, get off the orange ground. Salt shoots for her from the back. Nobody’s ever beaten them. Come with a good gun, or come later.',
    ],
    ash: { 1: 'Four people from the Clearcut are in town: Kindling, Mr. Clean, Stump, and a new one who’s got Ash’s old job. That’s four guns at once. The new one has a rail gun and hits hard from far back, so stay out of sight.' },
    both: 'Your riders can go in with you! I’ll put in more as well, so it’ll be just as hard.',
    again: 'There’s nothing left in the containers that would worry you. I can run an old fight again, but it pays less.', wait: 'One fight at a time! Ride somewhere and come back, and I’ll set it up.',
    won: 'They’re still shouting out there! Here are your rivets. Ride somewhere, and I’ll set up the next fight.', top: 'You beat the Floodgate! I didn’t think I’d see that. Here are your rivets, and here’s something out of my own containers.', lost: 'You’re awake! We put you on a garden chair. No rivets for that one, I’m sorry. Go for a ride and try it again.', left: 'You came out again. That’s all right, some people do. There are no rivets for it, but you can try it again after a ride.',
  },
};
export const hostOf = (town) => PITS[town]?.host || null;
export const pitLine = (s, town, crew = []) => { const p = pitOf(s, town), T = SAY[town]; return !p.ready ? T.wait : `${p.again ? T.again : ((s.crew || []).some((c) => c.id === 'ash') && T.ash?.[p.i]) || T.tell[p.i]}${crew.length ? ` ${T.both}` : ''}`; }; // crew: who could go in with you
export const named = (l) => { const L = l.map((m) => title(m.name)); return L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || ''; };
export const goIns = (crew) => (crew.length ? [{ label: crew.length > 1 ? `${named(crew)} are coming with me.` : `${named(crew)}${/(s|x|z|sh|ch)$/i.test(crew[0].name) ? ' is' : '’s'} coming with me.`, brawl: 'all' }, { label: 'I’ll go in alone.', brawl: 'alone' }] : [{ label: 'I’ll fight.', brawl: 'alone' }]); // what you can say to that
// what the page before the fight says about who comes and who is waiting. n, pay: with them. p: pitOf(). one: how many it is for you alone
const NUM = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], are = (n) => `${n === 1 ? 'is' : 'are'} ${NUM[n] || n}`;
export const waiting = (crew, n, pay, p) => `With ${named(crew)} there ${are(n)} of them, for ${rivets(pay)}. If you go in alone there ${are(p.R.them.length)}, for ${p.pay}.`;
export const pitAfter = (town, m) => `${SAY[town][m.top ? 'top' : m.how]}${m.trust ? ' That was your second win here, so the town trusts you now. Everything costs you a quarter less.' : ''}`;
export const prizes = (top) => Object.entries(top).map(([k, n]) => `${n > 1 ? `${n} ` : 'a '}${GOODS[k].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(' and ');

const title = (n) => n.toLowerCase().replace(/(^|[ -])[a-z]/g, (m) => m.toUpperCase());
// for the ledger: where you can fight, how far you are, and who to ask. Only what you have heard of
export const pitNews = (s) => Object.keys(PITS).map((t) => ({ town: t, p: pitOf(s, t) })).filter(({ town, p }) => p.rung > 0 || s.met?.[PITS[town].host] || s.location === town).map(({ town, p }) => { const N = PITS[town].host, who = N[0].toUpperCase() + N.slice(1); return { id: `pit:${town}`, text: `${title(SETTLEMENTS[town].name)}, ask ${who}. ${p.again ? 'You have won all four fights. They still pay a little.' : p.rung ? `You have won ${p.rung} of ${p.n} fights. Next: ${inWords(p.R.name)}, for ${rivets(p.pay)}.` : `Fights on foot, for ${rivets(p.pay)} or more.`}${p.ready || p.again ? '' : ' Ride somewhere first.'}` }; });
