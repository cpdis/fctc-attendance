---
module: "FCTC Wrapped 2026"
date: 2026-12-20
problem_type: integration_issue
component: frontend
severity: medium
symptoms:
  - "An off-trail correction cannot be replayed from the pin alone."
  - "Changing a satellite centre before the image loads moves the route over the wrong houses."
root_cause: state_mismatch
resolution_type: code_fix
tags: ["camera", "maps", "annotations", "wrapped"]
---

# Save the observer separately from the pin

At Moondine Park, a walker can face a building from the trail and mark its front wall across the street. Snapping that pin to the nearest route point loses the wall location. Reconstructing the view from the route tangent loses the direction of the glance.

Store [both positions](../../../prototypes/wrapped-2026/field/review-app/notes.js#L46). Save GPX distance, actual eye coordinates, yaw, pitch and heading. Keep the selected ground point fixed if the camera moves. Use the rendered camera for the map fan because the bridge has its own framing. Restore yaw and pitch with the route distance.

Load the next satellite view only while travelling. [Switch the image and its projection together](../../../prototypes/wrapped-2026/field/review-app/map.js#L162). A free pan belongs on the street map because a cross-origin satellite embed does not expose its changed centre.

The [browser test](../../../prototypes/wrapped-2026/field/qa/field-test.mjs) turns the camera, moves a pin, saves it and reopens the view from another session. Keep its database separate from the private journal.

## Check a view from the same angle

Use the [fixed camera comparisons](../../../prototypes/wrapped-2026/field/qa/facades.mjs) when changing the built edge. A forward shot misses several façades. At 4,908 m, the flats sit 76 degrees to the right. A review link sets this angle once. Play restores the usual direction.

A background check alone missed a map fault. The route inherited the progress bar height. The wider button still accepted taps but the outline stayed small. Give the map variant a separate class. [Measure the actual SVG](../../../prototypes/wrapped-2026/field/qa/minis.mjs) in both sizes and test a jump.

## Separate the horizon, terrain and modelled shore

The western skyline grew spikes when nearby trees contributed to the far silhouette. Sample the distant elevation angle beyond 238 m. Keep a stable canopy behind nearer trees. Compare the same moving camera twice to catch abrupt changes.

Black flecks survived the sky change. Different terrain grids shared endpoints but interpolated different heights between them. [Stitch the denser edge](../../../prototypes/wrapped-2026/field/source/terrain.js) to its coarser neighbour. The two camera modes each checked 57,040 shared samples. The largest difference was below 0.000001 m.

Use the saved camera for comparison and the pin for placement. A runner can mark a bridge behind the camera. Keep original offsets beside the adjusted ones. [Sample the rendered triangles](../../../prototypes/wrapped-2026/field/qa/waterline.mjs) for water. The bank mask protects the path and misses water under decks. All three main crossings now report zero gap at the channel.

## Check the geometry behind the trees

A playground appeared in the land data but only one site had a 3D model. [Collect every nearby footprint](../../../prototypes/wrapped-2026/field/qa/park_sites.py) and check for missing sites against the live view and WA park descriptions. The [overhead test](../../../prototypes/wrapped-2026/field/qa/plan.mjs) exposed a triangle covering part of a distant play area and a detached deck. Refine the ground below each pad and connect decks at the dry edge.

Use measured water intersections for planting. Reserve openings at lookouts. Use the habitat grid to choose the cover, then use individual stalks near the walker. A flat fan of reeds made a sharp base line. Check both travel directions at eye height. Compare the same camera across revisions.

## Add the warehouse without moving the runner markers

The GPX endpoints differ. Colin’s traced approach joins the lake 96 m into the recording. Keep the GPX as the distance reference. Use [two curves](../../../prototypes/wrapped-2026/filament/source/route.js) for the approach and return. Blend each camera direction into the GPX tangent. Interpolate sampled heights on each curve to avoid a jump at a road edge.

A ground check missed two branches at eye height. Reserve the walking line before adding trees and parked cars. [Test the camera clearance](../../../prototypes/wrapped-2026/filament/qa/geometry.mjs) by sampling the two legs in both detail settings. Compare each marker against its original distance after the next paint. The story title changes before the slider.

Keep the original map and photos separate from the [private guide](../../../prototypes/wrapped-2026/filament/qa/review.py). Serve only the model and the guide with rendered views.

## Walk the final surface

The crossing has two distances, one on each journey. Locate it on both curves. A fixed distance from the finish mislabels part of Pearson Way. Use one stop rule for playback, Next and the board.

Add paving before sampling the approach. The rendered grid changes the ground height between the control points. Fit the eye to its stitched triangles once at startup. On the verge, the largest sampled difference fell from 75 cm to under 1 cm. Keep the path and warehouse floors separate. Check both journeys at half-metre intervals with an independent ray cast.

Keep one small repeatable enamel pattern for the marker signs. Release evicted canvases. Guard the texture load across asynchronous assembly and verify it with a delayed image. Count the draws during search and at rest. Check the lost graphics context during startup and playback. Compare the same camera positions when measuring changes in rendering work.

## Check the visible height separately

A short browser window can pass while the phone keyboard covers every result. Hold the page height fixed, shrink only the visible space and check whole rows. Use the document layout for pinch zoom. Test both fixed and shrinking window dimensions. Confirm the summary is hidden before keyboard dismissal, visible afterwards, and still accessible when zoomed. Check the [landscape and portrait comparisons](../../../review/wrapped-2026/filament/review.html).

## Rebuild after the review

The [portable source](../../../prototypes/wrapped-2026/README.md) now lives outside the ignored review directory. Build into a separate directory so a new test cannot replace the original controls or the saved field journal. Use the private copy only for byte comparisons against the approved Filament build.
