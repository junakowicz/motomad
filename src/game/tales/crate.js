// THE WRONG CRATE. Three stages and an end, to show how it is done and to try things out on. Nobody in the game asks you for
// it (`example`): it is only in the sandbox. What every word means is in index.js.
export default {
  id: 'crate', example: true, name: 'THE WRONG CRATE', town: 'ember', by: 'moth', when: 'legs>1',
  short: 'Moth was sent the wrong crate. Take it to Brineworks and bring hers back.',
  ask: 'I’ve been sent the wrong crate. It’s full of other people’s letters, and mine has gone to Gills in Brineworks. Would you take this one there and bring me mine? It’s one road there and one back. Be careful, because other people have asked about those letters.',
  yes: 'I’ll do it.', no: 'Not today.', start: 'there',
  pay: { scrap: 20, xp: 150 },
  stages: {
    there: { ride: 'riviera', goal: 'Take the crate of letters to Gills in Brineworks.', won: { to: 'pier', text: 'You are in Brineworks, and all the letters are still in the crate.' } },
    pier: { title: 'THIEVES AT GILLS’ DOOR', text: 'Several people are blocking the way to Gills’ door. “That’s our crate,” they say. It is not theirs, but they want the letters.',
      left: 'You get away with the letters. Gills lets you in by the back door and gives you Moth’s crate.', fight: { cloth: 'sand', arms: 'irons', how: 'line', ground: 'strewn', most: 4, scene: 'cart' }, say: 'No. It goes to Gills.',
      won: { to: 'home', text: 'They give up and leave. Gills takes the letters and gives you Moth’s crate.', set: 'letters' }, lost: { to: 'home', text: 'They beat you and take the letters. Gills gives you Moth’s crate all the same.' },
      opts: [{ label: 'Let them have the letters.', to: 'home', text: 'They carry the letters away between them. Gills gives you Moth’s crate and hardly speaks to you.' }] },
    home: { ride: 'riviera', text: 'Now you take Moth’s own crate back to Ember Flat.', goal: 'Bring Moth’s crate to Ember Flat. Finish among the first ten.', as: 'race', top: 10, won: [{ if: 'letters', to: 'good' }, { to: 'poor' }] },
    good: { end: 'letters', title: 'THE RIGHT CRATE', text: '“Did all the letters get there?” Moth asks. You say yes, and she is pleased. “Some of those people have been waiting for years.”' },
    poor: { end: 'crate', title: 'THE RIGHT CRATE', text: 'Nothing is missing from Moth’s crate. But the letters are lost, so she pays you only half.', pay: 0.5 },
  },
  failed: 'Moth has to look for another rider to exchange the crates.', quit: 'You put the crate on the next cart. Moth will have to wait for hers.',
  after: { letters: 'Two of those people have written back. They send you their regards.', crate: 'I still think about all those lost letters.' },
};
