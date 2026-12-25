// The end of the lap: coffee in the lane, somebody up on the milk crates, and a hug.
import * as THREE from 'three'
import * as W from '../world.js'
import {flatDepth} from '../bridge.js'
import {material} from '../light.js'
import {Face, Rig, at as bone, voice} from '../people.js'
import {LOOKS, MATE, figure, recast, wear} from '../runners.js'
import {Solid, solidMaterial} from '../solid.js'

const {clamp, lerp, noise, smooth} = W, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Z = V(0, 0, 1), Y = V(0, 1, 0)
const CRATE = .28, SIZE = .335
export const SECONDS = 9.5 // how long k should take from 0 to 1

// Deeper shade than the runners have, since everyone here stands still and you look at the ground between them.
const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SHADE = material({transparent: true, depthWrite: false, vertex: 'out vec2 vUv;void main(){vUv=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragment: 'in vec2 vUv;void main(){float r=dot(vUv,vUv)*4.;outColor=vec4(.012,.010,.012,.78*pow(max(0.,1.-r),1.7));}'})
const under = (here, w, d) => { const m = new THREE.Mesh(PLANE, SHADE); m.renderOrder = 2; m.scale.set(w, 1, d); here.add(m); return m }

/** A figure that stands about, with arms that can go where they are told. Its own frame has +z ahead and +x to its left. */
class Person {
  constructor(look, tex, here, {arms = false} = {}) {
    this.body = look.body; this.head = look.head; this.rig = new Rig(look.body, look.style, look.head); this.root = new THREE.Matrix4(); this.mesh = figure(this.rig.mats, look, tex); if (arms) { this.mesh.geometry = armsOnly(this.mesh.geometry); this.mesh.onBeforeRender = () => {} } here.add(this.mesh); this.p = V(); this.yaw = 0; this.face = new Face(here.children.length * 1.37)
    if (!arms) this.blot = under(here, .78, .66)
  }
  wear(look) { wear(this.mesh, look) }
  show(on) { this.mesh.visible = on; if (this.blot) this.blot.visible = on }
  /** Bends one arm so the wrist reaches a point in the figure's own frame. `pole` is the way the elbow points, `w` how much of it to do, `roll` turns the hand about the forearm. */
  reach(side, to, pole, w = 1, roll = 0) {
    const r = this.rig, A = bone[side + 'Arm'], F = bone[side + 'ForeArm'], H = bone[side + 'Hand']; r.place(); const s = r.pos[A], a = r.rest[A].distanceTo(r.rest[F]), b = r.rest[F].distanceTo(r.rest[H]), d = to.clone().sub(s), l = clamp(d.length(), .12, (a + b) * .995); d.normalize()
    const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), up = d.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)), fore = d.multiplyScalar(l).addScaledVector(up, -a).normalize()
    const turn = (i, v, spin = 0) => { const q = Q().setFromUnitVectors(r.dir[i], v); if (spin) q.premultiply(Q().setFromAxisAngle(v, spin)); r.q[i].slerp(q, w) }
    turn(A, up, roll * .3); turn(F, fore, roll * .75); turn(H, r.dir[F].clone().applyQuaternion(r.q[F]).lerp(r.dir[H].clone().applyQuaternion(r.q[F]), .3).normalize(), roll)
  }
  /** Where a fist holds something, in the world. */
  grip(side, out = V()) { const r = this.rig, H = bone[side + 'Hand']; return out.copy(r.dir[H] ?? r.dir[bone[side + 'ForeArm']]).applyQuaternion(r.q[H]).multiplyScalar(.075).add(r.pos[H]).add(V(r.sway.x, r.up, r.sway.z)).applyMatrix4(this.root) }
  stand(o) { this.rig.pose({t: 0, run: 0, walk: 0, time: 0, ...o}); return this }
  done(lift = 0, see = null) { this.root.makeRotationY(this.yaw).setPosition(this.p); this.rig.write(this.root); if (see) this.face.show(this.mesh, this.rig, see.dt, see.eye, see); if (this.blot) { this.blot.position.set(this.p.x, this.p.y + lift + .05, this.p.z); this.blot.rotation.y = this.yaw } }
}
/** Your own arms, seen from inside: everything past the shoulder of a body. */
function armsOnly(g) {
  const B = g.attributes.bone.array, WT = g.attributes.weight.array, I = g.index.array, own = g.clone(), arm = new Set(['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'].map(b => bone[b])), mine = i => { let s = 0; for (let k = 0; k < 4; k++) if (arm.has(B[i * 4 + k])) s += WT[i * 4 + k]; return s > 200 }, keep = []
  for (let i = 0; i < I.length; i += 3) if (mine(I[i]) && mine(I[i + 1]) && mine(I[i + 2])) keep.push(I[i], I[i + 1], I[i + 2])
  own.setIndex(keep); own.setDrawRange(0, Infinity); return own
}

