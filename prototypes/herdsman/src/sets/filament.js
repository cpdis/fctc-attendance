// Stand-in until the warehouse itself is built.
import * as THREE from 'three'
import * as W from '../world.js'

export default function filament() {
  const [cx, cz] = W.data.centre, x = -942.0 - cx, z = -757 - cz
  return {crates: new THREE.Vector3(x, W.height(x, z), z), facing: 0}
}
