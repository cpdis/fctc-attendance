// Pictures that are painted once, at the start: leaves, grass from above and from the side, litter, and the trail. Nothing here knows of the graphics
// chip or of the page, so src/painter.js can paint them beside it while the rest of the lake goes up.
import {clamp, lerp, noise, random, smooth} from './place.js'

const TILE = 1.28
const sheet = (w, h, round) => { const c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), {width: w, height: h}) : new OffscreenCanvas(w, h), g = c.getContext('2d', {willReadFrequently: true}); if (round) g.lineCap = 'round'; return g }
const read = g => { const {width: w, height: h} = g.canvas; return {px: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer), w, h} }
const ink = (r, g, b) => `rgba(${Math.round(clamp(Math.sqrt(Math.max(0, r))) * 255)},${Math.round(clamp(g) * 255)},${Math.round(clamp(b) * 255)},1)`

/** Four cells: paperbark needles, gum leaves, dead twigs, reeds. */
export function leaves(size) {
  const g = sheet(size * 2, size * 2), c = g.canvas, R = random(77)
  const cell = (i, j, draw) => { g.save(); g.beginPath(); g.rect(i * size, j * size, size, size); g.clip(); g.translate(i * size, j * size); g.scale(size / 1024, size / 1024); g.lineCap = 'round'; draw(); g.restore() }
  const rgb = (a, k = 1) => `rgb(${a.map(v => Math.round(Math.min(255, v * k))).join()})`
  const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
  function twig(x, y, a, len, w, col) { // returns points along a drooping twig
    const pts = [[x, y, a]]
    g.strokeStyle = rgb(col); g.lineWidth = w; g.beginPath(); g.moveTo(x, y)
    for (let i = 0; i < 9; i++) { a += (R() - .5) * .34; x += Math.cos(a) * len / 9; y += Math.sin(a) * len / 9; g.lineTo(x, y); pts.push([x, y, a]) }
    g.stroke(); return pts
  }
  // Foliage hangs in pads a hand or two across, each light on top and dark beneath. This is what still shows once the leaves themselves are too small to see.
  const pads = (x, y, f = 120) => clamp(.90 + 1.25 * (noise(x / f, (y + 34) / f) - noise(x / f, (y - 34) / f)) + .45 * (noise(x / 210 + 9, y / 210) - .5), .50, 1.34)
  const wood = [98, 78, 62]
  // Paperbark: twigs that fork, bare below, and at the end of each a foxtail of soft narrow leaves some 2 cm long that all lean forward along it.
  cell(0, 0, () => {
    const foxtail = (pts, from, tone) => {
      const own = mixc([76, 90, 58], [120, 128, 82], R())
      for (let i = from; i < pts.length; i++) for (let u = 0; u < 4; u++) {
        const o = pts[i], q = pts[Math.max(0, i - 1)], f = u / 5, px = lerp(q[0], o[0], f), py = lerp(q[1], o[1], f), t = (i - from + f) / (pts.length - from), young = t > .8
        for (const side of [-1, 1]) for (let k = 0; k < 2; k++) { if (R() < .42) continue
          const e = o[2] + side * (.12 + R() * 1.15), l = (14 + R() * 24) * (1.1 - .35 * t), dx = Math.cos(e), dy = Math.sin(e), up = -dy, c = young ? mixc(own, [142, 150, 94], .45) : own
          g.strokeStyle = rgb(c, tone * pads(px, py) * (1 + .24 * up) * (.88 + R() * .24)); g.lineWidth = 1.9 + R() * 1.1; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + dx * l * .5 + (R() - .5) * 6, py + dy * l * .5 + (R() - .5) * 6, px + dx * l + Math.cos(o[2]) * 4, py + dy * l + Math.sin(o[2]) * 4); g.stroke()
        }
      }
    }
    for (let layer = 0; layer < 3; layer++) for (let n = 0; n < 2 + (layer > 0); n++) {
      const tone = [.62, .82, .99][layer], main = twig(512 + (R() - .5) * 70, 985, -Math.PI / 2 + (n - (layer > 0 ? 1 : .5)) * .62 + (R() - .5) * .3, 640 + R() * 220, 6 - layer, wood); foxtail(main, 6, tone)
      for (let k = 0; k < 9; k++) {
        if (R() < .2) continue; const f = .16 + .8 * k / 9, i = Math.min(8, Math.floor(f * 9.99)), side = k % 2 ? 1 : -1, [x, y, d] = main[i], a = twig(x, y, d + side * (.55 + R() * .5), (330 - 190 * f) * (.75 + R() * .5), 3.4, wood); foxtail(a, 4, tone * (.82 + R() * .3))
        for (let j = 0; j < 2; j++) { const [u, v, w] = a[3 + j * 3], b = twig(u, v, w + (j ? 1 : -1) * (.5 + R() * .4), 80 + R() * 80, 2.4, wood); foxtail(b, 2, tone * (.82 + R() * .3)) }
      }
    }
  })
  // Flooded gum: sickle leaves of 7 to 11 cm that hang in bunches from the ends of drooping twigs.
  cell(1, 0, () => {
    const leaf = (x, y, e, l, w, b, sh) => { // each half of it at its own tilt to the sky
      const s = R() < .5 ? 1 : -1, sweep = w * .55 * s; g.save(); g.translate(x, y); g.rotate(e)
      for (const h of [-1, 1]) { g.fillStyle = rgb(b, sh * (h * s > 0 ? 1.14 : .84)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .36, h * w * .95 + sweep, l, sweep * 1.4); g.quadraticCurveTo(l * .5, sweep * .95, 0, 0); g.fill() }
      g.strokeStyle = rgb(b, sh * 1.3); g.lineWidth = 1.5; g.beginPath(); g.moveTo(2, 0); g.quadraticCurveTo(l * .5, sweep * .95, l * .92, sweep * 1.3); g.stroke(); g.restore()
    }
    // One drooping spray: side twigs of every length and angle, twigs on those, and leaves one by one along them, each on its own stalk, hanging as the weight takes it.
    const stem = twig(512 + (R() - .5) * 40, 1000, -Math.PI / 2, 860, 7, [104, 78, 62]), from = (pts, f) => { const i = Math.min(pts.length - 2, Math.floor(f * (pts.length - 1))), t = f * (pts.length - 1) - i; return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t), pts[i][2]] }
    const bend = (x, y, a, len, w, sag, sh) => { const pts = [[x, y, a]]; g.strokeStyle = rgb([112, 82, 62], sh); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 8; i++) { a += Math.cos(a) * sag * (.6 + R() * .8) + (R() - .5) * .22; x += Math.cos(a) * len / 8; y += Math.sin(a) * len / 8; g.lineTo(x, y); pts.push([x, y, a]) } g.stroke(); return pts }
    const hang = (pts, n, own, tone) => { for (let k = 0; k < n; k++) { const [u, v] = from(pts, .16 + .84 * (k + R()) / n), e = Math.PI / 2 + (R() - .5) * (R() < .3 ? 2.5 : 1.3), p = 10 + R() * 14, x = u + Math.cos(e) * p, y = v + Math.sin(e) * p; g.strokeStyle = rgb([118, 104, 62], tone); g.lineWidth = 1.8; g.beginPath(); g.moveTo(u, v); g.lineTo(x, y); g.stroke(); leaf(x, y, e + (R() - .5) * .3, 74 + R() * 66, 9.5 + R() * 7, own, tone * pads(u, v + 40, 140) * (.88 + R() * .24) * (R() < .10 ? 1.35 : 1)) } }
    for (let n = 0; n < 20; n++) {
      const back = n / 20, f = .06 + R() * .94, [x, y] = from(stem, f), side = R() < .5 ? 1 : -1, tone = .62 + .40 * back, own = mixc([76, 92, 64], [124, 131, 88], R())
      const twigs = bend(x, y, -Math.PI / 2 + side * (.25 + R() * 1.25), (170 + R() * 330) * (1.12 - .5 * f), 4, .05 + R() * .16, tone); hang(twigs, 5, own, tone)
      for (let k = 0; k < 3; k++) { const [u, v, a] = from(twigs, .3 + R() * .68), t = bend(u, v, a + (R() < .5 ? 1 : -1) * (.35 + R() * .8), 80 + R() * 130, 2.6, .10 + R() * .16, tone); hang(t, 6, own, tone) }
    }
  })
  // Bare twigs hold on for years below the living canopy.
  cell(0, 1, () => {
    const grow = (x, y, a, l, w, d) => { const pts = twig(x, y, a, l, w, mixc([84, 62, 48], [150, 126, 104], R())); if (d) for (let i = 2; i < 10; i += 1) if (R() < .72) grow(pts[i][0], pts[i][1], pts[i][2] + (R() < .5 ? -1 : 1) * (.4 + R() * .7), l * (.3 + R() * .3), w * .6, d - 1) }
    for (let i = 0; i < 3; i++) grow(512 + (R() - .5) * 60, 1000, -Math.PI / 2 + (i - 1) * .42 + (R() - .5) * .5, 520 + R() * 370, 9 - i, 2)
  })
  // Bulrushes, close and tall, some bent over. Their colour is laid on where they stand, so here they are only light and dark.
  cell(1, 1, () => {
    const N = 300; for (let i = 0; i < N; i++) {
      const back = i / N, x = 26 + R() * 972, h = (560 + R() * 430) * (1 - .12 * back), lean = (R() - .5) * 190, w = 5 + R() * 7, sh = .34 + back * .62 + (R() - .5) * .18, b = mixc([150, 138, 120], [150, 150, 118], R())
      const q = g.createLinearGradient(0, 1024, 0, 1024 - h); q.addColorStop(0, rgb(b, sh * .56)); q.addColorStop(.37 + .36 * R(), rgb(b, sh * .95)); q.addColorStop(1, rgb(b, sh * 1.25)); g.fillStyle = q
      const bent = R() < .16, tx = x + lean + (bent ? (lean < 0 ? -1 : 1) * 70 : 0), ty = 1024 - h * (bent ? .72 : 1), mx = x + lean * .25, my = 1024 - h * (bent ? .92 : .6)
      g.beginPath(); g.moveTo(x - w / 2, 1024); g.quadraticCurveTo(mx - w * .5, my, tx, ty); g.quadraticCurveTo(mx + w * .5, my, x + w / 2, 1024); g.fill()
      if (R() < .07) { g.strokeStyle = rgb([124, 88, 62], sh); g.lineWidth = 11; const u = x + lean * .9, v = 1024 - h * .95, k = lean / 900; g.beginPath(); g.moveTo(u + k * 34, v - 34); g.lineTo(u - k * 34, v + 34); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(u, v); g.lineTo(u + k * 74, v - 74); g.stroke() }
    }
  })
  // Fill the gaps with a leafy average so smaller mip levels do not pick up black fringes.
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, n = c.width
  for (let q = 0; q < 4; q++) {
    const x0 = (q % 2) * size, y0 = (q >> 1) * size; let s = [0, 0, 0], w = 0
    for (let y = 0; y < size; y += 3) for (let x = 0; x < size; x += 3) { const k = ((y + y0) * n + x + x0) * 4; if (d[k + 3] > 200) { s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; w++ } }
    s = s.map(v => v / Math.max(1, w))
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = ((y + y0) * n + x + x0) * 4; if (q < 2) { const e = Math.min(x, y, size - x, size - y) / size; if (e < .22) d[k + 3] *= smooth(.01, .15, e + (noise(x * 22 / size + q * 40, y * 22 / size) - .5) * .12) } const a = d[k + 3] / 255; if (a < 1) for (let i = 0; i < 3; i++) d[k + i] = a > .02 ? lerp(s[i], d[k + i], a) : s[i] }
  }
  // How wide each spray is at a few heights, so that a card can be cut to it. Most of the cost of a tree is painting nothing.
  const BANDS = 3, cut = [0, 1, 2].map(q => {
    const x0 = (q % 2) * size, y0 = (q >> 1) * size, lo = Array(BANDS).fill(size), hi = Array(BANDS).fill(0); let top = size, foot = 0
    const solid = (x, y) => d[((y + y0) * n + x + x0) * 4 + 3] > 70
    for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) if (solid(x, y)) { top = Math.min(top, y); foot = Math.max(foot, y) }
    for (let y = top; y <= foot; y += 2) { const b = Math.min(BANDS - 1, Math.floor((y - top) / (foot - top + 1) * BANDS)); for (let x = 0; x < size; x += 2) if (solid(x, y)) { lo[b] = Math.min(lo[b], x); hi[b] = Math.max(hi[b], x) } }
    return Array.from({length: BANDS + 1}, (_, i) => { const a = Math.max(0, i - 1), b = Math.min(BANDS - 1, i), P = .012; return {v: Math.min(.996, Math.max(.004, (top + (foot - top) * i / BANDS) / size + (i ? i === BANDS ? P : 0 : -P))), a: Math.max(.006, Math.min(lo[a], lo[b]) / size - P), b: Math.min(.994, Math.max(hi[a], hi[b]) / size + P)} })
  })
  // A small closed patch of leaves in a corner, for the inside of dense crowns. The cards are cut clear of it, or it would show on them as a dark tile.
  cut[0][BANDS].a = Math.max(cut[0][BANDS].a, .15)
  const P = Math.round(size * .085), y0 = size - P - 4; { let s = [0, 0, 0], w = 0; for (let y = 0; y < size; y += 5) for (let x = 0; x < size; x += 5) { const k = (y * n + x) * 4; if (d[k + 3] > 200) { for (let i = 0; i < 3; i++) s[i] += d[k + i]; w++ } } for (let y = -6; y < P + 4; y++) for (let x = 0; x < P + 10; x++) { const k = ((y + y0) * n + x) * 4, f = .75 + .9 * noise(x * .22, y * .22) * noise(x * .07 + 5, y * .07); for (let i = 0; i < 3; i++) d[k + i] = Math.min(255, s[i] / w * f); d[k + 3] = 255 } }
  return {px: new Uint8Array(d.buffer), w: n, h: n, cut, solid: [6 / n, (y0 + 2) / n, (P - 4) / n]}
}

