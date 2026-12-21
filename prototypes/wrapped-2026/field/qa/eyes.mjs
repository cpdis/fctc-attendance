import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const sites=JSON.parse(await readFile(root+'qa/sites.json','utf8'))
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setOfflineMode(true)
 await page.setViewport({width:1100,height:642})
 await page.goto(pathToFileURL(root+'index.html').href)
 await page.waitForSelector('#hud:not([hidden])')
 await page.addStyleTag({content:'#hud{display:none!important}'})
 for(const [id,s] of sites){
  const hash=['inlet','deck','shore'].includes(id)?id:'m'+s
  await page.evaluate(hash=>location.hash=hash,hash)
  await page.waitForFunction(s=>Math.abs(+document.getElementById('scrub').value-s)<.01,{},s)
  await new Promise(r=>setTimeout(r,210))
  await page.screenshot({path:root+'eye-'+id+'.jpg',quality:91})
  console.log(id,s)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
