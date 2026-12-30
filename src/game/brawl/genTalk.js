import { TOLL } from './road.js';

// ---------------------------------------------------------------------------
// The words for a fight that nobody has written down (plan.js, gen.js). First
// where you are and how they stand, then what the ground is like, and then what
// they want. Every sentence says something that can be seen when the fight
// starts, and there is one for every number of people it can be.
//
//   pageOfPlan(P, x)   the same as an entry in roadTalk.js: { title, text, opts, won, find, fx, story, own }
//     P   { who, how, ground, arms, why } as gen.js has settled it: too poor for a ring, and it is a line
//     x   viewOf() in meet.js, and { n: how many, men, dogs, guests, cloth, odds }
//   story   what stands behind them (open.js)      own   what lies between them because of it (ground.js)
// ---------------------------------------------------------------------------
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], num = (n) => NUM[n] || `${n}`, Cap = (t) => t[0].toUpperCase() + t.slice(1);
export const says = (x) => (x.men === 1 ? 'they say' : 'one of them says');
const COLOURS = { toll: 'the blue of the Toll Kings', red: 'the red of the Redline', cut: 'the white of the Clearcut' }, SIDE = { toll: 'the Toll Kings', red: 'the Redline', cut: 'the Clearcut' };
const folk = (n) => (n === 1 ? 'somebody' : `${num(n)} people`);

// ---- how they stand. N: who it is, small first letter; one: it is only one
const PEOPLE = {
  line: (N, o) => (o ? `${N} is standing in the middle of the road.` : `${N} are standing across the road, side by side.`),
  cover: (N, o) => (o ? `${N} is waiting for you, low down behind something by the road.` : `${N} are waiting for you, low down behind whatever’s lying by the road.`),
  ring: (N) => `${N} have spread out in a half circle across the road, and you’re riding into the open end of it.`,
  near: (N, o) => (o ? `${N} steps out onto the road and comes towards you.` : `${N} step out onto the road and come towards you.`),
  far: (N, o) => (o ? `${N} is standing a good way up the road, watching you come.` : `${N} are standing a good way up the road, well apart, watching you come.`),
  split: (N, o, n) => (n === 2 ? `${N} are waiting for you, one on each side of the road.` : `${N} are waiting for you on both sides of the road.`),
  tail: (N, o, n) => `${N} are waiting for you up the road. ${Cap(num(Math.ceil(n / 2)))} of them ${n > 2 ? 'are' : 'is'} in front, and ${num(Math.floor(n / 2))} ${n > 3 ? 'are' : 'is'} further back.`,
  busy: (N, o) => (o ? `${N} is standing by the road, facing the other way. It takes them a moment to notice you.` : `${N} are standing together by the road, facing the other way. It takes them a moment to notice you.`),
};
const BEASTS = {
  line: (N, o) => (o ? `${N} is standing in the road, and it doesn’t move.` : `${N} are standing in the road, and they don’t move.`),
  ring: (N) => `${N} come out up the road and spread out in a half circle in front of you.`,
  near: (N, o) => (o ? `${N} comes out onto the road and starts towards you.` : `${N} come out onto the road and start towards you.`),
  far: (N, o) => (o ? `${N} is sitting on the road, a good way up.` : `${N} are sitting on the road, a good way up.`),
  split: (N, o, n) => (n === 2 ? `${N} are coming at you, one from each side of the road.` : `${N} are coming at you from both sides of the road.`),
  tail: (N, o, n) => `${N} have been waiting for you up the road. ${Cap(num(Math.ceil(n / 2)))} of them ${n > 2 ? 'are' : 'is'} in front, and ${num(Math.floor(n / 2))} ${n > 3 ? 'are' : 'is'} further back.`,
  busy: (N, o) => (o ? `${N} is busy with something on the road. It takes it a moment to notice you.` : `${N} are busy with something on the road. It takes them a moment to notice you.`),
};
// ---- what the ground is like, by what grows or lies there (WALLS in gen.js)
const BAR = { crate: 'There’s a row of crates across the road, with two gaps in it.', rock: 'There’s a row of rocks across the road, with two gaps in it.', log: 'There are logs across the road, with two gaps between them.', tyres: 'There’s a wall of old tyres across the road, with two gaps in it.', growth: 'Bones have grown out of the road here, in a row, with two gaps between them.' };
const NARROW = { boulder: 'The road’s narrow here, with big rocks on both sides.', trunk: 'The road’s narrow here, with trees right up to it on both sides.', stack: 'The road’s narrow here, with crates piled up on both sides.' };
const THICK = { boulder: 'There are rocks taller than you on all sides, and you can’t see far.', trunk: 'The trees stand close together here, and you can’t see far.', stack: 'There are crates piled up on all sides, higher than you, and you can’t see far.' };
export const groundLine = (word, [low, tall]) => (word === 'open' ? 'There’s hardly anything here to get behind.' : word === 'wrecks' ? 'Old wrecks are standing all over the road.' : word === 'drums' ? 'There are fuel drums everywhere.' : word === 'bar' ? BAR[low] : word === 'narrow' ? NARROW[tall] : word === 'thick' ? THICK[tall] : '');

