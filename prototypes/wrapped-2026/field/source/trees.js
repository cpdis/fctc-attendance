import {reserved} from './park-ground.js'
import {crownHeight} from './cover.js'
import {register} from './visibility.js'
import {foliage} from './sprays.js'
import {rind} from './rind.js'
import {occlude} from './shade.js'
import * as T from './three.module.js'
import {mobile,seedLayer,V,R,mix,offset,nearest,point,first,second,bridge,ground,world} from './land.js'
const pi=Math.PI,sin=Math.sin,cos=Math.cos
export const rootSites=[]
// A cluster represents a twig with sprays of long gum leaves.
// Alpha-tested cutouts preserve fine silhouettes in the sun's shadow map.
function spray(){
 const c=document.createElement('canvas');c.width=c.height=768
 const ctx=c.getContext('2d')
 const line=(a,b,m,w,color)=>{
   ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...m,...b);ctx.stroke()
 }

  function twig(x,y,a,l,depth){
   let ex=x+cos(a)*l,ey=y+sin(a)*l
   line([x,y],[ex,ey],[(x+ex)/2+R(-10,10),(y+ey)/2+R(-15,15)],.65+depth*1.34,'#4b3b29')
   if(depth)for(let sign of [-1,0,1]){
    let r=R(.44,1)
    twig(mix(x,ex,r),mix(y,ey,r),a+sign*R(.38,1.15),l*R(.56,.76),depth-1)
   }else{
    for(let i=0;i<14;i++){
     let r=R(.05,1),xx=mix(x,ex,r),yy=mix(y,ey,r),dx=R(-25,25),dy=R(11,36)
     ctx.beginPath();ctx.moveTo(xx,yy)
     ctx.quadraticCurveTo(xx+dx*.88-2.27,yy+dy*.56,xx+dx,yy+dy)
     ctx.quadraticCurveTo(xx+dx*.85+2.31,yy+dy*.32,xx,yy)
     ctx.fillStyle='hsl('+R(61,112)+','+R(12,31)+'%,'+R(19,53)+'%)';ctx.fill()
    }
   }
  }
  for(let i=-2;i<=2;i++)twig(386,570,-pi/2+i*.48,197,3)
 // Fade off branches as they reach the edge of their texture.
 const fade=ctx.createRadialGradient(384,384,296,384,384,384)
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0')
 ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,768,768)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;t.premultiplyAlpha=false;return t
}
export const trailSpray=spray()
const crown=foliage(new T.MeshLambertMaterial({map:trailSpray,side:T.DoubleSide,alphaTest:.288}))
seedLayer(1338225491)
const bark=rind(.34),stems=rind(.88)
// Each group of trunks and branches is one indexed shape. Carry a local frame
// along each bent centreline to avoid a seam where a branch changes direction.
function tree(family){
 const positions=[],uv=[],indices=[],cards=[],axisX=new V(1,0,0);
 const span=R(.76,1.28)
 function limb(start,dir,h,r,order){
  const sides=order===3?10:order===2?7:4,steps=order>1?6:3
  let p=start.clone(),xAxis=axisX.clone(),base=positions.length/3;
  const knots=[]
  for(let step=0;step<=steps;step++){
   const t=step/steps
   const rad=r*(1-.83*t)*(order===3&&step===0?1.87:1)
   xAxis.addScaledVector(dir,-dir.dot(xAxis)).normalize()
   const zAxis=new V().crossVectors(dir,xAxis)
   const ring=positions.length/3
   for(let k=0;k<=sides;k++){
    const angle=k/sides*2*pi,rd=rad*(1+.115*sin(angle*3+t)+.079*cos(5*angle+t*7))
    const v=p.clone().addScaledVector(xAxis,cos(angle)*rd).addScaledVector(zAxis,sin(angle)*rd)
    positions.push(v.x,v.y,v.z);uv.push(k/sides*Math.min(1.45,r*6.28),t*h/2)
    if(step&&k<sides&&(!mobile||order>0||step<3)){let a=ring+k,b=a-sides-1;indices.push(b,b+1,a,a,b+1,a+1)}
   }
   knots.push([p.clone(),dir.clone(),rad])
   p.addScaledVector(dir,h/steps)
   dir.x+=R(-.18,.18);dir.z+=R(-.18,.18);dir.y+=R(-.09,.16);dir.normalize()
  }
  if(order>0){
   const count=order===3?5:3
   for(let i=0;i<count;i++){
    const k=order===3?i+2:order===2?i+3:i+1
    const [src,prior,ra]=knots[k]
    const a=i*2.4+family+R(-.77,.77)+src.y*.39
    const heading=new V(cos(a),R(.12,1.1),sin(a)).addScaledVector(prior,order===3?.54:.31).normalize()
    limb(src,heading,h*R(.45,.74),Math.min(r*.53,ra*.87),order-1)
   }
  }
  if(order===0){
   for(let n=0;n<3;n++){
    const at=knots[n+1][0],sz=R(1.81,3.33)*span
    cards.push([at.x+R(-.74,.74),at.y+R(-.46,.46),at.z+R(-.7,.7),sz,R(-1.3,1.3),R(0,pi*2),R(-1.25,1.25)])
   }
  }
 }
 limb(new V(0,-.4,0),new V(R(-.3,.3),1,R(-.27,.27)).normalize(),R(6.5,9.2),R(.27,.48),3)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals()
 const branches=new T.BufferGeometry(),corners=[],masks=[],normals=[],faces=[]
 for(const [x,y,z,size,a,b,c] of cards){
  let q=new T.Quaternion().setFromEuler(new T.Euler(a,b,c)),n=corners.length/3
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   let p=new V((u-.5)*size,(v-.5)*size,0).applyQuaternion(q)
   corners.push(p.x+x,p.y+y,p.z+z);masks.push(u,v)
   const normal=new V(x*.13+R(-.3,.3),.73,z*.13+R(-.2,.2)).normalize()
   normals.push(...normal.toArray())
  }
  faces.push(n,n+1,n+2,n,n+2,n+3)
 }
 branches.setAttribute('position',new T.Float32BufferAttribute(corners,3));branches.setAttribute('uv',new T.Float32BufferAttribute(masks,2));branches.setAttribute('normal',new T.Float32BufferAttribute(normals,3));branches.setIndex(faces)
 return {geo,branches}
}
const dummy=new T.Object3D()
const type=Array.from({length:5},(_,i)=>tree(i))
export const timberline={type,bark,stems,crown}
const entries=new Map()
function add(geometry,mat,x,y,z,sx,sy,sz,heading,light,cast=true,lean=0){
 const [at,d]=nearest(x,z)
 if(at>1642&&at<1717&&d>4&&d<42)return
 if(at>1926&&at<2070&&d>0&&Math.sin(x*23+z)>.0)return
 if(d>12&&crownHeight(x,z)<3.4)return
 const k=geometry.id+'-'+mat.id+'-'+Math.floor(x/128)+'/'+Math.floor(z/128)
 if(!entries.has(k))entries.set(k,{geometry,mat,items:[],cast})
 dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,heading,lean,'YXZ');dummy.updateMatrix()
 entries.get(k).items.push([dummy.matrix.clone(),light])
}
// Reject branches or leaf cards that would enter a runner's clearance envelope.
// Retry the same tree turned on its root so a local change does not move the forest.
const v=new V()
function grove(t,wood,x,y,z,size,angle,lean,shade,light){
 if(reserved(x,z,2.4)||Math.abs(x)<24&&z>-19&&z<26)return
 const rotation=new T.Matrix4()
 for(let attempt=0;attempt<5;attempt++){
  const a=angle+attempt*2.4,l=lean*Math.pow(.7,attempt)
  rotation.makeRotationFromEuler(new T.Euler(0,a,l,'YXZ'))
  let clear=true
  for(const mesh of [t.geo,t.branches]){
   const pos=mesh.attributes.position
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyMatrix4(rotation).multiplyScalar(size)
    if(v.y+y>3.8)continue
    const [at,d]=nearest(x+v.x,z+v.z)
    if(Math.abs(d)<1.8 && y+v.y<point(at).y+2.8){clear=false;break}
   }
   if(!clear)break
  }
  if(!clear)continue
  if(Math.abs(nearest(x,z)[1])<7.3)rootSites.push([x,z,size])
  occlude(x,z,1.45*size,.88)
  occlude(x,z,2.89*size,.33)
  add(t.geo,wood,x,y,z,size,size,size,a,shade,true,l)
  add(t.branches,crown,x,y,z,size,size,size,a,light,true,l)
  return
 }
}
function plant(s,d,size){
 const p=offset(s,d),y=ground(s,d,p.x,p.z)
 if(y<-.65||Math.min(Math.abs(s-first),Math.abs(s-second))<4&&Math.abs(d)<4)return
 const which=Math.floor(R(0,type.length)),t=type[which],a=R(0,2*pi),lean=R(-.17,.17)
 grove(t,which%2?stems:bark,p.x,y-.08,p.z,size,a,lean,R(.95,1.86),R(.55,1.3))
}
export function grow(){
 for(let s=1617;s<2201;s+=R(3,6.7)){
  for(let side of [-1,1]){
   // Keep the original random sequence outside this surveyed stretch.
   // The wetland trees in this gap come from the canopy transects.
   if(Math.abs(s-bridge)<10)continue
   if(side===-1&&s>1920&&s<2000&&R(0,1)<.88)continue
   if(side===-1&&R(0,1)<.24)continue
   plant(s,R(2.7,6.2)*side,R(.72,1.44))
   if(side>0&&R(0,1)<.7)plant(s+R(-3,3),R(7,16),R(.8,1.35))
  }
 }
 for(const pair of [[1848,3.5],[1851,-3.55],[1874,3.1],[1876,-3.4],[1887,-3.8],[1891,4.6],[1846,6.4]])plant(...pair,1.15)
 for(let s=1620;s<2210;s+=R(4,8))plant(s,R(17,37),R(.7,1.7))
 seedLayer(2023740258)
 for(const {geometry,mat,items,cast} of entries.values()){
  const o=new T.InstancedMesh(geometry,mat,items.length);o.castShadow=cast;o.receiveShadow=true
  items.forEach(([m,c],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,new T.Color().setScalar(c))})
  register(o,'grove');world.add(o)
 }
 entries.clear()
}
