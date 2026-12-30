// ---------------------------------------------------------------------------
// THE THREE WHO ARE AGAINST US. Each of them flies a banner over a few towns,
// rides on every road (mostly near home) and has something to lose.
//
//   red    THE REDLINE    boil kindcaps down to a drug that keeps you awake
//   cut    THE CLEARCUT   burn and salt what grows, and sell the bare ground
//   toll   THE TOLL KINGS shut roads, and push off whoever does not pay
//
// Each is a side plot of its own: somebody who knows them (`from`, in a town
// that is not theirs) has five jobs on the road, a decision halfway (`fork`)
// and another at the end (`ends`). None of them is the right one: each helps somebody
// and costs somebody else, and what came of it is told later (`then`, `after`). The
// game says nothing about points beforehand. After the last one they are gone: their
// banners, riders and raids with them. trust / lose: towns that think better or worse of you.
//
// In the rpg save:
//   powers  { id: { on: 1, step: 0..5, fork: null | 0 | 1, end: null | 0 | 1 | 2,
//           fate: null | 'kill' | 'spare' | 'tea', joins: 0 | 1, at: ride it was decided, told: 1 } }
//   freed   { town: 1 }  their banner came down before ours went up
//   owed    { town: { seed, at, life } }  the banner race is won, and the fight under the banner is not: owedAt()
// A town they took from us later is in `fallen` (siege.js), as with any gang.
// The riders are in wildcards.js, under the same limits as everybody else.
// ---------------------------------------------------------------------------
import { SWEEP_TEXT } from './siege.js'; // each way round: only ever used inside functions
import { SETTLEMENTS, ROADS, roadsFrom } from './rpg.js'; // each way round: only ever used inside functions
import { flagState } from './faction.js';
import { lifeOf } from './life.js';
import { goMast } from './brawl/road.js';
import { PACK } from './package.js';

