// The rest of Wednesday's bunch, jogging ahead. Rigid parts joined at overlapping ends, posed each frame.
import * as THREE from 'three'
import {floor, lerp, smooth, trail} from './world.js'
import {material, OUT} from './light.js'
import {Solid} from './solid.js'

const J = {hips: 0, chest: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, thighL: 7, thighR: 8, shinL: 9, shinR: 10, footL: 11, footR: 12}, N = 13
export const LOOKS = [
  {skin: [.42, .25, .17], hair: [.05, .03, .02], top: [.030, .032, .036], trim: [.62, .10, .18], shorts: [.022, .024, .03], shoes: [.62, .62, .60], sole: [.6, .15, .2], socks: [.55, .55, .55], h: 1},
  {skin: [.46, .30, .22], hair: [.16, .09, .05], top: [.24, .52, .52], trim: [.030, .032, .036], shorts: [.03, .035, .05], shoes: [.55, .60, .12], sole: [.6, .6, .6], socks: [.05, .05, .05], h: .95, bun: 1},
  {skin: [.36, .21, .14], hair: [.03, .025, .02], top: [.58, .58, .56], trim: [.035, .035, .035], shorts: [.05, .06, .09], shoes: [.08, .22, .42], sole: [.6, .6, .6], socks: [.5, .5, .5], h: 1.04, cap: [.62, .10, .18], torch: 1}
]
function body(o) {
  const S = new Solid(), up = {side: [1, 0, 0]}
  S.bone = J.hips; S.loft([[0, -.13, 0, .150, .098], [0, -.05, 0, .168, .112], [0, .06, 0, .150, .102], [0, .13, 0, .138, .094, o.top]], 16, o.shorts, up)
  S.bone = J.chest; S.loft([[0, -.06, 0, .138, .094], [0, .07, .004, .146, .100, o.trim], [0, .11, .006, .150, .104, o.trim], [0, .13, .008, .154, .107], [0, .25, .012, .176, .116], [0, .35, .004, .170, .108], [0, .415, -.006, .118, .078], [0, .445, -.006, .062, .056, o.skin]], 16, o.top, up)
  S.ball(-.172, .355, -.002, .055, .06, .055, o.skin); S.ball(.172, .355, -.002, .055, .06, .055, o.skin)
  S.bone = J.head; S.loft([[0, -.06, -.012, .052, .054], [0, .04, 0, .05, .054]], 12, o.skin, up); S.loft([[0, .015, .03, .035, .035], [0, .05, .02, .058, .068], [0, .10, .008, .072, .088], [0, .16, .0, .077, .096], [0, .215, -.004, .068, .086], [0, .25, -.006, .034, .046]], 16, o.skin, up)
  S.loft([[0, .078, -.052, .05, .042], [0, .13, -.030, .078, .076], [0, .185, -.012, .083, .096], [0, .235, -.006, .068, .084], [0, .268, -.006, .03, .038]], 16, o.hair, up); S.ball(0, .125, .098, .012, .018, .016, o.skin)
  if (o.bun) S.ball(0, .18, -.115, .034, .036, .036, o.hair)
  if (o.cap) { S.loft([[0, .168, -.004, .086, .100], [0, .215, -.004, .080, .094], [0, .262, -.004, .05, .06], [0, .275, -.004, .016, .02]], 16, o.cap, up); S.box(0, .178, .125, .12, .012, .09, o.cap) }
  if (o.torch) { S.loft([[0, .150, -.002, .0865, .1015], [0, .172, -.002, .0875, .1020]], 16, [.04, .04, .04], up); S.box(0, .16, .108, .042, .03, .024, [.9, .9, .85]) }
  for (const [a, f] of [[J.armL, J.foreL], [J.armR, J.foreR]]) { S.bone = a; S.loft([[0, .02, 0, .044, .046], [0, -.09, 0, .041, .044], [0, -.27, 0, .034, .036]], 10, o.skin, up); S.ball(0, -.28, 0, .035, .036, .036, o.skin); S.bone = f; S.loft([[0, .01, 0, .034, .036], [0, -.08, 0, .036, .036], [0, -.23, 0, .022, .025]], 10, o.skin, up); S.ball(0, -.285, .004, .028, .052, .038, o.skin) }
  for (const [t, s, f] of [[J.thighL, J.shinL, J.footL], [J.thighR, J.shinR, J.footR]]) {
    S.bone = t; S.loft([[0, .05, 0, .070, .084], [0, -.10, 0, .092, .098], [0, -.215, 0, .092, .094]], 14, o.shorts, up); S.loft([[0, -.17, 0, .078, .082], [0, -.30, 0, .064, .068], [0, -.41, 0, .052, .056], [0, -.45, 0, .046, .05]], 12, o.skin, up)
    S.bone = s; S.loft([[0, .03, 0, .050, .053], [0, -.05, -.004, .049, .052], [0, -.15, -.016, .052, .058], [0, -.28, -.008, .036, .040], [0, -.36, 0, .031, .034, o.socks], [0, -.43, 0, .033, .038, o.socks]], 12, o.skin, up)
    S.bone = f; S.loft([[0, -.028, -.075, .026, .030], [0, -.020, -.05, .037, .042], [0, -.026, .02, .040, .038], [0, -.040, .11, .045, .026], [0, -.048, .17, .036, .017], [0, -.050, .19, .016, .009]], 12, o.shoes, {side: [1, 0, 0]}); S.loft([[0, -.062, -.08, .028, .012], [0, -.066, .04, .040, .012], [0, -.066, .12, .046, .012], [0, -.056, .195, .024, .010]], 10, o.sole, {side: [1, 0, 0]})
  }
  return S.geometry()
}
const VERT = `in vec3 tone;in float bone;uniform mat4 bones[${N}];`
const runnerMaterial = bones => material({uniforms: {bones: {value: bones}}, side: THREE.DoubleSide,
  vertex: VERT + 'out vec3 vP,vN,vC;void main(){mat4 m=bones[int(bone+.5)];vP=(m*vec4(position,1.)).xyz;vN=mat3(m)*normal;vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
  fragment: `in vec3 vP,vN,vC;void main(){if(vP.y<clipY)discard;vec3 col=shade(vC,normalize(vN),vP,1.,0.,.10);${OUT}}`})
