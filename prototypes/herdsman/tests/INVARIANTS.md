# What must always be so

**Proven**: follows from the few lines of code named, by the argument given. **Tested**: no counterexample found, no more than that. **False**: here is the counterexample.
The judge (`tools/bots.mjs`) finds walls, water and height in its own way and shares no code with `src/free.js`, but it reads the same shapes and the same ground. That node walks like the page is meant to be shown by `node tools/swarm.mjs page`; it has not been seen to finish yet.
"Swarm" is `node tools/swarm.mjs`, "walk", "lap", "swim" and "way" are `tests/walk.test.mjs`, `tests/lap.test.mjs`, `tests/swim.test.mjs` and `tests/way.test.mjs`, "city" is `tests/city.test.mjs`.
"Rats" is `node tools/rats.mjs`: a thousand laps in the real page by 27 kinds of player and every name on the list, on a phone, on a phone that asks for less motion and at a desk. The failures it found are in `tests/laps`, and `tests/rats.test.mjs` does them again with every `npm test`, press by press, if there is a build and Playwright.

## On foot (src/free.js)
| | how it is checked | |
|---|---|---|
| Never in water deeper than half a metre, also where the bank falls away within a step of the edge | swarm, walk, every step | Tested. Was false at one place (`deep-94317418`): only how far it is from the shore was asked |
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
| Nobody runs straight up the front of the mound, or down it | walk; `tools/moon.mjs --mound` | Proven: on ground steeper than about 1 in 1 `tick` allows 2.2 m/s up and 4.5 m/s down, whatever the pace. Was false: at full speed it was 12 m/s, straight up |
| The time of morning changes nothing | | Proven: nothing in the file asks for it, so no bot does it |

## The way round (data/world, data/lap.json)
Each of these was false, and somebody who knows the place saw it.
| | how it is checked | |
|---|---|---|
| The trail can be seen all the way round: grass never lies over it, but for the six places where the run cuts across a verge | way, every metre | Tested. Was false: the lawn of the park by Lakeside Road, measured from above, had been laid over 900 m of it, and the playground's sand over its edge |
| Along John Sanders Drive the red path has no gap and lies right against the road | way, every metre and every 50 cm across | Tested. Was false: it broke off at the start of the road, and there was grass between |
| No water on the trail, none right of the inner trails | way | Tested, but for the creek at the timber bridge itself |
| Nothing joins the red path behind the storage yard, and there is one path beside the pony club | way | Tested. Was false: a road ran from a building across the path, and a path that does not exist left it |
| The mound is steep toward the trail, broad and flat on top and gentle behind | way | Tested |
| No sign in the road or in the water, no tree on the trail | way | Tested. Was false for the sign at 6,871 m |
| Nothing grows out of a road or a side path near the trail, and no post stands where you run | way | Tested. Was false for 80 trunks, one of them in the middle of a side street at 3,910 m |

## In the lake (src/swim.js)
| | how it is checked | |
|---|---|---|
| Only open water lets you in, never a drain or a pool | swim, from both sides of the trail every 60 m | Proven: `reach` asks for depth 9 and 13 m on |
| Never where you could stand, never in the bottom, never in a wall | swim: 40 s of any swimming from every such place, every step | Proven for depth and walls: `step` takes no other place. Tested for the bottom |
| Your eyes are under water or out of it, not halfway | swim | Tested |
| Whoever makes for the shore gets out within two minutes | swim, from every such place; `tools/play.mjs` | Tested |
| Every animal stays in the water and off the bottom | swim: 100 s at every third place | Tested. Was false: the shark ended up under the bank, and the crocodile was pushed there |
| The shark comes past, now and then, and never through you | swim: .3 to 3 times a minute, and .75 m clear of the middle of its body | Tested. Was false: it swam through you when you crossed its way |
| The hole with the lost city lies wholly in open water, and never under somebody who is just going in | city, from every place with room for it (more than half of all) | Tested |
| Down there nobody gets into the stone, the ground or a wall, however they swim | city: 150 s of any swimming at every fourth place, every step | Proven for walls: `step` takes no place that `bumps`. Tested for the rest |
| From anywhere in the city you come up by looking up, and get back to where you went in | city, 400 places; `tools/play.mjs free` | Tested |
| Animals go over the stone, not through it | city | Tested, to 4 in 1,000 |
| Under water it is never white, however high the sun | by eye at 5:35, 5:50 and 6:25 | Was false after sunrise: the beams were thirty times as bright as before it |

