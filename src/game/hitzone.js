// ---------------------------------------------------------------------------
// What a bike can ride into on the road: trucks, armour, and aircraft that came
// down on it. You crash where you see it touch, and not before, and there is no
// way through a bumper either. Rivals are held to the very same outline.
//
//   a truck     a box as wide and long as it is built (zone in convoy.js)
//   a wreck     lies as it fell, so its outline is taken from what is there
//   the bike    front wheel, bars and knees, rear wheel; not one fat point
// ---------------------------------------------------------------------------
const BIKE = [[0.78, 0.17], [0.05, 0.33], [-0.78, 0.2]]; // metres ahead of the middle, half width there
const CELL = 0.4, TALL = 1.5, key = (i, j) => (i + 2048) * 4096 + (j + 2048);

// everything of a mesh that is low enough to hit, as squares on the ground
function outline(v) {
  const o = v.mesh, at = o.position, y0 = at.y - 1.2, y1 = at.y + TALL, cells = new Set(), p = at.clone(), blades = new Set([v.rotor, v.tailRotor]);
  o.updateMatrixWorld(true);
  const walk = (m) => {
    if (!m.visible || blades.has(m)) return; // a thin blade stops nobody
    const P = m.isMesh && m.geometry.attributes.position;
    if (P) for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (p.y > y0 && p.y < y1) cells.add(key(Math.floor((p.x - at.x) / CELL), Math.floor((p.z - at.z) / CELL))); }
    for (const c of m.children) walk(c);
  };
  walk(o); return { dead: v.dead, cells };
}

// does a bike standing at x, y, z with its nose along `yaw` touch it
export function touches(v, x, y, z, yaw) {
  const m = v.mesh, dx = x - m.position.x, dz = z - m.position.z;
  if (dx * dx + dz * dz > 81 || Math.abs(y - m.position.y) > 3.5) return false;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), Z = v.kind?.zone;
  if (Z) {
    const s = Math.sin(m.rotation.y), c = Math.cos(m.rotation.y);
    return BIKE.some(([f, r]) => {
      const px = dx + fx * f, pz = dz + fz * f, a = Math.max(0, Math.abs(px * c - pz * s) - Z[0]), l = px * s + pz * c, b = Math.max(0, Z[1] - l, l - Z[2]);
      return a * a + b * b < r * r;
    });
  }
  if (!v.shape || v.shape.dead !== v.dead) v.shape = outline(v);
  return BIKE.some(([f, r]) => {
    const px = dx + fx * f, pz = dz + fz * f, R = r + CELL * 0.4;
    for (let i = Math.floor((px - R) / CELL); i <= Math.floor((px + R) / CELL); i++) for (let j = Math.floor((pz - R) / CELL); j <= Math.floor((pz + R) / CELL); j++) {
      if (v.shape.cells.has(key(i, j)) && Math.hypot((i + 0.5) * CELL - px, (j + 0.5) * CELL - pz) < R) return true;
    }
    return false;
  });
}
