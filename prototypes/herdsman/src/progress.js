// How far along the start is, for the bar under the title. The bar shows time, not work done: at each moment it knows how long the rest should take, and it moves at the
// speed that brings it to the end just then. A wrong guess only makes it a little slower or faster later on. It never jumps, never goes back and never waits at the end.
//
// What is left is what still has to come down, at the speed this connection has shown so far, and what still has to be built, at the speed this phone has shown so far. Both
// are kept for the next visit. build.mjs lays this file into the head of the page, because the first bytes count already.

/** What is built, in order, and how many milliseconds it takes on a fast laptop. The third number: 1 may have to wait for ground that is still on its way, 2 counts how far it is. */
export const STEPS = [['ready', 200], ['noise', 20], ['photographs', 150], ['painted pictures', 250], ['ground', 600, 1], ['forest', 200], ['far', 540], ['town', 230], ['plants', 20], ['bridge', 100, 1], ['hide', 10, 1], ['sets', 1000, 1], ['along', 40, 1], ['signs', 150, 1], ['lamps', 20], ['creatures', 10], ['dive', 5], ['eggs', 5], ['bunch', 400], ['compile', 100, 2], ['warm', 300, 2], ['last', 60]]
const KEY = 'lap-load', SPEED = 1500, PAGE = 11.5e6, GROUND = 5.9e6 // SPEED in bytes a millisecond, before anything is known of the connection
const WAITS = STEPS.findLastIndex(s => s[2] === 1), clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export class Progress {
  /** `kept` is what `keep` gave back on an earlier visit. */
  constructor(kept) {
    this.kept = kept; this.cost = STEPS.map(([name, ms]) => clamp(+kept?.steps?.[name] || ms, 1, 30000)); this.slow = this.k = kept?.steps ? 1 : 1.8; this.due = this.took = 0; this.own = {} // `k`: how much slower than expected things are built here
    this.speed = clamp(+kept?.speed || SPEED, 20, 2e4); this.page = {got: 0, all: PAGE}; this.ground = {got: 0, all: GROUND}; this.i = -1; this.from = this.begun = 0; this.path = [[0, 0], [1e4, .3]]; this.t = 0
  }
  /** So many bytes have come of so many, of the `page` or of the `ground`. `from` is when the first of them was asked for. */
  bytes(what, got, all, now, from = now) { const l = this[what]; l.from ??= from; l.at = now; l.got = Math.min(got, all); l.all = all }
  get here() { return this.ground.got >= this.ground.all }
  /** Work begins on something. Whatever had to wait for the ground says nothing about how fast things are built. */
  step(name, now) { this.close(now); this.i = STEPS.findIndex(s => s[0] === name); this.from = now; this.free = STEPS[this.i][2] !== 1 || this.here; this.share = 0; this.begun = this.at(now); this.after = Math.max(0, 1 - this.cost[this.i] * this.k / this.left(now)) }
  /** So much of this step is done, from 0 to 1. A long one that can count tells it as it goes. */
  part(share) { this.share = share }
  close(now) { if (this.i < 0 || !this.free) return; const ms = this.own[STEPS[this.i][0]] = now - this.from; this.took += ms; this.due += this.cost[this.i]; this.k = clamp((400 * this.slow + this.took) / (400 + this.due), .2, 25) } // it starts from a careful guess: a bar that turns out quicker is easier to bear than one that slows down
  /** Bytes a millisecond: what this connection does, and until enough has come what it did before. A page that lay in the browser already says nothing about the ground. Some browsers don't tell (`had`): then it is one that came in no time. */
  rate(now) { let r = this.speed; for (const l of [this.page, this.ground]) if (l.from !== undefined) { const ms = Math.max(1, (l.got < l.all ? now : l.at) - l.from); if (l === this.page && l.got === l.all && (l.had ?? l.got / ms > 8000)) continue; r = clamp((l.got + r * 400) / (ms + 400), 2, 2e4) } return r }
  /** How many milliseconds the rest should take. */
  left(now) {
    const {page, ground, k, i} = this, r = this.rate(now); let all = 0, after = 0
    this.cost.forEach((ms, j) => { if (j < i) return; const e = j === i ? this.rest(ms * k, now - this.from) : ms * k; all += e; if (j > WAITS) after += e })
    return i > WAITS ? all : (page.all - page.got) / r + Math.max(all, (ground.all - ground.got) / r + after)
  }
  /** What is left of the step it is at. One that takes longer than it should is likely to take longer still, and one that counts is believed more and more. */
  rest(ms, spent) { const guess = Math.max(ms - spent, spent * .5), s = this.share, sure = Math.max(1 - (1 - s) ** 2, Math.min(1, spent / ms) * Math.min(1, s * 12)); return s ? guess * (1 - sure) + Math.min(spent * (1 - s) / s, ms * 20) * sure : guess }
  /** Where the bar stands, from 0 to 1. */
  at(now) { const t = now - this.t, i = this.path.findIndex(([at]) => at > t); if (i < 0) return this.path.at(-1)[1]; if (!i) return this.path[0][1]; const [a, u] = this.path[i - 1], [b, v] = this.path[i]; return u + (v - u) * (t - a) / (b - a) }
  /** The way the bar goes from here if it is told nothing more: [milliseconds from now, how far]. The page may be too busy to move it by hand, so it is given all of it at once. */
  go(now) {
    // A phone that nobody has seen before may take ten times longer over one step. So once the bar is past where the step should end it slows down, the more the nearer it gets to the end of what comes after,
    // and where the step counts it does not go far ahead of the count.
    const c = this.at(now), l = Math.max(60, this.left(now)), b = this.begun, free = this.i < 0 || !this.free, after = free ? 0 : this.after, most = 1 - Math.max(after * .3, !free && STEPS[this.i][2] === 2 ? .75 - .8 * this.share : 0)
    const way = Math.max((1 - c) * .01, b + (1 - b) * Math.min(1, most) - c), ms = Math.max(60, l * way / (1 - c || 1)) * Math.max(1, after * .7 * (1 - b) / way); this.t = now
    return this.path = [[0, 0], [.75, .75], [1.5, .88], [5, .96]].map(([t, f]) => [t * ms, c + way * f])
  }
  /** What to keep for the next visit, but for a step that took oddly long just this once. A page that lay in the browser already says nothing about the connection. */
  keep(now) { this.close(now); this.i = -1; const slow = this.ground.at - this.ground.from > 400; return {speed: Math.round(slow ? this.rate(now) : this.speed), steps: Object.fromEntries(STEPS.map(([name], i) => { const ms = this.cost[i] * this.k; return [name, Math.round(clamp(this.own[name] ?? ms, ms / 3, ms * 3))] }))} }
}

