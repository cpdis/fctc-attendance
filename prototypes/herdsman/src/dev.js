// A bare viewer for checking the scene against photographs. window.at is where to start, in metres round the lap.
import * as THREE from 'three'
import {createScene} from './scene.js'
import {mood} from './light.js'
import {get, lap} from './files.js'
import {Sound} from './sound.js'
window.THREE = THREE; window.mood = mood; window.sound = new Sound()
const canvas = document.querySelector('canvas'), q = new URLSearchParams(location.search)
window.ready = createScene(canvas, {lap, get, at: +(q.get('at') || window.at || 6356), quality: +(q.get('quality') ?? 1), progress: (f, t) => t && console.info('#', f.toFixed(2), t)}).then(w => { window.world = w; window.W = w.W
  /** Looks from a place in the world, h metres above the ground. */
  window.look = async (x, z, yaw, pitch = 0, fov = 62, h = 1.64, when = w.W.lapNear(x, z)) => { await w.bring(x, z); mood(w.W.lapNear(x, z), when); w.camera.fov = fov; w.camera.position.set(x, w.W.floor(x, z) + h, z); w.aim(yaw * Math.PI / 180, pitch * Math.PI / 180); w.settle(); w.settle(); return w.stats() }
  /** Looks along the trail from some way round the lap. `turn` is degrees to the right of the way you run. */
  window.along = (s, turn = 0, pitch = -2, fov = 62, h = 1.64) => { const [x, z] = w.W.trail.at(s); return window.look(x, z, w.W.trail.heading(s) * 180 / Math.PI + turn, pitch, fov, h, s) } })
window.count = () => { const o = {}; world.scene.traverse(m => { if (!m.isMesh || !m.visible) return; const g = m.geometry, n = g.isInstancedBufferGeometry ? 'plants' : 'fixed'; o[n] = (o[n] ?? 0) + Math.min(g.index?.count ?? g.attributes.position.count, g.drawRange.count) / 3 * (g.instanceCount ?? 1) }); return o }
