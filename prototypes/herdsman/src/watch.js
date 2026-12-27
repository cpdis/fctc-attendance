// Your left wrist, and the watch on it. It is out of sight while you run. It comes up when you ask for it, when it has something to say (each
// kilometre, as a real one does) and while you stand still, and whatever you can press is only there while it is up. The arm is a picture that
// tools/wrist.mjs draws; here it is lit for the hour. The screen is ordinary text, so it stays sharp and can be read out loud.
import picture from '../data/wrist.webp'
import {clamp, smooth} from './place.js'
import {$, calm} from './dom.js'
import {dial} from './map.js'

const TINTS = ['zenith', 'horizon', 'sunCol'], code = v => Math.round(255 * clamp(v) ** .45), paint = c => `rgb(${c.map(code).join()})`
export class Wrist {
  constructor() {
    this.root = $('wrist'); this.arm = $('arm'); this.at = this.v = this.left = this.wait = 0; this.lit = []; this.on = dial($('dial'))
    const im = new Image(); im.onload = () => { this.im = im; this.sun = document.createElement('canvas'); for (const c of [this.arm, this.sun]) { c.width = im.width; c.height = im.height / 2 } this.lit = [] }; im.src = picture
  }
  /** Up for so many seconds. It does not shorten what was asked for before. */
  raise(seconds = 5) { this.left = Math.max(this.left, seconds) }
  lower() { this.left = 0 }
  /** Words on the screen instead of the numbers, for a while or until the next. Nothing at all brings the numbers back. */
  note(big = '', small = '', seconds = 1e9) { this.till = big ? seconds : 0; $('watch').classList.toggle('note', !!big); if (big) { $('note').style.setProperty('--long', Math.max(...big.split(' ').map(w => w.length))); $('note').firstChild.textContent = big; $('note').lastChild.textContent = small } }
  /** Where you are on the little lake, and how much of the ring is full, from 0 to 1. */
  place(x, z, full) { const [a, b] = this.on(x, z), key = `${a.toFixed(1)} ${b.toFixed(1)} ${full.toFixed(3)}`; if (key === this.key) return; this.key = key; const s = $('watch').style; s.setProperty('--seen', b > 34 && b < 66 && a > 13 && a < 87 ? 0 : 1); s.setProperty('--x', a.toFixed(1) + '%'); s.setProperty('--y', b.toFixed(1) + '%'); s.setProperty('--full', full.toFixed(3)) }
  /** One frame. `stay` holds it up, `step` is where you are in your stride and `hard` how much that shakes it. */
  step(dt, stay, step, hard) {
    this.left = Math.max(0, this.left - dt); if (this.till && (this.till -= dt) <= 0) this.note(); const up = this.up = stay || this.left > 0
    if (calm) this.at = up ? 1 : 0; else { this.v += ((up - this.at) * 90 - this.v * 17) * dt; this.at += this.v * dt; if (Math.abs(up - this.at) + Math.abs(this.v) < .002) this.at = +up }
    const bob = calm || !this.at ? 0 : hard * Math.sin(step * Math.PI) * 3.2, key = this.at.toFixed(3) + bob.toFixed(1); if (key === this.pose) return; this.pose = key; const s = this.root.style; s.setProperty('--k', this.at.toFixed(3)); s.setProperty('--bob', bob.toFixed(1) + 'px')
  }
  /** Lights the sleeve by the sky, the sun where it reaches you (`open`, from 0 to 1) and your own head torch, but only when it has changed enough to see. */
  light(U, open, torch, dt) {
    if (!this.im || !this.up && this.lit.length || (this.wait -= dt) > 0) return; this.wait = .6
    const [zen, hor, sun] = TINTS.map(k => { const {x, y, z} = U[k].value; return [x, y, z] }), e = U.exposure.value, sky = zen.map((v, i) => (v * .45 + hor[i] * .55) * e * .9 + torch * [.42, .39, .32][i]), beam = sun.map(v => v / 9 * e * open), now = [...sky, ...beam]
    if (now.every((v, i) => Math.abs(v - (this.lit[i] ?? 9)) < .05)) return; this.lit = now
    const w = this.arm.width, h = this.arm.height, one = (c, from, tint) => { const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(this.im, 0, from, w, h, 0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.fillStyle = paint(tint); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(this.im, 0, 0, w, h, 0, 0, w, h); return g }
    const g = one(this.arm, 0, sky); if (Math.max(...beam) > .02) { one(this.sun, h, beam); g.globalCompositeOperation = 'lighter'; g.drawImage(this.sun, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(this.im, 0, 0, w, h, 0, 0, w, h) }
    $('watch').style.setProperty('--glow', (1 - smooth(.25, .7, sky[1] + beam[1])).toFixed(2))
  }
}
