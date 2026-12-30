// ---------------------------------------------------------------------------
// A renderer that is done with. What it had on the graphics card goes at once,
// not whenever the browser gets round to it. And it is not remembered: a few
// shapes are shared by every place there is (three.js keeps one for all its
// sprites) and hold on to each renderer that ever drew them, the renderer to
// its canvas, and the canvas, by whoever listens to it, to the whole place. So
// a town that was left stayed in memory for good, forty megabytes a visit.
// Whoever listens to a canvas therefore takes his listener away again, first.
// ---------------------------------------------------------------------------
import { Sprite } from 'three';

let shared = null;
export function retire(R) {
  (shared ||= new Sprite().geometry).dispose(); // whoever still draws it sends it up again
  R.dispose(); R.forceContextLoss(); R.domElement.remove();
}
