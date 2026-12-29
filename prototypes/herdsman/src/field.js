// Marty's list: every animal there is to find on the lap and in the lake, and every bird there is to hear. What you have found is in ink, with the day.
// The rest is in pencil, with a hint where to look. It outlasts the lap: it is kept on your own phone, whoever you run as.
import {day} from './story.js'
import {$, el} from './dom.js'

/** kind: name, where to look, and whose song it is in src/birds.js. What nobody points out to you is found by hearing it: `ear`. */
const SHEET = [
  ['On the water', {
    swans: ['Black swans', 'Out on the open water, the young ones grey', 'swan'], pelican: ['Pelicans', 'A long way out, or very high up'], egret: ['Great egret', 'In the shallows, not moving at all'], cormorant: ['Little pied cormorant', 'On a stump in the water'],
    grebe: ['Great crested grebe', 'Low on the water, and then gone'], muskduck: ['Musk duck', 'From the bird hide, and be patient'], duck: ['Black ducks', 'Wherever there is water', 'duck'], coot: ['Coots', 'Wherever there are ducks', 'coot'], swamphen: ['Purple swamphen', 'Where the reeds begin', 'swamphen']
  }],
  ['On land', {
    magpie: ['Magpie', 'On any lawn', 'magpie'], wagtail: ['Willie wagtail', 'On the path, just ahead of you', 'wagtail'], ibis: ['White ibis', 'On wet grass'], corella: ['Little corellas', 'On the grass, all of them at once', 'corella'], galahs: ['Galahs', 'In the first few hundred metres, on the right'],
    beeeater: ['Rainbow bee-eaters', 'At the dirt mound, where the sand is steep'], kite: ['Black-shouldered kite', 'Over the dirt mound, hanging in the air'], frogmouth: ['Tawny frogmouth', 'By the bird hide, being a branch'], kookaburra: ['Kookaburra', 'Past the pony club, on the right', 'kookaburra'],
    turtle: ['Oblong turtle', 'By the timber bridge, on a log'], pony: ['A pony', 'At the pony club fence']
  }],
  ['Heard more than seen', {
    warbler: ['Reed warbler', 'In the reeds, and it doesn’t stop', 'warbler', 1], grassbird: ['Little grassbird', 'Deep in the reeds, three sad notes', 'grassbird', 1], wattlebird: ['Red wattlebird', 'In the gums, like somebody with a cough', 'wattlebird', 1], ringneck: ['Twenty-eight', 'It says its own name', 'ringneck', 1],
    lorikeet: ['Rainbow lorikeets', 'Overhead, in a hurry', 'lorikeet', 1], peewee: ['Magpie-lark', 'On the lawns, two birds taking turns', 'peewee', 1], raven: ['Raven', 'Up high, complaining', 'raven', 1], dove: ['Laughing dove', 'Round the houses and the car parks', 'dove', 1]
  }],
  ['In the lake', {
    minnow: ['Western minnows', 'You’ll have to get wet'], perch: ['Western pygmy perch', 'Between the weeds'], nightfish: ['Nightfish', 'Near the bottom'], cobbler: ['Freshwater cobbler', 'On the bottom, with whiskers'], bream: ['Black bream', 'Over the lost city'], snake: ['Tiger snake', 'At the top, in no hurry'],
    crocodile: ['Saltwater crocodile', 'Something lying very still', null, 0, 'Somebody large'], shark: ['Great white shark', 'Keep swimming', null, 0, 'Somebody larger']
  }]
]
export const ALL = Object.assign(Object.create(null), ...SHEET.map(([, of]) => of)), KEY = 'lap-field'
export const kindOf = id => { const k = id.split('-')[0]; return ALL[k] ? k : null }

export class Field {
  /** `store` keeps it. What is there may be from an older page or no list at all. */
  constructor(store) { this.store = store; this.got = Object.create(null); try { for (const [k, d] of Object.entries(JSON.parse(store.get(KEY) ?? '{}'))) if (ALL[k] && /^\d{4}-\d\d-\d\d$/.test(d)) this.got[k] = d } catch { /* begins empty */ } }
  /** Writes something down. True if it was not on it yet. */
  found(id) { const k = kindOf(id); if (!k || this.got[k]) return false; this.got[k] = today(); this.store.set(KEY, JSON.stringify(this.got)); return true }
  /** A bird has sung near you. Only those that nobody points out count by ear. */
  hears(song) { return !!ALL[song]?.[3] && this.found(song) }
  get count() { return Object.keys(this.got).length }
  get all() { return Object.keys(ALL).length }
  /** On paper. `play` lets one of them sing, and is there only while there is sound. */
  draw(play) {
    const root = $('page'), h = el('h2', 'Marty’s list'); h.id = 'book-name'; root.textContent = ''; root.append(h, el('p', `${this.count} of ${this.all} found${this.count < this.all ? '. The rest is in pencil.' : '. That’s all of them.'}`), el('p', play ? 'Tap one with a note to hear a real one sing.' : 'Turn the sound on in the settings and you can hear them.', 'note'))
    for (const [title, of] of SHEET) {
      const ul = el('ul', null, 'field'); root.append(el('h3', title), ul)
      for (const [k, [name, hint, song, ear, before]] of Object.entries(of)) {
        const d = this.got[k], li = el('li', null, d ? 'got' : ''), b = el(song && play ? 'button' : 'div'); b.append(el('b', d ? name : before ?? name), el('small', d ? `${ear ? 'Heard' : 'Seen'} ${day(d)}` : hint)); li.append(b); ul.append(li)
        if (song && play) { b.append(note()); b.onclick = () => { for (const o of root.querySelectorAll('.sings')) o.classList.remove('sings'); b.classList.add('sings'); play(song).then(s => setTimeout(() => b.classList.remove('sings'), s * 1000)) } }
      }
    }
  }
}
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') }
/** A quaver, drawn with the same pen. */
const note = () => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M10 18V5.500c3 .3 6 2 6.500 5.500M10 18c0 1.700-1.400 2.700-3 2.700s-2.600-.9-2.500-2.200c.1-1.400 1.600-2.400 3.200-2.300 1.300 0 2.300.7 2.300 1.800z'); s.append(p); return s }
