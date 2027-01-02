// The twelve regulars. Everyone rides the same machine with the same limits as
// the player (see ai.js): what is written here is the RIDER, and it never
// changes, so a name comes to mean something. Order is grid order.
//
//   pace   how good they are, the lower the better (1.05 = 5% off a perfect run). How
//          much of it is left at which RIVAL SKILL: coach, below
//   dirt / wet   added to pace on dirt / in the rain (minus = quicker)
//   brake  share of the brakes they dare plan on (late brakers sit high)
//   exit   how early they get on the gas leaned over, 0..1
//   tight  extra commitment in tight bends, taken back in fast ones
//   line   how much of the best line they use: 1 clips every apex, 0 stays mid-road
//   late   metres after the best line that they turn in, - turns in early
//   lane   metres beside it that they like to keep, + to the left. Every rider has
//          a way of their own through a bend, so they do not follow each other in a row
//   weave  metres of wandering about on the line, and how much one bend differs from the next
//   slip   chance of botching a hard braking zone and running wide
//   fade   + starts hot and tires, - warms up and finishes strong
//   react  seconds asleep when the lights go
//   tow    hunts for slipstream; block: defends its line; push: + leans on
//          whoever is alongside, - gives them room
//   hang   how far they climb off the bike in a bend
//   form   how much one day differs from the next
const R = (name, tag, stars, o) => ({
  name, tag, stars,
  style: { pace: 1.1, dirt: 0, wet: 0, brake: 0.7, exit: 0.9, tight: 0, line: 0.9, weave: 1, slip: 0.03, fade: 0, react: 0.1, tow: 0, block: 0, push: 0, hang: 0.9, form: 0.012, ...o },
});

export const RIVALS = [
  R('K. BLAZE', 'THE CHAMPION', 5, { pace: 1.04, late: 4, lane: -0.7, brake: 0.82, exit: 1, line: 1, weave: 0.4, slip: 0.015, react: 0.05, block: 0.2, hang: 1 }),
  R('R. TORQUE', 'QUICK AT THE START', 4, { pace: 1.072, late: -7, lane: 0.6, brake: 0.62, exit: 1, line: 0.8, weave: 0.6, slip: 0.02, react: 0, hang: 0.75 }),
  R('M. SLIDER', 'VERY FAST ON DIRT', 4, { pace: 1.092, late: -8, lane: -0.5, dirt: -0.065, wet: -0.02, brake: 0.74, exit: 0.95, line: 0.8, weave: 1.4, slip: 0.04, hang: 0.8 }),
  R('J. APEX', 'RIDES THE PERFECT LINE', 5, { pace: 1.06, late: 0, lane: 0, dirt: 0.025, brake: 0.74, exit: 0.95, line: 1.12, weave: 0, slip: 0, form: 0.005, push: -0.3, hang: 1 }),
  R('D. NITRO', 'FAST, BUT OFTEN RUNS WIDE', 3, { pace: 1.045, late: 11, lane: 0.4, wet: 0.03, brake: 0.92, exit: 1, line: 0.95, weave: 1.6, slip: 0.34, fade: 0.05, react: 0, form: 0.03, hang: 1 }),
  R('T. VULTURE', 'WAITS IN YOUR SLIPSTREAM', 4, { pace: 1.078, late: 5, lane: -1, brake: 0.7, fade: -0.05, react: 0.25, tow: 1, weave: 0.4, slip: 0.015, hang: 0.9 }),
  R('A. RAPTOR', 'PUSHES AND BLOCKS', 3, { pace: 1.098, late: -5, lane: 0.8, brake: 0.8, line: 0.95, weave: 0.8, slip: 0.06, block: 0.45, push: 1, form: 0.018, hang: 0.95 }),
  R('S. COBRA', 'OVERTAKES BY BRAKING LATE', 4, { pace: 1.088, late: 13, lane: -0.2, wet: -0.03, brake: 0.95, exit: 0.8, weave: 0.3, slip: 0.04, tow: 0.4, hang: 0.95 }),
  R('L. DUSTER', 'STEADY, GOOD ON DIRT', 3, { pace: 1.125, late: -8, lane: -0.9, dirt: -0.045, brake: 0.62, exit: 0.85, line: 0.6, weave: 0.8, slip: 0.015, form: 0.006, hang: 0.65 }),
  R('P. HAIRPIN', 'BEST IN TIGHT BENDS', 3, { pace: 1.08, late: 8, lane: 0.9, brake: 0.72, exit: 0.9, tight: 0.12, line: 1.1, weave: 0.7, slip: 0.03, push: -0.6, hang: 1 }),
  R('G. CHICANE', 'WILL NOT LET YOU PAST', 2, { pace: 1.145, late: -12, lane: 0.5, brake: 0.62, exit: 0.8, line: 0.5, weave: 1, slip: 0.03, block: 1, push: 0.3, hang: 0.7 }),
  R('B. WOBBLE', 'SLOW, RIDES FOR FUN', 1, { pace: 1.2, late: 3, lane: -0.7, brake: 0.42, exit: 0.6, line: 0.35, weave: 2.4, slip: 0.16, react: 0.7, push: -1, form: 0.02, hang: 0.5 }),
];

