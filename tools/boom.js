// Explosion bench: a contact sheet of one blast through time.
//   const F = await import('/tools/boom.js'); F.film('riviera', 0.12, (G, q) => G.boom(q, 1.5), [0.05, 0.5, 2], view)
import * as B from '/tools/moto.js';
export { B };
export const Z = (e, l, f = 50) => ({ eye: e, look: l, fov: f });
export const WIDE = Z([0, 2, -5], [0, 4, 20], 60);
export const TIMES = [0.02, 0.08, 0.2, 0.45, 0.8, 1.3, 2, 3, 4.5];
let out = null;
export function film(id, at, fire, times = TIMES, view = WIDE, { d = 20, x = 0, y = 0.8, W = 640, H = 400, C = 3, speed = 0 } = {}) {
  B.start(id, { at, speed, solo: true }); const G = B.G, P = G.player; B.drive(() => ({ steer: 0, throttle: speed ? 0.6 : 0, brake: 0 }));
  for (let i = 0; i < 20; i++) B.step();
  const s = Math.sin(P.heading), c = Math.cos(P.heading), q = { x: P.x + s * d + c * x, y: P.y + y, z: P.z + c * d - s * x }; fire(G, q);
  // the bench looks through its own cameras: give each one its own ground depth
  if (!G.fx.benched) { G.fx.benched = true; const r = G.fx.render.bind(G.fx); G.fx.render = (sc, cam, ...a) => { G.gdepth.render(sc, cam); return r(sc, cam, ...a); }; }
  const o = document.createElement('canvas'); o.width = W * C; o.height = H * Math.ceil(times.length / C); const g = o.getContext('2d'); let k = 0;
  times.forEach((t, i) => { while (k < t * 60) { B.step(); k++; } B.shoot([view], { w: W, h: H, cols: 1 }); g.drawImage([...document.querySelectorAll('canvas')].find((e) => e.style.zIndex === '100001'), (i % C) * W, Math.floor(i / C) * H); });
  out?.remove(); out = o; o.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#222;z-index:100002'; document.body.appendChild(o); return o;
}
// hand the sheet to a local receiver: await F.send('http://127.0.0.1:5199/name.jpg')
export const send = async (url) => fetch(url, { method: 'POST', body: await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.88)) }).then((r) => r.text());
