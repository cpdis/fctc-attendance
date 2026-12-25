// The small real things beside the way between the places: benches, bins, posts, fences, boards, lamps. Where they stand and which way they
// face is in lap.things, from the survey. Each kind is made here once, by eye from the club's photographs and the street, out of the same parts
// as the sets. All of a kind that stand near each other are drawn together, by squares of the map, and each square is left out from afar.
import * as THREE from 'three'
import {floor, lap, onDeck, pathDistance, random} from '../world.js'
import {flatDepth} from '../bridge.js'
import {BULB, GLASS, Kit, PAINT, PLAIN, POLE, RIBS, SHINY, STONE, WOOD, even, kitMaterial, land} from './kit.js'
import {thingGround} from './places.js'
import {Solids} from './solids.js'

const PINE = [.25, .215, .17], GREY = [.30, .285, .255], SLAT = [.215, .135, .085], STEEL = [.33, .34, .35], DARK = [.045, .05, .05], GREEN = [.028, .062, .040], CONCRETE = [.36, .345, .31], WHITE = [.62, .62, .60], BLUE = [.02, .10, .32], ROOF = [.135, .175, .125], CREAM = [.55, .50, .40], BARK = [.205, .175, .145]
/** Metres outside a square of the map where the small things in it, and the tall ones, can no longer be told apart. */
const BLOCK = 96, NEAR = 150, FAR = 520
const has = (t, ...words) => { const s = `${t.kind} ${t.note ?? ''} ${t.look ?? ''}`.toLowerCase(); return words.some(w => s.includes(w)) }
const mix = (tone, k) => tone.map(v => v * k)

// Long pieces lie along x, because the grain of the wood runs that way.
const plank = (K, x0, x1, y, z, w, t, tone) => K.box(x0, y - t / 2, z - w / 2, x1, y + t / 2, z + w / 2, tone, WOOD, tone, WOOD)
/** A round pine post with a bevelled top, out of the ground at (x, z) of the frame. */
const post = (K, x, z, h, r, tone, down = .3) => K.tube([[x, -down, z], [x, h - r * .35, z], [x, h, z]], [r, r, r * .72], tone, {sides: 9, kind: POLE})
/** A slab of concrete that follows the ground by going into it. */
const pad = (K, w, d, top = .04, x = 0, z = 0) => K.box(x - w / 2, -.35, z - d / 2, x + w / 2, top, z + d / 2, CONCRETE, STONE, CONCRETE, STONE)

/** A piece of a rail from one place on the map to another, `at` metres above the ground of each. */
function between(K, a, b, at, w, t, tone, kind = WOOD) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), y0 = a[2] + at, y1 = b[2] + at, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; K.at(a[0], a[1], -Math.atan2(u[1], u[0]), 0)
  const q = (x, y, z) => [x, y + y0 + (y1 - y0) * x / l, z], f = (...c) => K.face(c, tone, kind), h = t / 2, d = w / 2; f(q(0, -h, d), q(l, -h, d), q(l, h, d), q(0, h, d)); f(q(0, -h, -d), q(l, -h, -d), q(l, h, -d), q(0, h, -d)); f(q(0, h, d), q(l, h, d), q(l, h, -d), q(0, h, -d)); f(q(0, -h, d), q(l, -h, d), q(l, -h, -d), q(0, -h, -d))
}
/** Places along a line on the map, `gap` metres apart, with the height of the ground at each. Every corner gets one. */
function stakes(path, gap) {
  const out = []; for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / gap)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; out.push([x, z, floor(x, z)]) } }
  return out
}
const line = t => t.path?.length > 1 ? t.path : null
/** A short stretch across the way a thing faces, for what has no line of its own. */
const across = (t, w) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [[t.at[0] - c * w / 2, t.at[1] - s * w / 2], [t.at[0] + c * w / 2, t.at[1] + s * w / 2]] }

