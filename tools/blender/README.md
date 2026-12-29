# People pipeline

Builds the people for `public/models`: `rider.bin` (the skin and bones everybody
shares), `towns.bin`, `rider-n.webp`, `rider-m.webp` and `folk.bin` (the people
in towns), `hero.bin` and the four `hero-*.webp` (the riders).

Needs Blender 5.2+ with the MPFB 2 add-on, and the MHR body. Paths inside the
scripts are relative to a scratch folder that holds these files as `work/` and
the body as `mhr/`: `rig.npz` and `lod1.npz`, unpacked from the release files
`mhr-assets-v1-common.zip` and `mhr-assets-v1-lod1.zip` (another place: set
`MHR`). Run from that folder, in order:

    blender -b --python work/shapes.py          # joints and poses of eight people, riding and standing (solver: pose.py)
    cp work/shapes.pkl work/shapes0.pkl         # the riders start from these, before people.py writes over them
    blender -b --python work/people.py          # the same eight as real bodies: MHR (mhr.py) put into those joints and poses, about a minute
    blender -b --python work/suit.py            # leathers and gloves cut to each of them, creases from a cloth sim
    blender -b --python work/pack.py -- out     # UVs, LODs, bakes, export
    blender -b --python work/folk.py -- out     # heads and hands, after people.py
    blender -b --python hero/riders.py          # the riders: the hero figures on the same bones and the same skin -> work/heroes.pkl
    blender -b --python hero/leather.py -- out bake   # their leathers, 2.5 mm off the muscles, about a minute (without `bake`: shapes only)

Copy the files from `out/` to `public/models/`, then once
`python3 split.py ../../public/models`: it moves what only a town needs out of
`rider.bin` into `towns.bin`, so that a race fetches less. `people.py` starts from
what `shapes.py` wrote and writes over it, so run both again, not one alone.

In `hero/`: `spec.py` says in numbers who the riders are, `hero.py` makes the
eight figures out of the MakeHuman model, `muscles.py` lays the muscles on
them, `outline.py` with `outline.json` brings the women to the approved outline
from the front, `riders.py` puts all eight on the bones of the game, crouched
and standing. `leather.py` cuts the leathers and `panels.py` draws panels,
piping and seams on them. To change a figure, change `spec.py` or `outline.py`
and run `riders.py` and `leather.py` again: every suit is cut on the figure
while the game runs, so nothing else has to be done.

`hero.bin` holds eight riders (man and woman, each average, strong, heavy and
thin), riding and standing, on the corners of `rider.bin`. The two pictures of
each sex are relief with shade, and what is cut from what.
`src/game/fit.js` cuts suit parts on a rider, `src/game/suits.js` and
`src/game/grown.js` say which.

`rider.bin` holds the average man in the riding pose, which is the bind pose,
`towns.bin` what has to be added to each corner to get the others: strong, heavy
and thin, the same three as women, and how a man and a woman look standing up.
`src/game/physique.js` blends a rider out of those, `src/game/rider.js` loads
and dresses them. Joints of all eight are in the header, under `people`.

`folk.bin` holds one head and one hand, each in two sizes, what is where on
them (lips, brows, beard, hair line, ears, folds that come with age), and what
the model's shapes add: a woman's head, a full one, twenty kinds of face.
`src/game/folkKit.js` makes everybody's face out of those, by name.
`src/game/folkDress.js` cuts coats, aprons and ponchos on the standing body.

`heads.bin` holds the riders' own heads and necks, a man's and a woman's, about
2,500 triangles each, with what is lips, ears, scalp and eyes marked on them.
`hero/hero.py` models them (`-- xm m none` and `-- xf f none` write `head-m.bin`
and `head-f.bin`), `hero/heads.py` thins them and ties them to the bones.
`src/game/heads.js` colours them by name and fits the helmets of
`src/game/lids.js` to them.

`tools/moto.js` is the ride bench used to measure and photograph the result.

## Where the bodies come from

| What | Used for | Licence |
| --- | --- | --- |
| MHR, Momentum Human Rig 1.2.2, by Meta, https://github.com/facebookresearch/MHR | shape of body, head and hands | Apache License 2.0, `LICENSE` in the repository and `LICENSE.txt` in each file of the release. Commercial use and passing on changed files are allowed, with the licence and a note of the changes: `public/models/LICENSE-MHR.txt` and `NOTICE.txt` |
| MakeHuman base mesh and rig, from MPFB 2, https://github.com/makehumancommunity/mpfb2 | bones, joints, poses, what training adds, the figures, heads and muscles of the riders | CC0 1.0, `LICENSE.md` in the repository |

MHR is a statistical model. Nobody in the game is a scan or a likeness of a
real person. Looked at and not used: Blender Studio Human Base Meshes (CC0, one
man and one woman, no rig), Microsoft Rocketbox (MIT, faces look like real
people), ICT FaceKit (MIT, heads only), SMPL (not allowed for a game).
