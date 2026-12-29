# The Wednesday Lap

A 3D run round Herdsman Lake, Perth, on the morning of 14 October 2026: from the warehouse door, anticlockwise, and back for coffee. You pick your name, set your own
pace and run past a timber sign for each person, with someone to talk to on the way. Or you leave the lap and go where you like. The lake is one piece: 8.1 km of path
and the ground, trees and houses round it, with nothing cut out and no loading on the way.

## Build

```bash
npm install
node build.mjs          # dist/index.html: the page, with everything in it but the ground, which it fetches from world/ beside it
node build.mjs --dev    # dist/dev.html, the scene alone, for tools/look.mjs
node build.mjs --club   # print each person's year as the page will show it
node tools/serve.mjs    # look at it: serves dist/ with data/world as world/
npm test
```

`dist/` holds names and results, so it stays out of git. So do route photos, field notes, map downloads and `private/`. The page builds without `private/`, too:

- `story.js` is the narrator, told by a real club member, and `story.json` holds club moments, PBs and races. Without them, or with `node build.mjs --pop`, Pop does the
  talking, a made-up neighbour on the radio, from `src/story.js`.
- `signs.webp` is the artwork on the boards at the warehouse, which carries real business names. `signs/art.mjs` draws it, and `src/sets/atlas-signs.js` says where each board
  sits in it. Without it the boards are blank.
- `fonts/` holds Parkly Soft and Flyrail, bought from SimpleBits, for the jarrah signs, the title, the clock and the buttons. Without all seven files everything is set in National Park.

## Where things are

Every file says in its first lines what it is for and how to run it. The page starts in `src/main.js`; `src/parts.js` lists what stands in the world, `src/sets/` holds what people
have built, `src/place.js` and `world.js` answer where the ground, the water and the path are, and `src/light.js` lights every surface. Units are metres: the origin is the
timber bridge (-31.914825, 115.811812), +x is east, +z is south, and y = 0 is the lake. The sun is placed from the date and time.

| Tools that check | |
| --- | --- |
| `birdsong.py` | Cuts the birds' songs out of the recordings, takes off the rumble and the hiss and brings all to one loudness: `data/world/b_*.json`. Which seconds of which recording: `data/recordings.json` |
| `chorus.mjs` | How often a bird is to be heard, and how long it is quiet in between, over a whole lap, on foot and standing still |
| `loud.mjs` | Weighs each kind of sound against the others, in decibels: feet, breath, birds, frogs, wind, cups. Run it after changing `src/sound.js` |
| `play.mjs` | Plays the page in fast time: the lap as a member, the narrator and a guest, on a phone and on a desk, and going where you like. Any warning in the console fails it |
| `sheet.mjs` | The start screen on a phone while the rest is still on its way: the warehouse first, and the names come up under the finger |
| `glass.mjs` | An iPhone with its browser's bars showing: the names have room, the picture goes on behind the bar, and the strip behind the clock has the colour of the sky |
| `panels.mjs` | Opens and closes signs, map and settings, halfway and five times a second, pushes a sign down with a finger, and sees that nothing moves while the page loads |
| `pace.mjs`, `feel.mjs`, `alone.mjs` | How long the lap takes and where each line is heard; how the running feels; how long you go without anything to notice |
| `swarm.mjs`, `bots.mjs`, `still.mjs`, `rats.mjs` | Ten thousand bots that try to walk through walls, and a thousand laps by the worst players there are. What must always be so is in `tests/INVARIANTS.md` |
| `moon.mjs` | Runs the lap in moon gravity, frame by frame: how long the bounds are, that no head gets into the branches, and that the view never jumps. `roof.mjs` measures how much room there is overhead; run it again after moving a tree or a beam |
| `load.mjs views\|paint\|run\|start\|split\|look` | Strokes, triangles, how often each dot is painted, bytes and milliseconds. Fails past its budgets. `run --cars=200` puts two hundred cars on the roads round the start |
| `eggs.mjs` | Goes to every egg on land: what it lies on, whether there is a place to stand beside it, and whether a tap takes it. About 20 s an egg; `--only=van,pony` for some |
| `parked.mjs` | Whether every parked car stands clear |
| `flicker.mjs` | Goes round the lap and paints each view three times with a hair's difference in depth: what changes by more than that hair is two surfaces in the same place. With `--sizzle` it looks for what does not come to rest from one picture to the next |
| `views.mjs` | The same pictures of the lap every time, on a desk or a phone, without names: to compare a build with the one before, or to show to somebody who judges them |
| `heat.mjs` | On a Mac with Chrome: how hard the page works the graphics card, and what each thing in the picture costs it. This is the one that says why a fan comes on |

