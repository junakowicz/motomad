// ---------------------------------------------------------------------------
// Who fights in the pit and with what. All numbers of the fights on foot that
// are not a rule are in here and in ladder.js.
//   ap  points a turn     quick  who goes first      skill  their aim, in per cent, before anything else
//   dodge  how much harder they are to hit     step  points for one hex
//   limb  how much a leg or an arm takes before it is no good
//   mind  how they fight: minds.js             shape  what there is to aim at: PARTS
// ---------------------------------------------------------------------------

// where you can aim. aim: per cent it costs, dmg: what it does to the hit, crit: per cent more for a bad one,
// does: what happens when it has had enough
export const PARTS = {
  man: { body: { name: 'BODY', aim: 0, dmg: 1 }, head: { name: 'HEAD', aim: 28, dmg: 1.45, crit: 24, does: 'daze', tip: 'Most damage' }, arm: { name: 'GUN ARM', aim: 16, dmg: 0.7, does: 'arm', tip: 'They drop the gun' }, leg: { name: 'LEGS', aim: 12, dmg: 0.7, does: 'leg', tip: 'Slows them down' } },
  beast: { body: { name: 'BODY', aim: 0, dmg: 1 }, head: { name: 'HEAD', aim: 24, dmg: 1.5, crit: 24, does: 'daze', tip: 'Most damage' }, leg: { name: 'LEGS', aim: 12, dmg: 0.75, does: 'leg', tip: 'Slows it down' } },
  scorpion: { body: { name: 'SHELL', aim: 0, dmg: 1 }, head: { name: 'EYES', aim: 26, dmg: 1.5, crit: 24, does: 'daze', tip: 'Most damage' }, arm: { name: 'STING', aim: 16, dmg: 0.7, does: 'arm', tip: 'Stops the poison' }, leg: { name: 'LEGS', aim: 10, dmg: 0.7, does: 'leg', tip: 'Slows it down' } },
};

// ---- guns: the road gun in your hand, with the time between two shots turned into action points.
// near: as far as it is at its best; drop: per cent for every hex after that; min: nearer than this it is clumsy;
// long: per cent it loses with somebody at arm's length; fall: what a cone of pellets loses with every hex
const FRAME = {
  pistol: { ap: 4, near: 6, drop: 4, cd: 0.35 },
  smg: { ap: 5, near: 5, drop: 5, long: 10, shots: 4, cd: 0.12 },
  scatter: { ap: 5, near: 3, drop: 6, fall: 0.13, cd: 0.85 },
  rail: { ap: 6, near: 11, drop: 3, min: 3, long: 20, cd: 1.15 },
  thumper: { ap: 6, near: 8, drop: 4, min: 3, long: 20, blast: 1, cd: 1.5 },
};
const HIT = 25; // a point of damage on a gun is 25 on armour and life, here as on the road
// what the last relics do (ownWay.js), on foot. bore: goes past the armour, nth and final: that hit on the same one does so much more,
// both: the second barrel on whoever the first one hit, floor: off their feet, scare: how far everybody ducks and loses a point. A drill is worst at arm’s length
const WAYS = { drill: (w, g) => ({ bore: w.through, dmg: g.dmg.map((v) => v * 1.25) }), pair: (w) => ({ both: w.both }), notice: (w) => ({ nth: Math.round((w.nth * 6) / 14), final: w.final * 0.55 }), lift: () => ({ floor: true }), twice: () => ({ scare: 3 }) };
export function footGun(w, m = {}) { // w: weapons.js getEquippedWeapon(), or the same for somebody else
  const F = FRAME[w.base] || FRAME.pistol, both = w.special === 'pair' ? 2 : 1, k = (w.cd / F.cd) * (m.gunCd || 1), mid = w.dmg * HIT * (m.might || 1), wide = w.base === 'rail' ? 0.12 : 0.2;
  const g = { id: w.id, lvl: w.lvl || 1, base: w.base, name: w.name, type: w.damageType || 'kinetic', act: w.act || null, ap: Math.max(2, F.ap - (k <= 0.81) - (k <= 0.6)), near: F.near, drop: F.drop, min: F.min || 0, long: F.long || 0, shots: (F.shots || 1) * both, dmg: [mid * (1 - wide), mid * (1 + wide)], stun: w.stun * (m.gunStun || 1), cost: w.cost * (F.shots || 1) * (both > 1 ? 1.6 : 1), pool: 35 * (m.charge || 1), kill: w.special === 'killRefund' ? w.refund : 0 };
  if (w.pellets > 1) { g.pellets = w.pellets; g.fall = F.fall; g.stun *= 1.6; } if (F.blast) g.blast = F.blast + (w.boom >= 0.85 || w.act === 'well' ? 1 : 0);
  if (w.act === 'learn') { g.learn = w.learn; g.most = w.most; } if (w.act === 'link') g.share = w.share; if (w.act === 'echo') g.dmg = g.dmg.map((v) => v * 0.8);
  if (WAYS[w.special]) Object.assign(g, WAYS[w.special](w, g), { way: w.special }); return g;
}
export const IRON = { id: 'iron', name: 'TYRE IRON', ap: 3, aim: 14, dmg: [17, 25], stun: 0.9, reach: 1, type: 'kinetic' }; // everybody who rides has one

