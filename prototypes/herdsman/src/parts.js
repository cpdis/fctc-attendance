// What stands in the world, in the order it is built. Each entry is a name and a function that gets the stage and may give back
//   {update(camera, dt), lists(camera), come(tile), go(tile), bring(x, z), targets, solid(x, z, r), ...}
// update runs every frame, lists when the view has changed enough, come and go as tiles of ground arrive and leave. solid says whether something is in
// the way of somebody r metres round: null, or the step [x, z] that takes them out of it.
import {bridge} from './bridge.js'
import {hide} from './hide.js'
import {sets} from './sets/index.js'
import {along} from './sets/along.js'
import {signs} from './sign.js'
import {Lamps} from './lamps.js'

export const PARTS = [
  ['bridge', bridge],
  ['hide', hide],
  ['sets', sets],
  ['along', along],
  ['signs', signs],
  ['lamps', stage => new Lamps(stage)] // last, because the others bring the lamps
]
