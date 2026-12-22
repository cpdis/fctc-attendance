// Every sound is made here as it plays: feet on sand and timber, wind, water, birds, frogs and the radio.
export class Sound {
  constructor() { this.on = true; this.next = {bird: 2, frog: 5} }
  start() {
    if (this.c) { this.c.resume?.(); return }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return
    const c = this.c = new A(), n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    this.out = c.createGain(); this.out.gain.value = this.on ? .9 : 0; const k = c.createDynamicsCompressor(); this.out.connect(k).connect(c.destination)
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let q = 0; q < 2; q++) { const a = ir.getChannelData(q); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2) * (i < 900 ? i / 900 : 1) }
    this.wood = c.createConvolver(); this.wood.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; this.wood.connect(wet).connect(this.out)
    this.wind = this.bed(420, .5, 'lowpass'); this.leaves = this.bed(3600, .4, 'bandpass'); this.lap = this.bed(260, 1.2, 'bandpass'); this.wind.gain.value = .05; this.leaves.gain.value = .008
  }
  bed(f, q, type) { const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; h.type = type; h.frequency.value = f; h.Q.value = q; g.gain.value = 0; s.connect(h).connect(g).connect(this.out); s.start(0, Math.random() * 1.8); return g }
  mute(m) { this.on = !m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : .9, this.c.currentTime, .05) }
  burst(t, len, f, q, gain, type = 'bandpass', pan = 0, send = 0) {
    const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; h.type = type; h.frequency.value = f; h.Q.value = q; p.pan.value = pan
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(h).connect(g).connect(p).connect(this.out); if (send) p.connect(this.wood); s.start(t, Math.random() * 1.7, len + .05)
  }
  tone(t, len, f0, f1, gain, {type = 'sine', pan = 0, send = .5, dry = 1, mod = 0, depth = 0} = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); p.pan.value = pan
    if (mod) { const m = c.createOscillator(), a = c.createGain(); m.frequency.value = mod; a.gain.value = depth; m.connect(a).connect(o.frequency); m.start(t); m.stop(t + len) }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(.02, len * .25)); g.gain.setValueAtTime(gain, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); w.gain.value = dry; o.connect(g).connect(p); p.connect(w).connect(this.out); if (send) p.connect(this.wood); o.start(t); o.stop(t + len + .02)
  }
  step(kind, foot, speed) {
    if (!this.c || !this.on) return; const t = this.c.currentTime + .005, v = .5 + Math.min(1, speed / 5) * .5, pan = foot ? .16 : -.16, r = () => .88 + Math.random() * .24
    if (kind === 'deck') { this.tone(t, .13, 118 * r(), 62, .34 * v, {pan, send: .35}); this.tone(t, .05, 290 * r(), 190, .13 * v, {type: 'triangle', pan, send: .3}); this.burst(t, .05, 1500 * r(), .7, .10 * v, 'bandpass', pan, .2) }
    else { this.burst(t, .10, 520 * r(), .6, .30 * v, 'lowpass', pan); this.burst(t + .012, .085, 2500 * r(), .8, .085 * v, 'bandpass', pan); this.burst(t + .05, .07, 4200 * r(), 1, .028 * v, 'bandpass', pan) }
  }
  radio(open = true) {
    if (!this.c || !this.on) return; const t = this.c.currentTime + .01
    if (open) { this.burst(t, .16, 1900, 1.2, .11); this.burst(t + .10, .06, 2600, 2, .08); this.tone(t + .17, .045, 980, 960, .03, {type: 'square', send: 0}) } else { this.burst(t, .10, 2100, 1.4, .07); this.burst(t + .08, .16, 1300, 1, .045) }
  }
  click() { if (this.c && this.on) { const t = this.c.currentTime; this.burst(t, .02, 3200, 2, .16); this.burst(t + .06, .03, 2100, 2, .13) } }
  page() { if (this.c && this.on) { const t = this.c.currentTime; this.burst(t, .22, 3400, .6, .05); this.burst(t + .09, .16, 5200, .7, .04) } }
  splash() { if (this.c && this.on) this.burst(this.c.currentTime, .3, 900, .6, .06) }
  bird(near) {
    const t = this.c.currentTime + .05, pan = Math.random() * 1.8 - .9, g = .012 + Math.random() * .016, k = Math.random(), o = {pan, send: 1.2, dry: .35}
    if (k < .34) { let a = t; for (let i = 0; i < 4 + Math.random() * 4; i++) { const f = 2300 + Math.random() * 1500; this.tone(a, .07, f, f * (Math.random() < .5 ? 1.25 : .78), g, o); a += .09 + Math.random() * .05 } } // reed warbler, busy and close to the water
    else if (k < .6) { let a = t; for (const [f, h, l] of [[1500, 1980, .16], [1980, 1700, .12], [1250, 2100, .22], [1720, 1320, .2]]) { this.tone(a, l, f, h, g * .9, {...o, mod: 31, depth: 70}); a += l * .8 } } // magpie, a slow warble
    else if (k < .85) for (let i = 0; i < 3; i++) this.tone(t + i * .17, .06, 3600, 3100, g * .8, o) // wagtail chatter
    else for (let i = 0; i < 2; i++) this.tone(t + i * .42, .24, 620, 540, g * .8, {...o, type: 'triangle', mod: 14, depth: 40}) // a coot or a swan, far off
  }
  frog(near) { const t = this.c.currentTime + .05, pan = Math.random() * .8 - .4; for (let i = 0; i < 9; i++) { const f = 96 + i * 7; this.tone(t + i * .085, .06, f, f * 1.1, .05 * near, {type: 'sawtooth', pan, send: .5, dry: .5}) } } // motorbike frog, changing up a gear
  update(dt, {water, frogs, wind}) {
    if (!this.c) return; const t = this.c.currentTime
    this.wind.gain.setTargetAtTime(.035 + wind * .05, t, .8); this.leaves.gain.setTargetAtTime(.004 + wind * .010, t, .6); this.lap.gain.setTargetAtTime(water * (.05 + .03 * Math.sin(t * 1.7)), t, .4)
    if (!this.on) return
    if ((this.next.bird -= dt) < 0) { this.next.bird = 1.2 + Math.random() * 4.5; this.bird() }
    if ((this.next.frog -= dt) < 0) { this.next.frog = 3 + Math.random() * 6; if (frogs > .05) this.frog(frogs) }
  }
}
