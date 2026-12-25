// What people have built at the named places, all of it at once, each where it stands on the map. A place gets the stage, with a group of its own
// and the scene of shadow casters, and may give back things to spot and a way to move:
//   dress({...stage, here, shade}) → {targets: [{id, name, at, range, live}], update(t, dt, eye), lamps?}
import {sunAt} from '../light.js'
import {trail} from '../world.js'
import {bulbs} from './kit.js'
import {places} from './places.js'
import door from './door.js'
import hill from './hill.js'
import centre from './centre.js'
import home from './home.js'

/** How many metres outside each place nothing of it can be told apart any more. */
export const SETS = {
  door: {dress: door, far: 420},
  home: {dress: home, far: 330},
  hill: {dress: hill, far: 380},
  centre: {dress: centre, far: 420}
}
export async function sets(stage) {
  const live = places(stage), out = {door: null, home: null, hill: null, centre: null, targets: [], lamps: [], ms: live.ms}; let day = null, time = 0
  for (const [name, {dress, far}] of Object.entries(SETS)) { const set = out[name] = await live.build(name, far, dress); if (set?.targets) out.targets.push(...set.targets); if (set?.lamps) stage.lamps.push(...set.lamps) }
  live.walls.clear(trail)
  const {lane, finale} = out.door
  return Object.assign(out, {
    lane, finale, lit: lane.lit, cars: out.door.cars, crossing: out.door.crossing, lists: live.lists, walls: live.walls, solid: live.solid,
    update(camera, dt) {
      const eye = camera.position; time += dt < 1 ? dt : 0
      // Before sunrise the warehouse is lit by its lamps, and once the sun is up by the light from the door. It changes over while you are away, or when the clock is moved.
      const now = sunAt.alt > 1; if (now !== day && (day === null || Math.hypot(eye.x + 943, eye.z + 757) > 160 || Math.abs(sunAt.alt - 1) > 1.5)) { day = now; lane.room.day(now); bulbs.value = now ? 0 : 1 }
      for (const name in SETS) if (live.near(name)) out[name]?.update?.(time, dt, eye)
    }
  })
}
