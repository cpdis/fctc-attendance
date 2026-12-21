import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await browser.newPage()
 await p.setOfflineMode(true)
 await p.setViewport({width:1272,height:350})
 await p.goto(new URL('../review.html',import.meta.url).href)
 await p.evaluate(async()=>{
  const list=['west','crossing','inner'].map(id=>document.getElementById(id))
  const gallery=document.createElement('div')
  gallery.style='display:grid;grid-template-columns:repeat(3,1fr);padding:12px;gap:12px'
  document.body.replaceChildren(gallery)
  for(const item of list){
   const pic=item.querySelector('img'),caption=item.querySelector('h3')
   pic.loading='eager'
   caption.textContent=caption.textContent.replace(' ↗','')
   caption.style='font-size:28px;margin:0'
   item.querySelector('small').style='font-size:14px;margin:13px 0 0'
   item.querySelector('.map').remove()
   gallery.append(item)
   await pic.decode()
  }
  await document.fonts.ready
 })
 const h=await p.evaluate(()=>document.body.firstElementChild.offsetHeight)
 assert(h>240&&h<460)
 await p.screenshot({path:fileURLToPath(new URL('../triptych.jpg',import.meta.url)),clip:{x:0,y:0,width:1272,height:h},quality:94})
 console.log('Saved 3 local 3D views for review.')
}finally{await browser.close()}
