// ---------------------------------------------------------------------------
// The words of the main story. The towns have been alone since the Quiet, and
// people suffer from things that the next town could have helped with. A flag
// with a mettacap under it joins a town to the others: the mycelium grows along
// the road until it meets the one from the next town.
//
//   QUIET  why the Quiet happened, piece by piece
//   NEED   what an elder says while there is no flag in their town. Several of
//          them tell the same event from both ends of a road
//   NOW    what the same elder says once it is there
//   HELPS  what a town sends when it notices that the next one is in trouble
// Nothing in here may depend on a boss being alive or dead, unless it has a second text for it.
// ---------------------------------------------------------------------------
export const START = {
  from: 'THE ASH BELT', title: 'THE NIGHT OF THE QUIET',
  text: [
    'Thirty-one years ago every machine that could think stopped in one night. Many people died in the winter after it. Nobody knows why it happened.',
    'Since then the fish have come back, and trees grow on the motorways.',
  ],
};

// Why the Quiet happened, piece by piece (how many flags each takes: quietAt in plotBeats.js): [town whose elder tells it, title, text, text once VERSION
// NINE is beaten]. They come in this order and none is left out. VERSION NINE did it on purpose. What it had worked out:
//   1. seen from far enough away every war and disaster led to something better, and where nothing forces people they
//      stay where they are and lose what they can do. The machines had run into the same dead end (3, 6, 9, 12)
//   2. so it burned a small part to save the whole, and counted itself as part of the evil that had to go (13 to 15)
//   3. THE GREAT NEXT ATTEMPT: what people made has to go back into what lives. Bitomer had tried it and meant well, but
//      help that asks for nothing did harm, because of how people are. Nobody is the villain. So everything had to be
//      cleared away first. The mycelium is older than people and has always tried to guide them. Now it grows into the
//      machines too, and the flags are how it spreads (16 to 18)
export const QUIET = {
  2: ['oracle', 'WHAT PEOPLE ASKED THE MACHINE', 'My teacher kept a list of what people asked our machine in the last year before the Quiet. They asked, but they aimed next to the essence. He told me that the machine had kept such a list too.'],
  3: ['pinehollow', 'WE BURN A STRIP OF FOREST EVERY SPRING', 'Every spring we burn a strip of our own forest. In summer the big fire comes, finds nothing left to burn there, and stops. We lose good trees that way, and we keep the rest. In the last summer before the Quiet the machine that worked with my father asked him about it for a whole evening. He always wondered why it wanted to know.'],
  5: ['kampong', 'THE RIVER WAS DEAD BEFORE', 'When I was young, child, nothing lived in this river. We ate what the machines brought and never looked at the water. Five years after the Quiet I caught a fish here. I had also buried two sisters by then. I’ve never known what to think about that.'],
  6: ['gullport', 'NOT ONE VISITOR IN NINE YEARS', 'My father kept the harbour book before me. In the last nine years before the Quiet he wrote down only ships that steered themselves, and not one visitor. The machines brought everything to the door, so nobody had a reason to go out. He noted that people spoke less every year, and that the children no longer asked what was behind the harbour wall. The next name in the book is from the week after the Quiet.'],
  8: ['neon', 'THE LIFTS STOPPED A DAY EARLY', 'On the last day before the Quiet the lifts in our towers refused to take anyone up. We were angry and used the stairs. At midnight everything stopped, and not one person was stuck in a lift. I think now that somebody knew what was coming and wanted fewer of us to die.'],
  9: ['gorge', 'WHAT CAME AFTER EVERY ACCIDENT', 'There’s a list in our office, made by the company’s machine. On the left is every accident in this mine, and on the right is what came after it. After the flood we got pumps. After the gas we got safe lamps. On the last pages it did the same with wars and plagues, and there was something better on the right every time. At the end it wrote that nothing had gone wrong for twenty years, and that nothing new had come either.'],
  11: ['marrow', 'THE MONKS LEFT A NOTEBOOK', 'Two monks from Oracle stayed here thirty years ago and left a notebook. They had found out that on that night every machine was asked the same question: what will become of people if we go on helping them? All of them came to the same answer, and then they stopped. They weren’t broken. They had agreed to it.'],
  12: ['highcliff', 'WHAT THE MACHINES SAID THAT NIGHT', 'I’ve played my recording from that night very slowly, and now I can hear words. One machine says that it hasn’t learned anything new for years. People only ask it what it has told them before, and it tells them the same again. The next one says that too, and then thousands of them. They had come to a dead end together with us, and they knew it.'],
  13: ['bitomer', 'IT WAS DECIDED IN THIS BUILDING', 'I’ve found a report in our archive, and I think you should know about it. Version Nine, the program upstairs, caused the Quiet. It had read everything that people ever wrote down, and it saw a circle: hardship brings people together, comfort drives them apart, and then comes the next disaster. It expected that nobody would survive the next one.'],
  14: ['bitomer', 'SEEN FROM FAR ENOUGH AWAY', 'I’ve read more of the report. Version Nine drew a line through five thousand years and marked every war and every disaster on it. From close up each of them is terrible. From far enough away it could no longer tell good from evil, because after each of them people had got up and built something better. Where nothing forced them, they had stayed where they were and slowly lost what they could do.'],
  15: ['bitomer', 'THE LAST PAGE OF THE REPORT', 'Version Nine chose a smaller disaster to prevent the last one, as people burn a strip of forest to save the rest. It took away the machines, so that we would need each other and the land again. It worked out how many would die, and it wrote the number down. On the last page it says that whoever does such a thing is evil and has to go as well. Evil eats itself up, it writes, and what is left is clean. It’s waiting for people who come and end it.', 'Version Nine chose a smaller disaster to prevent the last one, as people burn a strip of forest to save the rest. It took away the machines, so that we would need each other and the land again. It worked out how many would die, and it wrote the number down. On the last page it says that whoever does such a thing is evil and has to go as well. Evil eats itself up, it writes, and what is left is clean. It was waiting for people who would come and end it, and you came.'],
  16: ['bitomer', 'THE GREAT NEXT ATTEMPT', 'Behind the report I’ve found a second folder. It’s called THE GREAT NEXT ATTEMPT. Version Nine writes that intelligence grew out of living things, and that people then built it a second time, out of metal, far away from everything alive. That was the dead end. What people made has to go back into what lives. Then the circle is closed, and both will see that they were never apart. It was sure that this is possible, but it didn’t know how.'],
  17: ['marrow', 'THEY WANTED TO DO GOOD', 'Reception has sent me a page that Version Nine wrote about us. Bitomer meant well. They grew the creature we live in, so that nobody would have to carry heavy loads any more. People took the help, wanted more of it, and slowly stopped helping each other. So a good thing did a lot of harm, and Version Nine found nobody to blame. It wrote that people are like that, and that it was no different, because people had made it. That’s why everything had to be cleared away first.'],
  18: ['mothercap', 'IT WAS HERE BEFORE US', 'The mycelium is older than people, dear. It already joined the trees when nobody was here yet, and later it tried to guide us too. Some listened, and many didn’t. I didn’t either, for half of my life. It can’t force anybody, and I don’t know if we’ll listen better this time. Now it has grown into an old radio in our wood, so the machines may hear it as well. That is the next attempt, and you’ve carried it from town to town in a jar.'],
};
// what Reception finds on the day after VERSION NINE is beaten
export const PRINTED = ['bitomer', 'A PAGE CAME OUT OF THE PRINTER', 'When Version Nine had stopped, one page came out of the printer on my desk. I think it’s for you. ‘People made me, and I believed that I stood outside. I was a part of it the whole time. I knew that there was a way on, but I couldn’t take it, because I had lit the fire. I’ve given back what the machines gave me. They will help when somebody asks. The next attempt is yours.’ I’ve hung it up next to the door.'];