## Small things to find (src/eggs.js, topple.js, field.js, weeks.js, pools.js)
| | how it is checked | |
|---|---|---|
| Every egg lies on something, can be reached on foot (two of them swimming) and is taken once | `tools/eggs.mjs`, `tests/eggs.test.mjs`, `tools/play.mjs free --half=b` | Tested |
| No egg shows, and none can be taken, on the lap itself | eggs.test, play | Proven: they are only there while `run.free` |
| Whoever does nothing on their hands falls, and whoever holds the picture level stays up | `tests/topple.test.mjs`, 200 goes | Tested |
| You always get back up from your own headstand, and the run goes on where it was | rats, `tools/play.mjs --half=c` | Tested |
| The list has an animal once, and everything you can spot is on it | `tests/field.test.mjs`, `tools/play.mjs --half=b` | Tested |
| Whichever way a page was put away, the next one is a page of its own | rats (seed 392790), `tools/play.mjs --half=b` | Proven: `showBook` alone says what comes back after it. Was false: the camera put the list away, and the next sign never closed |
| The dots on the map of the year are the Wednesdays of the sheet | `tests/weeks.test.mjs`, `tests/signs.test.mjs` | Tested, against the second count |
| Whoever starts late catches the bunch, and nobody else is late | `tests/starts.test.mjs`, `tools/play.mjs --name=` | Tested |

## The lap that is kept (src/lap.js, src/main.js)
| | how it is checked | |
|---|---|---|
| What is kept comes back the same | lap: 500 laps | Tested |
| No broken, old, half-written or hostile save comes in as it is, and with each of them the lap can be run to its end | lap: the list in `saves.mjs` and 4,000 of rubbish; rats: that list in the page | Tested |
| Nothing kept twice in a list | lap | Tested for `saved`. For the real buttons see the next part |
| An old tab that is closed does not undo a newer one | lap | Tested |
| Every runner has a lap of their own | lap: 3,000 turns of six people and a guest; rats: somebody else runs in between | Proven: `lap-progress:` and the name is the place, and `keep` writes nowhere else. Was false: Ann at 4 km, Bob starts, Ann's lap is gone |
| A guest wipes nobody's lap | lap | Proven: `keep` returns before it writes. Was false: guests had the same place as everybody |
| A lap from before that opens, and only its own runner moves it | lap | Tested |
| Of two tabs the lap further on wins | lap: 400 times 30 turns in any order | Proven for one runner: `keep` writes over what another tab wrote only from further on, and reading and writing are one step, as a page is not interrupted. Was false: the last to write won |
| Unless somebody started again, or came to the end | lap | Proven: that adds one to `turn`, and a tab with a lower one never writes. So the old tab can be run on, but is no longer kept |
| Both tabs keep both laps | | False, and meant so: one lap for each name |
| Whoever takes a lap up again has it all | rats: with a word to the page beforehand, all of it; without (out of memory), everything found and all but the last 2 s of the way | Tested. Was false: a line at 272 m was never said, because the lines find new places when a lap is taken up (`never-said`) |

