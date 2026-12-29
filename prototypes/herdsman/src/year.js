// The whole year in half a minute, on the map: every Wednesday one dot goes round the lake for each of us who came. The weeks set off one after another,
// so several are out there at once. Yours is pink, the one who runs the place is blue, and nobody else has a name. Under the map every week leaves its stroke.
import {club, day, who} from './story.js'
import {$, calm} from './dom.js'
import {Chart} from './map.js'
import {clamp, random, trail} from './place.js'
import {START} from './lap.js'
import {ROUND, STAGGER, captions, times} from './weeks.js'

const PAPER = '#f1e8d4', PINK = '#d75b77', BLUE = '#2f6f96', INK = '#3b332b'
export class Year {
  constructor(tick) { this.tick = tick; this.chart = new Chart($('lake')); this.strip = $('weeks'); this.t = 0; this.on = false }
  get weeks() { return club.weeks ?? [] }
  open(me) {
    const lead = club.people.find(p => p.name === who(null)); this.mine = me?.weds; this.lead = lead?.weds; this.me = me; this.self = !!me && me === lead; this.words = captions(this.weeks, this.lead, this.mine, lead?.call, this.self); this.at = times(this.weeks, this.words)
    $('year').hidden = false; $('year-you').hidden = !me; $('year-lead').hidden = !lead || this.self; $('year-lead').lastChild.textContent = lead?.call ?? ''; this.play()
  }
  play() { this.t = calm ? this.at.at(-1) : 0; this.now = -1; this.on = true; this.fit(); this.step(0) }
  close() { this.on = false; $('year').hidden = true }
  /** Fits the map and the strokes to the page. */
  fit() { this.chart.fit([26, 14, 26, 14]); const {strip} = this, u = this.u = Math.min(2.5, devicePixelRatio || 1); strip.width = strip.clientWidth * u; strip.height = strip.clientHeight * u; this.drawn = -1; this.strokes(calm || this.over ? this.weeks.length : this.now + 1) }
  get over() { return this.t >= this.at.at(-1) }
  step(dt) {
    if (!this.on) return; const {weeks, at} = this, was = this.over; this.t += dt; let i = this.now; while (i + 1 < weeks.length && at[i + 1] <= this.t) i++
    if (i !== this.now) { this.now = i; if (!calm && dt) this.tick(weeks[i][1]); $('year-day').textContent = day(weeks[i][0]); $('year-n').textContent = weeks[i][1]; $('year-word').textContent = this.words.get(i) ?? ''; this.strokes(i + 1) }
    if (!was && this.over || calm && !dt) this.sum(); else if (!this.over && !$('year-sum').hidden) { $('year-sum').hidden = true; $('year-head').hidden = false }
    if (!this.over || !was) this.dots()
  }
  /** What it all came to. */
  sum() { const lake = this.weeks.filter(w => !w[2]), {me} = this; // the ones away from the lake are not in it
    $('year-head').hidden = true; $('year-sum').hidden = false; $('year-sum').textContent = `${lake.length} Wednesdays at the lake. We turned up ${lake.reduce((n, w) => n + w[1], 0).toLocaleString('en-AU')} times${me ? me.lake ? `, ${me.lake} of them yours` : '' : ''}.`; $('year-again').textContent = calm ? 'Close' : 'Again' }
  /** Everybody who is out there now. */
  dots() {
    const {chart, weeks, at, u, t} = this, g = chart.ink.getContext('2d'), L = trail.length - START; g.clearRect(0, 0, chart.ink.width, chart.ink.height); if (calm) return
    const late = []; for (let i = 0; i <= this.now; i++) {
      const [, n, away] = weeks[i]; if (away || t - at[i] > ROUND * 1.05 + STAGGER * n) continue; const R = random(i * 31 + 7), lead = this.lead?.[i] === '1' ? Math.min(1, n - 1) : -1, mine = this.mine?.[i] === '1' ? this.self ? lead : (k => k === lead ? k + 1 : k)(Math.floor(n * (.3 + .4 * R()))) % n : -1
      for (let k = 0; k < n; k++) { const f = (t - at[i] - k * STAGGER) / (ROUND * (.97 + .08 * R())); if (f <= 0 || f >= 1) continue; const p = chart.beside(START + f * L, (k % 3 - 1) * 3.4), who = k === mine ? 2 : k === lead ? 1 : 0; if (who) late.push([p, who]); else dot(g, p, u, 2.7, INK) }
    }
    for (const [p, w] of late.sort((a, b) => a[1] - b[1])) dot(g, p, u, w === 2 ? 5.4 : 4, w === 2 ? PINK : BLUE)
  }
  /** One stroke of the pen for every week, as long as there were people. Those you came to are pink, and those away from the lake are thin. */
  strokes(n) {
    if (n === this.drawn) return; this.drawn = n; const {strip, weeks, u} = this, g = strip.getContext('2d'), W = strip.width, H = strip.height - 17 * u, top = Math.max(...weeks.map(w => w[1])), R = random(5); g.clearRect(0, 0, W, strip.height); g.lineCap = 'round'; g.font = `${13 * u}px "Flyrail", "National Park", sans-serif`; g.textAlign = 'center'; let month = -1
    weeks.forEach(([d, c, away], i) => {
      const x = (i + .5) / weeks.length * W, a = (R() - .5) * 1.6 * u, m = +d.slice(5, 7) - 1; if (m !== month) { month = m; g.fillStyle = 'rgba(241,232,212,.8)'; g.fillText('JFMAMJJASOND'[m], x + 3 * u, strip.height - 2 * u) }
      if (i >= n) return; g.beginPath(); g.moveTo(x + a, H - 2 * u); g.lineTo(x - a, H - 2 * u - (H - 5 * u) * clamp(c / top)); g.strokeStyle = this.mine?.[i] === '1' ? '#e57f98' : PAPER; g.lineWidth = (away ? 1.3 : 3.4) * u; g.stroke()
    })
  }
}
function dot(g, [x, y], u, r, color) { g.beginPath(); g.arc(x * u, y * u, r * u, 0, 7); g.fillStyle = color; g.fill(); if (r > 3) { g.lineWidth = 1.4 * u; g.strokeStyle = PAPER; g.stroke() } }
