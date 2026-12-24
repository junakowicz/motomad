// Bike bench: each machine photographed in the real game, with or without rider.
//   const S = await import('/tools/bikes.js'); await S.sheet([['gp500','riviera']], { rider: false })
import * as B from '/tools/moto.js';
export const Z = (eye, look, fov = 30) => ({ eye, look, fov });
export const VIEWS = [Z([3.0, 1.15, 1.7], [0, 0.6, 0]), Z([-3.0, 1.15, 1.7], [0, 0.6, 0]), Z([-2.2, 1.25, -2.7], [0, 0.6, 0])];
const out = document.createElement('canvas');
export function sheet(list, { rider = true, views = VIEWS, w = 640, h = 420, who = -1, frames = 40, at = 0.02 } = {}) {
  out.width = w * views.length; out.height = h * list.length; const c = out.getContext('2d'), info = [];
  list.forEach(([bike, track, o], r) => {
    B.start(track, { at, speed: 0, solo: who < 0, pack: who >= 0, bike, ...o }); B.drive(() => ({ steer: 0, throttle: 0, brake: 1 }));
    for (let i = 0; i < frames; i++) B.step();
    const m = who < 0 ? B.G.playerMesh : B.G.aiMeshes[who].group; B.G.playerRider.group.visible = rider;
    B.shoot(views, { w, h, cols: views.length, who }); c.drawImage([...document.querySelectorAll('canvas')].find((x) => x.style.zIndex === '100001'), 0, r * h);
    let t = 0, d = 0; m.traverse((x) => { if (x.isMesh && x.visible) { d++; t += (x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count) / 3; } }); info.push([bike, Math.round(t), d]);
  });
  B.drive(null); out.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#222;z-index:100002'; document.body.appendChild(out); return JSON.stringify(info);
}
export { B };
