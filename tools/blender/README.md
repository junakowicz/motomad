# Rider model pipeline

Builds `public/models/rider.bin`, `rider-n.webp` and `rider-m.webp`.

Needs Blender 5.2+ with the MPFB 2 add-on (its base mesh and rig data are CC0).
Paths inside the scripts are relative to a scratch folder holding these files
as `work/`. Run from that folder, in order, a few seconds each:

    blender -b --python work/shapes.py          # eight people, posed riding and standing (solver: pose.py)
    blender -b --python work/suit.py            # leathers and gloves cut to each of them, creases from a cloth sim
    blender -b --python work/pack.py -- out     # UVs, LODs, bakes, export

Copy the three files from `out/` to `public/models/`.

`rider.bin` holds the average man in the riding pose, which is the bind pose,
and what has to be added to each corner to get the others: strong, heavy and
thin, the same three as women, and how a man and a woman look standing up.
`src/game/physique.js` blends a rider out of those, `src/game/rider.js` loads
and dresses them. Joints of all eight are in the header, under `people`.

`tools/moto.js` is the ride bench used to measure and photograph the result.
