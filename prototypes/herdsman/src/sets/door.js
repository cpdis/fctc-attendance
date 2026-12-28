// The street where the lap starts and ends: Pearson Way, Jon Sanders Drive with a car or two, the car park, the playground and first water.
// Kerbs, lines and furniture follow the satellite view and the street view. The road lines themselves come with the map.
import * as THREE from 'three'
import {height, lap, pathDistance, random, smooth, trail} from '../world.js'
import {flatDepth} from '../bridge.js'
import {U, material} from '../light.js'
import {Solid, solidMaterial} from '../solid.js'
import filament from './filament.js'
import finale from './finale.js'
import {BULB, Kit, LEAF, PAINT, POLE as ROUND, SHINY, STONE, aside, even, glows, kitMaterial, land, paintMaterial} from './kit.js'
import {Cars, dressCars, moving, park as parkCar} from './cars.js'
import {Boards} from './signs.js'

const LANES = 7.2, WHITE = [.66, .66, .63], STEEL = [.33, .34, .35], POLE = [.21, .17, .125], BLACK = [.02, .02, .022], LOG = [.27, .235, .175], BLUE = [.03, .10, .36]
/** The parts of a line where `keep` holds, so a kerb can stop at a driveway. */
function parts(line, keep) { const out = []; let run = null; for (const p of even(line, 1)) { if (keep(p.x, p.z)) (run ??= (out.push([]), out.at(-1))).push([p.x, p.z]); else run = null } return out.filter(r => r.length > 1) }

// ---------------------------------------------------------------- the roads
function roads(K, F, P) {
  const {north, south, pearson} = P, h = LANES / 2, mouth = x => x > -944.8 && x < -906.4, back = l => [...l].reverse()
  for (const l of parts(aside(north, -h), x => !mouth(x))) K.kerb(back(l), .30, .11)
  K.kerb(aside(north, h), .30, .11); K.kerb(back(aside(south, -h)), .30, .11); for (const l of parts(aside(south, h), x => x < -842 || x > -830)) K.kerb(l, .42, .11)
  for (const l of [north, south]) { for (const s of [-1, 1]) F.strip(l, s * (h - .42), s * (h - .54), .008, WHITE, PAINT); F.strip(l, -.05, .05, .008, WHITE, PAINT, [3, 9]) }
  F.strip(south, 5.66, 5.74, .008, WHITE, PAINT, [1, 3]); for (const o of [4.05, 7.33]) F.strip(south, o, o + .1, .009, [.33, .32, .29], STONE)
  // The mouth of the link road: broken line to give way, and the edge line that sweeps in from Pearson Way.
  F.strip([[-936.6, -693.6], [-928.6, -693.9]], 0, .3, .008, WHITE, PAINT, [.75, .75])
  K.kerb(P.west, .16); K.kerb(P.east, .16); F.strip(aside(P.west, -.45), 0, .1, .008, WHITE, PAINT)
  for (const l of parts(aside(pearson, 4.3), x => x < -949.6 || x > -910.4)) K.kerb(l, .16); for (const l of parts(back(aside(pearson, -4.3)), x => x > -920 && x < -897.5 || x > -872.5 || x < -968)) K.kerb(l, .16)
  // Kerbed islands: the one that splits the link road, and the two dry verges in front of the sheds.
  K.kerb([...P.split, P.split[0]], .2, .13); island(K, P.split, .118, [.30, .29, .26])
  for (const q of [...P.verges, P.bed]) K.kerb([...q, q[0]], .16, .12)
}
/** A flat raised surface with the outline of `q`. */
function island(K, q, lift, tone) { K.map(0); K.face(q.map(([x, z]) => [x, land(x, z) + lift, z]), tone, STONE) }

