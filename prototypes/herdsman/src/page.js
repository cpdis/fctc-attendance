// The logbook: a page for each runner, and the sheet left open in the bird hide.
import {random} from './world.js'
import {book, callOf, club, day, list, month, results} from './story.js'
import {$, el} from './dom.js'

const tallies = n => { const d = el('div', null, 'tally'), NS = 'http://www.w3.org/2000/svg'; for (let left = n, k = 0; left > 0; left -= 5, k++) { const g = document.createElementNS(NS, 'svg'), c = Math.min(5, left), R = random(k * 7 + n); g.setAttribute('viewBox', '0 0 38 34'); g.setAttribute('aria-hidden', 'true'); let p = ''; for (let i = 0; i < Math.min(4, c); i++) p += `M${5 + i * 8 + R() * 2} ${6 + R() * 3}l${R() * 3 - 1.5} ${19 + R() * 4}`; if (c === 5) p += `M0 ${23 + R() * 4}L36 ${8 + R() * 4}`; const e = document.createElementNS(NS, 'path'); e.setAttribute('d', p); g.append(e); d.append(g) } return d }
/** One runner’s year. */
export function page(p, note) {
  const root = $('page'); root.textContent = ''; const h = el('h2', p.call); h.id = 'book-name'; root.append(h); const dl = el('dl'), row = (t, ...d) => { const dd = el('dd'); dd.append(...d); dl.append(el('dt', t), dd) }
  row('All runs this year', `${p.runs} ${p.runs === 1 ? 'run' : 'runs'}, ${p.km.toLocaleString('en-AU')} km`)
  // Some of the club are Monday people, and their page says so first.
  if (p.mondays > p.lake) row(`Mondays: ${p.mondays}`, tallies(p.mondays))
  if (p.lake) row(`Lake Wednesdays: ${p.lake} of ${club.wednesdays}`, tallies(p.lake))
  dl.append(el('dd', note.join(' '), 'note'))
  const dated = rows => rows.flatMap(([t, d], i) => [...i ? [el('br')] : [], t + ' ', el('small', /^\d{4}-\d\d-\d\d$/.test(d) ? day(d) : d, 'date')])
  if (results(p).length) row('PBs and races', ...dated(results(p)))
  if (p.passed.length) row('Milestones since January 2025', ...dated(p.passed.map(([n, d]) => [`${n}th run`, d])))
  const yr = el('div', null, 'year'), top = Math.max(...p.months); p.months.forEach((n, m) => { const c = el('div', null, n === top ? 'top' : ''); c.append(el('b', n || '·'), 'JFMAMJJASOND'[m]); c.setAttribute('aria-label', `${month(m)}: ${n}`); yr.append(c) })
  const tie = p.best.length > 1; row(top === 1 && p.best.length > 2 ? 'Month by month' : `Best ${tie ? 'months' : 'month'}: ${p.best.length > 3 ? p.best.length + ' of them, ' : list(p.best.map(month)) + ', '}${top} ${top === 1 ? 'run' : 'runs'}${tie ? ' each' : ''}`, yr)
  const span = (a, b) => a === b ? day(a) : `${day(a)} to ${day(b)}`
  const streaks = []; if (p.wed > 1) streaks.push(`${p.wed} Wednesdays in a row`, el('br'), el('small', span(p.wedFrom, p.wedTo))); if (p.streak > 2) streaks.push(...streaks.length ? [el('br')] : [], `${p.streak} club runs in a row`, el('br'), el('small', span(p.from, p.to))); if (streaks.length) row(p.wed > 1 && p.streak > 2 ? 'Longest streaks' : 'Longest streak', ...streaks)
  if (p.typeRuns > 1) row('Favourite run', `${p.type.replace(/^\*+/, '')}, ${p.typeRuns} times`)
  if (p.runs > 1) row('Ran most with', p.with.filter(w => w[1] > 1).map(([n, c]) => `${callOf(n)} ${c}`).join(', ') || 'A bit of everyone')
  root.append(dl); root.append(el('p', `Counted up to ${day(club.to)}.`))
}
export function logbook() { // the page left open in the hide
  const root = $('page'), {title, rows} = book(); root.textContent = ''; const h = el('h2', title); h.id = 'book-name'; root.append(h); const dl = el('dl')
  for (const [t, d] of rows) dl.append(el('dt', t), el('dd', d))
  root.append(dl)
}
/** The same page as it lies on the shelf in the hide, too small to read but the right words. */
export function drawBook(hide) { const c = hide.canvas, g = c.getContext('2d'), W = c.width, H = c.height; g.fillStyle = '#efe5cf'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(84,128,152,.45)'; g.lineWidth = 1.5; for (let y = 56; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() } const s = g.createLinearGradient(W / 2 - 50, 0, W / 2 + 50, 0); s.addColorStop(0, 'rgba(60,40,20,0)'); s.addColorStop(.5, 'rgba(60,40,20,.45)'); s.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#1d2f52'; g.font = '34px "Reenie Beanie"'; const rows = [day(club.first.date) + '   ' + club.first.count, ...book().open, ...club.day.names.map(callOf)]; rows.forEach((t, i) => g.fillText(t, i < 11 ? 34 : W / 2 + 40, 50 + (i % 11) * 34)); g.fillText(day(club.big.date) + '   ' + club.big.count, W / 2 + 40, 50 + 6 * 34); g.fillText('30 December', W / 2 + 40, 50 + 9 * 34); hide.book.material.refresh() }
