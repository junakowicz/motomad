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
import { rivets } from '../money.js';

const round = (label, then, fuel = 4) => ({ label, fuel, then });
export const TALK = {
  chairs: { title: 'FOUR CHAIRS', text: () => 'Four chairs stand by the road. They have grown out of the ground in one piece, and so has the sign next to them, which says PLEASE TAKE A SEAT. Beside it is a cabinet with a drawer, and it starts to hum when you come closer.',
    opts: [{ label: 'Sit down and rest.', free: 1, then: 'The seat gets warm, and you close your eyes for a moment. When you open them an hour has passed, and your wounds hurt less.', fx: { life: 0.3 } }, { label: 'Open the drawer.', free: 1, then: 'There is medicine in it, fresh and sorted by colour. Somebody still fills this drawer, or some machine does.', find: [['good:pills', 2], ['good:bandage', 1]] }, { label: 'Leave it alone.', free: 1, then: 'The cabinet stops humming when you are far enough away.' }] },
  doorman: { title: 'THE DOORMAN', text: () => 'A big man is sitting by the road next to a bike that does not start. He is the Doorman from the pit in Ember Flat, without his iron armour, and he recognises you. “I’ve finished there,” he says. “I’m on my way to my sister, but the tank’s empty.”',
    opts: [{ label: 'Take some of my fuel.', fuel: 5, need: 1, then: 'The bike starts. The Doorman thinks for a moment, and then he unties his helmet from the back and gives it to you. “My sister doesn’t like it,” he says.', find: [['wear:lid:riot', 1]], fx: { xp: 25 } }, { label: 'Sit with him for a while.', free: 1, then: 'He tells you how to fall so that it hurts less. It is the most useful thing that anybody has told you this week.', fx: { xp: 50 } }, { label: 'Ride on.', free: 1, then: 'He nods, and goes back to his bike.' }] },
  name: { title: 'RIDERS WHO USE YOUR NAME', text: () => 'Two people are taking money from riders by the side of the road. They have painted a small brown mushroom on their jackets, which is your sign. “We’re the Undergrowth,” one of them says. “It’s for the upkeep of the road.” They do not know who you are.',
    opts: [{ label: 'Take those jackets off.', fight: 1 }, { label: 'I lead the Undergrowth, and this is my crew.', free: 1, if: (x) => x.mates >= 1, then: 'They look at you, and then at the riders behind you. Very politely, they give you everything they have taken today.', find: [['scrap', 14]], fx: { xp: 25 } }, { label: 'Tell them who you are, and show them how to do it properly.', pay: 15, then: (x) => `You give them rivets to begin with, and they fill up the next rider’s tank for nothing. People in ${x.town} hear about it.`, fx: { xp: 90 } }, { label: 'Say nothing, and pay.', pay: 1, then: '“Thank you for your support,” they say, and let you pass.' }],
    won: 'You scrape the mushrooms off their jackets with your thumbnail. They were badly painted.', find: [['scrap', 14]] },
  courier: { title: 'THE COURIER’S BAG', text: (x) => `A bike is lying in the ditch, and next to it a courier who has been dead for a day or two. An old and very big coyote is lying across the courier’s bag. She looks at you, but she does not get up.${x.foes > 1 ? ` ${x.foes > 2 ? 'Some younger ones are' : 'A younger one is'} further up the ditch.` : ''}`,
    opts: [{ label: 'Put some food down, and wait.', give: { cans: 1 }, then: 'She looks at the food for a long time. Then she gets up, eats it and walks away. The bag is still shut, and so is the gun case next to it.', find: [['gun:scatter', 1], ['good:coffee', 1], ['good:bandage', 1]] }, { label: 'Fight for the bag.', fight: 1 }, { label: 'Let her keep it.', free: 1, then: 'You ride past slowly, and she watches you until you are out of sight.' }],
    won: 'The bag is still shut, and so is the gun case next to it.', find: [['gun:scatter', 1], ['good:coffee', 1], ['good:bandage', 1]] },
  bailiff: { title: 'THE BAILIFF', text: (x) => `The Bailiff is sitting at a folding table in the middle of the road, a man in blue who collects debts for the Toll Kings. He has a thick book in front of him, and he finds your name in it straight away. “${rivets(x.owe)},” he says, “for roads you’ve used and not paid for. I’ll write you a receipt.”${x.foes > 1 ? ` ${x.foes > 2 ? 'His people are standing behind him with guns' : 'One of his people is standing behind him with a gun'}.` : ''}`,
    opts: [{ label: 'Pay, and take the receipt.', pay: 'owe', then: 'He writes it out slowly and blows on the ink. “Show that at any toll chain,” he says, “and they’ll let you through.”', fx: { pass: 1 } }, { label: 'Refuse, and shut his book.', fight: 1 }, { label: 'I haven’t got that much.', free: 1, if: (x) => x.s.scrap < x.owe, then: 'He writes that down as well, and lets you pass.' }, round('Turn round and take another road.', 'He is still writing when you lose sight of him.')],
    won: 'You tear the page with your name on it out of the book. There are a lot of roads on it.' },
  twitch: { title: 'TWITCH IS ASLEEP', text: () => 'Twitch from the Redline is standing next to his bike with his eyes shut. You have raced against him, and you have never seen him stand still, but now he is asleep on his feet. Some people are going through his pockets, and they offer you a share.',
    opts: [{ label: 'Take your hands off him.', fight: 1 }, { label: 'I’ll take a share.', free: 1, then: 'You get a third of it. He is still asleep when you ride away.', find: [['scrap', 10], ['good:valves', 1]] }, { label: 'Ride on.', free: 1, then: 'You leave them to it, and Twitch goes on sleeping.' }],
    won: '“How long was I asleep?” Twitch asks. You tell him that it cannot have been more than a minute. He gives you his gun, and says that he has another one somewhere.', find: [['gun:smg', 1]] },
  tree: { title: 'THE LAST BIG TREE', text: (x) => `The Clearcut are standing with a saw round the last big tree on this road. A child from ${x.town} has climbed up into it and refuses to come down.`,
    opts: [{ label: 'Put the saw down.', fight: 1 }, { label: 'I’ll buy the tree.', pay: 45, then: (x) => `They have never sold a standing tree before. They take the rivets and the saw, and go. The child runs ahead of you, and by the time you get to ${x.town} everybody there knows what you did.`, fx: { trust: 1, xp: 15 } }, { label: 'Ride on.', free: 1, then: 'For a while you can still hear the saw behind you.' }],
    won: (x) => `The child climbs down and runs home. By the time you get to ${x.town}, everybody there knows what you did.`, fx: { trust: 1, xp: 15 } },
  carrier: { title: 'THE SCORPION WITH THE BAG', text: (x) => `A scorpion as big as a bike is standing on the road. A saddlebag is stuck to its back, with the straps caught between the plates of its shell. It has been there for so long that the shell has started to grow round it.${x.foes > 1 ? ` ${x.foes > 2 ? 'Some smaller ones are' : 'A smaller one is'} with it.` : ''}`,
    opts: [{ label: 'Fight it for the bag.', fight: 1 }, round('Go a long way round it.', 'It turns to face you the whole time, but it does not follow you.', 3)],
    won: 'You have to cut the straps to get the bag off. Everything inside is dry.', find: [['gun:rail', 1], ['good:filler', 1], ['good:chips', 2]] },
};
