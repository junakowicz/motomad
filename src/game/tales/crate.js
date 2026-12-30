// THE WRONG CRATE. Three stages and an end, to show how it is done and to try things out on. Nobody in the game asks you for
// it (`example`): it is only in the sandbox. What every word means is in index.js.
export default {
  id: 'crate', example: true, name: 'THE WRONG CRATE', town: 'ember', by: 'moth', when: 'legs>1',
  short: 'Moth has the wrong crate, and Brineworks has the right one.',
  ask: 'Somebody has sent me the wrong crate. This one’s full of other people’s letters, and mine’s in Brineworks. Could you take it down there and bring mine back? It isn’t far. But somebody else is asking about those letters as well.',
  yes: 'I’ll do it.', no: 'Not today.', start: 'there',
  pay: { scrap: 20, xp: 150 },
  stages: {
    there: { ride: 'riviera', goal: 'Take the letters to Brineworks.', won: { to: 'pier', text: 'The crate’s still on the bike, and nobody has opened it.' } },
    pier: { title: 'SOMEBODY WANTS THE LETTERS', text: 'Some people are standing between you and Gills’ door. “That’s our crate,” they say. It isn’t, and they know it.',
      fight: { cloth: 'sand', arms: 'irons', how: 'line', ground: 'strewn', most: 4, scene: 'cart' }, say: 'It’s for Gills.',
      won: { to: 'home', text: 'They leave. Gills opens the door, and has the other crate ready.', set: 'letters' }, lost: { to: 'home', text: 'They take the letters and go. Gills gives you Moth’s crate anyway.' },
      opts: [{ label: 'Give them the crate.', to: 'home', text: 'They carry it off between them. Gills gives you Moth’s crate, and doesn’t say much.' }] },
    home: { ride: 'riviera', text: 'Now it’s only Moth’s own crate, back to Ember Flat.', goal: 'Bring Moth’s crate home, in the first ten.', as: 'race', top: 10, won: [{ if: 'letters', to: 'good' }, { to: 'poor' }] },
    good: { end: 'letters', title: 'THE RIGHT CRATE', text: '“And the letters got there? All of them?” Moth is pleased. “Some of those people have been waiting for years.”' },
    poor: { end: 'crate', title: 'THE RIGHT CRATE', text: 'Moth opens the crate and counts. “That’s all of it. It’s a pity about the letters.”', pay: 0.5 },
  },
  failed: 'Moth will have to write to all those people herself.', quit: 'You leave the crate with the next cart. Moth will get it some day.',
  after: { letters: 'Two of them wrote back, you know. They send their regards.', crate: 'I still think about those letters.' },
};
