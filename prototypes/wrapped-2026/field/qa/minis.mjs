import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url)
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 for(const k of ['lake','dial','line']){
  const p=await browser.newPage()
  await p.setViewport({width:390,height:680,isMobile:true,hasTouch:true})
  await p.goto(new URL('index.html'+(k==='line'?'':'?mini='+k)+'#m4790',root).href)
  await p.waitForSelector('#hud:not([hidden])')
  async function outline(large){
   const [width,height]=await p.$eval('#mini svg',el=>[el.clientWidth,el.clientHeight])
   assert(Math.abs(width-height)<=1&&width>=(large?290:94),'Square route and hit area '+width+' x '+height)
   const result=await p.$eval('#mini',el=>{
    const {backgroundColor,boxShadow,borderTopWidth}=getComputedStyle(el)
    const visible=['.base','.north','.dot','.trail'].map(id=>getComputedStyle(el.querySelector(id)).display!=='none')
    return [backgroundColor,boxShadow,borderTopWidth,el.ariaExpanded,...visible]
   })
   assert.deepEqual(result,['rgba(0, 0, 0, 0)','none','0px',String(large),false,false,true,true])
  }
  if(k==='line')await outline(false)
  await p.screenshot({path:fileURLToPath(new URL('mini-'+k+'.jpg',root)),quality:93})
  await p.tap('#mini');await p.waitForSelector('#mini.large')
  if(k==='line'){
   await outline(true)
   await p.screenshot({path:fileURLToPath(new URL('mini-expanded.jpg',root)),quality:94})
   console.log('Default outline transparent, both sizes PASS')
  }
  const point=await p.$eval('#mini svg',v=>{const b=v.getBoundingClientRect();return [b.left+b.width*.155,b.top+b.height*.5]})
  await p.touchscreen.tap(...point)
  await p.waitForFunction(()=>+document.getElementById('scrub').value<2200)
  assert.equal(await p.$('#mini.large'),null)
  console.log(k,'tap to jump PASS')
  await p.close()
 }
}finally{await browser.close()}
