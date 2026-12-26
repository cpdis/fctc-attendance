// An iPhone whose browser shows its bars: the page is 402 x 673, the screen 402 x 874, and the bars are glass. Nothing may be position:fixed, the picture has to go on
// below the page without anything in the page moving, the colour behind the clock has to follow the picture, and the names need their room.
//   node tools/glass.mjs [--page=dist/index.html]
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'

const file = process.argv.find(a => a.startsWith('--page='))?.slice(7) ?? fileURLToPath(new URL('../dist/index.html', import.meta.url)), {chromium} = createRequire(import.meta.url)('playwright'), faults = [], check = (ok, text) => { if (!ok) faults.push(text) }
const site = await serve(0, file), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
const open = async on => { const p = await (await browser.newContext({viewport: {width: 402, height: 673}, screen: {width: 402, height: 874}, hasTouch: true, isMobile: true})).newPage(); p.setDefaultTimeout(100000); p.on('pageerror', e => faults.push('error: ' + e.message)); await p.addInitScript(on => { window.glass = on; window.paused = true; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { while (lap.busy) await nap(10) } }, on); await p.goto(site.url); await p.waitForFunction(() => window.lap); return p }
const [p, q] = await Promise.all([open(true), open(false)])

// The title, as somebody sees it who has run before: that has the most buttons.
const names = await p.evaluate(async () => { loaded.sheet(true); await nap(700); document.querySelector('#names button:nth-child(7)').click(); document.querySelector('#over').hidden = false; await nap(60); const n = document.querySelector('#names'), r = n.getBoundingClientRect(), all = [...n.children]; return {whole: all.filter(b => b.getBoundingClientRect().bottom <= r.bottom).length, of: all.length, cut: all.filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent), low: innerHeight - document.querySelector('#roam').getBoundingClientRect().bottom} })
check(names.whole >= 16, `only ${names.whole} of ${names.of} names can be read`); check(!names.cut.length, `names cut off: ${names.cut}`); check(names.low >= 0, 'the last button is below the page')

const wide = () => p.evaluate(() => [innerWidth, innerHeight].join()); check(await wide() === '402,673', `the page has become ${await wide()}`)
const fixed = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => getComputedStyle(e).position === 'fixed').map(e => e.id || e.className)); check(!fixed.length, `position:fixed: ${fixed}`)
await p.evaluate(async () => { document.querySelector('#over').hidden = true; await lap.setOut(); await idle(); await lap.travel(1330); await idle(); for (let k = 0; k < 60; k++) lap.update(1 / 60) }); check(await wide() === '402,673', `on the run the page has become ${await wide()}`)

// The same moment with and without what lies below the page. Every dot of the page has to stay where it is, reflections and all.
const same = await p.evaluate(async () => {
  const c = document.querySelector('#view'), under = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--under')), W = innerWidth, H = innerHeight
  const take = async below => { lap.world.resize(W, H, 1, below); lap.world.settle(6); const i = new Image(); i.src = c.toDataURL(); await i.decode(); const x = Object.assign(document.createElement('canvas'), {width: W, height: H}).getContext('2d'); x.drawImage(i, 0, 0); return {tall: i.height, d: x.getImageData(0, 0, W, H).data} }
  const a = await take(0), b = await take(under); let sum = 0; for (let i = 0; i < a.d.length; i++) sum += Math.abs(a.d[i] - b.d[i]); let moved = 0; for (let i = 0; i < a.d.length - W * 4 * 2; i++) moved += Math.abs(a.d[i] - b.d[i + W * 4 * 2])
  return {under, tall: b.tall - a.tall, off: sum / a.d.length, moved: moved / a.d.length, reach: c.getBoundingClientRect().height - H} })
check(same.under === 80, `goes on for ${same.under} px`) /* the browser here has no bars to put away, so all of it is what is added for the home bar */; check(same.tall === same.under && Math.round(same.reach) === same.under, 'the picture does not reach as far as it should'); check(same.off < 2 && same.off < same.moved * .7, `the page is not the same picture: ${same.off.toFixed(2)} off, ${same.moved.toFixed(2)} when moved by two dots`)

// The colour behind the clock, with the page running by itself.
const tone = await p.evaluate(async () => {
  const now = () => getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number), c = document.querySelector('#view'); window.paused = false; await nap(5000); const run = now(); window.paused = true; await nap(200); lap.world.render(0); const x = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d'); x.drawImage(c, 0, 0, c.width, 1, 0, 0, 1, 1); const top = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3)
  window.paused = false; document.querySelector('#b-set').click(); await nap(2500); const set = now(); return {run, top, set, brow: getComputedStyle(document.querySelector('#brow')).color.match(/\d+/g).map(Number)} })
check(tone.run.every((v, i) => Math.abs(v - tone.top[i]) < 24), `behind the clock ${tone.run}, along the top of the picture ${tone.top}`); check(tone.set.join() === '17,20,15', `behind the clock ${tone.set} over the settings`); check(tone.set.join() === tone.brow.join(), 'the edge of the picture runs out into another colour')

// And none of it anywhere else.
const plain = await q.evaluate(async () => { await lap.setOut(); await idle(); lap.update(.02); return {h: document.querySelector('#view').getBoundingClientRect().height, brow: getComputedStyle(document.querySelector('#brow')).display, all: [document.documentElement.scrollWidth, document.documentElement.scrollHeight].join()} }); check(plain.all === '402,673', `without glass bars the page runs out to ${plain.all}`); check(plain.h === 673 && plain.brow === 'none', `without glass bars the picture is ${plain.h} tall`)
// Held sideways there is even less height.
const side = await (async () => { const r = await (await browser.newContext({viewport: {width: 750, height: 340}, hasTouch: true, isMobile: true})).newPage(); await r.addInitScript(() => { window.paused = true }); await r.goto(site.url, {waitUntil: 'domcontentloaded'}); await r.waitForSelector('#roam'); await r.evaluate(() => document.fonts.ready)
  return r.evaluate(async () => { loaded.sheet(true); await new Promise(done => setTimeout(done, 700)); document.querySelector('#over').hidden = false; document.querySelector('#start').textContent = 'Carry on from the Wildlife Centre'; const n = document.querySelector('#names'), b = n.getBoundingClientRect(); return {whole: [...n.children].filter(e => e.getBoundingClientRect().bottom <= b.bottom + 1).length, cut: [...document.querySelectorAll('.pick button')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent), low: innerHeight - document.querySelector('#roam').getBoundingClientRect().bottom} }) })()
check(side.whole >= 12 && !side.cut.length && side.low >= 0, `held sideways: ${JSON.stringify(side)}`)
console.log(JSON.stringify({names, side, same, tone})); console.log(faults.length ? faults.map(f => '✗ ' + f).join('\n') : '✓ glass bars'); await browser.close(); site.close(); process.exit(faults.length ? 1 : 0)
