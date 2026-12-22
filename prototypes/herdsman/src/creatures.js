// Animals to spot. The woods have a wagtail on the bridge rail and a turtle by the creek. Any stretch can ask for the birds of the lake
// in its settings: birds=[(kind, metres along the path, metres to the right of it, how many)], left being less than nothing.
//   on foot: swamphen, ibis, egret. On the water: coot, duck, pelican, swans.
import * as THREE from 'three'
import {BRIDGE, DECK, data, height, lerp, noise, pathDistance, random, smooth, trail, wet} from './world.js'
import {OUT, material} from './light.js'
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

// The birds of the lake. Parts are numbered: 0 body, 1 neck and head, which turn about `neck`, 2 and 3 legs, which swing from `hip`.
const BIRDS = {
  swamphen: {name: 'Purple swamphens', many: 2, neck: [.29, .09], hip: [.23, -.01], dip: 1.25, range: 14, shape(S) {
    const B = [.026, .034, .135], K = [.018, .020, .026], RED = [.50, .035, .02], L = [.34, .10, .07]
    S.loft([[0, .285, -.185, .006, .006, [.7, .7, .68]], [0, .275, -.15, .035, .03, [.7, .7, .68]], [0, .262, -.09, .062, .056, K], [0, .255, -.01, .078, .076], [0, .265, .06, .070, .076], [0, .295, .105, .045, .052], [0, .32, .12, .02, .02]], 12, B)
    for (const s of [-1, 1]) S.loft([[s * .012, .30, -.19, .008, .008], [s * .045, .285, -.10, .030, .040], [s * .060, .278, .0, .026, .046], [s * .052, .275, .07, .012, .02]], 8, K)
    S.bone = 1; S.loft([[0, .285, .085, .046, .05], [0, .34, .125, .030, .030], [0, .39, .14, .025, .024], [0, .425, .15, .026, .026]], 10, B); S.ball(0, .435, .158, .026, .027, .034, B)
    S.loft([[0, .468, .160, .012, .008], [0, .458, .178, .014, .016], [0, .442, .205, .011, .014], [0, .425, .235, .003, .004]], 8, RED)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .032, .23, -.01, .018, .018, B], [s * .033, .17, -.018, .009, .009], [s * .034, .09, -.026, .0065, .0065], [s * .036, .008, -.004, .006, .006]], 6, L, {side: [1, 0, 0]}); for (const a of [-.5, 0, .5]) S.loft([[s * .036, .006, -.004, .005, .004], [s * .036 + Math.sin(a) * .075, .004, Math.cos(a) * .075, .003, .003]], 5, L, {side: [0, 1, 0]}) }
  }},
  ibis: {name: 'White ibis', many: 5, neck: [.40, .15], hip: [.31, -.02], dip: 1.5, range: 24, shape(S) {
    const W = [.62, .60, .54], K = [.022, .020, .020], P = [.10, .075, .07]
    S.loft([[0, .37, -.27, .010, .010, K], [0, .375, -.235, .045, .035, K], [0, .37, -.19, .072, .062, [.40, .38, .34]], [0, .36, -.07, .098, .095], [0, .365, .05, .092, .10], [0, .40, .13, .058, .070], [0, .44, .165, .028, .030]], 14, W)
    for (const s of [-1, 1]) S.loft([[s * .02, .40, -.29, .010, .012, K], [s * .055, .395, -.19, .030, .050, [.30, .28, .25]], [s * .075, .39, -.05, .028, .066], [s * .062, .38, .07, .012, .03]], 8, W)
    S.bone = 1; S.loft([[0, .40, .13, .050, .056], [0, .47, .19, .028, .030], [0, .535, .205, .019, .019, [.28, .25, .23]], [0, .59, .205, .016, .016, K], [0, .625, .222, .018, .018, K]], 10, W); S.ball(0, .632, .236, .021, .022, .030, K)
    S.loft([[0, .632, .258, .010, .011], [0, .622, .305, .008, .009], [0, .595, .355, .0065, .007], [0, .555, .395, .005, .006], [0, .512, .418, .003, .004]], 7, K)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .038, .31, -.02, .024, .024, W], [s * .038, .235, -.03, .009, .009], [s * .038, .12, -.04, .007, .007], [s * .040, .008, -.012, .006, .006]], 6, P); S.loft([[s * .04, .006, -.03, .005, .004], [s * .04, .005, .055, .007, .003]], 5, P, {side: [1, 0, 0]}) }
  }},
  egret: {name: 'Great egret', many: 1, neck: [.60, .14], hip: [.50, -.02], dip: .35, range: 34, shape(S) {
    const W = [.76, .76, .73], K = [.025, .022, .020], Y = [.62, .36, .04]
    S.loft([[0, .53, -.30, .010, .008], [0, .55, -.22, .045, .035], [0, .565, -.09, .082, .078], [0, .585, .04, .078, .082], [0, .62, .12, .046, .058], [0, .65, .15, .02, .024]], 14, W); for (const s of [-1, 1]) S.loft([[s * .02, .54, -.31, .010, .012], [s * .05, .58, -.15, .026, .05], [s * .058, .60, .0, .024, .058], [s * .045, .60, .09, .01, .02]], 8, W)
    S.bone = 1; S.loft([[0, .60, .11, .040, .046], [0, .68, .20, .024, .026], [0, .76, .215, .017, .018], [0, .83, .165, .014, .015], [0, .905, .145, .0135, .014], [0, .965, .172, .015, .015]], 10, W); S.ball(0, .972, .195, .018, .019, .036, W); S.loft([[0, .972, .225, .010, .011], [0, .966, .28, .006, .007], [0, .960, .335, .002, .002]], 7, Y)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .034, .52, -.02, .020, .020, W], [s * .034, .43, -.03, .008, .008], [s * .034, .22, -.04, .006, .006], [s * .036, -.05, -.015, .006, .006]], 6, K) }
  }},
  coot: {name: 'Coots', many: 4, floats: true, neck: [.10, .10], dip: .5, range: 40, shape(S) {
    const B = [.030, .031, .034], K = [.014, .014, .015], W = [.78, .75, .70]
    S.loft([[0, .075, -.17, .010, .010], [0, .06, -.13, .055, .040], [0, .045, -.04, .085, .070], [0, .045, .05, .078, .070], [0, .07, .11, .046, .050], [0, .10, .13, .02, .02]], 12, B); S.bone = 1; S.loft([[0, .08, .095, .040, .042], [0, .14, .125, .026, .026], [0, .18, .13, .024, .024]], 10, K); S.ball(0, .192, .138, .025, .026, .031, K); S.loft([[0, .218, .152, .008, .006], [0, .202, .172, .010, .013], [0, .185, .205, .003, .004]], 7, W)
  }},
  duck: {name: 'Black ducks', many: 3, floats: true, neck: [.12, .15], dip: .5, range: 34, shape(S) {
    const B = [.085, .058, .036], D = [.045, .032, .024], F = [.34, .28, .19], G = [.12, .13, .12]
    S.loft([[0, .115, -.27, .012, .008, D], [0, .085, -.21, .055, .035, D], [0, .055, -.09, .098, .075], [0, .055, .05, .095, .078], [0, .075, .14, .060, .058], [0, .10, .17, .025, .025]], 14, B); for (const s of [-1, 1]) S.loft([[s * .02, .13, -.25, .010, .012], [s * .070, .105, -.12, .024, .045], [s * .078, .09, .03, .018, .045], [s * .055, .08, .11, .008, .02]], 8, D)
    S.bone = 1; S.loft([[0, .09, .14, .045, .045], [0, .16, .175, .028, .028, [.18, .14, .09]], [0, .205, .185, .026, .027, F]], 10, B); S.ball(0, .225, .198, .029, .030, .044, F); S.loft([[0, .252, .165, .012, .008], [0, .257, .198, .020, .008], [0, .240, .236, .010, .006]], 8, D); for (const s of [-1, 1]) S.loft([[s * .026, .229, .170, .004, .006], [s * .029, .229, .20, .004, .006], [s * .018, .222, .235, .004, .005]], 5, D); S.loft([[0, .222, .232, .014, .013], [0, .212, .262, .014, .007], [0, .207, .288, .011, .004]], 8, G)
  }},
  pelican: {name: 'Australian pelicans', many: 2, floats: true, neck: [.30, .36], dip: .16, range: 70, shape(S) {
    const W = [.76, .75, .71], K = [.022, .021, .022], P = [.72, .36, .30], Q = [.66, .42, .30]
    S.loft([[0, .27, -.60, .03, .015, K], [0, .24, -.50, .13, .07, K], [0, .19, -.28, .225, .155], [0, .17, 0, .255, .19], [0, .19, .24, .20, .17], [0, .26, .38, .11, .12], [0, .32, .43, .05, .05]], 18, W); for (const s of [-1, 1]) S.loft([[s * .06, .32, -.58, .03, .03, K], [s * .155, .32, -.34, .075, .085, K], [s * .20, .31, -.08, .062, .105, [.35, .35, .34]], [s * .185, .29, .14, .040, .08, K], [s * .13, .27, .27, .012, .02, K]], 10, K)
    S.bone = 1; S.loft([[0, .28, .33, .095, .105], [0, .42, .43, .062, .066], [0, .56, .42, .046, .046], [0, .68, .375, .040, .040], [0, .775, .375, .041, .042]], 14, W); S.ball(0, .80, .40, .046, .048, .072, W); for (const s of [-1, 1]) S.ball(s * .036, .812, .425, .012, .017, .020, [.70, .50, .12], 4, 8)
    S.loft([[0, .802, .455, .030, .020], [0, .775, .60, .024, .010], [0, .735, .76, .024, .008], [0, .712, .84, .010, .008, [.40, .30, .50]]], 9, P); S.loft([[0, .770, .455, .022, .030], [0, .735, .56, .022, .042], [0, .715, .69, .016, .026], [0, .708, .82, .006, .006]], 9, Q)
  }}
}
const birdMaterial = ({neck: [ny, nz], hip: [hy, hz] = [0, 0]}) => material({
  side: THREE.DoubleSide, vertex: `in vec3 tone;in float bone;in vec4 iA;in vec3 iB;out vec3 vP,vN,vC;
  vec2 turn(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
  void main(){vec3 p=position,n=normal;float d=distance(iA.xz,cameraPosition.xz);
    // Legs no thinner than a pixel, so they do not flicker.
    if(bone>1.5){p.xz+=n.xz*max(0.,d*pix*.55-.006);float a=iB.z*(bone>2.5?1.:-1.);p.yz=turn(p.yz-vec2(${hy},${hz}),a)+vec2(${hy},${hz});n.yz=turn(n.yz,a);}
    else if(bone>.5){float k=iB.y*smoothstep(0.,.07,length(p.yz-vec2(${ny},${nz})));p.yz=turn(p.yz-vec2(${ny},${nz}),k)+vec2(${ny},${nz});n.yz=turn(n.yz,k);}
    float c=cos(iA.w),s=sin(iA.w);p*=iB.x;vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vC;void main(){if(vP.y<clipY)discard;vec3 col=shade(vC*(.86+.28*vnoise(vP.xz*70.+vP.y*53.)),normalize(vN),vP,1.,.08,.10);${OUT}}`
})
/** A few birds of one kind about one spot. Where each is follows from the time alone, except that birds on foot keep out of a runner's way. */
class Flock {
  constructor(kind, s, side, many, scene, mirror) {
    const K = this.K = BIRDS[kind], S = new Solid(), n = this.n = many ?? K.many, h = trail.heading(s), [tx, tz] = trail.at(s), R = random(Math.round(s * 7 + side * 13) + 3)
    this.id = kind; this.x = tx + Math.cos(h) * side; this.z = tz + Math.sin(h) * side; this.birds = Array.from({length: n}, (_, i) => ({seed: R() * 99, k: 1.06 + (R() - .5) * .16, a: i / n * 6.283 + R(), r: n > 1 ? .5 + R() * (K.floats ? 1.9 : 1.4) : 0, pos: new THREE.Vector3(), rot: R() * 6.283, away: 0}))
    K.shape(S); const g = new THREE.InstancedBufferGeometry(), q = S.geometry(); for (const k in q.attributes) g.setAttribute(k, q.attributes[k]); g.setIndex(q.index); g.instanceCount = n
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(this.x, 1, this.z), 9)
    this.mesh = new THREE.Mesh(g, birdMaterial(K)); this.mesh.layers.enable(mirror); scene.add(this.mesh); this.stops = this.birds.map(b => K.floats ? null : this.ground(b))
    this.near = this.birds[0]; this.target = {id: kind, name: n > 1 ? K.name : K.name.replace(/s$/, ''), at: () => this.near.pos, range: K.range, live: () => true}
  }
  /** Eight dry places to walk between, off the path. An egret may stand in the shallows. */
  ground(b) { const R = random(Math.round(b.seed * 1000)), wade = this.id === 'egret', ok = (x, z) => pathDistance(x, z) > 1.8 && wet(x, z) > (wade ? -.9 : .15), reach = wade ? .7 : 1.9, x0 = this.x + Math.cos(b.a) * b.r, z0 = this.z + Math.sin(b.a) * b.r, out = []; let last = [x0, z0]; for (let i = 0; i < 8; i++) { for (let t = 0; t < 12; t++) { const a = R() * 6.283, r = Math.sqrt(R()) * reach, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (ok(x, z)) { last = [x, z]; break } } out.push(last) } return out }
  update(t, dt, eye) {
    const {K} = this; let best = 1e9; const away = Math.hypot(this.x - eye.x, this.z - eye.z); this.mesh.visible = away < K.range * 5; if (!this.mesh.visible) return
    this.birds.forEach((b, i) => {
      let dip = 0, swing = 0
      if (K.floats) { // slow loops, everybody facing roughly the way they go
        const w = K.range > 60 ? .022 : .05, p = t * w + b.seed * .07, r = 2.6, u = this.x + Math.cos(b.a) * b.r + Math.sin(p * 1.7 + b.a) * r, v = this.z + Math.sin(b.a) * b.r + Math.cos(p * 1.3 + b.seed) * r, vx = Math.cos(p * 1.7 + b.a) * 1.7, vz = -Math.sin(p * 1.3 + b.seed) * 1.3
        b.pos.set(u, -.012 + Math.sin(t * 1.5 + b.seed) * .005, v); b.rot = Math.atan2(vx, vz); dip = Math.max(0, noise(t * .35 + b.seed, 5) - .62) * 2.4 * K.dip + Math.sin(t * 2.2 + b.seed) * .03
      } else {
        const still = this.id === 'egret', T = still ? 17 : 6.5, p = t / T + b.seed, k = Math.floor(p), f = p - k, S = this.stops[i], A = S[k % 8], B = S[(k + 1) % 8], go = still ? .3 : .42, e = smooth(0, go, f), dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), x = A[0] + dx * e, z = A[1] + dz * e, dd = Math.hypot(x - eye.x, z - eye.z)
        // A runner coming close sends them a couple of steps off, away from the path.
        b.away = lerp(b.away, smooth(5.5, 2.2, dd) * (still ? 0 : 1.5), 1 - Math.exp(-dt * 2.2)); const ox = (x - eye.x) / (dd || 1), oz = (z - eye.z) / (dd || 1), X = x + ox * b.away, Z = z + oz * b.away, walk = f < go && l > .15 ? Math.sin(f / go * Math.PI) : 0, run = Math.min(1, Math.abs(b.away - (b.was ?? 0)) / Math.max(dt, .001) * 1.2); b.was = b.away
        const want = run > .15 ? Math.atan2(ox, oz) : l > .15 ? Math.atan2(dx, dz) : b.rot; let turn = want - b.rot; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); b.rot += turn * (1 - Math.exp(-Math.min(dt, 1) * 5))
        b.pos.set(X, still ? Math.max(-.25, height(X, Z)) : height(X, Z), Z); swing = Math.sin(t * (6 + run * 9) + b.seed) * .5 * Math.max(walk, run)
        const peck = f > go ? smooth(go, go + .06, f) * smooth(1, .93, f) : 0; dip = still ? K.dip * smooth(.45, .62, noise(t * .16 + b.seed, 2)) - .05 : K.dip * peck * (1 - run) * smooth(-.35, .4, Math.sin(t * 2.6 + b.seed * 3)) + walk * .06 * Math.sin(t * 12 + b.seed)
      }
      this.a.setXYZW(i, b.pos.x, b.pos.y, b.pos.z, b.rot); this.b.setXYZ(i, b.k, dip, swing); const d = b.pos.distanceTo(eye); if (d < best) { best = d; this.near = b }
    }); this.a.needsUpdate = this.b.needsUpdate = true
  }
}
export class Creatures {
  constructor(scene, mirror, lake) {
    const mat = solidMaterial(.18), wet_ = solidMaterial(.5), add = (g, m) => { const k = new THREE.Mesh(g, m); k.layers.enable(mirror); scene.add(k); return k }
    this.targets = []
    // Swans, out from the hide or wherever `lake` says there is open water to look at.
    this.flocks = []; for (const [kind, s, side, many] of data.birds ?? []) {
      if (kind !== 'swans') { this.flocks.push(new Flock(kind, s, side, many, scene, mirror)); continue }
      const h = trail.heading(s), [x, z] = trail.at(s), far = Math.sign(side) * (Math.abs(side) - 13); lake ??= {x: x + Math.cos(h) * far, z: z + Math.sin(h) * far, dir: h + Math.sign(side) * Math.PI / 2}
    }
    if (lake) this.addSwans(lake, add, mat); if (BRIDGE) this.addBridge(scene, add, mat, wet_)
    const eye = new THREE.Vector3(); for (const f of this.flocks) { this.targets.push(f.target); eye.set(f.x, 0, f.z + 40); f.update(0, 9, eye); f.mesh.visible = true }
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
  update(t, dt, eye) { for (const f of this.flocks) f.update(t, dt, eye); if (this.swans) this.swim(t); if (this.bird) this.perched(t, dt, eye) }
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
