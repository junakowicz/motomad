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
  ember: { name: 'THE COLLECTOR', size: 68, life: 54, pay: 260, xp: 260, what: 'A toll road that got tired of waiting for people',
    hint: 'It closes the ring around you. Be inside the ring, not in front of it.',
    trick: 'A road train of six trailers. It circles to wall you in with its own length. Ride inside its turn and it has to bend too far: it jackknifes and stands still. Shoot the couplings; every one that goes makes it shorter and faster.',
    intro: 'EXACT CHANGE ONLY.', beaten: 'The barrier goes up by itself. It stays up.', lost: 'You have been charged for the visit.' },
  brine: { name: 'MOTHER PUMP', size: 34, life: 62, pay: 280, xp: 270, what: 'An oil pump that learned to walk and never learned to stop nodding',
    hint: 'It hits very hard. Then it has to pull its head out again.',
    trick: 'A nodding donkey on tracks with a hammer head of forty tons. It aims at where you are and drops. Bait it, leave late, and the head sticks in the ground for a few seconds with the neck bare. Every hole it makes stays in the floor.',
    intro: 'SOMETHING UNDER THE FLOOR IS KNOCKING.', beaten: 'It nods once more, quite politely, and stays down.', lost: 'She nodded. You did not move.' },
  pinehollow: { name: 'THE STUMPER', size: 38, life: 55, pay: 290, xp: 280, what: 'It was sent to clear one hectare. Nobody told it which one',
    hint: 'The arm is long and slow. Go the way it is not going.',
    trick: 'A logging machine with a twenty-metre arm and a saw as wide as a road. The arm swings one way, then has to swing all the way back. Ride against the swing and close to the body. Dead trees stand in the arena; it fells them, and one that falls on its own arm pins it.',
    intro: 'TIMBER.', beaten: 'The saw takes four minutes to stop. Nobody says anything until it does.', lost: 'You were counted as a tree.' },
  highcliff: { name: 'THE LISTENER', size: 40, life: 62, pay: 300, xp: 290, what: 'A dish on three legs. It cannot see. It does not need to',
    hint: 'It aims at the noise you make. So make less, or make it somewhere else.',
    trick: 'A radio dish walking on three legs, blind. It fires at sound: a full throttle is a target, coasting is silence, a gunshot is a shout. Roll off and it searches in the wrong place with its back open. Old sirens stand about: shoot one and it goes for the siren.',
    intro: 'QUIET, PLEASE. IT IS LISTENING.', beaten: 'For the first time in sixty years, Highcliff hears nothing at all.', lost: 'It heard your heart.' },
  gullport: { name: 'THE DRY DOCK', size: 52, life: 50, pay: 320, xp: 310, what: 'Half a ship that crawled ashore to look for the other half',
    hint: 'It throws anchors. An anchor has two ends.',
    trick: 'The bow of a freighter on crawler tracks. It throws anchors on chains and drags them back across the floor. The chain lies there for a while: lead the ship round a bollard and it winds itself up, tips and shows its belly.',
    intro: 'ALL ASHORE.', beaten: 'It settles in the mud with a long breath, like something that was tired.', lost: 'Dragged under by a ship. In a car park.' },
  verde: { name: 'THE LAST ROTATION', size: 44, life: 50, pay: 330, xp: 320, what: 'A cargo helicopter that will not admit it cannot fly',
    hint: 'It jumps. It can only turn in the air, and it has to come down.',
    trick: 'A helicopter with one good engine. It hops across the arena, and the wind of the rotor pushes you and everything loose. In the air you cannot touch it and it can turn; when it lands the rotor sags for a few seconds and you can ride under it to the fuel drums. Never be where the shadow stops.',
    intro: 'PASSENGERS ARE REMINDED TO DUCK.', beaten: 'The rotor stops with one blade pointing at the sea.', lost: 'The shadow was a hint.' },
  neon: { name: 'THE LAST TRAM', size: 60, life: 66, pay: 360, xp: 350, what: 'Line nine. It has not missed a stop since the city died. It has not made one either',
    hint: 'It is the fastest thing here, and it can only go where the rails go.',
    trick: 'Nine armoured tram cars at two hundred on a figure of eight of rails. It cannot be caught and cannot leave the rails. Points stand at the crossings: ride over the plate or shoot the lever, and the tram takes the other branch. Send it into the buffer, then you have the time it needs to back out.',
    intro: 'MIND THE GAP.', beaten: 'All the doors open. The lights stay on. Nobody gets off.', lost: 'You were standing on the line.' },
  gorge: { name: 'THE APPETITE', size: 72, life: 72, pay: 380, xp: 360, what: 'It ate a mountain. It would like to know what else there is',
    hint: 'It is slow and it reaches everything. Almost everything.',
    trick: 'A bucket-wheel excavator, seventy metres of it. It cannot chase you and does not have to: the wheel sweeps the whole arena and eats the cover, and the floor gets smaller. The one place it cannot reach is close to its own feet. Circle there, against the turn, and cut the cables of the counterweight one by one.',
    intro: 'IT HAS SMELLED YOUR PETROL.', beaten: 'It falls for eleven seconds. Then it is a hill.', lost: 'Digested.' },
  kampong: { name: 'GRANDMOTHER EEL', size: 64, life: 64, pay: 340, xp: 330, what: 'A river dredger that went on dredging when there was no river',
    hint: 'She follows her own nose, and all the rest of her follows that.',
    trick: 'A chain of thirty buckets that crawls like a snake through a flooded arena, half under water. The body is a moving wall. The head turns slowly after you: lead it across its own back and it bites itself, and the joint it bites lies open.',
    intro: 'MIND THE WET FLOOR.', beaten: 'She curls up. The fish come back before the evening.', lost: 'Swallowed at one end. It is a long way to the other.' },
  lastlight: { name: 'THE KEEPER', size: 48, life: 47, pay: 350, xp: 340, what: 'A lighthouse that came down from its rock to look for ships',
    hint: 'The light burns you. It burns the lamp too: it cannot look at anybody for long.',
    trick: 'A lighthouse on four stone feet. The arena is dark. The beam goes round and it burns; when it holds you, the guns find you. The beam cannot look down: right under the lamp it is night. Three shutters on the back open when the lamp cools.',
    intro: 'THE LIGHT IS ON. SOMEBODY IS HOME.', beaten: 'The lamp goes out, and you can see the stars. They were there all the time.', lost: 'It thought you were a ship.' },
  oracle: { name: 'THE CONGREGATION', size: 42, life: 47, pay: 400, xp: 380, what: 'Six faces, one body, and they do not agree about you',
    hint: 'Only the face that sees you is dangerous. It has six, and they take turns.',
    trick: 'A chapel of servers on tracks with six stone faces round it. Each face has its own weapon and its own temper, and fires only at what it looks at. The body turns after you, slowly: ride round it faster than it turns and stay in front of a face that is already broken.',
    intro: 'WE WOULD LIKE TO SPEAK ABOUT YOUR FUTURE.', beaten: 'The last face says: please rate this conversation.', lost: 'Six votes to none.' },
  lowwater: { name: 'NUMBER NINE', size: 50, life: 48, pay: 420, xp: 400, what: 'A dock crane that is still unloading the ship. It has started on the town',
    hint: 'It stands on four legs, and there is a road between them.',
    trick: 'A straddle crane as high as a tower block. It drops containers where you are going to be, and they stay: the arena becomes a maze that it can step over and you cannot. Ride between the legs and shoot the hoist from below; a container that drops while you are under it lands on its own foot.',
    intro: 'PLEASE STAND CLEAR OF THE LOAD.', beaten: 'It puts the last box down very gently. Garden chairs.', lost: 'Delivered.' },
  mothercap: { name: 'THE OLD GRUDGE', size: 44, life: 0, pay: 420, xp: 420, what: 'A combine harvester with something growing in it that is still angry',
    hint: 'Shooting makes it worse. It needs to breathe the air here.',
    trick: 'The only one you do not shoot dead. Bullets make it faster. Ripe puffballs grow in the arena: lead it over them, or burst them as it passes, and each cloud makes it slower and quieter until it lies down and goes to sleep.',
    intro: 'SOMEBODY STARTED IT. NOBODY REMEMBERS WHO.', beaten: 'It is snoring. Mother Veil puts a blanket on the part she can reach.', lost: 'It is not even sorry. Not yet.' },
  noon: { name: 'THE SECOND SUN', size: 56, life: 94, pay: 440, xp: 420, what: 'A tower that decided one sun was not enough',
    hint: 'It throws light. Everything here that throws light also throws a shadow.',
    trick: 'A walking tower with a ring of mirrors. The beam burns a line across the floor after you, slowly but for ever. Its own mirror wings and the old walls make shade. Lead the beam across its own legs and mirrors: whatever it burns off itself is gone.',
    intro: 'IT IS TWELVE O’CLOCK. IT IS ALWAYS TWELVE O’CLOCK.', beaten: 'The sun goes down over Noon. People come out and applaud.', lost: 'Well done.' },
  gantry: { name: 'THE CRAWLER', size: 62, life: 78, pay: 480, xp: 460, what: 'It still carries the last rocket. The rocket is lying down, and it still works',
    hint: 'What comes out of the back of a rocket is worse than what is at the front.',
    trick: 'The machine that carried rockets to the pad, with one strapped on lengthwise. The engines fire in bursts and sweep a flame across half the arena, and every burst pushes the whole crawler the other way. Between its four great tracks you are safe from the flame, if you keep pace with it. The clamps are underneath.',
    intro: 'T MINUS TWO MINUTES. AND NOT HOLDING.', beaten: 'The rocket leaves without it. It goes up. It keeps going up.', lost: 'Lift-off. You.' },
  tomorrow: { name: 'HOME SWEET HOME', size: 40, life: 82, pay: 520, xp: 500, what: 'A show house that wants a family, and has seen you looking',
    hint: 'It has worked out exactly where you will be. Be somewhere else.',
    trick: 'A perfect white house on six quiet legs. Nothing on it has ever broken. It never shoots at you, it shoots at where you are going to be, and it is always right. Brake, turn back, stop: anything it did not expect. Each surprise makes it stop and think, with the front door open.',
    intro: 'WELCOME HOME, VISITOR NUMBER FOUR.', beaten: 'The porch light goes out. It says: I understand. I will keep your room.', lost: 'Dinner is at seven.' },
  monomer: { name: 'THE ORIGINAL', size: 46, life: 88, pay: 560, xp: 520, what: 'A moulding press that got up to look for something worth copying, and has decided on you',
    hint: 'It makes one of whatever it catches. It has to open up to see how that went.',
    trick: 'A press on four slow legs, with two halves of a mould the size of a house. It stamps the ground where you are, and every stamp leaves a plastic copy of a rider that gets up and rides after you. Then the mould has to open and cool: the hollow half is soft. Copies are stupid: lead them under the next stamp, and it jams on them, open, for much longer.',
    intro: 'PLEASE HOLD STILL. THIS WILL ONLY TAKE FOR EVER.', beaten: 'The mould stays open. Somebody has already put a bench in it.', lost: 'There are now two of you. The other one won.' },
  marrow: { name: 'THE OTHER HAND', size: 52, life: 54, pay: 600, xp: 560, what: 'A right hand, thirty tons of it. Nobody has ever found the rest',
    hint: 'It wants to hold you. Look at how it gets up again afterwards.',
    trick: 'A bionic hand as big as a church, walking on its fingertips. It slaps down flat to catch you, it drums its fingers across the floor in a row, it flicks wrecks at you. After a slap it lies flat, then rolls over the knuckles to get up and shows the palm. Tendons run along the backs of the fingers: cut one while that finger is stretched, and the finger folds, and it limps to that side.',
    intro: 'IT HAS BEEN WAITING FOR SOMEBODY TO HOLD.', beaten: 'It lies there with the palm up. Birds land in it. It does not close.', lost: 'It meant well.' },
  bitomer: { name: 'VERSION NINE', size: 58, life: 58, pay: 680, xp: 640, what: 'A program that was asked to improve itself, and has never been told that it is finished',
    hint: 'It is never the same machine for long. Nobody can be two things at once.',
    trick: 'Ten thousand squares as big as doors that agree on a shape: a wheel that rolls you down, a wall that closes the way, a tower that falls. Between two shapes it lets go of itself: a sign counts to a hundred, the squares hang apart, and the light in the middle is bare. Ride in between them while it says PLEASE WAIT. Every hit there makes it forget one shape.',
    intro: 'A NEW VERSION OF YOU IS AVAILABLE.', beaten: 'The sign says DONE. It has never said that before.', lost: 'YOU HAVE BEEN REPLACED BY A BETTER VERSION.' },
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
