// Stand-in until the warehouse itself is built.
import * as THREE from 'three'
import * as W from '../world.js'

export default function filament() {
  const [cx, cz] = W.data.centre, x = -940.9 - cx, z = -751 - cz // where the morning sun still comes past the neighbour's wall
  return {crates: new THREE.Vector3(x, W.height(x, z), z), facing: 0} // turned like rotation.y: 0 looks south, back down the lane
}
