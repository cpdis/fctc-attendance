CHANGES

One issue remains, in the zoom change. The other two changes check out.

**Zoom fix does not hold in Safari** (`fit()`, `filament/source/results.js:32`)

- **Trigger:** Open Club year in Mobile Safari with no keyboard. Pinch past about 2× on a 390 px wide phone.
- **Cause:** WebKit reports `innerHeight` and `innerWidth` from the visual viewport during a pinch, so both shrink with the zoom. `Math.min(innerHeight, viewport.height*viewport.scale)` then returns the pinched value. `raised` stays false and the unraised branch at line 37 sets `compact`.
- **Impact:** The totals, date, guest note and key disappear, and `--available` shrinks the dialog. This is the behaviour the round set out to remove.
- **Why the test passes:** `regress.mjs` overrides only `visualViewport.height` and `scale`. `innerHeight` stays 844, which does not model Safari. At scale 2 the pinched height of 422 also sits above the 390 cut-off, so the case could not fail anyway.
- **Remedy:** In `fit()`, read the layout size from `document.documentElement.clientHeight` and `clientWidth` in place of `innerHeight` and `innerWidth`. Run the zoom check at scale 3 with `innerHeight` overridden to 281 and `innerWidth` to 130.

I traced this from WebKit's behaviour and did not run it. One pinch in Safari with `innerHeight` logged will confirm it.

**Verified**

- **`club.css`:** At 124 px the dialog is 110 px high and the section content is 93 px.
  - The close row (44) plus the search (47) needs 91.
  - The heading (31) plus one row (45) needs 76.
  - The new selectors outrank both the short landscape grid and the base compact rules.
  - The reported `[1, 93, 43, 153]` agrees, and all eight landscape cases pass.
- **`results.js` offsets:** At scale 1 the keyboard offset is unchanged. The six portrait cases show four to six full rows.
- **`route.js`:** The finish reaches at most z = -0.05 at any aspect, which is 5 cm inside.
  - The change only affects aspects below 0.396.
  - The eye sits 9 cm closer, under 2% of the 5.7 m view distance.
  - The easing still matches the entry speed by construction.
  - Geometry reports zero issues on all three tiers, including the new 320 × 915 doorway check.
