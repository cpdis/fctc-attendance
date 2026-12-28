// The small real things beside the way between the places: benches, bins, posts, fences, boards, lamps. Where they stand and which way they
// face is in lap.things, from the survey. Each kind is made here once, by eye from the club's photographs and the street, out of the same parts
// as the sets. All of a kind that stand near each other are drawn together, by squares of the map, and each square is left out from afar.
import * as THREE from 'three'
import {floor, lap, paving, pathDistance, random, sides, trail} from '../world.js'
import {flatDepth} from '../bridge.js'
import {BRICK, BULB, GLASS, Kit, PAINT, PLAIN, POLE, RIBS, SHINY, STONE, WOOD, even, kitMaterial, land, paintMaterial} from './kit.js'
import {thingGround} from './places.js'
import {Solids} from './solids.js'

const GALV = [.36, .37, .38], BRICKS = [.27, .105, .066], ORANGE = [.40, .135, .062], LIME = [.52, .47, .37], PINE = [.25, .215, .17], GREY = [.30, .285, .255], SLAT = [.215, .135, .085], STEEL = [.33, .34, .35], DARK = [.045, .05, .05], GREEN = [.028, .062, .040], CONCRETE = [.36, .345, .31], WHITE = [.62, .62, .60], BLUE = [.02, .10, .32], ROOF = [.135, .175, .125], BARK = [.205, .175, .145]
/** Metres outside a square of the map where the small things in it, and the tall ones, can no longer be told apart. */
const BLOCK = 96, NEAR = 150, FAR = 520
/** A size from the note, in metres: `size(t, 'high', .8)` reads "60 cm high" as .6. */
const size = (t, word, other) => { const m = new RegExp(`([\\d.]+) (cm|m) ${word}`).exec(t.note); return m ? m[1] * (m[2] === 'cm' ? .01 : 1) : other }
const has = (t, ...words) => { const s = `${t.kind} ${t.note}`.toLowerCase(); return words.some(w => s.includes(w)) }
const mix = (tone, k) => tone.map(v => v * k)

// Long pieces lie along x, because the grain of the wood runs that way.
const plank = (K, x0, x1, y, z, w, t, tone) => K.box(x0, y - t / 2, z - w / 2, x1, y + t / 2, z + w / 2, tone, WOOD, tone, WOOD)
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

/** A place on the photographs is true to a metre or so. What would reach over the way is moved off it, by a little more than a metre at most. */
const aside = ([x, z], room) => { const e = .5; for (let k = 0; k < 6; k++) { const d = pathDistance(x, z); if (d >= room) break; const gx = pathDistance(x + e, z) - pathDistance(x - e, z), gz = pathDistance(x, z + e) - pathDistance(x, z - e), l = Math.hypot(gx, gz); if (l < .1) break; const step = Math.min(.25, room - d + .02); x += gx / l * step; z += gz / l * step } return [x, z] }
/** The parts of a line that keep clear of every way, so that an old fence is open where a path goes through it. */
const apart = P => {
  const out = []; let run = null, last = null; const end = () => { if (last) run.push(last); if (run?.length > 1) out.push(run); run = last = null }
  for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) {
    const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; if (pathDistance(...p) < 1.1) { end(); continue }
    if (!run) run = [p]; else if (k === n) { run.push(p); last = null } else last = p
  } }
  end(); return out
}

