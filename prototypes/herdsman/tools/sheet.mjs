// The start screen on a phone: the warehouse first, and the names in a sheet at the bottom edge that comes up under your finger. All of it has to work while the rest
// of the page is still on its way, so nothing here waits for the lake.
//   node tools/sheet.mjs [--page=dist/index.html]
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'

const file = process.argv.find(a => a.startsWith('--page='))?.slice(7) ?? fileURLToPath(new URL('../dist/index.html', import.meta.url)), {chromium} = createRequire(import.meta.url)('playwright'), faults = [], check = (ok, text, seen) => { if (!ok) faults.push(`${text}: ${JSON.stringify(seen)}`) }
const site = await serve(0, file), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), settled = 560
const open = async (width, height, phone = true) => { const context = await browser.newContext({viewport: {width, height}, hasTouch: phone, isMobile: phone}), p = await context.newPage(); p.on('pageerror', e => faults.push('error: ' + e.message)); await p.addInitScript(() => { window.paused = true }); await p.goto(site.url, {waitUntil: 'commit'}); await p.waitForSelector('#roam', {state: 'attached'}); await p.waitForTimeout(300); return [p, await context.newCDPSession(p)] }
const [p, cdp] = await open(402, 673), HIGH = 673, touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: y === undefined ? [] : [{x, y}]})
const see = q => q.evaluate(() => { const r = document.querySelector('.pick').getBoundingClientRect(); return {open: document.querySelector('#title').classList.contains('open'), said: document.querySelector('#lip').getAttribute('aria-expanded'), top: Math.round(r.top), list: Math.round(document.querySelector('#names').scrollTop), slid: scrollY + document.body.scrollTop} })
/** A finger from here to there. `held` is where the sheet stood just before it was let go; a flick is let go at once. */
const drag = async (x, from, to, ms, rest = 0) => { await touch('touchStart', x, from); const n = Math.max(3, Math.round(ms / 25)); for (let k = 1; k <= n; k++) { await touch('touchMove', x, from + (to - from) * k / n); await p.waitForTimeout(ms / n) } const held = rest ? (await p.waitForTimeout(rest), (await see(p)).top) : null; await touch('touchEnd'); await p.waitForTimeout(settled); return {held, ...await see(p)} }
let s = await see(p); const low = s.top; check(!s.open && low > HIGH * .75 && low < HIGH - 90, 'at first the names leave no room for the warehouse, or cannot be seen themselves', s)
check(await p.evaluate(() => { const g = document.querySelector('#still'); return getComputedStyle(g).backgroundImage.startsWith('url(') }), 'there is no first picture', null)

s = await drag(200, 400, 220, 250, 150); check(Math.abs(s.held - (low - 174)) < 12, 'the sheet does not follow the finger', s); s = await drag(200, 400, 120, 250, 150); check(s.open && s.said === 'true' && s.top < HIGH * .3, 'a swipe up on the warehouse does not bring up the names', s); const high = s.top
s = await drag(100, 480, 330, 300); check(s.open && s.list > 60, 'the list does not scroll', s); s = await drag(100, 330, 400, 200); check(s.open && s.top === high, 'scrolling back takes the names away', s)
await p.evaluate(() => { document.querySelector('#names').scrollTop = 0 }); await p.waitForTimeout(80); s = await drag(100, 300, 580, 250, 150); check(!s.open && s.top === low, 'a pull from the top of the list does not put the names away', s)
s = await drag(200, 600, 570, 400, 150); check(!s.open, 'a small slow push brings them up', s); s = await drag(200, 620, 550, 50); check(s.open, 'a flick does not bring them up', s)
await p.touchscreen.tap(200, 90); await p.waitForTimeout(settled); s = await see(p); check(!s.open, 'a tap on the warehouse does not put them away', s)
await p.touchscreen.tap(60, HIGH - 25); await p.waitForTimeout(settled); s = await see(p); check(s.open && await p.evaluate(() => loaded.pick ?? document.querySelector('#names [aria-checked=true]')?.textContent), 'a tap on a name in the first row does not choose it and bring up the rest', s)
await p.tap('#lip'); await p.waitForTimeout(settled); s = await see(p); check(!s.open && s.said === 'false', 'the handle does not put them away', s)
await p.mouse.move(200, 300); await p.mouse.wheel(0, 60); await p.waitForTimeout(settled); s = await see(p); check(s.open, 'a wheel does not bring them up', s); await p.mouse.wheel(0, -60); await p.waitForTimeout(settled); s = await see(p); check(!s.open, 'a wheel does not put them away', s)
for (let k = 0; k < 3; k++) await p.keyboard.press('Tab'); await p.waitForTimeout(settled); s = await see(p); check(s.open && !s.slid && s.top === high, 'the Tab key does not bring them up, or moves the page', s)

const [side] = await open(844, 390); s = await see(side); check(!s.open && s.top > 390 * .7, 'held sideways the names leave no room for the warehouse', s)
const [desk] = await open(1280, 800, false); s = await see(desk); check(s.top < 400 && await desk.evaluate(() => getComputedStyle(document.querySelector('#lip')).display === 'none'), 'on a desk the names are not simply there', s)
console.log(faults.length ? faults.map(f => '✗ ' + f).join('\n') : `✓ the names come up from ${HIGH - low} px`); await browser.close(); site.close(); process.exit(faults.length ? 1 : 0)
