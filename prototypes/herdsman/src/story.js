// What Pop says, and when. Pop is made up. Every number and name Pop uses comes from the club's sheet, or from
// moments the club agreed to share, which are kept in private/story.json and not in git.
import club from './club.js'
import asides from './asides.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const day = iso => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}` }
export const month = m => MONTHS[m]
export const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
const SMALL = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
export const word = n => SMALL[n] ?? (n < 100 ? TENS[n / 10 | 0] + (n % 10 ? '-' + SMALL[n % 10] : '') : n.toLocaleString('en-AU')), cap = s => s[0].toUpperCase() + s.slice(1)
export {club}

/** Who is talking, and whether they are running with you or on the radio. */
export const who = () => 'Pop', inPerson = false
/** What somebody in the story wears, by the name they go by, in the terms of runners.js. The real ones are kept with the private words. */
export const looks = {}

/** Whose lap begins or runs in its own way, by the name on the sheet: `late` finds that everybody has left, `snooze` has to get up first, `boots` is what
 *  they run in, and `puddles` lie on their way and nobody else's. Who that is, is kept with the private words. */
export const starts = {}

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

/** Lines tied to a place, stretch by stretch. `at` is metres into the stretch. `look` turns your head that way, in degrees to the right, or to the
 *  sun; a list looks from one to the next. `rest` keeps the small talk off for so many seconds. */
