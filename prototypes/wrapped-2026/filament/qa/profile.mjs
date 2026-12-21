import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {readFile,writeFile} from 'node:fs/promises'
import {extname} from 'node:path'
import assert from 'node:assert/strict'
const chrome=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await chrome.newPage(),fail=[]
 const tier=process.argv[2]||'full'
 p.on('pageerror',e=>{fail.push(e.message);console.log(e.stack.slice(0,460))})
 await p.setViewport({width:970,height:640})
 await p.setRequestInterception(true)
 const read=path=>readFile(new URL('../../'+path,import.meta.url))
 const season=(await read('filament/index.html')).toString().split('window.season=')[1].split(';\n')[0]
 p.on('request',async req=>{
  try{
   const url=new URL(req.url())
   if(url.hostname!=='scene.test')return req.abort()
   const path=url.pathname.slice(1)
   let data=await read(path)
   const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'}[extname(path)]
   if(path==='field/source/index.html')data=data.toString().replace('<script type="module"',(await read('filament/source/club.html')).toString()+'<script>var WITH_FILAMENT=true;window.season='+season+'</script><script type="module"')
   if(path==='field/source/main.js')data=data.toString().replace('viewpoint()\nrender(0)',`viewpoint()
window.calls={}
world.traverse(o=>{
 if(!o.geometry)return
 const before=o.onBeforeRender
 o.onBeforeRender=function(r,s,c,...a){
 const name=(o.name||o.parent.name||o.material.name||o.material.type)+' '+(o.isInstancedMesh?'inst':'')+' '+(c===camera?'eye':'mirror')
 const t=window.calls[name]??=[0,0];t[0]++;t[1]+=Math.round((o.geometry.index||o.geometry.attributes.position).count*(o.isInstancedMesh?o.count:1)/3)
 return before.call(this,r,s,c,...a)
 }
})
render(0)`)
   await req.respond({status:200,body:data,contentType:mime})
  }catch{await req.respond({status:404,body:''})}
 })
 await p.goto('http://scene.test/field/source/index.html?detail='+tier)
 await p.waitForSelector('#hud:not([hidden])')

 for(const hash of ['lane','finish','crossing','bridge','m5100','m3550']){
 const out=await p.evaluate(async hash=>{
 if(hash!=='lane'){
 window.calls={}
 await new Promise(r=>{addEventListener('hashchange',r,{once:true});location.hash=hash})
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 }
 return Object.entries(window.calls).sort((a,b)=>b[1][1]-a[1][1])
 },hash)
 console.log(hash,JSON.stringify(out.slice(0,7)),JSON.stringify(out.sort((a,b)=>b[1][0]-a[1][0]).slice(0,3)))
 }
}finally{await chrome.close()}
