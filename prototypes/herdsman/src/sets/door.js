// Stretch one: the lane, Pearson Way, Jon Sanders Drive with a car or two, the car park, the playground and first water.
// Kerbs, lines and furniture follow the satellite view and the street view. The road lines themselves come with the map.
import * as THREE from 'three'
import {data, height, pathDistance, random, smooth, trail} from '../world.js'
import {flatDepth} from '../bridge.js'
import {OUT, material} from '../light.js'
import {Solid, solidMaterial} from '../solid.js'
import filament from './filament.js'
import {GLASS, Kit, LEAF, LIT, PAINT, PLAIN, SHINY, STONE, aside, even, glows, kitMaterial, land, paintMaterial} from './kit.js'

const LANES = 7.2, WHITE = [.66, .66, .63], STEEL = [.33, .34, .35], POLE = [.21, .17, .125], BLACK = [.02, .02, .022], GLASSY = [.012, .014, .016], PINE = [.34, .255, .15], BLUE = [.03, .10, .36]
const [gx, gz] = [-950, -575]
/** From the map's metres to those of the stretch that is out: the way home borrows this street with a centre of its own. */
const rel = (x, z) => [x - data.centre[0], z - data.centre[1]]
/** The parts of a line where `keep` holds, so a kerb can stop at a driveway. */
function parts(line, keep) { const out = []; let run = null; for (const p of even(line, 1)) { if (keep(p.x, p.z)) (run ??= (out.push([]), out.at(-1))).push([p.x, p.z]); else run = null } return out.filter(r => r.length > 1) }

