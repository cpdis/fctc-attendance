// The logbook: a page for each runner, and the sheet left open in the bird hide.
import {random} from './world.js'
import {book, callOf, club, day, list, month, results, word} from './story.js'
import {$, el, press} from './dom.js'

/** The strokes of the `k`th five of `n`, drawn by hand in a box of 38 by 34. */
export function tallyPath(n, k) { const c = Math.min(5, n - k * 5), R = random(k * 7 + n); let p = ''; for (let i = 0; i < Math.min(4, c); i++) p += `M${5 + i * 8 + R() * 2} ${6 + R() * 3}l${R() * 3 - 1.5} ${19 + R() * 4}`; if (c === 5) p += `M0 ${23 + R() * 4}L36 ${8 + R() * 4}`; return p }
const tallies = n => { const d = el('div', null, 'tally'), NS = 'http://www.w3.org/2000/svg'; for (let k = 0; k * 5 < n; k++) { const g = document.createElementNS(NS, 'svg'), e = document.createElementNS(NS, 'path'); g.setAttribute('viewBox', '0 0 38 34'); g.setAttribute('aria-hidden', 'true'); e.setAttribute('d', tallyPath(n, k)); g.append(e); d.append(g) } return d }
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`
/** Names and numbers. Where more people are level than fit on a line, it says how many. */
function most(mates) {
  const all = mates.filter(w => w[1] > 1), last = all.at(-1)?.[1], level = all.filter(w => w[1] === last), named = all.length > 5 ? all.filter(w => w[1] > last) : all
  return [...named.map(([n, c]) => `${callOf(n)} ${c}`), ...named === all ? [] : [`${word(level.length)} people ${last} each`]].join(', ')
}
/** One runner’s year. On your own there is a button to send it with. */
export function page(p, note, send = null) {
  const root = $('page'); root.textContent = ''; const h = el('h2', p.call); h.id = 'book-name'; root.append(h); const dl = el('dl'), row = (t, ...d) => { const dd = el('dd'); dd.append(...d); dl.append(el('dt', t), dd) }
  row('All runs this year', `${p.runs} ${p.runs === 1 ? 'run' : 'runs'}, ${p.km.toLocaleString('en-AU')} km`)
  // Every run of the year is on one of these, so they add up to the number above. The day somebody comes most stands first: some of the club are Monday people.
  for (const [n, title] of [[p.lake, `Lake Wednesdays: ${p.lake} of ${club.wednesdays}`], [p.mondays, `Mondays: ${p.mondays}`], [p.fridays, `Fridays: ${p.fridays}`]].sort((a, b) => b[0] - a[0])) if (n) row(title, tallies(n))
  if (p.away + p.weekend) row(`Other runs: ${p.away + p.weekend}`, tallies(p.away + p.weekend), el('small', list([p.away && `${count(p.away, 'Wednesday')} away from the lake`, p.weekend && `${p.weekend} at the weekend`].filter(Boolean))))
  dl.append(el('dd', note.join(' '), 'note')); if (send) { const d = el('dd', null, 'send'); d.append(press('Send your sign', send, 'main')); dl.append(d) }
  const dated = rows => rows.flatMap(([t, d], i) => [...i ? [el('br')] : [], t + ' ', el('small', /^\d{4}-\d\d-\d\d$/.test(d) ? day(d) : d, 'date')])
  if (results(p).length) row('PBs and races', ...dated(results(p)))
  if (p.passed.length) row('Milestones since January 2025', ...dated(p.passed.map(([n, d]) => [`${n}th run`, d])))
  const yr = el('div', null, 'year'), top = Math.max(...p.months); p.months.forEach((n, m) => { const c = el('div', null, n === top ? 'top' : ''); c.append(el('b', n || '·'), 'JFMAMJJASOND'[m]); c.setAttribute('aria-label', `${month(m)}: ${n}`); yr.append(c) })
  const tie = p.best.length > 1; row(top === 1 && p.best.length > 2 ? 'Month by month' : `Best ${tie ? 'months' : 'month'}: ${p.best.length > 3 ? p.best.length + ' of them, ' : list(p.best.map(month)) + ', '}${top} ${top === 1 ? 'run' : 'runs'}${tie ? ' each' : ''}`, yr)
  const span = (a, b) => a === b ? day(a) : `${day(a)} to ${day(b)}`
  const streaks = []; if (p.wed > 1) streaks.push(`${p.wed} Wednesdays in a row`, el('br'), el('small', span(p.wedFrom, p.wedTo))); if (p.streak > 2) streaks.push(...streaks.length ? [el('br')] : [], `${p.streak} club runs in a row`, el('br'), el('small', span(p.from, p.to))); if (streaks.length) row(p.wed > 1 && p.streak > 2 ? 'Longest streaks' : 'Longest streak', ...streaks)
  if (p.typeRuns > 1) row(p.types.length > 1 ? 'Favourite runs' : 'Favourite run', `${list(p.types)}, ${p.typeRuns} times${p.types.length > 1 ? ' each' : ''}`)
  if (p.runs > 1) row('Ran most with', most(p.with) || 'A bit of everyone')
  root.append(dl); root.append(el('p', `Counted up to ${day(club.to)}.`))
}
export function logbook() { // the page left open in the hide
  const root = $('page'), {title, rows} = book(); root.textContent = ''; const h = el('h2', title); h.id = 'book-name'; root.append(h); const dl = el('dl')
  for (const [t, d] of rows) dl.append(el('dt', t), el('dd', d))
  root.append(dl)
}
/** The same page as it lies on the shelf in the hide, too small to read but the right words. */
export function drawBook(hide) { const c = hide.canvas, g = c.getContext('2d'), W = c.width, H = c.height; g.fillStyle = '#efe5cf'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(84,128,152,.45)'; g.lineWidth = 1.5; for (let y = 56; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() } const s = g.createLinearGradient(W / 2 - 50, 0, W / 2 + 50, 0); s.addColorStop(0, 'rgba(60,40,20,0)'); s.addColorStop(.5, 'rgba(60,40,20,.45)'); s.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#1d2f52'; g.font = '34px "Reenie Beanie"'; const rows = [day(club.first.date) + '   ' + club.first.count, ...book().open, ...club.day.names.map(callOf)]; rows.forEach((t, i) => g.fillText(t, i < 11 ? 34 : W / 2 + 40, 50 + (i % 11) * 34)); g.fillText(day(club.big.date) + '   ' + club.big.count, W / 2 + 40, 50 + 6 * 34); g.fillText('30 December', W / 2 + 40, 50 + 9 * 34); hide.book.material.refresh() }
