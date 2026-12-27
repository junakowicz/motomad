// ---------------------------------------------------------------------------
// Town postcards for the map's ENTER button: each settlement seen from over
// the rooftops.
//
//   node tools/plate-server.mjs, npm run dev, then in the browser console:
//   const T = await import('/tools/towns.js'); await T.all();
// ---------------------------------------------------------------------------
import { HubWorld } from '/src/game/hub.js';
import { SETTLEMENTS } from '/src/game/rpg.js';

const W = 1120, H = 630, FOV = 30;
const post = async (name, blob) => { const r = await fetch(`http://localhost:5199/${name}`, { method: 'POST', body: new Blob([blob]) }); if (!r.ok) throw new Error(`${name}: ${r.status}`); return +(await r.text()); };
const blobOf = (cv, type, q) => new Promise((ok) => cv.toBlob(ok, type, q));

// per town: [yaw, pitch, distance, look x, y, z] where the default hides the best of it
const VIEW = { ember: [0.98, 0.3, 40, 0, 2.6, 0], lastlight: [0.8, 0.13, 44, -2, 5.4, -2], oracle: [0.66, 0.17, 42, -2, 5.2, -2], gantry: [0.86, 0.24, 38, -2, 3.4, -1], tomorrow: [0.92, 0.25, 36, -2, 3, -1], mothercap: [0.86, 0.1, 42, -3, 6, -3], lowwater: [0.86, 0.12, 48, -4, 6.4, -4], noon: [0.76, 0.06, 56, -4, 10, -4], monomer: [0.86, 0.12, 46, -3, 6.4, -4], marrow: [0.86, 0.12, 46, -3, 6.4, -4], bitomer: [0.86, 0.12, 46, -3, 6.4, -4] };
const DEF = [0.98, 0.27, 34, -1, 2.4, 0];

export async function shoot(id, view = VIEW[id] || DEF) {
  const host = document.createElement('div'); host.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:99999;opacity:.01`; document.body.appendChild(host);
  const hub = new HubWorld(host, id, SETTLEMENTS[id].name, {});
  hub.locked = true; for (let i = 1; i < 4; i++) hub._tick(performance.now() + i * 16);
  hub.disposed = true; await new Promise((ok) => setTimeout(ok, 0)); // its own loop ends here
  const { renderer: R, camera: C, fx } = hub, [yaw, pitch, D, x, y, z] = view;
  R.setPixelRatio(1); R.setSize(W, H, false); fx.resize(W, H);
  hub.player.g.visible = hub.pm.group.visible = hub.dust.visible = hub.bikePin.visible = false; for (const n of hub.npcs) n.pin.visible = false;
  hub.U.hero.value.set(9999, 0, 0); hub.U.lens.value.set(9999, 9, 0); // no cutaway
  C.fov = FOV; C.aspect = W / H; C.near = 1; C.updateProjectionMatrix();
  C.position.set(x + Math.sin(yaw) * Math.cos(pitch) * D, y + Math.sin(pitch) * D, z + Math.cos(yaw) * Math.cos(pitch) * D); C.lookAt(x, y, z); C.updateMatrixWorld();
  hub.sky.dome.position.copy(C.position); hub.flora.update(C.position);
  hub.sun.target.position.set(0, 0, 0); hub.sun.position.copy(hub.sky.sunDir).multiplyScalar(130); hub.sun.target.updateMatrixWorld();
  for (let i = 0; i < 60; i++) fx.render(hub.scene, C, 0.05); // let the exposure settle
  const color = document.createElement('canvas'); color.width = W; color.height = H; color.getContext('2d').drawImage(R.domElement, 0, 0);
  hub.dispose(); host.remove(); return { color };
}

export async function all(ids = Object.keys(SETTLEMENTS)) {
  const files = []; // all shot before any is sent: a new file in public/ makes vite reload the page
  for (const id of ids) { const { color } = await shoot(id); files.push([`town-${id}.webp`, await blobOf(color, 'image/webp', 0.84)]); }
  return Promise.all(files.map(([n, b]) => post(n, b)));
}

// contact sheet, for choosing VIEW
export async function sheet(views = null, ids = Object.keys(SETTLEMENTS)) {
  const cv = document.createElement('canvas'); cv.width = 1440; cv.height = 810; const x = cv.getContext('2d'); let i = 0;
  for (const id of ids) for (const v of views || [undefined]) { const { color } = await shoot(id, v); x.drawImage(color, (i % 3) * 480, Math.floor(i / 3) * 270, 480, 270); x.fillStyle = '#fff'; x.font = '16px monospace'; x.fillText(id, (i % 3) * 480 + 8, Math.floor(i / 3) * 270 + 18); i++; }
  let im = document.getElementById('SCOUT'); if (!im) { im = document.createElement('img'); im.id = 'SCOUT'; im.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:100000;object-fit:contain;background:#000'; im.onclick = () => im.remove(); document.body.appendChild(im); } im.src = cv.toDataURL('image/jpeg', 0.9);
}
