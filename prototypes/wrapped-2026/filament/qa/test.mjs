import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {year} from '../../field/source/year.js'
const fit=JSON.parse(await readFile(new URL('fit.json',import.meta.url)))
const server=process.argv[2],url=server?server+'/filament.html':new URL('../index.html',import.meta.url).href
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>{console.log(e.stack.slice(0,400));errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
 p.setDefaultTimeout(25000)
 const size=(width,height)=>p.setViewport({width,height})
 await size(1300,806)
 await p.evaluateOnNewDocument(()=>{
  window.draws=0
  const proto=WebGL2RenderingContext.prototype
  for(const k of ['drawArrays','drawElements']){
   const f=proto[k]
   proto[k]=function(...args){
    if(!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING))window.draws++
    return f.apply(this,args)
   }
  }
 })
 if(!server)await p.setOfflineMode(true)
 await p.goto(url)
 await p.waitForSelector('#hud:not([hidden])')
 const click=selector=>p.click(selector)
 const value=()=>p.$eval('#scrub',el=>+el.value)
 const seek=async m=>{
  await p.$eval('#scrub',(el,m)=>{el.value=m;el.dispatchEvent(new Event('input',{bubbles:true}))},m)
  await p.waitForFunction(m=>Math.abs(+document.querySelector('#scrub').value-m)<.01,{},m)
  await wait(120)
 }
 const paused=async msg=>{
  await wait(610)
  const a=await p.evaluate(()=>window.draws)
  await wait(1150)
  const v=await p.evaluate(()=>window.draws)
  assert(a>0);assert.equal(a,v)
  console.log('PASS at rest',msg,v-a,'frames')
 }
 const visible=async sel=>p.waitForSelector(sel,{visible:true})
 const fits=async w=>{
  const clipped=await p.evaluate(()=>{
   const list=[...document.querySelectorAll(document.querySelector('dialog[open]')?'dialog[open] input,#dismiss':'#hud button,#scrub')].filter(x=>x.getClientRects().length)
   const missed=list.filter(el=>{
    const r=el.getBoundingClientRect()
    return r.left<-.1||r.right>innerWidth+.1||r.top<0||r.bottom>innerHeight+.1||
     !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   })
   const d=document.querySelector('dialog[open]')
   return [...missed.map(el=>el.id||el.textContent),...(d&&d.scrollWidth>d.clientWidth+1?['scroll']:[])]
  })
  assert.deepEqual(clipped,[],w+' missed '+clipped.join())
 }
 assert(Math.abs((await value())-fit.first)<.002)
 await paused('at the blue doors')
 await click('[data-rate="55"]')
 await p.waitForFunction(s=>+document.querySelector('#scrub').value>s+1,{},fit.first)
 await click('#play')
 const mark=await value()
 await wait(300);assert.equal(await value(),mark)
 await seek(fit.join-1)
 await click('[data-rate="55"]')
 await p.waitForFunction(n=>+document.querySelector('#scrub').value>n,{},fit.join)
 await click('#play')
 await seek(fit.end-1)
 await click('[data-rate="55"]')
 await p.waitForFunction(n=>+document.querySelector('#scrub').value>n+1,{},fit.end)
 await click('#play')
 await seek(fit.last-1.1)
 await click('[data-rate="55"]')
 await visible('#club-controls[data-arrived]')
 await paused('in the warehouse')
 console.log('PASS Fast, pause, cross GPX join, cross back, stop in room')
 for(const [w,h] of [[320,568],[390,844],[568,320],[852,393],[768,1024],[1366,850]]){
  await size(w,h);await wait(260)
  await fits(w)
  await click('#warehouse');await visible('#results');await fits(w)
  await click('#dismiss')
  console.log('PASS controls & dialog',w,h)
 }
 assert.equal(await p.$('[data-display]'),null)
 for(const clickCount of [1,2]){
  await p.mouse.click(190,390,{clickCount})
  await wait(200)
  assert(Math.abs(await value()-fit.last)<.002 && await p.$('#club-controls[data-arrived]'))
  assert.equal(await p.$('dialog[open]'),null)
 }
 console.log('PASS stray click and double click keep board')
 await p.mouse.click(683,425)
 await visible('#results')
 await click('#dismiss')
 console.log('PASS 3D picking on overhead board')
 await click('#warehouse')
 const counts=await p.evaluate(()=>[document.querySelectorAll('#rows tr').length,document.querySelectorAll('#rows button').length,document.querySelector('#summary').textContent])
 assert.deepEqual(counts,[31,29,'155CLUB RUNS1,283VISITS13,221.07KM'])
 await p.focus('#search')
 await wait(200)
 const draws=await p.evaluate(()=>window.draws)
 const target=Object.keys(year)[7]
 await p.type('#search',target.toUpperCase(),{delay:80})
 await wait(100)
 assert.equal(await p.evaluate(()=>window.draws),draws)
 console.log('PASS five search letters, zero new draws')
 assert.equal(await p.$$eval('#rows tr',a=>a.length),1)
 await click('#rows button')
 await visible('#story');assert.equal(await p.$eval('#runner',s=>s.textContent),target)
 assert.equal(await p.evaluate(()=>document.activeElement.id),'close')
 console.log('PASS club, 31 rows, 29 marker links, search and selection')
 await click('#reset')
 await click('#warehouse')
 await visible('#club-controls[data-arrived]')
 if(!server){
  for(const [i,name] of Object.keys(year).entries()){
   await p.evaluate(id=>location.hash='runner'+id,i+1)
   await p.waitForFunction(n=>document.querySelector('#runner').textContent===n,{},name)
   // The story title changes synchronously. The scrubber follows on the next paint.
   const expected=(i+.5)*fit.end/29-3.4
   await p.waitForFunction(m=>Math.abs(+document.querySelector('#scrub').value-m)<.002,{},expected)
   assert(Math.abs((await value())-expected)<.002)
  }
  await p.waitForFunction(()=>document.getElementById('next').title==='Club year')
  await click('#next');await visible('#club-controls[data-arrived]')
  console.log('PASS all 29 marker links and original GPX distances, then Club year')
 }
 assert.deepEqual(errors,[])
 console.log('PASS',server?'private':'offline','no browser errors')
}finally{await b.close()}
