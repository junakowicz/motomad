import { AIRider, PLAIN } from './ai.js';

// How boldly somebody has to ride to be so and so much slower than a perfect run on this very road and machine.
// The rider of ai.js goes over the road alone, a few times: at the limit of the tyres on the best line, which is
// the perfect run (ideal, in seconds), then more and more carefully, and all of it once more on half of the line.
// Returned is skill(ratio, line): the boldness that gives ideal * ratio for a rider who uses so much of the line.
const BOLD = [0.97, 0.85, 0.72, 0.6], DT = 1 / 40;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function paceOn(track, bike) {
  const alone = (skill, line) => { const a = new AIRider(track, bike, { skill, style: { ...PLAIN, line }, startS: 0 }); let t = 0; a.speed = 15; while (a.progress < track.finishS && t < 600) { a.step(DT, 9); t += DT; } return t; };
  const on = BOLD.map((k) => alone(k, 1)), half = BOLD.map((k) => alone(k, 0.5)), ideal = on[0];
  const skill = (ratio, line = 1) => {
    const want = ideal * ratio, t = on.map((x, n) => x + (half[n] - x) * 2 * (1 - clamp(line, 0, 1)));
    for (let n = 1; n < t.length; n++) if (want <= t[n]) return BOLD[n - 1] + (BOLD[n] - BOLD[n - 1]) * clamp((want - t[n - 1]) / Math.max(1e-3, t[n] - t[n - 1]), 0, 1);
    return BOLD[BOLD.length - 1];
  };
  return { ideal, skill };
}
