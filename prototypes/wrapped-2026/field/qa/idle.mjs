import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const mode='after'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
const page=await browser.newPage(),errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log('Error',e.message.slice(0,220))})
await page.setViewport({width:1280,height:760})
await page.evaluateOnNewDocument(()=>{
 window.paints=0
 const OldContext=AudioContext
 window.AudioContext=class extends OldContext{
  constructor(){super();window.audio=this}
 }
 const proto=WebGL2RenderingContext.prototype
 for(const k of ['drawArrays','drawElements']){
  const f=proto[k]
  proto[k]=function(...args){
   if(!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING))window.paints++
   return f.apply(this,args)
  }
 }
})
const url=pathToFileURL(root+'/index.html').href
await page.goto(url+'#inlet')
await page.waitForSelector('#hud:not([hidden])',{timeout:16000})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const count=()=>page.evaluate(()=>window.paints)
await wait(2000)
const a=await count()
await wait(3200)
const b=await count()
console.log(mode,'3.2s paused on deck or bank, framebuffer draws',b-a,'since open',b)
assert(b>0)
assert.equal(a,b)
const still=async label=>{
 const start=await count()
 await wait(950)
 assert.equal(await count(),start,label)
 console.log('PASS zero draws',label)
}
const changed=async (before,label)=>{
 await page.waitForFunction(n=>window.paints>n,{},before)
 console.log('PASS redraw',label)
}
const dist=()=>page.$eval('#scrub',el=>Number(el.value))
assert.equal(await dist(),1802.2)
await page.click('#sound')
await page.waitForFunction(()=>window.audio?.state==='running')
await wait(250)
await still('sound enabled')
const before=await count()
await page.mouse.move(515,330);await page.mouse.down();await page.mouse.move(640,372,{steps:6});await page.mouse.up()
await changed(before,'drag')
await wait(1400);await still('after drag')
const c=await count()
await page.click('#weather')
await changed(c,'weather')
const d=await count()
await page.setViewport({width:1018,height:750})
await changed(d,'resize')
await page.keyboard.press('ArrowRight')
await page.waitForFunction(()=>+document.getElementById('scrub').value>1807)
await page.click('#play')
await page.waitForFunction(()=>+document.getElementById('scrub').value>1809)
await page.click('#play')
const at=await dist()
await wait(1700);await still('paused run')
assert.equal(await dist(),at)
await page.click('#play')
await wait(250)
const tab=await browser.newPage()
await tab.bringToFront()
await page.waitForFunction(()=>document.hidden,{polling:100,timeout:4000})
await wait(350)
assert.deepEqual(await page.evaluate(()=>[audio.state,document.querySelector('#play').ariaLabel]),['suspended','Play'])
await still('hidden')
await page.bringToFront();await tab.close()
await wait(250);await still('return to tab')
await page.goto(url+'#runner7')
await page.waitForSelector('#story:not([hidden])')
await wait(1800)
await still('at a marker')
await page.click('#apart')
await page.waitForFunction(()=>+document.querySelector('#scrub').value>1794)
console.log('PASS resume from marker')
assert.deepEqual(errors,[])
}finally{await browser.close()}