// ---- who they are, in one or two words for the sentence
const NOUN = {
  toll: (n) => `${folk(n)} in ${COLOURS.toll}`, red: (n) => `${n === 1 ? 'one' : num(n)} of the Redline`, cut: (n) => `${n === 1 ? 'one' : num(n)} of the Clearcut`, deserters: (n, x) => `${folk(n)} in ${COLOURS[x.cloth]}`,
  guards: (n) => (n === 1 ? 'a guard' : `${num(n)} guards`), hunters: (n, x) => `${n === 1 ? 'a hunter' : `${num(n)} hunters`} with ${x.dogs === 1 ? 'a tame coyote' : `${num(x.dogs)} tame coyotes`}`, iron: (n) => (n === 1 ? 'somebody shut in iron from head to foot' : `somebody shut in iron and ${folk(n - 1)} with guns`),
  coyotes: (n) => (n === 1 ? 'a coyote' : `${num(n)} coyotes`), rats: (n) => (n === 1 ? 'a rat as big as a dog' : `${num(n)} rats as big as dogs`), lizards: (n) => (n === 1 ? 'a lizard as long as a person' : `${num(n)} lizards as long as a person`), scorpions: (n) => (n === 1 ? 'a scorpion' : `${num(n)} scorpions`),
};
const KIN = ['coyotes', 'rats', 'lizards', 'scorpions'];

// ---- ways out that many of them share
const round = (label, then, fuel = 4) => ({ label, fuel, then }), pay = (label, then, o = {}) => ({ label, pay: 1, then, ...o }), fight = (label) => ({ label, fight: 1 }), tins = (then, n = 2) => ({ label: n > 1 ? 'Throw them some tins.' : 'Give them a tin.', give: { cans: n }, then });
const strong = (x) => x.odds >= 0.74, look = { label: 'Have a good look at us first.', free: 1, if: (x) => strong(x) && x.mates > 0, then: 'They do. Then they find something else to look at, and you ride on.' }, papers = { label: 'Show them the receipt.', free: 1, if: (x) => x.pass, then: 'They read it, and then they read it again. They let you through.' };

