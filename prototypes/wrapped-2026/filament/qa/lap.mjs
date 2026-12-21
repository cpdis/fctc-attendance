import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {year} from '../../field/source/year.js'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
const ref=process.argv[2]
const url=ref?pathToFileURL(ref):new URL('../index.html',import.meta.url)
url.searchParams.set('detail','balanced')
const fit=JSON.parse(await readFile(new URL('./fit.json',import.meta.url)))
import {end} from '../../field/source/centreline.js'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
 await page.setOfflineMode(true)
 await page.setViewport({width:390,height:740,isMobile:true,hasTouch:true})
 // Step the actual animator and WebGL renderer on the same synthetic clock.
 // The count measures travel time in the simulation, never phone FPS.
 await page.evaluateOnNewDocument(()=>{
  let time=100,seq=0,queue=new Map()
  window.requestAnimationFrame=f=>{queue.set(++seq,f);return seq}
  window.cancelAnimationFrame=id=>queue.delete(id)
  window.step=()=>{const work=queue;queue=new Map();time+=139;for(const f of work.values())f(time)}
 })
 await page.goto(url.href)
 await page.waitForFunction(()=>!document.querySelector('#hud').hidden,{polling:100})
 const result=await page.evaluate(async({order,end,first,last,club})=>{
  const $=id=>document.getElementById(id)
  const expect=(ok,msg)=>{if(!ok)throw Error(msg)}
  const dist=()=>+$('scrub').value
  let frames=0,biggest=0,prev=first
  const nextFrame=()=>{
   window.step();frames++
   const d=dist()-prev
   expect(d>=0&&d<7,'Jump near '+prev)
   biggest=Math.max(d,biggest);prev=dist()
  }
  document.querySelector('[data-rate="55"]').click()
  for(let i=0;i<order.length;i++){
   let guard=0
   while($('story').hidden&&guard++<270)nextFrame()
   const name=order[i],target=(i+.5)*end/order.length-3.4
   expect(Math.abs(dist()-target)<.003,'Position at '+name+' was '+dist())
   expect($('runner').textContent===name&&!$('story').hidden,'Person '+name)
   expect($('stopNumber').textContent.startsWith(String(i+1).padStart(2,'0')),'Number '+name)
   const tabs=$('chapters').children
   tabs[1].click()
   expect($('graph').children.length===12,'Months '+name)
   for(const btn of $('graph').children){
    btn.click()
    expect(!/undefined|NaN| on 0 /.test($('pageText').textContent),'Empty month '+name)
   }
   tabs[2].click()
   expect($('graph').children.length===46,'Wednesdays '+name)
   tabs[0].click()
   if(i===6)$('apart').click()
   else $('play').click()
   if(i%3===0)await new Promise(r=>setTimeout(r,5))
  }
  while(dist()<last-.001&&frames<4500)nextFrame()
  expect($('loc').textContent===(club?'Back at Filament':'Lap complete'),'No finish')
  expect($('play').getAttribute('aria-label')==='Play','Did not stop')
  expect(Math.abs(dist()-last)<.002,'Stopped short')
  const final=dist()
  $('next').click();window.step()
  expect($('runner').textContent===order[0]&&!$('story').hidden,'Wrap to 01')
  $('reset').click();window.step();expect(Math.abs(dist()-first)<.002,'Reset')
  return {markers:order.length,final,frames,step:biggest}
 },{order:Object.keys(year),end,first:ref?0:fit.first,last:ref?end:fit.last,club:!ref})
 console.log('PASS full lap, every marker, monthly and Wednesday panels, reset, wrap',result)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
