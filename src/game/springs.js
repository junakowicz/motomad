// ---------------------------------------------------------------------------
// What stands between the wheels and the weight: springs, and a rider's arms and
// legs. The wheels follow the road, the weight follows the wheels, a moment late.
//
//   - A small hump is over before the weight has begun to rise: it goes into the
//     springs, and the faster you are the less of it you feel.
//   - Over a big one the weight is thrown up with it. When it rises further than
//     the springs can stretch, the wheels come off the ground.
//   - You leave with the speed the WEIGHT has upwards, not the one of the slope.
//
// The player's bike and everybody else's ride on the same springs (physics.js, ai.js).
// ---------------------------------------------------------------------------
const G = 9.81;
const ROAD = { w: 7.5, damp: 0.75 }, DIRT = { w: 6, damp: 0.7 }; // how quickly it swings, and how soon it stops. Softer = longer springs

export class Springs {
  constructor(dirt) { const k = dirt ? DIRT : ROAD; this.w2 = k.w * k.w; this.c = 2 * k.damp * k.w; this.sag = G / this.w2; this.deep = this.sag * 1.9; this.at(0); }
  // standing on the ground, at rest
  at(y) { this.y = y; this.v = 0; this.was = y; }
  // the wheels are moved without a push: up a kerb, or put somewhere else
  lift(d) { this.y += d; this.was += d; }
  // wheels at h, which rises at gv -> true when they can no longer reach the ground
  step(h, gv, dt) {
    if (Math.abs(this.y - h) > 1.5) this.at(h);
    const push = Math.max(-G, -this.w2 * (this.y - h) - this.c * (this.v - gv)); // the ground pushes, it never pulls
    this.v += push * dt; this.y += this.v * dt; this.was = h;
    if (this.y < h - this.deep) { this.y = h - this.deep; this.v = Math.max(this.v, gv); } // all the way in: from here on it is a stiff frame
    return this.y > h + this.sag;
  }
  // down again, falling at vy
  land(h, vy) { this.y = h + this.sag; this.v = vy; this.was = h; }
}