// ---------------------------------------------------------------- crates, cups, the keg
/** A milk crate, open side down, so people can stand or sit on it. */
function crate(S, m, colour) {
  const t = .014, h = SIZE / 2, H = CRATE, box = (x, y, z, w, d, e, c = colour) => { const o = S.p.length; S.box(x, y, z, w, d, e, c); for (let i = o; i < S.p.length; i += 3) { const v = V(S.p[i], S.p[i + 1], S.p[i + 2]).applyMatrix4(m); S.p[i] = v.x; S.p[i + 1] = v.y; S.p[i + 2] = v.z } }, dark = colour.map(c => c * .82)
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(a * (h - .02), H / 2, b * (h - .02), .04, H, .04)
  for (const s of [-1, 1]) {
    for (const [y, b] of [[.028, .056], [.155, .030], [H - .030, .050]]) { box(0, y, s * h, SIZE, b, t); box(s * h, y, 0, t, b, SIZE) }
    for (let i = -3; i <= 3; i++) { box(i * .044, .115, s * h, .012, .14, t * .8, dark); box(s * h, .115, i * .044, t * .8, .14, .012, dark) }
    for (let i = -2; i <= 2; i++) if (Math.abs(i) > 1) { box(i * .066, .21, s * h, .016, .09, t * .8, dark); box(s * h, .21, i * .066, t * .8, .09, .016, dark) }
  }
  for (let i = -3; i <= 3; i++) { box(i * .046, H - .008, 0, .013, .016, SIZE - .02, dark); box(0, H - .008, i * .046, SIZE - .02, .016, .013, dark) }
}
/** A glass of nitro cold brew: black, with a finger of tan foam that settles from the top. */
function cup() {
  const S = new Solid(); S.loft([[0, 0, 0, .029, .029], [0, .012, 0, .031, .031], [0, .095, 0, .036, .036]], 16, [.020, .010, .006]); S.loft([[0, .095, 0, .0362, .0362, [.13, .07, .035]], [0, .102, 0, .0366, .0366, [.42, .28, .16]], [0, .122, 0, .0374, .0374, [.56, .42, .28]], [0, .124, 0, .030, .030, [.60, .46, .31]]], 16, [.56, .42, .28]); return S.geometry()
}
/** Binoculars, standing on their front glass. They belong to whoever is at work inside. */
function binoculars(S, x, y, z, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), BODY = [.030, .036, .030], RIM = [.012, .012, .013], bar = (d, rows, t) => S.loft(rows.map(([h, r]) => [x + d * c, y + h, z - d * s, r, r]), 12, t)
  for (const d of [-.034, .034]) { bar(d, [[0, .024], [.004, .028], [.018, .028], [.022, .025]], RIM); bar(d, [[.020, .026], [.055, .024], [.075, .029], [.108, .028], [.118, .019]], BODY); bar(d, [[.114, .017], [.128, .017], [.131, .020], [.147, .020], [.148, .012]], RIM) }
  bar(0, [[.050, .004], [.052, .015], [.108, .015], [.112, .009], [.124, .009], [.125, .002]], BODY)
}
/** A tall steel keg with black rubber ends and a tap on a short tower. */
function keg(S, x, y, z) {
  const STEEL = [.19, .19, .185], DIM = [.10, .10, .098], RUBBER = [.022, .022, .024], ring = (h, r) => [x, y + h, z, r, r]
  S.loft([ring(0, .108), ring(.012, .117), ring(.06, .119), ring(.108, .117), ring(.118, .108)], 20, RUBBER); S.loft([ring(.10, .107), ring(.22, .108), ring(.36, .108), ring(.49, .107)], 20, STEEL)
  S.loft([ring(.475, .108), ring(.485, .117), ring(.54, .119), ring(.60, .117), ring(.612, .108), ring(.606, .02)], 20, RUBBER)
  S.loft([ring(.59, .024), ring(.75, .024), ring(.90, .024), ring(.925, .021), ring(.935, .008)], 14, STEEL)
  S.loft([[x, y + .86, z + .01, .011, .011], [x, y + .862, z + .075, .010, .010], [x, y + .835, z + .100, .009, .009], [x, y + .79, z + .102, .008, .008]], 9, DIM); S.loft([[x, y + .87, z + .045, .009, .009], [x, y + .94, z + .042, .011, .011], [x, y + 1.02, z + .034, .015, .011], [x, y + 1.035, z + .032, .009, .007]], 10, RUBBER)
}

