// ---------------------------------------------------------------------------
// Who is standing there, what they say, and what you can do about it. When and
// where they turn up is road.js; what a choice costs and what a fight leaves is
// meet.js. Plain words: what you see, what they want, and a way past them that
// costs something, next to the one that costs blood.
//
//   text(x)   x { town, toll, n, foes, mates, home, s }: home is the town you came from
//   opts      in the order they are shown
//     fight   on foot, against what meet.js sets up under the same name
//     pay     scrap: 1 for what they ask (x.toll, or whatever you have if it is less), or a number, and then you need to have it
//     fuel    the long way round. With less than that in the tank it takes what there is
//     give    things out of your bag, and you need to have them
//     free    nothing
//     if(x)   only offered then
//     then    what comes of it      find  what you get (spoils.js)      fx  { xp, life, trust, pass }
//   won       after the fight       find, fx  the same, and only if you win
// ---------------------------------------------------------------------------
const round = (label, then, fuel = 4) => ({ label, fuel, then });
export const TALK = {
  // ---- the three who are against you
  chain: { title: 'THE CHAIN', text: (x) => `There’s a chain across the road, just before ${x.town}. The people holding it wear the blue of the Toll Kings. One of them puts out a hand. “${x.toll} scrap, and you can go on in.”`,
    opts: [{ label: 'I’m not paying.', fight: 1 }, { label: 'Show them the receipt.', free: 1, if: (x) => x.pass, then: 'They read it, and then they read it again. The chain goes down.' }, { label: 'Pay.', pay: 1, then: 'They count it twice and let the chain down.' }, round('Turn round and take the long way in.', 'It takes an hour, and nobody stops you.')],
    won: 'You step over the chain and leave it lying there. The next one can pay with their feet.' },
  pace: { title: 'THE REDLINE ARE WAITING', text: () => 'The Redline got here before you. They’re standing next to their bikes, and they’re wide awake. They always are. “We had money on that race,” one of them says. “Somebody has to pay us back.”',
    opts: [{ label: 'Then come and get it.', fight: 1 }, { label: 'Give them what they lost.', pay: 1, then: '“See? Easy,” they say, and they’re gone before you’ve got your gloves back on.' }, round('Ride round them, across the open ground.', 'They shout something. You’re too far away to hear it.')],
    won: 'Their bikes are still running. You turn the engines off.' },
  logs: { title: 'LOGS ON THE ROAD', text: () => 'Somebody has cut down the trees by the road and left them lying across it. The Clearcut are sitting on top. “Nothing grows past here,” one of them says. “And nobody rides past here either.”',
    opts: [{ label: 'Get off the road.', fight: 1 }, { label: 'What does it cost to move one of them?', pay: 1, then: 'Two of them roll a log aside. The others watch you go through, and nobody says anything.' }, round('Go round, between the stumps.', 'It’s slow going, and you hear their saws the whole way.')],
    won: 'You roll the logs into the ditch. It takes longer than the fight did.' },
  // ---- anybody
  strip: { title: 'THE WRECKERS', text: () => 'Some people are taking a car apart by the side of the road. They stop when they see your bike. “That’s worth more than this,” one of them says, and picks up a gun.',
    opts: [{ label: 'You’re not having it.', fight: 1 }, { label: 'Count us again.', free: 1, if: (x) => x.mates >= 2, then: 'They count. Then they find they’ve still got plenty to do on the car.' }, { label: 'Take this, and leave the bike alone.', pay: 1, then: 'They go through it, and then they go back to the car.' }, round('Don’t stop. Ride straight through the ditch.', 'They run after you for a while, and then they give up.')],
    won: 'You leave them the car.' },
  cart: { title: 'SOMEBODY WITH A CART', text: () => 'An old woman is standing in the road with a handcart, and the people round her are going through her things. She sees you. She doesn’t call out.',
    opts: [{ label: 'Leave her alone.', fight: 1 }, { label: 'I’ll pay for it, whatever it is.', pay: 1, then: 'They take the scrap and go. She gives you something for the road, and doesn’t ask why you did it.', find: [['good', 1]], fx: { xp: 15 } }, { label: 'Ride on.', free: 1, then: (x) => `You ride on. Nobody in ${x.town} asks whether you saw anything.` }],
    won: 'She gets her cart back. “Take something,” she says. “I was going to sell it anyway.”', find: [['good', 2]], fx: { xp: 15 } },
  iron: { title: 'SOMEBODY ALL IN IRON', text: (x) => `Somebody is standing in the middle of the road, shut in iron from head to foot. “Nobody goes into ${x.town} with a gun,” they say. “I get paid for every gun.” They don’t say who pays.${x.foes > 1 ? ` ${x.foes > 2 ? 'Some people come' : 'Somebody else comes'} up behind them when they see that you’re not alone.` : ''}`,
    opts: [{ label: 'Then you’ve got work to do.', fight: 1 }, { label: 'I’ll pay you more.', pay: 1, then: 'They take it, step aside, and look the other way for exactly as long as it takes.' }, round('Turn round and go another way.', 'They’re still standing there when you look back.')],
    won: 'It takes a while before anybody goes near the iron. It’s still warm.' },
  cloth: { title: 'YOUR FLAG', text: (x) => `Some people with a ladder are standing under your flag at the edge of ${x.town}. One of them is halfway up already. A child has run out on the road to stop you, and points.`,
    opts: [{ label: 'Get down from there.', fight: 1 }, { label: 'Let them have it. I’ll pay for a new one.', pay: 1, then: 'They take it down and go. By the evening somebody has sewn another one.' }, { label: 'Leave it to the town.', free: 1, then: (x) => `The people of ${x.town} chase them off themselves. It takes them most of the night.` }],
    won: 'The flag’s still up. The child wants to know whether you do this every day.', fx: { xp: 15 } },
  // ---- animals
  pack: { title: 'SOMETHING IN THE ROAD', text: () => 'A supply cart is lying on its side, and coyotes have found it. They look up when they hear you coming. They don’t leave.',
    opts: [{ label: 'Chase them off.', fight: 1 }, { label: 'Throw them some tins.', give: { cans: 2 }, then: 'They go after the tins and leave the cart alone. You’ve got time for a quick look through it.', find: [['good', 1]] }, round('Let them have it, and go round.', 'They watch you until you’re gone.', 3)],
    won: 'It’s quiet. What’s left on the cart is yours.', find: [['good', 2]] },
  rats: { title: 'THE BUS', text: () => 'A bus is standing across the road with its doors open. Something moves behind the windows. Then they come out, and they’re rats, big ones.',
    opts: [{ label: 'Stand your ground.', fight: 1 }, { label: 'Throw them some tins.', give: { cans: 2 }, then: 'You can hear them fighting over the tins. You go through the bus from the other end.', find: [['good', 1]] }, round('Go round the back of it.', 'Something scratches at the inside of the windows as you go by.', 3)],
    won: 'Nobody’s been in this bus for years, apart from them. There are still bags under the seats.', find: [['good', 2]] },
  lizards: { title: 'THE WARM ROAD', text: () => 'Lizards are lying on the road, because it’s still warm. They’re as long as a person. There’s a rucksack between them, and nobody’s wearing it. One of them gets up, and then they all do.',
    opts: [{ label: 'I want that rucksack.', fight: 1 }, { label: 'Throw them some tins.', give: { cans: 2 }, then: 'You take the rucksack while they’re busy with the tins.', find: [['good', 1]] }, round('Leave them the road.', 'They lie down again before you’re out of sight.', 3)],
    won: 'You go through the rucksack. There’s a name in it, but you don’t know it.', find: [['good', 2]] },
  scorpions: { title: 'AN EMPTY CAMP', text: () => 'Somebody’s camp is standing by the road, and nobody’s in it. Then the ground in front of the tent moves. Scorpions.',
    opts: [{ label: 'I want to see what’s in that tent.', fight: 1 }, round('Nobody needs a tent that badly.', 'You keep your feet up until you’re well past it.', 3)],
    won: 'The tent’s empty. Whoever slept here left in a hurry, and left most of it behind.', find: [['good', 3]] },

  // ---- once
  chairs: { title: 'FOUR CHAIRS', text: () => 'Four chairs are standing by the road. They’ve grown out of the ground, all in one piece, and so has the sign next to them. It says PLEASE TAKE A SEAT. There’s a cabinet as well, with a drawer in it. It starts to hum when you come closer.',
    opts: [{ label: 'Sit down.', free: 1, then: 'The seat gets warm. You close your eyes for a moment. When you open them it’s an hour later, and nothing hurts as much as it did.', fx: { life: 0.3 } }, { label: 'Open the drawer.', free: 1, then: 'There’s medicine in it, sorted by colour, and it’s fresh. Somebody still fills this, or something does.', find: [['good:pills', 2], ['good:bandage', 1]] }, { label: 'Leave it alone.', free: 1, then: 'It stops humming when you’re far enough away.' }] },
  doorman: { title: 'THE DOORMAN', text: () => 'A big man is sitting by the road, next to a bike that won’t start. You know him. It’s the Doorman, from the pit in Ember Flat, without his iron on. He knows you too. “I’ve finished there,” he says. “I’m going to see my sister. If I get there.”',
    opts: [{ label: 'Take some of my fuel.', fuel: 5, need: 1, then: 'It starts. He thinks for a moment, and then he unties his helmet from the back and gives it to you. “My sister doesn’t like it,” he says.', find: [['wear:lid:riot', 1]], fx: { xp: 25 } }, { label: 'Sit with him for a while.', free: 1, then: 'He tells you how to fall so that it doesn’t hurt as much. It’s the most useful thing anybody has told you all week.', fx: { xp: 50 } }, { label: 'Ride on.', free: 1, then: 'He nods, and goes back to the engine.' }] },
  name: { title: 'SOMEBODY WITH YOUR NAME', text: () => 'Two people are taking money by the side of the road, and they’ve painted a small brown mushroom on their jackets. “The Undergrowth,” one of them says. “It’s for the upkeep.” They don’t know who you are.',
    opts: [{ label: 'Take those jackets off.', fight: 1 }, { label: 'I’m The Undergrowth. So are they.', free: 1, if: (x) => x.mates >= 1, then: 'They look at you, and then at who’s standing behind you. They give you everything they took today, and they’re very polite about it.', find: [['scrap', 14]], fx: { xp: 25 } }, { label: 'Tell them who you are, and show them how it’s done.', pay: 15, then: (x) => `You give them scrap to get started, and they fill up the next rider’s tank for nothing. People in ${x.town} hear about it.`, fx: { xp: 90 } }, { label: 'Say nothing, and pay.', pay: 1, then: '“Thank you for your support,” they say.' }],
    won: 'You scrape the mushroom off with your thumbnail. It wasn’t even a good one.', find: [['scrap', 14]] },
  courier: { title: 'THE OLD ONE', text: (x) => `A bike is lying in the ditch, and a courier next to it. They’ve been dead for a day or two. A very big coyote is lying across the bag. She’s old. She looks at you, and doesn’t get up.${x.foes > 1 ? ' There are younger ones further up the ditch.' : ''}`,
    opts: [{ label: 'Put some food down, and wait.', give: { cans: 1 }, then: 'She looks at it for a long time. Then she gets up, eats, and walks away. The bag’s still shut, and so is the case next to it.', find: [['gun:scatter', 1], ['good:coffee', 1], ['good:bandage', 1]] }, { label: 'I need that bag.', fight: 1 }, { label: 'Let her keep it.', free: 1, then: 'You ride past slowly. She watches you until you’re gone.' }],
    won: 'The bag’s still shut, and so is the case next to it.', find: [['gun:scatter', 1], ['good:coffee', 1], ['good:bandage', 1]] },
  bailiff: { title: 'THE BAILIFF', text: (x) => `A man in blue is sitting at a folding table in the middle of the road, with a thick book in front of him. It’s the Bailiff. He finds your name straight away. “${x.owe} scrap,” he says. “For roads you’ve used and not paid for. I’ll write you a receipt.”${x.foes > 1 ? ` ${x.foes > 2 ? 'His people are standing behind him with guns' : 'One of his people is standing behind him with a gun'}.` : ''}`,
    opts: [{ label: 'Pay, and take the receipt.', pay: 'owe', then: 'He writes it out slowly and blows on the ink. “Show them that at any chain,” he says. “They’ll let you through.”', fx: { pass: 1 } }, { label: 'Shut the book.', fight: 1 }, { label: 'I haven’t got that much.', free: 1, if: (x) => x.s.scrap < x.owe, then: 'He writes that down as well, and lets you by.' }, round('Turn round before he gets up.', 'He’s still writing when you lose sight of him.')],
    won: 'You tear the page with your name on it out of the book. It’s a long page.' },
  twitch: { title: 'TWITCH IS ASLEEP', text: () => 'Twitch is standing next to his bike with his eyes shut. You’ve raced him, and you’ve never seen him stand still. He’s asleep on his feet. Some people are going through his pockets. They look at you as if you might want a share.',
    opts: [{ label: 'Leave him alone.', fight: 1 }, { label: 'What has he got?', free: 1, then: 'You get a third of it. He’s still asleep when you ride away.', find: [['scrap', 10], ['good:valves', 1]] }, { label: 'Ride on.', free: 1, then: 'He’ll have to wake up some time.' }],
    won: '“How long was I out?” says Twitch. You tell him it can’t have been more than a minute. He gives you his gun, and says he’s got another one somewhere.', find: [['gun:smg', 1]] },
  tree: { title: 'THE LAST ONE', text: (x) => `There’s one big tree left along this road, and the Clearcut are standing round it with a saw. A child from ${x.town} has climbed up into it and won’t come down.`,
    opts: [{ label: 'Put the saw down.', fight: 1 }, { label: 'I’ll buy the tree.', pay: 45, then: (x) => `They’ve never sold one standing up before. They take the scrap and the saw, and go. The child runs ahead of you, and by the time you get to ${x.town} everybody knows.`, fx: { trust: 1, xp: 15 } }, { label: 'Ride on.', free: 1, then: 'You can hear the saw for a while.' }],
    won: (x) => `The child climbs down and runs home without a word. By the time you get to ${x.town}, everybody knows.`, fx: { trust: 1, xp: 15 } },
  carrier: { title: 'THE ONE WITH THE BAG', text: (x) => `A scorpion as big as a bike is standing on the road. Somebody’s saddlebag is stuck to its back, with the straps caught between the plates. It’s been there for so long that the shell has started to grow round it.${x.foes > 1 ? ' It’s got smaller ones with it.' : ''}`,
    opts: [{ label: 'I want that bag.', fight: 1 }, round('Go round it, a long way round.', 'It turns to face you the whole time.', 3)],
    won: 'You have to cut the straps. Everything inside is dry.', find: [['gun:rail', 1], ['good:filler', 1], ['good:chips', 2]] },
};
