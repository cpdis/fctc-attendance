// The club's year counted a second time, from nothing but the sheet. It shares no code with the page or the dashboard on purpose: tests/signs.test.mjs holds the two counts
// against each other and against the sheet's own totals, and tools/signs.mjs holds this one against what the page really shows.
import {readFileSync} from 'node:fs'

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')
/** Rows and cells of a CSV, quotes and all. */
export function cells(text) {
  const rows = [[]]; let cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === ',' || c === '\n') { rows.at(-1).push(cell); cell = ''; if (c === '\n') rows.push([]) }
    else if (c !== '\r') cell += c
  }
  rows.at(-1).push(cell); return rows
}
/** A year's sheet: who is on it, every run somebody was at, and the totals the sheet works out for itself above the names. */
export function sheet(file, year) {
  const rows = cells(readFileSync(file, 'utf8')), top = rows.findIndex(r => r[0] === 'Date'), names = rows[top].slice(5, rows[top].indexOf('+1\'s')), runs = []
  for (const r of rows.slice(top + 1)) {
    const m = /^(\w{3})\w*,? (\d+)-(\w{3})/.exec(r[0]); if (!m) continue
    const month = MONTHS.indexOf(m[3]), date = new Date(Date.UTC(year, month, +m[2])), who = names.filter((n, i) => r[5 + i].trim().toLowerCase() === 'x'), guests = +r[5 + names.length] || 0
    if (DAYS[date.getUTCDay()] !== m[1]) throw Error(`${r[0]} ${year} is not a ${m[1]}`)
    if (who.length || guests) runs.push({date: date.toISOString().slice(0, 10), month, weekday: m[1], meet: r[1].trim(), type: r[2].replace(/^\*+/, '').trim(), km: +r[4] || +r[3] || 0, who, guests})
  }
  const said = row => Object.fromEntries(names.map((n, i) => [n, +rows[row][5 + i]]))
  return {names, runs, totals: {runs: said(top - 1), km: said(top - 4), ever: said(top - 3)}}
}
const best = (list, came) => { let run = [], top = []; for (const x of list) { run = came(x) ? [...run, x] : []; if (run.length > top.length) top = run } return top }
const most = counts => { const n = Math.max(0, ...counts.values()); return {n, all: [...counts].filter(([, k]) => k === n).map(([v]) => v)} }
const tally = (list, f) => { const m = new Map(); for (const x of list) for (const v of [f(x)].flat()) m.set(v, (m.get(v) ?? 0) + 1); return m }
/** One person's year. */
export function year(now, before, name) {
  const mine = now.runs.filter(r => r.who.includes(name)), on = (...d) => mine.filter(r => d.includes(r.weekday)), lake = r => r.weekday === 'Wed' && ['Filament', 'Reverie'].includes(r.meet)
  const dates = [...new Set(now.runs.filter(r => ['Mon', 'Wed', 'Fri'].includes(r.weekday)).map(r => r.date))], streak = best(dates, d => mine.some(r => r.date === d)), wed = best(now.runs.filter(r => r.weekday === 'Wed'), r => r.who.includes(name))
  const had = before.runs.filter(r => r.who.includes(name)).length, pals = [...tally(mine, r => r.who.filter(n => n !== name))].sort((a, b) => b[1] - a[1]), months = MONTHS.map((_, m) => mine.filter(r => r.month === m).length)
  return {
    runs: mine.length, km: Math.round(mine.reduce((n, r) => n + r.km, 0)), mondays: on('Mon').length, lake: mine.filter(lake).length, fridays: on('Fri').length, away: on('Wed').filter(r => !lake(r)).length, weekend: on('Sat', 'Sun').length,
    months, type: most(tally(mine, r => r.type)), pals, passed: mine.map((r, i) => [had + i + 1, r.date]).filter(([n]) => n % 50 === 0), first: mine[0]?.date, last: mine.at(-1)?.date, ever: had + mine.length,
    streak: {n: streak.length, from: streak[0], to: streak.at(-1)}, wed: {n: wed.length, from: wed[0]?.date, to: wed.at(-1)?.date}
  }
}
