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
  gorge: { title: 'DEFEND THE MINERS’ ORE', cloth: 'red', arms: 'close', how: 'busy', ground: 'strewn', story: 'pace',
    ask: (h) => `${h ? 'The Redline come up here at every change of shift, and take half of what we’ve dug.' : 'Some of the Redline are still about. They come up here at the change of shift and want half of what we’ve dug, as they did before.'} I’ve got twenty people who can swing a hammer, and not one who can shoot. If you’re here when they come today and drive them off, you’re one of us.`,
    text: () => 'The night shift has put its ore down next to the road, and some people in red are filling their bags with it. The miners are standing further back with their hammers, and nobody says anything.', fight: 'Put that ore back.', no: 'Not today.', then: 'You go back up to the camp. They are still filling their bags.',
    won: 'The miners come and take their ore back. One of them picks up a red jacket from the ground, looks at it and puts it on.', thanks: 'They left without a single stone, which has never happened before. You’re one of us now. Tappet, give this one the miners’ price!', lost: 'They took half of it again, but at least you were there. They’ll be back. Ride somewhere first, and then come and find me.', left: 'I saw you leave, and I don’t blame you. They’ll be back, if you want to try again.' },
  pinehollow: { title: 'DEFEND THE BIG TREE', cloth: 'cut', arms: 'irons', how: 'line', ground: 'thick', own: ['log', 'stump'], story: 'tree',
    ask: (h) => `${h ? 'The Clearcut want to cut down our big tree as well.' : 'The Clearcut are supposed to be finished, but some of them still want our big tree.'} They’ve been here twice this week to measure it, and today they’re coming back with the saw. My people are loggers, and they won’t shoot at other loggers. Would you be there and stop them?`,
    text: () => 'People from the Clearcut have brought a saw that takes two to carry. One of them is drawing a line round the trunk with chalk. When they see you they stop, and one of them sits down on the saw.', fight: 'Leave this tree alone.', no: 'Not today.', then: 'You ride back and leave them to it. They have not started to cut yet.',
    won: 'You take the saw apart and throw the pieces in the ditch. The next rain will wash the chalk line off the trunk.', thanks: 'It’s still standing. I went out and counted the branches, and none of them is missing. You’re welcome here any time, and I’ll tell Burr that you’re a friend.', lost: 'They cut a whole side off it, but it’ll live. They’ll come back for the rest. Ride somewhere and get well first, and then you can try again.', left: 'You came back before it was over, and that’s all right. The tree’s still there, and so are they.' },
  highcliff: { title: 'DEFEND THE CABLE', cloth: 'toll', arms: 'spray', how: 'cover', ground: 'strewn', story: 'chain',
    ask: (h) => `${h ? 'The Toll Kings want rent for the dish.' : 'Some of the old Toll Kings still come up here, and they want rent for the dish.'} I told them that it only listens, and they said that listening costs money as well. They’re coming to take the cable today, and without it I can’t hear anything. Would you stand in front of it?`,
    text: () => 'They have parked where the cable comes down off the cliff. One of them has a pair of cutters and is looking for the best place to cut. “It’s nothing personal,” another one says. “It’s in the book.”', fight: 'Leave the cable alone.', no: 'Not today.', then: 'You go back up. They are still arguing about where to cut the cable.',
    won: 'The cable is whole. If you put your hand on it, you can feel it hum.', thanks: 'I heard all of it through the dish, every shot, and then somebody walking back up. I’m glad it was you. People here trust you now, and Crank will give you a good price.', lost: 'They cut it. I’ve joined it together again, because I’m used to that, but they’ll be back for the rest. Ride somewhere first, and then try again.', left: 'They’ve gone for today, but they’ll be back. I hope that you will too.' },
  gullport: { title: 'NO TOLL FOR THE PIER', cloth: 'toll', arms: 'pistols', how: 'line', ground: 'bar', story: 'chain',
    ask: (h) => `${h ? 'The Toll Kings come down here on this day every week, and want the toll for the pier.' : 'The Toll Kings are gone, but somebody in one of their old coats still comes down every week for the toll.'} I’ve written it all down, eleven years of it. We’ve talked about it, and today nobody’s going to pay. Would you stand there with us when we tell them?`,
    text: () => 'The collectors have brought a chest for the money, and it is empty. The whole port has come out to watch. Behind you somebody shouts that there is nothing for them today, and that there will be nothing next week either.', fight: 'Nobody pays today.', no: 'Not today.', then: 'You go back through the crowd. Somebody has started to count out the money.',
    won: 'Somebody turns the empty chest over and sits down on it. More people come out on the pier than you thought lived here.', thanks: 'I’ve written “Paid: nothing” in the book, for the first time. You’re a friend of the port now, and I’ll tell Bilge to charge you less.', lost: 'We paid in the end, and I’ve written that down too. They’ll be back. Ride somewhere first, if you want to try again.', left: 'You came back up the pier on your own feet, and I’m glad of that. They’ll be here again.' },
  noon: { title: 'SHADE FOR THE CHILDREN', cloth: 'red', arms: 'spray', how: 'near', ground: 'open', story: 'pace',
    ask: (h) => `There’s shade here for ten people. ${h ? 'The Redline' : 'Some of the old Redline'} have sat down in it, and they want money for every hour, so the children are out in the sun. I asked them to get up, and they laughed. Would you make them go?`,
    text: () => 'They are lying in the shade of the wall with their boots off. A list of prices is written on the stone with chalk: an hour, half an hour, water extra. One of them waves you on without opening his eyes.', fight: 'Get up and go.', no: 'Not today.', then: 'You go back. They are still lying in the shade, and the children are still in the sun.',
    won: 'You rub the prices off the wall. Before you have finished, four children are asleep in the shade.', thanks: 'The children are all lying down, and not one of them is crying. Thank you. Glare! This one is a friend.', lost: 'They’ve put the price up. Drink some water and rest. They’ll still be there after your next ride.', left: 'Perhaps it was too hot for a fight. They’ll still be there, if you want to try again.' },
  kampong: { title: 'BRING BACK THE NETS', cloth: 'moss', arms: 'close', how: 'split', ground: 'strewn', own: ['cart'], story: 'cart',
    ask: () => 'Thieves used to come at night and empty our nets. Now they come in the daytime, and they take the nets as well. My grandchildren wanted to go after them, child, and I said no. Would you go instead? Bring the nets back, and you can eat here whenever you like.',
    text: () => 'The thieves have a cart full of wet nets, with the fish still in them, and they are in no hurry. One of them is sitting on the edge of the cart, eating a mango that is stolen as well.', fight: 'Give those nets back.', no: 'Not today.', then: 'You go back. The cart has not moved, and there is still room on it for more nets.',
    won: 'You push the cart back to the houses. It is heavier than it looks, and some of the fish are still alive.', thanks: 'All the nets, and dinner in them! Sit down, child. There’s a bowl for you whenever you come. Lek, be nice to this one!', lost: 'Let me look at you. We can make new nets. Eat something and ride a little, and then you can try again.', left: 'You came back, and that’s what matters. The nets can wait a day.' },
  marrow: { title: 'STOP THE SAWS', cloth: 'coal', arms: 'long', how: 'far', ground: 'strewn', story: 'strip',
    ask: () => 'Some people have come up the road with saws. They want to cut out the ribs and sell them, because there’s a good price for them further on. It can feel that, and when it flinches, houses fall down. Please send them away, and you’ll have a home here.',
    text: () => 'They have marked the ribs with red paint, and they have already cut into one of them as deep as a hand. It is wet inside, and the ground is trembling a little. “It’s only bone,” one of them says.', fight: 'Stop cutting.', no: 'Not today.', then: 'You go back. Through your boots you can feel it when they start to cut again.',
    won: 'You hold the cut closed with your hands until somebody comes with wax. After a while the trembling stops.', thanks: 'Can you feel that? It’s breathing slowly again. It knows that somebody helped it. You’re family here now.', lost: 'They cut one more rib, and two houses came down. Nobody was in them. Please try again when you can.', left: 'It’s still in pain. I can feel it through the floor. Please try again when you can.' },
};
export const pageOf = (town) => { const T = STAND[town]; return T && { title: T.title, story: T.story, text: T.text, won: T.won, fx: { trust: 1 }, opts: [{ label: T.fight, fight: 1 }, { label: T.no, free: 1, then: T.then }] }; }; // as in roadTalk.js

