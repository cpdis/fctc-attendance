// Every sound is made here as it plays: feet on sand, road and timber, wind, water, traffic, frogs, coffee and the radio. The birds are in birds.js.
import {BIRDS, HERTZ, song} from './birds.js'

// What you hear round the lap. `road` is the hum of the main roads, `cars` seconds between cars going past, `birds` how often each
// one sings, `frogs` how loud the motorbike frogs are, `coffee` the machine and the crates at the end.
const PLACES = {
  door: {road: .9, cars: 9, birds: {magpie: 6, wagtail: 2, dove: 3, wattlebird: 3, raven: 1.5, kookaburra: .8}, frogs: .1, pause: 3.6},
  drain: {road: .30, cars: 26, birds: {warbler: 5, magpie: 3, wagtail: 2, coot: 2, swamphen: 2, grassbird: 2, ringneck: 2, duck: 1.5, wattlebird: 1.5}, frogs: 1, pause: 2},
  hill: {road: .42, cars: 18, birds: {magpie: 3, warbler: 4, wagtail: 3, coot: 1.5, raven: 2, ringneck: 2, lorikeet: 2, grassbird: 1.5}, frogs: .7, pause: 2.4},
  centre: {road: .22, cars: 34, birds: {coot: 3, warbler: 5, wagtail: 2, magpie: 2, swamphen: 3, grassbird: 3, swan: 2, duck: 2, lorikeet: 1.5, wattlebird: 2}, frogs: 1, pause: 2},
  woods: {road: .12, cars: 60, birds: {warbler: 5, magpie: 3, wagtail: 3, coot: 1.5, grassbird: 3, ringneck: 3, swamphen: 1.5, swan: 1.5, wattlebird: 2.5, raven: 1}, frogs: 1, pause: 1.8},
  home: {road: .55, cars: 14, birds: {magpie: 4, wagtail: 3, warbler: 2, wattlebird: 3, lorikeet: 2.5, ringneck: 2, raven: 1.5, dove: 2, kookaburra: .8}, frogs: .5, pause: 2.6, coffee: 1}
}
const SONGS = 3, BIRDSONG = .30 // how many ways each bird has of singing its song, and how loud a magpie is right beside you
const LEVEL = 1.75 // loud enough for a phone held in one hand, with room left before anything clips
export class Sound {
  constructor() { this.on = true; this.next = {bird: 2, frog: 5, car: 6, cup: 3}; this.here = PLACES.woods; this.singers = []; this.songs = {}; this.heard = new Set() }
  /** Which part of the lap you are on. */
  place(id) { this.here = PLACES[id] ?? PLACES.woods; this.next.car = 3 + Math.random() * this.here.cars; this.next.bird = .6; this.singers = []; this.heard.clear(); this.learn() }
  /** Works out three songs for each bird that lives here, one at a time, so that no picture has to wait for them. */
  learn() {
    if (!this.c || this.learning) return; const kind = Object.keys(this.here.birds).sort((a, b) => (this.songs[a]?.length ?? 0) - (this.songs[b]?.length ?? 0))[0], list = this.songs[kind] ?? []; if (list.length >= SONGS) return this.more()
    this.learning = true; setTimeout(() => { this.write(kind); this.learning = false; this.learn() }, 60)
  }
  start(ctx = null) {
    if (this.c) { this.c.resume?.(); return }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return
    const c = this.c = ctx ?? new A(), n = c.sampleRate * 7, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    this.out = c.createGain(); this.out.gain.value = this.on ? LEVEL : 0; const k = c.createDynamicsCompressor(); this.out.connect(k).connect(c.destination)
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let q = 0; q < 2; q++) { const a = ir.getChannelData(q); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2) * (i < 900 ? i / 900 : 1) }
    this.wood = c.createConvolver(); this.wood.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; this.wood.connect(wet).connect(this.out)
    this.wind = this.bed(420, .5, 'lowpass'); this.leaves = this.bed(3600, .4, 'bandpass'); this.lap = this.bed(260, 1.2, 'bandpass'); this.road = this.bed(130, .4, 'lowpass'); this.tyres = this.bed(760, .5, 'bandpass'); this.steam = this.bed(5200, .7, 'highpass'); this.wind.gain.value = .004; this.leaves.gain.value = .0004; this.learn()
  }
  /** The cars you can see: each has its own tyres, louder and higher as it comes at you. `cars` are {near, pan, closing}. */
  traffic(cars) {
    const t = this.c.currentTime; this.lanes ??= []
    cars.forEach((q, i) => {
      const lane = this.lanes[i] ??= (() => { const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; s.loop = true; h.type = 'bandpass'; h.Q.value = .55; g.gain.value = 0; s.connect(h).connect(g).connect(p).connect(this.out); s.start(0, i * .7); return {h, g, p} })()
      lane.g.gain.setTargetAtTime(q.near, t, .07); lane.p.pan.setTargetAtTime(q.pan * .85, t, .07); lane.h.frequency.setTargetAtTime(700 + q.closing * 22, t, .08)
    })
  }
  /** A steady hiss or rumble. Two copies at different speeds, so it never comes round to the same place. */
  bed(f, q, type) { const c = this.c, h = c.createBiquadFilter(), g = c.createGain(); h.type = type; h.frequency.value = f; h.Q.value = q; g.gain.value = 0; for (const rate of [1, .83]) { const s = c.createBufferSource(), half = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; half.gain.value = .71; s.connect(half).connect(h); s.start(0, Math.random() * 6) } h.connect(g).connect(this.out); return g }
  mute(m) { this.on = !m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : LEVEL, this.c.currentTime, .05) }
  burst(t, len, f, q, gain, type = 'bandpass', pan = 0, send = 0) {
    const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; h.type = type; h.frequency.value = f; h.Q.value = q; p.pan.value = pan
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(h).connect(g).connect(p).connect(this.out); if (send) p.connect(this.wood); s.start(t, Math.random() * 1.7, len + .05)
  }
  tone(t, len, f0, f1, gain, {type = 'sine', pan = 0, send = .5, dry = 1, mod = 0, depth = 0} = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); p.pan.value = pan
    if (mod) { const m = c.createOscillator(), a = c.createGain(); m.frequency.value = mod; a.gain.value = depth; m.connect(a).connect(o.frequency); m.start(t); m.stop(t + len) }
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(.02, len * .25)); g.gain.setValueAtTime(gain, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); w.gain.value = dry; o.connect(g).connect(p); p.connect(w).connect(this.out); if (send) p.connect(this.wood); o.start(t); o.stop(t + len + .02)
  }
  step(kind, foot, speed) {
    if (!this.c || !this.on) return; const t = this.c.currentTime + .005, v = .5 + Math.min(1, speed / 5) * .5, pan = foot ? .16 : -.16, r = () => .88 + Math.random() * .24
    if (kind === 'road') { this.burst(t, .055, 900 * r(), .7, .22 * v, 'lowpass', pan); this.tone(t, .05, 150 * r(), 90, .10 * v, {pan, send: .1}); this.burst(t + .03, .04, 3200 * r(), .9, .035 * v, 'bandpass', pan) }
    else if (kind === 'concrete') { this.burst(t, .035, 1700 * r(), .8, .15 * v, 'bandpass', pan, .12); this.burst(t, .05, 620 * r(), .7, .20 * v, 'lowpass', pan); this.tone(t, .04, 175 * r(), 110, .08 * v, {pan, send: .25}) }
    else if (kind === 'deck') { this.tone(t, .13, 118 * r(), 62, .19 * v, {pan, send: .35}); this.tone(t, .05, 290 * r(), 190, .10 * v, {type: 'triangle', pan, send: .3}); this.burst(t, .05, 1500 * r(), .7, .10 * v, 'bandpass', pan, .2) }
    else { this.burst(t, .10, 520 * r(), .6, .30 * v, 'lowpass', pan); this.burst(t + .012, .085, 2500 * r(), .8, .085 * v, 'bandpass', pan); this.burst(t + .05, .07, 4200 * r(), 1, .028 * v, 'bandpass', pan) }
  }
  radio(open = true) {
    if (!this.c || !this.on) return; const t = this.c.currentTime + .01
    if (open) { this.burst(t, .16, 1900, 1.2, .11); this.burst(t + .10, .06, 2600, 2, .08); this.tone(t + .17, .045, 980, 960, .03, {type: 'square', send: 0}) } else { this.burst(t, .10, 2100, 1.4, .07); this.burst(t + .08, .16, 1300, 1, .045) }
  }
  click() { if (this.c && this.on) { const t = this.c.currentTime; this.burst(t, .02, 3200, 2, .16); this.burst(t + .06, .03, 2100, 2, .13) } }
  page() { if (this.c && this.on) { const t = this.c.currentTime; this.burst(t, .22, 3400, .6, .05); this.burst(t + .09, .16, 5200, .7, .04) } }
  splash() { if (this.c && this.on) this.burst(this.c.currentTime, .3, 900, .6, .06) }
  /** The two that sing the most get a few more. */
  more() { const k = ['magpie', 'warbler'].find(k => this.here.birds[k] && this.songs[k].length < SONGS + 3); if (k) { this.learning = true; setTimeout(() => { this.write(k); this.learning = false; this.more() }, 200) } }
  write(kind) { const list = this.songs[kind] ??= [], a = song(kind, list.length * 7 + 3), b = this.c.createBuffer(1, a.length, HERTZ); b.copyToChannel(a, 0); list.push(b) }
  /** A bird takes up a perch somewhere ahead: in the trees, or where the reeds and the water are. It sings from there while you go past. */
  perch(kind, {me, wet, seen}, at = seen?.(BIRDS[kind].seen ?? kind)) {
    const B = BIRDS[kind]; if (at && Math.hypot(at.x - me.x, at.z - me.z) > 75) at = null
    for (let i = 0; i < 14 && !at; i++) { const on = 4 + Math.random() * 56, off = (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 34), x = me.x + Math.sin(me.yaw) * on + Math.cos(me.yaw) * off, z = me.z - Math.cos(me.yaw) * on + Math.sin(me.yaw) * off, w = wet(x, z); if (B.wet ? w < 3 : w > .5) at = {x, z} }
    if (at) this.singers.push({kind, x: at.x, z: at.z, left: B.songs[0] + Math.floor(Math.random() * (B.songs[1] - B.songs[0] + 1)), next: Math.random() * .6, own: .965 + Math.random() * .07}); return at
  }
  sing(b, me) {
    const list = this.songs[b.kind]; if (!list?.length) return; const B = BIRDS[b.kind], c = this.c, t = c.currentTime + .03, dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz), pan = Math.sin(Math.atan2(dx, -dz) - me.yaw) * Math.min(.88, d / 7), near = (b.close ? 1.5 : 1) / (1 + (d / 13) ** 1.35)
    const s = c.createBufferSource(), h = c.createBiquadFilter(), p = c.createStereoPanner(), g = c.createGain(), dry = c.createGain(), far = c.createGain(); s.buffer = list[Math.floor(Math.random() * list.length)]; s.playbackRate.value = b.own
    // Air and leaves take the top off a song, and the woods answer it, more so from further off.
    h.type = 'lowpass'; h.frequency.value = Math.max(2600, 15000 * Math.exp(-d / 62)); h.Q.value = .4; g.gain.value = B.loud * BIRDSONG * near; dry.gain.value = 1 - Math.min(.65, d / 85); far.gain.value = .22 + Math.min(1.1, d / 45); p.pan.value = pan
    if (B.up) { const len = s.buffer.duration, side = Math.random() < .5 ? -1 : 1; g.gain.value = 0; g.gain.setValueAtTime(.004, t); g.gain.exponentialRampToValueAtTime(B.loud * BIRDSONG * .5, t + len * .5); g.gain.exponentialRampToValueAtTime(.002, t + len); p.pan.setValueAtTime(-side * .9, t); p.pan.linearRampToValueAtTime(side * .9, t + len); s.playbackRate.setValueAtTime(1.05, t); s.playbackRate.linearRampToValueAtTime(.95, t + len) }
    s.connect(h).connect(g).connect(p); p.connect(dry).connect(this.out); p.connect(far).connect(this.wood); s.start(t); return s.buffer.duration
  }
  /** The one you have just spotted says something. */
  answer(kind, at, me) { if (!this.c || !this.on) return; const k = Object.keys(BIRDS).find(b => (BIRDS[b].seen ?? b) === kind); if (!k) return; if (!this.songs[k]?.length) this.write(k); this.sing({kind: k, x: at.x, z: at.z, own: 1, close: true}, me) }
  /** Somebody else on their way to work. */
  car(loud) {
    const c = this.c, t = c.currentTime + .05, len = 5 + Math.random() * 2, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), way = Math.random() < .5 ? 1 : -1; s.buffer = this.noise; s.loop = true; h.type = 'bandpass'; h.Q.value = .6
    h.frequency.setValueAtTime(640, t); h.frequency.linearRampToValueAtTime(980, t + len * .48); h.frequency.linearRampToValueAtTime(520, t + len * .62); h.frequency.linearRampToValueAtTime(400, t + len); p.pan.setValueAtTime(-way * .8, t); p.pan.linearRampToValueAtTime(way * .8, t + len)
    g.gain.value = 0; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 * loud, t + len * .5); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(h).connect(g).connect(p).connect(this.out); s.start(t, Math.random()); s.stop(t + len + .1)
  }
  /** After the run: milk crates knocking together, glasses, a glass filling from the keg, the keg itself, and the steam wand. */
  cup(near) {
    const t = this.c.currentTime + .05, pan = Math.random() * 1.2 - .6, k = Math.random()
    if (k < .30) for (let i = 0; i < 2 + Math.random() * 2; i++) { const a = t + i * (.09 + Math.random() * .1), f = 900 + Math.random() * 700; this.burst(a, .06, f, 6, .10 * near, 'bandpass', pan, .3); this.tone(a, .05, f * .5, f * .42, .03 * near, {type: 'triangle', pan, send: .2}) }
    else if (k < .62) for (let i = 0; i < 1 + (Math.random() * 2.4 | 0); i++) { const a = t + i * (.14 + Math.random() * .2), f = 1750 + Math.random() * 500; for (const [m, g, l] of [[1, .013, .30], [2.32, .007, .20], [4.1, .003, .10]]) this.ping(a, l, f * m, g * near, pan) } // cheers
    else if (k < .80) { const s = 1.2 + Math.random() * .7, f = 620; this.pour(t, s, f, f * 2.1, .035 * near, pan) }
    else if (k < .90) for (const [f, g, l] of [[148, .06, .22], [387, .030, .30], [655, .016, .22]]) this.ping(t, l, f, g * near, pan)
    else { this.steam.gain.setTargetAtTime(.016 * near, t, .12); this.steam.gain.setTargetAtTime(0, t + 1.4, .2) }
  }
  /** Something hard that rings and dies away. */
  ping(t, len, f, gain, pan) { const c = this.c, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.value = f; p.pan.value = pan; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .003); g.gain.exponentialRampToValueAtTime(.0002, t + len); o.connect(g).connect(p); p.connect(this.out); p.connect(this.wood); o.start(t); o.stop(t + len + .02) }
  /** A glass filling: the note climbs as the room in it runs out. */
  pour(t, len, f0, f1, gain, pan) { const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; h.type = 'bandpass'; h.Q.value = 2.2; h.frequency.setValueAtTime(f0, t); h.frequency.exponentialRampToValueAtTime(f1, t + len); p.pan.value = pan; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .12); g.gain.setValueAtTime(gain, t + len - .1); g.gain.linearRampToValueAtTime(0, t + len); s.connect(h).connect(g).connect(p).connect(this.out); s.start(t, Math.random() * .1, len + .05) }
  /** Bare hands. */
  clap(near, pan) { if (!this.c || !this.on) return; const t = this.c.currentTime + .01, f = 1050 + Math.random() * 500; this.burst(t, .035, f, 1.3, .16 * near, 'bandpass', pan, .25); this.burst(t, .02, f * 2.3, 1, .05 * near, 'bandpass', pan) }
  /** Two people in wet running shirts, slapping each other on the back. */
  hug() { if (!this.c || !this.on) return; const t = this.c.currentTime + 2.6; this.burst(t - .5, .5, 700, .5, .06, 'lowpass'); for (const d of [0, .24, .48]) { this.burst(t + d, .09, 380, .8, .34, 'lowpass'); this.burst(t + d, .05, 1500, .8, .07) } }
  frog(near) { const t = this.c.currentTime + .05, pan = Math.random() * .8 - .4; for (let i = 0; i < 9; i++) { const f = 96 + i * 7; this.tone(t + i * .085, .06, f, f * 1.1, .05 * near, {type: 'sawtooth', pan, send: .5, dry: .5}) } } // motorbike frog, changing up a gear
  update(dt, {water, frogs, wind, road = 1, end = 0, cars = null, me, wet, seen}) {
    if (!this.c) return; const t = this.c.currentTime, {here, next} = this
    // Air is only heard when a gust goes through. A steady hiss sounds like a radio between stations, not like a morning.
    const gust = Math.max(0, wind * 1.6 - .75) ** 2; this.wind.gain.setTargetAtTime(.004 + gust * .018, t, 1.4); this.leaves.gain.setTargetAtTime(.0004 + gust * .0045, t, 1.1); this.lap.gain.setTargetAtTime(water * (.05 + .03 * Math.sin(t * 1.7)), t, .4)
    this.road.gain.setTargetAtTime(here.road * road * .05, t, 1.2); this.tyres.gain.setTargetAtTime(here.road * road * .0025, t, 1.2)
    if (cars) this.traffic(cars); else this.lanes?.forEach(l => l.g.gain.setTargetAtTime(0, t, .2))
    if (!this.on) return
    if (me && (next.bird -= dt) < 0) {
      next.bird = here.pause * (.6 + Math.random() * 1.6) * (end ? 1.6 : 1); const alive = Object.entries(here.birds).filter(([k]) => !this.singers.some(b => b.kind === k) && !(BIRDS[k].once && this.heard.has(k))); let k = Math.random() * alive.reduce((n, [, v]) => n + v, 0)
      if (this.singers.length < 4 && alive.length) { const kind = alive.find(([, v]) => (k -= v) < 0)?.[0] ?? alive[0][0]; if (this.perch(kind, {me, wet, seen})) this.heard.add(kind) }
    }
    if (me) for (const b of [...this.singers]) {
      if ((b.next -= dt) > 0) continue; const B = BIRDS[b.kind], long = this.sing(b, me); b.next = (long ?? 1) + B.rest[0] + Math.random() * (B.rest[1] - B.rest[0])
      if (--b.left <= 0 || Math.hypot(b.x - me.x, b.z - me.z) > 85) this.singers.splice(this.singers.indexOf(b), 1)
      if (b.kind === 'magpie' && !b.second && Math.random() < .4 && this.singers.length < 5 && this.perch('magpie', {me, wet, seen})) { const other = this.singers.at(-1); other.second = true; other.next = (long ?? 1) * .7; other.left = 1 } // another one answers from its own tree
    }
    if ((next.frog -= dt) < 0) { next.frog = 3 + Math.random() * 6; if (frogs * here.frogs > .05) this.frog(frogs * here.frogs) }
    if ((next.car -= dt) < 0) { next.car = here.cars * (.5 + Math.random()); this.car(Math.min(1, here.road + .2) * road) }
    if (end && (next.cup -= dt) < 0) { next.cup = 1.5 + Math.random() * 3; this.cup(end) }
  }
}
