import * as T from '../../field/source/three.module.js'
import {point,nearest,tangent,ground,clamp,mix,end,smooth} from '../../field/source/land.js'
import {meshHeight} from '../../field/source/terrain.js'
import {addPavement} from '../../field/source/footprint.js'
import {V,at,origin} from './kit.js'

// Lay the apron down to the existing mapped bitumen. Planting and
// ground height must agree on the boundary at the two roller tracks.
addPavement([
 [[521,-1248],[541,-1248],[548,-1234],[554,-1228],[542,-1225],[520,-1217],[521,-1248]],
 [[533,-1288],[543,-1288],[543,-1246],[533,-1246],[533,-1288]]
])

// Use the lap's east/south metre grid. Only the GPX uses 0 through end.
// Curve lengths here include the approach and return in separate ranges.
function bed(x,z){
 const h=ground(...nearest(x,z),x,z)
 const edge=1-smooth(-1241,-1234,z)
 return new V(x,mix(h,origin.y-.019,edge),z)
}
const level=(x,z)=>at(x,z>0?-.02:0,z)
function curve(nodes){
 const path=new T.CatmullRomCurve3(nodes)
 path.arcLengthDivisions=1100
 const n=path.getLength()
 function sample(d){
  // Interpolate surveyed heights with the curve. Sampling the nearest
  // terrain class every frame creates a height step at each road edge.
  return path.getPointAt(clamp(d/n,0,1))
 }
 return {n,sample,station(v){
  let best=0,least=Infinity
  for(let i=0;i<n;i+=.25){
   const l=sample(i).distanceToSquared(v)
   if(l<least){least=l;best=i}
  }
  return best
 }}
}
// Fit the red trace to mapped road junctions and roof corners, then ease
// into the GPX tangent. The width of the drawn stroke covers several metres.
export const join=96
const road=[
 [538.53,-1242.8],[543.1,-1234.8],[548.73,-1226.7],[549.97,-1211.6],
 [550.23,-1204.7],[554.8,-1201.5],[566,-1197.3],[575.1,-1192.44],
 [581.3,-1185.3],[584.01,-1176.8],[587,-1156],[591.46,-1130],[593.59,-1114.5]
].map(p=>bed(...p))
const startP=point(join),endP=point(end)
const away=curve([
 level(2.77,2.24),level(-.41,2.37),level(-5.8,2.35),level(-12.8,2.32),...road,
 bed(593.82,-1108.5),startP.clone().addScaledVector(tangent(join),-2.72),startP
])
const back=curve([
 endP,endP.clone().addScaledVector(tangent(end),2.41),point(56),point(78),point(85),
 bed(594.31,-1107.2),...road.slice().reverse(),level(-12.8,2.32),level(-4.2,2.33),level(-1.33,2.14),
 level(-.312,1.31),level(-.11,.12),level(-.021,-1.27),level(.02,-2.28),level(.06,-2.915)
])
export const first=join-away.n,last=end+back.n
// Bake the approach heights once after the terrain has been stitched.
// The GPX and the warehouse have their own upper walking surfaces.
export function fitSurface(world){
 const tiles=new Map()
 for(const {geometry} of world.children){
  if(!geometry?.userData.grid)continue
  const [a,b,n]=geometry.userData.grid
  tiles.set(a+b*1000,{n,pos:geometry.attributes.position.array})
 }
 for(const path of [away,back]){
  const count=Math.ceil(path.n*4),y=[]
  for(let i=0;i<=count;i++){
   const p=path.sample(path.n*i/count)
   const groundY=meshHeight(tiles,p.x,p.z)
   const trail=Math.abs(nearest(p.x,p.z)[1])
   const weight=smooth(-1242,-1235,p.z)*smooth(1.65,2.5,trail)
   y.push(mix(p.y,groundY??p.y,weight))
  }
  // Smooth over half a metre to avoid a kink at each triangle edge.
  path.heights=y.map((v,i)=>i===0||i===count?v:(y[i-1]+2*v+y[i+1])*.25)
 }
}
const home=last-4.3
const crossing=bed(581,-1186)
const junction=away.station(crossing),homeJunction=end+back.station(crossing)
export const stops={lane:first,pearson:first+away.station(bed(543,-1234.8)),crossing:first+junction,homeCrossing:homeJunction,
 verge:join-39,turn:join-9,entrance:join,return:end,approach:end+back.station(bed(587,-1156)),
 doors:home,inside:last-1.98,finish:last}
