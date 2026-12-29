// What stands in the world, in the order it is built. Each entry is a name and a function that gets the stage and may give back
//   {update(camera, dt), lists(camera), come(tile), go(tile), bring(x, z), targets, solid(x, z, r), ...}
// update runs every frame, lists when the view has changed enough, come and go as tiles of ground arrive and leave. solid says whether something is in
// the way of somebody r metres round: null, or the step [x, z] that takes them out of it.
import {forest} from './forest.js'
import {far} from './far.js'
import {town} from './town.js'
import {plants} from './plants.js'
import {bridge} from './bridge.js'
import {hide} from './hide.js'
import {sets} from './sets/index.js'
import {along} from './sets/along.js'
import {signs} from './sign.js'
import {Lamps} from './lamps.js'
import {Creatures} from './creatures.js'
import {dive} from './dive.js'
import {eggs} from './eggs.js'
import {Bunch} from './runners.js'
import {inPerson} from './story.js'

const SOLID = ['forest', 'town', 'bridge', 'hide', 'sets', 'along', 'signs']
function bunch(stage) {
  const b = new Bunch(stage.tex, stage.scene, inPerson, (s0, s1) => stage.forest.limbs(s0, s1))
  b.branches.learn(stage.scene); b.lit = stage.sets.lit
  for (const k of SOLID) b.branches.solids.push((x, z, r) => stage[k].solid(x, z, r))
  return b
}

export const PARTS = [
  ['forest', forest],
  ['far', far],
  ['town', town],
  ['plants', plants],
  ['bridge', bridge],
  ['hide', hide],
  ['sets', sets],
  ['along', along],
  ['signs', signs],
  ['lamps', stage => new Lamps(stage)], // after everything that brings a lamp
  ['creatures', ({scene, mirror}) => new Creatures(scene, mirror)],
  ['dive', dive],
  ['eggs', eggs],
  ['bunch', bunch] // last, because the runners learn their way round all that stands here
]
