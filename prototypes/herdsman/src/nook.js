// Where the bird hide stands, in plain numbers, so that the worker can keep the reeds out of it. src/hide.js builds it.
import {sides, wet} from './place.js'

/** The walls of the hide, in metres from the end of the path: to the left and right, and toward the lake. */
export const HUT = {left: -3.0, right: .8, back: -1.5, front: 1.15}
let spot
/** The end of the path to the hide, and the way it looks: to where the water is nearest. Ask only once the ground is there. */
export function lakeSide() {
  const side = sides.find(s => s.kind === 'hide'); if (!side) return null; if (spot) return spot
  const [x, z] = side.at(side.length); let best = -1e9, dir = 0
  for (let a = 0; a < 6.283; a += .05) { let v = 0; for (let d = 4; d <= 12; d += 2) v -= wet(x + Math.sin(a) * d, z - Math.cos(a) * d); if (v > best) { best = v; dir = a } }
  return spot = {x, z, dir}
}
/** Whether a place is inside the hide, or in front of its window. */
export function indoors(x, z) {
  const hut = lakeSide(); if (!hut) return false
  const dx = x - hut.x, dz = z - hut.z, a = dx * Math.cos(hut.dir) + dz * Math.sin(hut.dir), b = dx * Math.sin(hut.dir) - dz * Math.cos(hut.dir); return a > HUT.left - .5 && a < HUT.right + .5 && b > HUT.back - .5 && b < HUT.front + .7
}