// Those who got here first. Each has a place round the crates (left of whoever stands there, then out in front), and a way of holding a glass.
const GUESTS = [
  {look: {...LOOKS[0], top: [.62, .10, .18], trim: [.05, .052, .058], shorts: [.05, .052, .06], hair: [.42, .30, .17], style: {}}, at: [1.38, 1.15], hold: 'Right', high: 1.12},
  {look: {...LOOKS[1], head: 'bun', top: [.05, .052, .058], trim: [.62, .10, .18], shorts: [.10, .12, .17], hair: [.085, .06, .045], skin: [.72, .60, .50], style: {}}, at: [-1.5, 1.85], hold: 'Left', high: 1.22},
  {look: {...LOOKS[2], top: [.30, .34, .40], trim: [.05, .05, .055], hair: [.30, .29, .28], style: {}}, at: [1.95, -.35], hold: 'Left', high: 1.06},
  {look: {...LOOKS[1], head: 'pixie', top: [.70, .69, .66], trim: [.62, .10, .18], shorts: [.035, .038, .05], hair: [.50, .36, .20], style: {}}, at: [3.0, -2.95], hold: 'Right', high: 1.16},
  {look: {...LOOKS[0], head: 'mop', top: [.05, .052, .058], trim: [.62, .10, .18], hair: [.05, .04, .035], skin: [.52, .38, .29], style: {}}, at: [2.34, -2.36], hold: 'Right', high: 1.13}
]
// Somebody is always at work inside when the club gets back. The way they take: from the door past the tubs to the first tank.
const HAND = {...LOOKS[2], plain: true, top: [.12, .17, .25], trim: [.10, .14, .21], shorts: [.13, .115, .085], hair: [.17, .12, .085], socks: [.05, .05, .055], shoes: [.55, .46, .38], style: {}}, ROUND = [[-943.66, -756.45], [-944.35, -757.60], [-944.78, -758.93], [-945.72, -759.95], [-946.38, -761.55]]
// The two who can be on the crates. A name always gets the same one, so no names are needed here; a look from runners.js works too.
const HOSTS = [{...MATE, top: [.62, .10, .18], trim: [.05, .052, .058], shorts: [.055, .07, .11], hair: [.36, .26, .16]}, MATE], hosted = who => typeof who === 'object' && who ? {...MATE, ...who, body: MATE.body} : HOSTS[who ? [...String(who)].reduce((a, c) => a + c.codePointAt(0), 0) % 2 : 1]