// story: open.js. own: things that lie there because of it. then: said after how they stand and what the ground is like
const WHY = {
  robbers: {
    scrap: { title: 'YOUR SCRAP', say: (x) => `“${x.ask} scrap,” ${says(x)}. “Then you can ride on.”`, opts: () => [fight('You’re not getting any.'), look, pay('Here. Take it.', 'They count it and let you by.'), round('Turn round and find another way.', 'They don’t come after you.')], won: 'You ride on with your scrap.' },
    bag: { title: 'WHAT’S IN THE BAG', say: (x) => `“Open your bag,” ${says(x)}. “We’ll have whatever’s good.”`, opts: () => [fight('It stays shut.'), look, { ...tins('They take the tins and wave you on.'), label: 'You can have the tins.' }, round('Turn round and find another way.', 'They shout after you, but nobody follows.')], won: 'You tie the bag back on.' },
    bike: { title: 'YOUR BIKE', say: (x) => `“Get off the bike,” ${says(x)}. “It’s ours now.”`, opts: () => [fight('It isn’t.'), look, pay('I’ll pay you to leave it alone.', 'They look at the scrap, and then at the bike. In the end they take the scrap.'), round('Turn round, fast.', 'You’re gone before they’ve worked out who should shoot.')], won: 'You check the bike over. It hasn’t got a scratch.' },
  },
  toll: {
    chain: { title: 'THE CHAIN', story: 'chain', own: ['block'], say: (x) => `There’s a chain across the road further up. “${x.ask} scrap,” ${says(x)}, “and you can go on in.”`, opts: () => [fight('I’m not paying.'), papers, pay('Pay.', 'They count it twice and let the chain down.'), round('Turn round and take the long way in.', 'It takes an hour, and nobody stops you.')], won: 'You step over the chain and leave it lying there.' },
    shut: { title: 'THE ROAD IS SHUT', story: 'chain', own: ['block'], say: (x) => `“The road’s shut,” ${says(x)}. “It opens again for ${x.ask} scrap.”`, opts: () => [fight('Then I’ll open it.'), papers, pay('Pay.', 'They let the chain down, and put it back up behind you.'), round('Ride back and go round.', 'It takes an hour, and nobody stops you.')], won: 'You unhook the chain and throw it into the ditch. The road’s open.' },
    count: { title: 'THE COUNT', story: 'bailiff', say: (x) => `They’ve put a table by the road, with a book on it. “We write down everybody who comes through,” ${says(x)}. “That costs ${x.ask} scrap.”`, opts: () => [fight('Leave me out of it.'), papers, pay('Pay.', 'They write down your name and the time, and you ride on.'), round('Turn round before they ask for your name.', 'They write something down anyway.')], won: 'You close the book and take it with you. Somebody will be glad to burn it.' },
  },
  red: {
    bet: { title: 'THE BET', story: 'pace', say: (x) => `“We had money on that race,” ${says(x)}. “Somebody has to pay us back.”`, opts: () => [fight('Then come and get it.'), pay('Give them what they lost.', 'They take it, and they’re gone before you’ve got your gloves back on.'), round('Ride round them, across the open ground.', 'They shout something. You’re too far away to hear it.')], won: 'Their bikes are still running. You turn the engines off.' },
    caps: { title: 'NO SLEEP', story: 'pace', say: (x) => `They haven’t slept for days, and they can’t stand still. “You’ve got something in that bag that keeps you awake,” ${says(x)}. “Hand it over.”`, opts: () => [fight('Go and lie down.'), { label: 'Give them some coffee.', give: { coffee: 1 }, then: 'They drink it cold, straight away, and forget about you.' }, pay('I’ll pay for your next one.', 'They take the scrap and start their bikes.'), round('Ride round them, across the open ground.', 'They don’t even turn their heads fast enough to see which way you went.')], won: 'It’s quiet, apart from their engines.' },
    bored: { title: 'NOTHING TO DO', story: 'pace', say: (x) => `“We’ve been standing here since this morning,” ${says(x)}. “You’re the first one who’s stopped. Let’s see what you’ve got.”`, opts: () => [fight('All right. Look.'), pay('Buy yourselves something to do.', 'They laugh, take the scrap and ride off to spend it.'), round('Don’t stop.', 'They think about coming after you, and then they don’t.')], won: 'Nobody else is going to stop here today.' },
  },
  cut: {
    logs: { title: 'LOGS ON THE ROAD', story: 'logs', own: ['log'], say: (x) => `They’ve cut down some trees and left them across the road further up. “Nothing grows past here,” ${says(x)}, “and nobody rides past here either.”`, opts: () => [fight('Get off the road.'), pay('What does it cost to let me by?', 'They take it and roll a log aside.'), round('Go round, between the stumps.', 'It’s slow going, and you can hear their saws the whole way.')], won: 'You roll the logs into the ditch. It takes longer than the fight did.' },
    burn: { title: 'CANS OF FUEL', story: 'burn', say: (x) => `They’ve lined up cans of fuel by the road. “We’re burning this side of the road tonight,” ${says(x)}. “Go back, or stay and watch it from the inside.”`, opts: () => [fight('Nothing’s going to burn here.'), pay('Let me through first.', 'They take the scrap and tell you to hurry.'), round('Turn round.', 'You can see the smoke from the other road.')], won: (x) => `You pour the fuel into the ground, a long way from anything that burns. Somebody from ${x.town} has watched you do it.`, fx: { xp: 15 } },
    hands: { title: 'HANDS FOR THE SAWS', story: 'logs', own: ['log'], say: (x) => `“We need people for the saws,” ${says(x)}. “You look strong enough. Get off the bike.”`, opts: () => [fight('I’ve got a job.'), pay('Find somebody else. I’ll pay for it.', 'They take the scrap and wait for the next one.'), round('Turn round.', 'They need people who don’t run, somebody shouts after you.')], won: 'Two people climb out of the ditch, with sawdust in their hair. They thank you and walk home.', fx: { xp: 15 } },
  },
  pickers: {
    wreck: { title: 'THE WRECKERS', story: 'strip', own: ['wreck'], say: (x) => `There’s a car, and half of it’s been taken apart. “That’s worth more than this,” ${says(x)}, and looks at your bike.`, opts: () => [fight('You’re not having it.'), look, pay('Take this, and leave the bike alone.', 'They go through it, and then they go back to the car.'), round('Turn round.', 'They run after you for a while, and then they give up.')], won: 'You leave them the car.' },
    swap: { title: 'A SWAP', story: 'strip', own: ['tyres'], say: (x) => `They’ve got half a car, and they want something that runs. “We’ll swap,” ${says(x)}. “This for your bike.” It isn’t a question.`, opts: () => [fight('Keep your car.'), look, { label: 'I’ve got spark plugs. That might help.', give: { plugs: 1 }, then: 'They put the plugs in and try the engine. It coughs, and then it runs. They’ve forgotten you’re there.', fx: { xp: 25 } }, pay('How about scrap?', 'They’ll take scrap.'), round('Turn round.', 'They can’t follow you in half a car.')], won: 'You look under the bonnet before you go. There was nothing wrong with it that a plug couldn’t have fixed.' },
  },
  deserters: {
    hungry: { title: 'HUNGRY', say: (x) => `“We’re not with ${SIDE[x.cloth]} any more,” ${says(x)}. “And we haven’t eaten for three days. Give us what you’ve got.”`, opts: () => [fight('No.'), { label: 'Give them something to eat.', give: { cans: 2 }, then: 'They eat standing up. When they’ve finished they give you something for it, and say it was fair.', find: [['good', 1]], fx: { xp: 25 } }, pay('Buy yourselves some food.', (x) => `They take the scrap and walk off towards ${x.home}.`), round('Turn round.', 'They’re too tired to come after you.')], won: 'There’s nothing to eat in their pockets. They were telling the truth.' },
    quiet: { title: 'NOBODY HAS SEEN THEM', say: (x) => `“We’ve left ${SIDE[x.cloth]},” ${says(x)}. “They mustn’t find out which way we went. So you’re not going to tell them.”`, opts: () => [fight('Try and stop me.'), { label: 'I haven’t seen anybody.', free: 1, if: strong, then: 'They look at each other. In the end they believe you, or they decide to.' }, pay('Take this, and get as far away as you can.', 'They hadn’t expected that. They thank you and go.', { fx: { xp: 25 } }), round('Turn round.', 'They stand there until they can’t see you any more.')], won: 'Nobody’s going to ask you about them.' },
  },
  guards: {
    nervous: { title: 'NERVOUS GUARDS', story: 'cart', own: ['cart'], say: (x) => `There’s a cart, and somebody’s tried to rob it twice this week. “Not one step closer,” ${says(x)}. ${x.men === 1 ? 'Their' : 'Everybody’s'} finger is already on the trigger.`, opts: () => [fight('Point that somewhere else.'), { label: 'Switch off the lights, let the engine run, and wait until they’ve gone.', fuel: 2, then: 'It takes a while. Nobody turns their back on you until the cart’s out of sight.' }, round('Turn round.', 'Nobody shoots.', 4)], won: 'The cart’s full of ordinary things. You can’t carry all of them.', find: [['good', 1]] },
    price: { title: 'NOT FOR SALE', story: 'cart', own: ['cart'], say: (x) => `They’re looking after a cart. “It isn’t for sale,” ${says(x)}, before you’ve asked. “And you’re not going past it either.”`, opts: () => [fight('I’m going past it.'), look, pay('I’ll pay for what I use of the road.', 'They pull the cart aside for you.'), round('Turn round.', 'They watch you until you’re gone.')], won: 'You go past the cart. Then you go back and have a look at it.', find: [['good', 1]] },
  },
  hunters: {
    dogs: { title: 'HUNTERS', say: (x) => `“${x.dogs === 1 ? 'It’s' : 'They’re'} hungry,” ${says(x)}, “and so ${x.men === 1 ? 'am I' : 'are we'}. What’s in the bag?”`, opts: () => [fight('Hold on to your animals.'), tins('The coyotes get the tins, and you get past.'), round('Turn round.', 'You can hear them howling for a while.')], won: 'You leave the rope lying there.' },
    scent: { title: 'TWO DAYS OF WAITING', say: (x) => `“${x.men === 1 ? 'I’ve' : 'We’ve'} been lying here for two days without a noise,” ${says(x)}, “and then you come along with that engine. That’ll cost you ${x.ask} scrap.”`, opts: () => [fight('Nobody owns the noise.'), pay('Pay for the noise.', 'They take it, and tell you to go quietly. You try.'), round('Turn round, slowly, and push the bike for a bit.', 'They nod. That’s more like it.', 2)], won: 'Whatever they were after is a long way off by now.' },
  },
  posse: {
    face: { title: 'A DRAWING', say: (x) => `They’ve got a drawing with them. ${x.men === 1 ? 'They look' : 'One of them looks'} at it, and then at you. “That’s the one,” ${says(x)}. It isn’t a good drawing.`, opts: () => [fight('It isn’t me.'), { label: 'Ask to see the drawing.', free: 1, if: strong, then: 'You hold it next to your face. They take a step back and say it could be anybody.' }, pay('I’ll give you what they’re paying.', 'They fold up the drawing and give it to you.'), round('Turn round.', 'They follow you for a while, and then they lose you.')], won: 'You keep the drawing. The nose is wrong.' },
    debt: { title: 'WHAT YOU OWE', say: (x) => `“Somebody in ${x.home} says you left without paying,” ${says(x)}. “It’s ${x.ask} scrap, and we get half.”`, opts: () => [fight('I paid.'), look, pay('Pay again.', 'They give you a piece of paper that says you’ve paid. It has somebody else’s name on it.'), round('Turn round and go another way.', 'They don’t get paid enough to follow you.')], won: (x) => `They really did have a piece of paper from ${x.home}. It has somebody else’s name on it.` },
  },
  iron: {
    guns: { title: 'SOMEBODY ALL IN IRON', say: (x) => `“Nobody goes into ${x.town} with a gun,” says the one in iron. “I get paid for every gun.” They don’t say who pays.`, opts: () => [fight('Then you’ve got work to do.'), pay('I’ll pay you more.', 'They take it, step aside, and look the other way for exactly as long as it takes.'), round('Turn round and go another way.', 'They’re still standing there when you look back.')], won: 'It takes a while before anybody goes near the iron. It’s still warm.' },
    hired: { title: 'PAID BY THE DAY', say: () => '“I’m paid to stop whoever comes along,” says the one in iron. “I’ve got nothing against you.”', opts: () => [fight('Same here.'), pay('What do they pay you for a day off?', 'They think about it for a moment. Then they take the scrap and sit down.'), round('Turn round and go another way.', 'It’s too heavy to run in. Nobody follows you.')], won: 'You leave the iron where it is. Nobody could carry it anyway.' },
  },
  thieves: {
    doctor: { title: 'THE DOCTOR’S BAG', story: 'bag', say: (x) => `There’s a doctor’s bag on the ground, and it’s been emptied out. The doctor isn’t there. “Ride on,” ${says(x)}. “This is ours.”`, opts: () => [fight('That goes back to the doctor.'), pay('I’ll buy it off you.', (x) => `You leave the bag with somebody in ${x.town}. They make you keep one of the bandages.`, { find: [['good:bandage', 1]], fx: { xp: 15 } }), { label: 'Ride on.', free: 1, then: 'You ride on. Nobody asks you about it.' }], won: (x) => `You put everything back, and somebody in ${x.town} takes the bag to the doctor. They make you keep one of the bandages.`, find: [['good:bandage', 1]], fx: { xp: 15 } },
    post: { title: 'OTHER PEOPLE’S LETTERS', story: 'bag', say: (x) => `They’ve got the post for ${x.town}, and they’re tearing the letters open, one after another. “Nothing in here for you,” ${says(x)}.`, opts: () => [fight('Put them back in the bag.'), pay('I’ll pay for the letters.', (x) => `In ${x.town} people come out on the street and wait for theirs.`, { fx: { xp: 40 } }), { label: 'Ride on.', free: 1, then: (x) => `You ride on. In ${x.town} somebody asks whether you’ve seen the post.` }], won: (x) => `You pick up the letters. In ${x.town} people come out on the street and wait for theirs.`, find: [['good', 1]], fx: { xp: 25 } },
  },
  pump: {
    water: { title: 'THE PUMP', story: 'pump', say: (x) => `It’s the only pump on this road. “Water’s ${x.ask} scrap,” ${says(x)}. “So is going past it.”`, opts: () => [fight('Nobody owns the water.'), pay('Pay, and have a drink as well.', 'It’s cold, and it tastes of iron. You feel better.', { fx: { life: 0.05 } }), round('Go round, and stay thirsty.', 'You think about water the whole way.')], won: 'You drink, and wash off the dust. The next one who comes by can have it for nothing.', fx: { life: 0.06, xp: 15 } },
  },
  feud: {
    cart: { title: 'SHOTS UP AHEAD', story: 'cart', own: ['cart'], feud: (x) => `${x.guests === 1 ? 'Somebody with a cart is' : 'Two people with a cart are'} lying flat on the road next to you, and somebody’s shooting at them. “Help ${x.guests === 1 ? 'me' : 'us'},” they say. “They want everything.”`, opts: () => [fight('Help them.'), pay('Shout that you’ll pay for the cart.', 'The shooting stops. They take your scrap and go, and you get something off the cart.', { find: [['good', 1]], fx: { xp: 15 } }), { label: 'Ride back out of it.', free: 1, then: 'You can hear it for a while, and then you can’t.' }], won: '“Take something,” they say. “We’d have lost all of it.”', find: [['good', 1]], fx: { xp: 25 } },
    rider: { title: 'SOMEBODY IN TROUBLE', story: 'courier2', feud: (x) => `${x.guests === 1 ? 'Somebody has' : 'Two people have'} come off a bike and got down behind the first thing they could find, right next to you. “They’ve been after ${x.guests === 1 ? 'me' : 'us'} since ${x.home},” they say.`, opts: () => [fight('Get down next to them.'), pay('Throw some scrap out on the road, and wait.', 'The others come out, pick it up and leave. You hear somebody breathe out.', { fx: { xp: 25 } }), { label: 'Ride back out of it.', free: 1, then: 'You don’t look round.' }], won: 'They share what they’ve got with you, and then they try to get the bike started.', find: [['good', 1]], fx: { xp: 25 } },
  },
  flag: {
    ladder: { title: 'YOUR FLAG', story: 'cloth', say: (x) => `They’re here for your flag at the edge of ${x.town}. They’ve even brought a ladder.`, opts: () => [fight('Leave it where it is.'), pay('Let them have it. I’ll pay for a new one.', 'They take it down and go. By the evening somebody has sewn another one.'), { label: 'Leave it to the town.', free: 1, then: (x) => `The people of ${x.town} chase them off themselves. It takes them most of the night.` }], won: 'The flag’s still up. A child has watched all of it, and wants to know whether you do this every day.', fx: { xp: 15 } },
    before: { title: 'BEFORE THE FLAG', story: 'cloth', say: (x) => `“${x.town} was better before you put that up,” ${says(x)}, and points at your flag. “We’re going to help you take it down.”`, opts: () => [fight('It stays up.'), look, pay('What would make it better?', 'Scrap would. They take it and go home.'), round('Turn round and come in from the other side.', 'By the time you’re in town they’ve gone, and the flag’s still there.')], won: (x) => `The flag stays up. Somebody in ${x.town} says the ones on the road always complain, whoever’s flag it is.`, fx: { xp: 15 } },
  },
  coyotes: {
    load: { title: 'A CART ON ITS SIDE', story: 'pack', own: ['cart'], say: () => 'A supply cart has turned over, and the food’s all over the road. They think it’s theirs.', opts: () => [fight('Chase them off.'), { ...tins('They go after the tins and leave the cart alone. You’ve got time for a quick look through it.'), find: [['good', 1]] }, round('Let them have it, and go round.', 'They watch you until you’re gone.', 3)], won: 'What’s left on the cart is yours.', find: [['good', 1]] },
    follow: { title: 'COYOTES', say: (x) => (x.n === 1 ? 'It’s thin, and it isn’t afraid of the engine.' : 'They’re thin, and they aren’t afraid of the engine.'), opts: () => [fight('Get off the bike and stand still.'), tins('They fight over the tins, and you ride on.', 1), round('Ride faster than they can run.', 'They can run for a long time. You can ride for longer.', 3)], won: 'It’s quiet again.' },
  },
  rats: {
    bus: { title: 'THE BUS', story: 'rats', say: () => 'There’s a bus across the road with its doors open, and that’s where they live.', opts: () => [fight('Stand your ground.'), { ...tins('They fight over the tins. You go through the bus from the other end.'), find: [['good', 1]] }, round('Go round the back of it.', 'Something scratches at the inside of the windows as you go by.', 3)], won: 'Nobody else has been in this bus for years. There are still bags under the seats.', find: [['good', 1]] },
    smell: { title: 'RATS', say: () => 'It smells of something dead here. They smell of it too.', opts: () => [fight('Stand your ground.'), tins('They fight over the tins, and you ride on.', 1), round('Turn round.', 'They lose interest before you’ve found another road.', 3)], won: 'It still smells the same.' },
  },
  lizards: {
    warm: { title: 'THE WARM ROAD', story: 'sack', say: (x) => `The road’s still warm from the sun, and ${x.n === 1 ? 'it doesn’t want to leave' : 'they don’t want to leave'}. There’s a rucksack by the side of it, and nobody’s wearing it.`, opts: () => [fight('I want that rucksack.'), { ...tins('You take the rucksack while they’re busy with the tins.'), find: [['good', 1]] }, round('Leave them the road.', 'They lie down again before you’re out of sight.', 3)], won: 'You go through the rucksack. There’s a name in it, but you don’t know it.', find: [['good', 1]] },
    nest: { title: 'EGGS', story: 'nest', say: (x) => `There are eggs in the warm ground by the road, and you’ve come too close.`, opts: () => [fight('Stand your ground.'), tins('They eat, and forget about you for long enough.', 1), round('Go back the way you came, slowly.', 'As soon as you’re far enough away they lie down again.', 3)], won: 'You leave the eggs where they are.' },
  },
  scorpions: {
    camp: { title: 'AN EMPTY CAMP', story: 'scorpions', own: ['crate'], say: () => 'Somebody’s camp is standing by the road. Whoever slept there has left in a hurry.', opts: () => [fight('I want to see what’s in that tent.'), round('Nobody needs a tent that badly.', 'You keep your feet up until you’re well past it.', 3)], won: 'The tent’s empty, but they left most of their things behind.', find: [['good', 2]] },
    sand: { title: 'SCORPIONS', say: (x) => `The ground was moving before you saw what it was. ${x.n === 1 ? 'It can' : 'They can'} feel your engine.`, opts: () => [fight('Get off the bike.'), round('Turn off the engine and roll back.', 'You don’t start it again until the road’s empty.', 3)], won: 'You look twice before you put your foot down.' },
  },
};
export const WHYS = WHY;

