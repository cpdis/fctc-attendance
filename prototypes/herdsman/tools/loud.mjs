// How loud each kind of sound is next to the others, without ears: half a minute of the run is worked out offline, once with everything and once with each kind by
// itself, and weighed the way broadcasters do it (BS.1770). `node tools/loud.mjs [metres along the lap] [another page to compare]`. In decibels; 3 is a bit, 10 is half as loud.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {serve} from './serve.mjs'
import {at} from './still.mjs'
import {setLap, trail} from '../src/place.js'
const {chromium} = createRequire(import.meta.url)('playwright'), [from = '3000', ...pages] = process.argv.slice(2), b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
setLap(readFileSync(at('data/lap.json'), 'utf8')); const T = 30, way = Array.from({length: T * 20}, (_, i) => { const s = (+from + i * .3) % trail.length; return [...trail.at(s), trail.heading(s), s] }) // six metres a second
for (const page of ['dist/index.html', ...pages]) {
  const s = await serve(0, page), p = await (await b.newContext({viewport: {width: 200, height: 330}})).newPage(); p.on('pageerror', e => console.log('ERROR', e.message)); await p.addInitScript(() => { window.paused = true }); await p.goto(s.url); await p.waitForFunction(() => window.lap, null, {timeout: 80000})
  console.log(page + '\n' + await p.evaluate(async ([way, T]) => {
    const HZ = 48000, S = lap.sound.constructor, make = function () { return new OfflineAudioContext(2, HZ * T, HZ) }, nap = ms => new Promise(r => setTimeout(r, ms)); window.AudioContext = make; window.webkitAudioContext = make
    const songs = {}, first = new S(); first.start(); for (let i = 0; i < 400 && Object.keys(first.songs).length < 16; i++) await nap(50); Object.assign(songs, first.songs); if (Object.keys(songs).length < 16) return 'not every bird has come'
    // The K-weighting of BS.1770 at 48 kHz, and then the loudest 400 ms and the whole of it.
    const biquad = (x, [b0, b1, b2, a1, a2]) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y } return x }
    const weigh = buf => { const n = HZ * .4, sums = new Float64Array(Math.floor(buf.length / n)); for (let c = 0; c < 2; c++) { const x = biquad(biquad(Float32Array.from(buf.getChannelData(c)), [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585]), [1, -2, 1, -1.99004745483398, .99007225036621]); for (let i = 0; i < sums.length * n; i++) sums[i / n | 0] += x[i] * x[i] / n } const db = q => q > 1e-9 ? (-.691 + 10 * Math.log10(q)).toFixed(1) : '-'; return `${db(sums.reduce((a, q) => a + q) / sums.length).padStart(6)} all through, ${db(Math.max(...sums)).padStart(6)} at its loudest` }
    const PARTS = {feet: ['step', 'feet'], breath: ['air'], birds: ['sing'], frogs: ['frog', 'bonk'], cars: ['car', 'traffic'], 'wind, leaves, water, roads': ['bed']}, out = []
    const run = async (only, inside = 0, extra) => {
      let seed = 7; const random = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const s = new S(); s.songs = Object.fromEntries(Object.entries(songs).map(([k, v]) => [k, {...v}])); s.learn = () => {}; for (const [name, list] of Object.entries(PARTS)) if (only && only !== name) for (const k of list) { const was = s[k]; s[k] = k === 'bed' ? (...a) => { const g = was.apply(s, a); g.disconnect(); return g } : () => {} }
      s.start(); let foot = 0, when = 0, puff = 0
      for (let i = 0; i < T * 20; i++) s.c.suspend(i / 20).then(() => { const t = i / 20, [x, z, yaw, q] = way[i]; s.update(.05, {yaw, inside, cars: []}); s.at(x, z, q, .05); if (t >= when && !inside) { when += .36; s.step('trail', foot ^= 1, 3.4) } if (t >= puff && !inside) { puff += 1.1; s.air(true, 1, 1.2) } extra?.(s, i); s.c.resume() })
      const buf = await s.c.startRendering(); Math.random = random; return weigh(buf)
    }
    out.push('  everything'.padEnd(34) + await run()); for (const k in PARTS) out.push(('  ' + k).padEnd(34) + await run(k))
    const one = async (name, f, inside = 0) => out.push(('  ' + name).padEnd(34) + await run('none', inside, (s, i) => { if (i % 60 === 20) f(s) }))
    await one('the watch', s => s.beep(1)); await one('a page of the notebook', s => s.page()); await one('the radio', s => s.radio(true)); await one('clapping', s => s.clap(.5, 0)); await one('inside: cups and crates', () => {}, 1)
    return out.join('\n')
  }, [way, T])); await p.close()
}
await b.close(); process.exit()
