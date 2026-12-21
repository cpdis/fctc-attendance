import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {fileURLToPath} from 'node:url'
const root=new URL('../',import.meta.url)
const chrome=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
 const p=await chrome.newPage()
 await p.setViewport({width:1180,height:697})
 const compare=process.argv[2]==='before'
 await p.goto(new URL(compare?'../lap/review.html':'index.html',root).href)
 const pairs=['southwest','meadow','southeast','east','north','return']
 const names=['Lakeside Road','Discovery Centre','Moondine Park','Glendalough','Northern verge','Return']
 const rows=compare?pairs.flatMap((v,i)=>['../lap/eye-'+v,'eye-'+v].map((file,k)=>[file,names[i]+(k?' · New':' · Earlier')])):[['mini-lake','01  ·  Lake'],['mini-dial','02  ·  Compass'],['mini-line','03  ·  Outline (default)']]
 const cols=compare?2:3
 await p.setViewport({width:cols*(compare?466:385),height:compare?1820:488})
 await p.setContent('<style>@font-face{font-family:Club;src:url("'+new URL('source/archivo.woff2',root).href+'")}body{margin:0;padding:10px;display:grid;grid-template-columns:repeat('+cols+',1fr);gap:12px;background:#1f1916;font:600 15px Club;color:#fff3dd}img{width:100%;display:block;margin-bottom:6px}</style>'+rows.map(([f,n])=>'<div><img src="'+new URL(f+'.jpg',root).href+'">'+n+'</div>').join(''))
 await p.evaluate(async()=>{await document.fonts.ready;for(const i of document.images)await i.decode()})
 const height=await p.evaluate(()=>document.body.offsetHeight)
 await p.screenshot({path:fileURLToPath(new URL(compare?'streets.jpg':'choices.jpg',root)),clip:{x:0,y:0,width:cols*(compare?466:385),height},quality:91})
}finally{await chrome.close()}
