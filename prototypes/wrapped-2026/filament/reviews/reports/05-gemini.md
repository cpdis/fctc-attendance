APPROVE

This revision fixes both Round 4 findings without regressions.

1. In `fit()` in `results.js`, reading `document.documentElement.clientHeight` and `clientWidth` keeps layout sizing independent of `window.innerHeight` and `window.innerWidth` in standards mode. A shrinking window during pinch zoom no longer triggers `raised` or `compact` mode or collapses dialog height.
2. In `regress.mjs`, keyboard dismissal now verifies the hidden-to-visible transition (`summary.clientHeight` from `0` to positive) at 390 px, 844 px, and 568 px, and restores mocked viewport state before pinch checks. All 14 visual keyboard checks pass.
3. Separate pinch checks at 390 by 844 cover 2x fixed, 3x fixed, and 3x shrinking-window (130 by 281) cases. Each keeps totals at 65 px, dialog height at 661 px, and `raised` off. All 51 regression checks and the full suite pass with zero browser errors.
