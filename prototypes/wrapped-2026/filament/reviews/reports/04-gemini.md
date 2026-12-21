APPROVE

I verified the Round 4 changes across results.js, club.css, route.js, the updated test scripts, and checks.txt. No blocking issues remain in the modified code.

Verified changes:
- Zoom and offset handling (results.js): Multiplying visualViewport.height by visualViewport.scale preserves the full layout height during pinch zoom without a keyboard, so the totals stay visible and pannable. Applying visualViewport.offsetTop only when scale equals 1 stops the raised dialog from chasing pan movement while zoomed, while keeping unzoomed keyboard alignment intact.
- Landscape keyboard layout (club.css): The min-width 530 px compact grid places the heading, dismiss button, and search controls beside the table while keeping 44 px touch targets and 16 px input text. At 124 px of remaining visual height, the vertical budget fits without outer scroll and leaves one complete row in view. All 6 portrait cases (4 or more rows) and all 8 landscape cases pass in checks.txt.
- Narrow finish setback (route.js, geometry.mjs): Reducing the extra clamp from 0.09 to 0.06 caps the extra setback at 0.18 m, keeping the camera at least 5 cm inside the doorway even at 320 by 915. All three detail tiers pass geometry checks with zero intersections or discontinuities.
- Review gallery (review.py): Adds the landscape comparison block cleanly when both frames exist.

Nonblocking note:
- In regress.mjs, the new pinch-zoom block runs immediately before the keyboard dismissal check and exits compact mode first. Because the totals are already visible when the dismissal check runs, that assertion no longer verifies a hidden-to-visible transition. Moving the pinch-zoom check after the dismissal check restores the precondition, though the pinch-zoom block already exercises the same un-compacting path in fit().

Physical phone testing, exact site measurements, and the final year-end data refresh stay deferred as planned.
