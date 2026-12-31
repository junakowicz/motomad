import * as THREE from 'three';
import { NECK, limb, suitMat, SkinKit, M4, riderModel, kitMat } from './rider.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mold, fin, loft, sheet, rbox } from './mold.js';
import { bodyLook, figure, upright } from './physique.js';
import { cutBody, ss, tailor } from './fit.js';
import { Dummy, cloak, dress, worn as cloths } from './folkDress.js';
import { grunge } from './materials.js';
import { dice, faceOf, handsOf, whois } from './folkKit.js';
import { Solid } from './solid.js';

// ---------------------------------------------------------------------------
// People off their bikes. Same body as the riders, stood up straight: the
// spine is uncurled from the riding crouch and the feet are planted by the
// riders' own two-bone solver. Townsfolk swap helmet and race armour for a face
// and hands of their own (folkKit.js), loose clothes, and hoods, hats, scarves
// and whatever else keeps the dust out.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t;
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ'));
const limbBind = (a, k, e) => { // bind frames as rider.js takes them
  const u = k.clone().sub(a), l = e.clone().sub(k), c = e.clone().sub(a).normalize(), bend = u.clone().addScaledVector(c, -u.dot(c)).normalize();
  const f = (d) => { const z = d.clone().normalize(), y = bend.clone().addScaledVector(z, -bend.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)).invert(); };
  return { L1: u.length(), L2: l.length(), u: f(u), l: f(l), bend };
};

// ---- what they have on. The body under it is the riders' own (tools/blender), let out for loose cloth (fit.js):
// what is worn over that is cut from its slices, so it bends where they bend
const KINDS = { m: { mid: null, thin: 'skinny', strong: 'strong', heavy: 'heavy' }, w: { mid: 'mid', thin: 'lean', strong: 'strong', heavy: 'heavy' } };
const frameOf = (me) => { const f = KINDS[me.sex][me.frame]; return f ? bodyLook({ sex: me.sex === 'w' ? 'f' : 'm', frame: f }).build : null; };
const SLACK = { pelvis: 0.004, spine_01: 0.007, spine_02: 0.006, spine_03: 0.004, clavicle: 0.004, upperarm: 0.011, lowerarm: 0.013, thigh: 0.013, calf: 0.013 }, LEGS = /^(pelvis|thigh|calf)$/;
const CUTS = { // coat: sleeves of the coat, a shirt under it. rolled: a shirt with its sleeves up. shirt: down to the wrists
  coat: { loose: SLACK, long: true, folds: 0.6, tint: (b, t, s, n, p) => (LEGS.test(b) ? [0, 1, 0] : /^spine_0[12]/.test(b) || (n.z > 0.1 && Math.abs(p.x) < 0.052 && /^(spine|neck|clav)/.test(b)) ? [0, 0, 1] : null) },
  shirt: { loose: SLACK, long: true, folds: 0.6, tint: (b) => (LEGS.test(b) ? [0, 1, 0] : null) },
  rolled: { loose: { ...SLACK, lowerarm: 0 }, long: true, folds: 0.6, tint: (b, t) => (LEGS.test(b) ? [0, 1, 0] : b === 'lowerarm' && t > 0.16 ? [1, 0, 0] : null) },
};
// the body without its gloves, for people who show their hands. Its neck stays: a shirt closed up to the throat
const undone = (D, g, lod, bare) => { if (!bare) return g; const have = (D.undone ||= {}); if (!have[lod]) {
  const { index: { array: I }, attributes: { position: { array: P } } } = D.lods[lod], G = D.glove[lod], n = P.length / 3, weld = new Map(), w = Array.from({ length: n }, (_, i) => { const k = [0, 1, 2].map((c) => Math.round(P[i * 3 + c] * 1e4)).join(); if (!weld.has(k)) weld.set(k, i); return weld.get(k); });
  let out = []; for (let t = 0; t < I.length; t += 3) if (!(G[I[t]] && G[I[t + 1]] && G[I[t + 2]])) out.push(I[t], I[t + 1], I[t + 2]);
  for (let go = 0; go < 12; go++) { // the edge left behind is one clean ring, or the holes could not be closed again for the cubes
    const E = new Map(), from = new Map(), bad = new Set(); for (let t = 0; t < out.length; t += 3) for (let k = 0; k < 3; k++) { const a = w[out[t + k]], b = w[out[t + ((k + 1) % 3)]]; if (a !== b && !E.delete(b * n + a)) E.set(a * n + b, a); } for (const a of E.values()) { if (from.has(a)) bad.add(a); from.set(a, 1); } if (!bad.size) break; const keep = []; for (let t = 0; t < out.length; t += 3) if (!(bad.has(w[out[t]]) || bad.has(w[out[t + 1]]) || bad.has(w[out[t + 2]]))) keep.push(out[t], out[t + 1], out[t + 2]); out = keep; }
  have[lod] = new THREE.BufferAttribute(new Uint16Array(out), 1); }
  const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(have[lod]); c.boundingSphere = g.boundingSphere; return c; };
