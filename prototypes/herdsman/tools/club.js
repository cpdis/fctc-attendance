// Each person's year, worked out with the dashboard's own code so the numbers always agree with it.
import {readFileSync} from 'node:fs'
import {parseRunData} from '../../../src/utils/dataParser.js'
import {calculateMemberStats} from '../../../src/utils/calculations.js'
import {buildClubDays, memberClubDays} from '../../../src/utils/clubDays.js'

/** The three somebody ran with most, and whoever is level with the third. The dashboard keeps five and no more. */
function mates(runs, name) { const n = {}; for (const r of runs) for (const a of r.attendees) if (a !== name) n[a] = (n[a] ?? 0) + 1; const all = Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); return all.filter(([, k]) => k >= (all[2]?.[1] ?? 0)) }

export function club(csv, year, morning, earlier = []) {
  const data = parseRunData(readFileSync(csv, 'utf8'), year), days = buildClubDays(data.runs)
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  // Lake laps start at Filament, and once at Reverie (22 July). The other Wednesday starts were away from the lake.
  const wednesday = data.runs.filter(r => r.dayOfWeek === 'Wed'), lake = wednesday.filter(r => r.meet === 'Filament' || r.meet === 'Reverie')
  // Runs are counted from January 2025, as the club does. Every fiftieth is a milestone.
  const before = {}; for (const [file, y] of earlier) for (const r of parseRunData(readFileSync(file, 'utf8'), y).runs) for (const n of r.attendees) before[n] = (before[n] ?? 0) + 1
  const people = Object.keys(data.memberTotals).map(name => {
    const s = calculateMemberStats(data, name), c = memberClubDays(days, name), runs = data.runs.filter(r => r.attendance[name])
    if (!runs.length) return null
    const on = day => runs.filter(r => r.dayOfWeek === day).length, kinds = {}; for (const {runType: t} of runs) kinds[t] = (kinds[t] ?? 0) + 1
    const months = Array(12).fill(0); for (const r of runs) months[r.parsedDate.getMonth()]++
    const top = Math.max(...months)
    // Consecutive Wednesdays with the club, wherever it met, for people who only come on Wednesdays.
    let run = 0, wed = 0, end = 0; wednesday.forEach((r, i) => { run = r.attendance[name] ? run + 1 : 0; if (run > wed) { wed = run; end = i } })
    const passed = runs.map((r, i) => [(before[name] ?? 0) + i + 1, iso(r.parsedDate)]).filter(([n]) => n % 50 === 0)
    return {
      name, passed, runs: s.totalRuns, km: Math.round(s.totalKm), lake: lake.filter(r => r.attendance[name]).length, weds: wednesday.map(r => +!!r.attendance[name]).join(''), mondays: on('Mon'), fridays: on('Fri'), away: on('Wed') - lake.filter(r => r.attendance[name]).length, weekend: on('Sat') + on('Sun'),
      wed, wedFrom: wed ? iso(wednesday[end - wed + 1].parsedDate) : null, wedTo: wed ? iso(wednesday[end].parsedDate) : null, streak: c.best, from: c.bestFrom, to: c.bestTo, months, best: months.flatMap((n, m) => n === top ? [m] : []),
      types: Object.keys(kinds).filter(t => kinds[t] === s.favoriteRunType.count), typeRuns: s.favoriteRunType.count, with: mates(runs, name), met: s.uniqueCoRunners,
      first: iso(runs[0].parsedDate), last: iso(runs.at(-1).parsedDate), here: lake.some(r => iso(r.parsedDate) === morning && r.attendance[name])
    }
  }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name))
  const day = lake.find(r => iso(r.parsedDate) === morning), big = [...lake].sort((a, b) => b.totalAttendance - a.totalAttendance)[0]
  return {
    // Every Wednesday: when, how many, and where it met if that was not at the lake. `weds` of each person says which of them they came to.
    weeks: wednesday.map(r => [iso(r.parsedDate), r.totalAttendance, ...lake.includes(r) ? [] : [r.meet]]), people, morning, to: iso(data.runs.at(-1).parsedDate), runs: data.runs.length, km: Math.round(data.totalClubKm), wednesdays: lake.length, quiet: wednesday.filter(r => !lake.includes(r)).map(r => iso(r.parsedDate)), away: wednesday.filter(r => r.meet !== 'Filament').map(r => ({date: iso(r.parsedDate), count: r.totalAttendance})),
    day: {type: day.runType, km: day.actualKm, count: day.totalAttendance, names: day.attendees},
    big: {date: iso(big.parsedDate), count: big.totalAttendance, type: big.runType}, first: {date: iso(lake[0].parsedDate), count: lake[0].totalAttendance},
    end: {date: iso(lake.at(-1).parsedDate), count: lake.at(-1).totalAttendance, names: lake.at(-1).attendees}
  }
}
