# MOTOMAD

An arcade motorcycle racing game in the spirit of **Moto Racer** (Delphine
Software / Microids, 1997) — both of its disciplines in one package: superbike
speed on asphalt and motocross hang-time on dirt.

Built with **Three.js** (rendering), **React** (menus/HUD), and a hand-rolled
arcade physics model. No physics engine, no 3D assets — tracks, bikes, and
textures are all generated procedurally at runtime (`textures.js`: gradient
sky domes with clouds or stars+moon, tiled ground noise, tunnel concrete,
race-number liveries, rider leathers, helmet stripes, tyre tread).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

## Race together

Two to four people, everybody on their own computer or phone, in one shared
championship: on one Wi-Fi, or over the internet.

1. Everybody opens the game and chooses **CHAMPIONSHIP**, then **WITH FRIENDS**.
2. One of you presses **OPEN A ROOM** and gets a number of six digits.
3. The others type it under **JOIN**, or point a phone at the code in the lobby.

Everybody rides their own bike, with their own guns and clothes, and is paid as
usual. The race runs through the page of whoever hosts, so keep that one open.
The season is kept in that browser, and you can go on another day.

The website only introduces your browsers to each other: a hello and an answer
under that number, forgotten within two minutes. To find a way between two homes
each browser also asks a public service of Cloudflare (`stun.cloudflare.com`)
how it looks from outside; that service sees your IP address, and so do the
people you ride with. The race itself goes straight from one browser to the
other. Some networks allow no such direct way (mobile data, offices, guest
Wi-Fi). Then a relay can pass the race on, if the website has one, and if not,
the game says so. On one Wi-Fi, macOS may first want the browser allowed under
**Privacy & Security, Local Network**.

#### The relay

It is optional and is only used where no direct way works. In the Cloudflare
dashboard, under **Realtime, TURN Server**, create a key. Put its two values
into the environment variables of the website (in Vercel: **Settings,
Environment Variables**) as `TURN_KEY_ID` and `TURN_KEY_SECRET`, and deploy
again. The secret stays on the server: players only get a password that is good
for a day (`lan/ways.mjs`).

Everybody's own computer decides about their own bike, so this is for people who
trust each other: a changed game could cheat.

### Without internet

One computer hosts with this folder: double-click **Host on Wi-Fi.command**
(Mac), or run `npm run lan`. It builds the game and shows an address like
`http://192.168.1.5:5180`, which the others open or type under **JOIN**. macOS
may ask whether `node` may accept incoming connections: say **Allow**. Riders
from other pages come along as a copy, in the part of the address behind the
`#`, which no server ever sees, and what they earn goes home with LEAVE, GO
HOME, once. The season is kept in `.lan/season.json`.

| File | What it does |
| --- | --- |
| `lan/ways.mjs` | asks for the relay's password |
| `lan/room.mjs` | the room: who is there, who said what, the time, the season |
| `src/game/net/peer.js` | hosts a room in the page, and calls one by its number |
| `lan/meet.mjs`, `api/meet.js` | introduces two browsers; the second is how the website does it (a Vercel function) |
| `src/game/games.js` | several saved games in one browser, chosen in the garage under SAVED GAMES. The game being played stays in the usual records, the others are kept whole in `motomad-game-<id>`. A new `motomad-…` record that belongs to one rider has to be added to `PARTS` there |
| `src/ui/renew.js` | a page left open during an update: loads the new copy when a boss or the pit is missing, and comes back to the same place. The shop previews and the pit are fetched early (`main.jsx`), so most of the time nothing is missing |
| `lan/relay.mjs`, `lan/serve.mjs` | the same room as a program, for the way without internet |
| `src/game/net/link.js` | one rider's line to the others |
| `src/game/net/shared.js` | the rules of a shared season |
| `src/game/net/travel.js` | carries a rider to such a program and the pay home |

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Throttle |
| ↓ / S | Front brake (hold at standstill to reverse-crawl) |
| ← → / A D | Lean |
| Space | Rear brake — powerslide when combined with steering |
| R | Reset to track |
| C | Change view: top down, high, far, behind, close, rider, rider steady, low |
| M | Mute |
| Esc | Pause. The camera goes slowly round your rider until you ride on (`orbit.js`) |
| Right click | Draw / holster the pistol |
| Mouse | Aim (reticle) |
| Left click | Shoot. With the gun away: hit the rider next to you. Hold it to hit whoever comes into reach |
| E | Hit the rider next to you, at any time |

**The pistol — and everyone has one.** Right-click pulls a sidearm: the
rider's arm sweeps up from the holster (~0.35 s before you can fire) and
then tracks the mouse reticle. Two hit zones: tag the RIDER and their
steering scrambles behind a red haze; hit the MACHINE and it's just sparks
and a ping. With the sight on a rider, a small number next to their name is your
chance to hit (`src/game/chance.js`). It begins with 30 and every level of your skill in that
kind of weapon adds 6. FOCUS, bullet time, being close and a stunned target raise it; distance,
leaning and shooting behind you lower it. Every round has its own chance, and one in three
misses strikes the bike, which does no damage. The others shoot by the same rule, and rivals in the
first areas aim worse and stand less than those further on (`SHARP` and `BEAR` in `chance.js`).
Trucks, aircraft, rockets and bosses need no luck, only aim.
The AI wants the win just as badly, clean or dirty — every rider
periodically draws on whoever is directly ahead (you included), visibly
raises the arm, and fires with distance-based accuracy, paying the same
one-handed cornering penalty you do. Hold SHIFT with the gun out for
**bullet time**: the world slows to a third, the camera whips round, and you
shoot at whoever is lining you up from behind — rationed by a focus meter.
In a race with others the view turns round just the same, for as long as you
like, but time does not slow down.
All engines and AI gunfire are positional stereo (WebAudio panners riding
the camera). Hitting an opponent costs them 30% of
their speed and scrambles their steering for ~2 seconds — they wobble,
drift to the outside of the corner, and grind speed off against the barrier.
The price: riding one-handed cuts your maximum lean roughly in half, so you
can't aim and corner hard at the same time. Shots are hitscan with a short
cooldown, muzzle flash, tracer, impact sparks, a red damage flash on the
victim, and a recoil kick on the camera.

