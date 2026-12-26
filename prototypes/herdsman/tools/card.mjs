// The picture that a chat shows beside the link, and the icon for a phone's home screen: node tools/card.mjs, after a build. Both go to private/, where tools/site.mjs finds them.
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), keep = (name, bytes) => { writeFileSync(new URL('../private/' + name, import.meta.url), bytes); console.log(name, (bytes.length / 1e3).toFixed(0), 'kB') }
const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), s = await serve(0), p = await (await b.newContext({viewport: {width: 1200, height: 630}})).newPage()
await p.addInitScript(() => { window.paused = true }); await p.goto(s.url); await p.waitForFunction(() => window.lap, null, {timeout: 120000})
// The causeway, with water on both sides, just after sunrise.
await p.evaluate(async () => {
  const idle = async () => { while (lap.busy) await new Promise(r => setTimeout(r, 20)) }; await lap.setOut(); await idle(); await lap.travel(1300); await idle(); for (let i = 0; i < 50; i++) lap.update(.033); lap.world.render.fresh = true; lap.world.settle()
  const h = document.getElementById('name').cloneNode(true); h.id = 'card'; h.style.cssText = `position:absolute;left:56px;top:44px;margin:0;font:${getComputedStyle(document.getElementById('name')).font};font-size:104px;line-height:1;color:#f1e8d4;text-shadow:0 2px 26px rgba(20,24,30,.55);z-index:99`
  const css = document.createElement('style'); css.textContent = 'body>*:not(#view,#card){display:none!important}'; document.head.append(css); document.body.append(h)
})
keep('card.jpg', await p.screenshot({type: 'jpeg', quality: 84}))
// The club's sock, as in the icon of fctc.fun, filling the square.
await p.setViewportSize({width: 180, height: 180}); await p.setContent('<body style="margin:0;background:linear-gradient(#1c1410 30%,#ffd23f 0 43%,#1c1410 0 48%,#ff7a30 0 61%,#1c1410 0 66%,#e8442c 0 79%,#1c1410 0)">'); keep('icon.png', await p.screenshot())
await b.close(); s.close()