// Soft shade under the feet. The sun's own shadow map only redraws as you move.
const BLOT = {}, blot = () => material({transparent: true, depthWrite: false, vertex: 'out vec2 vUv;void main(){vUv=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragment: 'in vec2 vUv;void main(){float r=length(vUv)*2.;outColor=vec4(0.,0.,0.,.55*pow(max(0.,1.-r),1.4));}'})

// The one who talks to you runs a few strides ahead, to the side, and turns round to wait when you stop.
const MATE = {skin: [.42, .27, .19], hair: [.09, .06, .04], top: [.030, .032, .036], trim: [.62, .10, .18], shorts: [.03, .035, .05], shoes: [.60, .16, .10], sole: [.6, .6, .6], socks: [.05, .05, .05], h: 1.02}

class Runner {
  constructor(look, scene, phase, lane, gap) {
    this.o = look; this.phase = phase; this.lane = lane; this.gap = gap; this.v = 0; this.move = 0; this.bones = Array.from({length: N}, () => new THREE.Matrix4())
    const j = this.j = Array.from({length: N}, () => new THREE.Object3D()), root = this.root = new THREE.Object3D(), at = (p, c, x, y, z) => { j[c].position.set(x, y, z); (p === null ? root : j[p]).add(j[c]) }
    root.scale.setScalar(look.h); at(null, J.hips, 0, .93, 0); at(J.hips, J.chest, 0, .13, 0); at(J.chest, J.head, 0, .47, .0); at(J.chest, J.armL, -.185, .35, 0); at(J.chest, J.armR, .185, .35, 0); at(J.armL, J.foreL, 0, -.28, 0); at(J.armR, J.foreR, 0, -.28, 0)
    at(J.hips, J.thighL, -.088, -.04, 0); at(J.hips, J.thighR, .088, -.04, 0); at(J.thighL, J.shinL, 0, -.44, 0); at(J.thighR, J.shinR, 0, -.44, 0); at(J.shinL, J.footL, 0, -.425, 0); at(J.shinR, J.footR, 0, -.425, 0)
    const g = body(look); this.mesh = new THREE.Mesh(g, runnerMaterial(this.bones)); this.mesh.frustumCulled = false; scene.add(this.mesh)
    this.blot = new THREE.Mesh(BLOT.geo ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), BLOT.mat ??= blot()); this.blot.renderOrder = 2; scene.add(this.blot)
  }
  pose(dt, s, turnBack) {
    const h = trail.heading(s), [x, z] = trail.at(s), X = x + Math.cos(h) * this.lane, Z = z + Math.sin(h) * this.lane, m = this.move = lerp(this.move, smooth(.2, 2, this.v), 1 - Math.exp(-dt * 6)), j = this.j
    this.phase += dt * lerp(1.2, 8.7 + (this.v - 3.3) * .5, m); const p = this.phase, swing = (a, off) => Math.sin(p + off) * a, breathe = (1 - m) * Math.sin(this.phase * 1.4) * .02
    this.root.position.set(X, floor(X, Z) + m * (Math.abs(Math.sin(p)) * .075 - .055), Z); this.root.rotation.set(0, Math.PI - h + (1 - m) * turnBack, 0)
    j[J.hips].rotation.set(m * .10, m * swing(.10, 0), m * swing(.035, 0)); j[J.chest].rotation.set(m * .07 + breathe, -m * swing(.26, 0), 0); j[J.head].rotation.set(-m * .13, m * swing(.14, 0), 0)
    for (const [t, k, f, off] of [[J.thighL, J.shinL, J.footL, 0], [J.thighR, J.shinR, J.footR, Math.PI]]) {
      const a = p + off, forward = Math.sin(a), lift = Math.max(0, Math.cos(a + .35))
      j[t].rotation.x = -m * (.20 + .60 * forward) - (1 - m) * .02; j[k].rotation.x = m * (.28 + 1.45 * Math.pow(lift, 1.35)); j[f].rotation.x = m * (.12 - .42 * forward * (1 - lift) + .35 * lift)
    }
    for (const [u, f, off, side] of [[J.armL, J.foreL, Math.PI, -1], [J.armR, J.foreR, 0, 1]]) { const w = Math.sin(p + off); j[u].rotation.set(m * (.18 - .58 * w) , 0, side * (.12 + m * .06)); j[f].rotation.set(-lerp(.22, 1.55 + .22 * w, m), 0, -side * m * .32) }
    this.blot.position.set(X, floor(X, Z) + .02, Z); this.blot.rotation.y = Math.PI - h; this.blot.scale.set(.75, 1, 1.05)
    this.root.updateMatrixWorld(true); for (let i = 0; i < N; i++) this.bones[i].copy(j[i].matrixWorld)
  }
}
export class Bunch {
  constructor(scene, mate) { this.list = LOOKS.map((l, i) => new Runner(l, scene, i * 2.1, [-.55, .5, -.15][i], [15, 17.5, 23][i])); if (mate) this.list.push(new Runner(MATE, scene, 1.1, .72, 5)); this.s = this.list.map(r => 70 + r.gap) }
  /** They hold a gap ahead of you, slow down when you stop, and never vanish round every bend. */
  update(dt, me, speed, limit) {
    this.list.forEach((r, i) => {
      const gap = this.s[i] - me, want = this.s[i] >= limit ? 0 : gap < r.gap * .55 ? Math.max(speed + 1.1, 3) : gap > r.gap * 1.9 ? 0 : speed > .3 ? Math.max(0, speed + (r.gap - gap) * .12) : gap < r.gap * 1.5 ? 2.6 : 0
      r.v = lerp(r.v, want, 1 - Math.exp(-dt * 1.6)); if (r.v < .15 && !want) r.v = 0; this.s[i] += r.v * dt; r.pose(dt, this.s[i], 2.6)
    })
  }
  place(me) { this.s = this.list.map(r => me + r.gap); this.list.forEach((r, i) => { r.v = 0; r.pose(.001, this.s[i], 2.6) }) }
}