function furniture(K, P, lamps) {
  // Street lights stand down the middle of the drive, each with one long arm.
  for (const [x, z] of P.lights) { K.at(x, z, 0); const y = land(x, z), T = [.30, .31, .32]; K.tube([[0, -.1, 0], [0, 5, 0], [0, 10.6, 0], [0, 11.15, .25], [0, 11.42, .95], [0, 11.5, 2.3]], [.105, .085, .06, .05, .045, .04], T, {sides: 8}); K.box(-.2, 0, -.2, .2, .06, .2, STEEL); K.box(-.13, 11.40, 2.15, .13, 11.58, 2.95, [.25, .25, .25]); K.box(-.10, 11.36, 2.3, .10, 11.41, 2.85, [11, 5.0, 1.35], BULB); lamps.push({at: [x, y + 11.36, z + 2.57], col: [.34, .165, .048], reach: 27, size: .6}) }
  // Timber power poles carry the wires along the north side of Pearson Way, and one line back over the roofs.
  const poles = [[-919.4, -740.5, .05, 10.6], [-873.5, -737.4, 0, 10.4], [-828, -737.6, 0, 10.6], [-782, -737.9, 0, 10.4], [-962.5, -786, .8, 11]], arm = (x, z, a, o) => [x + Math.sin(a) * o, z + Math.cos(a) * o]
  for (const [x, z, a, h] of poles) { K.at(x, z, a); K.tube([[0, -.2, 0], [0, h * .5, 0], [0, h, 0]], [.17, .145, .115], POLE, {sides: 10}); for (const y of [h - .35, h - 1.7]) { K.box(-.06, y - .06, -1.15, .06, y + .06, 1.15, POLE.map(v => v * .8)); for (const o of [-1.05, -.4, .4, 1.05]) K.tube([[0, y + .06, o], [0, y + .2, o]], .035, [.33, .22, .15], {sides: 6}) } K.tube([[.0, h - 1.6, -.9], [0, h - 2.2, 0]], .02, STEEL, {sides: 4}) }
  K.map(0); const line = (p, q, sag) => { for (const d of [.2 - .35, .2 - 1.7]) for (const o of [-1.05, -.4, .4, 1.05]) { const a = arm(p[0], p[1], p[2], o), b = arm(q[0], q[1], q[2], o); K.wire([a[0], land(p[0], p[1]) + p[3] + d, a[1]], [b[0], land(q[0], q[1]) + q[3] + d, b[1]], sag) } }; for (const [i, j, s] of [[0, 1, .7], [1, 2, .7], [2, 3, .7], [0, 4, 1.1]]) line(poles[i], poles[j], s)
  // Keep left: a white arrow on blue, at the nose of the island.
  const keep = (x, z, turn) => { K.at(x, z, turn); K.tube([[0, 0, 0], [0, 1.45, 0]], .03, STEEL, {sides: 8}); const c = (r, d, t) => K.face(Array.from({length: 26}, (_, i) => [Math.cos(i * .24166) * r, 1.15 + Math.sin(i * .24166) * r, d]), t); c(.30, .04, WHITE); c(.275, .045, [.02, .085, .36]); const g = [[-.16, -.16], [.04, -.13], [-.015, -.075], [.16, .10], [.10, .16], [-.075, -.015], [-.13, .04]]; K.face([[.16, .10], [.10, .16], [-.10, -.04], [-.04, -.10]].map(([a, b]) => [a, 1.15 + b, .05]), WHITE); K.face([g[0], g[1], g[6]].map(([a, b]) => [a, 1.15 + b, .05]), WHITE); c(.30, .03, STEEL) }
  keep(-927.45, -706.4, Math.PI); keep(-927.45, -693.5, 0)
  // The big direction sign for drivers coming from the east. From the path only its plain metal back shows.
  K.at(-880, -664.4, -1.46); for (const x of [-1.25, 1.25]) K.tube([[x, -.1, 0], [x, 5.1, 0]], .075, STEEL, {sides: 8}); K.box(-2.2, 2.55, -.13, 2.2, 5.0, -.09, [.17, .175, .18]); for (const y of [2.9, 3.75, 4.6]) K.box(-2.1, y, -.09, 2.1, y + .07, -.05, [.12, .125, .13])
  // Verge posts in yellow timber with a small plate each.
  for (const [x, z] of [[-946.6, -724.2], [-954.8, -725.2], [-930.4, -735], [-916, -721.4]]) { K.at(x, z, .3); K.box(-.05, -.1, -.05, .05, 1.25, .05, [.62, .43, .05]); K.box(-.11, .84, .05, .11, 1.18, .07, WHITE) }
}
/** Date palm: a rough trunk, a skirt of dead fronds and a round head of living ones. */
function palm(K, x, z, tall) {
  const R = random(12); K.at(x, z, 0); K.tube(Array.from({length: 22}, (_, k) => [Math.sin(k * .2) * .05, k / 21 * tall, 0]), Array.from({length: 22}, (_, k) => .27 + (k % 2) * .035 + (k < 2 ? .1 : 0)), [.115, .092, .07], {sides: 12})
  const frond = (a, up, L, tone, droop) => { let p = [Math.cos(a) * .2, tall, Math.sin(a) * .2], e = up; const n = 11, spine = [p]; for (let k = 1; k <= n; k++) { e -= droop / n * (1 + k * .12); p = [p[0] + Math.cos(a) * Math.cos(e) * L / n, p[1] + Math.sin(e) * L / n, p[2] + Math.sin(a) * Math.cos(e) * L / n]; spine.push(p) }
    K.tube(spine, spine.map((_, k) => .022 * (1 - k / n) + .005), tone.map(v => v * .8), {sides: 3, caps: false})
    for (let k = 1; k < n; k++) for (let h = 0; h < 3; h++) { const t = (k + h / 3) / n, q = spine[k].map((v, i) => v + (spine[k + 1][i] - v) * h / 3), len = .52 * Math.sin(Math.min(1, t * 1.15) * 2.7 + .25), f = [spine[k + 1][0] - spine[k][0], spine[k + 1][1] - spine[k][1], spine[k + 1][2] - spine[k][2]], fl = Math.hypot(...f); for (const s of [-1, 1]) { const d = [-Math.sin(a) * s * .8 + f[0] / fl * .6, .12 - R() * .35 + f[1] / fl * .5, Math.cos(a) * s * .8 + f[2] / fl * .6], w = .02, o = K.p.length / 3, c = tone.map(v => v * (.75 + R() * .5)); K.put([q[0], q[1] - w, q[2]], [0, 1, 0], c, 0, .5, LEAF); K.put([q[0] + f[0] / fl * w * 2, q[1] + w, q[2] + f[2] / fl * w * 2], [0, 1, 0], c, 0, .7, LEAF); K.put([q[0] + d[0] * len, q[1] + d[1] * len, q[2] + d[2] * len], [0, 1, 0], c, 0, 1, LEAF); K.i.push(o, o + 1, o + 2) } } }
  for (let k = 0; k < 46; k++) frond(k * 2.4, 1.35 - k / 46 * 1.6, 2.7 + R() * .5, [.10, .145, .055], 1.0 + R() * .5); for (let k = 0; k < 26; k++) frond(k * 2.4 + .4, -.75 - R() * .5, 1.9 + R() * .5, [.21, .155, .09], .5)
}
function agave(K, x, z, r, seed) {
  const tone = [.17, .235, .19], R = random(seed); K.at(x, z, R() * 6); for (let k = 0; k < 24; k++) { const a = k * 2.4, e = 1.4 - k / 24 * 1.25, L = r * (.75 + R() * .4), c = Math.cos(a), s = Math.sin(a), p = t => [c * Math.cos(e) * L * t, .04 + Math.sin(e) * L * t - t * t * r * .10, s * Math.cos(e) * L * t], w = r * .085; const row = [0, .35, .75, 1].map(t => { const q = p(t), h = w * [.8, 1, .62, .03][Math.round(t * 3)]; return [[q[0] - s * h, q[1] + h * .5, q[2] + c * h], q, [q[0] + s * h, q[1] + h * .5, q[2] - c * h]] }); K.sheet(row, i => [tone.map(v => v * (.7 + i * .18)), LEAF]) }
}
function yard(K, F) { // the fenced car yard between the two roads
  const box = [[-918, -718.4], [-854.6, -719.2], [-850.2, -715.9], [-849.7, -701.7], [-918, -702.4], [-918, -718.4]]; K.map(0)
  for (const p of even(box, 3)) K.post(p.x, p.z, land(p.x, p.z) - .1, land(p.x, p.z) + 1.85, .03, STEEL, {sides: 6}); for (const o of [.12, 1.8]) K.tube(even(box, 3).map(p => [p.x, land(p.x, p.z) + o, p.z]), .02, STEEL, {sides: 4, caps: false})
  for (let x = -915; x < -853; x += 2.7) for (const [a, b] of [[-718, -713], [-707.6, -702.8]]) F.strip([[x, a], [x, b]], -.05, .05, .008, WHITE, PAINT)
}
const SILVER = [.40, .41, .42], WHITEPAINT = [.60, .60, .59]
/** Every parked car: x, z, turn in degrees, kind, colour, and how far off you ever see it (0 near, 2 distant). The van stands nose to the wall as it does
 *  in the video; the ones in the yard stand square in their bays. tools/parked.mjs checks that none of them is in a fence, a wall or another car. */
