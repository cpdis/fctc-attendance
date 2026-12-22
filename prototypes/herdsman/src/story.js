// What Pop says, and when. Pop is made up. Every number and name Pop uses comes from the club's sheet.
import club from './club.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const day = (iso, year = false) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}${year ? ' ' + y : ''}` }
export const month = m => MONTHS[m]
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
const SMALL = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const word = n => SMALL[n] ?? String(n), cap = s => s[0].toUpperCase() + s.slice(1)
export {club, list, word}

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
    {at: 356, say: [`Most I ever counted was ${word(big.count)}. ${day(big.date)}. Had to turn the page.`]},
    {at: 392, say: ['Bird hide’s coming up on your left. That’s my office. Duck in, I left the book open.']},
    {at: 458, say: ['That’s as far as I’ve carved. The rest of the lap’s still in the shed.']}
  ]
}
/** Said while someone reads a sign. */
export function atSign(p, mine) {
  const n = p.runs, [w, c] = p.with[0] ?? [], pal = w && callOf(w)
  if (!p.lake) return [`Never seen ${mine ? 'you' : p.call} on a Wednesday. Had to ask the others. You still get a sign. Them’s the rules.`]
  const a = n >= 80 ? `${n} runs. I’ve had cars that did less.` : n >= 30 ? `${n} runs. I haven’t been to the shops that often.` : n >= 12 ? `${n} runs. Every one of ’em before I’d had my toast.` : n > 1 ? `${cap(word(n))} runs. Doesn’t matter how many. You get a sign.` : 'One run. One’s all it takes to get a sign. Them’s the rules.'
  const b = n >= 12 && pal ? (mine ? `${pal} was there for ${c} of ’em. Do you two talk, or just puff at each other?` : `${pal} was there for ${c} of ’em. I hear those two coming.`) : null
  return b ? [a, b] : [a]
}
export const inHide = [
  'I’m not there. I’m never there. Thermos should still be warm, but.',
  'Council wrote back, you know. Took ’em till September. Did I still wish to lodge my complaint?',
  'I said, what complaint?'
]
export const afterBook = ['See the bottom line? Thirtieth of December. Blank.', 'Don’t make me fill that in from memory.']
export const spotted = {
  wagtail: 'Willie wagtail. Weighs about as much as a Tim Tam and runs the whole lake.',
  turtle: 'Oblong turtle. That’s its real name. Somebody had one look and gave up.',
  swans: 'Black swans. Proper colour for one. Mind the little ones.'
}
export const CALLS = {'Alex 👑': 'Alex'}
export const callOf = name => CALLS[name] ?? name