## Content

All 27 tracks are **point-to-point stages** (A → B, 5.7–8.8 km — about
three old laps each), authored with a turtle route builder in `tracks.js`
(straights/arcs in metres, named marks anchor tunnels, bridges and jumps).
Performance on long stages: the camera far plane hugs each track's fog
distance, road/wall geometry is built in ~450 m chunks for per-chunk
frustum culling, and forests/cities/posts are instanced — mid-stage the
whole scene draws in a few hundred calls.

- **Bikes** — `FALCON GP500` (superbike: 280 km/h, needs grip),
  `VIPERA MX250` (motocrosser: slower, agile, barely loses pace on dirt)
  and `CYCLONE 2019` (a Neo-City prototype: 295 km/h, one long blue steel
  body from wheel to wheel, both wheels driven, and a rotary engine that
  buzzes instead of barking — born for the night highway). Per-track surface modifiers make each bike king of
  its home discipline.
- **Stages** — `RIVIERA GP` (6.6 km asphalt coastal sprint with a cliff
  tunnel — lit, dimmed interior — and a sea bridge over open water), `PINE VALLEY TT`
  (fast flowing valley speedway: gradients under ~2.5%, dense instanced
  pine forest, rising valley walls both sides + close fog so the horizon
  almost never shows, a tunnel and a 12 m viaduct over the valley lake),
  `AZURE CLIFFS` (hilly cliff road on a sea-bound headland: elevation
  swings 2→18 m with grades to ~7% and constant gradient reversals,
  palms and rocks, blue/white seaside walls, a high bridge over a cove and
  a headland tunnel — the land ends just past the barriers and it's ocean
  to the horizon), `NEO-CITY RUN` (an 8.8 km night expressway sprint through
  a neon metropolis: two enormous near-straights each swallowed by a
  500 m+ tunnel, a couple of hard interchange corners, instanced
  lit-window skyscrapers, neon signs and glyph billboards, glowing
  cyan/pink lane delineators), `ISLA VERDE` (a 7.3 km island run —
  cliff coast, jungle canopy, a mountain tunnel, a girder bridge over a
  gorge, and one crest that lifts a fast bike off the road) and
  `MOJAVE CROSS` (dirt, whoop rollers, two tabletop jumps, a dry-gulch
  trestle bridge).
- **Taillight streaks** — every bike drags an additive red light trail
  (long and bright at night, subtle by day, flaring under braking). In
  bullet time the streaks hang in the air.
- **Clothes** — sixteen suits, fourteen helmets and 32 things to wear over
  them, sold for tape by one dealer in every town (`rack.js`, `suits.js`,
  `lids.js`, `wear.js`). Every piece does something: metal stops bullets and
  slows you into corners, a leather cap gives more bullet time than an iron
  bucket (`STATS` in `rack.js`). GARAGE, RIDER, CLOTHES is where you and your riders change.
  The twelve regulars always wear the same, and only for the look of it.
  Six suits were rebuilt up close: cast polymer is a honeycomb of small plates,
  mycelium felt is grown through with hundreds of threads, The Last Shift has
  steel bands from plate to plate, Garrison plate is a coarse worn weave, Doors
  and signs carries its road sign as a shield, and Riveted hide has rivets along
  the plate edges. Everything worn over them is strapped, bolted or riveted on
  (`tied.js`): spiked pads, the plank, the pots and both humps, painted or
  aluminium. A plait grows out from under any helmet.
- **Barter** — everybody in a town has an inventory and a purse (`barter.js`,
  `goods.js`). BARTER, or T, puts both on the table: goods, clothes, guns, gear
  and machines against each other, with tape to even it out. Plain goods come
  in stacks, are cheap where they are made and dear where they are missing;
  relics and machines you sell stay with whoever you gave them to until you want
  them back. Anybody buys a bike for tape, the one you came on
  as well: you leave on your next best, and the sold one stands beside its
  buyer in that town. The first bike is the one nobody wants.
- **Hunting and trust** — every town has vermin (`quarry.js`, `hunt.js`). The
  first hunt after a ride pays tape. Hit more than half of the animals, once,
  and the town trusts you: lower prices, and parts and riders that are only for
  friends. For the trust you can go out as often as you like. Whoever
  asks for the hunt also has a contract on the road to offer for the same trust
  (`WORDS` in `keepers.js`).
- **The map page** — what you have is on a slim bar at the top, and what you can do is a row of
  cards at the bottom (`JobStrip.jsx`): long hauls, contracts, roads and fast travel. Slide it
  with a finger, the mouse, the wheel, the arrows or the keys. The card it rests on is the chosen
  one, and the board on the right says what it is about. The map (`mapWindow.js`) fills the space
  between them. It glides to the road of the chosen card, a mouse that stays near its border
  scrolls it, and Z or WHOLE MAP shows all of it.
- **Your best times** — every leg of the map keeps your own best time
  (`best.js`), there and back separately. It is on the map card and on the
  loading card, and in the race it stands under the clock with the live gap:
  green is ahead of it, red is behind. A wrecked rider has no time, and a new
  best pays nothing extra. Times belong to an `ERA`: when the bikes change speed
  the old ones stop counting, but stay in the save.
  Races from the menu, package runs and the championship share another time for
  each track (`motomad-times`), shown on the track list. KNOCKOUT has none: it is
  over before the line.
- **Paint** — GARAGE, PAINT, DECALS: stencils and a brush for backs and bikes,
  and one logo for the whole team (`decals.js`, `livery.js`). Your riders carry
  it on a banner over the tail, so you know whom not to shoot.