const L = (suit, trim, cloth, o = {}) => ({ suit, trim, cloth, ...o });
export const POWERS = {
  red: {
    name: 'THE REDLINE', color: '#b3242a', dark: '#1a0b0a', towns: ['neon', 'gorge', 'noon'], riders: ['twitch', 'fuse', 'double', 'blink'], boss: 'quick',
    what: 'They boil kindcaps down to a drug called Red. It keeps you awake for days, and then it kills you.',
    say: 'They need kindcaps to make Red, and your towns are full of them.',
    from: { name: 'JUNO', role: 'used to ride for the Redline', town: 'kampong', look: L(0x3a2a30, 0xb3242a, 0x5a4048, { head: 'bare', mask: 'none', build: [0.92, 0.92], skin: 0x8a5f45 }) },
    hi: 'You’ve got kindcaps growing on your bike. Careful with that. There are people who’d kill you for them.', again: 'Hi. Any trouble on the road?',
    ask: [
      ['Who are the Redline?', 'They ride on a drug called Red. It’s made from kindcaps, a whole patch for one bottle. You don’t sleep, you don’t get hungry, and you’re never scared. After a year or so your heart stops. I rode with them for eight months.'],
      ['Who runs it?', 'Mama Quick. She used to drive an ambulance, and she invented Red to stay awake on long shifts. I think she really wanted to help. Then people started paying for it.'],
      ['Why did you leave?', 'I fell asleep. I’d run out of Red, and I slept for two days, and when I woke up I could remember my mother’s name again. My brother Fuse is still with them.'],
    ],
    offer: 'I want to shut them down, and get my brother out. I know how they work, but I can’t ride any more, my hands shake too much. Will you help me?',
    jobs: [
      { job: 'gang', on: 'mojave', n: 3, things: ['crate of Red', 'crates of Red'], title: 'STOP THE RED RUN', ask: 'Three riders carry Red between Gorge Camp and Neo-City. Take all three out before the finish, and nobody gets any this week. Without it, they start making mistakes.', won: 'All three? Then people in Neo-City are going to sleep tonight. They won’t thank you, but they will sleep.', lost: 'Some of it got through. They ride again tomorrow, so we can too.' },
      { job: 'thief', on: 'kampong', mark: 'fuse', title: 'GET FUSE OFF THAT BIKE', ask: 'My brother’s racing on this road. He’s been awake for nine days, and his heart won’t take much more. Knock him out of the race before the finish. A broken arm is better than what’s coming.', won: 'He’s here, he’s asleep, and he’s snoring! I haven’t heard that in two years. Thank you.', lost: 'He crossed the line and rode on. Please try again. I don’t know how long he’s got.' },
      { job: 'guest', on: 'mangrove', guest: 'fuse', title: 'BRING FUSE TO A DOCTOR', ask: 'Fuse needs a real doctor, and there’s one at the other end of the mangrove road. The Redline don’t want him to talk to anybody. He can ride, but he can’t defend himself. Get him there alive.', won: 'The doctor says he’ll live. And he told us something: Mama Quick has never written the recipe down, except once.', lost: 'We had to turn back. He’s alive. Let’s try that again.' },
      { job: 'package', on: 'mirrors', what: 'THE RECIPE', title: 'TAKE THE RECIPE', ask: 'Quick is sending the only copy of the recipe to Noon, so that they can start a second kitchen. Pick it up on the road, hold on to it, and don’t come last.', won: 'So this is it. One page. Look at the date: she wrote it on the back of a hospital form.', lost: 'They’ve still got it. They’ll move it again soon.' },
      { job: 'duel', on: 'quarry', mark: 'quick', title: 'RACE MAMA QUICK', ask: 'She knows we’ve got the recipe, and she wants to race you for it. Just the two of you. If you win, she closes the kitchen. She’s a lot of things, but she keeps her word.', won: 'You beat her! Come and see me in Kampong. We have to decide what happens to the recipe.', lost: 'She won, and she laughed about it. She’ll race you again. She never sleeps.' },
    ],
    fork: { at: 2, name: 'THE LAST DELIVERY', text: 'Fuse is asleep, so I can say this quietly. Three hundred people in Neo-City have run out of Red since you stopped those crates. If they stop all at once, some of their hearts will stop too, I’ve seen it. Quick wants to send one last delivery, so they can come off it slowly. But I know her. Some of it will go to people who’ve never tried it. If you say yes, I’ll tell the others to leave that road alone. What should we do?',
      opts: [
        { label: 'Let the delivery through.', say: 'All right. I’ll pass it on. I hope we’re doing this for them, and not so that we can sleep.', then: 'Nobody in Neo-City died. But two hundred people there have started on Red this month, and one of them is fourteen. She got it from that delivery.', trust: ['neon'], lose: ['kampong'] },
        { label: 'No. Keep the road shut.', say: 'I thought you’d say that. I’d probably say it too. I’ll go to Neo-City and sit with some of them.', then: 'Eleven people died in Neo-City, in the first week. I knew four of them. The others are awake, and they’re eating again. They don’t talk to me, though.', trust: ['kampong'], lose: ['neon'] },
      ] },
    choice: 'The kitchen’s closed, and this is the only copy of the recipe. I want to burn it. The doctor who treated Fuse wants it, because a tiny dose keeps people alive during an operation, and she loses one in three without it. And Quick says that she’s the only one who can make it safely. You won it, so you decide.',
    plea: ['What does Mama Quick say?', 'She said: “I had forty people in an ambulance made for two, and I’d been awake for three days. Red is the reason that thirty-one of them are alive. I know what it did afterwards. I count those as well. Burn it if you like, but then you tell the next forty.”'],
    lead: { name: 'MAMA QUICK', role: 'has stopped shaking', look: L(0xc8c0b4, 0xb3242a, 0x8a8478, { head: 'bare', mask: 'none', grey: true, coat: true, build: [1, 1.02] }), text: 'I haven’t slept for six years. Your friend over there hasn’t looked at me once. I taught her how to drive, did she tell you? Well. I lost, and I said I’d stop. What happens now is up to you.',
      kill: { say: 'She asked for a minute, and she took her own pulse. She counted out loud. Then she nodded, and you did it. Juno didn’t watch. “I thought I’d feel better,” she says.', then: 'I found her ambulance. She’d written down every patient, with the names of their children. I’m glad it’s over. I’m not glad, though.', later: 'Two people have died in Neo-City who’d taken too much. The only person who knew how to bring them back was Mama Quick.', lose: ['neon'] },
      spare: { say: '“You’re letting me walk?” She waits to see if it’s a joke. Then she goes, quickly, with one hand on the wall. Juno says nothing for a long time.', then: 'I don’t know where she went. I look for her in every crowd. I don’t know what I’d say.', later: 'There’s a small hospital in an old bus outside Noon. It’s free. The woman who runs it won’t say what she’s called, but she’s sent you this.', scrap: 70, trust: ['noon'] },
      tea: 'She looks at the kindcap for a long time. “I’ve boiled forty thousand of these,” she says. “I never tasted one.” Then she drinks it. After a while she starts saying names, quietly, one after the other. It takes an hour. You stay.',
      yes: '“You let them come off it slowly,” she says, “when it would’ve been easier not to. I’d like to learn that. I can ride, and I can sew people up. Will you have me?”', no: '“You let them stop all at once,” she says. “Eleven of them. I’m not saying it to hurt you. I know all about sums like that. But I can’t ride behind it.” She’s going to Neo-City, to sit with the others.', noAfter: 'She’s in Neo-City, on the night shift. She sleeps now, four hours at a time. Juno’s been to see her once. She stayed outside.',
      joined: 'I saw her on the back road with your people, laughing. I had to stop and hold on to something. It’s all right. It’s good. Just don’t ask me to ride with her.' },
    ends: [
      { label: 'Burn it.', say: 'Thank you. It burns like any other piece of paper. The doctor watched us do it, and she didn’t say anything. She just went back to work.', after: 'There’s no Red anywhere now. The doctor lost another one on Tuesday, a boy with a broken leg. She doesn’t blame you. She told me his name, though.', trust: ['kampong', 'gorge'], lose: ['verde'] },
      { label: 'Give it to the doctor.', say: 'She’s locked it in a cupboard. I believe her, I do. But I was locked in with a cupboard like that once, and I know how long a lock lasts.', after: 'She’s saved nine people with it. Last week the cupboard was open, and one bottle was gone. I asked Fuse. He said it wasn’t him. I’m trying to believe that.', trust: ['verde', 'noon'], lose: ['kampong'] },
      { label: 'Let Quick make it, with the doctor watching her.', gone: true, say: 'So she gets to keep her kitchen. You’re probably right, nobody else can do it safely. But I can’t be here when she walks in. You understand that, don’t you?', after: 'It works. That’s what I hate about it. The doses are small and nobody new has started. They still pull up a patch of kindcaps every week, and people call her Doctor.', trust: ['neon', 'verde'], lose: ['gorge'] },
    ],
  },
  cut: {
    name: 'THE CLEARCUT', color: '#d6d2c4', dark: '#1d2418', towns: ['pinehollow', 'verde', 'lowwater'], riders: ['stump', 'kindling', 'salt', 'clean'], boss: 'ash',
    what: 'They burn everything that grows, put salt on the ground and sell it as clean land. They are on their way to Mothercap.',
    say: 'They want to clear the ground your flag is standing on.',
    from: { name: 'HOLLIS', role: 'a forester without a forest', town: 'ember', look: L(0x4a5438, 0xb08a4a, 0x5e6446, { head: 'brim', mask: 'beard', coat: true, grey: true, build: [1.04, 0.98] }) },
    hi: 'I was the forester in Pine Hollow. Then the Clearcut came, and I had nothing left to look after.', again: 'Hello again. Can you smell smoke? I always think I can.',
    ask: [
      ['Who are the Clearcut?', 'They cut down what grows, burn the rest and put salt on the ground so that nothing comes back. Then they sell it as clean land. People buy it, too. They’re afraid of the spores.'],
      ['Who runs it?', 'Foreman Ash. He had a farm in the south. The mushrooms grew over it in one summer, with his wife still in the house. I can understand why he hates them. But he’s burning everybody else’s home now.'],
      ['What do they want?', 'Mothercap. They think that if they burn the big one, all the others will die. They’re probably right. And every one of those towns down there would die with it.'],
    ],
    offer: 'Somebody has to stop them before they get to Mothercap, and I’m too old to do it alone. I know where they work. Will you ride for me?',
    jobs: [
      { job: 'gang', on: 'valley', n: 4, things: ['chainsaw', 'chainsaws'], title: 'TAKE THEIR CHAINSAWS', ask: 'Four of them ride to work on the Pine Hollow road every morning, with chainsaws on their backs. Take out all four before the finish. No saws, no work.', won: 'Four saws! They haven’t made those for sixty years. That’ll cost them a month.', lost: 'They’ve still got some, and I can hear them from here. Try again.' },
      { job: 'package', on: 'firebreak', what: 'THE SEED BOX', title: 'SAVE THE SEED BOX', ask: 'I hid a box of seeds before they burned Pine Hollow. Pine, oak, everything. They’ve found it, and they want to burn it at Highcliff. Grab it on the road, and don’t come last with it.', won: 'You’ve got a whole forest in that box, do you know that? It only needs a hundred years. Thank you.', lost: 'They’ve still got it. They haven’t burned it yet, so there’s time. Go again.' },
      { job: 'thief', on: 'mangrove', mark: 'stump', title: 'STOP STUMP', ask: 'Stump draws their maps. If we get the next one, we’ll know where they’re going. He’s in a race on the mangrove road. Take him out before the finish.', won: 'Look at this. It’s a straight line from Isla Verde to Mothercap, and there’s a date on it. It’s next month.', lost: 'He’s got away, and the map with him. He goes that way a lot. Try again.' },
      { job: 'guest', on: 'canal', guest: 'loam', title: 'BRING BROTHER LOAM SOUTH', ask: 'Brother Loam knows how to make ground healthy after they’ve salted it. The people in Low Water need him before the Clearcut arrive. They know he’s coming, so stay close to him.', won: 'He’s there, and he’s already got his hands in the mud. Low Water is going to fight. That’s one town more than last week.', lost: 'He’s all right, but he had to turn round. Could you try once more?' },
      { job: 'gang', on: 'sporewood', n: 5, boss: true, title: 'HOLD THE LAST ROAD', ask: 'They’re coming. Foreman Ash and four others are on the last road before Mothercap, with enough fuel to burn all of it. Take out all five of them before the finish. If they get there, it’s over.', won: 'It’s still standing! I can see it from here, or I like to think so. They’ve brought Ash to me. Come to Ember Flat, and we’ll talk to him.', lost: 'The wind turned, and that’s the only reason it’s still there. They’ll try again. So must we.' },
    ],
    fork: { at: 3, name: 'THE STRIP', text: 'There’s something I haven’t told you about that map. The wood is growing north, towards Low Water. It’s already in the school, and three children there can’t breathe properly. If we burn a strip ourselves, a kilometre wide, it stops the wood, and it stops Ash’s machines as well. But that strip is alive. People live in it, in a way. The ones who went in and stayed. I’ve looked after forests all my life, and I don’t know what to do.',
      opts: [
        { label: 'Burn the strip.', say: 'Then I’ll light it myself. I don’t want anybody else to have to. Don’t come and watch, please.', then: 'The strip held. The children in Low Water are breathing. While it burned, I heard something in there, like a lot of people humming. Then it stopped.', trust: ['lowwater'], lose: ['mothercap'] },
        { label: 'Leave the wood alone.', say: 'All right. I’ll tell Low Water to move the school. They’ll ask me why, and I’ll have to think of something.', then: 'The wood took the school and five houses. One of the three children has died. Her father walked into the wood the next day, and he says she’s in there. He sounds happy.', trust: ['mothercap'], lose: ['lowwater'] },
      ] },
    choice: 'Ash is sitting over there. He says that he only ever wanted to burn one house: his own. His wife’s still in it. He’s heard her breathing through the wall for six years, and he wants it to end. The people in the wood say that she’s one of them now, and that she isn’t in any pain. Nobody can ask her. You stopped him, so they’ll all listen to you.',
    plea: ['What does Ash say?', 'He said: “I know what they’ll tell you. That she’s happy. She didn’t like crowds, you know. She didn’t even like the neighbours. If it was your wife in there, whose word would you take?”'],
    lead: { name: 'FOREMAN ASH', role: 'looks at his hands', look: L(0x5a584c, 0xd6d2c4, 0x6e6a58, { head: 'bare', mask: 'beard', build: [1.18, 1.1] }), text: 'It’s a strange thing to lose. I’d thought it would be louder. I burned nine villages, if you’re counting. The old man over there lived in one of them. So say what you’re going to do.',
      kill: { say: 'He asked to do it outside, on the salt, where nothing grows. He said that he didn’t want to feed anything. Hollis buried him under a tree anyway.', then: 'I put a pine on top of him. It’s the only one that’s doing well. I don’t know what to think about that.', later: 'Some of the Clearcut were only there because Ash fed them. With him gone they came through Pine Hollow at night, and took the winter food.', lose: ['pinehollow'] },
      spare: { say: 'He picks up his hat, and he can’t find anything to say. He walks out by the south gate. Hollis watches him until he’s a dot. “I hope you’re right about him,” he says.', then: 'He went south. I check the sky for smoke every morning. I did that before as well, to be fair.', later: 'There’s been a fire near Mothercap. Ash was seen there. Some people say he lit it. Some say he was the one carrying children out. The people who know aren’t alive.', lose: ['mothercap'] },
      tea: 'He says no. Then he says it’s what killed her, and then he says no again. He drinks it standing up. For a long time nothing happens. Then he tilts his head, the way you do when somebody calls you from another room.',
      yes: '“She’s not in the house any more,” he says. “She’s everywhere, and she’s angry with me about the lavender.” He laughs, and it sounds as if it hurts. “I’ve burned a lot of ground. I’d better go and look at it. Can I ride with you?”', no: '“She’s awake,” he says. “She’s been awake the whole time. She heard everything I said through that wall.” He puts the cup down very carefully. He’s going home, to sit with her.', noAfter: 'He’s moved back into the house. I took him some bread. There’s a bit of brown on his neck now, and he says that it doesn’t itch.',
      joined: 'I hear that he rides with you. He burned my house down, you know that. He wrote me a letter about it. It’s a good letter. I haven’t answered yet.' },
    ends: [
      { label: 'Let him burn his house.', say: 'I walked there with him. It took ten minutes. He held his hand against the wall until it was too hot. I don’t know if it was right. He slept that night, for the first time in years. He’s over there now. He wants to know what you’ll do with him.', after: 'We’ve planted trees where the house was. The people in the wood won’t speak to us. They say that she was just learning to sing.', trust: ['pinehollow', 'ember'], lose: ['mothercap'] },
      { label: 'No. Nobody touches that house.', say: 'I’ve told him. He nodded, and then he asked me if somebody could at least open a window for her. I didn’t know what to say to that.', after: 'The house is still breathing. I walk past it on my way to work, and I’ve started to say good morning. I don’t know who to.', trust: ['mothercap', 'verde'], lose: ['pinehollow'] },
      { label: 'Send him away, and sell his machines.', gone: true, say: 'Then you don’t have to decide about the house, and neither do I. Here’s your share for the machines. He asked me where he should go. I said west.', after: 'I got a letter from him. He’s got a new crew out there, a small one. The house is still breathing. I walk past it sometimes, quickly.', scrap: 220, trust: ['lowwater'], lose: ['ember'] },
    ],
  },
  toll: {
    name: 'THE TOLL KINGS', color: '#2f5f96', dark: '#0c1420', towns: ['highcliff', 'gullport'], riders: ['change', 'twice', 'bailiff', 'receipt'], boss: 'tally',
    what: 'They shut roads and make people pay to use them. If you do not pay, they push you off.',
    say: 'They used to take a toll on every road to that town, and they want it back.',
    from: { name: 'MRS. CHANGE', role: 'kept books for the wrong people', town: 'brine', look: L(0x34405a, 0xc09a40, 0x4c5468, { head: 'bare', mask: 'none', grey: true, coat: true, build: [0.96, 1.02] }) },
    hi: 'Did you come by the Highcliff road? And nobody asked you for money? Then you were lucky.', again: 'Good morning. Did they stop you again?',
    ask: [
      ['Who are the Toll Kings?', 'They were guards for the Freight Guild, back when the Guild still fed people. The Guild stopped paying them, so they kept the roads instead. Now they charge you to ride, and if you don’t pay, you go over the edge.'],
      ['Who runs it?', 'King Tally. He isn’t a king, he’s called Dennis. He counts everything. I was married to him for nineteen years.'],
      ['Why did you leave?', 'I kept his books. One day I found a column I didn’t know, and I asked him what it was. It was the people who hadn’t paid. He’d written them down as savings.'],
    ],
    offer: 'I know every trick he’s got, because I wrote half of them down. I can’t beat him on a bike, but you can. Shall we take his roads away from him?',
    jobs: [
      { job: 'duel', on: 'corniche', mark: 'bailiff', title: 'BEAT THE BAILIFF', ask: 'The Bailiff took my house, because I owed money to my own husband. If somebody beats him in a race, he has to cancel the debt. It’s their own rule. Finish before him.', won: 'He tore the paper up in front of everybody. I’ve got my house back! Now let’s take something from them.', lost: 'Now I owe him even more. Don’t worry, it’s only numbers. Try again.' },
      { job: 'gang', on: 'cliffs', n: 3, things: ['toll box', 'toll boxes'], title: 'EMPTY THE TOLL BOXES', ask: 'Three of them collect the money on the Gullport road, and they carry it in boxes on their bikes. Take out all three, and they can’t pay their riders this month.', won: 'All three boxes! I’ve counted it, of course. I couldn’t help it.', lost: 'They’ve still got money. They’ll be back on that road tomorrow.' },
      { job: 'package', on: 'dunecoast', what: 'THE SECOND BOOK', title: 'TAKE THE SECOND BOOK', ask: 'There are two sets of books. The second one has every name in it, what they paid, and who went over the edge. They’re moving it along the dune road. Get it, and don’t come last with it.', won: 'This is my handwriting, up to page ninety. Then it’s his. Two hundred and twelve people. I’m going to read this out in every town.', lost: 'They’ve still got the book. Go again, please. Those names matter.' },
      { job: 'team', on: 'saltpan', n: 4, title: 'RACE THEM FOR THE ROAD', ask: 'I read the names out in Gullport, and now the Kings have to do something. They’ve challenged you: four of theirs, against you and your crew, for the whole salt road. Somebody from your side has to come first.', won: 'You should have heard Gullport! People took the barrier down with their bare hands. Dennis will have to come himself now.', lost: 'They’ve still got the road, but people have seen that you’re not afraid. Challenge them again.' },
      { job: 'thief', on: 'corniche', mark: 'tally', top: 3, title: 'BRING DOWN KING TALLY', ask: 'He’s riding himself, with all his money on the bike, because he doesn’t trust anybody with it. He’s heavy, and he’ll try to push you off. Take him out before the finish, and come in the top three yourself.', won: 'I saw him sitting by the road with money all round him, and nobody picked it up. Come to Brineworks when you can. We need to talk about it.', lost: 'He got through. He’ll have to come back the same way, though. There’s only one road.' },
    ],
    fork: { at: 3, name: 'THE OTHER NAMES', text: 'I’ve read the second book to the end, and I wish I hadn’t. There’s another list. It’s people who told the Kings which of their neighbours couldn’t pay, and got a cheaper toll for it. There are thirty-four of them in Gullport. Some did it to feed their children. One of them told on a woman who’s among the two hundred and twelve, and he’s married to her sister now. I’m going to read the names of the dead tomorrow. Do I read this list as well?',
      opts: [
        { label: 'Read all of it.', say: 'Everything, then. I’ll start early, it’s going to be a long day. My own name is in there, you know. I wrote it in myself.', then: 'They burned two houses in Gullport that night. One of them belonged to somebody who’d told on a neighbour when he was sixteen. He got out, but his mother didn’t. And her sister knows now.', trust: ['gullport'], lose: ['brine'] },
        { label: 'Only read the names of the dead.', say: 'Then I’ll cut those pages out, and keep them. I’ve been hiding numbers for that man for nineteen years. I thought I’d finished with it.', then: 'Gullport is quiet. They’ve chosen somebody to run the harbour, and everybody likes him. He’s on that list, three times. I shook his hand.', trust: ['brine'], lose: ['gullport'] },
      ] },
    choice: 'It’s eleven years of money. I could give it back to the people he took it from. But nobody’s repaired the cliff road since his guards left, and two people went over last week without anybody pushing them. The money would pay for a wall, and somebody honest to collect a small toll for it. And Gullport doesn’t care about the money. They want Dennis. They won’t give him a trial. They’ll take him up to the edge.',
    plea: ['What does Dennis say?', 'He said: “Two hundred and twelve in eleven years. In the three years before me it was nine hundred, because there were raiders on every bend. I got rid of them. You can hate how I did it, dear, but you did the adding up. Tell them the other number too.” It’s true, by the way. I checked.'],
    lead: { name: 'KING TALLY', role: 'would prefer Dennis', look: L(0x24364e, 0xc09a40, 0x3a4658, { head: 'bare', mask: 'beard', build: [1.2, 1.24] }), text: 'You owe me for one motorbike and a pair of trousers. No? Worth a try. She won’t even look over here. Nineteen years, and she still folds my shirts the way I like them. Go on, then. What’s the price?',
      kill: { say: 'He counted down for you, to make it easier. He got to two. Mrs. Change has written the time in her book. She pressed so hard that it went through the page.', then: 'Two hundred and thirteen. I’ve put him on the list with the others. I argued with myself about it all night.', later: 'The raiders know that Tally’s dead. They’re back on the cliff road, and nobody in Highcliff goes out after dark now.', lose: ['highcliff'] },
      spare: { say: '“For nothing?” he says. “You can’t do things for nothing, people will talk.” He gets on somebody else’s bike and he’s gone. Mrs. Change sighs. “That was my bike,” she says.', then: 'He sent my bike back, washed, with an invoice for the washing. I’ve paid it. I don’t know why.', later: 'Somebody stopped you at a bend, very politely, and charged you a toll. It was Tally. He gave you a receipt, and he told you about the raiders waiting behind the next one.', scrap: -30 },
      tea: '“What does it cost?” he says. You tell him that it’s free, and that worries him more than the gun did. He drinks it. After a few minutes he starts to count, and then he stops, because he’s got to two hundred and twelve and he can see them.',
      yes: '“You read out all of it,” he says. “Everybody’s name, hers as well. I’d have sold you that list. I’ve never met anybody who wanted the whole bill.” He wipes his face. “I’m big, and I’m slow to move. Put me in front of somebody who needs it.”', no: '“You kept some of the names back,” he says. “To be kind. That’s how it starts, you know. I had a kind reason as well, the first time.” He isn’t angry. He’s going to walk to Gullport, on his own, and tell them who he is.', noAfter: 'He knocked on every door on that list. Some of them hit him. One of them gave him soup. He’s sweeping the harbour now, and nobody told him to.',
      joined: 'Dennis writes to me from the road. He’s started a new list. It’s people he’s let past. He wants me to check the addition.' },
    ends: [
      { label: 'Give the money back.', say: 'I’ll start with the families. It’ll take me until winter. I’ll put a sign up at the bend, it’s all I can afford.', after: 'I’m on page sixty. A man cried over eleven scrap. Three more have gone over at the bend, and I’m writing them down in a new book. I don’t know whose book it is.', trust: ['brine', 'highcliff'], lose: ['ember'] },
      { label: 'Build the wall, and keep a small toll.', say: 'An honest toll. I’ll keep the books, and anybody can read them. Do you know what they’ll call me? I’ve already heard somebody say it. Queen.', after: 'Nobody’s gone over since the wall went up. A family turned round at the gate yesterday, because they were one scrap short. I let them through. I had to write it down as something, so I wrote savings.', trust: ['highcliff', 'ember'], lose: ['gullport'] },
      { label: 'Give Dennis to Gullport.', gone: true, say: 'All right. I’ll walk up with him. Nineteen years, somebody should. You can have what’s in his bags, I don’t want to count it.', after: 'He asked them how many there were, so that he could count them. Forty-one. Gullport says it feels better. I went back there on Sunday, and nobody looked at me. The raiders are on the cliff road again.', scrap: 220, trust: ['gullport'], lose: ['highcliff'] },
    ],
  },
};
export const IDS = Object.keys(POWERS), STAKE = 40;
// what the three of them had in common. You hear one more line of it each time
export const LETTERS = [
  'One more thing. We found a letter with their things. It’s typed: “Too many people are using the roads in your area. Please bring the number down. You will be paid.” There’s no name on it.',
  'And there was a letter, the same as the other one. It’s the same paper and the same words. This one’s got an address at the top: a head office in the south.',
  'They had that letter as well. That’s all three of them. It comes from Bitomer. Nobody has worked there for sixty years, so who’s typing? Whatever it is, somebody told it to keep costs down, and it’s decided that we’re the costs.',
];

