import * as THREE from 'three';
import { NECK, limb, suitMat, SkinKit, M4, riderModel, kitMat } from './rider.js';
import { fin, loft, turn, sheet, rbox } from './mold.js';
import { upright } from './physique.js';

// ---------------------------------------------------------------------------
// People off their bikes. Same body as the riders, stood up straight: the
// spine is uncurled from the riding crouch and the feet are planted by the
// riders' own two-bone solver. Townsfolk swap helmet and race armour for
// hoods, hats, scarves and whatever else keeps the dust out.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ'));
const limbBind = (a, k, e) => { // bind frames as rider.js takes them
  const u = k.clone().sub(a), l = e.clone().sub(k), c = e.clone().sub(a).normalize(), bend = u.clone().addScaledVector(c, -u.dot(c)).normalize();
  const f = (d) => { const z = d.clone().normalize(), y = bend.clone().addScaledVector(z, -bend.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)).invert(); };
  return { L1: u.length(), L2: l.length(), u: f(u), l: f(l), bend };
};

const HEADS = {
  bare: () => {},
  hood: (H, c) => { H.add(sheet((u, v) => { const a = (u * 2 - 1) * 2.45 + Math.PI, e = -0.75 + v * 2.25, k = Math.cos(e); return [Math.sin(a) * k * 0.135, 0.015 + Math.sin(e) * 0.158, Math.cos(a) * k * 0.15 - 0.012 + (v < 0.2 ? -0.01 : 0)]; }, 26, 14), fin(c.cloth, 0.97)); H.add(loft([[-0.2, 0, -0.01, 0.17, 0.14, 0.9], [-0.13, 0, -0.012, 0.125, 0.125, 0.95], [-0.075, 0, 0, 0.1, 0.11, 0.95]], { axis: 'y', seg: 22, sub: 3 }), fin(c.cloth, 0.97)); },
  brim: (H, c) => { H.add(turn([[0.001, 0.19], [0.07, 0.188], [0.092, 0.16], [0.102, 0.085], [0.112, 0.078], [0.2, 0.062], [0.232, 0.078], [0.236, 0.07], [0.2, 0.054], [0.1, 0.066]], 30, 'y'), fin(c.hat, 0.95)); H.add(turn([[0.104, 0.082], [0.101, 0.106]], 24, 'y'), fin(0x1a120b, 0.8)); },
  cap: (H, c) => { H.add(turn([[0.001, 0.156], [0.06, 0.146], [0.098, 0.105], [0.108, 0.05], [0.106, 0.028]], 24, 'y'), fin(c.hat, 0.95)); H.add(sheet((u, v) => { const s = u * 2 - 1; return [s * 0.075, 0.05 - v * 0.022 - s * s * 0.012, 0.09 + v * 0.085 * (1 - s * s * 0.4)]; }, 8, 3), fin(c.hat, 0.9)); },
  weld: (H) => { H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.25; return [Math.sin(a) * 0.125, 0.17 + v * 0.05 - Math.abs(a) * 0.02, 0.03 + Math.cos(a) * 0.09 * (1 - v * 0.2) + v * 0.09]; }, 16, 6), fin(0x33383a, 0.45, 0.6, 0.6)); H.add(rbox(0.09, 0.012, 0.045, 0.003, 0, 0.21, 0.155), fin(0x0b0d0c, 0.12)); H.add(turn([[0.112, 0.06], [0.112, 0.088]], 24, 'y'), fin(0x1a1613, 0.8)); },
};

