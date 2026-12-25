// How fast the lap goes by. Run for real it takes fifty minutes; here it takes eight to ten. So the ground goes by quickly where it is quiet, and
// at something like a real run wherever there is a name to read, a bird to spot or somebody talking. Nobody is ever shown that speed: the clock
// and the kilometres always read like the real run. Everything here is plain numbers, worked out once when a lap starts. tools/pace.mjs checks it.
/** `brief` is how long lines stay up, against the usual: whoever is in a hurry reads a little faster too. Told in full, and each line at its place, the story alone takes over four minutes. */
export const PACES = [{name: 'Easy', minutes: 10, brief: 1}, {name: 'Steady', minutes: 9.2, brief: .9}, {name: 'Quick', minutes: 8.5, brief: .8}]
/** Seconds that a line stays up. */
export const reading = text => 1.7 + text.length / 15
const ASK = 4 // seconds somebody takes to pick an answer
/** Seconds that everything belonging to one beat takes: a few lines, or a question and the longest answer to it. */
const words = t => reading(typeof t === 'string' ? t : t.text)
/** Seconds that the first line of a beat takes: the one that belongs to the very spot. */
export const opening = ({say = [], ask}) => ask ? reading(ask) + ASK : words(say[0])
export const talk = ({say = [], ask, replies = []}) => ask ? reading(ask) + ASK + Math.max(0, ...replies.map(r => r.say.reduce((s, t) => s + reading(t), 0))) : say.reduce((s, t) => s + words(t), 0)

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t
/** The speeds in metres a second for one level between 0 (dawdling) and 1 (in a hurry): where it is quiet, past a sight, near your own sign or your friend's and while somebody talks, past everyone else's sign, and how fast the view may turn in a bend. */
const speeds = k => ({quiet: mix(16, 25, k), sight: mix(7.5, 17, k), near: mix(4.6, 10.5, k), pass: mix(5.4, 18, k), turn: mix(.44, .85, k)}), SLOWEST = 4.4
const EASE = 3.7, ROUND = 8, GAP = .4 // metres a second gained or lost each second on a ramp, metres over which its corners are rounded, seconds between two beats

/**
 * Gives every beat its place. Each wants to begin at `at`, and none may begin before the one before it has been heard, at `v` metres a second. They
 * share the shift between them so that the sum of its squares is least, and a beat with more `hold` moves less. The order never changes. Where
 * they stand so close that they would still end up far from their places, the ground goes by more slowly there.
 */
export function arrange(beats, v, first = 0) {
  const list = [...beats].sort((a, b) => a.at - b.at).map(b => ({...b, v}))
  for (let round = 0; ; round++) {
    const blocks = []; let need = 0, i = 0, again = false
    for (const b of list) { // side by side they need so much ground; what is left over is an ordinary climbing line, pooled where it would run downhill
      const w = b.hold ?? 1; blocks.push({u: Math.max(first, b.at - need), w, n: 1}); need += (b.secs + GAP) * b.v
      while (blocks.length > 1 && blocks.at(-2).u > blocks.at(-1).u) { const q = blocks.pop(), p = blocks.at(-1); p.u = (p.u * p.w + q.u * q.w) / (p.w + q.w); p.w += q.w; p.n += q.n }
    }
    need = 0; for (const q of blocks) { const mine = list.slice(i, i += q.n); for (const b of mine) { b.place = q.u + need; need += (b.secs + GAP) * b.v } if (round < 14 && mine.some(b => Math.abs(b.place - b.at) > (b.look ? 13 : 45))) for (const b of mine) if (b.v > SLOWEST) { b.v = Math.max(SLOWEST, b.v * .93); again = true } }
    if (!again) return list
  }
}

