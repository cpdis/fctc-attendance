import {fileURLToPath} from 'node:url'
import puppeteer from '../../../../../projects/cup-2026/node_modules/puppeteer/lib/puppeteer/puppeteer.js'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
try{
const p=await browser.newPage()
await p.setViewport({width:850,height:540})
await p.setRequestInterception(true)
p.on('request',async req=>{
 try{
 const uri=new URL(req.url());if(uri.hostname!=='scene.test')return req.abort()
 const name=uri.pathname==='/'?'/index.html':uri.pathname
 const type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'}[extname(name)]
 let body=await readFile(fileURLToPath(new URL('../source'+name,import.meta.url)))
 // Keep every tree in the ray test, including trees behind the initial camera.
 if(name==='/main.js')body=body.toString().replace('showVegetation(camera,sun,lake.position.y);','')
 await req.respond({status:200,contentType:type,body})
 }catch{await req.respond({status:404,body:''})}
})
const tier=process.argv[2]||'full'
assert(['full','balanced','light'].includes(tier))
await p.goto('http://scene.test/?detail='+tier)
await p.waitForSelector('main:not([hidden])')
const data=await p.evaluate(async()=>{
 const {world,point,tangent,first,second,bridge,end}=await import('./land.js')
 const T=await import('./three.module.js')
 const runner=new T.Raycaster(),cam=new T.PerspectiveCamera()
 const {framing}=await import('./reference.js')
 const eye=s=>{cam.position.copy(point(s));cam.position.y+=1.62;framing(cam,s,tangent(s+1.5,7),0,-.052);return cam.position.clone()}
 const fixed=world.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&o.geometry.attributes?.color&&o.geometry.attributes?.uv&&o.geometry.attributes.position.count>1000&&o.material.customProgramCacheKey()!=='forest')

 const buildings=world.children.filter(m=>['Built edge','Roadside','Kerbs','Playground','Ibis roost','Bird hide',
 'Boardwalk','Paddock rails','Paddock gate','Picnic shelter','Tennis court','Sculpture island','Park seat','Park information'].includes(m.name))
 const plazas=buildings.filter(m=>m.name==='Playground').map(m=>m.userData.site)
 const hides=buildings.filter(m=>m.name==='Bird hide').length
 const banks=world.children.filter(m=>m.name==='Bank vegetation').reduce((n,m)=>n+m.count,0)
 const tiles=new Map(),seams={max:0,samples:0}
 for(const m of world.children){
  const grid=m.geometry?.userData.grid
  if(grid)tiles.set(grid[0]+1000*grid[1],m.geometry)
 }
 function edge(g,vertical,end,f){
  const n=g.userData.grid[2],a=f*n,j=Math.floor(a)
  const k=Math.min(n,j+1)
  const at=i=>g.attributes.position.getY(vertical?i*(n+1)+end*n:end*n*(n+1)+i)
  return at(j)+(at(k)-at(j))*(a-j)
 }
 for(const [key,g] of tiles)for(const vertical of [true,false]){
  const other=tiles.get(key+(vertical?1:1000))
  if(!other)continue
  const n=Math.max(g.userData.grid[2],other.userData.grid[2])
  for(let i=0;i<=n;i++){
   seams.samples++
   seams.max=Math.max(seams.max,Math.abs(edge(g,vertical,1,i/n)-edge(other,vertical,0,i/n)))
  }
 }
 const architecture={batches:buildings.length,triangles:0,bytes:0,crossings:[],invalid:0}
 const span=new T.Box3()
 for(const o of buildings){
  const g=o.geometry
  g.computeBoundingBox()
  o.updateMatrixWorld()
  o.userData.bounds=g.boundingBox.clone().applyMatrix4(o.matrixWorld)
  architecture.triangles+=g.index.count/3
  architecture.bytes+=g.index.array.byteLength
  for(const a of Object.values(g.attributes)){
   architecture.bytes+=a.array.byteLength
   if(!a.array.every(Number.isFinite))architecture.invalid++
  }
 }
 const targets=world.children.filter(c=>c.isInstancedMesh&&c.geometry.attributes.position.count>4&&c.geometry.boundingSphere?.radius!==0)
 const obstacles=[];let count=0,checked=0,soonest=8000,total=0,peak=0,angle=0,vertical=0
 const single=new T.Mesh(),mat=new T.Matrix4(),shape=new T.Sphere(),copies=[]
 for(let m of targets){
  if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere()
  for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,mat)
    copies.push([m.geometry,m.material,mat.clone(),shape.copy(m.geometry.boundingSphere).applyMatrix4(mat).clone()])
  }
 }
 const byCell=new Map()
 const key=(x,z)=>Math.floor(x/16)+Math.floor(z/16)*1000
 for(const record of copies){
  const {center:c,radius}=record[3],r=radius+1.55
  for(let x=Math.floor((c.x-r)/16);x<=Math.floor((c.x+r)/16);x++)
   for(let z=Math.floor((c.z-r)/16);z<=Math.floor((c.z+r)/16);z++){
    const id=x+1000*z
    if(!byCell.has(id))byCell.set(id,[])
    byCell.get(id).push(record)
   }
 }
 for(let i=0;i<end;i++){
  const origin=eye(i),to=eye(Math.min(i+1,end)),forward=to.clone().sub(origin)
  runner.set(origin,forward.clone().normalize())
  runner.far=forward.length()
  span.makeEmpty().expandByPoint(origin).expandByPoint(to)
  for(const b of buildings){
   if(span.intersectsBox(b.userData.bounds)&&runner.intersectObject(b,false).length)architecture.crossings.push(i)
  }
  if(i>=1816&&i<=1926){
   let hits=runner.intersectObjects(fixed,false)
   if(hits.length){count++;soonest=i}
  }
  for(let [g,m,mt,s] of byCell.get(key(origin.x,origin.z))||[]){
   if(origin.distanceToSquared(s.center)>(s.radius+1.4)**2)continue
   single.geometry=g;single.material=m;single.matrixWorld.copy(mt)
   const hits=runner.intersectObject(single,false)
   if(hits.length){count++;obstacles.push([i,mt.elements.slice(12,15),g.attributes.position.count]);soonest=Math.min(soonest,i)}
   checked++
  }
 }
 for(let i=0;i<79917;i++){
  const s=i/10,p=eye(s),q=eye(s+.1),step=p.distanceTo(q)
  total+=step;peak=Math.max(peak,step);angle=Math.max(angle,180/Math.PI*tangent(s,7).angleTo(tangent(s+.1,7)));vertical=Math.max(vertical,Math.abs(p.y-q.y))
 }
 return {seams,architecture,plazas,hides,banks,obstacles,count,soonest,checked,total,peak,angle,vertical,spacing:second-first}
})
console.log(tier,data);console.log('7992 eye-height segments. Tree intersections:',data.count,'Nearby tree meshes checked:',data.checked)
console.log('79917 steps. Smoothed distance (m):',data.total.toFixed(2),'Largest step (m):',data.peak.toFixed(3),'Largest heading change (deg):',data.angle.toFixed(3),'Marker spacing on GPX (m):',data.spacing.toFixed(2))
assert(data.seams.samples>10000&&data.seams.max<.00001)
assert(data.architecture.batches>0&&data.architecture.triangles>17000)
assert.equal(data.architecture.invalid,0)
assert.equal(data.hides,2)
assert.equal(new Set(data.plazas).size,5)
assert(data.plazas.includes('Maurice Hamer Park')&&data.plazas.includes('Popeye Lake'))
assert(data.banks>1000)
assert.deepEqual(data.architecture.crossings,[])
assert.equal(data.count,0);assert(data.checked>100&&data.peak<.13&&data.angle<1.2)
await p.click('#jumps button:first-child')
for(let [width,height] of [[320,568],[393,852],[568,320],[852,393],[768,1024],[1366,850]]){
 await p.setViewport({width,height})
 await new Promise(r=>setTimeout(r,200))
 const issues=await p.evaluate(()=>{
  const keys=[...document.querySelectorAll('#hud button,#scrub,#story')].filter(x=>x.getClientRects().length)
  let outOfBounds=keys.filter(x=>{let box=x.getBoundingClientRect();return box.left<0||box.top<0||box.right>innerWidth+1||box.bottom>innerHeight+1})
  let buttons=keys.filter(el=>el.tagName==='BUTTON')
  const blocked=buttons.filter(el=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')!==el})
  return [...outOfBounds,...blocked].map(x=>x.id||x.textContent)
 })
 console.log(width+'x'+height,issues.length?'CHECK':'PASS',...issues)
 assert.deepEqual(issues,[])
}
}finally{await browser.close()}
