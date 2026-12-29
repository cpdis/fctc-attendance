// How fast the lap goes by. Run for real it takes most of an hour; here it takes a quarter of that. So wherever there is a name to read, an animal to spot or a path
// that turns off, you go at the pace on the button and have the time to put a finger on it. Before that the ground eases off, and after it, or as soon as you have
// tapped, it goes by quickly until there is something again. The clock and the kilometres always read like the real run. Everything here is plain numbers, worked
// out once when a lap starts. tools/pace.mjs checks it.
import {clamp, lerp} from './place.js'
import {BRAKE as DOWN, STAY} from './spotter.js'

/** `each`: minutes a kilometre. `quiet`: metres a second where there is nothing. `brief` is how long lines stay up, against the usual: whoever is in a hurry reads a little faster too. */
export const PACES = [{name: 'Easy', each: 5.5, quiet: 23, brief: 1}, {name: 'Steady', each: 4.75, quiet: 24.5, brief: .9}, {name: 'Quick', each: 4, quiet: 25, brief: .8}]
/** Seconds that a line stays up. */
export const reading = text => 1.7 + text.length / 15
const ASK = 4 // seconds somebody takes to pick an answer
/** Seconds that everything belonging to one beat takes: a few lines, or a question and the longest answer to it. */
const words = t => reading(typeof t === 'string' ? t : t.text)
/** Seconds that the first line of a beat takes: the one that belongs to the very spot. */
export const opening = ({say = [], ask}) => ask ? reading(ask) + ASK : words(say[0])
export const talk = ({say = [], ask, replies = []}) => ask ? reading(ask) + ASK + Math.max(0, ...replies.map(r => r.say.reduce((s, t) => s + reading(t), 0))) : say.reduce((s, t) => s + words(t), 0)

/** The speeds in metres a second: where it is quiet, where there is something to see, while somebody says what belongs to this very spot, and at most while they go on talking. And how fast the view may turn in a bend. */
const speeds = ({each, quiet}) => { const see = 1000 / each / 60; return {quiet, see, near: see * 2.7, sight: see * 4.6, turn: .75} }
const UP = 3.7, ROUND = 8, GAP = .4 // metres a second gained and lost each second on a ramp, metres over which its corners are rounded, seconds between two beats

/**
 * Gives every beat its place. Each wants to begin at `at`, and none may begin before the one before it has been heard, at `v` metres a second. They
 * share the shift between them so that the sum of its squares is least, and a beat with more `hold` moves less. The order never changes. Where
 * they stand so close that they would still end up far from their places, the ground goes by more slowly there.
 */
export function arrange(beats, v, first, least = v) {
  const list = [...beats].sort((a, b) => a.at - b.at).map(b => ({...b, v}))
  for (let round = 0; ; round++) {
    const blocks = []; let need = 0, i = 0, again = false
    for (const b of list) { // side by side they need so much ground; what is left over is an ordinary climbing line, pooled where it would run downhill
      const w = b.hold ?? 1; blocks.push({u: Math.max(first, b.at - need), w, n: 1}); need += (b.secs + GAP) * b.v
      while (blocks.length > 1 && blocks.at(-2).u > blocks.at(-1).u) { const q = blocks.pop(), p = blocks.at(-1); p.u = (p.u * p.w + q.u * q.w) / (p.w + q.w); p.w += q.w; p.n += q.n }
    }
    need = 0; for (const q of blocks) { const mine = list.slice(i, i += q.n); for (const b of mine) { b.place = q.u + need; need += (b.secs + GAP) * b.v } if (round < 14 && mine.some(b => Math.abs(b.place - b.at) > (b.look ? 13 : 45))) for (const b of mine) if (b.v > least) { b.v = Math.max(least, b.v * .93); again = true } }
    if (!again) return list
  }
}

