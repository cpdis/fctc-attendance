# FCTC Wrapped 2026 at Herdsman Lake

This offline prototype starts at Filament Coffee, follows the lake loop and returns to the overhead results board. It uses the 14 December 2026 cutoff. It does not add a dashboard route.

## Build

Use Node 22, npm and Python 3.10 or newer. Run these commands at the attendance repository root.

```sh
npm ci
python3 prototypes/wrapped-2026/build.py
```

Open `review/wrapped-2026-build/filament/index.html` in a WebGL 2 browser. Press Play, change pace and open a marker. Select **Club year** to visit the board. Try `#lane`, `#runner7`, `#return` and `#finish`. Press H to toggle the controls.

The builder copies the source into the ignored review directory. It reads the existing attendance CSV and logo from this checkout. Each adjacent pair must share a recorded Filament Wednesday. The default story uses facts from these records. Generated pages contain names and results. Keep them private.

- [Filament](filament/source/route.js) joins the supplied route at metre 96. Both approaches sit outside the measured loop.
- `field/index.html` rebuilds the separate 7,991.674 m reference with the shared renderer. [Source points](field/source/track.js) remain unchanged.
- `field/field.html` and `field/compare.html` provide local inspection tools. Satellite views load from Google when online. The notes API needs a separate service.
- [Wednesday shot list](guide/FCTC-Herdsman-shot-list.png) and [PDF](guide/FCTC-Herdsman-shot-list.pdf) show the priority views. The optional generator uses ReportLab, pypdf and macOS fonts.
- [Sources and licences](field/credits.txt) cover the models, terrain inputs, code, materials and fonts. Local typefaces fall back to bundled open fonts. The map and building estimates need field confirmation.

## Club edition

On the original Mac, use the private editorial inputs to reproduce the approved Filament version.

```sh
python3 prototypes/wrapped-2026/build.py --club-inputs review/wrapped-2026/club-inputs
cmp review/wrapped-2026-club/filament/index.html review/wrapped-2026/filament/index.html
```

That directory supplies `edition.json` with ordered stories and bridge lines, and `fctc-logo.jpg`. Keep these inputs, the journal, original photos, annotated map, captures and generated pages out of Git. The builder leaves the original preview intact. The older reference HTML can differ from a rebuild because it predates the shared control fixes.

## Verify and debug

Run these checks after building. The browser tests use Google Chrome on macOS and Puppeteer from the sibling Cup checkout. Run `npm ci` in that checkout first. The geometry check creates the camera samples for the control tests.

```sh
cd review/wrapped-2026-build/filament
node qa/geometry.mjs full
node qa/test.mjs
node qa/regress.mjs
node qa/startup.mjs
node qa/audio.mjs
node qa/lap.mjs
python3 qa/shore.py
node ../field/qa/lap.mjs
python3 ../field/qa/notes-test.py
```

For a scratch journal, run `python3 ../field/qa/test-service.py` and open `/field.html` at the printed loopback address. It discards notes on exit. The live host and its access configuration are separate.

The [review log](filament/reviews/README.md) and [checks](filament/checks.txt) record the five rounds. Some historical comparison scripts require local frames, earlier builds or source surveys. None are required to build the two laps. If a season check fails, reconcile the cutoff, roster order, story links and totals before updating the snapshot. Weather uses presets. A physical phone test and the final December export remain open.