// ---- in front of whoever speaks for the town. Whoever asks about a pit is not the one who runs it
const PIT = { // the three that have one: it counts there as well, and it is not far
  ember: 'Moth runs fights in a pit behind the old bus, and the whole town goes to watch, me too. If you win two of them, people here will trust you, and nobody will ask you who you are.',
  neon: 'Zero runs fights in a pit under the old car park, and the whole block goes to watch. People here believe what they’ve seen themselves. If you win two of them, everybody will know your name, and they’ll trust you.',
  lowwater: 'Ballast runs fights in a pit between the containers every night, and everybody’s there. I don’t like it, but I go. If you win two of them, you’re one of us, and people will trust you.',
};
// how this town comes to trust you, when it is not by hunting: null, or { by: 'stand' | 'pit', text, ready, label, won }
export function wayIn(s, town) {
  if (trusts(s, town)) return null; const T = STAND[town];
  if (T) { const ready = roadOf(s).stood[town] !== s.legsRidden; return { by: 'stand', ready, title: T.title, text: ready ? T.ask(!!bannerIn(s, town)) : 'They’ve gone for today. Ride somewhere and come back, and they’ll be here again. Or would you rather do something else for us?' }; }
  const p = PIT[town] && pitOf(s, town); return p ? { by: 'pit', ready: true, host: hostOf(town), won: Math.min(p.rung, WINS), title: 'WIN TWICE IN THE PIT', text: p.rung ? `${PIT[town].split('. ')[0]}. You’ve won ${p.rung === 1 ? 'one' : p.rung} already. ${p.rung < WINS ? 'Win one more, and everybody here will trust you.' : 'Win one more, so that everybody sees it.'}` : PIT[town] } : null;
}
export function goStand(s, town, keep = saveRpg) { // and there they are: App.jsx sees that somebody is waiting (road.js) and shows them
  if (wayIn(s, town)?.by !== 'stand' || !wayIn(s, town).ready) return s; let h = 11; for (const c of town) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const n = { ...s, road: { ...roadOf(s), on: { id: 'stand', seed: 1 + ((h + (s.legsRidden || 0) * 709) % 999983), from: town, to: town, track: null } } }; keep(n); return n;
}
export const standAfter = (town, how) => STAND[town][{ won: 'thanks', lost: 'lost' }[how] || 'left'];
export { STANDS, howTrust };
