import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await browser.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,160)))
 await p.setOfflineMode(true)
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
 // Count explicit WebGL allocations and frees. Never hold the handles.
 await p.evaluateOnNewDocument(()=>{
  const gl=WebGL2RenderingContext.prototype
  window.live={}
  for(const kind of ['Texture','Buffer','Framebuffer','Program']){
   live[kind]=0
   for(const op of ['create','delete']){
    const name=op+kind,original=gl[name]
    gl[name]=function(...args){
     const out=original.apply(this,args)
     if(op==='create'&&out)live[kind]++
     if(op==='delete'&&args[0])live[kind]--
     return out
    }
   }
  }
 })
 await p.goto(new URL('../index.html#lane',import.meta.url).href)
 await p.waitForSelector('#hud:not([hidden])')
 const snapshots=await p.evaluate(async()=>{
  const samples=[]
  const step=async id=>{
   document.getElementById(id).click()
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))
  }
  for(let pass=0;pass<6;pass++){
   for(let i=1;i<=29;i++){
    await step('next')
    if(document.getElementById('story').hidden)throw Error('Missed marker '+i)
   }
   await step('next')
   if(!document.querySelector('#club-controls[data-arrived]'))throw Error('Missed finish')
   await step('warehouse')
   await step('dismiss')
   await step('reset')
   samples.push({...live})
  }
  return samples
 })
 console.table(snapshots)
 assert.deepEqual(errors,[])
 // The first trip starts before all shadow views have ever been seen.
 // Compare four more complete trips with the same warm second trip.
 for(const pass of snapshots.slice(2))assert.deepEqual(pass,snapshots[1])
 console.log('PASS 174 marker visits and six list cycles. WebGL object counts stay level after warm-up.')
} finally{await browser.close()}
