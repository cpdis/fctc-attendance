import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const base=pathToFileURL(process.argv[2]||'index.html').href
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await browser.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,120)))
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true})
 await p.setOfflineMode(true)
 await p.evaluateOnNewDocument(()=>{
  const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src')
  Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(url){
   if(url===window.localMaps?.shrub_02)window.releaseTexture=()=>src.set.call(this,url)
   else src.set.call(this,url)
  }})
 })
 for(const view of ['lane','bridge']){
  await p.goto(base+'?detail=balanced&test='+view+'#'+view)
  await p.waitForFunction(()=>!!window.releaseTexture)
  await new Promise(resolve=>setTimeout(resolve,750))
  const held=await p.$eval('#load',el=>!el.hidden)
  console.log(view,'waited for late shrub texture',held)
  assert(held)
  if(view==='bridge'){
   await p.evaluate(()=>new Promise(resolve=>{
    const canvas=document.getElementById('lake')
    window.ctrl=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    canvas.addEventListener('webglcontextlost',()=>resolve(),{once:true})
    ctrl.loseContext()
   }))
  }
  await p.evaluate(()=>releaseTexture())
  if(view==='bridge'){
   await p.waitForFunction(()=>document.getElementById('status').textContent.includes('Graphics paused'))
   await p.evaluate(()=>ctrl.restoreContext())
  }
  await p.waitForSelector('#hud:not([hidden])')
  assert.deepEqual(errors,[])
  console.log('PASS first paint',view)
 }
}finally{await browser.close()}
