import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url)
const remote=process.argv[2]
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage()
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(new URL('review.html',root).href)
 await p.$$eval('#architecture details',list=>list.forEach(el=>el.open=true))
 assert.equal(await p.$$eval('.pair',list=>list.length),14)
 for(const width of [390,1250]){
  await p.setViewport({width,height:810})
  await p.evaluate(async()=>{
   const images=[...document.querySelectorAll('#architecture img')]
   for(const i of images)i.loading='eager'
   await Promise.all(images.map(i=>i.decode()))
  })
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  console.log('PASS',width,'local guide and 14 image pairs')
 }
 await p.evaluate(()=>scrollTo(0,0))
 const base=remote?remote+'/lap.html':new URL('index.html',root).href
 await p.goto(base+'?look=76#m4908',{waitUntil:'domcontentloaded'})
 await p.waitForSelector('#hud:not([hidden]) #mini.map-line')
 const azimuth=()=>p.$eval('#mini .dot',el=>Number(el.getAttribute('transform').match(/rotate\((.*?)\)/)[1]))
 const s=()=>p.$eval('#scrub',el=>+el.value)
 assert.equal(await s(),4908)
 const angle=await azimuth()
 await p.screenshot({path:fileURLToPath(new URL('desktop-buildings.jpg',root)),quality:92})
 await p.click('#play')
 await p.waitForFunction(()=>+document.querySelector('#scrub').value>4914)
 await p.click('#play')
 assert(Math.abs(Math.cos(((await azimuth())-angle)*Math.PI/180))<.69)
 console.log('PASS 4.908 km link, outline tracks turn back to path')
 // Inspect the actual shared camera before changing anything in the journal.
 await p.evaluateOnNewDocument(()=>addEventListener('message',e=>{
  if(e.data?.channel==='lap')window.lastAngle=[e.data.s,e.data.yaw,e.data.pitch]
 }))
 const field=remote?remote+'/field.html':new URL('field.html',root).href
 await p.goto(field+'?map=streets&look=76#m4908',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.lastAngle?.[0]===4908)
 const [,yaw,pitch]=await p.evaluate(()=>window.lastAngle)
 assert(Math.abs(yaw+76*Math.PI/180)<1e-6&&pitch===.074)
 await p.screenshot({path:fileURLToPath(new URL('desktop-field.jpg',root)),quality:92})
 console.log('PASS same opening angle in Field Notes')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