/** Which animals the lap eases off for: those that show for long enough, with nobody talking, no sign and no side path at the same time, and not one on the heels of another. */
function pick(shows, taken, {see}) {
  const list = [], free = (a, b) => !taken.some(([p, q]) => a < q + see * 2 && b > p - see)
  for (const w of [...shows].sort((a, b) => b.to - b.from - (a.to - a.from))) if (w.to - w.from >= 17 && free(w.from, w.to) && !list.some(q => w.from < q.to + APART && w.to > q.from - APART)) list.push(w)
  return list
}
const FELT = .38, LEAST = 1.9 // the share of the speed before it that is left for a sign, and the slowest anybody goes
const APART = 70 // metres at least from one to the next
/** How fast at every metre: as fast as it may be anywhere, and slower where there is something that nobody has tapped yet. */
function pave({base, things, start}, done) {
  const n = base.length, cap = base.slice(); for (const {id, from, to, v} of things) if (!done.has(id)) for (let i = Math.max(0, Math.floor(from)); i <= Math.min(n - 1, Math.ceil(to)); i++) if (cap[i] > v) cap[i] = v
  // Ramps: v² may climb or fall by twice the ease for each metre.
  for (let i = 1; i < n; i++) cap[i] = Math.min(cap[i], Math.sqrt(cap[i - 1] ** 2 + UP * 2)); for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[i + 1] ** 2 + DOWN * 2))
  const speed = new Float32Array(n); let sum = 0, count = 0; for (let i = -ROUND; i < n; i++) { if (i + ROUND < n) { sum += cap[i + ROUND]; count++ } if (i - ROUND - 1 >= 0) { sum -= cap[i - ROUND - 1]; count-- } if (i >= 0) speed[i] = sum / count }
  return speed
}
/** Where you come out at one of the named places: a little early if something is said on the way to it. `own` is what is said at your own sign, which counts from further off, so that nobody is put down past the one board they came for. */
export const door = (t, beats, said = [], own = '') => Math.min(t.from, ...beats.filter(b => !b.small && b.place > t.from - (b.key === own ? 120 : 60) && b.place < t.from + 20 && !said.includes(b.key)).map(b => b.place - 6))
/** The whole lap at one of the three paces: how fast at every metre, where each beat has its place, and what there is to slow down for. */
export function plan({start, end, beats = [], maybe = [], things = [], shows = [], slow = [], bend = null}, pace) {
  const {brief} = pace, v = speeds(pace), soon = b => ({...b, secs: b.secs * brief, first: b.first * brief}), n = Math.ceil(end) + 2, base = new Float32Array(n).fill(v.quiet), hold = (a, b, most) => { for (let i = Math.max(0, Math.floor(a)); i <= Math.min(n - 1, Math.ceil(b)); i++) if (base[i] > most) base[i] = most }
  const placed = arrange(beats.map(soon), v.near, start + 1, v.see)
  // The first words are heard at the place itself. What follows may take as much ground as there is before somebody says something else.
  placed.forEach((b, i) => { const next = placed[i + 1]?.place ?? end, rest = b.secs - b.first, tail = clamp((next - b.place - b.first * b.v) / (rest + GAP), b.v, v.sight); hold(b.place - 2, b.place + b.first * b.v, b.v); b.stop = b.place + b.first * b.v + rest * tail; hold(b.place, b.stop, tail); if (b.rest) { b.stop += b.rest * v.sight; hold(b.place, b.stop, v.sight) } })
  const all = things.map(t => ({...t, v: t.v ?? v.see})), busy = placed.map(b => [b.place, b.stop]); for (const w of pick(shows, [...busy, ...all.map(t => [t.from, t.to])], v)) all.push({...w, v: clamp((w.to - w.from) / STAY, v.see, v.sight)})
  // The small talk about other people's signs goes where nobody is saying anything else.
  const extra = []; for (const b of maybe.map(soon)) { const long = b.secs * v.see, at = [b.at, b.at - 6, b.at + 5].find(a => !busy.some(([p, q]) => a < q + 3 && a + long > p - 3)); if (at !== undefined && at > start) { extra.push({...b, place: at, stop: at + long, small: true}); busy.push([at, at + long]) } }
  for (const [a, b, soft] of slow) hold(a, b, soft ? v.sight : v.near)
  if (bend) for (let i = 0; i < n; i++) base[i] = Math.min(base[i], Math.max(5, v.turn / Math.max(1e-4, bend(i)))) // so that the world never whips round
  // Easing off has to be felt. Where the lap goes slowly anyway, as at the start with all that is said there, it goes slower still for a sign.
  for (const t of all) if (t.sign) { let sum = 0, m = 0; for (let i = Math.max(0, Math.floor(t.from) - 60); i < t.from - 10; i++, m++) sum += base[i]; if (m) t.v = clamp(sum / m * FELT, LEAST, v.see) }
  const out = {base, things: all.sort((a, b) => a.from - b.from), beats: [...placed, ...extra].sort((a, b) => a.place - b.place), ...v, brief, start, end}; out.speed = pave(out, new Set()); out.seconds = lasts(out) + 4; return out // four seconds go on getting away
}
/** What has been tapped is no reason to go slowly any more. */
export const loosen = (plan, done) => { plan.speed = pave(plan, done) }
/** Seconds from one place to another on a plan. */
export function lasts({speed, start, end}, from = start, to = end) { let t = 0; for (let s = from; s < to; s++) t += Math.min(1, to - s) / speed[Math.min(speed.length - 1, Math.floor(s))]; return t }
/** How fast to go here and now. `owed` is how many seconds of talk are still to come, and `next` where the next beat has its place: if somebody took their time over an answer, the ground waits a little. */
export function speed(plan, s, owed = 0, next = 1e9) {
  const at = clamp(s, 0, plan.speed.length - 1.001), i = at | 0, v = lerp(plan.speed[i], plan.speed[i + 1], at - i); if (owed <= .3) return v
  return Math.min(v, Math.max(plan.see, (next - s) / owed))
}
/** One step towards a wanted speed. Gaining and losing are eased, so that nothing about them feels like a jerk. `state` is {v, a}. */
export function follow(state, want, dt, {up = 4, down = 4} = {}) {
  const a = clamp((want - state.v) * 2.2, -down, up); state.a += (a - state.a) * (1 - Math.exp(-dt * 7)); state.v = Math.max(0, state.v + state.a * dt); if (want === 0 && state.v < .03) state.v = state.a = 0; return state.v
}
/** Runs a plan without a page, for the tests: how long it takes, and the hardest it ever pulls. */
export function rehearse(plan) {
  const dt = 1 / 60, m = {v: 0, a: 0}; let s = plan.start, t = 0, pull = 0, late = 0, i = 0, free = 0; const heard = []
  while (s < plan.end && t < 3600) {
    while (i < plan.beats.length && s >= plan.beats[i].place) { const b = plan.beats[i++]; if (b.small && free > t) continue; const at = Math.max(t, free); late = Math.max(late, at - t); free = at + b.secs; heard.push({...b, begins: at}) }
    follow(m, speed(plan, s + m.v * .45, free - t, plan.beats.slice(i).find(b => !b.small)?.place), dt); s += m.v * dt; t += dt; pull = Math.max(pull, Math.abs(m.a)); for (const h of heard) if (h.ends === undefined && t >= h.begins + h.secs) h.ends = s
  }
  return {seconds: t, pull, late, heard}
}
