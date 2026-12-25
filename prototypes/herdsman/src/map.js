// The map card. It covers the screen while the next stretch is put up, and shows where you have been. The lake, the reeds, the roads
// and the roofs are the real ones, drawn here with a wobbly pen. The moving parts slide on the graphics chip by themselves, so they stay
// smooth even while the page is busy building trees.
import raw from '../data/map.json'
import {clamp, lerp, noise, random} from './world.js'
import {clock, km, stops} from './lap.js'
import {figures} from './dom.js'

const map = JSON.parse(raw), whole = b => new Int16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), pairs = b => { const a = whole(b), o = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o }
const LAP = pairs(map.lap), water = map.water.map(pairs), reeds = map.reeds.map(pairs), roofs = whole(map.roofs), trees = whole(map.trees), roads = map.roads.map(b => { const a = whole(b), o = []; for (let i = 1; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return {k: a[0], line: o} })
export const LENGTH = map.total
/** Where you are after so many metres. */
export const onLap = m => { const t = clamp(m / map.stride, 0, LAP.length - 1.001), i = t | 0, f = t - i; return [lerp(LAP[i][0], LAP[i + 1][0], f), lerp(LAP[i][1], LAP[i + 1][1], f)] }
const PAPER = '#f1e8d4', INK = '#3b332b', BLUE = '#33566b', PINK = '#d75b77'
// What the card must always show: the whole lap with a little room round it.
const FRAME = LAP.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9])
// Names on the map, the ones you would ask for first. Each finds its own room near its place, clear of the trail, the numbers and each other.
const NOTES = [['the warehouse', -975, -745], ['dirt mound', -1388, 391], ['Wildlife Centre', -640, 1712], ['timber bridge', 0, 0], ['bird hide', -75, -60], ['pony club', -560, -560], ['Floreat Lake', -1190, 60, 1], ['the main drain', -860, 190, 1], ['open water', -640, 640, 1], ['reeds', -800, -90, 1], ['reeds', -480, 1010, 1], ['first water', -935, -330, 1]]

