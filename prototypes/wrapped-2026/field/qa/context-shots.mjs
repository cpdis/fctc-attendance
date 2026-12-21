import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url),version=process.argv[2]||'after'
const dir=new URL('qa/context/'+version+'/',root)
await mkdir(dir,{recursive:true})
const notes=JSON.parse(await readFile(new URL('observations.json',import.meta.url)))
const views=notes.map(([id,s,x,z,yaw,pitch])=>['note'+id,s,yaw,pitch])
views.push(...[['west',875,0],['hill',1644,-1.3],['channel',1100,.74],['bank',1040,-.88],['turn',5317,0],['avenue',6990,-.36],['parking',4109,-.6],['bridge',4518,0],['field',3220,-1],['shore',7522,.76],['fork',538,0],['north',7206,-.53],['trees',5560,0],['footway',672,.6],['street',3928,-1.2],['corner',3751,-.82],['deck',1858,0],['poles',4750,-.92],['path',5360,0]])
views.push(['rise',2826,0],['ridge',2810,0],['waterway',3550,1.51],['ramp',4526,0],['fromwest',528,0],['reeds',1200,.67],['junction',640,.7],['roost',1619,.69],['traffic',4118,-1.11],['grass',247,-.69],['lakes',7549,0],['canopy',5621,0])
if(process.argv.includes('--markers'))views.push(...Array.from({length:29},(_,i)=>['marker'+(i+1),Math.round((i+.5)*7991.674/29-46),0]))
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const page=await b.newPage(),errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
 page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(-520))})
 await page.setViewport({width:1024,height:572})
 await page.setOfflineMode(true)
 const t=Date.now()
 await page.goto(new URL((version==='before'?'history/architecture/':'')+'field.html?map=streets',root).href)
 await page.addStyleTag({content:'header,#map,#panel{display:none!important}main,#walk,#view{width:100%;height:100%;display:block;position:absolute;inset:0}'})
 const frame=page.frames().find(f=>f.url().includes('survey=1'))
 await frame.waitForSelector('#hud:not([hidden])',{timeout:24000})
 await frame.addStyleTag({content:'#hud,#restore{display:none!important}'})
 console.log('First frame including map',Date.now()-t,'ms')
 for(const [name,s,yaw,pitch=.016] of views){
  await page.evaluate(({s,yaw,pitch})=>document.getElementById('view').contentWindow.postMessage({channel:'herdsman',action:'seek',s,yaw,pitch},'*'),{s,yaw,pitch})
  await frame.waitForFunction(n=>Math.abs(+document.getElementById('scrub').value-n)<.01,{},s)
  await new Promise(ok=>setTimeout(ok,130))
  await page.screenshot({path:fileURLToPath(new URL(name+'.jpg',dir)),quality:94})
  console.log(name,s)
 }
 await writeFile(new URL('poses.json',dir),JSON.stringify(views))
 assert.deepEqual(errors,[])
}finally{await b.close()}