export default async function finale({here: home, shade, tex, mirror, lane, step: rest}) {
  // All of it stands ready from the start, in a group of its own that nobody sees until `show(true)`: people set out from this same lane.
  const here = new THREE.Group(); here.visible = false; home.add(here)
  const {crates: C, facing} = lane, f = V(Math.sin(facing), 0, Math.cos(facing)), left = V().crossVectors(Y, f), yaw = Math.atan2(f.x, f.z), ground = (x, z) => W.floor(x, z)
  // Everything below is said from the crates: `a` to the left of whoever stands on them, `b` out in front.
  const spot = (a, b, y = 0) => { const x = C.x + left.x * a + f.x * b, z = C.z + left.z * a + f.z * b; return V(x, ground(x, z) + y, z) }, toward = (p, q) => Math.atan2(q.x - p.x, q.z - p.z), local = (p, e, out = V()) => out.copy(e).sub(p.p).applyAxisAngle(Y, -p.yaw)
  const S = new Solid(), put = (a, b, y, turn, colour) => crate(S, new THREE.Matrix4().makeRotationY(yaw + turn).setPosition(spot(a, b, y)), colour), RED = [.34, .034, .023], WORN = [.29, .042, .032]
  put(.172, 0, 0, .03, RED); put(-.172, .01, 0, -.02, WORN); put(1.02, -.12, 0, .4, WORN); put(1.02, -.10, CRATE, .22, RED); put(-1.40, .55, 0, -.5, RED); put(.62, -2.62, 0, .25, RED); put(.60, -2.60, CRATE, .05, WORN)
  const at = spot(1.02, -.10, CRATE * 2); keg(S, at.x, at.y, at.z); { const b = spot(.60, -2.60, CRATE * 2); binoculars(S, b.x, b.y, b.z, yaw + .5) }
  const things = new THREE.Mesh(S.geometry(), solidMaterial(.28)); things.layers.enable(mirror); here.add(things); const dark = new THREE.Mesh(things.geometry, flatDepth()); dark.visible = false; shade.add(dark); await rest()
  // Soft shade where the crates meet the ground.
  for (const [a, b, w, d] of [[0, 0, 1.12, .78], [1.02, -.11, .74, .74], [-1.40, .55, .74, .74], [.62, -2.62, .72, .72]]) { const m = under(here, w, d); m.position.copy(spot(a, b, .03)); m.rotation.y = yaw }
  const glass = cup(), shine = solidMaterial(.7), cups = [], serve = () => { const m = new THREE.Mesh(glass, shine); here.add(m); cups.push(m); return m }
  // His own glass waits beside him while he talks, and a full one stands ready for you.
  serve().position.copy(spot(-1.42, .59, CRATE)); serve().position.copy(spot(-1.34, .49, CRATE)); serve().position.copy(spot(1.13, .02, CRATE * 2))

  let met = 0, meeting = 0
  const crew = GUESTS.map(g => { const p = new Person(g.look, tex, here); p.p.copy(spot(...g.at)); p.g = g; p.cup = serve(); p.turn = p.yaw = toward(p.p, spot(0, .4)); return p }), busy = new Person(HAND, tex, here), host = new Person(MATE, tex, here), me = new Person({...LOOKS[0], style: {}}, tex, here, {arms: true}); me.show(false)
  let k = 0, time = 0, near = false
  const stage = spot(0, .02, CRATE), step = spot(0, .92), wait = spot(0, 3.3, 1.64), arms = .30 // where he stands, where he steps down to, where you wait, and the gap between two chests
  const seg = (a, b) => smooth(a, b, k), pour = serve(), mine = serve(); pour.visible = mine.visible = false // his glass and yours, for afterwards
  /** Where you are and what you look at. k runs from 0 to 1 over SECONDS. */
  function view(q = k) {
    const s = (a, b) => smooth(a, b, q), close = s(.18, .43), back = s(.70, .88), hug = close * (1 - back), t = time
    // On a tall phone the view is narrow, so it stays closer to his head. On a wide screen it is low, so it starts a little down, with the crates in it.
    // In: up to his shoulder, head to one side, with a little sway while it lasts. Out: a pace or two back, until everyone is in front of you.
    const a = -.20 * s(.16, .34) * (1 - back) + back * .22 + hug * Math.sin(t * 1.3) * .012, b = lerp(3.3, .92 + arms + .02, close) + back * 1.95, y = lerp(1.64, 1.615, hug) + Math.sin(q * 62) * .012 * close * (1 - close) * 4
    const face = spot(0, lerp(.02, .92, s(.08, .30)), lerp(innerWidth > innerHeight ? 1.50 : 1.62 + CRATE, 1.60, s(.06, .28))), over = spot(lerp(-.46, -.66, clamp((innerWidth / innerHeight - .5) / 1.2)), -1.1, 1.44), all = spot(0, .5, 1.36), turn = s(.23, .37) * (1 - s(.69, .82))
    return {p: spot(a, b, y), look: face.lerp(over, turn).lerp(all, s(.76, .95)), roll: -.07 * hug}
  }
  const OUT = side => V(side * .9, -.55, -.15), LOW = side => V(side * .35, -1, -.25), tmp = V(), hand = (p, side, m, tilt = 0) => { p.grip(side, tmp); m.position.set(tmp.x, tmp.y - .030, tmp.z); m.rotation.set(0, 0, 0); if (tilt > .01) m.rotateOnWorldAxis(V(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), -tilt) }
  // At work inside: a while bent over the tubs, a while at the tank. For the hug they come to the door and wave.
  const way = ROUND.map(([x, z]) => V(x, lane.floor, z)), along = way.reduce((a, p, i) => [...a, i ? a[i - 1] + p.distanceTo(way[i - 1]) : 0], []), [TUBS, TANK] = [along[2], along[4]]
  const job = {d: TUBS, clock: 0, steps: 0, move: 0, hail: 0, since: 0}, turn = (a, b, q) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * q; busy.yaw = Math.PI
  function work(dt, you) {
    const out = k > .12, goal = out ? 0 : job.clock % 24 < 13 ? TUBS : TANK, left = goal - job.d, ease = q => 1 - Math.exp(-dt * q), walking = Math.abs(left) > .02, go = clamp(left, -dt * (out ? 1.9 : 1.05), dt * (out ? 1.9 : 1.05)) * (met < .4 || out ? 1 : 0)
    job.d += go; job.steps += Math.abs(go); job.move = lerp(job.move, +(go !== 0 && walking), ease(6)); job.hail = lerp(job.hail, met, ease(2.4)); if (!walking && met < .4) job.clock += dt; job.since = out && !walking ? job.since + dt : 0
    let i = 1; while (i < along.length - 1 && along[i] < job.d) i++; const a = way[i - 1], b = way[i], t = time, {move, hail} = job, tubs = !out && !walking && goal === TUBS ? 1 : 0; job.bend = lerp(job.bend ?? tubs, tubs, ease(3)); busy.p.copy(a).lerp(b, (job.d - along[i - 1]) / (along[i] - along[i - 1]))
    busy.yaw = turn(busy.yaw, walking && go ? left > 0 ? toward(a, b) : toward(b, a) : out || met > .4 ? toward(busy.p, you) : goal === TUBS ? 3.05 : 2.62, ease(5))
    const bend = job.bend * (1 - hail), still = 1 - move, rub = Math.sin(t * 3.1), slow = noise(t * .35, 31) - .5, up = Math.max(hail, smooth(0, .6, job.since) * smooth(6, 5, job.since)), idle = out ? 1 - up : 0
    busy.stand({t: job.steps / 1.35, walk: move * .85, time: t, lean: bend * .34, look: slow * .5 * still, tip: bend * .12})
    busy.reach('Right', V(-.17 + rub * .06 * bend, lerp(1.32, .93, bend), lerp(.40, .52, bend)).lerp(V(-.36 + Math.sin(t * 7) * .07, 1.72, .16), up), LOW(-1), still * .95 * (1 - idle), lerp(-1.0, -.4, up)); busy.reach('Left', V(.16, lerp(1.08, .90, bend) + slow * .06, lerp(.36, .48, bend)).lerp(V(.21, .84, .06), up), LOW(1), still * .95 * (1 - idle), 1.0); busy.done(0, {dt, eye: out || met > .4 ? you : null, glad: hail})
  }
  function pose(dt = 0) {
    const t = time, you = view().p, talk = 1 - seg(0, .10), down = seg(.08, .28), open = seg(.10, .26), wrap = seg(.35, .47), gone = seg(.69, .82), hold = wrap * (1 - gone), shared = seg(.82, .95)
    // ------------------------------------------------ whoever is on the crates
    const hop = Math.sin(clamp((k - .10) / .16) * Math.PI), lift = lerp(CRATE, 0, smooth(.14, .25, k)), walk = Math.sin(clamp((k - .08) / .22) * Math.PI) * .8
    host.p.copy(stage).lerp(step, down); host.p.y = lerp(stage.y - CRATE, step.y, down) + lift + hop * .03
    const face = toward(host.p, you), turned = lerp(1, .55, talk), sweep = (noise(t * .22, 3) - .5) * .9 * talk; host.yaw = yaw + Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw)) * turned * (1 - hold) + sweep * .5 + shared * .25
    // A couple of pats on the back, then still.
    const pat = Math.max(0, Math.sin((k - .50) * SECONDS * 7.2)) * smooth(.50, .53, k) * smooth(.64, .61, k)
    host.stand({t: .5 + down, walk, time: t, look: sweep * .6 + (noise(t * .5, 8) - .5) * .3 * talk - hold * .22 + shared * (noise(t * .3, 5) - .5) * .8, lean: hold * .10 + open * (1 - wrap) * .05, tip: hold * -.05})
    const wave = noise(t * .55, 1), nod = noise(t * .7, 6)
    // Talking with both hands, then arms wide, then round you.
    host.reach('Right', V(-.24 - wave * .14, 1.08 + wave * .26, .30 + nod * .08).lerp(V(-.47, 1.27, .36), open).lerp(V(-.12, 1.36 - pat * .025, arms + .19 - pat * .02), wrap).lerp(V(-.25, .86, .10), gone), OUT(-1).lerp(LOW(-1), Math.max(talk, gone)), lerp(.95, .7, gone), lerp(-1.0, -1.5, open) * (1 - gone))
    host.reach('Left', V(.22 + nod * .10, 1.06 + nod * .16, .29 + wave * .06).lerp(V(.48, 1.20, .35), open).lerp(V(-.26, 1.17 + pat * .02, arms + .17), wrap).lerp(V(.16, 1.13, .31), gone).lerp(V(.24, 1.52, .36), shared), OUT(1).lerp(LOW(1), Math.max(talk, gone)), .97, lerp(1.0, lerp(1.5, -1.35, gone), open)); host.done(0, {dt, eye: you, glad: .22 + .55 * Math.max(open * .8, shared), talk: +(voice.on && k < .3)})
    pour.visible = near && k > .6; if (pour.visible) hand(host, 'Left', pour)
    // ------------------------------------------------ you, from inside: only your arms, and at the end your own glass
    const reach = seg(.20, .33) * (1 - seg(.72, .82)), glass = seg(.82, .94); me.show(near && (reach > .01 || glass > .01)); mine.visible = near && glass > .01
    if (me.mesh.visible) {
      const v = view(), round = seg(.35, .47) * (1 - seg(.69, .78)); me.yaw = toward(v.p, v.look); me.p.set(v.p.x, v.p.y - 1.63 - (1 - Math.max(reach, glass)) * .5, v.p.z).addScaledVector(V(Math.sin(me.yaw), 0, Math.cos(me.yaw)), -.10); me.stand({time: t, lean: hold * .06})
      me.reach('Left', V(.33, 1.33, .52).lerp(V(-.17, 1.40, arms + .30), round).lerp(V(.3, .7, .1), glass), OUT(1), 1, 1.2); me.reach('Right', V(-.33, 1.29, .52).lerp(V(-.16, 1.12, arms + .28), round).lerp(V(-.17, 1.40 + Math.sin(t * 1.1) * .006, .50), glass), OUT(-1).lerp(LOW(-1), glass), 1, lerp(-1.2, 1.35, glass)); me.done(); if (mine.visible) hand(me, 'Right', mine)
    }
    // ------------------------------------------------ the others
    met = lerp(met, meeting, 1 - Math.exp(-(dt || 9) * 2.2)); work(dt, you)
    crew.forEach((p, i) => {
      const {g} = p, own = noise(t * .16 + i * 3.7, i), watch = toward(p.p, met < .2 && own > .62 && k < .05 ? crew[(i + 2) % crew.length].p : own > .52 && near || k > .3 || met > .2 ? you : host.p), want = clamp(Math.atan2(Math.sin(watch - p.yaw), Math.cos(watch - p.yaw)), -1, 1), cheer = seg(.44, .54) * (1 - seg(.74, .84)) + shared * .9
      p.eyes = lerp(p.eyes ?? want, want, 1 - Math.exp(-(dt || 9) * 2.6)); const face = lerp(0, clamp(Math.atan2(Math.sin(toward(p.p, you) - p.turn), Math.cos(toward(p.p, you) - p.turn)), -.8, .8), Math.max(seg(.30, .5), met) * .6); p.yaw = p.turn + face
      p.stand({time: t + i * 2.3, look: p.eyes}); const s = g.hold, side = s === 'Left' ? 1 : -1, sip = smooth(.80, .92, noise(t * .21 + i * 5.3, 20 + i)) * (1 - cheer), up = Math.abs(Math.sin(t * 5.4 + i)) * .03 * cheer * (1 - shared)
      p.reach(s, V(side * .15, g.high, .30).lerp(V(side * .03, 1.42, .215), sip).lerp(V(side * .26, 1.60 + up, .34), cheer * [.9, .55, 1, .75, .85][i]), LOW(side), 1, side * -1.35)
      p.reach(s === 'Left' ? 'Right' : 'Left', i % 2 ? V(side * -.17, .93, .10) : V(side * -.21, .84, .08), V(-side, -.2, -.5), i % 2 ? .9 : .55); p.done(0, {dt, eye: watch === toward(p.p, you) ? you : host.p.clone().setY(host.p.y + 1.6), glad: .15 + cheer * .6 + met * .4}); hand(p, s, p.cup, sip * .75)
    })
  }
  pose()
  return {
    crates: spot(0, 0, CRATE), seconds: SECONDS, view, get shown() { return here.visible },
    /** Puts them all in the lane, or takes them away. Do it while nobody is near: on the lap that is once the sun is up and you are on the far side of the lake. */
    show(on) { here.visible = dark.visible = !!on; if (on) pose() },
    /** Metres round the lap where you stop, about three strides from the crates. */
    at: (() => { const w = spot(0, 3.3); let best = 1e9, s = 0; for (let i = W.trail.length * .7 | 0; i < W.trail.length; i += .5) { const [x, z] = W.trail.at(i), d = Math.hypot(x - w.x, z - w.z); if (d < best) { best = d; s = i } } return s })(),
    set(q) { k = clamp(q); pose() },
    /** They look back at you when you look at them. */
    meet(on) { meeting = +on },
    /** Who is on the crates, and which of the club stand round with a cup. */
    dress(name, others = []) { host.wear(hosted(name)); crew.forEach((p, i) => recast(p, {...p.g.look, ...others.find(o => o.stand === i), style: {}})) },
    update(t, dt, from) { if (!here.visible) return; time = t; near = from.distanceTo(C) < 190; /* the belt of trees hides them before that */ for (const p of [...crew, busy, host]) p.show(near); for (const c of cups) if (c !== pour && c !== mine) c.visible = near; if (near) pose(dt); else { me.show(false); pour.visible = mine.visible = false } }
  }
}