- **Skills and bike work** — things cost tape, skills cost points, and you get both
  from people in towns. Every race gives experience, every level one to three skill points
  (`skills.js`). The healer in any town teaches TOUGH, QUICK HANDS and FOCUS in seven levels
  each, and the weapon skills SHORT GUNS, LONG GUNS, ENERGY GUNS and MELEE in ten. Everybody
  starts at 0, and the first levels cost the fewest points. A level of a weapon skill lets you
  hit 6% more often with that kind of weapon, a level of FOCUS 2% more often with all of them,
  on the road and on foot. Without any your aim is 30%. The mechanic works on engine, tyres
  and brakes in five levels, which belong to one bike and cost in proportion to its
  price (`costsOn` in `career.js`), and the dealer sells the
  factory guns (`career.js`, `weapons.js`). The speeds listed in `bikes.js` are
  with the engine at level 4: a bike is sold slower than that. The garage sells nothing: it shows what
  you have and takes you to whoever does the next step.
- **Perks** — at 24 levels, from 3 to 68, you choose one of three perks on the map
  (`perks.js`). There are 48, some for the road and some for the fights on foot, and each has
  two levels. From the eleventh choice on, one of the three is the second level of a perk you
  have; the strongest perks get theirs from the fifteenth on. All the numbers are in
  `perks.js`, and the texts are made from them. Older saves keep the perks they have, and the
  rest is spread over the levels still to come. `/devsandbox` lists them all.
- **Round numbers** — trucks, armour, aircraft, launchers, drones and door
  gunners you destroy are counted for good (`tally.js`). Every tenth (fifth of
  the hard ones) fills armour, gun and bullet time; the first, fifth and tenth
  of those bring a small perk that stays. The count is in the ledger, under BAG.
- **Machines and bike guns** are not in every town. Each one has a single
  seller in a wasteland town, and a town may sell more than one. Five bikes
  are ready made and cost tape; the
  others, and all the automatic guns, first need one to three parts
  from other towns: bought, swapped, earned, given by friends or won from
  whoever guards them (`parts.js`, `wares.js`). A part that belongs to nobody
  has a keeper (`keepers.js`) who wants a job done first. For most it is a
  contract on the road out of that town: take out a whole gang of three to
  five, stop one named rider, win the package run, or see somebody through
  alive (`errand` in `rpg.js`). Start it from the talk or put it on the board.
  The part is the pay, and a job that failed waits at both ends of its road.
  What goes into a few of the cheaper guns is earned on the spot instead, by
  holding off the animals (`hunt.js`).
- **Below Mothercap** — three towns live off BITOMER, works that mixed bits
  with polymers: Monomer, Marrow and Bitomer (`bitoTalk.js`). Six roads lead
  there and between them: The Drip, The Long Back, Live Wire, The Skin (from
  Isla Verde), First Draft (from Tomorrow) and Pipe Dream (`worlds/drip.js`,
  `spine.js`, `pulse.js`, `skin.js`, `draft.js`, `pipe.js`; `worlds/bitoKit.js`
  is the material they share). They sell the
  three dearest bikes, three guns for the hand and three for the bike. The first
  bike they ever made, MILK TEETH (`bikeMilk.js`), stands further east and is
  sold in Tomorrow. SOFT TISSUE is not electric: two muscles pump a living fluid
  through a loop on its right side, and it turns a turbine in the back axle
  (`tissueFlow.js`), so its gear shows a 1 and not an E. VERSION TEN is one
  smooth skin that is also the frame: its flanks are a web (`bitoFrame.js`) of a
  few big cells round one clean hexagon, and behind them are its flywheel,
  battery, cooling and the cables to the motor in each wheel (`bitoWorks.js`).
  Its fork blades are its handlebar (`bitoFork.js`): one piece a side that folds
  over at the top into two small wings with the grip between them. The cooling
  breathes through a flared nostril on each side of the bow, the headlight is a
  strip of honeycomb in the front mudguard (`bitoSkin.js`), and a bike can bring
  its own tyre section: this one rides on a 255 mm back tyre. Three riders never leave those roads and a fourth keeps to
  the ones round Tomorrow (`LOCALS` in `wildcards.js`): there they take
  the place of regulars, on the bikes you cannot see anywhere else.
- **Winning a road** — a road into a town only counts for its flag if you come
  first yourself on its own contract, WIN THE ROAD TO … (`roadClaim` in `rpg.js`).
  The rivals bring better bikes for it than for other contracts (next point).
  No other ride and no win by your crew counts. Banner races and saving a town
  under attack stay team jobs.
- **Six areas** (`src/game/regions.js`) — a road is as hard as the town you ride
  towards, from 1 around Ember Flat and in the west over the north-west and the
  middle to the east and, hardest of all, the far south. The rivals there ride
  what is sold in that area or the one before, and no slower because you are slow.
  The bike you see under a rival is the one they have (`ridesAt`): its own engine,
  tyres and brakes, with none to five of the upgrades you can buy for it. They have
  more of them in a race for a road, for a banner or for a town under attack. Once you
  own something better than that, the better half of them (all of them in a small
  field) come on the bikes of its area (and of the one before if only one is sold
  there), with the upgrades it takes to be as quick as yours, and the others stay on
  what belongs there (`outgrown`). A bike that cannot be that quick even with every
  upgrade does not go to the best riders, and one that leaves yours behind straight
  from the shop comes when yours has had more work. So you
  meet new bikes area by area, and from then on they turn up everywhere. Every
  rider keeps their own bike where it fits, and is on another one in their own
  colours where it does not. Nothing is locked. The map has the number beside
  every town, red where your bike is too slow, and says for every contract what
  they ride and about how many seconds you would finish behind. Contracts pay up
  to three times as much in the south, and a third of that extra if they are only
  about shooting. RIVAL SKILL decides how well they ride. No part for a bike lies
  in a harder area than its seller, except the tooth for MILK TEETH.
