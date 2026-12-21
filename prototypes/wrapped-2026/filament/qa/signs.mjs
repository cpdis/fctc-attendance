import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
const file=(name,encoding)=>readFile(new URL('../../field/source/'+name,import.meta.url),encoding)
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await browser.newPage()
 await p.setOfflineMode(true)
 await p.emulateCPUThrottling(3)
 await p.addStyleTag({content:'@font-face{font-family:Display;src:url(data:font/woff2;base64,'+await file('anton.woff2','base64')+')}@font-face{font-family:Mono;src:url(data:font/woff2;base64,'+await file('mono.woff2','base64')+')}'})
 const {year}=await import('../../field/source/year.js')
 const logo='data:image/jpeg;base64,'+await file('fctc-logo.jpg','base64')
 const before=await readFile(new URL('../reviews/before/field-source/sign-art.js',import.meta.url),'utf8')
 const after=await file('sign-art.js','utf8')
 const result=await p.evaluate(async({year,logo,before,after})=>{
  window.localMaps={fctcLogo:logo}
  const people=Object.entries(year).map(([label,data],i)=>({label,id:i+1,...data}))
  const report={}
  for(const [label,source] of Object.entries({before,after})){
   const module=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   const sign=await import(module)
   await sign.loadFaces()
   const samples=[]
   for(const runner of people){
    const start=performance.now()
    const canvas=sign.artwork(runner)
    canvas.getContext('2d').getImageData(1,1,1,1)
    samples.push(performance.now()-start)
    canvas.width=canvas.height=1
   }
   samples.sort((a,b)=>a-b)
   report[label]={samples:samples.length,median:+samples[14].toFixed(1),p95:+samples[27].toFixed(1)}
   URL.revokeObjectURL(module)
  }
  return report
 },{year,logo,before,after})
 assert.equal(result.after.samples,29)
 console.log('Sign paint and pixel read, Chrome at 3x CPU slowdown, ms. Excludes scene and GPU upload.',result)
}finally{await browser.close()}