// ---- where they stand ---------------------------------------------------------------
export const stateOf = (s, id) => ({ on: 0, step: 0, fork: null, end: null, fate: null, ...s.powers?.[id] });
export const isGone = (s, id) => stateOf(s, id).end != null;
export const alive = (s) => IDS.filter((id) => !isGone(s, id));
export const powerIn = (town) => IDS.find((id) => POWERS[id].towns.includes(town)) || null; // whose it was in the beginning
export const heldBy = (s, town) => { const id = powerIn(town); return id && !s.flags?.[town] && !s.freed?.[town] && !s.fallen?.[town] && !isGone(s, id) ? id : null; }; // still is: it has to come down before ours goes up
export const bannerIn = (s, town) => { const f = !s.flags?.[town] && s.fallen?.[town]; return heldBy(s, town) || (POWERS[f] && !isGone(s, f) ? f : null); }; // whatever is hanging there, however they got it
export const townsOf = (s, id) => Object.keys(SETTLEMENTS).filter((t) => bannerIn(s, t) === id);
// a save from before there were banners: a town where only the flag was missing stays that way
export const settled = (s) => Object.fromEntries(Object.keys(SETTLEMENTS).filter((t) => { const f = flagState(s, t); return f.roads && f.boss; }).map((t) => [t, 1]));

