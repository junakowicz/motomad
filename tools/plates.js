// ---------------------------------------------------------------------------
// Menu plates. Drives the real game, stops on a stage, hides the traffic and
// photographs the place: graded colour, depth, a light probe where the bike
// will stand, and the sun. src/ui/menuScene.js rebuilds it in relief.
//
//   node tools/plate-server.mjs, npm run dev, then in the browser console:
//   const P = await import('/tools/plates.js'); await P.all();
// ---------------------------------------------------------------------------
import * as THREE from '/node_modules/three/build/three.module.js';
import { Game } from '/src/game/Game.js';
import { TRACKS } from '/src/game/tracks.js';
import { SHOTS } from '/tools/shots.js';

const W = 2400, H = 1170, DW = 400, DH = 195, FOV = 48, NEAR = 2;
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
let G = null, host = null;

export function open(id, opts = {}) {
  close();
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000';
  document.body.appendChild(host);
  const r0 = Math.random; let n = 0;
  Math.random = () => (n++ === 0 ? 0.9 : r0()); // never raining
  try { G = new Game(host, { bikeId: 'gp500', trackId: id, quality: 2, ...opts }); } finally { Math.random = r0; }
  G.renderer.setAnimationLoop(null);
  G.renderer.setPixelRatio(1);
  G.raceT = -9;
  return G;
}
export function close() {
  if (G) { G.dispose(); G.renderer.forceContextLoss(); G = null; }
  if (host) { host.remove(); host = null; }
}

// stand at a stage fraction and frame the shot in the anchor's own axes:
// +z down the road, origin where the bike's tyres will be
export function frame(shot, w = W, h = H) {
  const g = G, t = g.track, s = shot.at * t.length;
  g.renderer.setSize(w, h, false); g.fx.resize(w, h); g.gdepth.resize(w, h);
  g.fx.uniforms.uFinish.value = 0;
  g.player.placeAt(s, shot.lat ?? 0); g.player.speed = 0; g.snapCamera();
  for (let i = 0; i < 6; i++) { g._last = performance.now() - 16; g.frame(); }
  const hide = [g.playerMesh, g.playerShadow, ...g.aiMeshes.map((m) => m.group)];
  for (const k of ['gunships', 'tankers', 'launchers', 'drones']) for (const v of g[k]?.list || []) hide.push(v.mesh);
  for (const o of g.scene.children) if (o.isPoints || o.isSprite || o.material?.transparent && o.material?.blending === THREE.AdditiveBlending) hide.push(o);
  if (g.world.head) hide.push(g.world.head); // nobody's headlight
  for (const o of hide) if (o) o.visible = false;
  const a = t.interpAt(s), b = t.interpAt(Math.min(s + 4, t.length - 1));
  const slope = Math.atan2(b.y - a.y, 4), lat = shot.lat ?? 0;
  const M = new THREE.Matrix4().compose(
    new THREE.Vector3(a.x + a.nx * lat, a.y, a.z + a.nz * lat),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-slope, a.angle + (shot.yaw ?? 0), 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const cam = g.camera, eye = new THREE.Vector3(...(shot.eye ?? [1.15, 0.8, -3.9])), look = new THREE.Vector3(...(shot.look ?? [1.0, 1.35, 6]));
  cam.fov = FOV; cam.aspect = w / h; cam.near = 0.1; cam.updateProjectionMatrix();
  cam.position.copy(eye).applyMatrix4(M); cam.up.set(0, 1, 0); cam.lookAt(look.clone().applyMatrix4(M)); cam.updateMatrixWorld();
  g.world.update(cam.position, a, 0.001, s);
  for (const o of hide) if (o) o.visible = false;
  g.fx.cut(); g.fx.render(g.scene, cam, 0);
  return { M, eye, look, s };
}

const post = async (name, blob) => {
  const r = await fetch(`http://localhost:5199/${name}`, { method: 'POST', body: new Blob([blob]) });
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return +(await r.text());
};
const blobOf = (cv, type, q) => new Promise((ok) => cv.toBlob(ok, type, q));
function canvasFrom(px, w, h) { // GL rows run bottom-up
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const im = new ImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  cv.getContext('2d').putImageData(im, 0, 0); return cv;
}
function pass(frag, uniforms, w, h) {
  const r = G.renderer, rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q);
  r.setRenderTarget(rt); r.render(sc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px);
  r.setRenderTarget(null); rt.dispose(); mat.dispose(); return canvasFrom(px, w, h);
}