export function buildFolk({ suit = 0x4a4034, trim = 0x5c4630, dark = 0x1d1915, cloth = 0x6b5a42, hat = 0x3a2c1e, skin = 0x9a7452, head = 'hood', mask = 'scarf', poncho = false, apron = false, pack = false, grey = false, coat = false, build = [1, 1], lod = 1, seated = false, machine = skin === 0xdfe2e0 } = {}) { // machine: a face from a mould, lit eyes, a seam where it was joined
  const D = riderModel(), J = D.J, group = new THREE.Group(), bones = {}, c = { cloth, hat };
  for (const b of D.bones) { const o = new THREE.Bone(); o.position.copy(J[b]); bones[b] = o; group.add(o); }
  const skel = new THREE.Skeleton(D.bones.map((b) => bones[b]), D.bones.map((b) => new THREE.Matrix4().makeTranslation(-J[b].x, -J[b].y, -J[b].z)));
  const sphere = new THREE.Sphere(V(0, 0.9, 0), 1.6), stands = !seated, lods = stands ? (D.stood ||= upright(D, null, D.lods).body) : D.lods, body = new THREE.SkinnedMesh(lods[Math.min(lod, D.lods.length - 1)], suitMat(suit, trim, dark)); body.material.userData.paint.uUp.value = +stands; body.material.roughness = 0.9; body.bind(skel, new THREE.Matrix4());
  const K = new SkinKit(), mat = kitMat(), leather = fin(0x3b2a1b, 0.8), cl = fin(cloth, 0.97), boot = machine ? fin(0xc4caca, 0.3) : fin(0x1c1814, 0.75), sk = machine ? fin(skin, 0.2, 0.05) : fin(skin, 0.72);
  // a face worth hiding: brow, nose and jaw, then goggles, scarf or filter
  K.on('head', new THREE.Matrix4().makeTranslation(0, 1.432, 0.224), (H) => {
    H.add(loft([[-0.125, 0, 0.038, 0.034, 0.04, 0.9], [-0.095, 0, 0.022, 0.06, 0.078, 0.9], [-0.04, 0, 0.006, 0.076, 0.096, 0.92], [0.03, 0, -0.004, 0.083, 0.104, 0.95], [0.09, 0, -0.01, 0.076, 0.094, 0.95], [0.13, 0, -0.014, 0.045, 0.058, 0.95], [0.142, 0, -0.014, 0.012, 0.015, 1]], { axis: 'y', seg: 26, sub: 4 }), sk);
    H.add(loft([[-0.042, 0, 0.112, 0.016, 0.014, 0.9], [-0.015, 0, 0.108, 0.01, 0.014, 0.9], [0.016, 0, 0.098, 0.007, 0.008, 0.9]], { axis: 'y', seg: 10, sub: 3 }), sk); H.add(rbox(0.1, 0.012, 0.02, 0.005, 0, 0.026, 0.092), sk);
    for (const s of [1, -1]) H.add(rbox(0.012, 0.045, 0.026, 0.006, s * 0.083, -0.012, -0.002), sk);
    if (mask === 'scarf') { H.add(loft([[-0.19, 0, 0.0, 0.112, 0.112, 0.9], [-0.13, 0, 0.01, 0.092, 0.105, 0.9], [-0.075, 0, 0.012, 0.084, 0.106, 0.9], [-0.034, 0, 0.014, 0.084, 0.108, 0.92]], { axis: 'y', seg: 24, sub: 3 }), fin(trim, 0.98)); H.add(rbox(0.07, 0.2, 0.02, 0.008, 0.05, -0.25, 0.1, -0.2), fin(trim, 0.98)); }
    if (mask === 'gas') { H.add(loft([[0.07, 0, -0.058, 0.055, 0.045, 0.85], [0.11, 0, -0.052, 0.05, 0.05, 0.85], [0.14, 0, -0.056, 0.03, 0.03, 0.9]], { seg: 18, sub: 3 }), fin(0x1a1a18, 0.7)); for (const s of [1, -1]) H.add(turn([[0.001, 0.05], [0.03, 0.05], [0.033, 0.045], [0.033, 0], [0.02, 0]].map(([a, b]) => [a, b * s]), 16).translate(s * 0.045, -0.07, 0.11), fin(0x5c5b45, 0.6, 0.4, 0.5)); }
    if (mask === 'beard') { H.add(loft([[-0.215, 0, 0.066, 0.02, 0.016, 0.9], [-0.16, 0, 0.055, 0.05, 0.042, 0.85], [-0.105, 0, 0.034, 0.066, 0.074, 0.88], [-0.055, 0, 0.018, 0.078, 0.092, 0.9]], { axis: 'y', seg: 20, sub: 3 }), fin(grey ? 0x9a9284 : 0x2b1d12, 0.98)); }
    if (machine) { const dark = fin(0x20282a, 0.5), lit = fin(cloth === 0xe8ecec ? trim : 0xffc890, 0.3, 0, 0, 5); for (const s of [1, -1]) { H.add(rbox(0.03, 0.013, 0.012, 0.005, s * 0.036, 0.006, 0.099), lit); H.add(turn([[0.001, 0.012], [0.021, 0.01], [0.024, 0]], 14, 'x').scale(s, 1, 1).translate(s * 0.082, 0.0, -0.004), fin(trim, 0.35)); } H.add(rbox(0.056, 0.005, 0.01, 0.002, 0, -0.066, 0.094), dark); H.add(turn([[0.0855, 0.05], [0.0865, 0.054]], 26, 'y').scale(1, 1, 1.23).translate(0, 0, -0.008), dark); H.add(turn([[0.066, -0.128], [0.068, -0.12]], 22, 'y').translate(0, 0, 0.01), dark); }
    else if (mask !== 'beard') { const y = 0.004; H.add(turn([[0.088, y - 0.012], [0.089, y + 0.012]], 24, 'y').scale(1, 1, 1.14).translate(0, 0, 0.0), leather); for (const s of [1, -1]) H.add(turn([[0.001, 0.02], [0.022, 0.018], [0.027, 0.012], [0.028, -0.006]], 16, 'z').translate(s * 0.034, y, 0.094), fin(0x8a5a20, 0.15, 0.5)); }
    if (head === 'bare' || head === 'weld') H.add(sheet((u, v) => { const a = (u * 2 - 1) * 2.2 + Math.PI, e = -0.35 + v * 1.9, k = Math.cos(e); return [Math.sin(a) * k * 0.092, 0.018 + Math.sin(e) * 0.132, Math.cos(a) * k * 0.112 - 0.012]; }, 20, 10), machine ? fin(0xeef0ee, 0.16, 0.05) : fin(grey ? 0x8d867a : 0x20150d, 0.95));
    (HEADS[head] || HEADS.bare)(H, c);
  });
  { const d = J.head.clone().sub(J.neck_01), F = M4(J.neck_01.clone(), d.clone().negate(), V(0, -0.5, 1)); K.on('neck_01', F, (T) => T.add(loft([[-0.05, 0, 0, 0.084, 0.086, 1], [0.11, 0, 0.005, 0.056, 0.06, 1]], { axis: 'y', seg: 16, sub: 2 }), sk)); }
  const up = J.neck_01.clone().sub(J.spine_03).normalize(), FB = M4(J.spine_03.clone(), up.clone().negate(), V(0, -1, 0.6));
  K.on('spine_03', FB, (T) => {
    if (poncho) T.add(loft([[0.33, 0, 0.0, 0.1, 0.095, 0.95], [0.27, 0, -0.01, 0.19, 0.13, 0.9], [0.17, 0, 0.012, 0.275, 0.2, 0.85], [0.06, 0, 0.03, 0.305, 0.25, 0.85], [-0.06, 0, 0.026, 0.32, 0.262, 0.84], [-0.18, 0, 0.012, 0.335, 0.262, 0.82], [-0.3, 0, 0.006, 0.345, 0.265, 0.8]], { axis: 'y', seg: 34, sub: 3 }), { ...cl, c: (x, y) => (Math.abs(((y * 7) % 1)) < 0.14 ? trim : cloth) });
    // a work coat over the leathers: straight-sided, belted, flapping at the hip
    if (coat && !poncho) { T.add(loft([[0.27, 0, -0.012, 0.1, 0.088, 0.95], [0.22, 0, -0.008, 0.175, 0.118, 0.9], [0.15, 0, 0.026, 0.2, 0.19, 0.86], [0.03, 0, 0.036, 0.2, 0.222, 0.86], [-0.1, 0, 0.02, 0.19, 0.196, 0.85], [-0.22, 0, 0.004, 0.192, 0.184, 0.85], [-0.34, 0, -0.004, 0.212, 0.196, 0.84], [-0.42, 0, -0.006, 0.226, 0.206, 0.83]], { axis: 'y', seg: 30, sub: 3 }), { ...cl, c: (x, y, z) => (z > 0 && Math.abs(x) < 0.012 ? dark : cloth) }); T.add(loft([[-0.2, 0, 0.004, 0.198, 0.19, 0.85], [-0.245, 0, 0.002, 0.2, 0.19, 0.85]], { axis: 'y', seg: 30, sub: 1 }), leather); }
    if (pack) { T.add(rbox(0.3, 0.38, 0.15, 0.04, 0, 0.08, -0.2), fin(0x4a4a34, 0.95)); T.add(loft([[-0.19, 0, 0, 0.065, 0.065, 1], [0.19, 0, 0, 0.065, 0.065, 1]], { axis: 'y', seg: 14, sub: 1 }).rotateZ(Math.PI / 2).translate(0, 0.32, -0.2), cl); T.add(rbox(0.12, 0.1, 0.05, 0.015, 0.02, 0, -0.29), leather); for (const s of [1, -1]) T.add(rbox(0.04, 0.36, 0.012, 0.004, s * 0.11, 0.1, coat ? 0.19 : 0.135), leather); }
    if (apron) T.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.05; return [Math.sin(a) * (coat ? 0.205 : 0.17), 0.2 - v * 0.46, Math.cos(a) * (coat ? 0.2 : 0.14) + 0.03]; }, 14, 8), leather);
  });
  if (apron) for (const [sd, s] of [['l', 1], ['r', -1]]) { const FT = M4(J[`thigh_${sd}`], J[`calf_${sd}`].clone().sub(J[`thigh_${sd}`]), V(0.25 * s, 0.25, 1)); K.on(`thigh_${sd}`, FT, (T) => T.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.2; return [Math.sin(a) * 0.1, 0.03 - v * 0.36, Math.cos(a) * 0.105]; }, 10, 6), leather)); }
  K.strap(J.spine_01.clone().addScaledVector(V(0, 0.8, 0.5).normalize(), 0.012), V(0, 0.86, 0.5), ['pelvis', 'spine_01', 'spine_02'], 0.06, 0.008, leather, 0.002, true);
  for (const [sd, s] of [['l', 1], ['r', -1]]) {
    const cd = J[`foot_${sd}`].clone().sub(J[`calf_${sd}`]), L = cd.length(), FC = M4(J[`calf_${sd}`], cd, V(0.25 * s, 0.25, 1));
    K.on(`calf_${sd}`, FC, (A) => { A.add(loft([[-L * 0.45, 0, -0.014, 0.068, 0.074, 0.92], [-L * 0.7, 0, -0.008, 0.056, 0.063, 0.92], [-L, 0, 0, 0.046, 0.057, 0.95]], { axis: 'y', seg: 18, sub: 2 }), boot); A.add(loft([[-L * 0.42, 0, -0.014, 0.074, 0.08, 0.92], [-L * 0.5, 0, -0.014, 0.073, 0.079, 0.92]], { axis: 'y', seg: 18, sub: 1 }), leather); });
    const toe = J[`ball_${sd}`].clone().sub(J[`foot_${sd}`]).normalize(), xx = V(1, 0, 0).addScaledVector(toe, -toe.x).normalize(), F2 = new THREE.Matrix4().makeBasis(xx, V().crossVectors(toe, xx), toe).setPosition(J[`foot_${sd}`]);
    K.on(`foot_${sd}`, F2, (A) => A.add(loft([[-0.075, 0, -0.035, 0.033, 0.045, 0.85], [0, 0, -0.018, 0.043, 0.066, 0.86], [0.08, 0, -0.045, 0.046, 0.042, 0.82], [0.16, 0, -0.058, 0.047, 0.032, 0.8], [0.212, 0, -0.064, 0.03, 0.02, 0.85]], { seg: 18, sub: 3 }), boot));
  }
  const kit = K.mesh(mat, skel); if (stands) { const g = kit.geometry; kit.geometry = upright(D, null, D.lods, g, true).kit; g.dispose(); } group.add(body, kit); for (const m of [body, kit]) { m.castShadow = m.receiveShadow = true; m.boundingSphere = sphere; }
  group.scale.set(build[1], build[0], build[1]); // tall, short, broad, thin
  return { group, bones, dispose() { kit.geometry.dispose(); mat.dispose(); body.material.dispose(); skel.dispose(); } };
}

