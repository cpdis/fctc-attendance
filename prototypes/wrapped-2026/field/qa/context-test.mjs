import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
const root=new URL('../',import.meta.url)
const poses=async version=>JSON.parse(await readFile(new URL('qa/context/'+version+'/poses.json',root))).sort(([a],[b])=>a.localeCompare(b))
const baseline=await poses('before')
assert.deepEqual(await poses('after'),baseline)
for(const [key] of baseline){
 for(const version of ['before','after'])await access(new URL('qa/context/'+version+'/'+key+'.jpg',root))
}
console.log('PASS',baseline.length,'matched views')
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(new URL('review.html#streets-update',root).href)
 const urls=await p.$$eval('a[href],img[src],video[src]',els=>els.map(e=>e.href||e.src).filter(s=>s.startsWith('file:')))
 for(const url of urls)await access(new URL(url))
 console.log('PASS',urls.length,'local references')
 await p.evaluate(async()=>{
   for(const d of document.querySelectorAll('#streets-update details,#park-update details'))d.open=true
   for(const im of document.querySelectorAll('#streets-update img,#park-update img')){im.loading='eager';await im.decode()}
   const film=document.querySelector('#streets-update video')
   film.currentTime=5
   await document.fonts.ready
 })
 await p.waitForFunction(()=>document.querySelector('video').readyState>=2)
 assert.equal(await p.$eval('video',v=>v.duration),7)
 assert.equal(await p.$$eval('.parkPair img',ims=>ims.length),50)
 assert.equal(await p.$$eval('#park-update img[src^="qa/parks/plan-"]',ims=>ims.length),14)
 assert.equal(await p.$$eval('#park-update img[src^="safari-"]',ims=>ims.length),2)
 console.log('PASS 25 park comparisons, 14 overhead views and two Safari views')
 assert.equal(await p.$$eval('.observation img',ims=>ims.length),46)
 for(const width of [320,390,760,1280]){
  await p.setViewport({width,height:812})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  console.log('PASS',width,'review with 23 comparisons open and motion video decoded')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
