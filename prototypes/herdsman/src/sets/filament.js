// The warehouse, the lane beside it and the forecourt in front, from the club's own photographs and the street view.
// It stands where it stands on the map, so the same shed is there when a run starts and when the lap comes home.
import * as THREE from 'three'
import {data, height, random} from '../world.js'
import {flatDepth} from '../bridge.js'
import {BRICK, GLASS, Kit, LIT, LITRIBS, PAINT, PAINTED, PLAIN, RIBS, SHINY, STONE, kitMaterial, land, paintMaterial} from './kit.js'

const STEEL = [.100, .205, .262], NAVY = [.026, .046, .074], GREY = [.27, .285, .295], RED = [.225, .078, .052], CREAM = [.50, .43, .32], DARK = [.105, .052, .040], TERRA = [.33, .138, .084], WHITE = [.70, .70, .68], BLACK = [.022, .022, .024], ZINC = [.34, .35, .36], YELLOW = [.72, .47, .035]
// The shed runs north from the street. Its long side is the west wall of the lane, the neighbour's is the east wall.
const FACE = -943.1, WEST = -954.2, FRONT = -744.4, BACK = -849, OPEN = [-766.4, -761.5], NEXT = -938.5
export const FLOOR_AT = [-941.3, -762]

/** Light inside the shed, worked out once at the corners: two bay lamps over a pale concrete floor. */
const inside = (x, y, z) => { let l = .05; for (const [a, b, c, k] of [[-948.5, 4.7, -768, .75], [-948, 4.7, -761, .6]]) l += k * 2.2 / (1 + .34 * ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2)) * 1.0; return [l * 1.0, l * .82, l * .60] }
/** A flat panel lit from inside, as a grid from a corner along two edges. */
function lit(K, [x, y, z], u, v, tone, kind = LIT, step = 1.6) {
  const n = Math.max(1, Math.round(Math.hypot(...u) / step)), m = Math.max(1, Math.round(Math.hypot(...v) / step)), L = Math.hypot(...u), o = K.p.length / 3
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = [0, 1, 2].map(k => [x, y, z][k] + u[k] * i / n + v[k] * j / m), l = inside(...p); K.put(p, [1, 0, 0], tone.map((t, k) => t * l[k]), L * i / n, p[1], kind) }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i; K.i.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1) }
}
function room(K) {
  const x0 = -953.7, x1 = -943.35, z0 = -777, z1 = -757.4, D = [x1 - x0, 0, 0], N = [0, 0, z1 - z0], UP = [0, 3.7, 0], W = [.80, .80, .78], R = random(5)
  lit(K, [x0, .012, z0], D, N, [.40, .39, .36]); lit(K, [x0, 0, z0], N, [0, 4.6, 0], W, LITRIBS); for (const z of [z0, z1]) { lit(K, [x0, 0, z], [8.1, 0, 0], [0, 6.2, 0], W, LITRIBS); lit(K, [-945.6, 0, z], [x1 + 945.6, 0, 0], [0, 3.75, 0], W, LITRIBS) }
  // Foil under the roof, on black steel. The wall over the lane has the high windows in it.
  const foil = [.36, .355, .34]; lit(K, [x0, 4.5, z0], [4.1, 1.75, 0], N, foil); lit(K, [-945.6, 5.2, z0], [-4, 1.05, 0], N, foil); lit(K, [x1, 3.7, z0], [-2.25, .6, 0], N, foil); lit(K, [-945.6, 4.3, z0], N, [0, .9, 0], [.05, .06, .08])
  for (const [x, y, z] of [[-948.5, 5.0, -768], [-948, 5.0, -761], [-951.5, 4.75, -764.5]]) K.tube([[x, y, z], [x, y - .16, z]], .2, [5, 4.6, 3.8], {sides: 14, kind: LIT})
  for (let z = z0 + 1; z < z1; z += 3) { const l = inside(-948, 4.5, z).map(v => v * .05); K.box(x0, 4.45, z, -945.7, 4.62, z + .12, l, LIT); K.box(-949.7, 4.6, z + .03, -949.6, 6.1, z + .09, l, LIT); K.box(-945.7, 3.7, z, x1, 3.8, z + .1, l, LIT) }
  // Steel tanks along the far wall, each a barrel on legs with a domed top and a lid.
  const lump = (x, z, y0, y1, r, tone, sides = 26) => { const rows = Array.from({length: 6}, (_, j) => { const t = j / 5, y = y0 + (y1 - y0) * [0, .06, .35, .75, .92, 1][j], q = r * [.55, 1, 1, 1, .8, .2][j]; return Array.from({length: sides}, (_, i) => { const a = i / sides * 6.283; return [x + Math.cos(a) * q, y, z + Math.sin(a) * q] }) }); K.sheet(rows, (i, j) => { const a = (j + .5) / sides * 6.283, s = .35 + .65 * Math.max(0, Math.cos(a - .5)) ** 2 + (j % 5 === 1 ? .5 : 0), l = inside(x + Math.cos(a) * r, (y0 + y1) / 2, z + Math.sin(a) * r); return [tone.map((t, k) => t * l[k] * s), LIT] }, {ring: true}) }
  for (const [z, r, h] of [[-775, .55, 2.2], [-773.4, .55, 2.2], [-771.6, .75, 2.6], [-769.5, .8, 2.8], [-767.2, .8, 2.8]]) { lump(-952.6, z, .55, h, r, [.62, .62, .62]); for (const a of [.6, 2.2, 3.8, 5.4]) K.box(-952.6 + Math.cos(a) * r * .8 - .03, 0, z + Math.sin(a) * r * .8 - .03, -952.6 + Math.cos(a) * r * .8 + .03, .65, z + Math.sin(a) * r * .8 + .03, [.12, .1, .08], LIT) }
  // White tubs in stacks, a steel bench, a timber table with stools, cartons on orange racking.
  for (const [x, z, n] of [[-945.2, -770.8, 5], [-945.7, -771.2, 6], [-945.1, -771.6, 4], [-946.2, -770.7, 3]]) for (let k = 0; k < n; k++) lump(x, z, k * .3, k * .3 + .31, .19, [.85, .85, .83], 9)
  const slab = (a, b, c, d, e, f, t) => { for (const [u, s] of [[0, .8], [1, 1]]) {} const l = inside((a + d) / 2, e, (c + f) / 2); K.box(a, b, c, d, e, f, t.map((v, k) => v * l[k] * .62), LIT, t.map((v, k) => v * l[k] * 1.1), LIT) }
  slab(-949.6, .1, -771.8, -947.2, .92, -770.9, [.42, .43, .44]); slab(-950.2, .88, -766.4, -947.4, .95, -765.3, [.42, .27, .13]); for (const [x, z] of [[-950.1, -766.3], [-947.5, -766.3], [-950.1, -765.4], [-947.5, -765.4]]) slab(x - .04, 0, z - .04, x + .04, .88, z + .04, [.42, .27, .13])
  for (const x of [-949.6, -948.8, -948]) { slab(x - .17, .66, -764.9, x + .17, .7, -764.56, [.05, .05, .05]); for (const s of [-.14, .14]) slab(x + s - .015, 0, -764.75, x + s + .015, .66, -764.72, [.05, .05, .05]) }
  for (const y of [.2, 1.5, 2.8]) { slab(-953.4, y, -764, -952.4, y + .1, -758.2, [.75, .22, .04]); for (let z = -763.8; z < -758.6; z += .62) if (R() < .85) slab(-953.2, y + .1, z, -952.5, y + .45 + R() * .5, z + .52, [.42, .30, .17]) }
  for (const z of [-764, -761.1, -758.2]) slab(-952.46, 0, z - .05, -952.36, 3.6, z + .05, [.05, .08, .2])
  // The office floor at the north end, its white front and the stair up to it.
  lit(K, [x0, 2.5, -773.2], D, [0, 1.15, 0], W, LITRIBS); lit(K, [x0, 2.5, z0], D, [0, 0, 3.8], [.05, .05, .05])
}
function shed(K) {
  const side = FACE, y1 = 3.68
  // The lane side: blue-grey steel, with the doors that slide along it.
  K.wall([side, BACK], [side, FRONT], -.3, y1, STEEL, RIBS, [[OPEN[0] - BACK, OPEN[1] - BACK, -.3, 3.52], [-801 - BACK, -797 - BACK, -.3, 3.4]])
  K.box(side + .02, .06, -773.6, side + .09, 3.56, OPEN[0] + .1, NAVY, RIBS); K.box(side + .02, .06, OPEN[1] - .1, side + .09, 3.56, -758.9, NAVY, RIBS); K.box(side + .01, .05, -801.2, side + .08, 3.45, -796.8, NAVY, RIBS)
  for (const z of [OPEN[0] + .12, OPEN[1] - .12]) K.box(side + .09, 1.0, z - .02, side + .13, 1.35, z + .02, ZINC)
  // The door rail has rusted. Over it are the gutter and the low white roof up to the high windows.
  K.box(side, 3.56, -801.4, side + .16, 3.70, -755.5, [.095, .055, .042]); K.box(side - .02, 3.80, BACK, side + .24, 4.02, FRONT - .1, [.62, .63, .62]); K.box(side - .04, 3.68, BACK, side + .06, 3.80, FRONT, [.10, .11, .12])
  K.face([[side + .2, 4.02, BACK], [side + .2, 4.02, FRONT - .1], [-945.6, 4.42, FRONT - .1], [-945.6, 4.42, BACK]], [.58, .59, .58], RIBS)
  // The band of high windows: panes, and louvres that let the heat out.
  for (let z = BACK, k = 0; z < FRONT - 1; k++) { const w = k % 3 === 2 ? 1.25 : 1.75, e = Math.min(FRONT, z + w), slat = k % 3 === 2; K.box(-945.7, 4.42, z, -945.62, 5.22, z + .07, WHITE)
    if (slat) for (let y = 4.46; y < 5.18; y += .105) K.face([[-945.60, y, z + .07], [-945.60, y, e], [-945.70, y + .12, e], [-945.70, y + .12, z + .07]], [.44, .45, .45]); else { K.face([[-945.66, 4.42, z + .07], [-945.66, 4.42, e], [-945.66, 5.22, e], [-945.66, 5.22, z + .07]], [.02, .024, .028], GLASS); K.box(-945.68, 4.80, z, -945.63, 4.84, e, WHITE) } z = e }
  K.box(-945.8, 5.20, BACK, -945.45, 5.46, FRONT, WHITE)
  K.face([[-945.7, 5.46, BACK], [-945.7, 5.46, FRONT], [-949.6, 6.5, FRONT], [-949.6, 6.5, BACK]], [.40, .41, .41], RIBS); K.face([[WEST, 5.0, BACK], [WEST, 5.0, FRONT], [-949.6, 6.5, FRONT], [-949.6, 6.5, BACK]], [.40, .41, .41], RIBS)
  K.wall([WEST, FRONT], [WEST, BACK], -.3, 5.0, RED, BRICK); K.wall([WEST, BACK], [side, BACK], -.3, 5.2, RED, BRICK)
  // The street front: red brick, and above it weathered grey steel that hides the roof.
  K.box(WEST - .1, -.3, FRONT - .3, side + .05, 3.55, FRONT, RED, BRICK); K.box(WEST - .02, 3.55, FRONT - .24, side - .02, 6.3, FRONT + .03, GREY, RIBS); K.box(WEST - .04, 6.28, FRONT - .26, side, 6.36, FRONT + .06, [.44, .45, .45])
  K.box(WEST, 3.52, FRONT - .02, side, 3.6, FRONT + .06, [.16, .17, .18])
  // A lamp on an arm at the lane corner, the arrow board and a plain round badge below it, two notices and a camera.
  for (const dy of [0, .42]) K.tube([[side - .05, 4.75 + dy, FRONT + .02], [side + 1.55, 5.0 + dy * .1, FRONT + .25]], .022, [.13, .13, .135], {sides: 4}); K.box(side + 1.42, 4.98, FRONT + .1, side + 1.74, 5.16, FRONT + .36, BLACK); K.box(side - .4, 3.05, FRONT + .02, side - .28, 3.15, FRONT + .22, WHITE)
  K.box(-945.15, 1.52, FRONT, -944.35, 2.02, FRONT + .03, WHITE); K.face([[-944.95, 1.75, FRONT + .035], [-944.62, 1.75, FRONT + .035], [-944.62, 1.79, FRONT + .035], [-944.95, 1.79, FRONT + .035]], BLACK); K.face([[-944.68, 1.67, FRONT + .035], [-944.52, 1.77, FRONT + .035], [-944.68, 1.87, FRONT + .035]], BLACK)
  K.box(-944.2, 1.1, FRONT, -943.45, 2.1, FRONT + .025, WHITE); const disc = (r, z, t) => K.face(Array.from({length: 24}, (_, i) => [-943.82 + Math.cos(i * .2618) * r, 1.62 + Math.sin(i * .2618) * r, z]), t); disc(.30, FRONT + .03, NAVY); disc(.26, FRONT + .034, WHITE); disc(.23, FRONT + .038, [.05, .08, .13])
  K.box(-951.2, 2.1, FRONT, -950.95, 2.4, FRONT + .02, WHITE); K.box(-953.6, 1.8, FRONT, -953.3, 2.2, FRONT + .02, WHITE)
  // Things that live along the wall.
  for (const z of [-795, -779.3, -757.2, -746.2]) K.tube([[side + .07, 3.85, z], [side + .07, .1, z]], .045, BLACK)
  K.box(side + .02, 3.30, -768.95, side + .22, 3.62, -768.55, [.10, .10, .11]); K.face([[side + .23, 3.33, -768.92], [side + .23, 3.33, -768.58], [side + .20, 3.58, -768.58], [side + .20, 3.58, -768.92]], [7, 6.8, 6], LIT)
  K.box(side + .01, 1.55, -775.4, side + .04, 2.15, -774.9, [.45, .43, .40]); K.box(side, 2.9, -747.5, side + .1, 3.0, -747.3, WHITE)
}
function things(K) {
  const side = FACE, cask = (x, z, h, r, t) => K.tube([[x, 0, z], [x, .05, z], [x, h - .22, z], [x, h - .10, z], [x, h - .08, z], [x, h, z]], [r * .9, r, r, r * .45, .05, .05], t, {sides: 12})
  for (const [z, h, t] of [[-758.6, 1.55, [.60, .60, .58]], [-758.15, 1.5, [.42, .43, .43]], [-757.7, 1.55, [.60, .60, .58]], [-759.1, 1.35, [.16, .22, .17]]]) cask(side + .28, z, h, .13, t); K.tube([[side + .1, 1.0, -759.3], [side + .44, 1.02, -758.4], [side + .1, 1.0, -757.5]], .009, ZINC, {sides: 4})
  for (const [z, t] of [[-759.6, YELLOW], [-757.1, YELLOW], [-756.2, BLACK]]) { K.post(side + .75, z, 0, 1.12, .062, t, {sides: 12}); if (t === YELLOW) for (const y of [.55, .85]) K.post(side + .75, z, y, y + .09, .0635, BLACK, {sides: 12}) }
  // Wheelie bins: a tapered tub, a hinged lid and two wheels.
  const bin = (x, z, turn, lid) => { const y = K.o[1]; K.at(x, z, turn, y); const q = [[-.24, -.27], [.24, -.27], [.24, .27], [-.24, .27]], ring = (k, h) => q.map(([a, b]) => [a * k, h, b * k]); const a = ring(.8, .06), b = ring(1, .94); for (let i = 0; i < 4; i++) K.face([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], [.030, .085, .050]); K.box(-.27, .94, -.31, .27, 1.0, .30, lid); K.box(-.22, .96, -.38, .22, 1.02, -.31, BLACK); for (const s of [-1, 1]) K.tube([[s * .2, .1, -.27], [s * .26, .1, -.27]], .1, BLACK, {sides: 12}); K.map(y) }
  bin(side + .42, -777.2, 1.5, [.05, .26, .05]); bin(side + .42, -778.0, 1.6, [.05, .26, .05]); bin(side + .44, -780.6, 1.4, [.42, .50, .04]); bin(side + .42, -781.4, 1.57, [.33, .05, .03])
  for (const [z, h, r, t] of [[-774.6, .4, .17, [.35, .33, .30]], [-771.9, .32, .16, [.55, .55, .52]], [-771.4, .22, .2, BLACK]]) K.tube([[side + .32, 0, z], [side + .32, h, z]], [r * .8, r], t, {sides: 12})
  // Pallets lean on the wall across the lane.
  const wood = [.27, .20, .135], pallet = (z, turn, lean) => { const y = K.o[1]; K.at(NEXT - .30, z, turn, y); const p = (u, v, w) => [w * Math.cos(lean) + v * Math.sin(lean), .02 + v * Math.cos(lean) - w * Math.sin(lean), u]; for (let k = 0; k < 7; k++) for (const w of [0, .115]) if (w === 0 || k % 3 === 0) { const v = .02 + k * .175, t = wood.map(c => c * (.7 + (k * 37 % 10) * .06)); K.face([p(-.6, v, w), p(.6, v, w), p(.6, v + .1, w), p(-.6, v + .1, w)], t); K.face([p(-.6, v + .1, w), p(.6, v + .1, w), p(.6, v + .1, w + .02), p(-.6, v + .1, w + .02)], t) } for (const u of [-.56, 0, .56]) K.face([p(u, 0, .01), p(u, 1.17, .01), p(u, 1.17, .11), p(u, 0, .11)], wood.map(c => c * .8)); K.map(y) }
  for (const [z, t, l] of [[-770, .03, .24], [-768.7, -.05, .2], [-767.4, .02, .27], [-767.3, .06, .36], [-766, 0, .22]]) pallet(z, t, l)
  // Milk crates and a couple of stools, where people sit afterwards.
  const crate = (x, z, y, turn, t) => { const o = K.o[1]; K.at(x, z, turn, o); const w = .165, h = .27; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (let k = 0; k < 4; k++) { const e = y + k * .075, m = a ? [[a * w, -w], [a * w, w]] : [[-w, b * w], [w, b * w]]; K.wall(m[0], m[1], e, e + .042, t) } for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(a * w - .012, y, b * w - .012, a * w + .012, y + h, b * w + .012, t); K.box(-w, y, -w, w, y + .012, w, t.map(v => v * .7)); K.map(o) }
  for (const [x, z, y, r, t] of [[-939.1, -758.6, 0, .2, [.035, .075, .16]], [-939.05, -760.1, 0, -.3, [.035, .075, .16]], [-939.05, -760.1, .28, -.1, [.03, .03, .035]], [-939.2, -757.2, 0, .5, [.03, .03, .035]]]) crate(x, z, y, r, t)
  const stool = (x, z, t) => { K.box(x - .15, .72, z - .15, x + .15, .75, z + .15, t); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.tube([[x + a * .12, .73, z + b * .12], [x + a * .19, 0, z + b * .19]], .013, t, {sides: 4}); for (const y of [.25]) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) K.tube([[x + a * .17, y, z + b * .17], [x + c * .17, y, z + d * .17]], .009, t, {sides: 4, caps: false}) }
  stool(-942.55, -760.4, BLACK); stool(-939.0, -763.2, WHITE)
}
function neighbour(K) {
  const side = NEXT, Z = -755
  K.wall([side, -800], [side, -771], -.3, 4.9, DARK, BRICK); K.wall([side, -771], [side, Z], -.3, 4.7, CREAM, PAINTED); K.box(side - .02, 4.7, -771, side + .3, 4.78, Z, [.34, .33, .31])
  K.wall([side, -800], [-911.7, -800.5], -.3, 5, DARK, BRICK); K.wall([side, Z], [-925.3, Z], -.3, 3.9, TERRA, PAINTED, [[2.2, 5.2, .9, 2.4], [6.2, 7.2, -.3, 2.2], [8.4, 11.6, .9, 2.4]]); K.wall([-925.3, Z], [-925.8, -772.2], -.3, 4.7, TERRA, PAINTED)
  for (const [a, b, y] of [[2.2, 5.2, .9], [6.2, 7.2, 0], [8.4, 11.6, .9]]) { K.face([[side + a, y, Z - .1], [side + b, y, Z - .1], [side + b, 2.4, Z - .1], [side + a, 2.4, Z - .1]], [.02, .025, .03], GLASS); for (let u = a; u <= b + .01; u += (b - a) / (y ? 3 : 1)) K.box(side + u - .03, y, Z - .1, side + u + .03, 2.4, Z - .03, WHITE) }
  K.face([[side, 4.75, -800], [side, 4.75, Z], [-932, 5.9, Z], [-932, 5.9, -800]], [.42, .42, .41], RIBS); K.face([[-925.4, 4.75, -800], [-925.4, 4.75, Z], [-932, 5.9, Z], [-932, 5.9, -800]], [.42, .42, .41], RIBS)
  // The board over the front stands out from the wall. It is blank here; the underside is orange.
  K.box(side - .12, 3.8, Z - .2, -925.2, 6.0, Z + 1.6, [.62, .63, .63], RIBS); K.face([[side - .12, 3.795, Z - .2], [-925.2, 3.795, Z - .2], [-925.2, 3.795, Z + 1.6], [side - .12, 3.795, Z + 1.6]], [.42, .125, .035])
  // The workshops behind: joined sheds with a saw-dust extractor standing over them.
  K.box(-925.8, -.3, -800, -911.8, 4.9, -767.8, [.36, .36, .35], RIBS, [.42, .42, .41], RIBS); K.box(-911.8, -.3, -816, -887.5, 5.1, -765.2, [.40, .39, .36], RIBS, [.42, .42, .41], RIBS)
  const X = -922.8, C = -765.2, T = [.21, .215, .225], ring = (y, r) => [[X, y, C], r]
  const cone = [ring(2.6, .16), ring(4.6, 1.05), ring(7.4, 1.05), ring(7.5, 1.1), ring(7.9, .62), ring(9.4, .62), ring(9.9, .75)]; K.tube(cone.map(r => r[0]), cone.map(r => r[1]), T, {sides: 18, kind: SHINY})
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(X + a * .95 - .05, 0, C + b * .95 - .05, X + a * .95 + .05, 5.2, C + b * .95 + .05, ZINC); for (const y of [2.4, 5]) for (const s of [-1, 1]) { K.box(X - .95, y, C + s * .95 - .04, X + .95, y + .08, C + s * .95 + .04, ZINC); K.box(X + s * .95 - .04, y, C - .95, X + s * .95 + .04, y + .08, C + .95, ZINC) }
  K.tube([[X, 9.9, C], [X, 10.35, C], [X + .35, 10.75, C - .1], [X + 1.1, 10.8, C - .4], [X + 1.7, 10.4, C - .7], [X + 1.9, 8.6, C - .9], [X + 1.9, 5, C - 1.2]], .30, T, {sides: 12, kind: SHINY}); K.tube([[X + 1, 6.9, C], [X + 2.4, 6.7, C - .6], [X + 2.9, 5.6, C - 1.8], [X + 2.9, 4.6, C - 2.8]], .26, T, {sides: 12, kind: SHINY}); K.box(X - .5, 0, C - .5, X + .5, 2.2, C + .5, [.10, .22, .30])
}
function yard(K) {
  // The terracotta wall: shoulder high by the building, then low with pillars and black spiked rails.
  const lane = -938.6, T = TERRA, cap = T.map(v => v * .82), pillar = (x, z, h = 1.65) => { K.box(x - .19, -.3, z - .19, x + .19, h, z + .19, T, PAINTED); K.box(x - .23, h, z - .23, x + .23, h + .07, z + .23, cap) }
  const rails = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], n = Math.round(L / .125); for (const y of [1.02, 1.42]) { const p = at(0), q = at(1); K.tube([[p[0], y, p[1]], [q[0], y, q[1]]], .016, BLACK, {sides: 4, caps: false}) } for (let i = 1; i < n; i++) { const [x, z] = at(i / n); K.tube([[x, .94, z], [x, 1.5, z], [x, 1.62, z]], [.0095, .0095, .001], BLACK, {sides: 3, caps: false}) } }
  const low = (a, b, bays) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = .1; for (const s of [-1, 1]) K.wall([a[0] - uz * w * s, a[1] + ux * w * s], [b[0] - uz * w * s, b[1] + ux * w * s], -.3, .93, T, PAINTED); K.face([[a[0] - uz * w, .93, a[1] + ux * w], [b[0] - uz * w, .93, b[1] + ux * w], [b[0] + uz * w, .93, b[1] - ux * w], [a[0] + uz * w, .93, a[1] - ux * w]], cap); for (let k = 0; k <= bays; k++) pillar(a[0] + ux * L * k / bays, a[1] + uz * L * k / bays); for (let k = 0; k < bays; k++) rails([a[0] + ux * L * k / bays, a[1] + uz * L * k / bays], [a[0] + ux * L * (k + 1) / bays, a[1] + uz * L * (k + 1) / bays]) }
  K.box(lane, -.3, -753.3, lane + .2, 2.1, -750.4, T, PAINTED, cap, PLAIN); low([lane + .1, -750.3], [-939.2, -736.1], 6); low([-939.2, -736.1], [-935.6, -738.7], 1); low([-935.6, -738.7], [-928.2, -738.8], 3); low([-928.2, -738.8], [-927.6, -746], 3); low([-920.7, -739.2], [-920.7, -754], 6)
  for (const [a, b] of [[-927.9, -924.5], [-924.4, -921]]) { for (const y of [.35, 1.5]) K.box(a, y, -738.85, b, y + .05, -738.8, BLACK); for (let x = a; x <= b; x += .125) K.tube([[x, .1, -738.82], [x, 1.62, -738.82]], .010, BLACK, {sides: 3, caps: false}) }
  // The thin cypress inside the wall, clipped bushes at its foot.
  const y = K.o[1], C = [.050, .105, .040], G = [.075, .150, .040]; K.post(-937.2, -744.1, 0, 1, .09, [.13, .10, .08])
  K.bush(-937.2, -744.1, 6.7, t => .10 + .56 * Math.pow(Math.sin(Math.min(1, t * 1.05 + .06) * 3.0), .62) * (1 - t * .35), C, {seed: 4, sprays: 2400, leaf: .21, up: .86, y: .35, dark: .35})
  for (const [x, z, r, h, k] of [[-937.4, -741.6, .7, 1.1, 1], [-937.3, -746.4, .75, 1.3, 2], [-936.9, -739.4, .6, .9, 3], [-933.5, -740.2, .7, .85, 5], [-930.6, -740, .8, 1, 6], [-937.3, -748.7, .6, 1.2, 7]]) K.bush(x, z, h, t => r * Math.sqrt(Math.max(.02, 1 - (t * 1.15 - .25) ** 2)), G, {seed: k, sprays: 640, leaf: .13, up: .55, y: .05})
}
/** What lies flat on the lane: patches, tar, the gutter, a grate and a steel plate. */
function flat(F) {
  const lie = (x0, z0, x1, z1, tone, kind = STONE, lift = .006) => { F.map(0); const nx = Math.max(1, Math.round((x1 - x0) / 1)), nz = Math.max(1, Math.round((z1 - z0) / 1)), o = F.p.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; F.put([x, land(x, z) + lift, z], [0, 1, 0], tone, x, z, kind) } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i; F.i.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1) } }
  lie(-939.75, -800, -939.15, -755, [.235, .23, .215]); lie(FACE, -800, -942.75, OPEN[0], [.20, .195, .185]); lie(FACE, OPEN[1], -942.75, -745, [.20, .195, .185]); lie(FACE - .3, OPEN[0], -942.7, OPEN[1], [.33, .32, .30])
  for (const [a, b, c, d, t] of [[-942.3, -760.6, -940.5, -757.4, .078], [-941.4, -757.4, -940.3, -754.6, .098], [-942.4, -753.2, -941.1, -749.9, .086], [-941.9, -772.8, -940.2, -770.6, .084], [-942.6, -742, -940.4, -739.6, .098], [-944.6, -735.4, -941.9, -734.1, .09]]) lie(a, b, c, d, [t, t, t * 1.03])
  lie(-941.6, -767.6, -940.5, -766.9, [.045, .044, .042], PLAIN, .01); for (let k = 0; k < 12; k++) lie(-941.55 + k * .088, -767.55, -941.51 + k * .088, -766.95, [.075, .072, .068], PLAIN, .014)
  lie(-942.3, -775.4, -939.9, -773.5, [.13, .125, .12], PLAIN, .012); for (let j = 0; j < 14; j++) for (let i = 0; i < 17; i++) { const x = -942.2 + i * .14, z = -775.3 + j * .135; lie(x, z, x + ((i + j) % 2 ? .075 : .02), z + ((i + j) % 2 ? .02 : .075), [.24, .23, .22], PLAIN, .016) }
}
export default function filament({here, shade}) {
  const K = new Kit(), F = new Kit(), y = land(...FLOOR_AT), g = [data.centre[0], data.centre[1]]
  K.map(y); shed(K); room(K); things(K); neighbour(K); yard(K); flat(F)
  const solid = new THREE.Mesh(K.geometry(), kitMaterial()), paint = new THREE.Mesh(F.geometry(), paintMaterial()); here.add(solid, paint); shade.add(new THREE.Mesh(solid.geometry, flatDepth()))
  const x = -940.9 - g[0], z = -751 - g[1]
  return {crates: new THREE.Vector3(x, height(x, z), z), facing: 0, floor: y}
}
