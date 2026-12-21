import {register} from './visibility.js'
import {fine} from './quality.js'
import {occlude} from './shade.js'
import * as T from './three.module.js'
import {world,mobile,ground,nearest,offset,bridge,mix,smooth,first,second} from './land.js'
// Work on the same triangles as the terrain so that the blades and fallen
// litter meet the soil even where the bank slopes to the channel.
const elevation=new Map()
export function groundAt(x,z){
 const u=(x+143)/1.25,v=(z+147)/1.25,i=Math.floor(u),j=Math.floor(v)
 function y(a,b){
  const k=a*8192+b
  if(!elevation.has(k)){
   const x=a*1.25-143,z=b*1.25-147
   elevation.set(k,ground(...nearest(x,z),x,z))
  }
  return elevation.get(k)
 }
 const s=u-i,t=v-j
 return s+t<1?(1-s-t)*y(i,j)+s*y(i+1,j)+t*y(i,j+1):(s+t-1)*y(i+1,j+1)+(1-s)*y(i,j+1)+(1-t)*y(i+1,j)
}
import {phase,breeze} from './sprays.js'
import {sunDir} from './daybreak.js'
import {daylight} from './soil.js'
const tau=Math.PI*2,sin=Math.sin,cos=Math.cos
let seed=93297
const r=(a,b)=>mix(a,b,(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const choose=items=>items[Math.floor(r(0,items.length))]
// Separate ground cover, tussocks, channel reeds and spent straw. The seed
// spikes and curved, twisting leaves share the same roots in each mesh.
const tuft=[
 {count:109,span:.32,length:.176,half:.0047,tint:[0x9cbf42,0x86ad3a,0xb9c652,0x668a2b,0xb1bd39],seed:.011},
 {count:78,span:.19,length:.62,half:.012,tint:[0x5a7830,0x507829,0x4e6c38,0x729038,0x89952e],seed:.039},
 {count:52,span:.35,length:1.15,half:.015,tint:[0x8a8034,0x909347,0x869344,0x706e3e,0xad963d],seed:.058},
 {count:64,span:.32,length:.55,half:.0068,tint:[0xa18456,0xb89468,0x8c744a,0xb1976a,0x967746],seed:.12}
]
export function bunch(type){
 const v=[],col=[],uv=[],indices=[],spec=tuft[type]
 function add(x,y,z,c,q,tip){
  v.push(x,y,z);col.push(c.r*q,c.g*q,c.b*q);uv.push(q,tip)
 }
 for(let b=0;b<spec.count;b++){
  const a=r(0,tau),radius=spec.span*Math.sqrt(r(0,1))
  const dx=cos(a),dz=sin(a),x=dx*radius,z=dz*radius
  const f=a+r(-1.72,1.72),nx=cos(f),nz=sin(f)
  const head=r(0,1)<spec.seed
  const height=spec.length*r(.56,1.29)*(head?1.22:1)
  const width=spec.half*r(.52,1.22)*(head?.42:1)
  const arc=head?r(.03,.26):type===2?r(.04,.42):r(.09,type===1?1.14:.83)
  const angle=f+r(-.81,.81),twist=r(-1.27,1.23),fold=r(.32,.95)
  const faded=r(0,1)<(type===2?.23:.09)
  const c=new T.Color(choose(faded?tuft[3].tint:spec.tint)).multiplyScalar(r(.51,1.33))
  const steps=type===0?2:type===1?(mobile?3:5):3
  // Preserve each seed in both quality tiers. Phone geometry skips
  // alternate blades but keeps the same silhouette and placement.
  if(mobile&&b%2===1)continue
  for(let i=0;i<=steps;i++){
   const t=i/steps,lean=t*(.15+.85*t)*arc*height
   const X=x+nx*lean,Z=z+nz*lean,Y=-.040+height*t*(1.-fold*t*t*arc)
   const w=width*(mobile?1.48:1)*(head?1:Math.pow(1-t*t,.61)),a=angle+twist*t
   const n=v.length/3
   for(let side of [-1,1]){
    const k=.064+(1.07+side*.21)*Math.pow(t,.94)
    add(X+side*w*sin(a),Y,Z-side*w*cos(a),c,k,t)
   }
   if(i)indices.push(n-2,n-1,n,n,n-1,n+1)
   if(head&&i===steps){
    const dark=type===2?new T.Color(0x664122):new T.Color(0xcdad77)
    const scale=type===2?.017:.006
    for(let j=0;j<4;j++){
     const u=j/3,p=v.length/3
     for(let side of [-1,1]){
      add(X+u*nx*.045+side*scale*(j===0||j===3?.28:1),Y+u*.156*height,Z+u*nz*.045,dark,.46+.54*u,1)
     }
     if(j)indices.push(p-2,p-1,p,p,p-1,p+1)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 for(let [key,arr,dim] of [['position',v,3],['color',col,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,dim))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
export function blades(){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{seconds:phase,wind:breeze,lightLevel:daylight,sunRay:{value:sunDir}})
  sh.vertexShader='uniform float seconds,wind; varying vec3 shoot; varying float tip;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    shoot=(instanceMatrix*vec4(position,1.)).xyz;
    tip=uv.y;
    float wave=.69*sin(shoot.x*2.3+shoot.z+seconds*2.8)+.31*sin(seconds*3.52+shoot.z*3.19);
    transformed.x+=wave*wind*tip*tip*min(.058,position.y*.09);
  `)
  // Thin, backlit leaves transmit a lime-green fringe. Roots remain shaded.
  sh.fragmentShader='uniform float lightLevel;uniform vec3 sunRay;varying vec3 shoot; varying float tip;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eyeDir=normalize(cameraPosition-shoot);
    float rim=pow(max(0.,dot(eyeDir,-sunRay)),3.);
    float bank=1.-smoothstep(.65,2.61,abs(shoot.z+5.1+.36*sin(shoot.x*3.)));
    bank*=.74+.21*sin(shoot.x*5.43+shoot.z*2.2)+.13*sin(shoot.z*3.3);
    float right=bank*smoothstep(1.,2.3,-shoot.x)*(1.-smoothstep(3.9,5.5,-shoot.x));
    float farEdge=(1.-smoothstep(1.4,4.7,abs(shoot.z-12.)))*(1.-smoothstep(4.,9.,abs(shoot.x)));
    float holes=.65+.19*sin(shoot.x*2.1+shoot.z*1.45)+.16*sin(shoot.z*3.-shoot.x*1.95);
    float lit=.046+1.36*right+3.14*farEdge*holes;
    outgoingLight+=diffuseColor.rgb*vec3(1.04,1.07,.43)*lightLevel*lit*(.3+rim)*tip*tip;
    #include <opaque_fragment>
  `)
 }
 return mat
}
export function banks(){
 const shapes=tuft.map((_,i)=>bunch(i)),groups=new Map(),grass=blades(),reeds=blades(),dummy=new T.Object3D()
 function grow(x,z,kind,scale,value){
  const y=groundAt(x,z)
  if(y< -1.32)return
  if(kind>0)occlude(x,z,.91*scale,.38)
  // A short strip taken across both banks has a wide bounding sphere.
  // Bin by world position so we can skip grass on the far side of a bend.
  const span=kind===0?5:9
  const key=[Math.floor(x/span),Math.floor(z/span),kind].join('/')
  let bucket=groups.get(key)
  if(!bucket)groups.set(key,bucket={list:[],kind})
  dummy.position.set(x,y-.009,z)
  const d=r(.72,1.28)*Math.min(1.1,Math.pow(scale,.48))
  dummy.scale.set(d,scale,d);dummy.rotation.y=r(0,tau);dummy.updateMatrix()
  const tone=new T.Color().setRGB(value*r(.82,1.14),value,value*r(.85,1.36))
  bucket.list.push([dummy.matrix.clone(),tone])
 }
 // Wind exposure, drainage and shade change over several metres at a time.
 for(let i=0;i<37500;i++){
  const s=r(1640,2170),d=(i%2?-1:1)*(1.48+r(0,1)**1.26*7.3)
  const p=offset(s,d),x=p.x,z=p.z,y=groundAt(x,z)
  if(y<-1.31||Math.abs(s-bridge)<12.9&&Math.abs(d)<9.4)continue
  const m=Math.abs(d)
  const shade=.5+.17*sin(x*1.24+z*.36)+.21*cos(z*2.07-x*1.32)+.17*sin(x*3.9+z*2.61)+.1*sin(x*.24-z*1.77)
  const margin=smooth(1.42,2.13,m)
  const wet=y<-.38||d< -4.8&&cos(s*.31)>.24&&s>1880
  if(wet){
   if(shade>.26)grow(x,z,2,r(.73,1.52)*(Math.abs(s-1877)<4?.43:1),r(.48,1.01))
  }else if(shade>r(.02,.61)){
   const tall=m>2.28&&shade>.63&&r(0,1)<.44
   const kind=tall?(sin(z*.68+x*.79)<-.4?3:1):0
   if(m<3.2&&(Math.abs(s-first)<2||Math.abs(s-second)<2)&&tall)continue
   grow(x,z,kind,(.66+.46*margin)*(.44+shade)*r(.55,1.22),r(.56,1.05))
  }
 }
 // Match the gaps, rather than scattering the same grass all round the deck.
 // Coordinates here are metres in the terrain frame, with x positive to the left.
 function bed(x,z,w,l,n,kind,h,brightness){
  for(let i=0;i<n;i++){
   const ang=r(0,tau),u=Math.sqrt(r(0,1)),a=x+cos(ang)*w*u,b=z+sin(ang)*l*u
   const [,d]=nearest(a,b)
   if(Math.abs(d)<1.64)continue
   grow(a,b,kind,h*r(.53,1.31)*(1-.22*u),brightness*r(.53,1.18))
  }
 }
 bed(-3.51,-5.23,2.49,1.31,187,0,1.33,1.42)
 bed(-3.74,-5.02,1.72,.8,73,1,.62,1.39)
 bed(-5.09,-4.78,1.,1.49,42,1,1.01,.43)
 bed(-3.52,-1.98,2.08,1.42,69,3,1.04,1.02)
 bed(3.84,-5.1,2.32,1.32,88,1,.84,.49)
 bed(3.51,-4.78,2.34,1.53,115,0,1.72,.83)
 bed(6.02,-2.63,1.67,2.1,56,2,.81,.69)
 bed(3.9,7.48,2.49,2.57,108,1,1.03,.85)
 bed(-4.22,4.2,2.84,1.6,88,3,1.22,.93)
 bed(-3.97,6.2,3.1,1.58,75,1,1,.68)
 bed(2.79,11,4.9,2.48,227,0,1.44,1.52)
 bed(1.44,11,3.79,2.8,148,1,.89,1.22)
 bed(-6.25,11.35,4.74,2.44,260,0,1.44,1.56)
 bed(-5.42,10.5,4.14,1.32,118,1,.73,.79)
 // Fill scalloped mats with short shoots, leaving dark ground by the trunks.
 for(let i=0;i<2460;i++){
  let s=r(1642,2167),d=(i%2?-1:1)*r(1.85,7.8)
  if(Math.abs(s-bridge)<14)continue
  const p=offset(s,d)
  if(groundAt(p.x,p.z)<-.31||sin(p.x*.91+p.z*.41)+.74*cos(p.z*1.41-p.x*.62)<.22)continue
  const factor=r(.71,1.47),gain=r(.59,1.09)
  for(let j=0;j<9;j++){
   const u=s+r(-1.24,1.24),v=d+r(-.56,.56)
   if(Math.abs(v)<1.51)continue
   const {x,z}=offset(u,v)
   grow(x,z,0,factor*r(.7,1.17),gain)
  }
 }
 // Fringe runners and isolated blades break up the contour of each tussock.
 bed(4.36,-5.92,2.04,.59,36,1,.53,.43)
 bed(-4.34,-6.57,1.72,.42,26,0,.58,.61)
 bed(-3.54,-5.54,1.1,.83,52,0,1.9,1.4)
 bed(-6.49,-3.87,1.04,1.91,23,3,.84,.76)
 bed(3.27,14.25,2.76,2.57,78,0,1.72,1.47)
 for(const {list,kind} of groups.values()){
  const mesh=new T.InstancedMesh(shapes[kind],kind===0?grass:reeds,list.length)
  list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
  mesh.receiveShadow=true;mesh.castShadow=kind!==0
  register(mesh,kind===0?'grass':'reeds');world.add(fine(mesh))
 }
}