const clear=[]
for(const route of [away,back])for(let d=0;d<route.n;d+=1.5)clear.push(route.sample(d))
export function clearance(x,z,radius=5.4){
 if(z> -1097||x<507||x>652)return false
 if(x>517&&x<542&&z< -1232)return true
 return clear.some(p=>(p.x-x)**2+(p.z-z)**2<radius*radius)
}
const flat=v=>v.setY(0).normalize()
function direction(path,d){
 return flat(path.sample(d+1.25).sub(path.sample(d-1.25)))
}
export function pose(s,aspect=1.7){
 const outward=s<join,path=outward?away:back,d=outward?s-first:s-end
 const p=path.sample(d),dir=direction(path,d)
 if(path.heights){
  const h=path.heights,t=clamp(d/path.n,0,1)*(h.length-1),i=Math.floor(t)
  p.y=mix(h[i],h[i+1]??h[i],t-i)
 }
 if(outward){
  dir.lerp(tangent(join+1.5,7),smooth(join-3.47,join,s)).normalize()
 }else{
  dir.lerp(tangent(end+1.5,7),1-smooth(end,end+3.7,s)).normalize()
 }
 let pitch=0
 if(!outward){
  const k=smooth(last-3.74,last,s)
  // End in front of the same workbench. Keep the eye at standing height.
  // Keep all three labels in frame as the screen gets narrower.
  const narrow=1-smooth(.42,.95,aspect)
  // Keep the eye at least 5 cm inside the door even in a slim window.
  const extra=clamp(.42/aspect-1,0,.06)
  if(k>0){
   const enter=path.sample(back.n-3.74)
   const goal=level(-.08,-2.1+1.87*narrow+extra*3)
   // Match the incoming speed even on a narrow screen, where the camera
   // travels less distance to keep the board in view. Only the aim eases in.
   const t=clamp(1-(last-s)/3.74,0,1),ratio=enter.distanceTo(goal)/3.74
   p.copy(enter).lerp(goal,t/(ratio+(1-ratio)*t))
  }
  const aim=at(0,2.73,-5.73).sub(p)
  pitch=k*(Math.atan2(aim.y-1.62,Math.hypot(aim.x,aim.z))+.052)
  dir.lerp(flat(aim),k).normalize()
 }
 // Frame the open bay at the start, then look along the lane.
 if(outward)dir.applyAxisAngle(new V(0,1,0),-.29*(1-smooth(first,first+5.7,s)))
 return {p,dir,pitch}
}
export function speed(s,rate){
 if(s<first+22||s>last-24)return Math.min(rate,s>last-8?1.8:5.4)
 if(Math.abs(s-stops.crossing)<12||Math.abs(s-homeJunction)<12||Math.abs(s-join)<12||Math.abs(s-end)<13)return Math.min(rate,5)
 return Math.min(rate,15)
}
export function placeName(s){
 if(s<first+18)return 'Filament Coffee'
 if(s<stops.crossing-10)return 'Pearson Way'
 if(s<stops.crossing+10)return 'Jon Sanders Drive'
 if(s<join)return 'To Herdsman Lake'
 if(s>=last)return 'Back at Filament'
 if(s>last-6.8)return 'Through the blue doors'
 if(Math.abs(s-homeJunction)<=10)return 'Jon Sanders Drive'
 if(s>homeJunction)return 'Pearson Way'
 return 'Back to Filament'
}
