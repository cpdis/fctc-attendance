# The Wednesday Lap

A 3D run along the eastern trail at Herdsman Lake, Perth, on the morning of 14 October 2026. You pick
your name, set your own pace and run past a timber sign for each person, with someone to talk to on the way.
This folder holds the first 500 m: the paperbark woods, the timber bridge and the bird hide.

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

## Where things are

| File | What it does |
| --- | --- |
| `tools/club.js` | Each person's year, from `public/data/2026.csv` with the dashboard's own functions; 2025 counts towards milestones |
| `tools/bake.py` | Ground, lake, path, trees, light and skyline, written to `data/stretch.json` |
| `tools/textures.py` | Tints the source textures |
| `src/world.js` | Path, heights and water as functions of position |
| `src/light.js` | Sun, sky, haze and tone, shared by every material |
| `src/grow.js`, `forest.js`, `atlas.js` | Trees, reeds and leaves |
| `src/bridge.js`, `sign.js`, `hide.js` | Timber bridge, signs, bird hide |
| `src/creatures.js`, `runners.js`, `sound.js` | Birds and turtle, runners ahead, all sound |
| `src/story.js` | Everything the narrator says, with club moments filled in through `src/asides.js` |
| `src/main.js` | Running, looking, radio, signs, photo mode |

Units are metres. The origin is the timber bridge (-31.914825, 115.811812), +x is east, +z is south and y = 0 is
the lake surface. The sun is placed from the date and time.

`tools/bake.py <maps dir> <cup gpx>` needs the map layers and the recorded Cup track, which are not in this folder.

## What is real and what is not

- From data: the path, lake edge, creek, roads, buildings, tree height and cover, the sun, and every number on a sign.
- From photos, by eye: the bridge, the trees beside it, bark, ground and path colour.
- Made up: Pop, the exact place of most trees, and the shape of the bird hide, which the map only marks as a point.

## Credits

- Maps: © OpenStreetMap contributors and Overture Maps Foundation, ODbL.
- Tree heights: Meta and World Resources Institute, High Resolution Canopy Height Maps, CC BY 4.0.
- Textures: Poly Haven, CC0 (`bark_willow_02`, `ground_grey`, `wood_chips`, `leafy_grass`, `weathered_planks`), recoloured.
- Fonts: National Park and Reenie Beanie, SIL Open Font License.
- three.js, MIT.
