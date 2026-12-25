// Whether the walk in node is the walk in the page: the same bots, the same steps, in the built page and in tools/still.mjs, compared number by number.
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
import {still} from './still.mjs'
import {Judge, dice, haunts, play} from './bots.mjs'

export default async function () {
  const S = await still(), judge = new Judge(S), H = haunts(S, judge), {W, F} = S.M, jobs = [], R = dice(11)
  // Eight bots of different kinds, 100 steps each, and where 6,000 places near walls push you.
  for (let seed = 0; jobs.length < 8; seed += 13) { const {log} = play(S, H, judge, seed, {seconds: 12, keep: true}), e = log.findIndex(q => q.step), steps = log.slice(e, e + 100).filter(q => q.step).map(q => q.step); if (e < 0 || steps.length < 60 || !log[0].put.every(Number.isFinite)) continue; jobs.push({seed, put: log[0].put, steps}) }
  const spots = Array.from({length: 6000}, () => { const s = judge.shapes[Math.floor(R() * judge.shapes.length)], [x, z] = s.ring ?? [s.x ?? s.ax, s.z ?? s.az]; return [x + (R() - .5) * 2, z + (R() - .5) * 2] })
  const walk = (w, {put, steps}) => { w.place(...put); const out = [[w.x, w.y, w.z]]; for (const s of steps) { w.step(...s); out.push([w.x, w.y, w.z]) } return out }, here = jobs.map(j => walk(new F.Walker(S.solids), j)), push = new F.Walker(S.solids), there = spots.map(p => push.push(...p)?.slice() ?? null)
  const {chromium} = createRequire(import.meta.url)('playwright'), site = await serve(), b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await (await b.newContext({viewport: {width: 390, height: 400}, reducedMotion: 'reduce'})).newPage()
  await p.addInitScript(() => { window.paused = true }); p.setDefaultTimeout(170000); await p.goto(site.url); await p.waitForFunction(() => window.lap)
  const got = await p.evaluate(async ({jobs, spots}) => {
    const {world, roam} = lap, w = new roam.constructor(roam.solids), out = []; for (const {put, steps} of jobs) { await world.W.ground.settle(...put); w.place(...put); await world.W.ground.settle(w.x, w.z); w.place(...put); const o = [[w.x, w.y, w.z]]; for (const s of steps) { w.step(...s); o.push([w.x, w.y, w.z]) } out.push(o) } return {out, push: spots.map(p => { const s = w.push(...p); return s && [...s] })}
  }, {jobs, spots}); await b.close(); site.close()
  let worst = 0, n = 0; got.out.forEach((o, i) => { let far = 0; o.forEach((q, k) => { n++; far = Math.max(far, Math.hypot(...q.map((v, a) => v - here[i][k][a]))) }); worst = Math.max(worst, far); console.log(`  bot ${jobs[i].seed}: ${o.length} places, at most ${far} m apart`) })
  let odd = 0, most = 0, hits = 0; got.push.forEach((s, i) => { const t = there[i]; if (s || t) hits++; if (!s !== !t) odd++; else if (s) most = Math.max(most, Math.hypot(s[0] - t[0], s[1] - t[1])) }); console.log(`${n} places of bots, at most ${worst} m apart. ${spots.length} places by walls, ${hits} of them pushed: ${odd} answered otherwise, the rest at most ${most} m apart`); return worst < 1e-6 && !odd
}
