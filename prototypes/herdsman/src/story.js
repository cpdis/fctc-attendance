// What Pop says, and when. Pop is made up. Every number and name Pop uses comes from the club's sheet, or from
// moments the club agreed to share, which are kept in private/story.json and not in git.
import club from './club.js'
import asides from './asides.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const day = (iso, year = false) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}${year ? ' ' + y : ''}` }
export const month = m => MONTHS[m]
export const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
const SMALL = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
export const word = n => SMALL[n] ?? String(n), cap = s => s[0].toUpperCase() + s.slice(1)
export {club}

/** Who is talking, and whether they are running with you or on the radio. */
export const who = () => 'Pop', inPerson = false

export const NTH = {50: 'Fiftieth', 100: 'Hundredth', 150: 'Hundred and fiftieth', 200: 'Two hundredth'}
const people = asides.people ?? {}
const fill = (text, me) => text.replace(/\{(.+?)\}/g, (_, n) => n === me?.name ? 'you' : callOf(n))
/** PBs and races to show on a sign, as [what, date]. */
export const results = p => people[p.name]?.results ?? []
/** The ones who run before the run. */
function early(me) {
  const {often, sometimes, once} = asides.early, as = n => n === me?.name ? 'you' : callOf(n), first = a => [...a].sort((x, y) => (y === me?.name) - (x === me?.name)).map(as)
  const got = once.map(n => `${cap(as(n))} got better.`)
  return [`Some mornings I count a few of you twice. ${cap(list(first(often)))} go for a run before the run. ${[...first(sometimes).map(n => cap(n) + ' sometimes.'), ...once.map(n => cap(as(n)) + ' once.')].join(' ')}`, `Not right in the head, any of ${[...often, ...sometimes, ...once].includes(me?.name) ? 'you' : '’em'}. ${got.join(' ')}`]
}

/** Lines tied to a place on the trail. `at` is metres into the stretch. */
export function script(me, mate) {
  const {day: d, first, big} = club, guest = !me
  return [
    {at: 3, say: ['Testing. Testing. This thing on? Hang on, that’s the kettle.']},
    {at: 20, say: guest ? ['Righto. Don’t know you. You’re not in the book. Run anyway, I won’t tell.'] : [`Righto. ${me.call}, is it? Thought so. I’ve got you written down.`]},
    {at: 52, say: [`I’ve put you in the fourteenth of October. Lovely morning. Social, your sheet says. ${cap(word(d.count))} of you.`, 'I could hear how social from my kitchen.']},
    {at: 92, say: ['January, I rang the council. Half past five in the morning, I said, there’s a mob coming through like cattle.', 'They said, sir, put it in writing.']},
    {at: 134, say: [`So I did. Got a torch, got a thermos, got a book. ${day(first.date)}: ${word(first.count)} of ’em. Didn’t even say sorry to the ducks.`]},
    {at: 168, say: [`That sign there’s ${mate.call}’s. I’ll get to the signs.`]},
    {at: 198, ask: 'Be honest. You lot ever think about who lives round here?', replies: [
      {text: 'Sorry, Pop. We’ll keep it down.', say: ['Don’t you dare. I’d sleep in.']},
      {text: 'It’s the best time of the day.', say: ['Yeah. Well. I know that now, don’t I.']}
    ]},
    {at: 206, say: ['Here’s the bridge. Listen to your feet. That’s how I counted you in the dark.', 'Can’t count sand.']},
    {at: 262, say: ['Somewhere about March I stopped writing complaints and started writing names.']},
    {at: 286, say: guest ? ['Had all this jarrah left from the old fence, so I made signs. That one’s spare till you turn up on a Wednesday.'] : ['Had all this jarrah left from the old fence. So. That one’s yours. Go on, have a look.']},
    asides.early ? {at: 322, say: early(me)} : {at: 356, say: [`Most I ever counted was ${word(big.count)}. ${day(big.date)}. Had to turn the page.`]},
    {at: 392, say: ['Bird hide’s coming up on your left. That’s my office. Duck in, I left the book open.']},
    {at: 458, say: ['That’s as far as I’ve carved. The rest of the lap’s still in the shed.']}
  ]
}
/** Said while someone reads a sign. */
export function atSign(p, mine, me) {
  const own = people[p.name]?.[mine ? 'mine' : 'says']; if (own) return own.map(t => fill(t, me))
  const n = p.runs, [w, k] = p.with[0] ?? [], pal = w && callOf(w)
  if (!p.lake) return [`Never seen ${mine ? 'you' : p.call} on a Wednesday. Had to ask the others. You still get a sign. Them’s the rules.`]
  const a = n >= 80 ? `${n} runs. I’ve had cars that did less.` : n >= 30 ? `${n} runs. I haven’t been to the shops that often.` : n >= 12 ? `${n} runs. Every one of ’em before I’d had my toast.` : n > 1 ? `${cap(word(n))} runs. Doesn’t matter how many. You get a sign.` : 'One run. One’s all it takes to get a sign. Them’s the rules.'
  const b = n >= 12 && pal ? (mine ? `${pal} was there for ${k} of ’em. Do you two talk, or just puff at each other?` : `${pal} was there for ${k} of ’em. I hear those two coming.`) : null
  const m = p.passed.at(-1), c = m && `${NTH[m[0]] ?? m[0] + 'th'} club run on ${day(m[1])}. I underlined it.`
  return c || b ? [a, c || b] : [a]
}
export const inHide = () => ['I’m not there. I’m never there. Thermos should still be warm, but.', 'Have a look in the book. End of July.']
const council = ['Council wrote back in September. Did I still wish to lodge my complaint?', 'I said, what complaint?']
/** Said once the logbook has been read. This is the turn in the story. */
export const afterBook = me => {
  const why = asides.quietWhy
  return [
    `See that? ${club.quiet.map(d => day(d) + ', nobody.').join(' ')} ${why ? me?.name === why.who ? why.mine : why.says : 'You lot ran somewhere else.'}`,
    'First Wednesday sleep-in I’d had all year. Lay there listening. Hated it.',
    ...council, 'Bottom line’s the thirtieth of December. Still blank. Don’t make me fill that in from memory.'
  ]
}
export const leftBook = () => ['Suit yourself. ' + council[0], council[1]]
/** The page left open in the hide: a title, its rows, and the lines you can make out before you pick it up. */
export const book = () => ({
  title: 'Wednesdays', rows: [
    [day(club.first.date), `${club.first.count} of them. Written to the council.`],
    ...club.quiet.map((d, i) => [day(d), i ? 'Nobody. Slept in.' : 'Nobody.']),
    [day(club.morning), `${club.day.count}. ${list(club.day.names.map(callOf))}.`],
    [day(club.big.date), `${club.big.count}. The most yet.`],
    ['So far', `${club.wednesdays} Wednesdays, ${day(club.first.date)} to ${day(club.to)}.`],
    ['30 December', '______________________']
  ], open: club.quiet.map(d => day(d) + '   nobody')
})
export const spotted = {
  wagtail: 'Willie wagtail. Weighs about as much as a Tim Tam and runs the whole lake.',
  turtle: 'Oblong turtle. That’s its real name. Somebody had one look and gave up.',
  swans: 'Black swans. Proper colour for one. Mind the little ones.'
}
export const CALLS = {'Alex 👑': 'Alex'}
export const callOf = name => CALLS[name] ?? name
