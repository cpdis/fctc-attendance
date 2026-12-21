APPROVE

I read the supplied source and tests. I ran nothing and relied on `checks.txt` for runtime results.

**Keyboard fix: verified**
- `fit` in `filament/source/results.js` uses the smaller of the layout and visual heights. It sets `raised` when the keyboard hides more than 12 px, sets `compact` under 560 px and pins the dialog at `offsetTop + 7`.
- The `.compact` selectors outrank both short-window media blocks.
- My arithmetic matches the log. At 390 px the fixed parts take 113 px and the list gets 256 px, as in `[4, 256, 43, 419, 0]`.
- The six plain window sizes still pass. Totals return when the keyboard closes.

**Route and controls: no regressions found**
- **96 m join.** `away` ends on `point(96)` after a node 2.72 m back on the tangent. Heading reaches `tangent(join+1.5,7)` at the seam. The baked height keeps the GPX value there. `main.js` switches at the same station.
- **Return.** `back` starts at `point(end)` with the GPX heading, then reuses the reversed `road` nodes. One crossing point sets both stations, so label and speed cap match each way.
- **Camera height.** `main.js` adds 1.62 m once. The finish aim and the inspection views account for it. The finish goal sits about 0.26 m inside the doors at 390 × 844 and 2.1 m inside on desktop.
- **Controls.** Map seeks, the minimap and `#m` links clamp to 96 through the GPX end. A missed tap at the finish cannot restart the lap.
- **Terrain.** `meshHeight` matches the triangle split in `terrain`. `addPavement` pads 2 m around a 1.7 m edge scan, so its window cannot wrap.
- **Full GPX build.** `rebuild.py` never defines `WITH_FILAMENT`, so that build keeps 0 to 7,991.674.
- **Figures.** The build asserts, board, dialog and guide agree on 155, 1,283, 46, 13,221.07, 31 and 29.
- **Tests.** Geometry asserts 583 points at 1 cm on all three tiers. The logged 0.0096 m leaves 0.4 mm of margin. WebGL counts stay level from pass 2 to 6.

**Notes for the deferred phone pass. None blocks approval.**
1. `regress.mjs` accepts 2 rows in the keyboard test. The log shows 4 to 6, so the claim holds, but the assertion would miss a drop to 2 or 3.
2. No test covers a landscape phone with the keyboard open. The compact layout needs about 210 px of visible height to show one full row. Expect the field and count but no rows until the keyboard closes.
3. Pinch zoom also shrinks the visual viewport. `fit` cannot tell it from a keyboard, so the list may turn compact while zoomed.
4. Below about 0.39 aspect the finish goal lands up to 4 cm outside the door line. No target phone is that narrow.

**Not reviewed**
`pace.js`, `front.js`, `sign-art.js` and the other omitted modules. I took `move`, font loading and the venue model from the test results.
