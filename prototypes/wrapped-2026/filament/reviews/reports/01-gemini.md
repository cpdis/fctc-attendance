CHANGES

1. **Premature texture-load completion can leave surfaces black on the first painted frame**
   - **Location**: [field/source/main.js](../../../field/source/main.js#L83-L113), [field/source/main.js](../../../field/source/main.js#L360-L362), and `tex()` in [field/source/land.js](../../../field/source/land.js#L24-L28).
   - **Trigger**: Load the inline `filament/index.html` bundle or reload the lake build with warm browser cache.
   - **Effect**: `T.DefaultLoadingManager.onLoad` resolves the one-shot `loaded` promise during an early `await breathe()` as soon as `buildLand()` and `skyline()` textures decode. Later calls in `grow()`, `crossing()`, and `understory()` request `bark_willow_02`, `weathered_planks`, and `shrub_02` after `loaded` has already resolved. `await Promise.all([loaded, type])` passes before those textures finish decoding, and `render(0)` stops scheduling frames while paused, leaving those surfaces black until user input calls `wake()`.
   - **Remedy**: Track every `tex()` call with its own load promise in `land.js`, await all queued textures after `markers()` and `club?.create()` finish requesting them, and wire `T.DefaultLoadingManager.onLoad = wake` after startup so any late decode repaints.
   - **Verification**: Load `#lane` and `#bridge` with cold and warm caches and throttled image decoding. Confirm `render(0)` runs only after all `tex()` promises settle and no planks, bark, or shrubs appear black before input.

2. **Synchronous marker canvas generation hitches frames and stresses iPhone Safari canvas memory**
   - **Location**: `artwork()` in [field/source/sign-art.js](../../../field/source/sign-art.js#L46-L54) and `faces()` in [field/source/crossing.js](../../../field/source/crossing.js#L142-L154).
   - **Trigger**: Approach within 170 m of any marker in Walk, Run, Fast, or scrub mode, especially repeatedly on iPhone Safari.
   - **Effect**: `faces()` runs synchronously inside `render()` and creates a new 1024x1200 `<canvas>` with 35,000 individual `ctx.fillRect()` calls using a fixed seed (`98`) for identical enamel speckles every time, then uploads with `anisotropy = 8` even on mobile. Disposing `r.paint.map` frees the WebGL texture without shrinking the detached canvas (`width = height = 0`), leaving 4.9 MB canvas backing stores waiting on WebKit GC.
   - **Remedy**: Pre-render the fixed-seed speckle texture once onto a cached tile or overlay canvas and composite it with one `drawImage()` call. Set `map.anisotropy = mobile ? 2 : 8`. Reuse a small pool of marker canvases or zero `canvas.width = canvas.height = 0` on disposal.
   - **Verification**: Run in Fast mode and scrub across multiple markers on iPhone Safari and CPU-throttled desktop. Confirm frame time stays flat at 170 m crossings and canvas memory stays bounded across repeated passes.

3. **Keyboard scrubbing on the route slider moves 1 mm per keypress**
   - **Location**: `#scrub` in [field/source/index.html](../../../field/source/index.html#L34), `keydown` in [field/source/main.js](../../../field/source/main.js#L212-L220), and `sync()` in [filament/source/visit.js](../../../filament/source/visit.js#L98-L105).
   - **Trigger**: Focus `#scrub` with Tab and press `ArrowRight` or `ArrowLeft`.
   - **Effect**: `main.js` skips its 5 m arrow shortcut when `e.target === scrub` and leaves stepping to the native range input with `step=".001"`. One keypress moves 0.001 m on an ~8,280 m route, producing no visible movement and no change in the rounded `aria-valuetext`. In the non-Filament build, `#scrub` also never sets `aria-valuetext`, so screen readers speak raw 3-decimal floats.
   - **Remedy**: Handle `ArrowLeft`, `ArrowRight`, `PageUp`, `PageDown`, `Home`, and `End` on `#scrub` in JS (for example 5 m, 100 m, `first`, and `lastStop`) while keeping `step="any"` (or endpoint snapping in `oninput`) so pointer drags still reach `lastStop` and trigger `final(s)`. Set `aria-valuetext` in `main.js` for the lake-only build too.
   - **Verification**: Tab to `#scrub` in both builds, press arrow keys, `Home`, and `End`, and confirm 5 m motion and spoken position updates. Drag `#scrub` to the far right in the Filament build and confirm `All runners` appears.

4. **WebGL context loss keeps playback running and mobile restore can leave the lake reflection black**
   - **Location**: [field/source/main.js](../../../field/source/main.js#L244-L256), [field/source/haze.js](../../../field/source/haze.js#L140-L152), and `reflect()` in [field/source/quality.js](../../../field/source/quality.js#L16-L32).
   - **Trigger**: Lose the WebGL context during playback or while paused on mobile, then restore it (or leave it permanently lost on iPhone Safari).
   - **Effect**: `main.js` has no `webglcontextlost` listener. While the context is lost, `render()` keeps advancing `s`, triggering markers, and playing audio over a blank canvas, and a loss before the first shadow render throws a `TypeError` on `sun.shadow.map.depthTexture` in `haze.js:150`. On mobile restore within 190 ms while stationary, `reflect()` skips re-rendering the recreated blank `Water` reflection target, leaving the lake black until the camera moves.
   - **Remedy**: Add a `webglcontextlost` handler in `main.js` that calls `e.preventDefault()`, invokes `background()`, blocks `render()` until restore, and surfaces a reload notice if context remains lost. Guard `sun.shadow.map?.depthTexture` in `haze.js`. Expose a reset hook from `reflect()` and call it in `webglcontextrestored`.
   - **Verification**: Trigger `WEBGL_lose_context` (`loseContext()` and `restoreContext()`) while running and while paused at `#bridge` with `?detail=balanced`. Confirm playback pauses on loss, no errors throw, and both shadows and water reflections repaint on restore.

5. **Camera stalls outside the blue doors during the final 3.74 m approach**
   - **Location**: `pose()` in [filament/source/route.js](../../../filament/source/route.js#L74-L90).
   - **Trigger**: Walk, run, or fast-forward through the blue doors on the return leg as `s` crosses `last - 3.74` to `last`.
   - **Effect**: At `s = last - 3.74`, position switches from `back.sample()` (unit speed) to `enter.lerp(target, smooth(last - 3.74, last, s))`. Because `smoothstep` has zero slope at both ends, forward speed drops abruptly to 0 m/s 0.8 m outside the doors, speeds up again through the doorway, and double-decelerates with `move()` in `pace.js`.
   - **Remedy**: Interpolate position with linear `t = clamp((s - (last - 3.74)) / 3.74, 0, 1)` (or a Hermite curve matching incoming speed at `enter`) and keep `smooth` only for the `dir` and `pitch` turn toward the board. Let `move()` handle the stop deceleration.
   - **Verification**: Run and walk continuously from `#approach` through `#doors` to `#finish` on desktop and mobile aspect ratios. Confirm smooth forward motion through the doors with no stall.

6. **Multi-touch drag snaps the camera and right-click fires false canvas taps**
   - **Location**: Pointer handlers in [field/source/main.js](../../../field/source/main.js#L221-L240).
   - **Trigger**: Rest a second finger on the canvas while dragging on iPhone Safari, or right-click the canvas on desktop.
   - **Effect**: `drag` does not track `pointerId` or mouse button. A second touch overwrites `drag`, making moves from the first finger jump the view and lifting the second finger register as a tap (`hypot < 6`) that toggles play, closes a story, or opens `#results`. Desktop right-click fires a tap while opening the context menu.
   - **Remedy**: Ignore non-primary mouse buttons (`e.pointerType === 'mouse' && e.button !== 0`) and new touches while `drag` is active. Store `id: e.pointerId` on `drag` and ignore move, up, cancel, and lost-capture events for other pointer IDs.
   - **Verification**: Drag with one finger on iPhone while tapping a second finger and confirm no view snap or tap action. Right-click the canvas on desktop and confirm playback and overlays stay unchanged.

7. **Enlarged minimap stays open over Filament and pops back up after keyboard navigation**
   - **Location**: [field/source/minimap.js](../../../field/source/minimap.js#L20-L43), [filament/source/club.css](../../../filament/source/club.css#L9), and [field/source/style.css](../../../field/source/style.css#L213).
   - **Trigger**: Enlarge `#mini` on the lake, then press `n` at the final marker to jump to `#finish` (or press `n` to open any marker story and then `Space` to resume).
   - **Effect**: `.filament #mini:not(.large)` leaves an expanded `#mini.large` covering the Filament board even though the map only draws the lake loop. Opening `#story` via keyboard hides `#mini` by CSS without clearing `.large` or `aria-expanded="true"`, so pressing `Space` pops the enlarged map back over the trail.
   - **Remedy**: Export a `collapse()` callback from `minimap()` and call it from `jump()`, `story()`, and `visit.js` whenever `off` becomes true.
   - **Verification**: Enlarge `#mini` at the last marker, press `n` to jump to `#finish`, and verify `#mini` closes with `aria-expanded="false"`. Repeat at any marker followed by `Space`.

8. **Accessible state and focus gaps on `#weather`, `#graph`, `#hud`, `#story`, and `#results`**
   - **Location**: `#weather` in [field/source/index.html](../../../field/source/index.html#L14), [field/source/style.css](../../../field/source/style.css#L150), `changeWeather()`, `close()`, and `hide()` in [field/source/main.js](../../../field/source/main.js#L120-L128), [field/source/main.js](../../../field/source/main.js#L171), [field/source/main.js](../../../field/source/main.js#L210), `panel()` in [field/source/stories.js](../../../field/source/stories.js#L49-L69), and `directory()` in [filament/source/results.js](../../../filament/source/results.js#L107-L113).
   - **Trigger**: Operate `#weather` on any phone (`<= 740px`) or with VoiceOver, inspect marker charts with a screen reader, or hide/close overlays by keyboard.
   - **Effect**: Static `aria-label="Switch simulated weather"` hides the Dawn/Cloud/Rain text from screen readers, and `style.css:150` hides `#weather span` on phones without changing the icon, leaving mobile users with no visible mode state. `#graph` sets `aria-label` on a plain `<div>` with no role, so VoiceOver ignores the label on the Wednesdays grid. Hiding `#hud`, `#restore`, or `#story` drops focus to `document.body`, and closing `#results` does not explicitly restore focus to `#warehouse`.
   - **Remedy**: Update `#weather` `aria-label` (and swap icon or show compact state) on each weather change. Add `role="group"` on `#graph` for the monthly chart and `role="img"` for the Wednesdays grid. Move focus between `#clean` and `#restore` in `hide()`, move focus to `#close` when opening `#story` and back to `#next` on `close()`, and restore focus to the opener on `#results` `close` when not jumping to a marker.
   - **Verification**: Step through all controls with keyboard and VoiceOver at 390px and desktop widths. Confirm `#weather` displays and announces Dawn, Cloud, and Rain, both `#graph` tabs announce properly, and focus never drops to `document.body`.

9. **Avoidable GPU and startup work in the Filament warehouse and pavement setup**
   - **Location**: `roof()` in [filament/source/shed.js](../../../filament/source/shed.js#L10-L22), `displays()` in [filament/source/results.js](../../../filament/source/results.js#L76-L82), and `addPavement()` in [field/source/footprint.js](../../../field/source/footprint.js#L70-L74).
   - **Trigger**: Load the Filament build and move within 216 m of the warehouse on iPhone Safari.
   - **Effect**: `shed.js` creates two `78x126` double-sided ceiling meshes (39,312 triangles) with `castShadow = true` for a 6x11 sine wave, drawing ~40k triangles into both the main pass and every shadow update near Filament. `results.js` eagerly builds and uploads all 6 canvases (~10 MB GPU textures) and meshes for the two retired displays even when only `board` is shown. `addPavement()` allocates a 7.56 MB `Uint8Array` and loops over 7.56 million pixels at startup just to rasterize two small aprons.
   - **Remedy**: Lower roof foil subdivisions to `24x44` (`18x33` on mobile) and disable `castShadow` on the interior foil. Build only `board()` once the prototype options are retired (or create alternatives lazily). Bound `addPavement()` rasterization to the rings' bounding box instead of scanning the full `2520x3000` grid.
   - **Verification**: Compare `renderer.info.render.triangles`, texture count, and startup time before and after. Confirm identical roof sag, crisp shadows, and unchanged Filament apron edges.

10. **Rapid sound toggling leaks an interval and rain audio continues inside the warehouse**
    - **Location**: `soundtrack()` in [field/source/sound.js](../../../field/source/sound.js#L134-L144) and `render()` in [field/source/main.js](../../../field/source/main.js#L338).
    - **Trigger**: Tap `#sound` on, off, and on while `ctx.resume()` is pending, or walk inside Filament with Weather set to Rain and sound enabled.
    - **Effect**: Concurrent `onclick` calls overwrite `ambient` and leak an unreferenced `setInterval` that keeps firing after mute. Inside the warehouse, `visit.js` turns off `rain.visible` under the roof while `main.js` still passes `weather = 2` to `audio.tick`, playing outdoor rain noise indoors.
    - **Remedy**: Call `clearInterval(ambient)` right before `ambient = setInterval(...)` in `sound.js`. Pass `weather: weather === 2 && !rain.visible ? 1 : weather` to `audio.tick` in `main.js`.
    - **Verification**: Toggle `#sound` three times rapidly and confirm no timer remains active after muting. Enter the blue doors with Rain and sound on and confirm rain audio fades out as rain drops disappear.

11. **`#results` degrades into nested scrolling when the iPhone portrait keyboard opens**
    - **Location**: `@media(max-height:560px)` in [filament/source/club.css](../../../filament/source/club.css#L54-L59).
    - **Trigger**: Open `All runners` on iPhone portrait (`width < 530px`) and focus `Find a runner` (`#search`) so the virtual keyboard reduces `dvh` below 560 px.
    - **Effect**: The `max-height: 560px` rule switches `#results section` to `display: block; max-height: none` and `#scroll` to `max-height: 67dvh` without activating the `min-width: 530px` two-column grid. Section height exceeds the dialog's `94dvh`, causing double scrollbars where `#search` and `#dismiss` scroll out of view separately from the runner table.
    - **Remedy**: Keep `#results section` as a flex column capped to `max-height: 92dvh` below `530px` width and scope the short-height block override to where it is actually needed (or let flex size `#scroll` directly).
    - **Verification**: Open `#results` at 390x460 and confirm `#dismiss`, `#search`, and `#scroll` fit inside the dialog with one scroll container for the runner list.

Checked and verified clean:
- Totals and build assertions in [filament/build.py](../../../filament/build.py#L18-L49) and display formatting in [filament/source/results.js](../../../filament/source/results.js#L5-L24) match the Dec 14 snapshot (155 club runs, 1,283 visits including 46 guests, 13,221.07 km, 31 active runners, 29 markers).
- Non-`WITH_FILAMENT` build isolation in [field/source/main.js](../../../field/source/main.js#L91-L113), outward/return route geometry in [filament/source/route.js](../../../filament/source/route.js#L32-L54), 96 m anticlockwise GPX join, all 29 marker stops, and overhead board framing across desktop, iPhone portrait, and iPhone landscape aspect ratios check out.
