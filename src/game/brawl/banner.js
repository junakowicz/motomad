import { holderOf, owedAt } from '../powers.js';
import { POWER_RIDERS } from '../wildcards.js';

// ---------------------------------------------------------------------------
// UNDER THE BANNER. You have won the race for a town, and now you are standing
// in front of the mast. The race does not take the banner down: whoever is
// standing under it has to be beaten on foot. Win, and it comes down. Lose, or
// ride on, and it stays up, but nobody can take the race from you. You come back
// for this fight, and only for this, once you have ridden somewhere or been
// patched up (powers.js, owedAt).
//
//   pageOf(s, town)   the same as an entry in roadTalk.js, and { id: whose it is, rider, who: the rider's name, first }
//     x.men           everybody who is there, the one with a name included
//   MOST              so many of them and you together: more than anywhere on the road
// ---------------------------------------------------------------------------
export const MOST = 9;
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], cap = (t) => t.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const by = (n) => (n < 2 ? '' : n === 2 ? ', with one more beside them' : `, with ${NUM[n - 1]} more around them`);
// what they say: the first time, and when you come back for it. won: what it looks like when it comes down
const SAY = {
  red: { name: 'the Redline', first: (R) => `“You were quicker,” says ${R}. “So what? I’m awake, and I’ve got all night.”`, back: (R) => `“You again,” says ${R}. “I haven’t slept since you left.”`,
    won: (x) => `You cut the rope, and the red banner comes down on the road. It’s very quiet. Then somebody in ${x.town} turns off the lamps they weren’t allowed to turn off, and goes to bed.` },
  cut: { name: 'the Clearcut', first: (R) => `“That was a race,” says ${R}. “This is a post in the ground. We put it there, and it stays there.”`, back: (R) => `“It’s still standing,” says ${R}, and puts a hand on the mast. “So am I.”`,
    won: (x) => `You saw through the mast with their own saw. It falls slowly, and the banner lands in the dirt. Somebody from ${x.town} asks if they can have the wood.` },
  toll: { name: 'the Toll Kings', first: (R) => `“You’ve won a race,” says ${R}. “You haven’t won a town. That costs more than you’ve got.”`, back: (R) => `“You can’t afford it,” says ${R}. “You couldn’t last time either.”`,
    won: (x) => `You untie the rope and the blue banner slides down. The people of ${x.town} come out and look at it lying there. Nobody asks them for anything.` },
};
export function pageOf(s, town) {
  const h = holderOf(s, town); if (!h) return null; const S = SAY[h.id], R = cap(POWER_RIDERS.find((r) => r.id === h.rider).name), first = owedAt(s, town)?.at == null;
  return { id: h.id, rider: h.rider, who: R, first, title: 'UNDER THE BANNER', story: 'banner', won: S.won,
    text: (x) => `${first ? `You’ve won the race, but the banner’s still up. ${R} is standing under it${by(x.men)}, and nobody makes room for you.` : `The banner’s still up, and ${R} is still standing under it${by(x.men)}.`} ${(first ? S.first : S.back)(R)}`,
    opts: [{ label: 'Then I’ll take it down myself.', fight: 1 }, { label: 'Not now.', free: 1, then: (x) => `Nobody follows you into ${x.town}. You don’t have to race for it again. They’ll be standing here when you come back.` }],
    lost: (x) => `The banner’s still up over ${x.town}. You don’t have to race for it again: ride somewhere or get patched up, and come back for this fight.`, left: (x) => `You get away between the houses. You don’t have to race for it again: ride somewhere or get patched up, and come back for this fight.` };
}
