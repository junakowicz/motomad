// Contact sheet of the hunt's animals. In the dev page's console:
//   (await import('/tools/beasts.js')).sheet()
import * as THREE from 'three';
import { Herd, poseBeast, BODY } from '../src/game/beasts.js';
import { machineMat } from '../src/game/bikeParts.js';
export function sheet() {
  const W = 1440, H = 860, R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.setScissorTest(true);
  Object.assign(R.domElement.style, { position: 'fixed', inset: 0, zIndex: 99 }); document.body.append(R.domElement); const mat = machineMat();
  Object.keys(BODY).forEach((k, i) => [0, 1].forEach((side) => {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x8d8474); s.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a5540, 2.2)); const l = new THREE.DirectionalLight(0xffe2b8, 3.5); l.position.set(2, 3, 2); s.add(l);
    const a = new Herd(k, mat).make(); poseBeast(k, a.p, { phase: 0.2, run: side ? 1 : 0, t: 1 }); if (k === 'duck') a.group.position.y = 0.4; s.add(a.group);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a6a52 })); s.add(f);
    const c = new THREE.PerspectiveCamera(30, W / 3 / (H / 4), 0.05, 40), d = k === 'rat' ? 2 : 3.4; c.position.set(side ? d * 0.95 : d * 0.55, d * 0.4, side ? d * 0.1 : d * 0.75); c.lookAt(0, k === 'rat' ? 0.12 : 0.35, 0);
    const x = (i % 3) * W / 3, y = H - ((Math.floor(i / 3) * 2 + side + 1) * H) / 4; R.setViewport(x, y, W / 3, H / 4); R.setScissor(x, y, W / 3, H / 4); R.render(s, c);
  })); return R.domElement;
}
