CHANGES

Round 2 verification
The prior fixes hold across the inspected snapshot with no regressions in the full GPX build or the warehouse route:
- Startup holds the loading batch open until all textures and club assets finish, reuses the small enamel tile, shrinks evicted sign canvases to 1x1, and caps mobile anisotropy at 2.
- The overhead board is the sole display. Apron rasterisation clips to its padded bounding box, roof geometry drops to 2,376 phone triangles while still casting shadows, door rivets use a 20-triangle icosahedron, far static tiles cull before the lake reflection pass, forest batches upload only packed prefixes, and HUD sync skips redundant writes.
- Keyboard travel, accessible progress and weather labels, graph roles, stale minimap collapse, dialog dismissal on navigation, primary-pointer tracking, continuous threshold speed, matching return crossing labels, indoor rain muting, audio resume cancellation, and WebGL loss/restore recovery all work cleanly.
- Next and playback stop checks align to 1 mm, clearing the URL hash returns to the lane, stray clicks beside the board do not restart the trip, dialog typing triggers zero WebGL draws, markers switch to camera distance across both connectors and the closing GPX seam, stitched terrain interpolation matches the mesh diagonal, and search result links focus the story close button.

Remaining issue

1. iOS Safari keyboard leaves the runner list clipped between 390 px and 460 px visual height
- Trigger: Open the runner list on a portrait iPhone (393 to 402 px wide) in Safari and focus `#search`. Safari shrinks `visualViewport.height` to roughly 395 to 440 px while leaving the layout viewport above 560 px.
- Impact: Neither `@media (max-height: 560px)` nor `.compact` activates. The full header, date, summary, guest note, search bar, footer, and padding consume about 328 px, leaving `#scroll` only 46 to 91 px tall. The 40 px sticky table header fills most of that space, leaving less than one 45 px result row visible while typing.
- Function: `fit()` in `filament/source/results.js` (`dialog.classList.toggle('compact', height < 390 && (innerWidth < 530 || raised || height < 300))`).
- Remedy: Toggle `compact` whenever `raised && height < 520` (or whenever `raised` is true) in addition to the non-raised short-window condition `height < 390 && (innerWidth < 530 || height < 300)`.
