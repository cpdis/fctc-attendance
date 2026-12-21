import * as T from './three.module.js'
import {nearest,point,end,altitude,bridge,southBridge} from './centreline.js'
import {channel,mulch} from './footprint.js'
import {paved,lawn,built,openGrass} from './streets.js'
import {water,vegetation,sample} from './habitat.js'
import {underTrees} from './shoals.js'
const {sin,cos,abs}=Math
const mix=(a,b,t)=>a+(b-a)*t
function smooth(a,b,n){const t=Math.min(1,Math.max(0,(n-a)/(b-a)));return t*t*(3-2*t)}
import {pad,margin,pads} from './park-ground.js'
export function ground(s,d,x,z){
 const level=naturalGround(s,d,x,z)
 const p=pad(x,z)
 if(!p||abs(d)<1.66)return level
 const amount=(1-smooth(1.95,4.45,margin(p,x,z)))*smooth(1.66,2.5,abs(d))
 return mix(level,p.size[3],amount)
}
function naturalGround(s,d,x,z){
 const m=abs(d),k=abs(s-bridge),h=altitude(s)
 const und=.13*sin(x*.59+z*.14)+.075*sin(z*1.18-x*.4)+.18*sin(z*.12+x*.23)
 const land=h-.076+smooth(1.76,5,m)*(.08+und+smooth(8,25,d)*.45)
 let western=0
 if(k<314){
  const shore=7.8+2.6*sin(s*.043)+1.4*cos(s*.17)+sin(s*.35)*.38
  const abutment=(1-smooth(4,15,x))*(1-smooth(15,25,abs(z)))
  const lake=smooth(shore-3,shore+4,-d)*(1-abutment)
  const drain=k<40?1-smooth(1.05,4.05,abs(z-.35+sin(x*.095)*1.9)):0
  western=underTrees(x,z,d,mix(land,-2.5,Math.max(lake,drain)))
  if(k<142)return western
 }
 // Keep the verge above the continuous lake. Channels pass below their decks.
 const engineered=channel(x,z)
 const low=water(x,z),bank=smooth(1.9,3.08,m)
 const developed=paved(x,z)||built(x,z)
 const wet=developed||openGrass(s,d)?0:bank*Math.max(smooth(.17,.73,engineered),smooth(.39,.8,low+.039*sin(z*1.22+x*.4)))
 const drain=abs(s-southBridge)<30?(1-smooth(2.15,5.74,abs(x-758.9)))*(1-smooth(13,26,abs(z-1158.652))):0
 const relief=und*(.35+.65*smooth(4,13,m))
 const bed=mix(h-.088,mix(h,.14,smooth(7,33,m))+(developed?relief*.1:relief),smooth(2.4,6,m))
 // The climb at note 15 has a steep face towards the path.
 const u=(x-141)/17,v=(z+102)/20
 const rise=4.45*(1-smooth(.67,1.22,Math.hypot(u,v)))*(1-smooth(.49,.69,v))
 const bridgeRun=1-smooth(4.36,7.8,abs(s-4533))
 const basin=Math.max(wet,drain,bridgeRun*(1-smooth(7,23,m)))
 return mix(western,mix(bed+rise,-1.69,basin),smooth(142,187,k))
}
// Keep the grid locked to the approved crossing. A coarse outer grid has
// matching positions at every shared edge, including beside the fine grid.
export function terrain(place,material){
 const tiles=new Map()
 for(let s=-20;s<end+36;s+=16){
  const p=point(s)
  for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){
   const x=Math.floor((p.x+143)/50)+a,z=Math.floor((p.z+147)/50)+b
   if(Math.hypot(x*50-118-p.x,z*50-122-p.z)<238)tiles.set(x+z*1000,[x,z])
  }
 }
 // Use the same linear boundary on each side of a change of resolution.
 // Otherwise the edge forms a slit with a view through the opposite bank.
 for(const cell of tiles.values()){
  const [a,b]=cell
  const range=Math.abs(nearest(a*50-118,b*50-122)[1])
  // A coarse triangle can cross a whole play area and cover its flat pad.
  // Refine the few affected cells before stitching their shared edges.
  const site=pads.some(p=>Math.hypot(p.x-(a*50-118),p.z-(b*50-122))<57)
  cell.push(site||range<52?40:range<96?20:range<155?10:5)
 }
 for(const [key,[a,b,N]] of tiles){
  const x0=a*50-143,z0=b*50-147
  const geo=new T.BufferGeometry(),pos=[],col=[],uv=[],idx=[]
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   const x=x0+i*50/N,z=z0+j*50/N,[s,d]=nearest(x,z)
   const y=ground(s,d,x,z)
   pos.push(x,y,z);uv.push(x,z)
   const green=vegetation(x,z),mass=sample(x,z)
   const v=.6+.17*cos(x*.4+sin(z*.25))+.15*sin(z*.66+x*.21)+.07*sin(x*81+z*43)
   const gain=mix(1.04+green*.32,.76,smooth(1,10,mass))
   col.push(green,abs(s-bridge)<224?v*1.87:gain,mulch(x,z)>.31?-1:lawn(s,d,mass,water(x,z)))
   const u=j*(N+1)+i,l=u+N+1
   if(i<N&&j<N)idx.push(u,l,u+1,l,l+1,u+1)
  }
  function stitch(other,n,step){
   const rate=N/(tiles.get(other)?.[2]||N)
   if(rate<=1)return
   for(let j=0;j<N;j+=rate){
    const a=3*(n+j*step)+1,b=a+3*rate*step
    for(let k=1;k<rate;k++)pos[a+3*k*step]=mix(pos[a],pos[b],k/rate)
   }
  }
  stitch(key-1000,0,1);stitch(key+1000,N*(N+1),1)
  stitch(key-1,0,N+1);stitch(key+1,N,N+1)
  for(const [id,arr,size] of [['position',pos,3],['color',col,3],['uv',uv,2]])geo.setAttribute(id,new T.Float32BufferAttribute(arr,size))
  geo.setIndex(idx);geo.computeVertexNormals()
  geo.userData.grid=[a,b,N]
  place(geo,material)
 }
}

// Interpolate the final, stitched triangles. Natural ground alone cannot
// describe a slope after the outer tiles use a coarser grid.
export function meshHeight(tiles,x,z){
 const a=Math.floor((x+143)/50),b=Math.floor((z+147)/50)
 const tile=tiles.get(a+1000*b)
 if(!tile)return undefined
 const {n,pos}=tile
 const u=(x+143-50*a)*n/50,v=(z+147-50*b)*n/50
 const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j
 const k=3*(i+j*(n+1))+1,w=3*(n+1)
 // The diagonal runs from the lower left to the upper right.
 if(s+t<=1)return pos[k]*(1-s-t)+pos[k+3]*s+pos[k+w]*t
 return pos[k+w+3]*(s+t-1)+pos[k+3]*(1-t)+pos[k+w]*(1-s)
}
