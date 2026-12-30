// ---------------------------------------------------------------------------
// Whoever patches people up: one in every town, and each of them came to it in
// a different way. townTalk.js mixes them in as the fifth person of their town
// (`healer`), so they have a shelf to trade from like the others. What it costs
// and what it does: healers.js.
//   hi / again   first meeting, and every one after
//   ours         added to it where your flag is up: they take nothing from you
//   fine         added instead when there is nothing to heal
//   done         when they are through
//   teach        when you ask what they can teach you (skills.js)
//   ask          [question, answer], offered once a visit
//   stand        where they work: [x, z, which way they face], and what they have
//                around them (healSpot.js)
// They speak like everybody else: plainly, the useful thing first.
// ---------------------------------------------------------------------------
export const HEALERS = {
  ember: { id: 'splint', name: 'SPLINT', role: 'bonesetter', stand: [1.5, 1, 0.5], look: { build: [1.02, 1.08], coat: true, suit: 0x4a3c30, trim: 0x9a8a6a, cloth: 0x8a7c62, head: 'bare', mask: 'beard', skin: 0xa0785a, apron: true },
    hi: 'I’m Splint. I set bones. I learned it on horses, and people are easier, because they can tell me where it hurts.', again: 'Let me have a look at you.', ours: 'Put your scrap away. With your flag up out there, I don’t charge you.', fine: 'There’s nothing wrong with you today. Good.', done: 'There, that’ll hold. Move the arm now and then so it doesn’t go stiff.',
    teach: 'You keep falling on the same shoulder. I can show you how to fall, how to keep your hands quick and how to keep your head clear.',
    ask: [['Do you see many riders?', 'Most of my work is riders, and it’s nearly always the collarbone. If you’re coming off, let go of the bars.']] },
  brine: { id: 'matron', name: 'THE MATRON', role: 'nurse off the Salt Mercy', stand: [-1.5, 4, 0.79], look: { build: [0.96, 1.08], coat: true, suit: 0x5c666a, trim: 0xc8bfa8, cloth: 0xc2b9a2, head: 'hood', mask: 'none', skin: 0xb08a6c, grey: true, apron: true },
    hi: 'I’m the Matron. I was the nurse on the Salt Mercy, and when she ran aground I just carried on.', again: 'Sit down on that box and show me.', ours: 'There’s no bill for you here, not under your flag.', fine: 'You’re in good shape. Drink some water before you go.', done: 'All clean. Salt water stings, but nothing grows in it.',
    teach: 'I taught forty sailors on the Salt Mercy. Stand up straight, watch me, and then do it yourself.',
    ask: [['Is there any of the ship’s medicine left?', 'Not much. The bandages ran out thirty years ago. I boil old sails now, and the cream comes down from Pine Hollow.']] },
  pinehollow: { id: 'fern', name: 'FERN', role: 'grows a cream on logs', stand: [-2.5, 6.5, 0.79], look: { build: [0.95, 0.94], coat: true, suit: 0x3e4a34, trim: 0xb8ab8c, cloth: 0x7a7458, head: 'hood', mask: 'none', skin: 0xb48c6e, pack: true },
    hi: 'I’m Fern. I grow a white fungus on these logs. You rub it on a wound, and it grows the wound shut.', again: 'Hello again. Did something bite you, or did you fall off?', ours: 'You don’t pay here any more. You put the flag up, so you’re one of us.', fine: 'You don’t need me today. Take some cream for the road.', done: 'It’ll itch tonight. That means it’s working, so leave it alone.',
    teach: 'I can’t grow you a new body, but I can show you how to use the one you’ve got.',
    ask: [['Does it keep growing in there?', 'Only in the wound. It eats what’s dead, and then it runs out of food and stops. I’ve used it on the loggers for twenty years.']] },
  lastlight: { id: 'wick', name: 'DOCTOR WICK', role: 'doctor, by lamplight', stand: [-2.5, 7, 0.79], look: { build: [1.05, 0.94], coat: true, suit: 0x2c3440, trim: 0xb89a5c, cloth: 0x5a5648, head: 'bare', mask: 'none', skin: 0xc09c80, grey: true },
    hi: 'I’m Doctor Wick. I do most of my stitching at night, because our lamp is the best light on the whole coast.', again: 'Come into the light so I can see.', ours: 'It’s free for you. The town agreed on that when your flag went up.', fine: 'I can’t find anything wrong with you. That’s rare out here.', done: 'Small stitches, so it won’t show much. Keep it dry until tomorrow.',
    teach: 'I’ve read about all three, and then I tried them on myself. We can start now, if you’ve got an hour.',
    ask: [['Are you a real doctor?', 'My grandmother was. She left me a wall of books, and I’ve read them all twice. The rest I learned on fishermen.']] },
  oracle: { id: 'pulse', name: 'BROTHER PULSE', role: 'listens to hearts', stand: [3.5, 1, 0.79], look: { build: [1.0, 0.9], coat: true, suit: 0x5a4434, trim: 0x8c6a40, cloth: 0x7c5a3a, head: 'hood', mask: 'none', skin: 0x8a6248, poncho: true },
    hi: 'I’m Brother Pulse. The others listen to the machine. I listen to people’s hearts, and I patch up whoever makes it up the mountain.', again: 'Breathe in. And out. Good. Where does it hurt?', ours: 'We don’t take scrap from you now. Your flag is over the door.', fine: 'Your heart sounds good. There’s nothing for me to do.', done: 'Rest for a minute before you ride down. The air is thin up here.',
    teach: 'Breathe slowly. Most of it starts there, the quick hands too.',
    ask: [['What do you use?', 'Clean water, boiled thread, and ice from the cooling plant. The ice takes the swelling down faster than anything I know.']] },
  highcliff: { id: 'anna', name: 'GOAT ANNA', role: 'vet, mostly goats', stand: [-3, 8, 0.79], look: { build: [0.97, 1.06], coat: true, suit: 0x4c4a42, trim: 0x8a4a34, cloth: 0xa89c84, hat: 0x5c4a34, head: 'brim', mask: 'scarf', skin: 0xb48a6a, apron: true },
    hi: 'I’m Anna. I’m a vet, and it’s mostly goats. They fall off the same roads as you do, so I know what to look for.', again: 'Hold still. The goats can do it, so you can too.', ours: 'I don’t charge you. It’s been quiet up here since your flag went up, and that saves me a lot of work.', fine: 'You’re healthier than my goats.', done: 'You’ll be fine. Don’t lift anything heavy with that arm.',
    teach: 'A goat falls ten times a day and gets up again. I can teach you that, and a few other things.',
    ask: [['Do you mind treating people?', 'Not at all. There was nobody else, so I read up on the parts that are different.']] },
  gullport: { id: 'stitch', name: 'STITCH', role: 'sews sails and people', stand: [2, -1.5, 0.79], look: { build: [1.0, 0.98], coat: true, suit: 0x33424a, trim: 0xb8a884, cloth: 0xa49a80, hat: 0x2c3236, head: 'cap', mask: 'none', skin: 0x8c6448, apron: true },
    hi: 'I’m Stitch. I sew sails. People kept coming in with cuts as well, so now I do both. I use a different needle.', again: 'What have you torn this time?', ours: 'No scrap. Everybody on the pier knows whose flag that is.', fine: 'I can’t find a single hole in you.', done: 'That’s a sailmaker’s seam. It won’t open, even if it gets wet.',
    teach: 'My hands never stop, and they’re never in a hurry. I can show you how that’s done.',
    ask: [['Where do you get the thread?', 'Out of old parachutes. They wash up on the beach after a storm, and the thread is stronger than anything we can make.']] },
  verde: { id: 'perch', name: 'PERCH', role: 'looks after the parrots', stand: [6, 2, 0.2], look: { build: [0.94, 0.92], coat: true, suit: 0x54583a, trim: 0xa8542c, cloth: 0x6c7444, hat: 0x8a7448, head: 'brim', mask: 'none', skin: 0x7c5438, pack: true },
    hi: 'I’m Perch. I look after the parrots. A wing is a lot harder to set than an arm, so don’t worry.', again: 'Hello. Come and sit down, and mind the birds.', ours: 'You don’t pay here. There are only twelve of us, and all twelve voted for it.', fine: 'You look well. There’s nothing to mend.', done: 'Try to keep that dry. Here in the jungle, everything gets into a wound.',
    teach: 'Watch how a parrot lands. It looks at the branch and at nothing else. We’ll start with that.',
    ask: [['Isn’t Doc Mango the medic here?', 'He does fevers and stomachs. He can’t stand blood, so whatever is broken or bleeding comes to me.']] },
  neon: { id: 'late', name: 'DOCTOR LATE', role: 'open all night', stand: [-2.5, 7, 0.79], look: { build: [1.04, 0.96], coat: true, suit: 0x23282e, trim: 0x4f8a86, cloth: 0x5c6468, head: 'weld', mask: 'none', skin: 0xb89880 },
    hi: 'I’m Doctor Late. I’m open all night, because that’s when people get hurt here. You don’t have to tell me how it happened.', again: 'Back again? Take a seat, you’re next.', ours: 'There’s no charge for you now. People here feel safer with your flag up, and so do I.', fine: 'There’s nothing for me to do. Save your scrap.', done: 'All closed up. I used the good glue.',
    teach: 'Most people who come in here at night made the same three mistakes. I can teach you not to make them.',
    ask: [['What’s in the glue?', 'It comes from Monomer, in the south. It’s a plastic that learned to close by itself. I don’t know how it works, but it’s never let me down.']] },
  gorge: { id: 'canary', name: 'CANARY', role: 'shift medic', stand: [-2.5, 6.5, 0.79], look: { build: [0.92, 0.98], coat: true, suit: 0x5a3a2a, trim: 0xb89034, cloth: 0x7c6234, head: 'weld', mask: 'scarf', skin: 0xa87c5a, pack: true },
    hi: 'I’m Canary, the shift medic. I go down first and check the air. The rest of the day I do crushed fingers, and riders.', again: 'Sit down over there and let me see.', ours: 'Your flag’s up, so you’re on the crew. The crew doesn’t pay.', fine: 'You’re fine. Go on, get back out there.', done: 'That’ll do. Wash the dust out tonight, all of it.',
    teach: 'Down there you learn to stay calm, or you don’t come up again. I’ll show you how I do it.',
    ask: [['Is it dangerous down there?', 'We used to have an accident every week. I check the props every morning now, and it’s more like one a month.']] },
  kampong: { id: 'leech', name: 'UNCLE LEECH', role: 'keeps leeches', stand: [4.5, 0, 0.5], look: { build: [0.93, 1.02], coat: true, suit: 0x4c5038, trim: 0x8a5a30, cloth: 0x6a6040, hat: 0xa8925c, head: 'brim', mask: 'beard', skin: 0x7c5438, grey: true, apron: true },
    hi: 'I’m Uncle Leech. I keep leeches in these jars. They take the swelling down, and I do the rest with boiled silk.', again: 'Come, sit down. You won’t feel a thing.', ours: 'You don’t pay me anything now. It’s your flag over the water.', fine: 'You don’t need me today, and the leeches have eaten.', done: 'That went well. Go slowly on the boards, you’ll be a bit dizzy.',
    teach: 'You ride too tense. I can teach you what I taught the divers.',
    ask: [['Do the leeches really help?', 'With bruises, yes. For broken bones I use bamboo, and for burns I use the cream. You have to know which is which.']] },
  lowwater: { id: 'lid', name: 'LID', role: 'opens the first aid boxes', stand: [-2.5, 8, 0.79], look: { build: [1.0, 0.94], coat: true, suit: 0x46525a, trim: 0xb8b09c, cloth: 0x8c8878, hat: 0x5a4a36, head: 'cap', mask: 'none', skin: 0xa47c5e, pack: true },
    hi: 'I’m Lid. One of those containers was full of first aid boxes, eleven hundred of them. I read the leaflet, so now I’m the medic.', again: 'I’ve read a bit more since last time. Where does it hurt?', ours: 'You don’t pay for these. They were sent here to help people, and it’s your flag up there.', fine: 'I went through the whole list, and you’re fine.', done: 'Done, and it looks just like the picture in the leaflet.',
    teach: 'There’s a second leaflet, with exercises. I’ve done all of them, so I can show you.',
    ask: [['How many boxes are left?', 'Eight hundred and six. I write down every one I open. They should last until I’m old.']] },
  mothercap: { id: 'softhands', name: 'SOFT HANDS', role: 'picks the cream', stand: [-2.5, 7, 0.79], look: { build: [0.98, 0.98], coat: true, suit: 0x6c6450, trim: 0xc0b494, cloth: 0xb0a488, head: 'hood', mask: 'none', skin: 0x8c6448, poncho: true },
    hi: 'They call me Soft Hands. The cream everybody uses comes from here. It grows under the big cap, and I pick it before the sun is up.', again: 'Come in under the cap. It’s cool here, and nobody’s in a hurry.', ours: 'You don’t pay. Under your flag, this is your home too.', fine: 'There’s nothing here for it to do. That’s good.', done: 'Now sit for a moment. It’s already growing.',
    teach: 'You have to be quick with the cream and gentle too, or it spoils. Your hands can learn that.',
    ask: [['Why is it so slow out of the jar?', 'In the jar it’s asleep, so it takes a few rides to grow in. Here it’s fresh, and it works while you wait.']] },
  noon: { id: 'salve', name: 'SALVE', role: 'treats burns', stand: [3.5, 1.5, 0.2], look: { build: [1.03, 0.96], coat: true, suit: 0x7c6c50, trim: 0xb0a07c, cloth: 0xb8a67e, head: 'hood', mask: 'scarf', skin: 0x6e4a32, poncho: true },
    hi: 'I’m Salve. I treat burns. The mirrors catch somebody nearly every week, so I get a lot of practice.', again: 'Show me your hands and your neck first.', ours: 'I won’t take your scrap, not with your flag up there.', fine: 'No burns and no holes. You’ve been careful.', done: 'Keep it covered until the evening.',
    teach: 'You can’t fight the sun, so you learn to take it. I can teach you that, and the rest as well.',
    ask: [['How do people get burned here?', 'It’s the light off the mirrors. You don’t feel it until it’s too late. Cover your neck, and your hands as well.']] },
  gantry: { id: 'surgeon', name: 'FLIGHT SURGEON', role: 'examines the crews', stand: [-2.5, 7, 0.79], look: { build: [1.05, 1.0], coat: true, suit: 0x6a6e6c, trim: 0xb06a30, cloth: 0x9a9a90, hat: 0x3a4048, head: 'cap', mask: 'none', skin: 0xb48e72, grey: true },
    hi: 'I’m the flight surgeon. I examine the crews before they go up. Nobody’s gone up for thirty-one years, so I’ve got time for you.', again: 'Stand up straight, please, and look at the light.', ours: 'Your flag makes you crew, and crew doesn’t pay.', fine: 'Everything’s in order. You’re cleared to go.', done: 'That’s it. You’re fit to ride.',
    teach: 'I still have the training plan for the crews. It’s three exercises, and none of them are easy.',
    ask: [['What do you look for?', 'Eyes, heart and hands. If your hands shake, you shouldn’t ride. Yours are all right.']] },
  tomorrow: { id: 'nurse', name: 'THE NURSE', role: 'was part of the show', stand: [-3.5, 7, 0.79], look: { build: [0.97, 0.9], coat: true, suit: 0x8a9494, trim: 0xb06a62, cloth: 0xc4c0b4, head: 'bare', mask: 'none', skin: 0xc09c80, apron: true },
    hi: 'I’m the nurse. I was only here to show people what a clinic would look like. Then somebody came in bleeding, so I learned how to do it.', again: 'Please keep your voice down. What happened to you?', ours: 'It’s free for you now. The sign outside always said it would be.', fine: 'You look very healthy. I mean it.', done: 'There, all better. Sorry, that’s what I had to say in the show.',
    teach: 'We had a lesson for the visitors. I’ve made it a lot harder since then. Shall we?',
    ask: [['Is anything in your clinic real?', 'The bed, the scissors and the tap. The cupboards were painted cardboard. I’ve built real ones since then.']] },
  monomer: { id: 'gasket', name: 'GASKET', role: 'makes the bandages', stand: [3.5, 1.5, 0.5], look: { build: [1.0, 1.1], coat: true, suit: 0x8a8068, trim: 0x6c4a34, cloth: 0xa89a7a, head: 'weld', mask: 'none', skin: 0xa87e60, apron: true },
    hi: 'I’m Gasket. I make the bandages that close by themselves. You lay one on, it gets warm, and it finds the edges of the cut on its own.', again: 'Where’s the hole? Show me.', ours: 'I don’t charge you. It’s your flag on the roof.', fine: 'You don’t leak anywhere. There’s nothing to do.', done: 'It’ll pull a bit while it cools down. That’s normal.',
    teach: 'Material remembers what you do to it often, and so do you. What do you want to practise?',
    ask: [['Do they come off again?', 'No. After a week you can’t tell any more which part is you. It hasn’t done anybody any harm.']] },
  marrow: { id: 'vertebra', name: 'VERTEBRA', role: 'cleans, the wall mends', stand: [3, 1, 0.2], look: { build: [1.03, 0.94], coat: true, suit: 0x6a4a40, trim: 0xb8a68c, cloth: 0x9c8468, head: 'hood', mask: 'none', skin: 0x7c5844, apron: true },
    hi: 'I’m Vertebra. I clean the wound, and then you lean against the wall. The wall does the rest. It was grown to do that.', again: 'Lean back. You know how it goes.', ours: 'We don’t want scrap from you, not with your flag here.', fine: 'It can’t find anything to mend. You’re well.', done: 'Good, you’ve got some colour back.',
    teach: 'The wall gets stronger where it’s been hurt. So can you, if you go about it the right way.',
    ask: [['Doesn’t that hurt the wall?', 'No. It used to mend machines, and then for a long time it had nothing to do. It’s in better shape now that it has work.']] },
  bitomer: { id: 'wellness', name: 'WELLNESS', role: 'looks after the staff', stand: [4.5, 1.5, 0.2], look: { build: [1.0, 0.92], suit: 0xb0aa98, trim: 0xc87a50, cloth: 0xc8c2b0, head: 'bare', mask: 'none', skin: 0xdfe2e0, apron: true },
    hi: 'Hello. I am Wellness. I look after the staff. There is no staff any more, so today I can look after you.', again: 'Hello again. Tell me where it hurts, and I will be careful.', ours: 'Your flag is on the building, so you are staff. Treatment is free for staff.', fine: 'You are well. I am glad.', done: 'All finished. Please rest before you ride.',
    teach: 'I have a training programme for the staff. Nobody has ever finished it. Would you like to begin?',
    ask: [['What do you use?', 'A polymer that grows into you. It was made here. It has been tested for sixty years, mostly on me.']] },
};
for (const h of Object.values(HEALERS)) h.heals = 1;
