import {growth,crownHeight} from './cover.js'
import * as T from './three.module.js'
import {grid} from './channel-grid.js'
import {nearest,V} from './land.js'
import {groundAt} from './banks.js'
import {foliage} from './sprays.js'

// A tuft of fine rushes with darker submerged stalks. Crossed fans break
// up the shallows at middle distance. Near reeds remain individual blades.
export function rushes(){
 const c=document.createElement('canvas')
 c.width=512;c.height=256
 const pen=c.getContext('2d')
 let seed=331
 function r(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<460;i++){
  const group=r(),base=34+442*group
  const h=(71+135*r())*(.52+group*(1-group)*1.68)*(.8+.2*Math.sin(group*27))
  const lean=(r()-.5)*75+(group-.5)*36
  const g=pen.createLinearGradient(0,246,0,256-h)
  g.addColorStop(0,'#201b12');g.addColorStop(.55,r()<.3?'#785328':'#434320')
  g.addColorStop(1,r()<.23?'#bf9d55':'#777533')
  pen.beginPath();pen.moveTo(base-2,256)
  pen.quadraticCurveTo(base+lean*.23-4,256-h*.83,base+lean,256-h)
  pen.quadraticCurveTo(base+lean*.28+1,256-h*.79,base+3,256)
  pen.fillStyle=g;pen.fill()
 }
 const texture=new T.CanvasTexture(c)
 texture.colorSpace=T.SRGBColorSpace
 return foliage(new T.MeshLambertMaterial({map:texture,alphaTest:.4,side:T.DoubleSide}))
}

// The height grid shows crown masses either side of the drain. Model
// flooded roots under that canopy. Keep the actual waterway between them.
export function wetland(forms,bark,leaves,place){
 const choice=new URLSearchParams(location.search).get('marsh')
 const tier=choice==='channel'?0:choice==='rushes'?2:1
 const fan=new T.PlaneGeometry(1,1).translate(0,.5,0),grass=rushes()
 for(const [row,line] of grid.entries())for(const [col,h] of line.entries()){
  let seed=(row*15971+col*1701721+461990)>>>0
  function r(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const x=10+col*5+(r()-.5)*4,z=-48+row*5+(r()-.5)*4
  const [,d]=nearest(x,z)
  if(d> -10||Math.abs(z+2)<3.8||h<1)continue
  const near=Math.abs(d)<28
  const root=new V(x,Math.max(-1.27,groundAt(x,z)-.15),z)
  const a=r()*6.28
  // Keep long views under the tallest crowns. Lower trees cluster at
  // the edge and leave openings for the sun across the inlet.
  const rooted=h>=4&&r()<(h>=8?.76:near?.26:.52)
  if(rooted){
   // Tall trees nearest the channel have a single fluted trunk or a
   // low fork. Young multi-stem trees gather along the outside edge.
   const form=r()
   const [trunk,crown]=forms[h>=8&&form>.28?3:Math.floor(form*3)][near?0:1]
   if(!crown.boundingBox)crown.computeBoundingBox()
   const sy=(h*(.86+.23*r())+.42)/crown.boundingBox.max.y
   const sx=Math.min(1.72,sy*(.87+.43*r()),(-d-2)/6.2)
   const value=.73+r()*.57
   place(trunk,bark,root,a,sx,sy,new T.Color().setScalar(value),near)
   place(crown,leaves,root,a,sx,sy,new T.Color().setRGB(.71,.77,.67).multiplyScalar(value),near)
  }
  // The three waterline studies keep all the same large trees. Vary the
  // width and height of the reed beds independently of the trail canopy.
  const density=.23+.23*tier+.19*Math.sin(.31*x+.15*z)
  if(r()>density&&!rooted)continue
  for(let i=0;i<2+tier;i++){
   const stem=i===0&&rooted?new V(x,-1.12,z):new V(x+4*r()-2,-1.12,z+4*r()-2)
   const size=(.82+r()*.82)*(.74+.24*tier)
   const tint=new T.Color().setScalar(.6+r()*.56)
   for(let j=0;j<2;j++)place(fan,grass,stem,a+j*1.53,size*2.7,size,tint)
  }
 }

 // Beyond the detailed inlet, group low rushes into broad, irregular beds.
 // Keep the movement seed separate from the shore and trail trees.
 let seed=8476
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let z=-82;z<249;z+=3.9)for(let x=-68;x<177;x+=3.9){
  const u=x+3.9*rand(),v=z+3.9*rand()
  const [,d]=nearest(u,v)
  if(d> -10||d< -77||Math.abs(v+2)<4.3)continue
  const mass=growth(u,v)
  if(mass<.27)continue
  const height=crownHeight(u,v)
  const angle=rand()*6.28
  const pos=new V(u,Math.max(-1.23,groundAt(u,v)-.12),v)
  if(u<10&&height>6&&rand()<.33&&d< -14){
   const [wood,crown]=forms[Math.floor(rand()*4)][1]
   if(!crown.boundingBox)crown.computeBoundingBox()
   const h=height/crown.boundingBox.max.y
   const width=Math.min(1.5,h*(.76+rand()*.51))
   place(wood,bark,pos,angle,width,h,new T.Color().setScalar(.78),false)
   place(crown,leaves,pos,angle,width,h,new T.Color(.55,.68,.53),false)
  }
  if(rand()>.84*mass)continue
  const size=(1.06+rand()*1.22)*(.68+mass*.51)*(.74+tier*.2)
  const tint=new T.Color().setRGB(.63+.38*rand(),.69+.38*rand(),.53+.4*rand())
  for(let j=0;j<2;j++)place(fan,grass,pos,angle+j*1.48,size*3.1,size,tint)
 }
}
