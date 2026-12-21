import {register} from './visibility.js'
import {fine} from './quality.js'
import * as T from './three.module.js'
import {world,mobile,V,mix,offset,nearest,tex,first,second,bridge} from './land.js'
import {fromPhoto} from './reference.js'
import {groundAt} from './banks.js'
import {occlude} from './shade.js'
import {phase,breeze} from './sprays.js'
import {sunDir} from './daybreak.js'
import {daylight} from './soil.js'

// The leaf atlas contains individual scanned leaves. Map each to a bent
// lanceolate blade on a woody shoot. All the shoots have independent depth.
const cuts=[[324,85,383,446],[728,31,805,428],[860,28,923,390],[534,322,636,874],
 [341,410,423,814],[699,417,816,848],[839,366,975,843]]
let seed=31405
const r=(a,b)=>mix(a,b,(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const tau=Math.PI*2,sin=Math.sin,cos=Math.cos,up=new V(0,1,0)
function shape(mode){
 const leaves={pos:[],uv:[],col:[],idx:[]},wood={pos:[],uv:[],col:[],idx:[]}
 function vertex(m,p,u,v,c,l){
  m.pos.push(p.x,p.y,p.z);m.uv.push(u,v);m.col.push(l*c.r,l*c.g,l*c.b)
 }
 function blade(point,dir,scale,tint,number){
  const [l,t,R,B]=cuts[Math.floor(r(0,cuts.length))]
  const off=new V().crossVectors(dir,up).normalize().applyAxisAngle(dir,r(-1.27,1.27))
  const len=scale*r(.07,.21),w=len*r(.07,.15),curl=len*r(.15,.62)
  const tilt=r(-1,1)
  const c=new T.Color().setRGB(r(.77,1.47),r(.84,1.4),r(.83,1.44)).multiplyScalar(tint)
  if(mobile&&number%2) return
  const steps=mobile?1:2
  for(let i=0;i<=steps;i++){
   let a=i/steps,p=point.clone().addScaledVector(dir,a*len)
   p.y-=curl*a*a
   const k=leaves.pos.length/3
   for(let side=0;side<2;side++){
    const v=p.clone().addScaledVector(off,w*(side===0?-1:1))
    vertex(leaves,v,(side?R:l)/1024,1-mix(B,t,a)/1024,c,.51+.69*a+side*.12)
   }
   if(i)leaves.idx.push(k-2,k-1,k,k,k-1,k+1)
   off.applyAxisAngle(dir,tilt*.5)
  }
 }
 function stem(base,dir,len,rad,depth,brightness){
  const colour=new T.Color(0x72553c)
  let last=base.clone()
  let a=r(0,tau)
  for(let i=0;i<5;i++){
   const k=wood.pos.length/3
   const x=new V().crossVectors(dir,up).normalize(),z=new V().crossVectors(x,dir)
   for(let j=0;j<3;j++){
    const v=j*tau/3,radius=rad*(1-.214*i)
    const p=last.clone().addScaledVector(x,cos(v)*radius).addScaledVector(z,sin(v)*radius)
    vertex(wood,p,.5,i/4,colour,brightness*(.46+.16*j))
    const m=k+j,n=k+(j+1)%3
    if(i&&(!mobile||depth))wood.idx.push(m-3,n-3,m,m,n-3,n)
   }
   if(i>0&&depth){
    a+=r(1.85,2.94)
    const v=dir.clone().multiplyScalar(.65).add(new V(cos(a),r(-.41,.7),sin(a))).normalize()
    stem(last,v,len*r(.42,.82),rad*.41,depth-1,brightness*r(.86,1.26))
   }
   if(i>0&&!depth){
    for(let j=0;j<5;j++){
     a+=2.43
     const v=new V(cos(a),r(-.73,1.34),sin(a)).addScaledVector(dir,.58).normalize()
     blade(last.clone().addScaledVector(dir,-len*r(0,.25)),v,mode===2?.74:1,brightness*r(.52,1.55),j)
    }
   }
   last=last.clone().addScaledVector(dir,len*.25)
   dir.add(new V(r(-.21,.21),r(-.24,.08),r(-.2,.2))).normalize()
  }
 }
 for(let i=0;i<(mode===2?3:7);i++){
  let a=i*2.4+r(-.72,.72)
  let v=new V(cos(a)*.71,mode===2?r(-.85,.21):r(.74,2.29),sin(a)*.71).normalize()
  stem(new V(0,-.086,0),v,r(.56,1.36),.014,mode===2?1:2,r(.62,1.32))
 }
 function geo(data){
  const g=new T.BufferGeometry()
  for(const [k,name,w] of [['pos','position',3],['uv','uv',2],['col','color',3]])g.setAttribute(name,new T.Float32BufferAttribute(data[k],w))
  g.setIndex(data.idx);g.computeVertexNormals();return g
 }
 return [geo(leaves),geo(wood)]
}
function bladeMaterial(){
 const m=new T.MeshLambertMaterial({map:tex('shrub_02'),alphaMap:tex('shrub_02_a',true),alphaTest:.44,vertexColors:true,side:T.DoubleSide})
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{seconds:phase,breeze,daylight,sunRay:{value:sunDir}})
  sh.vertexShader='uniform float seconds,breeze; varying vec3 q;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   q=(instanceMatrix*vec4(position,1.)).xyz;
   transformed.x+=.018*min(1.,length(position))*breeze*sin(q.z*2.+q.x+seconds*2.1);
  `)
  sh.fragmentShader='uniform float daylight; uniform vec3 sunRay; varying vec3 q;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
   float toward=pow(max(0.,dot(normalize(q-cameraPosition),sunRay)),6.);
   float lower=1.-smoothstep(2.7,5.2,q.y);
   float glare=smoothstep(3.,8.,q.z)*lower*(.73+.19*sin(q.x*4.));
   outgoingLight+=(toward*vec3(.42,.31,.12)+glare*vec3(.55,.34,.08))*diffuseColor.rgb*daylight;
   #include <opaque_fragment>
  `)
 }
 return m
}
export function understory(){
 const groups=new Map(),dummy=new T.Object3D(),stock=[shape(0),shape(1),shape(2)]
 const mats=[bladeMaterial(),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})]
 function plant(p,k,size,light){
  const [at,d]=nearest(p.x,p.z)
  if(Math.abs(d)<1.9+size*.85&&p.y<2.8+size)return
  const index=Math.floor(at/13),key=(index*2+(d<0?1:0))*3+k
  if(!groups.has(key))groups.set(key,{k,items:[]})
  dummy.position.copy(p);dummy.rotation.y=r(0,tau)
  dummy.scale.set(size,size*r(.73,1.36),size);dummy.updateMatrix()
  const tint=new T.Color().setRGB(light*r(.84,1.19),light,light*r(.89,1.38))
  groups.get(key).items.push([dummy.matrix.clone(),tint])
  if(k!==2)occlude(p.x,p.z,1.87*size,.61)
 }
 for(let i=0;i<296;i++){
  const s=r(1640,2170),d=(i%3?1:-1)*r(3.8,16)
  if(Math.abs(s-bridge)<16||Math.abs(s-first)<3||Math.abs(s-second)<3)continue
  if(d<0&&Math.abs(s-1952)<27)continue
  const p=offset(s,d);p.y=groundAt(p.x,p.z)
  if(p.y<-.78)continue
  const size=r(.62,1.99)
  plant(p,i%2,size,r(.34,1.03))
  if(i%3===0){
   const b=offset(s+1.42,d+.67);b.y=groundAt(b.x,b.z)
   plant(b,(i+1)%2,size*.62,r(.52,.9))
  }
 }
 for(const [x,z,sz,k] of [[5,-4,1.32,.46],[4.3,-4.9,.58,.57],[5.1,-1.8,1.06,.64],
  [-6.5,-5.7,1.3,.45],[-5.5,-4.5,1.21,.41],[-8.8,-2.8,1.97,.6],[-4.61,4.3,.92,.62],
  [6.4,6.2,1.69,.84],[-9.5,10.6,1.28,.92],[-12,11.6,1.93,.7],[6.2,9.4,1.06,.83]]){
  plant(new V(x,groundAt(x,z),z),Math.floor(r(0,2)),sz,k)
 }
 // Long sprays dip into the open spaces between the branches in the reference.
 for(const [x,y,z,w,h,count,brightness] of [
   [681,123,5,81,129,40,.67],[497,124,7,76,82,21,.65],[176,111,5,89,63,20,.66],
   [93,157,6,80,122,33,.81],[190,334,6,66,41,15,.65],[583,314,10,74,68,36,1.72],
   [709,351,12,72,72,42,1.97],[430,241,14,99,57,32,.81],[379,55,10,126,90,32,.57],
   [358,390,22,56,29,15,1.7],[150,391,14,61,38,16,1.44],[79,443,9,74,32,15,.88]]){
   for(let i=0;i<count;i++){
    const p=fromPhoto(x+r(-w,w),y+r(-h,h),z+r(-1.6,1.6))
    plant(p,2,r(.53,1.64),brightness*r(.51,1.16))
   }
 }
 // Broken groups of shorter shoots under the two shore groves.
 for(const [s,d,size] of [[1918,5,.94],[1923,5.5,.76],[1931,4.4,1.37],[1939,4.8,.92],[1947,3.8,1.19],[1954,4.2,.7],[1990,4.55,.64],[2016,5.7,1.18],[2023,4.3,1.07]]){
  const p=offset(s,-d);p.y=groundAt(p.x,p.z)
  if(p.y>-.84)plant(p,s%2,size,.84)
 }
 for(let {items,k} of groups.values()){
  stock[k].forEach((g,j)=>{
   const m=new T.InstancedMesh(g,mats[j],items.length)
   items.forEach(([mt,c],i)=>{m.setMatrixAt(i,mt);m.setColorAt(i,c)})
   m.receiveShadow=true;m.castShadow=k!==2&&j===0
   register(m,'shrubs');world.add(fine(m))
  })
 }
 return {branch:stock[1],materials:mats}
}