/** Draws the country. `at` turns metres into dots on the canvas, `u` is one screen dot. */
function country(g, w, h, at, scale, u, posts = []) {
  const R = random(14), pen = (line, amount = 1.1, closed = false) => { // a line that wavers a little, as a hand does
    const P = line.map(p => at(...p)); g.beginPath(); let run = 0
    P.forEach(([x, y], i) => { if (i) { const [a, b] = P[i - 1], d = Math.hypot(x - a, y - b), n = Math.max(1, Math.round(d / (9 * u))); for (let k = 1; k <= n; k++) { const t = k / n, q = run + d * t, e = (noise(q / (16 * u), line.length * 3.7) - .5) * 2 * amount * u, f = (noise(q / (16 * u) + 50, line.length * 1.9) - .5) * 2 * amount * u; g.lineTo(a + (x - a) * t + e, b + (y - b) * t + f) } run += d } else g.moveTo(x, y) })
    if (closed) g.closePath()
  }
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round'
  // Watercolour: soft green ground, laid down in blots.
  for (let i = 0; i < trees.length; i += 3) { const [x, y] = at(trees[i], trees[i + 1]), r = (34 + trees[i + 2] * 5) * scale; const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, 'rgba(142,164,104,.17)'); c.addColorStop(1, 'rgba(142,164,104,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2) }
  for (const {k, line} of roads) if (k || scale / u > .12) { pen(line, .5); g.strokeStyle = k === 2 ? 'rgba(59,51,43,.50)' : 'rgba(59,51,43,.22)'; g.lineWidth = (k === 2 ? 4.4 : k ? 3 : 1.7) * u; g.stroke() }
  for (const {k, line} of roads) if (k) { pen(line, .5); g.strokeStyle = PAPER; g.lineWidth = (k === 2 ? 2.6 : 1.7) * u; g.stroke() }
  g.fillStyle = 'rgba(120,88,66,.40)'; for (let i = 0; i < roofs.length; i += 3) { const [x, y] = at(roofs[i], roofs[i + 1]), s = Math.max(1.5 * u, roofs[i + 2] * scale * .8); g.save(); g.translate(x, y); g.rotate((R() - .5) * .7); g.fillRect(-s / 2, -s * .4, s, s * .8); g.restore() }
  // Reeds: straw-coloured wash with tufts pulled up by the pen.
  g.save(); g.beginPath(); for (const r of reeds) { r.forEach((p, i) => { const q = at(...p); i ? g.lineTo(...q) : g.moveTo(...q) }); g.closePath() } g.fillStyle = 'rgba(203,184,124,.50)'; g.fill('evenodd'); g.clip('evenodd')
  g.strokeStyle = 'rgba(110,92,44,.55)'; g.lineWidth = .9 * u; const gap = 15 * u, [bx0, by0] = at(map.box[0], map.box[2]), [bx1, by1] = at(map.box[1], map.box[3]); g.beginPath()
  for (let y = by0; y < by1; y += gap * .8) for (let x = bx0; x < bx1; x += gap) { const a = x + (R() - .5) * gap, b = y + (R() - .5) * gap * .7, t = (3 + R() * 3) * u; for (const s of [-.5, 0, .5]) { g.moveTo(a + s * t * .4, b); g.quadraticCurveTo(a + s * t * .5, b - t * .6, a + s * t * 1.2, b - t * (1 - Math.abs(s) * .4)) } } g.stroke(); g.restore()
  // Water: a blue wash, darker towards the shore, then the shoreline in ink.
  const shape = () => { g.beginPath(); for (const r of water) { r.forEach((p, i) => { const q = at(...p); i ? g.lineTo(...q) : g.moveTo(...q) }); g.closePath() } }
  g.save(); shape(); g.fillStyle = PAPER; g.fill('evenodd'); g.fillStyle = 'rgba(132,180,194,.62)'; g.fill('evenodd'); g.clip('evenodd'); for (const [wide, a] of [[15, .13], [9, .16], [4.500, .22]]) { shape(); g.strokeStyle = `rgba(58,112,136,${a})`; g.lineWidth = wide * u; g.stroke() } g.restore()
  for (const r of water) { pen(r, .9, true); g.strokeStyle = BLUE; g.lineWidth = 1.25 * u; g.stroke() }
  // Trees: a scribbled crown each.
  for (let i = 0; i < trees.length; i += 3) { const [x, y] = at(trees[i], trees[i + 1]), r = Math.max(1.7 * u, (1 + trees[i + 2] * .62) * scale); g.fillStyle = 'rgba(112,140,82,.75)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(56,70,38,.55)'; g.lineWidth = .7 * u; g.beginPath(); g.arc(x, y, r, .2, 2.6); g.stroke() }
  // The dirt mound, in little strokes that run downhill.
  { const [x, y] = at(-1388, 391), a = Math.max(8 * u, 62 * scale), b = a * .5; g.strokeStyle = 'rgba(122,78,44,.9)'; g.lineWidth = 1.1 * u; g.beginPath(); for (let i = 0; i < 26; i++) { const t = i / 26 * 6.283, c = Math.cos(t), s = Math.sin(t), k = .42 + R() * .12, e = .95 + R() * .2; g.moveTo(x + c * a * k, y + s * b * k); g.lineTo(x + c * a * e, y + s * b * e) } g.stroke() }
  // The trail itself: dashes in brown ink.
  pen(LAP, .35); g.strokeStyle = 'rgba(241,232,212,.9)'; g.lineWidth = 5 * u; g.stroke(); g.setLineDash([5.500 * u, 4.500 * u]); g.strokeStyle = 'rgba(96,58,34,.85)'; g.lineWidth = 1.8 * u; g.stroke(); g.setLineDash([])
  // The drawing gives out towards the edge of the sheet.
  g.fillStyle = PAPER; for (const [x, y, a, b] of [[0, 0, bx0, h], [bx1, 0, w - bx1, h], [0, 0, w, by0], [0, by1, w, h - by1]]) if (a > 0 && b > 0) g.fillRect(x, y, a, b)
  { const soft = 150 * scale; for (const [x, y, a, b] of [[bx0, by0, 1, 0], [bx1, by1, -1, 0], [bx0, by0, 0, 1], [bx1, by1, 0, -1]]) { const c = g.createLinearGradient(x, y, x + a * soft, y + b * soft); c.addColorStop(0, PAPER); c.addColorStop(1, 'rgba(241,232,212,0)'); g.fillStyle = c; g.fillRect(a < 0 ? x - soft : a ? x - 2 * u : bx0 - 2 * u, b < 0 ? y - soft : b ? y - 2 * u : by0 - 2 * u, a ? soft + 4 * u : bx1 - bx0 + 4 * u, b ? soft + 4 * u : by1 - by0 + 4 * u) } }
  const size = clamp(118 * scale / u, 18, 25) * u, taken = posts.map(([x, y]) => [x - 17 * u, y - 17 * u, x + 17 * u, y + 17 * u]), path = LAP.filter((_, i) => i % 2 === 0).map(p => at(...p)); g.font = `${size}px "Reenie Beanie"`; g.textBaseline = 'middle'; g.textAlign = 'left'
  for (const [t, x, z, inside] of NOTES) {
    const [a, b] = at(x, z), wide = g.measureText(t).width, tall = size * .62; let best = null, least = inside ? 40 : 400
    for (const d of inside ? [0, 12, 24, 40] : [9, 16, 24, 34, 46, 60]) for (let k = 0; k < (d ? 16 : 1); k++) {
      const c = Math.cos(k * Math.PI / 8), s = Math.sin(k * Math.PI / 8), X = a + c * d * u + (inside ? 0 : c * wide / 2) - wide / 2, Y = b + s * d * u + (inside ? 0 : s * tall / 2), box = [X - 3 * u, Y - tall / 2 - 2 * u, X + wide + 3 * u, Y + tall / 2 + 2 * u]
      if (box[0] < 3 * u || box[2] > w - 3 * u || box[1] < by0 || box[3] > by1) continue
      let cost = d * .6; for (const q of taken) { const ox = Math.min(box[2], q[2]) - Math.max(box[0], q[0]), oy = Math.min(box[3], q[3]) - Math.max(box[1], q[1]); if (ox > 0 && oy > 0) cost += 60 + ox * oy / u / u } for (const [p, q] of path) if (p > box[0] && p < box[2] && q > box[1] && q < box[3]) cost += 14
      if (cost < least) least = cost, best = [X, Y, box]
    }
    if (!best) continue; const [X, Y, box] = best; taken.push(box); g.lineWidth = 4.500 * u; g.strokeStyle = 'rgba(241,232,212,.86)'; g.strokeText(t, X, Y); g.fillStyle = /water|Lake|drain/.test(t) ? BLUE : INK; g.fillText(t, X, Y)
  }
  g.textAlign = 'left'
}

const el = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e }
/** One drawing of the lap that fills its box: the country, the ground already run, and pins. */
export class Chart {
  constructor(box) { this.box = box; this.paper = el('sheet', 'canvas'); this.ink = el('sheet', 'canvas'); this.top = el('over'); box.replaceChildren(this.paper, this.ink, this.top) }
  /** Fits the lap into the box, leaving the given edges free. */
  fit([l = 14, t = 14, r = 14, b = 14] = []) {
    const {clientWidth: W, clientHeight: H} = this.box, u = Math.min(2.5, devicePixelRatio || 1); if (!W || !H) return
    const k = Math.min((W - l - r) / (FRAME[2] - FRAME[0]), (H - t - b) / (FRAME[3] - FRAME[1])), ox = l + (W - l - r - k * (FRAME[2] - FRAME[0])) / 2, oy = t + (H - t - b - k * (FRAME[3] - FRAME[1])) / 2; this.k = k
    this.at = (x, z) => [ox + (x - FRAME[0]) * k, oy + (z - FRAME[1]) * k]
    const key = [W, H, l, t, r, b, u].join(); if (key !== this.key) { this.key = key; for (const c of [this.paper, this.ink]) { c.width = W * u; c.height = H * u } country(this.paper.getContext('2d'), W * u, H * u, (x, z) => this.at(x, z).map(v => v * u), k * u, u, stops.map(s => this.beside(s.lap + (s.start + s.end) / 2, OUT).map(v => v * u))) } this.u = u
  }
  /** Pink over the ground you have run, and pink dashes over what you skipped. Both are lists of [from, to] in metres. */
  mark(run, skipped) {
    const g = this.ink.getContext('2d'), {u} = this; g.clearRect(0, 0, this.ink.width, this.ink.height); g.lineJoin = g.lineCap = 'round'
    for (const [list, dash] of [[skipped, true], [run, false]]) for (const [a, b] of list) { g.beginPath(); for (let m = a; ; m = Math.min(b, m + 12)) { const [x, y] = this.at(...onLap(m)); m === a ? g.moveTo(x * u, y * u) : g.lineTo(x * u, y * u); if (m >= b) break } g.setLineDash(dash ? [.1, 7.500 * u] : []); g.strokeStyle = PINK; g.lineWidth = (dash ? 3.6 : 5) * u; g.stroke() } g.setLineDash([])
  }
  /** A place on the trail, or `off` dots to the outside of it. */
  beside(metres, off = 0) { let [x, y] = this.at(...onLap(metres)); if (off) { const [a, b] = this.at(...onLap(metres - 40)), [c, d] = this.at(...onLap(metres + 40)), l = Math.hypot(c - a, d - b) || 1; x -= (d - b) / l * off; y += (c - a) / l * off } return [x, y] }
  pin(metres, node, off = 0) { const [x, y] = this.beside(metres, off); node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; this.top.append(node); return node }
}