export function script(me) {
  const {day: d, first, big} = club, guest = !me
  return {
    door: [
      {at: 3, say: ['Testing. Testing. This thing on? Hang on, that’s the kettle.']},
      {at: 30, say: guest ? ['Righto. Don’t know you. You’re not in the book. Run anyway, I won’t tell.'] : [`Righto. ${me.call}, is it? Thought so. I’ve got you written down.`]},
      {at: 62, look: [58, -58], say: ['Look right. Look left. They don’t expect you at this hour.']},
      {at: 112, say: [`I’ve put you in the fourteenth of October. Lovely morning. Social, your sheet says. ${cap(word(d.count))} of you.`, 'I could hear how social from my kitchen.']},
      {at: 212, look: -45, say: ['There’s the water. You always go round the same way. I used to set the clock by it.']},
      {at: 296, say: ['January, I rang the council. Half past five in the morning, I said, there’s a mob coming through like cattle.', 'They said, sir, put it in writing.']}
    ],
    drain: [
      {at: 12, say: [`So I did. Got a torch, got a thermos, got a book. ${day(first.date)}: ${word(first.count)} of ’em. Didn’t even say sorry to the ducks.`]},
      {at: 84, say: ['This drain’s a hundred years old. They dug it to dry the lake out and grow veggies.', 'Lake’s still here. Can’t say the same for the veggies.']},
      {at: 140, ask: 'Be honest. You lot ever think about who lives round here?', replies: [
        {text: 'Sorry, Pop. We’ll keep it down.', say: ['Don’t you dare. I’d sleep in.']},
        {text: 'It’s the best time of the day.', say: ['Yeah. Well. I know that now, don’t I.']}
      ]},
      {at: 208, look: 'sun', rest: 8, say: ['There’s your sun. I’ll shut up for a bit.']}
    ],
    hill: [
      {at: 210, say: [`Most I ever counted was ${word(big.count)}. ${day(big.date)}. Had to turn the page.`]},
      {at: 290, say: ['That’s two k. Six to go. I’ve sat down.']}
    ],
    centre: [
      {at: 12, say: ['Wildlife Centre, this. Hundred and sixty kinds of bird on the lake, they reckon.', 'None of ’em gets up as early as you lot.']},
      {at: 150, say: ['Somewhere about March I stopped writing complaints and started writing names.']}
    ],
    woods: [
      ...asides.early ? [{at: 14, say: early(me)}] : [],
      {at: 206, say: ['Here’s the bridge. Listen to your feet. That’s how I counted you in the dark.', 'Can’t count sand.']}
    ],
    home: [
      {at: 8, say: ['Mind your head. Mind the mud. Best part of the lap, this.']},
      {at: 178, look: 48, say: ['Ponies on the right. Four legs each, and still in bed.']},
      {at: 450, look: 25, say: ['See that one? That’s for whoever turns up next.']},
      {at: 537, say: ['There they go. Every week. It’s not a race, and every week it’s a race.']},
      {at: 613, say: ['Nearly there. I’ve put my good shoes on. You’ll see.']}
    ]
  }
}
/** Said just before the turn-off to somewhere, by what is there, and once you get there. */
export const detour = {
  hide: () => ['Bird hide’s coming up on your left. That’s my office. Duck in, I left the book open.'],
  mound: () => [{text: 'Dirt mound on the right. Only hill you’ll get. Up you go, I’ll wait.', look: 42}],
  boardwalk: () => ['There’s a boardwalk goes out over the water. Go on. It’s not a race.']
}
/** Called after you once you are on your way there. `at` is metres along the side path. */
export const along = {
  mound: () => [{at: 16, say: ['Walk it if you like. Nobody’s looking. I’m looking.']}],
  boardwalk: () => [{at: 14, say: ['It’s past the car park. Everything good is past a car park.']}, {at: 188, say: ['Mind the boards. They talk.']}]
}
export const arrived = {
  hide: () => ['I’m not there. I’m never there. Thermos should still be warm, but.', 'Have a look in the book. End of July.'],
  mound: () => ['See the city? That’s where you’ll be sitting down all day. Have a good look at the lake first.'],
  boardwalk: () => ['Quiet, isn’t it. That’s what it was like before you lot.', 'Bit boring, to be honest.']
}
/** Said as a sign comes up. */
export function nearSign(p, me, mate) {
  if (p === me) return ['Had all this jarrah left from the old fence. So. That one’s yours. Go on, have a look.']
  if (p === mate) return [`That sign there’s ${p.call}’s. I’ll get to the signs.`]
  return [fill(people[p.name]?.says?.[0] ?? atSign(p, false, me)[0], me)]
}
/** The last scene. Pop has come down to see for himself. */
export const finale = me => ({
  who: 'Pop',
  say: ['That’s me. On the crates. Shorter than I sound, I know.', 'I came down to lodge my complaint in person.', 'Then I stood here and watched you all come in. Every one of those signs set an alarm and turned up in the dark.',
    me ? 'You’re not the noise outside my window any more. You’re Wednesday.' : 'You weren’t even in the book. You came anyway. That’s how it starts.', {text: 'So have a look at who’s standing next to you.', look: [-38, 40]}, {text: 'And then come here.', look: 0}],
  hug: 'Give Pop a hug', after: ['Hm. Not bad. Do it properly next week and I’ll bring a cake.', 'Complaint withdrawn.']
})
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
/** For anything that may turn up on the lake, whoever is talking. */
export const WILD = {
  magpie: 'Magpie, giving it everything. It’s October, so be polite.', bike: 'Somebody rode here to go for a run. Have a think about that.', galahs: 'Galahs. Pink, loud and up before the sun. They’d fit right in.',
  beeeater: 'Bee-eaters. Flew all the way down from the north to live in a hole in our hill.', kite: 'Black-shouldered kite. Holds dead still up there. Great core.', swamphen: 'Swamphen. Red beak, big feet, no manners.',
  ibis: 'Ibis. Show some respect. It knows where the bins are.', coot: 'That’s a coot. As in bald as a.', duck: 'Ducks. Not a morning person among them.', pelican: 'Pelican. Brings its own esky.',
  egret: 'Egret. Stands still for an hour and calls it fishing.', muskduck: 'Musk duck. Blink and it’s under.', frogmouth: 'Tawny frogmouth. Thinks we think it’s a branch.',
  pony: 'Morning, pony. No, we haven’t got any carrots.', kookaburra: 'Kookaburra. I don’t know what’s so funny.'
}
export const spotted = {
  wagtail: 'Willie wagtail. Weighs about as much as a Tim Tam and runs the whole lake.',
  turtle: 'Oblong turtle. That’s its real name. Somebody had one look and gave up.',
  swans: 'Black swans. Proper colour for one. Mind the little ones.',
  ...WILD
}
/** Who goes upside down on the grass at the end of the lap: {who, how: 'head' or 'hand', name, tag}. */
export const upside = []
/** The line for something you spotted. Ids may say more than the kind, as in `coot-2`. */
export const spotLine = (bank, id) => bank[id] ?? Object.entries(bank).find(([k]) => id.includes(k))?.[1] ?? 'Good spot.'
/** What someone is called to their face: their name without the crown or whatever else the sheet puts after it. */
export const callOf = name => name.replace(/[^\p{L}\p{N} .'’-]/gu, '').trim() || name
