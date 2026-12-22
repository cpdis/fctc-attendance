// Foliage drawn once at load. Four cells: paperbark needles, gum leaves, dead twigs, reeds.
import * as THREE from 'three'
import {clamp, random, lerp, smooth, noise} from './world.js'

export function atlas(size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size * 2
  const g = c.getContext('2d'), R = random(77)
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
  const pads = (x, y, f = 105) => clamp(.80 + 1.9 * (noise(x / f, (y + 34) / f) - noise(x / f, (y - 34) / f)) + .55 * (noise(x / 210 + 9, y / 210) - .5), .34, 1.42)
  // Paperbark: soft, narrow leaves about 3 cm long, packed around fine twigs.
  cell(0, 0, () => {
    for (let layer = 0; layer < 3; layer++) for (let n = 0; n < 13; n++) {
      const a = -Math.PI / 2 + (R() - .5) * 2.6, pts = twig(512 + (R() - .5) * 90, 960 - R() * 120, a, 420 + R() * 440, 4.5 - layer, [92, 74, 58])
      for (const [x, y, d] of pts.slice(2)) if (R() < .72) for (let k = 0; k < 11; k++) {
        const e = d + (R() - .5) * 2.7, l = 24 + R() * 30, shade = .42 + layer * .24 + R() * .26, b = mixc([74, 88, 60], [132, 138, 92], R() * R())
        g.strokeStyle = rgb(b, shade); g.lineWidth = 3.4 + R() * 2.2; const px = x + (R() - .5) * 52, py = y + (R() - .5) * 52; g.strokeStyle = rgb(b, shade * pads(px, py))
        g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(e) * l * .5, py + Math.sin(e) * l * .5 + 3, px + Math.cos(e + .2) * l, py + Math.sin(e + .2) * l); g.stroke()
      }
    }
  })
  // Flooded gum: hanging sickle leaves, 8 to 12 cm.
  cell(1, 0, () => {
    // One stem through the middle, and drooping twigs off it at every height, so the outline is ragged and has holes in it.
    const stem = twig(512, 1000, -Math.PI / 2, 900, 6, [104, 72, 56])
    for (let layer = 0; layer < 3; layer++) for (let n = 0; n < 15; n++) {
      const [x0, y0] = stem[1 + Math.floor(R() * 8.99)], up = (1000 - y0) / 900, pts = twig(x0, y0, -Math.PI / 2 + (R() < .5 ? -1 : 1) * (.35 + R() * 1.25), (170 + R() * 330) * (1.15 - up * .55), 4 - layer, [104, 72, 56])
      for (const [x, y] of pts.slice(2)) for (let k = 0; k < 2; k++) {
        const e = Math.PI / 2 + (R() - .5) * 1.5, l = 66 + R() * 54, w = 8 + R() * 6, b = mixc([74, 92, 62], [138, 142, 92], R() * R()), sh = (.45 + layer * .25 + R() * .2) * pads(x, y, 130)
        g.save(); g.translate(x + (R() - .5) * 60, y + (R() - .5) * 50); g.rotate(e); g.fillStyle = rgb(b, sh)
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .4, -w * 1.2, l, 8); g.quadraticCurveTo(l * .4, w, 0, 0); g.fill()
        g.strokeStyle = rgb(b, sh * 1.3); g.lineWidth = 1.6; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(l * .45, 1, l - 6, 7); g.stroke(); g.restore()
      }
    }
  })
  // Bare twigs hold on for years below the living canopy.
  cell(0, 1, () => {
    const grow = (x, y, a, l, w, d) => { const pts = twig(x, y, a, l, w, mixc([84, 62, 48], [150, 126, 104], R())); if (d) for (let i = 2; i < 10; i += 1) if (R() < .72) grow(pts[i][0], pts[i][1], pts[i][2] + (R() < .5 ? -1 : 1) * (.4 + R() * .7), l * (.3 + R() * .3), w * .6, d - 1) }
    for (let i = 0; i < 7; i++) grow(512 + (R() - .5) * 120, 1000, -Math.PI / 2 + (R() - .5) * 2.1, 560 + R() * 330, 6, 2)
  })
  // Bulrushes, close and tall, some bent over. Their colour is laid on where they stand, so here they are only light and dark.
  cell(1, 1, () => {
    const N = 300; for (let i = 0; i < N; i++) {
      const back = i / N, x = 26 + R() * 972, h = (560 + R() * 430) * (1 - .12 * back), lean = (R() - .5) * 190, w = 5 + R() * 7, sh = .34 + back * .62 + (R() - .5) * .18, b = mixc([150, 138, 120], [150, 150, 118], R())
      const q = g.createLinearGradient(0, 1024, 0, 1024 - h); q.addColorStop(0, rgb(b, sh * .38)); q.addColorStop(.55, rgb(b, sh * .95)); q.addColorStop(1, rgb(b, sh * 1.25)); g.fillStyle = q
      const bent = R() < .16, tx = x + lean + (bent ? (lean < 0 ? -1 : 1) * 70 : 0), ty = 1024 - h * (bent ? .72 : 1), mx = x + lean * .25, my = 1024 - h * (bent ? .92 : .6)
      g.beginPath(); g.moveTo(x - w / 2, 1024); g.quadraticCurveTo(mx - w * .5, my, tx, ty); g.quadraticCurveTo(mx + w * .5, my, x + w / 2, 1024); g.fill()
      if (R() < .07) { g.fillStyle = rgb([92, 64, 46], sh); g.beginPath(); g.ellipse(x + lean * .9, 1024 - h * .95, 9, 44, lean / 900, 0, 7); g.fill() }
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
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), n, n, THREE.RGBAFormat); t.userData.cut = cut; t.userData.solid = [6 / n, (y0 + 2) / n, (P - 4) / n]
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true
  return t
}