- **Guns and armour by area** (`src/game/roadguns.js`) — on those roads the rivals
  also carry the guns of the area, from plain pistols in area 1 to PROPHET RAIL and
  GUILD THUMPER at MK3 in area 6, and a hit does what that gun does. They shoot
  better and more often further on. Armour helps twice: there is more to shoot
  through, and every hit gets weaker. A bad hit keeps it from mending for longer.
  From area 2 on, two to four riders at the back of the field slow down for
  somebody who falls behind and shoot over their shoulder, but they are always home
  first. With the armour of the area you usually get through, two areas too early
  hardly ever. The map says what they shoot with and how many hits you can take, and
  the plan for a flag names the next better suit and the town that sells it. Dealers
  sell stronger armour the harder the area is, and whatever it takes for an area is
  for sale one area before it. Jobs only pay with armour that fits the area.
  All of that is the least you meet. Once your armour stands the guns of a harder
  area, they have those on every road (`standsIn`), and the better your best gun, the
  more armour they wear (`against`). A new gun alone never brings you stronger guns.
  The fights on foot use the same guns by area (`brawl/home.js`). All of it is on
  one page in the sandbox, under Areas (`src/dev/areas.js`), worked out from the
  game itself. Online races, the championship and single races know none of this
- **The main story** (`src/game/plot.js`, `plotBeats.js`, `plotTalk.js`, `Plot.jsx`) —
  the towns of the Ash Belt suffer alone because no news gets through, and a
  mettacap under your flag changes that: where two towns beside each other both
  have one, its mycelium joins them, and each notices when the other needs help.
  The map draws those threads along the roads. After every three rides or fights
  (every four once you have done forty) it shows one page about it: what people in
  a town without a flag go through, what has changed in a town that has one, help
  that came along a joined road, or a letter from Mother Veil. Fourteen pages, from
  2 to 15 flags, tell why the Quiet happened (`QUIET` in `plotTalk.js`): Version Nine,
  the program in Bitomer, had seen that every disaster led to something better in the
  long run, and that people and machines who have everything come to a dead end. So it
  burned a small part to save the whole, and it waits for people to end it too. What
  comes after that it calls the great next attempt: machines and living things grow
  together, and the mettacap is how. One more page comes when Version Nine is beaten.
  No page comes twice before all that fit have been shown. Before
  Mother Veil's letter they only say that there is work. After it, your goal stands
  under each of them: the next town for a flag, which of roads, bike, armour, banner and arena
  are still missing, and that contracts, long hauls and fights on foot pay for
  them. `/devsandbox` → **Main story** lists and shows every page.
- **The three against us** — THE REDLINE, THE CLEARCUT and THE TOLL KINGS
  (`powers.js`) hold eight towns at the start, and nobody can plant a flag under
  their banner: win the banner race on a road that touches the town first, then the
  fight under the banner. Their
  riders (`POWER_RIDERS` in `wildcards.js`) turn up in ordinary races, more often
  near home, and challenge your crew for tape. Each of them has a quest: five
  jobs on the road from somebody who knows them, with a decision halfway and
  another at the end. No answer is the right one: every one of them wins the
  trust of some towns and loses that of others. Then the
  leader waits for what you do: kill, let go, or share a mettacap, after which some
  of them ride with you, depending on the first decision. What came of it is told
  five rides later. Then they are gone for good. While they are about, they come for a town of yours now and
  then once you have three flags (`siege.js`).
- **See what you barter for** — whatever you point at turns in front of you in 3D
  (`Preview.jsx`, models in `things.js`): bikes, guns on your own bike, clothes on
  your own back, every part and every tin. Drag it or press Z and X to see the
  other side; on a phone, tap it to make it big.
- **The copy machine** — in Tomorrow (`copy.js`, `Copier.jsx`): put in a bike or a gun of
  yours and it makes another one for what the first one cost plus 3 percent, so
  your whole crew can ride the same bike and carry the same gun. Relics and the
  bike everybody starts on cannot be copied.
- **Life that lasts** — in the wasteland your life goes with you from one ride to
  the next (`life.js`, `healers.js`): patch yourself up with mycelium cream, a
  self-healing bandage or filler paste, see the healer in any town (free where
  your flag flies), or wear one of five suits that give something back (`grown.js`).
- **Marks that stay** — a hit on the road leaves a picture on the clothes, skin or plate
  it landed on (`marks.js`), different for bullets, fire, shock, acid, frost, blasts and
  the road itself. It never fades. Rivals are whole again at the next start; in the
  wasteland yours and your crew's stay until a healer sees to them.
- **Small cubes** — in the fights on foot everybody is built out of cubes made from the clothes
  they really wear (`voxel.js`), and so are the animals (`brawl/pelt.js`). A hit leaves its mark where it landed
  (`wounds.js`): bullets, fire, shock, acid, frost and blasts each look different.
  Every hit throws hundreds of small cubes into the air (`shreds.js`), and they end
  up on the road.
  In the wasteland your own wounds stay until you heal. BODIES and WOUNDS in the
  settings bring back smooth people or take the blood away.
- **The people** — bodies, heads and hands are made from MHR (Momentum Human Rig) by Meta,
  under the Apache License 2.0, and changed for this game. Their bones come from the CC0
  MakeHuman base mesh. See `public/models/NOTICE.txt`. Everybody in a town has a face, age
  and build of their own (`folkKit.js`) and clothes that hang on them (`folkDress.js`).
  Riders are figures of their own (`tools/blender/hero`): athletic men and women in four
  builds with real faces, in suits that lie close to the body. `heroes.js` says which build
  somebody has. You pick your own body, build, height and skin tone (`BODY` in `physique.js`).
  It’s only looks, everybody rides alike.
- How people walk is `gait.js`: averaged steps of real people (`gaitData.js`, made by `tools/gait`
  from the Carnegie Mellon motion library), played at the speed somebody goes, with feet that stay
  where they are put. `styleOf` decides who walks how; `HubWorld.onward` gives them somewhere to go.