const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion(), qF = new THREE.Quaternion(), hip = V(), foot = V(), hand = V(), sh = V(), pole = V(), k_ = V(), e_ = V(), off = V();
// group origin between the feet, +z forward. phase in cycles; go 0..1 walking,
// run 0..1; sit = seat height or 0; arms hang|warm|gun|work|point; t seconds
export function poseFolk(r, { phase = 0, go = 0, stride = 0.3, run = 0, sit = 0, arms = 'hang', t = 0, headY = 0, headP = 0, talk = 0 } = {}) {
  const J = r.J || riderModel().J, B = r.bones, W = Math.PI * 2, w = phase * W, still = 1 - go, br = Math.sin(t * 1.7) * 0.012;
  r.walkBind ||= Object.fromEntries([['l'], ['r']].flatMap(([d]) => [['a' + d, limbBind(J[`upperarm_${d}`], J[`lowerarm_${d}`], J[`hand_${d}`])], ['g' + d, limbBind(J[`thigh_${d}`], J[`calf_${d}`], J[`foot_${d}`])]]));
  const reach = (A) => A.L1 + A.L2; r.size ||= r.J && r.J !== riderModel().J ? reach(r.walkBind.al) / 0.5166 : 1; const ka = r.size; // arms against the standard body
  const lean = go * (0.04 + run * 0.13) + (sit ? 0.22 : 0) + (arms === 'work' ? 0.4 : 0), yaw = Math.sin(w) * 0.16 * go, sway = Math.sin(t * 0.7) * 0.02 * still;
  // the bones are bound in the riding crouch, hips tipped 30 degrees and ribs 53: undo exactly that and they stand as they were modelled
  if (sit) E3(-0.45 + lean * 0.35, yaw, sway * 0.5, qP); else E3(-0.524 + lean * 0.35, yaw, sway * 0.5, qP); E3((sit ? -0.86 : -0.925) + lean + br, -yaw * 1.2, -sway, qC); E3(headP + br, headY, 0, qH);
  const L = r.walkBind.gl.L1 + r.walkBind.gl.L2; hip.set(sway * 0.6, sit ? sit + 0.1 : 0.09 + L * (0.99 - 0.036 * go) - run * go * 0.045 + Math.cos(w * 2) * (0.014 + 0.016 * run) * go, 0);
  off.set(0, J.thigh_l.y, J.thigh_l.z).sub(J.pelvis).applyQuaternion(qP); B.pelvis.quaternion.copy(qP); B.pelvis.position.copy(hip).sub(off);
  let prev = 'pelvis'; for (const [b, k] of [['spine_01', 0.3], ['spine_02', 0.65], ['spine_03', 1], ['neck_01', 1]]) {
    B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position);
    if (b === 'neck_01') B[b].quaternion.slerpQuaternions(qC, qH, 0.415); else B[b].quaternion.slerpQuaternions(qP, qC, k); prev = b;
  }
  B.head.position.subVectors(J.head, J.neck_01).multiplyScalar(NECK).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position); B.head.quaternion.copy(qH);
  for (const [sd, s] of [['l', 1], ['r', -1]]) {
    const u = (((phase + (s > 0 ? 0 : 0.5)) % 1) + 1) % 1, sw = u > 0.5 ? (u - 0.5) * 2 : -1; // stance, then swing
    const z = (sw < 0 ? 1 - u * 4 : -Math.cos(sw * Math.PI)) * stride * go, lift = sw < 0 ? 0 : Math.sin(sw * Math.PI) * (0.09 + run * 0.16) * go;
    hip.subVectors(J[`thigh_${sd}`], J.pelvis).applyQuaternion(qP).add(B.pelvis.position);
    if (sit) foot.set(s * 0.17, 0.09, 0.42 + s * 0.04); else foot.set(s * (0.125 - 0.04 * go), 0.09 + lift, z - 0.02 + (s > 0 ? 0.05 : -0.05) * still);
    pole.set(s * 0.22, 0.1, 1); limb(r, `thigh_${sd}`, `calf_${sd}`, r.walkBind['g' + sd], hip, foot, pole, k_, e_);
    E3(-0.46 + (sw < 0 ? 0 : (0.75 - sw * 1.1) * go * (0.5 + run * 0.5)), s * 0.12, 0, qF); B[`foot_${sd}`].position.copy(e_); B[`foot_${sd}`].quaternion.copy(qF);
    const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC).multiply(E3(0, s * 0.244, 0, qF)).premultiply(E3(0, s * 0.122, 0, qF)); // shoulders back from the bars
    sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    const a = -z / Math.max(stride, 0.01) * go; // arms answer the legs
    hand.set(s * (0.085 - run * go * 0.06), -0.497 + run * go * 0.2 + Math.abs(a) * 0.03, 0.05 + a * (0.17 + run * 0.08) + run * go * 0.16); pole.set(s * 0.35, -0.1, -1);
    if (arms === 'warm') hand.set(-s * 0.06, -0.24 + Math.sin(t * 1.3 + s) * 0.015, 0.36); else if (arms === 'gun') { hand.set(s > 0 ? -0.1 : 0.03, s > 0 ? -0.2 : -0.36, s > 0 ? 0.3 : 0.22); pole.set(s, -0.4, -0.3); } else if (arms === 'work') hand.set(-s * 0.05 + Math.sin(t * 5 + s) * 0.035, -0.3 + Math.sin(t * 7) * 0.02, 0.42); else if (sit) hand.set(-s * 0.03, -0.36, 0.26);
    if (talk && s < 0) hand.lerp(off.set(0.02 + Math.sin(t * 2.3) * 0.05, -0.2 + Math.sin(t * 3.1) * 0.05, 0.33), talk);
    hand.multiplyScalar(ka).add(sh); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, r.walkBind['a' + sd], sh, hand, pole, k_, e_);
    B[`hand_${sd}`].position.copy(e_); B[`hand_${sd}`].quaternion.copy(B[`lowerarm_${sd}`].quaternion);
  }
}