| Tools that make something | |
| --- | --- |
| `fetch.py`, then `world.py` | The ground: `data/world`, one file for each square, and `data/lap.json`. The six places that were done first, `data/{door,drain,hill,centre,woods,home}.json`, go into it as they are; `stretches/` and `survey.py` say what the maps cannot |
| `birds.mjs`, `sights.mjs`, `town.py`, `beyond.py`, `map.py` | After the ground has changed: where the birds live, which of them really show from the path (asked of the picture itself), the buildings and parked cars near the trail (`looks.py` says how they look), everything out to 9 km, and the drawn map |
| `people.py`, `body.py`, `heads.py`, `hair.py`, then `thin.mjs` | The runners: `data/people.bin`, `textures/people.webp` and `data/fewer.bin` |
| `bare.py` | After `people.py`: the light on the skin round the armholes of the club's singlet, worked out again with the cloth cut where `runners.js` cuts it |
| `cars.mjs`, `wrist.mjs`, `textures.py`, `surfaces.py` | The cars, your left arm with the watch, and the source textures |
| `room.mjs`, `room.py` | The light inside the warehouse |
| `beasts.py` | The great white and the crocodile, sculpted from solid shapes: `data/beasts.bin`. `shark` or `crocodile` makes one of them, `--quick` a rough one to try things out. Needs `pip install numpy scikit-image fast-simplification`; half a minute each |
| `signs.mjs` | Reads every sign and every page of the logbook in the finished page and holds them against the sheet, counted a second time (`tests/recount.mjs`). Run it after each new sheet |
| `mend.py` | Puts right by hand what is wrong in the finished ground, square by square: the way past the carpark, trees that are not there. The ground cannot be baked again exactly, so corrections go in here, at the end of its list. Each is done once: `mended` in `data/lap.json` counts them. Then `birds.mjs`, `roof.mjs` and `sights.mjs`, and `npm test`, which knows what has to be so along the way (`tests/way.test.mjs`) |
| `above.py` | What was measured from above on 28 December, place by place round the lap: outlines of the car parks, single trees, posts, side paths, the pony club's house. `mend.py` reads it |
| `cards.mjs` | A picture of everybody's sign, into `private/cards/`, for the links that open the lap at one sign. Two minutes or so. **Run it again whenever the attendance sheet has changed**, then `site.mjs`. Names behind it do only those |
| `title.mjs` | The still that stands behind the title until the lake is up. Run it again when the start has changed, then build again |

The bakes need the map layers and the recorded Cup track, which are not in this folder. `python3 -I tools/people.py <ara3d-data>/assets <ara3d>/dist/index.js data/` rebuilds the runners
from the packages named under Credits, with numpy, scipy, Pillow, opencv-python-headless and embreex. `HEADS="beard cap"` in front makes only those heads, to try things out.

`room.py` follows light from the lamps, the door and the windows round the room and keeps what lands on each surface. **Run it again after any change to `src/sets/room.js`**; the page
stops with a message if the two do not match. It needs numpy, Pillow, embreex and Intel's Open Image Denoise (`pip install embreex oidn tbb`), and takes under a minute:

```bash
node tools/room.mjs /tmp/room && RAYS=144 python3 tools/room.py /tmp/room .
```

Everybody on the list needs a sign: `signs` in `data/lap.json` has to be at least as many as `node build.mjs --club` counts. Your own is the one at the end of the paperbark tunnel, and
whoever tells the story has the last. The button at the door goes straight to yours, and neither it nor Skip ever puts you down past it (`door` in `src/director.js`). A lap in progress is kept in the browser (`lap-progress`) and offered again next time. Nothing leaves the page.

## The bar while it loads

