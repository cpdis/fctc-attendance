// Grows tree geometry. Paperbarks here are many-stemmed, sinuous and leaning, about 9 m tall.
import {random, lerp, clamp} from './world.js'

const norm = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const turn = (d, angle, spin) => { const a = norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), b = cross(d, a), s = Math.sin(angle), c = Math.cos(angle); return norm([0, 1, 2].map(i => d[i] * c + (a[i] * Math.cos(spin) + b[i] * Math.sin(spin)) * s)) }

export class Mesh {
  constructor() { this.p = []; this.n = []; this.uv = []; this.a = []; this.i = []; this.q = [] }
  /** q is where the point goes as the tree gets far away, or for a leaf, the way from the middle of the card to its corner. */
  vertex(p, n, u, v, a = 1, q = p) { this.p.push(...p); this.n.push(...n); this.uv.push(u, v); this.a.push(a); this.q.push(...q); return this.p.length / 3 - 1 }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d) }
}

/** A limb. With `coarse`, each point also knows its place on the simpler limb drawn farther off, so one turns into the other without a jump. */
export function tube(m, pts, sides, lump, seed, coarse) {
  let ref = norm(cross(pts[0].d, Math.abs(pts[0].d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), run = 0, prev
  const rings = pts.map((q, k) => {
    if (k) run += Math.hypot(...q.p.map((v, i) => v - pts[k - 1].p[i]))
    ref = norm(add(ref, q.d, -(ref[0] * q.d[0] + ref[1] * q.d[1] + ref[2] * q.d[2]))); const b = cross(q.d, ref), u = run, f = ref
    const side = t => { const c = Math.cos(t), z = Math.sin(t); return [0, 1, 2].map(i => f[i] * c + b[i] * z) }, at = (t, l) => add(q.p, side(t), q.r * (1 + l * (.55 * Math.sin(t * 2 + seed + u * 1.3) + .4 * Math.sin(t * 3 - seed * 2 + u * 2.1) + .3 * Math.sin(t * 5 + u * 3.7))))
    return {q, side, at, u}
  })
  const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), chord = (g, t) => { const x = t * coarse.sides, i = Math.min(coarse.sides - 1, Math.floor(x)), A = Math.PI * 2 / coarse.sides; return blend(g.at(i * A, coarse.lump), g.at((i + 1) * A, coarse.lump), x - i) }
  const kept = coarse ? rings.map((_, i) => i).filter(i => i % coarse.skip === 0 || i === rings.length - 1) : []
  rings.forEach((g, k) => {
    if (pts.only && !pts.only(k)) return
    const row = [], q = g.q
    for (let s = 0; s <= sides; s++) {
      const t = s / sides * Math.PI * 2, p = g.at(t, lump); let far = p
      if (coarse) { if (coarse.gone) far = q.p; else { const j = kept.findIndex(i => i >= k), hi = rings[kept[j]], lo = rings[kept[Math.max(0, j - 1)]], w = hi === lo ? 1 : (g.u - lo.u) / (hi.u - lo.u); far = blend(chord(lo, s / sides), chord(hi, s / sides), w) } }
      row.push(m.vertex(p, g.side(t), s / sides * Math.max(1, Math.round(q.r0 * 6.283 / .42)), g.u / .85 + seed, clamp(.55 + q.p[1] * .35, .55, 1), far)); m.r?.push(q.r)
    }
    if (prev) for (let s = 0; s < sides; s++) m.quad(prev[s], prev[s + 1], row[s + 1], row[s])
    prev = row
  })
}
function limb(R, p, d, len, r0, r1, o) {
  const bend = R() * 6.283, twist = .5 + R() * .7, n = Math.max(3, Math.round(len / o.step)), pts = [{p, d, r: r0, r0}]
  for (let i = 1; i <= n; i++) {
    d = norm([d[0] + (R() - .5) * o.wobble + (o.pull?.[0] ?? 0) + Math.cos(bend + i * twist) * (o.snake ?? 0), d[1] + (R() - .5) * o.wobble * .6 + o.up * (1 - i / n * .4), d[2] + (R() - .5) * o.wobble + (o.pull?.[1] ?? 0) + Math.sin(bend + i * twist) * (o.snake ?? 0)])
    p = add(p, d, len / n); pts.push({p, d, r: lerp(r0, r1, Math.pow(i / n, .8)), r0})
  }
  return pts
}

/** The skeleton is grown once, then meshed at three levels of detail. */
export function skeleton(kind, seed, shape = {}) {
  const R = random(seed * 7919 + 13), wood = [], tips = [], dead = [], gum = kind === 1, round = kind === 2
  const stems = shape.stems ?? (round ? 1 + Math.floor(R() * 2.4) : gum ? 1 + (R() < .3) : 1 + Math.floor(Math.pow(R(), .8) * 4.4)), top = 9
  for (let s = 0; s < stems; s++) {
    const spin = shape.spin ?? (stems > 1 ? s / stems * 6.283 + R() : R() * 6.283), tilt = shape.tilt ?? (gum ? .06 + R() * .2 : .1 + R() * .3), bias = shape.bias ?? (gum ? .06 : .15)
    const d = norm([Math.cos(spin) * tilt + bias, 1, Math.sin(spin) * tilt]), len = (top - 2.6) * (.72 + R() * .3), r = (shape.r ?? (gum ? .17 + R() * .08 : .07 + R() * .07)) * (stems > 3 ? .85 : 1)
    const base = [Math.cos(spin) * r * (stems > 1 ? 1.5 : 0), -.42, Math.sin(spin) * r * (stems > 1 ? 1.5 : 0)]
    const stem = limb(R, base, d, len, r, r * .5, {step: .42, wobble: gum ? .16 : .3, up: gum ? .035 : .028, snake: gum ? .03 : .2, pull: [bias * (gum ? .02 : .05), 0]})
    stem[0].r *= 1.6; stem[1].r *= 1.42; stem[2].r *= 1.12
    wood.push({pts: stem, level: 0, seed: R() * 9})
    const kids = round ? 8 + Math.floor(R() * 2) : 4 + Math.floor(R() * 3)
    for (let k = 0; k < kids; k++) {
      const f = k === kids - 1 ? 1 : lerp(round ? .16 : gum ? .42 : .36, .95, (k + R() * .7) / kids), at = stem[Math.min(stem.length - 1, Math.round(f * (stem.length - 1)))]
      const l1 = (round ? 3.5 - Math.abs(f - .42) * 2.6 : gum ? 2.9 : 2.5) * (.7 + R() * .6) * (1.15 - f * .35), dir = turn(at.d, f === 1 ? .15 : (round ? .85 : gum ? .5 : .55) + R() * .45, R() * 6.283)
      const b = limb(R, at.p, dir, l1, at.r * (f === 1 ? .95 : .62), at.r * .22, {step: .4, wobble: .36, up: .06, snake: .1}); wood.push({pts: b, level: 1, seed: R() * 9, lead: f === 1})
      const sub = (round ? 4 : 3) + Math.floor(R() * 3)
      for (let j = 0; j < sub; j++) {
        const q = b[Math.min(b.length - 1, Math.round((j === sub - 1 ? 1 : .3 + R() * .65) * (b.length - 1)))]
        const c = limb(R, q.p, turn(q.d, j === sub - 1 ? .1 : .5 + R() * .6, R() * 6.283), .8 + R() * 1.1, Math.max(.012, q.r * .7), .008, {step: .34, wobble: .5, up: .05}); wood.push({pts: c, level: 2, seed: R() * 9})
        const e = c.at(-1); tips.push({p: e.p, d: e.d}, {p: c[Math.floor(c.length * .55)].p, d: c[1].d})
        if (!gum && !round && R() < .22) dead.push({p: c[1].p, d: turn(c[1].d, .7, R() * 6.283)})
      }
    }
    if (!gum && !round) for (let k = 0; k < 2; k++) { const q = stem[5 + Math.floor(R() * (stem.length - 7))]; const c = limb(R, q.p, turn(q.d, .9 + R() * .4, R() * 6.283), .5 + R() * 1.3, q.r * .3, .006, {step: .3, wobble: .6, up: 0}); wood.push({pts: c, level: 2, seed: 1}); dead.push({p: c.at(-1).p, d: c.at(-1).d}) }
  }
  let c = [0, 0, 0]; for (const t of tips) c = add(c, t.p, 1 / tips.length)
  return {kind, seed, wood, tips, dead, centre: c}
}

// Limbs drawn at a distance: fewer sides, fewer bends, half the twigs.
const FAR = {sides: [5, 4, 3], skip: 2}
/** Two sets of limbs, near and far, and one set of leaf cards sorted so that any first part of the list is a fair thinning of the whole. */
export function meshes(sk, cut) {
  const R = random(sk.seed * 31), near = new Mesh(), far = new Mesh(), leaf = new Mesh(), gum = sk.kind === 1, cards = []; near.r = []; far.r = []
  for (const w of sk.wood) {
    const lump = w.level ? .06 : gum ? .07 : .17, simple = {sides: FAR.sides[w.level], skip: FAR.skip, lump: w.level ? .06 : .08, gone: w.level > 1 && R() < .5}
    tube(near, w.pts, [8, 5, 3][w.level], lump, w.seed, simple)
    if (!simple.gone) { const pts = w.pts.slice(); pts.only = k => k % FAR.skip === 0 || k === w.pts.length - 1; tube(far, pts, simple.sides, simple.lump, w.seed) }
    // Loose papery strips break up the outline of a paperbark at close range.
    if (!gum && w.level < 2) for (let k = 0; k < (w.level ? 5 : 22); k++) {
      const q = w.pts[Math.floor(R() * (w.pts.length - 1))], side = turn(q.d, Math.PI / 2, R() * 6.283), t = cross(q.d, side), wd = .015 + R() * .035, l = .1 + R() * .26, lift = .015 + R() * .05, o = add(q.p, side, q.r * 1.04), rows = [], flat = add(q.p, side, q.r * .8)
      for (let j = 0; j < 3; j++) { const c = add(add(o, q.d, -l * j / 2), side, lift * j * j / 2); rows.push([near.vertex(add(c, t, wd), side, 0, j * .2 + k, 1.25, flat), near.vertex(add(c, t, -wd), side, .12, j * .2 + k, 1.25, flat)]); near.r.push(.01, .01) }
      for (let j = 0; j < 2; j++) near.quad(rows[j][0], rows[j][1], rows[j + 1][1], rows[j + 1][0])
    }
  }
  const card = (p, d, size, cell, shade) => {
    const spin = R() * 6.283, x = turn(d, Math.PI / 2, spin), out = norm(add(p, sk.centre, -1)), n = norm(add(add(out, [0, .45, 0]), cross(d, x), .35)), u = cell % 2 * .5, v = (cell >> 1) * .5
    const c = add(p, d, size * .2), h = size * .5, o = (a, b) => add([0, 0, 0].map((_, i) => d[i] * a * h), x, b * h)
    cards.push(cut[cell].flatMap(q => [q.a, q.b].map(x => [c, n, u + x * .5, v + q.v * .5, shade * lerp(1, .72, q.v), o(1 - 2 * q.v, 2 * x - 1)])))
  }
  const size = .86 * (gum ? 1.08 : 1)
  for (const t of sk.tips) {
    if (R() < .24) continue
    const far = Math.hypot(...add(t.p, sk.centre, -1)), shade = clamp(.55 + far * .17, .55, 1.05)
    for (let k = 0; k < 2; k++) card(add(t.p, [R() - .5, R() - .5, R() - .5], .5), norm(add(t.d, [(R() - .5) * 1.7, R() * .9 - (gum ? .55 : .1), (R() - .5) * 1.7])), size * (.75 + R() * .5), gum ? 1 : 0, shade)
  }
  for (const t of sk.dead) card(t.p, t.d, 1.05 + R() * .5, 2, .8)
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]] }
  leaf.r = []; cards.forEach((c, i) => { const v = c.map(q => leaf.vertex(...q)); for (let k = 0; k + 3 < v.length; k += 2) leaf.quad(v[k], v[k + 1], v[k + 3], v[k + 2]); for (const _ of v) leaf.r.push(i / cards.length) })
  return {near, far, leaf}
}