const skinMat = () => grunge(new THREE.MeshStandardMaterial({ vertexColors: true }), { attr: true, local: 'bind', amt: 0.28, dust: 0.12, scale: 1.1, bump: 0.0003 });
const wardrobe = new WeakMap(); // body meshes, by whose body and which cut
function dressed(D, build, cut, stands, bare) {
  const fig = build ? figure(D, build) : null, home = fig || D, id = `${cut}|${+stands}|${+bare}`; if (!wardrobe.has(home)) wardrobe.set(home, {}); const have = wardrobe.get(home); if (have[id]) return have[id];
  let lods = CUTS[cut] ? cutBody(D, fig, `folk-${cut}`, CUTS[cut]) : home.lods; if (stands) lods = upright(D, build, lods).body; lods = lods.map((g, l) => undone(D, g, l, bare)); return (have[id] = lods);
}

const dummies = new WeakMap(), onFeet = (D, body, J) => { const r = { J, bones: Object.fromEntries(D.bones.map((b) => [b, { position: V(), quaternion: new THREE.Quaternion() }])) }; poseFolk(r); return new Dummy(D, body, r.bones, J); }; // the dummy their clothes are cut on

export function buildFolk({ who = null, suit = 0x4a4034, trim = 0x5c4630, dark = 0x1d1915, cloth = 0x6b5a42, hat = 0x3a2c1e, skin, head = 'hood', mask = 'scarf', poncho = false, apron = false, pack = false, grey = false, coat = false, build = [1, 1], lod = 1, seated = false, machine = skin === 0xdfe2e0 } = {}) { // who: their id, for a face of their own (folkKit.js). machine: a face from a mould, lit eyes, a seam where it was joined
  const D = riderModel(), me = whois({ who, suit, trim, cloth, skin, mask, grey, build, machine }), body0 = machine ? (me.s[1] ? frameOf({ sex: 'w', frame: 'mid' }) : null) : frameOf(me), fig = body0 ? figure(D, body0) : null, J = fig ? fig.J : D.J, S = D.J, stands = !seated, R = dice(me.seed ^ 0x9e37), group = new THREE.Group(), bones = {}, tone = (c, d, k) => new THREE.Color(c).lerp(new THREE.Color(d), k).getHex();
  for (const b of D.bones) { const o = new THREE.Bone(); o.position.copy(J[b]); bones[b] = o; group.add(o); }
  const skel = new THREE.Skeleton(D.bones.map((b) => bones[b]), D.bones.map((b) => new THREE.Matrix4().makeTranslation(-J[b].x, -J[b].y, -J[b].z)));
  const over = coat && !poncho && !machine && !apron, cut = machine ? 'suit' : over && !apron ? 'coat' : apron && head !== 'weld' ? 'rolled' : 'shirt', bare = !(apron && head === 'weld' && me.seed & 1), legs = tone(dark, suit, 0.25 + R() * 0.35), sleeve = cut === 'coat' ? cloth : suit; // a welder keeps his gloves on
  const L = cut === 'suit' ? undefined : { stuff: [0.93, 0, 0.5], mask: [0, 0, 0], patch: R() < 0.25 ? 0.2 : 0, skin: me.skin, legs, shirt: suit };
  const sphere = new THREE.Sphere(V(0, 0.9, 0), 1.6), lods = dressed(D, body0, cut, stands, bare), body = new THREE.SkinnedMesh(lods[Math.min(lod, lods.length - 1)], suitMat(sleeve, trim, dark, L)); body.material.userData.paint.uUp.value = +stands; body.material.roughness = 0.9; body.bind(skel, new THREE.Matrix4());
  const K = new SkinKit(fig), T = tailor(D), mat = kitMat(), hide = fin(0x3b2a1b, 0.8), brass = fin(0x7a6238, 0.45, 0.6, 0.3), cl = fin(cloth, 0.97), boot = machine ? fin(0xc4caca, 0.3) : fin([0x1c1814, 0x2c2018, 0x231c16][me.seed % 3], 0.72), sole = machine ? fin(0x8a9090, 0.5) : fin(0x100e0c, 0.9), fine = lod < 1, tw = R() * 9;
  const worn = (c, k) => cloths(c, k, tw);
  // a piece of cloth over a part of the body: at(u, v) => [height along the part, angle, how far off the skin]
  const lay = (part, at, f, cols, rows, { home = null, inside = false } = {}) => { const w = {}, si = new Uint8Array((cols + 1) * (rows + 1) * 4), sw = new Uint8Array(si.length); let k = 0; const g = sheet((u, v) => { const [s, a, off] = at(u, v), q = T.spot(part, s, a, off, w); for (let c = 0; c < 4; c++, k++) { si[k] = home ? (c ? 0 : D.bi[home]) : T.SI[q.id * 4 + c]; sw[k] = home ? (c ? 0 : 255) : T.SW[q.id * 4 + c]; } return [q.p.x, q.p.y, q.p.z]; }, cols, rows); if (inside) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const x = I[i]; I[i] = I[i + 1]; I[i + 1] = x; } g.computeVertexNormals(); } const m = new Mold(); m.add(g, f); K.push(m.parts[0], si, sw); };
  const up = S.neck_01.clone().sub(S.spine_03).normalize(), FB = M4(S.spine_03.clone(), up.clone().negate(), V(0, -1, 0.6));
  if (machine && coat) K.on('spine_03', FB, (B) => B.add(rbox(0.14, 0.05, 0.02, 0.006, 0, 0.06, 0.16), cl));
  if (cut === 'coat' || cut === 'shirt') for (const d of 'lr') lay(`lowerarm_${d}`, (u, v) => [mix(0.87, 1.03, v), u * 360, 0.0085 + 0.0025 * Math.sin(v * Math.PI)], worn(sleeve), fine ? 16 : 9, 3); // cuffs
  if (cut === 'rolled') for (const d of 'lr') lay(`lowerarm_${d}`, (u, v) => [mix(0.79, 0.93, v), u * 360, 0.004 + 0.003 * Math.sin(v * Math.PI)], hide, fine ? 16 : 9, 3); // a strap round the wrist
  if (cut === 'rolled') for (const d of 'lr') lay(`lowerarm_${d}`, (u, v) => [mix(0.05, 0.2, v), u * 360, 0.007 + 0.011 * Math.sin(v * Math.PI) ** 0.6 + 0.002 * Math.sin(v * 16 + u * 6)], worn(suit), fine ? 18 : 10, fine ? 7 : 4);
  { const d = S.head.clone().sub(S.neck_01), F = M4(S.neck_01.clone(), d.clone().negate(), V(0, -0.5, 1)); K.on('neck_01', F, (B) => B.add(cloak((u, v) => { const a = u * Math.PI * 2, open = Math.exp(-((Math.min(a, Math.PI * 2 - a) / 0.35) ** 2)), q = v < 0.6 ? v / 0.6 : 1 - (v - 0.6) / 0.4 * 0.75; return [Math.sin(a) * (0.083 - 0.021 * q + (v > 0.6 ? 0.006 : 0)), -0.05 + q * 0.078 - 0.022 * open * q - 0.004 * Math.cos(a), 0.003 + Math.cos(a) * (0.086 - 0.02 * q + (v > 0.6 ? 0.006 : 0) + 0.004 * open)]; }, fine ? 26 : 14, 6), machine ? fin(0x2a3032, 0.5) : worn(over ? cloth : suit))); } // a collar, turned down
  if (head === 'hood' && !machine && mask !== 'scarf') { const d = S.head.clone().sub(S.neck_01), F = M4(S.neck_01.clone(), d.clone().negate(), V(0, -0.5, 1)); K.on('neck_01', F, (B) => B.add(cloak((u, v) => { const a = u * Math.PI * 2, f = 0.004 * Math.sin(a * 7 + tw + v * 3) * v + 0.004 * Math.sin(v * 15 + Math.cos(a) * 3); return [Math.sin(a) * (0.071 + 0.05 * v ** 2.2 + f), 0.1 - 0.135 * v - 0.035 * Math.cos(a) * (1 - v), 0.006 + Math.cos(a) * (0.073 + 0.04 * v ** 2.2 + f)]; }, fine ? 22 : 14, fine ? 6 : 4), worn(cloth, 0.1))); } // what a hood does under a chin
  if (mask === 'scarf' || (me.seed >> 5) % 4 === 0) { const d = S.head.clone().sub(S.neck_01), F = M4(S.neck_01.clone(), d.clone().negate(), V(0, -0.5, 1)), f = worn(trim, 0.16); // wound twice round the neck, one end down the chest
    if (!machine) { K.on('neck_01', F, (B) => { B.add(cloak((u, v) => { const a = u * Math.PI * 2, y = mix(-0.025, 0.062, v), b = Math.abs(Math.sin((v + 0.05 * Math.sin(a + tw)) * Math.PI * 2)) ** 0.6; return [Math.sin(a) * (0.079 - 0.014 * v + 0.016 * b + 0.002 * Math.sin(a * 11 + v * 9)), y + 0.006 * Math.sin(a * 2 + tw), 0.004 + Math.cos(a) * (0.083 - 0.012 * v + 0.017 * b + 0.002 * Math.sin(a * 13))]; }, fine ? 26 : 16, fine ? 9 : 5), f); }); } }
  for (const [sd, s] of [['l', 1], ['r', -1]]) {
    const cd = S[`foot_${sd}`].clone().sub(S[`calf_${sd}`]), N = cd.length(), FC = M4(S[`calf_${sd}`], cd, V(0.25 * s, 0.25, 1)), tall = machine || apron ? false : me.seed % 5 < 3; // trousers in the boots, or over them
    if (!tall && !machine) K.on(`calf_${sd}`, FC, (A) => A.add(cloak((u, v) => { const a = u * Math.PI * 2, h = mix(0.3, 1.02, v), f = (0.002 + 0.004 * ss(0.55, 1, v)) * Math.sin(h * 34 + Math.sin(a + tw) * 2.2 + s) + 0.003 * Math.sin(a * 3 + tw); return [Math.sin(a) * (mix(0.077, 0.066, v) + f), -N * h, -0.012 + 0.01 * v + Math.cos(a) * (mix(0.083, 0.074, v) + f)]; }, fine ? 14 : 9, fine ? 10 : 6), worn(tone(legs, 0xffffff, 0.02), 0.1)));
    if (tall || machine) K.on(`calf_${sd}`, FC, (A) => { A.add(loft([[-N * 0.4, 0, -0.014, 0.0735, 0.0785, 0.94], [-N * 0.47, 0, -0.014, 0.069, 0.075, 0.94], [-N * 0.7, 0, -0.008, 0.057, 0.064, 0.93], [-N * 0.86, 0, -0.002, 0.049, 0.06, 0.94], [-N, 0, 0, 0.047, 0.058, 0.95]], { axis: 'y', seg: fine ? 16 : 10, sub: 1 }), boot); if (!machine) for (const h of [0.46, 0.84]) A.add(loft([[-N * h, 0, -0.013 + h * 0.012, 0.074 - h * 0.022, 0.08 - h * 0.016, 0.94], [-N * (h + 0.055), 0, -0.013 + h * 0.012, 0.0735 - h * 0.022, 0.0795 - h * 0.016, 0.94]], { axis: 'y', seg: fine ? 16 : 10, sub: 1 }), hide); });
    const toe = S[`ball_${sd}`].clone().sub(S[`foot_${sd}`]).normalize(), xx = V(1, 0, 0).addScaledVector(toe, -toe.x).normalize(), F2 = new THREE.Matrix4().makeBasis(xx, V().crossVectors(toe, xx), toe).setPosition(S[`foot_${sd}`]);
    K.on(`foot_${sd}`, F2, (A) => { A.add(loft([[-0.076, 0, -0.03, 0.03, 0.042, 0.85], [-0.05, 0, -0.012, 0.04, 0.062, 0.9], [0.0, 0, -0.012, 0.043, 0.067, 0.9], [0.05, 0, -0.032, 0.044, 0.05, 0.86], [0.09, 0, -0.045, 0.048, 0.039, 0.84], [0.15, 0, -0.052, 0.0495, 0.034, 0.84], [0.195, 0, -0.057, 0.041, 0.028, 0.86], [0.216, 0, -0.064, 0.022, 0.016, 0.9]], { seg: fine ? 14 : 10, sub: 1 }), boot);
      A.add(loft([[-0.081, 0, -0.084, 0.031, 0.012, 0.6], [-0.06, 0, -0.084, 0.04, 0.012, 0.6], [0.02, s * 0.001, -0.086, 0.04, 0.0095, 0.6], [0.11, s * 0.002, -0.086, 0.0525, 0.0095, 0.6], [0.17, s * 0.001, -0.084, 0.05, 0.0095, 0.6], [0.212, 0, -0.08, 0.033, 0.009, 0.65], [0.223, 0, -0.077, 0.018, 0.007, 0.7]], { seg: 10, sub: 1 }), sole); });
  }
  const home = fig || D; dummies.has(home) || dummies.set(home, {}); const dolls = dummies.get(home), id = `${cut}|${+stands}`, over_ = { coat: over, apron: apron && !machine, poncho: poncho && !machine, hood: head === 'hood' && !machine, pack, belt: !machine && !poncho && !apron, cloth, trim, short: (me.seed >> 3) % 3 === 0 };
  const parts = dress((dolls[id] ||= onFeet(D, lods[0], J)), over_, { fine, tw }), wear = K.mesh(mat, skel), g0 = wear.geometry; if (stands) { parts.push(upright(D, body0, fig ? fig.lods : D.lods, g0, true).kit); g0.dispose(); } else parts.push(g0);
  const goggles = !machine && (head === 'bare' || head === 'cap' || head === 'hood') && mask !== 'beard' && (me.seed >> 7) % 4 === 0;
  const bareskin = [], f = faceOf(D, me, { head, mask, hat, cloth, trim, machine, goggles, lit: cloth === 0xe8ecec ? trim : 0xffc890 }, { lod, fig, stands }); bareskin.push(f.skin); if (f.worn) parts.push(f.worn); if (bare) bareskin.push(handsOf(D, me, { lod, fig, machine }));
  const kit = new THREE.SkinnedMesh(mergeGeometries(parts), mat); kit.bind(skel, new THREE.Matrix4()); const flesh = new THREE.SkinnedMesh(mergeGeometries(bareskin), skinMat()); flesh.bind(skel, new THREE.Matrix4()); for (const p of [...parts, ...bareskin]) p.dispose(); group.add(body, kit, flesh); for (const m of [body, kit, flesh]) { m.castShadow = m.receiveShadow = true; m.boundingSphere = sphere; }
  const big = me.frame === 'heavy' || me.frame === 'strong' ? 0.45 : 0.7, wide = 1 + (build[1] - 1) * big; group.scale.set(wide, build[0], wide); // tall, short, broad, thin: most of it is in the body already
  return { me, group, bones, suit: body, kitMesh: kit, skel, J, skull: { position: V(0, 0.06, 0.005), scale: { x: 0.5 } }, neck: 0.97, nod: -0.16, upright: stands, dispose() { this.vox?.dispose(); kit.geometry.dispose(); flesh.geometry.dispose(); flesh.material.dispose(); mat.dispose(); body.material.dispose(); skel.dispose(); } };
}

