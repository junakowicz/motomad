// ---------------------------------------------------------------------------
// The words on the loading screens. Between them they explain every rule of
// the game, one at a time, in the order a new rider needs them.
//
//   at      where it may show: road (any race), wild (a ride on the map),
//           town, arena, pit (a fight on foot in a town's ring), open (one outside)
//   when    (c) => it is worth saying now; c = { rpg, track, mode, touch, season, net }
//   now     it is about exactly this place or this moment: goes first
//   text    {draw} {focus} {rear} {swap} {reset} {ledger} {barter} become the control
//           this player has in front of them (keys, or buttons on the glass)
//   glass   other words for a touch screen, where it works differently there
//
// Unread ones come first, top to bottom (on the map: in turns). When all are read they come at
// random. One counts as read once it was up long enough to be read.
// ---------------------------------------------------------------------------
import { arenaState, atStake } from './bosses.js'; // only used inside functions
import { fastTowns, flagState, crewSlots } from './faction.js';
import { WEAK, lifeOf } from './life.js';
import { alive, atFork, canEnd, IDS, owedTowns, stateOf, townsOf, heldBy } from './powers.js';
import { isQuiet } from './threat.js';
import { hostOf } from './brawl/pitTalk.js';
import { STANDS, trusts } from './quarry.js';
import { jobsIn } from './brawl/jobs.js';
import { WEAK_SPOTS } from './bossTips.js';
import { loadSettings } from './settings.js';
import { toSpend } from './career.js';
import { UNIQUES, loadArsenal } from './weapons.js';

const KEY = 'motomad-tips';
const KEYS = { draw: 'The right mouse button', focus: 'SHIFT, or the wheel pressed down,', rear: 'SPACE', swap: 'The mouse wheel, or the number keys,', reset: 'R', view: 'C', ledger: 'L', barter: 'T', patch: 'R' };
const GLASS = { focus: 'Holding the FOCUS button', swap: 'The GUN button', view: 'The VIEW button', ledger: 'The LEDGER button', barter: 'The BARTER button', patch: 'The LIFE button' };
const founded = (c) => !!c.rpg?.founded, crew = (c) => !!c.rpg?.crew?.length, keys = (c) => !c.touch, town = (c) => c.rpg?.location;
const bleeds = () => { const s = loadSettings(); return s.bodies === 'voxel' && s.wounds === 'full'; };
const anyRelic = () => { const { owned } = loadArsenal(); return Object.keys(UNIQUES).some((k) => owned[k]); };
const EDGES = ['seacliffs', 'ascent'], WORKS = ['drip', 'spine', 'pulse', 'skin', 'draft', 'pipe'];

