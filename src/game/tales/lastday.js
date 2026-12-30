// TEMP'S LAST DAY. She's been leaving for nine years. Nobody will stop her by force. They'll just keep turning up with very good reasons.
const GREY = (o) => ({ who: 'm', stars: 4, rider: 0x7c8084, suit: 'combat', lid: 'riot', scarf: 0x3a4654, bike: 'regent', gun: 'smg', plate: 2, paint: [0x7c8084, 0xc8ccd0], ...o });
export default {
  id: 'lastday', name: 'TEMP’S LAST DAY', town: 'bitomer', by: 'temp', when: 'legs>18',
  short: 'Temp came to Bitomer for two weeks, nine years ago. Today she’s leaving, and she’d like a lift.',
  bring: 'Why have you got your coat on?',
  ask: 'I’m leaving today. I know, I always say that, but I’ve never had somebody outside with the engine running. My sister’s in Low Water, and that’s three roads. Nobody will try to stop us by force, I think. They’ll just have very good reasons. Could you not stop, whatever they say?',
  yes: 'Get your coat.', no: 'Maybe on Friday.', start: 'pulse', with: { guest: 'temp' },
  riders: {
    temp: { name: 'TEMP', tag: 'HERE FOR TWO WEEKS', who: 'w', build: { tall: 0.97, waist: [0.9, 0.9] }, rider: 0x5a6a7a, suit: 'jacket', lid: 'open', skin: 0xb98a6c, braid: 0x4a3020, scarf: 0xb86a4a, bike: 'mx250', paint: [0x5a6a7a, 0xd8d0c0], stars: 2, says: ['Don’t look round. They wave.', 'Is it always this windy out here?'] },
    payroll: GREY({ name: 'PAYROLL', tag: 'HAS A QUESTION ABOUT 2C', who: 'w', braid: 0x2a2018 }), facilities: GREY({ name: 'FACILITIES', tag: 'FOUND YOUR UMBRELLA', build: { tall: 1.08, shoulder: 1.1 }, gun: 'scatter', bike: 'bob' }),
    training: GREY({ name: 'TRAINING', tag: 'IT’S ONLY AN HOUR', build: { tall: 0.98 }, gun: 'pistol' }), catering: GREY({ name: 'CATERING', tag: 'THERE’S CAKE', who: 'w', build: { tall: 0.95, waist: [1.05, 1.05] }, scarf: 0xb08a5a }),
  },
  pay: { scrap: 220, xp: 1600, relic: 'gun:twoweeks' },
  stages: {
    pulse: { ride: 'pulse', as: 'escort', foes: ['payroll', 'facilities', 'training', 'catering'], goal: 'Bring Temp to Marrow. Don’t stop, whatever they say.', brief: 'They’re very polite, and they’re armed.', won: 'chair' },
    chair: { title: 'A SHORT INTERVIEW', text: 'Some people in grey have put up a table outside the gate of Marrow. “It’s only a short interview, because you’re leaving,” one of them says. “It takes about six years.” There’s a chair for Temp, and she’s already looking at it.',
      fight: { cloth: 'sky', arms: 'close', how: 'line', ground: 'open', least: 2, most: 5 }, say: 'She’s busy.',
      won: { to: 'run', text: 'Temp folds the chair up and leans it against the wall, so that nobody falls over it.' }, lost: { to: 'run', text: 'You wake up in the chair. They’re on question nine, and Temp has got the engine running.' },
      opts: [{ label: 'What if she tells you in writing?', to: 'form', set: 'notice', text: 'They look at each other. “Nobody ever has,” one of them says. “It’d need the stamp. The stamp’s in Tomorrow.”' }] },
    // she keeps running
    run: { ride: 'draft', as: 'escort', foes: ['payroll', 'facilities', 'training', 'catering'], goal: 'Bring Temp to Tomorrow. They’re still behind you.', text: '“Did you see that chair?” Temp says. “I nearly sat down. If I ever do sit down, just start the engine. I’ll get up again when I hear it.”', won: 'window' },
    window: { title: 'THE DESK BY THE WINDOW', text: 'They’ve been quicker than you. There’s a desk on the lawn in Tomorrow, and a window is standing behind it in a frame. “It’s got a view,” they say. She asked for one nine years ago. Temp hasn’t said anything for a minute.',
      fight: { cloth: 'sky', arms: 'mixed', how: 'cover', ground: 'strewn', least: 3, most: 6 }, say: 'Leave the window and go home.',
      won: { to: 'away', text: '“It was a nice window,” Temp says. She doesn’t look back at it, though.' }, lost: { to: 'away', text: 'They’ve got you on the ground, and Temp gets on her bike. “I’m going,” she says. “With you or without you. Come on!”' },
      opts: [{ label: 'Temp, what do you want?', to: 'calm', text: 'She goes and looks through it. There’s a hedge behind it. “Not that,” she says. “Thank you, though.” They don’t know what to say.' }] },
    away: { ride: 'model', as: 'escort', foes: ['payroll', 'facilities', 'training', 'catering'], goal: 'Bring Temp to her sister in Low Water.', brief: 'It’s the last road, and they know it.', won: 'gone' },
    // she does it properly
    form: { ride: 'draft', as: 'escort', foes: ['G. CHICANE', 'B. WOBBLE'], goal: 'Bring Temp to Tomorrow, where the stamp is.', text: 'They’ve gone home to look for the right form. Temp writes her notice on the back of a menu. It takes her four goes, because she keeps thanking them.', won: 'stamp' },
    stamp: { title: 'THE STAMP', text: 'The office in Tomorrow has been shut for sixty years, and somebody is just carrying it out. They’ve already got the desk and the lamp, and the stamp’s in one of the drawers. “Finders keepers,” they say.',
      fight: { cloth: 'dust', arms: 'pistols', how: 'busy', ground: 'strewn', least: 2, most: 6 }, say: 'We only need one drawer.',
      won: { to: 'calm', text: 'Temp breathes on the stamp, and then she presses it down with both hands. It says ACCEPTED.' }, lost: { to: 'calm', text: 'While they’re busy with you, Temp goes through the drawers. She holds the paper up. It says ACCEPTED.' } },
    calm: { ride: 'model', as: 'escort', foes: ['B. WOBBLE'], goal: 'Bring Temp to her sister in Low Water.', text: 'Nobody in grey is behind you. Temp looks round a few times all the same. “It’s so quiet,” she says.', won: [{ if: 'notice', to: 'paper' }, { to: 'gone' }] },
    gone: { end: 'gone', title: 'TWO WEEKS', text: 'Her sister opens the door and looks at her for a while. “You said two weeks,” she says. Then nobody says anything, for quite some time. In the evening Temp gives you the time clock from the ninth floor. She’d had it under her coat the whole way.' },
    paper: { end: 'notice', title: 'ACCEPTED', text: 'Her sister opens the door and looks at her for a while. “You said two weeks,” she says. Temp shows her the paper, and they pin it up over the stove. The time clock from the ninth floor came with it, as a leaving present. Temp wants you to have it.' },
  },
  failed: 'Temp’s back at her desk. There was a warm meal, she says, and somebody who needed help. She’ll try again on Friday.', quit: 'You bring Temp back to the door. “It’s all right,” she says. “I’ll go on Friday.”',
  after: { gone: { temp: 'I don’t work here! I only came back for my mug. My sister’s outside with the engine running, and I told her two minutes.', manifest: 'Temp and her sister have the green container by the water. You can hear them laughing from here.' }, notice: { temp: 'I’m a visitor! I sign in, I have a coffee with them, and then I sign out again. I like the signing out.', manifest: 'Temp has asked me for a job. Two weeks to begin with, she said, and then she laughed until she had to sit down.' } },
};