`src/progress.js` guesses at every moment how long the rest will take, from what still has to come down at the speed this connection shows and what still has to be built at the speed
this phone shows, and moves the bar at the speed that ends just then. It keeps both speeds in the browser (`lap-load`) for the next visit. `STEPS` says what each part takes on a fast
laptop. `data/opening.json` lists the ground that the start needs, so that all of it is asked for at once: after moving the start or changing what is seen from it, run
`node tools/load.mjs start --write` and build again.

## How fast it goes by

The pace on the button (5:30, 4:45 or 4:00 a kilometre) is how fast you really go wherever there is something to tap: a sign, an animal, a path that turns off. The ground eases off
for it and stays slow until you are past it or have tapped it. Everywhere else it goes by at about 24 metres a second, so that eight kilometres fit into about a quarter
of an hour.
`src/director.js` works that out before you set off, and `src/spotter.js` slows it down for an animal that nobody planned. `data/sights.json` says which animals show from the path.
The watch gives your own time: metres times pace.

What makes it feel fast there is borrowed from racing games, and all of it grows with the speed and goes again when the ground eases off: the view opens a little, your eyes sink, midges and
dust streak past (`src/rush.js`), and trees and posts close to the path whoosh. "Rush of speed" behind the gear turns it on and off, and on a device set to show less motion it is off to begin with.

## The settings, and the moon

Everything there is to set is behind the gear beside the map pin: `#set` in `src/index.html`, opened by `openSet` in `src/main.js`. A new setting is one more switch there and one
line for what it does. The map has only what belongs to the map.

The pages slide in with transitions, never with keyframes, so that they can be turned round at any moment. What gives under a finger is `:active` and `scale`; anything for `:hover` belongs in the
one block for a real pointer in `src/style.css`, or it sticks on a phone.

Spaceman turns gravity down to 1.62 m/s² for everybody on the lap. `src/hop.js` is one runner's bound: a push off one leg, a flight that obeys the law of falling, a landing on the
other. How long somebody stays up depends on how fast the ground goes by, and on what hangs over the next few metres (`data/roof.json`). The last scene at the warehouse is in
ordinary gravity.

"120 frames a second" is off to begin with, whatever the screen can do: every picture costs the same, so sixty of them are half the heat.

## In the lake

Exploring, whoever keeps walking into open water goes in head first and swims where they look. `src/swim.js` has the bottom, the swimmer and where every animal is going, without a
picture; `src/dive.js` paints it, as a scene of its own that is only made once somebody explores, so it costs the lap nothing; `src/beasts.js` has the shapes
and the skins. The minnows, pygmy
perch, nightfish, cobbler, oblong turtle and tiger snakes belong to the fresh waters round Perth. The crocodile and the great white do not, and nobody is hurt.
What the creatures and plants keep off the bottom is drawn once a picture from straight up the beams (`shade` in `src/dive.js`), with smaller copies for the soft edges. `src/undersound.js`
is what you hear down there: nothing is recorded, all of it is worked out from what makes the sound, such as the size of a bubble.

Some way out from where you went in, wherever there are a hundred metres of open water, the bottom drops from 4.5 to 20 m and there is a city down there. It is the one thing round this lake that is not real.
`src/deep.js` says where the hole is, how deep, and what a swimmer can bump into. `src/city.js` cuts the stone: one shape, with the kind of stone and its place on the block at every corner, and one
program that paints it. It is built a few milliseconds at a time while somebody explores (`ready` in `src/dive.js`). The hole stays where it is while you are within 140 m of it, and turns up ahead of you again when you are not.
The city has a shadow map of its own, painted again only when the sun or the city has moved. The runners down there are the ones from the lap, in stone, and nobody's likeness.

## Small things to find

