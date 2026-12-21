import {fileURLToPath} from 'node:url'
import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {extname} from 'node:path'
// Measure the model from directly overhead, with no camera-distance fade.
// All projections are generated from the model and GPX. No map requests.
const parkMode=process.argv.includes('--parks')
const folder=fileURLToPath(new URL('../',import.meta.url))
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
const p=await browser.newPage(),errors=[]
await p.setViewport({width:1200,height:840,deviceScaleFactor:1})
p.on('pageerror',e=>{errors.push(e.message);console.error('JS',e.message.slice(0,310))})
p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log('error',e.text().slice(0,860))}})
await p.setRequestInterception(true)
p.on('request',async req=>{
 try{
 const uri=new URL(req.url());if(uri.hostname!=='scene.test')return req.abort()
 const name=uri.pathname==='/'?'/index.html':uri.pathname
 let type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'}[extname(name)]
 let body=await readFile(folder+'/source'+name)
 if(name.startsWith('/maps/')){type='image/webp';body=await readFile(folder+'/encoded/'+name.slice(6,-4)+'.webp')}

 if(name==='/visibility.js')body=body.toString().replace(' falloff(mesh.material,kind)','').replace('function falloff(material,kind){','function falloff(material,kind){return;')
 if(name==='/main.js')body=body.toString().replace('showVegetation(camera,sun,lake.position.y);paint(world)','window.plan={world,lake,camera,sun,renderer,rotateVerge,faces}')
 await req.respond({status:200,contentType:type,body})
 }catch{await req.respond({status:404,body:''})}
})
await p.goto('http://scene.test/?detail=full')
await p.waitForSelector('#hud:not([hidden])',{timeout:14000})
const positions=JSON.parse(await readFile(folder+'/qa/sites.json','utf8'))
const geo=await p.evaluate(async positions=>{
 const {world,renderer,lake,sun}=window.plan
 const T=await import('./three.module.js')
 const {point,tangent}=await import('./land.js')
 const {track}=await import('./track.js')
 const {framing}=await import('./reference.js')
 document.getElementById('hud').hidden=true
 // Use even light and a diffuse water surface for the canopy plan.
 world.fog.density=0
 lake.material=new T.MeshLambertMaterial({color:0x24433a,side:T.DoubleSide})
 // Retain the terrain shader so roads, ground variation and path width
 // remain visible. Remove ground-level haze and flatten reflective water.
 sun.intensity=2.9
 sun.shadow.camera.left=sun.shadow.camera.bottom=-130
 sun.shadow.camera.right=sun.shadow.camera.top=130
 sun.shadow.camera.far=400;sun.shadow.camera.updateProjectionMatrix()
 const centreOf=(lat,lon)=>[(lon-115.79615)*94380,(-31.91933-lat)*111195]
 const sites=positions.map(([id,s,lat,lon])=>{
  const at=point(s),dir=tangent(s+1.5,7)
  const camera=new T.PerspectiveCamera()
  camera.position.copy(at);camera.position.y+=1.62
  const yaw=id==='inlet'?.204-Math.atan2(dir.x,dir.z):id==='shore'?.34:0
  framing(camera,s,dir.clone(),yaw,-.052)
  const view=camera.getWorldDirection(new T.Vector3())
  return {id,s,lat,lon,c:centreOf(lat,lon),eye:[camera.position.x,camera.position.z],run:[dir.x,dir.z],view:[view.x,view.z],ppm:256*2**19/(40075016.686*Math.cos(lat*Math.PI/180))}
 })
 window.shoot=({c:[x,z],ppm,s,tilt=0})=>{
  window.plan.rotateVerge(s)
  window.plan.faces(s)
  const w=300/ppm,h=210/ppm
  const ortho=new T.OrthographicCamera(-w,w,h,-h,.1,500)
  ortho.position.set(x+tilt*.33,185,z+tilt);ortho.up.set(0,0,-1);ortho.lookAt(x,0,z)
  sun.position.set(x+92,140,z+48);sun.target.position.set(x,0,z)
  renderer.shadowMap.needsUpdate=true
  renderer.render(world,ortho)
 }
 const model=[]
 for(let s=0;s<=7991;s+=2)model.push([s,point(s).x,point(s).z])
 model.push([7991.674,point(7991.674).x,point(7991.674).z])
 return {sites,model,raw:track.map(([s,x,z])=>[s,x,z])}
},positions)
// A separate overhead inspection is important for real sites behind the tree line.
const views=parkMode?[
 ['hamer',2250,83,302,16,104],['southern',3094,392,1028,17,94],['east',5120,1892,547,15,104],
 ['popeye',182,467,-1105,12,86],['far',6106,1857,-187,18,95],['court',1926,-60,29,10,60],
 ['hide',6236,1576,-298,21,73],['baumea',6668,1345,-608,20,74],['boardwalk',3762,970,1020,4,25],
 ['lookout',7614,736,-813,13,42],['shore',460,420,-830,12,25],['pony',7410,839,-886,3.1,34],
 ['southcourt',3542,698,1159,10,64],['statue',994,381,-498,25,117]
].map(([id,s,x,z,ppm,tilt])=>({id,s,c:[x,z],ppm,tilt})):geo.sites
for(const site of views){
 await p.evaluate(site=>window.shoot(site),site)
 await new Promise(r=>setTimeout(r,170))
 await p.screenshot({path:folder+(parkMode?'/qa/parks/plan-':'/plan-')+site.id+'.jpg',quality:93})
}
if(!parkMode)await writeFile(folder+'/qa/positions.json',JSON.stringify(geo,(_,v)=>typeof v==='number'?+v.toFixed(7):v))
console.log('Rendered',views.length,'orthographic views',views.map(s=>s.id))
assert.deepEqual(errors,[])
}finally{await browser.close()}
