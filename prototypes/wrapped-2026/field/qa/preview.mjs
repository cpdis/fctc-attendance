import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
const root=new URL('../',import.meta.url)
const chrome=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const page=await chrome.newPage()
 const [w,h,s,mode,origin,step]=process.argv.slice(2)
 const isMobile=+w<700
 await page.setViewport({width:+w,height:+h,isMobile,hasTouch:isMobile})
 page.on('pageerror',e=>console.log('JS error',e.message.slice(0,145)))
 page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,106))})
 let base=origin&&origin!=='local'?origin+'/field.html':new URL('field.html',root).href
 await page.goto(base+'?map='+mode+'#m'+s,{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.querySelector('#run').hash.length>2,{timeout:13000})
 await new Promise(r=>setTimeout(r,mode==='sat'?3000:340))
 if(step==='edit'){
  const xy=await page.$eval('#board',b=>{const r=b.getBoundingClientRect();return [r.left+r.width*.68,r.top+r.height*.63]})
  await page.mouse.click(...xy)
  await page.click('#kinds button:nth-child(4)')
 }
 const snap=await page.screenshot({type:'jpeg',quality:86})
 if(mode==='sat')console.log(snap.toString('base64'))
 else{
  const {writeFile}=await import('node:fs/promises')
  await writeFile(fileURLToPath(new URL('review-'+w+'-'+mode+'-'+(step||'start')+'.jpg',root)),snap)
 }
}finally{await chrome.close()}
