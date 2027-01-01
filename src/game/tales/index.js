import crate from './crate.js';
import nan from './nan.js';
import dentist from './dentist.js';
import cavein from './cavein.js';
import ice from './ice.js';
import rivercup from './rivercup.js';
import reunion from './reunion.js';
import monks from './monks.js';
import ropes from './ropes.js';
import latepost from './latepost.js';
import halves from './halves.js';
import lastday from './lastday.js';
import lastlift from './lastlift.js';

// ---------------------------------------------------------------------------
// THE LONG HAULS THAT ARE TOLD ONCE. One file for each, and a line for it in the list
// at the bottom. A story is DATA: words, numbers and lists, and nothing that has to be
// run. haulRun.js plays it, and `node .tales-run.mjs` goes every way through every one
// of them and says what is wrong with it. crate.js is the smallest one there can be:
// copy that. The sandbox (/devsandbox, LONG HAULS) starts any of them at any stage.
//
// A story starts in one town and goes from stage to stage until it comes to an end.
// A stage is a road, a fight, a page with something to decide, or an end. After every
// road and every fight there is ONE screen: what just happened, how everybody is, what
// comes next, and CONTINUE or QUIT. The words on that screen come from two places:
// `text` in the outcome (what happened) and `text` in the next stage (what now).
//
//   THE STORY
//     id, name     name in capitals, as it stands on the board
//     town, by     where it starts, and who asks: the id of somebody who lives there (townTalk.js), or somebody
//                  who is only standing there because of this: { id, name, role, where: 'by the pumps' }, and if you like
//                  look: { suit, trim, cloth, head: 'cap' | 'bare' | 'hat' .. } as in townTalk.js, hi and again: how they say hello
//     bring        what you say to bring it up, if 'You wanted to ask me something?' doesn't fit
//     when         from when on they ask: a condition, see below. Leave it out and they ask from the first day.
//     short        what it is, in one sentence, for the board and the map
//     ask          what they say when they ask you, up to 60 words      yes, no    what you answer
//     start        the first stage         stages  { name: stage }
//     with         what you set off with: an outcome without `to` (somebody comes along, a load, a clock ..)
//     riders       people who are only in this story: { id: { name, tag, who: 'w' | 'm', build, rider, suit, lid, skin,
//                  braid, scarf, wear, bike, paint: [a, b], stars, gun, plate, pace, says: [two lines for the road] } }
//                  haulFolk.js explains them. They can ride beside you or against you
//     pay          { scrap, xp, relic, trust, part, get, each } for getting to an end. relic: 'gun:id', 'gear:id' or 'wear:id'
//                  ('wear:suit:x', 'wear:lid:x', 'wear:cape'), given once. trust: a town. get: { good: n } for the bag.
//                  each: scrap for every piece of the load that arrives. The places on the roads are paid on top, as always
//     failed, quit   one or two sentences for when all three chances are gone, and for when you give up
//     again        rides until they ask once more after that (5)
//     after        what somebody says to you from then on: { end: 'text' } for whoever asked you, { end: { person: 'text' } }
//                  for anybody who lives anywhere. '*' instead of an end: whichever it was
//
//   A ROAD       { ride: 'riviera', goal, .. }   the track (ROADS in rpg.js). One end of it is where you are
//     goal       what you are riding for, in one sentence. It is what you read on the start line
//     as         what kind of race it is. 'race' is an ordinary one if you say nothing else, and then it is enough to get there
//                  race    top: 5            be among the first five
//                  parcel                    the package run. Bring it in, and not last
//                  escort  foes: [..]        whoever is beside you (`with: { guest }`) has to get there. The others are after them
//                  duel    foe               the two of you, and you have to be first
//                  purge   foes: [..]        take every one of them out
//                  round                     like race, with `against`: whoever comes in behind all of them has lost
//                  mark    top: 5 or not     whoever you are after (`mark`) has to be out before the line
//                  chase   by: 12            don't lose them: get there no more than so many seconds behind them, or take them out
//                  chased  foes: [..]        they are after you. It is enough to get there
//                  down    what, n           shoot down n of what: 'gunships', 'vertibirds', 'hunters', 'drones', 'launchers', 'kills'
//                foe, foes, mark, against: 'K. BLAZE' (a regular, rivals.js), 'bailiff' (wildcards.js), or an id out of `riders`
//     guns: false   nobody shoots on this road, you included      rain: true / false   it does or doesn't. Otherwise it is weather
//     brief      a second sentence for the start line, if it needs one      again   what it says if you have to ride it once more
//     won        an outcome. They got there and did what they had to
//     lost       an outcome, if they got there and it didn't work. Leave it out and they ride the same road again
//     wreck      the same for when you were wrecked. As a rule you leave that out
//   A FIGHT      { fight: { .. }, say, .. }    on foot, you and whoever of yours is still standing
//     fight      { cloth, arms, how, ground, least, most, lead, kin, dogs, own, friend, scene, hard }, all of them optional
//                  cloth   whose they are: 'toll', 'red', 'cut', or nobody's: 'dust', 'sand', 'coal', 'rust', 'moss', 'bone', 'sky'
//                  arms    'irons', 'pistols', 'close', 'spray', 'long', 'lob', 'mixed'
//                  how     where they stand: 'line', 'cover', 'ring', 'near', 'far', 'split', 'tail', 'busy' (they haven't seen you)
//                  ground  'strewn', 'open', 'narrow', 'wrecks', 'drums', 'bar', 'thick'
//                  least, most   how many. The rest is up to how strong you are
//                  lead    who has to be there: [{ who: 'bailiff' }] a rider with a name (POWER_RIDERS in wildcards.js), or
//                          [{ name: 'THE PILOT', suit: 'combat', lid: 'road', arm: 'smg', stars: 4, plate: 2 }], or [{ beast: 'heavy', name }]
//                  kin     animals and not people: 'coyote', 'rat', 'lizard', 'scorpion'     dogs: 1   half of them are tame coyotes
//                  friend  a rider with a name who fights beside you     own   ['log', 'crate' ..] what lies there (GROUNDS in gen.js)
//                  scene   what stands in the picture: a name out of STORY in brawl/open.js ('chain', 'cart', 'bag', 'burn', 'bailiff' ..)
//                  hard    'easy' or 'hard' for one that should be. The later ones in a story are harder anyway
//     say        what you say or do to start it, on the button      won, lost   outcomes. Without `lost` it goes on as if you had won
//     left       what it says if you got away: a text, or an outcome of its own. It goes where `lost` goes, but nobody takes anything
//   A PAGE       { opts: [..] }   nothing but the options
//   AN END       { end: 'name', title, text, good, pay }   good: false if it isn't. pay: 0.5 for half, or { scrap: 40, relic: null } instead of
//                  the story's own. The same `end` can be reached in several places
//
//   ON ANY STAGE BUT AN END
//     title, text  what the page says, up to 45 words      yes   the button for a road, if CONTINUE is not enough
//     opts         [{ label, if, to, .. }] more buttons: an outcome with a label. On a road or a fight they stand under it, and lead somewhere else
//     healer       false: nobody can patch you up here. 'free': it costs nothing. As a rule there is one after every road, for the usual price,
//                  and they look after whoever is with you as well
//
//   AN OUTCOME   'stage', or { to: 'stage', .. }, or a list of those: the first one whose `if` holds is taken, so the last has none
//     text         what happened, up to 25 words. to: 'again' is the same stage once more
//     set, drop    a word or a list of words that conditions can ask for later
//     guest        'gutter' (GUESTS in faction.js) or an id out of `riders`: comes along from here on. null: nobody does      guestLife  +30, -20 (per cent)
//     load         { good, n, soft, least }: something on the bike. A fall and a hard hit cost a little of it, a wreck and a lost fight a fifth. soft: 2 for
//                  twice as easily. With less than half (least: 0.5) of it left the job has failed. null: it is gone. loadBy: -5
//                  free: true in `lost` of a ride: it went wrong, but costs no chance
//                  soft: 0.5 by itself: from here on it is tied down better
//     mark         somebody you are after from here on, who keeps the life you left them with. null: not any more. markLife: -20
//     clock        'fair' or 'tight', and it is worked out for the roads that are still to come and for the bike they are on; or seconds. It only runs while you race. Every time it is out that costs a chance. null: no more. clockBy: 30
//     against      [names]: from here on places are added up against these. The condition table<2 is: you are leading
//     life         +30, -10: yours, in per cent        scrap  -40: you pay (the button says so, and is shut if you can't), 40: you get
//     give, get    { bandage: 1 } out of your bag, into your bag      thing  'part:belt', 'wear:cape': something you are given on the way
//     trust, xp    a town, a number        chances: 1   one of the three back
//
//   A CONDITION  words with a space between them, and all of them have to hold. A ! in front turns one round
//     a word of your own (set)      guest  load  mark  crew  founded  healed  rain (it did, on the last road)
//     legs level scrap life load guest mark crew chances place table clock rides hauls, with < or > and a whole number: 'life<50', 'place<4'
//                  life, load, guest and mark are per cent. place: where you came in on the last road. rides: roads you have done in this story
//     gone:toll    that power is finished     beat:brine  that town's boss is     ours:brine  our flag flies there      trust:brine
//     met:harrow   you have talked to them    part:belt    done:nan  that story is over     done:nan=truth   and that is how it ended
//
//   A TEXT       a string, or a list: [['bell', 'if that holds'], ['!bell !crew', '..'], 'and otherwise']
//                {here} {from} {to} towns, {guest} {mark} names, {n} {of} {good} the load, {left} chances in words, {place} the last place: '3rd'
//
// WHAT EVERY STORY KEEPS TO, and the check looks at: 2 to 5 roads, whichever way you go. Every road starts where the last one ended. A fight in
// about three gaps out of four, and the reason for it is in the story. At least one choice that changes the next road or the end. You wrecked: the
// same road again, that is the rule everywhere, and three things gone wrong are the end of it. Every way comes to an end, also with nobody beside
// you, no scrap, and every fight lost but two. Nobody of yours can die. People say the useful thing in plain words.
// ---------------------------------------------------------------------------
export const TALES = [crate, nan, dentist, cavein, ice, rivercup, reunion, monks, ropes, latepost, halves, lastday, lastlift];
export const taleOf = (id) => TALES.find((t) => t.id === id) || null;
