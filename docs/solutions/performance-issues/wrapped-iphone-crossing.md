---
module: "FCTC Wrapped 2026"
date: 2026-12-20
problem_type: performance_issue
component: frontend
severity: medium
symptoms:
  - "The phone layout submitted 4.36 million triangles per frame at the bridge."
  - "The lake reflection redrew small plants and loose bark even at rest."
root_cause: redundant_render_pass
resolution_type: code_fix
tags: ["three-js", "webgl", "mobile-safari", "wrapped"]
---

# Measure all passes on the Herdsman bridge

## Problem

The final pass of the renderer draws a full-screen triangle pair. Its default counter misses the scene and the reflected camera. A quick desktop test at a phone viewport also hid a longer frame on the real trip.

## What worked

Disable automatic per-pass counter resets while measuring. Reset once per frame before the water and main scene passes. Count several frames because reflections update less frequently than the eye view.

```js
renderer.info.autoReset = false
renderer.info.reset()
paint(world)
samples.push(renderer.info.render.triangles)
```

Keep fine detail on a separate layer visible to the main camera. Keep nearby trunks and the sun in the reflection. Reuse the reflection and its matching projection together. Allow a new reflection when the view or weather changes. Split the ground into indexed tiles that share the original normals and vertex data.

At the same stationary view, 48 frames in the touch profile averaged 1.81 million triangles after the change. They averaged 4.36 million before it. These counts describe Chrome on the Mac.

## Check the full passage

Measure animation frame intervals in Safari on the physical device. Check a steady run and a complete trip between markers. On the iPhone 17 Pro both short moving samples reached 60 fps. The 14.24-second trip averaged 49.4 fps. The longest interval was 127 ms. Capture the location of long frames on the next pass. Do not extrapolate the short result to a full lap.

The [local review](../../../review/wrapped-2026/phase-2/review.html) and [timing data](../../../review/wrapped-2026/phase-2/checks.txt) stay on Colin’s Mac. The [implementation plan](../../plans/2026-12-20-wrapped-2026-phone.md) explains the phone test.


## Fade trees before hiding them

The next phone test exposed abrupt changes at the end of the view. A single woodland batch included 2,036 instances. Assets already lived in the standalone page. Fetching map tiles would add traffic without changing that visibility threshold.

Fade by eye distance in the shader. Cull batches only past the end of the fade. For the trees, pack only the instances needed by the eye, mirror or sun. Check original transforms against the submitted buffer. Include trees behind the runner that cast shadows.

The first version used 319 draw calls per frame. The [revised pass](../../../review/wrapped-2026/shore/source/visibility.js) uses 216. The original Phase 2 build used 243. Mean submitted triangles fell from 1,918,589 to 1,765,577. [The test](../../../review/wrapped-2026/shore/qa/passes.mjs) repeats 428 frames in mobile Chrome emulation. Profile a physical phone before inferring a frame rate.

## Stop drawing when the scene is still

The visible paused view at 1,922 m drew 192 times in 3.2 seconds. [Schedule a frame](../../../review/wrapped-2026/wetland/source/main.js#L201) on input, resize or tab return. Continue only during travel, arrival or camera easing. Keep the optional audio timer separate. Stop travel and sound when hidden.

The same [test](../../../review/wrapped-2026/wetland/checks.txt#L7) now measured zero draws. Check drag, weather, resize, audio, marker and resume as well. The test cannot attribute fan noise to the page.

## Separate path errors from planting errors

Compare the raw GPX and model line against satellite imagery with the same north, centre and scale. A GPX comparison measures smoothing. Dense crowns hide the true path. At the inlet, a [bridge approach](../../../review/wrapped-2026/wetland/source/land.js#L91) extended across the wetland. Constrain the approach before planting. Use independent canopy heights and Sentinel bands for broad cover. Verify nearby trees from eye level.

## Load textures before the camera sleeps

The first frame of the full lap could show black ground until a tap. The renderer requested some textures during shader compilation. The scene had already passed its load check. A stationary camera never drew the finished textures.

Request the [ground maps](../../../review/wrapped-2026/lap/source/soil.js#L19) and [bark maps](../../../review/wrapped-2026/lap/source/rind.js#L6) when creating materials. Bind those uniforms during compilation. Let the [load check](../../../review/wrapped-2026/lap/source/main.js#L92) finish before drawing. Inspect a cold entry before touching the controls. Check that the camera [sleeps again](../../../review/wrapped-2026/lap/checks.txt#L34) after a drag, weather change or marker stop.
