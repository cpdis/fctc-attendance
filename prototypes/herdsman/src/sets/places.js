// Places that are built once, stand still, and are left out of the picture when they are too far off to be seen.
import * as THREE from 'three'
import {lap, trail} from '../world.js'
import {Solids} from './solids.js'

/** The ground each place needs to stand on. All of it is asked for when the first place is built, so that the others find it there. */
export const GROUND = {bridge: [-30, -30, 40, 40], hide: [-160, -220, -40, -100], door: [-1090, -860, -760, -560], home: [-1010, -600, -505, -300], hill: [-1670, 300, -1290, 670], centre: [-740, 1450, -430, 1680]}
let asked = null
export const signGround = ({ground}) => Promise.all(lap.signs.map(({s}) => { const [x, z] = trail.at(s); return ground.need(x - 16, z - 16, x + 16, z + 16) }))
/** The same for the small things along the way, by the squares of ground they stand on. */
export const thingGround = ({ground}) => { const at = new Map(); for (const t of lap.things ?? []) for (const [x, z] of t.path ?? [t.at]) at.set(Math.floor(x / 32) + ',' + Math.floor(z / 32), [x, z]); return Promise.all([...at.values()].map(([x, z]) => ground.need(x - 34, z - 34, x + 34, z + 34))) }
const ahead = W => { if (!asked) { asked = Object.fromEntries(Object.entries(GROUND).map(([k, box]) => [k, W.ground.need(...box)])); asked.signs = signGround(W); thingGround(W) } return asked }

/**
 * A keeper of places for one part: `build(name, far, dress)` has the ground there ready, runs `dress` with a group of its own, and
 * hides that group whenever you are more than `far` metres outside its bounds. `lists`, `solid` and `ms` are for the part to pass on.
 */
export function places(stage) {
  const all = new Map(), box = new THREE.Box3(), ms = {}, walls = new Solids()
  return {
    ms, walls,
    async build(name, far, dress) {
      const here = new THREE.Group(); here.name = name; let t = performance.now(), work = 0; stage.scene.add(here); await ahead(stage.W)[name]; const ground = performance.now() - t; t = performance.now()
      const step = async () => { work += performance.now() - t; await stage.step(); t = performance.now() }, set = await dress({...stage, here, walls, step}); await step()
      here.updateMatrixWorld(true); box.makeEmpty(); here.traverse(o => { if (o.isMesh && !o.geometry.isInstancedBufferGeometry) { o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere() } })
      ms[name] = [Math.round(work + performance.now() - t), Math.round(ground)]; const [x0, z0, x1, z1] = GROUND[name]; all.set(name, {here, far, x0: Math.max(x0, box.min.x), x1: Math.min(x1, box.max.x), z0: Math.max(z0, box.min.z), z1: Math.min(z1, box.max.z), near: true}); return set // what moves may still lie at 0, 0, so nothing counts that is off the place's own ground
    },
    near: name => all.get(name)?.near,
    lists(camera) { const {x, z} = camera.position; for (const p of all.values()) p.here.visible = p.near = Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1)) < p.far },
    solid: (x, z, r) => walls.hit(x, z, r)
  }
}