export const PARKED = {
  shed: [[-943.77, -741.49, 92.8, 'van', WHITEPAINT], [-950.5, -741.12, 89, 'sedan', [.018, .021, .028], 1]],
  yard: [
    [-910.95, -715.42, -90, 'sedan', SILVER, 1], [-905.55, -715.5, -90, 'hatch', [.012, .035, .095], 1], [-894.75, -715.6, 90, 'hatch', [.25, .016, .014], 2], [-883.95, -715.4, -90, 'sedan', [.26, .26, .255], 2],
    [-913.65, -705.15, 90, 'hatch', [.17, .175, .18], 1], [-908.25, -705.49, 90, 'ute', [.20, .205, .21], 1], [-900.15, -705.1, 90, 'wagon', WHITEPAINT, 2], [-878.55, -705.05, 90, 'sedan', [.010, .024, .060], 2]
  ],
  // By the lake, where they stand in Colin's film of 27 December: all of them with their nose to the water.
  lake: [
    [-865.25, -624.7, -78, 'wagon', [.098, .108, .118], 1], [-870.75, -623.5, -78, 'ute', [.165, .183, .205], 1], [-890.1, -619.3, -78, 'sedan', [.14, .008, .013], 1], [-909.1, -615.4, -78, 'van', WHITEPAINT, 1],
    [-879.95, -609.5, -78, 'hatch', WHITEPAINT, 1], [-890.95, -607.3, -78, 'wagon', [.10, .13, .165], 1]
  ]
}
/** Metres to the line you run, out or home, which also crosses paving, where `pathDistance` knows of no path. */
let near = null
const offTrail = (x, z) => { near ??= lap.path.filter(p => p[0] > -935 && p[0] < -840 && p[1] > -640 && p[1] < -585); let d = 1e9; for (const p of near) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d }
const POLES = [.098, .094, .078], CREAM = [.60, .60, .545], RUST = [.022, .015, .012], RAIL = [.165, .148, .118]
/** The lake's side of the lane, from the pony club's gate to the corner of the car park, as it is on Street View and from above: a row of short round posts keeps the cars off
 *  the grass. Halfway along the grass there is one low gate, wide enough for a mower, and the park's sign beside it. The run goes through between the first two posts past that
 *  gate, and there is no opening for it, so those two are set by the trail. At the brown sign the row turns to the lake, round a bed of bark. */