// ---------------------------------------------------------------- cars
/** A car in metres, nose along +x. Stations run nose to tail: [x, sill, belt, top, half width, half width of the top, glass over this and the next]. */
const SHAPES = {
  sedan: {wheels: [1.4, -1.36], r: .325, at: [[2.33, .42, .60, .64, .74, .62], [2.22, .24, .68, .74, .85, .74], [1.25, .21, .82, .91, .90, .78], [.92, .20, .87, .95, .905, .74, 1], [.14, .20, .91, 1.40, .91, .60, 2], [-.42, .20, .92, 1.44, .91, .60, 0], [-.50, .20, .92, 1.44, .91, .60, 2], [-1.12, .20, .93, 1.36, .905, .58, 1], [-1.72, .22, .94, 1.02, .89, .70], [-2.22, .28, .90, .98, .86, .72], [-2.33, .42, .74, .80, .78, .64]]},
  wagon: {wheels: [1.48, -1.38], r: .40, at: [[2.46, .55, .92, .98, .82, .70], [2.36, .36, 1.04, 1.10, .93, .80], [1.30, .34, 1.12, 1.20, .97, .84], [1.08, .34, 1.14, 1.22, .975, .80, 1], [.52, .34, 1.16, 1.84, .975, .68, 2], [-.26, .34, 1.17, 1.89, .975, .69, 0], [-.35, .34, 1.17, 1.89, .975, .69, 2], [-1.30, .34, 1.17, 1.88, .975, .69, 0], [-1.39, .34, 1.17, 1.88, .975, .69, 2], [-2.18, .36, 1.17, 1.84, .965, .68, 1], [-2.40, .40, 1.14, 1.20, .95, .82], [-2.46, .52, .96, 1.0, .88, .74]]},
  van: {wheels: [1.36, -1.34], r: .315, at: [[2.20, .40, .70, .76, .72, .58], [2.14, .30, .86, .93, .83, .72], [1.96, .23, .96, 1.03, .885, .80], [1.28, .21, 1.03, 1.12, .90, .81], [1.03, .21, 1.06, 1.17, .90, .78, 1], [.27, .21, 1.10, 1.74, .90, .69, 2], [-.36, .21, 1.12, 1.82, .90, .73, 0], [-.44, .21, 1.12, 1.82, .90, .73], [-1.96, .22, 1.12, 1.81, .895, .72], [-2.14, .26, 1.11, 1.78, .885, .70], [-2.20, .40, 1.08, 1.70, .86, .67]]},
  hatch: {wheels: [1.22, -1.24], r: .31, at: [[1.98, .42, .62, .66, .70, .58], [1.88, .24, .72, .78, .82, .70], [1.12, .21, .88, .98, .865, .74], [.88, .20, .92, 1.01, .87, .70, 1], [.12, .20, .95, 1.47, .875, .58, 2], [-.45, .20, .96, 1.51, .875, .58, 0], [-.53, .20, .96, 1.51, .875, .58, 2], [-1.35, .20, .97, 1.44, .87, .56, 1], [-1.86, .24, .96, 1.04, .84, .68], [-1.95, .40, .80, .86, .76, .60]]}
}
function car(K, kind, paint, on = false) {
  const {at, wheels, r} = SHAPES[kind], tint = [.15, .15, .155], n = at.length
  K.sheet(at.map(([x, lo, belt, top, w, wt]) => { const m = lo + (belt - lo) * .55; return [[-w * .93, lo], [-w, m], [-w * .985, belt], [-wt, top], [wt, top], [w * .985, belt], [w, m], [w * .93, lo]].map(([z, y]) => [x, y, z]) }), (i, j) => {
    const g = at[i][6]; if (j === 3) return g === 1 ? [GLASSY, GLASS] : [paint, SHINY]; if (j === 2 || j === 4) return g ? [GLASSY, GLASS] : [paint, SHINY]; return [paint, SHINY]
  })
  const [a, b] = [at[0], at[n - 1]]; for (const [s, e] of [[a, 1], [b, -1]]) { const [x, lo, belt, top, w, wt] = s, m = lo + (belt - lo) * .55; K.face([[x, lo, -w * .93], [x, m, -w], [x, belt, -w * .985], [x, top, -wt], [x, top, wt], [x, belt, w * .985], [x, m, w], [x, lo, w * .93]], paint, SHINY)
    for (const z of [-1, 1]) K.box(x - .10 * (e > 0 ? 1 : 0) - .02 * e, belt - .15, z * w * .62 - .15, x + .10 * (e > 0 ? 0 : 1) + .015 * e, belt - .01, z * w * .62 + .15, e > 0 ? on ? [9, 8.6, 7.6] : tint : on ? [1.3, .02, .012] : [.20, .012, .012], on ? LIT : SHINY); K.box(x - .03, lo - .02, -w * .8, x + .03, lo + .13, w * .8, BLACK); K.box(x + .012 * e - .005, m - .05, -.19, x + .012 * e + .005, m + .05, .19, WHITE) }
  for (const x of wheels) for (const z of [-1, 1]) { const w = at[3][4]; K.tube([[x, r, z * (w - .22)], [x, r, z * (w + .006)]], r * 1.17, [.012, .012, .013], {sides: 18}); K.tube([[x, r, z * (w - .2)], [x, r, z * (w + .015)]], r, [.028, .028, .030], {sides: 18}); K.tube([[x, r, z * (w - .1)], [x, r, z * (w + .02)]], r * .62, tint, {sides: 10, kind: SHINY}) }
  const under = at[3][1]; K.box(b[0] + .3, under - .05, -.7, a[0] - .3, under + .1, .7, BLACK); for (const z of [-1, 1]) K.box(at[3][0] - .24, at[3][2], z * (at[3][4] + .02) - .09, at[3][0] - .06, at[3][2] + .15, z * (at[3][4] + .02) + .09, paint, SHINY)
  return a[0]
}
/** What makes a van of it: pillars between the panes, a dark strip along the side, the lines of its doors, handles, lights and a grille. */
function trim(K, paint) {
  for (const s of [-1, 1]) {
    K.tube([[1.05, 1.13, s * .81], [.27, 1.735, s * .685], [-.38, 1.80, s * .72]], .030, paint, {sides: 6, kind: SHINY}); K.box(-.44, 1.10, s * .905 - .012, -.34, 1.5, s * .87 + .012, paint, SHINY)
    K.box(-1.02, .60, s * .902 - .008, 1.02, .655, s * .902 + .008, BLACK); K.box(-2.10, .60, s * .895 - .008, -1.70, .655, s * .895 + .008, BLACK); for (const [x, y] of [[1.0, 1.05], [-.40, 1.10], [-1.50, 1.10]]) K.box(x - .004, .30, s * .901 - .003, x + .004, y, s * .901 + .003, [.10, .10, .10]); for (const x of [-.24, -.56]) K.box(x - .075, .93, s * .905 - .014, x + .075, .957, s * .905 + .014, BLACK)
    K.face([[2.185, .72, s * .44], [2.10, .72, s * .80], [2.06, .90, s * .84], [2.155, .86, s * .46]], [.40, .41, .43], SHINY); K.box(-2.215, .72, s * .80 - .05, -2.17, 1.22, s * .80 + .05, [.26, .014, .012], SHINY)
  }
  K.box(2.15, .72, -.42, 2.20, .80, .42, BLACK); K.box(2.08, .28, -.80, 2.23, .50, .80, BLACK)
}
const parked = (K, x, z, deg, kind, paint) => { K.at(x, z, deg * Math.PI / 180); car(K, kind, paint); if (kind === 'van') trim(K, paint) }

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