- **Rider or machine** — a shot counts as what you see it hit (`aimshape.js`). Metal
  gives sparks and costs nobody any life; only the rider can be hurt. A blast next to
  them still hurts, whatever it went off against.
- **Shooting range** — on your own machine `/devsandbox` has a tab where every gun
  of the game can be fired at riders on a real road, close up, in slow motion, by
  day or night (`src/dev/range.js`), and one with all twelve pit fights, with any gun,
  clothes, level and bag you like (`src/dev/Pit.jsx`). Neither touches your save.
- **Rides** — a tab of `/devsandbox` starts a race on any road of the map, in either
  direction, on any bike with any level of engine, tyres and brakes, against the rivals of that area
  or nobody (`src/dev/Ride.jsx`). It saves nothing (`src/dev/untouched.js`).
- **The numbers** — a tab of `/devsandbox` lists every bike, gun, bike gun,
  piece of clothing and piece of bike gear with its price and what its numbers mean in play, side by side if
  you like, and says what stands out (`src/dev/Numbers.jsx`). Type over a number to see
  what it would change: the game and your save stay as they are, and COPY MY NOTES
  takes it along.
  **Spider** draws every number of one thing on its own spoke, further out is better
  (`src/dev/Spider.jsx`, scales in `axesOf`): drag a point to try another value. The dots
  in **Price and worth** can be dragged too: sideways is the price, up and down looks for
  the number that gets it there (`seek`). Whatever you click is shown on the stage beside it.
- **The five bars of a bike** — SPEED, ACCEL, BRAKES, GRIP and DIRT go from 1 to 24 and are
  worked out from the numbers in `src/game/bikes.js` (`bikeLevels`), so they never say
  anything the bike doesn’t do. GRIP is how well it holds the road in a corner. DIRT is how
  much of its grip, speed and acceleration it keeps on a dirt road, and on asphalt it makes
  no difference. No bike has less than 3 in DIRT. Amber is the bike as it is sold, blue is
  what your upgrades have added, and pale is what the next one would add. Garage, shops and
  `/devsandbox` show the same ones (`src/ui/BikeBars.jsx`).
- **The road and the bike, before you ride** — the loading screen has a badge, DIRT or
  ASPHALT, and says how fast your bike gets on this road. CHANGE BIKE (C) shows the
  others you own and how many seconds each would be faster or slower here
  (`src/ui/PickBike.jsx`). The numbers come from a ride over that very road by a careful
  rider, with your upgrades and gear (`src/game/cleanRide.js`), so they are lower than the
  top speed on flat asphalt that the mechanic quotes. The job, the rivals and the weather
  stay the same when you change. In a long haul and in a race over the network you keep the bike you came on.
- **The pit** — in Ember Flat, Neo-City and Low Water somebody runs fights on foot
  (`src/game/brawl/`). Ask Moth, Zero or Ballast about tonight's: it goes by turns and
  action points, against animals, a gang or one heavy, for tape and with the life and
  the clothes you really have. Nobody has to, and nothing else in the game needs it.
  Two wins there are enough for the town to trust you.
  Up to three of your riders can come in with you (`pitSide.js`): there are more to fight
  then, or stronger ones, and a win pays a tenth more tape for each of them.
- **Your riders in a fight** — meet somebody in the road and your crew fights beside you.
  You play the turns of every one of them as well as your own, in the order you like.
  LET THEM DECIDE hands over one turn, YOU CONTROL: ONLY YOURSELF lets them think for
  themselves, and
  if you go down, whoever is left can still win it.
- **Ordinary hits** (`impact.js`, `balance.js`, `struck.js`) — nothing here is a recording. A
  body is a chain of weights and joints, and a hit is a push at the place of the wound. The
  whole weight goes the way it was pushed until a foot gets under it: one step for a small
  push, two or three for a big one. The arms swing against the fall, the body bends towards the
  pain, a free hand goes to the wound, and a hard hit puts them on one knee. Then they walk back
  to their place. Weight, height, legs, strength and how much life is left come from the person,
  so no two hits look the same. Animals have the chain of weights and no steps.
  `/devsandbox` → Pit fights → **Ordinary hits** has who, where, with what, from which side and
  how strong. `PUSH` in `impact.js` holds the strengths.
- **Falling and getting up** (`limp.js`) — whoever is knocked down or dies falls as loose joints
  with limits for the back, the hips and the knees. Whoever is still alive gets up from the place
  and the side they landed on.
- **Nobody goes through themselves** (`src/game/solid.js`) — every body has a solid shape, taken
  from its own skin and clothes. An arm that would go through it finds another way: the hand
  stays on the outside, the elbow swings round, the shoulder comes along. Legs, long guns, falling
  bodies and people in towns do the same. Armpits and thighs are soft and give way by a few
  centimetres. Hands, elbows and weapons speed up and slow down like something with a weight, so
  nothing trembles or jumps, and a swing goes round the body.
- **The view in a fight on foot** — drag with the left or the middle mouse button to move it, with
  the right one to turn it, and use the wheel to zoom. On a touch screen two fingers move and zoom
  and one turns. The view stays where you put it, and goes along only as far as it must when
  somebody acts outside the picture. C, or the button with four corners, shows everybody again.
- **The chance to hit on foot** (`odds()` in `brawl/rules.js`) — it begins with the same 30,
  and your skill with that kind of weapon and FOCUS are added. Distance, cover, somebody
  in the way, an enemy next to you, a hurt arm and action points the other one has kept are
  taken off, and so is a part of the body you aim at. These deductions are a share of your aim, so
  they cost a beginner fewer points than a good shot. It is never below 5 or above 95%. The
  line above the buttons shows the sum. People in the first areas aim worse and have less life (`AFOOT` and `SLIGHT` in `chance.js`), and where you aim
  better than people there usually do, the others follow by half of it (`sharpen()` in `hard.js`).
