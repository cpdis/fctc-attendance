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
   if(path==='field/source/main.js')data=data.toString().replace('showVegetation(camera,sun,lake.position.y);','')
   await req.respond({status:200,body:data,contentType:mime})
  }catch{await req.respond({status:404,body:''})}
 })
 await p.goto('http://scene.test/field/source/index.html?detail='+tier)
 await p.waitForSelector('#hud:not([hidden])')
 const result=await p.evaluate(async()=>{
  const {point,tangent,end,world,ground,nearest}=await import('./land.js')
  const T=await import('./three.module.js')
  const {first,last,join,pose,speed,stops,placeName}=await import('../../filament/source/route.js')
  const {move,itinerary}=await import('./pace.js')
  const {runners}=await import('./crossing.js')
  const {venue,origin}=await import('../../filament/source/kit.js')
  world.updateMatrixWorld(true)
  const get=(s,aspect=1.7)=>s<join||s>end?pose(s,aspect):{p:point(s),dir:tangent(s+1.5,7),pitch:0}
  const route={first,last,join,stops,end,away:[],trail:[],back:[]}
  const stats={tiers:[],segments:0,peaks:[0,0,0],hits:[],floors:[],stops:0,valid:0,issues:[]}
  // Check the actual marker set and eviction after the GPX wraps.
  for(const key of ['return','approach','finish']){
   location.hash=key
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const visible=runners.filter(r=>r.group.visible)
   const loaded=runners.filter(r=>r.paint.map)
   if(key==='return'&&!runners[0].group.visible)stats.issues.push(['missing return marker'])
   if(visible.some(r=>!r.paint.map)||loaded.length>2)stats.issues.push(['textures',key,loaded.length])
  }
  for(const key of ['crossing','homeCrossing']){
   if(placeName(stops[key])!=='Jon Sanders Drive')stats.issues.push(['road label',key])
  }
  // Compare the paved node against the final footprint and log the
  // remaining relief. The rest of the leg eases over natural undulations.
  stats.maxMesh=0;stats.maxApron=0;stats.checked=0
  const single=new T.Mesh(),checks=[],ray=new T.Raycaster()
  const matrix=new T.Matrix4()
  const centres=new Set()
  for(const o of world.children){
   if(o.isInstancedMesh){
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,matrix)
     const [x,,z]=matrix.elements.slice(12)
     if(x<505||x>657||z> -1076||z< -1295)continue
     if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
     checks.push([o.geometry.boundingSphere.clone().applyMatrix4(matrix),o,matrix.clone()])
    }
   }
  }
  const fixed=world.children.filter(o=>['Built edge','Roadside','Kerbs','Playground','Boardwalk','Park information','Park seat'].includes(o.name)).map(o=>[new T.Box3().setFromObject(o),o])
  const tiles=world.children.filter(o=>o.geometry?.userData.grid)
  for(let s=first;s<join;s+=1)route.away.push(get(s).p.toArray())
  for(let s=0;s<=235;s+=1)route.trail.push(point(s).toArray())
  for(let s=end;s<=last;s+=1)route.back.push(get(s).p.toArray())
  for(const [from,to] of [[first,join],[end,last]]){
   for(let s=from;s<to;s+=.5){
    const a=get(s).p.clone(),b=get(Math.min(to,s+.5)).p.clone()
    if(a.z>-1234.9&&Math.abs(nearest(a.x,a.z)[1])>2.5){
     ray.set(new T.Vector3(a.x,4,a.z),new T.Vector3(0,-1,0));ray.far=7
     const groundY=ray.intersectObjects(tiles,false)[0]?.point.y
     if(!Number.isFinite(groundY))throw Error("No ground under route at "+s)
     stats.maxMesh=Math.max(stats.maxMesh,Math.abs(a.y-groundY))
     stats.checked++
     const delta=Math.abs(a.y-ground(...nearest(a.x,a.z),a.x,a.z))
     if(a.z<-1232)stats.maxApron=Math.max(stats.maxApron,delta)
    }
    a.y+=1.62;b.y+=1.62
    const forward=b.sub(a)
    ray.set(a,forward.clone().normalize());ray.far=forward.length()
    for(const [sphere,mesh,mat] of checks){
     if(!ray.ray.intersectsSphere(sphere)||sphere.center.distanceTo(a)>sphere.radius+1)continue
     single.geometry=mesh.geometry;single.material=mesh.material;single.matrixWorld.copy(mat)
     if(ray.intersectObject(single,false).length){
      const coords=mat.elements.slice(12,15).map(x=>+x.toFixed(2))
      if(!centres.has(coords.join()))stats.hits.push([s,...coords,mesh.geometry.attributes.position.count])
      centres.add(coords.join())
     }
    }
    for(const [box,m] of fixed)if(box.distanceToPoint(a)<1.2&&ray.intersectObject(m,false).length)stats.hits.push([s,m.name])
    if(a.z< -1230&&ray.intersectObject(venue,true).length)stats.hits.push([s,'venue'])
    stats.segments++
   }
  }
  for(const aspect of [320/915,390/844,768/1024,1366/850]){
   if(get(last,aspect).p.x>=origin.x)stats.issues.push(['finish beyond doorway',aspect])
  }
  for(const d of [390/844,768/1024,1366/850]){
   const enter=last-3.74
   const step=get(enter,d).p.distanceTo(get(enter+.05,d).p)
   if(step<.04)stats.issues.push(['stalled at threshold',d,step])
   for(const [from,to] of [[first,join+.1],[end-.1,last]]){
    for(let s=from;s<to;s+=.05){
     const a=get(s,d),b=get(Math.min(to,s+.05),d)
     const values=[a.p.distanceTo(b.p),a.dir.angleTo(b.dir)*180/Math.PI,Math.abs(a.pitch-b.pitch)*180/Math.PI]
     for(const [i,v] of values.entries())stats.peaks[i]=Math.max(stats.peaks[i],v)
     if(values[0]>.105||values[1]>4||values[2]>4)stats.issues.push([+s.toFixed(2),...values])
     stats.valid++
    }
   }
  }
  // A coarse natural terrain cell must not break through the lane surface.
  for(let x=536.5;x<540.55;x+=.4)for(let z=-1277;z< -1243;z+=.5){
   ray.set(new T.Vector3(x,4,z),new T.Vector3(0,-1,0));ray.far=6
   const y=ray.intersectObjects(tiles,false)[0]?.point.y
   if(y>.274)stats.floors.push([x,z,y])
  }
  let s=first,frames=0
  const limit=itinerary(0,end,1862.52,tangent,'flow')
  for(const stop of [...runners.map(r=>r.at-3.4),last]){
   let velocity=0
   while(s<stop&&frames++<30000){
    const step=move(1/30,s,velocity,stop,at=>at<join||at>end?speed(at,55):limit(at,55,false))
    if(!(step.s>=s&&step.s<=stop))throw Error('Nonmonotonic move at '+s)
    velocity=step.velocity;s=step.s
   }
   if(s===stop)stats.stops++
  }
  stats.seconds=+(frames/30).toFixed(2)
  return {route,stats}
 })
 const {route,stats}=result
 console.log(tier,'connector metres',route.away.length,route.back.length, 'GPX join',route.join)
 console.log('Checks',stats.segments,'eye segments,',stats.valid,'pose pairs. Max step (m), yaw and pitch (deg)',stats.peaks)
 console.log('Approach',stats.checked,'heights, max ground error (m)',stats.maxMesh.toFixed(4),'apron error (m)',stats.maxApron.toFixed(4))
 assert(stats.checked===583&&stats.maxMesh<.01&&stats.maxApron<.03)
 console.log('Fast travel',stats.seconds,'s.',stats.stops,'stops including finish.')
 console.log('Intersections',stats.hits.length,stats.hits.slice(0,8),'discontinuities',stats.issues.length,stats.issues.slice(0,5),'raised terrain',stats.floors.length,stats.floors.slice(0,2))
 if(tier==='full')await writeFile(new URL('fit.json',import.meta.url),JSON.stringify(route,(k,v)=>typeof v==='number'?+v.toFixed(3):v))
 assert.equal(stats.hits.length+stats.issues.length+stats.floors.length,0)
 assert.equal(stats.stops,30)
 assert.deepEqual(fail,[])
}finally{await chrome.close()}
