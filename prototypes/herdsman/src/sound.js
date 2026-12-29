// Every sound is made here as it plays: feet on sand, road and timber, wind, water, traffic, frogs, coffee and the radio. Only the birds are recordings of real ones: see birds.js.
// What you hear follows from where you are: how far the real roads are, and how much reed, open water, lawn and trees there is around you.
import {BIRDS, songs} from './birds.js'
import {COLS as WIDTH, ROWS as DEPTH, T, X0, Z0, canopy, clamp, lawn, lerp, reeds, smooth, wet} from './world.js'
import map from '../data/map.json'
import {about} from './creatures.js'
import {company} from './runners.js'
import {Under} from './undersound.js'

// How often each one sings, by what is around: reeds, open water, trees, lawn, houses and roads, and anywhere at all.
const LIVES = {
  warbler: [6, 0, 0, 0, 0, .15], grassbird: [3.4, 0, 0, 0, 0, 0], swamphen: [2.6, .3, 0, .3, 0, 0], coot: [.6, 3, 0, 0, 0, 0], swan: [0, 1.8, 0, 0, 0, 0], duck: [.5, 1.6, 0, 0, 0, 0],
  wattlebird: [0, 0, 3, .3, .7, .3], ringneck: [0, 0, 2.2, .2, 0, .4], lorikeet: [0, 0, 2.4, 0, .5, .15], magpie: [0, 0, 1.7, 3.2, 1, .9], wagtail: [.4, .6, .8, 1.6, .2, .7], raven: [0, 0, .5, .8, .8, .3], dove: [0, 0, 0, .5, 2.4, 0], kookaburra: [0, 0, .6, .1, 0, .08], corella: [0, 0, .2, .8, 0, 0], peewee: [0, .5, .2, 1.2, .2, .2]
}, KINDS = Object.keys(LIVES), WANT = new Float32Array(KINDS.length)
/** Twenty-four places round you, near and far, looked at one a picture. */
const LOOK = Array.from({length: 24}, (_, i) => { const r = [11, 27, 52][i % 3], a = (i / 24 + (i % 3) * .11) * 6.283; return [Math.cos(a) * r, Math.sin(a) * r] })
const CELL = 32, NW = WIDTH * T / CELL, NH = DEPTH * T / CELL
/** How loud the roads are, from 0 to 1, for every square of 32 metres: worked out once from the real ones, by how busy each is. */
function roadNoise() {
  const far = [null, new Float32Array(NW * NH).fill(1e6), new Float32Array(NW * NH).fill(1e6)], R = 10
  for (const b of JSON.parse(map).roads) {
    const a = new Int16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), d = far[a[0]]; if (!d) continue
    for (let i = 3; i + 1 < a.length; i += 2) { const l = Math.hypot(a[i] - a[i - 2], a[i + 1] - a[i - 1]), n = Math.ceil(l / 12) || 1; for (let k = 0; k < n; k++) { const x = (lerp(a[i - 2], a[i], k / n) - X0) / CELL - .5, z = (lerp(a[i - 1], a[i + 1], k / n) - Z0) / CELL - .5; for (let q = Math.max(0, Math.ceil(z - R)); q <= Math.min(NH - 1, z + R); q++) for (let p = Math.max(0, Math.ceil(x - R)); p <= Math.min(NW - 1, x + R); p++) { const e = (p - x) ** 2 + (q - z) ** 2, o = q * NW + p; if (e < d[o]) d[o] = e } } }
  }
  const at = (e, near) => 1 / (1 + (Math.sqrt(e) * CELL / near) ** 1.5); return Float32Array.from(far[2], (e, i) => { const x = X0 + (i % NW + .5) * CELL, z = Z0 + ((i / NW | 0) + .5) * CELL; return clamp(Math.max(at(e, 58), .55 * at(far[1][i], 36), .06) + .42 * Math.exp(-(((x + 953) ** 2 + (z + 760) ** 2) ** .5) / 150)) }) // the corner by the warehouse wakes up first
}
const BIRDSONG = .17 // how loud a magpie is right beside you
const PAUSE = [3.5, 7] // seconds without a bird after one has finished: where there is much for birds, and where there is little
const LEVEL = 2.5 // loud enough for a phone held in one hand, with room left before anything clips
// Feet come by three times a second for a quarter of an hour, so you should only notice them when you listen for them. `tools/loud.mjs` weighs every sound against the others.
const FEET = .11, BREATH = .24, AIR = .7 // how much is left of every step, and of your breath, which goes with them; and of what never stops: wind, leaves, roads
export class Sound {
  constructor() {
    this.on = true; this.next = {bird: 1, frog: 5, car: 6, cup: 3, set: 0}; this.singers = []; this.songs = {}; this.heard = new Set(); this.me = {x: 0, z: 0, yaw: 0}; this.more = {yaw: 0, inside: 0, cars: []}; this.v = 0; this.t = 0; this.heardAt = 0; this.good = 0; this.talk = false // how well the running goes: the birds come closer and there are more of them. While somebody talks they step back
    this.around = {seen: LOOK.map(() => new Float32Array(4)), now: new Float32Array(4), hum: .2, wet: 9, i: 0, fresh: true}
  }
  /** What is round a place: how much of what you could see is reeds, open water, trees and lawn. */
  look(x, z, all) {
    const A = this.around, {seen} = A, one = i => { const [a, b] = LOOK[i], X = x + a, Z = z + b, s = seen[i], w = wet(X, Z), r = reeds(X, Z); s[0] = smooth(-1, 1, r); s[1] = r < 0 ? smooth(0, -2, w) : 0; s[2] = smooth(1.5, 5, canopy(X, Z)); s[3] = lawn(X, Z) }
    if (all) for (let i = 0; i < 24; i++) one(i); else one(A.i = (A.i + 1) % 24)
  }
  hum(x, z) { const g = this.noisy; if (!g) return .2; const u = clamp((x - X0) / CELL - .5, 0, NW - 1.001), v = clamp((z - Z0) / CELL - .5, 0, NH - 1.001), i = u | 0, j = v | 0, k = j * NW + i; return lerp(lerp(g[k], g[k + 1], u - i), lerp(g[k + NW], g[k + NW + 1], u - i), v - j) }
  want(i) { const n = this.around.now, L = LIVES[KINDS[i]]; return L[0] * n[0] + L[1] * n[1] + L[2] * n[2] + L[3] * n[3] + L[4] * this.around.hum + L[5] }
  /** Fetches the songs of one kind after another, first of all of those that live here. Without a signal it tries again in a while. */
  async learn() {
    if (!this.c || this.learning) return; let best = null, most = -1; KINDS.forEach((k, i) => { const v = this.want(i); if (!this.songs[k] && v > most) { most = v; best = k } }); if (!best) return
    this.learning = true; let wait = 0; try { this.songs[best] = await songs(best, this.c) } catch { wait = 20000 } setTimeout(() => { this.learning = false; this.learn() }, wait)
  }
  start() {
    if (this.c) { this.c.resume?.(); return }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return
    const c = this.c = new A(), n = c.sampleRate * 7, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    this.out = c.createGain(); this.out.gain.value = this.on ? LEVEL : 0; const k = c.createDynamicsCompressor(); k.connect(c.destination)
    // With your head under water all of that comes from far away, and what is down there with you goes round it.
    this.water = c.createBiquadFilter(); this.water.type = 'lowpass'; this.water.frequency.value = 20000; this.water.Q.value = .2; this.out.connect(this.water).connect(k); this.below = c.createGain(); this.below.gain.value = this.out.gain.value; this.below.connect(k); this.noisy = roadNoise(); this.tread = c.createGain(); this.tread.gain.value = FEET; this.tread.connect(this.out)
    // Everything outdoors goes through here, so that walls can take the edge off it.
    this.open = c.createGain(); this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 20000; this.wall.Q.value = .3; this.open.connect(this.wall).connect(this.out)
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let q = 0; q < 2; q++) { const a = ir.getChannelData(q); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2) * (i < 900 ? i / 900 : 1) }
    this.wood = c.createConvolver(); this.wood.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; this.wood.connect(wet).connect(this.out); this.echo = c.createGain(); this.echo.gain.value = FEET; this.echo.connect(this.wood)
    this.wind = this.bed(420, .5, 'lowpass'); this.leaves = this.bed(3600, .4, 'bandpass'); this.lap = this.bed(260, 1.2, 'bandpass'); this.road = this.bed(130, .4, 'lowpass'); this.tyres = this.bed(760, .5, 'bandpass'); this.steam = this.bed(5200, .7, 'highpass'); this.wind.gain.value = .002 * AIR; this.leaves.gain.value = .0002 * AIR; this.learn()
  }
  /** The cars you can see: each has its own tyres, louder and higher as it comes at you. `cars` are {near, pan, closing}. */
  traffic(cars) {
    const t = this.c.currentTime; this.lanes ??= []
    cars.forEach((q, i) => {
      const lane = this.lanes[i] ??= (() => { const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; s.loop = true; h.type = 'bandpass'; h.Q.value = .55; g.gain.value = 0; s.connect(h).connect(g).connect(p).connect(this.open); s.start(0, i * .7); return {h, g, p} })()
      lane.g.gain.setTargetAtTime(q.near, t, .07); lane.p.pan.setTargetAtTime(q.pan * .85, t, .07); lane.h.frequency.setTargetAtTime(700 + q.closing * 22, t, .08)
    })
  }
  /** A steady hiss or rumble. Two copies at different speeds, so it never comes round to the same place. */
  bed(f, q, type) { const c = this.c, h = c.createBiquadFilter(), g = c.createGain(); h.type = type; h.frequency.value = f; h.Q.value = q; g.gain.value = 0; for (const rate of [1, .83]) { const s = c.createBufferSource(), half = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; half.gain.value = .71; s.connect(half).connect(h); s.start(0, Math.random() * 6) } h.connect(g).connect(type === 'highpass' ? this.out : this.open); return g }
  mute(m) { this.on = !m; if (this.c) for (const g of [this.out, this.below]) g.gain.setTargetAtTime(m ? 0 : LEVEL, this.c.currentTime, .05) }
  burst(t, len, f, q, gain, type = 'bandpass', pan = 0, send = 0) {
    const c = this.c, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; h.type = type; h.frequency.value = f; h.Q.value = q; p.pan.value = pan
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(h).connect(g).connect(p).connect(this.out); if (send) p.connect(this.wood); s.start(t, Math.random() * 1.7, len + .05)
  }
  tone(t, len, f0, f1, gain, {type = 'sine', pan = 0, send = .5, dry = 1} = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); p.pan.value = pan
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(.02, len * .25)); g.gain.setValueAtTime(gain, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); w.gain.value = dry; o.connect(g).connect(p); p.connect(w).connect(this.out); if (send) p.connect(this.wood); o.start(t); o.stop(t + len + .02)
  }
  /** What feet do is heard through a gain of its own, and so is its echo in the woods. */
  tiptoe(f) { const {out, wood} = this; this.out = this.tread; this.wood = this.echo; try { f() } finally { this.out = out; this.wood = wood } }
  step(kind, foot, speed) { this.ground = kind; if (this.c && this.on) this.tiptoe(() => this.fall(kind, foot, speed)) }
  fall(kind, foot, speed) {
    const t = this.c.currentTime + .005, v = (.5 + Math.min(1, Math.min(speed, 3.6) / 5) * .5) * (this.boots ? .8 : 1), pan = foot ? .16 : -.16, r = () => .88 + Math.random() * .24
    if (this.boots) this.clomp(kind, t, v, pan, r) // on top of what the ground says to any shoe
    if (kind === 'road') { this.burst(t, .055, 900 * r(), .7, .22 * v, 'lowpass', pan); this.tone(t, .05, 150 * r(), 90, .10 * v, {pan, send: .1}); this.burst(t + .03, .04, 3200 * r(), .9, .035 * v, 'bandpass', pan) }
    else if (kind === 'concrete') { this.burst(t, .035, 1700 * r(), .8, .15 * v, 'bandpass', pan, .12); this.burst(t, .05, 620 * r(), .7, .20 * v, 'lowpass', pan); this.tone(t, .04, 175 * r(), 110, .08 * v, {pan, send: .25}) }
    else if (kind === 'grass') { this.burst(t, .12, 380 * r(), .6, .24 * v, 'lowpass', pan); this.burst(t + .02, .13, 3300 * r(), .7, .045 * v, 'bandpass', pan) }
    else if (kind === 'puddle') { this.burst(t, .09, 480 * r(), .7, .22 * v, 'lowpass', pan); this.burst(t + .015, .19, 1250 * r(), .9, .16 * v, 'bandpass', pan, .15); for (let i = 0; i < 3; i++) { const f = 900 + Math.random() * 1500; this.ping(t + .05 + Math.random() * .16, .05, f, .012 * v, pan * (1 + i * 2)) } }
    else if (kind === 'deck') { this.tone(t, .13, 118 * r(), 62, .19 * v, {pan, send: .35}); this.tone(t, .05, 290 * r(), 190, .10 * v, {type: 'triangle', pan, send: .3}); this.burst(t, .05, 1500 * r(), .7, .10 * v, 'bandpass', pan, .2) }
    else { this.burst(t, .10, 520 * r(), .6, .30 * v, 'lowpass', pan); this.burst(t + .012, .085, 2500 * r(), .8, .085 * v, 'bandpass', pan); this.burst(t + .05, .07, 4200 * r(), 1, .028 * v, 'bandpass', pan) }
  }
  /** Leather boots with a hard heel: the heel knocks, and the sole comes down after it as one stiff piece. On the soft it is more of a thud. */
  clomp(kind, t, v, pan, r) {
    const hard = kind === 'road' || kind === 'concrete' ? 1 : kind === 'deck' ? .8 : .35
    this.tone(t, .075, 122 * r(), 58, (.15 + .07 * hard) * v, {pan, send: .12}); this.burst(t, .022, 2300 * r(), 1.6, .15 * hard * v, 'bandpass', pan, .06); this.tone(t, .03, 410 * r(), 250, .07 * hard * v, {type: 'triangle', pan, send: .1})
    this.burst(t + .075, .055, 760 * r(), .7, .17 * v, 'lowpass', pan); this.burst(t + .078, .03, 1700 * r(), 1.1, .06 * hard * v, 'bandpass', pan)
  }
  /** Your own breath, close and soft: in through the nose, out through the mouth. */
  air(out, much, speed) {
    if (!this.c || !this.on) return; const c = this.c, t = c.currentTime + .01, len = (out ? .46 : .36) / speed, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; h.type = 'bandpass'; h.Q.value = out ? .7 : 1.1
    h.frequency.setValueAtTime(out ? 1050 : 1500, t); h.frequency.linearRampToValueAtTime(out ? 560 : 2300, t + len); g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((out ? .030 : .017) * BREATH * much, t + len * .35); g.gain.linearRampToValueAtTime(0, t + len); s.connect(h).connect(g).connect(this.out); s.start(t, Math.random() * 6, len + .05)
  }
  /** Something goes by close to your ear: a trunk or a post when the ground goes by fast, or reeds and leaves at the edge of the way. */
  past(side, near, speed, soft = false) { if (this.c && this.on) { const t = this.c.currentTime + .005, len = soft ? .16 : clamp(2.4 / speed, .10, .3); this.burst(t, len, soft ? 3900 : 520 + speed * 16, soft ? .6 : .9, (soft ? .012 : .10) * near, 'bandpass', side * .85) } }
  radio(open) {
    if (!this.c || !this.on) return; const t = this.c.currentTime + .01
    if (open) { this.burst(t, .16, 1900, 1.2, .11); this.burst(t + .10, .06, 2600, 2, .08); this.tone(t + .17, .045, 980, 960, .03, {type: 'square', send: 0}) } else { this.burst(t, .10, 2100, 1.4, .07); this.burst(t + .08, .16, 1300, 1, .045) }
  }
  click() { if (this.c && this.on) { const t = this.c.currentTime; this.burst(t, .02, 3200, 2, .16); this.burst(t + .06, .03, 2100, 2, .13) } }
  /** The watch: `n` short beeps, small and thin, as from a wrist. */
  beep(n) { if (this.c && this.on) for (let i = 0; i < n; i++) this.tone(this.c.currentTime + .01 + i * .17, .085, 2730, 2725, .035, {type: 'square', pan: -.15, send: .12}) }
  /** An alarm clock on a phone: four and four. */
  alarm() { if (this.c && this.on) for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) this.tone(this.c.currentTime + .02 + k * .8 + i * .13, .07, 2060, 2055, .030, {type: 'square', send: .1}) }
  /** A knock on wood for a week that sets off, higher the more came. */
  tock(n) { if (this.c && this.on) { const t = this.c.currentTime + .005, f = 300 + n * 26; this.tone(t, .06, f, f * .93, .055, {send: .2}); this.burst(t, .018, f * 3, 2, .05) } }
  /** An egg taken: foil under your thumb, and a small bell that climbs with every one. */
  foil(n) { if (!this.c || !this.on) return; const t = this.c.currentTime + .01; for (let i = 0; i < 7; i++) this.burst(t + i * .045 + Math.random() * .025, .03 + Math.random() * .03, 4200 + Math.random() * 4200, 1.2, .05 * (1 - i * .09)); const f = 523.25 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][Math.min(n, 12) - 1] / 12); for (const [d, k] of n >= 12 ? [[.12, 1], [.26, 1.26], [.40, 1.5], [.56, 2]] : [[.12, 1], [.24, 1.5]]) this.tone(t + d, .55, f * k, f * k, .05, {send: .4}) }
  glint() { if (this.c && this.on) { const t = this.c.currentTime + .01; this.tone(t, .30, 2349, 2349, .012, {send: .5}); this.tone(t + .09, .42, 3136, 3136, .010, {send: .5}) } }
  page() { if (this.c && this.on) { const t = this.c.currentTime; this.burst(t, .22, 3400, .6, .05); this.burst(t + .09, .16, 5200, .7, .04) } }
  /** A bird takes up a perch somewhere ahead: in the trees, or where the reeds and the water are. It sings from there while you go past. */
  perch(kind, seen, at = seen?.(BIRDS[kind].seen ?? kind)) {
    const B = BIRDS[kind], {me} = this; if (at && Math.hypot(at.x - me.x, at.z - me.z) > 75) at = null
    for (let i = 0; i < 14 && !at; i++) { const on = 4 + Math.random() * 40 + this.v * 2.5, off = (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 34), x = me.x + Math.sin(me.yaw) * on + Math.cos(me.yaw) * off, z = me.z - Math.cos(me.yaw) * on + Math.sin(me.yaw) * off, w = wet(x, z); if (B.wet ? w < 3 : w > .5 && (i > 7 || kind === 'magpie' || canopy(x, z) > 1.5 || lawn(x, z) > .5)) at = {x, z} }
    if (at) this.singers.push({kind, x: at.x, z: at.z, left: B.songs[0] + Math.floor(Math.random() * (B.songs[1] - B.songs[0] + 1)), next: Math.random() * .6, own: .98 + Math.random() * .04}); return at
  }
  /** How much thick wood stands between you and a singer, from 0 to 1. */
  between(b, me, d) { let n = 0; if (d > 6) for (let i = 1; i < 6; i++) n += smooth(2.5, 6, canopy(lerp(me.x, b.x, i / 6), lerp(me.z, b.z, i / 6))) / 5; return n }
  sing(b, me) {
    const list = this.songs[b.kind]; if (!list) return; const n = list.cuts.length, i = (list.last + 1 + Math.floor(Math.random() * Math.max(1, n - 1))) % n, [from, long] = list.cuts[list.last = i], B = BIRDS[b.kind], c = this.c, t = c.currentTime + .03, dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz), pan = Math.sin(Math.atan2(dx, -dz) - me.yaw) * Math.min(.88, d / 7), wood = this.between(b, me, d), near = (b.close ? 1.5 / (1 + (d / 13) ** 1.35) : Math.min(.4, 1 / (1 + (d / 13) ** 1.35))) * (1 - .4 * wood) // none of them shouts in your ear, unless you asked it
    const s = c.createBufferSource(), h = c.createBiquadFilter(), p = c.createStereoPanner(), g = c.createGain(), dry = c.createGain(), far = c.createGain(); s.buffer = list.all; s.playbackRate.value = b.own
    // Air and leaves take the top off a song, and the woods answer it, more so from further off.
    h.type = 'lowpass'; h.frequency.value = Math.max(2600, 15000 * Math.exp(-d / 62)) * (1 - .72 * wood); h.Q.value = .4; g.gain.value = B.loud * BIRDSONG * near; dry.gain.value = 1 - Math.min(.65, d / 85); far.gain.value = (.22 + Math.min(1.1, d / 45)) * (1 - .9 * (this.inside ?? 0)); p.pan.value = pan
    if (B.up) { const len = long, side = Math.random() < .5 ? -1 : 1; g.gain.value = 0; g.gain.setValueAtTime(.004, t); g.gain.exponentialRampToValueAtTime(B.loud * BIRDSONG * .5, t + len * .5); g.gain.exponentialRampToValueAtTime(.002, t + len); p.pan.setValueAtTime(-side * .9, t); p.pan.linearRampToValueAtTime(side * .9, t + len); s.playbackRate.setValueAtTime(1.05, t); s.playbackRate.linearRampToValueAtTime(.95, t + len) }
    if (b.alone) this.alone = s; else if (d < 42) this.told?.(b.kind); s.connect(h).connect(g).connect(p); p.connect(dry).connect(this.open); p.connect(far).connect(this.wood); s.start(t, from, long); return long
  }
  /** One bird, close by, for somebody who asks for it. Gives how many seconds it sings. */
  async solo(kind) {
    this.start(); if (!this.c || !this.on) return 0; const n = this.asked = (this.asked ?? 0) + 1; try { this.songs[kind] ??= await songs(kind, this.c) } catch { return 0 } if (n !== this.asked) return 0
    const {me} = this; try { this.alone?.stop() } catch { /* it had sung to the end */ } return this.sing({kind, x: me.x + Math.sin(me.yaw) * 3, z: me.z - Math.cos(me.yaw) * 3, own: 1, close: true, alone: true}, me)
  }
  /** The one you have just spotted says something. */
  answer(id, at, me) { if (!this.c || !this.on) return; const kind = id.split('-')[0], k = Object.keys(BIRDS).find(b => (BIRDS[b].seen ?? b) === kind); if (!k) return; this.sing({kind: k, x: at.x, z: at.z, own: 1, close: true}, me) }
  /** Somebody else on their way to work. */
  car(loud) {
    const c = this.c, t = c.currentTime + .05, len = 5 + Math.random() * 2, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), way = Math.random() < .5 ? 1 : -1; s.buffer = this.noise; s.loop = true; h.type = 'bandpass'; h.Q.value = .6
    h.frequency.setValueAtTime(640, t); h.frequency.linearRampToValueAtTime(980, t + len * .48); h.frequency.linearRampToValueAtTime(520, t + len * .62); h.frequency.linearRampToValueAtTime(400, t + len); p.pan.setValueAtTime(-way * .8, t); p.pan.linearRampToValueAtTime(way * .8, t + len)
    g.gain.value = 0; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 * loud, t + len * .5); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(h).connect(g).connect(p).connect(this.open); s.start(t, Math.random()); s.stop(t + len + .1)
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
  /** Your head goes under, or comes out. What is down there is in undersound.js. */
  under(on) {
    if (!this.c) return; const t = this.c.currentTime; this.water.frequency.setTargetAtTime(on ? 330 : 20000, t, on ? .03 : .09); this.out.gain.setTargetAtTime(this.on ? on ? LEVEL * .55 : LEVEL : 0, t, .08); if (on) this.sea ??= new Under(this); this.sea?.go(on)
    if (!on && this.on) { this.burst(t + .01, .8, 2600, .5, .10, 'highpass'); for (let i = 0; i < 9; i++) this.ping(t + .12 + Math.random() ** 2 * 1.8, .05, 1100 + Math.random() * 2100, .010 * (1 - i * .07), Math.random() - .5); this.air(false, 3.2, .7) } // water runs off you, and the first thing you do is breathe in
  }
  /** Breaking through the surface from above in `wait` seconds, or a softer splash (`soft`) from below or at the edge. */
  plunge(wait, soft = 0) { if (!this.c || !this.on) return; const t = this.c.currentTime + .01 + wait, k = soft || 1; this.burst(t, .32, 620, .5, .40 * k, 'lowpass'); this.burst(t + .02, .55, 1500, .6, .22 * k); this.burst(t + .10, .8, 3400, .7, .07 * k); if (soft) for (let i = 0; i < 7; i++) this.ping(t + .15 + Math.random() * .8, .05, 1100 + Math.random() * 1900, .010, Math.random() - .5) }
  /** Bare hands. */
  clap(near, pan) { if (!this.c || !this.on) return; const t = this.c.currentTime + .01, f = 1050 + Math.random() * 500; this.burst(t, .035, f, 1.3, .24 * near, 'bandpass', pan, .25); this.burst(t, .02, f * 2.3, 1, .075 * near, 'bandpass', pan) }
  /** Two people in wet running shirts, slapping each other on the back. */
  hug() { if (!this.c || !this.on) return; const t = this.c.currentTime + 2.6; this.burst(t - .5, .5, 700, .5, .06, 'lowpass'); for (const d of [0, .24, .48]) { this.burst(t + d, .09, 380, .8, .34, 'lowpass'); this.burst(t + d, .05, 1500, .8, .07) } }
  frog(near) { const t = this.c.currentTime + .05, pan = Math.random() * .8 - .4; for (let i = 0; i < 9; i++) { const f = 96 + i * 7; this.tone(t + i * .085, .06, f, f * 1.1, .05 * near, {type: 'sawtooth', pan, send: .5, dry: .5}) } } // motorbike frog, changing up a gear
  /** The banjo frog: one plucked string, and from the other side of the reeds another answers a little lower. */
  bonk(near) { const t = this.c.currentTime + .05, pan = Math.random() * 1.2 - .6; for (let i = 0; i < 1 + (Math.random() < .6); i++) { const f = 262 - i * 34 + Math.random() * 14; this.tone(t + i * .62, .15, f * 1.06, f * .84, .055 * near, {type: 'triangle', pan: i ? -pan : pan, send: .6, dry: .6}) } }
  /** The feet of the others, when they are close by. */
  feet() {
    if (!this.c || !this.on) return; const {me, ground: kind} = this; for (const r of company.list) { const beat = Math.floor(r.phase * 2 + .1); if (beat === r.fell) continue; r.fell = beat; if (!r.mesh.visible || r.legs < 1 || r.x === undefined) continue; const dx = r.x - me.x, dz = r.z - me.z, d = Math.hypot(dx, dz); if (d > 7.5) continue
      const g = .30 / (1 + d * d / 9), pan = Math.sin(Math.atan2(dx, -dz) - me.yaw) * .8, f = kind === 'deck' ? 210 : kind === 'road' || kind === 'concrete' ? 900 : 560; this.tiptoe(() => this.burst(this.c.currentTime + .005, .09, f * (.88 + Math.random() * .24), .7, g, 'lowpass', pan, kind === 'deck' ? .3 : 0)) }
  }
  /**
   * Call it for every picture with where you are: metres in the world, metres round the lap and seconds gone by. The rest comes by `update`:
   * `yaw` is where you look, `inside` how far you are inside the warehouse (0 to 1), and `cars` the ones in sight.
   */
  at(x, z, s, dt) {
    const {yaw, inside, cars} = this.more, {seen} = about, {me, around: A, next} = this, step = Math.hypot(x - me.x, z - me.z), jump = A.fresh || step > 45; me.x = x; me.z = z; me.yaw = yaw; if (!jump && dt > 0) this.v = lerp(this.v, Math.min(25, step / dt), 1 - Math.exp(-dt * 2)); this.look(x, z, jump); this.t += dt
    if (!this.c) { A.fresh = true; return } const slow = jump ? 1 : 1 - Math.exp(-dt / 2.5); A.fresh = false
    for (let k = 0; k < 4; k++) { let n = 0; for (let i = 0; i < 24; i++) n += A.seen[i][k]; A.now[k] = lerp(A.now[k], Math.min(1, n / 24 * 1.8), slow) } A.hum = lerp(A.hum, this.hum(x, z), slow)
    if ((next.set -= dt) < 0) { // nothing here needs setting more than ten times a second, and all of it glides
      next.set = .1; const t = this.c.currentTime, {now, hum} = A, w = Math.min(wet(x, z), wet(x + Math.sin(yaw) * 9, z - Math.cos(yaw) * 9)); this.inside = inside
      // Air is only heard when a gust goes through the leaves. A steady hiss sounds like a radio between stations, not like a morning.
      const gust = Math.max(0, .8 * (1 + Math.sin(this.t * .23)) - .75) ** 2; this.wind.gain.setTargetAtTime((.002 + gust * .007) * AIR, t, 1.6); this.leaves.gain.setTargetAtTime((.0002 + gust * .0032 * now[2]) * AIR, t, 1.4); this.lap.gain.setTargetAtTime(smooth(8, 0, w) * (.05 + .03 * Math.sin(t * 1.7)), t, .6)
      this.road.gain.setTargetAtTime(hum * .045 * AIR, t, 1.2); this.tyres.gain.setTargetAtTime(hum * hum * .0028 * AIR, t, 1.2); this.wall.frequency.setTargetAtTime(inside > .02 ? 900 + 7000 * (1 - inside) ** 2 : 20000, t, .5); this.open.gain.setTargetAtTime((1 - .72 * inside) * (.88 + .34 * this.good) * (this.talk ? .72 : 1), t, .6)
      this.traffic(cars)
    }
    if (!this.on) return
    if (Math.abs(s - this.heardAt) > 1800) { this.heardAt = s; this.heard.clear() } // what sings only once does so again a good way on
    // One bird at a time, here and there, and then nothing for a while: with more of them it never stops, and you no longer hear any. `tools/chorus.mjs` counts.
    if (!this.singers.length && (next.bird -= dt) < 0) {
      const rich = Math.min(1, A.now[0] + A.now[2] + A.now[1] * .5); next.bird = lerp(PAUSE[1], PAUSE[0], rich) * (.5 + Math.random()) * (1 + inside) * (1.1 - .2 * this.good); let sum = 0
      for (let i = 0; i < KINDS.length; i++) { const k = KINDS[i], busy = !this.songs[k] || BIRDS[k].once && this.heard.has(k); sum += WANT[i] = busy ? 0 : this.want(i) }
      if (sum) { let k = Math.random() * sum, i = 0; while (i < KINDS.length - 1 && (k -= WANT[i]) > 0) i++; if (WANT[i] && this.perch(KINDS[i], seen)) this.heard.add(KINDS[i]) }
    }
    for (let i = this.singers.length - 1; i >= 0; i--) {
      const b = this.singers[i]; if ((b.next -= dt) > 0) continue; if (b.sang && Math.hypot(b.x - me.x, b.z - me.z) > 60) { this.singers.splice(i, 1); continue } b.sang = true; const B = BIRDS[b.kind], long = this.sing(b, me); b.next = (long ?? 1) + B.rest[0] + Math.random() * (B.rest[1] - B.rest[0])
      if (--b.left <= 0) this.singers.splice(i, 1)
      if (b.kind === 'magpie' && !b.second && Math.random() < .3 && this.perch('magpie', seen)) { const other = this.singers.at(-1); other.second = true; other.next = (long ?? 1) * .7; other.left = 1 } // another one answers from its own tree
    }
    if ((next.frog -= dt) < 0) { next.frog = 2.5 + Math.random() * 5; const loud = Math.min(1, A.now[0] * 1.7 + A.now[1] * .25) * (1 - inside); if (loud > .08) Math.random() < .62 ? this.frog(loud) : this.bonk(loud) }
    if ((next.car -= dt) < 0) { next.car = lerp(60, 7, Math.min(1, A.hum * 1.25)) * (.5 + Math.random()); this.car(Math.min(1, A.hum + .12)) }
    this.feet(); if (inside > .3 && (next.cup -= dt) < 0) { next.cup = 1.5 + Math.random() * 3; this.cup(inside) }
  }
  /** What changes less often, or is known elsewhere. It makes no sound by itself. */
  update(dt, more) { this.more = more }
}
