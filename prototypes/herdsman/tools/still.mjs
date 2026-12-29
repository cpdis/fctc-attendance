// The lake without a picture: all that can be bumped into and all the ground, in plain node, for tools/swarm.mjs and the tests. The parts themselves
// are built, the same code as in the page, with a stand-in for the graphics chip and for every canvas. Takes about ten seconds the first time;
// what comes out is kept in dist/ until a file in src/ or data/ changes.
import {build} from 'esbuild'
import {deserialize, serialize} from 'node:v8'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {basename, dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {threadId} from 'node:worker_threads'
export const at = (...p) => join(dirname(fileURLToPath(import.meta.url)), '..', ...p)

const files = (dir, out = []) => { for (const f of readdirSync(at(dir)).sort()) { const p = `${dir}/${f}`; if (statSync(at(p)).isDirectory()) files(p, out); else if (/\.(js|json|bin|mjs)$/.test(f)) out.push(p) } return out }
const stamp = () => { const h = createHash('sha1'); for (const f of [...files('src'), ...files('data'), 'tools/still.mjs']) h.update(f).update(readFileSync(at(f))); return h.digest('hex').slice(0, 12) }
const ENTRY = `export * as W from './src/world.js'
export * as F from './src/free.js'
export * as D from './src/director.js'
export * as SWIM from './src/swim.js'
export * as DEEP from './src/deep.js'
export * as CITY from './src/city.js'
export * as POOLS from './src/pools.js'
export * as L from './src/lap.js'
export * as BIRDS from './src/creatures.js'
export {Solids} from './src/sets/solids.js'
export {Outlines} from './src/town.js'
export {Forest, forest} from './src/forest.js'
export {town} from './src/town.js'
export {bridge} from './src/bridge.js'
export {hide} from './src/hide.js'
export * as UP from './src/upside.js'
export {Branches} from './src/branches.js'
export {sets} from './src/sets/index.js'
export {along} from './src/sets/along.js'
export {signs} from './src/sign.js'
import * as THREE from 'three'
export {THREE}`
const plain = {name: 'plain', setup(b) {
  b.onResolve({filter: /\w+\.text\.js$/}, a => ({path: a.path, namespace: 'nothing'})); b.onLoad({filter: /.*/, namespace: 'nothing'}, () => ({contents: 'export default ""'}))
  b.onLoad({filter: /src\/(club|asides|textures)\.js$/}, a => ({contents: `export default ${/club/.test(a.path) ? '{"people":[],"day":{"names":[]}}' : '{}'}`}))
  b.onLoad({filter: /src\/story\.js$/}, () => ({contents: 'export const inPerson = false'}))
}}
/** Answers everything with itself, and counts for nothing. */
const hollow = (more = {}) => { const f = function () {}, p = new Proxy(f, {get: (_, k) => k in more ? more[k] : k === Symbol.toPrimitive ? () => 1 : k === 'then' ? undefined : k === Symbol.iterator ? function* () {} : p, apply: () => p, construct: () => p, set: (_, k, v) => { more[k] = v; return true }, has: () => true}); return p }
const canvas = () => { const c = {width: 1, height: 1, style: {}, addEventListener() {}, getContext: () => hollow({canvas: c, measureText: t => ({width: String(t).length * 10}), getImageData: (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4), width: w, height: h}), createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4), width: w, height: h})})}; return c }

/** The program as one file for node, made again only when something in it has changed. */
export async function program() {
  const key = stamp(), out = at('dist', `still-${key}.mjs`); mkdirSync(at('dist'), {recursive: true})
  if (!existsSync(out)) { for (const f of readdirSync(at('dist'))) if (/^still-/.test(f) && !f.includes(key) && Date.now() - (statSync(at('dist', f), {throwIfNoEntry: false})?.mtimeMs ?? 1e15) > 6e5) rmSync(at('dist', f), {force: true}); // several of these may start at once
     const tmp = out + process.pid; await build({stdin: {contents: ENTRY, resolveDir: at()}, bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: tmp, allowOverwrite: true, loader: {'.json': 'text', '.bin': 'binary'}, plugins: [plain], logLevel: 'error'}); renameSync(tmp, out) }
  globalThis.document ??= {createElement: canvas, createElementNS: canvas, baseURI: 'file:///'}; globalThis.devicePixelRatio ??= 1; globalThis.innerWidth ??= 390; globalThis.innerHeight ??= 844
  return {key, M: await import(pathToFileURL(out))}
}
/** One file of the ground, as text. */
export const ground = (i, j) => readFileSync(at('data/world', `r_${i}_${j}.json`), 'utf8')
export const regions = () => readdirSync(at('data/world')).map(f => /^r_(\d+)_(\d+)\.json$/.exec(f)).filter(Boolean).map(m => [+m[1], +m[2]])

