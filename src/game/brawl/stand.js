import { bannerIn } from '../powers.js';
import { STANDS, WINS, howTrust, trusts } from '../quarry.js';
import { saveRpg } from '../rpg.js';
import { hostOf } from './pitTalk.js';
import { pitOf } from './purse.js';
import { roadOf } from './road.js';

// ---------------------------------------------------------------------------
// STANDING UP FOR SOMEBODY. In some towns the way to be trusted is not only the
// hunt: somebody comes there and takes things, and whoever speaks for the town
// asks if you would be there next time (STANDS in quarry.js says where). It is
// a fight in the open like the ones on the road, with your riders beside you,
// and it goes through the same screen: road.on is { id: 'stand', to: town }.
// Win it and the town trusts you. Lose, or walk away, and it costs you life and
// nothing else; the same people are back once you have ridden somewhere.
//
//   ask(h)    what they say when you ask how to be trusted. h: one of the three still holds the town
//   text(x)   what you see when you get there      story  what stands behind them (open.js)
//   cloth, arms, how, ground, own   what they wear and carry, how they stand and on what (plan.js has the words). How strong they are is up to you
//   fight, no, then   the two things you can do    won    the page afterwards
//   thanks, lost, left                             back in front of whoever asked
// ---------------------------------------------------------------------------
export const STAND = {
  gorge: { title: 'THE CHANGE OF SHIFT', cloth: 'red', arms: 'close', how: 'busy', ground: 'strewn', story: 'pace',
    ask: (h) => `${h ? 'The Redline come up here at every change of shift, and take half of what we’ve dug.' : 'There are still some of the Redline about. They come up at the change of shift and want half of what we’ve dug, like before.'} I’ve got forty people who can swing a hammer, and not one who can shoot. Be there when they come today, and you’re one of us.`,
    text: () => 'The night shift has put its ore down next to the road. Some people in red are already filling their bags with it. The miners are standing further back with their hammers, and nobody says anything.', fight: 'Put it back.', no: 'Not today.', then: 'You go back up. They’re still filling their bags.',
    won: 'The miners come and take their ore back. One of them picks up a red jacket, looks at it, and puts it on.', thanks: 'They left without a single stone. That’s never happened before. You’re one of us now. Tappet, give this one the miners’ price!', lost: 'They took half again. At least you were there. They’ll be back, so come and find me when you’ve been somewhere.', left: 'I saw you leave. I don’t blame you. They’ll be back, if you want to try it again.' },
  pinehollow: { title: 'THE BIG TREE', cloth: 'cut', arms: 'irons', how: 'line', ground: 'thick', own: ['log', 'stump'], story: 'tree',
    ask: (h) => `${h ? 'The Clearcut want our big tree as well.' : 'The Clearcut are finished, they say. Some of them still want our big tree.'} They’ve been here twice this week to measure it. My people are loggers, and they won’t shoot at other loggers. They’re coming back with the saw today. Would you be there?`,
    text: () => 'They’ve brought a saw that takes two people to carry. One of them is drawing a line round the trunk with chalk. They stop when they see you, and one of them sits down on the saw.', fight: 'This one stays up.', no: 'Not today.', then: 'You leave them to it. They haven’t started cutting yet.',
    won: 'You take the saw apart and throw the pieces in the ditch. The chalk line will wash off.', thanks: 'It’s still standing. I went out and counted the branches. You’re welcome here any time, and I’ll tell Burr you’re a friend.', lost: 'They took a whole side off it. It’ll live. When you’ve been somewhere and you’re back on your feet, they’ll be here again.', left: 'You came back without them seeing the end of it. It’s all right. The tree’s still there, and so are they.' },
  highcliff: { title: 'THE CABLE', cloth: 'toll', arms: 'spray', how: 'cover', ground: 'strewn', story: 'chain',
    ask: (h) => `${h ? 'The Toll Kings want rent for the dish.' : 'Some of the old Toll Kings still come up here. They want rent for the dish.'} I told them that it only listens. They said that costs as well, and they’re coming for the cable today. If they take that, I can’t hear anything. Would you stand in front of it?`,
    text: () => 'They’ve parked where the cable comes down off the cliff. One of them has a pair of cutters and is looking for the best place. “It’s nothing personal,” they say. “It’s in the book.”', fight: 'Leave the cable alone.', no: 'Not today.', then: 'You go back up. They’re still arguing about where to cut.',
    won: 'The cable’s still there. If you put your hand on it, you can feel it hum.', thanks: 'I heard all of it, through the dish. Every shot, and then somebody walking back up. I’m glad it was you. I’ll vouch for you here, and Crank will give you a good price.', lost: 'They cut it. I’ve spliced it together again, I’m used to that. They’ll be back for the rest. Try again when you’ve been somewhere.', left: 'They’ve gone for today. They’ll be back, and so will you, I hope.' },
  gullport: { title: 'THIS WEEK’S TOLL', cloth: 'toll', arms: 'pistols', how: 'line', ground: 'bar', story: 'chain',
    ask: (h) => `${h ? 'They come down on this day every week and want the toll for the pier.' : 'The Toll Kings are gone, but somebody still comes down every week for the toll. They’ve kept the coats.'} It’s all written down here, nineteen years of it. We’ve talked about it, and nobody’s going to pay today. Somebody has to be standing there when we tell them. Would that be you?`,
    text: () => 'The collectors have brought a chest for the money, and it’s empty. The whole port has come to watch. Someone behind you shouts that there’s nothing today, and next week there won’t be anything either.', fight: 'You heard them.', no: 'Not today.', then: 'You go back through the crowd. Somebody has started counting out money.',
    won: 'Somebody turns the chest over and sits down on it. More people come out on the pier than you thought lived here.', thanks: 'I’ve written it down. “Paid: nothing.” It looks good on the page. You’re a friend of the port now, and I’ll tell Bilge to charge you less.', lost: 'We paid in the end. I’ve written that down too. There’s another week after this one, if you want to try again.', left: 'You came back up the pier on your own feet, that’s something. They’ll be here again.' },
  noon: { title: 'TEN PLACES IN THE SHADE', cloth: 'red', arms: 'spray', how: 'near', ground: 'open', story: 'pace',
    ask: (h) => `There’s shade here for ten people. ${h ? 'The Redline' : 'Some of the old Redline'} have sat down in it, and they take money for every hour. The children are out in the sun. I’ve asked them to get up, and they laughed. Would you ask them?`,
    text: () => 'They’re lying in the shade of the wall with their boots off. A list of prices is written on the stone with chalk: an hour, half an hour, water extra. One of them waves you on without opening his eyes.', fight: 'Get up.', no: 'Not today.', then: 'You go back. The sun hasn’t moved, and neither have they.',
    won: 'You rub out the prices. By the time you’re done, there are already four children asleep.', thanks: 'They’re all lying down. Listen, not one of them is crying. Thank you. Glare! This one is a friend.', lost: 'They’ve put the price up. Drink some water, and rest. They’ll still be there when you’ve been somewhere.', left: 'It was too hot for it, perhaps. They’re not going anywhere.' },
  kampong: { title: 'THE NETS', cloth: 'moss', arms: 'close', how: 'split', ground: 'strewn', own: ['cart'], story: 'cart',
    ask: () => 'Somebody used to come at night and empty our nets. Now they come in the daytime, and they take the nets as well. My grandchildren wanted to go out to them, child, and I said no. Would you go instead? Then you can eat here whenever you like.',
    text: () => 'They’ve got a cart full of wet nets, and the fish is still in them. They’re not in a hurry. One of them is sitting on the edge of the cart, eating a mango that isn’t theirs either.', fight: 'Those nets are somebody’s.', no: 'Not today.', then: 'You go back. The cart hasn’t moved. There’s still room on it.',
    won: 'You push the cart back between you. It’s heavier than it looks, and some of the fish is still alive.', thanks: 'All the nets, and dinner in them! Sit down, child. There’s a bowl for you whenever you come. Lek, be nice to this one!', lost: 'Let me look at you. Nets can be made again. Eat something, ride a little, and then we’ll see.', left: 'You came back, that’s what matters. The nets can wait a day.' },
  marrow: { title: 'THE SAWS', cloth: 'coal', arms: 'long', how: 'far', ground: 'strewn', story: 'strip',
    ask: () => 'Some people have come up the road with saws. They want the ribs. They say there’s a good price for it further on. It can feel that. When it flinches, houses fall down. Please send them away, and you’ll have a home here.',
    text: () => 'They’ve marked the places with red paint, and they’ve already cut into one rib as deep as a hand. It’s wet inside. The ground is trembling a little. “It’s only bone,” one of them says.', fight: 'It isn’t.', no: 'Not today.', then: 'You go back. You can feel through your boots when they start again.',
    won: 'You stop up the cut with your hands until somebody comes with wax. After a while the trembling stops.', thanks: 'Feel that? It’s breathing slowly again. It knows somebody was there. You’re family here now.', lost: 'They cut one more, and two houses came down. Nobody was in them. Please try again when you can.', left: 'It’s still in pain. I can feel it through the floor. Please try again when you can.' },
};
export const pageOf = (town) => { const T = STAND[town]; return T && { title: T.title, story: T.story, text: T.text, won: T.won, fx: { trust: 1 }, opts: [{ label: T.fight, fight: 1 }, { label: T.no, free: 1, then: T.then }] }; }; // as in roadTalk.js

