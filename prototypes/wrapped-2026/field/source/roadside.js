import * as T from './three.module.js'
import {world,nearest,ground,tex} from './land.js'
import {network} from './network.js'
import {shade} from './grounds.js'
import {groundAt} from './banks.js'

const col=new T.Color(),tau=2*Math.PI
const paint=[0xe7e0d2,0x973a31,0xc9cbca,0x213343,0xeee9e1,0x244f67,0x464642,0x566559,0xd6dad9,0x824e31]
// Solid geometry is grouped geographically. The far side of the lake
// costs no draw calls. A whole block of street furniture shares one shader.
class District{
 constructor(){
  this.pos=[];this.rgb=[];this.index=[]
 }
 quad(a,b,c,d,colour){
  const i=this.pos.length/3
  col.set(colour)
  for(const p of [a,b,c,d]){
   this.pos.push(...p)
   this.rgb.push(col.r*255,col.g*255,col.b*255)
  }
  this.index.push(i,i+1,i+2,i,i+2,i+3)
 }
 finish(mat,shadow){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Uint8BufferAttribute(this.rgb,3,true))
  g.setIndex(this.index);g.computeVertexNormals()
  const m=new T.Mesh(g,mat)
  m.name=shadow?'Roadside':'Kerbs'
  m.castShadow=shadow;m.receiveShadow=true;world.add(m)
 }
}
const cells=new Map()
function section(x,z,shadow=true){
 const id=Math.floor(x/115)+'/'+Math.floor(z/115)+'/'+shadow
 if(!cells.has(id))cells.set(id,{batch:new District(),shadow})
 return cells.get(id).batch
}
function bed(x,z){
 const [s,d]=nearest(x,z)
 return Math.abs(d)<53?groundAt(x,z):ground(s,d,x,z)
}
// A section through a precast kerb has a shallow gutter, a sloping
// reveal and a flat coping. Continue the section through each bend.
function edging(line){
 let prev
 for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],[c,d]=line[i]
  const dx=c-a,dz=d-b,l=Math.hypot(dx,dz)
  if(l<.001)continue
  const count=Math.ceil(l/1.65)
  for(let j=prev?1:0;j<=count;j++){
   const x=a+dx*j/count,z=b+dz*j/count,y=bed(x,z)
   const v=(u,h)=>[x-dz/l*u,y+h,z+dx/l*u]
   const q=[v(-.14,-.19),v(-.105,.115),v(.085,.133),v(.12,-.18)]
   if(prev){
    const batch=section(x,z,false)
    for(let k=0;k<3;k++)batch.quad(prev[k],q[k],q[k+1],prev[k+1],k===1?0xbfb5a4:0x928979)
   }
   prev=q
  }
 }
}
// Local X follows the road and positive Z points across it.
function frame(x,z,angle,out=section(x,z)){
 const u=Math.cos(angle),v=Math.sin(angle),y=bed(x,z)
 const p=(a,h,b)=>[x+u*a-v*b,y+h,z+v*a+u*b]
 const face=(a,b,c,d,rgb)=>out.quad(p(...a),p(...b),p(...c),p(...d),rgb)
 function shell(a,b,rgb){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length
   face(a[i],a[j],b[j],b[i],rgb)
  }
 }
 function box(a,h,b,w,k,d,rgb){
  const ring=e=>[[a-w/2,e,b-d/2],[a+w/2,e,b-d/2],[a+w/2,e,b+d/2],[a-w/2,e,b+d/2]]
  const lo=ring(h-k/2),hi=ring(h+k/2)
  shell(lo,hi,rgb);face(...lo,rgb);face(...hi,rgb)
 }
 return {face,box,p,shell}
}
const chrome=0x909697,black=0x191c1d,glass=0x263943
function lamp(x,z,a,sign,tall){
 const {box,shell}=frame(x,z,a),h=tall?8.3:5.9
 const ring=(y,b,r)=>Array.from({length:7},(_,i)=>[r*Math.cos(i*tau/7),y,b+r*Math.sin(i*tau/7)])
 box(0,.025,0,.42,.36,.4,0x807769)
 shell(ring(.1,0,.127),ring(.93,0,.121),0x646a62)
 shell(ring(.93,0,.098),ring(h,0,.046),chrome)
 box(0,.81,0,.246,.054,.23,0x474945)
 const arm=(b,y,k)=>Array.from({length:6},(_,i)=>[Math.cos(i*tau/6)*.046,y+Math.sin(i*tau/6)*.045,b*k])
 const reach=tall?2.38:1.53
 for(const dir of tall?[-1,1]:[-sign]){
  shell(arm(0,h-.13,dir),arm(reach*.7,h+.52,dir),chrome)
  shell(arm(reach*.7,h+.52,dir),arm(reach,h+.57,dir),chrome)
  box(0,h+.55,dir*reach,.37,.128,.87,0x4a4e4b)
  box(0,h+.468,dir*reach,.29,.046,.72,0xffedc6)
 }
}
function vehicle(x,z,a,i,body,estate){
 const {face,box,shell,p}=frame(x,z,a)
 const variant=Math.abs(i*31+Math.floor(x*8))%3,wagon=estate??(variant===1)
 const length=wagon?2.34:variant===2?2.06:2.25,h=estate?1.86:wagon?1.65:variant===0?1.43:1.5
 const colour=body??paint[Math.floor(Math.abs(Math.sin(x*87.4+z)*619))%paint.length]
 // Ring sections give the shoulders a chamfered return. Shape the boot,
 // windscreen and waistline separately so both ends read at a distance.
 const ring=(l,r,y,w,k=.13)=>[[l+k,y,-w],[r-k,y,-w],[r,y,k-w],[r,y,w-k],[r-k,y,w],[l+k,y,w],[l,y,w-k],[l,y,k-w]]
 const floor=ring(-length+.09,length-.1,.175,.80)
 const side=ring(-length,length,.51,.91)
 const hip=ring(-length+.046,length-.063,.804,.875)
 const belt=ring(-length+.14,length-.24,.911,.836)
 const base=ring(wagon?-1.98:variant===2?-1.74:-1.59,1.25,.94,.818)
 const cap=ring(wagon?-1.75:-1.3,.61,h-.067,.664)
 const roof=ring(wagon?-1.64:-1.19,.53,h,.58)
 shell(floor,side,colour);shell(side,hip,colour);shell(hip,belt,colour)
 shell(belt,base,colour);shell(base,cap,glass);shell(cap,roof,colour)
 box(wagon?-.57:-.33,h-.035,0,wagon?2.08:1.66,.071,1.14,colour)
 box(0,.187,0,3.93,.17,1.68,black)
 box(0,.32,0,3.86,.27,1.82,colour)
 if(estate)for(let k=0;k<8;k++)box(-1.49+.238*k,h+.079,0,.054,.036,1.27,black)
 if(wagon)for(const d of [-1,1])box(-.54,h+.035,d*.51,1.91,.058,.047,0x4d5457)
 box(-length-.015,.521,0,.045,.064,1.52,chrome)
 box(length+.018,.34,0,.064,.112,1.28,black)
 for(const d of [-1,1]){
  // Window pillars, chrome sill, rain strip, mirrors and lamps.
  for(const j of [0,1,2]){
   const k=[wagon?-1.815:-1.57,-.33,1.13][j],t=[wagon?-1.6:-1.16,-.34,.465][j]
   face([k-.062,.925,d*.833],[k+.062,.925,d*.833],[t+.045,h-.055,d*.675],[t-.045,h-.055,d*.675],j===1?black:colour)
  }
  box(-.22,.924,d*.837,2.85,.034,.039,chrome)
  box(.81,.994,d*.91,.16,.08,.22,black)
  box(.816,1.043,d*.966,.235,.123,.171,colour)
  box(.764,1.047,d*.973,.04,.087,.166,chrome)
  box(-.156,.29,d*.912,2.16,.045,.027,black)
  box(-.34,.612,d*.906,.017,.52,.014,0x474846)
  for(const j of [-1.24,-.174])box(j,.822,d*.884,.191,.043,.051,chrome)
  box(length-.04,.667,d*.596,.122,.174,.437,0x191d21)
  box(length-.036,.68,d*.596,.136,.105,.383,0xcacdc7)
  box(length+.036,.689,d*.456,.018,.08,.071,0xe9e8d8)
  box(length-.023,.39,d*.62,.138,.055,.186,0x6a7379)
  box(-length+.033,.69,d*.623,.13,.183,.383,0xa31f16)
  box(d*(length-.048),.362,0,.122,.145,1.52,0x303233)
  for(const f of [-1,1]){
   const centre=f*length*.631
   const rim=(r,w)=>Array.from({length:12},(_,j)=>[centre+Math.sin(j*tau/12)*r,.342+Math.cos(j*tau/12)*r,d*w])
   shell(rim(.351,.71),rim(.351,.958),0x171717)
   shell(rim(.351,.958),rim(.236,.977),0x171717)
   shell(rim(.236,.977),rim(.202,.982),0xb0b4b1)
   shell(rim(.202,.982),rim(.046,.984),0x343737)
   for(let j=0;j<6;j++){
    const t=j*tau/6
    function spoke(r,a){return [centre+Math.sin(t+a)*r,.342+Math.cos(t+a)*r,d*.987]}
    face(spoke(.035,-.38),spoke(.035,.38),spoke(.213,.131),spoke(.213,-.131),0xbec1bd)
   }
   shell(rim(.074,.989),rim(0,.99),0x4b5256)
  }
 }
 box(length,.613,0,.066,.218,.794,0x141618)
 for(const j of [0,1,2])box(length+.036,.584+.052*j,0,.024,.012,.688,0x4d5352)
 box(length+.063,.652,0,.031,.079,.125,chrome)
 box(-length-.01,.582,0,.044,.157,.389,0xd8dbcf)
 box(length+.035,.55,0,.017,.133,.394,0xf3f2df)
 shade(p(-1.21,0,0),p(1.21,0,0),2.1)
}
function paintLine([x,z,a],w,l,offset=0){
 const {p}=frame(x,z,a,section(x,z,false))
 // Paint conforms to the same two terrain triangles as the road.
 const get=(u,v)=>{
  const [a,,b]=p(u,0,v+offset)
  return [a,bed(a,b)+.018,b]
 }
 for(let i=0;i<4;i++){
  const t=-l/2+i*l/4,r=t+l/4
  section(x,z,false).quad(get(t,-w),get(r,-w),get(r,w),get(t,w),0xe4dfc7)
 }
}
export function roadside(leaveEmpty){
 network.kerbs.forEach(edging)
 network.lanes.forEach(p=>paintLine(p,.067,3.12))
 network.bays.forEach(p=>paintLine(p,.043,4.64,1.31))
 for(const p of network.lights)lamp(...p)
 for(const [i,[x,z,a,body,estate]] of network.cars.entries()){
  if(!leaveEmpty?.(x,z))vehicle(x,z,a,i,body,estate)
 }
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x252521,shininess:42})
 // The windscreen reflects the same dawn as the homes. A thin highlight
 // follows the curved shoulders as the walker moves past each bay.
 mat.onBeforeCompile=shader=>{
  shader.uniforms.dawnView={value:tex('dawn')}
  shader.vertexShader='varying vec3 surfaceSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   surfaceSite=position;
  `)
  shader.fragmentShader='uniform sampler2D dawnView; varying vec3 surfaceSite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 line=normalize(surfaceSite-cameraPosition);
   vec3 plane=normalize(cross(dFdx(surfaceSite),dFdy(surfaceSite)));
   vec3 ref=reflect(line,plane);
   vec2 sky=vec2(.5+atan(ref.z,ref.x)/6.283185,.513+asin(clamp(ref.y,-1.,1.))*.29);
   vec3 reflection=texture2D(dawnView,sky).rgb;
   float f=pow(clamp(1.-abs(dot(plane,line)),0.,1.),3.);
   bool windowGlass=distance(vColor.rgb,vec3(4.,10.,14.)/255.)<.004;
   if(windowGlass){
    vec3 blue=mix(vec3(.013,.022,.023),vec3(.049,.079,.12),smoothstep(-.1,.7,ref.y));
    outgoingLight=blue*(.65+.63*f)+reflection*(.052+.31*f);
   }else if(vColor.g>.013){
    outgoingLight+=min(reflection,vec3(.8))*(.031+f*.13);
   }
   #include <opaque_fragment>
  `)
 }
 const cement=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 for(const {batch,shadow} of cells.values())batch.finish(shadow?mat:cement,shadow)
 cells.clear()
}