/** What each kind looks like. In the frame +z is the way the front faces, +x is to the left of whoever sits there, and y counts from the ground. */
const KINDS = {
  bench(K, t, R) {
    const tone = mix(has(t, 'blue') ? [.20, .235, .27] : has(t, 'dark') ? [.115, .085, .062] : SLAT, .85 + R() * .4), wide = .9; pad(K, 2.3, .95, .03, 0, .02)
    for (const z of [.20, .085, -.03, -.145]) plank(K, -wide, wide, .45, z, .095, .036, tone)
    for (const [y, z] of [[.60, -.235], [.715, -.268], [.83, -.300]]) K.box(-wide, y - .046, z - .017, wide, y + .046, z + .017, tone, WOOD)
    for (const x of [-.66, .66]) { K.tube([[x, .03, .17], [x, .42, .19], [x, .425, -.17]], .022, DARK, {sides: 6}); K.tube([[x, .03, -.24], [x, .42, -.19], [x, .90, -.335]], .022, DARK, {sides: 6}); K.tube([[x, .43, .16], [x, .64, .17], [x, .66, .02], [x, .665, -.25]], .018, DARK, {sides: 6}); K.box(x - .05, .03, -.29, x + .05, .042, .22, DARK) }
  },
  table(K, t, R) {
    if (has(t, 'concrete')) { // cast in one piece each: a long top and two benches, on slabs set on edge
      const W = 1.15, C = mix(CONCRETE, .92); pad(K, 2.9, 2.3, .03); K.box(-W, .68, -.40, W, .76, .40, C, STONE); for (const x of [-.72, .72]) K.box(x - .06, 0, -.28, x + .06, .68, .28, mix(C, .9), STONE); for (const s of [-1, 1]) { K.box(-W, .39, s * .72 - .17, W, .46, s * .72 + .17, C, STONE); for (const x of [-.72, .72]) K.box(x - .06, 0, s * .72 - .12, x + .06, .39, s * .72 + .12, mix(C, .9), STONE) } return
    }
    const tone = mix([.33, .335, .33], .9 + R() * .3), wide = .95; pad(K, 2.9, 2.5, .04); for (let k = 0; k < 6; k++) plank(K, -wide, wide, .745, -.34 + k * .136, .118, .038, tone)
    for (const s of [-1, 1]) for (const z of [.62, .75]) plank(K, -wide, wide, .445, s * z, .118, .038, tone)
    for (const x of [-.62, .62]) { K.box(x - .035, .04, -.05, x + .035, .72, .05, DARK); K.box(x - .03, .66, -.38, x + .03, .725, .38, DARK); K.box(x - .03, .36, -.78, x + .03, .425, .78, DARK); for (const s of [-1, 1]) K.tube([[x, .04, s * .70], [x, .38, s * .68]], .024, DARK, {sides: 6}); K.box(x - .05, .04, -.74, x + .05, .055, .74, DARK) }
  },
  bin(K, t) {
    // A wheelie bin on a small slab, held to a steel post.
    const lid = has(t, 'red lid') ? [.33, .035, .03] : mix(GREEN, 1.25), body = GREEN, ring = (k, h, d = 0) => [[-.255, -.30], [.255, -.30], [.255, .30], [-.255, .30]].map(([a, b]) => [a * k, h, b * k + d]), rows = [ring(.78, .07, .02), ring(.97, .86), ring(1.04, .87), ring(1.04, .95)]
    pad(K, 1.0, 1.0, .03); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) K.face([rows[j][i], rows[j][(i + 1) % 4], rows[j + 1][(i + 1) % 4], rows[j + 1][i]], body)
    K.sheet([-1, -.6, 0, .6, 1].map(u => [[u * .275, .955, .335], [u * .28, 1.0 - Math.abs(u) ** 6 * .02, .31], [u * .28, 1.055 - Math.abs(u) ** 6 * .03, 0], [u * .27, 1.03, -.28], [u * .26, .98, -.34]]), () => [lid]); for (const s of [-1, 1]) K.face([[s * .275, .955, .335], [s * .28, .98, .31], [s * .28, 1.02, 0], [s * .27, 1.0, -.28], [s * .27, .94, -.31]], lid)
    for (const s of [-1, 1]) K.tube([[s * .19, .11, -.27], [s * .25, .11, -.27]], .10, DARK, {sides: 12}); K.tube([[-.22, .94, -.37], [.22, .94, -.37]], .016, body, {sides: 6}); K.tube([[.42, -.2, -.22], [.42, 1.12, -.22]], .034, STEEL, {sides: 8}); K.tube([[.42, .78, -.22], [.20, .78, -.36], [-.20, .78, -.36]], .010, STEEL, {sides: 4, caps: false})
  },
  bollard(K, t, R) { // short posts that keep cars off the grass: round or squat and square, each a little off its line
    const h = size(t, 'high', .5), square = has(t, 'square'), r = size(t, 'thick', size(t, 'wide', .16)) / 2, lean = has(t, 'leaning') ? .09 : .02, base = square ? [.15, .12, .095] : has(t, 'nearly black') ? [.070, .062, .054] : has(t, 'grey-brown') ? [.150, .130, .108] : has(t, 'yellow') ? [.60, .42, .03] : PINE, pale = has(t, 'bleached') ? [.40, .37, .32] : has(t, 'dark tops') ? [.10, .085, .07] : null
    const one = (x, z, y) => {
      const tone = mix(base, .75 + R() * .5), H = h * (.94 + R() * .12), a = (R() - .5) * 2 * lean, b = (R() - .5) * 2 * lean, top = pale ? mix(pale, .85 + R() * .3) : mix(tone, 1.15); K.at(x, z, R() * (square ? .3 : 6), y); const at = (u, e, v) => [u + a * e, e, v + b * e]
      if (square) { const q = [[-r, -r], [r, -r], [r, r], [-r, r]]; q.forEach((p, i) => { const n = q[(i + 1) % 4]; K.face([at(p[0], -.25, p[1]), at(n[0], -.25, n[1]), at(n[0], H, n[1]), at(p[0], H, p[1])], tone, POLE); K.face([at(p[0], H, p[1]), at(n[0], H, n[1]), at(n[0] * .82, H + .025, n[1] * .82), at(p[0] * .82, H + .025, p[1] * .82)], top, WOOD) }); K.face(q.map(p => at(p[0] * .82, H + .025, p[1] * .82)), top, WOOD) }
      else { K.tube([at(0, -.25, 0), at(0, H - .02, 0), at(0, H, 0)], [r, r, r * .86], tone, {sides: 9, kind: POLE, caps: false}); K.face(Array.from({length: 9}, (_, i) => at(Math.cos(i * .698) * r * .86, H, Math.sin(i * .698) * r * .86)), top, WOOD) }
    }
    if (!line(t)) return one(...t.at, land(...t.at)); for (const p of stakes(t.path, t.step)) if (pathDistance(p[0], p[1]) > 1) one(...p)
  },
  fence(K, t, R) {
    const P = t.path, h = size(t, 'high'), up = (x, z, y) => K.at(x, z, 0, y), at = (p, e) => [p[0], p[2] + e, p[1]], part = (a, b, f) => a.map((v, j) => v + (b[j] - v) * f)
    if (has(t, 'palisade')) { // flat pales with a spike on each, on two rails. Every pale is a thin round one, which fades with distance where a flat one would glitter
      const S = stakes(P, 2.75), tone = [.022, .052, .034]; for (const p of S) { up(...p); K.box(-.05, -.3, -.03, .05, h - .15, .03, tone) }
      for (let i = 1; i < S.length; i++) { const [a, b] = [S[i - 1], S[i]]; for (const e of [.35, h - .35]) between(K, a, b, e, .045, .045, tone, PLAIN); K.map(0); for (let k = 0; k < 20; k++) { const p = part(a, b, (k + .5) / 20); K.tube([at(p, .08), at(p, h - .12), at(p, h)], [.034, .034, .008], tone, {sides: 3, caps: false}) } } return
    }
    if (has(t, 'pier')) { // brick piers on a low footing, with steel bars between
      const S = stakes(P, 3), H = 1.7, foot = .32; for (const [x, z, y] of S) { up(x, z, y); K.box(-.2, -.3, -.2, .2, H, .2, ORANGE, BRICK); K.box(-.235, H, -.235, .235, H + .06, .235, mix(ORANGE, 1.1), STONE) }
      for (let i = 1; i < S.length; i++) { const [a, b] = [S[i - 1], S[i]]; between(K, a, b, foot / 2 - .15, .22, foot + .3, ORANGE, BRICK); for (const e of [foot + .10, H - .16]) between(K, a, b, e, .035, .035, DARK, PLAIN); K.map(0); for (let k = 1; k < 24; k++) { const p = part(a, b, k / 24); K.tube([at(p, foot + .06), at(p, H - .08)], .010, DARK, {sides: 3, caps: false}) } } return
    }
    if (has(t, 'sheet')) { const S = stakes(P, 2.4), tone = [.42, .43, .42]; for (const p of S) { up(...p); K.box(-.03, -.2, -.03, .03, 1.83, .03, mix(tone, .85)) } for (let i = 1; i < S.length; i++) { K.map(Math.min(S[i - 1][2], S[i][2])); K.wall(S[i - 1].slice(0, 2), S[i].slice(0, 2), -.1, 1.8, tone, RIBS); between(K, S[i - 1], S[i], 1.81, .05, .05, mix(tone, .9), PLAIN) } return }
    if (has(t, 'log rail')) { // one round rail near the ground, in lengths with a gap to step through
      const S = even(P, 3), tone = mix(PINE, .85); K.map(0); for (let i = 0; i + 2 < S.length; i += 2) { const q = [S[i], S[i + 1], S[i + 2]], e = i + 4 < S.length ? .78 : 1, [a, m, b] = q.map(p => [p.x, land(p.x, p.z) + .40, p.z]), end = m.map((v, j) => v + (b[j] - v) * e); for (const p of [a, m, end]) K.tube([[p[0], p[1] - .7, p[2]], [p[0], p[1] - .04, p[2]]], .075, tone, {sides: 8, kind: POLE}); K.tube([a, m, end], .085, mix(tone, .9 + R() * .3), {sides: 9, kind: POLE}) } return
    }
    // Of wire: thin steel pickets with slack wires, some of them gone.
    const gone = has(t, 'gone') ? .55 : 0, S = stakes(P, 4.3), n = has(t, 'mesh') ? 7 : 3; for (const [x, z, y] of S) { K.at(x, z, R() * 6, y); const a = (R() - .5) * .10; K.tube([[0, -.2, 0], [a * h, h, a * .6]], .016, [.05, .048, .046], {sides: 5}) }
    K.map(0); for (let i = 1; i < S.length; i++) for (let k = 0; k < n; k++) if (R() >= gone) { const e = h * (k + 1) / (n + .15), sag = gone ? .16 + R() * .3 : .05 + R() * .07; K.tube(Array.from({length: 6}, (_, j) => { const f = j / 5, p = part(S[i - 1], S[i], f); return [p[0], p[2] + Math.max(.03, e - sag * 4 * f * (1 - f)), p[1]] }), .0022, [.10, .085, .075], {sides: 3, caps: false}) }
  },
  wall(K, t) { const S = stakes(t.path, 3), tone = BRICKS; for (const [x, z, y] of S) { K.at(x, z, 0, y); K.box(-.19, -.3, -.19, .19, 1.2, .19, tone, BRICK); K.box(-.22, 1.2, -.22, .22, 1.26, .22, mix(tone, .9), STONE) } for (let i = 1; i < S.length; i++) { between(K, S[i - 1], S[i], .28, .23, 1.16, tone, BRICK); between(K, S[i - 1], S[i], .885, .27, .05, mix(tone, .9), STONE) } },
  kerb(K, t) { K.strip(t.path, -.08, .08, .022, mix(CONCRETE, 1.1), STONE) },
  rail(K, t) { // one bent pipe with bands of paint, so that nobody rides across the corner
    const w = size(t, 'long') / 2, H = size(t, 'high'), q = [[-w, -.2], [-w, H * .5], [-w, H - .22], [-w + .07, H - .07], [-w + .22, H], [-w * .33, H], [w * .33, H], [w - .22, H], [w - .07, H - .07], [w, H - .22], [w, H * .5], [w, -.2]]; for (let i = 1; i < q.length; i++) K.tube([[...q[i - 1], 0], [...q[i], 0]], .038, [1, 2, 4, 6, 10].includes(i) ? [.60, .42, .03] : [.42, .035, .03], {sides: 9, caps: false})
  },
  sign(K, t) {
    if (has(t, 'slab')) { // a leaning slab of rusted steel, with a green plate for those who come the other way
      const w = .3, H = 1.1, l = .14, g = (a, y, z) => [a, y, z - y * l], RUST = [.16, .068, .032]; for (const z of [-.02, .02]) K.face([g(-w, -.15, z), g(w, -.15, z), g(w, H, z), g(-w, H, z)], RUST, STONE); for (const a of [-w, w]) K.face([g(a, -.15, -.02), g(a, -.15, .02), g(a, H, .02), g(a, H, -.02)], RUST); K.face([g(-w, H, -.02), g(w, H, -.02), g(w, H, .02), g(-w, H, .02)], RUST)
      K.face([g(-w + .05, .58, .026), g(w - .05, .58, .026), g(w - .05, H - .06, .026), g(-w + .05, H - .06, .026)], [.33, .50, .05], SHINY); return
    }
    if (has(t, 'square sign', 'grey plate')) { K.tube([[0, -.2, 0], [0, 2.4, 0], [0, 2.42, 0]], [.03, .03, .012], GALV, {sides: 8}); K.box(-.225, 1.93, .032, .225, 2.38, .036, WHITE, PLAIN); K.box(-.225, 1.93, .030, .225, 2.38, .0315, GALV, SHINY); for (const y of [2.03, 2.28]) K.box(-.05, y - .015, -.034, .05, y + .015, .03, GALV); return }
    // A picture of the lake under a clear face, between two dark posts. From where you run no word on it can be read, so none is made up.
    const W = .95; for (const x of [-W - .05, W + .05]) K.box(x - .05, -.3, -.05, x + .05, 2.02, .05, mix(PINE, .7), POLE); K.box(-W, .82, -.03, W, 1.86, .03, DARK); K.box(-W + .04, .86, .03, W - .04, 1.82, .036, [.40, .42, .33], SHINY); K.box(-W + .04, 1.66, .036, W - .04, 1.82, .040, GREEN, SHINY); K.box(-W * .82, 1.0, .036, W * .15, 1.56, .040, [.11, .23, .29], SHINY); for (let k = 0; k < 6; k++) K.box(W * .28, 1.53 - k * .085, .036, W * (.84 - (k * 5 % 3) * .06), 1.555 - k * .085, .040, [.10, .11, .09])
  },
  shelter(K, t) {
    // A gable of ribbed steel on six posts, with a low rail between some of them, and a concrete floor.
    const [, long, deep] = /([\d.]+) x ([\d.]+) m/.exec(t.note), W = long / 2, D = deep / 2, h = 2.1, x = W - .35, z = D - .3, top = h + D * .42, PAINTED_ = [.024, .062, .040], TIN = has(t, 'green roof') ? ROOF : [.20, .175, .15]; pad(K, W * 2 + .3, D * 2 + .3, .05); K.box(-W, -.7, -D, W, 0, D, CONCRETE, STONE)
    for (const a of [-x, 0, x]) { for (const b of [-z, z]) { K.box(a - .045, 0, b - .045, a + .045, h + .02, b + .045, PAINTED_); K.tube([[a, h - .42, b], [a, h + .05, b - Math.sign(b) * .42]], .02, PAINTED_, {sides: 4}) } K.tube([[a, h + .04, -z], [a, top - .10, 0], [a, h + .04, z]], .035, PAINTED_, {sides: 4}); K.tube([[a, h + .02, -z], [a, h + .02, z]], .03, PAINTED_, {sides: 4}) }
    for (const s of [-1, 1]) { for (const o of [0, -.02]) K.face([[-W, h - .05 + o, s * D], [W, h - .05 + o, s * D], [W, top + o, 0], [-W, top + o, 0]], mix(TIN, o ? .55 : 1), RIBS); K.box(-W, h - .15, s * D - (s < 0 ? .03 : 0), W, h - .02, s * D + (s > 0 ? .03 : 0), mix(TIN, .7)); K.face([[s * W, h - .05, -D], [s * W, h - .05, D], [s * W, top, 0]], mix(TIN, .8), RIBS) } K.tube([[-W, top + .01, 0], [W, top + .01, 0]], .06, mix(TIN, .85), {sides: 6})
    for (const [a, b, c, d] of [[-x, -z, 0, -z], [0, -z, x, -z], [-x, -z, -x, z], [x, -z, x, z]]) for (const y of [.48, .86]) K.tube([[a, y, b], [c, y, d]], .022, PAINTED_, {sides: 6}); for (const s of [-1, 1]) K.box(-x + .15, .42, s * (z - .28) - .16, x - .15, .465, s * (z - .28) + .16, GREY, WOOD); for (const s of [-1, 1]) for (const a of [-x + .4, 0, x - .4]) K.box(a - .04, .05, s * (z - .28) - .12, a + .04, .42, s * (z - .28) + .12, PAINTED_)
  },
  rock(K, t, R) {
    const lump = (x, z, w, h, d, seed) => { // a block with its corners knocked off: few faces, each flat, none of them square
      const Q = random(seed), a0 = Q() * 6, tone = mix(LIME, .62 + Q() * .3), rows = [[-.25, 1], [.35 + Q() * .2, 1.04], [.80 + Q() * .1, .90], [1, .60 + Q() * .15]].map(([y, k], i) => Array.from({length: 7}, (_, j) => { const a = a0 + (j + (Q() - .5) * .5) / 7 * 6.2832, f = k / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), .78) * (.88 + Q() * .16); return [x + Math.cos(a) * w / 2 * f, h * (y + (i ? (Q() - .5) * .14 : 0)), z + Math.sin(a) * d / 2 * f] }))
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const k = (j + 1) % 7, t = mix(tone, .92 + Q() * .16); K.face([rows[i][j], rows[i][k], rows[i + 1][k]], t, STONE); K.face([rows[i][j], rows[i + 1][k], rows[i + 1][j]], t, STONE) } const top = [x, h * (1.02 + Q() * .06), z]; for (let j = 0; j < 7; j++) K.face([rows[3][j], rows[3][(j + 1) % 7], top], mix(tone, 1.05), STONE) }
    if (has(t, 'blocks')) for (let k = 0; k < 4; k++) lump((k - 1.5) * .82 + (R() - .5) * .2, (R() - .5) * .35, .62 + R() * .25, .24 + R() * .14, .45 + R() * .2, k * 7 + 3); else lump(0, 0, 1.05, .62, .85, 11)
  },
  log(K, t, R) {
    // A sawn stump, or several from one foot: sides of bark that flare into the ground, and rings on the pale top.
    if (has(t, 'stump')) {
      const two = has(t, 'two'), stump = (x, z, H, r) => { const tone = mix(two ? [.30, .285, .26] : BARK, .85 + R() * .3), bend = (R() - .5) * .16, n = 12, ring = (y, k) => Array.from({length: n}, (_, j) => { const a = j / n * 6.2832, q = r * k * (1 + Math.sin(a * 3 + H * 9) * .06 + Math.sin(a * 5 + 1) * .04); return [x + Math.cos(a) * q + bend * y, y, z + Math.sin(a) * q] }); const rows = [ring(-.2, 1.5), ring(.06, 1.25), ring(.22, 1.04), ring(H * .6 + .1, .97), ring(H, .95)]; K.sheet(rows, () => [tone, POLE], {ring: true}); K.face(rows.at(-1), has(t, 'pale') || two ? [.42, .345, .235] : [.27, .215, .15], STONE) }
      if (two) { stump(-.28, 0, 2.5, .19); stump(.30, .12, 1.2, .17) } else stump(0, 0, has(t, '90 cm high') ? .9 : .45, .3); return
    }
    if (has(t, 'heap')) { for (let k = 0; k < 16; k++) { const a = R() * 3.14, l = .35 + R() * .8, x = (R() - .5) * 1.5, z = (R() - .5) * .9, y = .04 + R() * .16 * (1 - Math.abs(x)), c = Math.cos(a) * l / 2, s = Math.sin(a) * l / 2, r = .03 + R() * .05; K.tube([[x - c, y, z - s], [x + c, y + (R() - .4) * .12, z + s]], r, k % 3 ? mix([.29, .215, .14], .7 + R() * .5) : mix(BARK, .8), {sides: 5, kind: POLE}) } return }
    if (has(t, 'squared')) { const L = 2, y = Math.max(land(...t.at), -.02) - land(...t.at); K.box(-L, y - .05, -.09, L, y + .11, .09, mix(GREY, .85), WOOD); return }
    const P = line(t), lift = has(t, 'raised') ? .13 : 0, tone = mix(has(t, 'reddish') ? [.27, .165, .105] : lift ? [.135, .118, .098] : BARK, .8 + R() * .5), r = has(t, 'big', 'fallen trunk') ? .27 : .21, L = P ?? across(t, has(t, 'fallen trunk') ? 5 : 2.2 + R() * 1.6), S = even(L, .9), one = (S, r) => { K.map(0); if (lift) for (const p of [S[0], S.at(-2)]) K.tube([[p.x, land(p.x, p.z) - .1, p.z], [p.x, land(p.x, p.z) + lift + r * .6, p.z]], .09, tone, {sides: 7, kind: POLE, caps: false}); K.tube(S.map((p, i) => [p.x, land(p.x, p.z) + lift + r * .82 + Math.sin(i * 2.1 + r * 9) * .015, p.z]), S.map((_, i) => r * (1.06 - i / S.length * .22 + Math.sin(i * 1.7) * .03)), tone, {sides: 10, kind: POLE}); for (const [e, q] of [[0, S[0]], [1, S.at(-1)]]) { const b = S[e ? S.length - 2 : 1], l = Math.hypot(q.x - b.x, q.z - b.z), k = r * (e ? .80 : 1.0), y = land(q.x, q.z) + lift + r * .82; K.face(Array.from({length: 10}, (_, j) => { const w = j * .6283, o = Math.cos(w) * k; return [q.x + (q.x - b.x) / l * .004 + q.rx * o, y + Math.sin(w) * k, q.z + (q.z - b.z) / l * .004 + q.rz * o] }), [.30, .24, .165]) } }
    if (has(t, 'logs')) for (let k = 0; k + 1 < S.length; k += 4) one(S.slice(k, Math.min(S.length, k + 4)), r * .8); else one(S, r)
  },
  footbridge(K, t) { // the red path itself runs over the drain, between two beams, with a pipe rail along each side
    const {points: [a, b], width, y} = lap.decks.find(d => d.kind === 'red'), l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = width / 2; K.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, y) // here z runs along the bridge
    K.box(-w, -.16, -l / 2, w, 0, l / 2, [.125, .078, .070], STONE); for (const s of [-1, 1]) { K.box(s * w - .06, -.34, -l / 2 - .1, s * w + .06, .05, l / 2 + .1, mix(CONCRETE, .8), STONE); K.box(-w - .2, -1.3, s * l / 2 - .22, w + .2, -.17, s * l / 2 + .22, mix(CONCRETE, .75), STONE) }
    const n = 6, x = w + .02, at = (s, h, z) => [s * x, h, z]; for (const s of [-1, 1]) { for (let k = 0; k <= n; k++) { const z = (k / n - .5) * (l - .3); K.tube([at(s, -.2, z), at(s, 1.1, z)], .024, GALV, {sides: 8}) } for (const h of [.58, 1.1]) K.tube([at(s, h, -l / 2 + .15), at(s, h, l / 2 - .15)], .024, GALV, {sides: 8}) }
  },
  culvert(K) {
    const W = 1.9, r = W * .27, y = -.10; K.box(-W, -.9, -.14, W, .28, .06, CONCRETE, STONE); for (const s of [-1, 1]) K.face([[s * W, .28, .06], [s * W, -.9, .06], [s * (W + .7), -.9, 1.0], [s * (W + .7), -.15, 1.0]], mix(CONCRETE, .92), STONE)
    const c = (k, d) => Array.from({length: 18}, (_, i) => [Math.cos(i * .349) * k, y - r + Math.sin(i * .349) * k, d]); K.face(c(r * 1.18, .066), mix(CONCRETE, 1.1), STONE); K.face(c(r, .070), [.008, .009, .008])
  },
  lamp(K, t) {
    // A street light: a tapered pole with one arm toward the road.
    const h = +/(\d+) m\b/.exec(t.note)[1], arm = has(t, 'curved') ? [[0, h - .9, 0], [0, h - .35, .16], [0, h - .06, .62], [0, h, 1.5]] : [[0, h - .5, 0], [0, h - .12, .10], [0, h, .5], [0, +h + .10, 2.2]], [, y, z] = arm.at(-1)
    K.box(-.18, -.1, -.18, .18, .04, .18, CONCRETE, STONE); K.tube([[0, 0, 0], [0, h * .5, 0], arm[0]], [.095, .075, .055], GALV, {sides: 10}); K.tube(arm, [.055, .048, .042, .036], GALV, {sides: 7}); K.box(-.12, y - .05, z - .1, .12, y + .07, z + .55, mix(GALV, .75)); K.face([[-.09, y - .056, z], [.09, y - .056, z], [.09, y - .056, z + .48], [-.09, y - .056, z + .48]], [3.4, 3.0, 2.2], BULB); return [0, y - .1, z + .25]
  },
  bays(K, t, R, F) { // the white lines of a car park, from its edge into it, but not over the beds that break the row
    for (let i = 1; i < t.path.length; i++) { const [p, q] = [t.path[i - 1], t.path[i]], w = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / w, (q[1] - p[1]) / w], s = t.slant ?? 0, n = Math.round(w / t.step)
      for (let k = i > 1 ? 1 : 0; k <= n; k++) { const at = d => [p[0] + u[0] * (w * k / n + s * d) - u[1] * t.deep * d, p[1] + u[1] * (w * k / n + s * d) + u[0] * t.deep * d]; if ([.08, .5, .95].every(d => paving(...at(d)) < -.1)) F.strip([at(.04), at(1)], -.05, .05, .008, WHITE, PAINT) } }
  },
  gate(K) { // of steel pipe, in two leaves between three posts, with a small white notice on each
    for (const x of [-2.7, 0, 2.7]) K.tube([[x, -.3, 0], [x, 1.2, 0], [x, 1.22, 0]], [.05, .05, .01], GALV, {sides: 9}); for (const s of [-1, 1]) { const at = (f, y) => [s * (.12 + f * 2.46), y, 0]; for (const y of [.35, .72, 1.08]) K.tube([at(0, y), at(1, y)], .022, GALV, {sides: 7}); for (const f of [0, .5, 1]) K.tube([at(f, .35), at(f, 1.08)], .022, GALV, {sides: 7}); K.box(s * 1.35 - .3, .74, .025, s * 1.35 + .3, 1.06, .03, WHITE) }
  },
  clubhouse(K) {
    // The pony club's house: brick on one floor under a low roof of cream sheets, hipped at both ends with a small gable let into each hip. The roof runs on over a veranda on the
    // side to the south and a deeper one to the paddock, on round timber posts. +z is the side to the path and +x the south end, measured from above and on Street View.
    const L = 11.3, D = 7.55, E = 2.35, T = 3.95, TAN = [.285, .150, .100], CREAM = [.62, .57, .43], POLES = [.20, .175, .145], x0 = .75 - L, x1 = L - 2, z0 = 4.2 - D, z1 = D - .75, h = z => E + (T - E) * (1 - z / D), g = 1.7, m = L - D // the ridge ends m from the middle, and each small gable stands where the roof is g from it
    K.box(-L + .3, -1.4, -D + .3, L - .3, .06, D - .3, CONCRETE, STONE); const pane = [.035, .045, .05], opening = (a, b, y0, y1, place, door) => { const [p, q, r, s] = [[a, y0], [b, y0], [b, y1], [a, y1]].map(([u, y]) => place(u, y, -.08)); K.face([p, q, r, s], door ? WHITE : pane, door ? PLAIN : GLASS); for (const [u0, u1, v0, v1] of [[a, b, y0 - .04, y0], [a, b, y1 - .04, y1], [a, a + .04, y0, y1], [b - .04, b, y0, y1], ...door || b - a < 1 ? [] : [[(a + b) / 2 - .02, (a + b) / 2 + .02, y0, y1]]]) K.face([place(u0, v0, -.05), place(u1, v0, -.05), place(u1, v1, -.05), place(u0, v1, -.05)], door ? TAN : [.30, .29, .27]) }
    const south = [[2.35, 3.2, 1.35, 1.95], [5.7, 6.55, .06, 2.1, 1], [8.45, 10.1, .95, 2.0]], west = [[1.8, 2.7, 1.4, 1.95], [3.4, 4.3, 1.4, 1.95], [9.2, 10.1, 1.4, 1.95], [13.4, 15.0, 1.0, 1.95]], east = [[2, 4, .95, 2.0], [6.4, 7.3, .06, 2.1, 1], [10, 12.4, .95, 2.0], [15.6, 16.5, .06, 2.1, 1]]
    K.wall([x1, z1], [x1, z0], 0, E + .3, TAN, BRICK, south); K.wall([x1, z1], [x0, z1], 0, E + .05, TAN, BRICK, west); K.wall([x1, z0], [x0, z0], 0, E + .7, TAN, BRICK, east); K.wall([x0, z1], [x0, z0], 0, E + .3, TAN, BRICK)
    for (const [a, b, c, d, e] of south) opening(a, b, c, d, (u, y, o) => [x1 + o, y, z1 - u], e); for (const [a, b, c, d, e] of west) opening(a, b, c, d, (u, y, o) => [x1 - u, y, z1 + o], e); for (const [a, b, c, d, e] of east) opening(a, b, c, d, (u, y, o) => [x1 - u, y, z0 - o], e)
    for (const s of [-1, 1]) {
      K.face([[-L, E, s * D], [L, E, s * D], [m + g, h(g), s * g], [m, T, 0], [-m, T, 0], [-m - g, h(g), s * g]], CREAM, RIBS); K.face([[s * L, E, -D], [s * L, E, D], [s * (m + g), h(g), g], [s * (m + g), h(g), -g]], mix(CREAM, .95), RIBS)
      for (const r of [-1, 1]) K.face([[s * m, T, 0], [s * (m + g + .25), T, 0], [s * (m + g + .25), h(g), r * g], [s * (m + g), h(g), r * g]], CREAM, RIBS); K.face([[s * (m + g), h(g), -g], [s * (m + g), h(g), g], [s * (m + g), T, 0]], mix(CREAM, .45))
      for (const r of [-1, 1]) K.tube([[s * L, E + .02, r * D], [s * (m + g), h(g) + .02, r * g]], .05, mix(CREAM, 1.05), {sides: 5}); K.box(-L, E - .17, s * D - .05, L, E + .01, s * D + .05, mix(CREAM, .9)); K.box(s * L - .05, E - .17, -D, s * L + .05, E + .01, D, mix(CREAM, .9)) }
    K.tube([[-m - g, T + .02, 0], [m + g, T + .02, 0]], .06, mix(CREAM, 1.05), {sides: 5}); K.face([[-L + .1, E - .12, -D + .1], [L - .1, E - .12, -D + .1], [L - .1, E - .12, D - .1], [-L + .1, E - .12, D - .1]], mix(CREAM, .5))
    for (let k = 0; k < 6; k++) K.post(L - .2, D - .35 - k * 2.84, 0, E - .1, .085, POLES, {sides: 9, kind: POLE, caps: false}); for (let k = 1; k < 9; k++) K.post(L - .2 - k * 2.75, -D + .25, 0, E - .1, .085, POLES, {sides: 9, kind: POLE, caps: false})
  },
  statue(K) {
    // The bronze on the island in the first pond: a tall woman in a long robe between two who sit, one with a child, on a white wall with brick piers.
    // She looks at the houses, so from the path you see her back. Her height is measured against the wall, seven metres long.
    const W = 3.35, D = 1.9, top = 1.15, E = [.058, .078, .068], PALE = [.150, .200, .175], TERRA = [.27, .095, .058]; K.box(-W, -.6, -D, W, top - .1, D, [.50, .47, .40], STONE); K.box(-W - .06, top - .1, -D - .06, W + .06, top, D + .06, TERRA, BRICK, [.56, .54, .49], STONE)
    for (const x of [-W, -W / 3, W / 3, W]) for (const z of [-D, D]) K.box(x - .19, -.6, z - .05, x + .19, top - .1, z + .05, TERRA, BRICK); for (const x of [-W, W]) K.box(x - .05, -.6, -.19, x + .05, top - .1, .19, TERRA, BRICK)
    /** Rings one above the other, [x, y, z, half width, half depth]. `fold` deepens the hollows of a robe, where rain has left them pale. */
    const loft = (rows, n = 14, fold = 0) => K.sheet(rows.map(([x, y, z, a, b], i) => Array.from({length: n}, (_, j) => { const q = j / n * 6.2832, k = 1 + (j % 2 ? -fold : fold) * (1 - i / rows.length); return [x + Math.cos(q) * a * k, y + top, z + Math.sin(q) * b * k] })), (i, j) => [mix(fold && j % 5 === 1 || i > rows.length - 3 ? PALE : E, .8 + (i * 7 + j * 5) % 6 * .08), PLAIN], {ring: true})
    const limb = (pts, r) => K.tube(pts.map(([x, y, z]) => [x, y + top, z]), r, E, {sides: 8}), head = (x, y, z, r) => { loft([[x, y - r * 1.5, z, r * .55, r * .6], [x, y - r * .9, z + r * .1, r * .72, r * .85], [x, y, z, r * .92, r * 1.05], [x, y + r * .7, z, r * .8, r * .9], [x, y + r * 1.15, z, r * .3, r * .35]], 10); loft([[x, y - r * .3, z - r * .95, r * .3, r * .2], [x, y + r * .1, z - r * 1.1, r * .45, r * .4], [x, y + r * .55, z - r * .9, r * .2, r * .2]], 8) }
    loft([[0, 0, 0, 1.98, 1.0], [0, .16, 0, 1.98, 1.0], [0, .17, 0, 1.84, .9], [0, .40, 0, 1.80, .86], [0, .41, 0, .02, .02]], 28)
    const B = .4; loft([[0, B, 0, .50, .42], [0, B + .5, 0, .41, .35], [0, B + 1.15, 0, .37, .31], [0, B + 1.6, 0, .37, .29], [0, B + 1.95, .02, .30, .24], [0, B + 2.2, .03, .37, .26], [0, B + 2.4, 0, .43, .21], [0, B + 2.5, 0, .20, .15], [0, B + 2.62, 0, .09, .10]], 18, .07); head(0, B + 2.80, .03, .165)
    limb([[.40, B + 2.36, 0], [.60, B + 1.95, .02], [.80, B + 1.58, .12]], [.115, .095, .06]); limb([[-.40, B + 2.36, 0], [-.55, B + 1.92, -.02], [-.56, B + 1.55, .10]], [.115, .095, .06]); limb([[-.60, B, .06], [-.62, B + .7, .06], [-.56, B + 1.25, .08], [-.50, B + 1.62, .10]], [.10, .15, .17, .21]) // a horn of plenty by one hand
    limb([[.80, B + 1.62, .12], [1.02, B + 1.36, .16], [1.22, B + 1.14, .18]], [.02, .016, .008]); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const f = k / 8, x = .86 + f * .34, y = top + B + 1.55 - f * .40; K.face([[x, y, .13], [x + .16, y - .03 + s * .11, .14], [x + .05, y - .06, .15]], E) } // and a palm in the other
    for (const s of [-1, 1]) { // the two who sit, with their backs against her and their feet out along the stone
      const x = s * .86; loft([[x + s * .05, B, 0, .34, .36], [x + s * .02, B + .22, 0, .30, .30], [x - s * .02, B + .55, .02, .235, .20], [x - s * .02, B + .78, .02, .29, .19], [x - s * .01, B + .90, .02, .17, .13], [x, B + 1.0, .02, .075, .08]], 14, s > 0 ? .06 : 0); head(x + s * .03, B + 1.17, .05, .14)
      limb([[x + s * .08, B + .16, .20], [x + s * .56, B + .36, .30], [x + s * .86, B + .05, .36]], [.16, .12, .07]); limb([[x + s * .08, B + .14, -.14], [x + s * .62, B + .20, -.02], [x + s * 1.02, B + .06, .10]], [.16, .12, .07]); limb([[x + s * .16, B + .80, .14], [x + s * .42, B + .52, .30], [x + s * .60, B + .42, .30]], [.075, .06, .045]); limb([[x + s * .14, B + .80, -.12], [x + s * .40, B + .50, -.24], [x + s * .66, B + .30, -.18]], [.075, .06, .045])
    }
    loft([[1.50, B + .02, .12, .15, .15], [1.50, B + .30, .12, .13, .12], [1.49, B + .48, .12, .07, .07]], 10); head(1.49, B + .62, .13, .10)
  },
  // Measured from above. x runs toward the trail and z along it, from the middle of the red roof. The white sand is the ground's own (SAND in tools/above.py), and slopes a little.
  playground(K, t) {
    const YELLOW = [.58, .40, .04], ROOF = [.36, .05, .04], HIDE = [.17, .095, .05], deep = (x, z) => land(x * K.cos + z * K.sin + K.o[0], z * K.cos - x * K.sin + K.o[2]) - K.o[1], bar = (points, r = .045, sides = 8) => K.tube(points, r, BLUE, {sides})
    const deck = (x, z, y) => { K.box(x - .65, y - .06, z - .65, x + .65, y, z + .65, DARK); for (const a of [-.65, .65]) for (const b of [-.65, .65]) bar([[x + a, -.4, z + b], [x + a, y + 1.6, z + b]], .05, 9) }; deck(0, 0, 1.3); deck(2.9, .2, 1.0)
    const c = [[-.9, -.9], [.9, -.9], [.9, .9], [-.9, .9]]; c.forEach((p, i) => { const q = c[(i + 1) % 4]; K.face([[p[0], 2.9, p[1]], [q[0], 2.9, q[1]], [0, 3.5, 0]], ROOF) })
    K.sheet([[.65, 1.26], [1.2, 1.12], [1.75, 1.03], [2.25, .97]].map(([x, y]) => [[x, y, -.32], [x, y, .42]]), () => [DARK]) // the way across from one to the other
    for (const [x0, z0, x1, z1, y0, y1] of [[-.65, -.65, .65, -.65, 1.3, 1.3], [-.65, -.65, -.65, .65, 1.3, 1.3], [2.25, -.45, 3.55, -.45, 1, 1], [3.55, -.45, 3.55, .85, 1, 1], [.65, -.32, 2.25, -.32, 1.26, .97], [.65, .42, 2.25, .42, 1.26, .97]]) for (const h of [.35, .62, .9]) bar([[x0, y0 + h, z0], [x1, y1 + h, z1]], .02, 5)
    K.sheet(Array.from({length: 11}, (_, k) => { const f = k / 10, z = .65 + f * 2.6, y = 1.3 * (1 - f) ** 1.15 + .22 * Math.min(1, f * 1.4); return [-.3, -.24, -.22, .22, .24, .3].map((x, j) => [x, y + [.18, .18, .02, .02, .18, .18][j], z]) }), () => [YELLOW, SHINY])
    // The net: two hoops that lean apart, and ropes in red and yellow between them.
    const hoop = (side, k) => { const a = k * Math.PI, u = -Math.cos(a) * 1.35; return [3.0 + u * .45 + side * .45, Math.sin(a) * 1.75 - .1, 2.6 + u + side * .1] }, along = n => Array.from({length: n + 1}, (_, k) => k / n)
    for (const s of [-1, 1]) bar(along(12).map(k => hoop(s, k))); for (const [i, k] of along(12).entries()) if (i && i < 12) K.tube([hoop(-1, k), hoop(1, k)], .012, i % 2 ? ROOF : YELLOW, {sides: 4, caps: false})
    for (const f of [-.34, 0, .34]) K.tube(along(12).map(k => { const a = hoop(-1, k), b = hoop(1, k); return a.map((v, i) => v + (b[i] - v) * (f + .5)) }), .012, f ? YELLOW : ROOF, {sides: 4, caps: false})
    for (const z of [-6.1, -2.8]) for (const x of [-1.1, 1.1]) bar([[.5 + x, -.4, z], [.5, 2.35, z]]); bar([[.5, 2.35, -6.2], [.5, 2.35, -2.7]]); for (const z of [-5.2, -3.8]) { for (const s of [-.23, .23]) K.tube([[.5, 2.35, z + s], [.5, .5, z + s]], .006, STEEL, {sides: 3, caps: false}); K.box(.42, .46, z - .25, .58, .50, z + .25, DARK) }
    // The seesaw: a beam near the ground with an animal to ride at either end.
    const X = 3.64, Z = 6.64, g = deep(X, Z); bar([[X, g - .2, Z], [X, g + .42, Z]], .07); K.box(X - 1.6, g + .40, Z - .06, X + 1.6, g + .50, Z + .06, BLUE)
    for (const s of [-1, 1]) { const x = X + s * 1.2, y = g + .5; K.tube([[x + s * .25, y + .20, Z], [x + s * .10, y + .24, Z], [x - s * .16, y + .22, Z]], .12, HIDE, {sides: 10}); K.tube([[x - s * .12, y + .24, Z], [x - s * .24, y + .50, Z], [x - s * .38, y + .52, Z]], .07, HIDE, {sides: 9}); for (const a of [-.16, .18]) K.box(x + a - .04, y - .02, Z - .08, x + a + .04, y + .2, Z + .08, HIDE); bar([[x - s * .22, y + .40, Z - .19], [x - s * .22, y + .40, Z + .19]], .014, 6) }
    const rim = stakes(t.edge, 1.6); for (let i = 1; i < rim.length; i++) between(K, rim[i - 1], rim[i], -.04, .12, .24, mix(PINE, .55), PLAIN)
  },
}
const TALL = new Set(['lamp', 'shelter', 'wall', 'statue', 'clubhouse'])

