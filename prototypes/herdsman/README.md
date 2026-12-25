# The Wednesday Lap

A 3D run round Herdsman Lake, Perth, on the morning of 14 October 2026: from the warehouse door, anticlockwise, and back
for coffee. You pick your name, set your own pace and run past a timber sign for each person, with someone to talk to on
the way. The lap is told in stretches (`data/<name>.json`), and a hand-drawn map covers the hop from one to the next.

## Build

```bash
npm install
node build.mjs          # dist/index.html, one self-contained page
node build.mjs --dev    # dist/dev.html, the scene alone
node build.mjs --club   # print each person's year as the page will show it
```

`dist/` holds names and results, so it stays out of git. Route photos, field notes and map downloads do too.

The narrator is a swappable script. `private/story.js` holds the one told by a real club member and
`private/story.json` holds club moments, PBs and races; both stay out of git. Without them, or with
`node build.mjs --pop`, the page builds with Pop, a made-up neighbour on the radio, from `src/story.js`.

Two more things are private, and the page builds without either. `private/signs.webp` is the artwork on the boards at the warehouse, which
carries real business names; `private/signs/art.mjs` draws it, `src/sets/atlas-signs.js` says where each board sits in it, and without it the
boards are blank. `private/fonts/` holds Parkly Soft and Flyrail, bought from SimpleBits, for the jarrah signs, the title, the clock and the
buttons; without all seven files everything is set in National Park.

## Where things are

| File | What it does |
| --- | --- |
| `tools/club.js` | Each person's year, from `public/data/2026.csv` with the dashboard's own functions; 2025 counts towards milestones |
| `tools/bake.py`, `lake.py` | Ground, water, reeds, path, paving, trees and light of each stretch, written to `data/<name>.json` |
| `tools/stretches/` | What the maps cannot say about each stretch. Every option is explained once, in `common.py` |
| `tools/woods.py` | The woods and the timber bridge, which have a way through of their own |
| `tools/fetch.py`, `beyond.py` | Fetches the public maps; everything out to 9 km, written to `data/beyond.json`: hills, trees, homes, poles and the city |
| `tools/looks.py` | What the buildings round the lake look like, read by eye: roofs, walls, heights, fences |
| `tools/town.py` | The real buildings that show from each stretch, written to `data/town.json` |
| `tools/textures.py` | Tints the source textures |
| `tools/people.py`, `simplify.mjs` | The runners' bodies, clothes and stride, written with their heads to `data/people.bin` and `textures/people.webp` |
| `tools/body.py`, `heads.py`, `hair.py` | The body everybody starts from; eleven faces with their skin, eyes and light; hair that is grown strip by strip for each cut |
| `tools/cars.mjs`, `cars-skin.js` | The kinds of car and the van, written to `data/cars.bin` |
| `tools/thin.mjs` | Which corners of each runner are enough from a few metres off, written to `data/fewer.bin`. Run it again after `people.py` |
| `tools/room.mjs`, `room.py`, `surfaces.py` | The light inside the warehouse, for before sunrise and for after the run; its concrete floor and roof foil |
| `tools/parked.mjs` | Checks that no parked car stands in a fence, a wall or another car |
| `tools/seen.mjs` | Which distant trees can be seen from where, written to `data/seen.bin` |
| `src/world.js` | Path, heights and water as functions of position |
| `src/light.js` | Sun, sky, haze and tone, shared by every material |
| `src/grow.js`, `forest.js` | Trees and leaves |
| `src/paint.js`, `painter.js`, `pictures.js` | Leaves, grass, litter and the trail, painted in a worker at the start |
| `src/ground.js` | Ground, trail, paving, the inside of the reed beds, and water |
| `src/plants.js` | Grass, single reeds, shrubs, creeper, litter and fallen limbs |
| `src/town.js` | Houses, offices, sheds and fences near the lake |
| `src/far.js`, `beyond.js`, `scenery.js` | The land, trees, homes, poles and city past the map of a stretch; the sky |
| `src/lamps.js` | Street lamps and head torches before sunrise |
| `src/sets/` | What people have built along each stretch, by name; `filament.js` is the warehouse, `room.js` and `inside.js` the things in it and how they are lit, `finale.js` the last scene |
| `src/scene.js`, `steady.js` | What is drawn each frame, and the smoothing that stops fine twigs from sparkling |
| `src/bridge.js`, `sign.js`, `hide.js` | Timber bridge, signs, bird hide |
| `src/people.js`, `runners.js` | Human models and how each one runs (`STYLE`), the group ahead |
| `src/branches.js` | Where limbs hang over the trail, and the line each runner and you take past them |
| `src/creatures.js` | Birds and turtle that you can see |
| `src/sound.js`, `birds.js` | All sound, made as it plays; the calls of fourteen birds, written from what their sonograms look like, not recorded |
| `src/story.js` | Everything the narrator says, with club moments filled in through `src/asides.js` |
| `src/body.js` | The body you run with: your line across the path, weight, steps, breath, ducking, and what comes of running well. Plain numbers, without a page |
| `src/splash.js` | Water thrown up where a foot lands in a puddle |
| `src/main.js` | Running, looking, radio, signs, side paths, photo mode, the last scene, and going from stretch to stretch |
| `src/lap.js` | The list of stretches, distance and time of morning, who has which sign, where you left off |
| `src/map.js`, `tools/map.py` | The map you hold, and the small lake on the watch, drawn from `data/map.json` |
| `src/watch.js`, `tools/wrist.mjs` | Your left wrist and the watch on it. Everything you can press while you run lies round it and comes and goes with it; the tool draws the sleeve and the watch to `data/wrist.webp` |
| `src/page.js`, `dom.js` | The page for each runner, the logbook, and small helpers for the page |
| `tools/play.mjs` | Plays the whole lap in fast time and checks it |
| `tools/feel.mjs` | Measures how the running feels (steps, bends, stops, a restless thumb all the way round), and makes strips of pictures of it |
| `tools/rats.mjs` | Runs a thousand laps as the laziest and nastiest players would, and says what each way of playing gets you and how dull it is. What must always be so is in `tests/INVARIANTS.md` |

