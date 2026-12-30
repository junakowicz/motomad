// ---------------------------------------------------------------------------
// The ones who only turn up once: who is standing there, what they say, and what
// you can do about it. Everybody else is made up on the spot, and their words are
// in genTalk.js. When and where they turn up is road.js; what a choice costs and
// what a fight leaves is meet.js. Plain words: what you see, what they want, and a way past them that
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
