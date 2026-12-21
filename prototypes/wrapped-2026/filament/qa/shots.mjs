import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
const folder=fileURLToPath(new URL('../frames/',import.meta.url))
mkdirSync(folder,{recursive:true})
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
const wait=n=>new Promise(r=>setTimeout(r,n))
try{
 const phone=process.argv[2]==='phone', requested=process.argv.slice(3)
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,650))})
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warn')console.log(m.text().slice(0,430))})
 p.setDefaultTimeout(30000)
 await p.setViewport(phone?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2}:{width:1380,height:875})
 await p.setOfflineMode(true)
 await p.goto(new URL('../index.html',import.meta.url).href)
 await p.waitForSelector('#hud:not([hidden])')
 await p.addStyleTag({content:'#restore{display:none!important}'})
 const shoot=async name=>{
  await wait(270)
  await p.screenshot({path:folder+(phone?'phone-':'')+name+'.jpg',quality:92})
  console.log(name,await p.evaluate(()=>[document.querySelector('#loc').textContent,document.querySelector('#scrub').value]))
 }
 for(const id of requested.length?requested:phone?['lane','doors','finish','results']:['lane','front','entry','loading','stair','tanks','mezz','rear','pearson','crossing','verge','turn','entrance','return','approach','doors','inside','finish','results']){
  if(id==='results'){await p.click('#warehouse');await shoot(id);continue}
  await p.evaluate(k=>{location.hash=k},id)
  await wait(125)
  if(!phone&&['front','entry','loading','stair','tanks','mezz','rear','pearson','crossing','inside','return'].includes(id)){
   await p.keyboard.press('h');await shoot(id);await p.keyboard.press('h')
  }else await shoot(id)

 }
 if(errors.length)throw Error(errors.join(' '))
}finally{await b.close()}
