# What must always be so

**Proven**: follows from the few lines of code named, by the argument given. **Tested**: no counterexample found, no more than that. **False**: here is the counterexample.
The judge (`tools/bots.mjs`) finds walls, water and height in its own way and shares no code with `src/free.js`, but it reads the same shapes and the same ground. That node walks like the page is meant to be shown by `node tools/swarm.mjs page`; it has not been seen to finish yet.
"Swarm" is `node tools/swarm.mjs`, "walk" and "lap" are `tests/walk.test.mjs` and `tests/lap.test.mjs`, "monkey" is `tools/monkey.mjs`, which needs a build and a browser and is not part of `npm test`.

## On foot (src/free.js)
| | how it is checked | |
|---|---|---|
| Never more than 3 cm inside anything solid | swarm, walk, every step | Tested. `land` takes only places where `push` finds nothing, so it is as true as `solid` is. That was false for clumps of trunks wider than 2.2 m on the next tile (`inside-77132606`) |
| Never through a wall or fence between two steps | swarm, walk: segment against every shape | Proven, if `solid` tells the truth: both ends of a stride are .3 m clear and it is at most .3 m long, so its middle is still .15 m clear of any line |
| Never in water deeper than the knee off the boards | swarm, walk | Proven for where a stride ends (`land` refuses it), tested in between |
| Never under the floor, never more than a step above it | swarm, walk | Proven: `tick` holds `y` between .2 m under and .3 m over `floor`. Tested against the judge's own floor |
| Never up or down more than .4 m in a stride | swarm, walk | Proven: `stride` refuses it (`CLIMB`) |
| Never nearer than about 200 m to the end of the ground | swarm, walk | Proven from any place that `place` gives: `stride` refuses `room < 230`, and open water counts 25 m less |
| Always a finite number, wherever you are put | walk: nothing, infinity, 1e300 | Tested. Was false: 1e300 hung the page for good (`hang-0`), as the walls were asked before the map. A frame whose length is not a number is not caught |
| Always a way out: 10 m within 20 s | swarm at the end of every bot, walk after every landing | Tested. The rule is weak: in a closed yard of 10 by 6 m near 8,096 m somebody got 10 m away and was still shut in (`stuck-77132451`). `open` therefore looks for a way 24 m off |
| Never put down where the lap cannot be reached | | Not known. A closed yard wider than 24 m would pass; nobody has looked for one |
| Standing still stays still | swarm, walk | Proven from rest: without speed no stride is taken |
| The same seed gives the same run | walk | Tested; there is no chance and no clock in the file |
| A stride can be taken back | walk, to 4 mm | Tested. No drop is an exception: what is too high to climb cannot be jumped down either |
| A frame carries you no farther than speed times time | swarm, walk | Proven: `stride` cuts itself to what was asked |
| Never faster than asked | swarm, walk: 8% and 5 cm/s allowed | Tested. For a moment it is false by a hair, as the pace swings in |
| A hanging phone carries nobody off | walk | Proven: at most .25 s of a frame counts |
| As fast at 20 frames a second as at 144 | walk, 6% allowed | Tested. Was false: 11.3 m against 3.9 m in 4 s |
| The time of morning changes nothing | | Proven: nothing in the file asks for it, so no bot does it |

## The lap that is kept (src/lap.js, src/main.js)
| | how it is checked | |
|---|---|---|
| What is kept comes back the same | lap: 500 laps | Tested |
| No broken, old, half-written or hostile save comes in as it is | lap: the list in `saves.mjs` and 4,000 of rubbish | Tested |
| Nothing kept twice in a list | lap | Tested for `saved`. For the real buttons see the last line |
| An old tab that is closed does not undo a newer one | lap | Tested |
| Two tabs that both run keep both laps | | False: one place for both, the last to write wins |
| Every runner has a lap of their own | | False: one key for everybody. Run as Ann to 4 km, start as Bob, and Ann's lap is gone |
| Always a way to the end card; nothing counted twice by the real buttons | monkey | Not known: `tools/monkey.mjs` is written but has never run to the end, for the page did not come up in time on a machine this busy |

## What nobody checks
Hand-placed trees at the timber bridge, street lights, bus stops, post boxes and ponies have no shape to bump into, as far as the code shows, so the judge does not know them either. Reeds higher than your eyes are not kept out of. How anything looks.
