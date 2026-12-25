// The dirt mound and the western bridge: the low bridge over the drain, the wall and tennis court of the estate beside it,
// the horse ring behind the mound, dry grass and fallen sticks on its sides, and three birds.
import * as THREE from 'three'
import {decks, height, lerp, noise, pathDistance, random, smooth, wet} from '../world.js'
import {Timber, timberMaterial, flatDepth} from '../bridge.js'
import {Solid, solidMaterial} from '../solid.js'
import {Beds, blades, clump, shades} from '../plants.js'
import {material, OUT} from '../light.js'

// ---------------------------------------------------------------- walls, boards and the court, all in one mesh
const STONE = 0, BOARDS = 1, COURT = 2
class Built {
  constructor() { this.p = []; this.n = []; this.uv = []; this.k = []; this.i = [] }
  /** An upright box from one point on the ground to another. */
  run([ax, az], [bx, bz], y0, h, thick, kind) {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, t = thick / 2, at = (s, y, o) => [ax + ux * s - uz * o, y0 + y, az + uz * s + ux * o]
    const face = (q, n, uv) => { const o = this.p.length / 3; q.forEach((v, i) => { this.p.push(...v); this.n.push(...n); this.uv.push(...uv[i]); this.k.push(kind) }); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    for (const s of [-1, 1]) face([at(0, 0, t * s), at(l, 0, t * s), at(l, h, t * s), at(0, h, t * s)], [-uz * s, 0, ux * s], [[0, 0], [l, 0], [l, h], [0, h]])
    face([at(0, 0, -t), at(0, 0, t), at(0, h, t), at(0, h, -t)], [-ux, 0, -uz], [[0, 0], [thick, 0], [thick, h], [0, h]]); face([at(l, 0, -t), at(l, 0, t), at(l, h, t), at(l, h, -t)], [ux, 0, uz], [[0, 0], [thick, 0], [thick, h], [0, h]])
    face([at(0, h, -t), at(l, h, -t), at(l, h, t), at(0, h, t)], [0, 1, 0], [[0, h], [l, h], [l, h], [0, h]])
  }
  flat(x0, z0, x1, z1, y, kind) { const o = this.p.length / 3, X = (x1 - x0) / 2, Z = (z1 - z0) / 2; for (const [x, z, u, v] of [[x0, z0, -X, -Z], [x0, z1, -X, Z], [x1, z1, X, Z], [x1, z0, X, -Z]]) { this.p.push(x, y, z); this.n.push(0, 1, 0); this.uv.push(u, v); this.k.push(kind) } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  mesh() {
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.uv, 2], ['kind', this.k, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i)
    return new THREE.Mesh(g, material({
      side: THREE.DoubleSide, vertex: 'in float kind;out vec3 vP,vN;out vec2 vUv;flat out float vK;void main(){vP=position;vN=normal;vUv=uv;vK=kind;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragment: /* glsl */`in vec3 vP,vN;in vec2 vUv;flat in float vK;
      // A line of some width, which fades to its share of the surface once it is thinner than a pixel.
      float line(float d,float w){float e=length(vP-cameraPosition)*pix;return min(1.,w*2./e)*(1.-smoothstep(max(w-e*.5,0.),w+e*.5,abs(d)));}
      void main(){if(vP.y<clipY)discard;float near=smoothstep(40.,8.,length(vP-cameraPosition));vec3 a,n=normalize(vN);if(!gl_FrontFacing)n=-n;float gloss=.03;
        if(vK<.5){ // blocks of limestone in courses
          float row=floor(vUv.y/.19),q=vnoise(vec2(row*3.1+vP.x*.4,vP.z*.4+row)),r=vnoise(vec2(vP.x+vP.z,vP.y)*14.);a=mix(vec3(.50,.42,.28),vec3(.64,.57,.43),q)*mix(1.,.80+.4*r,near);a*=1.-.45*line(fract(vUv.y/.19+.5)*.19-.095,.006);a*=.72+.28*smoothstep(0.,.5,vUv.y);
        }else if(vK<1.5){ // grey boards, one beside the next
          float b=vUv.x/.145,i=floor(b);a=mix(vec3(.19,.17,.145),vec3(.33,.31,.275),hash1(vec2(i,floor(vP.x*.1))))*mix(1.,.8+.4*vnoise(vec2(vUv.x*60.,vUv.y*3.+i)),near);a*=1.-.8*line((fract(b+.5)-.5)*.145,.005);a*=1.-.35*smoothstep(.25,0.,vUv.y);
        }else if(vK<2.5){ // acrylic, with the lines of one court
          vec2 q=abs(vUv);a=vec3(.055,.135,.30)*(.86+.28*vnoise(vP.xz*.8));float w=.028,l=0.;
          l=max(l,line(q.x-5.485,w)*step(q.y,11.91));l=max(l,line(q.x-4.115,w)*step(q.y,11.91));l=max(l,line(q.y-11.885,w*1.4)*step(q.x,5.51));l=max(l,line(q.y-6.40,w)*step(q.x,4.14));l=max(l,line(q.x,w)*step(q.y,6.42));
          a=mix(a,vec3(.70),l);gloss=.12;
        }else a=vec3(.10,.11,.11);
        vec3 col=shade(a,n,vP,1.,0.,gloss);${OUT}}`
    }))
  }
}
// Wire, netting and thin posts let light through. The finer they look, the fainter they are, so they never glitter.
class Veil {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = [] }
  quad(a, b, c, d, n, tone, cover, wide) { const o = this.p.length / 3; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(...n); this.c.push(tone, cover, wide) } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  /** Netting between two points, and the posts and top wire that hold it. */
  fence([ax, az], [bx, bz], y, h, {cover = .22, tone = .10, gap = 3, wide = .06} = {}) {
    const l = Math.hypot(bx - ax, bz - az), u = [(bx - ax) / l, (bz - az) / l], n = [-u[1], 0, u[0]], at = (s, e, o = 0) => [ax + u[0] * s - u[1] * o, y + e, az + u[1] * s + u[0] * o]
    this.quad(at(0, 0), at(l, 0), at(l, h), at(0, h), n, tone, cover, 9); this.quad(at(0, h - .03), at(l, h - .03), at(l, h + .03), at(0, h + .03), n, tone, 1, .06); const N = Math.max(1, Math.round(l / gap))
    for (let k = 0; k <= N; k++) { const s = l * k / N, w = wide / 2; this.quad(at(s - w, 0), at(s + w, 0), at(s + w, h), at(s - w, h), n, tone, 1, wide); this.quad(at(s, 0, -w), at(s, 0, w), at(s, h, w), at(s, h, -w), [u[0], 0, u[1]], tone, 1, wide) }
  }
  mesh() {
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['look', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(this.i)
    return new THREE.Mesh(g, material({side: THREE.DoubleSide, alphaToCoverage: true, vertex: 'in vec3 look;out vec3 vP,vN;out vec2 vL;void main(){vP=position;vN=normal;vL=vec2(look.x,look.y*min(1.,look.z/(distance(vP,cameraPosition)*pix)));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragment: `in vec3 vP,vN;in vec2 vL;void main(){if(vP.y<clipY||vL.y<.08)discard;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 col=shade(vec3(vL.x),n,vP,1.,0.,.1);${OUT}outColor.a=vL.y;}`}))
  }
}

// ---------------------------------------------------------------- birds, each about life size and a little over, facing +z
const wing = (rings, s) => { const S = new Solid(); S.loft(rings.map(([x, y, z, w, t, c]) => [x * s, y, z, w, t, c]), 8, [.1, .1, .1], {side: [0, 0, 1]}); return S.geometry() }
function beeEater() {
  const S = new Solid(), G = [.075, .20, .070], T = [.035, .20, .24], O = [.52, .23, .035], Y = [.72, .42, .045], K = [.014, .014, .018]
  S.loft([[0, 0, -.066, .008, .006, T], [0, 0, -.038, .019, .016, T], [0, -.002, 0, .0255, .024, G], [0, .001, .03, .023, .022, G], [0, .006, .05, .0175, .0175, G], [0, .013, .064, .0168, .0165, O], [0, .014, .080, .0125, .0115, O], [0, .013, .089, .006, .006, K]], 12, G)
  S.loft([[0, .013, .086, .0052, .0056], [0, .010, .106, .0034, .0036], [0, .002, .126, .0011, .0012]], 7, K); S.ball(0, .001, .063, .0135, .009, .013, Y); S.ball(0, -.008, .052, .013, .0055, .008, K)
  for (const s of [-1, 1]) S.ball(s * .0125, .0145, .072, .0055, .0042, .013, K, 5, 8)
  S.loft([[0, 0, -.055, .012, .003], [0, 0, -.09, .013, .002], [0, 0, -.135, .012, .0016]], 6, K); for (const s of [-1, 1]) S.loft([[s * .002, 0, -.13, .0016, .001], [s * .004, 0, -.176, .0009, .0007]], 4, K)
  const W = s => wing([[.012, .008, .012, .026, .004, G], [.06, .012, .012, .031, .003, [.16, .20, .055]], [.115, .008, -.004, .022, .002, [.36, .19, .05]], [.162, .002, -.030, .005, .001, K]], s); return [S.geometry(), W(1), W(-1)]
}
function kite() {
  const S = new Solid(), W = [.80, .80, .78], G = [.36, .38, .41], K = [.02, .02, .024]
  S.loft([[0, 0, -.13, .018, .012], [0, -.004, -.08, .040, .034], [0, -.008, 0, .056, .052], [0, -.004, .07, .050, .046], [0, .008, .115, .036, .036], [0, .014, .145, .031, .031], [0, .010, .17, .016, .017]], 14, W)
  S.loft([[0, .022, -.12, .020, .010], [0, .036, -.02, .040, .016], [0, .034, .07, .034, .014]], 8, G); S.loft([[0, .010, .168, .008, .010], [0, -.002, .186, .002, .003]], 6, K); for (const s of [-1, 1]) S.ball(s * .025, .018, .155, .008, .007, .010, K, 4, 6)
  S.loft([[0, 0, -.10, .030, .006], [0, -.012, -.19, .072, .004], [0, -.022, -.265, .098, .003]], 8, W); for (const s of [-1, 1]) S.loft([[s * .018, -.045, -.02, .008, .008], [s * .020, -.085, -.03, .005, .005]], 5, [.6, .42, .08])
  const F = s => wing([[.03, .012, .02, .080, .012, W], [.12, .030, .035, .088, .010, K], [.21, .034, .030, .080, .008, [.66, .67, .69]], [.32, .020, -.010, .062, .006, [.60, .61, .63]], [.43, .002, -.075, .034, .004, [.12, .12, .13]], [.50, -.010, -.125, .006, .002, K]], s); return [S.geometry(), F(1), F(-1)]
}
function swamphen() {
  const S = new Solid(), B = [.030, .040, .135], K = [.014, .014, .017], R = [.50, .035, .022], W = [.78, .78, .76]
  S.loft([[0, .275, -.17, .012, .012, W], [0, .262, -.14, .036, .032, W], [0, .250, -.09, .066, .062, K], [0, .245, 0, .085, .088, K], [0, .252, .08, .074, .080, B], [0, .285, .125, .046, .050, B], [0, .335, .145, .030, .032, B], [0, .385, .150, .027, .028, B], [0, .412, .158, .026, .026, B], [0, .424, .176, .016, .017, R]], 14, B)
  S.loft([[0, .426, .170, .013, .019], [0, .418, .200, .010, .014], [0, .405, .222, .003, .004]], 8, R); S.ball(0, .435, .166, .012, .012, .013, R, 5, 8); for (const s of [-1, 1]) { S.ball(s * .024, .420, .166, .004, .005, .005, [.4, .05, .03], 4, 6); S.loft([[s * .060, .275, -.11, .016, .036], [s * .078, .262, 0, .014, .050], [s * .066, .262, .07, .012, .034]], 8, K) }
  const leg = () => { const L = new Solid(); L.loft([[0, 0, 0, .012, .012], [0, -.10, -.018, .008, .008], [0, -.205, .004, .006, .006]], 6, R); for (const a of [-.45, 0, .45, 3.1]) L.loft([[0, -.205, 0, .004, .004], [Math.sin(a) * .066, -.212, Math.cos(a) * .066, .003, .002]], 4, R); return L.geometry() }; return [S.geometry(), leg(), leg()]
}

export default async function dress({here, shade, tex, mirror, walls}) {
  const R = random(33), add = m => { here.add(m); return m }, cast = m => shade.add(new THREE.Mesh(m.geometry, flatDepth()))

  // ---------------------------------------------------------------- the bridge: short, low and dark, with two rails
  const T = new Timber()
  for (const {points: [a, b], width: w, y} of decks.filter(d => d.points[0][0] < -1300)) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (s, o, e) => [a[0] + u[0] * s - u[1] * o, y + e, a[1] + u[1] * s + u[0] * o], bays = 8
    for (let s = .08; s < l; s += .168) { const o = (R() - .5) * .024; T.beam(at(s, -w / 2 - .12 + o, -.022 + (R() - .5) * .007), at(s, w / 2 + .12 + o, -.022 + (R() - .5) * .007), .158, .044) }
    for (const o of [-w / 2 + .2, 0, w / 2 - .2]) T.beam(at(0, o, -.17), at(l, o, -.17), .12, .25, [0, 1, 0], .4)
    for (const o of [-1, 1]) {
      const e = o * (w / 2 + .06); for (let k = 0; k <= bays; k++) { const s = lerp(.15, l - .15, k / bays); T.beam(at(s, e, -1.6), at(s, e, .98), .1, .1, [1, 0, 0], .72); if (o > 0) T.beam(at(s, -w / 2 - .1, -.36), at(s, w / 2 + .1, -.36), .1, .16, [0, 1, 0], .4) }
      for (let k = 0; k < bays; k += 2) { const p = lerp(.02, l - .02, k / bays), q = lerp(.02, l - .02, (k + 2) / bays); T.beam(at(p, e, 1.005), at(q, e, 1.005), .15, .048, [0, 1, 0], 1.05); T.beam(at(p, e - o * .07, .52), at(q, e - o * .07, .52), .045, .12, [0, 1, 0], .95) }
    }
  }
  { const rails = add(new THREE.Mesh(T.geometry(), timberMaterial(tex, [.60, .54, .48]))); cast(rails); walls.fill(rails.geometry) }

  // ---------------------------------------------------------------- the estate: limestone pillars with boards between, and the tennis court behind
  const B = new Built(), V = new Veil(), top = (x, z) => height(x, z) - .12
  const wall = [[-1652, 509.5], [-1531, 510.5], [-1530, 543.5], [-1546, 557.5], [-1604, 606], [-1662, 653.5]]
  for (let k = 1; k < wall.length; k++) {
    const a = wall[k - 1], b = wall[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3.1)), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = s => [a[0] + u[0] * s, a[1] + u[1] * s]
    for (let i = 0; i <= n; i++) { const s = l * i / n, p = at(s - .23), q = at(s + .23), y = Math.min(top(...p), top(...q)); if (i || k === 1) { B.run(p, q, y, 2.02, .46, STONE); B.run(at(s - .28), at(s + .28), y + 2.02, .09, .56, STONE) } if (i < n) { const c = at(s + .23), d = at(s + l / n - .23); B.run(c, d, Math.min(top(...c), top(...d)) + .06, 1.76, .07, BOARDS) } }
  }
  { const [x0, z0] = [-1549, 512], [x1, z1] = [-1532.6, 546]; let y = 0; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 8; j++) y = Math.max(y, height(lerp(x0, x1, i / 4), lerp(z0, z1, j / 8))); y += .05
    B.flat(x0, z0, x1, z1, y, COURT); for (const [p, q] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) { B.run(p, q, y - .4, .38, .12, STONE); V.fence(p, q, y, 3) }
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2; V.fence([x - 6.4, z], [x + 6.4, z], y, .98, {cover: .42, tone: .04, gap: 12.8, wide: .08}); V.quad([x - 6.4, y + .93, z], [x + 6.4, y + .93, z], [x + 6.4, y + 1, z], [x - 6.4, y + 1, z], [0, 0, 1], .72, 1, .07) }
  const built = add(B.mesh()); built.layers.enable(mirror); cast(built); walls.fill(built.geometry).fill(add(V.mesh()).geometry)

  // ---------------------------------------------------------------- the horse ring behind the mound, which only shows from the top
  const P = new Timber(), ring = [[-1423, 324], [-1399, 314], [-1359, 314], [-1340, 328], [-1339, 351], [-1359, 361], [-1403, 361], [-1423, 347]]
  ring.forEach((a, k) => { const b = ring[(k + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 3); for (let i = 0; i < n; i++) { const p = [0, 1].map(j => { const t = (i + j) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); return [x, height(x, z), z] }), up = (q, e) => [q[0], q[1] + e, q[2]]; P.beam(up(p[0], -.3), up(p[0], 1.28), .12, .12, [1, 0, 0], .9); for (const e of [1.18, .68]) P.beam(up(p[0], e), up(p[1], e), .05, .13, [0, 1, 0], 1.1) } })
  walls.fill(add(new THREE.Mesh(P.geometry(), timberMaterial(tex, [.95, .90, .82]))).geometry)

  // ---------------------------------------------------------------- a gum that fell into the drain, and dead sticks and holes on the mound
  const S = new Solid(), bark = [.21, .185, .155], pale = [.34, .31, .27], tx = -1490.5, drain = 500.4
  S.loft([[tx - 2.6, .62, drain + 6.6, .30, .28], [tx - 1.4, .44, drain + 3.8, .25, .24], [tx, .16, drain + .6, .21, .20], [tx + 1.3, .02, drain - 2.4, .16, .15], [tx + 2.0, .10, drain - 4.6, .10, .10], [tx + 2.2, .34, drain - 6.4, .05, .05]], 12, bark)
  S.loft([[tx - .2, .22, drain + 1, .11, .11], [tx - 1.2, .72, drain - .2, .075, .075], [tx - 1.6, 1.42, drain - 1.5, .045, .045], [tx - 1.5, 1.98, drain - 2.2, .015, .015]], 8, pale); S.loft([[tx + 1.2, .08, drain - 2.2, .09, .09], [tx + 2.6, .46, drain - 2.6, .055, .055], [tx + 3.7, .60, drain - 3.4, .02, .02]], 8, bark); S.loft([[tx - 2.6, .62, drain + 6.6, .30, .30], [tx - 2.9, .72, drain + 7.3, .46, .50], [tx - 3, .72, drain + 7.5, .20, .24]], 9, [.13, .10, .075])
  const grit = (x, z) => height(x, z) > 1.5 && pathDistance(x, z) > 2.1
  for (let i = 0; i < 420; i++) { // grey sticks from the wattles, lying down the slope
    const x = lerp(-1480, -1302, R()), z = lerp(362, 432, R()); if (!grit(x, z) || noise((x + 1420) * .13, (z - 490) * .13 + 5) < .46) continue
    const a = R() * 6.283, l = .35 + R() * R() * 1.5, r = .006 + l * .007, k = [0, .45, 1].map((t, j) => { const w = a + j * (R() - .5) * .5, X = x + Math.cos(w) * l * t, Z = z + Math.sin(w) * l * t; return [X, height(X, Z) + r + (j === 1 ? .05 : .02 + R() * .10), Z, r * (1 - t * .7), r * (1 - t * .7)] }); S.loft(k, 5, R() < .5 ? pale : [.27, .235, .20])
  }
  // Bee-eaters dig their nests into the bare sand.
  const face = [-1317.4, 402.2], slope = (x, z) => new THREE.Vector3(height(x - .5, z) - height(x + .5, z), 1, height(x, z - .5) - height(x, z + .5)).normalize()
  for (const [a, b] of [[0, 0], [.7, .5], [-.5, 1.1]]) { const x = face[0] + a, z = face[1] + b, n = slope(x, z), y = height(x, z); S.loft([[x + n.x * .012, y + n.y * .012, z + n.z * .012, .062, .05], [x - n.x * .02, y - n.y * .02, z - n.z * .02, .04, .03]], 10, [.010, .008, .006], {side: [n.z, 0, -n.x]}) }
  const [bx, bz] = [-1314.3, 402.6], by = height(bx, bz) // a dead branch to hunt from
  S.loft([[bx, by - .2, bz, .034, .034], [bx + .05, by + .6, bz - .03, .027, .027], [bx - .04, by + 1.15, bz + .02, .019, .019], [bx + .06, by + 1.75, bz, .010, .010], [bx, by + 2.1, bz + .05, .004, .004]], 7, pale); S.loft([[bx, by + 1.2, bz, .013, .013], [bx + .22, by + 1.50, bz - .12, .010, .010], [bx + .62, by + 1.66, bz - .37, .004, .004]], 6, pale); S.loft([[bx - .02, by + .85, bz, .014, .014], [bx - .34, by + 1.18, bz + .22, .008, .008], [bx - .55, by + 1.62, bz + .3, .003, .003]], 6, pale)
  const wood = add(new THREE.Mesh(S.geometry(), solidMaterial(.05))); cast(wood); walls.fill(wood.geometry)

  // Grass on the mound grows long over winter and has mostly dried by October.
  const dry = [], green = []; for (let i = 0; i < 15000; i++) { const x = lerp(-1480, -1302, R()), z = lerp(362, 434, R()), h = height(x, z); if (h < 1.05 || pathDistance(x, z) < 1.98) continue; const n = noise((x + 1420) * .16, (z - 490) * .16) * .6 + noise((x + 1420) * .5 + 8, (z - 490) * .5) * .4; if (R() > smooth(.30, .72, n) * .40) continue; (R() < .74 ? dry : green).push([x, h - .03, z, R() * 6.283, .7 + R() * .8, R()]) }
  const beds = [new Beds(clump(11, .46, .26, .0048, 71, 1.15), blades(shades([.11, .092, .045], [.34, .275, .125], [.52, .43, .24]), .0048, 15, 36), dry, here, 36, .8, 32), new Beds(clump(10, .30, .24, .0052, 72, .9), blades(shades([.03, .045, .014], [.17, .215, .055], [.34, .32, .13]), .0052, 13, 30), green, here, 30, .6, 32)]

  // ---------------------------------------------------------------- birds
  const feathers = solidMaterial(.12), flock = make => { const [body, l, r] = make(), g = new THREE.Group(), [b, L_, R_] = [body, l, r].map(q => { const m = new THREE.Mesh(q, feathers); g.add(m); return m }); here.add(g); g.rotation.order = 'YXZ'; return {g, b, l: L_, r: R_} }
  const flap = (o, a, sweep = 0) => { o.l.scale.x = o.r.scale.x = 1; o.l.rotation.set(0, sweep, a); o.r.rotation.set(0, -sweep, -a) }, fold = o => { o.l.scale.x = o.r.scale.x = .78; o.l.rotation.set(0, 1.44, 0, 'YXZ'); o.r.rotation.set(0, -1.44, 0, 'YXZ') }
  const sitter = flock(beeEater), hunter = flock(beeEater), hawk = flock(kite), hen = flock(swamphen); sitter.g.scale.setScalar(1.45); hunter.g.scale.setScalar(1.45); hawk.g.scale.setScalar(1.35); hen.g.scale.setScalar(1.12)
  const seat = new THREE.Vector3(bx - .30, by + 1.255, bz + .20), post = new THREE.Vector3(bx + .34, by + 1.665, bz - .20), off = new THREE.Vector3(), was = new THREE.Vector3(), [kx, kz] = [-1346, 476], [hx, hz] = [-1318.6, 427.2]
  hen.l.position.set(.034, .205, 0); hen.r.position.set(-.034, .205, 0)
  let gone = -1, wait = 5, stage = {x: hx, z: hz, yaw: .6, to: [hx, hz], rest: 2, step: 0}
  const targets = [
    {id: 'beeeater', name: 'Rainbow bee-eaters', at: () => sitter.g.position, range: 24, most: 32, live: () => true},
    {id: 'kite', name: 'Black-shouldered kite', at: () => hawk.g.position, range: 95, live: () => true},
    {id: 'swamphen', name: 'Swamphen', at: () => hen.g.position, range: 24, live: () => true}
  ]
  function update(t, dt, eye) {
    if (eye) for (const b of beds) b.update(eye.x, eye.z)
    // One bird keeps watch. The other darts out after an insect, loops and comes back to the branch.
    sitter.g.position.copy(post); sitter.g.rotation.set(-.95, 1.1 + Math.round(noise(t * .4, 2) * 3) * .5, 0); fold(sitter)
    if (gone < 0 && (wait -= dt) < 0) gone = 0
    if (gone >= 0) {
      gone += dt / 3.4; const k = Math.min(1, gone), a = k * Math.PI * 2; was.copy(hunter.g.position); hunter.g.position.set(seat.x + Math.sin(a) * 4.2 + Math.sin(a * .5) * 2.4, seat.y + Math.sin(a * .5) * 2.6 + Math.sin(a * 2) * .5, seat.z + (1 - Math.cos(a)) * 2.6)
      off.copy(hunter.g.position).sub(was); if (off.lengthSq() > 1e-8) hunter.g.rotation.set(-Math.atan2(off.y, Math.hypot(off.x, off.z)) * .7, Math.atan2(off.x, off.z), Math.sin(a) * .5); const glide = smooth(.35, .8, noise(t * 1.3, 9)); flap(hunter, lerp(Math.sin(t * 38) * .85 + .1, .12, glide)); if (gone >= 1) { gone = -1; wait = 4 + noise(t, 4) * 8 }
    } else { hunter.g.position.copy(seat); hunter.g.rotation.set(-.95, .5 + Math.round(noise(t * .5, 7) * 3) * .6, 0); fold(hunter) }
    // The kite hangs in the air over the wet grass, facing the easterly, and slides off to try another place.
    const hop = Math.floor(t / 14), f = smooth(.72, 1, t / 14 % 1), spot = h => [kx + noise(h * 1.7, 1) * 34 - 17, 15.5 + noise(h * 1.3, 5) * 4, kz + noise(h * 1.9, 9) * 22 - 6], p = spot(hop), q = spot(hop + 1), glide = Math.sin(f * Math.PI)
    hawk.g.position.set(lerp(p[0], q[0], f) + Math.sin(t * .9) * .15, lerp(p[1], q[1], f) - glide * 1.2 + Math.sin(t * 1.4) * .10, lerp(p[2], q[2], f)); hawk.g.rotation.set(-.55 * (1 - glide), 1.62 + (q[2] > p[2] ? -.7 : .7) * glide, (q[2] > p[2] ? -.35 : .35) * glide); flap(hawk, lerp(.28 + Math.sin(t * 21) * .55, .24, glide), .1)
    // The swamphen feeds along the edge: a few steps, a few pecks.
    const s = stage; if (s.rest > 0) { s.rest -= dt; if (s.rest <= 0) for (let i = 0; i < 12; i++) { const a = R() * 6.283, x = hx + Math.cos(a) * 2.6, z = hz + Math.sin(a) * 2.2; if (pathDistance(x, z) > 2.6 && wet(x, z) > .3) { s.to = [x, z]; break } } }
    else { const dx = s.to[0] - s.x, dz = s.to[1] - s.z, d = Math.hypot(dx, dz); if (d < .12) s.rest = 2 + R() * 4; else { const want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)); s.yaw += turn * Math.min(1, dt * 4); const v = .42 * smooth(1.2, .2, Math.abs(turn)) * Math.min(dt, .1); s.x += Math.sin(s.yaw) * v; s.z += Math.cos(s.yaw) * v; s.step += v * 17 } }
    const eat = s.rest > 0 ? smooth(.35, .8, Math.sin(t * 1.9 + 1) * .5 + .5) : 0; hen.g.position.set(s.x, height(s.x, s.z) + .02, s.z); hen.g.rotation.set(0, s.yaw, 0); hen.b.position.set(0, eat * -.03, eat * .02); hen.b.rotation.x = eat * .52 + (s.rest > 0 ? 0 : Math.sin(s.step * 2) * .04); hen.l.rotation.x = s.rest > 0 ? 0 : Math.sin(s.step) * .55; hen.r.rotation.x = s.rest > 0 ? 0 : -Math.sin(s.step) * .55
  }
  update(0, 0); return {targets, update}
}
