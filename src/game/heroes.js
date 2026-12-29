// ---------------------------------------------------------------------------
// Whoever rides is a hero, not somebody from a town. Their bodies are modelled
// (tools/blender/hero): a man and a woman, and of each a stronger, a heavier and a
// leaner one, on the very skin and bones the ordinary people have, so clothes,
// straps, damage and cubes work on both. rider.js loads them as a model of their
// own; here is only how much of which there is in a build.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// F: flesh() of physique.js, which counts for ordinary people. Nobody who rides gets fat or thin the way they do: weight goes on all over, and the lean ones are wiry
export function trained(F) { const fat = clamp(F.fat * 0.85, 0, 1.1); return { w: F.w, fat, mus: clamp(F.mus, 0, 1.15) * (1 - 0.45 * Math.min(1, fat)), thin: clamp(F.thin, 0, 1.1) }; }