/** Builds every part that something can be bumped into, in the order of src/parts.js. */
export async function raise(M) {
  const {W, THREE} = M, all = new Map(), own = (i, j) => { const k = `${i},${j}`; if (!all.has(k)) all.set(k, W.region(i, j, ground(i, j))); return all.get(k) }
  // While it is being built, the page has only the ground that was asked for. The same here, so that everything gets the same height.
  const lend = (i, j) => { const n = j * W.COLS + i; if (W.exists(i, j) && !W.tile(n)) { const t = own(i / W.SPAN | 0, j / W.SPAN | 0).get(n); if (t) W.put(t) } }, cell = (v, o, n) => W.clamp(Math.floor((v - o) / W.T), 0, n - 1)
  W.ground.need = async (x0, z0, x1, z1) => { for (let j = cell(z0, W.Z0, W.ROWS); j <= cell(z1, W.Z0, W.ROWS); j++) for (let i = cell(x0, W.X0, W.COLS); i <= cell(x1, W.X0, W.COLS); i++) lend(i, j) }
  const [sx, sz] = W.trail.at(M.L.START), ci = Math.round((sx - W.X0) / W.T), cj = Math.round((sz - W.Z0) / W.T); for (let j = cj - 4; j < cj + 4; j++) for (let i = ci - 4; i < ci + 4; i++) lend(i, j)
  const renderer = hollow(), cut = Array.from({length: 3}, () => [0, 1, 2, 3].map(i => ({v: .01 + i * .32, a: .1, b: .9}))), tex = new Proxy({atlas: Object.assign(new THREE.Texture(), {userData: {cut, solid: [0, 0, .1]}}), signs: null}, {get: (o, k) => k in o ? o[k] : o[k] = Object.assign(new THREE.Texture(), {image: canvas()})})
  const shadow = {scene: new THREE.Scene(), casters: [], follow() {}, bring() {}}, stage = {renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), tex, shadow, shade: shadow.scene, mirror: 1, quality: 1, step: async () => {}, W, U: {}, targets: [], lamps: [], signs: []}
  for (const name of ['forest', 'town', 'bridge', 'hide', 'sets', 'along', 'signs']) { const part = stage[name] = await M[name](stage) ?? {}; if (part.targets) stage.targets.push(...part.targets) }
  stage.forest.pack(); for (const tiles of all.values()) for (const n of tiles.keys()) W.take(n)
  return stage
}

const PARTS = ['town', 'forest', 'bridge', 'hide', 'sets', 'signs', 'along'] // as main.js asks them
/** What is left of the parts once the drawing is taken away: outlines, lines, dots and trunks. */
const strip = stage => ({
  town: {p: stage.town.walls.p, from: stage.town.walls.from, cells: stage.town.walls.cells}, forest: {A: stage.forest.A, S: stage.forest.S, from: stage.forest.from},
  ...Object.fromEntries(['bridge', 'hide', 'sets', 'signs', 'along'].map(k => [k, {cells: stage[k].walls.cells, dots: stage[k].walls.dots}])), eye: stage.hide.eye.toArray(), hut: stage.W.decks.find(d => d.kind === 'hut'), boards: stage.signs.map(g => [g.centre.x, g.centre.z])
})
const own = file => `${file}${process.pid}.${threadId}` // two threads may be making the same file
const BYTES = ['dist', 'wet', 'bed'], ONE = 65 * 65 // the planes that walking asks for, besides the height of the land
/** All the ground at once. Unpacking it takes seconds, so it is kept unpacked: 30 kB a tile, looked at where it lies in the file. */
function lay(W, file) {
  if (!existsSync(file)) { const out = []; for (const [i, j] of regions()) for (const t of W.region(i, j, ground(i, j)).values()) out.push(Buffer.from(Int32Array.of(t.n).buffer), Buffer.from(t.land.buffer, t.land.byteOffset, ONE * 4), ...BYTES.map(k => Buffer.from(t[k])), Buffer.alloc(1)); writeFileSync(own(file), Buffer.concat(out)); renameSync(own(file), file) }
  const b = readFileSync(file), a = b.byteOffset % 4 ? new Uint8Array(b).buffer : b.buffer, o = b.byteOffset % 4 ? 0 : b.byteOffset, size = 4 + ONE * 4 + ONE * BYTES.length + 1
  for (let p = o; p < o + b.length; p += size) { const n = new Int32Array(a, p, 1)[0], i = n % W.COLS, j = n / W.COLS | 0, t = {i, j, n, x: W.X0 + i * W.T, z: W.Z0 + j * W.T, land: new Float32Array(a, p + 4, ONE)}; BYTES.forEach((k, q) => { t[k] = new Uint8Array(a, p + 4 + ONE * 4 + ONE * q, ONE) }); W.put(t) }
}
/** The whole lake to walk on: the program `M`, `parts` in the order the page asks them, each with the page's own `solid`, and `raw`, the shapes themselves. */
export async function still({all = true} = {}) {
  const {key, M} = await program(), file = at('dist', `still-${key}.bin`); let raw
  if (existsSync(file)) raw = deserialize(readFileSync(file)); else { raw = strip(await raise(M)); writeFileSync(own(file), serialize(raw)); renameSync(own(file), file) }
  const as = (Kind, o) => Object.assign(Object.create(Kind.prototype), o), parts = PARTS.map(k => k === 'town' ? as(M.Outlines, {...raw.town, step: [0, 0]}) : k === 'forest' ? as(M.Forest, {...raw.forest, packed: true}) : Object.assign(as(M.Solids, raw[k]), {solid(x, z, r) { return this.hit(x, z, r) }}))
  if (!M.W.decks.some(d => d.kind === 'hut')) M.W.decks.push(raw.hut)
  if (all) lay(M.W, at('dist', `still-${key}.ground`))
  return {key, M, raw, parts, solids: () => parts}
}
