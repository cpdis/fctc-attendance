import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=new URL('../',import.meta.url)
const label=process.argv[2]||'after'
const dir=new URL('qa/parks/'+label+'/',root)
await mkdir(dir,{recursive:true})
const site=process.argv[3]||new URL('field.html?map=streets',root).href
const poses=[
 ['hamer',2231,14],['reverse',2301,148],['close',2243,45],['shore',460,-94],['rushes',418,-86],['causeway',1405,0],
 ['popeye',138,39],['southern',3082,-34],['east',5111,82],['far',6106,74],['court',1917,57],
 ['olive',3580,-66],['hide',6238,-95],['baumea',6668,-68],['paddock',7390,65],['jetty',7610,-76],
 ['start',70,32],['carpark',3130,39],['green',3330,3],['wood',5578,-67],['pole',7836,26],
 ['statue',975,73],['discovery',3585,-33],['bend',2180,0],['forward',2241,0]
]
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.setViewport({width:1016,height:558})
 await p.setOfflineMode(true)
 await p.goto(site)
 await p.addStyleTag({content:'header,#map,#panel{display:none!important}main,#walk,#view{width:100%;height:100%;display:block;position:absolute;inset:0}'})
 const frame=p.frames().find(f=>f.url().includes('survey=1'))
 await frame.waitForSelector('#hud:not([hidden])',{timeout:30000})
 await frame.addStyleTag({content:'#hud,#restore{display:none!important}'})
 for(const [name,s,turn] of poses){
  await p.evaluate(({s,turn})=>document.getElementById('view').contentWindow.postMessage({channel:'herdsman',action:'seek',s,yaw:-turn*Math.PI/180,pitch:.021},'*'),{s,turn})
  await frame.waitForFunction(n=>Math.abs(+document.querySelector('#scrub').value-n)<.01,{},s)
  await frame.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
  await p.screenshot({path:fileURLToPath(new URL(name+'.jpg',dir)),quality:93})
  console.log(name,s)
 }
 assert.deepEqual(errors,[])
 await writeFile(new URL('poses.json',dir),JSON.stringify(poses))
}finally{await b.close()}