// who of them is on this road when nobody asked for them: two near home, now and then one far away
const OUT = { fuse: (s) => stateOf(s, 'red').step >= 2 }; // came home
export function strays(s, trackId) {
  const road = ROADS.find((r) => r.trackId === trackId), out = []; if (!road) return out; const n = s.legsRidden || 0;
  IDS.forEach((id, k) => {
    if (isGone(s, id)) return; const P = POWERS[id], who = P.riders.filter((q) => !OUT[q]?.(s)), home = [road.a, road.b].filter((t) => P.towns.includes(t) || s.fallen?.[t] === id).length;
    const many = home ? 2 : (n * 7 + k * 5 + trackId.length) % 4 === 0 ? 1 : 0; for (let i = 0; i < many; i++) out.push(who[(n + i + k) % who.length]);
  });
  return out.slice(0, 3);
}

// ---- the work -----------------------------------------------------------------------
const NUM = ['', 'one', 'two', 'three', 'four', 'five'], TYPE = { gang: 'purge', thief: 'assassin', package: 'delivery', guest: 'escort', duel: 'duel', team: 'milkrun' };
const PAY = { gang: [150, 180], thief: [150, 180], package: [110, 140], guest: [170, 210], duel: [130, 160], team: [160, 190] };
const team = (P, s, n) => P.riders.filter((q) => !OUT[q]?.(s)).slice(0, n);
export const atFork = (s, id) => { const q = stateOf(s, id); return !!q.on && q.fork == null && q.step >= POWERS[id].fork.at; }; // no more work until you have said what you think
export const jobNow = (s, id) => { const q = stateOf(s, id); return q.on && q.end == null && !atFork(s, id) ? POWERS[id].jobs[q.step] || null : null; };
export const endsOf = (trackId) => { const r = ROADS.find((q) => q.trackId === trackId); return [r.a, r.b]; };
// names and guests come from the caller: wildcards.js draws riders, and this file does not
export function questJob(s, id, at, { nameOf, guestOf }) {
  const k = jobNow(s, id), P = POWERS[id], road = k && roadsFrom(at).find((r) => r.trackId === k.on); if (!road) return null;
  const four = team(P, s, 4), foes = k.job === 'gang' ? (k.boss ? [P.boss, ...team(P, s, k.n - 1)] : four.slice(0, k.n)) : k.job === 'team' ? four : k.job === 'guest' ? [...four, P.boss].slice(0, 4) : k.job === 'duel' ? [k.mark] : null, [reward, xp] = PAY[k.job];
  while (k.job === 'gang' && foes.length < k.n) foes.push([4, 6, 10][foes.length % 3]); // one of theirs is missing: somebody rides for money
  const c = { type: TYPE[k.job], road, reward, xp, title: k.title, desc: k.ask, by: P.from.name, power: { id, step: stateOf(s, id).step }, ...(foes && { foes }) };
  if (k.job === 'gang') return { ...c, n: k.n, things: k.things || null, goal: `Take out all ${NUM[k.n]} riders before the finish` };
  if (k.job === 'guest') { const guest = guestOf(k.guest); return { ...c, guest, goal: `Keep ${guest.name} alive to the finish` }; }
  if (k.job === 'duel') return { ...c, targetName: nameOf(k.mark), goal: `Finish before ${nameOf(k.mark)}` };
  if (k.job === 'thief') return { ...c, wild: [k.mark], targetName: nameOf(k.mark), top: k.top || null, goal: `Take out ${nameOf(k.mark)} before they cross the line${k.top ? `, and finish in the top ${k.top}` : ''}` };
  if (k.job === 'team') return { ...c, pos: 1, team: true, goal: 'Come first, you or one of yours' };
  return { ...c, wild: team(P, s, 2), goal: PACK };
}
// their banner over a town: beat four of them on any road that touches it
export function raid(s, town, road, at = s.location) {
  const id = heldBy(s, town), P = id && POWERS[id]; if (!P || owedAt(s, town)) return null; const T = SETTLEMENTS[town].name, who = team(P, s, 4); if (who.length < 4) who.push(P.boss);
  return { type: 'milkrun', pos: 1, team: true, road, foes: who, raid: town, banner: id, reward: 120, xp: 170, title: `${T}: THE BANNER RACE`, goal: 'Come first, you or one of yours',
    desc: `${P.name} fly their banner over ${T}. ${at === town ? 'Four of them race you out of town.' : 'Four of them race you to the gate.'} If you or one of your riders comes first, the way to the banner is open. They won’t take it down by themselves, so be ready to fight for it on foot. ${SWEEP_TEXT}` };
}
// The race only gets you to the mast. The ones who are standing under it have to be beaten on foot (brawl/banner.js), and until that is done
// the save says so: owed { town: { seed, at, life } }. at, life: legs ridden and life left when you last tried, null before the first time
export const owedAt = (s, town) => { const o = s.owed?.[town]; return o && typeof o === 'object' && heldBy(s, town) ? { seed: Number.isFinite(o.seed) && o.seed >= 1 ? Math.floor(o.seed) % 1e6 || 1 : 1, at: Number.isFinite(o.at) ? o.at : null, life: Number.isFinite(o.life) ? o.life : 1 } : null; };
export const owedTowns = (s) => Object.keys(s.owed && typeof s.owed === 'object' ? s.owed : {}).filter((t) => SETTLEMENTS[t] && owedAt(s, t));
export const atMast = (s, town) => { const o = owedAt(s, town); return !!o && (o.at == null || o.at !== (s.legsRidden || 0) || lifeOf(s).at > o.life + 0.01); }; // beaten once, you ride somewhere or get patched up first
// who is standing under it: one of theirs who has not come home, everywhere the same one -> { id, rider }
const HOLDS = { neon: 'blink', gorge: 'double', noon: 'fuse', pinehollow: 'stump', verde: 'kindling', lowwater: 'salt', highcliff: 'twice', gullport: 'change' };
export function holderOf(s, town) { const id = heldBy(s, town), P = id && POWERS[id]; if (!P) return null; const who = team(P, s, 9), at = who.includes(HOLDS[town]) ? HOLDS[town] : who.filter((q) => q !== 'twitch' && q !== 'bailiff')[0]; return { id, rider: at || P.boss }; }
const mast = (town, legs) => { let h = 17; for (const c of town) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 1 + ((h + legs * 709) % 999983); };
// and now and then they come looking for you
export function challenge(s, roads) {
  const n = s.legsRidden || 0; if (!s.founded || n % 3 !== 1) return null; const near = IDS.filter((id) => !isGone(s, id) && roads.some((r) => POWERS[id].towns.includes(r.dest) || POWERS[id].towns.includes(s.location))), pool = near.length ? near : alive(s); if (!pool.length) return null;
  const id = pool[n % pool.length], P = POWERS[id], who = team(P, s, 3), road = roads[(n * 5 + s.location.length) % roads.length]; who.push(P.boss);
  return { type: 'milkrun', pos: 1, team: true, road, foes: who, banner: id, stake: Math.min(STAKE, s.scrap), reward: 220, xp: 200, title: `${P.name} CHALLENGE YOUR TEAM`, goal: 'Come first, you or one of yours',
    desc: `They say your crew is slow, and they say it loudly. Four of them against you and yours. If one of your side comes first, they pay. If not, it costs you ${Math.min(STAKE, s.scrap)} scrap. ${SWEEP_TEXT}` };
}
export function powerJobs(s, helpers) {
  const at = s.location, roads = roadsFrom(at), out = []; for (const id of IDS) { const c = questJob(s, id, at, helpers); if (c) out.push(c); }
  if (s.founded && heldBy(s, at) && !owedAt(s, at)) out.push(raid(s, at, roads[(s.legsRidden || 0) % roads.length], at)); else if (s.founded) for (const r of roads) { const c = raid(s, r.dest, r, at); if (c && out.filter((q) => q.raid).length < 2 && !out.some((q) => q.raid === r.dest)) out.push(c); }
  const c = challenge(s, roads); if (c) out.push(c); return out;
}
// after a ride, on applyLegResult's own copy of the save -> what the results page says about it. A banner race that is won puts you in front of the
// mast, wherever the finish was, and them in front of you. If only your riders got through, it waits until you are on your feet
export function afterPower(s, c, ok, { wrecked = false, from = s.location } = {}) {
  if (c?.raid) {
    const now = ok && !wrecked && !!heldBy(s, c.raid); if (ok && heldBy(s, c.raid)) { const seed = mast(c.raid, s.legsRidden || 0); s.owed = { ...s.owed, [c.raid]: { seed, at: null, life: 1 } }; if (now) { s.location = c.raid; goMast(s, c.raid, from, c.road?.trackId); } }
    return { what: 'raid', ok, now, town: c.raid, id: c.banner };
  }
  if (c?.stake != null) { if (!ok) s.scrap = Math.max(0, s.scrap - c.stake); return { what: 'dare', ok, id: c.banner, stake: c.stake }; }
  if (!c?.power) return null; const { id, step } = c.power, q = stateOf(s, id), k = POWERS[id].jobs[step]; if (q.end != null || q.step !== step) return null;
  if (ok) s.powers = { ...s.powers, [id]: { ...q, step: step + 1 } };
  return { what: 'quest', ok, id, who: POWERS[id].from.name, text: ok ? k.won : k.lost, next: ok ? POWERS[id].jobs[step + 1]?.title || null : null, fork: ok && atFork(s, id) };
}
export const joinIn = (s, id) => (stateOf(s, id).on ? s : { ...s, powers: { ...s.powers, [id]: { ...stateOf(s, id), on: 1 } } });
export const canEnd = (s, id) => { const q = stateOf(s, id); return !!q.on && q.end == null && q.fork != null && q.step >= POWERS[id].jobs.length; };
export const WISER = 150; // xp for having decided, whatever it was
// what a decision does to the towns: some think better of you, some worse. One that flies our flag stays with us
const felt = (s, o) => { const vouch = { ...s.vouch }; for (const t of o.trust || []) vouch[t] = 1; for (const t of o.lose || []) if (!s.flags?.[t]) delete vouch[t]; return { ...s, vouch, scrap: s.scrap + (o.scrap || 0) }; };
export function forkPower(s, id, n) { const o = POWERS[id].fork.opts[n]; return atFork(s, id) && o ? { ...felt(s, o), powers: { ...s.powers, [id]: { ...stateOf(s, id), fork: n } } } : null; }
export function endPower(s, id, how) { // -> new state, or null. xp goes through the caller, which knows about levels
  const o = POWERS[id].ends[how]; if (!canEnd(s, id) || !o) return null; const n = { ...felt(s, o), powers: { ...s.powers, [id]: { ...stateOf(s, id), end: how } } };
  if (n.siege?.gang === id) n.siege = null; return n;
}

