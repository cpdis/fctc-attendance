// What stands in the world, in the order it is built. Each entry is a name and a function that gets the stage and may give back
//   {update(camera, dt), lists(camera), come(tile), go(tile), bring(x, z), targets, ...}
// update runs every frame, lists when the view has changed enough, come and go as tiles of ground arrive and leave.
import {forest} from './forest.js'
export const PARTS = [
  ['forest', forest],
]
