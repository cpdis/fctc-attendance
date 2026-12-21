import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
const server=process.argv[2]
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 for(const [width,height] of [[1250,820],[390,844]]){
  const p=await b.newPage(),errors=[]
  await p.setViewport({width,height,isMobile:width<500,hasTouch:width<500})
  p.on('pageerror',e=>{errors.push(e.message)})
  const enter=()=>p.waitForResponse(r=>r.url().startsWith('https://www.google.com/maps/embed?')&&r.ok(),{timeout:14000})
  const visible=()=>p.waitForSelector('#board.satellite #frames iframe[style*="opacity: 1"]',{timeout:14000})
  const initial=enter()
  const notes=p.waitForResponse(r=>r.url()===server+'/field-notes'&&r.ok())
  await p.goto(server+'/field.html#m4770',{waitUntil:'domcontentloaded'})
  await Promise.all([initial,notes,visible()])
  const frame=p.frames().find(f=>f.url().includes('survey='))
  assert.equal(await frame.$eval('#scrub',s=>s.value),'4770')
  const check=async()=>{
   const status=await p.evaluate(()=>{
    const panel=document.getElementById('board'),map=panel.querySelector('iframe[style*="opacity: 1"]')
    return [Math.abs(map.getBoundingClientRect().width-panel.clientWidth)<2,
       Math.abs(map.getBoundingClientRect().height-panel.clientHeight)<2,
       document.getElementById('run').hash,panel.querySelectorAll('iframe').length]
   })
   assert(status[0]&&status[1]&&status[3]<=2,JSON.stringify(status))
   return status[2]
  }
  await check()
  const second=enter()
  await p.click('#plus');await second;await visible();await check()
  const third=enter()
  await frame.click('[data-rate="55"]')
  await p.waitForFunction(()=>+document.querySelector('#run').hash.slice(2)>4860,{timeout:30000})
  await frame.click('#play')
  await third;await visible()
  const m=await check()
  await p.click('#all');await p.click('#seek')
  const xy=await p.$eval('#board',el=>{const r=el.getBoundingClientRect();return [r.x+r.width*.34,r.y+r.height*.49]})
  await p.mouse.click(...xy)
  await p.waitForFunction(()=>+document.querySelector('#run').hash.slice(2)<2800)
  await p.click('#plan');await p.click('#note');await p.mouse.click(...xy)
  await p.waitForSelector('#editor:not([hidden])')
  await p.click('#cancel')
  assert.deepEqual(errors,[])
  console.log('PASS',width,'private journal GET, both satellite zooms, Fast to',m,'next section, jump and cancel. No writes.')
  await p.close()
 }
}finally{await b.close()}
