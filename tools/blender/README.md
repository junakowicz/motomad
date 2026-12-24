# Rider model pipeline

Builds `public/models/rider.bin`, `rider-n.webp` and `rider-m.webp`.

Needs Blender 5.2+ with the MPFB 2 add-on (its base mesh and rig data are CC0).
Paths inside the scripts are relative to a scratch folder holding these files
as `work/`. Run from that folder, in order:

    blender -b --python work/a.py                    # human + game rig
    blender -b --python work/b.py                    # riding pose (solver: pose.py)
    blender -b --python work/c1.py                   # suit and gloves prepared
    blender -b --python work/c2.py -- B 6 -.06       # leathers draped by cloth sim
    blender -b --python work/d.py -- out             # UVs, LODs, bakes, export

Copy the three files from `out/` to `public/models/`. The game reads them in
`src/game/rider.js`; the bind pose is the riding pose.

`tools/moto.js` is the ride bench used to measure and photograph the result.
