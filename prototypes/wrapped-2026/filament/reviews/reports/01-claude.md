CHANGES

FCTC Wrapped 2026, independent technical review, round 1. Snapshot of 20 December 2026.

I read the source, the QA scripts, `checks.txt` and the six renders. I ran no code. Distances below are hand sums of the route nodes in `route.js`.

Seven items remain. Two are medium. Five are low. Totals, the 31 and 29 counts, the route order and the plain lap build are correct.

## Findings, highest priority first

### 1. Medium. A tap beside the board restarts the whole journey

- **Where:** `field/source/main.js:237` (`canvas.onpointerup`), with `play()` at line 158.
- **Trigger:** At the finish, tap or click the canvas anywhere off the board. A double-click to recentre the view (line 241) does the same.
- **Effect:** `club.tap` returns false. The handler falls through to `play(!playing)`. `play(true)` sees `s>=lastStop-.05` and calls `jump(first)`. The camera jumps to the lane and starts to move. The "Club year" button hides when `s` passes `first`. The visitor loses the finish view. A double-click leaves the visitor paused in the lane.
- **Remedy:** In the tap branch, do nothing when `club` is set and `s>=lastStop-.05`. Keep the restart on the Play button, the pace buttons and Space. Leave the plain lap build as it is.
- **Verify:** Add a case to `filament/qa/test.mjs`. At `#finish`, click a canvas point off the board, then double-click it. Assert that `#scrub` still equals `fit.last` and that `#choices` stays visible.

### 2. Medium. Street names are wrong on the return leg

- **Where:** `filament/source/route.js:107-111` (`placeName`).
- **Trigger:** Play or scrub the return leg from the lake to the doors.
- **Effect:** The return thresholds are fixed offsets from `last` (89 m and 44 m). The road crossing sits about 103 m before `last`. `speed()` on line 99 already places it at `last-junction-2`. The title reads "Back to Filament" on the crossing. It then reads "Jon Sanders Drive" for about 45 m of ground that the outward leg names "Pearson Way". The same text goes to the slider `aria-valuetext`.
- **Remedy:** Derive the return crossing from the curve, for example `end+back.station(bed(581,-1186))`. Use the same 10 m window as the outward leg. Show "Pearson Way" after it. Use that one value in `speed()` too.
- **Verify:** In `filament/qa/geometry.mjs`, take world points on the shared road nodes. Assert that `placeName` gives the same street for the outward station and the return station of each point.

### 3. Low. Arrow keys on the focused slider move 1 mm

- **Where:** `field/source/index.html:34` (`step=".001"`), `field/source/main.js:218-219` and `main.js:199`.
- **Trigger:** Tab to the slider, or drag it with a mouse, then press Left or Right.
- **Effect:** The key handler skips the slider. The browser then moves the value one step, which is 1 mm on a route of about 8.3 km. Each press also runs `jump`, which stops travel and closes an open story. A keyboard user cannot scrub. Both builds have this defect.
- **Remedy:** Handle the arrow keys for the slider in the key handler. Call `preventDefault()` and use the same 5 m jump. Keep the step, because QA reads exact positions from the slider.
- **Verify:** Focus `#scrub`, press Right, and assert a 5 m change.

### 4. Low. The first marker is absent on the return leg

- **Where:** `field/source/crossing.js:144-145` (`faces`), called at `field/source/main.js:356`.
- **Trigger:** Leave the lap at `end` and walk the first 40 m of the return leg.
- **Effect:** `faces` hides a marker when `|s-r.at|` is 146 or more. On the return leg `s` is above `end`, so the gap to marker 1 is about 7,850. The camera walks along the track toward that marker, about 50 to 90 m ahead, and the sign is not there. The outward leg shows it from the same junction.
- **Remedy:** On the two legs, decide visibility from the camera distance to `r.focus`. Keep the `s` test on the lap.
- **Verify:** Open `#return`, look along the track, and confirm that marker 1 shows. Confirm that only nearby signs hold a texture.

### 5. Low. The route samples ground height before the apron exists

- **Where:** `filament/source/route.js:7-11` and `34-38` (`bed`), `filament/source/visit.js:34-37` (`addPavement`).
- **Trigger:** Module load order. `route.js` computes node heights at import. `buildClub()` adds the apron later. `ground()` reads `paved()`, and paved ground has one tenth of the natural relief.
- **Effect:** The node at (543.1, -1234.8) lies inside the new apron and keeps its old height. The eye height there differs from the drawn ground by the natural relief at that point. I estimate less than 0.2 m. `geometry.mjs` tests the lane floor only, so QA does not see it.
- **Remedy:** Add the pavement before `route.js` computes its nodes. For example, move the `addPavement` call into a module that `route.js` imports first.
- **Verify:** In `geometry.mjs`, sample both legs each 0.5 m outside the building. Assert that the pose height matches `ground()` within 3 cm.

### 6. Low. Keyboard focus is lost after a jump from the runner list

- **Where:** `filament/source/results.js:97`, `filament/source/visit.js:92`.
- **Trigger:** Open the list with the keyboard from "All runners". Activate a runner link.
- **Effect:** `dialog.close()` returns focus to the "All runners" button. `sync` then hides that button because the camera is on the lake. Focus falls to the page body. The story opens without focus.
- **Remedy:** After the jump, move focus to the story close button `#close`.
- **Verify:** In `test.mjs`, after the row click, assert that `document.activeElement` is inside `#story`.

### 7. Low. Each key press in the search field renders the full scene

- **Where:** `field/source/main.js:259`.
- **Trigger:** Type in "Find a runner".
- **Effect:** The window listeners for `keydown` and `input` call `wake`. The page renders one full WebGL frame for each key under the modal. This is wasted work on a phone.
- **Remedy:** Skip `wake` while `dialog[open]` exists. A row click still wakes the scene, because the dialog closes before the click reaches the window.
- **Verify:** Count draws as `test.mjs` does. Type five letters in the search field and assert zero new draws.

## Checked and sound

- **Totals.** `build.py` asserts 155 runs, 1,283 visits, 46 guest visits, 13,221.07 km, 31 people and 29 markers. The board, the dialog and the guest line read the same season data. All dates read 14 December.
- **Route.** The walk starts at `first`, joins the GPX at 96 m, stops at 29 markers in order and ends at `last`. Position and heading are continuous at the join and at `end`. The plain lap keeps `first=start` and `lastStop=end` when `WITH_FILAMENT` is absent.
- **Runner list.** The list shows 31 rows and 29 marker links. The key handler ignores keys while the dialog is open. Escape, the close button and a backdrop click close it.
- **Context restore.** three.js rebuilds the GPU state. `main.js:256` requests a new shadow map and a frame. The phone reflection throttle refreshes on that frame.
- **Load gate.** The venue and bark textures are requested at import, before the one-shot `loaded` promise can resolve. I found no late texture request in the modules that I read.
- **Cost.** The page draws no frames at rest. Marker textures stay inside their distance limits. The venue hides beyond 216 m. The lake hides inside the venue.
- **Renders.** The board fits on the 390 by 844 phone frame and on the desktop frame. The controls do not cover it.

## Limits

- The snapshot omits `year.js`, `network.js`, `fit.json` and `field/qa/camera.mjs`. I did not check them.
- I skipped the dockets display, the cans display and the display switcher, as instructed.
- I did not count the deferred items as defects.