const LANE = [[-741, -587.2], [-749, -590.4], [-765, -596.4], [-777, -600.2], [-801, -606.7], [-817, -610.2], [-830, -612.4], [-841.4, -613.9]], GATE = [[-843.9, -614.3], [-847.2, -615]]
const CORNER = [[-848.62, -615.34], [-850.17, -615.64], [-851.65, -615.78], [-853.15, -615.86], [-854.65, -615.94], [-856.15, -615.98], [-857.65, -615.8], [-860.5, -615.25], [-860.62, -613.75], [-860.5, -612.3], [-860.1, -610.95]]
/** The land's side: down the road from the drive and round the two great gums to the first bay, and across the road the ones that lead to a second gate, before a track of sand. */
const LANDSIDE = [[-843.4, -646.5], [-844, -645.1], [-844.4, -643.6], [-844.8, -642.2], [-845.1, -640.7], [-845.3, -639.2], [-845.4, -637.7], [-845.5, -636.3], [-845.5, -635], [-845.6, -633.6], [-845.8, -632.3], [-846.2, -630.9], [-846.8, -629.5], [-847.5, -628.2], [-848.4, -627.1], [-849.5, -626.2], [-850.7, -625.4], [-852, -624.6], [-853.4, -624.1], [-854.8, -623.7], [-855.9, -623.4], [-857.3, -623.2], [-858.8, -623], [-860.3, -622.9], [-861.8, -623], [-863, -625.4], [-863.3, -626.8], [-863.6, -628.1]]
const OVER = [[-837.4, -636.6], [-838, -635.1], [-838.2, -633.6], [-838.3, -632.1], [-838.3, -630.6], [-838.1, -629.1], [-837.8, -627.7], [-837.1, -626.3], [-836.4, -625.2]], ACROSS = [[-832.4, -622.2], [-835.5, -624.2]]
/** The rows of bays: where the first line of each meets the edge, the way along the row and the way across it, and at which `x` there is a line. */
const ALONG = [.9785, -.2065], NORTH = [-.2065, -.9785], BAYS = [
  {z: x => -610.6 - (x + 864) * .211, lines: [-864, -866.8, -869.6, -872.4, -875.2, -878.1, -880.9, -883.6, -886.4, -889.1, -898.7, -901.5, -904.2, -907, -909.7, -912.4]},
  {z: x => -620.5 - (x + 871.6) * .211, lines: [-866.1, -868.9, -871.6, -874.4, -877.2, -880, -882.8, -885.5, -888.2, -904.4, -907.2, -909.9, -912.7, -915.5, -918.2, -920.9]}
]
function verge(K, B) {
  const R = random(41), post = (x, z) => { const y = land(x, z), h = .60 + R() * .07, k = .75 + R() * .5, dx = (R() - .5) * .05, dz = (R() - .5) * .05; K.map(0); K.tube([[x, y - .1, z], [x + dx, y + h - .02, z + dz], [x + dx, y + h, z + dz]], [.082, .082, .062], POLES.map(v => v * k), {sides: 10, kind: ROUND}) }
  const posts = [...even(LANE, 1.45), ...[...CORNER, ...LANDSIDE, ...OVER].map(([x, z]) => ({x, z}))]; for (const p of posts) post(p.x, p.z)
  for (const [a, b] of [GATE, ACROSS]) { // one frame of pale pipe between two posts, round at the end that swings, and a chain
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), rise = land(...b) - land(...a), at = (x, y) => [x, y + rise * x / l, 0]; K.at(...a, Math.atan2(a[1] - b[1], b[0] - a[0]))
    for (const x of [0, l]) K.tube([at(x, -.1), at(x, .64)], .045, CREAM, {sides: 9}); K.tube([at(.2, .10), at(.2, .40), at(.225, .47), at(.28, .515), at(.36, .53), at(l - .07, .53), at(l - .07, .07), at(.2, .07), at(.2, .12)], .026, CREAM, {sides: 8, caps: false})
    for (const k of [.36, .68]) K.tube([at(l * k, .07), at(l * k, .53)], .024, CREAM, {sides: 7, caps: false}); for (const y of [.2, .42]) K.tube([at(l - .09, y), at(l, y)], .02, CREAM, {sides: 6}); K.tube([at(0, .34), at(.08, .28), at(.21, .30)], .012, [.09, .06, .04], {sides: 5})
  }
  const board = (x, z, turn, name, u, y) => B.map(land(x, z)).add(name, x + Math.cos(turn) * u + Math.sin(turn) * .004, y, z - Math.sin(turn) * u + Math.cos(turn) * .004, {turn})
  const [x, z, t] = [-842.4, -613.3, 2.9]; K.at(x, z, t); for (const u of [-.37, .37]) K.tube([[u, -.1, -.032], [u, 1.87, -.032]], .028, STEEL, {sides: 8}); board(x, z, t, 'park', -.5, 1.03)
  const [cx, cz, turn] = [-859.2, -615.2, 1.82], h = 1.34; K.at(cx, cz, turn); K.box(-.275, -.1, -.03, .275, h, 0, RUST); K.at(cx + Math.cos(turn) * .275, cz - Math.sin(turn) * .275, turn - .34); K.box(-.55, -.1, -.03, 0, h, 0, RUST); board(cx, cz, turn, 'picto', -.21, .46)
  return posts.filter(p => offTrail(p.x, p.z) < 1.5)
}
function park(K, F, P) { // the lake car park and the playground
  const R = random(77), run = (from, to) => { const l = Math.hypot(to[0] - from[0], to[1] - from[1]); return [l, d => [from[0] + (to[0] - from[0]) * d / l, from[1] + (to[1] - from[1]) * d / l]] }
  // Weathered logs, low on two stumps each, with a gap after every one, stand at the head of the bays on both sides.
  for (const q of [[[-861.9, -610], [-914.9, -599.2]], [[-864.7, -628.4], [-890.6, -622.9]], [[-903.4, -620.1], [-924, -615.7]]]) { const [l, at] = run(...q); K.map(0)
    for (let d = 0; d + 1.6 < l; d += 2.98) { const k0 = .75 + R() * .5, e = Math.min(l, d + 2.5), r = .095 + R() * .015, [a, b] = [at(d), at(e)], up = .29 + R() * .03; K.tube([[a[0], land(...a) + up, a[1]], [b[0], land(...b) + up, b[1]]], [r, r * .9], RAIL.map(v => v * k0), {sides: 9, kind: ROUND}); for (const p of [at(d + .5), at(e - .5)]) K.post(p[0], p[1], land(...p) - .1, land(...p) + up - r * .6, .085, RAIL.map(v => v * k0 * .7), {sides: 8, kind: ROUND}) } }
  for (const {z, lines} of BAYS) for (const x of lines) F.strip([[x, z(x)], [x + NORTH[0] * 5.2, z(x) + NORTH[1] * 5.2]], -.05, .05, .008, WHITE, PAINT)
  // Room for two wheelchairs at the far end, a hatched strip between them, and pale paving from there to the path.
  const spot = (u, v) => [-920.35 + ALONG[0] * u - NORTH[0] * v, -604.6 + ALONG[1] * u - NORTH[1] * v], YELLOW = [.42, .29, .07], line = (u0, v0, u1, v1, w = .05) => F.strip([spot(u0, v0), spot(u1, v1)], -w, w, .008, YELLOW, PAINT)
  line(5, 0, 5, 5.2); for (const [a, b, c, d] of [[0, 0, 2.5, 0], [0, 5.2, 2.5, 5.2], [0, 0, 0, 5.2], [2.5, 0, 2.5, 5.2]]) line(a, b, c, d); for (let v = .5; v < 7.4; v += .5) { const a = Math.max(0, v - 5.2), b = Math.min(2.5, v); line(a, v - a, b, v - b) }
  for (const u of [-1.35, 3.72]) { const [x, z] = spot(u, 1), t = Math.atan2(-ALONG[1], ALONG[0]), at = (a, b) => { const c = Math.cos(t), s = Math.sin(t); return [x + a * c + b * s, z - a * s + b * c] }, mark = (q, w) => F.strip(q.map(p => at(...p)), -w, w, .013, WHITE, PAINT)
    F.strip([at(0, -.55), at(0, .55)], -.55, .55, .009, BLUE, PAINT); mark([[-.08, -.36], [-.08, -.30]], .05); mark([[-.08, -.24], [-.06, .06], [.20, .06], [.30, .32], [.38, .30]], .035); mark(Array.from({length: 11}, (_, k) => [-.02 + Math.cos(.9 + k * .42) * .25, .14 + Math.sin(.9 + k * .42) * .25]), .032) }
  for (const [q, w] of [[[[-924.3, -604.9], [-923.05, -597.9]], .85], [[[-924, -597.4], [-915.7, -598.9]], .8]]) F.strip(q, -w, w, .007, [.40, .355, .265], STONE)
  for (const [x, z] of [[-924.9, -609.4], [-924.8, -607.8], [-925.2, -606.3], [-925.7, -604.9], [-925.6, -603.4], [-925.4, -601.9], [-925.2, -600.4], [-925, -598.9], [-924.8, -597.5], [-924.8, -596], [-919.5, -595.9], [-918.1, -596.2], [-916.8, -596.6]]) { K.map(0); K.post(x, z, land(x, z) - .1, land(x, z) + .72, .075, [.19, .135, .085], {sides: 10, kind: ROUND}) }
  // The corner by the brown sign has a flat kerb, with a dab of yellow for whoever cuts it, round a bed of bark.
  const kerb = [[-861.15, -610.6], [-861.4, -611.6], [-861.5, -613.4], [-861.5, -614.9], [-861.25, -615.7], [-860.75, -616.2], [-860.1, -616.35], [-859.3, -616.3]]; F.strip(kerb, -.15, .15, .012, [.225, .225, .215], STONE); F.strip([[-861.52, -614.75], [-861.42, -615.25]], -.13, .11, .017, [.52, .40, .06], PAINT)
  for (const [x, z, t, h] of [[-870.4, -607.9, .2, 2.95], [-879.4, -606, .2, 2.95], [-874.1, -626.9, 3.35, 2.5], [-885.7, -624.5, 3.35, 2.5], [-912.9, -619, 3.35, 2.5]]) { K.at(x, z, t); K.tube([[0, -.1, 0], [0, h, 0]], .03, STEEL, {sides: 7}); K.box(-.15, h - .5, .03, .15, h - .04, .045, WHITE); K.box(-.12, h - .30, .046, .12, h - .08, .048, [.03, .16, .07]) }
  // The information boards by the trail: three panels between steel posts on a low wall, one thick wall at the end, and a flat roof over it all.
  K.map(0); K.at(-968.4, -560.2, .913); const DARK = [.105, .108, .118], WALL = [.21, .21, .225]
  K.box(-4.3, -.1, -1.2, 5.5, .05, 1.3, [.36, .35, .32], STONE); K.box(-3.7, .05, -.24, 3.6, .46, .24, DARK, STONE); K.box(3.6, .05, -.95, 5.2, 2.72, .75, WALL, STONE); K.box(-4.3, 2.72, -1.15, 5.5, 2.90, 1.05, DARK)
  for (let k = 0; k < 4; k++) K.box(-3.62 + k * 2.32, .46, -.045, -3.53 + k * 2.32, 2.72, .045, STEEL)
  for (let k = 0; k < 3; k++) { const x = -3.50 + k * 2.32, w = 2.18, u = f => x + f * w; K.box(x, .92, -.03, x + w, 2.18, .03, [.62, .63, .60], SHINY); K.box(x, 2.02, .03, x + w, 2.18, .036, [.10, .26, .07], SHINY); K.box(u(.05), 1.02, .03, u(k === 1 ? .95 : .48), 1.94, .036, [[.42, .45, .33], [.20, .33, .40], [.16, .24, .10]][k], SHINY)
    if (k === 1) K.face(Array.from({length: 18}, (_, i) => { const a = i * .349; return [u(.5) + Math.cos(a) * .62 * (1 + .12 * Math.sin(a * 3)), 1.48 + Math.sin(a) * .36 * (1 + .1 * Math.cos(a * 2)), .038] }), [.05, .15, .26]); else for (let r = 0; r < 9; r++) K.box(u(.54), 1.86 - r * .1, .03, u(.94 - (r * 7 % 4) * .05), 1.885 - r * .1, .034, [.22, .23, .22]) }
  // Playground: blue posts, two decks with a slide and a net, on white sand inside a low timber edge.
  const S = P.sand, c = [-957.5, -594.6]; K.map(0); for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4)); for (let k = 0; k < n; k++) { const p = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = p(k / n), v = p((k + 1) / n), t = [.25, .155, .09].map(q => q * (.8 + R() * .3)), l = Math.hypot(v[0] - u[0], v[1] - u[1]), x = -(v[1] - u[1]) / l * .05, z = (v[0] - u[0]) / l * .05, yu = land(...u), yv = land(...v); for (const s of [-1, 1]) K.face([[u[0] + x * s, yu - .1, u[1] + z * s], [v[0] + x * s, yv - .1, v[1] + z * s], [v[0] + x * s, yv + .2, v[1] + z * s], [u[0] + x * s, yu + .2, u[1] + z * s]], t); K.face([[u[0] - x, yu + .2, u[1] - z], [v[0] - x, yv + .2, v[1] - z], [v[0] + x, yv + .2, v[1] + z], [u[0] + x, yu + .2, u[1] + z]], t) } }
  K.at(c[0], c[1], .7); const Y = [.60, .42, .04], deck = (x, z, y) => { K.box(x - .7, y - .06, z - .7, x + .7, y, z + .7, [.12, .13, .14]); for (const a of [-.7, .7]) for (const b of [-.7, .7]) K.tube([[x + a, -.1, z + b], [x + a, y + 1.75, z + b]], .055, BLUE, {sides: 10}) }
  deck(0, 0, 1.3); deck(2.6, .1, 1.0); K.face([[-.95, 3.0, -.95], [.95, 3.0, -.95], [0, 3.6, 0]], BLUE); K.face([[.95, 3.0, -.95], [.95, 3.0, .95], [0, 3.6, 0]], BLUE); K.face([[.95, 3.0, .95], [-.95, 3.0, .95], [0, 3.6, 0]], BLUE); K.face([[-.95, 3.0, .95], [-.95, 3.0, -.95], [0, 3.6, 0]], BLUE)
  for (const [x0, z0, x1, z1, y] of [[-.7, -.7, .7, -.7, 1.3], [.7, .7, 1.9, .8, 1.15], [.7, -.7, 1.9, -.6, 1.15], [1.9, -.6, 3.3, -.6, 1], [3.3, -.6, 3.3, .8, 1]]) for (const h of [.35, .62, .9]) K.tube([[x0, y + h, z0], [x1, y + h, z1]], .02, BLUE, {sides: 5}); K.box(.7, 1.1, -.4, 1.9, 1.16, .5, [.12, .13, .14])
  const slide = Array.from({length: 11}, (_, k) => { const t = k / 10, x = -.7 - t * 2.7, y = 1.3 * (1 - t) ** 1.15 + .22 * Math.min(1, t * 1.4); return [-.3, -.24, -.22, .22, .24, .3].map((z, j) => [x, y + [.18, .18, .02, .02, .18, .18][j], z]) }); K.sheet(slide, () => [Y, SHINY]); for (const s of [-.3, .3]) K.tube([[-.8, 1.3, s], [-.8, 2.1, s]], .02, BLUE, {sides: 5}); K.tube([[-3.2, 0, 0], [-3.2, .25, 0]], .04, BLUE)
  for (let k = 0; k <= 6; k++) { K.tube([[2 + k * .2, 1.0, .8], [1.7 + k * .3, 0, 2.2]], .012, [.35, .30, .22], {sides: 4, caps: false}); K.tube([[1.95 - k * .045, 1 - k / 6 + .05, .85 + k * .22], [3.25 + k * .045, 1 - k / 6 + .05, .85 + k * .22]], .012, [.35, .30, .22], {sides: 4, caps: false}) }
  for (const [x, z] of [[-5.2, -2.2], [-5.2, 2.6], [5, -3], [5.4, 2.4]]) K.tube([[x, -.1, z], [x, 3.4, z]], .07, BLUE, {sides: 10})
}
// ---------------------------------------------------------------- birds and a bike
function magpie() {
  const B = [.018, .018, .021], W = [.66, .65, .62], S = new Solid()
  S.loft([[0, .135, -.21, .012, .008, W], [0, .150, -.12, .030, .012, W], [0, .165, -.085, .036, .024, B], [0, .175, -.03, .056, .052, B], [0, .19, .035, .060, .060, B], [0, .222, .075, .048, .046, B], [0, .262, .098, .034, .032, B], [0, .292, .108, .032, .030, B], [0, .315, .108, .016, .014, B]], 14, B); S.loft([[0, .285, .13, .014, .013, [.30, .32, .34]], [0, .283, .165, .009, .008, [.30, .32, .34]], [0, .280, .195, .002, .002, B]], 8, B)
  S.loft([[0, .270, .062, .025, .014], [0, .240, .034, .040, .020], [0, .215, -.005, .030, .012]], 10, W); for (const s of [-1, 1]) { S.loft([[s * .052, .200, .03, .008, .020, W], [s * .060, .185, -.03, .010, .030, W], [s * .045, .165, -.10, .006, .020, B], [s * .02, .150, -.16, .004, .008, B]], 8, B); S.loft([[s * .022, .13, .01, .006, .006], [s * .024, .0, .015, .004, .004]], 6, B); S.box(s * .024, .004, .03, .016, .006, .05, B); S.ball(s * .026, .298, .122, .005, .005, .005, [.25, .08, .02], 4, 6) }
  return S.geometry()
}
function galah() {
  const G = [.40, .41, .43], P = [.46, .125, .155], L = [.62, .42, .42], S = new Solid()
  S.loft([[0, .085, -.19, .018, .006, [.18, .18, .19]], [0, .10, -.10, .032, .016, G], [0, .115, -.03, .052, .048, P], [0, .125, .035, .055, .056, P], [0, .150, .078, .043, .044, P], [0, .178, .098, .034, .034, P], [0, .200, .100, .026, .022, L], [0, .216, .088, .010, .010, L]], 14, P); S.loft([[0, .178, .126, .012, .014, [.55, .52, .46]], [0, .166, .142, .006, .008, [.55, .52, .46]]], 8, L)
  for (const s of [-1, 1]) { S.loft([[s * .046, .145, .04, .010, .024], [s * .056, .135, -.03, .012, .036], [s * .036, .112, -.13, .008, .018]], 8, G); S.loft([[s * .02, .075, .01, .006, .006], [s * .022, 0, .015, .005, .005]], 6, [.2, .19, .18]); S.ball(s * .028, .184, .112, .0045, .0045, .0045, [.02, .01, .01], 4, 6) }
  return S.geometry()
}
function bike(K, x, z, turn) {
  K.at(x, z, turn); const lean = p => [p[0], p[1] * .985, p[2] - p[1] * .17], T = [.03, .13, .12], pipe = (a, b, r = .017, t = T) => K.tube([lean(a), lean(b)], r, t, {sides: 7}), A = [-.5, .34, 0], B = [.53, .34, 0], C = [-.06, .29, 0], H = [.36, .78, 0], S = [-.2, .80, 0]
  for (const cx of [A, B]) { const rim = (r, t, c) => K.tube(Array.from({length: 33}, (_, k) => lean([cx[0] + Math.cos(k * .19635) * r, cx[1] + Math.sin(k * .19635) * r, 0])), t, c, {sides: 6, caps: false}); rim(.325, .019, BLACK); rim(.302, .010, STEEL); for (let k = 0; k < 14; k++) pipe(cx, [cx[0] + Math.cos(k * .4488) * .3, cx[1] + Math.sin(k * .4488) * .3, 0], .0016, STEEL) }
  pipe(C, H, .02); pipe(S, C); pipe(S, H, .016); pipe(A, C, .010); pipe(A, [-.17, .72, 0], .009); pipe(H, B, .014, BLACK); pipe(S, [-.24, .93, 0], .013, BLACK); pipe([.36, .78, 0], [.33, .93, 0], .014, BLACK); pipe([.33, .93, -.22], [.33, .93, .22], .012, BLACK); for (const s of [-1, 1]) K.tube([[.33, .93, .22 * s], [.46, .93, .215 * s], [.48, .86, .21 * s], [.42, .80, .21 * s]].map(lean), .013, BLACK, {sides: 6}); K.tube([[-.38, .95, 0], [-.24, .96, 0], [-.10, .945, 0]].map(lean), [.06, .05, .018], BLACK, {sides: 8}); K.tube([lean([-.06, .29, -.04]), lean([-.06, .29, .05])], .09, BLACK, {sides: 14}); pipe([-.06, .29, .06], [.04, .15, .06], .010, STEEL); pipe([-.06, .29, -.06], [-.16, .43, -.06], .010, STEEL)
}