/** What each kind looks like. In the frame +z is the way the front faces, +x is to the left of whoever sits there, and y counts from the ground. */
const KINDS = {
  bench(K, t, R) {
    const tone = mix(SLAT, .85 + R() * .4), wide = .9; pad(K, 2.3, .95, .03, 0, .02); const back = !has(t, 'backless', 'no back')
    for (const z of [.20, .085, -.03, -.145]) plank(K, -wide, wide, .45, z, .095, .036, tone)
    if (back) for (const [y, z] of [[.60, -.235], [.715, -.268], [.83, -.300]]) K.box(-wide, y - .046, z - .017, wide, y + .046, z + .017, tone, WOOD)
    for (const x of [-.66, .66]) { K.tube([[x, .03, .17], [x, .42, .19], [x, .425, -.17]], .022, DARK, {sides: 6}); K.tube([[x, .03, -.24], [x, .42, -.19], ...back ? [[x, .90, -.335]] : []], .022, DARK, {sides: 6}); if (back) K.tube([[x, .43, .16], [x, .64, .17], [x, .66, .02], [x, .665, -.25]], .018, DARK, {sides: 6}); K.box(x - .05, .03, -.29, x + .05, .042, .22, DARK) }
  },
  table(K, t, R) {
    const tone = mix(SLAT, .9 + R() * .35), wide = .95; pad(K, 2.9, 2.5, .04); for (let k = 0; k < 6; k++) plank(K, -wide, wide, .745, -.34 + k * .136, .118, .038, tone)
    for (const s of [-1, 1]) for (const z of [.62, .75]) plank(K, -wide, wide, .445, s * z, .118, .038, tone)
    for (const x of [-.62, .62]) { K.box(x - .035, .04, -.05, x + .035, .72, .05, DARK); K.box(x - .03, .66, -.38, x + .03, .725, .38, DARK); K.box(x - .03, .36, -.78, x + .03, .425, .78, DARK); for (const s of [-1, 1]) K.tube([[x, .04, s * .70], [x, .38, s * .68]], .024, DARK, {sides: 6}); K.box(x - .05, .04, -.74, x + .05, .055, .74, DARK) }
  },
  bin(K, t, R) {
    // A wheelie bin on a small slab, held to a steel post.
    const lid = has(t, 'yellow', 'recycl') ? [.52, .36, .02] : has(t, 'red') ? [.33, .03, .03] : mix(GREEN, 1.25), body = GREEN, ring = (k, h, d = 0) => [[-.255, -.30], [.255, -.30], [.255, .30], [-.255, .30]].map(([a, b]) => [a * k, h, b * k + d]), rows = [ring(.78, .07, .02), ring(.97, .86), ring(1.04, .87), ring(1.04, .95)]
    pad(K, 1.0, 1.0, .03); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) K.face([rows[j][i], rows[j][(i + 1) % 4], rows[j + 1][(i + 1) % 4], rows[j + 1][i]], body)
    K.sheet([-1, -.6, 0, .6, 1].map(u => [[u * .275, .955, .335], [u * .28, 1.0 - Math.abs(u) ** 6 * .02, .31], [u * .28, 1.055 - Math.abs(u) ** 6 * .03, 0], [u * .27, 1.03, -.28], [u * .26, .98, -.34]]), () => [lid]); for (const s of [-1, 1]) K.face([[s * .275, .955, .335], [s * .28, .98, .31], [s * .28, 1.02, 0], [s * .27, 1.0, -.28], [s * .27, .94, -.31]], lid)
    for (const s of [-1, 1]) K.tube([[s * .19, .11, -.27], [s * .25, .11, -.27]], .10, DARK, {sides: 12}); K.tube([[-.22, .94, -.37], [.22, .94, -.37]], .016, body, {sides: 6}); K.tube([[.42, -.2, -.22], [.42, 1.12, -.22]], .034, STEEL, {sides: 8}); K.tube([[.42, .78, -.22], [.20, .78, -.36], [-.20, .78, -.36]], .010, STEEL, {sides: 4, caps: false})
  },
  bollard(K, t, R) {
    if (has(t, 'steel', 'metal', 'yellow')) { const tone = has(t, 'yellow') ? [.62, .43, .03] : STEEL, one = () => K.tube([[0, -.2, 0], [0, 1.0, 0], [0, 1.03, 0]], [.057, .057, .03], tone, {sides: 12}); if (!line(t)) return one(); for (const [x, z, y] of stakes(t.path, 1.6)) { K.at(x, z, 0, y); one() } return }
    const one = (x, z, y) => { if (pathDistance(x, z) < .5 && line(t)) return; K.at(x, z, R() * 6, y); post(K, 0, 0, .82 + R() * .1, .078, mix(PINE, .75 + R() * .5)) }; if (line(t)) for (const p of stakes(t.path, 1.7)) one(...p); else one(...t.at, land(...t.at))
  },
  fence(K, t, R) {
    const P = line(t) ?? across(t, 6)
    if (has(t, 'chain', 'mesh', 'wire', 'cyclone')) { // wire on thin steel posts: the wires fade out before they would glitter
      const h = has(t, 'low') ? 1.05 : has(t, 'high', 'tall') ? 2.4 : 1.6, S = stakes(P, 2.8), farm = has(t, 'farm', 'strand') || h < 1.2; for (const [x, z, y] of S) { K.at(x, z, 0, y); farm ? post(K, 0, 0, h + .1, .06, mix(GREY, .8 + R() * .4)) : K.tube([[0, -.2, 0], [0, h + .04, 0]], .024, STEEL, {sides: 6}) }
      K.map(0); for (let i = 1; i < S.length; i++) { const [a, b] = [S[i - 1], S[i]], at = (p, e) => [p[0], p[2] + e, p[1]]; for (let e = farm ? .3 : .08; e <= h + .01; e += farm ? (h - .3) / 3 : (h - .08) / 9) K.tube([at(a, e), at(b, e)], farm ? .004 : .003, STEEL, {sides: 3, caps: false}); if (!farm) { K.tube([at(a, h), at(b, h)], .019, STEEL, {sides: 5, caps: false}); const n = 9; for (let k = 0; k < n; k++) { const p = f => a.map((v, j) => v + (b[j] - v) * f); K.tube([at(p(k / n), .06), at(p((k + 1) / n), h)], .0028, STEEL, {sides: 3, caps: false}); K.tube([at(p(k / n), h), at(p((k + 1) / n), .06)], .0028, STEEL, {sides: 3, caps: false}) } } }
      return
    }
    if (has(t, 'colorbond', 'sheet', 'panel', 'wall', 'brick', 'limestone')) { const h = has(t, 'low') ? .9 : 1.8, tone = has(t, 'brick') ? [.24, .12, .085] : has(t, 'limestone', 'stone') ? [.50, .45, .35] : CREAM, kind = has(t, 'brick') ? 2 : has(t, 'limestone', 'stone') ? STONE : RIBS; for (const [i, b] of stakes(P, 2.4).entries()) if (i) { const a = stakes(P, 2.4)[i - 1], y = Math.min(a[2], b[2]); K.map(y); K.wall([a[0], a[1]], [b[0], b[1]], -.3, h, tone, kind) } return }
    if (has(t, 'pool', 'picket', 'steel', 'metal', 'bar')) { const h = 1.25, S = stakes(P, 2.4), tone = has(t, 'white') ? WHITE : DARK; for (const [x, z, y] of S) { K.at(x, z, 0, y); K.box(-.025, -.2, -.025, .025, h + .05, .025, tone) } for (let i = 1; i < S.length; i++) { for (const e of [.12, h - .08]) between(K, S[i - 1], S[i], e, .03, .035, tone, PLAIN); K.map(0); const n = 18; for (let k = 1; k < n; k++) { const p = S[i - 1].map((v, j) => v + (S[i][j] - v) * k / n); K.tube([[p[0], p[2] + .1, p[1]], [p[0], p[2] + h, p[1]]], .008, tone, {sides: 3, caps: false}) } } return }
    const S = stakes(P, 2.5), white = has(t, 'white'), tone = k => mix(white ? WHITE : GREY, k), h = 1.12, rails = has(t, 'one rail') ? [.92] : has(t, 'three') ? [.40, .72, 1.02] : [.52, .97]
    for (const [x, z, y] of S) { K.at(x, z, R() * .1, y); post(K, 0, 0, h + R() * .05, .068, tone(.8 + R() * .4)) } for (let i = 1; i < S.length; i++) for (const e of rails) between(K, S[i - 1], S[i], e + (R() - .5) * .03, .045, .11, tone(.82 + R() * .36))
  },
  rail(K, t, R) {
    const S = stakes(line(t) ?? across(t, 4), 1.9); if (has(t, 'steel', 'metal', 'pipe')) { for (const [x, z, y] of S) { K.at(x, z, 0, y); K.tube([[0, -.2, 0], [0, 1.0, 0]], .024, STEEL, {sides: 8}) } K.map(0); for (const e of [.55, 1.0]) K.tube(S.map(p => [p[0], p[2] + e, p[1]]), .024, STEEL, {sides: 8}); return }
    for (const [i, [x, z, y]] of S.entries()) { const [a, b] = [S[Math.max(0, i - 1)], S[Math.min(S.length - 1, i + 1)]]; K.at(x, z, -Math.atan2(b[1] - a[1], b[0] - a[0]), y); K.box(-.047, -.4, -.047, .047, 1.0, .047, mix(GREY, .8 + R() * .3), POLE, mix(GREY, 1.1), WOOD) }
    for (let i = 1; i < S.length; i++) { between(K, S[i - 1], S[i], 1.02, .14, .042, mix(GREY, .95 + R() * .25)); between(K, S[i - 1], S[i], .55, .042, .115, mix(GREY, .85 + R() * .25)) }
  },
  board(K, t, R) {
    if (has(t, 'small', 'arrow', 'marker', 'post', 'street', 'way')) { K.tube([[0, -.2, 0], [0, 2.0, 0]], .026, STEEL, {sides: 7}); K.box(-.20, 1.52, .024, .20, 1.98, .036, has(t, 'arrow', 'way') ? [.03, .14, .07] : WHITE); K.box(-.165, 1.82, .037, .165, 1.94, .038, [.03, .16, .07]); return }
    // A picture of the lake under a clear face, between two dark posts. From where you run no word on it can be read, so none is made up.
    const lean = has(t, 'table', 'tilt', 'lectern'), W = has(t, 'large', 'big', 'map') ? .95 : .62
    if (lean) { for (const x of [-W * .7, W * .7]) K.box(x - .03, -.25, -.03, x + .03, .84, .03, DARK); const r = (a, v, o = 0) => [a, .78 + v * .34 + o, .25 - v * .52 + o * .6], q = (a0, a1, v0, v1, tone, o, kind = PLAIN) => K.face([r(a0, v0, o), r(a1, v0, o), r(a1, v1, o), r(a0, v1, o)], tone, kind); q(-W, W, 0, 1, DARK, 0); q(-W + .03, W - .03, .04, .96, [.30, .36, .26], .012, SHINY); q(-W * .8, W * .1, .2, .75, [.10, .22, .28], .014, SHINY); q(W * .25, W * .85, .25, .8, [.45, .43, .34], .014, SHINY); q(-W + .03, W - .03, .86, .96, GREEN, .015, SHINY); return }
    for (const x of [-W - .05, W + .05]) K.box(x - .05, -.3, -.05, x + .05, 2.02, .05, mix(PINE, .7), POLE); K.box(-W, .82, -.03, W, 1.86, .03, DARK); K.box(-W + .04, .86, .03, W - .04, 1.82, .036, [.40, .42, .33], SHINY); K.box(-W + .04, 1.66, .036, W - .04, 1.82, .040, GREEN, SHINY); K.box(-W * .82, 1.0, .036, W * .15, 1.56, .040, [.11, .23, .29], SHINY); for (let k = 0; k < 6; k++) K.box(W * .28, 1.53 - k * .085, .036, W * (.84 - (k * 5 % 3) * .06), 1.555 - k * .085, .040, [.10, .11, .09])
  },
  shelter(K, t, R) {
    // Four steel posts, a low hipped roof of ribbed sheets, a slab, and a table in the middle.
    const a = has(t, 'large', 'big') ? 3.0 : 2.1, h = 2.35, e = a + .45, top = h + e * .42; pad(K, a * 2 + .5, a * 2 + .5, .05); for (const x of [-a, a]) for (const z of [-a, a]) { K.box(x - .05, 0, z - .05, x + .05, h, z + .05, DARK); K.tube([[x, h - .5, z], [x - Math.sign(x) * .5, h, z]], .02, DARK, {sides: 4}) }
    const c = [[-e, h, e], [e, h, e], [e, h, -e], [-e, h, -e]]; c.forEach((p, i) => { const q = c[(i + 1) % 4]; K.face([p, q, [0, top, 0]], ROOF, RIBS); K.tube([p, [0, top, 0]], .05, mix(ROOF, .8), {sides: 6}); K.box(Math.min(p[0], q[0]) - .03, h - .13, Math.min(p[2], q[2]) - .03, Math.max(p[0], q[0]) + .03, h + .03, Math.max(p[2], q[2]) + .03, mix(ROOF, .7)) }); KINDS.table(K, {...t, note: ''}, R)
  },
  log(K, t, R) {
    const P = line(t), tone = mix(BARK, .8 + R() * .5), r = has(t, 'small') ? .13 : has(t, 'big', 'large') ? .34 : .21, L = P ?? across(t, 2.2 + R() * 1.6), S = even(L, .9), one = (S, r) => { K.map(0); K.tube(S.map((p, i) => [p.x, land(p.x, p.z) + r * .82 + Math.sin(i * 2.1 + r * 9) * .015, p.z]), S.map((_, i) => r * (1.06 - i / S.length * .22 + Math.sin(i * 1.7) * .03)), tone, {sides: 10, kind: POLE}); for (const [e, q] of [[0, S[0]], [1, S.at(-1)]]) { const b = S[e ? S.length - 2 : 1], l = Math.hypot(q.x - b.x, q.z - b.z), k = r * (e ? .80 : 1.0), y = land(q.x, q.z) + r * .82; K.face(Array.from({length: 10}, (_, j) => { const w = j * .6283, o = Math.cos(w) * k; return [q.x + (q.x - b.x) / l * .004 + q.rx * o, y + Math.sin(w) * k, q.z + (q.z - b.z) / l * .004 + q.rz * o] }), [.30, .24, .165]) } }
    if (P && has(t, 'edge', 'row', 'logs')) for (let k = 0; k + 1 < S.length; k += 4) one(S.slice(k, Math.min(S.length, k + 4)), r * .8); else one(S, r)
  },
  gate(K, t, R) {
    const w = has(t, 'wide', 'double', 'vehicle') ? 4.2 : has(t, 'small', 'chicane', 'pedestrian') ? 1.3 : 3.4, P = line(t), W = P ? Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) : w, tone = has(t, 'yellow') ? [.60, .42, .03] : has(t, 'white') ? WHITE : STEEL; if (P) K.at((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, -Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]))
    for (const s of [-1, 1]) K.tube([[s * (W / 2 + .1), -.4, 0], [s * (W / 2 + .1), 1.3, 0], [s * (W / 2 + .1), 1.34, 0]], [.075, .075, .05], has(t, 'timber') ? PINE : tone, {sides: 10, kind: has(t, 'timber') ? POLE : PLAIN})
    if (has(t, 'boom', 'bar')) { K.tube([[-W / 2 - .1, .92, 0], [W / 2 + .1, .92, 0]], .045, tone, {sides: 8}); return } K.tube([[-W / 2, .2, 0], [-W / 2, 1.15, 0], [W / 2, 1.15, 0], [W / 2, .2, 0], [-W / 2, .2, 0]], .022, tone, {sides: 6}); for (const y of [.40, .60, .85]) K.tube([[-W / 2, y, 0], [W / 2, y, 0]], .012, tone, {sides: 5}); for (const x of [-W / 6, W / 6]) K.tube([[x, .2, 0], [x, 1.15, 0]], .014, tone, {sides: 5})
  },
  footbridge(K, t, R) {
    const P = line(t) ?? across({...t, turn: t.turn + 90}, 4), a = P[0], b = P.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), y = Math.max(land(...a), land(...b)) + .06, w = 1.6; K.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, y) // here z runs along the bridge, so that its boards lie along x
    for (let z = -l / 2 + .07; z < l / 2; z += .145) plank(K, -w / 2, w / 2, -.02 + (R() - .5) * .006, z, .136, .04, mix(GREY, .85 + R() * .4)); for (const s of [-1, 1]) K.box(s * (w / 2 - .12) - .05, -.26, -l / 2, s * (w / 2 - .12) + .05, -.045, l / 2, mix(GREY, .6), WOOD)
    const n = Math.max(1, Math.round(l / 1.9)); for (const s of [-1, 1]) { const x = s * (w / 2 + .05); for (let k = 0; k <= n; k++) K.box(x - .045, -.35, -l / 2 + l * k / n - .045, x + .045, 1.0, -l / 2 + l * k / n + .045, mix(GREY, .9), POLE); K.box(x - .07, 1.0, -l / 2 - .06, x + .07, 1.042, l / 2 + .06, mix(GREY, 1.15), WOOD); K.box(x - .02, .48, -l / 2, x + .02, .6, l / 2, GREY, WOOD) }
  },
  culvert(K, t, R) {
    const W = has(t, 'large', 'big', 'box') ? 1.9 : 1.2, r = W * .27, y = -.10; K.box(-W, -.9, -.14, W, .28, .06, CONCRETE, STONE); for (const s of [-1, 1]) K.face([[s * W, .28, .06], [s * W, -.9, .06], [s * (W + .7), -.9, 1.0], [s * (W + .7), -.15, 1.0]], mix(CONCRETE, .92), STONE)
    const c = (k, d) => Array.from({length: 18}, (_, i) => [Math.cos(i * .349) * k, y - r + Math.sin(i * .349) * k, d]); K.face(c(r * 1.18, .066), mix(CONCRETE, 1.1), STONE); K.face(c(r, .070), [.008, .009, .008])
  },
  lamp(K, t, R) {
    if (has(t, 'street', 'road', 'tall')) { K.tube([[0, -.1, 0], [0, 4.5, 0], [0, 9.0, 0], [0, 9.6, .35], [0, 9.8, 1.9]], [.095, .075, .055, .045, .04], [.30, .31, .32], {sides: 8}); K.box(-.13, 9.70, 1.75, .13, 9.86, 2.5, [.25, .26, .27]); K.face([[-.10, 9.695, 1.85], [.10, 9.695, 1.85], [.10, 9.695, 2.4], [-.10, 9.695, 2.4]], [3.4, 3.0, 2.2], BULB); return [0, 9.6, 2.1] }
    K.tube([[0, -.1, 0], [0, .5, 0], [0, 4.2, 0]], [.07, .05, .042], DARK, {sides: 9}); K.box(-.17, 0, -.17, .17, .05, .17, CONCRETE, STONE); K.tube([[0, 4.2, 0], [0, 4.24, 0], [0, 4.30, 0], [0, 4.34, 0]], [.05, .23, .24, .06], DARK, {sides: 14}); K.tube([[0, 4.12, 0], [0, 4.215, 0]], [.10, .15], [2.6, 2.3, 1.7], {sides: 12, kind: BULB}); return [0, 4.1, 0]
  },
  pole(K, t, R) {
    const S = line(t) ?? [t.at], h = 9.6, turn = i => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)]; return S.length > 1 ? -Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.PI - t.turn * Math.PI / 180 }, wires = [-1.05, -.4, .4, 1.05]
    S.forEach(([x, z], i) => { K.at(x, z, turn(i)); K.tube([[0, -.2, 0], [0, h * .5, 0], [0, h, 0]], [.165, .14, .11], [.15, .125, .10], {sides: 10, kind: POLE}); K.box(-.05, h - .42, -1.2, .05, h - .30, 1.2, [.12, .10, .08]); for (const o of wires) K.tube([[0, h - .3, o], [0, h - .16, o]], .03, [.30, .22, .16], {sides: 6}) })
    for (let i = 1; i < S.length; i++) { const p = (j, o) => { const [x, z] = S[j], a = turn(j); return [x + Math.sin(a) * o, land(x, z) + h - .16, z + Math.cos(a) * o] }; K.map(0); for (const o of wires) K.wire(p(i - 1, o), p(i, o), .7) }
  },
  playground(K, t, R) {
    const Y = [.58, .40, .04]; K.box(-6, -.3, -4.6, 6, .02, 4.6, [.40, .34, .25], STONE, [.42, .36, .26], STONE); for (const [x0, z0, x1, z1] of [[-6.1, -4.7, 6.1, -4.55], [-6.1, 4.55, 6.1, 4.7], [-6.1, -4.7, -5.95, 4.7], [5.95, -4.7, 6.1, 4.7]]) K.box(x0, -.3, z0, x1, .14, z1, PINE, WOOD)
    const deck = (x, z, y) => { K.box(x - .65, y - .06, z - .65, x + .65, y, z + .65, DARK); for (const a of [-.65, .65]) for (const b of [-.65, .65]) K.tube([[x + a, -.1, z + b], [x + a, y + 1.6, z + b]], .05, BLUE, {sides: 9}) }; deck(-2.6, -1.4, 1.3); deck(-.4, -1.4, 1.0); const c = [[-3.5, -2.3], [-1.7, -2.3], [-1.7, -.5], [-3.5, -.5]]; c.forEach((p, i) => { const q = c[(i + 1) % 4]; K.face([[p[0], 2.9, p[1]], [q[0], 2.9, q[1]], [-2.6, 3.5, -1.4]], [.36, .05, .04]) })
    K.box(-1.95, 1.0, -1.75, -1.05, 1.06, -1.05, DARK); for (const [x0, z0, x1, z1, y] of [[-3.25, -2.05, -1.95, -2.05, 1.3], [-1.05, -2.05, .25, -2.05, 1], [.25, -2.05, .25, -.75, 1], [-1.95, -1.75, -1.05, -1.75, 1.1], [-1.95, -1.05, -1.05, -1.05, 1.1]]) for (const h of [.35, .62, .9]) K.tube([[x0, y + h, z0], [x1, y + h, z1]], .02, BLUE, {sides: 5})
    K.sheet(Array.from({length: 11}, (_, k) => { const f = k / 10, z = -.75 + f * 2.6, y = 1.3 * (1 - f) ** 1.15 + .22 * Math.min(1, f * 1.4); return [-.3, -.24, -.22, .22, .24, .3].map((x, j) => [-2.6 + x, y + [.18, .18, .02, .02, .18, .18][j], z]) }), () => [Y, SHINY])
    for (const s of [2.1, 5.3]) for (const z of [-1.1, 1.1]) K.tube([[s, -.1, z], [s, 2.35, 0]], .045, BLUE, {sides: 8}); K.tube([[2.0, 2.35, 0], [5.4, 2.35, 0]], .045, BLUE, {sides: 8}); for (const x of [3.0, 4.4]) { for (const s of [-.23, .23]) K.tube([[x + s, 2.35, 0], [x + s, .5, 0]], .006, STEEL, {sides: 3, caps: false}); K.box(x - .25, .46, -.08, x + .25, .50, .08, DARK) }
  },
  exercise(K, t, R) {
    const Y = has(t, 'blue') ? BLUE : has(t, 'green') ? mix(GREEN, 1.8) : [.42, .44, .45]; pad(K, 3.6, 2.6, .03); K.box(-1.7, .03, -1.2, 1.7, .045, 1.2, [.11, .105, .10], STONE)
    for (const x of [-1.2, 0]) K.tube([[x, 0, -.6], [x, 2.35, -.6], [x, 2.39, -.6]], [.05, .05, .03], Y, {sides: 10}); K.tube([[-1.2, 2.2, -.6], [0, 2.2, -.6]], .018, STEEL, {sides: 7}); for (const z of [-.05, .55]) { for (const x of [.55, 1.35]) K.tube([[x, 0, z], [x, 1.08, z]], .035, Y, {sides: 8}); K.tube([[.45, 1.1, z], [1.45, 1.1, z]], .021, STEEL, {sides: 7}) }
    K.box(-1.35, .36, .25, .05, .41, .62, SLAT, WOOD); for (const x of [-1.2, -.1]) K.tube([[x, 0, .43], [x, .36, .43]], .04, Y, {sides: 8}); K.tube([[-1.32, .55, .26], [-1.32, .55, .61]], .02, STEEL, {sides: 6}); K.tube([[-1.32, .36, .43], [-1.32, .55, .43]], .02, STEEL, {sides: 6})
  },
  fountain(K) { pad(K, 1.1, 1.1, .03); K.box(-.13, 0, -.13, .13, .86, .13, mix(STEEL, .9), SHINY); K.tube([[0, .86, .04], [0, .90, .04], [0, .93, .04]], [.13, .19, .17], mix(STEEL, 1.1), {sides: 14, kind: SHINY}); K.tube([[0, .92, -.08], [0, 1.02, -.07], [0, 1.03, .0]], .012, STEEL, {sides: 6}) },
  rack(K) { pad(K, 2.6, .9, .02); for (const x of [-.8, 0, .8]) K.tube([[x, 0, -.32], [x, .72, -.32], [x, .86, -.18], [x, .86, .18], [x, .72, .32], [x, 0, .32]], .024, STEEL, {sides: 8}) }
}
/** Other words the survey may use. The first that a kind starts with, or holds, wins. */
const WORDS = [['seat', 'bench'], ['bench', 'bench'], ['picnic', 'table'], ['table', 'table'], ['bin', 'bin'], ['bollard', 'bollard'], ['posts', 'bollard'], ['handrail', 'rail'], ['guard', 'rail'], ['rail', 'rail'], ['fence', 'fence'], ['wall', 'fence'], ['board', 'board'], ['sign', 'board'], ['shelter', 'shelter'], ['gazebo', 'shelter'], ['log', 'log'], ['gate', 'gate'], ['footbridge', 'footbridge'], ['bridge', 'footbridge'], ['culvert', 'culvert'], ['headwall', 'culvert'], ['outfall', 'culvert'], ['lamp', 'lamp'], ['light', 'lamp'], ['playground', 'playground'], ['play', 'playground'], ['exercise', 'exercise'], ['fitness', 'exercise'], ['gym', 'exercise'], ['fountain', 'fountain'], ['tap', 'fountain'], ['rack', 'rack'], ['bike', 'rack'], ['pole', 'pole'], ['post', 'bollard']]
export const kindOf = word => { const w = String(word).toLowerCase(); return KINDS[w] ? w : WORDS.find(([a]) => w.includes(a))?.[1] ?? null }
const TALL = new Set(['lamp', 'pole', 'shelter']), LONG = new Set(['fence', 'rail', 'log', 'gate', 'bollard'])

