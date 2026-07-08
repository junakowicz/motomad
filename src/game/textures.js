import * as THREE from 'three';

// Procedural canvas textures — the whole game stays asset-free.
// Everything here is generated once at track/bike build time.

// deterministic tiny PRNG so textures don't reshuffle between mounts
function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shade(hex, f) {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  const t = f < 0 ? 0 : 255;
  const p = Math.abs(f);
  const c = (x) => Math.round(x + (t - x) * p);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

// generic ground/surface tile: base colour + speckle noise + faint patches
export function makeTile(baseHex, { density = 750, size = 2.4, contrast = 0.15 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const rng = lcg(baseHex ^ 0x9e3779b9);
  g.fillStyle = shade(baseHex, 0);
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < density; i++) {
    g.fillStyle = shade(baseHex, (rng() - 0.5) * 2 * contrast);
    const s = size * (0.5 + rng());
    g.fillRect(rng() * 128, rng() * 128, s, s);
  }
  // broad soft patches for large-scale variation
  for (let i = 0; i < 9; i++) {
    g.fillStyle = shade(baseHex, (rng() - 0.5) * 0.12);
    g.globalAlpha = 0.28;
    g.beginPath();
    g.arc(rng() * 128, rng() * 128, 12 + rng() * 22, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// gradient sky dome; night gets stars and a moon, day gets soft clouds.
// The texture wraps a full 360° dome, so it needs real resolution — at
// 256 px a 2 px star smears into a degrees-wide blob.
export function makeSky({ horizon, zenith, night = false }) {
  const W = 1024, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const rng = lcg((horizon ^ zenith) + (night ? 7 : 0));
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, shade(zenith, 0));
  grad.addColorStop(0.72, shade(horizon, night ? 0.02 : 0.06));
  grad.addColorStop(1, shade(horizon, night ? 0.1 : 0.3)); // bright band at the horizon
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  if (night) {
    for (let i = 0; i < 420; i++) {
      const y = rng() * H * 0.7;
      g.globalAlpha = 0.25 + rng() * 0.75;
      g.fillStyle = rng() > 0.8 ? '#cfe0ff' : '#ffffff';
      const s = rng() > 0.92 ? 2 : 1;
      g.fillRect(rng() * W, y, s, s);
    }
    g.globalAlpha = 1;
    // the moon, with a soft halo
    const mx = W * 0.72, my = H * 0.26;
    const mg = g.createRadialGradient(mx, my, 6, mx, my, 52);
    mg.addColorStop(0, 'rgba(230,236,255,0.85)');
    mg.addColorStop(0.35, 'rgba(230,236,255,0.2)');
    mg.addColorStop(1, 'rgba(230,236,255,0)');
    g.fillStyle = mg;
    g.fillRect(mx - 60, my - 60, 120, 120);
    g.fillStyle = '#e6ecff';
    g.beginPath();
    g.arc(mx, my, 16, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(180,190,220,0.5)';
    g.beginPath();
    g.arc(mx - 5, my - 4, 4, 0, Math.PI * 2);
    g.arc(mx + 6, my + 6, 3, 0, Math.PI * 2);
    g.fill();
  } else {
    g.filter = 'blur(7px)';
    for (let i = 0; i < 16; i++) {
      g.globalAlpha = 0.1 + rng() * 0.14;
      g.fillStyle = '#ffffff';
      const y = H * 0.45 + rng() * H * 0.33;
      const w = 60 + rng() * 130;
      g.beginPath();
      g.ellipse(rng() * W, y, w, 10 + rng() * 16, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.filter = 'none';
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping; // seamless around the dome
  tex.anisotropy = 4;
  return tex;
}

// tunnel / bridge concrete: noisy grey with panel joints
export function makeConcrete() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const rng = lcg(0xc0c0);
  const base = 0x40404a;
  g.fillStyle = shade(base, 0);
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    g.fillStyle = shade(base, (rng() - 0.5) * 0.2);
    g.fillRect(rng() * 128, rng() * 128, 2.5, 2.5);
  }
  g.fillStyle = shade(base, -0.35);
  for (let y = 20; y < 128; y += 42) g.fillRect(0, y, 128, 2);
  g.globalAlpha = 0.35;
  g.fillRect(63, 0, 1.5, 128);
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// bike livery: body colour, accent slash, white roundel with the race number
export function makeLivery(bodyHex, accentHex, number) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = shade(bodyHex, 0);
  g.fillRect(0, 0, 128, 128);
  g.save();
  g.translate(64, 64);
  g.rotate(-0.5);
  g.fillStyle = shade(accentHex, 0);
  g.fillRect(-110, 26, 220, 20);
  g.fillStyle = '#ffffff';
  g.fillRect(-110, 50, 220, 6);
  g.restore();
  g.fillStyle = '#f4f4f4';
  g.beginPath();
  g.arc(64, 52, 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#181820';
  g.font = 'bold 40px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(number), 64, 55);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  return tex;
}

// rider leathers: base colour with darker panel seams and pad highlights
export function makeSuit(suitHex) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = shade(suitHex, 0);
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = shade(suitHex, 0.1);
  g.fillRect(8, 6, 48, 16);
  g.fillRect(8, 36, 48, 14);
  g.strokeStyle = shade(suitHex, -0.4);
  g.lineWidth = 2;
  for (const y of [4, 24, 34, 52]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(64, y);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(32, 0);
  g.lineTo(32, 64);
  g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// helmet: racing stripe over the top
export function makeHelmet(helmetHex, accentHex) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = shade(helmetHex, 0);
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#ffffff';
  g.fillRect(52, 0, 4, 64);
  g.fillRect(72, 0, 4, 64);
  g.fillStyle = shade(accentHex, 0);
  g.fillRect(56, 0, 16, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// tyre: dark rubber with tread grooves
export function makeTire() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rng = lcg(0x71b3);
  g.fillStyle = '#17171b';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#212129';
  for (let y = 2; y < 64; y += 7) g.fillRect(0, y, 64, 2);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = rng() > 0.5 ? '#1c1c22' : '#101014';
    g.fillRect(rng() * 64, rng() * 64, 1.6, 1.6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// radial glow disc — the visible sun: hot white core, warm falloff to nothing
export function makeGlow(coreHex = '#fffdf2', haloHex = '255, 235, 180') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0.0, coreHex);
  g.addColorStop(0.16, coreHex);
  g.addColorStop(0.3, `rgba(${haloHex}, 0.55)`);
  g.addColorStop(0.6, `rgba(${haloHex}, 0.14)`);
  g.addColorStop(1.0, `rgba(${haloHex}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
