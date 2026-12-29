// What it sounds like under water: hardly anything, and all of it close. A low murmur that comes and goes, waves that turn over above you, now and then
// a water beetle, your own arms, and bubbles. A bubble is a bell: how large it is says how high it rings (Minnaert), and its note climbs as it nears the surface.
import {clamp} from './place.js'

// What never stops has to stay so low that you only notice it when nothing else is going on: a lake that hisses sounds like a tap.
const MURMUR = .075, WASH = .011, HALLS = [.105, .070, .045, .024]
const {random, max, min, PI} = Math, some = (a, b) => a + random() * (b - a)
/** How high a bubble of `r` millimetres rings, in hertz. */
export const note = r => 3260 / r
export class Under {
  constructor(sound) {
    this.s = sound; this.t = 0; this.on = false; this.arm = 1; this.next = {gloop: 2, beetle: 6, beat: 0, growl: 0, flick: 0}; const c = this.c = sound.c, out = this.out = c.createGain(); out.gain.value = 0; out.connect(sound.below)
    // Walls of water answer everything a little, softly and without its top.
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let q = 0; q < 2; q++) { const a = ir.getChannelData(q); let low = 0; for (let i = 0; i < a.length; i++) { low += (random() * 2 - 1 - low) * .16; a[i] = low * (1 - i / a.length) ** 2.6 * min(1, i / 700) * 1.5 } }
    this.room = c.createConvolver(); this.room.buffer = ir; const g = c.createGain(); g.gain.value = .5; this.room.connect(g).connect(out)
    this.murmur = this.bed(95, .5, 'lowpass', [.053, .083]); this.wash = this.bed(250, .7, 'bandpass', [.11, .173]); this.halls = [98, 147, 196, 293].map((f, i) => this.bed(f, 34, 'bandpass', [.031 + i * .013, .057 + i * .009]))
  }
  /** A murmur that swells and sinks on two slow waves of its own. */
  bed(f, q, type, waves) {
    const {c} = this, h = c.createBiquadFilter(), move = c.createGain(), g = c.createGain(); h.type = type; h.frequency.value = f; h.Q.value = q; move.gain.value = .55; g.gain.value = 0
    for (const rate of [1, .83]) { const s = c.createBufferSource(); s.buffer = this.s.noise; s.loop = true; s.playbackRate.value = rate * .9; s.connect(h); s.start(0, random() * 6) }
    for (const w of waves) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = w; a.gain.value = .21; o.connect(a).connect(move.gain); o.start(0, 0) } h.connect(move).connect(g).connect(this.out); return g
  }
  /** One bubble, `r` millimetres across its middle. */
  bubble(t, r, gain, pan = 0) {
    const {c} = this, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), f = note(r) * some(.94, 1.06), len = clamp(.028 + r * .011, .03, .17); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * some(1.12, 1.55), t + len); p.pan.value = clamp(pan, -1, 1)
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .002 + r * .0003); g.gain.exponentialRampToValueAtTime(max(1e-5, gain * .003), t + len); o.connect(g).connect(p); p.connect(this.out); p.connect(this.room); o.start(t); o.stop(t + len + .01)
  }
  /** A string of them: large ones first, as they leave your mouth, and the small ones after. */
  string(t, n, over, big, gain, pan = 0) { for (let i = 0; i < n; i++) { const u = i / n, r = max(.9, big * (1 - .75 * u) * some(.45, 1.1)); this.bubble(t + over * (u * .8 + random() * .2), r, gain * (.35 + .65 * min(1, r / big)), pan + some(-.35, .35) * (.3 + u)) } }
  /** Water that is pushed aside: a soft rush that opens and shuts, and goes from one side to the other. */
  swish(t, len, [f0, f1, f2], gain, [a, b] = [0, 0], q = .7) {
    const {c} = this, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.s.noise; h.type = 'bandpass'; h.Q.value = q; h.frequency.setValueAtTime(f0, t); h.frequency.exponentialRampToValueAtTime(f1, t + len * .4); h.frequency.exponentialRampToValueAtTime(f2, t + len); p.pan.setValueAtTime(a, t); p.pan.linearRampToValueAtTime(b, t + len)
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + len * .36); g.gain.setTargetAtTime(0, t + len * .4, len * .17); s.connect(h).connect(g).connect(p); p.connect(this.out); p.connect(this.room); s.start(t, random() * 5, len + .1)
  }
  /** A blow you feel more than you hear. */
  thump(t, f0, f1, len, gain, pan = 0) { const {c} = this, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); p.pan.value = pan; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .012); g.gain.exponentialRampToValueAtTime(gain * .004, t + len); o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + len + .02) }

  /** Your head goes under, or comes out again. */
  go(on) {
    if (on === this.on) return; this.on = on; const {c} = this, t = c.currentTime; this.out.gain.setTargetAtTime(on ? 1 : 0, t, on ? .02 : .12); if (!on) { for (const g of this.halls) g.gain.setTargetAtTime(0, t, .1); return }
    this.murmur.gain.setTargetAtTime(MURMUR, t, .8); this.wash.gain.setTargetAtTime(WASH, t, 1.2); this.thump(t + .01, 92, 40, .42, .19); this.swish(t + .01, 1.1, [900, 420, 130], .19); this.string(t + .05, 34, 1.5, 9, .034); this.next.gloop = this.t + 3; this.next.beetle = this.t + 7
  }
  /** One arm after the other, with what it drags along. */
  stroke(v) { if (!this.on) return; const t = this.c.currentTime + .01, a = this.arm *= -1; this.swish(t, 1.05 - .2 * v, [150, 430 + 160 * v, 120], (.055 + .075 * v) * .55, [a * .55, a * .08], .8); this.string(t + .12, 2 + Math.round(4 * v), .5, 2.6, .006 + .006 * v, a * .4) }
  breathe() { if (!this.on) return; const t = this.c.currentTime + .02; for (let i = 0; i < 4; i++) this.bubble(t + i * some(.09, .13), some(9, 14), .030, some(-.1, .1)); this.string(t + .08, 15, .95, 7, .022) }
  /** Six metres of shark goes past: it comes from one side, and is gone on the other. */
  rush(from) { if (!this.on) return; const t = this.c.currentTime + .01; this.swish(t, 1.7, [70, 260, 60], .80, [from * .9, -from * .9], .5); this.swish(t + .16, 1.1, [240, 720, 180], .12, [from * .7, -from * .8]); this.thump(t + .30, 58, 31, .8, .42, 0); this.string(t + .5, 16, 1.2, 6, .020, -from * .5) }
  /** One frame. What is about: how near the shark is (0 to 1), the crocodile and a shoal that bolts, each with the side it is on, and how deep in the great hole you are. */
  tick(dt, {dread = 0, side = 0, croc = 0, crocSide = 0, bolt = 0, boltSide = 0, deep = 0} = {}) {
    if (!this.on) return; const {next, c} = this, now = c.currentTime, t = this.t += dt
    if (t > next.gloop) { next.gloop = t + some(2.6, 6.5) * (1 + deep); const n = 2 + (random() * 4 | 0), pan = some(-.7, .7); for (let i = 0; i < n; i++) this.bubble(now + .02 + i * some(.07, .17), some(7, 19), .0085 * (1 - .6 * deep), pan) } // a wave turns over above you
    if (t > next.beetle) { next.beetle = t + some(6, 15) * (1 + 2 * deep); const n = 7 + (random() * 9 | 0), pan = some(-.9, .9), f = some(2500, 3900), gap = some(.028, .045); for (let i = 0; i < n; i++) this.click(now + .02 + i * gap, f, .0030 * (.4 + .6 * Math.sin((i + 1) / (n + 1) * PI)), pan) }
    // A heart, yours or its own: slow while it only circles, quick when it comes.
    if (dread > .03 && t > next.beat) { next.beat = t + 1.25 - .66 * dread; const g = .10 + .36 * dread; this.thump(now + .01, 62, 41, .20, g); this.thump(now + .20 - .05 * dread, 54, 37, .24, g * .72) }
    if (croc > .05 && t > next.growl) { next.growl = t + some(5, 9); for (let i = 0; i < 22; i++) this.thump(now + .02 + i * .041, 88 - i * .7, 52, .07, .085 * croc * Math.sin((i + 1) / 23 * PI), crocSide * .7) } // it hums so low that the water shakes
    if (bolt > .1 && t > next.flick) { next.flick = t + .9; for (let i = 0; i < 5; i++) this.swish(now + .01 + i * some(.02, .05), .15, [700, 1500, 600], .030 * bolt, [boltSide * .3, boltSide * .9]) }
    if (!(t < next.halls)) { next.halls = t + .25; this.halls.forEach((g, i) => g.gain.setTargetAtTime(deep * HALLS[i], now, 1.5)); this.wash.gain.setTargetAtTime(WASH * (1 - .5 * deep), now, 1.5); this.murmur.gain.setTargetAtTime(MURMUR * (1 + .3 * deep), now, 1.5) }
  }
  click(t, f, gain, pan) { const {c} = this, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = 'triangle'; o.frequency.value = f; p.pan.value = pan; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .001); g.gain.exponentialRampToValueAtTime(gain * .01, t + .012); o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + .015) }
}
