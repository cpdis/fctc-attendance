import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {access} from 'node:fs/promises'
const local=name=>new URL('../'+name,import.meta.url)
const server=process.argv[2]
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const errors=[]
 const p=await b.newPage()
 p.on('pageerror',e=>errors.push(e.message.slice(0,120)))
 p.on('requestfailed',req=>errors.push(req.url().slice(0,100)))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url().slice(0,100))})
 await p.goto(server?server+'/filament-guide.html':local('review.html').href,{waitUntil:'load'})
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
 for(const [width,height] of [[320,568],[393,852],[1000,1000],[1366,875]]){
  await p.setViewport({width,height})
  const stats=await p.evaluate(()=>[document.body.scrollWidth,document.documentElement.scrollWidth,document.images.length,document.links.length])
  console.log(width,height,...stats)
  assert(stats[1]<=width && stats[2]>=6)
  if(width===1000)for(const id of ['finish.pairs','mapping']){
   const el=await p.$('.'+id)
   if(el)await el.screenshot({path:fileURLToPath(local('frames/'+id+'.jpg')),quality:92})
  }
 }
 const links=await p.$$eval('a',links=>[...new Set(links.map(a=>a.href.split('#')[0]))])
 for(const href of links){
  if(server){
   const code=await p.evaluate(async href=>(await fetch(href,{method:'HEAD'})).status,href)
   assert.equal(code,200,href)
  }else await access(fileURLToPath(href))
 }
 assert.deepEqual(errors,[])
 console.log('PASS all images, links and viewport widths')
}finally{await b.close()}
