import * as THREE from 'three'
import * as W from './world.js'
import {STRIPS, Shadow, U, bindMaps, noiseTexture} from './light.js'
import {atlas} from './atlas.js'
import {Forest} from './forest.js'
import {Scatter, floorTexture, ground, trackTexture, water} from './ground.js'
import {sky, town, treeline} from './scenery.js'
import {bridge} from './bridge.js'
import {Sign, signSpot} from './sign.js'
import {birdHide, lakeSide} from './hide.js'
import {inPerson} from './story.js'
import {Bunch} from './runners.js'
import {Creatures} from './creatures.js'
import {Steady} from './steady.js'
import textures from './textures.js'

const MIRROR = 1
/** Where signs stand: metres along the trail, and which side. */
export const SPOTS = [{s: 252, side: -1}, {s: 370, side: -1}]
async function loadTextures(gl) {
  const out = {}
  await Promise.all(Object.entries(textures).map(async ([k, url]) => {
    const b = Uint8Array.from(atob(url), c => c.charCodeAt(0)), im = await createImageBitmap(new Blob([b], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})
    const t = out[k] = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = /_n$|grass/.test(k) ? 2 : 4; t.needsUpdate = true
  }))
  return out
}
export async function createScene(canvas, {quality = 1, progress = () => {}} = {}) {
  // No see-through canvas: leaves write their coverage into alpha, and the page behind would shine through them.
  const context = canvas.getContext('webgl2', {alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance'}); if (!context) throw new Error('WebGL 2 is not available')
  const renderer = new THREE.WebGLRenderer({canvas, context, antialias: false, stencil: false})
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true; renderer.info.autoReset = false
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .06, 1400)
  const step = async (f, text) => { progress(f, text); await new Promise(r => setTimeout(r, 0)) }
  await step(.1, 'Reading the map'); await W.load(); U.tNoise.value = noiseTexture()
  const spots = SPOTS.map(signSpot), nook = lakeSide()
  const list = W.trees().filter(t => { // keep trunks out of signs, the hide and the view from it
    if (W.pathDistance(t.x, t.z) < 1.95) return false
    if (spots.some(p => Math.hypot(t.x - p.x, t.z - p.z) < 1.9)) return false
    const dx = t.x - nook.x, dz = t.z - nook.z, f = dx * Math.sin(nook.dir) - dz * Math.cos(nook.dir), r = Math.abs(dx * Math.cos(nook.dir) + dz * Math.sin(nook.dir)); if (Math.hypot(dx, dz) < 3.2 || f > 0 && r < 2.5 + f * .8) return false
    for (let i = 0; i < W.hide.length; i += 2) { const [x, z] = W.hide.at(i); if (Math.hypot(t.x - x, t.z - z) < 1.15) return false } return true
  }); W.buildCover(list); bindMaps()
  await step(.3, 'Unpacking the bark'); const tex = await loadTextures(renderer); tex.atlas = atlas(quality > .6 ? 1024 : 512); tex.floor = floorTexture(tex.litter.image); tex.track = trackTexture(tex.sand.image)
  const along = []; for (const line of [W.trail, W.hide]) for (let i = 0; i <= line.length; i += 2) along.push(line.at(i))
  const shadow = new Shadow(renderer, along, quality > .6 ? 4096 : 2048)
  await step(.4, 'Growing the paperbarks'); const forest = new Forest(renderer, list, tex, scene, shadow, MIRROR)
  await step(.55, 'Laying the trail'); sky(scene, MIRROR); treeline(scene, MIRROR); town(scene); ground(tex, scene, MIRROR)
  await step(.65, 'Planting the reeds'); const scatter = new Scatter(tex, scene, MIRROR)
  await step(.75, 'Building the bridge'); bridge(tex, scene, shadow.scene, forest); const lake = water(scene)
  const nest = birdHide(tex, scene, shadow.scene), signs = SPOTS.map(p => new Sign(p, tex, scene, shadow.scene)), creatures = new Creatures(scene, MIRROR, nook), bunch = new Bunch(tex, scene, inPerson, forest.limbs())

  // The sun stands still for the whole run, so all its shadows are drawn now, a strip at a time.
  for (let i = 0; i < STRIPS; i++) { await step(.8 + i * .02, 'Letting the sun in'); shadow.draw(i, (a, b) => forest.cast(a, b)) }

  const mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.layers.set(MIRROR)
  const target = new THREE.WebGLRenderTarget(quality > .6 ? 512 : 384, quality > .6 ? 384 : 288, {type: THREE.HalfFloatType, generateMipmaps: false})
  let yaw = 0, pitch = 0, seen = new THREE.Vector4(1e6, 0, 0, 0), wetAhead = 0
  const aim = (y, p, roll = 0) => { yaw = y; pitch = p; camera.rotation.set(p, -y, roll, 'YXZ'); camera.updateMatrixWorld() }
  function exposure(dt) { // the eye, or a phone, opens up under the trees
    const {x, z} = camera.position, c = [[0, .2], [8, .3], [17, .3], [28, .2]].reduce((s, [d, w]) => s + w * W.canopy(x + Math.sin(yaw) * d, z - Math.cos(yaw) * d), 0), open = W.smooth(7, 2, c), e = W.lerp(2.2, .86, open)
    U.exposure.value = W.lerp(U.exposure.value, e, 1 - Math.exp(-dt * 1.8))
  }
  /** Which trees and beds to send. The lists run a little wider than the view, so refreshing them never shows. */
  function lists() {
    const p = camera.position; if (!render.fresh && Math.hypot(p.x - seen.x, p.z - seen.y) < .9 && Math.abs(yaw - seen.z) < .06 && Math.abs(camera.projectionMatrix.elements[0] - seen.w) < .01) return
    render.fresh = false; seen.set(p.x, p.z, yaw, camera.projectionMatrix.elements[0])
    const wide = lists.cam ??= new THREE.PerspectiveCamera(); wide.copy(camera); wide.fov = Math.min(110, camera.fov * 1.12); wide.aspect = camera.aspect * 1.08; wide.updateProjectionMatrix(); wide.updateMatrixWorld()
    forest.update(wide); scatter.update(wide)
  }
  const pixel = (fov, h) => { U.pix.value = 2 * Math.tan(fov * Math.PI / 360) / h }
  function reflect(dt) {
    wetAhead = W.clamp(wetAhead + (nearWater() ? dt : -dt) * 1.6, 0, 1); lake.uniforms.mirrorOn.value = wetAhead; if (!wetAhead) return
    pixel(camera.fov, target.height)
    mirrorCam.fov = camera.fov; mirrorCam.aspect = camera.aspect; mirrorCam.near = .1; mirrorCam.far = 1400; mirrorCam.updateProjectionMatrix()
    mirrorCam.position.copy(camera.position); mirrorCam.position.y *= -1; mirrorCam.rotation.set(-pitch, -yaw, 0, 'YXZ'); mirrorCam.scale.set(1, 1, 1); mirrorCam.updateMatrixWorld()
    // Flipping the picture vertically makes screen position the lookup for the reflection.
    mirrorCam.projectionMatrix.elements[5] *= -1; mirrorCam.projectionMatrix.elements[1] *= -1; mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert()
    U.clipY.value = .02; const e = U.exposure.value; U.reflecting.value = 1; lake.mesh.visible = false
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null)
    lake.mesh.visible = true; U.clipY.value = -99; U.exposure.value = e; U.reflecting.value = 0; lake.uniforms.mirror.value = target.texture
  }
  function nearWater() { // is there water ahead, close enough for its reflection to show?
    const {x, z} = camera.position, half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + .1
    const known = forest.water(x, z, yaw - half, yaw + half); if (known) return true
    for (let d = 0; d <= (known === null ? 84 : 7); d += 7) for (let a = -half; a <= half + .01; a += half / 3) if (W.wet(x + Math.sin(yaw + a) * d, z - Math.cos(yaw + a) * d) < 0) return true
    return false
  }
  const size = new THREE.Vector2(), steady = new Steady(renderer)
  function render(dt = 0) {
    renderer.info.reset(); if (render.at?.distanceTo(camera.position) > 3) steady.fresh = true; (render.at ??= new THREE.Vector3()).copy(camera.position); exposure(dt); lists(); renderer.getDrawingBufferSize(size); lake.uniforms.screen.value.copy(size); reflect(dt); pixel(camera.fov, size.y); steady.render(scene, camera)
  }
  /** Draws everything there is once, in view or not, so that no texture or program is first prepared halfway round. */
  function warm() {
    const was = []; scene.traverse(o => { if (!o.isMesh) return; was.push([o, o.visible, o.frustumCulled, o.geometry.instanceCount]); o.visible = true; o.frustumCulled = false; if (o.geometry.instanceCount === 0) o.geometry.instanceCount = 1 })
    wetAhead = 1; reflect(0); steady.render(scene, camera); for (const [o, v, f, n] of was) { o.visible = v; o.frustumCulled = f; if (n === 0) o.geometry.instanceCount = 0 }
  }
  return {renderer, scene, camera, target, signs, hide: nest, creatures, bunch, shadow, forest, scatter, lake, tex, aim, render, U, W, get yaw() { return yaw },
    resize(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render.fresh = true; renderer.getDrawingBufferSize(size); steady.resize(size.x, size.y) }, warm, steady,
    /** A picture that owes nothing to the one before. More `takes` make it finer, for a photograph. */
    settle(takes = 1) { camera.updateProjectionMatrix(); render.fresh = steady.fresh = true; render(99); for (let i = 1; i < takes; i++) render() },
    stats: () => ({calls: renderer.info.render.calls, triangles: Math.round(renderer.info.render.triangles)})}
}
