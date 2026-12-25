// The bird hide at the water's edge and the boards that lead to it. The place comes from the map, the shape from photographs.
import * as THREE from 'three'
import {clamp, decks, height, lerp, random, sides, wet} from './world.js'
import {places} from './sets/places.js'
import {Timber, timberMaterial, flatDepth} from './bridge.js'
import {Solid, solidMaterial, pictureMaterial} from './solid.js'

/** The walls of the hide, in metres from the end of the path: to the left and right, and toward the lake. */
export const HUT = {left: -3.0, right: .8, back: -1.5, front: 1.15}
export const lakeSide = () => {
  const side = sides.find(s => s.kind === 'hide'), [x, z] = side.at(side.length); let best = -1e9, dir = 0
  for (let a = 0; a < 6.283; a += .05) { let v = 0; for (let d = 4; d <= 12; d += 2) v -= wet(x + Math.sin(a) * d, z - Math.cos(a) * d); if (v > best) { best = v; dir = a } }
  return {x, z, dir}
}
/** Boards from the bank to the hide, on short legs, with a kerb on both sides and two rails over the last few metres. */
function boardwalk(T, d, line, inside, walls) {
  const P = [0]; for (let i = 1; i < d.points.length; i++) P.push(P[i - 1] + Math.hypot(d.points[i][0] - d.points[i - 1][0], d.points[i][1] - d.points[i - 1][1]))
  const curve = new THREE.CatmullRomCurve3(d.points.map(([x, z]) => new THREE.Vector3(x, 0, z))), L = curve.getLength(), at = s => { const t = clamp(s / L, 0, 1), p = curve.getPointAt(t), q = curve.getTangentAt(t); return {x: p.x, z: p.z, r: [-q.z, q.x], q: [q.x, q.z]} }, w = d.width / 2, R = random(12), edge = (s, k, y) => { const o = at(s); return [o.x + o.r[0] * k, d.y + y, o.z + o.r[1] * k] }
  let end = L; while (end > 1 && inside(at(end).x, at(end).z)) end -= .05
  for (let s = .06; s < end; s += .148) { const o = (R() - .5) * .03; T.beam(edge(s, -w - .02 + o, -.02), edge(s, w + .02 + o, -.02 + (R() - .5) * .006), .138, .04) }
  for (const k of [-1, 1]) {
    for (let s = .05; s < end; s += 2.4) { const e = Math.min(end, s + 2.36); T.beam(edge(s, k * (w - .05), .075), edge(e, k * (w - .05), .075), .06, .11, [0, 1, 0], .9); T.beam(edge(s, k * (w - .22), -.12), edge(e, k * (w - .22), -.12), .07, .15, [0, 1, 0], .5); T.beam(edge(s, k * (w - .22), -1.1), edge(s, k * (w - .22), -.05), .1, .1, [1, 0, 0], .5) }
    const from = end - 3.4; for (const s of [from, from + 1.7, end - .06]) T.beam(edge(s, k * (w + .02), -.3), edge(s, k * (w + .02), 1.04), .09, .09, [at(s).q[0], 0, at(s).q[1]], .8); for (const h of [.55, .98]) for (const s of [from, from + 1.7]) T.beam(edge(s - .05, k * (w - .04), h), edge(Math.min(end, s + 1.7), k * (w - .04), h), .04, .12, [0, 1, 0], .95); walls.run([from, from + 1.7, end].map(s => { const [x, , z] = edge(s, k * w, 0); return [x, z] }), .05)
  }
  // Two posts mark where the way to the hide leaves the trail, one of them with a small plate.
  const [x0, z0] = line.at(3), h = line.heading(3), S = new Timber(), a = [Math.cos(h), Math.sin(h)]; for (const k of [-1, 1]) walls.round(x0 + a[0] * k * 1.3, z0 + a[1] * k * 1.3, .062), S.post(x0 + a[0] * k * 1.3, z0 + a[1] * k * 1.3, height(x0 + a[0] * k * 1.3, z0 + a[1] * k * 1.3) - .3, height(x0 + a[0] * k * 1.3, z0 + a[1] * k * 1.3) + 1.02, .062, 1.2)
  return {posts: S, plate: {x: x0 + a[0] * 1.3 - Math.sin(h) * .072, z: z0 + a[1] * 1.3 + Math.cos(h) * .072, h}}
}
/** Baumea Bird Hide: a dark box of upright palings on the reed edge, with a doorway at the right, one long opening at eye height and a flat iron roof on heavy beams. */
export async function hide(stage) { const live = places(stage); return Object.assign(await live.build('hide', 300, dress), live) }
function dress({tex, here: scene, shade: shadowScene, walls}) {
  const side = sides.find(s => s.kind === 'hide'), {x, z, dir} = lakeSide(), f = [Math.sin(dir), -Math.cos(dir)], r = [Math.cos(dir), Math.sin(dir)], walk = decks.find(d => d.kind === 'hide'), y = walk?.y ?? Math.max(.62, height(x, z) + .08)
  const at = (a, h, b) => [x + r[0] * a + f[0] * b, y + h, z + r[1] * a + f[1] * b], T = new Timber(), F = [r[0], 0, r[1]], G = [f[0], 0, f[1]], neg = v => v.map(q => -q), up = [0, 1, 0], R = random(31)
  const {left, right, back, front} = HUT, sill = 1.05, head = 1.93, top = b => lerp(2.34, 2.52, (b - back) / (front - back))
  for (let b = back; b < front; b += .15) T.beam(at(left, -.03, b + .07), at(right, -.03, b + .07), .14, .045, up, .8, up)
  for (const a of [left, right]) for (const b of [back, front]) T.beam(at(a, -1.3, b), at(a, top(b), b), .12, .12, F, .75)
  T.beam(at(-.56, 0, back), at(-.56, top(back), back), .1, .1, F, .75); for (const a of [left + 1.27, left + 2.54]) { T.beam(at(a, -1.3, front - .1), at(a, sill, front - .1), .1, .1, F, .7); T.beam(at(a, head, front - .1), at(a, top(front), front - .1), .1, .1, F, .7) }
  /** Palings side by side from p to q, with cracks between them that let slivers of light in. */
  const palings = (p, q, h0, h1, out) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / .112), side = [0, 1, 2].map(i => ((q[0] - p[0]) * F[i] + (q[1] - p[1]) * G[i]) / L); for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = lerp(p[0], q[0], t), b = lerp(p[1], q[1], t), low = h0(b) + (h0(b) < .1 ? (R() - .5) * .03 : 0); T.beam(at(a, low, b), at(a, h1(b) - R() * .012, b), .1, .02, out, .8 + R() * .3, neg(out)) } }
  const flat = v => () => v, out = .07
  palings([left, back - out], [-.6, back - out], flat(-.08), top, neg(G))
  palings([left - out, back], [left - out, front], flat(-.08), top, neg(F)); palings([right + out, back], [right + out, front], flat(-.08), top, F)
  palings([left, front + out], [right, front + out], flat(-.12), flat(sill - .02), G); palings([left, front + out], [right, front + out], flat(head), top, G)
  // Rails that the palings are nailed to.
  for (const h of [.3, 2.2]) { T.beam(at(left, h, back), at(-.56, h, back), .045, .09, up, .5); for (const a of [left, right]) T.beam(at(a, h, back), at(a, h, front), .045, .09, up, .5) } T.beam(at(left, .4, front), at(right, .4, front), .045, .09, up, .5)
  T.beam(at(-.56, 2.1, back), at(right, 2.1, back), .06, .14, up, .6)
  T.beam(at(left, sill, front - .11), at(right, sill, front - .11), .42, .045, up, 1.35); T.beam(at(left, head, front), at(right, head, front), .1, .1, up, .6) // the ledge, and the top of the opening
  for (const b of [back - .02, front + .02]) T.beam(at(left - .5, top(b) + .1, b), at(right + .5, top(b) + .1, b), .09, .2, up, .6); for (let a = left - .3; a < right + .4; a += .88) T.beam(at(a, top(back) + .25 - .06, back - .5), at(a, top(front) + .25 + .06, front + .6), .06, .12, up, .55)
  const gate = walk && boardwalk(T, walk, side, (px, pz) => { const dx = px - x, dz = pz - z, a = dx * r[0] + dz * r[1], b = dx * f[0] + dz * f[1]; return b > back - .02 && a > left && a < right }, walls)
  { const [x0, , z0] = at(left, 0, (back + front) / 2), [x1, , z1] = at(right, 0, (back + front) / 2); decks.push({points: [[x0, z0], [x1, z1]], width: front - back, y, kind: 'hut', over: 1}) } // its floor goes from wall to wall, not only where the boards come in
  { const q = (a, b) => [x + r[0] * a + f[0] * b, z + r[1] * a + f[1] * b]; walls.run([q(-.6, back), q(left, back), q(left, front), q(right, front), q(right, back)], .08).line(q(left, front - .2), q(right, front - .2), .2) }
  const wood = new THREE.Mesh(T.geometry(), timberMaterial(tex, [.74, .66, .58])); scene.add(wood); shadowScene.add(new THREE.Mesh(wood.geometry, flatDepth()))
  if (gate) {
    const posts = new THREE.Mesh(gate.posts.geometry(), timberMaterial(tex, [.60, .58, .50])); scene.add(posts); shadowScene.add(new THREE.Mesh(posts.geometry, flatDepth()))
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#2f4034'; g.fillRect(0, 0, 256, 160); g.strokeStyle = g.fillStyle = '#e6e2d2'; g.lineWidth = 4; g.strokeRect(9, 9, 238, 142); g.textAlign = 'center'; g.font = '700 34px "National Park", sans-serif'; g.fillText('Baumea', 128, 70); g.fillText('Bird Hide', 128, 112)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(.22, .1375), pictureMaterial(c)); plate.position.set(gate.plate.x, height(gate.plate.x, gate.plate.z) + .84, gate.plate.z); plate.rotation.y = -gate.plate.h; scene.add(plate)
  }
  // Ribbed iron on the roof. Its underside is what you see from the bench, so it is dark there.
  const S = new Solid(), rise = b => lerp(.32, .40, (b - back + .5) / (front - back + 1.1)), roof = (b0, b1) => { const n = Math.round((right - left + 1.1) / .2); for (const [lift, c] of [[.012, [.40, .41, .40]], [0, [.055, .052, .05]]]) for (let i = 0; i < n; i++) for (const [u0, u1, h0, h1] of [[0, .62, 0, 0], [.62, .72, 0, .024], [.72, .90, .024, .024], [.90, 1, .024, 0]]) { const o = S.p.length / 3, a = left - .55 + i * .2; for (const [u, h, b] of [[u0, h0, b0], [u1, h1, b0], [u1, h1, b1], [u0, h0, b1]]) { S.p.push(...at(a + u * .2, top(b) + rise(b) + h + lift, b)); S.c.push(...c); S.b.push(0) } S.i.push(o, o + 1, o + 2, o, o + 2, o + 3) } }
  roof(back - .55, front + .65)
  // Pop's things on the shelf.
  const ledge = sill + .0225, mid = -.9, can = (a, b, rad, h, c, top) => S.loft([[...at(a, ledge, b), rad, rad], [...at(a, ledge + h * .74, b), rad, rad], [...at(a, ledge + h * .78, b), rad * .86, rad * .86, top], [...at(a, ledge + h, b), rad * .86, rad * .86, top]], 16, c)
  can(mid + .78, front - .17, .045, .29, [.035, .11, .075], [.42, .42, .40]); can(mid + .60, front - .13, .036, .075, [.42, .42, .40], [.05, .03, .02])
  const radio = at(mid - .82, ledge + .085, front - .15), old = S.p.length; S.box(0, 0, 0, .1, .17, .05, [.045, .045, .042]); S.box(-.02, .02, .027, .045, .05, .004, [.16, .15, .12]); S.loft([[.035, .085, 0, .006, .006], [.035, .27, 0, .004, .004]], 6, [.03, .03, .03])
  for (let i = old; i < S.p.length; i += 3) { const [a, h, b] = [S.p[i], S.p[i + 1], S.p[i + 2]]; S.p[i] = radio[0] + r[0] * a - f[0] * b; S.p[i + 1] = radio[1] + h; S.p[i + 2] = radio[2] + r[1] * a - f[1] * b }
  const things = new THREE.Mesh(S.geometry(), solidMaterial(.35)); scene.add(things); shadowScene.add(new THREE.Mesh(things.geometry, flatDepth()))
  const c = document.createElement('canvas'); c.width = 720; c.height = 480
  const book = new THREE.Mesh(new THREE.PlaneGeometry(.42, .28), pictureMaterial(c)); book.position.set(...at(mid - .1, ledge + .004, front - .185)); book.rotation.order = 'YXZ'; book.rotation.set(-Math.PI / 2, -dir - .1, 0); scene.add(book)
  return {eye: new THREE.Vector3(...at(mid, 1.6, .1)), dir, y, book, canvas: c}
}
