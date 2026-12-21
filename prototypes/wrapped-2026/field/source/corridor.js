import {reserved} from './park-ground.js'
import {shoreline} from './shoreline.js'
import {farBank} from './far-bank.js'
import {plants} from './grounds.js'
import {mulch,channel} from './footprint.js'
import {paved,lawn,built,openGrass} from './streets.js'
import * as T from './three.module.js'
import {register,falloff} from './visibility.js'
import {nearest,ground,offset,end,world,mobile,southBridge} from './land.js'
import {sample,vegetation,water} from './habitat.js'
import {timberline} from './trees.js'
import {blades,bunch,groundAt} from './banks.js'
import {rushes} from './wetland.js'
import {fine} from './quality.js'
const tau=Math.PI*2
function rng(seed){
 let x=seed>>>0
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
}
function clear(s,d){
 if(s>1625&&s<2180||Math.abs(s-4533)<7&&Math.abs(d)<3)return false
 if(Math.abs(s-southBridge)<8&&Math.abs(d)<6)return false
 const gap=end/29
 const verge=s>6785&&s<7262?-d:d
 return !(verge>0&&verge<6&&Math.abs(s%gap-gap/2+1)<4)
}
const obj=new T.Object3D(),colour=new T.Color()
export const roots=[]
// One cell, one deterministic candidate. World-space placement avoids
// thickening one side on hairpins. Use a finer species mix under tall crowns.
export function corridor(stock,scrubStock,keepClear){
 const batches=new Map(),r=rng(10963942)
 const add=(geo,mat,scale,shade,cast,kind)=>{
  const key=[geo.id,mat.id,Math.floor(obj.position.x/140),Math.floor(obj.position.z/140),cast].join('/')
  if(!batches.has(key))batches.set(key,{geo,mat,cast,kind,items:[]})
  obj.scale.copy(scale);obj.updateMatrix()
  batches.get(key).items.push([obj.matrix.clone(),shade])
 }
 const sizes=new T.Vector3()
 const heights=new Map()
 function height(geo){
  if(!heights.has(geo)){geo.computeBoundingBox();heights.set(geo,geo.boundingBox.max.y)}
  return heights.get(geo)
 }
 // Generate a band of possible planting sites once. No tile requests while walking.
 for(let gx=-172;gx<1972;gx+=5)for(let gz=-1270;gz<1280;gz+=5){
  const x=gx+r()*4.6,z=gz+r()*4.6
  let h=sample(x,z)
  // Observed cover at the entrance, the two Jon Sanders forks and
  // beside the east playground. Do not seed a tree down the median.
  const grove=(x>506&&x<575&&z>-1098&&z< -1056)||
   (x>1750&&x<1792&&z>301&&z<349)||(x>1832&&x<1898&&z>270&&z<348)||
   (x>884&&x<965&&z> -1002&&z< -944)
  if((x-72)**2+(z-291)**2<36||(x-76)**2+(z-313)**2<37)h=Math.max(h,8.3)
  if(grove)h=Math.max(h,5.8+4.3*r())
  if(h<2.45||paved(x,z)||built(x,z))continue
  const [s,d]=nearest(x,z),a=Math.abs(d)
  if(a>185||a<3.14||!clear(s,d)||mulch(x,z)>.2||channel(x,z)>.52)continue
  if((s>3120&&s<3435&&d>12)||(s>4070&&s<4178&&d>3&&a<23))continue
  if(a>80&&h<4)continue
  const near=a<12
  const probability=(near?.94:a<39?.82:a<106?.56:.34)*Math.min(1,h/5)
  if(r()>probability||water(x,z)>.75||s>1651&&s<1718&&d>0&&d<47)continue
  const y=ground(s,d,x,z)
  if(y< -1.03)continue
  const full=near&&h>6&&r()<.64
  const family=timberline.type[Math.floor(r()*5)]
  const [wood,leaf]=full?[family.geo,family.branches]:stock.forms[Math.floor(r()*3)][a<14?0:1]
  const sy=Math.min(1.74,Math.max(.35,(h+.76)*(.95+.18*r())/height(leaf)))
  // Limit horizontal spread by root clearance. Check the lowest branches
  // of every near tree against the actual path, including the next bend.
  let width=Math.min((a-1.6)/(full?2.3:3.22),1.62,sy*(.97+.35*r()))
  const angle=tau*r()
  // Draw the same random values when a facility replaces a tree.
  // A clearing must not reseed the following kilometres of woodland.
  const trunkTone=.74+.76*r(),crownTone=.71+.51*r()
  if(keepClear?.(x,z)||reserved(x,z,2.2)||x>761&&x<877&&z>-998&&z< -831||s>4180&&s<4480&&d>2&&d<39&&h<6)continue
  if(a<14){
   // Low leaf cards can reach farther than their attachment point.
   // Keep the full lower crown clear, even at a small, leaning sapling.
   for(const geometry of [wood,leaf]){
    const {position:p}=geometry.attributes
    for(let i=0;i<p.count;i++){
     if(p.getY(i)*sy+y>3.7)continue
     const radius=Math.hypot(p.getX(i),p.getZ(i))
     if(radius*width>a-1.45)width=(a-1.45)/radius
    }
   }
   roots.push([x,y,z,s,d,width,sy])
  }
  obj.position.set(x,y-.13,z);obj.rotation.set(0,angle,0)
  sizes.set(width,sy,width)
  add(wood,full?timberline.bark:stock.bark,sizes,trunkTone,a<39,full?'grove':'woods')
  add(leaf,full?timberline.crown:a<22?stock.fineLeaves:stock.leaves,sizes,crownTone,a<39,full?'grove':'woods')
 }
 // Reuse the same wind and light response as the wetland. The garden
 // plantings have a separate seed so they cannot move an established tree.
 for(const {x,y,z,h,tree,seed} of plants){
  if(keepClear?.(x,z)||reserved(x,z))continue
  const [wood,leaf]=stock.forms[Math.floor(seed*3)][tree&&h>4.4?0:1]
  const sy=h/height(leaf),w=sy*(tree?.89:1.52)
  obj.position.set(x,y-(tree?.07:h*.23),z)
  obj.rotation.set(0,seed*tau,0)
  sizes.set(w,sy,w)
  add(wood,stock.bark,sizes,.68+.5*seed,true,'woods')
  add(leaf,tree?stock.fineLeaves:stock.leaves,sizes,.52+.51*seed,true,'woods')
 }
 for(const {geo,mat,cast,kind,items} of batches.values()){
  const m=new T.InstancedMesh(geo,mat,items.length)
  items.forEach(([matrix,tone],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,colour.setScalar(tone))})
  m.receiveShadow=true;m.castShadow=cast
  register(m,kind);world.add(m)
 }
 farBank(stock.leaves.map)
 shoreline(stock)
 return verge(stock,scrubStock)
}