Units are metres. The origin is the timber bridge (-31.914825, 115.811812), +x is east, +z is south and y = 0 is
the lake surface. The sun is placed from the date and time.

The bakes need the map layers and the recorded Cup track, which are not in this folder. They can all run at the same time:

```bash
python3 tools/bake.py <references dir> <cup gpx> door drain hill centre home
python3 tools/woods.py <references dir> <cup gpx>
python3 tools/town.py <references dir> <cup gpx>      # after changing looks.py or a stretch's run
python3 tools/beyond.py <references dir> <cup gpx>
```

The inside of the warehouse is lit ahead of time: `room.py` follows light from the lamps, the door and the windows round the room and keeps
what lands on each surface. **Run it again after any change to `src/sets/room.js`**; the page stops with a message if the two do not match.
It needs numpy, Pillow, embreex and Intel's Open Image Denoise, and takes under a minute:

```bash
node tools/room.mjs /tmp/room && RAYS=144 python3 tools/room.py /tmp/room .
```

## The lap

`ORDER` in `src/world.js` is the running order. A stretch that has no data file is left out, and everything else follows: the map, the
list of places, the signs and the test. One stretch is loaded at a time, always behind the map card, so nothing is ever seen loading.
Everybody on the list needs a sign: `signs` in the stretch files has to add up to at least as many as `node build.mjs --club` counts.
Give each stretch about five, 35 m apart or more. Your own is the first one past the paperbark tunnel, and whoever tells the story has the last.

A lap in progress is kept in the browser (`lap-progress`) and offered again next time. Nothing leaves the page.

