import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
const url=pathToFileURL(process.argv[2]||'index.html').href
const fit=JSON.parse(await readFile(new URL('fit.json',import.meta.url)))
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
const errors=[],failures=[]
const check=(name,pass,info='')=>{
 console.log(pass?'PASS':'FAIL',name,info)
 if(!pass)failures.push(name)
}
try{
 const p=await browser.newPage()
 p.on('pageerror',e=>errors.push(e.message.slice(0,130)))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,140))})
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 await p.setOfflineMode(true)
 await p.evaluateOnNewDocument(()=>{
  window.paints=0
  const gl=WebGL2RenderingContext.prototype
  for(const op of ['drawArrays','drawElements']){
   const old=gl[op]
   gl[op]=function(...args){paints++;return old.apply(this,args)}
  }
 })
 await p.goto(url+'#lane')
 await p.waitForSelector('#hud:not([hidden])')
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const frames=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const at=()=>p.$eval('#scrub',el=>+el.value)
 const attr=(id,k)=>p.$eval('#'+id,(el,k)=>el.getAttribute(k),k)
 const go=async key=>{
  await p.evaluate(k=>new Promise(resolve=>{
   if(location.hash==='#'+k)return resolve()
   addEventListener('hashchange',()=>resolve(),{once:true});location.hash=k
  }),key)
  await frames()
 }
 await p.focus('#scrub')
 const start=await at()
 await p.keyboard.press('End');await frames()
 check('End goes to the board',Math.abs(await at()-fit.last)<.002)
 await p.keyboard.press('Home');await frames()
 check('Home goes to the lane',await at()===start)
 await p.keyboard.press('PageUp');await frames()
 check('PageUp advances 100 m',Math.abs(await at()-start-100)<.002)
 await p.keyboard.press('Home');await frames()
 await p.keyboard.press('ArrowRight');await frames()
 check('keyboard seek advances metres',await at()>=start+1,await at()-start)
 await p.mouse.click(176,303,{button:'right'});await frames()
 check('right click never starts the lap',await attr('play','aria-label')==='Play')
 const client=await p.createCDPSession()
 const touch=(type,...xs)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:270,id}))})
 await touch('touchStart',132)
 await touch('touchMove',189)
 await touch('touchStart',189,245)
 await touch('touchEnd')
 await frames()
 check('second finger cannot trigger a tap',await attr('play','aria-label')==='Play')
 await p.click('#weather')
 check('cloud setting visible and announced',/Cloud/.test(await attr('weather','aria-label'))&&await p.$eval('#weather span',el=>el.getClientRects().length>0))
 await p.click('#clean')
 const focus=()=>p.evaluate(()=>document.activeElement.id)
 check('hide moves focus to restore',await focus()==='restore')
 await p.keyboard.press('Enter')
 check('restore returns keyboard focus',await focus()==='clean')
 await go('crossing')
 const road=await p.$eval('#loc',e=>e.textContent)
 await p.$eval('#scrub',(el,s)=>{el.value=s;el.dispatchEvent(new Event('input',{bubbles:true}))},fit.last-103)
 await frames()
 const back=await p.$eval('#loc',e=>e.textContent)
 check('same label crossing in both directions',road===back&&back==='Jon Sanders Drive',back)
 // A paused frame can land just short of a stop. Next and Play must
 // agree there, even if the slider rounds the location to a millimetre.
 const seek=async value=>{
  await p.$eval('#scrub',(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},value)
  await frames()
 }
 for(const id of [1,29]){
  await go('runner'+id)
  const exact=await at()
  await seek(exact-.12)
  await p.click('#next');await frames()
  check('Next reaches marker '+id+' from 12 cm away',Math.abs(await at()-exact)<.002,await at())
 }
 await seek(fit.last-.01)
 await p.click('#next');await frames()
 check('Next reaches board from 1 cm away',Math.abs(await at()-fit.last)<.002,await at())
 await go('')
 check('clearing a saved view returns to lane',Math.abs(await at()-start)<.002,await at())
 await go('m1100')
 await p.click('#mini');await go('finish')
 check('expanded map clears at the board',await attr('mini','aria-expanded')==='false')
 await p.click('#warehouse');await p.waitForSelector('dialog[open]')
 for(const [width,height] of [[390,460],[320,460],[390,320],[568,320],[844,390],[390,844]]){
  await p.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2})
  await frames()
  const sizes=await p.evaluate(()=>{
   const d=document.getElementById('results'),el=document.getElementById('scroll')
   const r=el.getBoundingClientRect()
   return [d.scrollHeight-d.clientHeight,el.clientHeight,Math.round(r.bottom),d.scrollWidth-d.clientWidth,el.scrollWidth-el.clientWidth]
  })
  check('single scroll region '+width+'×'+height,sizes[0]<2&&sizes[1]>77&&sizes[2]<=height&&sizes[3]<2&&sizes[4]<2,sizes)
 }
 // A phone keyboard often shrinks only the visual viewport. Keep the
 // layout at full height so the short-window CSS cannot mask a failure.
 await p.focus('#search')
 for(const [width,layout,heights,minRows] of [[390,844,[390,395,425,440,460,510],4],[844,390,[124,148,170,200,225],1],[568,320,[124,160,200],1]]){
  await p.setViewport({width,height:layout,isMobile:true,hasTouch:true,deviceScaleFactor:2})
  await frames()
  for(const height of heights){
   const info=await p.evaluate(height=>{
    const viewport=window.visualViewport,d=document.querySelector('#results')
    Object.defineProperties(viewport,{height:{value:height,configurable:true},offsetTop:{value:36,configurable:true}})
    viewport.dispatchEvent(new Event('resize'))
    const box=el=>el.getBoundingClientRect()
    const list=box(document.getElementById('scroll'))
    const shown=[...d.querySelectorAll('tbody tr')].filter(el=>box(el).bottom<=list.bottom&&box(el).top>=box(d.querySelector("th")).bottom-.5)
    const field=box(document.querySelector('#search')),close=box(document.querySelector('#dismiss'))
    const fits=field.bottom<=box(d).bottom&&close.bottom<=box(d).bottom&&d.scrollWidth<=d.clientWidth+1
    return [shown.length,Math.round(list.height),box(d).top,box(d).bottom,d.scrollHeight-d.clientHeight,fits]
   },height)
   check('visual keyboard '+width+' × '+height,info[0]>=minRows&&info[2]>=36&&info[3]<=height+36&&info[4]<2&&info[5],info)
  }
  // Restore the keyboard viewport before changing orientation or zoom.
  const restored=await p.evaluate(()=>{
   const viewport=window.visualViewport,summary=document.getElementById('summary')
   const wasHidden=summary.clientHeight===0
   delete viewport.height
   delete viewport.offsetTop
   viewport.dispatchEvent(new Event('resize'))
   return wasHidden&&summary.clientHeight>0
  })
  check('keyboard dismissal restores totals at '+width+' px',restored)
 }
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 await frames()
 // Test both behaviours. Some versions of WebKit also shrink the
 // window dimensions during a pinch. The document viewport stays fixed.
 for(const [scale,shrink] of [[2,false],[3,false],[3,true]]){
  const zoom=await p.evaluate(({scale,shrink})=>{
   const viewport=window.visualViewport,dialog=document.getElementById('results')
   const summary=document.getElementById('summary')
   const before=[summary.clientHeight,dialog.clientHeight]
   const props={height:844/scale,width:390/scale,scale,offsetTop:81}
   const original=['innerWidth','innerHeight'].map(k=>Object.getOwnPropertyDescriptor(window,k))
   try{
    for(const [key,value] of Object.entries(props))Object.defineProperty(viewport,key,{value,configurable:true})
    if(shrink){
     Object.defineProperty(window,'innerWidth',{value:130,configurable:true})
     Object.defineProperty(window,'innerHeight',{value:281,configurable:true})
    }
    viewport.dispatchEvent(new Event('resize'))
    return [before[0],summary.clientHeight,before[1],dialog.clientHeight,dialog.classList.contains('raised')]
   }finally{
    for(const key of Object.keys(props))delete viewport[key]
    if(shrink)for(const [i,key] of ['innerWidth','innerHeight'].entries())Object.defineProperty(window,key,original[i])
    viewport.dispatchEvent(new Event('resize'))
   }
  },{scale,shrink})
  check(scale+'× pinch, '+(shrink?'shrinking':'fixed')+' window keeps totals and dialog height',zoom[0]>0&&zoom[0]===zoom[1]&&zoom[2]===zoom[3]&&!zoom[4],zoom)
 }
 await p.focus('#search');await p.keyboard.type('h n')
 check('dialog ignores route shortcuts',Math.abs(await at()-fit.last)<.002&&await p.$eval('#hud',e=>!e.hidden))
 await go('runner3')
 check('deep link closes stale result overlay',!await p.$('dialog[open]'))
 if(await p.$('dialog[open]'))await p.click('#dismiss')
 check('focus moves to marker',await focus()==='close')
 await p.click('#chapters button:nth-child(3)')
 check('Wednesday grid has accessible role',await attr('graph','role')==='img')
 await p.click('#close')
 check('close returns focus to next',await focus()==='next')
 await go('finish')
 await p.touchscreen.tap(195,422)
 check('tap overhead board on phone',!!await p.$('dialog[open]'))
 if(await p.$('dialog[open]'))await p.click('#dismiss')
 await frames()
 check('dialog returns focus to All runners',await focus()==='warehouse')
 await go('m1100')
 await p.click('[data-rate="55"]')
 await p.waitForFunction(()=>+document.getElementById('scrub').value>1101)
 const loss=await p.evaluate(()=>new Promise(resolve=>{
  const canvas=document.getElementById('lake')
  window.ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
  if(!ext)return resolve(false)
  canvas.addEventListener('webglcontextlost',()=>resolve(true),{once:true})
  ext.loseContext()
 }))
 assert(loss)
 await wait(270)
 const paused=await at()
 await wait(400)
 check('WebGL loss pauses playback',await at()===paused&&await attr('play','aria-label')==='Play')
 const count=await p.evaluate(()=>paints)
 await p.evaluate(()=>new Promise(resolve=>{
  document.getElementById('lake').addEventListener('webglcontextrestored',()=>resolve(),{once:true})
  ext.restoreContext()
 }))
 await frames()
 console.log('restoration',paused,await at(),count,await p.evaluate(()=>paints))
 check('restored scene repaints without moving',await at()===paused&&(await p.evaluate(()=>paints))>count)
 check('no browser errors',errors.length===0,errors.slice(0,2))
 assert.deepEqual(failures,[])
}finally{await browser.close()}
