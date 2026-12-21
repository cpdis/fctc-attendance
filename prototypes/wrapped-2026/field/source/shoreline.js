import * as T from './three.module.js'
import {banks} from './shore-data.js'
import {world,nearest} from './land.js'
import {sample,vegetation} from './habitat.js'
import {reserved} from './park-ground.js'
import {paved,built} from './streets.js'
import {rushes} from './wetland.js'
import {shade} from './grounds.js'
import {bunch,blades,groundAt} from './banks.js'
import {register} from './visibility.js'
import {fine} from './quality.js'

// Reeds belong at the waterline. A broad radius around the camera cannot
// distinguish a mown verge from the wet strip just beyond it.
export function shoreline(stock){
 // The root is narrow and buried in the bank. Near the path, twisted
 // stems and seed heads carry the silhouette in front of the distant tufts.
 const stalks=bunch(2),tussocks=bunch(1),green=blades()
 const fan=new T.PlaneGeometry(1,1,3,4).translate(0,.5,0)
 const pos=fan.attributes.position
 for(let i=0;i<pos.count;i++){
  const t=pos.getY(i),x=pos.getX(i)
  pos.setX(i,x*(.27+.73*t))
  pos.setZ(i,Math.sin(x*7)*(.08+t*.13))
 }
 fan.computeVertexNormals()
 const reed=rushes(),scrub=stock.leaves.clone(),groups=new Map(),occupied=new Set()
 const obj=new T.Object3D(),tint=new T.Color()
 function add(x,y,z,turn,w,h,value,kind){
  const key=[Math.floor(x/72),Math.floor(z/72),kind].join('/')
  if(!groups.has(key))groups.set(key,{kind,items:[]})
  obj.position.set(x,y,z);obj.rotation.y=turn;obj.scale.set(w,h,w);obj.updateMatrix()
  groups.get(key).items.push([obj.matrix.clone(),value])
 }
 for(const [s,side,x,z,u,v] of banks){
  // Keep the approved inlet, deck approaches, lookout and short access
  // trails clear. The west bridge has its own hand-placed shoreline.
  if(s>1640&&s<2120||Math.abs(s-3554)<18||Math.abs(s-4533)<18||
   Math.abs(s-7614)<9||Math.abs(s-6236)<7||Math.abs(s-6668)<8||s>7750&&s<7795)continue
  const a=x-2*u,b=z-2*v,wood=sample(a,b),green=vegetation(a,b)
  const dense=side<0&&(s>195&&s<558||s>=990&&s<1525||s>3130&&s<3514||s>5350&&s<6740||s>7480&&s<7710)
  const gap=side>0&&s>=755&&s<=1220||side<0&&s>2252&&s<2290
  const extent=dense?1:gap?.18:Math.min(1,Math.max(wood*.14,green*1.45-.41))
  let seed=Math.imul(Math.round(100*s+side),1103515245)
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  if(extent<.26||(!dense&&r()>extent+.18))continue
  // At the northern shore, the mown verge ends in a continuous bullrush bed.
  const northern=s>=293&&s<=509&&side<0
  const count=northern?19:dense?12:8
  for(let j=0;j<count;j++){
   const t=(j+r())/count*5.8-2.9,back=.3+r()*2.62
   const X=x-v*t-u*back,Z=z+u*t-v*back
   if(paved(X,Z)||built(X,Z)||reserved(X,Z,1.8))continue
   const [station,d]=nearest(X,Z)
   if(Math.abs(d)<2.82||Math.abs(station-s)>16)continue
   const y=Math.max(-1.06,groundAt(X,Z)-.07)
   const cell=Math.round(X*1.65)+8192*Math.round(Z*1.65)
   if(occupied.has(cell))continue
   occupied.add(cell)
   const pulse=.25*Math.sin(X*.46+Z*.21)+.18*Math.cos(Z*.64-X*.11)
   const high=(northern?3.19:dense?2.94:1.22+1.27*extent)+pulse
   const height=high*(.76+.37*r())-Math.min(0,y)*.85
   const w=1.85+r()*1.44,turn=Math.atan2(u,v)+(r()-.5)*1.35
   const value=.72+.49*r()
   if(Math.abs(d)<32){
    const thickness=1.44+.59*r()
    add(X,y-.12,Z,turn,thickness,height*(.56+.13*r()),value*.77,2)
    // A broken fringe of low tussocks softens the transition to mown grass.
    if(back>1.06&&Math.abs(d)>4.33){
     const a=X-.76*u,b=Z-.76*v
     if(!paved(a,b)&&!reserved(a,b))add(a,groundAt(a,b)-.064,b,turn,1.55,1.3+pulse,value*.85,3)
    }
    if(j%3===0)shade([X-.49,0,Z],[X+.49,0,Z],1.9)
   }
   // Backfill the lower half only. Stagger roots and varying heights.
   const outer=Math.abs(d)>24
   if(outer||back<(northern?2.44:1.92)){
    add(X,y-.43,Z,turn,w,height*(outer?1.07:.94),value*.73,0)
    add(X,y-.46,Z,turn+1.31,w*.87,height*(outer?1:.89),value*.68,0)
   }
   if(wood>2.8&&r()<.44&&y>-.59)add(X,y,Z,turn,2.6+2*r(),1.78+1.53*r(),.65+.32*r(),1)
  }
 }
 for(const {kind,items} of groups.values()){
  const mesh=fine(new T.InstancedMesh([fan,stock.bush,stalks,tussocks][kind],[reed,scrub,green,green][kind],items.length))
  mesh.name='Bank vegetation'
  items.forEach(([matrix,v],i)=>{
   mesh.setMatrixAt(i,matrix)
   mesh.setColorAt(i,tint.setRGB(v,v*.972,v*.79))
  })
  mesh.receiveShadow=true
  register(mesh,kind>=2?'reeds':'bank');world.add(mesh)
 }
}