- **How hard the fights on foot are** (`brawl/hard.js`) — FIGHTS ON FOOT in the settings, from
  1 to 10. It changes how well the others aim, how hard they hit and how much life and armour
  they have, and never who stands there or anything of yours. The page before a fight already
  counts it when it says who is stronger. A program that plays them wins about 91% at 3, 71% at 5,
  48% at 7 and 14% at 10.
- **Weapons in a fight on foot** — WEAPONS (G) lists every gun and melee weapon you own, with
  what each does. Changing costs 1 action point and all guns share one charge. Guns lent to the
  crew are not on the list, and the gun you carry on the road stays the same.
- **Melee weapons** (`src/game/melee.js`, shapes in `blowModels.js`) — ten of them, from the free
  tyre iron to a piston glove. Each fights its own way: reach, how often it hits, whether it
  knocks down, throws back or stuns. Dealers in four or five towns sell each one, any dealer
  upgrades it twice, and enemies carry them and leave them behind. The garage page MELEE says
  which one you start a fight with. In `/devsandbox` they are under **Ordinary hits** → BY HAND
  and in the pit page.
- **Melee on the road** (`swing.js`, `swingArm.js`, `roadBlows.js`) — the weapon you start a fight
  on foot with is on the bike too. Ride up beside somebody and click, with the gun put away. The
  crosshair changes as soon as somebody is in reach: a red ring with your chance to hit, or an
  amber one while you would only hit the bike. Hold the button to keep hitting. A hit does the same damage to armour and life as on foot and throws the
  bikes apart; somebody who is not level with you only has their bike hit. Rivals do the same
  with what people in that area carry. There is none of it online, in arenas and in quiet races.
- **What the fallen leave** (`spoils.js`, `search.js`, `src/ui/Search.jsx`) — after a won fight on
  foot, on the road, in a pit or on a long haul, the picture stays and everybody who is still
  lying there has their name over them. Click one of them and their things are on a counter like
  a dealer’s, beside your bag. What they hit you with is always there. Nine guns in ten still
  work (`FIND` in `spoils.js`). The first of a kind is yours, every further one goes into a stack
  of spare guns (`spare` in `weapons.js`): you can have many of a kind, lend them to your riders
  from the ledger or sell them, for little (`USED` in `barter.js`), because every fight leaves
  some. Dealers improve the spare ones your riders use, one at a time, and what you pay for your
  own gun does not depend on how many spare ones you have. A spare gun that no rider of yours
  has takes room in the bag, 2 places for a pistol up to 6 for a thumper (`BULK` in `barter.js`),
  and the bag has 24. Your own guns take none. A melee weapon you already own turns
  into tape, and a dealer pays only for the metal of a found one until it has been upgraded.
  Whoever ran away took everything along. In a job made up on the spot tape and goods go back
  to their owners.
- **What people do on purpose** (`acts.js`) — blows, throws, ducking, getting up, bandages and
  gestures are only guides: a few places a hand, the chest or a foot goes through. They go on top
  of the balance, so a hit in the middle of a blow still moves the person like any other hit.
- **Finishing hits** (`finish.js`, `endings.js`) — in fights on foot the last hit, and any
  other very bad one, takes somebody down in a way that fits the weapon: strangers, animals,
  your riders and you. WOUNDS in the settings turns it down or off, and nobody dies of it.
- **Operations** (`ops.js`, `surgery.js`) — your riders don’t die, but whoever goes down in a
  fight on foot is out: no riding, no fighting, and neither rides nor anything you carry helps.
  Any healer can put them back together with one biopolymer mortar, theirs or yours, and under
  your own flag the work is free. The ledger shows how much life each of them has. Being knocked
  off the bike in a race only costs them a ride or two.
- **Somebody in the road** — after a ride in the wasteland, somebody may be standing between
  you and the town (`src/game/brawl/road.js`). Fight them, pay them or go round. It happens
  after about four rides in ten: least where your flag flies, most where another faction holds
  the town. Most of these fights are made up on the spot (`gen.js`): who, where they stand,
  what they carry and what lies about. How strong they are depends on the area of the town
  (`regions.js`) and never on you: `home.js` says what a rider who belongs there has, and the
  others are a match for that. `match.js` then works out how it stands between them and you, and
  the page says EVEN or THEY’RE MUCH STRONGER before you choose. Better guns come with harder
  areas, on people and in the shops (`FROM` in `weapons.js`). Twenty people have a name
  (`regulars.js`, `regularTalk.js`), three or four in every area, each with a gun that fits it.
  They turn up in about one of these fights in four, come back if they get away, and stay away
  once they are beaten. Some encounters are
  written, and happen only once. Your riders get off and fight beside you, up to three of
  them, with their own gun and life; nobody dies. When you’ve won, you go through what the
  others left: goods, clothes, tape, and their guns. In seven towns
  you earn trust by standing up for them in a fight like that. Hunting still works everywhere.
- **Under the banner** (`banner.js`) — winning a banner race opens the way to the banner. To
  take it down you have to fight for it on foot. Lose, and it stays up, but you can come back
  for the fight without racing again (FIGHT FOR THE BANNER on the map).
- **Work that pays with a thing** (`work.js`, `jobs.js`, `jobMake.js`) — one to five people in every
  town have a fight for you and pay with an item. They stand under two crossed irons: ask “Do you
  need help with anything?” 31 of these jobs are written and happen once, and you can do several in
  one visit. The rest are made up on the spot and never run out, one between two rides.
- **Long hauls** (`hauls.js`, `haulRun.js`, `tales/`) — jobs over two to five roads in one go.
  There is no map and no town in between, only a page with CONTINUE and GIVE UP THE LONG
  HAUL, and giving up
  fails the job. Most roads end with a fight on foot. You have three chances, and a wreck, a
  road that went wrong or a lost fight costs one. Closing the game is not giving up: the job
  goes on from the same page. Every town has one to four of them, on the brown waybill above
  the contracts. Seven kinds come back with other people, places and goods (`haulKinds.js`):
  package, supplies, medicine, bag, escort, chase and a points race against three others. Twelve are
  stories that are told once (`tales/`). `/devsandbox` → **Long hauls** starts any of them.