function furniture(K, F, P, lamps) {
  // Street lights stand down the middle of the drive, each with one long arm.
  for (const [x, z] of P.lights) { K.at(x, z, 0); const y = land(x, z), T = [.30, .31, .32]; K.tube([[0, -.1, 0], [0, 5, 0], [0, 10.6, 0], [0, 11.15, .25], [0, 11.42, .95], [0, 11.5, 2.3]], [.105, .085, .06, .05, .045, .04], T, {sides: 8}); K.box(-.2, 0, -.2, .2, .06, .2, STEEL); K.box(-.13, 11.40, 2.15, .13, 11.58, 2.95, [.25, .25, .25]); K.box(-.10, 11.36, 2.3, .10, 11.41, 2.85, [11, 5.0, 1.35], LIT); lamps.push({at: [x - gx, y + 11.36, z - gz + 2.57], col: [.34, .165, .048], reach: 27, size: .6}) }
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
function agave(K, x, z, r, seed, tone = [.17, .235, .19]) {
  const R = random(seed); K.at(x, z, R() * 6); for (let k = 0; k < 24; k++) { const a = k * 2.4, e = 1.4 - k / 24 * 1.25, L = r * (.75 + R() * .4), c = Math.cos(a), s = Math.sin(a), p = t => [c * Math.cos(e) * L * t, .04 + Math.sin(e) * L * t - t * t * r * .10, s * Math.cos(e) * L * t], w = r * .085; const row = [0, .35, .75, 1].map(t => { const q = p(t), h = w * [.8, 1, .62, .03][Math.round(t * 3)]; return [[q[0] - s * h, q[1] + h * .5, q[2] + c * h], q, [q[0] + s * h, q[1] + h * .5, q[2] - c * h]] }); K.sheet(row, i => [tone.map(v => v * (.7 + i * .18)), LEAF]) }
}
function yard(K, F) { // the fenced car yard between the two roads
  const box = [[-918, -718.4], [-854.6, -719.2], [-850.2, -715.9], [-849.7, -701.7], [-918, -702.4], [-918, -718.4]]; K.map(0)
  for (const p of even(box, 3)) K.post(p.x, p.z, land(p.x, p.z) - .1, land(p.x, p.z) + 1.85, .03, STEEL, {sides: 6}); for (const o of [.12, 1.8]) K.tube(even(box, 3).map(p => [p.x, land(p.x, p.z) + o, p.z]), .02, STEEL, {sides: 4, caps: false})
  for (let x = -915; x < -853; x += 2.7) for (const [a, b] of [[-718, -713], [-707.6, -702.8]]) F.strip([[x, a], [x, b]], -.05, .05, .008, WHITE, PAINT)
  const Q = [[-913.7, -704.9, 90, 'hatch', [.24, .245, .25]], [-908.3, -704.8, 90, 'sedan', [.045, .05, .058]], [-900.2, -704.9, 90, 'wagon', [.42, .42, .41]], [-894.8, -715.6, -90, 'hatch', [.26, .025, .02]], [-884, -715.4, -90, 'sedan', [.30, .30, .295]], [-878.6, -704.9, 90, 'sedan', [.02, .036, .075]]]; for (const q of Q) parked(K, ...q)
}
/** Metres to the line you run, which also crosses paving, where `pathDistance` knows of no path. */
const offTrail = (x, z) => { let d = 1e9; for (let i = 0; i <= trail.length; i++) { const p = trail.at(i); d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)) } return d }
function park(K, F, P) { // the lake car park and the playground
  const lake = [[-924.8, -597.7], [-905, -603.9], [-880, -608.3], [-862, -612.7], [-852, -615.9]], land_ = [[-926.6, -612.6], [-861.6, -626.2]], R = random(77)
  // Pine logs on short stumps keep the cars off the grass, with a gap where the path goes through.
  for (const [l, side] of [[lake, 1], [land_, -1]]) for (const s of parts(l, (x, z) => Math.min(pathDistance(...rel(x, z)), offTrail(...rel(x, z))) > 1.6)) { const q = even(s, .5); for (let k = 0; k + 6 < q.length; k += 7) { const a = q[k], b = q[Math.min(q.length - 1, k + 6)], ya = land(a.x, a.z) + .30, yb = land(b.x, b.z) + .30; K.map(0); K.tube([[a.x, ya, a.z], [b.x, yb, b.z]], .10 + R() * .015, PINE.map(v => v * (.7 + R() * .4)), {sides: 9}); for (const p of [q[k + 1], q[k + 5]]) K.post(p.x, p.z, land(p.x, p.z) - .1, land(p.x, p.z) + .24, .085, PINE.map(v => v * .7), {sides: 8}) } }
  for (const [l, s] of [[lake, -1], [land_, 1]]) { const q = even(l, 2.6); for (let k = 1; k < q.length; k++) { const p = q[k], a = [p.x + p.rx * s * .5, p.z + p.rz * s * .5], b = [p.x + p.rx * s * 5.3, p.z + p.rz * s * 5.3]; F.strip([a, b], -.05, .05, .008, WHITE, PAINT) } }
  for (const p of even([[-926.8, -611.4], [-925.2, -598.6]], 1.6)) { K.map(0); K.post(p.x, p.z, land(p.x, p.z) - .1, land(p.x, p.z) + .78, .075, [.10, .085, .07], {sides: 10}) }
  for (const [x, z, t] of [[-898.6, -604.9, .3], [-873.4, -609.2, .2], [-840.2, -640, 1.4], [-912.6, -613.8, 3.4]]) { K.at(x, z, t); K.tube([[0, -.1, 0], [0, 2.1, 0]], .026, STEEL, {sides: 6}); K.box(-.2, 1.6, .02, .2, 2.05, .035, WHITE); K.box(-.17, 1.9, .036, .17, 2.02, .038, [.03, .16, .07]) }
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
  for (const [cx, w] of [[A, 0], [B, 1]]) { const rim = (r, t, c) => K.tube(Array.from({length: 33}, (_, k) => lean([cx[0] + Math.cos(k * .19635) * r, cx[1] + Math.sin(k * .19635) * r, 0])), t, c, {sides: 6, caps: false}); rim(.325, .019, BLACK); rim(.302, .010, STEEL); for (let k = 0; k < 14; k++) pipe(cx, [cx[0] + Math.cos(k * .4488) * .3, cx[1] + Math.sin(k * .4488) * .3, 0], .0016, STEEL) }
  pipe(C, H, .02); pipe(S, C); pipe(S, H, .016); pipe(A, C, .010); pipe(A, [-.17, .72, 0], .009); pipe(H, B, .014, BLACK); pipe(S, [-.24, .93, 0], .013, BLACK); pipe([.36, .78, 0], [.33, .93, 0], .014, BLACK); pipe([.33, .93, -.22], [.33, .93, .22], .012, BLACK); for (const s of [-1, 1]) K.tube([[.33, .93, .22 * s], [.46, .93, .215 * s], [.48, .86, .21 * s], [.42, .80, .21 * s]].map(lean), .013, BLACK, {sides: 6}); K.tube([[-.38, .95, 0], [-.24, .96, 0], [-.10, .945, 0]].map(lean), [.06, .05, .018], BLACK, {sides: 8}); K.tube([lean([-.06, .29, -.04]), lean([-.06, .29, .05])], .09, BLACK, {sides: 14}); pipe([-.06, .29, .06], [.04, .15, .06], .010, STEEL); pipe([-.06, .29, -.06], [-.16, .43, -.06], .010, STEEL)
}