const OUT = 21 // how far off the trail the numbers stand
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, undo = v => v < .5 ? Math.sqrt(v / 2) : 1 - Math.sqrt((1 - v) / 2)
export class Card {
  constructor(root, calm) { this.root = root; this.calm = calm; this.chart = new Chart(root.querySelector('.chart')); this.parts = []; const $ = c => root.querySelector(c); this.name = $('h2'); this.hop = $('.hop'); this.line = $('.line'); this.km = $('.far'); this.time = $('.when'); this.ahead = $('.ahead'); this.bar = $('.bar i'); this.doing = $('.bar span'); this.dot = el('dot'); root.addEventListener('click', () => this.hurry()) }
  /** Lays the map out for this screen: a heading above it and the distance below, or both to its left when the screen is wide. */
  lay() { const wide = innerWidth > innerHeight * 1.05, tight = innerHeight < 700; this.root.classList.toggle('wide', wide); const pad = this.root.querySelector('.head').offsetHeight, foot = this.root.querySelector('.foot').offsetHeight; this.chart.fit(wide ? [Math.min(innerWidth * .46, 460), 30, 34, tight ? 26 : 44] : [30, pad + 14, 30, foot + (tight ? 32 : 24)]) }
  async open({name, line, ahead = '', from, to, run, skipped}) {
    this.name.textContent = name; this.hop.textContent = Math.abs(to - from) < 30 ? '' : to > from ? `Hopping ${km(to - from)} on, to` : `Hopping back ${km(from - to)}, to`; this.ahead.textContent = ahead; this.told(0, ''); this.root.classList.remove('late'); this.line.textContent = line; this.from = from; this.to = to; this.root.hidden = false; this.root.classList.remove('off'); this.count(0); this.lay(); this.chart.mark(run, skipped); this.chart.top.textContent = ''
    for (const s of stops) { const p = el('post'); p.textContent = s.i + 1; if (s.name === name) p.classList.add('on'); this.chart.pin(s.lap + s.start + (s.end - s.start) * .5, p, OUT) }
    this.chart.pin(from, this.dot); await new Promise(r => setTimeout(r, this.calm ? 30 : 300))
  }
  /** How much of the next stretch has been built. What is being built only shows if the pen gets there first. */
  told(f, text) { this.bar.style.transform = `scaleX(${clamp(f)})`; this.doing.textContent = text }
  count(t) { const m = lerp(this.from, this.to, t); figures(this.km, km(m)); figures(this.time, clock(m)) }
  /** Draws the way to the next stretch. Resolves when the pen gets there. */
  draw(ms) {
    const {from, to, chart} = this, far = Math.abs(to - from), back = to < from, n = Math.round(clamp(far * chart.k / 7, 4, 90)), at = i => chart.at(...onLap(lerp(from, to, i / n))); this.parts = []
    if (this.calm) { this.count(1); chart.pin(to, this.dot); if (!back) chart.mark([], [[from, to]]); this.root.classList.add('late'); return Promise.resolve() }
    if (!back) for (let i = 0; i < n; i++) { // each dash grows from nothing in its turn
      const [x, y] = at(i), [a, b] = at(i + 1), d = el('dash'), l = Math.hypot(a - x, b - y); d.style.width = Math.max(4, l * .56) + 'px'; chart.top.insertBefore(d, this.dot); const place = `translate(${x}px,${y}px) rotate(${Math.atan2(b - y, a - x)}rad)`
      this.parts.push(d.animate([{transform: place + ' scaleX(0)', opacity: 0}, {transform: place + ' scaleX(.3)', opacity: 1, offset: .3}, {transform: place + ' scaleX(1)', opacity: 1}], {delay: undo(i / n) * ms, duration: Math.max(60, (undo((i + 1) / n) - undo(i / n)) * ms), fill: 'both'}))
    }
    const go = this.dot.animate(Array.from({length: n + 1}, (_, i) => { const [x, y] = at(i); return {transform: `translate(${x}px,${y}px)`, offset: undo(i / n)} }), {duration: ms, fill: 'both'}); this.parts.push(go); this.go = go
    const tick = () => { if (this.go !== go) return; const t = clamp((go.currentTime ?? 0) / ms, 0, 1); this.count(ease(t)); if (t < 1) requestAnimationFrame(tick) }; tick(); return go.finished.catch(() => {}).then(() => { this.root.classList.add('late') })
  }
  hurry() { for (const a of this.parts) if (a.playState === 'running') a.playbackRate = 3 }
  async close() { this.go = null; this.count(1); this.root.classList.add('off'); await new Promise(r => setTimeout(r, this.calm ? 30 : 480)); this.root.hidden = true; for (const a of this.parts) a.cancel(); this.parts = []; this.chart.top.textContent = '' }
}