- **Relic guns** (`ownGuns.js`, `oldRelics.js`) — thirteen of them, each with a model of its own
  in three stages, so you can tell every gun by its outline.
- **Relics** (`iron.js`) — twenty things no shop sells: thirteen guns, three that hang on every
  bike you ride, and four to wear. People pay with them for hard work: contracts on the board, long
  hauls, ten of the fight jobs and the stories, each in several towns, and what they offer changes
  every few rides. A star on the map marks a town that pays with one you don’t have, and the garage
  page RELICS lists them, the closest first. You can win the same relic gun again for your riders.
- **Better guns** — the gun dealer in every town improves any gun you own from MK1 to MK3: the one
  in your hand, the one on the bike, lost ones and relics.
- **Tournament** — a five-race championship across every circuit with
  15-12-10-… points, standings between races and a champion screen.
- **Package Run** — capture the package: a glowing crate (with a sky
  beam) waits 500 m up the road. First rider to touch it carries it. A
  stunned carrier KEEPS it clutched — but while they're scrambled, any
  rider within ~3 m can snatch it out of their hands (so the play is:
  shoot the carrier, then close in for the steal). Every AI prioritises
  shooting whoever holds it. Bring it over the line to win. The one thing you
  can't do is come last with it: then it doesn't count, and the first one over
  the line wins. Riders who are out and your own crew don't count as somebody
  behind you (`package.js`). The HUD tracks the carrier and the minimap marks
  the crate.
- **Settings** — difficulty dials (main menu): rival skill and fights on foot from 1 to 10,
  missile fire rate and rival gunfire from OFF to 10, and 5 is normal. Every
  saved game keeps its own four numbers. All other settings are shared.
- **Detail** — AUTO, HIGH, MEDIUM, LOW, LOWEST and POTATO (`detail.js`). AUTO
  finds out what the machine can take and remembers it. POTATO is for weak
  laptops: rivals exist only as their simplified copies (`Double.only()` in
  `lod.js`), surfaces and paint are baked at 256, the wear on metal is a cheaper
  shader, there are fewer particles and the picture is 360 lines. The road, what
  is solid, how rivals ride and what fires at you are the same at every level.
  A race that does not load, or loses its picture half way, shows a card with
  START AGAIN (`start.js`), and AUTO then starts at POTATO. A material that
  builds on `grunge` has to work with its short version too.
- **Knockout** — elimination race on the selected track: every 15 seconds
  the last-placed rider is out (they pull over, park and put a foot down).
  Survive all twelve cuts to win — or simply reach B before the axe
  reaches you.
- **Fuel tankers** — cisterns roll down every stage as moving hazards
  (respawning ahead of you as the race strings out).
  Three pistol hits and they explode: riders within 6 m crash, within 14 m
  get blast-stunned; the charred wreck stays as an obstacle before
  respawning up the road. Ram one and you're down. Worth 40 points if you
  time it as your rivals pass.
- **What you hit is what you see** (`hitzone.js`) — trucks and armour are as
  wide and long as they are built, a crashed gunship as it lies, for you and for
  rivals alike
- **Disasters** — two to four big things block the road in every race, each
  a few seconds in front of you. Every route has its own six or seven out of
  fourteen (`events.js`), and the ones you have not seen lately come first.
  Go round: a chimney, gas sphere, airliner, space station, dead tree, wind
  turbine, pylon, idol, stack of containers, rockslide, or half the road
  dropping into a hole. Ride under the arm of a falling crane. Time it past
  a runaway train or a twister. The call at the top of the screen says which
  side stays open; rivals and tankers have to find it too
  (`setpieces.js`, `disasters.js`, `disasterAudio.js`).
- **Rocket launchers** — twin-tube turrets on ~5 m lattice towers behind
  the barriers every ~750 m (never in tunnels or on bridges), each with a
  blinking red beacon so you spot them hundreds of metres out. They only
  fire from LONG range (100–250 m — inside that they hold fire), so every
  rocket spends 3+ seconds in the air. They shoot in BURSTS: three rockets
  0.3 s apart, then a 3 s pause. Each rocket launches at your lead-aimed
  intercept point at ~113 km/h behind a "ROCKET! TURN!" warning, then
  LAZILY homes on the nearest bike (0.6 rad/s — a ~52 m turning circle,
  and it never loops back once it overshoots), so a committed swerve
  still beats it; the blast is tight (crash inside 1.4 m, blast-stun
  inside 3 m — a dodged rocket is a dodged rocket, though one landing in
  the pack still stings the AI). The oversized
  turret head is the target: the pistol reaches it out to 320 m — well
  before the tower can shoot back — and two hits destroy it for the rest
  of the stage (30 points), leaving the wreck burning on its tower.
- **Gunships** — two attack helicopters hunt each race from the air,
  rubber-banding up to ~260 km/h and holding station AHEAD of you at
  their own firing distance (60 and 95 m up the road), strafing across
  the lanes and lobbing THE SAME slow rockets as the launcher towers back
  at the oncoming pack from a 45–130 m band (inside 45 m the turret
  tracks but holds fire — every rocket gets 1.4+ s of flight, so you can
  always swerve on the warning). The play: stay under
  one and put TWELVE rounds into it — the HUD counts its armour down — and
  it plummets out of the sky, detonating on impact for the biggest blast
  in the game and a 120 point bounty. Clear the wreckage before the
  explosion, and mind the one that hunts you from behind (bullet time).
  Tunnels and bridges are anchored to named route marks in `tracks.js`
  (resolved to fractions of the stage); the builder generates the shells, portals, ceiling lights,
  parapets, girders, piers and water, and the barrier corridor physically
  narrows through them.
