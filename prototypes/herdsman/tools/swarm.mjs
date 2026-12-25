// Ten thousand bots that try to walk through walls, into the lake and off the map, without a picture. Every step of theirs is judged by tools/bots.mjs.
//   node tools/swarm.mjs                    all 10,000, a minute each
//   node tools/swarm.mjs --slice=2/8        an eighth of them; every slice stays under a minute on two threads
//   node tools/swarm.mjs --for=50           goes on for 50 s, and the next time from there, until all have run; dist/ remembers who has, until the code changes
//   node tools/swarm.mjs --kind=corner      only one kind; --bots=500 fewer, --from=20000 other seeds, --seconds=20 shorter, --threads=1
//   node tools/swarm.mjs --keep             failures are cut down to the shortest that still goes wrong and kept in tests/replays
//   node tools/swarm.mjs page               the same steps in the real page and here: they must be alike (needs a build, and Playwright)
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {at, still} from './still.mjs'
import {Judge, NAMES, haunts, play, shorten} from './bots.mjs'

if (!isMainThread) {
  const S = await still(), judge = new Judge(S), H = haunts(S, judge); parentPort.postMessage({ready: true})
  parentPort.on('message', ({seeds, seconds, kind, short}) => { if (short) { parentPort.postMessage({replay: shorten(S, H, judge, short, seconds), of: short}); return } const out = []; for (const s of seeds) { const t = performance.now(), r = play(S, H, judge, s, {seconds, kind}); out.push({...r, log: undefined, ms: performance.now() - t}) } parentPort.postMessage({out}) })
} else {
  const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true])), t0 = Date.now()
  if (process.argv[2] === 'page') { await (await import('./swarm-page.mjs')).default(); process.exit() }
  const {key} = await still({all: false}) // makes the files that both threads read
  let first = +(opt.from ?? 0), last = first + +(opt.bots ?? 10000); if (opt.slice) { const [i, n] = opt.slice.split('/').map(Number), each = (last - first) / n; [first, last] = [first + Math.round(each * (i - 1)), first + Math.round(each * i)] }
  const seconds = +(opt.seconds ?? 60), book = at('dist', `swarm-${createHash('sha1').update(readFileSync(at('dist', `still-${key}.mjs`))).update(readFileSync(at('dist', `still-${key}.bin`))).update(readFileSync(at('tools/bots.mjs'))).digest('hex').slice(0, 10)}-${seconds}-${opt.kind ?? 'all'}.txt`), ran = new Set(opt.for && existsSync(book) ? readFileSync(book, 'utf8').split('\n').filter(Boolean).map(l => +l.split(' ')[0]) : [])
  const seeds = Array.from({length: last - first}, (_, i) => first + i).filter(s => !ran.has(s)), all = [], fails = [], replays = []; let at_ = 0, short = []
  await Promise.all(Array.from({length: +(opt.threads ?? 2)}, () => new Promise((done, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), {workerData: {}}), more = () => { if (at_ < seeds.length && !(Date.now() - t0 > opt.for * 1000)) { w.postMessage({seeds: seeds.slice(at_, at_ += 8), seconds, kind: opt.kind}); return } if (opt.keep) { const f = pick(); if (f) { w.postMessage({short: f, seconds}); return } } w.terminate(); done() }
    w.on('message', m => { if (m.out) { for (const r of m.out) { all.push(r); fails.push(...r.fails) } if (opt.for) appendFileSync(book, m.out.map(r => `${r.seed} ${r.fails.length ? JSON.stringify(r.fails) : 'passed'}\n`).join('')) } if ('replay' in m) replays.push([m.of, m.replay]); more() }); w.on('error', bad)
  })))
  /** Of every kind of trouble, a few in different places. */
  function pick() { if (!short.length && !pick.done) { pick.done = true; const n = {}; for (const f of fails.sort((a, b) => a.k - b.k)) { const q = n[f.what] ??= []; if (q.length < +(opt.keep === true ? 3 : opt.keep) && !q.some(o => Math.hypot(o.x - f.x, o.z - f.z) < 8)) { q.push(f); short.push(f) } } } return short.shift() }
  const by = (list, k) => { const o = {}; for (const f of list) o[f[k]] = (o[f[k]] ?? 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(e => e.join(' ')).join(', ') }, sum = k => all.reduce((s, r) => s + r[k], 0), lost = all.filter(r => r.fails.length)
  console.log(`${all.length - lost.length} of ${all.length} bots passed. ${(sum('steps') / 1e6).toFixed(1)} million steps, ${(sum('gone') / 1000).toFixed(0)} km, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${(sum('ms') / sum('steps') * 1000).toFixed(0)} µs a step. Feet at most ${(-Math.min(...all.map(r => r.low))).toFixed(2)} m under and ${Math.max(...all.map(r => r.top)).toFixed(2)} m over the ground`)
  if (fails.length) { console.log('what:', by(fails, 'what'), '\nwho:', by(fails, 'kind')); const seen = {}; for (const f of fails) if ((seen[f.what] = (seen[f.what] ?? 0) + 1) <= +(opt.show ?? 6)) console.log(`  ${f.what}: ${f.kind} ${f.seed}, step ${f.k}, at ${f.x}, ${f.z}: ${f.how}`) }
  if (opt.for) { const l = readFileSync(book, 'utf8').split('\n').filter(Boolean); console.log(`${l.filter(s => s.endsWith('passed')).length} of ${l.length} so far, ${last - first - l.length} to go`) }
  if (opt.log) appendFileSync(opt.log, fails.map(f => JSON.stringify(f)).join('\n') + '\n')
  if (opt.keep && replays.length) { mkdirSync(at('tests/replays'), {recursive: true}); for (const [f, r] of replays) { if (!r) { console.log('  no short replay for', f.what, f.kind, f.seed); continue } writeFileSync(at('tests/replays', `${f.what}-${f.seed}.json`), JSON.stringify(r) + '\n'); console.log(`  kept ${f.what}-${f.seed}: ${r.steps.length} steps`) } }
  process.exit(lost.length ? 1 : 0)
}