// ---- the one who led them. Once the matter is settled they stand there and wait for
// what you do with them: kill, let go, or drink a kindcap together. Who comes along after
// that hangs on the decision you made halfway. Let one live or not, you hear of it later.
const TRUSTS = { red: 0, cut: null, toll: 0 }; // the answer halfway that they can ride behind; Ash asks what became of the house
export const waiting = (s, id) => { const q = stateOf(s, id); return q.end != null && !POWERS[id].ends[q.end].gone && !q.fate; };
export const wouldJoin = (s, id) => { const q = stateOf(s, id); return id === 'cut' ? q.end === 0 : q.fork === TRUSTS[id]; };
export function fatePower(s, id, fate) {
  if (!waiting(s, id) || !['kill', 'spare', 'tea'].includes(fate)) return null;
  return { ...s, powers: { ...s.powers, [id]: { ...stateOf(s, id), fate, at: s.legsRidden || 0, joins: +(fate === 'tea' && wouldJoin(s, id)) } } };
}
export const mayJoin = (s, id) => !!stateOf(s, id).joins;
export const LATER = 5; // rides until you hear what came of it
export function echo(s) { // on applyLegResult's own copy of the save
  const id = IDS.find((q) => { const p = stateOf(s, q); return ['kill', 'spare'].includes(p.fate) && !p.told && (s.legsRidden || 0) >= p.at + LATER; }); if (!id) return null;
  const q = stateOf(s, id), o = POWERS[id].lead[q.fate], n = felt(s, o); s.vouch = n.vouch; const scrap = Math.max(-s.scrap, o.scrap || 0); s.scrap += scrap; s.powers = { ...s.powers, [id]: { ...q, told: 1 } }; return { id, text: o.later, scrap };
}
for (const [id, p] of Object.entries(POWERS)) { p.from.look.who = `pw-${id}`; p.lead.look.who = `bo-${id}`; } // whose face it is (folkKit.js)

