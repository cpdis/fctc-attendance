// Writes the shapes of the room inside the warehouse to a folder, for tools/room.py to light.
//   node tools/room.mjs /tmp/room
import {build} from 'esbuild'
import {mkdirSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const at = (...p) => join(dirname(fileURLToPath(import.meta.url)), '..', ...p), out = process.argv[2]
// Outside a page nothing has loaded a stretch, so the map starts at the room's own corner.
const here = {name: 'here', setup(b) { b.onResolve({filter: /\.text\.js$/}, () => ({path: 'none', namespace: 'none'})); b.onLoad({filter: /.*/, namespace: 'none'}, () => ({contents: 'export default ""'})); b.onLoad({filter: /src\/world\.js$/}, async () => ({contents: (await import('node:fs')).readFileSync(at('src/world.js'), 'utf8').replace('export let data,', 'export let data = {centre: [0, 0], sun: [0, 1]},'), loader: 'js', resolveDir: at('src')})) }}
await build({stdin: {contents: "export * from './src/sets/room.js'", resolveDir: at()}, bundle: true, platform: 'node', format: 'esm', outfile: at('dist/room.mjs'), loader: {'.json': 'text', '.bin': 'binary'}, plugins: [here], logLevel: 'error'})
const R = await import(pathToFileURL(at('dist/room.mjs'))), {K} = R.room(0), {p, n, c, s, i, f} = K, move = [-R.W, 0, -R.N]
mkdirSync(out, {recursive: true}); const put = (name, a) => writeFileSync(join(out, name), Buffer.from(a.buffer))
put('p.f32', Float32Array.from(p, (v, k) => v + move[k % 3])); put('n.f32', Float32Array.from(n)); put('tone.f32', Float32Array.from(c)); put('kind.f32', Float32Array.from({length: s.length / 4}, (_, k) => s[k * 4 + 2])); put('i.u32', Uint32Array.from(i)); put('f.u32', Uint32Array.from(f.flat()))
writeFileSync(join(out, 'room.json'), JSON.stringify({size: [R.E - R.W, R.S - R.N, R.BACK - R.N], door: [R.DOOR[0] - R.N, R.DOOR[1] - R.N, R.HIGH], lamps: R.LAMPS.map(l => l.map((v, k) => v + move[k])), flood: R.FLOOD.map((v, k) => v + move[k]), kinds: {matt: R.MATT, corr: R.CORR, block: R.BLOCK, foil: R.FOIL, floor: R.FLOOR, steel: R.STEELY, enamel: R.ENAMEL, glow: R.GLOW, print: R.PRINT, sky: R.SKY, lens: R.LENS}}))
console.log(p.length / 3, 'corners', i.length / 3, 'triangles', f.length, 'flat pieces')
