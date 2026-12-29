// How the year on the map goes by: when each week sets off, and what is said about it. The weeks come from the sheet, as [day, how many, where if not at the lake].
const EACH = .43, LONG = 1.05 // seconds from one week to the next, and how much longer there is for the special ones
export const ROUND = 3.7, STAGGER = .055 // seconds round the lake, and from one dot to the next
/** What stands under the date: [week, words]. Worked out from the sheet, so it is right again when another week comes in. `lead` and `mine` are which weeks two people came. */
export function captions(weeks, lead, mine, name, self) {
  const out = new Map(), big = Math.max(...weeks.map(w => w[1])); out.set(0, 'The first of the year')
  weeks.forEach((w, i) => { if (w[2]) out.set(i, 'Away from the lake') }); const at = weeks.findIndex(w => w[1] === big); out.set(at, 'The biggest morning')
  for (let i = 0; lead && i < weeks.length; i++) if (lead[i] === '0') { let j = i; while (lead[j + 1] === '0') j++; if (j > i) for (let k = i; k <= j; k++) out.set(k, (self ? 'Without you' : `Without ${name}`) + (weeks[k][2] ? ', away from the lake' : '')); i = j }
  const n = weeks.length - 1; if (weeks[n][0].slice(5) > '12-28') out.set(n, 'The last of the year')
  if (mine && !self) { const i = mine.indexOf('1'); if (i > 0 && !out.has(i)) out.set(i, 'Your first') } return out
}
/** When each week sets off, in seconds, and at the end when the last of them is home. */
export function times(weeks, special) { let t = .5; const at = weeks.map((_, i) => { const a = t; t += EACH + (special.has(i) ? LONG : 0); return a }); return [...at, at.at(-1) + ROUND + STAGGER * weeks.at(-1)[1] + .3] }
