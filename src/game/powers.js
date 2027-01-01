// ---------------------------------------------------------------------------
// THE THREE WHO ARE AGAINST US. Each of them flies a banner over a few towns,
// rides on every road (mostly near home) and has something to lose.
//
//   red    THE REDLINE    boil mettacaps down to a drug that keeps you awake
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
import { rivets } from './money.js';

const L = (suit, trim, cloth, o = {}) => ({ suit, trim, cloth, ...o });
export const POWERS = {
  red: {
    name: 'THE REDLINE', color: '#b3242a', dark: '#1a0b0a', towns: ['neon', 'gorge', 'noon'], riders: ['twitch', 'fuse', 'double', 'blink'], boss: 'quick',
    what: 'They boil mettacaps down to a drug called Red, which keeps people awake for days and in the end kills them.',
    say: 'They need mettacaps to make Red, and your towns are full of them.',
    from: { name: 'JUNO', role: 'used to ride for the Redline', town: 'kampong', look: L(0x3a2a30, 0xb3242a, 0x5a4048, { head: 'bare', mask: 'none', build: [0.92, 0.92], skin: 0x8a5f45 }) },
    hi: 'I’m Juno. There are mettacaps growing on your bike, so be careful. The Redline make a drug from them, and they’d kill you for yours.', again: 'Hello again. Any trouble on the road?',
    ask: [
      ['Who are the Redline?', 'They’re riders who live on a drug called Red. It’s made from mettacaps, a whole patch for one bottle. You don’t sleep, you aren’t hungry and nothing frightens you, but after a year or two your heart stops. I rode with them for eight months.'],
      ['Who leads them?', 'Mama Quick. She used to drive an ambulance, and she invented Red to stay awake through long shifts. I think she really wanted to help people, until others began to pay her for it.'],
      ['Why did you leave?', 'I ran out of Red one day, and I slept for two days. When I woke up I could remember my mother’s name again, so I never went back. My brother Fuse is still with them.'],
    ],
    offer: 'I want to shut the Redline down and get my brother out. I know how they work, but I can’t ride any more, because my hands shake too much. Will you help me?',
    jobs: [
      { job: 'gang', on: 'mojave', n: 3, things: ['crate of Red', 'crates of Red'], title: 'STOP THE CRATES OF RED', ask: 'Three riders carry crates of Red between Gorge Camp and Neo-City. Take out all three before the finish, and nobody gets any this week. The Redline need it too, and without it they make mistakes.', won: 'All three? Then there’s no Red in Neo-City this week. People will be angry with you, but they’ll sleep.', lost: 'Some of the crates got through. They’re riding again tomorrow, so try again.' },
      { job: 'thief', on: 'kampong', mark: 'fuse', title: 'GET FUSE OFF HIS BIKE', ask: 'My brother Fuse is racing between Neo-City and Kampong. He’s been awake for nine days, and his heart won’t take much more. Knock him out of the race before the finish. He may break an arm, but if he goes on he’ll die.', won: 'He’s here, he’s asleep, and he’s snoring. I haven’t heard him snore in two years. Thank you.', lost: 'He crossed the line and rode on. Please try again soon. I don’t know how much time he has.' },
      { job: 'guest', on: 'mangrove', guest: 'fuse', title: 'BRING FUSE TO A DOCTOR', ask: 'Fuse needs a real doctor, and there’s one at the other end of the mangrove road. The Redline don’t want him to talk to anybody, so they’ll attack him. He can ride, but he can’t defend himself. Get him there alive.', won: 'The doctor says he’ll live. He’s also told us that Mama Quick has written the recipe for Red down only once.', lost: 'You had to turn back, but Fuse is alive. Let’s try it again.' },
      { job: 'package', on: 'mirrors', what: 'THE RECIPE', title: 'TAKE THE RECIPE FOR RED', ask: 'Mama Quick is sending the only copy of the recipe to Noon, so that they can start a second kitchen there. Pick it up on the road, bring it over the line, and don’t come last.', won: 'So this is the recipe. It’s a single page, and she wrote it on the back of a hospital form.', lost: 'They’ve still got the recipe, and they’ll move it again soon.' },
      { job: 'duel', on: 'quarry', mark: 'quick', title: 'RACE MAMA QUICK', ask: 'Mama Quick knows we’ve got the recipe, and she wants to race you for it, just the two of you. If you win, she closes the kitchen. She’s done a lot of harm, but she keeps her word.', won: 'You beat her, so now she has to close the kitchen. Come and see me in Kampong, and we’ll decide what happens to the recipe.', lost: 'She won, and she laughed about it. She’ll race you again whenever you like, because she never sleeps.' },
    ],
    fork: { at: 2, name: 'THE LAST DELIVERY', text: 'Fuse is asleep, so we can talk. Since you stopped those crates, three hundred people in and around Neo-City have run out of Red. If they all stop at once, some of their hearts will stop too. I’ve seen that happen. Mama Quick wants to send one last delivery, so that they can come off it slowly. But I know her, and some of it will go to people who’ve never tried it. If you agree, I’ll make sure that nobody stops it. What should we do?',
      opts: [
        { label: 'Let the last delivery through.', say: 'All right, I’ll tell them. I hope we’re doing this for those people, and not so that we can sleep better.', then: 'Nobody in Neo-City died. But some of that delivery went to people who’d never tried Red, and two hundred of them started on it this month. One is a girl of fourteen.', trust: ['neon'], lose: ['kampong'] },
        { label: 'No. Nothing gets through.', say: 'I thought you’d say that, and I’d probably have said it too. I’ll go to Neo-City and sit with some of them.', then: 'Eleven people died in Neo-City in the first week, and I knew four of them. The others are over the worst, and they’re eating again. They don’t talk to me, though.', trust: ['kampong'], lose: ['neon'] },
      ] },
    choice: 'The kitchen’s closed, and this is the only copy of the recipe. I want to burn it, so that nobody can make Red again. The doctor who treated Fuse wants it, because a tiny dose keeps people alive during an operation, and without it she loses one in three. And Mama Quick says that she’s the only one who can make it safely. You won it, so you decide.',
    plea: ['What does Mama Quick say?', 'She said: “I once had forty people in an ambulance made for two, and I’d been awake for three days. Thirty-one of them are alive because of Red. I know how many it has killed since, and I count those as well. Burn it if you like, but then you’ll have to tell the next forty.”'],
    lead: { name: 'MAMA QUICK', role: 'used to lead the Redline', look: L(0xc8c0b4, 0xb3242a, 0x8a8478, { head: 'bare', mask: 'none', grey: true, coat: true, build: [1, 1.02] }), text: 'I haven’t slept for six years. Juno won’t look at me, although I taught her to drive. I lost the race and I’d promised to stop, so I’ve stopped. What happens to me now is up to you.',
      kill: { say: 'She asked for a minute and took her own pulse, counting out loud. Then she nodded, and you shot her. Juno did not watch. “I thought I’d feel better,” she says.', then: 'I found her ambulance. She’d written down every patient, with the names of their children. I’m glad that it’s over, but I can’t be glad that she’s dead.', later: 'Two people in Neo-City have died after taking too much Red. Mama Quick was the only one who knew how to bring them back.', lose: ['neon'] },
      spare: { say: '“You’re letting me go?” She waits to see whether you mean it. Then she leaves quickly, with one hand on the wall to steady herself. Juno says nothing for a long time.', then: 'I don’t know where she went. I look for her in every crowd, and I don’t know what I’d say to her.', later: 'There is a small free hospital in an old bus outside Noon now. The woman who runs it will not say what she is called, but she has sent you this.', scrap: 70, trust: ['noon'] },
      tea: 'Mama Quick looks at the mettacap for a long time. “I’ve boiled forty thousand of these,” she says, “and I’ve never tasted one.” Then she drinks. After a while she begins to say the names of her patients, quietly, one after the other. You stay until she has finished, an hour later.',
      yes: '“You let them come off it slowly,” she says, “when it would have been easier to say no. I’d like to learn that from you. I can ride, and I can sew up wounds. Will you have me in your crew?”', no: '“You made them all stop at once,” she says, “and eleven of them died. I’m not saying it to hurt you, because I’ve done sums like that myself. But I can’t ride with you.” She is going to Neo-City, to look after the others.', noAfter: 'She works nights in Neo-City, looking after people. She sleeps again, four hours at a time. I went to see her once, but I stayed outside.',
      joined: 'I saw her on the back road with your people, and she was laughing. I had to stop and hold on to something. It’s good that she’s with you, but please don’t ask me to ride with her.' },
    ends: [
      { label: 'Burn the recipe.', say: 'Thank you. It burned like any other piece of paper. The doctor watched us do it and said nothing, and then she went back to work.', after: 'There’s no Red left anywhere now. On Tuesday the doctor lost another patient, a boy with a broken leg. She doesn’t blame you, but she told me his name.', trust: ['kampong', 'gorge'], lose: ['verde'] },
      { label: 'Give the recipe to the doctor.', say: 'She’s locked it in a cupboard, and I believe that she means well. But I was near a cupboard like that once, when I needed Red, and the lock didn’t last long.', after: 'The doctor has saved nine people with it. But last week the cupboard was open, and one bottle was gone. Fuse says that it wasn’t him, and I’m trying to believe him.', trust: ['verde', 'noon'], lose: ['kampong'] },
      { label: 'Let Quick make it, with the doctor watching her.', gone: true, say: 'So she keeps her kitchen. You’re probably right, because nobody else can make it safely. But I can’t be here when she walks in. I hope you understand that.', after: 'I hate to say it, but it works. The doses are small, and nobody new has started. They still pull up a patch of mettacaps every week, and people call her Doctor.', trust: ['neon', 'verde'], lose: ['gorge'] },
    ],
  },
  cut: {
    name: 'THE CLEARCUT', color: '#d6d2c4', dark: '#1d2418', towns: ['pinehollow', 'verde', 'lowwater'], riders: ['stump', 'kindling', 'salt', 'clean'], boss: 'ash',
    what: 'They burn everything that grows, salt the ground and sell it as clean land. Next they want to burn the great mushroom at Mothercap.',
    say: 'They want to burn everything that grows there, and then sell the land.',
    from: { name: 'HOLLIS', role: 'used to be a forester', town: 'ember', look: L(0x4a5438, 0xb08a4a, 0x5e6446, { head: 'brim', mask: 'beard', coat: true, grey: true, build: [1.04, 0.98] }) },
    hi: 'I’m Hollis. I was the forester in Pine Hollow until the Clearcut burned my forest. Now I’ve got nothing to look after.', again: 'Hello again. Can you smell smoke? I keep thinking that I can.',
    ask: [
      ['Who are the Clearcut?', 'They cut down what grows, burn the rest and put salt on the ground, so that nothing comes back. Then they sell it as clean land. People buy it, because they’re afraid of the spores.'],
      ['Who leads them?', 'Foreman Ash. He had a farm in the south, and the mushrooms grew over it in one summer, with his wife still in the house. I can understand why he hates them, but now he’s burning other people’s homes.'],
      ['What do they want?', 'They want to burn Mothercap. They think that if the big mushroom dies, all the others will die with it, and they’re probably right. But so would every town down there.'],
    ],
    offer: 'Somebody has to stop them before they reach Mothercap, and I’m too old to do it alone. I know where they work. Will you ride for me?',
    jobs: [
      { job: 'gang', on: 'valley', n: 4, things: ['chainsaw', 'chainsaws'], title: 'TAKE THEIR CHAINSAWS', ask: 'Every morning four of them ride to work between Ember Flat and Pine Hollow, with chainsaws on their backs. Take out all four before the finish. Without saws they can’t cut anything down.', won: 'You’ve got all four. Nobody has made saws like these for sixty years, so they’ll lose a month.', lost: 'They’ve still got some of the saws. I can hear them from here. Try again.' },
      { job: 'package', on: 'firebreak', what: 'THE SEED BOX', title: 'SAVE THE SEED BOX', ask: 'I hid a box of seeds before they burned Pine Hollow, with pine, oak and everything else. They’ve found it, and they want to burn it at Highcliff. Pick it up on the road, bring it over the line, and don’t come last.', won: 'There’s a whole forest in that box. It needs a hundred years to grow, but now it can start. Thank you.', lost: 'They’ve still got the box, but they haven’t burned it yet. There’s time for another try.' },
      { job: 'thief', on: 'mangrove', mark: 'stump', title: 'STOP STUMP', ask: 'Stump draws their maps, and the next one will show us where they’re going. He’s in a race on the mangrove road. Take him out before the finish, so that we can get it.', won: 'Look at this. He’s drawn a straight line from Isla Verde to Mothercap, with a date on it, and it’s next month.', lost: 'He got away with the map. He often rides that way, so you can try again.' },
      { job: 'guest', on: 'canal', guest: 'loam', title: 'BRING BROTHER LOAM SOUTH', ask: 'Brother Loam knows how to heal the ground after they’ve salted it. The people in Low Water need him before the Clearcut arrive. The Clearcut know that he’s coming, so stay close to him, and get him there alive.', won: 'He’s arrived, and he’s already working in the mud. Low Water is going to fight, so there’s one town more on our side than last week.', lost: 'He isn’t hurt, but he had to turn back. Could you try once more?' },
      { job: 'gang', on: 'sporewood', n: 5, boss: true, title: 'HOLD THE LAST ROAD', ask: 'They’re coming. Foreman Ash and four others are on the last road before Mothercap, with enough fuel to burn all of it. Take out all five of them before the finish. If they get there, nobody can stop the fire.', won: 'Mothercap is still standing, and you’ve beaten the Clearcut. They’ve brought Ash to me. Come to Ember Flat, and we’ll decide what happens to him.', lost: 'Mothercap is only still there because the wind turned. They’ll try again, and so must we.' },
    ],
    fork: { at: 3, name: 'THE STRIP OF WOOD', text: 'There’s something about that map I haven’t told you. The mushroom wood is growing north, towards Low Water. It’s already inside the school, and three children there can’t breathe properly. If we burn a strip a kilometre wide ourselves, it’ll stop the wood, and it’ll stop Ash’s machines as well. But the strip is alive. Some people went into the wood and stayed, and now they’re part of it. They would burn too. I’ve looked after forests all my life, and I don’t know what to do.',
      opts: [
        { label: 'Burn the strip.', say: 'Then I’ll light it myself, because I don’t want anybody else to have to. Please don’t come and watch.', then: 'The fire stopped the wood, and the children in Low Water can breathe again. While the strip burned I heard a lot of people humming in there. Then it stopped.', trust: ['lowwater'], lose: ['mothercap'] },
        { label: 'Leave the wood alone.', say: 'All right. I’ll tell Low Water to move the school. They’ll ask me why, and I don’t know yet what I’ll say.', then: 'The wood has taken the school and five houses, and one of the three children has died. Her father walked into the wood the next day. He says that she’s in there, and he sounds happy.', trust: ['mothercap'], lose: ['lowwater'] },
      ] },
    choice: 'Ash is sitting over there. He says that he only ever wanted to burn one house, and that’s his own. His wife is still inside. For six years he’s heard her breathing through the wall, and he wants it to end. The people in the wood say that she’s one of them now and that she isn’t in any pain, but nobody can ask her. You stopped him, so they’ll all listen to you.',
    plea: ['What does Ash say?', 'He said: “They’ll tell you that she’s happy in there. But she didn’t like crowds. She didn’t even like the neighbours. If it was your wife in that house, whose word would you take?”'],
    lead: { name: 'FOREMAN ASH', role: 'used to lead the Clearcut', look: L(0x5a584c, 0xd6d2c4, 0x6e6a58, { head: 'bare', mask: 'beard', build: [1.18, 1.1] }), text: 'So I’ve lost. I burned nine villages, in case you’re counting, and the old man over there lived in one of them. I won’t argue with you about it. Tell me what you’re going to do with me.',
      kill: { say: 'You shot him outside, on the salted ground. He had asked for that, because he did not want to feed anything. Hollis buried him all the same, and planted a pine on the grave.', then: 'I planted a pine on his grave, and it’s the only one that’s growing well. I don’t know what to think about that.', later: 'Some people were only in the Clearcut because Ash fed them. Now that he is dead, they came to Pine Hollow at night and took the winter food.', lose: ['pinehollow'] },
      spare: { say: 'He picks up his hat and finds nothing to say. Then he walks out by the south gate, and Hollis watches him until he is out of sight. “I hope you’re right about him,” he says.', then: 'He went south. I look for smoke in the sky every morning, but I did that before as well.', later: 'There has been a fire near Mothercap, and Ash was seen there. Some say that he lit it, and some that he carried children out of it. Everybody who knew for certain is dead.', lose: ['mothercap'] },
      tea: 'Ash refuses, because it was mushrooms that killed his wife. Then he changes his mind, and drinks it standing up. For a long time nothing happens. At last he turns his head, as if somebody had called him from the next room.',
      yes: '“She isn’t in the house any more,” he says. “She’s everywhere, and she’s angry with me about the lavender.” He laughs, and it seems to hurt him. “I’ve burned a lot of land, and I ought to go and look at it. Can I ride with you?”', no: '“She’s awake,” he says. “She’s been awake the whole time, and she heard everything I said through that wall.” He puts the cup down very carefully. He is going home, to sit with her.', noAfter: 'He’s moved back into the house, and I took him some bread. There’s a small brown patch on his neck now. He says that it doesn’t itch.',
      joined: 'I hear that he rides with you. He burned my house down, you know. He’s written me a letter about it, and it’s a good letter, but I haven’t answered it yet.' },
    ends: [
      { label: 'Let him burn his house.', say: 'I went there with him, and the house was gone in ten minutes. He kept his hand on the wall until it was too hot. I don’t know if it was right, but he slept that night, for the first time in years. He’s over there now, and he wants to know what you’ll do with him.', after: 'We’ve planted trees where the house was. The people in the wood won’t speak to us any more. They say that his wife was just learning to sing.', trust: ['pinehollow', 'ember'], lose: ['mothercap'] },
      { label: 'No. Nobody touches that house.', say: 'I’ve told him. He nodded, and asked if somebody could at least open a window for her. I didn’t know what to say. He’s over there, waiting to hear what you’ll do with him.', after: 'The house is still breathing. I walk past it on my way to work, and I’ve started to say good morning to it. I don’t know who hears me.', trust: ['mothercap', 'verde'], lose: ['pinehollow'] },
      { label: 'Send him away, and sell his machines.', gone: true, say: 'Then the house stays as it is. Here’s your share for the machines. He asked me where he should go, and I told him to go west.', after: 'I had a letter from him. He’s got a new crew in the west, a small one. The house is still breathing. When I have to go past it, I walk quickly.', scrap: 220, trust: ['lowwater'], lose: ['ember'] },
    ],
  },
  toll: {
    name: 'THE TOLL KINGS', color: '#2f5f96', dark: '#0c1420', towns: ['highcliff', 'gullport'], riders: ['change', 'twice', 'bailiff', 'receipt'], boss: 'tally',
    what: 'They close roads and make people pay to use them. Riders who do not pay are pushed off the road.',
    say: 'They used to take a toll on every road to that town, and they want it back.',
    from: { name: 'MRS. CHANGE', role: 'kept the books of the Toll Kings', town: 'brine', look: L(0x34405a, 0xc09a40, 0x4c5468, { head: 'bare', mask: 'none', grey: true, coat: true, build: [0.96, 1.02] }) },
    hi: 'I’m Mrs. Change. If you came by the Highcliff road and nobody asked you for money, you were lucky.', again: 'Good morning. Did they stop you again on the way?',
    ask: [
      ['Who are the Toll Kings?', 'They were guards for the Freight Guild, at a time when the Guild still fed people. When the Guild stopped paying them, they kept the roads for themselves. Now they charge a toll, and if you don’t pay, they push you over the edge.'],
      ['Who leads them?', 'King Tally. He isn’t a real king, and his name is Dennis. He counts everything. I was married to him for nineteen years.'],
      ['Why did you leave?', 'I kept his books. One day I found a column I didn’t know, and I asked him what it was. It was the people who’d gone over the edge because they hadn’t paid. He’d written them down as savings.'],
    ],
    offer: 'I know all his tricks, because I wrote half of them down. I can’t beat him on a bike, but you can. Will you help me take his roads away from him?',
    jobs: [
      { job: 'duel', on: 'corniche', mark: 'bailiff', title: 'BEAT THE BAILIFF', ask: 'The Bailiff took my house, because I owed money to my own husband. If somebody beats him in a race, he has to cancel the debt. That’s their own rule, so finish before him.', won: 'He tore up the paper in front of everybody, and I’ve got my house back. Now let’s take something away from them.', lost: 'He won, so now I owe him even more. Don’t worry about that, and try again.' },
      { job: 'gang', on: 'cliffs', n: 3, things: ['toll box', 'toll boxes'], title: 'TAKE THE TOLL BOXES', ask: 'Three of them collect the toll on the Gullport road, and they carry it in boxes on their bikes. Take out all three before the finish, and they can’t pay their riders this month.', won: 'You’ve got all three boxes. I’ve counted the money already, because I couldn’t help it.', lost: 'They’ve still got money. They’ll be on that road again tomorrow, so try again.' },
      { job: 'package', on: 'dunecoast', what: 'THE SECOND BOOK', title: 'TAKE THE SECOND BOOK', ask: 'The Kings keep two sets of books. The second one says who paid, how much, and who went over the edge. They’re moving it along the dune road. Pick it up, bring it over the line, and don’t come last.', won: 'This is my handwriting up to page ninety, and then it’s his. Two hundred and twelve people went over the edge. I’m going to read their names out in every town.', lost: 'They’ve still got the book. Please try again, because those names matter.' },
      { job: 'team', on: 'saltpan', n: 4, title: 'RACE THEM FOR THE ROAD', ask: 'I read the names out in Gullport, and now the Kings have to do something. They’ve challenged you to a race for the whole salt road, four of theirs against you and your crew. Somebody from your side has to come first.', won: 'You won the road. In Gullport people took the barrier down with their bare hands. Dennis will have to come himself now.', lost: 'They’ve kept the road, but people have seen that you aren’t afraid of them. Challenge them again.' },
      { job: 'thief', on: 'corniche', mark: 'tally', top: 3, title: 'BRING DOWN KING TALLY', ask: 'Dennis is riding himself, with all his money on the bike, because he doesn’t trust anybody else with it. He’s heavy, and he’ll try to push you off the road. Take him out before the finish, and come in the top three yourself.', won: 'He was sitting by the road with money all round him, and nobody picked it up. Come to Brineworks when you can, and we’ll decide what happens to it, and to him.', lost: 'He got through. There’s only one road, so he’ll have to come back the same way.' },
    ],
    fork: { at: 3, name: 'THE LIST OF INFORMERS', text: 'I’ve read the second book to the end, and there’s another list in it, of people who told the Kings which of their neighbours couldn’t pay, and got a cheaper toll for it. There are thirty-four of them in and around Gullport. Some did it to feed their children. One of them informed on a woman who’s among the two hundred and twelve, and now he’s married to her sister. Tomorrow I’m going to read out the names of the dead. Should I read out this list as well?',
      opts: [
        { label: 'Read out both lists.', say: 'Then I’ll read out everything. I’ll start early, because it’ll take all day. My own name is on that list, and I wrote it there myself.', then: 'People burned two houses in Gullport that night. One belonged to a man who’d informed on a neighbour when he was sixteen. He got out, but his mother didn’t. And the dead woman’s sister knows about her husband now.', trust: ['gullport'], lose: ['brine'] },
        { label: 'Only read the names of the dead.', say: 'Then I’ll cut those pages out and keep them. I hid numbers for that man for nineteen years, and I thought that I’d finished with it.', then: 'Gullport is quiet. They’ve chosen a man to run the town, and everybody likes him. He’s on that list three times, and I shook his hand.', trust: ['brine'], lose: ['gullport'] },
      ] },
    choice: 'This is the money he took in eleven years. I could give it back to the people who paid it. But nobody’s repaired the cliff road since his guards left, and last week two people went over the edge without being pushed. The money would pay for a wall there, and for somebody honest to collect a small toll for it. And Gullport doesn’t care about the money. They want Dennis. There won’t be a trial. They’ll take him up to the edge.',
    plea: ['What does Dennis say?', 'He said: “It’s two hundred and twelve people in eleven years. In the three years before me it was nine hundred, because there were raiders at every bend, and I got rid of them. You can hate the way I did it, dear, but you added up the numbers. So tell people the other number too.” I’ve checked it, and it’s true.'],
    lead: { name: 'KING TALLY', role: 'used to lead the Toll Kings', look: L(0x24364e, 0xc09a40, 0x3a4658, { head: 'bare', mask: 'beard', build: [1.2, 1.24] }), text: 'I’m called Dennis. By my own rules you owe me for a motorbike and a pair of trousers, but I don’t suppose you’ll pay. She won’t look over here. Nineteen years, and she still folds my shirts the way I like them. So what’s it going to cost me?',
      kill: { say: 'He counted down for you, to make it easier, and at two you shot him. Mrs. Change has written the time in her book. She pressed so hard that the pen went through the page.', then: 'That makes two hundred and thirteen. I thought about it all night, and then I put him on the list with the others.', later: 'The raiders have heard that Tally is dead, and they are back on the cliff road. Nobody in Highcliff goes out after dark now.', lose: ['highcliff'] },
      spare: { say: '“And I don’t have to pay for it?” he says. “You can’t do that. People will talk.” He gets on the nearest bike and rides off. “That was my bike,” says Mrs. Change.', then: 'He sent my bike back, washed, with an invoice for the washing. I’ve paid it, and I don’t know why.', later: 'At a bend a man stopped you, very politely, and charged you a toll. It was Tally. He gave you a receipt, and warned you about the raiders who were waiting behind the next bend.', scrap: -30 },
      tea: '“What does it cost?” he asks. You tell him that it is free, and that worries him more than a gun would. He drinks it. After a few minutes he starts to count out loud, and at two hundred and twelve he stops, because he can see them.',
      yes: '“You had everything read out,” he says. “All the names, hers as well. I’d have sold you that list, and I’ve never met anybody who wanted the whole of it.” He wipes his face. “I’m big, and I’m slow to move. Let me ride in front of somebody who needs it.”', no: '“You kept some of the names back,” he says. “You wanted to be kind. I had a kind reason as well, the first time.” He is not angry. He is going to walk to Gullport alone, and tell them who he is.', noAfter: 'He knocked on the door of everybody on that list. Some of them hit him, and one gave him soup. He sweeps the harbour now, although nobody told him to.',
      joined: 'Dennis writes to me from the road. He’s started a list of people he’s let past without paying, and he wants me to check the addition.' },
    ends: [
      { label: 'Give the money back.', say: 'I’ll start with the families of the dead. It’ll take me until winter. There’ll be nothing left for a wall, so I’ll put up a sign at the bend.', after: 'I’ve got to page sixty. One man cried because he got eleven rivets back. Three more people have gone over at the bend, and I’m writing them down in a new book, just as he did.', trust: ['brine', 'highcliff'], lose: ['ember'] },
      { label: 'Build the wall, and keep a small toll.', say: 'Then it’ll be an honest toll. I’ll keep the books, and anybody can read them. Somebody has already called me Queen, and I didn’t like it.', after: 'Nobody’s gone over the edge since the wall went up. Yesterday a family turned round at the gate because they were one rivet short, and I let them through. I had to write it down as something, so I wrote savings.', trust: ['highcliff', 'ember'], lose: ['gullport'] },
      { label: 'Hand Dennis over to Gullport.', gone: true, say: 'All right. I’ll walk up with him, because after nineteen years somebody should. You can have what’s in his bags. I don’t want to count it.', after: 'He asked how many had come, so that he could count them. There were forty-one. Gullport says that it feels better now, but when I went back on Sunday nobody looked at me. The raiders are on the cliff road again.', scrap: 220, trust: ['gullport'], lose: ['highcliff'] },
    ],
  },
};
export const IDS = Object.keys(POWERS), STAKE = 40;
// what the three of them had in common. You hear one more line of it each time
export const LETTERS = [
  'There’s one more thing. We found a letter among the things they left behind. It’s typed, and there’s no name on it: “Too many people are using the roads in your area. Please bring the number down. You will be paid.”',
  'They had a letter too, with the same words as the other one and on the same paper. This one has an address at the top, a head office in the south.',
  'They had that letter as well, so all three of them got it. It comes from Bitomer, where nobody has worked for sixty years. So a machine typed it. Somebody once told it to keep costs down, and it’s decided that we’re the costs.',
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
  if (k.job === 'team') return { ...c, pos: 1, team: true, goal: 'Come first, you or one of your crew' };
  return { ...c, wild: team(P, s, 2), goal: PACK };
}
// their banner over a town: beat four of them on any road that touches it
export function raid(s, town, road, at = s.location) {
  const id = heldBy(s, town), P = id && POWERS[id]; if (!P || owedAt(s, town)) return null; const T = SETTLEMENTS[town].name, who = team(P, s, 4); if (who.length < 4) who.push(P.boss);
  return { type: 'milkrun', pos: 1, team: true, road, foes: who, raid: town, banner: id, reward: 120, xp: 170, title: `${T}: THE BANNER RACE`, goal: 'Come first, you or one of your crew',
    desc: `${P.name} fly their banner over ${T}. ${at === town ? 'Four of them race you out of town.' : 'Four of them race you to the gate.'} If you or one of your riders comes first, the way to the banner is open. They will not take it down themselves, so after the race you have to fight for it on foot. ${SWEEP_TEXT}` };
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
  return { type: 'milkrun', pos: 1, team: true, road, foes: who, banner: id, stake: Math.min(STAKE, s.scrap), reward: 220, xp: 200, title: `${P.name} CHALLENGE YOUR CREW`, goal: 'Come first, you or one of your crew',
    desc: `They say that your crew is slow, and they want to prove it. Four of them race against you and yours. If one of your side comes first, they pay you. If not, you pay them ${rivets(Math.min(STAKE, s.scrap))}. ${SWEEP_TEXT}` };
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
// what you do with them: kill, let go, or drink a mettacap together. Who comes along after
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
  red: { hi: 'You look tired. We never sleep. Want to race us?', again: 'You again. I’ve been awake the whole time.', look: L(0x2a1a1c, 0xb3242a, 0x4a2a2c, { head: 'bare', mask: 'gas', build: [0.9, 0.9] }), role: 'has not slept this week' },
  cut: { hi: 'There used to be a tree there. We cleared it away.', again: 'It’s much tidier now, isn’t it?', look: L(0xb8b4a6, 0x5a6a40, 0x8a8878, { head: 'cap', mask: 'gas', build: [1.08, 1.04] }), role: 'smells of petrol' },
  toll: { hi: 'You can stand here for one minute without paying.', again: 'You still owe us for the last time.', look: L(0x24364e, 0xc09a40, 0x3a4658, { head: 'cap', mask: 'beard', coat: true, build: [1.1, 1.08] }), role: 'collects the toll' },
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
