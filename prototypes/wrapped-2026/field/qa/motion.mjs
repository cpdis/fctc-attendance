import {readFile,writeFile,mkdir} from 'node:fs/promises'
import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url)
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 for(const version of ['before','after']){
  const p=await browser.newPage(),errors=[]
  await p.setViewport({width:616,height:376})
  await p.setOfflineMode(true)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-300))})
  const dir=new URL('qa/context/'+version+'/moving/',root)
  await mkdir(dir,{recursive:true})
  await p.goto(new URL((version==='before'?'history/architecture/':'')+'index.html#m5580',root).href)
  await p.waitForSelector('#hud:not([hidden])')
  await p.addStyleTag({content:'#hud{display:none!important}'})
  for(let j=0;j<168;j++){
   // Every frame goes through the shipped walk and its normal shadow update.
   // Both sides cover identical distances, even on a busy laptop.
   const s=j<96?5578+j*.53:2785+(j-96)*.86
   await p.evaluate(s=>new Promise(resolve=>{
    const scrub=document.querySelector('#scrub')
    scrub.value=s;scrub.dispatchEvent(new Event('input',{bubbles:true}))
    requestAnimationFrame(()=>resolve())
   }),s)
   await writeFile(new URL(j+'.jpg',dir),await p.screenshot({type:'jpeg',quality:91}))
   if(!(j%40))console.log(version,j,s)
  }
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await browser.close()}
