import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 for(const [width,height,layout,key,baseline] of [[390,395,844,'keyboard','after-3'],[568,124,320,'landscape','before-landscape']]){
 for(const [mode,folder] of [['previous','reviews/'+baseline+'/'],['current','']]){
  const p=await browser.newPage()
  await p.setOfflineMode(true)
  await p.setViewport({width,height:layout,isMobile:true,hasTouch:true,deviceScaleFactor:2})
  await p.goto(new URL('../'+folder+'index.html#finish',import.meta.url).href)
  await p.waitForSelector('#warehouse',{visible:true})
  await p.click('#warehouse')
  await p.focus('#search')
  const count=await p.evaluate(async height=>{
   const viewport=window.visualViewport
   Object.defineProperties(viewport,{height:{value:height},offsetTop:{value:36}})
   viewport.dispatchEvent(new Event('resize'))
   await document.fonts.ready
   const limit=document.getElementById('scroll').getBoundingClientRect().bottom
   return [...document.querySelectorAll('tbody tr')].filter(el=>el.getBoundingClientRect().bottom<=limit).length
  },height)
  const path=fileURLToPath(new URL('../frames/'+key+'-'+mode+'.jpg',import.meta.url))
  await p.screenshot({path,clip:{x:0,y:36,width,height},quality:92})
  console.log(key,mode,count,'whole rows')
  if(mode==='current')assert(count>=(width===390?4:1))
  await p.close()
 }
 }
}finally{await browser.close()}
