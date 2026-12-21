import {fileURLToPath} from 'node:url'
import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url)
const server=process.argv[2]
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const errors=[],p=await browser.newPage()
 p.on('pageerror',e=>errors.push(e.message))
 await p.setViewport({width:1330,height:810})
 const url=server?server+'/field.html':new URL('field.html',root).href
 await p.goto(url+'?map=streets&gaps=1#m6930')
 await p.waitForFunction(()=>document.getElementById('reading').textContent.includes('1.5 /'))
 if(server){
  await p.waitForFunction(()=>Number(document.getElementById('count').textContent)>=23)
  console.log('Read only. Active field notes',await p.$eval('#count',el=>el.textContent))
 }
 const metrics=()=>p.$eval('#reading',el=>el.textContent)
 console.log('6930 m',await metrics())
 await p.click('#gaps');assert(await p.$eval('#offsets',el=>el.hidden))
 await p.click('#gaps')
 if(server)await p.screenshot({path:fileURLToPath(new URL('gaps-desktop.jpg',root)),quality:92})
 await p.evaluate(()=>location.hash='#m7520')
 await p.waitForFunction(()=>document.getElementById('reading').textContent.includes('/ 3.3'))
 console.log('7520 m',await metrics())
 for(const station of [1860,3555,4535]){
  await p.evaluate(s=>location.hash='#m'+s,station)
  await p.waitForFunction(s=>document.getElementById('offsets').title.startsWith('At '+s+' m'),{},station)
  assert.equal((await metrics()).match(/\/ 0\.0/g)?.length,2)
 }
 console.log('PASS water beneath all three main crossings')
 await p.evaluate(()=>location.hash='#m7520')
 await p.waitForFunction(()=>document.getElementById('reading').textContent.includes('/ 3.3'))
 for(const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1440,900]]){
  await p.setViewport({width,height,hasTouch:true,isMobile:true})
  await p.evaluate(()=>document.fonts.ready)
  await new Promise(ok=>setTimeout(ok,410))
  const issues=await p.evaluate(()=>[...document.querySelectorAll('.bar,header,#offsets,#map,#board,#reading')].filter(el=>el.offsetWidth&&(el.scrollWidth>el.clientWidth+2||el.clientHeight<11)).map(el=>el.id||el.className))
  assert.deepEqual(issues,[],String(width)+' px overflow '+issues)
  if(width===390&&server)await p.screenshot({path:fileURLToPath(new URL('gaps-phone.jpg',root)),quality:92})
 }
 console.log('PASS 6 sizes, toggle and live readout')
 if(server){
  await p.click('#list')
  const entries=await p.$$('#entries button')
  assert(entries.length>=23)
  console.log('PASS saved observations',entries.length)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
