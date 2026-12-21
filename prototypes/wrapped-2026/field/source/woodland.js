import {crownHeight} from './cover.js'
import {wetland} from './wetland.js'
import {lakeEdge} from './shore.js'
import {register} from './visibility.js'
import * as T from './three.module.js'
import {V,world,mobile,nearest,mix} from './land.js'
import {groundAt} from './banks.js'
import {rind} from './rind.js'
import {foliage} from './sprays.js'
import {occlude} from './shade.js'

const sin=Math.sin,cos=Math.cos,tau=2*Math.PI
let seed=89321
const r=(a,b)=>mix(a,b,(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)

// Build a broken silhouette. Small leaves sit at the ends of forked twigs.
// Draw around the root at the bottom centre so groups can also form shrubs.
function foliageMap(){
 const c=document.createElement('canvas');c.width=c.height=512
 const g=c.getContext('2d')
 const limb=(x,y,dx,dy,n)=>{
  const mx=x+.55*dx+r(-.16,.16)*dy,my=y+.53*dy
  g.beginPath();g.moveTo(x,y);g.lineTo(mx,my);g.lineTo(x+dx,y+dy)
  g.lineWidth=.6+n*.73;g.strokeStyle=n>1?'#534335':'#71663b';g.stroke()
  if(n){
   for(let i=0;i<4;i++){
    const f=r(.14,1),a=i===3?x+dx:mix(mx,x+dx,f),b=i===3?y+dy:mix(my,y+dy,f)
    limb(a,b,dx*.47+r(-.68,.68)*dy,dy*r(.31,.74),n-1)
   }
   return
  }
  const hue=r(58,106),lit=r(26,46)
  for(let j=0;j<35;j++){
   const a=r(0,tau),d=r(1,20),u=x+dx+d*cos(a),v=y+dy+d*sin(a)
   g.fillStyle='hsl('+hue+','+r(13,34)+'%,'+(lit+r(-9,13))+'%)'
   g.beginPath();g.ellipse(u,v,r(.76,2.2),r(2.7,9.5),r(-1.3,1.3),0,tau);g.fill()
  }
 }
 for(let i=-4;i<=4;i++)limb(256,512,i*35,r(-184,-118)+Math.abs(i)*12,3)
 const fade=g.createRadialGradient(256,278,166,256,278,253)
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0')
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,512,512)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2
 return t
}

