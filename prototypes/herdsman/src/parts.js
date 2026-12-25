// What stands in the world, in the order it is built. Each entry is a name and a function that gets the stage and may give back
//   {update(camera, dt), lists(camera), come(tile), go(tile), bring(x, z), targets, ...}
// update runs every frame, lists when the view has changed enough, come and go as tiles of ground arrive and leave.
import {Creatures} from './creatures.js'
import {inPerson} from './story.js'
import {Bunch} from './runners.js'

export const PARTS = [
  ['creatures', ({scene, mirror}) => new Creatures(scene, mirror)],
  ['bunch', stage => { const bunch = new Bunch(stage.tex, stage.scene, inPerson, (a, b) => stage.forest?.limbs?.(a, b) ?? []); bunch.learn(stage.scene); bunch.lit = stage.sets?.lit ?? null
    for (const k of ['forest', 'town', 'bridge', 'hide', 'sets', 'along', 'signs']) { const p = stage[k]; if (p?.solid) bunch.branches.solids.push((x, z, r) => p.solid(x, z, r)) } return bunch }]
]
