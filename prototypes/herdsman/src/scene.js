import * as THREE from 'three'
import * as W from './world.js'
import {Shadow, U, bindMaps} from './light.js'
import {atlas} from './atlas.js'
import {Forest} from './forest.js'
import {Scatter, ground, water} from './ground.js'
import {sky, town, treeline} from './scenery.js'
import {bridge} from './bridge.js'
import {Sign, signSpot} from './sign.js'
import {birdHide, lakeSide} from './hide.js'
import {inPerson} from './story.js'
import {Bunch} from './runners.js'
import {Creatures} from './creatures.js'
import textures from './textures.js'

const MIRROR = 1
/** Where signs stand: metres along the trail, and which side. */
export const SPOTS = [{s: 252, side: -1}, {s: 370, side: -1}]
async function loadTextures(gl) {
  const out = {}
  await Promise.all(Object.entries(textures).map(async ([k, url]) => {
    const b = Uint8Array.from(atob(url), c => c.charCodeAt(0)), im = await createImageBitmap(new Blob([b], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})
    const t = out[k] = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true
  }))
  return out
}
export async function createScene(canvas, {quality = 1, progress = () => {}} = {}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance', stencil: false})
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true; renderer.info.autoReset = false
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .06, 1400)
  const step = async (f, text) => { progress(f, text); await new Promise(r => setTimeout(r, 0)) }
  await step(.1, 'Reading the map'); await W.load()
  
  const spots = SPOTS.map(signSpot), nook = lakeSide()
  const list = W.trees().filter(t => { // keep trunks out of signs, the hide and the view from it
    if (W.pathDistance(t.x, t.z) < 1.95) return false
    if (spots.some(p => Math.hypot(t.x - p.x, t.z - p.z) < 1.9)) return false
    const dx = t.x - nook.x, dz = t.z - nook.z, f = dx * Math.sin(nook.dir) - dz * Math.cos(nook.dir), r = Math.abs(dx * Math.cos(nook.dir) + dz * Math.sin(nook.dir)); if (Math.hypot(dx, dz) < 3.2 || f > 0 && r < 2.5 + f * .8) return false
    for (let i = 0; i < W.hide.length; i += 2) { const [x, z] = W.hide.at(i); if (Math.hypot(t.x - x, t.z - z) < 1.15) return false } return true
  }); W.buildCover(list); bindMaps()
  await step(.3, 'Unpacking the bark'); const tex = await loadTextures(renderer); tex.atlas = atlas(quality > .6 ? 1024 : 512)
  const shadow = new Shadow(renderer, quality > .6 ? 2048 : 1536)
  await step(.5, 'Growing the paperbarks'); const forest = new Forest(list, tex, scene, shadow.scene, MIRROR)
  await step(.7, 'Laying the trail'); sky(scene, MIRROR); treeline(scene, MIRROR); town(scene); ground(tex, scene, MIRROR)
  await step(.8, 'Planting the reeds'); const scatter = new Scatter(tex, scene, MIRROR)
  await step(.9, 'Building the bridge'); bridge(tex, scene, shadow.scene, forest); const lake = water(scene)
  const nest = birdHide(tex, scene, shadow.scene), signs = SPOTS.map(p => new Sign(p, tex, scene, shadow.scene)), creatures = new Creatures(scene, MIRROR, nook), bunch = new Bunch(tex, scene, inPerson)

  const mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.layers.set(MIRROR)
  const target = new THREE.WebGLRenderTarget(512, 320, {type: THREE.HalfFloatType, generateMipmaps: false})
  const detail = {near: quality}
  let yaw = 0, pitch = 0, seen = new THREE.Vector4(1e6, 0, 0, 0)
  const aim = (y, p, roll = 0) => { yaw = y; pitch = p; camera.rotation.set(p, -y, roll, 'YXZ'); camera.updateMatrixWorld() }
  function exposure(instant) { // the eye, or a phone, opens up under the trees
    const {x, z} = camera.position, c = [[0, .2], [8, .3], [17, .3], [28, .2]].reduce((s, [d, w]) => s + w * W.canopy(x + Math.sin(yaw) * d, z - Math.cos(yaw) * d), 0), open = W.smooth(7, 2, c), e = W.lerp(2.2, .86, open)
    U.exposure.value = instant ? e : W.lerp(U.exposure.value, e, .03)
  }
  function lists(force) {
    const p = camera.position; if (!force && Math.hypot(p.x - seen.x, p.z - seen.y) < .9 && Math.abs(yaw - seen.z) < .06 && Math.abs(camera.aspect - seen.w) < .01) return
    seen.set(p.x, p.z, yaw, camera.aspect)
    const wide = lists.cam ??= new THREE.PerspectiveCamera(); wide.copy(camera); wide.fov = Math.min(110, camera.fov * 1.12); wide.aspect = camera.aspect * 1.08; wide.updateProjectionMatrix(); wide.updateMatrixWorld()
    forest.update(wide, 17 * detail.near + 2, 46 * detail.near); scatter.update(wide)
  }
  function reflect() {
    const near = nearWater(); lake.uniforms.mirrorOn.value = near ? 1 : 0; if (!near) return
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
    for (let d = 0; d <= 60; d += 6) for (let a = -half; a <= half + .01; a += half / 3) if (W.wet(x + Math.sin(yaw + a) * d, z - Math.cos(yaw + a) * d) < 0) return true
    return false
  }
  const size = new THREE.Vector2()
  function render() {
    renderer.info.reset(); exposure(render.fresh); lists(render.fresh); if (shadow.aim(camera.position, yaw) || render.fresh) { forest.shade(shadow, camera.position); shadow.draw() }
    render.fresh = false; renderer.getDrawingBufferSize(size); lake.uniforms.screen.value.copy(size); reflect(); renderer.render(scene, camera)
  }
  return {renderer, scene, camera, target, detail, signs, hide: nest, creatures, bunch, shadow, forest, scatter, lake, tex, aim, render, U, W, get yaw() { return yaw },
    resize(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render.fresh = true },
    settle() { camera.updateProjectionMatrix(); render.fresh = true; shadow.at.set(1e6, 0, 0); render() },
    stats: () => ({calls: renderer.info.render.calls, triangles: Math.round(renderer.info.render.triangles)})}
}