// ---- people in the towns --------------------------------------------------------------
// pw-<id>: whoever has the jobs. bo-<id>: the one who led them, afterwards. ch-<town>: one of theirs, under their banner
const DARE = {
  red: { hi: 'You look tired. We never are. Want to race?', again: 'Still here. I’m always still here.', look: L(0x2a1a1c, 0xb3242a, 0x4a2a2c, { head: 'bare', mask: 'gas', build: [0.9, 0.9] }), role: 'has not slept this week' },
  cut: { hi: 'There was a tree there. You’re welcome.', again: 'It’s much tidier now, isn’t it?', look: L(0xb8b4a6, 0x5a6a40, 0x8a8878, { head: 'cap', mask: 'gas', build: [1.08, 1.04] }), role: 'smells of petrol' },
  toll: { hi: 'It’s free to stand here. For the first minute.', again: 'You owe us for last time as well.', look: L(0x24364e, 0xc09a40, 0x3a4658, { head: 'cap', mask: 'beard', coat: true, build: [1.1, 1.08] }), role: 'counts your wheels' },
};
export const pwId = (id) => `pw-${id}`;
export function personPower(id) {
  if (id?.startsWith?.('pw-')) { const p = id.slice(3), P = POWERS[p]; return P ? { ...P.from, id, power: p, hi: P.hi, again: P.again } : null; }
  if (id?.startsWith?.('ch-')) { const town = id.slice(3), p = powerIn(town); return p ? { name: `ONE OF ${POWERS[p].name}`, ...DARE[p], id, power: p, dare: town } : null; }
  if (id?.startsWith?.('bo-')) { const p = id.slice(3), l = POWERS[p]?.lead; return l ? { name: l.name, role: l.role, look: l.look, id, power: p, lead: true, hi: l.text, again: l.text } : null; }
  return null;
}
export const boId = (id) => `bo-${id}`;
export const standing = (s, town) => [...IDS.filter((id) => POWERS[id].from.town === town).map(pwId), ...IDS.filter((id) => POWERS[id].from.town === town && (waiting(s, id) || (mayJoin(s, id) && !s.crew?.some((m) => m.id === POWERS[id].boss)))).map(boId), ...(heldBy(s, town) ? [`ch-${town}`] : [])].map(personPower);