// The fine understorey uses a rolling set of fixed buffers. Seed each 12 m
// strip by distance. Scrubbing backwards recreates the very same plants.
function verge({bush,leaves},{branch,materials}){
 const reed=rushes(),green=blades(),dry=blades()
 // A curved dry leaf at unit scale. Keep ground detail local to the eye.
 const leaf=new T.BufferGeometry()
 leaf.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,-.11,.04,-.12,.03,.075,.06,.35,.07,-.1,.5,.1,-.18],3))
 leaf.setIndex([0,1,2,2,1,3,2,3,4]);leaf.computeVertexNormals()
 const brown=new T.MeshLambertMaterial({side:T.DoubleSide})
 // Bushes share the leaf atlas with the forest. Give them a separate
 // distance band that ends before their rolling buffer is reused.
 const bushes=leaves.clone()
 const types=[
  [bunch(0),green,'grass',360,false],[bunch(1),dry,'reeds',90,true],
  [bush,reed,'shrubs',420,false],[bush,bushes,'shrubs',130,false],
  [leaf,brown,'litter',480,false],
  [branch[0],materials[0],'shrubs',5,true],[branch[1],materials[1],'shrubs',5,false]
 ]
 const span=12,radius=mobile?7:9,count=radius*2+1
 const slots=Array.from({length:count},()=>({
  id:null,meshes:types.map(([geo,mat,kind,cap,cast])=>{
   falloff(mat,kind)
   const mesh=fine(new T.InstancedMesh(geo,mat,cap))
   mesh.receiveShadow=true;mesh.castShadow=cast;mesh.count=0
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.visible=false;world.add(mesh);return mesh
  })
 }))
 function fill(slot,id){
  const meshes=slot.meshes
  slot.id=id
  meshes.forEach(m=>m.count=0)
  const r=rng(Math.imul(111117,id)+107572)
  function add(n,p,a,w,h,value){
   const m=meshes[n]
   if(m.count>=types[n][3])return
   obj.position.copy(p);obj.rotation.set(0,a,0);obj.scale.set(w,h,w);obj.updateMatrix()
   m.setMatrixAt(m.count,obj.matrix);m.setColorAt(m.count++,colour.setRGB(value*(.92+r()*.24),value,value*(.75+r()*.31)))
  }
  if(id*span>=-24&&id*span<end+24)for(let i=0;i<536;i++){
   const s=(id+r())*span,edge=i<388
   const d=(i%2?1:-1)*(edge?1.45+Math.pow(r(),1.82)*4.8:4+Math.pow(r(),1.35)*34)
   if(!clear(s,d))continue
   const p=offset(s,d),[,lateral]=nearest(p.x,p.z)
   if(paved(p.x,p.z)||mulch(p.x,p.z)>.25||openGrass(s,d)||Math.abs(lateral)<(edge?1.5:3.35))continue
   p.y=groundAt(p.x,p.z)-.024
   if(p.y< -1.24||channel(p.x,p.z)>.59)continue
   if(reserved(p.x,p.z))continue
   if(s>625&&s<666&&d<0&&d> -10&&i%9)continue
   if(s>990&&s<1230&&d<0&&i%7)continue
   if(s>3420&&s<3554&&d<0&&i%5)continue
   const lush=vegetation(p.x,p.z),height=sample(p.x,p.z),wet=water(p.x,p.z)
   const cut=lawn(s,d,height,wet)
   if(cut>.1&&r()<cut*(edge?.96:.85))continue
   const patch=.56+.22*Math.sin(p.x*.98+p.z*.84)+.22*Math.cos(p.x*.27-p.z*.34)
   const size=(.53+.8*r())*(.62+.54*lush)
   const gain=.22+.23*r()+.13*lush
   if(edge){
    if(r()>.48+.29*lush+.23*patch)continue
    if(Math.abs(d)>2.22&&r()<.17+.32*wet)add(1,p,tau*r(),size,size*(.65+patch),gain)
    else add(0,p,tau*r(),size,size*(.85+.95*patch),gain*.58)
   }else{
    // Swathes of low wetland growth in treeless gaps. Leave open grassy
    // verges where the satellite shows little uptake or a dry outer bank.
    const band=(s>650&&s<1640&&d<0)||(d<0&&s>3080&&s<4510)
    const rush=(band||wet>.08)&&!(s>3950&&s<4200&&d>0)
    const density=rush?.53+.35*patch:height>3?.28:Math.max(.02,.23*lush-.09)
    if(r()>density||wet>.73)continue
    const h=size*(rush?1.12:height>3?1.45:.47)*(.64+.75*patch)
    const turn=tau*r()
    if(!rush&&Math.abs(d)<10&&height>3){
     if(meshes[5].count<3)for(const j of [5,6])add(j,p,turn,h*.81,h*.91,gain*.62)
    }else if(rush||height>2.5){
     for(let k=0;k<2;k++)add(rush?2:3,p,turn+1.5*k,h*(rush?2.25:1.83),h,rush?gain*.65:gain*.5)
    }
   }
  }
  if(id*span>=-12&&id*span<end)for(let i=0;i<442;i++){
   const s=(id+r())*span,d=(i%2?1:-1)*(i%11?1.06+1.43*r():r())
   if(!clear(s,d))continue
   const p=offset(s,d)
   p.y=Math.max(groundAt(p.x,p.z),p.y-.022-.014*d*d-.16*Math.max(0,Math.min(1,(Math.abs(d)-1.71)/.91)))+.004
   if(paved(p.x,p.z)||lawn(s,d,0,0)>.55&&i%6)continue
   const w=.047+r()*.11
   add(4,p,r()*tau,w,w,.23)
   meshes[4].setColorAt(meshes[4].count-1,colour.setHex([0x9a673f,0xbb9969,0xb5947a,0x5b4940,0xe0c398][i%5]).multiplyScalar(.52+r()*.58))
  }
  for(const m of meshes){
   m.visible=m.count>0
   if(m.visible){
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere()
   }
  }
 }
 let last
 return s=>{
  const next=Math.floor(s/span)
  if(last===next)return
  last=next
  for(let i=next-radius;i<=next+radius;i++){
   const slot=slots[(i+count)%count]
   if(slot.id!==i)fill(slot,i)
   const range=Math.abs(i-next)*span
   slot.meshes.forEach((m,j)=>m.visible=m.count>0&&range<=[48,72,96,120,48,72,72][j])
  }
 }
}