// Several fluted stems share a root. Put the forks low and lean them apart
// before they bend back towards the light. Carry leaves on the final split.
function coppice(count,simple){
 const verts=[],uv=[],idx=[],tips=[],normals=[],uv2=[],faces=[]
 function crown(p,w){
  for(let k=0;k<5;k++){
   const a=r(0,tau),b=r(-.92,.92),sz=w*r(.83,1.58)
   const q=new T.Quaternion().setFromEuler(new T.Euler(b,a,r(-1.22,1.22),'YXZ'))
   if(simple&&k>2)continue
   const v=tips.length/3
   for(let [u,t] of [[0,0],[1,0],[1,1],[0,1]]){
    const end=new V((u-.5)*sz*1.26,t*sz,0).applyQuaternion(q).add(p)
    tips.push(...end.toArray());uv2.push(u,t)
    normals.push(...new V(cos(a)*.51,.86,sin(a)*.51).toArray())
   }
   faces.push(v,v+1,v+2,v,v+2,v+3)
  }
 }
 function fork(p,aim,len,rad,order){
  const knots=[],n=order===2?9:4,sides=order===2?9:4
  let heading=aim.clone(),across=new V(1,0,0)
  const drift=r(0,5.4)
  // Keep all branch attachment points identical at both detail levels.
  // Distant shapes use triangular limbs and leaf sprays in place of twigs.
  const facets=simple?(order===2?5:3):sides
  for(let j=0;j<=n;j++){
   const v=verts.length/3
   const t=j/n
   const flare=order===2?1+.56*Math.exp(-t*14):1
   const size=rad*(1-.8*t)*flare*(1+.11*sin(t*12+drift))
   knots.push(p)
   across.addScaledVector(heading,-across.dot(heading)).normalize()
   const bin=new V().crossVectors(heading,across)
   if(!simple||order===2||order===1&&j%2===0)for(let i=0;i<=facets;i++){
    const a=tau*i/facets,h=size*(1+.18*cos(a*3+t*5)+.12*sin(a*5-t*3))
    const pt=p.clone().addScaledVector(across,h*cos(a)).addScaledVector(bin,h*sin(a))
    verts.push(...pt.toArray());uv.push(drift+rad*4*i/facets,t*len*.58)
    if(j&&i<facets){const b=v+i,c=b-facets-1;idx.push(c,c+1,b,b,c+1,b+1)}
   }
   p=p.clone().addScaledVector(heading,len/n)
   heading.add(new V(r(-.26,.26),r(-.11,.21),r(-.28,.28))).normalize()
   heading.y=Math.max(.21,heading.y);heading.normalize()
  }
  if(order===0){crown(knots[simple?0:n],r(1.35,2.58)*(simple?1.54:1));return}
  for(let j=0;j<3;j++){
   const i=n-(2-j)*(order===2?3:1),a=drift+j*2.4+r(-.65,.65)
   const sun=new V(cos(a),r(.5,1.57),sin(a)).addScaledVector(heading,.58).normalize()
   fork(knots[i],sun,len*r(.47,.66),rad*(.65-.12*j),order-1)
  }
 }
 for(let i=0;i<count;i++){
  const a=i*tau/count+r(-.78,.78),h=r(4.13,6.76)
  fork(new V(.09*cos(a),-.29,.09*sin(a)),new V(cos(a),r(1.39,3.41),sin(a)).normalize(),h,r(.137,.275),2)
 }
 function mesh(v,uv,idx,n){
  const m=new T.BufferGeometry()
  m.setAttribute('position',new T.Float32BufferAttribute(v,3))
  m.setAttribute('uv',new T.Float32BufferAttribute(uv,2));m.setIndex(idx)
  if(n)m.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  else m.computeVertexNormals()
  return m
 }
 return [mesh(verts,uv,idx),mesh(tips,uv2,faces,normals)]
}
export function woodland(trailSpray){
 const forms=[2,3,4].map(n=>{
  const state=seed,full=coppice(n,false)
  seed=state
  return [full,coppice(n,true)]
 })
 const bark=rind(.77)
 const leaves=foliage(new T.MeshLambertMaterial({map:foliageMap(),alphaTest:.236,side:T.DoubleSide}))
 // Share the fine leaf texture with the trail, with its own woodland fade.
 const fineLeaves=foliage(new T.MeshLambertMaterial({map:trailSpray,alphaTest:.262,side:T.DoubleSide}))
 const bush=new T.PlaneGeometry(1,1).translate(0,.5,0)
 const dummy=new T.Object3D(),groups=new Map()
 function place(geometry,mat,p,angle,width,height,light,cast=false){
  // Keep the near grove. The outer canopy breaks into lower cover
  // and clearings. Skip placement here to leave the layout seed intact.
  if(nearest(p.x,p.z)[1]>12&&crownHeight(p.x,p.z)<3.4)return
  // Small static bushes keep tighter cells. Only the trees get compacted.
  const cell=geometry===bush?56:128
  const key=[geometry.id,mat.id,Math.floor(p.x/cell),Math.floor(p.z/cell),cast].join('/')
  if(!groups.has(key))groups.set(key,{geometry,mat,cast,items:[]})
  dummy.position.copy(p);dummy.rotation.set(0,angle,0);dummy.scale.set(width,height,width);dummy.updateMatrix()
  groups.get(key).items.push([dummy.matrix.clone(),light])
 }
 // Use the actual XZ terrain grid. Scattering along offset paths would pile
 // trees at the apex of the turn and open bare fans on its outside.
 for(let x=-141;x<208;x+=3.8)for(let z=-145;z<294;z+=3.8){
  const p=new V(x+r(-1.8,1.8),0,z+r(-1.8,1.8))
  const [s,d]=nearest(p.x,p.z)
  if(s<1610||s>2200||d<6.46||d>71)continue
  p.y=groundAt(p.x,p.z)
  if(p.y<-.54)continue
  const coverage=.49+.22*cos(x*.23+z*.19)+.2*sin(x*.14-z*.38)+.18*cos(x*.43+z*.24)
  const height=r(.55,1.32),angle=r(0,tau)
  if(r(0,1)<(.16+.36*coverage)){
   const [wood,leaf]=forms[Math.floor(r(0,3))][d>(mobile?12:21)?1:0]
   const width=Math.min(height*r(.78,1.26),(d-3.1)/5.65)
   place(wood,bark,p,angle,width,height,new T.Color().setScalar(r(.65,1.64)),d<19)
   place(leaf,d<17?fineLeaves:leaves,p,angle,width,height,new T.Color().setScalar(r(.68,1.12)),false)
   occlude(p.x,p.z,2.34*width,.54)
  }
  if(coverage<.29||d>47)continue
  // Scrub below the canopy grows in clumps of different ages.
  for(let j=0;j<5;j++){
   const q=p.clone().add(new V(r(-2.35,2.35),0,r(-2.35,2.35)))
   if(nearest(q.x,q.z)[1]<5.58)continue
   q.y=groundAt(q.x,q.z)-.09
   if(q.y<-.71)continue
   const h=coverage*r(.67,2.43)*Math.min(1.26,d*.094)
   const b=r(.42,1.14),c=new T.Color().setRGB(b*r(.76,1.45),b,.78*b)
   const heading=r(0,tau)
   for(let k=0;k<(mobile?2:3);k++)place(bush,leaves,q,heading+k*1.12,1.35*h,h,c)
   occlude(q.x,q.z,1.13*h,.43)
  }
 }
 lakeEdge(forms,bark,fineLeaves,place)
 wetland([...forms,[coppice(1,false),coppice(1,true)]],bark,fineLeaves,place)
 for(const {geometry,mat,items,cast} of groups.values()){
  const m=new T.InstancedMesh(geometry,mat,items.length)
  m.receiveShadow=true;m.castShadow=cast
  items.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)})
  register(m,'woods');world.add(m)
 }
 return {forms,bark,leaves,fineLeaves,bush}
}
