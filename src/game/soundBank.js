// ---------------------------------------------------------------------------
// Baked sounds. tools/sound/*.mjs works them out ahead of time (hours of care
// that no laptop has to spend while you ride) and packs everything one thing
// needs into one file: public/sfx/<file>.mp3. The list of what lies where is a
// module of its own (src/game/sfx/<group>.js), in seconds.
// Every file starts with a click. Browsers disagree by up to a fortieth of a
// second about where an mp3 begins, and the click says where it really does.
//   { file: { key: [at, len, loop?] } }
// ---------------------------------------------------------------------------
export const MARK = 0.05; // where the click is, by the baker's clock

const packs = new WeakMap(); // per context: what is loaded or on its way

function cut(ctx, whole, list) {
  const sr = whole.sampleRate, n = whole.numberOfChannels, d0 = whole.getChannelData(0); let at = 0, top = 0;
  for (let i = 0, m = Math.floor(0.13 * sr); i < m; i++) { const v = Math.abs(d0[i]); if (v > top) { top = v; at = i; } }
  const off = at - MARK * sr, out = {};
  for (const k in list) {
    const [from, len, loop] = list[k], i0 = Math.max(0, Math.round(from * sr + off)), L = Math.max(1, Math.min(whole.length - i0, Math.round(len * sr))), b = ctx.createBuffer(n, L, sr);
    for (let c = 0; c < n; c++) b.copyToChannel(whole.getChannelData(c).subarray(i0, i0 + L), c);
    b.loops = !!loop; out[k] = b;
  }
  return out;
}

// -> { key: AudioBuffer }, or null when it cannot be had (whoever asks keeps a plain sound for that)
export function loadPack(ctx, file, list) {
  let mine = packs.get(ctx); if (!mine) packs.set(ctx, (mine = new Map()));
  if (!mine.has(file)) mine.set(file, fetch(`${import.meta.env.BASE_URL || '/'}sfx/${file}.mp3`).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a)).then((w) => cut(ctx, w, list)).catch((e) => { console.warn('sound', e.message); mine.delete(file); return null; }));
  return mine.get(file);
}
