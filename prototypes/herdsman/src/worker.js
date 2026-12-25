// The worker behind the page. It takes the lake's files apart and makes whatever a tile needs, so that the page itself only has to hand things to the graphics chip.
import * as P from './place.js'
import {sow} from './sow.js'

const {T, SPAN, COLS, ROWS} = P, KEEP = 20, files = new Map() // the files taken apart, the one used last at the end
let list
self.onmessage = ({data: m}) => {
  if (m.lap) { P.setLap(m.lap); list = P.trees(); return }
  if (m.lend) { // only to be measured, for something that is built there: see `need` in src/world.js
    const key = m.region.join(); if (!files.has(key)) { const tiles = P.region(...m.region, m.text); for (const t of tiles.values()) P.put(t); files.set(key, tiles) } const file = files.get(key)
    for (const n of m.lend) { const t = file.get(n), out = {n, lent: true}, send = []; if (t) for (const k in t) { const v = t[k]; if (k !== 'cover') out[k] = ArrayBuffer.isView(v) ? v.slice() : v; if (out[k]?.buffer) send.push(out[k].buffer) } self.postMessage(out, send) } return
  }
  if (m.region) {
    const tiles = P.region(...m.region, m.text); for (const t of tiles.values()) P.put(t); files.set(m.region.join(), tiles)
    while (files.size > KEEP) { const [k, old] = files.entries().next().value; files.delete(k); for (const n of old.keys()) P.take(n) } return
  }
  if (m.tile === undefined) return
  const n = m.tile, i = n % COLS, j = n / COLS | 0, key = [i / SPAN | 0, j / SPAN | 0].join(), file = files.get(key), t = file?.get(n)
  if (!t) { self.postMessage({n, lost: true}); return }
  files.delete(key); files.set(key, file); P.buildCover(t, list)
  const out = {n, i, j, x: t.x, z: t.z}, send = []; for (const k in t) if (ArrayBuffer.isView(t[k])) send.push((out[k] = t[k].slice()).buffer)
  // The same again the way the graphics chip wants it: four numbers to a cell, without the extra row and column.
  const four = (a, b, c, d) => { const o = new Uint8Array(T * T * 4), N = T + 1; for (let y = 0, k = 0; y < T; y++) for (let x = 0; x < T; x++, k += 4) { const q = y * N + x; o[k] = a[q]; o[k + 1] = b[q]; o[k + 2] = c[q]; o[k + 3] = d[q] } send.push(o.buffer); return o }
  const high = t.land.map(y => P.clamp(y / 16) * 255)
  out.pictures = {place: four(t.dist, t.crown, t.wet, t.pool), land: four(t.high, t.low, t.sky, t.sky), sun: four(t.sun0, t.sun1, t.sun2, high), kind: four(t.lawn, t.bed, t.pave, t.cloth), cover: out.cover}
  const sown = sow(t, list); out.sown = sown.what; send.push(...sown.send)
  self.postMessage(out, send)
}