// ---------------------------------------------------------------- traffic
/** Light thrown on the road ahead of a car. */
const beam = () => { const g = new THREE.PlaneGeometry(17, 7, 12, 4).rotateX(-Math.PI / 2).translate(10.8, .06, 0), m = new THREE.Mesh(g, material({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10, vertex: 'uniform vec3 at;out vec2 vQ;out vec3 vP;void main(){vQ=position.xz;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}', fragment: 'in vec2 vQ;in vec3 vP;void main(){float d=vQ.x-2.;float a=0.;for(int i=0;i<2;i++){float z=vQ.y+(i==0?-.6:.6);a+=exp(-z*z/(.12+d*d*.022))*smoothstep(0.,2.5,d)*exp(-d*.17);}vec3 c=vec3(1.,.95,.84)*.10*a*smoothstep(3.5,2.,abs(vQ.y));outColor=vec4(film(c),0.);}'})); m.renderOrder = 4; return m }
class Traffic {
  constructor(here, line, kind, paint) {
    this.pts = even(line, 1); this.g = new THREE.Group(); const {parts, lamps: {front: [x, y, z], back: [u, v, w]}} = moving(kind, paint); this.body = new THREE.Group(); this.body.add(...parts); this.g.add(this.body)
    this.g.add(this.lamps = glows([[x + .06, y, -z, 7, 6.6, 5.6, 1], [x + .06, y, z, 7, 6.6, 5.6, 1]]), this.tails = glows([[u - .06, v, -w, 2.2, .09, .05, .42], [u - .06, v, w, 2.2, .09, .05, .42]]), this.beam = beam()); here.add(this.g); this.g.visible = false
  }
  place(s, eye) {
    const n = this.pts.length, i = Math.min(n - 2, Math.max(0, s | 0)), f = s - i, a = this.pts[i], b = this.pts[i + 1], x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, y = land(x, z), yaw = Math.atan2(-(b.z - a.z), b.x - a.x); this.g.position.set(x, y, z); this.g.rotation.set(0, yaw, 0)
    const ex = eye.x - this.g.position.x, ez = eye.z - this.g.position.z, front = (ex * Math.cos(yaw) - ez * Math.sin(yaw)) / (Math.hypot(ex, ez) || 1), k = smooth(0, 26, s) * smooth(n - 1, n - 34, s); this.lamps.visible = front > 0; this.tails.visible = front <= 0; this.lamps.material.uniforms.power.value = k * smooth(-.05, .85, front); this.tails.material.uniforms.power.value = k * smooth(.05, -.85, front); this.g.visible = s > 0 && s < n - 1; this.body.visible = k > .3; this.beam.visible = k > .5 && U.sun.value.y < .02
  }
}
/** Two early cars, timed off the runner: one from the right on the near side, one from the left on the far side, and the same two on the way home. Both give way to anybody on the road. */
class Crossing {
  constructor(here, {north, south}) {
    const zAt = (line, x) => { const p = even(line, 1); return p.reduce((b, q) => Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b).z }
    this.out = lap.stops.find(s => s.id === 'door').length; this.home = lap.stops.find(s => s.id === 'home').lap
    /** Metres round the lap where you come to a line across the way: `way` is 1 going south and -1 going north. */
    const hit = (line, from, to, way) => { const z = zAt(line, trail.at(way > 0 ? from + 60 : to - 60)[0]); let best = from; for (let s = from; s < to; s += .25) { const p = trail.at(s); if (Math.abs(p[0] + 926) < 60 && (p[1] - (Math.abs(p[1] - z) < 12 ? zAt(line, p[0]) : z)) * way > 0) return s } return best }
    this.cars = [[aside(north, -1.8), aside(north, -LANES / 2), aside(north, LANES / 2), 'hatch', [.24, .245, .25], 6.4], [aside(south, 1.8).reverse(), aside(south, -LANES / 2), aside(south, LANES / 2), 'wagon', [.05, .055, .065], 6.4]].map(([lane, first, second, kind, paint, short]) => {
      const T = new Traffic(here, lane, kind, paint), way = (kerb, on) => { const [x, z] = trail.at(kerb + on); let cross = 0, d = 1e9; T.pts.forEach((p, i) => { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; cross = i } }); return {kerb, cross} }
      return {T, ways: [way(hit(first, 0, this.out, 1), 3), way(hit(second, this.home, trail.length, -1), 3)], s: -1, v: 0, short}
    }); this.at = 0; this.pace = 3; this.mid = trail.at(this.cars[0].ways[0].kerb)
  }
  /** Metres round the lap for somebody at a place, looking near where they were first. */
  whereabouts(eye) {
    let best = -1, d = 8; const look = (a, b, step) => { for (let s = Math.max(0, a); s < Math.min(trail.length, b); s += step) { const [x, z] = trail.at(s), e = Math.hypot(x - eye.x, z - eye.z); if (e < d) { d = e; best = s } } }
    look(this.at - 12, this.at + 14, .5); if (best < 0) { look(0, this.out, 2); if (best < 0) look(this.home, trail.length, 2) } return best
  }
  update(dt, eye) {
    // Nothing to do unless somebody is near the crossing, on the way.
    const at = Math.hypot(eye.x - this.mid[0], eye.z - this.mid[1]) < 190 ? this.whereabouts(eye) : -1; if (at < 0) { for (const c of this.cars) if (c.s >= 0) { c.s += (c.v = Math.max(c.v, 8)) * dt; if (c.s >= c.T.pts.length - 1 || this.at < 0) c.s = -1; if (c.s < 0) c.T.g.visible = false; else c.T.place(c.s, eye) } this.was = null; return }
    if (dt > 0 && dt < .5 && this.was) this.pace += (Math.min(6, Math.hypot(eye.x - this.was[0], eye.z - this.was[1]) / dt) - this.pace) * Math.min(1, dt * 1.5); (this.was ??= [0, 0])[0] = eye.x; this.was[1] = eye.z; this.at = at
    for (const c of this.cars) {
      const {kerb, cross} = c.ways[+(at > this.home - 1)], left = kerb - at
      const due = Math.max(.6, (left - c.short) / Math.max(1.6, this.pace)), fair = v => Math.min(20, Math.max(11, v)) // it goes by while the runner is still looking, in the space between the narrator, five metres ahead, and the first of the others
      if (left > 60 || left < -140) c.s = -1 // ready for the next time round
      else if (c.s < 0 && left < 40 && left > 12) { c.v = c.want = fair(cross / due); c.s = Math.max(1, cross - c.v * due) }
      if (c.s < cross && left > c.short + 3) c.want = fair((cross - c.s) / due)
      if (c.s < 0) { c.T.g.visible = false; continue }
      const gap = cross - c.s, onRoad = left < 2.2 && left > -LANES - 1.2, want = onRoad && gap > 2 && gap < 60 ? Math.min(c.want, Math.max(0, (gap - 6) * .55)) : c.want; c.v += Math.max(-9 * dt, Math.min(2.4 * dt, want - c.v)); c.s += c.v * dt; c.T.place(c.s, eye); if (c.s >= c.T.pts.length - 1) c.T.g.visible = false
    }
  }
}

