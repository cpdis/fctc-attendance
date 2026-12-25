// The small real things beside the way between the places: benches, bins, posts, fences, boards, lamps. Where they stand and which way they
// face is in lap.things, from the survey. Each kind is made here once, by eye from the club's photographs and the street, out of the same parts
// as the sets. All of a kind that stand near each other are drawn together, by squares of the map, and each square is left out from afar.
import * as THREE from 'three'
import {floor, lap, onDeck, pathDistance, random, sides, trail} from '../world.js'
import {flatDepth} from '../bridge.js'
import {BRICK, BULB, Kit, PLAIN, POLE, RIBS, SHINY, STONE, WOOD, even, kitMaterial, land} from './kit.js'
import {thingGround} from './places.js'
import {Solids} from './solids.js'

const GALV = [.36, .37, .38], BRICKS = [.27, .105, .066], ORANGE = [.40, .135, .062], LIME = [.52, .47, .37], PINE = [.25, .215, .17], GREY = [.30, .285, .255], SLAT = [.215, .135, .085], STEEL = [.33, .34, .35], DARK = [.045, .05, .05], GREEN = [.028, .062, .040], CONCRETE = [.36, .345, .31], WHITE = [.62, .62, .60], BLUE = [.02, .10, .32], ROOF = [.135, .175, .125], CREAM = [.55, .50, .40], BARK = [.205, .175, .145]
/** Metres outside a square of the map where the small things in it, and the tall ones, can no longer be told apart. */
const BLOCK = 96, NEAR = 150, FAR = 520
/** A size from the note, in metres: `size(t, 'high', .8)` reads "60 cm high" as .6. */
const size = (t, word, other) => { const m = new RegExp(`([\\d.]+) (cm|m) ${word}`).exec(t.note ?? ''); return m ? m[1] * (m[2] === 'cm' ? .01 : 1) : other }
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
    const tone = mix(has(t, 'blue') ? [.20, .235, .27] : has(t, 'dark') ? [.115, .085, .062] : SLAT, .85 + R() * .4), wide = .9; pad(K, 2.3, .95, .03, 0, .02); const back = !has(t, 'backless', 'no back')
    for (const z of [.20, .085, -.03, -.145]) plank(K, -wide, wide, .45, z, .095, .036, tone)
    if (back) for (const [y, z] of [[.60, -.235], [.715, -.268], [.83, -.300]]) K.box(-wide, y - .046, z - .017, wide, y + .046, z + .017, tone, WOOD)
    for (const x of [-.66, .66]) { K.tube([[x, .03, .17], [x, .42, .19], [x, .425, -.17]], .022, DARK, {sides: 6}); K.tube([[x, .03, -.24], [x, .42, -.19], ...back ? [[x, .90, -.335]] : []], .022, DARK, {sides: 6}); if (back) K.tube([[x, .43, .16], [x, .64, .17], [x, .66, .02], [x, .665, -.25]], .018, DARK, {sides: 6}); K.box(x - .05, .03, -.29, x + .05, .042, .22, DARK) }
  },
  table(K, t, R) {
    if (has(t, 'concrete')) { // cast in one piece each: a long top and two benches, on slabs set on edge
      const W = 1.15, C = mix(CONCRETE, .92); pad(K, 2.9, 2.3, .03); K.box(-W, .68, -.40, W, .76, .40, C, STONE); for (const x of [-.72, .72]) K.box(x - .06, 0, -.28, x + .06, .68, .28, mix(C, .9), STONE); for (const s of [-1, 1]) { K.box(-W, .39, s * .72 - .17, W, .46, s * .72 + .17, C, STONE); for (const x of [-.72, .72]) K.box(x - .06, 0, s * .72 - .12, x + .06, .39, s * .72 + .12, mix(C, .9), STONE) } return
    }
    const grey = has(t, 'grey'), tone = mix(grey ? [.33, .335, .33] : SLAT, .9 + R() * .3), wide = .95; pad(K, 2.9, 2.5, .04); for (let k = 0; k < 6; k++) plank(K, -wide, wide, .745, -.34 + k * .136, .118, .038, tone)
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
  bollard(K, t, R) { // short posts that keep cars off the grass: round or squat and square, each a little off its line
    const h = size(t, 'high', has(t, '50 cm') ? .5 : .75), square = has(t, 'square'), r = size(t, 'thick', size(t, 'wide', .16)) / 2, lean = has(t, 'leaning') ? .09 : .02, base = square ? [.15, .12, .095] : PINE, pale = has(t, 'bleached') ? [.40, .37, .32] : has(t, 'dark tops') ? [.10, .085, .07] : null
    const one = (x, z, y) => {
      const tone = mix(base, .75 + R() * .5), H = h * (.94 + R() * .12), a = (R() - .5) * 2 * lean, b = (R() - .5) * 2 * lean, top = pale ? mix(pale, .85 + R() * .3) : mix(tone, 1.15); K.at(x, z, R() * (square ? .3 : 6), y); const at = (u, e, v) => [u + a * e, e, v + b * e]
      if (square) { const q = [[-r, -r], [r, -r], [r, r], [-r, r]]; q.forEach((p, i) => { const n = q[(i + 1) % 4]; K.face([at(p[0], -.25, p[1]), at(n[0], -.25, n[1]), at(n[0], H, n[1]), at(p[0], H, p[1])], tone, POLE); K.face([at(p[0], H, p[1]), at(n[0], H, n[1]), at(n[0] * .82, H + .025, n[1] * .82), at(p[0] * .82, H + .025, p[1] * .82)], top, WOOD) }); K.face(q.map(p => at(p[0] * .82, H + .025, p[1] * .82)), top, WOOD) }
      else { K.tube([at(0, -.25, 0), at(0, H - .02, 0), at(0, H, 0)], [r, r, r * .86], tone, {sides: 9, kind: POLE, caps: false}); K.face(Array.from({length: 9}, (_, i) => at(Math.cos(i * .698) * r * .86, H, Math.sin(i * .698) * r * .86)), top, WOOD) }
    }
    if (!line(t)) return one(...t.at, land(...t.at)); for (const p of stakes(t.path, t.step ?? 1.7)) if (pathDistance(p[0], p[1]) > 1) one(...p)
  },
  fence(K, t, R) {
    const P = line(t) ?? across(t, 6), h = size(t, 'high', 1.12), up = (x, z, y) => K.at(x, z, 0, y), at = (p, e) => [p[0], p[2] + e, p[1]], part = (a, b, f) => a.map((v, j) => v + (b[j] - v) * f)
    if (has(t, 'palisade')) { // flat pales with a spike on each, on two rails. Every pale is a thin round one, which fades with distance where a flat one would glitter
      const S = stakes(P, 2.75), tone = [.022, .052, .034]; for (const p of S) { up(...p); K.box(-.05, -.3, -.03, .05, h - .15, .03, tone) }
      for (let i = 1; i < S.length; i++) { const [a, b] = [S[i - 1], S[i]]; for (const e of [.35, h - .35]) between(K, a, b, e, .045, .045, tone, PLAIN); K.map(0); for (let k = 0; k < 20; k++) { const p = part(a, b, (k + .5) / 20); K.tube([at(p, .08), at(p, h - .12), at(p, h)], [.034, .034, .008], tone, {sides: 3, caps: false}) } } return
    }
    if (has(t, 'pier')) { // brick piers on a low footing, with steel bars between
      const S = stakes(P, 3), H = has(t, '1.7 m') ? 1.7 : 1.5, foot = .32; for (const [x, z, y] of S) { up(x, z, y); K.box(-.2, -.3, -.2, .2, H, .2, ORANGE, BRICK); K.box(-.235, H, -.235, .235, H + .06, .235, mix(ORANGE, 1.1), STONE) }
      for (let i = 1; i < S.length; i++) { const [a, b] = [S[i - 1], S[i]]; between(K, a, b, foot / 2 - .15, .22, foot + .3, ORANGE, BRICK); for (const e of [foot + .10, H - .16]) between(K, a, b, e, .035, .035, DARK, PLAIN); K.map(0); for (let k = 1; k < 24; k++) { const p = part(a, b, k / 24); K.tube([at(p, foot + .06), at(p, H - .08)], .010, DARK, {sides: 3, caps: false}) } } return
    }
    if (has(t, 'sheet', 'colorbond', 'panel')) { const S = stakes(P, 2.4), tone = has(t, 'grey') ? [.42, .43, .42] : CREAM; for (const p of S) { up(...p); K.box(-.03, -.2, -.03, .03, 1.83, .03, mix(tone, .85)) } for (let i = 1; i < S.length; i++) { K.map(Math.min(S[i - 1][2], S[i][2])); K.wall(S[i - 1].slice(0, 2), S[i].slice(0, 2), -.1, 1.8, tone, RIBS); between(K, S[i - 1], S[i], 1.81, .05, .05, mix(tone, .9), PLAIN) } return }
    if (has(t, 'log rail')) { // one round rail near the ground, in lengths with a gap to step through
      const S = even(P, 3), tone = mix(PINE, .85); K.map(0); for (let i = 0; i + 2 < S.length; i += 2) { const q = [S[i], S[i + 1], S[i + 2]], e = i + 4 < S.length ? .78 : 1, [a, m, b] = q.map(p => [p.x, land(p.x, p.z) + .40, p.z]), end = m.map((v, j) => v + (b[j] - v) * e); for (const p of [a, m, end]) K.tube([[p[0], p[1] - .7, p[2]], [p[0], p[1] - .04, p[2]]], .075, tone, {sides: 8, kind: POLE}); K.tube([a, m, end], .085, mix(tone, .9 + R() * .3), {sides: 9, kind: POLE}) } return
    }
    if (has(t, 'wire', 'mesh', 'chain')) { // thin steel pickets with slack wires, some of them gone
      const gone = has(t, 'gone') ? .55 : 0, S = stakes(P, 4.3), n = has(t, 'mesh', 'chain') ? 7 : 3; for (const [x, z, y] of S) { K.at(x, z, R() * 6, y); const a = (R() - .5) * .10; K.tube([[0, -.2, 0], [a * h, h, a * .6]], .016, [.05, .048, .046], {sides: 5}) }
      K.map(0); for (let i = 1; i < S.length; i++) for (let k = 0; k < n; k++) if (R() >= gone) { const e = h * (k + 1) / (n + .15), sag = gone ? .16 + R() * .3 : .05 + R() * .07; K.tube(Array.from({length: 6}, (_, j) => { const f = j / 5, p = part(S[i - 1], S[i], f); return [p[0], p[2] + Math.max(.03, e - sag * 4 * f * (1 - f)), p[1]] }), .0022, [.10, .085, .075], {sides: 3, caps: false}) } return
    }
    const S = stakes(P, 2.5), tone = k => mix(has(t, 'white') ? WHITE : GREY, k); for (const [x, z, y] of S) { K.at(x, z, R() * .1, y); post(K, 0, 0, h + R() * .05, .068, tone(.8 + R() * .4)) } for (let i = 1; i < S.length; i++) for (const e of [.52, .97]) between(K, S[i - 1], S[i], e + (R() - .5) * .03, .045, .11, tone(.82 + R() * .36))
  },
  wall(K, t) { const S = stakes(line(t) ?? across(t, 6), 3), tone = has(t, 'limestone') ? LIME : BRICKS, kind = has(t, 'limestone') ? STONE : BRICK; for (const [x, z, y] of S) { K.at(x, z, 0, y); K.box(-.19, -.3, -.19, .19, 1.2, .19, tone, kind); K.box(-.22, 1.2, -.22, .22, 1.26, .22, mix(tone, .9), STONE) } for (let i = 1; i < S.length; i++) { between(K, S[i - 1], S[i], .28, .23, 1.16, tone, kind); between(K, S[i - 1], S[i], .885, .27, .05, mix(tone, .9), STONE) } },
  kerb(K, t) { K.strip(line(t) ?? across(t, 4), -.08, .08, .022, mix(CONCRETE, 1.1), STONE) },
  rail(K, t, R) {
    if (has(t, 'hoop')) { // one bent pipe with bands of paint, so that nobody rides across the corner
      const w = size(t, 'long', 2) / 2, H = size(t, 'high', 1.1), q = [[-w, -.2], [-w, H * .5], [-w, H - .22], [-w + .07, H - .07], [-w + .22, H], [-w * .33, H], [w * .33, H], [w - .22, H], [w - .07, H - .07], [w, H - .22], [w, H * .5], [w, -.2]]; for (let i = 1; i < q.length; i++) K.tube([[...q[i - 1], 0], [...q[i], 0]], .038, [1, 2, 6, 10].includes(i) || i === 4 ? [.60, .42, .03] : [.42, .035, .03], {sides: 9, caps: false}); return
    }
    const S = stakes(line(t) ?? across(t, 4), 1.9); if (has(t, 'steel', 'metal', 'pipe')) { for (const [x, z, y] of S) { K.at(x, z, 0, y); K.tube([[0, -.2, 0], [0, 1.0, 0]], .024, STEEL, {sides: 8}) } K.map(0); for (const e of [.55, 1.0]) K.tube(S.map(p => [p[0], p[2] + e, p[1]]), .024, STEEL, {sides: 8}); return }
    for (const [i, [x, z, y]] of S.entries()) { const [a, b] = [S[Math.max(0, i - 1)], S[Math.min(S.length - 1, i + 1)]]; K.at(x, z, -Math.atan2(b[1] - a[1], b[0] - a[0]), y); K.box(-.047, -.4, -.047, .047, 1.0, .047, mix(GREY, .8 + R() * .3), POLE, mix(GREY, 1.1), WOOD) }
    for (let i = 1; i < S.length; i++) { between(K, S[i - 1], S[i], 1.02, .14, .042, mix(GREY, .95 + R() * .25)); between(K, S[i - 1], S[i], .55, .042, .115, mix(GREY, .85 + R() * .25)) }
  },
  board(K, t, R) {
    if (has(t, 'slab')) { // a leaning slab of rusted steel, with a green plate for those who come the other way
      const w = .3, H = 1.1, l = .14, g = (a, y, z) => [a, y, z - y * l], RUST = [.16, .068, .032]; for (const z of [-.02, .02]) K.face([g(-w, -.15, z), g(w, -.15, z), g(w, H, z), g(-w, H, z)], RUST, STONE); for (const a of [-w, w]) K.face([g(a, -.15, -.02), g(a, -.15, .02), g(a, H, .02), g(a, H, -.02)], RUST); K.face([g(-w, H, -.02), g(w, H, -.02), g(w, H, .02), g(-w, H, .02)], RUST)
      K.face([g(-w + .05, .58, .026), g(w - .05, .58, .026), g(w - .05, H - .06, .026), g(-w + .05, H - .06, .026)], [.33, .50, .05], SHINY); return
    }
    if (has(t, 'square sign', 'grey plate')) { K.tube([[0, -.2, 0], [0, 2.4, 0], [0, 2.42, 0]], [.03, .03, .012], GALV, {sides: 8}); K.box(-.225, 1.93, .032, .225, 2.38, .036, WHITE, PLAIN); K.box(-.225, 1.93, .030, .225, 2.38, .0315, GALV, SHINY); for (const y of [2.03, 2.28]) K.box(-.05, y - .015, -.034, .05, y + .015, .03, GALV); return }
    if (has(t, 'small', 'arrow', 'marker', 'post', 'street', 'way')) { K.tube([[0, -.2, 0], [0, 2.0, 0]], .026, STEEL, {sides: 7}); K.box(-.20, 1.52, .024, .20, 1.98, .036, has(t, 'arrow', 'way') ? [.03, .14, .07] : WHITE); K.box(-.165, 1.82, .037, .165, 1.94, .038, [.03, .16, .07]); return }
    // A picture of the lake under a clear face, between two dark posts. From where you run no word on it can be read, so none is made up.
    const lean = has(t, 'table', 'tilt', 'lectern'), W = has(t, 'large', 'big', 'map') ? .95 : .62
    if (lean) { for (const x of [-W * .7, W * .7]) K.box(x - .03, -.25, -.03, x + .03, .84, .03, DARK); const r = (a, v, o = 0) => [a, .78 + v * .34 + o, .25 - v * .52 + o * .6], q = (a0, a1, v0, v1, tone, o, kind = PLAIN) => K.face([r(a0, v0, o), r(a1, v0, o), r(a1, v1, o), r(a0, v1, o)], tone, kind); q(-W, W, 0, 1, DARK, 0); q(-W + .03, W - .03, .04, .96, [.30, .36, .26], .012, SHINY); q(-W * .8, W * .1, .2, .75, [.10, .22, .28], .014, SHINY); q(W * .25, W * .85, .25, .8, [.45, .43, .34], .014, SHINY); q(-W + .03, W - .03, .86, .96, GREEN, .015, SHINY); return }
    for (const x of [-W - .05, W + .05]) K.box(x - .05, -.3, -.05, x + .05, 2.02, .05, mix(PINE, .7), POLE); K.box(-W, .82, -.03, W, 1.86, .03, DARK); K.box(-W + .04, .86, .03, W - .04, 1.82, .036, [.40, .42, .33], SHINY); K.box(-W + .04, 1.66, .036, W - .04, 1.82, .040, GREEN, SHINY); K.box(-W * .82, 1.0, .036, W * .15, 1.56, .040, [.11, .23, .29], SHINY); for (let k = 0; k < 6; k++) K.box(W * .28, 1.53 - k * .085, .036, W * (.84 - (k * 5 % 3) * .06), 1.555 - k * .085, .040, [.10, .11, .09])
  },
  shelter(K, t, R) {
    // A gable of ribbed steel on six posts, with a low rail between some of them, and a concrete floor.
    const m = /([\d.]+) x ([\d.]+) m/.exec(t.note ?? ''), W = (m ? +m[1] : 4.4) / 2, D = (m ? +m[2] : 4) / 2, h = 2.1, x = W - .35, z = D - .3, top = h + D * .42, PAINTED_ = [.024, .062, .040], TIN = has(t, 'green roof') ? ROOF : [.20, .175, .15]; pad(K, W * 2 + .3, D * 2 + .3, .05); K.box(-W, -.7, -D, W, 0, D, CONCRETE, STONE)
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
    const P = line(t), tone = mix(has(t, 'reddish') ? [.27, .165, .105] : BARK, .8 + R() * .5), r = has(t, 'small') ? .13 : has(t, 'big', 'large', 'fallen trunk') ? .27 : .21, L = P ?? across(t, size(t, '', 0) || (has(t, 'fallen trunk') ? 5 : 2.2 + R() * 1.6)), S = even(L, .9), one = (S, r) => { K.map(0); K.tube(S.map((p, i) => [p.x, land(p.x, p.z) + r * .82 + Math.sin(i * 2.1 + r * 9) * .015, p.z]), S.map((_, i) => r * (1.06 - i / S.length * .22 + Math.sin(i * 1.7) * .03)), tone, {sides: 10, kind: POLE}); for (const [e, q] of [[0, S[0]], [1, S.at(-1)]]) { const b = S[e ? S.length - 2 : 1], l = Math.hypot(q.x - b.x, q.z - b.z), k = r * (e ? .80 : 1.0), y = land(q.x, q.z) + r * .82; K.face(Array.from({length: 10}, (_, j) => { const w = j * .6283, o = Math.cos(w) * k; return [q.x + (q.x - b.x) / l * .004 + q.rx * o, y + Math.sin(w) * k, q.z + (q.z - b.z) / l * .004 + q.rz * o] }), [.30, .24, .165]) } }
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
    if (has(t, 'path light', 'post top')) { K.tube([[0, -.1, 0], [0, .5, 0], [0, 4.2, 0]], [.07, .05, .042], DARK, {sides: 9}); K.tube([[0, 4.2, 0], [0, 4.24, 0], [0, 4.30, 0], [0, 4.34, 0]], [.05, .23, .24, .06], DARK, {sides: 14}); K.tube([[0, 4.12, 0], [0, 4.215, 0]], [.10, .15], [2.6, 2.3, 1.7], {sides: 12, kind: BULB}); return [0, 4.1, 0] }
    // A street light: a tapered pole with one arm toward the road.
    const h = +(/(\d+) m\b/.exec(t.note ?? '')?.[1] ?? 9), arm = has(t, 'curved') ? [[0, h - .9, 0], [0, h - .35, .16], [0, h - .06, .62], [0, h, 1.5]] : [[0, h - .5, 0], [0, h - .12, .10], [0, h, .5], [0, +h + .10, 2.2]], [, y, z] = arm.at(-1)
    K.box(-.18, -.1, -.18, .18, .04, .18, CONCRETE, STONE); K.tube([[0, 0, 0], [0, h * .5, 0], arm[0]], [.095, .075, .055], GALV, {sides: 10}); K.tube(arm, [.055, .048, .042, .036], GALV, {sides: 7}); K.box(-.12, y - .05, z - .1, .12, y + .07, z + .55, mix(GALV, .75)); K.face([[-.09, y - .056, z], [.09, y - .056, z], [.09, y - .056, z + .48], [-.09, y - .056, z + .48]], [3.4, 3.0, 2.2], BULB); return [0, y - .1, z + .25]
  },
  pole(K, t, R) {
    const S = line(t) ?? [t.at], h = 9.6, turn = i => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)]; return S.length > 1 ? -Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.PI - t.turn * Math.PI / 180 }, wires = [-1.05, -.4, .4, 1.05]
    S.forEach(([x, z], i) => { K.at(x, z, turn(i)); K.tube([[0, -.2, 0], [0, h * .5, 0], [0, h, 0]], [.165, .14, .11], [.15, .125, .10], {sides: 10, kind: POLE}); K.box(-.05, h - .42, -1.2, .05, h - .30, 1.2, [.12, .10, .08]); for (const o of wires) K.tube([[0, h - .3, o], [0, h - .16, o]], .03, [.30, .22, .16], {sides: 6}) })
    for (let i = 1; i < S.length; i++) { const p = (j, o) => { const [x, z] = S[j], a = turn(j); return [x + Math.sin(a) * o, land(x, z) + h - .16, z + Math.cos(a) * o] }; K.map(0); for (const o of wires) K.wire(p(i - 1, o), p(i, o), .7) }
  },
  playground(K, t, R) {
    const Y = [.58, .40, .04]; K.box(-7.4, -.3, -4.2, 7.4, .02, 4.2, [.40, .34, .25], STONE, [.42, .36, .26], STONE); for (const [x0, z0, x1, z1] of [[-7.5, -4.3, 7.5, -4.15], [-7.5, 4.15, 7.5, 4.3], [-7.5, -4.3, -7.35, 4.3], [7.35, -4.3, 7.5, 4.3]]) K.box(x0, -.3, z0, x1, .14, z1, PINE, WOOD)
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
const WORDS = [['seat', 'bench'], ['bench', 'bench'], ['picnic', 'table'], ['table', 'table'], ['bin', 'bin'], ['bollard', 'bollard'], ['posts', 'bollard'], ['handrail', 'rail'], ['guard', 'rail'], ['rail', 'rail'], ['fence', 'fence'], ['wall', 'wall'], ['kerb', 'kerb'], ['rock', 'rock'], ['boulder', 'rock'], ['board', 'board'], ['sign', 'board'], ['shelter', 'shelter'], ['gazebo', 'shelter'], ['log', 'log'], ['gate', 'gate'], ['footbridge', 'footbridge'], ['bridge', 'footbridge'], ['culvert', 'culvert'], ['headwall', 'culvert'], ['outfall', 'culvert'], ['lamp', 'lamp'], ['light', 'lamp'], ['playground', 'playground'], ['play', 'playground'], ['exercise', 'exercise'], ['fitness', 'exercise'], ['gym', 'exercise'], ['fountain', 'fountain'], ['tap', 'fountain'], ['rack', 'rack'], ['bike', 'rack'], ['pole', 'pole'], ['post', 'bollard']]
export const kindOf = word => { const w = String(word).toLowerCase(); return KINDS[w] ? w : WORDS.find(([a]) => w.includes(a))?.[1] ?? null }
const TALL = new Set(['lamp', 'pole', 'shelter', 'wall']), LONG = new Set(['fence', 'wall', 'kerb', 'rail', 'log', 'gate', 'bollard', 'rock'])

export async function along(stage) {
  const all = lap.things ?? [], out = {count: 0, left: [], ms: null, lists() {}, solid: () => null}; let work = 0; if (!all.length) return out
  let t0 = performance.now(); await thingGround(stage.W); const wait = performance.now() - t0; t0 = performance.now()
  const blocks = new Map(), notes = {}, walls = new Solids(), built = [stage.bridge, stage.hide, stage.sets, stage.town].filter(p => p?.solid), taken = (x, z) => built.some(p => p.solid(x, z, .55)), look = kitMaterial(), dark = flatDepth()
  for (const [n, one] of all.entries()) {
    const t = {turn: 0, ...one, at: one.at ?? one.path?.[0]}; if (has(t, 'the same')) t.note += '; ' + (notes[t.kind] ?? ''); notes[t.kind] = t.note ?? '';  if (t.kind === 'tree' || !t.at) continue // the forest has those
    const kind = kindOf(t.kind); if (!kind) { out.left.push([t.kind, 'nothing is made for this kind']); continue } if (t.made || t.built) continue // some are part of a place already
    if (!line(t) && !['footbridge', 'culvert', 'shelter', 'playground', 'gate'].includes(kind)) t.at = aside(t.at, {bench: 1.5, table: 1.9, log: 1.4, rock: 1.5}[kind] ?? 1.2)
    const pts = line(t) ?? [t.at], mid = pts[pts.length >> 1], turn = Math.PI - t.turn * Math.PI / 180
    // What stands in one of the places has been built there. Nothing small stands on the way itself.
    if (pts.filter(p => taken(...p)).length * 2 > pts.length || kind !== 'footbridge' && onDeck(...mid, .3, .3) || kind === 'footbridge' && onDeck(...mid, 1, 1)) { out.left.push([t.kind, 'stands there already', t.at]); continue }
    if (!LONG.has(kind) && !['footbridge', 'culvert'].includes(kind) && pathDistance(...t.at) < .25) { out.left.push([t.kind, 'on the way', t.at]); continue }
    const tall = TALL.has(kind) || kind === 'fence' && has(t, 'palisade', 'pier', 'sheet'), key = [Math.floor(mid[0] / BLOCK), Math.floor(mid[1] / BLOCK), +tall].join(), b = blocks.get(key) ?? blocks.set(key, {K: new Kit(), far: tall ? FAR : NEAR}).get(key), {K} = b
    // A slab is laid level, so it lies as high as the highest ground under it. Sand lies between.
    const wide = {shelter: 2.4, table: 1.3, bench: .9, bin: .4, playground: 5}[kind] ?? 0, low = land(...t.at), under = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([a, b]) => land(t.at[0] + a * wide * .8, t.at[1] + b * wide * .8)), y = kind === 'playground' ? under.reduce((a, b) => a + b) / 5 + .06 : wide ? Math.min(low + .3, Math.max(...under) - .01) : low
    K.at(...t.at, turn, y); let bulb = null; for (const path of line(t) && ['fence', 'wall', 'rail'].includes(kind) ? apart(t.path) : [t.path]) bulb = KINDS[kind](K, {...t, path}, random(n * 31 + 7)); out.count++
    if (bulb) { K.at(...t.at, turn); const [x, y, z] = bulb, c = Math.cos(turn), s = Math.sin(turn); stage.lamps.push({at: [t.at[0] + x * c + z * s, land(...t.at) + y, t.at[1] - x * s + z * c], col: [1.0, .86, .62], reach: 9, size: .16, glow: true}) }
    if (performance.now() - t0 > 24) { work += performance.now() - t0; await stage.step(); t0 = performance.now() }
  }
  out.blocks = []; const box = new THREE.Box3(); for (const {K, far} of blocks.values()) if (!K.empty) {
    const g = K.geometry(), m = new THREE.Mesh(g, look), s = new THREE.Mesh(g, dark); m.name = 'along'; m.layers.enable(stage.mirror); stage.scene.add(m); stage.shade.add(s); walls.fill(g); g.computeBoundingBox(); g.computeBoundingSphere(); box.copy(g.boundingBox); out.blocks.push({m, far, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z})
    if (performance.now() - t0 > 24) { work += performance.now() - t0; await stage.step(); t0 = performance.now() }
  }
  walls.clear(trail); for (const side of sides) walls.clear(side)
  out.ms = {along: [Math.round(work + performance.now() - t0), Math.round(wait)]}; out.walls = walls; out.solid = (x, z, r) => walls.hit(x, z, r)
  out.lists = ({position: {x, z}}) => { for (const b of out.blocks) b.m.visible = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < b.far }
  return out
}