export async function capture(id) {
  const shot = SHOTS[id]; open(id, shot.reverse ? { reverse: true } : {});
  frame(shot); // the very first frame still has the rider in it
  const { M, eye, look, s } = frame(shot), g = G, r = g.renderer, cam = g.camera;
  const color = document.createElement('canvas'); color.width = W; color.height = H; color.getContext('2d').drawImage(r.domElement, 0, 0);
  const small = document.createElement('canvas'); small.width = 480; small.height = 234; const sx = small.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(color, 0, 0, 480, 234);
  // disparity; across an edge the nearer surface wins, so silhouettes stay whole
  const depth = pass(`precision highp float; varying vec2 vUv; uniform sampler2D tD; uniform vec2 uPx; uniform float n,f;
    float z(vec2 u){ float d=texture2D(tD,u).x; return n*f/(f-(f-n)*d); }
    void main(){ float c=z(vUv),m=c; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) m=min(m,z(vUv+vec2(x,y)*uPx*.75)); float d=m<c*.87?m:c; gl_FragColor=vec4(vec3(clamp(${NEAR.toFixed(1)}/d,0.,1.)),1.); }`,
    { tD: { value: g.fx.rt.depthTexture }, uPx: { value: new THREE.Vector2(1 / DW, 1 / DH) }, n: { value: cam.near }, f: { value: cam.far } }, DW, DH);
  // light probe in anchor space, square-root encoded up to 9
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cc = new THREE.CubeCamera(0.3, cam.far, rt); cc.position.set(0, 0.9, 0).applyMatrix4(M); g.scene.add(cc); cc.update(r, g.scene); g.scene.remove(cc);
  const probe = pass(`precision highp float; varying vec2 vUv; uniform samplerCube tE; uniform mat3 uM;
    void main(){ float az=(vUv.x-.5)*6.2831853, el=(vUv.y-.5)*3.14159265; vec3 d=uM*vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)); gl_FragColor=vec4(sqrt(min(textureCube(tE,d,1.).rgb,vec3(9.))/9.),1.); }`,
    { tE: { value: rt.texture }, uM: { value: new THREE.Matrix3().setFromMatrix4(M) } }, 128, 64);
  rt.dispose();
  const half = new Uint16Array(4); r.readRenderTargetPixels(g.fx.eye[0], 0, 0, 1, 1, half);
  const key = g.fx.uniforms.uKey.value, lum = THREE.DataUtils.fromHalfFloat(half[0]);
  const inv = new THREE.Matrix4().copy(M).invert(), sun = g.world.sky.sunDir.clone().transformDirection(inv);
  const f3 = (v) => v.toArray().map((x) => +x.toFixed(4));
  const meta = {
    fov: FOV, aspect: W / H, near: NEAR, eye: f3(eye), look: f3(look), sunDir: f3(sun),
    sun: f3(new THREE.Vector3(g.world.sun.color.r, g.world.sun.color.g, g.world.sun.color.b)), sunK: +g.world.sun.intensity.toFixed(3),
    lit: shot.sun ?? 1, air: shot.air || 'dust',
    fog: `#${g.scene.fog.color.clone().getHexString()}`, night: !!g.trackDef.night,
    exposure: +(g.fx.exposure * Math.min(3.4, Math.max(0.62, (key.x / Math.max(lum, 0.001)) ** key.y))).toFixed(3),
    km: +(g.track.length / 1000).toFixed(1), at: +(s / g.track.length).toFixed(3),
  };
  const bytes = [await post(`${id}.webp`, await blobOf(color, 'image/webp', 0.84)), await post(`${id}-s.webp`, await blobOf(small, 'image/webp', 0.8)),
    await post(`${id}-d.png`, await blobOf(depth, 'image/png')), await post(`${id}-e.png`, await blobOf(probe, 'image/png'))];
  close();
  return { meta, bytes };
}

export async function all(ids = TRACKS.map((t) => t.id)) {
  const old = await fetch('/plates/plates.json').then((r) => r.json()).catch(() => ({}));
  const log = {};
  for (const id of ids) { const { meta, bytes } = await capture(id); old[id] = meta; log[id] = bytes; await new Promise((r) => setTimeout(r, 60)); }
  await post('plates.json', new Blob([`{\n${Object.entries(old).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`]));
  return log;
}

// contact sheet of candidate positions, for choosing SHOTS
export function scout(id, ats, base = {}) {
  open(id); const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const x = cv.getContext('2d');
  ats.forEach((at, i) => { frame({ ...base, ...(typeof at === 'object' ? at : { at }) }, 1024, 500); const X = (i % 2) * 512, Y = Math.floor(i / 2) * 256; x.drawImage(G.renderer.domElement, X, Y, 512, 250); x.fillStyle = '#fff'; x.font = '14px monospace'; x.fillText(`${id} ${JSON.stringify(at)}`, X + 6, Y + 16); });
  close(); let im = document.getElementById('SCOUT'); if (!im) { im = document.createElement('img'); im.id = 'SCOUT'; im.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:100000'; document.body.appendChild(im); }
  im.src = cv.toDataURL('image/jpeg', 0.9);
}