function lay({start, end, beats = [], maybe = [], signs = [], sights = [], slow = [], bend = null}, k) {
  const v = speeds(k), n = Math.ceil(end) + 2, cap = new Float32Array(n).fill(v.quiet), hold = (a, b, most) => { for (let i = Math.max(0, Math.floor(a)); i <= Math.min(n - 1, Math.ceil(b)); i++) if (cap[i] > most) cap[i] = most }
  const placed = arrange(beats, v.near, start + 1)
  // The first words are heard at the place itself. What follows may take as much ground as there is before somebody says something else.
  placed.forEach((b, i) => { const next = placed[i + 1]?.place ?? end, rest = b.secs - b.first, tail = clamp((next - b.place - b.first * b.v) / (rest + GAP), b.v, v.sight); hold(b.place - 2, b.place + b.first * b.v, b.v); b.stop = b.place + b.first * b.v + rest * tail; hold(b.place, b.stop, tail); if (b.rest) { b.stop += b.rest * v.sight; hold(b.place, b.stop, v.sight) } })
  // The small talk about other people's signs goes where nobody is saying anything else.
  const busy = placed.map(b => [b.place, b.stop]), extra = []; for (const b of maybe) { const long = b.secs * v.near, at = [b.at, b.at - 8, b.at + 6].find(a => !busy.some(([p, q]) => a < q + 3 && a + long > p - 3)); if (at !== undefined && at > start) { extra.push({...b, place: at, stop: at + long, small: true}); busy.push([at, at + long]); hold(at + 8, at + long, v.sight) } }
  for (const {s, own} of signs) hold(s - 15, s + 2, own ? v.near : v.pass); for (const s of sights) hold(s - 14, s + 8, v.sight); for (const [a, b, soft] of slow) hold(a, b, soft ? v.sight : v.near)
  if (bend) for (let i = 0; i < n; i++) cap[i] = Math.min(cap[i], Math.max(5, v.turn / Math.max(1e-4, bend(i)))) // so that the world never whips round
  // Ramps: v² may climb or fall by twice the ease for each metre.
  for (let i = 1; i < n; i++) cap[i] = Math.min(cap[i], Math.sqrt(cap[i - 1] ** 2 + EASE * 2)); for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[i + 1] ** 2 + EASE * 2))
  const speed = new Float32Array(n); let sum = 0, count = 0; for (let i = -ROUND; i < n; i++) { if (i + ROUND < n) { sum += cap[i + ROUND]; count++ } if (i - ROUND - 1 >= 0) { sum -= cap[i - ROUND - 1]; count-- } if (i >= 0) speed[i] = sum / count }
  return {speed, beats: [...placed, ...extra].sort((a, b) => a.place - b.place), ...v, start, end}
}
/** Seconds from one place to another on a plan. */
export function lasts({speed, start, end}, from = start, to = end) { let t = 0; for (let s = from; s < to; s++) t += Math.min(1, to - s) / speed[Math.min(speed.length - 1, Math.floor(s))]; return t }
/** The whole lap at one of the three paces: how fast at every metre, and where each beat has its place. `minutes` is what the lap should take without a stop. */
export function plan(lap, {minutes, brief}) {
  const soon = b => ({...b, secs: b.secs * brief, first: b.first * brief}), own = {...lap, beats: lap.beats.map(soon), maybe: lap.maybe.map(soon)}, goal = minutes * 60 - 4
  let lo = 0, hi = 1; if (lasts(lay(own, 1)) < goal) for (let i = 0; i < 9; i++) { const k = (lo + hi) / 2; lasts(lay(own, k)) > goal ? lo = k : hi = k } // four seconds go on getting away
  return {...lay(own, hi), brief}
}
/** How fast to go here and now. `owed` is how many seconds of talk are still to come, and `next` where the next beat has its place: if somebody took their time over an answer, the ground waits a little. */
export function speed(plan, s, owed = 0, next = 1e9) {
  const at = clamp(s, 0, plan.speed.length - 1.001), i = at | 0, v = mix(plan.speed[i], plan.speed[i + 1], at - i); if (owed <= .3) return v
  return Math.min(v, Math.max(plan.near * .72, (next - s) / owed))
}
/** One step towards a wanted speed. Gaining and losing are eased, so that nothing about them feels like a jerk. `state` is {v, a}. */
export function follow(state, want, dt, {up = 4, down = 4, brisk = 2.2} = {}) {
  const a = clamp((want - state.v) * brisk, -down, up); state.a += (a - state.a) * (1 - Math.exp(-dt * 7)); state.v = Math.max(0, state.v + state.a * dt); if (want === 0 && state.v < .03) state.v = state.a = 0; return state.v
}
/** Runs a plan without a page, for the tests: how long it takes, and the hardest it ever pulls. */
export function rehearse(plan, dt = 1 / 60) {
  const m = {v: 0, a: 0}; let s = plan.start, t = 0, pull = 0, late = 0, i = 0, free = 0; const heard = []
  while (s < plan.end && t < 3600) {
    while (i < plan.beats.length && s >= plan.beats[i].place) { const b = plan.beats[i++]; if (b.small && free > t) continue; const at = Math.max(t, free); late = Math.max(late, at - t); free = at + b.secs; heard.push({...b, begins: at}) }
    follow(m, speed(plan, s + m.v * .45, free - t, plan.beats.slice(i).find(b => !b.small)?.place), dt); s += m.v * dt; t += dt; pull = Math.max(pull, Math.abs(m.a)); for (const h of heard) if (h.ends === undefined && t >= h.begins + h.secs) h.ends = s
  }
  return {seconds: t, pull, late, heard}
}
