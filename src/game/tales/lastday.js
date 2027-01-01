// TEMP'S LAST DAY. She's been leaving for nine years. Nobody will stop her by force. They'll just keep turning up with very good reasons.
const GREY = (o) => ({ who: 'm', stars: 4, rider: 0x7c8084, suit: 'combat', lid: 'riot', scarf: 0x3a4654, bike: 'regent', gun: 'smg', plate: 2, paint: [0x7c8084, 0xc8ccd0], ...o });
export default {
  id: 'lastday', name: 'TEMP’S LAST DAY', town: 'bitomer', by: 'temp', when: 'legs>18',
  short: 'Temp came to Bitomer for two weeks, nine years ago. Bring her to her sister in Low Water.',
  bring: 'Why have you got your coat on?',
  ask: 'I’m leaving today. I know, I always say that, but I’ve never had somebody outside with the engine running. My sister lives in Low Water, three roads from here. The office will send people after us. They won’t use force, I think, but they’ll have very good reasons. Will you take me, and not stop, whatever they say?',
  yes: 'I’ll take you there.', no: 'Not today.', start: 'pulse', with: { guest: 'temp' },
  riders: {
    temp: { name: 'TEMP', tag: 'LEAVING AFTER NINE YEARS', who: 'w', build: { tall: 0.97, waist: [0.9, 0.9] }, rider: 0x5a6a7a, suit: 'jacket', lid: 'open', skin: 0xb98a6c, braid: 0x4a3020, scarf: 0xb86a4a, bike: 'mx250', paint: [0x5a6a7a, 0xd8d0c0], stars: 2, says: ['Don’t look round. They’re waving.', 'Is it always this windy out here?'] },
    payroll: GREY({ name: 'PAYROLL', tag: 'HAS A QUESTION ABOUT FORM 2C', who: 'w', braid: 0x2a2018 }), facilities: GREY({ name: 'FACILITIES', tag: 'HAS FOUND TEMP’S UMBRELLA', build: { tall: 1.08, shoulder: 1.1 }, gun: 'scatter', bike: 'bob' }),
    training: GREY({ name: 'TRAINING', tag: 'HAS A ONE-HOUR COURSE FOR TEMP', build: { tall: 0.98 }, gun: 'pistol' }), catering: GREY({ name: 'CATERING', tag: 'HAS A CAKE FOR TEMP', who: 'w', build: { tall: 0.95, waist: [1.05, 1.05] }, scarf: 0xb08a5a }),
  },
  pay: { scrap: 220, xp: 1600, relic: 'gun:twoweeks' },
  stages: {
    pulse: { ride: 'pulse', as: 'escort', foes: ['payroll', 'facilities', 'training', 'catering'], goal: 'Bring Temp to Marrow. Four people from the office are after her.', brief: 'They are very polite, but they are armed.', won: 'chair' },
    chair: { title: 'THE EXIT INTERVIEW', text: 'People in grey from the office have put up a table outside the gate of Marrow. “It’s only a short interview, because you’re leaving,” one of them says. “It takes about six years.” They have brought a chair for Temp, and she is already looking at it.',
      left: 'You get away from the table, and Temp already has her engine running.', fight: { cloth: 'sky', arms: 'close', how: 'line', ground: 'open', least: 2, most: 5 }, say: 'She hasn’t got time.',
      won: { to: 'run', text: 'They leave. Temp folds the chair up and leans it against the wall, so that nobody falls over it.' }, lost: { to: 'run', text: 'You wake up in the chair. They are asking you question nine, but Temp already has the engine running.' },
      opts: [{ label: 'What if she hands in her notice in writing?', to: 'form', set: 'notice', text: 'They look at each other. “Nobody’s ever done that,” one of them says. “It would need the stamp, and the stamp’s in Tomorrow.”' }] },
    // she keeps running
    run: { ride: 'draft', as: 'escort', foes: ['payroll', 'facilities', 'training', 'catering'], goal: 'Bring Temp to Tomorrow. The four from the office are still after her.', text: '“I nearly sat down on that chair,” says Temp. “If I ever do sit down, just start the engine. I’ll get up again when I hear it.”', won: 'window' },
    window: { title: 'A DESK BY THE WINDOW', text: 'The people in grey have got to Tomorrow before you. On the lawn stands a desk, with a window in a frame behind it. Temp asked for one like that nine years ago. “It’s got a view,” they say, and she has not said anything for a minute.',
      left: 'You get away from them. Temp looks at the window once more, and then she gets on her bike.', fight: { cloth: 'sky', arms: 'mixed', how: 'cover', ground: 'strewn', least: 3, most: 6 }, say: 'Go home, and leave her alone.',
      won: { to: 'away', text: 'They leave. “It was a nice window,” says Temp, but she does not look back at it.' }, lost: { to: 'away', text: 'They are still holding you on the ground when Temp gets on her bike. “I’m going,” she says, “with you or without you. Come on!”' },
      opts: [{ label: 'Temp, what do you want?', to: 'calm', text: 'Temp looks through the window and sees a hedge. “I don’t want that,” she says. “Thank you, though.” The people in grey do not know what to say.' }] },
    away: { ride: 'model', as: 'escort', foes: ['payroll', 'facilities', 'training', 'catering'], goal: 'Bring Temp to her sister in Low Water.', brief: 'It is the last road. All four are after her once more.', won: 'gone' },
    // she does it properly
    form: { ride: 'draft', as: 'escort', foes: ['G. CHICANE', 'B. WOBBLE'], goal: 'Bring Temp to Tomorrow, where the stamp is kept.', text: 'The people in grey have gone home to look for the right form. Temp writes her notice on the back of a menu. She has to start four times, because she keeps thanking them.', won: 'stamp' },
    stamp: { title: 'THE STAMP', text: 'The office in Tomorrow has been shut for sixty years, and some people are just clearing it out. They already have the desk and the lamp, and the stamp is in one of the drawers. “We found it, so it’s ours,” they say.',
      left: 'You get away from them. While they were busy with you, Temp found the stamp, and her notice now says ACCEPTED.', fight: { cloth: 'dust', arms: 'pistols', how: 'busy', ground: 'strewn', least: 2, most: 6 }, say: 'We only need the stamp.',
      won: { to: 'calm', text: 'Temp breathes on the stamp and presses it onto her notice with both hands. It says ACCEPTED.' }, lost: { to: 'calm', text: 'While they are busy with you, Temp goes through the drawers and finds the stamp. Her notice now says ACCEPTED.' } },
    calm: { ride: 'model', as: 'escort', foes: ['B. WOBBLE'], goal: 'Bring Temp to her sister in Low Water.', text: 'Nobody in grey is following you any more, although Temp still looks round a few times. “It’s so quiet,” she says.', won: [{ if: 'notice', to: 'paper' }, { to: 'gone' }] },
    gone: { end: 'gone', title: 'TEMP’S SISTER', text: 'Her sister opens the door and looks at Temp for a while. “You said two weeks,” she says. Then neither of them says anything for quite some time. In the evening Temp gives you the time clock from the ninth floor in Bitomer. She has had it under her coat the whole way.' },
    paper: { end: 'notice', title: 'NOTICE ACCEPTED', text: 'Her sister opens the door and looks at Temp for a while. “You said two weeks,” she says. Temp shows her the stamped notice, and they pin it up over the stove. The office has given Temp the time clock from the ninth floor as a leaving present, and she wants you to have it.' },
  },
  failed: 'Temp is back at her desk. There was a warm meal, she says, and somebody needed her help. She will try again on Friday.', quit: 'You bring Temp back to the door in Bitomer. “It’s all right,” she says. “I’ll go on Friday.”',
  after: { gone: { temp: 'I don’t work here any more! I only came back for my mug. My sister’s outside with the engine running, and I told her two minutes.', manifest: 'Temp and her sister live in the green container by the water. You can hear them laughing from here.' }, notice: { temp: 'I’m only a visitor now! I sign in, have a coffee with them and sign out again. I like the signing out.', manifest: 'Temp has asked me for a job. Two weeks to begin with, she said, and then she laughed until she had to sit down.' } },
};
