import {edges} from './edges.js'
import {nearest,ground,point} from './land.js'
import {paved,built,removed} from './streets.js'
import {Block,cladding,facade,finish,SOLID,BRICK,RENDER,TILES,METAL,RAIL} from './building-kit.js'
import {residential,commercial} from './frontages.js'
import {roofs} from './roof-data.js'
import {plant,shade,paving} from './grounds.js'
import {light,mobile} from './quality.js'
import * as T from './three.module.js'

const trim=finish(SOLID,0xe5dec9,.83),iron=finish(SOLID,0x253635),pickets=finish(RAIL,0x283735)
const cap=finish(RENDER,0xe3d6b8,.68),limestone=finish(RENDER,0xb4a077,.62)
const brick=finish(BRICK,0x995d48,.65),maroon=finish(BRICK,0x804738,.7)
const seed=v=>{const f=Math.sin(v*89.33)*883.179;return f-Math.floor(f)}
const palettes=[
 [finish(RENDER,0xe7d8ba,.67),finish(TILES,0x96563a,.89),trim],
 [finish(BRICK,0xbd805c,.73),finish(TILES,0x9f6148,.9),iron],
 [finish(RENDER,0xded7c9,.69),finish(METAL,0x394343,.69),iron],
 [finish(BRICK,0xe2c099,.75),finish(METAL,0x747f79,.68),trim],
 [finish(RENDER,0xbbaf9b,.66),finish(TILES,0x744831,.91),trim]
]
function unpack(){
 const bytes=Uint8Array.from(atob(roofs),c=>c.charCodeAt(0)),data=new DataView(bytes.buffer)
 let offset=0
 function word(){const v=data.getInt16(offset,true);offset+=2;return v}
 return edges.blocks.map(([[[x,z]]])=>{
  const n=word(),count=word()
  const vertices=Array.from({length:n},()=>[x+word()/100,z+word()/100,word()/100])
  const indices=bytes.subarray(offset,offset+count*3)
  offset+=count*3
  return {vertices,indices}
 })
}
// Slope and eave heights vary by use. Hexagonal courts are lifted to the
// three-storey massing of the complex instead of taking low canopy returns.
function design(id){
 const [ring,h,use,area]=edges.blocks[id]
 const [x,z]=ring[0],r=seed(x+z*3.41)
 const stations=ring.slice(0,-1).map(([x,z])=>nearest(x,z))
 const [s,d]=stations.reduce((a,b)=>Math.abs(a[1])<=Math.abs(b[1])?a:b)
 const dist=Math.abs(d)
 const industrial=use==='industrial'||use==='commercial'||s>6000||s<0
 const court=s>4540&&s<5050&&ring.length===7&&area>950&&area<1350
 const apt=court||(!industrial&&(h>7.55||s>4560&&s<5300&&area>100))
 const levels=court?3:apt?Math.max(2,Math.round(h/3.2)):h>5.55?2:1
 const base=stations.reduce((sum,[m,t],i)=>sum+ground(m,t,...ring[i]),0)/stations.length
 const high=industrial?Math.max(4.65,h||6.45):levels*(apt?2.89:2.96)+.17
 const palette=palettes[Math.floor(r*palettes.length)]
 const [wall,roof,edge]=industrial?[finish(RENDER,r>.45?0xb5b7ad:0xa38973,.62),finish(METAL,0x9ca8ad,.73),[iron,maroon,trim][id%3]]
  :apt?[r>.48?brick:maroon,finish(TILES,0x813d2c,.76),r>.42?trim:iron]:palette
 return {ring,dist,base,high,industrial,apt,court,levels,seed:r,wall,roof,trim:edge}
}
function canopy(batch,geometry,info){
 const {base,high,roof,industrial,court}=info
 const slope=industrial?.045:court?.32:.42
 const {vertices,indices}=geometry
 const pts=vertices.map(([x,z,y])=>[x,base+high+y*slope,z])
 for(let j=0;j<indices.length;j+=3){
  const a=pts[indices[j]],b=pts[indices[j+1]],c=pts[indices[j+2]]
  const x=(b[1]-a[1])*(c[2]-a[2])-(c[1]-a[1])*(b[2]-a[2])
  const z=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
  const norm=Math.hypot(x,z)
  const u=norm?x/norm:0,v=norm?z/norm:1
  const n=batch.pos.length/3
  for(const p of [a,b,c])batch.vertex(p,roof,p[0]*v-p[2]*u,p[0]*u+p[2]*v)
  batch.index.push(n,n+1,n+2)
 }
}
function frontage(f,info){
 const {length:l,at,box,plane}=f,{apt,seed:r,wall,base,detail,industrial}=info
 const reach=apt?3.15:2.69
 if(l<3.2)return
 const step=industrial?12:apt?7:6
 const access=r<.5?.16:.84
 // Low planting and a broken line of garden trees frame the occupied
 // boundary. Leave openings for access and views of the main facade.
 for(let q=0;q<Math.ceil(l/step);q++){
  const u=seed(q*77+r),t=(q+.22+u*.58)/Math.ceil(l/step)
  const x=t*l
  if(Math.abs(t-access)<.09&&l>7)continue
  if(u>.41||industrial)plant(at(x,0,(industrial?6.2:4.57)+r*2.4),industrial?8:4.32+3.91*r,u,true)
  if(industrial)continue
  for(let j=-1;j<=1;j++){
   const size=seed(x+j*.81)
   plant(at(x+j,0,apt?2.38:1.53),.89+size*1.09,size,false)
  }
 }
 if(industrial)return
 if(l<5){
  if(!apt&&l>3.3)for(const x of [.34,l-.34])plant(at(x,0,.81),1.16+r*.56,r,false)
  return
 }
 paving(at(0,0,1),at(l,0,1),1.46)
 function safe(x,z){
  const [s,d]=nearest(x,z)
  return Math.abs(d)>3.2&&!paved(x,z)&&!built(x,z)&&Math.abs(ground(s,d,x,z)-base)<.77
 }
 // Leave the entry clear. Check the full setback, including the corners of
 // the parcel. On the tight southern bend a wall can face the path twice.
 const gap=apt?1.2:Math.min(l*.45,3.6)
 const from=r<.5?gap:0,to=r<.5?l:l-gap
 for(let i=from;i<to+.81;i+=.8){
  const [x,,z]=at(Math.min(to,i),0,reach+.33)
  if(!safe(x,z))return
 }
 shade(at(from,0,reach),at(to,0,reach),2.8)
 const fence=apt?wall:limestone
 const segs=Math.ceil((to-from)/3.18)
 const h=apt?.58:r<.35?1.23:.65
 box(from,to,-.88,h,reach-.19,reach,fence)
 box(from-.05,to+.05,h,h+.068,reach-.225,reach+.03,cap)
 if(detail===2&&h<1){
  plane(from,to,h+.07,1.21,reach-.062,pickets)
  box(from,to,1.21,1.26,reach-.116,reach-.014,iron)
 }
 for(let j=0;j<=segs;j++){
  const a=from+j*(to-from)/segs
  box(a-.15,a+.15,-.28,1.32,reach-.225,reach+.065,fence)
  box(a-.175,a+.175,1.32,1.4,reach-.26,reach+.106,cap)
  if(j&&detail===2){
   const k=seed(a+r)
   plant(at(a-.71,0,reach-.73),.8+k*.68,k,false)
   if(k>.31)plant(at(a-1.66,0,reach-.8),.92+k*.82,1-k,false)
  }
 }
}
export function skyline(replaced){
 const material=cladding(),roofGeometry=unpack(),cells=new Map()
 const survey=edges.blocks.map((_,id)=>design(id))
 // Finish each cell before starting the next. This bounds the transient
 // arrays on iOS and lets frustum culling drop entire streets at once.
 for(const [id,b] of survey.entries()){
  const [x,z]=b.ring[0],key=Math.floor(x/75)+'/'+Math.floor(z/75)
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push(id)
 }
 for(const ids of cells.values()){
  const batch=new Block()
  for(const id of ids){
   const info=survey[id],{ring,base,high,industrial,dist}=info
   if(removed(ring)||replaced?.(ring))continue
   canopy(batch,roofGeometry[id],info)
   const clockwise=T.ShapeUtils.isClockWise(ring.slice(0,-1).map(v=>new T.Vector2(...v)))
   for(let j=1;j<ring.length;j++){
    const a=ring[j-1],b=ring[j]
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<.01)continue
    const face=facade(batch,a,b,base,clockwise?-1:1)
    const {at,length:l,box,plane}=face
    const [x,,z]=at(l*.5,0),[s,d]=nearest(x,z),p=point(s)
    const [nx,,nz]=at(l*.5,0,1)
    const facing=((nx-x)*(p.x-x)+(nz-z)*(p.z-z))/Math.max(.1,Math.abs(d))
    const reach=Math.abs(d)
    const route=facing>.23
    const detail=reach<(light?23:mobile?36:49)&&facing>-.34?2:reach<91&&facing>-.57?1:0
    shade(at(0,0),at(l,0))
    const style={...info,detail,route,garage:!industrial&&!info.apt&&l>8&&route&&info.seed>.19,seed:seed(id+j*.4)}
    if((facing<-.62&&reach>48)||dist>136||l<1.15){
     plane(0,l,-1.8,high,0,info.wall,.64,.27)
    }else if(industrial)commercial(face,style)
    else residential(face,style)
    if(reach<114&&l>1){
     box(-.13,l+.13,high-.18,high,.0,.49,info.trim)
     if(detail)box(-.08,l+.08,high-.108,high+.032,.44,.535,iron)
    }
    if(detail&&route)frontage(face,style)
   }
  }
  batch.mount(material)
 }
}
