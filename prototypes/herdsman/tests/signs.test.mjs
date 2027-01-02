// The numbers on the signs. The club's own code counts the year for the page; here a second count, made from nothing but the sheet, is held against it and against the
// totals the sheet works out for itself. tools/signs.mjs then reads the finished signs and pages.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {build} from 'esbuild'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {cells, sheet, year} from './recount.mjs'

const at = p => fileURLToPath(new URL(p, import.meta.url)), files = [at('../../../public/data/2026.csv'), at('../../../public/data/2025.csv')], now = sheet(files[0], 2026), before = sheet(files[1], 2025)
await build({entryPoints: [at('../tools/club.js')], bundle: true, platform: 'node', format: 'esm', outfile: at('../dist/club-test.mjs'), nodePaths: [at('../node_modules')], logLevel: 'error'})
const club = (await import(pathToFileURL(at('../dist/club-test.mjs')))).club(files[0], 2026, '2026-10-14', [[files[1], 2025]]), people = now.names.filter(n => year(now, before, n).runs)

test('the sheet is read as it is written', () => { assert.deepEqual(cells('a,"b, ""c""",\r\n,d'), [['a', 'b, "c"', ''], ['', 'd']]) })
test('everybody who ran this year has a sign, and nobody else', () => { assert.deepEqual(club.people.map(p => p.name).sort(), [...people].sort()) })
test('both counts agree on every number of every person', () => {
  for (const p of club.people) {
    const y = year(now, before, p.name), third = y.pals[2]?.[1] ?? 0
    assert.deepEqual([p.runs, p.km, p.lake, p.mondays, p.fridays, p.away, p.weekend, p.months, p.passed, p.first, p.last], [y.runs, y.km, y.lake, y.mondays, y.fridays, y.away, y.weekend, y.months, y.passed, y.first, y.last], p.name)
    assert.deepEqual([p.streak, p.from, p.to, p.wed, p.wedFrom, p.wedTo], [y.streak.n, y.streak.from ?? null, y.streak.to ?? null, y.wed.n, y.wed.from ?? null, y.wed.to ?? null], p.name)
    assert.deepEqual([[...p.types].sort(), p.typeRuns, p.met], [[...y.type.all].sort(), y.type.n, y.pals.length], p.name)
    assert.deepEqual(Object.fromEntries(p.with), Object.fromEntries(y.pals.filter(q => q[1] >= third)), p.name)
  }
})
test('every Wednesday on the map has the right number of dots, and yours among them where you came', () => {
  const weds = now.runs.filter(r => r.weekday === 'Wed'); assert.deepEqual(club.weeks, weds.map(r => [r.date, r.who.length + r.guests, ...['Filament', 'Reverie'].includes(r.meet) ? [] : [r.meet]]))
  for (const p of club.people) { assert.equal(p.weds, weds.map(r => +r.who.includes(p.name)).join(''), p.name); assert.equal([...p.weds].filter((c, i) => c === '1' && !club.weeks[i][2]).length, p.lake, p.name) }
})
test('and with the totals on the sheet itself', () => { for (const n of people) { const y = year(now, before, n); assert.deepEqual([y.runs, y.km, y.ever], [now.totals.runs[n], now.totals.km[n], now.totals.ever[n]], n) } })
test('the days on a page add up to all the runs of that person', () => { for (const p of club.people) assert.equal(p.lake + p.mondays + p.fridays + p.away + p.weekend, p.runs, p.name) })
test('the club as a whole', () => {
  const laps = now.runs.filter(r => r.weekday === 'Wed' && ['Filament', 'Reverie'].includes(r.meet)), all = r => r.who.length + r.guests, big = laps.reduce((a, b) => all(b) > all(a) ? b : a), away = now.runs.filter(r => r.weekday === 'Wed' && r.meet !== 'Filament')
  assert.deepEqual([club.runs, club.km, club.wednesdays, club.to, club.big.date, club.big.count, club.first.count], [now.runs.length, Math.round(now.runs.reduce((n, r) => n + r.km * r.who.length, 0)), laps.length, now.runs.at(-1).date, big.date, all(big), all(laps[0])])
  assert.deepEqual(club.away, away.map(r => ({date: r.date, count: all(r)}))); assert.ok(away.every(r => !r.who.includes('Aaron')), 'Aaron was there after all')
  const day = now.runs.find(r => r.date === club.morning); assert.deepEqual([club.day.names, club.day.count, club.day.km], [day.who, all(day), day.km]); assert.deepEqual(club.end, {date: laps.at(-1).date, count: all(laps.at(-1)), names: laps.at(-1).who})
})