```bash
node tools/play.mjs                 # a member, the narrator and a guest, on a phone and on a desk, and every line at 320 dots wide
node tools/play.mjs phone member --shots=/tmp/shots
```

It needs Playwright with Chromium, reads every sign, takes every side path, carries on after a reload, and plays the last scene. Any
warning or error in the console fails it.

## Drawing it

Nothing may appear, vanish or change shape while you run. So:

- Everything that stands still is on the graphics card before the run starts, and every shader is warmed up while the title shows.
- Detail fades as a smooth function of distance, inside the shader. Moving something in or out of a draw list must never show.
- Shadows of trees are drawn once at load. Far trees are pictures of the near ones, taken at load from eight sides.
- `src/pacer.js` times the screen's own rate (60, 90, 120 or 144) and holds it: when frames come late the picture gives up sharpness, then plants far off, then
  every other picture in the lake's mirror, in twenty steps too small to see, and takes them back slowly. A phone that saves power shows 30 a second whatever we do; that is noticed too.
- `src/meter.js` is the readout in the map panel (or `f`), and the speed test next to it: ten heavy places in half a minute, and a text to copy and send.
- What is dear to paint and mostly covered, the ground above all, is painted last (`LAST` in `src/light.js`).

`node tools/load.mjs views|paint|run|start|split|look` counts strokes, triangles, how often each dot is painted, bytes and milliseconds, and fails past its budgets.
`run --cars=200` puts two hundred cars on the roads round the start.

`data/seen.bin` lists the distant trees worth drawing from each point. **Run it again whenever the trees, the trail or the signs
move**; until then the page notices the mismatch and draws every tree, which is right but slower. It takes about three minutes:

```bash
node build.mjs
for i in 0 1 2; do node tools/seen.mjs dist/index.html data/seen.bin $i/3 & done; wait
node tools/seen.mjs join data/seen.bin 3
node build.mjs
```

`python3 -I tools/people.py <ara3d-data>/assets <ara3d>/dist/index.js data/` rebuilds the runners from the packages named under Credits. It needs numpy, scipy, Pillow, opencv-python-headless and embreex. `HEADS="beard cap"` in front makes only those heads, to try things out.

## What is real and what is not

- From data: the path, lake edge, creek, roads, tree height and cover, hills, power poles, the outline and place of every building, the city's towers, the sun, and every number on a sign.
- From photos and Street View, by eye: the bridges, the warehouse and its street, the Wildlife Centre, the mound, colours, roofs and windows of the buildings near the lake, bark, ground and paving.
- Made up: every word the narrator says, the runners' faces and builds, the exact place of most trees, and the shape of the bird hide, which the map only marks as a point.

## Credits

- Maps: © OpenStreetMap contributors and Overture Maps Foundation, ODbL.
- Buildings: Overture Maps Foundation, from OpenStreetMap contributors (ODbL) and Microsoft (ODbL). Heights of the city's towers: Wikipedia, "List of tallest buildings in Perth", CC BY-SA 4.0.
- Tree heights: Meta and World Resources Institute, High Resolution Canopy Height Maps, CC BY 4.0.
- Ground heights: Copernicus DEM GLO-30. © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
- Colours of the land: contains modified Copernicus Sentinel data 2026.
- Textures: Poly Haven, CC0 (`bark_willow_02`, `ground_grey`, `wood_chips`, `leafy_grass`, `weathered_planks`), recoloured.
- Fonts: National Park and Reenie Beanie, SIL Open Font License.
- People: MakeHuman body, clothes and hair, CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier and the MakeHuman community), by way of ara3d-data 1.4.0, CC0. Prepared with ara3d and meshoptimizer, MIT.
- The lettering on the club singlet (`data/club-mark.png`) is the club's own, traced from the singlet photo in `fctc-site`.
- Running stride: the data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. The trunk, arms and width of the track are then adjusted in `src/people.js`.
- three.js and fflate, MIT.
