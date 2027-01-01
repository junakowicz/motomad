import { isRegular } from './regulars.js';

// ---------------------------------------------------------------------------
// The people with a name, as regulars.js lists them. Their gun is the best that
// people in that area have, or what they like to hit with; gen.js may give them a
// plate more, or a better mark of the same gun, and nothing else.
//
//   rough   the body (roughs.js), with suit, lid and cloth on it     arm, mark, blow, plate, stars   as in made() in gen.js
//   who     comes after the name: “One of them is Ned Candle, who …”     more   one thing to know about them
//   back    instead of both, once you have met them: “One of them is Ned Candle again.”
// ---------------------------------------------------------------------------
export const FACE = {
  // ---- 1: Ember Flat, Brineworks, Gullport
  candle: { name: 'NED CANDLE', rough: 0, suit: 'jacket', lid: 'cap', cloth: 'dust', skin: 0xb98a6c, arm: 'pistol', stars: 2, who: 'who used to guard the gate in Ember Flat', more: 'He lost the job because things went missing whenever he was on duty.', back: 'He has told the others that you are dangerous.' },
  boyle: { name: 'HESTER BOYLE', rough: 3, suit: 'hide', lid: 'open', cloth: 'rust', skin: 0xc79a7c, arm: 'iron', blow: 'machete', stars: 2, who: 'who sells skins in Brineworks', more: 'She uses a machete, because a bullet hole spoils a skin.', back: 'She has sharpened the machete since then.' },
  ferris: { name: 'OLD FERRIS', rough: 7, suit: 'jacket', lid: 'miner', cloth: 'sand', skin: 0x96694c, arm: 'pistol', stars: 3, who: 'who knows every well around Gullport', more: 'He takes money for water that belongs to everybody.', back: 'He remembers you and does not say hello.' },
  // ---- 2: Pine Hollow, Highcliff
  keel: { name: 'MARTA KEEL', rough: 5, suit: 'hide', lid: 'riot', cloth: 'moss', skin: 0xa97a5e, arm: 'smg', stars: 2, who: 'who kept the books at the sawmill in Pine Hollow', more: 'She left with the wages and bought a submachine gun with them.', back: 'She loads her gun before you are off the bike.' },
  barrow: { name: 'COLE BARROW', rough: 1, suit: 'scrap', lid: 'horn', cloth: 'coal', skin: 0x7f573b, arm: 'iron', blow: 'sledge', stars: 2, who: 'who broke stones for the road to Highcliff', more: 'The work is finished, and he has kept the sledgehammer.', back: 'He still has the sledgehammer.' },
  falk: { name: 'SIMON FALK', rough: 4, suit: 'hide', lid: 'wrap', cloth: 'bone', skin: 0x6a452e, arm: 'smg', stars: 3, who: 'who ran away from the Clearcut with one of their submachine guns', more: 'They still pay for news of him, so he does not like it when people see him.', back: 'He had hoped that you would not come this way again.' },
  // ---- 3: Isla Verde, Gorge Camp, Lastlight
  marsh: { name: 'EDITH MARSH', rough: 2, suit: 'scrap', lid: 'open', cloth: 'moss', skin: 0xb98a6c, arm: 'scatter', stars: 3, who: 'who lives in the trees near Isla Verde', more: 'She does not want strangers there, and she stops them on the road.', back: 'She says that she told you to stay away.' },
  holger: { name: 'HOLGER PITT', rough: 1, suit: 'scrap', lid: 'miner', cloth: 'rust', skin: 0xc79a7c, arm: 'scatter', stars: 3, who: 'who was in charge of blasting in Gorge Camp', more: 'A tunnel fell in because of him, and since then nobody there gives him work.', back: 'He still has no work.' },
  anselm: { name: 'ANSELM REED', rough: 7, suit: 'hide', lid: 'bucket', cloth: 'sky', skin: 0xa97a5e, arm: 'smg', mark: 2, stars: 3, who: 'who sold lamp oil in Lastlight', more: 'Half of it was water, and the town threw him out.', back: 'He asks whether you need any lamp oil.' },
  // ---- 4: Kampong, Neo-City, Oracle, Noon
  volk: { name: 'LENA VOLK', rough: 5, suit: 'combat', lid: 'riot', cloth: 'coal', skin: 0xb98a6c, arm: 'rail', stars: 4, who: 'who steals cables from the trams in Neo-City', more: 'Her rail gun needs a lot of power, and she gets that from the trams as well.', back: 'She has charged the rail gun, and you can hear it hum.' },
  amos: { name: 'BROTHER AMOS', rough: 4, suit: 'scrap', lid: 'wrap', cloth: 'bone', skin: 0x523322, arm: 'scatter', mark: 2, stars: 3, who: 'who prayed in Oracle until they sent him away', more: 'He takes guns off people and keeps the best one for himself.', back: 'He says that he has prayed for you.' },
  desh: { name: 'MIRA DESH', rough: 3, suit: 'combat', lid: 'open', cloth: 'sky', skin: 0x7f573b, arm: 'smg', mark: 2, stars: 4, who: 'who buys bikes in Kampong and does not ask where they come from', more: 'If nobody wants to sell, she takes them.', back: 'She looks at your bike first and then at you.' },
  lund: { name: 'ABEL LUND', rough: 0, suit: 'scrap', lid: 'plate', cloth: 'sand', skin: 0xc79a7c, arm: 'rail', stars: 3, who: 'who guards the mirrors at Noon', more: 'He was hired to shoot at birds.', back: 'He saw you coming an hour ago.' },
  // ---- 5: Low Water, Gantry, Mothercap, Tomorrow
  coyle: { name: 'RITA COYLE', rough: 3, suit: 'combat', lid: 'combat', cloth: 'moss', skin: 0xa97a5e, arm: 'scatter', mark: 3, stars: 4, who: 'who opens the locks on the canal at Low Water', more: 'Boats have to pay her, and she thinks that bikes should pay as well.', back: 'The price has gone up since last time.' },
  haas: { name: 'VICTOR HAAS', rough: 1, suit: 'combat', lid: 'bucket', cloth: 'rust', skin: 0x96694c, arm: 'thumper', stars: 4, who: 'who filled rockets with fuel in Gantry', more: 'He knows a lot about explosives, and he has a thumper.', back: 'He has brought more charges than last time.' },
  brandt: { name: 'ILSE BRANDT', rough: 2, suit: 'hide', lid: 'mask', cloth: 'moss', skin: 0xb98a6c, arm: 'rail', mark: 2, stars: 5, who: 'who hunts in the forest around Mothercap', more: 'For some years now she has hunted people, because that pays better.', back: 'Somebody has paid her for you again.' },
  fenn: { name: 'DOCTOR FENN', rough: 4, suit: 'combat', lid: 'miner', cloth: 'bone', skin: 0x6a452e, arm: 'smg', mark: 3, stars: 4, who: 'who was a surgeon in Tomorrow', more: 'He worked on people who had not asked for it, and the town does not let him in any more.', back: 'He asks how your wounds are healing.' },
  // ---- 6: Monomer, Marrow, Bitomer
  novak: { name: 'KLARA NOVAK', rough: 5, suit: 'combat', lid: 'plate', cloth: 'coal', skin: 0xc79a7c, arm: 'thumper', mark: 2, stars: 5, who: 'who was in charge of two hundred workers in Monomer', more: 'The ones who could shoot have stayed with her.', back: 'She has written down what you carried last time.' },
  knox: { name: 'OTTO KNOX', rough: 6, suit: 'combat', lid: 'horn', cloth: 'bone', skin: 0xa97a5e, arm: 'iron', blow: 'piston', stars: 5, who: 'who breaks bones out of the ground near Marrow', more: 'He does it with a piston glove and sells them as building material.', back: 'The piston glove is new.' },
  weiss: { name: 'COLONEL WEISS', rough: 7, suit: 'combat', lid: 'combat', cloth: 'dust', skin: 0xc79a7c, arm: 'rail', mark: 3, stars: 5, who: 'who commanded the guards in Bitomer', more: 'Nobody has given him an order for eleven years, so he gives them himself.', back: 'He calls you by your name.' },
};
// as made() in gen.js wants them. cloth: a gang’s colours, if everybody there wears them
export function leader(id, cloth = null) { if (!isRegular(id)) return null; const { who, more, back, ...p } = FACE[id]; void who; void more; void back; return { mark: 1, plate: 1, blow: 'iron', ...p, ...(cloth && { cloth }), own: id }; }
const Cap = (t) => t.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export const calledOf = (id) => Cap(FACE[id].name);
// alone: there is nobody else. met: you have seen them before
export const introOf = (id, { alone = false, met = false } = {}) => `${alone ? 'It is' : 'One of them is'} ${calledOf(id)}${met ? ` again. ${FACE[id].back}` : `, ${FACE[id].who}. ${FACE[id].more}`}`;