export async function along(stage) {
  const blocks = new Map(), notes = {}, walls = new Solids(), look = kitMaterial(), dark = flatDepth(); let work = 0
  let t0 = performance.now(); await thingGround(stage.W); const wait = performance.now() - t0; t0 = performance.now()
  for (const [n, one] of lap.things.entries()) {
    const {kind} = one, t = {turn: 0, ...one, at: one.at ?? one.path[0]}; if (has(t, 'the same')) t.note += '; ' + notes[kind]; notes[kind] = t.note; if (!KINDS[kind]) continue // the forest has the dead trees
    if (!line(t) && !['footbridge', 'culvert', 'shelter', 'playground', 'statue', 'clubhouse', 'gate'].includes(kind)) t.at = aside(t.at, {bench: 1.5, table: 1.9, log: 1.4, rock: 1.5}[kind] ?? 1.2)
    const pts = line(t) ?? [t.at], mid = pts[pts.length >> 1], turn = Math.PI - t.turn * Math.PI / 180
    const tall = TALL.has(kind) || kind === 'fence' && has(t, 'palisade', 'pier', 'sheet'), key = [Math.floor(mid[0] / BLOCK), Math.floor(mid[1] / BLOCK), +tall].join(), b = blocks.get(key) ?? blocks.set(key, {K: new Kit(), F: new Kit(), far: tall ? FAR : NEAR}).get(key), {K, F} = b
    // A slab is laid level, so it lies as high as the highest ground under it. Sand lies between.
    const wide = {clubhouse: 8, shelter: 2.4, table: 1.3, bench: .9, bin: .4, playground: 5}[kind] ?? 0, low = land(...t.at), under = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([a, b]) => land(t.at[0] + a * wide * .8, t.at[1] + b * wide * .8)), y = kind === 'playground' ? under.reduce((a, b) => a + b) / 5 + .06 : wide ? Math.min(low + .3, Math.max(...under) - .01) : low
    K.at(...t.at, turn, y); let bulb = null; for (const path of line(t) && ['fence', 'wall'].includes(kind) ? apart(t.path) : [t.path]) bulb = KINDS[kind](K, {...t, path}, random(n * 31 + 7), F)
    if (bulb) { K.at(...t.at, turn); const [x, y, z] = bulb, c = Math.cos(turn), s = Math.sin(turn); stage.lamps.push({at: [t.at[0] + x * c + z * s, land(...t.at) + y, t.at[1] - x * s + z * c], col: [1.0, .86, .62], reach: 9, size: .16, glow: true}) }
    if (performance.now() - t0 > 24) { work += performance.now() - t0; await stage.step(); t0 = performance.now() }
  }
  const shown = [], box = new THREE.Box3(), paint = paintMaterial(); for (const {F} of blocks.values()) if (!F.empty) { const m = new THREE.Mesh(F.geometry(), paint); m.name = 'lines'; stage.scene.add(m); m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); box.copy(m.geometry.boundingBox); shown.push({m, far: NEAR, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z}) }
  for (const {K, far} of blocks.values()) if (!K.empty) {
    const g = K.geometry(), m = new THREE.Mesh(g, look), s = new THREE.Mesh(g, dark); m.name = 'along'; m.layers.enable(stage.mirror); stage.scene.add(m); stage.shade.add(s); walls.fill(g); g.computeBoundingBox(); g.computeBoundingSphere(); box.copy(g.boundingBox); shown.push({m, far, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z})
    if (performance.now() - t0 > 24) { work += performance.now() - t0; await stage.step(); t0 = performance.now() }
  }
  walls.clear(trail); for (const side of sides) walls.clear(side)
  return {ms: {along: [Math.round(work + performance.now() - t0), Math.round(wait)]}, walls, solid: (x, z, r) => walls.hit(x, z, r),
    lists({position: {x, z}}) { for (const b of shown) b.m.visible = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < b.far }}
}
