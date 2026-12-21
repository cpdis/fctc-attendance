import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {year} from '../source/year.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const sites=JSON.parse(readFileSync(new URL('sites.json',import.meta.url)))
const origin=process.argv[2]
if(!origin)throw Error('Supply the private preview origin')
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 for(const [width,height,isMobile] of [[390,844,true],[1230,830,false]]){
  const p=await browser.newPage(),errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(20000)
  await p.setViewport({width,height,isMobile,hasTouch:isMobile})
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow at '+width+' in '+p.url())
  const click=async id=>isMobile?p.tap(id):p.click(id)
  await p.goto(origin+'/lap-guide.html')
  await p.evaluate(async()=>{for(const i of document.images){i.loading='eager';await i.decode()}})
  await fits()
  assert.equal(await p.$$eval('.grid article',list=>list.length),18)
  assert.deepEqual(await p.$$eval('.people a',list=>list.map(a=>a.hash)),Object.keys(year).map((_,i)=>'#runner'+(i+1)))
  console.log(width,'guide, 18 scenes, 29 links OK')
  const satellite=p.waitForResponse(r=>r.url().startsWith('https://www.google.com/maps/embed?')&&r.ok())
  await p.goto(origin+'/lap-map.html#inner',{waitUntil:'domcontentloaded'})
  await satellite
  await fits()
  const check=async id=>{
   await p.waitForFunction(id=>['eye','plan'].every(k=>{
    const i=document.getElementById(k)
    return i.src.endsWith('lap-'+k+'-'+id+'.jpg')&&i.complete&&i.naturalWidth>0&&i.clientWidth>0
   }),{},id)
   await fits()
  }
  await check('inner')
  await click('#next');await check('marsh')
  await click('#prev');await check('inner')
  for(const k of ['#gpx','#sim','#facing']){
   await click(k)
   assert.equal(await p.$eval(k,e=>e.checked),false)
   await click(k)
  }
  // Check all hosted assets without loading eighteen external frames per device.
  await p.evaluate(async ids=>{
   for(const id of ids)for(const kind of ['eye','plan']){
    const i=new Image()
    i.src='lap-'+kind+'-'+id+'.jpg'
    await i.decode()
   }
  },sites.map(s=>s[0]))
  const id=isMobile?'inner':'west',s=sites.find(x=>x[0]===id)[1]
  await p.select('#sites',id)
  await check(id)
  console.log(width,'Google Maps frame, 36 images, controls and both layers OK')
  await click('#walk')
  await p.waitForSelector('#hud:not([hidden])')
  await fits()
  assert.equal(await p.$eval('#scrub',e=>+e.value),s)
  await click('#next')
  await p.waitForSelector('#story:not([hidden])')
  assert.equal(await p.$eval('#runner',e=>e.textContent),Object.keys(year).find((_,j)=>(j+.5)*7991.674/29-3.4>s+.4))
  await fits()
  assert.deepEqual(errors,[])
  console.log(width,'3D entry at',s,'m, next runner, no horizontal overflow PASS')
  await p.close()
 }
}finally{await browser.close()}