/** One square of bark litter, 2.6 m wide, painted once: strips of paperbark and gum leaves lying over the litter photograph. */
const FLOOR = 2.6
export function floor(photo, size = 1024) {
  const g = sheet(size, size), R = random(61), m = size / FLOOR, times = 2
  for (let j = 0; j < times; j++) for (let i = 0; i < times; i++) g.drawImage(photo, i * size / times, j * size / times, size / times, size / times)
  const im = g.getImageData(0, 0, size, size), d = im.data; for (let k = 0; k < d.length; k += 4) { let q = [0, 1, 2].map(i => (d[k + i] / 255) ** 2); const l = (q[0] + q[1] + q[2]) / 3; q = q.map((v, i) => (l + (v - l) * .8) * [2.45, 2.7, 3][i] * .82); for (let i = 0; i < 3; i++) d[k + i] = Math.min(255, Math.sqrt(q[i]) * 255) } g.putImageData(im, 0, 0)
  const css = (q, k = 1, a = 1) => `rgba(${q.map(v => Math.round(Math.min(1, Math.sqrt(Math.max(0, v * k))) * 255)).join()},${a})`, mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
  const strip = (x, y, a, L, W, bend, col, papery) => { // tapered and curled, darker beneath
    const wrap = Math.max(L, W) + 6; for (const ox of [0, size]) for (const oy of [0, size]) {
      const X = x - ox * Math.sign(x - size / 2) * 1, Y = y - oy * Math.sign(y - size / 2) * 1; if (X < -wrap || Y < -wrap || X > size + wrap || Y > size + wrap) continue
      g.save(); g.translate(X, Y); g.rotate(a); const path = o => { g.beginPath(); g.moveTo(-L / 2, o); g.quadraticCurveTo(0, bend - W + o, L / 2, o); g.quadraticCurveTo(0, bend + W + o, -L / 2, o); g.closePath() }
      g.fillStyle = 'rgba(12,9,6,.42)'; path(W * .35 + 1.4); g.fill(); g.fillStyle = css(col); path(0); g.fill()
      g.strokeStyle = css(col, papery ? 1.35 : 1.7, .55); g.lineWidth = Math.max(.7, W * .22); g.beginPath(); g.moveTo(-L * .42, -W * .1); g.quadraticCurveTo(0, bend - W * .45, L * .42, -W * .1); g.stroke()
      g.restore()
    }
  }
  for (let i = 0; i < 1500; i++) { const old = R() < .55, t = R(); if (old) strip(R() * size, R() * size, R() * 6.283, m * (.05 + R() * R() * .22), m * (.006 + R() * .012), (R() - .5) * m * .04, mix3([.26, .22, .17], [.50, .45, .38], t), true); else strip(R() * size, R() * size, R() * 6.283, m * (.05 + R() * .08), m * (.004 + R() * .005), (R() - .5) * m * .03, mix3([.13, .085, .055], [.32, .23, .15], t), false) }
  return read(g)
}
/** The crushed limestone of the trail: a coarse and a fine copy of the same photograph laid together, with the clouds taken out of it, so that only the grain is left. */
export function track(photo) {
  const size = 1024, g = sheet(size, size), N = 4; g.drawImage(photo, 0, 0, size, size); g.globalAlpha = .45; g.translate(size * .3, size * .3)
  for (let j = -2; j < N; j++) for (let i = -2; i < N; i++) { g.save(); g.translate(i * size / N, j * size / N); g.transform(0, 1, 1, 0, 0, 0); g.drawImage(photo, 0, 0, size / N, size / N); g.restore() }
  const im = g.getImageData(0, 0, size, size), d = im.data, B = 32, W = size / B, low = new Float32Array(W * W); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) low[(y / B | 0) * W + (x / B | 0)] += d[(y * size + x) * 4 + 1] / (B * B); const mean = low.reduce((s, v) => s + v) / low.length
  const soft = (x, y) => { const u = x / B - .5, v = y / B - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (i, j) => low[(j + W) % W * W + (i + W) % W]; return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b) }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = (y * size + x) * 4, f = lerp(1, mean / soft(x, y), .85), q = [0, 1, 2].map(i => (d[k + i] * f / 255) ** 2), l = (q[0] + q[1] + q[2]) * .33; for (let i = 0; i < 3; i++) d[k + i] = Math.min(255, Math.sqrt(lerp(l, q[i], .4)) * 255) } g.putImageData(im, 0, 0)
  return read(g)
}

