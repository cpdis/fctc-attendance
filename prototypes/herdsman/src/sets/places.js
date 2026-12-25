// Places that are built once, stand still, and are left out of the picture when they are too far off to be seen.
import * as THREE from 'three'
import {Solids} from './solids.js'

/**
 * A keeper of places for one part: `build(name, [x0, z0, x1, z1], far, dress)` has the ground there ready, runs `dress` with a group of its own, and
 * hides that group whenever you are more than `far` metres outside its bounds. `lists`, `solid` and `ms` are for the part to pass on.
 */
export function places(stage) {
  const all = new Map(), box = new THREE.Box3(), ms = {}, walls = new Solids()
  return {
    ms, walls,
    async build(name, area, far, dress) {
      const here = new THREE.Group(); here.name = name; let t = performance.now(), work = 0; stage.scene.add(here); await stage.W.ground.need(...area); const ground = performance.now() - t; t = performance.now()
      const step = async () => { work += performance.now() - t; await stage.step(); t = performance.now() }, set = await dress({...stage, here, walls, step}); await step()
      here.updateMatrixWorld(true); box.makeEmpty(); here.traverse(o => { if (o.isMesh && !o.geometry.isInstancedBufferGeometry) { o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere() } })
      ms[name] = [Math.round(work + performance.now() - t), Math.round(ground)]; all.set(name, {here, far, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, near: true}); return set
    },
    near: name => all.get(name)?.near,
    lists(camera) { const {x, z} = camera.position; for (const p of all.values()) p.here.visible = p.near = Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1)) < p.far },
    solid: (x, z, r) => walls.hit(x, z, r)
  }
}
