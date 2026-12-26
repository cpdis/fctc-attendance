// The pages that slide in: signs, map, settings. Each can be turned round halfway without a jump, a tap beside it puts it away, a sheet on a phone follows the finger,
// and nothing moves while the page comes up.
//   node tools/panels.mjs [phone|desk] [--page=dist/index.html]      both, one after the other, if you name none
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'

const file = process.argv.find(a => a.startsWith('--page='))?.slice(7) ?? fileURLToPath(new URL('../dist/index.html', import.meta.url)), named = process.argv.slice(2).filter(a => !a.startsWith('--')), {chromium} = createRequire(import.meta.url)('playwright')
const site = await serve(0, file), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); let bad = 0

for (const what of named.length ? named : ['phone', 'desk']) {
  const phone = what === 'phone', faults = [], check = (ok, text) => { if (!ok) faults.push(text) }
  const context = await browser.newContext(phone ? {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true} : {viewport: {width: 1280, height: 800}}), p = await context.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => faults.push(e.message))
  await p.addInitScript(() => { window.paused = true; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { while (lap.busy) await nap(10) }; window.shift = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) shift += e.value }).observe({type: 'layout-shift', buffered: true}) })
  await p.goto(site.url); await p.waitForFunction(() => window.lap); await p.waitForTimeout(1200)
  const shift = await p.evaluate(() => shift); check(shift < .03, `things move while it loads: ${shift.toFixed(3)}, .03 at most`)
  check(await p.evaluate(() => { const n = document.getElementById('names'); return n.classList.contains('down') === n.scrollHeight - n.clientHeight - n.scrollTop > 6 }), 'nothing says that there are more names below')
  const press = q => phone ? p.tap(q) : p.click(q); await press('#names button:nth-child(4)'); await p.waitForTimeout(300); await press('#start'); await p.evaluate(async () => { await nap(300); await idle(); for (let k = 0; k < 60; k++) lap.update(1 / 60) })

  // Open it, close it again on the way in, and look at every picture: it may go only so far from one to the next as its time allows, and has to be gone in the end.
  for (const [id, open, at] of [['set', '#b-set', 120], ['log', '#b-log', 200]]) {
    const r = await p.evaluate(([id, open, at]) => new Promise(done => { const e = document.getElementById(id), way = [], t0 = performance.now(); let turned = false; document.querySelector(open).click()
      const tick = () => { const t = performance.now() - t0, r = e.getBoundingClientRect(); if (r.width) way.push([t, r.x + r.y]); if (!turned && t > at) { turned = true; e.querySelector('.close').click() } if (t < 1000) requestAnimationFrame(tick); else done({way, gone: !e.getClientRects().length}) }; requestAnimationFrame(tick) }), [id, open, at])
    let worst = 0; for (let i = 1; i < r.way.length; i++) worst = Math.max(worst, Math.abs(r.way[i][1] - r.way[i - 1][1]) / Math.max(16, r.way[i][0] - r.way[i - 1][0])); const size = phone ? 844 : 1280
    check(r.gone, `#${id} is still there after it was closed`); check(worst < size / 60, `#${id} jumps when it is turned round: ${worst.toFixed(1)} px a millisecond`)
  }
  check(await p.evaluate(async () => { const e = document.getElementById('set'); for (let k = 0; k < 5; k++) { document.querySelector('#b-set').click(); await nap(90) } await nap(500); const open = !e.hidden, ok = open ? getComputedStyle(e).translate === 'none' || /^0px/.test(getComputedStyle(e).translate) : !e.getClientRects().length; if (open) e.querySelector('.close').click(); await nap(400); return ok }), 'five quick presses on the gear leave the settings halfway')

  const sign = () => p.evaluate(async () => { const g = lap.boards[5]; await lap.travel(g.s - 14); await idle(); for (let k = 0; k < 30; k++) lap.update(1 / 60); [...document.querySelectorAll('#prompts button')].find(b => b.textContent.includes(g.person.call))?.click(); for (let k = 0; k < 90; k++) lap.update(1 / 60); await nap(600); const e = document.getElementById('book'); for (const a of e.getAnimations()) await a.finished.catch(() => {}); return !e.hidden }), shut = () => p.evaluate(() => document.getElementById('book').hidden)
  check(await sign(), 'the sign does not open'); await (phone ? p.touchscreen.tap(195, 140) : p.mouse.click(300, 300)); await p.waitForTimeout(400); check(await shut(), 'a tap beside a sign does not put it away')

  if (phone) {
    const cdp = await context.newCDPSession(p), touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: y === undefined ? [] : [{x: 180, y}]}), book = f => p.evaluate(f)
    const drag = async (from, to, ms, n = 10) => { await touch('touchStart', from); for (let k = 1; k <= n; k++) { await touch('touchMove', from + (to - from) * k / n); await p.waitForTimeout(ms / n) } const held = await book(() => parseFloat(document.getElementById('book').style.translate.split(' ')[1]) || 0); await touch('touchEnd'); await p.waitForTimeout(500); return held }
    await sign(); const top = await book(() => document.getElementById('book').getBoundingClientRect().top), scroll = () => book(() => document.getElementById('book').scrollTop)
    const held = await drag(top + 30, top + 90, 600); check(held > 30, `the sheet does not follow the finger: ${held} px of 60`); check(!await shut(), 'a small slow push closes the sheet')
    await drag(top + 300, top + 100, 300); check(await scroll() > 60, 'the sheet does not scroll'); await drag(top + 150, top + 260, 300); check(!await shut(), 'scrolling back closes the sheet')
    await book(() => { document.getElementById('book').scrollTop = 0 }); await drag(top + 30, top + 130, 80, 4); check(await shut(), 'a flick does not close the sheet')
    await sign(); await drag(top + 30, top + 300, 700); check(await shut(), 'a long push does not close the sheet')
  }
  console.log(`${faults.length ? '✗' : '✓'} panels ${what}, shift while loading ${shift.toFixed(3)}`); for (const f of faults) console.log('   ' + f); bad += faults.length; await context.close()
}
await browser.close(); site.close(); process.exit(bad ? 1 : 0)