export const TIPS = [
  // ---- riding
  { id: 'brake', at: ['road', 'wild'], title: 'BRAKE BEFORE THE BEND', text: 'Do your braking while the bike is still upright, then lean. A bike on its side has very little grip left for stopping.' },
  { id: 'rider', at: ['road', 'wild'], title: 'HIT THE RIDER', text: 'Aim at the rider, not at the bike. It wrecks their steering, and the bike does the rest.' },
  { id: 'draw', at: ['road', 'wild'], title: 'ONE HAND ON THE BARS', text: '{draw} takes the gun out and puts it away. With one hand on the bars you cannot lean as far, so put it away before the corner.',
    glass: 'Touch the right stick and the gun comes out. Let go and it is away again. With one hand on the bars you cannot lean as far, so let go before the corner.' },
  { id: 'charge', at: ['road', 'wild'], title: 'LET IT BREATHE', text: 'There is no ammunition to look for. Every shot uses charge, and charge comes back by itself. The ring around the sight shows when you can fire again.' },
  { id: 'draft', at: ['road', 'wild'], title: 'HIDE BEHIND SOMEBODY', text: 'Tuck in close behind another bike. It breaks the wind for you, and you go faster than you could alone. Then pull out and pass.' },
  { id: 'armour', at: ['road', 'wild'], title: 'FIRST THE ARMOUR, THEN YOU', text: 'Armour takes the hits, and it mends by itself when nobody has hit you for a while. What is under it does not. When your life is gone, you are out.' },
  { id: 'wounds', at: ['road', 'wild'], when: bleeds, title: 'IT STAYS WHERE IT LANDED', text: 'Every hit leaves its mark where it landed, on you as well. While the armour holds it’s only dents. When you see red, you’re through it. In the wasteland, wounds on you and your crew stay until you heal.' },
  { id: 'focus', at: ['road', 'wild'], when: (c) => !c.net, title: 'BULLET TIME', text: '{focus} slows the world down so you can aim, and takes the gun out if it is away. The meter has to be full before you can use it.' },
  { id: 'rearview', at: ['road'], when: (c) => c.net, title: 'WHO IS BEHIND YOU?', text: 'Hold the mouse wheel down: the gun comes out, the view turns round and you can shoot backwards. Time does not slow down here, so do not look for long.',
    glass: 'Aim with the right stick and hold the REAR button: the view turns round and you can shoot backwards. Time does not slow down here, so do not look for long.' },
  { id: 'wasteland', at: ['road'], when: (c) => !c.rpg?.legsRidden, title: 'THERE IS A WHOLE WASTELAND', text: 'The garage sells nothing. Bikes, guns, better engines and new skills all come from people in the towns. Choose WASTELAND in the menu and go and find them.' },
  { id: 'wide', at: ['road', 'wild'], title: 'WHEN IT RUNS WIDE', text: 'Too fast into a corner and the tyres let go. You hear it, and the bike drifts to the outside. Roll off and wait. Turning harder does not help.' },
  { id: 'shootdown', at: ['road', 'wild'], title: 'SHOOT IT OUT OF THE AIR', text: 'You can hit a rocket while it is still flying, and drones too. It is worth the charge.' },
  { id: 'rear', at: ['road', 'wild'], when: keys, title: 'THE REAR BRAKE', text: '{rear} locks the back wheel and swings the bike round. Good for one very tight corner. Bad for everything else.' },
  { id: 'jump', at: ['road', 'wild'], title: 'THE SAME HUMP', text: 'At 60 it is nothing. At 200 it is a jump, and in the air you can neither steer nor brake. Know where you want to come down before you leave.' },
  { id: 'burn', at: ['road', 'wild'], title: 'IT ALL BURNS', text: 'Drums beside the road and fuel trucks on it blow up when you hit them. Everybody near has a bad time. That can be you.' },
  { id: 'events', at: ['road', 'wild'], title: 'THINGS FALL DOWN', text: 'When something big is about to block the road, a line tells you which side stays open. Believe it.' },
  { id: 'rounds', at: ['road', 'wild'], title: 'NOT ALL ROUNDS ARE THE SAME', text: 'Acid eats armour. Ice slows people down. Fire goes on burning, and a shock shakes them for longer.' },
  { id: 'tally', at: ['road', 'wild'], title: 'ROUND NUMBERS', text: 'Every truck, launcher and aircraft you destroy is counted for good. Round numbers fill your armour, gun and bullet time, and some bring a perk you keep.' },
  { id: 'swap', at: ['road', 'wild'], title: 'CHANGE GUNS', text: '{swap} changes the gun in your hand, also in the middle of a race.' },
  { id: 'view', at: ['road', 'wild'], title: 'EIGHT WAYS TO LOOK AT IT', text: '{view} changes the view: straight down from above, from high up, from far back, from behind, up close, through your own eyes, the same without the shaking, or along the road.' },
  { id: 'habits', at: ['road', 'wild'], title: 'THEY ALL HAVE HABITS', text: 'Twelve riders, twelve ways to ride. Some brake too late, some block the road, some get tired near the end. Learn the names.' },
  { id: 'theirbikes', at: ['road', 'wild'], title: 'YOU COULD RIDE THAT', text: 'Every rival has a different bike. If you like what just went past you, somebody in some town sells one.' },
  { id: 'surface', at: ['road', 'wild'], title: 'ROAD AND DIRT', text: 'A road bike slides about on dirt. A dirt bike gives a little away on the road. Choose the bike for the ride, not the other way round.' },
  { id: 'rain', at: ['road', 'wild'], title: 'RAIN', text: 'Now and then it rains, and there is less grip in every corner. Brake earlier and lean less.' },
  { id: 'edge', at: ['road', 'wild'], when: (c) => EDGES.includes(c.track), now: true, title: 'NO WALL, NO ROAD', text: 'Where the wall is broken and the posts are red and white, you can ride right over the edge. That is the end of the ride.' },
  { id: 'line', at: ['road', 'wild'], title: 'JUST GET ACROSS', text: 'If you crash right before the finish and you or the bike slides over the line, it counts. It is not pretty. It counts.' },
  { id: 'revs', at: ['road', 'wild'], title: 'BEFORE THE START', text: 'You can rev the engine while you wait for GO. It does not help at all. Everybody does it.' },
  { id: 'reset', at: ['road', 'wild'], when: keys, title: 'STUCK?', text: '{reset} puts you back on the road at once.' },
  { id: 'experience', at: ['road'], title: 'EVERY RACE TEACHES YOU SOMETHING', text: 'Whatever you ride, win or lose, your score is experience. Every new level brings a skill point, and the healers in the towns of the wasteland teach you something for it. The wasteland itself teaches you a lot faster.' },
  { id: 'scrap', at: ['road'], title: 'BETTER BIKES COST SCRAP', text: 'Better engines, tyres, brakes and guns are paid for in scrap, and there is only scrap in the wasteland. What is bolted to a bike stays on that bike.' },
  { id: 'theyshop', at: ['road', 'wild'], title: 'THEY GO SHOPPING TOO', text: 'What you buy or learn is all yours on the next ride. After that the others start to catch up: engines, tyres, brakes, even your slipstream tricks, then armour and guns. They never quite get as much as you.' },
  { id: 'lowres', at: ['road'], title: 'OLD SCREEN, SMOOTH RIDE', text: 'If the game stutters or a race doesn’t load, set DETAIL to POTATO in the settings. A lower RESOLUTION helps too.' },
  { id: 'bodies', at: ['pit'], title: 'CUBES OR SMOOTH', text: 'In here everybody is built out of small cubes. If you like people smooth, or would rather see no blood, the settings have a row for each.' },
  { id: 'finish', at: ['pit'], title: 'HOW THEY GO DOWN', text: 'The last hit of a fight, and any other very bad one, takes somebody down in a way that fits the weapon. It can happen to you and your riders as well. WOUNDS in the settings turns it down, or off.' },
  { id: 'knockout', at: ['road'], when: (c) => c.mode === 'knockout', now: true, title: 'DO NOT BE LAST', text: 'Every fifteen seconds the last rider is out. You do not have to be first until the end. You only have to be not last.' },
  { id: 'net-pause', at: ['road'], when: (c) => !!c.net, now: true, title: 'NOBODY STOPS THE CLOCK', text: 'With others there is no pause and no second start. ESC only shows the way out, and the race goes on behind it.', glass: 'With others there is no pause and no second start. The II button only shows the way out, and the race goes on behind it.' },
  { id: 'net-talk', at: ['road'], when: (c) => !!c.net, now: true, title: 'TALK TO EACH OTHER', text: 'Press Q and a number to say something quick, like BEHIND YOU. For your own voice, turn it on with V in the lobby. On the road you hold V while you speak.',
    glass: 'Touch SAY to say something quick, like BEHIND YOU. For your own voice, turn it on in the lobby. On the road you hold TALK while you speak.' },
  { id: 'net-home', at: ['road'], when: (c) => !!c.net, now: true, title: 'HOME BEFORE THE OTHERS', text: 'When you are over the line, or wrecked, you can watch the others until they are home too. Then the results come, for everybody at once.' },
  { id: 'friends', at: ['road'], when: (c) => !c.net, title: 'RIDE WITH FRIENDS', text: 'Two to four of you can ride one championship, at home or over the internet, each on their own screen. Choose CHAMPIONSHIP, then WITH FRIENDS: one opens a room, the others type its number.' },
  { id: 'season-full', at: ['road'], when: (c) => c.season === 'full', now: true, title: 'A LONG SEASON', text: 'The first ten home get points, from 15 down to 1. A wrecked rider gets nothing. Your season is saved after every race, so you can stop any time and go on later.' },
  { id: 'season-last', at: ['road'], when: (c) => c.season === 'last', now: true, title: 'ONE GOES HOME', text: 'After every race the last rider is out for good. If somebody gets wrecked, the first one wrecked goes instead, and everybody else is patched up. It is saved after every race, also when it is you.' },
  { id: 'package', at: ['road', 'wild'], when: (c) => c.mode === 'package', now: true, title: 'WHO HAS THE CRATE?', text: 'Whoever brings the crate over the line wins, unless they come last with it. Then the first one over the line wins. Shake up the rider who carries it, stay close, and it is yours. Wreck them, and it lands on the road.' },

  // ---- the wasteland, first steps
  { id: 'map', at: ['wild', 'town'], title: 'FROM TOWN TO TOWN', text: 'Every ride on the map is a real race, and it costs fuel. Finish, and you are in the next town. Get wrecked, and you wake up where you started.' },
  { id: 'talk', at: ['town'], title: 'TALK TO PEOPLE', text: 'Walk up to people and hear them out. They sell bikes and guns, and they know where the missing pieces are.' },
  { id: 'faces', at: ['town'], title: 'LOOK AT THEIR FACES', text: 'Everybody in a town has a face, a build and clothes of their own, and they look the same each time you come back. It is the quickest way to find somebody again.' },
  { id: 'barter', at: ['town'], title: 'EVERYTHING HAS A PRICE', text: '{barter} opens the bags of whoever you stand next to. Put your things on one side and theirs on the other. EVEN IT OUT adds the scrap that is missing.' },
  { id: 'turntable', at: ['town'], title: 'HAVE A GOOD LOOK', text: 'While you barter, whatever you point at turns in front of you, and clothes are shown on you. Drag it to see the other side, or press Z and X.',
    glass: 'While you barter, whatever you touch turns in front of you, and clothes are shown on you. Drag it to see the other side, or tap it to make it big.' },
  { id: 'tradein', at: ['town'], title: 'SOLD, NOT GONE', text: 'Anybody will buy a bike off you, even the one you came on. It stays parked next to them until you want it back. For a gun they are short of scrap, so take things instead.' },
  { id: 'haul', at: ['wild', 'town'], title: 'SALT GOES UPHILL', text: 'Every town has too much of something and never enough of something else. Buy cheap goods before you ride and sell them where they are missing.' },
  { id: 'jobs', at: ['wild', 'town'], title: 'TAKE A JOB', text: 'The board in every town has work for your next ride. A job pays much more than just arriving.' },
  { id: 'fuel', at: ['wild', 'town'], title: 'NO FUEL, NO RIDE', text: 'Every town sells fuel. If you have no scrap for it either, go hunting. Everybody starts again sometime.' },
  { id: 'lifelow', at: ['wild', 'town'], when: (c) => !!c.rpg && lifeOf(c.rpg).at < WEAK, now: true, title: 'YOU ARE NOT WELL', text: 'You start with the life the last ride left you. There is a healer in every town, under the green cross. The more you have lost, the more it costs, and it is never a lot.' },
  { id: 'life', at: ['wild', 'town'], title: 'YOUR LIFE COMES WITH YOU', text: 'Out here, what a ride takes from you stays gone for the next one. A little comes back with every ride you finish. If you get wrecked, somebody patches you up a bit, for nothing.' },
  { id: 'care', at: ['wild', 'town'], title: 'SOMETHING FOR THE ROAD', text: 'Every healer sells three things you can use yourself. The cream is cheap and slow. The bandage works at once and closes the next bad hit. The filler does everything, but your armour does not mend while it sets. {patch} puts them on, on the map or in a town.' },
  { id: 'parts', at: ['wild', 'town'], title: 'PARTS FIRST, THEN MONEY', text: 'Good bikes and strange guns have to be built. The seller tells you what is missing. Find it in other towns, bring it back, and then you pay.' },
  { id: 'trust', at: ['town'], title: 'BE A FRIEND', text: 'No town trusts a stranger. Ask whoever speaks for it how to change that. Hit more than half of the animals on a hunt, or do a job for them on the road. Then there are lower prices, and a few things that are only for friends.' },
  { id: 'standup', at: ['town'], when: (c) => STANDS.includes(town(c)) && !trusts(c.rpg), now: true, title: 'THEY COULD USE SOMEBODY', text: 'Somebody comes to this town and takes what they want. Ask how you can earn its trust, and you can be there the next time. You fight on foot, and your riders come along.' },
  { id: 'footwork', at: ['town'], when: (c) => jobsIn(c.rpg || {}, town(c)).some((j) => j.ready), title: 'SOMEBODY HERE NEEDS HELP', text: 'There is trouble outside every town, and nobody to deal with it. Look for the two crossed irons over somebody’s head, and ask if they need help with anything. You fight on foot, and you get a thing for it, not scrap.' },
  { id: 'moreworn', at: ['wild', 'town'], title: 'FIGHTS FOR OTHER PEOPLE', text: 'Every town has one to five of them, and the map says how many. Some only happen once, and those give you clothes, parts and guns. The others never run out, but there is only one of those for you between two rides.' },
  { id: 'pittrust', at: ['town'], when: (c) => !!hostOf(town(c)) && !trusts(c.rpg), title: 'PEOPLE WATCH', text: 'The whole town goes to its pit. Win two fights in there, and people here trust you as if you had cleared out their animals.' },
  { id: 'loot', at: ['town'], title: 'LOOK ROUND THE CORNERS', text: 'Some parts belong to nobody, but somebody is guarding them. Look for the glint and talk to whoever stands next to it. Most of them want something done on the road: stop a gang, catch a thief, carry a package. Do it, and the part is yours. The cheaper ones only want the animals kept off.' },
  { id: 'totown', at: ['road'], title: 'STRAIGHT INTO TOWN', text: 'The garage shows what is on your bike and what you can do, and who does the next step. TO TOWN takes you there at once, without a ride.' },
  { id: 'mechanic', at: ['wild', 'town'], title: 'SOMEBODY CAN MAKE IT FASTER', text: 'Every town has a mechanic. For scrap they work on the engine, the tyres and the brakes of any bike you own, six jobs on each, and they tell you first what it will bring. Each job costs more than the last, and it all stays on that bike.' },
  { id: 'factory', at: ['wild', 'town'], title: 'GUNS OUT OF THE CRATE', text: 'Every town has a dealer with a crate of factory guns: the same five, for the same price, everywhere. Yours can be made better there too, up to MK3. The strange ones are somewhere else, and you have to look for them.' },
  { id: 'mount', at: ['wild', 'town'], title: 'A GUN FOR THE BIKE', text: 'Towns sell guns that bolt to the bike. They pick the closest target ahead and fire by themselves, so you can watch the road.' },
  { id: 'clothes', at: ['wild', 'town'], title: 'DRESS FOR IT', text: 'In every town one of the dealers has clothes and helmets. A door on your chest stops bullets and turns slowly, a leather cap sees better than an iron bucket. Barter shows each piece against what you have on, and the garage is where you change.' },
  { id: 'decals', at: ['road', 'wild'], title: 'LEAVE A MARK', text: 'In the garage you can put decals on your back and your bike, or draw on them by hand. Everybody who rides with you shares one logo.' },
  { id: 'ledger', at: ['wild', 'town'], title: 'LOST? OPEN THE LEDGER', text: '{ledger} opens it, on the map and in town. It says what you can get, where the pieces are and what comes first. Pin one thing and the map shows the way.' },
  { id: 'level', at: ['wild', 'town'], title: 'YOU GET BETTER', text: 'Rides give you experience. Every new level brings a skill point for a healer and a perk that you pick on the map, until you have all eight perks.' },
  { id: 'teach', at: ['wild', 'town'], when: () => toSpend() > 0, now: true, title: 'THE HEALER CAN TEACH YOU SOMETHING', text: 'A brass tag with a number means you have skill points to spend. Look for it over the healer. TOUGH, QUICK HANDS and FOCUS have seven levels each, the first ones are cheap, and every town teaches the same.' },
  { id: 'which', at: ['wild', 'town'], title: 'WHAT TO LEARN FIRST', text: 'TOUGH lets you take more, on the road and on foot. QUICK HANDS makes every gun fire faster. FOCUS makes bullet time last. They are yours on every bike, and in every kind of race.' },
  { id: 'hunt', at: ['town'], title: 'THERE IS SOMETHING BEHIND THE SHED', text: 'Every town has something it would like to be rid of. The first hunt after a ride pays a little scrap. For the town’s trust you can try as often as you like.' },
  { id: 'iron', at: ['wild', 'town'], title: 'PAID WITH A RELIC', text: 'No shop has a relic. People pay with them, for work that’s harder than the rest: jobs on the board, long hauls, fights. A star on the map means that somebody there has one you haven’t got, and the garage lists them all under RELICS.' },
  { id: 'handmade', at: ['wild', 'town'], title: 'MADE OUT OF WHAT WAS THERE', text: 'The guns that jobs pay with were built by one person each: out of a stove, a radio, the works of a till. You know every one of them by its shape, also in somebody else’s hand.' },
  { id: 'better', at: ['wild', 'town'], title: 'EVERY GUN GETS BETTER', text: 'Any dealer in any town will make any gun of yours better, twice: out of the crate, a relic, or bolted to the bike. If you have two of a kind they both get better, and you pay for both.' },
  { id: 'plain', at: ['wild', 'town'], when: anyRelic, now: true, title: 'A RELIC STARTS AS MK1', text: 'Every relic gun counts as MK1 until a dealer has worked on it, also one you had before. It shoots as well as it always did. The rest of its parts come on with MK2 and MK3.' },
  { id: 'told', at: ['wild', 'town'], when: (c) => (c.rpg?.legsRidden || 0) > 2, title: 'TOLD ONLY ONCE', text: 'Some long hauls have a story to them, and they’re only told once. At the end there’s something that no shop has: a gun, something to wear or something for the bike. The garage says under RELICS where each of them begins, and who else has one.' },
  { id: 'partjobs', at: ['wild', 'town'], title: 'PAID IN PARTS', text: 'Some parts cannot be bought. They are the pay for a job, and the job goes up on the board once somebody has asked you for the part.' },
  { id: 'quiet', at: ['wild'], when: (c) => isQuiet(c.track), now: true, title: 'A QUIET ROAD', text: 'No rocket towers here and nothing in the sky. Just the road and the others. Some roads are like that.' },
  { id: 'back', at: ['wild'], title: 'THERE AND BACK', text: 'The way back is the same road from the other side. Every corner you learned is new again.' },
  { id: 'south', at: ['wild', 'town'], title: 'THE MACHINES THAT STILL WORK', text: 'Far in the south and the east there are things that never broke. People there sell guns that nobody here would believe.' },
  { id: 'works', at: ['wild', 'town'], title: 'BELOW MOTHERCAP', text: 'Three towns live off a company that mixed bits with plastic until the plastic had ideas. What they sell down there is half grown and half cast, and all of it works.' },
  { id: 'grown', at: ['wild'], when: (c) => WORKS.includes(c.track), now: true, title: 'SOMEBODY LOCAL', text: 'A few riders never leave these roads. If you have never seen a bike like that, look at the name and ask for it in the towns down here.' },
  { id: 'onegear', at: ['road', 'wild'], title: 'E, OR ONE GEAR', text: 'An E instead of a gear means the bike is electric and has only one. SOFT TISSUE shows a 1. It has no battery: its muscles pump a fluid round, and that turns the back wheel.' },
  { id: 'longway', at: ['wild', 'town'], title: 'WORTH THE LONG WAY', text: 'The further south, the dearer the bikes, and the further apart the pieces. Pin the one you want in the ledger and pick the pieces up on the way.' },

  // ---- the Undergrowth
  { id: 'rank', at: ['wild', 'town'], title: 'A NAME ON THE ROAD', text: 'Experience is also your rank, from nobody to legend. When enough people know your name, one of them will write to you.' },
  { id: 'people', at: ['wild', 'town'], when: founded, title: 'YOUR OWN PEOPLE', text: 'Up to three riders can join you. They live in the towns, and each of them wants something first. New places open as your rank goes up.' },
  { id: 'ochre', at: ['wild'], when: crew, now: true, title: 'OCHRE IS YOURS', text: 'Riders under an ochre banner are with you. Look before you shoot. Hit them too often and they leave.' },
  { id: 'lend', at: ['wild', 'town'], when: crew, title: 'LEND WHAT YOU HAVE', text: 'In the ledger you can lend your riders a bike, a gun or some armour. If you have only one of it, you go without while they carry it. If you have more, they take the spare ones first. You can take it back any time.' },
  { id: 'copier', at: ['wild', 'town'], when: (c) => crew(c) || (c.rpg?.met?.host && town(c) === 'tomorrow'), title: 'THE SAME BIKE FOR EVERYBODY', text: 'In Tomorrow there is a copy machine. Put in a bike or a gun of yours and it makes another one, for what the first one cost and 3 percent more. Then lend it to one of your riders.' },
  { id: 'rest', at: ['wild', 'town'], when: crew, title: 'LET THEM REST', text: 'A rider who was knocked out in a race needs a ride or two to get well. You can also leave anybody at home.' },
  { id: 'leadwin', at: ['wild'], when: crew, title: 'YOU LEAD, SO YOU WIN IT', text: 'To win a road, take the contract for it and come in first yourself. No other ride counts, and your riders can’t win it for you. They can win a banner race, though, and then fight for the banner beside you. They can also save a town that is under attack.' },
  { id: 'bothways', at: ['wild', 'town'], when: founded, title: 'A ROAD HAS TWO ENDS', text: 'A road is won for the town you arrive in. For the town at the other end, there is another contract, for riding back.' },
  { id: 'best', at: ['road', 'wild'], when: (c) => !c.net && c.mode !== 'knockout', title: 'BEAT YOURSELF', text: 'The game keeps your best time on every road. Finish once, and from then on it stands under the clock. Green is how far ahead of it you are, red how far behind.' },
  { id: 'flag', at: ['wild', 'town'], when: founded, title: 'HOW A TOWN BECOMES OURS', text: 'Win every road into it, each on its own contract. Then beat what waits in its arena. Then plant the flag. In that order.' },
  { id: 'ours', at: ['wild', 'town'], when: (c) => !!Object.keys(c.rpg?.flags || {}).length, title: 'A TOWN WITH YOUR FLAG', text: 'It gives you fuel for nothing and lower prices, the healer there heals you for nothing, and it puts a little scrap aside for you on every ride.' },
  { id: 'fast', at: ['wild', 'town'], when: (c) => !!c.rpg && fastTowns(c.rpg).length > 0, now: true, title: 'NO NEED TO RACE', text: 'Between towns that fly your flag you can travel on the map at once. It costs nothing and it pays nothing.' },
  { id: 'jobkinds', at: ['wild', 'town'], when: (c) => founded(c) && crewSlots(c.rpg) > 0, title: 'SMALL FIELDS', text: 'Some jobs have only a few riders in them: clear the road, settle it with one person, or bring somebody through alive. Your own never count as targets.' },

  // ---- the arenas
  ...Object.entries(WEAK_SPOTS).map(([id, [title, text]]) => ({ id: `weak-${id}`, at: ['arena'], when: (c) => town(c) === id, now: true, weak: true, title, text })),
  { id: 'arenaopen', at: ['town'], when: (c) => !!c.rpg && arenaState(c.rpg, town(c)).state === 'open', now: true, title: 'THE ARENA IS OPEN', text: 'Every road into this town is won. Now something very big would like to talk to you. Bring a good gun and good armour.' },
  { id: 'arenaalmost', at: ['town'], when: (c) => founded(c) && flagState(c.rpg, town(c)).need - flagState(c.rpg, town(c)).won === 1, title: 'ONE ROAD LEFT', text: 'Win one more road into this town and its arena opens.' },
  { id: 'round', at: ['arena'], title: 'GO ROUND IT', text: 'Nothing this big turns like a motorbike. Stay beside it or behind it. Never stay in front.' },
  { id: 'stake', at: ['arena'], when: (c) => !!c.rpg && atStake(c.rpg, town(c)), title: 'THREE ATTEMPTS', text: 'You have three attempts at a boss. Lose all of them, and one of the roads you won is theirs again. Leaving in the middle counts as one. You lose no life in there until you win.' },
  { id: 'opening', at: ['arena'], title: 'WAIT FOR THE MISTAKE', text: 'Most of it is armour, and armour only makes sparks. Every machine has a moment when something soft is open. The bar with its name turns yellow then.' },
  { id: 'warning', at: ['arena'], title: 'IT ALWAYS TELLS YOU', text: 'Before every attack something moves or makes a noise. Watch the machine, not the sight.' },
  { id: 'realgun', at: ['arena'], title: 'BRING A REAL GUN', text: 'With the pistol you came with, this takes a very long time and no mistakes. There is no shame in going shopping first.' },
  { id: 'floor', at: ['arena'], title: 'NOTHING IN HERE LASTS', text: 'What you hide behind takes a hit or two for you, and then it is gone. The machine rides straight through it anyway.' },
  { id: 'three', at: ['wild', 'town'], when: (c) => !!c.rpg && alive(c.rpg).length > 0, title: 'THREE BANNERS THAT ARE NOT YOURS', text: 'The Redline make a drug from kindcaps, the Clearcut burn what grows, and the Toll Kings shut roads. Somebody in Kampong, Ember Flat and Brineworks knows how to stop them.' },
  { id: 'banner', at: ['wild', 'town'], when: (c) => founded(c) && IDS.some((id) => townsOf(c.rpg, id).length), title: 'THEIR BANNER, YOUR FLAG', text: 'You cannot plant a flag under somebody else’s banner. Win the banner race on a road that touches the town, you or one of your riders. Then you get off at the foot of it, and beat whoever is standing there.' },
  { id: 'mast', at: ['wild', 'town'], when: (c) => !!c.rpg && owedTowns(c.rpg).length > 0, now: true, title: 'THEY’RE STILL STANDING UNDER IT', text: 'You’ve won the race for a banner, so you don’t have to win it again. Go to that town, on the map or on foot, and fight for it. If they beat you, ride somewhere or get patched up, and have another go.' },
  { id: 'heldfuel', at: ['town'], when: (c) => !!c.rpg && !!heldBy(c.rpg, town(c)), title: 'FUEL COSTS MORE HERE', text: 'So does the healer. Whoever holds this town takes something on top. Bring their banner down and the price goes back to normal.' },
  { id: 'pennant', at: ['wild'], when: (c) => !!c.rpg && alive(c.rpg).length > 0, title: 'LOOK AT THE CLOTH', text: 'A red, white or blue cloth over the back wheel is one of the three. Redline riders start fast and get tired. The Clearcut are good on dirt. The Toll Kings push.' },
  { id: 'decide', at: ['wild', 'town'], when: (c) => !!c.rpg && IDS.some((id) => canEnd(c.rpg, id) || atFork(c.rpg, id)), now: 1, title: 'IT IS YOUR DECISION', text: 'Somebody is waiting to hear what you think. There may not be a good answer. You can only choose once, and some towns will think less of you for it.' },
  { id: 'fate', at: ['wild', 'town'], when: (c) => !!c.rpg && IDS.some((id) => stateOf(c.rpg, id).on), title: 'WHAT TO DO WITH SOMEBODY WHO HAS LOST', text: 'You can kill the one who led them, let them go, or share a kindcap with them. Some of them might even ride with you afterwards. It depends on what they have seen you do.' },
  { id: 'threework', at: ['wild'], when: (c) => !!c.rpg && IDS.some((id) => stateOf(c.rpg, id).on && stateOf(c.rpg, id).end == null), title: 'WHEN THEY ARE GONE', text: 'Finish the jobs against one of the three and they are gone for good: no more banners, no more of their riders, and no more attacks from them.' },
  { id: 'siege', at: ['wild'], when: (c) => !!c.rpg?.siege, now: 1, title: 'ONE OF OURS IS IN TROUBLE', text: 'A town with a number next to it on the map is about to be attacked. The number is how many rides you have. Come first on any road into it, you or one of your riders. If you take all of them out as well, it pays more, and it stays quiet for longer.' },
  { id: 'fallen', at: ['wild'], when: (c) => Object.keys(c.rpg?.fallen || {}).length > 0, now: 1, title: 'A FLAG CAME DOWN', text: 'The gang kept one road into that town. Win it again, go in and plant the flag. Whatever lived in the arena is still beaten.' },
  { id: 'arenamark', at: ['arena'], title: 'LOOK AT THE FLOOR', text: 'Whatever comes down from above shows its mark on the floor first. When the ring has closed, be somewhere else.' },
  { id: 'arenamend', at: ['arena'], title: 'IT MENDS SLOWLY HERE', text: 'In an arena your armour takes more than twice as long to come back. A hit you never took is worth more than a shot you landed.' },
  { id: 'arenathird', at: ['arena'], title: 'THREE PARTS', text: 'Its bar has three parts. Each time one is gone, something falls off the machine, and it thinks of something new.' },
  { id: 'arenaarrow', at: ['arena'], title: 'WHERE DID IT GO?', text: 'When you cannot see the machine, the small arrow at the edge of the screen points at it. The number is how far away it is.' },
  { id: 'pit', at: ['town'], when: (c) => !!hostOf(town(c)) && !c.rpg?.pit?.rung?.[town(c)], title: 'A FIGHT, IF YOU WANT ONE', text: 'Somebody in this town runs a fighting pit. You go in on foot, alone or with your riders, you take turns, and they pay you if you win. Ask around. You never have to.' },
  { id: 'pitlow', at: ['pit', 'open'], title: 'GET BEHIND SOMETHING LOW', text: 'Tyres, sandbags and barriers between you and somebody with a gun make you much harder to hit, and you can still shoot over them. You can’t shoot past anything tall, and neither can they.' },
  { id: 'pitlegs', at: ['pit', 'open'], title: 'AIM AT THE LEGS', text: 'An aimed shot costs one more point and is harder to land. Legs slow them down, the gun arm makes them drop the gun, and the head hurts most.' },
  { id: 'pitmiss', at: ['pit'], when: founded, title: 'MISSES GO SOMEWHERE', text: 'A shot that misses can hit whoever’s in the way or behind, and that includes your own riders. If A MISS CAN HIT shows over one of them, move first or pick somebody else.' },
  { id: 'pitout', at: ['pit'], title: 'YOU CAN WALK OUT', text: 'There’s a gate behind you. If it goes badly, get to it and leave. You don’t get paid, but you keep the life you’ve got left. If you lose, you come round with 40% of your life and no pay.' },
  { id: 'pitbag', at: ['pit', 'open'], title: 'BRING YOUR BAG', text: 'What you carry works in a fight on foot too. A bandage closes a bad hit, blasting powder can be thrown, and an animal will stop for tinned food. It’s gone from your bag afterwards.' },
  { id: 'roadmeet', at: ['wild'], when: (c) => (c.rpg?.legsRidden || 0) > 1, title: 'SOMEBODY IN THE ROAD', text: 'After a ride, somebody may be standing between you and the town. It’s never the same people twice in a row, and after two rides like that the next one is quiet. You can fight, or pay, or take the long way round. The ride is won and paid for, whatever happens there.' },
  { id: 'roadeven', at: ['wild', 'open'], when: (c) => (c.rpg?.legsRidden || 0) > 2, title: 'READ IT BEFORE YOU FIGHT', text: 'Before a fight on the road you can see how many they are, what they carry and how strong they are next to you. They’re picked to be about a match for your guns, your armour, your riders and the life you’ve got left. If it says that they’re stronger, going round is fine.' },
  { id: 'pitcrew', at: ['town', 'pit'], when: (c) => crew(c) && !!hostOf(town(c)), title: 'THEY CAN COME IN WITH YOU', text: 'Your riders can go into a pit with you. Then there are more to fight, or stronger ones, and a win pays a tenth more scrap for every rider. Whoever goes down needs an operation.' },
  { id: 'roadcrew', at: ['wild', 'open'], when: crew, title: 'THEY GET OFF TOO', text: 'On the road your riders fight beside you, with the gun they carry and the life they’ve got left. Nobody dies, but whoever goes down needs an operation.' },
  { id: 'operation', at: ['wild', 'town', 'open', 'pit'], when: crew, title: 'BACK IN ONE PIECE', text: 'A rider of yours who goes down in a fight is still alive, but doesn’t get better alone. The ledger shows how they all are. Any healer in a town can operate. It takes a biopolymer mortar each time: theirs, or cheaper with one out of your bag.' },
  { id: 'crewturns', at: ['wild', 'open', 'pit'], when: crew, title: 'YOU GIVE THE ORDERS', text: 'In a fight on foot you play the turns of your riders too, in the order you like. Press one of them to move them first. ORDERS: ONLY ME lets them think for themselves.' },
  { id: 'crewdown', at: ['open', 'pit'], when: crew, title: 'IT ISN’T OVER WHEN YOU GO DOWN', text: 'If they put you down, the riders you’ve got left can still win it and carry you out. There’s one bag for all of you, so think about who needs the bandage.' },
  { id: 'roadloot', at: ['open'], title: 'LOOK AT WHAT THEY LEFT', text: 'When you’ve won, you can go through what they had on them. It’s what they fought with. Most of the guns are only good for scrap by then, but not all of them.' },
  { id: 'longhaul', at: ['wild', 'town'], when: (c) => (c.rpg?.legsRidden || 0) > 1 && !(c.rpg?.haul?.n > 0), title: 'SEVERAL ROADS IN ONE GO', text: 'A long haul is on brown paper, at the top of the board. It’s two to five roads without the map in between, most of the time with a fight after each of them. Whoever sends you pays for the fuel.' },
  { id: 'haulthree', at: ['wild'], when: (c) => !!c.rpg?.haul?.on, now: 1, title: 'THREE CHANCES', text: 'A wreck, a road that went wrong or a lost fight costs one of them. If all three are gone, the job has failed. Bringing it to the end slowly is better than not bringing it at all.' },
  { id: 'haulmend', at: ['open', 'wild'], when: (c) => !!c.rpg?.haul?.on, title: 'USE YOUR BAG BETWEEN THE ROADS', text: 'The hurt you have stays with you from one road to the next. On the page in between you can use what’s in your bag, and in most towns a healer will see you there.' },
  { id: 'openout', at: ['open'], title: 'YOU CAN GET AWAY', text: 'Get to either end of the road and leave. It costs a little fuel at most. If they put you down, you come round with 40% of your life and less scrap. You never lose a bike, a rider or a part.' },
];

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const tipSeen = (id) => !!read()[id];
export function markTip(id) { const r = read(); r[id] = (r[id] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ } }
let last = []; // the ones just shown, so that none comes twice in a row