- Outside the wasteland the field keeps up with what you own (`src/game/keepup.js`;
  in the wasteland with your perks, bikes, guns and armour, see *Six areas*): over the few rides
  after a purchase the others get most of your engine, tyre and brake upgrades,
  heavier plate and harder guns, and the two best a gun on the bike once you have
  one. Same machine for all of them, and RIVAL SKILL decides how good it is
  (`dial` in `bikes.js`): 92 % of your speed, engine, tyre and brake at 1, 2 % more
  with every level up to 98 % at 4, a little over 99 % from 5 to 7, your bike with
  every upgrade at once at 8, and 103 and 106 % at 9 and 10. That goes for single
  races, the championship and races with friends. In the wasteland only 9 and 10
  do anything to their bikes. How well they ride is the next point.
  They learn with your perks for the road as well (`WISE`): the more of them you have chosen,
  the closer they come, up to all of it with 24. Perks for the fights on foot do not count. They also get over a hit up to a fifth
  sooner and shoot up to a fifth more often, but never so much that your armour and
  life do not make up for it
- **Rivals ride the best line** (`src/game/bestLine.js`) — in from the outside, along
  the inner edge, wide on the way out. It is worked out once per road, and a rival is
  only as fast as the bend they really ride: pushed off the line, or sent round a
  truck, they lose it. Each of them has a way of their own through a bend (`late`,
  `lane`, `line` in `rivals.js`) and never takes two alike, so they do not follow
  each other in a row. Their tyres hold as much as yours, and nothing helps them to
  catch up. RIVAL SKILL sets how far the best of them is behind a perfect run on that
  road (`coach` in `rivals.js`, `paceOn` in `pace.js`): 32 % at 1, 9 % at 3, 5 % at 5,
  1 % at 8. Who is good and who is not stays the same at every level.
- 12 AI opponents with corner-speed lookahead, paced off a simulated ideal
  run: at race start the game runs the AI model at full commitment to find
  the theoretical best stage time, then gives every rider the boldness that
  brings them home as far behind it as RIVAL SKILL and their own style say. You start last —
  the first passes come easy, the podium doesn't. Stage clock, minimap,
  synthesized engine audio.

## The physics model (`src/game/physics.js`)

The bike is a point with a scalar speed, a heading, and a **slip angle**
between the two. The interesting parts:

- **Lean-based steering.** Input sets a target lean angle (authority grows
  with speed); yaw rate falls out of real coordinated-turn dynamics,
  `yaw = g·tan(lean) / v`, blended with kinematic steering below ~30 km/h.
  Usable lean is capped near the grip limit of the current surface, so on
  asphalt full lock means cornering AT the limit (~2° slip — planted), while
  dirt's cap sits above its grip and the rear naturally works loose.
- **Traction circle.** Tyres supply at most `grip · g` of lateral
  acceleration. Demand more and the surplus becomes understeer, a growing
  slip angle (a couple of degrees on asphalt, a drift on dirt), and speed
  scrub.
- **Powerslides.** Rear brake + steering over-rotates the bike and forces
  ~19° of slip — the only way to get a big slide on asphalt, and it snaps
  straight within half a second of release.
- **Physically derived visual lean.** The rendered roll is
  `atan(v·yaw_actual / g)` — the angle that balances the real cornering
  force — so understeer visibly stands the bike up and dirt oversteer lays
  it into the drift.
- **Rider body language** (`Game.posePlayerRider` + `solveLegIK`). On
  asphalt the rider hangs off the inside of the corner and tucks on
  straights; on dirt he counter-leans with the inside leg out and stands
  on the pegs over whoops. The legs are solved with two-bone IK: feet are
  PINNED to the footpegs, the knee lands wherever thigh+shin can reach —
  aimed outward by a pole vector for knee-down, backing off automatically
  if the knee would touch the road. Standing, hang-off and knee-down all
  articulate correctly from the constraint, and nothing can clip the road.
- **Wheelies & stoppies.** Hard launch at low speed lifts the front (and
  dulls the steering); hard braking dips the nose.
- **Humps and jumps.** The weight rides on springs (`springs.js`), the same for
  the player and everybody else. Small humps go into them. When the weight rises
  further than they reach, the wheels leave the ground, and the bike flies with
  the speed the weight had. What counts on landing is how hard you meet the road,
  not how fast you fall. Hard landings scrub speed; brutal ones crash.
  No road has a crest too sharp for the fastest bike (`roadline.js`): you only
  leave the ground where a track lists one of its `jumps`.
- **Surfaces.** On-road vs off-road grip/top-speed/drag per track, plus
  per-bike-type modifiers (slicks suffer on dirt, knobbies on tarmac).
- **Barriers.** Shallow contact glances off with a speed penalty; a hard
  grounded hit is a crash and a 1.7 s respawn. Mid-air clips are glances.

Track geometry (`src/game/track.js`) is an open A→B Catmull-Rom spline sampled
every ~3 m into a lookup table shared by physics, AI, rendering, and the
minimap. Elevation is spline height + procedural whoops/tabletops, sampled
continuously (interpolated — the physics divides height deltas by dt, so
stair-stepped heights would explode).

## Structure

```
src/
  App.jsx            screen flow (menu ⇄ race)
  ui/                MainMenu, RaceScreen, HUD (React, polls game state per frame)
  game/
    Game.js          orchestrator: loop, camera, stage progress, standings, HUD state
    physics.js       the arcade bike model (see above)
    hitzone.js       the outline of trucks and wrecks a bike can ride into
    track.js         spline sampling, queries, procedural track/scenery meshes
    ai.js            kinematic opponents with curvature lookahead + rubber band
    bikes.js/tracks.js  bikes as data / turtle-built A→B routes as data
    bikeMesh.js      procedural bikes (sport/cross variants) + articulated rider + pistol
    input.js         keyboard → analog-ish inputs
    audio.js         WebAudio engine/slide/beep synth
```

Adding a stage is another entry in `tracks.js` — a turtle route (straights,
arcs, marks), width, colors, surface params, and features hung off marks.