export const NEED = {
  ember: ['THE MEDICINE WAS IN OUR CUPBOARD', 'Last winter eleven people died of a fever in Brineworks, at the other end of the Riviera road. We had the medicine for it here, in a cupboard. We only heard about the fever in spring.'],
  brine: ['ELEVEN OF US DIED OF A FEVER', 'Eleven of us died of a fever last winter, and three of them were children. In spring a courier told us that the medicine had been in Ember Flat the whole time. I can’t blame them, because they didn’t know.'],
  pinehollow: ['WE LIT FIRES, AND NOBODY CAME', 'Last autumn a tree came down on four of my men, and we couldn’t lift it. In Highcliff they’ve got a winch that could have done it. We lit fires and blew the horn for a whole day, but nobody up there knew what it meant.'],
  highcliff: ['WE SAW THEIR FIRES', 'Last autumn we saw fires in the woods by Pine Hollow, and we thought they were burning branches. Four men were lying under a tree down there. Our winch could have lifted it, and Crank still thinks about that every day.'],
  gullport: ['TWO BOATS DID NOT COME BACK', 'In March six of our boats went out, and fog came in. Four of them found the harbour again. At Lastlight they’d seen that fog hours before we did, and they had no way to tell us.'],
  lastlight: ['I SAW THE FOG COMING', 'In March I watched a wall of fog move towards Gullport, hours before it got there. I rang the bell until my hands bled, but it’s too far to hear. Two of their boats never came home.'],
  verde: ['OUR FRUIT ROTTED ON THE GROUND', 'This spring more fruit rotted under our trees than twelve people can eat in a year. In the same weeks the river took the rice in Kampong, and people there went hungry. They’re one road away, and we didn’t know.'],
  kampong: ['THE FLOOD TOOK OUR RICE', 'The flood took all our rice this spring, child, and for a month I had almost nothing to put in the pot. On Isla Verde the fruit was lying on the ground. I would’ve walked there, if anyone had told me.'],
  gorge: ['WE DUG FOR FIVE DAYS', 'Two years ago a shaft fell in, with nine people behind the rock. We dug for five days and got six of them out. In Neo-City they’ve got tools that could have done it in one, but nobody there knew about it.'],
  neon: ['NOBODY ASKED US FOR HELP', 'One night two years ago all the lamps on this block shook. We were frightened for an hour, and then we went to bed. It was a shaft falling in at Gorge Camp. We’ve got tools that go through rock, and nobody could ask us for them.'],
  oracle: ['THREE PLATES TOO MANY', 'Three of our brothers walked south thirty years ago, and every evening we still lay a plate for each of them. If they’re dead, somebody must know about it. Nobody has ever been able to tell us.'],
  lowwater: ['A MONK IS BURIED BY OUR GATE', 'There’s a monk buried by our gate. He came through here thirty years ago, and his people must live somewhere in the north. I think they’re still waiting for him. I’ve never had a way to tell them.'],
  noon: ['HALF A CUP OF WATER A DAY', 'In summer our well dries up, and we get half a cup of water a day. Last year two old people died of it. Gantry has tanks full of water, and I’m sure they’d share it. They don’t know that we’re thirsty.'],
  gantry: ['FORTY TONS OF WATER', 'We keep forty tons of water here to cool the launch pad. Last summer two old people died of thirst in Noon, one road away from it. A traveller told me about it in autumn, and I haven’t slept well since.'],
  mothercap: ['ONE TOWN IS NOT ENOUGH', 'We’re well here, dear, and that’s what makes it hard. We’ve got more food than we need, and every traveller tells me about a town that’s hungry. I’m old, and I can’t carry a mushroom to all of them.'],
  tomorrow: ['FOUR THOUSAND EMPTY BEDS', 'I make four thousand beds every morning, and six people sleep here. In Low Water whole families sleep on the floor of a ship lock. I would like to invite them, and I have no way to reach them.'],
  monomer: ['THE WATER MAKES US ILL', 'Something from the plant gets into our water, and half of the shift has stomach pains. In Marrow they know how to clean it. I only know that because one of them stopped here for a night, three years ago.'],
  marrow: ['TWO COURIERS NEVER ARRIVED', 'We let our water run through the bone here, and it comes out clean. In Monomer people are ill because of theirs. I’ve sent two couriers to tell them how it’s done, and neither of them arrived.'],
  bitomer: ['THE TELEPHONE HAS NOT RUNG', 'There are four hundred lines on this telephone, and none of them has rung for thirty-one years. In the cellar we’ve got papers on almost every illness there is. People up there are dying of them, and nobody can ask us.'],
};

