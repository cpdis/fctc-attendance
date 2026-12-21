import {fileURLToPath} from 'node:url'
import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
const p=await browser.newPage()
await p.setViewport({width:850,height:540})
const start=Date.now()
p.on('console',e=>console.log(e.text().slice(-430)))
p.on('pageerror',e=>console.log(e.message.slice(-200)))
await p.setRequestInterception(true)
p.on('request',async req=>{
 try{
 const uri=new URL(req.url());if(uri.hostname!=='scene.test')return req.abort()
 const name=uri.pathname==='/'?'/index.html':uri.pathname
 const type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'}[extname(name)]
 let body=await readFile(fileURLToPath(new URL('../source'+name,import.meta.url)))
 // Keep every tree in the ray test, including trees behind the initial camera.
 if(name==='/main.js')body=body.toString()
 if(name==='/main.js'){
  body=body.replace('showVegetation(camera,sun,lake.position.y);paint(world)','showVegetation(camera,sun,lake.position.y);paint(world);window.data={world,wake,lake,camera,sun,renderer,paint}')
  for(let id of ['const lake=buildLand()', 'skyline()', 'roadside()', 'grow();crossing();scatter()', 'const rotateVerge=corridor(woodland(trailSpray),scrubStock)', 'markers()']){
   body=body.replace(id,'console.log("start '+id+'",Math.round(performance.now()));'+id+';console.log("end '+id+'",Math.round(performance.now()))')
  }
 }
 await req.respond({status:200,contentType:type,body})
 }catch{await req.respond({status:404,body:''})}
})
const tier=process.argv[2]||'full'
assert(['full','balanced','light'].includes(tier))
await p.goto('http://scene.test/?detail='+tier+'&look=-39.568#m7522.43')
await p.waitForFunction(()=>!!window.data,{timeout:12000})
console.log('ready',Date.now()-start)

await p.addStyleTag({content:'#hud{display:none!important}'})
await p.screenshot({path:process.env.O+'/new-stripes.png',clip:{x:0,y:236,width:850,height:128}})
}finally{await browser.close()}
