// The birds you hear round Herdsman, sung from scratch: no recordings. Every call is written out the way it shows on a sonogram, as notes
// that glide from pitch to pitch, with the overtones, the rasp and the beat of that kind of throat. `sing` works one out as samples.
export const HERTZ = 32000
const between = (R, a, b) => a + (b - a) * R(), pick = (R, list) => list[Math.floor(R() * list.length)]

/** A value that glides through [[when, value], ...], with `when` from 0 to 1. */
function glide(points) {
  if (typeof points === 'number') return () => points
  const q = points.map(p => Array.isArray(p) ? p : [0, p]); if (!Array.isArray(points[0])) q.forEach((p, i) => { p[0] = i / (q.length - 1) }); let i = 0
  return t => { while (i < q.length - 2 && t > q[i + 1][0]) i++; while (i > 0 && t < q[i][0]) i--; const [a, x] = q[i], [b, y] = q[i + 1], k = Math.max(0, Math.min(1, (t - a) / (b - a || 1))); return x + (y - x) * k * k * (3 - 2 * k) }
}
/**
 * One note, laid over what is there already.
 * f: pitch in Hz, one number or a glide. loud: the glide of its loudness. over: how strong each overtone is, starting with the note itself.
 * beat: [times a second, how deep] makes it throb; swing: [times a second, how many Hz] makes it buzz; rasp: 0 to 1, how torn the sound is;
 * air: breath mixed in; throat: [[Hz, width in Hz, strength], ...] shapes it the way a beak and throat do.
 */
function note(out, R, at, long, f, {gain = 1, loud = [[0, 0], [.08, 1], [.72, .85], [1, 0]], over = [1], beat, swing, rasp = 0, air = 0, throat} = {}) {
  const from = Math.round(at * HERTZ), n = Math.min(Math.round(long * HERTZ), out.length - from); if (n <= 0) return
  const pitch = glide(f), level = glide(loud), raw = throat ? new Float32Array(n) : null, turn = 6.28318530718 / HERTZ; let ph = R(), drift = 0, tear = 0, hold = 0, torn = 1, breath = 0, by = R() * 6.28
  for (let i = 0; i < n; i++) {
    const t = i / n, s = i / HERTZ; drift += (R() - .5) * .0022 - drift * .0009
    if (rasp && --hold < 0) { hold = HERTZ / between(R, 90, 210); tear = 1 - rasp * R() } torn += (tear - torn) * .06
    let hz = pitch(t) * (1 + drift * .35); if (swing) hz += Math.sin(s * swing[0] * 6.28318530718 + by) * swing[1]; if (rasp) hz *= 1 + (torn - .8) * rasp * .10
    ph += hz * turn; let v = 0; for (let k = 0; k < over.length; k++) if (hz * (k + 1) < 15000) v += over[k] * Math.sin(ph * (k + 1) + k * .7)
    if (air) { breath += (R() * 2 - 1 - breath) * .45; v = v * (1 - air) + breath * air * 1.6 }
    let a = level(t) * gain; if (beat) a *= 1 - beat[1] * (.5 + .5 * Math.sin(s * beat[0] * 6.28318530718 + by)); if (rasp) a *= torn
    if (raw) raw[i] = v * a; else out[from + i] += v * a
  }
  if (raw) for (const [hz, wide, strong] of throat) { const r = Math.exp(-3.14159 * wide / HERTZ), c = 2 * r * Math.cos(hz * turn), g = (1 - r) * 2.4 * strong; let a = 0, b = 0; for (let i = 0; i < n; i++) { const y = raw[i] * g + c * a - r * r * b; b = a; a = y; out[from + i] += y } }
}
const FLUTE = [1, .30, .16, .06], REED = [.5, .8, 1, .85, .7, .55, .42, .34, .26, .20, .15, .11, .08, .06], WHISTLE = [1, .07, .02]