export async function along(stage) {
  const all = lap.things ?? [], out = {count: 0, left: [], ms: null, lists() {}, solid: () => null}; let work = 0; if (!all.length) return out
  let t0 = performance.now(); await thingGround(stage.W); const wait = performance.now() - t0; t0 = performance.now()
  const blocks = new Map(), walls = new Solids(), built = [stage.bridge, stage.hide, stage.sets, stage.town].filter(p => p?.solid), taken = (x, z) => built.some(p => p.solid(x, z, .55)), look = kitMaterial(), dark = flatDepth()
  for (const [n, t] of all.entries()) {
    const kind = kindOf(t.kind); if (!kind) { out.left.push([t.kind, 'nothing is made for this kind']); continue } if (t.made || t.built) continue // some are part of a place already
    const pts = line(t) ?? [t.at], mid = pts[pts.length >> 1], turn = Math.PI - (t.turn ?? 0) * Math.PI / 180
    // What stands in one of the places has been built there. Nothing small stands on the way itself.
    if (pts.filter(p => taken(...p)).length * 2 > pts.length || kind !== 'footbridge' && onDeck(...mid, .3, .3) || kind === 'footbridge' && onDeck(...mid, 1, 1)) { out.left.push([t.kind, 'stands there already', t.at]); continue }
    if (!LONG.has(kind) && !['footbridge', 'culvert'].includes(kind) && pathDistance(...t.at) < .25) { out.left.push([t.kind, 'on the way', t.at]); continue }
    const tall = TALL.has(kind) || kind === 'fence' && !t.near, key = [Math.floor(mid[0] / BLOCK), Math.floor(mid[1] / BLOCK), +tall].join(), b = blocks.get(key) ?? blocks.set(key, {K: new Kit(), far: tall ? FAR : NEAR}).get(key), {K} = b
    K.at(...t.at, turn); const bulb = KINDS[kind](K, {turn: 0, ...t}, random(n * 31 + 7)); out.count++
    if (bulb) { K.at(...t.at, turn); const [x, y, z] = bulb, c = Math.cos(turn), s = Math.sin(turn); stage.lamps.push({at: [t.at[0] + x * c + z * s, land(...t.at) + y, t.at[1] - x * s + z * c], col: [1.0, .86, .62], reach: 9, size: .16, glow: true}) }
    if (performance.now() - t0 > 24) { work += performance.now() - t0; await stage.step(); t0 = performance.now() }
  }
  out.blocks = []; const box = new THREE.Box3(); for (const {K, far} of blocks.values()) if (!K.empty) {
    const g = K.geometry(), m = new THREE.Mesh(g, look), s = new THREE.Mesh(g, dark); m.layers.enable(stage.mirror); stage.scene.add(m); stage.shade.add(s); walls.fill(g); g.computeBoundingBox(); g.computeBoundingSphere(); box.copy(g.boundingBox); out.blocks.push({m, far, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z})
    if (performance.now() - t0 > 24) { work += performance.now() - t0; await stage.step(); t0 = performance.now() }
  }
  out.ms = {along: [Math.round(work + performance.now() - t0), Math.round(wait)]}; out.solid = (x, z, r) => walls.hit(x, z, r)
  out.lists = ({position: {x, z}}) => { for (const b of out.blocks) b.m.visible = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < b.far }
  return out
}