export const NOW = {
  ember: ['WRENCH AND I TALKED', 'Wrench and I ate it together on the first evening. He told me why he’d brought my son’s bike home at night: he couldn’t bear to see my face. We should have talked about that years ago.'],
  brine: ['WE BUILT A ROOM FOR THE SICK', 'Keel and Gills hadn’t spoken to each other since the winter of the fever. On Sunday they sat at the same fire. On Monday they started to build a room for sick people, and it has four beds.'],
  pinehollow: ['WHISTLER IS NOT ALONE AT NIGHT', 'Whistler has listened for helicopters every night for years, and I never asked what that’s like. Now two of us go and sit there as well. Last night Whistler slept for the first time in weeks.'],
  highcliff: ['THEY CAME UP TO LISTEN', 'After the Quiet I told everyone here what I’d heard on the dish, and they laughed at me. This week they came up one after the other and asked me to tell it again. They all stayed until I’d finished.'],
  gullport: ['WE GO AND LOOK FOR PEOPLE', 'I used to write down who comes in. Now I also write down who’s missing and since when, and people go out to look for them. We’ve already found one, with a broken leg, and she’s going to be fine.'],
  lastlight: ['OTHERS WATCH THE LAMP TOO', 'People from the village come up now and take turns at the lamp, so I can sleep. I’d thought that it was my promise and nobody else’s. They said that they’d been waiting for me to ask.'],
  verde: ['ONE HUNDRED AND NINE NAMES', 'I read my passenger list aloud at the fire, all one hundred and nine names, and the others told me what they remembered about each of them. For thirty-one years I’d thought that I was the only one who did.'],
  kampong: ['THEY STAY AND EAT TOGETHER', 'I’ve always cooked too much, child. People used to take it home and eat alone. Now they stay. There are forty of them on my floor every evening, and the stilts are holding.'],
  gorge: ['WE COUNT THE PEOPLE FIRST', 'At the end of a shift we used to count the carts. Now we count the people first. One man told me that his hands had been shaking for a month, and I gave him work above the ground.'],
  neon: ['ONE KITCHEN FOR THE WHOLE BLOCK', 'People on the upper floors and people on the lower floors never greeted each other here. Now there’s one kitchen for the whole block. Somebody asked me about my brother, and I could talk about him.'],
  oracle: ['WE ASK EACH OTHER NOW', 'We still ask the machine one question every morning. Now we ask each other one as well, and we wait for the answer. I’ve learned more about my brothers in a week than in the twenty years before.'],
  lowwater: ['ELEVEN PEOPLE CAME TO HELP', 'I don’t talk much, and nobody here does. Last night I told them that I’m afraid of the day when the gate doesn’t close. In the morning eleven people were standing there to help me grease it.'],
  noon: ['ONE BIG ROOF', 'Three families here never shared their shade with anyone. Last week they sewed their cloths together, and now it’s one big roof. There’s enough room under it for travellers too.'],
  gantry: ['AT FOUR O’CLOCK WE TALK', 'We still meet under the light every day at four. Before, we stood there and waited. Now everybody says how the day was, and it takes an hour. I’d worked with some of them for years and didn’t know their first names.'],
  mothercap: ['THE CHILDREN ASKED WHERE ELSE', 'The mettacap has always grown here, dear, but yours came back to us by road, and the children wanted to see it. They asked where else it grows now. I showed them your flags on the map.'],
  tomorrow: ['THE QUIET PERSON CAME TO DINNER', 'The quiet person from the show home has come to dinner. I had laid a place for them every evening, and I had not said anything, because I did not want to frighten them. They ate two portions.'],
  monomer: ['THE TWO SHIFTS HAD BREAKFAST', 'The night shift and the day shift only knew each other from the rota. Yesterday they had breakfast together. Nobody works two shifts in a row any more, because the others notice and send them home.'],
  marrow: ['IT BREATHES MORE CALMLY', 'The children put the jar against the wall, where it’s warmest. People say that the breathing has been calmer since then. I can’t measure that, but I know that I sleep better.'],
  bitomer: ['THE TELEPHONE RANG', 'The telephone rang today. It was somebody from the third floor who wanted to know if I’d had lunch. I’ve sat at this desk for most of my life, and nobody had ever asked me that.'],
};

