import * as THREE from 'three'
import * as W from './world.js'
import {CUT_OUT, Shadow, U, bindMaps, mood, noiseTexture, opened, sunAt} from './light.js'
import {groundRings, water} from './ground.js'
import {pictures} from './pictures.js'
import {sky} from './scenery.js'
import {Shows} from './shows.js'
import {Steady} from './steady.js'
import {PARTS} from './parts.js'
import textures from './textures.js'

const MIRROR = 1
async function loadTextures() {
  const out = {}
  await Promise.all(Object.entries(textures).map(async ([k, url]) => {
    const b = Uint8Array.from(atob(url), c => c.charCodeAt(0)), im = await createImageBitmap(new Blob([b], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})
    const t = out[k] = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = k === 'signs' ? 8 : /_n$|grass/.test(k) ? 2 : 4; t.needsUpdate = true
  }))
  return out
}
/**
 * The lake, whole. `lap` is the text of data/lap.json and `get(i, j)` gives the text of one file of the ground. Everything that stands in the world
 * is a part (src/parts.js). Parts are built once, in order, behind the title. After that only the ground, and what grows on it, comes and goes.
 */
export async function createScene(canvas, {quality = 1, lap, get, at = 0, progress = () => {}} = {}) {
  // No see-through canvas: leaves write their coverage into alpha, and the page behind would shine through them.
  const context = canvas.getContext('webgl2', {alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance'}); if (!context) throw new Error('WebGL 2 is not available')
  const renderer = new THREE.WebGLRenderer({canvas, context, antialias: false, stencil: false})
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true; renderer.info.autoReset = false
  const ms = {}, clock = {t: performance.now()}, lap_ = name => { const n = performance.now(); ms[name] = (ms[name] ?? 0) + n - clock.t; clock.t = n } // what the start goes to, for tools/load.mjs
  // A `step` lets the page breathe. With a name it also says what is next: src/progress.js knows how long each takes.
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .06, 9600), step = async name => { if (name) progress(name); await new Promise(r => setTimeout(r, 0)) }

  W.setLap(lap); lap_('map'); U.tNoise.value = noiseTexture(); bindMaps(); mood(at); W.ground.start(renderer, lap, get); lap_('noise'); await step('photographs')
  const tex = await loadTextures(), own = pictures(quality > .6 ? 1024 : 512); lap_('photographs'); await step('painted pictures')
  for (const k of ['atlas', 'above', 'floor', 'track']) tex[k] = await own[k]; tex.strips = {lawn: await own.lawn, rough: await own.rough, long: await own.long}; lap_('painted pictures')
  const shadow = new Shadow(renderer, quality > .6 ? 4096 : 2048), rings = groundRings(tex, scene, MIRROR), lake = water(scene); sky(scene, MIRROR)
  await step('ground'); const start = W.trail.at(at); await W.ground.settle(...start); rings.follow(...start); lap_('ground')

  /** What every part gets, and where parts find each other: a part called forest is `stage.forest` for those built after it. */
  const stage = {renderer, scene, camera, tex, shadow, shade: shadow.scene, mirror: MIRROR, quality, step, W, U, targets: [], lamps: [], signs: []}, live = []
  for (const [name, build] of PARTS) { await step(name); const part = stage[name] = await build(stage) ?? {}; lap_(name); live.push(part); if (part.targets) stage.targets.push(...part.targets); if (part.come || part.go) { W.followers.push(part); for (const n of W.ground.here) part.come?.(W.tile(n)) }
    if (name === 'plants' || name === 'signs') renderer.compile(scene, camera) } // the browser can make these programs off to the side, while the rest is built
  W.ground.free(); lap_('rest')
  // Whatever is solid all through goes first: a surface that is cut out has to be painted before the chip knows what it hides.
  scene.traverse(o => { const m = o.material; if (o.isMesh && !o.renderOrder && !m.transparent && (m.alphaToCoverage || /\bdiscard\b/.test(m.fragmentShader))) o.renderOrder = CUT_OUT })

  const mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.layers.set(MIRROR)
  const target = new THREE.WebGLRenderTarget(quality > .6 ? 512 : 384, quality > .6 ? 384 : 288, {type: THREE.HalfFloatType, generateMipmaps: false})
  let eased = {sharp: 1, sparse: 1, mirror: 1}, under = false, yaw = 0, pitch = 0, seen = new THREE.Vector4(1e6, 0, 0, 0), wetAhead = 0
  const held = {age: 0, yaw: 9, pitch: 9, fov: 0, p: new THREE.Vector3(1e6, 0, 0)}, aim = (y, p, roll = 0) => { yaw = y; pitch = p; camera.rotation.set(p, -y, roll, 'YXZ'); camera.updateMatrixWorld() }
  function exposure(dt) { // the eye, or a phone, opens up under the trees
    if (under) { U.exposure.value = W.lerp(U.exposure.value, stage.dive.eye * opened, 1 - Math.exp(-dt * 5)); return }
    const {x, z} = camera.position, c = [[0, .2], [8, .3], [17, .3], [28, .2]].reduce((s, [d, w]) => s + w * W.canopy(x + Math.sin(yaw) * d, z - Math.cos(yaw) * d), 0), open = W.smooth(7, 2, c), e = W.lerp(W.lerp(1.7, 1.45, W.smooth(-1, 1, sunAt.alt)), .86, open) * opened
    U.exposure.value = W.lerp(U.exposure.value, e, 1 - Math.exp(-dt * 1.8))
  }
  const frustum = new THREE.Frustum()
  /** What to send. The lists run a little wider than the view, so refreshing them never shows. */
  function lists() { // the trees in one picture and everything else in the next, so that no picture has to wait for both
    const p = camera.position, all = render.fresh || Math.abs(yaw - seen.z) > .1, moved = all || Math.hypot(p.x - seen.x, p.z - seen.y) > .9 || Math.abs(yaw - seen.z) > .06 || Math.abs(camera.projectionMatrix.elements[0] - seen.w) > .01, wide = lists.cam ??= new THREE.PerspectiveCamera()
    if (lists.owed && !all) { lists.owed = false; for (const part of live) if (part !== stage.forest) part.lists?.(wide); return } if (!moved) return
    render.fresh = false; seen.set(p.x, p.z, yaw, camera.projectionMatrix.elements[0])
    lists.m ??= new THREE.Matrix4(); wide.copy(camera); wide.fov = Math.min(110, camera.fov * 1.12); wide.aspect = camera.aspect * 1.08; wide.updateProjectionMatrix(); wide.updateMatrixWorld()
    frustum.setFromProjectionMatrix(lists.m.multiplyMatrices(wide.projectionMatrix, wide.matrixWorldInverse)); rings.lists([frustum.planes[0], frustum.planes[1], frustum.planes[5]])
    lists.owed = !all; for (const part of live) if (all || part === stage.forest) part.lists?.(wide)
  }
  let shown = 1 // how much of the picture's height is the page itself: the rest goes on below it, behind the browser's bar
  const pixel = (fov, h) => { U.pix.value = 2 * Math.tan(fov * Math.PI / 360) / (h * shown) }
  function reflect(dt) {
    wetAhead = W.clamp(wetAhead + (nearWater() ? dt : -dt) * 1.6, 0, 1); lake.uniforms.mirrorOn.value = wetAhead; if (!wetAhead) return
    // Every second picture will do while the view has moved by less than one dot of the mirror. It never waits for longer than that.
    const p = camera.position, same = Math.abs(yaw - held.yaw) < .0025 && Math.abs(pitch - held.pitch) < .0025 && held.p.distanceToSquared(p) < .01 && held.fov === camera.fov; if (!steady.fresh && ++held.age < Math.max(eased.mirror, same ? 2 : 1)) return
    held.age = 0; held.yaw = yaw; held.pitch = pitch; held.p.copy(p); held.fov = camera.fov
    pixel(camera.fov, target.height)
    mirrorCam.fov = camera.fov; mirrorCam.aspect = camera.aspect; mirrorCam.view = camera.view; mirrorCam.near = .1; mirrorCam.far = 9600; mirrorCam.updateProjectionMatrix()
    mirrorCam.position.copy(camera.position); mirrorCam.position.y *= -1; mirrorCam.rotation.set(-pitch, -yaw, 0, 'YXZ'); mirrorCam.scale.set(1, 1, 1); mirrorCam.updateMatrixWorld()
    // Flipping the picture vertically makes screen position the lookup for the reflection.
    mirrorCam.projectionMatrix.elements[5] *= -1
    // The front of its view lies along the water, aslant, so that nothing under water is in it and no surface has to ask (after Eric Lengyel).
    const P = mirrorCam.projectionMatrix.elements, [,,,, a, b, c] = mirrorCam.matrixWorldInverse.elements, d = mirrorCam.position.y - .02, k = 2 / (Math.abs(a) / P[0] + Math.abs(b / P[5]) + b * P[9] / P[5] - c + d * (1 + P[10]) / P[14])
    P[2] = a * k; P[6] = b * k; P[10] = c * k + 1; P[14] = d * k
    const e = U.exposure.value; U.reflecting.value = 1; lake.mesh.visible = false
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null)
    lake.mesh.visible = true; U.exposure.value = e; U.reflecting.value = 0; lake.uniforms.mirror.value = target.texture
  }
  function nearWater() { // is there water ahead, close enough for its reflection to show?
    const {x, z} = camera.position, half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + .1
    const known = stage.forest?.water?.(x, z, yaw - half, yaw + half) ?? null; if (known) return true
    for (let d = 0; d <= (known === null ? 84 : 7); d += 7) for (let a = -half; a <= half + .01; a += half / 3) if (W.wet(x + Math.sin(yaw + a) * d, z - Math.cos(yaw + a) * d) < 0) return true
    return false
  }
  const size = new THREE.Vector2(), steady = new Steady(renderer), shows = new Shows(renderer, scene), last = new THREE.Vector3(1e6, 0, 0)
  /** One picture. Everything that belongs to the world and not to the game happens here: the ground rolls on, the shadows follow, the lists are refreshed. */
  function render(dt = 0) {
    const p = camera.position, vx = dt ? (p.x - last.x) / dt : 0, vz = dt ? (p.z - last.z) / dt : 0, far = last.distanceTo(p) > 3; last.copy(p); renderer.info.reset()
    if (under !== (under = stage.dive.down(p))) steady.fresh = render.fresh = true // through the surface, and nothing of the last picture is of any use
    if (far) steady.fresh = true; stats.missing = W.ground.roll(p.x, p.z, far ? 0 : vx, far ? 0 : vz); rings.follow(p.x, p.z); for (const part of live) part.update?.(camera, dt)
    exposure(dt); scene.updateMatrixWorld(); renderer.getDrawingBufferSize(size); if (steady.on) size.copy(steady.size); pixel(camera.fov, size.y); if (under) { stage.dive.shade(renderer); steady.render(stage.dive.scene, camera); return } lists(); lake.uniforms.screen.value.copy(size); reflect(dt); pixel(camera.fov, size.y); steady.render(scene, camera); shows.update(Math.min(dt, .1))
  }
  /** Waits until the graphics chip has done all it was told, and lets the page go on meanwhile. */
  const drained = async () => { const wait = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); context.flush(); do await new Promise(r => setTimeout(r, 2)); while (context.getSyncParameter(wait, context.SYNC_STATUS) !== context.SIGNALED && !context.isContextLost() && performance.now() - t < 9000); context.deleteSync(wait) }
  /** Draws everything there is once, in view or not, so that no texture or program is first prepared halfway round. A little at a time, or the page would stand still for seconds. */
  async function warm() { // from here on the places of things are worked out once a picture, and not once for each pass
    const all = [], was = []; scene.traverse(o => { if (!o.isMesh) { if (!o.visible) { was.push([o, false]); o.visible = true } return } all.push(o); was.push([o, o.visible, o.frustumCulled, o.geometry.instanceCount, o.layers.mask]); o.visible = true; o.frustumCulled = false; if (o.geometry.instanceCount === 0) o.geometry.instanceCount = 1 })
    scene.matrixWorldAutoUpdate = false; scene.updateMatrixWorld(); wetAhead = 1; const masks = all.map(o => o.layers.mask)
    // The programs first. The browser makes them side by side, off to the side of the page.
    await step('compile'); renderer.compile(scene, camera); for (let t = performance.now(), all = renderer.info.programs; performance.now() - t < 20000;) { const done = all.filter(p => p.isReady()).length; if (done === all.length) break; progress(null, done / all.length); await new Promise(r => setTimeout(r, 15)) }
    // Then a few things at a time, as many as take about a twentieth of a second, in a small picture: that asks for the same programs and textures as a large one. What is on no layer is not drawn, and whatever hangs from it still is.
    await step('warm'); steady.ease(.06); for (const o of all) o.layers.mask = 0; const least = Math.ceil(all.length / 60)
    for (let i = 0, n = least; i < all.length;) { const t = performance.now(), from = i; i = Math.min(all.length, i + n); for (let k = from; k < i; k++) all[k].layers.mask = masks[k]; steady.fresh = true; reflect(0); steady.render(scene, camera); for (let k = from; k < i; k++) all[k].layers.mask = 0; await drained(); progress(null, i / all.length); n = Math.max(least, Math.round(W.clamp(50 / (performance.now() - t), .3, 2) * n)) }
    steady.ease(eased.sharp)
    for (const [o, v, f, n, mask] of was) { o.visible = v; if (!o.isMesh) continue; o.frustumCulled = f; o.layers.mask = mask; if (n === 0) o.geometry.instanceCount = 0 }
  }
  const stats = () => ({calls: renderer.info.render.calls, triangles: Math.round(renderer.info.render.triangles), missing: stats.missing})
  return {...stage, stage, ms, target, lake, aim, render, get yaw() { return yaw }, stats, warm, steady, shows,
    /** Gives up some of the picture, or takes it back: see src/pacer.js. */
    ease(e) { eased = e; steady.ease(e.sharp); U.sparse.value = e.sparse; render.fresh = true },
    /** `under` is what the picture goes on for below the page. The camera is still framed for the page alone, so nothing in it moves. */
    resize(w, h, dpr, under = 0) { renderer.setPixelRatio(dpr); renderer.setSize(w, h + under, false); shown = h / (h + under); camera.aspect = w / h; if (under) camera.setViewOffset(w, h, 0, 0, w, h + under); else camera.clearViewOffset(); camera.updateProjectionMatrix(); render.fresh = true; renderer.getDrawingBufferSize(size); steady.resize(size.x, size.y) },
    /** Has everything round a place ready before it is shown. Use it before you put somebody down far from where they were. */
    async bring(x, z, tell) { await W.ground.settle(x, z, tell); for (const part of live) await part.bring?.(x, z); shadow.bring(x, z); last.set(1e6, 0, 0); render.fresh = true },
    /** A picture that owes nothing to the one before. More `takes` make it finer, for a photograph. */
    settle(takes = 1) { const e = eased; if (takes > 1) this.ease({sharp: 1, sparse: 1, mirror: 1}); camera.updateProjectionMatrix(); render.fresh = steady.fresh = true; render(99); steady.fresh = true; for (let i = 1; i < takes; i++) render(); if (takes > 1) this.ease(e) }}
}