// ---- in front of whoever speaks for the town. Whoever asks about a pit is not the one who runs it
const PIT = { // the three that have one: it counts there as well, and it is not far
  ember: 'You could do something else for us. Moth has a pit behind the old bus, for fights. The whole town goes to watch, and I do too. Win twice in there, and nobody here will ask me who you are.',
  neon: 'People here believe what they’ve seen themselves. Zero puts on fights under the old car park, and the whole block goes. Win two of them, and everybody will know your name.',
  lowwater: 'Ballast puts on fights between the containers every night, and everyone’s there. I don’t like it, but I go. If you win two of them, you’re one of us. That’s just how it is here.',
};
// how this town comes to trust you, when it is not by hunting: null, or { by: 'stand' | 'pit', text, ready, label, won }
export function wayIn(s, town) {
  if (trusts(s, town)) return null; const T = STAND[town];
  if (T) { const ready = roadOf(s).stood[town] !== s.legsRidden; return { by: 'stand', ready, title: T.title, text: ready ? T.ask(!!bannerIn(s, town)) : 'They’ve gone for today. Ride somewhere and come back, and they’ll be here again. Or is there something else you’d rather do?' }; }
  const p = PIT[town] && pitOf(s, town); return p ? { by: 'pit', ready: true, host: hostOf(town), won: Math.min(p.rung, WINS), title: 'WIN TWICE IN THE PIT', text: p.rung ? `${PIT[town].split('. ')[0]}. You’ve won ${p.rung === 1 ? 'one' : p.rung} already. ${p.rung < WINS ? 'One more, and everybody here is your friend.' : 'Win one more, so that they see it again.'}` : PIT[town] } : null;
}
export function goStand(s, town, keep = saveRpg) { // and there they are: App.jsx sees that somebody is waiting (road.js) and shows them
  if (wayIn(s, town)?.by !== 'stand' || !wayIn(s, town).ready) return s; let h = 11; for (const c of town) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const n = { ...s, road: { ...roadOf(s), on: { id: 'stand', seed: 1 + ((h + (s.legsRidden || 0) * 709) % 999983), from: town, to: town, track: null } } }; keep(n); return n;
}
export const standAfter = (town, how) => STAND[town][{ won: 'thanks', lost: 'lost' }[how] || 'left'];
export { STANDS, howTrust };