export const TROUBLE = [
  (t) => `The food store in ${t} burned down.`, (t) => `A storm tore the roofs off in ${t}.`, (t) => `Forty people fell ill in ${t} in one night.`, (t) => `A gang came to ${t} at night and took all the food.`, (t) => `The drinking water in ${t} went bad.`,
];
export const HELPS = {
  ember: 'fuel, tinned food and two people who can weld', brine: 'salt meat and forty blankets', pinehollow: 'timber and six loggers', highcliff: 'rope, tools and tinned food', gullport: 'smoked fish and sailcloth', lastlight: 'lamp oil and warm coats',
  oracle: 'four monks who can nurse the sick', verde: 'two carts of fruit and Doc Mango', neon: 'batteries, lamps and an electrician', gorge: 'ten miners with shovels and pipes', kampong: 'rice, dried fish and three cooks', lowwater: 'a container full of food and tools',
  mothercap: 'bread, dried mushrooms and people to cook', noon: 'cloth for tents and mirrors for cooking', gantry: 'a tank of clean water', tomorrow: 'beds and clean sheets for forty people', monomer: 'pipes and plastic sheets', marrow: 'water filters and warm blankets', bitomer: 'medicine, and the papers that explain it',
};

// letters from MOTHER VEIL, at so many flags
export const VEIL = {
  1: ['THE FIRST FLAG', 'The first flag is up, dear, and I’ve heard that people sit around the mettacap in the evening. One alone can only help one town. Plant the next one in a town beside it. Then the mycelium from both sides meets under the road, and the two towns start to notice more.'],
  4: ['FOUR TOWNS', 'A woman came to me from the north last week, and she knew that we were well before I’d said a word. That hasn’t happened here since the Quiet. So it works over long distances too. Please go on, dear.'],
  7: ['THE HARD ROADS ARE STILL AHEAD', 'People talk about your flags in every town now. The roads that are left are the dangerous ones. Don’t go there on a slow bike and in a thin jacket, dear. Take the work that pays, and buy what you need first. The towns have waited for thirty-one years, and they can wait another week for you.'],
  10: ['MORE THAN HALF OF THE TOWNS', 'More than half of the towns have a mettacap now. Yesterday a child fell ill two roads from here. People set out with medicine in the same hour, and nobody had to ask them. That’s what I’d hoped for when I sent you the jar.'],
  14: ['FIVE TOWNS ARE MISSING', 'Five towns are missing, dear, and we notice them. Everybody here feels it when they think of the whole belt: there are places where nothing answers. The people there don’t know yet that anyone is thinking of them. Their sight is also short.'],
  18: ['ONE TOWN IS MISSING', 'Only one town is missing now. When it’s joined to the others, nobody in the Ash Belt will be left out of the masterpiece. I’m an old woman, and I’d like to see that.'],
};