// ---- them
const claws = (ap, a, b, o = {}) => ({ ap, aim: 0, dmg: [a, b], stun: 0.35, reach: 1, type: 'kinetic', ...o });
const gun = (base, dmg, stun, o = {}) => { const F = FRAME[base]; return { id: base, base, lvl: 1, type: 'kinetic', ap: F.ap, near: F.near, drop: F.drop, min: 0, long: F.long || 0, shots: base === 'smg' ? 3 : F.shots || 1, dmg, stun, cost: { pistol: 6, smg: 10, scatter: 15, rail: 24, thumper: 30 }[base], pool: 35, ...(base === 'scatter' ? { pellets: 5, fall: 0.14 } : {}), ...(F.blast ? { blast: 1 } : {}), ...o }; };
export const KINDS = {
  // ---- animals: they circle, and then they all come at once
  coyote: { name: 'COYOTE', shape: 'beast', beast: 'coyote', mind: 'pack', ap: 9, quick: 9, skill: 60, dodge: 8, hp: 40, armor: 0, limb: 14, runs: 0.3, pack: 1, eats: 1, fist: claws(4, 10, 16) },
  old: { name: 'THE OLD ONE', shape: 'beast', beast: 'coyote', scale: 1.22, mind: 'pack', ap: 10, quick: 9, skill: 68, dodge: 10, hp: 78, armor: 0, limb: 24, runs: 0, pack: 1, eats: 1, lead: 1, fist: claws(4, 14, 21, { stun: 0.6 }) },
  rat: { name: 'PIT RAT', shape: 'beast', beast: 'rat', scale: 2.1, mind: 'pack', ap: 8, quick: 8, skill: 56, dodge: 14, hp: 26, armor: 0, limb: 9, runs: 0.25, pack: 1, eats: 1, fist: claws(3, 7, 11) },
  lizard: { name: 'CLIFF LIZARD', shape: 'beast', beast: 'lizard', scale: 1.7, mind: 'pack', ap: 10, quick: 7, skill: 62, dodge: 6, hp: 58, armor: 25, limb: 20, runs: 0.25, pack: 1, eats: 1, fist: claws(5, 16, 24) },
  scorpion: { name: 'MUTANT SCORPION', shape: 'scorpion', beast: 'scorpion', scale: 1.5, mind: 'sting', ap: 7, quick: 4, skill: 62, dodge: -4, hp: 62, armor: 70, limb: 26, runs: 0, steady: 0.6, pack: 1, fist: claws(3, 13, 19), sting: claws(4, 9, 13, { venom: 3, stun: 0.8, name: 'STING' }) },
  // ---- people: they keep something in front of them, and the one with the scattergun doesn’t
  shooter: { name: 'SHOOTER', shape: 'man', mind: 'gang', ideal: 6, ap: 8, quick: 6, skill: 54, dodge: 0, hp: 60, armor: 40, limb: 24, runs: 0.3, gun: gun('pistol', [13, 20], 0.7), fist: { ...IRON, dmg: [9, 14] } },
  sprayer: { name: 'SPRAYER', shape: 'man', mind: 'gang', ideal: 5, ap: 8, quick: 6, skill: 52, dodge: 4, hp: 56, armor: 40, limb: 22, runs: 0.3, gun: gun('smg', [7, 10], 0.3), fist: { ...IRON, dmg: [9, 14] } },
  rusher: { name: 'RUSHER', shape: 'man', mind: 'gang', ideal: 2, ap: 9, quick: 8, skill: 58, dodge: 6, hp: 66, armor: 50, limb: 24, runs: 0.2, gun: gun('scatter', [6, 9], 0.35), fist: { ...IRON, dmg: [12, 18] } },
  marksman: { name: 'MARKSMAN', shape: 'man', mind: 'gang', ideal: 9, ap: 7, quick: 4, skill: 62, dodge: 0, hp: 56, armor: 40, limb: 22, runs: 0.35, gun: gun('rail', [34, 44], 1.6, { ap: 5 }), fist: { ...IRON, dmg: [8, 12] } },
  // ---- one on his own: slow, shut in iron, and he tells you where the next one lands
  heavy: { name: 'THE HEAVY', shape: 'man', mind: 'heavy', heavy: 1, ap: 8, quick: 3, skill: 66, dodge: -8, hp: 120, armor: 160, limb: 60, runs: 0, steady: 0.4, gun: gun('thumper', [20, 28], 0.9, { ap: 4, near: 6, drop: 4, cost: 5, blast: 0, long: 0 }), lob: { ap: 2, dmg: [46, 60], blast: 2, stun: 1.3, type: 'kinetic' }, fist: { id: 'hammer', name: 'SLEDGE', ap: 4, aim: 0, dmg: [28, 40], stun: 1.4, reach: 1, type: 'kinetic', push: 1 } },
};
// k: a kind; o: what is different this time. Every fighter gets a gun of their own to empty
export function foe(k, o = {}) { const K = KINDS[k], up = o.up || 1, f = { kind: k, ...K, ...o }; f.hpMax = f.hp = Math.round((o.hp ?? K.hp) * up); f.armorMax = f.armor = Math.round((o.armor ?? K.armor) * up); f.limb = K.limb * up; const hits = o.hits || 1; for (const k of ['fist', 'sting', 'lob']) if (f[k]) f[k] = { ...f[k], dmg: f[k].dmg.map((v) => v * hits) }; f.apMax = f.ap; f.gun = f.gun && { ...f.gun, dmg: f.gun.dmg.map((v) => v * hits), left: undefined }; return f; }

// ---- you. m: the same mods the road uses (perks, town gear and clothes), level: rpg.js, plate: levels of the armour upgrade
export function rider(w, m = {}, { level = 1, plate = 0, bag = {} } = {}) {
  const armor = Math.max(0, 90 + 30 * plate + (m.plate || 0)), hp = 100 + (m.life || 0), lean = Math.round(((m.lean || 1) - 1) * 100);
  return { kind: 'you', name: 'YOU', shape: 'man', ap: 8, apMax: 8, quick: 7, skill: 66 + Math.min(12, (level - 1) * 1.5) + ((m.focus || 1) - 1) * 24, dodge: Math.max(-6, Math.min(8, lean)), hp, hpMax: hp, armor, armorMax: armor, limb: 70, steady: (m.selfStun || 1) * (m.armour || 1), shake: 1, recharge: m.recharge || 1, refill: !!m.gear?.includes?.('icebox'), mend: 6 * (m.mend || 1), gun: footGun(w, m), fist: { ...IRON, dmg: IRON.dmg.map((v) => v + Math.min(8, level - 1)) }, bag: { ...bag } };
}
