// ---------------------------------------------------------------------------
// The arenas. Win every road into a town (faction.js) and its arena opens: one
// rider against one enormous machine. Beat it and the town will take your flag.
// None of them can turn with a motorbike.
// That is the whole idea: read it, get round it, make its own weight beat it.
//
// Data and pure rules only. The arena itself is arena.js, the machines are in
// arena/*. In the rpg save:  bosses { town: 1 }  beaten,
// tries { town: n }  lost in a row.
//   size    metres, longest side. All of them are far bigger than a truck
//   life    armour to shoot through, in pistol hits, if you only hit weak spots.
//           Meant for somebody who has bought better things: with the pistol you
//           came with it takes nearly flawless riding
// Lose, or leave once it has begun, and one of the roads you had won into that
// town is theirs again: the arena shuts until you win it back. A machine that is
// beaten stays beaten; a rematch risks nothing.
//   trick   what beats it; the hint before the fight says only `hint`
//   pay/xp  the first time. A rematch pays REMATCH of it
// ---------------------------------------------------------------------------
import { flagState } from './faction.js'; // each way round: only ever used inside functions

export const BOSSES = {
  ember: { name: 'THE COLLECTOR', size: 68, life: 54, pay: 260, xp: 260, what: 'An automatic toll station. When the traffic stopped, it went out on wheels to look for drivers who still owed it money',
    hint: 'It drives in a circle to shut you in. Stay close on the inside, and it has to turn too sharply and jackknifes.',
    trick: 'A road train of six trailers. It circles to wall you in with its own length. Ride inside its turn and it has to bend too far: it jackknifes and stands still. Shoot the couplings; every one that goes makes it shorter and faster.',
    intro: 'PLEASE HAVE YOUR TOLL READY.', beaten: 'The barrier goes up by itself and stays open.', lost: 'The Collector has written down that your toll is paid.' },
  brine: { name: 'MOTHER PUMP', size: 34, life: 62, pay: 280, xp: 270, what: 'An oil pump. When the others stopped in the Quiet, she pulled out her feet and walked off to look for oil',
    hint: 'Ride slowly under her hammer, then leave late. The head gets stuck in the floor, and you can shoot the neck.',
    trick: 'A nodding donkey on tracks with a hammer head of forty tons. It aims at where you are and drops. Bait it, leave late, and the head sticks in the ground for a few seconds with the neck bare. Every hole it makes stays in the floor.',
    intro: 'MOTHER PUMP IS STILL LOOKING FOR OIL.', beaten: 'The pump nods once more and stays down.', lost: 'There was no oil under you.' },
  pinehollow: { name: 'THE STUMPER', size: 38, life: 55, pay: 290, xp: 280, what: 'A logging machine that was sent to clear one hectare of forest. Nobody has told it to stop, so it is still cutting',
    hint: 'Stay close to its body, under the arm. A tree it cuts then falls on the arm and pins it, so you can shoot the elbow.',
    trick: 'A logging machine with a twenty-metre arm and a saw as wide as a road. The arm swings one way, then has to swing all the way back. Ride against the swing and close to the body. Dead trees stand in the arena; it fells them, and one that falls on its own arm pins it.',
    intro: 'TIMBER.', beaten: 'The saw takes four minutes to stop, and the crowd waits in silence until it does.', lost: 'The Stumper counted you as one more tree.' },
  highcliff: { name: 'THE LISTENER', size: 40, life: 62, pay: 300, xp: 290, what: 'A radio dish from a listening station that walks on three legs. It is blind and finds you by the noise you make',
    hint: 'It aims at noise. Go off the gas and do not shoot, and it bends down to listen. Then shoot the valves at its back.',
    trick: 'A radio dish walking on three legs, blind. It fires at sound: a full throttle is a target, coasting is silence, a gunshot is a shout. Roll off and it searches in the wrong place with its back open. Old sirens stand about: shoot one and it goes for the siren.',
    intro: 'QUIET, PLEASE. IT IS LISTENING.', beaten: 'The dish has stopped. For the first time in sixty years, Highcliff hears nothing at all.', lost: 'You were too loud, and it heard where you were.' },
  gullport: { name: 'THE DRY DOCK', size: 52, life: 50, pay: 320, xp: 310, what: 'The front half of a freighter. It came ashore on crawler tracks and is still looking for its other half',
    hint: 'When it throws an anchor, lead it round a bollard. The chain goes tight, the ship tips over and you can shoot the belly.',
    trick: 'The bow of a freighter on crawler tracks. It throws anchors on chains and drags them back across the floor. The chain lies there for a while: lead the ship round a bollard and it winds itself up, tips and shows its belly.',
    intro: 'ALL ASHORE.', beaten: 'The ship settles in the mud, and its engines stop.', lost: 'The ship crawls on to look for its other half.' },
  verde: { name: 'THE LAST ROTATION', size: 44, life: 50, pay: 330, xp: 320, what: 'A cargo helicopter with one good engine left. That is not enough to fly, so it crosses the ground in long jumps',
    hint: 'Its shadow shows where it will land. Turn hard away, then ride in under the rotor and shoot the fuel drums above you.',
    trick: 'A helicopter with one good engine. It hops across the arena, and the wind of the rotor pushes you and everything loose. In the air you cannot touch it and it can turn; when it lands the rotor sags for a few seconds and you can ride under it to the fuel drums. Never be where the shadow stops.',
    intro: 'PLEASE KEEP YOUR HEAD DOWN NEAR THE ROTOR.', beaten: 'The rotor stops with one blade pointing at the sea.', lost: 'Its shadow was over you for too long.' },
  neon: { name: 'THE LAST TRAM', size: 60, life: 66, pay: 360, xp: 350, what: 'The tram of line nine. The other trams stopped in the Quiet, but this one has gone round ever since without a stop',
    hint: 'Ride over a yellow plate just before the tram comes. It runs into a buffer, and you can shoot the motors on its sides.',
    trick: 'Nine armoured tram cars at two hundred on a figure of eight of rails. It cannot be caught and cannot leave the rails. Points stand at the crossings: ride over the plate or shoot the lever, and the tram takes the other branch. Send it into the buffer, then you have the time it needs to back out.',
    intro: 'MIND THE GAP.', beaten: 'All the doors open. The lights are still on inside, but nobody gets off.', lost: 'Line nine does not stop for accidents.' },
  gorge: { name: 'THE APPETITE', size: 72, life: 72, pay: 380, xp: 360, what: 'The digger of a mining company. It has dug away the east side of the mountain, and it is still digging',
    hint: 'It cannot reach you near its tracks. Circle there against its turn until it jams, then shoot the drums at its back.',
    trick: 'A bucket-wheel excavator, seventy metres of it. It cannot chase you and does not have to: the wheel sweeps the whole arena and eats the cover, and the floor gets smaller. The one place it cannot reach is close to its own feet. Circle there, against the turn, and cut the cables of the counterweight one by one.',
    intro: 'DIGGING CONTINUES. PLEASE LEAVE THE PIT.', beaten: 'It takes eleven seconds to fall, and what is left of it is as high as a hill.', lost: 'It dug you up as well.' },
  kampong: { name: 'GRANDMOTHER EEL', size: 64, life: 64, pay: 340, xp: 330, what: 'A river dredger. The river has gone, but nobody switched her off, so she goes on dredging the mud',
    hint: 'Make her chase you, then ride through her back at the green floats. She bites herself, and you can shoot that joint.',
    trick: 'A chain of thirty buckets that crawls like a snake through a flooded arena, half under water. The body is a moving wall. The head turns slowly after you: lead it across its own back and it bites itself, and the joint it bites lies open.',
    intro: 'CAUTION. DREDGING IN PROGRESS.', beaten: 'She curls up in the mud, and the fish come back before the evening.', lost: 'She swallowed you and went on dredging.' },
  lastlight: { name: 'THE KEEPER', size: 48, life: 47, pay: 350, xp: 340, what: 'A lighthouse. When no more ships came, it climbed down from its rock on four stone feet to look for them',
    hint: 'The lamp overheats while its light is on you. Let it catch you briefly, several times. Then shoot the shutters at its back.',
    trick: 'A lighthouse on four stone feet. The arena is dark. The beam goes round and it burns; when it holds you, the guns find you. The beam cannot look down: right under the lamp it is night. Three shutters on the back open when the lamp cools.',
    intro: 'THE LIGHT IS ON. ALL SHIPS PLEASE ANSWER.', beaten: 'The lamp goes out, and now that it is dark you can see the stars.', lost: 'The lighthouse took you for a ship.' },
  oracle: { name: 'THE CONGREGATION', size: 42, life: 47, pay: 400, xp: 380, what: 'A chapel of computers with six stone faces. People queued here for answers, and it still speaks to anybody who comes close',
    hint: 'Only the face in front of you attacks. Let it draw breath, get out of its way, then shoot into its open mouth.',
    trick: 'A chapel of servers on tracks with six stone faces round it. Each face has its own weapon and its own temper, and fires only at what it looks at. The body turns after you, slowly: ride round it faster than it turns and stay in front of a face that is already broken.',
    intro: 'WE WOULD LIKE TO SPEAK ABOUT YOUR FUTURE.', beaten: 'The last face asks you to rate this conversation, and then it is silent.', lost: 'All six faces voted against you.' },
  lowwater: { name: 'NUMBER NINE', size: 50, life: 48, pay: 420, xp: 400, what: 'A dock crane that is still unloading a ship. It cannot tell a container from a house, so it has started on the town',
    hint: 'Ride under it, close past one foot. Its container lands on that foot, and the hoist between the legs hangs down open.',
    trick: 'A straddle crane as high as a tower block. It drops containers where you are going to be, and they stay: the arena becomes a maze that it can step over and you cannot. Ride between the legs and shoot the hoist from below; a container that drops while you are under it lands on its own foot.',
    intro: 'PLEASE STAND CLEAR OF THE LOAD.', beaten: 'It sets the last container down gently. There are garden chairs in it.', lost: 'It has unloaded you.' },
  mothercap: { name: 'THE OLD GRUDGE', size: 44, life: 0, pay: 420, xp: 420, what: 'A combine harvester with a fungus in its tank. One village sent it against another. Both are gone, and it is still angry',
    hint: 'Do not shoot it, because bullets make it faster. Lead it through ripe puffballs, and every cloud calms it down.',
    trick: 'The only one you do not shoot dead. Bullets make it faster. Ripe puffballs grow in the arena: lead it over them, or burst them as it passes, and each cloud makes it slower and quieter until it lies down and goes to sleep.',
    intro: 'THE OTHER VILLAGE STARTED THIS.', beaten: 'It has fallen asleep. Mother Veil puts a blanket over the part she can reach.', lost: 'It is as angry as it was before.' },
  noon: { name: 'THE SECOND SUN', size: 56, life: 94, pay: 440, xp: 420, what: 'A lamp tower from the mirror fields. It shines day and night, so that the mirrors never have to stop making power',
    hint: 'Keep one of its legs between you and the lamp. The beam burns through the leg, the tower sinks, and you can shoot the drum.',
    trick: 'A walking tower with a ring of mirrors. The beam burns a line across the floor after you, slowly but for ever. Its own mirror wings and the old walls make shade. Lead the beam across its own legs and mirrors: whatever it burns off itself is gone.',
    intro: 'IT IS TWELVE O’CLOCK, AS ALWAYS.', beaten: 'The sun goes down over Noon. People come out of their houses and applaud.', lost: 'You found no shade.' },
  gantry: { name: 'THE CRAWLER', size: 62, life: 78, pay: 480, xp: 460, what: 'A transporter with the last rocket still lying on it. Nobody gave permission to launch, and it has stopped waiting for it',
    hint: 'When the rocket fires, ride under the deck between the tracks and keep pace. Shoot the clamps above you.',
    trick: 'The machine that carried rockets to the pad, with one strapped on lengthwise. The engines fire in bursts and sweep a flame across half the arena, and every burst pushes the whole crawler the other way. Between its four great tracks you are safe from the flame, if you keep pace with it. The clamps are underneath.',
    intro: 'T MINUS TWO MINUTES. THE COUNTDOWN IS RUNNING.', beaten: 'The rocket leaves without it and climbs until you cannot see it any more.', lost: 'The launch goes on without you.' },
  tomorrow: { name: 'HOME SWEET HOME', size: 40, life: 82, pay: 520, xp: 500, what: 'A show house that was built to look after a family. No family lives in it, so it has chosen you',
    hint: 'It aims at where you will be. Brake, turn back or speed up late. After a few surprises it sits down with its door open.',
    trick: 'A perfect white house on six quiet legs. Nothing on it has ever broken. It never shoots at you, it shoots at where you are going to be, and it is always right. Brake, turn back, stop: anything it did not expect. Each surprise makes it stop and think, with the front door open.',
    intro: 'WELCOME HOME, VISITOR NUMBER FOUR.', beaten: 'The porch light goes out. The house says that it understands and will keep your room.', lost: 'Dinner will be served at seven.' },
  monomer: { name: 'THE ORIGINAL', size: 46, life: 88, pay: 560, xp: 520, what: 'A moulding press that was built to make copies. It got up to look for something worth copying, and now it has found you',
    hint: 'It stamps where you are. Get out from under it, and while the mould stands open, shoot into the hollow half.',
    trick: 'A press on four slow legs, with two halves of a mould the size of a house. It stamps the ground where you are, and every stamp leaves a plastic copy of a rider that gets up and rides after you. Then the mould has to open and cool: the hollow half is soft. Copies are stupid: lead them under the next stamp, and it jams on them, open, for much longer.',
    intro: 'PLEASE HOLD STILL WHILE WE MAKE YOUR COPY.', beaten: 'The mould stays open, and the night shift has already put a bench in it.', lost: 'There are now two of you, and only the copy is still riding.' },
  marrow: { name: 'THE OTHER HAND', size: 52, life: 54, pay: 600, xp: 560, what: 'A right hand of thirty tons that was built to hold on to things. It was made before the rest of the body, and it got away',
    hint: 'It slaps down to catch you, and then it gets up again. The palm is open on the side of the wrist. Shoot it there.',
    trick: 'A bionic hand as big as a church, walking on its fingertips. It slaps down flat to catch you, it drums its fingers across the floor in a row, it flicks wrecks at you. After a slap it lies flat, then rolls over the knuckles to get up and shows the palm. Tendons run along the backs of the fingers: cut one while that finger is stretched, and the finger folds, and it limps to that side.',
    intro: 'IT HAS BEEN WAITING FOR SOMEBODY TO HOLD.', beaten: 'The hand lies still with the palm up. Birds land in it, and it does not close.', lost: 'It only wanted to hold you.' },
  bitomer: { name: 'VERSION NINE', size: 58, life: 58, pay: 680, xp: 640, what: 'The program that caused the Quiet. It counts itself among the things that have to go, so it has built a body, and people can come and put an end to it',
    hint: 'Between two shapes a sign says PLEASE WAIT. Ride in between the squares then, and shoot the light in the middle.',
    trick: 'Ten thousand squares as big as doors that agree on a shape: a wheel that rolls you down, a wall that closes the way, a tower that falls. Between two shapes it lets go of itself: a sign counts to a hundred, the squares hang apart, and the light in the middle is bare. Ride in between them while it says PLEASE WAIT. Every hit there makes it forget one shape.',
    intro: 'A NEW VERSION OF YOU IS AVAILABLE.', beaten: 'The sign says DONE, for the first time in sixty years.', lost: 'YOU HAVE BEEN REPLACED BY A BETTER VERSION.' },
};
export const REMATCH = 0.2;

// 'shut' while there are roads left to win, then 'open', then 'beaten' (you may go again)
export function arenaState(s, town) {
  const f = flagState(s, town); return { boss: BOSSES[town] || null, state: s.bosses?.[town] ? 'beaten' : f.won === f.need ? 'open' : 'shut', left: f.need - f.won };
}
export const bossPay = (s, town) => { const b = BOSSES[town], k = s.bosses?.[town] ? REMATCH : 1; return { scrap: Math.round(b.pay * k / 10) * 10, xp: Math.round(b.xp * k) }; };
export const atStake = (s, town) => !s.bosses?.[town]; // is there a road to lose
// You may lose twice and nothing happens. The third time a road goes, and once
// it is won back there are three attempts again. Leaving in the middle is one.
export const ATTEMPTS = 3;
export const attempt = (s, town) => Math.min(ATTEMPTS, (s.fails?.[town] || 0) + 1); // the one that comes next: 1, 2 or 3
export const bossCount = (s) => Object.keys(s.bosses || {}).length;
