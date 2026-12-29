// A jarrah sign for each runner, routed by hand and painted.
import * as THREE from 'three'
import {height, lap, onDeck, paving, random, reeds, trail, wet} from './world.js'
import {Timber, timberMaterial, flatDepth} from './bridge.js'
import {pictureMaterial} from './solid.js'
import {signGround} from './sets/places.js'
import {Solids} from './sets/solids.js'

export const PINK = '#f0809a' // the club's pink, a shade lighter so it reads on dark timber
// The board is laid out on 1200 dots across and kept at 840, which is as many as a phone shows of it when you stand right in front.
const W = 1.16, H = .66, PX = 1200, PY = Math.round(PX * H / W), KEEP = .7, sheet = () => { const c = document.createElement('canvas'); c.width = Math.round(PX * KEEP); c.height = Math.round(PY * KEEP); const g = c.getContext('2d'); g.scale(c.width / PX, c.height / PY); return [c, g] }

const planks = []
/** Three boards of jarrah, edge to edge. The grain takes hundreds of strokes, so it is drawn for three boards and each name is cut in one of them. */
function plank(k) {
  if (planks[k]) return planks[k]; const [c, g] = sheet(), R = random(7 + k * 97), grain = (n, lo, hi, a) => { for (let i = 0; i < n; i++) { const y = R() * PY, h = 1 + R() * R() * 5; g.strokeStyle = `rgba(${lo.map((v, k) => Math.round(v + (hi[k] - v) * R())).join()},${a * (.4 + R())})`; g.lineWidth = h; g.beginPath(); g.moveTo(-10, y); const b = (R() - .5) * 26; for (let x = 0; x <= PX; x += PX / 6) g.lineTo(x, y + Math.sin(x * .004 + i) * 5 + b * x / PX); g.stroke() } }
  g.fillStyle = '#573629'; g.fillRect(0, 0, PX, PY)
  for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(${[[122, 80, 62], [78, 46, 35], [104, 66, 50]][k].join()},.5)`; g.fillRect(0, k * PY / 3, PX, PY / 3) }
  grain(220, [32, 17, 12], [88, 52, 39], .26); grain(90, [132, 90, 70], [168, 122, 98], .18)
  for (const k of [1, 2]) { g.fillStyle = 'rgba(16,6,3,.85)'; g.fillRect(0, k * PY / 3 - 2.5, PX, 5); g.fillStyle = 'rgba(210,140,100,.20)'; g.fillRect(0, k * PY / 3 + 3, PX, 2.5) }
  return planks[k] = c
}
/** Routes a name into the board. With nobody to name, it waits for whoever joins next. */
function board(g, person) {
  g.drawImage(plank(person ? (person.name.length + person.runs) % 3 : 0), 0, 0, PX, PY)
  const cut = (text, x, y, font, fill, align = 'left', max) => { // a routed groove: dark on the upper lip, lit on the lower one
    g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic'
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,6,3,.9)'; g.lineWidth = 9; g.strokeText(text, x - 1.5, y - 4, max); g.strokeStyle = 'rgba(214,140,102,.5)'; g.lineWidth = 6; g.strokeText(text, x + 1.5, y + 4, max)
    g.fillStyle = fill; g.fillText(text, x, y, max)
  }
  // Park signs are lettered in capitals, and the letters are drawn wider or narrower to fill the board. The widest cut that holds its height wins.
  const face = (cuts, size) => `700 ${size}px "${cuts}", "National Park", sans-serif`, fill = (text, wide, tall) => { let best = ''; for (const c of ['Parkly XW', 'Parkly W', 'Parkly', 'Parkly C']) { g.font = face(c, 100); const size = Math.floor(Math.min(tall, wide / g.measureText(text).width * 100)); best = face(c, size); if (size >= tall) break } return best }
  const cream = '#f0e6d0', L = 92, wide = PX - L * 2, foot = PY * .855
  if (!person) { const f = fill('ROOM FOR', wide, 236); cut('ROOM FOR', PX / 2, PY * .455, f, cream, 'center'); cut('ONE MORE', PX / 2, PY * .80, f, PINK, 'center') } else {
    const name = person.call.toUpperCase(); cut(name, L, PY * .535, fill(name, wide, 306), cream)
    const runs = String(person.runs), big = face('Parkly W', 206), small = face('Parkly', 82); cut(runs, L, foot, big, PINK); g.font = big; const w = g.measureText(runs).width
    cut(person.runs === 1 ? 'RUN' : 'RUNS', L + w + 24, foot, small, cream); cut(person.km.toLocaleString('en-AU') + ' KM', PX - L, foot, small, cream, 'right'); cut('2026', PX - L, PY * .155, face('Parkly', 58), '#d9c6a6', 'right')
  }
  for (const [x, y] of [[40, 46], [PX - 40, 46], [40, PY - 46], [PX - 40, PY - 46]]) { const q = g.createRadialGradient(x - 4, y - 4, 2, x, y, 16); q.addColorStop(0, '#cfcac0'); q.addColorStop(.7, '#7c766c'); q.addColorStop(1, '#1c0c07'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill() }
  g.strokeStyle = 'rgba(20,7,4,.8)'; g.lineWidth = 12; g.strokeRect(0, 0, PX, PY)
}
/** Where a sign stands: beside the trail, `out` metres off its middle, on dry verge. Where that is water, reeds or paving, it comes in a little or goes up or down the way. */
export function signSpot({s, side, out = 2.35}) {
  const at = (s, out) => { const h = trail.heading(s), [x, z] = trail.at(s); return {x: x + Math.cos(h) * side * out, z: z + Math.sin(h) * side * out, h} }
  for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) for (const o of [out, out - .4, out + .4]) { const p = at(s + d, o); if (wet(p.x, p.z) > .15 && paving(p.x, p.z) > .15 && reeds(p.x, p.z) < -.2 && !onDeck(p.x, p.z, 1, 2)) return p }
  return at(s, out)
}
let shared = null
const picture = ([c, g]) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return {t, g} }
/** Boards with nobody on them yet all show the same picture. */
function roomForOneMore() { if (!shared.room) { shared.room = picture(sheet()); board(shared.room.g, null) } return shared.room.t }
/** The posts and the board are the same for all of them. */
function timber(tex) {
  if (shared) return shared; const T = new Timber(); for (const k of [-1, 1]) T.beam([k * (W / 2 - .17), -.5, -.075], [k * (W / 2 - .17), 1.66, -.075], .095, .095, [1, 0, 0], .9)
  T.beam([-W / 2, 1.24, -.012], [W / 2, 1.24, -.012], .034, H, [0, 1, 0], .5); return shared = {wood: T.geometry(), face: new THREE.PlaneGeometry(W, H), look: timberMaterial(tex, [.80, .46, .35]), dark: flatDepth(), room: null}
}
export class Sign {
  constructor(spot, {tex, scene, shade: shadowScene, renderer}) {
    const {x, z, h} = signSpot(spot), y = height(x, z), face = h + Math.PI + spot.side * .42 // turned back towards the runners
    this.spot = spot; this.s = spot.s; this.centre = new THREE.Vector3(x, y + 1.24, z); this.normal = new THREE.Vector3(Math.sin(face), 0, -Math.cos(face)); this.renderer = renderer
    const group = this.group = new THREE.Group(), {wood, face: flat, look, dark} = timber(tex); group.position.set(x, y, z); group.rotation.y = Math.PI - face
    group.add(new THREE.Mesh(wood, look)); this.face = new THREE.Mesh(flat, pictureMaterial(roomForOneMore().image, .3)); this.face.position.set(0, 1.24, .0065); group.add(this.face)
    // Your head torch: it comes up on the board you stop to read, and your own name catches the eye from further off.
    const m = this.face.material; m.side = THREE.FrontSide; m.uniforms.lamp = {value: 0}; m.fragmentShader = m.fragmentShader.replace('uniform sampler2D map;', 'uniform sampler2D map;uniform float lamp;').replace('+a*.05', '+a*(.05+lamp*(1.15-1.1*dot(vUv-.5,vUv-.5)))')
    scene.add(group); group.updateMatrixWorld(true); const s = new THREE.Mesh(wood, dark); s.matrixAutoUpdate = false; s.matrix.copy(group.matrixWorld); shadowScene.add(s)
  }
  /** Paints a name on the board, or room for one more. It goes to the graphics chip at once, so do it before the lap begins and not on the way. */
  set(person) {
    this.person = person; const u = this.face.material.uniforms.map, own = person ? this.own ??= picture(sheet()) : null; if (own) { board(own.g, person); own.t.needsUpdate = true; this.renderer.initTexture(own.t) }
    u.value = own ? own.t : shared.room.t
  }
  shine(dt, read, mine) { const l = this.face.material.uniforms.lamp; l.value += (Math.max(read * .5, mine ? .24 : 0) - l.value) * (1 - Math.exp(-dt * 4)) }
  /** Where to stand to read it. The free part of the screen is given as fractions: its centre and its width. */
  view(aspect, fov, {cx, cy, w}) {
    const k = 2 * Math.tan(fov * Math.PI / 360), d = Math.max(1.35, W / (.90 * w * k * aspect)), right = new THREE.Vector3(this.normal.z, 0, -this.normal.x), aim = this.centre.clone().addScaledVector(right, (.5 - cx) * k * aspect * d), p = aim.clone().addScaledVector(this.normal, d); p.y += .06
    return {p, look: aim.add(new THREE.Vector3(0, (cy - .5) * k * d, 0))} // stepping sideways keeps the board square on
  }
}
const SEEN = 130 // metres from which a board is still more than a few dots wide
/** A part: every sign round the lake, in the order you come to them. The part is the list itself: `stage.signs[i]`, each with its `s`. */
export async function signs(stage) {
  const walls = new Solids(), list = stage.signs, t0 = performance.now()
  await signGround(stage.W); const t1 = performance.now(); let work = 0
  for (const spot of lap.signs) { const t = performance.now(), g = new Sign(spot, stage), c = Math.cos(g.group.rotation.y), q = Math.sin(g.group.rotation.y), {x, z} = g.centre; g.set(null); list.push(g); walls.line([x - c * W / 2, z + q * W / 2], [x + c * W / 2, z - q * W / 2], .08); work += performance.now() - t; await stage.step() }
  return Object.assign(list, {ms: {signs: [Math.round(work), Math.round(t1 - t0)]}, walls, solid: (x, z, r) => walls.hit(x, z, r), lists(camera) { for (const g of list) g.group.visible = g.centre.distanceTo(camera.position) < SEEN }})
}