- **Names with a start of their own** (`starts` in `story.js`, `src/pools.js`, `src/main.js`): late at the door, boots, a Snooze button, every puddle. Who has which is only in `private/story.js`.
- **Marty's list** (`src/field.js`): the animals and birds of the lap on paper, from the map and from the end card. What you have spotted stays ticked from lap to lap (`lap-field` in the browser), and a tap plays the recording of that bird.
- **Your own headstand** (`src/topple.js` balances, `src/upside.js` has the two who can): from the grass at the end of the lap. A finger holds the picture where it touches it and turns it. Whoever asked for less motion balances a spirit level.
- **The year in thirty seconds** (`src/year.js`, `src/weeks.js`): in the bird hide, every Wednesday goes round the map as dots, without names. `tools/club.js` puts into the page which Wednesdays each person came.
- **The egg hunt** (`src/eggs.js`): twelve foil eggs for whoever explores, ten on land and two in the lake. After the first, the map shows where to look. After the twelfth the bunch wears rabbit ears (`src/ears.js`, a switch behind the gear). `tools/eggs.mjs` goes to every egg on land and sees that it lies on something, that there is a place to stand and that a tap takes it.

## Sending a sign

"Send your sign" on somebody's page makes a picture of their board out on the trail (`src/send.js`) and a link that ends in their name. Whoever opens that link sees the sign in the chat and is put down in front
of it. For the chat, `tools/site.mjs` writes one small page for each sign, with the picture from `tools/cards.mjs`. Nothing is sent by itself: the phone's own share sheet does it, or the link goes on the clipboard.

## Drawing it

Nothing may appear, vanish or change shape while you run. So:

- Everything that stands still is on the graphics card before the run starts, and every shader is warmed up while the title shows. Only the ground, and what grows on it, comes and goes.
- Detail fades as a smooth function of distance, inside the shader. Moving something in or out of a draw list must never show.
- Shadows of trees are drawn as you come near, well before you can see them. Far trees are pictures of the near ones, taken at load from eight sides.
- What stands near you is painted first: runners, reeds, leaves, houses, then the ground, the far shore and the sky (the numbers are at the top of `src/light.js`). A chip that sorts things out by itself
  stops doing so for anything with holes in it, which is most of a wood, so the order is what keeps hidden dots from being painted. For the same reason the cards of the grass are cut close to the tuft.
- The leaves near you are painted in the order of their distance, and the thick of a far spray is closed, so that it hides what is behind it. Most of what a wood costs is leaves painted
  over leaves; look at `tools/load.mjs look` and at a real graphics chip before and after any change to `src/forest.js`, `src/grow.js` or the leaves in `src/paint.js`.
- The long shadow of somebody running is one flat stroke for everybody (`src/cast.js`), worked out from the bones, and not a second drawing of the runner.
- `src/pacer.js` times the screen's own rate (60, 90, 120 or 144) and holds it: when frames come late the picture gives up sharpness, then plants far off, then
  every other picture in the lake's mirror, in twenty steps too small to see, and takes them back slowly. A phone that saves power shows 30 a second whatever we do; that is noticed too.
- `src/meter.js` is the readout in the settings (or `f`), and the speed test next to it: ten heavy places in half a minute, and a text to copy and send.
- What is dear to paint and mostly covered, the ground above all, is painted last (`LAST` in `src/light.js`), and whatever is solid before anything that is cut out (`CUT_OUT`).
- A vertex goes into the view first and into the picture second: `projectionMatrix*(viewMatrix*vec4(vP,1.))`, with the brackets. Without them the two tables are multiplied together
  first, and at the warehouse, 1.2 km from the origin, that puts things up to 2 cm wrong in depth at twenty metres, differently with every step you take. Print on boxes, names on
  signs and paint on walls then flicker. With them it is a tenth of a millimetre.
- What lies flat on something else is moved up in depth (`polygonOffset`), and faces that look away from you go back by a hair (`turned` in `src/light.js`).
- Large flat things are made of many squares that grow with the distance. As two triangles of six kilometres the lake was up to 26 cm too high or too low, depending on where you looked,
  and jumped over its own shore.
- The lake's mirror looks along the water with a slanted front plane, so no surface has to ask whether it is under water. While you stand still it is painted every second time.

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
- Birds: recordings from iNaturalist, CC BY 4.0 or CC0, cut out, cleaned and levelled by `tools/birdsong.py`. By smathichong, Melvin Xu, Sam Hambly, David Gobbett, Maria Duynisveld, Richard Littauer, Jared Shorma, Millie Brady, Jono, Garry Lydon, i_c_riddell, E. A. and people who gave theirs away. Which one is whose, with a link to each: `data/recordings.json`, and on the page behind the gear.
- three.js and fflate, MIT.
