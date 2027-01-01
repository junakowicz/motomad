// The twelve regulars. Everyone rides the same machine with the same limits as
// the player (see ai.js): what is written here is the RIDER, and it never
// changes, so a name comes to mean something. Order is grid order.
//
//   pace   how far off this road's perfect run they ride (1.05 = 5% slower)
//   dirt / wet   added to pace on dirt / in the rain (minus = quicker)
//   brake  share of the brakes they dare plan on (late brakers sit high)
//   exit   how early they get on the gas leaned over, 0..1
//   tight  extra commitment in tight bends, taken back in fast ones
//   line   1 clips every apex, 0 stays mid-road
//   weave  metres of wandering about on the line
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
  R('K. BLAZE', 'THE CHAMPION', 5, { pace: 1.05, brake: 0.82, exit: 1, line: 1, weave: 0.4, slip: 0.015, react: 0.05, block: 0.2, hang: 1 }),
  R('R. TORQUE', 'QUICK AT THE START', 4, { pace: 1.072, brake: 0.62, exit: 1, line: 0.8, weave: 0.6, slip: 0.02, react: 0, hang: 0.75 }),
  R('M. SLIDER', 'VERY FAST ON DIRT', 4, { pace: 1.092, dirt: -0.045, wet: -0.02, brake: 0.74, exit: 0.95, line: 0.7, weave: 1.4, slip: 0.04, hang: 0.8 }),
  R('J. APEX', 'RIDES THE PERFECT LINE', 5, { pace: 1.06, dirt: 0.025, brake: 0.74, exit: 0.95, line: 1.12, weave: 0, slip: 0, form: 0.005, push: -0.3, hang: 1 }),
  R('D. NITRO', 'FAST, BUT OFTEN RUNS WIDE', 3, { pace: 1.045, wet: 0.03, brake: 0.92, exit: 1, line: 0.95, weave: 1.6, slip: 0.34, fade: 0.05, react: 0, form: 0.03, hang: 1 }),
  R('T. VULTURE', 'WAITS IN YOUR SLIPSTREAM', 4, { pace: 1.078, brake: 0.7, fade: -0.05, react: 0.25, tow: 1, weave: 0.4, slip: 0.015, hang: 0.9 }),
  R('A. RAPTOR', 'PUSHES AND BLOCKS', 3, { pace: 1.098, brake: 0.8, line: 0.95, weave: 0.8, slip: 0.06, block: 0.45, push: 1, form: 0.018, hang: 0.95 }),
  R('S. COBRA', 'OVERTAKES BY BRAKING LATE', 4, { pace: 1.088, wet: -0.03, brake: 0.95, exit: 0.8, weave: 0.3, slip: 0.04, tow: 0.4, hang: 0.95 }),
  R('L. DUSTER', 'STEADY, GOOD ON DIRT', 3, { pace: 1.125, dirt: -0.045, brake: 0.62, exit: 0.85, line: 0.6, weave: 0.8, slip: 0.015, form: 0.006, hang: 0.65 }),
  R('P. HAIRPIN', 'BEST IN TIGHT BENDS', 3, { pace: 1.08, brake: 0.72, exit: 0.9, tight: 0.12, line: 1.1, weave: 0.7, slip: 0.03, push: -0.6, hang: 1 }),
  R('G. CHICANE', 'WILL NOT LET YOU PAST', 2, { pace: 1.145, brake: 0.62, exit: 0.8, line: 0.5, weave: 1, slip: 0.03, block: 1, push: 0.3, hang: 0.7 }),
  R('B. WOBBLE', 'SLOW, RIDES FOR FUN', 1, { pace: 1.2, brake: 0.42, exit: 0.6, line: 0.35, weave: 2.4, slip: 0.16, react: 0.7, push: -1, form: 0.02, hang: 0.5 }),
];

// RIVAL SKILL. level is the rung it stands for (RUNGS in bikes.js, which is also where it changes the
// machine). Rung 5 is the rider as written above. Here it changes the rider: turned down they lift early, brake
// timidly and make mistakes; turned up they close in on the road's perfect run,
// and are there at 8.
const mix = (a, b, k) => a + (b - a) * k;
export function coach(st, level) {
  if (level === 5) return st;
  if (level < 5) {
    const e = (5 - level) / 4;
    return {
      ...st, pace: st.pace + 0.2 * e, gas: 1 - 0.25 * e, brake: st.brake * (1 - 0.3 * e), exit: st.exit * (1 - 0.35 * e),
      slip: st.slip + 0.08 * e, weave: st.weave + 0.6 * e, react: st.react + 0.5 * e, block: st.block * (1 - 0.6 * e),
    };
  }
  const h = Math.min(1, (level - 5) / 3);
  return {
    ...st, pace: mix(st.pace, 1 + (st.pace - 1) * 0.2, h), brake: mix(st.brake, Math.max(st.brake, 0.92), h), exit: mix(st.exit, 1, h),
    line: mix(st.line, Math.max(st.line, 1), h), slip: st.slip * (1 - 0.8 * h), weave: st.weave * (1 - 0.7 * h), react: st.react * (1 - h),
  };
}