export function pickTip(at, c = {}) { // -> { id, title, text, fresh }, or null
  const r = read(), fit = TIPS.filter((t) => { try { return t.at.includes(at) && (!t.when || t.when(c)); } catch { return false; } }); if (!fit.length) return null;
  const fresh = fit.filter((t) => !r[t.id]), old = fit.filter((t) => !last.slice(0, fit.length >> 1).includes(t.id));
  // out on the map the riding and the wasteland take turns, or a new rider would hear about fuel after twenty rides
  const turn = at === 'wild' && fresh.find((t) => t.at.includes('road') === (Object.keys(r).length % 2 === 1));
  // lost to it: where it is soft, once more. Every second time something else, while there is something new
  const tries = c.rpg?.tries?.[town(c)] || 0, soft = tries > 0 && (tries % 2 === 1 || !fresh.length) && fit.find((q) => q.weak);
  const t = soft || fresh.find((q) => q.now) || turn || fresh[0] || (old.length ? old : fit)[Math.floor(Math.random() * (old.length || fit.length))];
  last = [t.id, ...last].slice(0, 8); const names = c.touch ? GLASS : KEYS;
  return { id: t.id, title: t.title, text: ((c.touch && t.glass) || t.text).replace(/\{(\w+)\}/g, (_, k) => names[k] || k), fresh: !r[t.id] };
}
