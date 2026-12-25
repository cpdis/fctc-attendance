// Paints 60 pictures a second, or as many as the screen shows if you ask for that: above 60 a picture is hardly smoother and a computer works twice as hard,
// until its fan comes on. A screen of 120 gets every second one, one of 144 gets 72, one of 90 all of them, so the beat stays even. When frames come late the picture gives up a little at a time: first
// sharpness, then plants far off, then how often the lake's mirror is painted, and last some more sharpness. Each step is too small to be seen,
// nothing is made anew for it, and it is taken back slowly. What did not help the last time is not tried again for a good while, so the picture does not wander.
const RATES = [144, 120, 90, 60], beat = r => 1000 / r, nearest = (ms, rates = RATES) => rates.map(beat).reduce((a, b) => Math.abs(b - ms) < Math.abs(a - ms) ? b : a)
export const LEVELS = 20
/** What a step stands for: how sharp (1 is every dot of the screen we asked for), how far apart plants stand far off, and every how many frames the mirror is painted. */
export const ease = n => ({sharp: 1 - Math.min(n, 9) * .04 - Math.max(0, n - 16) * .035, sparse: 1 + Math.min(6, Math.max(0, n - 9)) * .12, mirror: n >= 16 ? 2 : 1})
export class Pacer {
  /** `apply` gets what ease() gives, whenever the step changes. */
  constructor(apply = () => {}) { this.apply = apply; this.tick = beat(60); this.own = this.tick; this.level = 0; this.times = []; this.calm = 0; this.wait = 6; this.hold = 2; this.from = this.home = null; this.mean = 0; this.fixed = false; this.owed = 0; this.fast = false }
  /** How often this screen refreshes, timed before there is anything to draw. */
  probe() { return new Promise(done => { const t = []; const f = now => { t.push(now); if (t.length < 20) return requestAnimationFrame(f); const d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b); this.own = nearest(d[9]); this.beat(); done() }; requestAnimationFrame(f); setTimeout(done, 700) }) }
  /** The screen's own beat, and how many of those one picture stays. */
  get every() { return this.fast ? 1 : Math.max(1, Math.floor(1000 / this.own / 60 + .05)) }
  beat() { this.tick = this.own * this.every; this.from = this.home = null }
  /** `fast` is every picture the screen can show. */
  hurry(fast) { this.fast = fast; this.beat(); this.wait = 6; this.rest() }
  /** Whether it is time for the next picture, `ms` after the last. */
  due(ms) { return ms > this.own * (this.every - .5) }
  set(n) { n = Math.max(0, Math.min(LEVELS, n)); if (n === this.level) return; this.level = n; this.apply(ease(n)) }
  /** After a pause, a jump or a hidden tab: what was timed before says nothing about now. */
  rest() { this.times.length = 0; this.hold = 2; this.owed = 0 }
  watch(ms) {
    if (ms > 200) { this.rest(); return } const t = this.times; t.push(ms); if (t.length < 40) return
    let sum = 0, late = 0; for (const v of t) { sum += v; if (v > this.tick * 1.45) late++ } const mean = this.mean = sum / t.length, mid = t.sort((a, b) => a - b)[20], even = t[36] - t[4] < mid * .3; late /= t.length; t.length = 0
    // Frames that keep coming faster than the beat: the screen is quicker than it said, or a phone has left its low-power mode.
    if (mid < this.tick * .8) { const n = nearest(mid, [...RATES, 45, 30]); if (n < this.own) this.own = n; this.beat(); this.tick = Math.max(n, this.tick); return }
    if (this.home != null) { this.set(this.level - 1); if (this.level <= this.home) { this.home = null; this.hold = 3 } return } // on the way back up, a step at a time
    if (this.fixed || this.hold-- > 0) return; this.hold = 0
    if (late > .12) {
      this.calm = 0; if (this.back) { this.back = false; this.wait = Math.min(180, this.wait * 2) } // the last step up was one too many
      this.from ??= {level: this.level, mean}; const same = mean > this.from.mean * .95
      // Even frames, and eight steps down have not made them come any sooner: it is not the picture. A phone that saves power shows 30 a second whatever we do, and one that is hot may hold back too.
      if (even && (this.level - this.from.level >= 8 && same || this.level === LEVELS)) { this.tick = nearest(mean, [60, 45, 30]); if (same) this.home = this.from.level; this.from = null; this.wait = 30; this.hold = 3 }
      else { this.set(this.level + (late > .5 ? 3 : 1)); this.hold = 1 }
    } else if (late < .03) {
      this.from = null; this.back = false; if (!this.level) return; this.calm += mean * 40 / 1000; if (this.calm > this.wait) { this.calm = 0; this.back = true; this.set(this.level - 1) }
    } else this.calm = 0
  }
  /** Frames are shown at even beats even when the clock that reports them jitters, so everything moves by whole beats. */
  even(ms) { const {tick} = this; this.owed += Math.min(ms, 60); const n = Math.max(1, Math.round(this.owed / tick)), step = Math.abs(this.owed - n * tick) < tick * .35 ? n * tick : this.owed; this.owed = Math.max(-5, Math.min(5, this.owed - step)); return Math.min(.06, step / 1000) }
}