// ---------------------------------------------------------------- traffic
/** Light thrown on the road ahead of a car. */
const beam = () => { const g = new THREE.PlaneGeometry(17, 7, 12, 4).rotateX(-Math.PI / 2).translate(10.8, .06, 0), m = new THREE.Mesh(g, material({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10, vertex: 'uniform vec3 at;out vec2 vQ;out vec3 vP;void main(){vQ=position.xz;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragment: 'in vec2 vQ;in vec3 vP;void main(){float d=vQ.x-2.;float a=0.;for(int i=0;i<2;i++){float z=vQ.y+(i==0?-.6:.6);a+=exp(-z*z/(.12+d*d*.022))*smoothstep(0.,2.5,d)*exp(-d*.17);}vec3 c=vec3(1.,.95,.84)*.10*a*smoothstep(3.5,2.,abs(vQ.y));outColor=vec4(film(c),0.);}'})); m.renderOrder = 4; return m }
class Traffic {
  constructor(here, line, kind, paint) {
    this.pts = even(line, 1); this.g = new THREE.Group(); const K = new Kit().loose(), nose = car(K, kind, paint, true), tail = SHAPES[kind].at.at(-1), w = tail[4] * .62, f = SHAPES[kind].at[0], b = K.geometry(); this.g.add(this.body = new THREE.Mesh(b, kitMaterial()))
    this.g.add(this.lamps = glows([[nose + .06, f[2] - .08, -f[4] * .62, 7, 6.6, 5.6, 1], [nose + .06, f[2] - .08, f[4] * .62, 7, 6.6, 5.6, 1]]), this.tails = glows([[tail[0] - .06, tail[2] - .08, -w, 2.2, .09, .05, .42], [tail[0] - .06, tail[2] - .08, w, 2.2, .09, .05, .42]]), this.beam = beam()); here.add(this.g); this.g.visible = false
  }
  place(s, eye) {
    const n = this.pts.length, i = Math.min(n - 2, Math.max(0, s | 0)), f = s - i, a = this.pts[i], b = this.pts[i + 1], x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, y = land(x, z), yaw = Math.atan2(-(b.z - a.z), b.x - a.x); this.g.position.set(x - gx, y, z - gz); this.g.rotation.set(0, yaw, 0)
    const ex = eye.x - this.g.position.x, ez = eye.z - this.g.position.z, front = (ex * Math.cos(yaw) - ez * Math.sin(yaw)) / (Math.hypot(ex, ez) || 1), k = smooth(0, 26, s) * smooth(n - 1, n - 34, s); this.lamps.visible = front > 0; this.tails.visible = front <= 0; this.lamps.material.uniforms.power.value = k * smooth(-.05, .85, front); this.tails.material.uniforms.power.value = k * smooth(.05, -.85, front); this.g.visible = s > 0 && s < n - 1; this.body.visible = k > .3; this.beam.visible = k > .5
  }
}
/** Two early cars, timed off the runner: one from the right on the near side, one from the left on the far side. Both give way to anybody on the road. */
class Crossing {
  constructor(here, {north, south}) {
    const at = (line, off) => aside(line, off), hit = (line, z0) => { for (let s = 0; s < trail.length; s += .25) { const [x, z] = trail.at(s); if (z + gz > z0(x + gx)) return s } return 0 }, zAt = (line, x) => { const p = even(line, 1); return p.reduce((b, q) => Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b).z }
    this.cars = [[at(north, -1.8), at(north, -LANES / 2), 'hatch', [.24, .245, .25], 6.4], [at(south, 1.8).reverse(), at(south, -LANES / 2), 'wagon', [.05, .055, .065], 6.4]].map(([lane, edge, kind, paint, short]) => { const kerb = hit(edge, x => zAt(edge, x)), [x, z] = trail.at(kerb + 3), T = new Traffic(here, lane, kind, paint); let best = 0, d = 1e9; T.pts.forEach((p, i) => { const e = Math.hypot(p.x - gx - x, p.z - gz - z); if (e < d) { d = e; best = i } }); return {T, kerb, cross: best, s: -1, v: 0, short} }); this.at = 0; this.pace = 3
  }
  update(dt, eye) {
    let best = this.at, d = 1e9; for (let s = Math.max(0, this.at - 12); s < Math.min(trail.length, this.at + 14); s += .5) { const [x, z] = trail.at(s), e = Math.hypot(x - eye.x, z - eye.z); if (e < d) { d = e; best = s } } if (d > 12) { for (let s = 0; s < trail.length; s += 2) { const [x, z] = trail.at(s), e = Math.hypot(x - eye.x, z - eye.z); if (e < d) { d = e; best = s } } }
    if (dt > 0 && dt < .5 && this.was) this.pace += (Math.min(6, Math.hypot(eye.x - this.was[0], eye.z - this.was[1]) / dt) - this.pace) * Math.min(1, dt * 1.5); this.was = [eye.x, eye.z]; this.at = best
    for (const c of this.cars) {
      const left = c.kerb - this.at
      const due = Math.max(.6, (left - c.short) / Math.max(1.6, this.pace)), fair = v => Math.min(20, Math.max(11, v)) // it goes by while the runner is still looking, in the space between the narrator, five metres ahead, and the first of the others
      if (left > 60 || left < -140) c.s = -1 // ready for the next time round
      else if (c.s < 0 && left < 40 && left > 12) { c.v = c.want = fair(c.cross / due); c.s = Math.max(1, c.cross - c.v * due) }
      if (c.s < c.cross && left > c.short + 3) c.want = fair((c.cross - c.s) / due)
      if (c.s < 0) { c.T.g.visible = false; continue }
      const gap = c.cross - c.s, onRoad = left < 2.2 && left > -LANES - 1.2, want = onRoad && gap > 2 && gap < 60 ? Math.min(c.want, Math.max(0, (gap - 6) * .55)) : c.want; c.v += Math.max(-9 * dt, Math.min(2.4 * dt, want - c.v)); c.s += c.v * dt; c.T.place(c.s, eye); if (c.s >= c.T.pts.length - 1) c.T.g.visible = false
    }
  }
}

export default function dress(stage) {
  const {here, shade} = stage, P = data.props, K = new Kit(), Q = new Kit(), F = new Kit(), lamps = [], lane = filament(stage)
  roads(K, F, P); furniture(K, F, P, lamps); yard(K, F); park(Q, F, P)
  palm(K, -958.2, -735.8, 7.4); for (let k = 0; k < 7; k++) agave(K, -920.4 + k * 1.6, -737.6 + k * .55 + (k % 2) * .5, .55 + (k * 7 % 4) * .1, k + 3); for (let k = 0; k < 5; k++) agave(K, -960.6 + k * 1.15, -734.2 + (k % 2) * .8, .5, k + 20)
  parked(K, -946.35, -742.75, 1, 'van', [.62, .62, .61]); parked(K, -952.9, -741.2, 4, 'sedan', [.03, .033, .038]); parked(K, -918.3, -714.6, 62, 'sedan', [.17, .175, .18]); parked(K, -914.9, -711.6, 55, 'hatch', [.02, .045, .10]); parked(Q, -871.4, -621.6, -101, 'wagon', [.20, .21, .20])
  bike(K, -942.62, -748.4, Math.PI / 2)
  const solid = [K, Q].map(k => new THREE.Mesh(k.geometry(), kitMaterial())), paint = new THREE.Mesh(F.geometry(), paintMaterial()); here.add(...solid, paint); for (const m of solid) shade.add(new THREE.Mesh(m.geometry, flatDepth()))
  // The flood lights at the corner of the shed, what spills out of the open door, and the light in the room for whoever stands there.
  lamps.push({at: [-942.7 - gx, lane.floor + 3.38, -744.85 - gz], col: [.94, .84, .71], reach: 10, size: .14}, {at: [-942.3 - gx, lane.floor + 2.0, -756.7 - gz], col: [1.2, .74, .38], reach: 7, size: 0}, {at: [-946.2 - gx, lane.floor + 3.4, -758.2 - gz], col: [1.5, 1.08, .68], reach: 6.5, size: 0})

  // A magpie sings from the end pillar of the terracotta wall; galahs feed on the mown verge past the drive.
  const feathers = solidMaterial(.14), add = (g, x, z, y, turn, k = 1) => { const m = new THREE.Mesh(g, feathers); m.position.set(x - gx, land(x, z) + y, z - gz); m.rotation.y = turn; m.scale.setScalar(k); here.add(m); return m }
  const mag = add(magpie(), -939.2, -736.1, 2.15, 2.5, 1.12), g = galah(), flock = [[-884.6, -661.4], [-883.5, -660.6], [-885.4, -659.9], [-886.5, -662.3], [-882.6, -662.2], [-884.1, -658.8]].map(([x, z], k) => ({m: add(g, x, z, 0, k * 2.2, 1.15), x: x - gx, z: z - gz, turn: k * 2.2, k})), cross = new Crossing(here, P)
  const v = (x, y, z) => { const p = new THREE.Vector3(x - gx, land(x, z) + y, z - gz); return () => p }
  return {
    lane, lamps, targets: [
      {id: 'magpie', name: 'Magpie', at: () => mag.position, range: 24, live: () => true},
      {id: 'bike', name: 'Somebody rode here', at: v(-942.6, .6, -748.4), range: 14, live: () => true},
      {id: 'galahs', name: 'Galahs', at: () => flock[0].m.position, range: 30, live: () => true}
    ],
    crossing: cross.cars.map(c => c.kerb), cars: cross.cars.map(c => c.T.g),
    update(t, dt, eye) {
      const sing = smooth(.35, .8, Math.sin(t * .7)); mag.rotation.set(-.32 * sing + Math.sin(t * 9) * .03 * sing, 2.5 + Math.round(Math.sin(t * .31) * 2) * .35, 0)
      for (const b of flock) { const q = Math.sin(t * (.9 + b.k * .13) + b.k * 1.7), peck = smooth(-.2, .35, q); b.m.rotation.set(peck * (.75 + .12 * Math.sin(t * 11 + b.k)), b.turn + Math.sin(t * .11 + b.k) * .8, 0, 'YXZ'); b.m.position.x = b.x + Math.sin(t * .07 + b.k * 2) * .5; b.m.position.z = b.z + Math.cos(t * .06 + b.k) * .5; b.m.position.y = height(b.m.position.x, b.m.position.z) }
      cross.update(dt, eye)
    }
  }
}
