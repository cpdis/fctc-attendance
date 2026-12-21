import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url),version=process.argv[2]||'after'
const dir=new URL('qa/buildings/'+version+'/',root)
await mkdir(dir,{recursive:true})
const views=[['homes',2580,-1.25],['garden',2130,-.86],['lakeside',3360,-1.14],['corner',3751,-.81],['near',3910,-.88],['trail',3990,0],['gardens',4675,-1.25],['drive',4790,-.76],['units',4880,-.91],['upper',4908,-1.32],['north',6970,-1.18],['industry',7266,-.66],['return',7830,-1.42],['bridge',1858,0]]
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const page=await b.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(-520))})
 await page.setViewport({width:1190,height:688})
 await page.setOfflineMode(true)
 const t=Date.now()
 await page.goto(new URL((version==='before'?'history/v1/':'')+'field.html?map=streets',root).href)
 await page.addStyleTag({content:'header,#map,#panel{display:none!important}main,#walk,#view{width:100%;height:100%;display:block;position:absolute;inset:0}'})
 const frame=page.frames().find(f=>f.url().includes('survey=1'))
 await frame.waitForSelector('#hud:not([hidden])',{timeout:24000})
 await frame.addStyleTag({content:'#hud,#restore{display:none!important}'})
 console.log('First frame including map',Date.now()-t,'ms')
 for(const [name,s,yaw] of views){
  await page.evaluate(({s,yaw})=>document.getElementById('view').contentWindow.postMessage({channel:'herdsman',action:'seek',s,yaw,pitch:.074},'*'),{s,yaw})
  await frame.waitForFunction(n=>+document.getElementById('scrub').value===n,{},s)
  await new Promise(ok=>setTimeout(ok,130))
  await page.screenshot({path:fileURLToPath(new URL(name+'.jpg',dir)),quality:94})
  console.log(name,s)
 }
 await writeFile(new URL('poses.json',dir),JSON.stringify(views))
 assert.deepEqual(errors,[])
}finally{await b.close()}