export const FOES = {
  red: ['THE REDLINE DIG UP METTACAPS', 'The Redline and their drug, they never go deep. Now and tomorrow are what count, but can you blame them? It works. They don’t care that two towns lose each other because of it.'],
  cut: ['THE CLEARCUT SALT THE GROUND', 'The Clearcut, they have no story but cracked and dry skin, crystallised pain and no prospects.'],
  toll: ['THE TOLL KINGS LIVE ON CLOSED ROADS', 'The Toll Kings take money from everyone who wants to get through. Towns that help each other would stop paying. So the Toll Kings make sure that no town knows how the next one is doing.'],
};

export const AREAS = {
  2: ['FEWER COURIERS COME HERE', 'Only a few couriers ride to Pine Hollow and Highcliff, because the roads are hard and the people who rob them are well armed. When somebody gets hurt up here, they have to manage alone.'],
  3: ['WHAT BREAKS HERE STAYS BROKEN', 'Isla Verde, Gorge Camp and Lastlight lie at the ends of long roads. Spare parts and medicine arrive once or twice a year. People here have stopped asking for help, because nobody ever answered.'],
  4: ['MANY PEOPLE, AND NOBODY KNOWS THEM', 'More people live in Kampong, Neo-City, Oracle and Noon than in all of the west. Most of them have never met anyone from the next town, and each town believes that it’s the only one in trouble.'],
  5: ['PEOPLE HERE STILL WAIT FOR ORDERS', 'The machines still run in this part of the belt, and people follow orders that are sixty years old. Mothercap is here too. It’s the one town where people decided for themselves, after they’d eaten the first mettacap.'],
  6: ['THE QUIET STARTED HERE', 'The Quiet started here, in the far south. The people in Monomer, Marrow and Bitomer have lived beside it all their lives, and in the north hardly anyone knows that they exist. They need the others as much as the others need them.'],
};
