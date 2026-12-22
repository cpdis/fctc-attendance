// The bird hide at the water's edge. Its place comes from the map. Its shape is a plain timber hide.
import * as THREE from 'three'
import {hide, height, wet} from './world.js'
import {Timber, timberMaterial, flatDepth} from './bridge.js'
import {Solid, solidMaterial, pictureMaterial} from './solid.js'

export const lakeSide = () => {
  const [x, z] = hide.at(hide.length); let best = -1e9, dir = 0
  for (let a = 0; a < 6.283; a += .05) { let v = 0; for (let d = 4; d <= 12; d += 2) v -= wet(x + Math.sin(a) * d, z - Math.cos(a) * d); if (v > best) { best = v; dir = a } }
  return {x, z, dir}
}
export function birdHide(tex, scene, shadowScene, mirror) {
  const {x, z, dir} = lakeSide(), f = [Math.sin(dir), -Math.cos(dir)], r = [Math.cos(dir), Math.sin(dir)], y = Math.max(.62, height(x, z) + .08)
  const at = (a, h, b) => [x + r[0] * a + f[0] * b, y + h, z + r[1] * a + f[1] * b], T = new Timber(), F = [r[0], 0, r[1]], G = [f[0], 0, f[1]], w = 1.75, near = -1.5, front = 1.15
  for (let b = near; b < front; b += .15) T.beam(at(-w, -.03, b), at(w, -.03, b), .14, .045, [0, 1, 0], .85)
  for (const a of [-w, w]) for (const [b, h] of [[near, 2.12], [front, 2.5]]) T.beam(at(a, -1.1, b), at(a, h, b), .1, .1, F, .6)
  const slats = (p, q, up, from, to, tone) => { for (let h = from; h < to; h += .152) T.beam(at(p[0], h, p[1]), at(q[0], h, q[1]), .024, .14, [0, 1, 0], tone) }
  slats([-w, front], [w, front], G, .06, 1.02, .5); slats([-w, front], [w, front], G, 1.98, 2.4, .5)
  for (const a of [-w, w]) { slats([a, near + .5], [a, front], F, .06, 1.02, .5); slats([a, near + .5], [a, front], F, 1.98, 2.2, .5) }
  T.beam(at(-w, 1.0, front - .17), at(w, 1.0, front - .17), .34, .04, [0, 1, 0], 1) // the shelf
  T.beam(at(-w, 1.95, front), at(w, 1.95, front), .09, .09, [0, 1, 0], .5)
  for (const a of [-w, 0, w]) T.beam(at(a, 2.16, near - .2), at(a, 2.56, front + .35), .05, .1, [0, 1, 0], .5)
  const wood = new THREE.Mesh(T.geometry(), timberMaterial(tex, [.92, .86, .78])); scene.add(wood); shadowScene.add(new THREE.Mesh(wood.geometry, flatDepth()))
  const S = new Solid(), sheet = (h0, h1, c) => { const o = S.p.length / 3; for (const [a, h, b] of [[-w - .2, h0, near - .3], [w + .2, h0, near - .3], [w + .2, h1, front + .45], [-w - .2, h1, front + .45]]) { S.p.push(...at(a, h, b)); S.c.push(...c); S.b.push(0) } S.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  sheet(2.21, 2.63, [.16, .17, .16]) // iron roof
  // Pop's things on the shelf.
  const can = (a, b, rad, h, c, top) => S.loft([[...at(a, 1.02, b), rad, rad], [...at(a, 1.02 + h * .74, b), rad, rad], [...at(a, 1.02 + h * .78, b), rad * .86, rad * .86, top], [...at(a, 1.02 + h, b), rad * .86, rad * .86, top]], 16, c)
  can(.78, front - .17, .045, .29, [.035, .11, .075], [.42, .42, .40]); can(.60, front - .13, .036, .075, [.42, .42, .40], [.05, .03, .02])
  const radio = at(-.82, 1.1, front - .15), old = S.p.length; S.box(0, 0, 0, .1, .17, .05, [.045, .045, .042]); S.box(-.02, .02, .027, .045, .05, .004, [.16, .15, .12]); S.loft([[.035, .085, 0, .006, .006], [.035, .27, 0, .004, .004]], 6, [.03, .03, .03])
  for (let i = old; i < S.p.length; i += 3) { const [a, h, b] = [S.p[i], S.p[i + 1], S.p[i + 2]]; S.p[i] = radio[0] + r[0] * a - f[0] * b; S.p[i + 1] = radio[1] + h; S.p[i + 2] = radio[2] + r[1] * a - f[1] * b }
  const things = new THREE.Mesh(S.geometry(), solidMaterial(.35)); scene.add(things); shadowScene.add(new THREE.Mesh(things.geometry, flatDepth()))
  const c = document.createElement('canvas'); c.width = 720; c.height = 480
  const book = new THREE.Mesh(new THREE.PlaneGeometry(.42, .28), pictureMaterial(c)); book.position.set(...at(-.1, 1.026, front - .185)); book.rotation.order = 'YXZ'; book.rotation.set(-Math.PI / 2, -dir - .1, 0); scene.add(book)
  return {eye: new THREE.Vector3(...at(0, 1.6, .1)), dir, y, book, canvas: c, floor: y}
}