const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion(), qF = new THREE.Quaternion(), hip = V(), foot = V(), hand = V(), sh = V(), pole = V(), k_ = V(), e_ = V(), off = V();
// group origin between the feet, +z forward. g: how they move (gait.js), or nothing for somebody who stands still.
// sit = seat height or 0; arms hang|warm|gun|work|point; t seconds
export const PALM = -0.8, SPINE = [['spine_01', 0.3], ['spine_02', 0.65], ['spine_03', 1], ['neck_01', 1]], SIDES = [['r', -1], ['l', 1]], qT = new THREE.Quaternion(), foots = { l: V(), r: V() }, hips = { l: V(), r: V() };
export const legOf = (r) => { if (!r.walkBind) poseFolk(r); return r.walkBind.gl.L1 + r.walkBind.gl.L2; };
export function poseFolk(r, { g = null, sit = 0, arms = 'hang', t = 0, headY = 0, headP = 0, talk = 0 } = {}) {
  const J = r.J || riderModel().J, B = r.bones, br = Math.sin(t * 1.7) * 0.012; if (sit) g = null;
  r.walkBind ||= Object.fromEntries([['l'], ['r']].flatMap(([d]) => [['a' + d, limbBind(J[`upperarm_${d}`], J[`lowerarm_${d}`], J[`hand_${d}`])], ['g' + d, limbBind(J[`thigh_${d}`], J[`calf_${d}`], J[`foot_${d}`])]]));
  const reach = (A) => A.L1 + A.L2, go = g ? g.go : 0; r.size ||= r.J && r.J !== riderModel().J ? reach(r.walkBind.al) / 0.5166 : 1; const ka = r.size; // arms against the standard body
  const lean = (sit ? 0.22 : 0) + (arms === 'work' ? 0.4 : 0), sway = g ? 0 : Math.sin(t * 0.7) * 0.02;
  // the bones are bound in the riding crouch, hips tipped 30 degrees and ribs 53: undo exactly that and they stand as they were modelled
  if (sit) E3(-0.45 + lean * 0.35, 0, sway * 0.5, qP); else E3(-0.524 + lean * 0.35, 0, sway * 0.5, qP); E3((sit ? -0.86 : -0.925) + lean + br, 0, -sway, qC); E3(headP + br + (r.nod || 0), headY, 0, qH);
  if (g) { qP.premultiply(E3(g.pel[1], g.pel[0], g.pel[2], qT)); qC.premultiply(E3(g.chest[1], g.chest[0], g.chest[2], qT)); E3(headP + br * 0.5 + (r.nod || 0) + g.head[1], headY + g.head[0], g.head[2], qH); }
  const L = reach(r.walkBind.gl); if (g) hip.set(g.hip[0], g.hip[1], g.hip[2]); else hip.set(sway * 0.6, sit ? sit + 0.1 : 0.09 + L * 0.99, 0);
  if (g) { // no higher than the legs they stand on reach
    let top = hip.y; for (const [sd] of SIDES) { const o = g.f[sd].out; foots[sd].set(o.x, o.y, o.z); hips[sd].set(J[`thigh_${sd}`].x, J.thigh_l.y, J.thigh_l.z).sub(off.set(0, J.thigh_l.y, J.thigh_l.z)).applyQuaternion(qP); if (g.f[sd].lift > 0.004) continue; const h = hips[sd], dx = hip.x + h.x - o.x, dz = hip.z + h.z - o.z, R = 0.994 * L; top = Math.min(top, o.y - h.y + Math.sqrt(Math.max(0.2, R * R - dx * dx - dz * dz))); }
    hip.y = top;
  }
  off.set(0, J.thigh_l.y, J.thigh_l.z).sub(J.pelvis).applyQuaternion(qP); B.pelvis.quaternion.copy(qP); B.pelvis.position.copy(hip).sub(off);
  let prev = 'pelvis'; for (const [b, k] of SPINE) {
    B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position);
    if (b === 'neck_01') B[b].quaternion.slerpQuaternions(qC, qH, 0.415); else B[b].quaternion.slerpQuaternions(qP, qC, k); prev = b;
  }
  B.head.position.subVectors(J.head, J.neck_01).multiplyScalar(r.neck || NECK).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position); B.head.quaternion.copy(qH);
  for (const [sd, s] of SIDES) {
    hip.subVectors(J[`thigh_${sd}`], J.pelvis).applyQuaternion(qP).add(B.pelvis.position);
    if (g) { // the knee goes where the foot points
      const o = g.f[sd].out, ty = (r.toeOut ??= 0.2), a = o.yaw * 0.6 + g.pel[0] * 0.4; foot.copy(foots[sd]); pole.set(Math.sin(a) + s * 0.03, 0.1, Math.cos(a)); limb(r, `thigh_${sd}`, `calf_${sd}`, r.walkBind['g' + sd], hip, foot, pole, k_, e_); E3(-0.46 - o.pitch, o.yaw - s * ty, 0, qF);
    } else {
      if (sit) foot.set(s * 0.17, 0.09, 0.42 + s * 0.04); else foot.set(s * Math.min(r.feet || 1, 0.125), 0.09, -0.02 + (s > 0 ? 0.05 : -0.05));
      pole.set(s * 0.22, 0.1, 1); limb(r, `thigh_${sd}`, `calf_${sd}`, r.walkBind['g' + sd], hip, foot, pole, k_, e_); E3(-0.46, s * 0.12, 0, qF);
    }
    B[`foot_${sd}`].position.copy(e_); B[`foot_${sd}`].quaternion.copy(qF);
  }
  const body = r.skel && (r.lods || r.suit) ? (r.solid ||= new Solid(r)) : null; if (body) { body.begin(t, !!t); if (g) body.stride(r.walkBind); } // next to themselves, not in themselves
  for (const [sd, s] of SIDES) {
    const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC).multiply(E3(0, s * 0.244, 0, qF)).premultiply(E3(0, s * 0.122, 0, qF)); // shoulders back from the bars
    sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    hand.set(s * 0.085, -0.497, 0.05); pole.set(s * 0.35, -0.1, -1);
    if (go) { // they swing as they were seen to, a little further out than that: there are pockets and plates on these hips
      const A = g.a[sd], c = Math.cos(0.1), n = Math.sin(0.1) * s, l1 = r.walkBind['a' + sd].L1 / ka, l2 = r.walkBind['a' + sd].L2 / ka, x1 = A[0] * c - A[1] * n, y1 = A[0] * n + A[1] * c, x2 = A[3] * c - A[4] * n, y2 = A[3] * n + A[4] * c; off.set(x1 * l1 + x2 * l2, y1 * l1 + y2 * l2, A[2] * l1 + A[5] * l2);
      k_.set(x1 * l1, y1 * l1, A[2] * l1); e_.copy(off).normalize(); k_.addScaledVector(e_, -k_.dot(e_)); if (k_.lengthSq() > 1e-5) pole.normalize().lerp(k_.normalize(), go); hand.lerp(off, go);
    }
    if (arms === 'warm') hand.set(-s * 0.06, -0.24 + Math.sin(t * 1.3 + s) * 0.015, 0.36); else if (arms === 'gun') { hand.set(s > 0 ? -0.1 : 0.03, s > 0 ? -0.2 : -0.36, s > 0 ? 0.3 : 0.22); pole.set(s, -0.4, -0.3); } else if (arms === 'work') hand.set(-s * 0.05 + Math.sin(t * 5 + s) * 0.035, -0.3 + Math.sin(t * 7) * 0.02, 0.42); else if (sit) hand.set(-s * 0.03, -0.36, 0.26);
    if (talk && s < 0) hand.lerp(off.set(0.02 + Math.sin(t * 2.3) * 0.05, -0.2 + Math.sin(t * 3.1) * 0.05, 0.33), talk);
    hand.multiplyScalar(ka).add(sh); const A2 = r.walkBind['a' + sd]; limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A2, sh, hand, pole, k_, e_);
    if (body) { hand.copy(e_); pole.subVectors(k_, sh); body.arm(sd, sh, hand, pole, A2); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A2, sh, hand, pole, k_, e_); }
    const turn = (arms === 'hang' ? PALM : 0) * (talk && s < 0 ? 1 - talk * 0.6 : 1); // off the bars the palm turns in to the thigh, and takes the forearm along half of the way
    if (turn) { off.subVectors(e_, k_).normalize(); B[`lowerarm_${sd}`].quaternion.premultiply(qT.setFromAxisAngle(off, s * turn * 0.45)); }
    B[`hand_${sd}`].position.copy(e_); B[`hand_${sd}`].quaternion.copy(B[`lowerarm_${sd}`].quaternion); if (turn) B[`hand_${sd}`].quaternion.premultiply(qT.setFromAxisAngle(off, s * turn * 0.55));
    if (body) { const H = B[`hand_${sd}`]; if (body.palm(sd, H.position, H.quaternion, true) > 0.001) { hand.copy(H.position); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A2, sh, hand, pole, k_, e_); H.position.copy(e_); } }
  }
}
