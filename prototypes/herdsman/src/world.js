// The ground on the page's side. It rolls along with you: tiles ahead are fetched, made ready in the worker and laid into five pictures for the
// graphics chip, and the ones far behind are let go. The pictures repeat every SIZE metres, so a tile always has the same place in them.
import * as THREE from 'three'
import {COLS, COVER, ROWS, SIZE, SPAN, T, X0, Z0, clamp, exists, put, random, take, tile as stored} from './place.js'
import work from './worker.text.js'
export * from './place.js'

const AROUND = SIZE / T, SHIFT = Z0 / T & AROUND - 1, KINDS = {place: T, land: T, sun: T, kind: T, cover: COVER}, BLANK = {place: [255, 0, 255, 0], land: [16, 0, 255, 255], sun: [255, 255, 255, 0], kind: [0, 0, 255, 0], cover: [0, 0, 0, 0]}
/** The five pictures: see COMMON in src/light.js for what is in them. */
export const maps = {}
for (const k in KINDS) { const n = KINDS[k] * AROUND, t = maps[k] = new THREE.DataTexture(new Uint8Array(n * n * 4), n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true }
const pieces = {}, corner = new THREE.Vector2()
/** The tile that each place in the pictures shows. -1 is nothing yet. */
const shown = new Int32Array(AROUND * AROUND).fill(-1), slot = (i, j) => (j + SHIFT & AROUND - 1) * AROUND + (i & AROUND - 1)
function lay(renderer, i, j, pictures) {
  for (const k in KINDS) {
    const w = KINDS[k], p = pieces[k] ??= new THREE.DataTexture(null, w, w, THREE.RGBAFormat); let a = pictures?.[k]; if (!a) { a = new Uint8Array(w * w * 4); for (let q = 0; q < a.length; q++) a[q] = BLANK[k][q & 3] }
    p.image = {data: a, width: w, height: w}; renderer.copyTextureToTexture(p, maps[k], null, corner.set((i & AROUND - 1) * w, (j + SHIFT & AROUND - 1) * w))
  }
}

/** A tile that is here to be shown. Those lent for building on (see `need`) do not count. */
const tile = n => { const t = stored(n); return t?.lent ? undefined : t }
const EDGE = 40, AHEAD = 7, LET_GO = 11 // metres past the middle of a tile before the square moves on, and tiles
/** Things that come and go with the ground, such as plants: {come(tile), go(tile)}. */
export const followers = []
export const ground = {
  ci: 0, cj: 0, files: new Map(), asked: new Set(), here: new Set(), renderer: null, fetch: null, waiting: [], loans: new Map(),
  /** `get(i, j)` gives the text of one file of the world. */
  start(renderer, lap, get) {
    this.renderer = renderer; this.fetch = get; this.ci = this.cj = -99; const w = this.worker = new Worker(URL.createObjectURL(new Blob([work], {type: 'text/javascript'})))
    w.postMessage({lap}); w.onmessage = ({data: t}) => this.made(t); w.onerror = e => console.error('worker', e.message)
  },
  made(t) {
    if (t.lent) { const done = this.loans.get(t.n); if (!stored(t.n)) put(t); if (done) done(); return }
    this.asked.delete(t.n); if (t.lost) { this.files.delete(`${t.n % COLS / SPAN | 0},${(t.n / COLS | 0) / SPAN | 0}`); return }
    put(t); this.here.add(t.n); for (const f of followers) f.come?.(t); for (const w of this.waiting) w()
  },
  /** Call it every frame with where you are and which way you move, in metres a second. `most` is how many tiles may go to the chip now.
   *  A tile keeps its pictures as long as it is here, for it is laid again when you turn back. */
  roll(x, z, vx = 0, vz = 0, most = 1) {
    const u = (x - X0) / T, v = (z - Z0) / T; if (Math.abs(u - this.ci) * T > EDGE) this.ci = Math.round(u); if (Math.abs(v - this.cj) * T > EDGE) this.cj = Math.round(v)
    const half = AROUND / 2, l = Math.hypot(vx, vz), fx = l ? vx / l : 0, fz = l ? vz / l : 0, want = []; let missing = 0, laid = 0
    for (let j = this.cj - AHEAD; j < this.cj + AHEAD; j++) for (let i = this.ci - AHEAD; i < this.ci + AHEAD; i++) {
      const inside = i >= this.ci - half && i < this.ci + half && j >= this.cj - half && j < this.cj + half, dx = i + .5 - u, dz = j + .5 - v; if (!inside && dx * fx + dz * fz < 2) continue
      want.push([i, j, Math.hypot(dx, dz) - (dx * fx + dz * fz) * .4, inside])
    }
    want.sort((a, b) => a[2] - b[2])
    for (const [i, j, , inside] of want) {
      const n = j * COLS + i, real = exists(i, j), t = real ? tile(n) : null
      if (inside && shown[slot(i, j)] !== n + 1e5 * !real) { if (real && !t) missing++; else if (laid < most) { lay(this.renderer, i, j, t?.pictures); shown[slot(i, j)] = n + 1e5 * !real; laid++ } else missing++ }
      if (!real || t || this.asked.has(n)) continue
      const ri = i / SPAN | 0, rj = j / SPAN | 0, key = `${ri},${rj}`, f = this.files.get(key)
      if (!f) { this.files.set(key, 'coming'); Promise.resolve(this.fetch(ri, rj)).then(text => { this.worker.postMessage({region: [ri, rj], text}); this.files.set(key, 'here') }).catch(e => { console.warn('no ground for', key, e.message); setTimeout(() => this.files.delete(key), 1500) }) }
      else if (f === 'here' && this.asked.size < 6) { this.asked.add(n); this.worker.postMessage({tile: n}) }
    }
    if (this.here.size > 230) for (const n of this.here) { const i = n % COLS, j = n / COLS | 0; if (Math.max(Math.abs(i - this.ci), Math.abs(j - this.cj)) > LET_GO) { const t = tile(n); for (const f of followers) f.go?.(t); take(n); this.here.delete(n) } }
    return missing
  },
  /**
   * Has the ground ready to be measured in a box that is not on screen, for whatever stands there: heights, water, paths, but no pictures and no plants.
   * Everything is built once at the start, wherever it stands. `free` gives it all back.
   */
  async need(x0, z0, x1, z1) {
    const i0 = clamp(Math.floor((x0 - X0) / T), 0, COLS - 1), i1 = clamp(Math.floor((x1 - X0) / T), 0, COLS - 1), j0 = clamp(Math.floor((z0 - Z0) / T), 0, ROWS - 1), j1 = clamp(Math.floor((z1 - Z0) / T), 0, ROWS - 1), files = new Map()
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (exists(i, j) && !stored(j * COLS + i)) { const key = `${i / SPAN | 0},${j / SPAN | 0}`; files.has(key) || files.set(key, []); files.get(key).push(j * COLS + i) }
    await Promise.all([...files].map(async ([key, list]) => {
      const at = key.split(',').map(Number), text = await this.fetch(...at), all = Promise.all(list.map(n => new Promise(r => { const was = this.loans.get(n); this.loans.set(n, () => { was?.(); this.loans.delete(n); r() }) }))); this.worker.postMessage({lend: list, region: at, text}); await all
    }))
  },
  free() { for (let n = 0; n < COLS * ROWS; n++) if (stored(n)?.lent) take(n) },
  /** Brings in everything round a place before it is shown. */
  async settle(x, z, tell = () => {}) { let most = 0; for (;;) { const left = this.roll(x, z, 0, 0, 16); most = Math.max(most, left); tell(most ? 1 - left / most : 1); if (!left) return; await new Promise(r => { const t = setTimeout(r, 30); this.waiting = [() => { clearTimeout(t); r() }] }) } }
}