// RIVAL SKILL, 1 to 10. A perfect run is this road on the best line there is (bestLine.js), at the limit of the
// tyres from start to finish, on the machine they have. Nobody can ride better than that, the player neither.
// BEHIND says how far off it the best of the twelve is, APART how much of the distance between them is left.
// So every level is two seconds or so on a road of two minutes, and at 8 the best of them rides like somebody
// who knows the road by heart. At 3 they are as written above. Turned down they lift early, brake timidly and
// make mistakes, turned up they stop making them. But nobody turns into anybody else:
// each keeps their own way through a bend, at 10 as well.
const BEST = Math.min(...RIVALS.map((r) => r.style.pace));
export const BEHIND = [0, 0.24, 0.145, 0.069, 0.054, 0.041, 0.027, 0.014, 0, 0, 0];
export const APART = [0, 0.9, 0.9, 0.85, 0.52, 0.3, 0.27, 0.24, 0.2, 0.18, 0.16];
const OWN = (st) => Math.round(st.pace * 1000) * 7 % 23 - 11; // those who do not say how they ride a bend have a way of their own all the same
const KEEN = [0, 0, 0, 0, 0.4, 0.7, 0.8, 0.9, 1, 1, 1];
const mix = (a, b, k) => a + (b - a) * k;
// extra: what this road and this weather do to them (dirt, wet)
export function coach(st, level, extra = 0) {
  const pace = 1 + BEHIND[level] + Math.max(0, st.pace + extra - BEST) * APART[level], h = KEEN[level], odd = OWN(st);
  st = { ...st, late: (st.late ?? odd) * (1 - 0.3 * h), lane: (st.lane ?? odd / 14) * (1 - 0.1 * h), vary: (3 + 5 * st.weave) * (1 - 0.3 * h) };
  if (level < 3) {
    const e = (3 - level) / 2;
    return {
      ...st, pace, gas: 1 - 0.25 * e, brake: st.brake * (1 - 0.3 * e), exit: st.exit * (1 - 0.35 * e),
      slip: st.slip + 0.08 * e, weave: st.weave + 0.6 * e, react: st.react + 0.5 * e, block: st.block * (1 - 0.6 * e),
    };
  }
  return {
    ...st, pace, brake: mix(st.brake, Math.max(st.brake, 0.92), h), exit: mix(st.exit, 1, h),
    line: mix(st.line, Math.max(st.line, 1), h * 0.5), slip: st.slip * (1 - 0.8 * h), weave: st.weave * (1 - 0.5 * h), react: st.react * (1 - h),
  };
}
