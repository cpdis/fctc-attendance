// How long the lap takes: runs the director's plan without a page, for a member, the narrator and a guest at each of the three paces, and checks
// that every line is heard near its place and that nothing pulls. Build once first (node build.mjs), then: node tools/pace.mjs [--lines] [--pop]
import {build} from 'esbuild'
import {existsSync, readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const at = (...p) => join(dirname(fileURLToPath(import.meta.url)), '..', ...p), {club} = await import(pathToFileURL(at('dist/club.mjs'))), year = club(at('../../public/data/2026.csv'), 2026, '2026-10-14', [[at('../../public/data/2025.csv'), 2025]])
const real = !process.argv.includes('--pop') && existsSync(at('private/story.js')), asides = existsSync(at('private/story.json')) ? readFileSync(at('private/story.json'), 'utf8') : '{}'
const fill = {name: 'fill', setup(b) { if (real) b.onResolve({filter: /^\.\/src\/story\.js$/}, () => ({path: at('private/story.js')})); b.onLoad({filter: /src\/club\.js$/}, () => ({contents: 'export default ' + JSON.stringify(year)})); b.onLoad({filter: /src\/asides\.js$/}, () => ({contents: 'export default ' + asides})) }}
const {outputFiles: [out]} = await build({stdin: {contents: `export * from './src/director.js';export * from './src/lap.js';export * as story from './src/story.js';export {lap} from './src/place.js'`, resolveDir: at()}, bundle: true, write: false, format: 'esm', platform: 'node', loader: {'.json': 'text'}, plugins: [fill], logLevel: 'error'})
const {PACES, plan, rehearse, lasts, outline, seats, story, lap, stops, START, END, clock, convert, saved} = await import('data:text/javascript;base64,' + Buffer.from(out.text).toString('base64'))
const {people} = story.club; for (const p of people) p.call = story.callOf(p.name); const byName = n => people.find(p => p.name === n), boss = byName(story.who(null)), faults = [], fail = (ok, what) => ok || faults.push(what), list = process.argv.includes('--lines')
const cases = {member: [...people].sort((a, b) => b.runs - a.runs).find(p => p !== boss), ...boss && {narrator: boss}, guest: null}
for (const [who, me] of Object.entries(cases)) {
  const teller = byName(story.who(me)), mate = me?.with.map(w => byName(w[0])).find(q => q && q !== me && q !== teller) ?? people.find(q => q !== me && q !== teller && q.runs > 90), seat = seats(people, me, mate, teller); fail(seat.length === Math.min(people.length, lap.signs.length), `${seat.length} signs for ${people.length} people`)
  const o = outline({plan: seat, me, mate, lines: story.script(me, mate), nearSign: story.nearSign, detour: story.detour, sights: (lap.birds ?? []).map(b => b[1])}), talk = o.beats.reduce((s, b) => s + b.secs, 0)
  for (const pace of PACES) {
    const {name, minutes} = pace
    const t0 = performance.now(), p = plan(o, pace), ms = performance.now() - t0, r = rehearse(p), told = r.heard.length, moved = p.beats.filter(b => !b.small).map(b => b.place - b.at), far = Math.max(...moved.map(Math.abs)), looks = Math.max(0, ...p.beats.filter(b => b.line?.look != null).map(b => Math.abs(b.place - b.at)))
    console.log(`${who.padEnd(8)} ${name.padEnd(6)} ${Math.floor(r.seconds / 60)}:${String(Math.round(r.seconds % 60)).padStart(2, '0')}  quiet ${p.quiet.toFixed(1)}, sights ${p.sight.toFixed(1)}, signs and talk ${p.near.toFixed(1)} m/s  hardest pull ${r.pull.toFixed(1)} m/s²  ${told} beats, ${Math.round(talk)} s of story, moved ${Math.round(far)} m at most (${Math.round(looks)} m where heads turn), ${r.late.toFixed(1)} s late at most, planned in ${ms.toFixed(0)} ms`)
    fail(Math.abs(r.seconds - minutes * 60) < 20, `${who} ${name}: ${Math.round(r.seconds)} s instead of ${minutes * 60}`); fail(r.pull < 4.3, `${who} ${name}: pulls ${r.pull.toFixed(1)} m/s²`); fail(looks < 25, `${who} ${name}: a line that turns heads is ${Math.round(looks)} m off`); fail(far < 75, `${who} ${name}: a line is ${Math.round(far)} m off its place`); fail(r.late < 3, `${who} ${name}: a line comes ${r.late.toFixed(1)} s late`)
    if (list && name === 'Steady') for (const b of r.heard) console.log(`   ${String(Math.round(b.at)).padStart(5)} → ${String(Math.round(b.place)).padStart(5)} m, heard to ${Math.round(b.ends ?? p.end)}, ${b.secs.toFixed(1)} s  ${b.key.replace(/^sign .*/, 'a sign')}${b.small ? ' (small talk)' : ''}`)
    if (name === 'Steady' && who === 'member') { let from = START; for (const b of [...r.heard, {place: END}]) { if (b.place - from > 250) console.log(`   quiet from ${Math.round(from)} to ${Math.round(b.place)} m: ${Math.round(lasts(p, from, b.place))} s`); from = Math.max(from, b.ends ?? 0) } }
  }
}
fail(clock(START).startsWith('5:3') && clock(END).startsWith('6:22'), `the clock runs from ${clock(START)} to ${clock(END)}`)
const old = convert({who: 'x', stop: 'hill', s: 200, seen: ['coot'], said: ['door3'], animals: {coot: 'Coot'}}); fail(old.s === stops[2].lap + 200 && old.said[0] === 'door3' && !('stop' in old), 'an old lap that was put down is not read right'); fail(convert({who: 'x', stop: 'nowhere', s: 3}) === null && convert({who: 'x', s: 4000, animals: {a: 'A'}}).s === 4000, 'a lap that was put down is not read right')
console.log(faults.length ? '✗' : '✓', 'the director'); for (const f of new Set(faults)) console.log('   ' + f); process.exit(faults.length ? 1 : 0)
