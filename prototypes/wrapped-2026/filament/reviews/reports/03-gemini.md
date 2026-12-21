APPROVE

This revision resolves the mobile runner search issue and shows no regressions in the supplied files or tests.

Mobile runner search and dialog fix
- `results.js` (`directory` and `fit`) detects visual viewport shrinkage (`raised = height < innerHeight - 12`) and toggles `compact` below 560 px while the keyboard is open.
- `club.css` pins `#results.raised` to `visualViewport.offsetTop + 7px` and hides header metadata, totals, guest note and legend in `#results.compact`. Selector specificity overrides both narrow-phone and landscape media rules.
- `regress.mjs` and `checks.txt` confirm 4 to 6 full rows stay visible across all six tested visual heights (390 to 510 px) at 844 px layout height and 36 px scroll offset, with zero outer scroll and restored totals when the keyboard closes.
- Typing in `#search` triggers zero WebGL draws. Focus moves to the marker close button on runner selection and returns to `#warehouse` on dismiss.

Route geometry, terrain and controls
- `route.js` starts outside the blue doors, joins the unchanged GPX anticlockwise at 96 m with matching position, tangent and pitch, and returns along the longer 228 m leg into the warehouse.
- `crossing` and `homeCrossing` both report `Jon Sanders Drive` and cap speed within 12 m.
- `pose` keeps standing eye height (+1.62 m in `main.js`), cancels the default `-0.052` pitch offset when aiming at the overhead board, and normalizes approach speed across the doorway on narrow screens.
- `fitSurface` samples the stitched triangle mesh through `meshHeight` in `terrain.js`, holding ground error to 0.0096 m across all 583 points on full, balanced and light tiers (0.0139 m against the apron model), with zero intersections, discontinuities or raised terrain.
- `shore.py` confirms zero changed distances across all 3,200 shoreline rays.
- `footprint.js` (`addPavement`) updates the asphalt mask only when `route.js` loads, preserving the separate 7,991.674 m GPX build and its original bounds.

Lifecycle, culling and data integrity
- `main.js`, `visit.js`, `crossing.js`, `kit.js` and `visibility.js` handle static frustum culling, instanced forest packing, marker texture eviction, zero idle draws and WebGL context loss and restoration without object leaks across 174 marker visits and six full dialog cycles (`repeat.mjs`).
- `build.py`, `results.js` and `test.mjs` match the Dec 14 snapshot (155 club runs, 1,283 visits including 46 guest visits, 13,221.07 km, 31 active runners, 29 markers) with the overhead board as the sole display.

Deferred items (exact site measurements, physical phone performance and final data refresh) remain appropriately open.