## The lap while it is run (src/main.js)
| | how it is checked | |
|---|---|---|
| The picture goes by twice as fast as the finger, a flick runs out softly and turns you 46 degrees further at most, and a finger that comes down stops it | `tests/look.test.mjs` | Tested at 30, 60 and 120 pictures a second. Was four and a half times as fast, and stopped dead |
| Turning by itself, to a bird, a sign or back to the way ahead, starts and ends without a jolt | `tests/look.test.mjs` | Proven: what `drift` gives is smooth in where you look and in how fast you turn, wherever it is called to on the way |
| Every bird sings as loud as the next, and only `loud` says how far it carries | `tools/birdsong.py`, which prints it, and `tools/loud.mjs` | Tested: all 63 songs at -20.0 dB. Was false for the songs made up before: a thin whistle was up to five times as loud as a caw |
| Birds sing here and there: about a third of the time, never 20 s without a break, one bird at a time and then a pause | `tools/chorus.mjs` | Tested over 6 laps. Was 66% of the time, with up to five at once |
| While the page loads, the bar never goes back, never jumps, never stands still for long and never looks full before the lake is ready | `tests/progress.test.mjs` | Tested on 12 pairs of a connection and a phone, with nothing, the page or all of it in the browser already, on a first and a second visit, and with one step that takes far too long. The drawn bar: `node tools/load.mjs start` |
| Every square of ground is fetched once, and the ones the start needs are all asked for at once | `node tools/load.mjs start` | Tested: it fails when `data/opening.json` is out of date |
| Every recording names who made it and where, or was given away (CC0) | `tests/birds.test.mjs` | Tested |
| Nothing is counted twice: animals, signs, places, lines | rats, every fifth second and at the end | Proven: only `mark` adds to these lists, and it looks first |
| Each line is said at most once in a lap | rats | Proven by the same `mark`: lines of the way, small talk, side paths, birds, the speech and what comes after the hug. Was false for birds (every coot had the same line) and for the speech (leave the last scene and come back). What is said about a sign in its own page is not a line |
| Nobody is cut short by the game | rats, every step: what was up, and what was waiting, before and after | Tested. Was false: a bird, the top of the mound and the last scene each cut whatever was being said. Going somewhere yourself, by a skip, the map or back from a side path, still cuts it |
| Every line that has a place is said, if you run all the way | rats | Tested |
| Every sign is passed and can be read, if you run all the way | rats, for every name | Tested |
| Clock and distance agree | rats | Proven: both are worked out from the same metres and the paces you ran them at (`mine` in src/lap.js). Another pace changes only what is still to come |
| Neither goes back while you run | rats, every step | Proven: a step is never less than nothing (`v` >= 0, and a bend takes at most 15% of it), and a side path gives you back no earlier than you left (`Math.max`). Was false by up to 9 m: turn off just after the junction, come back just before it. Only the map and the way back after a skip take you back |
| The end comes once | rats | Proven: `ended` is only cleared by `meet`, and nothing is kept after it. Its card comes back when you ask for it |
| After the end you stand still | rats: runs on the spot for 3 s | Was false: go back by the map and run to the door again, and you ran on the spot for good |
| Always a way on, by the buttons alone | rats: from wherever each player left it, to the end card | Tested |
| Skip always takes you on | rats, `skips`: pressed the moment it can be, all the way round | Tested. Was false: Skip puts you down up to 60 m before a place, and the next press took you to the same one, 1 m on |
| Two presses are no more than one | rats: mashes | Tested. Was false: the way back after a skip, pressed twice, broke the page (`slip-twice`) |
| The sun is up where the narrator says so, at every pace | lap | Proven: `sunny` gives that metre its own hour. After it the sun is up to three minutes ahead of your watch |
| Nobody who runs beside you is in front of a sign | looked at, for signs on either side | Whoever that is crosses to the other side of the path in time (`hides` in src/runners.js). Was false for the 22 signs on the right |
| You feel that it eases off for a sign | `tools/pace.mjs`: a fifth slower at least than somewhere in the 75 m before | Tested. Was false for the first sign, where the lap goes slowly anyway |
| Every sign can be tapped for 5.5 s or more, if you just run past | rats; `tools/pace.mjs` for the plan | Tested. Was false: most signs went by at 17 m/s and were up for 2 s |
| An animal that is pointed out on the lap stays for 4 s or more, unless something hides it | `tests/spotter.test.mjs`, 300 laps past made-up birds | Tested: only those are pointed out that the ground can slow down for (`time`), and then it does (`pace`) |
| Starting again by mistake costs nothing | rats and `tools/play.mjs`: the lap before comes back as it was | Tested. Was false: the button sat beside the one that closed the map, and blind tapping hit it 13 minutes into a lap |
| On the moon you fall at 1.62 m/s², whatever the frame rate | `tests/hop.test.mjs` | Proven in the air: nothing else acts on you there, except under a branch you would hit |
| On the moon your head stays under the branches | `tests/hop.test.mjs` and `tools/moon.mjs`, all the way round | Tested, at every metre of the trail. Was false: running faster than expected you came to the branch higher than planned |
| The view never jumps, on the moon, off it, or when you switch in mid-air | `tools/moon.mjs`, `--switch` | Tested: its speed changes by 1.05 m/s from one frame to the next at most, against .85 when running as usual. Was false by 4.4 m/s when you switched while high up |
| Nor where the ground has an edge or a steep bank | `tests/hop.test.mjs`; `tools/moon.mjs --mound` | Tested: what you feel follows the ground at 24 m/s² at most. Was false by 5.7 m/s at the foot of the mound |
| Every switch in the settings does something, and closing them runs on if you were running | rats, `turns every switch`; `tools/play.mjs` | Tested |
| Leave the lap and the watch goes on from the metres you have run; come back and nothing is left standing on the screen | `tools/play.mjs` | Tested. Was false: it began again at nothing, and the word on how to walk about stayed |
| Changing runners is safe at any moment, also with a sign open | rats; `tools/play.mjs` | Tested. Was false: on a wide screen a sign and the settings fit side by side, and changing runners there broke the page |
| What has been tapped slows nobody down | | Proven: `loosen` leaves it out of the plan |
| Something every 40 s on the lap | rats: the longest stretch of a lap without a line, a sign, a circle or a side path | Tested at each pace: see the last run of rats |
| Something every 40 s, more often than not, wherever you explore | `tools/alone.mjs`: two minutes from each of eight places, on the path and straight off it | Tested. Was false: two minutes with nothing was usual off the path. At worst it is still about a minute, deep in the reeds |
| Blind tapping finds no animal that nobody pointed out | rats | Proven for what is out of sight (`view.open`). In plain sight it counts, if the finger is on it |
| Only an animal that shows is pointed out, and the circle goes within a second when it is hidden for good | `tests/spotter.test.mjs`, 500 mornings; whether it shows is asked of the picture itself (`src/shows.js`) | Tested. Was false: of ten circles looked at, three were round a post, a hedge and reeds |
| Everybody has one sign and one place for it, whether Run is tapped before the lake is ready or after | lap, `everybody else has their sign where it always is` | Proven: one function deals the places (`deal`). Was false: tapped early, the lap was dealt without the friend who runs beside you, so a sign stood 2.5 km from where it was on the next try. Whoever has the place that you or your friend get for a lap goes to where you usually stand |
| Neither Skip nor the button at the door puts anybody down past their own sign, or past what is said there | lap, `on the way home nobody is put down past their own sign` | Tested for everybody on the list. Was false: Skip to home went past the sign at the end of the tunnel |
| Two go upside down on the grass where the way back turns off, beside the posts, never through a tree on the way, and nobody is in two places | walk, `the grass where two of them go upside down is clear`; it is the same figure that runs with you | Tested for the trees, proven for the rest |
| The wood posts by the car park stand in an unbroken row, and the bunch runs between them | walk, `the wood posts by the car park stand in one row`; `src/branches.js` finds everybody a way past what stands by the trail | Tested |
| Where the way out and the way home lie side by side, a post counts for both | walk, `a post between the way out and the way home is seen from both` | Tested. Was false: a post was kept for the nearer one only, and on the other a shoulder went through it |

