// Three animals to spot: a wagtail on the bridge rail, a turtle by the creek, and black swans on the lake.
import * as THREE from 'three'
import {BRIDGE, DECK, noise, smooth, wet} from './world.js'
import {Solid, solidMaterial} from './solid.js'

function swanShape(young) {
  const S = new Solid(), B = young ? [.30, .28, .25] : [.022, .021, .022], W = young ? [.36, .34, .30] : [.04, .038, .038], bill = young ? [.10, .09, .09] : [.42, .035, .03]
  S.loft([[0, .20, -.56, .03, .02], [0, .19, -.44, .13, .07], [0, .15, -.24, .215, .14], [0, .13, 0, .245, .17], [0, .13, .22, .20, .165], [0, .16, .37, .11, .13], [0, .20, .43, .05, .06]], 18, B)
  for (const s of [-1, 1]) S.loft([[s * .10, .26, -.50, .03, .02], [s * .15, .25, -.34, .085, .055], [s * .175, .245, -.1, .10, .085], [s * .155, .235, .13, .07, .08], [s * .11, .22, .25, .02, .03]], 12, W)
  const neck = [[.16, .35, .078], [.27, .43, .058], [.42, .445, .044], [.58, .40, .037], [.72, .355, .034], [.82, .37, .035], [.875, .42, .038]]
  S.loft(neck.map(([y, z, r]) => [0, y, z, r, r]), 12, B); S.ball(0, .885, .445, .042, .044, .062, B)
  S.loft([[0, .885, .485, .026, .026], [0, .872, .53, .020, .018], [0, .862, .575, .016, .010], [0, .858, .60, .008, .006]], 10, bill)
  return S.geometry()
}
function turtleShape() {
  const S = new Solid(), D = [.055, .048, .030], K = [.10, .095, .06]
  S.loft([[0, .02, -.15, .03, .012], [0, .035, -.12, .085, .035], [0, .045, -.03, .108, .058], [0, .045, .06, .095, .050], [0, .035, .12, .05, .022]], 16, D)
  S.loft([[0, .03, .10, .022, .018], [.02, .045, .17, .018, .015], [.045, .075, .22, .017, .014], [.06, .095, .25, .022, .014], [.066, .096, .285, .012, .008]], 10, K, {side: [1, 0, 0]})
  for (const [x, z] of [[-.10, .07], [.10, .07], [-.09, -.10], [.09, -.10]]) S.loft([[x * .8, .025, z, .020, .013], [x * 1.45, .008, z * 1.2, .024, .008]], 8, K, {side: [0, 0, 1]})
  return S.geometry()
}
function wagtailShape() {
  const B = [.018, .018, .02], W = [.62, .62, .60], body = new Solid(), tail = new Solid()
  body.loft([[0, .062, -.045, .010, .010], [0, .058, -.02, .024, .022], [0, .062, .012, .027, .026], [0, .082, .034, .021, .022], [0, .10, .044, .010, .010]], 12, B); body.ball(0, .047, .012, .020, .017, .028, W); body.ball(0, .104, .043, .019, .019, .021, B); body.loft([[0, .104, .060, .005, .004], [0, .102, .080, .001, .001]], 6, B)
  for (const s of [-1, 1]) { body.loft([[s * .009, .035, .006, .0018, .0018], [s * .010, .0, .010, .0016, .0016]], 5, B); body.ball(s * .014, .1135, .054, .004, .0022, .008, W, 4, 6) }
  tail.loft([[0, 0, 0, .008, .004], [0, .008, -.05, .013, .003], [0, .014, -.10, .019, .002]], 8, B); return [body.geometry(), tail.geometry()]
}
export class Creatures {
  constructor(scene, mirror, lake) {
    const mat = solidMaterial(.18), wet_ = solidMaterial(.5), add = (g, m) => { const k = new THREE.Mesh(g, m); k.layers.enable(mirror); scene.add(k); return k }
    this.targets = []
    // Swans, out from the hide or wherever `lake` says there is open water to look at.
    if (lake) this.addSwans(lake, add, mat); if (BRIDGE) this.addBridge(scene, add, mat, wet_)
  }
  addSwans(lake, add, mat) {
    const old = swanShape(false), young = swanShape(true); this.lake = lake; this.swans = [[0, 0, 1, old], [-1.7, 1.2, .94, old], [-1.1, -.9, .42, young], [-1.9, -.6, .40, young], [-2.5, .1, .43, young]].map(([a, b, k, g]) => { const m = add(g, mat); m.scale.setScalar(k * 1.15); return {m, a, b, k} })
    this.targets.push({id: 'swans', name: 'Black swans', at: () => this.swans[0].m.position, range: 60, live: () => true})
  }
  addBridge(scene, add, mat, wet_) {
    // A turtle on a log, on the sunny side of the creek.
    let spot = [6, 8.4], best = 1e9; for (let x = -4; x <= 14; x += .5) for (const s of [-1, 1]) for (let d = 3; d < 7; d += .4) { const z = BRIDGE.z + s * d, w = wet(x, z), e = Math.abs(w + .45) + Math.abs(d - 4) * .25 + Math.abs(x - 3) * .06 + (s < 0 ? 0 : .3); if (e < best) { best = e; spot = [x, z] } }
    const log = new Solid(); log.loft([[-1.5, -.18, .3, .10, .10], [-.7, -.02, .1, .115, .11], [.2, .055, 0, .10, .10], [1.0, .15, -.15, .08, .08], [1.5, .27, -.25, .05, .05]], 12, [.17, .145, .12], {side: [0, 1, 0]})
    const l = add(log.geometry(), solidMaterial(.08)); l.position.set(spot[0], .02, spot[1]); this.turtle = add(turtleShape(), wet_); this.turtle.position.set(spot[0] + .15, .168, spot[1]); this.turtle.rotation.set(-.08, 1.9, 0, 'YXZ'); this.turtle.scale.setScalar(1.25)
    // Willie wagtail, on the right-hand rail.
    const [b, t] = wagtailShape(); this.bird = new THREE.Group(); this.bird.add(add(b, mat), this.tail = add(t, mat)); this.tail.position.set(0, .062, -.042); scene.add(this.bird); this.perch = new THREE.Vector3(6.4, DECK + 1.042, BRIDGE.z - BRIDGE.width / 2 - .05); this.bird.position.copy(this.perch); this.fly = -1; this.bird.scale.setScalar(1.35)
    this.targets.push(
      {id: 'wagtail', name: 'Willie wagtail', at: () => this.bird.position, range: 13, live: () => this.fly < .6},
      {id: 'turtle', name: 'Oblong turtle', at: () => this.turtle.position, range: 15, live: () => true})
  }
  update(t, dt, eye) { if (this.swans) this.swim(t); if (this.bird) this.perched(t, dt, eye) }
  swim(t) {
    const {x, z, dir} = this.lake, a = t * .035, far = 13 + Math.sin(a * 1.3) * 2.2, side = Math.sin(a) * 5.5, F = [Math.sin(dir), -Math.cos(dir)], R = [Math.cos(dir), Math.sin(dir)], vx = Math.cos(a) * 5.5, vf = Math.cos(a * 1.3) * 1.3 * 2.2, turn = Math.atan2(R[0] * vx + F[0] * vf, R[1] * vx + F[1] * vf)
    for (const s of this.swans) { const c = Math.cos(turn), q = Math.sin(turn), ox = s.a * q + s.b * c, oz = s.a * c - s.b * q, n = noise(t * .3 + s.a * 9, s.b * 5) - .5; s.m.position.set(x + F[0] * far + R[0] * side + ox + n * .25, -.015 + Math.sin(t * 1.3 + s.a) * .006, z + F[1] * far + R[1] * side + oz); s.m.rotation.y = turn + n * .35 }
  }
  perched(t, dt, eye) {
    this.turtle.rotation.x = -.08 + Math.max(0, Math.sin(t * .4)) * .02
    const d = eye.distanceTo(this.perch); if (this.fly < 0 && d < 2.9) this.fly = 0; if (d > 40) this.fly = -1
    if (this.fly >= 0) { this.fly += dt; const k = Math.min(1, this.fly / 2.6), e = k * k * (3 - 2 * k); this.bird.position.set(this.perch.x - e * 9, this.perch.y + Math.sin(e * 2.4) * 2.1 + Math.abs(Math.sin(this.fly * 21)) * .06, this.perch.z - e * 7); this.bird.rotation.y = -2.2; this.tail.rotation.set(0, 0, 0); this.bird.visible = k < 1 }
    else { const w = Math.sin(t * 5.5) * smooth(.15, .6, Math.sin(t * 1.1)); this.bird.visible = true; this.bird.position.copy(this.perch); this.bird.rotation.y = 1.2 + Math.round(noise(t * .5, 3) * 4) * .7; this.tail.rotation.set(-.35 - Math.max(0, w) * .3, w * .75, 0) }
  }
}
