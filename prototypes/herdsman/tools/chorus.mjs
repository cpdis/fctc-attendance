// How much birdsong there is, without ears: runs the whole lap in the head of src/sound.js, a few mornings over, and writes down who sings when and for how long.
//   node tools/chorus.mjs [another page to compare]
// "Heard" counts a song once it is louder than a tenth of a magpie beside you. Walking and standing still are the free run, by the boardwalk and at the start.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {serve} from './serve.mjs'
import {at} from './still.mjs'
import {setLap, trail} from '../src/place.js'
import {BIRDS} from '../src/birds.js'
const {chromium} = createRequire(import.meta.url)('playwright'), b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
setLap(readFileSync(at('data/lap.json'), 'utf8')); const long = trail.length, cuts = Object.fromEntries(Object.keys(JSON.parse(readFileSync(at('data/recordings.json'), 'utf8'))).map(k => [k, JSON.parse(readFileSync(at(`data/world/b_${k}.json`), 'utf8')).cuts]))
const way = (from, v, T) => Array.from({length: T * 10}, (_, i) => { const s = (from + i * v / 10) % long; return [...trail.at(s), trail.heading(s), s] })
const runs = {'the lap, 15 minutes': [way(60, (long - 120) / 900, 900), 6], 'on foot, 5 minutes': [way(3000, 1.5, 300), 8], 'standing still, 5 minutes': [way(3000, 0, 300), 8]}
for (const page of ['dist/index.html', ...process.argv.slice(2)]) {
  const s = await serve(0, page), p = await (await b.newContext({viewport: {width: 200, height: 330}})).newPage(); p.on('pageerror', e => console.log('ERROR', e.message)); await p.addInitScript(() => { window.paused = true }); await p.goto(s.url); await p.waitForFunction(() => window.lap, null, {timeout: 80000})
  console.log(page + '\n' + await p.evaluate(async ([runs, cuts, far]) => {
    const S = lap.sound.constructor, make = function () { return new OfflineAudioContext(2, 48000, 48000) }, real = Math.random, out = []; window.AudioContext = make
    for (const [name, [way, mornings]] of Object.entries(runs)) {
      let songs = 0, heard = 0, all = 0, gaps = [], most = 0; const vol = []; const who = {}
      for (let m = 0; m < mornings; m++) {
        let seed = 11 + m * 7919; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
        const s = new S(); s.learn = () => {}; s.start(); s.songs = Object.fromEntries(Object.entries(cuts).map(([k, c]) => [k, {cuts: c, last: -1}])); for (const f of ['frog', 'bonk', 'car', 'cup', 'feet', 'traffic']) s[f] = () => {}
        let now = 0; const sung = [], sing = s.sing
        s.sing = (b, me) => { const c = s.songs[b.kind].cuts, long = c[Math.floor(Math.random() * c.length)][1], d = Math.hypot(b.x - me.x, b.z - me.z), loud = 1 / (1 + (d / 13) ** 1.35) * (1 - .4 * s.between(b, me, d)); songs++; vol.push(loud * far[b.kind]); if (loud > .1) { sung.push([now, now + long]); who[b.kind] = (who[b.kind] ?? 0) + 1 } return long }
        s.good = .5; for (const [x, z, yaw, q] of way) { now += .1; s.update(.1, {yaw, inside: 0, cars: []}); s.at(x, z, q, .1) } all += now
        const n = Math.floor(now * 10), on = new Uint8Array(n); for (const [a, b] of sung) for (let i = a * 10 | 0; i < b * 10 && i < n; i++) on[i] = 1
        for (let i = 0, run = 0, was = on[0]; i <= n; i++) if (i === n || on[i] !== was) { if (was) most = Math.max(most, run / 10); else gaps.push(run / 10); run = 1; was = on[i] } else run++
        for (const v of on) heard += v / 10
      }
      Math.random = real; gaps = gaps.filter(g => g >= 1).sort((a, b) => a - b); vol.sort((a, b) => b - a); const db = q => (20 * Math.log10(vol[Math.floor(vol.length * q)])).toFixed(0); out.push(`  ${name}: ${(songs / all * 60).toFixed(1)} songs a minute, a bird to be heard ${(heard / all * 100).toFixed(0)}% of the time, at most ${most.toFixed(0)} s without a break; quiet for ${gaps[gaps.length >> 1]} s in the middle and ${gaps.at(-1)} s at most; beside a magpie at your ear, one song in twenty is at ${db(.05)} dB or more, one in four at ${db(.25)}, half of them at ${db(.5)}`, '    ' + Object.entries(who).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / mornings).toFixed(1)}`).join(', '))
    }
    return out.join('\n')
  }, [runs, cuts, Object.fromEntries(Object.entries(BIRDS).map(([k, B]) => [k, B.loud]))])); await p.close()
}
await b.close(); process.exit()
