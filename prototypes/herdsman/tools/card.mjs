// The picture that a chat shows beside the link, and the icon for a phone's home screen: node tools/card.mjs, after a build. Both go to private/, where tools/site.mjs finds them.
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), keep = (name, bytes) => { writeFileSync(new URL('../private/' + name, import.meta.url), bytes); console.log(name, (bytes.length / 1e3).toFixed(0), 'kB') }
const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), s = await serve(0), p = await (await b.newContext({viewport: {width: 1200, height: 630}})).newPage()
await p.addInitScript(() => { window.paused = true }); await p.goto(s.url); await p.waitForFunction(() => window.lap, null, {timeout: 120000})
// The causeway just before sunrise, with water on both sides. A chat shows this about as wide as a thumb is long, so it is taken with a long lens from well behind the bunch:
// that makes the runners large and brings them together. Nobody's sign is in it.
await p.evaluate(async () => {
  const idle = async () => { while (lap.busy) await new Promise(r => setTimeout(r, 20)) }, {world} = lap, {camera} = world, AT = 1282, BACK = 8, SIDE = .7, UP = 1.45, LENS = 19
  await lap.setOut(); await idle(); await lap.travel(AT - BACK); await idle(); lap.update(.01); const eye = camera.position.clone(); eye.x += Math.cos(world.yaw) * SIDE; eye.y += UP - 1.64; eye.z += Math.sin(world.yaw) * SIDE
  await lap.travel(AT); await idle(); for (let i = 0; i < 50; i++) lap.update(.033)
  const four = world.stage.bunch.list.filter(r => r.mesh.visible).map(r => ({x: r.x - eye.x, z: r.z - eye.z})).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 4), x = four.reduce((n, r) => n + r.x / 4, 0), z = four.reduce((n, r) => n + r.z / 4, 0)
  camera.position.copy(eye); camera.fov = LENS; camera.updateProjectionMatrix(); world.aim(Math.atan2(x, -z) + .02, .058); world.settle(12)
  const css = document.createElement('style'), {font} = getComputedStyle(document.getElementById('name')), card = document.createElement('div'); card.id = 'card'; card.innerHTML = '<b>The Wednesday Lap</b><i>FCTC 2026</i>'
  css.textContent = `body>*:not(#view,#card){display:none!important}#view{filter:brightness(1.07) saturate(1.14) contrast(1.03)}#card{position:absolute;inset:0;padding:40px 0 0 52px;color:#f1e8d4;text-transform:var(--caps);background:linear-gradient(rgba(28,62,128,.55),rgba(44,78,140,.3) 28%,rgba(70,100,150,0) 50%)}#card *{display:block;font:${font};line-height:1;text-shadow:0 2px 22px rgba(20,24,34,.5)}#card b{font-size:124px}#card i{font-size:52px;margin-top:12px}`; document.head.append(css); document.body.append(card)
})
keep('card.jpg', await p.screenshot({type: 'jpeg', quality: 86}))
// The club's sock, as in the icon of fctc.fun, filling the square.
await p.setViewportSize({width: 180, height: 180}); await p.setContent('<body style="margin:0;background:linear-gradient(#1c1410 30%,#ffd23f 0 43%,#1c1410 0 48%,#ff7a30 0 61%,#1c1410 0 66%,#e8442c 0 79%,#1c1410 0)">'); keep('icon.png', await p.screenshot())
await b.close(); s.close()
