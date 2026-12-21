// Normalise Overture and GPX into the same east/south metre coordinates.
// Keep polygons and useful street labels only. No private attributes or addresses.
import {readFileSync,writeFileSync} from 'node:fs'
import {point,tangent,nearest,end} from '../source/centreline.js'
const raw=name=>JSON.parse(readFileSync(process.argv[2]+'/'+name+'.geojson')).features
const out=(name,str)=>writeFileSync(new URL(name,import.meta.url),str)
const round=v=>Math.round(v*10)/10
const coord=([lng,lat])=>[round((lng-115.79615)*94380),round((-31.91933-lat)*111195)]
const rings=g=>g.type==='MultiPolygon'?g.coordinates.map(p=>p[0]):g.type==='Polygon'?[g.coordinates[0]]:[]
const visible=([x,z])=>x>-380&&x<2270&&z>-1620&&z<1560
const roads=[],trails=[],blocks=[],zones=[],waters=[]
const lanes={primary:8.8,secondary:7.4,tertiary:7.2,residential:6.2,unclassified:6.3,service:4.5}
for(const {properties:p,geometry:g} of raw('roads')){
 if(g.type!=='LineString'||p.subtype!=='road')continue
 const line=g.coordinates.map(coord)
 if(!line.some(visible))continue
 const name=p.names?.primary||'',w=lanes[p.class]
 if(w)roads.push([w,line,name])
 else if(['footway','track','path','cycleway'].includes(p.class))trails.push([p.road_surface?.[0]?.value||'',line,name])
}
for(const {properties:p,geometry:g} of raw('footprints'))for(const shell of rings(g)){
 const ring=shell.map(coord)
 if(!ring.some(visible)||ring.length<4)continue
 const area=Math.abs(ring.slice(1).reduce((sum,[x,z],i)=>sum+x*ring[i][1]-z*ring[i][0],0))/2
 if(area<11)continue
 const use=p.class||p.subtype||''
 const h=p.height>2?Math.max(3.3,Math.min(p.height,38)):p.num_floors?p.num_floors*3.1:0
 blocks.push([ring,round(h),use,Math.round(area)])
}
for(const {properties:p,geometry:g} of raw('land_use')){
 if(!['park','grass','pitch','school','residential','industrial','commercial'].includes(p.class))continue
 for(const shell of rings(g)){
  const ring=shell.map(coord)
  if(ring.some(visible))zones.push([p.class,ring])
 }
}
for(const {properties:p,geometry:g} of raw('water')){
 if(!['water','lake','basin'].includes(p.class))continue
 for(const shell of rings(g)){
  const ring=shell.map(coord)
  if(ring.some(visible))waters.push([p.names?.primary||'',ring])
 }
}
const houselist=[],seg=(paths,tail=0)=>paths.flatMap(([code,line,name])=>line.slice(1).map(([u,v],i)=>{
 const [x,z]=line[i],a=u-x,b=v-z,len=Math.hypot(a,b)
 return {x,z,a,b,len,code,name}
}).filter(t=>t.len>.1))
const drive=seg(roads),walk=seg(trails)
const dist=({x,z,a,b,len},u,v)=>{
 const t=Math.min(1,Math.max(0,((u-x)*a+(v-z)*b)/(len*len)))
 return Math.hypot(u-x-t*a,v-z-t*b)
}
// Ignore diagonal crossings and parallel paths more than six metres away.
function match(items,p,t,limit,side=0){
 let best=limit,which
 for(const m of items){
  const {x,z,a,b,len}=m
  if(Math.abs(p.x-x)>len+best||Math.abs(p.z-z)>len+best)continue
  if(!side&&Math.abs(t.x*a+t.z*b)<.77*len)continue
  if(side&&((z-p.z)*t.x-(x-p.x)*t.z)*side<0)continue
  const d=dist(m,p.x,p.z)
  if(d<best){which=m;best=d}
 }
 return [which?.code,Math.round(best),which?.name]
}
const close=blocks.filter(([ring,h,use,area])=>{
 let d=Infinity,m
 for(const [x,z] of ring){
  const [s,b]=nearest(x,z)
  if(Math.abs(b)<d){d=Math.abs(b);m=s}
 }
 if(d>165||d<3.2)return false
 houselist.push([m,d,h,use,area])
 return true
})
const profile=[],groups=[]
for(let s=0;s<end;s+=5){
 const p=point(s),t=tangent(s,4),[road,gap,street]=match(drive,p,t,125,1),[kind,d,name]=match(walk,p,t,6)
 const home=houselist.filter(([at])=>Math.abs(at-s)<40).reduce((l,[,r])=>Math.min(l,r),180)
 const hard=['paved','paving_stones','asphalt','concrete'].includes(kind)
 profile.push([hard?1:0,Math.min(gap,Math.round(home)),kind||'',d,street||'',home])
 if(!(s%250))groups.push([s,0,0,0,0,0])
 const row=groups.at(-1)
 if(hard)row[1]++
 else if(['unpaved','gravel'].includes(kind))row[2]++
 if(gap<35)row[3]++
 if(home<60)row[4]++
 if(name==='Herdsman Loop Trail')row[5]++
}
// Smooth isolated class changes, retaining any long stretches without a surface tag.
const cover=profile.map((row,i)=>{
 const local=profile.slice(Math.max(0,i-3),i+4)
 const strength=local.reduce((sum,t)=>sum+t[0],0)/local.length
 const hard=i*5>1620&&i*5<2100?0:Math.min(1,Math.max(0,(strength-.28)*2.5))
 return [round(hard),row[1]]
})
console.log('s paved dirt road35 house60 named /50\n'+groups.map(g=>g.join(' ')).join('\n'))
console.log('heights',close.filter(b=>b[1]).length,'of',close.length,'buildings. Peak',Math.max(...close.map(b=>b[1])))
console.log('roads',roads.length,'trails',trails.length,'water',waters.length,'zones',zones.length)
out('atlas-data.json',JSON.stringify({roads,trails,blocks,zones,waters}))
out('profile.json',JSON.stringify(profile))
const streets=roads.filter(([,line])=>line.some(([x,z])=>Math.abs(nearest(x,z)[1])<190)).map(([w,l])=>[w,l])
out('../source/edges.js','// Overture Maps 2026-12-16. See credits.txt.\nexport const edges='+JSON.stringify({streets,blocks:close,cover})+'\n')