/** Grass from above, 1.28 m across. Alpha holds something else that is as fine: the stones in a sealed path, or loose on the ground. */
export function above(size) {
  const g = sheet(size, size, true), R = random(401), m = size / TILE, around = (x, y, r, f) => { for (const a of [0, x < r ? size : x > size - r ? -size : 0]) for (const b of [0, y < r ? size : y > size - r ? -size : 0]) { f(x + a, y + b); if (!b) break } }
  g.fillStyle = ink(.10, .8, .05); g.fillRect(0, 0, size, size)
  // Thatch at the bottom, then blades, longer and lighter toward the top. They lean in tufts, not each its own way.
  const lay = (n, len, wide, light, dryness, high) => { for (let i = 0; i < n; i++) {
    const x = R() * size, y = R() * size, a = Math.sin(x / size * 12.566 + 1) * 1.6 + Math.cos(y / size * 12.566) * 1.9 + (R() - .5) * 4.4, l = m * len * (.5 + R()), bend = (R() - .5) * l * .3, sh = light * (.55 + R() * .9), dx = Math.cos(a) * l, dy = Math.sin(a) * l, w = m * wide * (.7 + R() * .6), q = dryness(R())
    around(x, y, l + 4, (x, y) => { g.lineWidth = w; g.strokeStyle = ink(sh, q, high); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * .5 - dy / l * bend, y + dy * .5 + dx / l * bend, x + dx, y + dy); g.stroke(); if (w > 2 && sh > .4) { g.lineWidth = w * .35; g.strokeStyle = ink(sh * 1.5, q, high + .05); g.stroke() } })
  } }
  lay(7600, .026, .0024, .22, v => .55 + v * .45, .18); lay(9000, .024, .0027, .36, v => v, .42); lay(8000, .027, .0029, .60, v => v * .95, .66); lay(3600, .031, .0031, .92, v => v * .9, .9)
  const px = new Uint8Array(g.getImageData(0, 0, size, size).data.buffer)
  // Light and dark are evened out, so the average is known and the far grass comes out the colour it should.
  let s = 0; for (let i = 0; i < px.length; i += 4) s += (px[i] / 255) ** 2; s = Math.sqrt(.5 / (s / (size * size))); for (let i = 0; i < px.length; i += 4) px[i] = Math.min(255, px[i] * s)
  // Stones of 4 to 12 mm, each its own shade, with dark binder between them.
  const near = new Float32Array(size * size).fill(9), tone = new Uint8Array(size * size)
  for (let i = 0; i < 26000; i++) { const r = m * (.0020 + R() * R() * .0042), x = R() * size, y = R() * size, v = 70 + R() * 185, e = .7 + R() * .6; for (let b = Math.floor(-r); b <= r; b++) for (let a = Math.floor(-r); a <= r; a++) { const q = Math.hypot(a * e, b / e) / r, k = ((y + b + size) % size | 0) * size + ((x + a + size) % size | 0); if (q < 1 && q < near[k]) { near[k] = q; tone[k] = v * (1.08 - .5 * q * q) } } }
  for (let i = 0; i < near.length; i++) px[i * 4 + 3] = near[i] > 1 ? 34 : Math.min(255, tone[i])
  return {px, w: size, h: size}
}
/** A strip of grass from the side, `long` metres of it to a repeat. Every card shows some other part. */
function strip(w, h, long, seed, root, paint) {
  const g = sheet(w, h, true), R = random(seed), m = w / long
  paint((x, tall, lean, wide, light, dryness, curl = 0, seeds = 0) => {
    x *= w; tall *= m; lean *= tall; wide *= m; const top = h - tall, tx = x + lean, ty = top + Math.abs(lean) * .25 + curl * tall, mx = x + lean * .22, my = h - tall * (.62 + curl * .4)
    for (const o of [0, -w, w]) { if (x + o + Math.abs(lean) + wide * 4 < 0 || x + o - Math.abs(lean) - wide * 4 > w) continue
      const q = g.createLinearGradient(0, h, 0, Math.min(ty, h - 4)); q.addColorStop(0, ink(light * root, dryness * .8 + .15, 0)); q.addColorStop(.45, ink(light * .62, dryness, .5)); q.addColorStop(1, ink(light * 1.12, dryness, 1)); g.fillStyle = q
      g.beginPath(); g.moveTo(x + o - wide / 2, h + 1); g.quadraticCurveTo(mx + o - wide * .55, my, tx + o, ty); g.quadraticCurveTo(mx + o + wide * .55, my, x + o + wide / 2, h + 1); g.fill()
      for (let k = 0; k < seeds; k++) { const t = k / seeds, sx = lerp(tx, mx, t * .34) + o, sy = lerp(ty, my, t * .34), s = (k % 2 ? 1 : -1) * wide * (.8 + t); g.strokeStyle = ink(light * (1.15 - .3 * t), .85, 1); g.lineWidth = Math.max(1.2, wide * .5); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + s, sy - wide * 1.6); g.stroke() }
    }
  }, R)
  const im = g.getImageData(0, 0, w, h).data, px = new Uint8Array(im.buffer)
  // Behind the blades lies the average of their row, so nothing dark shows round them when they are small.
  let last = [80, 110, 60], sum = 0, n = 0; for (let y = h - 1; y >= 0; y--) { let s = [0, 0, 0], c = 0; for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; if (px[k + 3] > 150) { for (let i = 0; i < 3; i++) s[i] += px[k + i]; c++; sum += (px[k] / 255) ** 2; n++ } } if (c > 6) last = s.map(v => v / c); for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, a = px[k + 3] / 255; if (a < 1) for (let i = 0; i < 3; i++) px[k + i] = a > .04 ? lerp(last[i], px[k + i], a) : last[i]; if (y < 2) px[k + 3] = 0 } }
  const s = Math.sqrt(.5 / (sum / n)); for (let i = 0; i < px.length; i += 4) px[i] = Math.min(255, px[i] * s)
  return {px, w, h}
}
/** What there is of them: see STRIP in src/turf.js for how high each stands. */
export const strips = {
  lawn: () => strip(1024, 112, 1, 411, .55, (blade, R) => { for (let i = 0; i < 620; i++) { const b = i / 620; blade(R(), .026 + R() * .040 * (1.1 - .4 * b) + (R() < .05 ? .022 : 0), (R() - .5) * 1.5, .0030 + R() * .0022, .35 + b * .6 + R() * .25, R(), R() * .12) } }),
  rough: () => strip(1024, 256, 1.5, 412, .48, (blade, R) => { for (let i = 0; i < 560; i++) { const b = i / 560, t = .10 + R() * .22 * (1.15 - .5 * b); blade(R(), t, (R() - .5) * 1.5, .0036 + R() * .003, .3 + b * .65 + R() * .25, R(), R() * .25, R() < .05 ? 7 : 0) } }),
  long: () => strip(1024, 512, 2, 413, .30, (blade, R) => { for (let i = 0; i < 620; i++) { const b = i / 620, tall = R() < .3, t = tall ? .60 + R() * .32 : (.28 + R() * .42) * (1.15 - .4 * b); blade(R(), t, (R() - .5) * (tall ? .8 : 1.35), .0036 + R() * .0034, .3 + b * .65 + R() * .25, R(), tall ? R() * .10 : R() * .28, tall ? 12 : 0) } for (let i = 0; i < 330; i++) blade(R(), .05 + R() * R() * .30, (R() - .5) * 2.4, .0038 + R() * .003, .55 + R() * .5, R(), R() * .4) })
}

/** All of them, and what each is painted from: how large, and the photographs of litter and sand. */
export const PICTURES = {atlas: q => leaves(q.size), lawn: strips.lawn, rough: strips.rough, long: strips.long, above: q => above(q.size), floor: q => floor(q.litter), track: q => track(q.sand)}
/** The photographs come as they lie in the page: a webp in letters. */
export const photo = text => createImageBitmap(new Blob([Uint8Array.from(atob(text), c => c.charCodeAt(0))], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})