// How each one sings. `long` is how many seconds to make room for, `loud` how far it carries, `songs` how many in a row, `rest` the seconds
// between them, `wet` that it sings from the reeds or the water, `up` that it flies over, `once` that one
// a stretch will do, and `seen` its name in creatures.js if that differs.
export const BIRDS = {
  // The western magpie's carol: two notes at once from the two halves of its voice, tumbling over each other.
  magpie: {long: 4.2, loud: 1, songs: [1, 3], rest: [3, 7], sing(o, R) {
    let t = .03; const steps = [620, 760, 900, 1080, 1280, 1520, 1810], count = 8 + Math.floor(R() * 6); let at = 2 + Math.floor(R() * 3)
    for (let i = 0; i < count && t < 3.5; i++) {
      const last = i === count - 1, long = last ? between(R, .42, .7) : between(R, .11, .26), hop = () => steps[at = Math.max(0, Math.min(6, at + pick(R, [-2, -1, -1, 1, 1, 2, 3])))], a = steps[at], b = hop(), c = last ? steps[Math.max(0, at - 2)] * .94 : hop(), gargle = R() < .45
      const shape = {gain: between(R, .55, .95), over: FLUTE, loud: [[0, 0], [.10, 1], [.55, .8], [1, 0]], beat: gargle ? [between(R, 42, 78), .55] : undefined, air: .02}
      note(o, R, t, long, [[0, a], [.38, b], [.7, (b + c) / 2 * 1.02], [1, c]], shape)
      if (R() < .75) { const k = pick(R, [1.26, 1.34, 1.51, .74]); note(o, R, t + long * .12, long * .85, [[0, c * k], [.5, a * k], [1, b * k * .96]], {...shape, gain: shape.gain * .5, beat: gargle ? undefined : [between(R, 28, 55), .4]}) }
      t += long * between(R, .72, .98)
    }
  }},
  // "Sweet pretty little creature", or now and then the matchbox rattle.
  wagtail: {long: 1.5, loud: .62, songs: [3, 7], rest: [1.6, 4], sing(o, R) {
    if (R() < .3) { let t = .02; const n = 7 + Math.floor(R() * 9); for (let i = 0; i < n; i++) { note(o, R, t, .022, [5200, 3300], {gain: .8, over: [1, .5, .3], air: .35, loud: [[0, 0], [.1, 1], [1, 0]]}); t += .058 + R() * .016 } return }
    const k = between(R, .96, 1.05); let t = .03; for (const [long, f, g] of [[.10, [2250, 2850, 2700], .7], [.09, [2550, 2150], .8], [.12, [2050, 3050, 2850], 1], [.08, [2500, 2350], .7], [.11, [3450, 3300, 2350], 1], [.10, [2500, 2900], .7]]) { note(o, R, t, long, f.map(v => v * k), {gain: g * .8, over: [1, .16, .05]}); t += long + between(R, .025, .06) }
  }},
  // The reed warbler: loud for its size, every scrap said two, three or four times over.
  warbler: {long: 5, loud: .85, wet: true, songs: [4, 9], rest: [.6, 2.4], sing(o, R) {
    const say = {
      chut: t => { note(o, R, t, .055, [1750, 1150], {gain: .8, over: [1, .5, .2], rasp: .3}); return .10 },
      dzee: t => { note(o, R, t, .17, [4300, 4700, 4200], {gain: .55, over: [1, .15], swing: [92, 850]}); return .22 },
      quarty: t => { note(o, R, t, .10, [1900, 3300, 2500], {gain: .9, over: [1, .2, .06]}); note(o, R, t + .11, .07, [2900, 1900], {gain: .7, over: [1, .2]}); return .23 },
      crotch: t => { note(o, R, t, .12, [1500, 1850, 1600], {gain: .8, over: [.8, 1, .7, .5, .3, .2], beat: [128, .85], rasp: .4}); return .17 },
      tseep: t => { note(o, R, t, .08, [6400, 5100], {gain: .45, over: [1]}); return .13 },
      wee: t => { note(o, R, t, .15, [2300, 2450, 4100], {gain: .7, over: [1, .12]}); return .20 }
    }; let t = .03, before = ''
    while (t < 4) { const k = pick(R, Object.keys(say).filter(w => w !== before)), n = 2 + Math.floor(R() * 3), quick = between(R, .88, 1.1); before = k; for (let i = 0; i < n && t < 4.6; i++) t += say[k](t) * quick; t += between(R, .02, .16); if (t > 2 && R() < .22) break }
  }},
  // The little grassbird, deep in the reeds: three thin, sad whistles on one note.
  grassbird: {long: 2.1, loud: .5, wet: true, songs: [3, 6], rest: [3.5, 7], sing(o, R) {
    const f = between(R, 2850, 3150), swell = [[0, 0], [.25, .8], [.7, 1], [1, 0]]; note(o, R, .02, .17, f * 1.03, {gain: .6, over: WHISTLE, loud: swell}); note(o, R, .36, .60, [f, f * .995, f * .985], {gain: .85, over: WHISTLE, loud: swell}); note(o, R, 1.12, .66, [f * .995, f * .99, f * .975], {gain: .85, over: WHISTLE, loud: swell})
  }},
  coot: {long: 2, loud: .55, wet: true, songs: [1, 3], rest: [2, 6], sing(o, R) {
    let t = .02; const n = 1 + Math.floor(R() * 4); for (let i = 0; i < n && t < 1.7; i++) { if (R() < .25) { note(o, R, t, .035, [3500, 2900], {gain: .7, over: [1, .4, .2], air: .2}); t += between(R, .2, .4); continue } const f = between(R, 780, 940); note(o, R, t, between(R, .08, .13), [f * .9, f * 1.12, f * .74], {gain: 1, over: REED, rasp: .35, loud: [[0, 0], [.06, 1], [.5, .7], [1, 0]], throat: [[1500, 420, 1], [2900, 700, .6], [900, 300, .5]]}); t += between(R, .22, .6) }
  }},
  // The swamphen's shriek, as if somebody had trodden on it.
  swamphen: {long: 2, loud: .8, wet: true, songs: [1, 2], rest: [4, 9], sing(o, R) {
    let t = .02; const n = pick(R, [1, 1, 2, 3]); for (let i = 0; i < n && t < 1.5; i++) { const f = between(R, 720, 860), long = between(R, .34, .56); note(o, R, t, long, [[0, f * .8], [.22, f * 1.4], [.55, f * 1.18], [1, f * .66]], {gain: 1, over: REED, rasp: .5, air: .06, beat: [76, .35], loud: [[0, 0], [.12, 1], [.6, .75], [1, 0]], throat: [[1900, 500, 1], [3300, 800, .7], [1000, 400, .4]]}); t += long + between(R, .10, .3) }
  }},
  // The red wattlebird: a cough, a cackle, and it wants you to know it.
  wattlebird: {long: 1.8, loud: .85, songs: [2, 5], rest: [1.6, 4.5], sing(o, R) {
    let t = .02; const n = 2 + Math.floor(R() * 4), f = between(R, 430, 560); for (let i = 0; i < n && t < 1.6; i++) { const short = i % 3 === 1, long = short ? .07 : between(R, .11, .17); note(o, R, t, long, short ? [f * 1.5, f * 1.25] : [f * 1.15, f * 1.45, f * .85], {gain: short ? .6 : 1, over: REED, rasp: .75, air: .16, loud: [[0, 0], [.07, 1], [.5, .8], [1, 0]], throat: [[1550, 380, 1], [2700, 600, .85], [4100, 900, .3]]}); t += long + between(R, .035, .09) }
  }},
  // The ringneck that Perth calls the twenty-eight, because that is what it says.
  ringneck: {long: 2.6, loud: .8, songs: [1, 3], rest: [2.5, 6], sing(o, R) {
    const k = between(R, .95, 1.06), n = 1 + Math.floor(R() * 3); let t = .02; for (let i = 0; i < n; i++) { for (const [d, long, f, g] of [[0, .10, [1980, 2160, 2080], .75], [.135, .08, [2420, 2520], .8], [.245, .23, [[0, 2550], [.3, 3020], [.7, 2760], [1, 2300]], 1]]) note(o, R, t + d, long, f.map(v => Array.isArray(v) ? [v[0], v[1] * k] : v * k), {gain: g, over: [1, .42, .2, .08], rasp: .10}); t += between(R, .62, .8) }
  }},
  // Rainbow lorikeets going over, all talking at once.
  lorikeet: {long: 3.4, loud: .75, up: true, songs: [1, 1], rest: [1, 1], sing(o, R) {
    for (let b = 0; b < 3; b++) { let t = .03 + R() * .3; const k = between(R, .9, 1.12); while (t < 3) { const long = between(R, .06, .12), f = between(R, 2300, 2900) * k; note(o, R, t, long, [f * .92, f * 1.18, f * .88], {gain: .5, over: [1, .7, .4, .2], beat: [between(R, 140, 190), .5], rasp: .35}); t += long + between(R, .03, .16) + (R() < .12 ? .4 : 0) } }
  }},
  // Little corellas on the grass, squabbling: a cracked, rising creak, two or three at a time.
  corella: {long: 2.4, loud: .7, songs: [2, 4], rest: [1.2, 4], sing(o, R) {
    for (let b = 0; b < 2; b++) { let t = .02 + b * between(R, .15, .5); while (t < 1.9) { const f = between(R, 760, 980), long = between(R, .13, .24); note(o, R, t, long, [f * .85, f * 1.35, f * 1.5, f * 1.1], {gain: .8, over: REED, rasp: .62, air: .08, beat: [between(R, 60, 95), .4], loud: [[0, 0], [.12, .8], [.55, 1], [1, 0]], throat: [[2100, 520, 1], [3400, 800, .7], [1200, 400, .4]]}); t += long + between(R, .05, .30) + (R() < .2 ? .35 : 0) } }
  }},
  // The peewee, or magpie-lark: a pair of them, taking turns like two halves of a gate.
  peewee: {long: 2.6, loud: .7, songs: [1, 3], rest: [3, 7], sing(o, R) {
    const k = between(R, .95, 1.05), n = 3 + Math.floor(R() * 2); let t = .02; for (let i = 0; i < n; i++) { note(o, R, t, .17, [2350, 3050, 2850].map(f => f * k), {gain: .9, over: [1, .34, .20, .07], air: .03}); t += .215; note(o, R, t, .20, [2750, 2150, 1850].map(f => f * k), {gain: .75, over: [1, .42, .16], air: .03}); t += between(R, .27, .33) }
  }},
  // The Australian raven: "ah, ah, aaaah", and the last one runs down like a tap.
  raven: {long: 3.4, loud: .9, songs: [1, 3], rest: [3, 8], sing(o, R) {
    const f = between(R, 470, 530), throat = [[1180, 260, 1], [1950, 420, .75], [3100, 700, .3]]; let t = .02; for (let i = 0; i < 2 + Math.floor(R() * 2); i++) { note(o, R, t, .30, [f * .94, f * 1.05, f * .93], {gain: .85, over: REED, rasp: .28, beat: [44, .22], loud: [[0, 0], [.10, 1], [.75, .85], [1, 0]], throat}); t += .42 }
    note(o, R, t, 1.45, [[0, f * .98], [.18, f * 1.06], [.55, f * .92], [1, f * .60]], {gain: 1, over: REED, rasp: .30, beat: [41, .25], loud: [[0, 0], [.06, 1], [.5, .8], [.8, .4], [1, 0]], throat})
  }},
  // A laughing dove on a wire: five soft notes, with the third one leant on.
  dove: {long: 1.8, loud: .45, songs: [2, 5], rest: [3, 7], sing(o, R) {
    const k = between(R, .95, 1.05); let t = .03; for (const [long, f, g] of [[.11, 560, .55], [.13, 585, .7], [.21, 690, 1], [.12, 600, .7], [.14, 545, .55]]) { note(o, R, t, long, [f * .96 * k, f * 1.03 * k, f * .95 * k], {gain: g, over: [1, .10, .03], air: .05, loud: [[0, 0], [.3, 1], [.6, .9], [1, 0]]}); t += long + .055 }
  }},
  // A black swan's bugle, thin for such a big bird.
  swan: {seen: 'swans', long: 1.5, loud: .6, wet: true, songs: [1, 3], rest: [2.5, 6], sing(o, R) {
    const f = between(R, 440, 520); let t = .02; for (let i = 0; i < 1 + Math.floor(R() * 2); i++) { note(o, R, t, .36, [[0, f * .9], [.3, f * 1.32], [.7, f * 1.24], [1, f * .94]], {gain: .9, over: [.8, 1, .7, .45, .3, .18, .1], rasp: .10, throat: [[1050, 300, 1], [2100, 600, .5], [600, 220, .8]]}); t += .52 }
  }},
  duck: {long: 1.9, loud: .6, wet: true, songs: [1, 2], rest: [3, 7], sing(o, R) {
    let t = .02, g = 1; const f = between(R, 380, 440), n = 3 + Math.floor(R() * 4); for (let i = 0; i < n && t < 1.7; i++) { note(o, R, t, .16, [f * 1.02, f * 1.12, f * .86], {gain: g, over: REED, rasp: .42, air: .08, loud: [[0, 0], [.08, 1], [.6, .8], [1, 0]], throat: [[1250, 300, 1], [2350, 500, .8]]}); t += .235 - i * .008; g *= .86 }
  }},
  // One kookaburra starts, and thinks better of it.
  kookaburra: {once: true, long: 6, loud: 1, songs: [1, 1], rest: [1, 1], sing(o, R) {
    let t = .05; const n = 34, throat = [[1250, 420, 1], [2300, 700, .7], [750, 260, .8]]; for (let i = 0; i < n && t < 5.6; i++) { const k = i / n, up = Math.min(1, k * 3.2) * (1 - Math.max(0, k - .72) * 2.6), f = 430 + 520 * up, long = .085 + .05 * (1 - up); note(o, R, t, long, [f * .8, f * 1.25, f * .85], {gain: .35 + .65 * up, over: REED, rasp: .30, air: .05, loud: [[0, 0], [.15, 1], [.5, .8], [1, 0]], throat}); t += long + .05 + .05 * (1 - up) }
  }}
}
/** Works out one song. The same number always gives the same song. */
export function song(kind, seed) {
  let s = seed * 2654435761 >>> 0 || 7; const R = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }, B = BIRDS[kind], out = new Float32Array(Math.ceil((B.long + .1) * HERTZ)); for (let i = 0; i < 9; i++) R(); B.sing(out, R)
  let top = 0, end = 0; for (let i = 0; i < out.length; i++) { const a = Math.abs(out[i]); if (a > top) top = a; if (a > .002) end = i } return even(out.subarray(0, Math.min(out.length, end + 400)), top)
}
const EVEN = .1, PEAK = .9 // how loud every song is at its loudest, to an ear, and what no sample goes beyond
/**
 * Brings a song to the loudness that all of them have. A thin whistle and a harsh caw with the same peaks are far apart to an ear, up to five times as loud, so
 * what counts is the loudest .4 seconds, weighed the way broadcasters do it (BS.1770): the high part of a sound counts for more. How far each bird carries is `loud`, and comes later.
 */
export function even(x, top) {
  const w = 9424.778 / HERTZ, A = 10 ** .1, c = Math.cos(w), q = Math.sin(w) * Math.SQRT2 * Math.sqrt(A), a0 = A + 1 - (A - 1) * c + q, b0 = A * (A + 1 + (A - 1) * c + q) / a0, b1 = -2 * A * (A - 1 + (A + 1) * c) / a0, b2 = A * (A + 1 + (A - 1) * c - q) / a0, a1 = 2 * (A - 1 - (A + 1) * c) / a0, a2 = (A + 1 - (A - 1) * c - q) / a0, n = Math.round(HERTZ * .4), z = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, sum = 0, most = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; z[i] = y * y; sum += z[i]; if (i >= n) sum -= z[i - n]; if (sum > most) most = sum }
  const k = Math.min(EVEN / (Math.sqrt(most / n) || 1), PEAK / (top || 1)); for (let i = 0; i < x.length; i++) x[i] *= k; return x
}