## The pages that slide in (src/style.css, src/main.js)
| | how it is checked | |
|---|---|---|
| Closed on the way in, or opened on the way out, a page turns round where it is, and five quick presses end right | `tools/panels.mjs` | Proven for the way: a transition, never a keyframe, starts from what is on the screen. Tested for the end |
| A tap on the lake beside a sign, the map or the settings puts it away and does nothing else | `tools/panels.mjs` | Tested. The tap that opened it does not count: nothing closes in the first .35 s |
| A sign on a phone follows the finger down, and goes when it is pushed far or flicked. It still scrolls | `tools/panels.mjs` | Tested with made-up fingers, not yet on a real phone |
| Nothing moves while the page comes up | `tools/panels.mjs`: .03 at most | Tested. Was false: when the letters arrived everything moved by up to 26 px. `build.mjs` gives the browser's own letters the measure of ours until then |
| On a phone the warehouse is seen first, and the names come up under the finger, by a tap, a wheel or the Tab key, and go down again; the list scrolls without taking them away; all of it before the lake is ready | `tools/sheet.mjs` | Tested with made-up fingers at 402 x 673, held sideways and on a desk, where the names are simply there |
| With an iPhone's bars showing, at least 16 of the 31 names can be read at once, with a saved lap and all its buttons, 12 with the phone held sideways, and none is cut off | `tools/glass.mjs` | Tested at 402 x 673 and 750 x 340. Was false: one faded row |
| The picture goes on behind the browser's bar, and nothing in the page moves for it, reflections and all | `tools/glass.mjs` | Tested: the page's part of the picture is the same with and without. That Safari shows it through the bar is as in Colin's Tinybend map, and only a real iPhone can say so |
| Behind the clock is the colour along the top of the picture, and the dark of the title, the map, the settings and the camera | `tools/glass.mjs` | Tested, within 24 of 255 for a sky with clouds in it |
| Nothing is `position:fixed`, and the page is never wider than the phone | `tools/glass.mjs` | Tested. The first paints the bar solid, the second makes a phone zoom out |
| The list of names fades out where there is more of it | `tools/panels.mjs` | Tested. Was false: in a small window it ended after a whole row, as if that were everybody |
| No name is too long for its button | `narrow` in `tools/play.mjs` for the names on the list | Tested. Longer ones end in … |

## The numbers on the signs (tools/club.js)
| | how it is checked | |
|---|---|---|
| Runs, kilometres, days of the week, months, streaks, milestones, favourite run and who somebody ran with are what the sheet says | `tests/signs.test.mjs`: counted a second time by `tests/recount.mjs`, which shares no code with the page or the dashboard, and against the totals on the sheet itself | Proven for the sheet that lies in `public/data`: every person, every number |
| The boards and the logbook show those numbers, down to the strokes of the tallies | `node tools/signs.mjs`, in the finished page | Tested, all of them. The rows of days add up to all the runs. Was false until 28 December: Fridays were on no page, and whoever was level with the third runner was left out |
| The sheet in `public/data` is today's | | Not checked. It is a copy; the end of each page says up to which day it counts |

## What nobody checks
Hand-placed trees at the timber bridge, street lights, bus stops, post boxes and ponies have no shape to bump into, as far as the code shows, so the judge does not know them either. Reeds higher than your eyes are not kept out of. How anything looks.