/** The bar in the page. There are two, and they show the same: one under the title, and one on the dark for whoever sets out before the lake is ready. */
export function bar() {
  let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)) } catch { /* private window */ }
  const p = new Progress(kept), $ = id => document.getElementById(id), now = () => performance.now(), way = performance.getEntriesByType?.('navigation')[0], begun = way?.responseStart || 0; let clock = 0
  const strips = () => ['load', 'fade'].map(id => $(id)?.querySelector('i i')).filter(Boolean)
  const say = (f, text) => { const e = $('load'), small = $('fade')?.querySelector('small'); e.setAttribute('aria-valuenow', f); e.lastChild.textContent = text; if (small) small.textContent = text }
  // From here the browser moves it, apart from the page's own work, so it goes on while the page is busy.
  const lay = (e, keys, from) => { const long = keys.at(-1)[0], was = e.run; e.run = e.animate(keys.map(([t, f]) => ({offset: t / long, transform: `scaleX(${f.toFixed(4)})`})), {duration: long, fill: 'both'}); e.run.startTime = from; was?.cancel() }
  const move = () => { const t = now(), keys = p.go(t), f = Math.min(99, Math.floor(keys[0][1] * 100)); for (const e of strips()) lay(e, keys, t); say(f, `Loading ${f}%`) }
  const told = () => { clock ||= setInterval(move, 200); move() }
  return {
    p, page(got, all) { p.bytes('page', got, all, now(), begun); told() }, ground(got, all) { p.bytes('ground', got, all, now()) }, step(name) { if (way?.responseEnd && way.transferSize !== undefined) p.page.had = way.transferSize < 1e5; p.step(name, now()); told() }, share(f) { p.part(f) },
    done() {
      const t = now(), c = p.at(t); clearInterval(clock); try { localStorage.setItem(KEY, JSON.stringify(p.keep(t))) } catch { /* private window */ }
      for (const e of strips()) { e.style.transform = 'scaleX(1)'; lay(e, [[0, c], [250, 1]], t); const {run} = e; run.onfinish = () => run.cancel() } say(100, 'Ready')
    }
  }
}
