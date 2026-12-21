# Filament walkthrough review, 20 December 2026

[Read the saved checks](../checks.txt). The original before-and-after renders remain local. These reports refer to the code at each review round. Source links now point to the final files.

## Review scope

Colin chose the overhead board. The private preview contains the interactive route and its illustrated guide. The original GPX and the field journal remain separate. The baseline and comparison files stay on this Mac.

Both reviewers received code and verification results. The first review also included rendered scenes. We excluded the nine reference photos, marked map, journal, runner data files and raw attendance records. Claude used Fable 5.2 at Extra High. Gemini used Neon High.

## Round 1

| Claude | Gemini | Change and proof |
| --- | --- | --- |
| 1 | | A missed tap or double click keeps the finish visible. [Control tests](../qa/test.mjs) |
| 2 | | Both directions now place the label and slowdown at the same physical crossing. [Route](../source/route.js) |
| 3 | 3 | The slider moves 5 m with arrows and 100 m with page keys. [Keyboard tests](../qa/regress.mjs) |
| 4 | | Sign visibility uses camera distance on the approach, the return and the final part of the GPX. [Marker tests](../qa/geometry.mjs) |
| 5 | | Apply paving first. Then fit the camera to the final triangle grid. [Height checks](../qa/geometry.mjs) |
| 6 | 8 | Give focus to the story after a list jump. Restore focus on close. Expose graph roles and weather labels. [Focus tests](../qa/regress.mjs) |
| 7 | | Searching redraws the list without drawing the lake. [Draw counts](../qa/test.mjs) |
| | 1 | Hold the loading batch open through asynchronous assembly. [Delayed texture test](../qa/startup.mjs) |
| | 2 | Reuse the enamel pattern. Release evicted sign canvases and textures. [Benchmark](../qa/signs.mjs) and [repetition test](../qa/repeat.mjs) |
| | 4 | Pause on WebGL loss. Refresh the lake and shadows on recovery. [Loss and restore tests](../qa/regress.mjs) |
| | 5 | Preserve motion at the door and ease the view onto the board. [Pose checks](../qa/geometry.mjs) |
| | 6 | Ignore a second pointer and secondary mouse buttons. [Input tests](../qa/regress.mjs) |
| | 7 | Collapse the minimap on leaving the measured lap. [Return test](../qa/regress.mjs) |
| | 9 | Reduce roof and fixture geometry. Keep the roof shadow because it blocks the only overhead sun source. Limit pavement painting, culling and instance uploads to the affected area. [Rendering probe](../qa/perf.mjs) |
| | 10 | Cancel stale audio starts and stop rain inside. [Audio test](../qa/audio.mjs) |
| | 11 | Keep one scrolling list and adapt to the visible height. [Keyboard test](../qa/keyboard.mjs) |

Additional checks caught skipped stops just before the marker and board. Play and Next now share a 1 mm tolerance. Clearing a saved URL fragment returns to the start.

## Round 2

Claude approved the code it received through Amp. That client clipped part of the source. The next round uses the Claude CLI and includes those files. The [shoreline test](../qa/shore.py) checks 3,200 rays against the saved baseline. The [height test](../qa/geometry.mjs) now enforces 1 cm for all 583 terrain samples per detail level.

Gemini identified a keyboard case where the layout viewport stays tall. The regression test now holds the page at 844 px and varies the visible height independently. At 395 px, it fits four complete rows. [Before](../frames/keyboard-previous.jpg) and [after](../frames/keyboard-current.jpg).

## Round 3

Both reviewers approved this revision. The Claude CLI reviewed the files that Amp had clipped. Claude's optional phone notes led to additional tests. They confirmed a missing result row in landscape, a hidden summary on zoom, and a finish just outside the door on a very narrow screen.

The [runner search](../source/results.js) accounts for pinch zoom. The [landscape layout](../source/club.css) places search and close beside the table. At 568 × 124 px, one full row fits. [Before](../frames/landscape-previous.jpg) and [after](../frames/landscape-current.jpg). Portrait tests require at least four full rows. The [camera](../source/route.js) stays at least 5 cm inside the door at the narrowest finish.

## Round 4

Gemini approved the build. It noted that the dismissal test ran after zoom had already restored the totals. Each of three widths now requires the totals to be hidden during search and visible on dismissal.

Claude found a second zoom case. The estimated height still shrank when the window changed size with a pinch. Using the document's layout dimensions retains the summary. Before the fix, the simulated 3× zoom reduced the summary height from 65 px to zero. It now stays at 65 px and the dialog stays at 661 px. [Regression tests](../qa/regress.mjs).

## Round 5

[Claude Fable 5.2 Extra High](reports/05-claude.md) and [Gemini Neon High](reports/05-gemini.md) both approved. They reviewed the code, changes and test output. The runtime checks ran locally.

All 51 browser regressions passed. The 14 keyboard cases use a simulated visual viewport. Pinch tests use 2× and 3× zoom and include both fixed and shrinking window dimensions. The iPhone 17 Pro simulator checked Safari for the lane, board and private guide.

The private builds match the files on this Mac. No photos, annotated map or local reports are served. The journal has 23 notes and 24 revisions. The next checks are a real phone, an on-site walk for dimensions and alignment, and the final year-end data.
