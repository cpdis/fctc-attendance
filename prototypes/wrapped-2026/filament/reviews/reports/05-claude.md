APPROVE

Both Round 4 observations are resolved. I found no remaining defects.

1. **`fit()` in `results.js`.** It now reads `clientHeight` and `clientWidth` from `document.documentElement`, and no window dimension remains in the function. In the shrinking 3x case the old code computed 281 px and went compact. That matches the reproduced 65 to 0 and 661 to 260. The new code computes 844 px. All three pinch cases log `[65, 65, 661, 661, false]`, including the 281 by 130 override.

2. **Tests.** Dismissal now runs inside each width loop and requires hidden before and visible after. It passes at 390, 844 and 568 px. Pinch runs afterwards from a clean 390 by 844 state. All 14 visual keyboard cases remain and pass.

I count 51 PASS lines in REGRESS with no browser errors. The diff matches the source. The other logs show no regressions.

The pinch cases use simulated viewport values in Chrome. Real WebKit behaviour stays under the deferred phone check.