// who is there and how they stand. first: what comes before it, if somebody is already in it with them
export function sceneOf(P, x, first = '') {
  const n = x.n, o = n === 1, N = Cap(NOUN[P.who] ? NOUN[P.who](P.who === 'hunters' ? x.men : n, x) : folk(n)), far = x.power ? `${Cap(num(n))} ${o ? 'person' : 'people'} in ${COLOURS[x.cloth]}` : N, stands = (KIN.includes(P.who) ? BEASTS : PEOPLE)[P.how];
  return first ? `${first} ${stands(far, o, n)}` : stands(N, o, n);
}
export function pageOfPlan(P, x0, walls) {
  const W = WHY[P.who][P.why], x = { ...x0, ask: TOLL(x0.level) };
  return { title: W.title, story: W.story || null, own: W.own || [], text: [sceneOf(P, x, W.feud ? W.feud(x) : ''), groundLine(P.ground, walls), W.say ? W.say(x) : ''].filter(Boolean).join(' '), opts: W.opts(x), won: W.won, find: W.find, fx: W.fx };
}

// ---- what you are up against, in plain words: how many, what they carry, how much they have on
const GUNS = { iron: ['a tyre iron', 'tyre irons'], pistol: ['a pistol', 'pistols'], smg: ['a machine gun', 'machine guns'], scatter: ['a scattergun', 'scatterguns'], rail: ['a rail gun', 'rail guns'], thumper: ['a thumper', 'thumpers'] }, MARK = { 2: ' II', 3: ' III' };
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const ONE = { coyote: ['A coyote', 'coyotes'], rat: ['A rat', 'rats'], lizard: ['A lizard', 'lizards'], scorpion: ['A scorpion', 'scorpions'], old: ['An old coyote', 'coyotes'] };
export function factLines(q) { // q: sight() in gen.js
  const o = [], big = q.size > 1.35 ? (q.beasts === 1 ? ', a big one' : ', big ones') : q.size < 0.95 ? (q.beasts === 1 ? ', a young one' : ', young ones') : '';
  if (q.heavy) o.push('Somebody shut in iron, with a gun that lobs charges.'); if (q.men) o.push(`${q.men === 1 ? 'One' : Cap(num(q.men))} ${q.men === 1 ? 'person' : 'people'} with ${and([...q.arms].sort((a, b) => Object.keys(GUNS).indexOf(b[0].split(':')[0]) - Object.keys(GUNS).indexOf(a[0].split(':')[0]) || b[0].localeCompare(a[0])).map(([k, n], i, l) => { const [b, m] = k.split(':'), G = GUNS[b]; return n === 1 ? `${G[0]}${MARK[m] || ''}` : `${l.length > 1 ? `${num(n)} ` : ''}${G[1]}${MARK[m] || ''}`; }))}.`);
  if (q.men) o.push(q.plate < 12 ? 'No armour worth the name.' : q.plate < 40 ? 'Not much armour.' : q.plate < 75 ? 'Good armour.' : 'Heavy armour.'); if (q.beasts) o.push(`${q.beasts === 1 ? ONE[q.kind]?.[0] || 'An animal' : `${Cap(num(q.beasts))} ${q.dogs ? 'tame ' : ''}${ONE[q.kind]?.[1] || 'animals'}`}${big}.`); return o;
}
