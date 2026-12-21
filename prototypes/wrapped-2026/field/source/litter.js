import {register} from './visibility.js'
import {fine} from './quality.js'
import * as T from './three.module.js'
import {V,bridge,world,offset,mix,mobile,place,smooth} from './land.js'
import {groundAt} from './banks.js'
import {local,entrance} from './reference.js'
const pi=Math.PI,cos=Math.cos,sin=Math.sin
let seed=3874
const r=(a,b)=>mix(a,b,(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const palette=[0xe0d1bc,0x99715e,0xc2a591,0x92836f,0xe3d4be,0xae8c6a,0x9b7048,0x59463b,0xd4cdbd]
const tone=(gain=1)=>new T.Color(palette[Math.floor(r(0,palette.length))]).multiplyScalar(gain)
const dry=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
function patch(){
 const verts=[],colors=[],ids=[]
 function vert(x,y,z,c,k){
  verts.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k)
 }
 // Each little curled leaf has a shaded underside and twists along its midrib.
 function leaf(p,len,w,angle,c,detail){
  const a=cos(angle),b=sin(angle),arch=r(-.22,.23)*len,lift=r(.001,.115*len)
  const N=detail&&!mobile?4:2,twist=r(-.9,1.24)
  for(let i=0;i<=N;i++){
   const t=i/N,n=verts.length/3,u=len*(t-.5),v=4*t*(1-t)*arch
   const wd=w*(.06+sin(pi*Math.pow(t,.83))),ht=.0012+lift*t*t
   for(const side of [-1,1]){
    const d=v+wd*side
    vert(p.x+a*u-b*d,p.y+ht+wd*(.61+side*twist*(t-.5)),p.z+b*u+a*d,c,(.49+t*.49)*(1+side*.16))
   }
   if(i)ids.push(n-2,n-1,n,n,n-1,n+1)
  }
 }
 function rock(p,w,h,c){
  const n=verts.length/3,head=r(0,pi)
  vert(p.x,p.y+h,p.z,c,1)
  for(let i=0;i<=6;i++){
   const a=head+i*pi/3,dx=w*cos(a)*(1+.16*cos(head+a*3)),dz=w*sin(a)*.84
   vert(p.x+.73*dx,p.y+r(.3,.84)*h,p.z+.73*dz,c,r(.55,1.04))
   vert(p.x+dx,p.y-.003,p.z+dz,c,.18)
   const k=n+1+i*2
   if(i)ids.push(n,k,k-2,k-2,k,k-1,k,k+1,k-1)
  }
 }
 // Small flattened limbs break into short tapered offshoots.
 function twig(p,ang,len,rad,c){
  const start=p.clone()
  for(let i=0;i<=5;i++){
   let a=ang+r(-.24,.24),w=rad*(1-.16*i),n=verts.length/3
   if(i){start.x+=len*.2*cos(a);start.z+=len*.2*sin(a)}
   for(let j=0;j<4;j++){
    let f=pi*j/3
    vert(start.x-sin(a)*w*cos(f),start.y+w*(.14+sin(f)),start.z+cos(a)*w*cos(f),c,[.39,.91,.68,.19][j])
    if(i&&j>0){let k=n+j;ids.push(k-5,k-4,k-1,k-1,k-4,k)}
   }
   if(i===2&&rad>.011)twig(start,a+r(.42,1.2),.41*len,rad*.32,c)
  }
 }
 function bake(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ids);g.computeVertexNormals()
  const obj=place(g,dry,new V(),world,false)
  register(fine(obj),'litter')
 }
 return {leaf,rock,twig,bake}
}
// The coarse terrain drops below the path. Keep litter on the higher surface.
function onPath(s,d){
 const p=offset(s,d)
 const shoulder=.16*smooth(1.7,2.65,Math.abs(d))
 p.y=Math.max(groundAt(p.x,p.z),p.y-.022-.014*d*d-shoulder)
 return p
}
export function scatter(){
 // Dense seams below the bottom rail and between planks. Keep the footway clear.
 const deck=patch()
 for(let i=0;i<1740;i++){
  const d=(i%2?-1:1)*(1.16-r(0,1)**3*1.11),z=r(.01,18.52)
  if(Math.abs(d)<.86&&r(0,1)<.84)continue
  const p=local(d,r(.0003,.0038),z)
  if(i%17===0)deck.twig(p,r(0,pi*2),r(.08,.34),r(.002,.006),tone(.59))
  else deck.leaf(p,r(.035,.126),r(.003,.009),r(0,pi*2),tone(r(.67,1.42)),true)
 }
 deck.bake()
 const front=patch()
 for(let i=0;i<10500;i++){
  const s=entrance+r(-4.1,3.7),d=(i%2?-1:1)*r(.68,4.9)
  const v=d>0?.81:1.04
  if(Math.abs(d)<v+r(-.16,.21)||s>entrance-.02&&Math.abs(d)<1.43)continue
  if(s<entrance&&Math.abs(d)<1.28&&r(0,1)<.63)continue
  let p=onPath(s,d)
  if(s>entrance)p.y=groundAt(p.x,p.z)
  p.y+=r(.0002,.012)
  const light=d<0?r(1.01,1.89):r(.65,1.55)
  if(i%24===0)front.twig(p,r(0,pi*2),r(.058,.39),r(.003,.012),tone(light*.47))
  else front.leaf(p,r(.04,.156),r(.003,.0108),r(0,pi*2),tone(light),true)
 }
 // Debris collects at the sill and in the gap between the worn tracks.
 for(let i=0;i<3200;i++){
  let d=r(-1.35,1.35),s=entrance-r(.042,3.95)
  if(i<720){s=entrance-r(.04,.174);if(Math.abs(d)<.68&&i%3!==0)continue}
  else if(i<1470){d=r(-.14,.15);s=entrance-r(.33,2.69)}
  const p=onPath(s,d)
  if(i<1470&&i%3!==0){
   front.leaf(p,r(.024,.083),r(.0025,.008),r(0,pi*2),tone(r(.43,1.35)),true)
  }else{
   const w=r(.001,.009)*(d>.05&&d<.46?1.28:.57)
   front.rock(p,w,w*r(.32,.68),new T.Color(0xd8c8b4).multiplyScalar(r(.66,1.65)))
  }
 }
 // Low ridges catch the warm grazing light on the right side of the post.
 for(let i=0;i<1120;i++){
  const d=r(.08,.61),s=entrance-r(.19,2.66),w=.014*r(.17,1.11)
  const p=onPath(s,d)
  if(.27+sin(d*31+s*7)*.18+cos(s*17-d*9)*.12<r(0,.59))continue
  front.rock(p,w,w*r(.24,.69),new T.Color(0xe2ca9d).multiplyScalar(r(.82,2.27)))
 }
 front.rock(onPath(entrance-1.62,.32),.044,.018,new T.Color(0xc7b791))
 front.twig(onPath(entrance-1.83,-.98),1,.25,.007,tone(.74))
 front.twig(onPath(entrance-1.28,-1.44),2.01,.37,.013,tone(.48))
 // Narrow windrows of bleached leaves at either side of the approach.
 for(let i=0;i<6850;i++){
  const side=i%2?-1:1,d=side*(r(.81,2.63)+(side<0?.16:-.10)),s=entrance-r(.04,2.68)
  if(Math.abs(d)<(side<0?1.14:.81)+r(-.14,.11))continue
  const p=onPath(s,d)
  p.y+=r(.001,.022)
  const c=tone(r(.56,1.67)*(side<0?1.83:1.08))
  if(i%11===0)front.twig(p,r(0,pi*2),r(.068,.22),r(.002,.007),c.multiplyScalar(.72))
  else front.leaf(p,r(.028,.112),r(.0025,.008),r(0,2*pi),c,true)
 }
 for(let i=0;i<78;i++){
  const p=onPath(entrance-1.52+r(-.12,.28),r(-.145,.138))
  front.leaf(p,r(.022,.089),r(.001,.004),r(0,2*pi),new T.Color(i%3?0xac8245:0x717031),true)
 }
 front.bake()
 for(let s0=1636;s0<2180;s0+=20){
  const at=patch()
  for(let k=0;k<2540;k++){
   const s=s0+r(0,20)
   if(Math.abs(s-bridge)<9.3||Math.abs(s-entrance)<3.1)continue
   const edge=1.33+.118*sin((s-entrance)*.73)+.058*sin(1.89*(s-entrance))
   const d=(k%2?-1:1)*(k%19===0?r(.02,2.5):edge+r(-.24,.94))
   const p=onPath(s,d)
   p.y+=r(.001,.009)
   if(k%33===0)at.twig(p,r(0,pi*2),r(.113,.49),r(.004,.014),tone(.63))
   else at.leaf(p,r(.04,.14),r(.0035,.010),r(0,pi*2),tone(r(.63,1.51)),false)
  }
  at.bake()
 }
}