export default async function dress(stage) {
  const {here, shade, step, walls} = stage, P = lap.props, K = new Kit(), Q = new Kit(), F = new Kit(), B = new Boards(), lamps = [], lane = await filament(stage); await step()
  roads(K, F, P); furniture(K, P, lamps); yard(K, F); await step(); park(Q, F, P); for (const p of verge(Q, B)) walls.round(p.x, p.z, .08); await step() // the posts beside the trail count too, though all else that touches it does not
  palm(K, -958.2, -735.8, 7.4); for (let k = 0; k < 7; k++) agave(K, -920.4 + k * 1.6, -737.6 + k * .55 + (k % 2) * .5, .55 + (k * 7 % 4) * .1, k + 3); for (let k = 0; k < 5; k++) agave(K, -960.6 + k * 1.15, -734.2 + (k % 2) * .8, .5, k + 20)
  dressCars(stage.tex); for (const lot of Object.values(PARKED)) { const C = new Cars(); for (const c of lot) parkCar(C, ...c); const cars = C.meshes(); here.add(...cars); walls.fill(cars[0].geometry); shade.add(new THREE.Mesh(cars[0].geometry, flatDepth())) }
  bike(K, -942.62, -748.4, Math.PI / 2); await step()
  const solid = [K, Q].map(k => new THREE.Mesh(k.geometry(), kitMaterial())), paint = new THREE.Mesh(F.geometry(), paintMaterial()); here.add(...solid, paint, B.mesh(stage.tex)); for (const m of solid) { shade.add(new THREE.Mesh(m.geometry, flatDepth())); walls.fill(m.geometry) } await step()
  // The flood lights at the corner of the shed, what spills out of the open door, and the light in the room for whoever stands there.
  lamps.push({at: [-942.7, lane.floor + 3.38, -744.85], col: [.94, .84, .71], reach: 10, size: .14}, {at: [-942.3, lane.floor + 2.0, -756.7], col: [1.2, .74, .38], reach: 7, size: 0}, {at: [-946.2, lane.floor + 3.4, -758.2], col: [1.5, 1.08, .68], reach: 6.5, size: 0})

  // A magpie sings from the end pillar of the terracotta wall; galahs feed on the mown verge past the drive.
  const feathers = solidMaterial(.14), add = (g, x, z, y, turn, k = 1) => { const m = new THREE.Mesh(g, feathers); m.position.set(x, land(x, z) + y, z); m.rotation.y = turn; m.scale.setScalar(k); here.add(m); return m }
  const mag = add(magpie(), -939.2, -736.1, 2.15, 2.5, 1.12), g = galah(), flock = [[-884.6, -661.4], [-883.5, -660.6], [-885.4, -659.9], [-886.5, -662.3], [-882.6, -662.2], [-884.1, -658.8]].map(([x, z], k) => ({m: add(g, x, z, 0, k * 2.2, 1.15), x, z, turn: k * 2.2, k})), cross = new Crossing(here, P)
  await step(); const end = await finale({...stage, lane}), v = (x, y, z) => { const p = new THREE.Vector3(x, land(x, z) + y, z); return () => p }
  return {lit: lane.lit,
    lane, lamps, targets: [
      {id: 'magpie', name: 'Magpie', at: () => mag.position, range: 24, live: () => true},
      {id: 'bike', name: 'Somebody rode here', at: v(-942.6, .6, -748.4), range: 14, live: () => true},
      {id: 'galahs', name: 'Galahs', at: () => flock[0].m.position, range: 30, live: () => true},
      {id: 'crates', name: 'The milk crates', at: () => end.crates, range: 18, live: () => end.shown}
    ], finale: end,
    /** Metres round the lap where you step onto each road, going out, and the cars that go by. */
    crossing: cross.cars.map(c => c.ways[0].kerb), cars: cross.cars.map(c => c.T.g),
    update(t, dt, eye) {
      const sing = smooth(.35, .8, Math.sin(t * .7)); mag.rotation.set(-.32 * sing + Math.sin(t * 9) * .03 * sing, 2.5 + Math.round(Math.sin(t * .31) * 2) * .35, 0)
      for (const b of flock) { const q = Math.sin(t * (.9 + b.k * .13) + b.k * 1.7), peck = smooth(-.2, .35, q); b.m.rotation.set(peck * (.75 + .12 * Math.sin(t * 11 + b.k)), b.turn + Math.sin(t * .11 + b.k) * .8, 0, 'YXZ'); b.m.position.x = b.x + Math.sin(t * .07 + b.k * 2) * .5; b.m.position.z = b.z + Math.cos(t * .06 + b.k) * .5; b.m.position.y = height(b.m.position.x, b.m.position.z) }
      cross.update(dt, eye); end.update(t, dt, eye)
    }
  }
}