// ---- the mark on the cloth: 2D, size across -------------------------------------------
export function drawMark(g, id, x, y, size, color) {
  const r = size / 2; g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = color; g.lineCap = g.lineJoin = 'round'; g.lineWidth = size * 0.1;
  if (id === 'red') { // a rev counter with the needle all the way over
    g.beginPath(); g.arc(0, r * 0.15, r * 0.82, Math.PI * 0.85, Math.PI * 2.15); g.stroke(); for (let i = 0; i <= 5; i++) { const a = Math.PI * (0.85 + i * 0.26), c = Math.cos(a), q = Math.sin(a); g.lineWidth = size * 0.055; g.beginPath(); g.moveTo(c * r * 0.6, r * 0.15 + q * r * 0.6); g.lineTo(c * r * 0.75, r * 0.15 + q * r * 0.75); g.stroke(); }
    g.lineWidth = size * 0.1; g.beginPath(); g.moveTo(0, r * 0.15); g.lineTo(r * 0.66, r * 0.4); g.stroke(); g.beginPath(); g.arc(0, r * 0.15, r * 0.17, 0, 7); g.fill();
  } else if (id === 'cut') { // a saw blade
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = ((i + 0.72) / 10) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(b) * r * 0.72, Math.sin(b) * r * 0.72); } g.closePath(); g.moveTo(r * 0.24, 0); g.arc(0, 0, r * 0.24, 0, Math.PI * 2, true); g.fill('evenodd');
  } else { // a crown on a barrier
    g.beginPath(); g.moveTo(-r * 0.72, r * 0.2); g.lineTo(-r * 0.85, -r * 0.62); g.lineTo(-r * 0.36, -r * 0.18); g.lineTo(0, -r * 0.86); g.lineTo(r * 0.36, -r * 0.18); g.lineTo(r * 0.85, -r * 0.62); g.lineTo(r * 0.72, r * 0.2); g.closePath(); g.fill();
    g.fillRect(-r, r * 0.4, r * 2, r * 0.34);
  }
  g.restore();
}
