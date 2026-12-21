import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const url=pathToFileURL(process.argv[2]||'index.html').href
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await browser.newPage()
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 await p.setOfflineMode(true)
 await p.evaluateOnNewDocument(()=>{
  const proto=WebGL2RenderingContext.prototype
  window.counts={calls:0,triangles:0,canvasPixels:0,writes:0,uploads:0}
  for(const op of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const draw=proto[op]
   proto[op]=function(...args){
    counts.calls++
    if(args[0]===this.TRIANGLES)counts.triangles+=args[op.includes('Arrays')?2:1]*(op.endsWith('Instanced')?args.at(-1):1)/3
    return draw.apply(this,args)
   }
  }
  const original=proto.bufferSubData
  proto.bufferSubData=function(target,offset,data,start=0,length=0){
   if(target===this.ARRAY_BUFFER)counts.uploads+=(length||data.length-start)*data.BYTES_PER_ELEMENT
   return original.apply(this,arguments)
  }
  const paint=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(...args){
   if(args[0]==='2d'&&!this.seen){counts.canvasPixels+=this.width*this.height;this.seen=true}
   return paint.apply(this,args)
  }
 })
 await p.goto(url+'#lane')
 await p.waitForSelector('#hud:not([hidden])')
 console.log('Startup',await p.evaluate(()=>counts))
 const result=await p.evaluate(async()=>{
  const frame=()=>new Promise(requestAnimationFrame)
  const results=[]
  const listener=new MutationObserver(list=>counts.writes+=list.length)
  listener.observe(document.getElementById('hud'),{attributes:true,subtree:true,characterData:true,childList:true})
  for(const name of ['pearson','crossing','entrance','m1802','bridge','m3550','m5100','m6930','return','doors','finish','lane']){
   await frame()
   counts.calls=counts.triangles=counts.writes=counts.uploads=0
   await new Promise(resolve=>{addEventListener('hashchange',resolve,{once:true});location.hash=name})
   await frame();await frame()
   results.push({name,...counts})
  }
  return results
 })
 console.table(result)
 assert(result.every(x=>x.calls>0&&x.triangles>0))
 for(const key of ['calls','triangles','writes','uploads'])console.log(key,result.reduce((n,x)=>n+x[key],0))
}finally{await browser.close()}
