// Every sign and every page of the logbook, as the page really shows them, against the club's sheet counted a second time (tests/recount.mjs): the words cut into each board,
// every row of each page and every stroke of the tallies. What a PB or a race was isn't in the sheet, so that row is only printed.
//   node tools/signs.mjs [--page=dist/index.html] [--print]
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'
import {sheet, year} from '../tests/recount.mjs'

const at = p => fileURLToPath(new URL(p, import.meta.url)), file = process.argv.find(a => a.startsWith('--page='))?.slice(7) ?? at('../dist/index.html'), {chromium} = createRequire(import.meta.url)('playwright')
const now = sheet(at('../../../public/data/2026.csv'), 2026), before = sheet(at('../../../public/data/2025.csv'), 2025), people = now.names.filter(n => year(now, before, n).runs), laps = now.runs.filter(r => r.weekday === 'Wed' && ['Filament', 'Reverie'].includes(r.meet)).length
const site = await serve(0, file), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await browser.newPage({viewport: {width: 402, height: 673}}), faults = []
p.setDefaultTimeout(110000); p.on('pageerror', e => faults.push(e.message))
await p.addInitScript(() => { window.paused = true; const fill = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { (this.canvas.words ??= []).push(t); return fill.call(this, t, ...a) } })
await p.goto(site.url); await p.waitForFunction(() => window.lap)
const seen = await p.evaluate(async () => {
  const idle = async () => { while (lap.busy) await new Promise(r => setTimeout(r, 10)) }; await idle(); lap.begin(null); await idle()
  return lap.boards.filter(g => g.person).map(g => {
    const words = g.board.own.t.image.words.slice(-5); lap.openSign(g); const root = document.getElementById('page'), rows = {}; let title = null
    for (const e of root.querySelector('dl').children) if (e.tagName === 'DT') rows[title = e.textContent] = null; else if (!e.classList.contains('note')) { const s = [...e.querySelectorAll('.tally path')].reduce((n, q) => n + q.getAttribute('d').split('M').length - 1, 0), y = [...e.querySelectorAll('.year>div')].map(q => +q.firstChild.textContent.replace('·', 0)); rows[title] = {text: y.length ? '' : e.innerText.trim(), strokes: s, months: y} }
    const out = {name: g.person.name, words, head: root.querySelector('h2').textContent, rows, foot: root.lastChild.textContent, note: root.querySelector('.note').textContent}; document.querySelector('#book .close').click(); return out
  })
})
await browser.close(); site.close?.()

const MONTHS = 'January February March April May June July August September October November December'.split(' '), day = iso => `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]}`, and = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`, comma = n => String(n).replace(/\B(?=(\d{3})+$)/, ','), some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const plain = name => name.replace(/[^\p{L}\p{N} .'’-]/gu, '').trim(), span = ({from, to}) => from === to ? day(from) : `${day(from)} to ${day(to)}`
for (const name of people) {
  const got = seen.filter(s => s.name === name), y = year(now, before, name), want = {}, same = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) faults.push(`${name}, ${what}: the page has ${JSON.stringify(a)}, the sheet ${JSON.stringify(b)}`) }
  if (got.length !== 1) { faults.push(`${name} has ${got.length} signs`); continue } const [s] = got
  same('sign', s.words, [plain(name).toUpperCase(), String(y.runs), y.runs === 1 ? 'RUN' : 'RUNS', comma(y.km) + ' KM', '2026']); same('name', s.head, plain(name))
  want['All runs this year'] = `${some(y.runs, 'run')}, ${comma(y.km)} km`
  const days = [[y.lake, `Lake Wednesdays: ${y.lake} of ${laps}`], [y.mondays, `Mondays: ${y.mondays}`], [y.fridays, `Fridays: ${y.fridays}`]].filter(d => d[0]).sort((a, b) => b[0] - a[0]), other = y.away + y.weekend; if (other) days.push([other, `Other runs: ${other}`])
  for (const [n, title] of days) { same(`strokes for ${title}`, s.rows[title]?.strokes, n); want[title] = title.startsWith('Other') ? [y.away && `${some(y.away, 'Wednesday')} away from the lake`, y.weekend && `${y.weekend} at the weekend`].filter(Boolean).join(' and ') : '' }
  same('days', days.reduce((n, d) => n + d[0], 0), y.runs)
  if (y.passed.length) want['Milestones since January 2025'] = y.passed.map(([n, d]) => `${n}th run ${day(d)}`).join('\n')
  const top = Math.max(...y.months), best = y.months.flatMap((n, m) => n === top ? [MONTHS[m]] : []), tie = best.length > 1, title = top === 1 && best.length > 2 ? 'Month by month' : `Best ${tie ? 'months' : 'month'}: ${best.length > 3 ? `${best.length} of them` : and(best)}, ${some(top, 'run')}${tie ? ' each' : ''}`; want[title] = ''; same('months', s.rows[title]?.months, y.months)
  const rows = [y.wed.n > 1 && `${y.wed.n} Wednesdays in a row\n${span(y.wed)}`, y.streak.n > 2 && `${y.streak.n} club runs in a row\n${span(y.streak)}`].filter(Boolean); if (rows.length) want[rows.length > 1 ? 'Longest streaks' : 'Longest streak'] = rows.join('\n')
  const kinds = y.type.all.length > 1; if (y.type.n > 1) want[kinds ? 'Favourite runs' : 'Favourite run'] = `${and(y.type.all)}, ${y.type.n} times${kinds ? ' each' : ''}`
  for (const [t, text] of Object.entries(want)) same(t, s.rows[t]?.text, text)
  // Who somebody ran with: everybody on the row with the right number, and nobody left out who was there more often.
  const pals = s.rows['Ran most with']?.text; if (y.runs > 1) { const third = y.pals[2][1], all = y.pals.filter(q => q[1] >= third && q[1] > 1), [, many, each] = /(\w+) people (\d+) each$/.exec(pals) ?? [], named = pals.split(', ').filter(t => !t.includes('people')); for (const t of named) { const [, who, n] = /^(.+) (\d+)$/.exec(t); same(`runs with ${who}`, +n, all.find(q => plain(q[0]) === who)?.[1]) } same('how many are on that row', named.length + (many ? all.filter(q => q[1] === +each).length : 0), all.length); if (many) same('people level', many, ['four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][all.filter(q => q[1] === +each).length - 4]) }
  for (const t of Object.keys(s.rows)) if (!(t in want) && !['Ran most with', 'PBs and races'].includes(t)) faults.push(`${name}: a row too many, “${t}”`)
  same('foot', s.foot, `Counted up to ${day(now.runs.at(-1).date)}.`)
  if (process.argv.includes('--print')) console.log(`\n${s.head}  [${s.words.join(' ')}]\n${Object.entries(s.rows).map(([t, r]) => `  ${t}${r?.text ? ' | ' + r.text.replace(/\n/g, ' / ') : ''}`).join('\n')}\n  “${s.note}”`)
}
if (seen.length !== people.length) faults.push(`${seen.length} signs for ${people.length} people`)
console.log(faults.length ? '✗ ' + faults.join('\n✗ ') : `✓ ${seen.length} signs and ${seen.length} pages say what the sheet says, counted up to ${day(now.runs.at(-1).date)}`); process.exit(faults.length ? 1 : 0)
